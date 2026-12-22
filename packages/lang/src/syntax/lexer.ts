/**
 * The lexer: text to tokens, one line at a time.
 *
 * Block structure is decided here, from indentation, and handed to the parser
 * as `indent` and `dedent` tokens, so the parser never counts spaces. Every
 * line ends with a `newline` token, including the last one, and every `indent`
 * is closed by a `dedent` before `eof`.
 *
 * The lexer never throws. A problem is passed to `report`; a problem inside a
 * line also ends that line with an `error` token, which no grammar rule
 * accepts, so the parser drops the line and carries on with the next.
 */
import type { Diagnostic } from "../diagnostics.js";
import type { Span, Unit } from "./ast.js";

/** How the lexer and the parser hand a problem to whoever collects them. */
export type Report = (code: string, span: Span, message: string, extra?: { suggestion?: string; fix?: Diagnostic["fix"] }) => void;

interface TokenBase {
  /** The token exactly as written; empty for tokens that stand for layout. */
  text: string;
  span: Span;
}
/** A word; `name` may carry dots (`spring.default`, `logo.end`). */
export interface IdentToken extends TokenBase { kind: "ident"; name: string }
/** A number with its unit. `sign` is the sign as written, so the parser can read `end-6f` as "end, minus 6f". */
export interface NumToken extends TokenBase { kind: "num"; value: number; unit: Unit; sign: "" | "+" | "-" }
/** A quoted string; `value` has its escapes resolved. */
export interface StrToken extends TokenBase { kind: "str"; value: string }
/** `#word` with no space after the `#`: a colour or a statement ID. Only the grammar can tell which. */
export interface HashToken extends TokenBase { kind: "hash"; name: string }
export interface SizeToken extends TokenBase { kind: "size"; w: number; h: number }
export interface FpsToken extends TokenBase { kind: "fps"; value: number }
export interface MposToken extends TokenBase { kind: "mpos"; bar: number; beat: number; sixteenth?: number }
export interface PunctToken extends TokenBase {
  kind: "punct";
  text: ":" | "," | "=" | "(" | ")" | "->" | "+" | "-" | "*" | "/" | "<" | ">" | "<=" | ">=" | "==" | "!=";
}
/** `$i`: a name that a loop gives, without its `$`. */
export interface VarToken extends TokenBase { kind: "var"; name: string }
/** A comment to the end of the line. `comment` is its text without the `#`, the one space after it, and trailing spaces. */
export interface CommentToken extends TokenBase { kind: "comment"; comment: string }
/**
 * Layout. `blank` is an empty line (followed by its `newline`). `misdent` comes
 * just before a line whose indentation matches no open block. `error` marks the
 * point where a line stopped being readable.
 */
export interface LayoutToken extends TokenBase { kind: "blank" | "newline" | "indent" | "dedent" | "misdent" | "error" | "eof" }

export type Token =
  | IdentToken | NumToken | StrToken | HashToken | SizeToken | FpsToken | MposToken | PunctToken | VarToken | CommentToken | LayoutToken;

/**
 * The largest number that can be written, whatever its unit. It is far beyond
 * any use (a frame is at most 16384 pixels wide), and small enough that no sum
 * or product the compiler and the frame recipe make of such numbers runs out
 * of the range of a double.
 */
export const MAX_NUMBER = 1e9;
const tooLarge = (n: number): boolean => Math.abs(n) > MAX_NUMBER;

const UNITS: ReadonlySet<string> = new Set(["%", "px", "deg", "db", "s", "ms", "f", "b", "bar", "fps"]);
const PUNCT = ":,=()+-*/<>";
/** What is read as one sign when the two characters touch. */
const PAIRS: ReadonlySet<string> = new Set(["->", "<=", ">=", "==", "!="]);

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= "0" && c <= "9";
const isLetter = (c: string | undefined): boolean => c !== undefined && ((c >= "a" && c <= "z") || (c >= "A" && c <= "Z"));
const isNameStart = (c: string | undefined): boolean => isLetter(c) || c === "_";
const isNameChar = (c: string | undefined): boolean => isNameStart(c) || isDigit(c);
const isSpace = (c: string | undefined): boolean => c === " " || c === "\t";

/** The text of a comment that starts with `#` at index `hash`. */
function commentText(line: string, hash: number): string {
  const rest = line.slice(hash + 1);
  return (rest.startsWith(" ") ? rest.slice(1) : rest).trimEnd();
}

/** How a character is named in a message: itself when it can be seen, its code point when it cannot. */
function showChar(ch: string): string {
  const code = ch.codePointAt(0) ?? 0;
  if (code < 0x20 || (code >= 0x7f && code <= 0xa0) || code === 0xfeff || (code >= 0xd800 && code <= 0xdfff)) {
    return `U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
  }
  return `"${ch}"`;
}

/**
 * Writes a string the way the lexer reads it back: in double quotes, with `\\`,
 * `\"` and `\n` for a backslash, a quote and a line break. The formatter uses
 * this so that printing a string never changes its value.
 */
export function quoteString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
}

/** A string in quotes, cut short when it is long, for a message or a line of an answer. */
export function quoted(text: string): string {
  const MOST = 40;
  return quoteString(text.length > MOST ? `${text.slice(0, MOST - 3)}...` : text);
}

/** A place in one line, from one index to another, in a file that another includes or in the main one. */
const place = (line: number, from: number, to: number, file: string | undefined): Span =>
  (file === undefined ? { line, col: from + 1, endLine: line, endCol: to + 1 } : { line, col: from + 1, endLine: line, endCol: to + 1, file });

/**
 * Lexes the part of one line from index `from` (its first character that is
 * not indentation) and appends the tokens to `out`. Stops at the first
 * character it cannot read.
 */
function lexLine(line: string, from: number, lineNo: number, report: Report, out: Token[], file: string | undefined): void {
  const len = line.length;
  let i = from;
  /** Where the token begins. */
  let start = i;
  const span = (end: number): Span => place(lineNo, start, end, file);
  /** Reports a problem from the token's start to `end` and closes the line. */
  const stop = (code: string, end: number, message: string): void => {
    report(code, span(end), message);
    out.push({ kind: "error", text: line.slice(start, end), span: span(end) });
  };
  while (i < len) {
    const c = line[i]!;
    if (isSpace(c)) {
      i++;
      continue;
    }
    start = i;

    if (c === "#") {
      if (isNameChar(line[i + 1])) {
        let j = i + 1;
        while (isNameChar(line[j])) j++;
        out.push({ kind: "hash", name: line.slice(i + 1, j), text: line.slice(i, j), span: span(j) });
        i = j;
        continue;
      }
      let end = len;
      while (isSpace(line[end - 1])) end--;
      out.push({ kind: "comment", comment: commentText(line, i), text: line.slice(i, end), span: span(end) });
      return;
    }

    if (c === '"') {
      let j = i + 1;
      let value = "";
      for (;;) {
        const ch = line[j];
        if (ch === undefined) return stop("E103", len, "unterminated string: the closing quote is missing");
        if (ch === '"') break;
        if (ch === "\\") {
          const escaped = line[j + 1];
          if (escaped === undefined) return stop("E103", len, "unterminated string: the closing quote is missing");
          if (escaped === '"' || escaped === "\\") value += escaped;
          else if (escaped === "n") value += "\n";
          else {
            // Guessing here would silently change a Windows path such as "assets\badge.png".
            report("E101", place(lineNo, j, j + 2, file), `unknown escape "\\${escaped}" in a string: write "\\\\" for a backslash (the escapes are \\" \\\\ \\n)`);
            out.push({ kind: "error", text: line.slice(start, j + 2), span: span(j + 2) });
            return;
          }
          j += 2;
          continue;
        }
        value += ch;
        j++;
      }
      out.push({ kind: "str", value, text: line.slice(i, j + 1), span: span(j + 1) });
      i = j + 1;
      continue;
    }

    if (isNameStart(c)) {
      let j = i + 1;
      while (isNameChar(line[j])) j++;
      while (line[j] === "." && isNameChar(line[j + 1])) {
        j += 2;
        while (isNameChar(line[j])) j++;
      }
      const name = line.slice(i, j);
      out.push({ kind: "ident", name, text: name, span: span(j) });
      i = j;
      continue;
    }

    if (c === "$" && isNameStart(line[i + 1])) {
      let j = i + 2;
      while (isNameChar(line[j])) j++;
      out.push({ kind: "var", name: line.slice(i + 1, j), text: line.slice(i, j), span: span(j) });
      i = j;
      continue;
    }

    const signed = c === "+" || c === "-";
    const digitsAt = signed ? i + 1 : i;
    if (isDigit(line[digitsAt]) || (line[digitsAt] === "." && isDigit(line[digitsAt + 1]))) {
      let j = digitsAt;
      while (isDigit(line[j])) j++;
      let whole = true;
      if (line[j] === "." && isDigit(line[j + 1])) {
        whole = false;
        j++;
        while (isDigit(line[j])) j++;
      }
      if (!signed && whole && line[j] === "x" && isDigit(line[j + 1])) {
        let k = j + 1;
        while (isDigit(line[k])) k++;
        const w = Number(line.slice(i, j));
        const h = Number(line.slice(j + 1, k));
        if (tooLarge(w) || tooLarge(h)) return stop("E209", k, "this size is too large");
        out.push({ kind: "size", w, h, text: line.slice(i, k), span: span(k) });
        i = k;
        continue;
      }
      let k = j;
      if (line[k] === "%") k++;
      else while (isLetter(line[k])) k++;
      const unit = line.slice(j, k);
      if (unit !== "" && !UNITS.has(unit)) return stop("E204", k, `unknown unit "${unit}" (the units are % px deg db s ms f b bar fps)`);
      // "|| 0" turns the negative zero of "-0" into a plain zero.
      const value = Number(line.slice(i, j)) || 0;
      if (tooLarge(value)) return stop("E209", k, `this number is too large: a number goes up to ${MAX_NUMBER}`);
      out.push({ kind: "num", value, unit: unit as Unit, sign: signed ? (c as "+" | "-") : "", text: line.slice(i, k), span: span(k) });
      i = k;
      continue;
    }

    if (c === "@" && isDigit(line[i + 1])) {
      let j = i + 1;
      while (isDigit(line[j])) j++;
      if (line[j] === ":") {
        let k = j + 1;
        while (isDigit(line[k])) k++;
        if (k === j + 1) return stop("E110", k, `"${line.slice(i, k)}" is not a position: write @BAR:BEAT or @BAR:BEAT.SIXTEENTH`);
        const token: MposToken = { kind: "mpos", bar: Number(line.slice(i + 1, j)), beat: Number(line.slice(j + 1, k)), text: "", span: span(k) };
        if (line[k] === "." && isDigit(line[k + 1])) {
          let m = k + 1;
          while (isDigit(line[m])) m++;
          token.sixteenth = Number(line.slice(k + 1, m));
          k = m;
        }
        token.text = line.slice(i, k);
        token.span = span(k);
        if (tooLarge(token.bar) || tooLarge(token.beat) || tooLarge(token.sixteenth ?? 0)) return stop("E209", k, "this position is too large");
        out.push(token);
        i = k;
        continue;
      }
      if (line[j] === "." && isDigit(line[j + 1])) {
        j++;
        while (isDigit(line[j])) j++;
      }
      const value = Number(line.slice(i + 1, j));
      if (tooLarge(value)) return stop("E209", j, "this frame rate is too large");
      out.push({ kind: "fps", value, text: line.slice(i, j), span: span(j) });
      i = j;
      continue;
    }

    const next = line[i + 1];
    if ((next === "=" || next === ">") && PAIRS.has(c + next)) {
      out.push({ kind: "punct", text: (c + next) as PunctToken["text"], span: span(i + 2) });
      i += 2;
      continue;
    }
    if (PUNCT.includes(c)) {
      out.push({ kind: "punct", text: c as PunctToken["text"], span: span(i + 1) });
      i++;
      continue;
    }

    // Take the whole code point, so half of a surrogate pair is never shown.
    const ch = String.fromCodePoint(line.codePointAt(i) ?? 0);
    let hint = "";
    if (c === "'") hint = ": strings are written in double quotes";
    else if ("\u2018\u2019\u201C\u201D".includes(c)) hint = ": use straight double quotes";
    return stop("E101", i + ch.length, `unexpected character ${showChar(ch)}${hint}`);
  }
}

/** A blank or comment-only line that waits for the next statement line to learn which block it belongs to. */
interface Waiting {
  /** Its indentation; null for a blank line, which has none to speak of. */
  width: number | null;
  line: number;
  tokens: Token[];
}

/**
 * Turns a file's text into tokens.
 *
 * Indentation follows these rules:
 *   - A statement line indented deeper than the block it is in opens a block
 *     (`indent`); whether a block may open there is the parser's question.
 *   - A statement line indented less closes blocks (`dedent`) down to the one
 *     whose width it matches. A width no open block has is marked with a
 *     `misdent` token, and the line is then taken to belong to the nearest
 *     block that is less indented. The lexer does not report it: one broken
 *     line can leave every line after it in that state, and only the parser
 *     knows whether the block was already in trouble.
 *   - A tab in indentation is E102. It counts as one column, so a file indented
 *     only with tabs still has its shape and each line is reported once.
 *   - Blank lines and comment lines never open a block and are never an
 *     indentation error. A blank line belongs to the block of the line after
 *     it. A comment belongs to the deepest open block that is not indented more
 *     than the comment, but never to a block the next statement has left
 *     behind, and always to a block that the next statement opens.
 *
 * A byte order mark at the start of the file is skipped; it still counts as
 * column 1, so that a column stays an index into the line.
 *
 * `file` is given for a file that another includes, and is then a part of every
 * span.
 */
export function lex(text: string, report: Report, file?: string): Token[] {
  const out: Token[] = [];
  const lines = text.split("\n");
  // A final "\n" ends the last line; it does not start an empty one.
  if (lines[lines.length - 1] === "") lines.pop();

  const widths: number[] = [0];
  const depth = (): number => widths[widths.length - 1]!;
  let waiting: Waiting[] = [];

  const append = (tokens: Token[]): void => {
    // Not `out.push(...tokens)`: a long run of blank lines would overflow the argument list.
    for (const t of tokens) out.push(t);
  };
  /** Closes every open block that is indented deeper than `width`. */
  const closeTo = (width: number, lineNo: number): void => {
    while (depth() > width) {
      widths.pop();
      out.push({ kind: "dedent", text: "", span: { line: lineNo, col: 1, endLine: lineNo, endCol: 1 } });
    }
  };
  /** Emits the waiting lines ahead of a line of indentation `width` that does not open a block. */
  const flush = (width: number, lineNo: number): void => {
    let blanks: Token[] = [];
    for (const w of waiting) {
      if (w.width === null) {
        for (const t of w.tokens) blanks.push(t);
        continue;
      }
      closeTo(Math.max(w.width, width), w.line);
      append(blanks);
      append(w.tokens);
      blanks = [];
    }
    closeTo(width, lineNo);
    append(blanks);
    waiting = [];
  };

  let lastEnd = 0;
  for (let lineNo = 1; lineNo <= lines.length; lineNo++) {
    let line = lines[lineNo - 1]!;
    if (line.endsWith("\r")) line = line.slice(0, -1);
    const bom = lineNo === 1 && line.charCodeAt(0) === 0xfeff ? 1 : 0;
    let i = bom;
    let tab = -1;
    while (isSpace(line[i])) {
      if (line[i] === "\t" && tab < 0) tab = i;
      i++;
    }
    const width = i - bom;
    let end = line.length;
    while (end > i && isSpace(line[end - 1])) end--;
    lastEnd = end;
    const at = (from: number, to: number): Span => place(lineNo, from, to, file);
    const newline: Token = { kind: "newline", text: "", span: at(end, end + 1) };

    if (i === line.length) {
      waiting.push({ width: null, line: lineNo, tokens: [{ kind: "blank", text: "", span: at(0, line.length) }, newline] });
      continue;
    }
    if (tab >= 0) report("E102", at(tab, tab + 1), "a tab in the indentation: indent with spaces");
    if (line[i] === "#") {
      const comment: Token = { kind: "comment", comment: commentText(line, i), text: line.slice(i, end), span: at(i, end) };
      waiting.push({ width, line: lineNo, tokens: [comment, newline] });
      continue;
    }

    if (width > depth()) {
      widths.push(width);
      out.push({ kind: "indent", text: "", span: at(bom, i) });
      for (const w of waiting) append(w.tokens);
      waiting = [];
    } else {
      flush(width, lineNo);
      if (depth() < width) out.push({ kind: "misdent", text: "", span: at(bom, i) });
    }
    lexLine(line, i, lineNo, report, out, file);
    out.push(newline);
  }

  const lastLine = Math.max(1, lines.length);
  flush(0, lastLine);
  out.push({ kind: "eof", text: "", span: { line: lastLine, col: lastEnd + 1, endLine: lastLine, endCol: lastEnd + 1 } });
  return out;
}
