/**
 * The blur of a finished picture: a Gaussian of any size, for the cost of a
 * small one.
 *
 * A picture that is to be very soft can be made small first: nothing is lost by
 * that which could be seen in the end. So it is halved as often as that is true,
 * blurred there one way and then the other, with a few reads for each texel, and
 * spread out again by who reads it (`spread` in the shaders). Halving and
 * spreading are blurs too. What they do is known exactly and is taken off the
 * one in the middle, so the whole is as wide as it was asked to be, and does not
 * jump where one more halving comes in.
 */
import type { Rect } from "./math.js";
import type { Lent, Numbers, Passes, Stage } from "./passes.js";
import { GATHER_FRAG, GAUSS_FRAG, MAX_PAIRS } from "./shaders/blur.frag.js";

/** So many deviations from its middle a Gaussian ends. */
export const DEVIATIONS = 3;
/** A blur is no smaller than this, in texels, where it is worked out on a smaller picture: less would show the grid it is spread out from. */
const SMALLEST = 2;
/** The variance of the spline that spreads it, in its own texels. */
const SPLINE = 1 / 3;
/** The variance of one halving, in the texels of what is halved, when its reads lie this far from the middle. */
const HALVING = 3 / 4;
const APART = 3 / 4;

/** How many times smaller a picture is made to be blurred by `sigma` texels. */
export function stepFor(sigma: number): number {
  let step = 1;
  while (sigma / step >= 2 * SMALLEST) step *= 2;
  return step;
}

/** The variance that is left for the blur itself, in the texels of the smaller picture. */
export function varianceAt(sigma: number, step: number): number {
  if (step === 1) return sigma * sigma;
  // Halvings of 1, 2, 4 … texels: a sum of powers of four.
  const halvings = (HALVING * (step * step - 1)) / 3;
  return (sigma * sigma - halvings) / (step * step) - SPLINE;
}

/**
 * One half of a Gaussian of this variance, in whole texels: what the middle
 * counts, then its neighbour, and so on. All of it, with the other half, counts
 * 1, and its variance is exactly what is asked for, although it ends. It comes
 * down to nothing at its end, so that one that grows gets its next texel little
 * by little.
 */
export function gaussian(variance: number): number[] {
  if (!(variance > 0)) return [1];
  // So narrow a one is known by what its nearest texels have to count.
  if (variance <= 0.3) return [1 - variance, variance / 2];
  const end = DEVIATIONS * Math.sqrt(variance);
  let weights: number[] = [];
  let width = variance;
  for (let turn = 0; turn < 20; turn++) {
    const last = Math.exp((-end * end) / (2 * width));
    weights = Array.from({ length: Math.ceil(end) }, (_, i) => Math.exp((-i * i) / (2 * width)) - last);
    const sum = weights.reduce((all, w, i) => all + (i === 0 ? w : 2 * w), 0);
    weights = weights.map((w) => w / sum);
    const has = weights.reduce((all, w, i) => all + 2 * w * i * i, 0);
    width *= variance / has;
  }
  return weights;
}

/** The same as reads between two texels each: how far away, and how much. */
export function pairsOf(weights: readonly number[]): { middle: number; pairs: [number, number][] } {
  const pairs: [number, number][] = [];
  for (let i = 1; i < weights.length; i += 2) {
    const [a, b] = [weights[i]!, weights[i + 1] ?? 0];
    if (a + b > 0) pairs.push([i + b / (a + b), a + b]);
  }
  return { middle: weights[0]!, pairs };
}

/** What of a picture is blurred: the picture itself, the light of its bright parts, or that of a thing that shines in one colour, given as linear light. */
export type Of = "picture" | "bright" | { color: readonly [number, number, number] };

export const isEmpty = (r: Rect): boolean => !(r.x1 > r.x0 && r.y1 > r.y0);
export const common = (a: Rect, b: Rect): Rect => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
const grown = (r: Rect, across: number, down = across): Rect => ({ x0: r.x0 - across, y0: r.y0 - down, x1: r.x1 + across, y1: r.y1 + down });

/**
 * The least place for a picture that is `step` times smaller and holds all of a
 * part of the layer. Its corner is always a multiple of `step`, whatever the
 * part, so that the same texels become one on every frame.
 */
function placeFor(part: Rect, step: number): { x: number; y: number; width: number; height: number; step: number } {
  const [x, y] = [Math.floor(part.x0 / step), Math.floor(part.y0 / step)];
  return { x: x * step, y: y * step, width: Math.max(1, Math.ceil(part.x1 / step) - x), height: Math.max(1, Math.ceil(part.y1 / step) - y), step };
}

/** Where one stage begins on another, in that one's own texels. */
const cornerIn = (on: Stage, stage: Stage): [number, number] => [(stage.x - on.x) / on.step, (stage.y - on.y) / on.step];

/**
 * Blurs a picture by a Gaussian of `sigma` texels, for a part of the layer:
 * beyond that, what comes out need not be right. It reaches `DEVIATIONS` times
 * `sigma` past the picture. Whoever asked for it gives it back.
 */
export function soften(passes: Passes, source: Stage, sigma: number, part: Rect, of: Of = "picture"): Lent {
  const step = stepFor(sigma);
  const { middle, pairs } = pairsOf(gaussian(varianceAt(sigma, step)));
  if (pairs.length > MAX_PAIRS) throw new Error(`a blur of ${sigma} texels takes ${pairs.length} pairs, and there is room for ${MAX_PAIRS}`);
  const kernel = { uMiddle: middle, uCount: pairs.length, ...(pairs.length > 0 ? { uPairs: pairs.flat() } : {}) };

  // The last read of the spline lies two texels away, and one more round the picture is to be clear.
  const spare = (step > 1 ? 3 : 1) * step;
  const reach = Math.ceil(DEVIATIONS * sigma);
  const own: Rect = { x0: source.x, y0: source.y, x1: source.x + source.width * source.step, y1: source.y + source.height * source.step };
  const wanted = common(grown(part, spare), grown(own, reach + spare));
  // Nothing of the picture reaches the part.
  if (isEmpty(wanted)) return passes.clear({ ...placeFor({ x0: part.x0, y0: part.y0, x1: part.x0, y1: part.y0 }, step) });

  let from = source;
  let lent: Lent | null = null;
  const halve = (size: number): void => {
    // What the blur reads of it, as far as there is anything.
    const half = passes.lend(placeFor(common(grown(wanted, reach), grown(own, 2 * size)), size), true);
    const light: Numbers = from !== source || of === "picture" ? { uLight: 0 } : typeof of === "object" ? { uLight: 2, uColor: of.color } : { uLight: 1 };
    const times = half.step / from.step;
    passes.draw("gather", GATHER_FRAG, half, { Source: from }, { uStep: times, uApart: times === 1 ? 0 : APART, uCorner: cornerIn(from, half), ...light });
    if (lent) passes.giveBack(lent);
    from = lent = half;
  };
  if (step === 1 && of !== "picture") halve(1);
  for (let size = 2; size <= step; size *= 2) halve(size);

  const across = passes.lend(placeFor(common(grown(wanted, 0, reach), grown(own, reach + spare, spare)), step), true);
  passes.draw("gauss", GAUSS_FRAG, across, { Source: from }, { uCorner: cornerIn(from, across), uWay: [1, 0], ...kernel });
  if (lent) passes.giveBack(lent);
  const down = passes.lend(placeFor(wanted, step), true);
  passes.draw("gauss", GAUSS_FRAG, down, { Source: across }, { uCorner: cornerIn(across, down), uWay: [0, 1], ...kernel });
  passes.giveBack(across);
  return down;
}
