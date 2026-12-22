/**
 * Where the layers are at a frame: each in its parent, how large it is, and
 * from there in the world. The frame recipe draws from this, and the
 * storyboard follows a layer from frame to frame with it.
 */
import { cameraAtRest, cameraPose, sceneAt, type CameraPose } from "./camera.js";
import type { Layer, Mat4, SceneInfo, ShapeSpec, Slot, TextSpec, Timeline, Track } from "./ir.js";
import { multiply, rotationX, rotationY, rotationZ, scaling, transformPoint, translation, type Vec3 } from "./mat.js";
import { pathBounds } from "./path.js";
import { evalTrack, evalTrackFrom } from "./tracks.js";

const RAD = Math.PI / 180;
/** The most groups a layer is looked for in: a loop of parents ends. */
const MAX_PARENT_DEPTH = 64;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

// ---------------------------------------------------------------------------
// Sizes
// ---------------------------------------------------------------------------

/** Size of the box a shape occupies. */
export function shapeBox(shape: ShapeSpec): { w: number; h: number } {
  switch (shape.kind) {
    case "rect":
    case "ellipse":
      return { w: shape.w, h: shape.h };
    case "poly":
    case "star":
      return { w: 2 * shape.r, h: 2 * shape.r };
    case "line":
      return { w: Math.abs(shape.x2 - shape.x1), h: Math.abs(shape.y2 - shape.y1) };
    case "path": {
      const b = pathBounds(shape.d);
      return { w: b.w, h: b.h };
    }
  }
}

/** About how large a text is, in its own pixels: letters are a little over half as wide as they are high. */
export function textExtent(text: TextSpec): { width: number; height: number } {
  const lines = text.text.split("\n");
  const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
  const width = longest * (0.55 * text.size + text.tracking);
  const height = lines.length * 1.2 * text.size;
  return width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height) ? { width, height } : { width: 0, height: 0 };
}

/** A shape with its numbers as they are at a time, and the size of the layer's box. */
export interface Resolved {
  shape: ShapeSpec | null;
  width: number;
  height: number;
}

/** Shape numbers and box size at time `at`, as seen from frame `from`. */
function resolveBox(tl: Timeline, layer: Layer, at: number, from: number): Resolved {
  const value = (track: Track | undefined, fallback: number): number => evalTrackFrom(track, at, from, fallback);
  if (layer.kind === "shape" && layer.shape) {
    let shape = layer.shape;
    if (shape.kind === "rect") {
      shape = {
        kind: "rect",
        w: value(layer.tracks.w, shape.w),
        h: value(layer.tracks.h, shape.h),
        radius: value(layer.tracks.radius, shape.radius),
      };
    } else if (shape.kind === "ellipse") {
      shape = { kind: "ellipse", w: value(layer.tracks.w, shape.w), h: value(layer.tracks.h, shape.h) };
    }
    const box = shapeBox(shape);
    return { shape, width: box.w, height: box.h };
  }
  if (layer.kind === "image") {
    const src = layer.source ? tl.sources[layer.source] : undefined;
    return {
      shape: null,
      width: value(layer.tracks.w, src?.width ?? 0),
      height: value(layer.tracks.h, src?.height ?? 0),
    };
  }
  return { shape: null, width: 0, height: 0 };
}

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

/**
 * Where a layer is that was given no `pos`: the middle of the frame, or in a group the group's own point, or its slot.
 * A line that has no slot is where its points say. They are places already, and its box is only what lies between them.
 */
export function restPosition(layer: Layer, width: number, height: number): [number, number] {
  if (layer.slot !== null) return [0, 0];
  const { shape } = layer;
  if (shape?.kind === "line") {
    const between = (a: number, b: number, anchor: number): number => Math.min(a, b) + anchor * Math.abs(b - a);
    return [between(shape.x1, shape.x2, layer.anchorX), between(shape.y1, shape.y2, layer.anchorY)];
  }
  return layer.parent === null ? [width / 2, height / 2] : [0, 0];
}

/**
 * What a layer says itself of its place, turn and size at time `at`, as seen from frame `from`, with the offsets that
 * others have added: from its own coordinates, before its anchor is taken off, to those of its slot, its parent or its
 * scene, whichever is nearest around it.
 */
export function placement(tl: Timeline, layer: Layer, at: number, from: number): Mat4 {
  const t = layer.tracks;
  const rest = restPosition(layer, tl.width, tl.height);
  // Most layers have few of these.
  const value = (track: Track | undefined, fallback: number): number => (track === undefined ? fallback : evalTrackFrom(track, at, from, fallback));
  let m = translation(value(t.posX, rest[0]) + value(t.dx, 0), value(t.posY, rest[1]) + value(t.dy, 0), value(t.posZ, 0) + value(t.dz, 0));
  const rotate = value(t.rotate, 0) + value(t.dRotate, 0);
  const tiltY = value(t.tiltY, 0) + value(t.dTiltY, 0);
  const tiltX = value(t.tiltX, 0) + value(t.dTiltX, 0);
  if (rotate !== 0) m = multiply(m, rotationZ(rotate));
  if (tiltY !== 0) m = multiply(m, rotationY(tiltY));
  if (tiltX !== 0) m = multiply(m, rotationX(tiltX));
  const scale = value(t.dScale, 1);
  const sx = value(t.scaleX, 1) * scale;
  const sy = value(t.scaleY, 1) * scale;
  return sx !== 1 || sy !== 1 ? multiply(m, scaling(sx, sy, 1)) : m;
}

/** What is looked up in a timeline again and again. Whoever asks for many frames makes it once. */
export interface LayerIndex {
  byId: Map<string, Layer>;
  /** Where the elements of each scene sit in the world. */
  origins: Map<string, Vec3>;
  /** Whether anything in the piece moves in steps. */
  steps: boolean;
}
export const layerIndex = (tl: Timeline): LayerIndex => ({
  byId: new Map(tl.layers.map((l) => [l.id, l] as const)),
  origins: new Map(tl.scenes.map((s) => [s.name, s.origin] as const)),
  steps: tl.layers.some((l) => l.step !== null),
});

/**
 * Where the layers are at one frame, and how much of them shows. Where a time `t` is asked for, it is the frame or an end
 * of its shutter, and is read from the frame's side of any cut.
 */
export interface LayersAt {
  /** Whether the frame lies in the layer's life, and in those of all the groups around it. */
  alive(layer: Layer): boolean;
  /** Its opacity with those of the groups around it, 0 to 1. */
  opacity(layer: Layer): number;
  /** Whether its time, or that of a group around it, moves in steps. */
  stepped(layer: Layer): boolean;
  /** The time its tracks are read at: `t` itself, or for what moves in steps the start of the step that the frame is in. */
  clock(layer: Layer, t: number): number;
  /** Shape numbers and box size; at the frame, unless a time is given. */
  box(layer: Layer, t?: number): Resolved;
  /** From the layer's own coordinates, before its anchor is taken off, to those of its parent. */
  local(layer: Layer, t: number): Mat4;
  /** From the layer's own coordinates, before its anchor is taken off, to the world: for a layer that ignores the camera, the world as the camera at rest has it. */
  world(layer: Layer, t: number): Mat4;
}

export function layersAt(tl: Timeline, frame: number, { byId, origins, steps }: LayerIndex = layerIndex(tl), scene: SceneInfo | null = sceneAt(tl, frame)): LayersAt {
  const parentOf = (layer: Layer): Layer | undefined => (layer.parent === null ? undefined : byId.get(layer.parent));

  const alive = (layer: Layer): boolean => {
    let cur: Layer | undefined = layer;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
      if (!(frame >= cur.start && frame < cur.end)) return false;
      cur = parentOf(cur);
    }
    return true;
  };

  /** What sets the beat for a layer: itself, or the nearest group around it that moves in steps. */
  const beatOf = (layer: Layer): Layer | undefined => {
    let cur: Layer | undefined = steps ? layer : undefined;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
      if (cur.step !== null && cur.step > 0) return cur;
      cur = parentOf(cur);
    }
    return undefined;
  };
  const clock = (layer: Layer, t: number): number => {
    const beat = beatOf(layer);
    // A hair more, because a step need not be a whole number of frames: noise must not hold one for a frame too long.
    return beat === undefined ? t : beat.start + Math.floor((frame - beat.start) / beat.step! + 1e-9) * beat.step!;
  };

  const own = (layer: Layer, t: number): Mat4 => placement(tl, layer, clock(layer, t), clock(layer, frame));

  /** Where in its parent a slot is, and how far the layer in it is turned. */
  const spotOf = (slot: Slot, parent: Layer | undefined, t: number): { point: Vec3; turned: number } => {
    if (!("ring" in slot)) return { point: [slot.x, slot.y, slot.z], turned: slot.rotate };
    const ring = (name: "radius" | "turn"): number => (parent === undefined ? 0 : evalTrackFrom(parent.tracks[name], clock(parent, t), clock(parent, frame), 0));
    const angle = slot.ring + ring("turn");
    const radius = ring("radius");
    return { point: [radius * Math.cos(angle * RAD), radius * Math.sin(angle * RAD), 0], turned: slot.face === "out" ? angle + 90 : 0 };
  };
  const local = (layer: Layer, t: number): Mat4 => {
    if (layer.slot === null) return own(layer, t);
    const { point, turned } = spotOf(layer.slot, parentOf(layer), t);
    const slot = translation(...point);
    return multiply(turned === 0 ? slot : multiply(slot, rotationZ(turned)), own(layer, t));
  };

  const cameras = new Map<number, CameraPose>();
  /**
   * What a layer has around it that is to face the camera: its slot's place in the parent and the parent's size, but
   * the camera's own directions.
   */
  const facing = (layer: Layer, slot: Slot, parent: Layer, around: Mat4, t: number): Mat4 => {
    let camera = cameras.get(layer.fixed ? Number.NaN : t);
    if (camera === undefined) cameras.set(layer.fixed ? Number.NaN : t, (camera = layer.fixed ? cameraAtRest(tl) : cameraPose(tl, t, frame, scene)));
    const v = camera.view;
    const size = Math.hypot(around[0]!, around[1]!, around[2]!);
    const [x, y, z] = transformPoint(around, spotOf(slot, parent, t).point);
    return [
      v[0]! * size, v[4]! * size, v[8]! * size, 0,
      v[1]! * size, v[5]! * size, v[9]! * size, 0,
      v[2]! * size, v[6]! * size, v[10]! * size, 0,
      x, y, z, 1,
    ];
  };

  const placed = new Map<number, Map<Layer, Mat4>>();
  /** To the coordinates of the layer's scene. */
  const inScene = (layer: Layer, t: number, depth = 0): Mat4 => {
    let known = placed.get(t);
    if (known === undefined) placed.set(t, (known = new Map()));
    let m = known.get(layer);
    if (m !== undefined) return m;
    const parent = depth < MAX_PARENT_DEPTH ? parentOf(layer) : undefined;
    if (parent === undefined) m = local(layer, t);
    else {
      const around = inScene(parent, t, depth + 1);
      const { slot } = layer;
      m = slot !== null && "ring" in slot && slot.face === "camera"
        ? multiply(facing(layer, slot, parent, around, t), own(layer, t))
        : multiply(around, local(layer, t));
    }
    known.set(layer, m);
    return m;
  };
  const world = (layer: Layer, t: number): Mat4 => {
    const m = inScene(layer, t);
    // What ignores the camera is not where the scene is in the world, but where the picture is.
    const o = layer.scene === null || layer.fixed ? undefined : origins.get(layer.scene);
    return o && (o[0] !== 0 || o[1] !== 0 || o[2] !== 0) ? multiply(translation(o[0], o[1], o[2]), m) : m;
  };

  const opacity = (layer: Layer): number => {
    let o = 1;
    let cur: Layer | undefined = layer;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
      const now = clock(cur, frame);
      o *= clamp(evalTrack(cur.tracks.opacity, now, 1), 0, 1);
      if (cur.tracks.dOpacity !== undefined) o *= clamp(evalTrack(cur.tracks.dOpacity, now, 1), 0, 1);
      cur = parentOf(cur);
    }
    return o;
  };

  return {
    alive, opacity, clock, local, world,
    stepped: (layer) => beatOf(layer) !== undefined,
    box: (layer, t = frame) => resolveBox(tl, layer, clock(layer, t), clock(layer, frame)),
  };
}
