/**
 * The functions of a calculation: what each is called, how it is written, and
 * what it comes to.
 *
 * A function is given its values worked out. The three that look at some of
 * what is in their brackets and leave the rest (`if`, `pick`) or that draw a
 * number (`rand`) are run by evaluate.ts, which is why their `run` is missing
 * here.
 */
import { plainNumber } from "../fmt.js";
import type { ColorLike, NumValue, SolidValue, Value } from "../syntax/ast.js";
import type { FUNCTION_NAMES } from "../syntax/parse/expressions.js";
import { NOWHERE, Problem, add, bare, clean, comparable, named, ratio, scale, sumText } from "./sums.js";

export interface Fn {
  /** How it is written, for messages. */
  usage: string;
  /** The fewest and the most values it takes. */
  min: number;
  max: number;
  run?: (args: Value[]) => Value;
}

/** How many colours a mix may be made of, all in all: lets that mix each other would double it with every line. */
const MAX_COLOURS = 64;

const RADIANS = Math.PI / 180;

/** What takes the place of a number that is not one, in a message. */
function number(v: Value, fn: string): NumValue {
  if (v.kind === "num") return v;
  throw new Problem(`${fn}() takes numbers, and ${named(v)} is not one`);
}

/** A number with one unit or none. */
function single(v: Value, fn: string): NumValue {
  const n = number(v, fn);
  if (n.more === undefined) return n;
  throw new Problem(`${fn}() takes a number in one unit, and ${sumText(n)} has two`);
}

const each = (fn: string, f: (n: number) => number) => ([v]: Value[]): Value => {
  const n = single(v!, fn);
  return { ...n, value: clean(f(n.value)) };
};

const turn = (fn: string, f: (radians: number) => number) => ([v]: Value[]): Value => {
  const n = single(v!, fn);
  if (n.unit !== "" && n.unit !== "deg") throw new Problem(`${fn}() takes degrees, not ${sumText(n)}`);
  return { ...n, value: clean(f(n.value * RADIANS)), unit: "" };
};

const best = (fn: string, better: (a: number, b: number) => boolean) => (args: Value[]): Value =>
  args.map((v) => number(v, fn)).reduce((a, b) => {
    const [x, y] = comparable(a, b);
    return better(y, x) ? b : a;
  });

const least = (fn: string) => best(fn, (a, b) => a < b);
const most = (fn: string) => best(fn, (a, b) => a > b);

function mod([a, b]: Value[]): Value {
  const [n, by] = [single(a!, "mod"), single(b!, "mod")];
  if (by.value === 0) throw new Problem("mod() takes the rest of a division, and nothing can be divided by zero");
  const [x, y] = by.unit === "" ? [n.value, by.value] : comparable(n, by);
  return { ...n, value: clean(x - y * Math.floor(clean(x / y))) };
}

/** A solid colour, worked out: a hex colour, a name that may be one, or a mix. */
export const isSolid = (v: Value): v is SolidValue => v.kind === "color" || v.kind === "ident" || v.kind === "mix";

const colours = (v: ColorLike): number => (v.kind === "mix" ? v.of.reduce((n, c) => n + colours(c), 0) : 1);

function made(of: SolidValue[], t: number, alpha: number, span: NumValue["span"]): Value {
  const value: Value = { kind: "mix", of, t, alpha, span };
  if (colours(value) > MAX_COLOURS) throw new Problem(`a colour can be mixed from ${MAX_COLOURS} others at most`, "E209");
  return value;
}

function mix([a, b, t]: Value[]): Value {
  const share = ratio(t!);
  if (share === undefined) throw new Problem(`the last value of mix(A, B, T) says how far to go from A to B, as a percent or a number from 0 to 1, not ${named(t!)}`);
  if (a!.kind === "num" && b!.kind === "num") return add(scale(a!, clean(1 - share)), b!, share);
  if (!isSolid(a!) || !isSolid(b!)) throw new Problem(`mix() takes two numbers or two colours, not ${named(a!)} and ${named(b!)}`);
  return made([a, b], Math.min(1, Math.max(0, share)), 1, a.span);
}

function alpha([color, percent]: Value[]): Value {
  const share = ratio(percent!);
  if (!isSolid(color!)) throw new Problem(`alpha() takes a colour and a percent, and ${named(color!)} is not a colour`);
  if (share === undefined || share < 0 || share > 1) throw new Problem(`the second value of alpha(COLOR, PERCENT) is between 0% and 100%, not ${named(percent!)}`);
  // Of a colour that is only thinned already, the two are one.
  if (color.kind === "mix") return { ...color, alpha: clean(color.alpha * share) };
  return made([color], 0, share, color.span);
}

function pad([n, digits]: Value[]): Value {
  const [value, count] = [bare(n!), bare(digits!)];
  if (value === undefined || !Number.isInteger(value)) throw new Problem(`pad(N, DIGITS) writes a whole number with leading zeros, and ${named(n!)} is not one`);
  if (count === undefined || !Number.isInteger(count) || count < 0 || count > 20) throw new Problem(`the second value of pad(N, DIGITS) is a number of digits, up to 20, not ${named(digits!)}`);
  return { kind: "str", value: (value < 0 ? "-" : "") + plainNumber(Math.abs(value)).padStart(count, "0"), span: NOWHERE };
}

const ANY = Infinity;

const TABLE: Readonly<Record<(typeof FUNCTION_NAMES)[number], Fn>> = {
  min: { usage: "min(A, B, …)", min: 1, max: ANY, run: least("min") },
  max: { usage: "max(A, B, …)", min: 1, max: ANY, run: most("max") },
  clamp: { usage: "clamp(X, LOW, HIGH)", min: 3, max: 3, run: ([x, low, high]) => least("clamp")([most("clamp")([x!, low!]), high!]) },
  abs: { usage: "abs(X)", min: 1, max: 1, run: each("abs", Math.abs) },
  round: { usage: "round(X)", min: 1, max: 1, run: each("round", Math.round) },
  floor: { usage: "floor(X)", min: 1, max: 1, run: each("floor", Math.floor) },
  ceil: { usage: "ceil(X)", min: 1, max: 1, run: each("ceil", Math.ceil) },
  mod: { usage: "mod(X, BY)", min: 2, max: 2, run: mod },
  sin: { usage: "sin(DEGREES)", min: 1, max: 1, run: turn("sin", Math.sin) },
  cos: { usage: "cos(DEGREES)", min: 1, max: 1, run: turn("cos", Math.cos) },
  if: { usage: "if(QUESTION, YES, NO)", min: 3, max: 3 },
  mix: { usage: "mix(A, B, T)", min: 3, max: 3, run: mix },
  pick: { usage: "pick(N, A, B, …)", min: 2, max: ANY },
  rand: { usage: "rand(A, B) or rand(A, B, SEED)", min: 2, max: 3 },
  pad: { usage: "pad(N, DIGITS)", min: 2, max: 2, run: pad },
  alpha: { usage: "alpha(COLOR, PERCENT)", min: 2, max: 2, run: alpha },
};
export const FUNCTIONS: ReadonlyMap<string, Fn> = new Map(Object.entries(TABLE));

/** A number `share` of the way from one to the other. */
export function between(a: Value, b: Value, share: number): Value {
  const [low, high] = [number(a, "rand"), number(b, "rand")];
  return add(scale(low, 1 - share), high, share);
}
