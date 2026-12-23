import { describe, expect, it } from "vitest";
import { HEAD, boxOf, codesOf, compileOk, inputOf, layer, middleOf, opacityOf, positionOf, scene } from "../testing.js";
import { cameraPose } from "../timeline/camera.js";
import type { Timeline } from "../timeline/ir.js";
import { transformPoint } from "../timeline/mat.js";
import { layersAt } from "../timeline/placement.js";
import { frameRecipe } from "../timeline/recipe.js";
import { compile } from "./compile.js";

const lines = (...all: string[]): string => all.join("\n");
const saidOf = (body: string): string => compile(inputOf(scene(body))).diagnostics.map((d) => `${d.code} ${d.line}:${d.col} ${d.message}`).join("\n");
/** The things that are drawn, from the back to the front. */
const orderOf = (body: string, frame = 0): string[] => frameRecipe(compileOk(scene(body)), frame).picture.layers.map((l) => l.id);
const sizeOf = (tl: Timeline, id: string): [number, number] => {
  const { w, h } = boxOf(tl, id, 0);
  return [w, h];
};
/** The two ends of a line, in the piece. */
const endsOf = (tl: Timeline, id: string, frame = 0): [number, number][] => {
  const [l, at] = [layer(tl, id), layersAt(tl, frame)];
  const { shape, width, height } = at.box(l);
  if (shape?.kind !== "line") throw new Error(`${id} is no line`);
  const { x1, y1, x2, y2 } = shape;
  // A line's own box starts at the smaller of its ends.
  const from = [Math.min(x1, x2) + l.anchorX * width, Math.min(y1, y2) + l.anchorY * height] as const;
  return [[x1, y1], [x2, y2]].map(([x, y]) => transformPoint(at.world(l, frame), [x! - from[0], y! - from[1], 0]).slice(0, 2).map((v) => Math.round(v * 1000) / 1000 + 0) as [number, number]);
};

describe("around", () => {
  it("goes round the letters of a word and along with them", () => {
    const src = lines("rect around t.2 10px 5px:  #r", "  fill red", 'text "ab cd":  #t', "  size 100px", "  pos 50px 50px -> 90px 50px ease linear over 10f");
    const tl = compileOk(scene(src));
    // Two letters of 50 with 10 between them, 70 high.
    expect(boxOf(tl, "r", 0)).toMatchObject({ w: 130, h: 80 });
    expect([0, 5].map((f) => middleOf(tl, "r", f))).toEqual([[140, 45], [160, 45]]);
    // Written first, drawn first.
    expect(orderOf(src)).toEqual(["r", "t"]);
  });

  it("goes round all of a text, one line or more", () => {
    const tl = compileOk(scene(lines('text "ab cd":  #t', "  size 100px", "rect around t 0px  #r", 'text "ab\\ncd":  #u', "  size 100px", "rect around u 0px  #q")));
    expect(boxOf(tl, "r", 0)).toEqual({ x: -95, y: 10, w: 290, h: 70 });
    expect(boxOf(tl, "q", 0)).toEqual({ x: -5, y: -50, w: 110, h: 190 });
  });

  it("goes round a shape, a picture, a group and a layout", () => {
    const sources = { "a.png": { id: "h", path: "a.png", kind: "image" as const, width: 400, height: 300, duration: 0 } };
    const of = (...target: string[]): unknown => boxOf(compileOk(`${scene(lines(...target, "ellipse around x 5px  #r"))}image pic = "a.png"\n`, { sources }), "r", 0);
    expect(of("rect 20 10:  #x", "  anchor 0% 0%", "  pos 30px 40px")).toEqual({ x: 25, y: 35, w: 30, h: 20 });
    expect(of("image pic:  #x", "  size 20px 10px")).toEqual({ x: 35, y: 40, w: 30, h: 20 });
    expect(of("group:  #x", "  pos 50px 50px", "  rect 10 10:", "    pos 20px 0px", "  rect 10 10")).toEqual({ x: 40, y: 40, w: 40, h: 20 });
    expect(of("row gap 10px:  #x", "  rect 10 10", "  rect 10 10")).toEqual({ x: 30, y: 40, w: 40, h: 20 });
  });

  it("goes round the letters in a group, and not round their lines", () => {
    const tl = compileOk(scene(lines("group:  #g", '  text "ab":', "    size 100px", "    pos 0px 0px 70px", "rect around g 0px  #r", "line under g  #u")));
    // It is as far away as that is, and so is a line under it.
    expect([positionOf(tl, "r", 0)[2], positionOf(tl, "u", 0)[2]]).toEqual([70, 70]);
    expect(boxOf(tl, "r", 0)).toEqual({ x: -5, y: 10, w: 110, h: 70 });
  });

  it("has a margin that suits the letters when none is given", () => {
    const tl = compileOk(scene(lines('text "ab":  #t', "  size 100px", "rect around t  #r")));
    expect(boxOf(tl, "r", 0)).toEqual({ x: -25, y: -10, w: 150, h: 110 });
  });

  it("leaves the words beside a word alone when no margin is given", () => {
    // Letters 10 apart in one word, 70 between two: a tenth of the size on each side stays clear of both.
    const tl = compileOk(scene(lines('text "ab cd ef":  #t', "  size 100px", "rect around t.2  #r")));
    expect(sizeOf(tl, "r")).toEqual([130, 90]);
  });

  it("goes round the corners of what it goes round, as an ellipse without a margin of its own", () => {
    const corner = (of: string[], name: string): { reach: number; gaps: [number, number] } => {
      const tl = compileOk(scene(lines(...of, `ellipse around ${name}  #r`, `rect around ${name} 0px  #b`)));
      const [[w, h], [bw, bh]] = [sizeOf(tl, "r"), sizeOf(tl, "b")] as [[number, number], [number, number]];
      return { reach: Math.hypot(bw / w, bh / h), gaps: [(w - bw) / 2, (h - bh) / 2] };
    };
    for (const [of, name] of [[['text "abcdef":  #t', "  size 40px"], "t"], [['text "ab cde f":  #t', "  size 40px"], "t.2"], [["rect 60 10  #x"], "x"], [["star 5 40 20  #x"], "x"]] as [string[], string][]) {
      const { reach, gaps } = corner(of, name);
      // Its edge is just outside the corners, and as far away to the sides as above.
      expect(reach).toBeLessThan(1);
      expect(reach).toBeGreaterThan(0.85);
      expect(Math.abs(gaps[0] - gaps[1])).toBeLessThan(0.01);
    }
    // What is round itself has no corners.
    expect(sizeOf(compileOk(scene(lines("ellipse 60 60  #x", "ellipse around x  #r"))), "r")).toEqual([62, 62]);
  });

  it("takes the place, the turn, the size and the time of what it goes round", () => {
    const tl = compileOk(scene(lines("rect 20 10 at 2f for 4f:  #x", "  pos 30px 40px", "  scale 200%", "  rotate 90deg", "  opacity 50%", "rect around x 5px  #r")));
    expect(boxOf(tl, "r", 2)).toEqual({ x: 10, y: 10, w: 40, h: 60 });
    expect([1, 2, 5, 6].map((f) => opacityOf(tl, "r", f))).toEqual([0, 0.5, 0.5, 0]);
  });

  it("can come later, and is moved and turned by lines of its own from there", () => {
    const tl = compileOk(scene(lines("rect 20 10:  #x", "  pos 30px 40px", "rect around x 5px at 3f:  #r", "  pos 5px 0px", "  rotate 90deg")));
    expect(opacityOf(tl, "r", 2)).toBe(0);
    expect(boxOf(tl, "r", 3)).toEqual({ x: 25, y: 25, w: 20, h: 30 });
  });

  it("goes along with a size that changes, whatever the anchor", () => {
    const tl = compileOk(scene(lines("rect 20 10:  #x", "  anchor 0% 50%", "  pos 10px 50px", "  size 20px 10px -> 60px 10px ease linear over 4f", "rect around x 5px:  #r", "  anchor 100% 0%")));
    expect([0, 2, 4].map((f) => boxOf(tl, "r", f))).toEqual([{ x: 5, y: 40, w: 30, h: 20 }, { x: 5, y: 40, w: 50, h: 20 }, { x: 5, y: 40, w: 70, h: 20 }]);
    const inside = compileOk(scene(lines("panel 40 40:", "  size 40px 40px -> 80px 40px ease linear over 4f", "  rect 1 1:  #x", "    size 50% 100%", "  rect around x 1px  #r")));
    expect([0, 4].map((f) => boxOf(inside, "r", f))).toEqual([{ x: 39, y: 29, w: 22, h: 42 }, { x: 29, y: 29, w: 42, h: 42 }]);
  });

  it("stands in the plane of what it goes round: in its slot, its panel and its pin", () => {
    const src = lines("rect around b 2px  #r", "panel 60 60:  #p", "  pos 30px 30px", "  row gap 10px:", "    rect 10 10  #a", "    rect 10 10  #b", "  rect 4 4:  #dot", "    pin top left 3px", "ellipse around dot 1px  #e");
    const tl = compileOk(scene(src));
    expect(boxOf(tl, "r", 0)).toEqual({ x: 33, y: 23, w: 14, h: 14 });
    expect(boxOf(tl, "e", 0)).toEqual({ x: 2, y: 2, w: 6, h: 6 });
    // Drawn in the panel's picture, behind what is written after it.
    const [panel] = frameRecipe(tl, 0).picture.layers;
    expect(panel!.picture!.layers.map((l) => l.id)).toEqual(["r", "a", "b", "dot", "e"]);
  });

  it("goes round the group it is written in, and takes no slot in a layout", () => {
    const tl = compileOk(scene(lines("group:  #g", "  pos 30px 30px", "  rect around g 5px  #r", "  rect 10 10  #a")));
    expect(boxOf(tl, "r", 0)).toEqual({ x: 20, y: 20, w: 20, h: 20 });
    const row = compileOk(scene(lines("row gap 10px:", "  rect 10 10  #a", "  rect around a 1px  #r", "  rect 10 10  #b")));
    expect([middleOf(row, "a", 0), middleOf(row, "b", 0), boxOf(row, "r", 0)]).toEqual([[40, 50], [60, 50], { x: 34, y: 44, w: 12, h: 12 }]);
    const hug = compileOk(scene(lines("panel hug 5px:  #p", "  rect 10 10  #a", "  rect around a 50px  #r")));
    expect(boxOf(hug, "p", 0)).toMatchObject({ w: 20, h: 20 });
  });

  it("finds the element of its own copy first", () => {
    const tl = compileOk(scene(lines("rect 50 50  #x", "row gap 10px:", "  repeat 2:  #c", "    rect around x 1px  #r", "    rect 10 10  #x", "rect around c.2.x 2px  #q")));
    expect([boxOf(tl, "c.1.r", 0), boxOf(tl, "c.2.r", 0)]).toEqual([{ x: 34, y: 44, w: 12, h: 12 }, { x: 54, y: 44, w: 12, h: 12 }]);
    expect(boxOf(tl, "q", 0)).toEqual({ x: 53, y: 43, w: 14, h: 14 });
  });

  it("goes round a copy by its number, and round what goes round something", () => {
    const tl = compileOk(scene(lines("rect around r 2px  #q", "rect around c.2 1px  #r", "row gap 10px:", "  repeat 2:  #c", "    rect 10 10")));
    expect([boxOf(tl, "r", 0), boxOf(tl, "q", 0)]).toEqual([{ x: 54, y: 44, w: 12, h: 12 }, { x: 52, y: 42, w: 16, h: 16 }]);
  });

  it("rides on a ring", () => {
    const tl = compileOk(scene(lines("ring 40px:", "  turn 0deg -> 90deg ease linear over 4f", "  rect 10 10  #a", "rect around a 1px  #r")));
    expect([0, 4].map((f) => middleOf(tl, "r", f))).toEqual([[50, 10], [90, 50]]);
  });

  it("can be a mask", () => {
    const tl = compileOk(scene(lines("rect 20 20  #x", "rect 80 80:", "  mask r", "ellipse around x 5px  #r")));
    expect(layer(tl, "r").shape).toMatchObject({ kind: "ellipse", w: 30, h: 30 });
    expect(frameRecipe(tl, 0).picture.layers).toHaveLength(2);
  });

  it("counts for nothing in the names of what has none", () => {
    const tl = compileOk(scene(lines("rect 10 10  #x", "rect around x 1px", "rect 5 5")));
    expect(tl.layers.filter((l) => l.kind === "shape").map((l) => l.id)).toEqual(["x", "a/2", "a/3"]);
  });

  it("says what is wrong", () => {
    expect(codesOf(scene(lines('text "ab"  #title', "rect around titel 5px")))).toEqual(["E201 4:15"]);
    expect(saidOf(lines('text "ab"  #title', "rect around title.2 5px"))).toMatch(/^E201 4:15 .*"title" has one word/);
    expect(saidOf(lines("rect 5 5  #x", "rect around x.1 5px"))).toMatch(/^E201 4:15 .*no words/);
    expect(saidOf(lines("rect 5 5  #x", "rect around x -5px"))).toMatch(/^$/);
    expect(saidOf(lines("rect 5 5  #x", "rect around x 5px:", "  size 10px 10px"))).toMatch(/^E212 5:5 .*around/);
    expect(saidOf(lines("rect 5 5  #x", "rect around x 5px:", "  wiggle size 5px every 1s"))).toMatch(/^E212 5:12 .*around/);
    expect(saidOf(lines("rect 5 5  #x", "rect around x 5px:", "  pin top"))).toMatch(/^E212 5:5 .*around/);
    expect(saidOf(lines("rect around r 5px  #r"))).toMatch(/^E209 3:15 .*itself/);
    expect(saidOf(lines("rect around q 5px  #r", "rect around r 5px  #q"))).toMatch(/^E209 3:15 .*each other/);
    expect(saidOf(lines("bg red  #b", "rect around b 5px"))).toMatch(/^E209 4:15 .*background/);
    expect(saidOf(lines("rect 5 5 for 2f  #x", "rect around x 5px at 4f"))).toMatch(/^E209 4:15 .*never there at the same time/);
    expect(saidOf(lines("group  #g", "rect around g 5px"))).toMatch(/^E209 4:15 .*nothing in it/);
    expect(saidOf(lines("rect around 5px"))).toMatch(/^E110 3:15 .*name/);
    expect(saidOf(lines("rect 1 1  #x", "star around x"))).toMatch(/^E110 4:8 /);
  });

  it("never turns a box inside out", () => {
    const tl = compileOk(scene(lines("rect 10 10  #x", "rect around x -20px 2px  #r")));
    expect(boxOf(tl, "r", 0)).toEqual({ x: 50, y: 43, w: 0, h: 14 });
  });
});

describe("under", () => {
  it("runs a line below the letters of a word, from its first to its last", () => {
    const tl = compileOk(scene(lines('text "ab cd":  #t', "  size 100px", "line under t.1 4px:  #l", "  stroke red 2px")));
    expect(endsOf(tl, "l")).toEqual([[-95, 84], [15, 84]]);
  });

  it("keeps a distance that suits the letters, and runs below the last line of a text", () => {
    const of = (words: string): unknown => endsOf(compileOk(scene(lines(`text "${words}":  #t`, "  size 100px", "line under t:  #l", "  stroke red 2px"))), "l");
    expect(of("ab")).toEqual([[-5, 92], [105, 92]]);
    expect(of("ab\\nc")).toEqual([[25, 152], [75, 152]]);
  });

  it("runs below the only text of a group, and below the edge of what has no letters", () => {
    const copies = compileOk(scene(lines('each w in "ab", "cd":  #c', "  text w:", "    size 100px", "line under c.2 4px:  #l", "  stroke red 2px")));
    expect(endsOf(copies, "l")).toEqual([[-5, 84], [105, 84]]);
    expect(endsOf(compileOk(scene(lines("rect 20 10  #x", "line under x 4px:  #l", "  stroke red 2px"))), "l")).toEqual([[40, 59], [60, 59]]);
  });

  it("goes along, and can be drawn from its start", () => {
    const tl = compileOk(scene(lines("line under t 4px:  #l", "  stroke red 2px", "  trim 0% 0% -> 0% 100% over 4f", 'text "ab":  #t', "  size 100px", "  pos 50px 50px -> 90px 50px ease linear over 4f")));
    expect([0, 4].map((f) => endsOf(tl, "l", f)[0])).toEqual([[-5, 84], [35, 84]]);
  });

  it("goes along with a width that changes", () => {
    const tl = compileOk(scene(lines("rect 20 10:  #x", "  size 20px 10px -> 60px 10px ease linear over 4f", "line under x 5px:  #l", "  stroke red 2px")));
    expect([0, 4].map((f) => endsOf(tl, "l", f))).toEqual([[[40, 60], [60, 60]], [[20, 60], [80, 60]]]);
  });

  it("knows no such word, and takes one distance", () => {
    expect(saidOf(lines('text "ab"  #title', "line under titel:", "  stroke red 2px"))).toMatch(/^E201 4:14 /);
    expect(saidOf(lines('text "ab"  #title', "line under title 4px 5px"))).toMatch(/^E110 4:24 /);
    expect(saidOf(lines('text "ab"  #title', "line around title"))).toMatch(/^E110 4:8 .*under/);
    expect(saidOf(lines('text "ab"  #title', "rect under title"))).toMatch(/^E110 4:8 .*around/);
  });
});

describe("a place by name", () => {
  /** Where the camera looks. */
  const lookOf = (body: string, frame: number): number[] => cameraPose(compileOk(scene(body)), frame).look.slice(0, 2).map((v) => Math.round(v * 1000) / 1000 + 0);

  it("goes to where a thing is, and along with it", () => {
    const tl = compileOk(scene(lines("rect 4 4:  #a", "  pos 10px 20px", "group:  #g", "  pos 50px 50px -> 90px 50px ease linear over 10f", "  rect 4 4:  #b", "    pos 0px 30px", "rect 2 2:  #dot", "  pos a -> b ease linear over 4f")));
    expect([0, 2, 4, 6].map((f) => positionOf(tl, "dot", f))).toEqual([[10, 20, 0], [34, 50, 0], [66, 80, 0], [74, 80, 0]]);
  });

  it("looks from word to word at one height", () => {
    const body = lines('text "ab cd":  #t', "  size 100px", "  pos 0px 0px", "look t.1 -> t.2 ease linear over 5f");
    expect([0, 5].map((f) => lookOf(body, f))).toEqual([[-90, 0], [90, 0]]);
  });

  it("offsets a place", () => {
    expect(positionOf(compileOk(scene(lines("rect 4 4:  #a", "  pos 10px 20px", "rect 2 2:  #d", "  pos a +5px -5px"))), "d", 0)).toEqual([15, 15, 0]);
  });

  it.each([
    [["scene a for 1s:", "  rect 4 4  #x", "scene b for 1s:", "  rect 4 4:", "    pos x"], "E309 6:9"],
    [["scene a for 1s:", "  rect 4 4:  #x", "    pos y", "  rect 4 4:  #y", "    pos x"], "E309 4:9"],
    [["scene a for 1s:", "  rect 4 4:  #x", "    pos x"], "E309 4:9"],
    [["scene a for 1s:", "  rect 4 4  #card", "  rect 4 4:", "    pos crad"], "E201 5:9"],
  ])("cannot reach %#", (body, code) => expect(codesOf(lines(HEAD, ...body))).toEqual([code]));
});

it("leaves a text that is cut into words where it is", () => {
  const src = lines('text "ab *cd*":  #t', "  size 100px", "  em:", "    color red", "rect around t.2 0px  #r", "line under t.1 0px:  #l", "  stroke red 1px");
  const tl = compileOk(scene(src));
  expect(boxOf(tl, "r", 0)).toEqual({ x: 85, y: 10, w: 110, h: 70 });
  expect(endsOf(tl, "l")).toEqual([[-95, 80], [15, 80]]);
  expect(positionOf(tl, "t", 0)).toEqual([50, 50, 0]);
});
