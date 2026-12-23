/**
 * A text in units: its letters, its words or its lines, each of which can move
 * by itself. Here is what the units of a text are and where they stand.
 *
 * A unit is something a reader sees. A space is none, and nor is an empty line,
 * so that nothing waits for them; letters that the font joins into one shape
 * are one.
 */
import type { UnitKind } from "../syntax/ast.js";
import type { Layer, Track } from "../timeline/ir.js";
import { pathBounds, type Box } from "../timeline/path.js";
import { pictureKind } from "../timeline/picture.js";
import { isOver } from "../timeline/placement.js";
import type { TextLayout } from "./text.js";

export type { UnitKind };
export const UNIT_KINDS: readonly UnitKind[] = ["letter", "word", "line"];

export interface Unit {
  index: number;
  by: UnitKind;
  words: string;
  /** Its letters in the layout, the one at `to` not included. */
  from: number;
  to: number;
  /** As wide as its letters are set, and as high as its line. */
  box: Box;
  /** Only what is drawn. */
  ink: Box;
  /** All of it stands between stars, but for a comma or the like. */
  marked: boolean;
}

/** To a thousandth of a pixel, as text.ts gives them, and never "-0". */
const r = (value: number): number => Math.round(value * 1000) / 1000 + 0;

/** Where the ink of an outline is, by its key: an outline is measured once, however many letters and texts have it. */
const inks = new Map<string, Box>();
/** Past so many they are all let go: a piece has some hundreds. */
const MOST_INKS = 4096;

function inkOf(key: string, d: string): Box {
  let ink = inks.get(key);
  if (ink === undefined) {
    if (inks.size >= MOST_INKS) inks.clear();
    inks.set(key, (ink = pathBounds(d)));
  }
  return ink;
}

/** Where the ink is of the letters `from` to `to` of a layout, that one not included; a box of nothing when they have none. */
export function inkIn({ letters, sizes }: TextLayout, from: number, to: number): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = from; i < to; i++) {
    const { run, glyphs } = letters[i]!;
    const k = sizes[run]! / 1000;
    for (const { key, d, x, y } of glyphs) {
      if (d === "") continue;
      const ink = inkOf(key, d);
      if (ink.w === 0 && ink.h === 0) continue;
      [x0, y0, x1, y1] = [Math.min(x0, x + ink.x * k), Math.min(y0, y + ink.y * k), Math.max(x1, x + (ink.x + ink.w) * k), Math.max(y1, y + (ink.y + ink.h) * k)];
    }
  }
  return x0 > x1 ? { x: 0, y: 0, w: 0, h: 0 } : { x: r(x0), y: r(y0), w: r(x1 - x0), h: r(y1 - y0) };
}

/** How far each text's lowest letter goes below the line it stands on: 0 when none does. */
const feet = new WeakMap<TextLayout, number>();

export function footOf(layout: TextLayout): number {
  let foot = feet.get(layout);
  if (foot === undefined) {
    const { letters, lines } = layout;
    foot = letters.reduce((low, { line, blank }, i) => {
      if (blank) return low;
      const { y, h } = inkIn(layout, i, i + 1);
      return h === 0 ? low : Math.max(low, y + h - lines[line]!.baseline);
    }, 0);
    feet.set(layout, (foot = r(foot)));
  }
  return foot;
}

const PUNCTUATION = /^\p{P}+$/u;

/**
 * The units of a text, in the order they are read. `marked` says of each run of
 * the layout whether it stood between stars, as `setText` gives it.
 *
 * Boxes count from the top left of the layout.
 */
export function unitsOf(layout: TextLayout, by: UnitKind, marked: readonly boolean[] = []): Unit[] {
  const { letters, lines, height, text } = layout;
  const groups = new Map<number, { from: number; to: number }>();
  letters.forEach((letter, i) => {
    // What has no ink is part of a unit only when it stands between two letters of it.
    if (letter.blank) return;
    const key = by === "line" ? letter.line : by === "word" ? letter.word : i;
    const group = groups.get(key);
    if (group === undefined) groups.set(key, { from: i, to: i + 1 });
    else group.to = i + 1;
  });

  return [...groups.values()].map(({ from, to }, index): Unit => {
    const own = letters.slice(from, to);
    const [first, last] = [own[0]!, own.at(-1)!];
    const line = lines[first.line]!;
    const [left, right] = [Math.min(...own.map((l) => l.x)), Math.max(...own.map((l) => l.x + l.width))];

    // A comma after the second star is still the end of the marked word.
    const said = own.filter((l) => !l.blank && !PUNCTUATION.test(l.text));
    const judged = said.length > 0 ? said : own;
    return {
      index, by, words: text.slice(first.at, last.at + last.text.length), from, to,
      box: { x: r(left), y: r(line.top), w: r(right - left), h: r(height / lines.length) },
      ink: inkIn(layout, from, to),
      marked: judged.every((l) => marked[l.run] === true),
    };
  });
}

/** What takes a layer out of the plane that it lies in. */
const OUT_OF_PLANE = ["posZ", "dz", "tiltX", "tiltY", "dTiltX", "dTiltY"] as const;
const isAnything = (track: Track | undefined): boolean => track !== undefined && ((track.moves?.length ?? 0) > 0 || (track.curve?.v ?? track.keys.map(({ v }) => v)).some((v) => v !== 0));

/**
 * Makes sheets of the texts in pieces that are drawn as one picture. A shadow, a
 * blur and the like lie in the plane of a text that is one layer, and tilt with
 * it, and so they do when it is in pieces. A letter that leaves the plane needs
 * its depth, and then the picture is made as the text is seen.
 */
export function pressTexts(layers: readonly Layer[], masks: ReadonlySet<string>): void {
  // What lies over a piece goes where that goes, and what lies over the text as a whole is not in its picture.
  const deep = new Set(layers.flatMap(({ id, of, tracks }) => (of !== null && !isOver({ id, of }) && OUT_OF_PLANE.some((name) => isAnything(tracks[name])) ? [of] : [])));
  for (const layer of layers) if (layer.words !== null && !deep.has(layer.id) && pictureKind(layer, masks) === "seen") layer.flat = true;
}
