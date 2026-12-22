/**
 * The storyboard: which frames of a piece become panels, and what each panel
 * says. A panel is plain data. Drawing it is the engine's business.
 *
 * Each scene gives one to three panels: the pose, a little past the middle,
 * where things have usually arrived; and the first and the last frame, when
 * they look different from the pose. Arrows on the scene's first panel show
 * what travels across the screen between those two frames.
 */
import { canonicalJson } from "./timeline/canonical.js";
import type { Layer, SceneInfo, Timeline, Tracks } from "./timeline/ir.js";
import { project, transformPoint } from "./timeline/mat.js";
import { frameRecipe, type DrawLayer, type FrameRecipe } from "./timeline/recipe.js";

export interface Panel {
  /** Name of the scene. */
  scene: string;
  /** Place of the panel in the whole board, from 0. */
  index: number;
  /** The timeline frame the panel shows. */
  frame: number;
  label: "pose" | "start" | "end";
  /** The scene's caption, the same on each of its panels. */
  caption: { title: string; time: string; intent: string | null; notes: string[]; texts: string[] };
  /** What travels during the scene, in output pixels. Only on the scene's first panel. An end may lie outside the frame. */
  arrows: { id: string; from: [number, number]; to: [number, number] }[];
  /** The camera is somewhere else on the scene's last frame than on its first. The same on each of the scene's panels. */
  cameraMove: boolean;
}

/** How far through a scene its pose frame is. */
const POSE = 0.6;
/** A layer that travels less than this part of the frame's diagonal gets no arrow. */
const MIN_TRAVEL = 0.04;
/** As deep as the frame recipe follows parents. */
const MAX_PARENT_DEPTH = 64;

/** The whole frames of a span, first and last; null when it holds none, or its ends are not numbers. */
function wholeFrames(start: number, end: number): { first: number; last: number } | null {
  const first = Math.ceil(start);
  const last = Math.ceil(end) - 1;
  return first <= last ? { first, last } : null;
}

/** A value with every number that JSON cannot hold written as a word, so that two of them can still be compared. */
function writable(value: unknown): unknown {
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (Array.isArray(value)) return value.map(writable);
  if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, writable(v)]));
  return value;
}

/**
 * What a panel of this recipe looks like, as text to compare. It holds what the
 * pencil drawing shows and nothing else, or a scene would get a second panel
 * that is the same picture:
 *   - The frame number differs on every frame and is not drawn.
 *   - Of the finish the drawing has the grade only: the flash, the vignette,
 *     the grain and the split hide a layout and are left out of it (see the
 *     engine's finish pass, which decides this).
 *   - There is no motion blur, so the two ends of the shutter do not count.
 */
function look(recipe: FrameRecipe): string {
  const { frame: _frame, camera, layers, finish: { exposure, contrast, saturation, temperature }, ...rest } = recipe;
  return canonicalJson(writable({
    ...rest, finish: { exposure, contrast, saturation, temperature }, camera: camera.viewProj,
    layers: layers.map(({ open: _open, close: _close, ...layer }) => layer),
  }));
}

/** Where a layer's `pos` point is seen, in output pixels; null when it is behind the camera or nowhere at all. */
function onScreen(recipe: FrameRecipe, layer: DrawLayer): [number, number] | null {
  // The model maps the layer's box, and `pos` is where its anchor is. A text's model has no box in it.
  const anchor: [number, number, number] = layer.kind === "text" ? [0, 0, 0] : [layer.ax * layer.width, layer.ay * layer.height, 0];
  const p = project(recipe.camera.viewProj, transformPoint(layer.model, anchor));
  if (!(p.w > 0)) return null;
  const x = ((p.x + 1) / 2) * recipe.width;
  const y = ((1 - p.y) / 2) * recipe.height;
  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
}

/** To a hundredth of a pixel, and never "-0". */
const hundredth = (v: number): number => Math.round(v * 100) / 100 + 0;

function arrowsBetween(tl: Timeline, first: FrameRecipe, last: FrameRecipe): Panel["arrows"] {
  const starts = new Map(first.layers.map((l) => [l.id, l] as const));
  const ends = new Map(last.layers.map((l) => [l.id, l] as const));
  const least = MIN_TRAVEL * Math.hypot(tl.width, tl.height);
  const arrows: Panel["arrows"] = [];
  // In the order of the source, not of drawing.
  for (const { id } of tl.layers) {
    const a = starts.get(id);
    const b = ends.get(id);
    if (a === undefined || b === undefined || a.kind === "backdrop") continue;
    const from = onScreen(first, a);
    const to = onScreen(last, b);
    if (from === null || to === null || !(Math.hypot(to[0] - from[0], to[1] - from[1]) > least)) continue;
    const arrow = { id, from: from.map(hundredth) as [number, number], to: to.map(hundredth) as [number, number] };
    if ([...arrow.from, ...arrow.to].every(Number.isFinite)) arrows.push(arrow);
  }
  return arrows;
}

/** The words of the text layers that are alive at some frame of the scene, in source order. */
function textsDuring(tl: Timeline, byId: Map<string, Layer>, first: number, last: number): string[] {
  const texts: string[] = [];
  for (const layer of tl.layers) {
    if (layer.kind !== "text" || layer.text === null) continue;
    // A layer is seen only while all the groups around it are.
    let from = first;
    let to = last;
    let cur: Layer | undefined = layer;
    for (let i = 0; cur !== undefined && i < MAX_PARENT_DEPTH; i++) {
      from = Math.max(from, Math.ceil(cur.start));
      to = Math.min(to, Math.ceil(cur.end) - 1);
      cur = cur.parent === null ? undefined : byId.get(cur.parent);
    }
    if (from <= to) texts.push(layer.text.text);
  }
  return texts;
}

function captionOf(tl: Timeline, scene: SceneInfo, texts: string[]): Panel["caption"] {
  const seconds = (frame: number): string => `${(frame / tl.fps).toFixed(2)}s`;
  return { title: scene.name, time: `${seconds(scene.start)} – ${seconds(scene.end)}`, intent: scene.intent, notes: [...scene.notes], texts: [...texts] };
}

/**
 * The panels of a piece, scene by scene, each scene's in the order start, pose,
 * end. A scene without a single whole frame has none, and neither has a piece
 * without scenes, a frame size or a frame rate.
 */
export function boardPanels(tl: Timeline): Panel[] {
  if (![tl.width, tl.height, tl.fps].every((n) => Number.isFinite(n) && n > 0)) return [];
  const byId = new Map(tl.layers.map((l) => [l.id, l] as const));
  const panels: Panel[] = [];
  for (const scene of tl.scenes) {
    if (!Number.isFinite(scene.start) || !Number.isFinite(scene.end)) continue;
    const span = wholeFrames(scene.start, scene.end);
    if (span === null) continue;
    const { first, last } = span;
    const pose = Math.min(last, first + Math.round(POSE * (last + 1 - first)));

    const atFirst = frameRecipe(tl, first);
    const atLast = last === first ? atFirst : frameRecipe(tl, last);
    const poseLook = look(pose === last ? atLast : frameRecipe(tl, pose));
    const shots: { label: Panel["label"]; frame: number }[] = [{ label: "pose", frame: pose }];
    if (first !== pose && look(atFirst) !== poseLook) shots.unshift({ label: "start", frame: first });
    if (last !== pose && look(atLast) !== poseLook) shots.push({ label: "end", frame: last });

    const arrows = arrowsBetween(tl, atFirst, atLast);
    const cameraMove = canonicalJson(writable(atFirst.camera.viewProj)) !== canonicalJson(writable(atLast.camera.viewProj));
    const texts = textsDuring(tl, byId, first, last);
    shots.forEach(({ label, frame }, i) => {
      panels.push({ scene: scene.name, index: panels.length, frame, label, caption: captionOf(tl, scene, texts), arrows: i === 0 ? arrows : [], cameraMove });
    });
  }
  return panels;
}

/**
 * Whether anything in the piece moves: some track goes from one value to
 * another over time. A step is a cut and not a move: a scene that sets its own
 * `zoom` or `saturation` steps to it at its start and back at its end, and a
 * storyboard laid out that way is still a piece without motion.
 */
export function hasMotion(tl: Timeline): boolean {
  const moves = (tracks: Tracks): boolean =>
    Object.values(tracks).some((track) => track !== undefined && track.keys.some((k, i) => {
      const before = track.keys[i - 1];
      return before !== undefined && k.f > before.f && k.ease?.kind !== "hold" && k.v !== before.v && !Object.is(k.v, before.v);
    }));
  return moves(tl.camera.tracks) || moves(tl.finish) || tl.layers.some((l) => moves(l.tracks));
}
