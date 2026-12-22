/** The patterns that a paint can be: what each is made of, and what its numbers are when nothing is written. */
import type { PatternKind } from "../timeline/ir.js";
import type { NumberKind } from "./units.js";

export type { PatternKind };

export interface PatternValue {
  kind: NumberKind;
  default: number;
  /** The least and the most it can be, after conversion. */
  range: readonly [number, number];
  /** It counts something. */
  whole?: true;
  /** After this much it is the same picture again. */
  period?: number;
}

export interface PatternSpec {
  /** The ground and the marks, or a ground alone. */
  colors: 1 | 2;
  /** In the order of the language reference. */
  values: Readonly<Record<string, PatternValue>>;
  /** Chance has a part in it, and goes by one more value, the `seed`. Nobody writes that. */
  random?: true;
  /** It has no edges, so on the storyboard it is one shade, whatever its numbers are. */
  onBoard?: "shade";
}

const MOST = 1e6;
const value = (kind: NumberKind, usual: number, least: number, most: number): PatternValue => ({ kind, default: usual, range: [least, most] });
/** What repeats does so after one pixel at the least: a gap of nothing would never end. */
const every = (usual: number): PatternValue => value("length", usual, 1, MOST);
const share = (usual: number, most = 1): PatternValue => value("percent", usual, 0, most);
const angle = (usual: number): PatternValue => ({ ...value("angle", usual, -MOST, MOST), period: 360 });
/** How far it has moved, in periods. */
const PHASE: PatternValue = { ...value("number", 0, -MOST, MOST), period: 1 };
/** A place as a share of the box, which may lie outside it. */
const CENTER = { x: value("percent", 0.5, -100, 100), y: value("percent", 0.5, -100, 100) };

export const PATTERNS: Readonly<Record<PatternKind, PatternSpec>> = {
  rings: { colors: 2, values: { gap: every(60), width: share(0.5), phase: PHASE, ...CENTER } },
  burst: { colors: 2, values: { rays: { ...value("number", 24, 1, 720), whole: true }, turn: angle(0), ...CENTER } },
  // From about 141% on the dots cover everything.
  dots: { colors: 2, values: { gap: every(40), size: share(0.5, 1.5), angle: angle(0), fade: share(0) } },
  stripes: { colors: 2, values: { gap: every(40), width: share(0.5), angle: angle(45), phase: PHASE } },
  grid: { colors: 2, values: { gap: every(60), width: value("length", 2, 0, MOST) } },
  checker: { colors: 2, values: { size: every(60) } },
  paper: { colors: 1, values: { amount: share(0.4) }, random: true, onBoard: "shade" },
  noise: { colors: 2, values: { size: every(80), phase: PHASE }, random: true, onBoard: "shade" },
};

export const PATTERN_KINDS = Object.keys(PATTERNS) as readonly PatternKind[];
export const isPattern = (name: string): name is PatternKind => Object.hasOwn(PATTERNS, name);

/** A pattern with the first of its values, as an example of how it is written. */
export function patternExample(kind: PatternKind): string {
  const { colors, values } = PATTERNS[kind];
  const [name, { kind: unit, default: usual }] = Object.entries(values)[0]!;
  const shown = unit === "percent" ? `${usual * 100}%` : unit === "length" ? `${usual}px` : unit === "angle" ? `${usual}deg` : `${usual}`;
  return `${kind}(${colors === 1 ? "white" : "white, black"}, ${name}=${shown})`;
}
