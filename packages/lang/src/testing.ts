/**
 * Short ways for a test to compile a script, or to write a timeline by hand.
 * For the tests of this repository: the package's index does not export them.
 */
import { compile, type CompileInput } from "./compile/compile.js";
import { LayerTree } from "./compile/measure.js";
import { layoutText } from "./compile/text.js";
import { formatDiagnostic } from "./diagnostics.js";
import { boxFonts } from "./fonts/boxes.js";
import type { Color, Layer, SceneInfo, ShapeSpec, Stroke, Timeline } from "./timeline/ir.js";
import { transformPoint, type Vec3 } from "./timeline/mat.js";
import type { Box } from "./timeline/path.js";
import { layersAt } from "./timeline/placement.js";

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

/**
 * How many milliseconds this process has had the processor for. What has to be quick is measured by this, and not by the
 * clock: that goes on while the computer is busy with something else.
 */
export function busy(): number {
  const { user, system } = process.cpuUsage();
  return (user + system) / 1000;
}

/** The project line of most tests: 100 pixels each way, ten frames a second. */
export const HEAD = 'project "t" 100x100 @10';

/** A script of one scene, a second long, with these lines in it. The first of them is line 3, and each is two columns further in. */
export const scene = (body: string): string => `${HEAD}\nscene a for 1s:\n${body.replace(/^(?=.)/gm, "  ")}\n`;

/** One layer of a timeline, by its ID. */
export function layer(tl: Timeline, id: string): Layer {
  const found = tl.layers.find((l) => l.id === id);
  if (found === undefined) throw new Error(`there is no layer "${id}", only ${tl.layers.map((l) => l.id).join(", ")}`);
  return found;
}

/** The layers of a timeline, to be measured. */
export function treeOf(tl: Timeline): LayerTree {
  const tree = new LayerTree(tl.sources);
  for (const l of tl.layers) tree.add(l);
  return tree;
}

const tidy = (value: number): number => Math.round(value * 1000) / 1000 + 0;

/** Where some points of a layer are at a frame, in the piece's own coordinates, to a thousandth of a pixel. */
function pointsOf(tl: Timeline, id: string, frame: number, points: (box: { width: number; height: number }, l: Layer) => Vec3[]): Vec3[] {
  const [at, l] = [layersAt(tl, frame), layer(tl, id)];
  return points(at.box(l), l).map((p) => transformPoint(at.world(l, frame), p).map(tidy) as Vec3);
}

/** Where the point is at a frame that a layer is placed by. */
export const positionOf = (tl: Timeline, id: string, frame: number): Vec3 => pointsOf(tl, id, frame, () => [[0, 0, 0]])[0]!;

/** The box that a layer's own box is in at a frame, seen from straight ahead. */
export function boxOf(tl: Timeline, id: string, frame: number): Box {
  const corners = pointsOf(tl, id, frame, ({ width, height }, { anchorX, anchorY }) =>
    [0, 1].flatMap((x) => [0, 1].map((y): Vec3 => [(x - anchorX) * width, (y - anchorY) * height, 0])));
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: tidy(Math.max(...xs) - x), h: tidy(Math.max(...ys) - y) };
}

/** The middle of that box. */
export function middleOf(tl: Timeline, id: string, frame: number): [x: number, y: number] {
  const { x, y, w, h } = boxOf(tl, id, frame);
  return [tidy(x + w / 2), tidy(y + h / 2)];
}

/** How much of a layer shows at a frame, with the groups around it: 0 when it is not there. */
export function opacityOf(tl: Timeline, id: string, frame: number): number {
  const [at, l] = [layersAt(tl, frame), layer(tl, id)];
  return at.alive(l) ? at.opacity(l) : 0;
}

/** A stroke as the compiler makes that of a shape. */
export const strokeOf = <C extends Color = Color>(color: C, width: number, over: Partial<Stroke<C>> = {}): Stroke<C> => ({ color, width, dash: null, cap: "butt", join: "miter", taper: null, ...over });

/** A white 100 x 100 rect that is there for the first 90 frames, in the middle of the frame, with nothing set. `over` changes anything about it. */
export function layerOf(id: string, over: Partial<Layer> = {}): Layer {
  return {
    id, kind: "shape", parent: null, scene: null, start: 0, end: 90, of: null, words: null,
    shape: { kind: "rect", w: 100, h: 100, radius: 0 }, source: null,
    fill: { kind: "solid", color: [1, 1, 1, 1] }, paintBox: null, stroke: null,
    tracks: {}, colors: {}, slot: null, anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true, step: null, fixed: false, z: [],
    clip: false, flat: false, mask: null, effects: [], wipe: null, film: null, echo: null, wobble: null,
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
