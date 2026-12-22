/**
 * The ready-made moves: `in rise 10f by letter stagger 2f`, the same with
 * `out`, and the two other ways a text can come, `type` and `decode`.
 *
 * Built on layouts.ts, as one of the classes that make up the parser (parser.ts
 * lists them). Only the form is read here. Which moves there are, what each of
 * them takes, and what of a line is its duration is the compiler's question
 * (compile/entrances.ts): a name or a calculation does not say what it stands
 * for.
 */
import type { DecodeStmt, MoveStmt, TypeStmt } from "../ast.js";
import type { Token } from "../lexer.js";
import { UNIT_KINDS } from "../../compile/pieces.js";
import { isWord, join } from "./cursor.js";
import { RESERVED, isHexColor } from "./expressions.js";
import { Layouts } from "./layouts.js";

/**
 * What stands behind the name of a move, for those that take something: the same as in the table of the moves
 * (compile/moves.ts). After one with a colour, a `#` and digits at the end of the line are that colour, and not an ID.
 */
export const TAKES: ReadonlyMap<string, "color" | "angle"> = new Map([["cover", "color"], ["uncover", "color"], ["wipe", "angle"]]);

/** The words that can follow what stands behind the name of a move. */
const AFTER_ARGS: ReadonlySet<string> = new Set(["by", "stagger", "spread"]);

export class Moves extends Layouts {
  protected move(first: Token, way: "in" | "out"): MoveStmt {
    this.pos++;
    const t = this.tok;
    if (t.kind !== "ident" || RESERVED.has(t.name)) return this.expected(`the name of a move after "${way}", as in: ${way} rise 10f`);
    const name = this.nameValue("");
    const stmt: MoveStmt = { kind: "move", way, name, args: [], span: first.span };
    const color = TAKES.get(name.name) === "color";
    if (this.startsValue(this.tok) && !this.isId(color) && !(this.tok.kind === "ident" && AFTER_ARGS.has(this.tok.name))) {
      stmt.args = this.tuple("", AFTER_ARGS, color ? { from: 0, most: 1 } : undefined);
    }
    for (;;) {
      const word = this.tok;
      if (isWord(word, "over") || isWord(word, "for")) this.fail(word.span, `how long a move takes stands right behind its name: ${way} ${name.name} ${color ? "white " : ""}10f`);
      if (isWord(word, "by")) {
        this.once(word, stmt.by);
        this.pos++;
        stmt.by = this.unitKind(UNIT_KINDS, '"letter", "word" or "line" after "by"');
        stmt.bySpan = join(word.span, this.prevSpan());
      } else if (isWord(word, "ease")) {
        this.once(word, stmt.ease);
        this.pos++;
        this.easing(stmt);
      } else if (isWord(word, "at")) {
        this.once(word, stmt.at);
        this.pos++;
        stmt.at = this.time('a time after "at"');
      } else if (!this.staggered(stmt, stmt.by ?? "letter")) break;
    }
    return this.finish(stmt, first);
  }

  protected type(first: Token): TypeStmt {
    this.pos++;
    const stmt: TypeStmt = { kind: "type", span: first.span };
    if (this.startsValue(this.tok) && !this.isId(false) && !isWord(this.tok, "cursor")) stmt.each = this.scalar("how long each letter takes");
    for (;;) {
      const word = this.tok;
      if (isWord(word, "over")) {
        this.once(word, stmt.over);
        if (stmt.each !== undefined) this.fail(word.span, '"type 2f" says how long each letter takes, and "type over 2s" how long all of them do: write one of the two');
        this.pos++;
        stmt.over = this.scalar('a duration after "over"');
      } else if (isWord(word, "cursor")) {
        this.once(word, stmt.cursor);
        this.pos++;
        stmt.cursor = this.nameValue('"bar", "block" or "none" after "cursor"');
      } else if (isWord(word, "at")) {
        this.once(word, stmt.at);
        this.pos++;
        stmt.at = this.time('a time after "at"');
      } else break;
    }
    return this.finish(stmt, first);
  }

  protected decode(first: Token): DecodeStmt {
    this.pos++;
    const stmt: DecodeStmt = { kind: "decode", span: first.span };
    if (this.startsValue(this.tok) && !this.isId(false) && !(this.tok.kind === "ident" && AFTER_ARGS.has(this.tok.name))) stmt.duration = this.scalar("how long it takes until the first letter is found");
    for (;;) {
      const word = this.tok;
      if (isWord(word, "at")) {
        this.once(word, stmt.at);
        this.pos++;
        stmt.at = this.time('a time after "at"');
      } else if (!this.staggered(stmt, "letter")) break;
    }
    return this.finish(stmt, first);
  }

  /** Whether what comes next is the ID at the end of the line, and not a colour that is still to come. */
  private isId(color: boolean): boolean {
    const t = this.tok;
    return t.kind === "hash" && this.endsLine(1) && !(color && isHexColor(t.name));
  }
}
