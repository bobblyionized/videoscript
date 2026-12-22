/**
 * What the letters, words or lines of a text and the parts of a drawing do by
 * themselves: from the lines under `each letter` or `each path`, and those under
 * `em` that move something, to the tracks of every one of them.
 *
 * Built on entries.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). The expansion has left these lines as they are
 * written, since what they come to is another thing for each letter: they are
 * worked out here, once for each. When a unit comes and goes that has a move of
 * its own is for entrances.ts, and which letters there are, and what layers they
 * become, for texts.ts, and for drawings.ts with the parts of a drawing.
 */
import { evaluate, evaluateTime } from "../expand/evaluate.js";
import { lost } from "../expand/lets.js";
import { workedLine } from "../expand/lines.js";
import { Random } from "../expand/random.js";
import { Scope } from "../expand/scope.js";
import { STAGGER_FROM, delays } from "../expand/stagger.js";
import type { BlockStmt, ElementStmt, MovePropStmt, MoveStmt, NumValue, PropStmt, Stagger, Stmt, UnitsStmt, Value } from "../syntax/ast.js";
import { written } from "../fmt.js";
import type { Tracks } from "../timeline/ir.js";
import { Entries, secondOf, type Entry } from "./entries.js";
import { lineOf } from "./findings.js";
import { fullId } from "./ids.js";
import type { Added, Motion } from "./motion.js";
import type { Painted, Painting } from "./paints.js";
import { LAYER_TRACKS, PATH_PROPERTIES, UNIT_PROPERTIES } from "./properties.js";
import { round, type Block } from "./times.js";
import { tidy } from "./units.js";

/** What is taken apart: a text, or a drawing. */
export interface Whole {
  is: "text" | "drawing";
  /** The element it is, whose properties its units take. */
  place: "text" | "svg";
  /** What one of its units can do by itself. */
  takes: readonly string[];
}
export const TEXT: Whole = { is: "text", place: "text", takes: UNIT_PROPERTIES };
export const DRAWING: Whole = { is: "drawing", place: "svg", takes: PATH_PROPERTIES };

/** A line that is for one unit at a time. */
export type OwnLine = PropStmt | MovePropStmt | MoveStmt;

/** What is said of some of the units of something, by the statement that says it, and the lines of it that are worked out for each of them. */
export interface Lines<S extends Stmt> {
  stmt: S;
  lines: OwnLine[];
}

/** Which of all the units a line is worked out for: the one at `i`, which starts `delay` frames after the first. */
export interface Turn {
  i: number;
  /** How many there are; null for a marked word of a text without units, which is told nothing: there `$i` is what a loop around the text says. */
  n: number | null;
  delay: number;
}

/** What a line is about, so that the one under `em` can stand in for the other. */
const about = (s: OwnLine): string => (s.kind === "prop" ? s.name : s.kind === "move" ? s.way : `${s.move} ${s.name}`);
/** The lines of `all` that no line of `own` is about, and then those. */
export function insteadOf(all: readonly OwnLine[], own: readonly OwnLine[]): OwnLine[] {
  const said = new Set(own.map(about));
  return [...all.filter((s) => !said.has(about(s))), ...own];
}

/** What says how a unit is painted, and not where or how it is. */
const PAINTS = ["color", "fill", "stroke"] as const;

/** The ready-made moves among the lines for one unit, each with the line that it comes from. */
export type OwnEntries = Partial<Record<"in" | "out", { entry: Entry; line: MoveStmt }>>;

const nothing = (): Painting => ({ fill: null, stroke: null, tracks: {}, colors: {} });
/** What stands on the track of a unit when nothing is said of it: its place counts from where it is set. */
const atRest = (track: string): number => (/^(scale|opacity|trimEnd)/.test(track) ? 1 : 0);

export class Each extends Entries {
  /** The lines among these that have an ID, with when they first start for any unit. */
  private readonly named = new Map<Stmt, { line: OwnLine; from: number }>();

  /** What is said of each unit of an element; null when there is nothing. */
  protected unitLines(stmt: ElementStmt, block: Block): Lines<UnitsStmt> | null {
    const [first, ...others] = stmt.body.filter((s): s is UnitsStmt => s.kind === "units");
    for (const s of others) {
      this.findings.at(s.span, s.copy);
      const { is } = s.by === "path" ? DRAWING : TEXT;
      this.report("E110", s.span, `this ${is} is already taken apart on ${lineOf(first!.span, s.span)}: ${is === "text" ? "a text has units of one kind" : "a drawing has one such block"}, so write what they do under that line`);
    }
    if (first === undefined) return null;
    const whole = first.by === "path" ? DRAWING : TEXT;
    if (first.id !== undefined) this.statement(fullId(first.copy, first.id), first, block.start, block.end, whole.place);
    return { stmt: first, lines: this.ownLines(first.body, `each ${first.by}`, [], whole) };
  }

  /**
   * When each of the `n` units of a text starts, in the order they are read, and how much later than the first of them.
   * Undefined, with a report, when that is not said. `key` is the text they belong to.
   */
  protected starts(s: UnitsStmt, n: number, block: Block, key: string): { t0: number; delay: number }[] | undefined {
    const first = s.at === undefined ? block.t0 : this.begins(s.at, `"each ${s.by}"`, s.span, block);
    const waits = s.stagger === undefined ? Array.from({ length: n }, () => 0) : this.waits(s.stagger, s.by, n, `${key} stagger`);
    if (first === undefined || waits === undefined) return undefined;
    const starts = waits.map((delay) => ({ t0: tidy(first + delay), delay }));
    const late = block.sound ? starts.findIndex(({ t0 }) => round(t0) >= block.end) : -1;
    if (late < 0) return starts;
    const long = block.end - block.start;
    const { is } = s.by === "path" ? DRAWING : TEXT;
    const less = s.stagger!.total ? 'a shorter "spread"' : 'a shorter "stagger", or "spread", which is how much later the last starts than the first';
    this.report("E302", s.stagger!.span, `${s.by} ${late + 1} of ${n} would come ${round(starts[late]!.t0) - block.start} frames into a ${is} that is there for ${long} frame${long === 1 ? "" : "s"}, and never be seen: write ${less}`);
    return undefined;
  }

  /** How long each of `n` waits for its turn. `key` is what an order by chance belongs to. */
  protected waits({ by, from, total }: Stagger, unit: UnitsStmt["by"], n: number, key: string): number[] | undefined {
    const word = total ? "spread" : "stagger";
    const time = this.duration(by, `"${word}"`);
    const order = from === undefined ? "start" : this.word(from, STAGGER_FROM, "from");
    if (time === undefined || order === undefined) return undefined;
    if (time >= 0) return delays(n, total ? { total: time } : { each: time }, order, new Random(this.seed, key)).map(tidy);
    this.report("E209", by.span, `a ${unit} cannot start before its ${unit === "path" ? "drawing" : "text"} does: "${word}" is zero or more, and "from end" turns the order round`);
    return undefined;
  }

  /** A line with its values worked out for one unit. */
  protected forOne<S extends OwnLine>(s: S, { i, n, delay }: Turn): S {
    if (s.scope === undefined) return s;
    const number = (value: number, unit: NumValue["unit"] = ""): NumValue => ({ kind: "num", value, unit, span: s.span });
    const values: Record<string, Value> = n === null ? {} : { $i: number(i), $n: number(n), $t: number(n > 1 ? i / (n - 1) : 0), $d: number(delay, "f") };
    const scope = new Scope(s.scope, values, `${s.scope.path}.${i + 1}`);
    const random = new Random(this.seed, scope.path);
    const { report } = this.findings;
    const made = workedLine(s, {
      value: (v) => evaluate(v, scope, random, report) ?? lost(v.span),
      time: (t) => evaluateTime(t, scope, random, report) ?? { base: lost(t.base.span), offsets: [], span: t.span },
      given: (name) => scope.given(name),
    });
    return made === s ? s : { ...made, worked: true };
  }

  /** What lines came to for one unit, as they would be written. */
  protected cameTo(lines: readonly OwnLine[], turn: Turn, { place }: Whole = TEXT): string {
    return lines.map((s) => written(this.forOne(s, turn), place)).join("; ");
  }

  /**
   * What lines make of one unit but for its paints. `block` is the time the unit is there for, and `key` what its way through
   * the noise belongs to. The ready-made moves among them are put in `entries`: how they fit in is a question for all units.
   */
  protected movesOf(lines: readonly OwnLine[], turn: Turn, block: Block, key: string, entries: OwnEntries = {}, whole: Whole = TEXT): Tracks {
    const { place } = whole;
    const motions: Motion[] = [];
    const added: Added[] = [];
    let additions = 0;
    for (const s of lines) {
      if (s.kind !== "move" && PAINTS.some((paint) => paint === s.name)) continue;
      this.findings.back(s.span, s.copy);
      const line = this.forOne(s, turn);
      if (line.kind === "move") {
        const entry = this.entry(line, block, line.way === "out" && line.at === undefined);
        if (entry !== undefined) entries[line.way] ??= { entry, line: s as MoveStmt };
        this.noteOwn(s, line, block.start);
        continue;
      }
      if (line.kind === "moveProp") {
        const more = this.addition(line, place, block, `${key} ${additions++}`);
        if (more !== undefined) added.push(more);
        this.noteOwn(s, line, more?.[0]?.[1].from ?? block.start);
        continue;
      }
      const spec = this.property(line, place);
      const one = spec && this.motion(line, spec, block);
      if (one !== undefined) motions.push(one);
      this.noteOwn(s, line, one === undefined ? block.start : round(one.t0));
    }
    return this.tracksOf(motions, LAYER_TRACKS, block, atRest, added);
  }

  /**
   * What lines say of the colour of one unit, or of another paint; null when they say nothing. `under` is what it is painted
   * with until they do, and `id` the layer that such a paint runs over: the unit, or the drawing that it is a part of.
   */
  protected colourOf(lines: readonly OwnLine[], turn: Turn, block: Block, under: Painting, id: string, paint: (typeof PAINTS)[number] = "color", { place }: Whole = TEXT): Painting | null {
    const colours = lines.filter((s): s is PropStmt => s.kind === "prop" && s.name === paint);
    if (colours.length === 0) return null;
    const out = nothing();
    const painted: Painted[] = [];
    const fixed = new Map<string, PropStmt>();
    const changes = colours.some(({ chain }) => chain.steps.length > 0 || chain.at !== undefined);
    for (const s of colours) {
      this.findings.back(s.span, s.copy);
      const line = this.forOne(s, turn);
      const spec = this.property(line, place)!;
      const one = changes ? this.painted(line, spec, block) : undefined;
      this.noteOwn(s, line, one === undefined ? block.start : round(one.motion.t0));
      if (one !== undefined) painted.push(one);
      if (changes || !this.isFixed(line, fixed)) continue;
      const look = this.look(spec, line.chain.start);
      if (look !== undefined) this.lay(out, look);
    }
    this.paintLayer(out, painted, block, under);
    this.seeded(out, id);
    return out;
  }

  /** Remembers a line with an ID, as the first unit has it, and since when any of them does. */
  protected noteOwn(s: OwnLine, line: OwnLine, from: number): void {
    if (s.id === undefined) return;
    const known = this.named.get(s);
    if (known === undefined) this.named.set(s, { line, from });
    else known.from = Math.min(known.from, from);
  }

  /** Records the lines with an ID once they have been worked out for every unit. */
  protected recordOwn(lines: readonly OwnLine[], block: Block, { place }: Whole = TEXT): void {
    for (const s of lines) {
      const known = this.named.get(s);
      if (known !== undefined) this.statement(fullId(s.copy, s.id!), known.line, known.from, block.end, place);
    }
  }

  /** Whether a ready-made move is written as one that is for a part of a text already. */
  private forOneOf(s: MoveStmt, where: string): boolean {
    const marked = where === "em";
    if (s.by !== undefined) {
      this.report("E110", s.bySpan!, marked
        ? `the marked words come one by one as the text does: leave out "by ${s.by}", or write it with an "${s.way}" of the whole text`
        : `this is done by ${where.slice("each ".length)} already: leave out "by ${s.by}"`);
      return false;
    }
    if (s.stagger === undefined || marked) return true;
    this.report("E110", s.stagger.span, `what "${where}" does comes one after the other when "stagger" stands in that line, as in: ${where} stagger 2f:`);
    return false;
  }

  /**
   * The lines under `where` that are for one unit at a time. One that is about the whole is reported, with what
   * `where` takes; `others` has what else it does, which is read elsewhere.
   */
  protected ownLines(body: readonly BlockStmt[], where: string, others: readonly string[] = [], whole: Whole = TEXT): OwnLine[] {
    const { is, place, takes } = whole;
    const out: OwnLine[] = [];
    const ways = new Map<string, MoveStmt>();
    for (const s of body) {
      if (s.kind === "blank" || s.kind === "comment") continue;
      this.findings.at(s.span, s.copy);
      if (s.kind === "move" && whole === TEXT) {
        const first = ways.get(s.way);
        if (first !== undefined) this.report("E305", s.span, secondOf(s, first));
        else if (this.forOneOf(s, where)) out.push(s);
        if (first === undefined) ways.set(s.way, s);
        continue;
      }
      if (s.kind !== "prop" && s.kind !== "moveProp") {
        // `type` and `decode`, or what only a style can have brought here.
        this.report("E212", s.span, `"${s.kind === "units" ? `each ${s.by}` : s.kind === "move" ? s.way : s.kind}" is for the whole ${is}, and "${where}" for a part of it: write it directly under the ${is}`);
        continue;
      }
      // A name that the whole does not know is reported by this.
      if (this.property(s, place) === undefined) continue;
      if (takes.includes(s.name)) out.push(s);
      else if (s.kind === "moveProp" || !others.includes(s.name)) {
        this.report("E212", s.nameSpan, `"${s.name}" is about the whole ${is}: write it under the ${is}, not under "${where}", which takes ${[...others, ...takes.filter((name) => !others.includes(name)), "wiggle", "sway", ...(whole === TEXT ? ["in", "out"] : [])].join(", ")}`);
      }
    }
    return out;
  }
}
