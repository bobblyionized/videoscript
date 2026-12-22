/** The patterns that a colour can be: what each is made of, and what its numbers are when nothing is written. */
import type { NumberKind } from "./units.js";

export type PatternKind = "rings" | "burst" | "dots" | "stripes" | "grid" | "checker" | "paper" | "noise";

export interface PatternValue {
  kind: NumberKind;
  default: number;
  /** The least and the most it can be, after conversion. */
  range: readonly [number, number];
}

export interface PatternSpec {
  /** The ground and the marks, or a ground alone. */
  colors: 1 | 2;
  /** In the order of the language reference. */
  values: Readonly<Record<string, PatternValue>>;
}

const MOST = 1e6;
const value = (kind: NumberKind, usual: number, least: number, most: number): PatternValue => ({ kind, default: usual, range: [least, most] });
/** What repeats does so after one pixel at the least: a gap of nothing would never end. */
const every = (usual: number): PatternValue => value("length", usual, 1, MOST);
const share = (usual: number, most = 1): PatternValue => value("percent", usual, 0, most);
const angle = (usual: number): PatternValue => value("angle", usual, -MOST, MOST);
/** How far it has moved, in periods. */
const PHASE = value("number", 0, -MOST, MOST);
/** A place as a share of the box, which may lie outside it. */
const CENTER = { x: value("percent", 0.5, -100, 100), y: value("percent", 0.5, -100, 100) };

export const PATTERNS: Readonly<Record<PatternKind, PatternSpec>> = {
  rings: { colors: 2, values: { gap: every(60), width: share(0.5), phase: PHASE, ...CENTER } },
  burst: { colors: 2, values: { rays: value("number", 24, 1, 720), turn: angle(0), ...CENTER } },
  // From about 141% on the dots cover everything.
  dots: { colors: 2, values: { gap: every(40), size: share(0.5, 1.5), angle: angle(0), fade: share(0) } },
  stripes: { colors: 2, values: { gap: every(40), width: share(0.5), angle: angle(45), phase: PHASE } },
  grid: { colors: 2, values: { gap: every(60), width: value("length", 2, 0, MOST) } },
  checker: { colors: 2, values: { size: every(60) } },
  paper: { colors: 1, values: { amount: share(0.4) } },
  noise: { colors: 2, values: { size: every(80), phase: PHASE } },
};
