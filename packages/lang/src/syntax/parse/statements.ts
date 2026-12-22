/**
 * The statements: which one a line is, whether it may stand where it does, and
 * the reading of all but those in elements.ts and parts.ts.
 *
 * Built on parts.ts, as one of the classes that make up the parser
 * (parser.ts lists them). The way in is `statement`, which reads one line.
 */
import { suggest } from "../../compile/names.js";
import { correction } from "../../diagnostics.js";
import type {
  BgStmt, ImageDeclStmt, LensStmt, LetStmt, MarkStmt, MusicStmt, NoteStmt, PaletteStmt, ProjectStmt, SceneStmt, SeedStmt, Stmt, TempoStmt,
} from "../ast.js";
import type { Token } from "../lexer.js";
import { describe, isPunct, isWord } from "./cursor.js";
import { ELEMENTS, PROPERTIES } from "./elements.js";
import { Parts } from "./parts.js";

/** Every word that can start a line, in the order suggestions are tried. */
const KEYWORDS: readonly string[] = [
  "project", "palette", "tempo", "music", "image", "let", "mark", "lens", "bg", "scene", "note", "flash", "seed", "use", "repeat", "each", "def", "include", "wiggle", "sway",
  ...[...ELEMENTS.keys()].filter((k) => k !== "image"),
  ...PROPERTIES,
];

/** Where a line sits. `lost` is a block whose header could not be trusted: anything is accepted there, so one mistake is not reported again on every line under it. */
export type Context = "top" | "scene" | "group" | "leaf" | "use" | "lost";

export class Statements extends Parts {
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

    const lost = context === "lost";
    const atTop = context === "top" || lost;
    const inSceneOrTop = context === "scene" || atTop;
    switch (t.name) {
      case "project": this.only(t, atTop, "at the top level"); return this.project(t);
      case "palette": this.only(t, atTop, "at the top level"); return this.palette(t);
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
      case "repeat": this.holdsElements(t, context); return this.repeat(t);
      case "each": this.holdsElements(t, context); return this.each(t);
      case "note": this.only(t, context === "scene" || lost, "directly inside a scene"); return this.note(t);
      case "bg": this.only(t, inSceneOrTop, "at the top level or directly inside a scene"); return this.bg(t);
      case "flash": this.only(t, inSceneOrTop, "at the top level or directly inside a scene"); return this.flash(t);
      case "image":
        // `image NAME = "PATH"` declares a file; `image NAME` draws one.
        if (isPunct(this.peek(2), "=")) {
          if (!atTop) this.fail(t.span, "an image is declared at the top level, not inside a block");
          return this.imageDecl(t);
        }
        break;
    }
    const element = ELEMENTS.get(t.name);
    if (element !== undefined) {
      this.holdsElements(t, context);
      return this.element(t, element.kind, element.args);
    }
    // A property never ends with a colon, so an unknown word on a line that opens a block is a mistyped statement.
    if (!PROPERTIES.has(t.name) && (context === "top" || this.opensBlock())) {
      return this.fail(t.span, `unknown statement "${t.name}"`, "E111", correction(t.span, suggest(t.name, KEYWORDS)));
    }
    return this.prop(t);
  }

  /** Reports something that is drawn, or draws, in a block that cannot have it. */
  private holdsElements(t: Token, context: Context): void {
    if (context === "leaf") this.fail(t.span, "only a group can contain other elements");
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

  private palette(first: Token): PaletteStmt {
    this.pos++;
    const stmt: PaletteStmt = { kind: "palette", entries: [], span: first.span };
    for (;;) {
      const name = this.name("a colour name");
      stmt.entries.push({ name: name.name, nameSpan: name.span, color: this.color(`a colour for "${name.name}"`) });
      if (!isPunct(this.tok, ",")) break;
      this.pos++;
    }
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

  private bg(first: Token): BgStmt {
    this.pos++;
    const paint = this.value("a colour or a gradient");
    if (paint.kind !== "color" && paint.kind !== "ident" && paint.kind !== "paint" && paint.kind !== "expr") this.fail(paint.span, "expected a colour or a gradient");
    return this.finish({ kind: "bg", paint, span: first.span }, first);
  }

  private scene(first: Token): SceneStmt {
    this.pos++;
    const name = this.name("a scene name");
    const stmt: SceneStmt = { kind: "scene", name: name.name, nameSpan: name.span, body: [], span: first.span };
    for (;;) {
      const t = this.tok;
      if (isWord(t, "for")) {
        this.once(t, stmt.duration);
        this.pos++;
        stmt.duration = this.scalar('a duration after "for"');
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
    return this.finish({ kind: "note", text: this.string("the note in quotes"), span: first.span }, first);
  }
}
