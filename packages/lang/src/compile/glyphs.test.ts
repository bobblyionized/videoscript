/**
 * Texts from the script to the timeline: what box each has, where its letters
 * stand, and what is said about what cannot be drawn. The fonts are boxes 0.6
 * of the size wide, so that every number can be worked out in the head; where
 * it matters which letters a font has, they are the bundled ones.
 */
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { formatDiagnostic } from "../diagnostics.js";
import { explainAt } from "../explain.js";
import { format } from "../fmt.js";
import { boxFonts } from "../fonts/boxes.js";
import type { FontBook } from "../fonts/types.js";
import { bundledFonts } from "../node/fonts.js";
import { codesOf, compileOk, strokeOf } from "../testing.js";
import { mixColor } from "../timeline/color.js";
import type { Layer, Paint, ShapeSpec, Timeline } from "../timeline/ir.js";
import { transformPoint } from "../timeline/mat.js";
import { layersAt, shapeBox } from "../timeline/placement.js";
import { frameRecipe } from "../timeline/recipe.js";
import { compile } from "./compile.js";
import { LETTER_LINE } from "./paints.js";

const real = bundledFonts(fileURLToPath(new URL("../../../engine/assets/fonts", import.meta.url)));

const scene = (body: string): string => `project "t" 1080x1920 @30\nscene s for 1s:\n  ${body}\n`;
const WHITE: Paint = { kind: "solid", color: [1, 1, 1, 1] };
const RED: Paint = { kind: "solid", color: [1, 0, 0, 1] };

type Glyphs = Extract<ShapeSpec, { kind: "glyphs" }>;
const glyphsOf = (layer: Layer): Glyphs => {
  if (layer.shape?.kind !== "glyphs") throw new Error(`${layer.id} has no letters`);
  return layer.shape;
};
const shapeOf = (body: string, fonts?: FontBook): Glyphs => glyphsOf(compileOk(scene(body), fonts && { fonts }).layers[0]!);
const messagesOf = (text: string, fonts: FontBook = boxFonts()): string[] => compile({ file: "t.vs", text, sources: {}, fonts }).diagnostics.map(formatDiagnostic);
const piecesOf = (tl: Timeline, id: string): Layer[] => tl.layers.filter((l) => l.of === id);
/** The letter behind a key of the box font: its number is the character's. */
const charOf = (key: string): string => String.fromCodePoint(Number(key.split(":")[2]));

/** The lines of a text in one layer, read off where its letters stand. */
function linesOf(body: string): string[] {
  const { glyphs, size } = shapeOf(body);
  const lines = new Map<number, { x: number; char: string }[]>();
  for (const { g, x, y } of glyphs) lines.set(y, [...(lines.get(y) ?? []), { x, char: charOf(g) }]);
  return [...lines].sort(([a], [b]) => a - b).map(([, letters]) => letters.map(({ x, char }, i) => (i > 0 && x - letters[i - 1]!.x > 0.9 * size ? ` ${char}` : char)).join(""));
}

describe("the box of a text", () => {
  it("knows a text's box", () => expect(shapeOf('text "abc":\n    size 100px')).toMatchObject({ kind: "glyphs", w: 180, h: 120 }));
  it("adds tracking between letters only", () => expect(shapeOf('text "abc":\n    size 100px\n    tracking 10px').w).toBe(200));
  it("wraps as evenly as it can", () => expect(linesOf('text "aa bb cc dd":\n    size 10px\n    wrap 50px')).toEqual(["aa bb", "cc dd"]));
  it("never breaks a word", () => expect(linesOf('text "aaaaaaaa bb":\n    size 10px\n    wrap 20px')).toEqual(["aaaaaaaa", "bb"]));
  it("fits a line to a width", () => expect(shapeOf('text "abc":\n    fit 360px')).toMatchObject({ w: 360, size: 200 }));

  it("takes a wrap and a fit in percent of the frame's width", () => {
    expect(shapeOf('text "abc":\n    fit 50%').w).toBe(540);
    expect(linesOf('text "aaaa bbbb cccc":\n    size 100px\n    wrap 50%')).toEqual(["aaaa bbbb", "cccc"]);
  });

  it("fits the longest of the lines that wrapping at its own size gives", () => {
    const shape = shapeOf('text "aa bb cc dd":\n    size 10px\n    wrap 50px\n    fit 300px');
    expect(shape).toMatchObject({ w: 300, h: 240, size: 100 });
  });

  it("has lines as high as leading says", () => {
    expect(shapeOf('text "a\\nb":\n    size 100px').h).toBe(240);
    expect(shapeOf('text "a\\nb":\n    size 100px\n    leading 90%').h).toBe(180);
    expect(shapeOf('text "a\\nb":\n    size 100px\n    leading 0.9').h).toBe(180);
  });

  it("asks the font for figures of one width", () => {
    const ones = (figures: string): number => shapeOf(`text "1111":\n    size 100px\n    figures ${figures}`, real).w;
    const zeros = (figures: string): number => shapeOf(`text "0000":\n    size 100px\n    figures ${figures}`, real).w;
    expect(zeros("tabular")).toBe(ones("tabular"));
    expect(zeros("normal")).not.toBe(ones("normal"));
    expect(shapeOf('text "1111":\n    size 100px', real).w).toBe(ones("normal"));
  });

  it("stands with its anchor at its pos", () => {
    const tl = compileOk(scene('text "abc":\n    size 100px\n    pos 500px 700px\n    anchor 0% 50%'));
    const { model, width, height } = frameRecipe(tl, 0).picture.layers[0]!;
    expect([width, height]).toEqual([180, 120]);
    expect(transformPoint(model, [0, 60, 0])).toEqual([500, 700, 0]);
  });

  it("puts the letters where align says, inside the longest line", () => {
    const starts = (align: string): number[] => shapeOf(`text "aaaa\\nb":\n    size 100px\n    align ${align}`).glyphs.map((g) => g.x);
    expect(starts("left")).toEqual([0, 60, 120, 180, 0]);
    expect(starts("center")).toEqual([0, 60, 120, 180, 90]);
    expect(starts("right")).toEqual([0, 60, 120, 180, 180]);
  });
});

describe("a text as a layer", () => {
  it("is one layer with its letters, its words and its paints", () => {
    const tl = compileOk(scene('text "a b":  #t\n    size 100px\n    color red\n    stroke white 4px'));
    expect(tl.layers).toHaveLength(1);
    expect(tl.layers[0]).toMatchObject({ id: "t", kind: "text", of: null, words: "a b", fill: RED, stroke: strokeOf([1, 1, 1, 1], 4, LETTER_LINE), slot: null });
    // Nothing is drawn for a space, so nothing is said of it. The baseline is where the capitals of the line are in its middle: 0.9 of the size down.
    expect(glyphsOf(tl.layers[0]!).glyphs).toEqual([{ g: "Inter:700:97:00000000", x: 0, y: 90 }, { g: "Inter:700:98:00000000", x: 120, y: 90 }]);
    expect(tl.layers[0]).not.toHaveProperty("text");
  });

  it("is written as it was before anything is said of it", () => {
    const tl = compileOk(scene('text "a"'));
    expect(tl.layers[0]).toMatchObject({ kind: "text", fill: WHITE, stroke: null });
    expect(glyphsOf(tl.layers[0]!)).toMatchObject({ size: 153.6 });
    expect(glyphsOf(tl.layers[0]!).glyphs[0]!.g).toBe("Inter:700:97:00000000");
  });

  it("puts each outline in the timeline once, and every letter names one that is there", () => {
    const tl = compileOk(scene('text "Hello, hello!":\n    size 100px\n  text "Hello":\n    font "Anton"'), { fonts: real });
    const named = tl.layers.flatMap((l) => glyphsOf(l).glyphs.map((g) => g.g));
    expect(new Set(named)).toEqual(new Set(Object.keys(tl.glyphs)));
    expect(named.length).toBe(17); // the space has no outline
    for (const [key, d] of Object.entries(tl.glyphs)) {
      expect(key).toMatch(/^(Inter|Anton):\d+:\d+:[0-9a-f]{8}$/);
      expect(d).toMatch(/^M/);
    }
    expect(frameRecipe(tl, 0).glyphs).toBe(tl.glyphs);
  });

  it("has a box that shapeBox and the frame agree on", () => {
    const tl = compileOk(scene('text "abc":\n    size 100px'));
    expect(shapeBox(tl.layers[0]!.shape!)).toEqual({ w: 180, h: 120 });
    expect(layersAt(tl, 0).box(tl.layers[0]!)).toMatchObject({ width: 180, height: 120 });
  });

  it("takes its words from a let", () => {
    const tl = compileOk('project "t" 1080x1920 @30\nlet word = "abc"\nscene s for 1s:\n  text word:\n    size 100px\n');
    expect(tl.layers[0]).toMatchObject({ words: "abc", shape: { w: 180 } });
  });

  it("gives an unknown font's text the default one, so that the rest is still checked", () => {
    expect(codesOf(scene('text "a":\n    font "Nope"\n    size 5deg'))).toEqual(["E208 4:10", "E204 5:10"]);
  });

  it("says so when there is no font at all, and does not throw", () => {
    expect(codesOf(scene('text "a"'), { fonts: boxFonts([]) })).toEqual(["E208 3:3"]);
    expect(codesOf(scene("rect 10 10"), { fonts: boxFonts([]) })).toEqual([]);
  });
});

describe("one word in another face", () => {
  it("sets one word in another face", () => {
    const tl = compileOk(scene('text "a *b* c":  #t\n    em:\n      color red'));
    const parts = tl.layers.filter((l) => l.of === "t");
    expect(parts.map((l) => l.words)).toEqual(["a", "b", "c"]);
    expect(parts.map((l) => l.fill)).toEqual([WHITE, RED, WHITE]);
  });

  it("is a group with the whole text's words, and its pieces have their places in it", () => {
    const tl = compileOk(scene('text "a *b* c":  #t\n    size 100px\n    pos 500px 700px\n    anchor 0% 50%\n    em:\n      color red'));
    const [whole, ...parts] = tl.layers;
    expect(whole).toMatchObject({ id: "t", kind: "group", of: null, words: "a b c", shape: null, fill: null });
    expect(parts.map((l) => [l.id, l.parent, l.of, l.kind])).toEqual([["t:1", "t", "t", "text"], ["t:2", "t", "t", "text"], ["t:3", "t", "t", "text"]]);
    // Five letters wide with the spaces: 300. From the anchor at its left, the middles of the letters are at 30, 150 and 270.
    expect(parts.map((l) => l.slot)).toEqual([{ x: 30, y: 0, z: 0, rotate: 0 }, { x: 150, y: 0, z: 0, rotate: 0 }, { x: 270, y: 0, z: 0, rotate: 0 }]);
    expect(parts.map((l) => shapeBox(l.shape!))).toEqual([{ w: 60, h: 120 }, { w: 60, h: 120 }, { w: 60, h: 120 }]);
    expect(parts.map((l) => glyphsOf(l).at)).toEqual([{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 240, y: 0 }]);
    const corners = frameRecipe(tl, 0).picture.layers.map((l) => transformPoint(l.model, [0, 0, 0]));
    expect(corners).toEqual([[500, 640, 0], [620, 640, 0], [740, 640, 0]]);
  });

  it("stands where it would without the marks when only its colour is another", () => {
    const at = (body: string): number[][] => {
      const tl = compileOk(scene(body), { fonts: real });
      return frameRecipe(tl, 0).picture.layers.flatMap((l) => glyphsOf(tl.layers.find((x) => x.id === l.id)!).glyphs.map((g) => transformPoint(l.model, [g.x, g.y, 0]).map((v) => Math.round(v * 100) / 100)));
    };
    expect(at('text "We *need* it, AVA\\nor *two\\nlines*":\n    em:\n      color red')).toEqual(at('text "We need it, AVA\\nor two\\nlines"'));
  });

  it("has a font, a size, a weight, a colour, a stroke, tracking and figures of its own, and the rest from its text", () => {
    const tl = compileOk(scene([
      'text "a *bb* c":  #t', '  size 100px', "  weight 400", "  stroke red 2px", "  shadow #00000080 10px 0px 4px", "  blend add",
      "  em:", '    font "Anton"', "    size 200px", "    weight 900", "    color red", "    stroke white 6px", "    tracking 10px", "    figures tabular",
    ].join("\n  ")));
    const [a, b] = piecesOf(tl, "t");
    expect(a).toMatchObject({ fill: WHITE, stroke: { color: [1, 0, 0, 1], width: 2 }, shape: { size: 100 } });
    expect(glyphsOf(a!).glyphs[0]!.g).toMatch(/^Inter:400:/);
    expect(b).toMatchObject({ fill: RED, stroke: { color: [1, 1, 1, 1], width: 6 }, shape: { size: 200, w: 250 } });
    expect(glyphsOf(b!).glyphs[0]!.g).toMatch(/^Anton:900:/);
    expect(piecesOf(compileOk(scene('text "a *b*":  #t\n    stroke red 2px\n    em:\n      stroke none')), "t").map((l) => l.stroke?.width ?? null)).toEqual([2, null]);
  });

  it("has its effects, its blur and its blend on the whole and none on its pieces", () => {
    const tl = compileOk(scene('text "ab *cd*":  #t\n    shadow #00000080 10px 0px 4px\n    blend screen\n    em:\n      color red'));
    expect(tl.layers[0]).toMatchObject({ id: "t", kind: "group", blend: "screen", effects: [{ kind: "shadow", values: [10, 0, 4] }] });
    expect(piecesOf(tl, "t").map(({ blend, effects }) => ({ blend, effects }))).toEqual([{ blend: "normal", effects: [] }, { blend: "normal", effects: [] }]);
    // One picture, laid down once; the letters are in it, on nothing and without a shadow of their own.
    const [drawn, ...others] = frameRecipe(tl, 0).picture.layers;
    expect(others).toEqual([]);
    expect(drawn).toMatchObject({ id: "t", kind: "picture", blend: "screen", effects: [{ kind: "shadow" }] });
    expect(drawn!.picture!.layers.map(({ id, blend, effects }) => ({ id, blend, effects }))).toEqual([{ id: "t:1", blend: "normal", effects: [] }, { id: "t:2", blend: "normal", effects: [] }]);

    // What changes over time, and a mask, are the whole's as well.
    const more = compileOk(scene('text "ab *cd*":  #t\n    glow 40px 0% -> 40px 100% over 0.5s\n    blur 0px -> 20px over 0.5s\n    mask hole\n    em:\n      color red\n  ellipse 50 50  #hole'));
    expect(more.layers[0]).toMatchObject({ id: "t", mask: { layer: "hole" }, effects: [{ kind: "glow" }] });
    expect(more.layers[0]!.tracks.blur).toBeDefined();
    for (const piece of piecesOf(more, "t")) expect(piece).toMatchObject({ effects: [], mask: null, tracks: {} });
    // And so are those of a text that is in pieces only because it is long.
    const long = compileOk(scene(`text "${"word ".repeat(40).trim()}":  #t\n    size 160px\n    glow 40px`));
    expect(long.layers[0]).toMatchObject({ kind: "group", effects: [{ kind: "glow" }] });
    for (const piece of piecesOf(long, "t")) expect(piece.effects).toEqual([]);
  });

  it("looks, before anything moves, as the text in one layer does", () => {
    /** Every letter: its outline, its size, and where in the world its outline begins. */
    const letters = (tl: Timeline): unknown[] => frameRecipe(tl, 0).picture.layers.flatMap((l) => (l.shape as Glyphs).glyphs.map((g) => [g.g, (l.shape as Glyphs).size, ...transformPoint(l.model, [g.x, g.y, 0]).map((v) => Math.round(v * 1e6) / 1e6)]));
    const words = "We need AVA,\\nor *3.14* Tolstoys\\nTo (fi) *Wa*ve";
    for (const more of [[], ["tracking -8px"], ["tracking 12px", "align left"], ["align right", "anchor 0% 100%", "leading 90%"], ["wrap 500px", "pos 333.333px 77.7px"], ["fit 700px", 'font "Instrument Serif"'], ["figures tabular", 'font "JetBrains Mono"']]) {
      const lines = ["size 120px", ...more].map((line) => `\n    ${line}`).join("");
      const one = compileOk(scene(`text "${words.replaceAll("*", "")}":${lines}`), { fonts: real });
      // Marked, and no different.
      const pieces = compileOk(scene(`text "${words}":${lines}\n    em:\n      color white`), { fonts: real });
      expect(one.layers).toHaveLength(1);
      expect(pieces.layers.length, lines).toBeGreaterThan(4);
      expect(letters(pieces), lines).toEqual(letters(one));
    }
  });

  it("has one paint over the whole text, and one of its own on a word with a colour of its own", () => {
    const tl = compileOk(scene('text "a *b*\\nc *d*":  #t\n    size 100px\n    em:\n      weight 900'));
    // Three letters wide and two lines high; the box is measured from the left and the top of the piece's own.
    expect(piecesOf(tl, "t").map((l) => l.paintBox)).toEqual([
      { x: 0, y: 0, w: 180, h: 240 }, { x: -120, y: 0, w: 180, h: 240 }, { x: 0, y: -120, w: 180, h: 240 }, { x: -120, y: -120, w: 180, h: 240 },
    ]);
    expect(frameRecipe(tl, 0).picture.layers.map((l) => l.paintBox)).toEqual(piecesOf(tl, "t").map((l) => l.paintBox));
    expect(tl.layers[0]!.paintBox).toBeNull();
    const own = compileOk(scene('text "a *b*":  #t\n    size 100px\n    em:\n      color red'));
    expect(piecesOf(own, "t").map((l) => l.paintBox)).toEqual([{ x: 0, y: 0, w: 180, h: 120 }, null]);
    expect(compileOk(scene('text "a"')).layers[0]!.paintBox).toBeNull();
  });

  it("moves as one text", () => {
    const tl = compileOk(scene('text "a *b*":  #t\n    size 100px\n    pos 0px 0px -> 100px 0px\n    opacity 50%\n    motionblur off\n    em:\n      color red'));
    expect(Object.keys(tl.layers[0]!.tracks)).toEqual(["posX", "posY", "opacity"]);
    expect(piecesOf(tl, "t").map((l) => l.tracks)).toEqual([{}, {}]);
    expect(piecesOf(tl, "t").map((l) => l.motionBlur)).toEqual([false, false]);
    expect(frameRecipe(tl, 0).picture.layers.map((l) => l.opacity)).toEqual([0.5, 0.5]);
  });

  it("goes from star to star, and only next to a letter", () => {
    const words = (text: string): (string | null)[] => {
      const tl = compileOk(scene(`text "${text}":  #t\n    em:\n      color red`));
      const pieces = piecesOf(tl, "t");
      return pieces.length === 0 ? tl.layers.map((l) => l.words) : pieces.map((l) => `${l.fill?.kind === "solid" && (l.fill.color as number[])[1] === 0 ? "+" : ""}${l.words}`);
    };
    expect(words("*a*")).toEqual(["+a"]);
    expect(words("*a* *b*")).toEqual(["+a", "+b"]);
    expect(words("un*believ*able")).toEqual(["un", "+believ", "able"]);
    expect(words("*two words* here")).toEqual(["+two words", "here"]);
    expect(words("2 * 3 * *4*")).toEqual(["2 * 3 *", "+4"]);
    expect(words("*a* costs 5*")).toEqual(["+a", "costs 5*"]);
    expect(words("** *a*")).toEqual(["**", "+a"]);
  });

  it("leaves the stars of a text without the block alone", () => {
    const tl = compileOk(scene('text "a *b* c"'));
    expect(tl.layers.map((l) => l.words)).toEqual(["a *b* c"]);
  });

  it("says when no word is marked", () => {
    expect(messagesOf(scene('text "a b":\n    em:\n      color red'))).toEqual([expect.stringMatching(/^W401 t\.vs:4:5 .*\*/)]);
  });

  it("gives a piece the line of the statement that made it look as it does", () => {
    const tl = compileOk(scene('text "a *b*":  #t\n    em:  #marked\n      color red'));
    expect([tl.statements.t!.line, tl.statements["t:1"]!.line, tl.statements["t:2"]!.line, tl.statements.marked!.line]).toEqual([3, 3, 4, 4]);
  });

  it("takes what belongs to the whole text under the text only", () => {
    const code = (line: string): string[] => messagesOf(scene(`text "a *b*":\n    em:\n      ${line}`));
    for (const line of ["align left", "wrap 40px", "fit 40px", "leading 100%", "anchor 0% 0%", "blend screen", "motionblur off", "shadow red 1px 1px 1px"]) {
      expect(code(line), line).toEqual([expect.stringMatching(/^E212 t\.vs:5:7 .*whole text/)]);
    }
    expect(code("radius 4px")).toEqual([expect.stringMatching(/^E212 /)]);
    expect(code("colr red")).toEqual([expect.stringMatching(/^E202 .*did you mean "color"/)]);
    expect(code('font "Inter" -> "Anton"')).toEqual([expect.stringMatching(/^E212 .*cannot change over time/)]);
    // What a marked word can do by itself is no longer about the whole text; to what cannot move there is nothing to add.
    for (const line of ["pos 1px 1px", "opacity 50%", "wiggle rotate 3deg every 1s", "sway pos 3px 0px every 1s"]) expect(code(line), line).toEqual([]);
    for (const line of ["wiggle size 3px every 1s", "sway tracking 3px every 1s"]) expect(code(line), line).toEqual([expect.stringMatching(/^E212 t\.vs:5:\d+ .*whole text/)]);
    expect(messagesOf(scene('text "a *b*":\n    em:\n      color red\n      color white'))).toEqual([expect.stringMatching(/^E305 t\.vs:6:7 .*line 5/)]);
    expect(messagesOf(scene('text "a *b*":\n    em:\n      color red\n    em:\n      color white'))).toEqual([expect.stringMatching(/^E305 t\.vs:6:5 .*line 4/)]);
  });
});

describe("the colours of a text that change", () => {
  const BLUE: Paint = { kind: "solid", color: [0, 0, 1, 1] };
  /** What the pieces of the text `t` are filled with on a frame, and the widths of their strokes. */
  const seen = (tl: Timeline, frame: number): [string, unknown, number | null][] =>
    frameRecipe(tl, frame).picture.layers.filter((l) => l.id.startsWith("t")).map((l) => [l.id, l.fill?.kind === "solid" ? l.fill.color : l.fill, l.stroke?.width ?? null]);
  const [white, red, blue] = [WHITE, RED, BLUE].map((p) => (p as { color: unknown }).color);

  it("change in every piece, and in the marked words as their em says", () => {
    const tl = compileOk(scene([
      'text "a *b* c":  #t', "  color red -> #0000ff over 10f ease linear", "  stroke white 0px -> white 8px over 10f ease linear",
      "  em:", "    color #0000ff -> red over 5f ease linear at 10f",
    ].join("\n  ")));
    expect(seen(tl, 0)).toEqual([["t:1", red, 0], ["t:2", blue, 0], ["t:3", red, 0]]);
    expect(seen(tl, 10)).toEqual([["t:1", blue, 8], ["t:2", blue, 8], ["t:3", blue, 8]]);
    expect(seen(tl, 15)).toEqual([["t:1", blue, 8], ["t:2", red, 8], ["t:3", blue, 8]]);
    // The group has none of it: it is not drawn.
    expect(tl.layers[0]).toMatchObject({ id: "t", kind: "group", tracks: {}, colors: {}, fill: null, stroke: null });
  });

  it("leave a marked word as the others are until its own line begins", () => {
    const tl = compileOk(scene('text "a *b*":  #t\n    color #0000ff\n    stroke white 2px\n    em:\n      color red at 6f\n      stroke red 4px at 6f'));
    expect(seen(tl, 5)).toEqual([["t:1", blue, 2], ["t:2", blue, 2]]);
    expect(seen(tl, 6)).toEqual([["t:1", blue, 2], ["t:2", red, 4]]);
    expect(seen(compileOk(scene('text "a *b*":  #t\n    em:\n      color red at 6f')), 5)).toEqual([["t:1", white, null], ["t:2", white, null]]);
  });

  it("have one shadow for the whole text, which can change too", () => {
    const tl = compileOk(scene('text "a *b*":  #t\n    shadow black 0px 0px 0px -> #0000ff 20px 0px 10px over 10f ease linear\n    em:\n      color red'));
    const { layers } = frameRecipe(tl, 5).picture;
    expect(layers.map((l) => [l.id, l.kind, l.effects.map((e) => [e.kind, e.values])])).toEqual([["t", "picture", [["shadow", [10, 0, 5]]]]]);
    expect(layers[0]!.effects[0]!.colors).toEqual([mixColor([0, 0, 0, 1], [0, 0, 1, 1], 0.5)]);
    expect(layers[0]!.picture!.layers.map((l) => [l.id, l.fill, l.effects])).toEqual([["t:1", WHITE, []], ["t:2", RED, []]]);
  });

  it("follow the palette in one layer and in several, by their colour and their stroke", () => {
    const text = (em: string): string => `project "t" 1080x1920 @30\npalette tint red, edge white\nscene s for 1s:\n  palette tint #0000ff, edge red at 9f\n  text "a *b* c":  #t\n    color tint\n    stroke edge 2px\n${em}`;
    for (const [em, pieces] of [["", 1], ["    em:\n      weight 900\n", 3], ["    em:\n      color mix(tint, tint, 50%)\n", 3]] as const) {
      const tl = compileOk(text(em));
      const paints = (frame: number): unknown[] => frameRecipe(tl, frame).picture.layers.map((l) => [l.fill, l.stroke!.color]);
      expect(paints(8), em).toEqual(Array.from({ length: pieces }, () => [RED, white]));
      expect(paints(9), em).toEqual(Array.from({ length: pieces }, () => [BLUE, red]));
    }
  });

  it("are explained for each piece, with what they follow", () => {
    const tl = compileOk('project "t" 1080x1920 @30\npalette tint red\nscene s for 1s:\n  palette tint #0000ff over 10f at 5f\n  text "a *b*":  #t\n    shadow black 4px 0px 0px -> black 8px 0px 0px over 10f\n    motionblur off\n    em:\n      color tint\n');
    const text = explainAt(tl, 6);
    expect(text).toMatch(/"b": .*color #[0-9a-f]{6} \(follows tint\)/);
    expect(text).toMatch(/"a": .*color #ffffff(\n|$)/m);
    expect(text).toMatch(/shadow #000000 .*moving until frame 10\), motionblur off/);
  });
});

describe("marked words in parts and loops", () => {
  const piece = (top: string, body: string): string => `project "t" 1080x1920 @30\n${top}scene s for 1s:\n  ${body}\n`;
  const looks = (tl: Timeline, id: string): unknown[] => piecesOf(tl, id).map((l) => [l.words, l.fill?.kind === "solid" ? l.fill.color : null, glyphsOf(l).size]);

  it("takes what is worked out, and what a loop gives", () => {
    const tl = compileOk(piece("", 'repeat 2:  #n\n    text "a *b*":  #t\n      size 100px\n      em:\n        size (100px + $i * 50px)\n        color if($i > 0, red, white)'));
    expect(looks(tl, "n.1.t")).toEqual([["a", [1, 1, 1, 1], 100], ["b", [1, 1, 1, 1], 100]]);
    expect(looks(tl, "n.2.t")).toEqual([["a", [1, 1, 1, 1], 100], ["b", [1, 0, 0, 1], 150]]);
  });

  it("takes a style, and has one as part of a style", () => {
    const loud = "def loud(c):\n  size 80px\n  em:\n    color c\n    size 120px\n";
    const inEm = compileOk(piece("def big:\n  size 200px\n  color red\n", 'text "a *b*":  #t\n    size 100px\n    em:\n      use big\n      color white'));
    expect(looks(inEm, "t")).toEqual([["a", [1, 1, 1, 1], 100], ["b", [1, 1, 1, 1], 200]]);
    const styled = compileOk(piece(loud, 'text "a *b*":  #t\n    use loud(red)'));
    expect(looks(styled, "t")).toEqual([["a", [1, 1, 1, 1], 80], ["b", [1, 0, 0, 1], 120]]);
    // The text's own lines win over those of the style, one by one.
    const own = compileOk(piece(loud, 'text "a *b*":  #t\n    use loud(red)\n    em:\n      size 140px'));
    expect(looks(own, "t")).toEqual([["a", [1, 1, 1, 1], 80], ["b", [1, 0, 0, 1], 140]]);
    const two = compileOk(piece(`${loud}def quiet:\n  em:\n    color white\n`, 'text "a *b*":  #t\n    use loud(red)\n    use quiet'));
    expect(looks(two, "t")).toEqual([["a", [1, 1, 1, 1], 80], ["b", [1, 1, 1, 1], 120]]);
  });

  it("belongs to a text, whatever brings it there", () => {
    const errors = (body: string): string[] => messagesOf(piece("def loud:\n  em:\n    color red\n", body));
    expect(errors("rect 1 1:\n    use loud")).toEqual([expect.stringMatching(/^E212 t\.vs:3:3 "em" .* this is a rect/)]);
    expect(messagesOf(piece("", 'rect 1 1:\n    em:\n      color red'))[0]).toMatch(/^E110 t\.vs:4:5 .*directly under a text/);
    expect(messagesOf(piece("", 'text "a *b*":\n    em:\n      rect 1 1'))[0]).toMatch(/^E110 t\.vs:5:7 only a group/);
  });

  it("names its lines in every copy, and says once what is wrong in all of them", () => {
    const tl = compileOk(piece("", 'repeat 2:  #n\n    text "a *b*":  #t\n      em:  #mark\n        color red  #ink'));
    expect(Object.keys(tl.statements)).toEqual(expect.arrayContaining(["n.1.mark", "n.2.mark", "n.1.ink", "n.2.ink", "n.2.t:2"]));
    expect(tl.statements["n.2.t:2"]!.line).toBe(5);
    expect(messagesOf(piece("", 'repeat 3:\n    text "a *b*":\n      em:\n        wrap 3px'))).toEqual([expect.stringMatching(/^E212 t\.vs:6:9 .*whole text/)]);
    expect(messagesOf(piece("", 'repeat 3:\n    text "a b":\n      em:\n        color red'))).toEqual([expect.stringMatching(/^W401 t\.vs:5:7 /)]);
  });

  it("is written once by fmt, and comes back as it was", () => {
    const text = piece("def loud:\n  em:\n    color red -> blue over 5f  # why\n", 'text "a *b*":\n    em :\n      stroke   red 2px\n      size ( 1px+2px )');
    expect(format(format(text, "t.vs"), "t.vs")).toBe(format(text, "t.vs"));
    expect(format(text, "t.vs")).toContain("    em:\n      stroke red 2px\n      size (1px + 2px)");
  });

  it("ends in one error, and soon, when copies make too many letters or pieces of them", () => {
    const words = "*a* b ".repeat(400).trim();
    const began = performance.now();
    expect(messagesOf(piece("", `repeat 5000:\n    text "${"word ".repeat(480).trim()}"`))).toEqual([expect.stringMatching(/^E209 t\.vs:4:5 .*200,000 letters/)]);
    expect(messagesOf(piece("", `repeat 30:\n    text "${words}":\n      em:\n        color red`))).toEqual([expect.stringMatching(/^E209 t\.vs:4:5 .*20,000 layers/)]);
    expect(performance.now() - began).toBeLessThan(3000);
  });
});

describe("a text too wide for a picture", () => {
  const WORDS = "word ".repeat(40).trim();

  it("is cut into pieces between words, which stand where the whole would", () => {
    const tl = compileOk(scene(`text "${WORDS}":  #t\n    size 160px`));
    const pieces = piecesOf(tl, "t");
    expect(pieces.length).toBeGreaterThan(4);
    expect(pieces.map((l) => l.words).join(" ")).toBe(WORDS);
    for (const piece of pieces) expect(shapeBox(piece.shape!).w).toBeLessThan(3000);
    expect(tl.layers[0]).toMatchObject({ id: "t", kind: "group", words: WORDS });
    // 199 letters of 96 px, 19104 in all, about the middle of the frame.
    const starts = frameRecipe(tl, 0).picture.layers.flatMap((l) => (l.shape as Glyphs).glyphs.map((g) => transformPoint(l.model, [g.x, 0, 0])[0]));
    expect(starts[0]).toBeCloseTo(540 - 19104 / 2, 6);
    expect(starts[starts.length - 1]).toBeCloseTo(540 + 19104 / 2 - 96, 6);
  });

  it("is cut between lines when it is too high", () => {
    const tl = compileOk(scene(`text "${"a\\n".repeat(60)}b":  #t\n    size 160px`));
    const pieces = piecesOf(tl, "t");
    expect(pieces.length).toBeGreaterThan(3);
    for (const piece of pieces) expect(shapeBox(piece.shape!).h).toBeLessThan(3000);
    expect(pieces.flatMap((l) => l.words!.split("\n"))).toEqual([...Array<string>(60).fill("a"), "b"]);
  });

  it("stays whole when it is one long word, or fits", () => {
    expect(compileOk(scene('text "MORE":\n    size 2000px')).layers).toHaveLength(1);
    expect(compileOk(scene('text "a few words":\n    size 160px')).layers).toHaveLength(1);
  });
});

describe("texts with next to nothing in them", () => {
  it.each(['""', '"   "', '"a"', '"a\\n"', '"\\n\\n"'])("copes with %s", (words) => {
    const tl = compileOk(scene(`text ${words}:\n    wrap 5px\n    fit 100px`));
    expect(JSON.stringify(tl)).not.toMatch(/null,null|NaN/);
    expect(() => frameRecipe(tl, 0)).not.toThrow();
  });

  it.each(['""', '"   "', '"a"', '"a\\n"', '"\\n\\n"', '"*a*"', '"*a*\\n"'])("copes with %s when a word can be marked", (words) => {
    const tl = compileOk(scene(`text ${words}:\n    wrap 5px\n    fit 100px\n    em:\n      size 40px`));
    expect(JSON.stringify(tl)).not.toMatch(/null,null|NaN/);
    expect(() => frameRecipe(tl, 0)).not.toThrow();
  });

  it("copes with huge numbers and with letters pushed over each other", () => {
    for (const line of ["size 1000000000px", "fit 1000000000px", "tracking -1000px", "tracking 1000000000px", "leading 100000%", "wrap 0.001px", "size 0.001px"]) {
      const tl = compileOk(scene(`text "aa bb":\n    ${line}`));
      expect(JSON.stringify(tl), line).not.toMatch(/null,null|NaN/);
      expect(() => frameRecipe(tl, 0), line).not.toThrow();
    }
  });

  it("refuses a size, a leading, a wrap and a fit of nothing", () => {
    for (const name of ["size", "leading", "wrap", "fit"]) expect(messagesOf(scene(`text "a":\n    ${name} 0`)), name).toEqual([expect.stringMatching(/^E209 t\.vs:4:\d+ .*more than zero/)]);
    expect(codesOf(scene('text "a":\n    figures wide'))).toEqual(["E209 4:13"]);
  });
});

describe("what a font cannot draw", () => {
  it("names the characters a font does not have", () => expect(messagesOf(scene('text "ab\u4e2d\u{1f600}"'), real)).toEqual([expect.stringMatching(/W406.*\u4e2d.*Inter/)]));

  it("draws nothing for them, and everything else", () => {
    const with_ = shapeOf('text "ab\u4e2d\u{1f600}":\n    size 100px', real);
    const without = shapeOf('text "ab":\n    size 100px', real);
    expect(with_.glyphs.map((g) => g.g)).toEqual(without.glyphs.map((g) => g.g));
  });

  it("says it once for a text, names five at most, and each only once", () => {
    const [message, ...more] = messagesOf(scene('text "\u4e00\u4e01\u4e00\u4e02\u4e03\u4e04\u4e05\u4e06"'), real);
    expect(more).toEqual([]);
    expect(message).toMatch(/"\u4e00", "\u4e01", "\u4e02", "\u4e03", "\u4e04" and 2 more/);
  });

  it("names a font of a marked word by itself", () => {
    // Instrument Serif has no arrow; Inter has.
    const [message, ...more] = messagesOf(scene('text "\u2192 *\u2192*":\n    em:\n      font "Instrument Serif"'), real);
    expect(more).toEqual([]);
    expect(message).toMatch(/W406.*\u2192.*Instrument Serif/);
    expect(message).not.toMatch(/Inter/);
  });

  it("names what cannot be seen by its number", () => expect(messagesOf(scene('text "a\u0007b"'), real)).toEqual([expect.stringMatching(/W406.*U\+0007/)]));

  it("says nothing of line breaks, tabs, joiners and accents that the font has", () => {
    expect(messagesOf(scene('text "a\\nb\tc\u200dd\u00ade e\u0301"'), real)).toEqual([]);
  });

  it("says that right-to-left text is drawn left to right", () => {
    const rtl = messagesOf(scene('text "ab \u05e9\u05dc\u05d5\u05dd"'), real);
    expect(rtl.filter((m) => m.startsWith("W407"))).toEqual([expect.stringMatching(/left to right/)]);
    expect(messagesOf(scene('text "abc"'), real)).toEqual([]);
  });
});
