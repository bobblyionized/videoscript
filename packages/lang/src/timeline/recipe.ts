import { halfOf, reachOfEffects, type Sides } from "../compile/effects.js";
import { bendsAt, type Bends } from "./bend.js";
import { SHUTTER, cameraAtRest, cameraPose, finishTracks, sceneAt, scenesAt, type Sight } from "./camera.js";
import { meaningAt, type Meaning } from "./color.js";
import { apart, coversOf } from "./echo.js";
import { edgesAt, edgesOn, type Edge } from "./edges.js";
import { shownAt } from "./film.js";
import { finishAt, sharedFinish, type Apart, type FinishDraw } from "./finish.js";
import type { BlendMode, Echo, Layer, Mat4, Paint, RGBA, SceneInfo, ShapeSpec, Stroke, Timeline } from "./ir.js";
import { lookOf, type Look } from "./look.js";
import { identity, multiply, scaling, transformPoint, translation } from "./mat.js";
import { drawOrder, type OrderItem } from "./order.js";
import type { Box } from "./path.js";
import { THIN, around, coveredBy, isPanel, isThin, pictureKind, pictureWith, settle, sightBefore, type EffectDraw, type Picture, type RoundBox } from "./picture.js";
import { layerIndex, layersAt, type LayerIndex, type LayersAt } from "./placement.js";
import { sharedBy } from "./shared.js";
import { BLUR_REACH, blurAt, defocusAt, defocusInside, effectsAt, frameBlurAt, type Defocus } from "./soft.js";
import { evalTrack } from "./tracks.js";
import { transitionAt, type TransitionDraw } from "./transition.js";

/** Depth reported for backdrops, which sit behind everything. */
const BACKDROP_DEPTH = 1e9;

/** One layer of one frame, with every number and every colour resolved. This is all the engine needs to draw it. */
export interface DrawLayer {
  /** What the layer is called. Nothing may be drawn from it: it is not in the key of a segment (see `segmentKey`). */
  id: string;
  /** A `backdrop` covers all of the picture it is in. A `picture` is a group that is drawn as one. */
  kind: "shape" | "text" | "image" | "backdrop" | "picture";
  opacity: number;
  blend: BlendMode;
  /** Shape with its numbers resolved at the frame. */
  shape: ShapeSpec | null;
  fill: Paint<RGBA> | null;
  /** What the fill runs over, from the box's left and top; null for the box itself. */
  paintBox: Box | null;
  stroke: Stroke<RGBA> | null;
  /** Portion of the outline to draw, 0..1 each; null means the whole outline. Of letters it is that of every outline. */
  trim: [number, number] | null;
  /** How the outline is bent, before anything of it is trimmed away; null for one that is drawn as it is. */
  wobble: Bends | null;
  /** What the layer is cut by where it is drawn, with all that is done to it; null for a layer that is seen whole. */
  edges: Edge[] | null;
  source: string | null;
  /** What is in it, for a `picture`. */
  picture: Picture | null;
  /** Done to the layer when it is drawn, or to the finished picture, in this order: before the blur, and before its mask covers it. */
  effects: EffectDraw[];
  /** How far it is blurred, in its own pixels: it has faded out at twice this far past its edge. */
  blur: number;
  /** How the camera's focus leaves it soft, after everything else; null for what is sharp wherever it is. */
  defocus: Defocus | null;
  /** Only what the other layer covers of this one is seen, or only what that one leaves free. The other one is not in the list of layers. */
  mask: { layer: DrawLayer; invert: boolean } | null;
  /** Content box in pixels. */
  width: number;
  height: number;
  ax: number;
  ay: number;
  /** Maps box coordinates to the world, or inside a picture to the picture's plane: at the frame, at shutter open, and at shutter close. */
  model: Mat4;
  open: Mat4;
  close: Mat4;
  /** Seen by the camera at rest (`Picture.camera.rest`), at the frame and all through its shutter. */
  fixed: boolean;
  /** Distance of the layer's position in front of the camera that sees it. */
  depth: number;
  /**
   * The thing that it is a part of, by its number in the picture: the outermost group around it there, or what it lies
   * over. Parts of one thing that move as one are blurred as one. Null for a backdrop, and for a mask.
   */
  thing: number | null;
}

export interface FrameRecipe {
  frame: number;
  width: number;
  height: number;
  /** The outlines that the letters name: the timeline's own table, the same object on every frame. It is not in the key of a segment, since the keys of the letters say it all. */
  glyphs: Record<string, string>;
  /** Everything in the frame, before the finish. While two scenes are seen at once it is that of the older one. */
  picture: Picture;
  /** The scene that is taking over from it, and how. */
  next: { picture: Picture } | null;
  transition: TransitionDraw | null;
  /** What is seen over the two and takes no part in that. What is to be done to a whole frame, with this in it, is here then and not in theirs. */
  over: Picture | null;
  /** What is done to each of these three before they become one; null when they all have the same finish. */
  apart: Apart | null;
  /** What is done to the whole frame in the end. */
  finish: FinishDraw;
}

/** A layer that is drawn, on its way into the list of the picture it is in. */
interface Placed {
  layer: Layer;
  draw: DrawLayer;
  item: OrderItem;
  moment: Moment;
  /** Where the box of one that is smaller in a copy, or is in such a thing, would be if it were not: what is measured from the thing is how far it has gone. */
  whole: Mat4 | null;
}

/** Layers as they are at one time: all of them on the frame, or those of one copy of an echo at some time before it. */
interface Moment {
  frame: number;
  places: LayersAt;
  /** What its layers have behind their IDs: they are layers of their own, and an author's have no such ID. */
  mark: string;
  meaningIn(scene: string | null): Meaning;
  /** For a copy, what it is a copy of. */
  copy: {
    of: Layer;
    /** How many copies there are between it and the thing. */
    back: number;
    layers: ReadonlySet<Layer>;
    /** How much of it the copy has, for its age. */
    share: number;
    /** Its layers as large as they were; null when that is what they are. */
    whole: LayersAt | null;
    /** The time from which it is seen as a copy: the frame, or that of the copy of a group that the thing is in. */
    from: Moment;
  } | null;
  byId: Map<string, Placed>;
  /** What is drawn in each picture; under null, in the frame's own. */
  inside: Map<Layer | null, Placed[]>;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** A shape as it is drawn at an opacity. Colours that let light through show what is below them, so none is drawn below another one then. */
function shownAs(shape: ShapeSpec | null, opacity: number): ShapeSpec | null {
  if (shape?.kind !== "cells" || shape.under === undefined || opacity >= 1) return shape;
  const { under: _, ...alone } = shape;
  return alone;
}

/**
 * How far a layer's ink may reach past its box, in box pixels. Used only to tell whether two
 * layers can overlap on screen, so it errs on the large side: a letter leans out of its box by a
 * part of its size, and one that is larger than the text it stands in by more.
 */
function reachOf({ shape, wobble }: Layer, { stroke }: Look, draw: DrawLayer): number {
  let reach = wobble?.amount ?? 0;
  if (stroke) reach += 2 * Math.abs(stroke.width);
  if (shape?.kind === "glyphs") reach += shape.size;
  const { left, top } = halfOf(draw.width, draw.height);
  return reach + treatedBy(draw, { left: left + reach, top: top + reach, right: left + reach, bottom: top + reach });
}
/** How much farther it reaches with what is done to it, given how far that goes from its middle to each side. */
const treatedBy = ({ effects, blur }: DrawLayer, extent: Sides): number => Math.max(...reachOfEffects(effects, extent)) + BLUR_REACH * blur;

/** The box of a panel on its picture's plane, at a time of the shutter. */
function boxOn(panel: Layer, t: number, { pointOf, box }: LayersAt): RoundBox {
  const [px, py] = pointOf(panel);
  const { shape, width, height } = box(panel, t);
  const [w, h] = [Math.max(0, width), Math.max(0, height)];
  const radius = shape?.kind === "rect" ? clamp(shape.radius, 0, Math.min(w, h) / 2) : 0;
  return { x: px - panel.anchorX * w, y: py - panel.anchorY * h, w, h, radius };
}

const planes = new WeakMap<Layer, Layer>();
/** Something that lies in the plane of a group, with its point where the group has its own. Made once for each group: what is known of a layer is kept by the layer. */
function planeIn(group: Layer): Layer {
  let plane = planes.get(group);
  if (plane === undefined) planes.set(group, (plane = { ...group, id: `${group.id}/`, kind: "shape", parent: group.id, slot: null, tracks: {}, wipe: null, effects: [], blend: "normal", mask: null, flat: false }));
  return plane;
}

/** The copy of a thing with an echo that a moment is of, or that is around it; null when it is of the thing itself. */
function copyIn(moment: Moment, layer: Layer): Moment["copy"] {
  let { copy } = moment;
  while (copy !== null && copy.of !== layer) ({ copy } = copy.from);
  return copy;
}

/**
 * The moment that has the picture which a layer of another one is drawn in, and what is left there of the layer for its
 * age. A copy is drawn in the picture that the thing is in, but what is in a picture that is copied is in the copy of that,
 * and fades with it.
 */
function holderOf(home: Layer | null, moment: Moment): { holder: Moment; left: number } {
  let [holder, left] = [moment, 1];
  while (holder.copy !== null && (home === null || !holder.copy.layers.has(home))) [holder, left] = [holder.copy.from, left * holder.copy.share];
  return { holder, left };
}

/** The ID of the thing that a layer is a part of: the outermost group around it, or what it lies over; for one that stands by itself its own. */
function thingOf(layer: Layer, byId: ReadonlyMap<string, Layer>): string {
  const top = around(layer, byId, ({ parent }) => parent === null) ?? layer;
  return top.of ?? top.id;
}

/** Everything that is drawn on a frame. For many frames of one piece, `index` need only be made once. */
export function frameRecipe(tl: Timeline, frame: number, index: LayerIndex = layerIndex(tl)): FrameRecipe {
  const [scene = null, next] = scenesAt(tl, frame);
  const recipe = { frame, width: tl.width, height: tl.height, glyphs: tl.glyphs };
  const finishOf = (of: SceneInfo | null): FinishDraw => finishAt(finishTracks(tl, of), frame);
  if (scene === null || next === undefined) {
    return { ...recipe, picture: pictureOf(tl, frame, index, scene, () => true), next: null, transition: null, over: null, apart: null, finish: finishOf(scene) };
  }

  // What stands outside of the scenes is in both, but for what is over them.
  const { over, own } = sharedBy(tl, scene, next, index);
  const [old, coming] = [scene, next].map((one) => pictureOf(tl, frame, index, one, (layer) => (layer.scene === null || layer.scene === one.name) && !over.has(layer))) as [Picture, Picture];
  let above: Picture | null = null;
  if (over.size > 0) {
    // The two have the same done to them. It is done to all of the frame, and so to what is over them too.
    above = { ...pictureOf(tl, frame, index, next, ({ scene }) => scene === null, over), effects: coming.effects, blur: coming.blur };
    for (const picture of [old, coming]) [picture.effects, picture.blur] = [[], 0];
    if (above.layers.length === 0 && above.effects.length === 0 && above.blur === 0) above = null;
  }
  const transition = transitionAt(tl, next, frame)!;
  return { ...recipe, picture: old, next: { picture: coming }, transition, over: above, ...sharedFinish(finishOf(scene), finishOf(next), own, clamp(transition.eased, 0, 1)) };
}

/**
 * The picture that a scene's camera has of the layers that are `seen`. With `only` it has nothing but these, and no ground:
 * the others are there for what is drawn from them, as a mask is.
 */
function pictureOf(tl: Timeline, frame: number, index: LayerIndex, scene: SceneInfo | null, seen: (layer: Layer) => boolean, only: ReadonlySet<Layer> | null = null): Picture {
  const places = layersAt(tl, frame, index, scene);

  const cam = cameraPose(tl, frame, frame, scene);
  const rest = cameraAtRest(tl);
  const backdrops: DrawLayer[] = [];
  const momentAt = (time: number, at: LayersAt, copy: Moment["copy"] = null): Moment => {
    const meanings = new Map<string | null, Meaning>();
    return {
      frame: time, places: at, copy, mark: copy === null ? "" : `${copy.from.mark}~${copy.back}`, byId: new Map(), inside: new Map(),
      // What is outside every scene has the palette of the one whose picture it is in, or for a copy from before that of the one that was on.
      meaningIn: (name) => {
        let meaning = meanings.get(name);
        if (meaning === undefined) meanings.set(name, (meaning = meaningAt(tl, tl.scenes.find((s) => s.name === name) ?? (scene !== null && time >= scene.start ? scene : sceneAt(tl, time)), time)));
        return meaning;
      },
    };
  };
  /** The pictures of the groups that are pictured as they are seen. */
  const asSeen = new Set<Picture>();
  let order = 0;

  /**
   * What the edges that go over a layer leave of it at a moment, on the plane it is drawn on. They go over all that is to
   * be seen of it: `past` is how far its stroke stands out of its box.
   */
  const cutBy = (layer: Layer, now: number, { width, height, ax, ay, effects, blur }: Pick<DrawLayer, "width" | "height" | "ax" | "ay" | "effects" | "blur">, past: number, { frame, places }: Moment): Edge[] | "nothing" | null => {
    const { wipe, tracks } = layer;
    const box = wipe!.box ?? { x: -ax * width, y: -ay * height, w: width, h: height };
    const [mx, my] = [(0.5 - ax) * width, (0.5 - ay) * height];
    const [left, top, right, bottom] = reachOfEffects(effects, { left: mx - box.x + past, top: my - box.y + past, right: box.x + box.w - mx + past, bottom: box.y + box.h - my + past });
    const all = { x: box.x - left, y: box.y - top, w: box.w + left + right, h: box.h + top + bottom };
    const edges = edgesAt(wipe!, evalTrack(tracks.wipeIn, now, 1), evalTrack(tracks.wipeOut, now, 0), all, past + BLUR_REACH * blur);
    if (edges === null || edges === "nothing") return edges;
    // The picture of a group that is tilted faces the camera, and the edges are tilted in it. One that the camera has gone past has no other plane than the picture's.
    const inside = pictureKind(layer, index.masks) === "seen" && !places.passed(layer) ? places.inPicture(planeIn(layer), frame) : null;
    if (inside !== null && inside.some((v, i) => i < 12 && v !== (i % 5 === 0 ? 1 : 0))) return edgesOn(edges, inside, places.before(layer, frame));
    const [px, py] = layer.kind === "group" ? places.pointOf(layer) : [ax * width, ay * height];
    return edges.map(({ x, y, d }) => ({ x, y, d: Math.round((d + x * px + y * py) * 1e9) / 1e9 + 0 }));
  };

  /** Puts a layer into the picture it is in, as it is at a moment. */
  const place = (layer: Layer, moment: Moment): void => {
    const { frame, meaningIn, mark } = moment;
    const { alive, opacity, stepped, clock, box: boxOf, inPicture, pointOf, before } = moment.places;
    if ((layer.kind === "group" && pictureKind(layer, index.masks) === null) || !seen(layer) || !alive(layer)) return;
    const home = index.home(layer);
    const { holder, left } = holderOf(home, moment);
    const tr = layer.tracks;
    /** When it is for the layer: earlier than the frame, for one whose time moves in steps. */
    const now = clock(layer, frame);
    const meaning = meaningIn(layer.scene);
    const look = lookOf(layer, now, meaning);

    if (layer.kind === "backdrop") {
      if (only !== null) return;
      const m = identity();
      backdrops.push({
        id: layer.id, kind: "backdrop", opacity: opacity(layer, true), blend: layer.blend,
        shape: null, fill: look.fill, paintBox: null, stroke: null, trim: null, wobble: null, edges: null, source: null, picture: null, effects: [], blur: 0, defocus: null, mask: null,
        width: tl.width, height: tl.height, ax: 0, ay: 0, model: m, open: m, close: m, fixed: false, depth: BACKDROP_DEPTH, thing: null,
      });
      return;
    }

    const isPicture = layer.kind === "group";
    const film = layer.film === null ? null : shownAt(layer, now);
    const box = isPicture && !isPanel(layer) ? { shape: null, width: tl.width, height: tl.height } : (film ?? boxOf(layer));
    /**
     * From the box as it is at the frame to the world at time t. The engine has one picture of the layer, the
     * frame's, so where the size is another at t the picture is stretched to it, about the anchor.
     */
    const withAnchor = (t: number): Mat4 => {
      if (isPicture) {
        // What grows in a picture grows in its plane, which stays as large as it is at the frame.
        const [px, py] = pointOf(layer);
        return multiply(inPicture(layer, t), translation(-px, -py, 0));
      }
      const b = t === frame || film !== null ? box : boxOf(layer, t);
      const dx = -ax * b.width;
      const dy = -ay * b.height;
      const w = inPicture(layer, t);
      let m = dx === 0 && dy === 0 ? w : multiply(w, translation(dx, dy, 0));
      const sx = box.width > THIN && b.width !== box.width ? b.width / box.width : 1;
      const sy = box.height > THIN && b.height !== box.height ? b.height / box.height : 1;
      if (sx !== 1 || sy !== 1) m = multiply(m, scaling(sx, sy, 1));
      return m;
    };
    const { ax, ay } = isPicture && !isPanel(layer) ? { ax: 0.5, ay: 0.5 } : (film ?? { ax: layer.anchorX, ay: layer.anchorY });
    const { width, height } = box;
    const [effects, blur] = [effectsAt(layer.effects, now, meaning, index.since(layer), isPicture && !isPanel(layer) ? null : height), blurAt(layer, now)];
    const edges = layer.wipe === null ? null : cutBy(layer, now, { width, height, ax, ay, effects, blur }, Math.abs(look.stroke?.width ?? 0) / 2, moment);
    if (edges === "nothing") return;
    const model = withAnchor(frame);
    const large = moment.copy?.whole?.inPicture(layer, frame);
    const { z, of } = layer;
    // Inside a picture there is one camera, and nothing that could ignore it.
    const fixed = layer.fixed && home === null;
    const { view } = home === null ? (fixed ? rest : cam) : sightBefore(before(home, frame));
    const depth = transformPoint(multiply(view, inPicture(layer, frame)), [0, 0, 0])[2];
    // Time that stands still between two steps has nothing to blur.
    const blurred = layer.motionBlur && !stepped(layer);

    // A mask is as much of one for an old copy.
    const shown = opacity(layer, true) * (index.masks.has(layer.id) ? 1 : left);

    const draw: DrawLayer = {
      id: layer.id + mark,
      kind: isPicture ? "picture" : (layer.kind as "shape" | "text" | "image"),
      opacity: shown,
      blend: layer.blend,
      // A panel's shape, fill and line are in its picture.
      shape: isPicture ? null : shownAs(box.shape, shown),
      fill: isPicture ? null : look.fill,
      paintBox: isPicture ? null : film !== null ? film.paintBox : layer.paintBox,
      stroke: isPicture ? null : look.stroke,
      trim: tr.trimStart || tr.trimEnd ? [clamp(evalTrack(tr.trimStart, now, 0), 0, 1), clamp(evalTrack(tr.trimEnd, now, 1), 0, 1)] : null,
      // All that is in a scene is drawn anew at the same moments, as the drawings of a film are.
      wobble: layer.wobble && bendsAt(layer.wobble, now - index.since(layer)),
      edges,
      source: layer.source,
      picture: null,
      effects,
      blur,
      defocus: null,
      mask: null,
      width,
      height,
      ax,
      ay,
      model,
      open: blurred ? withAnchor(frame - SHUTTER) : model,
      close: blurred ? withAnchor(frame + SHUTTER) : model,
      fixed,
      depth,
      thing: null,
    };
    const item: OrderItem = { model, width, height, ax, ay, reach: reachOf(layer, look, draw), depth, order: order++, z, fixed, of: of && of + mark };
    if (pictureKind(layer, index.masks) === "seen" && moment.places.passed(layer)) item.passed = true;
    if (!(shown > 0)) item.unseen = true;
    const echoes = index.echoes.around(layer);
    if (echoes.length > 0) item.copies = echoes.map((one) => ({ of: one.id, back: copyIn(moment, one)?.back ?? 0 }));
    const [px, py] = isPicture ? pointOf(layer) : [ax * width, ay * height];
    const placed: Placed = { layer, item, draw, moment, whole: large === undefined ? null : multiply(large, translation(-px, -py, 0)) };
    if (isPicture) {
      const over = <T>(of: (t: number) => T): { at: T; open: T; close: T } => {
        const at = of(frame);
        return { at, open: blurred ? of(frame - SHUTTER) : at, close: blurred ? of(frame + SHUTTER) : at };
      };
      draw.picture = pictureWith(layer, look, box, over((t) => before(layer, t)), isPanel(layer) ? over((t) => boxOn(layer, t, moment.places)) : null);
      if (pictureKind(layer, index.masks) === "seen") asSeen.add(draw.picture);
    }
    moment.byId.set(layer.id, placed);
    if (index.masks.has(layer.id) || (only !== null && home === null && !only.has(layer))) return;
    const others = holder.inside.get(home);
    if (others === undefined) holder.inside.set(home, [placed]);
    else others.push(placed);
  };

  /** A copy of what has an echo, seen from a moment; null when there is nothing to be seen of it. */
  const copyOf = (layer: Layer, { count, every, fade, taper }: Echo, back: number, from: Moment): Moment | null => {
    const late = back * every;
    const time = from.frame - late;
    const size = 1 - (taper * back) / count;
    if (time < layer.start || !from.places.alive(layer) || !(size > 0)) return null;
    const layers = index.echoes.cast(layer);
    // Of what is covered while it comes or goes there may be nothing to be seen but that.
    const there = [layer, ...coversOf(layer, index.byId)];
    const past = { late, now: from.places, layers };
    const whole = layersAt(tl, time, index, scene, past);
    const at = size === 1 ? whole : layersAt(tl, time, index, scene, { ...past, smaller: { size, layers: new Set(there) } });
    const [then, still] = [at, from.places].map((places) => Math.max(...there.map((one) => (places.alive(one) ? places.opacity(one, true) : 0)))) as [number, number];
    // It is never more there than the thing: that would fade out, and at its end its copies would be gone from one frame to the next.
    const share = then > 0 ? (1 - (fade * back) / count) * Math.min(1, still / then) : 0;
    return share > 0 ? momentAt(time, at, { of: layer, back, layers, share, whole: at === whole ? null : whole, from }) : null;
  };
  /** Puts layers into their pictures as they are at a moment, and before one with an echo all its copies, the oldest first. */
  const placeAll = (layers: Iterable<Layer>, moment: Moment): void => {
    for (const layer of layers) {
      const { echo, start, end } = layer;
      // A long piece has thousands of layers, and few of them are there on any one frame. Of what has an echo the copies may still be.
      if (echo === null && !(moment.frame >= start && moment.frame < end)) continue;
      if (echo !== null && !index.masks.has(layer.id) && copyIn(moment, layer) === null) {
        for (let back = echo.count; back > 0; back--) {
          const copy = copyOf(layer, echo, back, moment);
          if (copy !== null) placeAll(index.echoes.cast(layer), copy);
        }
      }
      place(layer, moment);
    }
  };
  const present = momentAt(frame, places);
  placeAll(tl.layers, present);

  const soft = defocusAt(tl, frame, scene, cam, index, places);
  /** How the camera leaves soft what is drawn in a picture; null in the frame's own for the camera itself. */
  const softIn = (picture: Layer | null, inside: Moment): Defocus | null => {
    if (picture === null || soft === null) return soft;
    const moment = holderOf(picture, inside).holder;
    // What is flat is out of focus as the sheet it is, and what ignores the camera ignores its focus.
    if (picture.fixed || pictureKind(picture, index.masks) === "flat") return null;
    const around = softIn(index.home(picture), moment);
    return around && defocusInside(around, moment.places.inPicture(picture, moment.frame));
  };

  const finished = new Set<Placed>();
  /** Fills in what a layer is drawn from besides itself: what is in its picture, and its mask. False when nothing is left of it to be seen. */
  const finish = (placed: Placed, masked: readonly Layer[] = []): boolean => {
    const { layer, draw, item, moment } = placed;
    const { picture } = draw;
    // What keeps its depth inside its picture is soft there, each thing by itself.
    const keepsDepth = picture !== null && pictureKind(layer, index.masks) === "seen";
    if (soft !== null && !draw.fixed && !keepsDepth) draw.defocus = softIn(index.home(layer), moment);
    if (picture !== null) {
      if (!finished.has(placed)) {
        finished.add(placed);
        const here = moment.places.before(layer, moment.frame);
        picture.layers.push(...inOrder(layer, moment, sightBefore(here)));
        if (picture.clip === null) {
          const whole = { x: 0, y: 0, w: draw.width, h: draw.height, radius: 0 };
          const items = (moment.inside.get(layer) ?? []).map((p) => p.item);
          const all = coveredBy(isPanel(layer) ? [...items, { ...item, model: identity(), reach: 0 }] : items, here, whole) ?? whole;
          const [px, py] = moment.places.pointOf(layer);
          item.model = multiply(draw.model, translation(all.x, all.y, 0));
          [item.width, item.height, item.ax, item.ay] = [all.w, all.h, all.w > 0 ? (px - all.x) / all.w : 0, all.h > 0 ? (py - all.y) / all.h : 0];
          // Only now it is known how far what is in it goes from its middle.
          const [mx, my, edge] = [draw.width / 2, draw.height / 2, 2 * (picture.edge?.stroke.width ?? 0)];
          item.reach = edge + treatedBy(draw, { left: mx - all.x + edge, top: my - all.y + edge, right: all.x + all.w - mx + edge, bottom: all.y + all.h - my + edge });
        }
      }
      if (picture.layers.length === 0 && picture.edge === null) return false;
      const { clip } = picture;
      if (clip !== null && [clip.at, clip.open, clip.close].every(isThin)) return false;
    }
    const { mask } = layer;
    if (mask === null) return true;
    const other = moment.byId.get(mask.layer);
    const there = other !== undefined && other.layer !== layer && index.home(other.layer) === index.home(layer) && !masked.includes(other.layer) && finish(other, [...masked, layer]);
    // What covers nothing hides the whole layer, or turned round nothing of it.
    if (!there) return mask.invert;
    draw.mask = { layer: other.draw, invert: mask.invert };
    return true;
  };
  /** Leaves of a copy what is to be seen of it for how far it is from the thing. False when that is nothing. */
  const trails = ({ layer, draw, whole, moment: { copy } }: Placed): boolean => {
    const home = index.home(layer);
    // What is in a picture that is copied has nothing beside it that it could be far from.
    const thing = home !== null && copy?.layers.has(home) ? undefined : copy?.from.byId.get(layer.id);
    if (thing === undefined) return true;
    // Whatever is drawn from what is in it has to be there, to be compared.
    finish(thing);
    draw.opacity *= apart(whole === null ? draw : { ...draw, model: whole }, thing.draw);
    return draw.opacity > 0;
  };
  /** The layers of one picture in the order they are drawn, without those of which nothing is seen. */
  const inOrder = (picture: Layer | null, moment: Moment, sight: Sight, still = sight): DrawLayer[] => {
    const placed = (moment.inside.get(picture) ?? []).filter((p) => finish(p) && trails(p));
    const things = new Map<string, number>();
    return drawOrder(placed.map(({ item }) => item), sight, still).map((i) => {
      const { layer, draw } = placed[i]!;
      const thing = picture === null ? thingOf(layer, index.byId) : picture.id;
      if (!things.has(thing)) things.set(thing, things.size);
      draw.thing = things.get(thing)!;
      return draw;
    });
  };

  const f = finishTracks(tl, scene);
  const picture: Picture = {
    width: tl.width,
    height: tl.height,
    layers: [...backdrops, ...inOrder(null, present, cam, rest)],
    camera: {
      viewProj: cam.viewProj,
      open: cameraPose(tl, frame - SHUTTER, frame, scene).viewProj,
      close: cameraPose(tl, frame + SHUTTER, frame, scene).viewProj,
      rest: rest.viewProj,
    },
    clip: null,
    edge: null,
    effects: scene === null ? [] : effectsAt(scene.effects, frame, present.meaningIn(scene.name), scene.start, tl.height),
    blur: frameBlurAt(f, frame),
    holdsMotion: false,
  };
  settle(picture, asSeen);
  return picture;
}
