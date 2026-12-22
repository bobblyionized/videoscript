/**
 * The effects, as a table: what each one takes, how far it reaches past what
 * it is on, and when it does nothing.
 *
 * An effect is written like any other property (properties.ts makes one of
 * each entry), so the compiler, the formatter and the frame recipe all read
 * what they know about it here. How it looks is the engine's: see `runEffects`.
 */
import type { EffectKind, RGBA } from "../timeline/ir.js";
import type { NumberKind } from "./units.js";

/** One value of an effect, as it is written. All that are numbers become its `values`, in this order, and the colours its `colors`. */
export interface EffectSlot {
  kind: NumberKind | "color";
  /** For messages: "the blur of a shadow". */
  what: string;
  /** What a number is where it is not written. A slot that has one, or that is a colour with `free`, may be left out. */
  rest?: number;
  free?: true;
  /** The lowest and the highest it may be, after conversion, and that in words. */
  range?: readonly [number, number];
  rangeText?: string;
}

/** How far something reaches past a box: to each side, in the layer's own pixels. */
export interface Sides {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface EffectSpec {
  /** The values as the language reference writes them. */
  usage: string;
  /** Values with which it can be written, and does nothing: what one that comes or goes begins or ends with. */
  nothing: string;
  slots: readonly EffectSlot[];
  /** How far it may put something past what it is on: the same to all sides, or for each of them. */
  reach(values: readonly number[]): number | Sides;
  /** True when it would leave everything as it is. */
  idle(values: readonly number[], colors: readonly RGBA[]): boolean;
}

const NOT_NEGATIVE = [0, Infinity] as const;
/** A shadow's blur is two deviations of a Gaussian, as in a browser, and three of them are all that can be seen. */
const DEVIATIONS = 1.5;

export const EFFECTS: Record<EffectKind, EffectSpec> = {
  shadow: {
    usage: "COLOR BLUR X Y",
    nothing: "alpha(black, 0%) 0px 0px 0px",
    slots: [
      { kind: "color", what: "the colour of a shadow" },
      { kind: "length", what: "the blur of a shadow", range: NOT_NEGATIVE, rangeText: "cannot be negative" },
      { kind: "length", what: "the X of a shadow" },
      { kind: "length", what: "the Y of a shadow" },
    ],
    reach: ([blur = 0, x = 0, y = 0]) => {
      const soft = DEVIATIONS * blur;
      return { left: Math.max(0, soft - x), top: Math.max(0, soft - y), right: Math.max(0, soft + x), bottom: Math.max(0, soft + y) };
    },
    idle: (_, [color]) => color === undefined || !(color[3] > 0),
  },
  glow: {
    usage: "R [STRENGTH] [COLOR]",
    nothing: "0px",
    slots: [
      { kind: "length", what: "the radius of a glow", range: [0, 500], rangeText: "is between 0px and 500px" },
      { kind: "percent", what: "the strength of a glow", rest: 1, range: [0, 10], rangeText: "is between 0% and 1000%" },
      { kind: "color", what: "the colour of a glow", free: true },
    ],
    reach: ([radius = 0]) => DEVIATIONS * radius,
    idle: ([radius = 0, strength = 0], [color]) => !(radius > 0 && strength > 0) || (color !== undefined && !(color[3] > 0)),
  },
};

export const EFFECT_KINDS = Object.keys(EFFECTS) as EffectKind[];
export const isEffect = (name: string): name is EffectKind => Object.hasOwn(EFFECTS, name);

/** The slots of an effect that are numbers, in the order of its `values`. */
export const numbersOf = (kind: EffectKind): EffectSlot[] => EFFECTS[kind].slots.filter((slot) => slot.kind !== "color");
/** The names its numbers have as tracks while they are compiled. In the timeline they are the effect's own. */
export const effectTracks = (kind: EffectKind): string[] => numbersOf(kind).map((_, i) => `${kind}.${i}`);

/** A reach as its four sides: left, top, right and bottom. */
export function sidesOf(reach: number | Sides): [number, number, number, number] {
  return typeof reach === "number" ? [reach, reach, reach, reach] : [reach.left, reach.top, reach.right, reach.bottom];
}

/** How far the effects of a layer reach past it, one after the other: left, top, right and bottom. */
export function reachOfEffects(effects: readonly { kind: EffectKind; values: readonly number[] }[]): [number, number, number, number] {
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (const { kind, values } of effects) sidesOf(EFFECTS[kind].reach(values)).forEach((side, i) => (out[i]! += side));
  return out;
}
