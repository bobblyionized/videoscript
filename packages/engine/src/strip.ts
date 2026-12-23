/**
 * The picture that a scramble makes of two scenes. One long strip runs to the
 * left through the frame: the old picture, bars of colour, the new picture. It
 * is cut into rows, and in each it has come a little farther or less far on the
 * same way. So there is one direction in all of it, however wild it looks. For
 * one that runs to the right all of it is seen in a mirror.
 *
 * It was read off the first reference frame by frame, and so were the numbers:
 * see "R1" in docs/research/references/timings.md.
 */
import { SCRAMBLE, chance, type TransitionDraw } from "@videoscript/lang";

/** A row of the frame: down to where it goes, in heights of it, and how much of its way the strip has gone there. */
export interface Row {
  to: number;
  at: number;
  /** How far the new picture stays behind the last bar, in widths of the frame, for as long as the bar has some way to go. The old one shows between the two. */
  gap: number;
}
/** A piece of the frame, in its widths and heights, that shows another moment of the way. */
export interface Piece { x: number; y: number; w: number; h: number; at: number }
export interface Strip {
  rows: Row[];
  pieces: Piece[];
  /** How far its edges are torn, in widths of the frame; 0 for not at all. */
  torn: number;
}

/** What is narrower than this, in widths of the frame, looks like a mistake and is not shown. */
export const SLIVER = 0.03;
/** The share of a step that goes by while the shutter is open. It blurs the pictures in the strip by their own speed. */
export const OPEN = 0.42;

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));

/** A bar is about so wide, in widths of the frame. */
const BAR = 0.2;
/** From the first of these moments on the strip moves, and at the second the new picture is in its place. */
const LEAVES = 0.03;
const HOME = 0.95;

/** Where the edges are in a strip with so many bars, in widths of the frame: where each bar begins, and last the new picture. The bars are not quite as wide as each other. */
export function edgesOf(bars: number, seed: number): number[] {
  return Array.from({ length: bars + 1 }, (_, k) => BAR * (k + (k === 0 || k === bars ? 0 : 0.36 * (chance(seed, k) - 0.5))));
}

/** Where they are in the frame at a moment of the way, from its left side. The strip sets out slowly and lands softly. `edge` in the shader is the same. */
export function edgesAt(at: number, edges: readonly number[]): number[] {
  const u = clamp((at - LEAVES) / (HOME - LEAVES)), gone = u * u * (3 - 2 * u) * (1 + edges.at(-1)!);
  return edges.map((edge) => 1 + edge - gone);
}

/** How far ahead of the middle a height of the frame is: the upper rows go first, or, in half of all of them, the lower ones (`upsideDown`). */
const ahead = (y: number): number => 0.3 * (1 - y) ** 2 - 0.1;

/** The strip at a frame of a transition, cut into so many rows where it is wildest. */
export function stripAt({ step: at, steps, seed }: Pick<TransitionDraw, "step" | "steps" | "seed">, rows: number, edges: readonly number[]): Strip {
  const step = clamp(Math.floor(at), 0, steps - 1);
  const strip = step < steps - 1 || step === 0 ? cutAt(step, steps, seed, rows, edges) : landing(cutAt(step - 1, steps, seed, rows, edges), at - step);
  return chance(seed, 60) < 0.5 ? strip : upsideDown(strip);
}

/** The last step does not just stop: the rows of the one before slide home. */
function landing({ rows }: Strip, over: number): Strip {
  const left = (1 - clamp(over)) ** 2;
  return { rows: rows.map((row) => ({ ...row, at: row.at < HOME ? HOME - (HOME - row.at) * left : row.at })), pieces: [], torn: 0 };
}

/** The same strip with its lowest row at the top. */
const upsideDown = ({ rows, pieces, torn }: Strip): Strip => ({
  rows: rows.map((row, i) => ({ ...row, to: 1 - (rows[i - 1]?.to ?? 0) })).reverse(),
  pieces: pieces.map((p) => ({ ...p, y: 1 - p.y - p.h })), torn,
});

/** The picture of one step. */
function cutAt(step: number, steps: number, seed: number, rows: number, edges: readonly number[]): Strip {
  const t = (step + 0.5) / steps;
  /** Chance for the whole transition, and for this step of it; from -1 to 1. */
  const ever = (i: number): number => 2 * chance(seed, 64 + i) - 1;
  const lot = (i: number): number => 2 * chance(seed, 4096 * (step + 1) + i) - 1;
  /** The rows drift apart little by little, and come together again before they land. */
  const apart = Math.min(1, 2.2 * t, 2.6 * (1.05 - t));
  const lands = t >= SCRAMBLE.lands;
  const torn = !lands && steps > 3 && t + 1 / steps >= SCRAMBLE.lands;
  if (!lands && !torn && t >= SCRAMBLE.wild) {
    const cut = wild(t, rows, apart, lot);
    return { rows: cut, pieces: pieces(t, rows, lot).filter((p) => standsFree(p, cut, edges)), torn: 0 };
  }
  // At least a twenty-fifth of the frame has always come of what is behind the first edge. At the very first that is straight, all the way down.
  const shows = LEAVES + (HOME - LEAVES) * Math.sqrt(0.015 / (1 + edges.at(-1)!));
  if (step === 0 && steps > 7) return { rows: [{ to: 1, at: Math.max(t, shows), gap: 0 }], pieces: [], torn: 0 };
  // Before and after the wildest there are three rows, whose edges wander.
  const [upper, lower] = lands ? [0.25 - 1.25 * (t - 0.68), 0.63 + 0.65 * (t - 0.68)] : torn ? [0.3, 0.62] : [1.5 * t - 0.08, 0.85 - 0.95 * t];
  const cuts = [upper + 0.04 * ever(1), lower + 0.04 * ever(2), 1].filter((to) => to > 0.05).slice(-rows);
  return {
    rows: cuts.map((to, i) => ({
      to, at: Math.max(shows, t + apart * (ahead(((cuts[i - 1] ?? 0) + to) / 2) + 0.02 * lot(i))),
      gap: lands ? Math.max(0, 0.08 + 0.09 * lot(8 + i)) : 0,
    })),
    pieces: [],
    torn: torn ? 0.08 : 0,
  };
}

/** Rows of uneven height. One, two or three at a time are nearly as far, so that an edge has notches and is no staircase. */
function wild(t: number, rows: number, apart: number, lot: (i: number) => number): Row[] {
  const out: Row[] = [];
  for (let i = 0, from = 0, many = 0; i < rows; i++) {
    if (i === from + many) [from, many] = [i, 1 + Math.floor(1.5 * (1 + lot(1000 + i)))];
    const middle = Math.min(1, (from + many / 2) / rows);
    let at = t + apart * ahead(middle) + 0.11 * lot(2000 + from) + (i === from ? 0 : 0.035 * Math.sign(lot(3000 + i)) + 0.015 * lot(4000 + i));
    // Two rows that go on in one line would be one.
    const before = out.at(-1)?.at;
    if (before !== undefined && Math.abs(at - before) < 0.02) at = before + (at < before ? -0.03 : 0.03);
    out.push({ to: i === rows - 1 ? 1 : (i + 1 + 0.38 * lot(i)) / rows, at, gap: 0 });
  }
  // Whatever chance has done to the rows, all of them together are as far as the time.
  const gone = out.reduce((sum, { to, at }, i) => sum + at * (to - (out[i - 1]?.to ?? 0)), 0);
  return out.map((row) => ({ ...row, at: row.at + t - gone }));
}

/** Small pieces that are out of place altogether. */
function pieces(t: number, rows: number, lot: (i: number) => number): Piece[] {
  return Array.from({ length: 6 }, (_, i) => {
    const [x, y, w, h, off] = [0, 1, 2, 3, 4].map((k) => lot(500 + 8 * i + k)) as [number, number, number, number, number];
    const high = (0.35 + 0.15 * h) / Math.max(6, rows), top = (1 - high) * (0.5 + 0.5 * y);
    return { x: 0.45 + 0.5 * x, y: top, w: 0.17 + 0.09 * w, h: high, at: t + ahead(top) + Math.sign(off) * 0.12 + 0.08 * off };
  });
}

/** Whether a piece leaves no sliver between one of its sides and an edge of the strip beside it. */
function standsFree({ x, y, w, h }: Piece, rows: readonly Row[], edges: readonly number[]): boolean {
  return rows.every(({ to, at }, i) => {
    if (y >= to || y + h <= (rows[i - 1]?.to ?? 0)) return true;
    const near = (side: number): boolean => [0, ...edgesAt(at, edges), 1].some((edge) => side !== edge && Math.abs(side - edge) < SLIVER);
    return !near(x) && !near(x + w);
  });
}

/** Which of the two pictures is seen in a strip, all or a part of it. */
export function seenIn({ rows, pieces }: Strip, edges: readonly number[]): { old: boolean; next: boolean } {
  let old = false, next = false;
  for (const { at, gap } of [...rows, ...pieces.map((p) => ({ ...p, gap: 0 }))]) {
    const places = edgesAt(at, edges);
    const [first, last] = [places[0]!, places.at(-1)!];
    if (first > 0 || (gap > 0 && last > 0)) old = true;
    if (last < 1) next = true;
  }
  return { old, next };
}
