import { expect, test } from "@playwright/test";
import { frameRecipe, type ColorTrack, type DrawLayer, type FrameRecipe, type Layer, type Paint, type RGBA, type ShapeSpec, type Stroke, type Timeline, type Track } from "@videoscript/lang";
import {
  backdrop, bounds, camera, count, coverage, differing, openHarness, px, rasterBudget, rasterStats, rect, render, renderRecipe, rgb, shadowOf, shape, strokeOf, text, tlOf,
} from "./helpers.js";

// What the rasterizer draws into a layer's texture, seen through the compositor.
// Every test draws a 200x200 frame with the default camera, so a layer at depth 0 is drawn one
// to one and its box is centred on (100, 100) unless it is moved: a 100x100 box covers columns
// and rows 50..149. A pixel (x, y) covers x..x+1 by y..y+1 and is sampled at its centre.

const SIZE = 200;

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(255, 255, 255);
const RED = rgb(255, 0, 0);
const GREEN = rgb(0, 255, 0);
const BLUE = rgb(0, 0, 255);
const NAVY = rgb(0, 0, 128);

const OPAQUE_BLACK = [0, 0, 0, 255];
const OPAQUE_WHITE = [255, 255, 255, 255];
const OPAQUE_RED = [255, 0, 0, 255];

/** A 200x200 timeline: a backdrop (black unless given), then the layers. */
const scene = (layers: Layer[], extra: Partial<Timeline> = {}, bg: RGBA = BLACK): Timeline => tlOf(SIZE, SIZE, [backdrop(bg), ...layers], extra);

const at = (bytes: number[], x: number, y: number) => px(bytes, SIZE, x, y);

const lit = (r: number) => r > 0;
const full = (r: number) => r === 255;
/** Neither off nor fully on: a pixel an edge passes through. */
const partial = (r: number) => r > 0 && r < 255;

const stroke = (color: RGBA, width: number, dash: number[] | null = null): Stroke => strokeOf(color, width, { dash });
const linear = (angle: number, ...colors: RGBA[]): Paint => ({ kind: "linear", values: { angle }, stops: colors.map((color, i) => ({ at: i / (colors.length - 1), color })) });
/** From the middle of the box to its sides, unless it is moved. */
const HALF = { x: 0.5, y: 0.5, r: 0.5 };
const radial = (...colors: RGBA[]): Paint => ({ kind: "radial", values: HALF, stops: colors.map((color, i) => ({ at: i / (colors.length - 1), color })) });

/** A track that runs in a straight line from `from` at frame 0 to `to` at frame 30. */
const ramp = (from: number, to: number): Track => ({ keys: [{ f: 0, v: from }, { f: 30, v: to }] });

const RECT_100: ShapeSpec = { kind: "rect", w: 100, h: 100, radius: 0 };
const CIRCLE_100: ShapeSpec = { kind: "ellipse", w: 100, h: 100 };
/** A horizontal line 160 long: centred, it runs from (20, 100) to (180, 100). */
/** Across the middle of the frame, 20 px from either side: a line lies where its points say. */
const LINE_160: ShapeSpec = { kind: "line", x1: 20, y1: 100, x2: 180, y2: 100 };

/** Within `percent` of the expected area, in pixels. */
function expectArea(bytes: number[], expected: number, percent = 0.5): void {
  const area = coverage(bytes);
  expect(Math.abs(area - expected), `area ${area.toFixed(1)} against ${expected.toFixed(1)}`).toBeLessThanOrEqual((expected * percent) / 100);
}

/** The largest difference in any channel of any pixel between two pictures of the same size. */
function worstDifference(a: ArrayLike<number>, b: ArrayLike<number>): number {
  expect(a.length).toBe(b.length);
  let worst = 0;
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i]! - b[i]!));
  return worst;
}

/**
 * The picture an exact rasterizer would draw of a white region on black: for each pixel of the
 * frame, the share of it that lies inside, found by testing a 12x12 grid of points in it.
 * Values are 0..255.
 */
function ideal(inside: (x: number, y: number) => boolean): Float32Array {
  const n = 12;
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let hit = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (inside(x + (i + 0.5) / n, y + (j + 0.5) / n)) hit++;
      out[y * SIZE + x] = (hit / (n * n)) * 255;
    }
  }
  return out;
}

/** How far the red channel of a render is from an ideal picture, at the worst pixel, in levels. */
function worstError(bytes: number[], want: Float32Array): number {
  let worst = 0;
  for (let i = 0; i < want.length; i++) worst = Math.max(worst, Math.abs(bytes[i * 4]! - want[i]!));
  return worst;
}

test.beforeEach(async ({ page }) => {
  await openHarness(page);
});

test("rounded rect", async ({ page }) => {
  const bytes = await render(page, scene([shape("r", { kind: "rect", w: 100, h: 100, radius: 30 })]), 0);
  expect(at(bytes, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 58, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 52, 52)).toEqual(OPAQUE_BLACK);

  // The straight sides still reach the edge of the box, and the corners are cut by an arc of
  // radius 30 about (80, 80): the pixel at (59, 59) is wholly inside it, the one at (57, 57) wholly outside.
  expect(bounds(bytes, SIZE, lit)).toEqual({ x0: 50, y0: 50, x1: 149, y1: 149 });
  expect(at(bytes, 50, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 100, 149)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 59, 59)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 57, 57)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 50, 50)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 149, 149)).toEqual(OPAQUE_BLACK);
  // The square less the four corner pieces: 100² - (4 - π) x 30².
  expectArea(bytes, 10000 - (4 - Math.PI) * 900);
  // The arcs are antialiased; the straight sides, which lie on pixel edges, are not.
  const soft = count(bytes, partial);
  expect(soft).toBeGreaterThan(40);
  expect(soft).toBeLessThan(400);
  for (let i = 80; i < 120; i++) {
    expect(at(bytes, 49, i)).toEqual(OPAQUE_BLACK);
    expect(at(bytes, 50, i)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, i, 149)).toEqual(OPAQUE_WHITE);
    expect(at(bytes, i, 150)).toEqual(OPAQUE_BLACK);
  }

  // No radius: the whole box, to the pixel.
  const square = await render(page, scene([shape("r", RECT_100)]), 0);
  expect(count(square, full)).toBe(100 * 100);
  expect(count(square, partial)).toBe(0);

  // A radius past half the side makes a circle, not a mess.
  const pill = await render(page, scene([shape("r", { kind: "rect", w: 100, h: 100, radius: 500 })]), 0);
  expectArea(pill, Math.PI * 2500);
  expect(at(pill, 52, 52)).toEqual(OPAQUE_BLACK);
});

test("ellipse", async ({ page }) => {
  const bytes = await render(page, scene([shape("e", CIRCLE_100)]), 0);
  expect(at(bytes, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 52, 52)).toEqual(OPAQUE_BLACK);
  expect(bounds(bytes, SIZE, lit)).toEqual({ x0: 50, y0: 50, x1: 149, y1: 149 });
  expectArea(bytes, Math.PI * 2500);

  // Wider than tall: 120x60 covers columns 40..159 and rows 70..129.
  const wide = await render(page, scene([shape("e", { kind: "ellipse", w: 120, h: 60 })]), 0);
  expect(bounds(wide, SIZE, lit)).toEqual({ x0: 40, y0: 70, x1: 159, y1: 129 });
  expectArea(wide, Math.PI * 60 * 30);
  expect(at(wide, 45, 100)).toEqual(OPAQUE_WHITE);
  expect(at(wide, 100, 65)).toEqual(OPAQUE_BLACK);
  expect(at(wide, 45, 75)).toEqual(OPAQUE_BLACK);
});

test("poly, star and path", async ({ page }) => {
  // A triangle with its base along the top of its box and its point at the bottom.
  const triangle = await render(page, scene([shape("t", { kind: "path", d: "M 0 0 L 100 0 L 50 100 Z" })]), 0);
  expect(at(triangle, 100, 90)).toEqual(OPAQUE_WHITE);
  expect(at(triangle, 55, 145)).toEqual(OPAQUE_BLACK);
  expect(at(triangle, 100, 50)).toEqual(OPAQUE_WHITE);
  expect(at(triangle, 145, 145)).toEqual(OPAQUE_BLACK);
  expectArea(triangle, 5000);

  // A path is placed by its bounds, not by where its numbers happen to start.
  const elsewhere = await render(page, scene([shape("t", { kind: "path", d: "M 300 300 L 400 300 L 350 400 Z" })]), 0);
  expect(differing(elsewhere, triangle)).toBe(0);

  // Curves are drawn as curves: the upper half of a disc of radius 50, in a 100x50 box on rows 75..124.
  const dome = await render(page, scene([shape("d", { kind: "path", d: "M 0 50 A 50 50 0 0 1 100 50 Z" })]), 0);
  expectArea(dome, (Math.PI * 2500) / 2);
  expect(bounds(dome, SIZE, lit)).toEqual({ x0: 50, y0: 75, x1: 149, y1: 124 });
  expect(at(dome, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(dome, 55, 78)).toEqual(OPAQUE_BLACK);

  // A five-pointed star, outer radius 50 and inner 20, one point straight up.
  const star = await render(page, scene([shape("s", { kind: "star", points: 5, r: 50, inner: 20 })]), 0);
  expect(at(star, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(star, 100, 58)).toEqual(OPAQUE_WHITE);
  // The notch between the top point and the next one round: out along 54 degrees from the vertical, past the inner radius.
  expect(at(star, 120, 71)).toEqual(OPAQUE_BLACK);
  expect(at(star, 79, 71)).toEqual(OPAQUE_BLACK);
  // The bottom has a notch, not a point.
  expect(at(star, 100, 125)).toEqual(OPAQUE_BLACK);
  expectArea(star, 5 * 50 * 20 * Math.sin(Math.PI / 5), 1);

  // A hexagon of radius 50 with a vertex at the top: flat sides left and right at x = 56.7 and 143.3.
  const hexagon = await render(page, scene([shape("h", { kind: "poly", sides: 6, r: 50 })]), 0);
  expect(at(hexagon, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(hexagon, 58, 100)).toEqual(OPAQUE_WHITE);
  expect(at(hexagon, 52, 100)).toEqual(OPAQUE_BLACK);
  expect(at(hexagon, 60, 55)).toEqual(OPAQUE_BLACK);
  expect(at(hexagon, 100, 51)).toEqual(OPAQUE_WHITE);
  expectArea(hexagon, ((3 * Math.sqrt(3)) / 2) * 2500);
});

test("linear and radial paints", async ({ page }) => {
  const filled = (fill: Paint, spec: ShapeSpec = { kind: "rect", w: 200, h: 200, radius: 0 }) => scene([shape("p", spec, { fill })]);

  // 90 degrees runs top to bottom.
  const down = await render(page, filled(linear(90, WHITE, BLACK)), 0);
  expect(at(down, 100, 10)[0]).toBeGreaterThan(230);
  expect(at(down, 100, 190)[0]).toBeLessThan(25);
  expect(Math.abs(at(down, 10, 100)[0] - at(down, 190, 100)[0])).toBeLessThanOrEqual(3);
  expect(Math.abs(at(down, 100, 100)[0] - 127)).toBeLessThanOrEqual(4);
  expect(at(down, 100, 50)[0]).toBeGreaterThan(at(down, 100, 100)[0] + 40);
  expect(at(down, 100, 100)[0]).toBeGreaterThan(at(down, 100, 150)[0] + 40);
  // Grey all the way: the three channels move together.
  expect(count(down, (r, g, b, a) => r === g && g === b && a === 255)).toBe(SIZE * SIZE);

  // 0 degrees runs left to right, 180 right to left.
  const across = await render(page, filled(linear(0, WHITE, BLACK)), 0);
  expect(at(across, 10, 100)[0]).toBeGreaterThan(230);
  expect(at(across, 190, 100)[0]).toBeLessThan(25);
  expect(Math.abs(at(across, 100, 10)[0] - at(across, 100, 190)[0])).toBeLessThanOrEqual(3);
  const back = await render(page, filled(linear(180, WHITE, BLACK)), 0);
  expect(at(back, 10, 100)[0]).toBeLessThan(25);
  expect(at(back, 190, 100)[0]).toBeGreaterThan(230);

  // 45 degrees runs corner to corner: the first colour in the top left, the last in the bottom right,
  // and the other two corners half way.
  const diagonal = await render(page, filled(linear(45, WHITE, BLACK)), 0);
  expect(at(diagonal, 2, 2)[0]).toBeGreaterThan(245);
  expect(at(diagonal, 197, 197)[0]).toBeLessThan(10);
  for (const [x, y] of [[100, 100], [195, 5], [5, 195]] as const) expect(Math.abs(at(diagonal, x, y)[0] - 127), `at ${x}, ${y}`).toBeLessThanOrEqual(6);

  // Stops sit where they are put: the middle of three is at the centre.
  const three = await render(page, filled(linear(0, RED, GREEN, BLUE)), 0);
  const mid = at(three, 100, 100);
  expect(mid[1]).toBeGreaterThan(240);
  expect(mid[0]).toBeLessThan(15);
  expect(mid[2]).toBeLessThan(15);
  expect(at(three, 1, 100)[0]).toBeGreaterThan(245);
  expect(at(three, 198, 100)[2]).toBeGreaterThan(245);

  // A radial paint runs from the centre of the box to its edge.
  const round = await render(page, filled(radial(WHITE, BLACK)), 0);
  expect(at(round, 100, 100)[0]).toBeGreaterThan(230);
  expect(at(round, 100, 5)[0]).toBeLessThan(40);
  expect(at(round, 5, 100)[0]).toBeLessThan(40);
  expect(at(round, 194, 100)[0]).toBeLessThan(40);
  // Past the edge it holds the last colour.
  expect(at(round, 2, 2)).toEqual(OPAQUE_BLACK);
  expect(at(round, 197, 197)).toEqual(OPAQUE_BLACK);

  // In a box that is not square it is an ellipse: half way to the edge is half way through, on either axis.
  const oval = await render(page, filled(radial(WHITE, BLACK), { kind: "rect", w: 200, h: 100, radius: 0 }), 0);
  expect(at(oval, 100, 100)[0]).toBeGreaterThan(230);
  expect(at(oval, 3, 100)[0]).toBeLessThan(20);
  expect(at(oval, 100, 52)[0]).toBeLessThan(20);
  expect(Math.abs(at(oval, 50, 100)[0] - 128)).toBeLessThanOrEqual(6);
  expect(Math.abs(at(oval, 100, 75)[0] - 128)).toBeLessThanOrEqual(6);

  // A paint fills whatever the shape is, measured over the shape's box.
  const disc = await render(page, filled(linear(90, WHITE, BLACK), CIRCLE_100), 0);
  expect(at(disc, 100, 55)[0]).toBeGreaterThan(230);
  expect(at(disc, 100, 145)[0]).toBeLessThan(25);
  expect(at(disc, 52, 52)).toEqual(OPAQUE_BLACK);

  // A backdrop takes a gradient too, and the camera does not move it.
  const sky = await render(page, tlOf(SIZE, SIZE, [backdrop(BLACK, "bg", { fill: linear(90, WHITE, BLACK) })], camera({ yaw: 30, zoom: 2 })), 0);
  expect(at(sky, 100, 0)[0]).toBeGreaterThanOrEqual(250);
  expect(at(sky, 100, 199)[0]).toBeLessThanOrEqual(5);
  expect(Math.abs(at(sky, 0, 100)[0] - at(sky, 199, 100)[0])).toBeLessThanOrEqual(3);
  // The same paint as the rect's, to within the canvas's dither (a level either way).
  expect(worstDifference(sky, down)).toBeLessThanOrEqual(2);
});

test("a radial paint has its middle where it is put, and reaches as far as it is told", async ({ page }) => {
  // The plan's: radial(white, black, x=25%, y=50%, r=50%) on a box 200 wide and 100 high, at the top of the frame.
  const wide = (values: Record<string, number>, stops = radial(WHITE, BLACK), tracks: Record<string, number | Track> = {}) =>
    scene([shape("p", { kind: "rect", w: 200, h: 100, radius: 0 }, { fill: { ...stops, values } as Paint }, { posX: 100, posY: 50, ...tracks })]);
  const left = await render(page, wide({ x: 0.25, y: 0.5, r: 0.5 }), 0);
  expect(at(left, 50, 50)[0]).toBeGreaterThan(250);
  expect(at(left, 150, 50)[0]).toBeLessThan(5);
  // It reaches half the box's width to the side, and half its height up and down: the middle of the way is grey.
  expect(Math.abs(at(left, 100, 50)[0] - 127)).toBeLessThanOrEqual(4);
  expect(Math.abs(at(left, 0, 50)[0] - 127)).toBeLessThanOrEqual(4);
  expect(Math.abs(at(left, 50, 75)[0] - 127)).toBeLessThanOrEqual(5);
  let brightest = [0, 0, 0];
  for (let y = 0; y < 100; y++) for (let x = 0; x < 200; x++) if (at(left, x, y)[0] > brightest[2]!) brightest = [x, y, at(left, x, y)[0]];
  expect(Math.hypot(brightest[0]! - 50, brightest[1]! - 50)).toBeLessThan(4);

  // A middle outside the box, a reach past it, and one that is nothing: the last colour everywhere.
  const outside = await render(page, wide({ x: -0.5, y: 0.5, r: 1 }), 0);
  expect(Math.abs(at(outside, 0, 50)[0] - 127)).toBeLessThanOrEqual(4);
  expect(at(outside, 101, 50)[0]).toBeLessThan(5);
  expect(at(await render(page, wide({ x: 0.5, y: 0.5, r: 0 }, radial(WHITE, RED)), 0), 60, 50)).toEqual(OPAQUE_RED);

  // Both move: what is written on a track is what is drawn.
  const moving = wide({ x: 0, y: 0.5, r: 0.5 }, radial(WHITE, BLACK), { "fill.x": ramp(0, 1), "fill.r": ramp(0.5, 0.25) });
  const half = await render(page, moving, 15);
  expect(at(half, 100, 50)[0]).toBeGreaterThan(250);
  expect(Math.abs(at(half, 100 + 0.375 * 100, 50)[0] - 127)).toBeLessThanOrEqual(5);
  expect(at(half, 180, 50)[0]).toBeLessThan(5);
});

test("a stop lies where it is put, and a gradient turns on its way", async ({ page }) => {
  // The plan's: linear(white 0%, white 35%, blue 100%, 90deg).
  const sky: Paint = { kind: "linear", values: { angle: 90 }, stops: [{ at: 0, color: WHITE }, { at: 0.35, color: WHITE }, { at: 1, color: BLUE }] };
  const all = { kind: "rect", w: 200, h: 200, radius: 0 } as const;
  const down = await render(page, scene([shape("p", all, { fill: sky })]), 0);
  expect(at(down, 100, 66)).toEqual(OPAQUE_WHITE);
  expect(Math.abs(at(down, 100, 135)[0] - 127)).toBeLessThanOrEqual(4);
  // The middle of that row is an 80th before the end, so 4.9 of its red are left.
  expect(Math.abs(at(down, 100, 197)[0] - 4.9)).toBeLessThanOrEqual(1);

  // From top to bottom to left to right, its first colour from white to black, and the hard edge of two stops in one place from a quarter to three.
  const fill: Paint = { kind: "linear", values: { angle: 90 }, stops: [{ at: 0.25, color: WHITE }, { at: 0.25, color: RED }] };
  const black: ColorTrack = { keys: [{ f: 0, c: WHITE }, { f: 30, c: BLACK }] };
  const tl = scene([shape("p", all, { fill, colors: { "fill.0": black } }, { "fill.angle": ramp(90, 0), "fill.at.0": ramp(0.25, 0.75), "fill.at.1": ramp(0.25, 0.75) })], {}, NAVY);
  const first = await render(page, tl, 0);
  expect([at(first, 5, 45), at(first, 195, 45), at(first, 5, 55)]).toEqual([OPAQUE_WHITE, OPAQUE_WHITE, OPAQUE_RED]);
  // Half way it runs from corner to corner, with its edge on the other diagonal, and the first colour is the grey that looks half as light: 99.
  const half = await render(page, tl, 15);
  expect([at(half, 60, 60), at(half, 140, 140)]).toEqual([[99, 99, 99, 255], OPAQUE_RED]);
  expect(at(half, 150, 40)).toEqual([99, 99, 99, 255]);
  expect(at(half, 160, 50)).toEqual(OPAQUE_RED);
  const last = await render(page, tl, 30);
  expect([at(last, 145, 5), at(last, 145, 195), at(last, 155, 100)]).toEqual([OPAQUE_BLACK, OPAQUE_BLACK, OPAQUE_RED]);
});

test("a stroke and a shadow are drawn as they are on the frame", async ({ page }) => {
  const layer = shape("r", RECT_100, {
    stroke: stroke(RED, 0), colors: { stroke: { keys: [{ f: 0, c: RED }, { f: 30, c: GREEN, ease: { kind: "hold" } }] } },
    effects: [{ ...shadowOf([0, 0, 1, 0], 0), tracks: { 1: ramp(0, 40) }, colorTracks: { 0: { keys: [{ f: 0, c: [0, 0, 1, 0] }, { f: 30, c: BLUE }] } } }],
  }, { strokeWidth: ramp(0, 20) });
  const tl = scene([layer]);
  // Nothing to see of either.
  const before = await render(page, tl, 0);
  expect(count(before, full)).toBe(100 * 100);
  expect(at(before, 155, 100)).toEqual(OPAQUE_BLACK);
  // 10 px of a red line, on both sides of the edge, and half a blue shadow, 20 px to the right.
  const half = await render(page, tl, 15);
  expect([at(half, 46, 100), at(half, 44, 100), at(half, 154, 100)]).toEqual([OPAQUE_RED, OPAQUE_BLACK, OPAQUE_RED]);
  const shade = at(half, 170, 100);
  expect([shade[0], shade[1]]).toEqual([0, 0]);
  expect(Math.abs(shade[2] - 128)).toBeLessThanOrEqual(1);
  const after = await render(page, tl, 30);
  expect([at(after, 42, 100), at(after, 158, 100), at(after, 190, 100)]).toEqual([[0, 255, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255]]);
});

test("a name of the palette is drawn as what it is on the frame", async ({ page }) => {
  const tint = { name: "tint", alpha: 1 };
  const layers = [
    shape("plain", RECT_100, { scene: "a", fill: { kind: "solid", color: tint } }, { posX: 50, posY: 50 }),
    shape("veil", RECT_100, { scene: "a", fill: { kind: "solid", color: { name: "tint", alpha: 0.5 } } }, { posX: 150, posY: 50 }),
    shape("wall", RECT_100, { scene: "a", fill: { kind: "linear", values: { angle: 0 }, stops: [{ at: 0, color: tint }, { at: 1, color: tint }] } }, { posX: 50, posY: 150 }),
    shape("outside", RECT_100, { fill: { kind: "solid", color: { mix: [WHITE, tint], t: 1, alpha: 1 } } }, { posX: 150, posY: 150 }),
  ];
  const info = { name: "a", start: 0, end: 90, intent: null, notes: [], origin: [0, 0, 0] as [number, number, number], camera: {}, finish: {}, effects: [], transition: null };
  const colors = { tint: { keys: [{ f: 0, c: RED }, { f: 10, c: BLUE, ease: { kind: "hold" as const } }] } };
  const tl = scene(layers, { palette: { tint: GREEN }, scenes: [{ ...info, colors }] });
  const [red, blue] = [await render(page, tl, 9), await render(page, tl, 10)];
  expect([at(red, 50, 50), at(red, 50, 150), at(red, 150, 150)]).toEqual([OPAQUE_RED, OPAQUE_RED, OPAQUE_RED]);
  expect([at(blue, 50, 50), at(blue, 50, 150), at(blue, 150, 150)]).toEqual([[0, 0, 255, 255], [0, 0, 255, 255], [0, 0, 255, 255]]);
  expect(Math.abs(at(red, 150, 50)[0] - 128)).toBeLessThanOrEqual(1);
  expect(Math.abs(at(blue, 150, 50)[2] - 128)).toBeLessThanOrEqual(1);
});

test("fill none with a stroke", async ({ page }) => {
  // The stroke is centred on the outline: 5 px each side of the box edge at 50 and 150.
  const bytes = await render(page, scene([shape("r", RECT_100, { fill: null, stroke: stroke(RED, 10) })]), 0);
  expect(at(bytes, 50, 100)).toEqual(OPAQUE_RED);
  expect(at(bytes, 47, 100)).toEqual(OPAQUE_RED);
  expect(at(bytes, 100, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 57, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 44, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 45, 100)).toEqual(OPAQUE_RED);
  expect(at(bytes, 54, 100)).toEqual(OPAQUE_RED);
  expect(at(bytes, 55, 100)).toEqual(OPAQUE_BLACK);
  // Corners are square (mitred).
  expect(at(bytes, 45, 45)).toEqual(OPAQUE_RED);
  expect(at(bytes, 154, 154)).toEqual(OPAQUE_RED);
  expect(at(bytes, 44, 44)).toEqual(OPAQUE_BLACK);
  // A 110x110 square less a 90x90 one, to the pixel.
  expect(count(bytes, (r, g, b) => r === 255 && g === 0 && b === 0)).toBe(110 * 110 - 90 * 90);
  expect(count(bytes, (r, g, b) => r === 0 && g === 0 && b === 0)).toBe(SIZE * SIZE - (110 * 110 - 90 * 90));

  // With a fill, the stroke is drawn over it.
  const both = await render(page, scene([shape("r", RECT_100, { stroke: stroke(RED, 10) })]), 0);
  expect(at(both, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(both, 52, 100)).toEqual(OPAQUE_RED);
  expect(at(both, 56, 100)).toEqual(OPAQUE_WHITE);
  expect(count(both, (r, g, b) => r === 255 && g === 255 && b === 255)).toBe(90 * 90);

  // A ring: the band between radius 45 and 55.
  const ring = await render(page, scene([shape("e", CIRCLE_100, { fill: null, stroke: stroke(WHITE, 10) })]), 0);
  expect(at(ring, 100, 100)).toEqual(OPAQUE_BLACK);
  expect(at(ring, 100, 50)).toEqual(OPAQUE_WHITE);
  expect(at(ring, 150, 100)).toEqual(OPAQUE_WHITE);
  expect(at(ring, 100, 58)).toEqual(OPAQUE_BLACK);
  expect(bounds(ring, SIZE, lit)).toEqual({ x0: 45, y0: 45, x1: 154, y1: 154 });
  expectArea(ring, Math.PI * (55 * 55 - 45 * 45), 1);

  // The mitre of a star's point reaches well past the box (the point is at y = 50, the mitre's tip near y = 35)
  // and must not be cut off by the edge of the texture.
  const star = await render(page, scene([shape("s", { kind: "star", points: 5, r: 50, inner: 20 }, { fill: null, stroke: stroke(WHITE, 10) })]), 0);
  expect(at(star, 100, 38)[0]).toBeGreaterThan(150);
  expect(at(star, 99, 38)[0]).toBeGreaterThan(150);
  expect(at(star, 100, 30)).toEqual(OPAQUE_BLACK);
  expect(at(star, 100, 100)).toEqual(OPAQUE_BLACK);

  // At half size the same picture, half as large: the stroke covers 22.5..27.5.
  const half = await render(page, scene([shape("r", RECT_100, { fill: null, stroke: stroke(RED, 10) })]), 0, { scale: 0.5 });
  expect(px(half, 100, 25, 50)).toEqual(OPAQUE_RED);
  expect(px(half, 100, 50, 50)).toEqual(OPAQUE_BLACK);
  expect(px(half, 100, 21, 50)).toEqual(OPAQUE_BLACK);
  expect(px(half, 100, 29, 50)).toEqual(OPAQUE_BLACK);
  expect(Math.abs(coverage(half) - (55 * 55 - 45 * 45))).toBeLessThan(10);
});

test("dash", async ({ page }) => {
  // 20 on, 20 off, from the start of the line at x = 20: lit on 20..39, 60..79, 100..119, 140..159.
  const bytes = await render(page, scene([shape("l", LINE_160, { stroke: stroke(WHITE, 10, [20, 20]) })]), 0);
  expect(at(bytes, 30, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 50, 100)).toEqual(OPAQUE_BLACK);
  for (const [x, on] of [[19, false], [20, true], [39, true], [40, false], [59, false], [60, true], [119, true], [120, false], [159, true], [160, false]] as const) {
    expect(at(bytes, x, 100), `column ${x}`).toEqual(on ? OPAQUE_WHITE : OPAQUE_BLACK);
  }
  // 10 px wide, centred on the line.
  expect(bounds(bytes, SIZE, lit)).toEqual({ x0: 20, y0: 95, x1: 159, y1: 104 });
  expect(count(bytes, full)).toBe(4 * 20 * 10);
  expect(count(bytes, partial)).toBe(0);

  // Without a dash the line is whole.
  const solid = await render(page, scene([shape("l", LINE_160, { stroke: stroke(WHITE, 10) })]), 0);
  expect(count(solid, full)).toBe(160 * 10);
  expect(bounds(solid, SIZE, lit)).toEqual({ x0: 20, y0: 95, x1: 179, y1: 104 });
});

test("the ends of a line", async ({ page }) => {
  const line = (over: Partial<Stroke>, spec: ShapeSpec = LINE_160) => render(page, scene([shape("l", spec, { stroke: strokeOf(WHITE, 20, over) })]), 0);
  expect(bounds(await line({}), SIZE, lit)).toEqual({ x0: 20, y0: 90, x1: 179, y1: 109 });
  // Square or round, it goes on for half its width.
  const square = await line({ cap: "square" });
  expect(bounds(square, SIZE, lit)).toEqual({ x0: 10, y0: 90, x1: 189, y1: 109 });
  expect(count(square, full)).toBe(180 * 20);
  const round = await line({ cap: "round" });
  expect(bounds(round, SIZE, lit)).toEqual({ x0: 10, y0: 90, x1: 189, y1: 109 });
  expect(at(round, 11, 91)).toEqual(OPAQUE_BLACK);
  expectArea(round, 160 * 20 + Math.PI * 100, 1);
  // Each dash has ends of its own, so dashes without a length are dots.
  const dots = await line({ cap: "round", dash: [0, 50] });
  expect([20, 70, 120, 170].map((x) => at(dots, x, 100)[0])).toEqual([255, 255, 255, 255]);
  expectArea(dots, 4 * Math.PI * 100, 1);
  // On its way down to the right a square end has its corners farther out. Nothing cuts them off.
  expectArea(await line({ cap: "square" }, { kind: "line", x1: 70, y1: 70, x2: 130, y2: 130 }), (60 * Math.SQRT2 + 20) * 20, 1);
});

test("the joins of a line", async ({ page }) => {
  // Its point is at (100, 50), and its sides are 16.7 degrees off the vertical there: a mitre is 3.48 times as long as the line is wide.
  const bent = (over: Partial<Stroke>, d = "M 0 100 L 30 0 L 60 100") =>
    render(page, scene([shape("p", { kind: "path", d }, { fill: null, stroke: strokeOf(WHITE, 20, over) })]), 0);
  expect(bounds(await bent({}), SIZE, lit)!.y0).toBe(15);
  expect(bounds(await bent({ join: "round" }), SIZE, lit)!.y0).toBe(40);
  // One sharper than that has no mitre, or it would be there from nowhere.
  expect(bounds(await bent({}, "M 0 100 L 20 0 L 40 100"), SIZE, lit)!.y0).toBeGreaterThan(40);
});

test("the line round letters ends and turns as a shape's does", async ({ page }) => {
  const letter = (over: Partial<Stroke>) => render(page, scene([text("t", "L", { size: 120 }, {}, { fill: null, stroke: strokeOf(WHITE, 16, over) })]), 0);
  const [round, pointed] = [await letter({ join: "round", cap: "round" }), await letter({ join: "miter" })];
  // Six right angles, and at each the quarter of a disc makes way for a square: 82 pixels, but for what small light letters are made up for along their edges.
  expect(Math.abs(coverage(pointed) - coverage(round) - 6 * 64 * (1 - Math.PI / 4))).toBeLessThan(10);
  const { x0, y0, x1, y1 } = bounds(round, SIZE, lit)!;
  expect(bounds(pointed, SIZE, lit)).toEqual({ x0, y0, x1, y1 });
  expect(at(round, x0 + 1, y1 - 1)[0]).toBeLessThan(40);
  expect(at(pointed, x0 + 1, y1 - 1)[0]).toBeGreaterThan(200);
});

test("a drawing is filled by its own rule", async ({ page }) => {
  // A square inside another, both drawn the same way round: filled whole, or with a hole.
  const d = "M 0 0 H 100 V 100 H 0 Z M 25 25 H 75 V 75 H 25 Z";
  const paints: Paint[] = [{ kind: "solid", color: WHITE }, linear(30, WHITE, WHITE), radial(WHITE, WHITE)];
  for (const fill of paints) {
    const drawn = (spec: ShapeSpec) => render(page, scene([shape("p", spec, { fill })]), 0);
    const [whole, hollow] = [await drawn({ kind: "path", d }), await drawn({ kind: "path", d, evenodd: true })];
    expect(count(whole, full), fill.kind).toBe(100 * 100);
    expect(count(hollow, full), fill.kind).toBe(100 * 100 - 50 * 50);
    expect(at(hollow, 100, 100), fill.kind).toEqual(OPAQUE_BLACK);
  }
});

test("trim", async ({ page }) => {
  const line = (start: number, end: number) => scene([shape("l", LINE_160, { stroke: stroke(WHITE, 10) }, { trimStart: start, trimEnd: end })]);

  // The first half of the line: 20..99.
  const half = await render(page, line(0, 0.5), 0);
  expect(at(half, 60, 100)).toEqual(OPAQUE_WHITE);
  expect(at(half, 140, 100)).toEqual(OPAQUE_BLACK);
  expect(at(half, 99, 100)).toEqual(OPAQUE_WHITE);
  expect(at(half, 100, 100)).toEqual(OPAQUE_BLACK);
  expect(count(half, full)).toBe(80 * 10);

  // The middle half: 60..139.
  const middle = await render(page, line(0.25, 0.75), 0);
  expect(bounds(middle, SIZE, lit)).toEqual({ x0: 60, y0: 95, x1: 139, y1: 104 });
  expect(count(middle, full)).toBe(80 * 10);

  // An empty range draws nothing at all.
  const plain = await render(page, scene([]), 0);
  expect(differing(await render(page, line(0.3, 0.3), 0), plain)).toBe(0);
  expect(differing(await render(page, line(0, 0), 0), plain)).toBe(0);

  // A rect's outline starts at its top left corner and runs clockwise: the first quarter is the top side.
  const outlined = (spec: ShapeSpec, start: number, end: number, over: Partial<Layer> = {}) =>
    scene([shape("s", spec, { fill: null, stroke: stroke(WHITE, 10), ...over }, { trimStart: start, trimEnd: end })]);
  const top = await render(page, outlined(RECT_100, 0, 0.25), 0);
  expect(at(top, 100, 50)).toEqual(OPAQUE_WHITE);
  expect(at(top, 152, 50)).toEqual(OPAQUE_BLACK);
  expect(at(top, 150, 100)).toEqual(OPAQUE_BLACK);
  expect(bounds(top, SIZE, lit)).toEqual({ x0: 50, y0: 45, x1: 149, y1: 54 });
  expect(count(top, full)).toBe(100 * 10);
  // The first half turns the corner, which is mitred like the untrimmed one.
  const corner = await render(page, outlined(RECT_100, 0, 0.5), 0);
  expect(at(corner, 152, 47)).toEqual(OPAQUE_WHITE);
  expect(at(corner, 150, 152)).toEqual(OPAQUE_BLACK);
  expect(count(corner, full)).toBe(105 * 10 + 10 * 95);

  // A circle starts at the top and runs clockwise: the first quarter is the top right arc.
  const arc = await render(page, outlined(CIRCLE_100, 0, 0.25), 0);
  expect(at(arc, 135, 64)).toEqual(OPAQUE_WHITE);
  expect(at(arc, 64, 64)).toEqual(OPAQUE_BLACK);
  expect(at(arc, 135, 135)).toEqual(OPAQUE_BLACK);
  expect(at(arc, 64, 135)).toEqual(OPAQUE_BLACK);
  expectArea(arc, (Math.PI * (55 * 55 - 45 * 45)) / 4, 2);

  // The whole range is the whole outline, still closed: no seam, and the very picture of the untrimmed ring.
  const whole = await render(page, outlined(CIRCLE_100, 0, 1), 0);
  const untrimmed = await render(page, scene([shape("s", CIRCLE_100, { fill: null, stroke: stroke(WHITE, 10) })]), 0);
  expect(differing(whole, untrimmed)).toBe(0);
  expectArea(whole, Math.PI * (55 * 55 - 45 * 45), 1);
  // A dash starts where the trim starts, at the top, trimmed or not.
  const dashed = (trimmed: boolean) =>
    scene([shape("s", CIRCLE_100, { fill: null, stroke: stroke(WHITE, 10, [30, 30]) }, trimmed ? { trimStart: 0, trimEnd: 1 } : {})]);
  const dashes = await render(page, dashed(false), 0);
  expect(differing(await render(page, dashed(true), 0), dashes)).toBe(0);
  // The first dash runs clockwise from the top for 30 px of the outline (34 degrees); the gap after it reaches 69 degrees.
  expect(at(dashes, 110, 51)).toEqual(OPAQUE_WHITE);
  expect(at(dashes, 138, 68)).toEqual(OPAQUE_BLACK);
  // The outline is 314 px round, so the pattern ends part way through a dash (the last 14 px, just left of the top)
  // with a gap before it (16 to 51 degrees left of the top).
  expect(at(dashes, 95, 50)).toEqual(OPAQUE_WHITE);
  expect(at(dashes, 74, 56)).toEqual(OPAQUE_BLACK);

  // A fill is trimmed with its outline: half a circle's outline, closed by a straight line, is its right half.
  const filled = await render(page, scene([shape("s", CIRCLE_100, {}, { trimStart: 0, trimEnd: 0.5 })]), 0);
  expect(at(filled, 125, 100)).toEqual(OPAQUE_WHITE);
  expect(at(filled, 75, 100)).toEqual(OPAQUE_BLACK);
  expect(bounds(filled, SIZE, lit)).toEqual({ x0: 100, y0: 50, x1: 149, y1: 149 });
  expectArea(filled, (Math.PI * 2500) / 2, 1);
});

test("shadow", async ({ page }) => {
  // A white square on white, visible only by its shadow, which falls 20 px below it.
  const soft = shadowOf(rgb(0, 0, 0, 204), 20, 0, 20);
  const bytes = await render(page, scene([shape("r", { kind: "rect", w: 80, h: 80, radius: 0 }, { effects: [soft] })], {}, WHITE), 0);
  expect(at(bytes, 100, 155)[0]).toBeLessThan(235);
  expect(at(bytes, 100, 20)).toEqual(OPAQUE_WHITE);
  // The square itself covers its shadow.
  expect(at(bytes, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 61, 61)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 138, 138)).toEqual(OPAQUE_WHITE);
  // Just below the square the shadow is at its darkest; it fades out below and to the sides.
  expect(at(bytes, 100, 145)[0]).toBeLessThan(140);
  expect(at(bytes, 100, 145)[0]).toBeLessThan(at(bytes, 100, 165)[0]);
  expect(at(bytes, 100, 165)[0]).toBeLessThan(at(bytes, 100, 180)[0]);
  expect(Math.abs(at(bytes, 55, 150)[0] - at(bytes, 144, 150)[0])).toBeLessThanOrEqual(2);
  expect(at(bytes, 20, 150)).toEqual(OPAQUE_WHITE);
  // It is a grey: the shadow's colour over white.
  expect(count(bytes, (r, g, b, a) => r === g && g === b && a === 255)).toBe(SIZE * SIZE);

  // The fade has no step where the texture ends: no two neighbours down the middle differ by much.
  for (let y = 142; y < 199; y++) expect(Math.abs(at(bytes, 100, y)[0] - at(bytes, 100, y + 1)[0]), `rows ${y} and ${y + 1}`).toBeLessThanOrEqual(12);

  // No blur: a hard copy of the shape, moved.
  const hard = await render(page, scene([shape("r", { kind: "rect", w: 60, h: 60, radius: 0 }, { effects: [shadowOf(BLACK, 0, 20, 10)] })], {}, WHITE), 0);
  expect(at(hard, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(hard, 140, 100)).toEqual(OPAQUE_BLACK);
  expect(at(hard, 100, 135)).toEqual(OPAQUE_BLACK);
  expect(at(hard, 60, 100)).toEqual(OPAQUE_WHITE);
  // Columns 90..149 by rows 80..139, less the part under the square (columns 90..129 by rows 80..129).
  expect(count(hard, (r) => r === 0)).toBe(60 * 60 - 40 * 50);

  // A filled and stroked shape casts one shadow, of its whole silhouette: the stroke does not shade the fill.
  const halo = shadowOf(BLACK, 10);
  const both = await render(page, scene([shape("r", { kind: "rect", w: 80, h: 80, radius: 0 }, { stroke: stroke(WHITE, 10), effects: [halo] })], {}, WHITE), 0);
  expect(at(both, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(both, 70, 100)).toEqual(OPAQUE_WHITE);
  expect(at(both, 66, 66)).toEqual(OPAQUE_WHITE);
  expect(at(both, 52, 100)[0]).toBeLessThan(215);
  expect(at(both, 30, 100)).toEqual(OPAQUE_WHITE);
});

test("a solid fill animates without a new raster for unchanged content", async ({ page }) => {
  // From blue to magenta over 30 frames.
  const tl = scene([rect("r", 100, 100, BLUE, {}, { colors: { fill: { keys: [{ f: 0, c: BLUE }, { f: 30, c: rgb(255, 0, 255) }] } } })]);
  const before = await rasterStats(page);
  expect(before).toEqual({ bytes: 0, textures: 0, rasters: 0, pictures: 0, targets: 0, targetBytes: 0, treated: 0, largest: 0 });

  // The first frame rasterizes the backdrop and the square.
  expect(at(await render(page, tl, 0), 100, 100)).toEqual([0, 0, 255, 255]);
  expect((await rasterStats(page)).rasters).toBe(2);
  // The same frame again: nothing new.
  expect(at(await render(page, tl, 0), 100, 100)).toEqual([0, 0, 255, 255]);
  expect((await rasterStats(page)).rasters).toBe(2);

  // A new colour: one raster, for the square alone. Half way for the eye is a violet, #9038ff.
  const mid = at(await render(page, tl, 15), 100, 100);
  for (const [i, channel] of [144, 56, 255, 255].entries()) expect(Math.abs(mid[i]! - channel)).toBeLessThanOrEqual(1);
  expect((await rasterStats(page)).rasters).toBe(3);
  await render(page, tl, 15);
  expect((await rasterStats(page)).rasters).toBe(3);

  expect(at(await render(page, tl, 30), 100, 100)).toEqual([255, 0, 255, 255]);
  expect((await rasterStats(page)).rasters).toBe(4);

  // Going back finds the earlier colours still cached.
  expect(at(await render(page, tl, 0), 100, 100)).toEqual([0, 0, 255, 255]);
  await render(page, tl, 15);
  const after = await rasterStats(page);
  expect(after.rasters).toBe(4);
  expect(after.textures).toBe(4);
  // The backdrop, and three squares in a one-texel margin.
  expect(after.bytes).toBe(200 * 200 * 4 + 3 * 102 * 102 * 4);
});

test("moving, turning and fading a layer reuses its raster", async ({ page }) => {
  const tl = scene([rect("r", 60, 60, WHITE, { posX: ramp(50, 150), posY: ramp(60, 140), rotate: ramp(0, 90), opacity: ramp(1, 0.4) })]);
  await render(page, tl, 0);
  expect((await rasterStats(page)).rasters).toBe(2);
  for (const frame of [3, 11, 17, 26, 30]) {
    const bytes = await render(page, tl, frame);
    expect(count(bytes, lit), `frame ${frame}`).toBeGreaterThan(1000);
  }
  expect(await rasterStats(page)).toMatchObject({ rasters: 2, textures: 2 });

  // Tilting away never needs more texels than the layer has face on; nor does moving back.
  const tilting = scene([rect("r", 60, 60, WHITE, { tiltY: ramp(0, 70), tiltX: ramp(0, -30), posZ: ramp(0, 60) })]);
  for (const frame of [0, 6, 14, 22, 30]) {
    const bytes = await render(page, tilting, frame);
    expect(count(bytes, lit), `frame ${frame}`).toBeGreaterThan(400);
  }
  expect(await rasterStats(page)).toMatchObject({ rasters: 2, textures: 2 });

  // Two layers with the same content share one texture, wherever they are.
  const twins = scene([rect("a", 40, 40, RED, { posX: 50 }), rect("b", 40, 40, RED, { posX: 150, rotate: 45 }), rect("c", 40, 40, GREEN, { posY: 30 })]);
  await render(page, twins, 0);
  expect(await rasterStats(page)).toMatchObject({ rasters: 4, textures: 4 });
});

test("curves are true to a fraction of a pixel, filled or stroked", async ({ page }) => {
  const r = (x: number, y: number, cx = 100, cy = 100) => Math.hypot(x - cx, y - cy);
  const white = stroke(WHITE, 10);

  // A disc of radius 50.
  const disc = await render(page, scene([shape("e", CIRCLE_100)]), 0);
  expect(worstError(disc, ideal((x, y) => r(x, y) <= 50))).toBeLessThanOrEqual(20);

  // A ring: the band between radius 45 and 55.
  const ring = await render(page, scene([shape("e", CIRCLE_100, { fill: null, stroke: white })]), 0);
  expect(worstError(ring, ideal((x, y) => r(x, y) >= 45 && r(x, y) <= 55))).toBeLessThanOrEqual(32);

  // A thin ring, where a wobble of the outline would show most.
  const thin = await render(page, scene([shape("e", { kind: "ellipse", w: 160, h: 160 }, { fill: null, stroke: stroke(WHITE, 2) })]), 0);
  expect(worstError(thin, ideal((x, y) => r(x, y) >= 79 && r(x, y) <= 81))).toBeLessThanOrEqual(32);

  // A rounded rect's outline: everything within 5 px of the edge of a 120x80 box with corners of radius 25.
  const rounded = (x: number, y: number): number => {
    const qx = Math.abs(x - 100) - (60 - 25);
    const qy = Math.abs(y - 100) - (40 - 25);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 25;
  };
  const frame = await render(page, scene([shape("r", { kind: "rect", w: 120, h: 80, radius: 25 }, { fill: null, stroke: white })]), 0);
  expect(worstError(frame, ideal((x, y) => Math.abs(rounded(x, y)) <= 5))).toBeLessThanOrEqual(32);
  const solid = await render(page, scene([shape("r", { kind: "rect", w: 120, h: 80, radius: 25 })]), 0);
  expect(worstError(solid, ideal((x, y) => rounded(x, y) <= 0))).toBeLessThanOrEqual(20);

  // A path's curves: the upper half of a disc of radius 50 about (100, 125).
  const dome = await render(page, scene([shape("d", { kind: "path", d: "M 0 50 A 50 50 0 0 1 100 50 Z" })]), 0);
  expect(worstError(dome, ideal((x, y) => y <= 125 && r(x, y, 100, 125) <= 50))).toBeLessThanOrEqual(20);

  // Straight sides are exact too: a triangle, and its outline.
  const triangle = await render(page, scene([shape("t", { kind: "path", d: "M 0 0 L 100 0 L 50 100 Z" })]), 0);
  expect(worstError(triangle, ideal((x, y) => y >= 50 && y <= 150 && Math.abs(x - 100) <= (150 - y) / 2))).toBeLessThanOrEqual(16);
});

test("a scaled-up layer is rasterized at its on-screen size", async ({ page }) => {
  // 20x20 at 800% is 160x160 on screen: columns 20..179. Drawn from a 20-texel texture its edge
  // would be a ramp 8 px wide; drawn from one made for the screen it is sharp.
  const bytes = await render(page, scene([rect("r", 20, 20, WHITE, { scaleX: 8, scaleY: 8 })]), 0);
  expect(at(bytes, 23, 100)[0]).toBeGreaterThanOrEqual(250);
  expect(at(bytes, 17, 100)[0]).toBeLessThanOrEqual(5);
  expect(count(bytes, full)).toBe(160 * 160);
  expect(count(bytes, partial)).toBe(0);
  // The backdrop, and the square at eight texels to the pixel.
  expect((await rasterStats(page)).bytes).toBe(200 * 200 * 4 + 162 * 162 * 4);

  // The camera's zoom counts the same way, and curves stay sharp: a disc of radius 80 on screen.
  await rasterBudget(page);
  const zoomed = await render(page, scene([shape("e", { kind: "ellipse", w: 20, h: 20 })], camera({ zoom: 8 })), 0);
  expectArea(zoomed, Math.PI * 80 * 80, 0.5);
  // Its edge is one pixel of antialiasing wide, not eight: few pixels are in between.
  expect(count(zoomed, partial)).toBeLessThan(2 * Math.PI * 80 * 2);
  expect((await rasterStats(page)).bytes).toBe(200 * 200 * 4 + 162 * 162 * 4);
});

test("a tilted layer is sharp where only its outline, or only its shadow, is in the picture", async ({ page }) => {
  // A wall that runs away from the camera to the right, 2600 long. It begins one pixel past the edge of the
  // frame, at the depth of the frame, and its middle is five times as far off.
  const wall = (over: Partial<Layer>): Timeline => {
    const turn = (20 * Math.PI) / 180;
    const middle = { posX: 201 + 1300 * Math.cos(turn), posY: 100, posZ: 1300 * Math.sin(turn), tiltY: 20 };
    return scene([rect("w", 2600, 60, WHITE, middle, over)], { camera: { lens: 20, tracks: {} } });
  };
  for (const over of [{ fill: null, stroke: stroke(WHITE, 60) }, { effects: [shadowOf(WHITE, 0, -40, 0)] }]) {
    const bytes = await render(page, wall(over), 0);
    const row = Array.from({ length: 200 }, (_, x) => at(bytes, x, 100)[0]);
    // Black, and then white to the edge of the frame.
    expect(row[160]).toBe(0);
    expect(row.slice(190)).toEqual(Array(10).fill(255));
    expect(row.filter((v) => v > 4 && v < 251).length).toBeLessThanOrEqual(2);
  }
});

test("a layer shown small, or at a lower quality, gets a smaller texture", async ({ page }) => {
  // 100x100 at 25% is 25x25 on screen: columns 87.5..112.5.
  const small = scene([rect("r", 100, 100, WHITE, { scaleX: 0.25, scaleY: 0.25 })]);
  const bytes = await render(page, small, 0);
  expect(at(bytes, 100, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 88, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 86, 100)).toEqual(OPAQUE_BLACK);
  expectArea(bytes, 25 * 25, 1);
  expect((await rasterStats(page)).bytes).toBe(200 * 200 * 4 + 27 * 27 * 4);

  // Half quality halves every texture, the backdrop's included.
  await rasterBudget(page);
  const half = await render(page, scene([rect("r", 100, 100, WHITE)]), 0, { scale: 0.5 });
  expect(count(half, full)).toBe(50 * 50);
  expect((await rasterStats(page)).bytes).toBe(100 * 100 * 4 + 52 * 52 * 4);

  // Sizes inside one step share a texture: 120% and 135% both draw from the one made at 141%.
  await rasterBudget(page);
  const grow = (s: number) => scene([rect("r", 100, 100, WHITE, { scaleX: s, scaleY: s })]);
  await render(page, grow(1.2), 0);
  expect((await rasterStats(page)).rasters).toBe(2);
  const larger = await render(page, grow(1.35), 0);
  expect((await rasterStats(page)).rasters).toBe(2);
  expectArea(larger, 135 * 135, 1);
  // Past the step, a new one.
  await render(page, grow(1.5), 0);
  expect((await rasterStats(page)).rasters).toBe(3);
});

test("an edge between pixels is antialiased, not snapped", async ({ page }) => {
  // Half a pixel to the right: columns 50.5..150.5, so columns 50 and 150 are half covered.
  const bytes = await render(page, scene([rect("r", 100, 100, WHITE, { posX: 100.5 })]), 0);
  expect(Math.abs(at(bytes, 50, 100)[0] - 128)).toBeLessThanOrEqual(3);
  expect(Math.abs(at(bytes, 150, 100)[0] - 128)).toBeLessThanOrEqual(3);
  expect(at(bytes, 49, 100)).toEqual(OPAQUE_BLACK);
  expect(at(bytes, 51, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 149, 100)).toEqual(OPAQUE_WHITE);
  expect(at(bytes, 151, 100)).toEqual(OPAQUE_BLACK);
  expectArea(bytes, 100 * 100, 0.5);

  // A quarter of a pixel: a quarter and three quarters.
  const quarter = await render(page, scene([rect("r", 100, 100, WHITE, { posX: 100.25 })]), 0);
  expect(Math.abs(at(quarter, 50, 100)[0] - 191)).toBeLessThanOrEqual(3);
  expect(Math.abs(at(quarter, 150, 100)[0] - 64)).toBeLessThanOrEqual(3);

  // A turned square keeps its area, and its edges are soft.
  const turned = await render(page, scene([rect("r", 100, 100, WHITE, { rotate: 30 })]), 0);
  expectArea(turned, 100 * 100, 0.5);
  expect(count(turned, partial)).toBeGreaterThan(200);
  expect(at(turned, 100, 100)).toEqual(OPAQUE_WHITE);
});

test("a backdrop fills an odd-sized frame at half size to its last pixel", async ({ page }) => {
  // 201x201 at half size is a 101x101 canvas: the frame ends half way through the last column and row,
  // and a backdrop must not fade out there.
  const bytes = await render(page, tlOf(201, 201, [backdrop(WHITE)]), 0, { scale: 0.5 });
  expect(bytes).toHaveLength(101 * 101 * 4);
  expect(count(bytes, (r, g, b, a) => r === 255 && g === 255 && b === 255 && a === 255)).toBe(101 * 101);
});

test("the cache evicts past its byte budget and keeps drawing", async ({ page }) => {
  // Room for the backdrop (160 000 bytes) and three 100x100 squares (41 616 bytes each), not four.
  await rasterBudget(page, 300_000);
  const colours: RGBA[] = Array.from({ length: 12 }, (_, i) => rgb(20 * i + 10, 255 - 20 * i, (i * 70) % 256));
  const byte = (c: RGBA) => [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255), 255];
  const withSquare = (c: RGBA) => scene([rect("r", 100, 100, c)], {}, NAVY);

  for (const [i, colour] of colours.entries()) {
    const bytes = await render(page, withSquare(colour), 0);
    expect(at(bytes, 100, 100), `square ${i}`).toEqual(byte(colour));
    expect(at(bytes, 10, 10), `backdrop behind square ${i}`).toEqual([0, 0, 128, 255]);
    expect((await rasterStats(page)).bytes, `after square ${i}`).toBeLessThanOrEqual(300_000);
  }
  // Every square was rasterized once, the backdrop once: it is used every frame, so it is never the one to go.
  expect(await rasterStats(page)).toEqual({ bytes: 160_000 + 3 * 41_616, textures: 4, rasters: 13, pictures: 0, targets: 0, targetBytes: 0, treated: 0, largest: 0 });

  // The latest squares are still there...
  expect(at(await render(page, withSquare(colours[11]!), 0), 100, 100)).toEqual(byte(colours[11]!));
  expect(at(await render(page, withSquare(colours[9]!), 0), 100, 100)).toEqual(byte(colours[9]!));
  expect((await rasterStats(page)).rasters).toBe(13);
  // ...and the first one was evicted, so it is rasterized again, and drawn as well as ever.
  expect(at(await render(page, withSquare(colours[0]!), 0), 100, 100)).toEqual(byte(colours[0]!));
  expect((await rasterStats(page)).rasters).toBe(14);

  // A budget too small for even one texture: every frame still has all of its layers, and as long as they are the same
  // none is rasterized again. To throw one out only to need it in the next frame would save nothing: they are all needed at once.
  await rasterBudget(page, 1);
  const three = scene([rect("a", 60, 60, RED, { posX: 40, posY: 40 }), rect("b", 60, 60, GREEN, { posX: 160, posY: 40 }), rect("c", 60, 60, BLUE, { posX: 100, posY: 150 })], {}, NAVY);
  const first = await render(page, three, 0);
  expect(at(first, 40, 40)).toEqual(OPAQUE_RED);
  expect(at(first, 160, 40)).toEqual([0, 255, 0, 255]);
  expect(at(first, 100, 150)).toEqual([0, 0, 255, 255]);
  expect(at(first, 100, 90)).toEqual([0, 0, 128, 255]);
  expect(count(first, (r, g, b) => r === 255 && g === 0 && b === 0)).toBe(60 * 60);
  expect(await rasterStats(page)).toMatchObject({ textures: 4, rasters: 4 });
  expect(differing(await render(page, three, 0), first)).toBe(0);
  expect(differing(await render(page, three, 0), first)).toBe(0);
  expect(await rasterStats(page)).toMatchObject({ textures: 4, rasters: 4 });
  // What a frame does not use any more goes as soon as there is something new, or with the next frame.
  await render(page, withSquare(colours[3]!), 0);
  expect(await rasterStats(page)).toMatchObject({ textures: 2, rasters: 5 });
  await render(page, scene([], {}, NAVY), 0);
  await render(page, scene([], {}, NAVY), 0);
  expect(await rasterStats(page)).toMatchObject({ textures: 1, rasters: 5 });

  // Back on the default budget everything is kept again.
  await rasterBudget(page);
  expect(differing(await render(page, three, 0), first)).toBe(0);
  expect(differing(await render(page, three, 0), first)).toBe(0);
  expect(await rasterStats(page)).toMatchObject({ textures: 4, rasters: 4 });
});

test("content that cannot be drawn is skipped, never drawn as garbage", async ({ page }) => {
  const plain = await render(page, scene([], {}, NAVY), 0);
  expect(count(plain, (r, g, b, a) => r === 0 && g === 0 && b === 128 && a === 255)).toBe(SIZE * SIZE);

  // Shapes with nothing to them.
  const empty: Record<string, Layer> = {
    "an unreadable path": shape("s", { kind: "path", d: "not a path" }),
    "an empty path": shape("s", { kind: "path", d: "" }),
    "a path of one point": shape("s", { kind: "path", d: "M 10 10" }, { stroke: stroke(WHITE, 10) }),
    "a polygon with two sides": shape("s", { kind: "poly", sides: 2, r: 50 }, { stroke: stroke(WHITE, 4) }),
    "a star with no points": shape("s", { kind: "star", points: 0, r: 50, inner: 20 }, { stroke: stroke(WHITE, 4) }),
    "an ellipse with no height": shape("s", { kind: "ellipse", w: 100, h: 0 }),
    "a line with no stroke": shape("s", LINE_160),
    "no fill and no stroke": shape("s", RECT_100, { fill: null }),
    "a fill with no alpha": shape("s", RECT_100, { fill: { kind: "solid", color: [1, 1, 1, 0] } }),
    "a stroke with no width": shape("s", RECT_100, { fill: null, stroke: stroke(WHITE, 0) }),
    "a negative size": shape("s", { kind: "rect", w: -100, h: 100, radius: 0 }),
  };
  for (const [name, layer] of Object.entries(empty)) {
    expect(differing(await render(page, scene([layer], {}, NAVY), 0), plain), name).toBe(0);
  }

  // Recipes no timeline produces, with numbers that are not numbers in what is drawn: the layer is skipped.
  const withSquare = (): FrameRecipe => frameRecipe(scene([shape("s", RECT_100, { stroke: stroke(RED, 6), effects: [shadowOf(BLACK, 8, 2, 2)] })], {}, NAVY), 0);
  const visible = await renderRecipe(page, withSquare());
  expect(at(visible, 100, 100)).toEqual(OPAQUE_WHITE);
  const broken: Record<string, (layer: DrawLayer) => void> = {
    "a width that is not a number": (l) => { l.width = Number.NaN; },
    "an infinite height": (l) => { l.height = Number.POSITIVE_INFINITY; },
    "a radius that is not a number": (l) => { l.shape = { kind: "rect", w: 100, h: 100, radius: Number.NaN }; },
    "a colour that is not a number": (l) => { l.fill = { kind: "solid", color: [Number.NaN, 0, 0, 1] }; },
    "a stroke of infinite width": (l) => { l.stroke = strokeOf([1, 0, 0, 1], Number.POSITIVE_INFINITY); },
    "a shadow whose blur is not a number": (l) => { l.effects[0]!.values = [Number.NaN, 2, 2]; },
    "a shadow whose colour is not one": (l) => { l.effects[0]!.colors = [[0, 0, 0, Number.NaN]]; },
    "a blur that is not a number": (l) => { l.blur = Number.NaN; },
    "a trim that is not a number": (l) => { l.trim = [Number.NaN, 1]; },
    "a gradient stop that is not a number": (l) => { l.fill = { kind: "linear", values: { angle: 0 }, stops: [{ at: Number.NaN, color: [1, 1, 1, 1] }, { at: 1, color: [0, 0, 0, 1] }] }; },
    "no shape at all": (l) => { l.shape = null; },
  };
  for (const [name, breakIt] of Object.entries(broken)) {
    const recipe = withSquare();
    breakIt(recipe.picture.layers[1]!);
    expect(differing(await renderRecipe(page, recipe), plain), name).toBe(0);
  }

  // Odd but drawable: a dash that makes no sense is no dash, and stops out of range are pulled into it.
  const oddDash = await render(page, scene([shape("l", LINE_160, { stroke: stroke(WHITE, 10, [-5, 10]) })]), 0);
  expect(count(oddDash, full)).toBe(160 * 10);
  const oddStops = await render(page, scene([shape("r", { kind: "rect", w: 200, h: 200, radius: 0 }, { fill: { kind: "linear", values: { angle: 0 }, stops: [{ at: -2, color: WHITE }, { at: 7, color: BLACK }] } })]), 0);
  expect(at(oddStops, 10, 100)[0]).toBeGreaterThan(230);
  expect(at(oddStops, 190, 100)[0]).toBeLessThan(25);

  // And the page still draws afterwards.
  expect(differing(await renderRecipe(page, withSquare()), visible)).toBe(0);
});

test("a layer far larger than any texture is drawn from a capped one", async ({ page }) => {
  // A million pixels square, centred on the frame: it fills the frame, from a texture no larger than 4096 on a side.
  const bytes = await render(page, scene([rect("big", 1e6, 1e6, WHITE)], {}, NAVY), 0);
  expect(count(bytes, (r, g, b, a) => r === 255 && g === 255 && b === 255 && a === 255)).toBe(SIZE * SIZE);
  const stats = await rasterStats(page);
  expect(stats.textures).toBe(2);
  expect(stats.bytes).toBeLessThanOrEqual(200 * 200 * 4 + 4096 * 4096 * 4);

  // Zoomed in a thousand times, a small layer is not rasterized a thousand times larger either.
  await rasterBudget(page);
  const close = await render(page, scene([shape("e", CIRCLE_100)], camera({ zoom: 1000 }), NAVY), 0);
  expect(count(close, (r, g, b, a) => r === 255 && g === 255 && b === 255 && a === 255)).toBe(SIZE * SIZE);
  expect((await rasterStats(page)).bytes).toBeLessThanOrEqual(200 * 200 * 4 + 4096 * 4096 * 4);
});
