/**
 * How the tools say things. An answer is read by a model, which pays for every
 * word of it in room that it needs for the piece: so each has what the next
 * step takes and no more, and leaves out by number what is rarely wanted.
 */
import type { Diagnostic, Panel, Run, Timeline } from "@videoscript/lang";
import type { Shift } from "./apply.js";

/** The most lines of a short answer. */
export const MOST_LINES = 40;
const MOST_PROBLEMS = 10;
const MOST_RUNS = 6;
const MOST_SCENES = 8;
const MOST_NAMES = 5;
const MOST_SHIFTS = 4;
/** Of a line of a script as much as this is shown. */
const LINE = 120;

export const counted = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? "" : "s"}`;

/** `a`, `a and b`, `a, b and c`. */
export const listed = (all: readonly string[]): string => (all.length < 2 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)!}`);

const at = ({ fps }: Pick<Timeline, "fps">, frame: number): string => `${Number((frame / fps).toFixed(2))}s`;

/** As many of the lines as there is room for, the last one then saying what became of the others. */
export function limited(lines: readonly string[], most: number, help: string): string[] {
  return lines.length <= most ? [...lines] : [...lines.slice(0, most - 1), `${counted(lines.length - most + 1, "line")} more: ${help}`];
}

/** A line of a script without the space around it. Of a long one the part around a column, which counts from 1. */
export function excerpt(line: string, col: number): string {
  const text = line.trim();
  if (text.length <= LINE) return text;
  const place = col - 1 - (line.length - line.trimStart().length);
  const room = LINE - 6;
  const start = Math.max(0, Math.min(text.length - room, place - Math.floor(room / 2)));
  return `${start > 0 ? "..." : ""}${text.slice(start, start + room)}${start + room < text.length ? "..." : ""}`;
}

/** Problems, the errors first, each with the line it is in: that is what an edit has to name to change it. */
export function problemsInWords(problems: readonly Diagnostic[], script: { name: string; text: string }, all: boolean): string[] {
  const errors = problems.filter((d) => d.severity === "error");
  const others = problems.filter((d) => d.severity !== "error");
  const lines = script.text.split(/\r?\n/);
  const shown = [...errors, ...others].slice(0, all ? undefined : MOST_PROBLEMS);
  const out = shown.flatMap(({ code, file, line, col, message, suggestion, fix }) => {
    const help = suggestion !== undefined ? `; did you mean "${suggestion}"?` : fix !== undefined && fix.text !== "" ? `; write ${JSON.stringify(fix.text)}` : "";
    const here = file === script.name;
    return [`${code} ${here ? "" : `${file} `}line ${line}:${col}: ${message}${help}`, ...(here && (lines[line - 1] ?? "").trim() !== "" ? [`  | ${excerpt(lines[line - 1]!, col)}`] : [])];
  });
  const left = { errors: Math.max(0, errors.length - shown.length), others: others.length - Math.max(0, shown.length - errors.length) };
  if (left.errors + left.others > 0) {
    out.push(`${listed([...(left.errors > 0 ? [counted(left.errors, "error")] : []), ...(left.others > 0 ? [counted(left.others, "warning")] : [])])} more: detail "full" has them all`);
  }
  return out;
}

/** How long and how large a piece is, and its scenes. */
export function lengthInWords(tl: Timeline): string {
  const size = `${tl.width}x${tl.height} at ${tl.fps} fps`;
  if (tl.scenes.length === 0) return `${size}; no scenes yet`;
  const scenes = tl.scenes.slice(0, MOST_SCENES).map(({ name, start, end, transition }) => `${name} ${at(tl, start)} to ${at(tl, end)}${transition === null ? "" : ` (${transition.kind})`}`);
  const left = tl.scenes.length - scenes.length;
  return `${at(tl, tl.duration)} (${counted(tl.duration, "frame")}), ${size}; scene${tl.scenes.length === 1 ? "" : "s"} ${scenes.join(", ")}${left > 0 ? ` and ${left} more` : ""}`;
}

const stretch = (tl: Timeline, { from, to }: Run): string => (to - from === 1 ? `frame ${from} (${at(tl, from)})` : `frames ${from} to ${to - 1} (${at(tl, from)} to ${at(tl, to - 1)})`);

/** What an edit has changed: the frames that look different, and the scenes that only start at another time. */
export function changesInWords(tl: Timeline, runs: readonly Run[], moved: readonly { scene: string; from: number; by: number }[], all: boolean): string[] {
  const out: string[] = [];
  if (runs.length === 0) out.push("no frame looks different");
  else if (runs.length === 1 && runs[0]!.from <= 0 && runs[0]!.to >= tl.duration) out.push(`changed: all ${counted(tl.duration, "frame")}`);
  else {
    const shown = runs.slice(0, all ? undefined : MOST_RUNS);
    out.push(`changed: ${shown.map((run) => stretch(tl, run)).join(", ")}${shown.length < runs.length ? ` and ${runs.length - shown.length} more` : ""}`);
  }
  // Make one scene longer, and all that follow it start later by as much.
  const together: { scenes: string[]; from: number; by: number }[] = [];
  for (const { scene, from, by } of moved) {
    const last = together.at(-1);
    if (last !== undefined && last.by === by) last.scenes.push(scene);
    else together.push({ scenes: [scene], from, by });
  }
  if (together.length > 0) {
    out.push(`moved: ${together.map(({ scenes, from, by }) => {
      const names = !all && scenes.length > MOST_NAMES ? `${scenes.slice(0, MOST_NAMES).join(", ")} and ${scenes.length - MOST_NAMES} more` : listed(scenes);
      const one = scenes.length === 1;
      return `${names} start${one ? "s" : ""} ${at(tl, Math.abs(by))} ${by > 0 ? "later" : "earlier"}, ${one ? "" : `${scenes[0]!} `}at ${at(tl, from)}`;
    }).join("; ")}`);
  }
  return out;
}

/** Which lines of a script have another number after an edit, so that the next one can name them; null when none has. The numbers are the old ones. */
export function linesMoved(moved: readonly Shift[]): string | null {
  if (moved.length === 0) return null;
  const said = moved.map(({ from, to, by }, i) => {
    const one = from === to;
    return `${one ? `line ${from}` : to === null ? `lines from ${from} on` : `lines ${from} to ${to}`} ${one ? "is" : "are"} ${i === 0 ? "now " : ""}${Math.abs(by)} further ${by > 0 ? "down" : "up"}`;
  });
  return (said.length <= MOST_SHIFTS ? said : [...said.slice(0, MOST_SHIFTS - 1), "...", said.at(-1)!]).join(", ");
}

/** The panels of a storyboard, by scene: what is said of each scene once, and of each panel what goes on until the next. */
export function boardInWords(panels: readonly Panel[], all: boolean): string[] {
  const out: string[] = [];
  let scene: string | null = null;
  for (const { caption, scene: name, index, frame, label, notes, transition, camera, changes, arrows, turns, also } of panels) {
    if (name !== scene) {
      scene = name;
      out.push(`${caption.title}, ${caption.time.replace("–", "to")}${transition === null ? "" : `, by transition ${transition.name} ${transition.time}`}${caption.intent === null ? "" : `: ${caption.intent}`}`);
      if (all) out.push(...caption.notes.map((note) => `  note: ${note}`));
      if (caption.texts.length > 0) out.push(`  on screen: ${caption.texts.map((text) => JSON.stringify(text)).join(", ")}`);
    }
    const moving = [...new Set([...arrows, ...turns].flatMap((move) => (move.name === null ? [] : [move.name])).concat(also.names))];
    const shown = moving.slice(0, all ? undefined : MOST_NAMES);
    const more = [...arrows, ...turns].filter((move) => move.name === null).length + also.more + moving.length - shown.length;
    const things = shown.length === 0 ? (more === 0 ? "" : counted(more, "thing")) : more === 0 ? listed(shown) : `${shown.join(", ")} and ${more} more`;
    const moves = things === "" ? "" : `${things} ${shown.length + more === 1 ? "moves" : "move"}`;
    const told = changes.slice(0, all ? undefined : MOST_NAMES);
    const others = changes.length - told.length;
    const comings = [...told, ...(others === 0 ? [] : [`${others} more ${others === 1 ? "comes or goes" : "come or go"}`])];
    out.push(`  ${index + 1} ${label} ${frame}f${(notes ?? []).map((note) => ` ${JSON.stringify(note)}`).join("")}: ${[...camera, ...(moves === "" ? [] : [moves]), ...comings].join("; ") || "nothing moves"}`);
  }
  return out;
}
