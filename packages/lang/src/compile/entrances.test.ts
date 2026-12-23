import { describe, expect, it } from "vitest";
import { formatDiagnostic } from "../diagnostics.js";
import { format } from "../fmt.js";
import { TAKES } from "../syntax/parse/moves.js";
import { parse } from "../syntax/parser.js";
import { HEAD, boxOf, codesOf, compileOk, inputOf, layer, opacityOf, positionOf, scene } from "../testing.js";
import { entryAt } from "../timeline/film.js";
import type { EaseSpec, Layer, Timeline } from "../timeline/ir.js";
import { frameRecipe, type DrawLayer } from "../timeline/recipe.js";
import { evalTrack } from "../timeline/tracks.js";
import { compile } from "./compile.js";
import { MOVES, MOVE_NAMES, mirrored } from "./moves.js";

// Ten frames a second, and a scene of ten frames. A letter of the box font is 60 px wide at 100 px, and its line 120 px high.

/** The text `t`, 100 px large, with these lines under it. */
const source = (words: string, ...lines: string[]): string => scene(`text "${words}":  #t\n  size 100px\n${lines.map((l) => `  ${l}\n`).join("")}`);
const text = (words: string, ...lines: string[]): Timeline => compileOk(source(words, ...lines));
/** The letters, words or lines that a text is taken apart into: not the blocks over them, nor the cursor. */
const units = (tl: Timeline, id = "t"): Layer[] => tl.layers.filter((l) => l.of === id && !l.id.includes("/"));
/** A rect of 40 by 20 with one line under it. */
const card = (...lines: string[]): Timeline => compileOk(scene(`rect 40 20:  #r\n${lines.map((l) => `  ${l}\n`).join("")}`));
const REST: Record<string, number> = { dScale: 1, dOpacity: 1 };
/** Everything that is added to a layer at a frame. */
const added = (l: Layer, f: number): Record<string, number> =>
  Object.fromEntries(["dx", "dy", "dz", "dScale", "dRotate", "dTiltX", "dTiltY", "dBlur", "dOpacity"].map((name) => [name, evalTrack(l.tracks[name], f, REST[name] ?? 0)]));
const offsets = (line: string, f: number): Record<string, number> => added(layer(card(line), "r"), f);
const closely = (want: Record<string, number>): Record<string, unknown> => Object.fromEntries(Object.entries(want).map(([name, v]) => [name, expect.closeTo(v, 6)]));
const drawnOf = (tl: Timeline, id: string, f: number): DrawLayer | undefined => frameRecipe(tl, f).picture.layers.find((l) => l.id === id);
/** How wide the part of a layer is that lies between its edges. */
function seenWidth(tl: Timeline, id: string, f: number): number {
  const draw = drawnOf(tl, id, f);
  if (draw === undefined) return 0;
  let [from, to] = [0, draw.width];
  for (const { x, d } of draw.edges ?? []) [from, to] = x > 0 ? [from, Math.min(to, d)] : [Math.max(from, -d), to];
  return Math.max(0, to - from);
}
/** The frames of the scene on which anything but the background is drawn. */
const seenFrames = (script: string): number[] => {
  const tl = compileOk(script);
  return Array.from({ length: tl.duration }, (_, f) => f).filter((f) => frameRecipe(tl, f).picture.layers.some((l) => l.opacity > 0));
};
/** What a text says at a frame. */
function shownAt(body: string, f: number): string {
  const t = layer(compileOk(scene(body)), "t");
  return (t.film === null ? undefined : entryAt(t.film, f))?.words ?? t.words!;
}

describe("a move", () => {
  it.each<[string, number, Record<string, number>]>([
    ["in rise 5f", 0, { dy: 8, dOpacity: 0 }], ["in rise 5f", 3, { dOpacity: 1 }], ["in rise 5f", 5, { dy: 0, dOpacity: 1 }],
    ["in drop 5f", 0, { dy: -8 }], ["in left 5f", 0, { dx: -8 }], ["in right 5f", 0, { dx: 8 }],
    ["in pop 5f", 0, { dScale: 0 }], ["in focus 5f", 0, { dBlur: 24, dOpacity: 0 }], ["in flip 5f", 0, { dTiltY: 90 }],
    ["out rise 5f", 5, { dy: 0, dOpacity: 1 }], ["out rise 5f", 10, { dy: -8, dOpacity: 0 }], ["out left 5f", 10, { dx: -8 }], ["out flip 5f", 10, { dTiltY: -90 }],
    ["in fade 2f at 4f", 1, { dOpacity: 0 }], ["in fade 2f at 4f", 6, { dOpacity: 1 }], ["out fade 2f at 4f", 4, { dOpacity: 1 }], ["out fade 2f at 4f", 7, { dOpacity: 0 }],
  ])("%s at frame %i", (line, f, want) => expect(offsets(line, f)).toMatchObject(closely(want)));

  it("adds to the element's own place", () => {
    const tl = card("pos 50px 50px", "in rise 5f");
    expect([0, 5].map((f) => positionOf(tl, "r", f))).toEqual([[50, 58, 0], [50, 50, 0]]);
  });

  it("takes its own time when none is said, whatever the frame rate", () => {
    // Ten frames at 60 a second, on a piece of ten a second.
    expect(layer(card("in rise"), "r").tracks.dy!.keys.map((k) => k.f)).toEqual([0, expect.closeTo(10 / 6, 6)]);
    expect(layer(card("out fade"), "r").tracks.dOpacity!.keys.at(-1)!.f).toBe(10);
  });

  it("takes the easing that is written, and a way out the mirrored one", () => {
    const ease = (line: string): unknown => layer(card(line), "r").tracks.dy!.keys.at(-1)!.ease;
    expect(ease("in rise 5f ease linear")).toEqual({ kind: "bezier", p: [0, 0, 1, 1] });
    expect(ease("in rise 5f ease spring(0.4)")).toMatchObject({ kind: "spring" });
    expect(ease("out rise 5f")).toEqual(mirrored(ease("in rise 5f") as EaseSpec));
  });

  it("works on whatever is drawn", () => {
    const tl = compileOk(scene("group:  #g\n  in rise 5f\n  rect 10 20:\n    pos 0px 40px\n  rect 10 20\npanel 40 20:  #p\n  in pop 5f\n  rect 5 5\nellipse 10 10:  #e\n  out drop 5f\npoly 5 10:  #y\n  in wipe 5f"));
    // The group reaches from 10 above its point to 50 below it.
    expect(added(layer(tl, "g"), 0).dy).toBeCloseTo(24, 6);
    expect(added(layer(tl, "p"), 0).dScale).toBe(0);
    expect(added(layer(tl, "e"), 10).dy).toBeCloseTo(4, 6);
    expect(layer(tl, "y").wipe).toMatchObject({ in: 0 });
  });

  it("goes by the size that is seen", () => expect(added(layer(card("scale 200%", "in rise 5f"), "r"), 0).dy).toBeCloseTo(16, 6));

  it("does nothing to a group that has nothing in it", () => expect(compileOk(scene("group:  #g\n  in cover red 5f")).layers.map((l) => l.id)).toEqual(["g"]));

  it("comes with a part and its values, and in a loop", () => {
    const tl = compileOk(`${scene("repeat 2:\n  use card(5f):\n    pos ($i * 10px) 0px")}\ndef card(d, how = rise):\n  in how d at (d - 4f)\n  rect 10 20\n`);
    const groups = tl.layers.filter((l) => l.tracks.dy !== undefined);
    expect(groups).toHaveLength(2);
    for (const g of groups) expect(g.tracks.dy!.keys.map((k) => k.f)).toEqual([1, 6]);
  });

  it("gives way to one of the element's own when it comes with a style", () => {
    const tl = compileOk(`${scene("rect 40 20:  #r\n  use enter\n  in pop 2f")}\ndef enter:\n  in rise 5f\n  out fade 2f\n`);
    expect(layer(tl, "r").tracks.dy).toBeUndefined();
    expect([added(layer(tl, "r"), 0).dScale, added(layer(tl, "r"), 10).dOpacity]).toEqual([0, 0]);
  });
});

describe("before an entrance and after an exit", () => {
  it.each(MOVE_NAMES)("nothing is seen of a word with %s", (name) => {
    const color = MOVES[name].takes === "color" ? " red" : "";
    expect(seenFrames(scene(`text "ab" at 1f for 8f:  #t\n  in ${name}${color} 2f at 2f`))[0]).toBeGreaterThanOrEqual(3);
    expect(seenFrames(scene(`text "ab" at 1f for 8f:  #t\n  out ${name}${color} 2f at 2f`)).at(-1)).toBeLessThanOrEqual(5);
  });

  it("nothing is seen, whatever the opacity of the element says", () =>
    expect(seenFrames(scene('text "ab":\n  opacity 50% -> 100% over 5f\n  in fade 2f at 4f\n  out fade 2f at 7f'))).toEqual([5, 6, 7, 8]));
});

describe("units that come one after the other", () => {
  it("end an exit with the element, unit by unit", () =>
    expect(units(text("abc", "out fade 2f by letter stagger 1f")).map((l) => l.tracks.dOpacity!.keys.map((k) => k.f))).toEqual([[6, 8], [7, 9], [8, 10]]));

  it("start an entrance at its time", () =>
    expect(units(text("abc", "in fade 2f by letter spread 4f at 1f")).map((l) => l.tracks.dOpacity!.keys.slice(-2).map((k) => k.f))).toEqual([[1, 3], [3, 5], [5, 7]]));

  it("are there from the start of the text, and are seen when their turn comes", () => {
    const tl = text("ab", "in fade 2f by letter stagger 4f");
    expect(units(tl).map((l) => l.start)).toEqual([0, 0]);
    expect([3, 5, 6].map((f) => opacityOf(tl, "t.2", f))).toEqual([0, expect.closeTo(0.5, 6), 1]);
  });

  it("take turns in any order", () =>
    expect(units(text("abc", "in fade 2f by letter stagger 1f from end")).map((l) => l.tracks.dOpacity!.keys.at(-1)!.f)).toEqual([4, 3, 2]));

  it("go by letter when they scatter and nothing else is said", () => {
    expect(units(text("abc", "in scatter 2f")).map((l) => l.words)).toEqual(["a", "b", "c"]);
    expect(units(text("ab cd", "in scatter 2f by word")).map((l) => l.words)).toEqual(["ab", "cd"]);
    expect(units(text("ab cd", "each word:", "  rotate 1deg", "in scatter 2f")).map((l) => l.words)).toEqual(["ab", "cd"]);
  });

  it("are left alone by a move of the whole text", () => {
    const tl = text("ab", "in pop 2f by letter", "out fade 2f");
    for (const l of units(tl)) expect(l.tracks.dOpacity).toBeUndefined();
    expect(added(layer(tl, "t"), 10).dOpacity).toBe(0);
    expect(added(layer(tl, "t"), 0).dScale).toBe(1);
  });

  it("have their own lines as well, which count from their own start", () => {
    const tl = text("ab", "each letter stagger 2f:", "  rotate 10deg -> 0deg over 2f", "in rise 3f by letter stagger 1f");
    expect(units(tl).map((l) => [l.start, l.tracks.rotate!.keys[0]!.f, l.tracks.dy!.keys[0]!.f])).toEqual([[0, 0, 0], [2, 2, 3]]);
  });

  it("can have the move among their own lines", () => {
    const tl = text("abc", "each letter stagger 1f:", "  in rise 3f", "  out fade 2f");
    expect(units(tl).map((l) => l.tracks.dy!.keys.map((k) => k.f))).toEqual([[0, 3], [1, 4], [2, 5]]);
    expect(units(tl).map((l) => l.tracks.dOpacity!.keys.at(-1)!.f)).toEqual([8, 9, 10]);
    expect(units(text("abc", "each letter:", "  in rise (1f + $i * 2f)")).map((l) => l.tracks.dy!.keys.at(-1)!.f)).toEqual([1, 3, 5]);
  });

  it("come from a side of their own, the same one each time", () => {
    const from = units(text("abcde", "in scatter 5f by letter")).map((l) => [evalTrack(l.tracks.dx, 0, 0), evalTrack(l.tracks.dy, 0, 0)] as const);
    // A third of 300.
    from.forEach(([x, y]) => expect(Math.hypot(x, y)).toBeCloseTo(100, 6));
    expect(from[0]![0]).toBeLessThan(-85);
    expect(from[4]![0]).toBeGreaterThan(85);
    expect(new Set(from.map(([x, y]) => Math.round(Math.atan2(y, x) * 10))).size).toBe(5);
    expect(units(text("abcde", "in scatter 5f by letter")).map((l) => [evalTrack(l.tracks.dx, 0, 0), evalTrack(l.tracks.dy, 0, 0)])).toEqual(from);
  });

  it("have a third of the frame to come over when they are no text", () => expect(Math.hypot(offsets("in scatter 5f", 0).dx!, offsets("in scatter 5f", 0).dy!)).toBeCloseTo(100 / 3, 6));
});

describe("what does not fit", () => {
  it("is shortened, which is said", () => {
    const src = scene("rect 4 4 for 6f:  #r\n  in fade 6f\n  out fade 6f");
    expect(codesOf(src)).toEqual(["W409 5:5"]);
    expect([0, 3, 6].map((f) => evalTrack(layer(compileOk(src), "r").tracks.dOpacity, f, 1))).toEqual([0, 1, 0]);
    expect(seenFrames(scene('text "abcdefgh" for 4f:\n  in rise 8f by letter stagger 3f\n  out rise 8f')).length).toBeGreaterThan(0);
  });

  it("is so with its stagger and its start", () => {
    const src = source("ab", "in fade 10f by letter stagger 6f at 4f");
    expect(codesOf(src)).toEqual(["W409 5:5"]);
    expect(units(compileOk(src)).map((l) => l.tracks.dOpacity!.keys.slice(-2).map((k) => k.f))).toEqual([[2, 7], [5, 10]]);
  });

  it("is so when it is an exit that starts too late to end in time", () => {
    const src = scene("rect 4 4:  #r\n  out fade 6f at 7f");
    expect(codesOf(src)).toEqual(["W409 4:5"]);
    expect(layer(compileOk(src), "r").tracks.dOpacity!.keys.map((k) => k.f)).toEqual([7, 10]);
  });

  it("is no matter of rounding", () => expect(codesOf(scene("rect 4 4 for 0.5s:\n  in fade 0.25s\n  out fade 0.2500001s"))).toEqual([]));
});

describe("a block", () => {
  it("covers a word at half time", () => {
    const tl = text("ab", "in cover red 10f");
    expect([4, 5].map((f) => opacityOf(tl, "t", f))).toEqual([0, 1]);
    // 120 and 6 on both sides wide; 11, 70 and 11 high.
    expect(boxOf(tl, "t/in", 5)).toEqual(expect.objectContaining({ w: 132, h: 92 }));
    expect([0, 5, 9.99].map((f) => seenWidth(tl, "t/in", f))).toEqual([0, 132, expect.closeTo(0, 0)]);
    expect(layer(tl, "t/in")).toMatchObject({ of: "t", fill: { kind: "solid", color: [1, 0, 0, 1] }, shape: { kind: "rect", radius: 0 } });
  });

  it("goes with the word: its place, its turn, its size and its opacity", () => {
    const tl = text("ab", "pos 40px 30px -> 60px 30px over 10f", "rotate 90deg", "scale 50%", "opacity 40%", "z 3".replace("z 3", "tilt 0deg 0deg"), "in cover red 10f");
    for (const f of [0, 5, 9]) {
      const [word, block] = [boxOf(tl, "t", f), boxOf(tl, "t/in", f)];
      expect(block.x + block.w / 2 - (word.x + word.w / 2)).toBeCloseTo(boxOf(tl, "t/in", 0).x + boxOf(tl, "t/in", 0).w / 2 - (boxOf(tl, "t", 0).x + boxOf(tl, "t", 0).w / 2), 3);
      expect(opacityOf(tl, "t/in", f)).toBeCloseTo(0.4, 6);
    }
    expect(boxOf(tl, "t/in", 5)).toMatchObject({ w: 46, h: 66 });
  });

  it("stands in the order of drawing right after what it covers", () => {
    const tl = compileOk(scene('text "ab":  #t\n  in cover red 5f\n  out cover red 5f\nrect 10 10  #over'));
    expect(tl.layers.map((l) => l.id)).toEqual(["t", "t/in", "t/out", "over"]);
    expect(frameRecipe(tl, 2).picture.layers.map((l) => [l.id, l.opacity])).toEqual([["t", 0], ["t/in", 1], ["over", 1]]);
  });

  it("is one for each word", () => {
    const tl = text("ab cd", "in uncover red 4f by word stagger 2f");
    const blocks = (l: Timeline): unknown[] => l.layers.filter(({ id }) => id.endsWith("/in")).map(({ id, start, end, parent }) => [id, start, end, parent]);
    // The cursor stands behind the last word, for the two frames after it, and behind no other.
    expect(blocks(tl)).toEqual([["t.1/in", 0, 4, "t"], ["t.2/in", 2, 8, "t"]]);
    expect(blocks(text("ab cd", "in uncover red 4f by word"))).toEqual([["t.1/in", 0, 4, "t"], ["t.2/in", 0, 6, "t"]]);
    expect(blocks(text("ab cd", "in uncover red 4f by word stagger 2f from end"))).toEqual([["t.1/in", 2, 6, "t"], ["t.2/in", 0, 4, "t"]]);
    // Letters have none at all, and boxes of their own size.
    const letters = text("ab", "in uncover red 4f by letter stagger 4f");
    expect(blocks(letters)).toEqual([["t.1/in", 0, 4, "t"], ["t.2/in", 4, 8, "t"]]);
    expect(["t.1/in", "t.2/in"].map((id, i) => { const { w, h } = boxOf(letters, id, 4 * i); return [w, h]; })).toEqual([[60, 76], [60, 76]]);
    // All blocks of a line are of one height.
    expect(new Set(["t.1/in", "t.2/in"].map((id) => { const { y, h } = boxOf(tl, id, 3); return `${y} ${h}`; })).size).toBe(1);
  });

  it("has the corners of a card, and grows with it, a pixel and a half past it on every side", () => {
    const tl = card("size 40px 20px -> 80px 20px over 10f", "radius 6px", "in cover red 10f");
    expect(layer(tl, "r/in").shape).toEqual({ kind: "rect", w: 43, h: 23, radius: 1.5 });
    expect([0, 10].map((f) => evalTrack(layer(tl, "r/in").tracks.w, f, 0))).toEqual([43, 83]);
    expect(evalTrack(layer(tl, "r/in").tracks.radius, 5, 0)).toBe(7.5);
    const { x, y, w, h } = boxOf(tl, "r", 5);
    expect(boxOf(tl, "r/in", 5)).toEqual({ x: x - 1.5, y: y - 1.5, w: w + 3, h: h + 3 });
    // One with sharp corners keeps them, and one that is placed by a corner is covered there too.
    const sharp = card("size 40px 20px", "anchor 0% 100%", "in cover red 10f");
    expect(layer(sharp, "r/in").shape).toEqual({ kind: "rect", w: 43, h: 23, radius: 0 });
    const at = boxOf(sharp, "r", 5);
    expect(boxOf(sharp, "r/in", 5)).toEqual({ x: at.x - 1.5, y: at.y - 1.5, w: 43, h: 23 });
  });

  it("goes over a group and all that is in it", () => {
    const tl = compileOk(scene("group:  #g\n  pos 50px 50px\n  in cover red 4f\n  rect 10 10:\n    pos 20px 0px\n  rect 10 10"));
    expect(boxOf(tl, "g/in", 2)).toEqual({ x: 43.5, y: 43.5, w: 33, h: 13 });
    expect(tl.layers.at(-1)!.id).toBe("g/in");
  });

  it("is painted with a colour of the palette, which may change", () => {
    const tl = compileOk(`palette signal red\n${scene('text "ab":  #t\n  in cover signal 4f')}`);
    expect(layer(tl, "t/in").fill).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
  });
});

describe("an edge", () => {
  it("uncovers a layer from one side to the other", () => {
    const tl = card("in wipe 10f ease linear");
    expect([2, 5].map((f) => drawnOf(tl, "r", f)!.edges)).toEqual([8, 20].map((d) => [{ x: 1, y: 0, d: expect.closeTo(d, 4) }]));
    expect(drawnOf(tl, "r", 0)).toBeUndefined();
    expect(drawnOf(tl, "r", 10)?.edges ?? null).toBeNull();
  });

  it("goes in any direction, and out in the same one", () => {
    const tl = card("in wipe 90deg 4f ease linear", "out wipe 90deg 4f ease linear");
    expect(drawnOf(tl, "r", 2)!.edges).toEqual([{ x: expect.closeTo(0, 9), y: 1, d: expect.closeTo(10, 9) }]);
    expect(drawnOf(tl, "r", 8)!.edges).toEqual([{ x: expect.closeTo(0, 9), y: -1, d: expect.closeTo(-10, 9) }]);
    expect(drawnOf(tl, "r", 5)!.edges).toBeNull();
  });

  it("runs over the whole of a text that is drawn in pieces, and makes no picture of it", () => {
    const tl = text("ab *cd*", "em:", "  color red", "in wipe 10f ease linear");
    const at = (f: number): (number | undefined)[] => ["t:1", "t:2"].map((id) => drawnOf(tl, id, f)?.edges?.[0]?.d);
    // 300 px wide, with ink from 5 to 295: half of that is at 150, on the space, and the second word begins at 180.
    expect(at(5)).toEqual([150, -30]);
    expect(at(2)).toEqual([expect.closeTo(5 + 58, 4), expect.closeTo(5 + 58 - 180, 4)]);
    expect(frameRecipe(tl, 5).picture.layers.map((l) => l.kind)).toEqual(["text", "text"]);
  });

  it("goes over a panel and over a group as over one picture", () => {
    const tl = compileOk(scene("group:  #g\n  pos 50px 50px\n  in wipe 10f ease linear\n  rect 10 10:\n    pos 20px 0px\n  rect 10 10"));
    const draw = drawnOf(tl, "g", 5)!;
    expect(draw.kind).toBe("picture");
    // In the pixels of a picture as large as the frame, whose middle is the group's own point: from 45 to 75.
    expect(draw.edges).toEqual([{ x: 1, y: expect.closeTo(0, 9), d: expect.closeTo(60, 6) }]);
    expect(drawnOf(compileOk(scene("panel 40 20:  #p\n  in wipe 10f ease linear\n  rect 5 5")), "p", 5)!.edges).toEqual([{ x: 1, y: 0, d: 20 }]);
  });
});

describe("an outline that draws itself", () => {
  it("is that of the element, under a fill that comes", () => {
    const tl = card("fill red", "in draw 10f");
    expect(layer(tl, "r/in")).toMatchObject({ kind: "shape", fill: null, stroke: { color: [1, 0, 0, 1], width: 2 }, shape: layer(tl, "r").shape });
    expect([0, 5].map((f) => evalTrack(layer(tl, "r/in").tracks.trimEnd, f, 1))).toEqual([0, expect.any(Number)]);
    expect([0, 5, 10].map((f) => opacityOf(tl, "r", Math.min(9, f)))).toEqual([0, 0, expect.any(Number)]);
  });

  it("is the element itself when that is a line and no more", () => {
    const tl = card("fill none", "stroke red 4px", "in draw 5f ease linear");
    expect(tl.layers.map((l) => l.id)).toEqual(["r"]);
    expect(drawnOf(tl, "r", 1)!.trim).toEqual([0, expect.closeTo(0.2, 6)]);
  });

  it("has every letter draw itself at the same time", () => {
    const tl = text("ab", "in draw 5f by letter");
    expect(tl.layers.filter((l) => l.id.endsWith("/in")).map((l) => [l.id, l.kind, l.stroke!.width, l.start])).toEqual([["t.1/in", "text", 2, 0], ["t.2/in", "text", 2, 0]]);
  });

  it("is that of every piece of a text", () => {
    const tl = text("ab *cd*", "em:", "  color red", "in draw 5f");
    expect(tl.layers.filter((l) => l.id.endsWith("/in")).map((l) => [l.id, l.shape, l.stroke!.color])).toEqual([["t:1/in", layer(tl, "t:1").shape, [1, 1, 1, 1]], ["t:2/in", layer(tl, "t:2").shape, [1, 0, 0, 1]]]);
  });
});

describe("a trim of the letters", () => {
  const trims = (tl: Timeline, f: number): unknown[] => frameRecipe(tl, f).picture.layers.filter((l) => l.kind === "text").map((l) => l.trim);

  it("is on every letter, and what is drawn is the outline alone", () => {
    const tl = text("ab", "stroke red 2px", "trim 0% 0% -> 0% 100% ease linear over 10f");
    expect(trims(tl, 5)).toEqual([[0, expect.closeTo(0.5, 6)]]);
    expect(trims(text("ab", "stroke red 2px", "each letter stagger 5f:\n    trim 0% 0% -> 0% 100% ease linear over 5f"), 6)).toEqual([[0, 1], [0, expect.closeTo(0.2, 6)]]);
    expect(trims(text("a *b*", "stroke red 2px", "em:\n    trim 0% 0% -> 0% 100% ease linear over 10f"), 5)).toEqual([null, [0, expect.closeTo(0.5, 6)]]);
  });

  it("asks for an outline, which nothing would be seen without", () => {
    const found = (...lines: string[]): string => compile(inputOf(source("a *b*", ...lines))).diagnostics.map(formatDiagnostic).join("\n");
    for (const line of ["trim 0% 50%", "each letter:\n    trim 0% 50%", "em:\n    trim 0% 50%"]) {
      expect(found(line), line).toMatch(/^E212 t\.vs:[56]:[57] "trim" is about the outline of the letters, and these have none.*"stroke red 2px".*"in draw 12f"/);
    }
    expect(found("em:\n    trim 0% 50%\n    stroke red 2px")).toBe("");
    expect(found("trim 0% 50%", "stroke red 0px -> red 2px")).toBe("");
  });
});

describe("a move of the marked words", () => {
  it("is theirs alone, and the others stand still", () => {
    const tl = text("ab *cd* ef *gh*", "em:", "  in cover red 4f at 2f");
    expect(tl.layers.filter((l) => l.id.endsWith("/in")).map((l) => [l.of, l.start, l.end])).toEqual([["t", 2, 6], ["t", 2, 6]]);
    expect(units(tl).map((l) => [l.words, l.tracks.dOpacity !== undefined])).toEqual([["ab", false], ["cd", true], ["ef", false], ["gh", true]]);
  });

  it("takes the place of the text's, at their turn", () => {
    const tl = text("ab *cd* ef", "in fade 2f by word stagger 2f", "em:", "  in cover red 4f");
    expect(units(tl).map((l) => [l.words, l.tracks.dOpacity!.keys.at(-1)!.f])).toEqual([["ab", 2], ["cd", 4], ["ef", 6]]);
    expect(tl.layers.filter((l) => l.id.endsWith("/in")).map((l) => [l.id, l.start, l.end])).toEqual([["t.2/in", 2, 6]]);
  });
});

describe("a text that is typed", () => {
  it("has a letter at a time, and takes a beat for a space", () => {
    const tl = text("ab c", "type 2f");
    expect(units(tl).map((l) => l.start)).toEqual([0, 2, 6]);
    // Where the next letter would begin. The bar stands 4 px further.
    expect([0, 2, 4, 6].map((f) => positionOf(tl, "t/cursor", f)[0])).toEqual([10, 70, 130, 170].map((x, i) => [-10, 50, 110, 170][i]).map((_, i) => positionOf(tl, "t", 0)[0] + [-60, 0, 60, 120][i]!));
    expect(units(text("abcd", "type over 8f")).map((l) => l.start)).toEqual([0, 2, 4, 6]);
  });

  it("has a cursor in its own colour, that stands from the start of the text", () => {
    const tl = text("ab", "color red", "type 1f at 4f");
    expect(layer(tl, "t/cursor")).toMatchObject({ start: 0, end: 10, of: "t", parent: "t", kind: "shape", fill: { kind: "solid", color: [1, 0, 0, 1] }, shape: { w: 7 } });
    expect(units(tl).map((l) => l.start)).toEqual([4, 5]);
    expect(layer(text("ab", "type 1f cursor block"), "t/cursor").shape).toMatchObject({ w: 50, h: 70 });
    expect(text("ab", "type 1f cursor none").layers.map((l) => l.id)).toEqual(["t", "t.1", "t.2"]);
  });

  it("is as large as its last words from the start", () => {
    const boxes = [text("ab c", "type 2f"), text("ab c")].map((tl) => boxOf(tl, "t", 0));
    expect(boxes[0]!.x + boxes[0]!.w / 2).toBe(boxes[1]!.x + boxes[1]!.w / 2);
    const hugging = scene('panel 200 200:\n  text "abcd ef":  #t\n    size 20px\n    wrap 60px\n    type 1f');
    const first = units(compileOk(hugging)).map((l) => l.slot);
    expect(first).toEqual(units(compileOk(hugging.replace("type 1f", "each letter:\n        rotate 0deg"))).map((l) => l.slot));
  });

  it("takes a move for every letter as well", () => {
    const tl = text("abc", "type 2f", "in pop 2f by letter");
    expect(units(tl).map((l) => l.tracks.dScale!.keys.map((k) => k.f))).toEqual([[0, 2], [2, 4], [4, 6]]);
  });

  it("is typed faster when there is no time for it, which is said", () => {
    const src = source("abcdefghij", "type 2f");
    expect(codesOf(src)).toEqual(["W409 5:5"]);
    expect(units(compileOk(src)).map((l) => l.start)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

describe("a text that is decoded", () => {
  it("looks for a letter among its own kind and lands on it", () => {
    const film = units(text("Ab3 x", "decode 6f stagger 1f")).map((l) => l.film!);
    film.forEach((entries, i) => {
      const kind = [/^[A-Z]$/, /^[a-z]$/, /^[0-9]$/, /^[a-z]$/][i]!;
      entries.forEach((e) => expect(e.words).toMatch(kind));
      expect(entries.at(-1)).toMatchObject({ f: 6 + i, words: "Ab3x"[i] });
      expect(entries.slice(0, -1).map((e) => e.words)).not.toContain("Ab3x"[i]);
    });
  });

  it("keeps every letter in the middle of its place, whatever stands there", () => {
    const tl = text("Ab", "decode 6f");
    for (const f of [0, 1, 3, 6]) for (const l of units(tl)) {
      const draw = drawnOf(tl, l.id, f)!;
      expect(draw.model[12]! + draw.width / 2).toBeCloseTo(positionOf(tl, "t", 0)[0] + (l.slot as { x: number }).x, 3);
    }
  });

  it("begins when it is told to, and nothing is seen until then", () => {
    const tl = text("ab", "decode 3f stagger 1f at 4f");
    expect([3, 4].map((f) => opacityOf(tl, "t.1", f))).toEqual([0, 1]);
    expect(units(tl).map((l) => l.film!.at(-1)!.f)).toEqual([7, 8]);
  });

  it("takes a time that is its own when none is said", () => expect(units(compileOk(scene('text "ab" for 1s:  #t\n  decode'))).map((l) => l.film!.at(-1)!.f)).toEqual([4, expect.closeTo(4 + 1 / 3, 3)]));
});

describe("a number that counts", () => {
  it.each([
    ['"{}%"', "count 0 -> 100 over 8f ease linear", ["0%", "50%", "100%"]], ['"{}"', "count 1 -> 2.50 over 8f ease linear", ["1.00", "1.75", "2.50"]],
    ['"{,} users"', "count 0 -> 12500 over 8f ease linear", ["0 users", "6,250 users", "12,500 users"]], ['"{:} left"', "count 600 -> 0 over 8f ease linear", ["10:00 left", "5:00 left", "0:00 left"]], ['"{}"', "count 5 -> -5 over 8f ease linear", ["5", "0", "-5"]],
  ])("counts %s with %s", (words, line, want) => expect([0, 4, 8].map((f) => shownAt(`text ${words}:  #t\n  ${line}`, f))).toEqual(want));

  it("takes 48 frames at 60 a second when nothing is said, and stands still with one number", () => {
    expect(layer(compileOk(scene('text "{}":  #t\n  count 0 -> 9')), "t").film!.at(-1)!.f).toBeLessThanOrEqual(8);
    expect(shownAt('text "{}":  #t\n  count 0 -> 9', 8)).toBe("9");
    expect(shownAt('text "{} of {}":  #t\n  count 7', 3)).toBe("7 of 7");
  });

  it("has the minus of the font, where there is one", () => {
    const { fonts } = inputOf("");
    const all = { ...fonts, face: (...of: Parameters<typeof fonts.face>) => ({ ...fonts.face(...of)!, has: () => true }) };
    expect(layer(compileOk(scene('text "{}":  #t\n  count 0 -> -5'), { fonts: all }), "t").words).toBe("\u22125");
  });

  it("keeps the size and the place of its last words", () => {
    const tl = compileOk(scene('text "{}":  #t\n  size 100px\n  fit 60px\n  count 1 -> 100 over 8f'));
    const film = layer(tl, "t").film!;
    // Three figures are 180 wide at 100 px, and 60 at a third of that. One is not made larger for being alone.
    expect(new Set(film.map((e) => (e.shape as { size: number }).size))).toEqual(new Set([33.333]));
    for (const align of ["left", "center", "right"]) {
      const at = compileOk(scene(`text "{}":  #t\n  size 20px\n  align ${align}\n  pos 50px 50px\n  count 1 -> 100 over 8f`));
      const edge = (f: number): number => { const draw = drawnOf(at, "t", f)!; return draw.model[12]! + draw.width * { left: 0, center: 0.5, right: 1 }[align]!; };
      expect(edge(0)).toBeCloseTo(edge(9), 3);
    }
  });

  it("counts in a piece of a text, and by the word", () => {
    const tl = text("*{}* of 12", "em:", "  color red", "count 0 -> 12 over 8f ease linear");
    expect(units(tl).map((l) => [l.words, l.film?.length ?? 0])).toEqual([["12", 9], ["of 12", 0]].map(([w, n]) => [w, n === 0 ? expect.any(Number) : expect.any(Number)]));
    expect([0, 4, 8].map((f) => entryAt(units(tl)[0]!.film!, f)!.words)).toEqual(["0", "6", "12"]);
    expect(codesOf(source("{}", "each letter:", "  rotate 1deg", "count 0 -> 9"))).toEqual(["E212 7:5"]);
  });
});

describe("what comes and goes in a layout, in a drawing, or beside something", () => {
  const LOGO = '<svg viewBox="0 0 100 50"><rect width="20" height="10" fill="red"/><path fill="none" stroke="#00f" stroke-width="2" d="M 60 40 h 20"/></svg>';
  const logo = (...lines: string[]): Timeline =>
    compileOk(`${HEAD}\nsvg logo = "logo.svg"\nscene a for 1s:\n  svg logo 100px:  #l\n${lines.map((l) => `    ${l}\n`).join("")}`, { drawings: { "logo.svg": LOGO } });
  const ends = (tl: Timeline, id: string): number[] => layer(tl, id).tracks.trimEnd!.keys.map(({ f }) => f);

  it("has every part of a drawing draw itself, a filled one under an outline of its own", () => {
    const tl = logo("in draw 5f");
    expect(tl.layers.map((l) => l.id)).toEqual(["l", "l.1", "l.2", "l.1/in"]);
    expect([ends(tl, "l.1/in"), ends(tl, "l.2")]).toEqual([[0, 4], [0, 5]]);
    expect([0, 9].map((f) => ["l.1", "l.2"].map((id) => opacityOf(tl, id, f)))).toEqual([[0, 1], [1, 1]]);
  });

  it("uncovers a drawing part by part, along one edge that goes over all of it", () => {
    const tl = logo("in wipe 5f ease linear");
    expect(tl.layers.map((l) => [l.id, l.wipe?.box])).toEqual([["l", undefined], ["l.1", { x: -11, y: -6, w: 102, h: 52 }], ["l.2", { x: -70, y: -40, w: 100, h: 50 }]]);
    // The line of the second reaches a pixel further on all sides, so the edge has as far to go for the first: it is one edge, 50 px from the one part to the other.
    const edge = (id: string, f: number): number => drawnOf(tl, id, f)!.edges![0]!.d;
    for (const f of [1, 2, 3, 4]) {
      expect(edge("l.1", f), `at ${f}`).toBeCloseTo(-1 + (102 * f) / 5, 4);
      expect(edge("l.1", f) - edge("l.2", f), `at ${f}`).toBeCloseTo(60, 4);
    }
    // The first part is 20 px wide and begins at the edge of the drawing, the second goes on from 60 px to 80.
    expect([0, 1, 2, 3, 4, 5].map((f) => ["l.1", "l.2"].map((id) => Math.round(seenWidth(tl, id, f))))).toEqual([[0, 0], [19, 0], [20, 0], [20, 0], [20, 20], [20, 20]]);
  });

  it("draws the parts of a drawing once: by the move, or by what is said of each", () => {
    const text = `${HEAD}\nsvg logo = "logo.svg"\nscene a for 1s:\n  svg logo:\n    in draw 5f\n    each path:\n      trim 0% 0% -> 0% 100% over 5f\n`;
    expect(compile(inputOf(text, { drawings: { "logo.svg": LOGO } })).diagnostics.map(formatDiagnostic)).toEqual([expect.stringMatching(/^E305 t\.vs:5:5 "in draw" says .*"trim" on line 7: keep one of them$/)]);
  });

  it("covers what is pinned where it is pinned", () => {
    const tl = card("pin bottom right 10px 5px", "in cover red 6f");
    expect(boxOf(tl, "r", 0)).toEqual({ x: 50, y: 75, w: 40, h: 20 });
    expect(boxOf(tl, "r/in", 0)).toEqual({ x: 48.5, y: 73.5, w: 43, h: 23 });
  });

  it("leaves a layout as it is, whatever comes and goes in it", () => {
    const row = (...lines: string[]): Timeline => compileOk(scene(`panel hug 5px:  #p\n  row gap 10px:\n    text "ab":  #t\n      size 20px\n${lines.map((l) => `      ${l}\n`).join("")}    rect 20 20:  #r\n      in pop 4f at 2f`));
    const [still, moving] = [row(), row("each letter stagger 2f:", "  in rise 4f")];
    expect(boxOf(still, "p", 0)).toMatchObject({ w: 64, h: 34 });
    for (const id of ["p", "t"]) expect(positionOf(moving, id, 1), id).toEqual(positionOf(still, id, 1));
    expect(boxOf(moving, "p", 0)).toEqual(boxOf(still, "p", 0));
    expect(boxOf(moving, "t.2", 8)).toEqual({ x: 35, y: 38, w: 12, h: 24 });
    expect([boxOf(moving, "r", 0).w, boxOf(moving, "r", 6)]).toEqual([0, { x: 57, y: 40, w: 20, h: 20 }]);
  });

  it.each(["type 1f", "decode 5f stagger 1f", "in scatter 5f", "out drop 3f"])("keeps the room of all letters of a text with \"%s\" from the first frame on", (line) => {
    const row = (more: string): Timeline => compileOk(scene(`row gap 10px:\n  text "abc":  #t\n    size 20px\n${more}  rect 20 20  #r\nrect around t 4px:  #b\n  fill red`));
    const [still, moving] = [row(""), row(`    ${line}\n`)];
    for (const f of [0, 2, 9]) expect(boxOf(moving, "r", f), `at ${f}`).toEqual(boxOf(still, "r", f));
    expect(boxOf(moving, "b", 6)).toEqual(boxOf(still, "b", 6));
  });

  it("goes with its neighbour what is around it or under it, there and back", () => {
    const tl = compileOk(scene('ellipse 20 20:  #e\n  in rise 4f\n  out left 4f\nrect around e 5px:  #b\n  fill none\n  stroke red 2px\ntext "ab cd":  #t\n  size 20px\n  in pop 4f\n  out fade 4f\nline under t.2 4px:  #u\n  stroke red 2px\n  in draw 3f'));
    for (const f of [0, 1, 3, 5, 7, 8, 9]) {
      expect(positionOf(tl, "b", f), `around, at ${f}`).toEqual(positionOf(tl, "e", f));
      expect(opacityOf(tl, "b", f), `around, at ${f}`).toBe(opacityOf(tl, "e", f));
      expect(opacityOf(tl, "u", f), `under, at ${f}`).toBe(opacityOf(tl, "t", f));
    }
    // The word is as wide as its ink, once it has popped up.
    expect(boxOf(tl, "u", 1).w).toBeLessThan(20);
    expect(boxOf(tl, "u", 5)).toMatchObject({ w: 22 });
    // It comes in a way of its own as well.
    expect(ends(tl, "u")).toEqual([0, 3]);
  });

  it("goes round a word of a text whose words come one by one", () => {
    const around = (...lines: string[]): Timeline => compileOk(scene(`text "ab cd":  #t\n  size 20px\n${lines.map((l) => `  ${l}\n`).join("")}rect around t.2 3px:  #b\n  in pop 3f at 6f`));
    expect(boxOf(around("in rise 3f by word stagger 3f"), "b", 9)).toEqual(boxOf(around(), "b", 9));
    expect(boxOf(around(), "b", 9)).toMatchObject({ w: 28, h: 20 });
  });

  it("has lines of its own kind on the letters, wherever they are", () => {
    const look = ["stroke red 2px", "taper 0% 50%", "join miter", "wobble 2px every 2f"];
    const line = { width: 2, taper: [0, 0.5], join: "miter", cap: "round" };
    for (const [tl, ids] of [[text("ab cd", ...look, "in rise 3f by word"), ["t.1", "t.2"]], [text("ab *cd*", ...look, "em:", "  stroke white 3px"), ["t:1", "t:2"]]] as const) {
      expect([layer(tl, "t").stroke, layer(tl, "t").wobble]).toEqual([null, null]);
      for (const id of ids) expect(layer(tl, id), id).toMatchObject({ stroke: id === "t:2" ? { ...line, width: 3, color: [1, 1, 1, 1] } : line, wobble: { amount: 2, every: 2 } });
    }
  });
});

describe("what is wrong", () => {
  it.each([
    ['text "a":\n  count 0 -> 9', "E216 4:5"], ["rect 4 4:\n  type 2f", "E212 4:5"], ["rect 4 4:\n  in rize", "E201 4:8"], ["rect 4 4:\n  in cover", "E110 4:13"],
    ["rect 4 4:\n  decode", "E212 4:5"], ["rect 4 4:\n  count 3", "E212 4:5"], ["rect 4 4:\n  in", "E110 4:7"], ["rect 4 4:\n  in 5f", "E110 4:8"],
    ["rect 4 4:\n  in rise 2f\n  in fade 2f", "E305 5:5"], ["rect 4 4:\n  out rise 2f\n  out fade 2f", "E305 5:5"],
    ["rect 4 4:\n  in rise by letter", "E212 4:13"], ["rect 4 4:\n  in rise 5f stagger 2f", "E110 4:16"], ['text "a":\n  in rise 5f stagger 2f', "E110 4:16"],
    ['text "a":\n  in rise 2f by letter\n  out rise 2f by word', "E110 5:17"], ['text "a":\n  each word:\n    rotate 1deg\n  in rise 2f by letter', "E110 6:16"],
    ['text "a":\n  in rise 2f by syllable', "E110 4:19"], ["rect 4 4:\n  in rise over 5f", "E110 4:13"], ["rect 4 4:\n  in rise 5px", "E204 4:13"], ["rect 4 4:\n  in rise 0f", "E303 4:13"],
    ["rect 4 4:\n  in rise red 5f", "E110 4:13"], ["rect 4 4:\n  in cover 5f", "E110 4:14"], ["rect 4 4:\n  in cover 5f red", "E204 4:14"], ["rect 4 4:\n  in wipe 5f 90deg", "E204 4:13"],
    ["rect 4 4:\n  in rise 5f at 12f", "E302 4:19"], ["rect 4 4:\n  in rise 5f ease wrong", "E203 4:21"], ["group:\n  in draw\n  rect 4 4", "E212 4:8"], ["panel 4 4:\n  out draw", "E212 4:9"],
    ["rect 4 4:\n  trim 0% 50%\n  fill none\n  stroke red 2px\n  in draw", "E305 7:5"],
    ['text "a":\n  type 2f\n  decode', "E305 5:5"], ['text "a":\n  type 2f\n  type 3f', "E305 5:5"], ['text "a":\n  type 2f over 9f', "E110 4:13"], ['text "a":\n  type 2f cursor thin', "E209 4:20"],
    ['text "a":\n  each word:\n    rotate 1deg\n  type 2f', "E110 6:5"], ['text "a b":\n  each letter:\n    in rise 2f by letter', "E110 5:18"], ['text "a b":\n  each letter:\n    in rise 2f stagger 1f', "E110 5:18"],
    ["in rise 5f", "E110 3:3"], ['text "a *b*":\n  in fade 2f by word\n  em:\n    in rise 2f by word', "E110 6:18"],
  ])("with %s", (body, code) => expect(codesOf(scene(body))).toEqual([code]));

  it("is told with what to write", () => {
    const say = (body: string): string[] => compile(inputOf(scene(body))).diagnostics.map(formatDiagnostic);
    expect(say("rect 4 4:\n  in rize")[0]).toContain("rise");
    expect(say("rect 4 4:\n  in cover")[0]).toContain("in cover white 10f");
    expect(say("rect 4 4:\n  in rise 2f\n  in fade 2f")[0]).toContain("line 4");
    expect(say('text "a":\n  in rise 2f by letter\n  out rise 2f by word')[0]).toMatch(/line 4/);
  });
});

describe("a move as it is written", () => {
  const written = (line: string): string => format(source("a", line), "t.vs").split("\n").at(-2)!.trim();

  it.each([
    ["in rise 8f by letter stagger 2f", "in rise 8f by letter stagger 2f"],
    ["in rise 8f at 4f ease pop stagger 2f from end by letter  #x", "in rise 8f by letter stagger 2f from end ease pop at 4f  #x"],
    ["out cover #FF0000 16f by word", "out cover #FF0000 16f by word"], ["in cover #abc", "in cover #abc"], ["in rise #abc", "in rise  #abc"], ["in wipe 45 8f", "in wipe 45deg 8f"],
    ["in scatter", "in scatter"], ["in rise .5s ease spring( .4 )", "in rise 0.5s ease spring(0.4)"], ["type 2f at 4f cursor block", "type 2f cursor block at 4f"], ["type over 1s", "type over 1s"], ["type", "type"],
    ["decode 12f at 4f stagger 1f", "decode 12f stagger 1f at 4f"], ["decode", "decode"], ["count 1 -> 2.50", "count 1 -> 2.50"], ["count 0.0 -> 100 over 8f", "count 0.0 -> 100 over 8f"], ["in cover (red) 5f", "in cover red 5f"],
  ])("%s", (line, want) => {
    expect(written(line)).toBe(want);
    expect(written(want)).toBe(want);
  });

  it.each([["typ 2f", "type"], ["decod 5f", "decode"], ["inn rise 5f", "in"], ["ot fade", "out"]])("%s is corrected", (line, want) =>
    expect(compile(inputOf(source("a", line))).diagnostics).toMatchObject([{ code: "E202", suggestion: want }]));

  it("takes what the table says", () => expect(new Map(MOVE_NAMES.map((name) => [name, TAKES.get(name) ?? null]))).toEqual(new Map(MOVE_NAMES.map((name) => [name, MOVES[name].takes]))));
});

it.each(["", " ", "a", "\\n", "a\\n\\nb"])('takes "%s" for every one of them', (words) => {
  for (const line of [...MOVE_NAMES.flatMap((n) => [`in ${n}${MOVES[n].takes === "color" ? " red" : ""} by letter`, `out ${n}${MOVES[n].takes === "color" ? " red" : ""}`, `in ${n}${MOVES[n].takes === "color" ? " red" : ""} by line stagger 1f`]), "type 2f", "type over 5f", "decode"]) {
    const tl = text(words, line);
    for (const f of [0, 2, 9]) expect(() => frameRecipe(tl, f)).not.toThrow();
    expect(JSON.stringify(tl)).not.toMatch(/NaN|null,"y"/);
  }
});
