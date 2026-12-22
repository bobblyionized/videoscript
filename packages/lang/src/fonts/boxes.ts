import { BUNDLED_FONTS } from "../timeline/fonts.js";
import type { FontBook, FontFace } from "./types.js";

/** What the box font has no letter for: everything past the accents of the Latin alphabets. */
const LAST = 0x36f;
const ACCENT = /^\p{M}$/u;

const boxFace = (family: string, weight: number): FontFace => ({
  family,
  weight,
  ascent: 0.8,
  descent: 0.2,
  capHeight: 0.7,
  has: (char) => char.codePointAt(0)! <= LAST,
  shape: (text) => {
    const out = [];
    let at = 0;
    for (const char of text) {
      const code = char.codePointAt(0)!;
      if (code <= LAST) out.push({ glyph: code, at, length: char.length, advance: ACCENT.test(char) ? 0 : 0.6, dx: 0, dy: 0 });
      at += char.length;
    }
    return out;
  },
  outline: (glyph) => ({
    key: `${family}:${weight}:${glyph}:00000000`,
    d: /\s/.test(String.fromCodePoint(glyph)) ? "" : "M50 0L550 0L550-700L50-700Z",
  }),
});

/**
 * Fonts for tests, by the names of the bundled ones: every letter is a box 0.6
 * of the font size wide and 0.7 high, an accent has no width, and a line
 * reaches 0.8 up and 0.2 down. So every number a test expects can be worked
 * out in the head, and no test needs a font file.
 */
export function boxFonts(families: readonly string[] = BUNDLED_FONTS): FontBook {
  const faces = new Map<string, FontFace>();
  return {
    families,
    key: `boxes ${JSON.stringify(families)}`,
    face(family, weight) {
      if (!families.includes(family)) return null;
      const key = `${family} ${weight}`;
      let face = faces.get(key);
      if (face === undefined) faces.set(key, (face = boxFace(family, weight)));
      return face;
    },
  };
}
