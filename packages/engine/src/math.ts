import { MAX_BLUR, multiply, type Defocus, type DrawLayer, type Mat4, type Picture } from "@videoscript/lang";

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
 * by this. (Three uniform vectors each: every GPU that has WebGL2 has room for
 * these and the shader's others.)
 */
export const MAX_BLUR_TAPS = 64;

/**
 * How far apart two taps lie at the most, in output pixels, while there may be
 * more of them. The edge of a layer is about as wide, so when the layer moves
 * its edge is an even slope, and not as many copies of itself as there are taps.
 */
const TAP_GAP = 1.25;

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

/** `Math.hypot`, which takes several times as long. Only what would be too large or too small when it is squared is left to that. */
function lengthOf(x: number, y: number, z: number): number {
  const sum = x * x + y * y + z * z;
  return sum > 1e-200 && sum < 1e200 ? Math.sqrt(sum) : Math.hypot(x, y, z);
}

/**
 * The determinant divided by the lengths of the three columns: 1 for an
 * orthogonal matrix, 0 for a singular one, whatever the scale of each column.
 * NaN when a column is zero or a number is not finite.
 */
function conditioning(m: number[]): number {
  const c0 = lengthOf(m[0]!, m[3]!, m[6]!);
  const c1 = lengthOf(m[1]!, m[4]!, m[7]!);
  const c2 = lengthOf(m[2]!, m[5]!, m[8]!);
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
 * The line that cuts a layer where it comes nearer to the camera than can be
 * seen: what is seen of it has `x * px + y * py <= d`, in its own pixels. Null
 * for a layer whose box is nowhere so near, and "nothing" for one that is
 * everywhere nearer.
 *
 * How near that is the camera's matrix says, as it would to the graphics card
 * if it cut layers itself: a point is before the near plane where its z in
 * clip space is less than -w, and both change evenly over a plane.
 */
export function nearEdge(viewProj: Mat4, model: Mat4, w: number, hgt: number): { x: number; y: number; d: number } | "nothing" | null {
  const m = multiply(viewProj, model);
  const [x, y, d] = [m[2]! + m[3]!, m[6]! + m[7]!, m[14]! + m[15]!];
  const corners = [d, x * w + d, y * hgt + d, x * w + y * hgt + d];
  if (corners.every((past) => past >= 0)) return null;
  if (corners.every((past) => past < 0)) return "nothing";
  const steep = Math.hypot(x, y);
  return { x: -x / steep, y: -y / steep, d: d / steep };
}

/**
 * The homography of a layer whose content is moved by (`dx`, `dy`) layer
 * pixels within its own plane: `h` applied after that shift.
 *
 * What is drawn into a texture of its own is placed this way: a group that is
 * a picture, or a layer with a glow, begins farther out than the layer's box.
 */
export function shiftHomography(h: number[], dx: number, dy: number): number[] {
  return [
    h[0]!, h[1]!, h[0]! * dx + h[1]! * dy + h[2]!,
    h[3]!, h[4]!, h[3]! * dx + h[4]! * dy + h[5]!,
    h[6]!, h[7]!, h[6]! * dx + h[7]! * dy + h[8]!,
  ];
}

/** The homography onto a part of the output, whose corner lies at (`x`, `y`): `h`, and then counted from there. */
export function aimHomography(h: number[], x: number, y: number): number[] {
  return [
    h[0]! - x * h[6]!, h[1]! - x * h[7]!, h[2]! - x * h[8]!,
    h[3]! - y * h[6]!, h[4]! - y * h[7]!, h[5]! - y * h[8]!,
    h[6]!, h[7]!, h[8]!,
  ];
}

/** How far something reaches past a rectangle to each side. */
export type Reach = readonly [left: number, top: number, right: number, bottom: number];

/** A rectangle, from its least corner to its greatest. */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The least rectangle around what a layer's rectangle covers of the output. One that reaches to the camera has no end: it is everywhere. */
export function reachedBy(h: number[], { x0, y0, x1, y1 }: Rect): Rect {
  const reached: Rect = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const) {
    const depth = h[6]! * x + h[7]! * y + h[8]!;
    if (!(depth > MIN_DEPTH)) return { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };
    const [px, py] = [(h[0]! * x + h[1]! * y + h[2]!) / depth, (h[3]! * x + h[4]! * y + h[5]!) / depth];
    reached.x0 = Math.min(reached.x0, px);
    reached.y0 = Math.min(reached.y0, py);
    reached.x1 = Math.max(reached.x1, px);
    reached.y1 = Math.max(reached.y1, py);
  }
  return reached;
}

/** Nothing is spread farther than this by the camera's focus, in the pixels of the picture it is in. */
export const MOST_SPREAD = MAX_BLUR;
/** This near to the camera a distance says nothing any more. */
const TOO_NEAR = 1e-3;

/** The most that a part of a layer's plane is spread by, in pixels of what the camera sees. `h` puts it before the camera. */
export function spreadOf({ strength, focus }: Defocus, h: number[], { x0, y0, x1, y1 }: Rect): number {
  // One over the distance is nowhere on a plane more or less than at the corners, unless it reaches to the camera.
  const spreads = ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const).map(([x, y]) => strength * Math.abs(1 - focus / Math.max(TOO_NEAR, h[6]! * x + h[7]! * y + h[8]!)));
  return Math.min(MOST_SPREAD, Math.max(...spreads));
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
 * the box by its transparent margin, where strokes spill).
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
 * Output pixels per layer pixel where the layer is shown largest: the scale
 * its texture has to be made for, so that no part of it is stretched.
 *
 * With `frame`, the size of the output in pixels, that is the largest scale
 * over the part of the box that shows (`shownPart`): a card turned away from
 * the camera is larger at its near edge than in its middle, and a floor much
 * larger. When no part of the box shows, it is the same for what lies `around`
 * the box to each side: the shadow of a card can be in the picture when the
 * card is not. Failing that, and without a `frame`, the scale is taken at the
 * centre of the box.
 *
 * Where the figure has no meaning (the point is at or behind the camera, or
 * the numbers are not finite) the answer is 1, the layer's own resolution:
 * always a finite, positive number.
 */
export function onScreenScale(h: number[], w: number, hgt: number, frame?: { width: number; height: number }, around: Reach = [0, 0, 0, 0]): number {
  // The scale is the same everywhere on a layer that is seen square on, whatever its place and its turn.
  if (frame && !squareOn(h)) {
    const [left, top, right, bottom] = around;
    const largest = largestShown(h, w, hgt, frame) || largestShown(shiftHomography(h, -left, -top), left + w + right, top + hgt + bottom, frame);
    if (largest > 0) return largest;
  }
  return scaleAt(h, w / 2, hgt / 2) ?? 1;
}

/** The largest scale over the part of a box that shows; 0 when none does. */
const largestShown = (h: number[], w: number, hgt: number, frame: { width: number; height: number }): number =>
  shownPart(h, w, hgt, 0, frame.width, frame.height).reduce((largest, [x, y]) => Math.max(largest, scaleAt(h, x, y) ?? 0), 0);

/** Whether a layer's plane is parallel to the picture's, so that no part of it is nearer than another. */
const squareOn = (h: number[]): boolean => h[6] === 0 && h[7] === 0;

/** How the output moves for a step along each of a layer's axes, at a layer point: a 2x2 matrix, row by row. `null` at or behind the camera. */
function slopeAt(h: number[], x: number, y: number): [number, number, number, number] | null {
  const u = h[0]! * x + h[1]! * y + h[2]!;
  const v = h[3]! * x + h[4]! * y + h[5]!;
  const depth = h[6]! * x + h[7]! * y + h[8]!;
  if (!(depth > MIN_DEPTH)) return null;
  // Derivatives of X = u / depth and Y = v / depth along the layer's x axis and its y axis.
  const d2 = depth * depth;
  return [
    (h[0]! * depth - u * h[6]!) / d2, (h[1]! * depth - u * h[7]!) / d2,
    (h[3]! * depth - v * h[6]!) / d2, (h[4]! * depth - v * h[7]!) / d2,
  ];
}

/**
 * How the layer is stretched on the screen at the layer point (`x`, `y`), in
 * output pixels per layer pixel: along the direction in which it is stretched
 * most, and along the one in which it is stretched least. The two are equal
 * for a layer that is only moved, turned and scaled; a tilt makes the second
 * smaller. `null` where the figure has no meaning.
 */
export function stretchAt(h: number[], x: number, y: number): { most: number; least: number } | null {
  const slope = slopeAt(h, x, y);
  if (!slope) return null;
  const [xx, xy, yx, yy] = slope;
  // The singular values of the 2x2 matrix, from their sum and their difference.
  const sum = Math.hypot(xx + yy, yx - xy);
  const difference = Math.hypot(xx - yy, yx + xy);
  const most = (sum + difference) / 2;
  const least = Math.abs(sum - difference) / 2;
  return Number.isFinite(most) && most > 0 ? { most, least } : null;
}

/**
 * How large the layer is on the screen at the layer point (`x`, `y`), in
 * output pixels per layer pixel: the larger of the stretch along the line on
 * which the layer keeps its distance to the camera, and of the stretch square
 * to that line, straight towards the camera or away from it. For a layer seen
 * square on it is the larger of the stretches along its own axes. `null` where
 * the figure has no meaning.
 *
 * Towards the corners of a tilted layer the perspective stretches it a little
 * more still on the diagonal (`stretchAt` has that figure): by less than a
 * step of the texture's resolution, which is not worth twice the texels.
 */
function scaleAt(h: number[], x: number, y: number): number | null {
  const slope = slopeAt(h, x, y);
  if (!slope) return null;
  const [xx, xy, yx, yy] = slope;
  const steepness = Math.hypot(h[6]!, h[7]!);
  // The direction on the layer in which it comes nearer fastest.
  const nx = steepness > 0 ? h[6]! / steepness : 1;
  const ny = steepness > 0 ? h[7]! / steepness : 0;
  const scale = Math.max(Math.hypot(xx * nx + xy * ny, yx * nx + yy * ny), Math.hypot(xy * nx - xx * ny, yy * nx - yx * ny));
  return Number.isFinite(scale) && scale > 0 ? scale : null;
}

/**
 * The part of a layer's box that shows: the corners of the box, `pad` layer
 * pixels larger on every side, cut off at the plane of the camera and at the
 * edges of the frame. In layer pixels, in order round the outline; empty when
 * nothing of the box shows.
 *
 * Depth changes evenly over a plane, so the nearest and the farthest point of
 * the part that shows are among these corners.
 */
export function shownPart(h: number[], w: number, hgt: number, pad: number, frameW: number, frameH: number): [number, number][] {
  // Each edge is a straight line on the layer too: a x + b y + c >= 0 on the side that shows.
  const edges: [number, number, number][] = [
    [h[6]!, h[7]!, h[8]! - 2 * MIN_DEPTH],
    [h[0]!, h[1]!, h[2]!],
    [frameW * h[6]! - h[0]!, frameW * h[7]! - h[1]!, frameW * h[8]! - h[2]!],
    [h[3]!, h[4]!, h[5]!],
    [frameH * h[6]! - h[3]!, frameH * h[7]! - h[4]!, frameH * h[8]! - h[5]!],
  ];
  const near = 0 - pad;
  let part: [number, number][] = [[near, near], [w + pad, near], [w + pad, hgt + pad], [near, hgt + pad]];
  // Most layers show whole, and a text can have hundreds: nothing is cut off those.
  if (edges.every(([a, b, c]) => part.every(([x, y]) => a * x + b * y + c >= 0 && Number.isFinite(x) && Number.isFinite(y)))) return part;
  for (const [a, b, c] of edges) {
    const kept: [number, number][] = [];
    part.forEach((p, i) => {
      const q = part[(i + 1) % part.length]!;
      const atP = a * p[0] + b * p[1] + c;
      const atQ = a * q[0] + b * q[1] + c;
      if (atP >= 0) kept.push(p);
      if ((atP > 0 && atQ < 0) || (atP < 0 && atQ > 0)) {
        const t = atP / (atP - atQ);
        kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    });
    part = kept;
    if (part.length === 0) return part;
  }
  return part.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)) ? part : [];
}

/** Whether no element of two 4x4 matrices differs by more than `STILL`. Matrices that are not made of numbers are never still. */
export function isStill(a: Mat4, b: Mat4): boolean {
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
 * How many taps it takes for the taps of a layer to lie `TAP_GAP` apart: that
 * comes from the way that the farthest point of it goes from where it is when
 * the shutter opens, over where it is at the frame, to where it is when the
 * shutter closes. Two at least, and no more than `most`.
 *
 * `holds` is the part of the layer's plane that has anything on it. Of that,
 * only what is in the `drawn` part of the output at one of those three times
 * counts.
 */
function tapsFor(times: readonly [open: number[], atFrame: number[], close: number[]], holds: Rect | null, drawn: Rect, most: number): number {
  if (holds === null) return tapsOver(0, most);
  let farthest = 0;
  for (const h of times) {
    const there = shiftHomography(aimHomography(h, drawn.x0, drawn.y0), holds.x0, holds.y0);
    for (const [x, y] of shownPart(there, holds.x1 - holds.x0, holds.y1 - holds.y0, 0, drawn.x1 - drawn.x0, drawn.y1 - drawn.y0)) {
      const [a, b, c] = times.map((m) => placeOf(m, x + holds.x0, y + holds.y0));
      // It passes the camera, and is nowhere then.
      if (!a || !b || !c) return most;
      farthest = Math.max(farthest, Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]));
    }
  }
  return tapsOver(farthest, most);
}

/**
 * How many taps lie along a way of so many output pixels: two at least, and no
 * more than `most`. An even number, so that none of them is halfway: there a
 * card that turns over has no width, and nothing of it would be drawn.
 */
export function tapsOver(distance: number, most: number): number {
  const wanted = 2 * Math.ceil(distance / TAP_GAP / 2 - 1e-6);
  return wanted <= most ? Math.max(Math.min(2, most), wanted) : most;
}

/** The output pixel that a point of a layer lands on; `null` when it is not in front of the camera. */
function placeOf(h: number[], x: number, y: number): [number, number] | null {
  const w = h[6]! * x + h[7]! * y + h[8]!;
  return w > MIN_DEPTH ? [(h[0]! * x + h[1]! * y + h[2]!) / w, (h[3]! * x + h[4]! * y + h[5]!) / w] : null;
}

/** What a camera sees: a whole frame, or a group that is drawn as one picture. */
export type Seen = Pick<Picture, "width" | "height" | "camera">;

/** The camera that sees a layer: the picture's, or for a layer that ignores it the one at rest, which stands still all through the shutter. */
export function cameraOf({ camera }: Pick<Seen, "camera">, layer: DrawLayer): { viewProj: Mat4; open: Mat4; close: Mat4 } {
  return layer.fixed ? { viewProj: camera.rest, open: camera.rest, close: camera.rest } : camera;
}

/**
 * The homographies a layer is drawn with: one for each time it is sampled
 * while the shutter is open. The renderer draws the layer once through each
 * and averages what it finds, which is the layer's motion blur.
 *
 * Each maps a layer pixel to an output pixel and is one `layerHomography`
 * accepts: none is singular. `output` is the size of the output in pixels,
 * the picture's own size when left out.
 *
 * - With `taps` 1, or when neither the layer nor the camera moves during the
 *   shutter (their `open` and `close` are equal to within 1e-4, element by
 *   element), there is one: the layer at the frame, by its `model` and the
 *   camera's `viewProj`. A still layer costs one sample however many are
 *   asked for.
 * - Otherwise there are `taps` of them, clamped to `MAX_BLUR_TAPS`. When
 *   `shows` says which part of the layer's plane has anything on it, and which
 *   part of the output is drawn (a group's picture can be larger than the
 *   frame, and only some of it seen), there are no more than it takes
 *   (`tapsFor`), and `taps` is the most. Tap `i` of
 *   `N` is taken at `(i + 0.5) / N` of the way from shutter open to shutter
 *   close: the layer's matrix is `open` and `close` blended element by element
 *   at that point, and the camera's is blended the same way. The taps weigh the
 *   same and straddle the frame time evenly.
 * - The camera is the one that sees the layer (`cameraOf`).
 * - A backdrop skips the camera and is never blurred: its one homography lays
 *   the frame on the output.
 * - A picture that holds the motion of its group is blurred already. There is
 *   one for it, the picture where it is at the frame.
 *
 * Returns `null` when the layer must draw nothing. One tap, or a still layer:
 * when the layer at the frame cannot be seen as an area (`layerHomography`).
 * Several: when that is so at the frame, at shutter open, at shutter close or
 * at any tap; when the layer's box is wholly behind the camera at any of those
 * times, so that it passes the camera during the shutter; when the layer is in front of the
 * camera throughout and its size on screen changes more than
 * `MAX_SIZE_SPAN`-fold between those times; or when a shutter matrix is
 * missing or not made of finite numbers. A blur that runs through a
 * degenerate position has no honest picture, and half of one is worse than
 * none. A layer that reaches through the camera's plane at every time, or
 * comes to reach through it, is drawn: each tap is cut at the plane.
 */
export function tapHomographies(
  picture: Seen, layer: DrawLayer, taps: number, output?: { width: number; height: number }, shows?: { holds(): Rect | null; drawn: Rect },
): number[][] | null {
  const width = output ? output.width : picture.width;
  const height = output ? output.height : picture.height;
  if (layer.kind === "backdrop") {
    const sx = width / picture.width;
    const sy = height / picture.height;
    return sx > 0 && sy > 0 && Number.isFinite(sx) && Number.isFinite(sy) ? [[sx, 0, 0, 0, sy, 0, 0, 0, 1]] : null;
  }

  const camera = cameraOf(picture, layer);
  const atFrame = layerHomography(camera.viewProj, layer.model, width, height);
  if (!atFrame) return null;
  const most = tapCount(taps);
  if (most === 1 || layer.picture?.holdsMotion === true) return [atFrame];
  // A picture without its shutter matrices does not say where the layer is while the shutter is open.
  if (layer.open == null || layer.close == null || camera.open == null || camera.close == null) return null;
  if (isStill(layer.open, layer.close) && isStill(camera.open, camera.close)) return [atFrame];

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
  const open = layerHomography(camera.open, layer.open, width, height);
  if (!seen(open)) return null;
  const close = layerHomography(camera.close, layer.close, width, height);
  if (!seen(close)) return null;

  const count = shows === undefined ? most : tapsFor([open, atFrame, close], shows.holds(), shows.drawn, most);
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

/** The most times a layer is read along the way it is squeezed, for one tap. */
const MAX_READS = 16;
/** The most times a layer that moves is read for one pixel, over all its taps. */
const MAX_PIXEL_READS = 64;
/** How often each part of a patch is to be read while the shutter is open, at the least, when a tap does not read all of them. */
const TIMES_EACH = 2;
/**
 * How many texels an output pixel may cover and still be drawn from one read,
 * with a little room for rounding. Textures come in steps of √2 and are never
 * coarser than the screen, so a layer that is only moved, turned and scaled
 * covers at most this many and is drawn as it always was: sharp, and at the
 * cost of one read.
 */
export const PLAIN_READ = Math.SQRT2;
const READ_SLACK = 1.004;

/**
 * How a layer's texture is to be read, so that a layer whose texels are
 * smaller than the output's pixels neither flickers nor breaks up.
 *
 * A pixel of the output covers a patch of the texture. On a tilted layer the
 * patch is long and thin: wide across the way the layer is squeezed, and about
 * a texel along the other. One read in its middle misses what lies beside it.
 * So the shader takes several, spread evenly along the patch (see
 * "layer.frag.ts"), and this says how many: enough for the longest patch on
 * the part of the layer that shows, over all the `homographies` the layer is
 * drawn through. Where a patch is wide both ways as well, or longer than that
 * many reads can cover, each read is taken from a coarser level of the texture.
 *
 * With many homographies that would be too many reads, and there is no need for
 * all of them: the taps are averaged, and what one leaves out the others read.
 * So a tap may have fewer, at places of its own, and `strips` is how many parts
 * the patch is read in by all of them together, each part at `TIMES_EACH` taps
 * or more.
 *
 * `reads` is 0 when one plain read a pixel does everywhere: nothing about the
 * layer is squeezed. `levels` says whether the coarser levels are needed.
 *
 * The box is `w` x `hgt` layer pixels with a margin of `pad`, `scale` is the
 * texture's texels per layer pixel and `size` the output's size.
 */
export function filterReads(
  homographies: number[][], w: number, hgt: number, pad: number, scale: number, size: { width: number; height: number },
): { reads: number; strips: number; levels: boolean } {
  let longest = 0;
  let widest = 0;
  let strips = 1;
  const note = (stretch: { most: number; least: number } | null): void => {
    if (!stretch) return;
    // In texels: how long the patch is, and how wide.
    const long = scale / Math.max(stretch.least, 1e-9);
    const wide = scale / stretch.most;
    longest = Math.max(longest, long);
    widest = Math.max(widest, wide);
    strips = Math.max(strips, long / Math.max(1, wide / PLAIN_READ));
  };
  for (const h of homographies) {
    const part = shownPart(h, w, hgt, pad, size.width, size.height);
    if (part.length === 0) continue;
    // Square on, every point is like every other.
    if (squareOn(h)) note(stretchAt(h, w / 2, hgt / 2));
    else for (const [x, y] of part) note(stretchAt(h, x, y));
  }
  if (longest <= PLAIN_READ * READ_SLACK) return { reads: 0, strips: 1, levels: false };
  const taps = Math.max(1, homographies.length);
  const wanted = strips <= PLAIN_READ * READ_SLACK ? 1 : Math.ceil(strips / READ_SLACK);
  const reads = Math.min(wanted, Math.max(1, Math.min(MAX_READS, Math.floor(MAX_PIXEL_READS / taps))));
  // What one tap leaves out the others read.
  const parts = Math.min(MAX_READS, wanted, reads * Math.max(1, Math.floor(taps / TIMES_EACH)));
  return { reads, strips: parts, levels: widest > PLAIN_READ * READ_SLACK || wanted > parts };
}
