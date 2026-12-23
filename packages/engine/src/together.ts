/**
 * The parts of one thing are blurred as one.
 *
 * Every layer is blurred by its own motion, and by how far it is out of focus,
 * and then it lies over the others. Where two parts of one drawing meet, that is
 * not what a camera sees: half way across the seam the one is half gone and the
 * other half there, and what is behind the drawing shows through both, as a
 * light line in all that is dark and goes fast. An edge that two parts have in
 * common is covered twice, and the drawing is fatter there than it is.
 *
 * So the parts of one thing that lie in one plane and move as one are drawn on a
 * sheet of their own, as they are at the frame, and it is the sheet that moves
 * and is out of focus. A part that does something of its own while the shutter is
 * open is blurred by itself. Nothing else about the picture changes: what stands
 * still and is in focus gets no sheet, and where the parts of a thing do not
 * touch there are no seams.
 *
 * A sheet looks the same on every frame for as long as its parts stay where they
 * are in the thing, and is drawn once then (picture.ts). The more parts a thing
 * has, the more is saved: they are read once each, and not once for each tap.
 */
import { inverse, multiply, transformPoint, translation, type Defocus, type DrawLayer, type Mat4, type Vec3 } from "@videoscript/lang";
import { cameraOf, isStill, layerHomography, spreadOf, type Rect, type Seen } from "./math.js";

/** What goes less far than this while the shutter is open, or is spread by less, in pixels of the picture, leaves no seam that could be seen. */
const LEAST = 0.5;
/** Two parts move as one when neither has a corner farther than this from where the other would take it, in pixels of the world. */
const NEAR = 0.02;
/** Parts with less than this between them touch: an edge is about as wide. */
const TOUCH = 1;

/** Which blurs a picture is drawn with: that of what moves while the shutter is open, and that of what the camera has out of focus. */
export interface Blurs {
  motion: boolean;
  focus: boolean;
}

/** The plane that a part lies in, with the pixels of the world for its own, and where it is at both ends of the shutter. */
interface Plane {
  model: Mat4;
  open: Mat4;
  close: Mat4;
  /** From the world to it. */
  back: Mat4;
}

/** A part of a thing, where it lies on the plane of the first of them. */
interface Part {
  layer: DrawLayer;
  /** What it covers there. */
  box: Rect;
}

/** The layers of a picture, with one sheet in place of any that follow each other and are to be blurred as one: the same list when there are none. `seen` is the picture they are in. */
export function together(seen: Seen, layers: readonly DrawLayer[], { motion, focus }: Blurs): readonly DrawLayer[] {
  const out: DrawLayer[] = [];
  let any = false;
  for (let i = 0; i < layers.length; ) {
    const first = layers[i]!;
    const plane = isPart(first) && ((motion && movesIn(seen, first)) || (focus && first.defocus !== null)) ? planeOf(first) : null;
    const start = plane && partOn(plane, first);
    let end = i + 1;
    if (plane !== null && start !== null) {
      const parts = [start];
      let touch = false;
      for (; end < layers.length; end++) {
        const layer = layers[end]!;
        // What cannot be seen is not in the way.
        if (!(layer.opacity > 0)) continue;
        const part = isPart(layer) && layer.thing === first.thing && layer.fixed === first.fixed && sameFocus(layer.defocus, first.defocus) ? partOn(plane, layer) : null;
        if (part === null) break;
        touch ||= parts.some(({ box }) => meet(box, part.box));
        parts.push(part);
      }
      if (touch && ((motion && goesFar(seen, first, plane, parts)) || (focus && isSoft(seen, first, plane, parts)))) {
        out.push(sheetOf(first, plane, parts));
        any = true;
        i = end;
        continue;
      }
    }
    // Where no two parts touch, no two of the rest do; and where nothing is blurred, none of the rest is.
    out.push(...layers.slice(i, end));
    i = end;
  }
  return any ? out : layers;
}

/** Whether a layer may be a part of a sheet: one that does no more to the picture than lie on it, has no motion in it that is not its own, and says where it is while the shutter is open. */
const isPart = ({ opacity, kind, blend, thing, picture, open, close }: DrawLayer): boolean =>
  opacity > 0 && kind !== "backdrop" && blend === "normal" && thing !== null && picture?.holdsMotion !== true && open != null && close != null;

const movesIn = (seen: Seen, layer: DrawLayer): boolean => {
  const { open, close } = cameraOf(seen, layer);
  return open != null && close != null && !(isStill(layer.open, layer.close) && isStill(open, close));
};

const sameFocus = (a: Defocus | null, b: Defocus | null): boolean => a === b || (a !== null && b !== null && a.strength === b.strength && a.focus === b.focus);

const sized = ([x, y, z]: Vec3, by: number): Vec3 => [x / by, y / by, z / by];

/** The plane of a layer; null for one that has no area at the frame. */
function planeOf({ model, open, close }: DrawLayer): Plane | null {
  const back = inverse(model);
  if (back === null) return null;
  const [ax, ay, az] = [model[0]!, model[1]!, model[2]!];
  const across = sized([ax, ay, az], Math.hypot(ax, ay, az));
  // Straight down from there: a layer may be drawn askew.
  const lean = across[0] * model[4]! + across[1] * model[5]! + across[2] * model[6]!;
  const straight: Vec3 = [model[4]! - lean * across[0], model[5]! - lean * across[1], model[6]! - lean * across[2]];
  const down = sized(straight, Math.hypot(...straight));
  const ahead: Vec3 = [across[1] * down[2] - across[2] * down[1], across[2] * down[0] - across[0] * down[2], across[0] * down[1] - across[1] * down[0]];
  const at: Mat4 = [...across, 0, ...down, 0, ...ahead, 0, model[12]!, model[13]!, model[14]!, 1];
  const there = inverse(at);
  if (there === null || !at.every(Number.isFinite)) return null;
  const own = multiply(back, at);
  return { model: at, open: multiply(open, own), close: multiply(close, own), back: there };
}

const cornersOf = ({ width, height }: DrawLayer): Vec3[] => [[0, 0, 0], [width, 0, 0], [width, height, 0], [0, height, 0]];

/** The same number on every frame on which a thing has only moved. */
const tidy = (value: number, i: number): number => (i < 12 ? Math.round(value * 1e9) / 1e9 : Math.round(value * 1e6) / 1e6) + 0;

/** Where a layer is on a plane, with its corners; null when it does not lie in it, or does not stay where it is on it while the shutter is open. */
function placeOn(plane: Plane, layer: DrawLayer): { at: Mat4; corners: Vec3[] } | null {
  const at = multiply(plane.back, layer.model);
  const corners: Vec3[] = [];
  for (const corner of cornersOf(layer)) {
    const [x, y, z] = transformPoint(at, corner);
    for (const end of ["open", "close"] as const) {
      const [a, b] = [transformPoint(plane[end], [x, y, 0]), transformPoint(layer[end], corner)];
      if (!(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= NEAR)) return null;
    }
    if (!(Math.abs(z) <= NEAR)) return null;
    corners.push([x, y, 0]);
  }
  return { at: at.map(tidy), corners };
}

/** A layer as a part of the sheet that lies in a plane; null for one that is not to be on it, or has a mask that goes its own way. */
function partOn(plane: Plane, layer: DrawLayer): Part | null {
  const place = placeOn(plane, layer);
  if (place === null) return null;
  const { mask } = layer;
  const by = mask === null ? null : mask.layer.picture?.holdsMotion === true ? null : partOn(plane, mask.layer);
  if (mask !== null && by === null) return null;
  const { at, corners } = place;
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  // A line round it is half outside, and as wide there as the layer is large.
  const more = TOUCH / 2 + (Math.abs(layer.stroke?.width ?? 0) / 2) * Math.max(Math.hypot(at[0]!, at[1]!), Math.hypot(at[4]!, at[5]!));
  return {
    layer: { ...layer, model: at, open: at, close: at, fixed: false, defocus: null, thing: null, mask: mask && { ...mask, layer: by!.layer } },
    box: { x0: Math.min(...xs) - more, y0: Math.min(...ys) - more, x1: Math.max(...xs) + more, y1: Math.max(...ys) + more },
  };
}

const meet = (a: Rect, b: Rect): boolean => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

const around = (parts: readonly Part[]): Rect =>
  parts.map(({ box }) => box).reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }));

/** Whether any of the parts goes so far while the shutter is open that a seam would be seen. */
function goesFar(seen: Seen, first: DrawLayer, plane: Plane, parts: readonly Part[]): boolean {
  const camera = cameraOf(seen, first);
  const [open, close] = [layerHomography(camera.open, plane.open, seen.width, seen.height), layerHomography(camera.close, plane.close, seen.width, seen.height)];
  // Edge on at one end of the shutter: it is nowhere then, and has come from there.
  if (open === null || close === null) return true;
  const { x0, y0, x1, y1 } = around(parts);
  return ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const).some(([x, y]) => {
    const [[ax, ay, aw], [bx, by, bw]] = [open, close].map((h) => [h[0]! * x + h[1]! * y + h[2]!, h[3]! * x + h[4]! * y + h[5]!, h[6]! * x + h[7]! * y + h[8]!]) as [Vec3, Vec3];
    return !(aw > 0 && bw > 0) || Math.hypot(ax / aw - bx / bw, ay / aw - by / bw) >= LEAST;
  });
}

/** Whether the camera leaves any of the parts so soft that a seam would be seen. */
function isSoft(seen: Seen, first: DrawLayer, { model }: Plane, parts: readonly Part[]): boolean {
  const h = first.defocus && layerHomography(cameraOf(seen, first).viewProj, model, seen.width, seen.height);
  return h !== null && spreadOf(first.defocus!, h, around(parts)) >= LEAST;
}

/** The sheet with the parts on it, in the place of the first of them. */
function sheetOf(first: DrawLayer, { model, open, close }: Plane, parts: readonly Part[]): DrawLayer {
  // The line round a box is no part of its size, as it is for any layer.
  const [xs, ys] = [0, 1].map((axis) => parts.flatMap(({ layer }) => cornersOf(layer).map((corner) => transformPoint(layer.model, corner)[axis]!))) as [number[], number[]];
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)].map((v) => tidy(v, 12)) as [number, number];
  const [width, height] = [Math.max(...xs) - x0, Math.max(...ys) - y0].map((side) => Math.max(1, tidy(side, 12))) as [number, number];
  const shift = translation(-x0, -y0, 0);
  const moved = (layer: DrawLayer): DrawLayer => {
    const at = multiply(shift, layer.model).map(tidy);
    return { ...layer, model: at, open: at, close: at, mask: layer.mask && { ...layer.mask, layer: moved(layer.mask.layer) } };
  };
  // Straight down on it, from no particular height: all that is on it is flat.
  const seen: Mat4 = [2 / width, 0, 0, 0, 0, -2 / height, 0, 0, 0, 0, 1, 0, -1, 1, 0, 1];
  const from = translation(x0, y0, 0);
  return {
    id: first.id, kind: "picture", opacity: 1, blend: "normal", shape: null, fill: null, paintBox: null, stroke: null, trim: null, wobble: null, edges: null, source: null,
    picture: {
      width, height, layers: parts.map(({ layer }) => moved(layer)),
      camera: { viewProj: seen, open: seen, close: seen, rest: seen }, clip: null, edge: null, effects: [], blur: 0, holdsMotion: false,
    },
    effects: [], blur: 0, defocus: first.defocus, mask: null, width, height, ax: 0.5, ay: 0.5,
    model: multiply(model, from), open: multiply(open, from), close: multiply(close, from), fixed: first.fixed, depth: first.depth, thing: first.thing,
  };
}
