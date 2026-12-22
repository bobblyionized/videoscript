/** Patterns as the engine draws them: what `shaders/patterns.frag.ts` is told about a paint. */
import type { RGBA } from "@videoscript/lang";

export type PatternKind = "rings" | "burst" | "dots" | "stripes" | "grid" | "checker" | "paper" | "noise";

export interface PatternPaint {
  kind: PatternKind;
  /** The ground and the marks; paper has only a ground. */
  colors: readonly RGBA[];
  /** By the names the language has for them: angles in degrees, shares from 0 to 1, lengths in the layer's pixels. */
  values: Readonly<Record<string, number>>;
}

export interface PatternUniforms {
  kind: number;
  /** Both colours, premultiplied. */
  colors: Float32Array;
  values: Float32Array;
  from: [number, number];
  pixel: number;
  seed: number;
}

/** The numbers each kind is sent, in the order the program reads them. The number of a kind is its place in this list. */
const SENT: readonly (readonly [PatternKind, readonly string[]])[] = [
  ["rings", ["gap", "width", "phase"]],
  ["burst", ["rays", "turn"]],
  ["dots", ["gap", "size", "angle", "fade"]],
  ["stripes", ["gap", "width", "angle", "phase"]],
  ["grid", ["gap", "width"]],
  ["checker", ["size"]],
  ["paper", ["amount"]],
  ["noise", ["size", "phase"]],
];
const COUNT = 5;

/** What a value becomes on its way: what goes round in a circle is sent as its part of the circle, for the program has only seven digits. */
const AS_SENT: Readonly<Record<string, (value: number) => number>> = {
  phase: (v) => v - Math.floor(v),
  turn: (v) => ((v % 360) * Math.PI) / 180,
  angle: (v) => ((v % 360) * Math.PI) / 180,
  // Between two whole numbers one ray would be cut off.
  rays: (v) => Math.max(1, Math.round(v)),
};

/**
 * What the pattern program is told.
 *
 * @param box what the paint is laid over, in the layer's pixels
 * @param target where in the layer the target's first pixel begins, and how many of the layer's pixels one of the target's is wide
 */
export function patternUniforms(paint: PatternPaint, box: { x: number; y: number; w: number; h: number }, target: { x: number; y: number; pixel: number }): PatternUniforms {
  const kind = SENT.findIndex(([name]) => name === paint.kind);
  const v = paint.values;
  const values = new Float32Array(COUNT);
  SENT[kind]![1].forEach((name, i) => (values[i] = (AS_SENT[name] ?? ((x: number) => x))(v[name]!)));
  // Dots fade over the height of the box.
  if (paint.kind === "dots") values[4] = Math.max(1e-6, box.h);

  const [ground, marks] = [paint.colors[0]!, paint.colors[1] ?? paint.colors[0]!];
  const colors = new Float32Array([ground, marks].flatMap(([r, g, b, a]) => [r * a, g * a, b * a, a]));
  return { kind, colors, values, from: [target.x - (box.x + (v.x ?? 0.5) * box.w), target.y - (box.y + (v.y ?? 0.5) * box.h)], pixel: target.pixel, seed: (v.seed ?? 0) >>> 0 };
}
