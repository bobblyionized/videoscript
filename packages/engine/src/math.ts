import { multiply, type DrawLayer, type FrameRecipe, type Mat4 } from "@videoscript/lang";

/**
 * Plane geometry for the compositor.
 *
 * A layer is a flat rectangle in the world. Seen through the camera, the map
 * from a point on the layer to a point on the output is a homography: a 3x3
 * matrix applied to `(x, y, 1)` and followed by a divide. The renderer draws a
 * layer by covering its on-screen bounds and sending every output pixel back
 * through the inverse of that matrix to find the texel it shows.
 *
 * 3x3 matrices here are 9 numbers in row-major order. Layer pixels have their
 * origin at the top left of the layer's box; output pixels have their origin
 * at the top left of the frame, with Y running down.
 */

/**
 * How close to singular a homography may be before the layer counts as
 * invisible. The measure is the volume spanned by the matrix's three columns
 * once each is scaled to unit length, with the output in frame units, so it
 * does not change with the layer's size or scale. For a layer seen at a
 * grazing angle it is about that angle in radians: at 1e-9 a layer as wide as
 * a million pixels is still thinner on screen than a thousandth of a pixel.
 */
const SINGULAR = 1e-9;

/** The same measure for `invert3`, which cannot know the units of its input: only rounding noise is rejected. */
const SINGULAR_INVERSE = 1e-12;

/** A corner at or behind this depth (in pixels in front of the eye) is treated as behind the camera. */
const MIN_DEPTH = 1e-6;

/** Bounds are rounded outward to whole pixels; an edge this close to a pixel boundary counts as on it. */
const SNAP = 1e-6;

/**
 * The most taps a layer is sampled at for motion blur. The layer shader holds
 * an array of this many inverse homographies, so this is also the size of that
 * array; the cost of a blurred layer is set by the taps it is drawn with, not
 * by this.
 */
export const MAX_BLUR_TAPS = 32;

/**
 * Shutter open and shutter close count as one position when no element of the
 * two matrices differs by more than this. Then nothing moves that could be
 * seen, and the layer is drawn once.
 */
const STILL = 1e-4;

/**
 * How far a layer's size on screen may change while the shutter is open and
 * still be drawn blurred: the largest over the smallest, measured at the frame,
 * at open, at close and at every tap.
 *
 * Every tap shows the one texture the layer has, made for its size at the
 * frame, and the taps are few. Across a change of size this large neither
 * holds: the taps would be separate pictures of a texture stretched or shrunk
 * out of recognition, not a smear. This is what a camera zoom that the recipe
 * has clamped at one end of its range (a thousandfold from a zoom of 1), or a
 * layer that all but touches the eye, comes to. No eased move reaches it: a
 * track that leaves zero as steeply as the eighth power of time changes by
 * less than this across the shutter of its second frame.
 *
 * The measure is for a layer that is wholly in front of the camera. One that
 * reaches through the camera's plane (a floor the camera travels over) has no
 * one size on screen, and is not held to it.
 */
const MAX_SIZE_SPAN = 64;

const det3 = (m: number[]): number =>
  m[0]! * (m[4]! * m[8]! - m[5]! * m[7]!) - m[1]! * (m[3]! * m[8]! - m[5]! * m[6]!) + m[2]! * (m[3]! * m[7]! - m[4]! * m[6]!);

/**
 * The determinant divided by the lengths of the three columns: 1 for an
 * orthogonal matrix, 0 for a singular one, whatever the scale of each column.
 * NaN when a column is zero or a number is not finite.
 */
function conditioning(m: number[]): number {
  const c0 = Math.hypot(m[0]!, m[3]!, m[6]!);
  const c1 = Math.hypot(m[1]!, m[4]!, m[7]!);
  const c2 = Math.hypot(m[2]!, m[5]!, m[8]!);
  // Each column is normalized before the determinant is taken, so very small
  // and very large scales neither underflow nor overflow on the way.
  return Math.abs(det3([
    m[0]! / c0, m[1]! / c1, m[2]! / c2,
    m[3]! / c0, m[4]! / c1, m[5]! / c2,
    m[6]! / c0, m[7]! / c1, m[8]! / c2,
  ]));
}

/**
 * The homography of a layer: layer pixel `(x, y, 1)` to output pixel
 * `(X·w, Y·w, w)`, where `w` is the depth in front of the camera.
 *
 * `viewProj` is the camera matrix of the recipe and `model` the layer's world
 * matrix; `frameW` x `frameH` is the size of the output in pixels.
 *
 * Returns `null` when the layer cannot be seen as an area: scaled to zero on
 * an axis, edge-on to the camera, lying in the plane of the eye, or described
 * by numbers that are not finite. Such a layer draws nothing.
 */
export function layerHomography(viewProj: Mat4, model: Mat4, frameW: number, frameH: number): number[] | null {
  // Clip-space position of a layer point: only the x, y and w rows matter, and
  // the layer's own z is always 0, so the third column drops out.
  const m = multiply(viewProj, model);
  const xx = m[0]!, xy = m[4]!, x1 = m[12]!;
  const yx = m[1]!, yy = m[5]!, y1 = m[13]!;
  const wx = m[3]!, wy = m[7]!, w1 = m[15]!;

  // Normalized device coordinates run -1..1 with Y up; frame units run 0..1 with Y down:
  //   U = (clipX / w + 1) / 2,  V = (1 - clipY / w) / 2.
  const unit = [
    (xx + wx) / 2, (xy + wy) / 2, (x1 + w1) / 2,
    (wx - yx) / 2, (wy - yy) / 2, (w1 - y1) / 2,
    wx, wy, w1,
  ];
  if (!(conditioning(unit) > SINGULAR)) return null;

  const h = [
    unit[0]! * frameW, unit[1]! * frameW, unit[2]! * frameW,
    unit[3]! * frameH, unit[4]! * frameH, unit[5]! * frameH,
    wx, wy, w1,
  ];
  // A frame of zero size (or a size that is not a number) leaves nothing to map onto.
  if (!(frameW > 0) || !(frameH > 0) || !h.every(Number.isFinite)) return null;
  return h;
}

/**
 * The homography of a layer whose content is moved by (`dx`, `dy`) layer
 * pixels within its own plane: `h` applied after that shift.
 *
 * A text is placed this way. Its box is not known when the recipe is made, so
 * its world matrix carries no anchor; once the box is measured the anchor
 * becomes a shift of (-ax x width, -ay x height).
 */
export function shiftHomography(h: number[], dx: number, dy: number): number[] {
  return [
    h[0]!, h[1]!, h[0]! * dx + h[1]! * dy + h[2]!,
    h[3]!, h[4]!, h[3]! * dx + h[4]! * dy + h[5]!,
    h[6]!, h[7]!, h[6]! * dx + h[7]! * dy + h[8]!,
  ];
}

/**
 * Inverse of a 3x3 matrix, or `null` when it has none (singular, or singular
 * but for rounding noise, or not finite).
 *
 * This is the true inverse, not the adjugate, so applied to an output pixel
 * `(X, Y, 1)` of a homography from `layerHomography` it gives `(x, y, 1) / w`:
 * the third component is positive exactly where the layer is in front of the
 * camera.
 */
export function invert3(m: number[]): number[] | null {
  if (!(conditioning(m) > SINGULAR_INVERSE)) return null;
  const a = m[0]!, b = m[1]!, c = m[2]!;
  const d = m[3]!, e = m[4]!, f = m[5]!;
  const g = m[6]!, h = m[7]!, i = m[8]!;
  const det = det3(m);
  const inv = [
    (e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det,
    (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det,
    (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det,
  ];
  return inv.every(Number.isFinite) ? inv : null;
}

/**
 * The part of the output a layer can touch.
 *
 * `h` is the layer's homography, `w` x `hgt` its box in layer pixels, and
 * `pad` a margin in layer pixels added on every side (a texture is larger than
 * the box by its transparent margin, where shadows and strokes spill).
 *
 * Returns whole-pixel bounds clipped to the frame, `x0`/`y0` inclusive and
 * `x1`/`y1` exclusive; `"full"` when the layer crosses the plane of the camera
 * (some corner is behind it), where the visible part has no simple bounds and
 * the whole frame must be covered; or `null` when there is nothing to draw:
 * an empty box, a layer wholly behind the camera or wholly off the frame.
 */
export function quadBounds(
  h: number[], w: number, hgt: number, frameW: number, frameH: number, pad: number,
): { x0: number; y0: number; x1: number; y1: number } | "full" | null {
  const left = -pad;
  const top = -pad;
  const right = w + pad;
  const bottom = hgt + pad;
  if (!(right > left) || !(bottom > top)) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let behind = 0;
  for (const [x, y] of [[left, top], [right, top], [right, bottom], [left, bottom]] as const) {
    const depth = h[6]! * x + h[7]! * y + h[8]!;
    if (Number.isNaN(depth)) return null;
    if (depth <= MIN_DEPTH) {
      behind++;
      continue;
    }
    const px = (h[0]! * x + h[1]! * y + h[2]!) / depth;
    const py = (h[3]! * x + h[4]! * y + h[5]!) / depth;
    if (Number.isNaN(px) || Number.isNaN(py)) return null;
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minY = Math.min(minY, py);
    maxY = Math.max(maxY, py);
  }
  if (behind === 4) return null;
  if (!(frameW > 0) || !(frameH > 0)) return null;
  if (behind > 0) return "full";

  const x0 = Math.max(0, Math.floor(minX + SNAP));
  const y0 = Math.max(0, Math.floor(minY + SNAP));
  const x1 = Math.min(frameW, Math.ceil(maxX - SNAP));
  const y1 = Math.min(frameH, Math.ceil(maxY - SNAP));
  if (!(x1 > x0) || !(y1 > y0)) return null;
  return { x0, y0, x1, y1 };
}

/**
 * Output pixels per layer pixel at the centre of the layer's box, along
 * whichever of the layer's two axes is stretched more. The rasterizer uses it
 * to pick the resolution a layer's texture needs.
 *
 * Where the figure has no meaning (the centre is at or behind the camera, or
 * the numbers are not finite) the answer is 1, the layer's own resolution:
 * always a finite, positive number.
 */
export function onScreenScale(h: number[], w: number, hgt: number): number {
  return scaleAt(h, w / 2, hgt / 2) ?? 1;
}

/**
 * Output pixels per layer pixel at the layer point (`x`, `y`), along the more
 * stretched of the layer's two axes; `null` where the figure has no meaning.
 */
function scaleAt(h: number[], x: number, y: number): number | null {
  const u = h[0]! * x + h[1]! * y + h[2]!;
  const v = h[3]! * x + h[4]! * y + h[5]!;
  const depth = h[6]! * x + h[7]! * y + h[8]!;
  if (!(depth > MIN_DEPTH)) return null;
  // Derivatives of X = u / depth and Y = v / depth along the layer's x axis, then its y axis.
  const d2 = depth * depth;
  const alongX = Math.hypot(h[0]! * depth - u * h[6]!, h[3]! * depth - v * h[6]!) / d2;
  const alongY = Math.hypot(h[1]! * depth - u * h[7]!, h[4]! * depth - v * h[7]!) / d2;
  const scale = Math.max(alongX, alongY);
  return Number.isFinite(scale) && scale > 0 ? scale : null;
}

/** Whether no element of two 4x4 matrices differs by more than `STILL`. Matrices that are not made of numbers are never still. */
function still(a: Mat4, b: Mat4): boolean {
  for (let i = 0; i < 16; i++) {
    if (!(Math.abs(a[i]! - b[i]!) <= STILL)) return false;
  }
  return true;
}

/** Two 4x4 matrices blended element by element: `a` at 0, `b` at 1. */
function blend(a: Mat4, b: Mat4, t: number): Mat4 {
  const out = new Array<number>(16);
  for (let i = 0; i < 16; i++) out[i] = a[i]! + (b[i]! - a[i]!) * t;
  return out;
}

/** How many corners of a `w` x `hgt` box lie at or behind the plane of the camera: 0 to 4. A box of no size is its one point, four times. */
function cornersBehind(h: number[], w: number, hgt: number): number {
  let behind = 0;
  for (const [x, y] of [[0, 0], [w, 0], [w, hgt], [0, hgt]] as const) {
    if (h[6]! * x + h[7]! * y + h[8]! <= MIN_DEPTH) behind++;
  }
  return behind;
}

/** A tap count as the renderer uses it: a whole number from 1 to `MAX_BLUR_TAPS`. What is not a count at all is 1. */
function tapCount(taps: number): number {
  const whole = Math.floor(taps);
  return whole >= 1 ? Math.min(whole, MAX_BLUR_TAPS) : 1;
}

/**
 * The homographies a layer is drawn with: one for each time it is sampled
 * while the shutter is open. The renderer draws the layer once through each
 * and averages what it finds, which is the layer's motion blur.
 *
 * Each maps a layer pixel to an output pixel and is one `layerHomography`
 * accepts: none is singular. `output` is the size of the output in pixels,
 * the recipe's own size when left out.
 *
 * - With `taps` 1, or when neither the layer nor the camera moves during the
 *   shutter (their `open` and `close` are equal to within 1e-4, element by
 *   element), there is one: the layer at the frame, by its `model` and the
 *   camera's `viewProj`. A still layer costs one sample however many are
 *   asked for.
 * - Otherwise there are `taps` of them, clamped to `MAX_BLUR_TAPS`. Tap `i` of
 *   `N` is taken at `(i + 0.5) / N` of the way from shutter open to shutter
 *   close: the layer's matrix is `open` and `close` blended element by element
 *   at that point, and the camera's is blended the same way. The taps weigh the
 *   same and straddle the frame time evenly.
 * - A backdrop skips the camera and is never blurred: its one homography lays
 *   the frame on the output.
 *
 * Returns `null` when the layer must draw nothing. One tap, or a still layer:
 * when the layer at the frame cannot be seen as an area (`layerHomography`).
 * Several: when that is so at the frame, at shutter open, at shutter close or
 * at any tap; when the layer's box (its position, for a text, whose box is not
 * known here) is wholly behind the camera at any of those times, so that it
 * passes the camera during the shutter; when the layer is in front of the
 * camera throughout and its size on screen changes more than
 * `MAX_SIZE_SPAN`-fold between those times; or when a shutter matrix is
 * missing or not made of finite numbers. A blur that runs through a
 * degenerate position has no honest picture, and half of one is worse than
 * none. A layer that reaches through the camera's plane at every time, or
 * comes to reach through it, is drawn: each tap is cut at the plane.
 *
 * A text's matrices carry no anchor: shift every homography returned here by
 * the same anchor offset (`shiftHomography`) once the text is measured.
 */
export function tapHomographies(
  recipe: FrameRecipe, layer: DrawLayer, taps: number, output?: { width: number; height: number },
): number[][] | null {
  const width = output ? output.width : recipe.width;
  const height = output ? output.height : recipe.height;
  if (layer.kind === "backdrop") {
    const sx = width / recipe.width;
    const sy = height / recipe.height;
    return sx > 0 && sy > 0 && Number.isFinite(sx) && Number.isFinite(sy) ? [[sx, 0, 0, 0, sy, 0, 0, 0, 1]] : null;
  }

  const camera = recipe.camera;
  const atFrame = layerHomography(camera.viewProj, layer.model, width, height);
  if (!atFrame) return null;
  const count = tapCount(taps);
  if (count === 1) return [atFrame];
  // A recipe without its shutter matrices does not say where the layer is while the shutter is open.
  if (layer.open == null || layer.close == null || camera.open == null || camera.close == null) return null;
  if (still(layer.open, layer.close) && still(camera.open, camera.close)) return [atFrame];

  // The layer's size on screen is followed at the centre of its box, for as long as the whole box is in front of the camera.
  const cx = layer.width / 2;
  const cy = layer.height / 2;
  let smallest = Infinity;
  let largest = 0;
  let throughPlane = false;
  /** Takes note of the layer at one time of the shutter; false when it cannot be drawn there. */
  const seen = (h: number[] | null): h is number[] => {
    if (!h) return false;
    const behind = cornersBehind(h, layer.width, layer.height);
    if (behind === 4) return false;
    if (behind > 0) throughPlane = true;
    const scale = scaleAt(h, cx, cy);
    if (scale !== null) {
      smallest = Math.min(smallest, scale);
      largest = Math.max(largest, scale);
    }
    return true;
  };
  if (!seen(atFrame)) return null;
  if (!seen(layerHomography(camera.open, layer.open, width, height))) return null;
  if (!seen(layerHomography(camera.close, layer.close, width, height))) return null;

  const homographies: number[][] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const h = layerHomography(blend(camera.open, camera.close, t), blend(layer.open, layer.close, t), width, height);
    if (!seen(h)) return null;
    homographies.push(h);
  }
  if (!throughPlane && largest > smallest * MAX_SIZE_SPAN) return null;
  return homographies;
}

/**
 * The part of the output a layer can touch when it is drawn through several
 * homographies (the taps of its motion blur): the union of what `quadBounds`
 * gives for each. A tap that touches nothing of the frame adds nothing;
 * `"full"` when any tap crosses the plane of the camera; `null` when no tap
 * touches the frame, and then there is nothing to draw.
 */
export function tapBounds(
  homographies: number[][], w: number, hgt: number, frameW: number, frameH: number, pad: number,
): { x0: number; y0: number; x1: number; y1: number } | "full" | null {
  let union: { x0: number; y0: number; x1: number; y1: number } | null = null;
  for (const h of homographies) {
    const bounds = quadBounds(h, w, hgt, frameW, frameH, pad);
    if (bounds === "full") return "full";
    if (!bounds) continue;
    union = union
      ? { x0: Math.min(union.x0, bounds.x0), y0: Math.min(union.y0, bounds.y0), x1: Math.max(union.x1, bounds.x1), y1: Math.max(union.y1, bounds.y1) }
      : bounds;
  }
  return union;
}
