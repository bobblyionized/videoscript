/**
 * The headers of the layouts: a row, a stack, a grid and a ring, with what each
 * of them says about the places of its children.
 *
 * Built on parts.ts, as one of the classes that make up the parser (parser.ts
 * lists them): its children can come one after the other, as the copies of a
 * loop do. Only the form is read here. What becomes of it is for
 * compile/layouts.ts.
 */
import { suggest } from "../../compile/names.js";
import { correction } from "../../diagnostics.js";
import type { ElementStmt, LayoutKind, LayoutOptions } from "../ast.js";
import type { Token } from "../lexer.js";
import { describe } from "./cursor.js";
import { ELEMENTS } from "./elements.js";
import { Parts } from "./parts.js";

type Option = keyof LayoutOptions;

/** What each layout says by name. */
export const LAYOUT_OPTIONS: Readonly<Record<LayoutKind, readonly Option[]>> = {
  row: ["gap", "align"],
  stack: ["gap", "align"],
  grid: ["gap", "cell"],
  ring: ["start", "arc", "face"],
};
/** Why an option is not there for the layout it is written on: what does the same, or what it is for. */
const ELSEWHERE: Readonly<Record<Option, string>> = {
  gap: 'the children of a ring stand evenly around it, and its radius says how far apart: "gap" is for a row, a stack and a grid',
  align: '"align" is for a row and a stack',
  cell: '"cell" is how large the cells of a grid are',
  start: '"start" is where a ring begins',
  arc: '"arc" is how much of a ring there is',
  face: '"face" is where the children of a ring look',
};
/** All the words that can follow the numbers in the header of a layout. */
const wordsOf = (kind: LayoutKind): readonly string[] => [...LAYOUT_OPTIONS[kind], "stagger", "spread", "until"];
const isOption = (word: string): word is Option => Object.hasOwn(ELSEWHERE, word);

export class Layouts extends Parts {
  protected layout(first: Token, kind: LayoutKind): ElementStmt {
    this.pos++;
    const stmt: ElementStmt = { kind: "element", element: kind, args: [], body: [], span: first.span };
    for (const what of ELEMENTS.get(kind)!.args) stmt.args.push(this.firstNumber(what, wordsOf(kind)));
    const options: LayoutOptions = {};
    while (this.option(kind, options) || this.staggered(stmt, "child") || this.when(stmt));
    if (Object.keys(options).length > 0) stmt.layout = options;
    // How much later each child starts is worked out before the compiler sees it.
    if (stmt.stagger !== undefined) this.live = true;
    if (this.startsNumber(this.tok, wordsOf(kind))) this.stray(kind, this.tok);
    this.blockColon();
    return this.finish(stmt, first);
  }

  /** Reports a number without a name, or a word that is none of those a layout takes. */
  private stray(kind: LayoutKind, t: Token): never {
    const takes = LAYOUT_OPTIONS[kind].map((option) => `"${option}"`);
    const example = kind === "ring" ? "ring 200px start 90deg" : `${kind}${kind === "grid" ? " 3" : ""} gap 20px`;
    this.fail(t.span, `unexpected ${describe(t)}: what else a ${kind} takes has a name, ${takes.slice(0, -1).join(", ")} and ${takes.at(-1)!}, as in "${example}"`, "E110",
      t.kind === "ident" ? correction(t.span, suggest(t.name, wordsOf(kind))) : undefined);
  }

  /** Takes one of the things a layout says by name. False when there is none here. */
  private option(kind: LayoutKind, options: LayoutOptions): boolean {
    const t = this.tok;
    if (t.kind !== "ident" || !isOption(t.name)) return false;
    if (!LAYOUT_OPTIONS[kind].includes(t.name)) this.fail(t.span, ELSEWHERE[t.name]);
    this.once(t, options[t.name]);
    this.pos++;
    switch (t.name) {
      case "gap":
        options.gap = [this.scalar('how far apart things are, after "gap"')];
        if (kind === "grid" && this.startsNumber(this.tok, wordsOf(kind))) options.gap.push(this.scalar("how far apart the rows are"));
        break;
      case "cell":
        options.cell = [this.scalar('the width of a cell after "cell"'), this.scalar("the height of a cell")];
        break;
      case "start":
        options.start = this.scalar('the angle of the first child after "start"');
        break;
      case "arc":
        options.arc = this.scalar('an angle after "arc"');
        break;
      case "align":
      case "face":
        options[t.name] = this.nameValue(`a word after "${t.name}"`);
        break;
    }
    return true;
  }
}
