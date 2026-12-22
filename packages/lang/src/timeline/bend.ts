/**
 * Outlines bent the way a hand bends them: `wobble`.
 *
 * Every point moves by what a field says at its place. So what lies together
 * moves together, a closed outline stays closed, and two outlines that touch
 * go on touching. The field is a net of threads `size` apart; each crossing
 * pulls somewhere of its own, and between the crossings the pull changes
 * evenly, without stopping at any.
 */
import { chance } from "./noise.js";
import type { Polyline } from "./path.js";

type Point = [number, number];

/** Edges are cut no finer than this, in pixels: a net finer than that is no longer a bend but a rough edge. */
const FINEST = 0.25;

/** What the crossing (i, j) pulls to: across and down, from -1 to 1. */
function pull(seed: number, i: number, j: number): Point {
  const row = chance(seed, j) * 0x100000000;
  return [2 * chance(row, 2 * i) - 1, 2 * chance(row, 2 * i + 1) - 1];
}

/** How much each of four crossings in a row counts at `u` of the way from the second to the third. It is the curve that `wander` runs on. */
const weights = (u: number): number[] => [0.5 * u * (-1 + u * (2 - u)), 1 + 0.5 * u * u * (3 * u - 5), 0.5 * u * (1 + u * (4 - 3 * u)), 0.5 * u * u * (u - 1)];

/** Where the field moves a place, in shares of the amount: never farther than 1. */
function field(seed: number, x: number, y: number): Point {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [across, down] = [weights(x - i), weights(y - j)];
  let [dx, dy] = [0, 0];
  down.forEach((v, row) => across.forEach((u, column) => {
    const [px, py] = pull(seed, i + column - 1, j + row - 1);
    dx += u * v * px;
    dy += u * v * py;
  }));
  // Rounded off toward the limit. A plain cut there would be a corner in the line.
  const least = Math.sqrt(Math.sqrt(1 + (dx * dx + dy * dy) ** 2));
  return [dx / least, dy / least];
}

/**
 * The outlines, bent: no point is farther than `amount` from where it was, and
 * bends are about `size` across, both in pixels. Edges are cut so that what is
 * drawn is within `tolerance` of the true bend. Another seed is another
 * drawing of the same thing.
 */
export function bend(lines: Polyline[], amount: number, size: number, seed: number, tolerance = 0.25): Polyline[] {
  if (!(amount > 0 && size > 0 && Number.isFinite(amount) && Number.isFinite(size))) return lines;
  // The pull changes its direction by no more than 12 for each step across the net, squared: that is how far a straight cut can be off.
  const step = Math.max(FINEST, size * Math.min(0.5, Math.sqrt((8 * tolerance) / (12 * amount))));
  const move = (x: number, y: number): Point => {
    const [dx, dy] = field(seed, x / size, y / size);
    return [x + amount * dx, y + amount * dy];
  };
  return lines.map(({ points, closed }) => {
    const bent: Point[] = [];
    points.forEach(([x, y], i) => {
      bent.push(move(x, y));
      const next = points[i + 1] ?? (closed ? points[0] : undefined);
      if (!next) return;
      const cuts = Math.ceil(Math.hypot(next[0] - x, next[1] - y) / step);
      for (let k = 1; k < cuts; k++) bent.push(move(x + ((next[0] - x) * k) / cuts, y + ((next[1] - y) * k) / cuts));
    });
    return { points: bent, closed };
  });
}
