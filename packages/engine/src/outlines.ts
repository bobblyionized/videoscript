import { bend, brushOutline, shapeOutline, trimPolylines, type CellRun, type DrawLayer, type Polyline, type RGBA, type ShapeSpec, type Stroke } from "@videoscript/lang";
import type { Outlines } from "./letters.js";

/**
 * The lines that a layer is drawn along: the outline of its shape or of its
 * letters, trimmed and bent, as straight pieces, and what a stroke on them
 * covers.
 *
 * What bends a line goes by the place in the plane, so a part of a line bends
 * as it does in the whole, and a line that a trim draws does not shift while it
 * grows. It is trimmed before it is bent, and dashes and tapers are measured
 * along it as it was: drawn once more with other bends, a line still ends at
 * the same place, and its dashes do not run along it.
 */

type Cells = Extract<ShapeSpec, { kind: "cells" }>;

/** What has lines that are drawn at the same time, each from its own start: the rays of a burst, the letters of a text. */
const EACH: ReadonlySet<ShapeSpec["kind"]> = new Set<ShapeSpec["kind"]>(["glyphs", "burst"]);

/** Whether a layer is drawn along lines that are not the plain outline of what it shows. */
export const isRedrawn = ({ trim, wobble, stroke }: DrawLayer): boolean => trim !== null || wobble !== null || (stroke?.taper ?? null) !== null;

/** The lines of a layer, in pixels from the corner of its box, no farther than `tolerance` from the true ones. */
export function linesOf({ trim, wobble }: DrawLayer, shape: ShapeSpec, tolerance: number, glyphs: Outlines = {}): Polyline[] {
  let lines = shapeOutline(shape, tolerance, glyphs);
  if (trim !== null) {
    const [start, end] = trim;
    lines = EACH.has(shape.kind) ? lines.flatMap((line) => trimPolylines([line], start, end)) : trimPolylines(lines, start, end);
  }
  if (wobble === null) return lines;
  const at = shape.kind === "glyphs" ? shape.at : undefined;
  return bend(lines, wobble.amount, wobble.size, wobble.seed, tolerance, at && [at.x, at.y]);
}

/**
 * What the cells of a colour are to cover besides their own place: a rim of the cells of other colours that are drawn over
 * them, half a texel wider than one. Where two edges fall into one texel each colour covers a part of it, and what is
 * behind both would shine through as a line. The rim keeps a texel away from the sides where a cell has nothing beside it.
 */
export function tucked({ size, runs, under = [] }: Cells, texel: number): Polyline[] {
  if (under.length === 0) return [];
  const cells = (of: readonly CellRun[]): Set<string> => new Set(of.flatMap(([x, y, w]) => Array.from({ length: w }, (_, i) => `${x + i} ${y}`)));
  const [own, over] = [cells(runs), cells(under)];
  const isOwn = (x: number, y: number): boolean => own.has(`${x} ${y}`);
  const isEmpty = (x: number, y: number): boolean => !isOwn(x, y) && !over.has(`${x} ${y}`);
  const d = Math.min(1.5 * texel, size / 2);
  const rims: Polyline[] = [];
  const rim = (x0: number, y0: number, x1: number, y1: number): void => {
    if (x1 > x0 && y1 > y0) rims.push({ points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true });
  };
  for (const [from, y, w] of under) {
    for (let x = from; x < from + w; x++) {
      const [left, top, right, bottom] = [x * size, y * size, (x + 1) * size, (y + 1) * size];
      const [x0, y0] = [left + (isEmpty(x - 1, y) ? texel : 0), top + (isEmpty(x, y - 1) ? texel : 0)];
      const [x1, y1] = [right - (isEmpty(x + 1, y) ? texel : 0), bottom - (isEmpty(x, y + 1) ? texel : 0)];
      // On both sides of an edge, so that the edge itself is inside.
      if (isOwn(x - 1, y)) rim(left - d, y0, left + d, y1);
      if (isOwn(x + 1, y)) rim(right - d, y0, right + d, y1);
      if (isOwn(x, y - 1)) rim(x0, top - d, x1, top + d);
      if (isOwn(x, y + 1)) rim(x0, bottom - d, x1, bottom + d);
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        if (!isOwn(x + i, y + j) || isEmpty(x + i, y) || isEmpty(x, y + j)) continue;
        const [cx, cy] = [i < 0 ? left : right, j < 0 ? top : bottom];
        rim(cx - d, cy - d, cx + d, cy + d);
      }
    }
  }
  return rims;
}

/**
 * The areas that a stroke covers, to be filled together; null for one that the
 * canvas can draw by itself. It knows no taper, and measures the dashes of a
 * bent line along its bends.
 */
export function brushed(lines: Polyline[], { taper, cap, join, dash }: Stroke<RGBA>, width: number, tolerance: number): Polyline[] | null {
  if (taper === null && (dash === null || lines.every((line) => line.along === undefined))) return null;
  return brushOutline(lines, { width, taper: taper ?? [0, 0], cap, join, dash }, tolerance);
}
