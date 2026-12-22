/**
 * Patterns as the engine draws them: what fills a layer in place of a colour.
 *
 * The rasterizer has drawn how much of each texel the fill of the layer covers,
 * and how much its line. Here both get their colours, in one pass, or in two
 * for a noise that is coarse enough to be worked out at half the size.
 */
import { PATTERNS, type Box, type Paint, type RGBA } from "@videoscript/lang";
import type { Lent, Numbers, Passes, Stage } from "./passes.js";
import { PATTERN_FRAG } from "./shaders/patterns.frag.js";
import type { Sheet } from "./treatments.js";

/** Its values have the names that the language has for them: angles are in degrees, shares from 0 to 1, lengths in the layer's pixels. */
export type PatternPaint = Extract<Paint<RGBA>, { colors: unknown }>;

/** A pattern that fills a layer. */
export interface Filling {
  paint: PatternPaint;
  /** What it is laid over, in the layer's pixels from the corner of its box. */
  over: Box;
  /** The colour of the layer's line, if it has one. */
  stroke: RGBA | null;
  /** Whether the pattern lies over that, as the fill of letters does. */
  strokeUnder: boolean;
}

export interface PatternUniforms {
  kind: number;
  /** Both colours, premultiplied. */
  colors: number[];
  values: number[];
  from: [number, number];
  pixel: number;
  seed: number;
}

/** The numbers each kind is sent, in the order the program reads them. The number of a kind is its place in this list. */
const SENT: readonly (readonly [PatternPaint["kind"], readonly string[]])[] = [
  ["rings", ["gap", "width", "phase"]],
  ["burst", ["rays", "turn"]],
  ["dots", ["gap", "size", "angle", "fade"]],
  ["stripes", ["gap", "width", "angle", "phase"]],
  ["grid", ["gap", "width"]],
  ["checker", ["size"]],
  ["paper", ["amount"]],
  ["noise", ["size", "phase"]],
];
const COUNT = 5;

/** What a value becomes on its way: what goes round in a circle is sent as its part of the circle, for the program has only seven digits. */
const AS_SENT: Readonly<Record<string, (value: number) => number>> = {
  phase: (v) => v - Math.floor(v),
  turn: (v) => ((v % 360) * Math.PI) / 180,
  angle: (v) => ((v % 360) * Math.PI) / 180,
};

const premultiplied = ([r, g, b, a]: RGBA): number[] => [r * a, g * a, b * a, a];

/**
 * What the pattern program is told.
 *
 * @param box what the paint is laid over, in the layer's pixels
 * @param target where in the layer the target's first pixel begins, and how many of the layer's pixels one of the target's is wide
 */
export function patternUniforms(paint: PatternPaint, box: Box, target: { x: number; y: number; pixel: number }): PatternUniforms {
  const kind = SENT.findIndex(([name]) => name === paint.kind);
  const v = paint.values;
  const values = new Array<number>(COUNT).fill(0);
  SENT[kind]![1].forEach((name, i) => (values[i] = (AS_SENT[name] ?? ((x: number) => x))(v[name]!)));
  // Dots fade over the height of the box.
  if (paint.kind === "dots") values[4] = Math.max(1e-6, box.h);

  const [ground, marks] = [paint.colors[0]!, paint.colors[1] ?? paint.colors[0]!];
  return {
    kind, values, colors: [ground, marks].flatMap(premultiplied), pixel: target.pixel, seed: (v.seed ?? 0) >>> 0,
    from: [target.x - (box.x + (v.x ?? 0.5) * box.w), target.y - (box.y + (v.y ?? 0.5) * box.h)],
  };
}

/** What a step in brightness has to be, in a place that is all light, for the storyboard's pencil to draw it with a light hand: see `finish.frag.ts`. */
const LIGHT_HAND = 0.0245;
const lumaOf = ([r, g, b]: readonly number[]): number => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;

/** How much of a pattern is marks, seen from far away. */
function shareOf({ kind, values: { gap = 1, width = 0, size = 0, fade = 0 } }: PatternPaint): number {
  switch (kind) {
    case "rings":
    case "stripes":
      return width;
    case "grid":
      return 1 - (1 - Math.min(1, width / gap)) ** 2;
    case "dots":
      return Math.min(1, (Math.PI / 4) * size ** 2 * (1 - fade + fade ** 2 / 3));
    case "paper":
      return 0;
    default:
      return 0.5;
  }
}

/**
 * A pattern as the storyboard's pencil draws it: lightly, for it is behind something, and with lines as strong as those of
 * the things nobody would find these among its own. So its two colours are brought together about their mean, until the
 * edge between them is only just a line. What has no edges, or so many that the lines would run into each other, is that
 * mean, and what is no wider than two lines of the pencil is one: two along a line of a grid are a pipe, and where one is
 * thinner than the pencil and lies between two pixels it would be too faint in both.
 *
 * `calm` is how far apart the pencil's reads are, and `texel` how large one of the target's is, both in the layer's pixels.
 */
export function pencilled(paint: PatternPaint, calm: number, texel: number): PatternPaint {
  const [ground, marks] = [premultiplied(paint.colors[0]!), premultiplied(paint.colors[1] ?? paint.colors[0]!)];
  const share = shareOf(paint);
  const apart = marks.map((v, i) => v - ground[i]!);
  /** So much between the two as is kept of what is, about their mean. In whole steps of 255: on what is dark a light line is two of them, and three are a heavy one. */
  const drawnTo = (kept: number): [RGBA, RGBA] => {
    const low = apart.map((d, i) => steps(ground[i]! + (1 - kept) * share * d));
    return [plain(low), plain(low.map((v, i) => v + steps(kept * apart[i]!)))];
  };
  const { gap = 0, size = 0, rays, width } = paint.values;
  if (PATTERNS[paint.kind].onBoard === "shade" || (rays === undefined && (gap || size) < LINES_APART * calm)) return { kind: "paper", colors: [drawnTo(0)[0]], values: { amount: 0, seed: 0 } };

  const mean = ground.map((v, i) => steps(v + share * apart[i]!));
  // What shines through is not known here: say that it is a grey.
  const luma = lumaOf(mean) + (1 - mean[3]!) / 2;
  const light = LIGHT_HAND * (0.24 + 0.76 * luma);
  const step = Math.max(Math.abs(lumaOf(apart)), 0.5 * Math.max(...apart.slice(0, 3).map(Math.abs)));

  const pencil = calm / 1.5;
  // Half as much again as a pixel is most of one wherever it lies.
  const [wide, most] = pencil > 1.5 * texel ? [pencil, 1] : [1.5 * texel, 0.75];
  const across = width === undefined ? 0 : paint.kind === "grid" ? width : width * gap;
  const between = gap - across;
  const thin = (v: number): boolean => v > 0 && v < 2 * pencil;
  if (width !== undefined && luma > light && (thin(across) || thin(between))) {
    // As if a black were laid over it, as much of it as makes the line.
    const black = Math.min(step, light / most) / luma;
    const line = plain([...mean.slice(0, 3).map((v) => steps(v * (1 - black))), steps(mean[3]! + black * (1 - mean[3]!))]);
    const part = paint.kind === "grid" ? wide : wide / gap;
    return { ...paint, colors: thin(across) ? [plain(mean), line] : [line, plain(mean)], values: { ...paint.values, width: thin(across) ? part : 1 - part } };
  }
  return { ...paint, colors: drawnTo(Math.min(1, light / Math.max(step, 1e-6))) };
}
/** A colour that is not multiplied with its alpha any more. */
const plain = ([r, g, b, a]: readonly number[]): RGBA => (a! > 0 ? [Math.min(1, r! / a!), Math.min(1, g! / a!), Math.min(1, b! / a!), a!] : [0, 0, 0, 0]);
const steps = (v: number): number => Math.round(v * 255) / 255;
/** So many times as far apart as the pencil's reads its lines have to be. */
const LINES_APART = 5;

/** From cells of so many texels on a noise is worked out at half the size. It has no edges, and nobody can tell. */
const COARSE = 64;
/** What the program does in a pass: a pattern, how much of a noise is marks, or the noise that this makes. */
const [ALL, SHARES, FROM_SHARES] = [0, 1, 2];

/**
 * Fills a mask, the source of the sheet, with a pattern. `grain` is how many
 * texels the mask has for one of the target's: 1, or less than that when it is
 * coarser.
 */
export function drawPattern(passes: Passes, { paint: asked, over, stroke, strokeUnder }: Filling, { source, onto, scale, box }: Sheet, grain: number): void {
  const paint = passes.calm > 0 ? pencilled(asked, passes.calm / scale, 1 / scale) : asked;
  const told = ({ x, y, step }: Stage): Numbers => {
    const { kind, colors, values, from, pixel, seed } = patternUniforms(paint, over, { x: (x - box.x0) / scale, y: (y - box.y0) / scale, pixel: step / scale });
    return { uKind: kind, uColors: colors, uValues: values, uFrom: from, uPixel: pixel, uSeed: seed };
  };
  const draw = (stage: Lent, share: Stage, pass: number, corner: readonly [number, number]): void => passes.draw("pattern", PATTERN_FRAG, stage, { Mask: source, Share: share }, {
    ...told(stage), uPass: pass, uShareCorner: corner,
    uCorner: [onto.x - source.x, onto.y - source.y], uGrain: grain, uStroke: stroke ? premultiplied(stroke) : [0, 0, 0, 0], uStrokeUnder: strokeUnder ? 1 : 0,
  });
  if (paint.kind !== "noise" || paint.values.size! * scale < COARSE) return draw(onto, source, ALL!, [0, 0]);
  // One more all round, for what lies between two of its texels at the edge. Its texels stand for the same two each way wherever the target begins: that is an even one.
  const [x, y] = [Math.floor(onto.x / 2) * 2 - 2, Math.floor(onto.y / 2) * 2 - 2];
  const half = passes.lend({ x, y, width: Math.ceil((onto.x + onto.width - x) / 2) + 1, height: Math.ceil((onto.y + onto.height - y) / 2) + 1, step: 2 }, true);
  draw(half, source, SHARES!, [0, 0]);
  draw(onto, half, FROM_SHARES!, [onto.x - x, onto.y - y]);
  passes.giveBack(half);
}
