import { describe, expect, test } from "vitest";
import { codesOf, compileOk } from "../testing.js";
import { cameraPose } from "../timeline/camera.js";
import type { Timeline } from "../timeline/ir.js";
import { frameRecipe } from "../timeline/recipe.js";

const two = `project "t" 100x100 @10
zoom 120%
scene a for 1s:
  rect 10 10
  zoom 100% -> 200% ease linear
scene b for 1s:
  look 10px 20px
`;

/** What the picture has on some frames: how far the camera is zoomed in, where it looks, and a value of the finish. An easing is good to about a millionth of its way. */
const rounded = (n: number): number => Math.round(n * 1e4) / 1e4 + 0;
const zooms = (tl: Timeline, ...frames: number[]): number[] => frames.map((f) => rounded((tl.camera.lens * tl.width) / 36 / cameraPose(tl, f).distance));
const looks = (tl: Timeline, ...frames: number[]): number[][] => frames.map((f) => cameraPose(tl, f).look.map(rounded));
const finish = (tl: Timeline, name: "contrast" | "saturation" | "flash", ...frames: number[]): number[] => frames.map((f) => rounded(frameRecipe(tl, f).finish[name]));

describe("a scene keeps what it sets", () => {
  test("its camera is with the scene, and the piece's with the piece", () => {
    const tl = compileOk(two);
    expect(tl.version).toBe(3);
    expect(tl.camera.tracks).toEqual({ zoom: { keys: [{ f: 0, v: 1.2 }] } });
    expect(tl.scenes[0]!.camera.zoom!.keys.map((k) => [k.f, k.v])).toEqual([[0, 1], [10, 2]]);
    expect(tl.scenes[1]!.camera).toEqual({ lookX: { keys: [{ f: 10, v: 10 }] }, lookY: { keys: [{ f: 10, v: 20 }] } });
    // So the piece's own 120% holds in the second scene, and its middle in the first.
    expect(zooms(tl, 0, 5, 10, 19)).toEqual([1, 1.5, 1.2, 1.2]);
    expect(looks(tl, 9, 10)).toEqual([[50, 50, 0], [10, 20, 0]]);
  });

  test("nothing blurs across a cut", () => {
    const tl = compileOk(two);
    const { camera } = frameRecipe(tl, 10).picture;
    expect(camera.open).toEqual(camera.viewProj);
    expect(camera.close).toEqual(camera.viewProj);
    // The frame before the cut is on the move, and stays in its own scene: its shutter closes on the way to 200%, not at 120%.
    const before = frameRecipe(tl, 9).picture.camera;
    expect(before.open).toEqual(cameraPose(tl, 8.75).viewProj);
    expect(before.close).toEqual(cameraPose(tl, 9.25).viewProj);
    // The last number of the matrix is how far off the camera is, and zooming in brings it nearer.
    expect(before.close[15]).toBeLessThan(before.viewProj[15]!);
  });

  test("what is written in no scene is in no scene", () => {
    const tl = compileOk('project "t" 100x100 @10\ncontrast 90%\nscene a for 1s\nscene b for 1s\n');
    expect(tl.scenes.map((s) => [s.camera, s.finish, s.effects, s.transition])).toEqual([[{}, {}, [], null], [{}, {}, [], null]]);
    expect(finish(tl, "contrast", 0, 19)).toEqual([0.9, 0.9]);
  });

  test("the order of the tracks does not hang on the order of the lines", () => {
    const tl = compileOk('project "t" 100x100 @10\nscene a for 1s:\n  grain 5%\n  roll 3deg\n  exposure 1\n  look 1 2 3\n  zoom 2\n');
    expect(Object.keys(tl.scenes[0]!.camera)).toEqual(["lookX", "lookY", "lookZ", "zoom", "roll"]);
    expect(Object.keys(tl.scenes[0]!.finish)).toEqual(["exposure", "grain"]);
  });
});

describe("a scene and the piece", () => {
  test("a scene can set what the piece animates", () => {
    expect(codesOf('project "t" 100x100 @10\nzoom 100% -> 120%\nscene a for 1s:\n  zoom 90%\n')).toEqual([]);
    const tl = compileOk('project "t" 100x100 @10\nzoom 100% -> 130% ease linear\nsaturation 0% -> 100% ease linear\nscene a for 1s\nscene b for 1s:\n  zoom 50%\n  saturation 20%\nscene c for 1s\n');
    // The piece's own move goes on behind the scene, and is where it would have been when the next one starts.
    expect(zooms(tl, 5, 10, 19, 20, 25)).toEqual([1.05, 0.5, 0.5, 1.2, 1.25]);
    expect(finish(tl, "saturation", 15, 21)).toEqual([0.2, 0.7]);
  });

  test("two animations of one property in one block are still one too many", () => {
    expect(codesOf('project "t" 100x100 @10\nzoom 100% -> 120%\nzoom 90%\nscene a for 1s\n')).toEqual(["E305 3:1"]);
    expect(codesOf('project "t" 100x100 @10\nscene a for 1s:\n  zoom 100% -> 120%\n  zoom 90%\n')).toEqual(["E305 4:3"]);
  });

  test("a step starts from what the piece has where the scene begins", () => {
    const still = compileOk('project "t" 100x100 @10\ncontrast 80%\nscene a for 1s\nscene b for 1s:\n  contrast 150% at 0.5s\n');
    expect(finish(still, "contrast", 9, 10, 14, 15, 19)).toEqual([0.8, 0.8, 0.8, 1.5, 1.5]);
    const moving = compileOk('project "t" 100x100 @10\nzoom 100% -> 130% ease linear\nscene a for 1s\nscene b for 1s:\n  zoom 50% at 0.5s\nscene c for 1s\n');
    expect(zooms(moving, 10, 14, 15, 20)).toEqual([1.1, 1.1, 0.5, 1.2]);
  });

  test("a flash runs on into the next scene", () => {
    const tl = compileOk('project "t" 100x100 @10\nscene a for 1s:\n  flash white 6f at end-2f\nscene b for 1s:\n  grain 10%\n');
    expect(tl.scenes[0]!.finish).toEqual({});
    const [at, after, later] = finish(tl, "flash", 8, 10, 14) as [number, number, number];
    expect(at).toBe(1);
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(1);
    expect(later).toBe(0);
  });
});

describe("a scene elsewhere in the world", () => {
  const origin = (top: string, ...lines: string[]): Timeline =>
    compileOk(`project "t" 100x100 @10\n${top}scene a for 1s\nscene b for 1s origin 1000 0 500:\n  rect 1 1\n${lines.map((l) => `  ${l}\n`).join("")}`);

  test("takes the camera along, and only on the axes it is moved on", () => {
    const tl = origin("");
    expect(tl.scenes[0]!.camera).toEqual({});
    expect(tl.scenes[1]!.camera).toEqual({ lookX: { keys: [{ f: 10, v: 1050 }] }, lookZ: { keys: [{ f: 10, v: 500 }] } });
    expect(looks(tl, 9, 10)).toEqual([[50, 50, 0], [1050, 50, 500]]);
  });

  test("a still look of the piece counts from each scene's origin; one that moves is a way through the world", () => {
    expect(looks(origin("look 10 20 30\n"), 0, 19)).toEqual([[10, 20, 30], [1010, 20, 530]]);
    expect(looks(origin("look 10 20 -> 210 20 ease linear\n"), 0, 10, 15)).toEqual([[10, 20, 0], [110, 20, 0], [160, 20, 0]]);
  });

  test("a look of its own counts from its origin, and a depth it leaves out is the origin's", () => {
    expect(looks(origin("", "look 10 20"), 10)).toEqual([[1010, 20, 500]]);
    expect(looks(origin("look 0 0 40\n", "look 10 20"), 10)).toEqual([[1010, 20, 540]]);
    // The piece flies through the world, and the scene looks where it says: at its own depth, not at that of the flight.
    expect(looks(origin("look 0 0 0 -> 0 0 900 ease linear\n", "look 10 20"), 5, 15)).toEqual([[0, 0, 225], [1010, 20, 500]]);
    const plain = compileOk('project "t" 100x100 @10\nlook 0 0 0 -> 0 0 900 ease linear\nscene a for 1s:\n  look 10 20\nscene b for 1s\n');
    expect(looks(plain, 5, 15)).toEqual([[10, 20, 0], [0, 0, 675]]);
  });
});
