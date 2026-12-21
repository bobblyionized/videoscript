import { describe, expect, test } from "vitest";
import { COLOR_NAMES, convert, describeKind, durationFrames, hexColor, namedColor, positionFrames, tidy, type TimeBase } from "./units.js";

const at60: TimeBase = { fps: 60, tempo: null };
const at30: TimeBase = { fps: 30, tempo: null };
const beat120: TimeBase = { fps: 60, tempo: { bpm: 120, offset: 0 } };
const FRAME = { width: 1080, height: 1920 };

describe("durations", () => {
  test("seconds, milliseconds and frames", () => {
    expect(durationFrames(1.5, "s", at60)).toBe(90);
    expect(durationFrames(250, "ms", at60)).toBe(15);
    expect(durationFrames(250, "ms", at30)).toBe(7.5);
    expect(durationFrames(12, "f", at30)).toBe(12);
    expect(durationFrames(-6, "f", at30)).toBe(-6);
  });
  test("beats and bars need a tempo; a bar is four beats", () => {
    expect(durationFrames(2, "b", beat120)).toBe(60);
    expect(durationFrames(1, "bar", beat120)).toBe(120);
    expect(durationFrames(1, "b", { fps: 30, tempo: { bpm: 90, offset: 0 } })).toBe(20);
    expect(durationFrames(2, "b", at60)).toBe("tempo");
    expect(durationFrames(1, "bar", at60)).toBe("tempo");
  });
  test("a duration in beats ignores the tempo's offset", () => {
    expect(durationFrames(2, "b", { fps: 60, tempo: { bpm: 120, offset: 0.5 } })).toBe(60);
  });
  test("a number with another unit is not a time, except a bare zero", () => {
    for (const unit of ["%", "px", "deg", "db"] as const) expect(durationFrames(3, unit, at60), unit).toBe("unit");
    expect(durationFrames(3, "", at60)).toBe("unit");
    expect(durationFrames(0, "", at60)).toBe(0);
  });
});

describe("musical positions", () => {
  test("bar and beat count from 1", () => {
    expect(positionFrames({ bar: 1, beat: 1 }, beat120)).toBe(0);
    expect(positionFrames({ bar: 1, beat: 2 }, beat120)).toBe(30);
    expect(positionFrames({ bar: 17, beat: 3 }, beat120)).toBe(1980); // 66 beats of half a second
  });
  test("a sixteenth is a quarter of a beat and counts from 1", () => {
    expect(positionFrames({ bar: 17, beat: 3, sixteenth: 1 }, beat120)).toBe(1980);
    expect(positionFrames({ bar: 17, beat: 3, sixteenth: 2 }, beat120)).toBe(1987.5);
  });
  test("the tempo's offset, in seconds, moves every position", () => {
    const late: TimeBase = { fps: 60, tempo: { bpm: 120, offset: 0.5 } };
    expect(positionFrames({ bar: 1, beat: 1 }, late)).toBe(30);
    expect(positionFrames({ bar: 2, beat: 1 }, late)).toBe(150);
  });
  test("no tempo, and positions that do not exist", () => {
    expect(positionFrames({ bar: 1, beat: 1 }, at60)).toBe("tempo");
    expect(positionFrames({ bar: 0, beat: 1 }, at60)).toBe("range"); // wrong whatever the tempo
    expect(positionFrames({ bar: 0, beat: 1 }, beat120)).toBe("range");
    expect(positionFrames({ bar: 1, beat: 0 }, beat120)).toBe("range");
    expect(positionFrames({ bar: 1, beat: 5 }, beat120)).toBe("range");
    expect(positionFrames({ bar: 1, beat: 1, sixteenth: 0 }, beat120)).toBe("range");
    expect(positionFrames({ bar: 1, beat: 1, sixteenth: 5 }, beat120)).toBe("range");
  });
});

describe("numbers", () => {
  test("a percent property takes a percent or a bare ratio", () => {
    expect(convert(108, "%", "percent", FRAME)).toBe(1.08);
    // Free of arithmetic noise: 33.3 / 100 is 0.33299999999999996 in binary, and must come out as the ratio that was meant.
    expect(convert(33.3, "%", "percent", FRAME)).toBe(0.333);
    expect(convert(0.1, "%", "percent", FRAME)).toBe(0.001);
    expect(convert(41.1, "%", "percent", FRAME)).toBe(0.411);
    // ... at any size: a percent is the ratio with its decimal point moved, never a rounded one.
    expect(convert(0.000001, "%", "percent", FRAME)).toBe(0.00000001);
    expect(convert(1e-10, "%", "percent", FRAME)).toBe(1e-12);
    expect(convert(1234567890123456800000, "%", "percent", FRAME)).toBe(12345678901234567890);
    expect(convert(-250, "%", "percent", FRAME)).toBe(-2.5);
    expect(convert(0, "%", "percent", FRAME)).toBe(0);
    for (let k = 1; k <= 3000; k++) expect(convert(k / 10, "%", "percent", FRAME), String(k / 10)).toBe(Number((k / 1000).toFixed(3)));
    expect(convert(105, "%", "percent", FRAME)).toBe(1.05);
    expect(convert(1.05, "", "percent", FRAME)).toBe(1.05);
    expect(convert(40, "px", "percent", FRAME)).toBeUndefined();
    expect(convert(40, "deg", "percent", FRAME)).toBeUndefined();
  });
  test("a length takes pixels or a bare number, and no percent", () => {
    expect(convert(40, "px", "length", FRAME)).toBe(40);
    expect(convert(40, "", "length", FRAME)).toBe(40);
    expect(convert(-90, "px", "length", FRAME)).toBe(-90);
    expect(convert(40, "%", "length", FRAME)).toBeUndefined();
    expect(convert(40, "s", "length", FRAME)).toBeUndefined();
  });
  test("a frame length also takes a percent: X of the width, Y of the height", () => {
    expect(convert(50, "%", "lengthX", FRAME)).toBe(540);
    expect(convert(25, "%", "lengthX", FRAME)).toBe(270);
    expect(convert(42, "%", "lengthY", FRAME)).toBe(806.4);
    expect(convert(3.4, "%", "lengthY", FRAME)).toBe(65.28);
    expect(convert(300, "px", "lengthY", FRAME)).toBe(300);
    expect(convert(300, "", "lengthX", FRAME)).toBe(300);
    expect(convert(300, "deg", "lengthX", FRAME)).toBeUndefined();
  });
  test("angles, plain numbers and gains", () => {
    expect(convert(15, "deg", "angle", FRAME)).toBe(15);
    expect(convert(15, "", "angle", FRAME)).toBe(15);
    expect(convert(15, "%", "angle", FRAME)).toBeUndefined();
    expect(convert(50, "", "number", FRAME)).toBe(50);
    expect(convert(50, "px", "number", FRAME)).toBeUndefined();
    expect(convert(-3, "db", "gain", FRAME)).toBe(-3);
    expect(convert(-3, "", "gain", FRAME)).toBe(-3);
    expect(convert(-3, "%", "gain", FRAME)).toBeUndefined();
  });
  test("every kind can be named in a message", () => {
    for (const kind of ["percent", "length", "lengthX", "lengthY", "angle", "number", "gain"] as const) expect(describeKind(kind), kind).toMatch(/\w+/);
  });
});

describe("colours", () => {
  test("hex in three, six and eight digits", () => {
    expect(hexColor("fff")).toEqual([1, 1, 1, 1]);
    expect(hexColor("f00")).toEqual([1, 0, 0, 1]);
    expect(hexColor("0d0d0e")).toEqual([13 / 255, 13 / 255, 14 / 255, 1]);
    expect(hexColor("FF5B2E")).toEqual([1, 91 / 255, 46 / 255, 1]);
    expect(hexColor("00000033")).toEqual([0, 0, 0, 0.2]);
    expect(hexColor("ffffff80")).toEqual([1, 1, 1, 128 / 255]);
  });
  test("anything else is not a colour", () => {
    for (const bad of ["", "f", "ff", "ffff", "fffff", "fffffff", "ggg", "fffffffff"]) expect(hexColor(bad), bad).toBeUndefined();
  });
  test("the eight built-in names", () => {
    expect(Object.keys(COLOR_NAMES)).toEqual(["white", "black", "red", "green", "blue", "yellow", "cyan", "magenta"]);
    expect(namedColor("white")).toEqual([1, 1, 1, 1]);
    expect(namedColor("black")).toEqual([0, 0, 0, 1]);
    expect(namedColor("red")).toEqual([1, 0, 0, 1]);
    expect(namedColor("green")).toEqual([0, 1, 0, 1]);
    expect(namedColor("blue")).toEqual([0, 0, 1, 1]);
    expect(namedColor("yellow")).toEqual([1, 1, 0, 1]);
    expect(namedColor("cyan")).toEqual([0, 1, 1, 1]);
    expect(namedColor("magenta")).toEqual([1, 0, 1, 1]);
    expect(namedColor("ink")).toBeUndefined();
    expect(namedColor("constructor")).toBeUndefined();
  });
  test("each call gives a colour of its own, so a timeline never shares one with the table", () => {
    const a = namedColor("white")!;
    a[0] = 0;
    expect(namedColor("white")).toEqual([1, 1, 1, 1]);
  });
});

describe("tidy", () => {
  test("rounds away arithmetic noise and keeps real fractions", () => {
    expect(4.1 * 30).not.toBe(123);
    expect(tidy(4.1 * 30)).toBe(123);
    expect(0.57 * 30).not.toBe(17.1);
    expect(tidy(0.57 * 30)).toBe(17.1);
    expect(tidy(7.5)).toBe(7.5);
    expect(tidy(1987.5)).toBe(1987.5);
    expect(tidy(1 / 3)).toBe(0.333333);
    expect(Object.is(tidy(-0.0000001), 0)).toBe(true);
  });
  test("leaves a number too large to round as it is", () => {
    expect(tidy(1e305)).toBe(1e305);
    expect(tidy(-1e305)).toBe(-1e305);
    expect(tidy(123456789.1234567)).toBe(123456789.123457);
  });
});
