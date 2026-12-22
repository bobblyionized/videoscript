import { describe, expect, it } from "vitest";
import { compileOk } from "../testing.js";
import { changedFrames } from "./changes.js";

const piece = (body: string, head = "100x100 @10"): ReturnType<typeof compileOk> => compileOk(`project "t" ${head}\n${body}`);

describe("changedFrames", () => {
  it("finds the frames that an edit changes", () => {
    const dim = (o: string) => piece(`scene a for 1s:\n  rect 4 4:\n    opacity 100%\n    opacity ${o} at 5f\n`);
    expect(changedFrames(dim("50%"), dim("60%"))).toEqual([{ from: 5, to: 10 }]);
    expect(changedFrames(dim("50%"), dim("50%"))).toEqual([]);
  });

  it("joins runs with a short rest between them, and keeps those apart that are far from each other", () => {
    const blinks = (second: number, on: string) => piece(`scene a for 5s:\n  rect 4 4 for 2f:\n    opacity ${on}\n  rect 4 4 at ${second}f for 2f:\n    opacity ${on}\n`);
    expect(changedFrames(blinks(7, "50%"), blinks(7, "60%"))).toEqual([{ from: 0, to: 9 }]);
    expect(changedFrames(blinks(8, "50%"), blinks(8, "60%"))).toEqual([{ from: 0, to: 2 }, { from: 8, to: 10 }]);
  });

  it("sees what a layer is, not what it is called or where it stands in the script", () => {
    const a = piece("scene a for 1s:\n  rect 4 4:  #x\n    pos 20px 20px\n  rect 9 9:\n    pos 80px 80px\n");
    const b = piece("scene b for 1s:\n  # moved\n\n  rect 4 4:  #y\n    pos 20px 20px\n  rect 9 9:\n    pos 80px 80px\n");
    expect(changedFrames(a, b)).toEqual([]);
  });

  it("follows a change of the group into what is in it", () => {
    const at = (x: number) => piece(`scene a for 2s:\n  group:  #g\n    pos ${x}px 0px\n    rect 4 4 at 5f for 3f:\n      pos 3px 3px\n`);
    expect(changedFrames(at(1), at(2))).toEqual([{ from: 5, to: 8 }]);
  });

  it("sees the camera, the light and what lies behind", () => {
    const body = (line: string) => piece(`scene a for 1s:\n  bg red\n  rect 4 4\nscene b for 1s:\n  bg red\n  ${line}\n  rect 4 4\n`);
    const plain = body("bg red");
    for (const line of ["zoom 120%", "exposure 1", "bg blue", "flash white 3f"]) expect(changedFrames(plain, body(line)).map((r) => r.from), line).toEqual([10]);
  });

  it("knows a piece that has become longer, shorter, larger or slower", () => {
    const long = (s: number, head?: string) => piece(`scene a for ${s}s:\n  bg red\n`, head);
    expect(changedFrames(long(1), long(2))).toEqual([{ from: 10, to: 20 }]);
    // What is gone has no frame that could be shown.
    expect(changedFrames(long(2), long(1))).toEqual([]);
    expect(changedFrames(long(1), long(1, "200x100 @10"))).toEqual([{ from: 0, to: 10 }]);
    expect(changedFrames(long(1), long(1, "100x100 @20"))).toEqual([{ from: 0, to: 20 }]);
  });
});
