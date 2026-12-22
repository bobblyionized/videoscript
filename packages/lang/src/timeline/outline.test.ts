import { describe, expect, test } from "vitest";
import type { ShapeSpec } from "./ir.js";
import { shapeOutline, trimPolylines } from "./outline.js";
import { polylineLength, type Polyline } from "./path.js";
import { shapeBox } from "./placement.js";

const rect = (w: number, h: number, radius = 0): ShapeSpec => ({ kind: "rect", w, h, radius });

/** The smallest and largest x and y of every point of an outline. */
function extent(lines: Polyline[]): { x0: number; y0: number; x1: number; y1: number } {
  const xs = lines.flatMap((l) => l.points.map((p) => p[0]));
  const ys = lines.flatMap((l) => l.points.map((p) => p[1]));
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

test("outlines", () => {
  const [r] = shapeOutline({ kind: "rect", w: 100, h: 50, radius: 0 });
  expect(r).toEqual({ points: [[0, 0], [100, 0], [100, 50], [0, 50]], closed: true });
  const [c] = shapeOutline({ kind: "ellipse", w: 100, h: 100 });
  expect(polylineLength(c!)).toBeCloseTo(Math.PI * 100, 0);
  expect(shapeOutline({ kind: "star", points: 5, r: 50, inner: 20 })[0]!.points).toHaveLength(10);
  expect(shapeOutline({ kind: "poly", sides: 6, r: 50 })[0]!.points).toHaveLength(6);
});

test("trim cuts by length", () => {
  const line = [{ points: [[0, 0], [100, 0]] as [number, number][], closed: false }];
  expect(trimPolylines(line, 0.25, 0.75)).toEqual([{ points: [[25, 0], [75, 0]], closed: false }]);
  const half = trimPolylines(shapeOutline({ kind: "rect", w: 100, h: 50, radius: 0 }), 0, 0.5);
  expect(half).toEqual([{ points: [[0, 0], [100, 0], [100, 50]], closed: false }]);
  expect(trimPolylines(line, 0.5, 0.5)).toEqual([]);
});

describe("the outline of a burst", () => {
  test("is a line for each ray, evenly around the middle, the first one up", () => {
    const rays = shapeOutline({ kind: "burst", count: 4, inner: 10, outer: 50 });
    const at = [[[50, 40], [50, 0]], [[60, 50], [100, 50]], [[50, 60], [50, 100]], [[40, 50], [0, 50]]];
    expect(rays.map((r) => r.points.map((p) => p.map((v) => Math.round(v * 1e6) / 1e6 + 0)))).toEqual(at);
    expect(rays.every((r) => !r.closed)).toBe(true);
  });
  test("runs inwards when it begins outside, and is nothing without lines", () => {
    expect(shapeOutline({ kind: "burst", count: 1, inner: 50, outer: 10 })[0]!.points).toEqual([[50, 0], [50, 40]]);
    for (const [count, inner] of [[0, 5], [NaN, 5], [3, NaN]] as const) expect(shapeOutline({ kind: "burst", count, inner, outer: 9 })).toEqual([]);
  });
});

describe("the outline of cells", () => {
  const cells = (...rows: string[]): ShapeSpec => ({
    kind: "cells", size: 10, cols: Math.max(0, ...rows.map((r) => r.length)), rows: rows.length,
    runs: rows.flatMap((row, y) => [...row.matchAll(/#+/g)].map((m): [number, number, number] => [m.index, y, m[0].length])),
  });
  const area = ({ points }: Polyline): number => points.reduce((sum, [x, y], i) => sum + (x * points[(i + 1) % points.length]![1] - points[(i + 1) % points.length]![0] * y) / 2, 0);

  test("goes round all that hang together, without a line between them", () => {
    expect(shapeOutline(cells("##", "##"))).toEqual([{ points: [[0, 0], [20, 0], [20, 20], [0, 20]], closed: true }]);
    expect(shapeOutline(cells("#.", "##"))).toEqual([{ points: [[0, 0], [10, 0], [10, 10], [20, 10], [20, 20], [0, 20]], closed: true }]);
  });
  test("keeps apart what only touches at a corner", () => {
    for (const picture of [["#.", ".#"], [".#", "#."]]) {
      const outline = shapeOutline(cells(...picture));
      expect(outline.map((l) => l.points.length)).toEqual([4, 4]);
      expect(outline.map(area)).toEqual([100, 100]);
    }
  });
  test("runs the other way round a hole, which begins with a corner", () => {
    const outline = shapeOutline(cells("####", "#..#", "####"));
    expect(outline.map(area)).toEqual([1200, -200]);
    expect(outline[1]!.points).toHaveLength(4);
  });
  test("has the area of its cells, whatever they are, and is nothing for none", () => {
    for (let seed = 1; seed <= 20; seed++) {
      let n = seed;
      const rows = Array.from({ length: 9 }, () => Array.from({ length: 11 }, () => ((n = (n * 48271) % 2147483647) % 5 < 3 ? "#" : ".")).join(""));
      const outline = shapeOutline(cells(...rows));
      expect(outline.reduce((sum, l) => sum + area(l), 0)).toBe(100 * rows.join("").replaceAll(".", "").length);
      // Every point is a corner.
      for (const { points } of outline) points.forEach(([x, y], i) => {
        const [[ax, ay], [bx, by]] = [points.at(i - 1)!, points[(i + 1) % points.length]!];
        expect((x - ax) * (by - y) - (bx - x) * (y - ay)).not.toBe(0);
      });
    }
    expect(shapeOutline(cells())).toEqual([]);
    expect(shapeOutline(cells("..", ""))).toEqual([]);
  });
});

describe("shapeOutline", () => {
  test("every outline lies in the shape's box, with the box's top left at the origin", () => {
    const shapes: ShapeSpec[] = [
      rect(100, 50),
      rect(100, 50, 20),
      { kind: "ellipse", w: 120, h: 60 },
      { kind: "poly", sides: 3, r: 40 },
      { kind: "poly", sides: 8, r: 40 },
      { kind: "star", points: 5, r: 50, inner: 20 },
      { kind: "line", x1: 30, y1: 80, x2: 130, y2: 20 },
      { kind: "path", d: "M 10 20 L 110 20 L 60 120 Z" },
      { kind: "path", d: "M -50 0 C -50 100 50 100 50 0" },
    ];
    for (const shape of shapes) {
      const box = shapeBox(shape);
      const e = extent(shapeOutline(shape));
      const label = JSON.stringify(shape);
      expect(e.x0, label).toBeGreaterThanOrEqual(-1e-6);
      expect(e.y0, label).toBeGreaterThanOrEqual(-1e-6);
      expect(e.x1, label).toBeLessThanOrEqual(box.w + 1e-6);
      expect(e.y1, label).toBeLessThanOrEqual(box.h + 1e-6);
    }
  });

  test("letters are the outlines of the table, each at its size and in its place", () => {
    const glyphs = { box: "M100 0L500 0L500-700L100-700Z", ring: "M0 0L600 0L600-600L0-600ZM100-100L100-500L500-500L500-100Z", dot: "M0 0Q50 0 50-50Z", odd: "M 0 0 L wrong" };
    const letters = (...list: [string, number, number][]): ShapeSpec => ({ kind: "glyphs", size: 100, w: 300, h: 120, glyphs: list.map(([g, x, y]) => ({ g, x, y })) });
    expect(shapeOutline(letters(["box", 0, 90], ["box", 60, 90.5]), 0.25, glyphs)).toEqual([
      { points: [[10, 90], [50, 90], [50, 20], [10, 20]], closed: true },
      { points: [[70, 90.5], [110, 90.5], [110, 20.5], [70, 20.5]], closed: true },
    ]);
    // A hole is a line of its own, right after the one it is in.
    expect(shapeOutline(letters(["ring", 0, 90], ["box", 60, 90]), 0.25, glyphs).map((l) => l.points[0])).toEqual([[0, 90], [10, 80], [70, 90]]);
    // The tolerance is in pixels, whatever the size of the letters.
    const turns = (size: number): number => shapeOutline({ ...letters(["dot", 0, 0]), size } as ShapeSpec, 0.25, glyphs)[0]!.points.length;
    expect(turns(10_000)).toBeGreaterThan(turns(100));
    // What there is no outline for draws nothing, and the rest is drawn.
    expect(shapeOutline(letters(["gone", 0, 0], ["odd", 0, 0], ["box", Number.NaN, 0], ["box", 0, 90]), 0.25, glyphs)).toHaveLength(1);
    expect(shapeOutline(letters(["box", 0, 90]))).toEqual([]);
    expect(shapeOutline({ ...letters(["box", 0, 90]), size: Number.NaN } as ShapeSpec, 0.25, glyphs)).toEqual([]);
  });

  test("a rounded rect starts on its top edge and runs clockwise", () => {
    const [r] = shapeOutline(rect(100, 50, 20));
    expect(r!.closed).toBe(true);
    expect(r!.points[0]).toEqual([20, 0]);
    expect(r!.points[1]).toEqual([80, 0]);
    // Two straight runs of 60 and of 10, and four quarter circles of radius 20.
    expect(polylineLength(r!)).toBeCloseTo(2 * 60 + 2 * 10 + 2 * Math.PI * 20, 0);
    const e = extent([r!]);
    expect(e.x0).toBeCloseTo(0, 9);
    expect(e.y0).toBeCloseTo(0, 9);
    expect(e.x1).toBeCloseTo(100, 9);
    expect(e.y1).toBeCloseTo(50, 9);
    // The seam is not doubled: the last point is not the first again.
    expect(r!.points[r!.points.length - 1]).not.toEqual(r!.points[0]);
  });

  test("no edge of an outline is without length", () => {
    // A pill and a circle written as a rect have straight runs of no length between their arcs,
    // and every arc ends a rounding error away from where the next command starts.
    const shapes: ShapeSpec[] = [
      rect(100, 40, 20),
      rect(100, 100, 50),
      rect(100, 50, 20),
      { kind: "ellipse", w: 120, h: 60 },
      { kind: "path", d: "M 0 50 A 50 50 0 0 1 100 50 L 100 50 Z" },
      { kind: "path", d: "M 0 0 L 0 0 L 40 0 L 40 0 L 40 30 Z" },
    ];
    for (const shape of shapes) {
      for (const line of shapeOutline(shape)) {
        const path = line.closed ? [...line.points, line.points[0]!] : line.points;
        for (let i = 1; i < path.length; i++) {
          const length = Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
          expect(length, `${JSON.stringify(shape)} edge ${i}`).toBeGreaterThan(1e-6);
        }
      }
    }
  });

  test("a radius larger than the rect allows is cut down to half the short side", () => {
    const [pill] = shapeOutline(rect(100, 40, 500));
    expect(polylineLength(pill!)).toBeCloseTo(2 * 60 + 2 * Math.PI * 20, 0);
    // A negative radius is no radius.
    expect(shapeOutline(rect(100, 50, -5))).toEqual(shapeOutline(rect(100, 50)));
  });

  test("an ellipse starts at the top and runs clockwise", () => {
    const [e] = shapeOutline({ kind: "ellipse", w: 120, h: 60 });
    expect(e!.closed).toBe(true);
    expect(e!.points[0]).toEqual([60, 0]);
    // A quarter of the way round it is at the right-hand end.
    const quarter = trimPolylines([e!], 0, 0.25)[0]!;
    const last = quarter.points[quarter.points.length - 1]!;
    expect(last[0]).toBeCloseTo(120, 0);
    expect(last[1]).toBeCloseTo(30, 0);
    expect(extent([e!]).x1).toBeCloseTo(120, 6);
    expect(extent([e!]).y1).toBeCloseTo(60, 6);
  });

  test("a finer tolerance gives more points and a length nearer the true one", () => {
    const circle: ShapeSpec = { kind: "ellipse", w: 100, h: 100 };
    const coarse = shapeOutline(circle, 2)[0]!;
    const fine = shapeOutline(circle, 0.01)[0]!;
    expect(fine.points.length).toBeGreaterThan(coarse.points.length);
    expect(Math.abs(polylineLength(fine) - Math.PI * 100)).toBeLessThan(Math.abs(polylineLength(coarse) - Math.PI * 100));
  });

  test("a polygon and a star have a vertex at the top", () => {
    const [hex] = shapeOutline({ kind: "poly", sides: 6, r: 50 });
    expect(hex!.closed).toBe(true);
    expect(hex!.points[0]![0]).toBeCloseTo(50, 9);
    expect(hex!.points[0]![1]).toBeCloseTo(0, 9);
    // Clockwise on screen: the second vertex is to the right of the first and below it.
    expect(hex!.points[1]![0]).toBeCloseTo(50 + 50 * Math.cos(Math.PI / 6), 9);
    expect(hex!.points[1]![1]).toBeCloseTo(25, 9);
    expect(polylineLength(hex!)).toBeCloseTo(6 * 50, 6);

    const [star] = shapeOutline({ kind: "star", points: 5, r: 50, inner: 20 });
    expect(star!.closed).toBe(true);
    expect(star!.points[0]![0]).toBeCloseTo(50, 9);
    expect(star!.points[0]![1]).toBeCloseTo(0, 9);
    // Outer and inner vertices alternate.
    star!.points.forEach((p, i) => expect(Math.hypot(p[0] - 50, p[1] - 50)).toBeCloseTo(i % 2 === 0 ? 50 : 20, 9));
  });

  test("a line and a path are moved so that their bounds start at the origin", () => {
    expect(shapeOutline({ kind: "line", x1: 30, y1: 80, x2: 130, y2: 20 })).toEqual([{ points: [[0, 60], [100, 0]], closed: false }]);
    expect(shapeOutline({ kind: "line", x1: 0, y1: 0, x2: 160, y2: 0 })).toEqual([{ points: [[0, 0], [160, 0]], closed: false }]);
    expect(shapeOutline({ kind: "path", d: "M 10 20 L 110 20 L 60 120 Z" })).toEqual([{ points: [[0, 0], [100, 0], [50, 100]], closed: true }]);
    // Two subpaths stay two polylines, the second open.
    const two = shapeOutline({ kind: "path", d: "M 10 10 H 30 V 30 Z M 50 10 L 70 30" });
    expect(two).toEqual([
      { points: [[0, 0], [20, 0], [20, 20]], closed: true },
      { points: [[40, 0], [60, 20]], closed: false },
    ]);
  });

  test("a shape with nothing to outline gives no polylines instead of throwing", () => {
    const empty: ShapeSpec[] = [
      { kind: "path", d: "" },
      { kind: "path", d: "not a path" },
      { kind: "poly", sides: 2, r: 50 },
      { kind: "poly", sides: Number.NaN, r: 50 },
      { kind: "poly", sides: 6, r: Number.NaN },
      { kind: "star", points: 0, r: 50, inner: 20 },
      { kind: "star", points: 5, r: Number.POSITIVE_INFINITY, inner: 20 },
      rect(Number.NaN, 50),
      rect(100, Number.POSITIVE_INFINITY),
      { kind: "ellipse", w: Number.NaN, h: 10 },
      { kind: "line", x1: 0, y1: 0, x2: Number.NaN, y2: 0 },
    ];
    for (const shape of empty) expect(shapeOutline(shape), JSON.stringify(shape)).toEqual([]);
  });

  test("a huge number of sides is capped, so an outline is never enormous", () => {
    const [many] = shapeOutline({ kind: "poly", sides: 1e9, r: 50 });
    expect(many!.points.length).toBeLessThanOrEqual(1024);
    expect(many!.points.length).toBeGreaterThan(100);
  });

  test("a fractional count is rounded down", () => {
    expect(shapeOutline({ kind: "poly", sides: 5.9, r: 50 })[0]!.points).toHaveLength(5);
    expect(shapeOutline({ kind: "star", points: 4.5, r: 50, inner: 20 })[0]!.points).toHaveLength(8);
  });
});

describe("trimPolylines", () => {
  const square = shapeOutline(rect(100, 100));
  const open = (points: [number, number][]): Polyline => ({ points, closed: false });

  test("the whole range gives the outline back unchanged, still closed", () => {
    expect(trimPolylines(square, 0, 1)).toEqual(square);
    expect(trimPolylines(square, -3, 7)).toEqual(square);
  });

  test("a cut can end inside the closing edge of a closed outline", () => {
    // 400 long: 87.5% is half way up the left side, which is the closing edge.
    expect(trimPolylines(square, 0.5, 0.875)).toEqual([open([[100, 100], [0, 100], [0, 50]])]);
    // A cut that reaches the very end comes back to the first point, but is a piece, not a loop.
    expect(trimPolylines(square, 0.75, 1)).toEqual([open([[0, 100], [0, 0]])]);
  });

  test("a cut inside one edge has just its two ends", () => {
    expect(trimPolylines(square, 0.05, 0.2)).toEqual([open([[20, 0], [80, 0]])]);
  });

  test("the range is measured over all polylines together, in order", () => {
    const lines = [open([[0, 0], [100, 0]]), open([[0, 50], [300, 50]])];
    // 400 in all: 12.5% to 50% is the last half of the first line and the first third of the second.
    expect(trimPolylines(lines, 0.125, 0.5)).toEqual([open([[50, 0], [100, 0]]), open([[0, 50], [100, 50]])]);
    // A range that misses a polyline leaves it out.
    expect(trimPolylines(lines, 0.5, 1)).toEqual([open([[100, 50], [300, 50]])]);
    expect(trimPolylines(lines, 0, 0.25)).toEqual([lines[0]]);
  });

  test("start and end may come in either order", () => {
    const line = [open([[0, 0], [100, 0]])];
    expect(trimPolylines(line, 0.75, 0.25)).toEqual(trimPolylines(line, 0.25, 0.75));
  });

  test("the range is clamped to the outline", () => {
    const line = [open([[0, 0], [100, 0]])];
    expect(trimPolylines(line, -1, 0.5)).toEqual([open([[0, 0], [50, 0]])]);
    expect(trimPolylines(line, 0.5, 9)).toEqual([open([[50, 0], [100, 0]])]);
  });

  test("the length of a piece is its share of the whole", () => {
    const circle = shapeOutline({ kind: "ellipse", w: 100, h: 100 });
    const total = polylineLength(circle[0]!);
    const piece = trimPolylines(circle, 0.2, 0.55);
    expect(piece).toHaveLength(1);
    expect(polylineLength(piece[0]!)).toBeCloseTo(0.35 * total, 6);
  });

  test("nothing to cut gives nothing, and bad numbers never throw", () => {
    expect(trimPolylines([], 0, 0.5)).toEqual([]);
    expect(trimPolylines(square, 0, 0)).toEqual([]);
    expect(trimPolylines(square, 1, 1)).toEqual([]);
    expect(trimPolylines(square, Number.NaN, 0.5)).toEqual([]);
    expect(trimPolylines(square, 0, Number.NaN)).toEqual([]);
    // An outline with no length has no part to show.
    expect(trimPolylines([open([[5, 5], [5, 5]])], 0, 0.5)).toEqual([]);
  });

  test("the input is not changed", () => {
    const before = JSON.stringify(square);
    trimPolylines(square, 0.1, 0.9);
    expect(JSON.stringify(square)).toBe(before);
  });
});
