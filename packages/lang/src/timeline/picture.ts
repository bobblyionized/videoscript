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
 *   - `seen`: a group that is one picture only because of an effect, a blur or a blend.
 *     The plane faces the scene's camera, and the picture's camera stands where
 *     that one does, so everything in it is seen as it would be without: its
 *     depth and every tilt stay inside the picture, and a thick thing that
 *     turns with a glow about it is still thick when it is edge on.
 *
 * recipe.ts puts a frame together from this; placement.ts asks where a picture
 * begins.
 */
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
}

/** A group with a box of its own. */
export const isPanel = (layer: Layer): boolean => layer.kind === "group" && layer.shape !== null;

/** How a layer is drawn that has others in it: as a picture of one of the two kinds, or not at all, its children each by themselves. */
export function pictureKind(layer: Layer, masks: ReadonlySet<string>): "flat" | "seen" | null {
  if (layer.kind !== "group") return null;
  if (isPanel(layer) || layer.flat || layer.mask !== null) return "flat";
  return layer.effects.length > 0 || layer.tracks.blur !== undefined || layer.blend !== "normal" || masks.has(layer.id) ? "seen" : null;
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

const NEAR = 1;
const FAR = 1e6;

/** The camera before the plane of a picture: the point of the plane it stands before, and how far from it. */
export interface Before {
  x: number;
  y: number;
  distance: number;
}

/** World to camera for a camera that stands straight before a plane: X right, Y down, Z ahead. */
export const viewBefore = ({ x, y, distance }: Before): Mat4 => translation(-x, -y, distance);

/**
 * The view-projection matrix of that camera. What it shows of the plane is always the part from (0, 0) to
 * (`width`, `height`), wherever it stands: a panel that grows out of a corner has its middle, and so its camera, move,
 * while the plane stays where it is.
 */
export function cameraBefore({ x, y, distance: f }: Before, width: number, height: number): Mat4 {
  const a = (FAR + NEAR) / (FAR - NEAR);
  const b = (-2 * FAR * NEAR) / (FAR - NEAR);
  return [(2 * f) / width, 0, 0, 0, 0, (-2 * f) / height, 0, 0, (2 * x) / width - 1, 1 - (2 * y) / height, a, 1, -f, f, a * f + b, f];
}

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
 * from the group's point.
 */
export function planeSeen(world: Mat4, view: Mat4, turn: number, focal: number): { plane: Mat4; inside: Mat4; back: Mat4; eye: [number, number] } {
  const at: Vec3 = [world[12]!, world[13]!, world[14]!];
  const long = Math.max(Math.hypot(world[0]!, world[1]!, world[2]!), Math.hypot(world[4]!, world[5]!, world[6]!));
  // A group without a size shows nothing, in whatever plane.
  const size = long > 0 && Number.isFinite(long) ? long : 1;
  const distance = view[2]! * at[0] + view[6]! * at[1] + view[10]! * at[2] + view[14]!;
  const deep = distance > NEAR && Number.isFinite(distance) ? distance / focal : 1;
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
  turned[12] = turned[13] = turned[14] = 0;
  // Rounded: a group that only moves must give the same picture on every frame, to the last digit.
  const back = multiply(turnedBack, translation(-at[0], -at[1], -at[2]));
  /** Where the camera is in the world: what its view takes to nothing. */
  const from = (i: number): number => -(view[4 * i]! * view[12]! + view[4 * i + 1]! * view[13]! + view[4 * i + 2]! * view[14]!);
  const eye = transformPoint(back, [from(0), from(1), from(2)]);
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
    width, height, layers: [], clip: null, edge: null, effects: [],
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
    paintBox: null, stroke: null, trim: null, source: null, picture: null, effects: [], blur: 0, defocus: null, mask: null,
    width: at.w, height: at.h, ax: group.anchorX, ay: group.anchorY,
    model: stretched(at), open: stretched(box.open), close: stretched(box.close), fixed: false, depth: 1e9,
  });
  return picture;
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
      if (!(ahead >= NEAR) || !Number.isFinite(px + py)) return whole;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
  }
  return { x: left, y: top, w: right - left, h: bottom - top, radius: 0 };
}
