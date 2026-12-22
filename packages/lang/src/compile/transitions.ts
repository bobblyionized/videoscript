/**
 * The ways from one scene to the next: what each of them takes, and what holds
 * when nothing is said. How they look is for the engine (transitions.ts there),
 * and how far one is on a frame for the recipe.
 */
import type { TransitionKind } from "../timeline/ir.js";

export const TRANSITION_NAMES = ["fade", "blur", "wipe", "zoom", "glow", "scramble", "blocks"] as const satisfies readonly TransitionKind[];

export interface TransitionSpec {
  /** What stands behind the name, before how long it takes: colours have to be there, and a number need not be. */
  takes: "color" | "colors" | "angle" | "length" | null;
  /** How long it takes when nothing is said, in seconds. */
  seconds: number;
  ease: string;
  /** How long each of its steps is, in seconds, for one that goes in steps like something cut and put down by hand. */
  step?: number;
  /** Its number, if it has one, when that is not said. */
  value?: number;
}

export const TRANSITIONS: Record<TransitionKind, TransitionSpec> = {
  fade: { takes: null, seconds: 12 / 60, ease: "soft" },
  blur: { takes: "length", seconds: 16 / 60, ease: "linear", value: 40 },
  wipe: { takes: "angle", seconds: 12 / 60, ease: "pro", value: 0 },
  zoom: { takes: null, seconds: 16 / 60, ease: "pro" },
  glow: { takes: "color", seconds: 6 / 60, ease: "linear" },
  scramble: { takes: null, seconds: 36 / 60, ease: "linear", step: 3 / 60, value: 8 },
  blocks: { takes: "colors", seconds: 14 / 60, ease: "linear", step: 2 / 60 },
};

/** The transition of a name; undefined for any other word. */
export const transitionOf = (name: string): TransitionSpec | undefined => (Object.hasOwn(TRANSITIONS, name) ? TRANSITIONS[name as TransitionKind] : undefined);

/** So many colours one has at most, and a `scramble` so many rows. */
export const MOST_COLORS = 8;
export const MOST_ROWS = 100;
