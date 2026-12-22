/**
 * Units: what a number written in a `.vs` file stands for.
 *
 * Everything here is arithmetic on values the parser has already read; nothing
 * reports a diagnostic. A function that can fail says how, and the compiler
 * decides which code and which words that deserves.
 *
 * Time is counted in frames throughout, and a frame count may be fractional:
 * `250ms` at 30 fps is 7.5 frames. Only what appears, goes or jumps is rounded
 * to a whole frame, and the compiler does that.
 */
import type { Unit } from "../syntax/ast.js";
import type { RGBA } from "../timeline/ir.js";

/** A tempo. `offset` is where bar 1, beat 1 falls, in seconds from the start of the piece. */
export interface Tempo {
  bpm: number;
  offset: number;
}

/** What turns a written time into frames. */
export interface TimeBase {
  fps: number;
  tempo: Tempo | null;
}

/** The language has one time signature: four beats to the bar, four sixteenths to the beat. */
export const BEATS_PER_BAR = 4;
export const SIXTEENTHS_PER_BEAT = 4;

/**
 * Rounds a number to a millionth, which removes the noise binary arithmetic
 * leaves behind (`0.1 * 30` is `3.0000000000000004`) and keeps every fraction
 * anyone writes on purpose. Frames and pixels go through this before they are
 * compared or written to a timeline, so that the same script always gives the
 * same keys and a key meant for frame 3 is on frame 3.
 */
export function tidy(n: number): number {
  const scaled = n * 1e6;
  // A number too large to scale has no millionths to round, and must not come back as Infinity.
  if (!Number.isFinite(scaled)) return n;
  const rounded = Math.round(scaled) / 1e6;
  // Not "-0": it prints, and compares in tests, differently from 0.
  return rounded === 0 ? 0 : rounded;
}

/** Why a number is not a time: it has another unit, or it is in beats and there is no tempo. */
export type TimeProblem = "unit" | "tempo";

/**
 * The length of a duration in frames. A duration in beats ignores the tempo's
 * offset: it is a length, not a place. A bare `0` is accepted, since zero is
 * the same time in every unit.
 */
export function durationFrames(value: number, unit: Unit, base: TimeBase): number | TimeProblem {
  switch (unit) {
    case "s":
      return value * base.fps;
    case "ms":
      return (value * base.fps) / 1000;
    case "f":
      return value;
    case "b":
    case "bar": {
      if (base.tempo === null) return "tempo";
      const beats = unit === "bar" ? value * BEATS_PER_BAR : value;
      return (beats * 60 * base.fps) / base.tempo.bpm;
    }
    case "":
      return value === 0 ? 0 : "unit";
    default:
      return "unit";
  }
}

/**
 * The frame a musical position falls on, from the start of the piece:
 * `offset + beats * 60 / bpm` seconds. Bars, beats and sixteenths count from 1.
 * `"range"` means the position does not exist (bar 0, beat 5); `"tempo"` that
 * it does, and there is no tempo to place it with.
 */
export function positionFrames(pos: { bar: number; beat: number; sixteenth?: number }, base: TimeBase): number | "tempo" | "range" {
  const sixteenth = pos.sixteenth ?? 1;
  // Asked first: a position that does not exist is wrong whatever the tempo, and one problem is enough for one position.
  if (!(pos.bar >= 1) || !(pos.beat >= 1 && pos.beat <= BEATS_PER_BAR) || !(sixteenth >= 1 && sixteenth <= SIXTEENTHS_PER_BEAT)) return "range";
  if (base.tempo === null) return "tempo";
  const beats = (pos.bar - 1) * BEATS_PER_BAR + (pos.beat - 1) + (sixteenth - 1) / SIXTEENTHS_PER_BEAT;
  return base.tempo.offset * base.fps + (beats * 60 * base.fps) / base.tempo.bpm;
}

/**
 * What a place in the grammar takes when it takes a number:
 *   percent   `108%`, or a bare ratio (`1.08`)
 *   length    pixels, written `40px` or bare
 *   lengthX   a length, or a percent of the frame's width
 *   lengthY   a length, or a percent of the frame's height
 *   angle     degrees, written `15deg` or bare
 *   number    a bare number
 *   gain      decibels, written `-6db` or bare
 *   rate      times a second, written `12fps` or bare
 */
export type NumberKind = "percent" | "length" | "lengthX" | "lengthY" | "angle" | "number" | "gain" | "rate";

/**
 * A hundredth of a number, taken in decimal: `33.3` gives exactly the number
 * `0.333` is read as, where `33.3 / 100` gives `0.33299999999999996`. A percent
 * and the ratio it stands for must compile to the same number, so that `vs fmt`
 * can rewrite one as the other without changing the piece.
 */
export function hundredth(value: number): number {
  if (!Number.isFinite(value)) return value / 100;
  const text = String(value);
  const exp = /^(.*)e([+-]\d+)$/.exec(text);
  const shifted = Number(exp ? `${exp[1]}e${Number(exp[2]) - 2}` : `${text}e-2`);
  return Number.isFinite(shifted) ? shifted : value / 100;
}

/**
 * The number a value with this unit stands for where a `kind` is expected:
 * a ratio for a percent, output pixels for a length. `undefined` when the unit
 * has no place there.
 */
export function convert(value: number, unit: Unit, kind: NumberKind, frame: { width: number; height: number }): number | undefined {
  switch (kind) {
    case "percent":
      return unit === "%" ? hundredth(value) : unit === "" ? value : undefined;
    case "length":
      return unit === "px" || unit === "" ? value : undefined;
    case "lengthX":
    case "lengthY":
      if (unit === "px" || unit === "") return value;
      // Multiplied before it is divided, so that 50% of 1080 is exactly 540.
      return unit === "%" ? tidy((value * (kind === "lengthX" ? frame.width : frame.height)) / 100) : undefined;
    case "angle":
      return unit === "deg" || unit === "" ? value : undefined;
    case "number":
      return unit === "" ? value : undefined;
    case "gain":
      return unit === "db" || unit === "" ? value : undefined;
    case "rate":
      return unit === "fps" || unit === "" ? value : undefined;
  }
}

/** How a kind is named in a message that says what a place takes. */
export function describeKind(kind: NumberKind): string {
  switch (kind) {
    case "percent":
      return 'a percent ("50%") or a ratio ("0.5")';
    case "length":
      return "pixels";
    case "lengthX":
      return "pixels or a percent of the frame's width";
    case "lengthY":
      return "pixels or a percent of the frame's height";
    case "angle":
      return "degrees";
    case "number":
      return "a plain number";
    case "gain":
      return "decibels";
    case "rate":
      return 'a rate ("12fps")';
  }
}

/** The colours that have a name without a palette. */
export const COLOR_NAMES: Readonly<Record<string, RGBA>> = {
  white: [1, 1, 1, 1],
  black: [0, 0, 0, 1],
  red: [1, 0, 0, 1],
  green: [0, 1, 0, 1],
  blue: [0, 0, 1, 1],
  yellow: [1, 1, 0, 1],
  cyan: [0, 1, 1, 1],
  magenta: [1, 0, 1, 1],
};

/** A built-in colour by name. Each call gives a new array, so a timeline never shares one with this table or with another timeline. */
export function namedColor(name: string): RGBA | undefined {
  const color = Object.hasOwn(COLOR_NAMES, name) ? COLOR_NAMES[name] : undefined;
  return color === undefined ? undefined : [color[0], color[1], color[2], color[3]];
}

/** A colour as the language writes it: `#rrggbb`, or `#rrggbbaa` when it is not opaque. */
export function hexOf(color: RGBA): string {
  const byte = (v: number): string => Math.round(Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0)) * 255).toString(16).padStart(2, "0");
  const alpha = byte(color[3]);
  return `#${byte(color[0])}${byte(color[1])}${byte(color[2])}${alpha === "ff" ? "" : alpha}`;
}

/** A colour from the 3, 6 or 8 hex digits after a `#`; `undefined` for anything else. */
export function hexColor(hex: string): RGBA | undefined {
  if (!/^[0-9a-fA-F]+$/.test(hex)) return undefined;
  const byte = (i: number): number => parseInt(hex.slice(i, i + 2), 16) / 255;
  const nibble = (i: number): number => (parseInt(hex[i]!, 16) * 17) / 255;
  if (hex.length === 3) return [nibble(0), nibble(1), nibble(2), 1];
  if (hex.length === 6) return [byte(0), byte(2), byte(4), 1];
  if (hex.length === 8) return [byte(0), byte(2), byte(4), byte(6)];
  return undefined;
}
