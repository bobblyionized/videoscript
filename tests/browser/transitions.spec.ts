import { expect, test, type Page } from "@playwright/test";
import { EASINGS, evalEase, type RGBA, type TransitionKind } from "@videoscript/lang";
import { OPEN, SLIVER, edgesAt, edgesOf, stripAt } from "../../packages/engine/src/strip.js";
import { shows } from "../../packages/engine/src/transitions.js";
import { at, between as passBetween, flat, hex, mean, openPasses, type Pixels, type TransitionDraw } from "./pass-pictures.js";

/** What is seen between two scenes, moment by moment. */

const [W, H] = [270, 480];
const word = (ground: string, ink: string, text: string): string => `${flat(ground)} c.fillStyle = "${ink}"; c.font = "bold 90px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("${text}", w / 2, h / 2);`;
const [OLD, NEW] = [word("#ff0000", "#ffd0d0", "old"), word("#0000ff", "#d0d0ff", "new")];
const FLATS = [flat("#ff0000"), flat("#0000ff")] as const;
const BARS = ["#f2c14e", "#111111", "#c6f24e", "#f4f1e8"].map((h) => hex(h));
/** A picture that says where it is: 100 is the red of what was drawn at x = 100. */
const RULER = `for (let x = 0; x < w; x++) { c.fillStyle = "rgb(" + (x % 256) + "," + (x >> 8) + ",0)"; c.fillRect(x, 0, 1, h); }`;

interface How { values?: number[]; colors?: RGBA[]; seed?: number; ease?: string; steps?: number; only?: number[]; fps?: number }

/** Frames of a transition that takes so many, as the recipe asks for them. */
function draws(kind: TransitionKind, frames: number, { values = [], colors = [], seed = 3, ease = "linear", steps = 0, only, fps = 60 }: How = {}): TransitionDraw[] {
  const eased = (t: number): number => evalEase(EASINGS[ease]!, t);
  return (only ?? [...Array(frames).keys()]).map((f) => {
    const progress = (f + 0.5) / frames, d = 0.5 / frames;
    return { kind, progress, eased: eased(progress), pace: (eased(progress + d) - eased(progress - d)) * fps, steps, step: eased(progress) * steps, values, colors, seed };
  });
}
const between = (page: Page, draws: TransitionDraw[], [old, next]: readonly [string, string] = [OLD, NEW]): Promise<Pixels[]> => passBetween(page, { w: W, h: H, old, next, draws, scale: W / 1080 });
const through = (page: Page, kind: TransitionKind, frames: number, how: How = {}, scenes?: readonly [string, string]): Promise<Pixels[]> => between(page, draws(kind, frames, how), scenes);

/** How far two pictures are apart, a channel on average. */
function apart(a: Pixels, b: Pixels): number {
  let sum = 0;
  for (let i = 0; i < a.bytes.length; i++) sum += Math.abs(a.bytes[i]! - b.bytes[i]!);
  return sum / a.bytes.length;
}
/** How many pixels are what is asked of them. */
function count({ w, h, bytes }: Pixels, is: (r: number, g: number, b: number, a: number, x: number, y: number) => boolean): number {
  let n = 0;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (is(bytes[i]!, bytes[i + 1]!, bytes[i + 2]!, bytes[i + 3]!, x, y)) n++;
  return n;
}
const red = (r: number, g: number, b: number): boolean => r === 255 && g === 0 && b === 0;
const blue = (r: number, g: number, b: number): boolean => r === 0 && g === 0 && b === 255;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const same = (a: Pixels, b: Pixels): boolean => Buffer.compare(a.bytes, b.bytes) === 0;

test.beforeEach(({ page }) => openPasses(page));

const EVERY: [TransitionKind, How][] = [
  ["fade", { ease: "soft" }], ["blur", { values: [80] }], ["wipe", { values: [0], ease: "pro" }], ["wipe", { values: [215], ease: "pro" }], ["zoom", { ease: "pro" }], ["glow", { colors: [hex("#00ff00")] }],
  ["scramble", { values: [8], colors: BARS, steps: 4 }], ["scramble", { values: [8], steps: 4 }], ["blocks", { colors: BARS, steps: 8 }],
];
for (const [kind, how] of EVERY) {
  test(`goes from one to the other: ${kind} ${(how.values ?? []).join()} with ${how.colors?.length ?? 0} colours`, async ({ page }) => {
    const [old, next] = await through(page, "fade", 1e6, { only: [0, 999999] }) as [Pixels, Pixels];
    const frames = await through(page, kind, 16, how);
    expect(apart(frames[0]!, old)).toBeLessThan(apart(frames[0]!, next) / 2);
    expect(apart(frames[15]!, next)).toBeLessThan(apart(frames[15]!, old) / 2);
    expect(frames.map((p) => count(p, (_r, _g, _b, a) => a !== 255))).toEqual(frames.map(() => 0));
    const again = await through(page, kind, 16, how);
    expect(again.map((p, i) => same(p, frames[i]!))).toEqual(frames.map(() => true));
  });
}

for (const [kind, how] of EVERY) {
  test(`says which of the two pictures it does not show, and does not: ${kind} ${(how.values ?? []).join()} with ${how.colors?.length ?? 0} colours`, async ({ page }) => {
    const OTHER = word("#00ff00", "#003300", "other");
    const list = draws(kind, 32, { ...how, steps: how.steps === undefined ? 0 : 2 * how.steps });
    const shown = list.map(shows);
    // One at the least on every frame: the old one on the first, the new one on the last.
    expect(shown.filter(({ old, next }) => !old && !next)).toEqual([]);
    expect([shown[0]!.old, shown[31]!.next]).toEqual([true, true]);
    const [frames, noOld, noNext] = [await between(page, list), await between(page, list, [OTHER, NEW]), await between(page, list, [OLD, OTHER])];
    for (const [i, { old, next }] of shown.entries()) {
      if (!old) expect(same(frames[i]!, noOld[i]!), `frame ${i} shows the old one`).toBe(true);
      if (!next) expect(same(frames[i]!, noNext[i]!), `frame ${i} shows the new one`).toBe(true);
    }
    // On as many frames as this there is only one of them.
    expect(shown.filter(({ old, next }) => old !== next).length).toBeGreaterThanOrEqual({ fade: 0, wipe: 0, blur: 18, zoom: 24, glow: 32, scramble: how.colors ? 12 : 0, blocks: 32 }[kind]);
  });
}

test("wipes with an edge that is one pixel soft, whatever its angle", async ({ page }) => {
  const list = [0, 90, 30, 45, 200, -70].map((angle) => draws("wipe", 1, { values: [angle] })[0]!);
  const halves = await between(page, list, FLATS);
  expect([133, 134, 135, 136].map((x) => at(halves[0]!, x, 200))).toEqual([[0, 0, 255, 255], [0, 0, 255, 255], [255, 0, 0, 255], [255, 0, 0, 255]]);
  for (const [i, half] of halves.entries()) {
    const angle = (list[i]!.values[0]! * Math.PI) / 180;
    const past = (x: number, y: number): number => Math.cos(angle) * (x + 0.5 - W / 2) + Math.sin(angle) * (y + 0.5 - H / 2);
    // The new one behind the edge, the old one before it, and a mix only where the edge is.
    expect(count(half, (r, g, b, _a, x, y) => (past(x, y) < -0.71 && !blue(r, g, b)) || (past(x, y) > 0.71 && !red(r, g, b))), `${list[i]!.values[0]} degrees`).toBe(0);
  }
  // Nothing of the new one is there before it begins, and nothing of the old one when it is over.
  for (const angle of [0, 33]) {
    const [first, last] = await through(page, "wipe", 1e6, { values: [angle], only: [0, 999999] }, FLATS) as [Pixels, Pixels];
    expect([count(first, red), count(last, blue)]).toEqual([W * H, W * H]);
  }
});

test("swallows everything under a glow, and hides it at its height", async ({ page }) => {
  const [early, going, full, after] = await through(page, "glow", 1000, { colors: [hex("#00ff00")], only: [150, 420, 599, 800] }, FLATS) as [Pixels, Pixels, Pixels, Pixels];
  // At first there is only the light that comes up behind the things of a scene. That one is drawn with them: see scenes.spec.ts.
  expect(count(early, red)).toBe(W * H);
  expect(count(full, (r, g, b) => r === 0 && g === 255 && b === 0)).toBe(W * H);
  // It comes from the middle, and leaves in one piece.
  expect(at(going, 135, 240)[1]!).toBeGreaterThan(150);
  expect(at(going, 2, 2)[1]!).toBeLessThan(40);
  expect(Math.abs(at(after, 2, 2)[2]! - at(after, 135, 470)[2]!)).toBeLessThanOrEqual(1);
});

test("scrambles in steps of its own, and comes to rest in the last of them", async ({ page }) => {
  // 36 frames at 60 a second have twelve steps, of three frames each.
  const frames = await through(page, "scramble", 36, { values: [8], colors: BARS, steps: 12 });
  for (let step = 0; step < 12; step++) {
    const [first, second, third] = frames.slice(3 * step) as [Pixels, Pixels, Pixels];
    expect([same(first, second), same(second, third)], `step ${step}`).toEqual(step < 11 ? [true, true] : [false, false]);
    if (step > 0) expect(same(frames[3 * step - 1]!, first), `step ${step}`).toBe(false);
  }
});

/** The way a strip runs: whether that is up or down, and then the frame is on its side, and whether it is to the right or down, and then it is seen in a mirror. */
const runs = ([, way]: number[]): { isDown: boolean; isMirror: boolean } => ({ isDown: way! % 180 === 90, isMirror: way === 0 || way === 90 });

/** What is seen of a strip whose edges are not torn: the same as in the shader, but read off the numbers. Both pictures are rulers along the way it runs; the old one has no blue in it, the new one all. */
function seenAt(draw: TransitionDraw, along: number, y: number): RGBA {
  // One that runs to the right is seen in a mirror, and the two pictures in it are not.
  const { isDown, isMirror } = runs(draw.values), [length, breadth] = isDown ? [H, W] : [W, H], x = isMirror ? length - 1 - along : along;
  const edges = edgesOf(draw.colors.length, draw.seed), { rows, pieces } = stripAt(draw, draw.values[0]!, edges);
  const [u, v] = [(x + 0.5) / length, (y + 0.5) / breadth];
  let { at, gap } = rows.find(({ to }) => v < to)!, [from, to] = [0, 1];
  for (const p of pieces) if (u >= p.x && u < p.x + p.w && v >= p.y && v < p.y + p.h) [at, gap, from, to] = [p.at, 0, Math.max(0, p.x), Math.min(1, p.x + p.w)];
  const places = edgesAt(at, edges), last = places.length;
  const parts = [...Array(last + 1).keys()].filter((i) => Math.min(places[i] ?? 9, to) - Math.max(places[i - 1] ?? -9, from) > SLIVER);
  // The first of them there is, or the last that has begun. 0 is the old picture, and after the bars comes the new one.
  const part = parts.filter((i) => u >= (places[i - 1] ?? -9)).at(-1) ?? parts[0]!;
  if (part > 0 && part < last) return draw.colors[part - 1]!;
  const home = places[last - 1]!, stays = Math.min(1, home + Math.min(gap, 1.25 * home));
  const next = part === last && (u >= stays || stays - home <= SLIVER);
  // Each picture goes with the strip, blurred by what it goes while the shutter is open. What is left of the old one behind the bars stands where it was.
  const middle = x + Math.round(length * (next ? -stays : part === 0 ? 1 - places[0]! : 0));
  const [before, after] = [-1, 1].map((d) => edgesAt(at + (d * OPEN) / draw.steps / 2, edges)[0]!);
  const soft = next || part === 0 ? length * (before! - after!) : 0;
  // The shutter opens until the middle of its time and closes from then on: what comes in there counts the most.
  const reads = Array.from({ length: 24 }, (_, i) => { const time = (i + 0.5) / 24; return { light: 1 - Math.abs(2 * time - 1), at: clamp(middle + (soft < 1 ? 0 : soft * (time - 0.5)), 0, length - 1) }; });
  const read = reads.reduce((sum, one) => sum + one.light * one.at, 0) / reads.reduce((sum, one) => sum + one.light, 0);
  return [(isMirror ? length - 1 - read : read) / (length - 1), 0, next ? 1 : 0, 1];
}

test.describe("draws the strip it is told to: every row, every bar, every piece where it belongs", () => {
  const ruler = (blue: number, isDown: boolean): string => isDown
    ? `for (let y = 0; y < h; y++) { c.fillStyle = "rgb(" + Math.round(y * 255 / (h - 1)) + ",0,${blue})"; c.fillRect(0, y, w, 1); }`
    : `for (let x = 0; x < w; x++) { c.fillStyle = "rgb(" + Math.round(x * 255 / (w - 1)) + ",0,${blue})"; c.fillRect(x, 0, 1, h); }`;
  const cases = [
    { bars: 3, rows: 8, way: 180 }, { bars: 0, rows: 8, way: 180 }, { bars: 8, rows: 13, way: 180 }, { bars: 1, rows: 2, way: 0 }, { bars: 2, rows: 100, way: 180 }, { bars: 3, rows: 8, way: 0 },
    { bars: 3, rows: 8, way: 90 }, { bars: 2, rows: 13, way: 270 },
  ];
  for (const { bars, rows, way } of cases) test(`${bars} bars, ${rows} rows, ${way}deg`, async ({ page }) => {
    const { isDown } = runs([rows, way]);
    const colors = Array.from({ length: bars }, (_, i): RGBA => [0.2, (i + 2) / 12, 0.4, 1]);
    // The eighth of twelve steps is torn: there every edge is ragged.
    const list = [0, 1, 3, 4, 5, 6, 8, 9, 10, 11].map((step, i) => draws("scramble", 12, { values: [rows, way], colors, steps: 12, seed: 5 + i, only: [step] })[0]!);
    const pictures = await between(page, list, [ruler(0, isDown), ruler(255, isDown)]);
    for (const [i, picture] of pictures.entries()) {
      let off = 0;
      for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 2) {
        const seen = at(picture, x, y);
        // An edge may be a pixel off, and so may what is behind it.
        const [along, across] = isDown ? [y, x] : [x, y];
        if (![0, -1, 1].some((d) => seenAt(list[i]!, along + d, across).every((v, c) => Math.abs(v * 255 - seen[c]!) <= 2.5))) off++;
      }
      expect(off, `picture ${i}`).toBeLessThanOrEqual(W / 4);
    }
  });
});

test("runs to the right as it does to the left, in a mirror", async ({ page }) => {
  const [left, right] = [[8, 180], [8, 0]].map((values) => draws("scramble", 12, { values, colors: BARS, steps: 12, seed: 4 })) as [TransitionDraw[], TransitionDraw[]];
  const [there, back] = [await between(page, left, FLATS), await between(page, right, FLATS)];
  for (const [i, p] of there.entries()) {
    const off = count(p, (r, g, b, _a, x, y) => { const [r2 = 0, g2 = 0, b2 = 0] = at(back[i]!, W - 1 - x, y); return Math.max(Math.abs(r - r2), Math.abs(g - g2), Math.abs(b - b2)) > 1; });
    // What lies on an edge to a hair may fall to either side of it.
    expect(off, `picture ${i}`).toBeLessThanOrEqual(H / 4);
  }
  expect(count(there[6]!, blue)).toBeGreaterThan(0);
});

test("tears every edge of a scramble on one picture", async ({ page }) => {
  // Where the old picture ends, down the frame: on the sixth picture in as many places as there are rows and pieces, and on the eighth nearly everywhere.
  const [cut, torn] = await through(page, "scramble", 12, { values: [8], steps: 12, only: [5, 7] }, FLATS) as [Pixels, Pixels];
  const edges = (p: Pixels): number => new Set(Array.from({ length: H }, (_, y) => { let x = 0; while (x < W && red(...(at(p, x, y).slice(0, 3) as [number, number, number]))) x++; return x; })).size;
  expect(edges(cut)).toBeLessThanOrEqual(8 + 6);
  expect(edges(torn)).toBeGreaterThan(40);
});

test("comes to rest at the end of a scramble, and does not just stop", async ({ page }) => {
  // The last row to come home slides there: fast, slower, and at the end as good as not at all. The bars leave with it.
  for (const seed of [1, 2, 3, 4, 5]) {
    const frames = await through(page, "scramble", 32, { values: [8], colors: BARS, steps: 8, seed, only: [27, 28, 29, 30, 31] }, [FLATS[0]!, RULER]);
    // That is the lowest one, or the highest, whichever of them lead.
    const off = frames.map((p) => Math.max(...[0, H - 1].map((y) => 200 - at(p, 200, y)[0]!)));
    const steps = off.slice(1).map((d, i) => off[i]! - d);
    expect(off[0]!, `${off}`).toBeGreaterThan(40);
    expect(off[4]!, `${off}`).toBeLessThanOrEqual(3);
    // The first of these ways is only half as long as the others: a step begins between two frames.
    expect(steps.slice(1), `${off}`).toEqual([...steps.slice(1)].sort((a, b) => b - a));
    expect(Math.min(...steps), `${off}`).toBeGreaterThanOrEqual(0);
    const bars = frames.map((p) => W * H - count(p, (_r, g, b) => b === 0 && g <= 1));
    expect(bars, `${bars}`).toEqual([...bars].sort((a, b) => b - a));
    expect(bars[4]!).toBe(0);
  }
});

test("puts no sliver of a bar among the rows of a scramble", async ({ page }) => {
  const green = hex("#00ff00");
  for (let seed = 1; seed <= 12; seed++) {
    // The torn picture is left out: there all edges are ragged.
    const frames = await through(page, "scramble", 36, { values: [8], colors: [green, green, green, green], steps: 12, seed, only: [0, 3, 6, 9, 12, 15, 18, 24, 27, 30, 33, 34, 35] }, FLATS);
    for (const [i, p] of frames.entries()) {
      let thinnest = W;
      for (let y = 0; y < H; y += 3) for (let x = 0, run = 0; x <= W; x++) {
        if (x < W && at(p, x, y)[1] === 255) run++;
        else { if (run > 0) thinnest = Math.min(thinnest, run); run = 0; }
      }
      expect(thinnest, `seed ${seed}, picture ${i}`).toBeGreaterThanOrEqual(8);
    }
  }
});

for (const [colors, first, middle] of [[[], 0.04, 0.45], [BARS, 0, 0.13]] as const) {
  test(`has as much of the new picture as it has gone, with ${colors.length} bars`, async ({ page }) => {
    const shares: number[] = [];
    for (const step of Array(12).keys()) {
      const list = Array.from({ length: 20 }, (_, i) => draws("scramble", 12, { values: [8], colors: [...colors], steps: 12, only: [step], seed: i + 1 })[0]!);
      shares.push(mean((await between(page, list, FLATS)).map((p) => count(p, blue) / (W * H))));
    }
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
    expect(Math.abs(shares[0]! - first)).toBeLessThan(0.02);
    expect(Math.abs(shares[5]! - middle)).toBeLessThan(0.05);
  });
}

test("hides the change behind its blocks", async ({ page }) => {
  for (const steps of [2, 3, 6, 7, 8, 12]) {
    const frames = await through(page, "blocks", steps, { colors: BARS, steps }, FLATS);
    const old = frames.map((p) => count(p, red)), next = frames.map((p) => count(p, blue));
    // Never both, and at one step neither.
    expect(frames.map((_, i) => Math.min(old[i]!, next[i]!)), `${steps} steps`).toEqual(frames.map(() => 0));
    expect(frames.filter((_, i) => old[i]! + next[i]! === 0).length, `${steps} steps`).toBe(1);
    expect(old).toEqual([...old].sort((a, b) => b - a));
    expect(next).toEqual([...next].sort((a, b) => a - b));
    // As many bars as there are colours, one below the other.
    const full = frames[old.findIndex((n, i) => n + next[i]! === 0)]!;
    expect([0, 1, 2, 3].map((i) => at(full, 135, H / 8 + (i * H) / 4))).toEqual(BARS.map((c) => c.map((v) => Math.round(v * 255))));
  }
});

test("zooms about the middle, and fills the frame at every moment", async ({ page }) => {
  // A dot in the middle stays there, and the frame's edge never shows as a gap.
  const dot = (ground: string): string => `${flat(ground)} c.fillStyle = "#fff"; c.beginPath(); c.arc(w / 2, h / 2, 12, 0, 7); c.fill();`;
  for (const [i, p] of (await through(page, "zoom", 24, { ease: "pro" }, [dot("#ff0000"), dot("#0000ff")])).entries()) {
    let [sx, sy] = [0, 0];
    const n = count(p, (_r, g, _b, _a, x, y) => { if (g <= 128) return false; sx += x + 0.5; sy += y + 0.5; return true; });
    expect(n, `frame ${i}`).toBeGreaterThan(20);
    expect(Math.abs(sx / n - W / 2), `frame ${i}`).toBeLessThan(0.6);
    expect(Math.abs(sy / n - H / 2), `frame ${i}`).toBeLessThan(0.6);
    // Red and blue are the shares of the two grounds, and together they are all there is.
    expect(count(p, (r, g, b, _a, x, y) => (y < 40 || y > H - 40) && (g !== 0 || Math.abs(r + b - 255) > 2)), `frame ${i}`).toBe(0);
  }
});

test("blurs up to the edge of the frame without darkening it", async ({ page }) => {
  const one = [flat("#0e6e5c"), flat("#0e6e5c")] as const;
  for (const p of await through(page, "blur", 8, { values: [120] }, one)) {
    expect(count(p, (r, g, b) => Math.abs(r - 14) > 1 || Math.abs(g - 110) > 1 || Math.abs(b - 92) > 1)).toBe(0);
    // What is even stays even: a step more or less in a few pixels, where half floats end.
    expect(count(p, (r, g, b) => r !== 14 || g !== 110 || b !== 92)).toBeLessThan(0.02 * W * H);
  }
});
