/**
 * A text as layers: which layers its letters are drawn in, and what is said of
 * the characters that cannot be drawn. Where the letters stand is worked out in
 * text.ts.
 *
 * A text is one layer, unless some of its words look different, it is larger
 * than a picture should be, or its letters, words or lines do something by
 * themselves. Then it is a group with everything that is said of the text as a
 * whole, its place above all, and in it a layer for each piece.
 */
import type { FontBook } from "../fonts/types.js";
import type { Layer, ShapeSpec } from "../timeline/ir.js";
import type { Box } from "../timeline/path.js";
import { tracksOfPaint, type LineLook, type Painting } from "./paints.js";
import type { Unit } from "./pieces.js";
import { layoutText, type Letter, type TextInput, type TextLayout, type TextStyle } from "./text.js";
import { tidy } from "./units.js";

/** How letters are set: what can be written under a text for all of it, and under its `em` for the marked words alone. What they are painted with is on the text's layer. */
export interface Look {
  family: string;
  weight: number;
  /** The font size, in pixels. */
  size: number;
  tracking: number;
  /** Figures of one width. */
  tabular: boolean;
}

/** What is another way for the marked words of a text. */
export interface Emphasis {
  look: Partial<Look>;
  /** Their stroke; null when nothing is said of it, which is something else than a stroke of `none`. */
  stroke: Painting | null;
}

/** A text as the script has it. */
export interface Text {
  words: string;
  look: Look;
  align: TextInput["align"];
  /** The height of a line, in sizes. */
  leading: number;
  wrap: number | null;
  fit: number | null;
  /** How the outlines of its letters are drawn, those of the marked words too. */
  line: LineLook;
  /** What is another way for the words between stars; null when the text has no `em`, and its stars are stars. */
  em: Emphasis | null;
}

/** Letters of a text that are a layer of their own: those from `from` to `to`, that one not included, all of one run of the layout. */
export interface LetterRun {
  from: number;
  to: number;
  /** Whether they are marked words. */
  marked: boolean;
}

export interface SetText {
  layout: TextLayout;
  /** All that it says, without the stars around marked words. */
  words: string;
  /** Which of the layout's runs are marked words. */
  marked: boolean[];
  /** The letters of each layer that the text has to be cut into; null when it is one layer. */
  cuts: LetterRun[] | null;
}

/** The runs of a text: with `em`, what stands between two stars is marked. A star next to a space is a star on the side of the space, so that `2 * 3` stays as it is. */
function runsOf(words: string, em: boolean): { text: string; marked: boolean }[] {
  if (!em) return [{ text: words, marked: false }];
  return words.split(/\*(?=[^\s*])([^*]*[^\s*])\*/u).map((text, i) => ({ text, marked: i % 2 === 1 })).filter((run) => run.text !== "");
}

/** A picture of letters is made no larger than this, in pixels: half of what a texture can be, so that a text twice as near the camera is still sharp. */
const MOST = 2048;

type Glyphs = Extract<ShapeSpec, { kind: "glyphs" }>;

interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const around = (a: Bounds, b: Bounds): Bounds => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
/** Where a letter is: as wide as it is, and as high as its line. */
function boundsOf({ lines, height }: TextLayout, letter: Letter): Bounds {
  const { top } = lines[letter.line]!;
  return { x0: letter.x, y0: top, x1: letter.x + letter.width, y1: top + height / lines.length };
}
const fits = ({ x0, y0, x1, y1 }: Bounds): boolean => x1 - x0 <= MOST && y1 - y0 <= MOST;
/** To a thousandth of a pixel, as text.ts gives them. */
const r = (value: number): number => Math.round(value * 1000) / 1000 + 0;

/** The letters of a layer, in a box of its own that has its left and its top at `x0` and `y0`. What has no ink is left out: a space. */
const glyphsOf = (letters: readonly Letter[], size: number, { x0, y0, x1, y1 }: Bounds): Glyphs => ({
  kind: "glyphs", size, w: r(x1 - x0), h: r(y1 - y0),
  glyphs: letters.flatMap((letter) => letter.glyphs).filter((g) => g.d !== "").map(({ key, x, y }) => ({ g: key, x: r(x - x0), y: r(y - y0) })),
});

/** Lays a text out, and says how it has to be cut: into the stretches of letters that look the same, and those into parts that are not too large, between words. `rows` is how many words stand on each line, when that is settled. */
export function setText(text: Omit<Text, "line">, fonts: FontBook, rows?: readonly number[]): SetText {
  const { look, em, align, leading, wrap, fit } = text;
  const runs = runsOf(text.words, em !== null);
  const marked = runs.map((run) => run.marked);
  const words = runs.map((run) => run.text).join("");
  const style = ({ family, weight, tracking, tabular }: Look): Omit<TextStyle, "size"> => ({ family, weight, tracking, tabular });
  const layout = layoutText({
    runs: runs.map((run) => ({ text: run.text, style: run.marked ? { ...style({ ...look, ...em?.look }), size: em?.look.size ?? null } : null })),
    style: { ...style(look), size: look.size }, align, leading, wrap, fit, ...(rows !== undefined && { rows }),
  }, fonts);
  if (!marked.includes(true) && layout.width <= MOST && layout.height <= MOST) return { layout, words, marked, cuts: null };
  const cuts = runsIn(layout, marked, 0, layout.letters.length);
  // A single word that is too large stays one layer, and a text of nothing but that is no group.
  return { layout, words, marked, cuts: !marked.includes(true) && cuts.length < 2 ? null : cuts };
}

/** What the letters from `from` to `to` have to be cut into: the stretches that look the same, and those into parts that are not too large, between words. */
export function runsIn(layout: TextLayout, marked: readonly boolean[], from: number, to: number): LetterRun[] {
  /** The words, each in as many parts as there are looks in it: the least that a layer can have. */
  const parts: { from: number; to: number; run: number; word: number; bounds: Bounds }[] = [];
  for (let i = from; i < to; i++) {
    const letter = layout.letters[i]!;
    const { run, word } = letter;
    if (word < 0) continue;
    const before = parts.at(-1);
    const bounds = boundsOf(layout, letter);
    if (before?.run === run && before.word === word) Object.assign(before, { to: i + 1, bounds: around(before.bounds, bounds) });
    else parts.push({ from: i, to: i + 1, run, word, bounds });
  }
  const joined: typeof parts = [];
  for (const part of parts) {
    const before = joined.at(-1);
    const bounds = around(before?.bounds ?? part.bounds, part.bounds);
    if (before?.run === part.run && fits(bounds)) Object.assign(before, { to: part.to, bounds });
    else joined.push(part);
  }
  return joined.map(({ from, to, run }) => ({ from, to, marked: marked[run]! }));
}

/** A text as one layer: the letters of the whole of it, in the box of the whole of it. Also one without a letter has a size and a place. */
export const wholeShape = (layout: TextLayout): Glyphs => glyphsOf(layout.letters, layout.size, { x0: 0, y0: 0, x1: layout.width, y1: layout.height });

/** Some letters of a text in a box of their own, and where that is in the layout. */
export function lettersIn(layout: TextLayout, from: number, to: number): { shape: Glyphs; box: Box } {
  const letters = layout.letters.slice(from, to);
  const bounds = letters.map((letter) => boundsOf(layout, letter)).reduce(around);
  const shape = glyphsOf(letters, layout.sizes[letters[0]!.run]!, bounds);
  return { shape: { ...shape, at: { x: r(bounds.x0), y: r(bounds.y0) } }, box: { x: bounds.x0, y: bounds.y0, w: shape.w, h: shape.h } };
}

/** Where something in a text is, for a layer in the text's own: `at` is what the layer it is in is placed by, in the layout. */
const slotAt = (x: number, y: number, at: Corner): Layer["slot"] => ({ x: tidy(x - at.x), y: tidy(y - at.y), z: 0, rotate: 0 });

/** A place in the layout of a text, in pixels from its top left. */
export interface Corner {
  x: number;
  y: number;
}

/** What nothing in a text has for itself: each doing it would throw a shadow on the letter beside it. */
const OF_THE_WHOLE = { anchorX: 0.5, anchorY: 0.5, blend: "normal", effects: [], mask: null, wipe: null, film: null, echo: null } as const;

/**
 * Some letters of a text as a layer of their own. `whole` is the text's own layer, a group from here on: its place, its
 * size and its opacity are those of all of them, and so is what is done to the picture they make together, its effects,
 * its blur, an edge that goes over it, its echo and how it is laid over what is behind it. What it is painted with, and
 * how that changes, is what each of them has, unless `fill` or `stroke` is another. Without anything said of a single
 * one they look as the one layer would.
 */
export function cutText(
  whole: Layer, layout: TextLayout, cut: LetterRun,
  { id, parent, at, fill, stroke }: { id: string; parent: string; at: Corner; fill: Painting; stroke: Painting },
): Layer {
  const [first, last] = [layout.letters[cut.from]!, layout.letters[cut.to - 1]!];
  const { shape, box } = lettersIn(layout, cut.from, cut.to);
  const [inFill, inStroke] = [tracksOfPaint(fill, "fill"), tracksOfPaint(stroke, "stroke")];
  return {
    ...whole, ...OF_THE_WHOLE, effects: [],
    id, kind: "text", parent, of: whole.id, words: layout.text.slice(first.at, last.at + last.text.length), shape,
    fill: fill.fill, stroke: stroke.stroke,
    paintBox: fill === whole ? { x: r(-box.x), y: r(-box.y), w: layout.width, h: layout.height } : null,
    tracks: { ...inFill.tracks, ...inStroke.tracks }, colors: { ...inFill.colors, ...inStroke.colors },
    slot: slotAt(box.x + shape.w / 2, box.y + shape.h / 2, at),
  };
}

/** A unit of a text that has to be drawn in several layers: the group they are in, which is placed by the middle of its box. */
export const unitGroup = (whole: Layer, unit: Unit, id: string, at: Corner): Layer => ({
  ...whole, ...OF_THE_WHOLE, effects: [],
  id, kind: "group", parent: whole.id, of: whole.id, words: unit.words, shape: null, fill: null, stroke: null, paintBox: null, tracks: {}, colors: {}, wobble: null,
  slot: slotAt(unit.box.x + unit.box.w / 2, unit.box.y + unit.box.h / 2, at),
});

/** What has a direction of its own, and it is from the right to the left: Hebrew, Arabic and the scripts related to them. */
const FROM_THE_RIGHT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u;
export const readsFromTheRight = (words: string): boolean => FROM_THE_RIGHT.test(words);

/** What stands in a string for a break or a space and is no character of a font. */
const LAYOUT = /^[\n\r\t]$/;
/** What a reader could see: anything else is named by its number. */
const SHOWS = /^[\p{L}\p{N}\p{P}\p{S}]/u;
/** Cuts a string into what a reader calls letters. Made when it is needed, which is hardly ever. */
let reader: Intl.Segmenter | undefined;

/** What of a text its fonts do not have, by the font: each once, as a reader would name it. */
export function missingFrom(text: Text, fonts: FontBook): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const run of runsOf(text.words, text.em !== null)) {
    const { family, weight, size } = run.marked ? { ...text.look, ...text.em?.look } : text.look;
    // The face that the letters are drawn with, as text.ts finds it.
    const face = fonts.face(family, weight, size) ?? fonts.face(fonts.families[0]!, weight, size)!;
    const lacking = (part: string): string[] => [...part].filter((char) => !LAYOUT.test(char) && !face.has(char));
    const chars = run.text.normalize("NFC");
    if (lacking(chars).length === 0) continue;
    for (const { segment } of (reader ??= new Intl.Segmenter("en", { granularity: "grapheme" })).segment(chars)) {
      const lacks = lacking(segment);
      if (lacks.length === 0) continue;
      const name = SHOWS.test(segment) ? `"${segment}"` : lacks.map((char) => `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`).join(" ");
      const names = out.get(face.family);
      if (names === undefined) out.set(face.family, [name]);
      else if (!names.includes(name)) names.push(name);
    }
  }
  return out;
}
