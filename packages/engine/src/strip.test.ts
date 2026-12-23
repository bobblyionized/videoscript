import { describe, expect, it } from "vitest";
import { SLIVER, edgesAt, edgesOf, seenIn, stripAt, type Strip } from "./strip.js";

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const BARS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
/** The strip in the middle of each of its steps. */
const through = (steps: number, rows: number, bars: number, seed: number): Strip[] =>
  Array.from({ length: steps }, (_, step) => stripAt({ step: step + 0.5, steps, seed }, rows, edgesOf(bars, seed)));
/** How far a strip has gone, on average over the height of the frame. */
const gone = ({ rows }: Strip): number => rows.reduce((sum, { to, at }, i) => sum + at * (to - (rows[i - 1]?.to ?? 0)), 0);

describe("the edges of a strip", () => {
  it("run from the right side of the frame to the left, one behind the other", () => {
    for (const bars of BARS) for (const seed of SEEDS.slice(0, 40)) {
      const edges = edgesOf(bars, seed);
      expect(edges).toHaveLength(bars + 1);
      let before = edgesAt(0, edges);
      // Before it sets out the first one is right outside the frame, and in the end the last one is at its other side.
      expect(before[0]).toBe(1);
      for (let i = 1; i <= 100; i++) {
        const now = edgesAt(i / 100, edges);
        const wrong = now.filter((x, k) => x > before[k]! || (k > 0 && x <= now[k - 1]!));
        expect(wrong, `${bars} bars, seed ${seed}, at ${i / 100}`).toEqual([]);
        before = now;
      }
      expect(before.at(-1)).toBeCloseTo(0, 12);
    }
  });

  it("have bars between them that are about a fifth of the frame wide", () => {
    for (const bars of BARS.slice(1)) for (const seed of SEEDS) {
      const edges = edgesOf(bars, seed), wide = edges.slice(1).map((edge, i) => edge - edges[i]!);
      expect(edges.at(-1)).toBeCloseTo(bars / 5, 12);
      expect(Math.min(...wide), `${bars} bars, seed ${seed}`).toBeGreaterThan(0.12);
      expect(Math.max(...wide), `${bars} bars, seed ${seed}`).toBeLessThan(0.28);
    }
  });
});

describe("the rows of a strip", () => {
  it("are one at first, three at both ends, and as many as it is told between them", () => {
    for (const rows of [4, 8, 13, 100]) {
      expect(through(12, rows, 3, 5).map((s) => s.rows.length)).toEqual([1, 3, 3, 3, rows, rows, rows, 3, 3, 3, 2, 2]);
    }
    for (const rows of [1, 2]) expect(Math.max(...through(12, rows, 3, 5).map((s) => s.rows.length))).toBe(rows);
  });

  it("fill the frame from its top to its foot, whatever they are told", () => {
    for (const steps of [1, 2, 3, 4, 7, 8, 12, 40]) for (const rows of [1, 2, 3, 8, 100]) for (const seed of SEEDS.slice(0, 40)) {
      for (const [step, strip] of through(steps, rows, 3, seed).entries()) {
        const edges = [0, ...strip.rows.map(({ to }) => to)];
        const thin = edges.slice(1).filter((to, i) => !(to > edges[i]!));
        expect(thin, `step ${step} of ${steps}, ${rows} rows, seed ${seed}`).toEqual([]);
        expect(edges.at(-1)).toBe(1);
        expect(strip.rows.every(({ at, gap }) => Number.isFinite(at) && gap >= 0)).toBe(true);
      }
    }
  });

  it("go one way: a strip is farther in each step than in the one before", () => {
    for (const seed of SEEDS) {
      const strips = through(12, 8, 3, seed), way = strips.map(gone);
      expect(way.slice(1).filter((far, i) => far <= way[i]!), `seed ${seed}: ${way.map((v) => v.toFixed(3)).join(" ")}`).toEqual([]);
    }
  });

  it("are led by the upper ones or by the lower ones: which, is a matter of chance, and it stays so for the whole of a transition", () => {
    const lead = (seed: number): number[] => through(12, 8, 3, seed).map(({ rows }) => rows[0]!.at - rows.at(-1)!.at);
    const [upper, lower] = [1, -1].map((side) => SEEDS.filter((seed) => side * lead(seed).reduce((sum, d) => sum + d, 0) > 0)) as [number[], number[]];
    expect(upper.length + lower.length).toBe(SEEDS.length);
    expect(Math.min(upper.length, lower.length)).toBeGreaterThan(70);
    for (const [seeds, side] of [[upper, 1], [lower, -1]] as const) for (const step of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      expect(seeds.reduce((sum, seed) => sum + side * lead(seed)[step]!, 0) / seeds.length, `step ${step}`).toBeGreaterThan(0.05);
    }
    // One whose lower rows lead is one whose upper rows do, upside down: its three rows are as high, counted from the foot.
    const first = (seeds: readonly number[], end: 0 | -1): number => seeds.map((seed) => { const { rows } = through(12, 8, 3, seed)[2]!; return end === 0 ? rows[0]!.to : 1 - rows.at(-2)!.to; }).reduce((sum, h) => sum + h, 0) / seeds.length;
    expect(first(lower, -1)).toBeCloseTo(first(upper, 0), 1);
  });

  it("differ from their neighbours, so that each of them shows", () => {
    for (const seed of SEEDS) for (const { rows, torn } of through(12, 8, 3, seed)) {
      if (rows.length === 8 && torn === 0) expect(rows.slice(1).filter(({ at }, i) => Math.abs(at - rows[i]!.at) < 0.0199)).toEqual([]);
    }
  });

  it("are torn on one picture, right before they land", () => {
    for (const steps of [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 20, 33]) {
      const torn = through(steps, 8, 3, 5).map((s) => s.torn > 0);
      expect(torn.filter(Boolean), `${steps} steps`).toHaveLength(1);
      expect(Math.abs((torn.indexOf(true) + 1) / steps - 0.65), `${steps} steps`).toBeLessThanOrEqual(1.01 / steps);
    }
    for (const steps of [1, 2, 3]) expect(through(steps, 8, 3, 5).filter((s) => s.torn > 0)).toEqual([]);
  });

  it("slide home in the last step, slower and slower", () => {
    // The one that comes home last: the lowest, or the highest.
    const last = ({ rows }: Strip): number => Math.min(rows[0]!.at, rows.at(-1)!.at);
    for (const steps of [2, 3, 4, 8, 12]) for (const seed of SEEDS.slice(0, 40)) {
      const edges = edgesOf(3, seed);
      const off = Array.from({ length: 11 }, (_, i) => edgesAt(last(stripAt({ step: steps - 1 + i / 10, steps, seed }, 8, edges)), edges).at(-1)!);
      const before = last(stripAt({ step: steps - 1.5, steps, seed }, 8, edges));
      expect(off[0], `${steps} steps`).toBeGreaterThan(0.05);
      expect(off[0]).toBeCloseTo(edgesAt(before, edges).at(-1)!, 6);
      expect(off.at(-1)).toBeCloseTo(0, 12);
      const ways = off.slice(1).map((x, i) => off[i]! - x);
      expect(ways.every((d) => d >= 0)).toBe(true);
      expect(ways.at(-1)!).toBeLessThan(0.01);
    }
  });
});

describe("the pieces of a strip that are out of place", () => {
  it("are there only where it is wildest, inside the frame, and as many as can be told apart", () => {
    let most = 0;
    for (const seed of SEEDS) for (const { rows, pieces, torn } of through(12, 8, 3, seed)) {
      if (rows.length < 8 || torn > 0) expect(pieces).toEqual([]);
      for (const { x, y, w, h } of pieces) expect([x + w > 0, x < 1, y >= 0, y + h <= 1, w > 2 * SLIVER, h > 0]).toEqual([true, true, true, true, true, true]);
      most = Math.max(most, pieces.length);
    }
    expect(most).toBeGreaterThan(3);
    expect(most).toBeLessThanOrEqual(8);
  });

  it("leave no sliver beside them", () => {
    const thin: string[] = [];
    for (const bars of [0, 3, 8]) for (const seed of SEEDS) for (const { rows, pieces } of through(12, 8, bars, seed)) for (const p of pieces) {
      rows.forEach(({ to, at }, i) => {
        if (p.y >= to || p.y + p.h <= (rows[i - 1]?.to ?? 0)) return;
        for (const edge of [0, 1, ...edgesAt(at, edgesOf(bars, seed))]) for (const side of [p.x, p.x + p.w]) {
          if (side !== edge && Math.abs(side - edge) < SLIVER) thin.push(`${bars} bars, seed ${seed}: ${side} beside ${edge}`);
        }
      });
    }
    expect(thin).toEqual([]);
  });
});

describe("the pictures seen in a strip", () => {
  it("are the old one at first, both in between, and the new one when it has come", () => {
    for (const seed of SEEDS) {
      const edges = edgesOf(3, seed);
      const seen = through(12, 8, 3, seed).map((s) => seenIn(s, edges));
      expect(seen[0]).toEqual({ old: true, next: false });
      expect(seen[5]).toEqual({ old: true, next: true });
      expect(seen.every(({ old, next }) => old || next)).toBe(true);
      expect(seenIn(stripAt({ step: 12, steps: 12, seed }, 8, edges), edges)).toEqual({ old: false, next: true });
    }
  });
});
