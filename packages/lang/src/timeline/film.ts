/**
 * What a layer shows at a time when that changes from frame to frame: a number
 * that counts, a letter that is still being looked for.
 *
 * Its place is that of its last words, always: what is shown stands about the
 * layer's own point as far away as its entry says, and is painted as a part of
 * the box that the last words have.
 */
import type { Layer, ShapeSpec } from "./ir.js";
import type { Box } from "./path.js";
import { shapeBox } from "./placement.js";

/** What is drawn in place of a layer's own shape. */
export interface Shown {
  shape: ShapeSpec | null;
  width: number;
  height: number;
  ax: number;
  ay: number;
  paintBox: Box | null;
}

/** The entry of a film that is on at a time: the last one that has begun, and before all of them the first. */
export function entryAt(film: NonNullable<Layer["film"]>, now: number): NonNullable<Layer["film"]>[number] | undefined {
  let [lo, hi] = [0, film.length - 1];
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (film[mid]!.f <= now + 1e-6) lo = mid;
    else hi = mid - 1;
  }
  return film[lo];
}

/** The part of a box that lies before a point which is `past` from its middle, 0 to 1. */
const shareOf = (past: number, size: number): number => (size > 0 ? 0.5 - past / size : 0.5);

export function shownAt(layer: Layer, now: number): Shown | null {
  const entry = entryAt(layer.film ?? [], now);
  if (entry === undefined || layer.shape === null) return null;
  const { shape, x, y } = entry;
  const [own, { w, h }] = [shapeBox(layer.shape), shapeBox(shape)];
  // The left and the top of both boxes, from the layer's point.
  const [left, top] = [x - w / 2, y - h / 2];
  const over = layer.paintBox ?? { x: 0, y: 0, w: own.w, h: own.h };
  const isWhole = own.w === w && own.h === h && left === -layer.anchorX * own.w && top === -layer.anchorY * own.h;
  return {
    shape, width: w, height: h, ax: shareOf(x, w), ay: shareOf(y, h),
    paintBox: isWhole || layer.fill === null || layer.fill.kind === "solid" ? layer.paintBox : { x: over.x - layer.anchorX * own.w - left, y: over.y - layer.anchorY * own.h - top, w: over.w, h: over.h },
  };
}
