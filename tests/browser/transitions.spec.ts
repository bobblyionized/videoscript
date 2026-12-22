import { expect, test, type Page } from "@playwright/test";
import { EASINGS, evalEase, type RGBA, type TransitionKind } from "@videoscript/lang";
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
    return { kind, progress, eased: eased(progress), pace: (eased(progress + d) - eased(progress - d)) * fps, steps, values, colors, seed };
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
    expect(shown.filter(({ old, next }) => old !== next).length).toBeGreaterThanOrEqual({ fade: 0, wipe: 0, blur: 18, zoom: 24, glow: 32, scramble: 16, blocks: 32 }[kind]);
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

test("scrambles in steps of its own, by as many rows as it is told", async ({ page }) => {
  // 32 frames at 60 a second have eight steps, of four frames each.
  const frames = await through(page, "scramble", 32, { values: [8], colors: BARS, steps: 8 });
  for (let step = 0; step < 8; step++) {
    // One of them is torn up half way, and the last one comes to rest.
    if (step < 7) expect([1, 2, 3].map((d) => same(frames[4 * step]!, frames[4 * step + d]!)), `step ${step}`).toEqual(step === 5 ? [true, false, false] : [true, true, true]);
    if (step > 0) expect(same(frames[4 * step - 1]!, frames[4 * step]!)).toBe(false);
  }
  for (const rows of [3, 8, 13]) {
    const list = Array.from({ length: 12 }, (_, i) => draws("scramble", 32, { values: [rows], steps: 8, only: [16], seed: i + 1 })[0]!);
    const runs = (await between(page, list, [RULER, RULER])).map((p) => {
      let n = 1;
      for (let y = 1; y < H; y++) if (at(p, 100, y).join() !== at(p, 100, y - 1).join()) n++;
      return n;
    });
    // Two neighbours never go the same way as far, so every row shows.
    expect(runs, `${rows} rows`).toEqual(runs.map(() => rows));
  }
  // The new picture is all there from the seventh step on, and the last row to come home is the lowest.
  for (const p of await through(page, "scramble", 32, { values: [8], steps: 8, only: [24, 28] }, [FLATS[0]!, RULER])) {
    expect(at(p, 100, 0)).toEqual([100, 0, 0, 255]);
    expect(at(p, 100, H - 1)).not.toEqual([100, 0, 0, 255]);
  }
});

test("comes to rest at the end of a scramble, and does not just stop", async ({ page }) => {
  // The last row to come home slides there: fast, slower, and at the end as good as not at all. The bars leave with it.
  for (const seed of [1, 2, 3, 4, 5]) {
    const frames = await through(page, "scramble", 32, { values: [8], colors: BARS, steps: 8, seed, only: [27, 28, 29, 30, 31] }, [FLATS[0]!, RULER]);
    const off = frames.map((p) => { const d = Math.abs(at(p, 200, H - 1)[0]! - 200); return Math.min(d, W - d); });
    const steps = off.slice(1).map((d, i) => off[i]! - d);
    expect(off[1]!, `${off}`).toBeGreaterThan(4);
    expect(off[4]!, `${off}`).toBeLessThanOrEqual(1);
    expect(steps.slice(1), `${off}`).toEqual([...steps.slice(1)].sort((a, b) => b - a));
    expect(Math.min(...steps.slice(1)), `${off}`).toBeGreaterThanOrEqual(0);
    const bars = frames.map((p) => W * H - count(p, (_r, g, b) => b === 0 && g <= 1));
    expect(bars, `${bars}`).toEqual([...bars].sort((a, b) => b - a));
    expect(bars[4]!).toBeLessThan(H);
  }
});

test("puts no sliver of a bar among the rows of a scramble", async ({ page }) => {
  const green = "#00ff00";
  for (let seed = 1; seed <= 12; seed++) {
    // The torn frames are left out: there all edges are ragged.
    const frames = await through(page, "scramble", 32, { values: [8], colors: [hex(green), hex(green), hex(green), hex(green)], steps: 8, seed, only: [0, 4, 8, 12, 16, 20, 24, 28, 29, 30, 31] }, FLATS);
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

test("has as much of the new picture as it has gone", async ({ page }) => {
  const shares: number[] = [];
  for (const frame of [0, 4, 8, 12, 16, 20, 24]) {
    const list = Array.from({ length: 20 }, (_, i) => draws("scramble", 32, { values: [8], steps: 8, only: [frame], seed: i + 1 })[0]!);
    shares.push(mean((await between(page, list, FLATS)).map((p) => count(p, blue) / (W * H))));
  }
  expect(shares.slice(0, 2)).toEqual([0, 0]);
  expect(shares.at(-1)).toBe(1);
  expect(shares).toEqual([...shares].sort((a, b) => a - b));
  expect(Math.abs(shares[4]! - 0.69)).toBeLessThan(0.08);
});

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
