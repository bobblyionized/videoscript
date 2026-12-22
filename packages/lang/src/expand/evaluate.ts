/**
 * What a calculation comes to: a value like any other, with nothing left in it
 * to work out.
 *
 * Only what the script says is known here. How large the frame is, how long a
 * beat takes and what a palette colour looks like are the compiler's, so
 * `50% - 40px` stays a sum of two parts, `mix(ink, paper, 30%)` a mix of two
 * names, and `hit + 1b` a mark that is moved by a beat.
 */
import { plainNumber } from "../fmt.js";
import { suggest } from "../compile/names.js";
import { isPattern } from "../compile/patterns.js";
import { correction } from "../diagnostics.js";
import type { ColorLike, ExprNode, ExprValue, IdentValue, MposValue, NumValue, Operator, PaintValue, Scalar, Span, TimeExpr, Value, VarValue } from "../syntax/ast.js";
import type { Report } from "../syntax/lexer.js";
import { CALLED } from "../syntax/parse/expressions.js";
import { FUNCTIONS, between, isSolid } from "./functions.js";
import type { Random } from "./random.js";
import type { Scope } from "./scope.js";
import { NOWHERE, Problem, add, bare, comparable, isTime, named, partsOf, scale, sumOf, sumText } from "./sums.js";

/** The longest text a calculation may come to. Lets that join each other would double it with every line. */
const MAX_TEXT = 10_000;

/** A point in time inside a calculation: a mark, a scene's edge or a place in the music, and what is added to it. */
interface Point {
  kind: "point";
  base: IdentValue | MposValue;
  plus: NumValue;
}
type Result = Value | Point;

/**
 * Where the calculation stands. In a time, a name nobody here knows is a point
 * in time. A value given to a part, and an item of a list, may be a point or not:
 * there a name has to be known as one.
 */
type Where = "value" | "time" | "given";

/** A point in time as a value that can be handed on: the one calculation that is a result. */
const handed = ({ base, plus }: Point, span: Span): ExprValue => ({ kind: "expr", node: { op: "+", a: base, b: plus }, span });
const unhanded = ({ node }: ExprValue, span: Span): Point => {
  const { a, b } = node as { a: Point["base"]; b: NumValue };
  return { kind: "point", base: { ...a, span }, plus: { ...b, span } };
};

const nothing = (span: Span): NumValue => ({ kind: "num", value: 0, unit: "", span });
const isNumber = (v: Result): v is NumValue => v.kind === "num";

class Evaluator {
  constructor(
    private readonly scope: Scope,
    private readonly random: Random,
    private readonly where: Where,
  ) {}

  run(node: ExprNode): Result {
    if ("op" in node) {
      if (node.op === "call") return this.call(node.name, node.args, node.span);
      if (node.op === "neg") return this.turned(this.run(node.a));
      return this.apply(node.op, this.run(node.a), this.run(node.b));
    }
    switch (node.kind) {
      case "expr":
        return this.run(node.node);
      case "var":
        return this.variable(node);
      case "ident": {
        const v = this.scope.get(node.name);
        if (v === undefined) return node;
        return this.found(v, node.span);
      }
      case "paint":
        return this.paint(node);
      case "lost":
        throw new Lost();
      default:
        return node;
    }
  }

  /** The value of a name, at the place the name is. */
  private found(v: Value, span: Span): Result {
    if (v.kind === "lost") throw new Lost();
    return v.kind === "expr" ? unhanded(v, span) : placed(v, span);
  }

  /** What is asked for as a value by name, not as a point in time with something added. */
  value(node: ExprNode): Value {
    const v = this.run(node);
    if (v.kind !== "point") return v;
    throw new Problem(`a calculation with ${named(v.base)} in it is a point in time, which cannot stand here`);
  }

  /** A gradient or a pattern whose stops are colours, with its places and its values worked out. A let among them stays a name, as it does outside a calculation. */
  paint(p: PaintValue): PaintValue {
    const known = p.stops.every((s) => s.kind === "color") && (p.places ?? []).every((v) => v === null || v.kind === "num") && (p.values ?? []).every((v) => v.value.kind === "num");
    if (known) return p;
    const out: PaintValue = { ...p, stops: [] };
    const places: (Scalar | null)[] = [];
    p.stops.forEach((s, i) => {
      const v = this.part(s);
      const place = p.places?.[i] ?? null;
      if (isSolid(v)) {
        out.stops.push(v);
        places.push(place && this.numberOf(place, "the place of a stop"));
      } else if (v.kind === "num" && p.paint === "linear" && p.angle === undefined && place === null && i > 0 && i === p.stops.length - 1) {
        // What the last one stands for could not be seen before.
        if (partsOf(v).some(({ unit }) => unit !== "" && unit !== "deg")) throw new Problem(`the angle of linear() is in degrees, and this is ${sumText(v)}`, "E204", s.span);
        out.angle = v.value;
      } else throw new Problem(p.paint === "map" || isPattern(p.paint) ? `${p.paint === "map" ? "a gradientmap" : `${p.paint}()`} takes colours, and this is ${named(v)}` : `a stop of a gradient is a colour, not ${named(v)}`, "E204", s.span);
    });
    if (p.places !== undefined) out.places = places;
    if (p.values !== undefined) out.values = p.values.map((v) => ({ ...v, value: this.numberOf(v.value, `"${v.name}" of ${p.paint}()`) }));
    return out;
  }

  /** A part of a gradient: a colour or a number that is worked out here, or a name for the compiler. */
  private part(v: ColorLike | Scalar): Value {
    const given = v.kind === "ident" ? this.scope.given(v.name) : undefined;
    const found = v.kind === "expr" ? this.value(v) : given === undefined ? v : placed(given, v.span);
    if (found.kind === "lost") throw new Lost();
    return found;
  }

  private numberOf(v: Scalar, what: string): Scalar {
    const found = this.part(v);
    if (found.kind === "num") return placed(found, v.span) as NumValue;
    if (found.kind === "ident") return found;
    throw new Problem(`${what} is a number, not ${named(found)}`, "E204", v.span);
  }

  private variable(v: VarValue): Result {
    const name = `$${v.name}`;
    const found = this.scope.get(name);
    if (found !== undefined) return this.found(found, v.span);
    const given = this.scope.names().filter((n) => n.startsWith("$"));
    throw new Problem(given.length === 0 ? `"${name}" is given by a loop, and this line is in none` : `no loop around this line gives "${name}": there ${given.length === 1 ? "is" : "are"} ${given.join(", ")}`,
      "E201", v.span, correction(v.span, suggest(name, given)));
  }

  // ---- operators ----

  /** One side of an operator that takes numbers. */
  private number(v: Result, op: string): NumValue {
    if (isNumber(v)) return v;
    if (v.kind === "ident") throw this.noNumber(v, op);
    throw new Problem(v.kind === "point" ? `a point in time can be moved with "+" and "-", and nothing else is done with it` : `${op} takes numbers, and ${named(v)} is not one`);
  }

  /** What to say of a name where a number has to be. */
  private noNumber(v: IdentValue, op: string): Problem {
    const what = this.scope.what(v.name) ?? (v.name.includes(".") ? "a point in time" : undefined);
    if (what === undefined) return new Problem(`unknown name "${v.name}"`, "E201", v.span, correction(v.span, suggest(v.name, this.scope.names())));
    if (what !== "a mark" && what !== "a point in time") return new Problem(`"${v.name}" is ${what}, and ${op} takes numbers`);
    return new Problem(this.where !== "value"
      ? `"${v.name}" is ${what}: it can be moved with "+" and "-", and nothing else is done with it`
      : `"${v.name}" is ${what}, and what is worked out from one is a point in time too: give it a name with "mark", as in: mark later at ${v.name}+1s`);
  }

  private turned(v: Result): Result {
    return scale(this.number(v, '"-"'), -1);
  }

  private apply(op: Operator, a: Result, b: Result): Result {
    switch (op) {
      case "+":
      case "-": {
        if (a.kind === "str" || b.kind === "str") return this.joined(op, a, b);
        const point = this.point(a);
        if (point === null && this.point(b) !== null && op === "+") return this.apply(op, b, a);
        const y = this.number(b, `"${op}"`);
        if (point !== null) return { ...point, plus: this.moved(point, y, op) };
        return add(this.number(a, `"${op}"`), y, op === "+" ? 1 : -1);
      }
      case "*": {
        const [x, y] = [this.number(a, '"*"'), this.number(b, '"*"')];
        const [n, m] = [bare(x), bare(y)];
        if (m !== undefined) return scale(x, m);
        if (n !== undefined) return scale(y, n);
        throw new Problem(`${sumText(x)} times ${sumText(y)} has no unit: one of the two has to be a plain number`);
      }
      case "/": {
        const [x, y] = [this.number(a, '"/"'), this.number(b, '"/"')];
        const by = bare(y);
        if (by === undefined) throw new Problem(`${sumText(x)} is divided by ${sumText(y)}, and a number can only be divided by a plain number`);
        if (by === 0) throw new Problem(`${sumText(x)} is divided by zero`);
        return scale(x, 1 / by);
      }
      default:
        return { ...nothing(NOWHERE), value: this.compare(op, a, b) ? 1 : 0 };
    }
  }

  /** A name in a time that has no value here is a point the compiler knows, or will say it does not. */
  private point(v: Result): Point | null {
    if (v.kind === "point") return v;
    if (this.where === "value" || (v.kind !== "ident" && v.kind !== "mpos")) return null;
    if (v.kind === "ident") {
      const what = this.scope.what(v.name) ?? (v.name.includes(".") || this.where === "time" ? "a point in time" : undefined);
      if (what !== "a mark" && what !== "a point in time") return null;
    }
    return { kind: "point", base: v, plus: nothing(v.span) };
  }

  private moved(p: Point, by: NumValue, op: "+" | "-"): NumValue {
    if (!isTime(by)) throw new Problem(`${named(p.base)} is a point in time, and ${sumText(by)} is not a time it could be moved by`);
    return add(p.plus, by, op === "+" ? 1 : -1);
  }

  private joined(op: Operator, a: Result, b: Result): Value {
    if (op === "-") throw new Problem('a text can be joined with "+", and nothing can be taken from it');
    const text = (v: Result): string => {
      if (v.kind === "str") return v.value;
      if (v.kind === "ident" && this.scope.what(v.name) === undefined) throw this.noNumber(v, '"+"');
      const n = v.kind === "point" ? undefined : bare(v);
      if (n !== undefined) return plainNumber(n);
      throw new Problem(`a text can be joined to a text or a plain number, not to ${v.kind === "point" ? "a point in time" : named(v)}`);
    };
    const value = text(a) + text(b);
    if (value.length > MAX_TEXT) throw new Problem(`a calculation comes to a text of more than ${MAX_TEXT} characters`, "E209");
    return { kind: "str", value, span: NOWHERE };
  }

  private compare(op: Operator, a: Result, b: Result): boolean {
    if (op === "==" || op === "!=") {
      const same = sameWord(a, b);
      if (same !== undefined) return same === (op === "==");
    }
    const [x, y] = comparable(this.number(a, `"${op}"`), this.number(b, `"${op}"`));
    switch (op) {
      case "<":
        return x < y;
      case ">":
        return x > y;
      case "<=":
        return x <= y;
      case ">=":
        return x >= y;
      case "!=":
        return x !== y;
      default:
        return x === y;
    }
  }

  // ---- functions ----

  private call(name: string, args: readonly ExprNode[], span: Span): Result {
    const fn = FUNCTIONS.get(name);
    if (fn === undefined) throw new Problem(`there is no function "${name}"`, "E201", span, correction(span, suggest(name, CALLED)));
    if (args.length < fn.min || args.length > fn.max) {
      throw new Problem(`${name}() is written ${fn.usage}, with ${args.length === 0 ? "nothing" : args.length === 1 ? "one value" : `${args.length} values`} here`);
    }
    if (fn.run !== undefined) return fn.run(args.map((a) => this.argument(name, a)));
    if (name === "rand") {
      const [low, high, seed] = args.map((a) => this.argument(name, a));
      // Drawn also when the number has a seed of its own, so that the next one in the line keeps its place.
      const drawn = this.random.next();
      const key = seed === undefined ? undefined : bare(seed);
      if (seed !== undefined && key === undefined) throw new Problem(`the seed of rand(A, B, SEED) is a plain number, not ${named(seed)}`);
      return between(low!, high!, key === undefined ? drawn : this.random.shared(key));
    }
    const which = this.number(this.run(args[0]!), `${name}()`);
    const n = bare(which);
    if (n === undefined) throw new Problem(`${name}() is written ${fn.usage}, and ${sumText(which)} is not a plain number`);
    const rest = args.length - 1;
    const taken = name === "if" ? (n !== 0 ? 0 : 1) : ((Math.floor(n) % rest) + rest) % rest;
    let result: Result | undefined;
    for (let i = 0; i < rest; i++) {
      if (i === taken) result = this.run(args[i + 1]!);
      else this.skip(args[i + 1]!);
    }
    return result!;
  }

  /** What a function is given. Only the two that make colours take a name that has no value. */
  private argument(fn: string, node: ExprNode): Value {
    const v = this.value(node);
    if (v.kind === "ident" && ((fn !== "mix" && fn !== "alpha") || (this.scope.what(v.name) ?? "a colour") !== "a colour")) throw this.noNumber(v, `${fn}()`);
    return v;
  }

  /** What is not taken is not worked out, but its random numbers keep their places, so that those after them stay what they are. */
  private skip(node: ExprNode): void {
    if ("op" in node) {
      if (node.op === "call") {
        for (const a of node.args) this.skip(a);
        if (node.name === "rand") this.random.next();
      } else {
        this.skip(node.a);
        if (node.op !== "neg") this.skip(node.b);
      }
    } else if (node.kind === "expr") this.skip(node.node);
    else if (node.kind === "paint") {
      node.stops.forEach((s, i) => {
        this.skip(s);
        const place = node.places?.[i];
        if (place) this.skip(place);
      });
      node.values?.forEach((v) => this.skip(v.value));
    }
  }
}

/** Thrown for a value that rests on one that has been reported already. */
class Lost {}

/** Whether two words, texts or colours are the same; undefined for anything else. */
function sameWord(a: Result, b: Result): boolean | undefined {
  if (a.kind === "str" && b.kind === "str") return a.value === b.value;
  if (a.kind === "ident" && b.kind === "ident") return a.name === b.name;
  if (a.kind === "color" && b.kind === "color") return a.hex.toLowerCase() === b.hex.toLowerCase();
  const words = (v: Result): boolean => v.kind === "ident" || v.kind === "str" || v.kind === "color";
  return words(a) && words(b) ? false : undefined;
}

/** Does the work, and reports what stops it: at the place it is about, or for the value as a whole. */
function attempt<T>(at: Span, report: Report, work: () => T): T | null {
  try {
    return work();
  } catch (e) {
    if (e instanceof Problem) report(e.code, e.span ?? at, e.message, e.extra);
    else if (!(e instanceof Lost)) throw e;
    return null;
  }
}

/** The place `at` for something that is written elsewhere, at `from`. Where that is goes along, since only there can a wrong word be put right. */
export const standing = (from: Span, at: Span): Span => ({ ...at, written: from === NOWHERE ? null : from.written === undefined ? from : from.written });

/** A value as if it had been written at this place. */
export const placed = (v: Value, at: Span): Value => (v.span === at ? v : { ...v, span: standing(v.span, at) });

/**
 * The value with nothing left in it to work out: calculations, variables, and
 * names that something around the statement gives a value to. The file's lets
 * are left alone where they stand by themselves; the compiler follows those.
 * Null, with a report, when there is no result.
 */
export function evaluate(value: Value, scope: Scope, random: Random, report: Report): Value | null {
  if (value.kind === "ident") {
    const given = scope.given(value.name);
    if (given === undefined) return value;
    if (given.kind !== "expr") return placed(given, value.span);
    report("E214", value.span, `"${value.name}" is given as a point in time here, which cannot stand in this place`);
    return null;
  }
  if (value.kind !== "expr" && value.kind !== "paint") return value;
  return attempt(value.span, report, () => {
    const v = new Evaluator(scope, random, "value").value(value);
    // A name that was taken stands in the calculation, and that is where to put it right.
    return v.kind === "ident" ? v : placed(v, value.span);
  });
}

/**
 * What is given to a part, or an item of a list: a value for the names in the
 * part or the loop. It is worked out where it is written, so a let is its value
 * here. A word that has none is handed on as it is, with the copy it was
 * written in, and a later line gives it its meaning.
 */
export function evaluateGiven(value: Value, scope: Scope, random: Random, report: Report, copy: string): Value | null {
  if (value.kind === "ident") return scope.get(value.name) ?? (scope.what(value.name) === undefined ? { ...value, copy } : value);
  if (value.kind !== "expr" && value.kind !== "paint") return value;
  return attempt(value.span, report, () => {
    const v = new Evaluator(scope, random, "given").run(value);
    return v.kind === "point" ? handed(v, value.span) : v.kind === "ident" ? v : placed(v, value.span);
  });
}

/** The same for a point in time, where a calculation may have a mark, a scene's edge or a place in the music in it. */
export function evaluateTime(time: TimeExpr, scope: Scope, random: Random, report: Report): TimeExpr | null {
  let { base } = time;
  let offsets = time.offsets;
  if (base.kind === "expr" || base.kind === "ident") {
    const from = base;
    const given = base.kind === "ident" ? scope.given(base.name) : undefined;
    const found: Result | null = given?.kind === "expr" ? unhanded(given, base.span)
      : base.kind === "ident" ? (given ?? base)
      : attempt(base.span, report, () => new Evaluator(scope, random, "time").run(from));
    if (found === null) return null;
    if (found.kind === "point") {
      base = found.base;
      const plus = partsOf(found.plus).filter((p) => p.value !== 0);
      offsets = [...plus.map((p) => ({ sign: p.value < 0 ? "-" as const : "+" as const, value: sumOf([{ value: Math.abs(p.value), unit: p.unit }], from.span) })), ...offsets];
    } else if (found.kind === "num" || found.kind === "ident" || found.kind === "mpos" || found.kind === "lost") base = found.kind === "ident" && from.kind === "expr" ? found : (placed(found, from.span) as TimeExpr["base"]);
    else {
      report("E204", from.span, `a time is written in s, ms, f, b or bar, and this is ${named(found)}`);
      return null;
    }
  }
  if (offsets.some((o) => o.value.kind !== "num")) {
    const out: TimeExpr["offsets"] = [];
    for (const o of offsets) {
      const value = evaluate(o.value, scope, random, report);
      if (value === null) return null;
      out.push({ sign: o.sign, value: value as Scalar });
    }
    offsets = out;
  }
  return base === time.base && offsets === time.offsets ? time : { base, offsets, span: time.span };
}
