import { describe, expect, test } from "vitest";
import type { Span } from "./ast.js";
import { lex, quoteString, type Token } from "./lexer.js";

const tokens = (src: string): Token[] => lex(src, () => {});
const kinds = (src: string) => tokens(src).map((t) => t.kind);
/** The codes the lexer reports for a text. */
function reported(src: string): string[] {
  const out: string[] = [];
  lex(src, (code) => out.push(code));
  return out;
}

describe("lexer", () => {
  test("a line becomes its tokens, a newline, and the file ends with eof", () => {
    expect(kinds("zoom 100% -> 120% ease snap\n")).toEqual(["ident", "num", "punct", "num", "ident", "ident", "newline", "eof"]);
    expect(kinds("")).toEqual(["eof"]);
    expect(kinds("lens 50")).toEqual(["ident", "num", "newline", "eof"]);
  });
  test("every token kind", () => {
    expect(kinds('project "halo" 1080x1920 @60\n')).toEqual(["ident", "str", "size", "fps", "newline", "eof"]);
    expect(kinds("mark a at @17:3.2\n")).toEqual(["ident", "ident", "ident", "mpos", "newline", "eof"]);
    expect(kinds("fill linear(#fff, ink, 45deg)  #k1  # note\n")).toEqual(["ident", "ident", "punct", "hash", "punct", "ident", "punct", "num", "punct", "hash", "comment", "newline", "eof"]);
    expect(kinds("let a = -1\n")).toEqual(["ident", "ident", "punct", "num", "newline", "eof"]);
  });
  test("tokens keep their source text and position", () => {
    const [name, value] = tokens("  pos -90px\n").filter((t) => t.kind === "ident" || t.kind === "num");
    expect(name).toMatchObject({ kind: "ident", name: "pos", text: "pos", span: { line: 1, col: 3, endLine: 1, endCol: 6 } satisfies Span });
    expect(value).toMatchObject({ kind: "num", value: -90, unit: "px", sign: "-", text: "-90px", span: { line: 1, col: 7, endLine: 1, endCol: 12 } });
  });
  test("a sign belongs to the number it touches; an arrow is one token", () => {
    expect(tokens("a end-6f\n").slice(1, 3)).toMatchObject([{ kind: "ident", name: "end" }, { kind: "num", value: -6, sign: "-", unit: "f" }]);
    expect(tokens("a 1->2\n").slice(1, 4)).toMatchObject([{ kind: "num", value: 1 }, { kind: "punct", text: "->" }, { kind: "num", value: 2 }]);
    expect(tokens("a x - y + z\n").filter((t) => t.kind === "punct").map((t) => t.text)).toEqual(["-", "+"]);
  });
  test("names may carry dots", () => {
    expect(tokens("ease spring.default\n")[1]).toMatchObject({ kind: "ident", name: "spring.default" });
  });
  test("indent and dedent tokens balance, also at the end of the file", () => {
    const list = kinds("scene s for 2s:\n  group:\n    rect 1 1\n");
    expect(list.filter((k) => k === "indent")).toHaveLength(2);
    expect(list.filter((k) => k === "dedent")).toHaveLength(2);
    expect(list.slice(-3)).toEqual(["dedent", "dedent", "eof"]);
  });
  test("blank and comment lines are tokens of their own and never open a block", () => {
    expect(kinds("lens 50\n\n    # deep\nlens 35\n")).toEqual(["ident", "num", "newline", "blank", "newline", "comment", "newline", "ident", "num", "newline", "eof"]);
  });
  test("lines before the first line of a block come after its indent", () => {
    expect(kinds("group:\n\n# c\n  pos 1 2\n")).toEqual(["ident", "punct", "newline", "indent", "blank", "newline", "comment", "newline", "ident", "num", "num", "newline", "dedent", "eof"]);
  });
  test("a lexical error ends the line with an error token and lexing goes on", () => {
    expect(kinds('note "open\nlens 50\n')).toEqual(["ident", "error", "newline", "ident", "num", "newline", "eof"]);
    expect(reported('note "open\nlens $\nzoom 10pt\n')).toEqual(["E103", "E101", "E204"]);
  });
  test("a tab in indentation is reported, counts as one column, and the line is still lexed", () => {
    expect(reported("group:\n\tpos 1 2\n")).toEqual(["E102"]);
    expect(kinds("group:\n\tpos 1 2\n")).toEqual(["ident", "punct", "newline", "indent", "ident", "num", "num", "newline", "dedent", "eof"]);
  });
  test("a width that matches no open block is marked, not reported, and the line is still lexed", () => {
    const src = "group:\n    pos 1 2\n  pos 3 4\n";
    expect(reported(src)).toEqual([]);
    expect(kinds(src)).toEqual(["ident", "punct", "newline", "indent", "ident", "num", "num", "newline", "dedent", "misdent", "ident", "num", "num", "newline", "eof"]);
    expect(tokens(src).find((t) => t.kind === "misdent")!.span).toEqual({ line: 3, col: 1, endLine: 3, endCol: 3 });
  });
});

describe("quoteString", () => {
  test("writes a string the lexer reads back unchanged", () => {
    for (const value of ["", "Halo One", 'She said "hi"', "back\\slash", "two\nlines", "assets/odd name ünï.png", '\\"\n\\\\', "# not a comment"]) {
      const quoted = quoteString(value);
      expect(quoted).not.toContain("\n");
      expect(tokens(`note ${quoted}\n`)[1], quoted).toMatchObject({ kind: "str", value, text: quoted });
    }
  });
  test("plain text is only wrapped in quotes", () => {
    expect(quoteString("Halo One")).toBe('"Halo One"');
  });
});
