/** Mixing colours the way they are seen. */
import type { RGBA } from "./ir.js";

type Three = [number, number, number];

const toLight = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLight = (v: number): number => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const clamp = (v: number): number => Math.min(1, Math.max(0, v));

/** To OKLab: how light a colour looks, how red or green, how yellow or blue. Equal steps there look equal. (B. Ottosson, 2020.) */
function toLab([r, g, b]: Three): Three {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromLab([L, a, b]: Three): Three {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/**
 * The colour at `t` on the way from `a` (0) to `b` (1), by even steps to the
 * eye. The way goes on past its ends, for an ease that overshoots, as far as a
 * screen can show it. A colour counts by how much of it can be seen, so what
 * comes in from nothing has its own colour from the start.
 */
export function mixColor(a: RGBA, b: RGBA, t: number): RGBA {
  if (t === 0) return a;
  if (t === 1) return b;
  if (a.every((v, i) => v === b[i])) return a;
  const alpha = clamp(a[3] + (b[3] - a[3]) * t);
  const [from, to] = [(1 - t) * a[3], t * b[3]];
  const sum = from + to;
  // Neither is seen at all, or one is taken away more than the other gives: the way of the colours alone.
  const share = sum > 1e-6 && from >= 0 && to >= 0 ? to / sum : t;
  const [x, y] = [a, b].map((c) => toLab([toLight(c[0]), toLight(c[1]), toLight(c[2])])) as [Three, Three];
  const [red, green, blue] = fromLab([0, 1, 2].map((i) => x[i]! + (y[i]! - x[i]!) * share) as Three).map((v) => clamp(fromLight(Math.max(0, v)))) as Three;
  return [red, green, blue, alpha];
}
