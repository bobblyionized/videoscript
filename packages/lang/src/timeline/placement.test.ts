import { describe, expect, test } from "vitest";
import { layerOf, sceneOf, timelineOf } from "../testing.js";
import { mixColor } from "./color.js";
import type { Layer, Mat4, RGBA, Slot, Timeline, Track, Tracks } from "./ir.js";
import { transformPoint, type Vec3 } from "./mat.js";
import { layersAt, placement, restPosition } from "./placement.js";
import { frameRecipe, type DrawLayer } from "./recipe.js";
import { evalTrack } from "./tracks.js";

/** At one speed from `a` on frame `f0` to `b` on frame `f1`. */
const ramp = (f0: number, a: number, f1: number, b: number): Track => ({ keys: [{ f: f0, v: a }, { f: f1, v: b }] });
const tracksOf = (values: Record<string, number | Track>): Tracks =>
  Object.fromEntries(Object.entries(values).map(([name, v]) => [name, typeof v === "number" ? { keys: [{ f: 0, v }] } : v]));

/** A 10 x 10 rect at 50, 50 in a 100 x 100 piece at 10 fps. */
const box = (over: Partial<Layer> = {}, values: Record<string, number | Track> = {}): Layer =>
  layerOf("box", { end: 100, shape: { kind: "rect", w: 10, h: 10, radius: 0 }, tracks: tracksOf(values), ...over });
const group = (over: Partial<Layer> = {}, values: Record<string, number | Track> = {}): Layer => box({ id: "group", kind: "group", shape: null, fill: null, ...over }, values);
const piece = (layers: Layer[], over: Partial<Timeline> = {}): Timeline => timelineOf(layers, { width: 100, height: 100, fps: 10, duration: 100, ...over });

const place = (layer: Layer, frame: number): Mat4 => placement(layer, restPosition(layer, 100, 100), (track, fallback) => evalTrack(track, frame, fallback));
const drawn = (layers: Layer | Layer[], frame: number, over: Partial<Timeline> = {}): DrawLayer =>
  frameRecipe(piece([layers].flat(), over), frame).picture.layers.find((l) => l.id === "box")!;
const near = (actual: readonly number[], expected: readonly number[], digits = 9): void => {
  expect(actual).toHaveLength(expected.length);
  expected.forEach((n, i) => expect(actual[i], `number ${i} of ${actual.join(" ")}`).toBeCloseTo(n, digits));
};
const rounded = (p: readonly number[]): number[] => p.map((n) => Math.round(n * 1e6) / 1e6 + 0);

describe("a layer in its parent", () => {
  test("offsets are added to its own place, turn and tilt, and multiply its size", () => {
    const plain = place(box({}, { posX: 55, posY: 47, posZ: 9, rotate: 30, tiltX: 12, tiltY: -5, scaleX: 3, scaleY: 1.5 }), 0);
    near(place(box({}, { posX: 50, posY: 50, posZ: 2, rotate: 10, tiltX: 10, tiltY: 1, scaleX: 1.5, scaleY: 0.75, dx: 5, dy: -3, dz: 7, dRotate: 20, dTiltX: 2, dTiltY: -6, dScale: 2 }), 0), plain);
    // On a layer that nothing was written for as well: they count from where it rests.
    near(transformPoint(place(box({}, { dx: 5, dy: -3 }), 0), [0, 0, 0]), [55, 47, 0]);
  });

  test("an offset's opacity multiplies its own", () => {
    expect(drawn(box({}, { opacity: 0.8, dOpacity: 0.5 }), 0).opacity).toBeCloseTo(0.4, 9);
    expect(drawn(box({}, { dOpacity: 0.25 }), 0).opacity).toBe(0.25);
    // An overshoot does not make it more than whole, nor less than nothing.
    expect(drawn(box({}, { opacity: 0.5, dOpacity: 1.5 }), 0).opacity).toBe(0.5);
    expect(drawn(box({}, { opacity: 0.5, dOpacity: -1 }), 0).opacity).toBe(0);
    // And the group's.
    expect(drawn([group({}, { opacity: 0.5, dOpacity: 0.5 }), box({ parent: "group" }, { dOpacity: 0.5 })], 0).opacity).toBe(0.125);
  });

  test("an offset that moves is blurred like any other move", () => {
    const draw = drawn(box({}, { dx: ramp(0, 0, 10, 100) }), 5);
    expect([draw.open, draw.model, draw.close].map((m) => rounded(m)[12])).toEqual([42.5 + 50, 95, 97.5]);
  });
});

describe("a slot", () => {
  const at = (slot: Slot, values: Record<string, number | Track> = {}, parent: Record<string, number | Track> = {}): Mat4 => {
    const layers = [group({}, { posX: 50, posY: 50, ...parent }), box({ parent: "group", slot }, values)];
    return layersAt(piece(layers), 0).world(layers[1]!, 0);
  };
  const position = (m: Mat4): Vec3 => rounded(transformPoint(m, [0, 0, 0])) as Vec3;
  /** Which way a layer's own right and down point, in the world. */
  const facing = (m: Mat4): number[][] => [m.slice(0, 3), m.slice(4, 7)].map(rounded);

  test("is where a layer's own place counts from", () => {
    const slot = { x: 20, y: -10, z: 5, rotate: 90 };
    expect(position(at(slot))).toEqual([70, 40, 5]);
    // Its own place is measured in the slot, which is turned.
    expect(position(at(slot, { posX: 3, posY: 0 }))).toEqual([70, 43, 5]);
    expect(facing(at(slot))).toEqual([[0, 1, 0], [-1, 0, 0]]);
  });

  test("on a ring is as far out as the ring is, and goes round with it", () => {
    expect(position(at({ ring: 0, face: "up" }, {}, { radius: 100, turn: 90 }))).toEqual([50, 150, 0]);
    expect(position(at({ ring: 90, face: "up" }, {}, { radius: 100 }))).toEqual([50, 150, 0]);
    expect(position(at({ ring: 180, face: "up" }, {}, { radius: 100 }))).toEqual([-50, 50, 0]);
    // A ring that nobody gave a radius is a point.
    expect(position(at({ ring: 45, face: "up" }))).toEqual([50, 50, 0]);
  });

  test("a child on a ring stands upright, or with its head away from the middle", () => {
    const turned = { radius: 100, turn: 30 };
    expect(facing(at({ ring: 60, face: "up" }, {}, turned))).toEqual([[1, 0, 0], [0, 1, 0]]);
    // At the bottom its head is down, and at the top it stands upright.
    expect(facing(at({ ring: 60, face: "out" }, {}, turned))).toEqual([[-1, 0, 0], [0, -1, 0]]);
    expect(facing(at({ ring: 240, face: "out" }, {}, turned))).toEqual([[1, 0, 0], [0, 1, 0]]);
  });

  test("its own place on a ring is measured the way it faces", () => {
    expect(position(at({ ring: 90, face: "up" }, { posX: 0, posY: -10 }, { radius: 100 }))).toEqual([50, 140, 0]);
    expect(position(at({ ring: 90, face: "out" }, { posX: 0, posY: -10 }, { radius: 100 }))).toEqual([50, 160, 0]);
  });

  test("the pictures on a ring that lies in depth can face the camera", () => {
    const ring = (face: "up" | "camera", over: Partial<Timeline> = {}, values: Record<string, number | Track> = {}) => {
      const layers = [group({}, { posX: 50, posY: 50, tiltX: 90, radius: 100, scaleX: 2, scaleY: 2 }), box({ parent: "group", slot: { ring: 90, face } }, values)];
      return layersAt(piece(layers, over), 0).world(layers[1]!, 0);
    };
    // The ring is seen from its edge, and so would they be.
    const middle = position(ring("up"));
    expect(Math.abs(middle[2])).toBe(200);
    expect(facing(ring("up"))[1]!.map(Math.abs)).toEqual([0, 0, 2]);
    expect(position(ring("camera"))).toEqual(middle);
    expect(facing(ring("camera"))).toEqual([[2, 0, 0], [0, 2, 0]]);
    // Wherever the camera goes: its picture of them is never at a slant.
    const camera = { lens: 50, tracks: tracksOf({ yaw: 40, pitch: 25, roll: 10 }) };
    const seen = frameRecipe(piece([group({}, { posX: 50, posY: 50, tiltX: 90, radius: 30 }), box({ parent: "group", slot: { ring: 200, face: "camera" } })], { camera }), 0);
    const { model } = seen.picture.layers[0]!;
    const depths = [[0, 0, 0], [10, 0, 0], [0, 10, 0]].map((p) => {
      const [x, y, z] = transformPoint(model, p as Vec3);
      const m = seen.picture.camera.viewProj;
      return m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
    });
    near(depths, [depths[0]!, depths[0]!, depths[0]!]);
    // What the layer does itself is done facing the camera.
    expect(position(ring("camera", {}, { posX: 7, posY: 0 }))).toEqual([middle[0] + 14, middle[1], middle[2]]);
  });

  test("a ring that opens while it turns is blurred along its spiral", () => {
    const layers = [group({}, { posX: 50, posY: 50, radius: ramp(0, 0, 10, 100), turn: ramp(0, 0, 10, 90) }), box({ parent: "group", slot: { ring: 0, face: "up" } })];
    const { open, close } = drawn(layers, 5);
    const on = (f: number): number[] => [50 + 10 * f * Math.cos((9 * f * Math.PI) / 180) - 5, 50 + 10 * f * Math.sin((9 * f * Math.PI) / 180) - 5, 0];
    near(open.slice(12, 15), on(4.75));
    near(close.slice(12, 15), on(5.25));
  });
});

describe("time in steps", () => {
  const moving = { posX: ramp(0, 0, 10, 100) };

  test("a stepped layer moves in steps, without blur", () => {
    const stepped = box({ step: 5, motionBlur: true }, moving);
    expect([0, 4, 5, 9].map((f) => drawn(stepped, f).model[12]! + 5)).toEqual([0, 0, 50, 50]);
    expect(drawn(stepped, 7).open).toEqual(drawn(stepped, 7).model);
    expect(drawn(stepped, 7).close).toEqual(drawn(stepped, 7).model);
  });

  test("all that changes on it goes in steps: its size, its fill, its line, its opacity", () => {
    const [black, red]: [RGBA, RGBA] = [[0, 0, 0, 1], [1, 0, 0, 1]];
    const all = box({ step: 4, colors: { fill: { keys: [{ f: 0, c: black }, { f: 10, c: red }] } } }, {
      w: ramp(0, 10, 10, 110), h: 10, radius: ramp(0, 0, 10, 10), opacity: ramp(0, 0, 10, 1),
      trimStart: 0, trimEnd: ramp(0, 0, 10, 1),
    });
    const [draw, held] = [drawn(all, 7), drawn(all, 4)];
    expect(draw).toEqual(held);
    expect(draw).toMatchObject({ shape: { w: 50, radius: 4 }, fill: { color: mixColor(black, red, 0.4) }, trim: [0, 0.4], opacity: 0.4 });
  });

  test("steps count from where the layer starts, and need not be whole frames", () => {
    const late = box({ step: 5, start: 3 }, { posX: ramp(3, 0, 13, 100) });
    expect([3, 7, 8, 12, 13].map((f) => rounded(drawn(late, f).model)[12]! + 5)).toEqual([0, 0, 50, 50, 100]);
    // 12 steps a second at 30 fps: two and a half frames each.
    const film = box({ step: 2.5 }, moving);
    expect([0, 2, 3, 4, 5, 7, 8].map((f) => rounded(drawn(film, f).model)[12]! + 5)).toEqual([0, 0, 25, 25, 50, 50, 75]);
    // A third of a second in sevenths: the noise in the sum must not hold a step for a frame more.
    const odd = box({ step: 60 / 7 }, { posX: ramp(0, 0, 60, 60) });
    expect(drawn(odd, 60).model[12]! + 5).toBeCloseTo(60, 6);
  });

  test("a group that moves in steps takes along what is in it, on its own beats", () => {
    const kid = box({ parent: "group", start: 2 }, { posX: ramp(2, 0, 12, 100), posY: 0 });
    const x = (f: number, over: Partial<Layer> = {}): number => rounded(drawn([group({ step: 5 }, { posX: ramp(0, 0, 10, 10), posY: 0 }), { ...kid, ...over }], f).model)[12]! + 5;
    // The group steps on frames 0, 5 and 10, and the child with it: three frames into its move on frame 5.
    expect([2, 4, 5, 9, 10].map((f) => x(f))).toEqual([0, 0, 35, 35, 90]);
    expect(drawn([group({ step: 5 }), kid], 7).open).toEqual(drawn([group({ step: 5 }), kid], 7).model);
    // A step of its own is its own.
    expect([4, 5, 6, 7].map((f) => x(f, { step: 2 }))).toEqual([20, 25, 45, 45]);
  });

  test("a stepped thing in a group that glides goes with the group", () => {
    const layers = [group({}, { posX: ramp(0, 0, 10, 10), posY: 0 }), box({ parent: "group", step: 5 }, { posX: ramp(0, 0, 10, 100), posY: 0 })];
    expect([4, 5, 6].map((f) => rounded(drawn(layers, f).model)[12]! + 5)).toEqual([4, 55, 56]);
    expect(drawn(layers, 6).open).toEqual(drawn(layers, 6).model);
  });
});

describe("a layer that ignores the camera", () => {
  const camera = { lens: 50, tracks: tracksOf({ zoom: 3, yaw: 30, lookX: ramp(0, 0, 10, 100) }) };

  test("is marked, and measured from the camera at rest", () => {
    const { layers, camera: seen } = frameRecipe(piece([box({ id: "far" }, { posZ: 60 }), box({ id: "stays", fixed: true }, { posZ: 60 })], { camera }), 5).picture;
    const [far, stays] = [layers.find((l) => l.id === "far")!, layers.find((l) => l.id === "stays")!];
    expect([far.fixed, stays.fixed]).toEqual([false, true]);
    const atRest = frameRecipe(piece([box({}, { posZ: 60 })]), 5);
    expect(seen.rest).toEqual(atRest.picture.camera.viewProj);
    expect(stays.depth).toBe(atRest.picture.layers[0]!.depth);
    expect(far.depth).not.toBeCloseTo(stays.depth, 3);
  });

  test("on a ring it faces the camera at rest", () => {
    const layers = [group({}, { posX: 50, posY: 50, tiltX: 90, radius: 30 }), box({ parent: "group", fixed: true, slot: { ring: 0, face: "camera" } })];
    near(layersAt(piece(layers, { camera }), 5).world(layers[1]!, 5).slice(0, 12), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  });

  test("goes along with a scene's origin like its camera does", () => {
    // A scene elsewhere in the world is looked at where it is. What is fixed in it stays where it is in the picture.
    const scenes = [sceneOf("s", 0, 100, { origin: [1000, 0, 0], camera: tracksOf({ lookX: 1050 }) })];
    const recipe = frameRecipe(piece([box({ scene: "s", fixed: true })], { scenes }), 0);
    near(recipe.picture.layers[0]!.model.slice(12, 15), [45, 45, 0]);
  });
});

describe("what is drawn over what", () => {
  const order = (layers: Layer[], over: Partial<Timeline> = {}, frame = 0): string[] => frameRecipe(piece(layers, over), frame).picture.layers.map((l) => l.id);

  test("a higher z is drawn later, whatever its depth", () => {
    expect(order([box({ id: "near", z: [0] }), box({ id: "far", z: [1] }, { posZ: 500 })])).toEqual(["near", "far"]);
    expect(order([box({ id: "over", z: [2] }), box({ id: "plain" }), box({ id: "under", z: [-1] }, { posZ: -40 }), box({ id: "half", z: [0.5] })])).toEqual(["under", "plain", "half", "over"]);
  });

  test("the number of a group counts before those of what is in it", () => {
    expect(order([box({ id: "face", z: [5] }), box({ id: "badge", z: [5, 1] }), box({ id: "back", z: [5, -1] }), box({ id: "six", z: [6] }), box({ id: "four", z: [4, 9] })])).toEqual(["four", "back", "face", "badge", "six"]);
    // What has no number is as high as a 0, so these two are on one level.
    expect(order([box({ id: "a", z: [5, 0] }), box({ id: "b", z: [5] }), box({ id: "c", z: [0] }), box({ id: "d" })])).toEqual(["c", "d", "a", "b"]);
  });

  test("what ignores the camera is over what does not, on the same z", () => {
    expect(order([box({ id: "frame", fixed: true }, { posZ: 500 }), box({ id: "scene" }), box({ id: "top", z: [1] })])).toEqual(["scene", "frame", "top"]);
    // Among themselves they go far to near as well, as seen from the camera at rest.
    const behind = { camera: { lens: 50, tracks: tracksOf({ yaw: 180 }) } };
    const pair = (fixed: boolean): Layer[] => [box({ id: "a", fixed }, { posZ: -20 }), box({ id: "b", fixed }, { posZ: 20 })];
    expect(order(pair(false), behind)).toEqual(["a", "b"]);
    expect(order(pair(true), behind)).toEqual(["b", "a"]);
  });

  test("the pieces of one thing are one thing: another layer is behind all of them or before all of them", () => {
    // Two letters side by side on a sign that is turned away from the camera, and a card that stands across the sign's
    // plane between them in depth: behind the near letter, before the far one.
    const sign = { tiltY: 60 };
    const letter = (id: string, x: number, of: string | null): Layer => box({ id, parent: "group", of }, { posX: x, posY: 0 });
    const card = box({ id: "card", shape: { kind: "rect", w: 100, h: 100, radius: 0 } }, { posX: 50, posY: 50 });
    const layers = (of: string | null): Layer[] => [group({}, sign), letter("l1", -30, of), letter("l2", 30, of), card];
    const alone = order(layers(null));
    expect([alone.indexOf("l1") < alone.indexOf("card"), alone.indexOf("l2") < alone.indexOf("card")].sort()).toEqual([false, true]);
    const together = order(layers("text"));
    expect(Math.abs(together.indexOf("l1") - together.indexOf("l2"))).toBe(1);
    expect(together.indexOf("l1")).toBeLessThan(together.indexOf("l2"));
  });

  test("a piece that leaves the others' plane goes by itself, and so do they", () => {
    const letter = (id: string, x: number, z: number): Layer => box({ id, of: "text" }, { posX: x, posY: 50, posZ: z });
    const card = box({ id: "card", shape: { kind: "rect", w: 100, h: 100, radius: 0 } }, { posX: 50, posY: 50, posZ: 0 });
    // All on one plane behind the card, all on one before it, and one on its way through.
    expect(order([letter("l1", 30, 10), letter("l2", 60, 10), card])).toEqual(["l1", "l2", "card"]);
    expect(order([letter("l1", 30, -10), letter("l2", 60, -10), card])).toEqual(["card", "l1", "l2"]);
    expect(order([letter("l1", 30, 10), letter("l2", 60, -10), card])).toEqual(["l1", "card", "l2"]);
  });
});
