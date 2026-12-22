/**
 * The finish: what is done to a whole frame in the end. It is one pass, from the
 * frame's target to the canvas. While two scenes are seen at once it is also
 * done to each of them by itself, as far as they differ (see "scenes.ts").
 */
import type { FinishDraw } from "@videoscript/lang";
import type { Numbers, Onto, Passes, Stage } from "./passes.js";
import { sketchReach } from "./picture.js";
import type { Quality } from "./renderer.js";
import { FINISH_FRAG, FINISH_OVER_FRAG } from "./shaders/finish.frag.js";

/** Exposure beyond this many stops either way changes nothing more: the picture is already white or black. */
const MAX_STOPS = 16;

const finite = (v: number, fallback: number): number => (Number.isFinite(v) ? v : fallback);
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The finish pass's inputs: a recipe's finish values made safe to hand to a shader. */
export interface FinishUniforms {
  /** RGB split in output pixels. */
  split: number;
  /** Exposure as a multiplier. */
  gain: number;
  temperature: number;
  contrast: number;
  saturation: number;
  vignette: number;
  /** Flash colour, then its amount. */
  flash: [number, number, number, number];
  /** 0 when the quality has no grain. */
  grain: number;
  /** An unsigned 32-bit whole number. */
  seed: number;
}

/**
 * Turns a recipe's finish values into shader inputs. Every value is clamped to
 * the range the shader is written for, and one that is not a number falls back
 * to its neutral value, so a bad track can spoil a look but never a frame.
 *
 * `pxScale` is output pixels per frame pixel: lengths in the recipe are in
 * frame pixels.
 */
export function finishUniforms(finish: FinishDraw, quality: Quality, pxScale: number): FinishUniforms {
  const scale = Number.isFinite(pxScale) && pxScale > 0 ? pxScale : 1;
  return {
    split: finite(finish.rgbsplit, 0) * scale,
    gain: Math.pow(2, clamp(finite(finish.exposure, 0), -MAX_STOPS, MAX_STOPS)),
    temperature: clamp(finite(finish.temperature, 0), -1, 1),
    contrast: Math.max(0, finite(finish.contrast, 1)),
    saturation: Math.max(0, finite(finish.saturation, 1)),
    vignette: clamp(finite(finish.vignette, 0), 0, 1),
    flash: [
      clamp(finite(finish.flashColor[0], 1), 0, 1),
      clamp(finite(finish.flashColor[1], 1), 0, 1),
      clamp(finite(finish.flashColor[2], 1), 0, 1),
      clamp(finite(finish.flash, 0), 0, 1),
    ],
    grain: quality.grain ? clamp(finite(finish.grain, 0), 0, 1) : 0,
    seed: Math.round(finite(finish.seed, 0)) >>> 0,
  };
}

/** The steps that a scene can have to itself. */
const ownSteps = ({ split, gain, temperature, contrast, saturation, vignette }: FinishUniforms): Numbers =>
  ({ uSplit: split, uGain: gain, uTemperature: temperature, uContrast: contrast, uSaturation: saturation, uVignette: vignette });

/** Draws a frame with its finish. The last of the passes of every frame: it is here that the storyboard gets its pencil. */
export function drawFinish(passes: Passes, frame: Stage, onto: Onto, finish: FinishDraw, quality: Quality, pxScale: number): void {
  const u = finishUniforms(finish, quality, pxScale);
  passes.draw("finish", FINISH_FRAG, onto, { Scene: frame }, {
    ...ownSteps(u), uFlash: u.flash, uGrain: u.grain, uSeed: u.seed, uSketch: quality.look === "sketch" ? sketchReach(onto.width) : 0,
  });
}

/** What of a scene's own steps is done to its picture: on the storyboard the split and the vignette are left out, as they are at the end. */
function stepsOf(finish: FinishDraw, quality: Quality, pxScale: number): Numbers {
  const steps = ownSteps(finishUniforms(finish, quality, pxScale));
  return quality.look === "sketch" ? { ...steps, uSplit: 0, uVignette: 0 } : steps;
}

/** Does to a picture of the whole frame what one of two scenes has to itself. */
export function drawOwnFinish(passes: Passes, picture: Stage, onto: Onto, finish: FinishDraw, quality: Quality, pxScale: number): void {
  passes.draw("finish", FINISH_FRAG, onto, { Scene: picture }, { ...stepsOf(finish, quality, pxScale), uFlash: [1, 1, 1, 0], uGrain: 0, uSeed: 0, uSketch: 0 });
}

/** The same for a picture that is clear where it has nothing, laid over another one. */
export function drawFinishOver(passes: Passes, over: Stage, under: Stage, onto: Onto, finish: FinishDraw, quality: Quality, pxScale: number): void {
  passes.draw("finish over", FINISH_OVER_FRAG, onto, { Over: over, Under: under }, stepsOf(finish, quality, pxScale));
}
