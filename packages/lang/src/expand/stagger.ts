import type { Random } from "./random.js";

/** Which of several goes first. */
export const STAGGER_FROM = ["start", "end", "center", "edges", "random"] as const;
export type StaggerFrom = (typeof STAGGER_FROM)[number];

/**
 * How long each of `n` waits, in frames: `each` between one and the next, or
 * `total` from the first to the last. From the middle, or from the edges, two
 * go at a time.
 */
export function delays(n: number, spec: { each: number } | { total: number }, from: StaggerFrom, random: Random): number[] {
  const turns = order(n, from, random);
  const last = Math.max(0, ...turns);
  const step = "each" in spec ? spec.each : last > 0 ? spec.total / last : 0;
  return turns.map((turn) => turn * step);
}

/** When each has its turn: 0 for the first. */
function order(n: number, from: StaggerFrom, random: Random): number[] {
  const row = Array.from({ length: n }, (_, i) => i);
  // From the middle of the row: half a step for each of the two that stand there when `n` is even.
  const out = row.map((i) => Math.abs(i - (n - 1) / 2) - ((n - 1) % 2) / 2);
  switch (from) {
    case "start":
      return row;
    case "end":
      return row.map((i) => n - 1 - i);
    case "center":
      return out;
    case "edges":
      return out.map((turn) => (out[0] ?? 0) - turn);
    case "random":
      for (let i = n - 1; i > 0; i--) {
        const other = Math.floor(random.next() * (i + 1));
        [row[i], row[other]] = [row[other]!, row[i]!];
      }
      return row;
  }
}
