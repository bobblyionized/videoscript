import { describe, expect, test } from "vitest";
import { chance, wander } from "./noise.js";

describe("chance", () => {
  test("is spread evenly, along a row and from seed to seed", () => {
    for (const row of [(i: number) => chance(1, i), (i: number) => chance(i, 1), (i: number) => chance(i, i), (i: number) => chance(-i, 1e6 + i)]) {
      const bins = new Array<number>(10).fill(0);
      for (let i = 0; i < 10_000; i++) {
        const v = row(i);
        expect(v >= 0 && v < 1).toBe(true);
        bins[Math.floor(v * 10)]!++;
      }
      // A thousand each, give or take four times the spread that chance itself has.
      for (const n of bins) expect(Math.abs(n - 1000)).toBeLessThan(120);
    }
  });

  test("neighbours have nothing to do with each other", () => {
    for (const next of [(i: number) => chance(5, i + 1), (i: number) => chance(6, i)]) {
      let sum = 0;
      for (let i = 0; i < 10_000; i++) sum += (chance(5, i) - 0.5) * (next(i) - 0.5);
      expect(Math.abs(sum / 10_000) * 12).toBeLessThan(0.04);
    }
  });

  test("never changes: a piece that was made with it has to stay as it is", () => {
    expect([chance(0, 0), chance(1, 0), chance(0, 1), chance(7, 12345)].map((v) => Math.round(v * 0x100000000))).toEqual([636299644, 182177313, 3661901142, 2746152009]);
  });
});

describe("wander", () => {
  test("sets out from 0 and at rest", () => {
    expect(wander(9, 0)).toBe(0);
    expect(Math.abs(wander(9, 0.001))).toBeLessThan(1e-5);
  });

  test("stays within 1", () => {
    let most = 0;
    for (let seed = 0; seed < 200; seed++) for (let t = 0; t < 50; t += 0.11) most = Math.max(most, Math.abs(wander(seed, t)));
    expect(most).toBeLessThanOrEqual(1);
    expect(most).toBeGreaterThan(0.85);
  });
});
