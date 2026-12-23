import { describe, expect, it } from "vitest";
import { busy } from "../testing.js";
import { bend, bendsAt } from "./bend.js";
import { shapeOutline } from "./outline.js";
import type { Polyline } from "./path.js";

type Point = [number, number];
const dist = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const circle = shapeOutline({ kind: "ellipse", w: 200, h: 200 });
const straight = (length: number): Polyline[] => [{ points: [[0, 30], [length, 30]], closed: false }];

/** Where single points go: each is an outline of its own. */
const moved = (points: Point[], amount: number, size: number, seed: number): Point[] =>
  bend(points.map((p) => ({ points: [p], closed: false })), amount, size, seed).map((line, i) => [line.points[0]![0] - points[i]![0], line.points[0]![1] - points[i]![1]]);
/** Points all over the plane, at no regular distance from each other. */
const scattered = (n: number, over: number): Point[] => Array.from({ length: n }, (_, i) => [((i * 0.754877666) % 1) * over, ((i * 0.569840291) % 1) * over]);

/** How far a point is from an outline. */
function away([x, y]: Point, line: Polyline): number {
  let least = Infinity;
  const path = line.closed ? [...line.points, line.points[0]!] : line.points;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1]!;
    const [bx, by] = path[i]!;
    const length2 = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = length2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length2)) : 0;
    least = Math.min(least, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return least;
}

/** By how many degrees an outline turns at each of its points. */
const turns = (line: Polyline): number[] => {
  const path = line.closed ? [line.points.at(-1)!, ...line.points, line.points[0]!] : line.points;
  return path.slice(1, -1).map((p, i) => {
    const [a, b] = [path[i]!, path[i + 2]!];
    const [before, after] = [Math.atan2(p[1] - a[1], p[0] - a[0]), Math.atan2(b[1] - p[1], b[0] - p[0])];
    return Math.abs(((after - before) * 180) / Math.PI + 540) % 360 - 180;
  }).map(Math.abs);
};

describe("bend", () => {
  it("bends an outline without tearing it", () => {
    const bent = bend(circle, 6, 60, 3);
    expect(bent.map((l) => l.closed)).toEqual([true]);
    const points = bent[0]!.points;
    const off = points.map(([x, y]) => Math.abs(Math.hypot(x - 100, y - 100) - 100));
    expect(Math.max(...off)).toBeLessThanOrEqual(6);
    expect(Math.max(...off)).toBeGreaterThan(2);
    // Where it closes, it is no wider than between any two others.
    const gaps = points.slice(1).map((p, i) => dist(points[i]!, p));
    expect(dist(points[0]!, points.at(-1)!)).toBeLessThanOrEqual(Math.max(...gaps));
    expect(bend(circle, 0, 60, 3)).toEqual(circle);
    expect(bend(circle, 6, 60, 4)).not.toEqual(bend(circle, 6, 60, 3));
    expect(bend(circle, 6, 60, 3)).toEqual(bent);
  });

  it("moves no point farther than it says, and uses the room it has", () => {
    const steps = [1, 2, 3, 4].flatMap((seed) => moved(scattered(5000, 9000), 10, 90, seed)).map(([x, y]) => Math.hypot(x, y));
    expect(Math.max(...steps)).toBeLessThanOrEqual(10);
    expect(Math.max(...steps)).toBeGreaterThan(9);
    const mean = steps.reduce((a, b) => a + b) / steps.length;
    expect(mean).toBeGreaterThan(4);
    expect(mean).toBeLessThan(7);
  });

  it("pulls to no side", () => {
    const steps = moved(scattered(20_000, 40_000), 10, 90, 8);
    for (const axis of [0, 1] as const) expect(Math.abs(steps.reduce((sum, p) => sum + p[axis], 0) / steps.length)).toBeLessThan(0.25);
  });

  it("bends a straight line as well, as fine as is asked for", () => {
    const [line] = bend(straight(900), 12, 120, 5);
    expect(line!.points.length).toBeGreaterThan(20);
    expect(Math.max(...line!.points.map(([, y]) => y)) - Math.min(...line!.points.map(([, y]) => y))).toBeGreaterThan(5);
    const [fine] = bend(straight(900), 12, 120, 5, 0.01);
    for (const p of fine!.points) expect(away(p, line!)).toBeLessThan(0.25);
  });

  it("has no kink that was not there, and keeps the corners that were", () => {
    for (const seed of [1, 2, 3]) {
      for (const [amount, size] of [[7, 120], [16, 140], [3, 40]] as const) {
        expect(Math.max(...turns(bend(straight(2000), amount, size, seed)[0]!))).toBeLessThan(9);
        const card = bend(shapeOutline({ kind: "rect", w: 400, h: 300, radius: 0 }), amount, size, seed)[0]!;
        expect(turns(card).filter((t) => t > 45)).toHaveLength(4);
      }
    }
  });

  it("bends what lies together together", () => {
    const steps = moved([[500, 500], [506, 500], [500, 494]], 10, 120, 2);
    expect(dist(steps[0]!, steps[1]!)).toBeLessThan(1.5);
    expect(dist(steps[0]!, steps[2]!)).toBeLessThan(1.5);
  });

  it("leaves alone what it cannot bend", () => {
    for (const [amount, size] of [[-3, 60], [NaN, 60], [5, 0], [5, NaN], [Infinity, 60]] as const) expect(bend(circle, amount, size, 1)).toEqual(circle);
    expect(bend([], 5, 60, 1)).toEqual([]);
    expect(bend([{ points: [], closed: false }], 5, 60, 1)).toEqual([{ points: [], closed: false }]);
    expect(JSON.stringify(bend([{ points: [[4, 4], [4, 4]], closed: true }], 5, 60, 1))).not.toMatch(/null|NaN/);
  });

  it("bends a part of something as it would in the whole, when it is told where that part begins", () => {
    const moved = (dx: number, dy: number): Polyline[] => [{ points: [[100 - dx, 50 - dy], [300 - dx, 90 - dy]], closed: false }];
    const whole = bend(moved(0, 0), 9, 80, 5)[0]!.points;
    const part = bend(moved(100, 50), 9, 80, 5, undefined, [100, 50])[0]!.points;
    expect(part).toHaveLength(whole.length);
    part.forEach(([x, y], i) => {
      expect(x + 100).toBeCloseTo(whole[i]![0], 9);
      expect(y + 50).toBeCloseTo(whole[i]![1], 9);
    });
  });

  it("remembers how far along the line each point was, so that nothing on it slides when it is bent another way", () => {
    const [bent] = bend(straight(900), 12, 120, 5);
    expect(bent!.along).toHaveLength(bent!.points.length);
    expect([bent!.along![0], bent!.along!.at(-1)]).toEqual([0, 900]);
    bent!.points.forEach(([x], i) => expect(Math.abs(x - bent!.along![i]!)).toBeLessThanOrEqual(12));
    // A closed one also says how long the way back to its start is.
    const [round] = bend([{ points: [[0, 0], [100, 0], [100, 50], [0, 50]], closed: true }], 4, 60, 5);
    expect(round!.along).toHaveLength(round!.points.length + 1);
    expect(round!.along!.at(-1)).toBeCloseTo(300, 9);
  });

  it("does not drown in points", () => {
    const n = bend(straight(16_384), 400, 1, 1, 0.01)[0]!.points.length;
    expect(n).toBeLessThan(70_000);
    // Nor when there are many lines, each of them short enough by itself.
    const grass = Array.from({ length: 2000 }, (_, i): Polyline => ({ points: [[i, 0], [i, 4000]], closed: false }));
    const started = busy();
    const all = bend(grass, 40, 2, 1).reduce((sum, line) => sum + line.points.length, 0);
    expect(all).toBeLessThan(110_000);
    expect(busy() - started).toBeLessThan(1500);
  });
});

describe("bendsAt", () => {
  const wobble = { amount: 4, size: 90, every: 6, seed: 11 };
  it("goes through its drawings one after the other, each for its time", () => {
    const seeds = Array.from({ length: 60 }, (_, f) => bendsAt(wobble, f).seed);
    for (let f = 0; f < 60; f++) expect(seeds[f]).toBe(seeds[Math.floor(f / 6) * 6 % 48]);
    expect(new Set(seeds).size).toBe(8);
  });
  it("is one drawing without a time, and also before it begins", () => {
    expect(bendsAt({ ...wobble, every: 0 }, 500)).toEqual({ amount: 4, size: 90, seed: 11 });
    expect(bendsAt(wobble, -3).seed).toBe(bendsAt(wobble, 45).seed);
  });
  it("does not go on to the next one too late for the last digit", () => expect(bendsAt({ ...wobble, every: 0.1 * 3 }, 0.9).seed).toBe(bendsAt({ ...wobble, every: 1 }, 3).seed));
});
