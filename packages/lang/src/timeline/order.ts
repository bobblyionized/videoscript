import type { Sight } from "./camera.js";
import { olderOf, type Copy } from "./echo.js";
import type { Mat4 } from "./ir.js";
import { multiply, scaling, transformPoint, type Vec3 } from "./mat.js";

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
 *   - of two that go through each other's planes, the one is behind that is farther
 *     away in the middle of where they overlap on screen;
 *   - pairs that do not overlap on screen put no order on each other; what the camera
 *     has passed overlaps nothing, nor does what is so clear that it is not seen.
 * Whatever that leaves open is far to near.
 *
 * Whether two layers overlap is asked of the upright boxes round them, which is quick
 * and orders a few pairs too many. That does no harm unless sheets go round in a
 * circle, each of them before the next. Then it is asked of the sheets themselves. If
 * the circle is still there, two that go through each other do without an order, for
 * none is right; then two of which only a shadow or a glow reaches over the other. What
 * is left is a real circle, like three sticks that lie on each other: the farthest of
 * them begins, and what only waits for the circle still waits for it.
 *
 * The planes only decide between layers on one level: a `z` comes first, and on
 * the same one what ignores the camera is over what does not. The layers
 * that are pieces of one thing go as that thing for as long as they lie in one
 * plane, so nothing gets between two letters of a word. And the copies of an
 * echo go behind the thing, the oldest first, wherever they are.
 */

/** What the ordering needs to know about one layer. */
export interface OrderItem {
  /** Box coordinates to world, as in the recipe. */
  model: Mat4;
  width: number;
  height: number;
  ax: number;
  ay: number;
  /** How far ink may reach past the box, in box pixels: stroke, shadow, or a letter that leans out of it. */
  reach: number;
  /** Distance of the layer's position in front of the camera that sees it. */
  depth: number;
  /** Place in the source. */
  order: number;
  /** Drawn after everything with a lower number: the first one counts most (see `Layer.z`). */
  z: readonly number[];
  /** Seen by the camera at rest. */
  fixed: boolean;
  /** The element that the layer is a piece of. */
  of: string | null;
  /** The copies of an echo that it belongs to, from the outside in. An older one goes behind a later one, wherever the two are. */
  copies?: readonly Copy[];
  /** The camera has gone past it. So nothing is nearer, though its picture has been put before the camera to be seen (see `planeSeen`). */
  passed?: boolean;
  /** Light goes through it as if it were not there. So it is before nothing and behind nothing. */
  unseen?: boolean;
}

/** Distances below this, in pixels, count as lying on a plane. */
const ON = 1e-4;
/** Depths this close count as equal, so source order decides. */
const SAME_DEPTH = 1e-6;
const FRONT = 1;
const BEHIND = 2;
const ON_PLANE = 3;
const ACROSS = 4;

/** A point on screen, in view-ray units: a pixel is about a thousandth. */
type Point = readonly [x: number, y: number];
type Outlines = readonly (readonly Point[])[];
type Bounds = [left: number, top: number, right: number, bottom: number];
/** Two layers that have less in common than this, a thousandth of a pixel, only touch. */
const TOUCH = 1e-9;

/** What the planes are asked about: one layer, or several that lie in one plane and are one thing. */
interface Flat {
  /** The corners of the box, or of all the boxes, in view space. */
  corners: Vec3[];
  /** The layer's position, in view space; for several, the middle of theirs. */
  pos: Vec3;
  /** Unit normal of the plane, turned toward the camera; null when the layer has no plane or is seen edge-on. */
  normal: Vec3 | null;
  /** What the boxes cover on screen, of what is far enough before the camera to be seen: outlines that have no dents. Null when it cannot be known. */
  boxes: Outlines | null;
  /** The same with all that may reach past the boxes. */
  covers: Outlines | null;
  /** The upright box round that; of nothing it is one that overlaps nothing. */
  bounds: Bounds | null;
  depth: number;
  /** Place in the source: of the first, for several. */
  order: number;
  copies: readonly Copy[];
}
const NO_COPY: readonly Copy[] = [];

/** The outline on screen of a flat shape: of one that goes past the camera, that of the part that is still before it, no nearer than `near`. */
function outlineOf(shape: readonly Vec3[], near: number): Point[] {
  const out: Point[] = [];
  for (const [i, a] of shape.entries()) {
    const b = shape[(i + 1) % shape.length]!;
    if (a[2] >= near) out.push([a[0] / a[2], a[1] / a[2]]);
    if (a[2] >= near === b[2] >= near) continue;
    const t = (near - a[2]) / (b[2] - a[2]);
    out.push([(a[0] + (b[0] - a[0]) * t) / near, (a[1] + (b[1] - a[1]) * t) / near]);
  }
  return out;
}

function boundsOf(outline: readonly Point[]): Bounds {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of outline) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return [left, top, right, bottom];
}

function describe(item: OrderItem, { view, near }: Sight): Flat {
  const { width: w, height: h, order, copies = NO_COPY } = item;
  // What has been passed goes by a plane right before the camera, on which it looks the same.
  const nearer = item.passed === true ? (2 * near) / item.depth : 1;
  const seen = multiply(view, item.model);
  const vm = nearer === 1 ? seen : multiply(scaling(nearer, nearer, nearer), seen);
  const depth = item.depth * nearer;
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

  let [boxes, covers]: (Point[][] | null)[] = item.unseen === true ? [[], []] : [null, null];
  const r = item.reach;
  if (item.unseen !== true && Number.isFinite(r) && Number.isFinite(w) && Number.isFinite(h)) {
    const reach: Vec3[] = r > 0
      ? [transformPoint(vm, [-r, -r, 0]), transformPoint(vm, [w + r, -r, 0]), transformPoint(vm, [w + r, h + r, 0]), transformPoint(vm, [-r, h + r, 0])]
      : corners;
    if (reach.every((c) => c.every(Number.isFinite))) {
      covers = [outlineOf(reach, near)];
      boxes = r > 0 ? [outlineOf(corners, near)] : covers;
    }
  }
  return { corners, pos, normal, boxes: boxes!, covers: covers!, bounds: covers! && boundsOf(covers!.flat()), depth, order, copies };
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

/** Whether two layers may overlap on screen: the boxes round them do. */
function overlap(a: Flat, b: Flat): boolean {
  if (!a.bounds || !b.bounds) return true;
  return a.bounds[0] < b.bounds[2] && b.bounds[0] < a.bounds[2] && a.bounds[1] < b.bounds[3] && b.bounds[1] < a.bounds[3];
}

/** How much is inside an outline; less than 0 when it goes round the other way. */
const areaOf = (outline: readonly Point[]): number =>
  outline.reduce((sum, [x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length]!;
    return sum + (x * v - u * y) / 2;
  }, 0);

/** What two outlines have in common: the one, cut along every side of the other. */
function common(one: readonly Point[], other: readonly Point[]): readonly Point[] {
  const way = Math.sign(areaOf(other));
  let part = one;
  for (const [i, [x, y]] of other.entries()) {
    const [u, v] = other[(i + 1) % other.length]!;
    const inside = ([px, py]: Point): number => way * ((u - x) * (py - y) - (v - y) * (px - x));
    const left: Point[] = [];
    for (const [k, p] of part.entries()) {
      const q = part[(k + 1) % part.length]!;
      const [from, to] = [inside(p), inside(q)];
      if (from >= 0) left.push(p);
      if (from >= 0 === to >= 0) continue;
      const t = from / (from - to);
      left.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
    part = left;
  }
  return part;
}

/** The outline of what is covered twice, the first there is of several; null when nothing is. */
function whereBoth(a: Outlines | null, b: Outlines | null): readonly Point[] | null {
  for (const one of a ?? []) {
    for (const other of b ?? []) {
      const shared = common(one, other);
      if (Math.abs(areaOf(shared)) > TOUCH) return shared;
    }
  }
  return null;
}

/** How far away the plane of a layer is where a point on screen shows it. */
function farAt({ normal, corners: [q] }: Flat, [x, y]: Point): number {
  return normal === null ? Number.NaN : (normal[0] * q![0] + normal[1] * q![1] + normal[2] * q![2]) / (normal[0] * x + normal[1] * y + normal[2]);
}

/** What `relation` says of a layer and one that lies on its plane, like a word on a card. */
const LIES_ON = 2;
/** And of two that go through each other, one way or the other: farther than by this share of how far they are apart, which is no more than a crease. */
const THROUGH = 0.5;
const CREASE = 0.02;

/**
 * What is known of a pair, `a` being the earlier in the source: more than 0
 * when `a` must be drawn first, less when `b` must, 0 when it is left open.
 */
function relation(a: Flat, b: Flat): number {
  const bFromA = classify(a, b);
  const aFromB = classify(b, a);
  const aFirst = bFromA === FRONT || aFromB === BEHIND;
  const bFirst = bFromA === BEHIND || aFromB === FRONT;
  // Both are so when each is before the other's plane, or each behind it. Then they cannot overlap.
  if (aFirst || bFirst) return Number(aFirst) - Number(bFirst);
  if (bFromA === ON_PLANE || aFromB === ON_PLANE) return LIES_ON;
  // Each goes through the plane of the other. Where they overlap it is seen which one is behind.
  const both = whereBoth(a.boxes, b.boxes);
  if (both === null) return 0;
  const farther = (at: Point): number => farAt(a, at) - farAt(b, at);
  const middle: Point = [both.reduce((sum, [x]) => sum + x, 0) / both.length, both.reduce((sum, [, y]) => sum + y, 0) / both.length];
  const by = farther(middle);
  // In a corner it is the other way round: they go through each other in between. A letter that turns on a card stays on it.
  if (both.some((at) => farther(at) * Math.sign(by) < -Math.max(ON, CREASE * Math.abs(by)))) return onPlane(a, b.pos) || onPlane(b, a.pos) ? LIES_ON : Math.sign(by) * THROUGH;
  return Math.abs(by) > ON ? Math.sign(by) : 0;
}

/** Far to near; depths that are equal keep source order. */
function farToNear(a: Flat, b: Flat): number {
  const da = Number.isFinite(a.depth) ? a.depth : 0;
  const db = Number.isFinite(b.depth) ? b.depth : 0;
  return Math.abs(da - db) <= SAME_DEPTH ? a.order - b.order : db - da;
}

/** Layers of one plane as one: all their corners in its plane, all they cover, and the middle of where they are. */
function asOne(flats: Flat[]): Flat {
  const mean = (of: (f: Flat) => number): number => flats.reduce((sum, f) => sum + of(f), 0) / flats.length;
  const first = flats[0]!;
  const [boxes, covers] = flats.some((f) => f.covers === null) ? [null, null] : [flats.flatMap((f) => f.boxes!), flats.flatMap((f) => f.covers!)];
  return {
    corners: flats.flatMap((f) => f.corners),
    pos: [mean((f) => f.pos[0]), mean((f) => f.pos[1]), mean((f) => f.pos[2])],
    normal: first.normal,
    boxes,
    covers,
    bounds: covers && boundsOf(covers.flat()),
    depth: mean((f) => f.depth),
    order: first.order,
    copies: first.copies,
  };
}

/**
 * Of what is not `done`, where everything waits for something: the ones that go round in a circle, each before the next
 * (`after`), and wait for nothing outside of it. It is Tarjan's walk, without the recursion, since a circle may be long.
 */
function firstCircles(after: readonly (readonly number[])[], done: Uint8Array): Set<number> {
  const n = after.length;
  const met = new Int32Array(n).fill(-1);
  const low = new Int32Array(n);
  /** Which circle each of them is in, by the number of the one it was found from. */
  const circle = new Int32Array(n).fill(-1);
  const open: number[] = [];
  let count = 0;
  for (let root = 0; root < n; root++) {
    if (done[root] || met[root]! >= 0) continue;
    const walk: { at: number; next: number }[] = [{ at: root, next: 0 }];
    while (walk.length > 0) {
      const step = walk[walk.length - 1]!;
      const { at } = step;
      if (step.next === 0) {
        met[at] = low[at] = count++;
        open.push(at);
      }
      const to = after[at]![step.next++];
      if (to !== undefined) {
        if (done[to]) continue;
        if (met[to]! < 0) walk.push({ at: to, next: 0 });
        else if (circle[to]! < 0) low[at] = Math.min(low[at]!, met[to]!);
        continue;
      }
      walk.pop();
      const before = walk[walk.length - 1];
      if (before !== undefined) low[before.at] = Math.min(low[before.at]!, low[at]!);
      if (low[at] !== met[at]) continue;
      let last: number;
      do {
        last = open.pop()!;
        circle[last] = at;
      } while (last !== at);
    }
  }
  const waits = new Set<number>();
  for (let i = 0; i < n; i++) {
    if (done[i]) continue;
    for (const j of after[i]!) if (!done[j] && circle[j] !== circle[i]) waits.add(circle[j]!);
  }
  const first = new Set<number>();
  for (let i = 0; i < n; i++) if (!done[i] && !waits.has(circle[i]!)) first.add(i);
  return first;
}

/** The indices of `flats` in the order they should be drawn. */
function byPlanes(flats: Flat[]): number[] {
  const n = flats.length;
  const bySource = flats.map((_, i) => i).sort((i, j) => flats[i]!.order - flats[j]!.order);
  if (n < 2) return bySource;

  // The usual piece is flat: every layer in one plane. Then source order is the whole answer.
  const first = flats[bySource[0]!]!;
  if (first.normal && bySource.every((i) => classify(first, flats[i]!) === ON_PLANE)) return bySource;

  const base = flats.map((_, i) => i).sort((i, j) => farToNear(flats[i]!, flats[j]!));
  const after: number[][] = Array.from({ length: n }, () => []);
  /** For how many others each of them waits, and how many of these it lies on. */
  const waiting = new Int32Array(n);
  const lying = new Int32Array(n);
  /** Which of the ones after it lie on it, which go through it, and of which it overlaps no more than what reaches past them. */
  const carried = new Map<number, Set<number>>();
  const crossed = new Map<number, Set<number>>();
  const reached = new Map<number, Set<number>>();
  const note = (where: Map<number, Set<number>>, i: number, j: number): void => {
    const those = where.get(i);
    if (those === undefined) where.set(i, new Set([j]));
    else those.add(j);
  };
  for (let x = 0; x < n; x++) {
    for (let y = x + 1; y < n; y++) {
      const i = bySource[x]!;
      const j = bySource[y]!;
      if (!overlap(flats[i]!, flats[j]!)) continue;
      const rel = olderOf(flats[i]!.copies, flats[j]!.copies) || relation(flats[i]!, flats[j]!);
      if (rel === 0) continue;
      const [early, late] = rel > 0 ? [i, j] : [j, i];
      after[early]!.push(late);
      waiting[late] = waiting[late]! + 1;
      if (rel === LIES_ON) {
        lying[late] = lying[late]! + 1;
        note(carried, early, late);
      } else if (Math.abs(rel) === THROUGH) note(crossed, early, late);
    }
  }

  /** Takes away the order between two. */
  const part = (i: number, j: number): void => {
    after[i] = after[i]!.filter((k) => k !== j);
    waiting[j] = waiting[j]! - 1;
    if (carried.get(i)?.delete(j) === true) lying[j] = lying[j]! - 1;
  };
  /** Of which it has been asked whether they do overlap those after them, and not only the upright boxes round them. */
  const asked = new Set<number>();
  /** How many of the others go at once: first one alone, for then the rest may keep their order, but in a tangle there are thousands. */
  let atOnce = 1;
  /** Takes away of a circle what it can do without. Says whether there was anything. */
  const loosen = (circle: ReadonlySet<number>): boolean => {
    let loose = false;
    for (const i of circle) {
      if (asked.has(i)) continue;
      asked.add(i);
      for (const j of after[i]!) {
        const [a, b] = [flats[i]!, flats[j]!];
        if (done[j] || a.covers === null || b.covers === null || whereBoth(a.boxes, b.boxes) !== null) continue;
        if (whereBoth(a.covers, b.covers) !== null) {
          note(reached, i, j);
          continue;
        }
        part(i, j);
        loose = true;
      }
    }
    if (loose) return true;
    for (const pairs of [crossed, reached]) {
      let left = atOnce;
      for (const i of circle) {
        for (const j of pairs.get(i) ?? []) {
          if (!circle.has(j)) continue;
          pairs.get(i)!.delete(j);
          part(i, j);
          if (--left > 0) continue;
          atOnce *= 2;
          return true;
        }
      }
      if (left < atOnce) return true;
    }
    return false;
  };

  // Take the farthest layer that nothing still has to be drawn before. Planes can ask for the
  // impossible (a before b before c before a). Then it is the farthest of those that go round in
  // a circle and wait for nothing else, but none that lies on another: a card may come too early,
  // though never after the word that is on it. There always is one, the first in the source.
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
    if (pick < 0) {
      const round = firstCircles(after, done);
      if (loosen(round)) continue;
      pick = base.find((i) => round.has(i) && lying[i] === 0)!;
    }
    done[pick] = 1;
    out.push(pick);
    for (const j of after[pick]!) waiting[j] = waiting[j]! - 1;
    for (const j of carried.get(pick) ?? []) lying[j] = lying[j]! - 1;
  }
  return out;
}

/** The indices of `items` in the order they should be drawn, among layers of one level that one camera sees. */
function onOneLevel(items: OrderItem[], indices: number[], sight: Sight): number[] {
  const flats = new Map(indices.map((i) => [i, describe(items[i]!, sight)] as const));
  const things = new Map<string, number[]>();
  for (const i of indices) {
    const { of } = items[i]!;
    if (of === null) continue;
    const pieces = things.get(of);
    if (pieces === undefined) things.set(of, [i]);
    else pieces.push(i);
  }
  /** Asked once for each thing, and not for each of its pieces: a text may have hundreds. */
  const flat = new Set([...things].filter(([, pieces]) => {
    const first = flats.get(pieces[0]!)!;
    return first.normal !== null && pieces.length > 1 && pieces.every((k) => classify(first, flats.get(k)!) === ON_PLANE);
  }).map(([of]) => of));
  const units: number[][] = [];
  for (const i of indices) {
    const { of } = items[i]!;
    if (of === null || !flat.has(of)) units.push([i]);
    else if (i === things.get(of)![0]) units.push(things.get(of)!);
  }
  return byPlanes(units.map((unit) => (unit.length === 1 ? flats.get(unit[0]!)! : asOne(unit.map((i) => flats.get(i)!))))).flatMap((u) => units[u]!);
}

/** Which of two levels is the higher one: positive for the first, 0 when they are one. A number that is not there is 0. */
function higher(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length || i < b.length; i++) {
    const by = (a[i] ?? 0) - (b[i] ?? 0);
    if (by !== 0) return by;
  }
  return 0;
}

/** Which of two things is on the higher level: first by its numbers, and where these are the same, what ignores the camera. Positive for the first, 0 when it is one level. */
export const byLevel = (a: Pick<OrderItem, "z" | "fixed">, b: Pick<OrderItem, "z" | "fixed">): number => higher(a.z, b.z) || Number(a.fixed) - Number(b.fixed);

/**
 * The indices of `items` in the order they should be drawn. `sight` is what the camera has before it, and `rest` what the
 * camera at rest has, with which is seen what ignores the camera.
 */
export function drawOrder(items: OrderItem[], sight: Sight, rest: Sight = sight): number[] {
  const bySource = items.map((_, i) => i).sort((i, j) => items[i]!.order - items[j]!.order);
  const level = (i: number, j: number): number => byLevel(items[i]!, items[j]!);
  const out: number[] = [];
  const all = [...bySource].sort(level);
  for (let from = 0; from < all.length; ) {
    let to = from + 1;
    while (to < all.length && level(all[from]!, all[to]!) === 0) to++;
    out.push(...onOneLevel(items, all.slice(from, to), items[all[from]!]!.fixed ? rest : sight));
    from = to;
  }
  return out;
}
