import { describe, expect, test } from "vitest";
import { EASINGS } from "./easing.js";
import { evalTrack } from "./tracks.js";

describe("evalTrack", () => {
  const t = {
    keys: [
      { f: 10, v: 1 },
      { f: 20, v: 3, ease: EASINGS.linear! },
      { f: 30, v: 5, ease: { kind: "hold" as const } },
    ],
  };

  test("a missing or empty track gives the fallback", () => {
    expect(evalTrack(undefined, 5, 7)).toBe(7);
    expect(evalTrack({ keys: [] }, 5, 7)).toBe(7);
  });

  test("before the first key and after the last key", () => {
    expect(evalTrack(t, 0, 7)).toBe(1);
    expect(evalTrack(t, 99, 7)).toBe(5);
  });

  test("between keys the later key's ease shapes the segment", () => {
    expect(evalTrack(t, 15, 7)).toBeCloseTo(2, 6);
    expect(evalTrack(t, 20, 7)).toBe(3);
  });

  test("a hold key jumps exactly on its frame", () => {
    expect(evalTrack(t, 29.9, 7)).toBe(3);
    expect(evalTrack(t, 30, 7)).toBe(5);
  });

  test("a key with no ease is linear", () => {
    expect(evalTrack({ keys: [{ f: 0, v: 0 }, { f: 10, v: 10 }] }, 2.5, 0)).toBeCloseTo(2.5, 6);
  });

  test("overshooting eases pass the target and come back", () => {
    const pop = { keys: [{ f: 0, v: 0 }, { f: 10, v: 100, ease: EASINGS.pop! }] };
    const peak = Math.max(...Array.from({ length: 101 }, (_, i) => evalTrack(pop, i / 10, 0)));
    expect(peak).toBeGreaterThan(105);
    expect(evalTrack(pop, 10, 0)).toBe(100);
  });
});
