/**
 * The cursor: the place in a file's tokens, and what happens when a line there
 * is wrong.
 *
 * The first of the classes that make up the parser (parser.ts lists them). It
 * owns the tokens, the place in them, and the diagnostics. A problem goes through
 * `report`, which keeps the first of each line and drops the rest, or through
 * `fail`, which also abandons the line. How a statement ends is here as well:
 * its colon, its ID and its comment, and what to say about a `#` that is none
 * of them.
 */
import { diagnostic, type Diagnostic } from "../../diagnostics.js";
import { isHeader, type Span, type Stmt } from "../ast.js";
import { lex, type HashToken, type IdentToken, type Report, type Token } from "../lexer.js";

/** Thrown to abandon the current line once its problem has been reported. Caught in parser.ts, so it never leaves `parse`. */
export const ABANDON_LINE = Symbol("abandon line");

// Plain booleans, not type guards: "not this word" must not narrow a token to "not a word".
export const isWord = (t: Token, word: string): boolean => t.kind === "ident" && t.name === word;
export const isPunct = (t: Token, text: string): boolean => t.kind === "punct" && t.text === text;
/** From the start of one place to the end of another. Written out, because every line needs it and a spread is several times as slow. */
export const join = (a: Span, b: Span): Span => {
  const { line, col, file } = a;
  const { endLine, endCol } = b;
  return file === undefined ? { line, col, endLine, endCol } : { line, col, endLine, endCol, file };
};

/** How a token is named in a message. */
export function describe(t: Token): string {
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

/** Whoever builds on this reads tokens at `tok` and `peek`, and steps over them by moving `pos`. */
export class Cursor {
  readonly diagnostics: Diagnostic[] = [];
  private readonly fileName: string;
  protected readonly tokens: Token[];
  protected pos = 0;
  /** The colon that ended the header being parsed, if the line opens a block. */
  protected colon: Token | null = null;
  /** Lines that already have a diagnostic. */
  protected readonly flagged = new Set<number>();

  /** Records a problem, unless its line already has one. */
  protected readonly report: Report = (code, span, message, extra) => {
    if (this.flagged.has(span.line)) return;
    this.flagged.add(span.line);
    this.diagnostics.push(diagnostic(code, this.fileName, span, message, extra));
  };

  /** `included` says that this is not the main file, and that every place in it has to say which it is in. */
  constructor(text: string, fileName: string, included: boolean) {
    this.fileName = fileName;
    this.tokens = lex(text, this.report, included ? fileName : undefined);
  }

  // ---- tokens ----

  protected get tok(): Token {
    return this.tokens[this.pos]!;
  }
  /** The token `n` places ahead; the last token (eof) when that is past the end. */
  protected peek(n: number): Token {
    return this.tokens[Math.min(this.pos + n, this.tokens.length - 1)]!;
  }
  /** The span of the token just consumed. */
  protected prevSpan(): Span {
    return this.tokens[this.pos - 1]!.span;
  }
  /** True when the token `n` places ahead is the last thing on the line that is not a comment. */
  protected endsLine(n: number): boolean {
    const k = this.peek(n).kind;
    return k === "comment" || k === "newline" || k === "eof";
  }

  // ---- errors ----

  /** Reports a problem and abandons the line. */
  protected fail(span: Span, message: string, code = "E110", extra?: Parameters<Report>[3]): never {
    this.report(code, span, message, extra);
    throw ABANDON_LINE;
  }
  protected expected(what: string): never {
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
  protected strayHash(t: HashToken, blockHeader: boolean): never {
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
  protected once(t: Token, existing: unknown): void {
    if (existing !== undefined) this.fail(t.span, `"${t.text}" is given twice`);
  }
  protected only(t: IdentToken, allowed: boolean, where: string): void {
    if (!allowed) this.fail(t.span, `"${t.name}" is only allowed ${where}`);
  }

  // ---- the end of a statement ----

  /**
   * Ends a statement: an optional `#id`, an optional comment, then the end of
   * the line. Anything else is a token the grammar had no place for.
   */
  protected finish<T extends Stmt>(stmt: T, first: Token): T {
    let last = this.prevSpan();
    let t = this.tok;
    if (t.kind === "hash") {
      if (!this.endsLine(1)) this.strayHash(t, isHeader(stmt));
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
  protected blockColon(): void {
    if (isPunct(this.tok, ":")) {
      this.colon = this.tok;
      this.pos++;
    }
  }
  /** The same for a header that is nothing without the lines under it. */
  protected needColon(what: string): void {
    if (!isPunct(this.tok, ":")) this.expected(what);
    this.blockColon();
  }
}
