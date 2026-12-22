/**
 * Letters that come one after the other behind a cursor, letters that are
 * looked for until they are found, and numbers that count.
 *
 * What is worked out here is when something shows and what it says, in frames
 * of the piece. The layers for it are made in elements.ts.
 */
import type { Random } from "../expand/random.js";
import type { Track } from "../timeline/ir.js";
import type { Box } from "../timeline/path.js";
import { evalTrack } from "../timeline/tracks.js";
import { hold } from "./motion.js";
import type { TextLayout } from "./text.js";
import { tidy } from "./units.js";

/** What a text says from a frame on. */
export interface Said {
  f: number;
  words: string;
}

// ---------------------------------------------------------------------------
// Typing
// ---------------------------------------------------------------------------

export interface Typed {
  /** When each letter of the layout appears. */
  at: number[];
  /** Where the next letter would begin, on the baseline of its line, from each frame on: there the cursor stands. */
  cursor: { f: number; x: number; y: number }[];
  /** When the last letter has had its time. */
  end: number;
}

/**
 * A text typed from a frame on. Each letter takes the same time, and so do a
 * space and a new line, also one that comes of wrapping: its space was typed.
 */
export function typed({ letters, lines }: TextLayout, pace: { each: number } | { over: number }, from: number): Typed {
  const strokes = letters.length + Math.max(0, lines.length - 1);
  const each = "each" in pace ? pace.each : pace.over / Math.max(1, strokes);
  const time = (stroke: number): number => tidy(from + stroke * each);

  const at = letters.map((letter, i) => time(i + letter.line));
  const cursor: Typed["cursor"] = [];
  let next = 0;
  lines.forEach((line, l) => {
    // The stroke that opens a line leaves the cursor at its start. The first line is open.
    if (l > 0) cursor.push({ f: time(next + l - 1), x: line.x, y: line.baseline });
    for (; next < letters.length && letters[next]!.line === l; next++) {
      cursor.push({ f: at[next]!, x: tidy(letters[next]!.x + letters[next]!.width), y: line.baseline });
    }
  });
  // Before anything is typed it waits where the first letter will be.
  if (cursor.length === 0 || cursor[0]!.f > from) cursor.unshift({ f: from, x: lines[0]?.x ?? 0, y: lines[0]?.baseline ?? 0 });
  return { at, cursor, end: time(strokes) };
}

export const CURSORS = ["bar", "block", "none"] as const;

/** A cursor's box, from where the next letter would begin on the baseline. `capHeight` is the font's, in sizes. */
export function cursorBox(kind: "bar" | "block", size: number, capHeight: number): Box {
  if (kind === "block") return { x: tidy(0.08 * size), y: tidy(-capHeight * size), w: tidy(0.5 * size), h: tidy(capHeight * size) };
  return { x: tidy(0.04 * size), y: tidy(-(capHeight + 0.1) * size), w: tidy(Math.max(2, 0.07 * size)), h: tidy((capHeight + 0.22) * size) };
}

/** The opacity of a cursor that has nothing more to write from a frame on: on for 0.3 s and off for 0.2 s, until its end. Null when it never comes to that. */
export function blink(from: number, until: number, fps: number): Track | null {
  const keys: Track["keys"] = [];
  for (let i = 0; ; i++) {
    const off = tidy(from + (0.5 * i + 0.3) * fps);
    if (off >= until) break;
    if (i === 0) keys.push({ f: tidy(from), v: 1 });
    keys.push({ f: off, v: 0, ease: hold() }, { f: tidy(from + 0.5 * (i + 1) * fps), v: 1, ease: hold() });
  }
  return keys.length === 0 ? null : { keys };
}

// ---------------------------------------------------------------------------
// Decoding
// ---------------------------------------------------------------------------

const range = (from: string, to: string): string[] => {
  const [a, b] = [from.codePointAt(0)!, to.codePointAt(0)!];
  // Of these alphabets only the Greek has a gap: the place of the final sigma's capital, which does not exist.
  return Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((code) => code !== 0x3a2 && code !== 0x3c2).map((code) => String.fromCodePoint(code));
};
/** What a letter can be mistaken for: the others of its alphabet in its case, or the other figures. */
const ALPHABETS: readonly (readonly [is: RegExp, letters: readonly string[]])[] = [
  [/^\p{Nd}/u, range("0", "9")],
  [/^(?=\p{Script=Latin})\p{Lu}/u, range("A", "Z")],
  [/^(?=\p{Script=Latin})\p{Ll}/u, range("a", "z")],
  [/^(?=\p{Script=Greek})\p{Lu}/u, range("\u0391", "\u03a9")],
  [/^(?=\p{Script=Greek})\p{Ll}/u, range("\u03b1", "\u03c9")],
  [/^(?=\p{Script=Cyrillic})\p{Lu}/u, range("\u0410", "\u042f")],
  [/^(?=\p{Script=Cyrillic})\p{Ll}/u, range("\u0430", "\u044f")],
];
/** For what is in none of them: letters without a case, punctuation, signs. */
const KINDS: readonly RegExp[] = [/^\p{L}/u, /^\p{P}/u, /^\p{S}/u];

/**
 * What can stand in for a letter while it is looked for: others of its kind
 * that the font has. For what belongs to no alphabet they come from the text
 * itself, `others`; there may be none.
 */
export function kindred(letter: string, others: readonly string[], has: (char: string) => boolean): string[] {
  // An accent of its own, a letter that is joined to the next: the first character says the kind.
  const char = String.fromCodePoint(letter.codePointAt(0) ?? 0);
  const alphabet = ALPHABETS.find(([is]) => is.test(char));
  if (alphabet !== undefined) return alphabet[1].filter((other) => other !== letter && has(other));
  const kind = KINDS.find((is) => is.test(char));
  return kind === undefined ? [] : [...new Set(others)].filter((other) => other !== letter && kind.test(other) && !ALPHABETS.some(([is]) => is.test(other)));
}

/** What a letter shows until it is found: another one of `choices` every so many frames, never the same twice in a row, and at last itself. */
export function looking(letter: string, choices: readonly string[], { from, lands, every }: { from: number; lands: number; every: number }, random: Random): Said[] {
  const film: Said[] = [];
  if (choices.length === 0) return [{ f: from, words: letter }];
  for (let i = 0; ; i++) {
    const f = tidy(from + i * every);
    if (f >= lands) break;
    const before = film.at(-1)?.words;
    const left = choices.filter((choice) => choice !== before);
    // The only one there is stays.
    if (left.length === 0) break;
    film.push({ f, words: left[Math.floor(random.next() * left.length)]! });
  }
  film.push({ f: Math.max(from, lands), words: letter });
  return film;
}

// ---------------------------------------------------------------------------
// Counting
// ---------------------------------------------------------------------------

/** Where a number stands in a text: `{}`, `{,}` for one with commas between its thousands, or `{:}` for seconds that are shown as on a clock. */
const PLACE = /\{([,:]?)\}/g;

export const hasPlace = (words: string): boolean => words.search(PLACE) >= 0;

/** The three ways a number is written, by what stands between the braces. What they are given is rounded already, so no minute has sixty seconds. */
const WRITTEN: Record<string, (digits: string) => string> = {
  "": (digits) => digits,
  ",": (digits) => digits.replace(/\B(?<!\.\d*)(?=(\d{3})+(?!\d))/g, ","),
  ":": (digits) => {
    const [whole = "", part] = digits.split(".");
    const seconds = Number(whole), two = (n: number): string => String(Math.floor(n)).padStart(2, "0");
    const minutes = seconds < 3600 ? String(Math.floor(seconds / 60)) : `${Math.floor(seconds / 3600)}:${two((seconds % 3600) / 60)}`;
    return `${minutes}:${two(seconds % 60)}${part === undefined ? "" : `.${part}`}`;
  },
};

/** A text with a number in every place for one. `minus` is the sign the font has for it. */
export function counted(words: string, value: number, decimals: number, minus: string): string {
  const unit = 10 ** decimals;
  // What easing leaves behind must not decide which way a half is rounded.
  const digits = (Math.round(tidy(Math.abs(value) * unit)) / unit).toFixed(decimals);
  const sign = value < 0 && /[1-9]/.test(digits) ? minus : "";
  return words.replace(PLACE, (_, way: string) => sign + WRITTEN[way]!(digits));
}

/** What a text says while its number counts: an entry for each frame of its life on which that changes. */
export function counting(words: string, count: Track, life: { from: number; to: number }, decimals: number, minus: string): Said[] {
  const film: Said[] = [];
  const last = count.keys.at(-1)?.f ?? life.from;
  const moves = (count.moves?.length ?? 0) > 0;
  for (let f = life.from; f < life.to; f++) {
    const said = counted(words, evalTrack(count, f, 0), decimals, minus);
    if (said !== film.at(-1)?.words) film.push({ f, words: said });
    if (f >= last && !moves) break;
  }
  return film;
}
