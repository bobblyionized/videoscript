/**
 * Laying a text out: where every letter of it stands.
 *
 * A text is a block of lines. Its box is as wide as its longest line and as
 * high as its lines together, and that box is what `pos` and `anchor` place.
 * Every line has the height the text's own size gives it, also when a word in
 * it is larger, so that restyling a word moves no line.
 *
 * All lengths that come out are pixels from the top left of that box.
 */
import type { FontBook, FontFace, ShapedGlyph, ShapeOptions } from "../fonts/types.js";

export interface TextStyle {
  family: string;
  weight: number;
  /** The font size in pixels. Null is the size of the text it stands in. */
  size: number | null;
  /** Added between two letters, in pixels, whatever the size. */
  tracking: number;
  /** Figures of one width. */
  tabular: boolean;
}

export interface TextInput {
  /** The text, in parts of one style each. A part without a style has the text's own. */
  runs: { text: string; style: TextStyle | null }[];
  style: TextStyle & { size: number };
  align: "left" | "center" | "right";
  /** The height of a line, in sizes. */
  leading: number;
  /** Lines are broken so that none is wider than this, in pixels. */
  wrap: number | null;
  /** The text is set in the size at which its longest line is this wide. Then its own size only decides where it wraps. */
  fit: number | null;
  /** How many words stand on each line, when that is settled already. `wrap` breaks nothing then. */
  rows?: readonly number[];
}

export interface PlacedGlyph {
  /** Its outline, by its key and as path data: 1000 units to the font size. */
  key: string;
  d: string;
  /** Where the outline's origin is: on the baseline, at the letter's left. */
  x: number;
  y: number;
}

/** What is one letter to a reader: a character with its accents, or several that the font draws as one. */
export interface Letter {
  text: string;
  /** Where it stands in the layout's `text`. */
  at: number;
  run: number;
  line: number;
  /** Which word it belongs to, counted through the whole text; -1 for a space between words. */
  word: number;
  x: number;
  /** Without the tracking after it. */
  width: number;
  /** It has no ink. */
  blank: boolean;
  glyphs: PlacedGlyph[];
}

export interface TextLine {
  /** The part of the text that is on it. */
  from: number;
  to: number;
  x: number;
  width: number;
  top: number;
  baseline: number;
}

export interface TextLayout {
  /** The words of all the runs, as they were laid out: composed characters, `\n` for a break, a space for a tab. */
  text: string;
  width: number;
  height: number;
  /** The font size of the text, and of each of its runs. */
  size: number;
  sizes: number[];
  lines: TextLine[];
  letters: Letter[];
}

/** A line can be broken at these, and they part words. A no-break space is not among them. */
const SPACES = " \\u1680\\u2000-\\u2006\\u2008-\\u200a\\u205f\\u3000";
const WORD = new RegExp(`[^${SPACES}\\n]+`, "gu");
const SPACE = new RegExp(`^[${SPACES}]$`, "u");
const ACCENT = /^\p{M}/u;
/** Joiners, soft hyphens and their like: they say how others are drawn, and are nothing themselves. */
const UNSEEN = /^\p{Default_Ignorable_Code_Point}+$/u;

/** So little too wide is still not too wide: widths are sums of rounded numbers. */
const HAIR = 1e-6;
/** The largest size that fitting gives. A line of one thin letter would ask for a size nothing can be drawn at. */
const LARGEST = 20_000;

type Range = readonly [from: number, to: number];

/** A line before it has a place: its letters from 0 on. `grows` is the part of its width that is in proportion to the text's size. */
interface SetLine {
  letters: Omit<Letter, "line" | "word">[];
  width: number;
  grows: number;
}

interface Run {
  from: number;
  to: number;
  style: TextStyle;
}

const sameLetters = (a: TextStyle, b: TextStyle): boolean =>
  a.family === b.family && a.weight === b.weight && a.size === b.size && a.tracking === b.tracking && a.tabular === b.tabular;

/** Sets parts of one text as lines, at any size. */
class Setter {
  readonly text: string;
  private readonly runs: Run[] = [];
  /** The runs again, with those that differ in no way a letter would show taken as one: they are set together, so that a word in another colour stands as it would without it. */
  private readonly stretches: Run[] = [];

  constructor(input: TextInput, private readonly fonts: FontBook) {
    let text = "";
    for (const { text: words, style } of input.runs) {
      const from = text.length;
      text += words.replace(/\r\n?/g, "\n").replace(/\t/g, " ").normalize("NFC");
      const run: Run = { from, to: text.length, style: style ?? { ...input.style, size: null } };
      this.runs.push(run);
      const before = this.stretches[this.stretches.length - 1];
      if (before !== undefined && sameLetters(before.style, run.style)) before.to = run.to;
      else this.stretches.push({ ...run });
    }
    this.text = text;
  }

  sizes(size: number): number[] {
    return this.runs.map((run) => run.style.size ?? size);
  }

  /** The font of a style at a size. A name that is not in the book has been reported where it is written; here the first font stands in for it. */
  face(style: TextStyle, size: number): FontFace {
    const face = this.fonts.face(style.family, style.weight, size) ?? this.fonts.face(this.fonts.families[0]!, style.weight, size);
    if (face === null) throw new Error("a text cannot be laid out without a font");
    return face;
  }

  /** The glyphs of a stretch of text in one font. Letters of two runs are never drawn as one, or one of them would lose its own look. */
  private shape(face: FontFace, start: number, end: number, options: ShapeOptions): ShapedGlyph[] {
    const glyphs = face.shape(this.text.slice(start, end), options);
    const torn = this.runs.find((run) => glyphs.some((g) => start + g.at < run.from && run.from < start + g.at + g.length));
    if (torn === undefined) return glyphs;
    const rest = this.shape(face, torn.from, end, options).map((g) => ({ ...g, at: g.at + torn.from - start }));
    return [...this.shape(face, start, torn.from, options), ...rest];
  }

  line([from, to]: Range, size: number): SetLine {
    const letters: SetLine["letters"] = [];
    let x = 0;
    let grows = 0;
    /** The tracking after the last letter, which only counts when another follows. */
    let gap = 0;
    for (const { from: first, to: end, style } of this.stretches) {
      const [start, stop] = [Math.max(from, first), Math.min(to, end)];
      if (!(start < stop)) continue;
      const { tracking, tabular } = style;
      const own = style.size ?? size;
      const face = this.face(style, own);
      let last: SetLine["letters"][number] | null = null;
      for (const { glyph, at, length, advance, dx, dy } of this.shape(face, start, stop, { tabular, spaced: tracking !== 0 })) {
        const text = this.text.slice(start + at, start + at + length);
        if (UNSEEN.test(text)) continue;
        const joins = last !== null && (length === 0 || ACCENT.test(text));
        if (!joins) x += gap;
        const { key, d } = face.outline(glyph);
        const placed: PlacedGlyph = { key, d, x: x + dx * own, y: dy * own };
        const width = advance * own;
        if (joins) {
          last!.text += text;
          last!.width += width;
          last!.blank &&= d === "";
          last!.glyphs.push(placed);
        } else letters.push((last = { text, at: start + at, run: this.runs.findIndex((run) => start + at < run.to), x, width, blank: d === "", glyphs: [placed] }));
        x += width;
        if (style.size === null) grows += width;
        gap = tracking;
      }
    }
    return { letters, width: Math.max(0, x), grows };
  }

  /** The lines as they are written, each from its first character to the one before the break. */
  written(): Range[] {
    const out: Range[] = [];
    let from = 0;
    for (const part of this.text.split("\n")) {
      out.push([from, from + part.length]);
      from += part.length + 1;
    }
    return out;
  }

  /** The lines with so many words on each, from the first letter of a line to its last. */
  rows(counts: readonly number[]): Range[] {
    const words = [...this.text.matchAll(WORD)];
    let next = 0;
    let end = 0;
    return counts.map((count): Range => {
      const [first, last] = [words[next], words[next + count - 1]];
      next += count;
      if (count === 0 || first === undefined || last === undefined) return [end, end];
      return [first.index, (end = last.index + last[0].length)];
    });
  }

  /** A written line broken so that none of its parts is wider than `most`, or only one word is on it. The spaces at a break go. */
  wrapped(range: Range, size: number, most: number): Range[] {
    const words = [...this.text.slice(...range).matchAll(WORD)].map((m): Range => [range[0] + m.index, range[0] + m.index + m[0].length]);
    if (words.length === 0) return [[range[0], range[0]]];
    const { letters } = this.line(range, size);
    // Where each word starts and ends when they all stand on one line.
    let next = 0;
    const places = words.map(([from, to]): Range => {
      while (next < letters.length && letters[next]!.at < from) next++;
      const first = letters[next];
      let end = first?.x ?? 0;
      while (next < letters.length && letters[next]!.at < to) end = letters[next]!.x + letters[next++]!.width;
      return [first?.x ?? 0, end];
    });
    let limit = most;
    for (let tries = 0; ; tries++) {
      const lines = breakWords(places, limit).map(([a, b]): Range => [words[a]![0], words[b - 1]![1]]);
      // A letter can stand differently at the end of a line than before a space: what counts is the line as it is set.
      const over = Math.max(0, ...lines.map((line) => (SPACES_IN.test(this.text.slice(...line)) ? this.line(line, size).width - most : 0)));
      if (over <= HAIR || tries === 4) return lines;
      limit -= over;
    }
  }
}
const SPACES_IN = new RegExp(`[${SPACES}]`, "u");

/**
 * Which words go on which line, as pairs of the first and the one after the
 * last: on as few lines as they fit on and, of all the ways to do that, as
 * evenly as they can be. When two ways are as even, the longer line comes first.
 */
function breakWords(places: Range[], most: number): Range[] {
  const best: { lines: number; cost: number; from: number }[] = [{ lines: 0, cost: 0, from: 0 }];
  for (let to = 1; to <= places.length; to++) {
    let pick: (typeof best)[number] | null = null;
    for (let from = to - 1; from >= 0; from--) {
      const room = most - (places[to - 1]![1] - places[from]![0]);
      if (room < -HAIR && from < to - 1) break;
      const before = best[from]!;
      const [lines, cost] = [before.lines + 1, before.cost + Math.max(0, room) ** 2];
      if (pick === null || lines < pick.lines || (lines === pick.lines && cost < pick.cost - HAIR)) pick = { lines, cost, from };
    }
    best.push(pick!);
  }
  const out: Range[] = [];
  for (let to = places.length; to > 0; to = best[to]!.from) out.unshift([best[to]!.from, to]);
  return out;
}

/** The size at which the widest of some lines is `width` wide. What does not grow with the size, a word in a size of its own or tracking, keeps its width. */
function fitted(setter: Setter, ranges: Range[], width: number, size: number): number {
  let found = size;
  // A font can have wider letters for small sizes, so the size found may ask for other letters than it was found with.
  for (let i = 0; i < 8; i++) {
    const sizes = ranges.map((range) => setter.line(range, found)).filter((line) => line.grows > 0).map((line) => ((width - (line.width - line.grows)) * found) / line.grows);
    const next = Math.min(LARGEST, ...sizes);
    if (sizes.length === 0 || !(next > 0)) return size;
    if (Math.abs(next - found) <= 1e-9 * found) break;
    // Going back and forth between two of them, it stays at the smaller, which is not too wide.
    found = i < 6 ? next : Math.min(found, next);
  }
  return Math.floor(found * 1000 + HAIR) / 1000;
}

/** To a thousandth of a pixel, and never "-0". */
const r = (value: number): number => Math.round(value * 1000) / 1000 + 0;

export function layoutText(input: TextInput, fonts: FontBook): TextLayout {
  const setter = new Setter(input, fonts);
  const { wrap, fit, style, align, leading, rows } = input;
  const ranges = rows !== undefined ? setter.rows(rows) : setter.written().flatMap((range) => (wrap !== null && wrap > 0 ? setter.wrapped(range, style.size, wrap) : [range]));
  const size = fit !== null && fit > 0 ? fitted(setter, ranges, fit, style.size) : style.size;

  const set = ranges.map((range) => setter.line(range, size));
  const width = Math.max(0, ...set.map((line) => line.width));
  const share = align === "left" ? 0 : align === "right" ? 1 : 0.5;
  const high = leading * size;
  const { ascent, descent } = setter.face(style, size);
  const stand = (high - (ascent + descent) * size) / 2 + ascent * size;

  let word = -1;
  let inWord = false;
  const letters: Letter[] = [];
  const lines = set.map((line, i): TextLine => {
    const [from, to] = ranges[i]!;
    const [x, top] = [(width - line.width) * share, i * high];
    inWord = false;
    for (const letter of line.letters) {
      const space = SPACE.test(letter.text);
      if (!space && !inWord) word++;
      inWord = !space;
      const glyphs = letter.glyphs.map((g) => ({ ...g, x: r(x + g.x), y: r(top + stand + g.y) }));
      letters.push({ text: letter.text, at: letter.at, run: letter.run, line: i, word: space ? -1 : word, x: r(x + letter.x), width: r(letter.width), blank: letter.blank, glyphs });
    }
    return { from, to, x: r(x), width: r(line.width), top: r(top), baseline: r(top + stand) };
  });
  return { text: setter.text, width: r(width), height: r(lines.length * high), size, sizes: setter.sizes(size), lines, letters };
}
