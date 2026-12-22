/**
 * Fonts opened with fontkit: which letters a text is drawn with, how far apart
 * they stand, and their outlines.
 *
 * What comes out agrees with a browser: `tests/browser/letters.spec.ts` holds
 * it against Edge.
 */
import { create, type Font } from "fontkit";
import { outlineData } from "./outline.js";
import type { FontBook, FontFace, GlyphOutline, ShapedGlyph, ShapeOptions } from "./types.js";

/** A file with a font: TTF, OTF, WOFF or WOFF2. */
export interface FontFile {
  /** The name it is asked for by. Without one it goes by the name in the file. */
  family?: string;
  bytes: Uint8Array;
}

/** Characters that change how others are drawn or break, and are never drawn themselves. */
const UNSEEN = /^\p{Default_Ignorable_Code_Point}$/u;

/** How many shaped lines a face remembers. Past it they are all forgotten: a piece has far fewer texts than this. */
const MAX_SHAPED = 4096;

/** FNV-1a: short, quick, and the same on every machine. The glyph's number stands beside it, so only outlines of one glyph could ever be confused. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** The same over the bytes of a file, twice, from two starts: two files of one length and one name would have to agree in both. */
function hashBytes(bytes: Uint8Array): string {
  let [a, b] = [0x811c9dc5, 0x050c5d1f];
  for (let i = 0; i < bytes.length; i++) {
    a = Math.imul(a ^ bytes[i]!, 0x01000193);
    b = Math.imul(b ^ bytes[i]!, 0x01000193) + i | 0;
  }
  return [bytes.length, a >>> 0, b >>> 0].map((n) => n.toString(16)).join("-");
}

/**
 * What reads the tables of a font can fail on one that is damaged, at any letter of it. Such a letter is one that the
 * font does not have. (That a file is damaged is found out when it is opened, by `openFontFile`, but for the odd letter.)
 */
function unless<T>(damaged: T, read: () => T): T {
  try {
    return read();
  } catch {
    return damaged;
  }
}

class Face implements FontFace {
  readonly ascent: number;
  readonly descent: number;
  readonly capHeight: number;
  private readonly outlines = new Map<number, GlyphOutline>();
  /** Which characters it has, of those it was asked for. Each letter of each text is asked for on every save, and to know it is to lay the letter out. */
  private readonly known = new Map<string, boolean>();
  /** A piece is laid out again on every save, and most of its texts are what they were. */
  private readonly shaped = new Map<string, ShapedGlyph[]>();

  constructor(readonly family: string, readonly weight: number, private readonly font: Font) {
    const em = font.unitsPerEm;
    this.ascent = font.ascent / em;
    this.descent = -font.descent / em;
    this.capHeight = (font.capHeight || font.glyphForCodePoint(72).bbox.maxY || 0.7 * em) / em;
  }

  has(char: string): boolean {
    let has = this.known.get(char);
    if (has === undefined) this.known.set(char, (has = UNSEEN.test(char) || this.canDraw(char)));
    return has;
  }

  private canDraw(char: string): boolean {
    return unless(false, () => {
      if (!this.font.hasGlyphForCodePoint(char.codePointAt(0) ?? 0)) return false;
      this.font.layout(char).glyphs.forEach((glyph) => glyph.path);
      return true;
    });
  }

  shape(text: string, { tabular = false, spaced = false }: ShapeOptions = {}): ShapedGlyph[] {
    if (text === "") return [];
    const key = `${tabular ? "t" : "-"}${spaced ? "s" : "-"}${text}`;
    let glyphs = this.shaped.get(key);
    if (glyphs === undefined) {
      if (this.shaped.size >= MAX_SHAPED) this.shaped.clear();
      this.shaped.set(key, (glyphs = unless([], () => this.shapeAnew(text, tabular, spaced))));
    }
    return glyphs;
  }

  /**
   * How wide a figure's place is in figures of one width: that of the widest. A font with figures for tables has them all
   * as wide already. Two of the four that come with the plugin have none, and are the two that a large number is most
   * likely set in: theirs stand in the middle of their places.
   */
  private get figure(): number {
    return (this.widest ??= Math.max(...this.font.layout("0123456789", { tnum: true }, null, null, "ltr").glyphs.map((g) => g.advanceWidth)));
  }
  private widest: number | undefined;

  /** In figures of one width nothing is kerned to a figure either: one that takes another's place must not move what stands around it. */
  private shapeAnew(text: string, tabular: boolean, spaced: boolean): ShapedGlyph[] {
    const features = { ...(tabular ? { tnum: true } : {}), ...(spaced ? { liga: false, clig: false, calt: false } : {}) };
    const { glyphs, positions } = this.font.layout(text, features, null, null, "ltr");
    const em = this.font.unitsPerEm;
    const out: ShapedGlyph[] = [];
    let at = 0;
    glyphs.forEach((glyph, i) => {
      const { id, codePoints } = glyph;
      const length = standsFor(text, at, codePoints);
      let { xAdvance, xOffset } = positions[i]!;
      const { yOffset } = positions[i]!;
      if (tabular && isFigure(glyph)) {
        xOffset += (this.figure - glyph.advanceWidth) / 2;
        xAdvance = this.figure;
      } else if (tabular && isFigure(glyphs[i + 1])) xAdvance = glyph.advanceWidth;
      // Glyph 0 is the box that says a character is missing.
      if (id !== 0) out.push({ glyph: id, at, length, advance: xAdvance / em, dx: xOffset / em, dy: -yOffset / em });
      at += length;
    });
    return out;
  }

  outline(glyph: number): GlyphOutline {
    let outline = this.outlines.get(glyph);
    if (outline === undefined) {
      const d = unless("", () => outlineData(this.font.getGlyph(glyph).path.commands, this.font.unitsPerEm));
      this.outlines.set(glyph, (outline = { key: `${this.family}:${this.weight}:${glyph}:${hash(d)}`, d }));
    }
    return outline;
  }
}

const isFigure = (glyph: { codePoints: number[] } | undefined): boolean => glyph !== undefined && glyph.codePoints.length === 1 && glyph.codePoints[0]! >= 48 && glyph.codePoints[0]! <= 57;

/** How many characters of a text from `at` on a glyph with those code points stands for. */
function standsFor(text: string, at: number, codePoints: number[]): number {
  let length = 0;
  for (const code of codePoints) {
    const next = text.codePointAt(at + length);
    if (next === undefined) break;
    const char = String.fromCodePoint(next);
    // A font without a letter's accented form is given the letter and its accent: the first of them takes the character.
    if (next === code || char.normalize("NFD").codePointAt(0) === code) length += char.length;
  }
  return length;
}

/** Lowest and highest. */
type Span = readonly [number, number];

interface OpenedFont {
  family: string;
  font: Font;
  /** The weights it can be drawn in: one number twice for a font that does not vary. */
  weights: Span;
  /** The sizes, in pixels, over which it changes its letters to suit them. Null for a font that does not. */
  sizes: Span | null;
}

const within = ([low, high]: Span, value: number): number => Math.min(high, Math.max(low, value));

/** What is read past fontkit's own types: the tables of a file, by name. */
interface Tables {
  "OS/2"?: { usWeightClass?: number };
  directory: { tables: Record<string, { offset: number; length: number }> };
}

/** Opens one file. An error names the font: whoever reads it may have several. */
function open({ family, bytes }: FontFile): OpenedFont {
  const name = family ?? "a font without a name";
  try {
    const font = create(bytes);
    if ("fonts" in font) throw new FontProblem(name, "it is a collection of several fonts, and a file with one is needed");
    const tables = font as unknown as Tables;
    // Opening a file reads what is where in it, not what is there. (The tables of the packed formats are found once they are unpacked, which fails by itself.)
    if (font.type === "TTF" && Object.values(tables.directory.tables).some(({ offset, length }) => offset + length > bytes.length)) throw new FontProblem(name, "the file is cut short");
    const axes = font.variationAxes as Record<string, { min: number; max: number } | undefined>;
    const span = (tag: string): Span | null => (axes[tag] ? [axes[tag].min, axes[tag].max] : null);
    const weight = tables["OS/2"]?.usWeightClass || 400;
    return { family: family ?? font.familyName ?? name, font, weights: span("wght") ?? [weight, weight], sizes: span("opsz") };
  } catch (err) {
    throw new FontProblem(name, err instanceof FontProblem ? err.reason : reasonOf(err));
  }
}

/** A font that cannot be used. `reason` says why without its name, for whoever names it himself. */
export class FontProblem extends Error {
  constructor(name: string, readonly reason: string) {
    super(`cannot read the font ${name}: ${reason}`);
  }
}

/** What fontkit says of a file means something to who wrote fontkit. */
const reasonOf = (err: unknown): string =>
  err instanceof Error && err.message === "Unknown font format" ? "it is not a font that can be read here, which are TTF, OTF, WOFF and WOFF2" : "the file is damaged";

/**
 * Opens a font file that somebody brought, as a book with that one font. Throws a `FontProblem` when it is no font, and
 * also when it looks like one and a few of its letters cannot be read.
 */
export function openFontFile(family: string, bytes: Uint8Array): FontBook {
  if (bytes.length === 0) throw new FontProblem(family, "the file is empty");
  const book = openFonts([{ family, bytes }]);
  try {
    const { font } = open({ family, bytes });
    const drawn = Object.keys(font.variationAxes).length > 0 ? font.getVariation({}) : font;
    // Letters that most fonts have, and the first few that this one has.
    for (const { path } of drawn.layout(`Ag1. ${String.fromCodePoint(...drawn.characterSet.slice(0, 8))}`).glyphs) outlineData(path.commands, drawn.unitsPerEm);
  } catch (err) {
    throw new FontProblem(family, reasonOf(err));
  }
  return book;
}

/** Several books as one. A name that is in more than one of them is the first one's. */
export function joinBooks(books: readonly FontBook[]): FontBook {
  return {
    families: [...new Set(books.flatMap((book) => book.families))],
    key: JSON.stringify(books.map((book) => book.key)),
    face: (family, weight, size) => books.find((book) => book.families.includes(family))?.face(family, weight, size) ?? null,
  };
}

/**
 * Fonts to lay text out with, by name. Several files may have one name, a
 * regular and a bold for example. Throws when a file is not a font.
 */
export function openFonts(files: FontFile[]): FontBook {
  const fonts = files.map(open);
  const faces = new Map<string, FontFace>();
  return {
    families: [...new Set(fonts.map((f) => f.family))],
    key: JSON.stringify(fonts.map((f, i) => [f.family, hashBytes(files[i]!.bytes)])),
    face(family, weight, size) {
      const wanted = Number.isFinite(weight) ? Math.round(weight) : 400;
      const off = (f: OpenedFont): number => Math.abs(within(f.weights, wanted) - wanted);
      const [first, ...others] = fonts.filter((f) => f.family === family);
      if (first === undefined) return null;
      const font = others.reduce((best, f) => (off(f) < off(best) ? f : best), first);
      const drawn = within(font.weights, wanted);
      // Whole sizes only: a text that is fitted to a width would otherwise have letters of its own.
      const optical = font.sizes && Math.round(within(font.sizes, Number.isFinite(size) ? size : 0));
      const key = `${fonts.indexOf(font)} ${drawn} ${optical ?? ""}`;
      let face = faces.get(key);
      if (face === undefined) {
        const settings = { ...(font.weights[0] < font.weights[1] ? { wght: drawn } : {}), ...(optical === null ? {} : { opsz: optical }) };
        faces.set(key, (face = new Face(family, drawn, Object.keys(settings).length > 0 ? font.font.getVariation(settings) : font.font)));
      }
      return face;
    },
  };
}
