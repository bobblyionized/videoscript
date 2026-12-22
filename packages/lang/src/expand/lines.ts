/**
 * A property, or what is added to one, with its values worked out: the walk
 * over everything on such a line that can be a calculation.
 *
 * Most lines are worked out when the piece is written out (expand.ts). Those
 * for each letter, word or line of a text have to wait until it is known how
 * many there are, and the compiler works them out (compile/each.ts). How one
 * value is worked out is for whoever asks.
 */
import type { Chain, ChainStep, MovePropStmt, MoveStep, Moving, PropStmt, Scalar, TimeExpr, Value } from "../syntax/ast.js";
import { EASINGS } from "../timeline/easing.js";
import { standing } from "./evaluate.js";

export interface Working {
  value(v: Value): Value;
  time(t: TimeExpr): TimeExpr;
  /** What a loop or a part gives for a name. */
  given(name: string): Value | undefined;
}

/** `items` with each one replaced; the same array when that has changed none. */
export function mapped<T>(items: T[], f: (item: T) => T): T[] {
  let out: T[] | null = null;
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    const now = f(item);
    if (out === null && now !== item) out = items.slice(0, i);
    out?.push(now);
  }
  return out ?? items;
}

const scalar = (v: Scalar | undefined, w: Working): Scalar | undefined => v && (w.value(v) as Scalar);
const time = (t: TimeExpr | undefined, w: Working): TimeExpr | undefined => t && w.time(t);

export const easeArgs = ({ easeArgs }: Moving, w: Working): Scalar[] | undefined => easeArgs && mapped(easeArgs, (v) => w.value(v) as Scalar);

/** What a loop or a part gives for the name of a step's easing, when that is not one of the language's own. */
export function easing({ ease, easeArgs, easeSpan, span }: Moving & Pick<MoveStep, "span">, w: Working): Pick<MoveStep, "ease" | "easeSpan"> | undefined {
  if (ease === undefined || easeArgs !== undefined || Object.hasOwn(EASINGS, ease)) return undefined;
  const given = w.given(ease);
  return given?.kind === "ident" ? { ease: given.name, easeSpan: standing(given.span, easeSpan ?? span) } : undefined;
}

function step(s: ChainStep, w: Working): ChainStep {
  if ("hold" in s) {
    const hold = w.value(s.hold) as Scalar;
    return hold === s.hold ? s : { ...s, hold };
  }
  const values = mapped(s.values, (v) => w.value(v));
  const over = scalar(s.over, w);
  const args = easeArgs(s, w);
  const ease = easing(s, w);
  if (values === s.values && over === s.over && args === s.easeArgs && ease === undefined) return s;
  return { ...s, values, ...(over && { over }), ...(args && { easeArgs: args }), ...ease };
}

/** The same object when it had nothing that had to be worked out, and so with the lines. */
export function workedChain(c: Chain, w: Working): Chain {
  const start = mapped(c.start, (v) => w.value(v));
  const steps = mapped(c.steps, (s) => step(s, w));
  const every = scalar(c.every, w);
  const times = scalar(c.times, w);
  const at = time(c.at, w);
  if (start === c.start && steps === c.steps && every === c.every && times === c.times && at === c.at) return c;
  return { ...c, start, steps, ...(every && { every }), ...(times && { times }), ...(at && { at }) };
}

export function workedLine<S extends PropStmt | MovePropStmt>(s: S, w: Working): S {
  if (s.kind === "prop") {
    const chain = workedChain(s.chain, w);
    return chain === s.chain ? s : { ...s, chain };
  }
  const amounts = mapped(s.amounts, (v) => w.value(v));
  const every = w.value(s.every) as Scalar;
  const seed = scalar(s.seed, w);
  const at = time(s.at, w);
  return amounts === s.amounts && every === s.every && seed === s.seed && at === s.at ? s : { ...s, amounts, every, ...(seed && { seed }), ...(at && { at }) };
}
