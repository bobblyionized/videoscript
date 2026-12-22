/**
 * What two scenes have in common while one takes over from the other.
 *
 * Something outside of the scenes that lies over everything in both (a frame
 * around the picture, a word mark in its corner) takes no part in a transition:
 * it is drawn over what the two have become. It is only right to do that when
 * it would look the same in both, for otherwise it would change with a jump.
 *
 * All of this is settled once for a whole transition. If it went by the frame, a
 * thing could be over it now and in it a frame later, and that is seen.
 */
import { SHUTTER, cameraPose, cameraTracks, finishTracks } from "./camera.js";
import { meaningAt, namesIn } from "./color.js";
import { finishAt, stepsApart } from "./finish.js";
import type { Layer, SceneInfo, Timeline } from "./ir.js";
import { byLevel } from "./order.js";
import { pictureKind } from "./picture.js";
import type { LayerIndex } from "./placement.js";
import { effectsAt, focusOf, frameBlurAt } from "./soft.js";
import { evalTrack } from "./tracks.js";

export interface Shared {
  /** What lies over both, with all that is in it. */
  over: ReadonlySet<Layer>;
  /** So many steps of its finish each scene has to itself (see `stepsApart`). */
  own: number;
}

/** The frames that a scene shares with the one before it. */
const framesOf = ({ start, transition }: SceneInfo): number[] => Array.from({ length: transition!.length }, (_, i) => start + i);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Whether the cameras of both see the same all the time, as sharp and as blurred. */
function oneCamera(tl: Timeline, old: SceneInfo, next: SceneInfo): boolean {
  const [a, b] = [cameraTracks(tl, old), cameraTracks(tl, next)];
  if (Object.keys(old.camera).length === 0 && Object.keys(next.camera).length === 0) return true;
  const focused = focusOf(tl, old) === focusOf(tl, next);
  return framesOf(next).every((frame) => {
    const soft = [a, b].map(({ dof }) => evalTrack(dof, frame, 0));
    if (soft[0] !== soft[1] || (soft[0] !== 0 && !focused)) return false;
    return [frame, frame - SHUTTER, frame + SHUTTER].every((t) => same(cameraPose(tl, t, frame, old).viewProj, cameraPose(tl, t, frame, next).viewProj));
  });
}

/** The names of colours that do not mean the same in both all the time. */
function otherColors(tl: Timeline, old: SceneInfo, next: SceneInfo): ReadonlySet<string> {
  const names = new Set([...Object.keys(old.colors), ...Object.keys(next.colors)]);
  const differ = new Set<string>();
  for (const frame of framesOf(next)) {
    const [a, b] = [old, next].map((scene) => meaningAt(tl, scene, frame));
    for (const name of names) if (!same(a!({ name, alpha: 1 }), b!({ name, alpha: 1 }))) differ.add(name);
  }
  return differ;
}

/** Whether nothing is done to either as a whole, or the same to both. */
function sameDone(tl: Timeline, old: SceneInfo, next: SceneInfo, own: number): boolean {
  const scenes = [old, next];
  const blurs = scenes.map((scene) => finishTracks(tl, scene));
  return framesOf(next).every((frame) => {
    const [a, b] = scenes.map((scene, i) => [effectsAt(scene.effects, frame, meaningAt(tl, scene, frame), scene.start, tl.height), frameBlurAt(blurs[i]!, frame)] as const);
    // What each has of its finish comes after its effects. So these cannot be left to the end then.
    return own === 0 ? same(a, b) : [a!, b!].every(([effects, blur]) => effects.length === 0 && blur === 0);
  });
}

function overBoth(tl: Timeline, old: SceneInfo, next: SceneInfo, index: LayerIndex, own: number): ReadonlySet<Layer> {
  const none = new Set<Layer>();
  const [from, to] = [next.start, next.start + next.transition!.length];
  /** What a layer is drawn in at last: the outermost picture around it, or itself. */
  const topOf = (layer: Layer): Layer => { const home = index.home(layer); return home === null ? layer : topOf(home); };
  const drawn = (layer: Layer): boolean => layer.kind !== "backdrop" && (layer.kind !== "group" || pictureKind(layer, index.masks) !== null) && !index.masks.has(layer.id);
  const there = (layer: Layer): boolean => layer.start < to && layer.end + index.echoes.lag(layer) > from;
  const above = tl.layers.filter((layer) => there(layer) && index.home(layer) === null && drawn(layer) && byLevel(layer, GROUND) > 0);
  if (!above.some(({ scene }) => scene === null) || !sameDone(tl, old, next, own)) return none;

  const [one, other] = [oneCamera(tl, old, next), otherColors(tl, old, next)];
  /** What has such a colour: a layer, or something that is in it. How a mask is coloured is not seen. */
  const tinted = new Set(other.size === 0 ? [] : tl.layers.filter((layer) => layer.scene === null && namesIn(JSON.stringify([layer.fill, layer.stroke, layer.shape, layer.colors, layer.effects, layer.film])).some((name) => other.has(name))).map(topOf));
  const fits = (layer: Layer): boolean => layer.scene === null && (layer.fixed || one) && (layer.blend === "normal" || own === 0) && !tinted.has(layer);

  // From the top down, as long as everything on a level can be over both. Whatever is below something that cannot stays below it.
  const tops = new Set<Layer>();
  above.sort((a, b) => byLevel(b, a));
  for (let i = 0; i < above.length; ) {
    let end = i + 1;
    while (end < above.length && byLevel(above[i]!, above[end]!) === 0) end++;
    const level = above.slice(i, end);
    if (!level.every(fits)) break;
    level.forEach((layer) => tops.add(layer));
    i = end;
  }
  return tops.size === 0 ? none : new Set(tl.layers.filter((layer) => layer.scene === null && tops.has(topOf(layer))));
}

/** The level that everything is on that says nothing of it. It is the scenes', whether they have something there or not. */
const GROUND: Pick<Layer, "z" | "fixed"> = { z: [], fixed: false };

const known = new WeakMap<LayerIndex, Map<SceneInfo, Shared>>();
/** What a scene has in common with the one that it takes over from. It is worked out once for each version of a piece. */
export function sharedBy(tl: Timeline, old: SceneInfo, next: SceneInfo, index: LayerIndex): Shared {
  let scenes = known.get(index);
  if (scenes === undefined) known.set(index, (scenes = new Map()));
  let shared = scenes.get(next);
  if (shared === undefined) {
    const [a, b] = [old, next].map((scene) => finishTracks(tl, scene));
    const own = Math.max(...framesOf(next).map((frame) => stepsApart(finishAt(a!, frame), finishAt(b!, frame))));
    scenes.set(next, (shared = { over: overBoth(tl, old, next, index, own), own }));
  }
  return shared;
}
