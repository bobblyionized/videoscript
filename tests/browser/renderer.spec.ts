import { expect, test } from "@playwright/test";
import { frameRecipe, lookAt, multiply, perspective, project, type Layer, type RGBA, type Timeline } from "@videoscript/lang";
import { PNG } from "pngjs";
import {
  backdrop, camera, centroidX, count, differing, finish, info, openHarness, px, rect, render, renderFlat, renderOffscreen, renderRecipe, rgb,
  tlOf,
} from "./helpers.js";

// Every test draws a 200x200 frame: lens 50 gives a focal length of 50 x 200 / 36 = 277.78 px,
// so the default camera sits at (100, 100, -277.78) and a layer at depth 0 is drawn one to one.
// The layers here are solid rectangles whose edges fall on whole pixels wherever a test counts
// pixels, so every edge is hard and pixel values can be compared as numbers. They are drawn by
// the engine's rasterizer (tests/browser/raster.spec.ts tests what it draws); only renderFlat
// puts flat one-colour textures in its place.

const SIZE = 200;
const FOCAL = (50 * SIZE) / 36;

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(255, 255, 255);
const RED = rgb(255, 0, 0);
const GREEN = rgb(0, 255, 0);
const BLUE = rgb(0, 0, 255);
const NAVY = rgb(0, 0, 128);
const grey = (v: number): RGBA => rgb(v, v, v);

const OPAQUE_BLACK = [0, 0, 0, 255];
const OPAQUE_WHITE = [255, 255, 255, 255];

/** A 200x200 timeline: a backdrop (black unless given), then the layers. */
const scene = (layers: Layer[], extra: Partial<Timeline> = {}, bg: RGBA = BLACK): Timeline => tlOf(SIZE, SIZE, [backdrop(bg), ...layers], extra);

const at = (bytes: number[], x: number, y: number) => px(bytes, SIZE, x, y);

/** Every channel within `tolerance` of the expected value. */
function expectNear(actual: number[], expected: number[], tolerance = 2): void {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((v, i) => {
    expect(Math.abs(v - expected[i]!), `channel ${i} of [${actual}] against [${expected}]`).toBeLessThanOrEqual(tolerance);
  });
}

test.beforeEach(async ({ page }) => {
  await openHarness(page);
});

test("a full-frame rect fills every pixel", async ({ page }) => {
  const bytes = await render(page, scene([rect("r", 200, 200, RED)]), 0);
  expect(bytes).toHaveLength(SIZE * SIZE * 4);
  expect(at(bytes, 0, 0)).toEqual([255, 0, 0, 255]);
  expect(at(bytes, 199, 199)).toEqual([255, 0, 0, 255]);
  expect(count(bytes, (r, g, b, a) => r === 255 && g === 0 && b === 0 && a === 255)).toBe(SIZE * SIZE);
});

test("with no layers the frame is opaque black", async ({ page }) => {
  const bytes = await render(page, tlOf(SIZE, SIZE, []), 0);
  expect(count(bytes, (r, g, b, a) => r === 0 && g === 0 && b === 0 && a === 255)).toBe(SIZE * SIZE);
});

test("opacity and draw order", async ({ page }) => {
  const half = await render(page, scene([rect("w", 200, 200, WHITE, { opacity: 0.5 })]), 0);
  expectNear(at(half, 100, 100), [128, 128, 128, 255]);

  // A fill that is itself half transparent covers the same way.
  const sheer = await render(page, scene([rect("w", 200, 200, rgb(255, 255, 255, 128))]), 0);
  expectNear(at(sheer, 100, 100), [128, 128, 128, 255]);

  // At equal depth the later layer in the source is drawn on top.
  const greenOverRed = await render(page, scene([rect("r", 100, 100, RED), rect("g", 100, 100, GREEN, { opacity: 0.5 })]), 0);
  expectNear(at(greenOverRed, 100, 100), [128, 128, 0, 255]);
  const redOverGreen = await render(page, scene([rect("g", 100, 100, GREEN, { opacity: 0.5 }), rect("r", 100, 100, RED)]), 0);
  expect(at(redOverGreen, 100, 100)).toEqual([255, 0, 0, 255]);
});

test("scale and position", async ({ page }) => {
  const centred = await render(page, scene([rect("w", 100, 100, WHITE)]), 0);
  expect(at(centred, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(centred, 10, 10)).toEqual(OPAQUE_BLACK);
  expect(at(centred, 50, 50)).toEqual(OPAQUE_WHITE);
  expect(at(centred, 149, 149)).toEqual(OPAQUE_WHITE);
  expect(at(centred, 49, 100)).toEqual(OPAQUE_BLACK);
  expect(at(centred, 150, 100)).toEqual(OPAQUE_BLACK);
  expect(count(centred, (r) => r === 255)).toBe(100 * 100);

  // A 50x50 rect at twice its size, centred on (60, 140): columns 10..109, rows 90..189.
  const moved = await render(page, scene([rect("w", 50, 50, WHITE, { posX: 60, posY: 140, scaleX: 2, scaleY: 2 })]), 0);
  expect(at(moved, 10, 90)).toEqual(OPAQUE_WHITE);
  expect(at(moved, 109, 189)).toEqual(OPAQUE_WHITE);
  expect(at(moved, 9, 140)).toEqual(OPAQUE_BLACK);
  expect(at(moved, 110, 140)).toEqual(OPAQUE_BLACK);
  expect(at(moved, 60, 89)).toEqual(OPAQUE_BLACK);
  expect(at(moved, 60, 190)).toEqual(OPAQUE_BLACK);
  expect(count(moved, (r) => r === 255)).toBe(100 * 100);

  // Scale can differ by axis: 100 wide and 20 tall on screen.
  const wide = await render(page, scene([rect("w", 50, 50, WHITE, { scaleX: 2, scaleY: 0.4 })]), 0);
  expect(count(wide, (r) => r === 255)).toBe(100 * 20);

  // A mirrored layer (negative scale) is still a layer: it covers the same pixels.
  const mirrored = await render(page, scene([rect("w", 100, 60, WHITE, { posX: 70, posY: 50, scaleX: -1 })]), 0);
  expect(count(mirrored, (r) => r === 255)).toBe(100 * 60);
  expect(at(mirrored, 20, 20)).toEqual(OPAQUE_WHITE);
  expect(at(mirrored, 119, 79)).toEqual(OPAQUE_WHITE);
});

test("rotation", async ({ page }) => {
  // A 160x20 bar turned a quarter: now 20 wide and 160 tall.
  const quarter = await render(page, scene([rect("bar", 160, 20, WHITE, { rotate: 90 })]), 0);
  expect(at(quarter, 100, 30)).toEqual(OPAQUE_WHITE);
  expect(at(quarter, 30, 100)).toEqual(OPAQUE_BLACK);
  expect(count(quarter, (r) => r === 255)).toBe(20 * 160);

  // Positive rotation is clockwise on screen: the right end of the bar goes down.
  const eighth = await render(page, scene([rect("bar", 160, 20, WHITE, { rotate: 45 })]), 0);
  expect(at(eighth, 135, 135)).toEqual(OPAQUE_WHITE);
  expect(at(eighth, 65, 65)).toEqual(OPAQUE_WHITE);
  expect(at(eighth, 135, 65)).toEqual(OPAQUE_BLACK);
  expect(at(eighth, 65, 135)).toEqual(OPAQUE_BLACK);
});

test("tilt foreshortens", async ({ page }) => {
  // Turned 60 degrees about the vertical axis: the right edge goes away and lands at x 121.63,
  // the left edge comes nearer and lands at x 70.38, where the square is also taller.
  const bytes = await render(page, scene([rect("sq", 100, 100, WHITE, { tiltY: 60 })]), 0);
  expect(at(bytes, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 115, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 60, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 140, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 71, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 69, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 120, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 122, 100)).toEqual(OPAQUE_BLACK);
  // The near edge spans rows 40.8..159.2, the far edge only 56.7..143.3.
  expect(at(bytes, 72, 44)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 72, 38)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 120, 50)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 120, 60)).toEqual(OPAQUE_WHITE);

  // Tilt about the horizontal axis sends the top edge away instead: it lands at y 78.37, the bottom at y 129.62.
  const pitched = await render(page, scene([rect("sq", 100, 100, WHITE, { tiltX: 60 })]), 0);
  expect(at(pitched, 100, 79)).toEqual(OPAQUE_WHITE);
  expect(at(pitched, 100, 77)).toEqual(OPAQUE_BLACK);
  expect(at(pitched, 100, 128)).toEqual(OPAQUE_WHITE);
  expect(at(pitched, 100, 130)).toEqual(OPAQUE_BLACK);

  // Turned past edge-on a layer shows its back: layers have two sides.
  const back = await render(page, scene([rect("sq", 100, 100, WHITE, { tiltY: 180 })]), 0);
  expect(count(back, (r) => r === 255)).toBe(100 * 100);
  const leaning = await render(page, scene([rect("sq", 100, 100, WHITE, { tiltY: 120 })]), 0);
  expect(at(leaning, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(leaning, 60, 100)).toEqual(OPAQUE_BLACK);
  expect(at(leaning, 140, 100)).toEqual(OPAQUE_BLACK);
});

test("depth shrinks", async ({ page }) => {
  // One focal length behind the picture plane a layer is half size: columns 75..124.
  const bytes = await render(page, scene([rect("sq", 100, 100, WHITE, { posZ: FOCAL })]), 0);
  expect(at(bytes, 120, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 130, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 124, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 125, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 75, 75)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 74, 75)).toEqual(OPAQUE_BLACK);
  expect(count(bytes, (r) => r === 255)).toBe(50 * 50);
});

test("nearer layers cover farther ones whatever the source order", async ({ page }) => {
  // The blue square is farther and larger, so it shows as a rim around the red one (columns 49..150).
  const red = rect("red", 100, 100, RED);
  const blue = rect("blue", 140, 140, BLUE, { posZ: 100 });
  for (const layers of [[red, blue], [blue, red]]) {
    const bytes = await render(page, scene(layers), 0);
    expect(at(bytes, 100, 100)).toEqual([255, 0, 0, 255]);
    expect(at(bytes, 51, 100)).toEqual([255, 0, 0, 255]);
    expect(at(bytes, 49, 100)).toEqual([0, 0, 255, 255]);
    expect(at(bytes, 47, 100)).toEqual(OPAQUE_BLACK);
  }
});

test("camera zoom 200% doubles", async ({ page }) => {
  const bytes = await render(page, scene([rect("sq", 50, 50, WHITE)], camera({ zoom: 2 })), 0);
  expect(at(bytes, 145, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 155, 100)).toEqual(OPAQUE_BLACK);
  expect(count(bytes, (r) => r === 255)).toBe(100 * 100);
});

test("camera look and roll", async ({ page }) => {
  // Looking at (60, 140) brings that point to the centre of the frame.
  const looked = await render(page, scene([rect("sq", 20, 20, WHITE, { posX: 60, posY: 140 })], camera({ lookX: 60, lookY: 140 })), 0);
  expect(at(looked, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(count(looked, (r) => r === 255)).toBe(20 * 20);
  // Positive roll turns the picture clockwise: a bar lying to the right of centre ends up below it.
  const rolled = await render(page, scene([rect("bar", 60, 10, WHITE, { posX: 150 })], camera({ roll: 90 })), 0);
  expect(at(rolled, 100, 150)).toEqual(OPAQUE_WHITE);
  expect(at(rolled, 150, 100)).toEqual(OPAQUE_BLACK);
});

test("a layer that ignores the camera is drawn as if nobody had touched it", async ({ page }) => {
  const layers = (over: Partial<Layer>): Layer[] => [
    { ...rect("card", 60, 40, RED, { posX: 70, posY: 80, rotate: 20 }), ...over },
    // Behind the other one, and a little smaller for it.
    { ...rect("far", 90, 30, BLUE, { posX: 90, posZ: 60 }), ...over },
  ];
  const untouched = await render(page, scene(layers({})), 0);
  const camera3 = camera({ zoom: 3, yaw: 25, pitch: 10, roll: 15, lookX: 60 });
  expect(await render(page, scene(layers({ fixed: true }), camera3), 0)).toEqual(untouched);
  expect(await render(page, scene(layers({}), camera3), 0)).not.toEqual(untouched);
  // And it lies over what the camera moves about, however near that comes. (At this zoom the camera itself stands at Z -58.)
  const both = await render(page, scene([...layers({ fixed: true }), rect("near", 400, 400, GREEN, { posZ: -20 })], camera3), 0);
  expect(at(both, 70, 80)).toEqual([255, 0, 0, 255]);
  expect(at(both, 5, 195)).toEqual([0, 255, 0, 255]);
});

test("camera orbit shows parallax", async ({ page }) => {
  const near = rect("near", 10, 10, RED);
  const far = rect("far", 10, 10, BLUE, { posZ: 300 });
  const isRed = (r: number, _g: number, b: number) => r > 200 && b < 50;
  const isBlue = (r: number, _g: number, b: number) => b > 200 && r < 50;

  // Head on, the far square is hidden behind the near one.
  const straight = await render(page, scene([near, far]), 0);
  expect(count(straight, isBlue)).toBe(0);
  expect(centroidX(straight, SIZE, isRed)).toBeCloseTo(100, 0);

  // Orbiting 20 degrees keeps the look point centred and slides what is behind it sideways.
  const tl = scene([near, far], camera({ yaw: 20 }));
  const orbited = await render(page, tl, 0);
  const redX = centroidX(orbited, SIZE, isRed)!;
  const blueX = centroidX(orbited, SIZE, isBlue)!;
  expect(blueX - redX).toBeGreaterThan(20);

  // Both land where the camera matrix says they should.
  const viewProj = frameRecipe(tl, 0).picture.camera.viewProj;
  const screenX = (p: [number, number, number]) => ((project(viewProj, p).x + 1) / 2) * SIZE;
  expect(Math.abs(redX - screenX([100, 100, 0]))).toBeLessThan(1.5);
  expect(Math.abs(blueX - screenX([100, 100, 300]))).toBeLessThan(1.5);
  expect(screenX([100, 100, 300]) - screenX([100, 100, 0])).toBeGreaterThan(45);
});

test("blend modes", async ({ page }) => {
  const add = await render(page, scene([rect("a", 100, 100, rgb(128, 0, 0)), rect("b", 100, 100, rgb(0, 128, 0), {}, { blend: "add" })]), 0);
  expect(at(add, 100, 100)).toEqual([128, 128, 0, 255]);
  expect(at(add, 10, 10)).toEqual(OPAQUE_BLACK);

  const addHalf = await render(page, scene([rect("a", 100, 100, rgb(128, 0, 0)), rect("b", 100, 100, rgb(0, 128, 0), { opacity: 0.5 }, { blend: "add" })]), 0);
  expectNear(at(addHalf, 100, 100), [128, 64, 0, 255]);

  // Add stops at white.
  const addWhite = await render(page, scene([rect("a", 100, 100, WHITE), rect("b", 100, 100, WHITE, {}, { blend: "add" })]), 0);
  expect(at(addWhite, 100, 100)).toEqual(OPAQUE_WHITE);

  const base = rgb(200, 100, 50);
  const over = (blend: Layer["blend"], opacity = 1) => scene([rect("m", 100, 100, grey(128), { opacity }, { blend })], {}, base);

  // multiply: base x layer.  200 x 128/255 = 100.4, 100 x 128/255 = 50.2, 50 x 128/255 = 25.1
  const multiplied = await render(page, over("multiply"), 0);
  expectNear(at(multiplied, 100, 100), [100, 50, 25, 255]);
  expect(at(multiplied, 10, 10)).toEqual([200, 100, 50, 255]);

  // At half opacity, halfway between the base and the product.
  expectNear(at(await render(page, over("multiply", 0.5), 0), 100, 100), [150, 75, 38, 255]);

  // screen: 1 - (1 - base)(1 - layer).  227.6, 177.8, 152.9
  const screened = await render(page, over("screen"), 0);
  expectNear(at(screened, 100, 100), [228, 178, 153, 255]);
  expect(at(screened, 10, 10)).toEqual([200, 100, 50, 255]);
  expectNear(at(await render(page, over("screen", 0.5), 0), 100, 100), [214, 139, 101, 255]);

  // Multiplying by white and screening with black change nothing.
  expect(at(await render(page, scene([rect("m", 100, 100, WHITE, {}, { blend: "multiply" })], {}, base), 0), 100, 100)).toEqual([200, 100, 50, 255]);
  expect(at(await render(page, scene([rect("m", 100, 100, BLACK, {}, { blend: "screen" })], {}, base), 0), 100, 100)).toEqual([200, 100, 50, 255]);
});

test("a backdrop ignores the camera", async ({ page }) => {
  const bytes = await render(page, tlOf(SIZE, SIZE, [backdrop(GREEN)], camera({ yaw: 40, zoom: 3 })), 0);
  expect(at(bytes, 5, 5)).toEqual([0, 255, 0, 255]);
  expect(count(bytes, (r, g, b, a) => r === 0 && g === 255 && b === 0 && a === 255)).toBe(SIZE * SIZE);

  // A later backdrop draws over an earlier one, with its opacity.
  const two = await render(page, tlOf(SIZE, SIZE, [backdrop(BLACK, "global"), backdrop(WHITE, "scene", { tracks: { opacity: { keys: [{ f: 0, v: 0.5 }] } } })], camera({ pitch: 30 })), 0);
  expectNear(at(two, 5, 195), [128, 128, 128, 255]);
});

test.describe("finish", () => {
  test("exposure is in stops", async ({ page }) => {
    const up = await render(page, tlOf(SIZE, SIZE, [backdrop(grey(64))], finish({ exposure: 1 })), 0);
    expectNear(at(up, 100, 100), [128, 128, 128, 255]);
    const down = await render(page, tlOf(SIZE, SIZE, [backdrop(grey(128))], finish({ exposure: -1 })), 0);
    expectNear(at(down, 100, 100), [64, 64, 64, 255]);
  });

  test("a neutral finish changes nothing", async ({ page }) => {
    const bytes = await render(page, tlOf(SIZE, SIZE, [backdrop(rgb(200, 50, 50))]), 0);
    expect(count(bytes, (r, g, b, a) => r === 200 && g === 50 && b === 50 && a === 255)).toBe(SIZE * SIZE);
  });

  test("saturation uses Rec.709 luma", async ({ page }) => {
    // 0.2126 x 200 + 0.7152 x 50 + 0.0722 x 50 = 81.9
    const none = await render(page, tlOf(SIZE, SIZE, [backdrop(rgb(200, 50, 50))], finish({ saturation: 0 })), 0);
    expectNear(at(none, 100, 100), [82, 82, 82, 255]);
    // Doubling pushes each channel as far again from the luma: 200 + 118 clips, 50 - 32 = 18.
    const more = await render(page, tlOf(SIZE, SIZE, [backdrop(rgb(200, 50, 50))], finish({ saturation: 2 })), 0);
    expectNear(at(more, 100, 100), [255, 18, 18, 255]);
  });

  test("contrast pivots on mid grey", async ({ page }) => {
    const hard = async (v: number) => at(await render(page, tlOf(SIZE, SIZE, [backdrop(grey(v))], finish({ contrast: 2 })), 0), 100, 100);
    expectNear(await hard(64), [0, 0, 0, 255]);
    expectNear(await hard(128), [128, 128, 128, 255]);
    expectNear(await hard(160), [193, 193, 193, 255]);
    expectNear(await hard(192), [255, 255, 255, 255]);
    const flat = await render(page, tlOf(SIZE, SIZE, [backdrop(rgb(200, 50, 50))], finish({ contrast: 0 })), 0);
    expectNear(at(flat, 100, 100), [128, 128, 128, 255]);
  });

  test("temperature warms and cools", async ({ page }) => {
    const warm = at(await render(page, tlOf(SIZE, SIZE, [backdrop(grey(128))], finish({ temperature: 1 })), 0), 100, 100);
    expect(warm[0]).toBeGreaterThan(warm[1] + 10);
    expect(warm[2]).toBeLessThan(warm[1] - 10);
    expectNear([warm[1]], [128], 1);
    const cool = at(await render(page, tlOf(SIZE, SIZE, [backdrop(grey(128))], finish({ temperature: -1 })), 0), 100, 100);
    expect(cool[2]).toBeGreaterThan(cool[1] + 10);
    expect(cool[0]).toBeLessThan(cool[1] - 10);
    // Warm and cool are mirror images.
    expect(cool[0]).toBe(warm[2]);
    expect(cool[2]).toBe(warm[0]);
  });

  test("flash mixes toward its colour", async ({ page }) => {
    const full = await render(page, tlOf(SIZE, SIZE, [backdrop(WHITE)], finish({ flash: 1, flashR: 1, flashG: 0, flashB: 0 })), 0);
    expect(count(full, (r, g, b, a) => r === 255 && g === 0 && b === 0 && a === 255)).toBe(SIZE * SIZE);
    // The flash colour defaults to white.
    const half = await render(page, tlOf(SIZE, SIZE, [backdrop(BLACK)], finish({ flash: 0.5 })), 0);
    expectNear(at(half, 100, 100), [128, 128, 128, 255]);
  });

  test("rgbsplit pulls the red and blue images apart", async ({ page }) => {
    // A white bar on columns 90..109. Red moves 4 px right, blue 4 px left, green stays.
    const bar = scene([rect("bar", 20, 200, WHITE)], finish({ rgbsplit: 4 }));
    const bytes = await render(page, bar, 0);
    expect(at(bytes, 100, 100)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, 112, 100)).toEqual([255, 0, 0, 255]);
    expect(at(bytes, 87, 100)).toEqual([0, 0, 255, 255]);
    expect(at(bytes, 92, 100)).toEqual([0, 255, 255, 255]);
    expect(at(bytes, 108, 100)).toEqual([255, 255, 0, 255]);
    expect(at(bytes, 80, 100)).toEqual(OPAQUE_BLACK);
    expect(at(bytes, 120, 100)).toEqual(OPAQUE_BLACK);
    // The split is in frame pixels: at half scale it is 2 output pixels (bar on columns 45..54).
    const small = await render(page, bar, 0, { scale: 0.5 });
    expect(px(small, 100, 56, 50)).toEqual([255, 0, 0, 255]);
    expect(px(small, 100, 57, 50)).toEqual(OPAQUE_BLACK);
    expect(px(small, 100, 43, 50)).toEqual([0, 0, 255, 255]);
  });

  test("vignette darkens the corners and leaves the centre", async ({ page }) => {
    const bytes = await render(page, tlOf(SIZE, SIZE, [backdrop(WHITE)], finish({ vignette: 0.5 })), 0);
    expect(at(bytes, 100, 100)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, 99, 99)).toEqual(OPAQUE_WHITE);
    const corner = at(bytes, 0, 0);
    expectNear(corner, [128, 128, 128, 255], 3);
    for (const [x, y] of [[199, 0], [0, 199], [199, 199]] as const) expectNear(at(bytes, x, y), corner, 1);
    // Halfway out along an edge it is in between.
    const edge = at(bytes, 100, 0)[0];
    expect(edge).toBeGreaterThan(corner[0] + 20);
    expect(edge).toBeLessThan(255 - 20);
  });

  test("the steps run in a fixed order", async ({ page }) => {
    // Exposure before contrast: 64 doubles to mid grey, which contrast then leaves alone.
    // The other way round, contrast would crush 64 to black first.
    const graded = await render(page, tlOf(SIZE, SIZE, [backdrop(grey(64))], finish({ exposure: 1, contrast: 2 })), 0);
    expectNear(at(graded, 100, 100), [128, 128, 128, 255], 3);
    // Flash after the grade and the vignette: a full flash is its pure colour, corners included.
    const flashed = await render(page, tlOf(SIZE, SIZE, [backdrop(grey(64))], finish({ saturation: 0, vignette: 1, exposure: -3, flash: 1, flashR: 0, flashG: 1, flashB: 0 })), 0);
    expect(count(flashed, (r, g, b, a) => r === 0 && g === 255 && b === 0 && a === 255)).toBe(SIZE * SIZE);
  });
});

test("grain is deterministic per seed and absent when quality.grain is false", async ({ page }) => {
  // The seed is the frame number. Grain 20% spreads a pixel by up to a tenth of full scale either way.
  const tl = tlOf(SIZE, SIZE, [backdrop(grey(128))], finish({ grain: 0.2 }));
  const first = await render(page, tl, 3);
  expect(differing(first, await render(page, tl, 3))).toBe(0);
  expect(differing(first, await render(page, tl, 4))).toBeGreaterThan(SIZE * SIZE * 0.9);

  // One value per pixel for all three channels, opaque, centred on the picture, inside the spread.
  expect(count(first, (r, g, b, a) => r === g && g === b && a === 255)).toBe(SIZE * SIZE);
  expect(count(first, (r) => Math.abs(r - 128) > 27)).toBe(0);
  expect(count(first, (r) => Math.abs(r - 128) > 15)).toBeGreaterThan(SIZE * SIZE * 0.2);
  let sum = 0;
  for (let i = 0; i < first.length; i += 4) sum += first[i]!;
  expect(Math.abs(sum / (SIZE * SIZE) - 128)).toBeLessThan(1);

  // No visible pattern: neighbouring rows and columns are not copies of each other.
  const row = (y: number) => first.slice(y * SIZE * 4, (y + 1) * SIZE * 4);
  expect(differing(row(10), row(11))).toBeGreaterThan(SIZE * 0.8);

  const off = await render(page, tl, 3, { grain: false });
  expect(count(off, (r, g, b, a) => r === 128 && g === 128 && b === 128 && a === 255)).toBe(SIZE * SIZE);

  // Grain 0 is no grain, whatever the quality.
  const none = await render(page, tlOf(SIZE, SIZE, [backdrop(grey(128))]), 3);
  expect(differing(none, off)).toBe(0);
});

test("degenerate geometry draws nothing", async ({ page }) => {
  const isNavy = (r: number, g: number, b: number, a: number) => r === 0 && g === 0 && b === 128 && a === 255;
  const isWhite = (r: number, g: number, b: number, a: number) => r === 255 && g === 255 && b === 255 && a === 255;
  const sq = (tracks: Record<string, number>) => rect("sq", 100, 100, WHITE, tracks);
  const plain = await render(page, tlOf(SIZE, SIZE, [backdrop(NAVY)]), 0);
  expect(count(plain, isNavy)).toBe(SIZE * SIZE);

  // The square alone is visible, so a case below that draws nothing is the geometry's doing.
  expect(count(await render(page, scene([sq({})], {}, NAVY), 0), isWhite)).toBe(100 * 100);

  const cases: Record<string, Timeline> = {
    "scale 0": scene([sq({ scaleX: 0, scaleY: 0 })], {}, NAVY),
    "scale 0 on one axis": scene([sq({ scaleX: 0 })], {}, NAVY),
    "behind the eye": scene([sq({ posZ: -3000 })], {}, NAVY),
    "exactly at the eye": scene([sq({ posZ: -FOCAL })], {}, NAVY),
    "edge-on": scene([sq({ tiltY: 90 })], {}, NAVY),
    "opacity 0": scene([sq({ opacity: 0 })], {}, NAVY),
    "an empty box": scene([rect("sq", 0, 0, WHITE)], {}, NAVY),
    "camera zoom 0": scene([sq({})], camera({ zoom: 0 }), NAVY),
  };
  for (const [name, tl] of Object.entries(cases)) {
    expect(differing(await render(page, tl, 0), plain), name).toBe(0);
  }

  // A zoom of a billion is clamped by the recipe, and leaves the eye a fraction of a pixel
  // from the square: it fills the view. No NaN, no stray colour, alpha 255 everywhere.
  const huge = await render(page, scene([sq({})], camera({ zoom: 1e9 }), NAVY), 0);
  expect(count(huge, (r, g, b, a) => isNavy(r, g, b, a) || isWhite(r, g, b, a))).toBe(SIZE * SIZE);
  expect(at(huge, 100, 100)).toEqual(OPAQUE_WHITE);

  // Recipes no timeline produces: the renderer must still skip the layer, not draw garbage or throw.
  const withSquare = () => frameRecipe(scene([sq({})], {}, NAVY), 0);

  const atLookPoint = withSquare();
  atLookPoint.picture.camera.viewProj = multiply(perspective(FOCAL, SIZE, SIZE, 1, 1e6), lookAt([100, 100, 0], [100, 100, 0], [0, -1, 0]));
  expect(differing(await renderRecipe(page, atLookPoint), plain), "camera at its look point").toBe(0);

  const nanModel = withSquare();
  nanModel.picture.layers[1]!.model[12] = Number.NaN;
  expect(differing(await renderRecipe(page, nanModel), plain), "NaN in a model matrix").toBe(0);

  const infiniteModel = withSquare();
  infiniteModel.picture.layers[1]!.model[0] = Number.POSITIVE_INFINITY;
  expect(differing(await renderRecipe(page, infiniteModel), plain), "Infinity in a model matrix").toBe(0);

  const nanCamera = withSquare();
  nanCamera.picture.camera.viewProj[5] = Number.NaN;
  expect(differing(await renderRecipe(page, nanCamera), plain), "NaN in the camera matrix").toBe(0);

  const nanOpacity = withSquare();
  nanOpacity.picture.layers[1]!.opacity = Number.NaN;
  expect(differing(await renderRecipe(page, nanOpacity), plain), "NaN opacity").toBe(0);

  // And the renderer still works afterwards.
  expect(count(await render(page, scene([sq({})], {}, NAVY), 0), isWhite)).toBe(100 * 100);
});

test("a layer that passes the camera plane is cut at it", async ({ page }) => {
  // A 4000x4000 floor lying 50 px below the eye line and running from far in front of the
  // camera to far behind it. Its far edge projects to row 106.1; nearer parts fill the rows
  // below. The half behind the camera must not be drawn (it would appear above the horizon).
  const bytes = await render(page, scene([rect("floor", 4000, 4000, WHITE, { posY: 150, tiltX: 90 })], {}, NAVY), 0);
  const navy = [0, 0, 128, 255];
  for (const x of [0, 100, 199]) {
    expect(at(bytes, x, 199)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, x, 150)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, x, 108)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, x, 103)).toEqual(navy);
    expect(at(bytes, x, 50)).toEqual(navy);
    expect(at(bytes, x, 0)).toEqual(navy);
    // The horizon runs through row 106: nine tenths of it are floor.
    const horizon = at(bytes, x, 106)[0]!;
    expect(horizon).toBeGreaterThan(215);
    expect(horizon).toBeLessThan(245);
  }
  // Every other row is all floor or all backdrop.
  expect(count(bytes, (r, g, b, a) => (r === 255 && g === 255 && b === 255 && a === 255) || (r === 0 && g === 0 && b === 128 && a === 255))).toBe(SIZE * (SIZE - 1));
});

test("what all but touches the eye is not seen", async ({ page }) => {
  const navy = await render(page, scene([], {}, NAVY), 0);
  // A strip that runs from far behind the camera to far ahead of it, five thousandths of a pixel beside the eye. It is
  // seen from its edge, and right before the eye it would cover all of the frame to that side of it.
  const strip = (beside: number, tracks: Record<string, number> = {}): Layer => rect("strip", 4000, 14, WHITE, { posX: 100 + beside, tiltY: 90, ...tracks });
  for (const [beside, column] of [[0.005, 100], [-0.005, 99]] as const) {
    const bytes = await render(page, scene([strip(beside)], {}, NAVY), 0);
    const down = Array.from({ length: SIZE }, (_, y) => at(bytes, column, y)[0]!);
    // Where it is it covers half of a column at the most, and nothing beside it.
    expect(Math.max(...down)).toBeLessThan(140);
    expect(differing(bytes, navy)).toBe(down.filter((r) => r > 0).length);
  }
  // The same turned with the camera.
  const turned = await render(page, scene([strip(0.005)], camera({ roll: 30 }), NAVY), 0);
  // One pixel or two in the middle of the frame, where all of its length is behind one another.
  expect(count(turned, (r) => r > 140)).toBeLessThan(3);
  expect(count(turned, (r) => r > 0)).toBeLessThan(2 * SIZE);

  // A hundredth of the way to what the camera looks at is as near as something can be, however near that is.
  const facing = (posZ: number, zoom: number) => render(page, scene([rect("sq", 100, 100, WHITE, { posZ })], camera({ zoom }), NAVY), 0);
  for (const zoom of [1, 20]) {
    const eye = -FOCAL / zoom;
    expect(differing(await facing(eye * 0.991, zoom), navy), `zoom ${zoom}, nearer`).toBe(0);
    expect(at(await facing(eye * 0.989, zoom), 100, 100), `zoom ${zoom}, farther`).toEqual(OPAQUE_WHITE);
  }
});

test("a layer that comes by one edge, goes by another and passes the camera is cut by all three", async ({ page }) => {
  const cut = (layer: Layer, edges: { x: number; y: number; d: number }[]): Promise<number[]> => {
    const recipe = frameRecipe(scene([layer], {}, NAVY), 0);
    recipe.picture.layers[1]!.edges = edges;
    return renderRecipe(page, recipe);
  };
  // The floor of the test above, and of its width the 100 px to the left of its middle.
  const floor = await cut(rect("floor", 4000, 4000, WHITE, { posY: 150, tiltX: 90 }), [{ x: 1, y: 0, d: 2000 }, { x: -1, y: 0, d: -1900 }]);
  const white = (bytes: number[], x: number, y: number): boolean => at(bytes, x, y)[0]! > 127;
  // Row 120 sees it 677 px away, where that is 41 px of the frame.
  expect([57, 61, 98, 102].map((x) => white(floor, x, 120))).toEqual([false, true, true, false]);
  expect([0, 98, 102, 199].map((x) => white(floor, x, 199))).toEqual([true, true, false, false]);
  expect([0, 98, 199].map((x) => white(floor, x, 90))).toEqual([false, false, false]);

  // The upper half of the strip of the test before, but for its far end: it is still the eye that it does not cover.
  const strip = await cut(rect("strip", 4000, 14, WHITE, { posX: 100.005, tiltY: 90 }), [{ x: 0, y: 1, d: 7 }, { x: 1, y: 0, d: 3900 }]);
  expect(count(strip, (r) => r > 0)).toBeGreaterThan(20);
  expect(count(strip, (r) => r > 0)).toBeLessThanOrEqual(SIZE);
});

test("quality.scale sizes the output", async ({ page }) => {
  const tl = scene([rect("sq", 100, 100, WHITE, { posX: 60, posY: 140 })]);
  const half = await render(page, tl, 0, { scale: 0.5 });
  expect(half).toHaveLength(100 * 100 * 4);
  // The same picture at half size: columns 5..54, rows 45..94.
  expect(px(half, 100, 5, 45)).toEqual(OPAQUE_WHITE);
  expect(px(half, 100, 54, 94)).toEqual(OPAQUE_WHITE);
  expect(px(half, 100, 4, 70)).toEqual(OPAQUE_BLACK);
  expect(px(half, 100, 55, 70)).toEqual(OPAQUE_BLACK);
  expect(px(half, 100, 30, 44)).toEqual(OPAQUE_BLACK);
  expect(count(half, (r) => r === 255)).toBe(50 * 50);

  // And back to full size on the same canvas.
  const full = await render(page, tl, 0);
  expect(full).toHaveLength(SIZE * SIZE * 4);
  expect(count(full, (r) => r === 255)).toBe(100 * 100);
});

test("a texture's scale and pad do not move the layer", async ({ page }) => {
  // Three boxes whose edges fall on whole pixels at full and at half size:
  // white on columns 20..119, rows 20..79; red turned a quarter, on columns 130..169, rows 60..179;
  // blue one focal length back and half transparent, on columns 60..99, rows 100..139.
  const tl = scene([
    rect("a", 100, 60, WHITE, { posX: 70, posY: 50 }),
    rect("b", 120, 40, RED, { posX: 150, posY: 120, rotate: 90 }),
    rect("c", 80, 80, BLUE, { posX: 60, posY: 140, posZ: FOCAL, opacity: 0.5 }),
  ]);
  const isWhite = (r: number, g: number, b: number) => r === 255 && g === 255 && b === 255;
  const isRed = (r: number, g: number, b: number) => r === 255 && g === 0 && b === 0;
  const isBlue = (r: number, g: number, b: number) => r === 0 && g === 0 && b >= 126 && b <= 130;

  // One texel per layer pixel and no margin: the reference.
  const plain = await renderFlat(page, tl, 0, { scale: 1, pad: 0 });
  expect(count(plain, isWhite)).toBe(100 * 60);
  expect(count(plain, isRed)).toBe(40 * 120);
  expect(count(plain, isBlue)).toBe(40 * 40);
  expect(at(plain, 20, 20)).toEqual(OPAQUE_WHITE);
  expect(at(plain, 130, 60)).toEqual([255, 0, 0, 255]);

  // Two texels per pixel inside an 8-texel transparent margin: the same picture, to the byte.
  expect(differing(await renderFlat(page, tl, 0, { scale: 2, pad: 8 }), plain)).toBe(0);

  // The same at half output size.
  const small = await renderFlat(page, tl, 0, { scale: 1, pad: 0 }, { scale: 0.5 });
  expect(count(small, isWhite)).toBe(50 * 30);
  expect(differing(await renderFlat(page, tl, 0, { scale: 2, pad: 8 }, { scale: 0.5 }), small)).toBe(0);

  // There a half-density texture is as exact for the white box and the red one. The blue one is drawn at
  // a quarter of its size, so each pixel covers two of its texels and is read from between two levels of
  // the texture: that may soften its edge by a pixel on either side, by a quarter of its colour, and nothing else.
  const halved = await renderFlat(page, tl, 0, { scale: 0.5, pad: 3 }, { scale: 0.5 });
  let [onEdge, elsewhere] = [0, 0];
  for (let i = 0; i < small.length; i++) {
    const [x, y] = [Math.floor(i / 4) % (SIZE / 2), Math.floor(i / 4 / (SIZE / 2))];
    const within = (margin: number) => x >= 30 - margin && x < 50 + margin && y >= 50 - margin && y < 70 + margin;
    const off = Math.abs(halved[i]! - small[i]!);
    if (within(1) && !within(-1)) onEdge = Math.max(onEdge, off);
    else elsewhere = Math.max(elsewhere, off);
  }
  expect(onEdge).toBeLessThanOrEqual(128 / 4);
  expect(elsewhere).toBe(0);

  // A half-density texture at full size has soft edges, but the box is still in the same place
  // and the margin stays clear.
  const coarse = await renderFlat(page, tl, 0, { scale: 0.5, pad: 3 });
  expect(at(coarse, 70, 50)).toEqual(OPAQUE_WHITE);
  expect(at(coarse, 22, 22)).toEqual(OPAQUE_WHITE);
  expect(at(coarse, 117, 77)).toEqual(OPAQUE_WHITE);
  expect(at(coarse, 17, 50)).toEqual(OPAQUE_BLACK);
  expect(at(coarse, 122, 50)).toEqual(OPAQUE_BLACK);
  expect(at(coarse, 70, 17)).toEqual(OPAQUE_BLACK);
  expect(at(coarse, 70, 82)).toEqual(OPAQUE_BLACK);
  expect(at(coarse, 150, 120)).toEqual([255, 0, 0, 255]);
});

test("one render does not leak into the next", async ({ page }) => {
  const plainTl = scene([rect("sq", 100, 100, rgb(200, 100, 50))]);
  const plain = await render(page, plainTl, 0);
  await render(page, scene([rect("m", 150, 150, grey(128), { opacity: 0.5 }, { blend: "multiply" })], finish({ flash: 0.7, rgbsplit: 6, grain: 0.5, vignette: 1 }), RED), 5, { scale: 0.5 });
  expect(differing(await render(page, plainTl, 0), plain)).toBe(0);
});

test("the canvas shows the picture readPixels returns, the right way up", async ({ page }) => {
  // White in the top left quarter, red in the bottom right.
  const tl = scene([rect("w", 100, 100, WHITE, { posX: 50, posY: 50 }), rect("r", 100, 100, RED, { posX: 150, posY: 150 })]);
  const bytes = await render(page, tl, 0);
  expect(at(bytes, 50, 50)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 150, 150)).toEqual([255, 0, 0, 255]);
  expect(at(bytes, 150, 50)).toEqual(OPAQUE_BLACK);

  const shot = PNG.sync.read(await page.locator("canvas").screenshot());
  expect([shot.width, shot.height]).toEqual([SIZE, SIZE]);
  expectNear(px(shot.data, SIZE, 50, 50), OPAQUE_WHITE, 3);
  expectNear(px(shot.data, SIZE, 150, 150), [255, 0, 0, 255], 3);
  expectNear(px(shot.data, SIZE, 150, 50), OPAQUE_BLACK, 3);
  expectNear(px(shot.data, SIZE, 50, 150), OPAQUE_BLACK, 3);
});

test("an OffscreenCanvas gets the same picture, and a disposed renderer refuses to draw", async ({ page }) => {
  const tl = scene(
    [
      rect("a", 100, 60, WHITE, { posX: 70, posY: 50, rotate: 20 }),
      rect("b", 80, 80, RED, { posX: 140, posY: 130, posZ: 120, tiltY: 40, opacity: 0.7 }),
      rect("c", 60, 60, grey(128), { posX: 60, posY: 150 }, { blend: "screen" }),
    ],
    { ...camera({ yaw: 10, zoom: 1.2 }), ...finish({ vignette: 0.5, rgbsplit: 2, saturation: 1.3, grain: 0.1 }) },
    NAVY,
  );
  const onPage = await render(page, tl, 7);
  const off = await renderOffscreen(page, tl, 7);
  expect([off.width, off.height]).toEqual([SIZE, SIZE]);
  expect(differing(off.bytes, onPage)).toBe(0);
  expect(off.afterDispose).toMatch(/disposed/);

  // The page's own renderer is untouched by the other one coming and going.
  expect(differing(await render(page, tl, 7), onPage)).toBe(0);
});

test("the renderer reports its GPU", async ({ page }) => {
  const gpu = await info(page);
  console.log(`[renderer] ${gpu.vendor} | ${gpu.renderer} | software: ${gpu.software}`);
  test.info().annotations.push({ type: "renderer", description: gpu.renderer });
  expect(gpu.renderer).toMatch(/\w/);
  expect(gpu.vendor).toMatch(/\w/);
  expect(typeof gpu.software).toBe("boolean");
});
