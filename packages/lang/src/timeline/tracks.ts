import { evalEase } from "./easing.js";
import type { Track } from "./ir.js";

/**
 * Value of a track at frame `f`.
 *
 * Before the first key the track holds the first value; after the last key it
 * holds the last. Between two keys the later key's ease shapes the move; a key
 * without an ease is linear, and a `hold` key keeps the earlier value until its
 * own frame.
 */
export function evalTrack(track: Track | undefined, f: number, fallback: number): number {
  const keys = track?.keys;
  if (!keys || keys.length === 0) return fallback;
  const first = keys[0]!;
  const last = keys[keys.length - 1]!;
  if (f <= first.f) return first.v;
  if (f >= last.f) return last.v;

  // Binary search for the segment [keys[lo], keys[lo + 1]) that contains f.
  let lo = 0;
  let hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (keys[mid]!.f <= f) lo = mid;
    else hi = mid;
  }
  const a = keys[lo]!;
  const b = keys[hi]!;
  const span = b.f - a.f;
  if (span <= 0) return b.v;
  if (b.ease?.kind === "hold") return a.v;
  const u = (f - a.f) / span;
  const p = b.ease ? evalEase(b.ease, u) : u;
  return a.v + (b.v - a.v) * p;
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
 */
export function evalTrackFrom(track: Track | undefined, t: number, frame: number, fallback: number): number {
  const keys = track?.keys;
  if (!keys || keys.length < 2 || !(t !== frame)) return evalTrack(track, t, fallback);
  const isStep = (i: number): boolean => {
    const k = keys[i]!;
    const before = keys[i - 1]!;
    return k.f === before.f || (k.ease?.kind === "hold" && k.v !== before.v);
  };
  if (t < frame) {
    // The last step in (t, frame]: the track is read from there.
    for (let i = keys.length - 1; i >= 1; i--) {
      const f = keys[i]!.f;
      if (f <= t) break;
      if (f <= frame && isStep(i)) return evalTrack(track, f, fallback);
    }
    return evalTrack(track, t, fallback);
  }
  // The first step in (frame, t]: the track is read up to it. A step holds the value of the key before it.
  for (let i = 1; i < keys.length; i++) {
    const f = keys[i]!.f;
    if (f > t) break;
    if (f > frame && isStep(i)) return keys[i - 1]!.v;
  }
  return evalTrack(track, t, fallback);
}
