import { expect, test, type Page } from "@playwright/test";
import type { Timeline } from "@videoscript/lang";
import { apart, bounds, boundsIn, count, differing, lightOf, openHarness, piece, px, rasterStats, renderPicture, type Picture } from "./helpers.js";
import { MOVES, MOVE_NAMES } from "../../packages/lang/src/compile/moves.js";

// What comes and goes: the ready-made moves, and texts that are typed, looked for and counted.
// The language's own tests say what each writes on the timeline. Here it is about what can be seen:
// that nothing of it is left when it is over, and that its edges are where they belong.
// Every test draws a 1080x1920 frame, compiled with the real fonts, on black.

test.beforeEach(async ({ page }) => openHarness(page));

const frameOf = (page: Page, tl: Timeline, frame: number): Promise<Picture> => renderPicture(page, tl, frame);
/** A move as it is written, in red where it has a colour. */
const said = (way: "in" | "out", name: (typeof MOVE_NAMES)[number], rest: string): string => `${way} ${name}${MOVES[name].takes === "color" ? " red" : ""} ${rest}`;

const WORD = ['text "Take five":  #t', "  size 160px", "  pos 540.3px 900.7px"];
const CARD = ["rect 500 300 radius 40:  #t", "  fill linear(#4aa3ff, white, 30deg)", "  pos 540.3px 900.7px", "  tilt 18deg -24deg"];

for (const [what, lines, still] of [["a word", WORD, []], ["a card", CARD, []], ["letters", WORD, ["  each letter:", "    rotate 0deg"]]] as const) {
  test(`${what}: there is nothing before a move, and nothing of the move after it`, async ({ page }) => {
    test.setTimeout(120_000);
    const rest = await frameOf(page, piece(...lines, ...still), 45);
    expect(lightOf(rest)).toBeGreaterThan(1000);
    for (const name of MOVE_NAMES) {
      const by = still.length > 0 ? " by letter stagger 1f" : name === "scatter" && what === "a word" ? " by line" : "";
      const tl = piece(...lines, `  ${said("in", name, `8f${by} at 20f`)}`, `  ${said("out", name, `8f${by} at 60f`)}`);
      // The shutter is open a quarter of a frame to each side, and a cursor and an outline stand for up to six frames more.
      for (const frame of [0, 19, 80]) expect(lightOf(await frameOf(page, tl, frame)), `${name}, frame ${frame}`).toBe(0);
      const there = await frameOf(page, tl, 45);
      expect(differing(there.bytes, rest.bytes), name).toBe(0);
    }
  });
}

/** Red and nothing else. A pixel at the edge of a block has a part of what is beside it. */
const red = (r: number, g: number, b: number): boolean => r > 200 && g < 8 && b < 8;
const white = (r: number, g: number, b: number): boolean => r > 200 && g > 200 && b > 200;
/** Any light that is not red. */
const letters = (_r: number, g: number): boolean => g > 8;

test("a word is never seen beside the block that covers it", async ({ page }) => {
  // Ink on all sides of the letters' box: a ring, a tail, and Anton, which is higher than its line.
  const tl = piece('text "jÅgf":  #t', '  font "Anton"', "  size 200px", "  in cover red 12f at 10f", "  out cover red 12f at 50f");
  const whole = bounds((await frameOf(page, tl, 40)).bytes, 1080, letters)!;
  let widest = 0;
  for (let f = 10; f < 62; f++) {
    if (f > 24 && f < 49) continue;
    const { bytes } = await frameOf(page, tl, f);
    const [block, seen] = [bounds(bytes, 1080, red), bounds(bytes, 1080, letters)];
    // While it comes nothing of the word is seen, and while it leaves nothing on its far side.
    if (f < 16 || f >= 56) expect(seen, `frame ${f}`).toBeNull();
    if (block === null) continue;
    widest = Math.max(widest, block.x1 - block.x0);
    if (seen !== null) expect(seen.x1, `frame ${f}`).toBeLessThanOrEqual(block.x0 + 1);
    // Whatever its width, it is as high as at any other time, and higher than the ink.
    expect(block.y0, `frame ${f}`).toBeLessThanOrEqual(whole.y0);
    expect(block.y1, `frame ${f}`).toBeGreaterThanOrEqual(whole.y1);
  }
  expect(widest).toBeGreaterThan(whole.x1 - whole.x0);
});

test("the block that uncovers a word ends as a cursor beside it, and is gone", async ({ page }) => {
  const tl = piece('text "Halo":  #t', "  size 200px", "  in uncover red 10f");
  const whole = bounds((await frameOf(page, tl, 45)).bytes, 1080, letters)!;
  // It is there at once, and all of the word is under it.
  const first = (await frameOf(page, tl, 0)).bytes;
  expect(count(first, white)).toBe(0);
  const block = bounds(first, 1080, red)!;
  expect(block.x0).toBeLessThan(whole.x0);
  expect(block.x1).toBeGreaterThan(whole.x1);
  // The cursor: 0.08 of the size wide, for 0.2 seconds, at the right end of where the block was.
  for (const f of [11, 15]) {
    const { bytes } = await frameOf(page, tl, f);
    const cursor = bounds(bytes, 1080, red)!;
    expect(cursor.x1).toBe(block.x1);
    // Behind the last letter, and not on it.
    expect(cursor.x0 - whole.x1).toBeGreaterThan(4);
    expect(Math.abs(cursor.x1 + 1 - cursor.x0 - 16)).toBeLessThanOrEqual(1);
    expect(count(bytes, white)).toBeGreaterThan(5000);
  }
  expect(count((await frameOf(page, tl, 17)).bytes, red)).toBe(0);
});

test("a card is not seen round the block that covers it", async ({ page }) => {
  for (const lines of [["  radius 40px"], ["  radius 40px", "  tilt 20deg -30deg"], ["  radius 40px", "  scale 40%", "  rotate 10deg"], []]) {
    const tl = piece("rect 500.6px 300.6px:  #t", "  pos 540.3px 900.7px", "  fill white", ...lines, "  motionblur off", "  in cover red 12f");
    const { bytes } = await frameOf(page, tl, 6);
    expect(count(bytes, red), lines.join()).toBeGreaterThan(10_000);
    // The two edges are a pixel apart, and a white one has no part in the outermost pixels.
    expect(count(bytes, letters), lines.join()).toBe(0);
  }
});

test("an edge shows what is behind it as it is, and nothing before it", async ({ page }) => {
  const lines = ["rect 400 400:  #t", "  fill white"];
  for (const [angle, along] of [[0, (x: number, _y: number) => x], [90, (_x: number, y: number) => y], [180, (x: number, _y: number) => -x], [45, (x: number, y: number) => (x + y) * Math.SQRT1_2]] as const) {
    const { bytes } = await frameOf(page, piece(...lines, "  motionblur off", `  in wipe ${angle}deg 10f ease linear`), 4);
    // Four tenths of the way across the box, as far as that goes in the direction of the edge.
    const reach = angle === 45 ? 400 * Math.SQRT1_2 : 200;
    const at = -reach + 0.4 * 2 * reach;
    const wrong: string[] = [];
    for (let y = -195; y <= 195; y += 13) {
      for (let x = -195; x <= 195; x += 13) {
        const past = along(x + 0.5, y + 0.5) - at;
        if (Math.abs(past) < 1) continue;
        const [r] = px(bytes, 1080, 540 + x, 960 + y);
        if (r !== (past < 0 ? 255 : 0)) wrong.push(`${angle}deg ${x},${y}: ${r}`);
      }
    }
    expect(wrong).toEqual([]);
  }
});

test("an edge lies on a tilted card as the card's own does", async ({ page }) => {
  // Two halves of one card, one behind an edge that stands in the middle and one cut to its left half by hand.
  const card = (...more: string[]): Timeline => piece("panel 800px 800px:", "  tilt 30deg -40deg", "  rotate 20deg", ...more.map((line) => `  ${line}`));
  const half = await frameOf(page, card("rect 400 400:", "  motionblur off", "  in wipe 10f ease linear"), 5);
  const cut = await frameOf(page, card("rect 200 400:", "  motionblur off", "  pos -100px 0px"), 5);
  expect(apart(half, cut).most).toBeLessThanOrEqual(48);
  expect(Math.abs(apart(half, cut).ink - 1)).toBeLessThan(0.002);
});

test("a block has one texture for as long as it is there", async ({ page }) => {
  const tl = piece('text "Halo":  #t', "  size 200px", "  in cover red 20f");
  await frameOf(page, tl, 1);
  const before = (await rasterStats(page)).textures;
  for (let f = 2; f < 10; f++) await frameOf(page, tl, f);
  expect((await rasterStats(page)).textures).toBe(before);
});

test("letters draw their outlines, all at once, and are filled when they have", async ({ page }) => {
  const tl = piece('text "HOB":  #t', "  size 300px", "  in draw 20f ease linear");
  const light = [];
  for (const f of [0, 5, 10, 25, 40]) light.push(lightOf(await frameOf(page, tl, f)));
  const [none, quarter, half, , whole] = light as [number, number, number, number, number];
  expect(none).toBe(0);
  expect(half / quarter).toBeGreaterThan(1.8);
  expect(half / quarter).toBeLessThan(2.2);
  // Thin lines: hardly anything beside the letters as they are when they are filled.
  expect(half / whole).toBeLessThan(0.1);
  // Every letter has a part of its line at a quarter of the time, and so has the hole in the O.
  const { bytes } = await frameOf(page, tl, 5);
  const box = bounds((await frameOf(page, tl, 40)).bytes, 1080, letters)!;
  const third = (box.x1 - box.x0) / 3;
  for (const i of [0, 1, 2]) expect(boundsIn(bytes, 1080, { x0: Math.round(box.x0 + i * third), y0: box.y0, x1: Math.round(box.x0 + (i + 1) * third), y1: box.y1 }, letters), `letter ${i + 1}`).not.toBeNull();
  // Half of a stroked outline that is trimmed is nothing but lines either: no letter is filled across the gap.
  const trimmed = await frameOf(page, piece('text "HOB":  #t', "  size 300px", "  stroke white 3px", "  trim 0% 50%"), 0);
  expect(lightOf(trimmed) / whole).toBeLessThan(0.1);
});

test("nothing around a text moves while it is typed, looked for or counted", async ({ page }) => {
  // A panel around each, as wide as its text: the frame's left column of the panel is where the widest words put it.
  for (const [words, line] of [["Take *five*", "type 2f"], ["Take *five*", "decode 20f"], ["{,} cups", "count 0 -> 12500 over 40f"]] as const) {
    const tl = piece(`text "${words}":  #t`, "  size 100px", "  align left", "  em:", "    color red", `  ${line}`);
    const last = await frameOf(page, tl, 80);
    const box = bounds(last.bytes, 1080, (r) => r > 128)!;
    for (const f of [2, 9, 17, 33]) {
      const seen = bounds((await frameOf(page, tl, f)).bytes, 1080, (r) => r > 128)!;
      // Never higher or lower than capitals and tails reach, and never past the left end; a counted number is left of its last place and no wider.
      expect(seen.x1, `${line}, frame ${f}`).toBeLessThanOrEqual(box.x1 + 24);
      expect(seen.x0, `${line}, frame ${f}`).toBeGreaterThanOrEqual(box.x0 - 24);
      expect(seen.y0, `${line}, frame ${f}`).toBeGreaterThanOrEqual(box.y0 - 6);
    }
  }
});

test("the letters that have been typed are where they stay, and the cursor is behind them", async ({ page }) => {
  const tl = piece('text "Take five":  #t', "  size 160px", "  type 3f cursor bar");
  const last = await frameOf(page, tl, 80);
  const { bytes } = await frameOf(page, tl, 7);
  // Three letters, "Tak", and the bar 0.07 of the size wide.
  const seen = bounds(bytes, 1080, white)!;
  const bar = boundsIn(bytes, 1080, { x0: seen.x1 - 10, y0: 700, x1: seen.x1, y1: 1200 }, white)!;
  expect(bar.y1 - bar.y0).toBeGreaterThan(110);
  // To the left of the bar the two frames are the same to the last bit.
  let wrong = 0;
  for (let y = 700; y < 1200; y++) for (let x = 0; x < seen.x1 - 14; x++) if (px(bytes, 1080, x, y)[0] !== px(last.bytes, 1080, x, y)[0]) wrong++;
  expect(wrong).toBe(0);
});
