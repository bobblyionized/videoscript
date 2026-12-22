/**
 * Parts and styles: what is defined, and what a `use` gives to it.
 *
 * A `def` with something to draw in it is a part, and `use` makes a group of
 * it. One with nothing but properties is a style, and `use` writes its lines
 * where it stands.
 */
import { put } from "../compile/scope.js";
import { suggest } from "../compile/names.js";
import { correction } from "../diagnostics.js";
import type { DefStmt, Stmt, TopStmt, UseStmt, Value } from "../syntax/ast.js";
import type { Report } from "../syntax/lexer.js";
import { ELEMENTS, PROPERTIES } from "../syntax/parse/elements.js";
import { lineOf } from "../compile/findings.js";
import { namesFree } from "./copies.js";

export class Defs {
  /** Null for one with a mistake in its head, which has been reported. */
  private readonly defs = new Map<string, DefStmt | null>();
  /** Whether each draws something. False also for one that is being asked: what uses itself draws nothing by that. */
  private readonly drawing = new Map<string, boolean>();
  /** The same for whether each style has a `pin` in it. */
  private readonly pinning = new Map<string, boolean>();

  constructor(body: readonly TopStmt[], report: Report) {
    for (const s of body) {
      if (s.kind !== "def") continue;
      const first = body.find((f) => f.kind === "def" && f.name === s.name)!;
      if (first !== s) report("E206", s.nameSpan, `the part "${s.name}" is already defined on ${lineOf(first.span, s.span)}`);
      else this.defs.set(s.name, namesFree(s.params.map((p) => ({ name: p.name, span: p.nameSpan })), report) ? s : null);
    }
  }

  /** Whether there is a part of that name, or one that has a mistake in its head. */
  has(name: string): boolean {
    return this.defs.has(name);
  }

  /** The part that a `use` names; null, with a report, when nothing can be made of it. */
  find(use: UseStmt, report: Report): DefStmt | null {
    const def = this.defs.get(use.name);
    if (def === undefined) {
      const near = suggest(use.name, [...this.defs.keys()]);
      const how = this.defs.size === 0 ? ": a part is defined at the top level, with def" : "";
      report("E201", use.nameSpan, `there is no part "${use.name}"${how}`, correction(use.nameSpan, near));
    }
    return def ?? null;
  }

  /** Whether a part draws something, itself or by the parts it uses. If not, it is a style. */
  draws(def: DefStmt): boolean {
    const known = this.drawing.get(def.name);
    if (known !== undefined) return known;
    this.drawing.set(def.name, false);
    const draws = def.body.some((s) => {
      // An element with a slip in its name was read as a property. That is what is wrong then, and not how the part is used.
      if (s.kind === "prop") return !PROPERTIES.has(s.name) && ELEMENTS.has(suggest(s.name, [...PROPERTIES, ...ELEMENTS.keys()])?.suggestion ?? "");
      if (s.kind !== "use") return s.kind === "element" || s.kind === "repeat" || s.kind === "each";
      const used = this.defs.get(s.name);
      // What it is given under one of its own names is not known here. It is taken to draw something, as parts do.
      return used === undefined ? def.params.some((p) => p.name === s.name) : used !== null && this.draws(used);
    });
    this.drawing.set(def.name, draws);
    return draws;
  }

  /** Whether what has these lines is pinned, by one of them or by one of a style they use: then it takes no slot in a layout. */
  pins(body: readonly Stmt[]): boolean {
    return body.some((s) => {
      if (s.kind === "prop") return s.name === "pin";
      const def = s.kind === "use" ? this.defs.get(s.name) : undefined;
      if (def == null || this.draws(def)) return false;
      const known = this.pinning.get(def.name);
      if (known !== undefined) return known;
      this.pinning.set(def.name, false);
      const pins = this.pins(def.body);
      this.pinning.set(def.name, pins);
      return pins;
    });
  }
}

/**
 * The values of a part's names. `given` works out one that is written at the
 * `use`, and `own` a default, which can build on the values before it: it is
 * handed those that are known so far. Null, with a report, when the two do not
 * fit together.
 */
export function bind(
  def: DefStmt, use: UseStmt, report: Report, given: (v: Value) => Value, own: (v: Value, sofar: Readonly<Record<string, Value>>) => Value,
): Record<string, Value> | null {
  const { params } = def;
  const names = params.map((p) => p.name);
  const args = new Map<string, Value>();
  for (const [i, arg] of use.args.entries()) {
    const at = arg.nameSpan ?? arg.value.span;
    const name = arg.name ?? names[i];
    if (name === undefined) {
      report("E110", at, `"${def.name}" takes ${params.length === 0 ? "no values" : params.length === 1 ? `one value (${names[0]})` : `${params.length} values (${names.join(", ")})`}, and this is one more`);
      return null;
    }
    if (!names.includes(name)) {
      const near = suggest(name, names);
      report("E110", at, `"${def.name}" has no "${name}"${names.length === 0 ? "" : `: it takes ${names.join(", ")}`}`, correction(at, near));
      return null;
    }
    if (args.has(name)) {
      report("E110", at, `"${name}" is given twice`);
      return null;
    }
    args.set(name, arg.value);
  }
  const missing = params.filter((p) => p.default === undefined && !args.has(p.name)).map((p) => `"${p.name}"`);
  if (missing.length > 0) {
    report("E110", use.nameSpan, `"${def.name}" needs ${missing.join(", ")}: write use ${def.name}(${names.join(", ")}) with a value for each`);
    return null;
  }
  const values: Record<string, Value> = {};
  for (const p of params) {
    const arg = args.get(p.name);
    put(values, p.name, arg === undefined ? own(p.default!, values) : given(arg));
  }
  return values;
}
