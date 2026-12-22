import { evalEase } from "./easing.js";
import type { ColorTrack, EaseSpec, Effect, Key, Layer, Move, Track } from "./ir.js";
import { wander } from "./noise.js";

/**
 * Value of a track at frame `f`.
 *
 * Before the first key the track holds the first value; after the last key it
 * holds the last. Between two keys the later key's ease shapes the move; a key
 * without an ease is linear, and a `hold` key keeps the earlier value until its
 * own frame. A curve is read at what the keys say, and motions are added last.
 */
export function evalTrack(track: Track | undefined, f: number, fallback: number): number {
  if (track === undefined) return fallback;
  return finished(track, track.keys.length === 0 ? fallback : valueOf(track.keys, f), f);
}

/** All the tracks that effects have. */
export const tracksOfEffects = (effects: readonly Effect[]): (Track | ColorTrack)[] => effects.flatMap(({ tracks, colorTracks }) => [...Object.values(tracks), ...Object.values(colorTracks)]);
/** All that a layer has: its own, those of its colours and those of its effects. */
export const tracksOfLayer = ({ tracks, colors, effects }: Pick<Layer, "tracks" | "colors" | "effects">): (Track | ColorTrack | undefined)[] =>
  [...Object.values(tracks), ...Object.values(colors), ...tracksOfEffects(effects)];

/**
 * Where a track is when it has settled: the value it stands at longest between the frames `from` and `to`, the later
 * one of two that it stands at as long, or its last when it never stands. What is added to it, a wiggle, is left out.
 */
export function restValue(track: Track | undefined, from: number, to: number, fallback: number): number {
  const { keys = [], curve } = track ?? {};
  const last = keys[keys.length - 1];
  if (last === undefined) return fallback;
  const stands = new Map<number, number>();
  const stand = (v: number, start: number, end: number): void => {
    const time = Math.min(end, to) - Math.max(start, from);
    if (time > 0) stands.set(v, (stands.get(v) ?? 0) + time);
  };
  stand(keys[0]!.v, -Infinity, keys[0]!.f);
  for (let i = 1; i < keys.length; i++) {
    const [a, b] = [keys[i - 1]!, keys[i]!];
    if (a.v === b.v || b.ease?.kind === "hold") stand(a.v, a.f, b.f);
  }
  stand(last.v, last.f, Infinity);
  let [rest, longest] = [last.v, 0];
  for (const [v, time] of stands) if (time >= longest) [rest, longest] = [v, time];
  return curve === undefined ? rest : along(curve.at, curve.v, rest);
}

/** What a track makes at frame `f` of the value its keys have there. */
function finished(track: Track, value: number, f: number): number {
  const { keys, curve, moves } = track;
  // Nearly every track has neither, and a frame reads thousands.
  if (curve === undefined && moves === undefined) return value;
  let v = curve === undefined || keys.length === 0 ? value : along(curve.at, curve.v, value);
  if (moves !== undefined) for (const move of moves) v += offset(move, f);
  return v;
}

function offset({ kind, amount, period, from, seed }: Move, f: number): number {
  const turns = Math.max(0, f - from) / period;
  return amount * (kind === "sway" ? Math.sin(2 * Math.PI * turns) : wander(seed, turns));
}

/**
 * The height at `p` of a smooth line through the points (`at[i]`, `v[i]`), and
 * of its end tangents past them. At a point it has the slope that the parabola
 * through it and its neighbours has there, so points in line give a line, and
 * three points a throw.
 */
function along(at: readonly number[], v: readonly number[], p: number): number {
  const last = at.length - 1;
  if (last < 1) return v[0] ?? p;
  const width = (i: number): number => at[i + 1]! - at[i]!;
  const steep = (i: number): number => (width(i) > 0 ? (v[i + 1]! - v[i]!) / width(i) : 0);
  const slope = (i: number): number => {
    if (last === 1) return steep(0);
    // The two pieces beside the point, or the first or last two: the parabola through them, at the point.
    const left = Math.min(Math.max(i - 1, 0), last - 2);
    const [w0, w1] = [width(left), width(left + 1)];
    if (!(w0 + w1 > 0)) return 0;
    const bend = (steep(left + 1) - steep(left)) / (w0 + w1);
    return steep(left) + bend * (2 * at[i]! - at[left]! - at[left + 1]!);
  };
  if (p <= at[0]!) return v[0]! + slope(0) * (p - at[0]!);
  if (p >= at[last]!) return v[last]! + slope(last) * (p - at[last]!);
  // The piece of the line that `p` is in: at[i] <= p < at[i + 1].
  let i = 0;
  let end = last;
  while (end - i > 1) {
    const mid = (i + end) >> 1;
    if (at[mid]! <= p) i = mid;
    else end = mid;
  }
  const w = width(i);
  const u = (p - at[i]!) / w;
  const [a, b] = [slope(i) * w, slope(i + 1) * w];
  const rise = v[i + 1]! - v[i]!;
  return v[i]! + u * (a + u * (3 * rise - 2 * a - b + u * (a + b - 2 * rise)));
}

function valueOf(keys: readonly Key[], f: number): number {
  const first = keys[0]!;
  const last = keys[keys.length - 1]!;
  // Two keys on the first frame are a cut as they are on any other: from there on it is the later one's.
  if (f < first.f) return first.v;
  if (f >= last.f) return last.v;
  const hi = nextKey(keys, f);
  const a = keys[hi - 1]!;
  const b = keys[hi]!;
  return a.v + (b.v - a.v) * wayBetween(a, b, f);
}

/** What a key is to those who only ask when: a number's, or a colour's. */
type When = { f: number; ease?: EaseSpec };

/** The place of the first key after frame `f`, for a frame between the first key and the last. */
export function nextKey(keys: readonly When[], f: number): number {
  let lo = 0;
  let hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (keys[mid]!.f <= f) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** How many of the keys are at frame `f` or before it. */
function keysUntil(keys: readonly When[], f: number): number {
  let lo = 0;
  let hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid]!.f <= f) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** How far the move from key `a` to the next one, `b`, has come on a frame between them: 0 at `a`, 1 at `b`. */
export function wayBetween(a: When, b: When, f: number): number {
  if (b.ease?.kind === "hold") return 0;
  const u = (f - a.f) / (b.f - a.f);
  return b.ease ? evalEase(b.ease, u) : u;
}

/**
 * Value of a track at time `t`, as seen from `frame`: a cut between the two is
 * not crossed.
 *
 * The shutter opens a little before a frame and closes a little after. A step
 * in a track (a `hold` key that changes the value, or two keys on one frame) is
 * a cut, not a move: the picture a frame shows lies on one side of it, and so
 * must both ends of its shutter, or the frame would be blurred between two
 * shots. So when a step lies between `t` and `frame`, the value is taken on
 * the frame's side of it: just after the last step for a time before the
 * frame, just before the first step for a time after it.
 *
 * Two keys on one frame are a cut even when their values are the same: a scene
 * can end on the very zoom the next one starts from, and its move must still
 * not be seen in the next one's first frame.
 *
 * An easing in steps jumps too, between its keys. In one of those the frame
 * stands still for as long as its shutter is open.
 */
export function evalTrackFrom(track: Track | undefined, t: number, frame: number, fallback: number): number {
  const keys = track?.keys;
  if (!keys || keys.length < 2 || !(t !== frame)) return evalTrack(track, t, fallback);
  const isStep = (i: number): boolean => {
    const k = keys[i]!;
    const before = keys[i - 1]!;
    return k.f === before.f || (k.ease?.kind === "hold" && k.v !== before.v);
  };
  const inSteps = (i: number): boolean => keys[i]!.ease?.kind === "steps";
  // Only the keys right beside the frame matter, and what goes along with something that moves has one on every frame.
  const next = keysUntil(keys, frame);
  if (t < frame) {
    if (next > 0 && next < keys.length && inSteps(next)) {
      const [from, here] = [keys[next - 1]!, valueOf(keys, frame)];
      if (from.f <= t || here !== from.v) return finished(track, here, t);
    }
    // The last step in (t, frame]: the track is read from there.
    for (let i = next - 1; i >= 1 && keys[i]!.f > t; i--) if (isStep(i) || inSteps(i)) return evalTrack(track, keys[i]!.f, fallback);
    return evalTrack(track, t, fallback);
  }
  // The first step in (frame, t]: the track is read up to it. A step holds the value of the key before it.
  for (let i = Math.max(1, next); i < keys.length; i++) {
    const f = keys[i]!.f;
    const from = keys[i - 1]!;
    if (inSteps(i) && f > frame && from.f < t) return finished(track, from.f <= frame ? valueOf(keys, frame) : from.v, t);
    if (f > t) break;
    if (f > frame && isStep(i)) return finished(track, keys[i - 1]!.v, f);
  }
  return evalTrack(track, t, fallback);
}
