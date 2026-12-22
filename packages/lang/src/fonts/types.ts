/**
 * What the compiler needs to know of a font. The compiler is given a
 * `FontBook` and never opens a file: the real one is made by `openFonts`
 * (`@videoscript/lang/fonts`), and tests use `boxFonts`.
 *
 * Lengths are in font sizes: 0.6 is 60 px at a size of 100 px. Y runs down.
 */

/** A letter as the font draws it, or several that it draws as one, in a line of text. */
export interface ShapedGlyph {
  /** The font's number for it. */
  glyph: number;
  /** The characters it stands for: `length` of them from `at`. One that only adds to what is before it may stand for none. */
  at: number;
  length: number;
  /** How far it is from here to the next one, with the pair's own correction. */
  advance: number;
  /** Drawn so far from its place, as an accent over a letter is. */
  dx: number;
  dy: number;
}

export interface ShapeOptions {
  /** Figures of one width: the font's own, or its usual ones, each in the middle of a place as wide as the widest. */
  tabular?: boolean;
  /** For text with space added between its letters: none are joined, as in a browser. */
  spaced?: boolean;
}

/** The outline of a glyph, 1000 units to the font size, from its place on the baseline. */
export interface GlyphOutline {
  /** Names the outline and nothing else: two outlines with one key are the same. */
  key: string;
  /** Path data. Empty for what has no ink, a space for example. */
  d: string;
}

/** One font at one weight. */
export interface FontFace {
  readonly family: string;
  readonly weight: number;
  /** How far the font reaches above and below the baseline, which is what centres a line of it. */
  readonly ascent: number;
  readonly descent: number;
  readonly capHeight: number;
  /** Whether it can draw a character. True for one that is never drawn, as a joiner is. */
  has(char: string): boolean;
  /** The glyphs of a line, from left to right. The text is taken as it is, in Unicode's composed form (NFC). What the font does not have is left out. */
  shape(text: string, options?: ShapeOptions): ShapedGlyph[];
  outline(glyph: number): GlyphOutline;
}

export interface FontBook {
  /** The names by which the fonts can be asked for. */
  readonly families: readonly string[];
  /**
   * Names the font files by what is in them. Whoever keeps what a script compiled to compares it: two books with one key
   * draw every text the same.
   */
  readonly key: string;
  /**
   * The font nearest to a weight; null for a name that is not in the book. `size` is the font size in pixels: a font
   * that has wider letters for small text gives those below 32 px, as a browser does.
   */
  face(family: string, weight: number, size: number): FontFace | null;
}
