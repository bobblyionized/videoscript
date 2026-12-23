import { describe, expect, test } from "vitest";
import { compileOk, layerOf, scene, sceneOf, textOf, timelineOf } from "../testing.js";
import { SHUTTER, cameraAt } from "./camera.js";
import { canonicalJson } from "./canonical.js";
import { EASINGS } from "./easing.js";
import type { Key, Layer, RGBA, ShapeSpec, Timeline, Track, Tracks } from "./ir.js";
import { identity, project, transformPoint, type Vec3 } from "./mat.js";
import { shapeBox } from "./placement.js";
import { frameRecipe, type DrawLayer } from "./recipe.js";

const key = (v: number): Tracks[string] => ({ keys: [{ f: 0, v }] });
const ramp = (a: number, b: number, f0: number, f1: number): Tracks[string] => ({ keys: [{ f: f0, v: a }, { f: f1, v: b, ease: EASINGS.linear! }] });

const layer = (id: string, over: Partial<Layer> = {}): Layer =>
  layerOf(id, { shape: { kind: "rect", w: 200, h: 100, radius: 0 }, fill: { kind: "solid", color: [1, 0, 0, 1] }, ...over });
const timeline = (layers: Layer[], over: Partial<Timeline> = {}): Timeline => timelineOf(layers, { scenes: [sceneOf("s1", 0, 60)], ...over });

/** The fixture from the plan: a backdrop, a moving card, a far ellipse, and a child inside a turned, half-faded group. */
function fixture(cardScale = 1): Layer[] {
  return [
    layer("bg", { kind: "backdrop", shape: null, fill: { kind: "solid", color: [0, 0, 0, 1] } }),
    layer("card", {
      scene: "s1", end: 60, shape: { kind: "rect", w: 400, h: 300, radius: 0 },
      tracks: { posX: ramp(0, 600, 0, 30), ...(cardScale === 1 ? {} : { scaleX: key(cardScale), scaleY: key(cardScale) }) },
    }),
    layer("far", { shape: { kind: "ellipse", w: 100, h: 100 }, tracks: { posZ: key(1500) } }),
    layer("g", { kind: "group", shape: null, fill: null, tracks: { rotate: key(90), opacity: key(0.5) } }),
    layer("kid", { parent: "g", shape: { kind: "rect", w: 50, h: 50, radius: 0 }, tracks: { posX: key(100), opacity: key(0.5) } }),
  ];
}

const tl = timeline(fixture());
const withCamera = (cam: Record<string, number>, opts: { cardScale?: number } = {}): Timeline =>
  timeline(fixture(opts.cardScale ?? 1), { camera: { lens: 50, tracks: Object.fromEntries(Object.entries(cam).map(([k, v]) => [k, key(v)])) } });

describe("camera", () => {
  test("the default camera maps the frame one to one", () => {
    const vp = frameRecipe(tl, 0).picture.camera.viewProj; // f = 50 x 1080 / 36 = 1500
    const a = project(vp, [0, 0, 0]);
    expect(a.x).toBeCloseTo(-1, 6);
    expect(a.y).toBeCloseTo(1, 6);
    expect(a.w).toBeCloseTo(1500, 6);
    const b = project(vp, [1080, 1920, 0]);
    expect(b.x).toBeCloseTo(1, 6);
    expect(b.y).toBeCloseTo(-1, 6);
  });

  test("a layer at depth f appears at half size", () => {
    expect(project(frameRecipe(tl, 0).picture.camera.viewProj, [1080, 960, 1500]).x).toBeCloseTo(0.5, 6);
  });

  test("zoom 200% doubles a depth-0 layer", () => {
    expect(project(frameRecipe(withCamera({ zoom: 2 }), 0).picture.camera.viewProj, [810, 960, 0]).x).toBeCloseTo(1, 6);
  });

  test("look moves what is centred", () => {
    const p = project(frameRecipe(withCamera({ lookX: 200, lookY: 300 }), 0).picture.camera.viewProj, [200, 300, 0]);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(0, 6);
  });

  test("yaw 90 puts the eye on the side; pitch raises it; roll turns the picture clockwise", () => {
    const side = cameraAt(withCamera({ yaw: 90 }), 0).eye;
    expect(side[0]).toBeCloseTo(2040, 4);
    expect(side[1]).toBeCloseTo(960, 4);
    expect(side[2]).toBeCloseTo(0, 4);
    expect(cameraAt(withCamera({ pitch: 30 }), 0).eye[1]).toBeCloseTo(960 - 750, 4);
    const p = project(frameRecipe(withCamera({ roll: 90 }), 0).picture.camera.viewProj, [1080, 960, 0]);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(-0.5625, 6);
  });

  test("pitch is clamped so the camera never looks straight down its own up vector", () => {
    const r = frameRecipe(withCamera({ pitch: 90 }), 0);
    expect(r.picture.camera.viewProj.every(Number.isFinite)).toBe(true);
    expect(cameraAt(withCamera({ pitch: 500 }), 0).eye).toEqual(cameraAt(withCamera({ pitch: 89 }), 0).eye);
  });
});

describe("layers", () => {
  test("layers active at the frame, far to near, source order on ties", () => {
    const r = frameRecipe(tl, 15);
    expect(r.picture.layers.map((l) => l.id)).toEqual(["bg", "far", "card", "kid"]);
    expect(r.picture.layers[0]).toMatchObject({ kind: "backdrop", width: 1080, height: 1920, model: identity() });
    // The card belongs to a scene that ends at frame 60.
    expect(frameRecipe(tl, 60).picture.layers.map((l) => l.id)).toEqual(["bg", "far", "kid"]);
  });

  test("model, shutter open and shutter close", () => {
    expect(SHUTTER).toBe(0.25);
    const card = frameRecipe(tl, 15).picture.layers.find((l) => l.id === "card")!;
    const centre = transformPoint(card.model, [200, 150, 0]);
    expect(centre[0]).toBeCloseTo(300, 6);
    expect(centre[1]).toBeCloseTo(960, 6);
    expect(centre[2]).toBeCloseTo(0, 6);
    expect(transformPoint(card.model, [0, 0, 0])[0]).toBeCloseTo(100, 6);
    expect(transformPoint(card.open, [200, 150, 0])[0]).toBeCloseTo(295, 6); // frame 14.75
    expect(transformPoint(card.close, [200, 150, 0])[0]).toBeCloseTo(305, 6); // frame 15.25
    expect(card.depth).toBeCloseTo(1500, 6);
    expect([card.width, card.height, card.ax, card.ay]).toEqual([400, 300, 0.5, 0.5]);
  });

  test("groups move and fade their children and are not drawn", () => {
    const kid = frameRecipe(tl, 15).picture.layers.find((l) => l.id === "kid")!;
    const centre = transformPoint(kid.model, [25, 25, 0]);
    expect(centre[0]).toBeCloseTo(540, 6);
    expect(centre[1]).toBeCloseTo(1060, 6);
    expect(centre[2]).toBeCloseTo(0, 6);
    expect(kid.opacity).toBeCloseTo(0.25, 6);
  });

  test("a child is hidden while its group is not alive", () => {
    const t = timeline([
      layer("g", { kind: "group", shape: null, fill: null, start: 30, end: 60 }),
      layer("child", { parent: "g" }),
    ]);
    expect(frameRecipe(t, 10).picture.layers).toEqual([]);
    expect(frameRecipe(t, 40).picture.layers.map((l) => l.id)).toEqual(["child"]);
  });

  test("a scene origin shifts its elements", () => {
    const t = timeline([layer("a", { scene: "s1", shape: { kind: "rect", w: 400, h: 300, radius: 0 } })], {
      scenes: [sceneOf("s1", 0, 60, { origin: [2000, 0, 0] })],
    });
    const centre = transformPoint(frameRecipe(t, 0).picture.layers[0]!.model, [200, 150, 0]);
    expect(centre[0]).toBeCloseTo(2540, 6);
    expect(centre[1]).toBeCloseTo(960, 6);
    expect(centre[2]).toBeCloseTo(0, 6);
  });

  test("rotation, tilt and scale turn about the anchor", () => {
    const m = frameRecipe(timeline([layer("a", { tracks: { posX: key(300), posY: key(400), rotate: key(90), scaleX: key(2), scaleY: key(2) } })]), 0).picture.layers[0]!.model;
    // The box centre (100, 50) is the anchor, so it lands on the position whatever the rotation and scale.
    const centre = transformPoint(m, [100, 50, 0]);
    expect(centre[0]).toBeCloseTo(300, 6);
    expect(centre[1]).toBeCloseTo(400, 6);
    // 10 px right of the anchor: doubled, then a quarter turn clockwise puts it below.
    const right = transformPoint(m, [110, 50, 0]);
    expect(right[0]).toBeCloseTo(300, 6);
    expect(right[1]).toBeCloseTo(420, 6);
    // Positive tilt about the vertical axis sends the right edge away from the viewer.
    const tilted = frameRecipe(timeline([layer("a", { tracks: { tiltY: key(90) } })]), 0).picture.layers[0]!.model;
    expect(transformPoint(tilted, [200, 50, 0])[2]).toBeCloseTo(100, 6);
  });

  test("motionBlur off pins open and close to the frame", () => {
    const t = timeline(fixture().map((l) => (l.id === "card" ? { ...l, motionBlur: false } : l)));
    const card = frameRecipe(t, 15).picture.layers.find((l) => l.id === "card")!;
    expect(card.open).toEqual(card.model);
    expect(card.close).toEqual(card.model);
  });

  test("animated shape numbers and fill are resolved in the recipe", () => {
    const [blue, sky]: [RGBA, RGBA] = [[0, 0, 1, 1], [0, 0.5, 1, 1]];
    const a = frameRecipe(timeline([layer("a", { tracks: { w: ramp(100, 200, 0, 30) }, colors: { fill: { keys: [{ f: 0, c: blue }, { f: 15, c: sky, ease: { kind: "hold" } }] } } })]), 15).picture.layers[0]!;
    expect(a.shape).toEqual({ kind: "rect", w: 150, h: 100, radius: 0 });
    expect(a.width).toBe(150);
    expect(a.fill).toEqual({ kind: "solid", color: [0, 0.5, 1, 1] });
    // The anchor stays at the centre of the box as the box grows.
    expect(transformPoint(a.model, [75, 50, 0])[0]).toBeCloseTo(540, 6);
  });

  test("trim tracks become a range; without them the whole outline is drawn", () => {
    const a = frameRecipe(timeline([layer("a", { tracks: { trimStart: key(0.25), trimEnd: key(0.75) } })]), 0).picture.layers[0]!;
    expect(a.trim).toEqual([0.25, 0.75]);
    expect(frameRecipe(timeline([layer("b")]), 0).picture.layers[0]!.trim).toBeNull();
  });

  test("a text has the box that the compiler gave it, and its model shifts by the anchor as a shape's does", () => {
    const t = timeline([textOf("t", "hi"), textOf("corner", "hi", { anchorX: 0, anchorY: 1 })], { glyphs: { a: "M0 0" } });
    const recipe = frameRecipe(t, 0);
    const [middle, corner] = recipe.picture.layers as [DrawLayer, DrawLayer];
    expect([middle.width, middle.height]).toEqual([96, 96]);
    expect(transformPoint(middle.model, [0, 0, 0])).toEqual([492, 912, 0]);
    expect(transformPoint(corner.model, [0, 0, 0])).toEqual([540, 864, 0]);
    // The outlines are those of the timeline, and not a copy for each frame.
    expect(recipe.glyphs).toBe(t.glyphs);
  });

  test("an image uses its source size unless it has size tracks", () => {
    const sources = { abc: { id: "abc", kind: "image" as const, path: "a.png", duration: 0, width: 640, height: 480 } };
    const img = layer("i", { kind: "image", shape: null, fill: null, source: "abc" });
    expect(frameRecipe(timeline([img], { sources }), 0).picture.layers[0]).toMatchObject({ width: 640, height: 480 });
    expect(frameRecipe(timeline([{ ...img, tracks: { w: key(320), h: key(240) } }], { sources }), 0).picture.layers[0]).toMatchObject({ width: 320, height: 240 });
    expect(frameRecipe(timeline([{ ...img, source: "missing" }], { sources }), 0).picture.layers[0]).toMatchObject({ width: 0, height: 0 });
  });

  test("a line without a pos is where its points say, in the frame, in a scene elsewhere and in a group", () => {
    const line = (over: Partial<Layer> = {}): Layer => layer("l", { shape: { kind: "line", x1: 300, y1: 40, x2: 100, y2: 240 }, fill: null, ...over });
    /** Where the box of the line begins and ends in the world. */
    const box = (t: Timeline): Vec3[] => {
      const d = frameRecipe(t, 0).picture.layers.find((l) => l.id === "l")!;
      return [transformPoint(d.model, [0, 0, 0]), transformPoint(d.model, [d.width, d.height, 0])];
    };
    expect(box(timeline([line()]))).toEqual([[100, 40, 0], [300, 240, 0]]);
    // The anchor is the point it turns about, and does not push it aside.
    expect(box(timeline([line({ anchorX: 0, anchorY: 1 })]))).toEqual([[100, 40, 0], [300, 240, 0]]);
    // In a group the points are offsets from the group, as a child's `pos` is.
    expect(box(timeline([layer("g", { kind: "group", shape: null, fill: null, tracks: { posX: key(500), posY: key(600) } }), line({ parent: "g" })]))).toEqual([[600, 640, 0], [800, 840, 0]]);
    // With a pos, the line's anchor is put there, like every other element's.
    expect(box(timeline([line({ tracks: { posX: key(540), posY: key(960) } })]))).toEqual([[440, 860, 0], [640, 1060, 0]]);
  });

  test("shapeBox for each kind", () => {
    expect(shapeBox({ kind: "rect", w: 400, h: 300, radius: 20 })).toEqual({ w: 400, h: 300 });
    expect(shapeBox({ kind: "ellipse", w: 200, h: 100 })).toEqual({ w: 200, h: 100 });
    expect(shapeBox({ kind: "poly", sides: 6, r: 50 })).toEqual({ w: 100, h: 100 });
    expect(shapeBox({ kind: "star", points: 5, r: 80, inner: 30 })).toEqual({ w: 160, h: 160 });
    expect(shapeBox({ kind: "line", x1: 100, y1: 40, x2: 0, y2: 10 })).toEqual({ w: 100, h: 30 });
    expect(shapeBox({ kind: "path", d: "M 10 20 L 110 70" })).toEqual({ w: 100, h: 50 });
  });

  test("a path is read once, however many frames ask for its size", () => {
    let read = 0;
    const shape: ShapeSpec = { kind: "path", get d() { return read++, "M 10 20 L 110 70"; } };
    for (let i = 0; i < 9; i++) expect(shapeBox(shape)).toEqual({ w: 100, h: 50 });
    expect(read).toBe(1);
  });
});

describe("robustness", () => {
  test("out of range frames give an empty recipe instead of throwing", () => {
    expect(frameRecipe(tl, -5).picture.layers).toEqual([]);
    expect(frameRecipe(tl, 100000).picture.layers).toEqual([]);
  });

  test("degenerate values never produce NaN or Infinity", () => {
    for (const cam of [{ zoom: 0 }, { zoom: -3 }, { zoom: 1e9 }]) {
      for (const scale of [0, 1]) {
        const r = frameRecipe(withCamera(cam, { cardScale: scale }), 15);
        const nums = [...r.picture.camera.viewProj, ...r.picture.camera.open, ...r.picture.camera.close, ...r.picture.layers.flatMap((l) => [...l.model, ...l.open, ...l.close, l.depth])];
        expect(nums.every(Number.isFinite)).toBe(true);
        expect(() => canonicalJson(r)).not.toThrow();
      }
    }
  });

  test("a layer behind the camera has a negative depth and finite matrices", () => {
    const d = frameRecipe(timeline([layer("a", { tracks: { posZ: key(-99999) } })]), 0).picture.layers[0]!;
    expect(d.depth).toBeLessThan(0);
    expect(d.model.every(Number.isFinite)).toBe(true);
  });

  test("a parent cycle does not hang", () => {
    const t = timeline([layer("a", { parent: "b" }), layer("b", { parent: "a" })]);
    expect(() => frameRecipe(t, 0)).not.toThrow();
  });
});

describe("finish", () => {
  test("defaults", () => {
    const r = frameRecipe(tl, 7);
    expect(r.finish).toEqual({
      exposure: 0, contrast: 1, saturation: 1, temperature: 0, vignette: 0, grain: 0, rgbsplit: 0,
      flash: 0, flashColor: [1, 1, 1], seed: 7,
    });
    expect([r.frame, r.width, r.height]).toEqual([7, 1080, 1920]);
  });

  test("finish and camera tracks are evaluated at the frame, with shutter matrices for the camera", () => {
    const t = timeline([], {
      finish: { saturation: ramp(1, 0, 0, 10), flash: ramp(1, 0, 0, 10), flashR: key(1), flashG: key(0), flashB: key(0) },
      camera: { lens: 50, tracks: { zoom: ramp(1, 2, 0, 30) } },
    });
    const r = frameRecipe(t, 5);
    expect(r.finish.saturation).toBeCloseTo(0.5, 6);
    expect(r.finish).toMatchObject({ flash: expect.closeTo(0.5, 6), flashColor: [1, 0, 0] });
    expect(r.picture.camera.open).not.toEqual(r.picture.camera.viewProj);
    expect(r.picture.camera.close).not.toEqual(r.picture.camera.viewProj);
  });

  test("a blur of the whole frame is done to its picture, and is one that can be drawn", () => {
    const blurs = (blur: Track): number[] => [0, 5, 10].map((f) => frameRecipe(timeline([], { finish: { blur } }), f).picture.blur);
    expect(blurs(ramp(0, 40, 0, 10))).toEqual([0, 20, 40]);
    // What is added to it, or an easing that shoots past its end, may ask for less than none, or for more than there is.
    expect(blurs(ramp(-40, 400, 0, 10))).toEqual([0, 180, 200]);
    expect(frameRecipe(tl, 0).picture.blur).toBe(0);
    expect(frameRecipe(tl, 0).finish).not.toHaveProperty("blur");
  });
});

test("a flash has a colour only while there is one to see", () => {
  // The colour of a flash is held from its start on, and before the first one its track already has that value.
  const finish = { flash: { keys: [{ f: 0, v: 0, ease: { kind: "hold" as const } }, { f: 30, v: 1, ease: { kind: "hold" as const } }, { f: 34, v: 0, ease: EASINGS.linear! }] }, flashR: key(1), flashG: key(0.5), flashB: key(0) };
  const colours = [0, 29, 30, 33, 34, 60].map((f) => frameRecipe(timeline([], { finish }), f).finish.flashColor);
  expect(colours).toEqual([[1, 1, 1], [1, 1, 1], [1, 0.5, 0], [1, 0.5, 0], [1, 1, 1], [1, 1, 1]]);
});

describe("draw order", () => {
  const ids = (t: Timeline, f = 0): string[] => frameRecipe(t, f).picture.layers.map((l) => l.id);
  const group = (tracks: Tracks): Layer => layer("g", { kind: "group", shape: null, fill: null, tracks });
  const card = (over: Partial<Layer> = {}): Layer => layer("card", { parent: "g", shape: { kind: "rect", w: 760, h: 940, radius: 0 }, ...over });
  const bar = (id: string, x: number, y: number): Layer =>
    layer(id, { parent: "g", shape: { kind: "rect", w: 300, h: 40, radius: 0 }, tracks: { posX: key(x), posY: key(y) } });
  const orbit = (yaw: number, pitch = 0): Partial<Timeline> => ({ camera: { lens: 50, tracks: { yaw: key(yaw), pitch: key(pitch) } } });

  test("layers lying in one plane keep source order, however their group is turned", () => {
    for (const tiltY of [-60, -28, 0, 28, 60]) {
      for (const tiltX of [-40, 0, 40]) {
        const t = timeline([group({ tiltY: key(tiltY), tiltX: key(tiltX) }), card(), bar("left", -200, 300), bar("right", 200, -300)]);
        expect(ids(t), `tilt ${tiltX} ${tiltY}`).toEqual(["card", "left", "right"]);
      }
    }
  });

  test("layers lying in one plane keep source order while the camera orbits", () => {
    for (const yaw of [-40, -12, 12, 40]) {
      const flat = timeline([layer("a", { tracks: { posX: key(300) } }), layer("b", { tracks: { posX: key(700) } }), layer("c", { tracks: { posX: key(500), posY: key(1000) } })], orbit(yaw, 8));
      expect(ids(flat), `yaw ${yaw}`).toEqual(["a", "b", "c"]);
      const grouped = timeline([group({}), card(), bar("left", -200, 300), bar("right", 200, -300)], orbit(yaw, 8));
      expect(ids(grouped), `yaw ${yaw}`).toEqual(["card", "left", "right"]);
    }
  });

  test("a text on a card is in the card's plane", () => {
    const label = textOf("label", "Halo", { parent: "g", tracks: { posX: key(250), posY: key(-300) } });
    for (const tiltY of [-50, 28, 50]) {
      expect(ids(timeline([group({ tiltY: key(tiltY) }), card(), label])), `tilt ${tiltY}`).toEqual(["card", "label"]);
    }
  });

  test("layers in separate planes go far to near, whatever the source order", () => {
    const t = timeline([layer("near", { tracks: { posZ: key(-200) } }), layer("far", { tracks: { posZ: key(900) } }), layer("mid")]);
    expect(ids(t)).toEqual(["far", "mid", "near"]);
    expect(ids(timeline([layer("near", { tracks: { posZ: key(-200) } }), layer("far", { tracks: { posZ: key(900) } }), layer("mid")], orbit(25, 10)))).toEqual(["far", "mid", "near"]);
  });

  test("a layer lifted off its group's plane is drawn over it, and under it once the group has turned its back", () => {
    const build = (tiltY: number): Timeline => timeline([
      group({ tiltY: key(tiltY) }),
      layer("badge", { parent: "g", shape: { kind: "rect", w: 100, h: 100, radius: 0 }, tracks: { posX: key(300), posZ: key(-40) } }),
      card(),
    ]);
    expect(ids(build(0))).toEqual(["card", "badge"]);
    expect(ids(build(40))).toEqual(["card", "badge"]);
    expect(ids(build(-40))).toEqual(["card", "badge"]);
    expect(ids(build(150))).toEqual(["badge", "card"]);
  });

  test("what stands on a floor is in front of the floor, wherever the floor's centre is", () => {
    // The floor's centre is nearer the camera than the post, but every corner of the post is on the camera's side of the floor.
    // It is so high that it reaches over the part of the floor that is seen.
    for (const [tiltX, high] of [[80, 300], [-80, 800]] as const) {
      const post = layer("post", { shape: { kind: "rect", w: 200, h: high, radius: 0 }, tracks: { posY: key(1200), posZ: key(800) } });
      const floor = layer("floor", { shape: { kind: "rect", w: 4000, h: 4000, radius: 0 }, tracks: { posY: key(1500), tiltX: key(tiltX) } });
      expect(ids(timeline([post, floor])), `tilt ${tiltX}`).toEqual(["floor", "post"]);
      expect(ids(timeline([floor, post])), `tilt ${tiltX}`).toEqual(["floor", "post"]);
    }
  });

  test("a tile turning on the card it sits on stays on top of the card", () => {
    for (const tiltY of [20, 70, 110, 160]) {
      const tile = layer("tile", { parent: "g", shape: { kind: "rect", w: 200, h: 200, radius: 0 }, tracks: { posX: key(150), tiltY: key(tiltY) } });
      expect(ids(timeline([group({ tiltY: key(15) }), card(), tile])), `tilt ${tiltY}`).toEqual(["card", "tile"]);
      expect(ids(timeline([group({ tiltY: key(-35), tiltX: key(20) }), card(), tile])), `tilt ${tiltY}`).toEqual(["card", "tile"]);
    }
  });

  test("layers in one plane that do not overlap put no order on each other", () => {
    // `a` is in front of the wall and `b` is behind it. They share a plane but never overlap on screen,
    // so their source order must not stand in the way of drawing b, then the wall, then a.
    const a = layer("a", { shape: { kind: "rect", w: 200, h: 200, radius: 0 }, tracks: { posX: key(200) } });
    const b = layer("b", { shape: { kind: "rect", w: 200, h: 200, radius: 0 }, tracks: { posX: key(900) } });
    const wall = layer("wall", { shape: { kind: "rect", w: 3000, h: 600, radius: 0 }, tracks: { tiltY: key(70) } });
    const drawn = ids(timeline([a, b, wall]));
    const eyeSideFirst = drawn.indexOf("wall") < drawn.indexOf("a") ? ["b", "wall", "a"] : ["a", "wall", "b"];
    expect(drawn).toEqual(eyeSideFirst);
    expect(drawn.indexOf("wall")).toBe(1);
  });

  test("every layer is drawn once, in the same order every time, whatever the planes do", () => {
    // A fixed scramble of tilted, scaled and shifted layers: some planes cross, some face away, one has no size at all.
    let seed = 12345;
    const rnd = (): number => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const layers = Array.from({ length: 40 }, (_, i) => layer(`l${i}`, {
      shape: { kind: "rect", w: 100 + 500 * rnd(), h: 100 + 500 * rnd(), radius: 0 },
      tracks: { posX: key(1080 * rnd()), posY: key(1920 * rnd()), posZ: key(1200 * rnd() - 300), tiltX: key(360 * rnd()), tiltY: key(360 * rnd()), rotate: key(360 * rnd()),
        ...(i === 7 ? { scaleX: key(0), scaleY: key(0) } : {}) },
    }));
    const t = timeline(layers, orbit(20, 10));
    const first = ids(t);
    expect([...first].sort()).toEqual(layers.map((l) => l.id).sort());
    expect(ids(t)).toEqual(first);
    for (const l of frameRecipe(t, 0).picture.layers) expect(Number.isFinite(l.depth)).toBe(true);
  });

  test("a flat piece of many layers is simply in source order", () => {
    const many = Array.from({ length: 500 }, (_, i) => layer(`l${i}`, { tracks: { posX: key((i * 37) % 1080), posY: key((i * 91) % 1920) } }));
    expect(ids(timeline(many))).toEqual(many.map((l) => l.id));
  });
});

describe("the shutter does not cross a cut", () => {
  const HOLD = { kind: "hold" } as const;
  const step = (before: number, after: number, at: number): Tracks[string] => ({ keys: [{ f: 0, v: before, ease: HOLD }, { f: at, v: after, ease: HOLD }] });

  test("on the first frame after a camera cut, the shutter opens in the new shot", () => {
    const t = timeline([layer("a")], { camera: { lens: 50, tracks: { zoom: step(1, 2, 30), lookX: step(540, 2540, 30) } } });
    const r = frameRecipe(t, 30);
    expect(r.picture.camera.open).toEqual(r.picture.camera.viewProj);
    expect(r.picture.camera.close).toEqual(r.picture.camera.viewProj);
    // The frame before the cut is wholly in the old shot.
    const before = frameRecipe(t, 29);
    expect(before.picture.camera.open).toEqual(before.picture.camera.viewProj);
    expect(before.picture.camera.close).toEqual(before.picture.camera.viewProj);
    expect(before.picture.camera.viewProj).not.toEqual(r.picture.camera.viewProj);
  });

  test("a layer that steps is not smeared from where it was", () => {
    const t = timeline([layer("a", { tracks: { posX: step(0, 600, 30), rotate: step(0, 90, 30), scaleX: step(1, 3, 30) } })]);
    const r = frameRecipe(t, 30).picture.layers[0]!;
    expect(r.open).toEqual(r.model);
    expect(r.close).toEqual(r.model);
    const before = frameRecipe(t, 29).picture.layers[0]!;
    expect(before.open).toEqual(before.model);
    expect(before.close).toEqual(before.model);
  });

  test("a group's step carries to its children, and a size step to the box", () => {
    const t = timeline([
      layer("g", { kind: "group", shape: null, fill: null, tracks: { posX: step(100, 900, 30) } }),
      layer("kid", { parent: "g", shape: { kind: "rect", w: 100, h: 100, radius: 0 }, tracks: { w: step(100, 400, 30) } }),
    ]);
    const r = frameRecipe(t, 30).picture.layers[0]!;
    expect(r.width).toBe(400);
    expect(r.open).toEqual(r.model);
    expect(r.close).toEqual(r.model);
  });

  test("a cut between frames: the frame before it closes before it, the frame after opens after it", () => {
    const t = timeline([layer("a", { tracks: { posX: step(0, 600, 30.1) } })]);
    const at30 = frameRecipe(t, 30).picture.layers[0]!;
    expect(transformPoint(at30.model, [100, 50, 0])[0]).toBeCloseTo(0, 9);
    expect(at30.close).toEqual(at30.model);
    expect(at30.open).toEqual(at30.model);
    const at31 = frameRecipe(t, 31).picture.layers[0]!;
    expect(transformPoint(at31.model, [100, 50, 0])[0]).toBeCloseTo(600, 9);
    expect(at31.open).toEqual(at31.model);
  });

  test("a step into a move: the shutter opens on the step and closes along the move", () => {
    const t = timeline([layer("a", { tracks: { posX: { keys: [{ f: 0, v: 0, ease: HOLD }, { f: 30, v: 100, ease: HOLD }, { f: 40, v: 200, ease: EASINGS.linear! }] } } })]);
    const r = frameRecipe(t, 30).picture.layers[0]!;
    expect(r.open).toEqual(r.model);
    expect(transformPoint(r.close, [100, 50, 0])[0]).toBeCloseTo(100 + 10 * SHUTTER, 6);
  });

  test("a move into a revert: the last frame of the move closes on the move, and the revert opens clean", () => {
    // What the compiler writes for `zoom 100% -> 120%` in a scene that ends at 60: the move, then a hold key back to the default.
    const zoom = { keys: [{ f: 0, v: 1, ease: HOLD }, { f: 60, v: 1.2, ease: EASINGS.linear! }, { f: 60, v: 1, ease: HOLD }] };
    const t = timeline([layer("a")], { camera: { lens: 50, tracks: { zoom } } });
    const last = frameRecipe(t, 59);
    expect(last.picture.camera.open).not.toEqual(last.picture.camera.viewProj);
    expect(last.picture.camera.close).not.toEqual(last.picture.camera.viewProj);
    const next = frameRecipe(t, 60);
    expect(next.picture.camera.open).toEqual(next.picture.camera.viewProj);
    expect(next.picture.camera.close).toEqual(next.picture.camera.viewProj);
    expect(next.picture.camera.viewProj).toEqual(frameRecipe(t, 0).picture.camera.viewProj);
  });

  test("a real move is still blurred", () => {
    const t = timeline([layer("a", { tracks: { posX: ramp(0, 600, 0, 30) } })], { camera: { lens: 50, tracks: { zoom: ramp(1, 2, 0, 30) } } });
    const r = frameRecipe(t, 15);
    expect(transformPoint(r.picture.layers[0]!.open, [100, 50, 0])[0]).toBeCloseTo(300 - 20 * SHUTTER, 6);
    expect(transformPoint(r.picture.layers[0]!.close, [100, 50, 0])[0]).toBeCloseTo(300 + 20 * SHUTTER, 6);
    expect(r.picture.camera.open).not.toEqual(r.picture.camera.viewProj);
  });

  test("one key where two moves meet is no cut; a second key on its frame makes it one, though the value is the same", () => {
    const meet = (...extra: Key[]): DrawLayer => {
      const posX = { keys: [{ f: 0, v: 0 }, { f: 30, v: 300, ease: EASINGS.linear! }, ...extra, { f: 60, v: 600, ease: EASINGS.linear! }] };
      return frameRecipe(timeline([layer("a", { tracks: { posX } })]), 30).picture.layers[0]!;
    };
    const through = meet();
    expect(transformPoint(through.open, [100, 50, 0])[0]).toBeCloseTo(300 - 10 * SHUTTER, 6);
    expect(transformPoint(through.close, [100, 50, 0])[0]).toBeCloseTo(300 + 10 * SHUTTER, 6);
    // What the compiler writes at the edge of a scene whose last value is the next scene's first.
    const cut = meet({ f: 30, v: 300, ease: HOLD });
    expect(transformPoint(cut.open, [100, 50, 0])[0]).toBeCloseTo(300, 6);
    expect(transformPoint(cut.close, [100, 50, 0])[0]).toBeCloseTo(300 + 10 * SHUTTER, 6);
  });
});

describe("the shutter of a layer whose size moves", () => {
  /** Where the corners of a layer's box, as it is at the frame, are at one end of the shutter. */
  const corners = (l: { width: number; height: number }, m: number[]): number[][] =>
    ([[0, 0], [l.width, 0], [l.width, l.height], [0, l.height]] as const).map(([x, y]) => transformPoint(m, [x, y, 0]).slice(0, 2));
  const grow = (over: Partial<Layer> = {}): Timeline => timeline([layer("a", { shape: { kind: "ellipse", w: 100, h: 100 }, tracks: { posX: key(500), posY: key(500), w: ramp(100, 400, 0, 30), h: ramp(100, 250, 0, 30) }, ...over })]);

  test("the texture of the frame is stretched to the size at that time, about the anchor: growth blurs evenly on every side", () => {
    const l = frameRecipe(grow(), 15).picture.layers[0]!;
    expect([l.width, l.height]).toEqual([expect.closeTo(250, 6), expect.closeTo(175, 6)]);
    // A quarter of a frame earlier the box is 2.5 px narrower and 1.25 px lower, still centred on (500, 500).
    const at = (w: number, h: number): unknown[] => [[500 - w / 2, 500 - h / 2], [500 + w / 2, 500 - h / 2], [500 + w / 2, 500 + h / 2], [500 - w / 2, 500 + h / 2]].map((p) => p.map((v) => expect.closeTo(v, 5)));
    expect(corners(l, l.model)).toEqual(at(250, 175));
    expect(corners(l, l.open)).toEqual(at(250 - 10 * SHUTTER, 175 - 5 * SHUTTER));
    expect(corners(l, l.close)).toEqual(at(250 + 10 * SHUTTER, 175 + 5 * SHUTTER));
  });

  test("with another anchor, the anchored side stays where it is", () => {
    const l = frameRecipe(grow({ anchorX: 0, anchorY: 1 }), 15).picture.layers[0]!;
    for (const m of [l.open, l.model, l.close]) {
      const [topLeft, , , bottomLeft] = corners(l, m);
      expect(bottomLeft).toEqual([expect.closeTo(500, 5), expect.closeTo(500, 5)]);
      expect(topLeft![0]).toBeCloseTo(500, 5);
    }
    expect(corners(l, l.close)[1]![0]).toBeCloseTo(750 + 10 * SHUTTER, 5);
  });

  test("a size that rests, and one that steps, leave the shutter alone", () => {
    const still = frameRecipe(timeline([layer("a", { tracks: { w: key(300), h: key(80) } })]), 10).picture.layers[0]!;
    expect(still.open).toEqual(still.model);
    expect(still.close).toEqual(still.model);
  });

  test("a box with no size at the frame gives finite matrices", () => {
    const l = frameRecipe(timeline([layer("a", { tracks: { w: ramp(0, 300, 10, 40), h: ramp(0, 300, 10, 40) } })]), 10).picture.layers[0]!;
    expect([l.width, l.height]).toEqual([0, 0]);
    for (const v of [...l.open, ...l.model, ...l.close]) expect(Number.isFinite(v)).toBe(true);
  });
});

describe("the draw order of a text", () => {
  const words = (text: string, size: number, x: number, y: number, over: Partial<Layer> = {}): Layer => textOf("text", text, { tracks: { posX: key(x), posY: key(y) }, ...over }, size);
  const ids = (t: Timeline): string[] => frameRecipe(t, 0).picture.layers.map((l) => l.id);

  test("a text that crosses a tilted layer is ordered as a rect in its place would be", () => {
    // The text's position is behind the plane of the tilted card, and its letters run through it to the other side.
    const card = layer("card", { shape: { kind: "rect", w: 300, h: 300, radius: 0 }, tracks: { posX: key(240), posY: key(240), tiltY: key(10) } });
    const small = { width: 480, height: 480 };
    for (const x of [200, 240, 280]) {
      const plank = layer("text", { shape: { kind: "rect", w: 270, h: 40, radius: 0 }, tracks: { posX: key(x), posY: key(240) } });
      expect(ids(timeline([card, plank], small)), `rect at ${x}`).toEqual(["card", "text"]);
      expect(ids(timeline([card, words("HELLO WORLD", 40, x, 240)], small)), `text at ${x}`).toEqual(["card", "text"]);
    }
  });

  test("a text wholly behind a tilted layer is still drawn before it", () => {
    const card = layer("card", { shape: { kind: "rect", w: 300, h: 300, radius: 0 }, tracks: { tiltY: key(10) } });
    expect(ids(timeline([card, words("HELLO", 40, 540, 960, { tracks: { posX: key(540), posY: key(960), posZ: key(400) } })]))).toEqual(["text", "card"]);
  });

  test("a text without letters, or with a size that is no number, is ordered by its position", () => {
    for (const [text, size] of [["", 40], ["x", Number.NaN], ["x", 0], ["\n\n", 40]] as const) {
      const order = ids(timeline([layer("card", { tracks: { tiltY: key(20) } }), words(text, size, 540, 960)]));
      expect(order.sort()).toEqual(["card", "text"]);
    }
  });
});

describe("the thing that a layer is a part of", () => {
  const numbers = (body: string, frame = 5): (number | null)[] => frameRecipe(compileOk(scene(body)), frame).picture.layers.map((l) => l.thing);

  test("is the outermost group around it, by its number in the order in which they are drawn", () => {
    expect(numbers("group:\n  rect 9 9\n  group:\n    rect 9 9\nrect 9 9\nrow:\n  rect 9 9\n  text \"a\"")).toEqual([0, 0, 1, 2, 2]);
    // What is behind is drawn first, and the ground is no part of anything.
    expect(numbers("bg red\nrect 9 9\ngroup:\n  pos 50px 50px 400px\n  rect 9 9\n  rect 9 9")).toEqual([null, 0, 0, 1]);
  });

  test("is in a picture the one that it is of", () => {
    const { layers } = frameRecipe(compileOk(scene("rect 9 9\ngroup:\n  blur 2px\n  group:\n    rect 9 9\n  rect 9 9")), 5).picture;
    expect(layers.map((l) => l.thing)).toEqual([0, 1]);
    expect(layers[1]!.picture!.layers.map((l) => l.thing)).toEqual([0, 0]);
  });

  test("is for what lies over it while it comes that thing", () => {
    expect(numbers("rect 9 9\nrect 9 9:\n  in cover red 1s\nrect 9 9", 2)).toEqual([0, 1, 1, 2]);
  });

  test("is the same for its copies", () => {
    expect(numbers("rect 9 9\ngroup:\n  echo 2 every 1f\n  pos 10px 10px -> 90px 90px\n  rect 9 9\n  ellipse 9 9")).toEqual([0, 1, 1, 1, 1, 1, 1]);
  });
});
