import { describe, expect, test } from "vitest";
import { layerOf, strokeOf, timelineOf } from "../testing.js";
import { EASINGS } from "./easing.js";
import type { EffectKind, Layer, Timeline, Tracks } from "./ir.js";
import { project, transformPoint } from "./mat.js";
import type { Picture } from "./picture.js";
import { SHUTTER } from "./camera.js";
import { frameRecipe, type DrawLayer } from "./recipe.js";
import { frameKeys } from "./segments.js";

const key = (v: number): Tracks[string] => ({ keys: [{ f: 0, v }] });
const ramp = (a: number, b: number, f0: number, f1: number): Tracks[string] => ({ keys: [{ f: f0, v: a }, { f: f1, v: b, ease: EASINGS.linear! }] });
const keys = (values: Record<string, number>): Tracks => Object.fromEntries(Object.entries(values).map(([name, v]) => [name, key(v)!]));

/** A panel, 400 x 200 and in the middle of a frame of 1080 x 1920 unless it says otherwise. */
const panel = (id: string, over: Partial<Layer> = {}): Layer =>
  layerOf(id, { kind: "group", shape: { kind: "rect", w: 400, h: 200, radius: 0 }, fill: null, clip: true, flat: true, ...over });
const group = (id: string, over: Partial<Layer> = {}): Layer => layerOf(id, { kind: "group", shape: null, fill: null, ...over });
const child = (id: string, parent: string, values: Record<string, number> = {}, over: Partial<Layer> = {}): Layer => layerOf(id, { parent, tracks: keys(values), ...over });

const F = 1500; // 50 mm on 1080 px
const at = (layers: Layer[], frame = 0, over: Partial<Timeline> = {}) => frameRecipe(timelineOf(layers, over), frame);
const named = (picture: Picture, id: string): DrawLayer => {
  const found = picture.layers.find((layer) => layer.id === id);
  if (found === undefined) throw new Error(`no layer ${id} among ${picture.layers.map((l) => l.id).join(", ")}`);
  return found;
};
/** Where a point of a layer's box is seen in the picture the layer is in, in the picture's pixels. */
const seen = (picture: Picture, layer: DrawLayer, u: number, v: number, when: "model" | "open" | "close" = "model"): [number, number] => {
  const camera = when === "model" ? picture.camera.viewProj : picture.camera[when];
  const p = project(camera, transformPoint(layer[when], [u * layer.width, v * layer.height, 0]));
  return [((p.x + 1) / 2) * picture.width, ((1 - p.y) / 2) * picture.height];
};
/** Where a point of a layer that is in the picture of `outer` is seen on the frame. */
const seenThrough = (picture: Picture, outer: DrawLayer, layer: DrawLayer, u: number, v: number): [number, number] => {
  const [x, y] = seen(outer.picture!, layer, u, v);
  const p = project(picture.camera.viewProj, transformPoint(outer.model, [x, y, 0]));
  return [((p.x + 1) / 2) * picture.width, ((1 - p.y) / 2) * picture.height];
};
const near = (a: readonly number[], b: readonly number[], digits = 6): void => a.forEach((v, i) => expect(v, `${i} of ${a.join(", ")}`).toBeCloseTo(b[i]!, digits));

describe("a panel's picture", () => {
  test("is one layer of the frame, with its children inside", () => {
    const { picture } = at([panel("p"), child("a", "p"), layerOf("b")]);
    expect(picture.layers.map((l) => [l.id, l.kind])).toEqual([["p", "picture"], ["b", "shape"]]);
    const p = named(picture, "p");
    expect(p).toMatchObject({ width: 400, height: 200, shape: null, fill: null, stroke: null, mask: null });
    expect(p.picture).toMatchObject({ width: 400, height: 200, edge: null, effects: [], clip: { at: { x: 0, y: 0, w: 400, h: 200, radius: 0 } } });
    expect(p.picture!.layers.map((l) => l.id)).toEqual(["a"]);
    expect(named(picture, "b").picture).toBeNull();
  });

  test("a layer at depth 0 is in the picture as it is, in the middle", () => {
    const p = named(at([panel("p"), child("a", "p", { posX: 50, posY: -20 })]).picture, "p").picture!;
    near(seen(p, named(p, "a"), 0, 0), [200, 30]);
    near(seen(p, named(p, "a"), 1, 1), [300, 130]);
  });

  test("a child at z 100 is drawn smaller by F / (F + 100)", () => {
    const p = named(at([panel("p"), child("a", "p", { posZ: 100 })]).picture, "p").picture!;
    const [left] = seen(p, named(p, "a"), 0, 0.5);
    const [right] = seen(p, named(p, "a"), 1, 0.5);
    expect(right - left).toBeCloseTo((100 * F) / (F + 100), 6);
    expect((right + left) / 2).toBeCloseTo(200, 6);
    expect(named(p, "a").depth).toBeCloseTo(F + 100, 6);
  });

  test("a tilted child keeps its perspective: the side that comes nearer is higher than the other", () => {
    const p = named(at([panel("p"), child("a", "p", { tiltY: 60 })]).picture, "p").picture!;
    const height = (u: number): number => seen(p, named(p, "a"), u, 1)[1] - seen(p, named(p, "a"), u, 0)[1];
    const sink = 50 * Math.sin(Math.PI / 3);
    expect(height(0)).toBeCloseTo((100 * F) / (F - sink), 6);
    expect(height(1)).toBeCloseTo((100 * F) / (F + sink), 6);
  });

  test("the panel's own tilt and the camera are not in its picture", () => {
    const plain = named(at([panel("p"), child("a", "p", { posX: 30 })]).picture, "p");
    const tilted = named(at([panel("p", { tracks: keys({ tiltY: 40, rotate: 10, posZ: 300 }) }), child("a", "p", { posX: 30 })], 0, { camera: { lens: 50, tracks: keys({ yaw: 30, zoom: 2 }) } }).picture, "p");
    expect(tilted.picture).toEqual(plain.picture);
    expect(tilted.model).not.toEqual(plain.model);
  });

  test("the fill is under what is in it and the line over it", () => {
    const stroke = strokeOf([0, 0, 0, 1], 6);
    const fill = { kind: "solid" as const, color: [1, 0, 0, 1] as [number, number, number, number] };
    const cut = named(at([panel("p", { fill, stroke }), child("a", "p")]).picture, "p").picture!;
    expect(cut.layers.map((l) => [l.id, l.kind])).toEqual([["p", "backdrop"], ["a", "shape"]]);
    expect(cut.layers[0]).toMatchObject({ fill, stroke: null, width: 400, height: 200 });
    expect(cut.edge).toMatchObject({ stroke, at: { w: 400, h: 200 } });
    const open = named(at([panel("p", { fill, stroke, clip: false, shape: { kind: "rect", w: 400, h: 200, radius: 30 } }), child("a", "p")]).picture, "p").picture!;
    expect(open.clip).toBeNull();
    expect(open.layers[0]).toMatchObject({ kind: "shape", shape: { kind: "rect", w: 400, h: 200, radius: 30 } });
  });

  test("a radius is no larger than half of the shorter side", () => {
    const p = named(at([panel("p", { shape: { kind: "rect", w: 400, h: 200, radius: 900 } }), child("a", "p")]).picture, "p");
    expect(p.picture!.clip!.at.radius).toBe(100);
  });

  test("one that grows keeps its picture where it is, and says how its box moves while the shutter is open", () => {
    const layers = [panel("p", { tracks: { w: ramp(400, 800, 0, 40) } }), child("a", "p", { posX: 50 })];
    const p = named(at(layers, 20).picture, "p");
    expect(p.width).toBe(600);
    const { at: box, open, close } = p.picture!.clip!;
    expect(box).toEqual({ x: 0, y: 0, w: 600, h: 200, radius: 0 });
    near([open.x, open.y, open.w, open.h], [1.25, 0, 597.5, 200]);
    near([close.x, close.y, close.w, close.h], [-1.25, 0, 602.5, 200]);
    // The plane does not stretch with it, and what stands still in the panel stands still on the plane.
    expect(p.open).toEqual(p.model);
    near(seen(p.picture!, named(p.picture!, "a"), 0.5, 0.5, "open"), [350, 100]);
    near(seen(p.picture!, named(p.picture!, "a"), 0.5, 0.5, "close"), [350, 100]);
  });

  test("one that grows out of its left edge takes its middle, and so its children, to the right", () => {
    const layers = [panel("p", { anchorX: 0, tracks: { w: ramp(400, 800, 0, 40) } }), child("a", "p"), child("deep", "p", { posZ: 500, posX: 100 })];
    const p = named(at(layers, 20).picture, "p");
    near([p.picture!.clip!.open.x, p.picture!.clip!.open.w], [0, 597.5]);
    near(seen(p.picture!, named(p.picture!, "a"), 0.5, 0.5, "open"), [298.75, 100]);
    near(seen(p.picture!, named(p.picture!, "a"), 0.5, 0.5, "close"), [301.25, 100]);
    // Its camera goes with its middle: what lies deeper is always as far from there.
    near(seen(p.picture!, named(p.picture!, "deep"), 0.5, 0.5, "open"), [298.75 + 75, 100]);
    near(seen(p.picture!, named(p.picture!, "deep"), 0.5, 0.5), [300 + 75, 100]);
  });

  test("its own move is the layer's and not the picture's", () => {
    const p = named(at([panel("p", { tracks: { posX: ramp(0, 400, 0, 40) } }), child("a", "p")], 20).picture, "p");
    expect(transformPoint(p.open, [200, 100, 0])[0]).toBeCloseTo(200 - 10 * SHUTTER, 9);
    expect(p.picture!.camera.open).toEqual(p.picture!.camera.viewProj);
    expect(named(p.picture!, "a").open).toEqual(named(p.picture!, "a").model);
    const still = named(at([panel("p", { motionBlur: false, tracks: { posX: ramp(0, 400, 0, 40), w: ramp(0, 400, 0, 40) } }), child("a", "p")], 20).picture, "p");
    expect(still.open).toEqual(still.model);
    expect(still.picture!.clip!.open).toEqual(still.picture!.clip!.at);
  });

  test("opacity stops at the picture: the panel's is the picture's, and a child has its own", () => {
    const { picture } = at([group("g", { tracks: keys({ opacity: 0.5 }) }), panel("p", { parent: "g", tracks: keys({ opacity: 0.5 }) }), group("h", { parent: "p", tracks: keys({ opacity: 0.4 }) }), child("a", "h", { opacity: 0.5 })]);
    expect(named(picture, "p").opacity).toBeCloseTo(0.25, 12);
    expect(named(named(picture, "p").picture!, "a").opacity).toBeCloseTo(0.2, 12);
  });

  test("a picture in a picture", () => {
    const { picture } = at([panel("p"), panel("q", { parent: "p", tracks: keys({ posX: 100 }), shape: { kind: "rect", w: 100, h: 50, radius: 0 } }), child("a", "q", { posX: 10 })]);
    const p = named(picture, "p").picture!;
    const q = named(p, "q");
    near(seen(p, q, 0, 0), [250, 75]);
    near(seen(q.picture!, named(q.picture!, "a"), 0.5, 0.5), [60, 25]);
  });

  test("depth, z and planes order what is in a picture, and what ignores the camera ignores nothing there", () => {
    const { picture } = at([panel("p"), child("near", "p", { posZ: -50 }), child("top", "p", {}, { z: [1] }), child("far", "p", { posZ: 50 }), child("pinned", "p", {}, { fixed: true })]);
    const p = named(picture, "p").picture!;
    expect(p.layers.map((l) => l.id)).toEqual(["far", "pinned", "near", "top"]);
    expect(named(p, "pinned").fixed).toBe(false);
    expect(p.camera.rest).toEqual(p.camera.viewProj);
  });

  test("one that has shrunk to nothing is not there, and one that is nearly nothing has a camera all the same", () => {
    for (const w of [0, 1e-9, -5]) expect(at([panel("p", { tracks: keys({ w }) }), child("a", "p")]).picture.layers).toEqual([]);
    const small = named(at([panel("p", { tracks: keys({ w: 0.01, h: 0.01 }) }), child("a", "p")]).picture, "p").picture!;
    expect(small.camera.viewProj.every(Number.isFinite)).toBe(true);
    expect([small.width, small.height]).toEqual([1, 1]);
    // Without a box to cut to, what is in it is still seen.
    expect(at([panel("p", { clip: false, tracks: keys({ w: 0, h: 0 }) }), child("a", "p")]).picture.layers.map((l) => l.id)).toEqual(["p"]);
  });

  test("a picture with nothing in it is not drawn, but a fill or a line is something", () => {
    expect(at([panel("p")]).picture.layers).toEqual([]);
    expect(at([group("g", { flat: true })]).picture.layers).toEqual([]);
    expect(at([panel("p", { fill: { kind: "solid", color: [1, 1, 1, 1] } })]).picture.layers).toHaveLength(1);
    expect(at([panel("p", { stroke: strokeOf([1, 1, 1, 1], 2) })]).picture.layers).toHaveLength(1);
  });

  test("the numbers of a very large one, and of one in a scene far out, stay numbers", () => {
    const { picture } = at([panel("p", { scene: "s", tracks: keys({ w: 1e6, h: 1e6, posZ: 1e5 }) }), child("a", "p", { posZ: -2000, posX: 1e6 })], 0, { scenes: [] });
    const numbers = (value: unknown): number[] => (typeof value === "number" ? [value] : typeof value === "object" && value !== null ? Object.values(value).flatMap(numbers) : []);
    expect(numbers(picture).every(Number.isFinite)).toBe(true);
  });
});

describe("a flat group", () => {
  test("is a picture as large as the frame, with the group's own point in its middle", () => {
    const { picture } = at([group("g", { flat: true, tracks: keys({ posX: 200, posY: 300 }) }), child("a", "g", { posX: 10 })]);
    const g = named(picture, "g");
    expect(g).toMatchObject({ kind: "picture", width: 1080, height: 1920, ax: 0.5, ay: 0.5 });
    expect(g.picture).toMatchObject({ clip: null, edge: null });
    near(seen(picture, g, 0.5, 0.5), [200, 300]);
    near(seenThrough(picture, g, named(g.picture!, "a"), 0.5, 0.5), [210, 300]);
  });

  test("tilts like a sheet: what is in it is pressed into its plane", () => {
    const { picture } = at([group("g", { flat: true, tracks: keys({ tiltY: 60 }) }), child("a", "g", { posZ: -100 }), child("b", "g", { posZ: 100 })]);
    const g = named(picture, "g");
    const [[ax], [bx]] = ["a", "b"].map((id) => seenThrough(picture, g, named(g.picture!, id), 0.5, 0.5)) as [[number, number], [number, number]];
    expect(Math.abs(ax - bx)).toBeLessThan(1e-6);
  });

  test("lies in the order of the frame by what is in it, and not by the frame's size", () => {
    // A card stands on edge far off to the side. A flat group that is as large as the frame would cross it.
    const layers = [
      group("g", { flat: true, tracks: keys({ posX: 200, posY: 960 }) }), child("a", "g"),
      layerOf("wall", { tracks: keys({ posX: 700, posY: 960, tiltY: 90, posZ: -40 }) }),
    ];
    expect(at(layers).picture.layers.map((l) => l.id)).toEqual(["g", "wall"]);
    expect(at([layers[2]!, layers[0]!, layers[1]!]).picture.layers.map((l) => l.id)).toEqual(["g", "wall"]);
  });
});

describe("a group that is one picture because of a blend or an effect", () => {
  /** A group that is pictured as it is seen, with two squares of 20 px, one before the other, and turned. */
  const thick = (over: Partial<Layer>, camera: Tracks = {}, values: Record<string, number> = { tiltY: 60 }) => {
    const small = { shape: { kind: "rect" as const, w: 20, h: 20, radius: 0 } };
    return at([group("g", { tracks: keys(values), ...over }), child("a", "g", { posZ: -100 }, small), child("b", "g", { posZ: 100 }, small)], 0, { camera: { lens: 50, tracks: camera } }).picture;
  };
  const places = (picture: Picture): [number, number][] => {
    const g = picture.layers.find((l) => l.id === "g" && l.kind === "picture");
    return ["a", "b"].map((id) => (g === undefined ? seen(picture, named(picture, id), 0.5, 0.5) : seenThrough(picture, g, named(g.picture!, id), 0.5, 0.5)));
  };
  const shadow = { effects: [{ kind: "shadow" as const, values: [10, 0, 0], tracks: {}, colors: [[0, 0, 0, 1] as [number, number, number, number]], colorTracks: {}, every: 0, seed: 0, from: 0 }] };

  test("is pictured as it is seen: tilted by 60 degrees, the squares stand far apart", () => {
    const [a, b] = places(thick(shadow)) as [[number, number], [number, number]];
    expect(Math.abs(a[0] - b[0])).toBeGreaterThan(170);
    expect(Math.abs(a[0] - b[0])).toBeLessThan(180);
    const [c, d] = places(thick({ ...shadow, flat: true })) as [[number, number], [number, number]];
    expect(Math.abs(c[0] - d[0])).toBeLessThan(1e-6);
  });

  test("everything in it is where it would be without, whatever turns", () => {
    const cases: [string, Record<string, number>, Tracks][] = [
      ["standing", {}, {}],
      ["tilted", { tiltY: 60, tiltX: 20 }, {}],
      ["edge on", { tiltY: 90 }, {}],
      ["turned and scaled", { tiltY: 40, rotate: 30, scaleX: 2, scaleY: 0.5 }, {}],
      ["far to the side", { tiltY: 60, posX: 100, posY: 200 }, {}],
      ["behind the middle", { tiltX: 50, posZ: 700 }, {}],
      ["seen from the side", { tiltY: 10 }, keys({ yaw: 50, pitch: 20 })],
      ["zoomed and rolled", { tiltY: 30 }, keys({ zoom: 3, roll: 40 })],
    ];
    for (const [name, values, camera] of cases) {
      const one = places(thick({ blend: "multiply" }, camera, values));
      const each = places(thick({}, camera, values));
      one.forEach((p, i) => p.forEach((v, k) => expect(Math.abs(v - each[i]![k]!), name).toBeLessThan(1e-3)));
    }
  });

  test("without a tilt its plane is the group's own, and moving it changes nothing inside that lies in it", () => {
    const small = { shape: { kind: "rect" as const, w: 20, h: 20, radius: 0 } };
    const inside = (values: Record<string, number>, posZ = 0, camera: Tracks = {}) => named(at([group("g", { tracks: keys(values), ...shadow }), child("a", "g", { posX: 40, posZ }, small)], 0, { camera: { lens: 50, tracks: camera } }).picture, "g").picture!;
    const still = inside({});
    near(seen(still, named(still, "a"), 0.5, 0.5), [580, 960]);
    // The whole picture, with its camera: it need not be drawn again.
    expect(inside({ posX: 123.4, posY: 77.7 })).toEqual(still);
    expect(inside({ posX: 123.4, posZ: 300 }, 0, keys({ lookX: 200, zoom: 2 }))).toEqual(still);
    expect(inside({ rotate: 33.3 })).toEqual(still);
    expect(inside({ scaleX: 1.7, scaleY: 1.7 })).toEqual(still);
    expect(inside({ tiltY: 5 })).not.toEqual(still);
    // What lies deeper is seen past what lies before it, and that is another view from every place.
    expect(inside({ posX: 123.4 }, 100)).not.toEqual(inside({}, 100));
  });

  test("a group around it that tilts shows inside it as well", () => {
    const small = { shape: { kind: "rect" as const, w: 20, h: 20, radius: 0 } };
    const layers = (over: Partial<Layer>): Layer[] => [
      group("outer", { tracks: keys({ tiltY: 60, posX: 300, posY: 500 }) }), group("g", { parent: "outer", tracks: keys({ posX: 40, rotate: 20 }), ...over }),
      child("a", "g", { posZ: -100 }, small), child("b", "g", { posZ: 100 }, small),
    ];
    const one = places(at(layers(shadow)).picture);
    const each = places(at(layers({})).picture);
    one.forEach((p, i) => near(p, each[i]!, 3));
    expect(Math.abs(one[0]![0] - one[1]![0])).toBeGreaterThan(150);
  });

  test("one in another, and one in a tilted panel, are seen as they would be there", () => {
    const small = { shape: { kind: "rect" as const, w: 20, h: 20, radius: 0 } };
    const inner = (over: Partial<Layer>, parent: string): Layer[] => [
      group("g", { parent, tracks: keys({ posX: 60, tiltY: 50 }), ...over }), child("a", "g", { posZ: -100 }, small), child("b", "g", { posZ: 100 }, small),
    ];
    const outer = (over: Partial<Layer>) => group("o", { tracks: keys({ posX: 300, posY: 400, tiltX: 30 }), ...over });
    const through = (picture: Picture, path: string[]): [number, number][] => ["a", "b"].map((id) => {
      let here = picture;
      const way = path.map((name) => {
        const layer = named(here, name);
        const from = here;
        here = layer.picture!;
        return { layer, from };
      });
      let p = seen(here, named(here, id), 0.5, 0.5);
      for (const { layer, from } of way.reverse()) {
        const q = project(from.camera.viewProj, transformPoint(layer.model, [p[0], p[1], 0]));
        p = [((q.x + 1) / 2) * from.width, ((1 - q.y) / 2) * from.height];
      }
      return p;
    });
    const plain = through(at([outer({}), ...inner({}, "o")]).picture, []);
    through(at([outer(shadow), ...inner(shadow, "o")]).picture, ["o", "g"]).forEach((p, i) => near(p, plain[i]!, 3));
    const inPanel = through(at([panel("p", { tracks: keys({ tiltX: 40 }) }), ...inner({}, "p")]).picture, ["p"]);
    through(at([panel("p", { tracks: keys({ tiltX: 40 }) }), ...inner(shadow, "p")]).picture, ["p", "g"]).forEach((p, i) => near(p, inPanel[i]!, 3));
  });

  test("a scene that stands elsewhere, and a camera that is there, make no difference", () => {
    const scenes = [{ name: "s", start: 0, end: 90, intent: null, notes: [], origin: [5000, 0, 2000] as [number, number, number], camera: keys({ lookX: 5540, lookZ: 2000 }), finish: {}, colors: {}, effects: [], transition: null }];
    const layers = (scene: string | null) => [group("g", { scene, ...shadow, tracks: keys({ tiltY: 60 }) }), child("a", "g", { posZ: -100 }, { scene }), child("b", "g", { posZ: 100 }, { scene })];
    const [there, here] = [places(at(layers("s"), 0, { scenes }).picture), places(at(layers(null)).picture)];
    there.forEach((p, i) => near(p, here[i]!, 4));
  });

  describe("that the camera has gone past", () => {
    const small = { shape: { kind: "rect" as const, w: 20, h: 20, radius: 0 } };
    /** A group with two squares far behind it, and a camera that stands `ahead` px past the frame's own plane, where the group is. */
    const flown = (over: Partial<Layer>, ahead: number, values: Record<string, number> = {}, more: Layer[] = []): Picture =>
      at([group("g", { tracks: keys(values), ...over }), child("a", "g", { posX: 40, posZ: 2000 }, small), child("b", "g", { posY: -70, posZ: 5000 }, small), ...more], 0, { camera: { lens: 50, tracks: keys({ lookX: 500, lookZ: F + ahead }) } }).picture;

    test("shows what is still before the camera where it would be without", () => {
      const cases: [string, number, Record<string, number>][] = [
        ["just now", 1, {}], ["on its plane", 0, {}], ["long ago", 1200, {}], ["to its side", 400, { posX: 90, posY: 1500 }],
        ["tilted, turned and larger", 500, { tiltY: 20, rotate: 30, scaleX: 1.5, scaleY: 1.5 }],
      ];
      for (const [name, ahead, values] of cases) {
        const [one, each] = [places(flown({ blend: "multiply" }, ahead, values)), places(flown({}, ahead, values))];
        one.forEach((p, i) => p.forEach((v, k) => expect(Math.abs(v - each[i]![k]!), name).toBeLessThan(1e-3)));
      }
    });

    test("has its effects as large as they are written: a pixel of its picture is one of the frame", () => {
      const picture = flown(shadow, 700);
      const g = named(picture, "g");
      near(seen(picture, g, 0, 0), [0, 0]);
      near(seen(picture, g, 1, 1), [1080, 1920]);
      // As large as it is itself, and turned with it.
      const turned = flown(shadow, 700, { rotate: 90, scaleX: 2, scaleY: 2 });
      const [[ax, ay], [bx, by]] = [seen(turned, named(turned, "g"), 0, 0), seen(turned, named(turned, "g"), 10 / 1080, 0)];
      near([bx - ax, by - ay], [0, 20]);
    });

    test("has its picture straight before the camera as soon as it is too near to be seen itself", () => {
      // That is a hundredth of the way to what the camera looks at, all through the shutter.
      const depth = (ahead: number, values: Record<string, number> = {}): number => named(flown(shadow, ahead, values), "g").depth;
      for (const ahead of [F / 100 - 0.1, 3, 0, -40]) expect(depth(-ahead), `${ahead}`).toBeCloseTo(F, 6);
      expect(depth(-F / 100 - 0.1)).toBeCloseTo(F / 100 + 0.1, 6);
    });

    test("is over what is before the camera, as it was when it came near", () => {
      const thing = layerOf("t", { ...small, tracks: keys({ posX: 540, posY: 960, posZ: 900 }) });
      for (const ahead of [-300, -2, 0, 5, 800]) expect(flown(shadow, ahead, {}, [thing]).layers.map((l) => l.id), `${ahead}`).toEqual(["t", "g"]);
      // Of two of them the one that is written later.
      const both = flown(shadow, 800, {}, [group("h", { ...shadow, tracks: keys({ posZ: -50 }) }), child("c", "h", { posZ: 3000 }, small), thing]);
      expect(both.layers.map((l) => l.id)).toEqual(["t", "g", "h"]);
    });

    test("covers as a mask what it would cover", () => {
      const cut = (ahead: number): Picture => flown({}, ahead, {}, [layerOf("m", { ...small, mask: { layer: "g", invert: false }, fixed: true })]);
      const [by, plain] = [named(cut(700), "m").mask!.layer, flown({}, 700)];
      for (const id of ["a", "b"]) {
        const [x, y] = seen(by.picture!, named(by.picture!, id), 0.5, 0.5);
        near(seen(cut(700), by, x / 1080, y / 1920), seen(plain, named(plain, id), 0.5, 0.5), 3);
      }
    });

    test("has an edge that goes over it where the picture is, though its own plane is behind", () => {
      const wiped = named(at([group("g", { wipe: { in: 0, out: 0, box: null }, tracks: { ...keys({ tiltX: 30 }), wipeIn: key(0.5)! } }), child("a", "g", { posZ: 2000 }, small)], 0, { camera: { lens: 50, tracks: keys({ lookZ: F + 300 }) } }).picture, "g");
      expect(wiped.edges!.length).toBeGreaterThan(0);
      for (const { x, y, d } of wiped.edges!) expect([x, y, d].every((v) => Number.isFinite(v) && Math.abs(v) < 5000), `${x} ${y} ${d}`).toBe(true);
    });
  });

  test("a card that faces the camera still does", () => {
    const ring = (over: Partial<Layer>) => at([
      group("g", { tracks: keys({ tiltX: 70, radius: 200, rotate: 15 }), ...over }),
      layerOf("a", { parent: "g", slot: { ring: 0, face: "camera" } }),
    ]).picture;
    const g = named(ring(shadow), "g");
    const plain = ring({});
    for (const [u, v] of [[0, 0], [1, 0], [1, 1]] as const) {
      const [x, y] = seenThrough(ring(shadow), g, named(g.picture!, "a"), u, v);
      const [px, py] = seen(plain, named(plain, "a"), u, v);
      expect(Math.hypot(x - px, y - py)).toBeLessThan(1);
    }
  });
});

describe("what moves in a picture that moves itself", () => {
  const small = { shape: { kind: "rect" as const, w: 20, h: 20, radius: 0 } };
  const shadow = { effects: [{ kind: "shadow" as const, values: [10, 0, 0], tracks: {}, colors: [[0, 0, 0, 1] as [number, number, number, number]], colorTracks: {}, every: 0, seed: 0, from: 0 }] };
  const times = ["open", "model", "close"] as const;
  /** Where a point is on the frame at a time of the shutter, through the pictures that are named: one that holds its motion stands where it is at the frame. */
  const onFrame = (picture: Picture, path: string[], u: number, v: number, when: (typeof times)[number]): [number, number] => {
    const [first, ...rest] = path as [string, ...string[]];
    const layer = named(picture, first);
    if (rest.length === 0) return seen(picture, layer, u, v, when);
    const [x, y] = onFrame(layer.picture!, rest, u, v, when);
    return seen(picture, layer, x / layer.width, y / layer.height, layer.picture!.holdsMotion ? "model" : when);
  };
  /** Asks of `a` and `b` in the group `g` that they are where they would be if `g` were not a picture, all through the shutter. */
  const asWithout = (layers: (over: Partial<Layer>) => Layer[], over: Partial<Timeline> = {}, path = ["g"], plainPath: string[] = []): Picture => {
    const [one, each] = [at(layers(shadow), 10, over).picture, at(layers({}), 10, over).picture];
    for (const id of ["a", "b"]) {
      for (const [u, v] of [[0, 0], [1, 1]] as const) for (const when of times) near(onFrame(one, [...path, id], u, v, when), onFrame(each, [...plainPath, id], u, v, when), 3);
    }
    return one;
  };
  const inside = [child("a", "g", { posX: -30, posZ: -100 }, small), child("b", "g", { posX: 30, posZ: 100 }, small)];

  test("is blurred once: its picture holds all of the motion, and stands still", () => {
    const moving = { tiltY: ramp(0, 90, 0, 20)!, posX: ramp(100, 700, 0, 20)!, rotate: ramp(0, 45, 0, 20)! };
    const picture = asWithout((over) => [group("g", { ...over, tracks: { ...keys({ posY: 600 }), ...moving } }), ...inside]);
    const g = named(picture, "g");
    expect(g.picture!.holdsMotion).toBe(true);
    // How far away a thing is in it is counted as it is in one that stands.
    for (const layer of g.picture!.layers) {
      const { viewProj } = g.picture!.camera;
      const middle = transformPoint(layer.model, [layer.ax * layer.width, layer.ay * layer.height, 0]);
      expect(project(viewProj, middle).w).toBeCloseTo(layer.depth, 4);
    }
  });

  test("the same when it is the camera that moves, and when a thing in it does", () => {
    const camera = { lens: 50, tracks: { yaw: ramp(-20, 40, 0, 20)!, lookX: ramp(300, 900, 0, 20)!, zoom: ramp(1, 2, 0, 20)! } };
    expect(named(asWithout((over) => [group("g", over), ...inside], { camera }), "g").picture!.holdsMotion).toBe(true);
    const slides = child("a", "g", {}, { ...small, tracks: { posX: ramp(200, -200, 0, 20)! } });
    const against = asWithout((over) => [group("g", { ...over, tracks: { posX: ramp(300, 700, 0, 20)! } }), slides, inside[1]!]);
    expect(named(against, "g").picture!.holdsMotion).toBe(true);
    // It goes as fast one way as the group goes the other, and so it is sharp.
    const [open, close] = [onFrame(against, ["g", "a"], 0, 0, "open"), onFrame(against, ["g", "a"], 0, 0, "close")];
    near(open, close, 4);
  });

  test("the same when the camera goes past its own point while the shutter is open", () => {
    const deep = [child("a", "g", { posX: -30, posZ: 900 }, small), child("b", "g", { posX: 30, posZ: 4000 }, small)];
    // At the frame it is there to the pixel; or it has been there just before, or will be just after.
    for (const late of [-30, 0, 30]) {
      const camera = { lens: 50, tracks: { lookX: key(500)!, lookZ: ramp(late, 2 * F + late, 0, 20)! } };
      const picture = asWithout((over) => [group("g", over), ...deep], { camera });
      // The finished picture stands still before the camera, for one that is broken up as well: all that moves is in it.
      const dots = at([group("g", { effects: [{ ...shadow.effects[0]!, kind: "halftone", values: [5, 10, 0] }] }), ...deep], 10, { camera }).picture;
      for (const [one, name] of [[picture, "shadow"], [dots, "halftone"]] as const) {
        const g = named(one, "g");
        const corners = times.map((when) => [...seen(one, g, 0, 0, g.picture!.holdsMotion ? "model" : when), ...seen(one, g, 1, 1, g.picture!.holdsMotion ? "model" : when)]);
        for (const corner of corners) near(corner, corners[1]!, 6);
        expect(corners[1]![2]! - corners[1]![0]!, name).toBeCloseTo(g.width, 6);
      }
    }
  });

  test("one that is broken into dots or rows takes them along, whatever moves in it", () => {
    const moving = { posX: ramp(100, 700, 0, 20)! };
    const slides = child("a", "g", {}, { ...small, tracks: { posX: ramp(0, 90, 0, 20)! } });
    const holds = (...kinds: EffectKind[]): boolean =>
      named(at([group("g", { tracks: moving, effects: kinds.map((kind) => ({ ...shadow.effects[0]!, kind, values: [5, 10, 0] })) }), slides], 10).picture, "g").picture!.holdsMotion;
    for (const kind of ["shadow", "glow", "gradientmap", "duotone", "invert", "tint", "rgbsplit", "zoomblur"] as const) expect(holds(kind), kind).toBe(true);
    for (const kind of ["threshold", "posterize", "halftone", "pixelate", "scramble", "displace", "grit"] as const) expect(holds("glow", kind), kind).toBe(false);
  });

  test("a group in which nothing moves is moved as a whole, and one that stands holds what moves in it", () => {
    const only = (tracks: Tracks, more: Layer[] = inside.map((layer) => ({ ...layer, tracks: { posX: layer.tracks.posX! } }))) => named(at([group("g", { ...shadow, tracks }), ...more], 10).picture, "g").picture!.holdsMotion;
    expect(only({ posX: ramp(100, 700, 0, 20)!, rotate: ramp(0, 90, 0, 20)!, scaleX: ramp(1, 2, 0, 20)!, scaleY: ramp(1, 2, 0, 20)! })).toBe(false);
    expect(only({}, [child("a", "g", {}, { tracks: { posX: ramp(0, 90, 0, 20)! } })])).toBe(false);
    expect(only({ posX: ramp(100, 700, 0, 20)! }, [child("a", "g", {}, { tracks: { posX: ramp(0, 90, 0, 20)! } })])).toBe(true);
    // One that is not to be blurred stays where it is all through the shutter, and one that ignores the camera stays when that moves.
    const deep = (over: Partial<Layer>, camera: Tracks = {}) => named(at([group("g", { ...shadow, ...over }), ...inside], 10, { camera: { lens: 50, tracks: camera } }).picture, "g").picture!.holdsMotion;
    const tiltY = ramp(0, 90, 0, 20)!;
    const posX = ramp(100, 700, 0, 20)!;
    expect(deep({ tracks: { tiltY, posX } })).toBe(true);
    expect(deep({ tracks: { tiltY, posX }, motionBlur: false })).toBe(false);
    // Its plane faces the camera. A tilt about its own point is all inside.
    expect(deep({ tracks: { tiltY } })).toBe(false);
    const orbit = { yaw: ramp(-20, 40, 0, 20)! };
    expect(deep({ tracks: keys({ posX: 200 }) }, orbit)).toBe(true);
    expect(deep({ tracks: keys({ posX: 200 }), fixed: true }, orbit)).toBe(false);
  });

  test("a picture in a picture, one in a panel, and a mask", () => {
    const outer = (over: Partial<Layer>) => group("o", { ...over, tracks: { ...keys({ posY: 700 }), posX: ramp(200, 500, 0, 20)!, tiltX: ramp(0, 40, 0, 20)! } });
    const g = (over: Partial<Layer>) => group("g", { parent: "o", ...over, tracks: { posX: ramp(90, 0, 0, 20)!, tiltY: ramp(80, 0, 0, 20)! } });
    const both = asWithout((over) => [outer(over), g(over), ...inside], {}, ["o", "g"]);
    expect(named(both, "o").picture!.holdsMotion).toBe(true);
    expect(named(named(both, "o").picture!, "g").picture!.holdsMotion).toBe(true);
    const inPanel = asWithout((over) => [panel("o", { tracks: { posX: ramp(200, 500, 0, 20)!, tiltX: ramp(0, 40, 0, 20)! } }), g(over), ...inside], {}, ["o", "g"], ["o"]);
    expect(named(inPanel, "o").picture!.holdsMotion).toBe(false);
    expect(named(named(inPanel, "o").picture!, "g").picture!.holdsMotion).toBe(true);

    // Two that are cut to one thing: that one is moved once, too.
    const m = child("m", "g", { posZ: 40 }, small);
    const cut = (over: Partial<Layer>) => at([group("g", { ...over, tracks: { tiltY: ramp(0, 90, 0, 20)!, posX: ramp(100, 700, 0, 20)! } }), ...inside.map((layer) => ({ ...layer, mask: { layer: "m", invert: false } })), m], 10).picture;
    const [one, each] = [cut(shadow), cut({})];
    const held = named(one, "g").picture!;
    expect(named(held, "a").mask!.layer).toBe(named(held, "b").mask!.layer);
    for (const when of times) {
      const [x, y] = seen(held, named(held, "a").mask!.layer, 0, 0, when);
      near(seen(one, named(one, "g"), x / 1080, y / 1920), seen(each, named(each, "a").mask!.layer, 0, 0, when), 3);
    }
  });
});

describe("a mask", () => {
  const masked = (invert = false): Partial<Layer> => ({ mask: { layer: "m", invert } });

  test("is on the layer it is for, and not among the layers itself", () => {
    const { picture } = at([layerOf("a", masked()), layerOf("m", { shape: { kind: "ellipse", w: 50, h: 50 }, tracks: keys({ posX: 5 }) })]);
    expect(picture.layers.map((l) => l.id)).toEqual(["a"]);
    expect(named(picture, "a").mask).toMatchObject({ invert: false, layer: { id: "m", kind: "shape", width: 50 } });
  });

  test("what is in a group that serves as one is not drawn either, and the group is one picture", () => {
    const { picture } = at([layerOf("a", masked(true)), group("m"), child("x", "m"), child("y", "m", { posX: 30 })]);
    expect(picture.layers.map((l) => l.id)).toEqual(["a"]);
    const { layer, invert } = named(picture, "a").mask!;
    expect(invert).toBe(true);
    expect(layer.kind).toBe("picture");
    expect(layer.picture!.layers.map((l) => l.id)).toEqual(["x", "y"]);
  });

  test("one mask can be used twice, and a mask can have one", () => {
    const { picture } = at([layerOf("a", masked()), layerOf("b", masked(true)), layerOf("m", { mask: { layer: "n", invert: false } }), layerOf("n")]);
    expect(picture.layers.map((l) => l.id)).toEqual(["a", "b"]);
    expect(named(picture, "a").mask!.layer.mask!.layer.id).toBe("n");
    expect(named(picture, "b").mask!.layer).toBe(named(picture, "a").mask!.layer);
  });

  test("one that is not there covers nothing", () => {
    const late = (invert: boolean) => at([layerOf("a", masked(invert)), layerOf("m", { start: 30 })]).picture.layers;
    expect(late(false)).toEqual([]);
    expect(late(true).map((l) => [l.id, l.mask])).toEqual([["a", null]]);
    // An empty group is there and has nothing to cover with.
    expect(at([layerOf("a", masked()), group("m")]).picture.layers).toEqual([]);
  });

  test("masks that go round in a ring end", () => {
    const { picture } = at([layerOf("a", masked()), layerOf("m", { mask: { layer: "n", invert: false } }), layerOf("n", { mask: { layer: "m", invert: true } })]);
    expect(() => JSON.stringify(picture)).not.toThrow();
  });

  test("a group with a mask is a flat picture, and its mask is beside it", () => {
    const { picture } = at([group("g", masked()), child("a", "g"), layerOf("m")]);
    expect(picture.layers.map((l) => [l.id, l.kind, l.mask?.layer.id])).toEqual([["g", "picture", "m"]]);
  });
});

describe("the key of a frame", () => {
  const keyOf = (layers: Layer[]): string => frameKeys(timelineOf(layers), (text) => text)(0);
  const piece = (names: [string, string, string, string], x = 5): Layer[] => [
    panel(names[0], { fill: { kind: "solid", color: [1, 1, 1, 1] } }),
    panel(names[1], { parent: names[0], mask: { layer: names[3], invert: false } }),
    child(names[2], names[1], { posX: x }),
    child(names[3], names[0]),
  ];

  test("does not have the names in it, at any depth, nor those of the masks", () => {
    expect(keyOf(piece(["card", "window", "dot", "hole"]))).toBe(keyOf(piece(["s/1", "s/2", "s/3", "s/4"])));
  });

  test("has everything else", () => {
    expect(keyOf(piece(["a", "b", "c", "d"]))).not.toBe(keyOf(piece(["a", "b", "c", "d"], 6)));
  });
});

describe("a blur that is added to an element's own", () => {
  const blurAt = (tracks: Tracks, frame = 0): number => named(at([layerOf("a", { tracks })], frame).picture, "a").blur;

  test("counts with it, and by itself", () => {
    expect(blurAt({ blur: key(10), dBlur: key(5) })).toBe(15);
    expect([0, 5, 10].map((frame) => blurAt({ dBlur: ramp(20, 0, 0, 10) }, frame))).toEqual([20, 10, 0]);
  });

  test("leaves it between nothing and the most there is", () => {
    expect(blurAt({ blur: key(10), dBlur: key(-20) })).toBe(0);
    expect(blurAt({ blur: key(150), dBlur: key(100) })).toBe(200);
  });

  test("makes one picture of a group", () => {
    const { picture } = at([group("g", { tracks: { dBlur: ramp(20, 0, 0, 10) } }), child("a", "g"), child("b", "g")]);
    expect(picture.layers.map((l) => [l.id, l.kind, l.blur])).toEqual([["g", "picture", 20]]);
  });
});
