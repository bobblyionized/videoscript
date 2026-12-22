import type { RGBA, TextSpec as AnyText } from "@videoscript/lang";
import { describe, expect, test } from "vitest";
import { LINE_HEIGHT, fontOf, layoutText, textBox, textInks, textLayout, textSpill, type LineMeasure, type TextMeasurer } from "./text.js";

// Only the arithmetic of text is tested here: how lines are laid out over a measurer, which
// font a spec asks the canvas for, and whether a text has anything to draw. Measuring and
// drawing with real fonts are tested in a real browser: tests/browser/text.spec.ts.

type TextSpec = AnyText<RGBA>;

function specOf(over: Partial<TextSpec> = {}): TextSpec {
  return { text: "abc", font: "Inter", size: 100, weight: 700, color: [1, 1, 1, 1], align: "center", tracking: 0, stroke: null, ...over };
}

/**
 * A stand-in for a canvas: every letter is 10 wide, the font is 80 above the baseline and 20
 * below, and the ink of a line is as wide as the line, 70 high and nothing deep, unless `ink`
 * says otherwise for that line.
 */
function measurer(ink: (text: string) => Partial<LineMeasure> = () => ({}), font = { ascent: 80, descent: 20 }): TextMeasurer {
  return {
    font: () => font,
    line: (text) => ({ width: text.length * 10, left: 0, right: text.length * 10, ascent: 70, descent: 0, ...ink(text) }),
  };
}

describe("layoutText", () => {
  test("one line: the box is the line, 1.2 sizes high, with the font centred in it", () => {
    expect(LINE_HEIGHT).toBe(1.2);
    const layout = layoutText(specOf(), measurer());
    expect(layout.width).toBe(30);
    expect(layout.height).toBe(120);
    // The font is 100 from ascent to descent in a line of 120: 10 above it, then 80 down to the baseline.
    expect(layout.lines).toEqual([{ text: "abc", x: 0, baseline: 90, width: 30 }]);
    expect(layout.overhang).toBe(0);
  });

  test("lines break at every kind of newline and are a line height apart", () => {
    for (const text of ["ab\ncd\nef", "ab\r\ncd\r\nef", "ab\rcd\ref", "ab\ncd\r\nef"]) {
      const layout = layoutText(specOf({ text }), measurer());
      expect(layout.lines.map((l) => l.text), JSON.stringify(text)).toEqual(["ab", "cd", "ef"]);
      expect(layout.lines.map((l) => l.baseline), JSON.stringify(text)).toEqual([90, 210, 330]);
      expect(layout.height, JSON.stringify(text)).toBe(360);
      expect(layout.width, JSON.stringify(text)).toBe(20);
    }
  });

  test("an empty line takes its room, at the start, in the middle and at the end", () => {
    expect(layoutText(specOf({ text: "ab\n\ncd" }), measurer()).height).toBe(360);
    expect(layoutText(specOf({ text: "ab\n" }), measurer()).lines.map((l) => l.text)).toEqual(["ab", ""]);
    expect(layoutText(specOf({ text: "\nab" }), measurer()).lines.map((l) => l.baseline)).toEqual([90, 210]);
    // Text with no letters at all still has a line.
    expect(layoutText(specOf({ text: "" }), measurer())).toMatchObject({ width: 0, height: 120 });
  });

  test("the box is as wide as the longest line, and align moves the others inside it", () => {
    const text = "abcdef\nab\nabcd";
    const xs = (align: TextSpec["align"]) => layoutText(specOf({ text, align }), measurer()).lines.map((l) => l.x);
    expect(layoutText(specOf({ text }), measurer()).width).toBe(60);
    expect(xs("left")).toEqual([0, 0, 0]);
    expect(xs("center")).toEqual([0, 20, 10]);
    expect(xs("right")).toEqual([0, 40, 20]);
    // Anything else is centred, as the default is.
    expect(xs("justify" as TextSpec["align"])).toEqual([0, 20, 10]);
  });

  test("a font taller than the line is centred in it and reaches out on both sides", () => {
    // 120 above the baseline and 40 below, in a line of 120: 20 of it above the line, 20 below.
    const layout = layoutText(specOf(), measurer(() => ({}), { ascent: 120, descent: 40 }));
    expect(layout.lines[0]!.baseline).toBe(100);
    expect(layout.height).toBe(120);
  });

  test("the overhang is how far ink reaches past the box, on the worst side", () => {
    const over = (ink: Partial<LineMeasure>, text = "abc", align: TextSpec["align"] = "left") =>
      layoutText(specOf({ text, align }), measurer(() => ink)).overhang;
    expect(over({})).toBe(0);
    // Left of the start of the line, and right of its end.
    expect(over({ left: 6 })).toBe(6);
    expect(over({ right: 37 })).toBe(7);
    // Above the top of the first line (the baseline is 90 down), and below the bottom of the last.
    expect(over({ ascent: 98 })).toBe(8);
    expect(over({ descent: 39 })).toBe(9);
    expect(over({ left: 6, right: 37, ascent: 98, descent: 39 })).toBe(9);
    // Ink that stops short of the box, or starts inside it, is no overhang.
    expect(over({ left: -4, right: 20, ascent: 40, descent: -5 })).toBe(0);
  });

  test("ink that overhangs its line but not the box does not count", () => {
    // The descender of a first line falls into the second line, and the ascender of a second into the first.
    const deep = layoutText(specOf({ text: "ag\nab" }), measurer((t) => (t === "ag" ? { descent: 60 } : {})));
    expect(deep.overhang).toBe(0);
    const tall = layoutText(specOf({ text: "ab\nAb" }), measurer((t) => (t === "Ab" ? { ascent: 150 } : {})));
    expect(tall.overhang).toBe(0);
    // A short line that hangs left of its own start is still inside a box made wide by another line.
    const centred = layoutText(specOf({ text: "abcdef\njb", align: "center" }), measurer((t) => (t === "jb" ? { left: 15 } : {})));
    expect(centred.lines[1]!.x).toBe(20);
    expect(centred.overhang).toBe(0);
    // Aligned left it does hang out.
    const left = layoutText(specOf({ text: "abcdef\njb", align: "left" }), measurer((t) => (t === "jb" ? { left: 15 } : {})));
    expect(left.overhang).toBe(15);
  });

  test("a line of spaces has a width and no ink", () => {
    const layout = layoutText(specOf({ text: "ab\n      ", align: "left" }), measurer((t) => (t.trim() === "" ? { left: 50, right: 500, ascent: 500, descent: 500 } : {})));
    expect(layout.width).toBe(60);
    expect(layout.overhang).toBe(0);
  });

  test("a line can be no narrower than nothing", () => {
    // Tracking far below zero: the measurer reports a negative advance.
    const layout = layoutText(specOf({ text: "abc\nabcdef", align: "right" }), measurer((t) => (t === "abc" ? { width: -40 } : {})));
    expect(layout.width).toBe(60);
    expect(layout.lines[0]).toMatchObject({ width: 0, x: 60 });
    expect(layoutText(specOf(), measurer(() => ({ width: -40 }))).width).toBe(0);
  });

  test("a text with no size, or measures that are not numbers, lays out as nothing", () => {
    const nothing = { width: 0, height: 0, lines: [], overhang: 0 };
    for (const size of [0, -20, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(layoutText(specOf({ size }), measurer()), `size ${size}`).toEqual(nothing);
    }
    expect(layoutText(specOf({ text: undefined as unknown as string }), measurer())).toEqual(nothing);
    expect(layoutText(specOf(), measurer(() => ({ width: Number.NaN })))).toEqual(nothing);
    expect(layoutText(specOf(), measurer(() => ({}), { ascent: Number.NaN, descent: 20 }))).toEqual(nothing);
    expect(layoutText(specOf(), measurer(() => ({ ascent: Number.POSITIVE_INFINITY })))).toEqual(nothing);
  });

  test("ten thousand lines are laid out without complaint", () => {
    const layout = layoutText(specOf({ text: Array.from({ length: 10000 }, (_, i) => "a".repeat(i % 7)).join("\n") }), measurer());
    expect(layout.lines).toHaveLength(10000);
    expect(layout.width).toBe(60);
    expect(layout.height).toBe(1200000);
  });
});

describe("fontOf", () => {
  test("is the weight, the size in pixels and the family", () => {
    expect(fontOf(specOf())).toBe('700 100px "Inter"');
    expect(fontOf(specOf({ font: "Instrument Serif", size: 230.4, weight: 400 }))).toBe('400 230.4px "Instrument Serif"');
    expect(fontOf(specOf({ font: "JetBrains Mono", size: 12, weight: 350 }))).toBe('350 12px "JetBrains Mono"');
  });

  test("a family that is not bundled is Inter, and nothing in a name can break the font", () => {
    for (const font of ["Arial", "", "serif", "inter", 'Bad"; font: 900px', "constructor", "__proto__"]) {
      expect(fontOf(specOf({ font })), JSON.stringify(font)).toBe('700 100px "Inter"');
    }
  });

  test("a weight outside a variable font's range is the end of the range", () => {
    expect(fontOf(specOf({ weight: 1000 }))).toBe('900 100px "Inter"');
    expect(fontOf(specOf({ weight: 1 }))).toBe('100 100px "Inter"');
    expect(fontOf(specOf({ font: "JetBrains Mono", weight: 900 }))).toBe('800 100px "JetBrains Mono"');
    expect(fontOf(specOf({ font: "JetBrains Mono", weight: 50 }))).toBe('100 100px "JetBrains Mono"');
    // A fallback is clamped as the family it falls back to.
    expect(fontOf(specOf({ font: "Arial", weight: 950 }))).toBe('900 100px "Inter"');
  });

  test("a static font is asked for the weight the text says", () => {
    expect(fontOf(specOf({ font: "Anton", weight: 700 }))).toBe('700 100px "Anton"');
    expect(fontOf(specOf({ font: "Anton", weight: 1 }))).toBe('1 100px "Anton"');
    expect(fontOf(specOf({ font: "Instrument Serif", weight: 1000 }))).toBe('1000 100px "Instrument Serif"');
    // But never for one CSS does not have.
    expect(fontOf(specOf({ font: "Anton", weight: 5000 }))).toBe('1000 100px "Anton"');
    expect(fontOf(specOf({ font: "Anton", weight: -3 }))).toBe('1 100px "Anton"');
  });

  test("a weight is a whole number, and one that is not a number is 400", () => {
    expect(fontOf(specOf({ weight: 449.6 }))).toBe('450 100px "Inter"');
    expect(fontOf(specOf({ weight: Number.NaN }))).toBe('400 100px "Inter"');
    expect(fontOf(specOf({ weight: Number.POSITIVE_INFINITY }))).toBe('400 100px "Inter"');
  });
});

describe("textInks", () => {
  test("a text with letters, a size and a colour does", () => {
    expect(textInks(specOf())).toBe(true);
    expect(textInks(specOf({ text: "  a  " }))).toBe(true);
    expect(textInks(specOf({ text: "\n.\n" }))).toBe(true);
    expect(textInks(specOf({ size: 0.01 }))).toBe(true);
  });

  test("a stroke that shows is ink enough", () => {
    const clear: TextSpec["color"] = [1, 1, 1, 0];
    expect(textInks(specOf({ color: clear }))).toBe(false);
    expect(textInks(specOf({ color: clear, stroke: { color: [0, 0, 0, 1], width: 4 } }))).toBe(true);
    expect(textInks(specOf({ color: clear, stroke: { color: [0, 0, 0, 0], width: 4 } }))).toBe(false);
    expect(textInks(specOf({ color: clear, stroke: { color: [0, 0, 0, 1], width: 0 } }))).toBe(false);
    expect(textInks(specOf({ color: clear, stroke: { color: [0, 0, 0, 1], width: -4 } }))).toBe(false);
    expect(textInks(specOf({ color: clear, stroke: { color: [0, 0, 0, 1], width: Number.NaN } }))).toBe(false);
  });

  test("no letters, or no size, is no ink", () => {
    for (const text of ["", " ", "   ", "\n", "\n\n\n", " \t\r\n ", "\u00a0\u2003"]) expect(textInks(specOf({ text })), JSON.stringify(text)).toBe(false);
    for (const size of [0, -40, Number.NaN, Number.POSITIVE_INFINITY]) expect(textInks(specOf({ size })), `size ${size}`).toBe(false);
    expect(textInks(specOf({ text: undefined as unknown as string }))).toBe(false);
  });
});

describe("without a canvas", () => {
  test("a text with no size has no box and no spill, and nothing is measured", () => {
    expect(textBox(specOf({ size: 0 }))).toEqual({ width: 0, height: 0 });
    expect(textLayout(specOf({ size: -5 })).lines).toEqual([]);
    expect(textSpill(specOf({ size: Number.NaN }))).toBe(0);
  });

  test("measuring a real text says what is missing", () => {
    // Vitest runs in Node, which has no canvas.
    expect(() => textBox(specOf())).toThrow(/canvas/);
  });
});
