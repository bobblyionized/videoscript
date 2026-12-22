import { describe, expect, it } from "vitest";
import { explainAt } from "../explain.js";
import { format } from "../fmt.js";
import { boxOf, codesOf, compileOk, inputOf, layer, middleOf, positionOf, scene, strokeOf } from "../testing.js";
import type { Color, Layer, ShapeSpec, Timeline } from "../timeline/ir.js";
import { frameRecipe } from "../timeline/recipe.js";
import { compile } from "./compile.js";

type Cells = Extract<ShapeSpec, { kind: "cells" }>;

/** Lines of a scene, each as it is written there. */
const lines = (...all: string[]): string => scene(all.join("\n"));
const saidOf = (...all: string[]): string => compile(inputOf(lines(...all))).diagnostics.map((d) => `${d.code} ${d.line}:${d.col} ${d.message}`).join("\n");
/** The layers that an element is drawn with, back to front: itself, or its pieces. */
const partsOf = (tl: Timeline, id: string): Layer[] => {
  const pieces = tl.layers.filter((l) => l.of === id && l.kind !== "group");
  return pieces.length > 0 ? pieces : [layer(tl, id)];
};
/** How much room an element takes up on the first frame, all its pieces together. */
const sizeOf = (tl: Timeline, id: string): [number, number] => {
  const boxes = partsOf(tl, id).map((l) => boxOf(tl, l.id, 0));
  return [Math.max(...boxes.map((b) => b.x + b.w)) - Math.min(...boxes.map((b) => b.x)), Math.max(...boxes.map((b) => b.y + b.h)) - Math.min(...boxes.map((b) => b.y))];
};
const solid = (l: Layer): Color | null => (l.fill?.kind === "solid" ? l.fill.color : null);
const tidyLines = (...all: string[]): string[] => format(lines(...all), "t.vs").split("\n").slice(2, -1).map((l) => l.slice(2));

describe("burst", () => {
  it("is so many lines from one middle", () => {
    const tl = compileOk(lines("burst 8 20px 60px:  #b", "  stroke white 4px", "  trim 0% 0% -> 0% 100% over 5f"));
    expect(layer(tl, "b")).toMatchObject({ kind: "shape", shape: { kind: "burst", count: 8, inner: 20, outer: 60 }, stroke: strokeOf([1, 1, 1, 1], 4) });
    // Its box is that of the circle that it reaches to, so that it turns about its middle.
    expect(boxOf(tl, "b", 0)).toEqual({ x: -10, y: -10, w: 120, h: 120 });
    expect(middleOf(tl, "b", 0)).toEqual([50, 50]);
  });
  it("can begin outside and run in", () => expect(sizeOf(compileOk(lines("burst 5 60 20  #b")), "b")).toEqual([120, 120]));
  it("takes its numbers from calculations, and stands in a layout by its circle", () => {
    const tl = compileOk(lines("row gap 10px:", "  burst (2 * 3) 5 (4 * 5px):  #b", "    stroke white 1px", "  rect 20 20  #r"));
    expect(layer(tl, "b").shape).toEqual({ kind: "burst", count: 6, inner: 5, outer: 20 });
    expect(middleOf(tl, "r", 0)[0] - middleOf(tl, "b", 0)[0]).toBe(40);
  });
  it.each([
    ["burst 0 5 20", "E209 3:9"], ["burst 2.5 5 20", "E209 3:9"], ["burst 513 5 20", "E209 3:9"], ["burst 8 -5 20", "E209 3:11"], ["burst 8 5", "E110 3:12"], ["burst 8 10% 20", "E204 3:11"],
  ])("reports %s", (line, code) => expect(codesOf(lines(line))).toEqual([code]));
  it("is written in one form, and told of", () => {
    expect(tidyLines("burst 8  20 60   at 5f :  #b", "    stroke white 2")).toEqual(["burst 8 20 60 at 5f:  #b", "  stroke white 2px"]);
    expect(explainAt(compileOk(lines("burst 8 20 60")), 0)).toContain("burst 8 20 60");
  });
});

describe("a path that is held by its origin", () => {
  const leaf = (...more: string[]): string => lines("group:", "  pos 40px 40px", '  path "M 10 20 L 30 20 L 30 50 Z":  #p', "    anchor origin", ...more.map((l) => `    ${l}`));

  it("lies where its points say, so that the paths of one drawing fit together", () => {
    expect(boxOf(compileOk(leaf()), "p", 0)).toEqual({ x: 50, y: 60, w: 20, h: 30 });
    // Without it only its shape counts, and its middle is on the group's point.
    expect(boxOf(compileOk(leaf().replace("    anchor origin\n", "    opacity 100%\n")), "p", 0)).toEqual({ x: 30, y: 25, w: 20, h: 30 });
    const tl = compileOk(lines('path "M -30 -5 C -10 -30 10 -30 30 -5 Z":  #lid', "  anchor origin", 'path "M -40 0 L 40 0 L 30 30 L -30 30 Z":  #pot', "  anchor origin"));
    expect(boxOf(tl, "pot", 0)).toEqual({ x: 10, y: 50, w: 80, h: 30 });
    expect(boxOf(tl, "lid", 0)).toEqual({ x: 20, y: 26.25, w: 60, h: 18.75 });
  });

  it("is placed, turned and made larger by that point", () => {
    expect(boxOf(compileOk(leaf("pos 5px -5px")), "p", 0)).toEqual({ x: 55, y: 55, w: 20, h: 30 });
    expect(boxOf(compileOk(leaf("rotate 90deg")), "p", 0)).toEqual({ x: -10, y: 50, w: 30, h: 20 });
    expect(boxOf(compileOk(leaf("scale 200%")), "p", 0)).toEqual({ x: 60, y: 80, w: 40, h: 60 });
    expect(positionOf(compileOk(leaf("scale 200%", "rotate 30deg")), "p", 0)).toEqual([40, 40, 0]);
  });

  it("is told of so, and kept as it is written", () => {
    expect(explainAt(compileOk(leaf()), 0)).toContain("anchor origin");
    expect(tidyLines('path "M 0 0 L 9 9 L 9 0 Z" :', "    anchor   origin")).toEqual(['path "M 0 0 L 9 9 L 9 0 Z":', "  anchor origin"]);
  });

  it("is about a path that has a width and a height", () => {
    expect(saidOf("rect 9 9:", "  anchor origin")).toMatch(/^E212 4:12 .*"path"/);
    expect(saidOf('path "M 5 5 L 5 40":', "  stroke white 2px", "  anchor origin")).toMatch(/^E212 5:12 .*"line"/);
    expect(saidOf('path "M 5 5 L 50 5":', "  stroke white 2px", "  anchor origin")).toMatch(/^E212 5:12 .*"line"/);
    expect(codesOf(lines('path "M 0 0 L 9 9 L 9 0 Z":', "  anchor middle"))).toEqual(["E209 4:12"]);
    expect(codesOf(lines('path "M 0 0 L 9 9 L 9 0 Z":', "  anchor origin 5%"))).toEqual(["E110 4:19"]);
  });

  it("goes by the value where that is what the name stands for", () =>
    expect(layer(compileOk(`${lines('path "M 0 0 L 9 9 L 9 0 Z":  #p', "  anchor origin 0%").replace("scene", "let origin = 100%\nscene")}`), "p")).toMatchObject({ anchorX: 1, anchorY: 0 }));
});

describe("pixels", () => {
  it("writes a picture in rows", () => {
    const tl = compileOk(lines("pixels 10px:  #cat", "  fill white", "  key a red", '  row "#.#"', '  row "aa"'));
    expect(tl.layers.filter((l) => l.of === "cat").map((l) => (l.shape as Cells).runs)).toEqual([[[0, 0, 1], [2, 0, 1]], [[0, 1, 2]]]);
    expect(sizeOf(tl, "cat")).toEqual([30, 20]);
    expect(partsOf(tl, "cat").map(solid)).toEqual([[1, 1, 1, 1], [1, 0, 0, 1]]);
    expect(layer(tl, "cat")).toMatchObject({ kind: "group", shape: null, fill: null });
    expect(boxOf(tl, "cat:1", 0)).toEqual({ x: 35, y: 40, w: 30, h: 20 });
  });

  it("is one layer when it has one colour, and white without any", () => {
    const tl = compileOk(lines("pixels 4px:  #p", '  row "##"', '  row ". #"', "pixels 4px:  #q", "  key x red", '  row "x"'));
    expect(layer(tl, "p")).toMatchObject({ kind: "shape", shape: { kind: "cells", size: 4, cols: 3, rows: 2, runs: [[0, 0, 2], [2, 1, 1]] } });
    expect(solid(layer(tl, "p"))).toEqual([1, 1, 1, 1]);
    expect(solid(layer(tl, "q"))).toEqual([1, 0, 0, 1]);
    expect(tl.layers.filter((l) => l.of !== null)).toEqual([]);
  });

  it("draws its colours in the order of the keys, each once however often it is used, and none for what is empty", () => {
    const tl = compileOk(lines("pixels 5px:  #p", "  key b blue, a red, c none", "  key 1 black", '  row "ab#c"', '  row "1 ab"'));
    expect(partsOf(tl, "p").map((l) => [solid(l), (l.shape as Cells).runs])).toEqual([
      [[1, 1, 1, 1], [[2, 0, 1]]], [[0, 0, 1, 1], [[1, 0, 1], [3, 1, 1]]], [[1, 0, 0, 1], [[0, 0, 1], [2, 1, 1]]], [[0, 0, 0, 1], [[0, 1, 1]]],
    ]);
    expect(sizeOf(tl, "p")).toEqual([20, 10]);
  });

  it("knows what lies next to a colour and is drawn over it, so that no gap opens between them", () => {
    const under = (...body: string[]): (Cells["under"])[] => partsOf(compileOk(lines("pixels 5px:  #p", ...body.map((b) => `  ${b}`))), "p").map((l) => (l.shape as Cells).under);
    // Red and blue lie beside the white, and blue beside red, or touches it at a corner; what is drawn last has nothing over it.
    expect(under("key a red, b blue", 'row "#a"', 'row "b."', 'row "ba"')).toEqual([[[1, 0, 1], [0, 1, 1]], [[0, 1, 1], [0, 2, 1]], undefined]);
    // Through a colour that lets light through it would be seen.
    expect(under("key a alpha(red, 50%)", 'row "#a"')).toEqual([undefined, undefined]);
    const named = (glass: string, scenes: string): unknown => (partsOf(compileOk(`palette glass ${glass}\n${lines(scenes, "pixels 5px:  #p", "  key a glass", '  row "#a"')}`), "p")[0]!.shape as Cells).under;
    expect([named("red", "bg black"), named("#ff000080", "bg black"), named("red", "palette glass blue"), named("red", "palette glass #ff000080")]).toEqual([[[1, 0, 1]], undefined, [[1, 0, 1]], undefined]);
  });

  it("shows no colour below another one while all of it is half gone", () => {
    const tl = compileOk(lines("pixels 5px:  #p", "  key a red", '  row "#a"', "  opacity 50% -> 100% over 5f"));
    const underAt = (frame: number): unknown => (frameRecipe(tl, frame).picture.layers[0]!.shape as Cells).under;
    expect([underAt(0), underAt(9)]).toEqual([undefined, [[1, 0, 1]]]);
  });

  it("changes its fill, which is that of the # alone, and follows the palette", () => {
    const tl = compileOk(`palette tint red\n${lines("palette tint blue at 5f", "pixels 5px:  #p", "  fill white -> black over 5f", "  key a tint", '  row "#a"')}`);
    const [first, second] = partsOf(tl, "p");
    expect(first!.colors.fill!.keys.map((k) => k.c)).toEqual([[1, 1, 1, 1], [0, 0, 0, 1]]);
    expect(second!.colors).toEqual({});
    const colorAt = (frame: number): unknown => frameRecipe(tl, frame).picture.layers.find((l) => l.id === second!.id)!.fill;
    expect([colorAt(0), colorAt(9)]).toEqual([{ kind: "solid", color: [1, 0, 0, 1] }, { kind: "solid", color: [0, 0, 1, 1] }]);
  });

  it("is one thing: it moves, fades, turns about its own point and stands in a layout as a whole", () => {
    const tl = compileOk(lines("row gap 10px:", "  pixels 5px:  #p", "    anchor 0% 0%", "    key a red", '    row "#a"', '    row "a"', "  rect 20 20  #r"));
    // It stands by its box, 10 px wide, wherever its point is.
    expect(boxOf(tl, "r", 0).x - boxOf(tl, "p:1", 0).x).toBe(20);
    const turned = compileOk(lines("pixels 10px:  #p", "  anchor 0% 0%", "  pos 50px 50px", "  rotate 90deg", "  key a red", '  row "#a"'));
    expect(boxOf(turned, "p:2", 0)).toMatchObject({ x: 40, y: 50, w: 10, h: 20 });
  });

  it("takes a style, and rows that a part is given", () => {
    const tl = compileOk(`def loud:\n  fill red\ndef twice(top):\n  pixels 5px:  #p\n    row top\n    row (top + "#")\n${lines("pixels 5px:  #p", "  use loud", '  row "#"', 'use twice("#.")  #t')}`);
    expect(solid(layer(tl, "p"))).toEqual([1, 0, 0, 1]);
    expect((layer(tl, "t.p").shape as Cells).runs).toEqual([[0, 0, 1], [0, 1, 1], [2, 1, 1]]);
  });

  it.each<[string[], string]>([
    [['  row "#b"'], "E201 4:9"], [["  key a red", '  row "ab"', '  row "b"'], "E201 5:9"], [["  key a red, a blue", '  row "a"'], "E305 4:16"], [["  key ab red", '  row "#"'], "E209 4:9"],
    [["  key a rde", '  row "a"'], "E201 4:11"], [["  key a", '  row "a"'], "E110 4:10"], [["  key", '  row "a"'], "E110 4:8"], [["  row 5px"], "E110 4:9"], [["  row"], "E110 4:8"], [["  fill red"], "E110 3:3"],
    [['  row "#"', "  stroke red 4px"], "E212 5:5"], [['  row "#"', "  rect 4 4"], "E110 5:5"], [[`  row "${"#".repeat(513)}"`], "E209 4:9"], [Array.from({ length: 513 }, () => '  row "#"'), "E209 516:5"],
  ])("reports what is wrong: %j", (body, code) => expect(codesOf(lines("pixels 5px:", ...body))).toEqual([code]));
  it("is stopped when its colours come to more layers than a piece can have", () =>
    expect(codesOf(lines("repeat 9000:", "  pixels 5px:", "    key a red, b blue", '    row "#ab"'))).toEqual(["E209 4:5"]));
  it("needs rows, and rows need it", () => {
    expect(codesOf(lines("pixels 5px"))).toEqual(["E110 3:3"]);
    expect(saidOf("group:", '  row "##"')).toMatch(/^E110 4:5 .*"pixels"/);
    expect(saidOf("group:", "  key a red")).toMatch(/^E212 4:5 .*"pixels"/);
    expect(saidOf("pixels 5px:", "  row:", "    rect 4 4", '  row "#"')).toMatch(/^E110 4:8 /);
    expect(saidOf("pixels 5px:", '  row "#b"')).toBe('E201 4:9 "b" has no colour: write "key b COLOR" above the rows; "." and a space are empty, and "#" is the fill');
  });
  it("takes a cell of any size, and rows with nothing in them", () => {
    expect(codesOf(lines("pixels 0px:", '  row "#"'))).toEqual([]);
    expect(codesOf(lines("pixels -1px:", '  row "#"'))).toEqual(["E209 3:10"]);
    const tl = compileOk(lines("pixels 10px:  #p", '  row ""', '  row "..."'));
    expect((layer(tl, "p").shape as Cells)).toMatchObject({ cols: 3, rows: 2, runs: [] });
  });

  it("is written in one form", () => {
    expect(tidyLines("pixels  10 :   #cat", "   key   a red,b   mix( red,blue ,50% )", '   row   "# .a"  # its ears', "", "   # the rest", '   row ("a"+"b")')).toEqual([
      "pixels 10:  #cat", "  key a red, b mix(red, blue, 50%)", '  row "# .a"  # its ears', "", "  # the rest", '  row ("a" + "b")',
    ]);
  });

  it("is told of once, with all its colours", () => {
    const told = explainAt(compileOk(lines("pixels 10px:  #cat", "  key a red", '  row "#a"', "  opacity 50%")), 0);
    expect(told).toContain("  #cat  pixels 2x1 of 10px  t.vs:3\n    opacity 50%, fill #ffffff, key #ff0000\n");
    expect(told).not.toContain("cat:1");
    // Drawn as one picture, for its shadow, it is the same thing.
    const flat = explainAt(compileOk(lines("pixels 10px:  #cat", "  key a red", '  row "#a"', "  opacity 50%", "  shadow black 0px 4px 8px")), 0);
    expect(flat).toContain("  #cat  pixels 2x1 of 10px  t.vs:3\n    opacity 50%, fill #ffffff, key #ff0000, shadow #000000 0px 4px 8px\n");
    expect(flat).not.toContain("cat:1");
  });
});
