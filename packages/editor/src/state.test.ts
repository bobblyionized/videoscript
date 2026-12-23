import { describe, expect, test } from "vitest";
import type { Diagnostic, Layer, Timeline, Track } from "@videoscript/lang";
import { layerOf, sceneOf as scene, timelineOf } from "@videoscript/lang/testing";
import type { StatePayload } from "./api.js";
import { alive, barTicks, clock, counts, layerRows, rulerTicks, seconds, takeSegments, takeState, timecode, type Project } from "./state.js";

const layer = (id: string, over: Partial<Layer> = {}): Layer => layerOf(id, { end: 180, fill: null, ...over });
const timeline = (over: Partial<Timeline> = {}): Timeline => timelineOf([], { duration: 180, ...over });
const problem = (severity: Diagnostic["severity"]): Diagnostic => ({ code: "E111", severity, file: "t.vs", line: 1, col: 1, endLine: 1, endCol: 1, message: "m" });
const payload = (over: Partial<StatePayload> = {}): StatePayload => ({ revision: 1, file: "t.vs", timeline: timeline(), diagnostics: [], segments: [], dirtyRanges: [], ...over });

describe("takeState", () => {
  const held = (over: Partial<StatePayload> = {}): Project => takeState(null, payload(over), true).project;

  test("the first state is taken whole", () => {
    const { project, picture, changed } = takeState(null, payload({ dirtyRanges: [[0, 180]] }), true);
    expect(project).toMatchObject({ revision: 1, file: "t.vs" });
    expect(picture).toBe(true);
    // Nothing was seen before it, so nothing has changed since.
    expect(changed).toEqual([]);
  });

  test("a new revision is a new picture, and says which frames are not what they were", () => {
    const next = takeState(held(), payload({ revision: 2, timeline: timeline({ name: "u" }), dirtyRanges: [[60, 120]] }), false);
    expect(next.picture).toBe(true);
    expect(next.changed).toEqual([[60, 120]]);
    expect(next.project.timeline!.name).toBe("u");
  });

  test("the same revision with other diagnostics keeps the very timeline that is shown", () => {
    const before = held();
    const next = takeState(before, payload({ diagnostics: [problem("error")], dirtyRanges: [[0, 180]] }), false);
    expect(next.picture).toBe(false);
    expect(next.changed).toEqual([]);
    expect(next.project.timeline).toBe(before.timeline);
    expect(next.project.diagnostics).toHaveLength(1);
  });

  test("after a reconnect the revision proves nothing: another server may count from 1 again", () => {
    const before = held();
    const other = takeState(before, payload({ timeline: timeline({ name: "u" }) }), true);
    expect(other.picture).toBe(true);
    expect(other.project.timeline!.name).toBe("u");
    // The same piece under another number is the same picture: nothing is drawn again.
    const same = takeState(before, payload({ revision: 7 }), true);
    expect(same.picture).toBe(false);
    expect(same.project.revision).toBe(7);
    expect(same.project.timeline).toBe(before.timeline);
  });

  test("a server that has no timeline does not take away the one that is held, unless it is of another file", () => {
    const before = held({ segments: [{ index: 0, start: 0, end: 60, hash: "a", cached: true }] });
    const broken = takeState(before, payload({ revision: 0, timeline: null, diagnostics: [problem("error")] }), true);
    expect(broken.picture).toBe(false);
    expect(broken.project.timeline).toBe(before.timeline);
    expect(broken.project.segments).toEqual(before.segments);
    const another = takeState(before, payload({ revision: 0, file: "other.vs", timeline: null }), true);
    expect(another.picture).toBe(true);
    expect(another.project.timeline).toBeNull();
  });
});

describe("a state whose segments are still being worked out", () => {
  const segment = (hash: string) => ({ index: 0, start: 0, end: 60, hash, cached: false });
  const held = takeState(null, payload({ segments: [segment("a")] }), true).project;
  const early = takeState(held, payload({ revision: 2, timeline: timeline({ name: "u" }), segments: null }), false);

  test("is a new picture at once, with the segments there were until its own are known", () => {
    expect(early).toMatchObject({ picture: true, changed: [], project: { revision: 2, timeline: { name: "u" }, segments: [segment("a")] } });
    const late = takeSegments(early.project, { type: "segments", revision: 2, segments: [segment("b")], dirtyRanges: [[0, 60]] });
    expect(late).toEqual({ ...early.project, segments: [segment("b")] });
    expect(late!.timeline).toBe(early.project.timeline);
  });

  test("has none when it is the first of its file", () => {
    expect(takeState(null, payload({ segments: null }), true).project.segments).toEqual([]);
    expect(takeState(held, payload({ file: "other.vs", segments: null }), true).project.segments).toEqual([]);
  });

  test("segments of another revision are not taken", () => {
    const message = { type: "segments" as const, segments: [segment("b")], dirtyRanges: [] };
    expect(takeSegments(early.project, { ...message, revision: 1 })).toBeNull();
    expect(takeSegments(null, { ...message, revision: 2 })).toBeNull();
    expect(takeSegments(takeState(null, payload({ revision: 0, timeline: null }), true).project, { ...message, revision: 0 })).toBeNull();
  });
});

describe("layerRows", () => {
  test("each layer once, in source order, under its group and one step in", () => {
    const rows = layerRows(timeline({
      layers: [layer("bg", { kind: "backdrop" }), layer("card", { kind: "group" }), layer("face", { parent: "card" }), layer("inner", { kind: "group", parent: "card" }), layer("dot", { parent: "inner" }), layer("after")],
    }));
    expect(rows.map((r) => [r.id, r.depth])).toEqual([["bg", 0], ["card", 0], ["face", 1], ["inner", 1], ["dot", 2], ["after", 0]]);
  });

  test("a child that is listed away from its group is still put under it; one whose group is not there, or that is in a ring, is not lost", () => {
    const rows = layerRows(timeline({
      layers: [layer("early", { parent: "g" }), layer("other"), layer("g", { kind: "group" }), layer("orphan", { parent: "gone" }), layer("a", { parent: "b" }), layer("b", { parent: "a" })],
    }));
    expect(rows.map((r) => r.id).sort()).toEqual(["a", "b", "early", "g", "orphan", "other"]);
    const at = (id: string): number => rows.findIndex((r) => r.id === id);
    expect(at("early")).toBe(at("g") + 1);
  });

  test("where a layer is written: the line, and the file when that is not the script", () => {
    const at = (file: string, line: number): Timeline["statements"][string] => ({ file, line, start: 0, end: 1 });
    const tl = timeline({ layers: [layer("dot.1"), layer("dot.1.ring"), layer("x")], statements: { "dot.1": at("t.vs", 4), "dot.1.ring": at("parts.vs", 9) } });
    expect(layerRows(tl, "t.vs").map((r) => r.line)).toEqual(["line 4", "line 9 of parts.vs", null]);
  });

  test("where a layer moves: between keys that differ, not over a hold or a step", () => {
    const track = (...keys: Track["keys"]): Track => ({ keys });
    const [row] = layerRows(timeline({
      layers: [layer("x", {
        tracks: {
          posX: track({ f: 10, v: 0 }, { f: 40, v: 5 }, { f: 60, v: 5 }, { f: 80, v: 9 }),
          opacity: track({ f: 30, v: 0 }, { f: 50, v: 1 }),
          scaleX: track({ f: 100, v: 1 }, { f: 120, v: 2, ease: { kind: "hold" } }),
        },
      })],
    }));
    expect(row!.moves).toEqual([[10, 50], [60, 80]]);
  });

  test("moves are held to the layer's own time", () => {
    const [row] = layerRows(timeline({ layers: [layer("x", { start: 20, end: 60, tracks: { rotate: { keys: [{ f: 0, v: 0 }, { f: 90, v: 90 }] } } })] }));
    expect(row).toMatchObject({ start: 20, end: 60, moves: [[20, 60]] });
  });

  test("what a layer shows is said in words: a text's own, an image's file", () => {
    const rows = layerRows(timeline({
      sources: { abc: { id: "abc", kind: "image", path: "media/still.png", duration: 0, width: 1, height: 1 } },
      layers: [
        layer("t", { kind: "text", words: "Halo\n One" }),
        layer("i", { kind: "image", source: "abc" }), layer("m", { kind: "image", source: "missing:badge" }), layer("s"),
      ],
    }));
    expect(rows.map((r) => r.words)).toEqual(["Halo One", "still.png", "badge", ""]);
  });

  test("what goes round something is a row beside it, for as long as both are there, and moves when it does", () => {
    const rows = layerRows(timeline({
      layers: [
        layer("g", { kind: "group", start: 10 }),
        layer("r:home", { kind: "group", parent: "g", of: "r", start: 20, end: 90, tracks: { posX: { keys: [{ f: 30, v: 0 }, { f: 50, v: 9 }] } } }), layer("r", { parent: "r:home", end: 60 }),
        layer("title", { parent: "g", start: 20, end: 90 }), layer("after"),
      ],
    }));
    expect(rows.map((r) => [r.id, r.depth, r.start, r.end])).toEqual([["g", 0, 10, 180], ["r", 1, 20, 60], ["title", 1, 20, 90], ["after", 0, 0, 180]]);
    expect(rows[1]!.moves).toEqual([[30, 50]]);
  });

  test("a text in pieces is one text", () => {
    const rows = layerRows(timeline({
      layers: [layer("t", { kind: "group", words: "make it now" }), layer("t:1", { kind: "text", parent: "t", of: "t", words: "make it" }), layer("t:2", { kind: "text", parent: "t", of: "t", words: "now" }), layer("s")],
    }));
    expect(rows.map((r) => [r.id, r.kind, r.words])).toEqual([["t", "text", "make it now"], ["s", "shape", ""]]);
  });

  test("a drawing in parts, and a picture in several colours, is one shape", () => {
    const rows = layerRows(timeline({
      layers: [
        layer("mark", { kind: "group" }), layer("mark.1", { parent: "mark", of: "mark" }), layer("mark.2", { parent: "mark", of: "mark" }),
        layer("cat", { kind: "group" }), layer("cat:1", { parent: "cat", of: "cat" }),
        layer("g:home", { kind: "group", of: "g" }), layer("g", { kind: "group", parent: "g:home" }),
      ],
      statements: { mark: { file: "a.vs", line: 3, start: 0, end: 9, drawing: { name: "badge", w: 9, h: 9, parts: 2 } } },
    }));
    expect(rows.map((r) => [r.id, r.kind, r.words])).toEqual([["mark", "shape", "badge"], ["cat", "shape", ""], ["g", "group", ""]]);
  });

  test("a text in pieces moves when its colours do, which are on the pieces", () => {
    const red = { f: 10, v: [1, 0, 0, 1] as const };
    const colors = (to: number) => ({ fill: { keys: [red, { f: to, v: [0, 0, 1, 1] as const }] } });
    const [row] = layerRows(timeline({
      layers: [
        layer("t", { kind: "group", words: "a b", tracks: { x: { keys: [{ f: 0, v: 0 }, { f: 5, v: 9 }] } } }),
        layer("t:1", { kind: "text", parent: "t", of: "t", words: "a", colors: colors(20) } as never),
        layer("t:2", { kind: "text", parent: "t", of: "t", words: "b", colors: colors(30) } as never),
      ],
    }));
    expect(row!.moves).toEqual([[0, 5], [10, 30]]);
  });

  test("a block over something is part of what that does, and a text that is typed moves while it is", () => {
    const rows = layerRows(timeline({
      layers: [
        layer("card"), layer("card/in", { of: "card", end: 10, tracks: { wipeIn: { keys: [{ f: 0, v: 0 }, { f: 10, v: 1 }] } } }),
        layer("t", { kind: "group", words: "ab" }), layer("t.1", { kind: "text", parent: "t", of: "t", words: "a" }), layer("t.2", { kind: "text", parent: "t", of: "t", words: "b", start: 4 }), layer("t/cursor", { parent: "t", of: "t" }),
      ],
      statements: { t: { file: "t.vs", line: 3, start: 0, end: 90, moves: [{ line: "type", start: 0, end: 4, way: "in", does: "" }] } },
    }));
    expect(rows.map((r) => [r.id, r.moves])).toEqual([["card", [[0, 10]]], ["t", [[0, 4]]]]);
  });

  test("a text and its letters are one row, also where a word of it is a group", () => {
    const come = (from: number, to: number): Record<string, Track> => ({ opacity: { keys: [{ f: from, v: 0 }, { f: to, v: 1 }] } });
    const piece = (id: string, over: Partial<Layer>): Layer => layer(id, { kind: "text", parent: "t", of: "t", ...over });
    const rows = layerRows(timeline({
      layers: [
        layer("t", { kind: "group", words: "a bc" }), piece("t.1", { words: "a", tracks: come(0, 10) }),
        piece("t.2", { kind: "group", words: "bc", tracks: come(20, 30) }), piece("t.2:1", { parent: "t.2", words: "b" }), piece("t.2:2", { parent: "t.2", words: "c" }), layer("s"),
      ],
    }));
    expect(rows.map((r) => [r.id, r.kind, r.words, r.moves])).toEqual([["t", "text", "a bc", [[0, 10], [20, 30]]], ["s", "shape", "", []]]);
  });

  test("a layer is on screen only while the groups around it are", () => {
    const rows = layerRows(timeline({ layers: [layer("g", { kind: "group", start: 60, end: 120 }), layer("x", { parent: "g", start: 0, end: 180 })] }));
    expect(rows.map((r) => alive(r, 59))).toEqual([false, false]);
    expect(rows.map((r) => alive(r, 60))).toEqual([true, true]);
    expect(rows.map((r) => alive(r, 120))).toEqual([false, false]);
  });
});

describe("the ruler", () => {
  /** An upper bound for a label's width in the page's 11 px JetBrains Mono (0.6 em a character). */
  const room = (label: string): number => label.length * 6.6;

  test("labels never run into each other, and there are always some, whatever the length and the width", () => {
    for (const fps of [10, 24, 29.97, 60, 240]) {
      for (const length of [1, 0.4, 2, 6, 59, 61, 600, 3599, 3601, 36_000, 4_000_000]) {
        for (const width of [300, 760, 1400, 2400]) {
          const duration = Math.max(1, Math.round(length * fps));
          const labelled = rulerTicks(duration, fps, width).filter((t) => t.label !== "");
          const what = `${length} s at ${fps} on ${width} px`;
          expect(labelled.length, what).toBeGreaterThanOrEqual(1);
          expect(labelled.length, what).toBeLessThan(80);
          expect(labelled[0], what).toMatchObject({ x: 0 });
          for (const [i, tick] of labelled.slice(1).entries()) expect(tick.x - labelled[i]!.x, `${what}: "${labelled[i]!.label}" and "${tick.label}"`).toBeGreaterThan(room(labelled[i]!.label) + 8);
          // Each says its own time, so no two say the same.
          expect(new Set(labelled.map((t) => t.label)).size, what).toBe(labelled.length);
        }
      }
    }
  });

  test("ticks go up, stay on the ruler and are not a grey smear", () => {
    const ticks = rulerTicks(18_000, 30, 760);
    for (const [i, tick] of ticks.slice(1).entries()) expect(tick.x - ticks[i]!.x).toBeGreaterThanOrEqual(5);
    expect(ticks.at(-1)!.x).toBeLessThanOrEqual(760);
  });

  test("seconds while there are few, minutes when there are many", () => {
    expect(rulerTicks(180, 30, 760).filter((t) => t.label).map((t) => t.label)).toEqual(["0s", "1s", "2s", "3s", "4s", "5s"]);
    expect(rulerTicks(18_000, 30, 760).filter((t) => t.label).map((t) => t.label).slice(0, 3)).toEqual(["0:00", "1:00", "2:00"]);
    expect(rulerTicks(12, 30, 760).filter((t) => t.label).map((t) => t.label)).toContain("0.2s");
  });

  test("a piece without a length has no ticks", () => {
    expect(rulerTicks(0, 30, 760)).toEqual([]);
    expect(rulerTicks(180, 0, 760)).toEqual([]);
    expect(rulerTicks(180, 30, 0)).toEqual([]);
  });

  test("bars are where the tempo puts them, counted from 1, and thinned out by whole powers of two", () => {
    // 120 beats a minute: a bar is 2 s, 60 frames.
    const bars = barTicks({ bpm: 120, offset: 0 }, 180, 30, 900).filter((t) => t.label);
    expect(bars.map((t) => [t.label, t.x])).toEqual([["1", 0], ["2", 300], ["3", 600]]);
    // The first bar begins at the offset.
    expect(barTicks({ bpm: 120, offset: 0.5 }, 180, 30, 900).filter((t) => t.label).map((t) => [t.label, t.x])).toEqual([["1", 75], ["2", 375], ["3", 675]]);
    // Beats between them while there is room.
    expect(barTicks({ bpm: 120, offset: 0 }, 180, 30, 900).length).toBe(12);
    const many = barTicks({ bpm: 174, offset: 0 }, 18_000, 30, 760).filter((t) => t.label);
    for (const [i, tick] of many.slice(1).entries()) expect(tick.x - many[i]!.x).toBeGreaterThan(room(many[i]!.label) + 8);
    const step = Number(many[1]!.label) - Number(many[0]!.label);
    expect(Math.log2(step) % 1).toBe(0);
  });

  test("a tempo that is no tempo has no bars", () => {
    for (const bpm of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(barTicks({ bpm, offset: 0 }, 180, 30, 900)).toEqual([]);
  });
});

test("the timecode is in seconds, as the file is, and no two frames share one", () => {
  expect(timecode(0, 30)).toBe("00:00.00");
  expect(timecode(96, 30)).toBe("00:03.20");
  expect(timecode(18_000, 30)).toBe("10:00.00");
  expect(timecode(30 * 3725, 30)).toBe("1:02:05.00");
  // A frame's own hundredth, never the one after it: 59.99 does not become 60.00.
  expect(timecode(3599, 60)).toBe("00:59.98");
  expect(new Set(Array.from({ length: 60 }, (_, f) => timecode(f, 60))).size).toBe(60);
  expect(timecode(5, 0)).toBe("00:00.00");
});

test("a length in seconds, and a time on the ruler", () => {
  expect(seconds(180, 30)).toBe("6 s");
  expect(seconds(185, 30)).toBe("6.17 s");
  expect(seconds(18_000, 30)).toBe("10 min");
  expect(seconds(18_300, 30)).toBe("10 min 10 s");
  expect(clock(75, false)).toBe("1:15");
  expect(clock(3675, false)).toBe("1:01:15");
  expect(clock(7, true)).toBe("7s");
});

test("problems are counted by what they are", () => {
  expect(counts([])).toEqual({ errors: 0, warnings: 0, words: "" });
  expect(counts([problem("error")]).words).toBe("1 error");
  expect(counts([problem("warning"), problem("warning")]).words).toBe("2 warnings");
  expect(counts([problem("error"), problem("error"), problem("warning"), problem("info")])).toEqual({ errors: 2, warnings: 1, words: "2 errors, 1 warning" });
});
