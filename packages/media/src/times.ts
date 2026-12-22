/**
 * Times as they are written on a command line or in a tool's arguments, and the
 * frames they are.
 */
import { nearest, type Timeline } from "@videoscript/lang";
import type { Video } from "./sheet.js";

/** A number as the language writes one. */
const NUMBER = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
const NAME = "[A-Za-z_][A-Za-z0-9_]*";
/**
 * A time, as the language writes one at the top level: a musical position, a
 * number with a unit, or a name (a mark, `end`, or `SCENE.start` and
 * `SCENE.end`), then perhaps a duration added or taken away.
 * Groups: 1 bar, 2 beat, 3 sixteenth; 4 number, 5 unit; 6 name, 7 edge; 8 sign, 9 number, 10 unit.
 */
const TIME = new RegExp(`^(?:(\\d+):(\\d+)(?:\\.(\\d+))?|([+-]?${NUMBER})([A-Za-z%]*)|(${NAME})(?:\\.(${NAME}))?)(?:([+-])(${NUMBER})([A-Za-z%]*))?$`);

const BEATS_PER_BAR = 4;
const SIXTEENTHS_PER_BEAT = 4;

/** A problem with a time, in words. */
export class TimeProblem extends Error {}

/** Removes the noise binary arithmetic leaves behind, as the compiler does: `0.1s` at 30 fps is frame 3, not 3.0000000000000004. */
function tidy(n: number): number {
  const scaled = n * 1e6;
  return Number.isFinite(scaled) ? Math.round(scaled) / 1e6 : n;
}

/**
 * The frame on screen at a time given on the command line. The time means what
 * it would mean at the top level of the script: a bare time counts from the
 * start of the piece, a length in beats does not count the tempo's offset and
 * a musical position does. The `@` in front may be left out.
 *
 * @throws TimeProblem when the text is not a time, or names what the timeline does not have.
 */
export function frameAt(tl: Timeline, written: string): number {
  const text = written.replace(/\s+/g, "").replace(/^@/, "");
  const shown = `"${written}"`;
  const m = TIME.exec(text);
  if (m === null) throw new TimeProblem(`${shown} is not a time: write @1.5s, @45f, @2b, @17:3, a mark, @SCENE.start or @SCENE.end, with +DUR or -DUR after it if need be`);

  /** A length of time in frames. `lead` is what stands before the number: the "@", or the sign of an amount added or taken away. */
  const length = (digits: string, unit: string, lead: string): number => {
    const part = `"${lead}${digits}${unit}"`;
    const value = Number(digits);
    switch (unit) {
      case "s":
        return value * tl.fps;
      case "ms":
        return (value * tl.fps) / 1000;
      case "f":
        return value;
      case "b":
      case "bar":
        if (tl.tempo === null) throw new TimeProblem(`${shown} is in beats, and the file has no tempo line`);
        return ((unit === "bar" ? value * BEATS_PER_BAR : value) * 60 * tl.fps) / tl.tempo.bpm;
      case "":
        if (value === 0) return 0;
        throw new TimeProblem(`${part} needs a unit: write ${lead}${digits}f for frames or ${lead}${digits}s for seconds`);
      case "%":
      case "px":
      case "deg":
      case "db":
        throw new TimeProblem(`${part} is not a time: a time is written in s, ms, f, b or bar`);
      default:
        throw new TimeProblem(`unknown unit "${unit}" (the units of time are s ms f b bar)`);
    }
  };

  let at: number;
  if (m[1] !== undefined) {
    const bar = Number(m[1]);
    const beat = Number(m[2]);
    const sixteenth = m[3] === undefined ? 1 : Number(m[3]);
    if (!(bar >= 1) || !(beat >= 1 && beat <= BEATS_PER_BAR) || !(sixteenth >= 1 && sixteenth <= SIXTEENTHS_PER_BEAT)) {
      throw new TimeProblem(`${shown} is not a position: bars, beats and sixteenths count from 1, with four beats to a bar and four sixteenths to a beat`);
    }
    if (tl.tempo === null) throw new TimeProblem(`${shown} is a musical position, and the file has no tempo line`);
    const beats = (bar - 1) * BEATS_PER_BAR + (beat - 1) + (sixteenth - 1) / SIXTEENTHS_PER_BEAT;
    at = tl.tempo.offset * tl.fps + (beats * 60 * tl.fps) / tl.tempo.bpm;
  } else if (m[4] !== undefined) {
    at = length(m[4], m[5] ?? "", "@");
  } else {
    const name = m[6]!;
    const edge = m[7];
    const scenes = tl.scenes.map((s) => s.name);
    const scene = tl.scenes.find((s) => s.name === name);
    if (edge !== undefined) {
      if (edge !== "start" && edge !== "end") throw new TimeProblem(`"${name}.${edge}" is not a time: an edge of a scene is written SCENE.start or SCENE.end`);
      if (scene === undefined) {
        if (name === "scene") throw new TimeProblem(`"scene" means the enclosing scene, and a time on the command line is in none: name the scene, as in @${scenes[0] ?? "NAME"}.${edge}`);
        const near = nearest(name, scenes);
        const known = scenes.length === 0 ? "the file has no scenes" : `the scenes are ${scenes.join(", ")}`;
        throw new TimeProblem(`unknown scene "${name}"${near === undefined ? "" : ` → did you mean "${near}.${edge}"?`}: ${known}`);
      }
      at = edge === "start" ? scene.start : scene.end;
    } else if (name === "end") at = tl.duration;
    else if (Object.hasOwn(tl.marks, name)) at = tl.marks[name]!;
    else if (scene !== undefined) throw new TimeProblem(`"${name}" is a scene: write @${name}.start or @${name}.end`);
    else {
      const marks = Object.keys(tl.marks);
      const near = nearest(name, marks);
      const known = marks.length === 0 ? "the file has no marks" : `the marks are ${marks.join(", ")}`;
      throw new TimeProblem(`unknown mark "${name}"${near === undefined ? "" : ` → did you mean "${near}"?`}: ${known}`);
    }
  }
  if (m[8] !== undefined) {
    const moved = length(m[9]!, m[10] ?? "", m[8]);
    at += m[8] === "-" ? -moved : moved;
  }
  // A time between two frames is in the earlier one: that is the frame on screen.
  return Math.floor(tidy(at));
}

/** A time in a video that has no script: frames, seconds or milliseconds from its start. */
const VIDEO_TIME = new RegExp(`^@?(${NUMBER})(f|s|ms)$`);

/** The frame on screen at a time of a video. */
export function frameIn(video: Video, written: string): number {
  const m = VIDEO_TIME.exec(written.replace(/\s+/g, ""));
  if (m === null) throw new TimeProblem(`"${written}" is not a time of a video: write 12f or 1.5s (the marks, scenes and beats of a piece are in its .vs file: name that)`);
  const value = Number(m[1]);
  return Math.floor(tidy(m[2] === "f" ? value : (value * video.fps) / (m[2] === "s" ? 1 : 1000)));
}

/** A length of time by itself. */
const LENGTH = new RegExp(`^(${NUMBER})(f|s|ms|b|bar)$`);

/**
 * How many frames a length of time takes. That need not be a whole number: a
 * beat at 128 BPM and 24 fps has 11.25. A video by itself has no `tempo`, and
 * so no beats.
 */
export function framesOf({ fps, tempo }: { fps: number; tempo?: Timeline["tempo"] }, written: string): number {
  const m = LENGTH.exec(written.replace(/\s+/g, ""));
  if (m === null) throw new TimeProblem(`"${written}" is not a length of time: write 1b for a beat, 1bar, 0.5s or 12f`);
  const value = Number(m[1]);
  if (m[2] === "f") return value;
  if (m[2] === "s" || m[2] === "ms") return tidy((value * fps) / (m[2] === "s" ? 1 : 1000));
  if (tempo === undefined) throw new TimeProblem(`"${written}" is in beats, and a video has no tempo: name its .vs file`);
  if (tempo === null) throw new TimeProblem(`"${written}" is in beats, and the file has no tempo line`);
  return tidy(((m[2] === "bar" ? value * BEATS_PER_BAR : value) * 60 * fps) / tempo.bpm);
}

/** The time of a frame, as the language writes it: `1.2s`. */
export const shownTime = ({ fps }: { fps: number }, frame: number): string => `${Number((frame / fps).toFixed(2))}s`;
