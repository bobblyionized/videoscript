/**
 * Where the layers are at a frame: each in its parent, how large it is, and
 * from there in the world. The frame recipe draws from this, and the
 * storyboard follows a layer from frame to frame with it.
 */
import { SHUTTER, cameraAtRest, cameraPose, focalOf, sceneAt, type Sight } from "./camera.js";
import { coverOf, echoesOf, type Echoes } from "./echo.js";
import type { Layer, Mat4, SceneInfo, ShapeSpec, Slot, Timeline, Track } from "./ir.js";
import { multiply, rotationX, rotationY, rotationZ, scaling, transformPoint, translation, type Vec3 } from "./mat.js";
import { pathBounds } from "./path.js";
import { around as nearestAround, isPanel, isPast, masksOf, pictureKind, planeSeen, sightBefore, type Before } from "./picture.js";
import { evalTrack, evalTrackFrom } from "./tracks.js";

const RAD = Math.PI / 180;
/** The most groups a layer is looked for in: a loop of parents ends. */
const MAX_PARENT_DEPTH = 64;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

// ---------------------------------------------------------------------------
// Sizes
// ---------------------------------------------------------------------------

/** What paths take up. Every frame asks for it, and to read one takes longer than all else that is asked of a layer. */
const pathBoxes = new WeakMap<ShapeSpec, { w: number; h: number }>();

/** Size of the box a shape occupies. */
export function shapeBox(shape: ShapeSpec): { w: number; h: number } {
  switch (shape.kind) {
    case "rect":
    case "ellipse":
    case "glyphs":
      return { w: shape.w, h: shape.h };
    case "poly":
    case "star":
      return { w: 2 * shape.r, h: 2 * shape.r };
    case "burst": {
      const far = 2 * Math.max(shape.inner, shape.outer);
      return { w: far, h: far };
    }
    case "cells":
      return { w: shape.cols * shape.size, h: shape.rows * shape.size };
    case "line":
      return { w: Math.abs(shape.x2 - shape.x1), h: Math.abs(shape.y2 - shape.y1) };
    case "path": {
      let box = pathBoxes.get(shape);
      if (box === undefined) {
        const { w, h } = pathBounds(shape.d);
        pathBoxes.set(shape, (box = { w, h }));
      }
      return box;
    }
  }
}

/** A shape with its numbers as they are at a time, and the size of the layer's box. */
export interface Resolved {
  shape: ShapeSpec | null;
  width: number;
  height: number;
}

/** The size of the panel around a layer, that a percent in the layer is a share of. */
export interface Share {
  width: number;
  height: number;
}
const NO_PANEL: Share = { width: 0, height: 0 };

/** Shape numbers and box size at time `at`, as seen from frame `from`. */
function resolveBox(tl: Timeline, layer: Layer, at: number, from: number, panel: Share): Resolved {
  const value = (track: Track | undefined, fallback: number): number => evalTrackFrom(track, at, from, fallback);
  const { w, h, wShare, hShare } = layer.tracks;
  const wide = (fallback: number): number => value(w, fallback) + (wShare === undefined ? 0 : value(wShare, 0) * panel.width);
  const high = (fallback: number): number => value(h, fallback) + (hShare === undefined ? 0 : value(hShare, 0) * panel.height);
  if ((layer.kind === "shape" || layer.kind === "text" || layer.kind === "group") && layer.shape) {
    let shape = layer.shape;
    if (shape.kind === "rect") {
      shape = {
        kind: "rect",
        w: wide(shape.w),
        h: high(shape.h),
        radius: value(layer.tracks.radius, shape.radius),
      };
    } else if (shape.kind === "ellipse") {
      shape = { kind: "ellipse", w: wide(shape.w), h: high(shape.h) };
    } else if (shape.kind === "line" && w !== undefined) shape = { ...shape, x2: shape.x1 + wide(0) };
    const box = shapeBox(shape);
    return { shape, width: box.w, height: box.h };
  }
  if (layer.kind === "image") {
    const src = layer.source ? tl.sources[layer.source] : undefined;
    return {
      shape: null,
      width: wide(src?.width ?? 0),
      height: high(src?.height ?? 0),
    };
  }
  return { shape: null, width: 0, height: 0 };
}

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

/**
 * Where a layer is that was given no `pos`: the middle of the frame, or in a group the group's own point, which for a
 * panel is the middle of its box, or its slot, or the point it is pinned to.
 * A line that has no slot is where its points say. They are places already, and its box is only what lies between them.
 */
export function restPosition(layer: Layer, width: number, height: number): [number, number] {
  if (layer.slot !== null || layer.tracks.pinX !== undefined) return [0, 0];
  const { shape } = layer;
  if (shape?.kind === "line") {
    const between = (a: number, b: number, anchor: number): number => Math.min(a, b) + anchor * Math.abs(b - a);
    return [between(shape.x1, shape.x2, layer.anchorX), between(shape.y1, shape.y2, layer.anchorY)];
  }
  return layer.parent === null ? [width / 2, height / 2] : [0, 0];
}

/**
 * What a layer says itself of its place, turn and size, with the offsets that others have added: from its own
 * coordinates, before its anchor is taken off, to those of its slot, its parent or its scene, whichever is nearest
 * around it. `rest` is where it is without a `pos`, `value` what one of its tracks comes to at the time in question, and
 * `panel` the box that the shares in its place are of.
 */
export function placement(layer: Layer, rest: readonly [x: number, y: number], value: (track: Track | undefined, fallback: number) => number, panel: Share = NO_PANEL): Mat4 {
  const t = layer.tracks;
  let x = value(t.posX, rest[0]) + value(t.dx, 0) + (t.posXShare === undefined ? 0 : value(t.posXShare, 0) * panel.width);
  let y = value(t.posY, rest[1]) + value(t.dy, 0) + (t.posYShare === undefined ? 0 : value(t.posYShare, 0) * panel.height);
  if (t.pinX !== undefined) {
    x += value(t.pinX, 0) + (t.pinXShare === undefined ? 0 : value(t.pinXShare, 0) * panel.width);
    y += value(t.pinY, 0) + (t.pinYShare === undefined ? 0 : value(t.pinYShare, 0) * panel.height);
  }
  let m = translation(x, y, value(t.posZ, 0) + value(t.dz, 0));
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

/** Whether something in a layer's place or size is a share of the panel around it. */
export const hasShares = ({ tracks: { posXShare, posYShare, wShare, hShare, pinXShare, pinYShare } }: Layer): boolean =>
  posXShare !== undefined || posYShare !== undefined || wShare !== undefined || hShare !== undefined || pinXShare !== undefined || pinYShare !== undefined;

/** Whether a layer's ID is the one its author gave it. One that the compiler made has a slash in it (`logo/2`), or a colon for a piece of an element (`title:1`), and an author's can have neither. */
export const isGiven = (id: string): boolean => !/[/:]/.test(id);

/** Whether a text is there to be looked at and not to be read: the number of a page, the small print on a thing, letters as a texture. */
export const isDecorative = ({ statements }: Timeline, { id }: Layer): boolean => Object.hasOwn(statements, id) && statements[id]!.decorative === true;
/** What sets the beat for a layer: itself, or the nearest group around it that moves in steps. */
export function beatOf(layer: Layer, byId: ReadonlyMap<string, Layer>): Layer | undefined {
  let cur: Layer | undefined = layer;
  for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
    if (cur.step !== null && cur.step > 0) return cur;
    cur = cur.parent === null ? undefined : byId.get(cur.parent);
  }
  return undefined;
}
/** When it is, on a frame, for what goes by a beat: the start of the step that the frame is in. A hair more, because a step need not be a whole number of frames: noise must not hold one for a frame too long. */
export const stepAt = (beat: Layer, frame: number): number => beat.start + Math.floor((frame - beat.start) / beat.step! + 1e-9) * beat.step!;

/** Whether a layer only lies over another one for a while: the block or the outline of a move, or the cursor of a text that is typed. It is `of` what it lies over, and no piece of that. */
export const isOver = (layer: Pick<Layer, "id" | "of">): boolean => coverOf(layer) !== null || (layer.of !== null && layer.id.endsWith("/cursor"));

/** What is looked up in a timeline again and again. Whoever asks for many frames makes it once. */
export interface LayerIndex {
  byId: Map<string, Layer>;
  /** Where the elements of each scene sit in the world. */
  origins: Map<string, Vec3>;
  /** When a layer's scene begins, and the piece for one that is in none: what is drawn again every so many frames counts them from there, so that a scene that is only later is the same. */
  since(layer: Layer): number;
  /** Whether anything in the piece moves in steps. */
  steps: boolean;
  /** The layers that serve as a mask, by their IDs. */
  masks: ReadonlySet<string>;
  /** The group whose picture a layer is drawn in; null for the frame's own. */
  home(layer: Layer): Layer | null;
  echoes: Echoes;
}
export function layerIndex(tl: Timeline): LayerIndex {
  const byId = new Map(tl.layers.map((l) => [l.id, l] as const));
  const masks = masksOf(tl.layers);
  // Asked for when it is needed: a long piece has thousands of layers, and few of them are there on any one frame.
  const homes = new Map<Layer, Layer | null>();
  const starts = new Map(tl.scenes.map((s) => [s.name, s.start] as const));
  return {
    since: ({ scene }) => (scene === null ? 0 : (starts.get(scene) ?? 0)),
    byId, masks, echoes: echoesOf(tl.layers, byId),
    origins: new Map(tl.scenes.map((s) => [s.name, s.origin] as const)),
    steps: tl.layers.some((l) => l.step !== null),
    home: (layer) => {
      if (layer.parent === null) return null;
      let home = homes.get(layer);
      if (home === undefined) homes.set(layer, (home = nearestAround(layer, byId, (group) => pictureKind(group, masks) !== null)));
      return home;
    },
  };
}

/**
 * Where the layers are at one frame, and how much of them shows. Where a time `t` is asked for, it is the frame or an end
 * of its shutter, and is read from the frame's side of any cut.
 */
export interface LayersAt {
  /** Whether the frame lies in the layer's life, and in those of all the groups around it. */
  alive(layer: Layer): boolean;
  /** Its opacity with those of the groups around it, 0 to 1; with `inPicture`, of those only that are in the same picture as it. */
  opacity(layer: Layer, inPicture?: boolean): number;
  /** Whether its time, or that of a group around it, moves in steps. */
  stepped(layer: Layer): boolean;
  /** The time its tracks are read at: `t` itself, or for what moves in steps the start of the step that the frame is in. */
  clock(layer: Layer, t: number): number;
  /** Shape numbers and box size; at the frame, unless a time is given. */
  box(layer: Layer, t?: number): Resolved;
  /** The box of the nearest panel around the layer, which a percent in it is a share of. */
  panel(layer: Layer, t: number): Share;
  /** From the layer's own coordinates, before its anchor is taken off, to those of its parent. */
  local(layer: Layer, t: number): Mat4;
  /** From the layer's own coordinates, before its anchor is taken off, to the world: for a layer that ignores the camera, the world as the camera at rest has it. */
  world(layer: Layer, t: number): Mat4;
  /**
   * The same as far as the picture that the layer is drawn in: to the coordinates of the picture's plane, or to the
   * world for one that is drawn in the frame's own. A picture that is one as it is seen has its plane here in place of
   * the group's own coordinates (see `planeSeen`).
   */
  inPicture(layer: Layer, t: number): Mat4;
  /** For a picture, where on its plane the group's own point is: a panel's box starts at (0, 0) there, and another picture is as large as the frame, with the point in its middle. */
  pointOf(picture: Layer): [number, number];
  /** For a picture, where its own camera stands. */
  before(picture: Layer, t: number): Before;
  /** What the camera of the frame has before it, as a layer that is drawn in the frame's own picture has it. */
  sight(layer: Layer, t: number): Sight;
  /** For a picture that is one as it is seen, the way from what is around it to its plane (see `planeSeen`). */
  back(picture: Layer, t: number): Mat4;
  /** Whether the camera is past the own point of a group that is pictured as it is seen, or goes past it while the shutter is open: its picture is straight before the camera then. */
  passed(group: Layer): boolean;
}

/**
 * When it is only some layers that are asked for, those of a copy of an echo, as they were a while ago: `late` frames
 * before the frame of `now`. The camera that sees them is the one of then on, and so are the pictures that they are in and
 * that are not in the echo themselves.
 */
export interface Past {
  late: number;
  now: LayersAt;
  layers: ReadonlySet<Layer>;
  /** What is drawn smaller than it was, about its own point, and how large that is of what it was: the thing itself, with what covers it, in a trail that tapers. */
  smaller?: { size: number; layers: ReadonlySet<Layer> };
}

export function layersAt(tl: Timeline, frame: number, { byId, origins, steps, masks, home }: LayerIndex = layerIndex(tl), scene: SceneInfo | null = sceneAt(tl, frame), past: Past | null = null): LayersAt {
  const focal = focalOf(tl);
  /** Where a picture is asked about: for one that an echo is in, and that is not part of it, those of now. */
  const nowOf = (picture: Layer): Past | null => (past === null || past.layers.has(picture) ? null : past);
  const parentOf = (layer: Layer): Layer | undefined => (layer.parent === null ? undefined : byId.get(layer.parent));

  const alive = (layer: Layer): boolean => {
    let cur: Layer | undefined = layer;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
      if (!(frame >= cur.start && frame < cur.end)) return false;
      cur = parentOf(cur);
    }
    return true;
  };

  const beat = (layer: Layer): Layer | undefined => (steps ? beatOf(layer, byId) : undefined);
  const clock = (layer: Layer, t: number): number => {
    const by = beat(layer);
    return by === undefined ? t : stepAt(by, frame);
  };

  const box = (layer: Layer, t: number, depth = 0): Resolved => resolveBox(tl, layer, clock(layer, t), clock(layer, frame), panel(layer, t, depth));
  const panel = (layer: Layer, t: number, depth = 0): Share => {
    if (!hasShares(layer)) return NO_PANEL;
    const whole = depth < MAX_PARENT_DEPTH ? nearestAround(layer, byId, isPanel) : null;
    return whole === null ? NO_PANEL : box(whole, t, depth + 1);
  };
  const own = (layer: Layer, t: number): Mat4 => {
    const [at, from] = [clock(layer, t), clock(layer, frame)];
    // Most layers have few of these tracks.
    const value = (track: Track | undefined, fallback: number): number => (track === undefined ? fallback : evalTrackFrom(track, at, from, fallback));
    const m = placement(layer, restPosition(layer, tl.width, tl.height), value, panel(layer, t));
    const { layers, size } = past?.smaller ?? {};
    return layers?.has(layer) ? multiply(m, scaling(size!, size!, 1)) : m;
  };

  /** Where in its parent a slot is, and how far the layer in it is turned. */
  const spotOf = (slot: Slot, parent: Layer | undefined, t: number): { point: Vec3; turned: number } => {
    if (!("ring" in slot)) return { point: [slot.x, slot.y, slot.z], turned: slot.rotate };
    const ring = (name: "radius" | "turn"): number => (parent === undefined ? 0 : evalTrackFrom(parent.tracks[name], clock(parent, t), clock(parent, frame), 0));
    const angle = slot.ring + ring("turn");
    const radius = ring("radius");
    return { point: [radius * Math.cos(angle * RAD), radius * Math.sin(angle * RAD), 0], turned: slot.face === "out" ? angle + 90 : 0 };
  };
  /** The same from where a ring has the middle of a layer: that need not be the layer's own point. */
  const inSpot = (layer: Layer, t: number): Mat4 => {
    const { slot } = layer;
    if (slot === null || !("ring" in slot) || (slot.x === undefined && slot.y === undefined)) return own(layer, t);
    return multiply(translation(slot.x ?? 0, slot.y ?? 0, 0), own(layer, t));
  };
  const local = (layer: Layer, t: number): Mat4 => {
    if (layer.slot === null) return own(layer, t);
    const { point, turned } = spotOf(layer.slot, parentOf(layer), t);
    const slot = translation(...point);
    return multiply(turned === 0 ? slot : multiply(slot, rotationZ(turned)), inSpot(layer, t));
  };

  const cameras = new Map<number, Sight>();
  /** The scene's camera, as a layer that is drawn in the frame's own picture has it. */
  const sceneSight = (layer: Layer, t: number): Sight => {
    if (past !== null) return past.now.sight(layer, t + past.late);
    const key = layer.fixed ? Number.NaN : t;
    let camera = cameras.get(key);
    if (camera === undefined) cameras.set(key, (camera = layer.fixed ? cameraAtRest(tl) : cameraPose(tl, t, frame, scene)));
    return camera;
  };

  /** Where a picture has the group's own point on its plane. It stays there while a panel's box grows about it. */
  const pointOf = (picture: Layer): [number, number] => {
    const now = nowOf(picture);
    if (now !== null) return now.now.pointOf(picture);
    if (!isPanel(picture)) return [tl.width / 2, tl.height / 2];
    const { width, height } = box(picture, frame);
    return [picture.anchorX * width, picture.anchorY * height];
  };
  /** From a panel's own point to the middle of its box, where its children are and its camera is. */
  const middleOf = (group: Layer, t: number): [number, number] => {
    if (!isPanel(group) || (group.anchorX === 0.5 && group.anchorY === 0.5)) return [0, 0];
    const { width, height } = box(group, t);
    return [(0.5 - group.anchorX) * width, (0.5 - group.anchorY) * height];
  };
  const before = (picture: Layer, t: number): Before => {
    const now = nowOf(picture);
    if (now !== null) return now.now.before(picture, t + now.late);
    const [px, py] = pointOf(picture);
    const [dx, dy] = pictureKind(picture, masks) === "seen" ? seen(picture, t).eye : middleOf(picture, t);
    return { x: px + dx, y: py + dy, distance: focal };
  };
  const back = (picture: Layer, t: number): Mat4 => {
    const now = nowOf(picture);
    return now === null ? seen(picture, t).back : now.now.back(picture, t + now.late);
  };
  const sightIn = (picture: Layer | null, layer: Layer, t: number): Sight => (picture === null ? sceneSight(layer, t) : sightBefore(before(picture, t)));

  /**
   * What a layer has around it that is to face the camera: its slot's place in the parent and the parent's size, but
   * the camera's own directions.
   */
  const facing = (slot: Slot, parent: Layer, around: Mat4, view: Mat4, t: number): Mat4 => {
    const size = Math.hypot(around[0]!, around[1]!, around[2]!);
    const [x, y, z] = transformPoint(around, spotOf(slot, parent, t).point);
    return [
      view[0]! * size, view[4]! * size, view[8]! * size, 0,
      view[1]! * size, view[5]! * size, view[9]! * size, 0,
      view[2]! * size, view[6]! * size, view[10]! * size, 0,
      x, y, z, 1,
    ];
  };

  const known = new Map<Layer | null, Map<number, Map<Layer, Mat4>>>();
  /** From a layer's own coordinates to those of a picture it is in, near or far; null is the world, without the scene's place in it. */
  const within = (picture: Layer | null, layer: Layer, t: number, depth = 0): Mat4 => {
    let times = known.get(picture);
    if (times === undefined) known.set(picture, (times = new Map()));
    let placed = times.get(t);
    if (placed === undefined) times.set(t, (placed = new Map()));
    let m = placed.get(layer);
    if (m !== undefined) return m;
    const parent = depth < MAX_PARENT_DEPTH ? parentOf(layer) : undefined;
    if (parent === undefined) m = local(layer, t);
    else {
      const [dx, dy] = middleOf(parent, t);
      let around: Mat4;
      if (parent !== picture) around = within(picture, parent, t, depth + 1);
      else {
        const [px, py] = pointOf(parent);
        around = translation(px, py, 0);
        // A copy in the picture of a group that has gone on is where the group had it, seen from where the group is.
        if (pictureKind(parent, masks) === "seen") around = multiply(around, nowOf(parent) === null ? seen(parent, t).inside : multiply(back(parent, t), placedIn(home(parent), parent, t)));
      }
      if (dx !== 0 || dy !== 0) around = multiply(around, translation(dx, dy, 0));
      const { slot } = layer;
      if (slot === null || !("ring" in slot) || slot.face !== "camera") m = multiply(around, local(layer, t));
      else if (picture !== null && pictureKind(picture, masks) === "seen") {
        // It faces the camera that the picture faces too: where it is there, taken to the picture's plane.
        const [px, py] = pointOf(picture);
        m = multiply(translation(px, py, 0), multiply(back(picture, t), placedIn(home(picture), layer, t)));
      } else m = multiply(facing(slot, parent, around, sightIn(picture, layer, t).view, t), inSpot(layer, t));
    }
    placed.set(layer, m);
    return m;
  };
  /** The same with the scene's place in the world. */
  const placedIn = (picture: Layer | null, layer: Layer, t: number): Mat4 => {
    const m = within(picture, layer, t);
    // What ignores the camera is not where the scene is in the world, but where the picture is.
    const o = picture !== null || layer.scene === null || layer.fixed ? undefined : origins.get(layer.scene);
    return o && (o[0] !== 0 || o[1] !== 0 || o[2] !== 0) ? multiply(translation(o[0], o[1], o[2]), m) : m;
  };

  const gone = new Map<Layer, boolean>();
  /** The same all through the shutter, or the picture would leap from one place to another within a frame. */
  const passed = (group: Layer): boolean => {
    const now = nowOf(group);
    if (now !== null) return now.now.passed(group);
    let is = gone.get(group);
    if (is === undefined) {
      const outside = home(group);
      gone.set(group, (is = [frame, frame - SHUTTER, frame + SHUTTER].some((t) => isPast(placedIn(outside, group, t), sightIn(outside, group, t)))));
    }
    return is;
  };

  const planes = new Map<Layer, Map<number, ReturnType<typeof planeSeen>>>();
  /** The plane of a group that is pictured as it is seen, in the coordinates of the picture that it is in. */
  const seen = (group: Layer, t: number): ReturnType<typeof planeSeen> => {
    let times = planes.get(group);
    if (times === undefined) planes.set(group, (times = new Map()));
    let plane = times.get(t);
    if (plane !== undefined) return plane;
    const outside = home(group);
    const { rotate, dRotate } = group.tracks;
    const turn = (track: Track | undefined): number => evalTrackFrom(track, clock(group, t), clock(group, frame), 0);
    const turned = group.slot === null ? 0 : spotOf(group.slot, parentOf(group), t).turned;
    plane = planeSeen(placedIn(outside, group, t), sightIn(outside, group, t).view, turn(rotate) + turn(dRotate) + turned, focal, passed(group));
    times.set(t, plane);
    return plane;
  };

  const world = (layer: Layer, t: number): Mat4 => placedIn(null, layer, t);
  const inPicture = (layer: Layer, t: number): Mat4 => (pictureKind(layer, masks) === "seen" ? seen(layer, t).plane : placedIn(home(layer), layer, t));

  const opacity = (layer: Layer, inPicture = false): number => {
    let o = 1;
    const end = inPicture ? home(layer) : null;
    let cur: Layer | undefined = layer;
    for (let i = 0; cur && cur !== end && i < MAX_PARENT_DEPTH; i++) {
      const now = clock(cur, frame);
      o *= clamp(evalTrack(cur.tracks.opacity, now, 1), 0, 1);
      if (cur.tracks.dOpacity !== undefined) o *= clamp(evalTrack(cur.tracks.dOpacity, now, 1), 0, 1);
      cur = parentOf(cur);
    }
    return o;
  };

  return {
    alive, opacity, clock, panel, local, world, inPicture, pointOf, before, back, passed, sight: sceneSight,
    stepped: (layer) => beat(layer) !== undefined,
    box: (layer, t = frame) => box(layer, t),
  };
}
