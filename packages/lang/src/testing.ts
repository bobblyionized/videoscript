/**
 * Short ways for a test to compile a script, or to write a timeline by hand.
 * For the tests of this repository: the package's index does not export them.
 */
import { compile, type CompileInput } from "./compile/compile.js";
import { layoutText } from "./compile/text.js";
import { formatDiagnostic } from "./diagnostics.js";
import { boxFonts } from "./fonts/boxes.js";
import type { Layer, SceneInfo, ShapeSpec, Timeline } from "./timeline/ir.js";

const BOXES = boxFonts();

/**
 * What `compile` is given for a text when a test says no more: no file is found, and the fonts have the names of the
 * bundled ones and a box for every letter (`boxFonts`). A test in which the letters matter gives it the real ones.
 */
export const inputOf = (text: string, over: Partial<CompileInput> = {}): CompileInput => ({ file: "t.vs", text, sources: {}, fonts: BOXES, ...over });

/** The timeline of a script. Warnings are let through; an error throws, with every diagnostic on a line of its own, as `vs check` prints it. */
export function compileOk(text: string, over: Partial<CompileInput> = {}): Timeline {
  const { timeline, diagnostics } = compile(inputOf(text, over));
  if (timeline === null) throw new Error(diagnostics.map(formatDiagnostic).join("\n"));
  return timeline;
}

/** The diagnostics of a script, warnings too, in source order, each as its code and where it starts: `E110 3:12`. */
export function codesOf(text: string, over: Partial<CompileInput> = {}): string[] {
  return compile(inputOf(text, over)).diagnostics.map((d) => `${d.code} ${d.line}:${d.col}`);
}

/** A white 100 x 100 rect that is there for the first 90 frames, in the middle of the frame, with nothing set. `over` changes anything about it. */
export function layerOf(id: string, over: Partial<Layer> = {}): Layer {
  return {
    id, kind: "shape", parent: null, scene: null, start: 0, end: 90, of: null, words: null,
    shape: { kind: "rect", w: 100, h: 100, radius: 0 }, source: null,
    fill: { kind: "solid", color: [1, 1, 1, 1] }, paintBox: null, stroke: null, shadow: null,
    tracks: {}, colors: {}, slot: null, anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true, step: null, fixed: false, z: 0,
    clip: false, flat: false, mask: null, effects: [],
    ...over,
  };
}

/** The letters of a text in the box font: each 0.6 of the size wide, a line 1.2 of it high. However large, it is one shape. */
export function lettersOf(words: string, size = 80): Extract<ShapeSpec, { kind: "glyphs" }> {
  const { width, height, letters } = layoutText({
    runs: [{ text: words, style: null }], style: { family: "Inter", weight: 700, size, tracking: 0, tabular: false },
    align: "center", leading: 1.2, wrap: null, fit: null,
  }, BOXES);
  return { kind: "glyphs", size, w: width, h: height, glyphs: letters.flatMap((l) => l.glyphs).filter((g) => g.d !== "").map(({ key, x, y }) => ({ g: key, x, y })) };
}

/** `layerOf` for a text: white letters of the box font, 80 px large unless `size` says otherwise. */
export const textOf = (id: string, words: string, over: Partial<Layer> = {}, size = 80): Layer => layerOf(id, { kind: "text", words, shape: lettersOf(words, size), ...over });

/** A scene in which nothing is set, for the frames [start, end). */
export function sceneOf(name: string, start: number, end: number, over: Partial<SceneInfo> = {}): SceneInfo {
  return { name, start, end, intent: null, notes: [], origin: [0, 0, 0], camera: {}, finish: {}, colors: {}, effects: [], transition: null, ...over };
}

/** A piece of 90 frames at 30 fps, 1080 x 1920, without scenes, that has these layers. */
export function timelineOf(layers: Layer[] = [], over: Partial<Timeline> = {}): Timeline {
  return {
    version: 3, name: "t", width: 1080, height: 1920, fps: 30, duration: 90, tempo: null, palette: {}, sources: {}, layers, glyphs: {},
    camera: { lens: 50, tracks: {} }, finish: {}, audio: [], marks: {}, scenes: [], statements: {},
    ...over,
  };
}
