/**
 * Outlines bent the way a hand bends them: `wobble`.
 *
 * Every point moves by what a field says at its place. So what lies together
 * moves together, a closed outline stays closed, and two outlines that touch
 * go on touching. The field is a net of threads `size` apart; each crossing
 * pulls somewhere of its own, and between the crossings the pull changes
 * evenly, without stopping at any.
 */
import type { Layer } from "./ir.js";
import { chance } from "./noise.js";
import { polylineLength, type Polyline } from "./path.js";

type Point = [number, number];

/** Edges are cut no finer than this, in pixels: a net finer than that is no longer a bend but a rough edge. */
const FINEST = 0.25;
/** About as many points as the edges of an outline are cut into at the most. It takes a long outline of fine bends to come to that, and nobody could follow them. */
const MOST_CUTS = 100_000;

/** What the crossing (i, j) pulls to: across and down, from -1 to 1. */
function pull(seed: number, i: number, j: number): Point {
  const row = chance(seed, j) * 0x100000000;
  return [2 * chance(row, 2 * i) - 1, 2 * chance(row, 2 * i + 1) - 1];
}

/** How much each of four crossings in a row counts at `u` of the way from the second to the third. It is the curve that `wander` runs on. */
const weights = (u: number): number[] => [0.5 * u * (-1 + u * (2 - u)), 1 + 0.5 * u * u * (3 * u - 5), 0.5 * u * (1 + u * (4 - 3 * u)), 0.5 * u * u * (u - 1)];

/** Where a field moves the places of a plane, in shares of the amount: never farther than 1. */
function fieldOf(seed: number): (x: number, y: number) => Point {
  /** The sixteen crossings around the last place. The next one of an outline is nearly always between the same. */
  let around: Point[] = [];
  let [column, row] = [NaN, NaN];
  return (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    if (i !== column || j !== row) {
      [column, row] = [i, j];
      around = Array.from({ length: 16 }, (_, k) => pull(seed, i + (k % 4) - 1, j + Math.floor(k / 4) - 1));
    }
    const [across, down] = [weights(x - i), weights(y - j)];
    let [dx, dy] = [0, 0];
    for (let k = 0; k < 16; k++) {
      const share = across[k % 4]! * down[k >> 2]!;
      dx += share * around[k]![0];
      dy += share * around[k]![1];
    }
    // Rounded off toward the limit. A plain cut there would be a corner in the line.
    const least = Math.sqrt(Math.sqrt(1 + (dx * dx + dy * dy) ** 2));
    return [dx / least, dy / least];
  };
}

/** One drawing of an outline that bends: by up to `amount` pixels, in bends about `size` long. */
export interface Bends {
  amount: number;
  size: number;
  seed: number;
}

/**
 * How many drawings follow each other before the first comes back. Few enough to keep them all, so that a line that is
 * alive for a minute is drawn no more often than one that is for a second, and more than an eye could follow.
 */
const DRAWINGS = 8;

/** The drawing that a wobble shows so many frames after it began. */
export function bendsAt({ amount, size, every, seed }: NonNullable<Layer["wobble"]>, frames: number): Bends {
  if (!(every > 0)) return { amount, size, seed };
  // A little over, for a time that a sum of parts of a frame has left just short of the next drawing.
  const turn = Math.floor(frames / every + 1e-6) % DRAWINGS;
  return { amount, size, seed: Math.floor(2 ** 31 * chance(seed, (turn + DRAWINGS) % DRAWINGS)) };
}

/**
 * The outlines, bent: no point is farther than `amount` from where it was, and
 * bends are about `size` across, both in pixels. Edges are cut so that what is
 * drawn is within `tolerance` of the true bend. Another seed is another
 * drawing of the same thing. The outlines of a part of something bend as they
 * do in the whole when `from` says where in it that part begins.
 *
 * A bent line knows how far along each point was before: what is measured
 * along it, a dash or a taper, then stays where it is when it is bent another
 * way, and does not slide.
 */
export function bend(lines: Polyline[], amount: number, size: number, seed: number, tolerance = 0.25, from: readonly [x: number, y: number] = [0, 0]): Polyline[] {
  if (!(amount > 0 && size > 0 && Number.isFinite(amount) && Number.isFinite(size))) return lines;
  // The pull changes its direction by no more than 12 for each step across the net, squared: that is how far a straight cut can be off.
  const enough = size * Math.min(0.5, Math.sqrt((8 * tolerance) / (12 * amount)));
  const step = Math.max(FINEST, enough, lines.reduce((sum, line) => sum + polylineLength(line), 0) / MOST_CUTS);
  const field = fieldOf(seed);
  const move = (x: number, y: number): Point => {
    const [dx, dy] = field((x + from[0]) / size, (y + from[1]) / size);
    return [x + amount * dx, y + amount * dy];
  };
  return lines.map((line) => {
    const { points, closed } = line;
    if (points.length === 0) return line;
    const bent: Point[] = [];
    const along: number[] = [];
    let walked = 0;
    points.forEach(([x, y], i) => {
      bent.push(move(x, y));
      along.push(walked);
      const next = points[i + 1] ?? (closed ? points[0] : undefined);
      if (!next) return;
      const length = Math.hypot(next[0] - x, next[1] - y);
      const cuts = Math.ceil(length / step);
      for (let k = 1; k < cuts; k++) {
        bent.push(move(x + ((next[0] - x) * k) / cuts, y + ((next[1] - y) * k) / cuts));
        along.push(walked + (length * k) / cuts);
      }
      walked += length;
    });
    if (closed) along.push(walked);
    return { points: bent, closed, along };
  });
}
