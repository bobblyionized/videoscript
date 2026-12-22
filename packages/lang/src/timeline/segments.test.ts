import { describe, expect, test } from "vitest";
import { compile } from "../compile/compile.js";
import { sha256 } from "../node/hash.js";
import { inputOf, layerOf, timelineOf } from "../testing.js";
import { EASINGS } from "./easing.js";
import type { Layer, Timeline } from "./ir.js";
import { SEGMENT_SECONDS, dirtySegments, frameKeys, segmentKey, segmentRanges, videoSize, type ExportSettings } from "./segments.js";

const settings: ExportSettings = { codec: "avc", bitrate: 12e6, engine: "test", scale: 1 };

/** The key of some frames of a piece, worked out from nothing else. */
const keyOf = (tl: Timeline, start: number, end: number, by = settings): string => {
  const key = frameKeys(tl, sha256);
  return segmentKey(tl, Array.from({ length: end - start }, (_, i) => key(start + i)), by);
};

const tl = (over: Partial<Timeline> = {}, layers: Layer[] = []): Timeline => timelineOf(layers, over);

const moving = (endKeyFrame: number, endValue: number): Layer =>
  layerOf("a", { tracks: { posX: { keys: [{ f: 0, v: 0 }, { f: 70, v: 0, ease: { kind: "hold" } }, { f: endKeyFrame, v: endValue, ease: EASINGS.linear! }] } } });

describe("segments", () => {
  test("a timeline is cut into two-second ranges, the last one shorter", () => {
    expect(SEGMENT_SECONDS).toBe(2);
    expect(segmentRanges(tl()).map((s) => [s.index, s.start, s.end])).toEqual([[0, 0, 60], [1, 60, 90]]);
    expect(segmentRanges(tl({ duration: 0 }))).toEqual([]);
    expect(segmentRanges(tl({ duration: 120 })).map((s) => [s.start, s.end])).toEqual([[0, 60], [60, 120]]);
  });

  test("a part of a piece is cut where the whole is, so that the two share what they have in common", () => {
    const of = (from?: number, to?: number) => segmentRanges(tl({ duration: 200 }), from, to).map((s) => [s.index, s.start, s.end]);
    expect(of()).toEqual([[0, 0, 60], [1, 60, 120], [2, 120, 180], [3, 180, 200]]);
    expect(of(60)).toEqual([[1, 60, 120], [2, 120, 180], [3, 180, 200]]);
    expect(of(0, 120)).toEqual([[0, 0, 60], [1, 60, 120]]);
    // What begins or ends between two cuts has a shorter piece there, and whole ones in between.
    expect(of(50, 185)).toEqual([[0, 50, 60], [1, 60, 120], [2, 120, 180], [3, 180, 185]]);
    expect(of(70, 80)).toEqual([[1, 70, 80]]);
    expect(of(80, 80)).toEqual([]);
  });

  test("a half-sized draft has a key of its own", () => {
    const t = tl({}, [moving(80, 500)]);
    expect(keyOf(t, 0, 60, { ...settings, scale: 0.5 })).not.toBe(keyOf(t, 0, 60));
  });

  test("a draft is half as wide and half as high, in even numbers as a video needs them", () => {
    const of = (width: number, height: number): [number, number] => {
      const { width: w, height: h } = videoSize({ width, height }, 0.5);
      return [w, h];
    };
    expect(of(1080, 1920)).toEqual([540, 960]);
    expect(of(1080, 1350)).toEqual([540, 676]);
    expect(of(1082, 1078)).toEqual([542, 540]);
    expect([of(2, 2), of(4, 6)]).toEqual([[2, 2], [2, 4]]);
    // The whole size is the piece's, whatever that is: one that no video can have is for others to say.
    expect(videoSize({ width: 101, height: 57 }, 1)).toEqual({ width: 101, height: 57 });
  });

  test("a key is short, whatever is on the frames: each of them is in it by its hash", () => {
    const many = Array.from({ length: 200 }, (_, i) => layerOf(`l${i}`, { tracks: { posX: { keys: [{ f: 0, v: i }] } } }));
    expect(keyOf(tl({}, many), 0, 60).length).toBeLessThan(60 * 70 + 200);
  });

  test("the hash of a frame holds what it is drawn from and nothing else of the piece", () => {
    const [short, long] = [tl({}, [moving(80, 500)]), tl({ duration: 300, name: "other", marks: { hit: 9 } }, [moving(80, 500)])];
    expect(frameKeys(long, sha256)(30)).toBe(frameKeys(short, sha256)(30));
    expect(frameKeys(short, sha256)(75)).not.toBe(frameKeys(short, sha256)(76));
  });

  test("different ranges and different settings give different keys", () => {
    const t = tl({}, [moving(80, 500)]);
    expect(keyOf(t, 0, 60, settings)).not.toBe(keyOf(t, 60, 90, settings));
    expect(keyOf(t, 0, 60, settings)).not.toBe(keyOf(t, 0, 60, { ...settings, bitrate: 8e6 }));
    expect(keyOf(t, 0, 60, settings)).toBe(keyOf(tl({}, [moving(80, 500)]), 0, 60, settings));
    expect(sha256(keyOf(t, 0, 60, settings))).toMatch(/^[0-9a-f]{64}$/);
  });

  test("a change outside a segment leaves its key unchanged", () => {
    const before = tl({}, [moving(80, 500)]);
    const after = tl({}, [moving(80, 900)]);
    expect(keyOf(after, 0, 60, settings)).toBe(keyOf(before, 0, 60, settings));
    expect(keyOf(after, 60, 90, settings)).not.toBe(keyOf(before, 60, 90, settings));
  });

  describe("what a layer is called is no part of the picture", () => {
    const keysOf = (...lines: string[]): string[] => {
      const { timeline } = compile(inputOf(['project "t" 200x200 @30', ...lines, ""].join("\n")));
      return segmentRanges(timeline!).map((s) => keyOf(timeline!, s.start, s.end, settings));
    };
    const piece = (name: string, id: string, ...more: string[]): string[] =>
      keysOf("rect 9 9", `scene ${name} for 6s:`, "  bg black", ...more, `  rect 40 40${id}`, "  ellipse 20 20 at 5s", "scene last for 2s:", "  ellipse 10 10");
    const before = piece("one", "");

    test("naming an element leaves every key alone", () => {
      expect(before).toHaveLength(4);
      expect(piece("one", "  #card")).toEqual(before);
    });
    test("renaming a scene does too", () => {
      expect(piece("opening", "")).toEqual(before);
    });
    test("an element that comes late changes the keys from there on, wherever in the file it is written", () => {
      // It takes the number of the one after it, so every element of the scene has another ID than before.
      const after = piece("one", "", "  poly 3 5 at 4.5s for 1s");
      expect(after.map((key, i) => key === before[i])).toEqual([true, true, false, true]);
    });
    test("the colour of a flash changes the keys of the frames it is on, and no other", () => {
      const flash = (color: string): string[] => keysOf("scene one for 6s:", "  rect 40 40", `  flash ${color} 4f at 3s`);
      const white = flash("white");
      expect(flash("red").map((key, i) => key === white[i])).toEqual([true, false, true]);
      const none = keysOf("scene one for 6s:", "  rect 40 40");
      expect(flash("red").map((key, i) => key === none[i])).toEqual([true, false, true]);
    });
    test("what is drawn still counts", () => {
      const other = keysOf("rect 9 9", "scene one for 6s:", "  bg black", "  rect 41 40", "  ellipse 20 20 at 5s", "scene last for 2s:", "  ellipse 10 10");
      expect(other.map((key, i) => key === before[i])).toEqual([false, false, false, true]);
    });
  });

  describe("the letters of a text", () => {
    const letters = (...xs: number[]) => ({ kind: "glyphs" as const, size: 100, w: 200, h: 120, glyphs: xs.map((x) => ({ g: "Inter:400:7:00c0ffee", x, y: 90 })) });
    const word = (id: string, x: number, shape: NonNullable<Layer["shape"]>): Layer => layerOf(id, { kind: "text", words: id, shape, end: 60, tracks: { posX: { keys: [{ f: 0, v: x }, { f: 60, v: x + 60, ease: EASINGS.linear! }] } } });
    const key = (...layers: Layer[]): string => keyOf(tl({ duration: 60 }, layers), 0, 60);

    test("are written and hashed once, however many frames show them: a piece has thousands of them on each", () => {
      const asked: string[] = [];
      const hash = (text: string): string => {
        asked.push(text);
        return sha256(text);
      };
      const shared = letters(0, 40, 80);
      const keys = frameKeys(tl({ duration: 60 }, [word("a", 0, shared), word("b", 500, shared), word("c", 900, letters(0, 41))]), hash);
      for (let f = 0; f < 60; f++) keys(f);
      expect(asked.filter((text) => text.includes("00c0ffee"))).toHaveLength(2);
      expect(asked).toHaveLength(62);
    });

    test("count: which they are, where they stand, and which layer has them", () => {
      const [one, other] = [letters(0, 40), letters(0, 41)];
      const keys = [
        key(word("a", 0, one), word("b", 500, other)), key(word("a", 0, other), word("b", 500, one)), key(word("a", 0, one), word("b", 500, one)),
        key(word("a", 0, { ...one, at: { x: 0.5, y: 0 } }), word("b", 500, other)), key(word("a", 0, letters(0, 40.001)), word("b", 500, other)),
        key(word("a", 0, { ...one, glyphs: [{ g: "Inter:400:7:00c0ffef", x: 0, y: 90 }, one.glyphs[1]!] }), word("b", 500, other)),
      ];
      expect(new Set(keys).size).toBe(keys.length);
    });

    test("are the same letters when another compile has written them", () => {
      const one = letters(0, 40);
      expect(key(word("a", 0, letters(0, 40)), word("b", 500, letters(0, 40)))).toBe(key(word("a", 0, one), word("b", 500, one)));
    });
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
