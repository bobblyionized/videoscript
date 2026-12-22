import { expect, test, type Page } from "@playwright/test";
import type { Paint, Timeline } from "@videoscript/lang";
import { apart, differing, openHarness, piece, rasterStats, renderPicture, rgb, type Picture } from "./helpers.js";

// Texts whose letters, words and lines are layers of their own. Whatever they do later, a text that is
// taken apart and has nothing done to it has to be the text that it was: a cut that shows is a flicker
// on the frame where a move begins, and another where it ends.
// Every test draws a 1080x1920 frame, compiled with the real fonts.

const FACES = ["Inter", "Anton", "Instrument Serif", "JetBrains Mono"] as const;
const SWEEP: Paint = { kind: "linear", values: { angle: 0 }, stops: [{ at: 0, color: rgb(255, 0, 0) }, { at: 1, color: rgb(0, 0, 255) }] };

test.beforeEach(async ({ page }) => openHarness(page));

/** Every letter painted with one gradient that runs over the whole text. */
const swept = (tl: Timeline): Timeline => ({ ...tl, layers: tl.layers.map((layer) => (layer.kind === "text" ? { ...layer, fill: SWEEP } : layer)) });

const frameOf = (page: Page, tl: Timeline, frame = 0): Promise<Picture> => renderPicture(page, tl, frame);

/** The words that fill the frame at a size without leaving it. */
const wordsAt = (size: number): string => (size > 100 ? "AVf\\nTo" : "Take AVA, five & Yo\\nfly to Waffle fjord.");
const STILL = ["  each letter:", "    rotate 0deg"];

/**
 * How near the two have to be. Where two letters share a pixel, two layers cover it one after the other and one path all at
 * once: with half of it each that is three quarters and the whole. So a step of 64 levels is nothing but that, and at 24 px,
 * where a letter is nearly all edge and is made up for (letters.ts), it adds up to some light.
 */
const NEAR: readonly { size: number; tracking: number; most: number; ink: number; plain?: true }[] = [
  { size: 24, tracking: 0, most: 64, ink: 0.006 },
  { size: 24, tracking: -1, most: 64, ink: 0.006 },
  // Here three and four letters lie on one spot, and each adds a half of what is still dark. The text is as good as nothing wide, which leaves a gradient no room.
  { size: 24, tracking: -14, most: 112, ink: 0.04, plain: true },
  { size: 340, tracking: 0, most: 12, ink: 0.0005 },
  { size: 340, tracking: -14, most: 12, ink: 0.0005 },
];

for (const font of FACES) {
  test(`${font}: a text in letters at rest is the text in one piece`, async ({ page }) => {
    for (const near of NEAR) {
      const { size, tracking } = near;
      const look = [`  font "${font}"`, `  size ${size}px`, `  tracking ${tracking}px`, "  pos 540.3px 959.6px"];
      const [whole, cut] = [piece(`text "${wordsAt(size)}":  #t`, ...look), piece(`text "${wordsAt(size)}":  #t`, ...look, ...STILL)];
      expect(whole.layers.filter((l) => l.kind === "text")).toHaveLength(1);
      expect(cut.layers.filter((l) => l.kind === "text").length).toBeGreaterThanOrEqual(5);
      for (const [name, paint] of [["plain", (tl: Timeline) => tl], ["with a gradient", swept]] as const) {
        if (near.plain && paint === swept) continue;
        const { most, ink: share } = apart(await frameOf(page, paint(cut)), await frameOf(page, paint(whole)));
        const what = `${size}px ${tracking}px ${name}: ${most} levels, ${((share - 1) * 100).toFixed(3)}% ink`;
        expect(most, what).toBeLessThanOrEqual(near.most);
        expect(Math.abs(share - 1), what).toBeLessThan(near.ink);
      }
    }
  });
}

test("a text in letters lies on a tilted card as the text in one piece does", async ({ page }) => {
  for (const [by, size] of [["letter", 60], ["word", 60], ["line", 150]] as const) {
    const card = (...more: string[]): Timeline => piece("panel 900px 700px radius 40px:", "  fill #1b2a4a", "  tilt 24deg -38deg", '  text "Take AVA, five\\nYo & fjord":  #t', `    size ${size}px`, ...more.map((line) => `  ${line}`));
    const { most, ink: share } = apart(await frameOf(page, card(`  each ${by}:`, "    rotate 0deg")), await frameOf(page, card()));
    const what = `by ${by}: ${most} levels, ${((share - 1) * 100).toFixed(3)}% ink`;
    expect(most, what).toBeLessThanOrEqual(64);
    expect(Math.abs(share - 1), what).toBeLessThan(0.002);
  }
});

test("what is done to a tilted text lies in its plane, whether that is in one piece or in letters", async ({ page }) => {
  for (const lines of [["shadow #6090d0 60px 40px 6px"], ["blur 14px"], ["shadow #6090d0 60px 40px 6px", "blur 14px"]]) {
    const tilted = (...more: string[]): Timeline => piece('text "Take\\nfive":  #t', "  size 220px", "  color white", "  tilt 20deg -55deg", ...[...lines, ...more].map((line) => `  ${line}`));
    const { most, ink: share } = apart(await frameOf(page, tilted("each letter:", "  rotate 0deg")), await frameOf(page, tilted()));
    const what = `${lines.join(", ")}: ${most} levels, ${((share - 1) * 100).toFixed(3)}% ink`;
    expect(most, what).toBeLessThanOrEqual(32);
    expect(Math.abs(share - 1), what).toBeLessThan(0.005);
  }
});

/**
 * Everything that can be done to a picture, on a text of two lines. As a `scramble` has its rows, a halftone its dots and
 * a pattern its rings, they stand where they stood when the text was in one piece: they go by the text, and not by the
 * picture that it is put together in, which is as large as the frame.
 */
const DONE: Record<string, readonly (readonly string[])[]> = {
  "in its colours": [["gradientmap #1b0a3a, #d3202a 40%, #ffe27a"], ["duotone #203050 #ffcc88"], ["threshold 50% red white"], ["posterize 3"], ["invert 60%"], ["tint red 50%"]],
  "that takes it apart": [["halftone 22px 20deg"], ["pixelate 24px"], ["scramble 9 60px"], ["rgbsplit 9px 4px"], ["zoomblur 30%"], ["displace 14px 60px"], ["pixelate 30px", "halftone 20px"]],
  "around it": [["reflect 20px 50% 100%"], ["glow 40px 100%"], ["shadow #6090d0 30px 40px 6px"], ["blur 14px"]],
  "by a paint": ["linear(red, blue, 30deg)", "radial(red, blue)", "rings(red, blue, gap=40px)", "burst(red, blue)", "dots(red, blue, gap=30px, fade=80%)", "stripes(red, blue, gap=30px, angle=30deg)", "grid(red, blue, gap=30px)", "checker(red, blue, size=30px)", "paper(#c0a080, amount=100%)", "noise(red, blue, size=60px)"].map((paint) => [`color ${paint}`]),
};
for (const [name, all] of Object.entries(DONE)) {
  test(`what is done to a text in letters is what is done to the text in one piece: ${name}`, async ({ page }) => {
    const orange = "color #e0a060";
    const text = (...lines: string[]): Promise<Picture> => frameOf(page, piece('text "Take AVA\\nfjord":  #t', "  size 220px", "  pos 540px 960px", ...lines.map((line) => `  ${line}`)), 30);
    const plain = await text(orange);
    for (const lines of all) {
      const done = lines[0]!.startsWith("color") ? lines : [orange, ...lines];
      const whole = await text(...done);
      expect(differing(whole.bytes, plain.bytes, 24), `${lines} can be seen`).toBeGreaterThan(3000);
      for (const [how, more] of [["in letters", ["each letter:", "  rotate 0deg"]], ["typed", ["type 1f cursor none"]]] as const) {
        const { most, ink: share } = apart(await text(...done, ...more), whole);
        const what = `${lines}, ${how}: ${most} levels, ${((share - 1) * 100).toFixed(3)}% ink`;
        expect(most, what).toBeLessThanOrEqual(24);
        expect(Math.abs(share - 1), what).toBeLessThan(0.001);
      }
    }
  });
}

test("a text ends its move as the text in one piece", async ({ page }) => {
  const look = ["  size 120px", "  pos 540px 900px"];
  const moving = piece('text "Take\\nfive":  #t', ...look, "  each letter stagger 1f:", "    pos rand(-300px, 300px) 200px -> 0px 0px ease arrive over 10f", "    rotate 40deg -> 0deg over 10f", "    scale 20% -> 100% over 10f", "    opacity 0% -> 100% over 5f");
  const whole = await frameOf(page, piece('text "Take\\nfive":  #t', ...look), 40);
  // The last of eight letters lands on frame 17. The shutter is open a quarter of a frame to each side.
  const landed = await frameOf(page, moving, 18);
  expect(apart(landed, whole).most).toBeLessThanOrEqual(32);
  expect(Math.abs(apart(landed, whole).ink - 1)).toBeLessThan(0.001);
  expect(differing((await frameOf(page, moving, 40)).bytes, landed.bytes)).toBe(0);
  expect(differing((await frameOf(page, moving, 12)).bytes, landed.bytes, 32)).toBeGreaterThan(3000);
});

test("letters that are alike share a texture", async ({ page }) => {
  await frameOf(page, piece('text "aaaaaaaa":  #t', "  size 100px", '  font "JetBrains Mono"', "  each letter stagger 1f:", "    opacity 10% -> 100% over 5f"), 20);
  // Letters of one width fall on the pixels in a few ways only: this one is 60 px wide.
  expect((await rasterStats(page)).textures).toBeLessThanOrEqual(3);
});
