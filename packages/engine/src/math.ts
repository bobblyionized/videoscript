import { multiply, type Mat4 } from "@videoscript/lang";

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
  const cx = w / 2;
  const cy = hgt / 2;
  const u = h[0]! * cx + h[1]! * cy + h[2]!;
  const v = h[3]! * cx + h[4]! * cy + h[5]!;
  const depth = h[6]! * cx + h[7]! * cy + h[8]!;
  if (!(depth > MIN_DEPTH)) return 1;
  // Derivatives of X = u / depth and Y = v / depth along the layer's x axis, then its y axis.
  const d2 = depth * depth;
  const alongX = Math.hypot(h[0]! * depth - u * h[6]!, h[3]! * depth - v * h[6]!) / d2;
  const alongY = Math.hypot(h[1]! * depth - u * h[7]!, h[4]! * depth - v * h[7]!) / d2;
  const scale = Math.max(alongX, alongY);
  return Number.isFinite(scale) && scale > 0 ? scale : 1;
}
