/**
 * What is drawn and how it changes: the header of an element, a property with
 * its steps, the block for the marked words of a text, and a flash.
 *
 * Built on values.ts, as one of the classes that make up the parser (parser.ts
 * lists them). The names of the elements and the properties are listed here;
 * statements.ts goes by them to decide what a line is.
 */
import type { Chain, ChainStep, ElementKind, ElementStmt, EmStmt, FlashStmt, PropStmt } from "../ast.js";
import type { IdentToken, Token } from "../lexer.js";
import { isPunct, isWord, join } from "./cursor.js";
import { RESERVED, Values } from "./values.js";

/** What each element takes after its keyword, named the way a message asks for it. */
export const ELEMENTS: ReadonlyMap<string, { kind: ElementKind; args: readonly string[] }> = new Map(
  ([
    ["group", []],
    ["panel", ["a width", "a height"]],
    ["rect", ["a width", "a height"]],
    ["ellipse", ["a width", "a height"]],
    ["poly", ["a number of sides", "a radius"]],
    ["star", ["a number of points", "an outer radius", "an inner radius"]],
    ["line", ["x1", "y1", "x2", "y2"]],
    ["path", ["the path data in quotes"]],
    ["text", ["the text in quotes"]],
    ["image", ["the name of an image"]],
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
  "pos", "scale", "rotate", "tilt", "opacity", "anchor", "blend", "blur", "motionblur", "fill", "stroke", "dash", "trim", "size", "radius", "shadow", "glow",
  "clip", "flat", "mask",
  "font", "weight", "color", "align", "tracking", "leading", "wrap", "fit", "figures",
  "look", "zoom", "orbit", "roll", "dof",
  "exposure", "contrast", "saturation", "temperature", "vignette", "grain", "rgbsplit",
]);

/** The properties whose last values are colours that may be left out, and how many of them. In these a `#` and digits at the end of the line are a colour, and not an ID. */
const LAST_COLORS: ReadonlyMap<string, number> = new Map([["glow", 1]]);

export class Elements extends Values {
  protected element(first: Token, kind: ElementKind, args: readonly string[]): ElementStmt {
    this.pos++;
    const stmt: ElementStmt = { kind: "element", element: kind, args: [], body: [], span: first.span };
    if (kind === "text" || kind === "path") {
      const t = this.tok;
      if (t.kind === "str") {
        stmt.args.push({ kind: "str", value: t.value, span: t.span });
        this.pos++;
      } else stmt.args.push(this.nameValue(args[0]!));
    } else if (kind === "image") {
      stmt.args.push(this.nameValue(args[0]!));
    } else {
      for (const what of args) stmt.args.push(this.scalar(what));
    }
    for (;;) {
      const t = this.tok;
      if ((kind === "rect" || kind === "panel") && isWord(t, "radius")) {
        this.once(t, stmt.radius);
        this.pos++;
        stmt.radius = this.scalar('a corner radius after "radius"');
      } else if (isWord(t, "at")) {
        this.once(t, stmt.at);
        this.pos++;
        stmt.at = this.time('a time after "at"');
      } else if (isWord(t, "for")) {
        this.once(t, stmt.duration);
        this.pos++;
        stmt.duration = this.scalar('a duration after "for"');
      } else break;
    }
    this.blockColon();
    return this.finish(stmt, first);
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
    const colors = LAST_COLORS.get(first.name) ?? 0;
    const chain: Chain = { start: this.tuple(`a value for "${first.name}"`, colors), steps: [] };
    for (;;) {
      const arrow = this.tok;
      if (!isPunct(arrow, "->")) break;
      this.pos++;
      const step: ChainStep = { values: this.tuple('a value after "->"', colors), span: arrow.span };
      for (;;) {
        const t = this.tok;
        if (isWord(t, "ease")) {
          this.once(t, step.ease);
          this.pos++;
          const name = this.tok;
          if (name.kind !== "ident" || RESERVED.has(name.name)) return this.expected('the name of an easing after "ease"');
          step.ease = name.name;
          step.easeSpan = name.span;
          this.pos++;
        } else if (isWord(t, "over")) {
          this.once(t, step.over);
          this.pos++;
          step.over = this.scalar('a duration after "over"');
        } else break;
      }
      step.span = join(arrow.span, this.prevSpan());
      chain.steps.push(step);
    }
    const t = this.tok;
    if (isWord(t, "at")) {
      this.pos++;
      chain.at = this.time('a time after "at"');
    } else if (isWord(t, "ease") || isWord(t, "over")) {
      this.fail(t.span, `"${t.text}" shapes a "->" step, and there is none before it`);
    }
    return this.finish({ kind: "prop", name: first.name, nameSpan: first.span, chain, span: first.span }, first);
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
