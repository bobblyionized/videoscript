/**
 * The texts: from what is written under a text, and under its `em`, to the
 * layers that its letters are drawn in, and what is said of those that no font
 * has.
 *
 * Built on each.ts, as one of the classes that make up the compiler (compile.ts
 * lists them). How the letters are cut into layers is worked out in glyphs.ts,
 * which of them move together in pieces.ts, and where they stand in text.ts. It
 * owns the table of outlines.
 */
import { correction } from "../diagnostics.js";
import { MAX_LAYERS } from "../expand/expand.js";
import type { ElementStmt, EmStmt, PropStmt, Stmt, UnitsStmt, Value } from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import type { Layer } from "../timeline/ir.js";
import { Each, insteadOf, type OwnLine, type Turn } from "./each.js";
import { lineOf } from "./findings.js";
import { cutText, missingFrom, readsFromTheRight, runsIn, setText, unitGroup, wholeShape, type Corner, type Emphasis, type LetterRun, type Look, type SetText, type Text } from "./glyphs.js";
import { fullId } from "./ids.js";
import { LayerTree } from "./measure.js";
import { suggest } from "./names.js";
import { LETTER_LINE, isPaintTrack, type Painted, type Painting } from "./paints.js";
import { isFontFile } from "./paths.js";
import { unitsOf } from "./pieces.js";
import { EM_PROPERTIES, FIGURES, type PropertySpec } from "./properties.js";
import { put } from "./scope.js";
import type { TextLayout } from "./text.js";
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

/** What is said of some of the letters of a text, by the statement that says it, and the lines of it that are worked out for each of them. */
interface Said<S extends Stmt> {
  stmt: S;
  lines: OwnLine[];
}
type Marks = Said<EmStmt> & { em: Emphasis };

/** What the layer of a text is placed by, in its layout. */
const middleOf = ({ anchorX, anchorY }: Layer, { width, height }: TextLayout): Corner => ({ x: anchorX * width, y: anchorY * height });


export class Texts extends Each {
  /** The outlines of the letters of all layers, by their keys. */
  protected readonly glyphs: Record<string, string> = {};
  /** The layers so far, each by its ID and with what is in it, and how large they are. */
  protected readonly tree = new LayerTree(this.sources);
  /** How many letters the texts have. */
  private amount = 0;
  /** Whether that is too much: it is said once, and no text is laid out any more. */
  private full = false;

  /** A text as it is before anything is said of it. */
  protected textOf(stmt: ElementStmt): Text {
    const [words] = stmt.args;
    return {
      words: (words === undefined ? undefined : this.string(words, "a text")) ?? "",
      look: { family: DEFAULT_FONT, weight: DEFAULT_WEIGHT, size: tidy((DEFAULT_TEXT_PERCENT * this.height) / 100), tracking: 0, tabular: false },
      align: "center", leading: DEFAULT_LEADING, wrap: null, fit: null, em: null,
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
  private emphasis(stmt: ElementStmt, whole: Layer, block: Block): Marks | null {
    const [first, ...others] = stmt.body.filter((s): s is EmStmt => s.kind === "em");
    if (first === undefined) return null;
    for (const s of others) {
      this.findings.at(s.span, s.copy);
      this.report("E305", s.span, `the marked words already have their "em" on ${lineOf(first.span, s.span)}: a text has one`);
    }
    if (first.id !== undefined) this.statement(fullId(first.copy, first.id), first, block.start, block.end);
    const em: Emphasis = { look: {}, stroke: null };
    const lines = this.ownLines(first.body, "em", EM_PROPERTIES);
    const fixed = new Map<string, PropStmt>();
    const painted: Painted[] = [];
    for (const p of first.body) {
      if (p.kind !== "prop" || p.name === "color" || !EM_PROPERTIES.includes(p.name)) continue;
      this.findings.back(p.span, p.copy);
      const spec = this.property(p, "text")!;
      const changes = spec.painted === true && changesIn(first.body, p.name);
      const one = changes ? this.painted(p, spec, block) : undefined;
      if (p.id !== undefined) this.statement(fullId(p.copy, p.id), p, one === undefined ? block.start : round(one.motion.t0), block.end, "text");
      if (spec.painted) em.stroke ??= { fill: null, stroke: null, tracks: {}, colors: {} };
      if (one !== undefined) painted.push(one);
      if (changes || !this.isFixed(p, fixed)) continue;
      const paint = spec.painted ? this.look(spec, p.chain.start) : undefined;
      if (paint !== undefined) this.lay(em.stroke!, paint);
      else if (!spec.painted) this.lettered(spec, p.chain.start, em.look);
    }
    if (em.stroke !== null) this.paintLayer(em.stroke, painted, block, whole);
    if (em.stroke?.stroke) Object.assign(em.stroke.stroke, LETTER_LINE);
    return { em, stmt: first, lines };
  }

  /** What is said of each letter, word or line of a text; null when there is nothing. */
  private units(stmt: ElementStmt, block: Block): Said<UnitsStmt> | null {
    const [first, ...others] = stmt.body.filter((s): s is UnitsStmt => s.kind === "units");
    for (const s of others) {
      this.findings.at(s.span, s.copy);
      this.report("E110", s.span, `this text is already taken apart on ${lineOf(first!.span, s.span)}: a text has units of one kind, so write what they do under that line`);
    }
    if (first === undefined) return null;
    if (first.id !== undefined) this.statement(fullId(first.copy, first.id), first, block.start, block.end, "text");
    return { stmt: first, lines: this.ownLines(first.body, `each ${first.by}`) };
  }

  /**
   * Lays a text out and gives its layer the letters; or makes the layer a group,
   * and gives back a layer to put in it for each piece of the text.
   */
  protected letters(stmt: ElementStmt, text: Text, layer: Layer, block: Block): Layer[] {
    const marks = this.emphasis(stmt, layer, block);
    const units = this.units(stmt, block);
    this.findings.back(stmt.span, stmt.copy);
    text.em = marks?.em ?? null;
    layer.words = text.words;
    const fonts = this.input.fonts;
    if (fonts.families.length === 0) {
      this.report("E208", stmt.span, "there is no font to draw this text with: none was found");
      return [];
    }
    this.amount += text.words.length;
    if (this.full || this.amount > MAX_LETTERS) return this.tooMuch(stmt, "the texts of the piece have more than 200,000 letters: a loop writes its texts once for every copy");
    const set = setText(text, fonts);
    const { layout, words, marked } = set;
    this.tree.texts.set(layer.id, layout);
    this.undrawn(stmt, text);
    layer.words = words;
    if (marks !== null && !marked.includes(true)) this.report("W401", marks.stmt.span, 'no word of this text is marked, so "em" changes nothing: put stars around one, as in "one *word*"');
    for (const letter of layout.letters) for (const { key, d } of letter.glyphs) if (d !== "" && !Object.hasOwn(this.glyphs, key)) put(this.glyphs, key, d);
    const pieces = units === null ? this.cut(stmt, set, layer, block, marks) : this.apart(stmt, set, layer, block, units, marks);
    for (const said of [units, marks]) if (said !== null) this.recordOwn(said.lines, block);
    if (pieces === null) return [];
    if (pieces.length === 0) {
      layer.shape = wholeShape(layout);
      return [];
    }
    // What it is painted with is on the pieces now, and what is done to the picture of the whole on the group.
    Object.assign(layer, { kind: "group", fill: null, stroke: null, colors: {}, wobble: null });
    layer.tracks = Object.fromEntries(Object.entries(layer.tracks).filter(([name]) => !isPaintTrack(name)));
    return pieces;
  }

  /** The layers of a text that nothing is said of letter by letter: none when it is one layer, and null when there are too many. */
  private cut(stmt: ElementStmt, { layout, marked, cuts }: SetText, whole: Layer, block: Block, marks: Marks | null): Layer[] | null {
    if (marks !== null && !marked.includes(true)) this.anyway(marks.lines, null, block, whole);
    if (this.tooMany(stmt, cuts?.length ?? 0)) return null;
    const at = middleOf(whole, layout);
    let i = 0;
    return (cuts ?? []).map((cut, k) => {
      const said = cut.marked ? marks : null;
      const turn: Turn = { i: said === null ? 0 : i++, n: null, delay: 0 };
      // What `>` is in the first of them it is in all.
      const own = { ...block, last: { ...block.last } };
      const id = `${whole.id}:${k + 1}`;
      this.statement(id, said?.stmt ?? stmt, block.start, block.end);
      return this.drawn(whole, layout, cut, { id, parent: whole.id, at, said, colour: null, turn, block: own, moves: said?.lines ?? [] });
    });
  }

  /** The layers of a text whose letters, words or lines do something by themselves, and null when there are too many. */
  private apart(stmt: ElementStmt, { layout, marked }: SetText, whole: Layer, block: Block, units: Said<UnitsStmt>, marks: Marks | null): Layer[] | null {
    const all = unitsOf(layout, units.stmt.by, marked);
    if (this.tooMany(stmt, all.length)) return null;
    this.findings.back(units.stmt.span, units.stmt.copy);
    const starts = this.starts(units.stmt, Math.max(1, all.length), block, whole.id);
    if (all.length === 0 || starts === undefined) this.anyway(units.lines, 1, block, whole);
    if (marks !== null && (starts === undefined || !marked.includes(true))) this.anyway(marks.lines, 1, block, whole);
    if (starts === undefined) return [];
    const ofMarked = marks === null ? units.lines : insteadOf(units.lines, marks.lines);
    const at = middleOf(whole, layout);
    const out: Layer[] = [];
    for (const unit of all) {
      const { t0, delay } = starts[unit.index]!;
      const own: Block = { ...block, t0, start: round(t0), last: {} };
      const turn: Turn = { i: unit.index, n: all.length, delay };
      const id = `${whole.id}.${unit.index + 1}`;
      this.statement(id, unit.marked ? marks!.stmt : units.stmt, own.start, own.end);
      const moves = unit.marked ? ofMarked : units.lines;
      // For one of them it is told what the lines came to: the others differ from it, and there may be hundreds.
      if (unit.index === 0) this.statements[id]!.became = this.cameTo(moves, turn);
      const cuts = runsIn(layout, marked, unit.from, unit.to);
      const colour = this.colourOf(units.lines, turn, own, whole);
      const drawn = (cut: LetterRun, as: { id: string; parent: string; at: Corner; moves: readonly OwnLine[] }): Layer =>
        this.drawn(whole, layout, cut, { ...as, said: cut.marked ? marks : null, colour, turn, block: own });
      if (cuts.length === 1) {
        out.push(drawn(cuts[0]!, { id, parent: whole.id, at, moves }));
        continue;
      }
      const group = unitGroup(whole, unit, id, at);
      Object.assign(group, { start: own.start, tracks: this.movesOf(moves, turn, own, id) });
      const middle: Corner = { x: unit.box.x + unit.box.w / 2, y: unit.box.y + unit.box.h / 2 };
      out.push(group, ...cuts.map((cut, k) => {
        const inner = `${id}:${k + 1}`;
        this.statement(inner, cut.marked ? marks!.stmt : units.stmt, own.start, own.end);
        // Of a unit that is marked all moves together, also the comma behind it.
        return drawn(cut, { id: inner, parent: id, at: middle, moves: cut.marked && !unit.marked ? marks!.lines : [] });
      }));
    }
    return this.tooMany(stmt, out.length) ? null : out;
  }

  /** Some letters as a layer. What they do is in `moves`, and `said` is what `em` says of them when they are marked. */
  private drawn(
    whole: Layer, layout: TextLayout, cut: LetterRun,
    { id, parent, at, said, colour, turn, block, moves }: { id: string; parent: string; at: Corner; said: Marks | null; colour: Painting | null; turn: Turn; block: Block; moves: readonly OwnLine[] },
  ): Layer {
    const around = colour ?? whole;
    const fill = (said && this.colourOf(said.lines, turn, block, around)) ?? around;
    const layer = cutText(whole, layout, cut, { id, parent, at, fill, stroke: said?.em.stroke ?? whole });
    layer.start = block.start;
    layer.tracks = { ...this.movesOf(moves, turn, block, id), ...layer.tracks };
    return layer;
  }

  /** Works lines out that nothing in this text is there for, so that what is wrong with them is still said. */
  private anyway(lines: readonly OwnLine[], n: Turn["n"], block: Block, whole: Layer): void {
    const own = { ...block, last: { ...block.last } };
    this.movesOf(lines, { i: 0, n, delay: 0 }, own, whole.id);
    this.colourOf(lines, { i: 0, n, delay: 0 }, own, whole);
  }

  /** Whether `count` layers more are too many for the piece, which is reported. */
  private tooMany(stmt: ElementStmt, count: number): boolean {
    if (this.tree.byId.size + count <= MAX_LAYERS) return false;
    this.tooMuch(stmt, "the piece has more than 20,000 layers: a text is drawn in several when it has marked words, is very long, or has letters, words or lines that move by themselves");
    return true;
  }

  private tooMuch(stmt: ElementStmt, message: string): [] {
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
