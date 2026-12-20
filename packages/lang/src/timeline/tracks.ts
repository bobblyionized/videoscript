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
