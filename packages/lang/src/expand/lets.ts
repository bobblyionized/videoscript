/**
 * The names of the file as a calculation sees them: the lets, worked out, and
 * what the other names are, so that a message can say so.
 *
 * Lets may name each other in any order, so each is worked out when it is first
 * asked for, and once only: one with `rand` in it is one number.
 */
import { put } from "../compile/scope.js";
import { COLOR_NAMES } from "../compile/units.js";
import type { ExprNode, File, LetStmt, LostValue, Span, Value } from "../syntax/ast.js";
import type { Report } from "../syntax/lexer.js";
import { evaluate } from "./evaluate.js";
import { Random } from "./random.js";
import { Scope } from "./scope.js";

export const lost = (span: Span): LostValue => ({ kind: "lost", span });

/** What the names of a file are that are not lets. */
function knownNames(file: File): Record<string, string> {
  const known: Record<string, string> = { none: "no paint", end: "a point in time" };
  for (const name of Object.keys(COLOR_NAMES)) known[name] = "a colour";
  for (const s of file.body) {
    if (s.kind === "mark") put(known, s.name, "a mark");
    else if (s.kind === "imageDecl") put(known, s.name, "an image");
    else if (s.kind === "svgDecl") put(known, s.name, "a drawing");
    else if (s.kind === "palette") for (const { name } of s.entries) put(known, name, "a colour");
  }
  return known;
}

/** A scope that works a let out when it is asked for it. */
class Lets extends Scope {
  private readonly done = new Map<string, Value>();
  private readonly busy = new Set<string>();

  constructor(
    private readonly lets: ReadonlyMap<string, LetStmt>,
    known: Record<string, string>,
    private readonly seed: number,
    private readonly report: Report,
  ) {
    super(null, {}, "", known);
  }

  override get(name: string): Value | undefined {
    const stmt = this.lets.get(name);
    if (stmt === undefined) return undefined;
    const known = this.done.get(name);
    if (known !== undefined) return known;
    if (this.busy.has(name)) {
      this.report("E201", stmt.nameSpan, `"${name}" is defined in terms of itself`);
      this.done.set(name, lost(stmt.value.span));
      return this.done.get(name);
    }
    this.busy.add(name);
    const own = evaluate(stmt.value, this, new Random(this.seed, `let ${name}`), this.report) ?? lost(stmt.value.span);
    // A let that is another's name has the value of the other.
    const value = own.kind === "ident" ? (this.get(own.name) ?? own) : own;
    this.busy.delete(name);
    if (!this.done.has(name)) this.done.set(name, value);
    return this.done.get(name);
  }

  override names(): string[] {
    return [...this.lets.keys()];
  }
}

/** The scope of a file: every let with its value. A let that has none is reported here, once, and is lost wherever it is used. */
export function fileScope(file: File, seed: number, report: Report): Scope {
  const lets = new Map<string, LetStmt>();
  // Of two with one name the first counts, as it does for the compiler, which reports the second.
  for (const s of file.body) if (s.kind === "let" && !lets.has(s.name)) lets.set(s.name, s);
  const known = knownNames(file);
  const working = new Lets(lets, known, seed, report);
  const values: Record<string, Value> = {};
  for (const name of lets.keys()) put(values, name, working.get(name)!);
  return new Scope(null, values, "", known);
}

/** Adds every bare name in a calculation, taken or not, and says how many parts the calculation has. */
export function namesIn(node: ExprNode, into: Set<string>): number {
  let parts = 1;
  if ("op" in node) {
    if (node.op === "call") for (const a of node.args) parts += namesIn(a, into);
    else {
      parts += namesIn(node.a, into);
      if (node.op !== "neg") parts += namesIn(node.b, into);
    }
  } else if (node.kind === "ident") into.add(node.name);
  else if (node.kind === "expr") parts += namesIn(node.node, into);
  else if (node.kind === "paint") for (const s of [...node.stops, ...(node.places ?? []), ...(node.values ?? []).map((v) => v.value)]) if (s !== null) parts += namesIn(s, into);
  return parts;
}
