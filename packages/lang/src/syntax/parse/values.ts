/**
 * The values of the language, as they are written: numbers, strings, names,
 * colours, gradients, patterns, musical positions, points in time, and several of these
 * in a row.
 *
 * Built on expressions.ts, as one of the classes that make up the parser (parser.ts
 * lists them). Each method reads one thing from the current token on, or
 * reports what it expected there and abandons the line.
 */
import type { ColorLike, ExprNode, ExprValue, IdentValue, PaintValue, Scalar, Span, StrValue, TimeExpr, Value } from "../ast.js";
import type { IdentToken, Token } from "../lexer.js";
import { PATTERNS, isPattern, patternExample, type PatternKind } from "../../compile/patterns.js";
import { isPunct, join } from "./cursor.js";
import { Expressions, RESERVED, isHexColor, num, unsigned } from "./expressions.js";

const ident = (t: IdentToken): IdentValue => ({ kind: "ident", name: t.name, span: t.span });

/** What is wrong with a gradient of fewer than two colours. */
export const fewColours = (paint: "linear" | "radial" | "map"): string =>
  paint === "map" ? 'a gradientmap needs at least two colours, with a "," between them, as in "gradientmap red, blue"' : `${paint}() needs at least two colours`;

/** What is wrong with a pattern that has more or fewer colours than it takes. */
const otherColours = (paint: PatternKind): string =>
  `${paint}() takes ${PATTERNS[paint].colors === 1 ? "one colour" : "two colours, the ground and the marks on it"}, as in "${patternExample(paint)}"`;

/** The value as one that has to be worked out, for a place where a plain one of its kind cannot stand: what it says there is for a later stage to find wrong. */
const asExpr = (v: Value): ExprValue => (v.kind === "expr" ? v : { kind: "expr", node: v, span: v.span });

/** The colours that a row of values may end with: from which place on one can stand, and how many of them. */
export interface LastColors {
  from: number;
  most: number;
}

/** Whether a value may turn out to be a colour. A name can stand for one, and so can what a loop gives. */
function mayBeColor(n: ExprNode): boolean {
  if (!("op" in n)) return n.kind === "expr" ? mayBeColor(n.node) : n.kind !== "num";
  if (n.op !== "call") return false;
  // What these two come to is one of the values after the first.
  if (n.name === "pick" || n.name === "if") return n.args.slice(1).some(mayBeColor);
  return n.name === "mix" || n.name === "alpha";
}

/** Whether another colour may follow these values. */
const awaits = (colors: LastColors | undefined, values: readonly Value[]): boolean =>
  colors !== undefined && values.length >= colors.from && values.slice(colors.from).filter(mayBeColor).length < colors.most;

export class Values extends Expressions {
  /**
   * One or more values in a row: `50% 42%`. Stops at the first token that
   * cannot be a value, and at one of the words `ends`, which go on with the line.
   * Those are not reserved: in the first place such a word is still a name.
   * `colors` is for a property whose last values are colours.
   */
  protected tuple(what: string, ends?: ReadonlySet<string>, colors?: LastColors): Value[] {
    const values: Value[] = [];
    for (;;) {
      const t = this.tok;
      if (t.kind === "ident" && values.length > 0 && ends?.has(t.name) && !this.computes()) break;
      if (t.kind === "hash" && values.length > 0) {
        // After a complete value, a `#word` that ends the line is the statement's ID, not one more colour: unless a
        // colour is what is still to come, as in `glow 40px #ffcc00`.
        if (this.endsLine(1) && !(isHexColor(t.name) && awaits(colors, values))) break;
        if (!isHexColor(t.name)) this.strayHash(t, false);
      }
      if (!this.startsValue(t)) break;
      const value = this.value(what);
      if (values.length === 1 && values[0]!.kind === "ident" && value.kind === "num" && t.kind === "num" && t.sign === "+") value.plus = true;
      values.push(value);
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
        if ((t.name === "linear" || t.name === "radial") && isPunct(this.peek(1), "(")) return this.paint(t, t.name);
        // Their names are words that something else may have as well: `halftone dots (2 * 8deg)`.
        if (isPattern(t.name) && this.isCall(t)) return this.paint(t, t.name);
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

  /** `linear(C1 [PLACE], …, ANGLE)`, `radial(C1 [PLACE], …, NAME=VALUE, …)` or a pattern, `rings(C1, C2, NAME=VALUE, …)`, from the name on. */
  private paint(fn: IdentToken, paint: "linear" | "radial" | PatternKind): PaintValue {
    this.pos += 2; // the name and "("
    const value: PaintValue = { kind: "paint", paint, stops: [], span: fn.span };
    const places: (Scalar | null)[] = [];
    for (;;) {
      if (this.tok.kind === "ident" && isPunct(this.peek(1), "=")) this.namedValue(value);
      else if (isPattern(paint)) this.colorOfPattern(value, paint);
      else this.stop(value, places);
      if (isPunct(this.tok, ")")) {
        this.pos++;
        break;
      }
      if (!isPunct(this.tok, ",")) this.expected('"," or ")"');
      this.pos++;
    }
    if (places.some((p) => p !== null)) value.places = places;
    value.span = join(fn.span, this.prevSpan());
    if (isPattern(paint)) {
      if (value.stops.length !== PATTERNS[paint].colors) this.fail(value.span, otherColours(paint));
    } else if (value.stops.length < 2) this.fail(value.span, fewColours(paint));
    return value;
  }

  /** One of the colours of a pattern, which stand before everything that has a name. */
  private colorOfPattern(value: PaintValue, paint: PatternKind): void {
    const from = this.pos;
    if (value.values !== undefined) this.fail(this.tok.span, `the colours of ${paint}() come before what has a name`);
    const v = this.inBrackets("a colour");
    if (v.kind === "num") this.fail(v.span, `a number in ${paint}() has its name in front of it, as in "${patternExample(paint)}"`);
    if (v.kind === "paint") this.fail(v.span, `${paint}() takes colours, not ${isPattern(v.paint) ? "a pattern" : "a gradient"}`, "E204");
    if (v.kind !== "color" && v.kind !== "ident" && v.kind !== "expr") {
      this.pos = from;
      this.expected("a colour");
    }
    value.stops.push(v);
    if (this.startsValue(this.tok)) this.fail(this.tok.span, `the colours of ${paint}() have no places, and there is a "," between them, as in "${patternExample(paint)}"`);
  }

  /** A colour and where it is; or the angle, which is the last thing in a `linear`. Neither needs brackets of its own when it is worked out. */
  private stop(value: PaintValue, places: (Scalar | null)[]): void {
    const { paint } = value;
    const from = this.pos;
    if (value.values !== undefined) this.fail(this.tok.span, `the colours of ${paint}() come before what has a name`);
    const v = this.inBrackets("a colour");
    if (v.kind === "num") {
      if (paint === "radial") this.fail(v.span, "radial() has no angle: after its colours come x, y and r, as in radial(white, black, x=30%, y=20%, r=80%)");
      if (!isPunct(this.tok, ")")) {
        this.fail(v.span, v.unit === "%" ? 'the place of a colour goes right behind it, as in "red 40%"' : "the angle of linear() goes last, after the colours");
      }
      if (v.unit !== "" && v.unit !== "deg") this.fail(v.span, `the angle of linear() is in degrees, not "${v.unit}"`, "E204");
      value.angle = v.value;
      return;
    }
    if (v.kind === "paint") this.fail(v.span, `a stop of ${paint}() is a colour, not ${isPattern(v.paint) ? "a pattern" : "a gradient"}`, "E204");
    if (v.kind !== "color" && v.kind !== "ident" && v.kind !== "expr") {
      this.pos = from;
      this.expected("a colour");
    }
    value.stops.push(v);
    if (!this.startsValue(this.tok)) {
      places.push(null);
      return;
    }
    const place = this.inBrackets("where the colour is, as a percent");
    if (place.kind !== "num" && place.kind !== "ident" && place.kind !== "expr") this.fail(place.span, `the colours of ${paint}() are separated with ",", and what stands behind one is its place, as in "red 40%"`);
    places.push(place);
  }

  /**
   * The colours of a `gradientmap`, `C1 [AT], C2 [AT], …`: a gradient without a name and brackets. The words `ends` go on
   * with the line. A place is a value as it stands outside brackets, so a calculation needs its own.
   */
  protected map(ends: ReadonlySet<string>): Value {
    const first = this.tok;
    const value: PaintValue = { kind: "paint", paint: "map", stops: [], span: first.span };
    const places: (Scalar | null)[] = [];
    const commas = 'the colours of a gradientmap are separated with ",", and what stands behind one is its place, as in "gradientmap red, blue 40%, black"';
    for (;;) {
      const color = this.value("a colour");
      if (color.kind === "paint") this.fail(color.span, `a gradientmap takes colours, not ${isPattern(color.paint) ? "a pattern" : "a gradient"}: write them one after the other, as in "gradientmap red, blue"`, "E204");
      if (color.kind !== "color" && color.kind !== "ident" && color.kind !== "expr") this.fail(color.span, `expected a colour: ${commas}`);
      value.stops.push(color);
      const t = this.tok;
      // A name or a word that ends the line, and a `#name` there, which is the ID of the statement.
      if (!this.startsValue(t) || (t.kind === "ident" && ends.has(t.name) && !this.computes()) || (t.kind === "hash" && this.endsLine(1))) places.push(null);
      else {
        const place = this.value("where the colour is, as a percent");
        if (place.kind !== "num" && place.kind !== "ident" && place.kind !== "expr") this.fail(place.span, commas);
        places.push(place);
      }
      if (!isPunct(this.tok, ",")) break;
      this.pos++;
    }
    // `gradientmap none` is the same word as after every effect.
    if (value.stops.length === 1 && places[0] === null && value.stops[0]!.kind === "ident" && value.stops[0]!.name === "none") return value.stops[0]!;
    if (places.some((p) => p !== null)) value.places = places;
    value.span = join(first.span, this.prevSpan());
    if (value.stops.length < 2) this.fail(value.span, fewColours("map"));
    return value;
  }

  private namedValue(value: PaintValue): void {
    const { name, span } = this.name("the name of a value");
    if (value.paint === "linear") this.fail(span, `"${name}" does not belong to linear(), which has an angle at its end and nothing with a name`);
    if (value.values?.some((v) => v.name === name)) this.fail(span, `"${name}" is given twice`);
    this.pos++; // the "="
    (value.values ??= []).push({ name, nameSpan: span, value: this.scalarInBrackets(`a value for "${name}"`) });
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
