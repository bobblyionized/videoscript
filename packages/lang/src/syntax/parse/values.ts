/**
 * The values of the language, as they are written: numbers, strings, names,
 * colours, gradients, musical positions, points in time, and several of these
 * in a row.
 *
 * Built on expressions.ts, as one of the classes that make up the parser (parser.ts
 * lists them). Each method reads one thing from the current token on, or
 * reports what it expected there and abandons the line.
 */
import type { ColorLike, ExprValue, IdentValue, PaintValue, Scalar, Span, StrValue, TimeExpr, Value } from "../ast.js";
import type { IdentToken, Token } from "../lexer.js";
import { isPunct, join } from "./cursor.js";
import { Expressions, RESERVED, isHexColor, num, unsigned } from "./expressions.js";

const ident = (t: IdentToken): IdentValue => ({ kind: "ident", name: t.name, span: t.span });

/** The value as one that has to be worked out, for a place where a plain one of its kind cannot stand: what it says there is for a later stage to find wrong. */
const asExpr = (v: Value): ExprValue => (v.kind === "expr" ? v : { kind: "expr", node: v, span: v.span });

export class Values extends Expressions {
  /**
   * One or more values in a row: `50% 42%`. Stops at the first token that
   * cannot be a value, and at one of the words `ends`, which go on with the line.
   * Those are not reserved: in the first place such a word is still a name.
   */
  protected tuple(what: string, ends?: ReadonlySet<string>): Value[] {
    const values: Value[] = [];
    for (;;) {
      const t = this.tok;
      if (t.kind === "ident" && values.length > 0 && ends?.has(t.name) && !this.computes()) break;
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

  protected startsValue(t: Token): boolean {
    switch (t.kind) {
      case "num": case "str": case "size": case "fps": case "mpos": case "hash": case "var":
        return true;
      case "ident":
        return !RESERVED.has(t.name);
      case "punct":
        // A "-" that stands alone is an operator with nothing before it, which `value` says.
        return t.text === "(" || t.text === "-";
      default:
        return false;
    }
  }

  protected value(what: string): Value {
    const from = this.pos;
    const value = this.plainValue(what);
    this.noOperator(from);
    return value;
  }

  private plainValue(what: string): Value {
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
        if (this.computes()) return this.computed(what);
        this.pos++;
        return ident(t);
      case "var":
        return this.computed(what);
      case "punct":
        if (t.text === "(") return this.computed(what);
        if (t.text === "-") return this.freeOperator(this.pos);
    }
    return this.expected(what);
  }

  /** A solid colour: hex, a name, or something that comes to one. */
  protected color(what: string): ColorLike {
    const t = this.tok;
    if (t.kind === "hash") return this.hexColor(t);
    if (this.computes()) {
      const v = this.computed(what);
      return v.kind === "color" || v.kind === "ident" ? v : asExpr(v);
    }
    return this.nameValue(what);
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

  /** A number, or something that stands for one: a name or a calculation. */
  protected scalar(what: string): Scalar {
    const from = this.pos;
    const value = this.plainScalar(what);
    this.noOperator(from);
    return value;
  }

  private plainScalar(what: string): Scalar {
    const t = this.tok;
    if (this.computes()) {
      const v = this.computed(what);
      return v.kind === "num" || v.kind === "ident" ? v : asExpr(v);
    }
    if (isPunct(t, "-")) return this.freeOperator(this.pos);
    if (t.kind !== "num") return this.nameValue(what);
    this.pos++;
    return num(t);
  }

  /** The same between brackets that are open already, where a calculation needs none of its own. */
  protected scalarInBrackets(what: string): Scalar {
    const v = this.inBrackets(what);
    return v.kind === "num" || v.kind === "ident" ? v : asExpr(v);
  }

  protected string(what: string): StrValue {
    const t = this.tok;
    if (t.kind !== "str") return this.expected(what);
    this.pos++;
    return { kind: "str", value: t.value, span: t.span };
  }

  /** A string, or something that stands for one: a name or a calculation. */
  protected words(what: string): StrValue | IdentValue | ExprValue {
    const from = this.pos;
    const t = this.tok;
    if (this.computes()) {
      const v = this.computed(what);
      return v.kind === "str" || v.kind === "ident" ? v : asExpr(v);
    }
    const value = t.kind === "str" ? this.string(what) : this.nameValue(what);
    this.noOperator(from);
    return value;
  }

  /** A name being declared: one word, no dots (a dot reads as `scene.start`), not a clause keyword. */
  protected name(what: string): { name: string; span: Span } {
    const t = this.tok;
    if (t.kind !== "ident") return this.expected(what);
    if (RESERVED.has(t.name)) this.fail(t.span, `"${t.name}" is a keyword and cannot be used as a name`);
    if (t.name.includes(".")) this.fail(t.span, `a name cannot contain a dot: "${t.name}"`);
    this.pos++;
    return { name: t.name, span: t.span };
  }

  /** A name being used where only a name will do. */
  protected nameValue(what: string): IdentValue {
    const t = this.tok;
    if (t.kind !== "ident" || RESERVED.has(t.name)) return this.expected(what);
    this.pos++;
    return ident(t);
  }

  /** A point in time: a time, a position, a name, a calculation, `<` or `>`, then an optional `+DUR` or `-DUR`. */
  protected time(what: string): TimeExpr {
    const from = this.pos;
    const t = this.tok;
    let base: TimeExpr["base"];
    if (this.computes()) {
      const v = this.computed(what);
      base = v.kind === "num" || v.kind === "ident" || v.kind === "mpos" ? v : asExpr(v);
      this.pos--; // stepped over below, as the others are
    } else if (t.kind === "num") base = num(t);
    else if (t.kind === "mpos") base = t.sixteenth === undefined
      ? { kind: "mpos", bar: t.bar, beat: t.beat, span: t.span }
      : { kind: "mpos", bar: t.bar, beat: t.beat, sixteenth: t.sixteenth, span: t.span };
    else if (t.kind === "ident" && !RESERVED.has(t.name)) base = ident(t);
    else if (isPunct(t, "<") || isPunct(t, ">")) base = { kind: "beside", edge: isPunct(t, "<") ? "start" : "end", span: t.span };
    else return this.expected(what);
    this.pos++;
    const expr: TimeExpr = { base, offsets: [], span: t.span };
    const op = this.tok;
    if (op.kind === "num" && op.sign !== "") {
      // "end-6f" is lexed as "end" and the number "-6f": the sign is the operator.
      this.pos++;
      expr.offsets.push({ sign: op.sign, value: unsigned(op) });
    } else if (op.kind === "punct" && (op.text === "+" || op.text === "-")) {
      this.pos++;
      expr.offsets.push({ sign: op.text, value: this.plainScalar(`a duration after "${op.text}"`) });
    }
    // One amount can be added without brackets. More than that is a calculation.
    this.noOperator(from, true);
    expr.span = join(t.span, this.prevSpan());
    return expr;
  }
}
