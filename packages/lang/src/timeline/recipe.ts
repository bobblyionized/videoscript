import { cameraAtRest, cameraPose, finishTracks, sceneAt } from "./camera.js";
import { meaningAt, type Meaning } from "./color.js";
import type { BlendMode, Mat4, Paint, RGBA, Shadow, ShapeSpec, Stroke, TextSpec, Timeline } from "./ir.js";
import { lookOf, type Look } from "./look.js";
import { identity, multiply, scaling, transformPoint, translation } from "./mat.js";
import { drawOrder, type OrderItem } from "./order.js";
import { layerIndex, layersAt, textExtent, type LayerIndex } from "./placement.js";
import { evalTrack } from "./tracks.js";

/** Frames each side of the frame time that the shutter is open: a 180-degree shutter, centred. */
export const SHUTTER = 0.25;

/** Depth reported for backdrops, which sit behind everything. */
const BACKDROP_DEPTH = 1e9;
/** A box this thin, in pixels, has no picture that could be stretched, and what it would have to be stretched by can be too large for a number. */
const THIN = 1e-6;

/** One layer of one frame, with every number and every colour resolved. This is all the engine needs to draw it. */
export interface DrawLayer {
  /** What the layer is called. Nothing may be drawn from it: it is not in the key of a segment (see `segmentKey`). */
  id: string;
  kind: "shape" | "text" | "image" | "backdrop";
  opacity: number;
  blend: BlendMode;
  /** Shape with its numbers resolved at the frame. */
  shape: ShapeSpec | null;
  fill: Paint<RGBA> | null;
  stroke: Stroke<RGBA> | null;
  shadow: Shadow<RGBA> | null;
  /** Portion of the outline to draw, 0..1 each; null means the whole outline. */
  trim: [number, number] | null;
  text: TextSpec<RGBA> | null;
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
  /** Seen by the camera at rest (`camera.rest`), at the frame and all through its shutter. */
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

export interface FrameRecipe {
  frame: number;
  width: number;
  height: number;
  /** Draw order: backdrops, then by `z`, then far to near, with layers that lie in one plane in source order. */
  layers: DrawLayer[];
  /** The camera at the frame, at shutter open and at shutter close; and the camera of a piece in which nothing is set, which sees the layers that are `fixed`. */
  camera: { viewProj: Mat4; open: Mat4; close: Mat4; rest: Mat4 };
  finish: FinishDraw;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * How far a layer's ink may reach past its box, in box pixels. Used only to tell whether two
 * layers can overlap on screen, so it errs on the large side. A text has no box in the recipe,
 * so its whole size is guessed from its letters.
 */
function reachOf({ stroke, shadow, text }: Look): number {
  let reach = 0;
  const line = text === null ? stroke : text.stroke;
  if (line) reach += 2 * Math.abs(line.width);
  if (shadow) reach += 1.5 * Math.abs(shadow.blur) + Math.max(Math.abs(shadow.x), Math.abs(shadow.y));
  if (text) {
    const lines = text.text.split("\n");
    const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
    reach += Math.max(longest * (1.2 * Math.abs(text.size) + Math.abs(text.tracking)), lines.length * 1.2 * Math.abs(text.size));
  }
  return reach;
}

/** Everything that is drawn on a frame. For many frames of one piece, `index` need only be made once. */
export function frameRecipe(tl: Timeline, frame: number, index: LayerIndex = layerIndex(tl)): FrameRecipe {
  const scene = sceneAt(tl, frame);
  const { alive, opacity: opacityOf, stepped, clock, box: boxOf, world } = layersAt(tl, frame, index, scene);

  const cam = cameraPose(tl, frame, frame, scene);
  const rest = cameraAtRest(tl);
  const backdrops: DrawLayer[] = [];
  const placed: { draw: DrawLayer; item: OrderItem }[] = [];
  const meanings = new Map<string | null, Meaning>();
  /** What the palette is for the layers of a scene. What is outside every scene has the palette of the one that is on. */
  const meaningIn = (name: string | null): Meaning => {
    let meaning = meanings.get(name);
    if (meaning === undefined) meanings.set(name, (meaning = meaningAt(tl, tl.scenes.find((s) => s.name === name) ?? scene, frame)));
    return meaning;
  };

  tl.layers.forEach((layer, order) => {
    if (layer.kind === "group" || !alive(layer)) return;
    const tr = layer.tracks;
    /** When it is for the layer: earlier than the frame, for one whose time moves in steps. */
    const now = clock(layer, frame);
    const look = lookOf(layer, now, meaningIn(layer.scene));

    if (layer.kind === "backdrop") {
      const m = identity();
      backdrops.push({
        id: layer.id, kind: "backdrop", opacity: opacityOf(layer), blend: layer.blend,
        shape: null, fill: look.fill, stroke: null, shadow: null, trim: null, text: null, source: null,
        width: tl.width, height: tl.height, ax: 0, ay: 0, model: m, open: m, close: m, fixed: false, depth: BACKDROP_DEPTH,
      });
      return;
    }

    const box = boxOf(layer);
    /**
     * From the box as it is at the frame to the world at time t. The engine has one picture of the layer, the
     * frame's, so where the size is another at t the picture is stretched to it, about the anchor.
     */
    const withAnchor = (t: number): Mat4 => {
      const b = t === frame ? box : boxOf(layer, t);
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
    const { width, height } = box;
    const { anchorX: ax, anchorY: ay, fixed, z, of } = layer;
    const depth = transformPoint(multiply(fixed ? rest.view : cam.view, world(layer, frame)), [0, 0, 0])[2];
    // Time that stands still between two steps has nothing to blur.
    const blurred = layer.motionBlur && !stepped(layer);

    const item: OrderItem = { model, width, height, ax, ay, reach: reachOf(look), depth, order, z, fixed, of };
    if (layer.text) {
      // A text's model stands at its position, and its box is not known here. Taken for a point, a text that runs through
      // a tilted layer would be wholly behind it, or wholly in front: it is given the box it has, near enough.
      const extent = textExtent(layer.text);
      Object.assign(item, extent, { model: multiply(model, translation(-ax * extent.width, -ay * extent.height, 0)) });
    }
    placed.push({
      item,
      draw: {
        id: layer.id,
        kind: layer.kind as "shape" | "text" | "image",
        opacity: opacityOf(layer),
        blend: layer.blend,
        shape: box.shape,
        fill: look.fill,
        stroke: look.stroke,
        shadow: look.shadow,
        trim: tr.trimStart || tr.trimEnd ? [clamp(evalTrack(tr.trimStart, now, 0), 0, 1), clamp(evalTrack(tr.trimEnd, now, 1), 0, 1)] : null,
        text: look.text,
        source: layer.source,
        width,
        height,
        ax,
        ay,
        model,
        open: blurred ? withAnchor(frame - SHUTTER) : model,
        close: blurred ? withAnchor(frame + SHUTTER) : model,
        fixed,
        depth,
      },
    });
  });
  const ordered = drawOrder(placed.map(({ item }) => item), cam.view, rest.view).map((i) => placed[i]!.draw);

  const f = finishTracks(tl, scene);
  const flash = evalTrack(f.flash, frame, 0);
  return {
    frame,
    width: tl.width,
    height: tl.height,
    layers: [...backdrops, ...ordered],
    camera: {
      viewProj: cam.viewProj,
      open: cameraPose(tl, frame - SHUTTER, frame, scene).viewProj,
      close: cameraPose(tl, frame + SHUTTER, frame, scene).viewProj,
      rest: rest.viewProj,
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
