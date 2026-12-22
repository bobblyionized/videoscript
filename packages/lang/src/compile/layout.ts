/**
 * Where things stand that are laid out: rows, stacks, grids and rings.
 *
 * Only the arithmetic, from sizes to places. A slot is the middle of a cell,
 * counted from the middle of the whole, with Y running down.
 */

/** What a child takes up. */
export interface Cell {
  w: number;
  h: number;
  /** From the top to the line that its first letters stand on; null for what has no letters. */
  base: number | null;
}

export interface Laid {
  slots: { x: number; y: number }[];
  w: number;
  h: number;
}

export type Align = "start" | "center" | "end" | "baseline";

/** From how far left (or up) to how far right (or down) some spans go. */
const extent = (spans: readonly { from: number; to: number }[]): { from: number; to: number } =>
  spans.length === 0 ? { from: 0, to: 0 } : { from: Math.min(...spans.map((s) => s.from)), to: Math.max(...spans.map((s) => s.to)) };

/** Things of these sizes one after the other: the middle of each, from the middle of them all. */
function along(sizes: readonly number[], gap: number): { middles: number[]; length: number } {
  let at = 0;
  const spans = sizes.map((size) => {
    const span = { from: at, to: at + size };
    at += size + gap;
    return span;
  });
  const { from, to } = extent(spans);
  const middle = (from + to) / 2;
  return { middles: spans.map((s) => (s.from + s.to) / 2 - middle), length: to - from };
}

/** Things of these sizes beside each other, on one edge or on one middle: the middle of each, from the middle of them all. */
function across(sizes: readonly number[], align: "start" | "center" | "end"): { middles: number[]; length: number } {
  const length = Math.max(0, ...sizes);
  // Adding 0 makes 0 of -0.
  return { middles: sizes.map((size) => (align === "center" ? 0 : ((align === "start" ? -1 : 1) * (length - size)) / 2) + 0), length };
}

/** `row`: from left to right. */
export function rowSlots(cells: readonly Cell[], gap: number, align: Align): Laid {
  const x = along(cells.map((c) => c.w), gap);
  let y: { middles: number[]; length: number };
  if (align === "baseline") {
    // What has no letters stands on the line itself.
    const spans = cells.map((c) => ({ from: -(c.base ?? c.h), to: c.h - (c.base ?? c.h) }));
    const { from, to } = extent(spans);
    y = { middles: spans.map((s) => (s.from + s.to) / 2 - (from + to) / 2), length: to - from };
  } else y = across(cells.map((c) => c.h), align);
  return { slots: x.middles.map((at, i) => ({ x: at, y: y.middles[i]! })), w: x.length, h: y.length };
}

/** `stack`: from top to bottom. A line to stand on has no meaning there. */
export function stackSlots(cells: readonly Cell[], gap: number, align: Align): Laid {
  const y = along(cells.map((c) => c.h), gap);
  const x = across(cells.map((c) => c.w), align === "baseline" ? "center" : align);
  return { slots: y.middles.map((at, i) => ({ x: x.middles[i]!, y: at })), w: x.length, h: y.length };
}

/** `grid`: row by row, every cell as large as the largest child unless `cell` says how large. The last row begins at the left. */
export function gridSlots(cells: readonly Cell[], cols: number, gapX: number, gapY: number, cell: { w: number; h: number } | null): Laid {
  const { w, h } = cell ?? { w: Math.max(0, ...cells.map((c) => c.w)), h: Math.max(0, ...cells.map((c) => c.h)) };
  const columns = Math.min(cols, cells.length);
  const x = along(Array<number>(columns).fill(w), gapX);
  const y = along(Array<number>(Math.ceil(cells.length / Math.max(1, columns))).fill(h), gapY);
  return { slots: cells.map((_, i) => ({ x: x.middles[i % columns]!, y: y.middles[Math.floor(i / columns)]! })), w: x.length, h: y.length };
}

/**
 * `ring`: in which direction each of `n` stands, in degrees, 0 to the right and
 * 90 down. Around a whole ring they are evenly apart, the first at `start` or
 * at the top. On a part of one the first and the last stand at its ends, and
 * it is centred at the top unless `start` says where it begins.
 */
export function ringAngles(n: number, start: number | null, arc: number): number[] {
  const whole = Math.abs(arc) >= 360;
  const step = whole ? 360 / Math.max(1, n) : n > 1 ? arc / (n - 1) : 0;
  const first = start ?? (whole || n < 2 ? -90 : -90 - arc / 2);
  return Array.from({ length: n }, (_, i) => first + i * step);
}
