import { describe, expect, test } from "vitest";
import { ALL_CODES, formatDiagnostic, type Diagnostic } from "../diagnostics.js";
import { quoteString } from "../syntax/lexer.js";
import { parse } from "../syntax/parser.js";
import { EASINGS } from "../timeline/easing.js";
import { BUNDLED_FONTS } from "../timeline/fonts.js";
import type { Layer, Timeline, Tracks } from "../timeline/ir.js";
import { project, transformPoint } from "../timeline/mat.js";
import { cameraPose } from "../timeline/camera.js";
import { frameRecipe } from "../timeline/recipe.js";
import { boxFonts } from "../fonts/boxes.js";
import { inputOf, layerOf, sceneOf, strokeOf } from "../testing.js";
import { evalTrack } from "../timeline/tracks.js";
import { collectRefs, compile, type CompileInput, type SourceMeta } from "./compile.js";
import { LETTER_LINE } from "./paints.js";

/** The files a project in these tests can point at. `missing.png` was looked for and not found. */
const SOURCES: Record<string, SourceMeta | null> = {
  "a.png": { id: "aaaaaaaaaaaaaaaa", path: "a.png", kind: "image", duration: 0, width: 1920, height: 1080 },
  "bed.wav": { id: "bbbbbbbbbbbbbbbb", path: "bed.wav", kind: "audio", duration: 8, width: 0, height: 0 },
  "missing.png": null,
};
const input = (text: string, over: Partial<CompileInput> = {}): CompileInput => inputOf(text, { sources: SOURCES, ...over });
const P30 = 'project "t" 1080x1920 @30';
const P60 = 'project "t" 1080x1920 @60';
const HOLD = { kind: "hold" };
const WHITE = [1, 1, 1, 1];

const diags = (src: string): Diagnostic[] => compile(input(src)).diagnostics;
const codes = (src: string): string[] => diags(src).map((d) => d.code);
/** The one diagnostic with this code. */
function diag(src: string, code: string): Diagnostic {
  const found = diags(src).filter((d) => d.code === code);
  expect(found.map(formatDiagnostic), code).toHaveLength(1);
  return found[0]!;
}
/** Compiles and insists on no diagnostics at all. */
function clean(src: string): Timeline {
  const r = compile(input(src));
  expect(r.diagnostics.map(formatDiagnostic)).toEqual([]);
  expect(r.timeline).not.toBeNull();
  return r.timeline!;
}
/** Compiles and insists on no errors; warnings are let through. */
function ok(src: string): Timeline {
  const r = compile(input(src));
  expect(r.diagnostics.filter((d) => d.severity === "error").map(formatDiagnostic)).toEqual([]);
  expect(r.timeline).not.toBeNull();
  return r.timeline!;
}
/** The lines of a one-second scene `s` at 30 fps, given without their indentation. */
const scene = (...lines: string[]): string => `${P30}\nscene s for 1s:\n${lines.map((l) => `  ${l}\n`).join("")}`;
/** The first layer of a clean compile of `scene(...)` with the properties given under one element. */
function element(header: string, ...props: string[]): Layer {
  return clean(scene(`${header}${props.length > 0 ? ":" : ""}`, ...props.map((p) => `  ${p}`))).layers[0]!;
}
/** How the letters of a text look: the font and the weight are read off the outline of the first one. */
function lettersOf(layer: Layer): { font: string; weight: number; size: number } {
  if (layer.shape?.kind !== "glyphs") throw new Error(`${layer.id} has no letters`);
  const [font, weight] = layer.shape.glyphs[0]!.g.split(":") as [string, string];
  return { font, weight: Number(weight), size: layer.shape.size };
}
const keys = (layer: Layer, track: string) => layer.tracks[track]?.keys;
/** Tracks that hold one value each, from frame `f`: `still({ zoom: 1.2 })`. */
const still = (values: Record<string, number>, f = 0): Tracks => Object.fromEntries(Object.entries(values).map(([name, v]) => [name, { keys: [{ f, v }] }]));
/** Where the camera looks on some frames, or how far it is zoomed in. */
const looks = (tl: Timeline, ...frames: number[]): number[][] => frames.map((f) => cameraPose(tl, f).look);
const zooms = (tl: Timeline, ...frames: number[]): number[] => frames.map((f) => (tl.camera.lens * tl.width) / 36 / cameraPose(tl, f).distance);

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

describe("the plan's tests", () => {
  test("scenes in sequence, frames, and tempo units", () => {
    const { timeline: tl, diagnostics } = compile(input(`
project "t" 1080x1920 @60
tempo 120
scene one for 1bar:
  rect 200 100
scene two for 2b:
  ellipse 50 50 at 1b for 1b
`));
    expect(diagnostics).toEqual([]);
    expect(tl!.scenes).toEqual([sceneOf("one", 0, 120), sceneOf("two", 120, 180)]);
    expect(tl!.duration).toBe(180);
    expect(tl!.layers.map((l) => [l.id, l.scene, l.start, l.end])).toEqual([["one/1", "one", 0, 120], ["two/1", "two", 150, 180]]);
    expect(tl!.layers[0]).toMatchObject({ kind: "shape", parent: null, shape: { kind: "rect", w: 200, h: 100, radius: 0 },
      fill: { kind: "solid", color: [1, 1, 1, 1] }, anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true, tracks: {} });
    expect(tl!.layers[0]!.tracks).toEqual({});
  });

  test("animation becomes keys in output pixels with the default ease", () => {
    const tl = clean(`${P30}\nscene s for 2s:\n  rect 100 100:\n    pos 0% 50% -> 100% 50% over 1s\n    scale 1.05\n`);
    const layer = tl.layers[0]!;
    expect(layer.tracks.posX!.keys).toEqual([{ f: 0, v: 0 }, { f: 30, v: 1080, ease: EASINGS.pro }]);
    expect(layer.tracks.posY!.keys).toEqual([{ f: 0, v: 960 }, { f: 30, v: 960, ease: EASINGS.pro }]);
    expect(layer.tracks.scaleX!.keys).toEqual([{ f: 0, v: 1.05 }]);
    expect(layer.tracks.scaleY!.keys).toEqual([{ f: 0, v: 1.05 }]);
    expect(Object.keys(layer.tracks)).toEqual(["posX", "posY", "scaleX", "scaleY"]);
  });

  test("local time: `at end-6f` inside an element", () => {
    const tl = clean(`${P30}\nscene s for 2s:\n  rect 100 100:\n    opacity 100% -> 0% over 6f at end-6f\n`);
    const layer = tl.layers[0]!;
    expect([layer.start, layer.end]).toEqual([0, 60]);
    expect(layer.tracks.opacity!.keys).toEqual([{ f: 54, v: 1 }, { f: 60, v: 0, ease: EASINGS.pro }]);
  });

  test("a scene-level static value reverts at the scene end", () => {
    const tl = clean(`${P30}\nscene one for 2s:\n  saturation 80%\nscene two for 2s\n`);
    expect(tl.finish).toEqual({});
    expect(tl.scenes.map((s) => s.finish)).toEqual([still({ saturation: 0.8 }), {}]);
    expect([0, 59, 60, 119].map((f) => frameRecipe(tl, f).finish.saturation)).toEqual([0.8, 0.8, 1, 1]);
  });

  test("flash", () => {
    const tl = clean(`${P30}\nscene s for 2s:\n  flash red 2f at 1s\n`);
    // The plan lists the two keys of the flash itself. A key at frame 0 has to come before them: a track
    // holds its first value before its first key, so without it the picture would be flashed from the start.
    expect(tl.finish.flash!.keys).toEqual([
      { f: 0, v: 0, ease: { kind: "hold" } },
      { f: 30, v: 1, ease: { kind: "hold" } },
      { f: 32, v: 0, ease: EASINGS.arrive },
    ]);
    expect(tl.finish.flashR!.keys).toEqual([{ f: 30, v: 1, ease: { kind: "hold" } }]);
    expect(tl.finish.flashG!.keys).toEqual([{ f: 30, v: 0, ease: { kind: "hold" } }]);
    expect(tl.finish.flashB!.keys).toEqual([{ f: 30, v: 0, ease: { kind: "hold" } }]);
    expect(frameRecipe(tl, 0).finish.flash).toBe(0);
    expect(frameRecipe(tl, 29).finish.flash).toBe(0);
    expect(frameRecipe(tl, 30).finish).toMatchObject({ flash: 1, flashColor: [1, 0, 0] });
    expect(frameRecipe(tl, 31).finish.flash).toBeLessThan(0.5); // "arrive" is nearly there by the middle
    expect(frameRecipe(tl, 32).finish.flash).toBe(0);
  });

  test("groups, ids and parents", () => {
    const tl = clean(`${P30}\nscene s for 1s:\n  group:  #card\n    pos 50% 50%\n    rect 100 100:  #face\n      pos 10px 20px\n`);
    expect(tl.layers.map((l) => [l.id, l.kind, l.parent])).toEqual([["card", "group", null], ["face", "shape", "card"]]);
    expect(tl.layers[1]!.tracks.posX!.keys).toEqual([{ f: 0, v: 10 }]);
    expect(tl.layers[1]!.tracks.posY!.keys).toEqual([{ f: 0, v: 20 }]);
    expect(tl.layers[0]!.tracks.posX!.keys).toEqual([{ f: 0, v: 540 }]);
  });

  test("palette, paints and backdrops", () => {
    const tl = clean(`${P30}\npalette ink #0d0d0e\nbg linear(#ffffff, #000000, 90deg)\nscene s for 1s:\n  rect 10 10:\n    fill ink\n`);
    expect(tl.palette.ink).toEqual([13 / 255, 13 / 255, 14 / 255, 1]);
    expect(tl.layers[0]).toMatchObject({ kind: "backdrop", start: 0, end: 30,
      fill: { kind: "linear", values: { angle: 90 }, stops: [{ at: 0, color: [1, 1, 1, 1] }, { at: 1, color: [0, 0, 0, 1] }] } });
    expect(tl.layers[1]!.fill).toEqual({ kind: "solid", color: [13 / 255, 13 / 255, 14 / 255, 1] });
  });

  test("a solid fill animates as one track of colours", () => {
    const layer = element("rect 10 10", "fill #ff0000 -> #0000ff over 10f");
    expect(layer.colors).toEqual({ fill: { keys: [{ f: 0, c: [1, 0, 0, 1] }, { f: 10, c: [0, 0, 1, 1], ease: EASINGS.pro }] } });
    expect(layer.tracks).toEqual({});
    expect(layer.fill).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
  });

  test("size, radius and trim animate; header values are the static shape", () => {
    const layer = element("rect 100 50 radius 8", "size 100 50 -> 200 50", "radius 8 -> 20 over 10f", "trim 0% 0% -> 0% 100% over 15f");
    expect(layer.shape).toEqual({ kind: "rect", w: 100, h: 50, radius: 8 });
    expect(layer.tracks.w!.keys).toEqual([{ f: 0, v: 100 }, { f: 30, v: 200, ease: EASINGS.pro }]);
    expect(layer.tracks.h!.keys).toEqual([{ f: 0, v: 50 }, { f: 30, v: 50, ease: EASINGS.pro }]);
    expect(layer.tracks.radius!.keys).toEqual([{ f: 0, v: 8 }, { f: 10, v: 20, ease: EASINGS.pro }]);
    expect(layer.tracks.trimStart!.keys).toEqual([{ f: 0, v: 0 }, { f: 15, v: 0, ease: EASINGS.pro }]);
    expect(layer.tracks.trimEnd!.keys).toEqual([{ f: 0, v: 0 }, { f: 15, v: 1, ease: EASINGS.pro }]);
  });

  test("camera: a static look reverts, lens is static", () => {
    const tl = clean(`${P30}\nlens 35\nscene one for 2s:\n  look 25% 50%\nscene two for 2s\n`);
    expect(tl.camera).toEqual({ lens: 35, tracks: {} });
    expect(tl.scenes.map((s) => s.camera)).toEqual([still({ lookX: 270, lookY: 960 }), {}]);
    expect(looks(tl, 0, 59, 60)).toEqual([[270, 960, 0], [270, 960, 0], [540, 960, 0]]);
  });

  test("a scene origin moves the default look", () => {
    const tl = clean(`${P30}\nscene one for 2s\nscene two for 2s origin 2000px 0px 0px\n`);
    expect(tl.scenes[1]!.origin).toEqual([2000, 0, 0]);
    expect(tl.scenes.map((s) => s.camera)).toEqual([{}, still({ lookX: 2540 }, 60)]);
    expect(looks(tl, 59, 60)).toEqual([[540, 960, 0], [2540, 960, 0]]);
  });

  test("no look keys when no scene has an origin or a look", () => {
    const tl = clean(`${P30}\nscene one for 2s:\n  zoom 110%\nscene two for 2s\n`);
    expect(tl.camera.tracks).toEqual({});
    expect(tl.scenes.map((s) => s.camera)).toEqual([still({ zoom: 1.1 }), {}]);
  });

  test("top-level elements last the whole piece", () => {
    const tl = clean(`${P30}\nrect 10 10\nscene a for 1s:\n  ellipse 5 5\nscene b for 2s\n`);
    expect(tl.layers.map((l) => [l.id, l.scene, l.start, l.end])).toEqual([["top/1", null, 0, 90], ["a/1", "a", 0, 30]]);
  });

  test("text sizes resolve to pixels", () => {
    const layer = element('text "Hi"', 'font "Anton"', "size 10%");
    expect(layer).toMatchObject({ kind: "text", words: "Hi", source: null, fill: { kind: "solid", color: [1, 1, 1, 1] }, stroke: null });
    // Two letters 0.6 of the size wide, and a line 1.2 of it high.
    expect(layer.shape).toMatchObject({ kind: "glyphs", size: 192, w: 230.4, h: 230.4 });
    expect(lettersOf(layer)).toEqual({ font: "Anton", weight: 700, size: 192 });
  });

  test("music becomes one audio clip", () => {
    const tl = clean(`${P30}\nmusic "bed.wav" from 1s gain -6db\nscene s for 1s\n`);
    expect(tl.audio).toEqual([{ source: "bbbbbbbbbbbbbbbb", start: 0, sourceIn: 1, gainDb: -6 }]);
    expect(tl.sources).toEqual({ bbbbbbbbbbbbbbbb: { id: "bbbbbbbbbbbbbbbb", kind: "audio", path: "bed.wav", duration: 8, width: 0, height: 0 } });
  });

  test("a missing image compiles to a placeholder with a warning", () => {
    const r = compile(input(`${P30}\nimage m = "missing.png"\nscene s for 1s:\n  image m\n`));
    expect(r.diagnostics.map((d) => d.code)).toEqual(["W405"]);
    expect(r.timeline!.sources["missing:m"]).toMatchObject({ kind: "image", width: 400, height: 400 });
    expect(r.timeline!.layers[0]!.source).toBe("missing:m");
  });

  test("errors", () => {
    expect(codes(`${P30}\nscene s for 1s:\n  image nope\n`)).toContain("E201");
    expect(codes(`${P30}\nscene s for 1s:\n  rect 10 10:\n    scael 2\n`)).toContain("E202");
    expect(codes(`${P30}\nscene s for 1bar:\n  rect 10 10\n`)).toContain("E210");
    expect(codes(`${P30}\nscene s:\n  rect 10 10\n`)).toContain("E301");
    expect(codes(`${P30}\nscene s for 1s:\n  rect 10 10 at 0.5s for 1s\n`)).toContain("E302");
    expect(codes(`project "t"\nscene s for 1s:\n  rect 10 10\n`)).toContain("E211");
    expect(codes(`${P30}\nscene s for 1s:\n  ellipse 10 10:\n    radius 4\n`)).toContain("E212");
    expect(codes(`${P30}\nscene s for 1s:\n  text "x":\n    font "Nope Sans"\n`)).toContain("E208");
    expect(codes(`${P30}\nlet x = 3\nscene s for 1s:\n  rect 10 10\n`)).toContain("W401");
    expect(codes(`${P30}\n`)).toEqual(["W404"]);
  });

  test("no scenes is an empty timeline, not an error", () => {
    expect(compile(input(`${P30}\n`)).timeline!.duration).toBe(0);
  });

  test("did-you-mean carries a fix", () => {
    const d = diag(`${P30}\nscene s for 1s:\n  rect 10 10:\n    scale 1 -> 2 ease snapp\n`, "E203");
    expect(d.suggestion).toBe("snap");
    expect(d.fix).toEqual({ line: 4, col: 23, endLine: 4, endCol: 28, text: "snap" });
  });

  test("an unknown palette colour suggests the nearest one", () => {
    const d = diag(`${P30}\npalette ink #0d0d0e\nscene s for 1s:\n  rect 10 10:\n    fill inky\n`, "E201");
    expect(d.suggestion).toBe("ink");
    // The nearest colour may be the wrong one, and a wrong colour is never noticed: the author decides.
    expect(d.fix).toBeUndefined();
  });

  test("auto ids count elements in source order within their scene", () => {
    const tl = clean(`${P30}\nscene s for 1s:\n  group:\n    rect 10 10\n  ellipse 5 5\nscene t for 1s:\n  rect 10 10\n`);
    expect(tl.layers.map((l) => l.id)).toEqual(["s/1", "s/2", "s/3", "t/1"]);
  });
});

// ---------------------------------------------------------------------------
// Top-level statements
// ---------------------------------------------------------------------------

describe("top-level statements", () => {
  test("project sets the name, the frame and the rate", () => {
    const tl = clean('project "halo" 1280x720 @24\nscene s for 1s\n');
    expect(tl).toMatchObject({ version: 3, name: "halo", width: 1280, height: 720, fps: 24, duration: 24 });
  });

  test("a frame rate may be fractional", () => {
    const tl = clean('project "t" 1920x1080 @29.97\nscene s for 10s\n');
    expect(tl.fps).toBe(29.97);
    expect(tl.duration).toBe(300); // 299.7 rounds to a whole frame
  });

  test("palette colours: hex, built-in names and other palette colours, in source order", () => {
    const tl = ok(`${P30}\npalette ink #0d0d0e, paper #fff, glow #ff5b2e80, snow white, page paper\nscene s for 1s\n`);
    expect(tl.palette).toEqual({
      ink: [13 / 255, 13 / 255, 14 / 255, 1], paper: [1, 1, 1, 1], glow: [1, 91 / 255, 46 / 255, 128 / 255], snow: [1, 1, 1, 1], page: [1, 1, 1, 1],
    });
    expect(Object.keys(tl.palette)).toEqual(["ink", "paper", "glow", "snow", "page"]);
  });

  test("a palette colour may name one that is declared after it", () => {
    const tl = ok(`${P30}\npalette page paper\npalette paper #f4f1ea\nscene s for 1s\n`);
    expect(tl.palette.page).toEqual(tl.palette.paper);
  });

  test("tempo, with and without an offset", () => {
    expect(clean(`${P60}\nscene s for 1s\n`).tempo).toBeNull();
    expect(clean(`${P60}\ntempo 120\nscene s for 1s\n`).tempo).toEqual({ bpm: 120, offset: 0 });
    const tl = clean(`${P60}\ntempo 120 offset 0.5s\nmark drop at @2:1\nscene s for 2bar\n`);
    expect(tl.tempo).toEqual({ bpm: 120, offset: 0.5 }); // the offset is in seconds
    expect(tl.marks).toEqual({ drop: 150 }); // 30 frames of offset, then one bar of 120
    expect(tl.duration).toBe(240); // a duration in beats has no offset
  });

  test("a tempo offset can be written in frames or beats", () => {
    expect(clean(`${P60}\ntempo 120 offset 12f\nscene s for 1s\n`).tempo).toEqual({ bpm: 120, offset: 0.2 });
    expect(clean(`${P60}\ntempo 120 offset 1b\nscene s for 1s\n`).tempo).toEqual({ bpm: 120, offset: 0.5 });
  });

  test("music defaults: from the start of the file, at its own level", () => {
    const tl = clean(`${P30}\nmusic "bed.wav"\nscene s for 1s\n`);
    expect(tl.audio).toEqual([{ source: "bbbbbbbbbbbbbbbb", start: 0, sourceIn: 0, gainDb: 0 }]);
  });

  test("music `from` takes any time: frames, beats, a mark", () => {
    expect(clean(`${P30}\nmusic "bed.wav" from 45f\nscene s for 1s\n`).audio[0]!.sourceIn).toBe(1.5);
    expect(clean(`${P30}\ntempo 120\nmusic "bed.wav" from 1bar\nscene s for 1s\n`).audio[0]!.sourceIn).toBe(2);
    expect(clean(`${P30}\nmark in at 3s\nmusic "bed.wav" from in gain 2\nscene s for 1s\n`).audio[0]).toMatchObject({ sourceIn: 3, gainDb: 2 });
  });

  test("an image layer takes its size from the file", () => {
    const tl = clean(`${P30}\nimage pic = "a.png"\nscene s for 1s:\n  image pic\n`);
    expect(tl.sources).toEqual({ aaaaaaaaaaaaaaaa: { id: "aaaaaaaaaaaaaaaa", kind: "image", path: "a.png", duration: 0, width: 1920, height: 1080 } });
    expect(tl.layers[0]).toMatchObject({ id: "s/1", kind: "image", source: "aaaaaaaaaaaaaaaa", shape: null, words: null, fill: null, stroke: null, effects: [] });
    expect(tl.layers[0]!.tracks).toEqual({});
    expect(frameRecipe(tl, 0).picture.layers[0]).toMatchObject({ kind: "image", width: 1920, height: 1080 });
  });

  test("two names for one file share one source", () => {
    const tl = clean(`${P30}\nimage a = "a.png"\nimage b = "a.png"\nscene s for 1s:\n  image a\n  image b\n`);
    expect(Object.keys(tl.sources)).toEqual(["aaaaaaaaaaaaaaaa"]);
    expect(tl.layers.map((l) => l.source)).toEqual(["aaaaaaaaaaaaaaaa", "aaaaaaaaaaaaaaaa"]);
  });

  test("a let stands wherever its value could", () => {
    const tl = clean(`${P30}
let w = 200
let lift = -90px
let half = 50%
let tint = #ff0000
let sky = linear(#ffffff, #000000, 90deg)
let title = "Halo"
let face = "Anton"
let beat = 10f
let later = beat
let mode = add
scene s for 2s:
  bg sky
  rect w 100 at beat for later:
    pos half lift
    fill tint
    blend mode
  text title:
    font face
    opacity 0% -> 100% over beat at later
`);
    const [bg, rect, text] = tl.layers as [Layer, Layer, Layer];
    expect(bg.fill).toEqual({ kind: "linear", stops: [{ at: 0, color: WHITE }, { at: 1, color: [0, 0, 0, 1] }], values: { angle: 90 } });
    expect(rect).toMatchObject({ shape: { kind: "rect", w: 200, h: 100, radius: 0 }, start: 10, end: 20, fill: { kind: "solid", color: [1, 0, 0, 1] }, blend: "add" });
    expect(keys(rect, "posX")).toEqual([{ f: 10, v: 540 }]);
    expect(keys(rect, "posY")).toEqual([{ f: 10, v: -90 }]);
    expect(text.words).toBe("Halo");
    expect(lettersOf(text).font).toBe("Anton");
    expect(keys(text, "opacity")).toEqual([{ f: 10, v: 0 }, { f: 20, v: 1, ease: EASINGS.pro }]);
  });

  test("marks are absolute, and can be built on scenes and on each other in any order", () => {
    const tl = clean(`${P30}\nmark pre at hit-6f\nmark hit at 2.5s\nmark turn at two.start+1s\nmark out at two.end\nscene one for 2s\nscene two for 2s\n`);
    expect(tl.marks).toEqual({ pre: 69, hit: 75, turn: 90, out: 120 });
  });

  test("lens defaults to 50", () => {
    expect(clean(`${P30}\nscene s for 1s\n`).camera).toEqual({ lens: 50, tracks: {} });
    expect(clean(`${P30}\nlens 85\nscene s for 1s\n`).camera.lens).toBe(85);
  });

  test("bg: a solid colour, a gradient with any number of stops, and none", () => {
    const solid = clean(`${P30}\nbg #101010\nscene s for 1s\n`).layers[0]!;
    expect(solid).toEqual(layerOf("top/bg1", { kind: "backdrop", end: 30, shape: null, fill: { kind: "solid", color: [16 / 255, 16 / 255, 16 / 255, 1] } }));
    const three = clean(`${P30}\nbg linear(red, green, blue)\nscene s for 1s\n`).layers[0]!;
    expect(three.fill).toEqual({ kind: "linear", stops: [{ at: 0, color: [1, 0, 0, 1] }, { at: 0.5, color: [0, 1, 0, 1] }, { at: 1, color: [0, 0, 1, 1] }], values: { angle: 0 } });
    expect(clean(`${P30}\nbg none\nscene s for 1s\n`).layers).toEqual([]);
  });

  test("a backdrop in a scene lasts for the scene and is drawn over the global one, wherever that is written", () => {
    const tl = clean(`${P30}\nscene one for 1s:\n  bg radial(white, black)\n  rect 10 10\nscene two for 1s\nbg #101010\n`);
    expect(tl.layers.map((l) => [l.id, l.kind, l.scene, l.start, l.end])).toEqual([
      ["top/bg1", "backdrop", null, 0, 60], ["one/bg1", "backdrop", "one", 0, 30], ["one/1", "shape", "one", 0, 30]]);
    expect(tl.layers[1]!.fill).toEqual({ kind: "radial", stops: [{ at: 0, color: WHITE }, { at: 1, color: [0, 0, 0, 1] }], values: { x: 0.5, y: 0.5, r: 0.5 } });
    expect(frameRecipe(tl, 0).picture.layers.map((l) => l.id)).toEqual(["top/bg1", "one/bg1", "one/1"]);
    expect(frameRecipe(tl, 45).picture.layers.map((l) => l.id)).toEqual(["top/bg1"]);
  });
});

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

describe("scenes", () => {
  test("a scene carries its intent, its notes and its origin", () => {
    const tl = clean(`${P30}\nscene far for 1s origin 50% 100 -300px intent "the card lands":\n  note "first"\n  rect 10 10\n  note "second"\n`);
    expect(tl.scenes).toEqual([sceneOf("far", 0, 30, {
      intent: "the card lands", notes: ["first", "second"], origin: [540, 100, -300], camera: still({ lookX: 1080, lookY: 1060, lookZ: -300 }),
    })]);
  });

  test("a note with a time says something of a moment, and the moments are in the order of time", () => {
    const tl = clean(`${P30}\nmark hit at 1.5s\nscene one for 1s:\n  rect 1 1\nscene two for 1s:\n  note "of the scene"\n  note "it lands" at hit+2f  #lands\n  note "it starts" at 0f\n  note "the last of it" at end-1f\n  rect 1 1\n`);
    expect(tl.scenes[0]).not.toHaveProperty("moments");
    expect(tl.scenes[1]).toMatchObject({ notes: ["of the scene"], moments: [{ frame: 30, note: "it starts" }, { frame: 47, note: "it lands" }, { frame: 59, note: "the last of it" }] });
    expect(tl.statements["lands"]).toMatchObject({ line: 7, start: 47, end: 48 });
    expect(tl.duration).toBe(60);
  });

  test("the moment of a note is in its scene", () => {
    const wrong = (at: string) => compile(inputOf(`${P30}\nscene one for 1s:\n  rect 1 1\nscene two for 1s:\n  rect 1 1\n  note "x" at ${at}\n`)).diagnostics.map((d) => formatDiagnostic(d).split("\n")[0]);
    expect(wrong("-1f")).toEqual([expect.stringContaining('E304')]);
    expect(wrong("-1f")[0]).toContain('6:15 a note cannot be of a moment before the scene "two" starts');
    expect(wrong("1s")).toEqual([expect.stringContaining("E302")]);
    expect(wrong("1s")[0]).toContain('6:15 a note cannot be of a moment after the scene "two" is over (it is on frame 60, and the scene ends on frame 60)');
    // Nothing comes before a note that it could count from.
    expect(wrong("<")).toEqual([expect.stringContaining("E308")]);
    expect(wrong("nowhere")).toEqual([expect.stringContaining("E205")]);
  });

  test("durations in seconds, milliseconds, frames, beats and bars", () => {
    const tl = clean(`${P30}\ntempo 120\nscene a for 1.5s\nscene b for 500ms\nscene c for 12f\nscene d for 2b\nscene e for 1bar\n`);
    expect(tl.scenes.map((s) => [s.start, s.end])).toEqual([[0, 45], [45, 60], [60, 72], [72, 102], [102, 162]]);
    expect(tl.duration).toBe(162);
  });

  test("bounds are rounded from the running total, so a beat grid does not drift", () => {
    // At 140 BPM and 30 fps a beat is 12.857 frames. Rounding each scene on its own would put the last end at 52.
    const tl = clean(`${P30}\ntempo 140\nscene a for 1b\nscene b for 1b\nscene c for 1b\nscene d for 1b\n`);
    expect(tl.scenes.map((s) => [s.start, s.end])).toEqual([[0, 13], [13, 26], [26, 39], [39, 51]]);
  });

  test("what is written as long as its scene fits it, whatever the rounding", () => {
    // At 140 BPM and 30 fps the fourth beat runs from 38.57 to 51.43, which is frames 39 to 51. What moves keeps the exact
    // times; what appears, goes or jumps is on the frames.
    const tl = clean(`${P30}\ntempo 140\nscene a for 1b\nscene b for 1b\nscene c for 1b\nscene d for 1b:\n  rect 1 1 for 1b\n  rect 1 1 at @1:4:\n    opacity 0% -> 100% over 6f at @1:4\n  zoom 100% -> 120% over 1b\n  flash white 2f at @1:4\n`);
    expect(tl.scenes[3]).toMatchObject({ start: 39, end: 51 });
    expect(tl.layers.map((l) => [l.start, l.end])).toEqual([[39, 51], [39, 51]]);
    expect(keys(tl.layers[1]!, "opacity")).toEqual([{ f: 38.571429, v: 0 }, { f: 44.571429, v: 1, ease: EASINGS.pro }]);
    expect(tl.scenes[3]!.camera.zoom!.keys).toEqual([{ f: 38.571429, v: 1 }, { f: 51.428571, v: 1.2, ease: EASINGS.pro }]);
    expect(tl.finish.flash!.keys.map((k) => k.f)).toEqual([0, 39, 41]);
    for (const track of [tl.scenes[3]!.camera.zoom!, tl.finish.flash!]) {
      for (let i = 1; i < track.keys.length; i++) expect(track.keys[i]!.f).toBeGreaterThanOrEqual(track.keys[i - 1]!.f);
    }
  });

  test("a whole frame out is still out", () => {
    const beat4 = (line: string): string => `${P30}\ntempo 140\nscene a for 1b\nscene b for 1b\nscene c for 1b\nscene d for 1b:\n  ${line}\n`;
    expect(codes(beat4("rect 1 1 for 2b"))).toEqual(["E302"]);
    expect(codes(beat4("rect 1 1 at @1:3"))).toEqual(["E304"]);
    expect(codes(beat4("zoom 100% -> 120% over 2b"))).toEqual(["E302"]);
    expect(codes(beat4("flash white 2f at @1:3"))).toEqual(["E304"]);
    expect(codes(scene("rect 1 1 for 31f"))).toEqual(["E302"]);
    expect(codes(scene("rect 1 1 at -1f"))).toEqual(["E304"]);
    expect(codes(scene("zoom 1 -> 2 over 31f"))).toEqual(["E302"]);
    expect(codes(scene("zoom 150% at 2s"))).toEqual(["E302"]);
  });

  test("a scene's elements sit at its origin", () => {
    const tl = clean(`${P30}\nscene one for 1s origin 2000 0 500:\n  rect 100 100\n`);
    const r = frameRecipe(tl, 0);
    // The layer is at the frame centre shifted by the origin, and the camera looks straight at it.
    expect(r.picture.layers[0]!.model[12]).toBe(2000 + 540 - 50);
    expect(r.picture.layers[0]!.model[14]).toBe(500);
    expect(tl.scenes[0]!.camera).toEqual(still({ lookX: 2540, lookZ: 500 }));
    expect(looks(tl, 0)).toEqual([[2540, 960, 500]]);
  });
});

// ---------------------------------------------------------------------------
// Elements
// ---------------------------------------------------------------------------

describe("elements", () => {
  test("every element kind and its header", () => {
    const tl = clean(`${P30}\nimage pic = "a.png"\nscene s for 1s:\n  rect 200 100 radius 12\n  ellipse 50 40\n  poly 6 80\n  star 5 100 40\n  line 0 0 300 -40\n  path "M0 0 L100 0 L100 50 Z"\n  text "Hello"\n  image pic\n  group\n`);
    expect(tl.layers.map((l) => l.kind)).toEqual(["shape", "shape", "shape", "shape", "shape", "shape", "text", "image", "group"]);
    expect(tl.layers.map((l) => l.shape)).toEqual([
      { kind: "rect", w: 200, h: 100, radius: 12 },
      { kind: "ellipse", w: 50, h: 40 },
      { kind: "poly", sides: 6, r: 80 },
      { kind: "star", points: 5, r: 100, inner: 40 },
      { kind: "line", x1: 0, y1: 0, x2: 300, y2: -40 },
      { kind: "path", d: "M0 0 L100 0 L100 50 Z" },
      expect.objectContaining({ kind: "glyphs", size: 153.6, w: 460.8, h: 184.32 }), null, null,
    ]);
    expect(tl.layers.map((l) => l.id)).toEqual(["s/1", "s/2", "s/3", "s/4", "s/5", "s/6", "s/7", "s/8", "s/9"]);
  });

  test("a line that is sent somewhere later waits where its points say", () => {
    // The step starts from where the line is without a `pos`: the anchor's place on it, not the middle of the frame.
    const { tracks } = element("line 100 40 300 240", "anchor 0% 50%", "pos 540px 960px at 10f");
    expect(tracks.posX!.keys[0]).toEqual({ f: 0, v: 100 });
    expect(tracks.posY!.keys[0]).toEqual({ f: 0, v: 140 });
  });

  test("header sizes take pixels, bare or written out", () => {
    expect(element("rect 200px 100px radius 12px").shape).toEqual({ kind: "rect", w: 200, h: 100, radius: 12 });
  });

  test("the defaults of a shape", () => {
    expect(element("rect 200 100")).toEqual({
      id: "s/1", kind: "shape", parent: null, scene: "s", of: null, words: null, start: 0, end: 30,
      shape: { kind: "rect", w: 200, h: 100, radius: 0 }, source: null,
      fill: { kind: "solid", color: [1, 1, 1, 1] }, paintBox: null, stroke: null, tracks: {}, colors: {}, slot: null,
      anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true, step: null, fixed: false, z: [],
      clip: false, flat: false, mask: null, effects: [], wipe: null, film: null, echo: null, wobble: null,
    });
  });

  test("the defaults of a text", () => {
    expect(element('text "Halo One"')).toEqual(layerOf("s/1", {
      kind: "text", scene: "s", end: 30, words: "Halo One", fill: { kind: "solid", color: [1, 1, 1, 1] },
      shape: {
        kind: "glyphs", size: 153.6, w: 737.28, h: 184.32,
        // The baseline: the font reaches 0.8 up and 0.2 down, in the middle of a line 1.2 high. The space draws nothing.
        glyphs: [..."Halo One"].map((char, i) => ({ g: `Inter:700:${char.codePointAt(0)}:00000000`, x: expect.closeTo(i * 92.16, 3) as number, y: 138.24 })).filter((_, i) => i !== 4),
      },
    }));
  });

  test("the defaults of a group", () => {
    expect(element("group")).toEqual(layerOf("s/1", { kind: "group", scene: "s", end: 30, shape: null, fill: null }));
  });

  test("a written ID names the layer and does not renumber the others", () => {
    const tl = clean(scene("rect 1 1  #a", "rect 1 1", "group:  #g", "  rect 1 1", "  rect 1 1  #b"));
    expect(tl.layers.map((l) => [l.id, l.parent])).toEqual([["a", null], ["s/2", null], ["g", null], ["s/4", "g"], ["b", "g"]]);
  });

  test("at and for place an element inside its block", () => {
    const tl = clean(`${P30}\nscene s for 2s:\n  rect 1 1 at 0.5s\n  rect 1 1 for 1s\n  rect 1 1 at 10f for 20f\n  group at 1s:\n    rect 1 1\n    rect 1 1 at 10f for 10f\n`);
    expect(tl.layers.map((l) => [l.start, l.end])).toEqual([[15, 60], [0, 30], [10, 30], [30, 60], [30, 60], [40, 50]]);
  });

  test("bounds are whole frames even when the time is not", () => {
    const tl = clean(`${P30}\nscene s for 2s:\n  rect 1 1 at 250ms for 0.99s\n`);
    expect([tl.layers[0]!.start, tl.layers[0]!.end]).toEqual([8, 37]); // 7.5 and 37.2
    // 2.05 s is 61.5 frames, which arithmetic makes 61.49999999999999: it still rounds up.
    expect(Math.round(2.05 * 30)).toBe(61);
    expect(clean(`${P30}\nscene s for 5s:\n  rect 1 1 for 2.05s\n`).layers[0]!.end).toBe(62);
    expect(clean(`${P30}\nscene s for 2.05s\n`).duration).toBe(62);
  });

  test("groups nest, and a child's scene is its group's", () => {
    const tl = clean(scene("group:", "  group:", "    rect 1 1"));
    expect(tl.layers.map((l) => [l.id, l.parent, l.scene])).toEqual([["s/1", null, "s"], ["s/2", "s/1", "s"], ["s/3", "s/2", "s"]]);
  });

  test("a top-level group and its children last the whole piece", () => {
    const tl = clean(`${P30}\ngroup:\n  rect 1 1 at 1s\nscene a for 1s\nscene b for 1s\n`);
    expect(tl.layers.map((l) => [l.id, l.parent, l.scene, l.start, l.end])).toEqual([["top/1", null, null, 0, 60], ["top/2", "top/1", null, 30, 60]]);
  });
});

// ---------------------------------------------------------------------------
// Element properties
// ---------------------------------------------------------------------------

describe("element properties", () => {
  test("pos: pixels or a percent of the frame, with an optional depth", () => {
    const flat = element("rect 1 1", "pos 100 200px");
    expect(flat.tracks).toEqual({ posX: { keys: [{ f: 0, v: 100 }] }, posY: { keys: [{ f: 0, v: 200 }] } });
    const deep = element("rect 1 1", "pos 50% 25% 300px");
    expect(deep.tracks).toEqual({ posX: { keys: [{ f: 0, v: 540 }] }, posY: { keys: [{ f: 0, v: 480 }] }, posZ: { keys: [{ f: 0, v: 300 }] } });
    expect(keys(element("rect 1 1", "pos 0 0 -40"), "posZ")).toEqual([{ f: 0, v: -40 }]);
  });

  test("pos inside a group is an offset, and a percent there is still a percent of the frame", () => {
    const tl = clean(scene("group:", "  pos 100 100", "  rect 10 10:", "    pos 50% 10%", "  rect 10 10"));
    expect(keys(tl.layers[1]!, "posX")).toEqual([{ f: 0, v: 540 }]);
    expect(keys(tl.layers[1]!, "posY")).toEqual([{ f: 0, v: 192 }]);
    expect(tl.layers[2]!.tracks).toEqual({}); // 0px 0px 0px from the group, by default
    const r = frameRecipe(tl, 0);
    expect(r.picture.layers.find((l) => l.id === "s/3")!.model[12]).toBe(100 - 5);
    expect(r.picture.layers.find((l) => l.id === "s/2")!.model[12]).toBe(100 + 540 - 5);
  });

  test("pos: a Z that is left out is 0 until a statement says otherwise, and then stays as it was", () => {
    const later = clean(`${P30}\nscene s for 3s:\n  rect 400 400:\n    pos 540px 960px\n    pos 540px 960px 1500px -> 540px 960px 0px over 10f at 2s\n`);
    expect(keys(later.layers[0]!, "posZ")).toEqual([{ f: 0, v: 0 }, { f: 60, v: 1500, ease: HOLD }, { f: 70, v: 0, ease: EASINGS.pro }]);
    // At depth 0 it is drawn exactly as written: 400 px wide, until the statement with the Z starts.
    const width = (f: number): number => {
      const { camera, layers } = frameRecipe(later, f).picture;
      const x = (corner: number): number => project(camera.viewProj, transformPoint(layers[0]!.model, [corner, 0, 0])).x * 540;
      return x(400) - x(0);
    };
    expect(width(0)).toBeCloseTo(400, 6);
    expect(width(59)).toBeCloseTo(400, 6);
    expect(width(60)).toBeCloseTo(200, 6);
    const kept = element("rect 1 1", "pos 0 0 600", "pos 9 9 at 10f");
    expect(keys(kept, "posZ")).toEqual([{ f: 0, v: 600 }]);
    // Not the group's: a child is at the group's own depth until it says otherwise.
    const child = clean(scene("group:", "  pos 0 0 300", "  rect 1 1 at 5f:", "    pos 1 1", "    pos 1 1 50 at 10f"));
    expect(keys(child.layers[1]!, "posZ")).toEqual([{ f: 5, v: 0 }, { f: 15, v: 50, ease: HOLD }]);
  });

  test("scale: one value for both axes, or two", () => {
    expect(element("rect 1 1", "scale 150%").tracks).toEqual({ scaleX: { keys: [{ f: 0, v: 1.5 }] }, scaleY: { keys: [{ f: 0, v: 1.5 }] } });
    expect(element("rect 1 1", "scale 50% 200%").tracks).toEqual({ scaleX: { keys: [{ f: 0, v: 0.5 }] }, scaleY: { keys: [{ f: 0, v: 2 }] } });
    expect(element("rect 1 1", "scale -1 1").tracks).toEqual({ scaleX: { keys: [{ f: 0, v: -1 }] }, scaleY: { keys: [{ f: 0, v: 1 }] } });
    const mixed = element("rect 1 1", "scale 0% -> 100% 50% over 10f");
    expect(keys(mixed, "scaleX")).toEqual([{ f: 0, v: 0 }, { f: 10, v: 1, ease: EASINGS.pro }]);
    expect(keys(mixed, "scaleY")).toEqual([{ f: 0, v: 0 }, { f: 10, v: 0.5, ease: EASINGS.pro }]);
  });

  test("rotate and tilt are in degrees", () => {
    expect(element("rect 1 1", "rotate 45deg").tracks).toEqual({ rotate: { keys: [{ f: 0, v: 45 }] } });
    expect(element("rect 1 1", "rotate -90").tracks).toEqual({ rotate: { keys: [{ f: 0, v: -90 }] } });
    expect(element("rect 1 1", "tilt 10deg -20deg").tracks).toEqual({ tiltX: { keys: [{ f: 0, v: 10 }] }, tiltY: { keys: [{ f: 0, v: -20 }] } });
  });

  test("opacity is a percent or a ratio", () => {
    expect(element("rect 1 1", "opacity 50%").tracks).toEqual({ opacity: { keys: [{ f: 0, v: 0.5 }] } });
    expect(element("rect 1 1", "opacity 0.25").tracks).toEqual({ opacity: { keys: [{ f: 0, v: 0.25 }] } });
  });

  test("anchor, blend and motionblur are fixed for the element", () => {
    expect(element("rect 1 1", "anchor 0% 100%")).toMatchObject({ anchorX: 0, anchorY: 1, tracks: {} });
    expect(element("rect 1 1", "anchor 0.25 150%")).toMatchObject({ anchorX: 0.25, anchorY: 1.5 });
    for (const mode of ["normal", "add", "screen", "multiply"]) expect(element("rect 1 1", `blend ${mode}`).blend).toBe(mode);
    expect(element("rect 1 1", "motionblur off").motionBlur).toBe(false);
    expect(element("rect 1 1", "motionblur on").motionBlur).toBe(true);
  });

  test("fill: every kind of paint", () => {
    expect(element("rect 1 1", "fill #336699").fill).toEqual({ kind: "solid", color: [0.2, 0.4, 0.6, 1] });
    expect(element("rect 1 1", "fill cyan").fill).toEqual({ kind: "solid", color: [0, 1, 1, 1] });
    expect(element("rect 1 1", "fill none").fill).toBeNull();
    expect(element("rect 1 1", "fill linear(white, black, 45deg)").fill).toEqual({ kind: "linear", stops: [{ at: 0, color: WHITE }, { at: 1, color: [0, 0, 0, 1] }], values: { angle: 45 } });
    expect(element("rect 1 1", "fill radial(white, #ff0000, black)").fill).toEqual({ kind: "radial", stops: [{ at: 0, color: WHITE }, { at: 0.5, color: [1, 0, 0, 1] }, { at: 1, color: [0, 0, 0, 1] }], values: { x: 0.5, y: 0.5, r: 0.5 } });
    expect(element("rect 1 1", "fill #336699").tracks).toEqual({});
  });

  test("fill applies to every shape", () => {
    for (const header of ["rect 1 1", "ellipse 1 1", "poly 5 10", "star 5 10 4", "line 0 0 1 1", 'path "M0 0 L1 1"']) {
      expect(element(header, "fill red").fill, header).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
    }
  });

  test("stroke and dash", () => {
    expect(element("rect 1 1", "stroke black 4px").stroke).toEqual(strokeOf([0, 0, 0, 1], 4));
    expect(element("rect 1 1", "stroke #ff000080 2", "dash 12 6px").stroke).toEqual(strokeOf([1, 0, 0, 128 / 255], 2, { dash: [12, 6] }));
    expect(element("rect 1 1", "dash 12 6", "stroke red 2").stroke).toEqual(strokeOf([1, 0, 0, 1], 2, { dash: [12, 6] }));
    expect(element("rect 1 1", "stroke none").stroke).toBeNull();
    expect(element("rect 1 1", "dash 12 6").stroke).toBeNull(); // nothing to dash
  });

  test("a stroke on a text is the layer's, as a shape's is, and has no dashes", () => {
    expect(element('text "x"', "stroke black 6px").stroke).toEqual(strokeOf([0, 0, 0, 1], 6, LETTER_LINE));
    expect(element('text "x"', "stroke none").stroke).toBeNull();
  });

  test("trim, size and radius write tracks even when still", () => {
    expect(element("ellipse 10 10", "trim 25% 75%").tracks).toEqual({ trimStart: { keys: [{ f: 0, v: 0.25 }] }, trimEnd: { keys: [{ f: 0, v: 0.75 }] } });
    const sized = element("rect 100 50", "size 300 200px", "radius 20");
    expect(sized.tracks).toEqual({ w: { keys: [{ f: 0, v: 300 }] }, h: { keys: [{ f: 0, v: 200 }] }, radius: { keys: [{ f: 0, v: 20 }] } });
    expect(sized.shape).toEqual({ kind: "rect", w: 100, h: 50, radius: 0 });
    expect(element("ellipse 10 10", "size 30 20").tracks).toEqual({ w: { keys: [{ f: 0, v: 30 }] }, h: { keys: [{ f: 0, v: 20 }] } });
  });

  test("size on an image", () => {
    const tl = clean(`${P30}\nimage pic = "a.png"\nscene s for 1s:\n  image pic:\n    size 960 540\n`);
    expect(tl.layers[0]!.tracks).toEqual({ w: { keys: [{ f: 0, v: 960 }] }, h: { keys: [{ f: 0, v: 540 }] } });
    expect(frameRecipe(tl, 0).picture.layers[0]).toMatchObject({ width: 960, height: 540 });
  });

  test("shadow on shapes, text and images", () => {
    const shadow = [{ kind: "shadow", values: [60, 0, 24], tracks: {}, colors: [[0, 0, 0, 0.2]], colorTracks: {}, every: 0, seed: 0, from: 0 }];
    expect(element("rect 1 1", "shadow #00000033 60px 0px 24px").effects).toEqual(shadow);
    expect(element('text "x"', "shadow #00000033 60 0 24").effects).toEqual(shadow);
    const tl = clean(`${P30}\nimage pic = "a.png"\nscene s for 1s:\n  image pic:\n    shadow black 10 -4 4\n`);
    expect(tl.layers[0]!.effects).toEqual([{ ...shadow[0], values: [10, -4, 4], colors: [[0, 0, 0, 1]] }]);
    expect(element("rect 1 1", "shadow none").effects).toEqual([]);
  });

  test("text properties", () => {
    const layer = element('text "Hi"', 'font "JetBrains Mono"', "size 96px", "weight 400", "color #ff0000", "align left", "tracking 2px");
    expect(lettersOf(layer)).toEqual({ font: "JetBrains Mono", weight: 400, size: 96 });
    // Two letters of 57.6 px, with 2 px between them.
    expect(layer).toMatchObject({ words: "Hi", shape: { w: 117.2 }, fill: { kind: "solid", color: [1, 0, 0, 1] }, stroke: null });
    expect(layer.tracks).toEqual({});
    expect(lettersOf(element('text "Hi"', "size 96")).size).toBe(96);
    expect(lettersOf(element('text "Hi"', "size 3.4%")).size).toBe(65.28);
    expect(element('text "Hi"', "size 100", "tracking -1").shape).toMatchObject({ w: 119 });
    // Where the short line of two begins, which is what "align" is about.
    const starts = (align: string): number => (element('text "H\\nHiya"', "size 100", `align ${align}`).shape as { glyphs: { x: number }[] }).glyphs[0]!.x;
    expect(["left", "center", "right"].map(starts)).toEqual([0, 90, 180]);
  });

  test("a text keeps its line breaks and quotes", () => {
    expect(element('text "one\\ntwo \\"three\\""').words).toBe('one\ntwo "three"');
  });

  test("every bundled font is accepted, and so is any font the caller offers", () => {
    for (const font of BUNDLED_FONTS) expect(lettersOf(element('text "x"', `font "${font}"`)).font).toBe(font);
    const r = compile(input(scene('text "x":', '  font "Nope Sans"'), { fonts: boxFonts(["Inter", "Nope Sans"]) }));
    expect(r.diagnostics).toEqual([]);
    expect(lettersOf(r.timeline!.layers[0]!).font).toBe("Nope Sans");
  });

  test("a group moves, scales, turns and fades its children", () => {
    const g = element("group", "pos 10 20", "scale 50%", "rotate 5deg", "tilt 1deg 2deg", "opacity 50%");
    expect(Object.keys(g.tracks)).toEqual(["posX", "posY", "scaleX", "scaleY", "rotate", "tiltX", "tiltY", "opacity"]);
  });

  test("tracks come out in one fixed order, whatever order the properties are written in", () => {
    const layer = element("rect 1 1", "shadow red 1 2 3 -> blue 4 5 6", "stroke red 1 -> blue 2", "fill linear(red, blue, 0deg) -> linear(blue 10%, red 90%, 9deg)", "trim 0% 100%", "radius 2", "size 1 1", "opacity 1", "tilt 0 0", "rotate 0", "scale 1", "pos 0 0 0");
    expect(Object.keys(layer.tracks)).toEqual([
      "posX", "posY", "posZ", "scaleX", "scaleY", "rotate", "tiltX", "tiltY", "opacity", "w", "h", "radius", "trimStart", "trimEnd",
      "fill.angle", "fill.at.0", "fill.at.1", "strokeWidth",
    ]);
    expect(Object.keys(layer.colors)).toEqual(["fill.0", "fill.1", "stroke"]);
    expect(layer.effects.map((e) => [Object.keys(e.tracks), Object.keys(e.colorTracks)])).toEqual([[["0", "1", "2"], ["0"]]]);
  });
});

// ---------------------------------------------------------------------------
// Camera and finish
// ---------------------------------------------------------------------------

describe("camera and finish", () => {
  test("top-level statements write keys from frame 0 with no revert", () => {
    const tl = clean(`${P30}\nzoom 120%\norbit 30deg 10deg\nroll 5deg\nlook 25% 50% 100px\nexposure 0.5\ncontrast 110%\nsaturation 80%\ntemperature -0.2\nvignette 30%\ngrain 12%\nrgbsplit 3px\nblur 4px\nscene one for 1s\nscene two for 1s\n`);
    expect(tl.camera.tracks).toEqual(still({ lookX: 270, lookY: 960, lookZ: 100, zoom: 1.2, yaw: 30, pitch: 10, roll: 5 }));
    expect(tl.finish).toEqual(still({ blur: 4, exposure: 0.5, contrast: 1.1, saturation: 0.8, temperature: -0.2, vignette: 0.3, grain: 0.12, rgbsplit: 3 }));
    expect(tl.scenes.map((s) => [s.camera, s.finish])).toEqual([[{}, {}], [{}, {}]]);
    expect(Object.keys(tl.camera.tracks)).toEqual(["lookX", "lookY", "lookZ", "zoom", "yaw", "pitch", "roll"]);
    expect(Object.keys(tl.finish)).toEqual(["blur", "exposure", "contrast", "saturation", "temperature", "vignette", "grain", "rgbsplit"]);
  });

  test("with nothing written there are no camera or finish tracks", () => {
    const tl = clean(`${P30}\nscene s for 1s\n`);
    expect(tl.camera.tracks).toEqual({});
    expect(tl.finish).toEqual({});
  });

  test("every camera and finish property can be set for one scene, and reverts to its default", () => {
    const tl = clean(`${P30}\nscene one for 1s:\n  zoom 150%\n  orbit 20deg -10deg\n  roll 3deg\n  exposure 1\n  contrast 120%\n  saturation 0%\n  temperature 0.5\n  vignette 40%\n  grain 20%\n  rgbsplit 6\n  blur 10\nscene two for 1s\n`);
    expect([tl.camera.tracks, tl.finish]).toEqual([{}, {}]);
    expect(tl.scenes[0]!.camera).toEqual(still({ zoom: 1.5, yaw: 20, pitch: -10, roll: 3 }));
    expect(tl.scenes[0]!.finish).toEqual(still({ blur: 10, exposure: 1, contrast: 1.2, saturation: 0, temperature: 0.5, vignette: 0.4, grain: 0.2, rgbsplit: 6 }));
    const plain = clean(`${P30}\nscene one for 1s\nscene two for 1s\n`);
    expect(frameRecipe(tl, 29).picture.camera.viewProj).not.toEqual(frameRecipe(plain, 29).picture.camera.viewProj);
    expect(frameRecipe(tl, 29).finish).toMatchObject({ exposure: 1, contrast: 1.2, saturation: 0, temperature: 0.5, vignette: 0.4, grain: 0.2, rgbsplit: 6 });
    expect(frameRecipe(tl, 29).picture.blur).toBe(10);
    expect(frameRecipe(tl, 30)).toEqual(frameRecipe(plain, 30));
  });

  test("a scene-level animation steps in at the scene start and reverts at its end", () => {
    const tl = clean(`${P30}\nscene one for 2s:\n  zoom 100% -> 106% ease soft\nscene two for 2s\n`);
    expect(tl.scenes.map((s) => s.camera)).toEqual([{ zoom: { keys: [{ f: 0, v: 1 }, { f: 60, v: 1.06, ease: EASINGS.soft }] } }, {}]);
    expect(frameRecipe(tl, 59).picture.camera.viewProj).not.toEqual(frameRecipe(tl, 60).picture.camera.viewProj);
    expect(frameRecipe(tl, 60).picture.camera.viewProj).toEqual(frameRecipe(tl, 100).picture.camera.viewProj);
  });

  test("a value set in a later scene does not leak into the scenes before it", () => {
    const tl = clean(`${P30}\nscene one for 1s\nscene two for 1s:\n  vignette 40%\nscene three for 1s\n`);
    expect(tl.scenes.map((s) => s.finish)).toEqual([{}, still({ vignette: 0.4 }, 30), {}]);
    expect(frameRecipe(tl, 10).finish.vignette).toBe(0);
    expect(frameRecipe(tl, 45).finish.vignette).toBe(0.4);
    expect(frameRecipe(tl, 70).finish.vignette).toBe(0);
  });

  test("scenes that each set a value have one each", () => {
    const tl = clean(`${P30}\nscene one for 1s:\n  saturation 80%\nscene two for 1s:\n  saturation 50%\nscene three for 1s\n`);
    expect(tl.scenes.map((s) => s.finish)).toEqual([still({ saturation: 0.8 }), still({ saturation: 0.5 }, 30), {}]);
    expect([0, 29, 30, 59, 60].map((f) => frameRecipe(tl, f).finish.saturation)).toEqual([0.8, 0.8, 0.5, 0.5, 1]);
  });

  test("the last scene's value reverts at the end of the piece", () => {
    const tl = clean(`${P30}\nscene one for 1s\nscene two for 1s:\n  grain 10%\n`);
    expect([29, 30, 59, 60].map((f) => frameRecipe(tl, f).finish.grain)).toEqual([0, 0.1, 0.1, 0]);
  });

  test("a value set at the top level is what a scene reverts to", () => {
    const tl = clean(`${P30}\nsaturation 90%\nscene one for 1s\nscene two for 1s:\n  saturation 50%\nscene three for 1s\n`);
    expect(tl.finish).toEqual(still({ saturation: 0.9 }));
    expect([0, 29, 30, 59, 60].map((f) => frameRecipe(tl, f).finish.saturation)).toEqual([0.9, 0.9, 0.5, 0.5, 0.9]);
  });

  test("a scene-level value written with `at` steps in then, from the default", () => {
    const tl = clean(`${P30}\nscene one for 2s:\n  contrast 150% at 1s\n`);
    expect(tl.scenes[0]!.finish.contrast!.keys).toEqual([{ f: 0, v: 1 }, { f: 30, v: 1.5, ease: HOLD }]);
    expect([0, 29, 30, 59].map((f) => frameRecipe(tl, f).finish.contrast)).toEqual([1, 1, 1.5, 1.5]);
  });

  test("an animation that comes first in a scene holds its first value from the scene's start", () => {
    const tl = clean(`${P30}\nscene s for 3s:\n  saturation 0% -> 100% over 1s at 1s\n`);
    expect([0, 29, 30].map((f) => frameRecipe(tl, f).finish.saturation)).toEqual([0, 0, 0]);
    expect(tl.scenes[0]!.finish.saturation!.keys).toEqual([{ f: 30, v: 0 }, { f: 60, v: 1, ease: EASINGS.pro }]);
    // In a later scene too, and only from there on.
    const late = clean(`${P30}\nscene one for 1s\nscene two for 1s:\n  zoom 150% -> 120% over 10f at 10f\nscene three for 1s\n`);
    expect(zooms(late, 0, 29, 30, 40, 59, 60)).toEqual([1, 1, 1.5, 1.5, 1.2, 1].map((n) => expect.closeTo(n, 9)));
    // The value of a scene's `look` counts from its origin, before it moves as well.
    const look = clean(`${P30}\nscene one for 1s\nscene two for 1s origin 2000 0 0:\n  look 0 960 -> 540 960 over 10f at 10f\n`);
    expect(looks(look, 29, 30, 40, 50).map(([x]) => x)).toEqual([540, 2000, 2000, 2540]);
  });

  test("a look at the top level that moves is in the world's coordinates; a still one counts from each scene's origin", () => {
    const x = (look: string): number[] => {
      const tl = clean(`${P30}\n${look}\nscene one for 1s\nscene two for 1s origin 5000 0 0\n`);
      return looks(tl, 0, 29, 30, 59).map(([x]) => x!);
    };
    expect(x("look 100 960")).toEqual([100, 100, 5100, 5100]);
    // The camera stays in the first scene's part of the world, and the second scene is not in view.
    expect(x("look 100 960 -> 600 960 over 10f")).toEqual([100, 600, 600, 600]);
    expect(x("look 5540 960 at two.start")).toEqual([540, 540, 5540, 5540]);
  });

  test("look: a Z that is left out is 0 until a statement says otherwise, in a scene and at the top level", () => {
    const lines = ["look 540 960", "look 540 960 -1000 -> 540 960 0 over 9f at 20f"];
    const z = (tl: Timeline): number[] => looks(tl, 0, 19, 20, 29).map(([, , z]) => Math.round(z!));
    expect(z(clean(`${P30}\n${lines.join("\n")}\nscene s for 1s\n`))).toEqual([0, 0, -1000, 0]);
    expect(z(clean(scene(...lines)))).toEqual([0, 0, -1000, 0]);
    // The rest of a scene is its origin's depth.
    const far = clean(`${P30}\nscene s for 1s origin 0 0 500:\n  ${lines.join("\n  ")}\n`);
    expect(z(far)).toEqual([500, 500, -500, 500]);
    expect(z(clean(`${P30}\nlook 540 960 -300\nlook 0 960 at 20f\nscene s for 1s\n`))).toEqual([-300, -300, -300, -300]);
  });

  test("a scene that starts with a step still starts from the value at rest", () => {
    const tl = clean(`${P30}\nscene one for 1s:\n  contrast 50%\nscene two for 2s:\n  contrast 150% at 10f\n  contrast 80% -> 120% over 10f at 20f\n`);
    expect([29, 30, 39, 40, 49, 50, 60].map((f) => frameRecipe(tl, f).finish.contrast)).toEqual([0.5, 1, 1, 1.5, 1.5, 0.8, 1.2]);
  });

  test("look inside a scene is relative to the scene's origin", () => {
    const tl = clean(`${P30}\nscene one for 2s\nscene two for 2s origin 2000px 100px 50px:\n  look 25% 50%\n`);
    expect(tl.scenes.map((s) => s.camera)).toEqual([{}, still({ lookX: 2270, lookY: 1060, lookZ: 50 }, 60)]);
    expect(looks(tl, 59, 60)).toEqual([[540, 960, 0], [2270, 1060, 50]]);
  });

  test("an animated look in a scene: the move, then the next scene's own default", () => {
    const tl = clean(`${P30}\nscene one for 2s:\n  look 0% 50% 0px -> 100% 50% 200px over 1s\nscene two for 2s\n`);
    expect(tl.scenes[0]!.camera.lookX!.keys).toEqual([{ f: 0, v: 0 }, { f: 30, v: 1080, ease: EASINGS.pro }]);
    expect(tl.scenes[0]!.camera.lookZ!.keys).toEqual([{ f: 0, v: 0 }, { f: 30, v: 200, ease: EASINGS.pro }]);
    expect(looks(tl, 0, 30, 59, 60)).toEqual([[0, 960, 0], [1080, 960, 200], [1080, 960, 200], [540, 960, 0]]);
  });

  test("a top-level look is the default every scene's origin shifts", () => {
    const tl = clean(`${P30}\nlook 50% 25%\nscene one for 1s\nscene two for 1s origin 1000 0 0\n`);
    expect(tl.camera.tracks).toEqual(still({ lookX: 540, lookY: 480 }));
    expect(looks(tl, 29, 30)).toEqual([[540, 480, 0], [1540, 480, 0]]);
  });

  test("a top-level animation runs on the piece's clock", () => {
    const tl = clean(`${P30}\nzoom 100% -> 150% over 2s at 1s\nscene one for 2s\nscene two for 2s\n`);
    expect(tl.camera.tracks.zoom!.keys).toEqual([{ f: 30, v: 1 }, { f: 90, v: 1.5, ease: EASINGS.pro }]);
    const whole = clean(`${P30}\nroll 0deg -> 10deg\nscene one for 2s\nscene two for 2s\n`);
    expect(whole.camera.tracks.roll!.keys).toEqual([{ f: 0, v: 0 }, { f: 120, v: 10, ease: EASINGS.pro }]);
  });

  test("a top-level camera move across scene origins is left alone", () => {
    const tl = clean(`${P30}\nlook 540 960 -> 2540 960 over 1s at one.end-15f\nscene one for 2s\nscene two for 2s origin 2000 0 0\n`);
    expect(tl.camera.tracks.lookX!.keys).toEqual([{ f: 45, v: 540 }, { f: 75, v: 2540, ease: EASINGS.pro }]);
    expect(tl.camera.tracks.lookZ).toBeUndefined();
    expect(tl.scenes.map((s) => s.camera)).toEqual([{}, {}]);
  });

  test("flash: at the start of its block by default, in the colour given", () => {
    const tl = clean(`${P30}\nscene one for 1s:\n  flash white 4f\nscene two for 1s:\n  flash #0000ff 3f\n`);
    expect(tl.finish.flash!.keys).toEqual([
      { f: 0, v: 1, ease: HOLD }, { f: 4, v: 0, ease: EASINGS.arrive },
      { f: 30, v: 1, ease: HOLD }, { f: 33, v: 0, ease: EASINGS.arrive },
    ]);
    expect(tl.finish.flashR!.keys).toEqual([{ f: 0, v: 1, ease: HOLD }, { f: 30, v: 0, ease: HOLD }]);
    expect(tl.finish.flashB!.keys).toEqual([{ f: 0, v: 1, ease: HOLD }, { f: 30, v: 1, ease: HOLD }]);
    expect(frameRecipe(tl, 30).finish).toMatchObject({ flash: 1, flashColor: [0, 0, 1] });
    expect(frameRecipe(tl, 20).finish.flash).toBe(0);
  });

  test("flash at the top level, at a mark, with a translucent colour", () => {
    const tl = clean(`${P30}\nmark hit at 1.5s\nflash #ffffff80 6f at hit\nscene s for 2s\n`);
    expect(tl.finish.flash!.keys).toEqual([{ f: 0, v: 0, ease: HOLD }, { f: 45, v: 128 / 255, ease: HOLD }, { f: 51, v: 0, ease: EASINGS.arrive }]);
  });

  test("the finish tracks keep their order with a flash", () => {
    const tl = clean(`${P30}\ngrain 5%\nexposure 1\nscene s for 1s:\n  flash white 2f\n`);
    expect(Object.keys(tl.finish)).toEqual(["exposure", "grain", "flash", "flashR", "flashG", "flashB"]);
  });
});

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------

describe("animation", () => {
  test("a chain of steps, each with its own ease and length", () => {
    const layer = element("rect 1 1", "scale 0% -> 120% ease pop over 8f -> 100% ease soft over 4f");
    expect(keys(layer, "scaleX")).toEqual([{ f: 0, v: 0 }, { f: 8, v: 1.2, ease: EASINGS.pop }, { f: 12, v: 1, ease: EASINGS.soft }]);
    expect(keys(layer, "scaleY")).toEqual(keys(layer, "scaleX"));
  });

  test("`over` defaults to the time left in the block", () => {
    expect(keys(element("rect 1 1", "opacity 0% -> 100%"), "opacity")).toEqual([{ f: 0, v: 0 }, { f: 30, v: 1, ease: EASINGS.pro }]);
    expect(keys(element("rect 1 1", "opacity 0% -> 100% at 20f"), "opacity")).toEqual([{ f: 20, v: 0 }, { f: 30, v: 1, ease: EASINGS.pro }]);
    expect(keys(element("rect 1 1 at 10f for 10f", "opacity 0% -> 100%"), "opacity")).toEqual([{ f: 10, v: 0 }, { f: 20, v: 1, ease: EASINGS.pro }]);
    const last = element("rect 1 1", "rotate 0 -> 90 over 10f -> 0");
    expect(keys(last, "rotate")).toEqual([{ f: 0, v: 0 }, { f: 10, v: 90, ease: EASINGS.pro }, { f: 30, v: 0, ease: EASINGS.pro }]);
  });

  test("a chain on a tuple writes keys on every component", () => {
    const layer = element("rect 1 1", "tilt 0deg 28deg -> 0deg 0deg ease spring.default over 12f");
    expect(keys(layer, "tiltX")).toEqual([{ f: 0, v: 0 }, { f: 12, v: 0, ease: EASINGS["spring.default"] }]);
    expect(keys(layer, "tiltY")).toEqual([{ f: 0, v: 28 }, { f: 12, v: 0, ease: EASINGS["spring.default"] }]);
  });

  test("every easing name is known", () => {
    expect(Object.keys(EASINGS)).toHaveLength(24);
    for (const [name, spec] of Object.entries(EASINGS)) {
      expect(keys(element("rect 1 1", `rotate 0 -> 90 ease ${name} over 10f`), "rotate"), name).toEqual([{ f: 0, v: 0 }, { f: 10, v: 90, ease: spec }]);
    }
  });

  test("keys are absolute timeline frames, in every scene", () => {
    const tl = clean(`${P30}\nscene one for 2s\nscene two for 2s:\n  rect 1 1 at 10f:\n    pos 0 0 -> 100 0 over 10f at 5f\n`);
    expect(keys(tl.layers[0]!, "posX")).toEqual([{ f: 75, v: 0 }, { f: 85, v: 100, ease: EASINGS.pro }]);
  });

  test("a key frame may be fractional, and is free of arithmetic noise", () => {
    expect(keys(element("rect 1 1", "rotate 0 -> 90 over 250ms"), "rotate")).toEqual([{ f: 0, v: 0 }, { f: 7.5, v: 90, ease: EASINGS.pro }]);
    expect(keys(element("rect 1 1", "rotate 0 -> 90 over 0.1s"), "rotate")).toEqual([{ f: 0, v: 0 }, { f: 3, v: 90, ease: EASINGS.pro }]);
    expect(0.57 * 30).not.toBe(17.1);
    expect(keys(element("rect 1 1", "rotate 0 -> 90 over 0.57s"), "rotate")).toEqual([{ f: 0, v: 0 }, { f: 17.1, v: 90, ease: EASINGS.pro }]);
    expect(4.1 * 30).not.toBe(123);
    const tl = clean(`${P30}\nscene s for 5s:\n  rect 1 1:\n    rotate 0 -> 90 over 4.1s\n`);
    expect(keys(tl.layers[0]!, "rotate")).toEqual([{ f: 0, v: 0 }, { f: 123, v: 90, ease: EASINGS.pro }]);
  });

  test("statements on one property join into one track, each holding until the next starts", () => {
    const apart = element("rect 1 1", "scale 0% -> 100% over 10f", "scale 80% -> 50% over 5f at 20f");
    expect(keys(apart, "scaleX")).toEqual([{ f: 0, v: 0 }, { f: 10, v: 1, ease: EASINGS.pro }, { f: 20, v: 0.8, ease: HOLD }, { f: 25, v: 0.5, ease: EASINGS.pro }]);
    const joined = element("rect 1 1", "scale 100% -> 50% over 10f at 10f", "scale 0% -> 100% over 10f");
    expect(keys(joined, "scaleX")).toEqual([{ f: 0, v: 0 }, { f: 10, v: 1, ease: EASINGS.pro }, { f: 20, v: 0.5, ease: EASINGS.pro }]);
  });

  test("a still value written with `at` is a step at that time", () => {
    expect(keys(element("rect 1 1", "opacity 0% at 20f"), "opacity")).toEqual([{ f: 0, v: 1 }, { f: 20, v: 0, ease: HOLD }]);
    expect(keys(element("rect 1 1", "opacity 50%", "opacity 0% at 20f"), "opacity")).toEqual([{ f: 0, v: 0.5 }, { f: 20, v: 0, ease: HOLD }]);
    const tl = clean(scene("group:", "  rect 1 1:", "    pos 30 40 at 10f"));
    expect(keys(tl.layers[1]!, "posX")).toEqual([{ f: 0, v: 0 }, { f: 10, v: 30, ease: HOLD }]);
    expect(keys(element("rect 1 1", "pos 30 40 at 10f"), "posY")).toEqual([{ f: 0, v: 960 }, { f: 10, v: 40, ease: HOLD }]);
  });

  test("a fill that steps or moves is one track of colours; its first colour is the layer's fill", () => {
    const layer = element("rect 1 1", "fill red", "fill blue at 10f", "fill blue -> #00ff0080 over 5f at 20f");
    expect(layer.fill).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
    // It stays blue until the last statement starts at frame 20; only then does it ease away.
    expect(layer.colors).toEqual({ fill: { keys: [
      { f: 0, c: [1, 0, 0, 1] }, { f: 10, c: [0, 0, 1, 1], ease: HOLD }, { f: 20, c: [0, 0, 1, 1], ease: HOLD }, { f: 25, c: [0, 1, 0, 128 / 255], ease: EASINGS.pro },
    ] } });
    expect(layer.tracks).toEqual({});
    const tl = clean(scene("rect 1 1:", "  fill red", "  fill blue at 10f", "  fill blue -> #00ff0080 over 5f at 20f"));
    expect(frameRecipe(tl, 5).picture.layers[0]!.fill).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
    expect(frameRecipe(tl, 15).picture.layers[0]!.fill).toEqual({ kind: "solid", color: [0, 0, 1, 1] });
    expect(frameRecipe(tl, 19).picture.layers[0]!.fill).toEqual({ kind: "solid", color: [0, 0, 1, 1] });
    expect(frameRecipe(tl, 25).picture.layers[0]!.fill).toEqual({ kind: "solid", color: [0, 1, 0, 128 / 255] });
  });

  test("an animation may run past the end of its element: it is simply cut", () => {
    expect(keys(element("rect 1 1 for 10f", "rotate 0 -> 90 over 1s"), "rotate")).toEqual([{ f: 0, v: 0 }, { f: 30, v: 90, ease: EASINGS.pro }]);
  });
});

// ---------------------------------------------------------------------------
// Time expressions
// ---------------------------------------------------------------------------

describe("time expressions", () => {
  /** Two one-bar scenes at 120 BPM and 60 fps; the lines go in the second. */
  const beats = (...lines: string[]): Timeline =>
    ok(`${P60}\ntempo 120\nmark hit at 2.5s\nlet gap = 6f\nscene one for 1bar\nscene two for 1bar:\n${lines.map((l) => `  ${l}\n`).join("")}`);
  const startOf = (expr: string): number => beats(`rect 1 1 at ${expr}`).layers[0]!.start;

  test("a bare time is measured from the start of the enclosing block", () => {
    expect(startOf("0.5s")).toBe(150);
    expect(startOf("250ms")).toBe(135);
    expect(startOf("12f")).toBe(132);
    expect(startOf("1b")).toBe(150);
    expect(startOf("0.5bar")).toBe(180);
    expect(startOf("gap")).toBe(126);
    expect(startOf("0")).toBe(120);
  });

  test("positions, marks and scene edges are absolute", () => {
    expect(startOf("@2:2")).toBe(150);
    expect(startOf("@2:3.3")).toBe(195);
    expect(startOf("hit")).toBe(150);
    expect(startOf("scene.start")).toBe(120);
    expect(startOf("two.start")).toBe(120);
    expect(startOf("one.end")).toBe(120);
  });

  test("each can be moved by a duration", () => {
    expect(startOf("hit+6f")).toBe(156);
    expect(startOf("hit-0.1s")).toBe(144);
    expect(startOf("hit + gap")).toBe(156);
    expect(startOf("scene.start+1b")).toBe(150);
    expect(startOf("scene.end-30f")).toBe(210);
    expect(startOf("one.end+10f")).toBe(130);
    expect(startOf("@2:1+1b")).toBe(150);
    expect(startOf("1b+6f")).toBe(156);
    expect(startOf("end-1b")).toBe(210);
    expect(startOf("gap+gap")).toBe(132);
  });

  test("inside an element, times are local to the element and `end` is its end", () => {
    const tl = beats("rect 1 1 at 1b for 2b:", "  opacity 0% -> 100% over 6f at 6f", "  rotate 0 -> 90 over 6f at end-6f", "  scale 1 -> 2 over 6f at hit+6f", "  trim 0% 0% -> 0% 100% over 6f at scene.end-36f");
    const layer = tl.layers[0]!;
    expect([layer.start, layer.end]).toEqual([150, 210]);
    expect(keys(layer, "opacity")!.map((k) => k.f)).toEqual([156, 162]);
    expect(keys(layer, "rotate")!.map((k) => k.f)).toEqual([204, 210]);
    expect(keys(layer, "scaleX")!.map((k) => k.f)).toEqual([156, 162]);
    expect(keys(layer, "trimEnd")!.map((k) => k.f)).toEqual([204, 210]);
  });

  test("at the scene level, times are local to the scene", () => {
    const tl = beats("zoom 100% -> 120% over 1b at 1b", "flash white 2f at end-2f");
    expect(tl.scenes.map((s) => s.camera.zoom?.keys.map((k) => k.f))).toEqual([undefined, [150, 180]]);
    expect(tl.finish.flash!.keys.map((k) => k.f)).toEqual([0, 238, 240]);
  });

  test("a child's `at` is measured from its group", () => {
    const tl = beats("group at 1b:", "  rect 1 1 at 1b");
    expect(tl.layers.map((l) => l.start)).toEqual([150, 180]);
  });

  test("a top-level time is measured from the start of the piece", () => {
    const tl = clean(`${P30}\nrect 1 1 at 1s for 1s:\n  opacity 0% -> 100% over 10f at two.start\nscene one for 1s\nscene two for 1s\n`);
    expect([tl.layers[0]!.start, tl.layers[0]!.end]).toEqual([30, 60]);
    expect(keys(tl.layers[0]!, "opacity")!.map((k) => k.f)).toEqual([30, 40]);
  });
});

// ---------------------------------------------------------------------------
// Beats that fall between frames
// ---------------------------------------------------------------------------

describe("beats that fall between frames", () => {
  /** At 128 BPM and 30 fps a beat is 14.0625 frames, so no beat of the first four bars but the first falls on a frame. */
  const at128 = (...lines: string[]): string => `${P30}\ntempo 128\nmark hit at @1:2\nscene s for 4bar:\n${lines.map((l) => `  ${l}\n`).join("")}`;
  const value = (tl: Timeline, track: string, f: number): number => evalTrack(tl.layers.at(-1)!.tracks[track], f, Number.NaN);
  const TEMPOS = Array.from({ length: 121 }, (_, i) => 60 + i);
  const RATES = [24, 30, 60];

  test("a flash covers the whole frame an element at the same time starts on", () => {
    for (const fps of RATES) {
      for (const bpm of [90, 110, 128, 140, 174]) {
        for (const pos of ["1:1", "1:2", "1:3", "1:4", "2:1", "2:2", "2:3", "2:4"]) {
          const tl = clean(`project "t" 1080x1920 @${fps}\ntempo ${bpm}\nscene s for 4bar:\n  rect 1 1 at @${pos}\n  flash white 4f at @${pos}\n`);
          const start = tl.layers[0]!.start;
          const name = `${bpm} BPM, ${fps} fps, @${pos}`;
          expect(frameRecipe(tl, start).finish.flash, name).toBe(1);
          if (start > 0) expect(frameRecipe(tl, start - 1).finish.flash, name).toBe(0);
          expect(frameRecipe(tl, start + 4).finish.flash, name).toBe(0);
        }
      }
    }
  });

  test("a flash keeps its length, and its colour is there from its first frame", () => {
    const tl = clean(at128("flash #ff0000 2f at hit", "flash #0000ff 2f at @1:3"));
    expect(tl.finish.flash!.keys.map((k) => k.f)).toEqual([0, 14, 16, 28, 30]); // the beats are at 14.0625 and 28.125
    expect(frameRecipe(tl, 14).finish.flashColor).toEqual([1, 0, 0]);
    expect(frameRecipe(tl, 28).finish.flashColor).toEqual([0, 0, 1]);
  });

  test("flashes that meet on a beat do not overlap", () => {
    const tl = clean(at128("flash white 1b at @1:4", "flash red 1b at @2:1")); // 42.1875 and 56.25
    expect(tl.finish.flash!.keys.map((k) => k.f)).toEqual([0, 42, 56, 56, 70.0625]);
    expect(frameRecipe(tl, 55).finish.flash).toBeLessThan(0.01);
    expect(frameRecipe(tl, 56).finish.flash).toBe(1);
  });

  test("a still value written with `at` takes effect on the frame an element at the same time starts on", () => {
    const tl = clean(at128("saturation 0% at hit", "rect 1 1 at hit", "rect 1 1:", "  opacity 0% at hit"));
    expect(tl.layers[0]!.start).toBe(14);
    expect([value(tl, "opacity", 13), value(tl, "opacity", 14)]).toEqual([1, 0]);
    expect([frameRecipe(tl, 13).finish.saturation, frameRecipe(tl, 14).finish.saturation]).toEqual([1, 0]);
    // The tenth beat is at 126.5625: that rounds up, for both.
    const late = clean(at128("rect 1 1 at @3:2", "rect 1 1:", "  opacity 0% at @3:2"));
    expect(late.layers[0]!.start).toBe(127);
    expect([value(late, "opacity", 126), value(late, "opacity", 127)]).toEqual([1, 0]);
    // One that rounds to the start of its block is there from the first frame.
    const early = clean(scene("rect 1 1:", "  opacity 0% at 0.3f", "saturation 0% at 0.3f"));
    expect(frameRecipe(early, 0).picture.layers[0]!.opacity).toBe(0);
    expect(frameRecipe(early, 0).finish.saturation).toBe(0);
  });

  test("a move that starts with a jump jumps on that frame too, and keeps its own time", () => {
    const down = clean(at128("rect 1 1:", "  opacity 100%", "  opacity 0% -> 100% over 10f at hit"));
    expect(keys(down.layers[0]!, "opacity")).toEqual([
      { f: 0, v: 1 }, { f: 14, v: 0, ease: HOLD }, { f: 14.0625, v: 0, ease: HOLD }, { f: 24.0625, v: 1, ease: EASINGS.pro },
    ]);
    // Up to the next frame: nothing is drawn between 126.5625 and 127, so the move's own start is the jump.
    const up = clean(at128("rect 1 1:", "  opacity 100%", "  opacity 0% -> 100% over 10f at @3:2"));
    expect(keys(up.layers[0]!, "opacity")).toEqual([{ f: 0, v: 1 }, { f: 126.5625, v: 0, ease: HOLD }, { f: 136.5625, v: 1, ease: EASINGS.pro }]);
    expect(value(up, "opacity", 126)).toBe(1);
    expect(value(up, "opacity", 127)).toBeLessThan(0.05);
    // Without a jump there is nothing to round.
    const none = clean(at128("rect 1 1:", "  opacity 0%", "  opacity 0% -> 100% over 10f at hit"));
    expect(keys(none.layers[0]!, "opacity")).toEqual([{ f: 0, v: 0 }, { f: 14.0625, v: 0, ease: HOLD }, { f: 24.0625, v: 1, ease: EASINGS.pro }]);
  });

  test("a move that runs into a jump ends on the jump's frame", () => {
    const tl = clean(at128("rect 1 1:", "  opacity 0% -> 100% over 1b", "  opacity 50% at hit"));
    expect(keys(tl.layers[0]!, "opacity")).toEqual([{ f: 0, v: 0 }, { f: 14, v: 1, ease: EASINGS.pro }, { f: 14, v: 0.5, ease: HOLD }]);
    expect(value(tl, "opacity", 13)).toBeGreaterThan(0.9);
    expect(value(tl, "opacity", 14)).toBe(0.5);
  });

  test("moves that meet on a beat are one move: no overlap, no gap, no jump", () => {
    // The second starts 5 beats into the piece, and the first ends 2 beats after a scene that starts on the fourth.
    const tl = clean(`${P30}\ntempo 140\nscene a for 3b\nscene b for 4b:\n  rect 1 1:\n    opacity 0% -> 100% over 2b\n    opacity 100% -> 0% over 1b at @2:2\n`);
    expect(keys(tl.layers[0]!, "opacity")!.map((k) => k.f)).toEqual([38.571429, 64.285714, 77.142857]);
  });

  test("what lasts as long as its scene is there on every frame of it, and on no other", () => {
    for (const fps of RATES) {
      for (const bpm of TEMPOS) {
        for (const length of ["2b", "1bar", "1.5b"]) {
          const body = Array.from({ length: 8 }, (_, i) => `scene s${i} for ${length}:\n  rect 1 1 for ${length}\n  group for ${length}:\n    rect 1 1 for ${length}\n`).join("");
          const tl = clean(`project "t" 1080x1920 @${fps}\ntempo ${bpm}\n${body}`);
          for (const layer of tl.layers) {
            const scene = tl.scenes.find((s) => s.name === layer.scene)!;
            expect([layer.start, layer.end], `${bpm} BPM, ${fps} fps, ${length}, ${layer.id}`).toEqual([scene.start, scene.end]);
          }
        }
      }
    }
  });

  test("a beat is one frame, however it is reached", () => {
    for (const fps of RATES) {
      for (const bpm of TEMPOS) {
        const tl = clean(`project "t" 1080x1920 @${fps}
tempo ${bpm}
mark five at @2:2
scene a for 3b
scene b for 1b
scene c for 3bar:
  rect 1 1 at 1b
  rect 1 1 at @2:2
  rect 1 1 at five
  rect 1 1 at a.end+2b
  rect 1 1 at end-11b
  rect 1 1 for 1b
  group at 1b:
    group at 1b:
      rect 1 1 at 1b
      rect 1 1 at five+2b
      rect 1 1 at @2:4
      rect 1 1 at end-9b
`);
        const name = `${bpm} BPM, ${fps} fps`;
        const starts = tl.layers.filter((l) => l.kind === "shape").map((l) => l.start);
        expect(new Set([...starts.slice(0, 5), tl.layers[5]!.end]).size, name).toBe(1);
        expect(new Set(starts.slice(6)).size, name).toBe(1);
      }
    }
    // Three marks a third of a beat apart end a millionth of a frame short of 10, so that 2.5 more is just under a half.
    const thirds = clean(`${P30}\ntempo 180\nlet third = 0.333333333b\nmark a at third\nmark b at a+third\nmark c at b+third\nscene s for 2b:\n  rect 1 1 at c+2.5f\n  rect 1 1 at 12.5f\n`);
    expect(thirds.marks.c).toBe(9.999999);
    expect(thirds.layers.map((l) => l.start)).toEqual([13, 13]);
  });

  test("`end` and a scene's edges are the beats they are on, not the frames these are rounded to", () => {
    // Scene two runs from 56.25 to 112.5.
    const tl = clean(`${P30}\ntempo 128\nmark cut at two.start\nmark out at two.end\nscene one for 1bar\nscene two for 1bar:\n  rect 1 1:\n    opacity 0% -> 100% over 1b\n    rotate 0 -> 90 over 1b at end-1b\n    scale 1 -> 2 over 1b at scene.end-1b\n    tilt 0 0 -> 9 9\n`);
    expect(tl.marks).toEqual({ cut: 56.25, out: 112.5 });
    expect(tl.scenes[1]).toMatchObject({ start: 56, end: 113 });
    expect(keys(tl.layers[0]!, "opacity")!.map((k) => k.f)).toEqual([56.25, 70.3125]);
    expect(keys(tl.layers[0]!, "rotate")!.map((k) => k.f)).toEqual([98.4375, 112.5]);
    expect(keys(tl.layers[0]!, "scaleX")!.map((k) => k.f)).toEqual([98.4375, 112.5]);
    expect(keys(tl.layers[0]!, "tiltX")!.map((k) => k.f)).toEqual([56.25, 112.5]);
  });
});

// ---------------------------------------------------------------------------
// Diagnostics
// ---------------------------------------------------------------------------

describe("diagnostics", () => {
  test("an error means no timeline; a warning does not", () => {
    expect(compile(input(scene("rect 1 1:", "  scael 2"))).timeline).toBeNull();
    const r = compile(input(`${P30}\nlet x = 3\nscene s for 1s\n`));
    expect(r.diagnostics.map((d) => [d.code, d.severity])).toEqual([["W401", "warning"]]);
    expect(r.timeline).not.toBeNull();
  });

  test("a syntax error is reported as the parser gives it, and nothing else is", () => {
    const text = `${P30}\nlet x = 3\nscene s for 1s:\n  rect 1 1:\n    scale 1 ->\nwibble\n`;
    const r = compile(input(text));
    expect(r.timeline).toBeNull();
    expect(r.diagnostics).toEqual(parse(text, "t.vs").diagnostics);
    expect(r.diagnostics.map((d) => d.code)).toEqual(["E110", "E111"]);
  });

  test("diagnostics carry the file name and come in source order", () => {
    const r = compile(input(`${P30}\nlet x = 3\nscene s for 1s:\n  rect 1 1:\n    scael 2\n    fill inky\n`, { file: "a b/halo.vs" }));
    expect(r.diagnostics.map((d) => [d.code, d.file, d.line])).toEqual([["W401", "a b/halo.vs", 2], ["E202", "a b/halo.vs", 5], ["E201", "a b/halo.vs", 6]]);
    expect(formatDiagnostic(r.diagnostics[1]!)).toBe('E202 a b/halo.vs:5:5 unknown property "scael" → did you mean "scale"? fix: 5:5-5:10="scale"');
  });

  test("every code the compiler reports is in the list", () => {
    const seen = new Set<string>();
    for (const src of [
      scene("image nope"), scene("rect 1 1:", "  scael 2"), scene("rect 1 1:", "  scale 1 -> 2 ease snapp"), scene("rect 1 1:", "  rotate 10px"),
      scene("rect 1 1 at nope"), `${P30}\nlet a = 1\nlet a = 2\nscene s for 1s\n`, scene('text "x":', '  font "Nope"'), scene("rect 1 1:", "  opacity 200%"),
      `${P30}\nscene s for 1bar\n`, 'project "t"\n', scene("ellipse 1 1:", "  radius 4"), `${P30}\nscene s\n`, scene("rect 1 1 for 2s"), scene('text "x":', '  font "//host/share/a.ttf"'),
      scene("rect 1 1 for 0s"), scene("rect 1 1 at -1s"), scene("rect 1 1:", "  scale 1", "  scale 2"), `${P30}\nimage m = "missing.png"\n`,
    ]) for (const code of codes(src)) seen.add(code);
    expect([...seen].sort()).toEqual(["E201", "E202", "E203", "E204", "E205", "E206", "E208", "E209", "E210", "E211", "E212", "E213", "E301", "E302", "E303", "E304", "E305", "W401", "W404", "W405"]);
    for (const code of seen) expect(ALL_CODES).toContain(code);
  });

  describe("E110 the wrong number of values", () => {
    test("too few, at the last value written", () => {
      const d = diag(scene("rect 1 1:", "  tilt 10deg"), "E110");
      expect(d).toMatchObject({ line: 4, col: 10, endCol: 15 });
      expect(d.message).toMatch(/X Y/);
      for (const prop of ["pos 1", "anchor 50%", "trim 50%", "size 10", "dash 4", "stroke red", "shadow red 1 0"]) expect(codes(scene("rect 1 1:", `  ${prop}`)), prop).toEqual(["E110"]);
      for (const prop of ["look 1", "orbit 10deg"]) expect(codes(scene(prop)), prop).toEqual(["E110"]);
    });
    test("too many, at the first value that has no place", () => {
      expect(diag(scene("rect 1 1:", "  rotate 1 2"), "E110")).toMatchObject({ line: 4, col: 14, endCol: 15 });
      for (const prop of ["pos 1 2 3 4", "scale 1 2 3", "opacity 1 1", "tilt 1 2 3", "radius 1 2", "fill red blue", "stroke red 1 2", "shadow red 1 0 0 0", "blend add add", "anchor 0 0 0"]) {
        expect(codes(scene("rect 1 1:", `  ${prop}`)), prop).toEqual(["E110"]);
      }
      for (const prop of ['font "Inter" "Anton"', "size 1 2", "weight 1 2", "color red blue", "align left right", "tracking 1 2", "leading 1 2", "wrap 1 2", "fit 1 2", "figures normal tabular", "decorative on off"]) expect(codes(scene('text "x":', `  ${prop}`)), prop).toEqual(["E110"]);
      for (const prop of ["zoom 1 2", "roll 1 2", "look 1 2 3 4", "exposure 1 2", "grain 1% 2%"]) expect(codes(scene(prop)), prop).toEqual(["E110"]);
    });
    test("a step with more or fewer parts than the start", () => {
      expect(diag(scene("rect 1 1:", "  pos 0 0 -> 1 1 1"), "E110")).toMatchObject({ line: 4, col: 13 });
      expect(codes(scene("look 0 0 0 -> 1 1"))).toEqual(["E110"]);
    });
  });

  describe("one statement, one problem", () => {
    test("only the first is reported", () => {
      expect(codes(scene("rect 1 1:", "  tilt 1px 2px"))).toEqual(["E204"]);
      expect(codes(scene("rect 1 1:", "  scale 1px -> 2 ease nope over 0f at nope"))).toEqual(["E204"]);
      expect(codes(scene("rect 1 1:", "  scale 1 -> 2 ease nope over 0f at nope"))).toEqual(["E203"]);
      expect(codes(scene("rect -1 -1 radius -1"))).toEqual(["E209"]);
      expect(codes(scene("flash nope 0f at nope"))).toEqual(["E201"]);
    });
    test("and each statement is still checked on its own", () => {
      expect(codes(scene("rect 1 1:", "  scael 2", "  rotate 10px", "  fill inky"))).toEqual(["E202", "E204", "E201"]);
    });
  });

  describe("E201 unknown name", () => {
    test("an image that was never declared", () => {
      const d = diag(`${P30}\nimage badge = "a.png"\nscene s for 1s:\n  image bagde\n`, "E201");
      expect(d).toMatchObject({ line: 4, col: 9, endCol: 14, suggestion: "badge", fix: { line: 4, col: 9, endLine: 4, endCol: 14, text: "badge" } });
    });
    test("a colour: palette names, lets and the built-in names are all candidates", () => {
      expect(diag(scene("rect 1 1:", "  fill whit"), "E201").suggestion).toBe("white");
      expect(diag(`${P30}\nlet tint = #ff0000\nscene s for 1s:\n  rect 1 1:\n    fill tnt\n`, "E201").suggestion).toBe("tint");
      expect(diag(scene("rect 1 1:", "  fill zzzzzz"), "E201").suggestion).toBeUndefined();
      expect(codes(scene("bg nope"))).toContain("E201");
      expect(codes(scene("flash nope 2f"))).toContain("E201");
      expect(codes(scene("rect 1 1:", "  fill linear(white, nope)"))).toContain("E201");
      expect(codes(`${P30}\npalette a nope\nscene s for 1s\n`)).toContain("E201");
    });
    test("a number: the lets are the candidates", () => {
      const d = diag(`${P30}\nlet wide = 200\nscene s for 1s:\n  rect widde 10\n`, "E201");
      expect(d).toMatchObject({ line: 4, col: 8, suggestion: "wide" });
      expect(codes(scene("rect 1 1:", "  pos nope 0"))).toContain("E201");
      expect(codes(scene("rect 1 1 for nope"))).toContain("E201");
    });
    test("a name inside a let is reported where the let is written", () => {
      const d = diag(`${P30}\npalette ink #000\nlet tint = inky\nscene s for 1s:\n  rect 1 1:\n    fill tint\n`, "E201");
      expect(d).toMatchObject({ line: 3, col: 12, suggestion: "ink" });
    });
    test("a let or a palette colour defined in terms of itself", () => {
      expect(codes(`${P30}\nlet a = b\nlet b = a\nscene s for 1s:\n  rect a 1\n`)).toContain("E201");
      expect(codes(`${P30}\npalette a b, b a\nscene s for 1s\n`)).toContain("E201");
    });
  });

  describe("E202 unknown property", () => {
    test("in an element, with the nearest property as a fix", () => {
      const d = diag(scene("rect 1 1:", "  scael 2"), "E202");
      expect(d).toMatchObject({ line: 4, col: 5, endCol: 10, suggestion: "scale", fix: { line: 4, col: 5, endLine: 4, endCol: 10, text: "scale" } });
    });
    test("in a scene", () => {
      expect(diag(scene("zom 120%"), "E202").suggestion).toBe("zoom");
      expect(diag(scene("frobnicate 3"), "E202").suggestion).toBeUndefined();
    });
  });

  describe("E203 unknown easing", () => {
    test("in any step of a chain, and at the scene level", () => {
      expect(diag(scene("rect 1 1:", "  scale 0 -> 1 over 5f -> 2 ease wobbly"), "E203")).toMatchObject({ line: 4, col: 36, endCol: 42 });
      expect(diag(scene("rect 1 1:", "  scale 0 -> 1 over 5f -> 2 ease wobbly"), "E203").suggestion).toBeUndefined();
      expect(diag(scene("rect 1 1:", "  scale 0 -> 1 over 5f -> 2 ease sprnig.default"), "E203").suggestion).toBe("spring.default");
      expect(diag(scene("rect 1 1:", "  scale 0 -> 1 ease spring.defualt"), "E203").suggestion).toBe("spring.default");
      expect(diag(scene("zoom 1 -> 2 ease arive"), "E203").suggestion).toBe("arrive");
      expect(diag(scene("rect 1 1:", "  scale 0 -> 1 ease hold"), "E203").message).toMatch(/hold/);
    });
  });

  describe("E204 wrong unit", () => {
    test("a number with a unit its place does not take", () => {
      expect(diag(scene("rect 1 1:", "  rotate 10px"), "E204")).toMatchObject({ line: 4, col: 12, endCol: 16 });
      for (const prop of ["pos 10deg 0", "pos 0 0 50%", "scale 10px", "opacity 10deg", "tilt 1px 2px", "anchor 10px 10px", "trim 0px 10px", "size 50% 50%", "radius 10%",
        "stroke red 2%", "dash 2% 2%", "shadow red 4% 0 0", "fill 12"]) {
        expect(codes(scene("rect 1 1:", `  ${prop}`)), prop).toEqual(["E204"]);
      }
      for (const prop of ["size 10deg", "weight 400px", "tracking 2%", "color 5", 'font 12', "leading 100px", "wrap 10deg", "fit 1s", "figures 5", "decorative 1"]) expect(codes(scene('text "x":', `  ${prop}`)), prop).toEqual(["E204"]);
      for (const prop of ["zoom 10px", "look 10deg 0", "orbit 10px 0", "roll 10%", "exposure 10%", "contrast 10px", "temperature 10%", "rgbsplit 10%", "blur 10%"]) {
        expect(codes(scene(prop)), prop).toEqual(["E204"]);
      }
    });
    test("header values", () => {
      expect(codes(scene("rect 50% 10"))).toEqual(["E204"]);
      expect(codes(scene("rect 10 10 radius 5deg"))).toEqual(["E204"]);
      expect(codes(scene("poly 5px 10"))).toEqual(["E204"]);
      expect(codes(scene("line 0 0 10s 10"))).toEqual(["E204"]);
    });
    test("a time needs a time unit", () => {
      expect(codes(scene("rect 1 1 at 2"))).toEqual(["E204"]);
      expect(codes(scene("rect 1 1 for 20px"))).toEqual(["E204"]);
      expect(codes(scene("rect 1 1:", "  scale 0 -> 1 over 50%"))).toEqual(["E204"]);
      expect(codes(`${P30}\nscene s for 2\n`)).toEqual(["E204"]);
      expect(codes(scene("flash white 2"))).toEqual(["E204"]);
    });
    test("top-level numbers", () => {
      expect(codes(`${P30}\ntempo 120px\nscene s for 1s\n`)).toEqual(["E204"]);
      expect(codes(`${P30}\nlens 50px\nscene s for 1s\n`)).toEqual(["E204"]);
      expect(codes(`${P30}\nmusic "bed.wav" gain 3px\nscene s for 1s\n`)).toEqual(["E204"]);
      expect(codes(`${P30}\nscene s for 1s origin 0 0 10%\n`)).toEqual(["E204"]);
    });
    test("a value of the wrong kind", () => {
      expect(codes(scene("rect 1 1:", '  scale "big"'))).toEqual(["E204"]);
      expect(codes(scene("rect 1 1:", "  opacity red"))).toEqual(["E204"]);
      expect(codes(scene("rect 1 1:", "  stroke none 2"))).toEqual(["E204"]);
      expect(codes(`${P30}\nlet w = "wide"\nscene s for 1s:\n  rect w 10\n`)).toEqual(["E204"]);
      expect(codes(`${P30}\nlet t = #ff0000\nscene s for 1s:\n  rect 1 1 at t\n`)).toEqual(["E204"]);
    });
  });

  describe("E205 unknown mark or scene", () => {
    test("a mark", () => {
      const d = diag(`${P30}\nmark hit at 1s\nscene s for 2s:\n  rect 1 1 at hti+2f\n`, "E205");
      expect(d).toMatchObject({ line: 4, col: 15, endCol: 18 });
      expect(diag(`${P30}\nmark drop at 1s\nscene s for 2s:\n  rect 1 1 at dropp\n`, "E205").suggestion).toBe("drop");
    });
    test("a scene", () => {
      const d = diag(`${P30}\nscene intro for 1s\nscene s for 2s:\n  rect 1 1 at intor.end\n`, "E205");
      expect(d.suggestion).toBe("intro.end");
      expect(d.fix).toBeUndefined();
      expect(codes(scene("rect 1 1 at s.middle"))).toEqual(["E205"]);
      expect(diag(scene("rect 1 1 at s.strat+2f"), "E205")).toMatchObject({ suggestion: "s.start", fix: { line: 3, col: 15, endLine: 3, endCol: 22, text: "s.start" } });
      expect(codes(`${P30}\nrect 1 1 at scene.start\nscene s for 1s\n`)).toEqual(["E205"]); // no scene encloses a top-level element
    });
    test("a mark defined in terms of itself", () => {
      expect(codes(`${P30}\nmark a at b\nmark b at a+1s\nscene s for 1s\n`)).toContain("E205");
    });
  });

  describe("a fix is applied unasked, so it is offered only where it is hardly a guess", () => {
    const offered = (d: Diagnostic): (string | undefined)[] => [d.suggestion, d.fix?.text];
    test("never for the author's own colours, marks and scenes", () => {
      expect(offered(diag(`${P30}\npalette ink2 #0d0d0e\nscene s for 1s:\n  rect 1 1:\n    fill ink3\n`, "E201"))).toEqual(["ink2", undefined]);
      expect(offered(diag(scene("rect 1 1:", "  fill whit"), "E201"))).toEqual(["white", undefined]);
      expect(offered(diag(scene("bg linear(whit, black)"), "E201"))).toEqual(["white", undefined]);
      expect(offered(diag(`${P30}\nmark drop at 1s\nscene s for 2s:\n  rect 1 1 at dropp\n`, "E205"))).toEqual(["drop", undefined]);
      expect(offered(diag(`${P30}\nscene intro for 1s\nscene s for 2s:\n  rect 1 1 at intro1.start\n`, "E205"))).toEqual(["intro.start", undefined]);
    });
    test("not between two words that are as likely", () => {
      expect(offered(diag(scene("rect 1 1:", "  motionblur of"), "E209"))).toEqual(["off", undefined]);
    });
    test("not for a number whose name differs in a digit", () => {
      expect(offered(diag(`${P30}\nlet gap1 = 200\nscene s for 1s:\n  rect gap2 10\n`, "E201"))).toEqual(["gap1", undefined]);
      expect(offered(diag(`${P30}\nlet wide = 200\nscene s for 1s:\n  rect widde 10\n`, "E201"))).toEqual(["wide", "wide"]);
    });
    test("not for a property of one axis, which the language does not have", () => {
      expect(offered(diag(scene("rect 1 1:", "  scaleX 50%"), "E202"))).toEqual(["scale", undefined]);
      expect(offered(diag(scene("rect 1 1:", "  posY 50%"), "E202"))).toEqual(["pos", undefined]);
    });
    test("the turns about an axis are named for what they are", () => {
      for (const [name, near, message] of [
        ["rotateX", "tilt", 'a turn about the X axis is the first angle of "tilt X Y"'],
        ["rotateY", "tilt", 'a turn about the Y axis is the second angle of "tilt X Y"'],
        ["rotatey", "tilt", 'a turn about the Y axis is the second angle of "tilt X Y"'],
        ["rotateZ", "rotate", 'a turn about the Z axis is "rotate"'],
      ] as const) {
        const d = diag(scene("rect 1 1:", `  ${name} 0deg -> 40deg`), "E202");
        expect(offered(d), name).toEqual([near, undefined]);
        expect(d.message).toBe(`unknown property "${name}": ${message}`);
      }
    });
    test("`spring` is the spring with no more to its name", () => {
      const d = diag(scene("rect 1 1:", "  scale 0 -> 1 ease spring"), "E203");
      expect(d).toMatchObject({ suggestion: "spring.default", fix: { line: 4, col: 23, endLine: 4, endCol: 29, text: "spring.default" } });
    });
    test("a difference in case is put right", () => {
      expect(offered(diag(scene("rect 1 1:", "  Opacity 50%"), "E202"))).toEqual(["opacity", "opacity"]);
      expect(offered(diag(scene("rect 1 1:", "  scale 0 -> 1 ease M3EMPH"), "E203"))).toEqual(["m3Emph", "m3Emph"]);
      expect(offered(diag(scene('text "x":', '  font "INSTRUMENT SERIF"'), "E208"))).toEqual(["Instrument Serif", '"Instrument Serif"']);
      // Two slips in a font: only a suggestion.
      expect(offered(diag(scene('text "x":', '  font "Antonio"'), "E208"))).toEqual(["Anton", undefined]);
    });
  });

  describe("E206 duplicate name or ID", () => {
    test("names", () => {
      expect(diag(`${P30}\nlet a = 1\nlet a = 2\nscene s for 1s:\n  rect a a\n`, "E206")).toMatchObject({ line: 3, col: 5 });
      expect(codes(`${P30}\npalette ink #000, ink #111\nscene s for 1s\n`)).toContain("E206");
      expect(codes(`${P30}\npalette ink #000\nlet ink = 3\nscene s for 1s\n`)).toContain("E206");
      expect(codes(`${P30}\nmark hit at 1s\nmark hit at 2s\nscene s for 3s\n`)).toContain("E206");
      expect(codes(`${P30}\nlet hit = 1s\nmark hit at 2s\nscene s for 3s\n`)).toContain("E206");
      expect(codes(`${P30}\nimage a = "a.png"\nimage a = "a.png"\nscene s for 1s:\n  image a\n`)).toEqual(["E206"]);
      expect(codes(`${P30}\nscene s for 1s\nscene s for 1s\n`)).toEqual(["E206"]);
    });
    test("IDs, anywhere in the file", () => {
      const d = diag(scene("rect 1 1  #a", "group:  #g", "  rect 1 1:  #b", "    scale 1  #a"), "E206");
      expect(d).toMatchObject({ line: 6, col: 16, endCol: 18 });
      expect(d.message).toMatch(/line 3/);
    });
    test("names that already mean something", () => {
      expect(codes(`${P30}\npalette white #fefefe\nscene s for 1s\n`)).toContain("E206");
      expect(codes(`${P30}\nlet none = 3\nscene s for 1s\n`)).toContain("E206");
      expect(codes(`${P30}\nmark end at 1s\nscene s for 1s\n`)).toContain("E206");
      expect(codes(`${P30}\nscene top for 1s\n`)).toEqual(["E206"]);
    });
    test("statements that can only be written once", () => {
      expect(diag(`${P30}\n${P30}\nscene s for 1s\n`, "E206").line).toBe(2);
      expect(codes(`${P30}\ntempo 120\ntempo 90\nscene s for 1s\n`)).toEqual(["E206"]);
      expect(codes(`${P30}\nlens 50\nlens 35\nscene s for 1s\n`)).toEqual(["E206"]);
      expect(codes(`${P30}\nmusic "bed.wav"\nmusic "bed.wav"\nscene s for 1s\n`)).toEqual(["E206"]);
    });
  });

  describe("E213 path on the network", () => {
    const places = ["//cdn.example/share/logo.png", "\\\\cdn.example\\share\\logo.png", "/\\cdn.example/share/logo.png", "\\/cdn.example/share/logo.png",
      "\\\\?\\UNC\\cdn.example\\share\\logo.png", "\\\\?\\C:\\logo.png", "file://cdn.example/share/logo.png", "FILE:\\\\cdn.example\\share\\logo.png", "//"];
    const named = (path: string) => quoteString(path);
    test("for a picture, for music and for a font, whatever the caller knows of the file", () => {
      for (const path of places) {
        const meta: SourceMeta = { id: "eeeeeeeeeeeeeeee", path, kind: "image", duration: 0, width: 4, height: 4 };
        for (const sources of [{}, { [path]: null }, { [path]: meta }]) {
          const image = compile(input(`${P30}\nimage a = ${named(path)}\nscene s for 1s:\n  image a\n`, { sources }));
          expect(image.diagnostics.map((d) => [d.code, d.severity, d.line, d.col]), path).toEqual([["E213", "error", 2, 11]]);
          expect(image.timeline, path).toBeNull();
          expect(compile(input(`${P30}\nmusic ${named(path)}\nscene s for 1s\n`, { sources })).diagnostics.map((d) => [d.code, d.line]), path).toEqual([["E213", 2]]);
        }
        expect(codes(scene('text "x":', `  font ${named(path)}`)), path).toEqual(["E213"]);
      }
      expect(diag(`${P30}\nimage a = "//cdn.example/x.png"\nscene s for 1s:\n  image a\n`, "E213").message)
        .toBe('"//cdn.example/x.png" is on the network, and a script names files on this machine only: copy the file into the project');
    });
    test("not for a path that only looks a little like one", () => {
      for (const path of ["/logo.png", "a//b.png", "C:\\pictures\\logo.png", "file:/logo.png", "file:///C:/logo.png", "files//logo.png", "http://cdn.example/logo.png", " //x.png"]) {
        expect(codes(`${P30}\nimage a = ${named(path)}\nscene s for 1s:\n  image a\n`), path).toEqual(["W405"]);
      }
    });
  });

  describe("E208 unknown font", () => {
    test("a font file that is not there, or is not one that can be used: which, and why, with none offered in its place", () => {
      for (const path of ["Mine.ttf", "fonts/Anton.otf", "C:\\fonts\\Inter.WOFF2", "inter.woff", "all.ttc"]) {
        const src = scene('text "x":', `  font ${quoteString(path)}`);
        const said = (sources: CompileInput["sources"]): Diagnostic => {
          const { diagnostics } = compile(input(src, { sources }));
          expect(diagnostics.map((d) => d.code), path).toEqual(["E208"]);
          return diagnostics[0]!;
        };
        const missing = said({ [path]: null });
        expect(missing.message, path).toBe(`the font file ${quoteString(path)} was not found: its path is written from the folder of the script`);
        // Nobody looked for it.
        expect(said({}).message, path).toBe(missing.message);
        const broken = said({ [path]: { problem: "it is a picture" } });
        expect(broken.message, path).toBe(`the font file ${quoteString(path)} cannot be used: it is a picture`);
        for (const d of [missing, broken]) {
          expect(d, path).toMatchObject({ line: 4, col: 10 });
          expect(d, path).not.toHaveProperty("suggestion");
          expect(d, path).not.toHaveProperty("fix");
        }
      }
    });
    test("a font file that was opened is a font like the others, for a text and for its marked words", () => {
      const fonts = boxFonts([...BUNDLED_FONTS, "assets/Mine.ttf"]);
      const r = compile(input(scene('text "one *two*":', '  font "assets/Mine.ttf"', "  em:", '    font "Anton"'), { fonts }));
      expect(r.diagnostics.map(formatDiagnostic)).toEqual([]);
      expect(r.timeline!.layers.slice(1).map((l) => lettersOf(l).font)).toEqual(["assets/Mine.ttf", "Anton"]);
      const marked = compile(input(scene('text "one *two*":', "  em:", '    font "assets/Mine.ttf"'), { fonts }));
      expect(marked.timeline!.layers.slice(1).map((l) => lettersOf(l).font)).toEqual(["Inter", "assets/Mine.ttf"]);
      // It is not among the names to choose from when another is misspelt.
      const d = compile(input(scene('text "x":', '  font "Nope"'), { fonts })).diagnostics[0]!;
      expect(d.message).toBe(`unknown font "Nope": the fonts are ${BUNDLED_FONTS.join(", ")}, or the path of a file, as "assets/NAME.ttf"`);
    });
    test("with the nearest font, quoted, as a fix", () => {
      const d = diag(scene('text "x":', '  font "Intre"'), "E208");
      expect(d).toMatchObject({ line: 4, col: 10, endCol: 17, suggestion: "Inter", fix: { line: 4, col: 10, endLine: 4, endCol: 17, text: '"Inter"' } });
      expect(diag(scene('text "x":', '  font "anton"'), "E208").suggestion).toBe("Anton");
      expect(diag(scene('text "x":', '  font "Nope Sans"'), "E208").suggestion).toBeUndefined();
    });
    test("only the fonts the caller offers are known", () => {
      const r = compile(input(scene('text "x":', '  font "Anton"'), { fonts: boxFonts(["Inter"]) }));
      expect(r.diagnostics.map((d) => d.code)).toEqual(["E208"]);
    });
  });

  describe("E209 value out of range", () => {
    test("the project line", () => {
      expect(codes('project "t" 0x1920 @30\nscene s for 1s\n')).toEqual(["E209"]);
      expect(codes('project "t" 1080x1920 @0\nscene s for 1s\n')).toEqual(["E209"]);
      expect(codes('project "t" 1080x1920 @1000\nscene s for 1s\n')).toEqual(["E209"]);
      expect(codes('project "t" 99999x1920 @30\nscene s for 1s\n')).toEqual(["E209"]);
    });
    test("a frame no video can have: H.264 has even sides only, and FFmpeg takes no more than so many pixels", () => {
      for (const [size, near] of [["321x180", "320x180"], ["320x181", "320x180"], ["1081x1921", "1080x1920"], ["1x1", "2x2"]] as const) {
        const d = diag(`project "t" ${size} @30\nscene s for 1s\n`, "E209");
        expect(d, size).toMatchObject({ line: 1, col: 13, endCol: 13 + size.length, suggestion: near, fix: { line: 1, col: 13, endLine: 1, endCol: 13 + size.length, text: near } });
        expect(d.message, size).toBe("each side of the frame has to be an even number of pixels: an H.264 video has no other sizes");
      }
      expect(codes('project "t" 16384x16384 @30\nscene s for 1s\n')).toEqual(["E209"]);
      for (const size of ["2x2", "16384x2", "2x16384", "16384x8192", "7680x4320"]) expect(codes(`project "t" ${size} @30\nscene s for 1s\n`), size).toEqual([]);
    });
    test("top-level numbers", () => {
      expect(codes(`${P30}\ntempo 0\nscene s for 1s\n`)).toEqual(["E209"]);
      expect(codes(`${P30}\ntempo -90\nscene s for 1s\n`)).toEqual(["E209"]);
      expect(codes(`${P30}\nlens 0\nscene s for 1s\n`)).toEqual(["E209"]);
    });
    test("headers", () => {
      expect(codes(scene("rect -10 10"))).toEqual(["E209"]);
      expect(codes(scene("rect 10 10 radius -1"))).toEqual(["E209"]);
      expect(codes(scene("poly 2 10"))).toEqual(["E209"]);
      expect(codes(scene("poly 5.5 10"))).toEqual(["E209"]);
      expect(codes(scene("star 2 10 5"))).toEqual(["E209"]);
      expect(codes(scene("star 5 -10 5"))).toEqual(["E209"]);
    });
    test("properties", () => {
      expect(diag(scene("group:", "  scale 1000001"), "E209").message).toBe('"scale" is between -100000000% and 100000000%');
      expect(codes(scene("rect 1 1:", "  scale -1000000"))).toEqual([]);
      for (const prop of ["scale -1000001", "scale 1 2000000", "opacity 200%", "opacity -0.5", "trim 0% 150%", "size -1 10", "radius -4", "stroke red -1", "dash -1 2", "shadow red -4 0 0", "blend overlay", "motionblur maybe", "blur 201", "blur -1", "glow -1", "glow 4 -10%",
        "opacity 0% -> 150% over 5f"]) {
        expect(codes(scene("rect 1 1:", `  ${prop}`)), prop).toEqual(["E209"]);
      }
      for (const prop of ["weight 0", "weight 1200", "weight 450.5", "size 0", "size -10%", "align middle"]) expect(codes(scene('text "x":', `  ${prop}`)), prop).toEqual(["E209"]);
      for (const prop of ["zoom -10%", "temperature 2", "temperature -1.5", "vignette 150%", "grain -1%", "contrast -10%", "saturation -1", "blur 201", "blur -1"]) expect(codes(scene(prop)), prop).toEqual(["E209"]);
    });
    test("path data that cannot be read, at the place where it stops", () => {
      const d = diag(scene('path "M 0 0 L 10 abc"'), "E209");
      // The string starts in column 8, its text in column 9.
      expect(d).toMatchObject({ line: 3, col: 20, endLine: 3, endCol: 21 });
      expect(d.message).toBe('this path data cannot be read from here on: "L" takes 2 numbers at a time, and one is missing here');
      // Cut short: the place is the closing quote.
      expect(diag(scene('path "M 0 0 L 10"'), "E209")).toMatchObject({ col: 19, endCol: 20 });
      // Through a let, at the let.
      expect(diag(`${P30}\nlet d = "M 0 0 X"\nscene s for 1s:\n  path d\n`, "E209")).toMatchObject({ line: 2, col: 16, endCol: 17 });
      // With an escape in the string a place in the text is not a column, and the whole string is meant.
      expect(diag(scene('path "M 0 0\\nX 1"'), "E209")).toMatchObject({ line: 3, col: 8, endCol: 20 });
      for (const empty of ['path ""', 'path "  "']) expect(diag(scene(empty), "E209"), empty).toMatchObject({ line: 3, col: 8, endCol: 3 + empty.length });
      expect(codes(scene('path "L 10 10"'))).toEqual(["E209"]);
      expect(codes(scene('path "M 0 0\\nL 10 10"'))).toEqual([]);
    });
    test("a word that is not one of the choices gets the nearest as a fix", () => {
      expect(diag(scene("rect 1 1:", "  blend screan"), "E209")).toMatchObject({ suggestion: "screen", fix: { line: 4, col: 11, endLine: 4, endCol: 17, text: "screen" } });
      expect(diag(scene('text "x":', "  align centre"), "E209").suggestion).toBe("center");
    });
    test("a position that does not exist", () => {
      expect(codes(`${P30}\ntempo 120\nscene s for 4bar:\n  rect 1 1 at @1:5\n`)).toEqual(["E209"]);
      expect(codes(`${P30}\ntempo 120\nscene s for 4bar:\n  rect 1 1 at @0:1\n`)).toEqual(["E209"]);
      expect(codes(`${P30}\ntempo 120\nscene s for 4bar:\n  rect 1 1 at @1:1.5\n`)).toEqual(["E209"]);
      expect(codes(`${P30}\nscene s for 4s:\n  rect 1 1 at @1:5\n`)).toEqual(["E209"]); // said before the missing tempo is
    });
  });

  describe("E210 beats used without tempo", () => {
    test("is said once, however many beats there are", () => {
      const d = diag(`${P30}\nscene one for 1bar:\n  rect 1 1 at 1b for 2b\nscene two for 4b\n`, "E210");
      expect(d).toMatchObject({ line: 2, col: 15, endCol: 19 });
      expect(codes(`${P30}\nscene one for 1bar:\n  rect 1 1 at 1b for 2b\nscene two for 4b\n`)).toEqual(["E210"]);
    });
    test("a position needs a tempo too", () => {
      expect(codes(`${P30}\nmark drop at @2:1\nscene s for 4s\n`)).toEqual(["E210"]);
    });
  });

  describe("E211 project needs a size and a frame rate", () => {
    test("each missing part, and the missing line", () => {
      expect(diag('project "t"\nscene s for 1s\n', "E211")).toMatchObject({ line: 1, col: 1 });
      expect(codes('project "t" 1080x1920\nscene s for 1s\n')).toEqual(["E211"]);
      expect(codes('project "t" @30\nscene s for 1s\n')).toEqual(["E211"]);
      expect(codes("scene s for 1s\n")).toEqual(["E211"]);
      expect(compile(input("")).diagnostics.map((d) => [d.code, d.line, d.col])).toEqual([["E211", 1, 1], ["W404", 1, 1]]);
    });
    test("the rest of the file is still checked", () => {
      expect(codes('project "t"\nscene s for 1s:\n  rect 1 1:\n    scael 2\n')).toEqual(["E211", "E202"]);
    });
  });

  describe("E212 property does not apply", () => {
    test("to this kind of element", () => {
      expect(diag(scene("ellipse 1 1:", "  radius 4"), "E212")).toMatchObject({ line: 4, col: 5, endCol: 11 });
      const wrong: [string, string[]][] = [
        ["group", ["anchor 0% 0%", "radius 2", "clip off", "fill red", "stroke red 1", "size 1 1", "font \"Inter\""]],
        ["rect 1 1", ["clip off", "flat on", "font \"Inter\"", "weight 400", "color red", "align left", "tracking 1", "leading 1", "wrap 1", "fit 1", "figures tabular", "decorative on"]],
        ["ellipse 1 1", ["radius 2"]],
        ["poly 5 10", ["size 1 1", "radius 2", "count 5"]],
        ["star 5 10 4", ["size 1 1"]],
        ["line 0 0 1 1", ["size 1 1", "radius 1"]],
        ['path "M0 0 L1 1"', ["size 1 1"]],
        ['text "x"', ["fill red", "clip on", "radius 2"]],
      ];
      for (const [header, props] of wrong) for (const prop of props) expect(codes(scene(`${header}:`, `  ${prop}`)), `${header}: ${prop}`).toEqual(["E212"]);
      expect(codes(`${P30}\nimage pic = "a.png"\nscene s for 1s:\n  image pic:\n    fill red\n    stroke red 1\n    radius 2\n    trim 0% 1%\n    color red\n`)).toEqual(["E212", "E212", "E212", "E212", "E212"]);
    });
    test("camera and finish properties do not belong in an element", () => {
      for (const prop of ["look 0 0", "zoom 1", "orbit 0 0", "roll 0", "exposure 0", "contrast 1", "saturation 1", "temperature 0", "vignette 0", "grain 0"]) {
        expect(codes(scene("rect 1 1:", `  ${prop}`)), prop).toEqual(["E212"]);
      }
      // Two of the finish are done to an element as well.
      for (const prop of ["rgbsplit 0", "blur 0"]) expect(codes(scene("rect 1 1:", `  ${prop}`)), prop).toEqual([]);
    });
    test("element properties do not belong in a scene or at the top level", () => {
      for (const prop of ["pos 0 0", "scale 1", "rotate 0", "tilt 0 0", "opacity 1", "anchor 0 0", "blend add", "motionblur off", "fill red", "stroke red 1", "dash 1 1", "trim 0 1",
        "size 1 1", "radius 1", "shadow red 1 0 0", 'font "Inter"', "weight 400", "color red", "align left", "tracking 1", "leading 1", "wrap 1", "fit 1", "figures normal", "decorative on"]) {
        expect(codes(scene(prop)), `scene: ${prop}`).toEqual(["E212"]);
        expect(codes(`${P30}\n${prop}\nscene s for 1s\n`), `top: ${prop}`).toEqual(["E212"]);
      }
      // An effect has a scene to act on, and no more than that.
      expect(codes(scene("glow 1"))).toEqual([]);
      expect(codes(`${P30}\nglow 1\nscene s for 1s\n`)).toEqual(["E212"]);
    });
    test("a property that cannot change over time", () => {
      for (const prop of ["anchor 0% 0% -> 100% 100%", "blend add -> screen", "motionblur on at 10f", "dash 1 1 -> 2 2"]) {
        expect(codes(scene("rect 1 1:", `  ${prop}`)), prop).toEqual(["E212"]);
      }
      for (const prop of ['font "Inter" -> "Anton"', "size 10% -> 20%", "weight 400 -> 700", "align left -> right", "tracking 0 -> 4 over 5f", "leading 1 -> 2", "wrap 1 -> 2", "fit 1 at 5f", "figures normal -> tabular", "decorative off -> on"]) {
        expect(codes(scene('text "x":', `  ${prop}`)), prop).toEqual(["E212"]);
      }
    });
    test("a fill, a stroke, a shadow and the colour of a text can change, and \"none\" cannot", () => {
      for (const prop of ["stroke red 1 -> blue 2", "shadow red 1 0 0 -> red 9 0 0", "fill linear(red, blue) at 10f"]) expect(codes(scene("rect 1 1:", `  ${prop}`)), prop).toEqual([]);
      expect(codes(scene('text "x":', "  color red -> blue"))).toEqual([]);
      expect(codes(scene("rect 1 1:", "  fill none -> red"))).toEqual(["E212"]);
      expect(codes(scene("rect 1 1:", "  fill red -> linear(red, blue)"))).toEqual(["E215"]);
    });
  });

  describe("E301 scene needs a duration", () => {
    test("is reported on the scene line, and its contents are not blamed", () => {
      const src = `${P30}\nscene s:\n  rect 1 1 at 1s for 1s:\n    opacity 0% -> 100%\n  zoom 1 -> 2\n`;
      expect(diag(src, "E301")).toMatchObject({ line: 2, col: 1 });
      expect(codes(src)).toEqual(["E301"]);
    });
  });

  describe("E302 element extends past its scene", () => {
    test("by its length or by its start", () => {
      expect(diag(scene("rect 1 1 at 0.5s for 1s"), "E302")).toMatchObject({ line: 3, col: 3 });
      expect(codes(scene("rect 1 1 for 2s"))).toEqual(["E302"]);
      expect(codes(scene("rect 1 1 at 2s"))).toEqual(["E302"]);
      expect(codes(scene("rect 1 1 for 31f"))).toEqual(["E302"]);
      expect(codes(scene("rect 1 1 for 30f"))).toEqual([]);
    });
    test("a child past its group, and a top-level element past the piece", () => {
      expect(codes(scene("group for 10f:", "  rect 1 1 for 20f"))).toEqual(["E302"]);
      expect(codes(`${P30}\nrect 1 1 for 2s\nscene s for 1s\n`)).toEqual(["E302"]);
    });
    test("a scene-level animation that runs past its scene", () => {
      expect(codes(`${P30}\nscene one for 1s:\n  zoom 1 -> 2 over 2s\nscene two for 2s\n`)).toEqual(["E302"]);
      expect(codes(`${P30}\nscene one for 1s:\n  zoom 1 -> 2 over 1s\nscene two for 2s\n`)).toEqual([]);
    });
  });

  test("E302 says so when an `at` moved the whole chain past the end, and not where there is nothing to say", () => {
    const moved = 'its "at" moves every step, not the last one alone';
    expect(diag(scene("zoom 100% -> 110% over 20f -> 120% over 5f at 10f"), "E302").message).toContain(moved);
    expect(diag(scene("zoom 100% -> 110% over 20f -> 120% over 20f"), "E302").message).not.toContain(moved);
    expect(diag(scene("zoom 100% -> 110% over 25f at 10f"), "E302").message).not.toContain(moved);
  });

  describe("E302 a statement that starts when its block is over", () => {
    test("on an element: the message says how long that is, and what a bare time counts from", () => {
      // Meant for one second into the scene, and written as one second into an element that lasts half of one.
      const d = diag(scene("text \"hi\" at 0.5s:", "  opacity 100% -> 0% over 5f at 1s"), "E302");
      expect(d).toMatchObject({ line: 4, col: 35, severity: "error" });
      expect(d.message).toBe('"opacity" starts 30 frames into its element, which is 15 frames long: a bare time counts from the start of the element, not of the scene');
      expect(codes(scene("rect 1 1 for 10f:", "  opacity 0% at 10f"))).toEqual(["E302"]);
      expect(codes(scene("rect 1 1 for 10f:", "  opacity 0% at 9f"))).toEqual([]);
      expect(codes(scene("rect 1 1 for 10f:", "  fill red -> blue over 5f at 1s"))).toEqual(["E302"]);
      expect(codes(scene("group for 10f:", "  rect 1 1:", "    pos 1 1 at 12f"))).toEqual(["E302"]);
      expect(codes(scene("rect 1 1:", "  scale 0 -> 1 at end"))).toEqual(["E302"]);
      expect(codes(`${P30}\nmark late at 2s\nrect 1 1 for 1s:\n  rotate 0 -> 90 over 5f at late\nscene s for 3s\n`)).toEqual(["E302"]);
    });
    test("on the camera and the finish, in a scene and at the top level", () => {
      const d = diag(scene("zoom 100% -> 120% over 5f at 2s"), "E302");
      expect(d).toMatchObject({ line: 3, col: 32 });
      expect(d.message).toBe('"zoom" starts when the scene "s" is over (on frame 60, and it ends on frame 30)');
      expect(codes(scene("saturation 0% at 1s"))).toEqual(["E302"]);
      expect(codes(scene("saturation 0% at 29f"))).toEqual([]);
      expect(diag(`${P30}\nzoom 120% at 2s\nscene s for 1s\n`, "E302").message).toMatch(/^"zoom" starts when the piece is over /);
      expect(codes(`${P30}\ngrain 0% -> 5% over 2s at 1s\nscene s for 1s\n`)).toEqual(["E302"]);
      // An animation of the whole piece may still run past its end: what is there of it is seen.
      expect(codes(`${P30}\ngrain 0% -> 5% over 2s\nscene s for 1s\n`)).toEqual([]);
    });
    test("on a flash", () => {
      const d = diag(scene("flash white 4f at 1s"), "E302");
      expect(d).toMatchObject({ line: 3, col: 21 });
      expect(d.message).toBe('a flash starts when the scene "s" is over (on frame 30, and it ends on frame 30)');
      expect(codes(`${P30}\nflash white 4f at 40f\nscene s for 1s\n`)).toEqual(["E302"]);
      expect(codes(scene("flash white 4f at 29f"))).toEqual([]);
    });
    test("on the music: where its file is over", () => {
      // The file is eight seconds long.
      const d = diag(`${P30}\nmusic "bed.wav" from 9s\nscene s for 1s\n`, "E302");
      expect(d).toMatchObject({ line: 2, col: 22 });
      expect(d.message).toBe('the music starts 9s into "bed.wav", which is 8s long: there is nothing left of it to hear');
      expect(codes(`${P30}\nmusic "bed.wav" from 8s\nscene s for 1s\n`)).toEqual(["E302"]);
      expect(codes(`${P30}\nmusic "bed.wav" from 7.9s\nscene s for 1s\n`)).toEqual([]);
      // A file that says nothing of its length is taken at its word.
      const unknown = compile({ ...input(`${P30}\nmusic "bed.wav" from 9s\nscene s for 1s\n`), sources: { "bed.wav": { ...SOURCES["bed.wav"]!, duration: 0 } } });
      expect(unknown.diagnostics).toEqual([]);
    });
    test("one mistake is one diagnostic: nothing is said of a block whose own times are wrong", () => {
      expect(codes(scene("rect 1 1 for 2s:", "  opacity 0% at 3s"))).toEqual(["E302"]);
      expect(codes(`${P30}\nscene s:\n  zoom 120% at 9s\n`)).toEqual(["E301"]);
    });
  });

  describe("E303 zero or negative duration", () => {
    test("scenes, elements, steps and flashes", () => {
      expect(codes(`${P30}\nscene s for 0s\n`)).toEqual(["E303"]);
      expect(codes(`${P30}\nscene s for -1s\n`)).toEqual(["E303"]);
      expect(codes(`${P30}\nscene s for 1ms\n`)).toEqual(["E303"]); // less than a frame
      expect(codes(scene("rect 1 1 for 0f"))).toEqual(["E303"]);
      expect(codes(scene("rect 1 1 for -5f"))).toEqual(["E303"]);
      expect(codes(scene("rect 1 1 at 1s"))).toEqual(["E303"]); // starts where the scene ends
      expect(codes(scene("rect 1 1:", "  scale 0 -> 1 over 0f"))).toEqual(["E303"]);
      expect(codes(scene("rect 1 1:", "  scale 0 -> 1 over -2f"))).toEqual(["E303"]);
      expect(codes(scene("flash white 0f"))).toEqual(["E303"]);
    });
    test("a step with no time left, and a step that leaves none for the next", () => {
      expect(codes(scene("rect 1 1:", "  scale 0 -> 1 over 1s -> 2"))).toEqual(["E303"]);
      const d = diag(scene("rect 1 1:", "  scale 0 -> 1 -> 2 over 5f"), "E303");
      expect(d).toMatchObject({ line: 4, col: 13 });
      expect(d.message).toMatch(/over/);
    });
  });

  describe("E304 time before the start", () => {
    test("of the scene, the element, the piece", () => {
      expect(diag(scene("rect 1 1 at -1s"), "E304")).toMatchObject({ line: 3, col: 15 });
      expect(codes(`${P30}\nmark early at 0.5s\nscene one for 1s\nscene two for 1s:\n  rect 1 1 at early\n`)).toEqual(["E304"]);
      expect(codes(scene("rect 1 1 at 10f:", "  opacity 0% -> 100% over 5f at scene.start"))).toEqual(["E304"]);
      expect(codes(scene("zoom 1 -> 2 over 5f at -5f"))).toEqual(["E304"]);
      expect(codes(scene("flash white 2f at -1f"))).toEqual(["E304"]);
      expect(codes(`${P30}\nmark early at -1s\nscene s for 1s\n`)).toEqual(["E304"]);
      expect(codes(`${P30}\nmusic "bed.wav" from -1s\nscene s for 1s\n`)).toEqual(["E304"]);
      expect(codes(`${P30}\nrect 1 1 at -1f\nscene s for 1s\n`)).toEqual(["E304"]);
    });
  });

  describe("E305 overlapping animations of one property", () => {
    test("two animations at once", () => {
      const d = diag(scene("rect 1 1:", "  scale 0 -> 1 over 10f", "  scale 1 -> 2 over 10f at 5f"), "E305");
      expect(d).toMatchObject({ line: 5, col: 5 });
      expect(d.message).toMatch(/line 4/);
      expect(codes(scene("rect 1 1:", "  scale 1 -> 2 over 10f at 5f", "  scale 0 -> 1 over 10f"))).toEqual(["E305"]);
      expect(codes(scene("rect 1 1:", "  scale 0 -> 1 over 10f", "  scale 1 -> 2 over 10f at 10f"))).toEqual([]);
    });
    test("a property set twice for the same time", () => {
      expect(codes(scene("rect 1 1:", "  scale 1", "  scale 2"))).toEqual(["E305"]);
      expect(codes(scene("rect 1 1:", "  opacity 0%", "  opacity 0% -> 100% over 5f"))).toEqual(["E305"]);
      expect(codes(scene("rect 1 1:", "  fill red", "  fill blue"))).toEqual(["E305"]);
      expect(codes(scene("rect 1 1:", "  blend add", "  blend screen"))).toEqual(["E305"]);
      expect(codes(scene('text "x":', '  font "Inter"', '  font "Anton"'))).toEqual(["E305"]);
      expect(codes(scene("saturation 50%", "saturation 80%"))).toEqual(["E305"]);
    });
    test("a different property, or a different element, is no overlap", () => {
      expect(codes(scene("rect 1 1:", "  scale 0 -> 1", "  rotate 0 -> 90", "rect 1 1:", "  scale 0 -> 1"))).toEqual([]);
    });
    test("a scene and the piece are two places: what a scene sets is its own", () => {
      expect(codes(`${P30}\nzoom 100% -> 120%\nscene s for 1s:\n  zoom 150%\n`)).toEqual([]);
      expect(codes(`${P30}\nzoom 120%\nscene s for 1s:\n  zoom 150%\n`)).toEqual([]);
      expect(codes(`${P30}\nzoom 100% -> 120%\nzoom 150% at 0.5s\nscene s for 1s\n`)).toEqual(["E305"]);
    });
    test("flashes that overlap", () => {
      expect(codes(scene("flash white 10f", "flash red 4f at 5f"))).toEqual(["E305"]);
      expect(codes(scene("flash white 10f", "flash red 4f at 10f"))).toEqual([]);
    });
  });

  describe("W401 unused", () => {
    test("a let, an image and a palette colour, each at its name", () => {
      const r = compile(input(`${P30}\nlet lift = -90px\nimage badge = "a.png"\npalette ink #000, paper #fff\nscene s for 1s:\n  rect 1 1:\n    fill paper\n`));
      expect(r.diagnostics.map((d) => [d.code, d.line, d.col, d.endCol])).toEqual([["W401", 2, 5, 9], ["W401", 3, 7, 12], ["W401", 4, 9, 12]]);
      expect(r.timeline!.sources).toEqual({}); // an image nothing draws is not loaded
    });
    test("use through another let or palette colour counts", () => {
      expect(codes(`${P30}\nlet a = 10\nlet b = a\npalette ink #000, page ink\nscene s for 1s:\n  rect b b:\n    fill page\n`)).toEqual([]);
    });
  });

  describe("W404 no scenes", () => {
    test("is a warning on the project line, and the timeline is empty", () => {
      const r = compile(input(`${P30}\nbg black\nrect 10 10:\n  scale 0 -> 1\nzoom 1 -> 2\n`));
      expect(r.diagnostics.map((d) => [d.code, d.line, d.col])).toEqual([["W404", 1, 1]]);
      expect(r.timeline).toMatchObject({ duration: 0, scenes: [] });
      expect(r.timeline!.layers.map((l) => [l.id, l.start, l.end])).toEqual([["top/bg1", 0, 0], ["top/1", 0, 0]]);
    });
  });

  describe("W405 file not found", () => {
    test("music that is missing is silent", () => {
      const lookedUp: Record<string, SourceMeta | null>[] = [{}, { "gone.wav": null }];
      for (const sources of lookedUp) {
        const r = compile(input(`${P30}\nmusic "gone.wav" from 1s\nscene s for 1s\n`, { sources }));
        expect(r.diagnostics.map((d) => [d.code, d.line, d.col, d.endCol])).toEqual([["W405", 2, 7, 17]]);
        expect(r.timeline).toMatchObject({ audio: [], sources: {} });
      }
    });
    test("a file that is there and cannot be used is not called missing", () => {
      const why = { problem: "SVG is not supported yet: export it as a PNG" };
      const r = compile(input(`${P30}\nmusic "a.svg"\nimage pic = "b.svg"\nscene s for 1s:\n  image pic\n`, { sources: { "a.svg": why, "b.svg": why } }));
      expect(r.diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
        ["W405", "warning", '"a.svg" cannot be used: SVG is not supported yet: export it as a PNG; the piece has no music'],
        ["W405", "warning", '"b.svg" cannot be used: SVG is not supported yet: export it as a PNG; the image "pic" is drawn as a placeholder'],
      ]);
      expect(r.timeline!.audio).toEqual([]);
      expect(r.timeline!.layers[0]!.source).toBe("missing:pic");
    });
    test("a file of the wrong kind is treated as missing", () => {
      const r = compile(input(`${P30}\nmusic "a.png"\nimage pic = "bed.wav"\nscene s for 1s:\n  image pic\n`));
      expect(r.diagnostics.map((d) => d.code)).toEqual(["W405", "W405"]);
      expect(r.timeline!.audio).toEqual([]);
      expect(r.timeline!.layers[0]!.source).toBe("missing:pic");
    });
  });
});

// ---------------------------------------------------------------------------
// Review focus
// ---------------------------------------------------------------------------

describe("awkward asset files", () => {
  test("a path with spaces and non-ASCII characters", () => {
    const path = "assets/odd name ünï.png";
    const meta: SourceMeta = { id: "cccccccccccccccc", path: "C:/proj/assets/odd name ünï.png", kind: "image", duration: 0, width: 64, height: 48 };
    const r = compile(input(`${P30}\nimage odd = "${path}"\nscene s for 1s:\n  image odd\n`, { sources: { [path]: meta } }));
    expect(r.diagnostics).toEqual([]);
    expect(r.timeline!.sources).toEqual({ cccccccccccccccc: { id: "cccccccccccccccc", kind: "image", path: "C:/proj/assets/odd name ünï.png", duration: 0, width: 64, height: 48 } });
    expect(r.timeline!.layers[0]!.source).toBe("cccccccccccccccc");
  });

  test("a very large image keeps its real size; the engine decides the texture", () => {
    const meta: SourceMeta = { id: "dddddddddddddddd", path: "huge.png", kind: "image", duration: 0, width: 8000, height: 6000 };
    const r = compile(input(`${P30}\nimage huge = "huge.png"\nscene s for 1s:\n  image huge:\n    scale 10%\n`, { sources: { "huge.png": meta } }));
    expect(r.diagnostics).toEqual([]);
    expect(r.timeline!.sources.dddddddddddddddd).toMatchObject({ width: 8000, height: 6000 });
    expect(frameRecipe(r.timeline!, 0).picture.layers[0]).toMatchObject({ width: 8000, height: 6000 });
  });

  test("a missing image: one placeholder source per name, 400 x 400 unless a size is given", () => {
    const r = compile(input(`${P30}\nimage m = "missing.png"\nscene s for 1s:\n  image m\n  image m:\n    size 200 100\n`));
    expect(r.diagnostics.map((d) => [d.code, d.severity, d.line, d.col, d.endCol])).toEqual([["W405", "warning", 2, 11, 24]]);
    expect(r.timeline!.sources).toEqual({ "missing:m": { id: "missing:m", kind: "image", path: "missing.png", duration: 0, width: 400, height: 400 } });
    const [whole, sized] = frameRecipe(r.timeline!, 0).picture.layers;
    expect(whole).toMatchObject({ source: "missing:m", width: 400, height: 400 });
    expect(sized).toMatchObject({ source: "missing:m", width: 200, height: 100 });
  });

  test("a path the caller never looked up counts as missing", () => {
    const r = compile(input(`${P30}\nimage m = "never-probed.png"\nscene s for 1s:\n  image m\n`));
    expect(r.diagnostics.map((d) => d.code)).toEqual(["W405"]);
    expect(r.timeline!.layers[0]!.source).toBe("missing:m");
  });

  test("a path that names a property of every object is still just a path", () => {
    const r = compile(input(`${P30}\nimage m = "constructor"\nscene s for 1s:\n  image m\n`));
    expect(r.diagnostics.map((d) => d.code)).toEqual(["W405"]);
  });
});

describe("empty and out of range", () => {
  test("a project with no scenes can still be asked for any frame", () => {
    const tl = ok(`${P30}\nbg black\nrect 10 10\n`);
    expect(tl.duration).toBe(0);
    for (const frame of [0, 1, 99, -5]) expect(frameRecipe(tl, frame).picture.layers, String(frame)).toEqual([]);
  });

  test("a seek past the end draws nothing and does not throw", () => {
    const tl = clean(`${P30}\nscene s for 1s:\n  rect 10 10\n`);
    expect(frameRecipe(tl, 29).picture.layers).toHaveLength(1);
    expect(frameRecipe(tl, 30).picture.layers).toEqual([]);
    expect(frameRecipe(tl, 1e6).picture.layers).toEqual([]);
  });

  test("compile never throws, whatever the text", () => {
    for (const text of ["", "\n\n", "\ufeff", "wibble", "project", 'project "t" 1080x1920 @30\nscene', "scene s for 1s:\n\trect", "  rect 1 1", "#", '"', "rect 1 1:\n  scale ->", "let a = a\nrect a a",
      "scene s for 1e400s", `${P30}\nscene s for 99999999999999999999s:\n  rect 1 1 at 1s\n`]) {
      const r = compile(input(text));
      expect(r.timeline === null || r.diagnostics.every((d) => d.severity !== "error"), JSON.stringify(text)).toBe(true);
      expect(r.diagnostics.length, JSON.stringify(text)).toBeGreaterThan(0);
    }
  });
});

describe("names and nesting at the edges", () => {
  test("a name that every object already has a property for is still just a name", () => {
    const tl = clean(`${P30}\npalette __proto__ #ff0000, constructor #00ff00\nmark toString at 1s\nscene valueOf for 2s:\n  rect 1 1:  #hasOwnProperty\n    fill __proto__\n    stroke constructor 2\n    opacity 0% -> 100% over 5f at toString\n`);
    expect(Object.keys(tl.palette)).toEqual(["__proto__", "constructor"]);
    expect(Object.getOwnPropertyDescriptor(tl.palette, "__proto__")!.value).toEqual([1, 0, 0, 1]);
    expect(Object.keys(tl.marks)).toEqual(["toString"]);
    expect(tl.layers[0]).toMatchObject({ id: "hasOwnProperty", scene: "valueOf", fill: { kind: "solid", color: [1, 0, 0, 1] } });
    expect(Object.keys(tl.statements)).toEqual(["hasOwnProperty"]);
    expect(JSON.parse(JSON.stringify(tl))).toEqual(tl);
  });

  test("an easing has to be one of the named ones, not something every object has", () => {
    expect(codes(scene("rect 1 1:", "  scale 0 -> 1 ease constructor"))).toEqual(["E203"]);
  });

  test("groups nest as deep as the frame recipe can follow, and no deeper", () => {
    const nest = (depth: number): string => {
      let src = `${P30}\nscene s for 1s:\n`;
      for (let i = 0; i < depth; i++) src += `${" ".repeat(i + 1)}group:\n`;
      return `${src}${" ".repeat(depth + 1)}rect 10 10\n`;
    };
    const tl = clean(nest(32));
    expect(tl.layers).toHaveLength(33);
    expect(tl.layers[32]!.parent).toBe("s/32");
    expect(frameRecipe(tl, 0).picture.layers.map((l) => l.id)).toEqual(["s/33"]);
    expect(codes(nest(33))).toEqual(["E209"]);
    expect(codes(nest(400))).toEqual(["E209"]);
  });
});

describe("a timeline holds only finite numbers", () => {
  const huge = "1000000000"; // the largest number there is

  test("a number too large for its place is out of range", () => {
    expect(codes(`${P30}\nscene s for ${huge}s\n`)).toEqual(["E209"]);
    expect(codes(scene(`rect 1 1 at ${huge}s`))).toEqual(["E209"]);
    expect(codes(`${P30}\ntempo 120\nscene s for 1s:\n  rect 1 1 at @${huge}:1\n`)).toEqual(["E209"]);
  });

  test("the piece has at most 500,000 frames, and the scene that makes it longer is where it is said", () => {
    expect(codes(`${P30}\nscene a for 300000f\nscene b for 200000f\n`)).toEqual([]);
    const over = diag(`${P30}\nscene a for 300000f\nscene b for 200001f\nscene c for 1s\n`, "E209");
    expect(over).toMatchObject({ line: 3, col: 13, message: "the piece is too long: it can have 500,000 frames, which is 277 minutes at 30 fps, and this scene ends at frame 500,001" });
    expect(codes(`${P60}\nscene a for 16000000s\n`)).toEqual(["E209"]);
  });

  test("a number that is merely large is kept as it is", () => {
    const tl = clean(`${P30}\nscene s for 1s origin ${huge} 0 0:\n  rect 1 1:\n    pos ${huge} ${huge}%\n    scale 1000000\n  look ${huge} 0\n`);
    expect(keys(tl.layers[0]!, "posX")).toEqual([{ f: 0, v: 1e9 }]);
    expect(keys(tl.layers[0]!, "posY")).toEqual([{ f: 0, v: 1.92e10 }]);
    expect(keys(tl.layers[0]!, "scaleX")).toEqual([{ f: 0, v: 1e6 }]);
    expect(tl.scenes[0]!.camera.lookX!.keys[0]!.v).toBe(2e9);
    expect(() => frameRecipe(tl, 0)).not.toThrow();
  });
});

describe("degenerate geometry is left for the engine to refuse", () => {
  test("a scale, a size and a zoom of zero all compile", () => {
    const tl = clean(scene("rect 0 0:", "  scale 0%", "  size 0 0", "zoom 0%"));
    expect(keys(tl.layers[0]!, "scaleX")).toEqual([{ f: 0, v: 0 }]);
    expect(tl.scenes[0]!.camera.zoom!.keys).toEqual([{ f: 0, v: 0 }]);
    expect(() => frameRecipe(tl, 0)).not.toThrow();
  });

  test("a zoom of a billion compiles", () => {
    const tl = clean(scene("rect 10 10", "zoom 1000000000"));
    expect(tl.scenes[0]!.camera.zoom!.keys[0]!.v).toBe(1e9);
    expect(() => frameRecipe(tl, 0)).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// The whole
// ---------------------------------------------------------------------------

/** The code block in the plan's "Language subset", verbatim. */
const EXAMPLE = `project "halo" 1080x1920 @60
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
`;
const EXAMPLE_SOURCES: Record<string, SourceMeta | null> = {
  "assets/bed.wav": { id: "1111111111111111", path: "assets/bed.wav", kind: "audio", duration: 12, width: 0, height: 0 },
  "assets/badge.png": { id: "2222222222222222", path: "assets/badge.png", kind: "image", duration: 0, width: 512, height: 512 },
};

describe("the example of the language reference", () => {
  const result = compile(input(EXAMPLE, { file: "halo.vs", sources: EXAMPLE_SOURCES }));
  const tl = result.timeline!;

  test("compiles with no errors; the two colours it never uses are the only warnings", () => {
    expect(result.diagnostics.map(formatDiagnostic)).toEqual([
      'W401 halo.vs:2:22 "paper" is never used',
      'W401 halo.vs:2:37 "signal" is never used',
    ]);
    expect(tl).not.toBeNull();
  });

  test("project, tempo, palette, marks, sources and audio", () => {
    expect(tl).toMatchObject({ version: 3, name: "halo", width: 1080, height: 1920, fps: 60, duration: 300, tempo: { bpm: 120, offset: 0 }, marks: { hit: 150 } });
    expect(Object.keys(tl.palette)).toEqual(["ink", "paper", "signal"]);
    expect(tl.sources).toEqual({
      "2222222222222222": { id: "2222222222222222", kind: "image", path: "assets/badge.png", duration: 0, width: 512, height: 512 },
      "1111111111111111": { id: "1111111111111111", kind: "audio", path: "assets/bed.wav", duration: 12, width: 0, height: 0 },
    });
    expect(tl.audio).toEqual([{ source: "1111111111111111", start: 0, sourceIn: 0, gainDb: -6 }]);
  });

  test("scenes", () => {
    expect(tl.scenes).toEqual([
      sceneOf("logo", 0, 120, {
        intent: "a ring of dots resolves into the mark", notes: ["dots orbit in, snap to centre, mark pops"],
        camera: { zoom: { keys: [{ f: 0, v: 1 }, { f: 120, v: 1.06, ease: EASINGS.soft }] } },
      }),
      sceneOf("card", 120, 300, { intent: "the card tilts in and settles" }),
    ]);
  });

  test("layers, in source order, with their parents and bounds", () => {
    expect(tl.layers.map((l) => [l.id, l.kind, l.parent, l.scene, l.start, l.end])).toEqual([
      ["top/bg1", "backdrop", null, null, 0, 300],
      ["dot", "shape", null, "logo", 0, 120],
      ["card", "group", null, "card", 120, 300],
      ["card/2", "shape", "card", "card", 120, 300],
      ["card/3", "image", "card", "card", 120, 300],
      ["card/4", "text", "card", "card", 132, 300],
    ]);
  });

  test("the contents of each layer", () => {
    const ink = [13 / 255, 13 / 255, 14 / 255, 1];
    const [bg, dot, card, face, badge, title] = tl.layers as [Layer, Layer, Layer, Layer, Layer, Layer];
    expect(bg.fill).toEqual({ kind: "linear", stops: [{ at: 0, color: WHITE }, { at: 1, color: [143 / 255, 168 / 255, 1, 1] }], values: { angle: 90 } });
    expect(dot).toMatchObject({ shape: { kind: "ellipse", w: 28, h: 28 }, fill: { kind: "solid", color: ink } });
    expect(dot.tracks).toEqual({
      posX: { keys: [{ f: 0, v: 540 }] }, posY: { keys: [{ f: 0, v: 806.4 }] },
      scaleX: { keys: [{ f: 0, v: 0 }, { f: 10, v: 1, ease: EASINGS.pop }] }, scaleY: { keys: [{ f: 0, v: 0 }, { f: 10, v: 1, ease: EASINGS.pop }] },
    });
    expect(card.tracks).toEqual({
      posX: { keys: [{ f: 120, v: 540 }] }, posY: { keys: [{ f: 120, v: 960 }] },
      tiltX: { keys: [{ f: 120, v: 0 }, { f: 156, v: 0, ease: EASINGS["spring.default"] }] },
      tiltY: { keys: [{ f: 120, v: 28 }, { f: 156, v: 0, ease: EASINGS["spring.default"] }] },
    });
    expect(face).toMatchObject({ shape: { kind: "rect", w: 760, h: 940, radius: 72 }, fill: { kind: "solid", color: WHITE }, effects: [{ kind: "shadow", values: [60, 0, 24], colors: [[0, 0, 0, 0.2]] }], tracks: {} });
    expect(badge).toMatchObject({ source: "2222222222222222", tracks: { posX: { keys: [{ f: 120, v: 0 }] }, posY: { keys: [{ f: 120, v: -90 }] } } });
    expect(title).toMatchObject({ words: "Halo One", shape: { kind: "glyphs", size: 65.28, w: 313.344, h: 78.336 }, fill: { kind: "solid", color: ink }, stroke: null });
    expect(lettersOf(title)).toEqual({ font: "Inter", weight: 700, size: 65.28 });
    expect(title.tracks).toEqual({
      posX: { keys: [{ f: 132, v: 0 }] }, posY: { keys: [{ f: 132, v: 300 }] },
      opacity: { keys: [{ f: 132, v: 0 }, { f: 142, v: 1, ease: EASINGS.pro }] },
    });
  });

  test("camera and finish", () => {
    expect(tl.camera).toEqual({ lens: 50, tracks: {} });
    expect(tl.finish).toEqual({
      flash: { keys: [{ f: 0, v: 0, ease: HOLD }, { f: 150, v: 1, ease: HOLD }, { f: 152, v: 0, ease: EASINGS.arrive }] },
      flashR: { keys: [{ f: 150, v: 1, ease: HOLD }] }, flashG: { keys: [{ f: 150, v: 1, ease: HOLD }] }, flashB: { keys: [{ f: 150, v: 1, ease: HOLD }] },
    });
  });

  test("every frame of it can be drawn", () => {
    for (let f = 0; f < tl.duration; f += 7) {
      const r = frameRecipe(tl, f);
      const ids = r.picture.layers.map((l) => l.id);
      expect(ids[0]).toBe("top/bg1");
      expect(ids.includes("dot")).toBe(f < 120);
      expect(ids.includes("card/4")).toBe(f >= 132);
      for (const l of r.picture.layers) for (const n of l.model) expect(Number.isFinite(n)).toBe(true);
    }
  });
});

describe("statements", () => {
  test("every layer, and every statement with an ID, is listed with its line and its frames", () => {
    const tl = clean(`${P30}\nlet k = 2  #konst\nbg black\nscene one for 1s:  #first\n  note "n"  #memo\n  rect 1 1 at 10f:\n    scale 1 -> k over 5f at 5f  #grow\n  zoom 120%  #push\n  flash white 2f at 20f  #pop\nscene two for 1s:\n  bg white  #paper\n  group:  #g\n    text "x"\n`);
    expect(tl.statements).toEqual({
      konst: { file: "t.vs", line: 2, start: 0, end: 60 },
      "top/bg1": { file: "t.vs", line: 3, start: 0, end: 60 },
      first: { file: "t.vs", line: 4, start: 0, end: 30 },
      memo: { file: "t.vs", line: 5, start: 0, end: 30 },
      "one/1": { file: "t.vs", line: 6, start: 10, end: 30 },
      grow: { file: "t.vs", line: 7, start: 15, end: 30 },
      push: { file: "t.vs", line: 8, start: 0, end: 30 },
      pop: { file: "t.vs", line: 9, start: 20, end: 22 },
      paper: { file: "t.vs", line: 11, start: 30, end: 60 },
      g: { file: "t.vs", line: 12, start: 30, end: 60 },
      "two/2": { file: "t.vs", line: 13, start: 30, end: 60 },
    });
    expect(Object.keys(tl.statements)).toEqual(["konst", "top/bg1", "first", "memo", "one/1", "grow", "push", "pop", "paper", "g", "two/2"]);
    for (const layer of tl.layers) expect(tl.statements[layer.id], layer.id).toBeDefined();
  });
});

describe("determinism", () => {
  test("the same input gives the same timeline, key for key", () => {
    const a = compile(input(EXAMPLE, { sources: EXAMPLE_SOURCES }));
    const b = compile(input(EXAMPLE, { sources: EXAMPLE_SOURCES }));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(Object.keys(a.timeline!)).toEqual([
      "version", "name", "width", "height", "fps", "duration", "tempo", "palette", "sources", "layers", "glyphs", "camera", "finish", "audio", "marks", "scenes", "statements",
    ]);
    expect(Object.keys(a.timeline!.layers[0]!)).toEqual([
      "id", "kind", "parent", "scene", "of", "words", "start", "end", "shape", "source", "fill", "paintBox", "stroke", "tracks", "colors", "slot",
      "anchorX", "anchorY", "blend", "motionBlur", "step", "fixed", "z", "clip", "flat", "mask", "effects", "wipe", "film", "echo", "wobble",
    ]);
    expect(Object.keys(a.timeline!.scenes[0]!)).toEqual(["name", "start", "end", "intent", "notes", "origin", "camera", "finish", "colors", "effects", "transition"]);
  });

  test("a timeline is plain data: it survives JSON unchanged", () => {
    const tl = compile(input(EXAMPLE, { sources: EXAMPLE_SOURCES })).timeline!;
    expect(JSON.parse(JSON.stringify(tl))).toEqual(tl);
  });

  test("one compile does not leak into the next", () => {
    const first = compile(input(EXAMPLE, { sources: EXAMPLE_SOURCES })).timeline!;
    first.palette.ink![0] = 0.5;
    (first.layers[1]!.fill as { color: number[] }).color[0] = 0.5;
    const second = compile(input(EXAMPLE, { sources: EXAMPLE_SOURCES })).timeline!;
    expect(second.palette.ink![0]).toBe(13 / 255);
    expect((second.layers[1]!.fill as { color: number[] }).color[0]).toBe(13 / 255);
  });

  test("the input is not changed", () => {
    const sources = JSON.parse(JSON.stringify(EXAMPLE_SOURCES)) as typeof EXAMPLE_SOURCES;
    const families = [...BUNDLED_FONTS];
    compile({ file: "t.vs", text: EXAMPLE, sources, fonts: boxFonts(families) });
    expect(sources).toEqual(EXAMPLE_SOURCES);
    expect(families).toEqual([...BUNDLED_FONTS]);
  });
});

describe("collectRefs", () => {
  test("lists the files and the fonts a script names, exactly as written, once each, in source order", () => {
    const { ast } = parse(`${P30}
music "assets/bed.wav"
image badge = "assets/odd name ünï.png"
image again = "assets/odd name ünï.png"
image other = "b.png"
let face = "Anton"
text "top":
  font "Instrument Serif"
scene s for 1s:
  text "a":
    font "Inter"
  group:
    text "b":
      font face
    text "c":
      font "Inter"
`, "t.vs");
    expect(collectRefs(ast)).toEqual({ sources: ["assets/bed.wav", "assets/odd name ünï.png", "b.png"], drawings: [], fonts: ["Instrument Serif", "Inter", "Anton"], includes: [] });
  });

  test("an empty file has no refs", () => {
    expect(collectRefs(parse("", "t.vs").ast)).toEqual({ sources: [], drawings: [], fonts: [], includes: [] });
  });

  test("works on a tree with syntax errors in it", () => {
    const { ast } = parse(`${P30}\nimage a = "a.png"\nwibble\nimage b = \n`, "t.vs");
    expect(collectRefs(ast)).toEqual({ sources: ["a.png"], drawings: [], fonts: [], includes: [] });
  });
});

describe("cuts and the shutter", () => {
  test("the first frame of a scene is wholly in that scene: nothing is blurred across the cut", () => {
    const tl = clean(`${P30}
scene one for 1s:
  zoom 150%
  look 30% 40%
  rect 200 200:  #a
    pos 20% 50%
scene two for 1s origin 3000px 0px 0px:
  zoom 80%
  rect 200 200:  #b
    pos 70% 50% at 10f
    scale 100% -> 200% over 10f
`);
    for (const f of [0, 29, 30, 59]) {
      const r = frameRecipe(tl, f);
      expect(r.picture.camera.open, `open at ${f}`).toEqual(r.picture.camera.viewProj);
      expect(r.picture.camera.close, `close at ${f}`).toEqual(r.picture.camera.viewProj);
    }
    expect(frameRecipe(tl, 29).picture.camera.viewProj).not.toEqual(frameRecipe(tl, 30).picture.camera.viewProj);
    // The step of `pos ... at 10f` (frame 40) does not smear either: at both ends of the shutter the layer's position
    // (its anchor, the middle of its 200 x 200 box) is where the step put it. The scale, which is really moving, does blur.
    const b = frameRecipe(tl, 40).picture.layers.find((l) => l.id === "b")!;
    const anchor = (m: number[]): number[] => [m[0]! * 100 + m[4]! * 100 + m[12]!, m[1]! * 100 + m[5]! * 100 + m[13]!];
    expect(anchor(b.model)[0]).toBeCloseTo(3000 + 756, 9);
    expect(anchor(b.open)[0]).toBeCloseTo(3000 + 756, 9);
    expect(anchor(b.close)[0]).toBeCloseTo(3000 + 756, 9);
    const moving = frameRecipe(tl, 35).picture.layers.find((l) => l.id === "b")!;
    expect(moving.open).not.toEqual(moving.model);
  });

  test("a scene's edge is a cut also when both scenes have the same value there", () => {
    const cut = (one: string, two: string): Timeline => clean(`${P60}\nscene one for 1s:\n  ${one}\nscene two for 1s:\n  ${two}\n`);
    const hits = [
      cut("zoom 100% -> 200% ease depart over 20f at 40f", "zoom 200% -> 100% ease arrive over 20f"),
      // Also when the move ends a fraction of a frame before the edge.
      cut("zoom 100% -> 200% ease depart over 19.9f at 40f", "zoom 200% -> 100% ease arrive over 20f"),
      // Also when the second scene is where the property rests, and says nothing.
      cut("zoom 200% -> 100% ease depart over 20f at 40f", "rect 1 1"),
      cut("look 0 960 -> 540 960 ease depart over 20f at 40f", "rect 1 1"),
    ];
    for (const [i, tl] of hits.entries()) {
      const first = frameRecipe(tl, 60);
      expect(first.picture.camera.open, String(i)).toEqual(first.picture.camera.viewProj);
      const last = frameRecipe(tl, 59);
      expect(last.picture.camera.open, String(i)).not.toEqual(last.picture.camera.viewProj);
    }
    // The second scene's own move still blurs its first frame on the other side.
    const first = frameRecipe(hits[0]!, 60);
    expect(first.picture.camera.close).not.toEqual(first.picture.camera.viewProj);
  });

  test("two statements that meet at the same value are one move, and blur through", () => {
    const tl = clean(`${P60}\nscene s for 1s:\n  rect 10 10:\n    pos 0 0 -> 200 0 ease depart over 20f\n    pos 200 0 -> 400 0 ease arrive over 20f at 20f\n  zoom 100% -> 200% ease depart over 20f\n  zoom 200% -> 300% ease arrive over 20f at 20f\n`);
    const r = frameRecipe(tl, 20);
    expect(r.picture.layers[0]!.open).not.toEqual(r.picture.layers[0]!.model);
    expect(r.picture.layers[0]!.close).not.toEqual(r.picture.layers[0]!.model);
    expect(r.picture.camera.open).not.toEqual(r.picture.camera.viewProj);
    expect(r.picture.camera.close).not.toEqual(r.picture.camera.viewProj);
  });
});
