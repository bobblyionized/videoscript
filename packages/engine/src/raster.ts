import {
  canonicalJson, shapeOutline, trimPolylines,
  type Box, type DrawLayer, type GradientStop, type Paint, type Polyline, type RGBA, type Shadow, type ShapeSpec,
} from "@videoscript/lang";
import { cssColor as css } from "./color.js";
import { lettersKey, lettersPath, madeUp, overhang, thinness, type Letters, type Outlines } from "./letters.js";

/**
 * The rasterizer: draws one layer's content with a 2D canvas, ready to be
 * uploaded as the layer's texture.
 *
 * A texture holds the layer's box at some number of texels per layer pixel
 * (its scale), inside a transparent margin (its pad) that takes whatever the
 * drawing puts outside the box: half a stroke, a shadow. The compositor places
 * the box; the rasterizer never sees where the layer is, only what it is, so a
 * layer that moves, turns or fades keeps its texture.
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

/** A canvas shadow is a Gaussian of deviation blur / 2, drawn out to three deviations. */
const SHADOW_REACH = 1.5;

/**
 * The tolerance, in texels, that curves are flattened to when an outline is
 * laid down as polylines. (`flattenPath` splits finer than it is asked: on a
 * circle the polyline stays within about an eighth of this.)
 */
const FLATNESS = 0.1;

const RAD = Math.PI / 180;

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
  const { shape, fill } = layer;
  return canonicalJson({
    kind: layer.kind, shape: shape?.kind === "glyphs" ? lettersKey(shape) : shape, fill, stroke: layer.stroke, shadow: layer.shadow, trim: layer.trim,
    source: layer.source, width: layer.width, height: layer.height,
    // One colour is the same colour wherever it is taken from: a word that a text has twice is drawn once, when it falls on the pixels alike (`gridShift`).
    over: fill && fill.kind !== "solid" ? layer.paintBox : null,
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
  return paint.kind === "solid" ? paint.color[3] > 0 : paint.stops.length > 0;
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
      if (letters?.kind !== "glyphs" || letters.glyphs.length === 0 || !(positive(letters.size) > 0)) return null;
      return inks(layer.fill) || strokeWidth(layer) > 0 ? { width, height } : null;
    }
    case "image":
      return hasArea && layer.source !== null ? { width, height } : null;
    default:
      return null;
  }
}

/** Shapes whose corners can be sharp enough for a mitre to reach well past the outline. */
function hasSharpCorners(shape: ShapeSpec | null): boolean {
  return shape !== null && (shape.kind === "poly" || shape.kind === "star" || shape.kind === "path");
}

/**
 * How far a shadow reaches past what casts it, in layer pixels: its offset and
 * the reach of its blur. 0 for a shadow that would not show: no alpha, no
 * offset and no blur, or numbers that are not numbers.
 */
function shadowReach(shadow: Shadow<RGBA> | null): number {
  if (!shadow || !(shadow.color[3] > 0) || !Number.isFinite(shadow.blur) || !Number.isFinite(shadow.x) || !Number.isFinite(shadow.y)) return 0;
  return Math.max(Math.abs(shadow.x), Math.abs(shadow.y)) + SHADOW_REACH * Math.max(0, shadow.blur);
}

/**
 * How far past its box a layer's drawing can reach, in layer pixels: half the
 * stroke (four times that where a sharp corner may be mitred), and beyond it
 * the shadow's offset and the reach of its blur. The margin of the texture is
 * this, at the texture's scale.
 *
 * A text reaches as far as its letters hang out of its box and half its stroke,
 * whose joins are round; `glyphs` is the recipe's table of outlines. An image
 * stays inside its box, and so does the placeholder of a missing one.
 *
 * A stroke or a shadow that cannot be seen, or is not made of numbers, takes
 * no room. A backdrop is the frame and never spills.
 */
export function spill(layer: DrawLayer, glyphs: Outlines = {}): number {
  if (layer.kind === "backdrop") return 0;
  if (layer.kind === "text") return (layer.shape?.kind === "glyphs" ? overhang(layer.shape, glyphs) : 0) + strokeWidth(layer) / 2 + shadowReach(layer.shadow);
  if (layer.kind === "image") return shadowReach(layer.shadow);
  const stroke = (strokeWidth(layer) / 2) * (hasSharpCorners(layer.shape) ? MITER_LIMIT : 1);
  return stroke + shadowReach(layer.shadow);
}

/** A length in texels as a whole number of them, at least one. */
function texels(length: number): number {
  return length > 0 && Number.isFinite(length) ? Math.max(1, Math.ceil(length - SNAP)) : 1;
}

/** The parts of a texel that a box can begin at. */
const GRID = 64;

/**
 * How far into its first texel a layer's box begins, across and down: 0 up to
 * 1. It is 0 for every layer but a piece of a text. That begins where the
 * texels of the whole text would have it, so that its letters fall on the
 * pixels in the same way: a word drawn by itself half a texel off would be
 * softer or sharper than the words beside it.
 */
export function gridShift(layer: DrawLayer, scale: number): [x: number, y: number] {
  const at = layer.shape?.kind === "glyphs" ? layer.shape.at : undefined;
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
 * it is the ellipse that fits the box.
 */
function fillPath(ctx: Context, paint: Paint<RGBA>, { x, y, w, h }: Box, path?: Path2D): void {
  if (!inks(paint)) return;
  const fill = (style: string | CanvasGradient): void => {
    ctx.fillStyle = style;
    if (path) ctx.fill(path);
    else ctx.fill();
  };
  if (paint.kind === "solid") return fill(css(paint.color));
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

/** What a layer's fill is laid over: the layer's box, unless it is a piece of something with a paint that runs over the whole of it. */
const paintedBox = (layer: DrawLayer): Box => layer.paintBox ?? { x: 0, y: 0, w: layer.width, h: layer.height };

function tracePolylines(ctx: Context, lines: Polyline[]): void {
  for (const line of lines) {
    line.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    if (line.closed) ctx.closePath();
  }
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
 * fills in other motion tools.
 */
function drawShape(ctx: Context, layer: DrawLayer, shape: ShapeSpec, scale: number, pad: number): void {
  ctx.setTransform(scale, 0, 0, scale, pad, pad);
  const whole = shapeOutline(shape, FLATNESS / scale);
  ctx.beginPath();
  tracePolylines(ctx, layer.trim ? trimPolylines(whole, layer.trim[0], layer.trim[1]) : whole);

  if (layer.fill && layer.width > 0 && layer.height > 0) fillPath(ctx, layer.fill, paintedBox(layer));
  const width = strokeWidth(layer);
  if (layer.stroke && width > 0) {
    ctx.lineWidth = width;
    ctx.lineJoin = "miter";
    ctx.miterLimit = MITER_LIMIT;
    ctx.lineCap = "butt";
    ctx.strokeStyle = css(layer.stroke.color);
    // A dash with a negative length or one that is not a number is ignored by the canvas: the stroke is then solid.
    ctx.setLineDash(layer.stroke.dash ?? []);
    ctx.stroke();
  }
}

/**
 * Draws a text: its stroke for all the letters, and the fill over it. The
 * stroke is centred on the outline of the letters, so that its outer half shows
 * round them and its inner half lies under the fill. Its joins are round.
 */
function drawLetters(ctx: Context, layer: DrawLayer, letters: Letters, glyphs: Outlines, scale: number, pad: number): void {
  const path = lettersPath(letters, glyphs, scale, FLATNESS);
  const [dx, dy] = gridShift(layer, scale);
  const place = new DOMMatrix([scale, 0, 0, scale, pad + dx, pad + dy]);
  const box = paintedBox(layer);
  const width = strokeWidth(layer);
  if (layer.stroke && width > 0) {
    const { color, dash } = layer.stroke;
    layInk(ctx, { kind: "solid", color }, box, letters.size * scale, place, (on, style) => {
      on.lineWidth = width;
      on.lineJoin = "round";
      on.lineCap = "round";
      on.setLineDash(dash ?? []);
      on.strokeStyle = style ?? css(color);
      on.stroke(path);
    });
  }
  const { fill } = layer;
  if (inks(fill)) {
    layInk(ctx, fill, box, letters.size * scale, place, (on, style) => {
      if (style === null) return fillPath(on, fill, box, path);
      on.fillStyle = style;
      on.fill(path);
    });
  }
}

/**
 * Draws letters in a paint: at once, or, when they are so small and so light
 * that they would look thin (`thinness`), as the parts of the pixels that they
 * cover, made up for, and the paint through those. `draw` draws them in the
 * paint, or in the plain colour that it is given. `place` is where the layer's
 * box is on the canvas.
 */
function layInk(ctx: Context, paint: Paint<RGBA>, box: Box, texels: number, place: DOMMatrix, draw: (ctx: Context, style: string | null) => void): void {
  const share = thinness(paint, texels);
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
 * What a layer puts down on its canvas, before any shadow.
 *
 * `atOnce` says the drawing is a single canvas operation, which casts a single
 * shadow by itself. Anything drawn in several steps (a fill and its stroke,
 * the lines across a missing image) would cast a shadow at every step, the
 * later ones falling on the ink of the earlier, and has to be drawn apart first.
 */
interface Ink {
  draw(ctx: Context): void;
  atOnce: boolean;
}

function inkOf(layer: DrawLayer, scale: number, pad: number, images: (id: string) => ImageBitmap | null, glyphs: Outlines): Ink | null {
  switch (layer.kind) {
    case "shape": {
      const shape = layer.shape;
      return shape ? { draw: (ctx) => drawShape(ctx, layer, shape, scale, pad), atOnce: false } : null;
    }
    case "text": {
      const letters = layer.shape;
      return letters?.kind === "glyphs" ? { draw: (ctx) => drawLetters(ctx, layer, letters, glyphs, scale, pad), atOnce: false } : null;
    }
    case "image": {
      const source = layer.source;
      if (source === null) return null;
      const bitmap = images(source);
      // A bitmap that has been closed has no size and cannot be drawn.
      if (bitmap && bitmap.width > 0 && bitmap.height > 0) return { draw: (ctx) => drawImage(ctx, layer, bitmap, scale, pad), atOnce: true };
      return { draw: (ctx) => drawMissing(ctx, layer, source, scale, pad), atOnce: false };
    }
    default:
      return null;
  }
}

/**
 * Draws a layer's content at `scale` texels per layer pixel.
 *
 * The canvas is the size `rasterSize` gives: the layer's box starts `pad`
 * texels in from the left and the top, and `gridShift` more. Its pixels have premultiplied alpha, as
 * every 2D canvas does, which is what the compositor's textures hold.
 *
 * A shadow is cast by the whole of what is drawn, fill and stroke together,
 * and lies under both.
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
  const ctx = context(canvas);

  if (layer.kind === "backdrop") {
    drawBackdrop(ctx, layer, s, width, height);
    return { canvas, pad };
  }
  const ink = inkOf(layer, s, pad, images, glyphs);
  if (!ink) return { canvas, pad };

  const shadow = layer.shadow;
  if (!shadow || !(shadowReach(shadow) > 0)) {
    ink.draw(ctx);
    return { canvas, pad };
  }
  // Shadow lengths are in canvas pixels whatever the transform, so they are scaled by hand.
  ctx.shadowColor = css(shadow.color);
  ctx.shadowBlur = Math.max(0, shadow.blur) * s;
  ctx.shadowOffsetX = shadow.x * s;
  ctx.shadowOffsetY = shadow.y * s;
  if (ink.atOnce) {
    ink.draw(ctx);
  } else {
    // Drawn straight onto the canvas, the fill and the stroke would each cast a shadow, and the
    // stroke's would fall on the fill. So the ink is drawn apart, and laid down once with its shadow.
    const apart = new OffscreenCanvas(width, height);
    ink.draw(context(apart));
    ctx.drawImage(apart, 0, 0);
    // Its pixels have been copied: give its memory back at once rather than when it is collected.
    apart.width = 0;
    apart.height = 0;
  }
  return { canvas, pad };
}
