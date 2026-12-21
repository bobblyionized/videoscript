import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import type { Layer, RGBA, Timeline } from "@videoscript/lang";
import { PNG } from "pngjs";
import {
  assetReport, backdrop, bounds, boundsIn, count, differing, expectGolden, image, openHarness, px, rasterStats, rect, render, renderPicture, rgb,
  source, sources, tlOf, type Picture,
} from "./helpers.js";

// Images: loaded by the asset pool, drawn by the rasterizer, placed by the compositor.
// The files are the generated test media (scripts/gen-test-media.mjs writes tests/media, which is
// never committed); the harness server hands them out under /media/. Pictures that no file holds
// are made here and served to the page by the test itself, under /gen/.

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const MEDIA = join(ROOT, "tests", "media");

const STILL = "still.png";
const ODD = "odd name ünï.png";
const HUGE = "huge_8000x6000.png";

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(255, 255, 255);

const OPAQUE_BLACK = [0, 0, 0, 255];
const OPAQUE_WHITE = [255, 255, 255, 255];

/** The placeholder for an image that is missing: a pale box, outlined and crossed in red, with the image's name. */
const PALE = [243, 236, 234, 255];
const CROSS = [196, 50, 39, 255];
const isPale = (r: number, g: number, b: number) => r === PALE[0] && g === PALE[1] && b === PALE[2];
const isWhite = (r: number, g: number, b: number) => r === 255 && g === 255 && b === 255;

/** The address the harness server gives a file of tests/media. */
const mediaUrl = (name: string) => `/media/${encodeURIComponent(name)}`;

interface Decoded {
  width: number;
  height: number;
  data: Uint8Array;
}

function readMedia(name: string): Decoded {
  const png = PNG.sync.read(readFileSync(join(MEDIA, name)));
  return { width: png.width, height: png.height, data: png.data };
}

/** A PNG file made of a function of its pixels. */
function pngOf(width: number, height: number, color: (x: number, y: number) => readonly [number, number, number, number]): Buffer {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) png.data.set(color(x, y), (y * width + x) * 4);
  }
  return PNG.sync.write(png);
}

/** Serves `body` to the page as /gen/NAME. */
async function serve(page: Page, name: string, body: Buffer, contentType = "image/png"): Promise<string> {
  await page.route(`**/gen/${name}`, (route) => route.fulfill({ status: 200, contentType, body }));
  return `/gen/${name}`;
}

/** The paths of the requests the page makes for media from here on, in order. */
function watchRequests(page: Page): string[] {
  const paths: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/media/") || path.startsWith("/gen/")) paths.push(decodeURIComponent(path));
  });
  return paths;
}

const at = (picture: Picture, x: number, y: number) => px(picture.bytes, picture.width, x, y);

/** Every channel within `tolerance` of the expected value. */
function expectNear(actual: number[], expected: readonly number[], tolerance = 2, what = ""): void {
  for (let i = 0; i < 3; i++) {
    expect(Math.abs(actual[i]! - expected[i]!), `${what} channel ${i} of [${actual}] against [${expected}]`).toBeLessThanOrEqual(tolerance);
  }
}

/**
 * The mean difference per colour channel, in levels, between a region of a picture and a reference
 * as large as the region. `x0`, `y0` is where the reference's top left corner lies in the picture.
 */
function meanDifference(picture: Picture, reference: Decoded, x0 = 0, y0 = 0): number {
  let sum = 0;
  for (let y = 0; y < reference.height; y++) {
    for (let x = 0; x < reference.width; x++) {
      const i = ((y + y0) * picture.width + x + x0) * 4;
      const j = (y * reference.width + x) * 4;
      sum += Math.abs(picture.bytes[i]! - reference.data[j]!) + Math.abs(picture.bytes[i + 1]! - reference.data[j + 1]!)
        + Math.abs(picture.bytes[i + 2]! - reference.data[j + 2]!);
    }
  }
  return sum / (reference.width * reference.height * 3);
}

/** A picture at half its size: every pixel the mean of a 2x2 block. */
function halved(full: Decoded): Decoded {
  const width = full.width / 2;
  const height = full.height / 2;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 4; c++) {
        const i = (2 * y * full.width + 2 * x) * 4 + c;
        data[(y * width + x) * 4 + c] = Math.round((full.data[i]! + full.data[i + 4]! + full.data[i + full.width * 4]! + full.data[i + full.width * 4 + 4]!) / 4);
      }
    }
  }
  return { width, height, data };
}

/** How many pixels outside a box (edges inclusive) satisfy `test`. */
function countOutside(picture: Picture, box: { x0: number; y0: number; x1: number; y1: number }, test: (r: number, g: number, b: number) => boolean): number {
  let n = 0;
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      if (x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1) continue;
      const i = (y * picture.width + x) * 4;
      if (test(picture.bytes[i]!, picture.bytes[i + 1]!, picture.bytes[i + 2]!)) n++;
    }
  }
  return n;
}

/** A 600x600 frame with a backdrop (white unless given) and the layers. */
const small = (layers: Layer[], extra: Partial<Timeline> = {}, bg: RGBA = WHITE): Timeline => tlOf(600, 600, [backdrop(bg), ...layers], extra);

test.beforeAll(() => {
  // Makes whatever is not there yet; what is there is kept.
  const made = spawnSync(process.execPath, [join(ROOT, "scripts", "gen-test-media.mjs"), "--out", MEDIA], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (made.status !== 0) throw new Error(`gen-test-media failed:\n${made.stdout}${made.stderr}`);
  for (const name of [STILL, ODD, HUGE]) if (!existsSync(join(MEDIA, name))) throw new Error(`gen-test-media did not make ${name}`);
});

test.beforeEach(async ({ page }) => {
  await openHarness(page);
});

test("an image draws at its own size and stretches with size", async ({ page }) => {
  const still = readMedia(STILL);
  expect([still.width, still.height]).toEqual([1920, 1080]);
  const list = sources(source("still", 1920, 1080));
  const assets = { still: mediaUrl(STILL) };

  // At its own size in a frame of that size it is the file, pixel for pixel.
  const whole = await renderPicture(page, tlOf(1920, 1080, [backdrop(BLACK), image("i", "still")], list), 0, assets);
  expect([whole.width, whole.height]).toEqual([1920, 1080]);
  expect(meanDifference(whole, still)).toBeLessThanOrEqual(2);
  let off = 0;
  for (let i = 0; i < still.data.length; i += 4) {
    if (Math.abs(whole.bytes[i]! - still.data[i]!) > 2 || Math.abs(whole.bytes[i + 1]! - still.data[i + 1]!) > 2 || Math.abs(whole.bytes[i + 2]! - still.data[i + 2]!) > 2) off++;
  }
  expect(off).toBeLessThanOrEqual(1920 * 1080 * 0.001);

  // With size 960 540 it covers the centre quarter, as the file at half size, and nothing else.
  const quarter = await renderPicture(page, tlOf(1920, 1080, [backdrop(BLACK), image("i", "still", { w: 960, h: 540 })], list), 0, assets);
  const half = halved(still);
  expect(meanDifference(quarter, half, 480, 270)).toBeLessThanOrEqual(4);
  const box = { x0: 480, y0: 270, x1: 1439, y1: 809 };
  expect(countOutside(quarter, box, (r, g, b) => r !== 0 || g !== 0 || b !== 0)).toBe(0);
  // The reference is a picture, not a blank: the comparison means something.
  expect(meanDifference({ width: 960, height: 540, bytes: new Uint8Array(960 * 540 * 4) }, half)).toBeGreaterThan(40);
  expect(boundsIn(quarter.bytes, 1920, { x0: 0, y0: 0, x1: 1919, y1: 1079 }, (r, g, b) => r + g + b > 60)).toMatchObject({ x0: 480, x1: 1439 });

  // Stretched out of shape it fills the box it is given: 1920x1080 squeezed into 400x800.
  const tall = await renderPicture(page, tlOf(1920, 1080, [backdrop(BLACK), image("i", "still", { w: 400, h: 800 })], list), 0, assets);
  expect(countOutside(tall, { x0: 760, y0: 140, x1: 1159, y1: 939 }, (r, g, b) => r !== 0 || g !== 0 || b !== 0)).toBe(0);
  for (const [fx, fy] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.9, 0.9]] as const) {
    const want = px(still.data, 1920, Math.round(fx * 1920), Math.round(fy * 1080));
    expectNear(at(tall, 760 + Math.round(fx * 400), 140 + Math.round(fy * 800)), want, 60, `at ${fx}, ${fy}`);
  }
});

test("a file with an awkward name loads", async ({ page }) => {
  const odd = readMedia(ODD);
  expect([odd.width, odd.height]).toEqual([1081, 607]);
  const requests = watchRequests(page);
  const responses: number[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname.startsWith("/media/")) responses.push(response.status());
  });

  // Anchored by its top left corner on a whole pixel, so the file's pixels fall on the frame's.
  const tl = tlOf(1920, 1080, [backdrop(BLACK), image("i", "odd", { posX: 400, posY: 200 }, { anchorX: 0, anchorY: 0 })], sources(source("odd", 1081, 607)));
  const picture = await renderPicture(page, tl, 0, { odd: mediaUrl(ODD) });
  expect(meanDifference(picture, odd, 400, 200)).toBeLessThanOrEqual(2);
  expect(countOutside(picture, { x0: 400, y0: 200, x1: 1480, y1: 806 }, (r, g, b) => r !== 0 || g !== 0 || b !== 0)).toBe(0);
  // It was asked for once, by its own name, and found.
  expect(requests).toEqual([`/media/${ODD}`]);
  expect(responses).toEqual([200]);
});

test("a very large image draws from a capped texture", async ({ page }) => {
  const huge = readMedia(HUGE);
  expect([huge.width, huge.height]).toEqual([8000, 6000]);
  /** The colour of the file's bar `i` of eight, each 1000 px wide. */
  const bar = (i: number) => px(huge.data, 8000, i * 1000 + 500, 3000);
  const list = sources(source("huge", 8000, 6000));
  const assets = { huge: mediaUrl(HUGE) };

  // At its own size in a 1920x1080 frame: the middle of the picture, where bar 3 meets bar 4.
  // No backdrop, so the texture the cache holds is this layer's alone.
  const before = await rasterStats(page);
  const own = await renderPicture(page, tlOf(1920, 1080, [image("i", "huge")], list), 0, assets);
  const after = await rasterStats(page);
  expect(after.rasters - before.rasters).toBe(1);
  expect(after.textures - before.textures).toBe(1);
  expect(after.bytes - before.bytes).toBeLessThan(4096 * 4096 * 4);
  // Not a token either: at half size the texture is 4000x3000 and a margin.
  expect(after.bytes - before.bytes).toBeGreaterThan(3900 * 2900 * 4);
  expectNear(at(own, 480, 540), bar(3), 3);
  expectNear(at(own, 1440, 540), bar(4), 3);
  expectNear(at(own, 956, 100), bar(3), 3);
  expectNear(at(own, 963, 980), bar(4), 3);
  expectNear(at(own, 2, 2), bar(3), 3);
  expectNear(at(own, 1917, 1077), bar(4), 3);

  // Fitted to the frame's height: all eight bars, 180 px each, from x = 240.
  const fitted = await renderPicture(page, tlOf(1920, 1080, [image("i", "huge", { w: 1440, h: 1080 })], list), 0, assets);
  for (let i = 0; i < 8; i++) {
    expectNear(at(fitted, 240 + i * 180 + 90, 540), bar(i), 3, `bar ${i}`);
    expectNear(at(fitted, 240 + i * 180 + 6, 20), bar(i), 3, `bar ${i}, top left`);
    expectNear(at(fitted, 240 + i * 180 + 173, 1060), bar(i), 3, `bar ${i}, bottom right`);
  }
  expect(countOutside(fitted, { x0: 240, y0: 0, x1: 1679, y1: 1079 }, (r, g, b) => r !== 0 || g !== 0 || b !== 0)).toBe(0);
  expect((await rasterStats(page)).bytes).toBeLessThan(2 * 4096 * 4096 * 4);

  // The pool itself keeps no more of it than a texture could ever show: 4096 on the longer side, the shape kept.
  const report = await assetReport(page, tlOf(1920, 1080, [image("i", "huge")], list), 0, assets);
  expect(report.images).toEqual({ huge: { width: 4096, height: 3072 } });
});

test("a missing image draws a crossed box with its name", async ({ page }) => {
  // A 400x400 box centred in a 600x600 frame: columns and rows 100..499.
  const requests = watchRequests(page);
  const tl = small([image("i", "missing:badge")], sources(source("missing:badge", 400, 400)));
  const picture = await renderPicture(page, tl, 0);
  expectGolden("image-missing.png", picture.bytes, 600, 600);

  // The diagonals cross at the centre, and each ends in a corner of the box.
  expect(at(picture, 300, 300)).toEqual(CROSS);
  expect(at(picture, 299, 299)).toEqual(CROSS);
  for (const [x, y] of [[100, 100], [499, 100], [100, 499], [499, 499]] as const) expect(at(picture, x, y), `corner ${x}, ${y}`).toEqual(CROSS);
  // One runs through the pixels whose column and row are equal, the other through those that add up to 599.
  for (const [x, y] of [[200, 200], [399, 200], [200, 399], [400, 400], [150, 150], [449, 150]] as const) expect(at(picture, x, y), `diagonal ${x}, ${y}`).toEqual(CROSS);
  // Half way from the centre to the middle of each edge, between the diagonals, is the pale fill.
  for (const [x, y] of [[300, 200], [300, 400], [200, 300], [400, 300]] as const) expect(at(picture, x, y), `fill ${x}, ${y}`).toEqual(PALE);
  // The diagonals are 2 px wide: 3 px to the side of one is fill again.
  expect(at(picture, 200, 204)).toEqual(PALE);
  expect(at(picture, 200, 196)).toEqual(PALE);
  // The outline is 2 px, inside the box: nothing of the placeholder lies outside it.
  for (const [x, y, want] of [[99, 300, OPAQUE_WHITE], [100, 300, CROSS], [101, 300, CROSS], [102, 300, PALE], [497, 300, PALE], [498, 300, CROSS], [499, 300, CROSS], [500, 300, OPAQUE_WHITE]] as const) {
    expect(at(picture, x, y), `column ${x}`).toEqual(want);
  }
  for (const [x, y, want] of [[300, 99, OPAQUE_WHITE], [300, 100, CROSS], [300, 101, CROSS], [300, 102, PALE], [300, 498, CROSS], [300, 499, CROSS], [300, 500, OPAQUE_WHITE]] as const) {
    expect(at(picture, x, y), `row ${y}`).toEqual(want);
  }
  expect(countOutside(picture, { x0: 100, y0: 100, x1: 499, y1: 499 }, (r, g, b) => !isWhite(r, g, b))).toBe(0);
  expect(bounds(picture.bytes, 600, (r, g, b) => !isWhite(r, g, b))).toEqual({ x0: 100, y0: 100, x1: 499, y1: 499 });
  // Only the two colours and the blends between them.
  expect(count(picture.bytes, isPale)).toBeGreaterThan(400 * 400 * 0.9);

  // The name, without "missing:", is written below the lower mark, clear of the crossing: five
  // letters of JetBrains Mono, each 0.6 of the 32 px they are set in.
  const label = { x0: 110, y0: 410, x1: 489, y1: 489 };
  const dark = (r: number, g: number) => r < 215 && g < 120;
  const withoutName = await renderPicture(page, small([image("i", "missing:")], sources(source("missing:", 400, 400))), 0);
  const lettering = (p: Picture) => {
    // What the name adds to the bare cross: compare with the placeholder that has no name.
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    let n = 0;
    for (let y = label.y0; y <= label.y1; y++) {
      for (let x = label.x0; x <= label.x1; x++) {
        const mine = at(p, x, y);
        if (!dark(mine[0], mine[1]) || mine.join() === at(withoutName, x, y).join()) continue;
        n++;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
    return { n, x0, x1, y0, y1 };
  };
  const name = lettering(picture);
  expect(name.n).toBeGreaterThan(300);
  expect(name.x1 - name.x0).toBeGreaterThan(70);
  expect(name.x1 - name.x0).toBeLessThan(100);
  expect(Math.abs((name.x0 + name.x1 + 1) / 2 - 300)).toBeLessThanOrEqual(3);
  expect(name.y0).toBeGreaterThan(400);
  expect(name.y1).toBeLessThan(498);
  // Outside the label the two placeholders are the same picture.
  let elsewhere = 0;
  for (let y = 0; y < 600; y++) {
    for (let x = 0; x < 600; x++) {
      if (y >= label.y0 && y <= label.y1) continue;
      if (at(picture, x, y).join() !== at(withoutName, x, y).join()) elsewhere++;
    }
  }
  expect(elsewhere).toBe(0);
  expect(lettering(withoutName).n).toBe(0);
  // A longer name is more lettering, and still inside the box.
  const longer = await renderPicture(page, small([image("i", "missing:a_much_longer_name_than_fits")], sources(source("missing:a_much_longer_name_than_fits", 400, 400))), 0);
  const long = lettering(longer);
  expect(long.x1 - long.x0).toBeGreaterThan(250);
  expect(long.x0).toBeGreaterThan(103);
  expect(long.x1).toBeLessThan(496);
  expect(countOutside(longer, { x0: 100, y0: 100, x1: 499, y1: 499 }, (r, g, b) => !isWhite(r, g, b))).toBe(0);

  // A source the compiler marked missing is never asked for.
  expect(requests).toEqual([]);

  // Without any pool at all (every image missing) the same box is drawn.
  const bare = await render(page, tlOf(200, 200, [backdrop(WHITE), image("i", "missing:badge", { w: 100, h: 100 })], sources(source("missing:badge", 400, 400))), 0);
  expect(px(bare, 200, 100, 100)).toEqual(CROSS);
  expect(px(bare, 200, 50, 50)).toEqual(CROSS);
  expect(px(bare, 200, 100, 75)).toEqual(PALE);
  expect(px(bare, 200, 49, 100)).toEqual(OPAQUE_WHITE);
});

test("the placeholder is drawn at any size and under any transform", async ({ page }) => {
  const list = sources(source("missing:x", 400, 400));
  const boxOf = async (layer: Layer) => bounds((await renderPicture(page, small([layer], list), 0)).bytes, 600, (r, g, b) => !isWhite(r, g, b));

  // Sizes down to a pixel and out of all proportion: the box is its size, and nothing throws.
  expect(await boxOf(image("i", "missing:x", { w: 500, h: 30 }))).toEqual({ x0: 50, y0: 285, x1: 549, y1: 314 });
  expect(await boxOf(image("i", "missing:x", { w: 30, h: 500 }))).toEqual({ x0: 285, y0: 50, x1: 314, y1: 549 });
  expect(await boxOf(image("i", "missing:x", { w: 10, h: 10 }))).toEqual({ x0: 295, y0: 295, x1: 304, y1: 304 });
  expect(await boxOf(image("i", "missing:x", { w: 2, h: 2 }))).toEqual({ x0: 299, y0: 299, x1: 300, y1: 300 });
  expect(await boxOf(image("i", "missing:x", { w: 1, h: 1, posX: 300.5, posY: 300.5 }))).toEqual({ x0: 300, y0: 300, x1: 300, y1: 300 });
  // No area, no box.
  expect(await boxOf(image("i", "missing:x", { w: 0, h: 200 }))).toBeNull();
  expect(await boxOf(image("i", "missing:x", { w: 200, h: 0 }))).toBeNull();
  expect(await boxOf(image("i", "missing:x", { w: -50, h: 200 }))).toBeNull();

  // Scaled to twice its size it is drawn at that size, not blown up: the outline is 4 px and sharp.
  const doubled = await renderPicture(page, small([image("i", "missing:x", { w: 200, h: 200, scaleX: 2, scaleY: 2 })], list), 0);
  expect(at(doubled, 100, 300)).toEqual(CROSS);
  expect(at(doubled, 103, 300)).toEqual(CROSS);
  expect(at(doubled, 104, 300)).toEqual(PALE);
  expect(at(doubled, 99, 300)).toEqual(OPAQUE_WHITE);
  // Turned a quarter, a wide box stands tall.
  expect(await boxOf(image("i", "missing:x", { w: 400, h: 100, rotate: 90 }))).toEqual({ x0: 250, y0: 100, x1: 349, y1: 499 });
  // At half opacity it lets half the backdrop through.
  const faded = await renderPicture(page, small([image("i", "missing:x", { opacity: 0.5 })], list), 0);
  expectNear(at(faded, 300, 200), [249, 246, 245], 2);
});

test("an image that does not load draws the placeholder, with its ID", async ({ page }) => {
  const still = readFileSync(join(MEDIA, STILL));
  const requests = watchRequests(page);
  await page.route("**/gen/aborted.png", (route) => route.abort("connectionreset"));
  const cases: Record<string, string> = {
    "not-there": "/media/not-there.png",
    "not-an-image": mediaUrl("click_120bpm.wav"),
    "half-a-file": await serve(page, "half.png", still.subarray(0, Math.floor(still.length / 2))),
    "a-header-only": await serve(page, "header.png", still.subarray(0, 64)),
    "empty-file": await serve(page, "empty.png", Buffer.alloc(0)),
    "text-not-a-picture": await serve(page, "words.png", Buffer.from("this is not a picture")),
    "connection-lost": "/gen/aborted.png",
  };
  for (const [id, url] of Object.entries(cases)) {
    const picture = await renderPicture(page, small([image("i", id)], sources(source(id, 400, 400))), 0, { [id]: url });
    expect(at(picture, 300, 300), id).toEqual(CROSS);
    expect(at(picture, 100, 100), id).toEqual(CROSS);
    expect(at(picture, 300, 200), id).toEqual(PALE);
    expect(countOutside(picture, { x0: 100, y0: 100, x1: 499, y1: 499 }, (r, g, b) => !isWhite(r, g, b)), id).toBe(0);
    const report = await assetReport(page, small([image("i", id)], sources(source(id, 400, 400))), 0, { [id]: url });
    expect(report.images, id).toEqual({ [id]: null });
  }
  // Each was asked for: once to draw, and once for the report.
  expect(requests.filter((path) => path === "/media/not-there.png")).toHaveLength(2);

  // A source with no address at all is missing too, and so is one whose address cannot be made.
  const lost = await renderPicture(page, small([image("i", "nowhere")], sources(source("nowhere", 400, 400))), 0, {});
  expect(at(lost, 300, 300)).toEqual(CROSS);
  // The IDs differ, so the names do: the placeholders are not the same picture.
  const a = await renderPicture(page, small([image("i", "first-id")], sources(source("first-id", 400, 400))), 0, {});
  const b = await renderPicture(page, small([image("i", "another-id")], sources(source("another-id", 400, 400))), 0, {});
  expect(differing(a.bytes, b.bytes)).toBeGreaterThan(200);
});

test("one image failing leaves the others drawn", async ({ page }) => {
  const blue = await serve(page, "blue.png", pngOf(100, 100, () => [0, 0, 255, 255]));
  const green = await serve(page, "green.png", pngOf(100, 100, () => [0, 255, 0, 255]));
  const tl = small(
    [image("a", "blue", { posX: 100, posY: 300 }), image("b", "broken", { posX: 300, posY: 300 }), image("c", "green", { posX: 500, posY: 300 })],
    sources(source("blue", 100, 100), source("broken", 100, 100), source("green", 100, 100)),
  );
  const picture = await renderPicture(page, tl, 0, { blue, broken: "/media/not-there.png", green });
  expect(at(picture, 100, 300)).toEqual([0, 0, 255, 255]);
  expect(at(picture, 500, 300)).toEqual([0, 255, 0, 255]);
  expect(at(picture, 300, 300)).toEqual(CROSS);
  expect(at(picture, 300, 275)).toEqual(PALE);
  expect(count(picture.bytes, (r, g, b) => r === 0 && g === 0 && b === 255)).toBe(100 * 100);
  expect(count(picture.bytes, (r, g, b) => r === 0 && g === 255 && b === 0)).toBe(100 * 100);

  const report = await assetReport(page, tl, 0, { blue, broken: "/media/not-there.png", green });
  expect(report.images).toEqual({ blue: { width: 100, height: 100 }, broken: null, green: { width: 100, height: 100 } });
});

test("an image is loaded once, however many layers and frames use it", async ({ page }) => {
  const requests = watchRequests(page);
  const dot = await serve(page, "dot.png", pngOf(60, 60, () => [255, 128, 0, 255]));
  const layers = [0, 1, 2, 3, 4].map((i) => image(`i${i}`, i === 4 ? "odd" : "dot", { posX: 100 + i * 100, posY: 300, w: 60, h: 60 }));
  const tl = small(layers, sources(source("dot", 60, 60), source("odd", 1081, 607)));
  const assets = { dot, odd: mediaUrl(ODD) };

  // Four layers of one image and one of another: two requests.
  const picture = await renderPicture(page, tl, 0, assets);
  expect(requests.sort()).toEqual(["/gen/dot.png", `/media/${ODD}`].sort());
  for (let i = 0; i < 4; i++) expect(at(picture, 100 + i * 100, 300), `layer ${i}`).toEqual([255, 128, 0, 255]);
  expect(count(picture.bytes, (r, g, b) => r === 255 && g === 128 && b === 0)).toBe(4 * 60 * 60);

  // A pool asked to prepare the same frame three times, two of them at once, still asks once for each.
  requests.length = 0;
  const report = await assetReport(page, tl, 0, assets);
  expect(requests.sort()).toEqual(["/gen/dot.png", `/media/${ODD}`].sort());
  expect(report.images).toEqual({ dot: { width: 60, height: 60 }, odd: { width: 1081, height: 607 } });
  // An ID nobody prepared is simply not there.
  expect(report.unknown).toBeNull();
});

test("dispose releases the bitmaps and stops what is still loading", async ({ page }) => {
  const dot = await serve(page, "dot.png", pngOf(60, 60, () => [255, 128, 0, 255]));
  const tl = small(
    [image("a", "dot"), image("b", "still"), image("c", "gone")],
    sources(source("dot", 60, 60), source("still", 1920, 1080), source("gone", 100, 100)),
  );
  const report = await assetReport(page, tl, 0, { dot, still: mediaUrl(STILL), gone: "/media/not-there.png" });
  expect(report.images).toEqual({ dot: { width: 60, height: 60 }, still: { width: 1920, height: 1080 }, gone: null });
  // Every bitmap it held is closed, and the pool says what it is when used again.
  expect(report.closed).toEqual({ dot: true, still: true });
  expect(report.imageAfterDispose).toMatch(/disposed/);
  expect(report.prepareAfterDispose).toMatch(/disposed/);

  // Disposed of while an image is still on its way: the wait ends at once, and the request is dropped.
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const failed: string[] = [];
  page.on("requestfailed", (request) => failed.push(new URL(request.url()).pathname));
  await page.route("**/gen/slow.png", async (route) => {
    await held;
    await route.fulfill({ status: 200, contentType: "image/png", body: pngOf(10, 10, () => [1, 2, 3, 255]) }).catch(() => undefined);
  });
  const early = await assetReport(page, small([image("s", "slow")], sources(source("slow", 10, 10))), 0, { slow: "/gen/slow.png" }, true);
  // The report came back while the answer was still being held: nothing waited for it.
  expect(early.images).toEqual({ slow: null });
  expect(early.closed).toEqual({});
  expect(early.prepareAfterDispose).toMatch(/disposed/);
  await expect.poll(() => failed, { timeout: 5000 }).toContain("/gen/slow.png");
  release();
});

test("transparency in an image blends without fringes", async ({ page }) => {
  // Left: opaque red. Middle: red at half alpha. Right: nothing, in a green that must never show.
  const body = pngOf(150, 100, (x) => (x < 50 ? [255, 0, 0, 255] : x < 100 ? [255, 0, 0, 128] : [0, 255, 0, 0]));
  const url = await serve(page, "alpha.png", body);
  const list = sources(source("alpha", 150, 100));
  const picture = await renderPicture(page, small([image("i", "alpha", { posX: 100, posY: 100 }, { anchorX: 0, anchorY: 0 })], list), 0, { alpha: url });
  expect(at(picture, 125, 150)).toEqual([255, 0, 0, 255]);
  expectNear(at(picture, 175, 150), [255, 127, 127], 2);
  expect(at(picture, 225, 150)).toEqual(OPAQUE_WHITE);
  expect(at(picture, 99, 150)).toEqual(OPAQUE_WHITE);
  // Over black the half alpha is half as bright, and nothing is brighter than it should be.
  const dark = await renderPicture(page, small([image("i", "alpha", { posX: 100, posY: 100 }, { anchorX: 0, anchorY: 0 })], list, BLACK), 0, { alpha: url });
  expect(at(dark, 125, 150)).toEqual([255, 0, 0, 255]);
  expectNear(at(dark, 175, 150), [128, 0, 0], 2);
  expect(at(dark, 225, 150)).toEqual(OPAQUE_BLACK);

  // Enlarged, turned and off the pixel grid, every pixel is still white with some red over it:
  // green and blue fall together, and never below what the red lets through.
  const turned = await renderPicture(page, small([image("i", "alpha", { scaleX: 2.7, scaleY: 2.7, rotate: 17, posX: 300.3, posY: 299.6 })], list), 0, { alpha: url });
  expect(count(turned.bytes, (r) => r !== 255)).toBe(0);
  expect(count(turned.bytes, (_r, g, b) => Math.abs(g - b) > 1)).toBe(0);
  expect(count(turned.bytes, (_r, g) => g === 0)).toBeGreaterThan(5000);
  expect(count(turned.bytes, (_r, g) => g > 120 && g < 135)).toBeGreaterThan(5000);
});

test("an image takes a shadow, opacity and blending like any layer", async ({ page }) => {
  const blue = await serve(page, "blue.png", pngOf(100, 100, () => [0, 0, 255, 255]));
  const list = sources(source("blue", 100, 100));
  const assets = { blue };
  const isBlue = (r: number, g: number, b: number) => r === 0 && g === 0 && b === 255;

  // A hard black shadow, 30 px right and 40 down: the image on rows and columns 250..349, the shadow beyond.
  const cast = await renderPicture(page, small([image("i", "blue", {}, { shadow: { color: BLACK, blur: 0, x: 30, y: 40 } })], list), 0, assets);
  expect(count(cast.bytes, isBlue)).toBe(100 * 100);
  expect(bounds(cast.bytes, 600, isBlue)).toEqual({ x0: 250, y0: 250, x1: 349, y1: 349 });
  expect(bounds(cast.bytes, 600, (r, g, b) => r === 0 && g === 0 && b === 0)).toEqual({ x0: 280, y0: 290, x1: 379, y1: 389 });
  expect(at(cast, 370, 380)).toEqual(OPAQUE_BLACK);
  expect(at(cast, 300, 300)).toEqual([0, 0, 255, 255]);
  // A soft one fades, and is not cut off where the image's box ends.
  const soft = await renderPicture(page, small([image("i", "blue", {}, { shadow: { color: BLACK, blur: 40, x: 0, y: 0 } })], list), 0, assets);
  expect(at(soft, 240, 300)[0]).toBeLessThan(200);
  expect(at(soft, 205, 300)[0]).toBeGreaterThan(at(soft, 225, 300)[0]);
  expect(at(soft, 225, 300)[0]).toBeGreaterThan(at(soft, 245, 300)[0]);
  expect(at(soft, 180, 300)).toEqual(OPAQUE_WHITE);

  const faded = await renderPicture(page, small([image("i", "blue", { opacity: 0.5 })], list), 0, assets);
  expectNear(at(faded, 300, 300), [128, 128, 255], 2);
  const added = await renderPicture(page, small([rect("r", 600, 600, rgb(128, 0, 0)), image("i", "blue", {}, { blend: "add" })], list, BLACK), 0, assets);
  expect(at(added, 300, 300)).toEqual([128, 0, 255, 255]);
  // An image with no source, or no area, draws nothing.
  const none = await renderPicture(page, small([{ ...image("i", "blue"), source: null }, image("j", "blue", { w: 0, h: 0 })], list), 0, assets);
  expect(count(none.bytes, (r, g, b) => !isWhite(r, g, b))).toBe(0);
});
