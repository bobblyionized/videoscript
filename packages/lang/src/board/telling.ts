/**
 * Which frames to look at: those that say most about a part of a piece, and
 * those that are evenly spread, to judge a move by.
 */
import { scenesAt } from "../timeline/camera.js";
import { looksSame } from "../timeline/changes.js";
import type { Run } from "../timeline/differ.js";
import type { SceneInfo, Timeline } from "../timeline/ir.js";
import { layerIndex } from "../timeline/placement.js";
import { frameRecipe, type FrameRecipe } from "../timeline/recipe.js";
import { busyFrames, calmFrames } from "./frames.js";
import { stageOf, wholeFrames } from "./stage.js";

/** So many pictures show a second of something that goes on, beside the one that shows it at all. */
const A_SECOND = 3;

/** The stretches cut where a scene begins or ends, and where a transition is over: what goes over a cut has two pictures at least. */
function cutAtScenes(tl: Timeline, runs: readonly Run[]): Run[] {
  const cuts = [...new Set(tl.scenes.flatMap(({ start, end, transition }) => [Math.ceil(start), Math.ceil(start) + (transition?.length ?? 0), Math.ceil(end)]))].sort((a, b) => a - b);
  return runs.flatMap(({ from, to }) => {
    const ends = [...cuts.filter((cut) => cut > from && cut < to), to];
    return ends.map((end, i) => ({ from: ends[i - 1] ?? from, to: end })).filter((part) => part.to > part.from);
  });
}

/** How many of `most` pictures each stretch has: every one its first, and then whichever is longest for those that it has. */
function shares(parts: readonly Run[], fps: number, most: number): number[] {
  const counts = parts.map(() => 1);
  const lengths = parts.map(({ from, to }) => to - from);
  const wishes = lengths.map((length) => Math.min(length, 1 + Math.floor((A_SECOND * length) / fps)));
  for (let left = most - parts.length; left > 0; left--) {
    let next = -1;
    for (const [i, length] of lengths.entries()) if (counts[i]! < wishes[i]! && (next < 0 || length / (counts[i]! + 1) > lengths[next]! / (counts[next]! + 1))) next = i;
    if (next < 0) break;
    counts[next]!++;
  }
  return counts;
}

/** What makes another recipe and not another picture: its number, how grain falls, and where things are a moment before and after. */
const PASSING = new Set(["frame", "seed", "open", "close"]);

/**
 * The frames that show best what goes on in these stretches of a piece: at the
 * most `most` of them, in their order.
 *
 * Every stretch has one, on both sides of a cut in it, and the long ones have
 * more; when there are more stretches than pictures, those shown are spread
 * over all of them. Of each part of a stretch it is the moment where the fewest
 * things are on their way, which is where something has just arrived. While one
 * scene goes over into another all is on its way, and the pictures of that are
 * evenly spread. A frame that looks the same as the one before it is left out.
 */
export function tellingFrames(tl: Timeline, runs: readonly Run[], most: number): number[] {
  const parts = cutAtScenes(tl, runs);
  const shown = parts.length <= most ? parts : Array.from({ length: Math.max(0, most) }, (_, i) => parts[Math.floor(((i + 0.5) * parts.length) / most)]!);
  const counts = shares(shown, tl.fps, most);
  const byId = new Map(tl.layers.map((layer) => [layer.id, layer]));
  /** What is asked of a scene: how much goes on in it on each of its frames. */
  const known = new Map<SceneInfo, ReturnType<typeof look>>();
  const look = (scene: SceneInfo) => {
    const span = wholeFrames(scene.start, Math.min(scene.end, tl.duration));
    if (span === null) return null;
    const stage = stageOf(tl, byId, scene, span);
    return { stage, busy: busyFrames(stage) };
  };

  const index = layerIndex(tl);
  const out: number[] = [];
  let before: FrameRecipe | null = null;
  for (const [i, { from, to }] of shown.entries()) {
    const [scene, next] = scenesAt(tl, from);
    const isAlone = scene !== undefined && next === undefined;
    if (isAlone && !known.has(scene)) known.set(scene, look(scene));
    const of = isAlone ? known.get(scene)! : null;
    for (const frame of of === null ? evenFrames(from, to, counts[i]!) : calmFrames(of.stage, of.busy, from, to, counts[i]!)) {
      const recipe = frameRecipe(tl, frame, index);
      if (before !== null && looksSame(before, recipe, PASSING)) continue;
      out.push(frame);
      before = recipe;
    }
  }
  return out;
}

/** `count` frames from `from` up to before `to`, evenly spread, with the first and the last; of fewer frames than that, all; one alone is the middle one. */
export function evenFrames(from: number, to: number, count: number): number[] {
  const last = to - 1 - from;
  if (last < 0 || count < 1) return [];
  if (count === 1) return [from + Math.floor(last / 2)];
  if (count > last) return Array.from({ length: last + 1 }, (_, i) => from + i);
  return Array.from({ length: count }, (_, i) => from + Math.round((i * last) / (count - 1)));
}
