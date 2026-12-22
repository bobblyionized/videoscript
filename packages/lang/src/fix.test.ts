import { describe, expect, test } from "vitest";
import { compile, type CompileInput, type SourceMeta } from "./compile/compile.js";
import type { Diagnostic } from "./diagnostics.js";
import { applyFixes } from "./fix.js";
import * as lang from "./index.js";
import { parse } from "./syntax/parser.js";
import { BUNDLED_FONTS } from "./timeline/fonts.js";

const SOURCES: Record<string, SourceMeta | null> = {
  "a.png": { id: "aaaaaaaaaaaaaaaa", path: "a.png", kind: "image", duration: 0, width: 1920, height: 1080 },
};
const input = (text: string): CompileInput => ({ file: "t.vs", text, sources: SOURCES, fonts: [...BUNDLED_FONTS] });
const errors = (text: string): string[] => compile(input(text)).diagnostics.filter((d) => d.severity === "error").map((d) => d.code);

/** A diagnostic that carries a fix: replace columns `col` to `endCol` of `line` (or up to `endLine`) with `text`. */
function fix(line: number, col: number, endCol: number, text: string, endLine = line): Diagnostic {
  return {
    code: "E110", severity: "error", file: "t.vs", line, col, endLine, endCol, message: "made for the test",
    fix: { line, col, endLine, endCol, text },
  };
}
/** A diagnostic with nothing to apply. */
const plain: Diagnostic = { code: "E209", severity: "error", file: "t.vs", line: 1, col: 1, endLine: 1, endCol: 5, message: "no fix" };

describe("the plan's test", () => {
  test("applyFixes", () => {
    const text = 'project "t" 1080x1920 @30\nscene s for 1s:\n  rect 10 10:\n    scale 1 -> 2 ease snapp\n';
    const fixed = applyFixes(text, compile(input(text)).diagnostics);
    expect(fixed).toContain("ease snap\n");
    expect(compile(input(fixed)).diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  });
});

describe("applying fixes", () => {
  test("nothing to apply: the text comes back as it is", () => {
    const text = "one two\nthree\n";
    expect(applyFixes(text, [])).toBe(text);
    expect(applyFixes(text, [plain, { ...plain, suggestion: "wibble" }])).toBe(text);
    expect(applyFixes("", [])).toBe("");
  });

  test("replaces a range, deletes one, and inserts at a point", () => {
    expect(applyFixes("one two three\n", [fix(1, 5, 8, "2")])).toBe("one 2 three\n");
    expect(applyFixes("one two three\n", [fix(1, 4, 8, "")])).toBe("one three\n");
    expect(applyFixes("one two three\n", [fix(1, 5, 5, "and ")])).toBe("one and two three\n");
    expect(applyFixes("one two three\n", [fix(1, 1, 1, "> ")])).toBe("> one two three\n");
    expect(applyFixes("one two three\n", [fix(1, 14, 14, "!")])).toBe("one two three!\n");
  });

  test("several fixes on one line are all applied, whatever their lengths", () => {
    const text = "aa bb cc dd\n";
    const fixes = [fix(1, 1, 3, "first"), fix(1, 4, 6, ""), fix(1, 7, 9, "c"), fix(1, 10, 12, "the last one")];
    expect(applyFixes(text, fixes)).toBe("first  c the last one\n");
  });

  test("fixes on several lines are all applied", () => {
    const text = "aa\nbb\ncc\n";
    expect(applyFixes(text, [fix(1, 1, 3, "x"), fix(2, 1, 3, "longer"), fix(3, 1, 3, "")])).toBe("x\nlonger\n\n");
  });

  test("the order of the diagnostics does not matter", () => {
    const text = "aa bb cc dd\nee ff\n";
    const fixes = [fix(1, 1, 3, "first"), fix(1, 4, 6, ""), fix(1, 7, 9, "c"), fix(1, 10, 12, "the last one"), fix(2, 4, 6, "FF"), plain];
    const expected = "first  c the last one\nee FF\n";
    expect(applyFixes(text, fixes)).toBe(expected);
    expect(applyFixes(text, [...fixes].reverse())).toBe(expected);
    expect(applyFixes(text, [fixes[3]!, fixes[0]!, fixes[5]!, fixes[4]!, fixes[2]!, fixes[1]!])).toBe(expected);
  });

  test("fixes that touch end to start are both applied", () => {
    expect(applyFixes("abcdef\n", [fix(1, 1, 4, "X"), fix(1, 4, 7, "Y")])).toBe("XY\n");
    // An insertion at either edge of a replaced range is beside it, not inside it.
    expect(applyFixes("abcdef\n", [fix(1, 3, 5, "X"), fix(1, 3, 3, "<"), fix(1, 5, 5, ">")])).toBe("ab<X>ef\n");
  });

  test("of two fixes that overlap, the one that starts first is applied and the other is left for the next round", () => {
    const text = "abcdefgh\n";
    const a = fix(1, 2, 6, "X");
    const b = fix(1, 4, 8, "Y");
    expect(applyFixes(text, [a, b])).toBe("aXfgh\n");
    expect(applyFixes(text, [b, a])).toBe("aXfgh\n");
    // An insertion inside a range that is being replaced has nowhere to go.
    expect(applyFixes(text, [a, fix(1, 4, 4, "!")])).toBe("aXfgh\n");
    // One fix inside another.
    expect(applyFixes(text, [fix(1, 1, 9, "all"), fix(1, 3, 4, "c")])).toBe("all\n");
    // Fixes that do not overlap anything are still applied around the one that was dropped.
    expect(applyFixes(text, [a, b, fix(1, 8, 9, "H"), fix(1, 1, 2, "A")])).toBe("AXfgH\n");
  });

  test("the same fix given twice is applied once", () => {
    expect(applyFixes("one two\n", [fix(1, 5, 8, "2"), fix(1, 5, 8, "2")])).toBe("one 2\n");
    expect(applyFixes("one two\n", [fix(1, 5, 5, "and "), fix(1, 5, 5, "and ")])).toBe("one and two\n");
  });

  test("of two different insertions at one point, the first given is applied", () => {
    expect(applyFixes("one two\n", [fix(1, 5, 5, "a "), fix(1, 5, 5, "b ")])).toBe("one a two\n");
    expect(applyFixes("one two\n", [fix(1, 5, 5, "b "), fix(1, 5, 5, "a ")])).toBe("one b two\n");
  });

  test("of two different replacements of one range, the first given is applied", () => {
    expect(applyFixes("one two\n", [fix(1, 5, 8, "2"), fix(1, 5, 8, "deux")])).toBe("one 2\n");
    expect(applyFixes("one two\n", [fix(1, 5, 8, "deux"), fix(1, 5, 8, "2")])).toBe("one deux\n");
  });

  test("a fix can span lines", () => {
    expect(applyFixes("one\ntwo\nthree\n", [fix(1, 3, 2, "-", 2)])).toBe("on-wo\nthree\n");
    expect(applyFixes("one\ntwo\nthree\n", [fix(1, 4, 1, " ", 2), fix(2, 4, 1, " ", 3)])).toBe("one two three\n");
  });

  test("Windows line endings: columns count from the start of the line, and the line endings stay", () => {
    const text = "one two\r\nthree four\r\n";
    expect(applyFixes(text, [fix(1, 5, 8, "2"), fix(2, 1, 6, "3"), fix(2, 11, 11, "!")])).toBe("one 2\r\n3 four!\r\n");
  });

  test("a text with no final line break, and a fix at the very end", () => {
    expect(applyFixes("one two", [fix(1, 5, 8, "2")])).toBe("one 2");
    expect(applyFixes("one two", [fix(1, 8, 8, "!")])).toBe("one two!");
    expect(applyFixes("one\n", [fix(2, 1, 1, "two\n")])).toBe("one\ntwo\n");
  });

  test("columns count UTF-16 code units, as the lexer's do", () => {
    // U+20000 is one character and two code units.
    const text = 'music "\u{20000}" wrong\n';
    const [d] = parse(text, "t.vs").diagnostics;
    expect(d).toMatchObject({ code: "E110", line: 1, col: 12, endCol: 17 });
    expect(applyFixes(text, [fix(d!.line, d!.col, d!.endCol, "#right")])).toBe('music "\u{20000}" #right\n');
  });

  test("a fix that points outside the text is ignored, and the others are still applied", () => {
    const text = "one two\nthree\n";
    const good = fix(1, 5, 8, "2");
    for (const bad of [
      fix(9, 1, 2, "x"), fix(0, 1, 2, "x"), fix(-1, 1, 2, "x"), fix(1, 0, 2, "x"), fix(1, 9, 10, "x"), fix(1, 5, 20, "x"), fix(1, 6, 3, "x"),
      fix(2, 1, 1, "x", 1), fix(1, 1.5, 3, "x"), fix(1, Number.NaN, 3, "x"), fix(1, 1, Number.POSITIVE_INFINITY, "x"), fix(1, 1, 1, "x", 99),
    ]) {
      expect(applyFixes(text, [bad]), JSON.stringify(bad.fix)).toBe(text);
      expect(applyFixes(text, [bad, good]), JSON.stringify(bad.fix)).toBe("one 2\nthree\n");
      expect(applyFixes(text, [good, bad]), JSON.stringify(bad.fix)).toBe("one 2\nthree\n");
    }
  });

  test("the diagnostics are not changed", () => {
    const fixes = [fix(1, 5, 8, "2"), fix(1, 1, 4, "1"), plain];
    const copy = JSON.parse(JSON.stringify(fixes)) as Diagnostic[];
    applyFixes("one two\n", fixes);
    expect(fixes).toEqual(copy);
  });
});

describe("the package", () => {
  test("exports applyFixes", () => {
    expect(lang.applyFixes).toBe(applyFixes);
  });
});

describe("the fixes the parser and the compiler offer", () => {
  test("a misspelt statement", () => {
    const text = 'project "t" 1080x1920 @30\nscne s for 1s:\n  rect 10 10\n';
    const fixed = applyFixes(text, compile(input(text)).diagnostics);
    expect(fixed).toBe('project "t" 1080x1920 @30\nscene s for 1s:\n  rect 10 10\n');
    expect(errors(fixed)).toEqual([]);
  });

  test("an ID written before the colon of a header", () => {
    const text = 'project "t" 1080x1920 @30\nscene s for 1s:\n  rect 10 10 #box:\n    fill red\n';
    const fixed = applyFixes(text, compile(input(text)).diagnostics);
    expect(fixed).toBe('project "t" 1080x1920 @30\nscene s for 1s:\n  rect 10 10 :  #box\n    fill red\n');
    expect(errors(fixed)).toEqual([]);
  });

  test("an ID with a hyphen keeps its name, with an underscore, and is never turned into a comment", () => {
    const of = (line: string): { text: string; codes: string[]; message: string } => {
      const text = `project "t" 1080x1920 @30\nscene s for 1s:\n${line}\n`;
      const { diagnostics } = parse(text, "t.vs");
      return { text: applyFixes(text, diagnostics).split("\n").slice(2, -1).join("\n"), codes: diagnostics.map((d) => d.code), message: diagnostics[0]?.message ?? "" };
    };
    const card = of("  rect 9 9:  #my-card\n    fill red");
    expect(card.codes).toEqual(["E110"]);
    expect(card.message).toBe('an ID has letters, digits and "_" only: "#my-card" has a hyphen');
    expect(card.text).toBe("  rect 9 9:  #my_card\n    fill red");
    expect(errors(`project "t" 1080x1920 @30\nscene s for 1s:\n${card.text}\n`)).toEqual([]);
    // Wherever an ID can stand, with digits and with more than one hyphen.
    expect(of("  rect 9 9  #a-2-b").text).toBe("  rect 9 9  #a_2_b");
    expect(of("  rect 9 9:\n    opacity 50%  #half-way").text).toBe("  rect 9 9:\n    opacity 50%  #half_way");
    expect(of("  rect 9 9:  #my-card  # the card\n    fill red").text).toBe("  rect 9 9:  #my_card  # the card\n    fill red");
    expect(of("  rect 9 9 #my-card:\n    fill red").text).toBe("  rect 9 9 :  #my_card\n    fill red");
    // Words after it: that is a comment without its space, hyphen or not.
    expect(of("  rect 9 9  #see-through part of the card").text).toBe("  rect 9 9  # see-through part of the card");
  });
  test("a comment that lacks its space", () => {
    const text = 'project "t" 1080x1920 @30\nscene s for 1s:\n  rect 10 10 #a square\n';
    const fixed = applyFixes(text, compile(input(text)).diagnostics);
    expect(fixed).toBe('project "t" 1080x1920 @30\nscene s for 1s:\n  rect 10 10 # a square\n');
    expect(errors(fixed)).toEqual([]);
  });

  test("misspellings of every kind, on several lines, in one pass", () => {
    const text = [
      'project "t" 1080x1920 @30',
      "palette ink #0d0d0e",
      'image badge = "a.png"',
      "let half = 15f",
      "mark hit at 10f",
      "scene one for 1s:",
      "  rect 10 10 at hitt:",
      "    scael 1 -> 2 ease snapp",
      "    fill inck",
      "    blend screan",
      "  image bagde for halff",
      '  text "x":',
      '    font "inter"',
      "  flash white 2f at one.strat",
      "",
    ].join("\n");
    const before = compile(input(text)).diagnostics.filter((d) => d.severity === "error");
    // The image line has two mistakes, the name and the time, and so two fixes on one line.
    expect(before.map((d) => [d.code, d.line])).toEqual([["E205", 7], ["E202", 8], ["E201", 9], ["E209", 10], ["E201", 11], ["E201", 11], ["E208", 13], ["E205", 14]]);
    // The mark and the colour have a suggestion only: which of their own names was meant is the author's to say.
    expect(before.filter((d) => d.fix === undefined).map((d) => [d.line, d.suggestion])).toEqual([[7, "hit"], [9, "ink"]]);
    const once = applyFixes(text, before);
    expect(once).toBe([
      'project "t" 1080x1920 @30',
      "palette ink #0d0d0e",
      'image badge = "a.png"',
      "let half = 15f",
      "mark hit at 10f",
      "scene one for 1s:",
      "  rect 10 10 at hitt:",
      "    scale 1 -> 2 ease snapp",
      "    fill inck",
      "    blend screen",
      "  image badge for half",
      '  text "x":',
      '    font "Inter"',
      "  flash white 2f at one.start",
      "",
    ].join("\n"));
    // A property reports one problem at a time, so the easing that was hidden behind the misspelt name comes out in the second round.
    expect(errors(once)).toEqual(["E205", "E203", "E201"]);
    const twice = applyFixes(once, compile(input(once)).diagnostics);
    expect(twice).toBe(once.replace("ease snapp", "ease snap"));
    // And then there is nothing left that is not the author's to do.
    expect(errors(twice)).toEqual(["E205", "E201"]);
    expect(applyFixes(twice, compile(input(twice)).diagnostics)).toBe(twice);
  });

  test("the same on a file with Windows line endings", () => {
    const text = 'project "t" 1080x1920 @30\r\nscene s for 1s:\r\n  rect 10 10:\r\n    scale 1 -> 2 ease snapp\r\n';
    const fixed = applyFixes(text, compile(input(text)).diagnostics);
    expect(fixed).toBe('project "t" 1080x1920 @30\r\nscene s for 1s:\r\n  rect 10 10:\r\n    scale 1 -> 2 ease snap\r\n');
  });
});
