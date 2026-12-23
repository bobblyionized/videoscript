/**
 * The effects that treat a picture as a printer or a glitch would: its colours
 * are mapped to others, it becomes dots or coarse pixels, its rows slip, its
 * colours come apart, it streaks, bends or breaks up into grain. And the one
 * that lays its mirror image below it.
 *
 * Each entry draws one of them from a picture onto the next. All of them count
 * in the texels of the layer's texture, and all that has a grid lays it from
 * the middle of the layer, so nothing crawls when the layer moves or grows.
 */
import { mixColor, type EffectKind, type RGBA } from "@videoscript/lang";
import type { Rect } from "./math.js";
import type { Lent, Numbers, Passes, Stage } from "./passes.js";
import { DOTS_FRAG, FOUR_FRAG, HALF_FRAG, MEANS_FRAG, PIXELS_FRAG } from "./shaders/effects/cells.frag.js";
import { DISPLACE_FRAG, GRIT_FRAG, SCRAMBLE_FRAG, SPLIT_FRAG, zoomFrag } from "./shaders/effects/moves.frag.js";
import { REFLECT_FRAG } from "./shaders/effects/reflect.frag.js";
import { GREY_FRAG, MAP_FRAG, POSTERIZE_FRAG, THRESHOLD_FRAG, TOWARD_FRAG } from "./shaders/effects/tones.frag.js";

/** The rest of the effects lay something under or over a layer: see effects.ts. */
export type TreatmentKind = Exclude<EffectKind, "shadow" | "glow">;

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
  /** The layer's box, in texels: what has a grid begins at its middle. */
  box: Rect;
  /** It is a whole frame. What looks past its edges finds it there again. */
  whole?: true;
}

/** Colours are kept in rows of so many. */
const ROW = 256;
/** A grain is this wide, in the layer's pixels, when it is not said how wide. */
const GRAIN = 1.5;
/** In texels it is never less than this: smaller ones would be single texels. */
const LEAST_GRAIN = 1.25;
/**
 * At least so many texels a cell is across on the picture that its mean is taken from. A larger one is taken from a picture
 * that was halved first, as often as that leaves as many: fewer would let in what lies beside the cell.
 */
const ACROSS = 16;
/** So many reads one of the two passes of a streak takes. */
const STREAK_READS = 10;
const STREAK_FRAG = zoomFrag(STREAK_READS);
/** Dots this near to each other, in texels, have gone over into the grey they stand for: see `DOTS_FRAG`. */
const ALL_GREY = 2;
/** So many times as wide as the storyboard's reads are apart a coarse pixel has to be to be drawn there. */
const SKETCHED = 5;
const BLACK: RGBA = [0, 0, 0, 1];
const WHITE: RGBA = [1, 1, 1, 1];

const premultiplied = ([r, g, b, a]: RGBA): number[] => [r * a, g * a, b * a, a];
/** The point of a source where a target begins, in texels. */
const cornerOf = ({ source, onto }: Sheet): [number, number] => [onto.x - source.x, onto.y - source.y];
/** How large the frame is that a whole one is, and nothing for any other layer. */
const frameOf = ({ box, whole }: Sheet): [number, number] => (whole ? [box.x1 - box.x0, box.y1 - box.y0] : [0, 0]);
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

const copied = (passes: Passes, sheet: Sheet): void =>
  passes.draw("toward", TOWARD_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet), uOpposite: 0, uToward: [0, 0, 0], uShare: 0 });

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

  // What the cells lie on: two more all round, turned as they are.
  const past = 2 * Math.SQRT2 * side;
  const from = halved(passes, sheet, { x0: onto.x - past, y0: onto.y - past, x1: onto.x + onto.width + past, y1: onto.y + onto.height + past }, 2 ** Math.max(0, Math.floor(Math.log2(side / ACROSS))));
  const { step } = from.stage;
  const texels = side / step;
  passes.draw("means", MEANS_FRAG, cells, { Source: from.stage }, {
    ...grid, uMiddle: [(mx + source.x - from.stage.x) / step, (my + source.y - from.stage.y) / step], uSide: texels, uFrame: frameOf(sheet).map((all) => all / step),
    // One for each texel, so that all of them count alike. The size of a dot can do with every other one, each way.
    uTaps: Math.ceil(texels / (dots ? 2 : 1)), uDots: dots ? 1 : 0,
  });
  if (from.lent) passes.giveBack(from.lent);
  return { cells, grid };
}

/** A part of a picture, `times` as small each way: 1, 2, 4 and so on. Texels that become one are the same ones whatever the part. */
function halved(passes: Passes, { source, whole }: Sheet, part: Rect, times: number): { stage: Stage; lent: Lent | null } {
  let [stage, lent]: [Stage, Lent | null] = [source, null];
  const [x0, y0] = [Math.max(part.x0, source.x), Math.max(part.y0, source.y)];
  const [x1, y1] = [Math.min(part.x1, source.x + source.width), Math.min(part.y1, source.y + source.height)];
  // With one more all round. The last texel goes on past the end, and where an edge is in it that has to be the one after it, which is clear.
  const more = whole ? 0 : 1;
  for (let step = 2; step <= times; step *= 2) {
    const [x, y] = [Math.floor(x0 / step) - more, Math.floor(y0 / step) - more];
    const half = passes.lend({ x: x * step, y: y * step, width: Math.max(1, Math.ceil(x1 / step) + more - x), height: Math.max(1, Math.ceil(y1 / step) + more - y), step });
    passes.draw("half", HALF_FRAG, half, { Source: stage }, { uCorner: [(half.x - stage.x) / stage.step, (half.y - stage.y) / stage.step] });
    if (lent) passes.giveBack(lent);
    stage = lent = half;
  }
  return { stage, lent };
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
    const side = size * sheet.scale;
    // Cells no larger than the texels are what is there. A pencil needs room between its lines.
    if (side <= Math.max(1, SKETCHED * passes.calm)) return copied(passes, sheet);
    const { cells, grid } = inCells(passes, sheet, side, 0, false);
    passes.draw("pixels", PIXELS_FRAG, sheet.onto, { Cells: cells }, { ...grid, uCorner: cornerOf(sheet) });
    passes.giveBack(cells);
  },
  halftone: (passes, { values: [pitch = 1, angle = 45] }, sheet) => {
    const side = pitch * sheet.scale;
    // A pencil would make a scribble of the dots, and draws the grey.
    if (side <= ALL_GREY || passes.calm > 0) return passes.draw("grey", GREY_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet) });
    const { cells, grid } = inCells(passes, sheet, side, angle, true);
    const four = passes.lend({ x: 0, y: 0, width: cells.width - 1, height: cells.height - 1 }, true);
    passes.draw("four", FOUR_FRAG, four, { Cells: cells }, { uSide: side });
    passes.draw("dots", DOTS_FRAG, sheet.onto, { Source: sheet.source, Four: four }, { ...grid, uCorner: cornerOf(sheet) });
    passes.giveBack(cells, four);
  },
  scramble: (passes, { values: [rows = 1, shift = 0, bottom = 0, height = 0], seed }, sheet) =>
    passes.draw("scramble", SCRAMBLE_FRAG, sheet.onto, { Source: sheet.source }, {
      uCorner: cornerOf(sheet), uSeed: seed, uBox: [middleOf(sheet)[1] + (bottom - height) * sheet.scale, Math.max(1, height * sheet.scale)], uRows: Math.max(1, Math.round(rows)), uShift: shift * sheet.scale, uRound: frameOf(sheet)[0],
    }),
  rgbsplit: (passes, { values: [x = 0, y = 0] }, sheet) =>
    passes.draw("split", SPLIT_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet), uApart: [x * sheet.scale, y * sheet.scale] }),
  zoomblur: (passes, { values: [share = 0] }, sheet) => {
    const { source, onto } = sheet;
    const ratio = (part: number): number => (1 - Math.min(0.9, Math.max(0, share))) ** part;
    const [mx, my] = middleOf(sheet);
    const [x, y] = [mx + source.x, my + source.y];
    const [fine, coarse] = [1 / STREAK_READS ** 2, 1 / STREAK_READS];
    /** What lies between a part and the same part so much nearer to the middle, or farther from it. */
    const onTheWay = (part: Rect, by: number): Rect => hull(part, about(part, x, y, by));
    // What the second pass reads: all that lies between the target and the middle, as far as the first has put anything there.
    const between = passes.lend(within(onTheWay(rectOf(onto), ratio(1)), onTheWay(rectOf(source), 1 / ratio(coarse))), true);
    passes.draw("streak", STREAK_FRAG, between, { Source: source }, { uCorner: [between.x - source.x, between.y - source.y], uMiddle: [mx, my], uFrom: ratio(fine / 2), uRatio: ratio(fine), uLast: 0, uFrame: [0, 0] });
    passes.draw("streak", STREAK_FRAG, onto, { Source: between }, { uCorner: [onto.x - between.x, onto.y - between.y], uMiddle: [mx + source.x - between.x, my + source.y - between.y], uFrom: 1, uRatio: ratio(coarse), uLast: 1, uFrame: [0, 0] });
    passes.giveBack(between);
  },
  displace: (passes, { values: [most = 0, side = 1], seed }, sheet) =>
    passes.draw("displace", DISPLACE_FRAG, sheet.onto, { Source: sheet.source }, { uCorner: cornerOf(sheet), uSeed: seed, uMiddle: middleOf(sheet), uSide: side * sheet.scale, uMost: most * sheet.scale, uFrame: frameOf(sheet) }),
  grit: (passes, { values: [share = 1, size = 0], seed }, sheet) => {
    const side = (size > 0 ? size : GRAIN) * sheet.scale;
    // A layer that is shown larger has more texels, and keeps its grain as fine as before when it is not said how wide that is: it is halved for every doubling.
    const finest = side / 2 ** Math.floor(Math.log2(side / LEAST_GRAIN));
    passes.draw("grit", GRIT_FRAG, sheet.onto, { Source: sheet.source }, {
      uCorner: cornerOf(sheet), uSeed: seed, uMiddle: middleOf(sheet), uSide: size > 0 ? Math.max(side, LEAST_GRAIN) : finest, uShare: share,
    });
  },
  reflect: (passes, { values: [gap = 0, opacity = 0, length = 0, bottom = 0, height = 0] }, sheet) => {
    const { scale } = sheet;
    const foot = middleOf(sheet)[1] + bottom * scale;
    passes.draw("reflect", REFLECT_FRAG, sheet.onto, { Source: sheet.source }, {
      uCorner: cornerOf(sheet), uMirror: foot + (gap / 2) * scale, uTop: foot + gap * scale, uLength: Math.max(1e-3, length * height * scale), uOpacity: opacity,
    });
  },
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
