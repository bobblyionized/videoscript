import { expect, test, type Page } from "@playwright/test";
import { compileOk } from "../../packages/lang/src/testing.js";
import { differing, fonts, openHarness, render } from "./helpers.js";

/** Echoes on the frame. What copies there are, and when, is tested where they are made: packages/lang/src/timeline/echo.test.ts. */

test.beforeEach(({ page }) => openHarness(page));

const SIZE = 200;
const piece = (...lines: string[]): string => [`project "t" ${SIZE}x${SIZE} @30`, "bg #101418", "scene s for 1s:", ...lines.map((line) => `  ${line}`), ""].join("\n");
const drawn = async (page: Page, script: string, frame: number, quality?: Parameters<typeof render>[3]): Promise<Uint8Array> => new Uint8Array(await render(page, compileOk(script, { fonts }), frame, quality));
const greyAt = (bytes: Uint8Array, x: number, y: number): number => bytes[(y * SIZE + x) * 4]!;

test("each copy is evenly fainter than the one before it", async ({ page }) => {
  const script = piece("rect 20 20:", "  pos 20px 100px -> 180px 100px ease linear over 16f", "  motionblur off", "  echo 3 every 3f fade 60%").replace("#101418", "black");
  const at = await drawn(page, script, 12);
  expect([50, 80, 110, 140].map((x) => greyAt(at, x, 100))).toEqual([102, 153, 204, 255]);
  // The oldest one is not there yet, and what is between them is empty.
  const early = await drawn(page, script, 8);
  expect([10, 40, 70, 100].map((x) => greyAt(early, x, 100))).toEqual([0, 153, 204, 255]);
  for (const x of [35, 65, 95, 125, 155]) expect(greyAt(at, x, 100)).toBe(0);
});

/** What an echo of two is, written out: the thing three times, each starting a few frames after the one before it, and the older ones under it, wherever they stand in space. All three are one group, as the copies are parts of one thing: those that go the same way are blurred as one. */
const THINGS: Record<string, { head: string; own: string[]; around?: [string[], string]; camera?: string[] }> = {
  "a card that turns": { head: "rect 60 40 radius 8", own: ["fill linear(#ff5b37, #7a4fd0, 90deg)", "pos 40px 60px -> 150px 140px ease arrive over 20f", "tilt 0deg 0deg -> 30deg 50deg over 20f"] },
  "a panel with a text in it and a shadow": { head: "panel 80 50 radius 10", own: ["fill #e5a83b", "shadow alpha(black, 60%) 12px 0px 6px", "pos 50px 50px -> 140px 150px ease linear over 20f", "rotate 0deg -> 40deg over 20f", 'text "Halo":', "  size 24px"] },
  "a group in space": { head: "group", own: ["pos 60px 100px -> 140px 100px ease linear over 20f", "rotate 0deg -> 120deg ease linear over 20f", "rect 30 30:", "  pos -20px 0px", "ellipse 20 20:", "  fill #3f9161", "  pos 24px 0px"] },
  "a group with a glow": { head: "group", own: ["pos 60px 100px -> 140px 100px ease linear over 20f", "tilt 0deg 0deg -> 0deg 70deg over 20f", "glow 14px 80%", "rect 40 40", "ellipse 20 20:", "  fill #ff5b37"] },
  "something in a panel that moves itself": { head: "ellipse 30 30", own: ["fill #1f7fc4", "pos -50px 0px -> 50px 10px ease linear over 20f"], around: [["panel 120 60 radius 12:", "  fill white", "  pos 100px 80px -> 100px 120px over 20f", "  rotate 0deg -> 20deg over 20f"], "  "] },
  "something that a moving camera sees": { head: "star 5 30 14", own: ["fill #e5a83b", "pos 60px 60px -> 140px 140px ease linear over 20f"], camera: ["look 100px 100px -> 120px 90px ease linear", "zoom 100% -> 160% ease linear", "orbit 0deg 0deg -> 20deg 10deg ease linear"] },
};
for (const [name, { head, own, around: [outer, by] = [[], ""], camera = [] }] of Object.entries(THINGS)) {
  test(`is what one gets who writes the copies out: ${name}`, async ({ page }) => {
    const lines = (at: string, ...more: string[]): string[] => [`${by}${head}${at}:`, ...[...own.slice(0, 1), ...more, ...own.slice(1)].map((line) => `${by}  ${line}`)];
    const echo = piece(...camera, ...outer, ...lines("", "echo 2 every 4f fade 50%"));
    const together = (...copies: string[]): string => piece(...camera, ...outer, ...(by === "" ? ["group:", "  pos 0px 0px", ...copies.map((line) => `  ${line}`)] : copies));
    const byHand = together(...lines(" at 8f", "opacity 50%", "zindex -2"), ...lines(" at 4f", "opacity 75%", "zindex -1"), ...lines(""));
    for (const frame of [2, 5, 9, 14, 19]) {
      const [a, b] = [await drawn(page, echo, frame), await drawn(page, byHand, frame)];
      expect(differing(a, b, 1), `frame ${frame}`).toBe(0);
      if (frame === 14) expect(differing(a, await drawn(page, piece(...camera, ...outer, ...lines("")), frame), 8)).toBeGreaterThan(150);
    }
    // And one that tapers is what one gets who writes them smaller.
    const [tail, smaller] = [piece(...camera, ...outer, ...lines("", "echo 2 every 4f fade 0% taper 50%")), together(...lines(" at 8f", "scale 50%", "zindex -2"), ...lines(" at 4f", "scale 75%", "zindex -1"), ...lines(""))];
    for (const frame of [5, 14]) expect(differing(await drawn(page, tail, frame), await drawn(page, smaller, frame), 1), `tapered, frame ${frame}`).toBe(0);
  });
}

test("a frame with one does not depend on the frames before it", async ({ page }) => {
  const tl = compileOk(piece("group:", "  pos 60px 100px -> 140px 100px over 20f", "  glow 12px", "  echo 5 every 2f", "  panel 40 40 radius 8:", "    fill #ff5b37", "    rotate 0deg -> 90deg over 20f"), { fonts });
  const alone = new Uint8Array(await render(page, tl, 15));
  for (const f of [3, 20, 14, 16]) await render(page, tl, f);
  expect(differing(new Uint8Array(await render(page, tl, 15)), alone)).toBe(0);
});

test("is on the storyboard as it is on the frame, and a thing at rest is outlined once", async ({ page }) => {
  const own = ["rect 40 40:", "  fill #203050", "  pos 60px 100px -> 140px 100px ease linear over 10f"];
  const paper = (...lines: string[]): string => piece(...lines).replace("#101418", "#ffffff");
  const [plain, echo] = [paper(...own), paper(...own, "  echo 3 every 2f")];
  expect(differing(await drawn(page, echo, 8, { look: "sketch" }), await drawn(page, plain, 8, { look: "sketch" }), 20)).toBeGreaterThan(200);
  expect(differing(await drawn(page, echo, 25, { look: "sketch" }), await drawn(page, plain, 25, { look: "sketch" }))).toBe(0);
});
