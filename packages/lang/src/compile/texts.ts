/**
 * The texts: from what is written under a text, and under its `em`, to the
 * layers that its letters are drawn in, and what is said of those that no font
 * has.
 *
 * Built on effect-lines.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). How the letters are cut into layers is worked out in
 * glyphs.ts, and where they stand in text.ts. It owns the table of outlines.
 */
import { correction } from "../diagnostics.js";
import { MAX_LAYERS } from "../expand/expand.js";
import type { ElementStmt, EmStmt, PropStmt, Stmt, Value } from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import type { Layer } from "../timeline/ir.js";
import { Effects } from "./effect-lines.js";
import { lineOf } from "./findings.js";
import { cutText, missingFrom, readsFromTheRight, setText, wholeShape, type Emphasis, type Look, type Text } from "./glyphs.js";
import { fullId } from "./ids.js";
import { LayerTree } from "./measure.js";
import { suggest } from "./names.js";
import { LETTER_LINE, PAINTED, isPaintTrack, type Painted } from "./paints.js";
import { isFontFile } from "./paths.js";
import { EM_PROPERTIES, FIGURES, type PropertySpec } from "./properties.js";
import { put } from "./scope.js";
import { round, type Block } from "./times.js";
import { tidy } from "./units.js";
import { describeValue } from "./values.js";

const DEFAULT_FONT = "Inter";
/** A text's default size, as a percent of the frame's height. */
const DEFAULT_TEXT_PERCENT = 8;
const DEFAULT_WEIGHT = 700;
/** The height of a line, in font sizes. */
const DEFAULT_LEADING = 1.2;
/** So many letters can a piece have. A script of an hour's talk has a quarter of them; a loop round a long text has them soon, and each has to be placed. */
const MAX_LETTERS = 200_000;
/** So many characters that a font does not have are named; how many more there are is only counted. */
const MOST_NAMED = 5;

/** Whether a property is one that changes in a block: one statement on it that does makes every one of them a part of that. */
export const changesIn = (body: readonly Stmt[], name: string): boolean =>
  body.some((s) => s.kind === "prop" && s.name === name && (s.chain.steps.length > 0 || s.chain.at !== undefined));

export class Texts extends Effects {
  /** The outlines of the letters of all layers, by their keys. */
  protected readonly glyphs: Record<string, string> = {};
  /** The layers so far, each by its ID and with what is in it, and how large they are. */
  protected readonly tree = new LayerTree(this.sources);
  /** How many letters the texts have, and how many layers they have been cut into. */
  private amount = { letters: 0, pieces: 0 };
  /** Whether that is too much: it is said once, and no text is laid out any more. */
  private full = false;

  /** A text as it is before anything is said of it. */
  protected textOf(stmt: ElementStmt): Text {
    const [words] = stmt.args;
    return {
      words: (words === undefined ? undefined : this.string(words, "a text")) ?? "",
      look: { family: DEFAULT_FONT, weight: DEFAULT_WEIGHT, size: tidy((DEFAULT_TEXT_PERCENT * this.height) / 100), tracking: 0, tabular: false },
      align: "center", leading: DEFAULT_LEADING, wrap: null, fit: null, line: { ...LETTER_LINE }, em: null,
    };
  }

  /** Reads one of the properties that say how letters are set, of a text or of its marked words, into `look`. */
  protected lettered(spec: PropertySpec, values: readonly Value[], look: Partial<Look>): void {
    switch (spec.name) {
      case "font": {
        const family = this.count(spec, values) ? this.font(values[0]!) : undefined;
        if (family !== undefined) look.family = family;
        break;
      }
      case "size":
      case "tracking": {
        const v = this.numbers(spec, values);
        if (v !== undefined) look[spec.name] = v[0]!;
        break;
      }
      case "weight": {
        const v = this.numbers(spec, values);
        if (v === undefined) break;
        if (Number.isInteger(v[0])) look.weight = v[0]!;
        else this.report("E209", values[0]!.span, `"weight" is ${spec.rangeText}`);
        break;
      }
      case "figures": {
        const figures = this.count(spec, values) ? this.word(values[0]!, FIGURES, "figures") : undefined;
        if (figures !== undefined) look.tabular = figures === "tabular";
        break;
      }
    }
  }

  /**
   * What the `em` blocks under a text say of its marked words. `whole` is the
   * text's own layer, with its paints on it: a marked word looks like the others
   * until something else is said of it, also when that is only later.
   */
  private emphasis(stmt: ElementStmt, whole: Layer, block: Block): { em: Emphasis; stmt: EmStmt } | null {
    const [first, ...others] = stmt.body.filter((s): s is EmStmt => s.kind === "em");
    if (first === undefined) return null;
    for (const s of others) {
      this.findings.at(s.span, s.copy);
      this.report("E305", s.span, `the marked words already have their "em" on ${lineOf(first.span, s.span)}: a text has one`);
    }
    if (first.id !== undefined) this.statement(fullId(first.copy, first.id), first, block.start, block.end);
    const em: Emphasis = { look: {}, paint: { fill: null, stroke: null, tracks: {}, colors: {} }, says: new Set() };
    const fixed = new Map<string, PropStmt>();
    const painted = new Map<string, Painted[]>();
    for (const p of first.body) {
      if (p.kind !== "prop" && p.kind !== "moveProp") continue;
      this.findings.at(p.span, p.copy);
      const about = `"${p.kind === "prop" ? p.name : p.move}" is about the whole text: write it under the text, not under "em", which takes ${EM_PROPERTIES.join(", ")}`;
      if (p.kind === "moveProp") {
        this.report("E212", p.span, about);
        continue;
      }
      const spec = this.property(p, "text");
      const changes = spec?.painted === true && EM_PROPERTIES.includes(spec.name) && changesIn(first.body, p.name);
      const one = changes ? this.painted(p, spec, block) : undefined;
      if (p.id !== undefined) this.statement(fullId(p.copy, p.id), p, one === undefined ? block.start : round(one.motion.t0), block.end, "text");
      if (spec === undefined) continue;
      if (!EM_PROPERTIES.includes(spec.name)) this.report("E212", p.nameSpan, about);
      else {
        if (spec.painted) em.says.add(spec.name === "color" ? "fill" : "stroke");
        if (changes) {
          if (one !== undefined) painted.set(p.name, [...(painted.get(p.name) ?? []), one]);
        } else if (this.isFixed(p, fixed)) {
          const paint = spec.painted ? this.look(spec, p.chain.start) : undefined;
          if (paint !== undefined) this.lay(em.paint, paint);
          else if (!spec.painted) this.lettered(spec, p.chain.start, em.look);
        }
      }
    }
    for (const name of painted.size === 0 ? [] : PAINTED) this.paintLayer(em.paint, painted.get(name) ?? [], block, whole);
    if (em.paint.stroke !== null) Object.assign(em.paint.stroke, LETTER_LINE);
    return { em, stmt: first };
  }

  /**
   * Lays a text out and gives its layer the letters; or makes the layer a group,
   * and gives back a layer to put in it for each piece of the text.
   */
  protected letters(stmt: ElementStmt, text: Text, layer: Layer, block: Block): Layer[] {
    const marks = this.emphasis(stmt, layer, block);
    this.findings.back(stmt.span, stmt.copy);
    text.em = marks?.em ?? null;
    if (marks !== null && marks.em.paint.stroke !== null) Object.assign(marks.em.paint.stroke, text.line);
    layer.words = text.words;
    const fonts = this.input.fonts;
    if (fonts.families.length === 0) {
      this.report("E208", stmt.span, "there is no font to draw this text with: none was found");
      return [];
    }
    this.amount.letters += text.words.length;
    if (this.full || this.amount.letters > MAX_LETTERS) return this.tooMuch(stmt, "the texts of the piece have more than 200,000 letters: a loop writes its texts once for every copy");
    const { layout, words, marked, cuts } = setText(text, fonts);
    this.tree.texts.set(layer.id, layout);
    this.undrawn(stmt, text);
    layer.words = words;
    if (marks !== null && !marked.includes(true)) this.report("W401", marks.stmt.span, 'no word of this text is marked, so "em" changes nothing: put stars around one, as in "one *word*"');
    for (const letter of layout.letters) for (const { key, d } of letter.glyphs) if (d !== "" && !Object.hasOwn(this.glyphs, key)) put(this.glyphs, key, d);
    if (cuts === null) {
      layer.shape = wholeShape(layout);
      return [];
    }
    if (this.tooMany(cuts.length)) return this.tooMuch(stmt, "the piece has more than 20,000 layers: a text with marked words, or a very long one, is drawn in several");
    const pieces = cutText(layer, layout, cuts, text.em);
    pieces.forEach((piece, i) => this.statement(piece.id, marks !== null && cuts[i]!.marked ? marks.stmt : stmt, block.start, block.end));
    // What it is painted with is on the pieces now, and what is done to the picture of the whole on the group.
    Object.assign(layer, { kind: "group", fill: null, stroke: null, colors: {}, wobble: null });
    layer.tracks = Object.fromEntries(Object.entries(layer.tracks).filter(([name]) => !isPaintTrack(name)));
    return pieces;
  }

  /** Counts the layers that one more element is drawn in, and says whether there is no room for them. */
  protected tooMany(pieces: number): boolean {
    this.amount.pieces += pieces;
    return this.full || this.amount.pieces > MAX_LAYERS;
  }

  protected tooMuch(stmt: ElementStmt, message: string): [] {
    if (!this.full) this.report("E209", stmt.span, message);
    this.full = true;
    return [];
  }

  /** Says which characters of a text its font does not have, and that a script that is read from the right is not. */
  private undrawn(stmt: ElementStmt, text: Text): void {
    const at = stmt.args[0]?.span ?? stmt.span;
    const said = [...missingFrom(text, this.input.fonts)].map(([family, names]) => {
      const more = names.length - MOST_NAMED;
      const list = more > 0 ? `${names.slice(0, MOST_NAMED).join(", ")} and ${more} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!;
      return `${list} ${names.length > 1 ? "are" : "is"} not in the font ${family}`;
    });
    if (said.length > 0) this.report("W406", at, `left out of this text: ${said.join("; ")}. Use a font that has what is missing; one of your own is written as its file, font "assets/NAME.ttf"`);
    if (readsFromTheRight(text.words)) this.report("W407", at, "this text has letters that are read from right to left, and it is drawn from left to right");
  }

  /** A font family, which has to be one the caller offers. */
  private font(value: Value): string | undefined {
    const v = this.deref(value);
    if (v === undefined) return undefined;
    if (v.kind !== "str") {
      if (v.kind === "ident") this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("str"));
      else this.report("E204", value.span, `"font" is the name of a font in quotes, not ${describeValue(v)}`);
      return undefined;
    }
    if (this.elsewhere(v.value, v.span)) return undefined;
    const { families } = this.input.fonts;
    if (families.includes(v.value)) return v.value;
    if (isFontFile(v.value)) {
      const found = this.lookUp(v.value);
      this.report("E208", v.span, found !== null && "problem" in found
        ? `the font file ${quoteString(v.value)} cannot be used: ${found.problem}`
        : `the font file ${quoteString(v.value)} was not found: its path is written from the folder of the script`);
      return undefined;
    }
    // The files that a script names are in the book too, and are nothing to choose from.
    const names = families.filter((name) => !isFontFile(name));
    const found = suggest(v.value, names);
    // The fix replaces the string where it is written, which is the let when the font came through one.
    this.report("E208", v.span, `unknown font ${quoteString(v.value)}: the fonts are ${names.join(", ")}, or the path of a file, as "assets/NAME.ttf"`, correction(v.span, found, found && quoteString(found.suggestion)));
    return undefined;
  }
}
