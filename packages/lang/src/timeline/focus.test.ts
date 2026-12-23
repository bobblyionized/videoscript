import { describe, expect, test } from "vitest";
import { compile } from "../compile/compile.js";
import { codesOf, compileOk, inputOf, layerOf, sceneOf, timelineOf } from "../testing.js";
import type { Layer, Timeline, Track } from "./ir.js";
import type { Picture } from "./picture.js";
import { frameRecipe, type DrawLayer } from "./recipe.js";

const FOCAL = 1500; // lens 50 on 1080 px
const at = (v: number): Track => ({ keys: [{ f: 0, v }] });
const ramp = (v0: number, v1: number, f0: number, f1: number): Track => ({ keys: [{ f: f0, v: v0 }, { f: f1, v: v1, ease: { kind: "bezier", p: [0, 0, 1, 1] } }] });
const flat = (id: string, z: number, over: Partial<Layer> = {}): Layer => layerOf(id, { ...over, tracks: { posZ: at(z), ...over.tracks } });
const piece = (layers: Layer[], camera: Partial<Timeline["camera"]>, over: Partial<Timeline> = {}): Timeline => timelineOf(layers, { camera: { lens: 50, tracks: {}, ...camera }, ...over });
const drawn = (tl: Timeline, frame = 0): DrawLayer[] => frameRecipe(tl, frame).picture.layers;
const byId = (layers: DrawLayer[], id: string): DrawLayer => layers.find((l) => l.id === id)!;
/** How soft something is at a depth, as the engine works it out. */
const softAt = (layer: DrawLayer, depth: number): number => (layer.defocus === null ? 0 : layer.defocus.strength * Math.abs(1 - layer.defocus.focus / depth));

describe("depth of field in a recipe", () => {
  test("is the strength at infinity and the distance that is sharp", () => {
    const layers = drawn(piece([flat("a", 0), flat("b", 600), flat("c", 1800)], { tracks: { dof: at(40) } }));
    for (const layer of layers) expect(layer.defocus).toEqual({ strength: 40, focus: FOCAL });
    expect(softAt(byId(layers, "a"), FOCAL)).toBe(0);
    expect(softAt(byId(layers, "b"), FOCAL + 600)).toBeCloseTo(40 * (600 / 2100), 9);
  });

  test("is nothing without a dof, and with one of 0", () => {
    expect(drawn(piece([flat("a", 0)], {}))[0]!.defocus).toBeNull();
    expect(drawn(piece([flat("a", 0)], { tracks: { dof: at(0) } }))[0]!.defocus).toBeNull();
  });

  test("goes with the point the camera looks at, and with its distance", () => {
    expect(drawn(piece([flat("a", 0)], { tracks: { dof: at(40), lookZ: at(300), zoom: at(2) } }))[0]!.defocus!.focus).toBeCloseTo(FOCAL / 2, 6);
  });

  test("leaves out what has no depth: a backdrop, and what ignores the camera", () => {
    const layers = drawn(piece([layerOf("bg", { kind: "backdrop" }), flat("a", 0, { fixed: true }), flat("b", 0)], { tracks: { dof: at(40) } }));
    expect(layers.map((l) => [l.id, l.defocus !== null])).toEqual([["bg", false], ["b", true], ["a", false]].sort((x, y) => layers.findIndex((l) => l.id === x[0]) - layers.findIndex((l) => l.id === y[0])));
  });

  test("a panel is out of focus as a whole, and nothing in it by itself", () => {
    const panel = layerOf("p", { kind: "group", shape: { kind: "rect", w: 100, h: 100, radius: 0 }, clip: true, flat: true, fill: null, tracks: { posZ: at(900) } });
    const [p] = drawn(piece([panel, flat("a", 200, { parent: "p" })], { tracks: { dof: at(40) } }));
    expect(p!.defocus).toEqual({ strength: 40, focus: FOCAL });
    expect(p!.picture!.layers.map((l) => l.defocus)).toEqual([null]);
  });

  test("what is in a picture that keeps its depth is as soft as it is without it", () => {
    const glow = { kind: "glow" as const, values: [10, 1], tracks: {}, colors: [], colorTracks: {}, every: 0, seed: 0, from: 0 };
    const group = (over: Partial<Layer>): Layer => layerOf("g", { kind: "group", shape: null, fill: null, tracks: { posZ: at(700), scaleX: at(1.5), scaleY: at(1.5), tiltY: at(50) }, ...over });
    const child = flat("a", 40, { parent: "g", tracks: { posX: at(200) } });
    const tl = (over: Partial<Layer>): Timeline => piece([group(over), child], { tracks: { dof: at(60) } });
    const [plain] = drawn(tl({}));
    const [pictured] = drawn(tl({ effects: [glow] }));
    expect(pictured!.defocus).toBeNull();
    const inner: Picture = pictured!.picture!;
    const [seen] = inner.layers;
    // In the scene: a radius in output pixels. In the picture: in its own, of which some fit into one of the output's.
    const scale = (1.5 * FOCAL) / (FOCAL + 700);
    expect(softAt(seen!, seen!.depth) * scale).toBeCloseTo(softAt(plain!, plain!.depth), 6);
    expect(softAt(plain!, plain!.depth)).toBeGreaterThan(5);
  });
});

describe("focus on an element", () => {
  const near = flat("near", -300);
  const far = flat("far", 900);

  test("is the distance of its middle along the camera's axis", () => {
    const [{ defocus }] = drawn(piece([near, far], { tracks: { dof: at(40) }, focus: [{ of: "far", weight: at(1) }] })) as [DrawLayer];
    expect(defocus).toEqual({ strength: 40, focus: FOCAL + 900 });
  });

  test("is that of the middle of a group which is not at the group's own point", () => {
    const group = layerOf("g", { kind: "group", shape: null, fill: null, tracks: { posZ: at(200), tiltY: at(90) } });
    const tl = piece([group, near], { tracks: { dof: at(40) }, focus: [{ of: "g", middle: [30, 0, 0], weight: at(1) }] });
    expect(drawn(tl)[0]!.defocus!.focus).toBeCloseTo(FOCAL + 230, 6);
  });

  test("moves from one to the other as its steps say", () => {
    const tl = piece([near, far], { tracks: { dof: at(40) }, focus: [{ of: "near", weight: ramp(1, 0, 0, 10) }, { of: "far", weight: ramp(0, 1, 0, 10) }] });
    expect([0, 5, 10].map((f) => drawn(tl, f)[0]!.defocus!.focus)).toEqual([FOCAL - 300, FOCAL + 300, FOCAL + 900]);
  });

  test("goes along with what moves, and with the group that moves it", () => {
    const group = layerOf("g", { kind: "group", shape: null, fill: null, tracks: { posZ: ramp(0, 400, 0, 10) } });
    const tl = piece([group, flat("a", 100, { parent: "g" }), near], { tracks: { dof: at(40) }, focus: [{ of: "a", weight: at(1) }] });
    expect([0, 10].map((f) => byId(drawn(tl, f), "near").defocus!.focus)).toEqual([FOCAL + 100, FOCAL + 500]);
  });

  test("stays where the thing was last when it is gone, and is the look point for one that is not there", () => {
    const gone = flat("gone", 500, { end: 5 });
    const focus = (of: string): number => drawn(piece([near, gone], { tracks: { dof: at(40) }, focus: [{ of, weight: at(1) }] }), 20)[0]!.defocus!.focus;
    expect(focus("gone")).toBe(FOCAL + 500);
    expect(focus("nobody")).toBe(FOCAL);
  });

  test("never lies behind the camera", () => {
    const { focus } = drawn(piece([near, flat("behind", -4000)], { tracks: { dof: at(40) }, focus: [{ of: "behind", weight: at(1) }] }))[0]!.defocus!;
    expect(focus).toBeGreaterThan(0);
  });

  test("a scene that has a dof has its own focus with it", () => {
    const scenes = [sceneOf("a", 0, 10), sceneOf("b", 10, 20, { camera: { dof: at(10) } })];
    const tl = piece([near, far], { tracks: { dof: at(40) }, focus: [{ of: "far", weight: at(1) }] }, { scenes });
    expect(drawn(tl, 5)[0]!.defocus).toEqual({ strength: 40, focus: FOCAL + 900 });
    expect(drawn(tl, 15)[0]!.defocus).toEqual({ strength: 10, focus: FOCAL });
  });
});

describe("blur and effects in a recipe", () => {
  const shadow = { kind: "shadow" as const, values: [10, 0, 5], tracks: {}, colors: [[0, 0, 0, 1]] as [number, number, number, number][], colorTracks: {}, every: 0, seed: 7, from: 0 };

  test("a blur is a number, never below nothing", () => {
    expect(drawn(piece([flat("a", 0)], {}))[0]!.blur).toBe(0);
    expect(drawn(piece([flat("a", 0, { tracks: { blur: ramp(20, 0, 0, 10) } })], {}), 5)[0]!.blur).toBe(10);
    // An easing that shoots past its end does not turn it round.
    expect(drawn(piece([flat("a", 0, { tracks: { blur: at(-3) } })], {}))[0]!.blur).toBe(0);
    expect(drawn(piece([flat("a", 0, { tracks: { blur: at(900) } })], {}))[0]!.blur).toBe(200);
  });

  test("a blurred group is one picture as it is seen", () => {
    const group = layerOf("g", { kind: "group", shape: null, fill: null, tracks: { blur: at(12) } });
    const layers = drawn(piece([group, flat("a", 0, { parent: "g" })], {}));
    expect(layers.map((l) => [l.id, l.kind, l.blur])).toEqual([["g", "picture", 12]]);
    expect(layers[0]!.picture!.layers[0]!.blur).toBe(0);
  });

  test("an effect has its numbers as they are at the frame", () => {
    const moving = { ...shadow, tracks: { 0: ramp(10, 30, 0, 10) } };
    expect(drawn(piece([flat("a", 0, { effects: [moving] })], {}), 5)[0]!.effects).toEqual([{ kind: "shadow", values: [20, 0, 5], colors: [[0, 0, 0, 1]], seed: 7 }]);
  });

  test("one that does nothing, or not yet, is left out", () => {
    const kinds = (frame: number, ...effects: Layer["effects"]): string[] => drawn(piece([flat("a", 0, { effects })], {}), frame)[0]!.effects.map((e) => e.kind);
    expect(kinds(0, shadow)).toEqual(["shadow"]);
    expect(kinds(0, { ...shadow, colors: [[0, 0, 0, 0]] })).toEqual([]);
    expect([9, 10].map((f) => kinds(f, { ...shadow, from: 10 }))).toEqual([[], ["shadow"]]);
    const glow = (values: number[]): Layer["effects"][number] => ({ ...shadow, kind: "glow", values, colors: [] });
    expect(kinds(0, glow([0, 1]), glow([10, 0]), glow([10, 1]))).toEqual(["glow"]);
  });

  test("what is random has a seed for each step, and none where nothing is", () => {
    const seeds = (every: number): number[] => [0, 1, 2, 3, 4].map((f) => drawn(piece([flat("a", 0, { effects: [{ ...shadow, every }] })], {}), f)[0]!.effects[0]!.seed);
    expect(new Set(seeds(0)).size).toBe(1);
    const stepped = seeds(2);
    expect([stepped[0] === stepped[1], stepped[2] === stepped[3]]).toEqual([true, true]);
    expect(new Set(stepped).size).toBe(3);
  });

  test("effects of what moves in steps stand still with it", () => {
    const moving = { ...shadow, tracks: { 0: ramp(0, 60, 0, 60) } };
    const blurs = [0, 9, 10, 19].map((f) => Math.round(drawn(piece([flat("a", 0, { step: 10, effects: [moving] })], {}), f)[0]!.effects[0]!.values[0]! * 1e6) / 1e6);
    expect(blurs).toEqual([0, 0, 10, 10]);
  });

  test("a picture is measured with what its layers have around them", () => {
    const glow = { ...shadow, kind: "glow" as const, values: [10, 1], colors: [] };
    const group = (inner: Partial<Layer>): Timeline => piece([
      layerOf("g", { kind: "group", shape: null, fill: null, effects: [glow] }), flat("a", 0, { parent: "g", ...inner }),
      // Runs through the group's plane at a slant, so the order depends on how far the group reaches.
      flat("wall", 0, { tracks: { tiltY: at(60), posX: at(700) } }),
    ], {});
    expect(() => drawn(group({ tracks: { blur: at(150) } }))).not.toThrow();
    expect(drawn(group({})).map((l) => l.id).sort()).toEqual(["g", "wall"]);
  });
});

describe("dof in a script", () => {
  const text = (...lines: string[]): string => ['project "t" 1080x1920 @30', ...lines, ""].join("\n");
  const only = (...lines: string[]): { code: string; message: string } => {
    const { diagnostics } = compile(inputOf(text(...lines)));
    expect(diagnostics.map((d) => d.message)).toHaveLength(1);
    return { code: diagnostics[0]!.code, message: diagnostics[0]!.message };
  };

  test("belongs to the camera, of the piece or of a scene", () => {
    const tl = compileOk(text("dof 30px", "scene s for 1s:", "  dof 10px -> 60px ease linear over 10f", "  rect 1 1"));
    expect(tl.camera.tracks.dof).toEqual({ keys: [{ f: 0, v: 30 }] });
    expect(tl.camera.focus).toBeUndefined();
    expect(drawn(tl, 5)[0]!.defocus!.strength).toBe(35);
  });

  test("focus names an element, and a step may name another", () => {
    const tl = compileOk(text("scene s for 2s:", "  dof 40px focus a -> 40px focus b ease linear over 10f -> 20px ease linear over 10f", "  rect 1 1:  #a", "    pos 0 0 -300", "  rect 1 1:  #b", "    pos 0 0 900"));
    const focus = [0, 5, 10, 20].map((f) => drawn(tl, f)[0]!.defocus!);
    expect(focus.map((d) => [d.strength, Math.round(d.focus)])).toEqual([[40, 1200], [40, 1800], [40, 2400], [20, 1500]]);
  });

  test("two lines follow each other", () => {
    const tl = compileOk(text("scene s for 2s:", "  dof 40px focus a", "  dof 40px focus b at 30f", "  rect 1 1:  #a", "    pos 0 0 -300", "  rect 1 1:  #b", "    pos 0 0 900"));
    expect([0, 29, 30].map((f) => Math.round(drawn(tl, f)[0]!.defocus!.focus))).toEqual([1200, 1200, 2400]);
  });

  /** Two things to focus on, 1200 and 2400 px away, and one in a copy that is 1800 px away. */
  const THINGS = ["  rect 1 1:  #a", "    pos 0 0 -300", "  rect 1 1:  #b", "    pos 0 0 900", "  repeat 2:  #row", "    pos 0 0 ($i * 300)", "    rect 1 1  #in"];
  const focusOn = (tl: Timeline, frames: number[]): number[][] => frames.map((f) => drawn(tl, f)[0]!.defocus!).map((d) => [Math.round(d.strength), Math.round(d.focus)]);

  test("a step that holds keeps what is in focus, and a line that starts again goes back to it at once", () => {
    const tl = compileOk(text("scene s for 2s:", "  dof 40px focus a -> hold 5f -> 20px focus b ease linear over 5f every 20f times 2", ...THINGS));
    expect(focusOn(tl, [0, 5, 10, 19, 20, 25, 30, 59])).toEqual([[40, 1200], [40, 1200], [20, 2400], [20, 2400], [40, 1200], [40, 1200], [20, 2400], [20, 2400]]);
    // The strength ends as it began, and what is in focus does not.
    const same = compileOk(text("scene s for 2s:", "  dof 40px focus a -> 40px focus b ease linear over 10f loop times 2", ...THINGS));
    expect(focusOn(same, [0, 5, 9, 10, 15, 20])).toEqual([[40, 1200], [40, 1800], [40, 2280], [40, 1200], [40, 1800], [40, 2400]]);
  });

  test("a copy can be named, and what is in it", () => {
    const tl = compileOk(text("scene s for 2s:", "  dof 40px focus row.2 -> 40px focus row.1.in ease linear over 10f", ...THINGS));
    expect(focusOn(tl, [0, 5, 10])).toEqual([[40, 1800], [40, 1650], [40, 1500]]);
  });

  test("a scene that only adds a motion to it keeps what the piece is focused on", () => {
    const tl = compileOk(text("rect 1 1:  #far", "  pos 0 0 900", "dof 40px focus far", "scene s for 1s:", "  sway dof 10px every 1s", "  rect 1 1", "scene u for 1s:", "  rect 1 1"));
    expect([0, 7, 8, 40].map((f) => Math.round(drawn(tl, f)[0]!.defocus!.focus))).toEqual([2400, 2400, 2400, 2400]);
    const [still, swung] = [0, 7].map((f) => drawn(tl, f)[0]!.defocus!.strength);
    expect(still).toBeCloseTo(40, 6);
    expect(swung).toBeGreaterThan(49);
  });

  test("a smooth line is of the strength alone", () => {
    const tl = compileOk(text("scene s for 2s:", "  dof 0px -> 40px -> 10px smooth ease linear over 20f", "  dof 10px -> 10px focus b ease linear over 10f at 30f", ...THINGS));
    expect(focusOn(tl, [20, 30, 35, 40])).toEqual([[10, 1500], [10, 1500], [10, 1950], [10, 2400]]);
    expect(drawn(tl, 10)[0]!.defocus!.strength).toBeGreaterThan(30);
    expect(only("scene s for 1s:", "  dof 10px focus a -> 40px focus a smooth over 10f", "  rect 1 1  #a")).toMatchObject({ code: "E212", message: expect.stringContaining("focused on") });
  });

  test("says what is wrong with it", () => {
    expect(only("scene s for 1s:", "  dof 40px focus nobody", "  rect 1 1  #somebody")).toMatchObject({ code: "E201", message: expect.stringContaining('there is no element called "nobody"') });
    expect(only("scene s for 1s:", "  dof 40px on a", "  rect 1 1  #a")).toMatchObject({ code: "E209", message: expect.stringContaining('"focus"') });
    expect(only("scene s for 1s:", "  dof 40px focus", "  rect 1 1  #a")).toMatchObject({ code: "E110", message: expect.stringContaining("the name of an element") });
    expect(only("scene s for 1s:", "  dof 40px focus 3", "  rect 1 1  #a").code).toBe("E204");
    expect(only("scene s for 1s:", "  dof 300px", "  rect 1 1").code).toBe("E209");
    expect(only("scene s for 1s:", "  dof focus a", "  rect 1 1  #a")).toMatchObject({ code: "E110", message: expect.stringContaining('before "focus"') });
    expect(only("scene s for 1s:", "  rect 1 1:  #a", "    dof 40px")).toMatchObject({ code: "E212", message: expect.stringContaining("belongs to the camera") });
    expect(only("scene a for 1s:", "  dof 40px focus r", "  rect 1 1", "scene b for 1s:", "  rect 1 1  #r")).toMatchObject({ code: "E209", message: expect.stringContaining("another scene") });
    expect(codesOf(text("rect 1 1  #r", "scene a for 1s:", "  dof 40px focus r", "  rect 1 1"))).toEqual([]);
  });
});
