/**
 * The finish of a frame: what is done to the whole picture, last of all.
 *
 * While two scenes are seen at once there may be two of them. What is the same
 * in both is done once, to the frame that the two have become. What differs is
 * done to each scene's picture before that. The steps of a finish are done one
 * after the other, so everything before the last one that differs goes with it.
 */
import type { Tracks } from "./ir.js";
import { evalTrack } from "./tracks.js";

export interface FinishDraw {
  exposure: number;
  contrast: number;
  saturation: number;
  temperature: number;
  vignette: number;
  grain: number;
  rgbsplit: number;
  flash: number;
  /** White when there is no flash, whatever the tracks say, so that a frame without one is the same for every colour. */
  flashColor: [number, number, number];
  seed: number;
}

/** The finishes of a frame that two scenes share, as far as they differ: that of the scene before, that of the next one, and what is done to what lies over both. */
export interface Apart {
  picture: FinishDraw;
  next: FinishDraw;
  over: FinishDraw;
}

/** One that leaves the picture as it is. */
const PLAIN: FinishDraw = { exposure: 0, contrast: 1, saturation: 1, temperature: 0, vignette: 0, grain: 0, rgbsplit: 0, flash: 0, flashColor: [1, 1, 1], seed: 0 };

/**
 * Its steps that a scene can have to itself, in the order they are done in. After them come a flash, which is the piece's
 * wherever it is written, and the grain, which is on the film and not in the picture.
 */
const STEPS = ["rgbsplit", "exposure", "temperature", "contrast", "saturation", "vignette"] as const satisfies readonly (keyof FinishDraw)[];

/** What the tracks of a finish say on a frame. */
export function finishAt(f: Tracks, frame: number): FinishDraw {
  const value = (name: Exclude<keyof FinishDraw, "flashColor" | "seed">): number => evalTrack(f[name], frame, PLAIN[name]);
  const flash = value("flash");
  return {
    exposure: value("exposure"), contrast: value("contrast"), saturation: value("saturation"), temperature: value("temperature"),
    vignette: value("vignette"), grain: value("grain"), rgbsplit: value("rgbsplit"), flash,
    flashColor: flash === 0 ? [1, 1, 1] : [evalTrack(f.flashR, frame, 1), evalTrack(f.flashG, frame, 1), evalTrack(f.flashB, frame, 1)],
    seed: frame,
  };
}

/** How many steps have to be done to each of two pictures by itself: as many as there are up to the last one that differs. */
export const stepsApart = (a: FinishDraw, b: FinishDraw): number => STEPS.reduce((last, name, i) => (a[name] === b[name] ? last : i + 1), 0);

/** A finish of these steps and nothing else, each as strong as `of` says. */
function only(steps: readonly (typeof STEPS)[number][], of: (name: (typeof STEPS)[number]) => number): FinishDraw {
  const out = { ...PLAIN };
  for (const name of steps) out[name] = of(name);
  return out;
}

const between = (a: number, b: number, share: number): number => a + (b - a) * share;

/**
 * What is done to a frame that two scenes share, `share` of the way from the one to the other, when the first `own` steps
 * are each scene's own: to each of them, null when there are none, and to the whole.
 */
export function sharedFinish(a: FinishDraw, b: FinishDraw, own: number, share: number): { apart: Apart | null; finish: FinishDraw } {
  const [first, rest] = [STEPS.slice(0, own), STEPS.slice(own)];
  return {
    apart: own === 0 ? null : { picture: only(first, (name) => a[name]), next: only(first, (name) => b[name]), over: only(first, (name) => between(a[name], b[name], share)) },
    finish: { ...only(rest, (name) => b[name]), flash: b.flash, flashColor: b.flashColor, grain: between(a.grain, b.grain, share), seed: b.seed },
  };
}
