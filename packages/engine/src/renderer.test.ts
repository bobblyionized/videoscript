import { identity, type DrawLayer, type FinishDraw } from "@videoscript/lang";
import { describe, expect, test } from "vitest";
import {
  ENGINE_VERSION, PASSES, QUALITY_BOARD, QUALITY_FINAL, QUALITY_PLAY, anchored, finishUniforms, outputSize, sketchReach, textureBox,
} from "./renderer.js";
import type { LayerTexture } from "./layer-texture.js";

// Only the parts of the renderer that need no GPU are tested here. Everything that
// draws is tested in a real browser: tests/browser/renderer.spec.ts.

const neutral: FinishDraw = {
  exposure: 0, contrast: 1, saturation: 1, temperature: 0, vignette: 0, grain: 0, rgbsplit: 0, flash: 0, flashColor: [1, 1, 1], seed: 0,
};

describe("quality", () => {
  test("presets", () => {
    expect(QUALITY_FINAL).toEqual({ scale: 1, blurTaps: 12, grain: true, look: "normal" });
    expect(QUALITY_PLAY).toEqual({ scale: 0.5, blurTaps: 1, grain: false, look: "normal" });
    expect(QUALITY_BOARD).toEqual({ scale: 0.5, blurTaps: 1, grain: false, look: "sketch" });
    expect(ENGINE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test("the canvas is the frame times the quality scale", () => {
    expect(outputSize(1080, 1920, 1)).toEqual({ width: 1080, height: 1920 });
    expect(outputSize(1080, 1920, 0.5)).toEqual({ width: 540, height: 960 });
    expect(outputSize(1081, 1921, 0.5)).toEqual({ width: 541, height: 961 });
    expect(outputSize(200, 200, 2)).toEqual({ width: 400, height: 400 });
  });

  test("a scale that makes no sense means full size, and a canvas is never empty", () => {
    for (const scale of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(outputSize(200, 100, scale)).toEqual({ width: 200, height: 100 });
    }
    expect(outputSize(0, 0, 1)).toEqual({ width: 1, height: 1 });
    expect(outputSize(Number.NaN, 100, 1)).toEqual({ width: 1, height: 100 });
    expect(outputSize(3, 3, 0.01)).toEqual({ width: 1, height: 1 });
  });

  test("a canvas past the GPU's limit shrinks with its shape kept", () => {
    expect(outputSize(20000, 10000, 1, 16384)).toEqual({ width: 16384, height: 8192 });
    expect(outputSize(1080, 1920, 1, 16384)).toEqual({ width: 1080, height: 1920 });
  });
});

describe("sketchReach", () => {
  test("a line is as thick for its frame at every size, and never thinner than a pixel", () => {
    expect([540, 960, 1080, 1920].map(sketchReach)).toEqual([2, 4, 4, 7]);
    expect([100, 270, 1, 0].map(sketchReach)).toEqual([1, 1, 1, 1]);
    expect(sketchReach(Number.NaN)).toBe(1);
  });
});

describe("passes", () => {
  test("layers are drawn into the scene target, then one finish pass goes to the canvas", () => {
    expect(PASSES.map((p) => [p.name, p.into])).toEqual([["layers", "scene"], ["finish", "canvas"]]);
    for (const pass of PASSES) {
      expect(pass.vert.startsWith("#version 300 es")).toBe(true);
      expect(pass.frag.startsWith("#version 300 es")).toBe(true);
    }
  });
});

describe("finishUniforms", () => {
  test("a neutral finish", () => {
    expect(finishUniforms(neutral, QUALITY_FINAL, 1)).toEqual({
      split: 0, gain: 1, temperature: 0, contrast: 1, saturation: 1, vignette: 0, flash: [1, 1, 1, 0], grain: 0, seed: 0,
    });
  });

  test("exposure is in stops", () => {
    expect(finishUniforms({ ...neutral, exposure: 1 }, QUALITY_FINAL, 1).gain).toBeCloseTo(2, 12);
    expect(finishUniforms({ ...neutral, exposure: -2 }, QUALITY_FINAL, 1).gain).toBeCloseTo(0.25, 12);
  });

  test("the rgb split is in frame pixels, so it shrinks with the output", () => {
    expect(finishUniforms({ ...neutral, rgbsplit: 4 }, QUALITY_FINAL, 1).split).toBe(4);
    expect(finishUniforms({ ...neutral, rgbsplit: 4 }, QUALITY_PLAY, 0.5).split).toBe(2);
    expect(finishUniforms({ ...neutral, rgbsplit: -3 }, QUALITY_FINAL, 1).split).toBe(-3);
  });

  test("grain only at a quality that asks for it", () => {
    expect(finishUniforms({ ...neutral, grain: 0.3 }, QUALITY_FINAL, 1).grain).toBe(0.3);
    expect(finishUniforms({ ...neutral, grain: 0.3 }, QUALITY_PLAY, 0.5).grain).toBe(0);
  });

  test("the seed is a whole number", () => {
    expect(finishUniforms({ ...neutral, seed: 41 }, QUALITY_FINAL, 1).seed).toBe(41);
    expect(finishUniforms({ ...neutral, seed: 41.6 }, QUALITY_FINAL, 1).seed).toBe(42);
    expect(Number.isInteger(finishUniforms({ ...neutral, seed: 1e12 }, QUALITY_FINAL, 1).seed)).toBe(true);
  });

  test("flash carries its colour and its amount", () => {
    expect(finishUniforms({ ...neutral, flash: 0.5, flashColor: [1, 0, 0.25] }, QUALITY_FINAL, 1).flash).toEqual([1, 0, 0.25, 0.5]);
  });

  test("out-of-range values are clamped", () => {
    const u = finishUniforms(
      { ...neutral, exposure: 1e6, contrast: -1, saturation: -2, temperature: 9, vignette: 4, grain: 7, flash: 3, flashColor: [2, -1, 0.5] },
      QUALITY_FINAL, 1,
    );
    expect(Number.isFinite(u.gain)).toBe(true);
    expect(u).toMatchObject({ contrast: 0, saturation: 0, temperature: 1, vignette: 1, grain: 1, flash: [1, 0, 0.5, 1] });
    expect(finishUniforms({ ...neutral, temperature: -9 }, QUALITY_FINAL, 1).temperature).toBe(-1);
  });

  test("values that are not numbers fall back to neutral", () => {
    const nan = Number.NaN;
    const u = finishUniforms(
      { exposure: nan, contrast: nan, saturation: nan, temperature: nan, vignette: nan, grain: nan, rgbsplit: nan, flash: nan, flashColor: [nan, nan, nan], seed: nan },
      QUALITY_FINAL, nan,
    );
    expect(u).toEqual(finishUniforms(neutral, QUALITY_FINAL, 1));
  });
});

describe("a texture's box", () => {
  const texture = (over: Partial<LayerTexture> = {}): LayerTexture => ({ tex: {} as WebGLTexture, width: 104, height: 54, scale: 1, pad: 2, ...over });

  test("is what the texture holds inside its margin, at its scale", () => {
    expect(textureBox(texture())).toEqual({ width: 100, height: 50 });
    expect(textureBox(texture({ scale: 2 }))).toEqual({ width: 50, height: 25 });
    expect(textureBox(texture({ pad: 0 }))).toEqual({ width: 104, height: 54 });
  });

  test("is the box the texture carries, when it carries one", () => {
    // 70.6 px at a scale of the square root of two is 99.85 texels, held in 100: without the box it would read as 70.71.
    const measured = texture({ scale: Math.SQRT2, box: { width: 70.6, height: 35.2 } });
    expect(textureBox(measured)).toEqual({ width: 70.6, height: 35.2 });
    expect(textureBox(texture({ scale: Math.SQRT2 })).width).toBeCloseTo(70.71, 2);
  });

  test("a text is anchored by that box, exactly", () => {
    const m = identity();
    const layer = (ax: number, ay: number): DrawLayer => ({
      id: "t", kind: "text", opacity: 1, blend: "normal", shape: null, fill: null, stroke: null, trim: null,
      text: null, source: null, picture: null, effects: [], blur: 0, defocus: null, mask: null, width: 0, height: 0, ax, ay, model: m, open: m, close: m, fixed: false, depth: 0,
    });
    // Layer pixels straight onto output pixels, the box's corner at (300, 200).
    const h = [1, 0, 300, 0, 1, 200, 0, 0, 1];
    const measured = texture({ scale: Math.SQRT2, box: { width: 70.6, height: 35.2 } });
    expect(anchored(h, layer(0, 0), measured)).toEqual(h);
    expect(anchored(h, layer(1, 1), measured)).toEqual([1, 0, 300 - 70.6, 0, 1, 200 - 35.2, 0, 0, 1]);
    expect(anchored(h, layer(0.5, 0.25), measured)).toEqual([1, 0, 300 - 35.3, 0, 1, 200 - 8.8, 0, 0, 1]);
    // Without a box it falls back on the texture's size.
    expect(anchored(h, layer(1, 0), texture())).toEqual([1, 0, 200, 0, 1, 200, 0, 0, 1]);
  });
});
