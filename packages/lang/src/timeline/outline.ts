import type { ShapeSpec } from "./ir.js";
import { flattenPath, pathBounds, polylineLength, type Polyline } from "./path.js";

/**
 * The outline of a shape as polylines, and the part of an outline between two
 * fractions of its length. `trim` draws that part.
 *
 * An outline is in the shape's own box (the one `shapeBox` measures), with the
 * box's top left corner at the origin and Y running down. Where an outline
 * starts and which way it runs decide what a trim shows first, so they are
 * fixed: a rect starts at its top left corner (a rounded one at the left end of
 * its top edge), an ellipse, a polygon and a star at the top, a line and a path
 * where they are written to start. Every closed shape runs clockwise on screen.
 */

/** Sides of a polygon, or points of a star, beyond which nobody could tell: the outline is a circle by then. */
const MAX_VERTICES = 512;

/**
 * Two points this close are one point. Where a flattened curve meets the next
 * command its last point can differ from the written one in the sixteenth
 * digit; left in, that is an edge with no length and no direction.
 */
const SAME_POINT = 1e-9;

const same = (a: [number, number], b: [number, number]): boolean => Math.abs(a[0] - b[0]) <= SAME_POINT && Math.abs(a[1] - b[1]) <= SAME_POINT;

const finite = (...values: number[]): boolean => values.every(Number.isFinite);

/**
 * The edge around the cells of a picture in rows, all of them together: there is no line where two of them meet. What is
 * in it lies on the right of the way it runs, so that a hole is left free by the nonzero rule. Two cells that only touch at
 * a corner are apart.
 */
function cellsOutline({ size, runs, cols, rows }: Extract<ShapeSpec, { kind: "cells" }>): Polyline[] {
  if (!finite(size, cols, rows)) return [];
  const width = cols + 1;
  const full = new Set<number>();
  for (const [x, y, w] of runs) for (let i = 0; i < w; i++) full.add(y * width + x + i);
  const has = (x: number, y: number): boolean => x >= 0 && x < cols && full.has(y * width + x);
  /** The edges that begin at each corner of the grid, by their ways: 0 to the right, 1 down, 2 to the left, 3 up. */
  const edges = new Map<number, boolean[]>();
  const add = (x: number, y: number, way: number): void => {
    const at = y * width + x;
    const own = edges.get(at) ?? [];
    own[way] = true;
    edges.set(at, own);
  };
  for (const cell of full) {
    const [x, y] = [cell % width, Math.floor(cell / width)];
    if (!has(x, y - 1)) add(x, y, 0);
    if (!has(x + 1, y)) add(x + 1, y, 1);
    if (!has(x, y + 1)) add(x + 1, y + 1, 2);
    if (!has(x - 1, y)) add(x, y + 1, 3);
  }
  const step = [1, width, -1, -width];
  const lines: Polyline[] = [];
  for (const start of edges.keys()) {
    for (;;) {
      const first = edges.get(start)!.findIndex(Boolean);
      if (first < 0) break;
      const points: [number, number][] = [];
      let [at, way, before] = [start, first, -1];
      while (way >= 0) {
        edges.get(at)![way] = false;
        if (way !== before) points.push([(at % width) * size, Math.floor(at / width) * size]);
        before = way;
        at += step[way]!;
        // Where two cells touch, the turn to the right stays with the one it is on.
        const on = edges.get(at)!;
        const right = (before + 1) % 4;
        way = at === start && right === first ? -1 : ([right, before, (before + 3) % 4].find((next) => on[next]) ?? -1);
      }
      // It may have begun in the middle of a side.
      if (before === first) points.shift();
      lines.push({ points, closed: true });
    }
  }
  return lines;
}

/** `count` points on circles about (r, r), starting at the top and running clockwise; `radius(i)` is the circle point `i` is on. */
function ring(count: number, r: number, radius: (i: number) => number): Polyline {
  const points: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / count;
    points.push([r + radius(i) * Math.cos(angle), r + radius(i) * Math.sin(angle)]);
  }
  return { points, closed: true };
}

/**
 * A flattened polyline without its doubled points: none that repeats the one
 * before it, and, when it is closed, no last point that is the first again.
 */
function tidy(line: Polyline): Polyline {
  const points = line.points.filter((p, i) => i === 0 || !same(p, line.points[i - 1]!));
  if (line.closed && points.length > 2 && same(points[0]!, points[points.length - 1]!)) points.pop();
  return { points, closed: line.closed };
}

const shifted = (line: Polyline, dx: number, dy: number): Polyline =>
  dx === 0 && dy === 0 ? line : { points: line.points.map(([x, y]) => [x + dx, y + dy] as [number, number]), closed: line.closed };

/**
 * The outline of a shape as polylines, in the shape's box with the origin at
 * the box's top left. Curves are split until they are within `tolerance`
 * pixels of the true curve. For letters, `glyphs` is the table that has their
 * outlines (`Timeline.glyphs`); they come one after another as they are read,
 * each with its holes after it as the font has them.
 *
 * A shape with nothing to outline (an unreadable path, a polygon with fewer
 * than three sides, a size that is not a number) gives no polylines; nothing
 * here throws.
 */
export function shapeOutline(shape: ShapeSpec, tolerance = 0.25, glyphs: Readonly<Record<string, string>> = {}): Polyline[] {
  switch (shape.kind) {
    case "rect": {
      const { w, h } = shape;
      if (!finite(w, h)) return [];
      const r = Math.min(Number.isFinite(shape.radius) ? Math.max(0, shape.radius) : 0, Math.abs(w) / 2, Math.abs(h) / 2);
      if (!(r > 0)) return [{ points: [[0, 0], [w, 0], [w, h], [0, h]], closed: true }];
      // From the left end of the top edge, clockwise. Sweep flag 1 is clockwise with Y down.
      const d = `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} `
        + `H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
      return flattenPath(d, tolerance).map(tidy);
    }
    case "ellipse": {
      const rx = shape.w / 2;
      const ry = shape.h / 2;
      if (!finite(rx, ry)) return [];
      // Four quarter arcs from the top, clockwise.
      const d = `M ${rx} 0 A ${rx} ${ry} 0 0 1 ${2 * rx} ${ry} A ${rx} ${ry} 0 0 1 ${rx} ${2 * ry} `
        + `A ${rx} ${ry} 0 0 1 0 ${ry} A ${rx} ${ry} 0 0 1 ${rx} 0 Z`;
      return flattenPath(d, tolerance).map(tidy);
    }
    case "poly": {
      const sides = Math.min(MAX_VERTICES, Math.floor(shape.sides));
      if (!(sides >= 3) || !finite(shape.r)) return [];
      return [ring(sides, shape.r, () => shape.r)];
    }
    case "star": {
      const points = Math.min(MAX_VERTICES, Math.floor(shape.points));
      if (!(points >= 2) || !finite(shape.r, shape.inner)) return [];
      // Outer and inner vertices alternate, an outer one first, at the top.
      return [ring(2 * points, shape.r, (i) => (i % 2 === 0 ? shape.r : shape.inner))];
    }
    case "burst": {
      const { inner, outer } = shape;
      const count = Math.min(MAX_VERTICES, Math.floor(shape.count));
      if (!(count >= 1) || !finite(inner, outer)) return [];
      const middle = Math.max(inner, outer);
      return Array.from({ length: count }, (_, i): Polyline => {
        const way = -Math.PI / 2 + (i * 2 * Math.PI) / count;
        const at = (far: number): [number, number] => [middle + far * Math.cos(way), middle + far * Math.sin(way)];
        return { points: [at(inner), at(outer)], closed: false };
      });
    }
    case "cells":
      return cellsOutline(shape);
    case "line": {
      const { x1, y1, x2, y2 } = shape;
      if (!finite(x1, y1, x2, y2)) return [];
      const left = Math.min(x1, x2);
      const top = Math.min(y1, y2);
      return [{ points: [[x1 - left, y1 - top], [x2 - left, y2 - top]], closed: false }];
    }
    case "path": {
      const box = pathBounds(shape.d);
      return flattenPath(shape.d, tolerance).map((line) => shifted(tidy(line), -box.x, -box.y)).filter((line) => line.points.length > 1);
    }
    case "glyphs": {
      const k = shape.size / 1000;
      if (!(k > 0) || !finite(k)) return [];
      const drawn = new Map<string, Polyline[]>();
      return shape.glyphs.flatMap(({ g, x, y }) => {
        if (!finite(x, y)) return [];
        let lines = drawn.get(g);
        if (lines === undefined) drawn.set(g, (lines = flattenPath(glyphs[g] ?? "", tolerance / k).map(tidy)));
        return lines.map((line) => ({ points: line.points.map(([px, py]) => [x + px * k, y + py * k] as [number, number]), closed: line.closed }));
      });
    }
  }
}

/** The points of a polyline from `from` to `to` along it, both measured from its start and inside its length. */
function between(line: Polyline, from: number, to: number): Polyline | null {
  // A closed polyline runs on from its last point back to its first.
  const path = line.closed ? [...line.points, line.points[0]!] : line.points;
  const points: [number, number][] = [];
  const add = (x: number, y: number): void => {
    const last = points[points.length - 1];
    if (!last || !same(last, [x, y])) points.push([x, y]);
  };
  let walked = 0;
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1]!;
    const [x1, y1] = path[i]!;
    const length = Math.hypot(x1 - x0, y1 - y0);
    const start = walked;
    walked += length;
    if (!(length > 0) || walked < from) continue;
    if (start > to) break;
    // The part of this edge inside the range, as fractions of the edge.
    const t0 = Math.max(0, (from - start) / length);
    const t1 = Math.min(1, (to - start) / length);
    add(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0);
    add(x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1);
  }
  return points.length > 1 ? { points, closed: false } : null;
}

/**
 * The part of an outline between two fractions of its length. `start` and
 * `end` are 0..1 of the total length of all the polylines, taken in order, and
 * may come either way round; they are clamped to the outline.
 *
 * A piece is always open, whatever it was cut from. A polyline that lies
 * wholly inside the range is returned as it is, so the whole range gives the
 * outline back unchanged and a closed shape stays closed. An empty range, an
 * outline with no length, or a number that is not one gives nothing.
 */
export function trimPolylines(lines: Polyline[], start: number, end: number): Polyline[] {
  if (Number.isNaN(start) || Number.isNaN(end)) return [];
  const lo = Math.min(1, Math.max(0, Math.min(start, end)));
  const hi = Math.min(1, Math.max(0, Math.max(start, end)));
  if (!(hi > lo)) return [];
  const lengths = lines.map(polylineLength);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (!(total > 0) || !Number.isFinite(total)) return [];

  const from = lo * total;
  const to = hi * total;
  const out: Polyline[] = [];
  let before = 0;
  lines.forEach((line, i) => {
    const length = lengths[i]!;
    const a = from - before;
    const b = to - before;
    before += length;
    if (!(length > 0) || b <= 0 || a >= length) return;
    if (a <= 0 && b >= length) {
      out.push(line);
      return;
    }
    const piece = between(line, Math.max(0, a), Math.min(length, b));
    if (piece) out.push(piece);
  });
  return out;
}
