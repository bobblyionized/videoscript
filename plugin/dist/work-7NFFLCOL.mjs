import { createRequire as createRequireOfBundle } from "node:module";
const require = createRequireOfBundle(import.meta.url);
import {
  ENGINE_VERSION,
  Session,
  StillsPage,
  TOOL_CODES,
  TimeProblem,
  VsError,
  boardPanels,
  boardProject,
  changedFrames,
  editorOf,
  evenFrames,
  explainAt,
  explainCode,
  explainElement,
  findToolchain,
  frameAt,
  movedScenes,
  nearest,
  openEditor,
  parse,
  prepareProgram,
  renderProject,
  resolveDataDir,
  shownTime,
  tellingFrames,
  unknownElement,
  unless,
  unreadable,
  writeText
} from "./chunk-GVDJFVQU.mjs";
import {
  TOOLS
} from "./chunk-RUUU775K.mjs";
import "./chunk-YA3WLFMC.mjs";
import "./chunk-K43TCBV3.mjs";

// packages/mcp/dist/work.js
import { readFile, realpath as realpath2, stat } from "node:fs/promises";
import { basename, extname as extname2 } from "node:path";

// packages/mcp/dist/apply.js
var Refused = class extends Error {
  line;
  constructor(line, why) {
    super(why);
    this.line = line;
  }
};
var indentOf = (line) => line.length - line.trimStart().length;
var blank = (line) => line.trim() === "";
function endsWithHead(text) {
  const lines = text.split(/\r?\n/).filter((line) => !blank(line) && !/^\s*#(\s|$)/.test(line));
  const last = lines.at(-1);
  if (last === void 0 || indentOf(last) > Math.min(...lines.map(indentOf)))
    return false;
  return /:\s*(#.*)?$/.test(last.replace(/"(?:\\.|[^"\\])*"/g, ""));
}
function named(source) {
  const found = /* @__PURE__ */ new Map();
  const look = (statements) => {
    for (const s of statements) {
      if (s.id !== void 0)
        found.set(s.id, [...found.get(s.id) ?? [], s]);
      if ("body" in s && Array.isArray(s.body))
        look(s.body);
    }
  };
  look(parse(source, "").ast.body);
  return found;
}
function applyEdits(source, edits) {
  const mark = source.startsWith("\uFEFF") ? "\uFEFF" : "";
  const lines = [...source.slice(mark.length).matchAll(/([^\n]*?)(\r?\n|$)/g)].map((m) => ({ text: m[1], end: m[2] }));
  while (lines.length > 0 && lines.at(-1).text === "" && lines.at(-1).end === "")
    lines.pop();
  const lineEnd = lines.find((l) => l.end !== "")?.end ?? "\n";
  let ids;
  const lineOf = ({ at: at2, expect }) => {
    const number = /^\s*(\d+)\s*$/.exec(at2)?.[1];
    if (number !== void 0) {
      const line = Number(number) - 1;
      if (lines[line])
        return line;
      throw new Refused(-1, `the file has ${lines.length} ${lines.length === 1 ? "line" : "lines"}${elsewhere(expect, "; the one expected is line ", "")}`);
    }
    const id = at2.trim().replace(/^#/, "");
    if (id === "")
      throw new Refused(-1, '"at" is the ID of a statement, as "#box", or the number of a line');
    ids ??= named(source);
    const found = ids.get(id) ?? [];
    if (found.length === 0) {
      const near = nearest(id, [...ids.keys()]);
      throw new Refused(-1, `there is no statement #${id}${near === void 0 ? "" : `; did you mean #${near}?`}`);
    }
    if (found.length > 1)
      throw new Refused(found[0].span.line - 1, `#${id} stands in lines ${found.slice(0, -1).map((s) => s.span.line).join(", ")} and ${found.at(-1).span.line}: give the number of the line`);
    return found[0].span.line - 1;
  };
  const elsewhere = (expect, before, behind) => {
    const wanted = expect.split(/\r?\n/)[0].trim();
    const at2 = wanted === "" ? [] : lines.flatMap((l, i) => l.text.trim() === wanted ? [i + 1] : []);
    return at2.length === 1 ? `${before}${at2[0]}${behind}` : "";
  };
  const pastBlock = (first) => {
    const indent = indentOf(lines[first].text);
    let past = first + 1;
    if (/^\s*(#\s|#?$)/.test(lines[first].text))
      return past;
    for (let i = past; i < lines.length; i++) {
      if (blank(lines[i].text))
        continue;
      if (indentOf(lines[i].text) <= indent)
        break;
      past = i + 1;
    }
    return past;
  };
  const check = (edit, first, past) => {
    const wanted = edit.expect.trim().split(/\r?\n/);
    wanted.forEach((want, i) => {
      const line = first + i;
      if (line >= past)
        throw new Refused(Math.min(line, lines.length - 1), `this line is not part of the statement in line ${first + 1}`);
      if (lines[line].text.trim() !== want.trim())
        throw new Refused(line, `this is another line${i === 0 ? elsewhere(edit.expect, "; the one expected is line ", " now") : ""}`);
    });
  };
  const fitted = (text, indent, at2) => {
    const written = (text ?? "").replace(/\r?\n$/, "").split(/\r?\n/);
    if (written.every(blank))
      throw new Refused(at2, "there is no text to put here");
    const depth = Math.min(...written.filter((l) => !blank(l)).map(indentOf));
    return written.map((l) => blank(l) ? "" : indent + l.slice(depth));
  };
  const changes = [];
  for (const [i, edit] of edits.entries()) {
    try {
      const first = lineOf(edit);
      const whole = pastBlock(first);
      const past = edit.op === "replace" && endsWithHead(edit.text ?? "") ? first + 1 : whole;
      const met = changes.find((c) => c.first < c.past && first >= c.first && first < c.past || edit.op !== "insert_after" && c.first < past && c.past > first && c.first < c.past);
      if (met)
        throw new Refused(first, `edits[${met.edit}] already changes ${first >= met.first ? "this line" : "a line in this block"}`);
      check(edit, first, whole);
      const indent = lines[first].text.slice(0, indentOf(lines[first].text));
      if (edit.op === "delete")
        changes.push({ edit: i, first, past, lines: [] });
      else
        changes.push({ edit: i, first: edit.op === "replace" ? first : past, past, lines: fitted(edit.text, indent, first) });
    } catch (error) {
      if (!(error instanceof Refused))
        throw error;
      return { refused: { edit: i, line: error.line + 1, found: lines[error.line]?.text.trim() ?? "", why: error.message } };
    }
  }
  changes.sort((a, b) => a.first - b.first || a.past - b.past || a.edit - b.edit);
  const moved = [];
  let by = 0;
  changes.forEach((change, i) => {
    by += change.lines.length - (change.past - change.first);
    let [from, to] = [change.past, changes[i + 1]?.first ?? lines.length];
    while (from < to && blank(lines[from].text))
      from++;
    while (from < to && blank(lines[to - 1].text))
      to--;
    if (by !== 0 && from < to)
      moved.push({ from: from + 1, to: i === changes.length - 1 ? null : to, by });
  });
  const open = lines.length > 0 && lines.at(-1).end === "";
  for (const change of changes.reverse()) {
    lines.splice(change.first, change.past - change.first, ...change.lines.map((text) => ({ text, end: lineEnd })));
  }
  lines.forEach((line, i) => {
    if (i === lines.length - 1)
      line.end = open ? "" : line.end || lineEnd;
    else
      line.end ||= lineEnd;
  });
  return { text: mark + lines.map((l) => l.text + l.end).join(""), moved };
}

// packages/mcp/dist/pieces.js
import { realpath } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
var Unfit = class extends Error {
};
var MOST_OPEN = 2;
function within(folder, path) {
  const way = relative(folder, path);
  return way !== ".." && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}
async function scriptAt(written, home) {
  const path = resolve(home, written);
  if (extname(path).toLowerCase() !== ".vs")
    throw new Unfit(`"${written}" is not a .vs file`);
  const stayIn = (folder, there) => {
    if (!isAbsolute(written) && !within(folder, there))
      throw new Unfit(`"${written}" is outside of the project folder: if that is the one you mean, write its path in full`);
  };
  stayIn(resolve(home), path);
  const real = await realpath(path).catch((error) => {
    throw unreadable(written, error);
  });
  stayIn(await realpath(home), real);
  return path;
}
async function leadsTo(path) {
  let there = path;
  for (; ; ) {
    const real = await realpath(there).catch(() => null);
    if (real !== null)
      return join(real, relative(there, path));
    if (dirname(there) === there)
      return path;
    there = dirname(there);
  }
}
async function besideScript(entry, written, home) {
  const folder = dirname(entry);
  for (const path of [resolve(home, written), resolve(folder, written)]) {
    if (within(await realpath(folder), await leadsTo(path)))
      return path;
  }
  throw new Unfit(`"${written}" is outside of the folder of the script, and nothing is written there`);
}
var Pieces = class {
  data;
  home;
  /** By the real path of the script, the one used last at the end. */
  open = /* @__PURE__ */ new Map();
  /** The last call that has got in line. */
  door = Promise.resolve();
  closed = false;
  /** `data` is the data directory with the toolchain, when the server was told of one; `home` the folder that paths are taken from. */
  constructor(data, home) {
    this.data = data;
    this.home = home;
  }
  /**
   * The tools that draw and probe. Looked up for every call, since they may
   * have been installed since the last one.
   *
   * @throws VsError `X001`, with the command that installs them, when they are not there.
   */
  toolchain() {
    return findToolchain(resolveDataDir(this.data));
  }
  /**
   * Has `work` done with a script as it is on the disk by then. The calls about
   * one script take turns, in the order they came. When the signal aborts, nobody
   * waits for this one any more; what is under way ends by itself.
   */
  async use(written, signal, work) {
    const toolchain = this.toolchain();
    const lined = this.door.then(async () => {
      const entry = await scriptAt(written, this.home);
      const place = this.placeOf(await realpath(entry), entry, toolchain);
      const turn = place.tail.then(async () => {
        signal.throwIfAborted();
        const piece = await place.piece;
        if (!place.fresh)
          await piece.session.refresh();
        place.fresh = false;
        const problem = piece.session.problem();
        if (problem !== null)
          throw new Unfit(`"${written}" cannot be read: ${problem}`);
        signal.throwIfAborted();
        return work(piece);
      });
      place.tail = turn.catch(() => void 0);
      return { turn };
    });
    this.door = lined.catch(() => void 0);
    return unless(signal, lined.then(({ turn }) => turn));
  }
  placeOf(key, entry, toolchain) {
    if (this.closed)
      throw new Error("the server is closing");
    const place = this.open.get(key) ?? { piece: this.start(entry, toolchain), tail: Promise.resolve(), fresh: true };
    this.open.delete(key);
    this.open.set(key, place);
    place.piece.catch(() => this.open.get(key) === place && this.open.delete(key));
    for (const old of [...this.open.keys()].slice(0, -MOST_OPEN))
      this.drop(old);
    return place;
  }
  async start(entry, toolchain) {
    const session = await Session.open(entry, toolchain, { engine: ENGINE_VERSION }, { hashes: false });
    return { session, stills: new StillsPage(session) };
  }
  /** Lets go of a script as soon as the calls about it are done. */
  drop(key) {
    const place = this.open.get(key);
    this.open.delete(key);
    void place.tail.then(() => place.piece).then(({ stills }) => stills.close()).catch(() => void 0);
  }
  /** Closes every browser at once, whatever is under way in them. */
  async close() {
    this.closed = true;
    await Promise.all([...this.open.values()].map(({ piece }) => piece.then(({ stills }) => stills.close()).catch(() => void 0)));
    this.open.clear();
  }
};

// packages/mcp/dist/words.js
var MOST_LINES = 40;
var MOST_PROBLEMS = 10;
var MOST_RUNS = 6;
var MOST_SCENES = 8;
var MOST_NAMES = 5;
var MOST_SHIFTS = 4;
var LINE = 120;
var counted = (n, thing) => `${n} ${thing}${n === 1 ? "" : "s"}`;
var listed = (all) => all.length < 2 ? all[0] ?? "" : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
var at = ({ fps }, frame) => `${Number((frame / fps).toFixed(2))}s`;
function limited(lines, most, help) {
  return lines.length <= most ? [...lines] : [...lines.slice(0, most - 1), `${counted(lines.length - most + 1, "line")} more: ${help}`];
}
function excerpt(line, col) {
  const text = line.trim();
  if (text.length <= LINE)
    return text;
  const place = col - 1 - (line.length - line.trimStart().length);
  const room = LINE - 6;
  const start = Math.max(0, Math.min(text.length - room, place - Math.floor(room / 2)));
  return `${start > 0 ? "..." : ""}${text.slice(start, start + room)}${start + room < text.length ? "..." : ""}`;
}
function problemsInWords(problems, script, all) {
  const errors = problems.filter((d) => d.severity === "error");
  const others = problems.filter((d) => d.severity !== "error");
  const lines = script.text.split(/\r?\n/);
  const shown = [...errors, ...others].slice(0, all ? void 0 : MOST_PROBLEMS);
  const out = shown.flatMap(({ code, file, line, col, message, suggestion, fix }) => {
    const help = suggestion !== void 0 ? `; did you mean "${suggestion}"?` : fix !== void 0 && fix.text !== "" ? `; write ${JSON.stringify(fix.text)}` : "";
    const here = file === script.name;
    return [`${code} ${here ? "" : `${file} `}line ${line}:${col}: ${message}${help}`, ...here && (lines[line - 1] ?? "").trim() !== "" ? [`  | ${excerpt(lines[line - 1], col)}`] : []];
  });
  const left = { errors: Math.max(0, errors.length - shown.length), others: others.length - Math.max(0, shown.length - errors.length) };
  if (left.errors + left.others > 0) {
    out.push(`${listed([...left.errors > 0 ? [counted(left.errors, "error")] : [], ...left.others > 0 ? [counted(left.others, "warning")] : []])} more: detail "full" has them all`);
  }
  return out;
}
function lengthInWords(tl) {
  const size = `${tl.width}x${tl.height} at ${tl.fps} fps`;
  if (tl.scenes.length === 0)
    return `${size}; no scenes yet`;
  const scenes = tl.scenes.slice(0, MOST_SCENES).map(({ name, start, end, transition }) => `${name} ${at(tl, start)} to ${at(tl, end)}${transition === null ? "" : ` (${transition.kind})`}`);
  const left = tl.scenes.length - scenes.length;
  return `${at(tl, tl.duration)} (${counted(tl.duration, "frame")}), ${size}; scene${tl.scenes.length === 1 ? "" : "s"} ${scenes.join(", ")}${left > 0 ? ` and ${left} more` : ""}`;
}
var stretch = (tl, { from, to }) => to - from === 1 ? `frame ${from} (${at(tl, from)})` : `frames ${from} to ${to - 1} (${at(tl, from)} to ${at(tl, to - 1)})`;
function changesInWords(tl, runs, moved, all) {
  const out = [];
  if (runs.length === 0)
    out.push("no frame looks different");
  else if (runs.length === 1 && runs[0].from <= 0 && runs[0].to >= tl.duration)
    out.push(`changed: all ${counted(tl.duration, "frame")}`);
  else {
    const shown = runs.slice(0, all ? void 0 : MOST_RUNS);
    out.push(`changed: ${shown.map((run) => stretch(tl, run)).join(", ")}${shown.length < runs.length ? ` and ${runs.length - shown.length} more` : ""}`);
  }
  const together = [];
  for (const { scene, from, by } of moved) {
    const last = together.at(-1);
    if (last !== void 0 && last.by === by)
      last.scenes.push(scene);
    else
      together.push({ scenes: [scene], from, by });
  }
  if (together.length > 0) {
    out.push(`moved: ${together.map(({ scenes, from, by }) => {
      const names = !all && scenes.length > MOST_NAMES ? `${scenes.slice(0, MOST_NAMES).join(", ")} and ${scenes.length - MOST_NAMES} more` : listed(scenes);
      const one = scenes.length === 1;
      return `${names} start${one ? "s" : ""} ${at(tl, Math.abs(by))} ${by > 0 ? "later" : "earlier"}, ${one ? "" : `${scenes[0]} `}at ${at(tl, from)}`;
    }).join("; ")}`);
  }
  return out;
}
function linesMoved(moved) {
  if (moved.length === 0)
    return null;
  const said = moved.map(({ from, to, by }, i) => {
    const one = from === to;
    return `${one ? `line ${from}` : to === null ? `lines from ${from} on` : `lines ${from} to ${to}`} ${one ? "is" : "are"} ${i === 0 ? "now " : ""}${Math.abs(by)} further ${by > 0 ? "down" : "up"}`;
  });
  return (said.length <= MOST_SHIFTS ? said : [...said.slice(0, MOST_SHIFTS - 1), "...", said.at(-1)]).join(", ");
}
function boardInWords(panels, all) {
  const out = [];
  let scene = null;
  for (const { caption, scene: name, index, frame, label, notes, transition, camera, changes, arrows, turns, also } of panels) {
    if (name !== scene) {
      scene = name;
      out.push(`${caption.title}, ${caption.time.replace("\u2013", "to")}${transition === null ? "" : `, by transition ${transition.name} ${transition.time}`}${caption.intent === null ? "" : `: ${caption.intent}`}`);
      if (all)
        out.push(...caption.notes.map((note) => `  note: ${note}`));
      if (caption.texts.length > 0)
        out.push(`  on screen: ${caption.texts.map((text) => JSON.stringify(text)).join(", ")}`);
    }
    const moving = [...new Set([...arrows, ...turns].flatMap((move) => move.name === null ? [] : [move.name]).concat(also.names))];
    const shown = moving.slice(0, all ? void 0 : MOST_NAMES);
    const more = [...arrows, ...turns].filter((move) => move.name === null).length + also.more + moving.length - shown.length;
    const things = shown.length === 0 ? more === 0 ? "" : counted(more, "thing") : more === 0 ? listed(shown) : `${shown.join(", ")} and ${more} more`;
    const moves = things === "" ? "" : `${things} ${shown.length + more === 1 ? "moves" : "move"}`;
    const told = changes.slice(0, all ? void 0 : MOST_NAMES);
    const others = changes.length - told.length;
    const comings = [...told, ...others === 0 ? [] : [`${others} more ${others === 1 ? "comes or goes" : "come or go"}`]];
    out.push(`  ${index + 1} ${label} ${frame}f${(notes ?? []).map((note) => ` ${JSON.stringify(note)}`).join("")}: ${[...camera, ...moves === "" ? [] : [moves], ...comings].join("; ") || "nothing moves"}`);
  }
  return out;
}

// packages/mcp/dist/work.js
var FRAMES = 12;
var MOST_FRAMES = 36;
var say = (lines, picture) => ({
  content: [
    { type: "text", text: lines.join("\n") },
    ...picture ? [{ type: "image", data: picture.picture.toString("base64"), mimeType: picture.type }] : []
  ]
});
var wrong = (lines) => ({ ...say(lines), isError: true });
var quoted = (names) => listed(names.map((name) => `"${name}"`));
var isError = (d) => d.severity === "error";
function sum(problems) {
  const errors = problems.filter(isError).length;
  const others = problems.length - errors;
  return listed([...errors > 0 ? [counted(errors, "error")] : [], ...others > 0 ? [counted(others, "warning")] : []]);
}
var Args = class {
  tool;
  given;
  constructor(tool, given) {
    this.tool = tool;
    this.given = given;
    const known = Object.keys(tool.inputSchema.properties);
    const strange = Object.keys(given).filter((name) => !known.includes(name) && name !== "detail");
    if (strange.length > 0)
      throw new Unfit(`${tool.name} does not take ${quoted(strange)}: it takes ${listed(known)}`);
  }
  has(name) {
    return this.given[name] !== void 0 && this.given[name] !== null;
  }
  text(name) {
    if (!this.has(name))
      return void 0;
    const value = this.given[name];
    if (typeof value === "number")
      return String(value);
    if (typeof value !== "string" || value.trim() === "")
      throw new Unfit(`"${name}" has to be a text with something in it`);
    return value;
  }
  need(name) {
    const value = this.text(name);
    if (value === void 0)
      throw new Unfit(`${this.tool.name} needs "${name}"`);
    return value;
  }
  flag(name) {
    if (!this.has(name))
      return void 0;
    const value = this.given[name];
    if (typeof value !== "boolean")
      throw new Unfit(`"${name}" is true or false`);
    return value;
  }
  count(name, most) {
    if (!this.has(name))
      return void 0;
    const value = Number(this.given[name]);
    if (!Number.isInteger(value) || value < 1 || value > most)
      throw new Unfit(`"${name}" is a whole number from 1 to ${most}`);
    return value;
  }
  /** A list, also when it comes as one thing or as JSON in a text. */
  list(name) {
    let value = this.given[name];
    if (typeof value === "string" && value.trimStart().startsWith("[")) {
      try {
        value = JSON.parse(value);
      } catch {
        throw new Unfit(`"${name}" has to be a list`);
      }
    }
    return value === void 0 || value === null ? [] : Array.isArray(value) ? value : [value];
  }
  /** Whether everything is wanted, and not only what is needed most often. */
  get all() {
    const detail = this.text("detail");
    if (detail !== void 0 && detail !== "short" && detail !== "full")
      throw new Unfit('"detail" is "short" or "full"');
    return detail === "full";
  }
};
var OPS = ["replace", "insert_after", "delete"];
function editsOf(args) {
  const edits = args.list("edits");
  if (edits.length === 0)
    throw new Unfit('"edits" has no edit in it');
  return edits.map((edit, i) => {
    const { op, at: at2, expect, text } = typeof edit === "object" && edit !== null ? edit : {};
    if (!OPS.includes(op))
      throw new Unfit(`edits[${i}]: "op" is ${listed(OPS.map((o) => `"${o}"`)).replace(" and ", " or ")}`);
    if (typeof at2 !== "string" && typeof at2 !== "number")
      throw new Unfit(`edits[${i}]: "at" is the #id of a statement or the number of its line`);
    if (typeof expect !== "string")
      throw new Unfit(`edits[${i}]: "expect" is the first line of the statement as it is now`);
    if (text !== void 0 && text !== null && typeof text !== "string")
      throw new Unfit(`edits[${i}]: "text" is a text`);
    return { op, at: String(at2), expect, ...typeof text === "string" ? { text } : {} };
  });
}
function refusalInWords({ edit, line, found, why }, name, text) {
  const lines = text.split(/\r?\n/);
  const around = line < 1 ? [] : [line - 2, line - 1, line, line + 1, line + 2].filter((n) => n >= 1 && n <= lines.length && (n === line || lines[n - 1].trim() !== ""));
  return [
    `nothing was changed. edits[${edit}]${line < 1 ? "" : `, line ${line}`}: ${why}`,
    ...line < 1 || found === "" ? [] : [`${name} has there now:`, ...around.map((n) => `  ${n} | ${lines[n - 1].slice(0, 160)}`)]
  ];
}
var Turns = class {
  tail = Promise.resolve();
  take(signal, work) {
    const turn = this.tail.then(() => {
      signal.throwIfAborted();
      return work();
    });
    this.tail = turn.catch(() => void 0);
    return unless(signal, turn);
  }
};
var Work = class {
  pieces;
  /** Two renders at once would each take twice as long. */
  renders = new Turns();
  openings = new Turns();
  /** The editors that this server has opened, by the real paths of their scripts. */
  editors = /* @__PURE__ */ new Map();
  doing = {
    vs_check: (args, call) => this.check(args, call),
    vs_apply: (args, call) => this.apply(args, call),
    vs_sheet: (args, call) => this.sheet(args, call),
    vs_board: (args, call) => this.board(args, call),
    vs_explain: (args, call) => this.explain(args, call),
    vs_render: (args, call) => this.render(args, call),
    vs_editor: (args, call) => this.editor(args, call)
  };
  /** `data` is the data directory with the toolchain; `home` the project folder, which paths are taken from. */
  constructor({ data, home }) {
    this.pieces = new Pieces(data, home);
  }
  async run(name, given, call) {
    try {
      return await this.doing[name](new Args(TOOLS.find((tool) => tool.name === name), given), call);
    } catch (error) {
      if (error instanceof Unfit || error instanceof VsError || error instanceof TimeProblem)
        return wrong([error.message]);
      throw error;
    }
  }
  /** Ends everything that is open. */
  async close() {
    await Promise.all([this.pieces.close(), ...[...this.editors.values()].map((editor) => editor.close())]);
  }
  /** What a script compiles to. */
  good(session) {
    const { timeline, diagnostics } = session.state();
    if (timeline === null || diagnostics.some(isError)) {
      const name = basename(session.entry);
      throw new Unfit([`${name} has to compile first: it has ${sum(diagnostics.filter(isError))}`, ...problemsInWords(diagnostics.filter(isError), { name, text: session.text() }, false)].join("\n"));
    }
    return timeline;
  }
  /** The same, of a piece that has something to look at. */
  seen(session) {
    const timeline = this.good(session);
    if (!(timeline.duration > 0))
      throw new Unfit(`${basename(session.entry)} has no scenes yet, so there is nothing to see`);
    return timeline;
  }
  check(args, { signal }) {
    const all = args.all;
    return this.pieces.use(args.need("file"), signal, async ({ session }) => {
      const { timeline, diagnostics } = session.state();
      const name = basename(session.entry);
      const head = timeline === null || diagnostics.some(isError) ? `${name} does not compile: ${sum(diagnostics)}` : `${name}: ${diagnostics.length === 0 ? "no problems" : sum(diagnostics)}. ${lengthInWords(timeline)}`;
      return say([head, ...problemsInWords(diagnostics, { name, text: session.text() }, all)]);
    });
  }
  apply(args, { signal }) {
    const edits = editsOf(args);
    const all = args.all;
    const pictures = args.flag("pictures") ?? true;
    return this.pieces.use(args.need("file"), signal, async ({ session, stills }) => {
      const name = basename(session.entry);
      const text = session.text();
      const was = session.state();
      const edited = applyEdits(text, edits);
      if ("refused" in edited)
        return wrong(refusalInWords(edited.refused, name, text));
      if (edited.text === text)
        return say([`${name} says this already: nothing was changed`]);
      const attempt = await session.attempt(edited.text);
      const { timeline, diagnostics } = attempt.state;
      if (timeline === null || diagnostics.some(isError)) {
        const errors = diagnostics.filter(isError);
        const before = was.diagnostics.filter(isError).length;
        return wrong([
          `nothing was saved: with ${edits.length === 1 ? "this edit" : "these edits"} ${name} has ${sum(errors)}${before > 0 ? ` (it had ${before} before)` : ""}`,
          ...problemsInWords(errors, { name, text: edited.text }, all)
        ]);
      }
      if (!await writeText(session.entry, name, edited.text, text))
        return wrong([`nothing was saved: somebody else has just changed ${name}. Look at it again, and then apply what still fits`]);
      attempt.keep();
      const known = new Set(was.diagnostics.map((d) => `${d.code} ${d.message}`));
      const fresh = all ? diagnostics : diagnostics.filter((d) => !known.has(`${d.code} ${d.message}`));
      const runs = was.timeline === null ? [{ from: 0, to: timeline.duration }] : changedFrames(was.timeline, timeline);
      const lines = [
        `saved ${name}`,
        ...changesInWords(timeline, runs, was.timeline === null ? [] : movedScenes(was.timeline, timeline), all),
        linesMoved(edited.moved) ?? "",
        ...fresh.length === 0 ? [] : [`${sum(fresh)}${all ? "" : ` that ${fresh.length === 1 ? "was" : "were"} not there before`}:`, ...problemsInWords(fresh, { name, text: edited.text }, all)]
      ].filter((line) => line !== "");
      const frames = pictures ? tellingFrames(timeline, runs, FRAMES) : [];
      if (frames.length === 0)
        return say(lines);
      try {
        return say(lines, await stills.sheet(timeline, frames, { signal }));
      } catch (error) {
        signal.throwIfAborted();
        return say([...lines, `there is no picture of it: ${error instanceof Error ? error.message : String(error)}`]);
      }
    });
  }
  sheet(args, { signal }) {
    const at2 = args.list("at").map(String);
    const [from, to, count] = [args.text("from"), args.text("to"), args.count("count", MOST_FRAMES)];
    if (at2.length > 0 && (from ?? to ?? count) !== void 0)
      throw new Unfit('"at" shows just those times: leave out "from", "to" and "count", or "at"');
    if (at2.length > MOST_FRAMES)
      throw new Unfit(`"at" has ${at2.length} times, and there is room for ${MOST_FRAMES}`);
    return this.pieces.use(args.need("file"), signal, async ({ session, stills }) => {
      const timeline = this.seen(session);
      const last = timeline.duration - 1;
      const frame = (written, end) => {
        const found = frameAt(timeline, written);
        if (found >= 0 && found <= (end ? last + 1 : last))
          return found;
        if (found === last + 1)
          return last;
        throw new Unfit(`"${written}" is frame ${found}, and the piece has the frames 0 to ${last}`);
      };
      let frames;
      if (at2.length > 0)
        frames = at2.map((written) => frame(written, false));
      else if (from === void 0 && to === void 0)
        frames = tellingFrames(timeline, [{ from: 0, to: timeline.duration }], count ?? FRAMES);
      else {
        const [first, end] = [from === void 0 ? 0 : frame(from, false), to === void 0 ? timeline.duration : frame(to, true)];
        if (end <= first)
          throw new Unfit(`there is nothing between frame ${first} and frame ${end}: "to" has to be later than "from"`);
        frames = evenFrames(first, end, count ?? FRAMES);
      }
      return say([`${basename(session.entry)}, ${counted(frames.length, "frame")}: ${frames.map((f) => `${f}f (${shownTime(timeline, f)})`).join(", ")}`], await stills.sheet(timeline, frames, { signal }));
    });
  }
  board(args, { signal }) {
    const all = args.all;
    return this.pieces.use(args.need("file"), signal, async ({ session, stills }) => {
      const timeline = this.seen(session);
      const paths = await boardProject(session, { stills, signal });
      const words = boardInWords(boardPanels(timeline), all);
      const sheets = [paths.length === 1 ? "The sheet:" : `The ${paths.length} sheets, of which the first is shown:`, ...paths];
      return say([...all ? words : limited(words, MOST_LINES - sheets.length, 'detail "full" has them'), ...sheets], { picture: await readFile(paths[0]), type: "image/png" });
    });
  }
  async explain(args, { signal }) {
    const [code, at2, id, all] = [args.text("code"), args.text("at"), args.text("id"), args.all];
    if (code !== void 0) {
      const words = explainCode(code) ?? TOOL_CODES.get(code.trim().toUpperCase());
      if (words === void 0)
        throw new Unfit(`there is no code "${code}": a problem begins with its code, as E209`);
      return say([words]);
    }
    if (at2 === void 0 && id === void 0)
      throw new Unfit('say what to explain: a time as "at", an element as "id", or a "code"');
    return this.pieces.use(args.need("file"), signal, async ({ session }) => {
      const timeline = this.good(session);
      const frame = at2 === void 0 ? null : frameAt(timeline, at2);
      const text = id === void 0 ? explainAt(timeline, frame) : explainElement(timeline, id, frame);
      if (text === null)
        throw new Unfit(unknownElement(timeline, id));
      const lines = text.trimEnd().split("\n");
      if (all || lines.length <= MOST_LINES)
        return say(lines);
      const heads = lines.filter((line) => !line.startsWith("    "));
      const help = `detail "full" has them all${id === void 0 ? ', and "id" those of one element' : ""}`;
      return say(heads.length < MOST_LINES ? [...heads, `the values are left out: ${help}`] : limited(heads, MOST_LINES, help));
    });
  }
  async render(args, { signal, progress }) {
    const file = args.need("file");
    const [from, to, draft, out] = [args.text("from"), args.text("to"), args.flag("draft") ?? false, args.text("out")];
    const toolchain = this.pieces.toolchain();
    const entry = await scriptAt(file, this.pieces.home);
    if (out !== void 0 && extname2(out).toLowerCase() !== ".mp4")
      throw new Unfit(`"out" is the path of an .mp4, not "${out}"`);
    const target = out === void 0 ? void 0 : await besideScript(entry, out, this.pieces.home);
    return this.renders.take(signal, async () => {
      const session = await Session.open(entry, toolchain, { engine: ENGINE_VERSION });
      const timeline = this.seen(session);
      const began = performance.now();
      let [gpu, instead] = ["", ""];
      const result = await renderProject(session, {
        out: target,
        draft,
        signal,
        from: from === void 0 ? void 0 : frameAt(timeline, from),
        to: to === void 0 ? void 0 : frameAt(timeline, to),
        onProgress: (step) => {
          if (step.phase === "drawing")
            gpu = step.renderer;
          else if (step.phase === "drawn")
            progress(step.frames, step.of, `drawn ${step.frames} of ${counted(step.of, "frame")}`);
          else if (step.phase === "fallback")
            instead = step.reason;
        }
      });
      const { size } = await stat(result.output);
      const took = `${Number(((performance.now() - began) / 1e3).toFixed(1))}s`;
      const parts = result.rendered + result.reused;
      const warnings = session.state().diagnostics.length;
      return say([
        result.output,
        `${Number(result.seconds.toFixed(2))}s (${counted(result.frames, "frame")}), ${result.width}x${result.height} at ${timeline.fps} fps, ${(size / 1e6).toFixed(1)} MB`,
        result.rendered === 0 ? `nothing had to be drawn: it was all there from before (${took})` : `drew ${result.rendered} of ${counted(parts, "part")} in ${took}${gpu === "" ? "" : ` on ${gpu}`}${result.reused > 0 ? "; the others were there from before" : ""}`,
        ...instead === "" ? [] : [`FFmpeg encoded it in place of the browser: ${instead}`],
        ...warnings === 0 ? [] : [`${counted(warnings, "warning")}: vs_check has ${warnings === 1 ? "it" : "them"}`]
      ]);
    });
  }
  editor(args, { signal }) {
    const file = args.need("file");
    const toolchain = this.pieces.toolchain();
    return this.openings.take(signal, async () => {
      const entry = await scriptAt(file, this.pieces.home);
      const name = basename(entry);
      const key = await realpath2(entry);
      const open = this.editors.get(key)?.url ?? await editorOf(entry);
      if (open !== null)
        return say([open, `the editor is open there already, and shows ${name} as it is saved`]);
      const editor = await openEditor(entry, toolchain);
      this.editors.set(key, editor);
      return say([editor.url, `the editor shows ${name} there, and every change as it is saved, for as long as this conversation is open. Give the user the address as a link`]);
    });
  }
};
export {
  Work,
  prepareProgram
};
