import { describe, expect, it } from "vitest";
import { HEAD, boxOf, compileOk, inputOf, layer, middleOf, positionOf, scene, treeOf } from "../testing.js";
import { cameraPose } from "../timeline/camera.js";
import { evalEase } from "../timeline/easing.js";
import type { EaseSpec, Layer, Timeline, Tracks } from "../timeline/ir.js";
import { inverse, transformPoint, type Vec3 } from "../timeline/mat.js";
import { layersAt } from "../timeline/placement.js";
import { frameRecipe } from "../timeline/recipe.js";
import { evalTrack } from "../timeline/tracks.js";
import { compile } from "./compile.js";
import { PLACE_TRACKS } from "./properties.js";

const lines = (...all: readonly string[]): string => all.join("\n");
const rounded = (p: readonly number[]): number[] => p.map((v) => Math.round(v * 1000) / 1000 + 0);
const saidOf = (text: string): string[] => compile(inputOf(text)).diagnostics.map((d) => `${d.code} ${d.line}:${d.col} ${d.message}`);
/** Where an element's own point is at time `t`, on the side of a jump that `frame` is on. */
const seenAt = (tl: Timeline, id: string, t: number, frame: number): number[] => rounded(transformPoint(layersAt(tl, frame).world(layer(tl, id), t), [0, 0, 0]));
const lookOf = (tl: Timeline, frame: number): number[] => rounded(cameraPose(tl, frame).look);
/** The tracks of a place, without a depth that is nothing all the time. */
const placeOf = ({ tracks }: Layer): Tracks =>
  Object.fromEntries(Object.entries(tracks).filter(([name, { keys }]) => PLACE_TRACKS.includes(name) && !(name === "posZ" && keys.every(({ v }) => v === 0))));

describe("places that stand still", () => {
  const PLACES: Record<string, string> = { one: "10px 20px 0px", two: "70px 40px 0px", three: "30px 5px 40px" };
  const dotOf = (...own: string[]): Layer =>
    layer(compileOk(scene(lines(...Object.entries(PLACES).flatMap(([id, pos]) => [`rect 4 4:  #${id}`, `  pos ${pos}`]), "rect 2 2:  #dot", ...own.map((line) => `  pos ${line}`)))), "dot");
  const inNumbers = (line: string): string => line.replace(/one|two|three/g, (id) => PLACES[id]!);

  it.each([
    ["two"], ["two at 3f"], ["one -> two ease pro over 4f"], ["one -> two ease arrive over 0.23s at 0.14s"], ["one -> hold 2f -> three ease spring.wobbly over 5f"],
    ["one -> two ease steps(3) over 3f every 4f"], ["one -> two over 2f -> one over 2f loop"], ["one -> three over 3f every 0.37s times 2"],
    ["one -> three -> two smooth ease pro over 8f"], ["one -> three -> two smooth over 3f every 5f"],
    ["one -> two over 2f", "three -> one over 3f at 4f"], ["one -> two over 2f", "three at 0.55s", "one at 9f"],
  ])("come to what the numbers would: %s %s", (...own) => {
    const named = placeOf(dotOf(...own));
    expect(named).toEqual(placeOf(dotOf(...own.map(inNumbers))));
    expect(named.posX).toBeDefined();
  });

  it("mix with numbers, which are in the plane of the element when they say no more", () => {
    expect(placeOf(dotOf("0px 0px -> three ease linear over 4f -> 5px 6px ease linear over 4f"))).toEqual(placeOf(dotOf("0px 0px 0px -> 30px 5px 40px ease linear over 4f -> 5px 6px 0px ease linear over 4f")));
    // Also on a line of its own: it comes back from where that thing is.
    expect(placeOf(dotOf("three", "5px 6px -> 8px 9px over 2f at 4f"))).toEqual(placeOf(dotOf("30px 5px 40px", "5px 6px 0px -> 8px 9px 0px over 2f at 4f")));
    const { posZ } = placeOf(dotOf("three", "5px 6px -> 8px 9px -> 1px 2px smooth over 4f at 4f"));
    expect([3, 4, 6, 9].map((f) => evalTrack(posZ, f, 0))).toEqual([40, 0, 0, 0]);
  });

  it("take a name for a number first", () => {
    const tl = compileOk(`${HEAD}\nlet left = 12px\nscene a for 1s:\n  rect 4 4:  #dot\n    pos left 3px -> left left over 4f\n`);
    expect([0, 4].map((f) => positionOf(tl, "dot", f))).toEqual([[12, 3, 0], [12, 12, 0]]);
  });
});

describe("places that move", () => {
  it("are where the frame has them, on either side of a jump", () => {
    const tl = compileOk(scene(lines("rect 4 4:  #a", "  pos 0px 0px -> 10px 0px ease linear over 5f", "  pos 50px 0px -> 60px 0px ease linear over 5f at 5f", "rect 2 2:  #dot", "  pos a")));
    expect([[4, 4], [4.125, 4], [4.875, 5], [5, 5], [5.125, 5]].map(([t, f]) => seenAt(tl, "dot", t!, f!)[0])).toEqual([8, 8.25, 50, 50, 50.25]);
  });

  it("jump on the next frame when they do so between two", () => {
    const tl = compileOk(scene(lines("rect 4 4:  #a", "  pos 0px 0px", "  pos 50px 0px at 0.44s", "rect 2 2:  #dot", "  pos a -> a 0px 10px ease linear over 10f")));
    expect([3, 4, 5].map((f) => [positionOf(tl, "a", f), positionOf(tl, "dot", f)])).toEqual([[[0, 0, 0], [0, 3, 0]], [[50, 0, 0], [50, 4, 0]], [[50, 0, 0], [50, 5, 0]]]);
  });

  it("may move in steps, and what goes there may too", () => {
    const tl = compileOk(`project "t" 100x100 @12\nscene a for 1s:\n${lines("  rect 4 4:  #a", "    pos 0px 0px -> 12px 0px ease linear over 12f", "    step 4fps", "  rect 2 2:  #dot", "    pos a", "  rect 2 2:  #slow", "    pos a", "    step 3fps")}\n`);
    const at = (id: string): number[] => Array.from({ length: 12 }, (_, f) => positionOf(tl, id, f)[0]);
    expect(at("a")).toEqual([0, 0, 0, 3, 3, 3, 6, 6, 6, 9, 9, 9]);
    expect(at("dot")).toEqual(at("a"));
    // It shows where the thing was when it last looked.
    expect(at("slow")).toEqual([0, 0, 0, 0, 3, 3, 3, 3, 6, 6, 6, 6]);
  });

  it("start again with what goes there", () => {
    const tl = compileOk(scene(lines("rect 4 4:  #a", "  pos 0px 0px -> 0px 10px ease linear over 10f", "rect 4 4:  #b", "  pos 40px 0px", "rect 2 2:  #dot", "  pos a -> b ease linear over 4f every 5f")));
    expect(Array.from({ length: 10 }, (_, f) => positionOf(tl, "dot", f).slice(0, 2))).toEqual([[0, 0], [10, 0.75], [20, 1], [30, 0.75], [40, 0], [0, 5], [10, 4.5], [20, 3.5], [30, 2], [40, 0]]);
  });

  it("are passed on a smooth way when it is time", () => {
    const still = ["rect 4 4:  #a", "  pos 0px 0px", "rect 4 4:  #b", "  pos 30px 40px", "rect 4 4:  #c", "  pos 60px 0px"];
    const way = (all: string[]): number[][] => {
      const tl = compileOk(scene(lines(...all, "rect 2 2:  #dot", "  pos a -> b -> c smooth ease linear over 8f")));
      return Array.from({ length: 10 }, (_, f) => positionOf(tl, "dot", f));
    };
    // All of it moved by the same is the same way, moved.
    const moved = way(["group:  #g", "  pos 0px 0px -> 0px 20px ease linear over 10f", ...still.map((line) => `  ${line}`)]);
    expect(moved).toEqual(way(still).map(([x, y, z], f) => [x, Math.round((y! + 2 * f) * 1000) / 1000, z]));
  });

  it("are gone along with from card to card in a ring that turns under a camera that does", () => {
    const tl = compileOk(`project "t" 1080x1920 @30\nscene a for 4s:\n${lines(
      "  orbit 0deg -20deg -> 60deg -35deg over 4s", "  ring 820px face camera:  #cards", "    pos 540px 900px", "    tilt 90deg 0deg", "    turn 0deg -> 220deg ease soft over 4s",
      "    repeat 6:  #card", "      panel 300 200:", "        fill white", "        rotate 12deg",
      "  ellipse 40 40:  #ball", "    pos card.1 -> card.3 ease pro over 16f -> hold 14f -> card.6 ease pro over 16f -> hold 14f -> card.4 ease pro over 16f at 20f",
    )}\n`);
    const off = (frame: number, card: string): number => Math.max(...positionOf(tl, "ball", frame).map((v, i) => Math.abs(v - positionOf(tl, card, frame)[i]!)));
    for (const [card, from, to] of [["card.1", 0, 20], ["card.3", 36, 50], ["card.6", 66, 80], ["card.4", 96, 119]] as const) for (let f = from; f <= to; f++) expect(off(f, card)).toBeLessThan(0.01);
    expect(off(28, "card.1")).toBeGreaterThan(50);
  });

  it("have their middle where it is when they change their size", () => {
    const tl = compileOk(scene(lines("rect 10 10:  #a", "  pos 20px 20px", "  anchor 0% 50%", "  size 10px 10px -> 50px 10px ease linear over 10f", "rect 2 2:  #dot", "  pos a")));
    expect([0, 5].map((f) => positionOf(tl, "dot", f))).toEqual([[25, 20, 0], [35, 20, 0]]);
    expect(positionOf(tl, "dot", 5).slice(0, 2)).toEqual(middleOf(tl, "a", 5));
  });
});

describe("what comes and goes", () => {
  it("has its way in and out gone along with, but not by the camera", () => {
    const tl = compileOk(scene(lines("rect 4 4:  #a", "  pos 10px 20px", "  in left 5f", "rect 2 2:  #dot", "  pos a", "look a")));
    expect(positionOf(tl, "dot", 0)).toEqual(positionOf(tl, "a", 0));
    expect(positionOf(tl, "dot", 0)[0]).not.toBeCloseTo(10, 0);
    expect([0, 2, 9].map((f) => lookOf(tl, f))).toEqual([[10, 20, 0], [10, 20, 0], [10, 20, 0]]);
    // It stands still from there on.
    expect(layer(tl, "dot").tracks.posX!.keys.at(-1)!.f).toBeLessThanOrEqual(6);
  });

  it("is where it begins until it is there, and where it has ended from then on", () => {
    const tl = compileOk(scene(lines("rect 4 4 at 3f for 4f:  #a", "  pos 10px 0px -> 50px 0px ease linear over 4f", "rect 2 2:  #dot", "  pos a", "look a")));
    expect([0, 3, 5, 6, 7, 9].map((f) => positionOf(tl, "dot", f)[0])).toEqual([10, 10, 30, 40, 50, 50]);
    expect([0, 3, 5, 6, 7, 9].map((f) => lookOf(tl, f)[0])).toEqual([10, 10, 30, 40, 50, 50]);
  });

  it("is found again by what is in a group that comes out of nothing", () => {
    const tl = compileOk(scene(lines("rect 4 4:  #a", "  pos 80px 30px", "group:  #g", "  pos 20px 20px", "  in pop 4f", "  rect 2 2:  #dot", "    pos a", "  rect 2 2:  #near", "    pos other", "  rect 2 2:  #other", "    pos 5px 5px")));
    for (const { keys } of Object.values(layer(tl, "dot").tracks)) expect(keys.every(({ v }) => Number.isFinite(v))).toBe(true);
    expect([1, 2, 3, 5, 9].map((f) => positionOf(tl, "dot", f))).toEqual(Array(5).fill([80, 30, 0]));
    // Two in that group are still to each other, also while it is nothing.
    expect(placeOf(layer(tl, "near"))).toEqual({ posX: { keys: [{ f: 0, v: 5 }] }, posY: { keys: [{ f: 0, v: 5 }] } });
  });

  it("takes what covers it along", () => {
    const tl = compileOk(scene(lines("rect 4 4:  #a", "  pos 10px 20px -> 50px 20px ease linear over 10f", "rect 20 20:  #b", "  pos a", "  in cover red 6f")));
    const over = tl.layers.find(({ of, id }) => of === "b" || id.startsWith("b/"))!;
    expect(placeOf(over)).toEqual(placeOf(layer(tl, "b")));
    expect(middleOf(tl, "b", 4)).toEqual([26, 20]);
  });
});

describe("what is around them", () => {
  it("does not matter when it holds both", () => {
    const tl = compileOk(scene(lines("group:  #g", "  pos 0px 0px -> 50px 50px over 8f", "  rotate 0deg -> 90deg over 8f", "  tilt 10deg 20deg", "  rect 4 4:  #a", "    pos 10px 20px 5px", "  group:  #h", "    pos 1px 2px", "    rect 2 2:  #dot", "      pos a")));
    expect(placeOf(layer(tl, "dot"))).toEqual({ posX: { keys: [{ f: 0, v: 9 }] }, posY: { keys: [{ f: 0, v: 18 }] }, posZ: { keys: [{ f: 0, v: 5 }] } });
  });

  it("can be a panel, of which numbers say a share", () => {
    const tl = compileOk(scene(lines("panel 40 20:  #p", "  fill white", "  pos 50px 50px", "  size 40px 20px -> 80px 20px ease linear over 10f", "  rect 4 4:  #a", "    pos 50% 0px", "  rect 2 2:  #dot", "    pos -50% 0px -> a 25% 1px ease linear over 5f")));
    expect(positionOf(tl, "a", 5)).toEqual([80, 50, 0]);
    expect([0, 5].map((f) => positionOf(tl, "dot", f))).toEqual([[30, 50, 0], [95, 51, 0]]);
  });

  it("is no larger for what goes elsewhere, whenever that is worked out", () => {
    const [ring, dot] = [["ring 20:  #r", "  pos 50px 50px", "  rect 4 4  #one", "  rect 4 4:  #two", "    pos far"], ["rect 2 2:  #dot", "  pos r"]];
    // The size of `r` is asked for before `two` has its place, and after that. In both `two` leaves its slot in the ring empty.
    for (const parts of [[dot, ring], [ring, dot]]) expect(positionOf(compileOk(scene(lines(...parts.flat(), "rect 4 4:  #far", "  pos 400px 300px"))), "dot", 0)).toEqual([50, 50, 0]);
    const tl = compileOk(scene(lines("group:  #g", "  pos 50px 50px", "  rect 10 10  #a", "  rect 4 4:  #b", "    pos far", "rect 4 4:  #far", "  pos 400px 300px", "rect around g 0px  #box", "rect 2 2:  #dot", "  pos g")));
    expect(boxOf(tl, "box", 0)).toEqual({ x: 45, y: 45, w: 10, h: 10 });
    expect(positionOf(tl, "dot", 0)).toEqual([50, 50, 0]);
  });

  it("may be all there is", () => {
    const tl = compileOk(scene(lines("group:  #spot", "  pos 30px 0px -> 30px 40px ease linear over 10f", "group:  #holder", "  pos 7px 8px", "  rect 4 4:  #a", "    pos spot", "rect 2 2:  #dot", "  pos holder")));
    expect(positionOf(tl, "a", 5)).toEqual([30, 20, 0]);
    expect(positionOf(tl, "dot", 5)).toEqual([7, 8, 0]);
  });
});

describe("one after another", () => {
  const PARTS = [["rect 4 4:  #a", "  pos 10px 0px -> 30px 0px ease linear over 10f"], ["rect 4 4:  #b", "  pos a 0px 10px"], ["rect 4 4:  #c", "  pos b 0px 10px -> a ease linear over 10f"], ["rect around c 1px  #box"]];

  it("they are settled in the order in which they need each other", () => {
    const places = [PARTS, [...PARTS].reverse(), [PARTS[2]!, PARTS[0]!, PARTS[3]!, PARTS[1]!]].map((parts) => {
      const tl = compileOk(scene(lines(...parts.flat())));
      return ["a", "b", "c"].map((id) => positionOf(tl, id, 5)).concat([middleOf(tl, "box", 5) as unknown as Vec3]);
    });
    expect(places).toEqual(Array(3).fill([[20, 0, 0], [20, 10, 0], [20, 10, 0], [20, 10]]));
  });

  it("they may be a long row, whichever end is written first", () => {
    const row = Array.from({ length: 1500 }, (_, i) => [`rect 1 1:  #r${i}`, i === 0 ? "  pos 5px 5px" : `  pos r${i - 1} 1px 0px`]);
    for (const parts of [row, [...row].reverse()]) expect(positionOf(compileOk(scene(lines(...parts.flat()))), "r1499", 0)).toEqual([1504, 5, 0]);
  });
});

describe("the camera", () => {
  const DEEP = ["rect 4 4:  #a", "  pos 10px 20px 30px", 'text "ab":  #t', "  size 10px", "  pos 70px 40px -> 70px 60px ease linear over 10f"];

  it("looks at how far away something is as well, and comes back to its own plane", () => {
    const tl = compileOk(scene(lines(...DEEP, "look a -> t ease linear over 4f", "look 50px 50px at 8f")));
    expect([0, 2, 4, 6, 8, 9].map((f) => lookOf(tl, f))).toEqual([[10, 20, 30], [40, 32, 15], [70, 48, 0], [70, 52, 0], [50, 50, 0], [50, 50, 0]]);
  });

  it("does so from its scene's place in the world, and from none in a move through all of them", () => {
    const tl = compileOk(`${HEAD}\nscene a for 1s:\n  bg red\nscene b for 1s origin 1000px 0px 50px:\n  rect 4 4:  #a\n    pos 10px 20px\n  look a -> 0px 0px ease linear over 5f\n`);
    expect([10, 15].map((f) => lookOf(tl, f))).toEqual([[1010, 20, 50], [1000, 0, 50]]);
    const all = compileOk(`${HEAD}\nrect 4 4:  #a\n  pos 10px 20px -> 30px 20px ease linear over 20f\nlook a\nscene a for 1s:\n  bg red\nscene b for 1s:\n  bg blue\n`);
    expect([0, 10, 15].map((f) => lookOf(all, f))).toEqual([[10, 20, 0], [20, 20, 0], [25, 20, 0]]);
  });

  it("can keep what it looks at sharp", () => {
    const tl = compileOk(scene(lines(...DEEP, "look a", "dof 20px focus t")));
    expect(lookOf(tl, 3)).toEqual([10, 20, 30]);
  });

  it("flies from copy to copy of a loop, each of which is a group with something in it that is far away", () => {
    const words = ['each what, y in "a" 20px, "b" 80px, "c" 20px:  #word', "  text what:", "    size 10px", "    pos 50px y ($i * 600px)"];
    const tl = compileOk(scene(lines(...words, "look word.1 -> word.2 ease linear over 4f", "look word.2 -> word.3 ease linear over 4f at 5f", "dof 10px focus word.3")));
    expect([0, 2, 4, 7, 9].map((f) => lookOf(tl, f))).toEqual([[50, 20, 0], [50, 50, 300], [50, 80, 600], [50, 50, 900], [50, 20, 1200]]);
    // What it is focused on is where the thing is that is seen, and not where the empty point of its group is.
    const sharp = (f: number): number => frameRecipe(tl, f).picture.layers.find(({ id }) => id.includes("word.3"))!.defocus!.focus;
    const { distance } = cameraPose(tl, 0);
    expect(sharp(0)).toBeCloseTo(distance + 1200, 6);
    expect(sharp(9)).toBeCloseTo(distance, 6);
  });
});

describe("while one scene takes over from another", () => {
  const FIRST = ["scene a for 1s:", "  orbit 20deg 0deg", "  rect 4 4:  #x", "    pos 10px 20px -> 50px 20px ease linear over 10f", "  rect 2 2:  #dot", "    pos x", "  look x"];
  const NEXT = (transition: string): string[] => [`scene b for 1s${transition} origin 500px 0px 0px:`, "  orbit -30deg 10deg -> 30deg 10deg ease linear over 10f", "  rect 4 4:  #y", "    pos 0px 0px 30px -> 0px 80px 0px ease linear over 8f", "  rect 2 2:  #ball", "    pos y -> 5px 5px ease linear over 5f at 2f", "  look y"];

  it("each has its own places and its own look, from the first frame on which it is seen", () => {
    const [cut, joined] = ["", " transition fade 4f"].map((t) => compileOk(lines(HEAD, ...FIRST, ...NEXT(t), ""))) as [Timeline, Timeline];
    const lookIn = (tl: Timeline, scene: number, frame: number): number[] => rounded(cameraPose(tl, frame, frame, tl.scenes[scene]!).look);
    expect(joined.scenes.map(({ start, end }) => [start, end])).toEqual([[0, 10], [6, 16]]);
    for (let f = 0; f < 10; f++) {
      expect(positionOf(joined, "ball", 6 + f), `ball ${f}`).toEqual(positionOf(cut, "ball", 10 + f));
      expect(lookIn(joined, 1, 6 + f), `look ${f}`).toEqual(lookIn(cut, 1, 10 + f));
      expect([positionOf(joined, "dot", f), lookIn(joined, 0, f)]).toEqual([positionOf(cut, "dot", f), lookIn(cut, 0, f)]);
    }
    expect([6, 7, 9].map((f) => lookIn(joined, 1, f))).toEqual([[500, 0, 30], [500, 10, 26.25], [500, 30, 18.75]]);
    expect([6, 7, 9].map((f) => lookIn(joined, 0, f)[0])).toEqual([34, 38, 46]);
  });

  it("what is outside of both, and faces the camera, is gone along with in the scene that a frame belongs to", () => {
    const body = ["ring 30 face camera:  #r", "  pos 50px 50px", "  repeat 3:  #card", "    group:", "      rect 4 4", "      rect 4 4:  #spot", "        pos 20px 0px", "rect 2 2:  #dot", "  pos card.2.spot", "scene a for 1s:", "  orbit 40deg 0deg", "  bg red"];
    for (const [transition, second] of [["", 10], [" transition fade 5f", 7], [" transition fade 4f", 8], [" transition fade 1f", 9]] as const) {
      // The last scene is turned as the first is: what goes there ends where it began, and was somewhere else in between.
      const tl = compileOk(lines(HEAD, ...body, `scene b for 1s${transition}:`, "  orbit -50deg 0deg", "  bg blue", "scene c for 1s:", "  orbit 40deg 0deg", "  bg green", ""));
      const frames = Array.from({ length: tl.duration }, (_, f) => f);
      for (const f of frames) expect(positionOf(tl, "dot", f), `${transition} ${f}`).toEqual(positionOf(tl, "card.2.spot", f));
      const at = frames.map((f) => positionOf(tl, "dot", f)[2]);
      // It is turned the other way from the frame on which the next scene takes over.
      expect(at.findIndex((z) => z !== at[0]), transition).toBe(second);
      expect([new Set(at).size, at.at(-1)], transition).toEqual([2, at[0]]);
    }
  });
});

describe("a place that cannot be gone to", () => {
  const TWO = `${HEAD}\nscene one for 1s:\n  rect 4 4  #x\nscene two for 1s:\n`;
  it.each([
    [`${TWO}  look x\n`, 'E309 5:8 "x" is in another scene, "one": the camera can go to what is in its own scene, or outside of all'],
    [`${TWO}  bg red\nrect 4 4:\n  pos x\n`, 'E309 7:7 "x" is in the scene "one", and this element is outside of all scenes: write this "pos" in that scene'],
    [scene(lines("rect 4 4:  #x", "  fixed on", "look x")), 'E309 5:8 "x" is fixed: it ignores the camera, which cannot look at it for that reason'],
    [scene(lines("rect 4 4:  #x", "  fixed on", "rect 4 4:", "  pos x")), 'E309 6:9 "x" is fixed and ignores the camera, and this element does not, so they have no space in common: write "fixed on" for both of them, or for neither'],
    [scene(lines("rect 4 4  #x", "rect 4 4:", "  fixed on", "  pos x")), 'E309 6:9 this element is fixed and ignores the camera, and "x" does not, so they have no space in common: write "fixed on" for both of them, or for neither'],
    [scene(lines("group:  #g", "  rect 4 4  #x", "  pos x")), 'E309 5:9 "x" is in this element and goes wherever that goes'],
    [scene(lines("rect 4 4:  #a", "  pos b", "rect 4 4:  #b", "  pos c 1px 1px", "group:", "  pos a", "  rect 4 4  #c")), 'E309 4:9 "b" goes to where this element goes, so neither of them has a place to begin with: write one of the two in numbers'],
    [scene(lines("rect 4 4  #x", "rect 4 4:", "  pos x 5px")), 'E110 5:11 after the name of an element come two numbers or none, for how far from its middle: "pos x +5px 0px"'],
    [scene(lines("rect 4 4  #x", "rect 4 4:", "  pin top", "  pos x")), 'E212 6:5 a "pin" says where this element is, and a "pos" next to it only how far from there, in numbers, as in "pos 0px -20px"'],
    [scene(lines("rect 4 4  #x", "rect 4 4  #y", "rect around y 2px:", "  pos x")), 'E212 6:5 what goes around something has its place from that, and a "pos" says only how far from there, in numbers, as in "pos 0px -20px"'],
    [scene(lines("rect 4 4  #x", 'text "ab":', "  each letter:", "    pos x")), 'E204 6:11 "pos" takes numbers here, which say how far it goes from where it stands: only the "pos" of a whole element goes to "x"'],
    [scene(lines("rect 4 4:", "  pos top left")), 'E201 4:9 there is no element called "top": where the top left of the frame is meant, or of the panel around, that is "pin top left"'],
    [scene(lines("rect 4 4  #x", "rect 4 4:", "  pos x", "  scale x")), 'E204 6:11 "scale" takes a percent ("50%") or a ratio ("0.5"), and "x" is not a number'],
  ])("%#", (text, said) => expect(saidOf(text)).toEqual([said]));

  it("gets a fix when it is a pin that is meant, and nothing else is on the line", () => {
    const fixOf = (line: string): unknown => compile(inputOf(scene(lines("rect 4 4:", `  ${line}`)))).diagnostics[0]!.fix;
    expect(fixOf("pos center")).toEqual({ line: 4, col: 5, endLine: 4, endCol: 8, text: "pin" });
    expect(["pos center -> top over 2f", "pos center 5px 5px", "pos center at 2f"].map(fixOf)).toEqual([undefined, undefined, undefined]);
  });

  it("is said once, whatever else goes there, and in every copy of a line for the first", () => {
    expect(saidOf(scene(lines("rect 4 4:  #a", "  pos b", "rect 4 4:  #b", "  pos a", "rect 4 4:  #c", "  pos a", "repeat 3:", "  rect 4 4:", "    pos nothing")))).toEqual([
      expect.stringMatching(/^E309 4:9 /), expect.stringMatching(/^E201 11:11 /),
    ]);
  });
});

/** Numbers and choices from a seed. */
function dice(seed: number) {
  let state = (seed * 2654435761 + 12345) >>> 0;
  const next = (): number => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 5; i++) next();
  return {
    pick: <T>(from: readonly T[]): T => from[Math.floor(next() * from.length)]!,
    int: (a: number, b: number): number => Math.floor(a + next() * (b - a + 1)),
    some: (share: number): boolean => next() < share,
  };
}

const EASES: Record<string, EaseSpec> = { linear: { kind: "bezier", p: [0, 0, 1, 1] }, "steps(3)": { kind: "steps", n: 3 } };

describe("pieces put together by chance", () => {
  interface Way { places: { id: string; by: [number, number] }[]; over: number[]; eases: string[] }

  /** Groups in groups that move, turn and grow, and in some of them things that go from one to another. */
  function pieceOf(seed: number): { text: string; ways: Map<string, Way> } {
    const { pick, int, some } = dice(seed);
    const px = (): string => `${int(-90, 90)}px`;
    const moving = (value: () => string): string => (some(0.4) ? value() : `${value()} -> ${value()} ease ${pick(["pro", "linear", "steps(3)", "arrive"])} over ${int(1, 12)}f${some(0.3) ? " loop" : some(0.4) ? ` at ${int(0, 12)}f` : ""}`);
    const [names, ways, out]: [string[], Map<string, Way>, (string | { id: string; indent: string })[]] = [[], new Map(), []];
    const node = (depth: number, indent: string): void => {
      const [kind, id] = [pick(depth > 2 ? ["rect 9 5", "ellipse 7 7"] : ["rect 9 5", "group", "group", "panel 60 40", "ring 40", "ring 40 face camera"]), `e${names.length}`];
      names.push(id);
      out.push(`${indent}${kind}:  #${id}`, `${indent}  pos ${moving(() => `${px()} ${px()} ${px()}`)}`);
      if (kind.startsWith("panel")) out.push(`${indent}  fill white`);
      if (some(0.4)) out.push(`${indent}  rotate ${moving(() => `${int(-180, 180)}deg`)}`);
      if (some(0.3)) out.push(`${indent}  tilt ${moving(() => `${int(-60, 60)}deg ${int(-60, 60)}deg`)}`);
      if (some(0.3)) out.push(`${indent}  scale ${moving(() => `${int(40, 160)}%`)}`);
      if (some(0.2)) out.push(`${indent}  in ${pick(["rise", "left", "flip"])} ${int(2, 9)}f`);
      if (/^(rect|ellipse)/.test(kind)) return;
      for (let i = int(1, 3); i > 0; i--) node(depth + 1, `${indent}  `);
      if (some(0.5)) out.push({ id: `f${out.length}`, indent: `${indent}  ` });
    };
    for (let i = int(1, 3); i > 0; i--) node(0, "  ");
    out.push({ id: "f", indent: "  " });
    const body = out.flatMap((line) => {
      if (typeof line === "string") return [line];
      const places = Array.from({ length: int(1, 3) }, () => ({ id: pick(names), by: (some(0.7) ? [0, 0] : [int(-20, 20), int(-20, 20)]) as [number, number] }));
      const way: Way = { places, over: places.slice(1).map(() => int(1, 9)), eases: places.slice(1).map(() => pick(Object.keys(EASES))) };
      ways.set(line.id, way);
      const words = places.map(({ id, by: [x, y] }) => (x === 0 && y === 0 ? id : `${id} ${x}px ${y}px`));
      return [`${line.indent}rect 2 2:  #${line.id}`, `${line.indent}  pos ${words[0]}${way.over.map((over, i) => ` -> ${words[i + 1]} ease ${way.eases[i]} over ${over}f`).join("")}`];
    });
    return { text: lines(`project "t" 400x300 @30`, `scene a for 1s origin ${px()} ${px()} ${px()}:`, `  orbit ${moving(() => `${int(-40, 40)}deg ${int(-30, 30)}deg`)}`, ...body, ""), ways };
  }

  it("have everything on the middle of what it goes to, on every frame", () => {
    let checked = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { text, ways } = pieceOf(seed);
      const { timeline: tl, diagnostics } = compile(inputOf(text));
      // Some go to something that they are in, and rings of names there are too.
      if (tl === null) {
        expect(diagnostics.filter((d) => d.severity === "error").map((d) => d.code)).toEqual(expect.arrayContaining(["E309"]));
        continue;
      }
      // Measured as they are without what goes elsewhere, which leaves its slot in a ring empty.
      const without = ({ tracks, ...rest }: Layer): Layer => ({ ...rest, tracks: Object.fromEntries(Object.entries(tracks).filter(([name]) => !PLACE_TRACKS.includes(name))) });
      const tree = treeOf({ ...tl, layers: tl.layers.flatMap((l) => (!ways.has(l.id) ? [l] : l.slot === null ? [] : [without(l)])) });
      for (const [id, { places, over, eases }] of ways) {
        const self = layer(tl, id);
        const rest: Timeline = { ...tl, layers: tl.layers.map((l) => (l === self ? { ...self, tracks: { posX: { keys: [{ f: 0, v: 0 }] }, posY: { keys: [{ f: 0, v: 0 }] } } } : l)) };
        for (let f = 0; f < tl.duration; f++) {
          const [at, bare] = [layersAt(tl, f), layersAt(rest, f)];
          const back = inverse(bare.world(layer(rest, id), f));
          if (back === null) continue;
          const placed = places.map(({ id: name, by: [x, y] }): Vec3 => {
            const target = layer(tl, name);
            const box = tree.measure(target)!;
            const p = transformPoint(back, transformPoint(at.world(target, f), [box.x + box.w / 2, box.y + box.h / 2, tree.depth(target)]));
            return [p[0] + x, p[1] + y, p[2]];
          });
          let [i, since] = [0, 0];
          while (i < over.length && f >= since + over[i]!) since += over[i++]!;
          const way = i < over.length ? evalEase(EASES[eases[i]!]!, (f - since) / over[i]!) : 0;
          const [a, b] = [placed[i]!, placed[Math.min(i + 1, placed.length - 1)]!];
          const want = a.map((v, axis) => v + (b[axis]! - v) * way);
          const is = transformPoint(back, transformPoint(at.world(self, f), [0, 0, 0]));
          const most = Math.max(...is.map((v, axis) => Math.abs(v - want[axis]!)));
          if (most > 0.005 + 1e-5 * Math.max(...want.map(Math.abs))) expect.fail(`seed ${seed}, "${id}" on frame ${f}: ${rounded(is)} instead of ${rounded(want)}\n${text}`);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(2000);
  });
});
