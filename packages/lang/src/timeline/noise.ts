/** Chance that is the same every time: from whole numbers, by integer arithmetic only, so every machine makes the same of them. */

/** A number from 0 up to 1 that belongs to a seed and a place in its row. Neither the seeds nor the places beside it have one like it. */
export function chance(seed: number, place: number): number {
  let h = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(place ^ 0x2545f491, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  return ((h ^ (h >>> 15)) >>> 0) / 0x100000000;
}

/** Where a wiggle is headed for at each beat, from -1 to 1. It sets out from 0, and at rest. */
const beat = (seed: number, i: number): number => (i === 0 ? 0 : 2 * chance(seed, Math.abs(i)) - 1);

/**
 * A line that wanders between -1 and 1, one turn or so for each whole step of
 * `t`, from 0 at 0. It runs through the beats without stopping at them, as a
 * hand does; a line that eased from one to the next would halt at each.
 */
export function wander(seed: number, t: number): number {
  const i = Math.floor(t);
  const u = t - i;
  const [a, b, c, d] = [beat(seed, i - 1), beat(seed, i), beat(seed, i + 1), beat(seed, i + 2)];
  const line = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  // Such a line swings out past its points by a quarter at most.
  return 0.8 * line;
}
