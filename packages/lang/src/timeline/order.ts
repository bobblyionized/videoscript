import type { Mat4 } from "./ir.js";
import { multiply, transformPoint, type Vec3 } from "./mat.js";

/**
 * Draw order for the layers of one frame.
 *
 * Layers are flat, so each lies in a plane. The rule a person expects is:
 * what is behind is drawn first, and layers in the same plane are drawn in the
 * order they are written. Sorting by distance from the camera gets the second
 * half wrong as soon as a group tilts or the camera orbits, because the layers
 * on a tilted card are all at different distances.
 *
 * So the order is decided pair by pair, from the planes:
 *   - a layer whose corners are all on the far side of another's plane is behind it;
 *   - layers in one plane, and a layer that sits on another's plane, keep source order;
 *   - pairs that never overlap on screen put no order on each other.
 * Whatever the planes leave open is far to near, as before.
 */

/** What the ordering needs to know about one layer. */
export interface OrderItem {
  /** Box coordinates to world, as in the recipe. */
  model: Mat4;
  width: number;
  height: number;
  ax: number;
  ay: number;
  /** How far ink may reach past the box, in box pixels: stroke, shadow, or a guess at a text's size. */
  reach: number;
  /** Distance of the layer's position in front of the camera. */
  depth: number;
  /** Place in the source. */
  order: number;
}

/** Distances below this, in pixels, count as lying on a plane. */
const ON = 1e-4;
/** Depths this close count as equal, so source order decides. */
const SAME_DEPTH = 1e-6;
/** A corner nearer the camera than this cannot be projected, so the layer may be anywhere on screen. */
const NEAR = 1;

const FRONT = 1;
const BEHIND = 2;
const ON_PLANE = 3;
const ACROSS = 4;

interface Flat {
  item: OrderItem;
  /** The four corners of the box, in view space. */
  corners: Vec3[];
  /** The layer's position, in view space. */
  pos: Vec3;
  /** Unit normal of the plane, turned toward the camera; null when the layer has no plane or is seen edge-on. */
  normal: Vec3 | null;
  /** Bounds on screen as [left, top, right, bottom] in view-ray units; null when they cannot be known. */
  bounds: [number, number, number, number] | null;
}

function describe(item: OrderItem, view: Mat4): Flat {
  const vm = multiply(view, item.model);
  const { width: w, height: h } = item;
  const corners: Vec3[] = [transformPoint(vm, [0, 0, 0]), transformPoint(vm, [w, 0, 0]), transformPoint(vm, [w, h, 0]), transformPoint(vm, [0, h, 0])];
  const pos = transformPoint(vm, [item.ax * w, item.ay * h, 0]);

  // The plane is spanned by the matrix's X and Y axes. The camera is at the origin of view space.
  const x: Vec3 = [vm[0]!, vm[1]!, vm[2]!];
  const y: Vec3 = [vm[4]!, vm[5]!, vm[6]!];
  let n: Vec3 = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const length = Math.hypot(n[0], n[1], n[2]);
  let normal: Vec3 | null = null;
  if (Number.isFinite(length) && length > 1e-12) {
    n = [n[0] / length, n[1] / length, n[2] / length];
    const eye = -(n[0] * corners[0]![0] + n[1] * corners[0]![1] + n[2] * corners[0]![2]);
    if (eye > ON) normal = n;
    else if (eye < -ON) normal = [-n[0], -n[1], -n[2]];
  }

  let bounds: Flat["bounds"] = null;
  const r = item.reach;
  if (Number.isFinite(r) && Number.isFinite(w) && Number.isFinite(h)) {
    const reach: Vec3[] = r > 0
      ? [transformPoint(vm, [-r, -r, 0]), transformPoint(vm, [w + r, -r, 0]), transformPoint(vm, [w + r, h + r, 0]), transformPoint(vm, [-r, h + r, 0])]
      : corners;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    let seen = true;
    for (const c of reach) {
      if (!(c[2] >= NEAR)) {
        seen = false;
        break;
      }
      const u = c[0] / c[2];
      const v = c[1] / c[2];
      if (u < left) left = u;
      if (u > right) right = u;
      if (v < top) top = v;
      if (v > bottom) bottom = v;
    }
    if (seen && Number.isFinite(left + top + right + bottom)) bounds = [left, top, right, bottom];
  }
  return { item, corners, pos, normal, bounds };
}

/** Signed distance of a point from a layer's plane: positive on the camera's side. */
function side(plane: Flat, normal: Vec3, q: Vec3): number {
  const p = plane.corners[0]!;
  return normal[0] * (q[0] - p[0]) + normal[1] * (q[1] - p[1]) + normal[2] * (q[2] - p[2]);
}

/** Where `other` lies relative to the plane of `plane`. */
function classify(plane: Flat, other: Flat): number {
  const normal = plane.normal;
  if (!normal) return ACROSS;
  let front = false;
  let behind = false;
  for (const c of other.corners) {
    const s = side(plane, normal, c);
    if (s > ON) front = true;
    else if (s < -ON) behind = true;
    else if (!(s >= -ON)) return ACROSS; // not a number
  }
  if (front && behind) return ACROSS;
  if (front) return FRONT;
  if (behind) return BEHIND;
  return ON_PLANE;
}

function onPlane(plane: Flat, q: Vec3): boolean {
  return plane.normal !== null && Math.abs(side(plane, plane.normal, q)) <= ON;
}

function overlap(a: Flat, b: Flat): boolean {
  if (!a.bounds || !b.bounds) return true;
  return a.bounds[0] < b.bounds[2] && b.bounds[0] < a.bounds[2] && a.bounds[1] < b.bounds[3] && b.bounds[1] < a.bounds[3];
}

/**
 * What the planes say about a pair, `a` being the earlier in the source:
 * 1 when `a` must be drawn first, -1 when `b` must, 0 when they leave it open.
 */
function relation(a: Flat, b: Flat): number {
  const bFromA = classify(a, b);
  const aFromB = classify(b, a);
  const aFirst = bFromA === FRONT || aFromB === BEHIND;
  const bFirst = bFromA === BEHIND || aFromB === FRONT;
  if (aFirst && !bFirst) return 1;
  if (bFirst && !aFirst) return -1;
  // One plane, or one layer sitting on the other's plane: the order they were written in.
  if (bFromA === ON_PLANE || aFromB === ON_PLANE) return 1;
  if (onPlane(a, b.pos) || onPlane(b, a.pos)) return 1;
  return 0;
}

/** Far to near; depths that are equal keep source order. */
function farToNear(a: OrderItem, b: OrderItem): number {
  const da = Number.isFinite(a.depth) ? a.depth : 0;
  const db = Number.isFinite(b.depth) ? b.depth : 0;
  return Math.abs(da - db) <= SAME_DEPTH ? a.order - b.order : db - da;
}

/** The indices of `items` in the order they should be drawn. `view` is the camera's view matrix. */
export function drawOrder(items: OrderItem[], view: Mat4): number[] {
  const n = items.length;
  const bySource = items.map((_, i) => i).sort((i, j) => items[i]!.order - items[j]!.order);
  if (n < 2) return bySource;

  const flats = items.map((item) => describe(item, view));

  // The usual piece is flat: every layer in one plane. Then source order is the whole answer.
  const first = flats[bySource[0]!]!;
  if (first.normal && bySource.every((i) => classify(first, flats[i]!) === ON_PLANE)) return bySource;

  const base = items.map((_, i) => i).sort((i, j) => farToNear(items[i]!, items[j]!));
  const after: number[][] = Array.from({ length: n }, () => []);
  const waiting = new Int32Array(n);
  for (let x = 0; x < n; x++) {
    for (let y = x + 1; y < n; y++) {
      const i = bySource[x]!;
      const j = bySource[y]!;
      if (!overlap(flats[i]!, flats[j]!)) continue;
      const rel = relation(flats[i]!, flats[j]!);
      if (rel > 0) {
        after[i]!.push(j);
        waiting[j] = waiting[j]! + 1;
      } else if (rel < 0) {
        after[j]!.push(i);
        waiting[i] = waiting[i]! + 1;
      }
    }
  }

  // Take the farthest layer that nothing still has to be drawn before. Planes that cross can ask
  // for the impossible (a before b before c before a); then the farthest layer left goes next.
  const out: number[] = [];
  const done = new Uint8Array(n);
  let from = 0;
  while (out.length < n) {
    while (done[base[from]!]) from++;
    let pick = -1;
    for (let k = from; k < n; k++) {
      const i = base[k]!;
      if (!done[i] && waiting[i] === 0) {
        pick = i;
        break;
      }
    }
    if (pick < 0) pick = base[from]!;
    done[pick] = 1;
    out.push(pick);
    for (const j of after[pick]!) waiting[j] = waiting[j]! - 1;
  }
  return out;
}
