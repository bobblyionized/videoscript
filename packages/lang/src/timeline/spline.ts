/** One smooth line through several points, for `smooth`. */

/** Straight pieces between two points that the line is measured by. */
const SAMPLES = 32;

/**
 * A line through all the points, without a corner, and how far along it each of
 * the places returned is: `at` runs from 0 to 1 by length, so what moves along
 * it evenly has one speed, however far apart the points are.
 *
 * It is a centripetal Catmull-Rom spline: of the usual ones, the one that makes
 * no loops and no cusps where points lie close together.
 */
export function arcSpline(through: readonly (readonly number[])[]): { at: number[]; points: number[][] } {
  // A point that is there twice has no direction of its own.
  const knots = through.filter((p, i) => i === 0 || p.some((v, axis) => v !== through[i - 1]![axis]));
  const first = knots[0]!;
  if (knots.length === 1) return { at: [0, 1], points: [[...first], [...first]] };

  const mirror = (a: readonly number[], b: readonly number[]): number[] => a.map((v, axis) => 2 * v - b[axis]!);
  const last = knots.length - 1;
  const all = [mirror(first, knots[1]!), ...knots, mirror(knots[last]!, knots[last - 1]!)];

  const points: number[][] = [[...first]];
  for (let i = 0; i < last; i++) {
    const span = all.slice(i, i + 4) as [number[], number[], number[], number[]];
    for (let s = 1; s < SAMPLES; s++) points.push(between(span, s / SAMPLES));
    points.push([...knots[i + 1]!]);
  }

  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1]! + apart(points[i - 1]!, points[i]!));
  const whole = lengths[lengths.length - 1]!;
  const at = lengths.map((l) => l / whole);
  at[at.length - 1] = 1;
  return { at, points };
}

const apart = (a: readonly number[], b: readonly number[]): number => Math.hypot(...a.map((v, axis) => v - b[axis]!));

/** The point at `u` (0 to 1) between the second and the third of four. (P. Barry and R. Goldman's recursion.) */
function between([a, b, c, d]: readonly [number[], number[], number[], number[]], u: number): number[] {
  const t1 = Math.sqrt(apart(a, b));
  const t2 = t1 + Math.sqrt(apart(b, c));
  const t3 = t2 + Math.sqrt(apart(c, d));
  const t = t1 + u * (t2 - t1);
  const mix = (p: readonly number[], q: readonly number[], from: number, to: number): number[] => p.map((v, axis) => v + ((q[axis]! - v) * (t - from)) / (to - from));
  const [ab, bc, cd] = [mix(a, b, 0, t1), mix(b, c, t1, t2), mix(c, d, t2, t3)];
  return mix(mix(ab, bc, 0, t2), mix(bc, cd, t1, t3), t1, t2);
}
