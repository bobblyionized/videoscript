/**
 * The straight edges that go over a layer and uncover it, or take it away: from
 * how far they are to the half planes that it is cut by.
 *
 * recipe.ts puts them on the layers of a frame, in the coordinates of the
 * layer's own picture; the engine cuts by them where it draws that.
 */
import type { Layer, Mat4 } from "./ir.js";
import { transformPoint } from "./mat.js";
import type { Box } from "./path.js";

/** A half plane, in the pixels of a layer from its box's left and top: what is seen has `x * px + y * py <= d`, and (x, y) is as long as 1. */
export interface Edge {
  x: number;
  y: number;
  d: number;
}

const RAD = Math.PI / 180;
/** Far below what can be seen, and no zero with a sign: a recipe is a key. */
const clean = (v: number): number => Math.round(v * 1e9) / 1e9 + 0;

/** From where to where a box reaches in a direction, with `reach` more on every side. */
function across({ x, y, w, h }: Box, [cos, sin]: readonly [number, number], reach: number): [number, number] {
  const at = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([px, py]) => px! * cos + py! * sin);
  return [Math.min(...at) - reach, Math.max(...at) + reach];
}

/**
 * The edges of a layer whose `box` they go across, when the first is `into` of its way and the second `out` of its own, 0 to 1;
 * null when neither is on its way, and "nothing" when nothing of the layer is seen. `reach` is how far there is something to
 * be seen past the box.
 */
export function edgesAt(wipe: NonNullable<Layer["wipe"]>, into: number, out: number, box: Box, reach = 0): Edge[] | "nothing" | null {
  if (into <= 0 || out >= 1) return "nothing";
  const edges: Edge[] = [];
  const line = (degrees: number, p: number, side: 1 | -1): number => {
    const way = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)] as const;
    const [lo, hi] = across(box, way, reach);
    const d = lo + p * (hi - lo);
    edges.push({ x: clean(side * way[0]), y: clean(side * way[1]), d: clean(side * d) });
    return d;
  };
  const first = into < 1 ? line(wipe.in, into, 1) : null;
  const second = out > 0 ? line(wipe.out, out, -1) : null;
  if (first !== null && second !== null && wipe.in === wipe.out && second >= first) return "nothing";
  return edges.length === 0 ? null : edges;
}

/** The same edges on another plane, that `to` takes the layer's own to and that is looked at from `distance` before the point (x, y) on it. */
export function edgesOn(edges: readonly Edge[], to: Mat4, { x, y, distance }: { x: number; y: number; distance: number }): Edge[] {
  const seen = (px: number, py: number): readonly [number, number] => {
    const p = transformPoint(to, [px, py, 0]);
    const near = distance / (distance + p[2]);
    return [x + (p[0] - x) * near, y + (p[1] - y) * near];
  };
  return edges.map((edge) => {
    // Two points of the line, and one on the side that is seen.
    const [ax, ay] = [edge.x * edge.d, edge.y * edge.d];
    const [a, b, c] = [seen(ax, ay), seen(ax - 100 * edge.y, ay + 100 * edge.x), seen(ax - edge.x, ay - edge.y)];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dy);
    // Of a plane that is seen edge on there is nothing to cut.
    if (!(long > 0) || !Number.isFinite(long)) return edge;
    let [nx, ny] = [dy / long, -dx / long];
    if ((c[0] - a[0]) * nx + (c[1] - a[1]) * ny > 0) [nx, ny] = [-nx, -ny];
    return { x: clean(nx), y: clean(ny), d: clean(nx * a[0] + ny * a[1]) };
  });
}
