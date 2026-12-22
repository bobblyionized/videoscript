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
import type { PaintValue, PropStmt, Span, Value } from "../syntax/ast.js";
import type { Color, Effect, EffectKind, Track } from "../timeline/ir.js";
import { Random } from "../expand/random.js";
import { EFFECTS, effectTracks, numbersIn } from "./effects.js";
import { lineOf } from "./findings.js";
import { same, type Motion, type Point, type PointKey } from "./motion.js";
import { Paints, colorKeys } from "./paints.js";
import type { PropertySpec } from "./properties.js";
import { round, type Block } from "./times.js";
import { namedColor, tidy } from "./units.js";
import { isNone } from "./values.js";

/** The lines about one effect on an element. */
interface Lines {
  motions: Motion<Point>[];
  /** The line that says there is none. */
  none: PropStmt | null;
  /** What one of the lines says of its chance, for all of them: after how many frames it is asked again, and the seed. */
  every?: { is: number; line: PropStmt };
  seed?: { is: number; line: PropStmt };
}
/** What is done to an element or a scene, in the order in which the first line about each effect is written: that in which they act. */
export type EffectLines = Map<EffectKind, Lines>;

const ofColours = (n: number): string => (n === 0 ? "without a colour of its own" : n === 1 ? "with a colour of its own" : `of ${n} colours`);
/** What to say of two ends of a move, or two lines, that do not have as many colours. */
const AS_MANY = (a: number, b: number): string => (a === 0 || b === 0 ? `give both ${a + b === 1 ? "a colour" : "their own"}, or neither` : "both have as many, and one can be there twice");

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
      const { nothing } = EFFECTS[kind];
      if (steps.length > 0 || at !== undefined) this.report("E212", none[0]!.span, nothing === null
        ? `"${kind} none" is for the whole element: for one that comes later, give the line that has it an "at"`
        : `"${kind} none" is for the whole element: for one that comes or goes, write "${kind} ${nothing}" where there is none, or give the line that has it an "at"`);
      else if (before !== undefined) this.report("E305", p.span, `"${kind}" is already set on ${lineOf(before.span, p.span)}`);
      else lines.none = p;
      return undefined;
    }
    if (lines.none !== null) {
      this.report("E305", p.span, `"${kind}" is already set on ${lineOf(lines.none.span, p.span)}`);
      return undefined;
    }
    const m = this.effectMotion(p, spec, kind, block);
    if (m === undefined || !this.chanceOf(p, lines)) return undefined;
    lines.motions.push(m);
    return m;
  }

  /** What a line says of the chance in its effect. False when that is wrong. */
  private chanceOf(p: PropStmt, lines: Lines): boolean {
    const every = p.every && this.period(p.every, `a "${p.name}" is drawn again after more than zero`);
    const seed = p.seed && this.number(p.seed, "number", "a seed");
    if ((p.every !== undefined && every === undefined) || (p.seed !== undefined && seed === undefined)) return false;
    for (const [word, is] of [["every", every], ["seed", seed]] as const) {
      if (is === undefined) continue;
      const before = lines[word];
      if (before !== undefined && before.is !== is) {
        this.report("E305", p[word]!.span, `the "${word}" of this "${p.name}" is already set on ${lineOf(before.line.span, p.span)}, and is one for all its lines`);
        return false;
      }
      lines[word] ??= { is, line: p };
    }
    return true;
  }

  /** The same for a line that has the effect: its numbers, and behind them its colours. */
  private effectMotion(p: PropStmt, spec: PropertySpec, kind: EffectKind, block: Block): Motion<Point> | undefined {
    const slots = EFFECTS[kind].slots.filter((slot) => slot.kind !== "color");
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
      tracks: (parts) => {
        const numbers = numbersIn(kind, parts);
        return [...effectTracks(kind, numbers), ...Array.from({ length: parts - numbers }, (_, i) => `${kind}.color.${i}`)];
      },
      isAngle: (part) => slots[part]?.kind === "angle",
      smooth: (parts) => parts === numbersIn(kind, parts),
    });
  }

  /**
   * One tuple of an effect: its numbers, with those that are not written as they are at rest, and its colours. What may
   * be left out is told from the next thing by what it is: `glow 40px red` has no strength.
   */
  private effectTuple(spec: PropertySpec, kind: EffectKind, values: readonly Value[]): { numbers: number[]; colors: Color[] } | undefined {
    if (!this.count(spec, values)) return undefined;
    const [first] = values;
    if (first?.kind === "paint" && first.paint === "map") return this.colorMap(first, EFFECTS[kind].slots[0]!.what);
    // Of colours that something else takes the place of, a line says all or none.
    if (EFFECTS[kind].slots.some((slot) => slot.usual !== undefined) && values.length > spec.min && values.length < spec.slots.length) {
      this.report("E110", values[values.length - 1]!.span, `"${kind}" takes ${spec.usage}: one for what is darker and one for what is lighter, or neither`);
      return undefined;
    }
    const numbers: number[] = [];
    const colors: Color[] = [];
    let next = 0;
    for (const slot of EFFECTS[kind].slots) {
      if (slot.kind === "map") continue;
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
        const [least, most] = slot.range ?? [-Infinity, Infinity];
        if (n < least || n > most || n === slot.never || (slot.whole === true && !Number.isInteger(n))) {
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

  /** The colours of a map, with a place for each. */
  private colorMap({ stops, places = [] }: PaintValue, what: string): { numbers: number[]; colors: Color[] } | undefined {
    const colors: Color[] = [];
    for (const [i, stop] of stops.entries()) {
      const color = this.color(stop, what);
      if (color === undefined) return undefined;
      colors.push(color);
      const place = places[i];
      if (place?.kind === "ident" && (this.palette.has(place.name) || namedColor(place.name) !== undefined)) {
        this.report("E110", place.span, `the colours of a gradientmap are separated with ",", and what stands behind one is its place, as in "gradientmap red, blue 40%, black"`);
        return undefined;
      }
    }
    const numbers = this.places(stops.map((_, i) => places[i] ?? null));
    return numbers && { numbers, colors };
  }

  /**
   * The effects that all the lines under an element or in a scene make. `place` is what they are on, which chance goes by
   * in one that has no seed of its own.
   */
  protected effects(all: EffectLines, block: Block, place: string): Effect[] {
    return [...all].flatMap(([kind, lines]) => this.effect(kind, lines, block, place) ?? []);
  }

  private effect(kind: EffectKind, lines: Lines, block: Block, place: string): Effect | null {
    const [one] = lines.motions;
    if (one === undefined) return null;
    const coloursOf = ({ tracks: { length } }: Motion<Point>): number => length - numbersIn(kind, length);
    const alike = lines.motions.filter((m) => {
      const [first, own] = [coloursOf(one), coloursOf(m)];
      if (first === own) return true;
      this.findings.at(m.stmt.span, m.stmt.copy);
      this.report("E215", m.stmt.chain.start[0]!.span, `this is a "${kind}" ${ofColours(own)}, and the one on ${lineOf(one.stmt.span, m.stmt.span)} is one ${ofColours(first)}: ${AS_MANY(first, own)}`);
      return false;
    });
    const motions = this.inOrder(alike);
    const first = motions[0]!;
    const names = first.tracks;
    const numbers = names.length - coloursOf(first);
    /** What it is like at first, and before that. */
    const start: readonly Point[] = first.curve?.points[0] ?? first.keys[0]!.v;
    const built = this.keysOf([motions], block, (track) => start[names.indexOf(track)]!);
    // One value and a time: until then there is nothing. A line that moves has its first value from the start, as every property has.
    const from = first.step && round(first.t0) > block.start ? round(first.t0) : 0;
    const { random, every = 0 } = EFFECTS[kind];
    const seed = random === true ? Math.floor(2 ** 31 * new Random(this.seed, `${lines.seed === undefined ? place : `=${lines.seed.is}`} ${kind}`).next()) : 0;
    const effect: Effect = { kind, values: [], tracks: {}, colors: [], colorTracks: {}, every: tidy(lines.every?.is ?? every), seed, from };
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
    if (effect.colors.length === 0) effect.colors = EFFECTS[kind].slots.flatMap(({ usual }) => (usual === undefined ? [] : [[...usual]]));
    return effect;
  }
}
