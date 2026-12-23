/** How far one scene has taken over from the one before it, on a frame that they share. */
import { TRANSITIONS, type TransitionSpec } from "../compile/transitions.js";
import { meaningAt } from "./color.js";
import { evalEase } from "./easing.js";
import type { RGBA, SceneInfo, Timeline, TransitionKind } from "./ir.js";

export interface TransitionDraw {
  kind: TransitionKind;
  /** How far it is in its time, taken in the middle of the frame: from 0, only the scene before, to 1, only the next one. */
  progress: number;
  /** How far it is on its way: the same after its easing. One that covers the frame in between comes and goes by it, so half of its time is half of its way. */
  eased: number;
  /** How much of its way it goes in a second, at this moment. */
  pace: number;
  /** How many steps it has, for one that goes in steps like something cut and put down by hand; 0 for the others. */
  steps: number;
  /** Where it is in them: 3.5 in the middle of the fourth. */
  step: number;
  /** `blur` its radius in pixels, `wipe` its angle in degrees, `scramble` how many rows it has and the way it runs: 180 degrees to the left, 0 to the right, 90 down, 270 up. */
  values: number[];
  colors: RGBA[];
  seed: number;
}

/** The transition into a scene, on a frame of it; null when it has none, or that is over. */
export function transitionAt(tl: Timeline, scene: SceneInfo, frame: number): TransitionDraw | null {
  const { transition, start } = scene;
  if (transition === null || frame < start || frame >= start + transition.length) return null;
  const { kind, length, ease, values, colors, seed } = transition;
  const wayAt = (t: number): number => (kind !== "blocks" ? evalEase(ease, t) : t < 0.5 ? evalEase(ease, 2 * t) / 2 : 0.5 + evalEase(ease, 2 * t - 1) / 2);
  const progress = (frame - start + 0.5) / length;
  const half = 0.5 / length;
  const { step, weight } = TRANSITIONS[kind];
  // Two at least, and none that has no frame.
  const steps = step === undefined ? 0 : Math.min(length, Math.max(2, Math.round(length / (step * tl.fps))));
  const eased = wayAt(progress);
  return {
    kind, progress, eased, pace: (wayAt(progress + half) - wayAt(progress - half)) * tl.fps,
    steps, step: steps === 0 ? 0 : stepAt(Math.min(1, Math.max(0, eased)), length, steps, weight), values, colors: colors.map(meaningAt(tl, scene, frame)), seed,
  };
}

/**
 * Where it is in its steps after so much of its way. Each has as many frames as
 * the others, and when that does not come out even, chance would decide which
 * of them are there for one more: at 24 frames a second it was a calm picture,
 * and the wildest flashed by. So those get them that have the most to be seen.
 */
function stepAt(eased: number, length: number, steps: number, weight: TransitionSpec["weight"]): number {
  const spare = length % steps;
  if (weight === undefined || spare === 0) return eased * steps;
  const longer = new Set(Array.from({ length: steps }, (_, k) => k).sort((a, b) => weight((b + 0.5) / steps, steps) - weight((a + 0.5) / steps, steps) || a - b).slice(0, spare));
  let left = eased * length;
  for (let k = 0; k < steps; k++) {
    const has = Math.floor(length / steps) + (longer.has(k) ? 1 : 0);
    if (left < has) return k + left / has;
    left -= has;
  }
  return steps;
}
