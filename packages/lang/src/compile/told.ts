/**
 * What a ready-made move comes to, in words: for `vs explain`, which shows a
 * move as the lines that it stands for, and for the storyboard, which has a line
 * under a panel for what comes and goes.
 *
 * It is worked out from the tracks that the move has written, so that it cannot
 * say anything else than what is drawn.
 */
import { plainNumber } from "../fmt.js";
import { EASINGS } from "../timeline/easing.js";
import type { EaseSpec, Tracks } from "../timeline/ir.js";
import type { MoveName, MoveOutput } from "./moves.js";
import { EPS } from "./times.js";

const show = (n: number): string => plainNumber(Math.round(n * 1000) / 1000 + 0);
const px = (n: number): string => `${show(n)}px`;
const deg = (n: number): string => `${show(n)}deg`;
const percent = (n: number): string => `${show(n * 100)}%`;
/** `a frame`, `2.5 frames`. */
export const framesOf = (n: number): string => (show(n) === "1" ? "a frame" : `${show(n)} frames`);

/** The property that an offset is added to, by its tracks. */
const ADDS: readonly (readonly [what: string, tracks: readonly string[], write: (n: number) => string, rest: number])[] = [
  ["pos", ["dx", "dy"], px, 0], ["scale", ["dScale"], percent, 1], ["rotate", ["dRotate"], deg, 0], ["tilt", ["dTiltX", "dTiltY"], deg, 0],
  ["blur", ["dBlur"], px, 0], ["opacity", ["dOpacity"], percent, 1], ["trim", ["trimStart", "trimEnd"], percent, 0],
];

/** An easing as it would be written. */
function easeWords(ease: EaseSpec | undefined): string {
  if (ease === undefined) return "linear";
  if (ease.kind === "steps") return `steps(${ease.n})`;
  const same = (other: EaseSpec): boolean => JSON.stringify(other) === JSON.stringify(ease)
    || (ease.kind === "bezier" && other.kind === "bezier" && other.p.every((v, i) => Math.abs(v - ease.p[i]!) < 1e-9));
  const name = Object.keys(EASINGS).find((known) => same(EASINGS[known]!));
  if (name !== undefined) return name;
  return ease.kind === "bezier" ? `bezier(${ease.p.map(show).join(", ")})` : ease.kind === "spring" ? `spring(${show(ease.damping / (2 * Math.sqrt(ease.stiffness * ease.mass)))})` : ease.kind === "fn" ? ease.name : "none";
}

/** The lines that the tracks of a move stand for. `from` is when it begins: what begins later says so. */
function linesOf(tracks: Tracks, from: number): string[] {
  return ADDS.flatMap(([what, names, write, rest]) => {
    const own = names.map((name) => tracks[name]);
    const moving = own.find((track) => track !== undefined && track.keys.length > 1 && track.keys.at(-1)!.ease?.kind !== "hold");
    if (moving === undefined) return [];
    const [first, last] = [moving.keys[0]!, moving.keys.at(-1)!];
    // Without a track the end of an outline is where the outline ends.
    const at = (end: 0 | -1): string => own.map((track, i) => write(track === undefined ? (names[i] === "trimEnd" ? 1 : rest) : track.keys.at(end)!.v)).join(" ");
    const later = first.f - from;
    return [`${what} ${at(0)} -> ${at(-1)} ease ${easeWords(last.ease)} over ${show(last.f - first.f)}f${later > EPS ? ` at ${show(later)}f` : ""}`];
  });
}

/** What a move does to one thing, from the frame `from` on. `color` is that of its block as it is written, `angle` where its edge goes. */
export function moveWords(name: MoveName, way: "in" | "out", { tracks, over }: MoveOutput, from: number, to: number, color: string, angle: number): string {
  const middle = framesOf((to - from) / 2);
  const where = angle === 0 ? "to the right" : `at ${deg(angle)}`;
  switch (name) {
    case "cover":
      return way === "in" ? `a block of ${color} grows over it from the left, it is there after ${middle}, and the block leaves to the right` : `a block of ${color} comes over it from the right, it is gone after ${middle}, and the block leaves to the left`;
    case "uncover":
      return way === "in" ? `a block of ${color} is over it and narrows to the right, where it stands for a moment like a cursor` : `a block of ${color} grows over it from its right side like a cursor that is drawn out, and all of it is gone`;
    case "wipe":
      return `an edge that goes ${where} ${way === "in" ? "uncovers it" : "takes it away"}`;
    case "draw": {
      // With an outline laid over it, what the layer itself does is what its fill does.
      return over.length === 0 ? linesOf(tracks, from).join("; ") : `its outline: ${linesOf(over[0]!.tracks, from).join("; ")}; its fill: ${linesOf(tracks, from).join("; ")}`;
    }
    default:
      return linesOf(tracks, from).join("; ");
  }
}

/** How the others among some units come, by how much later than the first of them each begins. `alike`: whether they do the same. */
export function othersWords(name: MoveName | null, delays: readonly number[], alike: boolean): string | undefined {
  if (delays.length < 2) return undefined;
  const does = name === "scatter" ? "come from sides of their own" : alike ? "do the same" : "do it in their own way";
  const steps = delays.slice(1).map((delay, i) => delay - delays[i]!);
  const [step] = steps as [number, ...number[]];
  const even = steps.every((other) => Math.abs(other - step) < 1e-3);
  if (even && Math.abs(step) < EPS) return `the others ${does}, at the same time`;
  if (even) return `the others ${does}, each ${framesOf(Math.abs(step))} ${step > 0 ? "after" : "before"} the one in front of it`;
  const beside = (delay: number): string => (Math.abs(delay) < EPS ? "together with this one" : `${framesOf(Math.abs(delay))} ${delay < 0 ? "before" : "after"} it`);
  const [least, most] = [delays.reduce((a, b) => Math.min(a, b)), delays.reduce((a, b) => Math.max(a, b))];
  return `the others ${does}, the first ${beside(least)} and the last ${beside(most)}`;
}
