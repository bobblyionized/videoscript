import { expect, test, type Page } from "@playwright/test";
import type { Layer, RGBA, Timeline } from "@videoscript/lang";
import { backdrop, camera, openHarness, rasterStats, renderPicture, rgb, shape, tlOf, type Picture } from "./helpers.js";

// Layers that are turned away from the camera. One axis of such a layer is squeezed on the screen
// and the other is not, and its near part is shown larger than its far part, so one texture has to
// serve several sizes at once.
//
// What a picture ought to be is taken from the engine itself: the same frame drawn four times as
// large, every 4x4 pixels averaged into one. A texture made for that size and pixels a quarter as
// wide leave little for a filter to get wrong.

const SIZE = 300;
const TIMES = 4;

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(255, 255, 255);

const scene = (layers: Layer[], extra: Partial<Timeline> = {}, bg: RGBA = BLACK): Timeline => tlOf(SIZE, SIZE, [backdrop(bg), ...layers], extra);

/** The red channel of a picture. Everything here is grey, so it is the whole picture. */
const greys = (picture: Picture): Float64Array => Float64Array.from({ length: picture.width * picture.height }, (_, i) => picture.bytes[i * 4]!);

/** The frame as it is drawn. */
const drawn = async (page: Page, tl: Timeline): Promise<Float64Array> => greys(await renderPicture(page, tl, 0));

/** The frame as it ought to be: drawn larger, and averaged down. */
async function truth(page: Page, tl: Timeline): Promise<Float64Array> {
  const large = await renderPicture(page, tl, 0, {}, { scale: TIMES });
  expect(large.width).toBe(tl.width * TIMES);
  const fine = greys(large);
  const out = new Float64Array(tl.width * tl.height);
  for (let y = 0; y < large.height; y++) {
    for (let x = 0; x < large.width; x++) {
      out[Math.floor(y / TIMES) * tl.width + Math.floor(x / TIMES)]! += fine[y * large.width + x]! / (TIMES * TIMES);
    }
  }
  return out;
}

/** How many pixels are further than `levels` from what they ought to be. */
function wrong(actual: Float64Array, expected: Float64Array, levels = 40): number {
  let n = 0;
  for (let i = 0; i < actual.length; i++) if (Math.abs(actual[i]! - expected[i]!) > levels) n++;
  return n;
}

/** The light of one column of pixels. */
function light(picture: Float64Array, x: number): number {
  let sum = 0;
  for (let y = 0; y < SIZE; y++) sum += picture[y * SIZE + x]!;
  return sum;
}

test.beforeEach(async ({ page }) => {
  await openHarness(page);
});

for (const tilt of [30, 60, 75]) {
  test(`a thin line on a layer tilted by ${tilt} degrees keeps its light wherever it falls`, async ({ page }) => {
    // The outline of a square, two pixels wide, moved down by a tenth of a pixel at a time. The column
    // through its middle crosses its near side and its far side.
    for (let i = 0; i < 10; i++) {
      const outline = shape("s", { kind: "rect", w: 200, h: 200, radius: 0 }, { fill: null, stroke: { color: WHITE, width: 2, dash: null } }, { tiltX: tilt, posY: 150 + i / 10 });
      const tl = scene([outline]);
      const expected = light(await truth(page, tl), 150);
      const actual = light(await drawn(page, tl), 150);
      expect(expected).toBeGreaterThan(150);
      expect(Math.abs(actual - expected) / expected, `step ${i}: ${actual.toFixed(0)} against ${expected.toFixed(0)}`).toBeLessThan(0.1);
    }
  });
}

test("the edges of a card turned far away are smooth", async ({ page }) => {
  const card = shape("s", { kind: "rect", w: 200, h: 200, radius: 0 }, {}, { tiltX: 75, rotate: 10 });
  const tl = scene([card]);
  expect(wrong(await drawn(page, tl), await truth(page, tl))).toBeLessThanOrEqual(4);
});

/**
 * Something like a page of print: rows of bars two to seven pixels wide and nine high, 20 px from one row to the next.
 * Bars and not letters, because the canvas fits letters to its pixels, differently at each size.
 */
function print(rows: number): string {
  const bars: string[] = [];
  for (let row = 0; row < rows; row++) {
    for (let x = row % 5; x < 200; ) {
      const width = 2 + ((x * 7 + row * 3) % 6);
      bars.push(`M${x} ${row * 20}h${width}v9h${-width}z`);
      x += width + 3;
    }
  }
  return bars.join("");
}

test("the near part of a tilted page is as sharp as the rest", async ({ page }) => {
  const tl = scene([shape("p", { kind: "path", d: print(22) }, {}, { tiltX: 55 })]);
  expect(wrong(await drawn(page, tl), await truth(page, tl))).toBeLessThanOrEqual(150);
});

test("small print on a card that is turned a little stays clean", async ({ page }) => {
  for (const turn of [{ tiltY: 25 }, { tiltY: 55 }, { tiltX: 40, rotate: 30 }] as Record<string, number>[]) {
    const tl = scene([shape("p", { kind: "path", d: print(9) }, {}, turn)]);
    expect(wrong(await drawn(page, tl), await truth(page, tl)), JSON.stringify(turn)).toBeLessThanOrEqual(100);
  }
});

test("a striped floor fades to an even grey instead of sparkling", async ({ page }) => {
  // Stripes 20 px deep, running away from the camera until each is far thinner than a pixel.
  const stripes = Array.from({ length: 200 }, (_, i) => `M0 ${i * 40}H1200V${i * 40 + 20}H0Z`).join("");
  const floor = shape("f", { kind: "path", d: stripes }, {}, { tiltX: 80, posY: 260, scaleX: 1 });
  const tl = scene([{ ...floor, anchorY: 1 }]);
  const actual = await drawn(page, tl);
  const expected = await truth(page, tl);
  expect(wrong(actual, expected)).toBeLessThanOrEqual(SIZE);
});

test("a layer that faces the camera is drawn from one texel for each pixel", async ({ page }) => {
  // Nothing is filtered where nothing is squeezed: a hairline that lies on whole pixels stays one pixel wide and fully white.
  const hairline = shape("h", { kind: "rect", w: 100, h: 1, radius: 0 }, {}, { posY: 150.5 });
  const actual = await drawn(page, scene([hairline]));
  expect([149, 150, 151].map((y) => actual[y * SIZE + 150])).toEqual([0, 255, 0]);
});

test("a tilted layer under a moving camera is filtered at every tap", async ({ page }) => {
  const outline = shape("s", { kind: "rect", w: 200, h: 200, radius: 0 }, { fill: null, stroke: { color: WHITE, width: 2, dash: null } }, { tiltX: 70 });
  const still = scene([outline]);
  // A pan of 6 px a frame: the shutter sees 3 of them.
  const moving = scene([outline], camera({ lookX: { keys: [{ f: -1, v: 156 }, { f: 1, v: 144 }] } }));
  const expected = light(await truth(page, still), 150);
  expect(Math.abs(light(await drawn(page, moving), 150) - expected) / expected).toBeLessThan(0.1);
});

test("a tilted card is given a texture for its nearest part, not for its middle", async ({ page }) => {
  await drawn(page, scene([]));
  const before = await rasterStats(page);
  // Its near edge is shown a third larger than its middle, so it takes the next step of resolution: twice the texels.
  await drawn(page, scene([shape("s", { kind: "rect", w: 240, h: 240, radius: 0 }, {}, { tiltX: 60 })]));
  const bytes = (await rasterStats(page)).bytes - before.bytes;
  expect(bytes).toBeGreaterThan(240 * 240 * 4 * 1.9);
  expect(bytes).toBeLessThan(240 * 240 * 4 * 2.2);
});
