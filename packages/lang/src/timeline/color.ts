/** Mixing colours the way they are seen, and what a colour that has a name in it is on a frame. */
import type { Color, ColorKey, ColorTrack, Key, Paint, RGBA, SceneInfo, Timeline } from "./ir.js";
import { nextKey, wayBetween } from "./tracks.js";

type Three = [number, number, number];

/** How much light a number of a colour stands for, 0 to 1. */
export const toLight = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLight = (v: number): number => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const clamp = (v: number): number => Math.min(1, Math.max(0, v));

/** Names a colour without its alpha. */
export const colourKey = ([r, g, b]: RGBA): string => `${r} ${g} ${b}`;

/** The colours of a paint, in the order of their tracks: `fill` for the only one, or else `fill.0`, `fill.1` and so on. */
export const coloursOf = <C>(paint: Paint<C>): C[] => (paint.kind === "solid" ? [paint.color] : "colors" in paint ? paint.colors : paint.stops.map(({ color }) => color));

/** To OKLab: how light a colour looks, how red or green, how yellow or blue. Equal steps there look equal. (B. Ottosson, 2020.) */
export function toLab([r, g, b]: Three): Three {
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

/** The names of colours in something written as JSON. One of anything else among them does no harm: the palette does not have it. */
export const namesIn = (json: string): string[] => [...json.matchAll(/"name":("(?:[^"\\]|\\.)*")/g)].map((match) => JSON.parse(match[1]!) as string);

/** Tells what a colour is. */
export type Meaning = (color: Color) => RGBA;

/**
 * What colours are on a frame, for the layers of one scene. A name has the
 * colour that the scene's palette gives it then, and for those outside every
 * scene the one of the piece's palette. Each name is worked out once: many can
 * be made from one another.
 */
export function meaningAt(tl: Pick<Timeline, "palette">, scene: SceneInfo | null, frame: number): Meaning {
  const known = new Map<string, RGBA>();
  const named = (name: string): RGBA => {
    let c = known.get(name);
    if (c === undefined) {
      const own = scene !== null && Object.hasOwn(scene.colors, name) ? scene.colors[name] : undefined;
      c = own === undefined ? tl.palette[name]! : colorAlong(own, frame, UNSEEN, meaning);
      known.set(name, c);
    }
    return c;
  };
  const meaning: Meaning = (color) => {
    if (Array.isArray(color)) return color;
    const c = "name" in color ? named(color.name) : mixColor(meaning(color.mix[0]), meaning(color.mix[1]), color.t);
    return color.alpha === 1 ? c : [c[0], c[1], c[2], c[3] * color.alpha];
  };
  return meaning;
}

/** Whether two colours are written the same way, down to the names in them. */
export function sameColor(a: Color, b: Color): boolean {
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.every((v, i) => v === b[i]);
  if (a.alpha !== b.alpha) return false;
  if ("name" in a || "name" in b) return "name" in a && "name" in b && a.name === b.name;
  return a.t === b.t && sameColor(a.mix[0], b.mix[0]) && sameColor(a.mix[1], b.mix[1]);
}

/** Whether something moves between two keys of a track, one after the other: there is time between them, and it is neither a rest nor the wait for a step. */
export function isMove(from: Key | ColorKey | undefined, to: Key | ColorKey): boolean {
  if (from === undefined || !(to.f > from.f) || to.ease?.kind === "hold") return false;
  if ("c" in to) return "c" in from && !sameColor(from.c, to.c);
  return "v" in from && from.v !== to.v && !Object.is(from.v, to.v);
}

const UNSEEN: RGBA = [0, 0, 0, 0];

/** The colour of a track on a frame, and `fallback` without one. What its colours are, `meaning` says. */
export function colorAlong(track: ColorTrack | undefined, frame: number, fallback: Color, meaning: Meaning): RGBA {
  const keys = track?.keys;
  if (keys === undefined || keys.length === 0) return meaning(fallback);
  const [first, last] = [keys[0]!, keys[keys.length - 1]!];
  if (frame <= first.f) return meaning(first.c);
  if (frame >= last.f) return meaning(last.c);
  const next = nextKey(keys, frame);
  const [a, b] = [keys[next - 1]!, keys[next]!];
  const t = wayBetween(a, b, frame);
  return t === 0 ? meaning(a.c) : mixColor(meaning(a.c), meaning(b.c), t);
}

/** What a colour is on a frame of a scene. */
export function resolveColor(tl: Pick<Timeline, "palette">, scene: SceneInfo | null, color: Color, frame: number): RGBA {
  return meaningAt(tl, scene, frame)(color);
}

/** The colour of a track on a frame of a scene. */
export function evalColor(tl: Pick<Timeline, "palette">, scene: SceneInfo | null, track: ColorTrack | undefined, frame: number, fallback: Color): RGBA {
  return colorAlong(track, frame, fallback, meaningAt(tl, scene, frame));
}
