/**
 * Calculations, as they are written: `(50% + 120px)`, `rand(-40px, 40px)`, `$i`.
 *
 * Built on cursor.ts, as one of the classes that make up the parser (parser.ts
 * lists them). What stands between the operators is a value like any other, so
 * this and values.ts need each other: `value` is declared here and written
 * there.
 *
 * An operator is read inside brackets only, a function's own included, so that
 * `pos 10px -5px` stays two values. Inside them a number with a sign after a
 * complete term is a subtraction or an addition: `(10px -5px)` is one sum.
 */
import type { ColorValue, ExprNode, NumValue, Operator, Value } from "../ast.js";
import type { HashToken, IdentToken, NumToken, Token } from "../lexer.js";
import { suggest } from "../../compile/names.js";
import { PATTERN_KINDS, isPattern } from "../../compile/patterns.js";
import { ELEMENT_KINDS, PIN_POINTS } from "../../compile/properties.js";
import { correction } from "../../diagnostics.js";
import { Cursor, isPunct, join } from "./cursor.js";

/** Words that introduce a clause and so can never be read as a value or used as a name. */
export const RESERVED: ReadonlySet<string> = new Set(["at", "for", "over", "ease"]);

/** Every function of the language. The parser needs the names in one place only, to tell a function from two values with a space between them; what each does is in expand/functions.ts. */
export const FUNCTION_NAMES = ["min", "max", "clamp", "abs", "round", "floor", "ceil", "mod", "sin", "cos", "if", "mix", "pick", "rand", "pad", "alpha"] as const;

/** Everything that is written with a bracket behind its name: the functions, and the gradients and patterns, which are values. */
export const CALLED: readonly string[] = [...FUNCTION_NAMES, "linear", "radial", ...PATTERN_KINDS];
/** Whether a name with a bracket behind it is that of a paint. */
const isPaint = (name: string): boolean => name === "linear" || name === "radial" || isPattern(name);

/** How many brackets may stand inside each other, and how many operators, functions and brackets one line may hold. What reads the tree recurses, and must not run out of stack. */
const MAX_NESTING = 32;
const MAX_PARTS = 1000;

const COMPARISONS: ReadonlySet<string> = new Set(["<", ">", "<=", ">=", "==", "!="]);
const OPERATORS: ReadonlySet<string> = new Set(["+", "-", "*", "/", ...COMPARISONS]);

export const isHexColor = (digits: string): boolean => /^[0-9a-fA-F]+$/.test(digits) && (digits.length === 3 || digits.length === 6 || digits.length === 8);
export const num = (t: NumToken): NumValue => ({ kind: "num", value: t.value, unit: t.unit, span: t.span });
/** `-6f` where the sign is an operator: the number it is put in front of. */
export const unsigned = (t: NumToken): NumValue => ({ kind: "num", value: Math.abs(t.value), unit: t.unit, span: { ...t.span, col: t.span.col + 1 } });

const isOperator = (t: Token): boolean => t.kind === "punct" && OPERATORS.has(t.text);
/** A calculation of one value and nothing else is that value. */
const isValue = (node: ExprNode): node is Value => "kind" in node && node.kind !== "var";

/** The words that begin a line whose ID is that of an element, or of all that is made of what is under it. */
const NAMING: ReadonlySet<string> = new Set([...ELEMENT_KINDS, "repeat", "each", "use"]);

export abstract class Expressions extends Cursor {
  /** Whether something in the file has to be worked out before it can be compiled. */
  protected live = false;
  /** How many brackets are open, and how much the line holds so far. Both start again with each line, as a line that is abandoned closes nothing. */
  private nesting = 0;
  private parts = 0;
  private countedLine = 0;

  protected abstract value(what: string): Value;

  /** True when the value at the cursor has to be worked out: brackets, a function or a variable. A gradient or a pattern is written like a function and is a value. */
  protected computes(): boolean {
    const t = this.tok;
    return t.kind === "var" || isPunct(t, "(") || (t.kind === "ident" && this.isCall(t));
  }

  /** A name with its bracket right behind it. With a space between them they are two values: `pos lift (2px + 3px)`. */
  protected isCall(t: IdentToken): boolean {
    const next = this.peek(1);
    return isPunct(next, "(") && next.span.col === t.span.endCol && !RESERVED.has(t.name);
  }

  /** The value at the cursor, which `computes`. Brackets around one plain value say nothing, and leave it as it is. */
  protected computed(what: string): Value {
    const first = this.tok;
    this.enter(first);
    const node = this.primary(what);
    this.leave();
    if (isValue(node)) return node;
    this.live = true;
    return { kind: "expr", node, span: join(first.span, this.prevSpan()) };
  }

  /** The value at the cursor, between brackets that are open already: those of a part. Operators are read. */
  protected inBrackets(what: string): Value {
    const first = this.tok;
    this.enter(first);
    const node = this.comparison(what);
    this.leave();
    if (isValue(node)) return node;
    this.live = true;
    return { kind: "expr", node, span: join(first.span, this.prevSpan()) };
  }

  // ---- the grammar, loosest first ----

  /** `SUM [< > <= >= == != SUM]`. */
  private comparison(what: string): ExprNode {
    const a = this.sum(what);
    const t = this.tok;
    if (isPunct(t, "=")) {
      this.fail(t.span, 'to ask whether two things are the same, write "=="', "E110", { suggestion: "==", fix: { ...t.span, text: "==" } });
    }
    if (t.kind !== "punct" || !COMPARISONS.has(t.text)) return a;
    this.count(t);
    this.pos++;
    const b = this.sum(`a value after "${t.text}"`);
    if (this.tok.kind === "punct" && COMPARISONS.has(this.tok.text)) this.fail(this.tok.span, "one comparison cannot follow another: put the first in brackets of its own");
    return { op: t.text as Operator, a, b };
  }

  private sum(what: string): ExprNode {
    let a = this.product(what);
    for (;;) {
      const t = this.tok;
      if (t.kind === "num" && t.sign !== "") {
        this.count(t);
        this.pos++;
        a = { op: t.sign, a, b: this.factors(unsigned(t)) };
      } else if (isPunct(t, "+") || isPunct(t, "-")) {
        this.count(t);
        this.pos++;
        a = { op: t.text as Operator, a, b: this.product(`a value after "${t.text}"`) };
      } else return a;
    }
  }

  private product(what: string): ExprNode {
    return this.factors(this.factor(what));
  }

  /** The rest of a product whose first factor has been read. */
  private factors(first: ExprNode): ExprNode {
    let a = first;
    for (;;) {
      const t = this.tok;
      if (!isPunct(t, "*") && !isPunct(t, "/")) return a;
      this.count(t);
      this.pos++;
      a = { op: t.text as Operator, a, b: this.factor(`a value after "${t.text}"`) };
    }
  }

  private factor(what: string): ExprNode {
    let minus = 0;
    for (; isPunct(this.tok, "-"); this.pos++, minus++) this.count(this.tok);
    let node = this.primary(minus > 0 ? 'a value after "-"' : what);
    for (; minus > 0; minus--) {
      // A number carries its own sign, so that it is one value however it is written.
      node = "kind" in node && node.kind === "num" ? { ...node, value: node.value === 0 ? 0 : -node.value } : { op: "neg", a: node };
    }
    return node;
  }

  private primary(what: string): ExprNode {
    const t = this.tok;
    if (t.kind === "var") {
      this.pos++;
      return { kind: "var", name: t.name, span: t.span };
    }
    if (isPunct(t, "(")) {
      this.enter(t);
      this.pos++;
      const node = this.comparison("a value");
      if (isPunct(this.tok, ",")) this.looseComma();
      this.close();
      this.leave();
      return node;
    }
    if (t.kind === "ident" && this.isCall(t) && !isPaint(t.name)) return this.call(t);
    // A paint reads its colours through here again, and so do they.
    this.enter(t);
    const value = this.value(what);
    this.leave();
    return value;
  }

  /** `NAME(A, B, …)`. Which functions there are, and what they take, is not the parser's to know. */
  private call(name: IdentToken): ExprNode {
    this.enter(name);
    this.pos += 2;
    const args: ExprNode[] = [];
    if (!isPunct(this.tok, ")")) {
      for (;;) {
        // Only a paint has values with names. Of what looks like one it is the name in front that is wrong.
        if (this.tok.kind === "ident" && isPunct(this.peek(1), "=") && !CALLED.includes(name.name)) {
          this.fail(name.span, `there is no function "${name.name}"`, "E201", correction(name.span, suggest(name.name, CALLED)));
        }
        args.push(this.comparison("a value"));
        if (!isPunct(this.tok, ",")) break;
        this.pos++;
      }
    }
    this.close(args.length > 0 ? '"," or ")"' : '")"');
    this.leave();
    return { op: "call", name: name.name, args, span: name.span };
  }

  protected close(what = '")"'): void {
    if (!isPunct(this.tok, ")")) this.expected(what);
    this.pos++;
  }

  /** A comma in brackets that are no function's: most often there is one, with a space before its bracket. */
  private looseComma(): never {
    let open = this.pos;
    for (let depth = 0; ; ) {
      open--;
      const t = this.tokens[open]!;
      if (isPunct(t, ")")) depth++;
      else if (isPunct(t, "(") && depth-- === 0) break;
    }
    const bracket = this.tokens[open]!;
    const name = this.tokens[open - 1];
    const comma = this.tok;
    if (name?.kind !== "ident" || name.span.line !== bracket.span.line || !CALLED.includes(name.name)) return this.fail(comma.span, 'a "," goes between the values of a function, such as max(1px, 2px): brackets on their own hold one value');
    const gap = { line: name.span.line, col: name.span.endCol, endLine: name.span.line, endCol: bracket.span.col };
    return this.fail(comma.span, `the bracket of a function touches its name: write "${name.name}("`, "E110", { fix: { ...gap, text: "" } });
  }

  // ---- limits ----

  private newLine(t: Token): void {
    if (t.span.line === this.countedLine) return;
    this.countedLine = t.span.line;
    this.nesting = 0;
    this.parts = 0;
  }
  private count(t: Token): void {
    this.newLine(t);
    if (++this.parts > MAX_PARTS) this.fail(t.span, `this line has more than ${MAX_PARTS} calculations: give a part of it a name with "let"`, "E209");
  }
  private enter(t: Token): void {
    this.count(t);
    if (++this.nesting > MAX_NESTING) this.fail(t.span, `brackets can be nested ${MAX_NESTING} deep at most: give a part of the calculation a name with "let"`, "E209");
  }
  private leave(): void {
    this.nesting--;
  }

  // ---- operators outside brackets ----

  /**
   * Called after a value that began at token `from`: an operator here has no
   * brackets around it. It is reported with the fix that puts them around the
   * whole calculation, as far as it goes on. `signed` says whether a number with
   * a sign goes on with it too: in a time it does, and in a row of values it is
   * the next one.
   */
  protected noOperator(from: number, signed = false): void {
    const t = this.tok;
    if (!isOperator(t) && !(signed && t.kind === "num" && t.sign !== "")) return;
    this.newLine(t);
    if (this.nesting === 0) this.freeOperator(from, signed);
  }

  /** The same, when the cursor is known to be on the operator. */
  protected freeOperator(from: number, signed = false): never {
    const at = this.tok;
    const shown = at.kind === "num" ? at.sign : at.text;
    if (!signed) this.noCalculation(from);
    const end = this.calculationEnd(from, signed);
    const message = `"${shown}" is read inside brackets only`;
    if (end === null) return this.fail(at.span, `${message}: put them around the whole calculation, as in (2 * 3px)`);
    const text = `(${this.written(from, end)})`;
    const [first, last] = [this.tokens[from]!.span, this.tokens[end - 1]!.span];
    return this.fail(at.span, text.length > 60 ? `${message}: put them around the whole calculation` : `${message}: write ${text}`, "E110", {
      fix: { line: first.line, col: first.col, endLine: last.endLine, endCol: last.endCol, text },
    });
  }

  /** Reports what looks like a calculation and is something else that is written without one: a corner, or how far a place is from an element. */
  private noCalculation(from: number): void {
    const [first, sign, next] = this.tokens.slice(from, from + 3) as [Token, Token, Token?];
    if (first.kind !== "ident" || next === undefined || !(isPunct(sign, "-") || isPunct(sign, "+"))) return;
    const instead = (message: string, last: Token, text: string): never =>
      this.fail(sign.span, `${message}: ${text}`, "E110", { fix: { line: first.span.line, col: first.span.col, endLine: last.span.endLine, endCol: last.span.endCol, text } });
    if (next.kind === "ident" && Object.hasOwn(PIN_POINTS, first.name) && Object.hasOwn(PIN_POINTS, next.name)) instead("a corner is written in two words", next, `${first.name} ${next.name}`);
    if (next.kind !== "num" || !this.namesElement(first.name)) return;
    let text = first.name;
    let i = from + 1;
    for (; ; i++) {
      const [t, after] = [this.tokens[i]!, this.tokens[i + 1]];
      if (t.kind === "num") text += ` ${t.text}`;
      else if ((isPunct(t, "+") || isPunct(t, "-")) && after?.kind === "num" && after.sign === "") {
        text += ` ${t.text}${after.text}`;
        i++;
      } else break;
    }
    instead(`how far from "${first.name}" is written in numbers behind it, each with its sign right in front`, this.tokens[i - 1]!, text);
  }

  /** Whether an element of the file has this ID; also for one of its copies, words or parts, as in "card.2". Only what is wrong anyway asks for it. */
  private namesElement(name: string): boolean {
    let first: Token | undefined;
    const id = name.replace(/\.\d+$/, "");
    return this.tokens.some((t, i) => {
      if (t.kind === "ident" && first?.span.line !== t.span.line) first = t;
      return t.kind === "hash" && (t.name === name || t.name === id) && this.endsLine(i + 1 - this.pos) && first?.span.line === t.span.line && NAMING.has(first.text);
    });
  }

  /** The token after the calculation that begins at token `from`; null when it is not complete. */
  private calculationEnd(from: number, signed: boolean): number | null {
    let i = from;
    for (;;) {
      while (isPunct(this.tokens[i]!, "-")) i++;
      const end = this.termEnd(i);
      if (end === null) return null;
      i = end;
      for (let t = this.tokens[i]!; signed && t.kind === "num" && t.sign !== ""; t = this.tokens[i]!) i++;
      if (!isOperator(this.tokens[i]!)) return i;
      i++;
    }
  }

  /** The token after one term: a value, or a bracket with all that is in it. */
  private termEnd(i: number): number | null {
    const t = this.tokens[i]!;
    let open = i;
    if (t.kind === "ident") {
      if (RESERVED.has(t.name)) return null;
      const next = this.tokens[i + 1]!;
      if (!isPunct(next, "(") || next.span.col !== t.span.endCol) return i + 1;
      open = i + 1;
    } else if (t.kind === "num" || t.kind === "str" || t.kind === "var" || t.kind === "hash" || t.kind === "mpos") return i + 1;
    if (!isPunct(this.tokens[open]!, "(")) return null;
    for (let j = open, depth = 0; ; j++) {
      const k = this.tokens[j]!;
      if (k.span.line !== t.span.line || k.kind === "newline" || k.kind === "eof" || k.kind === "error") return null;
      if (isPunct(k, "(")) depth++;
      else if (isPunct(k, ")") && --depth === 0) return j + 1;
    }
  }

  /** Tokens as `vs fmt` would write them in brackets, or near enough: it is run over the line later, and this has to mean the same. */
  private written(from: number, end: number): string {
    let out = "";
    for (let i = from; i < end; i++) {
      const t = this.tokens[i]!;
      const before = this.tokens[i - 1];
      const operand = i > from && before !== undefined && (before.kind !== "punct" || before.text === ")");
      if (operand && isOperator(t)) out += ` ${t.text} `;
      else if (operand && t.kind === "num" && t.sign !== "") out += ` ${t.sign} ${t.text.slice(1)}`;
      else out += isPunct(t, ",") ? ", " : t.text;
    }
    return out;
  }

  /** A `#word` read as a colour. */
  protected hexColor(t: HashToken): ColorValue {
    if (!isHexColor(t.name) && this.namesElement(t.name)) {
      const { line, col } = t.span;
      this.fail(t.span, `"${t.text}" is an ID, and has its "#" only at the end of its own element's line: write ${t.name}`, "E110", { fix: { line, col, endLine: line, endCol: col + 1, text: "" } });
    }
    if (!isHexColor(t.name)) this.fail(t.span, `"${t.text}" is not a colour: write #rgb, #rrggbb or #rrggbbaa`);
    this.pos++;
    return { kind: "color", hex: t.name, span: t.span };
  }
}
