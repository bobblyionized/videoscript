/**
 * The effects that treat a picture as a printer or a glitch would: its colours
 * are mapped to others, it becomes dots or coarse pixels, its rows slip, its
 * colours come apart, it streaks, bends or breaks up into grain.
 *
 * Each entry draws one of them from a picture onto the next. All of them count
 * in the texels of the layer's texture, and all that has a grid lays it from
 * the middle of the layer, so nothing crawls when the layer moves or grows.
 */
import { mixColor, type RGBA } from "@videoscript/lang";
import type { Rect } from "./math.js";
import type { Lent, Numbers, Passes, Stage } from "./passes.js";
import { DOTS_FRAG, MEANS_FRAG, PIXELS_FRAG } from "./shaders/effects/cells.frag.js";
import { DISPLACE_FRAG, GRIT_FRAG, SCRAMBLE_FRAG, SPLIT_FRAG, ZOOM_FRAG, ZOOM_READS } from "./shaders/effects/moves.frag.js";
import { MAP_FRAG, POSTERIZE_FRAG, THRESHOLD_FRAG, TOWARD_FRAG } from "./shaders/effects/tones.frag.js";

export type TreatmentKind =
  | "gradientmap" | "duotone" | "threshold" | "posterize" | "invert" | "tint" | "halftone" | "pixelate" | "scramble" | "rgbsplit" | "zoomblur" | "displace" | "grit";

/** An effect as it is on one frame. */
export interface Asked {
  values: readonly number[];
  colors: readonly RGBA[];
  seed: number;
}

/** What an effect is drawn from, and what onto. */
export interface Sheet {
  source: Stage;
  onto: Lent;
  /** How many texels there are to a pixel of the layer. */
  scale: number;
  /** The layer's box, in texels: what has rows divides its height, and what has a grid begins at its middle. */
  box: Rect;
}

/** Colours are kept in rows of so many. */
const ROW = 256;
/** A grain is this wide, in the layer's pixels. */
const GRAIN = 1.5;
/** In texels it is never less than this, and never twice as much: smaller ones would be single texels. */
const LEAST_GRAIN = 1.25;
/** No cell is read from more than this many places each way. */
const MOST_READS = 128;
const BLACK: RGBA = [0, 0, 0, 1];
const WHITE: RGBA = [1, 1, 1, 1];

const premultiplied = ([r, g, b, a]: RGBA): number[] => [r * a, g * a, b * a, a];
/** The point of a source where a target begins, in texels. */
const cornerOf = ({ source, onto }: Sheet): [number, number] => [onto.x - source.x, onto.y - source.y];
/** The middle of the layer, as a point of the source. */
const middleOf = ({ source, box }: Sheet): [number, number] => [(box.x0 + box.x1) / 2 - source.x, (box.y0 + box.y1) / 2 - source.y];

/** A row of colours from the first to the last, each at its place from 0 to 1, mixed as the language mixes them. */
export function rowOf(colors: readonly RGBA[], places: readonly number[]): Uint8Array {
  const row = new Uint8Array(ROW * 4);
  for (let i = 0, next = 0; i < ROW; i++) {
    const at = i / (ROW - 1);
    while (next < colors.length && places[next]! <= at) next++;
    const [a, b] = [Math.max(0, next - 1), Math.min(colors.length - 1, next)];
    const gap = places[b]! - places[a]!;
    const color = premultiplied(gap > 0 ? mixColor(colors[a]!, colors[b]!, (at - places[a]!) / gap) : colors[b]!);
    color.forEach((v, k) => (row[i * 4 + k] = Math.round(v * 255)));
  }
  return row;
}

function mapped(passes: Passes, sheet: Sheet, colors: readonly RGBA[], places: readonly number[]): void {
  const row = passes.row(JSON.stringify([colors, places]), () => rowOf(colors, places));
  passes.draw("map", MAP_FRAG, sheet.onto, { Source: sheet.source, Row: row }, { uCorner: cornerOf(sheet) });
}

/** Everything in a grid of cells that a target lies on, each as one texel. The grid is turned by some degrees. */
function inCells(passes: Passes, sheet: Sheet, side: number, degrees: number, dots: boolean): { cells: Lent; grid: Numbers } {
  const { source, onto } = sheet;
  const angle = ((degrees % 360) * Math.PI) / 180;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [mx, my] = middleOf(sheet);
  const [left, top] = cornerOf(sheet);
  const corners = [[0, 0], [onto.width, 0], [0, onto.height], [onto.width, onto.height]].map(([x, y]) => [left + x! - mx, top + y! - my] as const);
  const [across, down] = [corners.map(([x, y]) => (c * x + s * y) / side), corners.map(([x, y]) => (c * y - s * x) / side)];
  // One more each way: a dot reaches into the cells beside its own, and an edge between two cells is mixed from both.
  const first = [across, down].map((all) => Math.floor(Math.min(...all)) - 1) as [number, number];
  const last = [across, down].map((all) => Math.ceil(Math.max(...all)) + 1) as [number, number];
  const cells = passes.lend({ x: 0, y: 0, width: last[0] - first[0] + 1, height: last[1] - first[1] + 1 }, dots);
  const grid = { uMiddle: [mx, my], uTurn: [c, s], uSide: side, uFirst: first };
  passes.draw("means", MEANS_FRAG, cells, { Source: source }, { ...grid, uTaps: Math.min(MOST_READS, Math.ceil(side)), uDots: dots ? 1 : 0 });
  return { cells, grid };
}

export const TREATMENTS: Record<TreatmentKind, (passes: Passes, asked: Asked, sheet: Sheet) => void> = {
  gradientmap: (passes, { colors, values }, sheet) => mapped(passes, sheet, colors, values),
  duotone: (passes, { colors }, sheet) => mapped(passes, sheet, colors, [0, 1]),
  threshold: (passes, { values: [at = 0.5], colors: [below = BLACK, above = WHITE] }, sheet) =>
    passes.draw("threshold", THRESHOLD_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet), uAt: at, uBelow: premultiplied(below), uAbove: premultiplied(above) }),
  posterize: (passes, { values: [steps = 2] }, sheet) =>
    passes.draw("posterize", POSTERIZE_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet), uSteps: Math.max(2, Math.round(steps)) }),
  invert: (passes, { values: [share = 1] }, sheet) =>
    passes.draw("toward", TOWARD_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet), uOpposite: 1, uToward: [0, 0, 0], uShare: share }),
  tint: (passes, { values: [share = 1], colors: [color = BLACK] }, sheet) =>
    passes.draw("toward", TOWARD_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet), uOpposite: 0, uToward: color.slice(0, 3), uShare: share * color[3] }),
  pixelate: (passes, { values: [size = 1] }, sheet) => {
    const { cells, grid } = inCells(passes, sheet, size * sheet.scale, 0, false);
    passes.draw("pixels", PIXELS_FRAG, sheet.onto, { Cells: cells }, { ...grid, uCorner: cornerOf(sheet) });
    passes.giveBack(cells);
  },
  halftone: (passes, { values: [pitch = 1, angle = 45] }, sheet) => {
    const { cells, grid } = inCells(passes, sheet, pitch * sheet.scale, angle, true);
    passes.draw("dots", DOTS_FRAG, sheet.onto, { Source: sheet.source, Cells: cells }, { ...grid, uCorner: cornerOf(sheet) });
    passes.giveBack(cells);
  },
  scramble: (passes, { values: [rows = 1, shift = 0], seed }, sheet) =>
    passes.draw("scramble", SCRAMBLE_FRAG, sheet.onto, { Source: sheet.source }, {
      uCorner: cornerOf(sheet), uSeed: seed, uBox: [sheet.box.y0 - sheet.source.y, Math.max(1, sheet.box.y1 - sheet.box.y0)], uRows: Math.max(1, Math.round(rows)), uShift: shift * sheet.scale, uRound: 0,
    }),
  rgbsplit: (passes, { values: [x = 0, y = 0] }, sheet) =>
    passes.draw("split", SPLIT_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet), uApart: [x * sheet.scale, y * sheet.scale] }),
  zoomblur: (passes, { values: [share = 0] }, sheet) => {
    const { source, onto } = sheet;
    const ratio = (part: number): number => (1 - Math.min(0.9, Math.max(0, share))) ** part;
    const [fine, coarse] = [1 / ZOOM_READS ** 2, 1 / ZOOM_READS];
    const [mx, my] = middleOf(sheet);
    // What the second pass reads: all that lies between the target and the middle, as far as the first has put anything there.
    const between = passes.lend(within(hull(rectOf(onto), about(rectOf(onto), mx + source.x, my + source.y, ratio(1))), about(rectOf(source), mx + source.x, my + source.y, 1 / ratio(coarse))), true);
    passes.draw("zoom", ZOOM_FRAG, between, { Source: source }, { uCorner: [between.x - source.x, between.y - source.y], uMiddle: [mx, my], uFrom: ratio(fine / 2), uRatio: ratio(fine), uLast: 0, uMirror: [0, 0] });
    passes.draw("zoom", ZOOM_FRAG, onto, { Source: between }, { uCorner: [onto.x - between.x, onto.y - between.y], uMiddle: [mx + source.x - between.x, my + source.y - between.y], uFrom: 1, uRatio: ratio(coarse), uLast: 1, uMirror: [0, 0] });
    passes.giveBack(between);
  },
  displace: (passes, { values: [most = 0, side = 1], seed }, sheet) =>
    passes.draw("displace", DISPLACE_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet), uSeed: seed, uMiddle: middleOf(sheet), uSide: side * sheet.scale, uMost: most * sheet.scale }),
  grit: (passes, { values: [share = 1], seed }, sheet) =>
    passes.draw("grit", GRIT_FRAG, sheet.onto, { Source: sheet.source }, {
      // A layer that is shown larger has more texels, and keeps its grain as fine as before: it is halved for every doubling.
      uCorner: cornerOf(sheet), uSeed: seed, uMiddle: middleOf(sheet), uSide: (GRAIN * sheet.scale) / 2 ** Math.floor(Math.log2((GRAIN * sheet.scale) / LEAST_GRAIN)), uShare: share,
    }),
};

const rectOf = ({ x, y, width, height }: Stage): Rect => ({ x0: x, y0: y, x1: x + width, y1: y + height });
const hull = (a: Rect, b: Rect): Rect => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
/** A part made `by` times as large, seen from a point. */
const about = (r: Rect, x: number, y: number, by: number): Rect => ({ x0: x + (r.x0 - x) * by, y0: y + (r.y0 - y) * by, x1: x + (r.x1 - x) * by, y1: y + (r.y1 - y) * by });
/** What two parts share, with a texel around it that is clear, on whole texels. */
function within(a: Rect, b: Rect): { x: number; y: number; width: number; height: number } {
  const [x, y] = [Math.floor(Math.max(a.x0, b.x0)) - 1, Math.floor(Math.max(a.y0, b.y0)) - 1];
  return { x, y, width: Math.max(1, Math.ceil(Math.min(a.x1, b.x1)) + 1 - x), height: Math.max(1, Math.ceil(Math.min(a.y1, b.y1)) + 1 - y) };
}
