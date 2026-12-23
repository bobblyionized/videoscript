/**
 * A property, what is added to one, or a ready-made move, with its values
 * worked out: the walk over everything on such a line that can be a
 * calculation.
 *
 * Most lines are worked out when the piece is written out (expand.ts). Those
 * for each letter, word or line of a text have to wait until it is known how
 * many there are, and the compiler works them out (compile/each.ts). How one
 * value is worked out is for whoever asks.
 */
import type { Chain, ChainStep, DecodeStmt, MovePropStmt, MoveStep, MoveStmt, Moving, PropStmt, Scalar, Stagger, TimeExpr, TransitionClause, TypeStmt, Value } from "../syntax/ast.js";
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
export function easing({ ease, easeArgs, easeSpan, span }: Omit<Moving, "over"> & Pick<MoveStep, "span">, w: Working): Pick<MoveStep, "ease" | "easeSpan"> | undefined {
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

function staggered(s: Stagger | undefined, w: Working): Stagger | undefined {
  if (s === undefined) return undefined;
  const by = w.value(s.by) as Scalar;
  const from = s.from && (w.value(s.from) as Stagger["from"]);
  return by === s.by && from === s.from ? s : { ...s, by, ...(from && { from }) };
}

/** A ready-made move. A part can be told which one, and only a word can say that. */
function move(s: MoveStmt, w: Working): MoveStmt {
  const given = w.value(s.name);
  const name = given.kind === "ident" ? given : s.name;
  const args = mapped(s.args, (v) => w.value(v));
  const stagger = staggered(s.stagger, w);
  const numbers = easeArgs(s, w);
  const ease = easing(s, w);
  const at = time(s.at, w);
  if (name === s.name && args === s.args && stagger === s.stagger && numbers === s.easeArgs && ease === undefined && at === s.at) return s;
  return { ...s, name, args, ...(stagger && { stagger }), ...(numbers && { easeArgs: numbers }), ...ease, ...(at && { at }) };
}

function typing(s: TypeStmt, w: Working): TypeStmt {
  const each = scalar(s.each, w);
  const over = scalar(s.over, w);
  const cursor = s.cursor && (w.value(s.cursor) as TypeStmt["cursor"]);
  const at = time(s.at, w);
  return each === s.each && over === s.over && cursor === s.cursor && at === s.at ? s : { ...s, ...(each && { each }), ...(over && { over }), ...(cursor && { cursor }), ...(at && { at }) };
}

function decoding(s: DecodeStmt, w: Working): DecodeStmt {
  const duration = scalar(s.duration, w);
  const stagger = staggered(s.stagger, w);
  const at = time(s.at, w);
  return duration === s.duration && stagger === s.stagger && at === s.at ? s : { ...s, ...(duration && { duration }), ...(stagger && { stagger }), ...(at && { at }) };
}

/** What the header of a scene says of the way it comes. */
export function workedTransition(s: TransitionClause, w: Working): TransitionClause {
  const all = (values: Value[]): Value[] => mapped(values, (v) => w.value(v));
  const args = mapped(s.args, all);
  const rows = scalar(s.rows, w);
  const bars = s.bars && all(s.bars);
  const numbers = easeArgs(s, w);
  if (args === s.args && rows === s.rows && bars === s.bars && numbers === s.easeArgs) return s;
  return { ...s, args, ...(rows && { rows }), ...(bars && { bars }), ...(numbers && { easeArgs: numbers }) };
}

export type Line = PropStmt | MovePropStmt | MoveStmt | TypeStmt | DecodeStmt;
/** The same line when it had nothing that had to be worked out. */
export function workedLine<S extends Line>(s: S, w: Working): S;
export function workedLine(s: Line, w: Working): Line {
  switch (s.kind) {
    case "prop": {
      const chain = workedChain(s.chain, w);
      const [every, seed, fade, taper] = [scalar(s.every, w), scalar(s.seed, w), scalar(s.fade, w), scalar(s.taper, w)];
      if (chain === s.chain && every === s.every && seed === s.seed && fade === s.fade && taper === s.taper) return s;
      return { ...s, chain, ...(every && { every }), ...(seed && { seed }), ...(fade && { fade }), ...(taper && { taper }) };
    }
    case "moveProp":
      return addition(s, w);
    case "move":
      return move(s, w);
    case "type":
      return typing(s, w);
    case "decode":
      return decoding(s, w);
  }
}

function addition(s: MovePropStmt, w: Working): MovePropStmt {
  const amounts = mapped(s.amounts, (v) => w.value(v));
  const every = w.value(s.every) as Scalar;
  const seed = scalar(s.seed, w);
  const at = time(s.at, w);
  return amounts === s.amounts && every === s.every && seed === s.seed && at === s.at ? s : { ...s, amounts, every, ...(seed && { seed }), ...(at && { at }) };
}
