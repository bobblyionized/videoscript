/**
 * How something comes and goes, as it is written: the lines `in rise 8f` and
 * `out cover ink`, and `type` and `decode` under a text. Each of them is read
 * here: which move it is, in what colour, how long it takes, how it is eased and
 * when it begins.
 *
 * Built on effect-lines.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). A single letter can come and go as well, so each.ts
 * is built on this. When every unit has its turn, and what becomes of the
 * layers, is for entrances.ts.
 */
import { partsOf } from "../expand/sums.js";
import type { DecodeStmt, MoveStmt, Scalar, Span, Stagger, TypeStmt, Value } from "../syntax/ast.js";
import type { Color, EaseSpec } from "../timeline/ir.js";
import { Effects } from "./effect-lines.js";
import { lineOf } from "./findings.js";
import { MOVES, MOVE_NAMES, easeOf, type MoveName } from "./moves.js";
import { noted, type Block } from "./times.js";
import { CURSORS } from "./typing.js";
import { tidy } from "./units.js";

/** A ready-made move with everything in it worked out. */
export interface Entry {
  stmt: MoveStmt;
  name: MoveName;
  /** What stands behind the name but for the time, as it is written. */
  args: Value[];
  /** Of its block, for a move that has one. */
  color: Color | null;
  /** Where the edge of a wipe goes, in degrees. */
  angle: number;
  /** In frames. */
  length: number;
  ease: EaseSpec;
  /** The frame on which it begins; undefined for an entrance from the start, and for an exit that ends with the element. */
  at: number | undefined;
}

export interface Typing {
  stmt: TypeStmt;
  pace: { each: number } | { over: number };
  cursor: (typeof CURSORS)[number];
  at: number;
}

export interface Decoding {
  stmt: DecodeStmt;
  /** How long the first letter is looked for, in frames. */
  length: number;
  /** Null for that of a `decode` that says nothing of it. */
  stagger: Stagger | null;
  at: number;
}

/** What `type` and `decode` take when that is not said, in seconds: two frames for each letter, and 24 for the first that is looked for, at 60 a second. */
export const EACH = 2 / 60;
const LOOKS = 24 / 60;

const TIME_UNITS: ReadonlySet<string> = new Set(["s", "ms", "f", "b", "bar"]);

/** The place right behind something, where a word is missing. */
export const behind = (span: Span): Span => ({ ...span, line: span.endLine, col: span.endCol });

/** What to say of a second line `in …` or `out …` for one thing. */
export const secondOf = (s: MoveStmt, first: MoveStmt): string =>
  `"${s.way} ${first.name.name}" on ${lineOf(first.span, s.span)} says already how this ${s.way === "in" ? "comes" : "goes"}: there is one "${s.way}"`;

export class Entries extends Effects {
  /** Whether a value is a length of time and nothing else. */
  protected isTime(value: Value): boolean {
    const v = this.deref(value);
    return v?.kind === "num" && partsOf(v).every(({ unit }) => TIME_UNITS.has(unit));
  }

  /** How long something ready-made takes, in frames. */
  protected lengthOf(value: Value, what: string): number | undefined {
    const d = this.duration(value as Scalar, `how long "${what}" takes`);
    if (d === undefined || d > 0) return d;
    this.report("E303", value.span, `"${what}" takes longer than zero`);
    return undefined;
  }

  /**
   * Reads a line `in …` or `out …`, and notes it for the animation after it. `inTurns` says that it is for several units, one
   * after the other: when the last of them is done is not known before the text has been laid out.
   */
  protected entry(s: MoveStmt, block: Block, inTurns: boolean): Entry | undefined {
    const entry = this.entryOf(s, block);
    const t0 = entry === undefined ? block.t0 : (entry.at ?? (s.way === "in" ? block.t0 : inTurns ? NaN : block.t1 - entry.length));
    const t1 = entry === undefined ? block.t0 : inTurns ? NaN : t0 + entry.length;
    noted(block, "animation", { t0, t1: s.way === "out" && entry?.at === undefined && !inTurns ? block.t1 : t1, line: s.span, sound: entry !== undefined && block.sound, open: undefined, before: undefined });
    return entry;
  }

  private entryOf(s: MoveStmt, block: Block): Entry | undefined {
    const name = MOVE_NAMES.find((known) => known === s.name.name);
    if (name === undefined) {
      if (this.deref(s.name) !== undefined) this.misspelt("E201", s.name.span, `there is no move "${s.name.name}": the moves are ${MOVE_NAMES.join(", ")}`, s.name.name, MOVE_NAMES);
      return undefined;
    }
    const { takes, seconds } = MOVES[name];
    const line = `${s.way} ${name}`;
    const args = [...s.args];
    // What could not be worked out has been reported.
    if (args.some(({ kind }) => kind === "lost")) return undefined;
    let color: Color | null = null;
    let angle = 0;
    if (takes === "color") {
      const [first, second] = args;
      if (first === undefined || (second === undefined && this.isTime(first))) {
        this.report("E110", first?.span ?? behind(s.name.span), `"${name}" lays a block of a colour over it: say which, as in: ${line} white 10f`);
        return undefined;
      }
      const read = this.color(args.shift()!, `the block of "${line}"`);
      if (read === undefined) return undefined;
      color = read;
    } else if (takes === "angle" && args.length > 0 && (args.length > 1 || !this.isTime(args[0]!))) {
      const read = this.number(args.shift()!, "angle", `where the edge of "${line}" goes`);
      if (read === undefined) return undefined;
      angle = read;
    }
    if (args.length > 1) {
      const odd = args.find((value) => !this.isTime(value)) ?? args[1]!;
      const form = takes === "color" ? `${line} white 10f` : takes === "angle" ? `${line} 90deg 10f` : `${line} 10f`;
      this.report("E110", odd.span, `this is one value too many: behind the name of the move stands ${takes === null ? "" : takes === "color" ? "its colour and then " : "the way the edge goes and then "}how long it takes, as in: ${form}`);
      return undefined;
    }
    const length = args.length === 0 ? seconds * this.fps : this.lengthOf(args[0]!, line);
    if (length === undefined) return undefined;
    const ease = s.ease === undefined ? easeOf(name, s.way) : this.ease(s);
    if (ease === undefined) return undefined;
    let at: number | undefined;
    if (s.at !== undefined) {
      at = this.begins(s.at, `"${line}"`, s.span, block);
      if (at === undefined) return undefined;
    }
    return { stmt: s, name, args: s.args.slice(0, s.args.length - args.length), color, angle, length, ease, at };
  }

  /** Reads a line `type …`. */
  protected typing(s: TypeStmt, block: Block): Typing | undefined {
    const typing = this.typingOf(s, block);
    const t1 = typing === undefined ? block.t0 : "over" in typing.pace ? typing.at + typing.pace.over : NaN;
    noted(block, "animation", { t0: typing?.at ?? block.t0, t1, line: s.span, sound: typing !== undefined && block.sound, open: undefined, before: undefined });
    return typing;
  }

  private typingOf(s: TypeStmt, block: Block): Typing | undefined {
    const time = s.over ?? s.each;
    const length = time === undefined ? EACH * this.fps : this.lengthOf(time, "type");
    const cursor = s.cursor === undefined ? "bar" : this.word(s.cursor, CURSORS, "cursor");
    if (length === undefined || cursor === undefined) return undefined;
    const at = s.at === undefined ? block.t0 : this.begins(s.at, '"type"', s.span, block);
    return at === undefined ? undefined : { stmt: s, pace: s.over === undefined ? { each: length } : { over: length }, cursor, at };
  }

  /** Reads a line `decode …`. */
  protected decoding(s: DecodeStmt, block: Block): Decoding | undefined {
    const length = s.duration === undefined ? LOOKS * this.fps : this.lengthOf(s.duration, "decode");
    const at = length === undefined ? undefined : s.at === undefined ? block.t0 : this.begins(s.at, '"decode"', s.span, block);
    noted(block, "animation", { t0: at ?? block.t0, t1: NaN, line: s.span, sound: at !== undefined && block.sound, open: undefined, before: undefined });
    return length === undefined || at === undefined ? undefined : { stmt: s, length: tidy(length), stagger: s.stagger ?? null, at };
  }
}
