/**
 * The parser: tokens to the syntax tree of ast.ts.
 *
 * It is a recursive-descent parser over one line at a time; the block structure
 * comes from the lexer's indent and dedent tokens and is kept on an explicit
 * stack, so nesting depth costs no call stack.
 *
 * `parse` never throws. A line that cannot be parsed is reported, dropped, and
 * parsing goes on with the next line.
 *
 * One mistake should read as one diagnostic, so three rules keep its echoes
 * out of the list:
 *   - At most one diagnostic is reported per line: the first found.
 *   - The lines under a header that could not be parsed are checked for their
 *     own mistakes but never blamed for being indented.
 *   - Once a top-level block has a diagnostic, later complaints about the
 *     shape of its indentation are dropped: a stray character can shift a
 *     line's indentation and so the block of every line after it. They come
 *     back, if they were real, when the first problem is fixed.
 */
import { diagnostic, type Diagnostic } from "../diagnostics.js";
import type {
  BgStmt, Chain, ChainStep, ColorValue, ElementKind, ElementStmt, File, FlashStmt, IdentValue, ImageDeclStmt, LensStmt, LetStmt,
  MarkStmt, MusicStmt, NoteStmt, NumValue, PaintValue, PaletteStmt, ProjectStmt, PropStmt, Scalar, SceneStmt, Span, Stmt,
  StrValue, TempoStmt, TimeExpr, Value,
} from "./ast.js";
import { lex, type HashToken, type IdentToken, type NumToken, type Report, type Token } from "./lexer.js";

/** What each element takes after its keyword, named the way a message asks for it. */
const ELEMENTS: ReadonlyMap<string, { kind: ElementKind; args: readonly string[] }> = new Map(
  ([
    ["group", []],
    ["rect", ["a width", "a height"]],
    ["ellipse", ["a width", "a height"]],
    ["poly", ["a number of sides", "a radius"]],
    ["star", ["a number of points", "an outer radius", "an inner radius"]],
    ["line", ["x1", "y1", "x2", "y2"]],
    ["path", ["the path data in quotes"]],
    ["text", ["the text in quotes"]],
    ["image", ["the name of an image"]],
  ] as const).map(([kind, args]) => [kind, { kind, args }]),
);

/**
 * Every property of the language. The parser needs the list in two places
 * only: at the top level, where a word that is neither a statement nor a
 * property is an unknown statement (E111), and to tell a mistyped block header
 * from a property. Inside a block any other word is still parsed as a
 * property, and the compiler decides whether it exists (E202).
 */
const PROPERTIES: ReadonlySet<string> = new Set([
  "pos", "scale", "rotate", "tilt", "opacity", "anchor", "blend", "blur", "fill", "stroke", "dash", "trim", "size", "radius", "shadow",
  "font", "weight", "color", "align", "tracking",
  "look", "zoom", "orbit", "roll",
  "exposure", "contrast", "saturation", "temperature", "vignette", "grain", "rgbsplit",
]);

/** Words that introduce a clause and so can never be read as a value or used as a name. */
const RESERVED: ReadonlySet<string> = new Set(["at", "for", "over", "ease"]);

/** Every word that can start a line, in the order suggestions are tried. */
const KEYWORDS: readonly string[] = [
  "project", "palette", "tempo", "music", "image", "let", "mark", "lens", "bg", "scene", "note", "flash",
  ...[...ELEMENTS.keys()].filter((k) => k !== "image"),
  ...PROPERTIES,
];

/** Where a line sits. `lost` is a block whose header could not be trusted: anything is accepted there, so one mistake is not reported again on every line under it. */
type Context = "top" | "scene" | "group" | "leaf" | "lost";

interface Frame {
  body: Stmt[];
  context: Context;
}

/** Thrown to abandon the current line once its problem has been reported; never leaves `parse`. */
const ABANDON_LINE = Symbol("abandon line");

// Plain booleans, not type guards: "not this word" must not narrow a token to "not a word".
const isWord = (t: Token, word: string): boolean => t.kind === "ident" && t.name === word;
const isPunct = (t: Token, text: string): boolean => t.kind === "punct" && t.text === text;
const isHexColor = (digits: string): boolean => /^[0-9a-fA-F]+$/.test(digits) && (digits.length === 3 || digits.length === 6 || digits.length === 8);
const join = (a: Span, b: Span): Span => ({ line: a.line, col: a.col, endLine: b.endLine, endCol: b.endCol });
const num = (t: NumToken): NumValue => ({ kind: "num", value: t.value, unit: t.unit, span: t.span });
const ident = (t: IdentToken): IdentValue => ({ kind: "ident", name: t.name, span: t.span });

/** How a token is named in a message. */
function describe(t: Token): string {
  switch (t.kind) {
    case "newline": case "eof": case "comment": case "blank": case "indent": case "dedent":
      return "the end of the line";
    case "error":
      return "text that cannot be read";
    case "str":
      return t.text;
    default:
      return `"${t.text}"`;
  }
}

/** The number of single-character insertions, deletions and replacements that turn `a` into `b`. */
function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row.push(Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    prev = row;
  }
  return prev[b.length]!;
}

/**
 * The candidate closest to `word`, if one is close enough to be what was meant:
 * one edit away for a word of two to four letters, two for a longer one, and
 * never for a single letter. The suggestion comes with a fix that tools apply
 * unasked, so a short word must not be "corrected" into a different one (`ink`
 * is not `line`). The first candidate wins a tie.
 */
function nearest(word: string, candidates: readonly string[]): string | undefined {
  let best: string | undefined;
  let bestDistance = Math.min(word.length <= 4 ? 1 : 2, word.length - 1) + 1;
  for (const candidate of candidates) {
    if (Math.abs(candidate.length - word.length) >= bestDistance) continue;
    const d = editDistance(word, candidate);
    if (d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best;
}

class Parser {
  readonly diagnostics: Diagnostic[] = [];
  private readonly fileName: string;
  private readonly tokens: Token[];
  private pos = 0;
  /** The colon that ended the header being parsed, if the line opens a block. */
  private colon: Token | null = null;
  /** Lines that already have a diagnostic. */
  private readonly flagged = new Set<number>();

  /** Records a problem, unless its line already has one. */
  private readonly report: Report = (code, span, message, extra) => {
    if (this.flagged.has(span.line)) return;
    this.flagged.add(span.line);
    this.diagnostics.push(diagnostic(code, this.fileName, span, message, extra));
  };

  constructor(text: string, fileName: string) {
    this.fileName = fileName;
    this.tokens = lex(text, this.report);
  }

  // ---- tokens ----

  private get tok(): Token {
    return this.tokens[this.pos]!;
  }
  /** The token `n` places ahead; the last token (eof) when that is past the end. */
  private peek(n: number): Token {
    return this.tokens[Math.min(this.pos + n, this.tokens.length - 1)]!;
  }
  /** The span of the token just consumed. */
  private prevSpan(): Span {
    return this.tokens[this.pos - 1]!.span;
  }
  /** True when the token `n` places ahead is the last thing on the line that is not a comment. */
  private endsLine(n: number): boolean {
    const k = this.peek(n).kind;
    return k === "comment" || k === "newline" || k === "eof";
  }

  // ---- errors ----

  /** Reports a problem and abandons the line. */
  private fail(span: Span, message: string, code = "E110", extra?: Parameters<Report>[3]): never {
    this.report(code, span, message, extra);
    throw ABANDON_LINE;
  }
  private expected(what: string): never {
    const t = this.tok;
    return this.fail(t.span, `expected ${what}, found ${describe(t)}`);
  }
  /**
   * Reports `#my-card` where an ID could stand: a hyphen ends a name in this
   * language, so it reads as the ID `#my` and something after it. Does nothing
   * when that is not what the line has.
   */
  private hyphenatedId(t: HashToken, blockHeader: boolean): void {
    let text = t.text;
    let end = t.span.endCol;
    let n = 1;
    // Whatever goes on without a space is part of what was meant as one word.
    for (let next = this.peek(n); next.span.line === t.span.line && next.span.col === end && "text" in next && /^[\w-]+$/.test(next.text); next = this.peek(++n)) {
      text += next.text;
      end = next.span.endCol;
    }
    const colon = blockHeader && isPunct(this.peek(n), ":") && this.endsLine(n + 1) ? this.peek(n) : null;
    if (n === 1 || (colon === null && !this.endsLine(n))) return;
    const id = text.replace(/-+/g, "_").replace(/_$/, "");
    this.fail({ ...t.span, endCol: end }, `an ID has letters, digits and "_" only: "${text}" has a hyphen`, "E110", {
      suggestion: id,
      fix: { line: t.span.line, col: t.span.col, endLine: t.span.line, endCol: colon === null ? end : colon.span.endCol, text: colon === null ? id : `:  ${id}` },
    });
  }
  /**
   * A `#word` where the statement could have ended, with more text after it.
   * Either it is an ID written before the colon of a block header, or it is a
   * comment that lacks its space; both have a fix that cannot change what the
   * line means.
   */
  private strayHash(t: HashToken, blockHeader: boolean): never {
    this.hyphenatedId(t, blockHeader);
    const colon = this.peek(1);
    if (blockHeader && isPunct(colon, ":") && this.endsLine(2)) {
      return this.fail(t.span, `the ID goes after the colon: write ":  ${t.text}"`, "E110", {
        fix: { line: t.span.line, col: t.span.col, endLine: t.span.line, endCol: colon.span.endCol, text: `:  ${t.text}` },
      });
    }
    const at = t.span.col + 1;
    return this.fail(t.span, `unexpected "${t.text}": an ID goes at the very end of a line, and a comment needs a space after "#"`, "E110", {
      fix: { line: t.span.line, col: at, endLine: t.span.line, endCol: at, text: " " },
    });
  }
  private once(t: Token, existing: unknown): void {
    if (existing !== undefined) this.fail(t.span, `"${t.text}" is given twice`);
  }
  private only(t: IdentToken, allowed: boolean, where: string): void {
    if (!allowed) this.fail(t.span, `"${t.name}" is only allowed ${where}`);
  }

  // ---- the file ----

  file(): File {
    const file: File = { kind: "file", body: [] };
    const stack: Frame[] = [{ body: file.body, context: "top" }];
    /** The line just parsed, while the next token may still be the indent of its block. */
    let prev: { stmt: Stmt | null; colon: Token | null } | null = null;
    /** True once a line of the current top-level block has a diagnostic. */
    let troubled = false;
    /** True when the line about to be parsed has an indentation that matched no block. */
    let misdented = false;
    /** The colon of a header with nothing indented under it, until the next statement shows whether that is worth saying. */
    let emptyBlock: Token | null = null;
    for (;;) {
      const t = this.tok;
      if (t.kind === "eof") break;
      if (t.kind === "indent") {
        this.pos++;
        stack.push(this.open(prev, t, troubled));
        prev = null;
        continue;
      }
      if (t.kind === "dedent") {
        this.pos++;
        if (stack.length > 1) stack.pop();
        prev = null;
        continue;
      }
      if (t.kind === "misdent") {
        this.pos++;
        if (!troubled) this.report("E102", t.span, "this indentation matches no enclosing block");
        misdented = true;
        continue;
      }
      const frame = stack[stack.length - 1]!;
      const statement = t.kind !== "blank" && t.kind !== "comment";
      // A statement at the left margin starts a new top-level block, and with it a clean record.
      if (statement && stack.length === 1 && !misdented) troubled = false;
      misdented = false;
      prev = this.line(frame.context);
      if (prev.stmt !== null) frame.body.push(prev.stmt);
      const flagged = this.flagged.has(t.span.line);
      if (statement && emptyBlock !== null) {
        if (!flagged) {
          this.report("E102", emptyBlock.span, 'nothing is indented under this ":"');
          // The block is probably just below with the wrong indentation, so what follows is in trouble too.
          troubled = true;
        }
        // Otherwise the line after the header is itself broken, and most likely is the block that went missing.
        emptyBlock = null;
      }
      if (flagged) troubled = true;
      if (prev.colon !== null && this.tok.kind !== "indent") emptyBlock = prev.colon;
    }
    if (emptyBlock !== null) this.report("E102", emptyBlock.span, 'nothing is indented under this ":"');
    this.diagnostics.sort((a, b) => a.line - b.line || a.col - b.col);
    return file;
  }

  /** Decides where the lines of a block that is opening go. `quiet` holds back the complaint about an indent nothing asked for. */
  private open(prev: { stmt: Stmt | null; colon: Token | null } | null, indent: Token, quiet: boolean): Frame {
    const lost: Frame = { body: [], context: "lost" };
    if (prev === null) {
      if (!quiet) this.report("E102", indent.span, "unexpected indent: the first line of a file is not indented");
      return lost;
    }
    const stmt = prev.stmt;
    // The header was already reported; its block is parsed for its own mistakes and then dropped.
    if (stmt === null) return lost;
    if (prev.colon === null) {
      // In a block that is already in trouble the indent is more likely an echo than a forgotten colon.
      if (quiet) return lost;
      this.report("E102", indent.span, 'unexpected indent: the line above does not end with ":"');
    }
    // A scene or an element that only lacks its colon still gets its block, so nothing under it is lost.
    if (stmt.kind === "scene") return { body: stmt.body, context: "scene" };
    if (stmt.kind === "element") return { body: stmt.body, context: stmt.element === "group" ? "group" : "leaf" };
    return lost;
  }

  /** Parses one line. A line that cannot be parsed has been reported and is skipped. */
  private line(context: Context): { stmt: Stmt | null; colon: Token | null } {
    this.colon = null;
    try {
      const stmt = this.statement(context);
      return { stmt, colon: this.colon };
    } catch (err) {
      if (err !== ABANDON_LINE) throw err;
      while (this.tok.kind !== "newline" && this.tok.kind !== "eof") this.pos++;
      if (this.tok.kind === "newline") this.pos++;
      return { stmt: null, colon: null };
    }
  }

  // ---- statements ----

  private statement(context: Context): Stmt {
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
    const inSceneOrTop = context !== "group" && context !== "leaf";
    switch (t.name) {
      case "project": this.only(t, atTop, "at the top level"); return this.project(t);
      case "palette": this.only(t, atTop, "at the top level"); return this.palette(t);
      case "tempo": this.only(t, atTop, "at the top level"); return this.tempo(t);
      case "music": this.only(t, atTop, "at the top level"); return this.music(t);
      case "let": this.only(t, atTop, "at the top level"); return this.letDecl(t);
      case "mark": this.only(t, atTop, "at the top level"); return this.mark(t);
      case "lens": this.only(t, atTop, "at the top level"); return this.lens(t);
      case "scene": this.only(t, atTop, "at the top level: a scene cannot be inside a block"); return this.scene(t);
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
      if (context === "leaf") this.fail(t.span, "only a group can contain other elements");
      return this.element(t, element.kind, element.args);
    }
    // A property never ends with a colon, so an unknown word on a line that opens a block is a mistyped statement.
    if (!PROPERTIES.has(t.name) && (context === "top" || this.opensBlock())) {
      const suggestion = nearest(t.name, KEYWORDS);
      return this.fail(t.span, `unknown statement "${t.name}"`, "E111", suggestion === undefined ? undefined : { suggestion, fix: { ...t.span, text: suggestion } });
    }
    return this.prop(t);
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

  /**
   * Ends a statement: an optional `#id`, an optional comment, then the end of
   * the line. Anything else is a token the grammar had no place for.
   */
  private finish<T extends Stmt>(stmt: T, first: Token): T {
    let last = this.prevSpan();
    let t = this.tok;
    if (t.kind === "hash") {
      if (!this.endsLine(1)) this.strayHash(t, stmt.kind === "scene" || stmt.kind === "element");
      stmt.id = t.name;
      stmt.idSpan = t.span;
      last = t.span;
      this.pos++;
      t = this.tok;
    }
    if (t.kind === "comment") {
      stmt.comment = t.comment;
      this.pos++;
      t = this.tok;
    }
    if (t.kind !== "newline" && t.kind !== "eof") this.fail(t.span, `unexpected ${describe(t)}`);
    if (t.kind === "newline") this.pos++;
    stmt.span = join(first.span, last);
    return stmt;
  }

  /** Takes the colon of a block header, if there is one. */
  private blockColon(): void {
    if (isPunct(this.tok, ":")) {
      this.colon = this.tok;
      this.pos++;
    }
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

  private bg(first: Token): BgStmt {
    this.pos++;
    const paint = this.value("a colour or a gradient");
    if (paint.kind !== "color" && paint.kind !== "ident" && paint.kind !== "paint") this.fail(paint.span, "expected a colour or a gradient");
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

  private flash(first: Token): FlashStmt {
    this.pos++;
    const stmt: FlashStmt = { kind: "flash", color: this.color("a colour"), duration: this.scalar("a duration"), span: first.span };
    if (isWord(this.tok, "at")) {
      this.pos++;
      stmt.at = this.time('a time after "at"');
    }
    return this.finish(stmt, first);
  }

  private element(first: Token, kind: ElementKind, args: readonly string[]): ElementStmt {
    this.pos++;
    const stmt: ElementStmt = { kind: "element", element: kind, args: [], body: [], span: first.span };
    if (kind === "text" || kind === "path") {
      const t = this.tok;
      if (t.kind === "str") {
        stmt.args.push({ kind: "str", value: t.value, span: t.span });
        this.pos++;
      } else stmt.args.push(this.nameValue(args[0]!));
    } else if (kind === "image") {
      stmt.args.push(this.nameValue(args[0]!));
    } else {
      for (const what of args) stmt.args.push(this.scalar(what));
    }
    for (;;) {
      const t = this.tok;
      if (kind === "rect" && isWord(t, "radius")) {
        this.once(t, stmt.radius);
        this.pos++;
        stmt.radius = this.scalar('a corner radius after "radius"');
      } else if (isWord(t, "at")) {
        this.once(t, stmt.at);
        this.pos++;
        stmt.at = this.time('a time after "at"');
      } else if (isWord(t, "for")) {
        this.once(t, stmt.duration);
        this.pos++;
        stmt.duration = this.scalar('a duration after "for"');
      } else break;
    }
    this.blockColon();
    return this.finish(stmt, first);
  }

  private prop(first: IdentToken): PropStmt {
    this.pos++;
    const chain: Chain = { start: this.tuple(`a value for "${first.name}"`), steps: [] };
    for (;;) {
      const arrow = this.tok;
      if (!isPunct(arrow, "->")) break;
      this.pos++;
      const step: ChainStep = { values: this.tuple('a value after "->"'), span: arrow.span };
      for (;;) {
        const t = this.tok;
        if (isWord(t, "ease")) {
          this.once(t, step.ease);
          this.pos++;
          const name = this.tok;
          if (name.kind !== "ident" || RESERVED.has(name.name)) return this.expected('the name of an easing after "ease"');
          step.ease = name.name;
          step.easeSpan = name.span;
          this.pos++;
        } else if (isWord(t, "over")) {
          this.once(t, step.over);
          this.pos++;
          step.over = this.scalar('a duration after "over"');
        } else break;
      }
      step.span = join(arrow.span, this.prevSpan());
      chain.steps.push(step);
    }
    const t = this.tok;
    if (isWord(t, "at")) {
      this.pos++;
      chain.at = this.time('a time after "at"');
    } else if (isWord(t, "ease") || isWord(t, "over")) {
      this.fail(t.span, `"${t.text}" shapes a "->" step, and there is none before it`);
    }
    return this.finish({ kind: "prop", name: first.name, nameSpan: first.span, chain, span: first.span }, first);
  }

  // ---- values ----

  /** One or more values in a row: `50% 42%`. Stops at the first token that cannot be a value. */
  private tuple(what: string): Value[] {
    const values: Value[] = [];
    for (;;) {
      const t = this.tok;
      if (t.kind === "hash" && values.length > 0) {
        // After a complete value, a `#word` that ends the line is the statement's ID, not one more colour.
        if (this.endsLine(1)) break;
        if (!isHexColor(t.name)) this.strayHash(t, false);
      }
      if (!this.startsValue(t)) break;
      values.push(this.value(what));
    }
    if (values.length === 0) this.expected(what);
    return values;
  }

  private startsValue(t: Token): boolean {
    switch (t.kind) {
      case "num": case "str": case "size": case "fps": case "mpos": case "hash":
        return true;
      case "ident":
        return !RESERVED.has(t.name);
      default:
        return false;
    }
  }

  private value(what: string): Value {
    const t = this.tok;
    switch (t.kind) {
      case "num":
        this.pos++;
        return num(t);
      case "str":
        this.pos++;
        return { kind: "str", value: t.value, span: t.span };
      case "size":
        this.pos++;
        return { kind: "size", w: t.w, h: t.h, span: t.span };
      case "fps":
        this.pos++;
        return { kind: "fps", value: t.value, span: t.span };
      case "mpos": {
        this.pos++;
        const value: Value = { kind: "mpos", bar: t.bar, beat: t.beat, span: t.span };
        if (t.sixteenth !== undefined) value.sixteenth = t.sixteenth;
        return value;
      }
      case "hash":
        return this.hexColor(t);
      case "ident":
        if (RESERVED.has(t.name)) break;
        if ((t.name === "linear" || t.name === "radial") && isPunct(this.peek(1), "(")) return this.gradient(t, t.name);
        this.pos++;
        return ident(t);
    }
    return this.expected(what);
  }

  /** A `#word` read as a colour. */
  private hexColor(t: HashToken): ColorValue {
    if (!isHexColor(t.name)) this.fail(t.span, `"${t.text}" is not a colour: write #rgb, #rrggbb or #rrggbbaa`);
    this.pos++;
    return { kind: "color", hex: t.name, span: t.span };
  }

  /** A solid colour: hex or a name. */
  private color(what: string): ColorValue | IdentValue {
    const t = this.tok;
    if (t.kind === "hash") return this.hexColor(t);
    if (t.kind === "ident" && !RESERVED.has(t.name)) {
      this.pos++;
      return ident(t);
    }
    return this.expected(what);
  }

  /** `linear(C1, C2, …, ANGLE)` or `radial(C1, C2, …)`, from the function name on. */
  private gradient(fn: IdentToken, paint: "linear" | "radial"): PaintValue {
    this.pos += 2; // the name and "("
    const value: PaintValue = { kind: "paint", paint, stops: [], span: fn.span };
    for (;;) {
      const t = this.tok;
      if (t.kind === "num") {
        if (paint === "radial") this.fail(t.span, "radial() takes colours only");
        if (!isPunct(this.peek(1), ")")) this.fail(t.span, "the angle of linear() goes last, after the colours");
        if (t.unit !== "" && t.unit !== "deg") this.fail(t.span, `the angle of linear() is in degrees, not "${t.unit}"`, "E204");
        value.angle = t.value;
        this.pos++;
      } else {
        value.stops.push(this.color("a colour"));
      }
      if (isPunct(this.tok, ")")) {
        this.pos++;
        break;
      }
      if (!isPunct(this.tok, ",")) this.expected('"," or ")"');
      this.pos++;
    }
    value.span = join(fn.span, this.prevSpan());
    if (value.stops.length < 2) this.fail(value.span, `${paint}() needs at least two colours`);
    return value;
  }

  /** A number, or a name that stands for one. */
  private scalar(what: string): Scalar {
    const t = this.tok;
    if (t.kind === "num") {
      this.pos++;
      return num(t);
    }
    if (t.kind === "ident" && !RESERVED.has(t.name)) {
      this.pos++;
      return ident(t);
    }
    return this.expected(what);
  }

  private string(what: string): StrValue {
    const t = this.tok;
    if (t.kind !== "str") return this.expected(what);
    this.pos++;
    return { kind: "str", value: t.value, span: t.span };
  }

  /** A name being declared: one word, no dots (a dot reads as `scene.start`), not a clause keyword. */
  private name(what: string): { name: string; span: Span } {
    const t = this.tok;
    if (t.kind !== "ident") return this.expected(what);
    if (RESERVED.has(t.name)) this.fail(t.span, `"${t.name}" is a keyword and cannot be used as a name`);
    if (t.name.includes(".")) this.fail(t.span, `a name cannot contain a dot: "${t.name}"`);
    this.pos++;
    return { name: t.name, span: t.span };
  }

  /** A name being used where only a name will do. */
  private nameValue(what: string): IdentValue {
    const t = this.tok;
    if (t.kind !== "ident" || RESERVED.has(t.name)) return this.expected(what);
    this.pos++;
    return ident(t);
  }

  /** A point in time: a time, a position or a name, then an optional `+DUR` or `-DUR`. */
  private time(what: string): TimeExpr {
    const t = this.tok;
    let base: TimeExpr["base"];
    if (t.kind === "num") base = num(t);
    else if (t.kind === "mpos") base = t.sixteenth === undefined
      ? { kind: "mpos", bar: t.bar, beat: t.beat, span: t.span }
      : { kind: "mpos", bar: t.bar, beat: t.beat, sixteenth: t.sixteenth, span: t.span };
    else if (t.kind === "ident" && !RESERVED.has(t.name)) base = ident(t);
    else return this.expected(what);
    this.pos++;
    const expr: TimeExpr = { base, span: t.span };
    const op = this.tok;
    if (op.kind === "num" && op.sign !== "") {
      // "end-6f" is lexed as "end" and the number "-6f": the sign is the operator.
      this.pos++;
      expr.offset = { sign: op.sign, value: { kind: "num", value: Math.abs(op.value), unit: op.unit, span: { ...op.span, col: op.span.col + 1 } } };
    } else if (op.kind === "punct" && (op.text === "+" || op.text === "-")) {
      this.pos++;
      expr.offset = { sign: op.text, value: this.scalar(`a duration after "${op.text}"`) };
    }
    expr.span = join(t.span, this.prevSpan());
    return expr;
  }
}

/**
 * Parses the text of a `.vs` file. `file` is only the name diagnostics carry.
 * Never throws: whatever the text, the result is a tree of the lines that
 * could be read and a list of diagnostics, in source order, for those that
 * could not.
 */
export function parse(text: string, file: string): { ast: File; diagnostics: Diagnostic[] } {
  const parser = new Parser(text, file);
  const ast = parser.file();
  return { ast, diagnostics: parser.diagnostics };
}
