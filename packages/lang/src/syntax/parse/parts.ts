/**
 * What is written once and drawn many times: `def` and `use`, the loops
 * `repeat` and `each` with their `stagger`, `each letter` for what is in a
 * text or a drawing, and `include`.
 *
 * Built on elements.ts, as one of the classes that make up the parser (parser.ts
 * lists them). Only the form is read here. What a name stands for, how many
 * values a part takes and what comes of a loop is for expand/expand.ts.
 */
import { UNIT_KINDS } from "../../compile/pieces.js";
import { suggest } from "../../compile/names.js";
import { correction } from "../../diagnostics.js";
import type { Arg, DefStmt, EachStmt, IncludeStmt, Param, RepeatStmt, Stagger, UnitKind, UnitsStmt, UseStmt, Value } from "../ast.js";
import { STAGGER_FROM } from "../../expand/stagger.js";
import type { Token } from "../lexer.js";
import { isPunct, isWord } from "./cursor.js";
import { Elements } from "./elements.js";

/** The words that can follow the list of an `each`. */
const AFTER_ITEMS: ReadonlySet<string> = new Set(["stagger", "spread", "until"]);

export class Parts extends Elements {
  /** `( ITEM, ITEM, … )` after the name of a part, which may be left out, and so may what is in it. */
  private inList(what: string, item: () => void): void {
    if (!isPunct(this.tok, "(")) return;
    this.pos++;
    if (!isPunct(this.tok, ")")) {
      for (;;) {
        item();
        if (!isPunct(this.tok, ",")) break;
        this.pos++;
      }
    }
    this.close(what);
  }

  protected def(first: Token): DefStmt {
    this.pos++;
    this.live = true;
    const name = this.name('a name after "def"');
    const params: Param[] = [];
    this.inList('"," or ")"', () => {
      const param = this.name("the name of a value the part is given");
      const out: Param = { name: param.name, nameSpan: param.span };
      if (isPunct(this.tok, "=")) {
        this.pos++;
        out.default = this.inBrackets(`a value for "${param.name}"`);
      }
      params.push(out);
    });
    this.needColon(`":" and, under it, what "${name.name}" is made of`);
    return this.finish({ kind: "def", name: name.name, nameSpan: name.span, params, body: [], span: first.span }, first);
  }

  protected use(first: Token): UseStmt {
    this.pos++;
    this.live = true;
    const name = this.name('the name of a part after "use"');
    const stmt: UseStmt = { kind: "use", name: name.name, nameSpan: name.span, args: [], body: [], span: first.span };
    this.inList('"," or ")"', () => {
      const t = this.tok;
      const arg: Arg = { value: { kind: "lost", span: t.span } };
      if (t.kind === "ident" && isPunct(this.peek(1), "=")) {
        const by = this.name("the name of a value");
        this.pos++;
        arg.name = by.name;
        arg.nameSpan = by.span;
      } else if (stmt.args.at(-1)?.name !== undefined) this.fail(t.span, "after a value that is given by name, the others are given by name too");
      arg.value = this.inBrackets(arg.name === undefined ? "a value" : `a value for "${arg.name}"`);
      stmt.args.push(arg);
    });
    while (this.when(stmt));
    this.blockColon();
    return this.finish(stmt, first);
  }

  protected repeat(first: Token): RepeatStmt {
    this.pos++;
    this.live = true;
    const t = this.tok;
    const stmt: RepeatStmt = { kind: "repeat", count: { kind: "lost", span: t.span }, body: [], span: first.span };
    if (t.kind === "size") {
      this.pos++;
      stmt.count = { kind: "size", w: t.w, h: t.h, span: t.span };
    } else stmt.count = this.scalar("how many copies to make: a number, or COLUMNSxROWS");
    for (;;) {
      const word = this.tok;
      if (isWord(word, "as")) {
        this.once(word, stmt.as);
        this.pos++;
        const name = this.name('a name after "as"');
        stmt.as = name.name;
        stmt.asSpan = name.span;
      } else if (!this.staggered(stmt) && !this.when(stmt)) break;
    }
    this.needColon('":" and, under it, what to repeat');
    return this.finish(stmt, first);
  }

  /** Takes `stagger D` or `spread D`, with `from WORD`. False when there is neither here. */
  protected staggered(stmt: { stagger?: Stagger }, one = "copy"): boolean {
    const t = this.tok;
    if (!isWord(t, "stagger") && !isWord(t, "spread")) return false;
    if (stmt.stagger !== undefined) {
      this.once(t, stmt.stagger.total === isWord(t, "spread") ? stmt.stagger : undefined);
      this.fail(t.span, `"stagger" is from one ${one} to the next, and "spread" from the first to the last: write one of the two`);
    }
    this.pos++;
    stmt.stagger = { total: isWord(t, "spread"), by: this.scalar(isWord(t, "spread") ? `how much later the last ${one} starts than the first` : `how much later each ${one} starts than the one before`), span: t.span };
    if (isWord(this.tok, "from")) {
      this.pos++;
      stmt.stagger.from = this.nameValue(`which ${one} goes first after "from": ${STAGGER_FROM.join(", ")}`);
    }
    return true;
  }

  protected each(first: Token): EachStmt {
    this.pos++;
    this.live = true;
    const stmt: EachStmt = { kind: "each", names: [], nameSpans: [], items: [], body: [], span: first.span };
    for (;;) {
      const name = this.name('a name after "each"');
      stmt.names.push(name.name);
      stmt.nameSpans.push(name.span);
      if (!isPunct(this.tok, ",")) break;
      this.pos++;
    }
    if (!isWord(this.tok, "in")) this.expected('"in" and a list, as in: each word in "one", "two":');
    this.pos++;
    for (;;) {
      const item = this.tuple("an item of the list", AFTER_ITEMS);
      this.checkItem(stmt.names, item);
      stmt.items.push(item);
      if (!isPunct(this.tok, ",")) break;
      this.pos++;
    }
    while (this.staggered(stmt) || this.when(stmt));
    this.needColon('":" and, under it, what to draw for each item');
    return this.finish(stmt, first);
  }

  /**
   * Whether an `each` is one for the letters, words or lines of a text or the parts of a drawing, and not a loop, which
   * goes on with a list. In those there are no loops, so there every one is. Elsewhere it is only one when it goes on as
   * such a line does.
   */
  protected takesApart(within: boolean): boolean {
    const [name, next] = [this.peek(1), this.peek(2)];
    if (isWord(next, "in") || isPunct(next, ",")) return false;
    return within || ([...UNIT_KINDS, "path"].some((by) => isWord(name, by)) && (isPunct(next, ":") || isWord(next, "stagger") || isWord(next, "spread") || isWord(next, "at") || this.endsLine(2)));
  }

  /** What a text or a drawing is taken apart by, one of `kinds`. */
  protected unitKind<K extends UnitsStmt["by"]>(kinds: readonly K[], what: string): K {
    const t = this.tok;
    const by = kinds.find((kind) => isWord(t, kind));
    if (by === undefined) {
      if (t.kind !== "ident") return this.expected(what);
      const is = kinds.some((kind) => kind === "letter") ? 'a text is taken apart by "letter", "word" or "line"' : 'a drawing is taken apart by "path"';
      return this.fail(t.span, `${is}, not by "${t.name}"`, "E110", correction(t.span, suggest(t.name, kinds)));
    }
    this.pos++;
    return by;
  }

  /** `within` is what the line stands in; null where that is not known, as in a style. */
  protected units(first: Token, within: "text" | "svg" | null): UnitsStmt {
    this.pos++;
    this.live = true;
    const by = within === "svg" ? this.unitKind(["path"], '"path" after "each", as in: each path stagger 2f:')
      : this.unitKind<UnitsStmt["by"]>(within === "text" ? UNIT_KINDS : [...UNIT_KINDS, "path"], '"letter", "word" or "line" after "each", as in: each letter stagger 2f:');
    const stmt: UnitsStmt = { kind: "units", by, body: [], span: first.span };
    for (;;) {
      const word = this.tok;
      if (isWord(word, "for") || isWord(word, "until")) this.fail(word.span, `each ${by} is there as long as the ${by === "path" ? "drawing" : "text"}: "${word.text}" goes with the ${by === "path" ? "drawing" : "text"} itself`);
      if (isWord(word, "at")) {
        this.once(word, stmt.at);
        this.pos++;
        stmt.at = this.time('a time after "at"');
      } else if (!this.staggered(stmt, by)) break;
    }
    this.needColon(`":" and, under it, what each ${by} does`);
    return this.finish(stmt, first);
  }

  private checkItem(names: readonly string[], item: readonly Value[]): void {
    if (item.length === names.length) return;
    const has = `${item.length} value${item.length === 1 ? "" : "s"}`;
    this.fail(item[0]!.span, names.length === 1
      ? `an item has one value, for "${names[0]}", and this one has ${has}: items are separated with ","`
      : `an item has ${names.length} values, one for each of ${names.map((n) => `"${n}"`).join(", ")}, and this one has ${has}`);
  }

  protected include(first: Token): IncludeStmt {
    this.pos++;
    this.live = true;
    return this.finish({ kind: "include", path: this.string("the path of a file in quotes"), span: first.span }, first);
  }
}
