import { describe, expect, test } from "vitest";
import { compile } from "./compile.js";
import { applyFixes } from "../fix.js";
import { format, formatUnchecked } from "../fmt.js";
import { codesOf, compileOk, inputOf } from "../testing.js";
import type { Layer, Timeline } from "../timeline/ir.js";
import { transformPoint } from "../timeline/mat.js";
import { layersAt } from "../timeline/placement.js";
import { evalTrack } from "../timeline/tracks.js";

/** A scene of 60 frames in a piece of 1000 x 800, with these lines in it. */
const scene = (...lines: string[]): string => ['project "t" 1000x800 @30', "scene s for 2s:", ...lines.map((line) => `  ${line}`), ""].join("\n");
const pieceOf = (...lines: string[]): Timeline => compileOk(scene(...lines));
const named = (tl: Timeline, id: string): Layer => tl.layers.find((layer) => layer.id === id)!;
/** The box of a layer at a frame, as it is drawn. */
const sizeOf = (tl: Timeline, id: string, frame: number): [number, number] => {
  const { width, height } = layersAt(tl, frame).box(named(tl, id));
  return [width, height];
};
/** Where a layer's own point is in the world. */
const placeOf = (tl: Timeline, id: string, frame: number): number[] =>
  transformPoint(layersAt(tl, frame).world(named(tl, id), frame), [0, 0, 0]).map((v) => Math.round(v * 1e6) / 1e6 + 0);
const messageOf = (...lines: string[]): string => compile(inputOf(scene(...lines))).diagnostics.map((d) => d.message).join("\n");
/** The message and the correction of the only diagnostic. */
const only = (...lines: string[]): { code: string; message: string; fix?: string } => {
  const text = scene(...lines);
  const { diagnostics } = compile(inputOf(text));
  expect(diagnostics).toHaveLength(1);
  const [d] = diagnostics;
  return { code: d!.code, message: d!.message, ...(d!.suggestion === undefined ? {} : { fix: d!.suggestion }) };
};

describe("panel", () => {
  test("is a group with a box, one picture, cut to the box", () => {
    const tl = pieceOf("panel 300 200 radius 20:  #card", "  rect 10 10  #dot");
    expect(named(tl, "card")).toMatchObject({
      kind: "group", shape: { kind: "rect", w: 300, h: 200, radius: 20 }, clip: true, flat: true, fill: null, stroke: null, effects: [], mask: null, tracks: {},
    });
    expect(named(tl, "dot").parent).toBe("card");
  });

  test("needs nothing in it, and no radius", () => {
    expect(named(pieceOf("panel 300 200  #card"), "card").shape).toEqual({ kind: "rect", w: 300, h: 200, radius: 0 });
  });

  test("takes a fill, a stroke and a shadow, and can let its children out", () => {
    const tl = pieceOf("panel 300 200:  #card", "  fill white", "  stroke black 4px", "  shadow #00000080 30px 0px 10px", "  clip off");
    expect(named(tl, "card")).toMatchObject({
      fill: { kind: "solid", color: [1, 1, 1, 1] }, stroke: { color: [0, 0, 0, 1], width: 4, dash: null }, effects: [{ kind: "shadow", values: [30, 0, 10] }], clip: false, flat: true,
    });
    expect(named(pieceOf("panel 300 200:  #card", "  clip on"), "card").clip).toBe(true);
  });

  test("a fill, a size and a radius can change", () => {
    const { tracks } = named(pieceOf("panel 300 200:  #card", "  fill white -> black over 10f", "  size 300px 200px -> 400px 100px over 10f", "  radius 0px -> 30px over 10f"), "card");
    expect(Object.keys(tracks)).toEqual(["w", "h", "radius", "fillR", "fillG", "fillB", "fillA"]);
    expect(evalTrack(tracks.w, 10, 0)).toBe(400);
    expect(evalTrack(tracks.h, 10, 0)).toBe(100);
    expect(evalTrack(tracks.radius, 10, 0)).toBe(30);
  });

  test("what is in it lives as long as it does", () => {
    const tl = pieceOf("panel 300 200 at 10f for 20f:", "  rect 10 10  #dot");
    expect([named(tl, "dot").start, named(tl, "dot").end]).toEqual([10, 30]);
    expect(only("panel 300 200 for 1s:", "  rect 10 10 for 2s")).toMatchObject({ code: "E302", message: expect.stringContaining("the panel it is in") });
    expect(only("group for 1s:", "  rect 10 10 for 2s")).toMatchObject({ code: "E302", message: expect.stringContaining("the group it is in") });
  });

  test("can be inside a group, a panel and nothing else", () => {
    expect(codesOf(scene("group:", "  panel 300 200:", "    panel 100 100:", "      rect 10 10"))).toEqual([]);
    expect(only("rect 300 200:", "  panel 10 10")).toMatchObject({ code: "E110", message: "only a group or a panel can contain other elements" });
  });

  test("what is wrong with its header is said in its own words", () => {
    expect(only("panel 300")).toMatchObject({ code: "E110", message: expect.stringContaining("a height") });
    expect(only("panel -300 200")).toMatchObject({ code: "E209", message: "the width of a panel cannot be negative" });
    expect(only("panel 300 200 radius -1")).toMatchObject({ code: "E209", message: "the radius of a panel cannot be negative" });
    expect(only("panle 300 200:", "  rect 10 10")).toMatchObject({ code: "E111", fix: "panel" });
  });

  test("a property it does not take is told apart from one that a group does not take", () => {
    expect(only("panel 300 200:", "  trim 0% 50%")).toMatchObject({ code: "E212", message: expect.stringContaining("does not apply to a panel") });
    expect(only("panel 300 200:", "  color white")).toMatchObject({ code: "E212", message: expect.stringContaining('is "fill"') });
    expect(only("group:", "  fill white")).toMatchObject({ code: "E212", message: expect.stringContaining("panel") });
  });
});

describe("a share of the panel's box", () => {
  test("a size of 100% fills the panel, and goes on filling it while it grows", () => {
    const tl = pieceOf("panel 100 100:", "  size 100px 100px -> 200px 200px ease linear over 10f", "  rect 5 5:  #in", "    size 100% 100%");
    expect(sizeOf(tl, "in", 0)).toEqual([100, 100]);
    expect(sizeOf(tl, "in", 5)).toEqual([150, 150]);
    expect(sizeOf(tl, "in", 10)).toEqual([200, 200]);
    expect(sizeOf(tl, "in", 59)).toEqual([200, 200]);
  });

  test("a size can go from pixels to a share, and ends on the panel's size", () => {
    const tl = pieceOf("panel 300 200:", "  rect 5 5:  #in", "    size 40px 40px -> 100% 50% ease linear over 10f");
    expect(sizeOf(tl, "in", 0)).toEqual([40, 40]);
    expect(sizeOf(tl, "in", 5)).toEqual([170, 70]);
    expect(sizeOf(tl, "in", 10)).toEqual([300, 100]);
  });

  test("a statement in pixels after one in percent leaves nothing of the share", () => {
    const tl = pieceOf("panel 300 200:", "  rect 5 5:  #in", "    size 100% 100%", "    size 40px 30px at 20f", "    pos 50% 50%", "    pos 10px 20px at 20f");
    expect(sizeOf(tl, "in", 19)).toEqual([300, 200]);
    expect(sizeOf(tl, "in", 20)).toEqual([40, 30]);
    expect(placeOf(tl, "in", 19)).toEqual([650, 500, 0]);
    expect(placeOf(tl, "in", 20)).toEqual([510, 420, 0]);
  });

  test("a pos of 25% 0% is a quarter of its width right of its middle", () => {
    const tl = pieceOf("panel 400 200:  #card", "  rect 10 10:  #in", "    pos 25% 0%");
    expect(placeOf(tl, "in", 0)).toEqual([600, 400, 0]);
    expect(named(tl, "in").tracks).toMatchObject({ posXShare: { keys: [{ f: 0, v: 0.25 }] }, posX: { keys: [{ f: 0, v: 0 }] } });
  });

  test("a place that is a share moves with the edge of a panel that grows", () => {
    const tl = pieceOf("panel 100 100:", "  size 100px 100px -> 300px 100px ease linear over 10f", "  rect 10 10:  #in", "    pos 50% -50%");
    expect(placeOf(tl, "in", 0)).toEqual([550, 350, 0]);
    expect(placeOf(tl, "in", 10)).toEqual([650, 350, 0]);
  });

  test("the depth of a pos is in pixels, and is kept", () => {
    expect(placeOf(pieceOf("panel 400 200:", "  rect 10 10:  #in", "    pos 25% 0% 30px"), "in", 0)).toEqual([600, 400, 30]);
    expect(only("panel 400 200:", "  rect 10 10:", "    pos 25% 0% 30%").code).toBe("E204");
  });

  test("it is the panel nearest around it that counts, through any plain groups in between", () => {
    const tl = pieceOf("panel 400 200:", "  group:", "    pos 10px 0px", "    group:", "      rect 10 10:  #in", "        pos 25% 50%", "        size 50% 100%", "  panel 100 60:", "    rect 1 1:  #deep", "      size 100% 50%");
    expect(placeOf(tl, "in", 0)).toEqual([610, 500, 0]);
    expect(sizeOf(tl, "in", 0)).toEqual([200, 200]);
    expect(sizeOf(tl, "deep", 0)).toEqual([100, 30]);
  });

  test("the offset is added in the element's own parent, as pixels are", () => {
    const tl = pieceOf("panel 400 200:", "  group:", "    rotate 90deg", "    rect 10 10:  #in", "      pos 25% 0%");
    expect(placeOf(tl, "in", 0)).toEqual([500, 500, 0]);
  });

  test("a panel's own percents are of the panel around it", () => {
    const tl = pieceOf("panel 400 200:", "  panel 10 10:  #window", "    size 50% 50% -> 100% 100% ease linear over 10f", "    rect 1 1:  #in", "      size 100% 100%");
    expect(sizeOf(tl, "window", 5)).toEqual([300, 150]);
    expect(sizeOf(tl, "in", 5)).toEqual([300, 150]);
  });

  test("outside every panel a percent in pos is of the frame, as it was, and one in size says where it could be", () => {
    const tl = pieceOf("rect 10 10:  #in", "  pos 25% 50%");
    expect(placeOf(tl, "in", 0)).toEqual([250, 400, 0]);
    expect(Object.keys(named(tl, "in").tracks)).toEqual(["posX", "posY"]);
    expect(only("rect 10 10:", "  size 100% 100%")).toMatchObject({ code: "E204", message: expect.stringContaining("inside a panel") });
  });

  test("only a pos and a size that say percent have a track for it", () => {
    expect(Object.keys(named(pieceOf("panel 400 200:", "  rect 10 10:  #in", "    pos 5px 5px", "    size 20px 20px"), "in").tracks)).toEqual(["posX", "posY", "w", "h"]);
  });

  test("the middle of the panel's box is where its children are, whatever its anchor", () => {
    const tl = pieceOf("panel 400 200:  #card", "  anchor 0% 100%", "  pos 100px 700px", "  size 400px 200px -> 600px 200px ease linear over 10f", "  rect 10 10  #in");
    expect(placeOf(tl, "in", 0)).toEqual([300, 600, 0]);
    expect(placeOf(tl, "in", 10)).toEqual([400, 600, 0]);
  });
});

describe("flat, clip and mask", () => {
  test("a group is flat when it says so", () => {
    expect(named(pieceOf("group:  #g", "  flat on", "  rect 1 1"), "g").flat).toBe(true);
    expect(named(pieceOf("group:  #g", "  flat off", "  rect 1 1"), "g").flat).toBe(false);
    expect(only("rect 1 1:", "  flat on").code).toBe("E212");
    expect(only("panel 10 10:", "  flat on")).toMatchObject({ code: "E212", message: expect.stringContaining("always") });
  });

  test("only a panel has something to cut to", () => {
    expect(only("group:", "  clip on")).toMatchObject({ code: "E212", message: expect.stringContaining("panel") });
    expect(only("panel 10 10:", "  clip of")).toMatchObject({ code: "E209", fix: "off" });
  });

  test("a group's blend is of the whole", () => {
    expect(named(pieceOf("group:  #g", "  blend multiply", "  rect 1 1"), "g").blend).toBe("multiply");
  });

  test("a mask names another element, before it or after it", () => {
    const tl = pieceOf("rect 10 10:  #a", "  mask hole", "ellipse 5 5  #hole", "text \"x\":  #b", "  mask hole invert");
    expect(named(tl, "a").mask).toEqual({ layer: "hole", invert: false });
    expect(named(tl, "b").mask).toEqual({ layer: "hole", invert: true });
  });

  test("a group and a panel can have a mask, and can be one", () => {
    const tl = pieceOf("group:  #g", "  mask p", "  rect 1 1", "panel 10 10:  #p", "  rect 1 1");
    expect(named(tl, "g").mask).toEqual({ layer: "p", invert: false });
  });

  test("a name that is not there is told apart, with the one that was meant, and is not put right unasked", () => {
    expect(only("rect 10 10:", "  mask cutuot", "ellipse 5 5  #cutout")).toMatchObject({ code: "E201", message: expect.stringContaining('"cutuot"'), fix: "cutout" });
    expect(only("rect 10 10:", "  mask hole")).toMatchObject({ code: "E201", message: expect.stringContaining("#hole") });
    // The pieces of a text have names that nobody can write.
    expect(only("rect 10 10:", "  mask title12", `text "${"a *b* ".repeat(6).trim()}":  #title`, "  em:", "    color red").fix).not.toBe("title:12");
    // Two names of an author's are often near each other on purpose, and a wrong mask is a wrong picture that nobody looks at again.
    const text = scene("rect 10 10:", "  mask cutuot", "ellipse 5 5  #cutout");
    expect(applyFixes(text, compile(inputOf(text)).diagnostics)).toBe(text);
  });

  test("what cannot be a mask is told why", () => {
    expect(only("rect 10 10:  #a", "  mask a")).toMatchObject({ code: "E209", message: expect.stringContaining("itself") });
    expect(only("group:", "  mask hole", "  ellipse 5 5  #hole")).toMatchObject({ code: "E209", message: expect.stringContaining("beside") });
    expect(only("group:  #g", "  rect 10 10:", "    mask g")).toMatchObject({ code: "E209", message: expect.stringContaining("around") });
    expect(only("rect 10 10:  #a", "  mask b", "rect 10 10:  #b", "  mask a").message).toContain("each other");
    expect(only("panel 50 50:", "  ellipse 5 5  #hole", "rect 10 10:", "  mask hole")).toMatchObject({ code: "E209", message: expect.stringContaining("picture") });
    expect(only("ellipse 5 5  #hole", "panel 50 50:", "  rect 10 10:", "    mask hole")).toMatchObject({ code: "E209", message: expect.stringContaining("picture") });
    expect(only("bg white  #back", "rect 10 10:", "  mask back")).toMatchObject({ code: "E209", message: expect.stringContaining("background") });
  });

  test("an element of another scene is not found", () => {
    const text = ['project "t" 100x100 @30', "scene a for 1s:", "  ellipse 5 5  #hole", "scene b for 1s:", "  rect 10 10:", "    mask hole", ""].join("\n");
    expect(codesOf(text)).toEqual(["E209 6:10"]);
    expect(compile(inputOf(text)).diagnostics[0]!.message).toContain("never there at the same time");
  });

  test("the second word is invert and nothing else, and one mask is enough", () => {
    expect(only("rect 10 10:", "  mask hole inverted", "ellipse 5 5  #hole")).toMatchObject({ code: "E209", fix: "invert" });
    expect(only("rect 10 10:", "  mask hole", "  mask hole invert", "ellipse 5 5  #hole").code).toBe("E305");
    expect(only("rect 10 10:", "  mask hole at 1s", "ellipse 5 5  #hole").code).toBe("E212");
    expect(messageOf("rect 10 10:", "  mask \"hole\"", "ellipse 5 5  #hole")).toContain("name of an element");
    expect(messageOf("rect 10 10:", "  mask 5px", "ellipse 5 5  #hole")).toContain("name of an element");
  });
});

describe("vs fmt", () => {
  test("a panel and its properties have one spelling, and nothing of them is lost", () => {
    const text = [
      'project "t" 1000x800 @30', "scene s for 2s:",
      "  panel 300 200 for 1s at 10f radius 20:  #card", "    clip   off", "    fill white # paper", "    size 300 200 -> 50% 1.5 over 1b", "    group:", "      flat on", "      mask  hole   invert  #cut",
      "  ellipse 1 1  #hole", "",
    ].join("\n");
    const once = format(text, "t.vs");
    expect(once).toBe([
      'project "t" 1000x800 @30', "scene s for 2s:",
      "  panel 300 200 radius 20 at 10f for 1s:  #card", "    clip off", "    fill white  # paper", "    size 300px 200px -> 50% 1.5px over 1b", "    group:", "      flat on", "      mask hole invert  #cut",
      "  ellipse 1 1  #hole", "",
    ].join("\n"));
    expect(format(once, "t.vs")).toBe(once);
    expect(formatUnchecked(text, "t.vs")).toBe(once);
  });
});
