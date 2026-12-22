/**
 * The copies a loop makes: how many there are, what each is given, and how
 * much later than the loop it starts.
 */
import { TAKEN, put } from "../compile/scope.js";
import { suggest } from "../compile/names.js";
import { correction } from "../diagnostics.js";
import { plainNumber } from "../fmt.js";
import type { EachStmt, NumValue, RepeatStmt, SizeValue, Span, Stagger, Value } from "../syntax/ast.js";
import type { Report } from "../syntax/lexer.js";
import type { Random } from "./random.js";
import type { Scope } from "./scope.js";
import { STAGGER_FROM, delays } from "./stagger.js";
import { bare, isTime, named, partsOf, scale } from "./sums.js";

/** What every loop gives, by the name it is asked for with. */
const GIVEN: ReadonlyMap<string, string> = new Map([
  ["i", "the number of a copy, from 0"], ["n", "how many copies there are"], ["t", "how far along the copy is, from 0 to 1"], ["d", "how much later the copy starts"],
  ["row", "the row of a copy"], ["col", "the column of a copy"],
]);

/** What one copy is given: which it is, and the names with their values that its lines can use. */
export interface Turn {
  i: number;
  n: number;
  t: number;
  values: Record<string, Value>;
}

const plain = (value: number, span: Span): NumValue => ({ kind: "num", value, unit: "", span });

/** What every copy of `n` is given. */
function turn(i: number, n: number, span: Span): Turn {
  const t = n > 1 ? i / (n - 1) : 0;
  return { i, n, t, values: { $i: plain(i, span), $n: plain(n, span), $t: plain(t, span), $d: plain(0, span) } };
}

/**
 * How much later than the loop each of `n` copies starts, in the unit the
 * `stagger` is written in: how long a beat is, or a frame, is not known here.
 * `by` and `from` are what is written there, worked out. Null, with a report,
 * when they say nothing of the kind.
 */
export function delaysOf(s: Stagger, n: number, by: Value, from: Value | undefined, random: Random, report: Report): NumValue[] | null {
  const word = s.total ? "spread" : "stagger";
  if (by.kind === "lost" || from?.kind === "lost") return null;
  if (by.kind !== "num" || !isTime(by)) {
    report("E204", s.by.span, `"${word}" is a time: write it in s, ms, f, b or bar, not as ${named(by)}`);
    return null;
  }
  if (partsOf(by).some((p) => p.value < 0)) {
    report("E209", s.by.span, `a copy cannot start before the loop does: "${word}" is zero or more, and "from end" turns the order round`);
    return null;
  }
  const order = from === undefined ? "start" : STAGGER_FROM.find((name) => from.kind === "ident" && from.name === name);
  if (order === undefined) {
    const wrong = from!.kind === "ident" ? from!.name : null;
    report("E209", from!.span, `"from" is one of: ${STAGGER_FROM.join(", ")}; ${named(from!)} is not`, wrong === null ? undefined : correction(from!.span, suggest(wrong, STAGGER_FROM)));
    return null;
  }
  return delays(n, s.total ? { total: 1 } : { each: 1 }, order, random).map((times) => scale(by, times));
}

/**
 * How many copies a `repeat` makes, as columns and rows; a plain number is one
 * row. `count` is what is written there, worked out. Null, with a report, when
 * it says nothing of the kind.
 */
export function countOf(s: RepeatStmt, count: Value | SizeValue, scope: Scope, report: Report): { cols: number; rows: number } | null {
  if (count.kind === "size") return { cols: count.w, rows: count.h };
  if (count.kind === "lost") return null;
  const at = s.count.span;
  const n = bare(count);
  if (n === undefined) {
    if (count.kind === "ident" && scope.what(count.name) === undefined) {
      report("E201", at, `unknown name "${count.name}"`, correction(count.span, suggest(count.name, scope.names())));
    } else report("E204", at, `"repeat" takes a plain number of copies, or COLUMNSxROWS, not ${named(count)}`);
    return null;
  }
  if (!Number.isInteger(n) || n < 0) {
    report("E209", at, `the number of copies is a whole number, 0 or more, not ${plainNumber(n)}`);
    return null;
  }
  return { cols: n, rows: 1 };
}

/** The copies of a `repeat`, row by row. */
export function* turnsOf(s: RepeatStmt, { cols, rows }: { cols: number; rows: number }): Generator<Turn> {
  const n = cols * rows;
  const at = s.count.span;
  for (let i = 0; i < n; i++) {
    const out = turn(i, n, at);
    if (s.count.kind === "size") {
      out.values.$col = plain(i % cols, at);
      out.values.$row = plain(Math.floor(i / cols), at);
    }
    if (s.as !== undefined) out.values[`$${s.as}`] = plain(i, at);
    yield out;
  }
}

/** The copies of an `each`: one for each item, which gives its values to the names. */
export function* turnsThrough(s: EachStmt, items: readonly Value[][]): Generator<Turn> {
  for (const [i, item] of items.entries()) {
    const out = turn(i, items.length, item[0]!.span);
    s.names.forEach((name, k) => put(out.values, name, item[k]!));
    yield out;
  }
}

/** Whether the names that a loop or a part gives its values are free. What is not is reported. */
export function namesFree(names: readonly { name: string; span: Span }[], report: Report): boolean {
  const seen = new Set<string>();
  for (const { name, span } of names) {
    const meaning = TAKEN.get(name);
    if (meaning !== undefined) report("E206", span, `"${name}" already means ${meaning}: choose another name`);
    else if (seen.has(name)) report("E206", span, `"${name}" is here twice: each value needs a name of its own`);
    else {
      seen.add(name);
      continue;
    }
    return false;
  }
  return true;
}

export function asFree(s: RepeatStmt, report: Report): boolean {
  const meaning = s.as === undefined ? undefined : GIVEN.get(s.as);
  if (meaning === undefined) return true;
  report("E206", s.asSpan!, `"$${s.as}" already means ${meaning}: choose another name`);
  return false;
}
