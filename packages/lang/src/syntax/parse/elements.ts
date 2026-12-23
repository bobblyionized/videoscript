/**
 * What is drawn and how it changes: the header of an element, a property with
 * its steps, a motion that is added to one, the block for the marked words of a
 * text, and a flash.
 *
 * Built on values.ts, as one of the classes that make up the parser (parser.ts
 * lists them). The names of the elements and the properties are listed here;
 * statements.ts goes by them to decide what a line is.
 */
import type { Chain, ElementKind, ElementStmt, EmStmt, FlashStmt, HoldStep, MovePropStmt, MoveStep, Moving, NumValue, PropStmt, Scalar, SizedBy, TimeExpr, Timed, Value } from "../ast.js";
import { quoteString, type IdentToken, type Token } from "../lexer.js";
import { suggest } from "../../compile/names.js";
import { correction } from "../../diagnostics.js";
import { isPunct, isWord, join } from "./cursor.js";
import { RESERVED } from "./expressions.js";
import { Values, type LastColors } from "./values.js";

/** What each element takes after its keyword, named the way a message asks for it. The headers of the layouts are read in layouts.ts. */
export const ELEMENTS: ReadonlyMap<string, { kind: ElementKind; args: readonly string[] }> = new Map(
  ([
    ["group", []],
    ["panel", ["a width", "a height"]],
    ["row", []],
    ["stack", []],
    ["grid", ["the number of columns"]],
    ["ring", ["the radius of the ring"]],
    ["rect", ["a width", "a height"]],
    ["ellipse", ["a width", "a height"]],
    ["poly", ["a number of sides", "a radius"]],
    ["star", ["a number of points", "an outer radius", "an inner radius"]],
    ["line", ["x1", "y1", "x2", "y2"]],
    ["burst", ["the number of lines", "how far from the middle they begin", "how far from the middle they end"]],
    ["path", ["the path data in quotes"]],
    ["pixels", ["the size of a cell"]],
    ["text", ["the text in quotes"]],
    ["image", ["the name of an image"]],
    ["svg", ["the name of a drawing"]],
  ] as const).map(([kind, args]) => [kind, { kind, args }]),
);

/**
 * Every property of the language. The parser needs the list in two places
 * only: at the top level, where a word that is neither a statement nor a
 * property is an unknown statement (E111), and to tell a mistyped block header
 * from a property. Inside a block any other word is still parsed as a
 * property, and the compiler decides whether it exists (E202).
 */
export const PROPERTIES: ReadonlySet<string> = new Set([
  "pos", "pin", "scale", "rotate", "tilt", "opacity", "anchor", "blend", "blur", "motionblur", "fill", "stroke", "cap", "join", "dash", "taper", "wobble", "trim", "size", "radius", "shadow", "glow",
  "gradientmap", "duotone", "threshold", "posterize", "invert", "tint", "halftone", "pixelate", "scramble", "zoomblur", "displace", "grit", "reflect", "echo",
  "turn", "clip", "flat", "fixed", "zindex", "mask", "step",
  "font", "weight", "color", "align", "tracking", "leading", "wrap", "fit", "figures", "decorative",
  "look", "zoom", "orbit", "roll", "dof",
  "exposure", "contrast", "saturation", "temperature", "vignette", "grain", "rgbsplit",
]);

/** The properties whose last values are colours that may be left out: from which place on one can stand, and how many of them. In these a `#` and digits at the end of the line are a colour, and not an ID. */
const LAST_COLORS: ReadonlyMap<string, LastColors> = new Map([["glow", { from: 1, most: 1 }], ["duotone", { from: 1, most: 1 }], ["threshold", { from: 1, most: 2 }]]);

/**
 * The properties with words behind their values that are about all of the line: how often a thing is drawn again, or how far
 * apart the copies of an echo are; the seed of its chance; how much the last copy has lost, and how much smaller it is.
 */
const OWN_WORDS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["scramble", new Set(["every", "seed"])], ["displace", new Set(["every"])], ["wobble", new Set(["every"])], ["echo", new Set(["every", "fade", "taper"])],
]);

/** The words that can follow the values of a step. */
const AFTER_VALUES: ReadonlySet<string> = new Set(["smooth", "every", "loop", "times", "hold"]);
/** The same for an effect that has words of its own. */
const AFTER_OWN: ReadonlySet<string> = new Set([...AFTER_VALUES, "seed"]);
const AFTER_ECHO: ReadonlySet<string> = new Set([...AFTER_VALUES, "fade", "taper"]);
/** The same for a motion that is added to a property. */
const MOVE_WORDS: ReadonlySet<string> = new Set(["every", "seed"]);
/** The words that say something about a whole line, all of them before its `at`. */
const BEFORE_AT: ReadonlySet<string> = new Set(["smooth", "every", "loop", "times", "seed", "ease", "over"]);
/** The words that can follow the numbers in the header of an element, where not all of them have to be there. Any other word there may be the name of a number. */
const AFTER_NUMBERS: readonly string[] = ["radius", "until"];

/** What says that something is as large as something else, by the element it goes with. */
const SIZED_BY: Readonly<Partial<Record<ElementKind, SizedBy["word"]>>> = { panel: "hug", rect: "around", ellipse: "around", line: "under" };

/** Reads the values of one step, up to one of the words that go on with the line. */
type Row = (what: string, ends: ReadonlySet<string>) => Value[];

export class Elements extends Values {
  /** Takes `at T`, `for D` or `until T` for the header of something that is there for a time. False when there is none of them here. */
  protected when(stmt: Timed): boolean {
    const t = this.tok;
    if ((isWord(t, "for") && stmt.until !== undefined) || (isWord(t, "until") && stmt.duration !== undefined)) {
      this.fail(t.span, '"for" says how long it is there, and "until" says when it is gone: write one of the two');
    }
    if (isWord(t, "at")) {
      this.once(t, stmt.at);
      this.pos++;
      stmt.at = this.time('a time after "at"');
    } else if (isWord(t, "for")) {
      this.once(t, stmt.duration);
      this.pos++;
      stmt.duration = this.scalar('a duration after "for"');
    } else if (isWord(t, "until")) {
      this.once(t, stmt.until);
      this.pos++;
      stmt.until = this.time('a time after "until"');
    } else return false;
    return true;
  }

  protected element(first: Token, kind: ElementKind, args: readonly string[]): ElementStmt {
    this.pos++;
    const stmt: ElementStmt = { kind: "element", element: kind, args: [], body: [], span: first.span };
    if (kind === "text" || kind === "path") {
      stmt.args.push(this.words(args[0]!));
    } else if (this.sizedBy(stmt)) {
      // It has its distances now, and no size.
    } else if (kind === "image") {
      stmt.args.push(this.nameValue(args[0]!));
    } else if (kind === "svg") {
      if (this.tok.kind === "str") this.fail(this.tok.span, `a drawing is declared at the top level, as svg NAME = ${quoteString(this.tok.value)}, and drawn by that name: svg NAME`);
      stmt.args.push(this.nameValue(args[0]!));
      if (this.startsNumber(this.tok)) stmt.args.push(this.scalar("the width of the drawing"));
    } else {
      for (const what of args) stmt.args.push(this.scalar(what));
    }
    for (;;) {
      const t = this.tok;
      if ((kind === "rect" || kind === "panel") && isWord(t, "radius")) {
        this.once(t, stmt.radius);
        this.pos++;
        stmt.radius = this.scalar('a corner radius after "radius"');
      } else if (!this.when(stmt)) break;
    }
    this.blockColon();
    return this.finish(stmt, first);
  }

  /** Takes `hug PX [PY]`, `around NAME [PX [PY]]` or `under NAME [GAP]` in the place of a size. False when there is none here. */
  private sizedBy(stmt: ElementStmt): boolean {
    const t = this.tok;
    if (t.kind !== "ident") return false;
    const own = SIZED_BY[stmt.element];
    if (t.name !== own) {
      const next = this.peek(1);
      if ((t.name === "around" || t.name === "under") && next.kind === "ident" && !RESERVED.has(next.name)) {
        this.fail(t.span, own === "around" || own === "under"
          ? `a ${stmt.element} goes ${own} something: write "${stmt.element} ${own} ${next.name}"`
          : '"around" goes with a rect or an ellipse, and "under" with a line');
      }
      return false;
    }
    this.pos++;
    if (own === "hug") {
      stmt.by = { word: own };
      stmt.args.push(this.firstNumber('how much space there is around what is in it, after "hug"'));
    } else {
      stmt.by = { word: own, name: this.nameValue(`the name of an element after "${own}", the ID at the end of its line`) };
      if (this.startsNumber(this.tok)) stmt.args.push(this.scalar("a distance"));
    }
    if (own !== "under" && stmt.args.length === 1 && this.startsNumber(this.tok)) stmt.args.push(this.scalar("a distance"));
    if (this.startsNumber(this.tok)) {
      this.fail(this.tok.span, own === "under" ? '"under" takes one distance, from the letters down to the line' : `"${own}" takes two distances at most: one to the sides, and one up and down`);
    }
    return true;
  }

  /** Whether one more number of a header can begin here, or what stands for one. `words` are those that can come after the numbers. */
  protected startsNumber(t: Token, words = AFTER_NUMBERS): boolean {
    if (t.kind === "ident") return !RESERVED.has(t.name) && !words.includes(t.name);
    return t.kind === "num" || t.kind === "var" || isPunct(t, "(") || isPunct(t, "-");
  }

  /** The number that a header begins with. One of the words after it with a number of its own says that it was left out. */
  protected firstNumber(what: string, words = AFTER_NUMBERS): Scalar {
    const t = this.tok;
    if (t.kind === "ident" && words.includes(t.name) && this.startsNumber(this.peek(1), words)) this.expected(what);
    return this.scalar(what);
  }

  protected em(first: Token): EmStmt {
    this.pos++;
    // An ID before the colon is told about where IDs are read.
    if (!isPunct(this.tok, ":") && (this.tok.kind !== "hash" || this.endsLine(1))) this.expected('":" after "em", and under it how the *marked* words look');
    this.blockColon();
    return this.finish({ kind: "em", body: [], span: first.span }, first);
  }

  protected prop(first: IdentToken): PropStmt {
    this.pos++;
    this.noHyphen(first);
    const from = this.pos;
    const own = OWN_WORDS.get(first.name);
    const stmt: PropStmt = { kind: "prop", name: first.name, nameSpan: first.span, chain: { start: [], steps: [] }, span: first.span };
    const row: Row = first.name === "gradientmap" ? (_, ends) => [this.map(ends)] : (what, ends) => this.tuple(what, ends, LAST_COLORS.get(first.name));
    const ends = own?.has("fade") ? AFTER_ECHO : AFTER_OWN;
    stmt.chain = own === undefined ? this.steps(`a value for "${first.name}"`, row) : this.steps(`a value for "${first.name}"`, (what) => row(what, ends), () => this.ownWord(stmt, own));
    if (first.name === "count") this.keepZeros(stmt.chain, from);
    if (isPunct(this.tok, ",") && !PROPERTIES.has(first.name) && suggest(first.name, [...PROPERTIES])?.suggestion === "gradientmap") {
      this.fail(first.span, `unknown property "${first.name}"`, "E202", correction(first.span, suggest(first.name, [...PROPERTIES])));
    }
    if (first.name === "echo" && stmt.every === undefined) this.expected('"every" and how long each copy is behind the next one, as in: echo 6 every 2f');
    this.startsAt(stmt.chain);
    return this.finish(stmt, first);
  }

  /** Reports a property that is written as in CSS, with a "-" in its name: "z-index". No name has one here. */
  private noHyphen(first: IdentToken): void {
    const words = [first.name];
    let end = first.span;
    for (let i = this.pos; isPunct(this.tokens[i]!, "-") && this.tokens[i]!.span.col === end.endCol; i += 2) {
      const next = this.tokens[i + 1]!;
      if (next.kind !== "ident" || next.span.col !== this.tokens[i]!.span.endCol) break;
      words.push(next.name);
      end = next.span;
    }
    if (words.length === 1) return;
    const joined = words.join("");
    const part = words.filter((word) => PROPERTIES.has(word)).at(-1);
    const found = suggest(joined, [...PROPERTIES]) ?? (part === undefined ? undefined : { suggestion: part, safe: false });
    const span = join(first.span, end);
    this.fail(span, `unknown property "${words.join("-")}": none has a "-" in its name`, "E202", correction(span, found));
  }

  /** Takes one of the `words` that an effect has behind its values, with what it says. False when there is none of them here. */
  private ownWord(stmt: PropStmt, words: ReadonlySet<string>): boolean {
    const t = this.tok;
    if (isWord(t, "every")) {
      this.once(t, stmt.every);
      this.pos++;
      stmt.every = this.scalar('a duration after "every"');
    } else if (isWord(t, "seed")) {
      this.once(t, stmt.seed);
      if (!words.has("seed")) this.fail(t.span, `a "${stmt.name}" has no seed of its own, only a "scramble" has: its chance comes from the "seed" of the piece`);
      this.pos++;
      stmt.seed = this.scalar('a number after "seed"');
    } else if (words.has("fade") && isWord(t, "fade")) {
      this.once(t, stmt.fade);
      this.pos++;
      stmt.fade = this.scalar('after "fade" how much the last copy has lost, as in "fade 80%"');
    } else if (words.has("taper") && isWord(t, "taper")) {
      this.once(t, stmt.taper);
      this.pos++;
      stmt.taper = this.scalar('after "taper" how much smaller the last copy is, as in "taper 100%"');
    } else return false;
    return true;
  }

  /** The values of a chain, its steps and how it starts again: all but its `at`. `own` takes what may stand among the last of that and is no part of it. */
  protected steps(what: string, row: Row = (what, ends) => this.tuple(what, ends), own?: () => boolean): Chain {
    const chain: Chain = { start: row(what, AFTER_VALUES), steps: [] };
    while (isPunct(this.tok, "->")) {
      if (chain.smooth) this.fail(this.tok.span, '"smooth" goes after the last value: it makes one move of all the steps');
      chain.steps.push(this.step(chain, row));
    }
    // Most lines end here, or go on with their "at".
    if (this.tok.kind === "ident" && this.tok.name !== "at") this.again(chain, own);
    const t = this.tok;
    if (isWord(t, "ease") || isWord(t, "over")) this.fail(t.span, `"${t.text}" shapes a "->" step, and there is none before it`);
    return chain;
  }

  /** Notes with how many decimals the numbers of a chain are written that end in zeros. `from` is where the chain begins. */
  private keepZeros(chain: Chain, from: number): void {
    const written = new Map(this.tokens.slice(from, this.pos).map((t) => [t.span.col, "text" in t ? t.text : ""]));
    for (const v of [...chain.start, ...chain.steps.flatMap((step) => ("hold" in step ? [] : step.values))]) {
      const decimals = v.kind === "num" ? /\.(\d*0)(?!\d)/.exec(written.get(v.span.col) ?? "")?.[1] : undefined;
      if (decimals !== undefined) (v as NumValue).digits = decimals.length;
    }
  }

  /** Takes `at T`, the last thing on the line of something that starts at a time. */
  protected startsAt(stmt: { at?: TimeExpr }): void {
    if (!isWord(this.tok, "at")) return;
    this.pos++;
    stmt.at = this.time('a time after "at"');
    const late = this.tok;
    if (late.kind === "ident" && BEFORE_AT.has(late.name)) this.fail(late.span, `"at" goes last on its line, so "${late.name}" goes before it`);
  }

  /** One step from its arrow on: values with their easing and duration, or a time in which nothing changes. */
  private step(chain: Chain, row: Row): MoveStep | HoldStep {
    const arrow = this.tok;
    this.pos++;
    if (isWord(this.tok, "hold") && this.isHold(this.peek(1))) {
      this.pos++;
      const hold = this.scalar('a duration after "hold"');
      const t = this.tok;
      if (isWord(t, "ease") || isWord(t, "over")) this.fail(t.span, `nothing changes in a "hold", so it has no "${t.text}": write how long it is, as in "hold 20f"`);
      return { hold, span: join(arrow.span, this.prevSpan()) };
    }
    const step: MoveStep = { values: row('a value after "->"', AFTER_VALUES), span: arrow.span };
    for (;;) {
      const t = this.tok;
      if (isWord(t, "ease")) {
        this.once(t, step.ease);
        this.pos++;
        this.easing(step);
      } else if (isWord(t, "over")) {
        this.once(t, step.over);
        this.pos++;
        step.over = this.scalar('a duration after "over"');
      } else if (isWord(t, "smooth")) {
        this.once(t, chain.smooth);
        this.pos++;
        chain.smooth = true;
      } else break;
    }
    step.span = join(arrow.span, this.prevSpan());
    if (chain.smooth) this.oneMove(chain);
    return step;
  }

  /** Whether the word "hold" before this is a step, and not the name of a value. */
  private isHold(next: Token): boolean {
    return this.startsValue(next) && !(next.kind === "ident" && AFTER_VALUES.has(next.name));
  }

  /** The steps before the last one of a `smooth` chain are only places it goes through. */
  private oneMove(chain: Chain): void {
    for (const step of chain.steps) {
      if ("hold" in step) this.fail(step.span, 'a "smooth" move goes through all its values without a stop, so it has no "hold" in it');
      if (step.ease !== undefined || step.over !== undefined) {
        this.fail(step.span, 'with "smooth" all the steps are one move, which has one easing and one duration: write them at the end, after "smooth"');
      }
    }
  }

  /** What follows "ease": a name, and in brackets right behind it what it is given. */
  protected easing(step: Moving): void {
    const name = this.tok;
    if (name.kind !== "ident" || RESERVED.has(name.name)) return this.expected('the name of an easing after "ease"');
    step.ease = name.name;
    step.easeSpan = name.span;
    this.pos++;
    const bracket = this.tok;
    if (!isPunct(bracket, "(")) return;
    if (bracket.span.col !== name.span.endCol) {
      this.fail(bracket.span, `the bracket of an easing touches its name: write "${name.name}("`, "E110", { fix: { ...name.span, col: name.span.endCol, endCol: bracket.span.col, text: "" } });
    }
    this.pos++;
    step.easeArgs = [];
    if (!isPunct(this.tok, ")")) {
      for (;;) {
        step.easeArgs.push(this.scalarInBrackets(`a number for "${name.name}"`));
        if (!isPunct(this.tok, ",")) break;
        this.pos++;
      }
    }
    this.close('"," or ")"');
  }

  /** `every D` or `loop`, and `times N`: how a chain starts again. */
  private again(chain: Chain, own?: () => boolean): void {
    let limit: Token | undefined;
    for (;;) {
      if (own?.()) continue;
      const t = this.tok;
      if (isWord(t, "every") || isWord(t, "loop")) {
        this.once(t, isWord(t, "loop") ? chain.loop : chain.every);
        if (chain.every !== undefined || chain.loop) this.fail(t.span, '"loop" starts again as soon as it is over, and "every" after a time: write one of the two');
        if (chain.steps.length === 0) this.fail(t.span, `there is nothing to do again: "${t.text}" goes with "->" steps`);
        this.pos++;
        if (isWord(t, "loop")) chain.loop = true;
        else chain.every = this.scalar('a duration after "every"');
      } else if (isWord(t, "times")) {
        this.once(t, chain.times);
        limit = t;
        this.pos++;
        chain.times = this.scalar('a number after "times"');
      } else break;
    }
    const t = this.tok;
    if (limit !== undefined && chain.every === undefined && !chain.loop) this.fail(limit.span, `"times" says how often something runs that starts again: it goes with ${own === undefined ? '"every" or "loop"' : '"loop"'}`);
    if (isWord(t, "smooth")) this.fail(t.span, chain.steps.length === 0 ? '"smooth" makes one curved move through several values, and there is no "->" here' : '"smooth" goes right after the last value');
    if (isWord(t, "hold")) this.fail(t.span, '"hold" is a step of its own: write "-> hold 20f"');
    if (chain.every !== undefined || chain.loop) {
      if (isWord(t, "ease") || isWord(t, "over")) this.fail(t.span, `"${t.text}" shapes the last step, so it goes before "${chain.loop ? "loop" : "every"}"`);
    }
  }

  /** `wiggle` or `sway`, the property it is added to, how far it goes, and how long it takes. */
  protected moveProp(first: IdentToken, move: "wiggle" | "sway"): MovePropStmt {
    this.pos++;
    const name = this.tok;
    if (name.kind !== "ident" || RESERVED.has(name.name)) return this.expected(`the property to ${move}, as in: ${move} rotate 5deg every 2s`);
    this.pos++;
    const stmt: MovePropStmt = {
      kind: "moveProp", move, name: name.name, nameSpan: name.span,
      amounts: this.tuple(`how far "${name.name}" goes to either side`, MOVE_WORDS), every: { kind: "lost", span: first.span }, span: first.span,
    };
    let every: Token | undefined;
    for (;;) {
      const t = this.tok;
      if (isWord(t, "every")) {
        this.once(t, every);
        this.pos++;
        every = t;
        stmt.every = this.scalar('a duration after "every"');
      } else if (isWord(t, "seed")) {
        this.once(t, stmt.seed);
        if (move === "sway") this.fail(t.span, 'a "sway" is the same every time: only a "wiggle" has a seed');
        this.pos++;
        stmt.seed = this.scalar('a number after "seed"');
      } else break;
    }
    if (every === undefined) this.expected(`"every" and how long one turn takes, as in: ${move} rotate 5deg every 2s`);
    this.startsAt(stmt);
    return this.finish(stmt, first);
  }

  protected flash(first: Token): FlashStmt {
    this.pos++;
    const stmt: FlashStmt = { kind: "flash", color: this.color("a colour"), duration: this.scalar("a duration"), span: first.span };
    if (isWord(this.tok, "at")) {
      this.pos++;
      stmt.at = this.time('a time after "at"');
    }
    return this.finish(stmt, first);
  }
}
