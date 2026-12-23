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

/**
 * One value of an effect, as it is written. All that are numbers become its `values`, in this order, and the colours its
 * `colors`. A `map` is a row of colours with a place for each, `red, blue 40%, black`: as many values as colours.
 */
export interface EffectSlot {
  kind: NumberKind | "color" | "map";
  /** For messages: "the blur of a shadow". */
  what: string;
  /** What a number is where it is not written. A slot that has one, or that is a colour with `free`, may be left out. */
  rest?: number;
  free?: true;
  /** What a colour is where none is written, for an effect that always has as many. */
  usual?: RGBA;
  /** The lowest and the highest it may be, after conversion, and that in words. */
  range?: readonly [number, number];
  rangeText?: string;
  /** A whole number, also on the way from one to another. */
  whole?: true;
  /** One that lies in the range and makes no sense. */
  never?: number;
}

/** How far something reaches past a box, or from a point: to each side, in the layer's own pixels. */
export interface Sides {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface EffectSpec {
  /** The values as the language reference writes them. */
  usage: string;
  /** Values with which it can be written, and does nothing: what one that comes or goes begins or ends with. Null when there are none. */
  nothing: string | null;
  slots: readonly EffectSlot[];
  /**
   * How far it may put something past what it is on: the same to all sides, or for each of them. `extent` is how far
   * that goes from the middle of the layer.
   */
  reach(values: readonly number[], extent: Sides): number | Sides;
  /**
   * Which part of what it is on it needs to draw a part, both as they go from the middle of the layer; for one that takes
   * what it puts down from farther away than it reaches. The others need as much more to one side as they reach to the other.
   */
  needs?(values: readonly number[], part: Sides): Sides;
  /**
   * It goes by where the thing ends, which the picture that it works on does not tell: that of a group is as large as the
   * frame. When it is drawn it has two values more than are written: how far below the middle of the thing its lower edge
   * is, and how high the thing is.
   */
  onFoot?: true;
  /** True when it would leave everything as it is. */
  idle(values: readonly number[], colors: readonly RGBA[]): boolean;
  /** There is chance in it, so it has a seed. */
  random?: true;
  /** After how many frames chance is asked again when no `every` is written; without this, never. */
  every?: number;
  /**
   * It moves what is there, or breaks it up: into dots, rows, grains, or flat areas with an edge between them. It is
   * drawn once, at the frame, and the layer moves with it as a whole. If the motion in a group were blurred before it, its
   * dots would stand still from the moment that something in the group began to move, and a blurred edge would become a
   * sharp one.
   */
  once?: true;
  /** Nothing is left after it of the colours there were: all is in its own then, or in black and white when it has none. */
  recolours?: true;
  /**
   * What the storyboard has of it, when that is not all: `nothing` of what a pencil has no line for, since it would draw a
   * streak or a fringe as more edges and grain as dirt, or the same `shade` whatever its numbers are.
   */
  onBoard?: "nothing" | "shade";
  /** Why it is not written in a scene; for one that can be, nothing. */
  notInScene?: string;
}

const NOT_NEGATIVE = [0, Infinity] as const;
const SHARE = { range: [0, 1], rangeText: "is between 0% and 100%" } as const;
const LENGTH = { range: NOT_NEGATIVE, rangeText: "cannot be negative" } as const;
/** A shadow's blur is two deviations of a Gaussian, as in a browser, and three of them are all that can be seen. */
const DEVIATIONS = 1.5;
const NO_EDGE = "a scene fills the frame and has no edge";
/** How far below the middle of a thing the mirror lies that its image is in: half way between the two. */
const mirrorOf = ([gap = 0, , , bottom = 0]: readonly number[]): number => bottom + gap / 2;
const BLACK: RGBA = [0, 0, 0, 1];
const WHITE: RGBA = [1, 1, 1, 1];
/** To every side by the same, but no farther than there is something. */
const apart = (x: number, y: number): Sides => ({ left: Math.abs(x), top: Math.abs(y), right: Math.abs(x), bottom: Math.abs(y) });
const invisible = ([color]: readonly RGBA[]): boolean => color !== undefined && !(color[3] > 0);

export const EFFECTS: Record<EffectKind, EffectSpec> = {
  shadow: {
    usage: "COLOR BLUR X Y",
    nothing: "alpha(black, 0%) 0px 0px 0px",
    slots: [
      { kind: "color", what: "the colour of a shadow" },
      { kind: "length", what: "the blur of a shadow", ...LENGTH },
      { kind: "length", what: "the X of a shadow" },
      { kind: "length", what: "the Y of a shadow" },
    ],
    reach: ([blur = 0, x = 0, y = 0]) => {
      const soft = DEVIATIONS * blur;
      return { left: Math.max(0, soft - x), top: Math.max(0, soft - y), right: Math.max(0, soft + x), bottom: Math.max(0, soft + y) };
    },
    idle: (_, colors) => colors.length === 0 || invisible(colors),
    notInScene: NO_EDGE,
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
    idle: ([radius = 0, strength = 0], colors) => !(radius > 0 && strength > 0) || invisible(colors),
  },
  gradientmap: {
    usage: "C1 [AT], C2 [AT], …",
    nothing: null,
    slots: [{ kind: "map", what: "a colour of a gradientmap", range: [0, 1] }],
    reach: () => 0,
    idle: (_, colors) => colors.length === 0,
    recolours: true,
  },
  duotone: {
    usage: "DARK LIGHT",
    nothing: null,
    slots: [{ kind: "color", what: "the dark colour of a duotone" }, { kind: "color", what: "the light colour of a duotone" }],
    reach: () => 0,
    idle: () => false,
    recolours: true,
  },
  threshold: {
    usage: "AT [BELOW ABOVE]",
    nothing: null,
    slots: [
      { kind: "percent", what: "the level of a threshold", ...SHARE },
      { kind: "color", what: "the colour below a threshold", free: true, usual: BLACK },
      { kind: "color", what: "the colour above a threshold", free: true, usual: WHITE },
    ],
    reach: () => 0,
    idle: () => false,
    once: true,
    recolours: true,
  },
  posterize: {
    usage: "STEPS",
    nothing: "0",
    slots: [{ kind: "number", what: "the steps of a posterize", range: [0, 64], rangeText: "are a whole number from 2 to 64, or 0 for none", whole: true, never: 1 }],
    reach: () => 0,
    idle: ([steps = 0]) => steps < 2,
    once: true,
  },
  invert: {
    usage: "SHARE",
    nothing: "0%",
    slots: [{ kind: "percent", what: "the share of an invert", ...SHARE }],
    reach: () => 0,
    idle: ([share = 0]) => !(share > 0),
  },
  tint: {
    usage: "COLOR SHARE",
    nothing: "black 0%",
    slots: [{ kind: "color", what: "the colour of a tint" }, { kind: "percent", what: "the share of a tint", ...SHARE }],
    reach: () => 0,
    idle: ([share = 0], colors) => !(share > 0) || invisible(colors),
  },
  halftone: {
    usage: "PITCH [ANGLE]",
    nothing: "0px",
    slots: [
      { kind: "length", what: "the pitch of a halftone", ...LENGTH },
      { kind: "angle", what: "the angle of a halftone", rest: 45 },
    ],
    reach: () => 0,
    idle: ([pitch = 0]) => pitch < 1,
    once: true,
    recolours: true,
    onBoard: "shade",
  },
  pixelate: {
    usage: "SIZE",
    nothing: "0px",
    slots: [{ kind: "length", what: "the size of the cells of a pixelate", ...LENGTH }],
    reach: ([size = 0]) => size,
    idle: ([size = 0]) => size < 1,
    once: true,
  },
  scramble: {
    usage: "ROWS SHIFT [every D] [seed N]",
    nothing: "1 0px",
    slots: [
      { kind: "number", what: "the rows of a scramble", range: [1, 500], rangeText: "are a whole number from 1 to 500", whole: true },
      { kind: "length", what: "the shift of a scramble", ...LENGTH },
    ],
    reach: ([, shift = 0]) => apart(shift, 0),
    idle: ([, shift = 0]) => !(shift > 0),
    onFoot: true,
    random: true,
    every: 2,
    once: true,
  },
  rgbsplit: {
    usage: "X [Y]",
    nothing: "0px",
    slots: [{ kind: "length", what: "the X of an rgbsplit" }, { kind: "length", what: "the Y of an rgbsplit", rest: 0 }],
    reach: ([x = 0, y = 0]) => apart(x, y),
    idle: ([x = 0, y = 0]) => x === 0 && y === 0,
    onBoard: "nothing",
  },
  zoomblur: {
    usage: "SHARE",
    nothing: "0%",
    slots: [{ kind: "percent", what: "the length of a zoomblur", range: [0, 0.9], rangeText: "is between 0% and 90%" }],
    // What lies `d` from the middle is drawn out to `d / (1 - share)`.
    reach: ([share = 0], { left, top, right, bottom }) => {
      const farther = share / (1 - share);
      const by = (d: number): number => Math.max(0, d) * farther;
      return { left: by(left), top: by(top), right: by(right), bottom: by(bottom) };
    },
    idle: ([share = 0]) => !(share > 0),
    onBoard: "nothing",
  },
  displace: {
    usage: "AMOUNT SIZE [every D]",
    nothing: "0px 40px",
    slots: [
      { kind: "length", what: "the amount of a displace", ...LENGTH },
      { kind: "length", what: "the size of the waves of a displace", range: [1, Infinity], rangeText: "is 1px or more" },
    ],
    reach: ([amount = 0]) => amount,
    idle: ([amount = 0]) => !(amount > 0),
    random: true,
    once: true,
  },
  grit: {
    usage: "SHARE [SIZE]",
    nothing: "0%",
    slots: [
      { kind: "percent", what: "the share of a grit", ...SHARE },
      // As fine as can be seen, where none is said: that goes by how large the layer is shown, so it is no length that could be written.
      { kind: "length", what: "the size of the grains of a grit", rest: 0, ...LENGTH },
    ],
    reach: () => 0,
    idle: ([share = 0]) => !(share > 0),
    random: true,
    once: true,
    onBoard: "nothing",
    notInScene: NO_EDGE,
  },
  reflect: {
    usage: "GAP [OPACITY] [LENGTH]",
    nothing: "0px 0%",
    slots: [
      { kind: "length", what: "the gap of a reflect", ...LENGTH },
      { kind: "percent", what: "the opacity of a reflect", rest: 0.25, ...SHARE },
      { kind: "percent", what: "the length of a reflect", rest: 0.6, ...SHARE },
    ],
    // As far as the image has not faded out, and no farther than there is something above to be mirrored.
    reach: (values, { top, bottom: low }) => {
      const [gap = 0, , length = 0, bottom = 0, height = 0] = values;
      return { left: 0, top: 0, right: 0, bottom: Math.max(0, Math.min(bottom + gap + length * height, 2 * mirrorOf(values) + top) - low) };
    },
    needs: (values, part) => {
      const line = mirrorOf(values);
      return part.bottom > line ? { ...part, top: Math.max(part.top, part.bottom - 2 * line) } : part;
    },
    idle: ([, opacity = 0, length = 0, , height = 0]) => !(opacity > 0 && length > 0 && height > 0),
    onFoot: true,
    notInScene: "a scene fills the frame and has nothing below it",
  },
};

export const EFFECT_KINDS = Object.keys(EFFECTS) as EffectKind[];
export const isEffect = (name: string): name is EffectKind => Object.hasOwn(EFFECTS, name);

/** The slots of an effect that are numbers, in the order of its `values`. */
const numbersOf = (kind: EffectKind): EffectSlot[] => EFFECTS[kind].slots.filter((slot) => slot.kind !== "color" && slot.kind !== "map");
/** What one of its `values` is. All those of a map are places. */
export const slotOf = (kind: EffectKind, i: number): EffectSlot | undefined => {
  const { slots } = EFFECTS[kind];
  return slots[0]?.kind === "map" ? slots[0] : numbersOf(kind)[i];
};
/** How many of the `parts` that one value of it has are numbers. The rest are its colours. */
export const numbersIn = (kind: EffectKind, parts: number): number => (EFFECTS[kind].slots[0]?.kind === "map" ? parts / 2 : numbersOf(kind).length);
/** The names its numbers have as tracks while they are compiled. In the timeline they are the effect's own. */
export const effectTracks = (kind: EffectKind, numbers = numbersOf(kind).length): string[] => Array.from({ length: numbers }, (_, i) => `${kind}.${i}`);

/** A reach as its four sides: left, top, right and bottom. */
export function sidesOf(reach: number | Sides): [number, number, number, number] {
  return typeof reach === "number" ? [reach, reach, reach, reach] : [reach.left, reach.top, reach.right, reach.bottom];
}

/** What an effect needs of the picture that it is on to draw a part of the next one, both as they go from the middle of the layer. `extent` is how far there is something. */
export function neededBy({ kind, values }: { kind: EffectKind; values: readonly number[] }, part: Sides, extent: Sides): Sides {
  const { needs, reach } = EFFECTS[kind];
  if (needs !== undefined) return needs(values, part);
  const [left, top, right, bottom] = sidesOf(reach(values, extent));
  return { left: part.left + right, top: part.top + bottom, right: part.right + left, bottom: part.bottom + top };
}

/** How far something that is as large as a box goes from the middle of that. */
export const halfOf = (width: number, height: number): Sides => ({ left: width / 2, top: height / 2, right: width / 2, bottom: height / 2 });

/**
 * How far the effects of a layer reach past it, one after the other: left, top, right and bottom. `extent` is how far
 * what is there before them goes from the middle of the layer.
 */
export function reachOfEffects(effects: readonly { kind: EffectKind; values: readonly number[] }[], extent: Sides): [number, number, number, number] {
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (const { kind, values } of effects) {
    const { left, top, right, bottom } = extent;
    sidesOf(EFFECTS[kind].reach(values, { left: left + out[0], top: top + out[1], right: right + out[2], bottom: bottom + out[3] })).forEach((side, i) => (out[i]! += side));
  }
  return out;
}
