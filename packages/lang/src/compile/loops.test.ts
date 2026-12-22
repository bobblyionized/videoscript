// Places in the copies of a loop. The frame is 100 x 100, and there are ten frames in a second.
import { describe, expect, it } from "vitest";
import { explainAt } from "../explain.js";
import { boxOf, compileOk, middleOf, positionOf, scene } from "../testing.js";
import { frameRecipe } from "../timeline/recipe.js";

const lines = (...all: string[]): string => all.join("\n");
const indented = (all: readonly string[]): string[] => all.map((line) => `  ${line}`);
/** The middles of everything a script draws, in the order it is written. */
const placesOf = (...body: string[]): [number, number][] => {
  const tl = compileOk(scene(lines(...body)));
  return tl.layers.filter((l) => l.kind === "shape").map((l) => middleOf(tl, l.id, 0));
};

/** Things with a place of every kind. The one that is looked at is `#x`. */
const THINGS: readonly (readonly [what: string, ...body: string[]])[] = [
  ["a pos", "rect 10 10:  #x", "  pos 20px 30px"],
  ["a pos in percent and in depth, that moves", "rect 10 10:  #x", "  pos 20% 30% 40px -> 80% 10% 0px over 6f"],
  ["a pos that moves along a curve", "rect 10 10:  #x", "  pos 10px 10px -> 40px 90px -> 90px 20px smooth over 8f"],
  ["two lines about its pos", "rect 10 10:  #x", "  pos 20px 30px", "  pos 60px 30px at 3f"],
  ["no place", "rect 10 10  #x"],
  ["another anchor", "rect 10 10:  #x", "  anchor 0% 0%", "  pos 0px 0px"],
  ["the points of a line", "line 10 20 50 80:  #x", "  stroke white 2px"],
  ["the points of a line, and a pos", "line 10 20 50 80:  #x", "  stroke white 2px", "  pos 30px 40px"],
  ["a pin", "rect 10 10:  #x", "  pin bottom right 5px"],
  ["a pin, and a pos from there", "rect 10 10:  #x", "  pin left 5px", "  pos 0px 20px"],
  ["a text", 'text "ab":  #x', "  size 20px", "  pos 30px 60px"],
  ["a group", "group:", "  pos 30px 20px", "  rect 10 10:  #x", "    pos 5px 5px"],
  ["a group without a place", "group:", "  rect 10 10:  #x", "    pos 5px 5px"],
  ["a panel", "panel 40 40:", "  pos 30px 30px", "  fill white", "  rect 10 10:  #x", "    pos 25% 25%"],
  ["a layout", "row gap 5px:", "  pos 40px 20px", "  rect 10 10", "  rect 10 10:  #x", "    pos 0px 5px"],
  ["what goes round something", "rect 10 10:  #y", "  pos 20px 30px", "rect around y 2px:  #x", "  pos 3px 0px"],
  ["a move", "rect 10 10:  #x", "  pos 20px 30px", "  wiggle pos 4px 4px every 3f seed 5", "  in left 6f"],
];

describe("a place in a loop", () => {
  it.each(THINGS)("is what it is without the loop: %s", (_, ...body) => {
    const alone = compileOk(scene(lines(...body)));
    const copied = compileOk(scene(lines("repeat 1:  #c", ...indented(body))));
    const twice = compileOk(scene(lines("repeat 1:  #c", ...indented(["each a in 1:  #d", ...indented(body)]))));
    for (const frame of [0, 2, 4, 9]) {
      expect(positionOf(copied, "c.1.x", frame)).toEqual(positionOf(alone, "x", frame).map((v) => expect.closeTo(v, 6)));
      expect(positionOf(twice, "c.1.d.1.x", frame)).toEqual(positionOf(alone, "x", frame).map((v) => expect.closeTo(v, 6)));
      expect(boxOf(copied, "c.1.x", frame)).toMatchObject({ w: boxOf(alone, "x", frame).w });
    }
  });

  it("can be another for each copy", () => {
    expect(placesOf("each y in 20%, 50%, 80%:", "  rect 10 10:", "    pos 50% y")).toEqual([[50, 20], [50, 50], [50, 80]]);
    expect(placesOf("repeat 2:", "  line 0 ($i * 10) 100 ($i * 10):", "    stroke white 1px")).toEqual([[50, 0], [50, 10]]);
    expect(placesOf("repeat 2x2:", "  rect 10 10:", "    pos (20px + $col * 50px) (30px + $row * 40px)")).toEqual([[20, 30], [70, 30], [20, 70], [70, 70]]);
  });

  it("counts from the copy as soon as that has one of its own, whoever writes it", () => {
    const things = ["  rect 10 10:", "    pos 0px 10px"];
    expect(placesOf("repeat 2:", "  pos (20px + $i * 40px) 50px", ...things)).toEqual([[20, 60], [60, 60]]);
    // A group is as large as what is in it, and is pinned by its corner.
    expect(placesOf("repeat 1:", "  pin top left 20px", ...things)).toEqual([[25, 25]]);
    expect(placesOf("repeat 1:", "  pos 20px 50px -> 20px 90px over 5f at 3f", ...things)).toEqual([[20, 60]]);
    const styled = compileOk(`project "t" 100x100 @10\ndef there(x):\n  pos x 50px\nscene a for 1s:\n  repeat 1:\n    use there(30px)\n    rect 10 10:  #x\n      pos 0px 10px\n`);
    expect(middleOf(styled, styled.layers.at(-1)!.id, 0)).toEqual([30, 60]);
  });

  it("goes along when the copy moves, grows or turns, which is about the middle of the frame", () => {
    const things = ["  rect 10 10:", "    pos 20px 30px"];
    expect(placesOf("repeat 1:", "  scale 50%", ...things)).toEqual([[35, 40]]);
    expect(placesOf("repeat 1:", "  rotate 90deg", ...things)).toEqual([[70, 20]]);
    const moved = compileOk(scene(lines("repeat 1:", "  in left 4f", ...things)));
    const [first, last] = [0, 9].map((frame) => middleOf(moved, moved.layers.at(-1)!.id, frame));
    expect(first![0]).toBeLessThan(20);
    expect(last).toEqual([20, 30]);
  });

  it("is one in what the loop is in: a group, a panel, a part, a layout", () => {
    const loop = ["  repeat 1:", "    rect 10 10:", "      pos 5px 5px"];
    expect(placesOf("group:", "  pos 30px 20px", ...loop)).toEqual([[35, 25]]);
    expect(placesOf("panel 40 40:", "  pos 30px 20px", "  fill white", ...loop).at(-1)).toEqual([35, 25]);
    // Whatever is in a copy, the middle of it all is in its slot.
    expect(placesOf("row gap 10px:", "  rect 10 10", ...loop)).toEqual([[40, 50], [60, 50]]);
    const part = compileOk(`project "t" 100x100 @10\ndef two:\n  repeat 1:\n    rect 10 10:\n      pos 5px 5px\nscene a for 1s:\n  use two:\n    pos 30px 20px\n  repeat 1:\n    use two:\n      pos 60px 20px\n`);
    expect(part.layers.filter((l) => l.kind === "shape").map((l) => middleOf(part, l.id, 0))).toEqual([[35, 25], [65, 25]]);
  });

  it("is one in the scene, wherever that is", () => {
    const tl = compileOk(`project "t" 100x100 @10\nscene a for 1s origin 500px 0px 0px:\n  repeat 1:  #c\n    rect 10 10:  #x\n      pos 20px 30px\n`);
    const [drawn] = frameRecipe(tl, 0).picture.layers;
    expect(drawn!.id).toBe("c.1.x");
    expect(positionOf(tl, "c.1.x", 0).slice(0, 2)).toEqual([520, 30]);
  });

  it("is told as it is written", () => {
    const of = (...body: string[]): string => explainAt(compileOk(scene(lines("repeat 2:  #c", ...indented(body)))), 0);
    expect(of("rect 10 10:", "  pos 20px (30px + $i * 10px)")).toMatch(/pos 20px 30px[\s\S]*pos 20px 40px/);
    expect(of("line 10 20 50 80:", "  stroke white 2px")).toContain("line 10 20 50 80");
    expect(of("rect 10 10:  #y", "  pos 20px 30px", "rect around y 2px:", "  pos 3px 0px")).toContain("pos 3px 0px");
    expect(of("group:", "  pos 20px 30px", "  rect 10 10:", "    pos 1px 2px")).toMatch(/pos 1px 2px[\s\S]*pos 20px 30px/);
    expect(of("rect 10 10:", "  pin left 5px", "  pos 0px 20px")).toContain("pos 0px 20px");
  });
});
