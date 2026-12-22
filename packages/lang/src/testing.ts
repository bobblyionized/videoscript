/**
 * Short ways for a test to compile a script, or to write a timeline by hand.
 * For the tests of this repository: the package's index does not export them.
 */
import { compile, type CompileInput } from "./compile/compile.js";
import { formatDiagnostic } from "./diagnostics.js";
import { BUNDLED_FONTS } from "./timeline/fonts.js";
import type { Layer, SceneInfo, Timeline } from "./timeline/ir.js";

/** What `compile` is given for a text when a test says no more: no file is found, and the fonts are the bundled ones. */
const input = (text: string, over: Partial<CompileInput>): CompileInput => ({ file: "t.vs", text, sources: {}, fonts: [...BUNDLED_FONTS], ...over });

/** The timeline of a script. Warnings are let through; an error throws, with every diagnostic on a line of its own, as `vs check` prints it. */
export function compileOk(text: string, over: Partial<CompileInput> = {}): Timeline {
  const { timeline, diagnostics } = compile(input(text, over));
  if (timeline === null) throw new Error(diagnostics.map(formatDiagnostic).join("\n"));
  return timeline;
}

/** The diagnostics of a script, warnings too, in source order, each as its code and where it starts: `E110 3:12`. */
export function codesOf(text: string, over: Partial<CompileInput> = {}): string[] {
  return compile(input(text, over)).diagnostics.map((d) => `${d.code} ${d.line}:${d.col}`);
}

/** A white 100 x 100 rect that is there for the first 90 frames, in the middle of the frame, with nothing set. `over` changes anything about it. */
export function layerOf(id: string, over: Partial<Layer> = {}): Layer {
  return {
    id, kind: "shape", parent: null, scene: null, start: 0, end: 90, of: null, words: null,
    shape: { kind: "rect", w: 100, h: 100, radius: 0 }, text: null, source: null,
    fill: { kind: "solid", color: [1, 1, 1, 1] }, stroke: null, shadow: null,
    tracks: {}, colors: {}, slot: null, anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true, step: null, fixed: false, z: 0,
    clip: false, flat: false, mask: null, effects: [],
    ...over,
  };
}

/** A scene in which nothing is set, for the frames [start, end). */
export function sceneOf(name: string, start: number, end: number, over: Partial<SceneInfo> = {}): SceneInfo {
  return { name, start, end, intent: null, notes: [], origin: [0, 0, 0], camera: {}, finish: {}, colors: {}, effects: [], transition: null, ...over };
}

/** A piece of 90 frames at 30 fps, 1080 x 1920, without scenes, that has these layers. */
export function timelineOf(layers: Layer[] = [], over: Partial<Timeline> = {}): Timeline {
  return {
    version: 3, name: "t", width: 1080, height: 1920, fps: 30, duration: 90, tempo: null, palette: {}, sources: {}, layers,
    camera: { lens: 50, tracks: {} }, finish: {}, audio: [], marks: {}, scenes: [], statements: {},
    ...over,
  };
}
