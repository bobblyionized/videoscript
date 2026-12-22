import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { formatDiagnostic } from "../diagnostics.js";
import { format } from "../fmt.js";
import { boxFonts } from "../fonts/boxes.js";
import type { FontBook } from "../fonts/types.js";
import { bundledFonts } from "../node/fonts.js";
import { parse } from "../syntax/parser.js";
import { codesOf, compileOk, inputOf, layer, middleOf, scene, treeOf } from "../testing.js";
import type { Layer, Timeline } from "../timeline/ir.js";
import { frameRecipe } from "../timeline/recipe.js";
import { evalTrack, restValue } from "../timeline/tracks.js";
import { compile } from "./compile.js";
import { setText, type Emphasis, type Look, type Text } from "./glyphs.js";
import { unitsOf, type Unit, type UnitKind } from "./pieces.js";

// The letters of these fonts are boxes: 0.6 of the size wide, with ink from 0.05 to 0.55 and 0.7 high. A line of 100 px letters is 120 high, and its baseline is at 90.
const boxes = boxFonts();
const real = bundledFonts(fileURLToPath(new URL("../../../engine/assets/fonts", import.meta.url)));
const LOOK: Look = { family: "Inter", weight: 400, size: 100, tracking: 0, tabular: false };
/** An `em` that says this of how the marked words are set, and nothing of their paint. */
const em = (look: Partial<Look> = {}): Emphasis => ({ look, stroke: null });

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

// From here on scripts. A letter of 100 px is 60 px wide, and ten frames are a second.

/** The layers that the text `t` is made of. */
const piecesOf = (tl: Timeline, id = "t"): Layer[] => tl.layers.filter((l) => l.of === id);
const source = (words: string, ...lines: string[]): string => scene(`text "${words}":  #t\n    size 100px\n${lines.map((l) => `    ${l}\n`).join("")}`);
const text = (words: string, ...lines: string[]): Timeline => compileOk(source(words, ...lines));
const said = (script: string): string[] => compile(inputOf(script)).diagnostics.map(formatDiagnostic);
/** What the tracks of a layer stand at when it has settled. */
const rest = (l: Layer): Record<string, number> => Object.fromEntries(["posX", "posY", "rotate", "scaleX", "opacity"].map((name) => [name, restValue(l.tracks[name], l.start, l.end, name === "scaleX" || name === "opacity" ? 1 : 0)]));

describe("a text with units", () => {
  it("gives every letter a layer and leaves it where it was", () => {
    const tl = text("ab cd", "each letter stagger 2f:", "  opacity 0% -> 100% over 4f");
    expect(piecesOf(tl).map((l) => [l.id, l.words, l.start, (l.slot as { x: number }).x])).toEqual([["t.1", "a", 0, -120], ["t.2", "b", 2, -60], ["t.3", "c", 4, 60], ["t.4", "d", 6, 120]]);
    expect(layer(tl, "t")).toMatchObject({ kind: "group", words: "ab cd", shape: null, fill: null });
    for (const l of piecesOf(tl)) expect(l).toMatchObject({ kind: "text", parent: "t", end: 10 });
    expect(layer(tl, "t.2").tracks.opacity!.keys.map((k) => [k.f, k.v])).toEqual([[2, 0], [6, 1]]);
  });

  it.each([["word", [["ab", -90], ["cd", 90]]], ["line", [["ab cd", 0]]]] as const)("counts by %s", (by, want) =>
    expect(piecesOf(text("ab cd", `each ${by}:`, "  rotate 1deg")).map((l) => [l.words, (l.slot as { x: number }).x])).toEqual(want));

  it("works a line out for every unit", () => {
    const at = piecesOf(text("abc", "each letter stagger 1f:", "  rotate (($i + $n) * 1deg)", "  pos (100px * $t) rand(-50px, 50px)")).map(rest);
    expect(at.map((v) => [v.rotate, v.posX])).toEqual([[3, 0], [4, 50], [5, 100]]);
    expect(new Set(at.map((v) => v.posY)).size).toBe(3);
  });

  it("knows how much later each of them comes", () => {
    const tl = text("abc", "each letter stagger 2f from end:", "  opacity 0% -> 100% over 1f", "  rotate 0deg -> 9deg over 1f at (1f + $d)");
    expect(piecesOf(tl).map((l) => [l.start, l.tracks.rotate!.keys[0]!.f])).toEqual([[4, 9], [2, 5], [0, 1]]);
    expect(piecesOf(text("abc", "each letter spread 6f at 1f:", "  rotate 1deg")).map((l) => l.start)).toEqual([1, 4, 7]);
  });

  it("measures their times from their own start, and `end` is that of the text", () => {
    const [, b] = piecesOf(text("ab", "each letter stagger 3f:", "  rotate 0deg -> 5deg over 1f at 1f", "  scale 100% -> 0% over 2f at end-2f"));
    expect([b!.tracks.rotate!.keys.map((k) => k.f), b!.tracks.scaleX!.keys.map((k) => k.f)]).toEqual([[4, 5], [8, 10]]);
  });

  it("has each wiggle in its own way", () => {
    const seeds = piecesOf(text("abc", "each letter:", "  wiggle pos 4px 4px every 1s")).map((l) => l.tracks.posX!.moves![0]!.seed);
    expect(new Set(seeds).size).toBe(3);
  });

  it("keeps the lines of the whole on the whole", () => {
    const tl = text("ab", "pos 20px 30px", "scale 50%", "opacity 40%", "blur 3px", "shadow black 2px 0px 2px", "blend screen", "each letter:", "  blur 0px -> 9px over 2f");
    expect(layer(tl, "t")).toMatchObject({ blend: "screen", effects: [{ kind: "shadow" }] });
    expect(Object.keys(layer(tl, "t").tracks)).toEqual(["posX", "posY", "scaleX", "scaleY", "opacity", "blur"]);
    for (const l of piecesOf(tl)) expect([l.blend, l.effects, Object.keys(l.tracks)]).toEqual(["normal", [], ["blur"]]);
  });

  it("is a sheet, as the text in one piece is, for what is done to all of it, until a letter leaves its plane", () => {
    const isSheet = (...lines: string[]): boolean => layer(text("ab", "tilt 20deg 30deg", ...lines), "t").flat;
    const still = ["each letter:", "  rotate 0deg", "  tilt 0deg 0deg", "  pos 0px 9px 0px -> 0px 0px 0px"];
    for (const line of ["blur 3px", "shadow black 2px 0px 2px", "blend screen", "in wipe 3f", "in focus 3f"]) expect(isSheet(line, ...still), line).toBe(true);
    // The picture of it is made for nothing where nothing is done to it.
    expect(isSheet(...still)).toBe(false);
    for (const line of ["tilt 0deg 9deg", "tilt 9deg 0deg -> 0deg 0deg", "pos 0px 0px 40px -> 0px 0px 0px", "sway tilt 5deg 0deg every 2s"]) expect(isSheet("blur 3px", "each letter:", `  ${line}`), line).toBe(false);
    expect(isSheet("blur 3px", "in flip 3f by letter")).toBe(false);
    expect(isSheet("blur 3px", "in rise 3f by letter")).toBe(true);
  });

  it("turns and grows a letter about the middle of its own place", () => {
    const tl = text("ab", "pos 50px 50px", "each letter:", "  rotate 90deg", "  scale 200%");
    expect(["t.1", "t.2"].map((id) => middleOf(tl, id, 0))).toEqual([[20, 50], [80, 50]]);
  });

  it("paints a unit as the text, until it says so itself", () => {
    const red = [1, 0, 0, 1];
    const tl = text("ab", "color red", "stroke white 2px", "each letter stagger 2f:", "  color blue -> white over 2f");
    const plain = text("ab", "color red", "stroke white 2px", "each letter:", "  rotate 1deg");
    expect(piecesOf(plain).map((l) => l.fill)).toEqual([{ kind: "solid", color: red }, { kind: "solid", color: red }]);
    // The whole of the text is what a gradient over it would be laid over.
    expect(piecesOf(plain).map((l) => l.paintBox)).toEqual([{ x: 0, y: 0, w: 120, h: 120 }, { x: -60, y: 0, w: 120, h: 120 }]);
    expect(piecesOf(tl).map((l) => [l.colors.fill!.keys.map((k) => k.f), l.paintBox, l.stroke!.width])).toEqual([[[0, 2], null, 2], [[2, 4], null, 2]]);
  });

  it("is as large as all its words from the start, wherever they are", () => {
    const [moving, still] = [["each letter stagger 2f:", "  pos 0px 900px -> 0px 0px over 2f"], []].map((lines) => treeOf(text("ab cd", ...lines)));
    expect(moving!.measure(moving!.byId.get("t")!)).toEqual({ x: -150, y: -60, w: 300, h: 120 });
    expect(still!.measure(still!.byId.get("t")!)).toEqual({ x: -150, y: -60, w: 300, h: 120 });
  });

  it.each(["", "   ", "a", "\\n"])('copes with "%s"', (words) => {
    const tl = text(words, "each letter stagger 2f:", "  pos ($t * 10px) 0px -> 0px 0px over 3f");
    expect(JSON.stringify(tl)).not.toContain("NaN");
    expect(() => frameRecipe(tl, 3)).not.toThrow();
  });

  it("does not let units without a letter hide what is wrong", () => {
    expect(codesOf(source("", "each letter stagger 5px:", "  rotate 5px"))).toEqual(["E204 5:27", "E204 6:16"]);
  });

  it("counts units toward the limit", () =>
    expect(codesOf(scene(`repeat 200:\n    text "${"a".repeat(200)}":\n      each letter:\n        rotate 1deg`))[0]).toMatch(/^E209 /));
});

describe("a unit that is more than one layer", () => {
  it("is a group with its pieces, which stand where they did", () => {
    const tl = text("a *b* c\\nd", "em:", "  color red", "each line stagger 1f:", "  rotate 90deg");
    const [line, a, b, c, d] = piecesOf(tl);
    expect([line!, a!, b!, c!, d!].map((l) => [l.id, l.kind, l.parent, l.words, l.start])).toEqual([
      ["t.1", "group", "t", "a b c", 0], ["t.1:1", "text", "t.1", "a", 0], ["t.1:2", "text", "t.1", "b", 0], ["t.1:3", "text", "t.1", "c", 0], ["t.2", "text", "t", "d", 1],
    ]);
    // In the line, which is 300 px wide, from its own middle. All that turns is the line.
    expect([a!, b!, c!].map((l) => (l.slot as { x: number }).x)).toEqual([-120, 0, 120]);
    expect(piecesOf(tl).map((l) => rest(l).rotate)).toEqual([90, 0, 0, 0, 90]);
    expect(b!.fill).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
  });

  it("stands in the text as it does without units", () => {
    for (const lines of [[], ["align left", "anchor 0% 100%", "tracking -7px", "leading 90%"], ["wrap 200px"]]) {
      const [one, many] = [[], ["each line:", "  scale 100%"]].map((units) => text("ab *cd* ef\\n*gh*", ...lines, "em:", "  size 150px", ...units));
      const at = (tl: Timeline): unknown[] => piecesOf(tl).filter((l) => l.kind === "text").map((l) => [l.words, middleOf(tl, l.id, 0)]);
      expect(at(many!), lines.join()).toEqual(at(one!));
    }
  });

  it("is so too when it is too large for one picture", () => {
    const tl = text(`${"word ".repeat(40).trim()}`, "each line:", "  rotate 1deg");
    expect(piecesOf(tl)[0]).toMatchObject({ id: "t.1", kind: "group" });
    expect(piecesOf(tl).length).toBeGreaterThan(3);
  });
});

describe("a line in em", () => {
  it("lets a marked word have a line of its own, at its turn", () => {
    const [a, b] = piecesOf(text("a *b*", "each word stagger 3f:", "  opacity 0% -> 100% over 2f", "  rotate 5deg", "em:", "  opacity 40%"));
    expect([a!.tracks.opacity!.keys.length, b!.tracks.opacity!.keys.length, b!.start]).toEqual([2, 1, 3]);
    // Of what em says nothing the units' line stands.
    expect([a!, b!].map((l) => rest(l).rotate)).toEqual([5, 5]);
  });

  it("moves only the marked word when the text has no units", () => {
    expect(piecesOf(text("a *b* c", "em:", "  rotate 9deg")).map((l) => [l.words, rest(l).rotate])).toEqual([["a", 0], ["b", 9], ["c", 0]]);
  });

  it("is worked out for each of the marked", () => {
    const tl = text("*a* b *c*", "em:", "  pos rand(-90px, 90px) 0px", "  color mix(red, blue, rand(0%, 100%))");
    const [a, , c] = piecesOf(tl);
    expect(rest(a!).posX).not.toBe(rest(c!).posX);
    expect(JSON.stringify(a!.fill)).not.toBe(JSON.stringify(c!.fill));
    const units = piecesOf(text("a *b* *c*", "each word stagger 1f:", "  rotate 1deg", "em:", "  rotate ($i * 10deg)"));
    expect(units.map((l) => rest(l).rotate)).toEqual([1, 10, 20]);
  });

  it("counts with the units, and without them has what a loop around the text gives", () => {
    const loop = (...lines: string[]): Timeline => compileOk(scene(`repeat 2:  #r\n    text "a *b*":  #t\n${lines.map((l) => `      ${l}\n`).join("")}`));
    const turns = (tl: Timeline): unknown[] => ["r.1.t", "r.2.t"].map((id) => piecesOf(tl, id).map((l) => rest(l).rotate));
    expect(turns(loop("em:", "  rotate ($i * 10deg + 1deg)"))).toEqual([[0, 1], [0, 11]]);
    expect(turns(loop("em:", "  rotate ($i * 10deg + 1deg)", "each word:", "  scale 50%"))).toEqual([[0, 11], [0, 11]]);
    expect(said(source("a *b*", "em:", "  rotate ($i * 1deg)"))[0]).toMatch(/^E201 t\.vs:6:17 .*given by a loop/);
  });

  it("goes for the marked part of a unit that is not marked as a whole", () => {
    const tl = text("a *b*\\nc", "each line stagger 4f:", "  opacity 0% -> 100% over 2f", "em:", "  rotate 0deg -> 9deg over 2f at 1f");
    expect(piecesOf(tl).map((l) => [l.id, Object.keys(l.tracks)])).toEqual([["t.1", ["opacity"]], ["t.1:1", []], ["t.1:2", ["rotate"]], ["t.2", ["opacity"]]]);
  });

  it("goes for a marked word with a comma as for the word", () => {
    const tl = text("a *b*, c", "each word:", "  rotate 1deg", "em:", "  color red", "  rotate 9deg");
    expect(piecesOf(tl).map((l) => [l.id, l.words, rest(l).rotate])).toEqual([["t.1", "a", 1], ["t.2", "b,", 9], ["t.2:1", "b", 0], ["t.2:2", ",", 0], ["t.3", "c", 1]]);
    expect(layer(tl, "t.2:2").fill).toEqual({ kind: "solid", color: [1, 1, 1, 1] });
  });
});

describe("units in parts, styles and loops", () => {
  const piece = (top: string, body: string): string => `project "t" 100x100 @10\n${top}scene s for 1s:\n  ${body}\n`;

  it("count for themselves, and take the names around them", () => {
    const tl = compileOk(piece("", 'repeat 2 as k:  #r\n    text "ab":  #t\n      each letter:\n        rotate ($i * 1deg + $k * 10deg)'));
    expect(["r.1.t", "r.2.t"].map((id) => piecesOf(tl, id).map((l) => [l.id, rest(l).rotate]))).toEqual([[["r.1.t.1", 0], ["r.1.t.2", 1]], [["r.2.t.1", 10], ["r.2.t.2", 11]]]);
  });

  it("can stand in a style, which gives way to what the text has itself", () => {
    const style = "def fly(far, gap=1f):\n  each letter stagger gap:\n    pos 0px far -> 0px 0px over 2f\n";
    const [a, b] = piecesOf(compileOk(piece(style, 'text "ab":  #t\n    use fly(40px, 2f)')));
    expect([a!.tracks.posY!.keys[0]!.v, b!.start]).toEqual([40, 2]);
    expect(piecesOf(compileOk(piece(style, 'text "ab c":  #t\n    use fly(40px)\n    each word:\n      rotate 3deg'))).map((l) => [l.words, Object.keys(l.tracks)])).toEqual([["ab", ["rotate"]], ["c", ["rotate"]]]);
  });

  it("can use a style for their own lines", () => {
    const tl = compileOk(piece("def dim(o):\n  opacity (($i + 1) * o)\n  rotate 4deg\n", 'text "ab":  #t\n    each letter:\n      use dim(20%)\n      rotate 7deg'));
    expect(piecesOf(tl).map((l) => [rest(l).opacity, rest(l).rotate])).toEqual([[0.2, 7], [0.4, 7]]);
  });

  it("give a style the same values for every letter, and say so", () =>
    expect(said(piece("def dim(o):\n  opacity o\n", 'text "ab":\n    each letter:\n      use dim(($i + 1) * 20%)'))).toEqual([expect.stringMatching(/^E201 t\.vs:7:16 .*the same for all of them.*in the lines of "dim"/)]));

  it("have other numbers in each copy of the text, and the same ones each time", () => {
    const script = piece("", 'repeat 2:  #r\n    text "ab":  #t\n      each letter:\n        pos rand(0px, 99px) 0px');
    const at = (): number[] => ["r.1.t", "r.2.t"].flatMap((id) => piecesOf(compileOk(script), id).map((l) => rest(l).posX!));
    expect(new Set(at()).size).toBe(4);
    expect(at()).toEqual(at());
  });

  it("use what they name", () => {
    expect(codesOf(piece("let far = 5px\nlet wait = 1f\npalette tint red\n", 'text "ab":\n    each letter stagger wait:\n      pos (far * 2) 0px\n      color tint'))).toEqual([]);
  });

  it("have the line of the letters they are, and names for the lines under it", () => {
    const tl = compileOk(source("a *b*", "each word stagger 2f:  #come", "  rotate ($i * 5deg)  #turn", "em:", "  scale 50%"));
    expect(["t", "t.1", "t.2", "come", "turn"].map((id) => tl.statements[id]!.line)).toEqual([3, 5, 7, 5, 6]);
    expect(tl.statements["t.2"]).toMatchObject({ start: 2, end: 10 });
  });
});

describe("what is wrong with units", () => {
  it.each([
    [["each letter:", "  rotate 1deg", "each word:", "  rotate 2deg"], "E110 7:7", /line 5.*one kind/],
    [["each letter:", "  size 40px"], "E212 6:9", /about the whole text.*"each letter".*pos, scale/],
    [["each word:", "  wrap 40px"], "E212 6:9", /"each word"/],
    [["each letter:", "  shadow black 1px 1px 1px"], "E212 6:9", /whole text/],
    [["each letter:", "  wiggle size 4px every 1s"], "E212 6:16", /whole text/],
    [["each letter:", "  opacty 40%"], "E202 6:9", /opacity/],
    [["each letter:", "  radius 40px"], "E212 6:9", /does not apply to a text/],
    [["each letter:", "  rect 4 4"], "E110 6:9", /only a group, a panel or a layout/],
    [["each letter:", "  each word:", "    rotate 1deg"], "E110 6:9", /one kind/],
    [["each letter:", "  em:", "    color red"], "E110 6:9", /directly under a text/],
    [["each letter stagger 5f:", "  rotate 1deg"], "E302 5:19", /letter 3 of 5.*10 frames/],
    [["each letter stagger -1f:", "  rotate 1deg"], "E209 5:27", /zero or more/],
    [["each letter for 3f:", "  rotate 1deg"], "E110 5:19", /as long as the text/],
    [["each letters:", "  rotate 1deg"], "E110 5:12", /"letter", "word" or "line"/],
    [["each letter", "  rotate 1deg"], "E110 5:18", /":"/],
    [["each letter:", "  rotate 0deg -> 4deg over 3f", "  rotate 9deg"], "E305 7:9", /line 6/],
    [["each letter:", "  rotate 0deg -> 4deg over 3f at 12f"], "E302 6:40", /10 frames/],
  ] as const)("%j is %s", (lines, code, message) => {
    const found = said(source("ab cde", ...lines));
    expect(found).toHaveLength(1);
    expect(codesOf(source("ab cde", ...lines))).toEqual([code]);
    expect(found[0]).toMatch(message);
  });

  it("is said of letters where there are none", () => {
    expect(said(scene("rect 4 4:\n    each letter:\n      rotate 1deg"))[0]).toMatch(/^E110 t\.vs:4:7 .*directly under a text/);
    expect(said('project "t" 100x100 @10\ndef a:\n  each letter:\n    rotate 1deg\nscene s for 1s:\n  rect 4 4:\n    use a\n')).toEqual([expect.stringMatching(/^E212 t\.vs:3:3 .*"each letter".*this is a rect/)]);
  });

  it("is said once, however many letters it is wrong for", () => {
    expect(said(source("abcd", "each letter:", "  rotate 5px"))).toEqual([expect.stringMatching(/^E204 t\.vs:6:16 /)]);
    expect(said(scene('repeat 2:\n    text "abcd":\n      each letter:\n        rotate 5px')).map((m) => m.includes("in copy"))).toEqual([false]);
  });
});

describe("a line for units as it is written", () => {
  it("has its words in one order, and comes back as it was", () => {
    const untidy = source("ab", "each  letter   at 2f spread 6f from center :  #come  # one by one", "  pos  5  0 -> 0 0 over 3f", "  # then", "  sway rotate 3 every 1s");
    const tidy = format(untidy, "t.vs");
    expect(tidy).toContain("    each letter spread 6f from center at 2f:  #come  # one by one\n      pos 5px 0px -> 0px 0px over 3f\n      # then\n      sway rotate 3deg every 1s\n");
    expect(format(tidy, "t.vs")).toBe(tidy);
  });

  it("is a loop when a list follows", () => {
    const [loop] = parse(scene('each letter in "a", "b":\n    text letter'), "t.vs").ast.body.flatMap((s) => (s.kind === "scene" ? s.body : []));
    expect(loop).toMatchObject({ kind: "each", names: ["letter"] });
    expect(compileOk(scene('each word, line in "a" 1, "b" 2:\n    text word')).layers.map((l) => l.words)).toEqual([null, "a", null, "b"]);
  });
});

it("moves through the frames as its tracks say", () => {
  const tl = text("ab", "each letter stagger 2f:", "  pos 0px 40px -> 0px 0px ease linear over 4f");
  expect([2, 4, 6].map((f) => evalTrack(layer(tl, "t.2").tracks.posY, f, 0))).toEqual([40, 20, 0]);
  expect(frameRecipe(tl, 1).picture.layers.map((l) => l.id)).toEqual(["t.1"]);
  expect(frameRecipe(tl, 2).picture.layers.map((l) => l.id)).toEqual(["t.1", "t.2"]);
});
