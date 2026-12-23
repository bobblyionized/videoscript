// Groups that are drawn as one picture: panels and what they cut, flat groups, blends of a whole, masks. Edges decide:
// most of what is measured here is measured on the pixels along one.
import { expect, test, type Page } from "@playwright/test";
import { EASINGS, frameRecipe, type Layer, type RGBA, type Timeline, type Track } from "@videoscript/lang";
import {
  backdrop, camera, count, differing, image, openHarness, piece, pngOf, px, rasterStats, rect, render, renderPicture, rgb, shadowOf, shape, source, sources, strokeOf, text, tlOf, tracksOf,
  type Picture,
} from "./helpers.js";

const RED = rgb(255, 0, 0);
const BLUE = rgb(0, 0, 255);
const WHITE = rgb(255, 255, 255);
const GREEN = rgb(0, 200, 0);
const LINEAR = EASINGS.linear!;
/** From `a` on frame 0 to `b` on frame 30, evenly. */
const ramp = (a: number, b: number): Track => ({ keys: [{ f: 0, v: a }, { f: 30, v: b, ease: LINEAR }] });

type Values = Record<string, number | Track>;
/** A panel in the middle of the frame unless `values` put it elsewhere. */
const panel = (id: string, w: number, h: number, values: Values = {}, over: Partial<Layer> = {}, radius = 0): Layer => ({
  ...rect(id, w, h, WHITE, values), kind: "group", shape: { kind: "rect", w, h, radius }, fill: null, clip: true, flat: true, ...over,
});
const group = (id: string, values: Values = {}, over: Partial<Layer> = {}): Layer => ({ ...rect(id, 0, 0, WHITE, values), kind: "group", shape: null, fill: null, ...over });
const solid = (color: RGBA): Partial<Layer> => ({ fill: { kind: "solid", color } });
const inside = (parent: string, over: Partial<Layer> = {}): Partial<Layer> => ({ parent, ...over });

/** 200 x 200 on red. */
const on = (layers: Layer[], extra: Partial<Timeline> = {}): Timeline => tlOf(200, 200, [backdrop(RED), ...layers], extra);
const at = (bytes: ArrayLike<number>, x: number, y: number, width = 200): number[] => px(bytes, width, x, y).slice(0, 3);
/** Each channel within `by` levels. */
function near(actual: ArrayLike<number>, wanted: readonly number[], by = 2): void {
  wanted.forEach((v, i) => expect(Math.abs(actual[i]! - v), `${Array.from(actual).join(", ")} for ${wanted.join(", ")}`).toBeLessThanOrEqual(by));
}
/**
 * How many pixels are darker than any mix of the colours `a` and `b` could be: what an edge looks like when a colour was
 * mixed with nothing instead of with what is behind it.
 */
function off(bytes: ArrayLike<number>, a: readonly number[], b: readonly number[], by = 6): number {
  const way = a.map((v, i) => b[i]! - v);
  const long = way.reduce((sum, v) => sum + v * v, 0);
  return count(bytes, (...rgba) => {
    const t = Math.min(1, Math.max(0, way.reduce((sum, v, i) => sum + v * (rgba[i]! - a[i]!), 0) / long));
    return way.some((v, i) => Math.abs(rgba[i]! - (a[i]! + t * v)) > by);
  });
}
const RED8 = [255, 0, 0];
const BLUE8 = [0, 0, 255];

/** The largest difference between two pictures in any channel. */
function most(a: ArrayLike<number>, b: ArrayLike<number>): number {
  expect(a.length).toBe(b.length);
  let largest = 0;
  for (let i = 0; i < a.length; i++) largest = Math.max(largest, Math.abs(a[i]! - b[i]!));
  return largest;
}

let page: Page;
test.beforeEach(async ({ page: fresh }) => {
  page = fresh;
  await openHarness(page);
});

test.describe("a panel", () => {
  test("cuts what is in it to its box, round corners and all, without a fringe", async () => {
    const bytes = await render(page, on([panel("p", 100, 100, {}, {}, 30), rect("a", 400, 400, BLUE, {}, inside("p"))]), 0);
    expect(at(bytes, 100, 100)).toEqual(BLUE8);
    expect(at(bytes, 45, 100)).toEqual(RED8);
    // Outside the round corner, inside the box.
    expect(at(bytes, 52, 52)).toEqual(RED8);
    expect(at(bytes, 52, 100)).toEqual(BLUE8);
    expect(off(bytes, RED8, BLUE8)).toBe(0);
  });

  test("its corner is a circle to within two hundredths of the true cover of each pixel, on whole pixels and between them", async () => {
    for (const x of [100, 100.5]) {
      const w = x === 100 ? 120 : 121;
      const bytes = await render(page, on([panel("p", w, 120, { posX: x }, solid(BLUE), 40)]), 0);
      let worst = 0;
      for (let row = 40; row < 80; row++) {
        for (let column = 40; column < 80; column++) {
          let covered = 0;
          for (let i = 0; i < 1024; i++) {
            const [dx, dy] = [80 - (column + ((i % 32) + 0.5) / 32), 80 - (row + (Math.floor(i / 32) + 0.5) / 32)];
            if (dx * dx + dy * dy <= 1600) covered++;
          }
          worst = Math.max(worst, Math.abs(at(bytes, column, row)[2]! / 255 - covered / 1024));
        }
      }
      expect(worst, `at ${x}`).toBeLessThan(0.02);
    }
  });

  test("whose edges lie on whole pixels is as sharp as what is in it, though its middle lies between two", async () => {
    // Every other column is white: half a pixel out of place, and all of it is grey.
    const stripes = Array.from({ length: 30 }, (_, i) => rect(`s${i}`, 1, 61, WHITE, { posX: i * 2 - 30 }, inside("p")));
    const bytes = await render(page, tlOf(200, 200, [backdrop(rgb(0, 0, 0)), panel("p", 61, 61, { posX: 90.5, posY: 100.5 }, solid(rgb(0, 0, 0))), ...stripes]), 0);
    expect(Array.from({ length: 12 }, (_, i) => at(bytes, 70 + i, 100)[0])).toEqual(Array.from({ length: 12 }, (_, i) => (i % 2 === 0 ? 255 : 0)));
  });

  test("at half opacity is one thing: what is in it does not show through what lies on it", async () => {
    const bytes = await render(page, on([panel("p", 120, 120, { opacity: 0.5 }, solid(WHITE)), rect("a", 40, 40, BLUE, {}, inside("p"))]), 0);
    near(at(bytes, 100, 100), [128, 0, 128]);
    near(at(bytes, 60, 60), [255, 128, 128]);
  });

  test("three in one another each cut what is in them", async () => {
    const tl = on([
      panel("p", 160, 160, {}, solid(WHITE)), panel("q", 120, 120, { posX: 40 }, inside("p", solid(GREEN))), panel("r", 80, 80, { posX: 30 }, inside("q")),
      rect("a", 400, 400, BLUE, {}, inside("r")),
    ]);
    const bytes = await render(page, tl, 0);
    // p is 20 to 180; q is 80 to 200 and cut at 180; r is 130 to 210, cut at 200 by q and at 180 by p.
    expect(at(bytes, 50, 100)).toEqual([255, 255, 255]);
    expect(at(bytes, 100, 100)).toEqual([0, 200, 0]);
    expect(at(bytes, 160, 100)).toEqual(BLUE8);
    expect(at(bytes, 179, 100)).toEqual(BLUE8);
    expect(at(bytes, 181, 100)).toEqual(RED8);
    expect(at(bytes, 160, 58)).toEqual([0, 200, 0]);
    expect(at(bytes, 160, 38)).toEqual([255, 255, 255]);
  });

  test("of no size, or almost none, or behind the camera, draws nothing and breaks nothing", async () => {
    for (const [w, values] of [[0, {}], [0.01, {}], [120, { posZ: -5000 }], [120, { posZ: 1e7 }], [120, { scaleX: 0 }]] as [number, Values][]) {
      const bytes = await render(page, on([panel("p", w, w, values, solid(BLUE), 30), rect("a", 40, 40, BLUE, {}, inside("p"))]), 0);
      expect(count(bytes, (r, g, b) => r < 253 || g > 2 || b > 2), `${w} ${JSON.stringify(values)}`).toBe(0);
    }
    const one = await render(page, on([panel("p", 1, 1, { posX: 100.5, posY: 100.5 }, solid(BLUE), 30)]), 0);
    // One pixel of a panel is one pixel of the frame, and no more.
    expect(at(one, 100, 100)[2]).toBeGreaterThan(200);
    expect(count(one, (r) => r < 253)).toBe(1);
  });

  test("the line along its edge lies on top of what is in it, half inside and half outside", async () => {
    const stroke = strokeOf(WHITE, 10);
    const bytes = await render(page, on([panel("p", 100, 100, {}, { ...solid(GREEN), stroke }, 20), rect("a", 400, 40, BLUE, {}, inside("p"))]), 0);
    expect(at(bytes, 100, 100)).toEqual(BLUE8);
    for (const x of [46, 50, 54]) expect(at(bytes, x, 100), `${x}`).toEqual([255, 255, 255]);
    expect(at(bytes, 44, 100)).toEqual(RED8);
    expect(at(bytes, 56, 100)).toEqual(BLUE8);
    expect(at(bytes, 100, 56)).toEqual([0, 200, 0]);
    // As the same line round a rect: this one is worked out, that one is drawn by the canvas.
    const plain = await render(page, on([rect("p", 100, 100, GREEN, {}, { stroke, shape: { kind: "rect", w: 100, h: 100, radius: 20 } }), rect("a", 90, 40, BLUE)]), 0);
    expect(most(bytes, plain)).toBeLessThan(255 * 0.09);
  });

  test("that lets its children out draws its fill and its line as a rect does", async () => {
    const stroke = strokeOf(WHITE, 6);
    const layers = (out: boolean): Layer[] => [
      out ? panel("p", 100, 80, {}, { ...solid(GREEN), stroke, clip: false }) : rect("p", 100, 80, GREEN, {}, { stroke }),
      rect("a", 30, 30, BLUE, out ? { posX: 70 } : { posX: 170 }, out ? inside("p") : {}),
    ];
    expect(most(await render(page, on(layers(true)), 0), await render(page, on(layers(false)), 0))).toBeLessThanOrEqual(2);
  });

  test("with a gradient is filled to the last pixel of its edges, still and growing", async () => {
    const fill = { kind: "linear" as const, stops: [{ at: 0, color: BLUE }, { at: 1, color: BLUE }], values: { angle: 0 } };
    for (const w of [120, 120.4, 121]) {
      const [a, b] = [await render(page, on([panel("p", w, w, {}, { fill })]), 0), await render(page, on([panel("p", w, w, {}, solid(BLUE))]), 0)];
      expect(most(a, b), `${w}`).toBeLessThanOrEqual(2);
    }
    const growing = (over: Partial<Layer>) => on([panel("p", 0, 0, { w: ramp(20, 620), h: ramp(20, 620) }, { motionBlur: true, ...over })]);
    expect(most(await render(page, growing({ fill }), 5), await render(page, growing(solid(BLUE)), 5))).toBeLessThanOrEqual(2);
  });
});

test.describe("what is in a picture is as good as what is not", () => {
  const things = (parent: string | null): Layer[] => [
    rect("a", 60, 40, BLUE, { posX: -50.3, posY: -40.7, rotate: 20 }, { parent }),
    shape("b", { kind: "ellipse", w: 50, h: 50 }, { parent, fill: { kind: "linear", stops: [{ at: 0, color: GREEN }, { at: 1, color: WHITE }], values: { angle: 30 } } }, { posX: 40, posY: -45 }),
    text("c", "Halo", { size: 40 }, { posX: 0, posY: 45 }, { parent }),
  ];
  const HOME: Values = { posX: 100, posY: 100 };

  test("a flat group of things that do not overlap is the things", async () => {
    const [flat, plain] = [await render(page, on([group("g", HOME, { flat: true }), ...things("g")]), 0), await render(page, on([group("g", HOME), ...things("g")]), 0)];
    expect(most(flat, plain)).toBeLessThanOrEqual(3);
  });

  test("also while the camera zooms and turns, and at half the size", async () => {
    const turned = camera({ zoom: 1.7, roll: 12 });
    for (const quality of [{}, { scale: 0.5 }]) {
      const [flat, plain] = [await render(page, on([group("g", HOME, { flat: true }), ...things("g")], turned), 0, quality), await render(page, on([group("g", HOME), ...things("g")], turned), 0, quality)];
      // A picture is read once more than what is in it: an edge may be a little softer, and never be elsewhere.
      expect(differing(flat, plain, 48)).toBeLessThan(flat.length / 4 / 400);
    }
  });

  test("a group with a blend is where its things would be, tilted, off the middle and seen from the side", async () => {
    const small = (id: string, z: number, color: RGBA): Layer => rect(id, 24, 60, color, { posZ: z }, inside("g"));
    const values = { posX: 70, posY: 110, tiltY: 60, rotate: 10 };
    const tl = (over: Partial<Layer>) => on([group("g", values, over), small("a", -60, BLUE), small("b", 60, WHITE)], camera({ yaw: 15 }));
    // Added to black, a colour is itself.
    const [one, each] = [{ blend: "add" as const }, {}].map((over) => ({ ...tl(over), layers: [backdrop(rgb(0, 0, 0)), ...tl(over).layers.slice(1)] }));
    const [a, b] = [await render(page, one!, 0), await render(page, each!, 0)];
    expect(count(b, (r) => r > 200)).toBeGreaterThan(300);
    expect(differing(a, b, 60)).toBeLessThan(40);
  });

  test("a sharp pattern, tilted and in motion, is as an image of it placed the same way", async () => {
    const checker = pngOf(120, 120, (x, y) => ((x + y) % 2 === 0 ? [255, 255, 255, 255] : [0, 0, 0, 255]));
    const url = `data:image/png;base64,${checker.toString("base64")}`;
    const values: Values = { tiltY: 40, posX: ramp(0, 1800), posY: 100 };
    const listed = sources(source("checker", 120, 120));
    const one = tlOf(200, 200, [backdrop(RED), panel("p", 120, 120, values, { motionBlur: true }), image("i", "checker", {}, inside("p"))], listed);
    const plain = tlOf(200, 200, [backdrop(RED), image("i", "checker", values, { motionBlur: true })], listed);
    for (const frame of [1, 2]) {
      const [a, b] = [await renderPicture(page, one, frame, { checker: url }), await renderPicture(page, plain, frame, { checker: url })];
      expect(count(b.bytes, (r, g) => r === g), "there is something of it").toBeGreaterThan(500);
      expect(differing(a.bytes, b.bytes, 12)).toBe(0);
      // At its right and its lower edge a texel is covered in part. The canvas and the panel do not agree on how much, and it is smeared over 60 px.
      const inner = (bytes: Uint8Array): number[] => Array.from(bytes).filter((_, i) => (i >> 2) % 200 < (frame - 1) * 60 + 82 && Math.floor(i / 800) < 145);
      expect(differing(inner(a.bytes), inner(b.bytes), 3)).toBeLessThan(5);
    }
  });
});

test.describe("blends", () => {
  const near3 = (bytes: ArrayLike<number>, x: number, wanted: number[]): void => near(at(bytes, x, 100), wanted, 3);
  const HALF = rgb(128, 128, 128);

  for (const blend of ["add", "screen", "multiply"] as const) {
    test(`${blend} inside a panel with a fill is as on the frame`, async () => {
      const layers = (parent: string | null, x: number): Layer[] => [rect("a", 60, 60, HALF, { posX: x - 20, posY: parent === null ? 100 : 0 }, { parent }), rect("b", 60, 60, rgb(200, 100, 50, 200), { posX: x + 20, posY: parent === null ? 100 : 0 }, { parent, blend })];
      const one = await render(page, on([panel("p", 160, 160, {}, solid(WHITE)), ...layers("p", 0)]), 0);
      const plain = await render(page, on([rect("p", 160, 160, WHITE), ...layers(null, 100)]), 0);
      expect(most(one, plain)).toBeLessThanOrEqual(2);
    });
  }

  test("inside a picture that is clear, a blend works on what is in the picture, and lies on the rest as it is", async () => {
    const layers = (blend: Layer["blend"]): Layer[] => [group("g", { posX: 100, posY: 100 }, { flat: true }), rect("a", 60, 60, HALF, { posX: -20 }, inside("g")), rect("b", 60, 60, rgb(0, 255, 0, 128), { posX: 20 }, inside("g", { blend }))];
    // b alone, over nothing in the picture: half of it over the red. Both: b's green on the grey.
    const multiply = await render(page, on(layers("multiply")), 0);
    near3(multiply, 140, [127, 128, 0]);
    near3(multiply, 100, [64, 128, 64]);
    const add = await render(page, on(layers("add")), 0);
    near3(add, 140, [127, 128, 0]);
    near3(add, 100, [128, 255, 128]);
    const screen = await render(page, on(layers("screen")), 0);
    near3(screen, 140, [127, 128, 0]);
    near3(screen, 100, [128, 192, 128]);
  });

  test("a group's blend is of the whole: where two of its parts overlap, only the upper one counts", async () => {
    const parts = [rect("a", 60, 60, HALF, { posX: -20 }, inside("g")), rect("b", 60, 60, HALF, { posX: 20 }, inside("g"))];
    const bytes = await render(page, on([group("g", { posX: 100, posY: 100 }, { blend: "multiply" }), ...parts]), 0);
    for (const x of [60, 100, 140]) near3(bytes, x, [128, 0, 0]);
  });
});

test.describe("masks", () => {
  const all = (over: Partial<Layer>): Layer => rect("a", 400, 400, BLUE, {}, over);
  const hole = (values: Values = {}, over: Partial<Layer> = {}): Layer => shape("m", { kind: "ellipse", w: 100, h: 60 }, over, values);
  const masked = (invert = false): Partial<Layer> => ({ mask: { layer: "m", invert } });

  test("show a layer where the mask is, or only where it is not", async () => {
    const [cut, rest] = [await render(page, on([all(masked()), hole()]), 0), await render(page, on([all(masked(true)), hole()]), 0)];
    expect(at(cut, 100, 100)).toEqual(BLUE8);
    expect(at(cut, 5, 5)).toEqual(RED8);
    expect(at(rest, 100, 100)).toEqual(RED8);
    expect(at(rest, 5, 5)).toEqual(BLUE8);
    // The two together are the whole, on every pixel of the edge as well.
    expect(most(cut.map((v, i) => (i % 4 === 2 ? v + rest[i]! : 0)), cut.map((_, i) => (i % 4 === 2 ? 255 : 0)))).toBeLessThanOrEqual(1);
    for (const bytes of [cut, rest]) expect(off(bytes, RED8, BLUE8, 2)).toBe(0);
    // As the ellipse itself, in the colour of what it cuts.
    expect(most(cut, await render(page, on([hole({}, solid(BLUE))]), 0))).toBeLessThanOrEqual(1);
  });

  test("half of a mask that is half there", async () => {
    near(at(await render(page, on([all(masked()), hole({ opacity: 0.5 })]), 0), 100, 100), [127, 0, 128]);
    near(at(await render(page, on([all(masked(true)), hole({ opacity: 0.25 })]), 0), 100, 100), [64, 0, 191]);
  });

  test("off the frame a mask covers nothing, and a layer has its own opacity and blend under one", async () => {
    expect(count(await render(page, on([all(masked()), hole({ posX: 900 })]), 0), (r) => r !== 255)).toBe(0);
    expect(count(await render(page, on([all(masked(true)), hole({ posX: 900 })]), 0), (r) => r !== 0)).toBe(0);
    near(at(await render(page, on([all({ ...masked(), tracks: tracksOf({ opacity: 0.5 }) }), hole()]), 0), 100, 100), [128, 0, 128]);
    near(at(await render(page, on([rect("a", 400, 400, rgb(128, 128, 128), {}, { ...masked(), blend: "multiply" }), hole()]), 0), 100, 100), [128, 0, 0]);
  });

  test("a group can be one, and can have one; one can have another; and one can be tilted", async () => {
    const two = [group("m", { posX: 100, posY: 100 }), rect("x", 30, 30, WHITE, { posX: -40 }, inside("m")), rect("y", 30, 30, WHITE, { posX: 40 }, inside("m"))];
    const by = await render(page, on([all(masked()), ...two]), 0);
    expect([60, 100, 140].map((x) => at(by, x, 100))).toEqual([BLUE8, RED8, BLUE8]);
    const whole = await render(page, on([group("g", { posX: 100, posY: 100 }, masked()), rect("x", 150, 20, BLUE, {}, inside("g")), hole()]), 0);
    expect([30, 100].map((x) => at(whole, x, 100))).toEqual([RED8, BLUE8]);
    const chain = await render(page, on([all(masked()), hole({}, { mask: { layer: "n", invert: true } }), rect("n", 40, 200, WHITE)]), 0);
    expect([60, 100, 140].map((x) => at(chain, x, 100))).toEqual([BLUE8, RED8, BLUE8]);
    const tilted = await render(page, on([all(masked()), hole({ tiltY: 60 })]), 0);
    expect([60, 100, 140].map((x) => at(tilted, x, 100))).toEqual([RED8, BLUE8, RED8]);
  });

  test("inside a panel, where it stands is counted from the panel", async () => {
    const tl = on([panel("p", 120, 120, { posX: 80, posY: 90 }, solid(WHITE)), rect("a", 400, 400, BLUE, {}, { parent: "p", ...masked() }), shape("m", { kind: "ellipse", w: 40, h: 40 }, { parent: "p" }, { posX: 30 })]);
    const bytes = await render(page, tl, 0);
    expect([[80, 90], [110, 90], [135, 90], [160, 90]].map(([x, y]) => at(bytes, x!, y!))).toEqual([[255, 255, 255], BLUE8, [255, 255, 255], RED8]);
  });
});

test.describe("in motion", () => {
  test("a panel that moves is blurred as a rect is", async () => {
    const values: Values = { posX: ramp(20, 620) };
    const [one, plain] = [await render(page, on([panel("p", 80, 80, values, { ...solid(BLUE), motionBlur: true })]), 3), await render(page, on([rect("p", 80, 80, BLUE, values, { motionBlur: true })]), 3)];
    expect(most(one, plain)).toBeLessThanOrEqual(3);
  });

  test("the edges of one that grows are soft for as far as they go while the shutter is open, and even", async () => {
    // 20 px a frame, 10 to each side: half a frame of shutter is 5 px of edge.
    const tl = on([panel("p", 0, 120, { w: ramp(40, 640) }, { ...solid(BLUE), motionBlur: true })]);
    const bytes = await render(page, tl, 3);
    const row = Array.from({ length: 20 }, (_, i) => at(bytes, 40 + i, 100)[2]!);
    // At frame 3 it is 100 px wide: from 50, and the edge runs from 52.5 to 47.5.
    expect(row[6]).toBe(0);
    expect(row[13]).toBe(255);
    // It goes up the fastest in the middle, where the shutter is open farthest, and begins and ends softly.
    const up = row.slice(1).map((v, i) => v - row[i]!);
    for (let i = 7; i < 12; i++) expect(up[i], `${row.join(" ")}`).toBeGreaterThan(10);
    expect(Math.max(...up), `${row.join(" ")}`).toBeLessThan(100);
    expect(up.indexOf(Math.max(...up)), `${row.join(" ")}`).toBe(9);
    // It is drawn four times on its way, with its edge at 51.9, 50.6, 49.4 and 48.1. The last of them has an eighth of the light, and the one before three eighths, of which five eighths reach the pixel from 49 to 50.
    near([row[9]!], [255 * (0.125 + 0.375 * 0.625)], 3);
  });

  test("one that grows leaves what is in it where it is, to the pixel", async () => {
    const tl = on([panel("p", 0, 0, { w: ramp(80, 260), h: ramp(60, 320) }, { ...solid(WHITE), motionBlur: true }, 12), text("t", "Ag", { size: 30, color: rgb(0, 0, 0) }, {}, inside("p"))]);
    const middle = (bytes: ArrayLike<number>): number[] => {
      const part: number[] = [];
      for (let y = 78; y < 122; y++) for (let x = 72; x < 128; x++) part.push(...px(bytes, 200, x, y));
      return part;
    };
    const first = middle(await render(page, tl, 2));
    expect(count(first, (r) => r < 60)).toBeGreaterThan(100);
    for (const frame of [3, 7, 11, 16, 23]) expect(most(middle(await render(page, tl, frame)), first), `frame ${frame}`).toBeLessThanOrEqual(1);
  });

  test("a panel that grows by its scale does not jump where its picture is made larger", async () => {
    const tl = on([panel("p", 60, 60, { scaleX: ramp(0.9, 1.5), scaleY: ramp(0.9, 1.5) }, solid(WHITE), 10), rect("a", 20, 20, BLUE, {}, inside("p"))]);
    const areas: { white: number; blue: number }[] = [];
    for (let frame = 0; frame <= 30; frame++) {
      const bytes = await render(page, tl, frame);
      let [white, blue] = [0, 0];
      for (let i = 0; i < bytes.length; i += 4) {
        white += bytes[i + 1]! / 255;
        blue += Math.min(1, (255 - bytes[i]!) / 255);
      }
      areas.push({ white, blue });
    }
    areas.forEach(({ white, blue }, frame) => {
      const s = 0.9 + frame * 0.02;
      const corners = (4 - Math.PI) * 100;
      // The same two rects without the panel are off by up to 1.7 and 0.4 hundredths: a texture is read at whole pixels.
      expect(Math.abs(blue / (400 * s * s) - 1), `frame ${frame}`).toBeLessThan(0.018);
      expect(Math.abs(white / ((3600 - corners - 400) * s * s) - 1), `frame ${frame}`).toBeLessThan(0.007);
    });
  });

  test("what stands still in a group that moves is as sharp as it is without the group's shadow, and what turns in it is blurred once", async () => {
    const shadow = { effects: [shadowOf([0, 0, 0, 0.01], 0, 0, 0)] };
    const things = (over: Partial<Layer>): Timeline => on([
      // The group goes one way, and what is in it as fast the other.
      group("g", { posX: ramp(0, 600), posY: 60 }, { ...over, motionBlur: true }), rect("a", 40, 40, WHITE, { posX: ramp(400, -200) }, { ...inside("g"), motionBlur: true }),
      // A corner of what turns is where the group's motion and its own cancel for a moment.
      group("h", { posX: ramp(-200, 400), posY: 140 }, { ...over, motionBlur: true }), rect("b", 60, 60, BLUE, { posZ: 30, rotate: ramp(0, 720) }, { ...inside("h"), motionBlur: true }),
    ]);
    const [once, plain] = [await render(page, things(shadow), 15), await render(page, things({}), 15)];
    // Sharp: every pixel is the white of it or the red behind it, but for the edge itself.
    expect(count(once.slice(30 * 200 * 4, 90 * 200 * 4), (r, g, b) => Math.abs(g - 127) < 100 && r > 200 && b > 20)).toBeLessThan(90);
    expect(most(once, plain)).toBeLessThanOrEqual(24);
    expect(differing(once, plain, 8)).toBeLessThan(40);
  });

  test("a mask that moves, moves over what stands still", async () => {
    const tl = on([rect("a", 400, 400, BLUE, {}, { mask: { layer: "m", invert: false } }), rect("m", 40, 400, WHITE, { posX: ramp(0, 600) }, { motionBlur: true })]);
    const bytes = await render(page, tl, 5);
    // The mask's edge is at 80 and goes from 75 to 85 while the shutter is open.
    near(at(bytes, 100, 100), BLUE8);
    expect(at(bytes, 80, 100)[2]).toBeGreaterThan(90);
    expect(at(bytes, 80, 100)[2]).toBeLessThan(165);
    expect(at(bytes, 60, 100)).toEqual(RED8);
  });
});

test.describe("what it costs", () => {
  test("a picture in which nothing moves is drawn once, wherever it goes", async () => {
    const tl = on([panel("p", 80, 80, { posX: ramp(0, 200), rotate: ramp(0, 90), opacity: ramp(1, 0.4) }, { ...solid(WHITE), motionBlur: true }, 10), rect("a", 20, 20, BLUE, {}, inside("p")), text("t", "Hi", { size: 20 }, {}, inside("p"))]);
    const before = await rasterStats(page);
    for (let frame = 0; frame < 30; frame++) await render(page, tl, frame);
    expect((await rasterStats(page)).pictures - before.pictures).toBe(1);
  });

  test("so is a group with a shadow, when all that is in it lies in one plane", async () => {
    // Its plane faces the camera. Seen from elsewhere, or from farther away, what lies in that looks the same.
    const moves = { posX: ramp(20, 180), posY: ramp(150, 60), rotate: ramp(0, 90), posZ: ramp(0, 20) };
    const tl = on([group("g", moves, { effects: [shadowOf(rgb(0, 0, 0), 10, 5, 5)], motionBlur: true }), rect("a", 60, 40, WHITE, { posX: -10 }, inside("g")), rect("b", 20, 60, BLUE, { posX: 20, rotate: 20 }, inside("g"))], camera({ lookX: ramp(100, 120) }));
    const before = await rasterStats(page);
    for (let frame = 0; frame < 30; frame++) await render(page, tl, frame);
    expect((await rasterStats(page)).pictures - before.pictures).toBe(1);
  });

  test("a frame looks the same, whatever was drawn before it", async () => {
    // A card comes in and stops between two pixels. What is in it lies on the pixels from then on, which it could not before.
    const comes = (from: number, to: number): Track => ({ keys: [{ f: 0, v: from }, { f: 10, v: to, ease: LINEAR }] });
    // Where its texels lie is another matter for each size of the text, and for each place.
    for (const [x, y, size] of [[100.4, 90.7], [99.75, 100.8]].flatMap(([x, y]) => Array.from({ length: 12 }, (_, i) => [x!, y!, 22 + i] as const))) {
      const tl = on([panel("p", 81, 80, { posX: comes(-60, x), posY: comes(100.3, y) }, { ...solid(WHITE), motionBlur: true }, 10), text("t", "Hill", { size, color: rgb(0, 0, 0) }, {}, inside("p"))]);
      for (const frame of [5, 11]) {
        await render(page, tl, 3);
        await render(page, tl, 9);
        const played = await render(page, tl, frame);
        await render(page, on([]), 0);
        expect(most(await render(page, tl, frame), played), `at ${x} ${y}, a text of ${size}, frame ${frame}`).toBe(0);
      }
    }
  });

  test("a frame that failed half way leaves nothing behind in the next", async () => {
    // The panel and its shadow have their places by the time that the texture of the last layer cannot be made.
    const tl = on([panel("p", 100, 100, {}, { ...solid(BLUE), effects: [shadowOf(rgb(0, 0, 0), 20, 10, 10)] }), rect("a", 40, 40, WHITE, {}, inside("p")), rect("last", 20, 20, GREEN, { posX: 180, posY: 180 })]);
    const whole = await render(page, tl, 0);
    await render(page, on([]), 0);
    expect(await page.evaluate(([recipe]) => window.vsRenderFailing(recipe, "last"), [frameRecipe(tl, 0)] as const)).toContain("no room");
    expect(await render(page, tl, 0)).toEqual(whole);
  });

  test("two that are alike are drawn once, and one in which something moves on every frame", async () => {
    const card = (id: string, x: number): Layer[] => [panel(id, 60, 60, { posX: x }, solid(WHITE)), rect(`${id}a`, 20, 20, BLUE, { posX: ramp(-20, 20) }, inside(id))];
    const before = await rasterStats(page);
    for (let frame = 0; frame < 10; frame++) await render(page, on([...card("p", 60), ...card("q", 140)]), frame);
    expect((await rasterStats(page)).pictures - before.pictures).toBe(10);
  });

  test("a picture with an image that has come in since is drawn again", async () => {
    const blue = `data:image/png;base64,${pngOf(8, 8, () => [0, 0, 255, 255]).toString("base64")}`;
    const tl = tlOf(200, 200, [backdrop(RED), panel("p", 100, 100), image("i", "late", { w: 100, h: 100 }, inside("p"))], sources(source("late", 8, 8)));
    const missing = await renderPicture(page, tl, 0);
    expect(at(missing.bytes, 100, 80)).not.toEqual(BLUE8);
    expect(at((await renderPicture(page, tl, 0, { late: blue })).bytes, 100, 80)).toEqual(BLUE8);
  });

  test("a panel over all of the frame at a zoom of 400% has no picture larger than 4096, and is right in the middle and sharp", async () => {
    const tl = tlOf(1080, 1920, [backdrop(RED), panel("p", 1080, 1920, {}, solid(WHITE)), rect("a", 100, 100, BLUE, {}, inside("p"))], camera({ zoom: 4 }));
    const { bytes } = await renderPicture(page, tl, 0);
    const row = (x: number): number[] => at(bytes, x, 960, 1080);
    expect(row(540)).toEqual(BLUE8);
    expect(row(341)).toEqual(BLUE8);
    expect(row(338)).toEqual([255, 255, 255]);
    expect(row(738)).toEqual(BLUE8);
    expect(row(741)).toEqual([255, 255, 255]);
    const { largest, targetBytes } = await rasterStats(page);
    expect(largest).toBeGreaterThan(0);
    expect(largest).toBeLessThanOrEqual(4096);
    // The part that shows, and not all of it at four times its size.
    expect(targetBytes).toBeLessThan(40e6);
  });

  test("a floor that reaches through the camera has a picture of the part that shows", async () => {
    const tl = on([panel("p", 20000, 20000, { tiltX: -85, posY: 150 }, solid(WHITE)), rect("a", 20000, 10, BLUE, {}, inside("p"))]);
    const bytes = await render(page, tl, 0);
    expect(at(bytes, 100, 190)).toEqual([255, 255, 255]);
    expect(at(bytes, 100, 20)).toEqual(RED8);
    const { largest, targetBytes } = await rasterStats(page);
    expect(largest).toBeLessThanOrEqual(4096);
    // The near end of it is seen from close by. The frame is small all the same.
    expect(targetBytes).toBeLessThan(8e6);
  });

  test("a minute of panels that change their size leaves nothing lying about", async () => {
    test.setTimeout(120_000);
    const wave = (a: number, b: number, period: number): Track => ({ keys: Array.from({ length: 40 }, (_, i) => ({ f: i * period, v: i % 2 === 0 ? a : b, ease: LINEAR })) });
    const tl = tlOf(540, 960, [
      backdrop(RED), panel("p", 0, 0, { w: wave(20, 500, 45), h: wave(30, 900, 61) }, { ...solid(WHITE), motionBlur: true }, 30), rect("a", 60, 60, BLUE, { posX: wave(-200, 200, 37) }, inside("p")),
      panel("q", 0, 0, { w: wave(300, 10, 53), h: wave(300, 10, 29) }, inside("p", solid(GREEN))),
    ], { duration: 1800 });
    let [targets, bytes] = [0, 0];
    for (let frame = 0; frame < 1800; frame += 3) {
      await page.evaluate(([r]) => window.vsDraw(r), [frameRecipe(tl, frame)] as const);
      if (frame % 30 === 0) {
        const stats = await rasterStats(page);
        targets = Math.max(targets, stats.targets);
        bytes = Math.max(bytes, stats.targetBytes);
      }
    }
    // Many, for there is one of each size that was wanted a second ago. But small.
    expect(targets).toBeLessThan(80);
    expect(bytes).toBeLessThan(40e6);
    // Nothing in the piece any more: after a while there is nothing in the pool either.
    for (let i = 0; i < 62; i++) await render(page, on([]), 0);
    expect(await rasterStats(page)).toMatchObject({ targets: 0, targetBytes: 0 });
  });
});

test("what is fixed is drawn as if the camera had never moved, whatever it is made of", async () => {
  const things = [
    "group:", "  fixed on", "  pos 300px 300px", "  rotate 0deg -> 40deg over 1s", "  shadow black 20px 0px 10px", "  rect 200 200:", "    tilt 0deg 40deg", "  ellipse 80 80:", "    fill #e04020",
    "panel 400 300 radius 30:", "  fixed on", "  pos 760px 400px 300px", "  tilt 10deg 30deg", "  fill #2050d0", '  text "In":', "    size 120px",
    'text "Fixed":', "  fixed on", "  size 160px", "  pos 540px 900px", "  in rise 1s by letter stagger 2f",
    "rect 300 200:", "  fixed on", "  pos 300px 1400px 500px -> 700px 1400px 500px over 1s", "  mask hole invert",
    "group:  #hole", "  fixed on", "  pos 420px 1400px", "  ellipse 120 120",
    "rect 500 120:", "  fixed on", "  pos 540px 1700px", "  zindex 3", "  fill dots(#208040, #e0f0d0, gap=30px, size=60%)", "  blur 6px",
  ];
  const still = await render(page, piece(...things), 12);
  const moves = ["look 540px 960px 0px -> 900px 700px 200px over 1s", "zoom 100% -> 240% over 1s", "orbit 0deg 0deg -> 40deg 20deg over 1s", "roll 0deg -> 20deg over 1s", "dof 40px"];
  const films = piece(...moves, ...things);
  expect(most(await render(page, films, 12), still)).toBe(0);
  // The storyboard's pencil sees it so as well.
  const quality = { look: "sketch", blurTaps: 1, grain: false } as const;
  expect(most((await renderPicture(page, films, 12, {}, quality)).bytes, (await renderPicture(page, piece(...things), 12, {}, quality)).bytes)).toBe(0);
  expect(count(still, (r, g, b) => r + g + b > 60)).toBeGreaterThan(200_000);
});

test("the storyboard draws a panel as the frame does, in pencil", async () => {
  const things: Layer[] = [rect("a", 60, 60, rgb(40, 60, 200), { posX: 20 }), rect("b", 60, 20, rgb(250, 240, 200), { posY: 40 })];
  const quality = { look: "sketch", blurTaps: 1, grain: false } as const;
  const one: Picture = await renderPicture(page, on([panel("p", 140, 140, {}, solid(WHITE)), ...things.map((l) => ({ ...l, parent: "p" }))]), 0, {}, quality);
  const plain = await renderPicture(page, on([rect("p", 140, 140, WHITE), group("g", { posX: 100, posY: 100 }), ...things.map((l) => ({ ...l, parent: "g" }))]), 0, {}, quality);
  expect(differing(one.bytes, plain.bytes, 6)).toBe(0);
});
