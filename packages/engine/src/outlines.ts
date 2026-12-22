import { bend, brushOutline, shapeOutline, trimPolylines, type CellRun, type DrawLayer, type Polyline, type RGBA, type ShapeSpec, type Stroke } from "@videoscript/lang";
import { lettersLines, type Outlines } from "./letters.js";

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

/** The lines of a layer, in pixels from the corner of its box: no farther from the true ones than `flatness` texels, at `scale` of them to the pixel. */
export function linesOf({ trim, wobble }: DrawLayer, shape: ShapeSpec, scale: number, flatness: number, glyphs: Outlines = {}): Polyline[] {
  let lines = shape.kind === "glyphs" ? lettersLines(shape, glyphs, scale, flatness) : shapeOutline(shape, flatness / scale);
  if (trim !== null) {
    const [start, end] = trim;
    lines = EACH.has(shape.kind) ? lines.flatMap((line) => trimPolylines([line], start, end)) : trimPolylines(lines, start, end);
  }
  if (wobble === null) return lines;
  const at = "at" in shape ? shape.at : undefined;
  return bend(lines, wobble.amount, wobble.size, wobble.seed, flatness / scale, at && [at.x, at.y]);
}

/**
 * What the cells of a colour are to cover besides their own place: a rim of the cells of other colours that are drawn over
 * them. Where two edges fall into one texel each colour covers a part of it, and what is behind both would shine through as
 * a line. The rim keeps a texel away from the sides where a cell has nothing beside it. It is two and a half wide, so that
 * where three colours meet, and one of them ends a texel before the corner, the rim of another lies below that end.
 *
 * It lies on both sides of an edge, so that the edge itself is inside, and comes as the rims of the upright edges and those
 * of the flat ones, to be filled one after the other. Areas of one path that lie over each other are not what a canvas
 * is good at: in Edge up to a tenth of a texel was missing where two of them had an edge, in the middle of what both cover.
 */
export function tucked({ size, runs, under = [] }: Cells, texel: number): [upright: Polyline[], flat: Polyline[]] {
  if (under.length === 0) return [[], []];
  const cells = (of: readonly CellRun[]): Set<string> => new Set(of.flatMap(([x, y, w]) => Array.from({ length: w }, (_, i) => `${x + i} ${y}`)));
  const [own, over] = [cells(runs), cells(under)];
  const d = Math.min(2.5 * texel, size / 2);
  /** Upright edges, or flat ones as if the picture were turned over its diagonal: there `x` counts the rows. */
  const rims = (turned: boolean): Polyline[] => {
    const has = (set: Set<string>, x: number, y: number): boolean => set.has(turned ? `${y} ${x}` : `${x} ${y}`);
    /** By the line that the edges are on: at which cells along it there is one, and on which side of it the other colour lies. */
    const edges = new Map<number, Map<number, number>>();
    const add = (line: number, along: number, side: number): void => {
      const on = edges.get(line) ?? new Map<number, number>();
      edges.set(line, on.set(along, side));
    };
    for (const [from, row, w] of under) {
      for (let column = from; column < from + w; column++) {
        const [x, y] = turned ? [row, column] : [column, row];
        if (has(own, x - 1, y)) add(x, y, x);
        if (has(own, x + 1, y)) add(x + 1, y, x);
      }
    }
    /** How far a rim runs on along its line into the cells at `y`, between which there is no edge. `side` is where the other colour lay. */
    const past = (line: number, side: number, y: number): number => {
      const isEmpty = (x: number): boolean => !has(own, x, y) && !has(over, x, y);
      if (isEmpty(side)) return -texel;
      return isEmpty(side === line ? line - 1 : line) ? 0 : d;
    };
    const out: Polyline[] = [];
    for (const [line, on] of edges) {
      for (const [first, side] of on) {
        if (on.has(first - 1)) continue;
        let last = first;
        while (on.has(last + 1)) last++;
        const [a, b] = [first * size - past(line, side, first - 1), (last + 1) * size + past(line, on.get(last)!, last + 1)];
        const [l, r] = [line * size - d, line * size + d];
        if (b > a) out.push({ points: turned ? [[a, l], [b, l], [b, r], [a, r]] : [[l, a], [r, a], [r, b], [l, b]], closed: true });
      }
    }
    return out;
  };
  return [rims(false), rims(true)];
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
