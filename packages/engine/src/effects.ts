/**
 * The effects: what is done to a layer after it is drawn, and before it takes
 * its place in the picture. A shadow is laid under it, its light is spread
 * around it, it is blurred.
 *
 * Each effect is a function in a table that reads one picture and draws the
 * next. How far each reaches is known to the language, which has a table of its
 * own (`EFFECTS` there), so the room that all of them take can be worked out
 * before any is drawn: `planEffects` does that, and `runEffects` draws them.
 *
 * All of it happens on the texels of the texture that the layer is drawn from.
 * What an effect leaves alone is copied texel for texel, and stays as sharp as
 * it was.
 *
 * A pattern is the first thing that is done to a layer: what is there of it
 * until then is the mask that the pattern fills (patterns.ts).
 */
import { EFFECTS, neededBy, reachOfEffects, sidesOf, type EffectDraw, type EffectKind, type RGBA, type Sides } from "@videoscript/lang";
import { DEVIATIONS, common, isEmpty, soften } from "./blur.js";
import type { LayerTexture } from "./layer-texture.js";
import type { Reach, Rect } from "./math.js";
import type { Lent, Passes, Stage } from "./passes.js";
import { drawPattern, type Filling } from "./patterns.js";
import { MAX_TEXTURE_SIDE } from "./raster.js";
import { BLURRED_FRAG, GATHER_FRAG } from "./shaders/blur.frag.js";
import { GLOW_FRAG, SHADOW_FRAG } from "./shaders/effects.frag.js";
import { TREATMENTS, type Asked, type Sheet } from "./treatments.js";

/** The deviation of the Gaussian that `blur 1px` is. At twice the radius an edge has faded out, but for the last of its 255 steps. */
const BLUR = 0.8;
/** A blur by less than this, in texels, is none. */
const LEAST = 0.05;
/** No step draws on more than this. A blur that is worked out at full size needs a few texels more on each side. */
const MOST = MAX_TEXTURE_SIDE - 32;

/** The deviations of the three blurs that a glow of radius 1 is made of, and how much each of them counts. */
const HALO: readonly (readonly [sigma: number, weight: number])[] = [[0.05, 0.6], [0.13, 0.12], [0.5, 1.2]];

const premultiplied = ([r, g, b, a]: RGBA): number[] => [r * a, g * a, b * a, a];
const lightOf = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** Where one picture begins on another, in texels. */
const cornerIn = (on: Stage, stage: Stage): [number, number] => [stage.x - on.x, stage.y - on.y];
const partOf = ({ x, y, width, height }: Stage, dx = 0, dy = 0): Rect => ({ x0: x + dx, y0: y + dy, x1: x + width + dx, y1: y + height + dy });

const RUN: Record<EffectKind, (passes: Passes, asked: Asked, sheet: Sheet) => void> = {
  ...TREATMENTS,
  shadow: (passes, { values, colors }, { source, onto, scale }) => {
    const [blur = 0, dx = 0, dy = 0] = values;
    const [x, y] = [dx * scale, dy * scale];
    // A browser's shadow, and so that of every design tool, is a Gaussian of half its blur.
    const soft = soften(passes, source, (blur / 2) * scale, partOf(onto, -x, -y));
    const [left, top] = cornerIn(onto, soft);
    passes.draw("shadow", SHADOW_FRAG, onto, { Source: source, Soft: soft }, {
      uCorner: cornerIn(source, onto), uSoftCorner: [left + x, top + y], uStep: soft.step, uColor: premultiplied(colors[0] ?? [0, 0, 0, 1]),
    });
    passes.giveBack(soft);
  },
  glow: (passes, { values, colors }, { source, onto, scale }) => {
    const [radius = 0, strength = 1] = values;
    const [color] = colors;
    const of = color === undefined ? "bright" : { color: [lightOf(color[0]), lightOf(color[1]), lightOf(color[2])] as const };
    const softs = HALO.map(([sigma]) => soften(passes, source, sigma * radius * scale, partOf(onto), of));
    passes.draw("glow", GLOW_FRAG, onto, { Source: source, ...Object.fromEntries(softs.map((soft, i) => [`Soft${i}`, soft])) }, {
      uCorner: cornerIn(source, onto), uSofts: softs.flatMap((soft) => [...cornerIn(onto, soft), soft.step]),
      uWeights: HALO.map(([, weight]) => weight * strength * (color?.[3] ?? 1)), uBehind: color === undefined ? 0 : 1,
    });
    passes.giveBack(...softs);
  },
};

/** What is to be done to a layer: a pattern that fills it, its effects, and then its blur, in the layer's own pixels. */
export interface Treatment {
  filling?: Filling | null;
  effects: readonly EffectDraw[];
  blur: number;
}

/** A texture that something is to be done to. */
export interface Subject {
  texture: LayerTexture;
  /** Where the layer's box lies on it, in its texels. What has rows or a grid lays it by that. */
  box: Rect;
  /** It is a whole frame: there is nothing past its edges, and nothing is to be missing at them. */
  whole?: true;
  /** So many texels for one of the texture's there are to be at least, each way: a texture has a largest size, and a pattern is as sharp as it is drawn. */
  finer?: number;
}

/** One thing that is done, and the part of the layer's texels that it draws. */
interface Step {
  does: EffectDraw | Filling | "blur";
  part: Rect;
}

/** What that takes. */
export interface Plan {
  steps: Step[];
  /**
   * How many times smaller the layer's texture is made before anything else, because it would be too large with all that is
   * done to it. Less than 1 when more texels are wanted than it has. The parts are counted in the texels it has then.
   */
  smaller: number;
  /** How many of those there are to a pixel of the layer. */
  scale: number;
  /** The deviation of the blur, in them. */
  sigma: number;
  /** The layer's box, in them. */
  box: Rect;
}

const soundFilling = (filling: Filling | null | undefined): boolean =>
  !filling || (Object.values(filling.paint.values).every(Number.isFinite) && [...filling.paint.colors, ...(filling.stroke ? [filling.stroke] : [])].every((color) => color.every(Number.isFinite)));
/** False when a number in it is none. There is no picture of that to draw. */
export const isSound = ({ filling, effects, blur }: Treatment): boolean =>
  Number.isFinite(blur) && soundFilling(filling) && effects.every(({ values, colors }) => values.every(Number.isFinite) && colors.every((color) => color.every(Number.isFinite)));

/** What a pencil has no line for: it would draw a streak or a fringe as more edges, and grain as dirt. */
const NO_LINE: ReadonlySet<EffectKind> = new Set(["zoomblur", "rgbsplit", "grit"]);
/** The effects that a storyboard shows. */
export const sketched = (effects: readonly EffectDraw[]): readonly EffectDraw[] => effects.filter(({ kind }) => !NO_LINE.has(kind));

/** True when nothing is to be done to a layer whose texture has so many texels to its pixels. */
export const isUntouched = ({ filling, effects, blur }: Treatment, scale: number): boolean => !filling && effects.length === 0 && !(BLUR * blur * scale >= LEAST);

const reaching = (r: Rect, [left, top, right, bottom]: Reach): Rect => ({ x0: r.x0 - left, y0: r.y0 - top, x1: r.x1 + right, y1: r.y1 + bottom });
/** What has to be there of a picture for a part of what comes out: something that puts it 10 px to the right needs what lies 10 px to the left. */
export const neededFor = (part: Rect, [left, top, right, bottom]: Reach): Rect => reaching(part, [right, bottom, left, top]);
/** The same for an effect on what there is of a layer, `all`; its box and the rest are in the picture's texels, so many to a pixel of the layer. */
function neededIn(part: Rect, effect: EffectDraw, all: Rect, box: Rect, scale = 1): Rect {
  const [x, y] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  const { left, top, right, bottom } = neededBy(effect, fromMiddle(part, box, scale), fromMiddle(all, box, scale));
  return { x0: x - left * scale, y0: y - top * scale, x1: x + right * scale, y1: y + bottom * scale };
}

/**
 * As a part of whole texels that begins with an even one and has an even number
 * of rows. In a coarser level two texels are one, and they have to be the same
 * two as before; what the GPU draws has its bottom row first.
 */
function onTexels(r: Rect): Rect {
  const [x0, y0] = [2 * Math.floor(r.x0 / 2), 2 * Math.floor(r.y0 / 2)];
  return { x0, y0, x1: Math.ceil(r.x1), y1: y0 + 2 * Math.ceil((r.y1 - y0) / 2) };
}

/** How far a part goes from the middle of a box to each side. */
const fromMiddle = (part: Rect, box: Rect, scale = 1): Sides => {
  const [x, y] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  return { left: (x - part.x0) / scale, top: (y - part.y0) / scale, right: (part.x1 - x) / scale, bottom: (part.y1 - y) / scale };
};

/** How far a treatment reaches past what there is of a layer, `all`, to each side. `box` is the layer's own; everything is in its pixels. */
export function treatmentReach({ effects, blur }: Treatment, all: Rect, box: Rect): Reach {
  const soft = DEVIATIONS * BLUR * blur;
  const [left, top, right, bottom] = reachOfEffects(effects, fromMiddle(all, box));
  return [left + soft, top + soft, right + soft, bottom + soft];
}

/** What there has to be of a layer for a part of what a treatment makes of it. The rest is as for `treatmentReach`. */
export function treatmentNeeds({ effects, blur }: Treatment, all: Rect, box: Rect, part: Rect): Rect {
  const alls = [all];
  for (const { kind, values } of effects) alls.push(reaching(alls[alls.length - 1]!, sidesOf(EFFECTS[kind].reach(values, fromMiddle(alls[alls.length - 1]!, box)))));
  const soft = DEVIATIONS * BLUR * blur;
  return effects.reduceRight((need, effect, i) => neededIn(need, effect, alls[i]!, box), neededFor(part, [soft, soft, soft, soft]));
}

/**
 * Works out what a treatment takes on a texture. `wanted` is given all that
 * comes out of it, in the texture's texels, and how many texels it has to a
 * pixel of the layer. It says which part of that is wanted; `null` for nothing.
 */
export function planEffects({ texture, box: own, whole, finer = 1 }: Subject, { filling, effects, blur }: Treatment, wanted: (all: Rect, scale: number) => Rect | null): Plan | null {
  for (let smaller = 2 ** -Math.max(0, Math.ceil(Math.log2(finer))); ; smaller *= 2) {
    const scale = texture.scale / smaller;
    const sigma = BLUR * blur * scale;
    const box: Rect = { x0: own.x0 / smaller, y0: own.y0 / smaller, x1: own.x1 / smaller, y1: own.y1 / smaller };

    // All that comes out of each step, from the first to the last; and then from the last to the first, what the one after it needs of that.
    let all: Rect = { x0: 0, y0: 0, x1: Math.ceil(texture.width / smaller), y1: Math.ceil(texture.height / smaller) };
    const todo: { does: Step["does"]; needs: (part: Rect) => Rect }[] = [];
    const outs: Rect[] = [];
    const add = (does: Step["does"], sides: Reach, needs?: (part: Rect) => Rect): void => {
      const reach = sides.map((side) => (whole ? 0 : Math.ceil(side))) as [number, number, number, number];
      todo.push({ does, needs: needs ?? ((part) => neededFor(part, reach)) });
      outs.push((all = reaching(all, reach)));
    };
    if (filling) add(filling, [0, 0, 0, 0]);
    for (const effect of effects) {
      const [left, top, right, bottom] = sidesOf(EFFECTS[effect.kind].reach(effect.values, fromMiddle(all, box, scale)));
      const before = all;
      // One that says what it needs reads between the texels, so it takes one more all round.
      const needs = EFFECTS[effect.kind].needs && ((part: Rect): Rect => reaching(neededIn(part, effect, before, box, scale), [1, 1, 1, 1]));
      add(effect, [left * scale, top * scale, right * scale, bottom * scale], needs);
    }
    const soft = DEVIATIONS * sigma;
    if (sigma >= LEAST) add("blur", [soft, soft, soft, soft]);
    const part = wanted({ x0: all.x0 * smaller, y0: all.y0 * smaller, x1: all.x1 * smaller, y1: all.y1 * smaller }, scale);
    if (!part) return null;
    let need: Rect = { x0: part.x0 / smaller, y0: part.y0 / smaller, x1: part.x1 / smaller, y1: part.y1 / smaller };
    const steps: Plan["steps"] = [];
    for (let i = todo.length - 1; i >= 0; i--) {
      const out = common(need, outs[i]!);
      if (isEmpty(out)) return null;
      steps.unshift({ does: todo[i]!.does, part: onTexels(out) });
      need = todo[i]!.needs(out);
    }
    if (steps.every(({ part: { x0, y0, x1, y1 } }) => x1 - x0 <= MOST && y1 - y0 <= MOST)) return { steps, smaller, scale, sigma, box };
  }
}

/** Draws what was planned for a texture. What comes out lies in a target of its own, which whoever asked for it gives back. */
export function runEffects(passes: Passes, { texture, whole }: Subject, { steps, smaller, scale, sigma, box }: Plan): Lent {
  let lent: Lent | null = null;
  let source: Stage = { tex: texture.tex, width: texture.width, height: texture.height, x: 0, y: 0, step: 1, ...(texture.drawn ? { drawn: texture.drawn } : {}) };
  const next = (stage: Lent): void => {
    if (lent) passes.giveBack(lent);
    source = lent = stage;
  };
  for (let times = 1; times < smaller; times *= 2) {
    const half = passes.lend({ x: 0, y: 0, width: Math.ceil(source.width / 2), height: Math.ceil(source.height / 2) });
    passes.draw("gather", GATHER_FRAG, half, { Source: source }, { uStep: 2, uApart: 0.5, uCorner: [0, 0], uLight: 0 });
    next(half);
  }
  for (const { does, part } of steps) {
    const stage = passes.lend({ x: part.x0, y: part.y0, width: part.x1 - part.x0, height: part.y1 - part.y0 });
    if (does !== "blur") {
      const sheet: Sheet = { source, onto: stage, scale, box, ...(whole && { whole }) };
      if ("paint" in does) drawPattern(passes, does, sheet, Math.min(1, smaller));
      else RUN[does.kind](passes, does, sheet);
    } else {
      const soft = soften(passes, source, sigma, part);
      passes.draw("blurred", BLURRED_FRAG, stage, { Soft: soft }, { uSoftCorner: cornerIn(stage, soft), uStep: soft.step });
      passes.giveBack(soft);
    }
    next(stage);
  }
  if (!lent) throw new Error("there is nothing to be done to this layer");
  return lent;
}
