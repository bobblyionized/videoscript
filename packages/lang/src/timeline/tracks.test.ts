import { describe, expect, test } from "vitest";
import { EASINGS } from "./easing.js";
import type { Key, Track } from "./ir.js";
import { evalTrack, evalTrackFrom, restValue } from "./tracks.js";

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

  test("two keys on one frame are a cut there, on the first frame too", () => {
    const cut = { keys: [{ f: 5, v: 1 }, { f: 5, v: 9 }, { f: 10, v: 4 }] };
    expect([4.9, 5, 7.5, 10].map((f) => evalTrack(cut, f, 0))).toEqual([1, 9, 6.5, 4]);
    expect([4.9, 5, 99].map((f) => evalTrack({ keys: cut.keys.slice(0, 2) }, f, 0))).toEqual([1, 9, 9]);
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

describe("a track through a curve", () => {
  const along = (at: number[], v: number[], keys: Key[] = [{ f: 0, v: 0 }, { f: 10, v: 1 }]): Track => ({ keys, curve: { at, v } });

  test("passes through every value, in a round line and not a straight one", () => {
    const t = along([0, 0.5, 1], [0, 100, 0]);
    expect([0, 5, 10].map((f) => evalTrack(t, f, 0))).toEqual([0, 100, 0]);
    // Three points lie on one parabola: this one is a throw.
    expect([1, 2.5, 7.5].map((f) => evalTrack(t, f, 0))).toEqual([36, 75, 75].map((v) => expect.closeTo(v, 9)));
  });

  test("is straight through values that are in line, however they are spread", () => {
    const t = along([0, 0.1, 0.7, 1], [5, 15, 75, 105]);
    for (let f = 0; f <= 10; f += 0.5) expect(evalTrack(t, f, 0)).toBeCloseTo(5 + 10 * f, 9);
  });

  test("goes on in its direction where an ease goes past the end, and stops where it is told to", () => {
    const t = along([0, 1], [0, 200], [{ f: 0, v: 0 }, { f: 10, v: 1.1 }]);
    expect(evalTrack(t, 10, 0)).toBeCloseTo(220, 9);
    expect(evalTrack(t, 50, 0)).toBeCloseTo(220, 9);
    expect(evalTrack(along([0, 1], [0, 200], [{ f: 0, v: -0.1 }]), 0, 0)).toBeCloseTo(-20, 9);
  });

  test("copes with places that are the same", () => {
    for (const at of [[0, 0, 1], [0, 1, 1], [0, 0, 0]]) for (let f = 0; f <= 10; f++) expect(evalTrack(along(at, [1, 2, 3]), f, 0)).toBeGreaterThanOrEqual(0);
  });
});

describe("a track with a motion of its own", () => {
  const sway = { kind: "sway" as const, amount: 10, period: 8, from: 0, seed: 0 };
  const wiggle = (seed: number, over = {}): Track => ({ keys: [], moves: [{ kind: "wiggle", amount: 10, period: 10, from: 0, seed, ...over }] });
  const frames = Array.from({ length: 400 }, (_, f) => f);

  test("a sway goes both ways about the value", () => {
    const t: Track = { keys: [{ f: 0, v: 7 }], moves: [sway] };
    [[0, 7], [2, 17], [4, 7], [6, -3], [8, 7]].forEach(([f, v]) => expect(evalTrack(t, f!, 0)).toBeCloseTo(v!, 9));
  });

  test("it sets out from the value, when it is told to", () => {
    const t: Track = { keys: [{ f: 0, v: 7 }], moves: [{ ...sway, from: 20 }] };
    expect([0, 13, 20].map((f) => evalTrack(t, f, 0))).toEqual([7, 7, 7]);
    expect(evalTrack(t, 22, 0)).toBeCloseTo(17, 9);
    expect(evalTrack(wiggle(3), 0, 5)).toBe(5);
    expect(Math.abs(evalTrack(wiggle(3), 0.01, 0))).toBeLessThan(0.01);
  });

  test("several add up, on a move, on a curve and on nothing", () => {
    expect(evalTrack({ keys: [], moves: [sway, sway] }, 2, 7)).toBeCloseTo(27, 9);
    expect(evalTrack({ keys: [{ f: 0, v: 0 }, { f: 4, v: 100 }], moves: [sway] }, 2, 7)).toBeCloseTo(60, 9);
    expect(evalTrack({ keys: [{ f: 0, v: 0 }, { f: 4, v: 1 }], curve: { at: [0, 1], v: [0, 100] }, moves: [sway] }, 2, 7)).toBeCloseTo(60, 9);
  });

  test("a wiggle stays in its bounds, uses them, and never jumps", () => {
    for (let seed = 0; seed < 40; seed++) {
      const values = frames.map((f) => evalTrack(wiggle(seed), f, 0));
      const far = values.map(Math.abs);
      expect(Math.max(...far)).toBeLessThanOrEqual(10);
      expect(Math.max(...far)).toBeGreaterThan(5);
      expect(Math.max(...values)).toBeGreaterThan(4);
      expect(Math.min(...values)).toBeLessThan(-4);
      expect(Math.max(...values.slice(1).map((v, i) => Math.abs(v - values[i]!)))).toBeLessThan(4);
      expect(Math.abs(values.reduce((a, b) => a + b, 0) / values.length)).toBeLessThan(3);
    }
  });

  test("a wiggle is the same every time, and another for another seed", () => {
    expect(frames.map((f) => evalTrack(wiggle(3), f, 0))).toEqual(frames.map((f) => evalTrack(wiggle(3), f, 0)));
    expect(evalTrack(wiggle(4), 5, 0)).not.toBeCloseTo(evalTrack(wiggle(3), 5, 0), 3);
    const alike = frames.filter((f) => Math.abs(evalTrack(wiggle(3), f, 0) - evalTrack(wiggle(4), f, 0)) < 0.5);
    expect(alike.length).toBeLessThan(80);
  });

  test("a wiggle does not halt at every beat of its period", () => {
    // Pixels a frame. A line eased from beat to beat has none at any of them; this one has about half of what it has in between.
    const speeds = Array.from({ length: 10 }, (_, seed) => Array.from({ length: 30 }, (_, i) => Math.abs(evalTrack(wiggle(seed), 10 * i + 10.01, 0) - evalTrack(wiggle(seed), 10 * i + 9.99, 0)) / 0.02)).flat();
    expect(speeds.reduce((a, b) => a + b, 0) / speeds.length).toBeGreaterThan(0.2);
  });
});

describe("where a track has settled", () => {
  const settled = (keys: [f: number, v: number, hold?: true][], over: Partial<Track> = {}, from = 0, to = 90): number =>
    restValue({ keys: keys.map(([f, v, hold]) => ({ f, v, ...(hold && { ease: { kind: "hold" as const } }) })), ...over }, from, to, 7);

  test("is the value it stands at longest", () => {
    expect(settled([[0, -40], [2, 20]])).toBe(20);
    expect(settled([[60, 1], [70, 5]])).toBe(1);
    expect(settled([[0, 1], [10, 5], [50, 5], [60, 9]])).toBe(5);
  });

  test("is the later of two that it stands at as long", () => expect(settled([[40, 1], [50, 5]])).toBe(5));

  test("counts a value that it comes back to as one", () => expect(settled([[20, 1], [30, 5], [65, 5], [70, 1]])).toBe(1));

  test("counts a step as standing until then", () => {
    expect(settled([[0, 1], [50, 5, true]])).toBe(1);
    expect(settled([[0, 1], [20, 5, true], [30, 9]])).toBe(9);
  });

  test("looks at the time between the two frames alone", () => {
    const keys: [number, number][] = [[60, 1], [70, 5]];
    expect(settled(keys, {}, 58, 90)).toBe(5);
    expect(settled(keys, {}, 0, 65)).toBe(1);
    expect(settled(keys, {}, 200, 300)).toBe(5);
  });

  test("is its last value when it never stands, and the fallback when there is none", () => {
    expect(settled([[0, 1], [40, 5], [90, 9]])).toBe(9);
    expect(settled([])).toBe(7);
    expect(restValue(undefined, 0, 90, 7)).toBe(7);
  });

  test("is as far along its curve as it stands, and never by what it wiggles", () => {
    const curve = { at: [0, 0.5, 1], v: [0, 100, 0] };
    expect(settled([[0, 0], [10, 0.5], [80, 0.5], [90, 1]], { curve })).toBe(100);
    expect(settled([[0, 3]], { moves: [{ kind: "wiggle", amount: 10, period: 10, from: 0, seed: 1 }] })).toBe(3);
  });
});

describe("evalTrackFrom", () => {
  const linear = EASINGS.linear!;
  const hold = { kind: "hold" as const };
  const there = (keys: Key[]): Track => ({ keys: [{ f: 0, v: 0 }, { f: 10, v: 10, ease: linear }, ...keys] });

  test("a step between the frame and the time is not crossed", () => {
    const track = there([{ f: 10, v: 3, ease: hold }]);
    expect(evalTrackFrom(track, 9.75, 10, 0)).toBe(3);
    expect(evalTrackFrom(track, 9.75, 9, 0)).toBeCloseTo(9.75, 6);
    expect(evalTrackFrom(there([{ f: 10.1, v: 3, ease: hold }]), 10.25, 10, 0)).toBe(10);
  });

  test("two keys on one frame are a cut, whatever their values", () => {
    const track = there([{ f: 10, v: 10, ease: hold }, { f: 20, v: 0, ease: linear }]);
    expect(evalTrackFrom(track, 9.75, 10, 0)).toBe(10);
    expect(evalTrackFrom(track, 10.25, 10, 0)).toBeCloseTo(9.75, 6);
  });

  test("a cut on the very first key is one as well", () => {
    const track: Track = { keys: [{ f: 5, v: 1 }, { f: 5, v: 9 }, { f: 15, v: 19 }] };
    expect([[4.75, 5], [5.25, 5], [4.25, 4], [5.25, 4]].map(([t, frame]) => evalTrackFrom(track, t!, frame!, 0))).toEqual([9, 9.25, 1, 1]);
  });

  test("a track with a key on every frame is read as quickly as a short one", () => {
    let reads = 0;
    const keys = Array.from({ length: 4000 }, (_, f): Key => ({ get f() { reads++; return f; }, v: 2 * f }));
    for (const [t, frame] of [[1999.875, 2000], [2000.125, 2000], [0.125, 0], [3998.875, 3999]] as const) {
      reads = 0;
      expect(evalTrackFrom({ keys }, t, frame, 0)).toBeCloseTo(2 * t, 9);
      expect(reads).toBeLessThan(60);
    }
  });

  test("reads curves and motions on the frame's side too", () => {
    const cut: Track = { keys: [{ f: 0, v: 0 }, { f: 10, v: 0.5 }, { f: 10, v: 1 }], curve: { at: [0, 1], v: [0, 100] }, moves: [{ kind: "sway", amount: 10, period: 40, from: 0, seed: 0 }] };
    expect(evalTrackFrom(cut, 9.75, 10, 0)).toBeCloseTo(110, 9);
    expect(evalTrackFrom(cut, 10.25, 9.9, 0)).toBeCloseTo(60, 0);
  });

  test("a value that is only held, or passed through, is no cut", () => {
    expect(evalTrackFrom(there([{ f: 20, v: 0, ease: linear }]), 9.75, 10, 0)).toBeCloseTo(9.75, 6);
    expect(evalTrackFrom(there([{ f: 10.1, v: 10, ease: hold }, { f: 20.1, v: 0, ease: linear }]), 9.75, 11, 0)).toBeCloseTo(9.75, 6);
  });
});
