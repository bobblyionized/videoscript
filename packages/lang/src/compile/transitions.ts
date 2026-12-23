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
  /** How much there is to see in one of so many steps whose middle is at `t` of the time. When the frames cannot be shared out evenly, those with the most are there for one more. */
  weight?: (t: number, steps: number) => number;
  /** Its number, if it has one, when that is not said. */
  value?: number;
  /** Into how many rows it cuts the frame, when that is not said. */
  rows?: number;
}

/** The steps of a `scramble`, by the share of its time that is over in the middle of one: from the first of these on it is cut up the wildest, and from the second on it lands. The step before that is the torn one. */
export const SCRAMBLE = { wild: 0.3, lands: 0.65 } as const;

/** The wild pictures have the most to look at, the earlier the more, and those that land the next most. The torn one is only a flash. */
function scrambled(t: number, steps: number): number {
  if (t >= SCRAMBLE.lands) return 0.95 - 3 * Math.abs(t - 0.79);
  if (steps > 3 && t + 1 / steps >= SCRAMBLE.lands) return -1;
  return t >= SCRAMBLE.wild ? 1 - 2 * Math.abs(t - 0.375) : t;
}

export const TRANSITIONS: Record<TransitionKind, TransitionSpec> = {
  fade: { takes: null, seconds: 12 / 60, ease: "soft" },
  blur: { takes: "length", seconds: 16 / 60, ease: "linear", value: 40 },
  wipe: { takes: "angle", seconds: 12 / 60, ease: "pro", value: 0 },
  zoom: { takes: null, seconds: 16 / 60, ease: "pro" },
  glow: { takes: "color", seconds: 6 / 60, ease: "linear" },
  scramble: { takes: "angle", seconds: 36 / 60, ease: "linear", step: 3 / 60, weight: scrambled, value: 180, rows: 8 },
  blocks: { takes: "colors", seconds: 14 / 60, ease: "linear", step: 2 / 60 },
};

/** The transition of a name; undefined for any other word. */
export const transitionOf = (name: string): TransitionSpec | undefined => (Object.hasOwn(TRANSITIONS, name) ? TRANSITIONS[name as TransitionKind] : undefined);

/** So many colours one has at most, and a `scramble` so many rows. */
export const MOST_COLORS = 8;
export const MOST_ROWS = 100;
