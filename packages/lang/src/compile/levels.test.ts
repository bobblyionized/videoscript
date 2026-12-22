import { describe, expect, it } from "vitest";
import { seenAt } from "../board/stage.js";
import { explainElement } from "../explain-element.js";
import { explainAt } from "../explain.js";
import { format } from "../fmt.js";
import { HEAD, codesOf, compileOk, inputOf, layer, scene } from "../testing.js";
import type { Timeline } from "../timeline/ir.js";
import { transformPoint } from "../timeline/mat.js";
import { frameRecipe } from "../timeline/recipe.js";
import { compile } from "./compile.js";

const lines = (...all: string[]): string => all.join("\n");
const saidOf = (body: string): string => compile(inputOf(scene(body))).diagnostics.map((d) => `${d.code} ${d.line}:${d.col} ${d.message}`).join("\n");
/** The things that are drawn, from the back to the front. */
const orderOf = (body: string, frame = 0): string[] => frameRecipe(compileOk(scene(body)), frame).picture.layers.map((l) => l.id);
/** Where on the screen the middle of something is that is drawn in the frame's own picture. */
function onScreen(tl: Timeline, id: string, frame: number): [number, number] {
  const { picture } = frameRecipe(tl, frame);
  const draw = picture.layers.find((l) => l.id === id)!;
  const [x, y] = seenAt(tl, draw.fixed ? picture.camera.rest : picture.camera.viewProj, transformPoint(draw.model, [draw.width / 2, draw.height / 2, 0]))!;
  return [Math.round(x * 100) / 100 + 0, Math.round(y * 100) / 100 + 0];
}
const MOVES = lines("look 50px 50px -> 90px 50px ease linear over 5f", "zoom 100% -> 200% ease linear over 5f");

describe("fixed", () => {
  it("stays where it is on the screen, whatever the camera does", () => {
    const tl = compileOk(scene(lines(MOVES, "rect 10 10:  #frame", "  pos 20px 30px", "  fixed on", "rect 10 10:  #thing", "  pos 20px 30px")));
    expect([0, 5].map((f) => onScreen(tl, "frame", f))).toEqual([[20, 30], [20, 30]]);
    expect([0, 5].map((f) => onScreen(tl, "thing", f))).toEqual([[20, 30], [-90, 10]]);
  });

  it("is where it says in a scene that is somewhere else, and outside of all scenes", () => {
    const tl = compileOk(lines(
      HEAD, "scene a for 5f:", "  rect 10 10:  #x", "    fixed on", "    pos 20px 30px", "scene b for 5f origin 500px 0px 0px:", "  rect 10 10:  #y", "    fixed on", "    pos 20px 30px",
      "rect 10 10:  #z", "  fixed on", "  pos 70px 30px", "",
    ));
    expect([onScreen(tl, "x", 0), onScreen(tl, "y", 5), onScreen(tl, "z", 0), onScreen(tl, "z", 5)]).toEqual([[20, 30], [20, 30], [70, 30], [70, 30]]);
  });

  it("is what it does by itself that moves it", () => {
    const tl = compileOk(scene(lines(MOVES, "group:", "  pos 50px 50px -> 60px 50px ease linear over 5f", "  rect 10 10:  #r", "    fixed on")));
    expect([0, 5].map((f) => onScreen(tl, "r", f))).toEqual([[50, 50], [60, 50]]);
  });

  it("goes for all that is in it, and for what lies over it for a while", () => {
    const tl = compileOk(scene(lines(
      "group:  #g", "  fixed on", "  rect 10 10", "  row:", "    rect 5 5", '  text "ab":  #t', "    each letter stagger 1f:", "      scale 0% -> 100% over 2f",
      "panel 20 20:  #p", "  fixed on", "  rect 5 5  #inner", "rect 10 10:  #r", "  fixed on", "  in cover red 4f", 'text "abc":  #u', "  fixed on", "  type 1f cursor bar",
    )));
    expect(tl.layers.map((l) => l.id)).toEqual(expect.arrayContaining(["t.1", "t.2", "inner", "r/in", "u/cursor"]));
    expect(tl.layers.filter((l) => !l.fixed).map((l) => l.id)).toEqual([]);
  });

  it("goes for the parts of a drawing", () => {
    const text = `${scene(lines("svg mark:  #m", "  fixed on", "rect 10 10"))}svg mark = "m.svg"\n`;
    const tl = compileOk(text, { drawings: { "m.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="20" height="20"/><circle cx="30" cy="10" r="8" fill="red"/></svg>' } });
    expect(tl.layers.map((l) => [l.id, l.fixed])).toEqual([["m", true], ["m.1", true], ["m.2", true], [expect.any(String), false]]);
  });

  it("goes for what goes round something that is, also when that is written later and in a group", () => {
    const tl = compileOk(scene(lines(MOVES, "rect around t 5px  #r", "group:", "  fixed on", '  text "ab":  #t', "    size 20px", "    pos 0px 10px")));
    expect(layer(tl, "r").fixed).toBe(true);
    expect([0, 5].map((f) => onScreen(tl, "r", f))).toEqual([[50, 59], [50, 59]]);
    // What only stands in such a group, and goes round something else, does as that does.
    const other = compileOk(scene(lines("rect 10 10  #x", "group:", "  fixed on", "  zindex 3", "  rect around x 5px  #r")));
    expect(layer(other, "r")).toMatchObject({ fixed: false, z: [] });
  });

  it("does nothing when it is off", () => {
    const plain = lines("group:", "  fixed on", "  rect 10 10  #a", "rect 10 10  #b");
    const off = lines("group:", "  fixed on", "  rect 10 10:  #a", "    fixed off", "rect 10 10:  #b", "  fixed off");
    expect(compileOk(scene(off)).layers).toEqual(compileOk(scene(plain)).layers);
  });

  it("cannot go for a part of a picture by itself", () => {
    expect(saidOf(lines("panel 50 50:  #card", "  rect 10 10:", "    fixed on"))).toMatch(/^E212 5:7 .*"card".*one picture/);
    expect(codesOf(scene(lines("group:", "  mask m", "  rect 10 10:", "    fixed on", "ellipse 50 50  #m")))).toEqual(["E212 6:7"]);
    expect(codesOf(scene(lines("group:", "  flat on", "  row:", "    rect 10 10:", "      fixed on")))).toEqual(["E212 7:9"]);
    // Where all of the picture is, it only says so again.
    expect(codesOf(scene(lines("panel 50 50:", "  fixed on", "  rect 10 10:", "    fixed on")))).toEqual([]);
    expect(codesOf(scene(lines("panel 50 50:", "  rect 10 10:", "    fixed off")))).toEqual([]);
  });

  it("is nothing that the camera can focus on", () => {
    expect(saidOf(lines("dof 10px focus logo", "rect 10 10:  #logo", "  fixed on"))).toMatch(/^E209 3:18 .*"logo".*camera/);
  });

  it.each([
    ["fixed", "E110 4:8"], ["fixed yes", "E209 4:9"], ["fixed 3", "E204 4:9"], ["fixed on off", "E110 4:12"], ["fixed on -> off over 2f", "E212 4:3"], ["fixed on\n  fixed off", "E305 5:3"], ["fixde on", "E202 4:3"],
  ])("is on or off: %s", (line, code) => {
    expect(codesOf(scene(`rect 10 10:\n  ${line}`)).map((c) => c.replace(/\d+$/, (n) => `${Number(n) - 2}`))).toEqual([code]);
  });

  it("stands on elements only", () => {
    expect(codesOf(scene("fixed on\nrect 10 10"))).toEqual(["E212 3:3"]);
    expect(codesOf(scene('text "ab cd":\n  each word:\n    fixed on'))).toEqual([expect.stringMatching(/^E212 5:/)]);
  });
});

describe("zindex", () => {
  it("has the higher number drawn later, wherever it is", () => {
    expect(orderOf(lines("rect 10 10:  #over", "  zindex 2", "  pos 50px 50px 900px", "rect 10 10  #plain", "rect 10 10:  #under", "  zindex -1", "  pos 50px 50px -40px", "rect 10 10:  #half", "  zindex 0.5")))
      .toEqual(["under", "plain", "half", "over"]);
  });

  it("lifts a group as one thing, and the numbers in it count in it", () => {
    const card = ["group:  #card", "  zindex 5", "  rect 20 20:  #badge", "    zindex 1", "  rect 50 50  #face", "  rect 60 60:  #back", "    zindex -1"];
    expect(orderOf(lines(...card, "rect 10 10:  #six", "  zindex 6", "rect 10 10:  #two", "  zindex 2"))).toEqual(["two", "back", "face", "badge", "six"]);
    // The same for a group that is drawn as one.
    const { picture } = frameRecipe(compileOk(scene(lines("panel 60 60:  #card", "  zindex 5", "  rect 20 20:  #badge", "    zindex 1", "  rect 50 50  #face", "rect 10 10:  #two", "  zindex 2"))), 0);
    expect(picture.layers.map((l) => l.id)).toEqual(["two", "card"]);
    expect(picture.layers[1]!.picture!.layers.map((l) => l.id)).toEqual(["face", "badge"]);
  });

  it("counts with what is around a group that has no number", () => {
    expect(orderOf(lines("group:", "  rect 10 10:  #three", "    zindex 3", "  rect 10 10  #none", "rect 10 10:  #one", "  zindex 1"))).toEqual(["none", "one", "three"]);
  });

  it("goes for the letters of a text, and for what lies over it for a while", () => {
    const tl = compileOk(scene(lines('text "ab":  #t', "  zindex 2", "  in rise 2f by letter stagger 1f", "rect 90 90:  #r", "  in cover red 4f", "  zindex 1", "rect 90 90  #q")));
    expect(frameRecipe(tl, 1).picture.layers.map((l) => l.id)).toEqual(["q", "r", "r/in", "t.1", "t.2"]);
  });

  it("goes for what goes round something, and its own number counts from there", () => {
    const body = (own: string[]): string => lines("rect around t 5px:  #r", ...own, "rect 50 50  #face", "group:", "  zindex 5", '  text "ab":  #t', "    zindex 2", "    size 20px");
    expect(orderOf(body(["  opacity 50%"]))).toEqual(["face", "r", "t"]);
    expect(orderOf(body(["  zindex -1"]))).toEqual(["face", "r", "t"]);
    expect(orderOf(body(["  zindex 1"]))).toEqual(["face", "t", "r"]);
  });

  it("is over the depth and under nothing but a higher number, also of what ignores the camera", () => {
    expect(orderOf(lines("rect 10 10:  #hud", "  fixed on", "rect 10 10  #thing", "rect 10 10:  #top", "  zindex 1"))).toEqual(["thing", "hud", "top"]);
  });

  it.each([
    ["zindex", "E110 4:9"], ["zindex high", "E201 4:10"], ["zindex 3px", "E204 4:10"], ["zindex 1 -> 2 over 2f", "E212 4:3"], ["zindex 1\n  zindex 2", "E305 5:3"], ["z-index 1", "E202 4:3"],
  ])("is one number: %s", (line, code) => {
    expect(codesOf(scene(`rect 10 10:\n  ${line}`)).map((c) => c.replace(/\d+$/, (n) => `${Number(n) - 2}`))).toEqual([code]);
  });
});

describe("what is told of it", () => {
  const tl = compileOk(scene(lines("group:  #hud", "  fixed on", "  zindex 9", "  rect 10 10:  #dot", "    zindex -2.5", "  rect 10 10  #plain", "rect around dot 5px  #r")));

  it("is told where it is written, and not again of what is in it", () => {
    const lineOf = (id: string): string => new RegExp(`^ *#${id} .*\\n(?: {4}.*\\n)*`, "m").exec(explainAt(tl, 0))![0];
    expect(lineOf("hud")).toMatch(/fixed on, zindex 9/);
    expect(lineOf("dot")).toMatch(/zindex -2\.5/);
    for (const id of ["dot", "plain", "r"]) expect(lineOf(id), id).not.toMatch(/fixed/);
    for (const id of ["plain", "r"]) expect(lineOf(id), id).not.toMatch(/zindex/);
  });

  it("is not moved by the camera", () => {
    const moving = compileOk(scene(lines(MOVES, "group:  #hud", "  fixed on", "  rect 10 10  #dot", "rect 10 10  #thing")));
    expect(explainElement(moving, "dot", null)).not.toContain("camera");
    expect(explainElement(moving, "thing", null)).toContain("the camera moves until frame 5");
  });

  it("has one way to be written", () => {
    expect(format(`${HEAD}\nscene a for 1s:\n  rect 10 10:\n    fixed   on\n    zindex   09\n    zindex -1.50\n`, "t.vs")).toContain("    fixed on\n    zindex 9\n    zindex -1.5\n");
  });
});
