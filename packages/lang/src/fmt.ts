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
 *     `scene NAME for D origin X Y Z intent "…" transition NAME WHAT D rows N bars C, C ease NAME`, `rect W H radius R at T for D`,
 *     `row gap G align WORD stagger D from WORD at T for D`, `grid N gap X Y cell W H`,
 *     `ring R start A arc A face WORD`, `panel hug X Y radius R`, `rect around NAME X Y radius R`,
 *     `music "PATH" from T gain DB`, `-> VALUES ease NAME over DUR`,
 *     `use NAME(VALUE, NAME=VALUE) at T for D`,
 *     `repeat N as NAME stagger D from WORD at T until T`,
 *     `each letter stagger D from WORD at T`, and `each path` the same,
 *     `in NAME WHAT D by letter stagger D from WORD ease NAME at T`,
 *     `type D cursor WORD at T`, `decode D stagger D from WORD at T`,
 *     `-> VALUES smooth ease NAME over DUR every D times N at T`,
 *     `wiggle NAME AMOUNT every D seed N at T`,
 *     `palette ease NAME over D every D times N at T`;
 *   - a number in plain digits (`0.5`, never `.5`, `+5`, `1.50` or `5e-7`; what
 *     `count` counts to keeps its zeros, since it is shown with as many, and how
 *     far a place is from an element its sign, `pos title +5px -5px`), and a time
 *     moved by a duration with no spaces (`end-6f`);
 *   - a bare number that stands for a percent, a length, an angle, a gain or a rate is
 *     given its unit (`scale 1.05` is `scale 105%`, `pos 5 6` is `pos 5px 6px`).
 *     In a gradient so are the angle, the places and what has a name.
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
import { PAINT_NUMBERS, PROPERTIES, findProperty, isOldSwitch, type PropertyPlace, type SlotKind } from "./compile/properties.js";
import { transitionOf } from "./compile/transitions.js";
import { convert, type NumberKind } from "./compile/units.js";
import {
  isHeader, type Chain, type ExprNode, type File, type Header, type MposValue, type Moving, type NumValue, type PaintValue, type PaletteEntry, type Scalar, type Stagger, type Stmt,
  type TimeExpr, type Timed, type TransitionClause, type Unit, type Value,
} from "./syntax/ast.js";
import { MAX_NUMBER, quoteString } from "./syntax/lexer.js";
import { TAKES } from "./syntax/parse/moves.js";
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
    case "rate":
      return "fps";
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

/** The same for the numbers in a gradient or a pattern, which mean the same wherever it stands: also as a part of a calculation. */
function settlePaint(n: ExprNode | undefined): void {
  if (n === undefined) return;
  if ("op" in n) {
    if (n.op === "call") n.args.forEach(settlePaint);
    else {
      settlePaint(n.a);
      if (n.op !== "neg") settlePaint(n.b);
    }
  } else if (n.kind === "expr") settlePaint(n.node);
  else if (n.kind === "paint") {
    for (const place of n.places ?? []) settle(place ?? undefined, "percent");
    const known = PAINT_NUMBERS[n.paint];
    for (const { name, value } of n.values ?? []) settle(value, Object.hasOwn(known, name) ? known[name]!.kind : undefined);
  }
}

/** The same for the number of a transition. What stands in its place may be how long that takes, which is a time and has a unit. */
function settleTransition({ name, args }: TransitionClause): void {
  const takes = transitionOf(name.name)?.takes;
  if (takes === "angle" || takes === "length") settle(args[0]?.[0], takes);
}

/** Every value of a chain, one tuple after the other. */
const tuplesOf = (c: Chain): Value[][] => [c.start, ...c.steps.flatMap((step) => ("hold" in step ? [] : [step.values]))];

/**
 * What each value of a property is, in the place it is written. For a property
 * written where it does not apply (the compiler's E212) the kinds are those it
 * has where it does apply, as long as those agree on what a bare number means.
 * An unknown property has none, and is printed as it is written. `null` is a
 * place that is not known, such as in a style.
 */
function slotsOf(name: string, place: PropertyPlace | null): readonly (SlotKind | undefined)[] {
  // Its point has one word or two, and then all that is a number is a distance.
  if (name === "pin") return Array.from({ length: 4 }, () => "lengthX" as const);
  const found = place === null ? "anywhere" : findProperty(name, place);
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

/** Rewrites, in place, every bare number of a tree that has a canonical unit, and what has another name today. A loop, not recursion: blocks nest as deep as the author likes. */
function settleUnits(file: File): void {
  const stack: { body: readonly Stmt[]; place: PropertyPlace | null }[] = [{ body: file.body, place: "scene" }];
  for (let block = stack.pop(); block !== undefined; block = stack.pop()) {
    for (const s of block.body) {
      switch (s.kind) {
        case "prop": {
          if (block.place !== "scene" && isOldSwitch(s.name, s.chain.start)) s.name = "motionblur";
          const slots = slotsOf(s.name, block.place);
          for (const tuple of tuplesOf(s.chain)) {
            // Behind the name of an element stands how far from it, in as many numbers as a place has.
            const name = (s.name === "pos" || s.name === "look") && tuple[0]?.kind === "ident" && tuple.length > slots.length ? 1 : 0;
            tuple.forEach((v, i) => settle(v, slots[i - name]));
            tuple.forEach(settlePaint);
          }
          settle(s.fade, "percent");
          settle(s.taper, "percent");
          break;
        }
        case "moveProp": {
          const slots = slotsOf(s.name, block.place);
          s.amounts.forEach((v, i) => settle(v, slots[i]));
          break;
        }
        case "bg":
          tuplesOf(s.chain).forEach((tuple) => tuple.forEach(settlePaint));
          break;
        case "move":
          // What stands behind a name is an angle at the most: how long it takes is a time, which has a unit.
          if (TAKES.get(s.name.name) === "angle") settle(s.args[0], "angle");
          break;
        case "let":
          settlePaint(s.value);
          break;
        case "music":
          settle(s.gain, "gain");
          break;
        case "expect":
          if (s.what === "margin") settle(s.bound?.value, "percent");
          break;
        case "scene":
          // The compiler reads an origin as it reads a position.
          if (s.origin !== undefined) (["lengthX", "lengthY", "length"] as const).forEach((kind, i) => settle(s.origin![i], kind));
          if (s.transition !== undefined) settleTransition(s.transition);
          stack.push({ body: s.body, place: "scene" });
          break;
        case "element":
          stack.push({ body: s.body, place: s.element });
          break;
        case "repeat":
        case "each":
        case "use":
          if (s.kind === "each") s.items.forEach((item) => item.forEach(settlePaint));
          if (s.kind === "use") s.args.forEach((arg) => settlePaint(arg.value));
          stack.push({ body: s.body, place: "group" });
          break;
        case "def":
          s.params.forEach((p) => settlePaint(p.default));
          stack.push({ body: s.body, place: null });
          break;
        case "em":
        case "units":
          // What is written there means what it means under the text, or the drawing.
          stack.push({ body: s.body, place: s.kind === "units" && s.by === "path" ? "svg" : "text" });
          break;
        default:
          break;
      }
    }
  }
}

// ---- printing ----

/** A number with the zeros at its end that it was written with. */
function withZeros(text: string, digits: number | undefined): string {
  if (digits === undefined) return text;
  const [whole, fraction = ""] = text.split(".");
  return `${whole}.${fraction.padEnd(digits, "0")}`;
}

/** A number; one with parts in several units, which only a calculation comes to, in brackets. */
function num(v: NumValue): string {
  const first = (v.plus ? "+" : "") + withZeros(plainNumber(v.value), v.digits) + v.unit;
  return v.more === undefined ? first : `(${first}${v.more.map((p) => ` ${p.value < 0 ? "-" : "+"} ${plainNumber(Math.abs(p.value))}${p.unit}`).join("")})`;
}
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
    case "paint":
      return paint(v);
    case "expr":
      return "op" in v.node && v.node.op !== "call" ? `(${node(v.node)})` : "kind" in v.node && v.node.kind !== "var" && v.node.kind !== "paint" ? `(${value(v.node)})` : node(v.node);
    case "mix": {
      const [a, b] = v.of.map(value);
      const mixed = b === undefined ? a! : `mix(${a}, ${b}, ${plainNumber(timesHundred(v.t))}%)`;
      return v.alpha === 1 ? mixed : `alpha(${mixed}, ${plainNumber(timesHundred(v.alpha))}%)`;
    }
    case "lost":
      return "?";
  }
}

function paint(v: PaintValue): string {
  // The colours of a `gradientmap` have no brackets around them, so every calculation has its own.
  if (v.paint === "map") return v.stops.map((stop, i) => value(stop) + (v.places?.[i] ? ` ${value(v.places[i]!)}` : "")).join(", ");
  const parts = v.stops.map((stop, i) => {
    const place = v.places?.[i];
    if (!place) return inBrackets(stop);
    const at = inBrackets(place);
    // Behind a colour, a minus would take it away from that.
    return `${inBrackets(stop)} ${at.startsWith("-") ? `(${at})` : at}`;
  });
  // The tree keeps the angle as a number of degrees, so `45` and `45deg` both come out as `45deg`.
  if (v.angle !== undefined) parts.push(`${plainNumber(v.angle)}deg`);
  for (const { name, value } of v.values ?? []) parts.push(`${name}=${inBrackets(value)}`);
  return `${v.paint}(${parts.join(", ")})`;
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

/** A value between the brackets of a part or a gradient, where a calculation needs none of its own. */
const inBrackets = (v: Value): string => (v.kind === "expr" ? node(v.node) : value(v));

const tuple = (values: readonly Value[]): string => values.map(value).join(" ");

function time(t: TimeExpr): string {
  return (t.base.kind === "beside" ? (t.base.edge === "start" ? "<" : ">") : value(t.base)) + t.offsets.map((o) => o.sign + value(o.value)).join("");
}

/** A comment as it is written: `# text`. One that starts with another `#` keeps its row of marks unbroken (`## heading`, `#######`). */
function comment(text: string): string {
  if (text === "") return "#";
  return text.startsWith("#") ? `#${text}` : `# ${text}`;
}

const clause = (word: string, v: Scalar | undefined): string => (v === undefined ? "" : ` ${word} ${value(v)}`);
const timeClause = (word: string, t: TimeExpr | undefined): string => (t === undefined ? "" : ` ${word} ${time(t)}`);
/** `at T for D` or `at T until T`, as far as they are there. */
const when = (s: Timed): string => timeClause("at", s.at) + clause("for", s.duration) + timeClause("until", s.until);
const staggered = (s: Stagger | undefined): string => (s === undefined ? "" : clause(s.total ? "spread" : "stagger", s.by) + (s.from === undefined ? "" : ` from ${value(s.from)}`));

/** `ease NAME over DUR`, as far as they are there. */
const eased = (m: Moving): string => (m.ease === undefined ? "" : ` ease ${m.ease}${m.easeArgs === undefined ? "" : `(${m.easeArgs.map(inBrackets).join(", ")})`}`);
const moving = (m: Moving): string => eased(m) + clause("over", m.over);
const colours = (entries: readonly PaletteEntry[]): string => entries.map((e) => `${e.name} ${value(e.color)}`).join(", ");
/** `own` is what stands behind the steps and is no part of them. */
function chain({ start, steps, smooth, every, loop, times, at }: Chain, own = ""): string {
  let out = tuple(start);
  steps.forEach((step, i) => {
    out += "hold" in step ? ` -> hold ${value(step.hold)}` : ` -> ${tuple(step.values)}${smooth && i === steps.length - 1 ? " smooth" : ""}${moving(step)}`;
  });
  return out + own + clause("every", every) + (loop ? " loop" : "") + clause("times", times) + timeClause("at", at);
}

const listed = (values: readonly Value[]): string => values.map(value).join(", ");
const transition = (t: TransitionClause): string =>
  `transition ${[value(t.name), ...t.args.map(listed)].join(" ")}${clause("rows", t.rows)}${t.bars === undefined ? "" : ` bars ${listed(t.bars)}`}${eased(t)}`;

/** A statement without its colon, its ID and its comment. */
function head(s: Exclude<Stmt, { kind: "blank" | "comment" }>): string {
  switch (s.kind) {
    case "project":
      return `project ${quoteString(s.name.value)}${s.size === undefined ? "" : ` ${value(s.size)}`}${s.fps === undefined ? "" : ` ${value(s.fps)}`}`;
    case "palette":
      return `palette ${colours(s.entries)}${moving(s)}${timeClause("at", s.at)}`;
    case "palettes":
      return `palette${moving(s)}${clause("every", s.every)}${clause("times", s.times)}${timeClause("at", s.at)}`;
    case "paletteLine":
      return colours(s.entries);
    case "key":
      return `key ${colours(s.entries)}`;
    case "cells":
      return `row ${value(s.text)}`;
    case "tempo":
      return `tempo ${value(s.bpm)}${s.offset === undefined ? "" : ` offset ${time(s.offset)}`}`;
    case "music":
      return `music ${quoteString(s.path.value)}${s.from === undefined ? "" : ` from ${time(s.from)}`}${s.gain === undefined ? "" : ` gain ${value(s.gain)}`}`;
    case "imageDecl":
      return `image ${s.name} = ${quoteString(s.path.value)}`;
    case "svgDecl":
      return `svg ${s.name} = ${quoteString(s.path.value)}`;
    case "let":
      return `let ${s.name} = ${value(s.value)}`;
    case "mark":
      return `mark ${s.name} at ${time(s.at)}`;
    case "seed":
      return `seed ${value(s.value)}`;
    case "lens":
      return `lens ${value(s.value)}`;
    case "expect":
      return s.bound === undefined ? "expect text readable" : `expect ${s.what} ${s.bound.op} ${value(s.bound.value)}`;
    case "bg":
      return `bg ${chain(s.chain)}`;
    case "scene": {
      let out = `scene ${s.name}`;
      if (s.duration !== undefined) out += ` for ${value(s.duration)}`;
      if (s.origin !== undefined) out += ` origin ${s.origin.map(value).join(" ")}`;
      if (s.intent !== undefined) out += ` intent ${quoteString(s.intent.value)}`;
      if (s.transition !== undefined) out += ` ${transition(s.transition)}`;
      return out;
    }
    case "note":
      return `note ${quoteString(s.text.value)}${timeClause("at", s.at)}`;
    case "element": {
      let out: string = s.element;
      if (s.by !== undefined) out += s.by.word === "hug" ? " hug" : ` ${s.by.word} ${value(s.by.name)}`;
      for (const a of s.args) out += ` ${value(a)}`;
      const { gap, align, cell, start, arc, face } = s.layout ?? {};
      if (gap !== undefined) out += ` gap ${tuple(gap)}`;
      out += clause("align", align);
      if (cell !== undefined) out += ` cell ${tuple(cell)}`;
      out += clause("start", start) + clause("arc", arc) + clause("face", face) + clause("radius", s.radius);
      return out + staggered(s.stagger) + when(s);
    }
    case "em":
      return "em";
    case "units":
      return `each ${s.by}${staggered(s.stagger)}${timeClause("at", s.at)}`;
    case "prop":
      return `${s.name} ${chain(s.chain, clause("every", s.every) + clause("seed", s.seed) + clause("fade", s.fade) + clause("taper", s.taper))}`;
    case "moveProp":
      return `${s.move} ${s.name} ${tuple(s.amounts)}${clause("every", s.every)}${clause("seed", s.seed)}${timeClause("at", s.at)}`;
    case "move":
      return `${s.way} ${[s.name, ...s.args].map(value).join(" ")}${s.by === undefined ? "" : ` by ${s.by}`}${staggered(s.stagger)}${eased(s)}${timeClause("at", s.at)}`;
    case "type":
      return `type${s.each === undefined ? "" : ` ${value(s.each)}`}${clause("over", s.over)}${s.cursor === undefined ? "" : ` cursor ${value(s.cursor)}`}${timeClause("at", s.at)}`;
    case "decode":
      return `decode${s.duration === undefined ? "" : ` ${value(s.duration)}`}${staggered(s.stagger)}${timeClause("at", s.at)}`;
    case "include":
      return `include ${quoteString(s.path.value)}`;
    case "def": {
      const params = s.params.map((p) => p.name + (p.default === undefined ? "" : ` = ${inBrackets(p.default)}`));
      return `def ${s.name}${params.length === 0 ? "" : `(${params.join(", ")})`}`;
    }
    case "use": {
      const args = s.args.map((a) => (a.name === undefined ? "" : `${a.name}=`) + inBrackets(a.value));
      return `use ${s.name}${args.length === 0 ? "" : `(${args.join(", ")})`}${when(s)}`;
    }
    case "repeat":
      return `repeat ${value(s.count)}${s.as === undefined ? "" : ` as ${s.as}`}${staggered(s.stagger)}${when(s)}`;
    case "each":
      return `each ${s.names.join(", ")} in ${s.items.map(tuple).join(", ")}${staggered(s.stagger)}${when(s)}`;
    case "flash":
      return `flash ${value(s.color)} ${value(s.duration)}${s.at === undefined ? "" : ` at ${time(s.at)}`}`;
  }
}

/** A value as it is written. */
export const valueWords = (v: Value): string => value(v);

/** What a line came to once it was worked out, for whoever shows a statement of an expanded tree. `place` is what a property is in. */
export function written(s: Stmt, place: PropertyPlace): string {
  if (s.kind === "blank" || s.kind === "comment") return "";
  if (s.kind === "move" && TAKES.get(s.name.name) === "angle") {
    const args = s.args.map((v) => ({ ...v }));
    settle(args[0], "angle");
    return head({ ...s, args });
  }
  if (s.kind === "scene" && s.transition !== undefined) {
    const own = { ...s.transition, args: s.transition.args.map((values) => values.map((v) => ({ ...v }))) };
    settleTransition(own);
    return head({ ...s, transition: own });
  }
  if (s.kind !== "prop" && s.kind !== "moveProp" && s.kind !== "bg") return head(s);
  const slots = s.kind === "bg" ? [] : slotsOf(s.name, place);
  // Units are given to copies: the tree is the compiler's.
  const settled = (values: readonly Value[]): Value[] => values.map((v, i) => {
    const own = { ...v };
    if (own.kind === "paint") {
      if (own.places !== undefined) own.places = own.places.map((p) => p && { ...p });
      if (own.values !== undefined) own.values = own.values.map((given) => ({ ...given, value: { ...given.value } }));
      settlePaint(own);
    } else settle(own, slots[i]);
    return own;
  });
  if (s.kind === "moveProp") return head({ ...s, amounts: settled(s.amounts) });
  const { start, steps } = s.chain;
  const [fade, taper] = (s.kind === "prop" ? [s.fade, s.taper] : []).map((share) => share && { ...share });
  for (const share of [fade, taper]) settle(share, "percent");
  return head({ ...s, ...(fade && { fade }), ...(taper && { taper }), chain: { ...s.chain, start: settled(start), steps: steps.map((step) => ("hold" in step ? step : { ...step, values: settled(step.values) })) } });
}

const hasBlock = (s: Stmt): s is Header => isHeader(s) && s.body.length > 0;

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
const POSITIONS: ReadonlySet<string> = new Set(["span", "idSpan", "nameSpan", "nameSpans", "asSpan", "easeSpan", "bySpan"]);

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
      if (isHeader(s) && isHeader(t)) stack.push([lines(s.body), lines(t.body)]);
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
