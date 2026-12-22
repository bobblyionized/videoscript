import type { EffectDraw } from "@videoscript/lang";
import { describe, expect, test } from "vitest";
import { DEVIATIONS, gaussian, pairsOf, stepFor, varianceAt } from "./blur.js";
import { isSound, isUntouched, neededFor, planEffects, treatmentReach } from "./effects.js";
import type { LayerTexture } from "./layer-texture.js";
import type { Rect } from "./math.js";
import { MAX_TEXTURE_SIDE } from "./raster.js";
import { MAX_PAIRS } from "./shaders/blur.frag.js";

// The arithmetic of the blur and of the effects: how wide, how far, how large. How they look is
// tested in a real browser: tests/browser/effects.spec.ts.

const shadow = (blur: number, x: number, y: number): EffectDraw => ({ kind: "shadow", values: [blur, x, y], colors: [[0, 0, 0, 1]], seed: 0 });
const glow = (radius: number): EffectDraw => ({ kind: "glow", values: [radius, 1], colors: [], seed: 0 });
const textureOf = (width: number, height: number, scale = 1, pad = 1): LayerTexture => ({ tex: {} as WebGLTexture, width, height, scale, pad });
const everything = (all: Rect): Rect => all;

/** What a blur weighs in all, and how wide it is. */
function measured(weights: readonly number[]): { sum: number; variance: number } {
  return weights.reduce(({ sum, variance }, w, i) => ({ sum: sum + (i === 0 ? w : 2 * w), variance: variance + 2 * w * i * i }), { sum: 0, variance: 0 });
}

describe("the blur", () => {
  const sigmas = [0.05, 0.2, 0.5, 0.7, 1, 1.9, 3.99, 4, 4.01, 7.9, 8.1, 16, 60, 150, 800];

  test("keeps all the light, is as wide as it is asked to be, and falls to its ends", () => {
    for (const sigma of sigmas) {
      const variance = varianceAt(sigma, stepFor(sigma));
      const weights = gaussian(variance);
      const { sum, variance: has } = measured(weights);
      expect(sum, `${sigma}`).toBeCloseTo(1, 9);
      expect(has / variance, `${sigma}`).toBeCloseTo(1, 6);
      for (let i = 1; i < weights.length; i++) expect(weights[i], `${sigma}, ${i}`).toBeLessThan(weights[i - 1]!);
      expect(weights.at(-1), `${sigma}`).toBeGreaterThan(0);
    }
  });

  test("is as wide with a halving more", () => {
    // What a point is spread by on the way: the halvings, the blur, and the spline it is spread out with.
    const whole = (sigma: number): number => {
      const step = stepFor(sigma);
      let halvings = 0;
      for (let size = 1; size < step; size *= 2) halvings += 0.75 * size * size;
      return Math.sqrt(halvings + step * step * (measured(gaussian(varianceAt(sigma, step))).variance + (step > 1 ? 1 / 3 : 0)));
    };
    for (const sigma of sigmas) expect(whole(sigma) / sigma, `${sigma}`).toBeCloseTo(1, 6);
  });

  test("is worked out at a size at which it takes few reads, and never on so few texels that they would show", () => {
    for (let sigma = 0.05; sigma < 5000; sigma *= 1.07) {
      const step = stepFor(sigma);
      expect(Number.isInteger(Math.log2(step))).toBe(true);
      if (step > 1) expect(sigma / step).toBeGreaterThanOrEqual(2);
      expect(pairsOf(gaussian(varianceAt(sigma, step))).pairs.length, `${sigma}`).toBeLessThanOrEqual(MAX_PAIRS);
    }
  });

  test("a read between two texels stands for both of them", () => {
    const weights = gaussian(6);
    const { middle, pairs } = pairsOf(weights);
    expect(middle).toBe(weights[0]);
    const apart: number[] = new Array(weights.length + 1).fill(0) as number[];
    for (const [at, weight] of pairs) {
      const i = Math.floor(at);
      apart[i]! += weight * (1 - (at - i));
      apart[i + 1]! += weight * (at - i);
    }
    weights.forEach((w, i) => i > 0 && expect(apart[i]).toBeCloseTo(w, 12));
    expect(pairsOf([1])).toEqual({ middle: 1, pairs: [] });
  });

  test("grows without a jump, also where it takes one more texel", () => {
    let before = gaussian(0.04);
    for (let v = 0.05; v < 16; v += 0.01) {
      const now = gaussian(v);
      for (let i = 0; i < now.length; i++) expect(Math.abs(now[i]! - (before[i] ?? 0)), `${v}, ${i}`).toBeLessThan(0.02);
      before = now;
    }
  });
});

describe("what a treatment takes", () => {
  test("it reaches as far as all that is done, one after the other", () => {
    expect(treatmentReach({ effects: [], blur: 0 })).toEqual([0, 0, 0, 0]);
    expect(treatmentReach({ effects: [shadow(20, 0, 20)], blur: 0 })).toEqual([30, 10, 30, 50]);
    expect(treatmentReach({ effects: [shadow(0, -30, 4)], blur: 0 })).toEqual([30, 0, 0, 4]);
    expect(treatmentReach({ effects: [shadow(20, 0, 20), glow(10)], blur: 0 })).toEqual([45, 25, 45, 65]);
    const [soft] = treatmentReach({ effects: [], blur: 10 });
    expect(soft).toBeGreaterThanOrEqual(20);
    expect(soft).toBeLessThanOrEqual(25);
  });

  test("nothing is done where nothing would show, and nothing is drawn of what is no number", () => {
    expect(isUntouched({ effects: [], blur: 0 }, 1)).toBe(true);
    expect(isUntouched({ effects: [], blur: 0.01 }, 1)).toBe(true);
    expect(isUntouched({ effects: [], blur: 0.01 }, 100)).toBe(false);
    expect(isUntouched({ effects: [shadow(0, 1, 0)], blur: 0 }, 1)).toBe(false);
    expect(isSound({ effects: [shadow(1, 2, 3)], blur: 4 })).toBe(true);
    expect(isSound({ effects: [shadow(Number.NaN, 2, 3)], blur: 4 })).toBe(false);
    expect(isSound({ effects: [{ ...shadow(1, 2, 3), colors: [[0, Number.POSITIVE_INFINITY, 0, 1]] }], blur: 4 })).toBe(false);
    expect(isSound({ effects: [], blur: Number.NaN })).toBe(false);
  });

  test("a part of what comes out needs what lies on the other side", () => {
    expect(neededFor({ x0: 100, y0: 100, x1: 200, y1: 200 }, [1, 2, 3, 4])).toEqual({ x0: 97, y0: 96, x1: 201, y1: 202 });
  });

  test("all of it: the texture and as far as each step reaches past it, on whole texels", () => {
    const plan = planEffects(textureOf(102, 102), { effects: [shadow(20, 0, 20)], blur: 10 }, everything)!;
    expect(plan).toMatchObject({ smaller: 1, scale: 1 });
    expect(plan.steps.map(({ effect }) => effect?.kind ?? "blur")).toEqual(["shadow", "blur"]);
    expect(plan.steps[0]!.part).toEqual({ x0: -30, y0: -10, x1: 132, y1: 152 });
    const reach = Math.ceil(DEVIATIONS * plan.sigma);
    expect(plan.steps[1]!.part).toEqual({ x0: -30 - reach, y0: -10 - reach, x1: 132 + reach, y1: 152 + reach });
    // The first texel is an even one and the rows are even in number, whatever the reach is.
    for (let blur = 0; blur < 9; blur += 0.37) {
      const { part } = planEffects(textureOf(33, 47), { effects: [shadow(blur, 1.3, -2.1)], blur: 0 }, everything)!.steps[0]!;
      expect([part.x0 % 2, part.y0 % 2, (part.y1 - part.y0) % 2].map(Math.abs), `${blur}`).toEqual([0, 0, 0]);
    }
  });

  test("a part of it: each step draws what the next one needs of it, and no more", () => {
    const window: Rect = { x0: 500, y0: 500, x1: 600, y1: 600 };
    const plan = planEffects(textureOf(2000, 2000), { effects: [shadow(20, 0, 20)], blur: 10 }, () => window)!;
    const reach = Math.ceil(DEVIATIONS * plan.sigma);
    expect(plan.steps[1]!.part).toEqual(window);
    expect(plan.steps[0]!.part).toEqual({ x0: 500 - reach, y0: 500 - reach, x1: 600 + reach, y1: 600 + reach });
    expect(planEffects(textureOf(2000, 2000), { effects: [], blur: 10 }, () => null)).toBeNull();
    // What is wanted lies where nothing comes out.
    expect(planEffects(textureOf(200, 200), { effects: [], blur: 10 }, () => window)).toBeNull();
  });

  test("no step draws on more than the largest texture, however far it reaches", () => {
    const side = MAX_TEXTURE_SIDE;
    const plan = planEffects(textureOf(side, 300), { effects: [shadow(400, 0, 0)], blur: 0 }, everything)!;
    expect(plan.smaller).toBe(2);
    expect(plan.scale).toBe(0.5);
    expect(plan.steps[0]!.part).toEqual({ x0: -300, y0: -300, x1: side / 2 + 300, y1: 450 });
    for (const { part } of planEffects(textureOf(side, side), { effects: [shadow(1e5, 3e4, 0), glow(500)], blur: 200 }, everything)!.steps) {
      expect(Math.max(part.x1 - part.x0, part.y1 - part.y0)).toBeLessThanOrEqual(side);
    }
  });
});
