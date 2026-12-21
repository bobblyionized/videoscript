import { describe, expect, test } from "vitest";
import { clipArrow, placeIds, wrapText, type DrawnArrow } from "./board-sheet.js";

// The arithmetic of a storyboard sheet: how words are broken, where arrows are cut and where their names go. What is
// drawn is tested in a real browser (tests/browser/board.spec.ts).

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
    const began = performance.now();
    expect(wrap("a".repeat(1_000_000), 30, 3)).toHaveLength(3);
    expect(wrap("word ".repeat(200_000), 30, 3)).toHaveLength(3);
    expect(performance.now() - began).toBeLessThan(1000);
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
    expect(clip([40, 50], [200, 120])).toEqual({ id: "a", from: [40, 50], to: [200, 120], starts: true });
    // Right up to the edge.
    expect(clip([0, 0], [320, 180])).toEqual({ id: "a", from: [0, 0], to: [320, 180], starts: true });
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

describe("placeIds", () => {
  const arrow = (from: [number, number], to: [number, number]): DrawnArrow => ({ id: "a", from, to, starts: true });

  test("beside the middle of the line, above it, clear of it", () => {
    const [box] = placeIds([arrow([40, 90], [280, 90])], [50], W, H);
    expect(box!.x + box!.w / 2).toBeCloseTo(160, 6);
    expect(box!.y + box!.h).toBeLessThan(90);
    expect(box!.y + box!.h).toBeGreaterThan(78);
  });

  test("inside the picture, however close to its edge the arrow is", () => {
    for (const [from, to] of [[[0, 0], [320, 0]], [[0, 180], [320, 180]], [[0, 0], [0, 180]], [[320, 180], [320, 0]]] as [[number, number], [number, number]][]) {
      const [box] = placeIds([arrow(from, to)], [90], W, H);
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
    const boxes = placeIds(many, many.map(() => 50), W, H);
    expect(boxes).toHaveLength(30);
    const found = boxes.filter((box) => box !== null);
    expect(found.length).toBeGreaterThan(8);
    expect(found.length).toBeLessThan(30);
    for (const [i, a] of found.entries()) for (const b of found.slice(i + 1)) expect(meet(a, b)).toBe(false);
  });

  test("arrows on one line each get their name", () => {
    const boxes = placeIds([arrow([40, 90], [280, 90]), arrow([40, 90], [280, 90]), arrow([280, 90], [40, 90])], [50, 50, 50], W, H);
    expect(boxes.every((box) => box !== null)).toBe(true);
  });
});
