import { describe, expect, test } from "vitest";
import { boxFonts } from "./fonts/boxes.js";
import { codesOf, compileOk } from "./testing.js";

const P = 'project "t" 100x100 @10\n';

describe("compileOk", () => {
  test("gives the timeline of a script", () => {
    const tl = compileOk(`${P}scene a for 1s:\n  rect 10 20:  #box\n    rotate 0deg -> 90deg\n`);
    expect([tl.width, tl.height, tl.fps, tl.duration]).toEqual([100, 100, 10, 10]);
    expect(tl.layers.map((l) => l.id)).toEqual(["box"]);
  });

  test("lets warnings through", () => {
    const text = `${P}let lift = 10px\nscene a for 1s:\n  rect 10 20\n`;
    expect(codesOf(text)).toEqual(["W401 2:5"]);
    expect(compileOk(text).layers).toHaveLength(1);
  });

  test("throws with every diagnostic, formatted, when there is an error", () => {
    const text = `${P}let lift = 10px\nscene a for 1s:\n  rect 10 20:\n    rotat 3deg\n`;
    const lines = [
      'W401 t.vs:2:5 "lift" is never used',
      'E202 t.vs:5:5 unknown property "rotat" → did you mean "rotate"? fix: 5:5-5:10="rotate"',
    ];
    expect(() => compileOk(text)).toThrow(new Error(lines.join("\n")));
  });

  test("throws for a syntax error as well", () => {
    expect(() => compileOk(`${P}scene a for 1s:\n  rect 10\n`)).toThrow(/^E110 t\.vs:3:10 /);
  });

  test("compiles with what the test says about files, fonts and the file's name", () => {
    const text = `${P}image pic = "a.png"\nscene a for 1s:\n  image pic\n  text "x":\n    font "Mine"\n`;
    const picture = { id: "a1", path: "a.png", kind: "image", duration: 0, width: 30, height: 40 } as const;
    expect(codesOf(text)).toEqual(["W405 2:13", "E208 6:10"]);
    expect(compileOk(text, { sources: { "a.png": picture }, fonts: boxFonts(["Mine"]) }).sources).toEqual({ a1: picture });
    expect(() => compileOk(text, { file: "other.vs" })).toThrow("E208 other.vs:6:10 ");
  });
});

describe("codesOf", () => {
  test("lists codes with their places, in source order", () => {
    expect(codesOf(`${P}scene a for 1s:\n  rect 10 20:\n    rotate 5px\n    opacity 200%\n  elipse 3 3\n`)).toEqual(["E204 4:12", "E209 5:13", "E202 6:3"]);
  });

  test("is empty for a script nothing is wrong with", () => {
    expect(codesOf(`${P}scene a for 1s:\n  rect 10 20\n`)).toEqual([]);
  });
});
