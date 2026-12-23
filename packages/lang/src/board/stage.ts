/**
 * One scene as the storyboard asks about it: the layers that are there during
 * it, where they are on any of its frames, and what of them lies in the picture.
 */
import { cameraAtRest, cameraPose, cameraTracks, finishTracks, type CameraPose } from "../timeline/camera.js";
import type { ColorTracks, Effect, Layer, Mat4, SceneInfo, Timeline, Tracks } from "../timeline/ir.js";
import type { Vec3 } from "../timeline/mat.js";
import { around, isPanel } from "../timeline/picture.js";
import { layerIndex, layersAt, type LayerIndex, type LayersAt } from "../timeline/placement.js";

/** The first and the last whole frame of something. */
export interface Span {
  first: number;
  last: number;
}

export interface Stage extends Span {
  /** The piece with this scene and the layers that are there during it, and no others: a long piece has thousands. While another scene is there as well, that one is not in it. */
  tl: Timeline;
  /** The frames that are the scene's alone, between its transitions; null when there are none. */
  alone: Span | null;
  index: LayerIndex;
  /** When each of those layers is there: within the scene, and only while all the groups around it are. */
  life: Map<string, Span>;
  parentOf(layer: Layer): Layer | undefined;
  /** Whether a layer serves as a mask, or is in a group that does: then it is not seen itself. */
  isMask(layer: Layer): boolean;
  at(frame: number): LayersAt;
  camera(frame: number): CameraPose;
  /** From the world to the picture, as something is seen on a frame: by the camera, or by the one at rest for what ignores it. */
  viewOf(what: { fixed: boolean }, frame: number): Mat4;
  /** The tracks that the camera and the finish are on during the scene: its own, and for what it does not set the piece's. */
  cameraTracks: Tracks;
  finishTracks: Tracks;
  /** The palette names that change during the scene. */
  colorTracks: ColorTracks;
  /** What is done to the frames of the scene as a whole. */
  effects: readonly Effect[];
}

/** As deep as the frame recipe follows parents. */
const MAX_PARENT_DEPTH = 64;

/** The whole frames of a span; null when it holds none, or its ends are not numbers. */
export function wholeFrames(start: number, end: number): Span | null {
  const first = Math.ceil(start);
  const last = Math.ceil(end) - 1;
  return first <= last ? { first, last } : null;
}

/** The frames of a scene on which no other one is seen: without the transition into it, and without that into the next. */
export function aloneIn({ scenes }: Timeline, scene: SceneInfo, { first, last }: Span): Span | null {
  const next = scenes[scenes.indexOf(scene) + 1];
  const [from, to] = [scene.start + (scene.transition?.length ?? 0), next !== undefined && next.transition !== null ? next.start : Infinity];
  return wholeFrames(Math.max(first, from), Math.min(last + 1, to));
}

/** What `make` gives for a key, made once. */
function once<K, V>(make: (key: K) => V): (key: K) => V {
  const made = new Map<K, V>();
  return (key) => {
    let value = made.get(key);
    if (value === undefined) made.set(key, (value = make(key)));
    return value;
  };
}

export function stageOf(tl: Timeline, byId: Map<string, Layer>, scene: SceneInfo, { first, last }: Span): Stage {
  const life = new Map<string, Span>();
  const layers = tl.layers.filter((layer) => {
    if (layer.scene !== null && layer.scene !== scene.name) return false;
    const span = { first, last };
    let cur: Layer | undefined = layer;
    for (let i = 0; cur !== undefined && i < MAX_PARENT_DEPTH; i++) {
      span.first = Math.max(span.first, Math.ceil(cur.start));
      span.last = Math.min(span.last, Math.ceil(cur.end) - 1);
      cur = cur.parent === null ? undefined : byId.get(cur.parent);
    }
    if (!(span.first <= span.last)) return false;
    life.set(layer.id, span);
    return true;
  });
  const own = { ...tl, layers, scenes: [scene] };
  const index = layerIndex(own);
  const camera = once((frame: number) => cameraPose(own, frame, frame, scene));
  const rest = cameraAtRest(own).viewProj;
  return {
    tl: own, index, first, last, life, alone: aloneIn(tl, scene, { first, last }),
    parentOf: (layer) => (layer.parent === null ? undefined : index.byId.get(layer.parent)),
    isMask: (layer) => index.masks.has(layer.id) || around(layer, index.byId, (group) => index.masks.has(group.id)) !== null,
    at: once((frame: number) => layersAt(own, frame, index, scene)),
    camera, viewOf: ({ fixed }, frame) => (fixed ? rest : camera(frame).viewProj),
    cameraTracks: cameraTracks(tl, scene),
    finishTracks: finishTracks(tl, scene),
    colorTracks: scene.colors,
    effects: scene.effects,
  };
}

/** A layer's box in its own coordinates, where its anchor is at (0, 0). */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
function boxAt(places: LayersAt, layer: Layer): Box {
  const { width, height } = places.box(layer);
  return { x0: -layer.anchorX * width, y0: -layer.anchorY * height, x1: (1 - layer.anchorX) * width, y1: (1 - layer.anchorY) * height };
}
export const boxOf = (stage: Stage, layer: Layer, frame: number): Box => boxAt(stage.at(frame), layer);

/** A picture, as far as places in it go: the frame, or that of a group that is drawn as one. */
type Size = Pick<Timeline, "width" | "height">;

/** A corner of what is left of a box in the picture: where it is on the box, and where in the picture, in output pixels. */
export interface Corner {
  u: number;
  v: number;
  x: number;
  y: number;
}
/** A corner before the divide by its depth, `w`: up to there everything is linear, and a cut edge has its new corner by simple proportion. */
type Raw = [cx: number, cy: number, w: number, u: number, v: number];
/** How far inside each side a corner is; negative is outside. Things are cut off a little before the camera, where they would be infinitely large. */
const AHEAD = (p: Raw): number => p[2] - 1;
const SIDES: ((p: Raw) => number)[] = [AHEAD, (p) => p[2] + p[0], (p) => p[2] - p[0], (p) => p[2] + p[1], (p) => p[2] - p[1]];

/**
 * What a camera sees of a box, as the corners of a flat outline: the part that lies in the picture, or with `whole`
 * all that is ahead of the camera. No corners when that is nothing, or the box is nowhere at all.
 */
export function outlineIn(tl: Size, viewProj: Mat4, model: Mat4, box: Box, whole = false): Corner[] {
  // Written out: this runs for every layer on every panel, and a long piece has a hundred of each.
  const raw = (u: number, v: number): Raw => {
    const x = model[0]! * u + model[4]! * v + model[12]!;
    const y = model[1]! * u + model[5]! * v + model[13]!;
    const z = model[2]! * u + model[6]! * v + model[14]!;
    return [
      viewProj[0]! * x + viewProj[4]! * y + viewProj[8]! * z + viewProj[12]!,
      viewProj[1]! * x + viewProj[5]! * y + viewProj[9]! * z + viewProj[13]!,
      viewProj[3]! * x + viewProj[7]! * y + viewProj[11]! * z + viewProj[15]!, u, v,
    ];
  };
  let rest = [raw(box.x0, box.y0), raw(box.x1, box.y0), raw(box.x1, box.y1), raw(box.x0, box.y1)];
  if (!rest.every((p) => Number.isFinite(p[0] + p[1] + p[2] + p[3] + p[4]))) return [];
  for (const inside of whole ? [AHEAD] : SIDES) {
    if (rest.every((p) => inside(p) >= 0)) continue;
    rest = rest.flatMap((b, i) => {
      const a = rest[(i + rest.length - 1) % rest.length]!;
      const [da, db] = [inside(a), inside(b)];
      const cut = da >= 0 !== db >= 0 ? [a.map((n, k) => n + ((b[k]! - n) * da) / (da - db)) as Raw] : [];
      return db >= 0 ? [...cut, b] : cut;
    });
  }
  return rest.map(([cx, cy, w, u, v]) => ({ u, v, x: ((cx / w + 1) / 2) * tl.width, y: ((1 - cy / w) / 2) * tl.height }));
}

/** What is left of an outline inside another one. Neither has a dent, since both are boxes seen by a camera. */
export function cutTo(outline: Corner[], by: Corner[]): Corner[] {
  const turned = by.reduce((sum, b, i) => {
    const a = by[(i + by.length - 1) % by.length]!;
    return sum + a.x * b.y - b.x * a.y;
  }, 0);
  if (turned === 0) return [];
  let rest = outline;
  by.forEach((b, i) => {
    const a = by[(i + by.length - 1) % by.length]!;
    /** How far a corner is on the inner side of this edge. */
    const inside = (p: Corner): number => Math.sign(turned) * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
    rest = rest.flatMap((q, k) => {
      const o = rest[(k + rest.length - 1) % rest.length]!;
      const [from, to] = [inside(o), inside(q)];
      const part = from / (from - to);
      const cut = from >= 0 !== to >= 0 ? [{ u: o.u + (q.u - o.u) * part, v: o.v + (q.v - o.v) * part, x: o.x + (q.x - o.x) * part, y: o.y + (q.y - o.y) * part }] : [];
      return to >= 0 ? [...cut, q] : cut;
    });
  });
  return rest;
}

/**
 * What is seen of a layer's box on a frame by a camera: what lies in the picture, without what the panels around the layer
 * cut off. With `whole`, all of the box that is ahead of the camera.
 */
export function outlineOf(tl: Size, places: LayersAt, parentOf: Stage["parentOf"], viewProj: Mat4, layer: Layer, frame: number, whole = false): Corner[] {
  let outline = outlineIn(tl, viewProj, places.world(layer, frame), boxAt(places, layer), whole);
  for (let cur = parentOf(layer), i = 0; !whole && cur !== undefined && i < MAX_PARENT_DEPTH; i++, cur = parentOf(cur)) {
    if (isPanel(cur) && cur.clip) outline = cutTo(outline, outlineIn(tl, viewProj, places.world(cur, frame), boxAt(places, cur), true));
  }
  return outline;
}

/** The area of a flat outline, in square pixels. */
export const areaOf = (outline: Corner[]): number =>
  Math.abs(outline.reduce((sum, b, i) => {
    const a = outline[(i + outline.length - 1) % outline.length]!;
    return sum + a.x * b.y - b.x * a.y;
  }, 0)) / 2;

/** Farther from the frame than this, in pixels, is nowhere: the numbers are too large to draw with. */
const NOWHERE = 1e6;

/** Where a point of the world is seen, in output pixels; null when it is behind the camera or nowhere at all. */
export function seenAt(tl: Size, viewProj: Mat4, [x, y, z]: Vec3): [number, number] | null {
  const row = (i: number): number => viewProj[i]! * x + viewProj[4 + i]! * y + viewProj[8 + i]! * z + viewProj[12 + i]!;
  const w = row(3);
  if (!(w > 1e-6)) return null;
  const p: [number, number] = [((row(0) / w + 1) / 2) * tl.width, ((1 - row(1) / w) / 2) * tl.height];
  return p.every((n) => Math.abs(n) < NOWHERE) ? p : null;
}

/** Whether a point lies in the picture. */
export const inFrame = (tl: Timeline, [x, y]: [number, number]): boolean => x >= 0 && x <= tl.width && y >= 0 && y <= tl.height;
