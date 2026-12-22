import { describe, expect, test } from "vitest";
import { Random } from "./random.js";
import { delays, type StaggerFrom } from "./stagger.js";

const rnd = (): Random => new Random(1, "here");

describe("delays", () => {
  test.each<[StaggerFrom, number[]]>([["start", [0, 2, 4, 6, 8]], ["end", [8, 6, 4, 2, 0]], ["center", [4, 2, 0, 2, 4]], ["edges", [0, 2, 4, 2, 0]]])("five from the %s", (from, want) =>
    expect(delays(5, { each: 2 }, from, rnd())).toEqual(want));

  test("the two middle ones of four start together", () => {
    expect(delays(4, { each: 2 }, "center", rnd())).toEqual([2, 0, 0, 2]);
    expect(delays(4, { each: 2 }, "edges", rnd())).toEqual([0, 2, 2, 0]);
  });

  test("a total is from the first to the last", () => {
    expect(delays(5, { total: 20 }, "start", rnd())).toEqual([0, 5, 10, 15, 20]);
    expect(delays(5, { total: 20 }, "center", rnd())).toEqual([20, 10, 0, 10, 20]);
    expect(Math.max(...delays(9, { total: 20 }, "random", rnd()))).toBe(20);
  });

  test("a shuffle loses none, and is the same every time", () => {
    const got = delays(9, { each: 1 }, "random", rnd());
    expect([...got].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(got).not.toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(delays(9, { each: 1 }, "random", rnd())).toEqual(got);
    expect(delays(9, { each: 1 }, "random", new Random(2, "here"))).not.toEqual(got);
  });

  test("one, two and none", () => {
    for (const from of ["start", "end", "center", "edges", "random"] as const) {
      expect(delays(0, { each: 2 }, from, rnd())).toEqual([]);
      expect(delays(1, { each: 2 }, from, rnd())).toEqual([0]);
      expect(delays(1, { total: 20 }, from, rnd())).toEqual([0]);
      expect(delays(2, { total: 20 }, from, rnd()).every(Number.isFinite)).toBe(true);
    }
    expect(delays(2, { total: 20 }, "center", rnd())).toEqual([0, 0]);
  });
});

describe("Random", () => {
  test("belongs to its seed and its place", () => {
    const row = (seed: number, path: string): number[] => { const r = new Random(seed, path); return [r.next(), r.next(), r.next()]; };
    expect(row(1, "scene/dot.3")).toEqual(row(1, "scene/dot.3"));
    const all = [row(1, "scene/dot.3"), row(1, "scene/dot.4"), row(2, "scene/dot.3"), row(1, "scene/dot.13")];
    expect(new Set(all.flat()).size).toBe(12);
    expect(all.flat().every((v) => v >= 0 && v < 1)).toBe(true);
  });

  test("copies that differ in a digit are not alike", () => {
    const first = Array.from({ length: 2000 }, (_, i) => new Random(0, `dot.${i}`).next());
    expect(first.reduce((a, b) => a + b, 0) / first.length).toBeCloseTo(0.5, 1);
    const pairs = first.slice(1).map((v, i) => (v - 0.5) * (first[i]! - 0.5));
    expect(Math.abs(pairs.reduce((a, b) => a + b, 0) / pairs.length) * 12).toBeLessThan(0.1);
  });
});
