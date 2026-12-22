/**
 * Motion: from a property's statements, with their steps and easings, to the
 * keys on its tracks.
 *
 * Built on times.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It goes in two steps: `motion` reads one statement
 * and says which keys it asks for; `write` puts them on a track, after what is
 * there already, and rounds what has to be on a whole frame. `tracksOf` does
 * that for all the statements of a block, whatever they are about: a layer, or
 * the camera and the finish of a scene or of the piece. What `wiggle` and `sway`
 * add is read by `addition` and goes on the same tracks, on top.
 *
 * All of that is the same for a number and for a colour, up to the tracks: what
 * has colours in it is read and put on its layer in paints.ts.
 */
import { correction } from "../diagnostics.js";
import { Random } from "../expand/random.js";
import { partsOf, sumOf } from "../expand/sums.js";
import type { Chain, IdentValue, MovePropStmt, Moving, PropStmt, Scalar, Span, Value } from "../syntax/ast.js";
import { sameColor } from "../timeline/color.js";
import { DEFAULT_EASE, EASE_FUNCTIONS, EASINGS } from "../timeline/easing.js";
import type { Color, EaseSpec, Move, Track, Tracks } from "../timeline/ir.js";
import { arcSpline } from "../timeline/spline.js";
import { evalTrack } from "../timeline/tracks.js";
import { isEffect } from "./effects.js";
import { lineOf } from "./findings.js";
import { fullId } from "./ids.js";
import { PIN_POINTS, SHARE_TRACKS, type PropertyPlace, type PropertySpec } from "./properties.js";
import { EPS, SLACK, Times, nearOf, noted, round, type Block, type Kind } from "./times.js";
import { hundredth, tidy, type NumberKind } from "./units.js";

/** The most keys one line may ask for, and all that go on by themselves together: each counts once for every track it is on, and so does each point of a curve. */
export const MAX_KEYS = 10_000;
const MAX_ALL_KEYS = 500_000;

/** What a track can have at a time. */
export type Point = number | Color;
export const same = (a: Point, b: Point): boolean => a === b || (typeof a === "object" && typeof b === "object" && sameColor(a, b));

/** A key while its track is being made. */
export interface PointKey<V> {
  f: number;
  v: V;
  ease?: EaseSpec;
}

/** A track while it is being made. */
export type PointTrack<V> = Pick<Track, "curve"> & { keys: PointKey<V>[] };

/** A key of a statement. There are many, so all are made alike: every field is there. */
interface Stop<V> {
  f: number;
  v: V[];
  ease: EaseSpec | undefined;
  again: "cut" | "on" | undefined;
}

/**
 * A place in a line in which at least one place is the name of something: numbers, or the middle of what `name` stands
 * for and from there `at`. Without a third number `at` has null for it, and what is written as a share of a panel is in
 * `share`.
 */
export interface Spot {
  name: IdentValue | null;
  at: readonly [x: number, y: number, z: number | null];
  share: readonly [x: number, y: number];
}

/** One property statement, resolved: the keys it asks for on each of its tracks. */
export interface Motion<V extends Point = number> {
  stmt: PropStmt;
  name: string;
  /** The tracks it writes; a key's `v` has one point for each. */
  tracks: readonly string[];
  /**
   * The first key has no ease. One with `again` is where the chain starts over, and has none either: with a cut, or going
   * on when it ends as it began, be it a whole number of turns further.
   */
  keys: Stop<V>[];
  /** The way of a `smooth` move, whose keys say with their one value how far along it is. A point has one number for each track. */
  curve?: { at: number[]; points: number[][] };
  /** When the first key and the last one are. Exact, as the keys are: only `write` rounds what has to be. */
  t0: number;
  t1: number;
  /** A still value written with `at`: a step at that time, not a value for the whole block. */
  step: boolean;
  /** Where a `pos` or a `look` goes that names something: at its start, and at the end of each of its steps. Until these are numbers (see followers.ts) its keys say no more than when. */
  places?: readonly Spot[];
  /** It goes along with something, frame by frame, and has a key on frames where nothing happens. */
  along?: true;
}

/** How the values of a statement are read. */
export interface Reader<V extends Point> {
  /** One tuple, as what its tracks take; undefined, with a report, when it is not one. They are asked for in the order in which they are written. */
  tuple(values: readonly Value[]): V[] | undefined;
  /** The tracks, once the first tuple has been read, which has `parts` parts. */
  tracks(parts: number): readonly string[];
  /** Whether a part is an angle, which is the same to the eye after a whole turn. */
  isAngle(part: number): boolean;
  /** After how much another number is the same again to the eye, as an angle is after a whole turn: the phase of a pattern. */
  period?(part: number): number | undefined;
  /** Whether a tuple of `parts` parts is places or numbers and nothing else, which a smooth line can go through. */
  smooth(parts: number): boolean;
  /** How long a step takes, in seconds, and how it is eased, when that is not said. */
  pace?: PropertySpec["pace"];
  /** For each of the parts that a tuple has at its end beside those that are written, how many pixels one of it is. */
  extra?: readonly number[];
}

/** One `wiggle` or `sway`, resolved: what it adds to each track that it moves. */
export type Added = [track: string, move: Move][];

/** A copy of an easing, so that a timeline is a tree of its own and shares nothing with the table or with another timeline. */
export function copyEase(e: EaseSpec): EaseSpec {
  switch (e.kind) {
    case "bezier":
      return { kind: "bezier", p: [e.p[0], e.p[1], e.p[2], e.p[3]] };
    case "spring":
      return { kind: "spring", mass: e.mass, stiffness: e.stiffness, damping: e.damping };
    case "fn":
      return { kind: "fn", name: e.name };
    case "steps":
      return { kind: "steps", n: e.n };
    case "hold":
      return { kind: "hold" };
  }
}
/** A copy of a track, for the same reason. */
export const copyTrack = ({ keys, curve, moves }: Track): Track => ({
  keys: keys.map((k) => ({ ...k, ...(k.ease && { ease: copyEase(k.ease) }) })),
  ...(curve && { curve: { at: [...curve.at], v: [...curve.v] } }),
  ...(moves && { moves: moves.map((m) => ({ ...m })) }),
});
export const hold = (): EaseSpec => ({ kind: "hold" });

/**
 * Has a track take the value `v` on frame `f`, at once. A move that would end
 * a fraction of a frame later ends on that frame instead: a frame shows what
 * was there before the jump or what is there after it, never a bit of both.
 */
export function jump<V>(keys: PointKey<V>[], f: number, v: V): void {
  for (let i = keys.length - 1; i >= 0 && keys[i]!.f > f; i--) keys[i]!.f = f;
  // A value this leaves no time at all goes. At the start of a track it would even win: `evalTrack` takes the first key there.
  for (let last = keys[keys.length - 1]; last !== undefined && last.f === f; last = keys[keys.length - 1]) {
    const before = keys[keys.length - 2];
    const endsMove = before !== undefined && before.f < f && last.ease?.kind !== "hold";
    if (endsMove) break;
    keys.pop();
  }
  keys.push({ f, v, ease: hold() });
}

/**
 * Writes one statement on one track, after everything that is before it in
 * time. `i` is the track's place among the statement's values.
 *
 * Where the value is another than the track had, it jumps, and a jump falls on
 * a whole frame. The move that may follow keeps its exact time: when the frame
 * is ahead of it, a second key marks where it starts; when the frame is behind
 * it, no frame lies in between, and the move's own start is the jump.
 */
export function write<V extends Point>(keys: PointKey<V>[], m: Motion<V>, i: number): void {
  const t0 = m.keys[0]!.f;
  const v = m.keys[0]!.v[i]!;
  const last = keys[keys.length - 1];
  const start = m.keys.length === 1 ? round(t0) : t0;
  if (last !== undefined && !same(last.v, v)) {
    const f = Math.min(round(t0), start);
    jump(keys, f, v);
    if (f < start) keys.push({ f: start, v, ease: hold() });
  } else if (last === undefined) keys.push({ f: start, v });
  else if (start > last.f + EPS) keys.push({ f: start, v, ease: hold() });
  for (let at = 1; at < m.keys.length; at++) {
    const k = m.keys[at]!;
    if (k.again !== undefined) {
      startOver(keys, k.f, k.v[i]!, k.again === "on");
      continue;
    }
    // Never back in time, not even by the fraction of a frame that a jump just before it was rounded up.
    const f = Math.max(k.f, keys[keys.length - 1]!.f);
    // What was a curve has none: it is a line from each key to the next.
    keys.push(k.ease === undefined ? { f, v: k.v[i]! } : { f, v: k.v[i]!, ease: copyEase(k.ease) });
  }
}

/**
 * Has a chain start over at `t`. The value it ended on is there up to then, and
 * two keys on one frame are the cut; the move that follows keeps its exact
 * time, as in `write`. A chain that ends on the value it began with goes on
 * without a cut. One that `goesOn` to the eye though the number is another, as
 * a wheel does after a whole turn, starts over between two frames: on a whole
 * one it would stumble once a turn.
 */
function startOver<V extends Point>(keys: PointKey<V>[], t: number, v: V, goesOn: boolean): void {
  const end = keys[keys.length - 1]!;
  if (same(end.v, v)) {
    if (t > end.f + EPS) keys.push({ f: t, v, ease: hold() });
    return;
  }
  const f = goesOn ? t : Math.min(round(t), t);
  for (let i = keys.length - 1; i >= 0 && keys[i]!.f > f; i--) keys[i]!.f = f;
  if (end.f < f) keys.push({ f, v: end.v, ease: hold() });
  keys.push({ f, v, ease: hold() });
  if (f < t) keys.push({ f: t, v, ease: hold() });
}

/** How many straight pieces stand for the way from one key to the next of a move with a curve. */
const piecesOf = (frames: number): number => Math.min(1000, Math.max(16, Math.ceil(2 * frames)));

/**
 * The same move without its curve: many keys, close enough together that nobody
 * can tell the difference. A track has one curve for all of its keys, so this
 * is for a `smooth` move that is not alone on its property.
 */
function straightened(m: Motion): Motion {
  const { at, points } = m.curve!;
  const curves = m.tracks.map((_, i): Track => ({ keys: [], curve: { at, v: points.map((p) => p[i]!) } }));
  const pointAt = (along: number): number[] => curves.map((c) => tidy(evalTrack({ ...c, keys: [{ f: 0, v: along }] }, 0, 0)));
  const keys: Motion["keys"] = [{ f: m.keys[0]!.f, v: pointAt(m.keys[0]!.v[0]!), ease: undefined, again: undefined }];
  for (let i = 1; i < m.keys.length; i++) {
    const [a, b] = [m.keys[i - 1]!, m.keys[i]!];
    if (b.again) {
      keys.push({ f: b.f, v: pointAt(b.v[0]!), ease: undefined, again: b.again });
      continue;
    }
    const count = piecesOf(b.f - a.f);
    const way: Track = { keys: [{ f: 0, v: a.v[0]! }, { f: count, v: b.v[0]!, ...(b.ease && { ease: b.ease }) }] };
    for (let j = 1; j <= count; j++) keys.push({ f: tidy(a.f + ((b.f - a.f) * j) / count), v: pointAt(evalTrack(way, j, 0)), ease: undefined, again: undefined });
  }
  const { curve: _, ...rest } = m;
  return { ...rest, keys };
}

/**
 * The line of a `smooth` move. How far two places are apart is measured in pixels, and `extra` says how many of them one
 * of each of the last parts is.
 */
export function lineThrough(places: readonly (readonly number[])[], extra: readonly number[] = []): { at: number[]; points: number[][] } {
  const pixels = (part: number, parts: number): number => extra[part - parts + extra.length] || 1;
  const { at, points } = arcSpline(places.map((place) => place.map((v, part) => v * pixels(part, place.length))));
  return { at: at.map(tidy), points: points.map((point) => point.map((v, part) => tidy(v / pixels(part, point.length)))) };
}

/** A track without the keys in the middle of a row of the same value: where it stands still, two are enough. */
function lean({ keys, ...rest }: PointTrack<number>): PointTrack<number> {
  const kept: PointKey<number>[] = [];
  keys.forEach((key, i) => {
    const [before, after] = [kept[kept.length - 1], keys[i + 1]];
    if (before?.v === key.v && (after === undefined || (after.v === key.v && before.f < key.f && key.f < after.f))) return;
    kept.push(key);
  });
  return { keys: kept, ...rest };
}

const isNothing = ({ keys, curve }: PointTrack<number>): boolean => (curve === undefined ? keys.every(({ v }) => v === 0) : curve.v.every((v) => v === 0));

/** Whether the eye sees no jump from the end of a chain to its start: every value is the same there, or a whole number of its periods further. */
const isSeamless = <V extends Point>(start: readonly V[], end: readonly V[], period: (part: number) => number | undefined): boolean =>
  start.every((v, i) => {
    if (same(v, end[i]!)) return true;
    const times = ((end[i] as number) - (v as number)) / (period(i) ?? NaN);
    return Math.abs(times - Math.round(times)) < 1e-9;
  });

export class Motions extends Times {
  /** What the random numbers of the piece come from. */
  protected seed = 1;
  /** How many keys there are so far. */
  private allKeys = 0;

  protected ease(step: Moving & { span: Span }): EaseSpec | undefined {
    const name = step.ease ?? DEFAULT_EASE;
    if (step.easeArgs !== undefined) return this.easeFrom(name, step.easeArgs, step.easeSpan!);
    const spec = Object.hasOwn(EASINGS, name) ? EASINGS[name] : undefined;
    if (spec !== undefined) return spec;
    const span = step.easeSpan ?? step.span;
    const message = `unknown easing "${name}"`;
    // `spring` is the name of the whole family. The one that is meant by it is its default.
    if (name === "spring") this.report("E203", span, message, correction(span, { suggestion: "spring.default", safe: true }));
    else if (name === "bezier" || name === "steps") this.report("E203", span, `"${name}" needs its numbers: ${EASE_FUNCTIONS[name]}`);
    else this.misspelt("E203", span, message, name, Object.keys(EASINGS));
    return undefined;
  }

  /** An easing that is given numbers: `spring(0.36)`. */
  private easeFrom(name: string, args: readonly Scalar[], at: Span): EaseSpec | undefined {
    if (name !== "spring" && name !== "bezier" && name !== "steps") {
      if (Object.hasOwn(EASINGS, name)) this.report("E203", at, `"${name}" takes nothing in brackets: only ${EASE_FUNCTIONS.spring}, ${EASE_FUNCTIONS.bezier} and ${EASE_FUNCTIONS.steps} do`);
      else this.misspelt("E203", at, `unknown easing "${name}"`, name, Object.keys(EASE_FUNCTIONS));
      return undefined;
    }
    const usage = EASE_FUNCTIONS[name];
    const want = name === "bezier" ? 4 : 1;
    if (args.length !== want) {
      this.report("E110", at, `${usage} takes ${want === 1 ? "one number" : `${want} numbers`}, and there ${args.length === 0 ? "is none" : args.length === 1 ? "is one" : `are ${args.length}`} here`);
      return undefined;
    }
    const what = name === "spring" ? "the damping of a spring" : name === "steps" ? "the number of steps" : usage;
    const n: number[] = [];
    for (const arg of args) {
      const value = this.number(arg, "number", what);
      if (value === undefined) return undefined;
      n.push(value);
    }
    if (name === "spring") {
      if (n[0]! >= 0.05 && n[0]! <= 1) return { kind: "spring", mass: 1, stiffness: 100, damping: tidy(20 * n[0]!) };
      this.report("E209", args[0]!.span, "the damping of a spring is between 0.05 and 1: at 1 it does not overshoot");
    } else if (name === "steps") {
      if (Number.isInteger(n[0]) && n[0]! >= 1) return { kind: "steps", n: n[0]! };
      this.report("E209", args[0]!.span, "the number of steps is a whole number, 1 or more");
    } else {
      const wrong = [0, 2].find((i) => !(n[i]! >= 0 && n[i]! <= 1));
      if (wrong === undefined) return { kind: "bezier", p: [n[0]!, n[1]!, n[2]!, n[3]!] };
      this.report("E209", args[wrong]!.span, `X1 and X2 of ${usage} are times, between 0 and 1`);
    }
    return undefined;
  }

  private isPercent(value: Value): boolean {
    const v = this.deref(value);
    return v?.kind === "num" && partsOf(v).some(({ unit }) => unit === "%");
  }

  /**
   * A tuple of a place or a size inside a panel: all its numbers in pixels, and then, for each that can be a share of the
   * panel's box, the share. A percent is one there, and `(100% - 40px)` is both.
   */
  protected withShares(spec: PropertySpec, many: number, values: readonly Value[]): number[] | undefined {
    if (!this.count(spec, values)) return undefined;
    const pixels: number[] = [];
    const shares: number[] = [];
    for (const [i, value] of values.entries()) {
      const v = i < many ? this.deref(value) : undefined;
      const parts = v?.kind === "num" ? partsOf(v) : [];
      const percent = parts.filter(({ unit }) => unit === "%");
      const n = this.number(percent.length === 0 ? value : sumOf(parts.filter(({ unit }) => unit !== "%"), value.span), spec.slots[i] as NumberKind, `"${spec.name}"`);
      if (n === undefined) return undefined;
      const share = tidy(percent.reduce((sum, part) => sum + hundredth(part.value), 0));
      // What is less than nothing in a panel of every size. In one that is large enough `(100% - 40px)` is something.
      if (spec.range !== undefined && spec.range[0] === 0 && n <= 0 && share <= 0 && n + share < 0) {
        this.report("E209", value.span, `"${spec.name}" is ${spec.rangeText ?? "out of range"}`);
        return undefined;
      }
      pixels.push(n);
      if (i < many) shares.push(share);
    }
    return [...pixels, ...shares];
  }

  /** One tuple of a property that can change over time, as the numbers its tracks take. `origin` is added to a scene's `look`, and `shares` is how many of the values can be a share of a panel. */
  private tuple(spec: PropertySpec, values: readonly Value[], origin: readonly number[] | undefined, shares: number): number[] | undefined {
    // What the camera is focused on is no number: see focus.ts.
    if (spec.name === "dof") {
      const [first] = values;
      if (first?.kind === "ident" && first.name === "focus") {
        this.report("E110", first.span, 'before "focus", "dof" takes how soft things far away are, as in "dof 40px focus card"');
        return undefined;
      }
      return this.count(spec, values) ? this.numbers(spec, values.slice(0, 1)) : undefined;
    }
    if (shares > 0) return this.withShares(spec, shares, values);
    const lost = spec.shares === undefined ? undefined : values.find((value, i) => spec.slots[i] === "length" && i < spec.shares!.length && this.isPercent(value));
    if (lost !== undefined) {
      this.report("E204", lost.span, `"${spec.name}" takes pixels here: a percent is a share of the panel that an element is inside of, and this one is not inside a panel`);
      return undefined;
    }
    const out = this.numbers(spec, values);
    if (out === undefined) return undefined;
    // One scale is the scale of both axes.
    if (spec.name === "scale" && out.length === 1) out.push(out[0]!);
    if (origin !== undefined) {
      for (let i = 0; i < out.length; i++) out[i] = tidy(out[i]! + origin[i]!);
    }
    return out;
  }

  /**
   * Resolves one statement of a property that can change over time: its values,
   * its easings, and when each key falls. Notes it for the animation after it.
   * `byName` says that it is one that can go to where something is.
   */
  protected motion(p: PropStmt, spec: PropertySpec, block: Block, origin?: readonly number[], byName = false): Motion | undefined {
    const { panel } = block;
    /** The tracks behind those of the property, for the shares. All its statements in a panel write them: one in pixels ends the share of the one before it. */
    const shares = panel === undefined ? [] : (spec.shares ?? []);
    if (byName && spec.name === "pos" && this.meansPin(p)) return undefined;
    const name = spec.name === "pos" || spec.name === "look" ? this.firstName(p) : null;
    if (name !== null) return this.toNames(p, spec, name, block, origin, shares, byName);
    return this.animation(p, block, {
      tuple: (values) => this.tuple(spec, values, origin, shares.length),
      tracks: (parts) => [...spec.tracks!.slice(0, parts - shares.length), ...shares],
      isAngle: () => spec.slots[0] === "angle",
      smooth: () => true,
      ...(spec.pace !== undefined && { pace: spec.pace }),
      ...(panel !== undefined && shares.length > 0 && { extra: [panel.w, panel.h] }),
    });
  }

  /** Reports a `pos` in the words of a `pin`, as in "pos center". */
  private meansPin(p: PropStmt): boolean {
    const { start, steps, at } = p.chain;
    const first = this.deref(start[0]!);
    if (first?.kind !== "ident" || !Object.hasOwn(PIN_POINTS, first.name) || this.find(first, p) !== null) return false;
    const words = start.every((v) => v.kind === "ident" && Object.hasOwn(PIN_POINTS, v.name)) ? (start as IdentValue[]).map((v) => v.name).join(" ") : first.name;
    const { line, col, endLine, endCol } = p.nameSpan;
    this.report("E201", first.span, `there is no element called "${first.name}": where the ${words} of the frame is meant, or of the panel around, that is "pin ${words}"`,
      steps.length === 0 && at === undefined && words.split(" ").length === start.length ? { fix: { line, col, endLine, endCol, text: "pin" } } : undefined);
    return true;
  }

  /** The name in one of the places of a line, which stands for an element; null when it has none. */
  private nameIn(values: readonly Value[], p: PropStmt): IdentValue | null {
    const [first] = values;
    const v = first?.kind === "ident" ? this.deref(first) : undefined;
    // With one value behind it, it is sooner a number whose name is misspelt. The name of a number has no dot in it.
    return v?.kind === "ident" && (values.length !== 2 || v.name.includes(".") || this.find(v, p) !== null) ? v : null;
  }

  private firstName(p: PropStmt): IdentValue | null {
    let name = this.nameIn(p.chain.start, p);
    for (const step of p.chain.steps) if ("values" in step) name ??= this.nameIn(step.values, p);
    return name;
  }

  /**
   * A `pos` or a `look` that goes to where something is. What it names may be written after it, so its places stay as they
   * are written, and what is worked out here is when it is at each of them. All of them have three numbers.
   */
  private toNames(p: PropStmt, spec: PropertySpec, first: IdentValue, block: Block, origin: readonly number[] | undefined, shares: readonly string[], byName: boolean): Motion | undefined {
    if (!byName) {
      this.report("E204", first.span, `"${spec.name}" takes numbers here, which say how far it goes from where it stands: only the "${spec.name}" of a whole element goes to "${first.name}"`);
      return undefined;
    }
    const spots: Spot[] = [];
    const m = this.animation(p, block, {
      tuple: (values) => {
        const name = this.nameIn(values, p);
        const rest = name === null ? values : values.slice(1);
        if (name !== null && rest.length === 1) {
          this.report("E110", rest[0]!.span, `after the name of an element come two numbers or none, for how far from its middle: "${spec.name} ${name.name} +5px 0px"`);
          return undefined;
        }
        const at = rest.length === 0 ? [0, 0, ...shares.map(() => 0)] : this.tuple(spec, rest, name === null ? origin : undefined, shares.length);
        if (at === undefined) return undefined;
        const [x, y, z = null] = at.slice(0, at.length - shares.length);
        const [shareX = 0, shareY = 0] = at.slice(at.length - shares.length);
        spots.push({ name, at: [x!, y!, z], share: [shareX, shareY] });
        return [x!, y!, z ?? 0, ...at.slice(at.length - shares.length)];
      },
      tracks: () => [...spec.tracks!, ...shares],
      isAngle: () => false,
      smooth: () => true,
    });
    if (m === undefined) return undefined;
    // What holds stays at the place before it.
    let at = 0;
    const places = [spots[0]!, ...p.chain.steps.map((step) => spots["hold" in step ? at : ++at]!)];
    delete m.curve;
    return { ...m, places };
  }

  /** The same for whatever a reader can make points of. */
  protected animation<V extends Point>(p: PropStmt, block: Block, reader: Reader<V>): Motion<V> | undefined {
    const m = this.resolved(p, block, reader);
    const { steps, at, every, loop, times } = p.chain;
    if (steps.length === 0 && at === undefined) return m;
    const last = steps[steps.length - 1];
    const open = (every !== undefined || loop) && times === undefined ? 'a "times"' : last !== undefined && "values" in last && last.over === undefined && every === undefined && reader.pace === undefined ? 'an "over"' : undefined;
    noted(block, "animation", { t0: m?.t0 ?? 0, t1: m?.t1 ?? 0, line: p.span, sound: m !== undefined, open, before: undefined });
    return m;
  }

  private resolved<V extends Point>(p: PropStmt, block: Block, reader: Reader<V>): Motion<V> | undefined {
    const { chain } = p;
    // That there is no more room has been said, once.
    if (this.allKeys > MAX_ALL_KEYS && (chain.smooth || chain.every !== undefined || chain.loop)) return undefined;
    const start = reader.tuple(chain.start);
    if (start === undefined) return undefined;
    if (chain.smooth && !reader.smooth(start.length)) {
      this.report("E212", p.nameSpan, 'a "smooth" move is a line through places or numbers, and a colour has neither');
      return undefined;
    }
    // Most lines are one still value.
    if (chain.steps.length === 0) {
      const t = chain.at === undefined ? block.t0 : this.begins(chain.at, `"${p.name}"`, p.span, block);
      if (t === undefined) return undefined;
      const f = tidy(t);
      return { stmt: p, name: p.name, tracks: reader.tracks(start.length), keys: [{ f, v: start, ease: undefined, again: undefined }], t0: f, t1: f, step: chain.at !== undefined };
    }
    const tuples = [start];
    for (const step of chain.steps) {
      const t = "hold" in step ? tuples[tuples.length - 1] : reader.tuple(step.values);
      if (t === undefined) return undefined;
      tuples.push(t);
    }
    const parts = start.length;
    const extra = reader.extra ?? [];
    const odd = tuples.findIndex((t) => t.length !== parts);
    if (odd > 0) {
      this.report("E110", chain.steps[odd - 1]!.span, `"${p.name}" starts with ${parts - extra.length} values, so every step needs ${parts - extra.length} too`);
      return undefined;
    }
    const eases: EaseSpec[] = [];
    for (const step of chain.steps) {
      const ease = "hold" in step ? hold() : this.ease(step.ease === undefined && reader.pace !== undefined ? { ...step, ease: reader.pace.ease } : step);
      if (ease === undefined) return undefined;
      eases.push(ease);
    }

    let t0 = block.t0;
    if (chain.at !== undefined) {
      const at = this.begins(chain.at, `"${p.name}"`, p.span, block);
      if (at === undefined) return undefined;
      t0 = at;
    }
    const period = chain.every && this.period(chain.every, "what starts again does so after more than zero");
    if (chain.every !== undefined && period === undefined) return undefined;
    // All the steps of a smooth move are one.
    const from = chain.smooth ? chain.steps.length - 1 : 0;
    const lengths: number[] = [];
    let length = 0;
    for (let i = from; i < chain.steps.length; i++) {
      const d = this.stepLength(chain, i, t0 + length, block, period === undefined ? undefined : period - length, reader.pace);
      if (d === undefined) return undefined;
      lengths.push(d);
      length += d;
    }

    // Only what has numbers throughout is smooth: the reader has said so.
    const curve = chain.smooth ? lineThrough(tuples as number[][], extra) : undefined;
    const stops = curve === undefined ? tuples : ([start.map(() => 0), start.map(() => 1)] as V[][]);
    const runs = this.runs(p, t0, length, period, block);
    if (runs === undefined) return undefined;
    if ((runs.count > 1 || curve !== undefined) && !this.room(p.span, runs.count * stops.length, parts, (curve?.at.length ?? 0) * parts)) return undefined;
    const keys: Motion<V>["keys"] = [];
    const again = runs.count > 1 && isSeamless(start, tuples[tuples.length - 1]!, (i) => (reader.isAngle(i) ? 360 : reader.period?.(i))) ? "on" : "cut";
    for (let run = 0; run < runs.count; run++) {
      let t = t0 + run * runs.period;
      keys.push({ f: tidy(t), v: stops[0]!, ease: undefined, again: run === 0 ? undefined : again });
      for (let i = 0; i < lengths.length; i++) keys.push({ f: tidy((t += lengths[i]!)), v: stops[i + 1]!, ease: eases[from + i]!, again: undefined });
    }
    const m: Motion<V> = { stmt: p, name: p.name, tracks: reader.tracks(parts), keys, t0: keys[0]!.f, t1: tidy(runs.end), step: false };
    if (curve !== undefined) m.curve = curve;
    return m;
  }

  /** When an animation starts that has an `at`, or another `kind` of change. `line` is its own, which `<` and `>` count from. */
  protected begins(at: Exclude<Chain["at"], undefined>, what: string, line: Span, block: Block, kind: Kind = "animation"): number | undefined {
    const near = nearOf(block, kind, line);
    const t = this.time(at, block, '"at"', near);
    if (t === undefined) return undefined;
    if (block.sound && t <= block.t0 - SLACK) {
      this.report("E304", at.span, `${what} cannot start before ${this.where(block)} does`);
      return undefined;
    }
    if (this.waitsForEver(at, t, block, near) || this.startsTooLate(what, t, block, at.span)) return undefined;
    return block.sound ? Math.max(t, block.t0) : t;
  }

  /** The duration after `every`. */
  protected period(every: Scalar, zero: string): number | undefined {
    const d = this.duration(every, '"every"');
    if (d === undefined || d > 0) return d;
    this.report("E303", every.span, zero);
    return undefined;
  }

  /** How long one step of a chain takes that starts at `t`. `left` is what a chain with an `every` has left of that, and `pace` how long a step is when it does not say so, as long as there is time. */
  private stepLength(chain: Chain, i: number, t: number, block: Block, left: number | undefined, pace: PropertySpec["pace"]): number | undefined {
    const step = chain.steps[i]!;
    const given = "hold" in step ? step.hold : step.over;
    if (given !== undefined) {
      const d = this.duration(given, "hold" in step ? '"hold"' : '"over"');
      if (d === undefined || d > 0) return d;
      this.report("E303", given.span, "hold" in step ? "a hold is longer than zero" : "a step takes longer than zero");
      return undefined;
    }
    if (pace !== undefined && (i < chain.steps.length - 1 || chain.loop)) return pace.seconds * this.fps;
    if (i < chain.steps.length - 1) {
      this.report("E303", step.span, 'this step needs "over": without it, it takes all the time that is left and the next step has none');
      return undefined;
    }
    if (chain.loop) {
      this.report("E303", step.span, 'this step needs "over": what loops starts again when it is over, and without "over" it never is');
      return undefined;
    }
    // The time left in the block. In a block that is not sound that is not known, and one frame stands in.
    const length = left ?? (block.sound ? block.t1 - t : 1);
    if (length > EPS) return pace === undefined ? length : Math.min(pace.seconds * this.fps, length);
    this.report("E303", step.span, left === undefined
      ? `no time is left in ${this.where(block)} for this step: give it "over", or start it earlier`
      : 'no time is left for this step before it all starts again: give it "over", or start again later');
    return undefined;
  }

  /** How often a chain of this length runs from `t0` on, how long it is from one start to the next, and when all of it is over. */
  private runs({ chain, span }: PropStmt, t0: number, length: number, every: number | undefined, block: Block): { count: number; period: number; end: number } | undefined {
    if (every === undefined && !chain.loop) return { count: 1, period: 0, end: t0 + length };
    const period = every ?? length;
    if (length >= period + SLACK) {
      const frames = (n: number): string => `${tidy(n)}`;
      this.report("E303", chain.every!.span, `this takes ${frames(length)} frames and starts again after ${frames(period)}: give it less time, or let it start again later`);
      return undefined;
    }
    const times = chain.times === undefined ? Infinity : this.times(chain.times);
    if (times === undefined) return undefined;
    // Those that would start when the block is over are not there. In a block that is not sound one stands for all.
    const fit = block.sound ? Math.max(1, Math.ceil((block.t1 - t0 - EPS) / period)) : 1;
    const count = Math.min(times, fit);
    if (count * chain.steps.length > MAX_KEYS) {
      this.report("E209", chain.every?.span ?? span, `this runs ${count} times, which is more than ${MAX_KEYS} keys: let it start again less often, or say how often with "times"`);
      return undefined;
    }
    // Without a "times" it is the block that ends it, also in the middle of a run.
    return { count, period, end: times < Infinity ? t0 + (times - 1) * period + length : block.sound ? block.t1 : t0 + length };
  }

  /** The number after `times`. */
  protected times(value: Scalar): number | undefined {
    const n = this.number(value, "number", '"times"');
    if (n === undefined || (Number.isInteger(n) && n >= 1)) return n;
    this.report("E209", value.span, '"times" is a whole number, 1 or more');
    return undefined;
  }

  /** Whether there is room for this many keys, each on so many tracks, and the points of a curve. Said once when there is not. */
  protected room(at: Span, keys: number, tracks: number, points = 0): boolean {
    const before = this.allKeys;
    this.allKeys += keys * tracks + points;
    if (this.allKeys <= MAX_ALL_KEYS) return true;
    if (before <= MAX_ALL_KEYS) this.report("E209", at, `the piece has more than ${MAX_ALL_KEYS} keys: what starts again and again, is smooth or goes along with something that moves adds up in many copies, so do it less often or in fewer of them`);
    return false;
  }

  /**
   * What a `wiggle` or a `sway` adds, for each track that it moves. `place` is
   * where the statement is, which its way through the noise belongs to when it
   * has no seed of its own.
   */
  protected moveProp(s: MovePropStmt, home: PropertyPlace, block: Block, place: string): Added | undefined {
    this.findings.at(s.span, s.copy);
    const added = this.addition(s, home, block, place);
    if (s.id !== undefined) this.statement(fullId(s.copy, s.id), s, added?.[0]?.[1].from ?? block.start, block.end, home);
    return added;
  }

  protected addition(s: MovePropStmt, home: PropertyPlace, block: Block, place: string): Added | undefined {
    const spec = this.property(s, home);
    if (spec === undefined) return undefined;
    if (spec.tracks === null) {
      this.report("E212", s.nameSpan, `"${s.move}" adds to numbers that can change over time, and "${s.name}" has ${spec.painted ? "a colour in it" : "none"}`);
      return undefined;
    }
    if (spec.name === "pin") {
      this.report("E212", s.nameSpan, `a "${s.move}" of something that is pinned goes on its "pos", which is an offset from there: ${s.move} pos 5px 5px every 2s`);
      return undefined;
    }
    if (isEffect(spec.name)) {
      this.report("E212", s.nameSpan, `"${s.move}" adds to a place, a size or another number of what is drawn, and "${s.name}" is an effect: give it steps, with "->"`);
      return undefined;
    }
    // The range of a property is one for its value, and this is no value of it.
    const { range: _, ...free } = spec;
    const shares = block.panel === undefined ? [] : (spec.shares ?? []);
    // Of `dof` it is the radius that moves, and not what the camera is focused on.
    const amounts = spec.name === "dof" ? this.numbers({ ...free, usage: "R", slots: free.slots.slice(0, 1) }, s.amounts)
      : shares.length > 0 ? this.withShares(free, shares.length, s.amounts)
      : this.numbers(free, s.amounts);
    if (amounts === undefined) return undefined;
    const period = this.period(s.every, "one turn takes longer than zero");
    if (period === undefined) return undefined;
    const own = s.seed && this.number(s.seed, "number", "a seed");
    if (s.seed !== undefined && own === undefined) return undefined;
    const from = s.at === undefined ? block.t0 : this.begins(s.at, `this "${s.move}"`, s.span, block);
    if (from === undefined) return undefined;
    // One amount of scale is that of both axes, and both go the same way.
    const together = spec.name === "scale" && amounts.length === 1;
    const seedOf = (track: string): number => {
      if (s.move === "sway") return 0;
      return Math.floor(2 ** 31 * new Random(this.seed, `${own === undefined ? place : `=${own}`} ${together ? s.name : track}`).next());
    };
    const written = amounts.length - shares.length;
    const moved = spec.tracks.map((track, i) => ({ track, amount: together ? amounts[0]! : i < written ? amounts[i]! : 0, seed: seedOf(track) }));
    // A share goes the way that pixels would.
    shares.forEach((track, i) => moved.push({ ...moved[i]!, track, amount: amounts[written + i]! }));
    return moved.flatMap(({ track, amount, seed }): Added => (amount === 0 ? [] : [[track, { kind: s.move, amount, period: tidy(period), from: tidy(from), seed }]]));
  }

  /**
   * Whether a property that is fixed for the whole element is written as one: with one value, and once under its
   * header. `fixed` is where the first of each name is.
   */
  protected isFixed(p: PropStmt, fixed: Map<string, PropStmt>): boolean {
    if (p.chain.steps.length > 0 || p.chain.at !== undefined) {
      this.report("E212", p.nameSpan, `"${p.name}" is fixed for the whole element: it cannot change over time`);
      return false;
    }
    const first = fixed.get(p.name);
    if (first !== undefined) {
      this.report("E305", p.span, `"${p.name}" is already set on ${lineOf(first.span, p.span)}`);
      return false;
    }
    fixed.set(p.name, p);
    return true;
  }

  /**
   * The statements on one property of one block, in time order, with any that
   * overlap an earlier one reported and left out. Two may meet end to start;
   * two may not cover the same time, or start at the same time.
   */
  protected inOrder<V extends Point>(motions: readonly Motion<V>[]): Motion<V>[] {
    const sorted = [...motions].sort((a, b) => a.t0 - b.t0 || a.stmt.span.line - b.stmt.span.line);
    const kept: Motion<V>[] = [];
    for (const m of sorted) {
      const prev = kept[kept.length - 1];
      if (prev !== undefined && (m.t0 < prev.t1 - EPS || m.t0 <= prev.t0 + EPS)) {
        // Blame the one written second, whichever starts first.
        const [first, second] = prev.stmt.span.line <= m.stmt.span.line ? [prev, m] : [m, prev];
        this.report("E305", second.stmt.span, `"${m.name}" is already set for this time, on ${lineOf(first.stmt.span, second.stmt.span)}: two statements on one property cannot overlap`);
        continue;
      }
      kept.push(m);
    }
    return kept;
  }

  /**
   * The tracks that the statements of a block make, given in `rows`: those on
   * one property each. On each track the first statement's start value holds from before its first
   * key, as `evalTrack` has it; every later statement holds the value before it
   * until its own start (see `write`). A step (a still value with `at`) that
   * opens a track starts from the value at rest, and so does a track that the
   * first statement leaves out: the Z that only a later `pos` has must not show
   * before that one starts.
   */
  protected keysOf<V extends Point>(rows: readonly (readonly Motion<V>[])[], block: Block, atRest: (track: string) => V): Map<string, PointTrack<V>> {
    const built = new Map<string, PointTrack<V>>();
    for (const row of rows) this.writeRow(built, row.length === 1 ? row : this.inOrder(row), block, atRest);
    // Nothing comes before a track's first key, so there is nothing for it to hold.
    for (const { keys } of built.values()) if (keys[0]!.ease !== undefined) delete keys[0]!.ease;
    return built;
  }

  private writeRow<V extends Point>(built: Map<string, PointTrack<V>>, row: readonly Motion<V>[], block: Block, atRest: (track: string) => V): void {
    row.forEach((one, nth) => {
      let m = one;
      if (m.curve !== undefined && row.length > 1) {
        const pieces = m.keys.reduce((sum, k, i) => sum + (i === 0 || k.again ? 1 : piecesOf(k.f - m.keys[i - 1]!.f)), 0);
        if (!this.room(m.stmt.span, pieces, m.tracks.length)) return;
        m = straightened(m as Motion) as Motion<V>;
      }
      m.tracks.forEach((name, i) => {
        let track = built.get(name);
        if (track === undefined) built.set(name, (track = { keys: [] }));
        if (m.curve !== undefined) track.curve = { at: [...m.curve.at], v: m.curve.points.map((point) => point[i]!) };
        if (track.keys.length === 0 && (m.step || nth > 0) && round(m.t0) > block.start) track.keys.push({ f: block.start, v: atRest(name) });
        write(track.keys, m, i);
      });
    });
  }

  /**
   * The tracks of `names` that the statements of a block make, in that order.
   *
   * What is `added` goes on top. Where no statement says anything of a track,
   * it is added to `under`: the value at rest, unless the caller has more.
   */
  protected tracksOf(
    motions: readonly Motion[], names: readonly string[], block: Block, atRest: (track: string) => number, added: readonly Added[] = [],
    under = (track: string): Track => ({ keys: [{ f: block.start, v: atRest(track) }] }),
  ): Tracks {
    /** The statements on each property. */
    const rows: Motion[][] = [];
    for (const m of motions) {
      if (!names.includes(m.tracks[0]!)) continue;
      const row = rows.find(([first]) => first!.name === m.name);
      if (row === undefined) rows.push([m]);
      else row.push(m);
    }
    const built = this.keysOf(rows, block, atRest);
    const along = new Set(rows.filter((row) => row.some((m) => m.along)).flatMap((row) => row.flatMap((m) => m.tracks)));
    const tracks: Tracks = {};
    for (const name of names) {
      const own = built.get(name);
      // A share that is nothing all along says nothing.
      if (own !== undefined && !(SHARE_TRACKS.has(name) && isNothing(own))) tracks[name] = along.has(name) ? lean(own) : own;
      if (added.length === 0) continue;
      const more = added.flatMap((one) => one.filter(([track]) => track === name).map(([, move]) => move));
      if (more.length === 0) continue;
      const track = (tracks[name] ??= under(name));
      track.moves = [...(track.moves ?? []), ...more];
    }
    return tracks;
  }
}
