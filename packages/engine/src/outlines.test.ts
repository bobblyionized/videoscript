import type { CellRun, ShapeSpec } from "@videoscript/lang";
import { describe, expect, it } from "vitest";
import { tucked } from "./outlines.js";

type Cells = Extract<ShapeSpec, { kind: "cells" }>;
type Rect = [x0: number, y0: number, x1: number, y1: number];

/** The cells of `#` in a picture, with those of `o` drawn over them. Any other letter is of a colour that was there before. */
function cellsOf(rows: string[], size = 10): Cells {
  const runs = (letter: string): CellRun[] => rows.flatMap((row, y) => [...row].flatMap((cell, x): CellRun[] => (cell === letter ? [[x, y, 1]] : [])));
  return { kind: "cells", size, cols: rows[0]!.length, rows: rows.length, runs: runs("#"), under: runs("o") };
}
const rects = (lines: ReturnType<typeof tucked>[number]): Rect[] => lines.map(({ points }) => {
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
});
const rimsOf = (rows: string[], size = 10): [upright: Rect[], flat: Rect[]] => tucked(cellsOf(rows, size), size / 5).map(rects) as [Rect[], Rect[]];
const inside = ([x0, y0, x1, y1]: Rect, x: number, y: number): boolean => x > x0 && x < x1 && y > y0 && y < y1;

describe("the rims of a colour below those that are drawn over it", () => {
  it("lie on both sides of an edge, two and a half texels wide, and are one along a straight edge", () => {
    expect(rimsOf(["#o", "#o"])).toEqual([[[5, 2, 15, 18]], []]);
    expect(rimsOf(["##", "oo"])).toEqual([[], [[2, 5, 18, 15]]]);
  });

  it("go round the corners where they are covered, and leave free what is empty", () => {
    // The corner of the one that is over it: both rims run on below its neighbours.
    expect(rimsOf(["##", "#o"])).toEqual([[[5, 5, 15, 18]], [[5, 5, 18, 15]]]);
    // Beside an empty cell a rim ends a texel before it.
    expect(rimsOf([" .", "#o"])).toEqual([[[5, 12, 15, 18]], []]);
    expect(rimsOf([".o", "#o"])).toEqual([[[5, 10, 15, 18]], []]);
  });

  it("are none without another colour", () => {
    expect(rimsOf(["##", "##"])).toEqual([[], []]);
    expect(tucked({ kind: "cells", size: 10, cols: 1, rows: 1, runs: [[0, 0, 1]] }, 2)).toEqual([[], []]);
  });

  it("do not lie over each other in one drawing, for a canvas adds such edges up wrongly", () => {
    let seed = 7;
    const next = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 60; n++) {
      const rows = Array.from({ length: 7 }, () => Array.from({ length: 8 }, () => "##oo.x"[Math.floor(next() * 6)]).join(""));
      const size = n % 3 === 0 ? 4 : 10;
      const at = (x: number, y: number): string => rows[Math.floor(y / size)]?.[Math.floor(x / size)] ?? ".";
      const [upright, flat] = rimsOf(rows, size);
      for (const rims of [upright, flat]) {
        rims.forEach((a, i) => rims.slice(i + 1).forEach((b) => expect(Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1])).toBe(false)));
      }
      // Never on a cell that is empty or of an earlier colour, and always across an edge.
      for (let y = 0.5; y < 7 * size; y++) for (let x = 0.5; x < 8 * size; x++) {
        const rim = [...upright, ...flat].some((r) => inside(r, x, y));
        if (rim) expect("#o").toContain(at(x, y));
      }
      rows.forEach((row, y) => [...row].forEach((cell, x) => {
        if (cell + row[x + 1] !== "#o" && cell + row[x + 1] !== "o#") return;
        expect(upright.some((r) => inside(r, (x + 1) * size, (y + 0.5) * size))).toBe(true);
      }));
    }
  });
});
