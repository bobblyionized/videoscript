/**
 * The expansion: from the tree of what is written to the tree of what it
 * comes to, with every calculation worked out.
 *
 * It stands between the parser and the compiler. What it gives back is a tree
 * like the one it was given, in which each `ExprValue` has made way for a plain
 * value; statements that had none are the same objects. A value that has no
 * result is reported here and becomes a `LostValue`, about which the compiler
 * says nothing more.
 *
 * Random numbers have to stay what they are while the rest of the script is
 * worked on, so each belongs to a place that has nothing to do with lines: the
 * element (its ID, or how many elements are before it in its block), the
 * property, which of the statements on that property it is, and which `rand` of
 * that statement.
 */
import type {
  BlockStmt, Chain, ChainStep, ElementStmt, File, PaletteStmt, Scalar, Stmt, StrValue, TimeExpr, TopStmt, Value,
} from "../syntax/ast.js";
import type { Report } from "../syntax/lexer.js";
import { evaluate, evaluateTime } from "./evaluate.js";
import { fileScope, lost, namesIn } from "./lets.js";
import { Random } from "./random.js";
import { Scope } from "./scope.js";
import { bare } from "./sums.js";

/** `items` with each one replaced; the same array when that has changed none. */
function mapped<T>(items: T[], f: (item: T) => T): T[] {
  let out: T[] | null = null;
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    const now = f(item);
    if (out === null && now !== item) out = items.slice(0, i);
    out?.push(now);
  }
  return out ?? items;
}

/** The place of one statement, which its values are worked out for. */
interface At {
  scope: Scope;
  random: Random;
}

/** The number of the file's `seed` line, or 1. What is wrong with that line is said where the line itself is worked out, or by the compiler. */
function seedOf(file: File): number {
  const s = file.body.find((s) => s.kind === "seed");
  if (s === undefined || s.kind !== "seed") return 1;
  if (s.value.kind === "num") return Number.isInteger(bare(s.value)) ? s.value.value : 1;
  const quiet = (): void => {};
  const v = evaluate({ kind: "expr", node: s.value, span: s.span }, fileScope(file, 1, quiet), new Random(1, "seed"), quiet);
  const n = v === null ? undefined : bare(v);
  return n !== undefined && Number.isInteger(n) ? n : 1;
}

class Expansion {
  private readonly seed: number;
  private readonly scope: Scope;
  /** The names in all the calculations worked out so far. */
  private readonly taken = new Set<string>();

  constructor(
    private readonly file: File,
    private readonly report: Report,
  ) {
    this.seed = seedOf(file);
    this.scope = fileScope(file, this.seed, report);
  }

  run(): File {
    const body = this.block(this.file.body, this.scope, "") as TopStmt[];
    return { kind: "file", body: body.map((s) => this.noteTaken(s)) };
  }

  /** Lets and colours that only a calculation names are marked as used, since nothing in the new tree says so. */
  private noteTaken(s: TopStmt): TopStmt {
    if (s.kind === "let" && this.taken.has(s.name)) return { ...s, used: true };
    if (s.kind !== "palette" || !s.entries.some((e) => this.taken.has(e.name))) return s;
    return { ...s, entries: s.entries.map((e) => (this.taken.has(e.name) ? { ...e, used: true as const } : e)) };
  }

  // ---- statements ----

  /** The statements of a block. `path` is the place of the block, for the random numbers in it. */
  private block(body: readonly Stmt[], scope: Scope, path: string): Stmt[] {
    /** How many elements came before, and how many statements that start with the same word. */
    let elements = 0;
    const count = new Map<string, number>();
    return mapped(body as Stmt[], (s) => {
      if (s.kind === "blank" || s.kind === "comment" || s.kind === "note") return s;
      if (s.kind === "element") {
        const own = s.id === undefined ? `${path}/${elements}` : `#${s.id}`;
        elements++;
        return this.element(s, scope, own);
      }
      const word = s.kind === "prop" ? s.name : s.kind;
      const nth = count.get(word) ?? 0;
      count.set(word, nth + 1);
      const own = s.kind === "scene" ? `${path}/scene ${s.name}` : `${path} ${word} ${nth}`;
      return this.plain(s, { scope, random: new Random(this.seed, own) }, own);
    });
  }

  private element(s: ElementStmt, scope: Scope, path: string): ElementStmt {
    const at: At = { scope, random: new Random(this.seed, path) };
    const args = mapped(s.args, (a) => this.value(a, at) as Scalar | StrValue);
    const radius = this.optional(s.radius, at);
    const start = this.time(s.at, at);
    const duration = this.optional(s.duration, at);
    const body = this.block(s.body, scope, path) as BlockStmt[];
    if (args === s.args && radius === s.radius && start === s.at && duration === s.duration && body === s.body) return s;
    return { ...s, args, ...(radius && { radius }), ...(start && { at: start }), ...(duration && { duration }), body };
  }

  private plain(s: Exclude<Stmt, { kind: "element" | "blank" | "comment" | "note" }>, at: At, path: string): Stmt {
    switch (s.kind) {
      case "prop": {
        const chain = this.chain(s.chain, at);
        return chain === s.chain ? s : { ...s, chain };
      }
      case "scene": {
        const duration = this.optional(s.duration, at);
        const origin = s.origin && (mapped(s.origin, (v) => this.value(v, at) as Scalar) as typeof s.origin);
        const body = this.block(s.body, at.scope, path) as BlockStmt[];
        if (duration === s.duration && origin === s.origin && body === s.body) return s;
        return { ...s, ...(duration && { duration }), ...(origin && { origin }), body };
      }
      case "palette":
        return this.palette(s, at);
      case "let": {
        if (s.value.kind !== "expr" && s.value.kind !== "paint") return s;
        namesIn(s.value, this.taken);
        // The second of two with one name is reported by the compiler, and its value does not matter.
        return { ...s, value: this.scope.get(s.name)! };
      }
      case "bg": {
        const paint = this.value(s.paint, at) as typeof s.paint;
        return paint === s.paint ? s : { ...s, paint };
      }
      case "flash": {
        const color = this.value(s.color, at) as typeof s.color;
        const duration = this.value(s.duration, at) as Scalar;
        const start = this.time(s.at, at);
        return color === s.color && duration === s.duration && start === s.at ? s : { ...s, color, duration, ...(start && { at: start }) };
      }
      case "mark": {
        const start = this.time(s.at, at)!;
        return start === s.at ? s : { ...s, at: start };
      }
      case "lens":
      case "seed": {
        const value = this.value(s.value, at) as Scalar;
        return value === s.value ? s : { ...s, value };
      }
      case "tempo": {
        const bpm = this.value(s.bpm, at) as Scalar;
        const offset = this.time(s.offset, at);
        return bpm === s.bpm && offset === s.offset ? s : { ...s, bpm, ...(offset && { offset }) };
      }
      case "music": {
        const from = this.time(s.from, at);
        const gain = this.optional(s.gain, at);
        return from === s.from && gain === s.gain ? s : { ...s, ...(from && { from }), ...(gain && { gain }) };
      }
      case "project":
      case "imageDecl":
        return s;
    }
  }

  private palette(s: PaletteStmt, at: At): PaletteStmt {
    const entries = mapped(s.entries, (e) => {
      const color = this.value(e.color, at) as typeof e.color;
      return color === e.color ? e : { ...e, color };
    });
    return entries === s.entries ? s : { ...s, entries };
  }

  // ---- values ----

  private value(v: Value, at: At): Value {
    if (v.kind === "expr") namesIn(v.node, this.taken);
    return evaluate(v, at.scope, at.random, this.report) ?? lost(v.span);
  }

  private optional(v: Scalar | undefined, at: At): Scalar | undefined {
    return v && (this.value(v, at) as Scalar);
  }

  private time(t: TimeExpr | undefined, at: At): TimeExpr | undefined {
    if (t?.base.kind === "expr") namesIn(t.base.node, this.taken);
    for (const { value } of t?.offsets ?? []) if (value.kind === "expr") namesIn(value.node, this.taken);
    return t && (evaluateTime(t, at.scope, at.random, this.report) ?? { base: lost(t.base.span), offsets: [], span: t.span });
  }

  private chain(c: Chain, at: At): Chain {
    const start = mapped(c.start, (v) => this.value(v, at));
    const steps = mapped(c.steps, (step) => {
      const values = mapped(step.values, (v) => this.value(v, at));
      const over = this.optional(step.over, at);
      if (values === step.values && over === step.over) return step;
      const out: ChainStep = { ...step, values };
      if (over !== undefined) out.over = over;
      return out;
    });
    const when = this.time(c.at, at);
    return start === c.start && steps === c.steps && when === c.at ? c : { start, steps, ...(when && { at: when }) };
  }
}

/**
 * The file with everything worked out. A file that has nothing to work out
 * comes back as it is.
 */
export function expand(ast: File, report: Report): File {
  return ast.live === true ? new Expansion(ast, report).run() : ast;
}
