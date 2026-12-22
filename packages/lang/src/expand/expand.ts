/**
 * The expansion: from the tree of what is written to the tree of what it comes
 * to, with every calculation worked out and every copy written out.
 *
 * It stands between the parser and the compiler. What it gives back is a tree
 * like the one it was given, in which each `ExprValue` has made way for a plain
 * value, each `use` of a part and each copy of a loop is a group of its own,
 * and included files stand in their place; statements that had nothing of this
 * are the same objects. A value that has no result is reported here and becomes
 * a `LostValue`, about which the compiler says nothing more.
 *
 * Everything is written out depth first, with a running count of the layers and
 * of the work done, and stops as soon as either is too much: a script that
 * multiplies without end is one error, long before it fills the memory.
 *
 * Random numbers have to stay what they are while the rest of the script is
 * worked on, so each belongs to a place that has nothing to do with lines: the
 * copy it is in, the element (its ID, or how many elements are before it in its
 * block), the property, which of the statements on that property it is, and
 * which `rand` of that statement.
 */
import { Findings } from "../compile/findings.js";
import { Numbers, fullId } from "../compile/ids.js";
import { PATH_PROPERTIES, UNIT_PROPERTIES } from "../compile/properties.js";
import { everyStatement, put } from "../compile/scope.js";
import type { Diagnostic } from "../diagnostics.js";
import {
  holdsOthers, type BlockStmt, type Copy, type DefStmt, type EachStmt, type ElementStmt, type EmStmt, type ExprNode, type File, type LayoutOptions, type NumValue, type PaletteEntry, type PaletteStmt, type PalettesStmt,
  type RepeatStmt, type Scalar, type SizedBy, type Span, type Stagger, type Stmt, type StrValue, type TimeExpr, type Timed, type TopStmt, type UnitsStmt, type UseStmt, type Value, type VarValue,
} from "../syntax/ast.js";
import type { Report } from "../syntax/lexer.js";
import { MAX_DEPTH } from "../syntax/parser.js";
import { asFree, countOf, delaysOf, namesFree, turnsOf, turnsThrough, type Turn } from "./copies.js";
import { evaluate, evaluateGiven, evaluateTime } from "./evaluate.js";
import { flatten } from "./include.js";
import { fileScope, lost, namesIn } from "./lets.js";
import { easeArgs, mapped, workedChain, workedLine, workedTransition, type Working } from "./lines.js";
import { Defs, bind } from "./parts.js";
import { Random } from "./random.js";
import { Scope } from "./scope.js";
import { add, bare, named, partsOf, sumOf, sumText } from "./sums.js";

/** The most layers a piece has. */
export const MAX_LAYERS = 20_000;
/** How many parts can be inside each other. */
const MAX_PARTS = 16;
/** The most work a piece can be, counted in parts of calculations. All of it, and compiling what it comes to, is well under a second. */
const MAX_WORK = 1_200_000;
/** How much of that one line of one copy is, and how many characters of a text are one. */
const LINE = 5;
const CHARACTERS = 16;

/** Adds every word that stands as a value in a part of a tree. */
function wordsIn(part: unknown, into: Set<string>): void {
  if (typeof part !== "object" || part === null) return;
  if ("kind" in part && part.kind === "ident" && "name" in part) into.add(part.name as string);
  for (const inner of Object.values(part)) wordsIn(inner, into);
}

/** Where a block is, for what is in it. */
interface Place {
  /** The names it can use. The path of the scope is the place that belongs to the copy the block is in; an ID starts from there. */
  scope: Scope;
  /** The place of the block itself, for the random numbers in it. */
  path: string;
  /** The path of the copy it is in. */
  copy: string | undefined;
  scene: string | null;
  /** How many groups it is in. */
  depth: number;
  /** The parts it is in, from the outside. */
  parts: readonly string[];
  /** Whether something can be drawn in it. */
  holds: boolean;
  /**
   * When what it says is for each letter, word or line of a text, for each of its marked words, or for each part of a
   * drawing: the properties that wait, since how many there are is not known here.
   */
  each?: readonly string[];
}

/** The place of one statement, which its values are worked out for. */
interface At {
  scope: Scope;
  random: Random;
}

/** Thrown to end the expansion of a piece that nothing can be made of, once that has been reported. */
class Stop {}

/** Which lines of one block are about the same thing, so that one can win over another. Null for a line that nothing else replaces. */
function subject(s: Stmt): string | null {
  switch (s.kind) {
    case "prop":
      return s.name;
    case "moveProp":
      return `${s.move} ${s.name}`;
    case "move":
      return s.way;
    case "units":
      return s.kind;
    case "type":
    case "decode":
      // Two ways for a text to come letter by letter: the one that is written with the text wins.
      return "type";
    default:
      return null;
  }
}

/** What a letter, a word or a line is given, which no style can be told where it is used: it is worked out once for all of them. */
const OF_A_UNIT: ReadonlySet<string> = new Set(["i", "n", "t", "d"]);
/** The first of those in what is given to a style. */
function ofAUnit(node: ExprNode): VarValue | undefined {
  if ("op" in node) {
    if (node.op !== "call") return ofAUnit(node.a) ?? (node.op === "neg" ? undefined : ofAUnit(node.b));
    for (const a of node.args) {
      const found = ofAUnit(a);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  return node.kind === "expr" ? ofAUnit(node.node) : node.kind === "var" && OF_A_UNIT.has(node.name) ? node : undefined;
}

/** A point in time that is so much later, or the start of a block moved by that. */
function delayed(time: TimeExpr | undefined, later: NumValue): TimeExpr | undefined {
  // A time has one unit, and a sum of several is as many of them.
  const parts = partsOf(later).filter(({ value }) => value !== 0).map((part) => sumOf([part], later.span));
  const [first, ...rest] = parts;
  if (first === undefined) return time;
  const plus = (value: NumValue): TimeExpr["offsets"][number] => ({ sign: "+", value });
  return time === undefined ? { base: first, offsets: rest.map(plus), span: later.span } : { ...time, offsets: [...time.offsets, ...parts.map(plus)] };
}

/** Whether something goes round or under something else, and so has a place that is no slot. */
const isBeside = (by: SizedBy | undefined): boolean => by?.word === "around" || by?.word === "under";

/** The number of the file's `seed` line, or 1. What is wrong with that line is said where the line itself is worked out, or by the compiler. */
function seedOf(file: File): number {
  const s = file.body.find((s) => s.kind === "seed");
  if (s === undefined || s.kind !== "seed") return 1;
  if (s.value.kind === "num") return Number.isInteger(bare(s.value)) ? s.value.value : 1;
  const quiet = (): void => {};
  const v = evaluate({ kind: "expr", node: s.value, span: s.span }, fileScope(file, 1, quiet), new Random(1, "seed"), quiet);
  const n = v === null ? undefined : bare(v);
  return n !== undefined && Number.isInteger(n) ? n : 1;
}

class Expansion {
  private readonly seed: number;
  private readonly scope: Scope;
  private readonly body: readonly TopStmt[];
  private readonly defs: Defs;
  private readonly report: Report;
  /** The names in all the calculations worked out so far. */
  private readonly taken = new Set<string>();
  /** The calculations that have been looked through for names, with how much work each is. */
  private readonly sizes = new Map<ExprNode, number>();
  private readonly unnamed = new Numbers();
  private readonly copies: Record<string, Copy> = {};
  private layers = 0;
  private work = 0;
  /** The loops and the uses that are being written out, from the outside: where to look when it gets too much. */
  private readonly open: { span: Span; loop: boolean }[] = [];

  constructor(
    file: File,
    main: string,
    includes: Readonly<Record<string, File>>,
    private readonly findings: Findings,
  ) {
    this.report = findings.report;
    const body = flatten(file, main, includes, this.report);
    if (body === null) throw new Stop();
    this.body = body;
    const whole: File = { kind: "file", body: this.body as TopStmt[] };
    this.seed = seedOf(whole);
    this.scope = fileScope(whole, this.seed, this.report);
    this.defs = new Defs(this.body, this.report);
  }

  run(): File {
    const place: Place = { scope: this.scope, path: "", copy: undefined, scene: null, depth: 0, parts: [], holds: true };
    const body = this.block(this.body, place) as TopStmt[];
    this.warnUnused();
    return { kind: "file", body: body.map((s) => this.noteTaken(s)), copies: this.copies };
  }

  /** What only a calculation or an unused part names is marked as used, since nothing in the new tree says so. */
  private noteTaken(s: TopStmt): TopStmt {
    if ((s.kind === "let" || s.kind === "imageDecl" || s.kind === "svgDecl") && this.taken.has(s.name)) return { ...s, used: true };
    if (s.kind !== "palette" || !s.entries.some((e) => this.taken.has(e.name))) return s;
    return { ...s, entries: s.entries.map((e) => (this.taken.has(e.name) ? { ...e, used: true as const } : e)) };
  }

  /** A part of the main file that nothing uses. What a shared file has and this piece does not need is no mistake, and a file without scenes is one that others share. */
  private warnUnused(): void {
    if (!this.body.some((s) => s.kind === "scene")) return;
    this.findings.back(null);
    const used = new Set<string>();
    for (const s of everyStatement(this.body)) {
      if (s.kind === "use") used.add(s.name);
      // One can also be handed on by its name, from a loop or to another part.
      const given = s.kind === "each" ? s.items.flat() : s.kind === "use" ? s.args.map((a) => a.value) : s.kind === "def" ? s.params.flatMap((p) => p.default ?? []) : [];
      for (const v of given) if (v.kind === "ident") used.add(v.name);
    }
    for (const s of this.body) {
      if (s.kind !== "def" || used.has(s.name)) continue;
      if (s.span.file === undefined) this.report("W401", s.nameSpan, `"${s.name}" is never used`);
      // What it names is not missing its use: that would be the same thing said again.
      wordsIn(s.body, this.taken);
    }
  }

  // ---- limits ----

  private layer(span: Span, count = 1): void {
    this.layers += count;
    if (this.layers > MAX_LAYERS) this.stop(span, "the piece has more than 20,000 layers: every copy of a loop is one, and so is everything in it");
  }

  private effort(amount: number, span: Span): void {
    this.work += amount;
    if (this.work > MAX_WORK) this.stop(span, "the piece is too much to work out: its loops and parts come to millions of lines and calculations");
  }

  /** Ends the expansion, and blames the innermost loop that is being written out, or else the use, or else what is at `span`. */
  private stop(span: Span, message: string): never {
    const at = [...this.open].reverse().find((o) => o.loop) ?? this.open.at(-1);
    this.findings.back(null);
    this.report("E209", at?.span ?? span, message);
    throw new Stop();
  }

  // ---- blocks ----

  /**
   * The statements of a block. The same array when none of them has anything to write out. `waits` is for the children of
   * a layout that come one after the other: how much later each of them starts. They are taken from it as it goes.
   */
  private block(body: readonly Stmt[], place: Place, waits: NumValue[] = []): Stmt[] {
    /** How many elements came before, and how many statements that start with the same word. */
    let elements = 0;
    const count = new Map<string, number>();
    const nth = (word: string): number => {
      const n = count.get(word) ?? 0;
      count.set(word, n + 1);
      return n;
    };
    const out: Stmt[] = [];
    let changed = false;
    /** What the styles have written, as places in `out`. */
    const styles: [number, number][] = [];
    /** How much later one more child starts, and where that is: there its lines can ask for it. */
    const next = (pinned: boolean): [Place, NumValue | undefined] => {
      const later = pinned ? undefined : waits.shift();
      return [later === undefined ? place : { ...place, scope: new Scope(place.scope, { $d: later }) }, later];
    };
    for (const s of body) {
      if (s.kind === "blank" || s.kind === "comment" || s.kind === "note") {
        if (place.copy === undefined) out.push(s);
        continue;
      }
      this.findings.at(s.span, place.copy);
      this.effort(LINE, s.span);
      switch (s.kind) {
        case "def":
        case "include":
          changed = true;
          break;
        case "use": {
          changed = true;
          const use = this.meant(s, place);
          const def = this.found(use, place);
          if (def === null) break;
          if (this.defs.draws(def)) {
            out.push(...this.part(use, def, ...next(this.defs.pins(s.body) || this.defs.pins(def.body)), this.placeOf(s, place, elements++)));
            break;
          }
          const from = out.length;
          out.push(...this.style(use, def, place, `${place.path} use ${def.name} ${nth(`use ${def.name}`)}`));
          styles.push([from, out.length]);
          break;
        }
        case "repeat":
        case "each":
          changed = true;
          this.loop(s, place, this.placeOf(s, place, elements++), out, this.defs.pins(s.body) ? [] : waits);
          break;
        case "element": {
          const made = this.element(s, ...next(isBeside(s.by) || this.defs.pins(s.body)), this.placeOf(s, place, elements++));
          if (made !== s) changed = true;
          if (made !== null) out.push(made);
          break;
        }
        default: {
          const word = subject(s) ?? s.kind;
          const n = nth(word);
          const path = s.kind === "scene" ? `${place.path}/scene ${s.name}` : `${place.path} ${word} ${n}`;
          if (place.each && (s.kind === "move" || ((s.kind === "prop" || s.kind === "moveProp") && place.each.includes(s.name)))) {
            wordsIn(s, this.taken);
            out.push(this.stamped({ ...s, scope: new Scope(place.scope, {}, path) }, false, place));
            changed = true;
            break;
          }
          const made = this.plain(s, { scope: place.scope, random: new Random(this.seed, path) }, { ...place, path });
          // What came to something in a block says so itself.
          const own = this.stamped(made, made !== s && s.kind !== "scene" && s.kind !== "em" && !(s.kind === "units" && sameHead(s, made as UnitsStmt)), place);
          if (own !== s) changed = true;
          out.push(own);
        }
      }
    }
    if (styles.length > 0) return this.settled(out, styles);
    return changed || place.copy !== undefined ? out : (body as Stmt[]);
  }

  /** The place of an element for the random numbers in it. One with an ID keeps its own wherever it is moved to. */
  private placeOf(s: Stmt, place: Place, nth: number): string {
    return s.id === undefined ? `${place.path}/${nth}` : `${place.scope.path}#${s.id}`;
  }

  /** How many of the statements in a layout's block get a slot. Each copy of a loop is a child of its own. */
  private slotsIn(body: readonly Stmt[], place: Place): number {
    const quiet = (): void => {};
    let elements = 0;
    let n = 0;
    for (const s of body) {
      if (s.kind === "use") {
        const def = this.defs.find(this.meant(s, place), quiet);
        if (def === null || !this.defs.draws(def)) continue;
        elements++;
        if (!this.defs.pins(s.body) && !this.defs.pins(def.body)) n++;
      } else if (s.kind === "element") {
        elements++;
        if (!isBeside(s.by) && !this.defs.pins(s.body)) n++;
      } else if (s.kind === "repeat" || s.kind === "each") {
        const path = this.placeOf(s, place, elements++);
        if (this.defs.pins(s.body)) continue;
        if (s.kind === "each") {
          n += s.items.length;
          continue;
        }
        // What is wrong with it is said when the loop itself is written out.
        const count = evaluateGiven(s.count as Scalar, place.scope, new Random(this.seed, path), quiet, place.copy ?? "");
        const made = count && countOf(s, count, place.scope, quiet);
        n += made ? made.cols * made.rows : 0;
      }
    }
    // Of a loop with more copies than there can be none is made.
    return Math.min(n, MAX_LAYERS);
  }

  /** A statement as one of the copy it is in. */
  private stamped<T extends Stmt>(s: T, worked: boolean, { copy }: Place): T {
    if (copy === undefined && !worked) return s;
    return { ...s, ...(copy !== undefined && { copy }), ...(worked && { worked: true as const }) };
  }

  /**
   * The lines of a block with styles in it: what a style says about something gives way to the block's own lines about
   * it, and to a later style. So does what it says of the marked words of a text, whose lines are put together in one
   * `em`: the text's own, or else that of the last style that has one.
   */
  private settled(lines: readonly Stmt[], styles: readonly [number, number][]): Stmt[] {
    const kept = [...lines] as (Stmt | null)[];
    const said = new Set<string | null>();
    let own = 0;
    for (const [from, to] of [...styles, [lines.length, lines.length] as const]) {
      for (; own < from; own++) said.add(subject(lines[own]!));
      own = to;
    }
    said.delete(null);
    for (const [from, to] of [...styles].reverse()) {
      const here = new Set<string>();
      for (let i = from; i < to; i++) {
        const about = subject(lines[i]!);
        if (about === null) continue;
        if (said.has(about)) kept[i] = null;
        else here.add(about);
      }
      for (const about of here) said.add(about);
    }
    const isStyled = (i: number): boolean => styles.some(([from, to]) => i >= from && i < to);
    const marked = kept.flatMap((s, i) => (s?.kind === "em" && isStyled(i) ? [i] : []));
    let main = kept.findIndex((s, i) => s?.kind === "em" && !isStyled(i));
    if (main < 0) main = marked.at(-1) ?? -1;
    for (const i of marked.reverse()) {
      const em = kept[main] as EmStmt;
      if (i === main) continue;
      const own = new Set(em.body.map(subject));
      kept[main] = { ...em, body: [...(kept[i] as EmStmt).body.filter((l) => !own.has(subject(l))), ...em.body] };
      kept[i] = null;
    }
    return kept.filter((s) => s !== null);
  }

  // ---- parts ----

  /** A `use` with the name of the part itself, where it has one that a loop or a part around it hands on. */
  private meant(s: UseStmt, { scope }: Place): UseStmt {
    const given = scope.given(s.name);
    return given?.kind !== "ident" || (this.defs.has(s.name) && !this.defs.has(given.name)) ? s : { ...s, name: given.name, nameSpan: given.span };
  }

  /** The part or the style a `use` names; null, with a report, when it cannot be used here. */
  private found(s: UseStmt, place: Place): DefStmt | null {
    const def = this.defs.find(s, this.report);
    if (def === null) return null;
    if (place.parts.includes(def.name)) {
      const round = [...place.parts.slice(place.parts.indexOf(def.name)), def.name];
      this.report("E306", s.nameSpan, `"${def.name}" uses itself, and so would never end${round.length > 2 ? `: ${round.join(", ")}` : ""}`);
      return null;
    }
    if (place.parts.length >= MAX_PARTS) {
      this.report("E209", s.nameSpan, `parts can be nested ${MAX_PARTS} deep at most`);
      return null;
    }
    if (this.defs.draws(def)) {
      if (place.holds) return def;
      this.report("E110", s.nameSpan, `"${def.name}" draws something, and only a group, a panel or a layout can contain other elements`);
      return null;
    }
    const wrong = s.at?.span ?? s.duration?.span ?? s.until?.span ?? s.idSpan ?? s.body.find((b) => b.kind !== "blank" && b.kind !== "comment")?.span;
    if (wrong === undefined) return def;
    this.report("E110", wrong, `"${def.name}" is a style: its lines are written here, and a time, an ID or more lines belong to the element it is used in`);
    return null;
  }

  /** The names in a part: those of the file, what the `use` gives it, and what the loops around that give. */
  private inside(s: UseStmt, def: DefStmt, place: Place, path: string): Scope | null {
    const given: At = { scope: place.scope, random: new Random(this.seed, `${path} given`) };
    const own = new Random(this.seed, `${path} own`);
    const around = place.scope.loops();
    const values = bind(def, s, this.report,
      (v) => this.given(v, given, place),
      (v, sofar) => this.given(v, { scope: new Scope(this.scope, { ...around, ...sofar }, path), random: own }, place));
    return values && new Scope(this.scope, Object.assign(around, values), path);
  }

  private style(s: UseStmt, def: DefStmt, place: Place, path: string): Stmt[] {
    // Its lines are the element's own, IDs and all, so the place of the copy stays what it is.
    if (place.each) {
      const own = s.args.map((a) => ofAUnit(a.value)).find((v) => v !== undefined);
      if (own !== undefined) {
        this.report("E201", own.span, `what a style is given is the same for all of them, so there is no "$${own.name}" here: write it in the lines of "${def.name}"`);
        return [];
      }
    }
    const scope = this.inside(s, def, place, place.scope.path);
    if (scope === null) return [];
    this.open.push({ span: s.span, loop: false });
    const lines = this.block(def.body, { ...place, scope, path, parts: [...place.parts, def.name], holds: false });
    this.open.pop();
    return lines.filter((l) => l.kind !== "blank" && l.kind !== "comment");
  }

  private part(s: UseStmt, def: DefStmt, place: Place, later: NumValue | undefined, path: string): ElementStmt[] {
    if (this.tooDeep(s.span, place)) return [];
    this.layer(s.span);
    const name = this.named(s, place);
    const scope = this.inside(s, def, place, path);
    if (scope === null) return [];
    put(this.copies, name, { ...(place.copy !== undefined && { outer: place.copy }), span: s.span, part: def.name });
    this.open.push({ span: s.span, loop: false });
    const made = this.block(def.body, { ...place, scope, path, copy: name, depth: place.depth + 1, parts: [...place.parts, def.name], holds: true });
    this.open.pop();
    const own = this.block(s.body, { ...place, path: `${path} use`, depth: place.depth + 1, holds: false });
    const said = new Set(own.map(subject));
    const at: At = { scope: place.scope, random: new Random(this.seed, path) };
    this.findings.back(s.span, place.copy);
    return [this.group(s, s.id, at, place, [...made.filter((l) => subject(l) === null || !said.has(subject(l))), ...own], later)];
  }

  // ---- loops ----

  private loop(s: RepeatStmt | EachStmt, place: Place, path: string, out: Stmt[], waits: NumValue[]): void {
    const at: At = { scope: place.scope, random: new Random(this.seed, path) };
    const made = this.turns(s, at, place);
    if (made === null || this.tooDeep(s.span, place)) return;
    const [n, turns] = made;
    const delays = s.stagger && delaysOf(
      s.stagger, n, this.given(s.stagger.by, at, place), s.stagger.from && this.given(s.stagger.from, at, place), new Random(this.seed, `${path} stagger`), this.report);
    if (delays === null) return;
    this.open.push({ span: s.span, loop: true });
    /** What its times are found wrong for: each copy, and not the loop as a whole. */
    const times = s.at?.span ?? s.duration?.span ?? s.until?.span ?? s.span;
    for (const { i, t, values } of turns) {
      this.effort(LINE, s.span);
      // In a layout whose children come one after the other, a copy waits for its turn there and in its loop.
      const [mine, turn] = [delays?.[i], waits.shift()];
      const later = mine && turn ? add(mine, turn) : (mine ?? turn);
      if (later !== undefined) values.$d = later;
      this.layer(s.span);
      const id = s.id === undefined ? undefined : `${s.id}.${i + 1}`;
      const name = this.named({ id }, place);
      const own = `${path}.${i + 1}`;
      const scope = new Scope(place.scope, values, own);
      put(this.copies, name, { ...(place.copy !== undefined && { outer: place.copy }), span: s.span, i, n, t, ...(later && { d: sumText(later) }) });
      const body = this.block(s.body, { ...place, scope, path: own, copy: name, depth: place.depth + 1, holds: true });
      this.findings.at(times, name);
      out.push(this.group(s, id, { scope, random: new Random(this.seed, own) }, place, body, later));
    }
    this.open.pop();
  }

  /** How many copies a loop makes, and what each is given; null, with a report, when the head of the loop does not say. */
  private turns(s: RepeatStmt | EachStmt, at: At, place: Place): [number, Iterable<Turn>] | null {
    if (s.kind === "each") {
      if (!namesFree(s.names.map((name, i) => ({ name, span: s.nameSpans[i]! })), this.report)) return null;
      return [s.items.length, turnsThrough(s, s.items.map((item) => item.map((v) => this.given(v, at, place))))];
    }
    if (!asFree(s, this.report)) return null;
    const count = countOf(s, this.given(s.count, at, place), place.scope, this.report);
    if (count === null) return null;
    // Known to be too many before the first is made.
    const n = count.cols * count.rows;
    if (this.layers + n > MAX_LAYERS) {
      this.open.push({ span: s.span, loop: true });
      this.layer(s.span, n);
    }
    return [n, turnsOf(s, count)];
  }

  /** The path of a copy: its ID in the whole piece, or what the compiler will call a group without one. */
  private named({ id }: { id?: string | undefined }, { scene, copy }: Place): string {
    const number = this.unnamed.next(scene, copy);
    return id === undefined ? number : fullId(copy, id);
  }

  /** The group a copy is. `later` is how much later than the loop, or the layout that it is in, it starts. */
  private group(s: UseStmt | RepeatStmt | EachStmt, id: string | undefined, at: At, place: Place, body: Stmt[], later?: NumValue): ElementStmt {
    const { start: written, ...rest } = this.times(s, at);
    const start = later === undefined ? written : delayed(written, later);
    return {
      kind: "element", element: "group", args: [], span: s.span,
      ...(id !== undefined && { id, idSpan: s.idSpan }), ...(place.copy !== undefined && { copy: place.copy }), ...((start !== s.at || rest.duration !== s.duration || rest.until !== s.until) && { worked: true as const }),
      ...(start && { at: start }), ...rest, body: body as BlockStmt[],
    };
  }

  // ---- elements and lines ----

  /** Reports a group that is in more groups than the rest of the program follows. The parser has seen to those that are written so, and cannot see what a part brings with it. */
  private tooDeep(span: Span, place: Place): boolean {
    if (place.depth < MAX_DEPTH) return false;
    this.report("E209", span, `groups can be nested ${MAX_DEPTH} deep at most`);
    return true;
  }

  private element(s: ElementStmt, place: Place, later: NumValue | undefined, path: string): ElementStmt | null {
    const holds = holdsOthers(s.element);
    if (holds && this.tooDeep(s.span, place)) return null;
    this.layer(s.span);
    this.unnamed.next(place.scene, place.copy);
    const at: At = { scope: place.scope, random: new Random(this.seed, path) };
    const args = mapped(s.args, (a) => this.value(a, at) as Scalar | StrValue);
    for (const a of args) if (a.kind === "str") this.effort(a.value.length / CHARACTERS, s.span);
    const radius = this.optional(s.radius, at);
    const by = s.by && this.sizedBy(s.by, at);
    const layout = s.layout && this.options(s.layout, at);
    const { start: written, duration, until } = this.times(s, at);
    const start = later === undefined ? written : delayed(written, later);
    const inside: Place = { ...place, path, depth: place.depth + 1, holds };
    const waits = s.stagger && this.waits(s.stagger, this.slotsIn(s.body, inside), at, inside);
    const { stagger: _, ...rest } = s;
    const worked = !(args === s.args && radius === s.radius && by === s.by && layout === s.layout && start === s.at && duration === s.duration && until === s.until);
    const body = this.block(s.body, inside, waits) as BlockStmt[];
    if (!worked && body === s.body && place.copy === undefined && waits === undefined) return s;
    return this.stamped({
      ...rest, args, ...(by && { by }), ...(radius && { radius }), ...(layout && { layout }), ...(start && { at: start }), ...(duration && { duration }), ...(until && { until }), body,
    }, worked, place);
  }

  /** What an element goes round or under may be a name that a part or a loop is given. */
  private sizedBy(by: SizedBy, at: At): SizedBy {
    if (by.word === "hug") return by;
    const name = this.value(by.name, at);
    if (name === by.name) return by;
    if (name.kind === "ident") return { ...by, name };
    if (name.kind !== "lost") this.report("E204", by.name.span, `"${by.word}" takes the name of an element, the ID at the end of its line, and this is ${named(name)}`);
    return { ...by, name: { ...by.name, name: "" } };
  }

  private options(options: LayoutOptions, at: At): LayoutOptions {
    let worked = false;
    const out: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(options) as [string, Scalar | Scalar[]][]) {
      out[name] = Array.isArray(value) ? mapped(value, (v) => this.value(v, at) as Scalar) : this.value(value, at);
      if (out[name] !== value) worked = true;
    }
    return worked ? out : options;
  }

  /** How much later than a layout each of its `n` children starts; none of them, when that has been reported. */
  private waits(s: Stagger, n: number, at: At, place: Place): NumValue[] {
    return delaysOf(s, n, this.given(s.by, at, place), s.from && this.given(s.from, at, place), new Random(this.seed, `${place.path} stagger`), this.report) ?? [];
  }

  /** When something is there, from its header. */
  private times(s: Timed, at: At): { start?: TimeExpr; duration?: Scalar; until?: TimeExpr } {
    const start = this.time(s.at, at);
    const duration = this.optional(s.duration, at);
    const until = this.time(s.until, at);
    return { ...(start && { start }), ...(duration && { duration }), ...(until && { until }) };
  }

  /** A statement with its values worked out: the same object when it had none that had to be. */
  private plain(s: Exclude<Stmt, { kind: "element" | "blank" | "comment" | "note" | "def" | "use" | "repeat" | "each" | "include" }>, at: At, place: Place): Stmt {
    switch (s.kind) {
      case "prop":
      case "moveProp":
      case "move":
      case "type":
      case "decode":
        return workedLine(s, this.working(at));
      case "scene": {
        const duration = this.optional(s.duration, at);
        const origin = s.origin && (mapped(s.origin, (v) => this.value(v, at) as Scalar) as typeof s.origin);
        const transition = s.transition && workedTransition(s.transition, this.working(at));
        const body = this.block(s.body, { ...place, scene: s.name }) as BlockStmt[];
        if (duration === s.duration && origin === s.origin && transition === s.transition && body === s.body) return s;
        return { ...s, ...(duration && { duration }), ...(origin && { origin }), ...(transition && { transition }), body };
      }
      case "em": {
        const body = this.block(s.body, { ...place, holds: false, each: UNIT_PROPERTIES }) as BlockStmt[];
        return body === s.body ? s : { ...s, body };
      }
      case "units": {
        const by = this.optional(s.stagger?.by, at);
        const from = s.stagger?.from && (this.value(s.stagger.from, at) as typeof s.stagger.from);
        const start = this.time(s.at, at);
        const body = this.block(s.body, { ...place, holds: false, each: s.by === "path" ? PATH_PROPERTIES : UNIT_PROPERTIES }) as BlockStmt[];
        return { ...s, ...(s.stagger && (by !== s.stagger.by || from !== s.stagger.from) && { stagger: { ...s.stagger, by: by!, ...(from && { from }) } }), ...(start && { at: start }), body };
      }
      case "palette": {
        const entries = this.entries(s.entries, at);
        const arrival = this.arrival(s, at);
        return entries === s.entries && arrival === null ? s : { ...s, entries, ...arrival };
      }
      case "palettes": {
        const arrival = this.arrival(s, at);
        const every = this.value(s.every, at) as Scalar;
        const times = this.optional(s.times, at);
        const body = this.block(s.body, place) as BlockStmt[];
        return arrival === null && every === s.every && times === s.times && body === s.body ? s : { ...s, ...arrival, every, ...(times && { times }), body };
      }
      case "cells": {
        const text = this.value(s.text, at) as typeof s.text;
        return text === s.text ? s : { ...s, text };
      }
      case "key":
      case "paletteLine": {
        const entries = this.entries(s.entries, at);
        return entries === s.entries ? s : { ...s, entries };
      }
      case "let": {
        if (s.value.kind !== "expr" && s.value.kind !== "paint") return s;
        namesIn(s.value, this.taken);
        // The second of two with one name is reported by the compiler, and its value does not matter.
        return { ...s, value: this.scope.get(s.name)! };
      }
      case "bg": {
        const chain = workedChain(s.chain, this.working(at));
        return chain === s.chain ? s : { ...s, chain };
      }
      case "flash": {
        const color = this.value(s.color, at) as typeof s.color;
        const duration = this.value(s.duration, at) as Scalar;
        const start = this.time(s.at, at);
        return color === s.color && duration === s.duration && start === s.at ? s : { ...s, color, duration, ...(start && { at: start }) };
      }
      case "mark": {
        const start = this.time(s.at, at)!;
        return start === s.at ? s : { ...s, at: start };
      }
      case "lens":
      case "seed": {
        const value = this.value(s.value, at) as Scalar;
        return value === s.value ? s : { ...s, value };
      }
      case "expect": {
        if (s.bound === undefined) return s;
        const value = this.value(s.bound.value, at) as Scalar;
        return value === s.bound.value ? s : { ...s, bound: { ...s.bound, value } };
      }
      case "tempo": {
        const bpm = this.value(s.bpm, at) as Scalar;
        const offset = this.time(s.offset, at);
        return bpm === s.bpm && offset === s.offset ? s : { ...s, bpm, ...(offset && { offset }) };
      }
      case "music": {
        const from = this.time(s.from, at);
        const gain = this.optional(s.gain, at);
        return from === s.from && gain === s.gain ? s : { ...s, ...(from && { from }), ...(gain && { gain }) };
      }
      case "project":
      case "imageDecl":
      case "svgDecl":
        return s;
    }
  }

  private entries(entries: PaletteEntry[], at: At): PaletteEntry[] {
    return mapped(entries, (e) => {
      const color = this.value(e.color, at) as typeof e.color;
      return color === e.color ? e : { ...e, color };
    });
  }

  /** When and how a palette comes in a scene; null when nothing of that had to be worked out. */
  private arrival(s: PaletteStmt | PalettesStmt, at: At): Pick<PaletteStmt, "over" | "easeArgs" | "at"> | null {
    const over = this.optional(s.over, at);
    const args = easeArgs(s, this.working(at));
    const start = this.time(s.at, at);
    if (over === s.over && args === s.easeArgs && start === s.at) return null;
    return { ...(over && { over }), ...(args && { easeArgs: args }), ...(start && { at: start }) };
  }

  // ---- values ----

  private value(v: Value, at: At): Value {
    if (v.kind === "expr") this.count(v.node, v.span);
    return evaluate(v, at.scope, at.random, this.report) ?? lost(v.span);
  }

  /** What is given to a part or a loop. A let is its value from here on, and has been used by that. */
  private given(v: Value, at: At, { copy }: Place): Value {
    if (v.kind === "expr") this.count(v.node, v.span);
    else if (v.kind === "ident" && at.scope.given(v.name) === undefined && at.scope.get(v.name) !== undefined) this.taken.add(v.name);
    return evaluateGiven(v, at.scope, at.random, this.report, copy ?? "") ?? lost(v.span);
  }

  /** Counts the work a calculation is, and the names in it as used. Of one that is in many copies the names are looked up once. */
  private count(node: ExprNode, span: Span): void {
    let size = this.sizes.get(node);
    if (size === undefined) this.sizes.set(node, (size = namesIn(node, this.taken)));
    this.effort(size, span);
  }

  private optional(v: Scalar | undefined, at: At): Scalar | undefined {
    return v && (this.value(v, at) as Scalar);
  }

  private time(t: TimeExpr | undefined, at: At): TimeExpr | undefined {
    if (t?.base.kind === "expr") this.count(t.base.node, t.span);
    for (const { value } of t?.offsets ?? []) if (value.kind === "expr") this.count(value.node, t!.span);
    return t && (evaluateTime(t, at.scope, at.random, this.report) ?? { base: lost(t.base.span), offsets: [], span: t.span });
  }

  private working(at: At): Working {
    return { value: (v) => this.value(v, at), time: (t) => this.time(t, at)!, given: (name) => at.scope.given(name) };
  }
}

/** Whether the line itself had nothing to work out, whatever is under it. */
const sameHead = (a: UnitsStmt, b: UnitsStmt): boolean => a.stagger === b.stagger && a.at === b.at;

/** A file with everything worked out, and what was found wrong on the way. */
export interface Expanded {
  ast: File;
  diagnostics: Diagnostic[];
  /** True when the piece is too much, or a file it includes is missing. That has been said, and there is nothing to compile. */
  stopped: boolean;
}

/**
 * The file with everything worked out and written out. A file that has nothing
 * of the kind comes back as it is. `includes` has the files it includes, and
 * those that they do, by the path that is written. `main` is the file's own
 * name, which diagnostics carry.
 */
export function expand(ast: File, includes: Readonly<Record<string, File>>, main: string): Expanded {
  if (ast.live !== true) return { ast, diagnostics: [], stopped: false };
  const findings = new Findings(main);
  try {
    const made = new Expansion(ast, main, includes, findings).run();
    return { ast: made, diagnostics: findings.list(made.copies), stopped: false };
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    return { ast: { kind: "file", body: [] }, diagnostics: findings.list(), stopped: true };
  }
}
