import { expect, test, type Page } from "@playwright/test";
import {
  SHUTTER, frameRecipe, lookAt, multiply, perspective, scaling, translation, type DrawLayer, type FrameRecipe, type Layer, type Mat4, type RGBA,
  type Timeline, type Track,
} from "@videoscript/lang";
import {
  backdrop, bounds, boundsIn, camera, centreOfLight, count, coverage, differing, finish, image, openHarness, px, rasterStats, rect, render,
  renderPicture, renderRecipe, rgb, source, sources, text, tlOf,
} from "./helpers.js";

// Motion blur: a layer is sampled at several times while the shutter is open (a quarter of a
// frame each side of the frame time) and the samples are averaged. The shutter lets in more and
// more light until the frame time and then less and less, so the sample in the middle counts the
// most and those at the ends for next to nothing.
//
// Unless a test says otherwise it draws frame 5 of a 200x200 timeline with a black backdrop and
// the default camera (focal length 277.78 px, a layer at depth 0 drawn one to one), at up to 12 taps.
// A track made with `through(value, perFrame)` has `value` at that frame and changes by
// `perFrame` every frame, so at shutter open it is a quarter of `perFrame` short of `value` and
// at shutter close a quarter past it.
//
// The taps of a 12-tap blur sit at 1/24, 3/24, ... 23/24 of the way from open to close. For the
// 40x40 square that slides 20 px during the shutter (10 px either side of where it is at the
// frame) those are offsets of -9.17, -7.5, -5.83, ... +9.17 px.

const SIZE = 200;
const FOCAL = (50 * SIZE) / 36;
const FRAME = 5;

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(255, 255, 255);
const RED = rgb(255, 0, 0);
const GREEN = rgb(0, 255, 0);
const NAVY = rgb(0, 0, 128);
const grey = (v: number): RGBA => rgb(v, v, v);

const OPAQUE_BLACK = [0, 0, 0, 255];
const OPAQUE_WHITE = [255, 255, 255, 255];
const OPAQUE_NAVY = [0, 0, 128, 255];

const isNavy = (r: number, g: number, b: number, a: number) => r === 0 && g === 0 && b === 128 && a === 255;
const isWhite = (r: number, g: number, b: number, a: number) => r === 255 && g === 255 && b === 255 && a === 255;
const lit = (r: number) => r > 0;
/** Neither the backdrop nor the layer at full strength: the mark of a blurred edge. */
const partial = (r: number) => r > 0 && r < 255;

/** One sample: the layer where it is at the frame. */
const SHARP = { blurTaps: 1 };
/** So many that every one of them can be told apart in what goes fast. The final quality takes more there (up to 64), and fewer in what goes slowly. */
const BLURRED = { blurTaps: 12 };

/** Layers made by the helpers have motion blur off; this turns it on. */
const BLUR: Partial<Layer> = { motionBlur: true };

/** A track that is `value` at the frame under test and changes by `perFrame` each frame. */
const through = (value: number, perFrame: number): Track => ({ keys: [{ f: FRAME - 1, v: value - perFrame }, { f: FRAME + 1, v: value + perFrame }] });

/** A track that is `open` when the shutter opens and `close` when it closes, and halfway at the frame. */
const across = (open: number, close: number): Track => ({ keys: [{ f: FRAME - SHUTTER, v: open }, { f: FRAME + SHUTTER, v: close }] });

/** How much of the light has come in by a time of the shutter, from 0 to 1: the area under a line that rises until the middle and falls as fast. */
const letIn = (time: number): number => {
  const t = Math.min(1, Math.max(0, time));
  return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
};
/** How far the shutter is open at each of so many taps, as shares of all their light. */
const openAt = (taps: number): number[] => {
  const open = Array.from({ length: taps }, (_, i) => 1 - Math.abs((2 * i + 1) / taps - 1));
  const all = open.reduce((a, b) => a + b);
  return open.map((v) => v / all);
};

/** A 200x200 timeline: a backdrop (black unless given), then the layers. */
const scene = (layers: Layer[], extra: Partial<Timeline> = {}, bg: RGBA = BLACK): Timeline => tlOf(SIZE, SIZE, [backdrop(bg), ...layers], extra);

const at = (bytes: ArrayLike<number>, x: number, y: number) => px(bytes, SIZE, x, y);

/** The red channel along row `y`. */
const row = (bytes: ArrayLike<number>, y: number, width = SIZE): number[] => Array.from({ length: width }, (_, x) => px(bytes, width, x, y)[0]);

/**
 * The 40x40 square at the centre of the frame, sliding right at 40 px a frame: at shutter open it
 * is 10 px left of where it is at the frame (columns 70..109), at close 10 px right (90..129).
 */
const slider = (color: RGBA = WHITE, tracks: Record<string, number | Track> = {}, over: Partial<Layer> = {}): Layer =>
  rect("sq", 40, 40, color, { posX: through(100, 40), ...tracks }, { ...BLUR, ...over });

/** Every channel within `tolerance` of the expected value. */
function expectNear(actual: number[], expected: number[], tolerance = 2): void {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((v, i) => {
    expect(Math.abs(v - expected[i]!), `channel ${i} of [${actual}] against [${expected}]`).toBeLessThanOrEqual(tolerance);
  });
}

/** The world matrix of a `w` x `h` box whose centre is at (x, y), scaled about that centre. */
const boxAt = (x: number, y: number, w: number, h: number, sx = 1, sy = 1): Mat4 =>
  multiply(multiply(translation(x, y, 0), scaling(sx, sy, 1)), translation(-w / 2, -h / 2, 0));

test.beforeEach(async ({ page }) => {
  await openHarness(page);
});

test("a still layer is identical with blur on and off", async ({ page }) => {
  // Every layer has motion blur on and none of them moves at this frame; the last one starts moving later.
  const tl = scene(
    [
      rect("a", 100, 60, WHITE, { posX: 70, posY: 50, rotate: 20 }, BLUR),
      rect("b", 80, 80, RED, { posX: 140, posY: 130, posZ: 120, tiltY: 40, opacity: 0.7 }, BLUR),
      rect("c", 60, 60, grey(128), { posX: 60, posY: 150 }, { ...BLUR, blend: "screen" }),
      text("t", "Still", { size: 40 }, { posX: 110, posY: 100 }, BLUR),
      rect("d", 30, 30, GREEN, { posX: { keys: [{ f: 20, v: 30 }, { f: 30, v: 170 }] }, posY: 30 }, BLUR),
    ],
    { ...camera({ yaw: 10, zoom: 1.2 }), ...finish({ vignette: 0.5, rgbsplit: 2 }) },
    NAVY,
  );
  const off = await render(page, tl, FRAME, SHARP);
  const on = await render(page, tl, FRAME, BLURRED);
  expect(differing(on, off)).toBe(0);
  // The picture is not empty: the comparison is of something. (The vignette dims the green square in its corner.)
  expect(count(off, (r, g, b) => r > 200 && g > 200 && b > 200)).toBeGreaterThan(2000);
  expect(count(off, (r, g, b) => g > 100 && r < 40 && b < 40)).toBeGreaterThan(400);
  // And the same at every other number of taps, and with no quality given (the final quality).
  for (const blurTaps of [2, 3, 16, 32]) expect(differing(await render(page, tl, FRAME, { blurTaps }), off), `${blurTaps} taps`).toBe(0);
  expect(differing(await render(page, tl, FRAME), off)).toBe(0);
  // At the preview's half scale too.
  const small = await render(page, tl, FRAME, { blurTaps: 1, scale: 0.5 });
  expect(small).toHaveLength(100 * 100 * 4);
  expect(differing(await render(page, tl, FRAME, { blurTaps: 12, scale: 0.5 }), small)).toBe(0);
});

test("a moving edge becomes a ramp", async ({ page }) => {
  // 40x40 white square in 200x200, open 10 px left of model, close 10 px right, taps 12.
  const tl = scene([slider()]);
  const recipe = frameRecipe(tl, FRAME);
  const sq = recipe.picture.layers[1]!;
  expect([sq.open[12], sq.model[12], sq.close[12]]).toEqual([expect.closeTo(70, 9), expect.closeTo(80, 9), expect.closeTo(90, 9)]);

  const bytes = await render(page, tl, FRAME, BLURRED);
  // Where the square is at every tap (columns 90..109) it is solid.
  expect(at(bytes, 100, 100)).toEqual(OPAQUE_WHITE);
  for (const x of [91, 108]) expect(at(bytes, x, 100)).toEqual(OPAQUE_WHITE);

  // At the frame the leading edge is at x 120 and the trailing edge at x 80.
  // 5 px outside either: some taps cover the pixel and some do not.
  for (const x of [124, 125, 75, 74]) {
    const v = at(bytes, x, 100)[0];
    expect(v, `column ${x}`).toBeGreaterThan(0);
    expect(v, `column ${x}`).toBeLessThan(255);
  }
  // 15 px outside: beyond where the square is at shutter open or close.
  for (const x of [134, 135, 65, 64]) expect(at(bytes, x, 100), `column ${x}`).toEqual(OPAQUE_BLACK);

  // The edge is a soft ramp from where the edge is at open to where it is at close: a pixel's value is
  // the share of the light that comes in while the square covers it, to within half of the strongest tap.
  const values = row(bytes, 100);
  const halfTap = (255 * Math.max(...openAt(12))) / 2 + 2;
  for (let x = 60; x < 140; x++) {
    const centre = x + 0.5;
    const share = Math.min(letIn((centre - 70) / 20), letIn((130 - centre) / 20));
    expect(Math.abs(values[x]! - 255 * share), `column ${x} is ${values[x]}`).toBeLessThanOrEqual(halfTap);
  }
  // It only ever rises towards the square and falls away from it.
  for (let x = 61; x <= 100; x++) expect(values[x]!, `column ${x}`).toBeGreaterThanOrEqual(values[x - 1]!);
  for (let x = 101; x < 140; x++) expect(values[x]!, `column ${x}`).toBeLessThanOrEqual(values[x - 1]!);
  // The same on both sides: the taps are centred on the frame.
  for (let k = 0; k < 40; k++) expect(Math.abs(values[60 + k]! - values[139 - k]!), `${k} px in`).toBeLessThanOrEqual(1);

  // Across the motion nothing is blurred: the top and bottom edges stay hard.
  expect(at(bytes, 100, 80)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 100, 79)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 100, 119)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 100, 120)).toEqual(OPAQUE_BLACK);
  // Grey from a white layer: the three channels move together, and the frame stays opaque.
  expect(count(bytes, (r, g, b, a) => r !== g || g !== b || a !== 255)).toBe(0);

  // The same recipe draws the same picture again.
  expect(differing(await render(page, tl, FRAME, BLURRED), bytes)).toBe(0);
});

test("the edge of what goes fast is an even slope, not a row of ghosts, and what goes slowly takes few taps", async ({ page }) => {
  // The square crosses 80 px while the shutter is open: twice its own width. So it is nowhere for the whole time, and for the longest where it is at the frame.
  const fast = row(await render(page, scene([slider(WHITE, { posX: through(100, 160) })]), FRAME), 100);
  for (let x = 40; x < 160; x++) {
    const centre = x + 0.5;
    const share = letIn((centre - 40) / 80) - letIn((centre - 80) / 80);
    expect(Math.abs(fast[x]! - 255 * share), `column ${x} is ${fast[x]}`).toBeLessThanOrEqual(4);
  }
  // It has no ends: the smear comes out of nothing and goes back into it, where a shutter that is open or shut would leave a step in its slope.
  const slope = (x: number): number => fast[x + 1]! - fast[x]!;
  expect([slope(40), slope(41), slope(157), slope(158)].every((v) => Math.abs(v) <= 1), `${fast.slice(38, 48)}`).toBe(true);
  expect(slope(78)).toBeGreaterThanOrEqual(4);
  // At a pixel and a half there are two. The edge is between 79.25 and 80.75, so three parts in sixteen of column 79 are white, and thirteen of column 80.
  const slow = scene([slider(WHITE, { posX: through(100, 3) })]);
  const few = await render(page, slow, FRAME);
  expect(differing(few, await render(page, slow, FRAME, { blurTaps: 2 }))).toBe(0);
  expect(row(few, 100).slice(76, 84)).toEqual([0, 0, 0, 48, 207, 255, 255, 255]);
});

test("what is squeezed and goes fast is what it would be if it were drawn at every moment", async ({ page }) => {
  // Lines and letters on a floor that goes by sideways, 80 px while the shutter is open. A pixel covers many texels of it.
  // They add their light to one another: then it makes no difference that each of them is blurred by itself.
  const LIGHT: Partial<Layer> = { ...BLUR, blend: "add" };
  const floor = (x: number, z: number): Record<string, number | Track> => ({ posX: through(x, 160), posY: 150, posZ: z, tiltX: 78 });
  const tl = scene([
    ...Array.from({ length: 9 }, (_, i) => rect(`l${i}`, 6, 700, grey(70), floor(i * 50 - 100, 60), LIGHT)),
    ...Array.from({ length: 5 }, (_, i) => rect(`c${i}`, 700, 5, rgb(60, 0, 0), floor(100, i * 60 - 100), LIGHT)),
    text("t", "HILL", { size: 130, color: grey(120) }, floor(120, 40), LIGHT),
  ]);
  const recipe = frameRecipe(tl, FRAME);
  const between = (a: Mat4, b: Mat4, t: number): Mat4 => a.map((v, i) => v + (b[i]! - v) * t);
  const times = openAt(128);
  const sum = new Float64Array(SIZE * SIZE * 4);
  for (const [k, light] of times.entries()) {
    const layers = recipe.picture.layers.map((layer) => (layer.kind === "backdrop" ? layer : { ...layer, model: between(layer.open, layer.close, (k + 0.5) / times.length) }));
    (await renderRecipe(page, { ...recipe, picture: { ...recipe.picture, layers } }, SHARP)).forEach((v, i) => (sum[i]! += v * light));
  }
  const now = await renderRecipe(page, recipe);
  const off = now.map((v, i) => Math.abs(v - sum[i]!));
  expect(off.reduce((a, b) => Math.max(a, b))).toBeLessThanOrEqual(12);
  expect(off.filter((v) => v > 6).length / sum.filter((v) => v > 20 && v < 255).length).toBeLessThan(0.01);
});

test("taps 1 gives a hard edge", async ({ page }) => {
  const bytes = await render(page, scene([slider()]), FRAME, SHARP);
  // The same pixels, 5 px outside the edges of the square where it is at the frame (columns 80..119).
  for (const x of [124, 125, 75, 74]) expect(at(bytes, x, 100), `column ${x}`).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 119, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 120, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 80, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 79, 100)).toEqual(OPAQUE_BLACK);
  expect(count(bytes, isWhite)).toBe(40 * 40);
  expect(count(bytes, partial)).toBe(0);
});

test("a camera push smears away from the centre", async ({ page }) => {
  // Camera open zoom 1, close zoom 1.2. Two 8x8 dots: one down and to the right of the centre of
  // the frame, at (150, 150), and one straight above it, at (100, 40).
  const tl = scene(
    [rect("diagonal", 8, 8, WHITE, { posX: 150, posY: 150 }, BLUR), rect("above", 8, 8, WHITE, { posX: 100, posY: 40 }, BLUR)],
    camera({ zoom: through(1.1, 0.4) }),
  );
  const recipe = frameRecipe(tl, FRAME);
  const zoomed = (zoom: number) => frameRecipe(scene([], camera({ zoom })), 0).picture.camera.viewProj;
  recipe.picture.camera.open.forEach((v, i) => expect(v).toBeCloseTo(zoomed(1)[i]!, 9));
  recipe.picture.camera.close.forEach((v, i) => expect(v).toBeCloseTo(zoomed(1.2)[i]!, 9));

  const sharp = await render(page, tl, FRAME, SHARP);
  const blurred = await render(page, tl, FRAME, BLURRED);
  const lower = { x0: 120, y0: 120, x1: 199, y1: 199 };
  const upper = { x0: 60, y0: 0, x1: 140, y1: 80 };

  // The dot on the diagonal: at zoom 1 it is centred on (150, 150), at zoom 1.2 on (160, 160).
  const dot = boundsIn(sharp, SIZE, lower, lit)!;
  const streak = boundsIn(blurred, SIZE, lower, lit)!;
  expect(dot.x1 - dot.x0).toBeLessThanOrEqual(10);
  expect(dot.y1 - dot.y0).toBeLessThanOrEqual(10);
  // It reaches from the dot at open (inner edge at 146.3) to the dot at close (outer edge at 164.3).
  for (const [inner, outer] of [[streak.x0, streak.x1], [streak.y0, streak.y1]] as const) {
    expect(inner).toBeGreaterThanOrEqual(145);
    expect(inner).toBeLessThanOrEqual(147);
    expect(outer).toBeGreaterThanOrEqual(163);
    expect(outer).toBeLessThanOrEqual(165);
  }
  // Along the line through the centre of the frame (here the diagonal y = x), not across it.
  let along = { min: Infinity, max: -Infinity };
  let acrossMost = 0;
  for (let y = lower.y0; y <= lower.y1; y++) {
    for (let x = lower.x0; x <= lower.x1; x++) {
      if (at(blurred, x, y)[0] === 0) continue;
      along = { min: Math.min(along.min, x + y), max: Math.max(along.max, x + y) };
      acrossMost = Math.max(acrossMost, Math.abs(x - y));
    }
  }
  expect(along.max - along.min).toBeGreaterThanOrEqual(32);
  expect(acrossMost).toBeLessThanOrEqual(11);
  const light = centreOfLight(blurred.map((v, i) => (Math.floor(i / 4 / SIZE) >= 120 ? v : 0)), SIZE)!;
  expect(Math.abs(light.x - light.y)).toBeLessThan(0.25);
  // The middle of the streak is covered by most taps and not by all.
  expect(at(blurred, 155, 155)[0]).toBeGreaterThan(128);
  expect(at(blurred, 155, 155)[0]).toBeLessThan(255);
  expect(at(sharp, 155, 155)).toEqual(OPAQUE_WHITE);

  // The dot above the centre smears straight up: longer, and no wider than the dot at close (9.6 px).
  const dotAbove = boundsIn(sharp, SIZE, upper, lit)!;
  const streakAbove = boundsIn(blurred, SIZE, upper, lit)!;
  expect(streakAbove.y1 - streakAbove.y0).toBeGreaterThanOrEqual(dotAbove.y1 - dotAbove.y0 + 8);
  expect(streakAbove.x1 - streakAbove.x0).toBeLessThanOrEqual(dotAbove.x1 - dotAbove.x0 + 2);
  expect(streakAbove.y0).toBeLessThan(dotAbove.y0);
  expect(streakAbove.y1).toBeGreaterThan(dotAbove.y1);
  expect(Math.abs((streakAbove.x0 + streakAbove.x1 + 1) / 2 - 100)).toBeLessThanOrEqual(1);
});

test("a spinning layer smears along its arc", async ({ page }) => {
  // A 160x20 bar about the centre of the frame, turning 20 degrees a frame: open and close are 10 degrees apart.
  const tl = scene([rect("bar", 160, 20, WHITE, { rotate: through(0, 20) }, BLUR)]);
  const sharp = await render(page, tl, FRAME, SHARP);
  const blurred = await render(page, tl, FRAME, BLURRED);

  // The centre stays solid: near the pivot the bar hardly moves.
  expect(at(blurred, 100, 100)).toEqual(OPAQUE_WHITE);
  for (const [x, y] of [[90, 95], [110, 104], [100, 91], [100, 108]] as const) expect(at(blurred, x, y), `(${x}, ${y})`).toEqual(OPAQUE_WHITE);
  expect(at(blurred, 100, 88)).toEqual(OPAQUE_BLACK);
  expect(at(blurred, 100, 111)).toEqual(OPAQUE_BLACK);

  // Near a tip, 75 px out, the bar's edge sweeps about 13 px: the pixels it sweeps over are covered
  // by some taps only. Unblurred they are outside the bar (rows 90..109).
  for (const [x, y] of [[175, 113], [175, 86], [24, 113], [24, 86]] as const) {
    const v = at(blurred, x, y)[0];
    expect(v, `(${x}, ${y})`).toBeGreaterThan(0);
    expect(v, `(${x}, ${y})`).toBeLessThan(255);
    expect(at(sharp, x, y), `(${x}, ${y}) unblurred`).toEqual(OPAQUE_BLACK);
  }
  // And the part of the tip the bar leaves for some of the time is no longer solid.
  for (const [x, y] of [[175, 92], [175, 107]] as const) {
    expect(at(blurred, x, y)[0], `(${x}, ${y})`).toBeLessThan(255);
    expect(at(blurred, x, y)[0], `(${x}, ${y})`).toBeGreaterThan(0);
    expect(at(sharp, x, y), `(${x}, ${y}) unblurred`).toEqual(OPAQUE_WHITE);
  }

  // Along the arc, not outward: the bar grows no longer, only thicker towards its tips.
  const still = bounds(sharp, SIZE, lit)!;
  const smear = bounds(blurred, SIZE, lit)!;
  expect(still).toEqual({ x0: 20, y0: 90, x1: 179, y1: 109 });
  expect(smear.x0).toBeGreaterThanOrEqual(19);
  expect(smear.x1).toBeLessThanOrEqual(180);
  expect(smear.y0).toBeLessThanOrEqual(85);
  expect(smear.y1).toBeGreaterThanOrEqual(114);
  expect(at(blurred, 185, 100)).toEqual(OPAQUE_BLACK);
  // Partial pixels are many at the tips and absent around the pivot.
  expect(count(blurred, partial)).toBeGreaterThan(1000);
  const middle = { x0: 95, y0: 91, x1: 104, y1: 108 };
  expect(boundsIn(blurred, SIZE, middle, partial)).toBeNull();
});

test("blur never draws outside the union of the tap bounds", async ({ page }) => {
  const plain = await render(page, tlOf(SIZE, SIZE, [backdrop(NAVY)]), FRAME);
  expect(count(plain, isNavy)).toBe(SIZE * SIZE);

  // The sliding square travels over columns 70..129 of rows 80..119.
  const slid = await render(page, scene([slider()], {}, NAVY), FRAME, BLURRED);
  expect(at(slid, 100, 100)).toEqual(OPAQUE_WHITE);
  let outside = 0;
  let touched = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      // 30 px beyond the travel, as the plan has it, and then to the pixel: one pixel of soft edge and no more.
      const far = x < 40 || x >= 160 || y < 50 || y >= 150;
      const beyond = x < 69 || x > 130 || y < 80 || y > 119;
      const navy = isNavy(...at(slid, x, y));
      if (far && !navy) outside++;
      if (beyond && !navy) touched++;
    }
  }
  expect(outside).toBe(0);
  expect(touched).toBe(0);

  // The spinning bar stays inside the circle its corners turn on (radius 80.6), and the square that holds it.
  const spun = await render(page, scene([rect("bar", 160, 20, WHITE, { rotate: through(0, 20) }, BLUR)], {}, NAVY), FRAME, BLURRED);
  let escaped = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (Math.hypot(x + 0.5 - 100, y + 0.5 - 100) > 82 && !isNavy(...at(spun, x, y))) escaped++;
    }
  }
  expect(escaped).toBe(0);

  // A layer that moves across the whole frame during the shutter is bounded only by the frame.
  const flying = await render(page, scene([rect("sq", 20, 20, WHITE, { posX: through(100, 720), posY: 30 }, BLUR)], {}, NAVY), FRAME, BLURRED);
  expect(boundsIn(flying, SIZE, { x0: 0, y0: 41, x1: 199, y1: 199 }, (r, g, b, a) => !isNavy(r, g, b, a))).toBeNull();
  expect(boundsIn(flying, SIZE, { x0: 0, y0: 0, x1: 199, y1: 19 }, (r, g, b, a) => !isNavy(r, g, b, a))).toBeNull();
  expect(count(flying, (r, g, b, a) => !isNavy(r, g, b, a))).toBeGreaterThan(20 * 20 * 5);
});

test("blur keeps the light of a layer: what leaves its edges lands in the smear", async ({ page }) => {
  // The sum of the picture is the square's area, 1600 full pixels, however it is spread.
  const sharp = await render(page, scene([slider()]), FRAME, SHARP);
  expect(coverage(sharp)).toBe(1600);
  for (const blurTaps of [2, 3, 12, 16, 32]) {
    const blurred = await render(page, scene([slider()]), FRAME, { blurTaps });
    expect(Math.abs(coverage(blurred) - 1600) / 1600, `${blurTaps} taps`).toBeLessThan(0.01);
    expect(count(blurred, partial), `${blurTaps} taps`).toBeGreaterThan(0);
  }
  // Moving on a slant, and faster.
  const slant = scene([rect("sq", 40, 40, WHITE, { posX: through(100, 100), posY: through(100, -60) }, BLUR)]);
  expect(coverage(await render(page, slant, FRAME, SHARP))).toBe(1600);
  expect(Math.abs(coverage(await render(page, slant, FRAME, BLURRED)) - 1600) / 1600).toBeLessThan(0.01);
});

test("a drawing in several parts that goes fast is one thing: nothing shows through its seams, and no edge is fatter for them", async ({ page }) => {
  // Black before white, 20 px on while the shutter is open: where two parts meet half of each has gone.
  const drawing = (parts: Layer[], tracks: Record<string, number | Track>, over: Partial<Layer> = {}): Timeline =>
    scene([rect("g", 0, 0, BLACK, tracks, { kind: "group", shape: null, fill: null, ...over }), ...parts.map((part): Layer => ({ ...part, parent: "g" }))], {}, WHITE);
  const whole = [rect("all", 80, 60, BLACK, { posX: 0, posY: 0 }, BLUR)];
  const parts = [
    rect("left", 40, 60, BLACK, { posX: -20, posY: 0 }, BLUR), rect("right", 40, 60, BLACK, { posX: 20, posY: 0 }, BLUR),
    // Their edges lie on those of the whole, and would be drawn twice.
    rect("top", 80, 10, BLACK, { posX: 0, posY: -25 }, BLUR), rect("below", 80, 10, BLACK, { posX: 0, posY: 25 }, BLUR),
  ];
  const slides = { posX: through(100, 40), posY: 100 };
  const turns = { posX: 100, posY: 100, rotate: through(30, 40) };
  // One that is a picture has its motion drawn into it when a group around it turns.
  const tinted: Partial<Layer> = { effects: [{ kind: "tint", values: [1], tracks: {}, colors: [BLACK], colorTracks: {}, every: 0, seed: 0, from: 0 }] };
  for (const [tracks, over] of [[slides, {}], [turns, {}], [slides, tinted], [turns, tinted]] as const) {
    const [one, other] = [await render(page, drawing(whole, tracks, over), FRAME, BLURRED), await render(page, drawing(parts, tracks, over), FRAME, BLURRED)];
    expect(at(other, 100, 100)).toEqual(OPAQUE_BLACK);
    const far = one.reduce((most, value, i) => Math.max(most, Math.abs(value - other[i]!)), 0);
    expect(far).toBeLessThanOrEqual(3);
  }
});

test("blur respects opacity", async ({ page }) => {
  const full = row(await render(page, scene([slider()]), FRAME, BLURRED), 100);
  const half = row(await render(page, scene([slider(WHITE, { opacity: 0.5 })]), FRAME, BLURRED), 100);
  expect(Math.abs(half[100]! - 128)).toBeLessThanOrEqual(2);
  // 5 px outside the edge the square has at the frame: a part of the square's half strength.
  expect(half[124]!).toBeGreaterThan(10);
  expect(half[124]!).toBeLessThan(64);
  for (let x = 0; x < SIZE; x++) expect(Math.abs(half[x]! - full[x]! / 2), `column ${x}`).toBeLessThanOrEqual(2);
  // A fill that is itself half transparent blurs the same way.
  const sheer = row(await render(page, scene([slider(rgb(255, 255, 255, 128))]), FRAME, BLURRED), 100);
  for (let x = 0; x < SIZE; x++) expect(Math.abs(sheer[x]! - full[x]! / 2), `column ${x}`).toBeLessThanOrEqual(2);
  // Over a backdrop that is not black the smear is a mix of the two: white over navy.
  const over = await render(page, scene([slider()], {}, NAVY), FRAME, BLURRED);
  for (let x = 60; x < 140; x++) {
    const [r, g, b, a] = at(over, x, 100);
    expect([g, a], `column ${x}`).toEqual([r, 255]);
    expect(Math.abs(r - full[x]!), `column ${x}`).toBeLessThanOrEqual(1);
    expect(Math.abs(b - (128 + (127 * r) / 255)), `column ${x}`).toBeLessThanOrEqual(1);
  }
});

test("blur respects the blend mode", async ({ page }) => {
  // The amount of the square at each column of the smear, from the plain white square.
  const amount = row(await render(page, scene([slider()]), FRAME, BLURRED), 100).map((v) => v / 255);
  expect(amount[124]!).toBeGreaterThan(0.1);
  expect(amount[124]!).toBeLessThan(0.5);

  // add: a still dark red square with the dark green one sliding over it.
  const add = await render(page, scene([rect("a", 100, 100, rgb(128, 0, 0)), slider(rgb(0, 128, 0), {}, { blend: "add" })]), FRAME, BLURRED);
  expect(at(add, 100, 100)).toEqual([128, 128, 0, 255]);
  expect(at(add, 140, 100)).toEqual([128, 0, 0, 255]);
  for (const x of [72, 80, 124, 127]) expectNear(at(add, x, 100), [128, 128 * amount[x]!, 0, 255]);
  expect(at(add, 124, 100)[1]).toBeGreaterThan(0);
  expect(at(add, 124, 100)[1]).toBeLessThan(128);

  const base = rgb(200, 100, 50);
  const mix = (from: number[], to: number[], t: number) => [...from.map((v, i) => v + (to[i]! - v) * t), 255];

  // multiply: where the grey square is at every tap the backdrop is multiplied by it, and less in the smear.
  const multiplied = await render(page, scene([slider(grey(128), {}, { blend: "multiply" })], {}, base), FRAME, BLURRED);
  expectNear(at(multiplied, 100, 100), [100, 50, 25, 255]);
  expect(at(multiplied, 140, 100)).toEqual([200, 100, 50, 255]);
  for (const x of [72, 80, 124, 127]) expectNear(at(multiplied, x, 100), mix([200, 100, 50], [100.4, 50.2, 25.1], amount[x]!));
  expect(at(multiplied, 124, 100)[0]).toBeGreaterThan(102);
  expect(at(multiplied, 124, 100)[0]).toBeLessThan(198);

  // screen: 1 - (1 - base)(1 - layer), by the amount of the layer.
  const screened = await render(page, scene([slider(grey(128), {}, { blend: "screen" })], {}, base), FRAME, BLURRED);
  expectNear(at(screened, 100, 100), [228, 178, 153, 255]);
  expect(at(screened, 140, 100)).toEqual([200, 100, 50, 255]);
  for (const x of [72, 80, 124, 127]) expectNear(at(screened, x, 100), mix([200, 100, 50], [227.6, 177.8, 152.9], amount[x]!));
});

test("a layer with its own blur off still blurs with the camera", async ({ page }) => {
  // The camera's look point slides 40 px a frame to the left, so the picture slides 20 px to the
  // right during the shutter. The square has motion blur off: its open and close are its model.
  const tl = scene([rect("sq", 40, 40, WHITE)], camera({ lookX: through(100, -40) }));
  const sq = frameRecipe(tl, FRAME).picture.layers[1]!;
  expect(sq.open).toEqual(sq.model);
  expect(sq.close).toEqual(sq.model);

  const blurred = await render(page, tl, FRAME, BLURRED);
  const sharp = await render(page, tl, FRAME, SHARP);
  expect(count(sharp, isWhite)).toBe(40 * 40);
  expect(count(sharp, partial)).toBe(0);
  // The same smear as a square that slides under a still camera.
  const slid = await render(page, scene([slider()]), FRAME, BLURRED);
  for (let x = 0; x < SIZE; x++) expect(Math.abs(at(blurred, x, 100)[0] - at(slid, x, 100)[0]), `column ${x}`).toBeLessThanOrEqual(1);
  expect(at(blurred, 124, 100)[0]).toBeGreaterThan(0);
  expect(at(blurred, 124, 100)[0]).toBeLessThan(255);

  // A layer that travels with the camera stays where it is in the picture, and sharp.
  const together = await render(page, scene([slider()], camera({ lookX: through(100, 40) })), FRAME, BLURRED);
  expect(count(together, isWhite)).toBe(40 * 40);
  expect(count(together, partial)).toBe(0);
  expect(bounds(together, SIZE, lit)).toEqual({ x0: 80, y0: 80, x1: 119, y1: 119 });
});

test("a backdrop is never blurred", async ({ page }) => {
  const paint: Layer["fill"] = { kind: "linear", stops: [{ at: 0, color: WHITE }, { at: 1, color: NAVY }], values: { angle: 0 } };
  const moving = { ...camera({ zoom: through(1.5, 2), lookX: through(100, 300), roll: through(0, 90) }) };
  const tl = tlOf(SIZE, SIZE, [backdrop(BLACK, "bg", { fill: paint, ...BLUR })], moving);
  const sharp = await render(page, tl, FRAME, SHARP);
  expect(differing(await render(page, tl, FRAME, BLURRED), sharp)).toBe(0);
  // The gradient is there, left to right, as under a still camera.
  expect(at(sharp, 2, 100)[0]).toBeGreaterThan(245);
  expect(at(sharp, 197, 100)[0]).toBeLessThan(10);
  expect(differing(await render(page, tlOf(SIZE, SIZE, [backdrop(BLACK, "bg", { fill: paint })]), FRAME, BLURRED), sharp)).toBe(0);

  // Not even one whose matrices say it moves, which no timeline produces.
  const recipe = frameRecipe(tl, FRAME);
  recipe.picture.layers[0]!.open = translation(-40, 0, 0);
  recipe.picture.layers[0]!.close = translation(40, 0, 0);
  expect(differing(await renderRecipe(page, recipe, BLURRED), sharp)).toBe(0);

  // A layer over it blurs; the backdrop behind the smear stays as it was.
  const withSquare = tlOf(SIZE, SIZE, [backdrop(BLACK, "bg", { fill: paint }), slider(RED)]);
  const drawn = await render(page, withSquare, FRAME, BLURRED);
  for (const [x, y] of [[20, 20], [100, 60], [180, 180], [140, 100], [60, 100]] as const) expect(at(drawn, x, y), `(${x}, ${y})`).toEqual(at(sharp, x, y));
  expect(at(drawn, 100, 100)).toEqual([255, 0, 0, 255]);
});

test("every tap count draws, and one past what the shader holds is clamped", async ({ page }) => {
  // A 2 px bar crossing 96 px during the shutter: far enough that every tap leaves its own ghost.
  const tl = scene([rect("bar", 2, 60, WHITE, { posX: through(100, 192) }, BLUR)]);
  const ghosts = (blurTaps: number): Promise<number[]> => render(page, tl, FRAME, { blurTaps });
  /** Each ghost is the bar where it is at one tap, as strong as the shutter is open then. */
  const wanted = (taps: number): number[] => {
    const values = new Array<number>(SIZE).fill(0);
    openAt(taps).forEach((light, i) => {
      const middle = 52 + (96 * (i + 0.5)) / taps;
      for (let x = 0; x < SIZE; x++) values[x]! += 255 * light * Math.max(0, Math.min(x + 1, middle + 1) - Math.max(x, middle - 1));
    });
    return values;
  };

  for (const taps of [1, 2, 3, 12, 16, 32, 64]) {
    const bytes = await ghosts(taps), values = row(bytes, 100);
    wanted(taps).forEach((v, x) => expect(Math.abs(values[x]! - v), `${taps} taps, column ${x} is ${values[x]}`).toBeLessThanOrEqual(1.5));
    // Together they hold its light.    expect(Math.abs(coverage(bytes) - 120) / 120, `${taps} taps`).toBeLessThan(0.03);
    // All of them between where the bar is at open (x 52) and at close (x 148).
    expect(bounds(bytes, SIZE, lit)!.x0, `${taps} taps`).toBeGreaterThanOrEqual(51);
    expect(bounds(bytes, SIZE, lit)!.x1, `${taps} taps`).toBeLessThanOrEqual(149);
  }

  // The shader holds 64 taps, and there they are no ghosts any more but one slope up and one down, as if it were drawn at every moment.
  // More than that is 64, not a crash and not a different picture.
  const most = await ghosts(64), values = row(most, 100);
  wanted(4000).forEach((v, x) => expect(Math.abs(values[x]! - v), `column ${x} is ${values[x]}`).toBeLessThanOrEqual(0.15 * v + 1.5));
  for (const taps of [65, 1000, 1e9, Number.POSITIVE_INFINITY]) expect(differing(await ghosts(taps), most), `${taps} taps`).toBe(0);

  // A count that is no count draws the layer once, as 1 does; a fraction counts down.
  const one = await ghosts(1);
  for (const taps of [0, -3, 0.9, Number.NaN, Number.NEGATIVE_INFINITY]) {
    expect(differing(await ghosts(taps), one), `${taps} taps`).toBe(0);
  }
  expect(differing(await ghosts(2.9), await ghosts(2))).toBe(0);
  expect(differing(await ghosts(12.5), await ghosts(12))).toBe(0);
});

test("open and close within 1e-4 of each other draw one tap, the layer at the frame", async ({ page }) => {
  // Recipes no timeline produces: the layer is in one place at the frame (columns 80..119) and
  // in another at shutter open and close (columns 110..149). One tap draws it where it is at the
  // frame; a blur draws it between open and close. So the picture tells which was used.
  const base = (): FrameRecipe => frameRecipe(scene([rect("sq", 40, 40, WHITE)]), FRAME);
  const atFrame = await renderRecipe(page, base(), BLURRED);
  expect(bounds(atFrame, SIZE, lit)).toEqual({ x0: 80, y0: 80, x1: 119, y1: 119 });

  const layerEnds = (apart: number): FrameRecipe => {
    const recipe = base();
    recipe.picture.layers[1]!.open = boxAt(130, 100, 40, 40);
    const close = boxAt(130, 100, 40, 40);
    close[12] = close[12]! + apart;
    recipe.picture.layers[1]!.close = close;
    return recipe;
  };
  // Equal, and within 1e-4: one tap, whatever the tap count.
  for (const apart of [0, 0.5e-4, -0.5e-4]) {
    expect(differing(await renderRecipe(page, layerEnds(apart), BLURRED), atFrame), `${apart} apart`).toBe(0);
    expect(differing(await renderRecipe(page, layerEnds(apart), { blurTaps: 2 }), atFrame), `${apart} apart, 2 taps`).toBe(0);
  }
  // Further apart: the taps, between open and close.
  for (const apart of [2e-4, -2e-4]) {
    const drawn = await renderRecipe(page, layerEnds(apart), BLURRED);
    expect(bounds(drawn, SIZE, lit), `${apart} apart`).toEqual({ x0: 110, y0: 80, x1: 149, y1: 119 });
    // With one tap asked for, the layer at the frame all the same.
    expect(differing(await renderRecipe(page, layerEnds(apart), SHARP), atFrame), `${apart} apart, 1 tap`).toBe(0);
  }

  // The camera is held to the same measure. Its matrix at open and close looks 30 px to the left
  // of where it looks at the frame, which puts the square 30 px to the right.
  const panned = frameRecipe(scene([], camera({ lookX: 70 })), 0).picture.camera.viewProj;
  const cameraEnds = (apart: number): FrameRecipe => {
    const recipe = base();
    recipe.picture.camera.open = [...panned];
    recipe.picture.camera.close = [...panned];
    recipe.picture.camera.close[12] = panned[12]! + apart;
    return recipe;
  };
  for (const apart of [0, 0.5e-4]) expect(differing(await renderRecipe(page, cameraEnds(apart), BLURRED), atFrame), `camera ${apart} apart`).toBe(0);
  expect(bounds(await renderRecipe(page, cameraEnds(2e-4), BLURRED), SIZE, lit)).toEqual({ x0: 110, y0: 80, x1: 149, y1: 119 });

  // Both must be still: a still layer under a camera that is not, or the reverse, is blurred.
  const mixed = layerEnds(0);
  mixed.picture.camera.open = [...panned];
  mixed.picture.camera.close = [...panned];
  mixed.picture.camera.close[12] = panned[12]! + 2e-4;
  expect(bounds(await renderRecipe(page, mixed, BLURRED), SIZE, lit)).toEqual({ x0: 140, y0: 80, x1: 179, y1: 119 });
});

test("a blurred layer at the edge of the frame neither wraps nor smears the edge", async ({ page }) => {
  // One square sliding out through the right edge (columns 175..214 at the frame) and one
  // through the left (columns -15..24), each 20 px during the shutter.
  const squares = (shift: number): Layer[] => [
    rect("right", 40, 40, WHITE, { posX: through(195 + shift, 40), posY: 50 }, BLUR),
    rect("left", 40, 40, WHITE, { posX: through(5 + shift, -40), posY: 150 }, BLUR),
  ];
  const bytes = await render(page, scene(squares(0)), FRAME, BLURRED);

  // Nothing comes back in at the other side, and nothing is drawn away from the squares.
  expect(boundsIn(bytes, SIZE, { x0: 0, y0: 0, x1: 163, y1: 99 }, lit)).toBeNull();
  expect(boundsIn(bytes, SIZE, { x0: 36, y0: 100, x1: 199, y1: 199 }, lit)).toBeNull();
  expect(boundsIn(bytes, SIZE, { x0: 0, y0: 0, x1: 199, y1: 29 }, lit)).toBeNull();
  expect(boundsIn(bytes, SIZE, { x0: 0, y0: 70, x1: 199, y1: 129 }, lit)).toBeNull();
  expect(boundsIn(bytes, SIZE, { x0: 0, y0: 170, x1: 199, y1: 199 }, lit)).toBeNull();
  // The trailing edges are ramps as anywhere; the columns at the frame's edge are inside the square at every tap.
  expect(at(bytes, 199, 50)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 0, 150)).toEqual(OPAQUE_WHITE);
  for (const [x, y] of [[170, 50], [29, 150]] as const) {
    expect(at(bytes, x, y)[0], `(${x}, ${y})`).toBeGreaterThan(0);
    expect(at(bytes, x, y)[0], `(${x}, ${y})`).toBeLessThan(255);
  }

  // The same scene in a frame 60 px wider on each side, where nothing leaves: the middle 200
  // columns are the same picture. (A layer at depth 0 is drawn one to one in a frame of any width.)
  const wide = await render(page, tlOf(320, SIZE, [backdrop(BLACK), ...squares(60)]), FRAME, BLURRED);
  let worst = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) worst = Math.max(worst, Math.abs(at(bytes, x, y)[0] - px(wide, 320, x + 60, y)[0]));
  }
  expect(worst).toBeLessThanOrEqual(1);
  // There the whole of each smear is on the frame, and its light is the square's.
  expect(Math.abs(coverage(wide) - 3200) / 3200).toBeLessThan(0.01);

  // A square that has left the frame by shutter close: the taps that are off the frame add nothing,
  // and those on it count for their share only.
  const leaving = await render(page, scene([rect("sq", 40, 40, WHITE, { posX: through(215, 160) }, BLUR)]), FRAME, BLURRED);
  expect(boundsIn(leaving, SIZE, { x0: 0, y0: 0, x1: 153, y1: 199 }, lit)).toBeNull();
  expect(at(leaving, 199, 100)[0]).toBeGreaterThan(0);
  expect(at(leaving, 199, 100)[0]).toBeLessThan(255);
  expect(count(leaving, isWhite)).toBe(0);
});

test("a moving text blurs along its motion and stays centred where the unblurred text is", async ({ page }) => {
  const W = 400;
  const H = 200;
  const draw = (layer: Layer, quality: { blurTaps: number }) => renderPicture(page, tlOf(W, H, [backdrop(BLACK), layer]), FRAME, {}, quality);
  const inkOf = (bytes: Uint8Array) => bounds(bytes, W, lit)!;

  // Sliding 40 px during the shutter, anchored at its centre, its left and its right in turn:
  // the anchor is applied after the text is measured, and must be applied alike to every tap.
  for (const anchorX of [0.5, 0, 1]) {
    const posX = 200 + (anchorX - 0.5) * 150;
    const word = text("t", "Halo", { size: 60 }, { posX: through(posX, 80) }, { ...BLUR, anchorX });
    const sharp = await draw(word, SHARP);
    const blurred = await draw(word, BLURRED);
    const still = inkOf(sharp.bytes);
    const smear = inkOf(blurred.bytes);
    const label = `anchor ${anchorX}`;

    // Along the motion: 20 px further each way, less the soft ends.
    expect(smear.x0, label).toBeLessThanOrEqual(still.x0 - 15);
    expect(smear.x0, label).toBeGreaterThanOrEqual(still.x0 - 21);
    expect(smear.x1, label).toBeGreaterThanOrEqual(still.x1 + 15);
    expect(smear.x1, label).toBeLessThanOrEqual(still.x1 + 21);
    // Not across it.
    expect(Math.abs(smear.y0 - still.y0), label).toBeLessThanOrEqual(1);
    expect(Math.abs(smear.y1 - still.y1), label).toBeLessThanOrEqual(1);
    // Its centre is the unblurred text's centre, and so is its light.
    const centre = centreOfLight(sharp.bytes, W)!;
    const blurredCentre = centreOfLight(blurred.bytes, W)!;
    expect(Math.abs(blurredCentre.x - centre.x), label).toBeLessThan(0.5);
    expect(Math.abs(blurredCentre.y - centre.y), label).toBeLessThan(0.5);
    expect(Math.abs(coverage(blurred.bytes) - coverage(sharp.bytes)) / coverage(sharp.bytes), label).toBeLessThan(0.01);
    // The letters are smeared: far fewer pixels at full strength.
    expect(count(blurred.bytes, (r) => r === 255), label).toBeLessThan(count(sharp.bytes, (r) => r === 255) * 0.5);
  }

  // Turning about its anchor at a corner of its box: every tap turns about the same point, so
  // the ink nearest the anchor stays put and sharp while the far end sweeps.
  const turning = text("t", "Halo", { size: 60 }, { posX: 120, posY: 100, rotate: through(0, 40) }, { ...BLUR, anchorX: 0, anchorY: 0.5 });
  const sharp = await draw(turning, SHARP);
  const blurred = await draw(turning, BLURRED);
  const still = inkOf(sharp.bytes);
  const smear = inkOf(blurred.bytes);
  // The end at the anchor hardly moves (the corners of the first letter swing a few pixels); the far end sweeps up and down.
  expect(Math.abs(smear.x0 - still.x0)).toBeLessThanOrEqual(6);
  expect(smear.x1).toBeLessThanOrEqual(still.x1 + 3);
  expect(smear.y0).toBeLessThan(still.y0 - 5);
  expect(smear.y1).toBeGreaterThan(still.y1 + 5);
  const centre = centreOfLight(sharp.bytes, W)!;
  const blurredCentre = centreOfLight(blurred.bytes, W)!;
  expect(Math.abs(blurredCentre.x - centre.x)).toBeLessThan(1.5);
  expect(Math.abs(blurredCentre.y - centre.y)).toBeLessThan(1.5);
});

test("an image blurs like any layer", async ({ page }) => {
  // The placeholder of a missing image, 60x60 on a white backdrop, sliding 20 px during the shutter:
  // columns 70..129 at the frame, with a 2 px outline in a dark red.
  const tl = tlOf(SIZE, SIZE, [backdrop(WHITE), image("i", "missing:badge", { posX: through(100, 40) }, BLUR)], sources(source("missing:badge", 60, 60)));
  const sharp = await render(page, tl, FRAME, SHARP);
  const blurred = await render(page, tl, FRAME, BLURRED);
  const drawn = (r: number, g: number, b: number) => r !== 255 || g !== 255 || b !== 255;
  expect(bounds(sharp, SIZE, drawn)).toEqual({ x0: 70, y0: 70, x1: 129, y1: 129 });
  const smear = bounds(blurred, SIZE, drawn)!;
  expect(smear.x0).toBeGreaterThanOrEqual(60);
  expect(smear.x0).toBeLessThanOrEqual(62);
  expect(smear.x1).toBeGreaterThanOrEqual(137);
  expect(smear.x1).toBeLessThanOrEqual(139);
  expect([smear.y0, smear.y1]).toEqual([70, 129]);
  // The outline at the left edge is spread thin: where it is at the frame, one tap in twelve still has it.
  expect(at(sharp, 70, 100)).toEqual([196, 50, 39, 255]);
  expect(at(blurred, 70, 100)[1]).toBeGreaterThan(200);
  expect(at(blurred, 70, 100)[1]).toBeLessThan(250);
  // The top outline runs along the motion and keeps its darkness where every tap has it.
  expect(at(blurred, 100, 70)).toEqual(at(sharp, 100, 70));
});

test("at full size a still frame is identical with blur on and off, and a moving layer blurs", async ({ page }) => {
  const W = 1080;
  const H = 1920;
  const layers = (speed: number): Layer[] => [
    backdrop(NAVY),
    rect("card", 760, 940, WHITE, { posX: speed === 0 ? 540 : through(540, speed), tiltY: 20 }, BLUR),
    text("title", "Halo One", { size: 120, color: rgb(13, 13, 14) }, { posY: 700, posZ: -40 }, BLUR),
    rect("dot", 56, 56, RED, { posX: 300, posY: 1500 }, BLUR),
  ];
  const still = tlOf(W, H, layers(0), camera({ zoom: 1.06, yaw: 8 }));
  const off = await renderPicture(page, still, FRAME, {}, SHARP);
  const on = await renderPicture(page, still, FRAME, {}, BLURRED);
  expect([on.width, on.height]).toEqual([W, H]);
  expect(differing(on.bytes, off.bytes)).toBe(0);
  expect(count(off.bytes, isWhite)).toBeGreaterThan(400000);

  // The card slides 100 px during the shutter; the text and the dot do not move.
  const moving = tlOf(W, H, layers(200), camera({ zoom: 1.06, yaw: 8 }));
  const sharp = await renderPicture(page, moving, FRAME, {}, SHARP);
  const blurred = await renderPicture(page, moving, FRAME, {}, BLURRED);
  expect(differing(sharp.bytes, off.bytes)).toBe(0);
  const changed = differing(blurred.bytes, sharp.bytes);
  expect(changed).toBeGreaterThan(100000);
  // Only around the card's two upright edges: the top and bottom of the frame are as they were.
  const band = W * 300 * 4;
  expect(differing(blurred.bytes.subarray(0, band), sharp.bytes.subarray(0, band))).toBe(0);
  expect(differing(blurred.bytes.subarray(blurred.bytes.length - band), sharp.bytes.subarray(sharp.bytes.length - band))).toBe(0);
  // The card's light is kept, to the share the dark title and the dot take from it.
  expect(Math.abs(coverage(blurred.bytes, 0) - coverage(sharp.bytes, 0)) / coverage(sharp.bytes, 0)).toBeLessThan(0.01);
  expect(count(blurred.bytes, (r, g, b, a) => a !== 255)).toBe(0);
});

test("blur is measured in frame pixels: at half scale it is the same picture at half size", async ({ page }) => {
  // The square is 20x20 output pixels on columns 40..59 and slides 10 of them.
  const bytes = await render(page, scene([slider()]), FRAME, { blurTaps: 12, scale: 0.5 });
  expect(bytes).toHaveLength(100 * 100 * 4);
  const values = row(bytes, 50, 100);
  expect(values[50]).toBe(255);
  for (const x of [62, 37]) {
    expect(values[x]!, `column ${x}`).toBeGreaterThan(0);
    expect(values[x]!, `column ${x}`).toBeLessThan(255);
  }
  for (const x of [67, 68, 32, 31]) expect(values[x]!, `column ${x}`).toBe(0);
  for (let x = 30; x < 70; x++) {
    const centre = x + 0.5;
    const share = Math.min(letIn((centre - 35) / 10), letIn((65 - centre) / 10));
    expect(Math.abs(values[x]! - 255 * share), `column ${x} is ${values[x]}`).toBeLessThanOrEqual((255 * Math.max(...openAt(12))) / 2 + 2);
  }
  expect(Math.abs(coverage(bytes) - 400) / 400).toBeLessThan(0.01);
});

test("a moving layer that passes the camera plane is still cut at it", async ({ page }) => {
  // The floor of the renderer's test, sliding sideways 100 px during the shutter: it lies 50 px
  // below the eye line and runs from far in front of the camera to far behind it. At every tap
  // its far edge projects to row 106.1, and the half behind the camera must stay undrawn.
  const tl = scene([rect("floor", 4000, 4000, WHITE, { posX: through(100, 200), posY: 150, tiltX: 90 }, BLUR)], {}, NAVY);
  const bytes = await render(page, tl, FRAME, BLURRED);
  for (const x of [0, 100, 199]) {
    expect(at(bytes, x, 199)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, x, 150)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, x, 108)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, x, 103)).toEqual(OPAQUE_NAVY);
    expect(at(bytes, x, 50)).toEqual(OPAQUE_NAVY);
    expect(at(bytes, x, 0)).toEqual(OPAQUE_NAVY);
  }
  // All floor or all backdrop, but for row 106, which the horizon runs through.
  expect(count(bytes, (r, g, b, a) => isWhite(r, g, b, a) || isNavy(r, g, b, a))).toBe(SIZE * (SIZE - 1));
  // Sliding along itself changes nothing. (With more taps each takes fewer reads, which on the horizon may tell by a few levels.)
  const still = await render(page, tl, FRAME, SHARP);
  let [horizon, elsewhere] = [0, 0];
  for (let i = 0; i < bytes.length; i++) {
    const off = Math.abs(bytes[i]! - still[i]!);
    if (Math.floor(i / 4 / SIZE) === 106) horizon = Math.max(horizon, off);
    else elsewhere = Math.max(elsewhere, off);
  }
  expect(horizon).toBeLessThanOrEqual(12);
  expect(elsewhere).toBe(0);

  // The floor coming towards the camera, in two ways that a layer wholly in front of the camera
  // would not be drawn through:
  //  - its middle comes from 100 px in front of the eye to under 1 px from the eye's plane, which
  //    for a layer in front of the camera would be a hundredfold growth;
  //  - its near edge passes the camera's plane during the shutter: in front of it at open (z -200,
  //    the eye being at z -277.78), behind it at close (z -400).
  // Either way every tap shows floor from the horizon down, cut at the camera's plane.
  for (const [open, close] of [[-177.78, -277], [1800, 1600]] as const) {
    const coming = scene([rect("floor", 4000, 4000, WHITE, { posY: 150, posZ: across(open, close), tiltX: 90 }, BLUR)], {}, NAVY);
    const drawn = await render(page, coming, FRAME, BLURRED);
    const label = `z ${open} to ${close}`;
    for (const x of [0, 100, 199]) {
      expect(at(drawn, x, 199), label).toEqual(OPAQUE_WHITE);
      expect(at(drawn, x, 150), label).toEqual(OPAQUE_WHITE);
      expect(at(drawn, x, 110), label).toEqual(OPAQUE_WHITE);
      expect(at(drawn, x, 101), label).toEqual(OPAQUE_NAVY);
      expect(at(drawn, x, 50), label).toEqual(OPAQUE_NAVY);
      expect(at(drawn, x, 0), label).toEqual(OPAQUE_NAVY);
    }
    // Nothing but floor and backdrop, and the mix of the two where the far edge moves.
    expect(count(drawn, (r, g, b, a) => r !== g || a !== 255 || Math.abs(b - (128 + (127 * r) / 255)) > 1), label).toBe(0);
  }
});

test("blur makes no new texture: the taps share the one the layer has", async ({ page }) => {
  const tl = scene([slider()]);
  await render(page, tl, FRAME, SHARP);
  const before = await rasterStats(page);
  await render(page, tl, FRAME, BLURRED);
  await render(page, tl, FRAME + 0.5, BLURRED);
  await render(page, tl, FRAME, { blurTaps: 32 });
  expect((await rasterStats(page)).rasters).toBe(before.rasters);
});

test.describe("degenerate geometry inside the shutter draws nothing", () => {
  /** The backdrop alone: what every case below must be equal to, to the byte. */
  const plain = (page: Page) => render(page, tlOf(SIZE, SIZE, [backdrop(NAVY)]), FRAME);
  /** A recipe with the white 40x40 square, still, at the centre of the frame, over navy. */
  const withSquare = (): FrameRecipe => frameRecipe(scene([rect("sq", 40, 40, WHITE)], {}, NAVY), FRAME);

  test("a tap whose homography is singular", async ({ page }) => {
    const backdropOnly = await plain(page);
    // The square flips over during the shutter: at open it faces one way, at close it is mirrored.
    // Halfway its width is nothing. Three taps put one exactly there; twelve do not.
    const flip = withSquare();
    flip.picture.layers[1]!.close = boxAt(100, 100, 40, 40, -1, 1);
    expect(differing(await renderRecipe(page, flip, { blurTaps: 3 }), backdropOnly)).toBe(0);
    const twelve = await renderRecipe(page, flip, BLURRED);
    expect(count(twelve, (r, g, b, a) => !isNavy(r, g, b, a))).toBeGreaterThan(1000);
    expect(count(twelve, (r, g, b, a) => r !== g || a !== 255 || Math.abs(b - (128 + (127 * r) / 255)) > 1)).toBe(0);

    // The same in a timeline: a card turning past edge-on, 80 to 100 degrees, as seen from straight ahead.
    const turning = scene([rect("sq", 40, 40, WHITE, { tiltY: across(80, 100) }, BLUR)], {}, NAVY);
    expect(differing(await render(page, turning, FRAME, { blurTaps: 3 }), backdropOnly)).toBe(0);
    expect(differing(await render(page, turning, FRAME, BLURRED), backdropOnly)).toBe(0); // edge-on at the frame itself
  });

  test("a layer that crosses behind the camera during the shutter", async ({ page }) => {
    const backdropOnly = await plain(page);
    // The eye is at z -277.78. The square comes from 177.78 px in front of it (z -100) to 22.22 px
    // behind it (z -300), and the other way round. At the frame it is in front, at z -200.
    for (const [open, close] of [[-100, -300], [-300, -100]] as const) {
      const tl = scene([rect("sq", 40, 40, WHITE, { posZ: across(open, close) }, BLUR)], {}, NAVY);
      const label = `z ${open} to ${close}`;
      expect(differing(await render(page, tl, FRAME, BLURRED), backdropOnly), label).toBe(0);
      expect(differing(await render(page, tl, FRAME, { blurTaps: 2 }), backdropOnly), label).toBe(0);
      // Without blur it is drawn where it is at the frame: the blur is what found it degenerate.
      expect(count(await render(page, tl, FRAME, SHARP), isWhite), label).toBeGreaterThan(100 * 100);
    }
    // Behind the camera for the whole of the shutter, moving or not.
    const behind = scene([rect("sq", 40, 40, WHITE, { posZ: across(-400, -3000) }, BLUR)], {}, NAVY);
    expect(differing(await render(page, behind, FRAME, BLURRED), backdropOnly)).toBe(0);
    // Ending exactly at the eye.
    const toTheEye = scene([rect("sq", 40, 40, WHITE, { posZ: across(0, -FOCAL) }, BLUR)], {}, NAVY);
    expect(differing(await render(page, toTheEye, FRAME, BLURRED), backdropOnly)).toBe(0);
  });

  test("a zero scale at open or close", async ({ page }) => {
    const backdropOnly = await plain(page);
    const cases: Record<string, Layer> = {
      "scale 0 at open": rect("sq", 40, 40, WHITE, { scaleX: across(0, 1), scaleY: across(0, 1) }, BLUR),
      "scale 0 at close": rect("sq", 40, 40, WHITE, { scaleX: across(1, 0), scaleY: across(1, 0) }, BLUR),
      "scale 0 on one axis at open": rect("sq", 40, 40, WHITE, { scaleX: across(0, 1) }, BLUR),
      "scale 0 on one axis at close": rect("sq", 40, 40, WHITE, { scaleY: across(1, 0) }, BLUR),
      "scale 0 at both": rect("sq", 40, 40, WHITE, { scaleX: 0, scaleY: 0 }, BLUR),
    };
    for (const [name, layer] of Object.entries(cases)) {
      const tl = scene([layer], {}, NAVY);
      expect(differing(await render(page, tl, FRAME, BLURRED), backdropOnly), name).toBe(0);
      expect(differing(await render(page, tl, FRAME, { blurTaps: 2 }), backdropOnly), name).toBe(0);
    }
    // At the frame the first of them is half size: one tap draws it, so it is the blur that drops it.
    expect(count(await render(page, scene([cases["scale 0 at open"]!], {}, NAVY), FRAME, SHARP), isWhite)).toBe(20 * 20);

    // A scale that is small at open and not zero is a layer like any other.
    const growing = await render(page, scene([rect("sq", 40, 40, WHITE, { scaleX: across(0.25, 1), scaleY: across(0.25, 1) }, BLUR)], {}, NAVY), FRAME, BLURRED);
    expect(at(growing, 100, 100)).toEqual(OPAQUE_WHITE);
    expect(count(growing, (r, g, b, a) => !isNavy(r, g, b, a))).toBeGreaterThan(30 * 30);
  });

  test("a camera zoom of zero or a billion at one end of the shutter", async ({ page }) => {
    const backdropOnly = await plain(page);
    // The recipe clamps the zoom to 0.001..1000. Between either limit and a zoom of 1 the square's
    // size on screen changes a thousandfold while the shutter is open: there is no picture of that.
    const ends: [number, number][] = [[0, 1], [1, 0], [1, 1e9], [1e9, 1], [0, 1e9], [1e9, 0]];
    for (const [open, close] of ends) {
      const tl = scene([rect("sq", 40, 40, WHITE, {}, BLUR)], camera({ zoom: across(open, close) }), NAVY);
      const label = `zoom ${open} to ${close}`;
      const recipe = frameRecipe(tl, FRAME);
      expect([...recipe.picture.camera.open, ...recipe.picture.camera.close, ...recipe.picture.camera.viewProj].every(Number.isFinite), label).toBe(true);
      expect(differing(await render(page, tl, FRAME, BLURRED), backdropOnly), label).toBe(0);
      expect(differing(await render(page, tl, FRAME, { blurTaps: 2 }), backdropOnly), label).toBe(0);
    }

    // A fast zoom that is not out of all proportion is a blur: every pixel a mix of the backdrop
    // and the square, opaque, with no stray colour. Here the square grows fortyfold.
    const fast = await render(page, scene([rect("sq", 40, 40, WHITE, {}, BLUR)], camera({ zoom: across(1, 40) }), NAVY), FRAME, BLURRED);
    expect(count(fast, (r, g, b, a) => r !== g || a !== 255 || Math.abs(b - (128 + (127 * r) / 255)) > 1)).toBe(0);
    expect(at(fast, 100, 100)).toEqual(OPAQUE_WHITE);
    expect(at(fast, 2, 2)[0]).toBeGreaterThan(0);
    expect(at(fast, 2, 2)[0]).toBeLessThan(255);

    // A camera matrix that is truly degenerate at one end: the eye on its own look point.
    const stuck = multiply(perspective(FOCAL, SIZE, SIZE, 1, 1e6), lookAt([100, 100, 0], [100, 100, 0], [0, -1, 0]));
    for (const end of ["open", "close"] as const) {
      const recipe = withSquare();
      recipe.picture.camera[end] = stuck;
      expect(differing(await renderRecipe(page, recipe, BLURRED), backdropOnly), `the eye on its look point at ${end}`).toBe(0);
    }
  });

  test("matrices that are not finite, or not there, at one end of the shutter", async ({ page }) => {
    const backdropOnly = await plain(page);
    const cases: Record<string, (recipe: FrameRecipe) => void> = {
      "NaN in a layer's open": (r) => { r.picture.layers[1]!.open[12] = Number.NaN; },
      "NaN in a layer's close": (r) => { r.picture.layers[1]!.close[0] = Number.NaN; },
      "Infinity in a layer's open": (r) => { r.picture.layers[1]!.open[5] = Number.POSITIVE_INFINITY; },
      "Infinity in a layer's close": (r) => { r.picture.layers[1]!.close[13] = Number.NEGATIVE_INFINITY; },
      "NaN in the camera's open": (r) => { r.picture.camera.open[5] = Number.NaN; },
      "NaN in the camera's close": (r) => { r.picture.camera.close[15] = Number.NaN; },
      "Infinity in the camera's close": (r) => { r.picture.camera.close[0] = Number.POSITIVE_INFINITY; },
      "a layer's open that is no matrix": (r) => { r.picture.layers[1]!.open = []; },
      "a camera's close that is no matrix": (r) => { r.picture.camera.close = [1, 2, 3]; },
      "a layer with no open": (r) => { delete (r.picture.layers[1] as Partial<DrawLayer>).open; },
      "a camera with no close": (r) => { delete (r.picture.camera as Partial<FrameRecipe["picture"]["camera"]>).close; },
    };
    for (const [name, spoil] of Object.entries(cases)) {
      const recipe = withSquare();
      // Fresh arrays: the recipe's open and close may be the model's own.
      recipe.picture.layers[1]!.open = [...recipe.picture.layers[1]!.open];
      recipe.picture.layers[1]!.close = [...recipe.picture.layers[1]!.close];
      recipe.picture.camera.open = [...recipe.picture.camera.open];
      recipe.picture.camera.close = [...recipe.picture.camera.close];
      spoil(recipe);
      expect(differing(await renderRecipe(page, recipe, BLURRED), backdropOnly), name).toBe(0);
    }
    // And the renderer still draws afterwards, blurred and not.
    expect(count(await renderRecipe(page, withSquare(), BLURRED), isWhite)).toBe(40 * 40);
    expect(at(await render(page, scene([slider()], {}, NAVY), FRAME, BLURRED), 100, 100)).toEqual(OPAQUE_WHITE);
  });
});
