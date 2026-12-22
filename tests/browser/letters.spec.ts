import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { BUNDLED_FONTS } from "@videoscript/lang";
import { layoutText, type TextLayout, type TextStyle } from "../../packages/lang/src/compile/text.js";
import { bundledFonts } from "../../packages/lang/src/node/fonts.js";
import { openHarness } from "./helpers.js";

// The compiler lays text out by itself, from the font files. Edge does the same from the same files, for every page it
// shows: so what Edge makes of a line is what the compiler has to make of it. The page has the four fonts loaded.

const fonts = bundledFonts(fileURLToPath(new URL("../../packages/engine/assets/fonts", import.meta.url)));

interface Line extends TextStyle {
  text: string;
  size: number;
}

const layoutOf = ({ text, ...style }: Line): TextLayout => layoutText({ runs: [{ text, style: null }], style, align: "left", leading: 1.2, wrap: null, fit: null }, fonts);
const nameOf = (line: Line): string => `${line.family} ${line.weight} at ${line.size}${line.tracking === 0 ? "" : ` spaced ${line.tracking}`}${line.tabular ? " tabular" : ""}: ${line.text}`;

/** The two that have every weight. */
const VARIES: readonly string[] = ["Inter", "JetBrains Mono"];
/** The two that have no figures of one width. Edge leaves theirs as they are, and the compiler does not: `book.test.ts` holds what it makes of them. */
const NO_TABULAR: readonly string[] = ["Anton", "Instrument Serif"];
const WORDS = ["Halo One", "AVOWAL To Yes.", "fi ffi fl fjord", "a -> b => c", "10:30 1x2 (A) A-B", "11117 0.95%", "Ångström ñandú façade", "“Quote” – it’s", "WAVE, Type; P.T. L’Or"];

test("a line is as wide as Edge makes it", async ({ page }) => {
  await openHarness(page);
  const every = BUNDLED_FONTS.flatMap((family) => (VARIES.includes(family) ? [400, 650, 900] : [400]).flatMap((weight) => [15, 24, 100, 300].flatMap((size) =>
    WORDS.flatMap((text): Line[] => [{ tracking: 0, tabular: false }, { tracking: size / 10, tabular: false }, { tracking: 0, tabular: true }].map((more) => ({ text, family, weight, size, ...more }))))));
  const lines = every.filter(({ family, text, tabular }) => !(tabular && NO_TABULAR.includes(family) && /\d/.test(text)));
  const widths = await page.evaluate((lines) => {
    const span = document.body.appendChild(document.createElement("span"));
    Object.assign(span.style, { position: "absolute", whiteSpace: "pre", textRendering: "geometricPrecision", fontKerning: "normal" });
    return lines.map(({ text, family, weight, size, tracking, tabular }) => {
      Object.assign(span.style, { fontFamily: `"${family}"`, fontWeight: String(weight), fontSize: `${size}px`, letterSpacing: `${tracking}px`, fontVariantNumeric: tabular ? "tabular-nums" : "normal" });
      span.textContent = text;
      // A browser adds the spacing after the last letter too.
      return span.getBoundingClientRect().width - tracking;
    });
  }, lines);
  const off = lines.flatMap((line, i) => {
    const by = layoutOf(line).width - widths[i]!;
    return Math.abs(by) > 0.05 + 0.0005 * widths[i]! ? [`${nameOf(line)}: ${by.toFixed(2)} of ${widths[i]!.toFixed(1)}`] : [];
  });
  expect(off).toEqual([]);
});

test("the letters stand and look as Edge draws them", async ({ page }) => {
  await openHarness(page);
  // Large, since Edge fits smaller letters to its pixels: those of Instrument Serif by up to half of one. From some 256 px on it draws the outlines.
  const lines = BUNDLED_FONTS.flatMap((family) => [["AVfi&", 0], ["g1:\u00c5", 0], ["->x", 0], ["fig", 40]].map(([text, tracking]): Line => ({ text: text as string, tracking: tracking as number, family, weight: 700, size: 600, tabular: false })));
  const drawn = lines.map((line) => {
    const { width, height, lines: [first], letters } = layoutOf(line);
    return { line, width, height, baseline: first!.baseline, glyphs: letters.flatMap((letter) => letter.glyphs) };
  });
  const inks = await page.evaluate((drawn) => drawn.map(({ line, width, height, baseline, glyphs }) => {
    const margin = 100;
    const pixels = (draw: (ctx: OffscreenCanvasRenderingContext2D) => void): Uint8ClampedArray => {
      const ctx = new OffscreenCanvas(Math.ceil(width) + 2 * margin, Math.ceil(height) + 2 * margin).getContext("2d")!;
      draw(ctx);
      return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
    };
    const theirs = pixels((ctx) => {
      ctx.font = `${line.weight} ${line.size}px "${line.family}"`;
      ctx.letterSpacing = `${line.tracking}px`;
      ctx.fontKerning = "normal";
      ctx.textRendering = "geometricPrecision";
      ctx.fillText(line.text, margin, margin + baseline);
    });
    const ours = pixels((ctx) => {
      for (const { d, x, y } of glyphs) {
        ctx.setTransform(line.size / 1000, 0, 0, line.size / 1000, margin + x, margin + y);
        ctx.fill(new Path2D(d));
      }
    });
    let [ink, apart] = [0, 0];
    for (let i = 3; i < theirs.length; i += 4) {
      ink += theirs[i]!;
      apart += Math.abs(theirs[i]! - ours[i]!);
    }
    return { ink, apart };
  }), drawn);
  expect(inks.flatMap(({ ink, apart }, i) => (ink > 0 && apart < 0.01 * ink ? [] : [`${nameOf(lines[i]!)}: ${((100 * apart) / ink).toFixed(2)}% of the ink is elsewhere`]))).toEqual([]);
});
