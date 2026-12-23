import { describe, expect, test } from "vitest";
import { DEFAULT_EASE, EASINGS, evalEase } from "./easing.js";
import type { EaseSpec } from "./ir.js";

describe("easings", () => {
  test("there are 22 presets and the default is pro", () => {
    expect(Object.keys(EASINGS)).toHaveLength(24);
    expect(DEFAULT_EASE).toBe("pro");
    expect(EASINGS.pro).toEqual({ kind: "bezier", p: [0.76, 0, 0.24, 1] });
  });

  test("every preset starts at 0 and ends at 1", () => {
    for (const [name, spec] of Object.entries(EASINGS)) {
      expect(evalEase(spec, 0), name).toBeCloseTo(0, 6);
      expect(evalEase(spec, 1), name).toBeCloseTo(1, 2);
    }
  });

  test("known values", () => {
    expect(evalEase(EASINGS.linear!, 0.25)).toBeCloseTo(0.25, 6);
    expect(evalEase(EASINGS.pro!, 0.5)).toBeCloseTo(0.5, 4);
    expect(evalEase(EASINGS.arrive!, 0.5)).toBeGreaterThan(0.9);
    expect(evalEase(EASINGS.depart!, 0.5)).toBeLessThan(0.1);
    expect(evalEase(EASINGS.bounce!, 0.5)).toBeCloseTo(0.765625, 6);
    expect(evalEase(EASINGS.shakeDecay!, 0.5)).toBeCloseTo(0.92414, 4);
  });

  test("overshoot", () => {
    const peak = (s: EaseSpec) => Math.max(...Array.from({ length: 201 }, (_, i) => evalEase(s, i / 200)));
    expect(peak(EASINGS.pop!)).toBeGreaterThan(1.05);
    expect(peak(EASINGS.pop!)).toBeLessThan(1.15);
    expect(peak(EASINGS["spring.wobbly"]!)).toBeGreaterThan(1.1);
    expect(peak(EASINGS["spring.default"]!)).toBeLessThan(1.02);
  });

  test("what is thrown up slows down evenly, and what falls gets faster in the same way", () => {
    for (const t of [0, 0.1, 0.25, 0.5, 0.8, 1]) {
      expect(evalEase(EASINGS.fall!, t)).toBeCloseTo(t * t, 6);
      expect(evalEase(EASINGS.toss!, t)).toBeCloseTo(1 - (1 - t) ** 2, 6);
    }
  });

  test("anticipate dips below zero before it moves", () => {
    const low = Math.min(...Array.from({ length: 201 }, (_, i) => evalEase(EASINGS.anticipate!, i / 200)));
    expect(low).toBeLessThan(-0.02);
  });

  test("inputs outside 0..1 are clamped", () => {
    expect(evalEase(EASINGS.pro!, -3)).toBeCloseTo(0, 6);
    expect(evalEase(EASINGS.pro!, 7)).toBeCloseTo(1, 6);
  });

  test("hold stays at 0 until the very end", () => {
    expect(evalEase({ kind: "hold" }, 0.999)).toBe(0);
    expect(evalEase({ kind: "hold" }, 1)).toBe(1);
  });
});
