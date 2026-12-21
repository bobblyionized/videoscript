import { describe, expect, test } from "vitest";
import { sha256 } from "../node/hash.js";
import { EASINGS } from "./easing.js";
import type { Layer, Timeline } from "./ir.js";
import { SEGMENT_SECONDS, dirtySegments, segmentKey, segmentRanges, type ExportSettings } from "./segments.js";

const settings: ExportSettings = { codec: "avc", bitrate: 12e6, engine: "test" };

function tl(over: Partial<Timeline> = {}, layers: Layer[] = []): Timeline {
  return {
    version: 2, name: "t", width: 1080, height: 1920, fps: 30, duration: 90, tempo: null, palette: {},
    sources: {}, layers, camera: { lens: 50, tracks: {} }, finish: {}, audio: [], marks: {}, scenes: [], statements: {},
    ...over,
  };
}

const moving = (endKeyFrame: number, endValue: number): Layer => ({
  id: "a", kind: "shape", parent: null, scene: null, start: 0, end: 90,
  shape: { kind: "rect", w: 100, h: 100, radius: 0 }, text: null, source: null,
  fill: { kind: "solid", color: [1, 1, 1, 1] }, stroke: null, shadow: null,
  tracks: { posX: { keys: [{ f: 0, v: 0 }, { f: 70, v: 0, ease: { kind: "hold" } }, { f: endKeyFrame, v: endValue, ease: EASINGS.linear! }] } },
  anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true,
});

describe("segments", () => {
  test("a timeline is cut into two-second ranges, the last one shorter", () => {
    expect(SEGMENT_SECONDS).toBe(2);
    expect(segmentRanges(tl()).map((s) => [s.index, s.start, s.end])).toEqual([[0, 0, 60], [1, 60, 90]]);
    expect(segmentRanges(tl({ duration: 0 }))).toEqual([]);
    expect(segmentRanges(tl({ duration: 120 })).map((s) => [s.start, s.end])).toEqual([[0, 60], [60, 120]]);
  });

  test("different ranges and different settings give different keys", () => {
    const t = tl({}, [moving(80, 500)]);
    expect(segmentKey(t, 0, 60, settings)).not.toBe(segmentKey(t, 60, 90, settings));
    expect(segmentKey(t, 0, 60, settings)).not.toBe(segmentKey(t, 0, 60, { ...settings, bitrate: 8e6 }));
    expect(segmentKey(t, 0, 60, settings)).toBe(segmentKey(tl({}, [moving(80, 500)]), 0, 60, settings));
    expect(sha256(segmentKey(t, 0, 60, settings))).toMatch(/^[0-9a-f]{64}$/);
  });

  test("a change outside a segment leaves its key unchanged", () => {
    const before = tl({}, [moving(80, 500)]);
    const after = tl({}, [moving(80, 900)]);
    expect(segmentKey(after, 0, 60, settings)).toBe(segmentKey(before, 0, 60, settings));
    expect(segmentKey(after, 60, 90, settings)).not.toBe(segmentKey(before, 60, 90, settings));
  });

  test("dirtySegments lists new and changed segments", () => {
    const a = [{ index: 0, start: 0, end: 60, hash: "a" }];
    expect(dirtySegments(a, [{ index: 0, start: 0, end: 60, hash: "a" }, { index: 1, start: 60, end: 90, hash: "b" }])).toEqual([1]);
    expect(dirtySegments(a, [{ index: 0, start: 0, end: 60, hash: "z" }])).toEqual([0]);
    expect(dirtySegments(a, [{ index: 0, start: 0, end: 30, hash: "a" }])).toEqual([0]);
    expect(dirtySegments([], [])).toEqual([]);
  });

  test("sha256 is the standard hex digest", () => {
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
