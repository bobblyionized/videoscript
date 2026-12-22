/** How far one scene has taken over from the one before it, on a frame that they share. */
import { TRANSITIONS } from "../compile/transitions.js";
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
  /** `blur` its radius in pixels, `wipe` its angle in degrees, `scramble` how many rows it has. */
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
  const { step } = TRANSITIONS[kind];
  return {
    kind, progress, eased: wayAt(progress), pace: (wayAt(progress + half) - wayAt(progress - half)) * tl.fps,
    // Two at least, and none that has no frame.
    steps: step === undefined ? 0 : Math.min(length, Math.max(2, Math.round(length / (step * tl.fps)))),
    values, colors: colors.map(meaningAt(tl, scene, frame)), seed,
  };
}
