import { describe, expect, it } from "vitest";
import { boxOf, codesOf, compileOk, inputOf, layer, middleOf, positionOf, scene } from "../testing.js";
import type { Timeline } from "../timeline/ir.js";
import { frameRecipe } from "../timeline/recipe.js";
import { compile } from "./compile.js";

/** The middles of everything a script draws, in the order it is written. The lines after the first are indented by hand, under a scene of 100 x 100. */
const placesOf = (body: string, frame = 0): [number, number][] => {
  const tl = compileOk(scene(body));
  return tl.layers.filter((l) => l.kind === "shape" || l.kind === "text").map((l) => middleOf(tl, l.id, frame));
};
/** The top left corner of the first thing that is drawn. */
const cornerOf = (body: string, frame = 0): [number, number] => {
  const tl = compileOk(scene(body));
  const { x, y } = boxOf(tl, tl.layers.find((l) => l.kind === "shape" || l.kind === "text")!.id, frame);
  return [x, y];
};
const sizeIn = (tl: Timeline, id: string, frame = 0): [number, number] => {
  const { w, h } = boxOf(tl, id, frame);
  return [w, h];
};
const sizeOf = (body: string, id: string, frame = 0): [number, number] => sizeIn(compileOk(scene(body)), id, frame);
/** What is wrong with a script, in words. */
const saidOf = (body: string): string => compile(inputOf(scene(body))).diagnostics.map((d) => `${d.code} ${d.line}:${d.col} ${d.message}`).join("\n");
/** Some lines, one to an argument. */
const lines = (...all: string[]): string => all.join("\n");

describe("a row", () => {
  it("gives each child a slot, which stays whatever its neighbours do", () => {
    expect(placesOf(lines("row gap 10px:", "  rect 10 10:", "    pos 0px -30px -> 0px 0px over 5f", "    scale 300%", "  rect 10 10"))).toEqual([[40, 20], [60, 50]]);
  });

  it("is a group whose middle is its place, with a time, a scale and a turn of its own", () => {
    const tl = compileOk(scene(lines("row gap 10px at 2f for 4f:  #r", "  pos 30px 40px", "  scale 200%", "  rotate 90deg", "  rect 10 10  #a", "  rect 10 10  #b")));
    expect([middleOf(tl, "a", 2), middleOf(tl, "b", 2)]).toEqual([[30, 20], [30, 60]]);
    expect([layer(tl, "a").start, layer(tl, "a").end]).toEqual([2, 6]);
  });

  it("puts its children beside each other without a gap when none is given", () => expect(placesOf(lines("row:", "  rect 20 10", "  rect 10 10"))).toEqual([[45, 50], [60, 50]]));

  it("keeps free what a child takes when it is largest, and nothing for its scale", () => {
    expect(placesOf(lines("row:", "  rect 10 10:", "    size 10px 10px -> 40px 10px over 5f", "  rect 20 10:", "    scale 50% -> 400%"))).toEqual([[40, 50], [70, 50]]);
  });

  it.each([["start", 45], ["center", 50], ["end", 55]])("stands on one edge or one middle: %s", (align, y) => {
    expect(placesOf(lines(`row align ${align}:`, "  rect 10 20", "  rect 10 10"))[1]).toEqual([55, y]);
  });

  it("puts texts on one line, also those of a loop, and what has no letters on it", () => {
    const body = (inner: string[]): string => lines("row align baseline:", ...inner, "  rect 10 10");
    const texts = compileOk(scene(body(['  text "a":  #a', "    size 100px", '  text "b":  #b', "    size 50px"])));
    const copies = compileOk(scene(body(["  each s in 100px, 50px:  #c", '    text "a":  #t', "      size s"])));
    // A line of the box font is 1.2 of its size high, and its letters stand on a line at 0.9 of it.
    const lineOf = (tl: Timeline, id: string, size: number): number => boxOf(tl, id, 0).y + boxOf(tl, id, 0).h - 0.3 * size;
    const [a, b] = [lineOf(texts, "a", 100), lineOf(texts, "b", 50)];
    expect(a).toBeCloseTo(b, 3);
    expect(lineOf(copies, "c.1.t", 100)).toBeCloseTo(lineOf(copies, "c.2.t", 50), 3);
    const box = texts.layers.find((l) => l.kind === "shape")!;
    expect(boxOf(texts, box.id, 0).y + 10).toBeCloseTo(a, 3);
  });

  it("has the middle of a child in its slot, whatever its anchor", () => {
    expect(placesOf(lines("row gap 10px:", "  rect 10 10:", "    anchor 0% 100%", "  rect 10 10"))).toEqual([[40, 50], [60, 50]]);
    // So a bar with its anchor at its left grows to the right, in a slot that is as wide as it comes to be.
    const tl = compileOk(scene(lines("row:", "  rect 0 10:  #bar", "    anchor 0% 50%", "    size 0px 10px -> 40px 10px ease linear over 4f", "  rect 20 10")));
    expect([0, 2, 4].map((f) => [boxOf(tl, "bar", f).x, boxOf(tl, "bar", f).w])).toEqual([[20, 0], [20, 20], [20, 40]]);
  });

  it("takes each copy of a loop and each part as a child, and the loop itself as none", () => {
    expect(placesOf(lines("row gap 5px:", "  rect 10 10", "  repeat 2:", "    rect 10 10", "  rect 10 10"))).toEqual([[27.5, 50], [42.5, 50], [57.5, 50], [72.5, 50]]);
    const tl = compileOk(`project "t" 100x100 @10\ndef two:\n  rect 10 10:\n    pos 0px -10px\n  rect 10 10:\n    pos 0px 10px\nscene a for 1s:\n  row gap 10px:\n    use two\n    rect 10 10  #r\n`);
    expect(middleOf(tl, "r", 0)).toEqual([60, 50]);
  });

  it("can be in another layout, and is as large there as it is laid out", () => {
    expect(placesOf(lines("stack gap 10px:", "  row gap 10px:", "    rect 10 10:", "      pos 0px -30px", "    rect 10 20", "  rect 10 10"))).toEqual([[40, 10], [60, 40], [50, 65]]);
  });

  it("is not in the way of a line, whose points say how long it is", () => {
    expect(placesOf(lines("row gap 10px:", "  line 0 0 20 0:", "    stroke red 2px", "  rect 10 10"))).toEqual([[40, 50], [65, 50]]);
  });

  it("says what is wrong with its header", () => {
    expect(saidOf(lines("row gap 10px gap 5px:", "  rect 1 1"))).toMatch(/^E110 3:16 "gap" is given twice/);
    expect(saidOf(lines("row align middle:", "  rect 1 1"))).toMatch(/^E209 3:13 "align" is one of: start, center, end, baseline; "middle" is not/);
    expect(saidOf(lines("stack align baseline:", "  rect 1 1"))).toMatch(/^E209 3:15 .*start, center, end/);
    expect(saidOf(lines("row gap 5deg:", "  rect 1 1"))).toMatch(/^E204 3:11 .*gap/);
    expect(saidOf(lines("row 10px:", "  rect 1 1"))).toMatch(/^E110 3:7 .*gap/);
    expect(saidOf(lines("row cell 10 10:", "  rect 1 1"))).toMatch(/^E110 3:7 .*grid/);
  });
});

describe("a stack and a grid", () => {
  it("goes down, on the left edge when it is told", () => {
    expect(placesOf(lines("stack gap 10px align start:", "  rect 30 10", "  rect 10 10"))).toEqual([[50, 40], [40, 60]]);
  });

  it("fills row by row, in cells as large as the largest child", () => {
    expect(placesOf(lines("grid 2 gap 10px:", "  repeat 3:", "    rect 10 10"))).toEqual([[40, 40], [60, 40], [40, 60]]);
    expect(placesOf(lines("grid 2 gap 10px 0px:", "  repeat 2:", "    rect 10 10", "  rect 20 20"))).toEqual([[35, 40], [65, 40], [35, 60]]);
    expect(placesOf(lines("grid 2 gap 2px cell 20px 30px:", "  repeat 3:", "    rect 10 10"))).toEqual([[39, 34], [61, 34], [39, 66]]);
  });

  it("is as large as its cells for what goes by its size", () => {
    expect(sizeOf(lines("panel hug 5px:  #p", "  grid 2 cell 20px 30px:", "    rect 1 1", "    rect 1 1"), "p")).toEqual([50, 40]);
  });

  it("has a whole number of columns and cells of some size", () => {
    expect(saidOf(lines("grid 1.5:", "  rect 1 1"))).toMatch(/^E209 3:8 .*whole number of columns/);
    expect(saidOf(lines("grid 0:", "  rect 1 1"))).toMatch(/^E209 3:8 .*columns/);
    expect(saidOf(lines("grid 2 cell -1px 5px:", "  rect 1 1"))).toMatch(/^E209 3:15 .*negative/);
    expect(saidOf(lines("grid:", "  rect 1 1"))).toMatch(/^E110 3:7 .*number of columns/);
    expect(saidOf(lines("grid gap 9px:", "  rect 1 1"))).toMatch(/^E110 3:8 .*number of columns/);
  });
});

describe("a ring", () => {
  it("stands its children around, the first at the top", () => {
    expect(placesOf(lines("ring 40px:", "  repeat 4:", "    rect 10 10"))).toEqual([[50, 10], [90, 50], [50, 90], [10, 50]]);
    expect(placesOf(lines("ring 40px arc 180deg:", "  repeat 3:", "    rect 10 10"))).toEqual([[10, 50], [50, 10], [90, 50]]);
    expect(placesOf(lines("ring 40px start 0deg arc 90deg:", "  repeat 2:", "    rect 10 10"))).toEqual([[90, 50], [50, 90]]);
  });

  it("opens and turns, and leaves its children upright or turns them with it", () => {
    const at = (face: string, frame: number): unknown => {
      const tl = compileOk(scene(lines(`ring 20px${face}:`, "  radius 20px -> 40px ease linear over 4f", "  turn 0deg -> 90deg ease linear over 4f", "  rect 10 4  #r")));
      return [middleOf(tl, "r", frame), sizeIn(tl, "r", frame)];
    };
    expect([at("", 0), at("", 4)]).toEqual([[[50, 30], [10, 4]], [[90, 50], [10, 4]]]);
    expect([at(" face out", 0), at(" face out", 4)]).toEqual([[[50, 30], [10, 4]], [[90, 50], [4, 10]]]);
  });

  it("has the radius of its header until a line says another", () => {
    expect(placesOf(lines("ring 20px:", "  radius 40px at 5f", "  rect 10 10"), 4)).toEqual([[50, 30]]);
    expect(placesOf(lines("ring 20px:", "  radius 40px at 5f", "  rect 10 10"), 5)).toEqual([[50, 10]]);
  });

  it("puts the middle of a child on it, whatever its anchor and wherever that is turned to", () => {
    expect(placesOf(lines("ring 40px face out:", "  repeat 2:", "    rect 10 10:", "      anchor 50% 100%", "  rect 10 4:", "    anchor 0% 0%", "  rect 10 10"))).toEqual([[50, 10], [90, 50], [50, 90], [10, 50]]);
  });

  it("can keep its children facing the camera while it lies down", () => {
    const tl = compileOk(scene(lines("ring 40px face camera:", "  tilt 90deg 0deg", "  repeat 4:  #c", "    rect 10 10  #r")));
    const [w, h] = sizeIn(tl, "c.1.r", 0);
    expect([w, h]).toEqual([10, 10]);
    expect(positionOf(tl, "c.1.r", 0)[2]).not.toBe(0);
  });

  it("says what is wrong with it", () => {
    expect(saidOf(lines("ring 40px face front:", "  rect 1 1"))).toMatch(/^E209 3:18 "face" is one of: up, out, camera; "front" is not/);
    expect(saidOf(lines("ring -40px:", "  rect 1 1"))).toMatch(/^E209 3:8 the radius of a ring cannot be negative/);
    expect(saidOf(lines("ring 40px gap 5px:", "  rect 1 1"))).toMatch(/^E110 3:13 .*evenly/);
    expect(saidOf(lines("row:", "  turn 5deg", "  rect 1 1"))).toMatch(/^E212 4:5 .*ring/);
  });
});

describe("a layout with little in it", () => {
  it.each(["row", "stack", "grid 3", "ring 40px"])("takes nothing, one child, and one of no size: %s", (head) => {
    expect(codesOf(scene(`${head}  #r`))).toEqual([]);
    expect(codesOf(scene(lines(`${head}:  #r`, "  opacity 50%")))).toEqual([]);
    const at = head.startsWith("ring") ? [50, 10] : [50, 50];
    expect(placesOf(lines(`${head}:`, "  rect 10 10"))).toEqual([at]);
    expect(placesOf(lines(`${head}:`, "  rect 0 0"))).toEqual([at]);
    expect(codesOf(scene(lines(`${head}:`, "  group:", "    pos 5px 5px")))).toEqual([]);
  });

  it("has no numbers in it that are none", () => {
    const tl = compileOk(scene(lines("row:  #a", "  stack:  #b", "    grid 2:  #c", "      ring 5px:  #d", "        group  #e", "panel hug 0px:  #p", "  row  #q")));
    for (const l of tl.layers) if (l.slot !== null) expect(Object.values(l.slot).every((v) => typeof v !== "number" || Number.isFinite(v))).toBe(true);
    expect(sizeIn(tl, "p")).toEqual([0, 0]);
  });
});

describe("children that come one after the other", () => {
  const startsOf = (body: string): number[] => {
    const tl = compileOk(scene(body));
    return tl.layers.filter((l) => l.kind === "shape").map((l) => l.start);
  };

  it("start later by a stagger or a spread", () => {
    expect(startsOf(lines("row stagger 2f:", "  rect 1 1", "  rect 1 1", "  rect 1 1"))).toEqual([0, 2, 4]);
    expect(startsOf(lines("row spread 6f from end:", "  rect 1 1", "  rect 1 1", "  rect 1 1"))).toEqual([6, 3, 0]);
    expect(startsOf(lines("row stagger 1f at 1f:", "  rect 1 1 at 2f", "  rect 1 1", "  rect 1 1"))).toEqual([3, 2, 3]);
  });

  it("are the copies of a loop too, after what the loop has itself", () => {
    expect(startsOf(lines("row stagger 1f:", "  rect 1 1", "  repeat 2:", "    rect 1 1", "  rect 1 1"))).toEqual([0, 1, 2, 3]);
    expect(startsOf(lines("row stagger 1f:", "  repeat 3 stagger 2f:", "    rect 1 1"))).toEqual([0, 3, 6]);
  });

  it("know how much later they start", () => {
    const tl = compileOk(scene(lines("row stagger 2f:", "  repeat 3:  #c", "    rect 1 1:  #r", "      opacity 0% -> 100% over 1f at (8f - $d)")));
    // Counted from its own start, each is there at the same time.
    expect([1, 2, 3].map((i) => layer(tl, `c.${i}.r`).tracks.opacity!.keys[0]!.f)).toEqual([8, 8, 8]);
  });

  it("count without what is pinned", () => {
    expect(startsOf(lines("row stagger 2f:", "  rect 1 1", "  rect 1 1:", "    pin top", "  rect 1 1"))).toEqual([0, 0, 2]);
  });

  it("need a time", () => expect(saidOf(lines("row stagger 2px:", "  rect 1 1"))).toMatch(/^E204 3:15 "stagger" is a time/));
});

describe("pin", () => {
  // In a frame of 100 x 100.
  it.each([
    ["pin bottom left 4px 8px", [4, 82]], ["pin top 3px", [45, 3]], ["pin center", [45, 45]], ["pin right", [90, 45]], ["pin top right 5px", [85, 5]],
    ["pin bottom left 4px 8px\n  pos 5px 0px", [9, 82]], ["pin left top 1px 2px", [1, 2]], ["pin left 10%", [10, 45]], ["pin bottom right -5px", [95, 95]],
  ])("%s", (line, want) => expect(cornerOf(`rect 10 10:\n  ${line}`)).toEqual(want));

  it("moves its distances", () => {
    const at = (f: number): [number, number] => cornerOf(lines("rect 10 10:", "  pin bottom right 0px -> 20px 40px ease linear over 4f"), f);
    expect([0, 2, 4, 9].map(at)).toEqual([[90, 90], [80, 70], [70, 50], [70, 50]]);
    expect(cornerOf(lines("rect 10 10:", "  pin top 0px", "  pin top 20px at 5f"), 5)).toEqual([45, 20]);
  });

  it("slides in with a pos, and wiggles", () => {
    const at = (f: number): [number, number] => cornerOf(lines("rect 10 10:", "  pin left 10px", "  pos -20px 0px -> 0px 0px ease linear over 4f"), f);
    expect([at(0), at(4)]).toEqual([[-10, 45], [10, 45]]);
    const tl = compileOk(scene(lines("rect 10 10:  #r", "  pin top left 10px", "  sway pos 5px 0px every 4f")));
    expect([0, 1].map((f) => boxOf(tl, "r", f).x)).toEqual([10, 15]);
  });

  it("grows, turns and scales from the point it is pinned by", () => {
    expect(cornerOf(lines("rect 10 10:", "  pin top left 5px", "  scale 300%"))).toEqual([5, 5]);
    expect(cornerOf(lines("rect 10 10:", "  pin bottom right 5px", "  size 40px 20px"))).toEqual([55, 75]);
  });

  it("goes by the nearest panel, through groups and copies, and follows it", () => {
    const src = lines("panel 40 40:", "  size 40px 40px -> 80px 40px ease linear over 10f", "  each v, h in top left, bottom right:", "    rect 4 4:", "      pin v h 2px");
    expect([0, 5].map((f) => placesOf(src, f))).toEqual([[[34, 34], [66, 66]], [[24, 34], [76, 66]]]);
    expect(cornerOf(lines("panel 40 40:", "  rect 4 4:", "    pin right 25%"))).toEqual([56, 48]);
  });

  it("pins a group, a part and a layout by what they take up", () => {
    const tl = compileOk(scene(lines("group:", "  pin bottom left 5px", "  rect 10 10:  #a", "    pos 30px 30px", "  rect 10 10:  #b", "    pos 40px 30px")));
    expect([boxOf(tl, "a", 0), boxOf(tl, "b", 0)]).toMatchObject([{ x: 5, y: 85 }, { x: 15, y: 85 }]);
    expect(placesOf(lines("row gap 10px:", "  pin bottom 5px", "  rect 10 10", "  rect 10 20"))).toEqual([[40, 85], [60, 85]]);
    // Its scale leaves the corner where it is, as that of a rect does.
    const scaled = compileOk(scene(lines("group:", "  pin bottom left 5px", "  scale 200%", "  rect 10 10:  #a", "    pos 30px 30px")));
    expect(boxOf(scaled, "a", 0)).toEqual({ x: 5, y: 75, w: 20, h: 20 });
    expect(placesOf(lines("ring 20px:", "  pin top 5px", "  repeat 4:", "    rect 10 10"))).toEqual([[50, 10], [70, 30], [50, 50], [30, 30]]);
  });

  it("pins a text by its lines and a line by its points", () => {
    const tl = compileOk(scene(lines('text "ab":  #t', "  size 10px", "  pin top left 2px", "line 0 0 20 0:  #l", "  stroke red 1px", "  pin bottom 10px")));
    expect(boxOf(tl, "t", 0)).toEqual({ x: 2, y: 2, w: 12, h: 12 });
    expect(boxOf(tl, "l", 0)).toEqual({ x: 40, y: 90, w: 20, h: 0 });
  });

  it("takes no slot in a layout", () => {
    expect(placesOf(lines("row gap 10px:", "  rect 10 10", "  rect 4 4:", "    pin top left", "  rect 10 10"))).toEqual([[40, 50], [2, 2], [60, 50]]);
  });

  it("says what is wrong with it", () => {
    const of = (...more: string[]): string => saidOf(lines("rect 10 10:", ...more.map((line) => `  ${line}`)));
    expect(of("pin 10px")).toMatch(/^E110 4:9 .*point/);
    expect(of("pin topleft 10px")).toMatch(/^E209 4:9 "pin" .*top.*"topleft" is not/);
    expect(of("pin top bottom")).toMatch(/^E209 4:13 .*top/);
    expect(of("pin top 10px 20px")).toMatch(/^E110 4:18 .*one distance/);
    expect(of("pin center 10px")).toMatch(/^E110 4:16 .*center/);
    expect(of("pin top left 1px 2px 3px")).toMatch(/^E110 4:26 .*one too many/);
    expect(of("pin top 10px -> left 20px")).toMatch(/^E110 4:21 .*point/);
    expect(of("pin top", "anchor 0% 0%")).toMatch(/^E212 5:5 .*pin/);
    expect(of("pin top 10px", "pin left 10px at 5f")).toMatch(/^E209 5:9 .*point/);
    expect(saidOf("pin top")).toMatch(/^E212 3:3/);
  });
});

describe("a panel that hugs", () => {
  it("is as large as what is in it, and a margin", () => {
    expect(sizeOf(lines("panel hug 10px 5px:  #p", '  text "ab":', "    size 100px", "  rect 500 500:", "    pin center"), "p")).toEqual([140, 130]);
    expect(sizeOf(lines("panel hug 10px:  #p", "  panel hug 5px:", "    rect 20 20"), "p")).toEqual([50, 50]);
    expect(sizeOf("panel hug 10px  #p", "p")).toEqual([20, 20]);
    expect(sizeOf(lines("panel hug 10px:  #p", "  fill red"), "p")).toEqual([20, 20]);
  });

  it("has its children in its middle, wherever they stand", () => {
    const tl = compileOk(scene(lines("panel hug 5px:  #p", "  rect 10 10:  #a", "    pos 30px 0px", "  rect 10 10:  #b", "    pos 50px 0px", "  line 60 0 70 0:  #l", "    stroke red 1px")));
    expect(sizeIn(tl, "p")).toEqual([55, 20]);
    expect(["a", "b", "l"].map((id) => middleOf(tl, id, 0))).toEqual([[32.5, 50], [52.5, 50], [67.5, 50]]);
  });

  it("does not move while they come in", () => {
    const tl = compileOk(scene(lines("panel hug 5px:  #p", "  rect 10 10:  #a", "    pos 0px 40px -> 0px 0px over 4f", "    scale 20% -> 100% over 4f")));
    expect([0, 4].map((f) => boxOf(tl, "p", f))).toEqual([{ x: 40, y: 40, w: 20, h: 20 }, { x: 40, y: 40, w: 20, h: 20 }]);
    expect(middleOf(tl, "a", 0)).toEqual([50, 90]);
  });

  it("can be filled by a percent and pinned to, neither of which makes it larger", () => {
    const tl = compileOk(scene(lines("panel hug 10px radius 4px:  #p", "  rect 1 1:  #fill", "    size 100% 100%", "  rect 20 10  #in", "  rect 4 4:  #dot", "    pin top left -2px")));
    expect([sizeIn(tl, "p"), boxOf(tl, "fill", 0), boxOf(tl, "dot", 0)]).toEqual([[40, 30], { x: 30, y: 35, w: 40, h: 30 }, { x: 28, y: 33, w: 4, h: 4 }]);
    expect(layer(tl, "p").shape).toMatchObject({ kind: "rect", w: 40, h: 30, radius: 4 });
  });

  it("is a child, a copy and a pinned thing like any other", () => {
    expect(sizeOf(lines("stack gap 10px:", "  panel hug 5px:  #p", '    text "ab":', "      size 10px", "  rect 10 10"), "p")).toEqual([22, 22]);
    const tl = compileOk(scene(lines("panel hug 5px:  #p", "  pin bottom right 10px", "  rect 20 10")));
    expect(boxOf(tl, "p", 0)).toEqual({ x: 60, y: 70, w: 30, h: 20 });
  });

  it("has its size from what is in it, and from nothing else", () => {
    expect(saidOf(lines("panel hug 10px:", "  size 50px 50px", "  rect 1 1"))).toMatch(/^E212 4:5 .*hug/);
    expect(saidOf(lines("panel hug -10px:", "  rect 1 1"))).toMatch(/^E209 3:13 .*negative/);
    expect(saidOf(lines("panel hug:", "  rect 1 1"))).toMatch(/^E110 3:12 /);
    expect(saidOf(lines("panel hug radius 9:", "  rect 1 1"))).toMatch(/^E110 3:13 expected how much space/);
    // A distance may be called by any name.
    const named = lines("panel hug gap arc:", "  rect 1 1", "grid 2 gap gap face:", "  rect 1 1", "rect around r gap", "rect 5 5  #r");
    expect(codesOf(`${scene(named)}let gap = 9px\nlet arc = 5px\nlet face = 4px\n`)).toEqual([]);
  });
});

it("draws what stands in layouts, on every frame", () => {
  const tl = compileOk(scene(lines("panel hug 8px 4px:", "  fill white", "  row gap 4px stagger 1f:", "    each c in red, blue:", "      rect 6 6:", "        fill c", '    text "a":', "      size 10px", "  rect 3 3:", "    pin top right 1px")));
  for (let f = 0; f < 10; f++) expect(() => frameRecipe(tl, f)).not.toThrow();
  expect(frameRecipe(tl, 9).picture.layers).toHaveLength(1);
});
