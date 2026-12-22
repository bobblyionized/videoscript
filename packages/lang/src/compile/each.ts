/**
 * What the letters, words or lines of a text do by themselves: from the lines
 * under `each letter`, and those under `em` that move something, to the tracks
 * of every one of them.
 *
 * Built on effect-lines.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). The expansion has left these lines as they are
 * written, since what they come to is another thing for each letter: they are
 * worked out here, once for each. Which letters there are, and what layers they
 * become, is for texts.ts.
 */
import { evaluate, evaluateTime } from "../expand/evaluate.js";
import { lost } from "../expand/lets.js";
import { workedLine } from "../expand/lines.js";
import { Random } from "../expand/random.js";
import { Scope } from "../expand/scope.js";
import { STAGGER_FROM, delays } from "../expand/stagger.js";
import type { BlockStmt, MovePropStmt, NumValue, PropStmt, Stmt, UnitsStmt, Value } from "../syntax/ast.js";
import { written } from "../fmt.js";
import type { Tracks } from "../timeline/ir.js";
import { Effects } from "./effect-lines.js";
import { fullId } from "./ids.js";
import type { Added, Motion } from "./motion.js";
import type { Painted, Painting } from "./paints.js";
import { LAYER_TRACKS, UNIT_PROPERTIES } from "./properties.js";
import { round, type Block } from "./times.js";
import { tidy } from "./units.js";

/** A line that is for one unit at a time. */
export type OwnLine = PropStmt | MovePropStmt;

/** Which of all the units a line is worked out for: the one at `i`, which starts `delay` frames after the first. */
export interface Turn {
  i: number;
  /** How many there are; null for a marked word of a text without units, which is told nothing: there `$i` is what a loop around the text says. */
  n: number | null;
  delay: number;
}

/** What a line is about, so that the one under `em` can stand in for the other. */
const about = (s: OwnLine): string => (s.kind === "prop" ? s.name : `${s.move} ${s.name}`);
/** The lines of `all` that no line of `own` is about, and then those. */
export function insteadOf(all: readonly OwnLine[], own: readonly OwnLine[]): OwnLine[] {
  const said = new Set(own.map(about));
  return [...all.filter((s) => !said.has(about(s))), ...own];
}

const nothing = (): Painting => ({ fill: null, stroke: null, tracks: {}, colors: {} });
/** What stands on the track of something in a text when nothing is said of it: its place counts from where it is set. */
const atRest = (track: string): number => (/^(scale|opacity)/.test(track) ? 1 : 0);

export class Each extends Effects {
  /** The lines among these that have an ID, with when they first start for any unit. */
  private readonly named = new Map<Stmt, { line: OwnLine; from: number }>();

  /**
   * When each of the `n` units of a text starts, in the order they are read, and how much later than the first of them.
   * Undefined, with a report, when that is not said. `key` is the text they belong to.
   */
  protected starts(s: UnitsStmt, n: number, block: Block, key: string): { t0: number; delay: number }[] | undefined {
    const first = s.at === undefined ? block.t0 : this.begins(s.at, `"each ${s.by}"`, s.span, block);
    const waits = s.stagger === undefined ? Array.from({ length: n }, () => 0) : this.waits(s, n, key);
    if (first === undefined || waits === undefined) return undefined;
    const starts = waits.map((delay) => ({ t0: tidy(first + delay), delay }));
    const late = block.sound ? starts.findIndex(({ t0 }) => round(t0) >= block.end) : -1;
    if (late < 0) return starts;
    const long = block.end - block.start;
    const less = s.stagger!.total ? 'a shorter "spread"' : 'a shorter "stagger", or "spread", which is how much later the last starts than the first';
    this.report("E302", s.stagger!.span, `${s.by} ${late + 1} of ${n} would come ${round(starts[late]!.t0) - block.start} frames into a text that is there for ${long} frame${long === 1 ? "" : "s"}, and never be seen: write ${less}`);
    return undefined;
  }

  private waits({ by: unit, stagger }: UnitsStmt, n: number, key: string): number[] | undefined {
    const { by, from, total } = stagger!;
    const word = total ? "spread" : "stagger";
    const time = this.duration(by, `"${word}"`);
    const order = from === undefined ? "start" : this.word(from, STAGGER_FROM, "from");
    if (time === undefined || order === undefined) return undefined;
    if (time >= 0) return delays(n, total ? { total: time } : { each: time }, order, new Random(this.seed, `${key} stagger`)).map(tidy);
    this.report("E209", by.span, `a ${unit} cannot start before its text does: "${word}" is zero or more, and "from end" turns the order round`);
    return undefined;
  }

  /** A line with its values worked out for one unit. */
  private forOne<S extends OwnLine>(s: S, { i, n, delay }: Turn): S {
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
  protected cameTo(lines: readonly OwnLine[], turn: Turn): string {
    return lines.map((s) => written(this.forOne(s, turn), "text")).join("; ");
  }

  /** What lines make of one unit but for its colour. `block` is the time the unit is there for, and `key` what its way through the noise belongs to. */
  protected movesOf(lines: readonly OwnLine[], turn: Turn, block: Block, key: string): Tracks {
    const motions: Motion[] = [];
    const added: Added[] = [];
    let additions = 0;
    for (const s of lines) {
      if (s.name === "color") continue;
      this.findings.back(s.span, s.copy);
      const line = this.forOne(s, turn);
      if (line.kind === "moveProp") {
        const more = this.addition(line, "text", block, `${key} ${additions++}`);
        if (more !== undefined) added.push(more);
        this.noteOwn(s, line, more?.[0]?.[1].from ?? block.start);
        continue;
      }
      const spec = this.property(line, "text");
      const one = spec && this.motion(line, spec, block);
      if (one !== undefined) motions.push(one);
      this.noteOwn(s, line, one === undefined ? block.start : round(one.t0));
    }
    return this.tracksOf(motions, LAYER_TRACKS, block, atRest, added);
  }

  /** What lines say of the colour of one unit; null when they say nothing. `under` is what it is painted with until they do. */
  protected colourOf(lines: readonly OwnLine[], turn: Turn, block: Block, under: Painting): Painting | null {
    const colours = lines.filter((s): s is PropStmt => s.kind === "prop" && s.name === "color");
    if (colours.length === 0) return null;
    const out = nothing();
    const painted: Painted[] = [];
    const fixed = new Map<string, PropStmt>();
    const changes = colours.some(({ chain }) => chain.steps.length > 0 || chain.at !== undefined);
    for (const s of colours) {
      this.findings.back(s.span, s.copy);
      const line = this.forOne(s, turn);
      const spec = this.property(line, "text")!;
      const one = changes ? this.painted(line, spec, block) : undefined;
      this.noteOwn(s, line, one === undefined ? block.start : round(one.motion.t0));
      if (one !== undefined) painted.push(one);
      if (changes || !this.isFixed(line, fixed)) continue;
      const look = this.look(spec, line.chain.start);
      if (look !== undefined) this.lay(out, look);
    }
    this.paintLayer(out, painted, block, under);
    return out;
  }

  /** Remembers a line with an ID, as the first unit has it, and since when any of them does. */
  private noteOwn(s: OwnLine, line: OwnLine, from: number): void {
    if (s.id === undefined) return;
    const known = this.named.get(s);
    if (known === undefined) this.named.set(s, { line, from });
    else known.from = Math.min(known.from, from);
  }

  /** Records the lines with an ID once they have been worked out for every unit. */
  protected recordOwn(lines: readonly OwnLine[], block: Block): void {
    for (const s of lines) {
      const known = this.named.get(s);
      if (known !== undefined) this.statement(fullId(s.copy, s.id!), known.line, known.from, block.end, "text");
    }
  }

  /**
   * The lines under `where` that are for one unit at a time. One that is about the whole text is reported, with what
   * `where` takes; `others` has what else it does, which is read elsewhere.
   */
  protected ownLines(body: readonly BlockStmt[], where: string, others: readonly string[] = []): OwnLine[] {
    const out: OwnLine[] = [];
    for (const s of body) {
      if (s.kind === "blank" || s.kind === "comment") continue;
      this.findings.at(s.span, s.copy);
      if (s.kind !== "prop" && s.kind !== "moveProp") {
        // Only a style can have brought it here.
        this.report("E212", s.span, `"${s.kind === "units" ? `each ${s.by}` : s.kind}" is for the whole text, and "${where}" for a part of it: write it directly under the text`);
        continue;
      }
      // A name that no text knows is reported by this.
      if (this.property(s, "text") === undefined) continue;
      if (UNIT_PROPERTIES.includes(s.name)) out.push(s);
      else if (s.kind === "moveProp" || !others.includes(s.name)) {
        this.report("E212", s.nameSpan, `"${s.name}" is about the whole text: write it under the text, not under "${where}", which takes ${[...others, ...UNIT_PROPERTIES.filter((name) => !others.includes(name)), "wiggle", "sway"].join(", ")}`);
      }
    }
    return out;
  }
}
