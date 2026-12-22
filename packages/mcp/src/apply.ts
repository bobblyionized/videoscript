/**
 * Edits to a script, by what a statement is called or by its line.
 *
 * Every edit says what it expects to find. A script is open in the editor as
 * well, and its owner may have changed it since it was read; an edit that finds
 * something else changes nothing, and neither do the others that came with it.
 *
 * Only text is dealt with here: whether what comes out compiles is for the one
 * who asked.
 */
import { nearest, parse, type Stmt } from "@videoscript/lang";

export interface Edit {
  op: "replace" | "insert_after" | "delete";
  /** The ID of a statement, `#box`, or the number of a line. A statement goes with the block under it. */
  at: string;
  /** What the first line there says, without the space around it. With more lines than one, each is held against the file. */
  expect: string;
  /**
   * What to put there, at any depth: it is moved to where the statement stands. When it ends with the head of a
   * statement and nothing under that, the lines under the old one stay: `scene two for 3s:` changes how long it is.
   */
  text?: string;
}

/** Lines that have another number now: from which to which as they were counted, `null` for the end of the file, and by how much they are further down. */
export interface Shift {
  from: number;
  to: number | null;
  by: number;
}

/** Why nothing was changed. `line` is 0 when it is about no line; `found` is what that line says now. */
export interface Refusal {
  edit: number;
  line: number;
  found: string;
  why: string;
}

class Refused extends Error {
  constructor(readonly line: number, why: string) {
    super(why);
  }
}

interface Line {
  text: string;
  /** What ends it: empty for a last line that nothing ends. */
  end: string;
}

/** Lines to take out, from `first` up to `past`, and what to put there instead. Counted from 0. */
interface Change {
  edit: number;
  first: number;
  past: number;
  lines: string[];
}

const indentOf = (line: string): number => line.length - line.trimStart().length;
const blank = (line: string): boolean => line.trim() === "";

/** Whether a text ends with the head of a statement, that is, with a colon and nothing under it. By itself such a text would not compile. */
function endsWithHead(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((line) => !blank(line) && !/^\s*#(\s|$)/.test(line));
  const last = lines.at(-1);
  if (last === undefined || indentOf(last) > Math.min(...lines.map(indentOf))) return false;
  return /:\s*(#.*)?$/.test(last.replace(/"(?:\\.|[^"\\])*"/g, ""));
}

/** Every statement of a file with an ID, by that ID. */
function named(source: string): Map<string, Stmt[]> {
  const found = new Map<string, Stmt[]>();
  const look = (statements: readonly Stmt[]): void => {
    for (const s of statements) {
      if (s.id !== undefined) found.set(s.id, [...(found.get(s.id) ?? []), s]);
      if ("body" in s && Array.isArray(s.body)) look(s.body);
    }
  };
  look(parse(source, "").ast.body);
  return found;
}

export function applyEdits(source: string, edits: readonly Edit[]): { text: string; moved: Shift[] } | { refused: Refusal } {
  const mark = source.startsWith("\ufeff") ? "\ufeff" : "";
  const lines: Line[] = [...source.slice(mark.length).matchAll(/([^\n]*?)(\r?\n|$)/g)].map((m) => ({ text: m[1]!, end: m[2]! }));
  // The last match is what comes after the last line end: a line only if there is something in it.
  while (lines.length > 0 && lines.at(-1)!.text === "" && lines.at(-1)!.end === "") lines.pop();
  const lineEnd = lines.find((l) => l.end !== "")?.end ?? "\n";
  let ids: Map<string, Stmt[]> | undefined;

  /** The line that `at` stands for. */
  const lineOf = ({ at, expect }: Edit): number => {
    const number = /^\s*(\d+)\s*$/.exec(at)?.[1];
    if (number !== undefined) {
      const line = Number(number) - 1;
      if (lines[line]) return line;
      throw new Refused(-1, `the file has ${lines.length} ${lines.length === 1 ? "line" : "lines"}${elsewhere(expect, "; the one expected is line ", "")}`);
    }
    const id = at.trim().replace(/^#/, "");
    if (id === "") throw new Refused(-1, '"at" is the ID of a statement, as "#box", or the number of a line');
    ids ??= named(source);
    const found = ids.get(id) ?? [];
    if (found.length === 0) {
      const near = nearest(id, [...ids.keys()]);
      throw new Refused(-1, `there is no statement #${id}${near === undefined ? "" : `; did you mean #${near}?`}`);
    }
    if (found.length > 1) throw new Refused(found[0]!.span.line - 1, `#${id} stands in lines ${found.slice(0, -1).map((s) => s.span.line).join(", ")} and ${found.at(-1)!.span.line}: give the number of the line`);
    return found[0]!.span.line - 1;
  };

  /** Where the first line of what is expected stands, if it stands in one place only. */
  const elsewhere = (expect: string, before: string, behind: string): string => {
    const wanted = expect.split(/\r?\n/)[0]!.trim();
    const at = wanted === "" ? [] : lines.flatMap((l, i) => (l.text.trim() === wanted ? [i + 1] : []));
    return at.length === 1 ? `${before}${at[0]}${behind}` : "";
  };

  /** The line after the last one of the block that a line heads. A blank line at its end is not part of it, and a comment heads none. */
  const pastBlock = (first: number): number => {
    const indent = indentOf(lines[first]!.text);
    let past = first + 1;
    if (/^\s*(#\s|#?$)/.test(lines[first]!.text)) return past;
    for (let i = past; i < lines.length; i++) {
      if (blank(lines[i]!.text)) continue;
      if (indentOf(lines[i]!.text) <= indent) break;
      past = i + 1;
    }
    return past;
  };

  const check = (edit: Edit, first: number, past: number): void => {
    const wanted = edit.expect.trim().split(/\r?\n/);
    wanted.forEach((want, i) => {
      const line = first + i;
      if (line >= past) throw new Refused(Math.min(line, lines.length - 1), `this line is not part of the statement in line ${first + 1}`);
      if (lines[line]!.text.trim() !== want.trim()) throw new Refused(line, `this is another line${i === 0 ? elsewhere(edit.expect, "; the one expected is line ", " now") : ""}`);
    });
  };

  /** The new text, as deep as the statement stands. */
  const fitted = (text: string | undefined, indent: string, at: number): string[] => {
    const written = (text ?? "").replace(/\r?\n$/, "").split(/\r?\n/);
    if (written.every(blank)) throw new Refused(at, "there is no text to put here");
    const depth = Math.min(...written.filter((l) => !blank(l)).map(indentOf));
    return written.map((l) => (blank(l) ? "" : indent + l.slice(depth)));
  };

  const changes: Change[] = [];
  for (const [i, edit] of edits.entries()) {
    try {
      const first = lineOf(edit);
      const whole = pastBlock(first);
      const past = edit.op === "replace" && endsWithHead(edit.text ?? "") ? first + 1 : whole;
      const met = changes.find((c) => (c.first < c.past && first >= c.first && first < c.past) || (edit.op !== "insert_after" && c.first < past && c.past > first && c.first < c.past));
      if (met) throw new Refused(first, `edits[${met.edit}] already changes ${first >= met.first ? "this line" : "a line in this block"}`);
      check(edit, first, whole);
      const indent = lines[first]!.text.slice(0, indentOf(lines[first]!.text));
      if (edit.op === "delete") changes.push({ edit: i, first, past, lines: [] });
      else changes.push({ edit: i, first: edit.op === "replace" ? first : past, past, lines: fitted(edit.text, indent, first) });
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      return { refused: { edit: i, line: error.line + 1, found: lines[error.line]?.text.trim() ?? "", why: error.message } };
    }
  }

  changes.sort((a, b) => a.first - b.first || a.past - b.past || a.edit - b.edit);
  const moved: Shift[] = [];
  let by = 0;
  changes.forEach((change, i) => {
    by += change.lines.length - (change.past - change.first);
    let [from, to] = [change.past, changes[i + 1]?.first ?? lines.length];
    while (from < to && blank(lines[from]!.text)) from++;
    while (from < to && blank(lines[to - 1]!.text)) to--;
    if (by !== 0 && from < to) moved.push({ from: from + 1, to: i === changes.length - 1 ? null : to, by });
  });

  // From the end to the start, so that the numbers of the lines before stay what they are. Of two in one place the later one written goes in first.
  const open = lines.length > 0 && lines.at(-1)!.end === "";
  for (const change of changes.reverse()) {
    lines.splice(change.first, change.past - change.first, ...change.lines.map((text) => ({ text, end: lineEnd })));
  }
  lines.forEach((line, i) => {
    if (i === lines.length - 1) line.end = open ? "" : line.end || lineEnd;
    else line.end ||= lineEnd;
  });
  return { text: mark + lines.map((l) => l.text + l.end).join(""), moved };
}
