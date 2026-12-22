/**
 * The statements: which one a line is, whether it may stand where it does, and
 * the reading of all but those in elements.ts, parts.ts, layouts.ts and moves.ts.
 *
 * Built on moves.ts, as one of the classes that make up the parser
 * (parser.ts lists them). The way in is `statement`, which reads one line.
 */
import { suggest } from "../../compile/names.js";
import { correction } from "../../diagnostics.js";
import {
  EXPECTATIONS, isLayout, type BgStmt, type CellsStmt, type Expectation, type ExpectStmt, type ImageDeclStmt, type KeyStmt, type SvgDeclStmt, type LensStmt, type LetStmt, type MarkStmt, type MusicStmt, type NoteStmt,
  type PaletteEntry, type PaletteLineStmt, type PaletteStmt, type PalettesStmt, type ProjectStmt, type SceneStmt, type SeedStmt, type Stmt, type TempoStmt,
} from "../ast.js";
import type { IdentToken, Token } from "../lexer.js";
import { describe, isPunct, isWord } from "./cursor.js";
import { ELEMENTS, PROPERTIES } from "./elements.js";
import { Moves } from "./moves.js";

/** Every word that can start a line at the top level or open a block, in the order suggestions are tried. How something comes and goes is said on lines that do neither. */
const KEYWORDS: readonly string[] = [
  "project", "palette", "tempo", "music", "image", "let", "mark", "lens", "bg", "scene", "note", "flash", "em", "seed", "expect", "use", "repeat", "each", "def", "include", "wiggle", "sway", "key",
  ...[...ELEMENTS.keys()].filter((k) => k !== "image"),
  ...PROPERTIES,
];

/** For each expectation with a bound, which way round it is, what the bound is, and one to begin with. */
const BOUNDS: Readonly<Record<Exclude<Expectation, "text">, { op: "<=" | ">="; what: string; say: string }>> = {
  palette: { op: "<=", what: "how many colours there may be", say: "5" },
  fonts: { op: "<=", what: "how many fonts there may be", say: "2" },
  contrast: { op: ">=", what: "how much a text has to stand out, from 1 to 21", say: "4.5" },
  margin: { op: ">=", what: "how far a text has to stay from the edge, as a share of the frame's shorter side", say: "4%" },
  still: { op: "<=", what: "for how long nothing may move", say: "1s" },
};

/** The words with which a row of palettes says how it goes. Such a line ends with a colon; a colour may have one of these names. */
const OF_A_ROW: ReadonlySet<string> = new Set(["ease", "over", "every", "times", "at"]);
/** What says when a palette comes, and how. */
const WHEN_AND_HOW: ReadonlySet<string> = new Set([...OF_A_ROW, "loop"]);

/**
 * Where a line sits; `def` is a group that may turn out to be a style, `svg` is what is said of a drawing, `units` is what each letter of a text or each part of a drawing does, `palettes` is a row of them, and `pixels` a picture in rows. `lost` is a block whose header could not be trusted: anything is accepted
 * there, so one mistake is not reported again on every line under it.
 */
export type Context = "top" | "scene" | "group" | "def" | "text" | "svg" | "units" | "leaf" | "use" | "palettes" | "pixels" | "lost";

export class Statements extends Moves {
  protected statement(context: Context): Stmt {
    const t = this.tok;
    if (t.kind === "blank") {
      this.pos += 2; // the blank and its newline
      return { kind: "blank", span: t.span };
    }
    if (t.kind === "comment") {
      this.pos += 2;
      return { kind: "comment", text: t.comment, span: t.span };
    }
    if (t.kind !== "ident") return this.fail(t.span, `unexpected ${describe(t)}: a statement starts with a word`);
    if (context === "palettes") return this.paletteLine(t);

    const lost = context === "lost";
    const atTop = context === "top" || lost;
    const inSceneOrTop = context === "scene" || atTop;
    switch (t.name) {
      case "project": this.only(t, atTop, "at the top level"); return this.project(t);
      case "palette": this.only(t, inSceneOrTop, "at the top level or directly inside a scene"); return this.palette(t, context === "top");
      case "tempo": this.only(t, atTop, "at the top level"); return this.tempo(t);
      case "music": this.only(t, atTop, "at the top level"); return this.music(t);
      case "let": this.only(t, atTop, "at the top level"); return this.letDecl(t);
      case "mark": this.only(t, atTop, "at the top level"); return this.mark(t);
      case "lens": this.only(t, atTop, "at the top level"); return this.lens(t);
      case "seed": this.only(t, atTop, "at the top level"); return this.seed(t);
      case "scene": this.only(t, atTop, "at the top level: a scene cannot be inside a block"); return this.scene(t);
      case "def": this.only(t, atTop, "at the top level: a part is defined there, and used anywhere"); return this.def(t);
      case "include": this.only(t, atTop, "at the top level"); return this.include(t);
      case "use": return this.use(t);
      case "wiggle":
      case "sway": return this.moveProp(t, t.name);
      case "in":
      case "out":
        this.only(t, context !== "top" && context !== "scene", `under what comes or goes, as in: rect 40 20: and, under it, ${t.name} rise 10f`);
        return this.move(t, t.name);
      case "type":
      case "decode":
        this.only(t, context !== "top" && context !== "scene" && context !== "units", "directly under a text");
        return t.name === "type" ? this.type(t) : this.decode(t);
      case "repeat": this.holdsElements(t, context); return this.repeat(t);
      case "each":
        if (this.takesApart(context === "text" || context === "svg")) {
          if (context === "units") this.fail(t.span, "a text has units of one kind, and this line is already for one of them: write only one of the two");
          if (context !== "text" && context !== "svg" && context !== "def" && !lost) this.fail(t.span, 'without a list, "each" is only allowed directly under a text, and says what each letter, word or line of it does, or under an svg, where it is "each path"; a loop goes on with "in", as in: each word in "one", "two":');
          return this.units(t, context === "text" || context === "svg" ? context : null);
        }
        this.holdsElements(t, context);
        return this.each(t);
      case "note": this.only(t, context === "scene" || lost, "directly inside a scene"); return this.note(t);
      case "bg": this.only(t, inSceneOrTop, "at the top level or directly inside a scene"); return this.bg(t);
      case "flash": this.only(t, inSceneOrTop, "at the top level or directly inside a scene"); return this.flash(t);
      case "row":
        if (context !== "pixels" && this.peek(1).kind !== "str") break;
        if (context !== "pixels" && !lost) this.fail(t.span, 'a row in quotes is a line of a picture in rows: it goes under a "pixels", as in "pixels 10px:"');
        return this.cells(t);
      case "key":
        if (context !== "pixels" && !lost) this.fail(t.span, '"key" says what the letters in the rows of a "pixels" stand for, and goes under one', "E212");
        return this.key(t);
      case "transition": return this.fail(t.span, "a transition stands in the header of the scene that it leads to, as in: scene a for 2s transition fade 4f");
      case "expect": this.only(t, inSceneOrTop, "at the top level, for the piece, or directly inside a scene, for that scene"); return this.expect(t);
      case "em": this.only(t, context === "text" || context === "def" || lost, "directly under a text"); return this.em(t);
      case "image":
        // `image NAME = "PATH"` declares a file; `image NAME` draws one.
        if (isPunct(this.peek(2), "=")) {
          if (!atTop) this.fail(t.span, "an image is declared at the top level, not inside a block");
          return this.imageDecl(t);
        }
        break;
      case "svg":
        if (isPunct(this.peek(2), "=")) {
          if (!atTop) this.fail(t.span, "a drawing is declared at the top level, not inside a block");
          return this.svgDecl(t);
        }
        break;
    }
    const element = ELEMENTS.get(t.name);
    if (element !== undefined) {
      this.holdsElements(t, context);
      return isLayout(element.kind) ? this.layout(t, element.kind) : this.element(t, element.kind, element.args);
    }
    // A property never ends with a colon, so an unknown word on a line that opens a block is a mistyped statement.
    if (!PROPERTIES.has(t.name) && (context === "top" || this.opensBlock())) {
      return this.fail(t.span, `unknown statement "${t.name}"`, "E111", correction(t.span, suggest(t.name, KEYWORDS)));
    }
    return this.prop(t);
  }

  /** Reports something that is drawn, or draws, in a block that cannot have it. */
  private holdsElements(t: Token, context: Context): void {
    if (context === "leaf" || context === "text" || context === "units" || context === "pixels" || context === "svg") this.fail(t.span, "only a group, a panel or a layout (row, stack, grid, ring) can contain other elements");
    if (context === "use") this.fail(t.span, 'under a "use" stand properties of the part as a whole: what it draws is written in its "def"');
  }

  /** True when the rest of the line ends with a colon, before any ID and comment. */
  private opensBlock(): boolean {
    let last: Token | undefined;
    for (let i = this.pos; i < this.tokens.length; i++) {
      const t = this.tokens[i]!;
      if (t.kind === "comment" || t.kind === "newline" || t.kind === "eof") break;
      if (t.kind === "hash" && this.endsLine(i + 1 - this.pos)) break;
      last = t;
    }
    return last !== undefined && isPunct(last, ":");
  }

  private project(first: Token): ProjectStmt {
    this.pos++;
    const stmt: ProjectStmt = { kind: "project", name: this.string("the project name in quotes"), span: first.span };
    for (;;) {
      const t = this.tok;
      if (t.kind === "size") {
        if (stmt.size !== undefined) this.fail(t.span, "the size is given twice");
        stmt.size = { kind: "size", w: t.w, h: t.h, span: t.span };
      } else if (t.kind === "fps") {
        if (stmt.fps !== undefined) this.fail(t.span, "the frame rate is given twice");
        stmt.fps = { kind: "fps", value: t.value, span: t.span };
      } else break;
      this.pos++;
    }
    return this.finish(stmt, first);
  }

  private palette(first: Token, atTop: boolean): PaletteStmt | PalettesStmt {
    this.pos++;
    // No colour begins with a number. One that does is the time of a row, whose colon may be missing.
    if (this.tok.kind === "ident" && OF_A_ROW.has(this.tok.name) && (this.opensBlock() || this.peek(1).kind === "num")) {
      if (atTop) this.fail(first.span, "a palette that changes is written directly inside the scene it is for");
      return this.palettes(first);
    }
    const stmt: PaletteStmt = { kind: "palette", entries: this.colours(), span: first.span };
    const t = this.tok;
    if (atTop && t.kind === "ident" && WHEN_AND_HOW.has(t.name)) this.fail(t.span, "a palette at the top is the same for the whole piece: one that changes is written in a scene");
    this.arrival(stmt, () => false);
    const late = this.tok;
    if (late.kind === "ident" && WHEN_AND_HOW.has(late.name) && late.name !== "at") this.fail(late.span, `"${late.name}" goes with several palettes, one to a line: palette every 0.5b:`);
    this.startsAt(stmt);
    return this.finish(stmt, first);
  }

  /** `NAME COLOR, NAME COLOR, …`. */
  private colours(): PaletteEntry[] {
    const entries: PaletteEntry[] = [];
    for (;;) {
      const name = this.name("a colour name");
      entries.push({ name: name.name, nameSpan: name.span, color: this.color(`a colour for "${name.name}"`) });
      if (!isPunct(this.tok, ",")) return entries;
      this.pos++;
    }
  }

  private cells(first: Token): CellsStmt {
    this.pos++;
    return this.finish({ kind: "cells", text: this.words('the cells of the row in quotes, as in row "..##.."'), span: first.span }, first);
  }

  /** `key LETTER COLOR, …`. */
  private key(first: Token): KeyStmt {
    this.pos++;
    const entries: PaletteEntry[] = [];
    for (;;) {
      const t = this.tok;
      if (t.kind !== "ident" && t.kind !== "num") return this.expected("the letter that has a colour, as in: key a red, b white");
      if ([...t.text].length !== 1) this.fail(t.span, `a key is one letter or one digit, the one that stands in the rows: "${t.text}" has ${[...t.text].length}`, "E209");
      this.pos++;
      entries.push({ name: t.text, nameSpan: t.span, color: this.color(`a colour for "${t.text}"`) });
      if (!isPunct(this.tok, ",")) return this.finish({ kind: "key", entries, span: first.span }, first);
      this.pos++;
    }
  }

  /** Takes `ease EASE` and `over D` for a palette, and whatever else `own` takes, for as long as there is any. */
  private arrival(stmt: PaletteStmt | PalettesStmt, own: (t: Token) => boolean): void {
    let ease: Token | undefined;
    for (;;) {
      const t = this.tok;
      if (isWord(t, "ease")) {
        this.once(t, ease);
        ease = t;
        this.pos++;
        this.easing(stmt);
      } else if (isWord(t, "over")) {
        this.once(t, stmt.over);
        this.pos++;
        stmt.over = this.scalar('a duration after "over"');
      } else if (!own(t)) break;
    }
    if (ease !== undefined && stmt.over === undefined) this.fail(ease.span, '"ease" shapes a change that takes some time: give it an "over", as in "ease linear over 6f"');
  }

  /** A row of palettes, one to a line under this one. */
  private palettes(first: Token): PalettesStmt {
    const stmt: PalettesStmt = { kind: "palettes", every: { kind: "lost", span: first.span }, body: [], span: first.span };
    let every: Token | undefined;
    this.arrival(stmt, (t) => {
      if (isWord(t, "every")) {
        this.once(t, every);
        every = t;
        this.pos++;
        stmt.every = this.scalar('a duration after "every"');
      } else if (isWord(t, "times")) {
        this.once(t, stmt.times);
        this.pos++;
        stmt.times = this.scalar('a number after "times"');
      } else return false;
      return true;
    });
    if (every === undefined) this.expected('"every" and how long each palette is there, as in: palette every 0.5b:');
    this.startsAt(stmt);
    this.needColon('":" and, under it, one palette to a line');
    return this.finish(stmt, first);
  }

  private paletteLine(first: IdentToken): PaletteLineStmt {
    const next = this.peek(1);
    if (first.name === "palette" && next.kind === "ident" && !this.endsLine(2) && !isPunct(this.peek(2), ",")) {
      this.fail(first.span, 'each line here is a palette already: write it without the word, as in "tint red, edge white"');
    }
    const stmt: PaletteLineStmt = { kind: "paletteLine", entries: this.colours(), span: first.span };
    const t = this.tok;
    if (t.kind === "ident" && WHEN_AND_HOW.has(t.name)) this.fail(t.span, `"${t.name}" goes for the whole row: write it in the line that starts it, before its ":"`);
    return this.finish(stmt, first);
  }

  private tempo(first: Token): TempoStmt {
    this.pos++;
    const stmt: TempoStmt = { kind: "tempo", bpm: this.scalar("a tempo in beats per minute"), span: first.span };
    if (isWord(this.tok, "offset")) {
      this.pos++;
      stmt.offset = this.time('a time after "offset"');
    }
    return this.finish(stmt, first);
  }

  private music(first: Token): MusicStmt {
    this.pos++;
    const stmt: MusicStmt = { kind: "music", path: this.string("the path of the music file in quotes"), span: first.span };
    for (;;) {
      const t = this.tok;
      if (isWord(t, "from")) {
        this.once(t, stmt.from);
        this.pos++;
        stmt.from = this.time('a time after "from"');
      } else if (isWord(t, "gain")) {
        this.once(t, stmt.gain);
        this.pos++;
        stmt.gain = this.scalar('a gain after "gain"');
      } else break;
    }
    return this.finish(stmt, first);
  }

  private imageDecl(first: Token): ImageDeclStmt {
    this.pos++;
    const name = this.name("a name for the image");
    this.pos++; // the "=" that made this a declaration
    return this.finish({ kind: "imageDecl", name: name.name, nameSpan: name.span, path: this.string("the path of the image in quotes"), span: first.span }, first);
  }

  private svgDecl(first: Token): SvgDeclStmt {
    this.pos++;
    const name = this.name("a name for the drawing");
    this.pos++; // the "=" that made this a declaration
    return this.finish({ kind: "svgDecl", name: name.name, nameSpan: name.span, path: this.string("the path of the drawing in quotes"), span: first.span }, first);
  }

  private letDecl(first: Token): LetStmt {
    this.pos++;
    const name = this.name('a name after "let"');
    if (!isPunct(this.tok, "=")) this.expected(`"=" after "${name.name}"`);
    this.pos++;
    return this.finish({ kind: "let", name: name.name, nameSpan: name.span, value: this.value(`a value for "${name.name}"`), span: first.span }, first);
  }

  private mark(first: Token): MarkStmt {
    this.pos++;
    const name = this.name("a name for the mark");
    if (!isWord(this.tok, "at")) this.expected(`"at" after "${name.name}"`);
    this.pos++;
    return this.finish({ kind: "mark", name: name.name, nameSpan: name.span, at: this.time('a time after "at"'), span: first.span }, first);
  }

  private lens(first: Token): LensStmt {
    this.pos++;
    return this.finish({ kind: "lens", value: this.scalar("a focal length"), span: first.span }, first);
  }

  private seed(first: Token): SeedStmt {
    this.pos++;
    return this.finish({ kind: "seed", value: this.scalar("a whole number"), span: first.span }, first);
  }

  private expect(first: Token): ExpectStmt {
    this.pos++;
    const t = this.tok;
    if (t.kind !== "ident") return this.expected("what is expected of the piece, as in: expect text readable");
    const what = EXPECTATIONS.find((name) => name === t.name);
    if (what === undefined) return this.fail(t.span, `"${t.name}" is nothing that can be expected: it is text, palette, fonts, contrast, margin or still`, "E201", correction(t.span, suggest(t.name, EXPECTATIONS)));
    this.pos++;
    const next = this.tok;
    if (what === "text") {
      if (next.kind === "ident" && next.name !== "readable") this.fail(next.span, `a text can be expected to be readable, and not "${next.name}": write "expect text readable"`, "E110", correction(next.span, suggest(next.name, ["readable"])));
      if (next.kind !== "ident") this.expected('"readable" after "expect text"');
      this.pos++;
      return this.finish({ kind: "expect", what, span: first.span }, first);
    }
    const { op, what: bound, say } = BOUNDS[what];
    if (!isPunct(next, op)) this.fail(next.span, `after "expect ${what}" stands "${op}" and ${bound}, as in: expect ${what} ${op} ${say}`);
    this.pos++;
    return this.finish({ kind: "expect", what, bound: { op, value: this.scalar(bound) }, span: first.span }, first);
  }

  private bg(first: Token): BgStmt {
    this.pos++;
    const chain = this.steps("a colour, a gradient or a pattern");
    for (const [paint, more] of [chain.start, ...chain.steps.flatMap((s) => ("hold" in s ? [] : [s.values]))]) {
      if (paint!.kind !== "color" && paint!.kind !== "ident" && paint!.kind !== "paint" && paint!.kind !== "expr") this.fail(paint!.span, "expected a colour, a gradient or a pattern");
      if (more !== undefined) this.fail(more.span, "a background is one colour, one gradient or one pattern: this value is one too many");
    }
    const t = this.tok;
    if (isWord(t, "at") && chain.steps.length === 0) {
      this.fail(t.span, 'a background is there from the start, and "at" is when it begins to change: write what it changes to, as in: bg white -> red over 6f at 1s');
    }
    this.startsAt(chain);
    return this.finish({ kind: "bg", chain, span: first.span }, first);
  }

  private scene(first: Token): SceneStmt {
    this.pos++;
    const name = this.name("a scene name");
    const stmt: SceneStmt = { kind: "scene", name: name.name, nameSpan: name.span, body: [], span: first.span };
    for (;;) {
      const t = this.tok;
      if (isWord(t, "for")) {
        if (stmt.duration !== undefined && stmt.transition !== undefined) {
          this.fail(t.span, `"for" is how long the scene is, and that is said already. How long a transition takes stands right behind its name: transition ${stmt.transition.name.name} 4f`);
        }
        this.once(t, stmt.duration);
        this.pos++;
        stmt.duration = this.scalar('a duration after "for"');
      } else if (isWord(t, "transition")) {
        this.once(t, stmt.transition);
        stmt.transition = this.transition(t);
      } else if (isWord(t, "origin")) {
        this.once(t, stmt.origin);
        this.pos++;
        stmt.origin = [this.scalar('the X of the origin ("origin X Y Z")'), this.scalar('the Y of the origin ("origin X Y Z")'), this.scalar('the Z of the origin ("origin X Y Z")')];
      } else if (isWord(t, "intent")) {
        this.once(t, stmt.intent);
        this.pos++;
        stmt.intent = this.string("the intent in quotes");
      } else break;
    }
    this.blockColon();
    return this.finish(stmt, first);
  }

  private note(first: Token): NoteStmt {
    this.pos++;
    const stmt: NoteStmt = { kind: "note", text: this.string("the note in quotes"), span: first.span };
    if (isWord(this.tok, "at")) {
      this.pos++;
      stmt.at = this.time('a time after "at"');
    }
    return this.finish(stmt, first);
  }
}
