import { describe, expect, it } from "vitest";
import { CSS_COLORS, readColor, writeColor } from "./colors.js";

describe("readColor", () => {
  it.each([
    ["#f00", [255, 0, 0, 1]],
    ["#F008", [255, 0, 0, 136 / 255]],
    ["#102030", [16, 32, 48, 1]],
    ["#10203080", [16, 32, 48, 128 / 255]],
    ["red", [255, 0, 0, 1]],
    ["CornflowerBlue", [100, 149, 237, 1]],
    ["transparent", [0, 0, 0, 0]],
    ["rgb(1, 2, 3)", [1, 2, 3, 1]],
    ["rgb(1 2 3 / 50%)", [1, 2, 3, 0.5]],
    ["rgba(1,2,3,.25)", [1, 2, 3, 0.25]],
    ["rgb(100%, 50%, 0%)", [255, 127.5, 0, 1]],
    ["rgb(300, -5, 3)", [255, 0, 3, 1]],
    ["hsl(120, 100%, 25%)", [0, 127.5, 0, 1]],
    ["hsl(210deg 50% 50% / .5)", [63.75, 127.5, 191.25, 0.5]],
    ["hsla(-120, 100%, 50%, 1)", [0, 0, 255, 1]],
    ["  #abc  ", [170, 187, 204, 1]],
    ["#CD853F icc-color(acmecmyk, 0.11, 0.48, 0.83, 0.00)", [205, 133, 63, 1]],
  ])("%s", (text, want) => {
    const got = readColor(text)!;
    want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
  });

  it.each(["", "none", "currentColor", "#12", "#12345", "#ggg", "rgb(1, 2)", "rgb(a, b, c)", "color(display-p3 1 0 0)", "url(#a)", "constructor", "reddish"])('takes "%s" for no colour', (text) =>
    expect(readColor(text)).toBeNull());
});

describe("writeColor", () => {
  it.each([
    ["#f00", 1, "#f00"],
    ["#F00", 1, "#f00"],
    ["#ff0000", 1, "#ff0000"],
    ["red", 1, "#ff0000"],
    ["rgb(1,2,3)", 1, "#010203"],
    ["#f008", 1, "#ff000088"],
    ["#f00", 0.5, "#ff000080"],
    ["#ff000080", 0.5, "#ff000040"],
    ["#f00", 0, "#ff000000"],
    ["#f00", 7, "#f00"],
  ])("%s at %f is %s", (text, share, want) => expect(writeColor(text, share)).toBe(want));
});

it("knows every colour that CSS has a name for", () => {
  expect(CSS_COLORS.size).toBe(148);
  for (const hex of CSS_COLORS.values()) expect(hex).toMatch(/^[0-9a-f]{6}$/);
});
