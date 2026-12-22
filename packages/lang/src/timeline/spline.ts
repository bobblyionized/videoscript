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
    const at = between(all[i]!, all[i + 1]!, all[i + 2]!, all[i + 3]!);
    for (let s = 1; s < SAMPLES; s++) points.push(at(s / SAMPLES));
    points.push([...knots[i + 1]!]);
  }

  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1]! + apart(points[i - 1]!, points[i]!));
  const whole = lengths[lengths.length - 1]!;
  const at = lengths.map((l) => l / whole);
  at[at.length - 1] = 1;
  return { at, points };
}

function apart(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let axis = 0; axis < a.length; axis++) sum += (a[axis]! - b[axis]!) ** 2;
  return Math.sqrt(sum);
}

/** The point at a `u` (0 to 1) between `b` and `c`, of four in a row. (P. Barry and R. Goldman's recursion.) */
function between(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): (u: number) => number[] {
  const t1 = Math.sqrt(apart(a, b));
  const t2 = t1 + Math.sqrt(apart(b, c));
  const t3 = t2 + Math.sqrt(apart(c, d));
  return (u) => {
    const t = t1 + u * (t2 - t1);
    const mix = (p: number, q: number, from: number, to: number): number => p + ((q - p) * (t - from)) / (to - from);
    return b.map((_, axis) => {
      const bc = mix(b[axis]!, c[axis]!, t1, t2);
      return mix(mix(mix(a[axis]!, b[axis]!, 0, t1), bc, 0, t2), mix(bc, mix(c[axis]!, d[axis]!, t2, t3), t1, t3), t1, t2);
    });
  };
}
