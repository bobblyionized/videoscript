import { describe, expect, test } from "vitest";
import type { Track } from "./ir.js";
import { arcSpline } from "./spline.js";
import { evalTrack } from "./tracks.js";

/** Where a thing is that travels a spline from frame 0 to frame 100, evenly. */
function travel(points: number[][]): number[][] {
  const { at, points: on } = arcSpline(points);
  const tracks = points[0]!.map((_, axis): Track => ({ keys: [{ f: 0, v: 0 }, { f: 100, v: 1 }], curve: { at, v: on.map((p) => p[axis]!) } }));
  return Array.from({ length: 101 }, (_, f) => tracks.map((t) => evalTrack(t, f, 0)));
}
const speeds = (path: number[][]): number[] => path.slice(1).map((p, i) => Math.hypot(...p.map((v, axis) => v - path[i]![axis]!)));
const nearest = (path: number[][], point: number[]): number => Math.min(...path.map((p) => Math.hypot(...p.map((v, axis) => v - point[axis]!))));

describe("arcSpline", () => {
  test("goes through every point, from the first to the last, at one speed", () => {
    const points = [[0, 0], [50, 50], [100, 0], [300, 20], [310, 200]];
    const path = travel(points);
    expect(path[0]).toEqual([0, 0]);
    expect(path[100]).toEqual([310, 200]);
    const pace = speeds(path);
    for (const p of points) expect(nearest(path, p)).toBeLessThan(Math.max(...pace));
    expect(Math.max(...pace) / Math.min(...pace)).toBeLessThan(1.06);
  });

  test("half way through a hill of three points it is on top", () => {
    const path = travel([[0, 0], [50, 50], [100, 0]]);
    expect(path[50]![0]).toBeCloseTo(50, 6);
    expect(path[50]![1]).toBeCloseTo(50, 6);
  });

  test("has no corner anywhere, and no loop where points are close together", () => {
    const path = travel([[0, 0], [100, 0], [102, 4], [100, 100]]);
    const turns = path.slice(2).map((p, i) => {
      const [a, b] = [path[i]!, path[i + 1]!];
      const [u, v] = [[b[0]! - a[0]!, b[1]! - a[1]!], [p[0]! - b[0]!, p[1]! - b[1]!]] as [number[], number[]];
      return Math.abs(Math.atan2(u[0]! * v[1]! - u[1]! * v[0]!, u[0]! * v[0]! + u[1]! * v[1]!));
    });
    // It turns by a right angle, in total, and not by a full circle more.
    expect(turns.reduce((a, b) => a + b, 0)).toBeLessThan(2.6);
  });

  test("takes one, two, three or four numbers to a point, and two points as a straight line", () => {
    expect(travel([[0], [10]])[25]).toEqual([expect.closeTo(2.5, 9)]);
    expect(travel([[0, 0, 0], [10, 20, 30]])[50]).toEqual([5, 10, 15].map((v) => expect.closeTo(v, 9)));
    const { at, points } = arcSpline([[1, 2, 3, 4], [2, 3, 4, 5], [9, 9, 9, 9]]);
    expect(points.every((p) => p.length === 4)).toBe(true);
    expect(at).toHaveLength(points.length);
  });

  test("copes with points that are the same", () => {
    for (const points of [[[5, 5], [5, 5]], [[0, 0], [5, 5], [5, 5], [9, 0]], [[3, 3], [3, 3], [3, 3]], [[0, 0], [10, 0], [0, 0]]]) {
      const path = travel(points);
      expect(path.flat().every(Number.isFinite)).toBe(true);
      expect(path[0]).toEqual(points[0]);
      expect(path[100]).toEqual(points[points.length - 1]);
    }
  });
});
