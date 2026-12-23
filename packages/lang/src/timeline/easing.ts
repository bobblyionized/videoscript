import type { EaseSpec } from "./ir.js";

const bezier = (x1: number, y1: number, x2: number, y2: number): EaseSpec => ({ kind: "bezier", p: [x1, y1, x2, y2] });
const spring = (mass: number, stiffness: number, damping: number): EaseSpec => ({ kind: "spring", mass, stiffness, damping });

/** The house default: a fast middle with long settles at both ends. */
export const DEFAULT_EASE = "pro";

/** The easings that are given numbers, as they are written. */
export const EASE_FUNCTIONS: Readonly<Record<"spring" | "bezier" | "steps", string>> = {
  spring: "spring(DAMPING)", bezier: "bezier(X1, Y1, X2, Y2)", steps: "steps(N)",
};

/** The named easings. Values come from docs/research/round2/06-easing-keyframing-masking.md; those of `toss` and `fall` are what weight does. */
export const EASINGS: Record<string, EaseSpec> = {
  linear: bezier(0, 0, 1, 1),
  soft: bezier(0.37, 0, 0.63, 1),
  smooth: bezier(0.65, 0, 0.35, 1),
  pro: bezier(0.76, 0, 0.24, 1),
  snap: bezier(0.87, 0, 0.13, 1),
  slam: bezier(0.85, 0, 0.15, 1),
  arrive: bezier(0.16, 1, 0.3, 1),
  arriveSoft: bezier(0.22, 1, 0.36, 1),
  depart: bezier(0.7, 0, 0.84, 0),
  departSoft: bezier(0.64, 0, 0.78, 0),
  pop: bezier(0.34, 1.56, 0.64, 1),
  anticipate: bezier(0.36, 0, 0.66, -0.56),
  swing: bezier(0.68, -0.6, 0.32, 1.6),
  m3Emph: bezier(0.05, 0.7, 0.1, 1),
  m3Exit: bezier(0.3, 0, 0.8, 0.15),
  velRamp: bezier(0.9, 0, 0.1, 1),
  toss: bezier(1 / 3, 2 / 3, 2 / 3, 1),
  fall: bezier(1 / 3, 0, 2 / 3, 1 / 3),
  "spring.default": spring(1, 170, 26),
  "spring.wobbly": spring(1, 180, 12),
  "spring.stiff": spring(1, 210, 20),
  "spring.remotion": spring(1, 100, 10),
  bounce: { kind: "fn", name: "bounce" },
  shakeDecay: { kind: "fn", name: "shakeDecay" },
};

/** Value of a cubic bezier with end points (0,0) and (1,1) at horizontal position `x`. */
function evalBezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  // Newton's method first: fast when the slope is healthy.
  let t = x;
  for (let i = 0; i < 8; i++) {
    const err = sampleX(t) - x;
    if (Math.abs(err) < 1e-7) return sampleY(t);
    const d = slopeX(t);
    if (Math.abs(d) < 1e-6) break;
    t -= err / d;
  }
  // Bisection fallback: always converges because x(t) is monotonic for valid curves.
  let lo = 0;
  let hi = 1;
  t = x;
  for (let i = 0; i < 40; i++) {
    const err = sampleX(t) - x;
    if (Math.abs(err) < 1e-7) break;
    if (err > 0) hi = t;
    else lo = t;
    t = (lo + hi) / 2;
  }
  return sampleY(t);
}

/**
 * Unit step response of a damped spring, with time scaled so that u = 1 is the
 * moment the spring has settled to within 0.1% of its target.
 */
function evalSpring(mass: number, stiffness: number, damping: number, u: number): number {
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const settle = Math.log(1000) / (zeta * w0);
    const t = u * settle;
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  // Critically damped form; (1 + x)·e^(-x) falls below 0.001 at x ≈ 9.23.
  const t = u * (9.23 / w0);
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}

function evalBounce(u: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (u < 1 / d1) return n1 * u * u;
  if (u < 2 / d1) {
    const v = u - 1.5 / d1;
    return n1 * v * v + 0.75;
  }
  if (u < 2.5 / d1) {
    const v = u - 2.25 / d1;
    return n1 * v * v + 0.9375;
  }
  const v = u - 2.625 / d1;
  return n1 * v * v + 0.984375;
}

/**
 * Progress of an easing at `u` in 0..1. The result is 0 at u = 0 and 1 at u = 1,
 * and may leave the 0..1 range in between (overshoot, anticipation).
 */
export function evalEase(spec: EaseSpec, u: number): number {
  if (!(u > 0)) return 0;
  if (u >= 1) return 1;
  switch (spec.kind) {
    case "hold":
      return 0;
    case "bezier":
      return evalBezier(spec.p[0], spec.p[1], spec.p[2], spec.p[3], u);
    case "spring":
      return evalSpring(spec.mass, spec.stiffness, spec.damping, u);
    case "steps":
      // A hair more: 3 / 4 of the way has to be there at its frame, and not one later.
      return Math.floor(u * spec.n + 1e-9) / spec.n;
    case "fn":
      return spec.name === "bounce" ? evalBounce(u) : (1 - Math.exp(-5 * u)) / (1 - Math.exp(-5));
  }
}
