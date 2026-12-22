import type { BlendMode, Layer, Mat4, Paint, RGBA, Shadow, ShapeSpec, Stroke, TextSpec, Timeline, Tracks } from "./ir.js";
import {
  identity, lookAt, multiply, perspective, rotationX, rotationY, rotationZ, scaling, transformPoint, translation,
  type Vec3,
} from "./mat.js";
import { drawOrder, type OrderItem } from "./order.js";
import { pathBounds } from "./path.js";
import { evalTrack, evalTrackFrom } from "./tracks.js";

/** Frames each side of the frame time that the shutter is open: a 180-degree shutter, centred. */
export const SHUTTER = 0.25;

const RAD = Math.PI / 180;
const MIN_ZOOM = 0.001;
const MAX_ZOOM = 1000;
const MAX_PITCH = 89;
const NEAR = 1;
const FAR = 1e6;
/** Depth reported for backdrops, which sit behind everything. */
const BACKDROP_DEPTH = 1e9;
/** The most groups a layer is looked for in: a loop of parents ends. */
const MAX_PARENT_DEPTH = 64;
/** A box this thin, in pixels, has no picture that could be stretched, and what it would have to be stretched by can be too large for a number. */
const THIN = 1e-6;

/** One layer of one frame, with every number resolved. This is all the engine needs to draw it. */
export interface DrawLayer {
  /** What the layer is called. Nothing may be drawn from it: it is not in the key of a segment (see `segmentKey`). */
  id: string;
  kind: "shape" | "text" | "image" | "backdrop";
  opacity: number;
  blend: BlendMode;
  /** Shape with its numbers resolved at the frame. */
  shape: ShapeSpec | null;
  fill: Paint | null;
  stroke: Stroke | null;
  shadow: Shadow | null;
  /** Portion of the outline to draw, 0..1 each; null means the whole outline. */
  trim: [number, number] | null;
  text: TextSpec | null;
  source: string | null;
  /** Content box in pixels. 0 x 0 for text, whose box only the rasterizer knows. */
  width: number;
  height: number;
  ax: number;
  ay: number;
  /** World matrix at the frame, at shutter open, and at shutter close. Maps box coordinates to the world. */
  model: Mat4;
  open: Mat4;
  close: Mat4;
  /** Distance of the layer's position in front of the camera. */
  depth: number;
}

export interface FinishDraw {
  exposure: number;
  contrast: number;
  saturation: number;
  temperature: number;
  vignette: number;
  grain: number;
  rgbsplit: number;
  flash: number;
  /** White when there is no flash, whatever the tracks say, so that a frame without one is the same for every colour. */
  flashColor: [number, number, number];
  seed: number;
}

export interface FrameRecipe {
  frame: number;
  width: number;
  height: number;
  /** Draw order: backdrops, then far to near, with layers that lie in one plane in source order. */
  layers: DrawLayer[];
  camera: { viewProj: Mat4; open: Mat4; close: Mat4 };
  finish: FinishDraw;
}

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

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** About how large a text is, in its own pixels: letters are a little over half as wide as they are high. */
export function textExtent(text: TextSpec): { width: number; height: number } {
  const lines = text.text.split("\n");
  const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
  const width = longest * (0.55 * text.size + text.tracking);
  const height = lines.length * 1.2 * text.size;
  return width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height) ? { width, height } : { width: 0, height: 0 };
}

/**
 * How far a layer's ink may reach past its box, in box pixels. Used only to tell whether two
 * layers can overlap on screen, so it errs on the large side. A text has no box in the recipe,
 * so its whole size is guessed from its letters.
 */
function reachOf(layer: Layer): number {
  let reach = 0;
  const stroke = layer.kind === "text" ? layer.text?.stroke : layer.stroke;
  if (stroke) reach += 2 * Math.abs(stroke.width);
  if (layer.shadow) reach += 1.5 * Math.abs(layer.shadow.blur) + Math.max(Math.abs(layer.shadow.x), Math.abs(layer.shadow.y));
  if (layer.kind === "text" && layer.text) {
    const lines = layer.text.text.split("\n");
    const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
    reach += Math.max(longest * (1.2 * Math.abs(layer.text.size) + Math.abs(layer.text.tracking)), lines.length * 1.2 * Math.abs(layer.text.size));
  }
  return reach;
}

/**
 * Where a layer is that was given no `pos`, in the frame or in its group: the middle of the frame, or the group's
 * own point. A line is where its points say. They are places already, and its box is only what lies between them.
 */
export function restPosition(layer: Layer, width: number, height: number): [number, number] {
  const { shape } = layer;
  if (shape?.kind === "line") {
    const between = (a: number, b: number, anchor: number): number => Math.min(a, b) + anchor * Math.abs(b - a);
    return [between(shape.x1, shape.x2, layer.anchorX), between(shape.y1, shape.y2, layer.anchorY)];
  }
  return layer.parent === null ? [width / 2, height / 2] : [0, 0];
}

/** The camera at one time. */
export interface CameraPose {
  eye: Vec3;
  /** The point it looks at, and how far that is from its eye. */
  look: Vec3;
  distance: number;
  /** Degrees. */
  yaw: number;
  pitch: number;
  roll: number;
  /** The world as the camera has it: X right, Y down, Z ahead. */
  view: Mat4;
  viewProj: Mat4;
}

/** The camera at time `at`, as seen from frame `from`: a cut between the two is not crossed (see `evalTrackFrom`). */
export function cameraPose(tl: Timeline, at: number, from = at): CameraPose {
  const t = tl.camera.tracks;
  const value = (track: Tracks[string] | undefined, fallback: number): number => evalTrackFrom(track, at, from, fallback);
  const look: Vec3 = [value(t.lookX, tl.width / 2), value(t.lookY, tl.height / 2), value(t.lookZ, 0)];
  const zoom = clamp(value(t.zoom, 1), MIN_ZOOM, MAX_ZOOM);
  const yaw = value(t.yaw, 0) * RAD;
  const pitch = clamp(value(t.pitch, 0), -MAX_PITCH, MAX_PITCH) * RAD;
  const roll = value(t.roll, 0) * RAD;
  const f = (tl.camera.lens * tl.width) / 36;
  const d = f / zoom;
  const eye: Vec3 = [
    look[0] + d * Math.sin(yaw) * Math.cos(pitch),
    look[1] - d * Math.sin(pitch),
    look[2] - d * Math.cos(yaw) * Math.cos(pitch),
  ];
  // Camera axes without roll, then the up vector turned about the view axis.
  // Positive roll turns the picture clockwise, so the camera turns the other way.
  const base = lookAt(eye, look, [0, -1, 0]);
  const right0: Vec3 = [base[0]!, base[4]!, base[8]!];
  const down0: Vec3 = [base[1]!, base[5]!, base[9]!];
  const s = Math.sin(roll);
  const c = Math.cos(roll);
  const up: Vec3 = [-(right0[0] * s + down0[0] * c), -(right0[1] * s + down0[1] * c), -(right0[2] * s + down0[2] * c)];
  const view = lookAt(eye, look, up);
  return { eye, look, distance: d, yaw: yaw / RAD, pitch: pitch / RAD, roll: roll / RAD, view, viewProj: multiply(perspective(f, tl.width, tl.height, NEAR, FAR), view) };
}

/** Camera position and combined view-projection matrix at a (possibly fractional) frame. */
export function cameraAt(tl: Timeline, frame: number): { eye: Vec3; viewProj: Mat4 } {
  const { eye, viewProj } = cameraPose(tl, frame);
  return { eye, viewProj };
}

interface Resolved {
  shape: ShapeSpec | null;
  width: number;
  height: number;
}

/** Shape numbers and box size at time `at`, as seen from frame `from`. */
function resolveBox(tl: Timeline, layer: Layer, at: number, from = at): Resolved {
  const value = (track: Tracks[string] | undefined, fallback: number): number => evalTrackFrom(track, at, from, fallback);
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

/** What is looked up in a timeline again and again. Whoever asks for many frames makes it once. */
export interface LayerIndex {
  byId: Map<string, Layer>;
  /** Where the elements of each scene sit in the world. */
  origins: Map<string, Vec3>;
}
export const layerIndex = (tl: Timeline): LayerIndex => ({
  byId: new Map(tl.layers.map((l) => [l.id, l] as const)),
  origins: new Map(tl.scenes.map((s) => [s.name, s.origin] as const)),
});

/** Where the layers are at one frame, and how much of them shows: for the recipe, and for the storyboard, which follows a layer from frame to frame. */
export interface LayersAt {
  /** Whether the frame lies in the layer's life, and in those of all the groups around it. */
  alive(layer: Layer): boolean;
  /** Its opacity with those of the groups around it, 0 to 1. */
  opacity(layer: Layer): number;
  /** Shape numbers and box size. */
  box(layer: Layer): Resolved;
  /** From the layer's own coordinates, before its anchor is taken off, to those of its parent, at time `t`. */
  local(layer: Layer, t: number): Mat4;
  /**
   * World matrix of a layer's position frame (before its own anchor shift) at time `t`.
   * Times other than the frame are the ends of its shutter, and are read from the frame's side of any cut.
   */
  world(layer: Layer, t: number): Mat4;
}

export function layersAt(tl: Timeline, frame: number, { byId, origins }: LayerIndex = layerIndex(tl)): LayersAt {
  const worldCache = new Map<string, Mat4>();

  const alive = (layer: Layer): boolean => {
    let cur: Layer | undefined = layer;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
      if (!(frame >= cur.start && frame < cur.end)) return false;
      cur = cur.parent ? byId.get(cur.parent) : undefined;
    }
    return true;
  };

  const local = (layer: Layer, t: number): Mat4 => {
    const tr = layer.tracks;
    const rest = restPosition(layer, tl.width, tl.height);
    const value = (track: Tracks[string] | undefined, fallback: number): number => evalTrackFrom(track, t, frame, fallback);
    let m = translation(value(tr.posX, rest[0]), value(tr.posY, rest[1]), value(tr.posZ, 0));
    const rotate = value(tr.rotate, 0);
    const tiltY = value(tr.tiltY, 0);
    const tiltX = value(tr.tiltX, 0);
    if (rotate !== 0) m = multiply(m, rotationZ(rotate));
    if (tiltY !== 0) m = multiply(m, rotationY(tiltY));
    if (tiltX !== 0) m = multiply(m, rotationX(tiltX));
    const sx = value(tr.scaleX, 1);
    const sy = value(tr.scaleY, 1);
    return sx !== 1 || sy !== 1 ? multiply(m, scaling(sx, sy, 1)) : m;
  };

  const world = (layer: Layer, t: number, depth = 0): Mat4 => {
    const cacheKey = layer.id + "@" + t;
    const hit = worldCache.get(cacheKey);
    if (hit) return hit;
    let m = local(layer, t);
    const parent = layer.parent ? byId.get(layer.parent) : undefined;
    if (parent && depth < MAX_PARENT_DEPTH) {
      m = multiply(world(parent, t, depth + 1), m);
    } else if (layer.scene) {
      const o = origins.get(layer.scene);
      if (o && (o[0] !== 0 || o[1] !== 0 || o[2] !== 0)) m = multiply(translation(o[0], o[1], o[2]), m);
    }
    worldCache.set(cacheKey, m);
    return m;
  };

  const opacity = (layer: Layer): number => {
    let o = 1;
    let cur: Layer | undefined = layer;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
      o *= clamp(evalTrack(cur.tracks.opacity, frame, 1), 0, 1);
      cur = cur.parent ? byId.get(cur.parent) : undefined;
    }
    return o;
  };

  return { alive, opacity, box: (layer) => resolveBox(tl, layer, frame), local, world: (layer, t) => world(layer, t) };
}

export function frameRecipe(tl: Timeline, frame: number): FrameRecipe {
  const { alive, opacity: opacityOf, world } = layersAt(tl, frame);

  const cam = cameraPose(tl, frame);
  const view = cam.view;
  const backdrops: DrawLayer[] = [];
  const placed: { draw: DrawLayer; order: number; reach: number }[] = [];

  tl.layers.forEach((layer, order) => {
    if (layer.kind === "group" || !alive(layer)) return;
    const tr = layer.tracks;

    let fill = layer.fill;
    if (tr.fillR || tr.fillG || tr.fillB || tr.fillA) {
      const base: RGBA = layer.fill?.kind === "solid" ? layer.fill.color : [0, 0, 0, 1];
      fill = {
        kind: "solid",
        color: [evalTrack(tr.fillR, frame, base[0]), evalTrack(tr.fillG, frame, base[1]), evalTrack(tr.fillB, frame, base[2]), evalTrack(tr.fillA, frame, base[3])],
      };
    }

    if (layer.kind === "backdrop") {
      const m = identity();
      backdrops.push({
        id: layer.id, kind: "backdrop", opacity: opacityOf(layer), blend: layer.blend,
        shape: null, fill, stroke: null, shadow: null, trim: null, text: null, source: null,
        width: tl.width, height: tl.height, ax: 0, ay: 0, model: m, open: m, close: m, depth: BACKDROP_DEPTH,
      });
      return;
    }

    const box = resolveBox(tl, layer, frame);
    /**
     * From the box as it is at the frame to the world at time t. The engine has one picture of the layer, the
     * frame's, so where the size is another at t the picture is stretched to it, about the anchor.
     */
    const withAnchor = (t: number): Mat4 => {
      const b = t === frame ? box : resolveBox(tl, layer, t, frame);
      const dx = -layer.anchorX * b.width;
      const dy = -layer.anchorY * b.height;
      const w = world(layer, t);
      let m = dx === 0 && dy === 0 ? w : multiply(w, translation(dx, dy, 0));
      const sx = box.width > THIN && b.width !== box.width ? b.width / box.width : 1;
      const sy = box.height > THIN && b.height !== box.height ? b.height / box.height : 1;
      if (sx !== 1 || sy !== 1) m = multiply(m, scaling(sx, sy, 1));
      return m;
    };
    const model = withAnchor(frame);
    const depth = transformPoint(multiply(view, world(layer, frame)), [0, 0, 0])[2];

    placed.push({
      order,
      reach: reachOf(layer),
      draw: {
        id: layer.id,
        kind: layer.kind as "shape" | "text" | "image",
        opacity: opacityOf(layer),
        blend: layer.blend,
        shape: box.shape,
        fill,
        stroke: layer.stroke,
        shadow: layer.shadow,
        trim: tr.trimStart || tr.trimEnd ? [clamp(evalTrack(tr.trimStart, frame, 0), 0, 1), clamp(evalTrack(tr.trimEnd, frame, 1), 0, 1)] : null,
        text: layer.text,
        source: layer.source,
        width: box.width,
        height: box.height,
        ax: layer.anchorX,
        ay: layer.anchorY,
        model,
        open: layer.motionBlur ? withAnchor(frame - SHUTTER) : model,
        close: layer.motionBlur ? withAnchor(frame + SHUTTER) : model,
        depth,
      },
    });
  });

  const items: OrderItem[] = placed.map(({ draw, order, reach }) => {
    const { ax, ay, depth } = draw;
    if (!draw.text) return { model: draw.model, width: draw.width, height: draw.height, ax, ay, reach, depth, order };
    // A text's model stands at its position, and its box is not known here. Taken for a point, a text that runs through
    // a tilted layer would be wholly behind it, or wholly in front: it is given the box it has, near enough.
    const { width, height } = textExtent(draw.text);
    return { model: multiply(draw.model, translation(-ax * width, -ay * height, 0)), width, height, ax, ay, reach, depth, order };
  });
  const ordered = drawOrder(items, view).map((i) => placed[i]!.draw);

  const f = tl.finish;
  const flash = evalTrack(f.flash, frame, 0);
  return {
    frame,
    width: tl.width,
    height: tl.height,
    layers: [...backdrops, ...ordered],
    camera: {
      viewProj: cam.viewProj,
      open: cameraPose(tl, frame - SHUTTER, frame).viewProj,
      close: cameraPose(tl, frame + SHUTTER, frame).viewProj,
    },
    finish: {
      exposure: evalTrack(f.exposure, frame, 0),
      contrast: evalTrack(f.contrast, frame, 1),
      saturation: evalTrack(f.saturation, frame, 1),
      temperature: evalTrack(f.temperature, frame, 0),
      vignette: evalTrack(f.vignette, frame, 0),
      grain: evalTrack(f.grain, frame, 0),
      rgbsplit: evalTrack(f.rgbsplit, frame, 0),
      flash,
      flashColor: flash === 0 ? [1, 1, 1] : [evalTrack(f.flashR, frame, 1), evalTrack(f.flashG, frame, 1), evalTrack(f.flashB, frame, 1)],
      seed: frame,
    },
  };
}
