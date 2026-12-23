/**
 * Pictures: which groups are drawn as one flat picture, and how what is in one
 * is seen.
 *
 * Some things can only be done to a finished picture: cutting it to a box,
 * covering it with a mask, an effect, a blend of the whole. A group that needs
 * one of them is drawn by itself first, seen through a camera of its own, and
 * then takes its place in the scene as one layer. There are two kinds:
 *
 *   - `flat`: a panel, `flat on`, and whatever has a mask. The plane is the
 *     group's own, and the camera stands straight before its middle. The
 *     picture tilts with the group like a sheet of paper.
 *   - `seen`: a group that is one picture only because of an effect, a blur, a blend or an edge that goes over it.
 *     The plane faces the scene's camera, and the picture's camera stands where
 *     that one does, so everything in it is seen as it would be without: its
 *     depth and every tilt stay inside the picture, and a thick thing that
 *     turns with a glow about it is still thick when it is edge on.
 *
 * recipe.ts puts a frame together from this; placement.ts asks where a picture
 * begins.
 */
import { EFFECTS } from "../compile/effects.js";
import { NEAREST, type Sight } from "./camera.js";
import type { EffectKind, Layer, Mat4, RGBA, Stroke } from "./ir.js";
import type { Look } from "./look.js";
import { multiply, rotationZ, scaling, transformPoint, translation, type Vec3 } from "./mat.js";
import type { OrderItem } from "./order.js";
import type { DrawLayer } from "./recipe.js";

/** A box with round corners on the plane of a picture, in the picture's own pixels. */
export interface RoundBox {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
}

/** Something as it is at the frame, at shutter open and at shutter close. */
export interface Over<T> {
  at: T;
  open: T;
  close: T;
}
export type MovingBox = Over<RoundBox>;

/** An effect with its numbers and its colours as they are at a frame. */
export interface EffectDraw {
  kind: EffectKind;
  values: number[];
  colors: RGBA[];
  /** For what is random about it: another one in every step, for an effect that is drawn again and again. */
  seed: number;
}

/** What is seen in one plane, by one camera: a whole frame, or a group that is drawn as one. */
export interface Picture {
  /** The part of the plane that the camera's square of sight covers: from (0, 0) to here, in the picture's pixels. */
  width: number;
  height: number;
  /** Draw order: backdrops, then by `z`, then far to near, with layers that lie in one plane in source order. */
  layers: DrawLayer[];
  /**
   * The camera at the frame, at shutter open and at shutter close; and the one that sees the layers that are `fixed`:
   * for the whole frame the camera of a piece in which nothing is set, inside a picture the picture's own.
   */
  camera: { viewProj: Mat4; open: Mat4; close: Mat4; rest: Mat4 };
  /** What the picture is cut to; null for one that has no box, and for a panel that lets its children out. */
  clip: MovingBox | null;
  /** The line along the edge of a panel, over all that is in it and not cut. */
  edge: (MovingBox & { stroke: Stroke<RGBA> }) | null;
  /** Done to the finished picture of a whole frame, in this order. Those of a group are its layer's: a shadow that moves leaves the picture of the group as it is. */
  effects: EffectDraw[];
  /** How far a whole frame is blurred after that, in its pixels. It is 0 for a group, whose layer has it. */
  blur: number;
  /** Whether the motion of the group as a whole is in it already (see `settle`). The finished picture then lies where it is at the frame, all through the shutter. */
  holdsMotion: boolean;
}

/** A group with a box of its own. */
export const isPanel = (layer: Layer): boolean => layer.kind === "group" && layer.shape !== null;

/** How a layer is drawn that has others in it: as a picture of one of the two kinds, or not at all, its children each by themselves. */
export function pictureKind(layer: Layer, masks: ReadonlySet<string>): "flat" | "seen" | null {
  if (layer.kind !== "group") return null;
  if (isPanel(layer) || layer.flat || layer.mask !== null) return "flat";
  const { effects, blend, tracks, wipe } = layer;
  return effects.length > 0 || tracks.blur !== undefined || tracks.dBlur !== undefined || blend !== "normal" || wipe !== null || masks.has(layer.id) ? "seen" : null;
}

/** The most groups a layer is looked for in: a loop of parents ends. */
const MAX_PARENT_DEPTH = 64;

/** The nearest group around a layer for which `is` holds. */
export function around(layer: Layer, byId: ReadonlyMap<string, Layer>, is: (group: Layer) => boolean): Layer | null {
  let cur = layer.parent === null ? undefined : byId.get(layer.parent);
  for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
    if (is(cur)) return cur;
    cur = cur.parent === null ? undefined : byId.get(cur.parent);
  }
  return null;
}

/** The IDs of the layers that serve as a mask. They are not drawn themselves, and neither is what is in them. */
export const masksOf = (layers: readonly Layer[]): Set<string> => new Set(layers.flatMap((layer) => (layer.mask === null ? [] : [layer.mask.layer])));

const FAR = 1e6;

/** The camera before the plane of a picture: the point of the plane it stands before, and how far from it. */
export interface Before {
  x: number;
  y: number;
  distance: number;
}

/** What a camera that stands straight before a plane has before it. */
export const sightBefore = ({ x, y, distance }: Before): Sight => ({ view: translation(-x, -y, distance), near: distance * NEAREST });

/**
 * The view-projection matrix of that camera. What it shows of the plane is always the part from (0, 0) to
 * (`width`, `height`), wherever it stands: a panel that grows out of a corner has its middle, and so its camera, move,
 * while the plane stays where it is.
 */
export function cameraBefore({ x, y, distance: f }: Before, width: number, height: number): Mat4 {
  const near = f * NEAREST;
  const a = (FAR + near) / (FAR - near);
  const b = (-2 * FAR * near) / (FAR - near);
  return [(2 * f) / width, 0, 0, 0, 0, (-2 * f) / height, 0, 0, (2 * x) / width - 1, 1 - (2 * y) / height, a, 1, -f, f, a * f + b, f];
}

/** How far a point is ahead of a camera. */
const aheadOf = (view: Mat4, [x, y, z]: Vec3): number => view[2]! * x + view[6]! * y + view[10]! * z + view[14]!;
/** Whether a camera has gone past the point of a group, or has come so near that nothing on a plane there could be seen. */
export const isPast = (world: Mat4, { view, near }: Sight): boolean => !(aheadOf(view, [world[12]!, world[13]!, world[14]!]) > near);

/** Far below what can be seen, and far above what rounding leaves behind. */
const clean = (v: number): number => Math.round(v * 1e9) / 1e9 + 0;

/**
 * The plane of a group that is pictured as it is seen, and what is in it from there.
 *
 * `world` is the group's matrix, `view` the camera's, `turn` the group's own turn about Z in degrees and `focal` the
 * distance the picture's own camera stands at. The plane is at the group's place and faces the camera; it has the
 * group's own turn and its size, so that only a turn that is not its own, and a tilt, is seen inside. `inside` maps the
 * group's coordinates to the plane's. Depth is measured there as the camera has it: a thing twice as far behind the
 * group is as much smaller in the picture as it is in the scene.
 *
 * Without a tilt and a camera that has gone round, `plane` is `world` and `inside` changes nothing. `back` is the way
 * from where the group is to its plane, and `eye` the place on the plane that the scene's camera stands before, counted
 * from the plane's own point.
 *
 * Where the camera has gone past the group's point (`passed`) no plane that goes through that could be seen, and there
 * may be much in the group that is still ahead. Its plane is straight before the camera then, as far away as makes a
 * pixel of the picture one of the frame.
 */
export function planeSeen(world: Mat4, view: Mat4, turn: number, focal: number, passed = false): { plane: Mat4; inside: Mat4; back: Mat4; eye: [number, number] } {
  const point: Vec3 = [world[12]!, world[13]!, world[14]!];
  /** Where the camera is in the world: what its view takes to nothing. */
  const from = [0, 1, 2].map((i) => -(view[4 * i]! * view[12]! + view[4 * i + 1]! * view[13]! + view[4 * i + 2]! * view[14]!)) as Vec3;
  const at: Vec3 = passed ? [from[0] + focal * view[2]!, from[1] + focal * view[6]!, from[2] + focal * view[10]!] : point;
  const long = Math.max(Math.hypot(world[0]!, world[1]!, world[2]!), Math.hypot(world[4]!, world[5]!, world[6]!));
  // A group without a size shows nothing, in whatever plane.
  const size = long > 0 && Number.isFinite(long) ? long : 1;
  const distance = aheadOf(view, at);
  const deep = !passed && distance > 0 && Number.isFinite(distance) ? distance / focal : 1;
  /** The camera's axes in the world: its view, turned round. */
  const axes: Mat4 = [view[0]!, view[4]!, view[8]!, 0, view[1]!, view[5]!, view[9]!, 0, view[2]!, view[6]!, view[10]!, 0, 0, 0, 0, 1];
  const facing = turn === 0 ? axes : multiply(axes, rotationZ(turn));
  const plane = multiply(translation(...at), multiply(facing, scaling(size, size, deep)));
  // `facing` is a rotation, so the way back is its transpose.
  const turnedBack: Mat4 = [
    facing[0]! / size, facing[4]! / size, facing[8]! / deep, 0,
    facing[1]! / size, facing[5]! / size, facing[9]! / deep, 0,
    facing[2]! / size, facing[6]! / size, facing[10]! / deep, 0,
    0, 0, 0, 1,
  ];
  const turned: Mat4 = [...world];
  for (const i of [0, 1, 2] as const) turned[12 + i] = point[i] - at[i];
  // Rounded: a group that only moves must give the same picture on every frame, to the last digit.
  const back = multiply(turnedBack, translation(-at[0], -at[1], -at[2]));
  const eye = passed ? [0, 0] as const : transformPoint(back, from);
  return { plane, back, eye: [eye[0], eye[1]], inside: multiply(turnedBack, turned).map(clean) };
}

/** A box this thin, in pixels, has no picture that could be stretched, and what it would have to be stretched by can be too large for a number. */
export const THIN = 1e-6;
export const isThin = (b: RoundBox): boolean => !(b.w > THIN && b.h > THIN);

/** The picture of a group with what is its own, and nothing yet of what is in it. `look` is how a panel is painted, `size` that of its box, `cameras` where its camera stands, and `box` is a panel's. */
export function pictureWith(group: Layer, { fill, stroke }: Look, size: { width: number; height: number }, cameras: Over<Before>, box: MovingBox | null): Picture {
  // The camera's square of sight has a size, whatever a panel shrinks to.
  const width = Math.max(1, size.width);
  const height = Math.max(1, size.height);
  const seen = (camera: Before): Mat4 => cameraBefore(camera, width, height);
  const viewProj = seen(cameras.at);
  const picture: Picture = {
    width, height, layers: [], clip: null, edge: null, effects: [], blur: 0, holdsMotion: false,
    camera: { viewProj, open: seen(cameras.open), close: seen(cameras.close), rest: viewProj },
  };
  if (box === null) return picture;
  if (group.clip) picture.clip = box;
  if (stroke !== null && stroke.width > 0) picture.edge = { ...box, stroke };
  if (fill === null) return picture;
  const { at } = box;
  /** From the box at the frame to the box at another time. */
  const stretched = (b: RoundBox): Mat4 => {
    const m = translation(b.x, b.y, 0);
    return !isThin(at) && (b.w !== at.w || b.h !== at.h) ? multiply(m, scaling(b.w / at.w, b.h / at.h, 1)) : m;
  };
  picture.layers.push({
    // One that is cut to the box is filled to all sides, for an edge that is cut twice shows what is behind it.
    id: group.id, kind: group.clip ? "backdrop" : "shape", opacity: 1, blend: "normal",
    shape: group.clip ? null : { kind: "rect", w: at.w, h: at.h, radius: at.radius }, fill,
    paintBox: null, stroke: null, trim: null, wobble: null, edges: null, source: null, picture: null, effects: [], blur: 0, defocus: null, mask: null,
    width: at.w, height: at.h, ax: group.anchorX, ay: group.anchorY,
    model: stretched(at), open: stretched(box.open), close: stretched(box.close), fixed: false, depth: 1e9, thing: null,
  });
  return picture;
}

/** Two places are one when no number of their matrices differs by more: nothing moves then that could be seen. */
const STILL = 1e-4;
const isStill = (a: Mat4, b: Mat4): boolean => a.every((v, i) => Math.abs(v - b[i]!) <= STILL);

/** The layers of a picture and those that serve as masks in it, each once. */
function allOf({ layers }: Picture): Set<DrawLayer> {
  const all = new Set<DrawLayer>();
  const add = (layer: DrawLayer): void => {
    if (all.has(layer)) return;
    all.add(layer);
    if (layer.mask !== null) add(layer.mask.layer);
  };
  layers.forEach(add);
  return all;
}

/**
 * The way from what a camera sees to what the camera of a picture sees, for a picture whose plane lies where `plane` has
 * it before the first camera: put before that one's matrix, it gives the place of anything it sees on the plane. A
 * thing as far away as the plane's corner is as far from the picture's camera as the plane is. Null for a plane that is
 * not seen.
 */
function onto(viewProj: Mat4, plane: Mat4, { width, height, camera }: Picture): Mat4 | null {
  // Of a point of the plane: across, down and how far, each a sum of its two coordinates and a number.
  const m = multiply(viewProj, plane);
  const [a, b, c, d, e, f, g, h, i] = [m[0]!, m[4]!, m[12]!, m[1]!, m[5]!, m[13]!, m[3]!, m[7]!, m[15]!];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  const u = [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det] as const;
  const v = [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det] as const;
  const far = [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det] as const;
  const distance = camera.viewProj[15]!;
  const column = (k: 0 | 1 | 2): [number, number, number, number] => [distance * ((2 * u[k]) / width - far[k]), distance * (far[k] - (2 * v[k]) / height), 0, distance * far[k]];
  const out: Mat4 = [...column(0), ...column(1), 0, 0, distance / i, 0, ...column(2)];
  return i > 0 && out.every(Number.isFinite) ? out : null;
}

/** Whether a thing in a picture lies in the picture's plane, at the frame and all through the shutter. */
const liesInPlane = ({ model, open, close }: DrawLayer): boolean => [model, open, close].every((m) => [m[2]!, m[6]!, m[14]!].every((z) => Math.abs(z) < 1e-9));

const flattened = (m: Mat4): Mat4 => [...m.slice(0, 8), 0, 0, 1, 0, ...m.slice(12)];

/**
 * Settles the groups in a finished picture that are pictured as they are seen; `asSeen` holds their pictures. From the
 * outside in, for a group is where the one around it has been put.
 *
 * What lies in the plane of a picture looks the same from everywhere before it. Where that is all there is in one, its
 * camera stands still, and however the group moves, its picture is one and the same.
 *
 * What moves in a picture is put together with the motion of the picture. While the shutter is open the one goes on
 * within the other; drawn like that they are blurred one after the other, every place of the first with every place of
 * the second, and a corner that turns as fast one way as the group goes the other, and so stands still, is smeared
 * twice over. So where there is motion of both kinds, everything in the picture is where the scene has it at each end
 * of the shutter, and the finished picture lies still, where it is at the frame.
 *
 * A flat picture is a sheet of its own, that moves with what moves on it. So is one that is broken up by an effect, into
 * dots or rows or grains: they lie on the picture, which has to move for them to go along.
 */
export function settle(picture: Picture, asSeen: ReadonlySet<Picture>): void {
  for (const layer of allOf(picture)) {
    const inner = layer.picture;
    if (inner === null) continue;
    if (asSeen.has(inner)) {
      const things = [...allOf(inner)];
      if (things.every(liesInPlane)) {
        const { width, height } = inner;
        const still = cameraBefore({ x: width / 2, y: height / 2, distance: inner.camera.viewProj[15]! }, width, height);
        inner.camera = { viewProj: still, open: still, close: still, rest: still };
        // Which way is up from the plane, and how far, depends on where the group is, and nothing is drawn by it.
        for (const thing of things) [thing.model, thing.open, thing.close] = [flattened(thing.model), flattened(thing.open), flattened(thing.close)];
      }
      if (!layer.effects.some(({ kind }) => EFFECTS[kind].once)) holdMotion(picture, layer, inner, things);
    }
    settle(inner, asSeen);
  }
}

/** Puts all the motion of a group into its picture, if something moves in that and it moves itself. `things` are all that is in it. */
function holdMotion({ camera }: Picture, group: DrawLayer, inner: Picture, things: readonly DrawLayer[]): void {
  const { viewProj, open, close } = group.fixed ? { viewProj: camera.rest, open: camera.rest, close: camera.rest } : camera;
  if (isStill(group.open, group.close) && isStill(open, close)) return;
  if (isStill(inner.camera.open, inner.camera.close) && things.every((thing) => isStill(thing.open, thing.close))) return;
  const way = onto(viewProj, group.model, inner);
  if (way === null) return;
  const at = multiply(way, viewProj);
  inner.camera = { viewProj: at, open: multiply(way, open), close: multiply(way, close), rest: at };
  for (const thing of things) {
    thing.model = multiply(group.model, thing.model);
    thing.open = multiply(group.open, thing.open);
    thing.close = multiply(group.close, thing.close);
  }
  inner.holdsMotion = true;
}

/** What some layers of a picture cover of its plane, seen by its camera; null for no layers. `whole` where that cannot be said. */
export function coveredBy(items: readonly OrderItem[], { x, y, distance }: Before, whole: RoundBox): RoundBox | null {
  if (items.length === 0) return null;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { model, width, height, reach } of items) {
    for (const [u, v] of [[-reach, -reach], [width + reach, -reach], [width + reach, height + reach], [-reach, height + reach]] as const) {
      const p = transformPoint(model, [u, v, 0]);
      const ahead = distance + p[2];
      const near = distance / ahead;
      const px = x + (p[0] - x) * near;
      const py = y + (p[1] - y) * near;
      if (!(ahead >= distance * NEAREST) || !Number.isFinite(px + py)) return whole;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
  }
  return { x: left, y: top, w: right - left, h: bottom - top, radius: 0 };
}
