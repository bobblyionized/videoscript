/**
 * What is written of a text: its words and how its letters are set, what is said
 * of its marked words and of each of its units, and the number that it counts.
 * All of that is read here, and what the fonts do not have is said.
 *
 * Built on entrances.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). The layers that come of it are for texts.ts.
 */
import { correction } from "../diagnostics.js";
import { plainNumber } from "../fmt.js";
import type { BlockStmt, ElementStmt, EmStmt, PropStmt, Stmt, UnitKind, UnitsStmt, Value } from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import type { Layer } from "../timeline/ir.js";
import type { OwnLine } from "./each.js";
import { Entrances, WAYS, type Ways } from "./entrances.js";
import { lineOf } from "./findings.js";
import { missingFrom, readsFromTheRight, type Emphasis, type Look, type Text } from "./glyphs.js";
import { fullId } from "./ids.js";
import { suggest } from "./names.js";
import { LETTER_LINE, type Painted } from "./paints.js";
import { isFontFile } from "./paths.js";
import { EM_PROPERTIES, FIGURES, type PropertySpec } from "./properties.js";
import { round, type Block } from "./times.js";
import { counted, counting, hasPlace, type Said } from "./typing.js";
import { tidy } from "./units.js";
import { describeValue } from "./values.js";

const DEFAULT_FONT = "Inter";
/** A text's default size, as a percent of the frame's height. */
const DEFAULT_TEXT_PERCENT = 8;
const DEFAULT_WEIGHT = 700;
/** The height of a line, in font sizes. */
const DEFAULT_LEADING = 1.2;
/** So many characters that a font does not have are named; how many more there are is only counted. */
const MOST_NAMED = 5;
const MINUS = "\u2212";
/** The most decimals of a number that was worked out: `(100 / 3)` is not meant with all it has. */
const WORKED_OUT = 2;

/** Whether a property is one that changes in a block: one statement on it that does makes every one of them a part of that. */
export const changesIn = (body: readonly Stmt[], name: string): boolean =>
  body.some((s) => s.kind === "prop" && s.name === name && (s.chain.steps.length > 0 || s.chain.at !== undefined));

/** What is said of some of the letters of a text, by the statement that says it, and the lines of it that are worked out for each of them. */
export interface Lines<S extends Stmt> {
  stmt: S;
  lines: OwnLine[];
}
export type Marks = Lines<EmStmt> & { em: Emphasis };

/** What a text is taken apart into, and the line that says so. */
export interface Apart {
  by: UnitKind;
  line: BlockStmt;
}

/** A number that a text counts: its words as they are written, and what it says from which frame on. */
export interface Counted {
  words: string;
  said: Said[];
}

export class Lettering extends Entrances {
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
  protected emphasis(stmt: ElementStmt, whole: Layer, block: Block): Marks | null {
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
  protected units(stmt: ElementStmt, block: Block): Lines<UnitsStmt> | null {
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
   * What a text is taken apart into; null when nothing in it has a turn of its own. A line that wants other units than one
   * before it is reported, and left out of `ways`.
   */
  protected takenApart(stmt: ElementStmt, units: UnitsStmt | null, ways: Ways): Apart | null {
    let found: Apart | null = null;
    for (const s of stmt.body) {
      let by: UnitKind | undefined;
      if (s === units) by = units.by;
      else if (s.kind === "move" && ways[s.way]?.stmt === s) by = s.by;
      else if ((s.kind === "type" || s.kind === "decode") && ways[s.kind]?.stmt === s) by = "letter";
      if (by === undefined) continue;
      found ??= { by, line: s };
      if (by === found.by) continue;
      this.findings.back(s.span, s.copy);
      const before = `this text is taken apart by ${found.by} on ${lineOf(found.line.span, s.span)}`;
      if (s.kind === "move") {
        this.report("E110", s.bySpan!, `${before}, and a text has units of one kind: write "by ${found.by}" here too`);
        ways[s.way] = undefined;
      } else {
        this.report("E110", s.span, `${before}, and "${s.kind === "units" ? `each ${by}` : s.kind}" goes by ${by}: a text has units of one kind`);
        if (s.kind === "type" || s.kind === "decode") ways[s.kind] = undefined;
      }
    }
    // It is letters that scatter when nothing else is said.
    const scatter = WAYS.map((way) => ways[way]).find((entry) => entry?.name === "scatter");
    return found ?? (scatter === undefined ? null : { by: "letter", line: scatter.stmt });
  }

  /**
   * Reads what a text counts, and null when it does not. The words of the text are the last ones from here on: by those it
   * is laid out.
   */
  protected counts(stmt: ElementStmt, text: Text, layer: Layer, block: Block, apart: Apart | null): Counted | null {
    const lines = stmt.body.filter((s): s is PropStmt => s.kind === "prop" && s.name === "count");
    const [first] = lines;
    const track = layer.tracks.count;
    if (first === undefined || track === undefined) return null;
    this.findings.back(first.span, first.copy);
    if (!hasPlace(text.words)) {
      this.report("E216", first.span, 'this text has no place for the number: write {} where it stands, as in "{}%", or {,} for one with commas between its thousands');
      return null;
    }
    if (apart?.by === "letter") {
      this.report("E212", first.span, `the letters of a number come and go while it counts, and this text is taken apart by letter on ${lineOf(apart.line.span, first.span)}: take it apart by word`);
      return null;
    }
    // Figures that all have one width: a number that changes then moves nothing beside it.
    text.look.tabular = true;
    if (text.em?.look.tabular !== undefined) text.em.look.tabular = true;
    const { family, weight, size } = text.look;
    const minus = this.input.fonts.face(family, weight, size)?.has(MINUS) === true ? MINUS : "-";
    const decimals = lines.reduce((most, s) => Math.max(most, this.decimalsOf(s)), 0);
    const { words } = text;
    const said = counting(words, track, { from: block.start, to: block.end }, decimals, minus);
    if (!this.room(first.span, said.length, 1)) return null;
    text.words = counted(words, track.keys.at(-1)?.v ?? 0, decimals, minus);
    return { words, said };
  }

  /** How many decimals the last value of a line has, as it is written. */
  private decimalsOf({ chain, worked }: PropStmt): number {
    const [value] = chain.steps.reduce((last, step) => ("values" in step ? step.values : last), chain.start);
    const v = value && this.deref(value);
    if (v?.kind !== "num") return 0;
    if (v.digits !== undefined) return v.digits;
    const decimals = plainNumber(v.value).split(".")[1]?.length ?? 0;
    return worked === true ? Math.min(WORKED_OUT, decimals) : decimals;
  }

  /** Says that a text is trimmed which has no outline to trim: nothing would ever be seen of it. */
  protected trimmed(stmt: ElementStmt, { stroke }: Layer, marks: Marks | null, units: Lines<UnitsStmt> | null): void {
    if (stroke !== null || (marks !== null && marks.em.stroke?.stroke)) return;
    const line = [stmt.body, units?.stmt.body ?? [], marks?.stmt.body ?? []].flat().find((s): s is PropStmt => s.kind === "prop" && s.name === "trim");
    if (line === undefined) return;
    this.findings.back(line.span, line.copy);
    this.report("E212", line.span, '"trim" is about the outline of the letters, and these have none, so nothing would be seen of them: add one, as in "stroke red 2px", or write "in draw 12f" instead, which draws an outline and then fills it');
  }

  /** Says which characters of a text its font does not have, and that a script that is read from the right is not. */
  protected undrawn(stmt: ElementStmt, text: Text): void {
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
