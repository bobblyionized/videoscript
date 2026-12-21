import { describe, expect, test } from "vitest";
import { flattenPath, pathBounds, polylineLength } from "./path.js";

describe("path bounds", () => {
  test("absolute lines", () => {
    expect(pathBounds("M 10 20 L 110 20 L 110 70 Z")).toEqual({ x: 10, y: 20, w: 100, h: 50 });
  });

  test("relative and shorthand commands", () => {
    expect(pathBounds("m 5 5 h 100 v 50 h -100 z")).toEqual({ x: 5, y: 5, w: 100, h: 50 });
  });

  test("a cubic curve is measured on the curve, not its control points", () => {
    const b = pathBounds("M0 0 C 0 100 100 100 100 0");
    expect(b.w).toBeCloseTo(100, 3);
    expect(b.h).toBeCloseTo(75, 3);
  });

  test("a circle drawn with two arcs", () => {
    const b = pathBounds("M 0 50 A 50 50 0 1 1 100 50 A 50 50 0 1 1 0 50 Z");
    expect(b.x).toBeCloseTo(0, 0);
    expect(b.y).toBeCloseTo(0, 0);
    expect(b.w).toBeCloseTo(100, 0);
    expect(b.h).toBeCloseTo(100, 0);
  });

  test("an empty or unreadable path has an empty box instead of throwing", () => {
    expect(pathBounds("")).toEqual({ x: 0, y: 0, w: 0, h: 0 });
    expect(pathBounds("not a path")).toEqual({ x: 0, y: 0, w: 0, h: 0 });
  });
});

describe("flattening", () => {
  test("straight commands keep their corners exactly", () => {
    const [line] = flattenPath("M0 0 H 100 V 100");
    expect(line!.points).toEqual([[0, 0], [100, 0], [100, 100]]);
    expect(line!.closed).toBe(false);
    expect(polylineLength(line!)).toBe(200);
  });

  test("a closed subpath counts its closing edge", () => {
    const [sq] = flattenPath("M0 0 H 100 V 100 H 0 Z");
    expect(sq!.closed).toBe(true);
    expect(polylineLength(sq!)).toBe(400);
  });

  test("a circle flattens to nearly its true circumference", () => {
    const [c] = flattenPath("M 0 50 A 50 50 0 1 1 100 50 A 50 50 0 1 1 0 50 Z");
    expect(polylineLength(c!)).toBeGreaterThan(2 * Math.PI * 50 * 0.995);
    expect(polylineLength(c!)).toBeLessThan(2 * Math.PI * 50 * 1.001);
  });

  test("each move starts a new polyline", () => {
    expect(flattenPath("M0 0 L 10 0 M 20 20 L 30 20")).toHaveLength(2);
  });

  test("bad input gives no polylines", () => {
    expect(flattenPath("")).toEqual([]);
    expect(flattenPath("nonsense")).toEqual([]);
  });
});
