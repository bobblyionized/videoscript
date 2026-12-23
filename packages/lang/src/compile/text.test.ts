import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { boxFonts } from "../fonts/boxes.js";
import { bundledFonts } from "../node/fonts.js";
import { busy } from "../testing.js";
import { layoutText, type TextInput, type TextLayout, type TextStyle } from "./text.js";

// Every letter of these fonts is a box 0.6 of the font size wide, so that every number here can be worked out in the head.
const fonts = boxFonts();
const PLAIN: TextInput["style"] = { family: "Inter", weight: 400, size: 100, tracking: 0, tabular: false };
const lay = (text: string, over: Partial<TextInput> = {}, style: Partial<TextInput["style"]> = {}): TextLayout =>
  layoutText({ runs: [{ text, style: null }], style: { ...PLAIN, ...style }, align: "center", leading: 1.2, wrap: null, fit: null, ...over }, fonts);
/** `a *b* c` as runs, with the part between the stars in a style of its own. */
const runs = (text: string, em: Partial<TextStyle>): TextInput["runs"] =>
  text.split("*").map((part, i) => ({ text: part, style: i % 2 === 1 ? { ...PLAIN, size: null, ...em } : null })).filter((r) => r.text !== "");
const linesOf = (t: TextLayout): string[] => t.lines.map((l) => t.text.slice(l.from, l.to));

describe("the box of a text", () => {
  it("is the longest line by the lines", () => {
    expect(lay("abc")).toMatchObject({ width: 180, height: 120, size: 100 });
    expect(lay("abc\nabcde")).toMatchObject({ width: 300, height: 240 });
    expect(lay("abc\r\nd\re")).toMatchObject({ width: 180, height: 360 });
  });

  it("has tracking between letters only", () => {
    expect(lay("abc", {}, { tracking: 10 }).width).toBe(200);
    expect(lay("a", {}, { tracking: 10 }).width).toBe(60);
    expect(lay("abc", {}, { tracking: -10 }).width).toBe(160);
  });

  it("has lines as high as it says", () => {
    const { height, lines } = lay("a\nb", { leading: 2 });
    expect(height).toBe(400);
    expect(lines.map((l) => l.top)).toEqual([0, 200]);
  });

  it("puts the baseline where the font's own height is centred in the line", () => {
    // The box font reaches 0.8 up and 0.2 down: one font size, centred in 1.2, stands 0.9 from the top.
    expect(lay("a\nb").lines.map((l) => l.baseline)).toEqual([90, 210]);
  });

  it("aligns the shorter lines in it", () => {
    const starts = (align: TextInput["align"]): number[] => lay("abcd\nab", { align }).lines.map((l) => l.x);
    expect(starts("left")).toEqual([0, 0]);
    expect(starts("center")).toEqual([0, 60]);
    expect(starts("right")).toEqual([0, 120]);
  });
});

describe("the letters of a text", () => {
  it("have a place, a line and a word", () => {
    const { letters } = lay("ab cd\ne");
    expect(letters.map((l) => [l.text, l.x, l.line, l.word])).toEqual([["a", 0, 0, 0], ["b", 60, 0, 0], [" ", 120, 0, -1], ["c", 180, 0, 1], ["d", 240, 0, 1], ["e", 120, 1, 2]]);
    expect(letters.map((l) => l.blank)).toEqual([false, false, true, false, false, false]);
    expect(letters[1]!.glyphs).toEqual([{ key: expect.stringMatching(/^Inter:400:/), d: expect.stringMatching(/^M/), x: 60, y: 90 }]);
  });

  it("take an accent with them that is a character of its own", () => {
    const { letters, width } = lay("yx\u0301z");
    expect(letters.map((l) => [l.text, l.glyphs.length])).toEqual([["y", 1], ["x\u0301", 2], ["z", 1]]);
    expect(width).toBe(180);
  });

  it("are the same however an accented letter was typed", () => expect(lay("e\u0301")).toEqual(lay("\u00e9")));

  it("stand where a tab was as where a space was", () => expect(lay("a\tb").letters).toEqual(lay("a b").letters));

  it("count a word across a change of style, and a space that never breaks as part of a word", () => {
    expect(lay("", { runs: runs("un*do*ing x", {}) }).letters.map((l) => l.word)).toEqual([0, 0, 0, 0, 0, 0, 0, -1, 1]);
    expect(lay("10\u00a0km x").letters.map((l) => l.word)).toEqual([0, 0, 0, 0, 0, -1, 1]);
  });
});

describe("a part in a style of its own", () => {
  it("stands on the same line at its own size", () => {
    const { letters, width, height, sizes, lines } = lay("", { runs: runs("a *b* c", { size: 200 }) });
    expect(letters.map((l) => [l.text, l.x, l.run])).toEqual([["a", 0, 0], [" ", 60, 0], ["b", 120, 1], [" ", 240, 2], ["c", 300, 2]]);
    expect([width, height]).toEqual([360, 120]);
    expect(sizes).toEqual([100, 200, 100]);
    expect(letters.map((l) => l.glyphs[0]!.y)).toEqual([90, 90, 90, 90, 90]);
    expect(lines[0]!.baseline).toBe(90);
  });

  it("stands where it would without one when its letters are the same, a change of colour for example", () => {
    const real = bundledFonts(fileURLToPath(new URL("../../../engine/assets/fonts", import.meta.url)));
    const set = (text: string, family = "Inter"): TextLayout => layoutText({ runs: runs(text, { family }), style: { ...PLAIN, family }, align: "left", leading: 1.2, wrap: null, fit: null }, real);
    const places = (t: TextLayout): [string, number][] => t.letters.map((l) => [l.text, l.x]);
    expect(places(set("W*A*VE"))).toEqual(places(set("WAVE")));
    expect(set("W*A*VE").letters.map((l) => l.run)).toEqual([0, 1, 2, 2]);
    // Two letters that the font draws as one are two again when only one of them has the style.
    expect(places(set("fi", "Anton"))).toHaveLength(1);
    expect(set("a f*i* b", "Anton").letters.map((l) => [l.text, l.run])).toEqual([["a", 0], [" ", 0], ["f", 0], ["i", 1], [" ", 2], ["b", 2]]);
  });

  it("follows the size of the text when it has none", () => {
    expect(lay("", { runs: runs("a*b*", { family: "Anton" }), fit: 240 })).toMatchObject({ size: 200, sizes: [200, 200], width: 240 });
  });
});

describe("wrapping", () => {
  const at10 = { size: 10 };
  it("is as even as it can be", () => {
    expect(linesOf(lay("aa bb cc dd", { wrap: 50 }, at10))).toEqual(["aa bb", "cc dd"]);
    expect(linesOf(lay("a bb ccc dddd eeeee", { wrap: 70 }, at10))).toEqual(["a bb ccc", "dddd eeeee"]);
  });

  it("uses no more lines than it has to, and the longer one first", () => {
    expect(linesOf(lay("aa bb cc", { wrap: 30 }, at10))).toEqual(["aa bb", "cc"]);
    expect(linesOf(lay("aa bb cc", { wrap: 48 }, at10))).toEqual(["aa bb cc"]);
  });

  it("never breaks a word", () => {
    expect(linesOf(lay("aaaaaaaa bb", { wrap: 20 }, at10))).toEqual(["aaaaaaaa", "bb"]);
    expect(linesOf(lay("10\u00a0km far", { wrap: 20 }, at10))).toEqual(["10\u00a0km", "far"]);
  });

  it("keeps the breaks that were written, and drops the spaces at a break", () => {
    expect(linesOf(lay("aa bb\n\n cc  dd ", { wrap: 35 }, at10))).toEqual(["aa bb", "", "cc", "dd"]);
    expect(lay("aa bb", { wrap: 20 }, at10).width).toBe(12);
  });

  it("counts letters of every size, and the tracking", () => {
    expect(linesOf(lay("", { runs: runs("aa *bb* cc", { size: 20 }), wrap: 50, style: { ...PLAIN, ...at10 } }))).toEqual(["aa bb", "cc"]);
    expect(linesOf(lay("aa bb", { wrap: 33 }, { ...at10, tracking: 1 }))).toEqual(["aa", "bb"]);
    expect(linesOf(lay("aa bb", { wrap: 34 }, { ...at10, tracking: 1 }))).toEqual(["aa bb"]);
  });

  it("is quick for a long text", () => {
    const words = Array.from({ length: 5000 }, (_, i) => "x".repeat(1 + (i % 7))).join(" ");
    const t0 = busy();
    const { lines, width } = lay(words, { wrap: 400 }, at10);
    expect(width).toBeLessThanOrEqual(400);
    expect(lines.length).toBeGreaterThan(300);
    expect(busy() - t0).toBeLessThan(1000);
  });
});

describe("fitting", () => {
  it("finds the size at which the longest line is that wide", () => {
    expect(lay("abc", { fit: 360 })).toMatchObject({ width: 360, size: 200, height: 240 });
    expect(lay("ab\nabcd\nabc", { fit: 240 })).toMatchObject({ width: 240, size: 100 });
  });

  it("counts what does not grow with it", () => {
    expect(lay("abc", { fit: 380 }, { tracking: 10 })).toMatchObject({ width: 380, size: 200 });
    expect(lay("", { runs: runs("a*b*", { size: 50 }), fit: 150 })).toMatchObject({ width: 150, size: 200, sizes: [200, 50] });
  });

  it("fits the lines that wrapping made", () => expect(lay("aa bb", { wrap: 150, fit: 240 })).toMatchObject({ width: 240, size: 200, lines: [{}, {}] }));

  it("leaves the size alone when there is nothing to fit", () => {
    expect(lay("", { fit: 100 }).size).toBe(100);
    expect(lay("", { runs: runs("*abc*", { size: 50 }), fit: 60 })).toMatchObject({ size: 100, width: 90 });
  });
});

describe("odd texts", () => {
  it.each(["", "   ", "a", "a\n", "\n\n", " a", "\u0301", "\u00a0", "\t"])("copes with %j", (text) => {
    for (const over of [{}, { wrap: 5 }, { fit: 100 }, { wrap: 5, fit: 100 }]) {
      const got = lay(text, over, { tracking: 3 });
      expect(JSON.stringify(got)).not.toMatch(/null|NaN/);
      expect(got.height).toBeCloseTo(got.lines.length * 1.2 * got.size, 2);
      expect(got.lines).toHaveLength(text.split("\n").length);
    }
  });

  it("gives no room to what is never drawn, with or without tracking", () => {
    for (const tracking of [0, 10]) expect(lay("a\u00adb\u200d", {}, { tracking }).letters.map((l) => [l.text, l.x])).toEqual([["a", 0], ["b", 60 + tracking]]);
  });

  it("leaves out what the font cannot draw", () => {
    const { letters, width } = lay("a\u4e2db");
    expect(letters.map((l) => [l.text, l.x])).toEqual([["a", 0], ["b", 60]]);
    expect(width).toBe(120);
  });
});
