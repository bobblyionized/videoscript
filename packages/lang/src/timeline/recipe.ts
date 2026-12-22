import { reachOfEffects } from "../compile/effects.js";
import { bendsAt, type Bends } from "./bend.js";
import { cameraAtRest, cameraPose, finishTracks, sceneAt } from "./camera.js";
import { meaningAt, type Meaning } from "./color.js";
import type { BlendMode, Layer, Mat4, Paint, RGBA, ShapeSpec, Stroke, Timeline, TransitionKind } from "./ir.js";
import { edgesAt, edgesOn, type Edge } from "./edges.js";
import { shownAt } from "./film.js";
import { lookOf, type Look } from "./look.js";
import { identity, multiply, scaling, transformPoint, translation } from "./mat.js";
import { drawOrder, type OrderItem } from "./order.js";
import type { Box } from "./path.js";
import { THIN, coveredBy, isPanel, isThin, pictureKind, pictureWith, settle, viewBefore, type EffectDraw, type Picture, type RoundBox } from "./picture.js";
import { layerIndex, layersAt, type LayerIndex } from "./placement.js";
import { BLUR_REACH, blurAt, defocusAt, defocusInside, effectsAt, type Defocus } from "./soft.js";
import { evalTrack } from "./tracks.js";

/** Frames each side of the frame time that the shutter is open: a 180-degree shutter, centred. */
export const SHUTTER = 0.25;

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

/** How far one scene has taken over from the one before it. */
export interface TransitionDraw {
  kind: TransitionKind;
  /** How far it is in its time, taken in the middle of the frame: from 0, only the scene before, to 1, only the next one. */
  progress: number;
  /** How far it is on its way: the same after its easing. */
  eased: number;
  /** How much of its way it goes in a second, at this moment. */
  pace: number;
  /** How many steps it has, for one that goes in steps like something cut and put down by hand; 0 for the others. */
  steps: number;
  /** `blur` its radius in pixels, `wipe` its angle in degrees, `scramble` how many rows it has. */
  values: number[];
  colors: RGBA[];
  seed: number;
}

export interface FrameRecipe {
  frame: number;
  width: number;
  height: number;
  /** The outlines that the letters name: the timeline's own table, the same object on every frame. It is not in the key of a segment, since the keys of the letters say it all. */
  glyphs: Record<string, string>;
  /** Everything in the frame, before the finish. */
  picture: Picture;
  /** The scene that is taking over, while two are seen at once, and how. */
  next: Picture | null;
  transition: TransitionDraw | null;
  finish: FinishDraw;
}

/** A layer that is drawn, on its way into the list of the picture it is in. */
interface Placed {
  layer: Layer;
  draw: DrawLayer;
  item: OrderItem;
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
function reachOf({ shape, wobble }: Layer, { stroke }: Look, { effects, blur }: DrawLayer): number {
  let reach = Math.max(...reachOfEffects(effects)) + BLUR_REACH * blur + (wobble?.amount ?? 0);
  if (stroke) reach += 2 * Math.abs(stroke.width);
  if (shape?.kind === "glyphs") reach += shape.size;
  return reach;
}

/** Everything that is drawn on a frame. For many frames of one piece, `index` need only be made once. */
export function frameRecipe(tl: Timeline, frame: number, index: LayerIndex = layerIndex(tl)): FrameRecipe {
  const scene = sceneAt(tl, frame);
  const places = layersAt(tl, frame, index, scene);
  const { alive, opacity, stepped, clock, box: boxOf, inPicture, pointOf, before } = places;
  const opacityOf = (layer: Layer): number => opacity(layer, true);

  const cam = cameraPose(tl, frame, frame, scene);
  const rest = cameraAtRest(tl);
  const backdrops: DrawLayer[] = [];
  const meanings = new Map<string | null, Meaning>();
  /** What the palette is for the layers of a scene. What is outside every scene has the palette of the one that is on. */
  const meaningIn = (name: string | null): Meaning => {
    let meaning = meanings.get(name);
    if (meaning === undefined) meanings.set(name, (meaning = meaningAt(tl, tl.scenes.find((s) => s.name === name) ?? scene, frame)));
    return meaning;
  };
  const byId = new Map<string, Placed>();
  /** What is drawn in each picture; under null, in the frame's own. */
  const inside = new Map<Layer | null, Placed[]>();
  /** The pictures of the groups that are pictured as they are seen. */
  const asSeen = new Set<Picture>();

  /** The box of a panel on its picture's plane, at a time of the shutter. */
  const boxOn = (panel: Layer, t: number): RoundBox => {
    const [px, py] = pointOf(panel);
    const { shape, width, height } = boxOf(panel, t);
    const [w, h] = [Math.max(0, width), Math.max(0, height)];
    const radius = shape?.kind === "rect" ? clamp(shape.radius, 0, Math.min(w, h) / 2) : 0;
    return { x: px - panel.anchorX * w, y: py - panel.anchorY * h, w, h, radius };
  };

  /** What the edges that go over a layer leave of it, on the plane it is drawn on. `reach` is how far it is seen past its box. */
  const cutBy = (layer: Layer, now: number, { width, height, ax, ay }: Pick<DrawLayer, "width" | "height" | "ax" | "ay">, reach: number): Edge[] | "nothing" | null => {
    const { wipe, tracks } = layer;
    const box = wipe!.box ?? { x: -ax * width, y: -ay * height, w: width, h: height };
    const edges = edgesAt(wipe!, evalTrack(tracks.wipeIn, now, 1), evalTrack(tracks.wipeOut, now, 0), box, reach);
    if (edges === null || edges === "nothing") return edges;
    // The picture of a group that is tilted faces the camera, and the edges are tilted in it.
    const inside = pictureKind(layer, index.masks) === "seen" ? inPicture({ ...layer, id: `${layer.id}/`, kind: "shape", parent: layer.id, slot: null, tracks: {}, wipe: null, effects: [], blend: "normal", mask: null, flat: false }, frame) : null;
    if (inside !== null && inside.some((v, i) => i < 12 && v !== (i % 5 === 0 ? 1 : 0))) return edgesOn(edges, inside, before(layer, frame));
    const [px, py] = layer.kind === "group" ? pointOf(layer) : [ax * width, ay * height];
    return edges.map(({ x, y, d }) => ({ x, y, d: Math.round((d + x * px + y * py) * 1e9) / 1e9 + 0 }));
  };

  tl.layers.forEach((layer, order) => {
    if ((layer.kind === "group" && pictureKind(layer, index.masks) === null) || !alive(layer)) return;
    const home = index.home(layer);
    const tr = layer.tracks;
    /** When it is for the layer: earlier than the frame, for one whose time moves in steps. */
    const now = clock(layer, frame);
    const meaning = meaningIn(layer.scene);
    const look = lookOf(layer, now, meaning);

    if (layer.kind === "backdrop") {
      const m = identity();
      backdrops.push({
        id: layer.id, kind: "backdrop", opacity: opacityOf(layer), blend: layer.blend,
        shape: null, fill: look.fill, paintBox: null, stroke: null, trim: null, wobble: null, edges: null, source: null, picture: null, effects: [], blur: 0, defocus: null, mask: null,
        width: tl.width, height: tl.height, ax: 0, ay: 0, model: m, open: m, close: m, fixed: false, depth: BACKDROP_DEPTH,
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
    const [effects, blur] = [effectsAt(layer, now, meaning), blurAt(layer, now)];
    const edges = layer.wipe === null ? null : cutBy(layer, now, { width, height, ax, ay }, Math.max(...reachOfEffects(effects)) + BLUR_REACH * blur + Math.abs(look.stroke?.width ?? 0) / 2);
    if (edges === "nothing") return;
    const model = withAnchor(frame);
    const { z, of } = layer;
    // Inside a picture there is one camera, and nothing that could ignore it.
    const fixed = layer.fixed && home === null;
    const view = home === null ? (fixed ? rest.view : cam.view) : viewBefore(before(home, frame));
    const depth = transformPoint(multiply(view, inPicture(layer, frame)), [0, 0, 0])[2];
    // Time that stands still between two steps has nothing to blur.
    const blurred = layer.motionBlur && !stepped(layer);

    const draw: DrawLayer = {
      id: layer.id,
      kind: isPicture ? "picture" : (layer.kind as "shape" | "text" | "image"),
      opacity: opacityOf(layer),
      blend: layer.blend,
      // A panel's shape, fill and line are in its picture.
      shape: isPicture ? null : shownAs(box.shape, opacityOf(layer)),
      fill: isPicture ? null : look.fill,
      paintBox: isPicture ? null : film !== null ? film.paintBox : layer.paintBox,
      stroke: isPicture ? null : look.stroke,
      trim: tr.trimStart || tr.trimEnd ? [clamp(evalTrack(tr.trimStart, now, 0), 0, 1), clamp(evalTrack(tr.trimEnd, now, 1), 0, 1)] : null,
      // All that is in a scene is drawn anew at the same moments, as the drawings of a film are.
      wobble: layer.wobble && bendsAt(layer.wobble, now - (tl.scenes.find((s) => s.name === layer.scene)?.start ?? 0)),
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
    };
    const item: OrderItem = { model, width, height, ax, ay, reach: reachOf(layer, look, draw), depth, order, z, fixed, of };
    const placed: Placed = { layer, item, draw };
    if (isPicture) {
      const over = <T>(of: (t: number) => T): { at: T; open: T; close: T } => {
        const at = of(frame);
        return { at, open: blurred ? of(frame - SHUTTER) : at, close: blurred ? of(frame + SHUTTER) : at };
      };
      draw.picture = pictureWith(layer, look, box, over((t) => before(layer, t)), isPanel(layer) ? over((t) => boxOn(layer, t)) : null);
      if (pictureKind(layer, index.masks) === "seen") asSeen.add(draw.picture);
    }
    byId.set(layer.id, placed);
    if (index.masks.has(layer.id)) return;
    const others = inside.get(home);
    if (others === undefined) inside.set(home, [placed]);
    else others.push(placed);
  });

  const soft = defocusAt(tl, frame, scene, cam, index, places);
  /** How the camera leaves soft what is drawn in a picture; null in the frame's own for the camera itself. */
  const softIn = (picture: Layer | null): Defocus | null => {
    if (picture === null || soft === null) return soft;
    // What is flat is out of focus as the sheet it is, and what ignores the camera ignores its focus.
    if (picture.fixed || pictureKind(picture, index.masks) === "flat") return null;
    const around = softIn(index.home(picture));
    return around && defocusInside(around, inPicture(picture, frame));
  };

  const finished = new Set<Placed>();
  /** Fills in what a layer is drawn from besides itself: what is in its picture, and its mask. False when nothing is left of it to be seen. */
  const finish = (placed: Placed, masked: readonly Layer[] = []): boolean => {
    const { layer, draw, item } = placed;
    const { picture } = draw;
    // What keeps its depth inside its picture is soft there, each thing by itself.
    const keepsDepth = picture !== null && pictureKind(layer, index.masks) === "seen";
    if (soft !== null && !draw.fixed && !keepsDepth) draw.defocus = softIn(index.home(layer));
    if (picture !== null) {
      if (!finished.has(placed)) {
        finished.add(placed);
        const here = before(layer, frame);
        picture.layers.push(...inOrder(layer, viewBefore(here)));
        if (picture.clip === null) {
          const whole = { x: 0, y: 0, w: draw.width, h: draw.height, radius: 0 };
          const items = (inside.get(layer) ?? []).map((p) => p.item);
          const all = coveredBy(isPanel(layer) ? [...items, { ...item, model: identity(), reach: 0 }] : items, here, whole) ?? whole;
          const [px, py] = pointOf(layer);
          item.model = multiply(draw.model, translation(all.x, all.y, 0));
          [item.width, item.height, item.ax, item.ay] = [all.w, all.h, all.w > 0 ? (px - all.x) / all.w : 0, all.h > 0 ? (py - all.y) / all.h : 0];
        }
      }
      if (picture.layers.length === 0 && picture.edge === null) return false;
      const { clip } = picture;
      if (clip !== null && [clip.at, clip.open, clip.close].every(isThin)) return false;
    }
    const { mask } = layer;
    if (mask === null) return true;
    const other = byId.get(mask.layer);
    const there = other !== undefined && other.layer !== layer && index.home(other.layer) === index.home(layer) && !masked.includes(other.layer) && finish(other, [...masked, layer]);
    // What covers nothing hides the whole layer, or turned round nothing of it.
    if (!there) return mask.invert;
    draw.mask = { layer: other.draw, invert: mask.invert };
    return true;
  };
  /** The layers of one picture in the order they are drawn, without those of which nothing is seen. */
  const inOrder = (picture: Layer | null, view: Mat4, still = view): DrawLayer[] => {
    const placed = (inside.get(picture) ?? []).filter((p) => finish(p));
    return drawOrder(placed.map(({ item }) => item), view, still).map((i) => placed[i]!.draw);
  };

  const picture: Picture = {
    width: tl.width,
    height: tl.height,
    layers: [...backdrops, ...inOrder(null, cam.view, rest.view)],
    camera: {
      viewProj: cam.viewProj,
      open: cameraPose(tl, frame - SHUTTER, frame, scene).viewProj,
      close: cameraPose(tl, frame + SHUTTER, frame, scene).viewProj,
      rest: rest.viewProj,
    },
    clip: null,
    edge: null,
    effects: [],
    holdsMotion: false,
  };
  settle(picture, asSeen);

  const f = finishTracks(tl, scene);
  const flash = evalTrack(f.flash, frame, 0);
  return {
    frame,
    width: tl.width,
    height: tl.height,
    glyphs: tl.glyphs,
    picture,
    next: null,
    transition: null,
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
