/**
 * The effects of an element: from the lines that say what is done to its
 * picture, such as a shadow or a glow, to the effects on its layer.
 *
 * Built on paints.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). What each effect takes is in the table of
 * effects.ts. All the lines about one effect make one together. Its numbers and
 * its colours can change over time like those of a paint; each that does has a
 * track, which belongs to the effect and not to the layer.
 */
import type { PropStmt, Span, Value } from "../syntax/ast.js";
import type { Color, Effect, EffectKind, Track } from "../timeline/ir.js";
import { EFFECTS, effectTracks } from "./effects.js";
import { lineOf } from "./findings.js";
import { same, type Motion, type Point, type PointKey } from "./motion.js";
import { Paints, colorKeys } from "./paints.js";
import type { PropertySpec } from "./properties.js";
import { round, type Block } from "./times.js";
import { isNone } from "./values.js";

/** The lines about one effect on an element. */
interface Lines {
  motions: Motion<Point>[];
  /** The line that says there is none. */
  none: PropStmt | null;
}
/** What is done to an element, in the order in which the first line about each effect is written: that in which they act. */
export type EffectLines = Map<EffectKind, Lines>;

const ofColours = (n: number): string => (n === 0 ? "without a colour of its own" : n === 1 ? "with a colour of its own" : `of ${n} colours`);
/** What to say of two ends of a move, or two lines, that do not have as many colours. */
const AS_MANY = (a: number, b: number): string => (a === 0 || b === 0 ? "give both a colour, or neither" : "both have as many, and one can be there twice");

export class Effects extends Paints {
  /** Reads one line about an effect, and puts it with the others about it in `all`. */
  protected effectLine(p: PropStmt, spec: PropertySpec, kind: EffectKind, block: Block, all: EffectLines): Motion<Point> | undefined {
    let lines = all.get(kind);
    if (lines === undefined) all.set(kind, (lines = { motions: [], none: null }));
    const { start, steps, at } = p.chain;
    const [first] = lines.motions;
    const before = lines.none ?? first?.stmt;
    const none = [start, ...steps.map((step) => ("hold" in step ? [] : step.values))].find((values) => values.length === 1 && isNone(values[0]));
    if (none !== undefined) {
      if (steps.length > 0 || at !== undefined) this.report("E212", none[0]!.span, `"${kind} none" is for the whole element: for one that comes or goes, write "${kind} ${EFFECTS[kind].nothing}" where there is none, or give the line that has it an "at"`);
      else if (before !== undefined) this.report("E305", p.span, `"${kind}" is already set on ${lineOf(before.span, p.span)}`);
      else lines.none = p;
      return undefined;
    }
    if (lines.none !== null) {
      this.report("E305", p.span, `"${kind}" is already set on ${lineOf(lines.none.span, p.span)}`);
      return undefined;
    }
    const m = this.effectMotion(p, spec, kind, block);
    if (m !== undefined) lines.motions.push(m);
    return m;
  }

  /** The same for a line that has the effect: its numbers, and behind them its colours. */
  private effectMotion(p: PropStmt, spec: PropertySpec, kind: EffectKind, block: Block): Motion<Point> | undefined {
    const { slots } = EFFECTS[kind];
    const numbers = slots.filter((slot) => slot.kind !== "color");
    /** The end of the step that is read, once there is one: where the next one starts. */
    let end: { colors: number; span: Span } | undefined;
    return this.animation<Point>(p, block, {
      tuple: (values) => {
        const read = this.effectTuple(spec, kind, values);
        if (read === undefined) return undefined;
        const [from, to] = [end?.colors, read.colors.length];
        if (from !== undefined && from !== to) {
          this.report("E215", end!.span, `a "${kind}" ${ofColours(from)} cannot turn into one ${ofColours(to)}: ${AS_MANY(from, to)}`);
          return undefined;
        }
        end = { colors: to, span: values[0]!.span };
        return [...read.numbers, ...read.colors];
      },
      tracks: (parts) => [...effectTracks(kind), ...Array.from({ length: parts - numbers.length }, (_, i) => `${kind}.color.${i}`)],
      isAngle: (part) => numbers[part]?.kind === "angle",
      smooth: (parts) => parts === numbers.length,
    });
  }

  /**
   * One tuple of an effect: its numbers, with those that are not written as they are at rest, and its colours. What may
   * be left out is told from the next thing by what it is: `glow 40px red` has no strength.
   */
  private effectTuple(spec: PropertySpec, kind: EffectKind, values: readonly Value[]): { numbers: number[]; colors: Color[] } | undefined {
    if (!this.count(spec, values)) return undefined;
    const numbers: number[] = [];
    const colors: Color[] = [];
    let next = 0;
    for (const slot of EFFECTS[kind].slots) {
      const value = values[next];
      if (slot.kind === "color") {
        if (value === undefined && slot.free === true) continue;
        const color = this.color(value!, slot.what);
        if (color === undefined) return undefined;
        colors.push(color);
      } else {
        if (slot.rest !== undefined && (value === undefined || this.deref(value)?.kind !== "num")) {
          numbers.push(slot.rest);
          continue;
        }
        const n = this.number(value!, slot.kind, slot.what);
        if (n === undefined) return undefined;
        if (slot.range !== undefined && (n < slot.range[0] || n > slot.range[1])) {
          this.report("E209", value!.span, `${slot.what} ${slot.rangeText}`);
          return undefined;
        }
        numbers.push(n);
      }
      next++;
    }
    if (next === values.length) return { numbers, colors };
    this.report("E110", values[next]!.span, `"${kind}" takes ${spec.usage}, in this order: this value is one too many`);
    return undefined;
  }

  /** The effects that all the lines under an element make. */
  protected effects(all: EffectLines, block: Block): Effect[] {
    return [...all].flatMap(([kind, { motions }]) => this.effect(kind, motions, block) ?? []);
  }

  private effect(kind: EffectKind, lines: readonly Motion<Point>[], block: Block): Effect | null {
    const [one] = lines;
    if (one === undefined) return null;
    const numbers = effectTracks(kind).length;
    const coloursOf = (m: Motion<Point>): number => m.tracks.length - numbers;
    const alike = lines.filter((m) => {
      const [first, own] = [coloursOf(one), coloursOf(m)];
      if (first === own) return true;
      this.findings.at(m.stmt.span, m.stmt.copy);
      this.report("E215", m.stmt.chain.start[0]!.span, `this is a "${kind}" ${ofColours(own)}, and the one on ${lineOf(one.stmt.span, m.stmt.span)} is one ${ofColours(first)}: ${AS_MANY(first, own)}`);
      return false;
    });
    const motions = this.inOrder(alike);
    const first = motions[0]!;
    const names = first.tracks;
    /** What it is like at first, and before that. */
    const start: readonly Point[] = first.curve?.points[0] ?? first.keys[0]!.v;
    const built = this.keysOf([motions], block, (track) => start[names.indexOf(track)]!);
    // One value and a time: until then there is nothing. A line that moves has its first value from the start, as every property has.
    const from = first.step && round(first.t0) > block.start ? round(first.t0) : 0;
    const effect: Effect = { kind, values: [], tracks: {}, colors: [], colorTracks: {}, every: 0, seed: 0, from };
    names.forEach((name, i) => {
      const point = start[i]!;
      const track = built.get(name)!;
      const isStill = track.curve === undefined && track.keys.every(({ v }) => same(v, point));
      if (typeof point === "number") {
        effect.values.push(point);
        if (!isStill) effect.tracks[i] = track as Track;
      } else {
        effect.colors.push(point);
        if (!isStill) effect.colorTracks[i - numbers] = { keys: colorKeys(track.keys as PointKey<Color>[]) };
      }
    });
    return effect;
  }
}
