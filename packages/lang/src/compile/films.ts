/**
 * What a text shows from frame to frame when that changes: a letter that is
 * looked for, and a number that counts.
 *
 * The room that a text takes is always that of its last words. So a letter that
 * stands in for another is in the middle of that one's place, and a number that
 * is shorter for now stands in the text's box as `align` says.
 */
import type { FontBook } from "../fonts/types.js";
import type { Layer, ShapeSpec } from "../timeline/ir.js";
import { lettersIn, setText, wholeShape, type SetText, type Text } from "./glyphs.js";
import type { TextLayout } from "./text.js";
import type { Said } from "./typing.js";
import { tidy } from "./units.js";

type Glyphs = Extract<ShapeSpec, { kind: "glyphs" }>;
export type Film = NonNullable<Layer["film"]>;

/** Keeps the outline of a letter, by its key. */
export type Keep = (key: string, d: string) => void;

/** The font of a run of the text. */
function faceOf({ look, em }: Text, { layout, marked }: SetText, run: number, fonts: FontBook) {
  const { family, weight } = marked[run] ? { ...look, ...em?.look } : look;
  return fonts.face(family, weight, layout.sizes[run]!) ?? fonts.face(fonts.families[0]!, weight, layout.sizes[run]!)!;
}

/** What the letter at `i` of a layout shows until it is found, from what is said for each frame. */
export function lookingFilm(text: Text, set: SetText, i: number, said: readonly Said[], fonts: FontBook, keep: Keep): Film {
  const letter = set.layout.letters[i]!;
  const { shape, box } = lettersIn(set.layout, i, i + 1);
  const size = set.layout.sizes[letter.run]!;
  const face = faceOf(text, set, letter.run, fonts);
  const baseline = set.layout.lines[letter.line]!.baseline - box.y;
  const shapes = new Map<string, Glyphs>([[letter.text, shape]]);
  return said.map(({ f, words }) => {
    let own = shapes.get(words);
    if (own === undefined) {
      const glyphs = face.shape(words, { tabular: text.look.tabular });
      let x = (box.w - glyphs.reduce((sum, { advance }) => sum + advance * size, 0)) / 2;
      own = { kind: "glyphs", size, w: shape.w, h: shape.h, glyphs: [], at: { ...shape.at! } };
      for (const { glyph, advance, dx, dy } of glyphs) {
        const { key, d } = face.outline(glyph);
        if (d !== "") {
          keep(key, d);
          own.glyphs.push({ g: key, x: tidy(x + dx * size), y: tidy(baseline + dy * size) });
        }
        x += advance * size;
      }
      shapes.set(words, own);
    }
    return { f, shape: own, words, x: 0, y: 0 };
  });
}

/** How many words stand on each line of a layout. */
function rowsOf({ letters, lines }: TextLayout): number[] {
  const rows = lines.map(() => 0);
  let before = -1;
  for (const { line, word } of letters) {
    if (word < 0 || word === before) continue;
    rows[line]!++;
    before = word;
  }
  return rows;
}

/** A layer of a text, and its letters in the layout of the last words. */
export interface Piece {
  layer: Layer;
  from: number;
  to: number;
}

const SHARE = { left: 0, center: 0.5, right: 1 } as const;

/**
 * Gives every layer of a text a film of what is said, each entry in its place. `last` is the layout of the last words, with
 * which the size and the lines are settled. A text that is one layer has itself for a piece.
 */
export function countingFilms(text: Text, last: SetText, said: readonly Said[], whole: Layer, pieces: readonly Piece[], fonts: FontBook, keep: Keep): void {
  const { width, height, size } = last.layout;
  const rows = rowsOf(last.layout);
  const settled: Text = { ...text, look: { ...text.look, size }, wrap: null, fit: null };
  const films = pieces.map((): { film: Film; before: string } => ({ film: [], before: "" }));
  const middles = pieces.map(({ layer, from, to }) => {
    if (layer === whole) return { x: whole.anchorX * width, y: whole.anchorY * height };
    const { x, y, w, h } = lettersIn(last.layout, from, to).box;
    return { x: x + w / 2, y: y + h / 2 };
  });
  for (const { f, words } of said) {
    const { layout } = setText({ ...settled, words }, fonts, rows);
    for (const { glyphs } of layout.letters) for (const { key, d } of glyphs) if (d !== "") keep(key, d);
    // The box of these words, in that of the last ones.
    const left = (width - layout.width) * SHARE[text.align];
    pieces.forEach(({ layer, from, to }, i) => {
      let own: { shape: Glyphs; x: number; y: number; words: string };
      if (layer === whole) own = { shape: wholeShape(layout), x: left + layout.width / 2, y: layout.height / 2, words: layout.text };
      else {
        const [first, end] = [last.layout.letters[from]!, last.layout.letters[to - 1]!];
        // The same words, in as many letters as they have now.
        let [a, b] = [-1, -1];
        layout.letters.forEach(({ run, word }, at) => {
          if (run !== first.run || word < first.word || word > end.word) return;
          if (a < 0) a = at;
          b = at + 1;
        });
        if (a < 0) return;
        const { shape, box } = lettersIn(layout, a, b);
        own = { shape: { ...shape, at: { x: tidy(left + box.x), y: tidy(box.y) } }, x: left + box.x + box.w / 2, y: box.y + box.h / 2, words: layout.text.slice(layout.letters[a]!.at, layout.letters[b - 1]!.at + layout.letters[b - 1]!.text.length) };
      }
      const [x, y] = [tidy(own.x - middles[i]!.x), tidy(own.y - middles[i]!.y)];
      const { shape } = own;
      const now = `${x} ${y} ${JSON.stringify(shape)}`;
      if (now === films[i]!.before) return;
      films[i]!.before = now;
      films[i]!.film.push({ f, shape, words: own.words, x, y });
    });
  }
  // What always shows its last words needs none.
  pieces.forEach(({ layer }, i) => {
    const { film } = films[i]!;
    layer.film = film.length > 1 || film.some(({ words }) => words !== layer.words) ? film : null;
  });
}
