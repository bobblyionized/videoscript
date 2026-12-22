import { describe, expect, it } from "vitest";
import { Random } from "../expand/random.js";
import { boxFonts } from "../fonts/boxes.js";
import { EASINGS } from "../timeline/easing.js";
import type { Track } from "../timeline/ir.js";
import { evalTrack } from "../timeline/tracks.js";
import { layoutText, type TextInput, type TextLayout } from "./text.js";
import { blink, counted, counting, cursorBox, hasPlace, kindred, looking, typed } from "./typing.js";

// Letters 60 px wide in lines 120 px high, with the baseline 90 px down, set around the middle.
const fonts = boxFonts();
const lay = (text: string, over: Partial<TextInput> = {}): TextLayout =>
  layoutText({ runs: [{ text, style: null }], style: { family: "Inter", weight: 400, size: 100, tracking: 0, tabular: false }, align: "left", leading: 1.2, wrap: null, fit: null, ...over }, fonts);
const linear = EASINGS.linear!;
const track = (...keys: [f: number, v: number][]): Track => ({ keys: keys.map(([f, v], i) => (i === 0 ? { f, v } : { f, v, ease: linear })) });

describe("typing", () => {
  it("takes a beat for each letter, and one for a space", () => {
    const layout = lay("ab c");
    const { at, end } = typed(layout, { each: 2 }, 10);
    expect(layout.letters.map((l, i) => [l.text, at[i]])).toEqual([["a", 10], ["b", 12], [" ", 14], ["c", 16]]);
    expect(end).toBe(18);
  });

  it("takes one for a new line too, also where the text was wrapped", () => {
    expect(typed(lay("ab\nc"), { each: 1 }, 0).at).toEqual([0, 1, 3]);
    expect(typed(lay("ab\n\nc"), { each: 1 }, 0).at).toEqual([0, 1, 4]);
    // "ab cd" in two lines: the space is not on either, but it was typed.
    expect(typed(lay("ab cd", { wrap: 130 }), { each: 1 }, 0).at).toEqual([0, 1, 3, 4]);
  });

  it("shares out a time among them", () => {
    expect(typed(lay("abcd"), { over: 8 }, 0).at).toEqual([0, 2, 4, 6]);
    expect(typed(lay("ab\nc"), { over: 8 }, 0)).toMatchObject({ at: [0, 2, 6], end: 8 });
  });

  it("has the cursor after the letter that came last, and at the start of a new line", () => {
    expect(typed(lay("ab c"), { each: 2 }, 0).cursor).toEqual([{ f: 0, x: 60, y: 90 }, { f: 2, x: 120, y: 90 }, { f: 4, x: 180, y: 90 }, { f: 6, x: 240, y: 90 }]);
    expect(typed(lay("abc\nd", { align: "right" }), { each: 1 }, 0).cursor.slice(2)).toEqual([{ f: 2, x: 180, y: 90 }, { f: 3, x: 120, y: 210 }, { f: 4, x: 180, y: 210 }]);
  });

  it.each([["", 90], ["\n", 210]])("of nothing (%j) is a cursor that waits", (words, y) => {
    const { at, cursor } = typed(lay(words), { each: 2 }, 5);
    expect(at).toEqual([]);
    expect(cursor[0]).toEqual({ f: 5, x: 0, y });
    for (const { f, x, y } of cursor) expect([f, x, y].every(Number.isFinite)).toBe(true);
    expect(typed(lay(words), { over: 8 }, 0).cursor.every(({ f }) => Number.isFinite(f))).toBe(true);
  });
});

describe("a cursor", () => {
  it("is thin and a little taller than a capital, or a block of its height", () => {
    const bar = cursorBox("bar", 100, 0.7);
    expect([bar.w, bar.y < -70, bar.y + bar.h > 0]).toEqual([7, true, true]);
    const block = cursorBox("block", 100, 0.7);
    expect([block.y, block.h]).toEqual([-70, 70]);
    expect(block.w).toBeGreaterThan(5 * bar.w);
    expect(cursorBox("bar", 12, 0.7).w).toBe(2);
    expect(bar.x).toBeGreaterThan(0);
  });

  it("is steady, and then on for three tenths of a second and off for two", () => {
    const lit = blink(4, 25, 10)!;
    const on = Array.from({ length: 25 }, (_, f) => evalTrack(lit, f, 1));
    expect(on.join("")).toBe("1111111" + "00" + "111" + "00" + "111" + "00" + "111" + "00" + "1");
  });

  it("does not blink when there is no time to", () => expect(blink(4, 7, 10)).toBeNull());
});

describe("a letter that is looked for", () => {
  const all = (): boolean => true;

  it("is one of its kind until it lands, never the right one and never one twice in a row", () => {
    for (const [letter, kind] of [["A", /^[A-Z]$/], ["b", /^[a-z]$/], ["3", /^[0-9]$/], ["\u00e9", /^[a-z]$/], ["\u0416", /^[\u0410-\u042f]$/], ["\u03c0", /^[\u03b1-\u03c9]$/]] as const) {
      const film = looking(letter, kindred(letter, [], all), { from: 2, lands: 62, every: 2 }, new Random(1, letter));
      expect(film.map((e) => e.f)).toEqual(Array.from({ length: 31 }, (_, i) => 2 + 2 * i));
      expect(film.at(-1)!.words).toBe(letter);
      const before = film.slice(0, -1).map((e) => e.words);
      before.forEach((words, i) => {
        expect(words).toMatch(kind);
        expect(words).not.toBe(letter);
        expect(words).not.toBe(before[i - 1]);
      });
    }
  });

  it("lands on its time, also when that is no whole number of changes away", () =>
    expect(looking("A", ["B", "C"], { from: 0, lands: 5, every: 2 }, new Random(1, "x")).map((e) => e.f)).toEqual([0, 2, 4, 5]));

  it("takes what is neither a letter nor a figure from the text itself, and lets it stand when there is no other", () => {
    expect(kindred("!", ["a", "!", "?", ".", "?", "7"], all)).toEqual(["?", "."]);
    expect(kindred("\u4e2d", ["\u4e2d", "\u6587", "a"], all)).toEqual(["\u6587"]);
    expect(looking("!", [], { from: 3, lands: 20, every: 2 }, new Random(1, "x"))).toEqual([{ f: 3, words: "!" }]);
    // One other is all there is: it changes between nothing and itself, so it stays that one until it lands.
    expect(looking("!", ["?"], { from: 0, lands: 6, every: 2 }, new Random(1, "x"))).toEqual([{ f: 0, words: "?" }, { f: 6, words: "!" }]);
  });

  it("is never one that the font does not have", () => expect(kindred("A", [], (char) => char < "D")).toEqual(["B", "C"]));

  it("is found at once when there is no time", () => expect(looking("A", ["B"], { from: 4, lands: 4, every: 2 }, new Random(1, "x"))).toEqual([{ f: 4, words: "A" }]));

  it("looks for a joined pair as for one letter", () => expect(kindred("fi", [], all)).toContain("a"));
});

describe("a number that counts", () => {
  it("knows its place", () => expect(["{}", "a {} b", "{,}", "{:}", "{}%", "", "{ }", "{x}", "{,:}", "}{"].map(hasPlace)).toEqual([true, true, true, true, true, false, false, false, false, false]));

  it.each<[string, number, number, string]>([
    ["{}%", 50, 0, "50%"], ["{}", 1.755, 1, "1.8"], ["{}", 2, 2, "2.00"], ["{,} users", 6250, 0, "6,250 users"], ["{,}", 1234567.891, 2, "1,234,567.89"],
    ["{,}", 999, 0, "999"], ["{}", -5, 0, "\u22125"], ["{,}", -12500, 0, "\u221212,500"], ["{}", -0.4, 0, "0"], ["{}", -0.04, 1, "0.0"], ["{} of {,}", 1000, 0, "1000 of 1,000"], ["{}", 2.5, 0, "3"], ["{}", -2.5, 0, "\u22123"], ["{}", 1.005, 2, "1.01"],
  ])("fills %j with %d to %i places", (words, value, decimals, want) => expect(counted(words, value, decimals, "\u2212")).toBe(want));

  it.each<[number, number, string]>([
    [600, 0, "10:00"], [599, 0, "9:59"], [65, 0, "1:05"], [7, 0, "0:07"], [0, 0, "0:00"], [3600, 0, "1:00:00"], [3725, 0, "1:02:05"], [36000, 0, "10:00:00"],
    // A minute is never sixty seconds, whatever is rounded.
    [59.6, 0, "1:00"], [3599.7, 0, "1:00:00"], [59.996, 2, "1:00.00"], [9.5, 1, "0:09.5"], [75.25, 2, "1:15.25"],
    [-14, 0, "\u22120:14"], [-0.4, 0, "0:00"],
  ])("shows %d seconds as a clock does, to %i places", (seconds, decimals, want) => expect(counted("{:}", seconds, decimals, "\u2212")).toBe(want));

  it("has an entry for each frame on which it changes", () => {
    expect(counting("{}%", track([0, 0], [8, 2]), { from: 0, to: 20 }, 0, "-")).toEqual([{ f: 0, words: "0%" }, { f: 2, words: "1%" }, { f: 6, words: "2%" }]);
    expect(counting("{}", track([4, 5], [8, -5]), { from: 2, to: 9 }, 0, "-").map((e) => [e.f, e.words])).toEqual([[2, "5"], [5, "3"], [6, "0"], [7, "-3"], [8, "-5"]]);
  });

  it("says one thing when it does not move", () => expect(counting("{}", { keys: [{ f: 0, v: 7 }] }, { from: 0, to: 60 }, 0, "-")).toEqual([{ f: 0, words: "7" }]));
});
