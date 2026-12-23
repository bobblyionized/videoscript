/**
 * What is done to a layer after it is drawn, as it is at one frame: its
 * effects, its blur, and how far the camera's focus leaves it soft.
 */
import { EFFECTS, slotOf } from "../compile/effects.js";
import { cameraTracks, type CameraPose } from "./camera.js";
import { colorAlong, type Meaning } from "./color.js";
import type { Effect, Focus, Layer, Mat4, SceneInfo, Timeline, Tracks } from "./ir.js";
import { transformPoint } from "./mat.js";
import { chance } from "./noise.js";
import type { EffectDraw } from "./picture.js";
import type { LayerIndex, LayersAt } from "./placement.js";
import { evalTrack } from "./tracks.js";

/** The most that anything is blurred by, in pixels. */
export const MAX_BLUR = 200;
/** How far a blur reaches, as a multiple of its radius. */
export const BLUR_REACH = 2;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * Effects with their numbers and colours as they are at `now`, what time it is for what has them; `meaning` tells what
 * the names of colours are on the frame. `since` is when the scene began, from which on it is counted how often one is drawn
 * again, and `height` that of the box they are on, if it has one. One that does nothing, or not yet, is not among them.
 */
export function effectsAt(effects: readonly Effect[], now: number, meaning: Meaning, since: number, height: number | null = null): EffectDraw[] {
  const out: EffectDraw[] = [];
  for (const { kind, values, tracks, colors: written, colorTracks, every, seed, from } of effects) {
    if (now < from) continue;
    // An easing may shoot past the values it runs between, and out of what they may be.
    const numbers = values.map((v, i) => {
      const slot = slotOf(kind, i);
      const at = clamp(evalTrack(tracks[i], now, v), ...(slot?.range ?? ([-Infinity, Infinity] as const)));
      return slot?.whole === true ? Math.round(at) : at;
    });
    if (EFFECTS[kind].onFoot === true && height !== null) numbers.push(height / 2, height);
    // And past the place of the colour beside it.
    if (slotOf(kind, 0)?.kind === "map") for (let i = 1; i < numbers.length; i++) numbers[i] = Math.max(numbers[i - 1]!, numbers[i]!);
    const colors = written.map((color, i) => colorAlong(colorTracks[i], now, color, meaning));
    if (EFFECTS[kind].idle(numbers, colors)) continue;
    out.push({ kind, values: numbers, colors, seed: every > 0 ? Math.floor(chance(seed, Math.floor((now - since) / every + 1e-9)) * 0x100000000) : seed });
  }
  return out;
}

/** The blur of a layer, in its own pixels, with what others have added to it. */
export const blurAt = ({ tracks: { blur, dBlur } }: Layer, now: number): number => clamp(evalTrack(blur, now, 0) + evalTrack(dBlur, now, 0), 0, MAX_BLUR);
/** The blur of a whole frame, which is written with its finish. */
export const frameBlurAt = ({ blur }: Tracks, now: number): number => clamp(evalTrack(blur, now, 0), 0, MAX_BLUR);

/**
 * How soft the camera leaves what is not in focus. At a distance `d` along its axis a point is spread over a disc of the
 * radius `strength * |1 - focus / d|`, and of 200 pixels at most: nothing at `focus`, `strength` infinitely far away.
 * For what is in a picture both are measured in that picture.
 */
export interface Defocus {
  strength: number;
  focus: number;
}

/** What the camera of a scene is focused on: the scene's own things, if the `dof` is its own. None stands for the point it looks at. */
export const focusOf = (tl: Timeline, scene: SceneInfo | null): readonly Focus[] => (scene?.camera.dof === undefined ? tl.camera.focus : scene.focus) ?? [];

/** What the camera of a frame has in focus; null for one that has everything in focus. */
export function defocusAt(tl: Timeline, frame: number, scene: SceneInfo | null, camera: CameraPose, { byId }: LayerIndex, { world, box }: LayersAt): Defocus | null {
  const strength = clamp(evalTrack(cameraTracks(tl, scene).dof, frame, 0), 0, MAX_BLUR);
  if (!(strength > 0)) return null;
  /** How far something is along the camera's axis: its middle, also after it has gone. */
  const distance = ({ of, middle }: Focus): number => {
    const layer = of === null ? undefined : byId.get(of);
    if (layer === undefined) return camera.distance;
    const { width, height } = box(layer);
    const d = transformPoint(camera.view, transformPoint(world(layer, frame), middle ?? [(0.5 - layer.anchorX) * width, (0.5 - layer.anchorY) * height, 0]))[2];
    return Number.isFinite(d) ? d : camera.distance;
  };
  let sum = 0;
  let total = 0;
  for (const thing of focusOf(tl, scene)) {
    const w = evalTrack(thing.weight, frame, 0);
    if (w === 0) continue;
    sum += w * distance(thing);
    total += w;
  }
  // The weights add up to 1 all through a step, also of an easing that shoots past its end.
  const focus = Math.abs(total) > 1e-6 ? sum / total : camera.distance;
  return { strength, focus: Math.max(1, focus) };
}

/**
 * The same inside a picture that keeps the depth of what is in it. `plane` maps the picture's own coordinates to what is
 * around it. Its third axis is as much longer as the group is farther away than where things are seen as large as they
 * are, and distances in the picture are as much shorter; the others say how large one of its pixels is there.
 */
export function defocusInside({ strength, focus }: Defocus, plane: Mat4): Defocus {
  const deep = Math.hypot(plane[8]!, plane[9]!, plane[10]!);
  const size = Math.hypot(plane[0]!, plane[1]!, plane[2]!);
  return { strength: (strength * deep) / size, focus: focus / deep };
}
