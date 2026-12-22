import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { boardPanels, hasMotion, type Panel } from "./board.js";
import { compile, type SourceMeta } from "./compile/compile.js";
import { formatDiagnostic } from "./diagnostics.js";
import { EASINGS } from "./timeline/easing.js";
import { BUNDLED_FONTS } from "./timeline/fonts.js";
import type { Layer, SceneInfo, TextSpec, Timeline, Tracks } from "./timeline/ir.js";

const LINEAR = EASINGS.linear!;
const HOLD = { kind: "hold" } as const;
const key = (v: number): Tracks[string] => ({ keys: [{ f: 0, v }] });
/** A linear move from `a` at frame `f0` to `b` at frame `f1`. */
const ramp = (a: number, b: number, f0: number, f1: number): Tracks[string] => ({ keys: [{ f: f0, v: a }, { f: f1, v: b, ease: LINEAR }] });
/** There at `f0`, at `b` on frame `mid`, and back by `f1`. */
const thereAndBack = (a: number, b: number, f0: number, mid: number, f1: number): Tracks[string] =>
  ({ keys: [{ f: f0, v: a }, { f: mid, v: b, ease: LINEAR }, { f: f1, v: a, ease: LINEAR }] });

/** A 200 x 100 rect that lasts the scene `s` of `solo`. `over` changes anything about it. */
function rect(id: string, over: Partial<Layer> = {}): Layer {
  return {
    id, kind: "shape", parent: null, scene: "s", start: 0, end: 60,
    shape: { kind: "rect", w: 200, h: 100, radius: 0 }, text: null, source: null,
    fill: { kind: "solid", color: [1, 0, 0, 1] }, stroke: null, shadow: null,
    tracks: {}, anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true,
    ...over,
  };
}
const words = (text: string): TextSpec => ({ text, font: "Inter", size: 80, weight: 700, color: [1, 1, 1, 1], align: "center", tracking: 0, stroke: null });
const text = (id: string, says: string, over: Partial<Layer> = {}): Layer => rect(id, { kind: "text", shape: null, fill: null, text: words(says), ...over });
const group = (id: string, over: Partial<Layer> = {}): Layer => rect(id, { kind: "group", shape: null, fill: null, ...over });
const backdrop = (id: string, over: Partial<Layer> = {}): Layer => rect(id, { kind: "backdrop", shape: null, ...over });
const scene = (name: string, start: number, end: number, over: Partial<SceneInfo> = {}): SceneInfo =>
  ({ name, start, end, intent: null, notes: [], origin: [0, 0, 0], ...over });

function timeline(layers: Layer[], over: Partial<Timeline> = {}): Timeline {
  return {
    version: 2, name: "t", width: 1080, height: 1920, fps: 30, duration: 180, tempo: null, palette: {},
    sources: {}, layers, camera: { lens: 50, tracks: {} }, finish: {}, audio: [], marks: {},
    scenes: [], statements: {},
    ...over,
  };
}
/** A piece that is one scene, `s`: frames 0 to 59. */
const solo = (layers: Layer[], over: Partial<Timeline> = {}): Timeline => timeline(layers, { duration: 60, scenes: [scene("s", 0, 60)], ...over });
const camera = (tracks: Tracks): Partial<Timeline> => ({ camera: { lens: 50, tracks } });

const A = { scene: "a", start: 0, end: 60 };
const B = { scene: "b", start: 60, end: 120 };
const C = { scene: "c", start: 120, end: 180 };
/**
 * The timeline of the plan: 30 fps, 1080x1920, three scenes of 60 frames. `a` holds a still rect and
 * the text "Halo"; `b` holds the rect `mover`; `c` holds a still rect while the camera zooms in.
 */
const planTimeline = (moverX: Tracks[string] = ramp(200, 800, 60, 120)): Timeline => timeline([
  rect("card", A),
  text("title", "Halo", A),
  rect("mover", { ...B, tracks: { posX: moverX } }),
  rect("disc", C),
], {
  scenes: [scene("a", 0, 60, { intent: "a still card", notes: ["nothing moves yet"] }), scene("b", 60, 120), scene("c", 120, 180)],
  ...camera({ zoom: ramp(1, 1.5, 120, 180) }),
});
const tl = planTimeline();
const emptyTl = timeline([], { duration: 0 });

/** Scene, label and frame of every panel. */
const frames = (p: Panel[]): [string, string, number][] => p.map((x) => [x.scene, x.label, x.frame]);
const labels = (p: Panel[]): string[] => p.map((x) => x.label);
const arrowsOf = (p: Panel[]): Panel["arrows"] => p.flatMap((x) => x.arrows);
/** A point within 0.005 px of (x, y). */
const near = (x: number, y: number): [number, number] => [expect.closeTo(x, 2), expect.closeTo(y, 2)] as [number, number];
/** Every number anywhere in a value. */
const numbers = (v: unknown): number[] =>
  typeof v === "number" ? [v] : v !== null && typeof v === "object" ? Object.values(v).flatMap(numbers) : [];
function deepFreeze<T>(v: T): T {
  if (v !== null && typeof v === "object" && !Object.isFrozen(v)) {
    Object.freeze(v);
    Object.values(v).forEach(deepFreeze);
  }
  return v;
}

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

describe("the plan's tests", () => {
  test("one panel for a still scene, three for a moving one", () => {
    const p = boardPanels(tl);
    expect(p.map((x) => [x.scene, x.label, x.frame])).toEqual([
      ["a", "pose", 36],
      ["b", "start", 60], ["b", "pose", 96], ["b", "end", 119],
      ["c", "start", 120], ["c", "pose", 156], ["c", "end", 179]]);
    expect(p.map((x) => x.index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  test("arrows sit on the scene's first panel", () => {
    const p = boardPanels(tl);
    expect(p[1].arrows).toEqual([{ id: "mover", from: [expect.closeTo(200, 3), expect.closeTo(960, 3)], to: [expect.closeTo(790, 3), expect.closeTo(960, 3)] }]);
    expect(p[2].arrows).toEqual([]);
    expect(p[0].arrows).toEqual([]);
  });

  test("a small move draws no arrow", () => {
    // A 50 px move is under 4% of the 2202.9 px diagonal: no arrow, but still three panels.
    const p = boardPanels(planTimeline(ramp(200, 250, 60, 120)));
    expect(frames(p).filter(([name]) => name === "b")).toEqual([["b", "start", 60], ["b", "pose", 96], ["b", "end", 119]]);
    expect(arrowsOf(p)).toEqual([]);
  });

  test("camera moves are flagged", () => {
    const p = boardPanels(tl);
    expect(p.filter((x) => x.scene === "c").every((x) => x.cameraMove)).toBe(true);
    expect(p[0].cameraMove).toBe(false);
  });

  test("captions", () => {
    expect(boardPanels(tl)[0].caption).toEqual({ title: "a", time: "0.00s – 2.00s", intent: "a still card", notes: ["nothing moves yet"], texts: ["Halo"] });
  });

  test("an empty timeline has no panels and no motion", () => {
    expect(boardPanels(emptyTl)).toEqual([]);
    expect(hasMotion(emptyTl)).toBe(false);
    expect(hasMotion(tl)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Which frames become panels
// ---------------------------------------------------------------------------

describe("panels", () => {
  test("a panel is plain data with exactly the fields of the interface", () => {
    const p = boardPanels(tl);
    expect(p[1]).toEqual({
      scene: "b", index: 1, frame: 60, label: "start",
      caption: { title: "b", time: "2.00s – 4.00s", intent: null, notes: [], texts: [] },
      arrows: [{ id: "mover", from: near(200, 960), to: near(790, 960) }],
      cameraMove: false,
    });
    // It goes to the Worker and into JSON as it is: no undefined, no NaN, no negative zero.
    expect(JSON.parse(JSON.stringify(p))).toEqual(p);
    expect(structuredClone(p)).toEqual(p);
  });

  test("the pose frame is 60% of the way through the scene", () => {
    const pose = (start: number, length: number): number =>
      boardPanels(timeline([], { scenes: [scene("s", start, start + length)] })).find((x) => x.label === "pose")!.frame;
    expect([2, 3, 4, 5, 10, 45, 100].map((n) => pose(0, n))).toEqual([1, 2, 2, 3, 6, 27, 60]);
    expect(pose(100, 45)).toBe(127);
    expect(pose(7, 100)).toBe(67);
  });

  test("the index is global and consecutive", () => {
    const p = boardPanels(tl);
    expect(p.map((x) => x.index)).toEqual(p.map((_, i) => i));
    // A scene that gives one panel between two that give three.
    const mixed = timeline([rect("m1", { ...A, tracks: { posX: ramp(0, 900, 0, 60) } }), rect("m3", { ...C, tracks: { posX: ramp(0, 900, 120, 180) } })],
      { scenes: [scene("a", 0, 60), scene("b", 60, 120), scene("c", 120, 180)] });
    expect(boardPanels(mixed).map((x) => [x.scene, x.index])).toEqual([["a", 0], ["a", 1], ["a", 2], ["b", 3], ["c", 4], ["c", 5], ["c", 6]]);
  });

  test("a move that has settled by the pose frame leaves no end panel", () => {
    const p = boardPanels(solo([rect("m", { tracks: { posX: ramp(200, 800, 0, 20) } })]));
    expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36]]);
    expect(p[0]!.arrows).toEqual([{ id: "m", from: near(200, 960), to: near(800, 960) }]);
  });

  test("a move that starts after the pose frame leaves no start panel, and its arrow sits on the pose panel", () => {
    const p = boardPanels(solo([rect("m", { tracks: { posX: ramp(200, 800, 40, 59) } })]));
    expect(frames(p)).toEqual([["s", "pose", 36], ["s", "end", 59]]);
    expect(p[0]!.arrows).toEqual([{ id: "m", from: near(200, 960), to: near(800, 960) }]);
    expect(p[1]!.arrows).toEqual([]);
  });

  test("a move that ends exactly on the pose frame leaves no end panel: motion blur is not drawn on a board", () => {
    // Frame 36 is the pose. Its shutter opens while the rect is still moving, and nothing else about it differs from the end.
    const p = boardPanels(solo([rect("m", { tracks: { posX: ramp(200, 800, 0, 36) } })], camera({ zoom: ramp(1, 1.2, 0, 36) })));
    expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36]]);
    // The same for a move that starts there.
    expect(frames(boardPanels(solo([rect("m", { tracks: { posX: ramp(200, 800, 36, 59) } })])))).toEqual([["s", "pose", 36], ["s", "end", 59]]);
  });

  test("a layer that moves and comes back: three panels, no arrow", () => {
    const p = boardPanels(solo([rect("m", { tracks: { posX: thereAndBack(200, 800, 0, 30, 59) } })]));
    expect(labels(p)).toEqual(["start", "pose", "end"]);
    expect(arrowsOf(p)).toEqual([]);
  });

  test("a change of the finish alone is a new panel", () => {
    const p = boardPanels(solo([rect("still")], { finish: { saturation: ramp(1, 0, 0, 59) } }));
    expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36], ["s", "end", 59]]);
    expect(arrowsOf(p)).toEqual([]);
    expect(p.some((x) => x.cameraMove)).toBe(false);
  });

  test("what the pencil drawing leaves out of the finish is no reason for a panel: it would be drawn twice", () => {
    for (const name of ["flash", "flashR", "vignette", "grain", "rgbsplit"]) {
      const finish = { flash: key(0.5), [name]: ramp(0, 1, 0, 59) };
      expect(boardPanels(solo([rect("still")], { finish })).map((p) => p.label), name).toEqual(["pose"]);
    }
    // The four that it does apply.
    for (const [name, from, to] of [["exposure", 0, -3], ["contrast", 1, 0.2], ["saturation", 1, 0], ["temperature", 0, 1]] as const) {
      expect(boardPanels(solo([rect("still")], { finish: { [name]: ramp(from, to, 0, 59) } })).map((p) => p.label), name).toEqual(["start", "pose", "end"]);
    }
  });

  test("the frame number and the grain seed do not make a still scene look like a moving one", () => {
    const p = boardPanels(solo([rect("still")], { finish: { grain: key(0.5), vignette: key(0.3) } }));
    expect(frames(p)).toEqual([["s", "pose", 36]]);
  });

  test("a fade, a colour change, a resize or a trim is a new panel without an arrow", () => {
    const changes: Tracks[] = [
      { opacity: ramp(0, 1, 0, 59) },
      { fillG: ramp(0, 1, 0, 59) },
      { w: ramp(100, 900, 0, 59) },
      { trimEnd: ramp(0, 1, 0, 59) },
      { rotate: ramp(0, 180, 0, 59) },
      { scaleX: ramp(0, 1, 0, 59), scaleY: ramp(0, 1, 0, 59) },
    ];
    for (const tracks of changes) {
      const p = boardPanels(solo([rect("r", { anchorX: 0, anchorY: 0, tracks })]));
      expect(labels(p), Object.keys(tracks).join()).toEqual(["start", "pose", "end"]);
      expect(arrowsOf(p), Object.keys(tracks).join()).toEqual([]);
    }
  });

  test("a layer that appears partway through a scene: the panels differ, and it has no arrow", () => {
    // `late` is not in the first frame's recipe, so the rule has nowhere to start an arrow from.
    const still = boardPanels(solo([rect("base"), rect("late", { start: 30, tracks: { posX: key(900) } })]));
    expect(frames(still)).toEqual([["s", "start", 0], ["s", "pose", 36]]);
    expect(arrowsOf(still)).toEqual([]);
    const moving = boardPanels(solo([rect("base"), rect("late", { start: 30, tracks: { posX: ramp(100, 900, 30, 59) } })]));
    expect(labels(moving)).toEqual(["start", "pose", "end"]);
    expect(arrowsOf(moving)).toEqual([]);
  });

  test("a layer that leaves before the scene ends has no arrow either", () => {
    const p = boardPanels(solo([rect("base"), rect("early", { end: 30, tracks: { posX: ramp(100, 900, 0, 29) } })]));
    expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36]]);
    expect(arrowsOf(p)).toEqual([]);
  });

  test("a layer that lasts the whole piece is boarded in every scene it is seen in", () => {
    const logo = rect("logo", { scene: null, start: 0, end: 120, tracks: { posX: ramp(100, 900, 60, 119) } });
    const p = boardPanels(timeline([logo], { duration: 120, scenes: [scene("a", 0, 60), scene("b", 60, 120)] }));
    expect(frames(p)).toEqual([["a", "pose", 36], ["b", "start", 60], ["b", "pose", 96], ["b", "end", 119]]);
    expect(p[1]!.arrows).toEqual([{ id: "logo", from: near(100, 960), to: near(900, 960) }]);
  });
});

describe("short scenes", () => {
  /** One scene of `length` frames from frame `start`, with a rect that crosses the frame during it. */
  const moving = (start: number, length: number): Timeline => timeline(
    [rect("m", { start, end: start + length, tracks: { posX: ramp(0, 1000, start, start + length) } })],
    { duration: start + length, scenes: [scene("s", start, start + length)] });
  const still = (start: number, length: number): Timeline =>
    timeline([rect("r", { start, end: start + length })], { duration: start + length, scenes: [scene("s", start, start + length)] });

  test("one frame: the start, pose and end frames coincide, and there is one panel", () => {
    for (const t of [moving(10, 1), still(10, 1)]) {
      const p = boardPanels(t);
      expect(frames(p)).toEqual([["s", "pose", 10]]);
      expect(p[0]).toMatchObject({ index: 0, arrows: [], cameraMove: false });
    }
    // Even a camera on the move has nowhere to go in one frame.
    const zooming = timeline([rect("r", { start: 10, end: 11 })], { scenes: [scene("s", 10, 11)], ...camera({ zoom: ramp(1, 2, 0, 30) }) });
    expect(boardPanels(zooming)).toMatchObject([{ frame: 10, label: "pose", cameraMove: false }]);
  });

  test("two and three frames: the pose frame is the last one, so there is no end panel", () => {
    expect(frames(boardPanels(moving(10, 2)))).toEqual([["s", "start", 10], ["s", "pose", 11]]);
    expect(frames(boardPanels(moving(10, 3)))).toEqual([["s", "start", 10], ["s", "pose", 12]]);
    expect(frames(boardPanels(still(10, 2)))).toEqual([["s", "pose", 11]]);
    expect(frames(boardPanels(still(10, 3)))).toEqual([["s", "pose", 12]]);
  });

  test("four frames is the shortest scene with three panels", () => {
    expect(frames(boardPanels(moving(10, 4)))).toEqual([["s", "start", 10], ["s", "pose", 12], ["s", "end", 13]]);
  });

  test("whatever the length, the frames are inside the scene, in order, and never repeat", () => {
    for (const start of [0, 7, 1000]) {
      for (let length = 1; length <= 40; length++) {
        const p = boardPanels(moving(start, length));
        const at = p.map((x) => x.frame);
        expect(at.every((f) => Number.isInteger(f) && f >= start && f < start + length), `${start}+${length}`).toBe(true);
        expect(at, `${start}+${length}`).toEqual([...new Set(at)].sort((a, b) => a - b));
        expect(["pose", "start,pose", "start,pose,end"], `${start}+${length}`).toContain(labels(p).join());
      }
    }
  });
});

describe("scenes that cannot be boarded", () => {
  test("no scenes: no panels, whatever else the timeline holds", () => {
    const t = timeline([rect("a", { scene: null, tracks: { posX: ramp(0, 900, 0, 60) } })], { duration: 90, scenes: [] });
    expect(boardPanels(t)).toEqual([]);
  });

  test("a zero-length timeline", () => {
    expect(boardPanels(timeline([], { duration: 0, scenes: [] }))).toEqual([]);
    expect(boardPanels(timeline([rect("a")], { duration: 0, scenes: [scene("s", 0, 0)] }))).toEqual([]);
  });

  test("a scene without a single frame is left out, and the panels after it are still numbered in a row", () => {
    const scenes = [scene("none", 0, 0), scene("back", 30, 10), scene("nan", Number.NaN, 60), scene("forever", 0, Infinity), scene("ok", 0, 60)];
    const p = boardPanels(timeline([rect("r", { scene: "ok" })], { scenes }));
    expect(frames(p)).toEqual([["ok", "pose", 36]]);
    expect(p[0]!.index).toBe(0);
  });

  test("a scene past the end of the piece, or one with nothing in it, is one empty panel", () => {
    const p = boardPanels(timeline([rect("r", { start: 0, end: 60 })], { duration: 60, scenes: [scene("s", 0, 60), scene("beyond", 500, 560)] }));
    expect(frames(p)).toEqual([["s", "pose", 36], ["beyond", "pose", 536]]);
    expect(boardPanels(timeline([], { scenes: [scene("bare", 0, 60)] }))).toMatchObject([{ frame: 36, arrows: [], cameraMove: false }]);
  });
});

// ---------------------------------------------------------------------------
// Arrows
// ---------------------------------------------------------------------------

describe("arrows", () => {
  const arrows = (t: Timeline): Panel["arrows"] => arrowsOf(boardPanels(t));

  test("an arrow needs a move of more than 4% of the frame's diagonal", () => {
    // 4% of the 2202.9 px diagonal is 88.1 px.
    expect(arrows(solo([rect("m", { tracks: { posX: ramp(200, 288, 0, 59) } })]))).toEqual([]);
    expect(arrows(solo([rect("m", { tracks: { posX: ramp(200, 289, 0, 59) } })]))).toEqual([{ id: "m", from: near(200, 960), to: near(289, 960) }]);
    // The distance is the straight line: 70 px across and 70 px down is 99 px.
    expect(arrows(solo([rect("m", { tracks: { posY: ramp(960, 1030, 0, 59) } })]))).toEqual([]);
    expect(arrows(solo([rect("m", { tracks: { posX: ramp(200, 270, 0, 59), posY: ramp(960, 1030, 0, 59) } })])))
      .toEqual([{ id: "m", from: near(200, 960), to: near(270, 1030) }]);
    // On a small frame the same 89 px is far.
    expect(arrows(solo([rect("m", { tracks: { posX: ramp(20, 45, 0, 59) } })], { width: 320, height: 180 }))).toEqual([{ id: "m", from: near(20, 90), to: near(45, 90) }]);
  });

  test("arrows are in source order, one for each layer that moves", () => {
    const t = solo([
      rect("near", { tracks: { posX: ramp(100, 900, 0, 59), posZ: key(-300) } }),
      rect("stays"),
      rect("far", { tracks: { posY: ramp(300, 1500, 0, 59), posZ: key(900) } }),
      rect("mid", { tracks: { posX: ramp(900, 100, 0, 59) } }),
    ]);
    // Drawn far to near, but listed as written.
    expect(arrows(t).map((a) => a.id)).toEqual(["near", "far", "mid"]);
  });

  test("the arrow runs between the layer's `pos` point, wherever its anchor puts its box", () => {
    for (const [anchorX, anchorY] of [[0, 0], [0.5, 0.5], [1, 1], [0.25, 2]] as const) {
      const t = solo([rect("r", { anchorX, anchorY, tracks: { posX: ramp(200, 800, 0, 59), posY: key(500), rotate: key(30), scaleX: key(2) } })]);
      expect(arrows(t), `${anchorX} ${anchorY}`).toEqual([{ id: "r", from: near(200, 500), to: near(800, 500) }]);
    }
  });

  test("a text and an image get arrows like a shape", () => {
    expect(arrows(solo([text("t", "Go", { tracks: { posY: ramp(400, 1400, 0, 59) } })]))).toEqual([{ id: "t", from: near(540, 400), to: near(540, 1400) }]);
    const sources = { pic: { id: "pic", kind: "image" as const, path: "p.png", duration: 0, width: 640, height: 480 } };
    const image = rect("i", { kind: "image", shape: null, fill: null, source: "pic", anchorX: 0, anchorY: 1, tracks: { posX: ramp(100, 700, 0, 59) } });
    expect(arrows(solo([image], { sources }))).toEqual([{ id: "i", from: near(100, 960), to: near(700, 960) }]);
    // A missing source has no box at all: the point is still the position.
    expect(arrows(solo([{ ...image, source: "gone" }], { sources }))).toEqual([{ id: "i", from: near(100, 960), to: near(700, 960) }]);
  });

  test("a layer inside a moving group: the arrow follows the layer, and the group itself has none", () => {
    const slide = solo([
      group("g", { tracks: { posX: ramp(200, 800, 0, 59) } }),
      rect("kid", { parent: "g", tracks: { posX: key(100), posY: key(-200) } }),
    ]);
    expect(arrows(slide)).toEqual([{ id: "kid", from: near(300, 760), to: near(900, 760) }]);
    // A quarter turn clockwise carries a child 300 px to the right of the group to 300 px below it.
    const turn = solo([group("g", { tracks: { rotate: ramp(0, 90, 0, 59) } }), rect("kid", { parent: "g", tracks: { posX: key(300) } })]);
    expect(arrows(turn)).toEqual([{ id: "kid", from: near(840, 960), to: near(540, 1260) }]);
    // A group that grows pushes its children outward.
    const grow = solo([group("g", { tracks: { scaleX: ramp(1, 2, 0, 59), scaleY: ramp(1, 2, 0, 59) } }), rect("kid", { parent: "g", tracks: { posX: key(200) } })]);
    expect(arrows(grow)).toEqual([{ id: "kid", from: near(740, 960), to: near(940, 960) }]);
    // A group inside a group.
    const nested = solo([
      group("outer", { tracks: { posX: ramp(100, 500, 0, 59) } }),
      group("inner", { parent: "outer", tracks: { posY: ramp(0, 300, 0, 59) } }),
      rect("leaf", { parent: "inner", tracks: { posX: key(50) } }),
    ]);
    expect(arrows(nested)).toEqual([{ id: "leaf", from: near(150, 960), to: near(550, 1260) }]);
  });

  test("the arrow is where the layer is seen: a far layer moves less on screen", () => {
    // At depth 1500 the camera is twice as far away, so everything is half as far from the centre.
    const t = solo([rect("deep", { tracks: { posX: ramp(0, 1080, 0, 59), posY: key(0), posZ: key(1500) } })]);
    expect(arrows(t)).toEqual([{ id: "deep", from: near(270, 480), to: near(810, 480) }]);
    // A move straight away from the camera, off the centre line, is seen as a move toward the centre.
    const away = solo([rect("sink", { tracks: { posX: key(140), posZ: ramp(0, 1500, 0, 59) } })]);
    expect(arrows(away)).toEqual([{ id: "sink", from: near(140, 960), to: near(340, 960) }]);
  });

  test("a scene's origin is part of where its layers are", () => {
    const t = timeline([rect("r", { tracks: { posX: ramp(200, 800, 0, 59) } })], {
      scenes: [scene("s", 0, 60, { origin: [2000, 300, 0] })], ...camera({ lookX: key(2540), lookY: key(1260) }),
    });
    expect(arrows(t)).toEqual([{ id: "r", from: near(200, 960), to: near(800, 960) }]);
  });

  test("an arrow may start or end outside the frame", () => {
    const t = solo([rect("in", { tracks: { posX: ramp(-400, 540, 0, 59) } }), rect("out", { tracks: { posY: ramp(960, 2400, 0, 59) } })]);
    expect(arrows(t)).toEqual([{ id: "in", from: near(-400, 960), to: near(540, 960) }, { id: "out", from: near(540, 960), to: near(540, 2400) }]);
  });

  test("ends are rounded to a hundredth of a pixel", () => {
    const t = solo([rect("m", { tracks: { posX: ramp(100, 100 + 1000 / 3, 0, 59), posY: key(1000 / 7) } })]);
    expect(arrows(t)).toEqual([{ id: "m", from: [100, 142.86], to: [433.33, 142.86] }]);
  });

  describe("when the camera moves", () => {
    test("a pan moves every still layer on screen, so each gets an arrow; a backdrop never does", () => {
      // The camera pans 300 px to the right: what stood in the centre is seen 300 px to the left.
      const t = solo([backdrop("bg"), rect("still"), rect("low", { tracks: { posY: key(1500) } })], camera({ lookX: ramp(540, 840, 0, 59) }));
      const p = boardPanels(t);
      expect(labels(p)).toEqual(["start", "pose", "end"]);
      expect(p[0]!.arrows).toEqual([{ id: "still", from: near(540, 960), to: near(240, 960) }, { id: "low", from: near(540, 1500), to: near(240, 1500) }]);
      expect(p.every((x) => x.cameraMove)).toBe(true);
    });

    test("a layer the camera follows stays put on screen and gets no arrow", () => {
      const t = solo([rect("hero", { tracks: { posX: ramp(540, 840, 0, 59) } })], camera({ lookX: ramp(540, 840, 0, 59) }));
      const p = boardPanels(t);
      expect(arrowsOf(p)).toEqual([]);
      expect(p.every((x) => x.cameraMove)).toBe(true);
    });

    test("a zoom leaves the centre where it is and pushes the rest outward", () => {
      expect(boardPanels(tl).filter((x) => x.scene === "c").flatMap((x) => x.arrows)).toEqual([]);
      const t = solo([rect("centre"), rect("side", { tracks: { posX: key(140) } })], camera({ zoom: ramp(1, 1.5, 0, 59) }));
      expect(arrows(t)).toEqual([{ id: "side", from: near(140, 960), to: near(-60, 960) }]);
    });

    test("an orbit and a roll move what is off the centre", () => {
      const roll = solo([rect("side", { tracks: { posX: key(840) } })], camera({ roll: ramp(0, 90, 0, 59) }));
      // The picture turns a quarter clockwise: what was 300 px right of the centre is 300 px below it.
      expect(arrows(roll)).toEqual([{ id: "side", from: near(840, 960), to: near(540, 1260) }]);
      const orbit = boardPanels(solo([rect("side", { tracks: { posX: key(140) } })], camera({ yaw: ramp(0, 40, 0, 59) })));
      expect(orbit[0]!.arrows.map((a) => a.id)).toEqual(["side"]);
      expect(orbit[0]!.cameraMove).toBe(true);
    });

    test("only the first and the last frame are compared: a camera that leaves and returns is not flagged", () => {
      const p = boardPanels(solo([rect("side", { tracks: { posX: key(140) } })], camera({ zoom: thereAndBack(1, 1.5, 0, 30, 59) })));
      expect(labels(p)).toEqual(["start", "pose", "end"]);
      expect(p.some((x) => x.cameraMove)).toBe(false);
      expect(arrowsOf(p)).toEqual([]);
    });

    test("the flag is the scene's: it is the same on every panel, and off in the scenes where the camera rests", () => {
      expect(boardPanels(tl).map((x) => x.cameraMove)).toEqual([false, false, false, false, true, true, true]);
    });

    test("a camera value that is written but never changes is not a move", () => {
      const p = boardPanels(solo([rect("r")], camera({ zoom: ramp(1.2, 1.2, 0, 59), lookX: key(700) })));
      expect(frames(p)).toEqual([["s", "pose", 36]]);
      expect(p[0]!.cameraMove).toBe(false);
    });
  });

  describe("layers that cannot be placed", () => {
    // With a 50 mm lens on a 1080 px frame the camera stands at z = -1500.
    const finite = (p: Panel[]): boolean => numbers(p).every(Number.isFinite);

    test("behind the camera at the end, at the start, or throughout: no arrow", () => {
      const cases: Tracks[] = [
        { posX: ramp(100, 900, 0, 59), posZ: ramp(0, -3000, 0, 59) },
        { posX: ramp(100, 900, 0, 59), posZ: ramp(-3000, 0, 0, 59) },
        { posX: ramp(100, 900, 0, 59), posZ: key(-3000) },
        // Exactly in the camera's plane.
        { posX: ramp(100, 900, 0, 59), posZ: key(-1500) },
      ];
      for (const tracks of cases) {
        const p = boardPanels(solo([rect("ghost", { tracks }), rect("ok", { tracks: { posX: ramp(100, 900, 0, 59) } })]));
        expect(p[0]!.arrows.map((a) => a.id)).toEqual(["ok"]);
        expect(labels(p)).toEqual(["start", "pose", "end"]);
        expect(finite(p)).toBe(true);
      }
    });

    test("a position too large to project, or not a number at all: no arrow, no throw, no NaN", () => {
      for (const bad of [1e308, -1e308, Infinity, -Infinity, Number.NaN]) {
        for (const tracks of [{ posX: ramp(100, bad, 0, 59) }, { posX: ramp(bad, 100, 0, 59) }, { posX: ramp(100, 900, 0, 59), posZ: key(bad) }, { posX: ramp(100, 900, 0, 59), scaleX: key(bad) }]) {
          const t = solo([rect("wild", { tracks }), rect("ok", { tracks: { posX: ramp(100, 900, 0, 59) } }), text("words", "hi")]);
          let p: Panel[] = [];
          expect(() => { p = boardPanels(t); }, String(bad)).not.toThrow();
          expect(p[0]!.arrows.map((a) => a.id).filter((id) => id !== "wild"), String(bad)).toEqual(["ok"]);
          expect(finite(p), String(bad)).toBe(true);
          // A number JSON cannot hold is written as null. The only null a panel may have is its scene's missing intent.
          expect(JSON.stringify(p).replaceAll('"intent":null', "")).not.toContain("null");
          expect(hasMotion(t)).toBe(true);
        }
      }
    });

    test("a still layer that cannot be placed does not make a still scene look like a moving one", () => {
      for (const bad of [1e308, Infinity, Number.NaN]) {
        const p = boardPanels(solo([rect("wild", { tracks: { posX: key(bad), rotate: key(bad) } }), rect("ok")]));
        expect(frames(p), String(bad)).toEqual([["s", "pose", 36]]);
      }
    });

    test("a camera pushed to its limits", () => {
      for (const zoom of [ramp(0, 1e9, 0, 59), ramp(1e9, 0, 0, 59), ramp(-5, Number.NaN, 0, 59), key(0), key(1e9)]) {
        for (const tracks of [{ zoom }, { zoom, pitch: ramp(-500, 500, 0, 59), yaw: ramp(0, 720, 0, 59) }, { zoom, lookZ: ramp(-1e7, 1e7, 0, 59) }]) {
          const t = solo([backdrop("bg"), rect("side", { tracks: { posX: key(140), scaleX: key(0), scaleY: key(0) } }), text("words", "hi", { tracks: { posY: ramp(0, 1900, 0, 59) } })], camera(tracks));
          let p: Panel[] = [];
          expect(() => { p = boardPanels(t); }).not.toThrow();
          expect(finite(p)).toBe(true);
          expect(p.length).toBeGreaterThan(0);
        }
      }
    });

    test("a frame without a size, a lens of zero, and layers that are each other's parents", () => {
      const moving = [rect("m", { tracks: { posX: ramp(100, 900, 0, 59) } })];
      for (const over of [{ width: 0, height: 0 }, { width: Number.NaN }, { camera: { lens: 0, tracks: {} } }, { fps: 0 }] as Partial<Timeline>[]) {
        let p: Panel[] = [];
        expect(() => { p = boardPanels(solo(moving, over)); }).not.toThrow();
        expect(arrowsOf(p)).toEqual([]);
        expect(finite(p)).toBe(true);
      }
      const cycle = solo([rect("a", { parent: "b", tracks: { posX: ramp(100, 900, 0, 59) } }), text("b", "loop", { parent: "a" })]);
      expect(() => boardPanels(cycle)).not.toThrow();
      expect(finite(boardPanels(cycle))).toBe(true);
    });
  });
});

// ---------------------------------------------------------------------------
// Captions
// ---------------------------------------------------------------------------

describe("captions", () => {
  test("every panel of a scene carries the scene's caption", () => {
    const p = boardPanels(tl);
    expect(p[1]!.caption).toEqual({ title: "b", time: "2.00s – 4.00s", intent: null, notes: [], texts: [] });
    expect(p[2]!.caption).toEqual(p[1]!.caption);
    expect(p[3]!.caption).toEqual(p[1]!.caption);
    expect(p[6]!.caption).toEqual({ title: "c", time: "4.00s – 6.00s", intent: null, notes: [], texts: [] });
  });

  test("notes keep their order", () => {
    const t = solo([rect("r")], { scenes: [scene("s", 0, 60, { intent: "", notes: ["first", "second", "first"] })] });
    expect(boardPanels(t)[0]!.caption).toMatchObject({ intent: "", notes: ["first", "second", "first"] });
  });

  test("the time runs from the scene's start to its end, in seconds with two decimals", () => {
    const times = (fps: number, ...bounds: [number, number][]): string[] =>
      boardPanels(timeline([], { fps, scenes: bounds.map(([a, b], i) => scene(`s${i}`, a, b)) })).map((x) => x.caption.time);
    // 90 / 29.97 = 3.003, 240 / 29.97 = 8.008.
    expect(times(29.97, [0, 90], [90, 240])).toEqual(["0.00s – 3.00s", "3.00s – 8.01s"]);
    expect(times(60, [0, 1], [1, 91], [91, 7291])).toEqual(["0.00s – 0.02s", "0.02s – 1.52s", "1.52s – 121.52s"]);
    expect(times(24, [0, 36000])).toEqual(["0.00s – 1500.00s"]);
    expect(times(23.976, [0, 24])).toEqual(["0.00s – 1.00s"]);
  });

  describe("texts", () => {
    const AB = { duration: 120, scenes: [scene("a", 0, 60), scene("b", 60, 120)] };
    const texts = (t: Timeline): string[][] => {
      const p = boardPanels(t);
      return t.scenes.map((s) => p.find((x) => x.scene === s.name)!.caption.texts);
    };

    test("the texts on screen during the scene, in source order, whether or not the pose frame shows them", () => {
      const t = timeline([
        text("first", "comes late", { ...B, start: 110 }), // after the pose frame, 96
        rect("box", B),
        text("second", "gone early", { ...B, end: 70 }), // before it
        text("third", "never seen", { ...B, tracks: { opacity: key(0) } }),
        group("g", B),
        text("fourth", "in a group", { ...B, parent: "g" }),
        text("fifth", "two\nlines", B),
        text("other", "scene a's own", A),
      ], AB);
      expect(texts(t)).toEqual([["scene a's own"], ["comes late", "gone early", "never seen", "in a group", "two\nlines"]]);
    });

    test("a text that lasts the whole piece is in every scene's caption; one that spans a cut is in both", () => {
      const t = timeline([
        text("mark", "always", { scene: null, start: 0, end: 120 }),
        text("bridge", "across the cut", { scene: null, start: 50, end: 70 }),
        text("b-only", "second half", { scene: null, start: 60, end: 120 }),
        text("a-only", "first half", { scene: null, start: 0, end: 60 }),
      ], AB);
      expect(texts(t)).toEqual([["always", "across the cut", "first half"], ["always", "across the cut", "second half"]]);
    });

    test("a text whose group is not on screen during the scene is not in its caption", () => {
      const t = timeline([
        group("g", { scene: null, start: 0, end: 60 }),
        text("kid", "inside", { scene: null, parent: "g", start: 0, end: 120 }),
        group("outer", { scene: null, start: 60, end: 120 }),
        group("inner", { scene: null, parent: "outer", start: 0, end: 120 }),
        text("deep", "two levels down", { scene: null, parent: "inner", start: 0, end: 120 }),
      ], AB);
      expect(texts(t)).toEqual([["inside"], ["two levels down"]]);
    });

    test("the same words on two layers are listed twice; a text layer without a text is left out", () => {
      const t = solo([text("one", "Go"), text("two", "Go"), text("none", "x", { text: null }), text("blank", "")]);
      expect(boardPanels(t)[0]!.caption.texts).toEqual(["Go", "Go", ""]);
    });

    test("a text whose life is not a span of frames is left out", () => {
      const t = solo([text("nan", "a", { start: Number.NaN }), text("backward", "b", { start: 40, end: 20 }), text("between", "c", { start: 10.2, end: 10.8 }), text("ok", "d", { start: 59, end: 60 })]);
      expect(boardPanels(t)[0]!.caption.texts).toEqual(["d"]);
    });
  });
});

// ---------------------------------------------------------------------------
// hasMotion
// ---------------------------------------------------------------------------

describe("hasMotion", () => {
  const stillLayers = [rect("r", { tracks: { posX: key(300), opacity: key(0.5) } }), text("t", "hi")];

  test("false while every track rests", () => {
    expect(hasMotion(solo([]))).toBe(false);
    expect(hasMotion(solo(stillLayers))).toBe(false);
    expect(hasMotion(solo(stillLayers, { ...camera({ zoom: key(1.2) }), finish: { saturation: key(0) } }))).toBe(false);
    expect(hasMotion(solo([rect("r", { tracks: { posX: { keys: [] } } })]))).toBe(false);
  });

  test("false when a track's keys all have the same value", () => {
    expect(hasMotion(solo([rect("r", { tracks: { posX: ramp(300, 300, 0, 30) } })]))).toBe(false);
    expect(hasMotion(solo(stillLayers, camera({ zoom: ramp(1.2, 1.2, 0, 30) })))).toBe(false);
    expect(hasMotion(solo(stillLayers, { finish: { saturation: { keys: [{ f: 0, v: 0 }, { f: 10, v: 0, ease: LINEAR }, { f: 20, v: 0, ease: HOLD }] } } }))).toBe(false);
  });

  test("true when one layer, one group, the camera alone or the finish alone moves", () => {
    expect(hasMotion(solo([...stillLayers, rect("m", { tracks: { rotate: ramp(0, 90, 0, 30) } })]))).toBe(true);
    expect(hasMotion(solo([group("g", { tracks: { posY: ramp(0, 90, 0, 30) } }), rect("kid", { parent: "g" })]))).toBe(true);
    expect(hasMotion(solo(stillLayers, camera({ zoom: ramp(1, 1.5, 0, 30) })))).toBe(true);
    expect(hasMotion(solo(stillLayers, { finish: { saturation: ramp(1, 0, 0, 30) } }))).toBe(true);
    expect(hasMotion(solo([], { finish: { flash: { keys: [{ f: 0, v: 0, ease: HOLD }, { f: 10, v: 1, ease: HOLD }, { f: 12, v: 0, ease: EASINGS.arrive! }] } } }))).toBe(true);
  });

  test("a key without an ease is a linear move", () => {
    expect(hasMotion(solo([rect("m", { tracks: { posX: { keys: [{ f: 0, v: 0 }, { f: 30, v: 100 }] } } })]))).toBe(true);
  });

  test("a move anywhere among a track's keys counts", () => {
    const keys = [{ f: 0, v: 1, ease: HOLD }, { f: 60, v: 1, ease: HOLD }, { f: 90, v: 1.2, ease: EASINGS.soft! }, { f: 90, v: 1, ease: HOLD }];
    expect(hasMotion(solo(stillLayers, camera({ zoom: { keys } })))).toBe(true);
  });

  test("a step is a cut, not motion: a value that holds and then jumps, or two keys on one frame", () => {
    // What the compiler writes for `saturation 0%` in the first of two scenes, and for a `zoom` set in the second.
    const saturation = { keys: [{ f: 0, v: 0, ease: HOLD }, { f: 60, v: 1, ease: HOLD }] };
    const zoom = { keys: [{ f: 0, v: 1, ease: HOLD }, { f: 60, v: 1.2, ease: HOLD }, { f: 120, v: 1, ease: HOLD }] };
    expect(hasMotion(solo(stillLayers, { finish: { saturation } }))).toBe(false);
    expect(hasMotion(solo(stillLayers, camera({ zoom })))).toBe(false);
    expect(hasMotion(solo([rect("r", { tracks: { posX: { keys: [{ f: 0, v: 100 }, { f: 30, v: 100, ease: LINEAR }, { f: 30, v: 500, ease: LINEAR }] } } })]))).toBe(false);
  });

  test("it does not depend on the scenes", () => {
    expect(hasMotion(timeline([rect("m", { scene: null, tracks: { posX: ramp(0, 900, 0, 60) } })], { scenes: [] }))).toBe(true);
    expect(hasMotion(timeline(stillLayers, { scenes: [] }))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Purity
// ---------------------------------------------------------------------------

describe("purity", () => {
  test("two calls give equal results", () => {
    expect(boardPanels(tl)).toEqual(boardPanels(tl));
    expect(JSON.stringify(boardPanels(planTimeline()))).toBe(JSON.stringify(boardPanels(planTimeline())));
    expect(hasMotion(tl)).toBe(hasMotion(tl));
  });

  test("the timeline is not changed, and can be frozen", () => {
    const frozen = deepFreeze(planTimeline());
    const before = JSON.stringify(frozen);
    expect(boardPanels(frozen)).toEqual(boardPanels(tl));
    expect(hasMotion(frozen)).toBe(true);
    expect(JSON.stringify(frozen)).toBe(before);
  });

  test("a panel shares nothing with the timeline or with another panel", () => {
    const t = planTimeline();
    const p = boardPanels(t);
    p[0]!.caption.notes.push("scribble");
    p[0]!.caption.texts.push("scribble");
    p[1]!.caption.notes.push("scribble");
    p[1]!.arrows[0]!.from[0] = -1;
    p[1]!.arrows.length = 0;
    expect(t.scenes[0]!.notes).toEqual(["nothing moves yet"]);
    expect(p[2]!.caption.notes).toEqual([]);
    expect(boardPanels(t)).toEqual(boardPanels(tl));
  });
});

// ---------------------------------------------------------------------------
// From a script
// ---------------------------------------------------------------------------

describe("from a compiled script", () => {
  const SOURCES: Record<string, SourceMeta | null> = {
    "media/still.png": { id: "aaaaaaaaaaaaaaaa", path: "media/still.png", kind: "image", duration: 0, width: 1920, height: 1080 },
    "media/click_120bpm.wav": { id: "bbbbbbbbbbbbbbbb", path: "media/click_120bpm.wav", kind: "audio", duration: 8, width: 0, height: 0 },
    "assets/badge.png": { id: "cccccccccccccccc", path: "assets/badge.png", kind: "image", duration: 0, width: 256, height: 256 },
    "assets/bed.wav": { id: "dddddddddddddddd", path: "assets/bed.wav", kind: "audio", duration: 8, width: 0, height: 0 },
  };
  /** Compiles and insists on no errors; warnings are let through. */
  function ok(src: string): Timeline {
    const r = compile({ file: "t.vs", text: src, sources: SOURCES, fonts: [...BUNDLED_FONTS] });
    expect(r.diagnostics.filter((d) => d.severity === "error").map(formatDiagnostic)).toEqual([]);
    expect(r.timeline).not.toBeNull();
    return r.timeline!;
  }
  const mini = readFileSync(new URL("../../../tests/fixtures/mini.vs", import.meta.url), "utf8");

  test("the fixture gives six panels", () => {
    const p = boardPanels(ok(mini));
    // One: the square's move has settled by the pose frame. Two: nothing moves. Three: the camera pushes in to the last frame.
    expect(frames(p)).toEqual([
      ["one", "start", 0], ["one", "pose", 36],
      ["two", "pose", 96],
      ["three", "start", 120], ["three", "pose", 156], ["three", "end", 179]]);
    expect(p.map((x) => x.index)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(p.map((x) => x.arrows)).toEqual([[{ id: "sq", from: near(216, 960), to: near(540, 960) }], [], [], [], [], []]);
    expect(p.map((x) => x.cameraMove)).toEqual([false, false, false, true, true, true]);
    expect(p[0]!.caption).toEqual({ title: "one", time: "0.00s – 2.00s", intent: "a square slides in", notes: [], texts: [] });
    expect(p[2]!.caption).toEqual({ title: "two", time: "2.00s – 4.00s", intent: "the picture and a title", notes: [], texts: ["MINI"] });
    expect(p[5]!.caption).toEqual({ title: "three", time: "4.00s – 6.00s", intent: "a slow push", notes: [], texts: [] });
    expect(hasMotion(ok(mini))).toBe(true);
  });

  test("the fixture without its two animations has no motion and one panel a scene", () => {
    const still = mini.replace("pos 20% 50% -> 50% 50% ease arrive over 20f", "pos 50% 50%").replace("  zoom 100% -> 120% ease soft\n", "");
    expect(still).not.toContain("->");
    const t = ok(still);
    expect(hasMotion(t)).toBe(false);
    expect(frames(boardPanels(t))).toEqual([["one", "pose", 36], ["two", "pose", 96], ["three", "pose", 156]]);
  });

  test("the plan's example: notes, a text that appears late, a group that tilts in", () => {
    const t = ok(`
project "halo" 1080x1920 @60
palette ink #0d0d0e, paper #f4f1ea, signal #ff5b2e
tempo 120
music "assets/bed.wav" gain -6db
image badge = "assets/badge.png"
let lift = -90px
mark hit at 2.5s
lens 50
bg linear(#ffffff, #8fa8ff, 90deg)

scene logo for 2s intent "a ring of dots resolves into the mark":
  note "dots orbit in, snap to centre, mark pops"
  ellipse 28 28:  #dot
    fill ink
    pos 50% 42%
    scale 0% -> 100% ease pop over 10f
  zoom 100% -> 106% ease soft

scene card for 3s intent "the card tilts in and settles":
  group:  #card
    pos 50% 50%
    tilt 0deg 28deg -> 0deg 0deg ease spring.default over 36f
    rect 760 940 radius 72:
      fill white
      shadow #00000033 60px 0px 24px
    image badge:
      pos 0px lift
    text "Halo One" at 12f:
      font "Inter"
      size 3.4%
      color ink
      pos 0px 300px
      opacity 0% -> 100% over 10f
  flash white 2f at hit
`);
    const p = boardPanels(t);
    // The card has settled, and the flash at 2.5 s has gone, by the pose frame of the second scene.
    expect(frames(p)).toEqual([["logo", "start", 0], ["logo", "pose", 72], ["logo", "end", 119], ["card", "start", 120], ["card", "pose", 228]]);
    expect(p[0]!.caption).toEqual({
      title: "logo", time: "0.00s – 2.00s", intent: "a ring of dots resolves into the mark",
      notes: ["dots orbit in, snap to centre, mark pops"], texts: [],
    });
    // "Halo One" comes in 12 frames after the start panel, and is in the caption all the same.
    expect(p[3]!.caption).toEqual({ title: "card", time: "2.00s – 5.00s", intent: "the card tilts in and settles", notes: [], texts: ["Halo One"] });
    expect(p.map((x) => x.cameraMove)).toEqual([true, true, true, false, false]);
    // The dot grows where it stands and the card turns about its own centre: nothing travels.
    expect(arrowsOf(p)).toEqual([]);
    expect(hasMotion(t)).toBe(true);
  });

  test("a storyboard written before anything is animated: scene origins and per-scene looks are not motion", () => {
    const t = ok(`
project "t" 1080x1920 @30
scene one for 2s intent "layout only":
  note "the card will tilt in"
  rect 300 300:  #sq
    pos 20% 50%
  text "Hello"
  saturation 0%
scene two for 2s origin 2000 0 0:
  rect 300 300:  #far
    pos 80% 50%
  zoom 110%
  look 60% 50%
`);
    expect(hasMotion(t)).toBe(false);
    const p = boardPanels(t);
    expect(frames(p)).toEqual([["one", "pose", 36], ["two", "pose", 96]]);
    expect(p.map((x) => x.cameraMove)).toEqual([false, false]);
    expect(arrowsOf(p)).toEqual([]);
    expect(p[0]!.caption).toEqual({ title: "one", time: "0.00s – 2.00s", intent: "layout only", notes: ["the card will tilt in"], texts: ["Hello"] });
  });

  test("in a scene with an origin, an arrow is still in output pixels", () => {
    const t = ok(`
project "t" 1080x1920 @30
scene one for 2s:
  rect 100 100
scene two for 2s origin 2000 500 0:
  rect 300 300:  #far
    pos 20% 50% -> 80% 50% ease linear
`);
    const p = boardPanels(t);
    expect(frames(p)).toEqual([["one", "pose", 36], ["two", "start", 60], ["two", "pose", 96], ["two", "end", 119]]);
    // 20% and 80% of 1080 px; on the scene's last frame the move is 59/60 done.
    expect(p[1]!.arrows).toEqual([{ id: "far", from: near(216, 960), to: near(853.2, 960) }]);
    expect(p.map((x) => x.cameraMove)).toEqual([false, false, false, false]);
  });

  test("a cut inside a scene is two panels and, for a layer that jumps far enough, an arrow", () => {
    const t = ok(`
project "t" 1080x1920 @30
scene one for 2s:
  rect 100 100:  #hop
    pos 20% 50%
    pos 80% 50% at 1s
`);
    expect(hasMotion(t)).toBe(false);
    const p = boardPanels(t);
    expect(frames(p)).toEqual([["one", "start", 0], ["one", "pose", 36]]);
    expect(p[0]!.arrows).toEqual([{ id: "hop", from: near(216, 960), to: near(864, 960) }]);
  });

  test("no scenes: nothing to board", () => {
    const r = compile({ file: "t.vs", text: 'project "t" 1080x1920 @30\nrect 100 100:\n  pos 20% 50%\n', sources: {}, fonts: [...BUNDLED_FONTS] });
    expect(r.diagnostics.map((d) => d.code)).toEqual(["W404"]);
    expect(boardPanels(r.timeline!)).toEqual([]);
    expect(hasMotion(r.timeline!)).toBe(false);
  });
});
