import { describe, expect, test } from "vitest";
import { evalColor, mixColor } from "./color.js";
import type { ColorTrack, RGBA } from "./ir.js";

const RED: RGBA = [1, 0, 0, 1];
const BLUE: RGBA = [0, 0, 1, 1];
const bytes = (c: RGBA): number[] => c.map((v) => Math.round(v * 255));

describe("the colour of a track", () => {
  const at = (track: ColorTrack, frame: number): RGBA => evalColor({ palette: {} }, null, track, frame, [0, 0, 0, 1]);

  test("holds its first key until then and its last from then on", () => {
    const track: ColorTrack = { keys: [{ f: 5, c: RED }, { f: 10, c: BLUE }] };
    expect([0, 5, 10, 50].map((f) => at(track, f))).toEqual([RED, RED, BLUE, BLUE]);
    expect(at({ keys: [] }, 5)).toEqual([0, 0, 0, 1]);
  });

  test("changes at once where two keys are on one frame, on the first as well", () => {
    const track: ColorTrack = { keys: [{ f: 5, c: RED }, { f: 5, c: BLUE }, { f: 10, c: RED }] };
    expect([4.9, 5, 10].map((f) => at(track, f))).toEqual([RED, BLUE, RED]);
  });
});

describe("mixColor", () => {
  test("mixes by how light a colour looks, not by its numbers", () => {
    expect(bytes(mixColor([0, 0, 0, 1], [1, 1, 1, 1], 0.5))).toEqual([99, 99, 99, 255]);
    // From blue to yellow it goes by a light blue-grey and a green, never by the mud that the numbers have in the middle.
    const middle = mixColor([0, 0, 1, 1], [1, 1, 0, 1], 0.5);
    expect(Math.max(...middle.slice(0, 3))).toBeGreaterThan(0.55);
  });

  test("ends exactly where it is told to", () => {
    expect(mixColor(RED, [0, 0, 1, 0], 0)).toEqual(RED);
    expect(mixColor(RED, [0, 0, 1, 0], 1)).toEqual([0, 0, 1, 0]);
    expect(mixColor(RED, RED, 0.3)).toEqual(RED);
  });

  test("goes past its ends as an ease does, and never out of what a screen has", () => {
    for (const t of [-0.3, -0.05, 0.2, 0.5, 0.8, 1.05, 1.4]) {
      const c = mixColor([0.9, 0.1, 0.2, 0.9], [0.1, 0.8, 0.4, 0.2], t);
      for (const v of c) expect(v >= 0 && v <= 1, `${t}: ${c.join(" ")}`).toBe(true);
    }
    expect(mixColor([0.2, 0.2, 0.2, 1], [0.6, 0.6, 0.6, 1], 1.2)[0]).toBeGreaterThan(0.62);
  });

  test("a colour that cannot be seen has none to give", () => {
    // What fades in from nothing has its own colour all the way.
    const half = mixColor([0, 0, 0, 0], BLUE, 0.5);
    expect(half[3]).toBeCloseTo(0.5, 9);
    expect(bytes(half).slice(0, 3)).toEqual([0, 0, 255]);
    // Half seen, it counts half.
    expect(bytes(mixColor([1, 1, 1, 0.5], [0, 0, 0, 0.5], 0.5))).toEqual([99, 99, 99, 128]);
    expect(mixColor([1, 0, 0, 0], [0, 1, 0, 0], 0.5)[3]).toBe(0);
    expect(mixColor([1, 0, 0, 0], [0, 1, 0, 0], 0.5).every(Number.isFinite)).toBe(true);
  });

  test("has no dark place between two bright colours", () => {
    const light = (c: RGBA): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    for (const [a, b] of [[RED, BLUE], [RED, [0, 1, 0, 1]], [[1, 1, 0, 1], BLUE]] as [RGBA, RGBA][]) {
      for (let t = 0; t <= 1; t += 0.05) expect(light(mixColor(a, b, t))).toBeGreaterThanOrEqual(Math.min(light(a), light(b)) - 1e-9);
    }
  });
});
