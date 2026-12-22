import { describe, expect, it } from "vitest";
import { compileOk, layer, scene } from "../testing.js";
import { entryAt, shownAt } from "./film.js";
import type { Layer } from "./ir.js";
import { frameRecipe } from "./recipe.js";

/** A text of the box font, which is 12 px to a letter at 20 px. */
const counted = (...lines: string[]): Layer => layer(compileOk(scene(`text "{}":  #t\n  size 20px\n${lines.map((l) => `  ${l}\n`).join("")}  count 1 -> 100 over 8f ease linear`)), "t");

describe("what a layer shows when that changes", () => {
  it("is the last thing that has begun", () => {
    const film = [0, 3, 3.5, 7].map((f) => ({ f, shape: { kind: "ellipse", w: f, h: 1 } as const, words: String(f), x: 0, y: 0 }));
    expect([-1, 0, 2.9, 3, 3.4, 3.5, 6, 7, 99].map((f) => entryAt(film, f)!.f)).toEqual([0, 0, 0, 3, 3, 3.5, 3.5, 7, 7]);
    expect(entryAt([], 3)).toBeUndefined();
  });

  it("stands about the layer's own point, by the side that the text goes by", () => {
    // Three figures are 36 wide, and one is 12.
    expect(shownAt(counted(), 0)).toMatchObject({ width: 12, ax: 0.5, ay: 0.5, paintBox: null });
    expect(shownAt(counted("align left"), 0)).toMatchObject({ width: 12, ax: 1.5 });
    expect(shownAt(counted("align right"), 0)).toMatchObject({ width: 12, ax: -0.5 });
    expect(shownAt(counted("anchor 0% 0%", "align left"), 0)).toMatchObject({ width: 12, ax: 0, ay: 0 });
    expect(shownAt(counted(), 9)).toMatchObject({ width: 36, ax: 0.5 });
  });

  it("is painted as a part of what it ends as", () => {
    const painted = (l: Layer): Layer => ({ ...l, fill: { kind: "linear", stops: [{ at: 0, color: [1, 0, 0, 1] }, { at: 1, color: [0, 0, 1, 1] }], values: { angle: 0 } } });
    expect(shownAt(painted(counted("align left")), 0)!.paintBox).toEqual({ x: 0, y: 0, w: 36, h: 24 });
    expect(shownAt(painted(counted()), 0)!.paintBox).toEqual({ x: -12, y: 0, w: 36, h: 24 });
    expect(shownAt(painted(counted()), 9)!.paintBox).toBeNull();
  });

  it("is the same through the shutter, and goes at the beat of a layer that has one", () => {
    const tl = compileOk(scene('text "{}":  #t\n  size 20px\n  step 2\n  count 0 -> 10 over 10f ease linear'));
    expect([0, 3, 4, 5, 9].map((f) => frameRecipe(tl, f).picture.layers[0]!.width)).toEqual([12, 12, 12, 12, 12]);
    const says = (f: number): number => (frameRecipe(tl, f).picture.layers[0]!.shape as { glyphs: { g: string }[] }).glyphs.length;
    expect(new Set([0, 3, 4, 5, 9].map(says))).toEqual(new Set([1]));
    const at = (f: number): string => JSON.stringify(frameRecipe(tl, f).picture.layers[0]!.shape);
    expect([at(0) === at(4), at(4) === at(5), at(5) === at(9)]).toEqual([true, false, true]);
    const { model, open, close } = frameRecipe(tl, 5).picture.layers[0]!;
    expect([open, close]).toEqual([model, model]);
  });
});
