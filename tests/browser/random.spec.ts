// What must hold for every picture, asked of pictures put together by chance.
//
// A run draws the same ones every time. To look at others, or at more of them:
//   RANDOM_FROM=5000 RANDOM_TIMES=10 npx playwright test tests/browser/random.spec.ts
// What fails is named by its seed, with the script.
import { expect, test, type Page } from "@playwright/test";
import { compile, frameRecipe, type FrameRecipe } from "@videoscript/lang";
import { boxFonts } from "../../packages/lang/src/fonts/boxes.js";
import { openHarness } from "./helpers.js";
import { DRAWING, dice, randomCut, randomGroup, randomMask, randomPiece, randomPlane } from "./random-pieces.js";

const FROM = Number(process.env.RANDOM_FROM ?? 1);
const TIMES = Number(process.env.RANDOM_TIMES ?? 1);
const seeds = (count: number): number[] => Array.from({ length: Math.round(count * TIMES) }, (_, i) => FROM + i);
const fonts = boxFonts();

/** Pieces of the first 800 of each kind that are known to be off by more than the others may, each looked into. A run of the usual length does not come to them. */
const KNOWN = {
  // A block goes over an ellipse and both cross the same edge while they move: blurred one by one they let through less of what is behind than when they are blurred as one.
  group: [104],
  // Blown up nine times and seen almost from the side: the one sheet for all of it has too few texels for the end that is near.
  plane: [199],
  // A letter seen almost from the side: the part of it under the mask is read a few times fewer than all of it, which shows on 19 pixels of its edges.
  mask: [595],
};

/** The recipes of some frames of a script; `null` when it does not compile. */
function recipesOf(text: string, frames: readonly number[]): FrameRecipe[] | null {
  const { timeline } = compile({ file: "random.vs", text, sources: {}, fonts, drawings: { "drawing.svg": DRAWING } });
  return timeline && frames.map((f) => frameRecipe(timeline, f));
}
/** The same frame with the same chance in all that has some in it. Every thing has its own by its name, and so have the two halves of one. */
const byOneChance = (recipe: FrameRecipe): FrameRecipe => JSON.parse(JSON.stringify(recipe, (key, value: unknown) => (key === "seed" ? 7 : value))) as FrameRecipe;
const drawn = async (page: Page, recipe: FrameRecipe): Promise<Uint8Array> =>
  Buffer.from((await page.evaluate(([r]) => window.vsRender(r, { grain: false }), [recipe] as const)).rgba, "base64");

/** How far two frames of 240 by 136 are apart, in levels. An edge may lie between other texels in one of them, so what counts is what 5 by 5 pixels are on average. */
function apart(a: Uint8Array, b: Uint8Array): { most: number; mean: number } {
  let [sum, most] = [0, 0];
  for (let y = 2; y < 134; y++) {
    for (let x = 2; x < 238; x++) {
      for (let c = 0; c < 3; c++) {
        let off = 0;
        for (let i = 0; i < 25; i++) {
          const at = ((y + Math.floor(i / 5) - 2) * 240 + x + (i % 5) - 2) * 4 + c;
          off += a[at]! - b[at]!;
        }
        sum += Math.abs(off) / 25;
        most = Math.max(most, Math.abs(off) / 25);
      }
    }
  }
  return { most, mean: sum / (132 * 236 * 3) };
}

test.beforeEach(async ({ page }) => {
  // Some of them are blown up a hundred times, with trails, and take ten seconds each.
  test.setTimeout(120_000 * Math.max(1, TIMES));
  await openHarness(page);
});

test("a frame is the same whatever was drawn before it", async ({ page }) => {
  const { wrong, pieces } = await afterOthers(page, seeds(24).map((seed) => {
    const { int, some } = dice(seed * 7 + 3);
    const [width, height] = some(0.8) ? [240, 136] : [int(100, 500) * 2, int(100, 400) * 2];
    const text = randomPiece(seed, width!, height!);
    return { seed, text, start: int(0, 22) };
  }));
  expect(wrong).toEqual([]);
  expect(pieces).toBeGreaterThan(18 * TIMES);
});

test("so is one that two scenes share, and the last one before it and the first one after it", async ({ page }) => {
  const { wrong, pieces } = await afterOthers(page, seeds(24).map((seed) => {
    const { int, some } = dice(seed * 11 + 5);
    const { text, length } = randomCut(seed, ...(some(0.8) ? [240, 136] : [int(100, 500) * 2, int(100, 400) * 2]) as [number, number]);
    return { seed, text, start: some(0.5) ? 29 - length : 26 };
  }));
  expect(wrong).toEqual([]);
  expect(pieces).toBeGreaterThan(16 * TIMES);
});

/** Draws six frames of each piece in a row, and says which of them come out differently by themselves. */
async function afterOthers(page: Page, list: { seed: number; text: string; start: number }[]): Promise<{ wrong: string[]; pieces: number }> {
  const wrong: string[] = [];
  let pieces = 0;
  for (const { seed, text, start } of list) {
    const recipes = recipesOf(text, [0, 1, 2, 3, 4, 5].map((i) => start + i));
    if (!recipes) continue;
    pieces++;
    // Six frames in a row, each of them again after an empty one, and the last by a renderer that has never drawn anything.
    const said = await page.evaluate(async (all) => {
      const empty = { ...all[0]!, picture: { ...all[0]!.picture, layers: [] }, next: null, transition: null, over: null, apart: null };
      const row: string[] = [];
      for (const recipe of all) row.push((await window.vsRender(recipe)).rgba);
      const other: string[] = [];
      for (const [i, recipe] of all.entries()) {
        window.vsDraw(empty);
        if ((await window.vsRender(recipe)).rgba !== row[i]) other.push(`frame ${i} is another one by itself`);
      }
      const fresh = await window.vsRenderOffscreen(all.at(-1)!);
      const last = atob(row.at(-1)!);
      if (fresh.bytes.some((value, i) => value !== last.charCodeAt(i))) other.push("a new renderer draws the last frame differently");
      return other;
    }, recipes);
    if (said.length > 0) wrong.push(`${seed}, from frame ${start}: ${said.join("; ")}\n${text}`);
  }
  return { wrong, pieces };
}

test("a frame is the same when what it is drawn on has been read by its coarser levels before", async ({ page }) => {
  // What was left of piece 36 when all was taken out that made no difference. It took a second round to show.
  const recipes = recipesOf(`project "random" 240x136 @30
scene a for 30f:
  group:
    tilt 32deg -66deg
    flat on
    panel 182 62:
      scale 46% -> 134%
      text "slow down":
        size 43px
        color #f2c230
        glow 29px 67% -> 23px 105%
  panel 164 79:
    fill #2d7be8
    stroke #000000 6px
    in flip 9f
    group:
      rotate 103deg -> -108deg
      text "Ab":
        color #e8432d
`, [4, 5, 6])!;
  const rounds = await page.evaluate(async (all) => {
    const last: string[] = [];
    for (let i = 0; i < 4; i++) for (const recipe of all) last[i] = (await window.vsRender(recipe)).rgba;
    return last.map((rgba) => rgba === last[0]);
  }, recipes);
  expect(rounds).toEqual([true, true, true, true]);
});

test("a group looks the same when it is drawn as a picture first", async ({ page }) => {
  const wrong: string[] = [];
  for (const seed of seeds(80)) {
    const { plain, picture } = randomGroup(seed);
    const [a, b] = [await drawn(page, recipesOf(plain, [6])![0]!), await drawn(page, recipesOf(picture, [6])![0]!)];
    const { most, mean } = apart(a, b);
    if ((most > 20 || mean > 0.8) && !KNOWN.group.includes(seed)) wrong.push(`${seed}: ${most.toFixed(1)} at most, ${mean.toFixed(2)} on average\n${picture}`);
  }
  expect(wrong).toEqual([]);
});

test("things in one plane look the same when their group is pressed flat", async ({ page }) => {
  const wrong: string[] = [];
  for (const seed of seeds(80)) {
    const { plain, flat } = randomPlane(seed);
    const [a, b] = [await drawn(page, recipesOf(plain, [2])![0]!), await drawn(page, recipesOf(flat, [2])![0]!)];
    const { most, mean } = apart(a, b);
    // An edge that lay on the pixels lies between them on the sheet.
    if ((most > 24 || mean > 0.8) && !KNOWN.plane.includes(seed)) wrong.push(`${seed}: ${most.toFixed(1)} at most, ${mean.toFixed(2)} on average\n${flat}`);
  }
  expect(wrong).toEqual([]);
});

test("what a mask shows of a thing and what it hides are together the thing", async ({ page }) => {
  const wrong: string[] = [];
  for (const seed of seeds(80)) {
    const { whole, halves } = randomMask(seed);
    const [a, b] = [await drawn(page, byOneChance(recipesOf(whole, [6])![0]!)), await drawn(page, byOneChance(recipesOf(halves, [6])![0]!))];
    // Three roundings, and at an edge that is seen from the side fewer reads for the part than for the whole.
    const most = a.reduce((far, value, i) => Math.max(far, Math.abs(value - b[i]!)), 0);
    if (most > 8 && !KNOWN.mask.includes(seed)) wrong.push(`${seed}: ${most} at most\n${halves}`);
  }
  expect(wrong).toEqual([]);
});
