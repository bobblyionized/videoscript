import { describe, expect, it } from "vitest";
import { Random } from "../expand/random.js";
import { delays } from "../expand/stagger.js";
import { hasMotion } from "../board.js";
import { explainAt } from "../explain.js";
import { codesOf, compileOk } from "../testing.js";
import { evalEase } from "../timeline/easing.js";
import type { EaseSpec, Layer, Timeline, Track } from "../timeline/ir.js";
import { evalTrack } from "../timeline/tracks.js";
import { compile } from "./compile.js";

const head = 'project "t" 100x100 @10\n';
/** A scene of six seconds, from line 2 on. The first line of `body` is line 3; every other line has its own indentation. */
const scene = (body: string): string => `${head}scene a for 6s:\n  ${body}\n`;
/** The same after some lines at the top level. */
const piece = (top: string, body: string): string => `${head}${top}scene a for 6s:\n  ${body}\n`;

const rnd = new Random(1, "test");
const messagesOf = (text: string): string[] => compile({ file: "t.vs", text, sources: {}, fonts: ["Inter"] }).diagnostics.map((d) => d.message);
/** The one layer of a scene that has a rect with this line in it. */
const rectWith = (...lines: string[]): Layer => compileOk(scene(["rect 10 10:", ...lines.map((l) => `    ${l}`)].join("\n"))).layers[0]!;
const pairs = (track: Track): [number, number][] => track.keys.map((k) => [k.f, k.v]);
/** The keys of the first track that a line writes. */
const keys = (line: string): [number, number][] => pairs(Object.values(rectWith(line).tracks)[0]!);
const starts = (...elements: string[]): number[] => compileOk(scene(elements.join("\n  "))).layers.map((l) => l.start);
const bounds = (...elements: string[]): [number, number][] => compileOk(scene(elements.join("\n  "))).layers.map((l) => [l.start, l.end]);
/** Where a scene of one second, with this element, ends the element. A scene of one second, `next`, comes after it. */
const endOf = (name: string, element: string, next: string): number =>
  compileOk(`${head}scene ${name} for 1s:\n  ${element}\nscene ${next} for 1s:\n  rect 1 1\n`).layers[0]!.end;
const easeOf = (ease: string): EaseSpec => rectWith(`rotate 0deg -> 1deg ease ${ease}`).tracks.rotate!.keys[1]!.ease!;
const positionOf = (tl: Timeline, f: number): [number, number] => {
  const { posX, posY } = tl.layers[0]!.tracks;
  return [evalTrack(posX, f, NaN), evalTrack(posY, f, NaN)];
};
const groups = (tl: Timeline): Layer[] => tl.layers.filter((l) => l.kind === "group");

describe("the plan's tests", () => {
  it.each([
    ["start", [0, 2, 4, 6, 8]], ["end", [8, 6, 4, 2, 0]], ["center", [4, 2, 0, 2, 4]], ["edges", [0, 2, 4, 2, 0]],
  ] as const)("staggers five from the %s", (from, want) => expect(delays(5, { each: 2 }, from, rnd)).toEqual(want));
  it("lets the two middle ones of four start together", () => expect(delays(4, { each: 2 }, "center", rnd)).toEqual([2, 0, 0, 2]));
  it("spreads a total", () => expect(delays(5, { total: 20 }, "start", rnd)).toEqual([0, 5, 10, 15, 20]));
  it("shuffles without losing one", () => expect([...delays(9, { each: 1 }, "random", rnd)].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]));
  it("moves a copy's start and tells it by how much", () => {
    const tl = compileOk(piece("", "repeat 3 stagger 2f:  #d\n    rect 4 4:\n      opacity 100% -> 0% over 2f at (6f + $d)"));
    expect(tl.layers.filter((l) => l.kind === "group").map((l) => l.start)).toEqual([0, 2, 4]);
    // Each copy's own time starts with it, so the delay counts twice for what is written so.
    expect(tl.layers.filter((l) => l.kind === "shape").map((l) => l.tracks.opacity!.keys[0]!.f)).toEqual([6, 10, 14]);
  });
  it.each([
    ["opacity 0% -> 100% over 2f -> hold 3f -> 0% over 2f", [[0, 0], [2, 1], [5, 1], [7, 0]]],
    ["rotate 0deg -> 90deg over 2f every 5f times 2", [[0, 0], [2, 90], [5, 90], [5, 0], [7, 90]]],
  ])("writes the keys of %s", (line, want) => expect(keys(line)).toEqual(want));
  it("starts with and after the statement before", () => {
    expect(starts("rect 4 4 at 3f for 4f", "rect 4 4 at <+1f", "rect 4 4 at 2f for 4f", "rect 4 4 at >-1f")).toEqual([3, 4, 2, 5]);
    expect(codesOf(scene("rect 4 4 at >"))).toEqual(["E308 3:15"]);
  });
  it("lives past its scene when it says so", () => expect(endOf("a", "rect 4 4 until b.start+5f", "b")).toBe(15));
  it("overshoots by three tenths with a damping of 0.36, as R5's card does", () => {
    const peak = Math.max(...Array.from({ length: 400 }, (_, i) => evalEase(easeOf("spring(0.36)"), i / 400)));
    expect(peak - 1).toBeGreaterThan(0.27);
    expect(peak - 1).toBeLessThan(0.33);
    expect(Math.max(...Array.from({ length: 400 }, (_, i) => evalEase(easeOf("spring(1)"), i / 400)))).toBeLessThanOrEqual(1);
  });
  it("moves smoothly through every point at an even speed", () => {
    const tl = compileOk(scene("rect 4 4:\n    pos 0px 0px -> 50px 50px -> 100px 0px smooth ease linear over 20f"));
    const p = Array.from({ length: 21 }, (_, f) => positionOf(tl, f));
    expect(p[10]![0]).toBeCloseTo(50, 1);
    const speeds = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]));
    expect(Math.max(...speeds) / Math.min(...speeds)).toBeLessThan(1.05);
  });
});

describe("stagger and spread", () => {
  const delaysOf = (line: string, top = ""): number[] => groups(compileOk(piece(top, `${line}\n    rect 4 4`))).map((l) => l.start);
  it.each([
    ["repeat 4 stagger 3f:", [0, 3, 6, 9]],
    ["repeat 4 stagger 3f from end:", [9, 6, 3, 0]],
    ["repeat 4 spread 6f:", [0, 2, 4, 6]],
    ["repeat 5 spread 6f from center:", [6, 3, 0, 3, 6]],
    ["repeat 3 stagger 3f at 5f:", [5, 8, 11]],
    ["repeat 1 stagger 3f:", [0]],
    ["repeat 1 spread 3f from end:", [0]],
    ["repeat 0 stagger 3f:", []],
    ["repeat 2x2 stagger 1f:", [0, 1, 2, 3]],
    ["each c in red, blue, white stagger 4f:", [0, 4, 8]],
    ["each c in red, blue spread 4f from end at 1s:", [14, 10]],
    ["repeat 3 stagger 0f:", [0, 0, 0]],
    ["repeat 3 stagger (2f + 1f):", [0, 3, 6]],
  ])("%s", (line, want) => expect(delaysOf(line)).toEqual(want));
  it("keeps the unit, so that half a beat stays half a beat", () => {
    expect(delaysOf("repeat 3 stagger 0.5b:", "tempo 120\n")).toEqual([0, 3, 5]);
    expect(delaysOf("repeat 3 stagger gap:", "let gap = 200ms\n")).toEqual([0, 2, 4]);
  });
  it("takes its order from a word that a part is given", () => {
    const tl = compileOk(piece("def row(way):\n  repeat 3 stagger 1f from way:\n    rect 4 4\n", "use row(end)"));
    expect(groups(tl).slice(1).map((l) => l.start)).toEqual([2, 1, 0]);
  });
  it("shuffles the same way every time, each loop in its own", () => {
    const line = "repeat 9 stagger 1f from random:\n    rect 4 4";
    const tl = compileOk(scene(`${line}\n  ${line}`));
    const [a, b] = [groups(tl).slice(0, 9).map((l) => l.start), groups(tl).slice(9).map((l) => l.start)];
    expect([...a].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(a).not.toEqual(b);
    expect(groups(compileOk(scene(`${line}\n  ${line}`))).slice(0, 9).map((l) => l.start)).toEqual(a);
  });
  it("lasts as long for each copy with for, and ends for all at once with until", () => {
    expect(groups(compileOk(scene("repeat 3 stagger 2f for 5f:\n    rect 4 4"))).map((l) => [l.start, l.end])).toEqual([[0, 5], [2, 7], [4, 9]]);
    expect(groups(compileOk(scene("repeat 3 stagger 2f until 9f:\n    rect 4 4"))).map((l) => [l.start, l.end])).toEqual([[0, 9], [2, 9], [4, 9]]);
  });
  it("gives 0 for the delay where there is no stagger", () => {
    expect(compileOk(scene("repeat 2:\n    rect 4 4:\n      opacity 100% -> 0% over 2f at (6f + $d)")).layers[1]!.tracks.opacity!.keys[0]!.f).toBe(6);
  });
  it.each([
    ["repeat 3 stagger 2:", "E204 3:20", '"stagger" is a time: write it in s, ms, f, b or bar, not as 2'],
    ["repeat 3 stagger -2f:", "E209 3:20", 'a copy cannot start before the loop does: "stagger" is zero or more, and "from end" turns the order round'],
    ["repeat 3 stagger 2f from middle:", "E209 3:28", '"from" is one of: start, end, center, edges, random; "middle" is not'],
    ["repeat 3 stagger 2f from ends:", "E209 3:28", '"from" is one of: start, end, center, edges, random; "ends" is not'],
    ["repeat 3 stagger 2f spread 3f:", "E110 3:23", '"stagger" is from one copy to the next, and "spread" from the first to the last: write one of the two'],
    ["repeat 3 stagger 2f stagger 3f:", "E110 3:23", '"stagger" is given twice'],
    ["repeat 3 spread red:", "E204 3:19", '"spread" is a time: write it in s, ms, f, b or bar, not as "red"'],
    ["repeat 3 from end:", "E110 3:12", 'expected ":" and, under it, what to repeat, found "from"'],
  ])("says what is wrong with %s", (line, code, message) => {
    expect(codesOf(scene(`${line}\n    rect 4 4`))).toEqual([code]);
    expect(messagesOf(scene(`${line}\n    rect 4 4`))).toEqual([message]);
  });
  it("blames a copy that would start after its scene, and says which", () => {
    expect(messagesOf(scene("repeat 4 stagger 2s:  #dot\n    rect 4 4"))).toEqual(["this element starts after the scene \"a\" ends, or on its last moment (in dot.4)"].map((m) => expect.stringContaining("(in dot.4)")));
  });
});

describe("< and >", () => {
  it("counts from an element, whatever stands between the two", () => {
    expect(starts("rect 4 4 at 3f for 4f", "scale_ 1".slice(0, 0) + "# a remark", "rect 4 4 at >")).toEqual([3, 7]);
    expect(starts("rect 4 4 at 3f for 4f", 'note "words"', "zoom 100% -> 110% over 2f", "rect 4 4 at >")).toEqual([3, 7]);
  });
  it("counts from the element before in the same group, and not from one outside", () => {
    const tl = compileOk(scene("rect 4 4 at 1f for 1f\n  group at 10f:\n    rect 4 4 for 5f\n    rect 4 4 at >+1f\n  rect 4 4 at <"));
    expect(tl.layers.map((l) => l.start)).toEqual([1, 10, 10, 16, 10]);
    expect(codesOf(scene("rect 4 4 for 1f\n  group at 10f:\n    rect 4 4 at >"))).toEqual(["E308 5:17"]);
  });
  it("counts from the animation before, of any property, and passes over what does not move", () => {
    const layer = rectWith("opacity 0% -> 100% over 4f at 2f", "fill red", "blend screen", "scale 0% -> 100% over 3f at >", "rotate 0deg -> 9deg over 3f at <+1f", "pos 1px 1px at >+1f");
    expect(pairs(layer.tracks.scaleX!)).toEqual([[6, 0], [9, 1]]);
    expect(pairs(layer.tracks.rotate!)).toEqual([[7, 0], [10, 9]]);
    expect(layer.tracks.posX!.keys.at(-1)!.f).toBe(11);
  });
  it("does not count a line under the element before as one of its own block", () => {
    expect(codesOf(scene("rect 4 4:\n    scale 0% -> 100% over 2f\n  rect 4 4:\n    scale 0% -> 100% over 2f at >"))).toEqual(["E308 6:33"]);
  });
  it("works for the camera, and for a flash after a flash", () => {
    const tl = compileOk(scene("zoom 100% -> 110% over 5f\n  roll 0deg -> 4deg over 2f at >\n  flash white 2f at 3f\n  flash white 2f at >+1f"));
    expect(pairs(tl.scenes[0]!.camera.roll!)).toEqual([[5, 0], [7, 4]]);
    expect(tl.finish.flash!.keys.filter((k) => k.v === 1).map((k) => k.f)).toEqual([3, 6]);
  });
  it("takes the copies of a loop as one: they start together, and what follows waits for the last", () => {
    const tl = compileOk(scene("rect 4 4 for 5f\n  repeat 3 stagger 2f at > for 4f:\n    rect 1 1\n  rect 4 4 at >\n  rect 4 4 at <"));
    expect(tl.layers.filter((l) => l.kind === "group").map((l) => l.start)).toEqual([5, 7, 9]);
    expect(tl.layers.filter((l) => l.parent === null && l.kind === "shape").map((l) => l.start)).toEqual([0, 13, 13]);
  });
  it("goes with until too", () => expect(bounds("rect 4 4 at 3f for 4f", "rect 4 4 until <+1f", "rect 4 4 at 1f until 5f")).toEqual([[3, 7], [0, 4], [1, 5]]));
  it.each([
    ["rect 4 4\n  rect 4 4 at >", "E308 4:15", '">" is the end of the element on line 3, which is there until the scene "a" ends: give that one a "for"'],
    ["rect 4 4\n  rect 4 4 at >+3f", "E308 4:15", '">" is the end of the element on line 3, which is there until the scene "a" ends: give that one a "for"'],
    ["rect 4 4:\n    scale 0% -> 100%\n    rotate 0deg -> 9deg at >", "E308 5:28", '">" is the end of the animation on line 4, which goes on until its element ends: give that one an "over"'],
    ["rect 4 4:\n    scale 0% -> 100% over 2f loop\n    rotate 0deg -> 9deg at >", "E308 5:28", '">" is the end of the animation on line 4, which goes on until its element ends: give that one a "times"'],
    ["rect 4 4 at >", "E308 3:15", 'there is no element before this one in the scene "a", and "<" and ">" are the start and the end of that'],
    ["rect 4 4:\n    scale 0% -> 100% at <", "E308 4:25", 'there is no animation before this one in its element, and "<" and ">" are the start and the end of that'],
  ])("says so: %s", (body, code, message) => {
    expect(codesOf(scene(body))).toEqual([code]);
    expect(messagesOf(scene(body))).toEqual([message]);
  });
  it("starts before the end of one that lasts to the end of its block", () => expect(starts("rect 4 4", "rect 4 4 at >-5f")).toEqual([0, 55]));
  it("has a meaning in the lines of a block only", () => {
    expect(codesOf(`${head}mark hit at >\nscene a for 1s:\n  rect 4 4 at hit\n`)).toEqual(["E308 2:13"]);
    expect(messagesOf(`${head}mark hit at >\nscene a for 1s:\n  rect 4 4 at hit\n`)).toEqual(['">" is the end of the element or the animation before, and has no meaning in the time of the mark "hit"']);
  });
  it("says nothing more about one that has gone wrong", () => expect(codesOf(scene("rect 4 4 at nowhere for 4f\n  rect 4 4 at >"))).toEqual(["E205 3:15"]));
});

describe("until", () => {
  it.each([
    ["rect 4 4 until 9f", [0, 9]], ["rect 4 4 at 3f until 9f", [3, 9]], ["rect 4 4 at 3f until end-1s", [3, 50]], ["rect 4 4 until scene.end-1f", [0, 59]],
  ])("%s", (line, want) => expect(bounds(line)).toEqual([want]));
  it("is measured like at: from the start of the block around", () => {
    expect(compileOk(scene("group at 1s:\n    rect 4 4 at 3f until 9f")).layers.map((l) => [l.start, l.end])).toEqual([[10, 60], [13, 19]]);
  });
  it("names the next scene without its name", () => {
    expect(endOf("a", "rect 4 4 until next.end", "b")).toBe(20);
    expect(endOf("a", "rect 4 4 until next.start+3f", "b")).toBe(13);
    // A scene that has the name has it.
    expect(endOf("next", "rect 4 4 until next.end", "b")).toBe(10);
  });
  it("lets the copies of a loop and a part live past their scene as well", () => {
    expect(groups(compileOk(`${head}def dot:\n  rect 4 4\nscene a for 1s:\n  use dot until b.end\n  repeat 2 stagger 1f until b.start+1f:\n    rect 1 1\nscene b for 1s:\n  rect 1 1\n`)).map((l) => [l.start, l.end])).toEqual([[0, 20], [0, 11], [1, 11]]);
  });
  it("times what is in it by its own end", () => {
    const tl = compileOk(`${head}scene a for 1s:\n  rect 4 4 until b.end:\n    opacity 100% -> 0% over 5f at end-5f\nscene b for 1s:\n  rect 1 1\n`);
    expect(pairs(tl.layers[0]!.tracks.opacity!)).toEqual([[15, 1], [20, 0]]);
  });
  it.each([
    ["rect 4 4 for 2f until 9f", "E110 3:19", '"for" says how long it is there, and "until" says when it is gone: write one of the two'],
    ["rect 4 4 until 9f for 2f", "E110 3:21", '"for" says how long it is there, and "until" says when it is gone: write one of the two'],
    ["rect 4 4 at 9f until 3f", "E303 3:24", "this element is gone before it has begun"],
    ["rect 4 4 until end+1f", "E302 3:3", "this element ends after the piece ends (frame 61, and the end is frame 60)"],
    ["rect 4 4 until next.end", "E205 3:18", 'there is no scene after "a"'],
    ["group for 1s:\n    rect 4 4 until 2s", "E302 4:5", "this element ends after the group it is in ends (frame 20, and the end is frame 10)"],
  ])("says what is wrong with %s", (body, code, message) => {
    expect(codesOf(scene(body))).toEqual([code]);
    expect(messagesOf(scene(body))).toEqual([message]);
  });
});

describe("hold", () => {
  it.each([
    ["scale 0% -> 100% over 2f -> hold 1s -> 50% over 1f", [[0, 0], [2, 1], [12, 1], [13, 0.5]]],
    ["scale 0% -> hold 3f -> 100% over 2f", [[0, 0], [3, 0], [5, 1]]],
    ["scale 0% -> 100% over 2f -> hold 3f", [[0, 0], [2, 1], [5, 1]]],
    ["scale 0% -> 100% over 2f -> hold 3f loop times 2 at 1f", [[1, 0], [3, 1], [6, 1], [6, 0], [8, 1], [11, 1]]],
  ])("%s", (line, want) => expect(keys(line)).toEqual(want));
  it("leaves the last step the time that is left", () => expect(keys("scale 0% -> 100% over 2f -> hold 3f -> 0%")).toEqual([[0, 0], [2, 1], [5, 1], [60, 0]]));
  it("is still the name of a colour where a colour goes", () => {
    expect(codesOf(piece("palette hold red\n", "rect 4 4:\n    fill white -> hold over 3f"))).toEqual([]);
  });
  it.each([
    ["scale 0% -> hold 0f -> 100%", "E303 4:22", "a hold is longer than zero"],
    ["scale 0% -> hold 3f over 2f", "E110 4:25", 'nothing changes in a "hold", so it has no "over": write how long it is, as in "hold 20f"'],
    ["scale 0% hold 3f", "E110 4:14", '"hold" is a step of its own: write "-> hold 20f"'],
    ["scale 0% -> hold 3", "E204 4:22", '"hold" is a time: write it in s, ms, f, b or bar'],
  ])("says what is wrong with %s", (line, code, message) => {
    expect(codesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([code]);
    expect(messagesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([message]);
  });
});

describe("every and loop", () => {
  it.each([
    ["rotate 0deg -> 90deg over 2f loop times 2", [[0, 0], [2, 90], [2, 0], [4, 90]]],
    ["rotate 0deg -> 90deg every 5f times 2", [[0, 0], [5, 90], [5, 0], [10, 90]]],
    ["rotate 0deg -> 90deg over 2f every 5f times 1", [[0, 0], [2, 90]]],
    ["rotate 0deg -> 90deg over 2f every 25f at 1f", [[1, 0], [3, 90], [26, 90], [26, 0], [28, 90], [51, 90], [51, 0], [53, 90]]],
    // What ends where it began goes on without a cut.
    ["rotate 0deg -> 9deg over 2f -> 0deg over 2f loop times 2", [[0, 0], [2, 9], [4, 0], [6, 9], [8, 0]]],
    ["rotate 0deg -> 9deg over 2f -> 0deg over 2f every 6f times 2", [[0, 0], [2, 9], [4, 0], [6, 0], [8, 9], [10, 0]]],
  ])("%s", (line, want) => expect(keys(line)).toEqual(want));
  it("cuts only the tracks that jump", () => {
    const { tiltX, tiltY } = rectWith("tilt 8deg 24deg -> 8deg 384deg over 14f every 32f times 2").tracks;
    expect(pairs(tiltX!)).toEqual([[0, 8], [14, 8], [32, 8], [46, 8]]);
    expect(pairs(tiltY!)).toEqual([[0, 24], [14, 384], [32, 384], [32, 24], [46, 384]]);
  });
  it("goes on until its element ends, and starts none after that", () => {
    expect(pairs(compileOk(scene("rect 4 4 at 10f for 12f:\n    rotate 0deg -> 90deg over 2f every 5f")).layers[0]!.tracks.rotate!).at(-1)).toEqual([22, 90]);
    expect(pairs(compileOk(scene("rect 4 4 at 10f for 10f:\n    rotate 0deg -> 90deg over 2f every 5f")).layers[0]!.tracks.rotate!).at(-1)).toEqual([17, 90]);
  });
  it("cuts on a whole frame, and moves in its exact time", () => {
    const track = compileOk(piece("tempo 128\n", "rect 4 4:\n    rotate 0deg -> 90deg ease linear every 1b times 3")).layers[0]!.tracks.rotate!;
    // A beat is 4.6875 frames. The second run begins between frame 4 and frame 5, so frame 5 is the first to show it.
    expect(evalTrack(track, 4, 0)).toBeCloseTo((90 * 4) / 4.6875, 4);
    // The third begins at 9.375, which is frame 9 for everything that happens on that beat: the second gives way to it there.
    expect(evalTrack(track, 5, 0)).toBeCloseTo((90 * 0.3125) / (9 - 4.6875), 4);
    expect(evalTrack(track, 9, 0)).toBe(0);
    expect(evalTrack(track, 10, 0)).toBeCloseTo((90 * (10 - 9.375)) / 4.6875, 4);
    // Just as three lines would do it that are written out.
    const lines = ["", " at 1b", " at 2b"].map((at) => `rotate 0deg -> 90deg ease linear over 1b${at}`).join("\n    ");
    const written = compileOk(piece("tempo 128\n", `rect 4 4:\n    ${lines}`)).layers[0]!.tracks.rotate!;
    for (let f = 0; f <= 20; f++) expect(evalTrack(track, f, 0), `frame ${f}`).toBeCloseTo(evalTrack(written, f, 0), 6);
  });
  it("turns a wheel without a stumble, whatever a turn takes", () => {
    const at = (line: string, f: number): number => evalTrack(compileOk(piece("tempo 128\n", `rect 4 4:\n    ${line}`)).layers[0]!.tracks.rotate!, f, 0);
    for (let f = 0; f < 50; f++) {
      const turn = (((at("rotate 0deg -> 360deg ease linear over 1b loop", f) - (360 * f) / 4.6875) % 360) + 360) % 360;
      expect(Math.min(turn, 360 - turn), `frame ${f}`).toBeLessThan(1e-3);
    }
  });
  it("does the camera in the time of the scene, and stops with it", () => {
    const tl = compileOk(`${head}scene a for 1s:\n  zoom 100% -> 110% over 2f every 4f\nscene b for 1s:\n  rect 1 1\n`);
    expect(pairs(tl.scenes[0]!.camera.zoom!).filter(([, v]) => v === 1).map(([f]) => f)).toEqual([0, 4, 8]);
    expect(codesOf(`${head}scene a for 1s:\n  zoom 100% -> 110% over 2f every 4f times 4\n`)).toEqual(["E302 3:3"]);
    expect(codesOf(`${head}scene a for 1s:\n  zoom 100% -> 110% every 20f\n  roll 0deg -> 5deg over 5f loop at end-3f\n`)).toEqual([]);
  });
  it("takes a fill along", () => {
    const { fill } = rectWith("fill red -> blue over 2f every 5f times 2").colors;
    const [red, blue] = [[1, 0, 0, 1], [0, 0, 1, 1]];
    expect(fill!.keys.map((k) => [k.f, k.c])).toEqual([[0, red], [2, blue], [5, blue], [5, red], [7, blue]]);
  });
  it.each([
    ["rotate 0deg -> 9deg over 2f -> 0deg every 5f loop", "E110 4:50", '"loop" starts again as soon as it is over, and "every" after a time: write one of the two'],
    ["rotate 5deg every 5f", "E110 4:17", 'there is nothing to do again: "every" goes with "->" steps'],
    ["rotate 0deg -> 9deg over 2f times 3", "E110 4:33", '"times" says how often something runs that starts again: it goes with "every" or "loop"'],
    ["rotate 0deg -> 9deg over 6f every 5f", "E303 4:39", "this takes 6 frames and starts again after 5: give it less time, or let it start again later"],
    ["rotate 0deg -> 9deg loop", "E303 4:17", 'this step needs "over": what loops starts again when it is over, and without "over" it never is'],
    ["rotate 0deg -> 9deg over 2f every 0f", "E303 4:39", "what starts again does so after more than zero"],
    ["rotate 0deg -> 9deg over 2f loop times 0", "E209 4:44", '"times" is a whole number, 1 or more'],
    ["rotate 0deg -> 9deg over 2f loop times 1.5", "E209 4:44", '"times" is a whole number, 1 or more'],
    ["rotate 0deg -> 9deg over 2f at 3f loop", "E110 4:39", '"at" goes last on its line, so "loop" goes before it'],
    ["rotate 0deg -> 9deg every 5f over 2f", "E110 4:34", '"over" shapes the last step, so it goes before "every"'],
  ])("says what is wrong with %s", (line, code, message) => {
    expect(codesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([code]);
    expect(messagesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([message]);
  });
  it("overlaps what comes after it", () => {
    expect(codesOf(scene("rect 4 4:\n    rotate 0deg -> 9deg over 2f every 5f\n    rotate 3deg at 30f"))).toEqual(["E305 5:5"]);
    expect(codesOf(scene("rect 4 4:\n    rotate 0deg -> 9deg over 2f every 5f times 3\n    rotate 3deg at 30f"))).toEqual([]);
  });
  it.each([
    ["rect 4 4:\n    rotate 0deg -> 9deg over 0.1f loop", "E209 4:5", "this runs 500000 times, which is more than 10000 keys"],
    ["repeat 200:\n    rotate 0deg -> 9deg over 5f loop", "E209 4:5", "the piece has more than 500000 keys"],
    ["repeat 3000:\n    pos 0px 0px -> ($i * 1px) 5px -> 9px 0px -> 1px 1px -> 3px 9px smooth over 9s", "E209 4:5", "the piece has more than 500000 keys"],
    ["rect 4 4:\n    pos 0px 0px -> 5px 5px smooth over 1f loop times 9000\n    pos 0px 0px -> 5px 5px smooth over 1f loop times 9000 at 1000s", "E209 5:5", "the piece has more than 500000 keys"],
  ])("stops with one error, and soon: %s", (body, code, message) => {
    const t0 = performance.now();
    const text = `${head}scene a for 5000s:\n  ${body}\n`;
    expect(messagesOf(text)).toEqual([expect.stringContaining(message)]);
    expect(performance.now() - t0).toBeLessThan(2000);
    expect(codesOf(text)).toEqual([code]);
  });
});

describe("easings of one's own", () => {
  it.each([
    ["spring(0.5)", { kind: "spring", mass: 1, stiffness: 100, damping: 10 }],
    ["spring(1)", { kind: "spring", mass: 1, stiffness: 100, damping: 20 }],
    ["bezier(0.2, 0.8, 0.2, 1)", { kind: "bezier", p: [0.2, 0.8, 0.2, 1] }],
    ["bezier(0, -1.5, 1, 2.5)", { kind: "bezier", p: [0, -1.5, 1, 2.5] }],
    ["steps(4)", { kind: "steps", n: 4 }],
    ["spring(1 / 4)", { kind: "spring", mass: 1, stiffness: 100, damping: 5 }],
  ])("%s", (ease, want) => expect(easeOf(ease)).toEqual(want));
  it("reads a name among the numbers", () => {
    expect(compileOk(piece("let soft_ = 0.5\n", "rect 4 4:\n    rotate 0deg -> 1deg ease spring(soft_)")).layers[0]!.tracks.rotate!.keys[1]!.ease).toEqual({ kind: "spring", mass: 1, stiffness: 100, damping: 10 });
  });
  it("takes an easing that a loop or a part gives by name", () => {
    const tl = compileOk(scene("each e in arrive, linear:\n    rect 4 4:\n      rotate 0deg -> 1deg ease e over 3f"));
    expect(tl.layers.filter((l) => l.kind === "shape").map((l) => (l.tracks.rotate!.keys[1]!.ease as { p: number[] }).p[0])).toEqual([0.16, 0]);
  });
  it("stands still between its steps, also while the shutter is open", () => {
    const track = rectWith("rotate 0deg -> 100deg ease steps(4) over 8f").tracks.rotate!;
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((f) => evalTrack(track, f, 0))).toEqual([0, 0, 25, 25, 50, 50, 75, 75, 100]);
  });
  it.each([
    ["spring(2)", "E209 4:37", "the damping of a spring is between 0.05 and 1: at 1 it does not overshoot"],
    ["spring(0.01)", "E209 4:37", "the damping of a spring is between 0.05 and 1: at 1 it does not overshoot"],
    ["spring()", "E110 4:30", "spring(DAMPING) takes one number, and there is none here"],
    ["bezier(0.2, 1)", "E110 4:30", "bezier(X1, Y1, X2, Y2) takes 4 numbers, and there are 2 here"],
    ["bezier(1.2, 0, 0, 1)", "E209 4:37", "X1 and X2 of bezier(X1, Y1, X2, Y2) are times, between 0 and 1"],
    ["steps(0)", "E209 4:36", "the number of steps is a whole number, 1 or more"],
    ["steps(2.5)", "E209 4:36", "the number of steps is a whole number, 1 or more"],
    ["steps(50%)", "E204 4:36", 'the number of steps takes a plain number, not "%"'],
    ["soft(2)", "E203 4:30", '"soft" takes nothing in brackets: only spring(DAMPING), bezier(X1, Y1, X2, Y2) and steps(N) do'],
    ["bezier", "E203 4:30", '"bezier" needs its numbers: bezier(X1, Y1, X2, Y2)'],
    ["sprng(0.3)", "E203 4:30", 'unknown easing "sprng"'],
    ["spring (0.3)", "E110 4:37", 'the bracket of an easing touches its name: write "spring("'],
  ])("says what is wrong with %s", (ease, code, message) => {
    expect(codesOf(scene(`rect 4 4:\n    rotate 0deg -> 1deg ease ${ease}`))).toEqual([code]);
    expect(messagesOf(scene(`rect 4 4:\n    rotate 0deg -> 1deg ease ${ease}`))).toEqual([message]);
  });
});

describe("smooth", () => {
  const at = (line: string, f: number): [number, number] => positionOf(compileOk(scene(`rect 4 4:\n    ${line}`)), f);
  it("gives all its tracks one line to run along", () => {
    const { posX, posY } = rectWith("pos 0px 0px -> 50px 50px -> 100px 0px smooth ease linear over 20f").tracks;
    expect(pairs(posX!)).toEqual([[0, 0], [20, 1]]);
    expect(posX!.curve!.at).toEqual(posY!.curve!.at);
    expect(posX!.curve!.at).toHaveLength(65);
  });
  it("is straight between two values, and takes an easing past the last", () => {
    const [x, y] = at("pos 0px 0px -> 80px 40px smooth ease linear over 20f", 5);
    expect([x, y].map((v) => Math.round(v * 1e4) / 1e4)).toEqual([20, 10]);
    const track = rectWith("pos 0px 0px -> 80px 40px smooth ease pop over 20f").tracks.posX!;
    expect(Math.max(...Array.from({ length: 21 }, (_, f) => evalTrack(track, f, 0)))).toBeGreaterThan(80);
  });
  it("stays where it is with one place written twice", () => expect(at("pos 5px 6px -> 5px 6px smooth over 9f", 4)).toEqual([5, 6]));
  it("makes room for other lines on the same property", () => {
    const both = "pos 0px 0px -> 50px 50px -> 100px 0px smooth ease linear over 20f at 5f\n    pos 100px 0px -> 0px 0px ease linear over 10f at 40f";
    const alone = compileOk(scene("rect 4 4:\n    pos 0px 0px -> 50px 50px -> 100px 0px smooth ease linear over 20f at 5f"));
    const tl = compileOk(scene(`rect 4 4:\n    ${both}`));
    for (let f = 0; f <= 40; f++) {
      const [p, q] = [positionOf(tl, f), positionOf(alone, f)];
      expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeLessThan(0.05);
    }
    expect(positionOf(tl, 45)).toEqual([50, 0]);
    expect(positionOf(tl, 55)).toEqual([0, 0]);
  });
  it("runs again and again", () => {
    const line = "pos 0px 0px -> 50px 50px -> 100px 0px smooth ease linear over 20f loop";
    expect(at(line, 10)[0]).toBeCloseTo(50, 1);
    expect(at(line, 30)[0]).toBeCloseTo(50, 1);
    expect(at(line, 20)).toEqual([0, 0]);
  });
  it("curves the camera's way, from the origin of its scene", () => {
    const tl = compileOk(`${head}scene a for 3s origin 1000px 0px 0px:\n  look 0px 0px -> 50px 50px -> 100px 0px smooth ease linear over 20f\n`);
    const { lookX, lookY } = tl.scenes[0]!.camera;
    expect([evalTrack(lookX, 0, 0), evalTrack(lookX, 20, 0)]).toEqual([1000, 1100]);
    expect(evalTrack(lookX, 10, 0)).toBeCloseTo(1050, 1);
    expect(evalTrack(lookY, 10, 0)).toBeCloseTo(50, 1);
  });
  it.each([
    ["pos 0px 0px -> 9px 9px over 3f -> 5px 5px smooth over 9f", "E110 4:17", 'with "smooth" all the steps are one move, which has one easing and one duration: write them at the end, after "smooth"'],
    ["pos 0px 0px -> hold 3f -> 5px 5px smooth over 9f", "E110 4:17", 'a "smooth" move goes through all its values without a stop, so it has no "hold" in it'],
    ["pos 0px 0px -> 9px 9px smooth -> 5px 5px", "E110 4:35", '"smooth" goes after the last value: it makes one move of all the steps'],
    ["pos 0px 0px smooth", "E110 4:17", '"smooth" makes one curved move through several values, and there is no "->" here'],
    ["fill red -> blue smooth over 9f", "E212 4:5", 'a "smooth" move is a line through places or numbers, and a colour has neither'],
  ])("says what is wrong with %s", (line, code, message) => {
    expect(codesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([code]);
    expect(messagesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([message]);
  });
});

describe("wiggle and sway", () => {
  it("adds a sine to what the property does", () => {
    expect(rectWith("sway rotate 5deg every 2s").tracks.rotate).toEqual({ keys: [{ f: 0, v: 0 }], moves: [{ kind: "sway", amount: 5, period: 20, from: 0, seed: 0 }] });
    const { rotate } = rectWith("rotate 0deg -> 100deg ease linear over 10f", "sway rotate 5deg every 2s at 5f").tracks;
    expect(evalTrack(rotate, 5, 0)).toBe(50);
    expect(evalTrack(rotate, 10, 0)).toBeCloseTo(105, 6);
  });
  it("starts from the place a thing has when none is written", () => {
    const { posX, posY } = rectWith("wiggle pos 16px 8px every 1.5s").tracks;
    expect([evalTrack(posX, 0, 0), evalTrack(posY, 0, 0)]).toEqual([50, 50]);
    expect([posX!.moves![0]!.amount, posY!.moves![0]!.amount, posX!.moves![0]!.period]).toEqual([16, 8, 15]);
    // Each axis goes its own way.
    expect(posX!.moves![0]!.seed).not.toBe(posY!.moves![0]!.seed);
  });
  it("keeps both axes together for one amount of scale", () => {
    const { scaleX, scaleY } = rectWith("wiggle scale 5% every 1s").tracks;
    expect(scaleX).toEqual(scaleY);
    expect(scaleX!.moves![0]!.amount).toBe(0.05);
  });
  it("does nothing on an axis with no amount", () => expect(Object.keys(rectWith("sway tilt 0deg 4deg every 2s").tracks)).toEqual(["tiltY"]));
  it("adds up when there are several", () => expect(rectWith("wiggle rotate 5deg every 1s", "sway rotate 2deg every 3s").tracks.rotate!.moves!.map((m) => m.kind)).toEqual(["wiggle", "sway"]));
  it("goes another way in each element, and the same way with the same seed", () => {
    const seeds = (body: string): number[] => compileOk(scene(body)).layers.filter((l) => l.kind === "shape").map((l) => l.tracks.rotate!.moves![0]!.seed);
    const [a, b] = seeds("rect 4 4:\n    wiggle rotate 5deg every 1s\n  rect 4 4:\n    wiggle rotate 5deg every 1s");
    expect(a).not.toBe(b);
    const [c, d] = seeds("rect 4 4:\n    wiggle rotate 5deg every 1s seed 7\n  rect 4 4:\n    wiggle rotate 5deg every 1s seed 7");
    expect(c).toBe(d);
    const copies = seeds("repeat 3:\n    rect 4 4:\n      wiggle rotate 5deg every 1s seed $i");
    expect(new Set(copies).size).toBe(3);
    const [e] = compileOk(piece("seed 5\n", "rect 4 4:\n    wiggle rotate 5deg every 1s")).layers.map((l) => l.tracks.rotate!.moves![0]!.seed);
    expect(e).not.toBe(a);
  });
  it("moves the camera, on top of what the scene or the piece does with it", () => {
    const tl = compileOk(`${head}zoom 100% -> 200% ease linear over 60f\nsway roll 2deg every 1s\nscene a for 3s origin 1000px 0px 0px:\n  sway look 14px 10px every 3s\n  sway zoom 1% every 1s\nscene b for 3s:\n  rect 4 4\n`);
    const { lookX, zoom, roll } = tl.scenes[0]!.camera;
    expect(evalTrack(lookX, 0, 0)).toBe(1050);
    expect(lookX!.moves).toHaveLength(1);
    expect(evalTrack(zoom, 15, 0)).toBeCloseTo(1.25, 6);
    expect(evalTrack(zoom, 12, 0)).toBeGreaterThan(1.2);
    expect(roll).toBeUndefined();
    expect(tl.camera.tracks.roll!.moves).toHaveLength(1);
  });
  it("leaves a scene that looks elsewhere the sway of the whole piece", () => {
    const tl = compileOk(`${head}sway look 14px 10px every 3s\nscene a for 1s origin 1000px 0px 0px:\n  rect 4 4\n`);
    expect(tl.scenes[0]!.camera.lookX).toEqual({ keys: [{ f: 0, v: 1050 }], moves: [{ kind: "sway", amount: 14, period: 30, from: 0, seed: 0 }] });
  });
  it("starts with the animation that is before it", () => {
    const { tracks } = rectWith("scale 0% -> 100% over 5f at 2f", "wiggle rotate 5deg every 1s at >", "scale 100% -> 0% over 5f at 20f");
    expect(tracks.rotate!.moves![0]!.from).toBe(7);
  });
  it.each([
    ["wiggle rotate 5deg", "E110 4:23", 'expected "every" and how long one turn takes, as in: wiggle rotate 5deg every 2s, found the end of the line'],
    ["wiggle fill red every 1s", "E212 4:12", '"wiggle" adds to numbers that can change over time, and "fill" has a colour in it'],
    ["sway font 3 every 1s", "E212 4:10", '"font" does not apply to a rect: it applies to text'],
    ["sway radius 3 every 0s", "E303 4:25", "one turn takes longer than zero"],
    ["sway rotate 3deg every 1s seed 4", "E110 4:31", 'a "sway" is the same every time: only a "wiggle" has a seed'],
    ["wiggle rotat 5deg every 1s", "E202 4:12", 'unknown property "rotat"'],
    ["wiggle rotate 5px every 1s", "E204 4:19", '"rotate" takes degrees, not "px"'],
    ["wiggle pos 5px every 1s", "E110 4:16", expect.stringContaining("X Y [Z]")],
    ["wiggle blend 5px every 1s", "E212 4:12", '"wiggle" adds to numbers that can change over time, and "blend" has none'],
  ])("says what is wrong with %s", (line, code, message) => {
    expect(codesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([code]);
    expect(messagesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([message]);
  });
});

describe("step", () => {
  it("is the time of a step in frames", () => {
    expect(rectWith("step 5fps").step).toBe(2);
    expect(rectWith("step 4").step).toBe(2.5);
    expect(rectWith("rotate 3deg").step).toBeNull();
    expect(compileOk(scene("group:\n    step 2fps\n    rect 4 4")).layers.map((l) => l.step)).toEqual([5, null]);
    // More steps than frames are the frames.
    expect(rectWith("step 60fps").step).toBe(1);
  });
  it.each([
    ["step 0fps", "E209 4:10", '"step" is more than zero'],
    ["step 5f", "E204 4:10", '"step" takes a rate ("12fps"), not "f"'],
    ["step 5fps -> 9fps", "E212 4:5", '"step" is fixed for the whole element: it cannot change over time'],
  ])("says what is wrong with %s", (line, code, message) => {
    expect(codesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([code]);
    expect(messagesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([message]);
  });
});

describe("lines of the studies", () => {
  const study = (top: string, body: string): Timeline => compileOk(`project "t" 1080x1920 @60\ntempo 140\n${top}scene all for 8.6s:\n  ${body}\nscene next_ for 1s\n`);
  const at = (track: Track | undefined, f: number): number => evalTrack(track, f, NaN);

  it("draws the signature, leaves it for four frames, and takes it away from its start", () => {
    const { trimStart, trimEnd } = study("", 'path "M 0 0 L 100 0":\n    stroke white 9px\n    trim 0% 0% -> 0% 100% ease soft over 10f -> hold 4f -> 100% 100% ease soft over 10f').layers[0]!.tracks;
    expect([0, 10, 14, 24].map((f) => [at(trimStart, f), at(trimEnd, f)])).toEqual([[0, 0], [0, 1], [0, 1], [1, 1]]);
  });
  it("turns the toy once every 32 frames, four times, after it has landed", () => {
    const { tiltX, tiltY } = study("mark tall at 3.65s\n", "group:\n    tilt 8deg 230deg -> 8deg 24deg ease arrive over 40f\n    tilt 8deg 24deg -> 8deg 384deg ease pro over 14f every 32f times 4 at tall+31f\n    rect 4 4").layers[0]!.tracks;
    expect([0, 40, 249, 250, 264, 281, 282, 296, 360, 500].map((f) => at(tiltY, f))).toEqual([230, 24, 24, 24, 384, 384, 384, 384, 384, 384].map((v, i) => (i === 6 ? 24 : v)));
    expect(tiltX!.keys.every((k) => k.v === 8)).toBe(true);
  });
  it("keeps a thing that is measured by marks until the next one has come", () => {
    const tl = study("mark card at 2.62s\nmark home at 7.37s\n", "group at 103f until card+6f:\n    opacity 100% -> 0% over 6f at card\n    sway tilt 0deg 4deg every 2.4s\n    rect 4 4\n  group at card until home+40f:\n    rect 4 4");
    expect(groups(tl).map((l) => [l.start, l.end])).toEqual([[103, 163], [157, 482]]);
    // The mark is at 157.2, and what it moves keeps its exact time.
    expect(at(groups(tl)[0]!.tracks.opacity, 157)).toBe(1);
    expect(at(groups(tl)[0]!.tracks.opacity, 163.2)).toBe(0);
  });
  it("shows three pictures, five frames each, one after the other", () => {
    expect(groups(study("", "repeat 3 stagger 5f for 5f:\n    rect 4 4")).map((l) => [l.start, l.end])).toEqual([[0, 5], [5, 10], [10, 15]]);
  });
  it("has two dots of a field appear on each frame", () => {
    expect(groups(study("", "repeat 6 stagger 0.5f:\n    ellipse 12 12")).map((l) => l.start)).toEqual([0, 1, 1, 2, 2, 3]);
  });
  it("lets the figure rock with the beat, and the letters swim", () => {
    const { rotate, posX } = study("", "group:\n    sway rotate 14deg every 1b\n    wiggle pos 16px 16px every 1.5s\n    rect 4 4").layers[0]!.tracks;
    // A beat is 25.714 frames at 140 of them a minute: out, back, out the other way, back.
    expect([0, 1, 2, 3, 4].map((quarter) => Math.round(at(rotate, (quarter * 3600) / 140 / 4)) + 0)).toEqual([0, 14, 0, -14, 0]);
    const way = Array.from({ length: 300 }, (_, f) => at(posX, f) - 540);
    expect(Math.max(...way.map(Math.abs))).toBeLessThanOrEqual(16);
    expect(Math.max(...way) - Math.min(...way)).toBeGreaterThan(8);
  });
});

describe("what others see of it", () => {
  const explained = (body: string, f: number): string[] => explainAt(compileOk(scene(body)), f).split("\n");

  it("tells a copy how much later it starts, and what is added to a value", () => {
    const lines = explained("repeat 3 stagger 0.2s from end:  #dot\n    sway rotate 5deg every 2s\n    wiggle rotate 1deg every 1s\n    scale 0% -> 100% over 2f\n    rect 4 4", 2);
    expect(lines).toContain("  #dot.2  copy 2 of 3 ($i 1, $n 3, $t 0.5, $d 0.2s)  t.vs:3");
    expect(lines.filter((l) => l.includes("rotate")).at(-1)).toMatch(/rotate -?[\d.]+deg \(wiggles, sways\)/);
  });
  it("gives a value as it is drawn: in steps", () => {
    const body = "rect 4 4:\n    step 2fps\n    rotate 0deg -> 60deg ease linear over 6s";
    expect(explained(body, 9)).toContain("    rotate 5deg (moving until frame 60), step 2fps, fill #ffffff");
  });
  it("is something that moves", () => {
    expect(hasMotion(compileOk(scene("rect 4 4:\n    wiggle rotate 5deg every 1s")))).toBe(true);
    expect(hasMotion(compileOk(scene("sway zoom 1% every 1s\n  rect 4 4")))).toBe(true);
    expect(hasMotion(compileOk(scene("rect 4 4:\n    pos 1px 1px at 3f")))).toBe(false);
  });
  it("shows a line of a copy as it came out", () => {
    const body = "repeat 2 stagger 2f:  #d\n    rotate 0deg -> (10deg * $i + 5deg) ease spring($i / 2 + 0.4) over 3f -> hold (1f + $i * 1f) -> 0deg over (2 * 1f) every (20f + $d) times 2  #turn\n    rect 4 4";
    expect(explained(body, 5)).toContain("    came to: rotate 0deg -> 15deg ease spring(0.9) over 3f -> hold 2f -> 0deg over 2f every 22f times 2");
  });
});
