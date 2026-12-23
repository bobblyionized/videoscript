import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { workedOn } from "../../../tests/helpers/time.js";
import { boardPanels, hasMotion, type Panel } from "./board.js";
import { compile, type SourceMeta } from "./compile/compile.js";
import { formatDiagnostic } from "./diagnostics.js";
import { compileOk, inputOf, layerOf, lettersOf, sceneOf as scene, strokeOf, timelineOf } from "./testing.js";
import { EASINGS } from "./timeline/easing.js";
import type { Layer, SceneInfo, Timeline, Tracks } from "./timeline/ir.js";
import { project } from "./timeline/mat.js";
import { frameRecipe } from "./timeline/recipe.js";
import { evalTrack } from "./timeline/tracks.js";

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
  return layerOf(id, { scene: "s", end: 60, shape: { kind: "rect", w: 200, h: 100, radius: 0 }, fill: { kind: "solid", color: [1, 0, 0, 1] }, ...over });
}
const text = (id: string, says: string, over: Partial<Layer> = {}): Layer => rect(id, { kind: "text", words: says, shape: lettersOf(says), ...over });
const group = (id: string, over: Partial<Layer> = {}): Layer => rect(id, { kind: "group", shape: null, fill: null, ...over });
const backdrop = (id: string, over: Partial<Layer> = {}): Layer => rect(id, { kind: "backdrop", shape: null, ...over });

const timeline = (layers: Layer[], over: Partial<Timeline> = {}): Timeline => timelineOf(layers, { duration: 180, ...over });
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
// The timeline of the plan
// ---------------------------------------------------------------------------

describe("three scenes", () => {
  test("one panel for a still scene, three for a moving one", () => {
    const p = boardPanels(tl);
    expect(p.map((x) => [x.scene, x.label, x.frame])).toEqual([
      ["a", "pose", 36],
      ["b", "start", 60], ["b", "pose", 96], ["b", "end", 119],
      ["c", "start", 120], ["c", "pose", 156], ["c", "end", 179]]);
    expect(p.map((x) => x.index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  test("each panel's arrows show what travels until the next one", () => {
    const p = boardPanels(tl);
    // 600 px in 60 frames.
    expect(p[1]!.arrows).toEqual([{ name: "mover", from: near(200, 960), to: near(560, 960) }]);
    expect(p[2]!.arrows).toEqual([{ name: "mover", from: near(560, 960), to: near(790, 960) }]);
    // Nothing comes after the end.
    expect(p[3]!.arrows).toEqual([]);
    expect(p[0]!.arrows).toEqual([]);
  });

  test("a small move draws no arrow", () => {
    // A 50 px move is under 4% of the 2202.9 px diagonal: no arrow, but still three panels.
    const p = boardPanels(planTimeline(ramp(200, 250, 60, 120)));
    expect(frames(p).filter(([name]) => name === "b")).toEqual([["b", "start", 60], ["b", "pose", 96], ["b", "end", 119]]);
    expect(arrowsOf(p)).toEqual([]);
  });

  test("the camera's move is said in words, on the panels it follows", () => {
    expect(boardPanels(tl).map((x) => x.camera)).toEqual([[], [], [], [], ["pushes in"], ["pushes in"], []]);
  });

  test("captions", () => {
    expect(boardPanels(tl)[0]!.caption).toEqual({ title: "a", time: "0.00s – 2.00s", intent: "a still card", notes: ["nothing moves yet"], texts: ["Halo"] });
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
      scene: "b", index: 1, frame: 60, label: "start", time: "2.00s", transition: null,
      caption: { title: "b", time: "2.00s – 4.00s", intent: null, notes: [], texts: [] },
      camera: [], changes: [], arrows: [{ name: "mover", from: near(200, 960), to: near(560, 960) }], turns: [], also: { names: [], more: 0 },
    });
    // It goes to the Worker and into JSON as it is: no undefined, no NaN, no negative zero.
    expect(JSON.parse(JSON.stringify(p))).toEqual(p);
    expect(structuredClone(p)).toEqual(p);
  });

  test("a panel says when it is in seconds, as the language writes them", () => {
    const at = (fps: number, start: number, length: number): string[] =>
      boardPanels(timeline([], { fps, scenes: [scene("s", start, start + length)] })).map((x) => x.time);
    expect(at(60, 0, 175)).toEqual(["1.75s"]); // frame 105
    expect(at(29.97, 90, 30)).toEqual(["3.60s"]); // frame 108
    expect(at(24, 36_000, 1)).toEqual(["1500.00s"]);
  });

  test("the pose frame is 60% of the way through a scene in which nothing is on its way", () => {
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
    expect(p.map((x) => x.arrows)).toEqual([[{ name: "m", from: near(200, 960), to: near(800, 960) }], []]);
  });

  test("a move that starts after the pose frame leaves no start panel, and its arrow sits on the pose panel", () => {
    const p = boardPanels(solo([rect("m", { tracks: { posX: ramp(200, 800, 40, 59) } })]));
    expect(frames(p)).toEqual([["s", "pose", 36], ["s", "end", 59]]);
    expect(p.map((x) => x.arrows)).toEqual([[{ name: "m", from: near(200, 960), to: near(800, 960) }], []]);
  });

  test("a move that ends exactly on the pose frame leaves no end panel: motion blur is not drawn on a board", () => {
    // Frame 36 is the pose. Its shutter opens while the rect is still moving, and nothing else about it differs from the end.
    const p = boardPanels(solo([rect("m", { tracks: { posX: ramp(200, 800, 0, 36) } })], camera({ zoom: ramp(1, 1.2, 0, 36) })));
    expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36]]);
    // The same for a move that starts there.
    expect(frames(boardPanels(solo([rect("m", { tracks: { posX: ramp(200, 800, 36, 59) } })])))).toEqual([["s", "pose", 36], ["s", "end", 59]]);
  });

  test("a layer that moves and comes back has two arrows, on two panels", () => {
    const p = boardPanels(solo([rect("m", { tracks: { posX: thereAndBack(200, 800, 0, 36, 59) } })]));
    expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36], ["s", "end", 59]]);
    expect(p.map((x) => x.arrows)).toEqual([[{ name: "m", from: near(200, 960), to: near(800, 960) }], [{ name: "m", from: near(800, 960), to: near(200, 960) }], []]);
  });

  test("a change of the finish alone is a new panel", () => {
    const p = boardPanels(solo([rect("still")], { finish: { saturation: ramp(1, 0, 0, 59) } }));
    expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36], ["s", "end", 59]]);
    expect(arrowsOf(p)).toEqual([]);
    expect(p.flatMap((x) => x.camera)).toEqual([]);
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

  test("a difference nobody can see is no reason for a panel either", () => {
    // The last pixel of a move, a hundredth of an opacity, a camera that creeps: on a panel 320 px wide none of them shows.
    const all: Partial<Timeline> = camera({ zoom: ramp(1, 1.004, 0, 59) });
    expect(labels(boardPanels(solo([rect("r", { tracks: { posX: ramp(500, 502, 0, 59), opacity: ramp(0.99, 1, 0, 59) } })], all)))).toEqual(["pose"]);
    // What cannot be seen at all may move as it likes: it is clear, or there is only a backdrop for the camera to pass.
    expect(labels(boardPanels(solo([rect("base"), rect("clear", { tracks: { posX: ramp(0, 900, 0, 59), opacity: key(0) } })])))).toEqual(["pose"]);
    expect(labels(boardPanels(solo([backdrop("bg")], camera({ zoom: ramp(1, 2, 0, 59) }))))).toEqual(["pose"]);
  });

  test("a fade, a colour change, a resize or a trim is a new panel without an arrow", () => {
    const moving: Tracks[] = [
      { opacity: ramp(0, 1, 0, 59) },
      { w: ramp(100, 900, 0, 59) },
      { trimEnd: ramp(0, 1, 0, 59) },
      { rotate: ramp(0, 180, 0, 59) },
      { scaleX: ramp(0, 1, 0, 59), scaleY: ramp(0, 1, 0, 59) },
    ];
    const changes: Pick<Layer, "tracks" | "colors">[] = [
      ...moving.map((tracks) => ({ tracks, colors: {} })),
      { tracks: {}, colors: { fill: { keys: [{ f: 0, c: [0, 0, 1, 1] }, { f: 59, c: [0, 1, 1, 1] }] } } },
    ];
    // Whichever point of its box a thing grows or turns about, it does it in its place.
    for (const [anchorX, anchorY] of [[0, 0], [0.5, 0.5], [0, 0.5]] as const) for (const change of changes) {
      const p = boardPanels(solo([rect("r", { anchorX, anchorY, ...change })]));
      const which = Object.keys({ ...change.tracks, ...change.colors }).join();
      expect(labels(p), which).toEqual(["start", "pose", "end"]);
      expect(arrowsOf(p), which).toEqual([]);
    }
  });

  test("a layer that lasts the whole piece is boarded in every scene it is seen in", () => {
    const logo = rect("logo", { scene: null, start: 0, end: 120, tracks: { posX: ramp(100, 900, 60, 90) } });
    const p = boardPanels(timeline([logo], { duration: 120, scenes: [scene("a", 0, 60), scene("b", 60, 120)] }));
    expect(frames(p)).toEqual([["a", "pose", 36], ["b", "start", 60], ["b", "pose", 96]]);
    expect(p[1]!.arrows).toEqual([{ name: "logo", from: near(100, 960), to: near(900, 960) }]);
  });
});

describe("the poses of a scene", () => {
  /** One scene of so many seconds at 30 fps, with a rect that crosses the frame during all of it. */
  const lasting = (seconds: number, over: Partial<Timeline> = {}): Timeline => {
    const end = Math.round(seconds * 30);
    return timeline([rect("m", { end, tracks: { posX: ramp(0, 1080, 0, end) } })], { duration: end, scenes: [scene("s", 0, end)], ...over });
  };
  const poses = (t: Timeline): number[] => boardPanels(t).filter((x) => x.label === "pose").map((x) => x.frame);

  test("one for each 2.5 seconds, five at most, each in its own stretch of the scene", () => {
    expect([0.1, 1, 2.5, 3.5, 5, 7.5, 10, 12.5, 60].map((s) => poses(lasting(s)).length)).toEqual([1, 1, 1, 1, 2, 3, 4, 5, 5]);
    // While everything goes on moving alike, each is at 60% of its stretch.
    expect(poses(lasting(5))).toEqual([45, 120]);
    expect(poses(lasting(10))).toEqual([45, 120, 195, 270]);
    expect(labels(boardPanels(lasting(12.5)))).toEqual(["start", "pose", "pose", "pose", "pose", "pose", "end"]);
    // The length counts in seconds, not in frames.
    expect(poses(lasting(5, { fps: 60 }))).toHaveLength(1);
  });

  test("a pose is the calmest frame near where it would fall", () => {
    // On its way over 60% of the scene, from frame 30 to 38: the nearest frame at which it rests is the one where it has arrived.
    expect(poses(solo([rect("m", { tracks: { posX: ramp(200, 800, 30, 38) } })]))).toEqual([38]);
    // Or the one before it leaves, when that is nearer.
    expect(poses(solo([rect("m", { tracks: { posX: ramp(200, 800, 34, 58) } })]))).toEqual([34]);
    // Two are moving until 40 and one goes on: one on its way is calmer than two.
    expect(poses(solo([rect("a", { tracks: { posX: ramp(200, 800, 0, 40) } }), rect("b", { tracks: { posX: ramp(200, 800, 0, 59) } })]))).toEqual([40]);
    // Only in the middle part of the scene: what is calm near its ends is on the start and the end panel.
    expect(poses(solo([rect("m", { tracks: { posX: ramp(200, 800, 5, 56) } })]))).toEqual([36]);
    // In each stretch of a long scene by itself.
    const steps = { keys: [{ f: 0, v: 0 }, { f: 42, v: 0 }, { f: 48, v: 500, ease: LINEAR }, { f: 110, v: 500 }, { f: 125, v: 900, ease: LINEAR }] };
    expect(poses(timeline([rect("m", { end: 150, tracks: { posX: steps } })], { duration: 150, scenes: [scene("s", 0, 150)] }))).toEqual([48, 125]);
  });

  test("the camera, a group and the grade are things on their way too; what is over, or not there yet, is not", () => {
    const busy = ramp(1, 1.5, 30, 38);
    expect(poses(solo([rect("r")], camera({ zoom: busy })))).toEqual([38]);
    expect(poses(solo([group("g", { tracks: { posX: ramp(0, 500, 30, 38) } }), rect("kid", { parent: "g" })]))).toEqual([38]);
    expect(poses(solo([rect("r")], { finish: { exposure: ramp(0, -4, 30, 38) } }))).toEqual([38]);
    expect(poses(solo([rect("r"), rect("gone", { end: 30, tracks: { posX: ramp(0, 500, 20, 50) } }), rect("late", { start: 44, tracks: { posX: ramp(0, 500, 30, 50) } })]))).toEqual([36]);
    // A cut is not a way: nothing is between its two places.
    expect(poses(solo([rect("r", { tracks: { posX: { keys: [{ f: 0, v: 100 }, { f: 36, v: 800, ease: HOLD }] } } })]))).toEqual([36]);
  });

  test("a spring has arrived when it no longer swings, not when it first passes its end", () => {
    const [at] = poses(solo([rect("m", { tracks: { posX: { keys: [{ f: 0, v: 200 }, { f: 48, v: 800, ease: EASINGS["spring.default"]! }] } } })]));
    const value = (f: number): number => evalTrack({ keys: [{ f: 0, v: 200 }, { f: 48, v: 800, ease: EASINGS["spring.default"]! }] }, f, 0);
    for (let f = at!; f < 60; f++) expect(Math.abs(value(f) - 800), `frame ${f}`).toBeLessThan(0.03 * 600);
  });

  test("a pose that looks the same as the panel before it is left out", () => {
    // Ten seconds, four poses, and all that happens is over after two seconds.
    const early = timeline([rect("m", { end: 300, tracks: { posX: ramp(200, 800, 0, 40) } })], { duration: 300, scenes: [scene("s", 0, 300)] });
    expect(frames(boardPanels(early))).toEqual([["s", "start", 0], ["s", "pose", 45]]);
    // What happens later is still on the board, and its arrow runs from the panel before it.
    const late = timeline([rect("m", { end: 300, tracks: { posX: ramp(200, 800, 200, 220) } })], { duration: 300, scenes: [scene("s", 0, 300)] });
    expect(frames(boardPanels(late))).toEqual([["s", "pose", 45], ["s", "pose", 270]]);
    expect(boardPanels(late).map((x) => x.arrows)).toEqual([[{ name: "m", from: near(200, 960), to: near(800, 960) }], []]);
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
      expect(p[0]).toMatchObject({ index: 0, arrows: [], camera: [] });
    }
    // Even a camera on the move has nowhere to go in one frame.
    const zooming = timeline([rect("r", { start: 10, end: 11 })], { scenes: [scene("s", 10, 11)], ...camera({ zoom: ramp(1, 2, 0, 30) }) });
    expect(boardPanels(zooming)).toMatchObject([{ frame: 10, label: "pose", camera: [] }]);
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
      for (const length of [...Array.from({ length: 40 }, (_, i) => i + 1), 76, 151, 299, 1000]) {
        const p = boardPanels(moving(start, length));
        const at = p.map((x) => x.frame);
        expect(at.every((f) => Number.isInteger(f) && f >= start && f < start + length), `${start}+${length}`).toBe(true);
        expect(at, `${start}+${length}`).toEqual([...new Set(at)].sort((a, b) => a - b));
        expect(labels(p).join(), `${start}+${length}`).toMatch(/^(start,)?pose(,pose){0,4}(,end)?$/);
      }
    }
  });
});

describe("a scene that begins while the one before is still there", () => {
  /** Two scenes of two seconds at ten frames a second, the second of which begins in the last half second of the first. */
  const cut = (inA: string[], inB: string[], transition = "wipe 5f", more: string[] = []): Timeline => compileOk(
    ['project "t" 1000x1000 @10', "scene a for 2s:", ...inA.map((l) => `  ${l}`), `scene b for 2s transition ${transition}:`, ...inB.map((l) => `  ${l}`), ...more, ""].join("\n"));
  const moves = (id: string): string[] => [`rect 100 100:  #${id}`, "  pos 100px 500px -> 900px 500px ease linear over 2s"];

  test("has no panel of the time in which one goes over into the other, and says on its first how it does", () => {
    const p = boardPanels(cut(moves("box"), moves("dot")));
    // The first ends on frame 20, and the second is on from frame 15 to 35.
    expect(frames(p)).toEqual([["a", "start", 0], ["a", "pose", 9], ["a", "end", 14], ["b", "start", 20], ["b", "pose", 29], ["b", "end", 34]]);
    expect(p.map(({ transition }) => transition)).toEqual([null, null, null, { name: "wipe", time: "0.50s" }, null, null]);
    expect(p[3]!.caption.time).toBe("1.50s – 3.50s");
  });

  test("has only what is its own, and what stands outside of both", () => {
    const p = boardPanels(cut([...moves("box"), 'text "first"'], ['text "second"', ...moves("dot")], "fade 5f", ['text "always" at 0s for 3.5s:', "  pos 500px 50px"]));
    const moving = (scene: string): string[] => [...new Set(p.filter((panel) => panel.scene === scene).flatMap(({ arrows, also }) => [...arrows.map(({ name }) => name!), ...also.names]))];
    expect([moving("a"), moving("b")]).toEqual([["box"], ["dot"]]);
    expect([p[0]!, p.at(-1)!].map(({ caption }) => caption.texts)).toEqual([["first", "always"], ["second", "always"]]);
  });

  test("shows under its first panel what has moved until then, where it is seen on that panel", () => {
    // The camera has come twice as near by then, and what the box comes from is twice as far from the middle.
    const own = boardPanels(cut(["rect 9 9"], ["zoom 100% -> 200% ease linear over 0.5s", "rect 100 100:  #box", "  pos 300px 500px -> 700px 500px ease arrive over 0.6s", "rect 9 9:  #dot", "  in fade 0.2s"], "fade 5f")).find(({ transition }) => transition !== null)!;
    expect(own.frame).toBeGreaterThanOrEqual(20);
    expect(own.arrows).toEqual([{ name: "box", from: near(100, 500), to: near(900, 500) }]);
    expect(own.changes).toEqual(["dot: in fade"]);
  });

  test("has one panel when it is nothing but transitions, on the frame that has most of it", () => {
    const three = (length: string, comes: string, goes: string): [string, string, number][] => frames(boardPanels(compileOk([
      'project "t" 1000x1000 @10', "scene a for 2s:", "  rect 9 9", `scene b for ${length} transition fade ${comes}:`, "  rect 9 9", `scene c for 2s transition fade ${goes}:`, "  rect 9 9", ""].join("\n")))).filter(([scene]) => scene === "b");
    // It begins on frame 14 or 16, and is over on 24 or 26.
    expect(three("10f", "6f", "4f")).toEqual([["b", "pose", 19]]);
    expect(three("10f", "4f", "6f")).toEqual([["b", "pose", 20]]);
    expect(three("10f", "5f", "5f")).toEqual([["b", "pose", 19]]);
    expect(three("11f", "6f", "4f")).toEqual([["b", "pose", 20]]);
  });

  test("is a piece with motion", () => {
    expect(hasMotion(compileOk('project "t" 100x100 @10\nscene a for 1s:\n  bg red\nscene b for 1s:\n  bg blue\n'))).toBe(false);
    expect(hasMotion(compileOk('project "t" 100x100 @10\nscene a for 1s:\n  bg red\nscene b for 1s transition fade 2f:\n  bg blue\n'))).toBe(true);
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
    expect(boardPanels(timeline([], { scenes: [scene("bare", 0, 60)] }))).toMatchObject([{ frame: 36, arrows: [], camera: [] }]);
  });
});

// ---------------------------------------------------------------------------
// Arrows
// ---------------------------------------------------------------------------

describe("arrows", () => {
  /** Every arrow of a board. Moves that are over by frame 30 are over by the pose frame, 36, and have one arrow. */
  const arrows = (t: Timeline): Panel["arrows"] => arrowsOf(boardPanels(t));

  test("an arrow needs a move of more than 4% of the frame's diagonal", () => {
    // 4% of the 2202.9 px diagonal is 88.1 px.
    expect(arrows(solo([rect("m", { tracks: { posX: ramp(200, 288, 0, 30) } })]))).toEqual([]);
    expect(arrows(solo([rect("m", { tracks: { posX: ramp(200, 289, 0, 30) } })]))).toEqual([{ name: "m", from: near(200, 960), to: near(289, 960) }]);
    // The distance is the straight line: 70 px across and 70 px down is 99 px.
    expect(arrows(solo([rect("m", { tracks: { posY: ramp(960, 1030, 0, 30) } })]))).toEqual([]);
    expect(arrows(solo([rect("m", { tracks: { posX: ramp(200, 270, 0, 30), posY: ramp(960, 1030, 0, 30) } })])))
      .toEqual([{ name: "m", from: near(200, 960), to: near(270, 1030) }]);
    // On a small frame the same 89 px is far.
    expect(arrows(solo([rect("m", { tracks: { posX: ramp(20, 45, 0, 30) } })], { width: 320, height: 180 }))).toEqual([{ name: "m", from: near(20, 90), to: near(45, 90) }]);
  });

  test("arrows are in source order, one for each layer that moves", () => {
    const t = solo([
      rect("near", { tracks: { posX: ramp(100, 900, 0, 30), posZ: key(-300) } }),
      rect("stays"),
      rect("far", { tracks: { posY: ramp(300, 1500, 0, 30), posZ: key(900) } }),
      rect("mid", { tracks: { posX: ramp(900, 100, 0, 30) } }),
    ]);
    // Drawn far to near, but listed as written.
    expect(arrows(t).map((a) => a.name)).toEqual(["near", "far", "mid"]);
  });

  test("the arrow runs between the middles of the layer's box, wherever its anchor puts it", () => {
    for (const [anchorX, anchorY] of [[0, 0], [0.5, 0.5], [1, 1], [0.25, 2]] as const) {
      const t = solo([rect("r", { anchorX, anchorY, tracks: { posX: ramp(200, 800, 0, 30), posY: key(500), scaleX: key(2) } })]);
      const [x, y] = [(0.5 - anchorX) * 400, 500 + (0.5 - anchorY) * 100];
      expect(arrows(t), `${anchorX} ${anchorY}`).toEqual([{ name: "r", from: near(200 + x, y), to: near(800 + x, y) }]);
    }
  });

  test("a layer that swings about a point far outside its box travels, though its position stays", () => {
    // Anchored three widths to its left: a quarter turn takes it from the right of the centre to below it.
    const p = boardPanels(solo([rect("arm", { anchorX: -3, tracks: { rotate: ramp(0, 90, 0, 30) } })]));
    expect(arrowsOf(p)).toEqual([{ name: "arm", from: near(540 + 700, 960), to: near(540, 960 + 700) }]);
  });

  test("a text and an image get arrows like a shape", () => {
    expect(arrows(solo([text("t", "Go", { tracks: { posY: ramp(400, 1400, 0, 30) } })]))).toEqual([{ name: "t", from: near(540, 400), to: near(540, 1400) }]);
    const sources = { pic: { id: "pic", kind: "image" as const, path: "p.png", duration: 0, width: 640, height: 480 } };
    const image = rect("i", { kind: "image", shape: null, fill: null, source: "pic", anchorX: 0, anchorY: 1, tracks: { posX: ramp(100, 700, 0, 30) } });
    expect(arrows(solo([image], { sources }))).toEqual([{ name: "i", from: near(420, 720), to: near(1020, 720) }]);
    // A missing source has no box at all: its middle is its position.
    expect(arrows(solo([{ ...image, source: "gone" }], { sources }))).toEqual([{ name: "i", from: near(100, 960), to: near(700, 960) }]);
  });

  test("the arrow is where the layer is seen: a far layer moves less on screen", () => {
    // At depth 1500 the camera is twice as far away, so everything is half as far from the centre.
    const t = solo([rect("deep", { tracks: { posX: ramp(0, 1080, 0, 30), posY: key(0), posZ: key(1500) } })]);
    expect(arrows(t)).toEqual([{ name: "deep", from: near(270, 480), to: near(810, 480) }]);
    // A move straight away from the camera, off the centre line, is seen as a move toward the centre.
    const away = solo([rect("sink", { tracks: { posX: key(140), posZ: ramp(0, 1500, 0, 30) } })]);
    expect(arrows(away)).toEqual([{ name: "sink", from: near(140, 960), to: near(340, 960) }]);
  });

  test("a scene's origin is part of where its layers are", () => {
    const t = timeline([rect("r", { tracks: { posX: ramp(200, 800, 0, 30) } })], {
      scenes: [scene("s", 0, 60, { origin: [2000, 300, 0] })], ...camera({ lookX: key(2540), lookY: key(1260) }),
    });
    expect(arrows(t)).toEqual([{ name: "r", from: near(200, 960), to: near(800, 960) }]);
  });

  test("an arrow may start or end outside the frame", () => {
    const t = solo([rect("in", { tracks: { posX: ramp(-400, 540, 0, 30) } }), rect("out", { tracks: { posY: ramp(960, 2400, 0, 30) } })]);
    expect(arrows(t)).toEqual([{ name: "in", from: near(-400, 960), to: near(540, 960) }, { name: "out", from: near(540, 960), to: near(540, 2400) }]);
  });

  test("ends are rounded to a hundredth of a pixel", () => {
    const t = solo([rect("m", { tracks: { posX: ramp(100, 100 + 1000 / 3, 0, 30), posY: key(1000 / 7) } })]);
    expect(arrows(t)).toEqual([{ name: "m", from: [100, 142.86], to: [433.33, 142.86] }]);
  });

  describe("what comes and goes", () => {
    test("a layer that comes in before the next panel has an arrow from where it first is", () => {
      const p = boardPanels(solo([rect("base"), rect("late", { start: 12, tracks: { posX: ramp(100, 900, 12, 30) } })]));
      expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36]]);
      expect(p[0]!.arrows).toEqual([{ name: "late", from: near(100, 960), to: near(900, 960) }]);
    });

    test("one that pops up in its place has none", () => {
      for (const tracks of [{ posX: key(900) }, { posX: key(900), opacity: ramp(0, 1, 12, 20) }, { posX: key(900), scaleX: ramp(0, 1, 12, 20), scaleY: ramp(0, 1, 12, 20) }] as Tracks[]) {
        const p = boardPanels(solo([rect("base"), rect("late", { start: 12, tracks })]));
        expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36]]);
        expect(arrowsOf(p)).toEqual([]);
      }
    });

    test("one that leaves has one to where it last is", () => {
      const p = boardPanels(solo([rect("base"), rect("early", { end: 31, tracks: { posX: ramp(100, 900, 0, 30) } })]));
      expect(frames(p)).toEqual([["s", "start", 0], ["s", "pose", 36]]);
      expect(p[0]!.arrows).toEqual([{ name: "early", from: near(100, 960), to: near(900, 960) }]);
    });

    test("one that cannot be seen is not there: its way counts from where it shows to where it no longer does", () => {
      // It starts at 100, and has a tenth of its opacity when it is a tenth of the way along.
      const p = boardPanels(solo([rect("base"), rect("fades", { tracks: { posX: ramp(0, 1000, 0, 30), opacity: ramp(0, 1, 0, 30) } })]));
      expect(p[0]!.arrows).toEqual([{ name: "fades", from: near(100, 960), to: near(1000, 960) }]);
      expect(arrows(solo([rect("base"), rect("clear", { tracks: { posX: ramp(0, 1000, 0, 30), opacity: key(0.05) } })]))).toEqual([]);
      // The life and the opacity of the groups around it count like its own.
      const inside = (over: Partial<Layer>): Panel["arrows"] => arrows(solo([rect("base"), group("g", over), rect("kid", { parent: "g", tracks: { posX: ramp(0, 600, 0, 30) } })]));
      expect(inside({ tracks: { opacity: key(0) } })).toEqual([]);
      expect(inside({ end: 16 })).toEqual([{ name: "g", from: near(540, 960), to: near(840, 960) }]);
    });

    test("one that comes and goes between two panels has its whole way", () => {
      const p = boardPanels(solo([rect("base"), rect("moves", { tracks: { posX: ramp(300, 700, 0, 30) } }), rect("dash", { start: 5, end: 26, tracks: { posY: ramp(100, 1700, 5, 25) } })]));
      expect(p[0]!.arrows).toContainEqual({ name: "dash", from: near(540, 100), to: near(540, 1700) });
    });
  });

  describe("what moves together has one arrow", () => {
    const slide = { posX: ramp(200, 800, 0, 30) };

    test("a group whose parts all go the same way: from their middle to their middle, by the group's name", () => {
      const t = solo([
        group("g", { tracks: slide }),
        rect("a", { parent: "g", tracks: { posX: key(-100), posY: key(-200) } }),
        rect("b", { parent: "g", tracks: { posX: key(300), posY: key(100) } }),
      ]);
      // The two boxes reach from -200 to 400 across and from -250 to 150 down.
      expect(arrows(t)).toEqual([{ name: "g", from: near(300, 910), to: near(900, 910) }]);
      // One part is enough.
      expect(arrows(solo([group("g", { tracks: slide }), rect("kid", { parent: "g", tracks: { posX: key(100), posY: key(-200) } })])))
        .toEqual([{ name: "g", from: near(300, 760), to: near(900, 760) }]);
      // It is the way that counts, not who has it written: here each part has its own.
      expect(arrows(solo([group("g"), ...["a", "b", "c"].map((id, i) => rect(id, { parent: "g", tracks: { ...slide, posY: key(i * 200) } }))])))
        .toEqual([{ name: "g", from: near(740, 1160), to: near(1340, 1160) }]);
    });

    test("a group in a group: the outermost that moves as one", () => {
      const nested = solo([
        group("outer", { tracks: { posX: ramp(100, 500, 0, 30) } }),
        group("inner", { parent: "outer", tracks: { posY: ramp(0, 300, 0, 30) } }),
        rect("leaf", { parent: "inner", tracks: { posX: key(50) } }),
      ]);
      expect(arrows(nested)).toEqual([{ name: "outer", from: near(150, 960), to: near(550, 1260) }]);
      const inner = solo([group("page"), rect("still", { parent: "page", tracks: { posY: key(-600) } }), group("row", { parent: "page", tracks: slide }), rect("x", { parent: "row" }), rect("y", { parent: "row", tracks: { posX: key(200) } })]);
      expect(arrows(inner)).toEqual([{ name: "row", from: near(840, 960), to: near(1440, 960) }]);
    });

    test("parts that go different ways have an arrow each", () => {
      const t = solo([
        group("burst"),
        rect("up", { parent: "burst", tracks: { posY: ramp(0, -400, 0, 30) } }),
        rect("down", { parent: "burst", tracks: { posY: ramp(0, 400, 0, 30) } }),
        rect("rests", { parent: "burst" }),
      ]);
      expect(arrows(t)).toEqual([{ name: "up", from: near(540, 960), to: near(540, 560) }, { name: "down", from: near(540, 960), to: near(540, 1360) }]);
    });

    test("a group that moves, with a part that moves in it: one arrow for the group and one for the part", () => {
      const t = solo([
        group("card", { tracks: slide }),
        ...["a", "b", "c"].map((id, i) => rect(id, { parent: "card", tracks: { posY: key(i * 100) } })),
        rect("lid", { parent: "card", tracks: { posY: ramp(-200, -700, 0, 30) } }),
      ]);
      expect(arrows(t)).toEqual([{ name: "card", from: near(200, 1060), to: near(800, 1060) }, { name: "lid", from: near(200, 760), to: near(800, 260) }]);
    });

    test("a group that grows or tilts in its place carries its parts along: they have no arrows", () => {
      const parts = [rect("a", { parent: "g", tracks: { posX: key(-300) } }), rect("b", { parent: "g", tracks: { posX: key(300) } }), text("c", "words", { parent: "g", tracks: { posY: key(400), posZ: key(-200) } })];
      for (const tracks of [{ scaleX: ramp(0, 1, 0, 30), scaleY: ramp(0, 1, 0, 30) }, { rotate: ramp(0, 40, 0, 30) }, { tiltX: ramp(0, 60, 0, 30) }] as Tracks[]) {
        expect(arrows(solo([group("g", { tracks }), ...parts])), Object.keys(tracks).join()).toEqual([]);
      }
    });

    test("two things on the same way share an arrow with both names; parts without a name share one without", () => {
      const both = solo([rect("card", { tracks: slide }), rect("shade", { tracks: { ...slide, posY: key(970) } }), rect("s/3", { tracks: slide })]);
      expect(arrows(both)).toEqual([{ name: "card, shade", from: near(200, 960), to: near(800, 960) }]);
      const letters = solo([group("word"), rect("plate", { parent: "word", tracks: { posY: key(300) } }),
        ...[0, 1, 2].map((i) => rect(`s/${i}`, { parent: "word", tracks: { posX: key(i * 200 - 200), posY: ramp(200, 0, i, 26 + i) } }))]);
      expect(arrows(letters)).toEqual([{ name: null, from: near(540, 1160), to: near(540, 960) }]);
    });

    test("a loop of parents ends", () => {
      const cycle = solo([rect("a", { parent: "b", tracks: slide }), text("b", "loop", { parent: "a" }), rect("ok", { tracks: slide })]);
      expect(arrows(cycle)).toEqual([{ name: "ok", from: near(200, 960), to: near(800, 960) }]);
    });
  });

  describe("what an arrow is called", () => {
    const named = (layer: Layer, over: Partial<Timeline> = {}): (string | null)[] => arrows(solo([{ ...layer, tracks: { posX: ramp(200, 800, 0, 30) } }], over)).map((a) => a.name);
    const sources = { pic: { id: "pic", kind: "image" as const, path: "assets/deep/portrait.png", duration: 0, width: 640, height: 480 } };
    const image = (id: string): Layer => rect(id, { kind: "image", shape: null, fill: null, source: "pic" });

    test("the author's name; without one a text's words, an image's file, and nothing else", () => {
      expect(named(rect("hero"))).toEqual(["hero"]);
      expect(named(text("title", "Halo"))).toEqual(["title"]);
      expect(named(rect("top/56"))).toEqual([null]);
      expect(named(text("s/2", "Halo"))).toEqual(['"Halo"']);
      expect(named(text("s/2", " two\n lines "))).toEqual(['"two lines"']);
      expect(named(image("s/4"), { sources })).toEqual(["portrait.png"]);
      expect(named(image("s/4"))).toEqual([null]);
    });

    test("a drawing is called as it was declared, unless the author names it here", () => {
      const drawn = (header: string): (string | null)[] => {
        const text = `project "p" 1080x1920 @30\nsvg badge = "badge.svg"\nscene s for 2s:\n  svg badge 200:${header}\n    pos 200px 960px -> 800px 960px over 30f\n`;
        return arrows(compileOk(text, { drawings: { "badge.svg": '<svg viewBox="0 0 24 24"><path d="M0 0H9V9Z"/><path d="M9 9H20V20Z"/></svg>' } })).map((a) => a.name);
      };
      expect(drawn("")).toEqual(["badge"]);
      expect(drawn("  #mark")).toEqual(["mark"]);
    });

    test("long words are cut", () => {
      const [name] = named(text("s/2", "the quick brown fox jumps over the lazy dog"));
      expect(name).toMatch(/^"the quick .*…"$/);
      expect(name!.length).toBeLessThanOrEqual(24);
    });
  });

  describe("six at most", () => {
    /** Ten rects on rows of their own, each going a little further than the one before. */
    const many = (id: (i: number) => string): Timeline => solo(Array.from({ length: 10 }, (_, i) => rect(id(i), { tracks: { posX: ramp(100, 300 + i * 50, 0, 30), posY: key(100 + i * 180) } })));

    test("the longest, in source order; the others are named", () => {
      const [first] = boardPanels(many((i) => `m${i}`));
      expect(first!.arrows.map((a) => a.name)).toEqual(["m4", "m5", "m6", "m7", "m8", "m9"]);
      expect(first!.also).toEqual({ names: ["m3", "m2", "m1", "m0"], more: 0 });
    });

    test("what the author named comes before what has no name, however short its way", () => {
      const [first] = boardPanels(many((i) => (i < 4 ? `m${i}` : `s/${i}`)));
      expect(first!.arrows.map((a) => a.name)).toEqual(["m0", "m1", "m2", "m3", null, null]);
      // Those without a name are counted.
      expect(first!.also).toEqual({ names: [], more: 4 });
    });

    describe("copies", () => {
      const panels = (body: string): Panel[] => {
        const { timeline, diagnostics } = compile(inputOf(`project "t" 1080x1920 @30\nscene s for 2s:\n${body.split("\n").map((l) => `  ${l}`).join("\n")}\n`));
        expect(diagnostics.map(formatDiagnostic)).toEqual([]);
        return boardPanels(timeline!);
      };
      const said = (p: Panel[]): (string | null)[] => arrowsOf(p).map((a) => a.name);

      test("that go the same way share one arrow, from their middle, by the loop's name", () => {
        const p = panels("repeat 30:  #dot\n  pos (15px + $i * 30px) 200px -> (15px + $i * 30px) 1200px over 1s\n  ellipse 20 20");
        const [arrow] = arrowsOf(p);
        expect(arrowsOf(p)).toHaveLength(1);
        expect(arrow!.name).toBe("dot");
        expect(arrow!.from[0]).toBeCloseTo(450, 0);
        expect(arrow!.to[1]).toBeGreaterThan(1100);
        expect(p.flatMap((x) => [...x.also.names, x.also.more])).toEqual(p.map(() => 0));
      });
      test("that go apart have an arrow each, as many as there is room for, and the name once", () => {
        const p = panels("repeat 12:  #dot\n  pos 540px 960px -> (540px + 400px * cos($i * 30deg)) (960px + 400px * sin($i * 30deg)) over 1s\n  ellipse 20 20");
        expect(said(p)).toEqual(["dot", null, null, null, null, null]);
        expect(p[0]!.also).toEqual({ names: [], more: 0 });
      });
      test("without a name have none, and what is named inside goes by that name", () => {
        const move = "pos 100px 200px -> 100px 1200px over 1s";
        expect(said(panels(`repeat 8:\n  ${move}\n  ellipse 20 20`))).toEqual([null]);
        expect(said(panels(`repeat 8:\n  pos ($i * 100px) 0px\n  ellipse 20 20:  #ball\n    ${move}`))).toEqual(["ball"]);
        expect(said(panels(`repeat 8:  #row\n  pos ($i * 100px) 0px\n  ellipse 20 20:  #ball\n    ${move}`))).toEqual(["row"]);
      });
      test("that go apart leave a place for what else moves", () => {
        const p = panels("repeat 12:  #dot\n  pos 540px 960px -> (540px + 400px * cos($i * 30deg)) (960px + 400px * sin($i * 30deg)) over 1s\n  ellipse 20 20\nrect 90 90:  #slab\n  pos 100px 1800px -> 250px 1800px over 1s");
        expect(said(p)).toEqual(["dot", null, null, null, null, "slab"]);
      });
      test("that turn alike have one turn", () => {
        const p = panels("repeat 5:  #tile\n  pos (100px + $i * 200px) 960px\n  rotate 0deg -> 180deg over 1s\n  rect 90 90");
        expect(p[0]!.turns.map((t) => [t.name, t.degrees])).toEqual([["tile", 180]]);
      });
    });

    test("an arrow that never comes into the picture takes no place: it is named when the thing is seen at all", () => {
      const t = solo([
        rect("in", { tracks: { posX: ramp(200, 800, 0, 30) } }),
        // Beside the frame of the first panel, and in it by the second, when the camera has gone there.
        rect("found", { tracks: { posX: key(1800), posY: ramp(300, 900, 0, 30) } }),
        rect("never", { tracks: { posX: key(-3000), posY: ramp(300, 900, 0, 30) } }),
      ], camera({ lookX: ramp(540, 1700, 0, 30) }));
      const [first] = boardPanels(t);
      expect(first!.arrows.map((a) => a.name)).toEqual(["in"]);
      expect(first!.also).toEqual({ names: ["found"], more: 0 });
    });
  });

  describe("when the camera moves", () => {
    test("a still layer has no arrow, whatever the camera does", () => {
      const still = [backdrop("bg"), rect("still"), rect("low", { tracks: { posY: key(1500), posZ: key(-300) } })];
      for (const tracks of [{ lookX: ramp(540, 840, 0, 59) }, { zoom: ramp(1, 2, 0, 59) }, { yaw: ramp(0, 40, 0, 59) }, { roll: ramp(0, 90, 0, 59) }, { pitch: ramp(0, 50, 0, 59), lookZ: ramp(0, 900, 0, 59) }] as Tracks[]) {
        const p = boardPanels(solo(still, camera(tracks)));
        expect(labels(p), Object.keys(tracks).join()).toEqual(["start", "pose", "end"]);
        expect(arrowsOf(p), Object.keys(tracks).join()).toEqual([]);
        expect(p.flatMap((x) => x.also.names), Object.keys(tracks).join()).toEqual([]);
        expect(p.map((x) => x.camera.length > 0), Object.keys(tracks).join()).toEqual([true, true, false]);
      }
    });

    test("a layer the camera follows moves all the same, and has its arrow", () => {
      const t = solo([rect("base"), rect("hero", { tracks: { posX: ramp(540, 840, 0, 30) } })], camera({ lookX: ramp(540, 840, 0, 30) }));
      const p = boardPanels(t);
      expect(p[0]!.arrows).toEqual([{ name: "hero", from: near(540, 960), to: near(840, 960) }]);
      expect(p[0]!.camera).toEqual(["pans right"]);
    });

    test("both ends are seen by the camera of the panel the arrow is on", () => {
      // The camera pushes in to twice the size meanwhile: on the first panel nothing of that shows.
      const t = solo([rect("m", { tracks: { posX: thereAndBack(440, 740, 0, 30, 59) } })], camera({ zoom: ramp(1, 2, 0, 30) }));
      const p = boardPanels(t);
      expect(p[0]!.arrows).toEqual([{ name: "m", from: near(440, 960), to: near(740, 960) }]);
      // On the second, 200 px from the middle of the picture are 400.
      const [back] = p.at(-2)!.arrows;
      expect(back!.to).toEqual(near(340, 960));
    });

    describe("what ignores it", () => {
      const zoom = camera({ zoom: ramp(1, 2, 0, 59) });
      const away = camera({ lookX: ramp(3000, 4000, 0, 59) });
      const moves = { posX: thereAndBack(440, 740, 0, 30, 59) };

      test("is where it is, and no reason for a panel", () => {
        expect(labels(boardPanels(solo([rect("mark", { fixed: true, tracks: { posX: key(140) } })], zoom)))).toEqual(["pose"]);
        // Beside something that the camera sees, the panels are of that, and it has no arrow on them.
        const p = boardPanels(solo([rect("side", { tracks: { posX: key(140) } }), rect("mark", { fixed: true, tracks: { posX: key(140) } })], zoom));
        expect(labels(p)).toEqual(["start", "pose", "end"]);
        expect(arrowsOf(p)).toEqual([]);
      });

      test("goes its own way, as large as it is without a camera", () => {
        for (const all of [zoom, away]) {
          const p = boardPanels(solo([rect("base"), rect("mark", { fixed: true, tracks: moves })], all));
          expect(arrowsOf(p)).toEqual([{ name: "mark", from: near(440, 960), to: near(740, 960) }, { name: "mark", from: near(740, 960), to: near(440, 960) }]);
        }
      });

      test("does so in a scene that is somewhere else, and in a group", () => {
        const scenes = { scenes: [scene("s", 0, 60, { origin: [2000, 300, 0] })], ...camera({ lookX: key(2540), lookY: key(1260), zoom: ramp(1, 2, 0, 59) }) };
        const goes = { name: "mark", from: near(440, 960), to: near(740, 960) };
        expect(arrowsOf(boardPanels(timeline([rect("mark", { fixed: true, tracks: moves })], { duration: 60, ...scenes })))[0]).toEqual(goes);
        // The group says nothing of the camera, and all that is in it ignores that.
        const inGroup = [group("mark", { tracks: moves }), rect("a", { parent: "mark", fixed: true }), rect("b", { parent: "mark", fixed: true, tracks: { posX: key(90) } })];
        const [arrow] = arrowsOf(boardPanels(timeline(inGroup, { duration: 60, ...scenes })));
        expect([arrow!.name, arrow!.to[0] - arrow!.from[0], arrow!.to[1] - arrow!.from[1]]).toEqual(["mark", expect.closeTo(300, 2), expect.closeTo(0, 2)]);
        expect(arrow!.from).toEqual(near(485, 960));
      });

      test("has its words among those of the scene when the camera looks somewhere else", () => {
        const words = (fixed: boolean): string[] => boardPanels(solo([text("t", "Halo", { fixed })], away))[0]!.caption.texts;
        expect([words(true), words(false)]).toEqual([["Halo"], []]);
      });
    });
  });

  describe("layers that cannot be placed", () => {
    // With a 50 mm lens on a 1080 px frame the camera stands at z = -1500.
    const finite = (p: Panel[]): boolean => numbers(p).every(Number.isFinite);

    test("behind the camera at the end, at the start, or throughout: no arrow", () => {
      const cases: Tracks[] = [
        { posX: ramp(100, 900, 0, 30), posZ: ramp(0, -3000, 0, 30) },
        { posX: ramp(100, 900, 0, 30), posZ: ramp(-3000, 0, 0, 30) },
        { posX: ramp(100, 900, 0, 30), posZ: key(-3000) },
        // Exactly in the camera's plane.
        { posX: ramp(100, 900, 0, 30), posZ: key(-1500) },
      ];
      for (const tracks of cases) {
        const p = boardPanels(solo([rect("ghost", { tracks }), rect("ok", { tracks: { posX: ramp(100, 900, 0, 30) } })]));
        expect(p[0]!.arrows.map((a) => a.name)).toEqual(["ok"]);
        expect(labels(p)).toEqual(["start", "pose"]);
        expect(finite(p)).toBe(true);
      }
    });

    test("a position too large to project, or not a number at all: no arrow, no throw, no NaN", () => {
      for (const bad of [1e308, -1e308, Infinity, -Infinity, Number.NaN]) {
        for (const tracks of [{ posX: ramp(100, bad, 0, 59) }, { posX: ramp(bad, 100, 0, 59) }, { posX: ramp(100, 900, 0, 59), posZ: key(bad) }, { posX: ramp(100, 900, 0, 59), scaleX: key(bad) }, { rotate: ramp(0, bad, 0, 59) }] as Tracks[]) {
          const t = solo([rect("wild", { tracks }), group("g", { tracks }), rect("in", { parent: "g" }), rect("ok", { tracks: { posX: ramp(100, 900, 0, 30) } }), text("words", "hi")]);
          let p: Panel[] = [];
          expect(() => { p = boardPanels(t); }, String(bad)).not.toThrow();
          expect(p.flatMap((x) => x.arrows).map((a) => a.name).filter((name) => name === "ok"), String(bad)).toEqual(["ok"]);
          expect(finite(p), String(bad)).toBe(true);
          // A number JSON cannot hold is written as null. The only nulls these panels may have are the intent and the transition that their scene has not.
          expect(JSON.stringify(p).replaceAll(/"(intent|transition)":null/g, "")).not.toContain("null");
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
        for (const tracks of [{ zoom }, { zoom, pitch: ramp(-500, 500, 0, 59), yaw: ramp(0, 720, 0, 59) }, { zoom, lookZ: ramp(-1e7, 1e7, 0, 59) }, { zoom, lookX: ramp(0, Infinity, 0, 59) }] as Tracks[]) {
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
// Turns
// ---------------------------------------------------------------------------

describe("panels and masks", () => {
  /** A panel in the language's sense: 400 x 200, white, in the middle of the frame. */
  const card = (id: string, over: Partial<Layer> = {}): Layer =>
    group(id, { shape: { kind: "rect", w: 400, h: 200, radius: 0 }, fill: { kind: "solid", color: [1, 1, 1, 1] }, clip: true, flat: true, ...over });
  const at = (x: number, y: number): Tracks => ({ posX: key(x), posY: key(y) });

  test("a panel that travels with what is in it is one arrow, by its name", () => {
    const layers = [card("card", { tracks: { posX: ramp(200, 800, 0, 59), posY: key(960) } }), rect("a", { parent: "card" }), text("b", "Halo", { parent: "card" })];
    expect(arrowsOf(boardPanels(solo(layers))).map((a) => a.name)).toEqual(["card", "card"]);
  });

  test("so is one with nothing in it, as long as it can be seen", () => {
    const tracks = { posX: ramp(200, 800, 0, 59), posY: key(960) };
    expect(arrowsOf(boardPanels(solo([card("card", { tracks })]))).map((a) => a.name)).toEqual(["card", "card"]);
    expect(arrowsOf(boardPanels(solo([card("card", { tracks, fill: null })])))).toEqual([]);
  });

  test("what moves in a panel that stands still has its own arrow", () => {
    const layers = [card("card", { tracks: at(540, 960), shape: { kind: "rect", w: 1000, h: 800, radius: 0 } }), rect("ball", { parent: "card", tracks: { posX: ramp(-300, 300, 0, 59) } })];
    expect(arrowsOf(boardPanels(solo(layers))).map((a) => a.name)).toEqual(["ball", "ball"]);
  });

  test("the arrow of a panel starts at the middle of its box, however far what is in it reaches", () => {
    const layers = [card("card", { tracks: { posX: ramp(300, 700, 0, 59), posY: key(500) } }), rect("wide", { parent: "card", tracks: at(900, 900) })];
    const { from, to } = arrowsOf(boardPanels(solo(layers)))[0]!;
    expect([from[1], to[1]]).toEqual([500, 500]);
    expect(from[0]).toBe(300);
  });

  test("words that a panel cuts off are not among those that can be read", () => {
    const words = (over: Partial<Layer>, x: number): string[] => boardPanels(solo([card("card", over), text("t", "Halo", { parent: "card", tracks: at(x, 0) })]))[0]!.caption.texts;
    expect(words({}, 0)).toEqual(["Halo"]);
    expect(words({}, 400)).toEqual([]);
    expect(words({ clip: false }, 400)).toEqual(["Halo"]);
    // A word that comes into the panel is read when it is there.
    const comes = [card("card"), text("t", "Halo", { parent: "card", tracks: { posX: ramp(400, 0, 0, 59) } })];
    expect(boardPanels(solo(comes))[0]!.caption.texts).toEqual(["Halo"]);
    // A tilted panel cuts too, and so does the one around it.
    expect(boardPanels(solo([card("card", { tracks: { tiltY: key(50) } }), group("g", { parent: "card" }), text("t", "Halo", { parent: "g", tracks: at(400, 0) })]))[0]!.caption.texts).toEqual([]);
  });

  test("a text in pieces is one text on the board, with an effect and without", () => {
    const boardOf = (words: string, ...lines: string[]): Panel[] => boardPanels(compileOk(['project "t" 1080x1920 @30', "scene s for 2s:", "  panel 600 300:", "    fill blue", `    text "${words}":  #t`, ...lines.map((line) => `      ${line}`), ""].join("\n")));
    const board = (...lines: string[]): Panel[] => boardOf("Halo *you*", ...lines, "em:", "  color red");
    for (const effect of [[], ["shadow black 10px 0px 4px"], ["blur 0px -> 20px"]]) {
      expect(board(...effect)[0]!.caption.texts, effect.join()).toEqual(["Halo you"]);
      expect(board(...effect, "pos 0px 400px").flatMap((p) => p.caption.texts), effect.join()).toEqual([]);
      const moving = board(...effect, "pos -200px 0px -> 200px 0px");
      expect(arrowsOf(moving).map((a) => a.name), effect.join()).toContain("t");
      expect(moving, effect.join()).toEqual(boardOf("Halo you", ...effect, "pos -200px 0px -> 200px 0px"));
    }
  });

  test("words that nobody has to read are not listed", () => {
    const listed = (...lines: string[]): string[] =>
      boardPanels(compileOk(['project "t" 1080x1920 @30', "scene s for 2s:", '  text "Halo"', '  text "page 481":', "    pos 200px 200px", ...lines.map((line) => `    ${line}`), ""].join("\n")))[0]!.caption.texts;
    expect([listed(), listed("decorative off"), listed("decorative on")]).toEqual([["Halo", "page 481"], ["Halo", "page 481"], ["Halo"]]);
  });
  test("words that something is cut to, or that are cut out of something, are read", () => {
    const layers = (invert: boolean) => [rect("plate", { mask: { layer: "t", invert } }), text("t", "Halo")];
    for (const invert of [false, true]) expect(boardPanels(solo(layers(invert)))[0]!.caption.texts).toEqual(["Halo"]);
  });

  test("a mask that travels has no arrow, and is a new picture all the same", () => {
    const layers = [rect("plate", { mask: { layer: "hole", invert: false } }), rect("hole", { tracks: { posX: ramp(200, 800, 0, 59) } })];
    const panels = boardPanels(solo(layers));
    expect(arrowsOf(panels)).toEqual([]);
    expect(labels(panels)).toEqual(["start", "pose", "end"]);
    expect(labels(boardPanels(solo([rect("plate", { mask: { layer: "hole", invert: false } }), rect("hole")])))).toEqual(["pose"]);
  });

  test("a move inside a panel is a new picture, however deep, and noise in one is not", () => {
    const deep = (x: Tracks[string]) => [card("a"), card("b", { parent: "a", fill: null }), group("g", { parent: "b", blend: "multiply" }), rect("ball", { parent: "g", tracks: { posX: x }, shape: { kind: "rect", w: 20, h: 20, radius: 0 } })];
    expect(labels(boardPanels(solo(deep(ramp(-80, 80, 0, 59)))))).toEqual(["start", "pose", "end"]);
    expect(labels(boardPanels(solo(deep(ramp(0, 0.5, 0, 59)))))).toEqual(["pose"]);
  });

  test("a panel that grows is a new picture", () => {
    expect(labels(boardPanels(solo([card("card", { tracks: { w: ramp(400, 800, 0, 59) } }), rect("a", { parent: "card" })])))).toEqual(["start", "pose", "end"]);
    expect(labels(boardPanels(solo([card("card", { tracks: { radius: ramp(0, 100, 0, 59) } }), rect("a", { parent: "card" })])))).toEqual(["start", "pose", "end"]);
  });
});

describe("turns", () => {
  const turns = (t: Timeline): Panel["turns"][] => boardPanels(t).map((x) => x.turns);
  const turned = (name: string | null, at: [number, number], degrees: number): unknown => ({ name, at, degrees, reach: expect.any(Number) });

  test("a thing that turns in its place has a turn about its middle, clockwise as a positive number", () => {
    const p = boardPanels(solo([rect("knob", { tracks: { posX: key(300), posY: key(500), rotate: ramp(0, 240, 0, 30) } })]));
    expect(p.map((x) => x.turns)).toEqual([[turned("knob", near(300, 500), 240)], []]);
    // From its middle to its corner: how large what turns is.
    expect(p[0]!.turns[0]!.reach).toBeCloseTo(Math.hypot(100, 50), 1);
    expect(arrowsOf(p)).toEqual([]);
    expect(turns(solo([rect("knob", { tracks: { rotate: ramp(90, 0, 0, 30) } })]))).toEqual([[turned("knob", near(540, 960), -90)], []]);
    // More than once round is what it says, not what is left over: though it looks as it did, its panel is the start, where that can be said.
    const reel = boardPanels(solo([rect("reel", { tracks: { rotate: ramp(0, 1080, 0, 30) } })]));
    expect(frames(reel)).toEqual([["s", "start", 0]]);
    expect(reel[0]!.turns).toEqual([turned("reel", near(540, 960), 1080)]);
  });

  test("the angle is the one until the next panel", () => {
    // Four degrees a frame, all through the scene.
    expect(turns(solo([rect("knob", { tracks: { rotate: ramp(0, 240, 0, 60) } })])).map((all) => all.map((x) => x.degrees))).toEqual([[144], [92], []]);
  });

  test("less than 45 degrees is no turn, and neither is a swing that comes back", () => {
    expect(turns(solo([rect("a", { tracks: { rotate: ramp(0, 44, 0, 30) } })])).flat()).toEqual([]);
    expect(turns(solo([rect("a", { tracks: { rotate: ramp(0, 45, 0, 30) } })])).flat()).toHaveLength(1);
    expect(turns(solo([rect("a", { tracks: { rotate: thereAndBack(0, 90, 0, 15, 30) } })])).flat()).toEqual([]);
  });

  test("a group that turns has one turn, by its name, and its parts have no arrows", () => {
    const dial = [
      group("dial", { tracks: { rotate: ramp(0, 180, 0, 30) } }),
      rect("s/1", { parent: "dial", tracks: { posY: key(-400) } }), rect("s/2", { parent: "dial", tracks: { posY: key(400) } }),
      text("s/3", "10", { parent: "dial", tracks: { posX: key(300) } }), text("s/4", "20", { parent: "dial", tracks: { posX: key(-300) } }),
    ];
    const p = boardPanels(solo(dial));
    expect(p[0]!.turns).toEqual([turned("dial", near(540, 960), 180)]);
    expect(arrowsOf(p)).toEqual([]);
    // A part that turns in it has its own, by the angle that is seen: both together.
    const more = boardPanels(solo([...dial, group("hand", { parent: "dial", tracks: { rotate: ramp(0, 90, 0, 30) } }), rect("s/5", { parent: "hand" })]));
    expect(more[0]!.turns.map((x) => [x.name, x.degrees])).toEqual([["dial", 180], ["hand", 270]]);
    // In a group that stands still, only what turns.
    const still = boardPanels(solo([group("clock"), rect("face", { parent: "clock" }), group("hand", { parent: "clock", tracks: { rotate: ramp(0, 90, 0, 30) } }), rect("s/5", { parent: "hand" }), rect("s/6", { parent: "hand" })]));
    expect(still[0]!.turns.map((x) => [x.name, x.degrees])).toEqual([["hand", 90]]);
  });

  test("a disc that looks the same however it is turned has none, alone or in a group; one with something on it has", () => {
    const spin = { rotate: ramp(0, 200, 0, 30) };
    const disc: Partial<Layer> = { shape: { kind: "ellipse", w: 300, h: 300 } };
    expect(turns(solo([rect("disc", { ...disc, tracks: spin })])).flat()).toEqual([]);
    expect(turns(solo([rect("egg", { shape: { kind: "ellipse", w: 300, h: 200 }, tracks: spin })])).flat()).toHaveLength(1);
    const ring = strokeOf([0, 0, 0, 1], 8, { dash: [4, 20] });
    expect(turns(solo([rect("ticks", { ...disc, stroke: ring, tracks: spin })])).flat()).toHaveLength(1);
    // The disc under a dial does not turn, and does not keep the rest from being a group that does.
    const wheel = solo([group("wheel"), rect("tyre", { ...disc, parent: "wheel" }), rect("a", { parent: "wheel", tracks: spin }), rect("b", { parent: "wheel", tracks: spin })]);
    expect(turns(wheel).flat().map((x) => x.name)).toEqual(["wheel"]);
    // Discs round a middle do show it.
    const dots = solo([group("orbit", { tracks: spin }), ...[0, 1, 2].map((i) => rect(`s/${i}`, { ...disc, parent: "orbit", tracks: { posX: key(300 * Math.cos(i * 2.1)), posY: key(300 * Math.sin(i * 2.1)) } }))]);
    expect(turns(dots).flat().map((x) => x.name)).toEqual(["orbit"]);
  });

  test("a thing that travels as well has both, and says its name once", () => {
    const p = boardPanels(solo([rect("ball", { tracks: { posX: ramp(200, 800, 0, 30), rotate: ramp(0, 360, 0, 30) } })]));
    expect(p[0]!.arrows).toEqual([{ name: "ball", from: near(200, 960), to: near(800, 960) }]);
    expect(p[0]!.turns).toEqual([turned(null, near(200, 960), 360)]);
  });

  test("arrows and turns share the six places, and one that is out of the picture takes none", () => {
    const movers = Array.from({ length: 6 }, (_, i) => rect(`m${i}`, { tracks: { posX: ramp(100, 900, 0, 30), posY: key(100 + i * 250) } }));
    const [first] = boardPanels(solo([...movers, rect("slow", { tracks: { rotate: ramp(0, 60, 0, 30) } }), rect("far", { tracks: { posX: key(5000), rotate: ramp(0, 300, 0, 30) } })]));
    expect([first!.arrows.length, first!.turns.length]).toEqual([6, 0]);
    expect(first!.also).toEqual({ names: ["slow"], more: 0 });
  });
});

// ---------------------------------------------------------------------------
// The camera in words
// ---------------------------------------------------------------------------

describe("camera words", () => {
  /** What the first panel says of a camera that goes from one place to another, and where a point is seen before and after. */
  const says = (tracks: Tracks): string[] => boardPanels(solo([rect("r"), rect("low", { tracks: { posY: key(1500), posZ: key(-400) } })], camera(tracks)))[0]!.camera;
  const seen = (tracks: Tracks, frame: number, p: [number, number, number] = [540, 960, 0]): [number, number] => {
    const at = project(frameRecipe(solo([], camera(tracks)), frame).picture.camera.viewProj, p);
    return [((at.x + 1) / 2) * 1080, ((1 - at.y) / 2) * 1920];
  };
  const go = (name: string, from: number, to: number): Tracks => ({ [name]: ramp(from, to, 0, 30) });

  test("each move by its name, the way it is seen", () => {
    // The camera pans left, and the picture goes right.
    expect(says(go("lookX", 540, 240))).toEqual(["pans left"]);
    expect(seen(go("lookX", 540, 240), 30)[0]).toBeGreaterThan(540);
    expect(says(go("lookX", 540, 840))).toEqual(["pans right"]);
    // It tilts up, and the picture goes down.
    expect(says(go("lookY", 960, 500))).toEqual(["tilts up"]);
    expect(seen(go("lookY", 960, 500), 30)[1]).toBeGreaterThan(960);
    expect(says(go("lookY", 960, 1400))).toEqual(["tilts down"]);
    // It pushes in, and what is off the middle goes outward. A zoom does the same, and so does going there.
    expect(says(go("zoom", 1, 1.5))).toEqual(["pushes in"]);
    expect(seen(go("zoom", 1, 1.5), 30, [800, 960, 0])[0]).toBeGreaterThan(800);
    expect(says(go("zoom", 1.5, 1))).toEqual(["pulls back"]);
    expect(says(go("lookZ", 0, 500))).toEqual(["pushes in"]);
    expect(says(go("lookZ", 0, -500))).toEqual(["pulls back"]);
    // Its eye goes round to the right: what is nearer than the point it looks at goes left.
    expect(says(go("yaw", 0, 30))).toEqual(["orbits right"]);
    expect(seen(go("yaw", 0, 30), 30, [540, 960, -300])[0]).toBeLessThan(540);
    expect(says(go("yaw", 30, 0))).toEqual(["orbits left"]);
    // Its eye rises: what is nearer goes down.
    expect(says(go("pitch", 0, 30))).toEqual(["rises"]);
    expect(seen(go("pitch", 0, 30), 30, [540, 960, -300])[1]).toBeGreaterThan(960);
    expect(says(go("pitch", 30, 0))).toEqual(["sinks"]);
    expect(says(go("roll", 0, 20))).toEqual(["rolls"]);
    expect(says(go("roll", 0, -20))).toEqual(["rolls"]);
  });

  test("two at most, the largest first", () => {
    expect(says({ ...go("zoom", 1, 1.2), ...go("lookX", 540, 1500) })).toEqual(["pans right", "pushes in"]);
    expect(says({ ...go("zoom", 1, 3), ...go("lookX", 540, 640) })).toEqual(["pushes in", "pans right"]);
    expect(says({ ...go("zoom", 1, 3), ...go("yaw", 0, 40), ...go("roll", 0, 6), ...go("lookY", 960, 1060) })).toEqual(["pushes in", "orbits right"]);
  });

  test("nothing for a move too small to notice, or for one that comes back before the next panel", () => {
    for (const tracks of [go("zoom", 1, 1.02), go("lookX", 540, 555), go("lookY", 960, 945), go("yaw", 0, 2), go("pitch", 0, 2), go("roll", 0, 2)]) {
      expect(says(tracks), Object.keys(tracks).join()).toEqual([]);
    }
    expect(says({ zoom: thereAndBack(1, 1.5, 0, 15, 30) })).toEqual([]);
    expect(says({ zoom: ramp(1.2, 1.2, 0, 59), lookX: key(700) })).toEqual([]);
  });

  test("one that goes and comes back over the panels says both", () => {
    const p = boardPanels(solo([rect("side", { tracks: { posX: key(140) } })], camera({ zoom: thereAndBack(1, 1.5, 0, 36, 59) })));
    expect(p.map((x) => [x.label, x.camera])).toEqual([["start", ["pushes in"]], ["pose", ["pulls back"]], ["end", []]]);
  });

  test("a camera that turns on its spot pans: it does not orbit", () => {
    // What it looks at goes to the right and its eye stays: 30 degrees on a circle of 1500 px round the eye.
    const [x, z] = [540 + 1500 * Math.sin(Math.PI / 6), 1500 * Math.cos(Math.PI / 6) - 1500];
    expect(says({ ...go("lookX", 540, x), ...go("lookZ", 0, z), ...go("yaw", 0, -30) })).toEqual(["pans right"]);
  });

  test("sideways is sideways on the screen, wherever the camera stands", () => {
    // From the right side, looking left along the X axis: a step away from the viewer is a step to the right.
    expect(says({ yaw: key(90), ...go("lookZ", 0, 400) })).toEqual(["pans right"]);
    // Straight down on a floor: a step away from the viewer is a step up the picture.
    expect(says({ pitch: key(89), ...go("lookZ", 0, 700) })).toEqual(["tilts up"]);
  });
});

// ---------------------------------------------------------------------------
// Captions
// ---------------------------------------------------------------------------

describe("a text whose letters move", () => {
  /** Two seconds at 30 fps with a text of twelve letters, which come in over the first half second. */
  const board = (...lines: string[]): Panel[] =>
    boardPanels(compileOk(`project "t" 1080x1920 @30\nscene s for 2s:\n  text "twelve wordy":  #title\n    size 120px\n${lines.map((l) => `    ${l}\n`).join("")}`));
  const ANYWHERE = "pos rand(-400px, 400px) rand(-600px, 600px) -> 0px 0px over 8f";

  test("is one thing with one arrow when they all come from below", () => {
    const [start, ...rest] = board("each letter stagger 1f:", "  pos 0px 500px -> 0px 0px over 8f", "  opacity 0% -> 100% over 4f");
    expect(start!.arrows.map((a) => a.name)).toEqual(["title"]);
    expect(start!.arrows[0]!.to[1]).toBeLessThan(start!.arrows[0]!.from[1] - 100);
    expect(start!.also).toEqual({ names: [], more: 0 });
    expect(rest.flatMap((p) => p.arrows)).toEqual([]);
  });

  test("has no arrow when they come from all sides, and its name once", () => {
    for (const [by, from] of [["letter", ANYWHERE], ["word", "pos (($i * 2 - 1) * 400px) 300px -> 0px 0px over 8f"]]) {
      const [start] = board(`each ${by} stagger 1f:`, `  ${from}`, "  rotate 200deg -> 0deg over 8f");
      expect([start!.arrows, start!.turns, start!.also], by).toEqual([[], [], { names: ["title"], more: 0 }]);
    }
  });

  test("goes by its words when it has no name", () => {
    const [start] = boardPanels(compileOk(`project "t" 1080x1920 @30\nscene s for 2s:\n  text "a few words":\n    each word:\n      ${ANYWHERE}`));
    expect(start!.also).toEqual({ names: ['"a few words"'], more: 0 });
  });

  test("has an arrow when it goes somewhere as a whole, whatever its letters do in small", () => {
    const [start] = board("pos 540px 400px -> 540px 1400px over 1s", "each letter:", "  pos rand(-9px, 9px) 0px -> 0px 0px over 8f");
    expect(start!.arrows.map((a) => a.name)).toEqual(["title"]);
  });

  test("has none for letters that turn, each about its own middle", () => {
    const [start] = board("each letter stagger 1f:", "  rotate 360deg -> 0deg over 10f");
    expect([start!.arrows, start!.turns, start!.also.names]).toEqual([[], [], ["title"]]);
  });

  test("names a marked word that moves by itself", () => {
    const [start] = boardPanels(compileOk('project "t" 1080x1920 @30\nscene s for 2s:\n  text "one *word*":\n    em:\n      pos 0px 600px -> 0px 0px over 8f'));
    expect(start!.arrows.map((a) => a.name)).toEqual(['"word"']);
  });

  test("is read, also when its letters are only there for a moment", () => {
    for (const lines of [["each letter stagger 1f at 1s:", "  pos 0px 0px -> 9000px 0px over 5f at 8f"], ["each letter stagger 1f:", "  opacity 0% -> 100% over 2f at 1s -> 0% over 2f".replace(" at 1s -> 0% over 2f", " -> 0% over 2f at 1s")]]) {
      expect(board(...lines)[0]!.caption.texts, lines.join()).toEqual(["twelve wordy"]);
    }
  });

  test("counts as one thing on its way, so that a pose is not put off by the number of its letters", () => {
    // From 0.9 s on a card slides, and until then letters come in: one thing at a time, and the pose stays in the middle.
    const at = (text: string): number => boardPanels(compileOk(`project "t" 1080x1920 @30\nscene s for 2s:\n  text "${text}":\n    each letter:\n      pos 0px 90px -> 0px 0px over 2s\n`))[1]!.frame;
    expect(at("abcdefghijkl")).toBe(at("a"));
  });
});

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

    test("the texts that can be seen during the scene, in source order, whether or not a panel shows them", () => {
      const t = timeline([
        text("first", "comes late", { ...B, start: 110 }), // after the pose frame, 96
        rect("box", B),
        text("second", "gone early", { ...B, end: 70 }), // before it
        text("third", "never seen", { ...B, tracks: { opacity: key(0) } }),
        text("ghost", "all but clear", { ...B, tracks: { opacity: key(0.09) } }),
        text("faint", "a tenth", { ...B, tracks: { opacity: key(0.1) } }),
        group("g", B),
        text("fourth", "in a group", { ...B, parent: "g" }),
        text("fifth", "two\nlines", B),
        text("other", "scene a's own", A),
      ], AB);
      expect(texts(t)).toEqual([["scene a's own"], ["comes late", "gone early", "a tenth", "in a group", "two\nlines"]]);
    });

    test("a text that shows for a moment only, in a long scene, is on the list", () => {
      const t = timeline([
        text("blink", "blink", { end: 900, tracks: { opacity: { keys: [{ f: 0, v: 0 }, { f: 500, v: 0, ease: LINEAR }, { f: 505, v: 1, ease: LINEAR }, { f: 510, v: 0, ease: LINEAR }] } } }),
        text("dash", "dash", { end: 900, tracks: { posX: { keys: [{ f: 0, v: -900 }, { f: 700, v: -900 }, { f: 704, v: 540, ease: LINEAR }, { f: 708, v: 3000, ease: LINEAR }] } } }),
        text("late", "late", { start: 871, end: 877 }),
        text("not_yet", "not yet", { end: 900, tracks: { opacity: { keys: [{ f: 0, v: 0 }, { f: 950, v: 0 }, { f: 960, v: 1, ease: LINEAR }] } } }),
      ], { duration: 900, scenes: [scene("s", 0, 900)] });
      expect(texts(t)).toEqual([["blink", "dash", "late"]]);
    });

    test("a text outside the frame, behind the camera or edge-on to it is not seen", () => {
      const t = solo([
        text("beside", "beside", { tracks: { posX: key(1500) } }), // 540 + 132 px of its own half
        text("over", "over", { tracks: { posY: key(-60) } }),
        text("behind", "behind", { tracks: { posZ: key(-2000) } }),
        text("flat", "flat", { tracks: { tiltX: key(90) } }),
        text("speck", "speck", { tracks: { scaleX: key(0.01), scaleY: key(0.01) } }),
        text("half", "half in", { tracks: { posX: key(1080) } }),
        text("edge", "only its last letter", { tracks: { posX: key(-400) } }),
        // So large that all its corners are outside, and the picture is full of it.
        text("huge", "HUGE", { shape: lettersOf("HUGE", 6000) }),
        text("floor", "a floor of words", { tracks: { tiltX: key(80), posY: key(1300) }, shape: lettersOf("a floor of words", 400) }),
      ]);
      expect(texts(t)).toEqual([["half in", "HUGE", "a floor of words"]]);
    });

    test("where the camera goes, words come into view", () => {
      const placed = (x: number): Tracks => ({ posX: key(x) });
      const t = solo([text("here", "here", { tracks: placed(540) }), text("there", "there", { tracks: placed(3000) }), text("beyond", "beyond", { tracks: placed(6000) })], camera({ lookX: ramp(540, 3000, 10, 50) }));
      expect(texts(t)).toEqual([["here", "there"]]);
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
        group("clear", { scene: null, start: 0, end: 120, tracks: { opacity: key(0.05) } }),
        text("dim", "in a clear group", { scene: null, parent: "clear", start: 0, end: 120 }),
      ], AB);
      expect(texts(t)).toEqual([["inside"], ["two levels down"]]);
    });

    test("the same words on two layers, a title and its shadow, are listed once; a text layer without a text, or without a letter in it, is left out", () => {
      const t = solo([text("one", "Gone"), text("two", "Gone"), text("none", "x", { words: null }), text("blank", ""), text("spaces", "  \n ")]);
      expect(boardPanels(t)[0]!.caption.texts).toEqual(["Gone"]);
    });

    test("texts of one or two characters that come in numbers are one entry", () => {
      const figures = ["0", "10", "20", "30", "40", "50"].map((says, i) => text(`f${i}`, says, { tracks: { posX: key(100 + i * 150) } }));
      expect(boardPanels(solo([text("t", "Butter"), ...figures, text("u", "Berry")]))[0]!.caption.texts).toEqual(["Butter", "0, 10, 20, 30, 40, 50", "Berry"]);
      // A short word among longer ones is not one of them.
      expect(boardPanels(solo([...figures, ...["Good", "things", "go", "ding."].map((says) => text(says, says))]))[0]!.caption.texts).toEqual(["0, 10, 20, 30, 40, 50", "Good", "things", "go", "ding."]);
      // Two are not many.
      expect(boardPanels(solo([text("a", "Go"), text("b", "!"), text("t", "Butter")]))[0]!.caption.texts).toEqual(["Go", "!", "Butter"]);
      // Only those that are seen.
      expect(boardPanels(solo([...figures.slice(0, 4), text("off", "60", { tracks: { posX: key(4000) } })]))[0]!.caption.texts).toEqual(["0, 10, 20, 30"]);
    });

    test("a text whose life is not a span of frames is left out", () => {
      const t = solo([text("nan", "a1", { start: Number.NaN }), text("backward", "b", { start: 40, end: 20 }), text("between", "c", { start: 10.2, end: 10.8 }), text("ok", "d", { start: 59, end: 60 })]);
      expect(boardPanels(t)[0]!.caption.texts).toEqual(["d"]);
    });
  });
});

// ---------------------------------------------------------------------------
// Speed
// ---------------------------------------------------------------------------

test("a long piece is boarded in well under a second: 40 scenes of 100 layers, a third of them moving", () => {
  const layers: Layer[] = [];
  const scenes: SceneInfo[] = [];
  for (let s = 0; s < 40; s++) {
    const [start, end] = [s * 240, (s + 1) * 240];
    scenes.push(scene(`s${s}`, start, end));
    for (let g = 0; g < 10; g++) {
      const inGroup = { scene: `s${s}`, start, end };
      layers.push(group(`g${s}_${g}`, { ...inGroup, tracks: { posX: ramp(100, 900, start + g * 5, start + g * 5 + 60) } }));
      for (let i = 0; i < 9; i++) {
        const tracks: Tracks = i % 3 === 0 ? { posX: ramp(0, 300, start, start + 90), posY: ramp(0, 500, start + 60, start + 200), opacity: ramp(0, 1, start, start + 30), rotate: ramp(0, 90, start, start + 100) } : { posX: key(i * 40) };
        layers.push(i === 5 ? text(`t${s}_${g}_${i}`, `word ${i}`, { ...inGroup, parent: `g${s}_${g}`, tracks }) : rect(`r${s}_${g}_${i}`, { ...inGroup, parent: `g${s}_${g}`, tracks }));
      }
    }
  }
  const long = timeline(layers, { duration: 9600, fps: 60, scenes });
  boardPanels(tl); // so that the first of all calls is not the one that is timed
  // The best of a few: whatever else the machine is doing slows some of them down. The first that is fast enough will do.
  const times: number[] = [];
  while (times.length < 4 && !(Math.min(...times) < 1000)) times.push(workedOn(() => expect(boardPanels(long).length).toBeGreaterThanOrEqual(120)));
  expect(Math.min(...times)).toBeLessThan(1000);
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

  test("true when an effect changes, on a thing or on a scene; what only chance goes by in, again and again, is a look", () => {
    const piece = (...lines: string[]): Timeline => compileOk(["", 'project "t" 100x100 @10', "scene a for 2s:", ...lines, ""].join("\n"));
    for (const line of ["scramble 9 60px -> 9 0px over 1s", "tint red 40% -> blue 40% over 1s"]) {
      expect(hasMotion(piece("  rect 10 10:", `    ${line}`)), line).toBe(true);
      expect(hasMotion(piece(`  ${line}`, "  rect 10 10")), line).toBe(true);
    }
    expect(hasMotion(piece("  tint red 40%", "  rect 10 10:", "    displace 4px 40px every 4f", "    wobble 3px every 3f"))).toBe(false);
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
    const r = compile(inputOf(src, { sources: SOURCES }));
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
    expect(p.map((x) => x.arrows)).toEqual([[{ name: "sq", from: near(216, 960), to: near(540, 960) }], [], [], [], [], []]);
    expect(p.map((x) => x.camera)).toEqual([[], [], [], ["pushes in"], ["pushes in"], []]);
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

  test("a text in pieces is one text: one line of the caption, one arrow, and seen as the text in one layer is", () => {
    const board = (words: string, em: string, ...lines: string[]): { texts: string[]; arrows: Panel["arrows"] } => {
      const p = boardPanels(ok(`project "t" 1080x1920 @30\nscene s for 2s:\n  text "${words}":\n${[...(lines.some((l) => l.startsWith("size")) ? [] : ["size 100px"]), ...lines, ...(em === "" ? [] : ["em:", `  ${em}`])].map((l) => `    ${l}\n`).join("")}`));
      return { texts: p[0]!.caption.texts, arrows: arrowsOf(p) };
    };
    const slides = "pos 20% 50% -> 80% 50% over 1s";
    const one = board("make it move", "", slides);
    expect(one).toEqual({ texts: ["make it move"], arrows: [{ name: '"make it move"', from: near(216, 960), to: near(864, 960) }] });
    expect(board("make it *move*", "color red", slides)).toEqual(one);
    // Outside the frame but for its last letters, and wholly; a single piece in it would be enough of itself.
    for (const [x, seen] of [[-290, false], [-250, false], [100, true], [1430, false]] as const) {
      expect(board("make it move", "", `pos ${x} 50%`).texts, `at ${x}`).toEqual(seen ? ["make it move"] : []);
      expect(board("make it *move*", "color red", `pos ${x} 50%`).texts, `at ${x}`).toEqual(seen ? ["make it move"] : []);
    }
    const long = "word ".repeat(40).trim();
    expect(board(long, "", "size 12px", "wrap 300px").texts).toEqual([long]);
    expect(board(long, "", "size 120px").texts).toEqual([]); // little of it is in the frame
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
    // The last of the slow push moves the one dot by two pixels: no end panel. The card has settled, and the flash at 2.5 s has gone, by the pose frame of the second scene.
    expect(frames(p)).toEqual([["logo", "start", 0], ["logo", "pose", 72], ["card", "start", 120], ["card", "pose", 228]]);
    expect(p[0]!.caption).toEqual({
      title: "logo", time: "0.00s – 2.00s", intent: "a ring of dots resolves into the mark",
      notes: ["dots orbit in, snap to centre, mark pops"], texts: [],
    });
    // "Halo One" comes in 12 frames after the start panel, and is in the caption all the same.
    expect(p[2]!.caption).toEqual({ title: "card", time: "2.00s – 5.00s", intent: "the card tilts in and settles", notes: [], texts: ["Halo One"] });
    expect(p.map((x) => x.camera)).toEqual([["pushes in"], [], [], []]);
    // The dot grows where it stands and the card turns about its own centre: nothing travels.
    expect(arrowsOf(p)).toEqual([]);
    expect(hasMotion(t)).toBe(true);
  });

  describe("moments that a note names", () => {
    /** One scene of so many seconds in which a square goes from side to side at one speed, so that no two frames look the same. */
    const going = (length: number, ...notes: string[]): Panel[] => boardPanels(ok(`project "t" 1000x1000 @20\nscene a for ${length}s:\n  rect 100 100:  #box\n    pos 0px 500px -> 1000px 500px ease linear over ${length}s\n${notes.map((note) => `  ${note}\n`).join("")}`));
    const shown = (panels: Panel[]) => panels.map((p) => [p.label, p.frame, ...(p.notes ?? [])]);

    test("have a panel each, with the note, and what is between them is shown as before where there is much of it", () => {
      expect(shown(going(4))).toEqual([["start", 0], ["pose", 24], ["pose", 64], ["end", 79]]);
      // Two and a half seconds and more without a moment have a pose for each of them; less has none.
      expect(shown(going(4, 'note "it is half way" at 2s'))).toEqual([["start", 0], ["pose", 40, "it is half way"], ["end", 79]]);
      expect(shown(going(8, 'note "early" at 0.5s', 'note "late" at 7s'))).toEqual([["start", 0], ["pose", 10, "early"], ["pose", 49], ["pose", 114], ["pose", 140, "late"], ["end", 159]]);
    });

    test("stand in the order of time, on the first and the last frame too, and two of one moment share a panel", () => {
      expect(shown(going(2, 'note "last" at end-1f', 'note "first" at 0f', 'note "then" at 1s', 'note "and this" at 1s'))).toEqual([["pose", 0, "first"], ["pose", 20, "then", "and this"], ["pose", 39, "last"]]);
    });

    test("are not in what is said of the scene, and the notes of the scene are", () => {
      const p = going(2, 'note "a square crosses"', 'note "half way" at 1s');
      expect(p.map((x) => x.caption.notes)).toEqual(Array(3).fill(["a square crosses"]));
      expect(p.map((x) => x.notes)).toEqual([undefined, ["half way"], undefined]);
    });

    test("are shown even when they look like the panel before; what nobody asked for gives way", () => {
      const still = (...notes: string[]): Panel[] => boardPanels(ok(`project "t" 1000x1000 @20\nscene a for 2s:\n  rect 100 100\n${notes.map((note) => `  ${note}\n`).join("")}`));
      expect(shown(still())).toEqual([["pose", 24]]);
      expect(shown(still('note "the hit" at 5f', 'note "the echo" at 1s'))).toEqual([["pose", 5, "the hit"], ["pose", 20, "the echo"]]);
    });

    test("can be in the middle of a transition, where nothing else has a panel", () => {
      const p = boardPanels(ok('project "t" 1000x1000 @20\nscene a for 1s:\n  rect 100 100\nscene b for 1s transition wipe 10f:\n  ellipse 90 90\n  note "both are there" at 4f\n'));
      expect(p.map((x) => [x.scene, x.frame, x.transition?.name, ...(x.notes ?? [])])).toEqual([["a", 6, undefined], ["b", 14, "wipe", "both are there"], ["b", 26, undefined]]);
      // A scene that is never alone has a panel at its clearest frame, and the named one in place of it.
      const short = (note: string) => boardPanels(ok(`project "t" 1000x1000 @20\nscene a for 10f:\n  rect 100 100\n${note}scene b for 1s transition fade 10f:\n  ellipse 90 90\n`)).map((x) => [x.scene, x.frame, ...(x.notes ?? [])]);
      expect(short('  note "it goes" at 3f\n')[0]).toEqual(["a", 3, "it goes"]);
    });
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
    expect(p.flatMap((x) => x.camera)).toEqual([]);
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
    // 20% and 80% of 1080 px; the pose is 36/60 of the way, and the scene's last frame 59/60.
    expect(p.map((x) => x.arrows)).toEqual([[], [{ name: "far", from: near(216, 960), to: near(604.8, 960) }], [{ name: "far", from: near(604.8, 960), to: near(853.2, 960) }], []]);
    expect(p.flatMap((x) => x.camera)).toEqual([]);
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
    expect(p[0]!.arrows).toEqual([{ name: "hop", from: near(216, 960), to: near(864, 960) }]);
  });

  describe("layouts", () => {
    const board = (...lines: string[]): Panel[] => boardPanels(ok(`project "t" 1000x1000 @30\nscene s for 2s:\n${lines.map((l) => `  ${l}\n`).join("")}`));
    const rises = "pos 0px 300px -> 0px 0px ease linear over 15f";

    test("the children that go the same way share one arrow, by the name of the layout, also when they come one by one", () => {
      const row = (head: string): Panel["arrows"] => arrowsOf(board(`${head}:  #bars`, "  repeat 5:", "    rect 50 50:", `      ${rises}`));
      expect(row("row gap 10px")).toEqual([{ name: "bars", from: near(500, 800), to: near(500, 500) }]);
      expect(row("row gap 10px stagger 3f")).toEqual([{ name: "bars", from: near(500, 800), to: near(500, 500) }]);
      expect(row("grid 2 gap 10px")).toHaveLength(1);
      expect(row("ring 200px")).toHaveLength(1);
    });

    test("one that is pinned and is pushed away from the edge has its arrow", () => {
      expect(arrowsOf(board("row:  #bars", "  pin left 0px -> 500px over 1s", "  rect 50 50", "  rect 50 50")))
        .toEqual([{ name: "bars", from: near(50, 500), to: near(550, 500) }]);
    });

    test("a ring that turns has one turn, and what is on it goes along without an arrow", () => {
      for (const face of ["up", "out"]) {
        const [first] = board(`ring 300px face ${face}:  #wheel`, "  turn 0deg -> 90deg ease linear over 1s", "  rect 100 50  #a", "  rect 100 50  #b", "  ellipse 20 20");
        expect(first!.arrows, face).toEqual([]);
        // About the middle of the ring, wherever the things on it are.
        expect(first!.turns, face).toMatchObject([{ name: "wheel", at: near(500, 500), degrees: 90 }]);
      }
      // What moves on it besides has its own way still.
      const [first] = board("ring 300px start 0deg:  #wheel", "  turn 0deg -> 90deg ease linear over 1s", "  rect 100 50:  #a", "    pos 0px 0px -> 0px 200px ease linear over 1s", "  rect 100 50  #b");
      expect(first!.arrows).toEqual([{ name: "a", from: near(800, 500), to: near(800, 700) }]);
    });

    test("a ring that turns by too little for a turn has the ways of its children", () => {
      const [first] = board("ring 400px start 0deg:  #wheel", "  turn 0deg -> 30deg over 1s", "  rect 100 50  #a", "  rect 100 50  #b");
      expect(first!.turns).toEqual([]);
      expect(first!.arrows.map((a) => a.name)).toEqual(["a", "b"]);
    });

    test("what goes round something shares its arrow, and has one of its own when it moves besides", () => {
      const box = ["rect 200 100:  #box", "  pos 500px 800px -> 500px 500px ease linear over 15f"];
      const own = { name: "box", from: near(500, 800), to: near(500, 500) };
      expect(arrowsOf(board(...box, "rect around box 10px  #edge"))).toEqual([own]);
      expect(arrowsOf(board("rect around box 10px", ...box))).toEqual([own]);
      expect(arrowsOf(board(...box, "rect around box 10px:  #edge", "  pos 0px 0px -> 300px 0px ease linear over 15f")))
        .toEqual([own, { name: "edge", from: near(500, 800), to: near(800, 500) }]);
    });

    test("words are read wherever a layout puts them", () => {
      expect(board("row gap 20px:", '  text "one"', '  text "two"')[0]!.caption.texts).toEqual(["one", "two"]);
      expect(board("row gap 20px:", "  pin right -900px", '  text "one"', '  text "two"')[0]!.caption.texts).toEqual([]);
    });
  });

  test("what comes and goes is said under the panel after which it begins, once", () => {
    const t = ok(`
project "t" 1080x1920 @30
scene one for 2s:
  text "Loop":  #title
    size 300px
    in scatter 8f by letter stagger 2f
    out fade 5f
  text "typed":
    pos 50% 20%
    type 1f
  rect 100 100:
    in cover red
  repeat 3:
    ellipse 50 50:  #dot
      pos ($i * 200px + 300px) 80%
      in pop
  rect 10 10
`);
    const p = boardPanels(t);
    expect(frames(p)).toEqual([["one", "start", 0], ["one", "pose", 36], ["one", "end", 59]]);
    expect(p.map((x) => x.changes)).toEqual([["title: in scatter by letter", '"typed": type', "rect: in cover red", "dot: in pop"], ["title: out fade"], []]);
    // The letters that fly in are one text, by its name, and what lies over the rect is nothing on the board.
    expect(p[0]!.arrows).toEqual([]);
    expect(p.map((x) => x.also)).toEqual(Array(3).fill({ names: [], more: 0 }));
    expect(p[0]!.caption.texts).toEqual(["Loop", "typed"]);
  });

  test("a move that begins on the frame of a panel is said under that one, and one that is over before the first panel under that", () => {
    const changes = (body: string): [number, string[]][] => boardPanels(ok(`\nproject "t" 1080x1920 @30\nscene one for 2s:\n  rect 100 100:  #r\n    ${body}\n`)).map((x) => [x.frame, x.changes]);
    // Before that there is nothing to see, on frame 0 as on frame 36.
    expect(changes("in fade 2f at 36f")).toEqual([[36, ["r: in fade"]], [59, []]]);
    expect(changes("in fade 2f at 34f")).toEqual([[0, ["r: in fade"]], [36, []]]);
    expect(changes("in fade 2f at 34f\n    out fade 2f at 40f")).toEqual([[0, ["r: in fade"]], [36, ["r: out fade"]], [59, []]]);
  });

  test("a text that is typed, looked for or counted moves, and gets the panels for it", () => {
    for (const [words, line] of [["abc", "type 1f"], ["abc", "type 1f cursor none"], ["abc", "decode 10f"], ["{}", "count 0 -> 9 over 1s"], ["{}", "count 0 -> 9 ease steps(9) over 1s"]] as const) {
      const t = ok(`\nproject "t" 1080x1920 @30\nscene one for 2s:\n  text "${words}":\n    ${line}\n`);
      expect(hasMotion(t), line).toBe(true);
      expect(frames(boardPanels(t)).slice(0, 2), line).toEqual([["one", "start", 0], ["one", "pose", 36]]);
    }
  });

  describe("what an effect, a paint or a line does to something", () => {
    /** The panels of a scene of two seconds that has these lines in it, or these on a square that is in it. */
    const inScene = (...lines: string[]): [string, number][] => frames(boardPanels(ok(["", 'project "t" 1080x1920 @30', "scene one for 2s:", ...lines.map((line) => `  ${line}`), ""].join("\n")))).map(([, label, frame]) => [label, frame]);
    const onSquare = (...lines: string[]): [string, number][] => inScene("rect 300 300:", ...lines.map((line) => `  ${line}`));
    /** From frame 30 to 40, which is on its way where the pose would fall. */
    const change = (from: string, to: string): string => `${from} -> ${to} over 10f ease linear at 1s`;
    const TWO = [["start", 0], ["pose", 40]];
    const ONE = [["pose", 40]];

    test("is on its way like any move, and has a panel for before and one for after", () => {
      for (const [from, to] of [
        ["shadow black 0px 0px 0px", "black 20px 0px 60px"], ["glow 0px", "80px"], ["gradientmap red, blue", "blue, red"], ["duotone red blue", "blue red"], ["threshold 10%", "90%"],
        ["posterize 2", "8"], ["invert 0%", "100%"], ["tint red 0%", "red 100%"], ["tint red 50%", "blue 50%"], ["halftone 0px", "20px"], ["pixelate 0px", "40px"], ["scramble 9 60px", "9 0px"], ["scramble 4 60px", "12 60px"],
        ["displace 0px 40px", "30px 40px"], ["reflect 0px 0%", "0px 50%"],
        ["fill linear(red, blue)", "linear(blue, red)"], ["fill linear(red, blue, 0deg)", "linear(red, blue, 90deg)"], ["fill linear(red, white 20%, blue)", "linear(red, white 80%, blue)"], ["fill radial(red, blue, r=20%)", "radial(red, blue, r=90%)"],
        ["fill rings(white, black, phase=0)", "rings(white, black, phase=2.5)"], ["fill stripes(white, black, gap=40px)", "stripes(white, black, gap=90px)"], ["fill burst(white, black, rays=8)", "burst(white, black, rays=20)"], ["fill noise(white, black)", "noise(red, black)"],
        ["stroke red 2px", "red 30px"], ["stroke red 9px", "blue 9px"],
      ] as const) expect(onSquare(change(from, to)), from).toEqual(TWO);
      expect(inScene(change("scramble 9 60px", "9 0px"), "rect 300 300")).toEqual(TWO);
      expect(inScene(change("tint red 0%", "red 100%"), "rect 300 300")).toEqual(TWO);
      // Of things in a picture as well.
      expect(inScene("panel 600 600:", "  rect 300 300:", `    ${change("pixelate 0px", "40px")}`)).toEqual(TWO);
    });

    test("has none for what the pencil does not draw, or draws the same", () => {
      for (const [from, to] of [
        ["zoomblur 0%", "60%"], ["rgbsplit 0px", "30px"], ["grit 0%", "100%"], ["blur 0px", "30px"], ["halftone 8px 0deg", "20px 45deg"],
        ["fill paper(white, amount=0%)", "paper(white, amount=100%)"], ["fill noise(white, black, phase=0)", "noise(white, black, phase=3)"],
        // The same again after a whole turn, and what is too little to be seen on a panel.
        ["fill rings(white, black, phase=0)", "rings(white, black, phase=2)"], ["fill linear(red, blue, 0deg)", "linear(red, blue, 360deg)"], ["scramble 9 0px", "9 2px"], ["tint red 40%", "red 41%"], ["stroke red 9px", "red 10px"],
      ] as const) expect(onSquare(change(from, to)), from).toEqual(ONE);
      expect(inScene(change("zoomblur 0%", "60%"), "rect 300 300")).toEqual(ONE);
      // What only chance goes by in is no other drawing.
      expect(onSquare("displace 20px 40px every 2f", "wobble 6px 40px every 3f")).toEqual([["pose", 36]]);
    });

    test("letters that come one by one, that are looked for or that count are on their way from the first to the last", () => {
      const text = (words: string, ...lines: string[]): [string, number][] => inScene(`text "${words}":`, ...lines.map((line) => `  ${line}`));
      expect(text("abcdefghijklmnopqrstu", "type 1f at 20f")).toEqual([["start", 0], ["pose", 40]]);
      expect(text("abcdefghijklmnopqrstu", "each letter stagger 1f:", "  color red")).toEqual([["start", 0], ["pose", 36]]);
      expect(text("abcdefghijklmnopqrstu", "each letter stagger 2f:", "  color red")).toEqual([["start", 0], ["pose", 40]]);
      expect(text("a", "decode 40f")).toEqual([["start", 0], ["pose", 40]]);
      expect(text("{}", "count 0 -> 900 over 40f ease linear")).toEqual([["start", 0], ["pose", 40]]);
    });
  });

  test("an edge half way across something is another picture", () => {
    const t = ok('\nproject "t" 1080x1920 @30\nscene one for 2s:\n  rect 100 100:\n    in wipe 2s ease linear\n');
    expect(frames(boardPanels(t))).toEqual([["one", "start", 0], ["one", "pose", 36], ["one", "end", 59]]);
  });

  test("no scenes: nothing to board", () => {
    const r = compile(inputOf('project "t" 1080x1920 @30\nrect 100 100:\n  pos 20% 50%\n'));
    expect(r.diagnostics.map((d) => d.code)).toEqual(["W404"]);
    expect(boardPanels(r.timeline!)).toEqual([]);
    expect(hasMotion(r.timeline!)).toBe(false);
  });
});
