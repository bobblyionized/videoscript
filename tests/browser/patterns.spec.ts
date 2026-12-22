import { expect, test, type Page } from "@playwright/test";
import type { PatternKind } from "@videoscript/lang";
import { compileOk } from "../../packages/lang/src/testing.js";
import { differing, fonts, openHarness, rasterStats, render } from "./helpers.js";
import { openPasses } from "./pass-pictures.js";
import { BLACK, BLUE, RED, WHITE, at, byCanvas, draw, type Color, type Look, type Pixels } from "./pattern-pictures.js";

/**
 * Patterns: first the program that fills a shape with one, held against what a
 * 2D canvas makes of the same bars, circles and squares, and then patterns as a
 * script has them.
 */

/** The red of every pixel. */
const levels = ({ bytes }: Pixels): number[] => Array.from({ length: bytes.length / 4 }, (_, i) => bytes[i * 4]!);
const mean = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;
const deviation = (values: number[]): number => {
  const middle = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - middle) ** 2)));
};

test.beforeEach(({ page }) => openPasses(page));

const PLAIN: Record<PatternKind, Record<string, number>> = {
  rings: { gap: 40, width: 0.5, phase: 0, x: 0.5, y: 0.5 }, burst: { rays: 24, turn: 0, x: 0.5, y: 0.5 }, dots: { gap: 40, size: 0.5, angle: 0, fade: 0 },
  stripes: { gap: 40, width: 0.5, angle: 0, phase: 0 }, grid: { gap: 40, width: 4 }, checker: { size: 40 }, paper: { amount: 1, seed: 1 }, noise: { size: 80, phase: 0, seed: 1 },
};

for (const [kind, more, wants] of [
  ["stripes", {}, [[100, 100, BLUE], [120, 30, RED], [140, 199, BLUE]]],
  ["stripes", { angle: 90 }, [[30, 120, RED], [199, 140, BLUE]]],
  ["rings", {}, [[100, 100, RED], [130, 100, BLUE], [100, 150, RED]]],
  ["rings", { phase: 0.5 }, [[110, 100, BLUE], [130, 100, RED]]],
  ["burst", { rays: 4 }, [[180, 100, BLUE], [100, 20, BLUE], [156, 156, RED]]],
  ["dots", {}, [[100, 100, BLUE], [115, 100, RED], [140, 60, BLUE]]],
  ["checker", {}, [[100, 100, RED], [140, 100, BLUE], [140, 140, RED]]],
  ["grid", {}, [[100, 100, RED], [120, 100, BLUE], [100, 80, BLUE]]],
] as [PatternKind, Record<string, number>, [number, number, Color][]][]) {
  test(`draws ${kind} ${JSON.stringify(more)}`, async ({ page }) => {
    const picture = await draw(page, kind, { ...PLAIN[kind], ...more });
    expect(wants.map(([x, y]) => at(picture, x, y))).toEqual(wants.map(([, , color]) => color));
  });
}

test("has the edges of a shape, near and far", async ({ page }) => {
  for (const [kind, values] of [
    ["stripes", { gap: 34, width: 0.3, angle: 20, phase: 0.2 }], ["stripes", { gap: 21, width: 0.6, angle: -65, phase: 0 }],
    ["rings", { gap: 31, width: 0.35, phase: 0.4, x: 0.3, y: 0.7 }], ["rings", { gap: 50, width: 0.8, phase: -0.3, x: 0.5, y: 0.5 }],
    ["burst", { rays: 9, turn: 13, x: 0.4, y: 0.6 }], ["dots", { gap: 27, size: 0.7, angle: 30, fade: 0.6 }], ["dots", { gap: 33, size: 1.2, angle: 45, fade: 0 }],
    ["grid", { gap: 37, width: 3 }], ["checker", { size: 23 }],
  ] as [PatternKind, Record<string, number>][]) {
    for (const pixel of [1, 0.25, 3]) {
      const [ours, theirs] = [await draw(page, kind, values, { pixel, colors: [BLACK, WHITE] }), await byCanvas(page, kind, values, { pixel })].map(levels) as [number[], number[]];
      const off = ours.map((v, i) => Math.abs(v - theirs[i]!));
      const name = `${kind} ${JSON.stringify(values)} at ${pixel}`;
      // Where rays meet nobody is right; everywhere else an edge is as soft as that of a shape.
      expect(off.filter((d) => d > 48).length / off.length, name).toBeLessThan(kind === "burst" ? 0.002 : 0.0005);
      expect(mean(off), name).toBeLessThan(pixel === 3 ? 6 : 2);
    }
  }
});

test("becomes its mean when it is finer than two pixels, and has it at every size", async ({ page }) => {
  const round = (size: number) => (Math.PI / 4) * size * size;
  for (const [kind, of, share] of [
    ["stripes", (gap: number) => ({ gap, width: 0.3, angle: 20, phase: 0 }), 0.3], ["rings", (gap: number) => ({ gap, width: 0.3, phase: 0, x: 0.5, y: 0.5 }), 0.3],
    ["dots", (gap: number) => ({ gap, size: 0.5, angle: 20, fade: 0 }), round(0.5)], ["dots", (gap: number) => ({ gap, size: 1.2, angle: 0, fade: 0 }), 0.9509],
    ["grid", (gap: number) => ({ gap, width: gap * 0.2 }), 0.36], ["checker", (gap: number) => ({ size: gap / 2 }), 0.5],
  ] as [PatternKind, (gap: number) => Record<string, number>, number][]) {
    for (const gap of [1.5, 2, 3, 4.7, 11]) {
      const values = levels(await draw(page, kind, of(gap), { w: 400, h: 400, colors: [BLACK, WHITE] }));
      expect(mean(values) / 255, `${kind} ${share} at ${gap}`).toBeCloseTo(share, kind === "rings" ? 1 : 2);
      if (gap <= 2) expect(deviation(values), `${kind} ${share} at ${gap}`).toBeLessThan(1);
    }
  }
});

test("shrinks the dots from the bottom to the top", async ({ page }) => {
  const picture = await draw(page, "dots", { gap: 20, size: 0.9, angle: 0, fade: 1 }, { colors: [BLACK, WHITE] });
  const fifths = Array.from({ length: 5 }, (_, i) => mean(levels(picture).slice(i * 8000, (i + 1) * 8000)));
  expect(fifths[4]!).toBeGreaterThan(5 * fifths[0]!);
  expect(fifths).toEqual([...fifths].sort((a, b) => a - b));
});

test("keeps to the shape it fills, and to the alpha of its colours", async ({ page }) => {
  const mask = Array.from({ length: 400 }, (_, i) => (i % 20 < 5 ? 0 : i % 20 < 10 ? 128 : 255));
  const picture = await draw(page, "stripes", { gap: 1000, width: 0, angle: 0, phase: 0 }, { w: 20, h: 20, mask, colors: [[1, 0.5, 0, 0.5], BLACK] });
  // Premultiplied: half of half, then all of half.
  expect([2, 7, 15].map((x) => at(picture, x, 9))).toEqual([[0, 0, 0, 0], [64, 32, 0, 64], [128, 64, 0, 128]]);
});

test("has its line over a shape, and under letters", async ({ page }) => {
  // Half of every pixel is filled on the left and all of it on the right; the line covers all of the upper half, and half of each pixel below.
  const [mask, line] = [(i: number) => (i % 20 < 10 ? 128 : 255), (i: number) => (i < 200 ? 255 : 128)].map((f) => Array.from({ length: 400 }, (_, i) => f(i))) as [number[], number[]];
  const of = async (color: Color, under: boolean): Promise<number[][]> => {
    const picture = await draw(page, "stripes", { gap: 1000, width: 0, angle: 0, phase: 0 }, { w: 20, h: 20, mask, colors: [[1, 0, 0, 1], BLACK], stroke: { color, mask: line, under } });
    return [[3, 3], [16, 3], [3, 16], [16, 16]].map(([x, y]) => at(picture, x!, y!));
  };
  expect(await of([0, 0, 1, 1], false)).toEqual([[0, 0, 255, 255], [0, 0, 255, 255], [64, 0, 128, 192], [127, 0, 128, 255]]);
  expect(await of([0, 0, 1, 1], true)).toEqual([[128, 0, 127, 255], [255, 0, 0, 255], [128, 0, 64, 192], [255, 0, 0, 255]]);
  expect((await of([0, 0, 1, 0.5], false))[1]).toEqual([128, 0, 128, 255]);
});

test("is paper: grain and an uneven light, and nothing that repeats", async ({ page }) => {
  const color: Color = [0xef / 255, 0xec / 255, 0xe4 / 255, 1];
  const picture = await draw(page, "paper", { amount: 1, seed: 7 }, { w: 512, h: 512, colors: [color] });
  const values = levels(picture);
  expect(Math.abs(mean(values) - 0xef)).toBeLessThan(1);
  expect(deviation(values)).toBeGreaterThan(2);
  expect(deviation(values)).toBeLessThan(6);
  expect(values.reduce((most, v) => Math.max(most, Math.abs(v - 0xef)), 0)).toBeLessThanOrEqual(Math.ceil(0.08 * 255));

  // What stands out from the light around it, held against itself some way on.
  const row = (y: number): number[] => values.slice(y * 512, (y + 1) * 512);
  const fine = Array.from({ length: 512 }, (_, y) => row(y)).map((r) => r.map((v, x) => v - mean(r.slice(Math.max(0, x - 8), x + 9))));
  const alike = (dx: number, dy: number): number => {
    let [sum, square] = [0, 0];
    for (let y = 0; y < 440; y += 2) for (let x = 0; x < 440; x += 2) [sum, square] = [sum + fine[y]![x]! * fine[y + dy]![x + dx]!, square + fine[y]![x]! ** 2];
    return Math.abs(sum / square);
  };
  for (const d of [9, 12, 16, 17, 24, 32, 48, 64]) for (const [dx, dy] of [[d, 0], [0, d], [d, d]] as const) expect(alike(dx, dy), `${dx}, ${dy}`).toBeLessThan(0.05);

  const again = await draw(page, "paper", { amount: 1, seed: 7 }, { w: 512, h: 512, colors: [color] });
  expect(Buffer.from(again.bytes).equals(Buffer.from(picture.bytes))).toBe(true);
  const other = levels(await draw(page, "paper", { amount: 1, seed: 8 }, { w: 512, h: 512, colors: [color] }));
  expect(mean(other.map((v, i) => Math.abs(v - values[i]!)))).toBeGreaterThan(2);
  expect(deviation(levels(await draw(page, "paper", { amount: 0, seed: 7 }, { colors: [color] })))).toBe(0);
});

test("is noise that reaches both colours, and comes back to where it began", async ({ page }) => {
  const look: Look = { w: 800, h: 800, colors: [BLACK, WHITE] };
  const of = async (more: Record<string, number>) => levels(await draw(page, "noise", { size: 80, phase: 0, seed: 1, ...more }, look));
  const values = await of({});
  for (const [low, high] of [[0, 10], [245, 255]] as const) expect(values.filter((v) => v >= low && v <= high).length / values.length, `${low} to ${high}`).toBeGreaterThan(0.05);
  expect(mean(values)).toBeGreaterThan(110);
  expect(mean(values)).toBeLessThan(145);
  const apart = (other: number[]): number => mean(other.map((v, i) => Math.abs(v - values[i]!)));
  expect(apart(await of({ phase: 1 }))).toBeLessThan(1);
  expect(apart(await of({ phase: 0.02 }))).toBeLessThan(25);
  expect(apart(await of({ phase: 0.5 }))).toBeGreaterThan(40);
  expect(apart(await of({ seed: 2 }))).toBeGreaterThan(40);
  // Half way it is not the same picture turned inside out.
  const half = await of({ phase: 0.5 });
  expect(mean(half.map((v, i) => Math.abs(255 - v - values[i]!)))).toBeGreaterThan(25);
});

test("has no bands where a colour changes slowly", async ({ page }) => {
  const picture = await draw(page, "noise", { size: 900, phase: 0, seed: 3 }, { w: 600, h: 200, colors: [[0.05, 0.05, 0.06, 1], [0.09, 0.09, 0.11, 1]] });
  const values = levels(picture);
  const [ground, marks] = [Math.round(0.05 * 255), Math.round(0.09 * 255)];
  let longest = 0;
  for (let y = 0; y < 200; y++) {
    for (let x = 0, run = 0; x < 600; x++) {
      const v = values[y * 600 + x]!;
      run = x > 0 && v === values[y * 600 + x - 1] ? run + 1 : 1;
      // Where it is all ground or all marks it is meant to be flat.
      if (v > ground && v < marks) longest = Math.max(longest, run);
    }
  }
  // Ten steps over nine hundred pixels: in bands each of them would be some ninety pixels wide.
  expect(new Set(values).size).toBeGreaterThan(6);
  expect(longest).toBeLessThan(45);
});

test.describe("from the script to the picture", () => {
  test.beforeEach(({ page }) => openHarness(page));

  const SIDE = 200;
  /** A scene of these lines on a frame of 200 x 200 at 30 pictures a second. */
  const piece = (...lines: string[]): string => [`project "t" ${SIDE}x${SIDE} @30`, "scene s for 1s:", ...lines.map((line) => `  ${line}`), ""].join("\n");
  const drawn = async (page: Page, script: string, frame = 0, quality?: Parameters<typeof render>[3]): Promise<Pixels> => {
    const tl = compileOk(script, { fonts });
    const bytes = await render(page, tl, frame, quality);
    const w = Math.round(tl.width * (quality?.scale ?? 1));
    return { w, h: bytes.length / 4 / w, bytes: new Uint8Array(bytes) };
  };
  const filled = (paint: string, ...more: string[]): string => piece("bg black", `rect ${SIDE} ${SIDE}:`, `  fill ${paint}`, ...more.map((line) => `  ${line}`));
  /** The widest way from a tenth to nine tenths along some rows, straight across an edge that is `turned` out of the vertical by so many degrees. */
  const edgeWidth = (p: Pixels, turned: number, rows = Array.from({ length: Math.floor((p.h - 40) / 7) }, (_, i) => 20 + 7 * i)): number => {
    let widest = 0;
    for (const y of rows) {
      const row = Array.from({ length: p.w }, (_, x) => at(p, x, y)[0]! / 255);
      const reached = (level: number, from: number): number => {
        for (let x = from; x > 0; x--) if ((row[x]! - level) * (row[x - 1]! - level) <= 0 && row[x] !== row[x - 1]) return x - 1 + (level - row[x - 1]!) / (row[x]! - row[x - 1]!);
        return NaN;
      };
      for (let x = 1; x < p.w; x++) {
        // The end of a way up, and the last place before it that was dark.
        if (row[x]! >= 0.99 && row[x - 1]! < 0.99) widest = Math.max(widest, (reached(0.9, x) - reached(0.1, x)) * Math.cos((turned * Math.PI) / 180) || 0);
      }
    }
    return widest;
  };

  for (const [paint, wants] of [
    ["stripes(red, blue, gap=40px, width=50%, angle=0deg)", [[100, 100, BLUE], [120, 30, RED], [140, 199, BLUE]]],
    ["stripes(red, blue, gap=40px, width=50%, angle=90deg)", [[30, 120, RED], [199, 140, BLUE]]],
    ["rings(red, blue, gap=40px, width=50%)", [[100, 100, RED], [130, 100, BLUE], [100, 150, RED]]],
    ["rings(red, blue, gap=40px, width=50%, phase=0.5)", [[110, 100, BLUE], [130, 100, RED]]],
    ["burst(red, blue, rays=4)", [[180, 100, BLUE], [100, 20, BLUE], [156, 156, RED]]],
    ["dots(red, blue, gap=40px, size=50%)", [[100, 100, BLUE], [115, 100, RED], [140, 60, BLUE]]],
    ["checker(red, blue, size=40px)", [[100, 100, RED], [140, 100, BLUE], [140, 140, RED]]],
    ["grid(red, blue, gap=40px, width=4px)", [[100, 100, RED], [120, 100, BLUE], [100, 80, BLUE]]],
  ] as [string, [number, number, Color][]][]) {
    test(paint, async ({ page }) => {
      // On a shape, on the ground of the frame and on that of a panel it is the same.
      const [shape, ground, panel] = [await drawn(page, filled(paint)), await drawn(page, piece(`bg ${paint}`)), await drawn(page, piece("bg black", `panel ${SIDE} ${SIDE}:`, `  fill ${paint}`))];
      for (const [x, y, color] of wants) expect(at(shape, x, y), `${x}, ${y}`).toEqual(color);
      expect(differing(ground.bytes, shape.bytes, 1), "the ground").toBe(0);
      expect(differing(panel.bytes, shape.bytes, 1), "a panel").toBe(0);
    });
  }

  test("shrinks the dots from the bottom to the top", async ({ page }) => {
    const p = await drawn(page, filled("dots(black, white, gap=20px, size=90%, fade=100%)"));
    const fifths = Array.from({ length: 5 }, (_, i) => mean(levels(p).slice(i * 8000, (i + 1) * 8000)));
    expect(fifths[4]!).toBeGreaterThan(5 * fifths[0]!);
  });

  test("fills a text and a turned panel as it fills a rect", async ({ page }) => {
    const paint = "stripes(red, blue, gap=18px, angle=30deg)";
    const text = (color: string): string => piece("bg black", 'text "HALO":', "  size 70px", `  color ${color}`);
    const { w, h } = compileOk(text("white"), { fonts }).layers.find((layer) => layer.kind === "text")!.shape as { w: number; h: number };
    const [ink, letters, box] = [await drawn(page, text("white")), await drawn(page, text(paint)), await drawn(page, piece("bg black", `rect ${w} ${h}:`, `  fill ${paint}`))];
    let [inside, spilt, most] = [0, 0, 0];
    for (let i = 0; i < SIDE * SIDE; i++) {
      const [x, y] = [i % SIDE, Math.floor(i / SIDE)];
      const [a, b] = [at(letters, x, y), at(box, x, y)];
      if (at(ink, x, y)[0] === 0) spilt = Math.max(spilt, a[0]!, a[1]!, a[2]!);
      if (at(ink, x, y)[0] !== 255) continue;
      inside++;
      most = Math.max(most, ...a.map((v, k) => Math.abs(v - b[k]!)));
    }
    expect(inside).toBeGreaterThan(1500);
    expect(spilt, "beside the letters").toBe(0);
    expect(most, "in the letters").toBeLessThanOrEqual(12);

    const tilted = (what: string): string => piece("bg black", `${what} 130 90:`, `  fill ${paint}`, "  tilt 20deg 35deg", "  rotate 15deg");
    const [panel, rect] = [await drawn(page, tilted("panel")), await drawn(page, tilted("rect"))];
    expect(differing(panel.bytes, rect.bytes, 24) / (SIDE * SIDE)).toBeLessThan(0.01);
  });

  test("runs on through the letters of a text, wherever they are", async ({ page }) => {
    const text = (words: string, ...more: string[]): string => piece("bg black", `text "${words}":`, "  size 70px", "  color stripes(red, blue, gap=18px, angle=30deg)", ...more.map((line) => `  ${line}`));
    // Words that are marked are layers of their own, and with nothing said of how they differ nobody can tell.
    const [whole, cut] = [text("HALO"), text("HA*LO*", "em:", "  tracking 0px")];
    expect(compileOk(cut, { fonts }).layers.length).toBeGreaterThan(compileOk(whole, { fonts }).layers.length);
    // Each part is a picture of its own, and its edges lie a twentieth of a pixel elsewhere, as they do with a gradient. Inside of them it is one pattern.
    const [a, b] = [await drawn(page, whole), await drawn(page, cut)];
    const full = ([r, , blue]: readonly number[]): boolean => r! + blue! >= 254;
    let [inside, most] = [0, 0];
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
      const [one, other] = [at(a, x, y), at(b, x, y)];
      if (!full(one) || !full(other)) continue;
      inside++;
      most = Math.max(most, Math.abs(one[0]! - other[0]!));
    }
    expect(inside).toBeGreaterThan(3000);
    expect(most).toBeLessThanOrEqual(3);
    expect(differing(a.bytes, b.bytes, 24) / inside, "at the edges").toBeLessThan(0.05);
  });

  test("has the edges of a shape and no moire", async ({ page }) => {
    expect(edgeWidth(await drawn(page, filled("stripes(black, white, gap=80px, angle=20deg)")), 20)).toBeLessThan(1.6);
    const values = levels(await drawn(page, filled("stripes(black, white, gap=1.5px, angle=20deg)")));
    expect(Math.max(...values.slice(200 * 5, 200 * 195).filter((_, i) => i % 200 > 5 && i % 200 < 195).map((v) => Math.abs(v - 127.5)))).toBeLessThan(6);
  });

  test("is sharp at 400%, also on something so large that its own edge is not", async ({ page }) => {
    for (const size of [200, 3000]) {
      const near = await drawn(page, piece("zoom 400%", "bg black", `rect ${size} ${size}:`, "  fill dots(black, white, gap=40px)"));
      // A dot is only as wide as it is, and its edge only upright, on a row through its middle.
      expect(edgeWidth(near, 0, [99, 100]), `${size} px`).toBeLessThan(2);
      const bars = await drawn(page, piece("zoom 400%", "bg black", `rect ${size} ${size}:`, "  fill stripes(black, white, gap=12px, angle=20deg)"));
      expect(edgeWidth(bars, 20), `${size} px`).toBeLessThan(2);
    }
  });

  test("is paper", async ({ page }) => {
    const [first, later] = [await drawn(page, piece("bg paper(#efece4, amount=100%)")), await drawn(page, piece("bg paper(#efece4, amount=100%)"), 17)];
    const values = levels(first);
    expect(Math.abs(mean(values) - 0xef)).toBeLessThan(2);
    expect(deviation(values)).toBeGreaterThan(2);
    expect(deviation(values)).toBeLessThan(6);
    expect(differing(first.bytes, later.bytes)).toBe(0);
  });

  test("reaches both ends of a noise, and is the same at half the size as in full", async ({ page }) => {
    const p = levels(await drawn(page, filled("noise(black, white, size=25px)")));
    for (const [low, high] of [[0, 10], [245, 255]] as const) expect(p.filter((v) => v >= low && v <= high).length / p.length, `${low} to ${high}`).toBeGreaterThan(0.05);
    // Cells of 64 px are drawn at half the size. The same at twice the scale is drawn at the size that this has.
    const [half, full] = [await drawn(page, filled("noise(black, white, size=66px)")), await drawn(page, filled("noise(black, white, size=66px)"), 0, { scale: 2 })];
    const off = levels(half).map((v, i) => {
      const [x, y] = [2 * (i % SIDE), 2 * Math.floor(i / SIDE)];
      return Math.abs(v - mean([[0, 0], [1, 0], [0, 1], [1, 1]].map(([dx, dy]) => at(full, x + dx!, y + dy!)[0]!)));
    });
    expect(Math.max(...off)).toBeLessThanOrEqual(5);
  });

  test("draws the shape once however it moves in it, and nothing at all while it stands", async ({ page }) => {
    // Not one of its frames is like the one that stands: that would be drawn already.
    const moving = "rings(black, white, gap=31px, phase=0) -> rings(black, white, gap=31px, phase=3) ease linear";
    const still = "rings(black, white, gap=30px)";
    for (const [name, script, rasters, treated] of [
      ["a shape that moves", piece("bg black", "ellipse 90 90:", `  fill ${still}`, "  pos 60px 60px -> 140px 140px", "  motionblur off"), 2, 1],
      ["a pattern that moves", piece("bg black", "ellipse 90 90:", `  fill ${moving}`), 2, 10],
      ["a ground", piece(`bg ${still}`), 0, 1],
      ["a ground that moves", piece(`bg ${moving}`), 0, 10],
      ["a panel in which something moves", piece("bg black", "panel 120 120:", `  fill ${still}`, "  rect 20 20:", "    pos 20px 60px -> 100px 60px"), 2, 1],
    ] as [string, string, number, number][]) {
      await page.evaluate(() => window.vsRasterBudget());
      const before = await rasterStats(page);
      const tl = compileOk(script, { fonts });
      for (let frame = 0; frame < 10; frame++) await render(page, tl, frame);
      const after = await rasterStats(page);
      expect({ rasters: after.rasters, treated: after.treated - before.treated }, name).toEqual({ rasters, treated });
    }
  });

  test("lies under what is done to the shape: its line, its effects, its blur, its focus", async ({ page }) => {
    const square = (...lines: string[]): string => piece("bg black", "rect 120 120:", "  fill stripes(red, blue, gap=40px, angle=0deg)", ...lines.map((line) => `  ${line}`));
    const lined = await drawn(page, square("stroke white 10px"));
    expect([at(lined, 40, 100), at(lined, 100, 100), at(lined, 120, 100)]).toEqual([[255, 255, 255, 255], BLUE, RED]);
    const inverted = await drawn(page, square("invert 100%"));
    expect([at(inverted, 100, 100), at(inverted, 120, 100)]).toEqual([[255, 255, 0, 255], [0, 255, 255, 255]]);
    const soft = await drawn(page, square("blur 60px"));
    expect(Math.abs(at(soft, 100, 100)[0]! - at(soft, 120, 100)[0]!)).toBeLessThan(12);
    // A colour that lets light through shows what is behind it, and so does no colour.
    const sheer = await drawn(page, piece("bg #00ff00", "rect 120 120:", "  fill stripes(alpha(blue, 0%), alpha(blue, 50%), gap=40px, angle=0deg)"));
    expect([at(sheer, 120, 100), at(sheer, 100, 100)]).toEqual([[0, 255, 0, 255], [0, 127, 128, 255]]);
  });

  test("is drawn with a light hand on the storyboard, and only where it has lines", async ({ page }) => {
    // As large as a panel of a board is drawn.
    const sketch = async (paint: string, ...more: string[]): Promise<number[]> => levels(await drawn(page, piece(`bg ${paint}`, ...more), 0, { look: "sketch", scale: 2.7 }));
    // The darkest that a pencil gets is 0x2a on the paper: some 40.
    const darkest = (values: number[]): number => values.reduce((least, v) => Math.min(least, v), 255);
    const full = darkest(await sketch("white", "rect 80 80:", "  fill black", "  pos 60px 60px"));
    expect(full).toBeLessThan(60);
    for (const [ground, marks] of [["black", "white"], ["white", "black"], ["#ff8fb8", "#ffb0cd"], ["#16161d", "#ec2a8b"], ["#00b6e8", "#83def5"]]) {
      // On what is nearly black there is nothing between one level of 255, which is no line, and two, which are a strong one.
      const thin = ground === "black" || ground === "#16161d" ? [] : [`grid(${ground}, ${marks}, gap=33px, width=1px)`, `stripes(${marks}, ${ground}, gap=40px, width=97%)`];
      for (const paint of [`rings(${ground}, ${marks}, gap=50px)`, `burst(${ground}, ${marks}, rays=8)`, `stripes(${ground}, ${marks}, gap=40px)`, `checker(${ground}, ${marks}, size=50px)`, `dots(${ground}, ${marks}, gap=50px)`, ...thin]) {
        const values = (await sketch(paint)).sort((a, b) => a - b);
        const area = values[values.length >> 1]!;
        const lines = values.filter((v) => v < 0.93 * area);
        expect(lines.length / values.length, `${paint} has lines`).toBeGreaterThan(0.004);
        expect(lines[lines.length >> 1]!, `${paint} has light ones`).toBeGreaterThan(full + 0.25 * (area - full));
      }
    }
    // Nothing of what has no edges, or more of them than there is room for.
    for (const paint of ["paper(#efece4, amount=100%)", "noise(black, white, size=30px)", "stripes(black, white, gap=4px)", "checker(black, white, size=3px)", "dots(black, white, gap=4px)"]) expect(deviation(await sketch(paint)), paint).toBeLessThan(1);
    // A line of a grid is one line, light or dark, and is there also where it lies between two pixels.
    const starts = (row: readonly number[]): number => row.filter((v, i) => v < 0.97 * Math.max(...row) && !(row[i - 1]! < 0.97 * Math.max(...row))).length;
    for (const colors of ["#efece4, #16161d", "#16161d, #efece4", "#00b6e8, white"]) {
      for (const scale of [1, 2.7]) {
        const grid = await drawn(page, piece(`bg grid(${colors}, gap=33.5px, width=1px)`), 0, { look: "sketch", scale });
        const along = [...Array(grid.w).keys()];
        expect([starts(along.map((x) => at(grid, x, grid.h >> 1)[0]!)), starts(along.map((y) => at(grid, grid.w >> 1, y)[0]!))], `${colors} at ${scale}`).toEqual([6, 6]);
      }
    }
    // A thing before it is outlined as it is before a plain ground.
    const before = await sketch("rings(#00b6e8, #83def5, gap=50px)", "rect 80 80:", "  fill black");
    expect(darkest(before)).toBe(full);
  });

  test("covers a ground that has no whole number of pixels, and that of a panel as it grows", async ({ page }) => {
    for (const scale of [0.5, 0.655, 1.37]) {
      const p = await drawn(page, `project "t" 202x134 @30\nbg checker(red, blue, size=19px)\nscene s for 1s\n`, 0, { scale });
      const edge = [...Array(p.h).keys()].flatMap((y) => [[0, y], [p.w - 1, y]]).concat([...Array(p.w).keys()].flatMap((x) => [[x, 0], [x, p.h - 1]]));
      expect(edge.filter(([x, y]) => at(p, x!, y!)[1]! > 0), `at ${scale}`).toEqual([]);
    }
    const grows = piece("bg #00ff00", "panel 40 40 radius 12:", "  fill dots(red, blue, gap=14px)", "  size 40px 40px -> 171px 133px", "  motionblur off");
    for (const frame of [0, 3, 7, 20]) {
      const p = await drawn(page, grows, frame);
      // The middle dot stays on the middle, and all along the edge there is only the panel and what is behind it.
      expect(at(p, 100, 100), `at frame ${frame}`).toEqual(BLUE);
      let least = 765;
      for (let i = 0; i < p.bytes.length; i += 4) least = Math.min(least, p.bytes[i]! + p.bytes[i + 1]! + p.bytes[i + 2]!);
      expect(least, `at frame ${frame}`).toBeGreaterThan(250);
    }
  });
});
