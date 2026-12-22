/**
 * The formatter: the text of a `.vs` file to its one canonical form.
 *
 * It prints from the syntax tree, so every spelling the parser accepts comes
 * out the same way:
 *   - two spaces of indentation for each block, one space between words,
 *     ` -> ` with a space on each side, `, ` after a comma, nothing at the end
 *     of a line;
 *   - a header ends with a colon exactly when something is indented under it;
 *   - clauses in the order of the language reference: `project "NAME" WxH @FPS`,
 *     `scene NAME for D origin X Y Z intent "…"`, `rect W H radius R at T for D`,
 *     `music "PATH" from T gain DB`, `-> VALUES ease NAME over DUR`;
 *   - a number in plain digits (`0.5`, never `.5`, `+5`, `1.50` or `5e-7`), and
 *     a time moved by a duration with no spaces (`end-6f`);
 *   - a bare number that stands for a percent, a length, an angle or a gain is
 *     given its unit (`scale 1.05` is `scale 105%`, `pos 5 6` is `pos 5px 6px`).
 *     The numbers of an element header are left as they are written, and so is
 *     the value of a `let`, whose kind only the place it is used in knows;
 *   - a calculation in brackets, with one space on each side of an operator, none
 *     inside the ends of a bracket, and no bracket that says nothing
 *     (`(50% + 2 * 3px)`); numbers in it keep the unit they have or lack;
 *   - an ID after two spaces (`rect 10 10:  #box`), a comment after a statement
 *     after two spaces, a comment as `# text`;
 *   - at most one blank line in a row, none at the start or the end of the
 *     file, and one line break at the end.
 *
 * Three things about a file are not the formatter's to change and are kept:
 * how its lines end (the first line break of the file decides for all of
 * them), a byte order mark, and the text of every string and comment.
 *
 * What it promises: a file with a syntax error comes back untouched; a file
 * that is already canonical comes back identical; and no comment, ID or value
 * is ever lost. The last is not left to the printer being right: `format` reads
 * its own output back and hands over the original text if the two trees differ.
 */
import { PROPERTIES, findProperty, type PropertyPlace, type SlotKind } from "./compile/properties.js";
import { convert, type NumberKind } from "./compile/units.js";
import type { ExprNode, File, MposValue, NumValue, Stmt, TimeExpr, Unit, Value } from "./syntax/ast.js";
import { MAX_NUMBER, quoteString } from "./syntax/lexer.js";
import { parse } from "./syntax/parser.js";

/**
 * A number in plain decimal digits. JavaScript writes very large and very small
 * numbers with an exponent (`1e-7`), which the language cannot read back; this
 * writes the same digits with the point moved, so the text always reads back as
 * exactly the number it came from.
 */
export function plainNumber(n: number): string {
  const text = String(n);
  const e = text.indexOf("e");
  if (e < 0) return text;
  const negative = text.startsWith("-");
  const [whole = "", fraction = ""] = text.slice(negative ? 1 : 0, e).split(".");
  const digits = whole + fraction;
  /** Where the point goes, counted in digits from the left. */
  const point = whole.length + Number(text.slice(e + 1));
  let out: string;
  if (point <= 0) out = `0.${"0".repeat(-point)}${digits}`;
  else if (point >= digits.length) out = digits + "0".repeat(point - digits.length);
  else out = `${digits.slice(0, point)}.${digits.slice(point)}`;
  return negative ? `-${out}` : out;
}

/** A hundred times a number, worked out on its digits so that nothing is rounded: `1.05` gives `105`, not `105.00000000000001`. */
function timesHundred(n: number): number {
  const text = plainNumber(n);
  const negative = text.startsWith("-");
  const [whole = "", fraction = ""] = (negative ? text.slice(1) : text).split(".");
  const padded = fraction.padEnd(2, "0");
  const moved = `${whole}${padded.slice(0, 2)}.${padded.slice(2)}0`;
  return Number(negative ? `-${moved}` : moved);
}

/** The unit a bare number is given in a place of this kind; `undefined` where a bare number is the way to write it. */
function unitFor(kind: SlotKind | undefined): Unit | undefined {
  switch (kind) {
    case "percent":
      return "%";
    case "length":
    case "lengthX":
    case "lengthY":
      return "px";
    case "angle":
      return "deg";
    case "gain":
      return "db";
    default:
      return undefined;
  }
}

/** The size of the frame does not matter to any conversion made here; `convert` only needs to be given one. */
const ANY_FRAME = { width: 1, height: 1 };

/**
 * Gives a bare number the unit of the place it is written in. The rewrite is
 * made only when the compiler reads the new spelling as exactly the number it
 * read the old one as. That always holds for a length, an angle and a gain. A
 * ratio becomes a percent that is then divided by a hundred again, and for
 * some fractions that does not come back to the same number (`33.3 / 100` is
 * not `0.333`); such a ratio is left as it is written, and so is one whose
 * percent would be larger than a number may be.
 */
function settle(v: Value | undefined, kind: SlotKind | undefined): void {
  if (v === undefined || v.kind !== "num" || v.unit !== "") return;
  const unit = unitFor(kind);
  if (unit === undefined) return;
  const value = unit === "%" ? timesHundred(v.value) : v.value;
  if (Math.abs(value) > MAX_NUMBER) return;
  if (convert(value, unit, kind as NumberKind, ANY_FRAME) !== convert(v.value, "", kind as NumberKind, ANY_FRAME)) return;
  v.value = value;
  v.unit = unit;
}

/**
 * What each value of a property is, in the place it is written. For a property
 * written where it does not apply (the compiler's E212) the kinds are those it
 * has where it does apply, as long as those agree on what a bare number means.
 * An unknown property has none, and is printed as it is written.
 */
function slotsOf(name: string, place: PropertyPlace): readonly (SlotKind | undefined)[] {
  const found = findProperty(name, place);
  if (typeof found !== "string") return found.slots;
  const slots: (SlotKind | undefined)[] = [];
  if (found === "unknown") return slots;
  for (const spec of PROPERTIES) {
    if (spec.name !== name) continue;
    spec.slots.forEach((kind, i) => {
      if (i >= slots.length) slots.push(kind);
      else if (unitFor(slots[i]) !== unitFor(kind)) slots[i] = undefined;
    });
  }
  return slots;
}

/** Rewrites, in place, every bare number of a tree that has a canonical unit. A loop, not recursion: blocks nest as deep as the author likes. */
function settleUnits(file: File): void {
  const stack: { body: readonly Stmt[]; place: PropertyPlace }[] = [{ body: file.body, place: "scene" }];
  for (let block = stack.pop(); block !== undefined; block = stack.pop()) {
    for (const s of block.body) {
      switch (s.kind) {
        case "prop": {
          const slots = slotsOf(s.name, block.place);
          for (const tuple of [s.chain.start, ...s.chain.steps.map((step) => step.values)]) tuple.forEach((v, i) => settle(v, slots[i]));
          break;
        }
        case "music":
          settle(s.gain, "gain");
          break;
        case "scene":
          // The compiler reads an origin as it reads a position.
          if (s.origin !== undefined) (["lengthX", "lengthY", "length"] as const).forEach((kind, i) => settle(s.origin![i], kind));
          stack.push({ body: s.body, place: "scene" });
          break;
        case "element":
          stack.push({ body: s.body, place: s.element });
          break;
        default:
          break;
      }
    }
  }
}

// ---- printing ----

const num = (v: NumValue): string => plainNumber(v.value) + v.unit;
const mpos = (v: MposValue): string => `@${plainNumber(v.bar)}:${plainNumber(v.beat)}${v.sixteenth === undefined ? "" : `.${plainNumber(v.sixteenth)}`}`;

function value(v: Value): string {
  switch (v.kind) {
    case "num":
      return num(v);
    case "color":
      return `#${v.hex}`;
    case "str":
      return quoteString(v.value);
    case "ident":
      return v.name;
    case "size":
      return `${plainNumber(v.w)}x${plainNumber(v.h)}`;
    case "fps":
      return `@${plainNumber(v.value)}`;
    case "mpos":
      return mpos(v);
    case "paint": {
      const parts = v.stops.map(value);
      // The tree keeps the angle as a number of degrees, so `45` and `45deg` both come out as `45deg`.
      if (v.angle !== undefined) parts.push(`${plainNumber(v.angle)}deg`);
      return `${v.paint}(${parts.join(", ")})`;
    }
    case "expr":
      return "op" in v.node && v.node.op !== "call" ? `(${node(v.node)})` : "kind" in v.node && v.node.kind !== "var" && v.node.kind !== "paint" ? `(${value(v.node)})` : node(v.node);
    case "mix":
    case "lost":
      return ""; // made by the expansion, and in no tree that is printed
  }
}

/** How tightly an operator holds what is beside it. A looser one inside a tighter one needs brackets. */
function strength(n: ExprNode): number {
  if (!("op" in n) || n.op === "call") return 4;
  if (n.op === "neg") return 3;
  return n.op === "*" || n.op === "/" ? 2 : n.op === "+" || n.op === "-" ? 1 : 0;
}

/** A part of a calculation, without the brackets around it: one space around each operator, and no bracket that says nothing. */
function node(n: ExprNode): string {
  if (!("op" in n)) return n.kind === "var" ? `$${n.name}` : value(n);
  if (n.op === "call") return `${n.name}(${n.args.map(node).join(", ")})`;
  const own = strength(n);
  const side = (part: ExprNode, least: number): string => (strength(part) < least ? `(${node(part)})` : node(part));
  if (n.op === "neg") return `-${side(n.a, own + 1)}`;
  // Read from left to right, so the right side needs brackets at the same strength. Of two comparisons, either side does.
  return `${side(n.a, own === 0 ? 1 : own)} ${n.op} ${side(n.b, own + 1)}`;
}

const tuple = (values: readonly Value[]): string => values.map(value).join(" ");

function time(t: TimeExpr): string {
  return value(t.base) + t.offsets.map((o) => o.sign + value(o.value)).join("");
}

/** A comment as it is written: `# text`. One that starts with another `#` keeps its row of marks unbroken (`## heading`, `#######`). */
function comment(text: string): string {
  if (text === "") return "#";
  return text.startsWith("#") ? `#${text}` : `# ${text}`;
}

/** A statement without its colon, its ID and its comment. */
function head(s: Exclude<Stmt, { kind: "blank" | "comment" }>): string {
  switch (s.kind) {
    case "project":
      return `project ${quoteString(s.name.value)}${s.size === undefined ? "" : ` ${value(s.size)}`}${s.fps === undefined ? "" : ` ${value(s.fps)}`}`;
    case "palette":
      return `palette ${s.entries.map((e) => `${e.name} ${value(e.color)}`).join(", ")}`;
    case "tempo":
      return `tempo ${value(s.bpm)}${s.offset === undefined ? "" : ` offset ${time(s.offset)}`}`;
    case "music":
      return `music ${quoteString(s.path.value)}${s.from === undefined ? "" : ` from ${time(s.from)}`}${s.gain === undefined ? "" : ` gain ${value(s.gain)}`}`;
    case "imageDecl":
      return `image ${s.name} = ${quoteString(s.path.value)}`;
    case "let":
      return `let ${s.name} = ${value(s.value)}`;
    case "mark":
      return `mark ${s.name} at ${time(s.at)}`;
    case "seed":
      return `seed ${value(s.value)}`;
    case "lens":
      return `lens ${value(s.value)}`;
    case "bg":
      return `bg ${value(s.paint)}`;
    case "scene": {
      let out = `scene ${s.name}`;
      if (s.duration !== undefined) out += ` for ${value(s.duration)}`;
      if (s.origin !== undefined) out += ` origin ${s.origin.map(value).join(" ")}`;
      if (s.intent !== undefined) out += ` intent ${quoteString(s.intent.value)}`;
      return out;
    }
    case "note":
      return `note ${quoteString(s.text.value)}`;
    case "element": {
      let out: string = s.element;
      for (const a of s.args) out += ` ${value(a)}`;
      if (s.radius !== undefined) out += ` radius ${value(s.radius)}`;
      if (s.at !== undefined) out += ` at ${time(s.at)}`;
      if (s.duration !== undefined) out += ` for ${value(s.duration)}`;
      return out;
    }
    case "prop": {
      let out = `${s.name} ${tuple(s.chain.start)}`;
      for (const step of s.chain.steps) {
        out += ` -> ${tuple(step.values)}`;
        if (step.ease !== undefined) out += ` ease ${step.ease}`;
        if (step.over !== undefined) out += ` over ${value(step.over)}`;
      }
      if (s.chain.at !== undefined) out += ` at ${time(s.chain.at)}`;
      return out;
    }
    case "flash":
      return `flash ${value(s.color)} ${value(s.duration)}${s.at === undefined ? "" : ` at ${time(s.at)}`}`;
  }
}

const hasBlock = (s: Stmt): s is Extract<Stmt, { kind: "scene" | "element" }> => (s.kind === "scene" || s.kind === "element") && s.body.length > 0;

/** The lines of a file, without their line breaks. A loop over an explicit stack, as in the parser. */
function print(file: File): string[] {
  const lines: string[] = [];
  const stack: { body: readonly Stmt[]; next: number; depth: number }[] = [{ body: file.body, next: 0, depth: 0 }];
  while (stack.length > 0) {
    const top = stack[stack.length - 1]!;
    const s = top.body[top.next++];
    if (s === undefined) {
      stack.pop();
      continue;
    }
    if (s.kind === "blank") {
      // One blank line at most, and none before the first line of the file.
      if (lines.length > 0 && lines[lines.length - 1] !== "") lines.push("");
      continue;
    }
    let text: string;
    if (s.kind === "comment") text = comment(s.text);
    else {
      text = head(s);
      if (hasBlock(s)) text += ":";
      if (s.id !== undefined) text += `  #${s.id}`;
      if (s.comment !== undefined) text += `  ${comment(s.comment)}`;
    }
    lines.push("  ".repeat(top.depth) + text);
    if (hasBlock(s)) stack.push({ body: s.body, next: 0, depth: top.depth + 1 });
  }
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

// ---- the check ----

/** Where things were written is the one part of a tree that formatting is meant to change. */
const POSITIONS: ReadonlySet<string> = new Set(["span", "idSpan", "nameSpan", "easeSpan"]);

/** True when two pieces of a tree say the same thing. Positions are not compared, and the body of a block is left to `sameTree`. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => same(item, b[i]));
  }
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const said = (o: Record<string, unknown>): string[] => Object.keys(o).filter((k) => !POSITIONS.has(k) && k !== "body" && o[k] !== undefined);
  const keys = said(x);
  return keys.length === said(y).length && keys.every((k) => Object.hasOwn(y, k) && same(x[k], y[k]));
}

/** True when two files hold the same statements, in the same blocks, with the same values, IDs and comments. Blank lines are not compared. */
function sameTree(a: File, b: File): boolean {
  const lines = (body: readonly Stmt[]): Stmt[] => body.filter((s) => s.kind !== "blank");
  const stack: [Stmt[], Stmt[]][] = [[lines(a.body), lines(b.body)]];
  for (let pair = stack.pop(); pair !== undefined; pair = stack.pop()) {
    const [x, y] = pair;
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) {
      const s = x[i]!;
      const t = y[i]!;
      if (!same(s, t)) return false;
      if ((s.kind === "scene" || s.kind === "element") && (t.kind === "scene" || t.kind === "element")) stack.push([lines(s.body), lines(t.body)]);
    }
  }
  return true;
}

// ---- the whole ----

/** The canonical text of a file and the tree it was printed from; `null` for a file with a syntax error. */
function reprint(text: string, file: string): { text: string; tree: File } | null {
  const { ast, diagnostics } = parse(text, file);
  // A line the parser could not read is not in the tree, and printing the tree would drop it.
  if (diagnostics.some((d) => d.severity === "error")) return null;
  settleUnits(ast);
  const firstBreak = text.indexOf("\n");
  const eol = firstBreak > 0 && text[firstBreak - 1] === "\r" ? "\r\n" : "\n";
  const bom = text.charCodeAt(0) === 0xfeff ? "\uFEFF" : "";
  return { text: bom + print(ast).map((line) => line + eol).join(""), tree: ast };
}

/**
 * `format` without its final check. It is here for the tests, which compare
 * the two to know that the check never has to step in.
 */
export function formatUnchecked(text: string, file: string): string {
  return reprint(text, file)?.text ?? text;
}

/**
 * Formats the text of a `.vs` file. `file` is only the name diagnostics would
 * carry; the result does not depend on it.
 *
 * The text comes back unchanged when it has a syntax error. Formatting is
 * idempotent, and never changes what the file compiles to: only line numbers
 * move.
 */
export function format(text: string, file: string): string {
  const printed = reprint(text, file);
  if (printed === null) return text;
  // The printer's work is read back: if anything but layout differs, the file is better left alone than damaged.
  const again = parse(printed.text, file);
  if (again.diagnostics.length > 0 || !sameTree(printed.tree, again.ast)) return text;
  return printed.text;
}
