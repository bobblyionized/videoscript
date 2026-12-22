import { expect, test } from "@playwright/test";
import type { PatternKind } from "../../packages/engine/dist/patterns.js";
import { BLACK, BLUE, RED, WHITE, at, byCanvas, draw, type Color, type Look, type Pixels } from "./pattern-pictures.js";

/**
 * The program that fills a shape with a pattern, held against what a 2D canvas
 * makes of the same bars, circles and squares.
 */

/** The red of every pixel. */
const levels = ({ bytes }: Pixels): number[] => Array.from({ length: bytes.length / 4 }, (_, i) => bytes[i * 4]!);
const mean = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;
const deviation = (values: number[]): number => {
  const middle = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - middle) ** 2)));
};

test.beforeEach(({ page }) => page.goto("/"));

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
