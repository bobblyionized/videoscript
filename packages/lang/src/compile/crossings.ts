/**
 * How a scene takes over from the one before it, as its header says:
 * `transition glow sun 6f`. The two are seen at the same time then, so the scene
 * begins before the other one ends.
 *
 * Built on palettes.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It is read in two steps. How long it takes decides
 * where the scene begins, and with it every time in the piece, so that comes
 * first; its colours are those of the new scene, and wait until it is known
 * which of them change there.
 */
import { Random } from "../expand/random.js";
import type { SceneStmt, TransitionClause, Value } from "../syntax/ast.js";
import type { Color, Transition, TransitionKind } from "../timeline/ir.js";
import { MAX_BLUR } from "../timeline/soft.js";
import { behind } from "./entries.js";
import { Palettes } from "./palettes.js";
import { EPS, type SceneRec } from "./times.js";
import { MOST_COLORS, MOST_ROWS, TRANSITIONS, TRANSITION_NAMES } from "./transitions.js";
import { tidy } from "./units.js";

/** A transition whose colours are still to come. */
export interface Crossing {
  kind: TransitionKind;
  clause: TransitionClause;
  /** In frames, exactly. */
  length: number;
  /** So many frames both scenes are seen on, once it is known where the scene begins. */
  frames: number;
  ease: Transition["ease"];
  values: number[];
  colors: readonly Value[];
}

const counted = (n: number): string => `${tidy(Math.round(n * 100) / 100)} frame${Math.abs(n - 1) < 0.005 ? "" : "s"}`;

export class Crossings extends Palettes {
  /**
   * The transition of a scene that takes `frames`, if there is room for it after `before`; undefined when there is none, and
   * when something is wrong with it, which is reported then. A scene whose own length is not known has room for any.
   */
  protected crossing(s: SceneStmt, before: SceneRec | undefined, frames: number | undefined): Crossing | undefined {
    const clause = s.transition;
    if (clause === undefined) return undefined;
    const read = this.clauseOf(clause);
    if (before === undefined) {
      this.report("E310", clause.span, `there is no scene before "${s.name}" that it could take over from: leave out the transition, or put a scene before it`);
      return undefined;
    }
    if (read === undefined) return undefined;
    const { length } = read;
    const said = `this transition takes ${counted(length)}`;
    const last = before.info.name;
    const has = before.t1 - before.t0;
    const late = before.crossing?.length ?? 0;
    if (before.sound && length > has + EPS) this.report("E310", clause.span, `${said}, and the scene "${last}" before it has only ${counted(has)}: both scenes are seen for all of it. Give it less time, or that scene more`);
    else if (frames !== undefined && length > frames + EPS) this.report("E310", clause.span, `${said}, and the scene "${s.name}" itself has only ${counted(frames)}: both scenes are seen for all of it. Give it less time, or the scene more`);
    else if (before.sound && length > has - late + EPS) {
      this.report("E310", clause.span, `${said}, and the scene "${last}" before it has ${has - late < EPS ? "nothing" : `only ${counted(has - late)}`} left after its own transition: one is over before the next begins. Give one of the two less time, or that scene more`);
    } else return read;
    return undefined;
  }

  /** What is written of it but for its colours. */
  private clauseOf(clause: TransitionClause): Crossing | undefined {
    const { name, rows, bars } = clause;
    const kind = TRANSITION_NAMES.find((known) => known === name.name);
    if (kind === undefined) {
      if (this.deref(name) !== undefined) this.misspelt("E201", name.span, `there is no transition "${name.name}": the transitions are ${TRANSITION_NAMES.join(", ")}`, name.name, TRANSITION_NAMES);
      return undefined;
    }
    const { takes, seconds, value, rows: usual } = TRANSITIONS[kind];
    const args = [...clause.args];
    // What could not be worked out has been reported.
    if (args.some((values) => values.some((v) => v.kind === "lost"))) return undefined;
    const isTime = (values: readonly Value[] | undefined): boolean => values !== undefined && values.length === 1 && this.isTime(values[0]!);
    let colors: readonly Value[] = bars ?? [];
    let own = value;
    if (takes === "color" || takes === "colors") {
      if (args.length === 0 || (args.length === 1 && isTime(args[0]))) {
        const length = args[0] === undefined ? "" : " 4f";
        this.report("E110", args[0]?.[0]?.span ?? behind(name.span), takes === "color"
          ? `"${kind}" fills the frame with the light of a colour: say which, as in: transition ${kind} white${length}`
          : `"${kind}" covers the frame with bars of colour: say which, with commas between them, as in: transition ${kind} black, white${length}`);
        return undefined;
      }
      colors = args.shift()!;
      if (takes === "color" && colors.length > 1) {
        this.report("E110", colors[1]!.span, `"${kind}" has one colour: this one is too many`);
        return undefined;
      }
    } else if (takes !== null && args.length > 0 && !(args.length === 1 && isTime(args[0]))) {
      const [first, second] = args.shift()!;
      const what = kind === "scramble" ? `the way a "${kind}" runs` : takes === "angle" ? `the way the edge of a "${kind}" goes` : `how far a "${kind}" goes out of focus`;
      if (second !== undefined) return this.oneTooMany(clause, second);
      const read = this.number(first!, takes, what);
      if (read === undefined) return undefined;
      if (takes === "length" && !(read > 0 && read <= MAX_BLUR)) {
        this.report("E209", first!.span, `${what} is more than 0px and no more than ${MAX_BLUR}px`);
        return undefined;
      }
      if (kind === "scramble" && read % 90 !== 0) {
        this.report("E209", first!.span, `a "${kind}" runs to the left, 180deg, to the right, 0deg, down, 90deg, or up, 270deg: its rows lie along the way it runs, and the frame has no other`);
        return undefined;
      }
      // Always one of those four, and never a -0.
      own = kind === "scramble" ? ((read % 360) + 360) % 360 : read;
    }
    if (args.length > 1) return this.oneTooMany(clause, args[isTime(args[0]) ? 1 : 0]![0]!);
    if (args[0] !== undefined && args[0].length > 1) return this.oneTooMany(clause, args[0][1]!);
    if (colors.length > MOST_COLORS) {
      this.report("E209", colors[MOST_COLORS]!.span, `"${kind}" has ${MOST_COLORS} colours at the most: this one is too many`);
      return undefined;
    }
    let cut = usual;
    if (rows !== undefined) {
      cut = this.number(rows, "number", '"rows"');
      if (cut === undefined) return undefined;
      if (!Number.isInteger(cut) || cut < 1 || cut > MOST_ROWS) {
        this.report("E209", rows.span, `the rows of a "${kind}" are a whole number from 1 to ${MOST_ROWS}`);
        return undefined;
      }
    }
    // At a rate at which the time it has when nothing is said is less than a frame, it takes one.
    const length = args[0] === undefined ? Math.max(1, tidy(seconds * this.fps)) : this.lengthOf(args[0][0]!, `transition ${kind}`);
    if (length === undefined) return undefined;
    if (length < 1 - EPS) {
      this.report("E303", args[0]![0]!.span, "a transition takes at least one frame");
      return undefined;
    }
    const ease = this.ease({ ease: TRANSITIONS[kind].ease, ...clause });
    return ease && { kind, clause, length, frames: 0, ease, values: [cut, own].filter((v) => v !== undefined), colors };
  }

  private oneTooMany({ name }: TransitionClause, { span }: Value): undefined {
    const kind = name.name as TransitionKind;
    const { takes } = TRANSITIONS[kind];
    const [what, form] = takes === null ? ["", ""] : takes === "color" ? ["its colour and then ", "white "] : takes === "colors" ? ["its colours, with commas between them, and then ", "black, white "]
      : takes === "angle" ? (kind === "scramble" ? ["the way it runs and then ", "0deg "] : ["the way the edge goes and then ", "90deg "]) : ["how far it goes out of focus and then ", "40px "];
    this.report("E110", span, `this is one value too many: behind the name of the transition stands ${what}how long it takes, as in: transition ${name.name} ${form}4f`);
    return undefined;
  }

  /** The transition of a scene with everything in it, once the names are known that change in that scene; null when it has none. */
  protected crossed({ crossing, info }: SceneRec): Transition | null {
    if (crossing === undefined) return null;
    const { kind, frames, ease, values } = crossing;
    const colors = crossing.colors.map((value) => this.color(value, kind === "scramble" ? '"bars"' : `"transition ${kind}"`));
    if (colors.some((color) => color === undefined)) return null;
    const seed = kind === "scramble" ? Math.floor(2 ** 31 * new Random(this.seed, `scene ${info.name} transition`).next()) : 0;
    return { kind, length: frames, ease, values, colors: colors as Color[], seed };
  }
}
