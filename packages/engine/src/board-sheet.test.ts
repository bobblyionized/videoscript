import type { Panel } from "@videoscript/lang";
import { busy } from "@videoscript/lang/testing";
import { describe, expect, test } from "vitest";
import { alsoWords, clipArrow, motionOf, placeNames, planSheets, wrapText, type DrawnArrow } from "./board-sheet.js";

// The arithmetic of a storyboard sheet: which panels go in which row, how words are broken, where arrows are cut and
// where their names go. What is drawn is tested in a real browser (tests/browser/board.spec.ts).

/** Every character is 10 px wide, as in a monospaced font; a character is what a reader takes for one. */
const mono = (text: string): number => 10 * [...new Intl.Segmenter().segment(text)].length;
const wrap = (text: string, columns: number, lines: number): string[] => wrapText(text, columns * 10, lines, mono);

describe("wrapText", () => {
  test("breaks between words, as late as it can", () => {
    expect(wrap("the card tilts in and settles", 12, 9)).toEqual(["the card", "tilts in and", "settles"]);
    expect(wrap("the card", 8, 1)).toEqual(["the card"]);
  });

  test("an empty text, and one of spaces, has no lines", () => {
    expect(wrap("", 10, 3)).toEqual([]);
    expect(wrap(" \n\t ", 10, 3)).toEqual([]);
    expect(wrap("words", 10, 0)).toEqual([]);
  });

  test("line breaks and runs of spaces are one space; what cannot be seen is left out", () => {
    expect(wrap("  Halo\r\n\r\nOne\t now ", 20, 3)).toEqual(["Halo One now"]);
    expect(wrap("a\u0000b\u0007c", 20, 3)).toEqual(["abc"]);
  });

  test("a text with more lines than there is room for ends in an ellipsis, inside the width", () => {
    expect(wrap("the card tilts in and settles", 12, 2)).toEqual(["the card", "tilts in an…"]);
    expect(wrap("one two three", 7, 1)).toEqual(["one tw…"]);
    // Not before the text is really too long.
    expect(wrap("one two", 7, 1)).toEqual(["one two"]);
    for (const columns of [1, 2, 3, 5, 8, 13, 40]) {
      for (const lines of [1, 2, 5]) {
        const got = wrap("the card turns from twenty-eight degrees to flat while the badge pops", columns, lines);
        expect(got.length).toBeLessThanOrEqual(lines);
        for (const line of got) expect(mono(line), `${columns} columns: "${line}"`).toBeLessThanOrEqual(columns * 10);
      }
    }
  });

  test("a word longer than a line is broken inside, and starts on a line of its own", () => {
    expect(wrap("see one_very_long_name now", 8, 9)).toEqual(["see", "one_very", "_long_na", "me now"]);
    expect(wrap("abcdefghij", 4, 2)).toEqual(["abcd", "efg…"]);
  });

  test("a script without spaces is broken like one long word, never inside a character", () => {
    expect(wrap("カードが傾いて止まる", 4, 9)).toEqual(["カードが", "傾いて止", "まる"]);
    // Letters made of several code points stay whole: a base with its accents, a joined sequence.
    const accented = "e\u0301";
    expect(wrap(accented.repeat(5), 2, 9)).toEqual([accented.repeat(2), accented.repeat(2), accented]);
    expect(wrap(accented.repeat(5), 2, 1)).toEqual([`${accented}…`]);
  });

  test("a width nothing fits in still ends", () => {
    expect(wrapText("abc", 0, 2, mono)).toHaveLength(2);
    expect(wrapText("abc", -5, 5, mono)).toHaveLength(3);
  });

  test("a text of a million letters costs no more than what is shown of it", () => {
    const began = busy();
    expect(wrap("a".repeat(1_000_000), 30, 3)).toHaveLength(3);
    expect(wrap("word ".repeat(200_000), 30, 3)).toHaveLength(3);
    expect(busy() - began).toBeLessThan(1000);
  });
});

const W = 320;
const H = 180;
/** An arrow in a 320 x 180 picture. */
const clip = (from: [number, number], to: [number, number]) => clipArrow("a", from, to, W, H);
const lengthOf = (a: DrawnArrow): number => Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1]);
/** The direction of an arrow, in degrees. */
const direction = (from: readonly [number, number], to: readonly [number, number]): number => (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;

describe("clipArrow", () => {
  test("one inside the picture is left alone", () => {
    expect(clip([40, 50], [200, 120])).toEqual({ name: "a", from: [40, 50], to: [200, 120], starts: true });
    // Right up to the edge.
    expect(clip([0, 0], [320, 180])).toEqual({ name: "a", from: [0, 0], to: [320, 180], starts: true });
  });

  test("one that leaves ends just inside the edge; one that comes in starts at it", () => {
    const out = clip([160, 90], [1000, 90])!;
    expect(out.from).toEqual([160, 90]);
    expect(out.to[0]).toBeCloseTo(316, 6);
    expect(out.to[1]).toBe(90);
    expect(out.starts).toBe(true);
    const into = clip([-500, 90], [160, 90])!;
    expect(into.from[0]).toBeCloseTo(0, 6);
    expect(into.to).toEqual([160, 90]);
    expect(into.starts).toBe(false);
  });

  test("the direction is kept, from every side", () => {
    for (const [from, to] of [
      [[160, 90], [900, 700]], [[160, 90], [-900, 300]], [[160, 90], [100, -4000]], [[-700, -20], [160, 90]], [[900, 1000], [20, 30]], [[-100, -100], [420, 280]],
    ] as [[number, number], [number, number]][]) {
      const got = clip(from, to)!;
      expect(got, `${from} to ${to}`).not.toBeNull();
      expect(direction(got.from, got.to)).toBeCloseTo(direction(from, to), 6);
      for (const [x, y] of [got.from, got.to]) {
        expect(x).toBeGreaterThanOrEqual(-1e-6);
        expect(x).toBeLessThanOrEqual(W + 1e-6);
        expect(y).toBeGreaterThanOrEqual(-1e-6);
        expect(y).toBeLessThanOrEqual(H + 1e-6);
      }
    }
  });

  test("a scrap of one is drawn long enough to show its direction", () => {
    // Starts 3 px from the right edge and leaves by it.
    const out = clip([317, 90], [5000, 90])!;
    expect(lengthOf(out)).toBeCloseTo(26, 6);
    expect(out.to[0]).toBeLessThanOrEqual(320);
    expect(direction(out.from, out.to)).toBe(0);
    // Comes in from the left and stops 3 px inside.
    const into = clip([-5000, 90], [3, 90])!;
    expect(lengthOf(into)).toBeCloseTo(26, 6);
    expect(into.from[0]).toBeCloseTo(0, 6);
    expect(direction(into.from, into.to)).toBe(0);
  });

  test("one that is never inside, and one that is nowhere, is none", () => {
    expect(clip([-100, 20], [-50, 160])).toBeNull();
    expect(clip([-100, 90], [160, -400])).toBeNull();
    expect(clip([400, 0], [400, 180])).toBeNull();
    expect(clip([50, 50], [50, 50])).toBeNull();
    expect(clip([Number.NaN, 50], [50, 50])).toBeNull();
    expect(clip([50, 50], [Number.POSITIVE_INFINITY, 50])).toBeNull();
  });
});

type Box = { x: number; y: number; w: number; h: number };
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("placeNames", () => {
  const arrow = (from: [number, number], to: [number, number]): DrawnArrow => ({ name: "a", from, to, starts: true });

  test("beside the middle of the line, above it, clear of it", () => {
    const [box] = placeNames([arrow([40, 90], [280, 90])], [50], W, H);
    expect(box!.x + box!.w / 2).toBeCloseTo(160, 6);
    expect(box!.y + box!.h).toBeLessThan(90);
    expect(box!.y + box!.h).toBeGreaterThan(78);
  });

  test("inside the picture, however close to its edge the arrow is", () => {
    for (const [from, to] of [[[0, 0], [320, 0]], [[0, 180], [320, 180]], [[0, 0], [0, 180]], [[320, 180], [320, 0]]] as [[number, number], [number, number]][]) {
      const [box] = placeNames([arrow(from, to)], [90], W, H);
      expect(box, `${from} to ${to}`).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.w).toBeLessThanOrEqual(W);
      expect(box!.y + box!.h).toBeLessThanOrEqual(H);
    }
  });

  test("no name lies on another, and what has no place is said to have none", () => {
    // Thirty arrows from a ring to its middle, on one small picture.
    const many = Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 2;
      return arrow([160 + 150 * Math.cos(a), 90 + 85 * Math.sin(a)], [160 + 40 * Math.cos(a), 90 + 30 * Math.sin(a)]);
    });
    const boxes = placeNames(many, many.map(() => 50), W, H);
    expect(boxes).toHaveLength(30);
    const found = boxes.filter((box) => box !== null);
    expect(found.length).toBeGreaterThan(8);
    expect(found.length).toBeLessThan(30);
    for (const [i, a] of found.entries()) for (const b of found.slice(i + 1)) expect(meet(a, b)).toBe(false);
  });

  test("arrows on one line each get their name", () => {
    const boxes = placeNames([arrow([40, 90], [280, 90]), arrow([40, 90], [280, 90]), arrow([280, 90], [40, 90])], [50, 50, 50], W, H);
    expect(boxes.every((box) => box !== null)).toBe(true);
  });

  test("a name keeps off what it is told to, and an arrow without a name needs no place", () => {
    const line = arrow([40, 90], [280, 90]);
    // Everything above the line is taken: it goes below.
    const [below] = placeNames([line], [50], W, H, (box) => (box.y < 90 ? Infinity : 0));
    expect(below!.y).toBeGreaterThan(90);
    expect(placeNames([line], [50], W, H, () => Infinity)).toEqual([null]);
    // The second has the place that the first would have had.
    const [none, second] = placeNames([line, line], [0, 50], W, H);
    expect(none).toBeNull();
    expect(second).toEqual(placeNames([line], [50], W, H)[0]);
  });
});

/** A panel of a 1080 x 1920 piece. */
const panel = (over: Partial<Panel> = {}): Panel => ({
  scene: "s", index: 0, frame: 0, time: "0.00s", label: "pose", transition: null, caption: { title: "s", time: "", intent: null, notes: [], texts: [] },
  camera: [], changes: [], arrows: [], turns: [], also: { names: [], more: 0 }, ...over,
});
/** What is drawn of a panel's motion on a picture 320 px wide. */
const motion = (over: Partial<Panel>) => motionOf(panel(over), { width: 1080, height: 1920 }, 320, 569, mono);

describe("motionOf", () => {
  test("arrows and turns, in pixels of the picture, with their names on plates", () => {
    const got = motion({ arrows: [{ name: "hero", from: [270, 960], to: [810, 960] }], turns: [{ name: "knob", at: [540, 300], degrees: 240, reach: 100 }] });
    expect(got.arrows).toHaveLength(1);
    expect(got.arrows[0]!.arrow.from).toEqual([80, 284.5]);
    expect(got.arrows[0]!.arrow.to).toEqual([240, 284.5]);
    expect(got.arrows[0]!.label).toBe("hero");
    expect(got.turns).toHaveLength(1);
    expect(got.turns[0]!.label).toBe("knob 240°");
    expect(got.turns[0]!.turn.at[0]).toBeCloseTo(160, 6);
    for (const { plate } of [...got.arrows, ...got.turns]) expect(plate!.w).toBeGreaterThan(40);
    expect(got.also).toBeNull();
  });

  test("what has no name says so by saying nothing; a turn without one has its angle", () => {
    const got = motion({ arrows: [{ name: null, from: [270, 960], to: [810, 960] }], turns: [{ name: null, at: [540, 300], degrees: -90, reach: 100 }] });
    expect(got.arrows[0]).toMatchObject({ label: "", plate: null });
    expect(got.turns[0]!.label).toBe("90°");
    expect(got.also).toBeNull();
  });

  test("a turn goes the way the thing turns, about its middle, and never all the way round", () => {
    const turn = (degrees: number) => motion({ turns: [{ name: null, at: [540, 960], degrees, reach: 100 }] }).turns[0]!.turn;
    /** Clockwise from the top, in degrees, as a turn starts at the top. */
    const angle = ([x, y]: readonly [number, number]): number => ((Math.atan2(y - 284.5, x - 160) * 180) / Math.PI + 90 + 360) % 360;
    expect(angle(turn(90).tip)).toBeCloseTo(90, 6);
    expect(angle(turn(240).tip)).toBeCloseTo(240, 6);
    expect(angle(turn(-90).tip)).toBeCloseTo(270, 6);
    for (const degrees of [360, 1080, -720]) {
      const { tip, from } = turn(degrees);
      expect(Math.hypot(tip[0] - from[0], tip[1] - from[1]), `${degrees}`).toBeGreaterThan(12);
    }
    expect(turn(90).clockwise).toBe(true);
    expect(turn(-90).clockwise).toBe(false);
  });

  test("a turn is as large as what turns, within reason, and shows a line even when the angle is small", () => {
    const radius = (reach: number, degrees = 180): number => motion({ turns: [{ name: null, at: [540, 960], degrees, reach }] }).turns[0]!.turn.radius;
    expect(radius(200)).toBeCloseTo(0.6 * 200 * (320 / 1080), 6);
    expect(radius(5000)).toBe(72);
    expect(radius(10)).toBe(18);
    expect((radius(10, 45) * Math.PI) / 4).toBeGreaterThan(20);
  });

  test("turns about one middle are drawn around each other", () => {
    const got = motion({ turns: [{ name: "roll", at: [540, 960], degrees: -360, reach: 100 }, { name: "knob", at: [542, 955], degrees: -271, reach: 100 }, { name: "far", at: [540, 300], degrees: 90, reach: 100 }] });
    const [roll, knob, far] = got.turns.map((t) => t.turn.radius);
    expect(Math.abs(roll! - knob!)).toBeGreaterThan(10);
    expect(far).toBe(roll);
    const plates = got.turns.map((t) => t.plate!);
    for (const [i, a] of plates.entries()) for (const b of plates.slice(i + 1)) expect(meet(a, b)).toBe(false);
  });

  test("a name keeps off the turns", () => {
    const got = motion({ arrows: [{ name: "hero", from: [270, 960], to: [810, 960] }], turns: [{ name: "knob", at: [540, 900], degrees: 240, reach: 100 }] });
    const { at, radius } = got.turns[0]!.turn;
    expect(meet(got.arrows[0]!.plate!, { x: at[0] - radius, y: at[1] - radius, w: 2 * radius, h: 2 * radius })).toBe(false);
  });

  test("a name for which there is no place is in the caption", () => {
    const heap = Array.from({ length: 6 }, (_, i) => ({ name: `a_layer_with_a_long_name_${i}`, from: [500 + i, 20] as [number, number], to: [560 + i, 60] as [number, number] }));
    const got = motionOf(panel({ arrows: heap, also: { names: ["pick"], more: 2 } }), { width: 1080, height: 1920 }, 200, 60, mono);
    const missing = got.arrows.filter((a) => a.plate === null).length;
    expect(missing).toBeGreaterThan(0);
    expect(got.also).toMatch(/^also moving: a_layer_with_a_long_name_\d, /);
  });
});

test("what else moves, in words", () => {
  const says = (names: string[], more: number): string | null => alsoWords({ names, more });
  expect(says([], 0)).toBeNull();
  expect(says(["pick"], 0)).toBe("also moving: pick");
  expect(says(["pick", "sheen"], 0)).toBe("also moving: pick and sheen");
  expect(says(["pick", "sheen"], 14)).toBe("also moving: pick, sheen and 14 more");
  expect(says([], 1)).toBe("1 more thing moves");
  expect(says([], 14)).toBe("14 more things move");
  // Four names are enough to look for.
  expect(says(["a", "b", "c", "d", "e", "f"], 3)).toBe("also moving: a, b, c, d and 5 more");
});

describe("planSheets", () => {
  const PORTRAIT = { width: 1080, height: 1920 };
  const LANDSCAPE = { width: 1920, height: 1080 };
  /** Scenes of so many panels each, named a, b, c... */
  const scenes = (...counts: number[]): Panel[] =>
    counts.flatMap((n, s) => Array.from({ length: n }, () => panel({ scene: String.fromCharCode(97 + s) }))).map((p, index) => ({ ...p, index }));
  /** Each sheet as its rows, a row as its runs: "a3 b1", with a "+" when the scene has begun before. */
  const plan = (panels: Panel[], frame: { width: number; height: number }): string[][] =>
    planSheets(panels, frame).map((sheet) => sheet.rows.map((row) => row.map((run) => `${run.continued ? "+" : ""}${run.panels[0]!.scene}${run.panels.length}`).join(" ")));

  test("a scene stays in one row when it fits in one, and shares it with the next when that fits too", () => {
    expect(plan(scenes(3, 3), PORTRAIT)).toEqual([["a3", "b3"]]);
    expect(plan(scenes(1, 3, 2, 2), PORTRAIT)).toEqual([["a1 b3", "c2 d2"]]);
    expect(plan(scenes(1, 2, 2, 1), LANDSCAPE)).toEqual([["a1 b2", "c2 d1"]]);
    expect(plan(scenes(1, 1, 1, 2), LANDSCAPE)).toEqual([["a1 b1 c1", "d2"]]);
  });

  test("a scene longer than a row starts one, and goes on in the next", () => {
    expect(plan(scenes(7, 1), PORTRAIT)).toEqual([["a4", "+a3 b1"]]);
    expect(plan(scenes(1, 7, 1), PORTRAIT)).toEqual([["a1", "b4"], ["+b3 c1"]]);
    expect(plan(scenes(1, 4), LANDSCAPE)).toEqual([["a1", "b3", "+b1"]]);
  });

  test("twelve panels to a sheet at most, and no sheet taller than can be read", () => {
    expect(plan(scenes(3, 3, 3, 3, 3), LANDSCAPE)).toEqual([["a3", "b3", "c3", "d3"], ["e3"]]);
    // Four rows, though there are only ten panels in them; three of square ones, and two of those that are as tall as a phone.
    expect(plan(scenes(3, 2, 3, 2, 3), LANDSCAPE)).toEqual([["a3", "b2", "c3", "d2"], ["e3"]]);
    expect(plan(scenes(3, 3, 3, 3), { width: 1080, height: 1080 })).toEqual([["a3", "b3", "c3"], ["d3"]]);
    expect(plan(scenes(4, 4, 4), PORTRAIT)).toEqual([["a4", "b4"], ["c4"]]);
    // A picture may be as tall as it likes: there is a row on every sheet.
    expect(plan(scenes(4, 4), { width: 100, height: 4000 })).toEqual([["a4"], ["b4"]]);
    // A scene that a sheet ends in goes on on the next.
    expect(plan(scenes(4, 7), PORTRAIT)).toEqual([["a4", "b4"], ["+b3"]]);
  });

  test("each sheet knows its number and how many there are; no panels are no sheets", () => {
    expect(planSheets(scenes(4, 4, 4, 4), PORTRAIT).map((s) => [s.number, s.of])).toEqual([[1, 2], [2, 2]]);
    expect(planSheets([], PORTRAIT)).toEqual([]);
    expect(planSheets(scenes(7, 7, 7, 7, 7), PORTRAIT).flatMap((s) => s.rows.flat().flatMap((run) => run.panels.map((p) => p.index)))).toEqual(Array.from({ length: 35 }, (_, i) => i));
  });
});
