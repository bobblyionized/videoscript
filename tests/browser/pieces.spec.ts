import { expect, test, type Page } from "@playwright/test";
import { compile, type Paint, type Timeline } from "@videoscript/lang";
import { coverage, differing, fonts, openHarness, rasterStats, renderPicture, rgb, type Picture } from "./helpers.js";

// Texts whose letters, words and lines are layers of their own. Whatever they do later, a text that is
// taken apart and has nothing done to it has to be the text that it was: a cut that shows is a flicker
// on the frame where a move begins, and another where it ends.
// Every test draws a 1080x1920 frame, compiled with the real fonts.

const FACES = ["Inter", "Anton", "Instrument Serif", "JetBrains Mono"] as const;
const SWEEP: Paint = { kind: "linear", values: { angle: 0 }, stops: [{ at: 0, color: rgb(255, 0, 0) }, { at: 1, color: rgb(0, 0, 255) }] };

test.beforeEach(async ({ page }) => openHarness(page));

/** The timeline of a scene with this in it, black behind. */
function piece(...lines: string[]): Timeline {
  const { timeline, diagnostics } = compile({
    file: "t.vs", text: ['project "t" 1080x1920 @30', "", "scene one for 3s:", "  bg #000", ...lines.map((line) => `  ${line}`), ""].join("\n"), sources: {}, fonts,
  });
  if (!timeline) throw new Error(diagnostics.map((d) => `${d.code} ${d.line}: ${d.message}`).join("\n"));
  return timeline;
}

/** Every letter painted with one gradient that runs over the whole text. */
const swept = (tl: Timeline): Timeline => ({ ...tl, layers: tl.layers.map((layer) => (layer.kind === "text" ? { ...layer, fill: SWEEP } : layer)) });

const frameOf = (page: Page, tl: Timeline, frame = 0): Promise<Picture> => renderPicture(page, tl, frame);

/** All the light in a picture, which is its ink when what is behind it is black. */
const ink = ({ bytes }: Picture): number => coverage(bytes, 0) + coverage(bytes, 1) + coverage(bytes, 2);

/** How far two pictures are from each other: the largest step of any channel, and the ink of `a` as a share of the ink of `b`. */
function apart(a: Picture, b: Picture): { most: number; ink: number } {
  let most = 0;
  for (let i = 0; i < a.bytes.length; i++) most = Math.max(most, Math.abs(a.bytes[i]! - b.bytes[i]!));
  return { most, ink: ink(a) / ink(b) };
}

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
