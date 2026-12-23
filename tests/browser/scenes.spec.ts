import { expect, test, type Page } from "@playwright/test";
import type { Quality } from "@videoscript/engine";
import { compile, frameRecipe, type FrameRecipe, type Timeline } from "@videoscript/lang";
import { fonts, openHarness } from "./helpers.js";

/** Two scenes on one frame, from the script to the pixels. What each transition looks like by itself is in transitions.spec.ts. */

const [W, H] = [270, 480];
/** The transitions are 16 frames long: this is the first of them, and the first that is the new scene's alone. */
const [FIRST, AFTER] = [44, 60];

interface Two { transition: string; old?: string[]; next?: string[]; around?: string[]; fps?: number }
/** A red scene of a second and a blue one, with a word each. `around` stands outside of both. */
function two({ transition, old = [], next = [], around = [], fps = 60 }: Two): Timeline {
  const text = [
    `project "two" ${W}x${H} @${fps}`, "palette lime #00ff00, sun #f2c14e, ink #111111, leaf #c6f24e, paper #f4f1e8", ...around,
    "scene one for 60f:", ...["bg #ff0000", 'text "old":', "  size 90px", "  color #ffd0d0", ...old].map((line) => `  ${line}`),
    `scene two for 60f transition ${transition}:`, ...["bg #0000ff", 'text "new":', "  size 90px", "  color #d0d0ff", ...next].map((line) => `  ${line}`), "",
  ].join("\n");
  const { timeline, diagnostics } = compile({ file: "two.vs", text, sources: {}, fonts });
  if (!timeline) throw new Error(diagnostics.map((d) => `${d.code} ${d.line}: ${d.message}`).join("\n"));
  return timeline;
}
type Shot = Uint8Array;
const shot = async (page: Page, recipe: FrameRecipe, quality?: Partial<Quality>): Promise<Shot> => Buffer.from((await page.evaluate(([r, q]) => window.vsRender(r, q), [recipe, quality] as const)).rgba, "base64");
async function shots(page: Page, tl: Timeline, frames: readonly number[], quality?: Partial<Quality>): Promise<Shot[]> {
  const out: Shot[] = [];
  for (const frame of frames) out.push(await shot(page, frameRecipe(tl, frame), quality));
  return out;
}
const SIXTEEN = Array.from({ length: 16 }, (_, i) => FIRST + i);
/** The same frame with only one of its two scenes on it. */
const alone = (recipe: FrameRecipe, which: "old" | "next"): FrameRecipe => ({ ...recipe, picture: which === "old" ? recipe.picture : recipe.next!.picture, next: null, transition: null, finish: recipe.apart === null ? recipe.finish : { ...recipe.apart[which === "old" ? "picture" : "next"], grain: recipe.finish.grain, seed: recipe.finish.seed }, apart: null });

const at = (p: Shot, x: number, y: number): number[] => [...p.subarray((y * W + x) * 4, (y * W + x) * 4 + 3)];
const same = (a: Shot, b: Shot): boolean => Buffer.compare(a, b) === 0;
const apart = (a: Shot, b: Shot): number => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]!), 0) / a.length;
/** How many pixels are what is asked of them. */
function count(p: Shot, is: (color: readonly [number, number, number], x: number, y: number) => boolean): number {
  let n = 0;
  for (let i = 0; i < W * H; i++) if (is([p[4 * i]!, p[4 * i + 1]!, p[4 * i + 2]!], i % W, Math.floor(i / W))) n++;
  return n;
}
/** The farthest that any channel of any pixel is from what it is in another picture, among those that are asked for. */
function most(a: Shot, b: Shot, where: (x: number, y: number) => boolean = () => true): number {
  let far = 0;
  for (let i = 0; i < a.length; i++) if (where((i >> 2) % W, Math.floor((i >> 2) / W))) far = Math.max(far, Math.abs(a[i]! - b[i]!));
  return far;
}
const color = (r: number, g: number, b: number) => (c: readonly [number, number, number]): boolean => c[0] === r && c[1] === g && c[2] === b;
const [red, blue, lime] = [color(255, 0, 0), color(0, 0, 255), color(0, 255, 0)];

test.beforeEach(({ page }) => openHarness(page));

for (const transition of ["fade 16f", "blur 16f", "wipe 16f", "wipe 215deg 16f", "zoom 16f", "glow lime 16f", "scramble 16f", "scramble 0deg 16f bars sun, ink, leaf, paper", "blocks sun, ink, leaf, paper 16f"]) {
  test(`goes from one scene to the next: ${transition}`, async ({ page }) => {
    const tl = two({ transition });
    const [before, after] = await shots(page, tl, [FIRST - 1, AFTER]) as [Shot, Shot];
    const frames = await shots(page, tl, SIXTEEN);
    expect(apart(frames[0]!, before)).toBeLessThan(apart(frames[0]!, after) / 2);
    expect(apart(frames[15]!, after)).toBeLessThan(apart(frames[15]!, before) / 2);
    // Something is there on every one of them, and the same again when it is drawn again: to one step of 255, since the
    // driver puts a faster shader in the place of the first one after a second or so, and where a picture is soft that rounds in its own way.
    for (const [i, frame] of frames.entries()) expect(count(frame, ([r, g, b]) => r + g + b < 90) / (W * H), `frame ${i}`).toBeLessThan(0.55);
    for (const [i, p] of (await shots(page, tl, [...SIXTEEN].reverse())).reverse().entries()) expect(most(p, frames[i]!), `frame ${i}, again`).toBeLessThan(2);
  });
}

test("a wipe has the one scene on one side of its edge and the other on the other, each as it is by itself", async ({ page }) => {
  // Each with a camera, a finish and an effect of its own.
  const tl = two({ transition: "wipe 16f ease linear", old: ["exposure -1", "look 150 240", "vignette 60%"], next: ["zoom 100% -> 160%", "blur 2px", "saturation 30%"] });
  const recipe = frameRecipe(tl, FIRST + 8);
  const [frame, old, next] = [await shot(page, recipe), await shot(page, alone(recipe, "old")), await shot(page, alone(recipe, "next"))];
  const edge = W * (8.5 / 16);
  expect(most(frame, next, (x) => x < edge - 1)).toBe(0);
  expect(most(frame, old, (x) => x > edge + 1)).toBe(0);
  expect(apart(old, next)).toBeGreaterThan(20);

  // And between two plain ones the edge is less than two pixels wide.
  const plain = await shot(page, frameRecipe(two({ transition: "wipe 16f ease linear" }), FIRST + 8));
  const row = Array.from({ length: W }, (_, x) => at(plain, x, 20) as [number, number, number]);
  expect(row.filter((c) => !red(c) && !blue(c)).length).toBeLessThan(2);
  expect([row.findIndex((c) => !blue(c)), row.map(red).lastIndexOf(false)].map((x) => Math.abs(x - edge) < 2)).toEqual([true, true]);
});

test("a glow has covered everything at 0.6 of its time, and blocks at half of it", async ({ page }) => {
  // Ten frames: the sixth is in the middle of 0.5 and 0.6, the seventh begins there.
  const [glow] = await shots(page, two({ transition: "glow lime 25f" }), [60 - 25 + 14, 60 - 25 + 15]) as [Shot];
  expect(count(glow, lime)).toBeGreaterThan(0.98 * W * H);
  const [last, first] = await shots(page, two({ transition: "blocks sun, ink, leaf, paper 16f" }), [FIRST + 7, FIRST + 8]) as [Shot, Shot];
  for (const p of [last, first]) expect(Math.min(count(p, red), count(p, blue))).toBe(0);
  const bars = [[242, 193, 78], [17, 17, 17], [198, 242, 78], [244, 241, 232]];
  expect([last, first].some((p) => bars.every((bar, i) => count(p, (c, _x, y) => y >= (i * H) / 4 && y < ((i + 1) * H) / 4 && color(bar[0]!, bar[1]!, bar[2]!)(c)) === (W * H) / 4))).toBe(true);
});

test("a glow comes up behind what stands in the old scene, and swallows that a little later", async ({ page }) => {
  // It begins on frame 40, and has covered everything on the thirteenth.
  const tl = two({ transition: "glow lime 20f", old: ["rect 60 60:", "  fill #202020", "  pos 135 330"] });
  const frames = await shots(page, tl, [39, 43, 44, 48, 52]);
  const [before, behind, larger, going, covered] = frames as [Shot, Shot, Shot, Shot, Shot];
  const things = (x: number, y: number): boolean => x > 107 && x < 163 && y > 302 && y < 358;
  // The ground beside the square, and the square.
  const [beside, on] = [95, 135].map((x) => frames.map((p) => at(p, x, 330)[1]!)) as [number[], number[]];
  expect(most(behind, before, things)).toBe(0);
  expect(most(larger, before, things)).toBeLessThan(12);
  expect([beside[0]!, beside[1]! > 40, beside[2]! > beside[1]!], `${beside}`).toEqual([0, true, true]);
  expect(on[3]!, `${on}`).toBeGreaterThan(60);
  expect(on[3]!, `${on}`).toBeLessThan(beside[3]!);
  expect(count(going, lime)).toBeLessThan(0.7 * W * H);
  // By then a hundredth of the new scene has come out of it.
  expect(count(covered, ([r, g, b]) => r < 5 && g > 250 && b < 5)).toBe(W * H);
});

test("a scramble holds each of its pictures for three frames of sixty", async ({ page }) => {
  const frames = await shots(page, two({ transition: "scramble 36f" }), Array.from({ length: 36 }, (_, i) => 24 + i));
  for (let step = 0; step < 12; step++) {
    // The last one comes to rest.
    if (step < 11) expect([1, 2].map((d) => same(frames[3 * step]!, frames[3 * step + d]!)), `step ${step}`).toEqual([true, true]);
    if (step > 0) expect(same(frames[3 * step - 1]!, frames[3 * step]!), `step ${step}`).toBe(false);
  }
});

test("what lies over both has the same pixels all the way", async ({ page }) => {
  const around = ['text "always":', "  size 60px", "  pos 135 60", "  color paper", "  zindex 5", "  fixed on", "rect 200 40:", "  fill sun", "  pos 135 60", "  zindex 4", "  fixed on"];
  for (const transition of ["fade 16f", "zoom 16f", "glow lime 16f", "scramble 16f bars sun, ink", "blocks sun, ink, leaf, paper 16f"]) {
    const tl = two({ transition, around, old: ["zoom 130%"] });
    const frames = await shots(page, tl, [FIRST - 1, ...SIXTEEN, AFTER]);
    const inside = (x: number, y: number): boolean => x > 36 && x < 234 && y > 41 && y < 79;
    expect(frames.map((p) => most(p, frames[0]!, inside)), transition).toEqual(frames.map(() => 0));
  }
});

test("what lies over both changes with the finish, step by step, when the two have not the same", async ({ page }) => {
  const around = ["rect 200 40:", "  fill #808080", "  pos 135 60", "  zindex 4", "  fixed on", "rect 60 60:", "  fill alpha(#808080, 50%)", "  pos 135 240", "  zindex 4", "  fixed on"];
  const tl = two({ transition: "fade 16f ease linear", around, old: ["exposure -1"], next: ["exposure 0", "rgbsplit 3px"] });
  const frames = await shots(page, tl, [FIRST - 1, ...SIXTEEN, AFTER]);
  const greys = frames.map((p) => at(p, 135, 60)[1]!);
  expect([greys[0], greys.at(-1)]).toEqual([64, 128]);
  for (let i = 1; i < greys.length; i++) expect(greys[i]! - greys[i - 1]!, `${greys}`).toBeGreaterThan(0);
  for (let i = 1; i < greys.length; i++) expect(greys[i]! - greys[i - 1]!, `${greys}`).toBeLessThan(9);
  // Half of what is behind shows through the thinner one: here it goes from red to blue.
  const middle = frames.map((p) => at(p, 135, 268));
  expect(middle[8]![0]!).toBeGreaterThan(80);
  expect(middle[8]![2]!).toBeGreaterThan(80);
});

test("grain lies on the frame, not on the two pictures", async ({ page }) => {
  const recipe = frameRecipe(two({ transition: "zoom 16f", around: ["grain 20%"], old: ["bg #808080"], next: ["bg #909090"] }), FIRST + 8);
  const [frame, clean] = [await shot(page, recipe), await shot(page, recipe, { grain: false })];
  // As rough in the middle of a rush as on any other frame: the noise of two neighbours has nothing to do with one another.
  const noise = Array.from({ length: W * 40 }, (_, i) => frame[4 * i]! - clean[4 * i]!);
  const spread = Math.sqrt(noise.reduce((sum, v) => sum + v * v, 0) / noise.length);
  expect(Math.abs(spread - (0.2 * 255) / Math.sqrt(12))).toBeLessThan(1);
});

test("what one scene has drawn is not drawn again because another one is there", async ({ page }) => {
  const card = (word: string): string[] => ["panel 160 100:", "  tilt 20deg 0deg", "  shadow black 12px 0px 6px", `  text "${word}":`, "    size 40px"];
  const drawnBy = async (tl: Timeline): Promise<number[]> => {
    const counts: number[] = [];
    for (const frame of [FIRST - 2, FIRST - 1, ...SIXTEEN, AFTER, AFTER + 1]) {
      await shot(page, frameRecipe(tl, frame));
      const { pictures, treated } = await page.evaluate(() => window.vsRasterStats());
      counts.push(pictures + treated);
    }
    return counts.map((n) => n - counts[0]!);
  };
  // The card and its shadow when the second scene comes, and nothing after that. When both have the same one it is there already.
  expect(await drawnBy(two({ transition: "wipe 16f", old: card("one"), next: card("two") }))).toEqual([0, 0, ...Array<number>(18).fill(2)]);
  expect(await drawnBy(two({ transition: "wipe 16f", old: card("both"), next: card("both") }))).toEqual(Array<number>(20).fill(0));
  // A scene that nothing is seen of yet is not drawn at all: a glow has to have covered the old one first.
  expect(await drawnBy(two({ transition: "glow lime 16f", old: card("one"), next: card("two") }))).toEqual([...Array<number>(12).fill(0), ...Array<number>(8).fill(2)]);
});

/** The two scenes of a seam: things that move all through it, blurred by their motion, a finish of its own each, and a camera of the piece that goes on. */
const RESTLESS = {
  around: ["zoom 100% -> 108% ease linear over 60f at 20f"],
  old: ["exposure -0.6", "vignette 60%", "grain 8%", "rect 60 60:", "  fill lime", "  pos 20% 20% -> 80% 20% ease linear", "  echo 3 every 2f"],
  next: ["saturation 60%", "vignette 10%", "grain 2%", "palette sun #ffffff over 30f", "rect 60 60:", "  fill sun", "  pos 20% 80% -> 80% 80% ease linear", "  rotate 0deg -> 180deg ease linear", "  echo 3 every 2f"],
};

for (const transition of ["fade 16f", "fade 16f ease linear", "blur 16f", "wipe 16f", "wipe 16f ease linear", "zoom 16f", "glow lime 16f"]) {
  test(`nothing jumps where a transition begins and ends: ${transition}`, async ({ page }) => {
    const tl = two({ transition, ...RESTLESS });
    const frames = await shots(page, tl, Array.from({ length: 22 }, (_, i) => FIRST - 3 + i), { grain: false });
    const steps = frames.slice(1).map((p, i) => apart(p, frames[i]!));
    // The step onto the first frame of the transition is the third, and the one off its last is the nineteenth.
    const [onto, off] = [steps[2]!, steps[18]!], inside = Math.max(...steps.slice(3, 18));
    const said = steps.map((s) => s.toFixed(2)).join(" ");
    expect(onto, said).toBeLessThan(inside);
    expect(off, said).toBeLessThan(inside);
    // Off the last frame there is no more left to go than there was a frame before, but for what moves by itself.
    expect(off, said).toBeLessThanOrEqual(steps[17]! + 0.5);
  });
}

test("what moves in the two scenes moves on under the transition, at its own pace and with its own blur", async ({ page }) => {
  // The wipe comes from below: the old square is above its edge all through the first frames, and the new one below it all through the last.
  const tl = two({ transition: "wipe -90deg 16f ease linear", ...RESTLESS, next: [...RESTLESS.next.slice(0, -2), "  echo 3 every 2f"].map((line) => line.replace("fill sun", "fill lime")) });
  const lies = (p: Shot, y0: number, y1: number): { from: number; to: number } => {
    const xs: number[] = [];
    for (let x = 0; x < W; x++) for (let y = y0; y < y1; y++) { const [r, g, b] = at(p, x, y) as [number, number, number]; if (g > 100 && r < 100 && b < 100) { xs.push(x); break; } }
    return { from: xs[0]!, to: xs.at(-1)! };
  };
  for (const [first, y0, y1] of [[FIRST - 3, 60, 130], [AFTER - 4, 350, 430]] as const) {
    const places = (await shots(page, tl, Array.from({ length: 7 }, (_, i) => first + i), { grain: false })).map((p) => lies(p, y0, y1));
    const said = JSON.stringify(places);
    const steps = places.slice(1).map((l, i) => l.to - places[i]!.to), wide = places.map((l) => l.to - l.from);
    // 162 px of its way in a second, on a camera that comes nearer.
    expect(Math.min(...steps), said).toBeGreaterThanOrEqual(2);
    expect(Math.max(...steps), said).toBeLessThanOrEqual(4);
    expect(Math.max(...wide) - Math.min(...wide), said).toBeLessThanOrEqual(2);
  }
});
