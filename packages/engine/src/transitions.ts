/**
 * What is seen while one scene goes over into the next. Both have been drawn,
 * each with its own camera and its own finish, and a table entry makes one
 * picture of the two.
 *
 * `scramble` and `blocks` go in steps, like something cut and put down by hand:
 * the same picture for a few frames, and then another.
 */
import type { RGBA, TransitionDraw, TransitionKind } from "@videoscript/lang";
import { soften } from "./blur.js";
import type { Lent, Passes, Stage } from "./passes.js";
import { GATHER_FRAG } from "./shaders/blur.frag.js";
import { zoomFrag } from "./shaders/effects/moves.frag.js";
import { BLOCKS_FRAG, DISSOLVE_FRAG, FADE_FRAG, GLOW_THROUGH_FRAG, MOST_BARS, SCRAMBLE_THROUGH_FRAG, WIPE_FRAG } from "./shaders/transitions.frag.js";

/** The two pictures, and what onto. All three are as large as the frame. */
export interface Between {
  old: Stage;
  next: Stage;
  onto: Lent;
  /** So many of their pixels are one of the picture's. */
  scale: number;
}

/** The deviation of the Gaussian that a blur of 1 px is, as for a layer. */
const BLUR = 0.8;
/** While a frame rushes past, the shutter stays open for so many seconds. */
const OPEN = 1 / 24;
/** The old picture grows to so many times its size, and the new one begins at this much of its own. */
const GROWN = 3;
const SMALL = 0.4;
/** So many reads one of the two passes of a zoom takes. */
const ZOOM_READS = 12;
const ZOOM_FRAG = zoomFrag(ZOOM_READS);

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const smooth = (from: number, to: number, v: number): number => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };
const solid = (colors: readonly RGBA[]): number[] => colors.slice(0, MOST_BARS).flatMap(([r, g, b]) => [r, g, b]);

/** A frame shown `times` as large as it is, streaked from its middle by what the shutter sees of that. */
function rushing(passes: Passes, frame: Stage, onto: Lent, times: number, pace: number): Lent {
  const { width, height } = onto;
  let source = frame;
  let half: Lent | null = null;
  if (times < 0.7) {
    // Smaller than it is: four pixels become one first, or fine lines would flicker.
    half = passes.lend({ x: 0, y: 0, width: Math.ceil(width / 2), height: Math.ceil(height / 2) });
    passes.draw("gather", GATHER_FRAG, half, { Source: frame }, { uStep: 2, uApart: 0.5, uCorner: [0, 0], uLight: 0 });
    source = half;
  }
  const size = half ? 0.5 : 1;
  const part = (share: number): number => Math.exp(-Math.min(2, Math.abs(pace) * OPEN) * share);
  const [fine, coarse] = [1 / ZOOM_READS ** 2, 1 / ZOOM_READS];
  const place = { x: 0, y: 0, width, height };
  const middle = [width / 2, height / 2];
  const between = passes.lend(place, true);
  // The first pass shows the frame at its size. The target's middle is put on the middle of what is read.
  passes.draw("zoom", ZOOM_FRAG, between, { Source: source }, {
    uCorner: [(width * size - width) / 2, (height * size - height) / 2], uMiddle: [(width * size) / 2, (height * size) / 2],
    uFrom: (part(fine / 2) * size) / times, uRatio: part(fine), uLast: 0, uFrame: [width * size, height * size],
  });
  if (half) passes.giveBack(half);
  const out = passes.lend(place);
  passes.draw("zoom", ZOOM_FRAG, out, { Source: between }, { uCorner: [0, 0], uMiddle: middle, uFrom: 1, uRatio: part(coarse), uLast: 1, uFrame: [0, 0] });
  passes.giveBack(between);
  return out;
}

/** The share of its rows that show the new picture. */
const changed = (q: number): number => clamp((q - 0.25) / 0.45);

/** What a scramble does at a share `q` of its steps, and `left` to go in the last one, which comes to rest. The numbers are read off the reference: see R1 in docs/research/references/timings.md. */
function scrambled(q: number, rows: number, torn: boolean, left: number): Record<string, number | number[]> {
  const still = { uTorn: 0, uSettled: 0, uPlenty: 1 };
  // Bars come in from the right as a stack, and the old picture begins to slip.
  if (q < 0.25) return { ...still, uRows: 3, uShift: 0.15, uChanged: 0, uBands: 0, uFrom: [1.02 - 1.6 * q, 0.86 - 1.1 * q], uTo: [9, 9] };
  // Everything at once, and more and more of the new picture in it.
  if (q < 0.7) return { ...still, uRows: rows, uShift: 0.5, uChanged: changed(q), uBands: rows, uFrom: [-0.15, 0.85], uTo: [0.15, 1.15], uPlenty: 0.7, uTorn: torn ? 0.05 : 0 };
  // The new one is there, but for the last row, and the bars leave to the left.
  if (q < 0.85) return { ...still, uRows: 3, uShift: 0.2 * left, uChanged: 1, uBands: 0, uFrom: [-9, -9], uTo: [0.02, 0.22].map((to) => to - 0.25 * (1 - left)), uSettled: 1 };
  return { ...still, uRows: 2, uShift: 0.08 * left, uChanged: 1, uBands: 0, uFrom: [-9, -9], uTo: [-0.02, 0.07].map((to) => to - 0.1 * (1 - left)), uSettled: 1, uPlenty: 0.6 };
}

/** How far one picture has gone over into the other, where they do that only for a part of the time. */
const blurred = (eased: number): number => smooth(0.3, 0.7, eased);
const zoomed = (eased: number): number => smooth(0.35, 0.65, eased);
/** The light of a glow comes up behind what stands in the old scene. From the first of these on it goes over that too, and at the second it has covered everything, and goes. */
const SWALLOWS = 0.2;
const COVERED = 0.6;
/** The soft edge of the light behind, and of the one that swallows the frame, for the way from the middle to a corner. */
const [EDGE_BEHIND, EDGE] = [0.5, 1];

/** A light in the colour of a glow on a picture, so far on its way to the corners; and when it has covered that one, the share of the next picture that has come out of it. */
function shine(passes: Passes, { colors: [color = [1, 1, 1, 1]] }: TransitionDraw, [picture, next]: readonly [Stage, Stage], onto: Lent, way: number, edge: number, share: number): void {
  const corner = Math.hypot(onto.width, onto.height) / 2;
  // When it has come all the way its edge is past the corner.
  passes.draw("glow through", GLOW_THROUGH_FRAG, onto, { Old: picture, New: next }, { uColor: color.slice(0, 3), uReach: corner * (1 + edge) * clamp(way), uSoft: corner * edge, uShare: share });
}

/**
 * What a transition does to the old scene between its ground, which is handed in
 * by itself, and all that stands in front of it.
 */
export const BEHIND: { readonly [kind in TransitionKind]?: (passes: Passes, draw: TransitionDraw, ground: Stage, onto: Lent) => void } = {
  glow: (passes, draw, ground, onto) => shine(passes, draw, [ground, ground], onto, draw.eased / COVERED, EDGE_BEHIND, 0),
};

/** Which of its steps a transition is in, counted from 0. */
const stepOf = ({ eased, steps }: TransitionDraw): number => clamp(Math.floor(eased * steps), 0, steps - 1);

/** A bar as narrow as this, in widths of the frame, or a gap beside one, looks like a mistake. */
const SLIVER = 0.03;

/** Where a bar begins and ends at a step: it comes in from the right, covers the whole width in the middle, and leaves to the left. */
export function barAt(step: number, steps: number, bar: number): [from: number, to: number] {
  const full = Math.ceil(steps / 2) - 1;
  /** Each comes at a time of its own, so that they never make one straight edge. */
  const late = 0.35 * ((0.61803399 * bar) % 1);
  const way = (t: number): number => {
    const u = clamp((t - late) / (1 - 0.35)), gone = u * u * (3 - 2 * u);
    return gone < SLIVER ? 0 : gone > 1 - SLIVER ? 1 : gone;
  };
  return step <= full ? [1 - way((step + 1) / (full + 1)), 1] : [0, 1 - way((step - full) / (steps - full))];
}

/** Whether the bars have closed over the old picture, and open on the new one. */
const opened = (step: number, steps: number): boolean => step > Math.ceil(steps / 2) - 1;

/**
 * Which of the two pictures is seen on a frame, all or a part of it: always one
 * of them at least. One that is not seen need not be drawn, and then the other
 * may be handed in for both.
 */
export function shows(draw: TransitionDraw): { old: boolean; next: boolean } {
  const { kind, eased, steps } = draw;
  const by = (share: number): { old: boolean; next: boolean } => ({ old: share < 1, next: share > 0 });
  switch (kind) {
    case "blur": return by(blurred(eased));
    case "zoom": return by(zoomed(eased));
    case "glow": return by(eased > COVERED ? 1 : 0);
    case "blocks": return by(opened(stepOf(draw), steps) ? 1 : 0);
    case "scramble": return by(changed((stepOf(draw) + 0.5) / steps));
    case "fade": return by(clamp(eased));
    // Where its edge is at the very first or the very last is a matter of a pixel.
    case "wipe": return { old: true, next: true };
  }
}

export const TRANSITIONS: Record<TransitionKind, (passes: Passes, draw: TransitionDraw, between: Between) => void> = {
  fade: (passes, { eased }, { old, next, onto }) => passes.draw("fade", FADE_FRAG, onto, { Old: old, New: next }, { uShare: clamp(eased) }),
  blur: (passes, { eased, values: [radius = 40] }, { old, next, onto, scale }) => {
    const all = { x0: 0, y0: 0, x1: onto.width, y1: onto.height };
    // Where one goes over into the other both are as soft as they get. Two pictures that can still be read would be a double exposure.
    const softly = (frame: Stage, share: number): Lent => soften(passes, frame, BLUR * radius * scale * share, all);
    const share = blurred(eased);
    const a = share < 1 ? softly(old, smooth(0, 0.5, eased)) : null, b = share > 0 ? softly(next, 1 - smooth(0.5, 1, eased)) : null;
    const [from, to] = [a ?? b!, b ?? a!];
    passes.draw("dissolve", DISSOLVE_FRAG, onto, { Old: from, New: to }, { uShare: share, uOlds: [from.x, from.y, from.step], uNews: [to.x, to.y, to.step] });
    for (const one of [a, b]) if (one) passes.giveBack(one);
  },
  wipe: (passes, { eased, values: [degrees = 0] }, { old, next, onto }) => {
    const angle = (degrees * Math.PI) / 180;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    // As far as the frame reaches in that direction, and the pixel in which the edge fades.
    const reach = Math.abs(x) * onto.width + Math.abs(y) * onto.height + 1;
    passes.draw("wipe", WIPE_FRAG, onto, { Old: old, New: next }, { uWay: [x, y], uAt: (eased - 0.5) * reach });
  },
  zoom: (passes, { eased, pace }, { old, next, onto }) => {
    const share = zoomed(eased);
    const [grows, comes] = [Math.log(GROWN), -Math.log(SMALL)];
    // A picture that does not show is not drawn.
    const a = share < 1 ? rushing(passes, old, onto, Math.exp(grows * eased), grows * pace) : null;
    const b = share > 0 ? rushing(passes, next, onto, Math.exp(-comes * (1 - eased)), comes * pace) : null;
    passes.draw("fade", FADE_FRAG, onto, { Old: a ?? b!, New: b ?? a! }, { uShare: share });
    for (const one of [a, b]) if (one) passes.giveBack(one);
  },
  // Slowly at first: what stands in the light is whole for as long as that comes up behind it.
  glow: (passes, draw, { old, next, onto }) => shine(passes, draw, [old, next], onto, clamp((draw.eased - SWALLOWS) / (COVERED - SWALLOWS)) ** 2, EDGE, smooth(COVERED, 1, draw.eased)),
  scramble: (passes, draw, { old, next, onto }) => {
    const { values: [rows = 8], colors, seed, eased, steps } = draw;
    const step = stepOf(draw);
    const q = (step + 0.5) / steps;
    // The second half of the last step before the new picture has come: for that long the edges are torn.
    const torn = q < 0.7 && (step + 1.5) / steps >= 0.7 && eased * steps - step >= 0.5;
    const left = step < steps - 1 ? 1 : (1 - clamp(eased * steps - step)) ** 3;
    const how = scrambled(q, rows, torn, left);
    passes.draw("scramble through", SCRAMBLE_THROUGH_FRAG, onto, { Old: old, New: next }, {
      ...how, uSeed: (seed + Math.imul(step + 1, 0x9e3779b1)) >>> 0, uCount: Math.min(colors.length, MOST_BARS), ...(colors.length > 0 ? { uColors: solid(colors) } : {}),
      // A stack has one bar of each colour, or of each colour twice when there are few.
      ...(how.uBands === 0 ? { uBands: Math.max(1, colors.length < 3 ? 2 * colors.length : Math.min(colors.length, MOST_BARS)) } : {}),
    });
  },
  blocks: (passes, draw, { old, next, onto }) => {
    const step = stepOf(draw);
    const bars = draw.colors.slice(0, MOST_BARS);
    passes.draw("blocks", BLOCKS_FRAG, onto, { Old: old, New: next }, {
      uCount: bars.length, uColors: solid(bars), uEnds: bars.flatMap((_, i) => barAt(step, draw.steps, i)), uAfter: opened(step, draw.steps) ? 1 : 0,
    });
  },
};
