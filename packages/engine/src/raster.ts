import {
  canonicalJson,
  type Box, type DrawLayer, type GradientStop, type Paint, type Polyline, type RGBA, type ShapeSpec, type Stroke,
} from "@videoscript/lang";
import { cssColor as css } from "./color.js";
import { GRID, inTexels, lettersInTexels, lettersKey, lettersPath, lightOf, madeUp, overhang, thinness, type Letters, type Outlines } from "./letters.js";
import { brushed, isRedrawn, linesOf, tucked } from "./outlines.js";

/**
 * The rasterizer: draws one layer's content with a 2D canvas, ready to be
 * uploaded as the layer's texture.
 *
 * A texture holds the layer's box at some number of texels per layer pixel
 * (its scale), inside a transparent margin (its pad) that takes whatever the
 * drawing puts outside the box: half a stroke. The compositor places
 * the box; the rasterizer never sees where the layer is, only what it is, so a
 * layer that moves, turns or fades keeps its texture.
 *
 * A layer that is filled with a pattern is drawn as a mask: how much of each
 * texel its fill covers in red, and its stroke in green. The colours come in on
 * the GPU (patterns.ts), so a pattern that moves costs no raster either.
 *
 * Everything here but `rasterizeLayer` is plain arithmetic and runs anywhere.
 */

/** No texture is larger than this on a side, whatever the layer or the zoom. */
export const MAX_TEXTURE_SIDE = 4096;

/**
 * Scales come in steps of √2, written as whole exponents: step n is 2^(n/2).
 *
 * No step is below -12, a sixty-fourth. A texture made for a layer shown
 * smaller than that would be a texel or two, each as wide as an output pixel,
 * and the filter would spread a layer a tenth of a pixel across over the four
 * pixels around it: a layer too small to see would leave a faint smudge. Kept
 * at a sixty-fourth, its texels stay far smaller than a pixel and it falls
 * between pixel centres, as it should. It also bounds how many rasters a
 * camera pulling back can ask for.
 */
const LOWEST_STEP = -12;
/** Step 24 is 4096 texels per pixel: the limit for a box one pixel wide, and a bound when the box is unknown. */
const HIGHEST_STEP = 24;
/**
 * How far above a step (in steps) a scale may be and still use it. A layer at
 * 100% measures as 1.0000000001 as often as 1, and must not be rasterized 41%
 * larger for it: this allows 0.17% in scale, which no eye can see.
 */
const STEP_SLACK = 0.005;

/** Lengths within this of a whole texel count as that many texels. */
const SNAP = 1e-6;

/**
 * Clear texels around everything drawn. The compositor reads textures with a
 * linear filter, so an edge that ends on the last texel would be cut hard
 * where the texture ends; with one clear texel beyond it, it fades over a
 * pixel instead. That is what smooths the sides of a turned rectangle and lets
 * one move by less than a pixel.
 */
const EDGE = 1;

/**
 * Joins are mitred up to this ratio of mitre length to stroke width (SVG's
 * default) and bevelled past it, so a mitre reaches at most this many half
 * widths from its corner.
 */
const MITER_LIMIT = 4;

/**
 * The tolerance, in texels, that curves are flattened to when an outline is
 * laid down as polylines. (`flattenPath` splits finer than it is asked: on a
 * circle the polyline stays within about an eighth of this.)
 */
const FLATNESS = 0.1;

const RAD = Math.PI / 180;

/** What the fill of a mask is drawn in, and what its stroke. */
const FILLED: RGBA = [1, 0, 0, 1];
const LINED: RGBA = [0, 1, 0, 1];
/** Whether what is drawn of a layer is a mask, for a pattern to fill. */
const isMask = ({ fill }: DrawLayer): boolean => fill !== null && "colors" in fill;

const stepScale = (n: number): number => Math.pow(2, n / 2);
const positive = (v: number): number => (v > 0 && Number.isFinite(v) ? v : 0);
const unit = (v: number): number => (v > 0 ? Math.min(1, v) : 0);

/**
 * What a layer's texture is cached under: everything that decides what is
 * drawn, and nothing about where. Two layers that differ only in placement,
 * opacity or blend share a key, and so a texture.
 *
 * Throws when the content holds a number that is not finite: such a layer
 * cannot be drawn, and the cache skips it.
 */
export function contentKey(layer: DrawLayer): string {
  const { shape, stroke } = layer;
  if (layer.kind === "text" && shape?.kind === "glyphs" && layer.fill?.kind === "solid" && stroke === null && layer.trim === null && layer.wobble === null && layer.fill.color.every(Number.isFinite)) {
    // The same, only quicker: a text can have hundreds of letters that move, and each is asked for on every frame.
    return `letters ${layer.fill.color.map((c) => Math.round(c * 1e6)).join(" ")} ${lettersKey(shape)}`;
  }
  // A mask knows nothing of the pattern but how light it is, and that only for letters.
  const fill = !isMask(layer) ? layer.fill : { kind: "mask", light: layer.kind === "text" ? lightOf(layer.fill!) : 0 };
  return canonicalJson({
    kind: layer.kind, shape: shape?.kind === "glyphs" ? lettersKey(shape) : shape && { ...shape, at: null }, fill, stroke: layer.stroke, trim: layer.trim,
    source: layer.source, width: layer.width, height: layer.height,
    // What bends does so by its place in the whole of what it is a piece of.
    wobble: layer.wobble, at: layer.wobble !== null && shape !== null && "at" in shape ? shape.at : null,
    // One colour is the same colour wherever it is taken from: a word that a text has twice is drawn once, when it falls on the pixels alike (`gridShift`).
    over: fill && fill.kind !== "solid" && fill.kind !== "mask" ? layer.paintBox : null,
  });
}

/** The step for a scale and a box, as an exponent. */
function stepExponent(onScreen: number, boxW: number, boxH: number): number {
  const wanted = positive(onScreen) || 1;
  let n = Math.min(HIGHEST_STEP, Math.max(LOWEST_STEP, Math.ceil(2 * Math.log2(wanted) - STEP_SLACK)));
  // The cap wins over the floor: a box too large for a texture at a sixty-fourth goes lower still.
  const side = Math.max(positive(boxW), positive(boxH));
  if (side > 0) n = Math.min(n, Math.floor(2 * Math.log2(MAX_TEXTURE_SIDE / side) + 1e-9));
  return n;
}

/**
 * The scale to rasterize at for a layer shown at `onScreen` output pixels per
 * layer pixel: the smallest power of √2 at or above it, so that the texture is
 * never stretched and a slow zoom re-rasterizes only now and then; capped so
 * that neither side of a `boxW` x `boxH` box exceeds 4096 texels, and never
 * below a sixty-fourth unless the cap demands it.
 *
 * A scale that is not a positive number means the layer's own resolution. A
 * box that is not a positive size puts no cap on the step.
 */
export function scaleStep(onScreen: number, boxW: number, boxH: number): number {
  return stepScale(stepExponent(onScreen, boxW, boxH));
}

/** Whether a paint puts down any colour. */
function inks(paint: Paint<RGBA> | null): paint is Paint<RGBA> {
  if (!paint) return false;
  return paint.kind === "solid" ? paint.color[3] > 0 : "colors" in paint ? paint.colors.some((color) => color[3] > 0) : paint.stops.length > 0;
}

/** The width of a layer's stroke, 0 when it has none that shows. */
function strokeWidth(layer: DrawLayer): number {
  const stroke = layer.stroke;
  return stroke && stroke.color[3] > 0 ? positive(stroke.width) : 0;
}

/** Whether a trim leaves nothing of the outline. */
function trimmedAway(trim: [number, number] | null): boolean {
  if (!trim) return false;
  const a = unit(trim[0]);
  const b = unit(trim[1]);
  return !(Math.max(a, b) > Math.min(a, b));
}

/**
 * The box a layer's content is drawn in, in layer pixels; `null` when there is
 * nothing to draw, and so no texture to make: a size that is not a number or
 * is negative, a shape with neither a fill that shows nor a stroke, a fill
 * with no area to fill, a trim that leaves nothing, a text with no letters, no
 * size or no colour, an image with no source or no area.
 *
 * A box may be empty one way and still be drawn: a stroked horizontal line is
 * all stroke, in a box with no height. An image has a box whether or not its
 * file can be had: a missing image is drawn as a placeholder that size.
 */
export function contentBox(layer: DrawLayer): { width: number; height: number } | null {
  const { width, height } = layer;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 0 || height < 0) return null;
  const hasArea = width > 0 && height > 0;
  switch (layer.kind) {
    case "backdrop":
      return hasArea && inks(layer.fill) ? { width, height } : null;
    case "shape": {
      if (!layer.shape || trimmedAway(layer.trim)) return null;
      const filled = hasArea && inks(layer.fill);
      return filled || strokeWidth(layer) > 0 ? { width, height } : null;
    }
    case "text": {
      const letters = layer.shape;
      if (letters?.kind !== "glyphs" || letters.glyphs.length === 0 || !(positive(letters.size) > 0) || trimmedAway(layer.trim)) return null;
      return (inks(layer.fill) && layer.trim === null) || strokeWidth(layer) > 0 ? { width, height } : null;
    }
    case "image":
      return hasArea && layer.source !== null ? { width, height } : null;
    default:
      return null;
  }
}

/** Shapes whose corners can be sharp enough for a mitre to reach well past the outline. */
const SHARP: ReadonlySet<ShapeSpec["kind"]> = new Set<ShapeSpec["kind"]>(["poly", "star", "path", "glyphs"]);

/**
 * How far a layer's stroke can reach past the outline it is on, in layer
 * pixels: half its width, or four times that where a sharp corner may be
 * mitred, or as far as the corner of a square end that lies askew. Where an
 * outline is bent, a corner that was not sharp may be.
 *
 * A stroke that cannot be seen, or is not made of numbers, takes no room.
 */
function strokeReach({ shape, stroke, wobble }: DrawLayer, width: number): number {
  if (stroke === null || width === 0) return 0;
  if (stroke.join === "miter" && shape !== null && (wobble !== null || SHARP.has(shape.kind))) return (width / 2) * MITER_LIMIT;
  return (width / 2) * (stroke.cap === "square" ? Math.SQRT2 : 1);
}

/**
 * How far past its box a layer's drawing can reach, in layer pixels: as far as
 * its stroke does, and its bends. The margin of the texture is this, at the
 * texture's scale.
 *
 * A text reaches as far as its letters hang out of its box, and its stroke past
 * those; `glyphs` is the recipe's table of outlines. An image stays inside its
 * box, and so does the placeholder of a missing one. A backdrop is the frame
 * and never spills.
 */
export function spill(layer: DrawLayer, glyphs: Outlines = {}): number {
  const reach = strokeReach(layer, strokeWidth(layer)) + positive(layer.wobble?.amount ?? 0);
  if (layer.kind === "text") return (layer.shape?.kind === "glyphs" ? overhang(layer.shape, glyphs) : 0) + reach;
  return layer.kind === "shape" ? reach : 0;
}

/** A length in texels as a whole number of them, at least one. */
function texels(length: number): number {
  return length > 0 && Number.isFinite(length) ? Math.max(1, Math.ceil(length - SNAP)) : 1;
}

/**
 * How far into its first texel a layer's box begins, across and down: 0 up to
 * 1. It is 0 for every layer but a piece of a text or of a drawing. That
 * begins where the texels of the whole would have it, so that its letters fall
 * on the pixels in the same way: a word drawn by itself half a texel off would
 * be softer or sharper than the words beside it, and between two parts of a
 * drawing that touch there would be a line.
 */
export function gridShift(layer: DrawLayer, scale: number): [x: number, y: number] {
  const at = layer.shape !== null && "at" in layer.shape ? layer.shape.at : undefined;
  const part = (length: number): number => {
    const steps = Math.round(length * scale * GRID);
    return Number.isFinite(steps) ? (((steps % GRID) + GRID) % GRID) / GRID : 0;
  };
  return at ? [part(at.x), part(at.y)] : [0, 0];
}

/**
 * The size of a layer's texture at a scale, and its pad: the box times the
 * scale, rounded up to whole texels (the last one is then covered in part),
 * plus on every side the spill at that scale and one clear texel.
 *
 * A backdrop has no pad: it is the frame, and it is filled to the last texel.
 * A texture is never empty, whatever the numbers.
 */
export function rasterSize(layer: DrawLayer, scale: number, glyphs: Outlines = {}): { width: number; height: number; pad: number } {
  const s = positive(scale) || 1;
  const reach = spill(layer, glyphs) * s;
  const pad = layer.kind === "backdrop" ? 0 : (Number.isFinite(reach) ? Math.ceil(reach - SNAP) : 0) + EDGE;
  const [dx, dy] = gridShift(layer, s);
  return { width: texels(layer.width * s + dx) + 2 * pad, height: texels(layer.height * s + dy) + 2 * pad, pad };
}

/**
 * The scale to rasterize a layer at when it is shown at `onScreen` output
 * pixels per layer pixel: `scaleStep` for the box and its spill together, then
 * down a step for as long as rounding and the clear texels still leave a side
 * over the limit. `rasterSize` at this scale always fits.
 */
export function rasterScale(layer: DrawLayer, onScreen: number, glyphs: Outlines = {}): number {
  const reach = 2 * spill(layer, glyphs);
  let n = stepExponent(onScreen, layer.width + reach, layer.height + reach);
  // Bounded below so that a scale never underflows to zero, which would stop it shrinking.
  for (; n > -2000; n--) {
    const size = rasterSize(layer, stepScale(n), glyphs);
    if (size.width <= MAX_TEXTURE_SIDE && size.height <= MAX_TEXTURE_SIDE) break;
  }
  return stepScale(n);
}

type Context = OffscreenCanvasRenderingContext2D;

/** `read`: its pixels are going to be read, so the browser keeps them where they can be. */
function context(canvas: OffscreenCanvas, read = false): Context {
  const ctx = canvas.getContext("2d", { willReadFrequently: read });
  if (!ctx) throw new Error(`could not get a 2D context for a ${canvas.width}x${canvas.height} canvas`);
  return ctx;
}

function addStops(gradient: CanvasGradient, stops: GradientStop<RGBA>[]): void {
  for (const stop of stops) {
    // A stop outside 0..1 would throw; one that is not a number has no place at all.
    if (!Number.isNaN(stop.at)) gradient.addColorStop(unit(stop.at), css(stop.color));
  }
}

/**
 * Fills the current path, or `path`, with a paint laid over a box.
 *
 * A linear paint runs through the centre of the box at its angle (0 degrees
 * left to right, 90 top to bottom) and is just long enough for the first and
 * last colours to reach the box's corners, as in CSS. A radial paint runs from
 * its middle outwards as far as `r`, a share of the box's width and of its
 * height, and holds its last colour beyond: with a middle and an `r` of a half
 * it is the ellipse that fits the box. `rule` says what is inside an outline
 * that crosses itself or lies within another. For a pattern only what it covers
 * is drawn.
 */
function fillPath(ctx: Context, paint: Paint<RGBA>, { x, y, w, h }: Box, path?: Path2D, rule: CanvasFillRule = "nonzero"): void {
  if (!inks(paint)) return;
  const fill = (style: string | CanvasGradient): void => {
    ctx.fillStyle = style;
    if (path) ctx.fill(path, rule);
    else ctx.fill(rule);
  };
  if (paint.kind === "solid") return fill(css(paint.color));
  if ("colors" in paint) return fill(css(FILLED));
  const value = (name: string, otherwise: number): number => {
    const v = paint.values[name];
    return v !== undefined && Number.isFinite(v) ? v : otherwise;
  };
  if (paint.kind === "linear") {
    const angle = value("angle", 0) * RAD;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    const [cx, cy] = [x + w / 2, y + h / 2];
    const gradient = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
    addStops(gradient, paint.stops);
    return fill(gradient);
  }
  // A canvas gradient is circular. Drawn in a space where the box is a square of side one it becomes the
  // ellipse. The current path was laid down before the change of space and stays where it is; one of its own is
  // taken there and back.
  if (!(w > 0 && h > 0)) return;
  if (path) {
    const there = new Path2D();
    there.addPath(path, { a: 1 / w, b: 0, c: 0, d: 1 / h, e: -x / w, f: -y / h });
    path = there;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const [cx, cy] = [value("x", 0.5), value("y", 0.5)];
  // One that reaches nowhere, as an ease can have it for a moment, is its last colour everywhere: a
  // circle too small to see, since a canvas paints nothing at all for one without a size.
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1e-6, value("r", 0.5)));
  addStops(gradient, paint.stops);
  fill(gradient);
  ctx.restore();
}

/** The colour that a layer's stroke is drawn in. */
const inkOf = (layer: DrawLayer, { color }: Stroke<RGBA>): RGBA => (isMask(layer) ? LINED : color);

/** What a layer's fill is laid over: the layer's box, unless it is a piece of something with a paint that runs over the whole of it. */
export const paintedBox = (layer: DrawLayer): Box => layer.paintBox ?? { x: 0, y: 0, w: layer.width, h: layer.height };

/** How the lines are drawn that a stroke is made of, in all but their colour. A corner that is too sharp for its mitre is cut off. */
function takeStroke(ctx: Context, { cap, join, dash }: Stroke<RGBA>, width: number): void {
  ctx.lineWidth = width;
  ctx.lineCap = cap;
  ctx.lineJoin = join;
  ctx.miterLimit = MITER_LIMIT;
  // A dash with a negative length or one that is not a number is ignored by the canvas: the stroke is then solid.
  ctx.setLineDash(dash ?? []);
}

function tracePolylines(ctx: Context | Path2D, lines: Polyline[]): void {
  for (const line of lines) {
    line.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    if (line.closed) ctx.closePath();
  }
}

function traced(lines: Polyline[]): Path2D {
  const path = new Path2D();
  tracePolylines(path, lines);
  return path;
}

/**
 * Draws a shape layer's fill, then its stroke over it, with the layer's box at
 * (`pad`, `pad`) and `scale` texels to the pixel.
 *
 * The shape is laid down as the polylines of `shapeOutline`, flattened here,
 * and not with the canvas's own curves. The canvas flattens the curves of a
 * path, and of every stroke, only to within a quarter of a pixel, and draws
 * its rounded rect and ellipse by approximate formulas. Measured in Edge
 * against the true coverage of each pixel, the worst pixel of a stroked circle
 * was 36% out and of a filled rounded corner 12%; drawn from finely flattened
 * polylines the same two are 8% and 4% out. It also means one outline serves
 * everything: a stroke starts where a trim starts, and a dash falls in the
 * same place trimmed or not.
 *
 * A trimmed shape is the part of its outline the trim keeps: that part is
 * stroked, and filled as if a straight line closed it, the way a trimmed path
 * fills in other motion tools. A stroke with a taper is no stroke for the
 * canvas, which has only one width: it is the areas that a brush covers.
 */
function drawShape(ctx: Context, layer: DrawLayer, shape: ShapeSpec, scale: number, pad: number): void {
  const [dx, dy] = gridShift(layer, scale);
  ctx.setTransform(scale, 0, 0, scale, pad + dx, pad + dy);
  const lines = linesOf(layer, shape, scale, FLATNESS);
  if (shape.kind === "cells") return drawCells(ctx, layer, [lines, ...tucked(shape, 1 / scale)], 1 / scale);
  ctx.beginPath();
  tracePolylines(ctx, lines);

  if (layer.fill && layer.width > 0 && layer.height > 0) fillPath(ctx, layer.fill, paintedBox(layer), undefined, shape.kind === "path" && shape.evenodd ? "evenodd" : "nonzero");
  const width = strokeWidth(layer);
  if (!layer.stroke || width === 0) return;
  const color = css(inkOf(layer, layer.stroke));
  const areas = brushed(lines, layer.stroke, width, FLATNESS / scale);
  if (areas) {
    ctx.beginPath();
    tracePolylines(ctx, areas);
    ctx.fillStyle = color;
    ctx.fill();
    return;
  }
  takeStroke(ctx, layer.stroke, width);
  ctx.strokeStyle = color;
  ctx.stroke();
}

/** Draws the cells of one colour: what `areas` cover together, one after the other, and the paint through that. A paint that lets light through is as light where two of them meet as elsewhere. */
function drawCells(ctx: Context, { fill, width, height }: DrawLayer, areas: readonly Polyline[][], texel: number): void {
  if (!inks(fill)) return;
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  for (const lines of areas) {
    if (lines.length === 0) continue;
    ctx.beginPath();
    tracePolylines(ctx, lines);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-in";
  ctx.beginPath();
  ctx.rect(-2 * texel, -2 * texel, width + 4 * texel, height + 4 * texel);
  fillPath(ctx, fill, { x: 0, y: 0, w: width, h: height });
  ctx.globalCompositeOperation = "source-over";
}

/**
 * Draws a text: its stroke for all the letters, and the fill over it. The
 * stroke is centred on the outline of the letters, so that its outer half shows
 * round them and its inner half lies under the fill. Letters that are bent or
 * trimmed, or that have a taper, are drawn along lines of their own, as a shape
 * is; the outlines of all others are kept from one text to the next. What has a
 * `trim` is lines and no more: a letter that is half drawn has nothing inside.
 */
function drawLetters(ctx: Context, layer: DrawLayer, letters: Letters, glyphs: Outlines, scale: number, pad: number): void {
  const [dx, dy] = gridShift(layer, scale);
  const [left, top] = [pad + dx, pad + dy];
  const box = paintedBox(layer);
  const width = strokeWidth(layer);
  const { fill, stroke } = layer;
  const lines = isRedrawn(layer) ? linesOf(layer, letters, scale, FLATNESS, glyphs) : null;
  if (stroke && width > 0) {
    const ink = inkOf(layer, stroke);
    const areas = lines && brushed(lines, stroke, width, FLATNESS / scale);
    const path = lines ? traced(areas ?? lines) : lettersPath(letters, glyphs, scale, FLATNESS);
    const share = thinness({ kind: "solid", color: stroke.color }, letters.size * scale);
    layInk(ctx, { kind: "solid", color: ink }, share, box, new DOMMatrix([scale, 0, 0, scale, left, top]), (on, style) => {
      if (areas) {
        on.fillStyle = style ?? css(ink);
        on.fill(path);
        return;
      }
      takeStroke(on, stroke, width);
      on.strokeStyle = style ?? css(ink);
      on.stroke(path);
    });
  }
  if (inks(fill) && layer.trim === null) {
    // In texels: the browser would round the sum of a place and the margin, and with another margin a stem would be another one.
    const path = lines && layer.wobble ? traced(inTexels(lines, scale, [left, top])) : lettersInTexels(letters, glyphs, scale, FLATNESS, [left, top]);
    const over = { x: left + box.x * scale, y: top + box.y * scale, w: box.w * scale, h: box.h * scale };
    layInk(ctx, fill, thinness(fill, letters.size * scale), over, new DOMMatrix(), (on, style) => {
      if (style === null) return fillPath(on, fill, over, path);
      on.fillStyle = style;
      on.fill(path);
    });
  }
}

/**
 * Draws letters in a paint: at once, or, when they are so small and so light
 * that they would look thin, as the parts of the pixels that they cover, made up
 * for as far as `share` (`thinness`), and the paint through those. `draw` draws them in the
 * paint, or in the plain colour that it is given. `place` is where the layer's
 * box is on the canvas.
 */
function layInk(ctx: Context, paint: Paint<RGBA>, share: number, box: Box, place: DOMMatrix, draw: (ctx: Context, style: string | null) => void): void {
  ctx.setTransform(place);
  if (!(share > 0)) return draw(ctx, null);

  const { width, height } = ctx.canvas;
  const canvas = new OffscreenCanvas(width, height);
  const cover = context(canvas, true);
  cover.setTransform(place);
  draw(cover, "#000");
  const pixels = cover.getImageData(0, 0, width, height);
  const table = Uint8ClampedArray.from({ length: 256 }, (_, a) => 255 * madeUp(a / 255, share));
  for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = table[pixels.data[i]!]!;
  cover.putImageData(pixels, 0, 0);

  cover.globalCompositeOperation = "source-in";
  cover.beginPath();
  cover.rect(-place.e / place.a, -place.f / place.d, width / place.a, height / place.d);
  fillPath(cover, paint, box);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(canvas, 0, 0);
  canvas.width = 0;
  canvas.height = 0;
}

/** Fills a backdrop's whole canvas with its paint, which is laid over the frame. */
function drawBackdrop(ctx: Context, layer: DrawLayer, scale: number, width: number, height: number): void {
  if (!layer.fill) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.beginPath();
  // The canvas, not the frame: at a scale where the frame ends part way through the last texel,
  // that texel is filled too, so the backdrop does not fade at the edge of the output.
  ctx.rect(0, 0, width / scale, height / scale);
  fillPath(ctx, layer.fill, paintedBox(layer));
}

/**
 * What stands in for an image that is missing: a pale box the size of the
 * image's, outlined and crossed corner to corner, with the image's name.
 */
const MISSING_FILL: RGBA = [243 / 255, 236 / 255, 234 / 255, 1];
const MISSING_INK: RGBA = [196 / 255, 50 / 255, 39 / 255, 1];
/** The width of the outline and of the diagonals, in layer pixels. */
const MISSING_LINE = 2;
const MISSING_FONT = "JetBrains Mono";
const MISSING_WEIGHT = 500;
const MISSING_LINE_HEIGHT = 1.2;
/** The name is set this large, as a share of the box's shorter side, and smaller when it would not fit. */
const MISSING_NAME_SIZE = 0.08;
/** The name takes at most this share of the box's width. */
const MISSING_NAME_ROOM = 0.84;
/** The name is centred this far down the box: in the lower quarter, below where the diagonals cross. */
const MISSING_NAME_AT = 0.86;
/** IDs the compiler gives a source whose file it could not find. */
const MISSING_PREFIX = "missing:";

/** The name a placeholder shows: what follows "missing:" in the ID, else the ID, on one line. */
function missingName(source: string): string {
  const name = source.startsWith(MISSING_PREFIX) ? source.slice(MISSING_PREFIX.length) : source;
  return name.replace(/\s+/g, " ").trim();
}

/**
 * Draws the placeholder of a missing image over the layer's box, and nothing
 * outside it: the outline lies inside the box's edge.
 */
function drawMissing(ctx: Context, layer: DrawLayer, source: string, scale: number, pad: number): void {
  const w = layer.width;
  const h = layer.height;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, pad, pad);
  // The ends of the diagonals are cut square to their own direction and would poke out of the corners.
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.fillStyle = css(MISSING_FILL);
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = css(MISSING_INK);
  ctx.lineWidth = MISSING_LINE;
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, h);
  ctx.moveTo(w, 0);
  ctx.lineTo(0, h);
  ctx.stroke();

  const name = missingName(source);
  let size = Math.min(w, h) * MISSING_NAME_SIZE;
  const written = (): number => {
    ctx.font = `${MISSING_WEIGHT} ${size}px "${MISSING_FONT}"`;
    return ctx.measureText(name).width;
  };
  let width = written();
  if (width > w * MISSING_NAME_ROOM) {
    size *= (w * MISSING_NAME_ROOM) / width;
    width = written();
  }
  if (name !== "" && width > 0) {
    // A plate of the fill under the name, so that the diagonals do not run through the letters.
    const margin = 0.5 * size;
    const height = MISSING_LINE_HEIGHT * size;
    const x = (w - width) / 2;
    const y = h * MISSING_NAME_AT - height / 2;
    ctx.fillRect(x - margin, y - margin / 2, width + 2 * margin, height + margin);
    ctx.fillStyle = css(MISSING_INK);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.textRendering = "geometricPrecision";
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText("");
    ctx.fillText(name, x, y + (height - ascent - descent) / 2 + ascent);
  }

  // Last, so that it is whole: over the ends of the diagonals and anything a long name reached.
  ctx.beginPath();
  ctx.rect(MISSING_LINE / 2, MISSING_LINE / 2, w - MISSING_LINE, h - MISSING_LINE);
  ctx.stroke();
  ctx.restore();
}

/** Draws an image stretched over the layer's box. */
function drawImage(ctx: Context, layer: DrawLayer, bitmap: ImageBitmap, scale: number, pad: number): void {
  ctx.setTransform(scale, 0, 0, scale, pad, pad);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, layer.width, layer.height);
}

/**
 * Draws a layer's content at `scale` texels per layer pixel.
 *
 * The canvas is the size `rasterSize` gives: the layer's box starts `pad`
 * texels in from the left and the top, and `gridShift` more. Its pixels have premultiplied alpha, as
 * every 2D canvas does, which is what the compositor's textures hold.
 *
 * `images` finds a decoded image by its source ID, or `null` when it is
 * missing: an image layer whose image is missing is drawn as a placeholder, a
 * pale box with a 2 px outline, both diagonals and the image's name. That
 * name needs its font loaded first (`loadFonts`). `glyphs` is the recipe's
 * table of outlines, which a text is drawn with.
 */
export function rasterizeLayer(
  layer: DrawLayer, scale: number, images: (id: string) => ImageBitmap | null, glyphs: Outlines = {},
): { canvas: OffscreenCanvas; pad: number } {
  const s = positive(scale) || 1;
  const { width, height, pad } = rasterSize(layer, s, glyphs);
  const canvas = new OffscreenCanvas(width, height);
  // Letters are drawn by the processor whatever their size: a graphics card rounds the edges of a large letter in another way
  // than those of a whole text, and a letter by itself would be another one than in its word. For a small one it is quicker, too.
  const ctx = context(canvas, layer.kind === "text");

  // The two of a mask do not cover each other: each is all there.
  if (isMask(layer)) ctx.globalCompositeOperation = "lighter";
  const { shape, source } = layer;
  if (layer.kind === "backdrop") drawBackdrop(ctx, layer, s, width, height);
  else if (layer.kind === "shape" && shape) drawShape(ctx, layer, shape, s, pad);
  else if (layer.kind === "text" && shape?.kind === "glyphs") drawLetters(ctx, layer, shape, glyphs, s, pad);
  else if (layer.kind === "image" && source !== null) {
    const bitmap = images(source);
    // A bitmap that has been closed has no size and cannot be drawn.
    if (bitmap && bitmap.width > 0 && bitmap.height > 0) drawImage(ctx, layer, bitmap, s, pad);
    else drawMissing(ctx, layer, source, s, pad);
  }
  return { canvas, pad };
}
