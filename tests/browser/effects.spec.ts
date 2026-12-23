// What is done to a layer after it is drawn: blur, shadow, glow; and what the camera does not have in focus. A blur is
// measured against the Gaussian it stands for, worked out here, and a shadow against the one a 2D canvas casts.
import { expect, test, type Page } from "@playwright/test";
import { EASINGS, frameRecipe, shapeOutline, type Focus, type Layer, type RGBA, type Timeline, type Track } from "@videoscript/lang";
import {
  backdrop, coverage, differing, glowOf, key, openHarness, px, rasterStats, rect, render, rgb, shadowOf, shape, strokeOf, text, tlOf, tracksOf,
} from "./helpers.js";

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(255, 255, 255);
const RED = rgb(255, 0, 0);
const BLUE = rgb(0, 0, 255);
const LINEAR = EASINGS.linear!;
/** `blur R` is a Gaussian of this deviation times R. */
const SIGMA = 0.8;

type Values = Record<string, number | Track>;
const ramp = (a: number, b: number, frames = 30): Track => ({ keys: [{ f: 0, v: a }, { f: frames, v: b, ease: LINEAR }] });
const panel = (id: string, w: number, h: number, values: Values = {}, over: Partial<Layer> = {}, radius = 0): Layer => ({
  ...rect(id, w, h, WHITE, values), kind: "group", shape: { kind: "rect", w, h, radius }, fill: null, clip: true, flat: true, ...over,
});
const group = (id: string, values: Values = {}, over: Partial<Layer> = {}): Layer => ({ ...rect(id, 0, 0, WHITE, values), kind: "group", shape: null, fill: null, ...over });
/** Layers on black, and a camera whose focus is on some of them. */
const dark = (layers: Layer[], size = 200, extra: Partial<Timeline> = {}): Timeline => tlOf(size, size, [backdrop(BLACK), ...layers], extra);
const focused = (dof: number | Track, of: string | null = null, more: Values = {}): Partial<Timeline> => {
  const focus: Focus[] = [{ of, weight: key(1) }];
  return { camera: { lens: 50, tracks: tracksOf({ ...more, dof }), focus } };
};

const at = (bytes: ArrayLike<number>, x: number, y: number, width = 200): number[] => px(bytes, width, x, y).slice(0, 3);
const rowOf = (bytes: ArrayLike<number>, y: number, width = 200, channel = 0): number[] => Array.from({ length: width }, (_, x) => px(bytes, width, x, y)[channel]!);
const columnOf = (bytes: ArrayLike<number>, x: number, width = 200, channel = 0): number[] => Array.from({ length: bytes.length / 4 / width }, (_, y) => px(bytes, width, x, y)[channel]!);
const steps = (values: readonly number[]): number[] => values.slice(1).map((v, i) => v - values[i]!);
const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;
/** Rising all the way, but for the last bit. */
const rises = (values: readonly number[]): boolean => steps(values).every((step) => step >= -1);
/** How many pixels an edge between black and white takes from a tenth to nine tenths. */
const widthOf = (values: readonly number[]): number => values.filter((v) => v > 25.5 && v < 229.5).length;
/** The largest difference between two pictures in any channel. */
function most(a: ArrayLike<number>, b: ArrayLike<number>): number {
  expect(a.length).toBe(b.length);
  let largest = 0;
  for (let i = 0; i < a.length; i++) largest = Math.max(largest, Math.abs(a[i]! - b[i]!));
  return largest;
}

/** The part of a Gaussian of deviation 1 that lies below x (Abramowitz and Stegun, 7.1.26). */
function below(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const tail = (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z)) / 2;
  return x >= 0 ? 1 - tail : tail;
}
/** How bright the middle of a pixel is, across a white bar from a to b on black that is blurred. */
const barAt = (x: number, a: number, b: number, sigma: number): number => 255 * (below((x + 0.5 - a) / sigma) - below((x + 0.5 - b) / sigma));

let page: Page;
test.beforeEach(async ({ page: fresh }) => {
  page = fresh;
  await openHarness(page);
});

test.describe("blur", () => {
  /** A white half of the frame, whose edge lies at 100. */
  const half = (blur: number | Track, over: Partial<Layer> = {}): Layer => rect("a", 200, 600, WHITE, { posX: 200, blur }, over);

  test("an edge is half way at the edge and gone at twice the radius", async () => {
    const across = rowOf(await render(page, dark([half(20)]), 0), 100);
    expect(across[100]).toBeGreaterThan(118);
    expect(across[100]).toBeLessThan(138);
    expect(across[60]).toBeLessThan(3);
    expect(across[140]).toBeGreaterThan(252);
    expect(rises(across.slice(60, 141))).toBe(true);
  });

  test("keeps the amount of light", async () => {
    const light = async (blur: number): Promise<number> => coverage(await render(page, dark([rect("a", 60, 60, WHITE, { blur })]), 0));
    const sharp = await light(0);
    for (const blur of [1, 6, 24]) expect(Math.abs((await light(blur)) / sharp - 1), `${blur}`).toBeLessThan(0.01);
  });

  test("no blur is exactly no blur", async () => {
    const of = async (tracks: Values): Promise<number[]> => render(page, dark([rect("a", 61, 47, WHITE, { posX: 100.3, rotate: 12, ...tracks })]), 0);
    expect(differing(await of({ blur: 0 }), await of({}))).toBe(0);
  });

  test("is a Gaussian to a hundredth at every radius, on a wide thing and on a thin one, wherever it lies", async () => {
    for (const blur of [1.5, 2.3, 3.7, 4.9, 5.1, 9.9, 10.1, 24, 39, 41, 77]) {
      for (const [x, w] of [[200, 160], [200.5, 3], [203.5, 3]] as const) {
        const bytes = await render(page, tlOf(400, 16, [backdrop(BLACK), rect("a", w, 2000, WHITE, { posX: x, posY: 8, blur })]), 0);
        // All the rows are alike but for the pattern that spreads what lies between two steps of eight bits.
        const row = Array.from({ length: 400 }, (_, i) => mean(columnOf(bytes, i, 400)));
        row.forEach((v, i) => {
          const wanted = barAt(i, x - w / 2, x + w / 2, SIGMA * blur);
          expect(Math.abs(v - wanted), `radius ${blur}, ${w} px at ${x}, pixel ${i}: ${v} for ${wanted.toFixed(2)}`).toBeLessThan(2.6);
        });
      }
    }
  });

  test("a radius that changes evenly changes the picture evenly", async () => {
    // At one place, over many radii: also where one halving more comes in, nothing jumps.
    const seen: number[][] = [];
    for (let blur = 4; blur <= 24; blur += 0.25) {
      const bytes = await render(page, tlOf(200, 16, [backdrop(BLACK), rect("a", 5, 600, WHITE, { posX: 101.5, posY: 8, blur })]), 0);
      seen.push([101, 106, 111, 121].map((x) => mean(columnOf(bytes, x))));
    }
    for (let i = 1; i < seen.length - 1; i++) {
      seen[i]!.forEach((v, k) => expect(Math.abs(v - (seen[i - 1]![k]! + seen[i + 1]![k]!) / 2), `radius ${4 + i / 4}`).toBeLessThan(1.5));
    }
  });

  test("a very soft edge has no bands: what lies between two steps is spread evenly", async () => {
    const width = 700;
    const bytes = await render(page, tlOf(width, 64, [backdrop(BLACK), rect("a", 700, 3000, rgb(60, 60, 60), { posX: 700, posY: 32, blur: 150 })]), 0);
    // Over the whole edge, 60 levels in some 500 pixels: the mean of a block is right to less than half a level.
    for (let x = 0; x + 16 <= width; x += 16) {
      let sum = 0;
      let wanted = 0;
      for (let i = 0; i < 16; i++) {
        wanted += (60 / 255) * barAt(x + i, 350, 1050, SIGMA * 150);
        for (let y = 0; y < 64; y++) sum += px(bytes, width, x + i, y)[0]!;
      }
      expect(Math.abs(sum / 1024 - wanted / 16), `at ${x}`).toBeLessThan(0.45);
    }
  });

  test("what is even stays even: no blur changes a colour that is the same all round", async () => {
    // Many passes, each into numbers that cannot hold every value: the losses must not add up to a step. All levels at once, in patches far larger than the blur.
    const wrong: Record<number, number> = {};
    for (const blur of [20, 60, 120, 200]) {
      let off = 0;
      let all = 0;
      for (let level = 3; level < 256; level += 21) {
        const color = rgb(level, Math.min(255, level + 7), Math.min(255, level + 14));
        const bytes = await render(page, dark([rect("a", 4000, 4000, color, { blur })], 64), 0);
        for (let i = 0; i < bytes.length; i++) {
          if (i % 4 === 3) continue;
          all++;
          if (bytes[i] !== [level, Math.min(255, level + 7), Math.min(255, level + 14)][i % 4]) off++;
        }
      }
      wrong[blur] = off / all;
    }
    for (const [blur, part] of Object.entries(wrong)) expect(part, `radius ${blur}: ${JSON.stringify(wrong)}`).toBeLessThan(0.005);
  });

  test("is in the layer's own pixels: a layer twice as large is twice as soft, and a sheet that is tilted is blurred as a sheet", async () => {
    const wide = async (values: Values): Promise<number> => widthOf(rowOf(await render(page, dark([rect("a", 100, 100, WHITE, { posX: 200, blur: 10, ...values })], 400), 0), 200, 400).slice(0, 200));
    const plain = await wide({});
    expect(plain).toBeGreaterThan(15);
    expect(Math.abs((await wide({ scaleX: 2, scaleY: 2 })) - 2 * plain)).toBeLessThanOrEqual(2);
    expect(Math.abs((await wide({ scaleX: 0.5, scaleY: 0.5 })) - plain / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs((await wide({ tiltY: 60 })) - plain / 2)).toBeLessThanOrEqual(2);
  });

  test("goes with opacity and with blends, and takes in all colours alike", async () => {
    const edge = rgb(255, 128, 0);
    const of = async (over: Partial<Layer>, values: Values = {}, ground: RGBA = BLACK): Promise<number[][]> => {
      const bytes = await render(page, tlOf(200, 200, [backdrop(ground), rect("a", 200, 600, edge, { posX: 200, blur: 20, ...values }, over)]), 0);
      return [90, 100, 110, 170].map((x) => at(bytes, x, 100));
    };
    const plain = await of({});
    for (const [r, g, b] of plain) {
      expect(Math.abs(g! - r! / 2)).toBeLessThanOrEqual(1.5);
      expect(b).toBe(0);
    }
    (await of({}, { opacity: 0.5 })).forEach(([r], i) => expect(Math.abs(r! - plain[i]![0]! / 2)).toBeLessThanOrEqual(1.5));
    (await of({ blend: "add" }, {}, rgb(0, 0, 90))).forEach(([r, g, b], i) => expect([Math.abs(r! - plain[i]![0]!) <= 1, Math.abs(g! - plain[i]![1]!) <= 1, b]).toEqual([true, true, 90]));
    // On white, no dark fringe: every pixel is a mix of the colour and what is behind it.
    for (const [r, g, b] of await of({}, {}, WHITE)) {
      expect(r).toBeGreaterThanOrEqual(254);
      expect(Math.abs((255 - g!) * 2 - (255 - b!))).toBeLessThanOrEqual(3);
    }
  });

  test("a layer far larger than the frame is blurred where it shows, and looks no different for it", async () => {
    const small = rowOf(await render(page, dark([half(20)]), 0), 100);
    const huge = rowOf(await render(page, dark([rect("a", 6000, 6000, WHITE, { posX: 3100, blur: 20 })]), 0), 100);
    small.forEach((v, x) => expect(Math.abs(huge[x]! - v), `${x}`).toBeLessThanOrEqual(2));
    // It comes in from outside, too: here all of the layer itself is out of sight.
    const outside = rowOf(await render(page, dark([rect("a", 6000, 6000, WHITE, { posX: 3205, blur: 20 })]), 0), 100);
    expect(outside[199]).toBeGreaterThan(80);
    expect(outside[199]).toBeLessThan(110);
    expect(rises(outside)).toBe(true);
  });

  test("a blurred group is blurred as one, and what it holds is cut before it is blurred", async () => {
    // Two squares that touch: blurred each by itself, a dark line would show where they meet.
    const pair = [group("g", { blur: 12 }), rect("a", 50, 600, WHITE, { posX: -25 }, { parent: "g" }), rect("b", 50, 600, WHITE, { posX: 25 }, { parent: "g" })];
    const one = rowOf(await render(page, dark(pair), 0), 100);
    const whole = rowOf(await render(page, dark([rect("a", 100, 600, WHITE, { blur: 12 })]), 0), 100);
    one.forEach((v, x) => expect(Math.abs(v - whole[x]!), `${x}`).toBeLessThanOrEqual(1));
    // A panel's own edge is soft with it.
    const soft = rowOf(await render(page, dark([panel("p", 100, 150, { blur: 12 }), rect("a", 400, 400, WHITE, {}, { parent: "p" })]), 0), 100);
    soft.forEach((v, x) => expect(Math.abs(v - whole[x]!), `${x}`).toBeLessThanOrEqual(2));
    // What is blurred inside a panel is still cut by it.
    const cut = rowOf(await render(page, dark([panel("p", 100, 150), rect("a", 90, 400, WHITE, { blur: 12 }, { parent: "p" })]), 0), 100);
    expect(cut[49]).toBe(0);
    expect(cut[50]).toBeGreaterThan(80);
    expect(cut[150]).toBe(0);
  });

  test("a mask stays sharp over what is blurred, and a blurred mask lets it fade", async () => {
    const masked = (blur: number, mask: number): Timeline => dark([
      rect("m", 100, 100, WHITE, { blur: mask }),
      rect("a", 100, 600, WHITE, { posX: 150, blur }, { mask: { layer: "m", invert: false } }),
    ]);
    const sharp = rowOf(await render(page, dark([rect("a", 100, 600, WHITE, { posX: 150, blur: 12 })]), 0), 100);
    const cut = rowOf(await render(page, masked(12, 0), 0), 100);
    cut.forEach((v, x) => expect(Math.abs(v - (x < 50 || x >= 150 ? 0 : sharp[x]!)), `${x}`).toBeLessThanOrEqual(1));
    const faded = rowOf(await render(page, masked(0, 12), 0), 100);
    faded.forEach((v, x) => expect(Math.abs(v - (x < 100 ? 0 : barAt(x, 50, 150, SIGMA * 12))), `${x}`).toBeLessThanOrEqual(3));
  });

  test("blur and motion blur together show no steps", async () => {
    const tl = tlOf(900, 100, [backdrop(BLACK), rect("a", 160, 2000, WHITE, { posX: ramp(250, 250 + 800 * 30), posY: 50, blur: 30 }, { motionBlur: true })]);
    const row = rowOf(await render(page, tl, 0, { blurTaps: 12 }), 50, 900);
    expect(Math.max(...row)).toBeGreaterThan(150);
    expect(Math.max(...steps(row).map(Math.abs))).toBeLessThanOrEqual(6);
    // One rise and one fall, and nothing in between.
    const top = row.indexOf(Math.max(...row));
    expect(rises(row.slice(0, top + 1))).toBe(true);
    expect(rises(row.slice(top).reverse())).toBe(true);
  });
});

test.describe("a shadow", () => {
  /** What a 2D canvas makes of a white shape with a black shadow in the middle of a white square, from the outline that the rasterizer fills. */
  const onCanvas = async (size: number, spec: { kind: "rect"; w: number; h: number; radius: number }, shadow: { blur: number; x: number; y: number; alpha: number }): Promise<Uint8Array> =>
    Buffer.from(await page.evaluate(([n, { w, h }, points, { blur, x, y, alpha }]) => {
      const ctx = new OffscreenCanvas(n, n).getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, n, n);
      Object.assign(ctx, { shadowBlur: blur, shadowOffsetX: x, shadowOffsetY: y, shadowColor: `rgba(0, 0, 0, ${alpha})` });
      ctx.beginPath();
      points.forEach(([px, py], i) => ctx[i === 0 ? "moveTo" : "lineTo"]((n - w) / 2 + px, (n - h) / 2 + py));
      ctx.fill();
      const { data } = ctx.getImageData(0, 0, n, n);
      let binary = "";
      for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCharCode(...data.subarray(i, i + 0x8000));
      return btoa(binary);
    }, [size, spec, shapeOutline(spec, 0.1)[0]!.points, shadow] as const), "base64");

  test("looks as it did when the canvas cast it", async () => {
    for (const [blur, x, y, alpha] of [[0, 20, 10, 1], [8, 0, 4, 0.6], [30, 0, 18, 0.35], [60, -12, 24, 0.5], [120, 0, 40, 0.8]] as const) {
      const card = { kind: "rect" as const, w: 200, h: 160, radius: 24 };
      const now = await render(page, tlOf(500, 500, [backdrop(WHITE), shape("a", card, { effects: [shadowOf([0, 0, 0, alpha], blur, x, y)] })]), 0);
      expect(most(now, await onCanvas(500, card, { blur, x, y, alpha })), `blur ${blur}`).toBeLessThanOrEqual(6);
    }
  });

  test("a large soft one fades without bands", async () => {
    const width = 600;
    const bytes = await render(page, tlOf(width, 600, [backdrop(WHITE), rect("a", 200, 160, WHITE, { posY: 200 }, { effects: [shadowOf([0, 0, 0, 0.35], 120, 0, 40)] })]), 0);
    const down = columnOf(bytes, 300, width).slice(281);
    expect(down[0]).toBeLessThan(210);
    expect(down.at(-1)).toBe(255);
    expect(Math.max(...steps(down).map(Math.abs))).toBeLessThanOrEqual(2);
    // Where 90 levels are spread over 180 rows, the mean of every eight goes on without a halt.
    const eights = Array.from({ length: 18 }, (_, i) => mean(Array.from({ length: 8 * 32 }, (_, k) => px(bytes, width, 284 + (k % 32), 285 + 8 * i + (k >> 5))[0]!)));
    for (const step of steps(eights)) expect(step).toBeGreaterThan(0);
  });

  test("is the shape of the whole: of a panel and not of what sticks out of it, of hollow letters, of a group as one", async () => {
    // A child far larger than the panel. The shadow is hard, and lies clear of the panel.
    const cast = (id: string): Partial<Layer> => ({ effects: [shadowOf(BLACK, 0, 0, 90)], id });
    const white = (layers: Layer[]): Timeline => tlOf(200, 200, [backdrop(WHITE), ...layers]);
    const bytes = await render(page, white([panel("p", 80, 60, { posY: 50 }, cast("p"), 20), rect("a", 300, 300, RED, {}, { parent: "p" })]), 0);
    expect(at(bytes, 100, 140)).toEqual([0, 0, 0]);
    expect(at(bytes, 58, 140)).toEqual([255, 255, 255]);
    expect(at(bytes, 62, 140)).toEqual([0, 0, 0]);
    expect(at(bytes, 62, 112)).toEqual([255, 255, 255]);
    // An O that is only a line: its shadow is a line, and what is inside it is light.
    const hollow = await render(page, white([text("t", "O", { size: 100, color: [0, 0, 0, 0], stroke: { color: RED, width: 4 } }, { posY: 50 }, { effects: [shadowOf(BLACK, 0, 0, 90)] })]), 0);
    const below = rowOf(hollow, 140, 200);
    expect(below[100]).toBe(255);
    expect(below.filter((v) => v < 60).length).toBeGreaterThanOrEqual(6);
    expect(below.filter((v) => v < 60).length).toBeLessThanOrEqual(12);
    // Two things of a group that lie on each other cast one shadow, not one on the other's.
    const half: RGBA = [0, 0, 0, 0.5];
    const both = await render(page, white([
      group("g", { posY: 50 }, { effects: [shadowOf(half, 0, 0, 90)] }), rect("a", 60, 40, RED, { posX: -20 }, { parent: "g" }), rect("b", 60, 40, BLUE, { posX: 20 }, { parent: "g" }),
    ]), 0);
    for (const x of [65, 100, 135]) expect(Math.abs(at(both, x, 140)[0]! - 128), `${x}`).toBeLessThanOrEqual(1);
    expect(at(both, 65, 50)).toEqual([255, 0, 0]);
    expect(at(both, 135, 50)).toEqual([0, 0, 255]);
  });

  test("falls into the picture from a card that is out of it", async () => {
    const bytes = await render(page, tlOf(200, 200, [backdrop(WHITE), rect("a", 100, 100, RED, { posX: -80 }, { effects: [shadowOf(BLACK, 0, 120, 0)] })]), 0);
    expect(at(bytes, 40, 100)).toEqual([0, 0, 0]);
    expect(at(bytes, 95, 100)).toEqual([255, 255, 255]);
    // A group's as well, whose picture is then made for nothing but its shadow.
    const g = await render(page, tlOf(200, 200, [backdrop(WHITE), group("g", { posX: -80 }, { effects: [shadowOf(BLACK, 0, 120, 0)] }), rect("a", 100, 100, RED, {}, { parent: "g" })]), 0);
    expect(differing(g, bytes)).toBe(0);
  });

  test("leaves what casts it as it was, to the last pixel", async () => {
    // The text and its shadow on black, where the shadow does not show.
    const of = (effects: Layer["effects"], over: Values = {}): Promise<number[]> => render(page, tlOf(400, 200, [backdrop(BLACK), text("t", "Ragged", { size: 90 }, over, { effects })]), 0);
    expect(differing(await of([shadowOf(BLACK, 24, 0, 8)]), await of([]), 1)).toBe(0);
    expect(differing(await of([shadowOf(BLACK, 24, 0, 8)], { rotate: 7, posX: 200.4 }), await of([], { rotate: 7, posX: 200.4 }), 1)).toBe(0);
  });

  test("on a tilted card lies in the card's plane, and stays under a group's own things when they are thick", async () => {
    const tilted = await render(page, tlOf(400, 400, [backdrop(WHITE), rect("a", 200, 200, RED, { tiltY: 60 }, { effects: [shadowOf(BLACK, 0, 60, 0)] })]), 0);
    const row = Array.from({ length: 400 }, (_, x) => at(tilted, x, 200, 400));
    const shaded = row.filter(([r]) => r! < 30).length;
    // From 100 to 160 px on the plane, turned away by 60 degrees and seen from 555 px: from 43.3 to 64.0 on the screen.
    expect(shaded).toBeGreaterThanOrEqual(19);
    expect(shaded).toBeLessThanOrEqual(22);
  });
});

test.describe("a glow", () => {
  const glowing = (color: RGBA, radius: number, strength = 1, tint: RGBA | null = null, ground: RGBA = BLACK, side = 24): Promise<number[]> =>
    render(page, tlOf(400, 400, [backdrop(ground), rect("a", side, side, color, {}, { effects: [glowOf(radius, strength, tint)] })]), 0);

  test("is brightest at its source, falls off smoothly and keeps its hue", async () => {
    const bytes = await glowing(rgb(20, 60, 255), 60);
    // The mean of eight rows: what lies between two steps is spread over them.
    const ray = Array.from({ length: 180 }, (_, i) => [0, 1, 2].map((channel) => mean(columnOf(bytes, 212 + i, 400, channel).slice(196, 204))));
    for (const channel of [0, 1, 2]) {
      const values = ray.map((c) => c[channel]!);
      expect(rises([...values].reverse()), `channel ${channel}`).toBe(true);
      expect(Math.max(...steps(values.slice(10)).map(Math.abs)), `channel ${channel}`).toBeLessThanOrEqual(2);
    }
    for (const [r, g, b] of ray) {
      expect(b).toBeGreaterThanOrEqual(g!);
      expect(g).toBeGreaterThanOrEqual(r! - 1);
    }
    expect(ray[2]![2]).toBeGreaterThan(110);
    expect(ray[40]![2]).toBeGreaterThan(30);
    // Three radii make it: beyond one and a half of the largest nothing is left, and there is no edge where it ends.
    expect(ray[92]).toEqual([0, 0, 0]);
    expect(ray[80]![2]).toBeLessThanOrEqual(6);
    // The thing itself has more light than can be shown. It keeps its hue all the same, and gets a little paler.
    const [r, g, b] = at(bytes, 200, 200, 400) as [number, number, number];
    expect(b).toBe(255);
    expect(g).toBeGreaterThanOrEqual(60);
    expect(g).toBeLessThan(160);
    expect(g).toBeGreaterThan(r);
    const pink = at(await glowing(rgb(255, 60, 160), 60), 200, 200, 400) as [number, number, number];
    expect(pink[0]).toBe(255);
    expect(pink[2]).toBeGreaterThanOrEqual(160);
    expect(pink[2]).toBeLessThan(215);
    expect(pink[1]).toBeGreaterThanOrEqual(60);
  });

  test("comes from what is bright, or in a colour of its own from all of it", async () => {
    const around = (bytes: number[]): number[] => at(bytes, 218, 200, 400);
    expect(around(await glowing(rgb(60, 60, 60), 40))).toEqual([0, 0, 0]);
    const own = around(await glowing(rgb(60, 60, 60), 40, 1, RED));
    expect(own[0]).toBeGreaterThan(90);
    expect(own.slice(1)).toEqual([0, 0]);
    // The dark thing stays dark before its glow.
    expect(at(await glowing(rgb(60, 60, 60), 40, 1, RED), 200, 200, 400)).toEqual([60, 60, 60]);
    // Twice the strength is more light, and none is none.
    expect(around(await glowing(WHITE, 40, 2))[0]).toBeGreaterThan(around(await glowing(WHITE, 40))[0]! + 20);
  });

  const PAPER = rgb(245, 242, 235), LAMP = rgb(255, 80, 20);
  /** What light of a colour makes of what is behind it, as a screen shows it: the sum, and where that is more than white the same hue as light as can be, a little paler. */
  const lit = (added: number[], ground: RGBA): number[] => {
    const all = added.map((v, i) => v / 255 + (1 - Math.min(...added) / 255) * ground[i]!);
    if (Math.max(...all) <= 1) return all.map((v) => v * 255);
    const light = all.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)), most = Math.max(...light), pale = 0.4 * (1 - 1 / most);
    return light.map((v) => v / most + pale * (1 - v / most)).map((v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  };

  test("adds its light to what is behind it, and keeps its hue where that is more than a screen can show", async () => {
    // On black there is nothing but the light: so much of it there is at each place.
    const alone = await glowing(LAMP, 60);
    for (const ground of [rgb(90, 120, 40), rgb(200, 200, 200), rgb(20, 60, 200), PAPER, WHITE]) {
      const bytes = await glowing(LAMP, 60, 1, null, ground);
      for (let i = 0; i < 110; i++) {
        const [seen, wanted] = [at(bytes, 213 + i, 200, 400), lit(at(alone, 213 + i, 200, 400), ground)];
        expect(Math.max(...seen.map((v, c) => Math.abs(v - wanted[c]!))), `${i}: ${seen.join(", ")} for ${wanted.map(Math.round).join(", ")}`).toBeLessThanOrEqual(3);
      }
    }
  });

  test("is a tint of its own hue on light paper, with no rim and no ring of another colour", async () => {
    const bytes = await glowing(LAMP, 60, 1, null, PAPER);
    // The mean of eight rows, from the thing outwards.
    const ray = Array.from({ length: 110 }, (_, i) => [0, 1, 2].map((channel) => mean(columnOf(bytes, 213 + i, 400, channel).slice(196, 204))) as [number, number, number]);
    // The nearer, the redder, and never less red than the paper.
    const red = ray.map(([r, g, b]) => r - (g + b) / 2);
    red.slice(1).forEach((v, i) => expect(v, `${i}: ${ray[i]}, then ${ray[i + 1]}`).toBeLessThanOrEqual(red[i]! + 0.6));
    expect(red[0]).toBeGreaterThan(60);
    // Paper is nearly as light as can be: its green and blue get darker beside the red, and hardly lighter anywhere.
    for (const [r, g, b] of ray) expect([r >= 244, g <= 246, b <= 239], `${r}, ${g}, ${b}`).toEqual([true, true, true]);
    // White paper can only be tinted.
    expect(at(await glowing(LAMP, 60, 1, null, WHITE), 216, 200, 400)[2]!).toBeLessThan(215);
  });

  test("does the same in a picture of its own", async () => {
    const glow = { effects: [glowOf(60)] };
    const plain = await glowing(LAMP, 60, 1, null, PAPER);
    for (const [name, layers] of Object.entries({
      "a flat group": [backdrop(PAPER), group("g", {}, { flat: true }), rect("a", 24, 24, LAMP, {}, { parent: "g", ...glow })],
      "a group with paper of its own": [backdrop(BLACK), group("g", {}, { flat: true }), rect("paper", 400, 400, PAPER, {}, { parent: "g" }), rect("a", 24, 24, LAMP, {}, { parent: "g", ...glow })],
      "one group in another": [backdrop(PAPER), group("h", {}, { flat: true }), group("g", {}, { flat: true, parent: "h" }), rect("a", 24, 24, LAMP, {}, { parent: "g", ...glow })],
    })) {
      const bytes = await render(page, tlOf(400, 400, layers), 0);
      expect(most(bytes, plain), name).toBeLessThanOrEqual(3);
    }
    // A thing in front of the light hides it, and what shines through half of one is half of it.
    const covered = await render(page, tlOf(400, 400, [backdrop(PAPER), rect("a", 24, 24, LAMP, {}, glow), rect("card", 40, 40, rgb(40, 60, 90), { posX: 240 })]), 0);
    expect(at(covered, 240, 200, 400)).toEqual([40, 60, 90]);
  });

  test("of a group is the glow of all of it, and follows it when it is turned and tilted", async () => {
    const tl = tlOf(400, 400, [
      backdrop(BLACK), group("g", { tiltY: 60 }, { effects: [glowOf(60, 2)] }),
      rect("a", 40, 40, WHITE, { posZ: -100 }, { parent: "g" }), rect("b", 40, 40, WHITE, { posZ: 100 }, { parent: "g" }),
    ]);
    const bytes = await render(page, tl, 0);
    const lit = rowOf(bytes, 200, 400);
    // Two squares side by side on the screen, light between them, and dark far away.
    expect(lit.filter((v) => v > 250).length).toBeGreaterThanOrEqual(30);
    expect(lit[200]).toBeGreaterThan(15);
    expect(lit[2]).toBe(0);
  });
});

test.describe("focus", () => {
  /** Three cards at different depths, each with its left edge on the frame where nothing else is. */
  const cards = (dof: number | Track, focus: string | null, extra: Values = {}): Timeline => {
    // Farther away the same place on the frame is farther from the middle, and the size grows with it: the edges are at 100, 300 and 500 whatever the depth.
    const card = (id: string, left: number, z: number): Layer => {
      const far = (833.333 + z) / 833.333;
      return rect(id, 100 * far, 1000 * far, WHITE, { posX: 300 + (left + 50 - 300) * far, posY: 12, posZ: z });
    };
    return tlOf(600, 24, [backdrop(BLACK), card("a", 100, 0), card("b", 300, 600), card("c", 500, 1800)], focused(dof, focus, extra));
  };
  const edges = async (tl: Timeline, frame = 0): Promise<number[]> => {
    const row = rowOf(await render(page, tl, frame), 12, 600);
    return [100, 300, 500].map((x) => widthOf(row.slice(x - 60, x + 45)));
  };

  test("what is in focus is sharp, and the farther from it the softer", async () => {
    const widths = await edges(cards(40, "a"));
    expect(widths[0]).toBeLessThan(1.6);
    expect(widths[1]).toBeGreaterThan(widths[0]! * 3);
    expect(widths[1]).toBeGreaterThan(8);
    expect(widths[2]).toBeGreaterThan(widths[1]!);
  });

  test("on another thing: that one is sharp to the pixel, and what is before it is soft", async () => {
    const sharp = await render(page, cards(0, "b"), 0);
    const bytes = await render(page, cards(40, "b"), 0);
    const [all, none] = [rowOf(bytes, 12, 600), rowOf(sharp, 12, 600)];
    expect(all.slice(280, 420)).toEqual(none.slice(280, 420));
    const widths = await edges(cards(40, "b"));
    expect(widths[1]).toBeLessThan(1.6);
    expect(widths[0]).toBeGreaterThan(8);
    expect(widths[2]).toBeGreaterThan(8);
  });

  test("keeps the light, and an edge falls smoothly", async () => {
    for (const dof of [2, 12, 60, 180]) {
      const tl = tlOf(700, 700, [backdrop(BLACK), rect("a", 200, 200, WHITE, { posZ: -200 })], focused(dof));
      const plain = coverage(await render(page, tlOf(700, 700, [backdrop(BLACK), rect("a", 200, 200, WHITE, { posZ: -200 })]), 0));
      const bytes = await render(page, tl, 0);
      expect(Math.abs(coverage(bytes) / plain - 1), `${dof}`).toBeLessThan(0.015);
      const row = rowOf(bytes, 350, 700);
      expect(rises(row.slice(0, 350)), `${dof}`).toBe(true);
      expect(Math.max(...steps(row).map(Math.abs)), `${dof}`).toBeLessThanOrEqual(Math.max(8, (255 / (dof * 0.26)) * 1.6));
    }
  });

  test("is the same upside down: there is no line in it where a layer that turns is squeezed another way", async () => {
    // A wide ring that spins and tips over. How it is squeezed is another matter at each pixel, and goes all the way round about one of them.
    const ring = shape("r", { kind: "ellipse", w: 150, h: 110 }, { stroke: strokeOf(WHITE, 14), fill: { kind: "solid", color: BLUE } }, {
      posX: ramp(90, 130), posY: 105, posZ: ramp(-60, -90), rotate: ramp(0, 720), tiltX: ramp(-60, 40), tiltY: ramp(-40, 30),
    });
    for (const [frame, dof] of [[6, 24], [12, 4], [18, 12], [24, 60]] as const) {
      const [up, down] = [0, 180].map((roll) => render(page, dark([ring], 200, focused(dof, null, { roll })), frame));
      const turned = Uint8Array.from((await down)!);
      // The last pixel first, and in each of them the red first.
      turned.reverse();
      for (let i = 0; i < turned.length; i += 4) turned.subarray(i, i + 4).reverse();
      expect(most((await up)!, turned), `frame ${frame}, dof ${dof}`).toBeLessThanOrEqual(2);
    }
  });

  test("a floor is sharp along the line of focus and soft before and behind it", async () => {
    // Lines across a floor, 20 px wide and 20 apart. The focus is on the point the camera looks at, the middle of the floor.
    const lines = Array.from({ length: 60 }, (_, i) => rect(`l${i}`, 3000, 20, WHITE, { posY: (i - 30) * 40 }, { parent: "f" }));
    const floor = (dof: number): Timeline => tlOf(400, 400, [backdrop(BLACK), panel("f", 3000, 2400, { tiltX: 80 }, { fill: { kind: "solid", color: BLACK } }), ...lines], focused(dof));
    const contrast = (bytes: number[], from: number, to: number): number => {
      const part = columnOf(bytes, 200, 400).slice(from, to);
      return Math.max(...part) - Math.min(...part);
    };
    const [sharp, soft] = [await render(page, floor(0), 0), await render(page, floor(30), 0)];
    expect(contrast(sharp, 195, 206)).toBeGreaterThan(150);
    expect(contrast(soft, 195, 206)).toBeGreaterThan(0.85 * contrast(sharp, 195, 206));
    // Before it: the lines are large there, and gone nevertheless.
    expect(contrast(sharp, 330, 400)).toBe(255);
    expect(contrast(soft, 330, 400)).toBeLessThan(90);
    // And softer all the way down.
    const [near, nearer] = [contrast(soft, 235, 265), contrast(soft, 290, 340)];
    expect(near).toBeGreaterThan(nearer);
  });

  test("a sheet and what is in it are out of focus as one, and so is what a mask has cut", async () => {
    const at600 = (layers: Layer[], dof: number): Timeline => tlOf(400, 400, [backdrop(RED), ...layers], focused(dof));
    // Blue in a panel: at no pixel of its soft edge is there anything but blue and the red behind it.
    const pictures: Record<string, Layer[]> = {
      panel: [panel("p", 200, 200, { posZ: 400 }, {}, 40), rect("a", 600, 600, BLUE, {}, { parent: "p" })],
      mask: [rect("m", 200, 200, WHITE, { posZ: 400 }), rect("a", 600, 600, BLUE, { posZ: 400 }, { mask: { layer: "m", invert: false } })],
      plain: [rect("a", 200, 200, BLUE, { posZ: 400 })],
    };
    const rows: Record<string, number[]> = {};
    for (const [name, layers] of Object.entries(pictures)) {
      const bytes = await render(page, at600(layers, 40), 0);
      let worst = 0;
      for (let i = 0; i < bytes.length; i += 4) worst = Math.max(worst, Math.abs(bytes[i]! + bytes[i + 2]! - 255), bytes[i + 1]!);
      expect(worst, name).toBeLessThanOrEqual(3);
      rows[name] = rowOf(bytes, 200, 400, 2);
      expect(widthOf(rows[name]!), name).toBeGreaterThan(16);
    }
    rows.plain!.forEach((v, x) => expect(Math.abs(rows.panel![x]! - v), `panel ${x}`).toBeLessThanOrEqual(8));
    rows.plain!.forEach((v, x) => expect(Math.abs(rows.mask![x]! - v), `mask ${x}`).toBeLessThanOrEqual(8));
  });

  test("the parts of one drawing are out of focus as one: nothing shows through its seams", async () => {
    // Black before white, in one piece and in four that lie edge to edge.
    const drawing = (parts: Layer[], over: Partial<Layer> = {}): Timeline => tlOf(400, 400, [backdrop(WHITE), group("g", { posX: 200, posY: 200, posZ: 400, tiltY: 30, rotate: 20 }, over), ...parts], focused(40));
    const part = (id: string, w: number, h: number, posX: number, posY: number): Layer => rect(id, w, h, BLACK, { posX, posY }, { parent: "g" });
    const parts = [part("a", 100, 100, -50, -50), part("b", 100, 100, 50, -50), part("c", 100, 100, -50, 50), part("d", 100, 100, 50, 50)];
    const tinted: Partial<Layer> = { effects: [{ kind: "tint", values: [0.5], tracks: {}, colors: [BLACK], colorTracks: {}, every: 0, seed: 0, from: 0 }] };
    for (const over of [{}, tinted]) {
      const [one, other] = [await render(page, drawing([part("all", 200, 200, 0, 0)], over), 0), await render(page, drawing(parts, over), 0)];
      // On the sheet the edges lie between its texels, so there is a hair of light left in each. Without it, this is 81.
      expect(at(other, 200, 200, 400)[0]).toBeLessThanOrEqual(4);
      expect(most(one, other)).toBeLessThanOrEqual(12);
      // The preview has it too, which knows no motion blur.
      const [fast, slow] = [await render(page, drawing(parts, over), 0, { blurTaps: 1, scale: 0.5 }), await render(page, drawing([part("all", 200, 200, 0, 0)], over), 0, { blurTaps: 1, scale: 0.5 })];
      expect(most(fast, slow)).toBeLessThanOrEqual(12);
    }
  });

  test("a group that is a picture only for its shadow keeps the focus of each thing in it", async () => {
    const tl = (effects: Layer["effects"]): Timeline => tlOf(600, 200, [
      backdrop(BLACK), group("g", { posX: 300, posY: 100 }, { effects }),
      rect("a", 100, 100, WHITE, { posX: -150 }, { parent: "g" }), rect("b", 200, 200, WHITE, { posX: 300, posZ: 833.333 }, { parent: "g" }),
    ], focused(40));
    const [as, is] = [rowOf(await render(page, tl([]), 0), 100, 600), rowOf(await render(page, tl([shadowOf(BLACK, 20)]), 0), 100, 600)];
    as.forEach((v, x) => expect(Math.abs(is[x]! - v), `${x}`).toBeLessThanOrEqual(3));
    expect(widthOf(is.slice(50, 200))).toBeLessThan(3);
    expect(widthOf(is.slice(340, 460))).toBeGreaterThan(10);
  });

  test("moves from one thing to another without a jump, and with motion blur shows no steps", async () => {
    // The strength grows from nothing: no pixel of any edge jumps from one frame to the next.
    const tl = cards(ramp(0, 40, 80), "a");
    let before = rowOf(await render(page, tl, 0), 12, 600);
    for (let frame = 1; frame <= 80; frame += 1) {
      const now = rowOf(await render(page, tl, frame), 12, 600);
      expect(most(now, before), `frame ${frame}`).toBeLessThanOrEqual(frame < 6 ? 60 : 24);
      before = now;
    }
    const moving = tlOf(900, 200, [backdrop(BLACK), rect("a", 160, 2000, WHITE, { posX: ramp(250, 250 + 800 * 30), posY: 100, posZ: -200 }, { motionBlur: true })], focused(95));
    const row = rowOf(await render(page, moving, 0, { blurTaps: 12 }), 100, 900);
    expect(Math.max(...row)).toBeGreaterThan(150);
    expect(Math.max(...steps(row).map(Math.abs))).toBeLessThanOrEqual(6);
  });
});

test("what is made for effects is let go of again, and no texture grows past its limit", async () => {
  const tl = tlOf(540, 960, [
    backdrop(BLACK),
    shape("a", { kind: "star", points: 5, r: 200, inner: 90 }, { effects: [glowOf(120), shadowOf(RED, 90, 0, 30)] }, { blur: ramp(0, 120, 60), rotate: ramp(0, 90, 60) }),
    group("g", { scaleX: ramp(0.2, 3, 60), scaleY: ramp(0.2, 3, 60) }, { effects: [shadowOf(BLUE, 200, 40, 40)] }), rect("b", 200, 200, WHITE, { posX: ramp(-300, 300, 60) }, { parent: "g" }),
  ]);
  const draw = (piece: Timeline, frame: number): Promise<void> => page.evaluate((recipe) => window.vsDraw(recipe), frameRecipe(piece, frame));
  const bytes: number[] = [];
  for (let round = 0; round < 3; round++) {
    for (let frame = 0; frame <= 60; frame += 2) await draw(tl, frame);
    const stats = await rasterStats(page);
    bytes.push(stats.targetBytes);
    expect(stats.largest).toBeLessThanOrEqual(4096);
  }
  expect(bytes[2]).toBeLessThanOrEqual(bytes[0]! * 1.1);
  expect(bytes[2]).toBeLessThan(220 * 1024 * 1024);
  // Long after, with nothing of it on the screen, only what the last frames used is held.
  const plain = tlOf(540, 960, [backdrop(BLACK), rect("a", 100, 100, WHITE)]);
  for (let i = 0; i < 70; i++) await draw(plain, 0);
  expect(await rasterStats(page)).toMatchObject({ targets: 0, targetBytes: 0 });
});
