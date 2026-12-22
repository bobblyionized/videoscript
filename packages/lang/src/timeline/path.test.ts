import { describe, expect, test } from "vitest";
import { flattenPath, parsePath, pathBounds, polylineLength, readPath } from "./path.js";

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

describe("reading path data", () => {
  const problem = (d: string): [number, string] | null => {
    const p = readPath(d).problem;
    return p && [p.at, p.why];
  };

  test("data that can be read has no problem, however tightly it is written", () => {
    for (const d of ["M0 0L10 10", "M0,0 10,10", "m-5-5.5.5.5", "M 0 0 L 1e2 -1.5E-1 z", " M0 0\n\tH10V10Z ", "M0 0C1 2 3 4 5 6S1 2 3 4Q1 2 3 4T5 6", "M0 0ZL1 1", "M 0 0, L 10 10,", "M+1+1L.5.5"]) {
      expect(problem(d), d).toBeNull();
    }
    expect(readPath("m-5-5.5.5.5").segs).toEqual([{ kind: "M", x: -5, y: -5.5 }, { kind: "L", x: -4.5, y: -5 }]);
  });
  test("an arc's flags are single digits, and what follows may touch them", () => {
    const spaced = readPath("M 0 0 A 50 50 0 0 1 100 0 A 50 50 0 1 0 -5 3");
    expect(spaced.problem).toBeNull();
    // As drawing programs write it: no space between the flags and the number after them.
    expect(readPath("M0 0A50 50 0 01100 0A50 50 0 10-5 3")).toEqual(spaced);
    expect(readPath("M0 0a50 50 0 01100 0").segs).toEqual(readPath("M 0 0 a 50 50 0 0 1 100 0").segs);
    expect(problem("M 0 0 A 50 50 0 2 1 100 0")).toEqual([16, 'an arc\'s fourth and fifth values are flags, "0" or "1"']);
  });
  test("where it stops and why", () => {
    expect(problem("M 0 0 L 10 10 X 5 5")).toEqual([14, '"X" is not a command']);
    expect(problem("M 0 0 L 10 abc")).toEqual([11, '"L" takes 2 numbers at a time, and one is missing here']);
    expect(problem("M 0 0 L 10")).toEqual([10, '"L" takes 2 numbers at a time, and one is missing here']);
    expect(problem("M 0 0 L 10,,10")).toEqual([11, '"L" takes 2 numbers at a time, and one is missing here']);
    expect(problem("M 0 0 H")).toEqual([7, '"H" takes a number, and it is missing here']);
    expect(problem("M 0 0 L 10 10 20")).toEqual([16, '"L" takes 2 numbers at a time, and one is missing here']);
    expect(problem("M 0 0 L 10 10 Z 5 5")).toEqual([16, "a command is missing before this number"]);
    expect(problem("M 0 0 L 10px 10")).toEqual([10, '"L" takes 2 numbers at a time, and one is missing here']);
    expect(problem("M 0 0 L 10 10 #")).toEqual([14, '"#" is not a command']);
    expect(problem("M 0 0 L 1e10 0")).toEqual([8, "this number is too large"]);
    expect(problem("M 0 0 L 1e999 0")).toEqual([8, "this number is too large"]);
    expect(problem("L 10 10")).toEqual([0, 'path data starts with "M"']);
    expect(problem("  10 10")).toEqual([2, 'path data starts with "M"']);
    expect(problem("not a path")).toEqual([0, 'path data starts with "M"']);
    expect(problem("")).toEqual([0, "there is no path data"]);
    expect(problem("  \n")).toEqual([0, "there is no path data"]);
  });
  test("what was complete before the problem is there, and `parsePath` gives it without a word", () => {
    const d = "M 0 0 L 10 10 L 20 oops";
    expect(readPath(d).segs).toEqual([{ kind: "M", x: 0, y: 0 }, { kind: "L", x: 10, y: 10 }]);
    expect(parsePath(d)).toEqual(readPath(d).segs);
  });
  test("whatever is in the string, every number that comes out is one, and nothing is thrown", () => {
    let seed = 7;
    const random = (n: number): number => (seed = (seed * 48271) % 2147483647) % n;
    const parts = ["M", "m", "L", "l", "H", "v", "C", "s", "Q", "t", "A", "a", "Z", "z", "0", "1", "-3.5", ".5", "1e9", "-1e9", "1e-300", "1e-160", "100", "1e999", ",", " ", " ", " ", "x", "-", ".", "e"];
    for (let i = 0; i < 4000; i++) {
      const d = "M0 0 " + Array.from({ length: 1 + random(24) }, () => parts[random(parts.length)]).join(random(2) === 0 ? " " : "");
      const { segs, problem: found } = readPath(d);
      for (const s of segs) for (const v of Object.values(s)) if (typeof v === "number") expect(Number.isFinite(v), d).toBe(true);
      if (found !== null) expect(found.at >= 0 && found.at <= d.length, d).toBe(true);
      const box = pathBounds(d);
      expect([box.x, box.y, box.w, box.h].every(Number.isFinite), d).toBe(true);
    }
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
