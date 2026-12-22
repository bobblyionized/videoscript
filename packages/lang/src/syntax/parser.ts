/**
 * The parser: tokens to the syntax tree of ast.ts.
 *
 * It is a recursive-descent parser over one line at a time; the block structure
 * comes from the lexer's indent and dedent tokens and is kept on an explicit
 * stack, so nesting depth costs no call stack here. What reads the tree may
 * recurse: groups nest `MAX_DEPTH` deep, and what is deeper is not in it.
 *
 * The parser is one object, made up of classes that each add to the one before
 * and use nothing of those that come after:
 *
 *   parse/cursor.ts       the tokens, the diagnostics, the end of a statement
 *   parse/expressions.ts  calculations, functions and variables
 *   parse/values.ts       values, paints and points in time
 *   parse/elements.ts     elements, properties and flashes
 *   parse/parts.ts        parts, what uses them, loops and included files
 *   parse/layouts.ts      rows, stacks, grids and rings
 *   parse/moves.ts        the ready-made ways to come and to go
 *   parse/statements.ts   which statement a line is, and all the others
 *   this file             lines and blocks: the tree, and what is dropped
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
import type { Diagnostic } from "../diagnostics.js";
import { holdsOthers, isHeader, type File, type Stmt } from "./ast.js";
import type { Token } from "./lexer.js";
import { ABANDON_LINE } from "./parse/cursor.js";
import { Statements, type Context } from "./parse/statements.js";

/** How deep groups may nest. `recipe.ts` follows at most 64 parents; staying well inside keeps every layer placed. */
export const MAX_DEPTH = 32;

interface Frame {
  body: Stmt[];
  context: Context;
}

class Parser extends Statements {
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
        let frame = this.open(prev, t, troubled);
        // A part is a group wherever it is used.
        const isGroup = (f: Frame): boolean => f.context === "group" || f.context === "def";
        if (isGroup(frame) && stack.filter(isGroup).length >= MAX_DEPTH) {
          // Said at the first group that is too deep. The rest of its top-level block is in trouble from here on, and those inside it are not blamed.
          if (!troubled) this.report("E209", prev!.stmt!.span, `groups can be nested ${MAX_DEPTH} deep at most`);
          troubled = true;
          frame = { body: [], context: "lost" };
        }
        stack.push(frame);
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
    if (this.live) file.live = true;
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
    // A header that only lacks its colon still gets its block, so nothing under it is lost.
    if (stmt.kind === "scene") return { body: stmt.body, context: "scene" };
    if (stmt.kind === "element") return { body: stmt.body, context: holdsOthers(stmt.element) ? "group" : stmt.element === "text" ? "text" : stmt.element === "pixels" ? "pixels" : stmt.element === "svg" ? "svg" : "leaf" };
    if (stmt.kind === "em") return { body: stmt.body, context: "leaf" };
    if (stmt.kind === "units") return { body: stmt.body, context: "units" };
    if (stmt.kind === "use") return { body: stmt.body, context: "use" };
    if (stmt.kind === "palettes") return { body: stmt.body, context: "palettes" };
    if (isHeader(stmt)) return { body: stmt.body, context: stmt.kind === "def" ? "def" : "group" };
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
}

/**
 * Parses the text of a `.vs` file. `file` is only the name diagnostics carry;
 * for a file that another includes, every place in the tree has it too.
 * Never throws: whatever the text, the result is a tree of the lines that
 * could be read and a list of diagnostics, in source order, for those that
 * could not.
 */
export function parse(text: string, file: string, included = false): { ast: File; diagnostics: Diagnostic[] } {
  const parser = new Parser(text, file, included);
  const ast = parser.file();
  return { ast, diagnostics: parser.diagnostics };
}
