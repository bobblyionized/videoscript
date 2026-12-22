import { describe, expect, it } from "vitest";
import { compileOk } from "../testing.js";
import type { Run } from "../timeline/differ.js";
import { evenFrames, tellingFrames } from "./telling.js";

// Ten frames a second, so that a tenth of a second is a frame.
const piece = (body: string, head = "100x100 @10"): ReturnType<typeof compileOk> => compileOk(`project "t" ${head}\n${body}`);
const run = (from: number, to: number): Run => ({ from, to });
const all = (tl: ReturnType<typeof compileOk>): Run[] => [run(0, tl.duration)];

/** A square that comes in for a second, stands for two and goes for one. */
const comeAndGo = piece("scene a for 4s:\n  rect 10 10:\n    pos 0px 50px -> 50px 50px over 1s ease linear\n    pos 50px 50px -> 99px 50px over 1s ease linear at 3s\n");
/** One that never stops, so that no two frames look the same. */
const endless = (seconds: number) => piece(`scene a for ${seconds}s:\n  rect 10 10:\n    pos 0px 50px -> 99px 50px over ${seconds}s ease linear\n`);

describe("tellingFrames", () => {
  it("takes the moments where things have arrived", () => {
    const frames = tellingFrames(comeAndGo, all(comeAndGo), 2);
    expect(frames).toHaveLength(1); // it stands in the one place on both
    expect(frames[0]).toBeGreaterThanOrEqual(10);
    expect(frames[0]).toBeLessThanOrEqual(30);
    // With more of them there is room for the way there and the way out.
    const more = tellingFrames(comeAndGo, all(comeAndGo), 12);
    expect(more.some((frame) => frame > 0 && frame < 10)).toBe(true);
    expect(more.some((frame) => frame > 30)).toBe(true);
    expect(more.filter((frame) => frame >= 10 && frame <= 30)).toHaveLength(1);
  });

  it("shows a short change once, in the middle of it, and a longer one more often", () => {
    const tl = endless(8);
    expect(tellingFrames(tl, [run(20, 21)], 12)).toEqual([20]);
    expect(tellingFrames(tl, [run(20, 23)], 12)).toEqual([22]);
    const [second, four] = [tellingFrames(tl, [run(20, 30)], 12), tellingFrames(tl, [run(20, 60)], 12)];
    expect(second.length).toBeGreaterThan(2);
    expect(second.length).toBeLessThan(6);
    expect(four).toHaveLength(12);
    // Spread over the whole of it.
    expect(four[0]).toBeLessThan(24);
    expect(four.at(-1)).toBeGreaterThan(55);
    for (let i = 1; i < four.length; i++) expect(four[i]! - four[i - 1]!).toBeGreaterThanOrEqual(2);
  });

  it("shows every change once before it shows one twice, and then the long ones most", () => {
    const tl = endless(20);
    const runs = [run(0, 2), run(30, 32), run(60, 160), run(180, 182)];
    const inside = (frames: number[]) => runs.map(({ from, to }) => frames.filter((frame) => frame >= from && frame < to).length);
    expect(inside(tellingFrames(tl, runs, 4))).toEqual([1, 1, 1, 1]);
    expect(inside(tellingFrames(tl, runs, 12))).toEqual([1, 1, 9, 1]);
  });

  it("is spread over the changes when there are more of them than pictures", () => {
    const tl = endless(60);
    const runs = Array.from({ length: 50 }, (_, i) => run(i * 12, i * 12 + 2));
    const frames = tellingFrames(tl, runs, 5);
    expect(frames).toHaveLength(5);
    expect(frames.map((frame) => Math.floor(frame / 120))).toEqual([0, 1, 2, 3, 4]);
    for (const frame of frames) expect(runs.some(({ from, to }) => frame >= from && frame < to)).toBe(true);
  });

  it("shows a transition by itself, evenly spread, and the scenes beside it at rest", () => {
    const tl = piece([
      "scene a for 2s:", "  rect 10 10:", "    pos 0px 50px -> 50px 50px over 0.5s ease linear", "scene b for 2s transition fade 8f:", "  rect 20 20:", "    pos 0px 50px -> 50px 50px over 1.2s ease linear", "",
    ].join("\n"));
    // It is on from frame 12 to 20. One second has three pictures at the most, and one more.
    expect(tellingFrames(tl, [run(12, 20)], 3)).toEqual([12, 16, 19]);
    const frames = tellingFrames(tl, all(tl), 12);
    expect(frames.filter((frame) => frame >= 12 && frame < 20).length).toBeGreaterThanOrEqual(2);
    expect(frames.some((frame) => frame >= 5 && frame < 12)).toBe(true);
    // What moves in the second scene is on its way until frame 24.
    expect(frames.some((frame) => frame >= 24)).toBe(true);
  });

  it("shows both sides of a cut that a change goes over", () => {
    const tl = piece("scene a for 1s:\n  bg red\nscene b for 1s:\n  bg blue\nscene c for 1s:\n  bg red\n");
    const frames = tellingFrames(tl, [run(8, 12)], 12);
    expect(frames).toHaveLength(2);
    expect(frames[0]).toBeLessThan(10);
    expect(frames[1]).toBeGreaterThanOrEqual(10);
    // Every scene of a piece, if there is room for it.
    expect(tellingFrames(tl, all(tl), 12).map((frame) => Math.floor(frame / 10))).toEqual([0, 1, 2]);
    expect(tellingFrames(tl, all(tl), 1)).toHaveLength(1);
  });

  it("does not show the same picture twice in a row, grain or no grain", () => {
    const still = piece("grain 20%\nscene a for 5s:\n  rect 10 10\n");
    expect(tellingFrames(still, all(still), 12)).toHaveLength(1);
  });

  it("has nothing to show of nothing", () => {
    expect(tellingFrames(comeAndGo, [], 12)).toEqual([]);
    expect(tellingFrames(comeAndGo, all(comeAndGo), 0)).toEqual([]);
    expect(tellingFrames(piece(""), [run(0, 0)], 12)).toEqual([]);
  });

  it("takes no longer than a moment for a long piece", () => {
    const body = Array.from({ length: 40 }, (_, i) => `scene s${i} for 1.5s:\n  repeat 20:\n    rect 10 10 at ($i * 1f):\n      pos ($i * 4px) 0px -> ($i * 4px) ${50 + i}px over 20f\n`).join("");
    const tl = piece(body, "1080x1920 @60");
    const began = performance.now();
    expect(tellingFrames(tl, all(tl), 12)).toHaveLength(12);
    expect(performance.now() - began).toBeLessThan(1000);
  });
});

describe("evenFrames", () => {
  it("is spread evenly, with the first and the last", () => {
    expect(evenFrames(0, 11, 3)).toEqual([0, 5, 10]);
    expect(evenFrames(20, 30, 4)).toEqual([20, 23, 26, 29]);
  });
  it("has every frame at most once, and the middle one when it is one", () => {
    expect(evenFrames(5, 8, 12)).toEqual([5, 6, 7]);
    expect(evenFrames(0, 11, 1)).toEqual([5]);
    expect(evenFrames(7, 7, 3)).toEqual([]);
  });
});
