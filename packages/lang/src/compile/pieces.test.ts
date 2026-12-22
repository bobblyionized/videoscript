import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { boxFonts } from "../fonts/boxes.js";
import type { FontBook } from "../fonts/types.js";
import { bundledFonts } from "../node/fonts.js";
import { setText, type Emphasis, type Look, type Text } from "./glyphs.js";
import { unitsOf, type Unit, type UnitKind } from "./pieces.js";

// The letters of these fonts are boxes: 0.6 of the size wide, with ink from 0.05 to 0.55 and 0.7 high. A line of 100 px letters is 120 high, and its baseline is at 90.
const boxes = boxFonts();
const real = bundledFonts(fileURLToPath(new URL("../../../engine/assets/fonts", import.meta.url)));
const LOOK: Look = { family: "Inter", weight: 400, size: 100, tracking: 0, tabular: false };
/** An `em` that says this of how the marked words are set, and nothing of their paint. */
const em = (look: Partial<Look> = {}): Emphasis => ({ look, paint: { fill: null, stroke: null, shadow: null, tracks: {}, colors: {} }, says: new Set() });

/** The units of a text whose words between stars are marked. */
function units(words: string, by: UnitKind, over: Partial<Text> = {}, fonts: FontBook = boxes): Unit[] {
  const { layout, marked } = setText({ words, look: LOOK, align: "left", leading: 1.2, wrap: null, fit: null, em: em(), ...over }, fonts);
  return unitsOf(layout, by, marked);
}
const wordsOf = (list: Unit[]): string[] => list.map((u) => u.words);

describe("the units of a text", () => {
  it("are its letters, without the spaces between them", () => {
    const list = units("ab c", "letter");
    expect(list.map((u) => [u.index, u.words, u.from, u.to, u.box.x])).toEqual([[0, "a", 0, 1, 0], [1, "b", 1, 2, 60], [2, "c", 3, 4, 180]]);
  });

  it("are its words, with what stands next to them", () => {
    expect(units("ab, cd\ne", "word").map((u) => [u.words, u.from, u.to])).toEqual([["ab,", 0, 3], ["cd", 4, 6], ["e", 6, 7]]);
  });

  it("are its lines, as they were broken", () => {
    expect(wordsOf(units("ab cd ef", "line", { wrap: 320 }))).toEqual(["ab cd", "ef"]);
    expect(wordsOf(units("ab cd\n\nef", "line"))).toEqual(["ab cd", "ef"]);
  });

  it("have a box as wide as they are and as high as their line", () => {
    expect(units("ab cd\nef", "word").map((u) => u.box)).toEqual([{ x: 0, y: 0, w: 120, h: 120 }, { x: 180, y: 0, w: 120, h: 120 }, { x: 0, y: 120, w: 120, h: 120 }]);
    expect(units("ab", "letter", { look: { ...LOOK, tracking: 10 } }).map((u) => u.box)).toEqual([{ x: 0, y: 0, w: 60, h: 120 }, { x: 70, y: 0, w: 60, h: 120 }]);
  });

  it("have the ink that is drawn of them", () => {
    expect(units("ab\nc", "line").map((u) => u.ink)).toEqual([{ x: 5, y: 20, w: 110, h: 70 }, { x: 5, y: 140, w: 50, h: 70 }]);
    // A word in a size of its own stands on the same baseline.
    expect(units("a *b*", "word", { em: em({ size: 200 }) }).map((u) => u.ink)).toEqual([{ x: 5, y: 20, w: 50, h: 70 }, { x: 130, y: -50, w: 100, h: 140 }]);
  });

  it("are as wide as the letters say, in the real fonts", () => {
    const [word] = units("AVOWAL", "word", {}, real);
    const letters = units("AVOWAL", "letter", {}, real);
    expect(letters).toHaveLength(6);
    expect(word!.box.x + word!.box.w).toBeCloseTo(letters[5]!.box.x + letters[5]!.box.w, 2);
    expect(word!.ink.w).toBeGreaterThan(0.9 * word!.box.w);
    // Flat letters are as high as a capital, and round ones a little higher.
    const cap = 100 * real.face("Inter", 400, 100)!.capHeight;
    expect(units("HIT", "word", {}, real)[0]!.ink.h).toBeCloseTo(cap, 1);
    expect(word!.ink.h - cap).toBeGreaterThan(1);
    expect(word!.ink.h - cap).toBeLessThan(4);
  });
});

describe("one letter", () => {
  it("has its accents with it", () => expect(units("yx\u0301z", "letter").map((u) => [u.words, u.from, u.to])).toEqual([["y", 0, 1], ["x\u0301", 1, 2], ["z", 2, 3]]));

  it("can be several that the font draws as one", () => {
    const look = { ...LOOK, family: "Instrument Serif" };
    const [joined, spaced] = [0, 1].map((tracking) => wordsOf(units("office", "letter", { look: { ...look, tracking } }, real)));
    expect(joined!.join("")).toBe("office");
    expect(joined!.length).toBeLessThan(6);
    // With space between its letters nothing is joined.
    expect(spaced).toEqual([..."office"]);
  });

  it("is none that cannot be seen", () => expect(wordsOf(units("a\u00a0b", "letter"))).toEqual(["a", "b"]));
});

describe("a marked unit", () => {
  const marks = (words: string, by: UnitKind): boolean[] => units(words, by).map((u) => u.marked);

  it("is one that stands between stars", () => {
    expect(marks("a *bc* d", "word")).toEqual([false, true, false]);
    expect(marks("a *bc* d", "letter")).toEqual([false, true, true, false]);
    expect(marks("a b\n*c d*", "line")).toEqual([false, true]);
  });

  it("is still one when a comma follows the star", () => {
    expect(marks("you *need*, now", "word")).toEqual([false, true, false]);
    expect(marks("(*need*)", "word")).toEqual([true]);
    expect(marks("*need*, now", "letter").slice(0, 6)).toEqual([true, true, true, true, false, false]);
  });

  it("is none when only a part of it is marked", () => expect(marks("un*do*ing it", "word")).toEqual([false, false]));

  it("can be nothing but a dash", () => expect(marks("a *-* b - c", "word")).toEqual([false, true, false, false, false]));
});

it.each(["", " ", "\n\n", "\u00a0"])("a text of nothing (%j) has no letters", (words) => expect(units(words, "letter")).toEqual([]));
it.each(["", "   ", "\n \n"])("a text of nothing (%j) has no words and no lines", (words) => {
  expect(units(words, "word")).toEqual([]);
  expect(units(words, "line")).toEqual([]);
});
