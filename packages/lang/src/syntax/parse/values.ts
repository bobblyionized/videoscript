/**
 * The values of the language, as they are written: numbers, strings, names,
 * colours, gradients, musical positions, points in time, and several of these
 * in a row.
 *
 * Built on cursor.ts, as one of the classes that make up the parser (parser.ts
 * lists them). Each method reads one thing from the current token on, or
 * reports what it expected there and abandons the line.
 */
import type { ColorValue, IdentValue, NumValue, PaintValue, Scalar, Span, StrValue, TimeExpr, Value } from "../ast.js";
import type { HashToken, IdentToken, NumToken, Token } from "../lexer.js";
import { Cursor, isPunct, join } from "./cursor.js";

/** Words that introduce a clause and so can never be read as a value or used as a name. */
export const RESERVED: ReadonlySet<string> = new Set(["at", "for", "over", "ease"]);

const isHexColor = (digits: string): boolean => /^[0-9a-fA-F]+$/.test(digits) && (digits.length === 3 || digits.length === 6 || digits.length === 8);
const num = (t: NumToken): NumValue => ({ kind: "num", value: t.value, unit: t.unit, span: t.span });
const ident = (t: IdentToken): IdentValue => ({ kind: "ident", name: t.name, span: t.span });

export class Values extends Cursor {
  /**
   * One or more values in a row: `50% 42%`. Stops at the first token that cannot be a value. `colors` is how many
   * colours may stand at the end of them, for a property whose last values are colours.
   */
  protected tuple(what: string, colors = 0): Value[] {
    const values: Value[] = [];
    for (;;) {
      const t = this.tok;
      if (t.kind === "hash" && values.length > 0) {
        // After a complete value, a `#word` that ends the line is the statement's ID, not one more colour: unless a
        // colour is what is still to come, as in `glow 40px #ffcc00`.
        const awaited = isHexColor(t.name) && values.filter((v) => v.kind !== "num").length < colors;
        if (this.endsLine(1) && !awaited) break;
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

  protected value(what: string): Value {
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
  protected color(what: string): ColorValue | IdentValue {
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
  protected scalar(what: string): Scalar {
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

  protected string(what: string): StrValue {
    const t = this.tok;
    if (t.kind !== "str") return this.expected(what);
    this.pos++;
    return { kind: "str", value: t.value, span: t.span };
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

  /** A point in time: a time, a position or a name, then an optional `+DUR` or `-DUR`. */
  protected time(what: string): TimeExpr {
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
