/**
 * Arithmetic on numbers with units.
 *
 * `50% - 40px` has no single number until it is known what it is half of, so a
 * number here is a sum of parts, one for each unit, and stays one: the parts
 * are converted where the value is used. What cannot be worked out is thrown
 * as a `Problem`, which `evaluate` reports.
 */
import type { NumValue, Span, Unit, Value } from "../syntax/ast.js";
import { isPattern } from "../compile/patterns.js";
import { MAX_NUMBER } from "../syntax/lexer.js";
import { plainNumber } from "../fmt.js";

/** Why a calculation has no result. `span` is where that is, if it is not the whole of it. */
export class Problem {
  constructor(
    readonly message: string,
    readonly code = "E214",
    readonly span?: Span,
    readonly extra?: { suggestion?: string },
  ) {}
}

export interface Part {
  value: number;
  unit: Unit;
}

/** What a unit measures. Two units can be added when some place in the language takes both. */
type Measure = "length" | "time" | "angle" | "gain" | "rate" | "plain";
const MEASURES: Readonly<Record<Unit, Measure>> = {
  "": "plain", "%": "length", px: "length", deg: "angle", db: "gain", s: "time", ms: "time", f: "time", b: "time", bar: "time", fps: "rate",
};
const MEASURE_NAMES: Readonly<Record<Measure, string>> = { length: "a length", time: "a time", angle: "an angle", gain: "a gain", rate: "a rate", plain: "a plain number" };

/**
 * A number without what binary arithmetic adds to it: `0.7 / 0.1` is 7, not
 * 6.999999999999999, so that `floor` of it is 7 too. Twelve digits are more
 * than anything here is given with, and fewer than the noise reaches.
 */
export function clean(n: number): number {
  if (Number.isInteger(n) && Math.abs(n) <= MAX_NUMBER) return n === 0 ? 0 : n;
  if (!(Math.abs(n) <= MAX_NUMBER)) throw new Problem(`a calculation comes to a number that is too large: a number goes up to ${MAX_NUMBER}`, "E209");
  return Math.abs(n) < 1e-9 ? 0 : Number(n.toPrecision(12));
}

export const partsOf = (v: NumValue): Part[] => (v.more === undefined ? [{ value: v.value, unit: v.unit }] : [{ value: v.value, unit: v.unit }, ...v.more]);

export function sumOf(parts: readonly Part[], span: Span): NumValue {
  const [first = { value: 0, unit: "" as const }, ...more] = parts;
  const v: NumValue = { kind: "num", value: first.value, unit: first.unit, span };
  if (more.length > 0) v.more = more;
  return v;
}

/** A number as it could be written: `50% - 40px`. */
export function sumText(v: NumValue): string {
  return partsOf(v).map((p, i) => (i === 0 ? plainNumber(p.value) : ` ${p.value < 0 ? "-" : "+"} ${plainNumber(Math.abs(p.value))}`) + p.unit).join("");
}

/** What a value is called in a message about a calculation it is in. */
export function named(v: Value): string {
  switch (v.kind) {
    case "num":
      return sumText(v);
    case "str":
      return "a text";
    case "color": case "mix":
      return "a colour";
    case "ident":
      return `"${v.name}"`;
    case "paint":
      return isPattern(v.paint) ? "a pattern" : "a gradient";
    case "size":
      return "a frame size";
    case "fps":
      return "a frame rate";
    case "mpos":
      return "a place in the music";
    default:
      return "this";
  }
}

const measureName = (v: NumValue): string => (v.more === undefined && v.unit === "%" ? "a percent" : MEASURE_NAMES[measure(v)]);

const measure = (v: NumValue): Measure => {
  for (const p of partsOf(v)) if (p.unit !== "") return MEASURES[p.unit];
  return "plain";
};

export const scale = (v: NumValue, by: number): NumValue => {
  const out: NumValue = { ...v, value: clean(v.value * by) };
  if (v.more !== undefined) out.more = v.more.map((p) => ({ value: clean(p.value * by), unit: p.unit }));
  return out;
};

/** A length of time, or a bare zero, which is one too. */
export const isTime = (v: NumValue): boolean => measure(v) === "time" || isZero(v);
const isZero = (v: NumValue): boolean => v.value === 0 && v.more === undefined;

/** `a + b * by`. A bare zero is nothing in every unit. */
export function add(a: NumValue, b: NumValue, by = 1): NumValue {
  if (a.unit === "" && isZero(a)) return scale({ ...b, span: a.span }, by);
  if (b.unit === "" && isZero(b)) return a;
  const [x, y] = [measure(a), measure(b)];
  if (x !== y && ((x !== "plain" && y !== "plain") || x === "time" || y === "time")) {
    const [plain, time] = x === "plain" ? [a, b] : [b, a];
    const hint = (x === "time" && y === "plain") || (y === "time" && x === "plain")
      ? `: give ${sumText(plain)} a unit too, such as ${sumText(plain)}${time.unit === "" ? "f" : time.unit}` : "";
    throw new Problem(`${sumText(a)} is ${measureName(a)} and ${sumText(b)} is ${measureName(b)}, and those cannot be added${hint}`);
  }
  if (a.more === undefined && b.more === undefined && a.unit === b.unit) return { ...a, value: clean(a.value + b.value * by) };
  const parts = partsOf(a).map((p) => ({ ...p }));
  for (const p of partsOf(b)) {
    const same = parts.find((q) => q.unit === p.unit);
    if (same === undefined) parts.push({ value: clean(p.value * by), unit: p.unit });
    else same.value = clean(same.value + p.value * by);
  }
  // A part that has come to nothing is gone, so that `50% + 5px - 5px` is 50% again.
  const left = parts.filter((p) => p.value !== 0);
  return sumOf(left.length > 0 ? left : parts.slice(0, 1), a.span);
}

/** The number of a value that has to be a plain one; undefined when it is not. */
export const bare = (v: Value): number | undefined => (v.kind === "num" && v.unit === "" && v.more === undefined ? v.value : undefined);

/** The place of what a calculation has made, which is written nowhere. */
export const NOWHERE: Span = { line: 1, col: 1, endLine: 1, endCol: 1 };

/** A share, from a percent or a ratio: `35%` is 0.35. */
export const ratio = (v: Value): number | undefined => (v.kind === "num" && v.more === undefined && (v.unit === "" || v.unit === "%") ? clean(v.unit === "%" ? v.value / 100 : v.value) : undefined);

/**
 * Two numbers as they can be compared: in one unit. A bare zero can be compared
 * with anything. Two lengths can be a pixel and a percent of a frame nobody
 * here knows, and then they cannot.
 */
export function comparable(a: NumValue, b: NumValue): [number, number] {
  if (a.more === undefined && b.more === undefined) {
    if (a.unit === b.unit || (a.unit === "" && a.value === 0) || (b.unit === "" && b.value === 0)) return [a.value, b.value];
    const seconds = (v: NumValue): number | undefined => (v.unit === "s" ? v.value : v.unit === "ms" ? v.value / 1000 : undefined);
    const beats = (v: NumValue): number | undefined => (v.unit === "b" ? v.value : v.unit === "bar" ? v.value * 4 : undefined);
    for (const to of [seconds, beats]) {
      const [x, y] = [to(a), to(b)];
      if (x !== undefined && y !== undefined) return [clean(x), clean(y)];
    }
  }
  throw new Problem(`${sumText(a)} and ${sumText(b)} cannot be compared: write both in one unit`);
}
