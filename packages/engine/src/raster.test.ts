import { identity, translation, type DrawLayer, type EffectDraw, type Paint, type RGBA, type Stroke } from "@videoscript/lang";
import { strokeOf } from "@videoscript/lang/testing";
import { describe, expect, test } from "vitest";
import { madeUp, thinness, type Letters } from "./letters.js";
import { MAX_TEXTURE_SIDE, contentBox, contentKey, gridShift, rasterScale, rasterSize, scaleStep, spill } from "./raster.js";

// Only the parts of the rasterizer that need no canvas are tested here: what a layer's
// texture is keyed by, how large it is, and how much margin it needs. Everything that
// draws is tested in a real browser: tests/browser/raster.spec.ts.

const WHITE: RGBA = [1, 1, 1, 1];
const BLACK: RGBA = [0, 0, 0, 1];

/** A 100x100 white rect layer, with whatever is given changed. */
function layerOf(over: Partial<DrawLayer> = {}): DrawLayer {
  const m = identity();
  return {
    id: "a", kind: "shape", opacity: 1, blend: "normal",
    shape: { kind: "rect", w: 100, h: 100, radius: 0 }, fill: { kind: "solid", color: WHITE }, stroke: null, trim: null, wobble: null, edges: null,
    paintBox: null, source: null, picture: null, effects: [], blur: 0, defocus: null, mask: null, width: 100, height: 100, ax: 0.5, ay: 0.5, model: m, open: m, close: m, fixed: false, depth: 0, thing: null,
    ...over,
  };
}

const star = (): Partial<DrawLayer> => ({ shape: { kind: "star", points: 5, r: 50, inner: 20 } });

test("scale steps", () => {
  expect(scaleStep(1, 100, 100)).toBeCloseTo(1, 6);
  expect(scaleStep(1.2, 100, 100)).toBeCloseTo(Math.SQRT2, 6);
  expect(scaleStep(0.3, 100, 100)).toBeCloseTo(0.353553, 5);
  expect(scaleStep(8, 1000, 1000)).toBeCloseTo(4, 6);          // 8000 px would pass the 4096 cap
});

test("contentKey ignores placement", () => {
  const a = layerOf();
  const b = layerOf({ id: "b", model: translation(300, 40, 90), open: translation(1, 2, 3), close: translation(4, 5, 6), opacity: 0.25, depth: 812, blend: "add", ax: 0, ay: 1 });
  expect(contentKey(b)).toBe(contentKey(a));
});

describe("scaleStep", () => {
  test("every step is a whole power of the square root of two", () => {
    for (const onScreen of [0.02, 0.1, 0.37, 0.5, 0.71, 1, 1.01, 1.5, 2, 2.9, 5, 17, 100]) {
      const step = scaleStep(onScreen, 10, 10);
      expect(step, `for ${onScreen}`).toBeGreaterThanOrEqual(onScreen * 0.99);
      expect(step, `for ${onScreen}`).toBeLessThan(onScreen * Math.SQRT2 * 1.01);
      const exponent = 2 * Math.log2(step);
      expect(Math.abs(exponent - Math.round(exponent)), `for ${onScreen}`).toBeLessThan(1e-9);
    }
  });

  test("whole powers of two are exact, so a layer at 100% or 200% maps texel to pixel", () => {
    expect(scaleStep(1, 100, 100)).toBe(1);
    expect(scaleStep(2, 100, 100)).toBe(2);
    expect(scaleStep(0.5, 100, 100)).toBe(0.5);
    expect(scaleStep(0.25, 100, 100)).toBe(0.25);
  });

  test("rounding noise above a step does not buy the next step", () => {
    expect(scaleStep(1 + 1e-9, 100, 100)).toBe(1);
    expect(scaleStep(1.0005, 100, 100)).toBe(1);
    expect(scaleStep(2.0000001, 100, 100)).toBe(2);
    expect(scaleStep(0.5000001, 100, 100)).toBe(0.5);
    // But a real difference does.
    expect(scaleStep(1.01, 100, 100)).toBeCloseTo(Math.SQRT2, 9);
  });

  test("the cap is on the longer side", () => {
    expect(scaleStep(8, 1000, 10)).toBe(4);
    expect(scaleStep(8, 10, 1000)).toBe(4);
    expect(scaleStep(1, 4096, 4096)).toBe(1);
    // 4097 px no longer fits at 1.
    expect(scaleStep(1, 4097, 100)).toBeCloseTo(Math.SQRT1_2, 9);
    expect(scaleStep(1, 8000, 6000)).toBe(0.5);
    for (const [w, h] of [[1000, 1000], [8000, 6000], [5, 300000], [4096, 1]] as const) {
      expect(Math.max(w, h) * scaleStep(1000, w, h)).toBeLessThanOrEqual(MAX_TEXTURE_SIDE);
    }
  });

  test("a layer shown very small is still rasterized at a sixty-fourth of its size", () => {
    expect(scaleStep(0.001, 100, 100)).toBe(1 / 64);
    expect(scaleStep(1e-12, 100, 100)).toBe(1 / 64);
    // Unless even that is too large for a texture.
    expect(scaleStep(0.001, 1e6, 1e6) * 1e6).toBeLessThanOrEqual(MAX_TEXTURE_SIDE);
  });

  test("a scale that is not a positive number means the layer's own resolution", () => {
    for (const bad of [0, -2, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(scaleStep(bad, 100, 100), `for ${bad}`).toBe(1);
    }
  });

  test("a box that is not a positive size puts no cap on the step, which still stays finite", () => {
    for (const side of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(scaleStep(2, side, side), `for ${side}`).toBe(2);
      const step = scaleStep(1e300, side, side);
      expect(Number.isFinite(step) && step > 0, `for ${side}`).toBe(true);
      expect(step, `for ${side}`).toBeLessThanOrEqual(MAX_TEXTURE_SIDE);
    }
  });
});

describe("contentKey", () => {
  test("a pattern is no part of it: what it fills is drawn once, whatever becomes of the pattern", () => {
    const rings = (light: number, phase = 0): Paint<RGBA> => ({ kind: "rings", colors: [BLACK, [light, light, light, 1]], values: { gap: 40, width: 0.5, phase, x: 0.5, y: 0.5 } });
    const base = contentKey(layerOf({ fill: rings(1) }));
    expect(contentKey(layerOf({ fill: rings(1, 0.3), paintBox: { x: 3, y: 4, w: 500, h: 600 } }))).toBe(base);
    expect(contentKey(layerOf({ fill: rings(0.2) }))).toBe(base);
    expect(contentKey(layerOf({ fill: { kind: "dots", colors: [WHITE, WHITE], values: { gap: 40, size: 0.5, angle: 0, fade: 0 } } }))).toBe(base);
    expect(contentKey(layerOf())).not.toBe(base);
    expect(contentKey(layerOf({ fill: rings(1), stroke: strokeOf(BLACK, 4) }))).not.toBe(base);
    // Small light letters are drawn a little stronger, by how light the pattern is.
    const letters = (light: number): string => contentKey(layerOf({ kind: "text", shape: { kind: "glyphs", size: 30, w: 100, h: 100, glyphs: [{ g: "a", x: 0, y: 80 }] }, fill: rings(light) }));
    expect(letters(0.61)).toBe(letters(0.6));
    expect(letters(0.2)).not.toBe(letters(1));
  });

  test("everything that changes what is drawn changes the key", () => {
    const base = contentKey(layerOf());
    const changed: Record<string, Partial<DrawLayer>> = {
      kind: { kind: "backdrop" },
      "shape size": { shape: { kind: "rect", w: 100, h: 101, radius: 0 } },
      "shape radius": { shape: { kind: "rect", w: 100, h: 100, radius: 8 } },
      "shape kind": { shape: { kind: "ellipse", w: 100, h: 100 } },
      "fill colour": { fill: { kind: "solid", color: [1, 1, 0.99, 1] } },
      "fill alpha": { fill: { kind: "solid", color: [1, 1, 1, 0.5] } },
      "fill kind": { fill: { kind: "radial", stops: [{ at: 0, color: WHITE }, { at: 1, color: BLACK }], values: { x: 0.5, y: 0.5, r: 0.5 } } },
      "no fill": { fill: null },
      stroke: { stroke: strokeOf(BLACK, 4) },
      trim: { trim: [0, 0.5] },
      wobble: { wobble: { amount: 4, size: 120, seed: 1 } },
      "another drawing of it": { wobble: { amount: 4, size: 120, seed: 2 } },
      letters: { shape: { kind: "glyphs", size: 40, w: 100, h: 100, glyphs: [{ g: "a", x: 0, y: 60 }] } },
      source: { source: "badge" },
      width: { width: 120 },
      height: { height: 80 },
    };
    const keys = new Set([base]);
    for (const [name, over] of Object.entries(changed)) {
      const key = contentKey(layerOf(over));
      expect(key, name).not.toBe(base);
      keys.add(key);
    }
    expect(keys.size).toBe(Object.keys(changed).length + 1);
  });

  test("a dash, a stroke width and a gradient angle are all part of it", () => {
    const stroked = (width: number, dash: number[] | null) => contentKey(layerOf({ stroke: strokeOf(BLACK, width, { dash }) }));
    expect(stroked(4, null)).not.toBe(stroked(5, null));
    expect(stroked(4, [20, 20])).not.toBe(stroked(4, null));
    expect(stroked(4, [20, 20])).not.toBe(stroked(4, [20, 10]));
    const drawn = (over: Partial<Stroke<RGBA>>) => contentKey(layerOf({ stroke: strokeOf(BLACK, 4, over) }));
    expect(new Set([drawn({}), drawn({ cap: "round" }), drawn({ cap: "square" }), drawn({ join: "round" }), drawn({ taper: [0.2, 0] })]).size).toBe(5);
    const linear = (angle: number) => contentKey(layerOf({ fill: { kind: "linear", stops: [{ at: 0, color: WHITE }, { at: 1, color: BLACK }], values: { angle } } }));
    expect(linear(0)).not.toBe(linear(90));
  });

  test("the same content written twice has the same key", () => {
    const one = layerOf({ stroke: strokeOf(BLACK, 4, { dash: [6, 2] }), trim: [0.1, 0.9] });
    const two = layerOf({ trim: [0.1, 0.9], stroke: { taper: null, join: "miter", cap: "butt", dash: [6, 2], width: 4, color: [0, 0, 0, 1] } });
    expect(contentKey(two)).toBe(contentKey(one));
    // Differences below a millionth are not differences.
    expect(contentKey(layerOf({ width: 100.0000001 }))).toBe(contentKey(layerOf()));
  });
});

describe("contentBox", () => {
  test("a shape and a backdrop are drawn in their box", () => {
    expect(contentBox(layerOf())).toEqual({ width: 100, height: 100 });
    expect(contentBox(layerOf({ kind: "backdrop", shape: null, width: 1080, height: 1920 }))).toEqual({ width: 1080, height: 1920 });
  });

  test("a stroked line has a box with no height, and is still drawn", () => {
    const line = layerOf({ shape: { kind: "line", x1: 0, y1: 0, x2: 160, y2: 0 }, width: 160, height: 0, stroke: strokeOf(WHITE, 10) });
    expect(contentBox(line)).toEqual({ width: 160, height: 0 });
    // Without its stroke there is nothing to see.
    expect(contentBox({ ...line, stroke: null })).toBeNull();
  });

  test("a layer with nothing to draw has no box", () => {
    const none: Record<string, Partial<DrawLayer>> = {
      "an empty box": { shape: { kind: "rect", w: 0, h: 0, radius: 0 }, width: 0, height: 0 },
      "no width": { width: 0 },
      "a negative size": { width: -10 },
      "a size that is not a number": { height: Number.NaN },
      "an infinite size": { width: Number.POSITIVE_INFINITY },
      "no shape": { shape: null },
      "no fill and no stroke": { fill: null },
      "a fill with no alpha": { fill: { kind: "solid", color: [1, 1, 1, 0] } },
      "a stroke with no width": { fill: null, stroke: strokeOf(WHITE, 0) },
      "a stroke with no alpha": { fill: null, stroke: strokeOf([1, 1, 1, 0], 4) },
      "a stroke whose width is not a number": { fill: null, stroke: strokeOf(WHITE, Number.NaN) },
      "an empty trim": { trim: [0.4, 0.4] },
      "a backdrop with no fill": { kind: "backdrop", shape: null, fill: null },
    };
    for (const [name, over] of Object.entries(none)) expect(contentBox(layerOf(over)), name).toBeNull();
  });
});

describe("contentBox of images and text", () => {
  const image = (over: Partial<DrawLayer> = {}) => layerOf({ kind: "image", shape: null, fill: null, source: "badge", width: 640, height: 480, ...over });
  /** Two letters 60 px wide in a box 120 px by 60: a square on the baseline, and one that hangs 100 units out of its place on the left and under it. */
  const OUTLINES = { h: "M0 0L600 0L600-700L0-700Z", j: "M-100 200L500 200L500-700L-100-700Z" };
  const letters = (over: Partial<Letters> = {}): Letters => ({ kind: "glyphs", size: 100, w: 120, h: 120, glyphs: [{ g: "h", x: 0, y: 95 }, { g: "h", x: 60, y: 95 }], ...over });
  const text = (over: Partial<Letters> = {}, layer: Partial<DrawLayer> = {}) => layerOf({ kind: "text", shape: letters(over), width: over.w ?? 120, height: over.h ?? 120, ...layer });

  test("an image is drawn in its box, whether or not its file can be had", () => {
    expect(contentBox(image())).toEqual({ width: 640, height: 480 });
    expect(contentBox(image({ source: "missing:badge", width: 400, height: 400 }))).toEqual({ width: 400, height: 400 });
  });

  test("an image with no source or no area has no box", () => {
    expect(contentBox(image({ source: null }))).toBeNull();
    expect(contentBox(image({ width: 0 }))).toBeNull();
    expect(contentBox(image({ height: 0 }))).toBeNull();
    expect(contentBox(image({ width: -640 }))).toBeNull();
    expect(contentBox(image({ height: Number.NaN }))).toBeNull();
  });

  test("a text is drawn in the box that the compiler gives it", () => {
    expect(contentBox(text())).toEqual({ width: 120, height: 120 });
    // All stroke: hollow letters.
    expect(contentBox(text({}, { fill: null, stroke: strokeOf(BLACK, 2) }))).toEqual({ width: 120, height: 120 });
    // And letters whose outline is on its way.
    expect(contentBox(text({}, { stroke: strokeOf(BLACK, 2), trim: [0, 0.5] }))).toEqual({ width: 120, height: 120 });
  });

  test("a text with nothing to show has no box", () => {
    const clear = { kind: "solid", color: [1, 1, 1, 0] as RGBA } as const;
    const none: Record<string, DrawLayer> = {
      "no letters": text({ glyphs: [] }),
      "no shape": text({}, { shape: null }),
      "a size of zero": text({ size: 0 }),
      "a size that is not a number": text({ size: Number.NaN }),
      "a box that is not a number": text({ w: Number.NaN }),
      "no colour and no stroke": text({}, { fill: clear }),
      "no colour and a stroke with no width": text({}, { fill: clear, stroke: strokeOf(BLACK, 0) }),
      // What is trimmed is lines and is not filled.
      "a trim, and no stroke": text({}, { trim: [0, 0.5] }),
      "a trim that leaves nothing": text({}, { stroke: strokeOf(BLACK, 2), trim: [0.5, 0.5] }),
    };
    for (const [name, layer] of Object.entries(none)) expect(contentBox(layer), name).toBeNull();
  });

  test("a text spills as far as its letters hang out of its box, and half its stroke more", () => {
    expect(spill(text(), OUTLINES)).toBe(0);
    // 10 px out on the left; 20 under the baseline, which is 25 above the bottom of the box.
    expect(spill(text({ glyphs: [{ g: "j", x: 0, y: 95 }] }), OUTLINES)).toBeCloseTo(10, 9);
    expect(spill(text({ glyphs: [{ g: "j", x: 0, y: 115 }] }), OUTLINES)).toBeCloseTo(15, 9);
    expect(spill(text({ glyphs: [{ g: "h", x: 90, y: 95 }] }), OUTLINES)).toBeCloseTo(30, 9);
    expect(spill(text({ glyphs: [{ g: "h", x: 0, y: 40 }] }), OUTLINES)).toBeCloseTo(30, 9);
    // Joins are round, however sharp a letter: half the stroke is all that it adds.
    expect(spill(text({}, { stroke: strokeOf(BLACK, 10, { cap: "round", join: "round" }) }), OUTLINES)).toBe(5);
    // Letters have corners as sharp as any drawing's.
    expect(spill(text({}, { stroke: strokeOf(BLACK, 10) }), OUTLINES)).toBe(20);
    // A letter that is not in the table draws nothing, and takes no room.
    expect(spill(text({ glyphs: [{ g: "nowhere", x: 900, y: 900 }] }), OUTLINES)).toBe(0);
    const hook = text({ glyphs: [{ g: "j", x: 0, y: 95 }] });
    expect(rasterSize(hook, 2, OUTLINES)).toEqual({ width: 282, height: 282, pad: 21 });
    expect(rasterScale(hook, 1, OUTLINES)).toBe(1);
  });

  test("an image never spills, and its texture is its box and a margin", () => {
    expect(spill(image())).toBe(0);
    // A stroke means nothing on an image.
    expect(spill(image({ stroke: strokeOf(BLACK, 10) }))).toBe(0);
    expect(rasterSize(image(), 1)).toEqual({ width: 642, height: 482, pad: 1 });
    expect(rasterSize(image(), 0.5)).toEqual({ width: 322, height: 242, pad: 1 });
    // Shown one to one, an 8000x6000 image is rasterized at half size: 4000x3000 and a margin.
    const huge = image({ width: 8000, height: 6000 });
    expect(rasterScale(huge, 1)).toBe(0.5);
    expect(rasterSize(huge, rasterScale(huge, 1))).toEqual({ width: 4002, height: 3002, pad: 1 });
  });

  test("images of different sources, and texts that differ in anything, have different keys", () => {
    expect(contentKey(image())).not.toBe(contentKey(image({ source: "other" })));
    expect(contentKey(image())).not.toBe(contentKey(image({ width: 641 })));
    const base = contentKey(text());
    const other: DrawLayer[] = [
      text({ glyphs: letters().glyphs.slice(0, 1) }), text({ size: 101 }), text({ w: 121 }), text({ glyphs: [{ g: "h", x: 0, y: 95 }, { g: "h", x: 61, y: 95 }] }),
      text({ glyphs: [{ g: "h", x: 0, y: 95 }, { g: "j", x: 60, y: 95 }] }), text({}, { fill: { kind: "solid", color: [1, 1, 1, 0.5] } }),
      text({}, { stroke: strokeOf(BLACK, 2) }),
    ];
    expect(new Set([base, ...other.map(contentKey)]).size).toBe(other.length + 1);
    // Where the text is anchored is placement, not content.
    expect(contentKey(text({}, { ax: 0, ay: 1, opacity: 0.3 }))).toBe(base);
  });

  test("what a paint runs over is part of the content only for a paint that is not the same everywhere", () => {
    const sweep = { kind: "linear", values: { angle: 0 }, stops: [{ at: 0, color: WHITE }, { at: 1, color: BLACK }] } as const;
    const over = (x: number) => ({ paintBox: { x, y: 0, w: 400, h: 120 } });
    const swept = (x: number) => contentKey(text({}, { fill: { ...sweep, stops: [...sweep.stops] }, ...over(x) }));
    expect(swept(0)).not.toBe(swept(-100));
    // A word that is in a text twice is drawn once.
    expect(contentKey(text({}, over(0)))).toBe(contentKey(text({}, over(-100))));
    expect(contentKey(text({}, over(0)))).toBe(contentKey(text()));
  });

  test("a piece of a text begins where the texels of the whole text have it", () => {
    expect(gridShift(text(), 1)).toEqual([0, 0]);
    expect(gridShift(layerOf(), 1.3)).toEqual([0, 0]);
    const piece = text({ at: { x: 300.25, y: 96 } });
    expect(gridShift(piece, 1)).toEqual([0.25, 0]);
    expect(gridShift(piece, 2)).toEqual([0.5, 0]);
    expect(gridShift(piece, 0.5)).toEqual([0.125, 0]);
    // A letter that leans out of a text on the left begins before it.
    expect(gridShift(text({ at: { x: -0.25, y: -1.5 } }), 1)).toEqual([0.75, 0.5]);
    // So near the next texel that it is the next: never a whole one.
    expect(gridShift(text({ at: { x: 7.9999, y: 8.0001 } }), 1)).toEqual([0, 0]);
    // 120 px that begin a quarter of a texel in reach into the 121st.
    expect(rasterSize(piece, 1, OUTLINES)).toEqual({ width: 123, height: 122, pad: 1 });
    // It is not part of the content: the cache adds it, at the scale that it draws at.
    expect(contentKey(piece)).toBe(contentKey(text()));
  });

  test("a part of a drawing begins where the texels of the drawing have it, as a piece of a text does", () => {
    const part = (x: number, wobble: DrawLayer["wobble"] = null) => layerOf({ wobble, shape: { kind: "path", d: "M0 0H9V9Z", at: { x, y: 2.5 } } });
    expect([gridShift(part(4.25), 1), gridShift(part(4.25), 2)]).toEqual([[0.25, 0.5], [0.5, 0]]);
    expect([rasterSize(part(4.25), 1).width, rasterSize(part(4), 1).width]).toEqual([103, 102]);
    expect(contentKey(part(4))).toBe(contentKey(part(300)));
    const wobble = { amount: 4, size: 120, seed: 1 };
    expect(contentKey(part(4, wobble))).not.toBe(contentKey(part(300, wobble)));
  });

  test("a piece of a text that is bent is another picture in another place, for it bends as it would in the whole", () => {
    const piece = (x: number, wobble: DrawLayer["wobble"]) => contentKey(layerOf({ kind: "text", wobble, shape: { kind: "glyphs", size: 40, w: 100, h: 100, glyphs: [{ g: "a", x: 0, y: 60 }], at: { x, y: 0 } } }));
    const wobble = { amount: 4, size: 120, seed: 1 };
    expect(piece(0, null)).toBe(piece(300, null));
    expect(piece(0, wobble)).not.toBe(piece(300, wobble));
  });

  test("a number that is not finite has no key", () => {
    expect(() => contentKey(text({ glyphs: [{ g: "h", x: Number.NaN, y: 0 }] }))).toThrow();
  });
});

describe("letters that would look thin", () => {
  const plain = (v: number) => ({ kind: "solid", color: [v, v, v, 1] as RGBA }) as const;

  test("are small and light: they are made up for in full, and less so the darker and the larger they are", () => {
    expect(thinness(plain(1), 24)).toBe(1);
    expect(thinness(plain(1), 100)).toBe(1);
    expect(thinness(plain(1), 100 * Math.SQRT2)).toBeCloseTo(0.5, 9);
    for (const texels of [200, 230, 4000]) expect(thinness(plain(1), texels), String(texels)).toBe(0);
    expect(thinness(plain(0), 24)).toBe(0);
    expect(thinness(plain(0.35), 24)).toBe(0);
    expect(thinness(plain(0.675), 24)).toBeCloseTo(0.5, 9);
    // Yellow is light, blue is dark.
    expect(thinness({ kind: "solid", color: [1, 1, 0, 1] }, 24)).toBeGreaterThan(0.8);
    expect(thinness({ kind: "solid", color: [0, 0, 1, 1] }, 24)).toBe(0);
  });

  test("a paint of several colours is as light as they are together, and one of none is not light", () => {
    const stops = (...values: number[]) => ({ kind: "radial" as const, stops: values.map((v, i) => ({ at: i, color: [v, v, v, 1] as RGBA })), values: { x: 0.5, y: 0.5, r: 0.5 } });
    expect(thinness(stops(1, 1), 24)).toBeCloseTo(1, 9);
    expect(thinness(stops(1, 0.35), 24)).toBeCloseTo(0.5, 9);
    expect(thinness(stops(), 24)).toBe(0);
    expect(thinness(plain(Number.NaN), 24)).toBe(0);
  });

  test("what is made up for is an edge: nothing stays nothing, all stays all, and in between it is more", () => {
    for (const share of [0, 0.5, 1]) {
      expect(madeUp(0, share)).toBe(0);
      expect(madeUp(1, share)).toBe(1);
      let before = 0;
      for (let part = 0.05; part < 1; part += 0.05) {
        const is = madeUp(part, share);
        if (share === 0) expect(is).toBe(part);
        else expect(is).toBeGreaterThan(part);
        expect(is).toBeGreaterThan(before);
        before = is;
      }
    }
  });
});

describe("spill", () => {
  const stroke = (width: number, color: RGBA = BLACK) => strokeOf(color, width);

  test("a plain fill stays inside its box", () => {
    expect(spill(layerOf())).toBe(0);
  });

  test("a stroke reaches half its width past the outline", () => {
    expect(spill(layerOf({ stroke: stroke(10) }))).toBe(5);
    expect(spill(layerOf({ shape: { kind: "ellipse", w: 100, h: 100 }, stroke: stroke(6) }))).toBe(3);
    expect(spill(layerOf({ shape: { kind: "line", x1: 0, y1: 0, x2: 160, y2: 0 }, width: 160, height: 0, stroke: stroke(10) }))).toBe(5);
  });

  test("a shape that can have sharp corners leaves room for their mitres", () => {
    expect(spill(layerOf({ ...star(), stroke: stroke(10) }))).toBe(20);
    expect(spill(layerOf({ shape: { kind: "poly", sides: 3, r: 50 }, stroke: stroke(10) }))).toBe(20);
    expect(spill(layerOf({ shape: { kind: "path", d: "M 0 0 L 100 0 L 50 100 Z" }, stroke: stroke(10) }))).toBe(20);
  });

  test("the ends and the joins of a line have the room they take", () => {
    const line = (over: Partial<Stroke<RGBA>>) => spill(layerOf({ shape: { kind: "line", x1: 0, y1: 0, x2: 160, y2: 40 }, width: 160, height: 40, stroke: strokeOf(BLACK, 10, over) }));
    // The corner of a square end is as far from the end of the line as half the diagonal of a square as wide as it.
    expect([line({}), line({ cap: "round" }), line({ cap: "square" })]).toEqual([5, 5, 5 * Math.SQRT2]);
    const pointed = (over: Partial<Stroke<RGBA>>) => spill(layerOf({ ...star(), stroke: strokeOf(BLACK, 10, over) }));
    expect([pointed({}), pointed({ cap: "square" }), pointed({ join: "round" }), pointed({ join: "round", cap: "square" })]).toEqual([20, 20, 5, 5 * Math.SQRT2]);
  });

  test("an outline that is bent goes that much farther, and its corners may be sharper than they were", () => {
    const wobble = { amount: 7, size: 120, seed: 1 };
    expect(spill(layerOf({ wobble }))).toBe(7);
    expect(spill(layerOf({ wobble, stroke: strokeOf(BLACK, 10, { join: "round" }) }))).toBe(12);
    expect(spill(layerOf({ wobble, stroke: stroke(10) }))).toBe(27);
    expect(spill(layerOf({ kind: "image", shape: null, source: "a", wobble }))).toBe(0);
  });

  test("a stroke that cannot be seen takes no room", () => {
    expect(spill(layerOf({ stroke: stroke(0) }))).toBe(0);
    expect(spill(layerOf({ stroke: stroke(-4) }))).toBe(0);
    expect(spill(layerOf({ stroke: stroke(10, [0, 0, 0, 0]) }))).toBe(0);
    expect(spill(layerOf({ stroke: stroke(Number.NaN) }))).toBe(0);
  });

  test("what is done to a layer afterwards is not in its texture, and takes no room there", () => {
    const shadow: EffectDraw = { kind: "shadow", values: [20, 0, 20], colors: [BLACK], seed: 0 };
    const treated = layerOf({ effects: [shadow], blur: 12, defocus: { strength: 40, focus: 1500 } });
    expect(spill(treated)).toBe(0);
    expect(rasterSize(treated, 1)).toEqual(rasterSize(layerOf(), 1));
    // So a shadow that moves, and a blur that comes and goes, leave the texture as it is.
    expect(contentKey(treated)).toBe(contentKey(layerOf()));
  });

  test("a backdrop never spills", () => {
    expect(spill(layerOf({ kind: "backdrop", shape: null, stroke: stroke(10) }))).toBe(0);
  });
});

describe("rasterSize", () => {
  test("the box times the scale, rounded up, inside a margin with one clear texel for the filter", () => {
    expect(rasterSize(layerOf(), 1)).toEqual({ width: 102, height: 102, pad: 1 });
    expect(rasterSize(layerOf(), 2)).toEqual({ width: 202, height: 202, pad: 1 });
    expect(rasterSize(layerOf(), 0.5)).toEqual({ width: 52, height: 52, pad: 1 });
    // 141.42 texels: the last one is covered in part.
    expect(rasterSize(layerOf(), Math.SQRT2)).toEqual({ width: 144, height: 144, pad: 1 });
    expect(rasterSize(layerOf({ width: 30, height: 70 }), 1)).toEqual({ width: 32, height: 72, pad: 1 });
  });

  test("the margin holds the spill at the texture's scale", () => {
    const stroked = layerOf({ stroke: strokeOf(BLACK, 10) });
    expect(rasterSize(stroked, 1)).toEqual({ width: 112, height: 112, pad: 6 });
    expect(rasterSize(stroked, 2)).toEqual({ width: 222, height: 222, pad: 11 });
    expect(rasterSize(stroked, 0.5)).toEqual({ width: 58, height: 58, pad: 4 });
    // Mitred corners reach four times as far.
    expect(rasterSize({ ...stroked, ...star() }, 1)).toEqual({ width: 142, height: 142, pad: 21 });
  });

  test("a backdrop has no margin: it is the frame", () => {
    const bg = layerOf({ kind: "backdrop", shape: null, width: 1080, height: 1920 });
    expect(rasterSize(bg, 1)).toEqual({ width: 1080, height: 1920, pad: 0 });
    expect(rasterSize(bg, 0.5)).toEqual({ width: 540, height: 960, pad: 0 });
    expect(rasterSize({ ...bg, width: 1081 }, 0.5)).toEqual({ width: 541, height: 960, pad: 0 });
  });

  test("a texture is never empty", () => {
    const line = layerOf({ shape: { kind: "line", x1: 0, y1: 0, x2: 160, y2: 0 }, width: 160, height: 0, stroke: strokeOf(WHITE, 10) });
    expect(rasterSize(line, 1)).toEqual({ width: 172, height: 13, pad: 6 });
    expect(rasterSize(layerOf(), 1 / 1024)).toEqual({ width: 3, height: 3, pad: 1 });
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const size = rasterSize(layerOf(), bad);
      expect(size.width, `for ${bad}`).toBeGreaterThanOrEqual(1);
      expect(size.height, `for ${bad}`).toBeGreaterThanOrEqual(1);
      expect(Number.isFinite(size.width) && Number.isFinite(size.height) && Number.isFinite(size.pad), `for ${bad}`).toBe(true);
    }
    const noBox = rasterSize(layerOf({ width: Number.NaN }), 1);
    expect(noBox.width).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(noBox.width)).toBe(true);
  });

  test("a box a hair over a whole texel does not buy another one", () => {
    expect(rasterSize(layerOf({ width: 100 + 1e-9, height: 100 - 1e-9 }), 1)).toEqual({ width: 102, height: 102, pad: 1 });
  });
});

describe("rasterScale", () => {
  test("it is the scale step when the texture fits", () => {
    expect(rasterScale(layerOf(), 1)).toBe(1);
    expect(rasterScale(layerOf(), 1.2)).toBeCloseTo(Math.SQRT2, 9);
    expect(rasterScale(layerOf(), 0.3)).toBeCloseTo(0.353553, 5);
    expect(rasterScale(layerOf({ kind: "backdrop", shape: null, width: 1080, height: 1920 }), 0.5)).toBe(0.5);
  });

  test("the margin counts toward the cap", () => {
    const big = layerOf({ width: 1000, height: 1000 });
    expect(rasterScale(big, 8)).toBe(4);
    // With a 150 px margin each side the texture would be 5200 texels at 4.
    const stroked = { ...big, stroke: strokeOf(BLACK, 300) };
    expect(rasterScale(stroked, 8)).toBeCloseTo(2 * Math.SQRT2, 9);
  });

  test("no texture is ever larger than the limit on a side", () => {
    const layers: DrawLayer[] = [
      layerOf({ width: 4096, height: 4096 }),
      layerOf({ width: 4095.5, height: 10 }),
      layerOf({ width: 4000, height: 4000 }),
      layerOf({ width: 2048, height: 2047, stroke: strokeOf(BLACK, 3) }),
      layerOf({ width: 1e6, height: 3, stroke: strokeOf(BLACK, 120) }),
      layerOf({ ...star(), width: 100, height: 100, stroke: strokeOf(BLACK, 500) }),
      layerOf({ kind: "backdrop", shape: null, width: 8000, height: 6000 }),
      layerOf({ width: 0.001, height: 0.001 }),
    ];
    for (const layer of layers) {
      for (const onScreen of [0.001, 0.5, 1, 3, 1000, 1e9]) {
        const scale = rasterScale(layer, onScreen);
        const size = rasterSize(layer, scale);
        const label = `${layer.width}x${layer.height} at ${onScreen}`;
        expect(scale > 0 && Number.isFinite(scale), label).toBe(true);
        expect(size.width, label).toBeLessThanOrEqual(MAX_TEXTURE_SIDE);
        expect(size.height, label).toBeLessThanOrEqual(MAX_TEXTURE_SIDE);
      }
    }
  });

  test("a 4000 px layer shown one to one keeps its own resolution", () => {
    expect(rasterScale(layerOf({ width: 4000, height: 4000 }), 1)).toBe(1);
  });
});
