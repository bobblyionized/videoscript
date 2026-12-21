import {
  canonicalJson, shapeOutline, trimPolylines,
  type DrawLayer, type GradientStop, type Paint, type Polyline, type RGBA, type Shadow, type ShapeSpec,
} from "@videoscript/lang";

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
  return canonicalJson({
    kind: layer.kind, shape: layer.shape, fill: layer.fill, stroke: layer.stroke, shadow: layer.shadow, trim: layer.trim,
    text: layer.text, source: layer.source, width: layer.width, height: layer.height,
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
function inks(paint: Paint | null): paint is Paint {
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
 * with no area to fill, a trim that leaves nothing.
 *
 * A box may be empty one way and still be drawn: a stroked horizontal line is
 * all stroke, in a box with no height.
 *
 * Text and images have no box here yet: they are drawn by "text.ts" and the
 * asset pool, which are still to come, and until then they are skipped.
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
function shadowReach(shadow: Shadow | null): number {
  if (!shadow || !(shadow.color[3] > 0) || !Number.isFinite(shadow.blur) || !Number.isFinite(shadow.x) || !Number.isFinite(shadow.y)) return 0;
  return Math.max(Math.abs(shadow.x), Math.abs(shadow.y)) + SHADOW_REACH * Math.max(0, shadow.blur);
}

/**
 * How far past its box a layer's drawing can reach, in layer pixels: half the
 * stroke (four times that where a sharp corner may be mitred), and beyond it
 * the shadow's offset and the reach of its blur. The margin of the texture is
 * this, at the texture's scale.
 *
 * A stroke or a shadow that cannot be seen, or is not made of numbers, takes
 * no room. A backdrop is the frame and never spills.
 */
export function spill(layer: DrawLayer): number {
  if (layer.kind === "backdrop") return 0;
  const stroke = (strokeWidth(layer) / 2) * (hasSharpCorners(layer.shape) ? MITER_LIMIT : 1);
  return stroke + shadowReach(layer.shadow);
}

/** A length in texels as a whole number of them, at least one. */
function texels(length: number): number {
  return length > 0 && Number.isFinite(length) ? Math.max(1, Math.ceil(length - SNAP)) : 1;
}

/**
 * The size of a layer's texture at a scale, and its pad: the box times the
 * scale, rounded up to whole texels (the last one is then covered in part),
 * plus on every side the spill at that scale and one clear texel.
 *
 * A backdrop has no pad: it is the frame, and it is filled to the last texel.
 * A texture is never empty, whatever the numbers.
 */
export function rasterSize(layer: DrawLayer, scale: number): { width: number; height: number; pad: number } {
  const s = positive(scale) || 1;
  const reach = spill(layer) * s;
  const pad = layer.kind === "backdrop" ? 0 : (Number.isFinite(reach) ? Math.ceil(reach - SNAP) : 0) + EDGE;
  return { width: texels(layer.width * s) + 2 * pad, height: texels(layer.height * s) + 2 * pad, pad };
}

/**
 * The scale to rasterize a layer at when it is shown at `onScreen` output
 * pixels per layer pixel: `scaleStep` for the box and its spill together, then
 * down a step for as long as rounding and the clear texels still leave a side
 * over the limit. `rasterSize` at this scale always fits.
 */
export function rasterScale(layer: DrawLayer, onScreen: number): number {
  const reach = 2 * spill(layer);
  let n = stepExponent(onScreen, layer.width + reach, layer.height + reach);
  // Bounded below so that a scale never underflows to zero, which would stop it shrinking.
  for (; n > -2000; n--) {
    const size = rasterSize(layer, stepScale(n));
    if (size.width <= MAX_TEXTURE_SIDE && size.height <= MAX_TEXTURE_SIDE) break;
  }
  return stepScale(n);
}

type Context = OffscreenCanvasRenderingContext2D;

function context(canvas: OffscreenCanvas): Context {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(`could not get a 2D context for a ${canvas.width}x${canvas.height} canvas`);
  return ctx;
}

/**
 * A colour as CSS. Channels are rounded to bytes here, not by the canvas, so
 * that a colour which is a whole byte value arrives as exactly that value.
 */
function css(color: RGBA): string {
  const byte = (v: number): number => Math.round(unit(v) * 255);
  return `rgba(${byte(color[0])}, ${byte(color[1])}, ${byte(color[2])}, ${unit(color[3])})`;
}

function addStops(gradient: CanvasGradient, stops: GradientStop[]): void {
  for (const stop of stops) {
    // A stop outside 0..1 would throw; one that is not a number has no place at all.
    if (!Number.isNaN(stop.at)) gradient.addColorStop(unit(stop.at), css(stop.color));
  }
}

/**
 * Fills the current path with a paint laid over a `w` x `h` box at the origin.
 *
 * A linear paint runs through the centre of the box at its angle (0 degrees
 * left to right, 90 top to bottom) and is just long enough for the first and
 * last colours to reach the box's corners, as in CSS. A radial paint runs from
 * the centre to the edge of the ellipse that fits the box, and holds its last
 * colour beyond.
 */
function fillPath(ctx: Context, paint: Paint, w: number, h: number): void {
  if (!inks(paint)) return;
  if (paint.kind === "solid") {
    ctx.fillStyle = css(paint.color);
    ctx.fill();
    return;
  }
  if (paint.kind === "linear") {
    const angle = (Number.isFinite(paint.angle) ? paint.angle : 0) * RAD;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    const gradient = ctx.createLinearGradient(w / 2 - dx * half, h / 2 - dy * half, w / 2 + dx * half, h / 2 + dy * half);
    addStops(gradient, paint.stops);
    ctx.fillStyle = gradient;
    ctx.fill();
    return;
  }
  // A canvas gradient is circular. Drawn in a space where the box is the unit circle's square it
  // becomes the ellipse; the path was laid down before the change of space and stays where it is.
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(w / 2, h / 2);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  addStops(gradient, paint.stops);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.restore();
}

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

  if (layer.fill && layer.width > 0 && layer.height > 0) fillPath(ctx, layer.fill, layer.width, layer.height);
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

/** Fills a backdrop's whole canvas with its paint, which is laid over the frame. */
function drawBackdrop(ctx: Context, layer: DrawLayer, scale: number, width: number, height: number): void {
  if (!layer.fill) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.beginPath();
  // The canvas, not the frame: at a scale where the frame ends part way through the last texel,
  // that texel is filled too, so the backdrop does not fade at the edge of the output.
  ctx.rect(0, 0, width / scale, height / scale);
  fillPath(ctx, layer.fill, layer.width, layer.height);
}

/**
 * Draws a layer's content at `scale` texels per layer pixel.
 *
 * The canvas is the size `rasterSize` gives: the layer's box starts `pad`
 * texels in from the left and the top. Its pixels have premultiplied alpha, as
 * every 2D canvas does, which is what the compositor's textures hold.
 *
 * A shadow is cast by the whole of what is drawn, fill and stroke together,
 * and lies under both.
 *
 * `images` finds a decoded image by its source ID, or `null` when it is
 * missing. Images and text are not drawn yet: such a layer comes back clear.
 */
export function rasterizeLayer(layer: DrawLayer, scale: number, images: (id: string) => ImageBitmap | null): { canvas: OffscreenCanvas; pad: number } {
  const s = positive(scale) || 1;
  const { width, height, pad } = rasterSize(layer, s);
  const canvas = new OffscreenCanvas(width, height);
  const ctx = context(canvas);

  if (layer.kind === "backdrop") {
    drawBackdrop(ctx, layer, s, width, height);
  } else if (layer.kind === "shape" && layer.shape) {
    const shadow = layer.shadow;
    if (shadow && shadowReach(shadow) > 0) {
      // Drawn straight onto the canvas, the fill and the stroke would each cast a shadow, and the
      // stroke's would fall on the fill. So the shape is drawn apart, and laid down once with its shadow.
      const ink = new OffscreenCanvas(width, height);
      drawShape(context(ink), layer, layer.shape, s, pad);
      // Shadow lengths are in canvas pixels whatever the transform, so they are scaled by hand.
      ctx.shadowColor = css(shadow.color);
      ctx.shadowBlur = Math.max(0, shadow.blur) * s;
      ctx.shadowOffsetX = shadow.x * s;
      ctx.shadowOffsetY = shadow.y * s;
      ctx.drawImage(ink, 0, 0);
      // Its pixels have been copied: give its memory back at once rather than when it is collected.
      ink.width = 0;
      ink.height = 0;
    } else {
      drawShape(ctx, layer, layer.shape, s, pad);
    }
  }
  // "text" and "image" are drawn here once text.ts and the asset pool exist; `images` is for them.
  void images;
  return { canvas, pad };
}
