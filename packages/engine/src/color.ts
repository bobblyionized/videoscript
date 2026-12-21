import type { RGBA } from "@videoscript/lang";

const unit = (v: number): number => (v > 0 ? Math.min(1, v) : 0);

/**
 * A colour as CSS, for a 2D canvas. Channels are rounded to bytes here, not by
 * the canvas, so that a colour which is a whole byte value arrives as exactly
 * that value. A channel that is not a number counts as 0.
 */
export function cssColor(color: RGBA): string {
  const byte = (v: number): number => Math.round(unit(v) * 255);
  return `rgba(${byte(color[0])}, ${byte(color[1])}, ${byte(color[2])}, ${unit(color[3])})`;
}
