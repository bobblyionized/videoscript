import { describe, expect, it } from "vitest";
import type { Layer, Track } from "../timeline/ir.js";
import { compileOk, layer, layerOf, scene, textOf, timelineOf, treeOf } from "../testing.js";
import type { Box } from "../timeline/path.js";
import { layoutText } from "./text.js";
import { boxFonts } from "../fonts/boxes.js";

const at = (v: number): Track => ({ keys: [{ f: 0, v }] });
/** The boxes of some elements of a script, or of layers made by hand. */
const measured = (from: string | Layer[], ...ids: string[]): (Box | null)[] => {
  const tl = typeof from === "string" ? compileOk(scene(from)) : timelineOf(from);
  const tree = treeOf(tl);
  return ids.map((id) => tree.measure(layer(tl, id)));
};

describe("the size of an element", () => {
  it("is what it takes up when it has settled", () => {
    expect(measured(`group:  #g
  rect 10 10:  #a
    pos -40px 0px -> 20px 0px over 2f
  rect 20 4:  #b
    pos 0px 10px
    scale 200%
rect 10 20:  #c
  size 10px 20px -> 30px 40px over 2f -> 0px 0px over 2f
group:  #none
  pos 5px 5px`, "b", "g", "c", "none")).toEqual([{ x: -10, y: -2, w: 20, h: 4 }, { x: -20, y: -5, w: 45, h: 19 }, { x: -15, y: -20, w: 30, h: 40 }, null]);
  });

  it("counts from the point that the element is placed by, without its own place, scale and turn", () => {
    expect(measured("rect 40 20:  #r\n  anchor 0% 100%\n  pos 30px 40px\n  scale 300%\n  rotate 45deg", "r")).toEqual([{ x: 0, y: -20, w: 40, h: 20 }]);
  });

  it("is that of any shape's box, with no more for a stroke", () => {
    expect(measured("line 10 10 30 50:  #l\n  stroke white 8px\npoly 6 10  #p\nellipse 20 8  #e", "l", "p", "e"))
      .toEqual([{ x: -10, y: -20, w: 20, h: 40 }, { x: -10, y: -10, w: 20, h: 20 }, { x: -10, y: -4, w: 20, h: 8 }]);
  });

  it("is that of the file for a picture without a size", () => {
    const source = { id: "x", kind: "image", path: "x.png", duration: 0, width: 640, height: 360 } as const;
    const picture = (tracks: Layer["tracks"]): Layer => layerOf("p", { kind: "image", shape: null, source: "x", tracks });
    const of = (l: Layer): Box | null => treeOf(timelineOf([l], { sources: { x: source } })).measure(l);
    expect([of(picture({})), of(picture({ w: at(64) }))]).toEqual([{ x: -320, y: -180, w: 640, h: 360 }, { x: -32, y: -180, w: 64, h: 360 }]);
  });

  it("is nothing for a background, and for one of no size a box of no size", () => {
    expect(measured("bg red  #b\nrect 0 0  #r", "b", "r")).toEqual([null, { x: 0, y: 0, w: 0, h: 0 }]);
  });

  it("is that of its lines for a text, however many layers it is drawn in", () => {
    const text = (words: string, more = ""): string => `text "${words}":  #t\n  size 10px\n  anchor 0% 50%\n${more}`;
    const layout = layoutText({ runs: [{ text: "ab cd", style: null }], style: { family: "Inter", weight: 700, size: 10, tracking: 0, tabular: false }, align: "center", leading: 1.2, wrap: null, fit: null }, boxFonts());
    const [whole] = measured(text("ab cd"), "t");
    expect(whole).toEqual({ x: 0, y: -6, w: 30, h: 12 });
    // In pieces it is a group, and the layout of the text says what its layers do not.
    const tl = compileOk(scene(text("ab *cd*", "  em:\n    color red")));
    const tree = treeOf(tl);
    expect(tl.layers.map((l) => l.kind)).toEqual(["group", "text", "text"]);
    tree.texts.set("t", layout);
    expect(tree.measure(layer(tl, "t"))).toEqual(whole);
    expect(tree.childrenOf(layer(tl, "t")).map((l) => l.id)).toEqual(["t:1", "t:2"]);
  });

  it("takes a share of a panel from the panel at its largest", () => {
    expect(measured(`panel 10 10:  #p
  size 40px 20px -> 80px 40px over 5f
  group:  #g
    rect 1 1:  #r
      size 50% 100%
      pos 25% 0%`, "p", "r", "g")).toEqual([{ x: -40, y: -20, w: 80, h: 40 }, { x: -20, y: -20, w: 40, h: 40 }, { x: 0, y: -20, w: 40, h: 40 }]);
  });
});

describe("the middle of a group in depth", () => {
  const deep = (src: string, ...ids: readonly string[]): number[] => {
    const tl = compileOk(scene(src));
    const tree = treeOf(tl);
    return ids.map((id) => tree.depth(layer(tl, id)));
  };

  it("is half way between the nearest and the farthest that is in it", () => {
    expect(deep(`group:  #g
  pos 0px 0px 500px
  rect 10 10:  #a
    pos 0px 0px -40px
  rect 10 10:
    pos 20px 0px 100px
  rect 10 10
group  #none`, "g", "a", "none")).toEqual([30, 0, 0]);
  });

  it("counts what is in groups in it as deep as those have it", () => {
    // The right edge of the card is 110 px to the right in a group that is turned away by 60 degrees on that side.
    const far = 100 + 110 * Math.sin(Math.PI / 3) + 30 * Math.cos(Math.PI / 3);
    expect(deep(`group:  #g
  group:  #in
    pos 0px 0px 100px
    scale 200%
    tilt 0deg 60deg
    rect 10 10:
      pos 50px 0px 30px
  rect 10 10:
    pos 0px 0px 90px`, "in", "g")).toEqual([30, expect.closeTo((90 + far) / 2, 2)]);
  });

  it("is its own plane for what lies in one: a text in pieces, and whatever is drawn as one flat picture", () => {
    expect(deep(`text "ab *cd*":  #t
  em:
    color red
panel 60 60:  #p
  fill white
  rect 10 10:
    pos 0px 0px 50px
group:  #f
  flat on
  rect 10 10:
    pos 0px 0px 50px`, "t", "p", "f")).toEqual([0, 0, 0]);
  });

  it("does not come from what goes elsewhere", () => {
    const tl = compileOk(scene("group:  #g\n  rect 10 10:\n    pos 0px 0px 40px\n  rect 10 10:  #away\n    pos 0px 0px 900px"));
    const tree = treeOf(tl);
    expect(tree.depth(layer(tl, "g"))).toBe(470);
    tree.away.add(layer(tl, "away"));
    expect(tree.depth(layer(tl, "g"))).toBe(40);
  });
});

describe("what is in a group counts", () => {
  const card = (tracks: Layer["tracks"], over: Partial<Layer> = {}): Layer => layerOf("card", { parent: "g", shape: { kind: "rect", w: 40, h: 20, radius: 0 }, tracks, ...over });
  const group = (over: Partial<Layer> = {}): Layer => layerOf("g", { kind: "group", shape: null, fill: null, ...over });
  const of = (child: Layer, over: Partial<Layer> = {}): Box | null => measured([group(over), child], "g")[0]!;

  it("turned as it is, seen from straight ahead", () => {
    expect(of(card({ rotate: at(90) }))).toEqual({ x: -10, y: -20, w: 20, h: 40 });
    expect(of(card({ tiltY: at(60), posZ: at(500) }))).toEqual({ x: -10, y: -10, w: 20, h: 20 });
  });

  it("where it stands longest, and where it ends when it never stands", () => {
    const to = (...keys: [f: number, v: number][]): Track => ({ keys: keys.map(([f, v]) => ({ f, v })) });
    expect(of(card({ posX: to([10, 0], [20, 100], [70, 100], [80, 500]) }))).toMatchObject({ x: 80 });
    expect(of(card({ posX: to([0, 0], [89, 300], [90, 300]) }))).toMatchObject({ x: 280 });
    // It waits where the track begins, and where one has a hold; and what it wiggles by does not count.
    expect(of(card({ posX: { keys: [{ f: 40, v: 7 }, { f: 45, v: 300 }], moves: [{ kind: "sway", amount: 50, period: 7, from: 0, seed: 1 }] } }))).toMatchObject({ x: 280 });
    expect(of(card({ posX: { keys: [{ f: 50, v: 7 }, { f: 55, v: 300 }] } }))).toMatchObject({ x: -13 });
    expect(of(card({ posX: { keys: [{ f: 0, v: 7 }, { f: 50, v: 20, ease: { kind: "hold" } }, { f: 90, v: 300 }] } }))).toMatchObject({ x: -13 });
  });

  it("in its slot, and with the offsets that others have added", () => {
    expect(of(card({ dx: at(5), dScale: at(0.5) }, { slot: { x: 100, y: 10, z: 0, rotate: 90 } }))).toEqual({ x: 95, y: 5, w: 10, h: 20 });
  });

  it("on a ring where it is, or all the way round when that turns", () => {
    const on = (face: "up" | "out", ring: number, turn?: Track): Box | null =>
      of(card({}, { slot: { ring, face } }), { tracks: { radius: at(100), ...(turn && { turn }) } });
    expect(on("up", 0)).toEqual({ x: 80, y: -10, w: 40, h: 20 });
    expect(on("out", 0)).toEqual({ x: 90, y: -20, w: 20, h: 40 });
    expect(on("up", 0, at(90))).toEqual({ x: -20, y: 90, w: 40, h: 20 });
    const turning: Track = { keys: [{ f: 0, v: 0 }, { f: 90, v: 360 }] };
    expect(on("up", 0, turning)).toEqual({ x: -120, y: -110, w: 240, h: 220 });
    // A corner of a card that points outwards is farther out than its middle's edge.
    const far = Math.hypot(20, 110);
    expect(on("out", 0, turning)).toEqual({ x: expect.closeTo(-far, 3), y: expect.closeTo(-far, 3), w: expect.closeTo(2 * far, 3), h: expect.closeTo(2 * far, 3) });
  });

  it("with everything that is in it, however deep", () => {
    expect(measured([
      group(), layerOf("in", { kind: "group", shape: null, fill: null, parent: "g", tracks: { posX: at(100), scaleX: at(2), scaleY: at(2) } }),
      card({ posX: at(10) }, { parent: "in" }), textOf("t", "ab", { parent: "g" }, 10),
    ], "g")).toEqual([{ x: -6, y: -20, w: 166, h: 40 }]);
  });
});
