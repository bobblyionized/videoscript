import { describe, expect, it } from "vitest";
import { workedOn } from "../../../../tests/helpers/time.js";
import { collectRefs, compile, type CompileInput } from "../compile/compile.js";
import { Findings } from "../compile/findings.js";
import { Declarations } from "../compile/scope.js";
import { formatDiagnostic } from "../diagnostics.js";
import { explainAt } from "../explain.js";
import { applyFixes } from "../fix.js";
import { format, formatUnchecked } from "../fmt.js";
import { boxFonts } from "../fonts/boxes.js";
import type { File, IdentValue, Stmt, StmtBase } from "../syntax/ast.js";
import { parse } from "../syntax/parser.js";
import { compileOk, inputOf } from "../testing.js";
import type { Layer, Timeline } from "../timeline/ir.js";
import { expand } from "./expand.js";

const indented = (body: string): string => body.split("\n").map((l) => (l === "" ? l : `  ${l}`)).join("\n");
/** A piece of one second. The first line of `top` is line 2, and the scene is on the line after its last. */
const piece = (top: string, body: string): string => `project "t" 100x100 @10\n${top === "" || top.endsWith("\n") ? top : `${top}\n`}scene a for 1s:\n${indented(body)}\n`;
const input = (source: string): CompileInput => inputOf(source);
const errorsOf = (source: string, includes?: Record<string, string>) =>
  compile({ ...input(source), ...(includes && { includes }) }).diagnostics.filter((d) => d.severity === "error");
const codesOf = (source: string): string[] => errorsOf(source).map((d) => `${d.code} ${d.line}:${d.col}`);
const messagesOf = (source: string): string[] => errorsOf(source).map((d) => d.message);

const rest = (layer: Layer): Record<string, number> => Object.fromEntries(Object.entries(layer.tracks).map(([name, track]) => [name, track!.keys[0]!.v]));
/** The first track values of a rect that has these lines. */
const at = (top: string, lines: string): Record<string, number> => rest(compileOk(piece(top, `rect 10 10:\n  ${lines.split("\n").map((l) => l.trim()).join("\n  ")}`)).layers[0]!);
const groups = (tl: Timeline): Layer[] => tl.layers.filter((l) => l.kind === "group");
const places = (body: string, top = ""): [number, number][] => groups(compileOk(piece(top, body))).map((l) => [l.tracks.posX?.keys[0]!.v ?? NaN, l.tracks.posY?.keys[0]!.v ?? NaN]);
const wordsOf = (body: string, top = ""): (string | null)[] => compileOk(piece(top, body)).layers.filter((l) => l.kind === "text").map((l) => l.words);
const ids = (top: string, body: string): string[] => compileOk(piece(top, body)).layers.map((l) => l.id);

const chip = `def chip(label, tint = white):
  rect 60 20:  #plate
    fill tint
  text label
`;

describe("the plan's tests", () => {
  it("makes a group of a part", () => {
    const tl = compileOk(piece(chip, `use chip("New", tint=red) at 5f:  #new\n    pos 10px 20px`));
    expect(tl.layers.map((l) => [l.kind, l.parent])).toEqual([["group", null], ["shape", "new"], ["text", "new"]]);
    expect(tl.layers.slice(0, 2).map((l) => l.id)).toEqual(["new", "new.plate"]);
    expect(tl.layers[0]).toMatchObject({ start: 5 });
    expect(tl.layers[1]!.fill).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
  });
  it("writes a style's lines where it is used, and lets the element's own win", () => {
    const style = `def small:\n  rotate 5deg\n  opacity 50%\n`;
    expect(at(style, "use small\n    opacity 80%")).toMatchObject({ rotate: 5, opacity: 0.8 });
  });
  it("counts copies", () => {
    const tl = compileOk(piece("", `repeat 3:  #dot\n    pos ($i * 10px) (100% * $t)\n    ellipse 4 4`));
    expect(tl.layers.filter((l) => l.kind === "group").map((l) => [l.id, l.tracks.posX!.keys[0]!.v, l.tracks.posY!.keys[0]!.v]))
      .toEqual([["dot.1", 0, 0], ["dot.2", 10, 50], ["dot.3", 20, 100]]);
  });
  it("counts in two directions", () => expect(places("repeat 2x2:\n    pos ($col * 10px) ($row * 10px)\n    rect 4 4")).toEqual([[0, 0], [10, 0], [0, 10], [10, 10]]));
  it("gives each copy the time that is written on the loop", () => {
    const tl = compileOk(piece("", "repeat 2 at 3f for 4f:  #d\n    rect 4 4"));
    expect(tl.layers.filter((l) => l.kind === "group").map((l) => [l.parent, l.start, l.end])).toEqual([[null, 3, 7], [null, 3, 7]]);
  });
  it("goes through a list of pairs", () => expect(wordsOf(`each word, tint in "a" red, "b" blue:\n    text word:\n      color tint`)).toEqual(["a", "b"]));
  it("reports one mistake once", () => {
    expect(codesOf(piece(`def bad:\n  rect 10 10:\n    fil red\n`, "repeat 30:\n    use bad"))).toEqual(["E202 4:5"]);
  });
  it.each([
    ["def a:\n  use b\ndef b:\n  use a\n", "use a", "E306"], ["", "repeat 100000:\n    rect 1 1", "E209"],
    ["", "repeat 200:\n    repeat 200:\n      rect 1 1", "E209"], ["", 'use chp("x")', "E201"], [chip, "use chip()", "E110"],
  ])("stops a runaway or broken script quickly: %#", (top, body, code) => {
    expect(workedOn(() => expect(codesOf(piece(top, body))[0]).toMatch(new RegExp(`^${code} `)))).toBeLessThan(1000);
  });
  it("names the included file in a diagnostic", () => {
    const r = compile({ ...input('project "t" 100x100 @10\ninclude "parts.vs"\nscene a for 1s:\n  use dot\n'), includes: { "parts.vs": "def dot:\n  elipse 4 4\n" } });
    expect(r.diagnostics[0]).toMatchObject({ code: "E202", file: "parts.vs", line: 2 });
  });
  it.each(["use dot", "use dot at 2f", "use dot:\n  scale 50%"])("takes a part whose only element is misspelt for a part, not for a style: %s", (use) => {
    expect(errorsOf(piece("def dot:\n  elipse 4 4\n", use)).map(formatDiagnostic)).toEqual(['E202 t.vs:3:3 unknown property "elipse" → did you mean "ellipse"? fix: 3:3-3:9="ellipse"']);
  });
});

describe("parts", () => {
  it("takes values by place and by name, and works out a default from what came before", () => {
    const part = "def bar(w, h = (w / 2), tint = white):\n  rect w h:\n    fill tint\n";
    const shapes = (body: string) => compileOk(piece(part, body)).layers.filter((l) => l.kind === "shape").map((l) => l.shape);
    expect(shapes("use bar(40)\nuse bar(40, 6)\nuse bar(h=2, w=8)\nuse bar(4 * 5, tint=red)")).toMatchObject([{ w: 40, h: 20 }, { w: 40, h: 6 }, { w: 8, h: 2 }, { w: 20, h: 10 }]);
  });

  it.each([
    ["use chip", 'needs "label"'], ["use chip()", 'needs "label"'], ['use chip("a", red, 3)', "takes 2 values"], ['use chip("a", label="b")', '"label" is given twice'],
    ['use chip("a", tnt=red)', 'has no "tnt"'], ['use chip(tint=red, "a")', "by name"], ['use chip("a", tint=red, tint=red)', "given twice"],
  ])("says what is wrong with %s", (line, part) => expect(messagesOf(piece(chip, line))).toEqual([expect.stringContaining(part)]));

  it("offers the name that was probably meant", () => {
    const fixed = (source: string): string => applyFixes(source, compile(input(source)).diagnostics);
    expect(fixed(piece(chip, 'use chp("a")'))).toBe(piece(chip, 'use chip("a")'));
    expect(errorsOf(piece(chip, 'use chip("a", tnt=red)'))[0]).toMatchObject({ suggestion: "tint" });
  });

  it("sees the names of the file and its own, and not those of where it is used", () => {
    const part = "let gap = 7px\ndef inner:\n  rect 4 4:\n    pos gap 0px\ndef outer(gap):\n  use inner\n  rect 4 4:\n    pos gap 0px\n";
    expect(compileOk(piece(part, "use outer(20px)")).layers.filter((l) => l.kind === "shape").map((l) => rest(l).posX)).toEqual([7, 20]);
  });

  it("can be given a let, a mark, a point in time, a word or a palette colour", () => {
    const top = "palette tint #ff0000\nlet gap = 6px\nmark hit at 2f\ndef dot(c, x, when, how):\n  ellipse 4 4 at when:\n    fill c\n    pos (x * 2) 0px\n    blend how\n";
    const shape = compileOk(piece(top, "use dot(tint, gap, hit, screen)\nuse dot(mix(tint, black, 50%), gap / 2, (hit + 3f), add)")).layers.filter((l) => l.kind === "shape");
    expect(shape.map((l) => [l.start, rest(l).posX, l.blend])).toEqual([[2, 12, "screen"], [5, 6, "add"]]);
    expect(shape[0]!.fill).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
  });

  it("does not confuse a colour it is given with a parameter of the same name", () => {
    const top = "palette tint #00ff00\ndef dot(tint):\n  ellipse 4 4:\n    fill mix(tint, tint, 50%)\n";
    expect(compileOk(piece(top, "use dot(tint)")).layers[1]!.fill).toMatchObject({ color: [0, 1, 0, 1] });
  });

  it("is a group like any other: it takes at, for, properties and styles, and its own lines give way to them", () => {
    const top = "def tilted:\n  rotate 30deg\ndef box:\n  pos 1px 1px\n  scale 50%\n  rect 4 4\n";
    const tl = compileOk(piece(top, "use box at 2f for 3f:  #b\n  use tilted\n  pos 9px 9px"));
    expect(tl.layers[0]).toMatchObject({ id: "b", kind: "group", start: 2, end: 5 });
    expect(rest(tl.layers[0]!)).toEqual({ rotate: 30, posX: 9, posY: 9, scaleX: 0.5, scaleY: 0.5 });
  });

  it("can use another part, and gives an ID inside it the way to it", () => {
    const top = `${chip}def pair(a, b):\n  use chip(a)  #left\n  use chip(b):  #right\n    pos 10px 0px\n`;
    expect(ids(top, 'use pair("x", "y")  #both')).toEqual(["both", "both.left", "both.left.plate", "a/both.left/2", "both.right", "both.right.plate", "a/both.right/2"]);
  });

  it("keeps the IDs of a part apart, whether or not its uses have one", () => {
    const tl = compileOk(piece(chip, 'use chip("a")\nuse chip("b")\nrepeat 2:\n  use chip("c")'));
    expect(new Set(tl.layers.map((l) => l.id)).size).toBe(tl.layers.length);
    expect(tl.layers.slice(0, 3).map((l) => l.id)).toEqual(["a/1", "a/1.plate", "a/1/2"]);
    // What is in a copy is named after the group the copy is.
    for (const l of tl.layers) if (l.parent !== null) expect(l.id.startsWith(`${l.parent}.`) || l.id.startsWith(`${l.parent}/`), l.id).toBe(true);
  });

  it.each([
    ["text \"x\":\n  use chip(\"a\")", "E110", "only a group"], ["use chip(\"a\"):\n  rect 4 4", "E110", "def"],
    ["use small at 2f", "E110", "a style"], ["use small for 2f", "E110", "a style"], ["use small  #s", "E110", "a style"], ["use small:\n  pos 1px 1px", "E110", "a style"],
  ])("cannot stand everywhere: %s", (body, code, part) => {
    const [first, ...others] = errorsOf(piece(`${chip}def small:\n  opacity 50%\n`, body));
    expect(first).toMatchObject({ code, message: expect.stringContaining(part) });
    expect(others).toEqual([]);
  });

  it("is defined once, at the top level, and with names that are free", () => {
    expect(codesOf("project \"t\" 100x100 @10\ndef a:\n  pos 1px 1px\ndef a:\n  pos 2px 2px\nscene s for 1s:\n  rect 1 1:\n    use a\n")).toEqual(["E206 4:5"]);
    expect(codesOf(piece("", "def a:\n  rect 1 1"))).toEqual(["E110 3:3"]);
    expect(codesOf(piece("def a(x, x):\n  rect x x\n", "use a(1, 2)"))).toEqual(["E206 2:10"]);
    expect(codesOf(piece("def a(end):\n  rect 1 1 at end\n", "use a(1)"))).toEqual(["E206 2:7"]);
    expect(codesOf(piece("def a\n", "rect 1 1"))).toEqual(["E110 2:6"]);
    expect(codesOf(piece("def a():\n", "rect 1 1"))).toEqual(["E102 2:8"]);
  });

  it("warns of one that is never used", () => {
    const { diagnostics } = compile(input(piece("def a:\n  rect 1 1\ndef b:\n  use a\n", "rect 1 1")));
    expect(diagnostics.map((d) => `${d.code} ${d.line}:${d.col}`)).toEqual(["W401 4:5"]);
    // What only that part names is not said to be unused as well.
    const named = 'palette sea #123456\nlet w = 4\nimage pic = "a.png"\ndef a:\n  rect w (w * 2):\n    fill sea\n  image pic\n';
    expect(compile({ ...input(piece(named, "rect 1 1")), sources: {} }).diagnostics.map((d) => d.code)).toEqual(["W405", "W401"]);
  });

  describe("by a name that is handed on", () => {
    const things = "def dot(c = white):\n  ellipse 4 4:\n    fill c\ndef bar:\n  rect 9 2\n";
    const kinds = (body: string, top = things): string[] => compileOk(piece(top, body)).layers.flatMap((l) => (l.kind === "shape" ? [l.shape!.kind] : []));

    it("is the part that the loop has for that copy", () => {
      const said = compileOk(piece(things, "each thing, x in dot 1px, bar 2px, dot 3px:  #t\n  pos x 0px\n  use thing  #it"));
      const written = compileOk(piece(things, "each x in 1px:  #t\n  pos x 0px\n  use dot  #it"));
      expect(said.layers.map((l) => l.id)).toEqual(["t.1", "t.1.it", "a/t.1.it/1", "t.2", "t.2.it", "a/t.2.it/1", "t.3", "t.3.it", "a/t.3.it/1"]);
      expect(said.layers.flatMap((l) => (l.kind === "shape" ? [l.shape!.kind] : []))).toEqual(["ellipse", "rect", "ellipse"]);
      expect(written.layers.map(({ id: _, ...l }) => ({ ...l, parent: null }))).toEqual(said.layers.slice(0, 3).map(({ id: _, ...l }) => ({ ...l, parent: null })));
    });

    it("takes values, and goes from part to part", () => {
      const red = compileOk(piece(things, "each thing in dot:\n  use thing(red)")).layers.at(-1)!;
      expect(red.fill).toMatchObject({ color: [1, 0, 0, 1] });
      const top = `${things}def twice(what):\n  use what\n  use what\ndef framed(inner):\n  rect 1 1\n  use twice(inner)\n`;
      expect(kinds("each thing in dot, bar:\n  use framed(thing)", top)).toEqual(["rect", "ellipse", "ellipse", "rect", "rect", "rect"]);
    });

    it("has a slot of its own in a layout", () => {
      const top = `${things}def pair(a, b):\n  row gap 2px stagger 1f:\n    use a\n    use b\n`;
      expect(compileOk(piece(top, "use pair(dot, bar)")).layers.filter((l) => l.slot !== null).map((l) => l.start)).toEqual([0, 1]);
    });

    it("can be a style", () => {
      const top = "def calm:\n  opacity 40%\ndef loud:\n  opacity 90%\n";
      expect(compileOk(piece(top, "each look in calm, loud:\n  rect 4 4:\n    use look")).layers.filter((l) => l.kind === "shape").map((l) => rest(l).opacity)).toEqual([0.4, 0.9]);
    });

    it("is said to be missing where it was named", () => {
      const source = piece(things, "each thing in dot, baar:\n  use thing");
      expect(errorsOf(source)).toMatchObject([{ code: "E201", line: 8, col: 22, message: expect.stringContaining('there is no part "baar"'), suggestion: "bar" }]);
      expect(applyFixes(source, compile(input(source)).diagnostics)).toBe(piece(things, "each thing in dot, bar:\n  use thing"));
      // What is not the name of anything is no name that was handed on.
      expect(errorsOf(piece(things, "each thing in 1px, 2px:\n  use thing"))).toMatchObject([{ code: "E201", line: 9, message: expect.stringContaining('there is no part "thing"') }]);
    });

    it("leaves a part its own name", () => {
      expect(kinds("each dot in red, blue:\n  use bar\n  use dot(dot)")).toEqual(["rect", "ellipse", "rect", "ellipse"]);
      expect(kinds("each dot in bar:\n  use dot")).toEqual(["rect"]);
    });

    it("cannot be itself", () => {
      const round = (def: string, use: string): string[] => errorsOf(piece(def, use)).map((e) => `${e.code} ${e.message}`);
      expect(round("def a(x = a):\n  rect 1 1\n  use x\n", "use a")).toEqual(['E306 "a" uses itself, and so would never end']);
      expect(round("def a(x, y):\n  use x(y, x)\ndef b(x, y):\n  use y(x, y)\n", "use a(b, a)")).toEqual(['E306 "b" uses itself, and so would never end']);
    });

    it("counts as used, and so does a font that it is given", () => {
      const { diagnostics } = compile(input(piece(things, "each thing in dot, bar:\n  use thing")));
      expect(diagnostics).toEqual([]);
      const top = 'def word(face):\n  text "a":\n    font face\ndef both(what):\n  use what("Anton")\n';
      expect(collectRefs(parse(piece(top, "use both(word)"), "t.vs").ast).fonts).toContain("Anton");
    });
  });

  it("can stand outside every scene", () => {
    expect(compileOk(piece(`${chip}use chip("a") for 3f  #top\n`, "rect 1 1")).layers.map((l) => [l.id, l.scene])).toEqual([["top", null], ["top.plate", null], ["top/top/2", null], ["a/1", "a"]]);
  });
});

describe("styles", () => {
  it("is written where it stands, and a later one wins over an earlier one", () => {
    const top = "def a:\n  rotate 5deg\n  opacity 50%\ndef b:\n  use a\n  opacity 60%\ndef c(turn):\n  rotate turn\n";
    expect(at(top, "use a\nuse c(9deg)")).toEqual({ rotate: 9, opacity: 0.5 });
    expect(at(top, "use c(9deg)\nuse a")).toEqual({ rotate: 5, opacity: 0.5 });
    expect(at(top, "use b")).toEqual({ rotate: 5, opacity: 0.6 });
  });
  it("gives way in all its lines on a property that the element sets itself", () => {
    const top = "def go:\n  pos 0px 0px\n  pos 0px 0px -> 9px 9px over 2f at 3f\n";
    expect(compileOk(piece(top, "rect 4 4:\n  use go\n  pos 5px 5px")).layers[0]!.tracks.posX!.keys).toHaveLength(1);
  });
  it("can be one for the camera and the finish", () => {
    const tl = compileOk(piece("def look1:\n  zoom 120%\n  vignette 10%\n", "use look1\nzoom 110%\nrect 1 1"));
    expect(tl.scenes[0]!.camera.zoom!.keys[0]!.v).toBe(1.1);
    expect(tl.scenes[0]!.finish.vignette!.keys[0]!.v).toBe(0.1);
  });
  it("says which line of the style does not go with the element", () => {
    expect(codesOf(piece("def caption:\n  opacity 50%\n  tracking 1px\n", "rect 1 1:\n  use caption"))).toEqual(["E212 4:3"]);
  });
  it("sees what a loop around it gives", () => {
    const tl = compileOk(piece("def step:\n  pos ($i * 5px) 0px\n", "repeat 3:\n  use step\n  rect 2 2"));
    expect(groups(tl).map((l) => rest(l).posX)).toEqual([0, 5, 10]);
  });
});

describe("copies", () => {
  it("gives $i, $n, $t, and what is named with as; an inner loop hides the outer one's, but not its name", () => {
    expect(wordsOf('repeat 2 as line:\n  repeat 3:\n    text ("" + $line + $i + $n)')).toEqual(["003", "013", "023", "103", "113", "123"]);
    expect(wordsOf('repeat 1:\n  text ("" + $t + $d)')).toEqual(["00"]);
    expect(wordsOf('repeat 2x3 as k:\n  text ("" + $k + $col + $row + $n)')).toEqual(["0006", "1106", "2016", "3116", "4026", "5126"]);
    expect(wordsOf('each c in "x", "y":\n  text (c + $i + $n + $t)')).toEqual(["x020", "y121"]);
  });

  it("can be none, one, or as many as a calculation says", () => {
    expect(compileOk(piece("", "repeat 0:\n  rect 1 1\nrect 2 2")).layers).toHaveLength(1);
    expect(compileOk(piece("let n = 2", "repeat (n * 2):\n  rect 1 1")).layers).toHaveLength(8);
  });
  it.each([
    ["repeat 2.5:", "E209"], ["repeat -1:", "E209"], ["repeat 3px:", "E204"], ["repeat red:", "E204"], ["repeat nope:", "E201"], ["repeat (1 / 0):", "E214"], ['repeat ("a" + 1):', "E204"], ["repeat 0x3:", "OK"],
    ["repeat 2 as i:", "E206"], ["repeat 2 as a.b:", "E110"], ["each a, a in 1 2, 3 4:", "E206"], ["each a, b in 1 2, 3:", "E110"], ["each a in 1 2:", "E110"], ["each a 1, 2:", "E110"], ["each a in :", "E110"],
    ["repeat 3 at 2f at 3f:", "E110"],
  ])("checks the head of a loop: %s", (head, code) => {
    const found = errorsOf(piece("", `${head}\n  rect 1 1`));
    expect(found.map((d) => d.code)).toEqual(code === "OK" ? [] : [code]);
    if (code !== "OK") expect(found[0]!.line).toBe(3);
  });
  it("needs its colon and something to copy", () => {
    expect(codesOf(piece("", "repeat 3"))).toEqual(["E110 3:11"]);
    expect(codesOf(piece("", "repeat 3:\nrect 1 1"))).toEqual(["E102 3:11"]);
  });

  it("is a group for each copy, with the properties of the body, and none for the loop", () => {
    const tl = compileOk(piece("", "group:  #row\n  repeat 2:  #cell\n    opacity 50%\n    rect 1 1  #box\n  rect 9 9"));
    expect(tl.layers.map((l) => [l.id, l.parent])).toEqual([["row", null], ["cell.1", "row"], ["cell.1.box", "cell.1"], ["cell.2", "row"], ["cell.2.box", "cell.2"], ["a/4", "row"]]);
    expect(tl.layers[1]!.tracks.opacity!.keys[0]!.v).toBe(0.5);
  });

  it("measures the times in a copy from the copy, and lets its head use what the loop gives", () => {
    const tl = compileOk(piece("", "repeat 3 at ($i * 2f) for 4f:  #c\n  rect 1 1 at 1f"));
    expect(groups(tl).map((l) => [l.start, l.end])).toEqual([[0, 4], [2, 6], [4, 8]]);
    expect(tl.layers.filter((l) => l.kind === "shape").map((l) => l.start)).toEqual([1, 3, 5]);
    expect(groups(compileOk(piece("", "each when in 1f, 5f at when:\n  rect 1 1"))).map((l) => l.start)).toEqual([1, 5]);
  });

  it("goes through anything a value can be, and reads it as if it had been written there", () => {
    expect(places("each x, y in 10px 20px, (50% + 1px) 0px:\n  pos x y\n  rect 1 1")).toEqual([[10, 20], [51, 0]]);
    const tl = compileOk(piece("mark hit at 3f", "each when, p in 2f linear(red, blue), hit red, (hit + 2f) #0f0, 7f none:\n  rect 1 1 at when:\n    fill p"));
    expect(tl.layers.filter((l) => l.kind === "shape").map((l) => [l.start, l.fill?.kind ?? null])).toEqual([[2, "linear"], [3, "solid"], [5, "solid"], [7, null]]);
  });

  it("blames the line that uses an item, where the item does not fit", () => {
    expect(codesOf(piece("", "each v in 3px, 4px:\n  rect 1 1:\n    rotate v"))).toEqual(["E204 5:14"]);
    expect(codesOf(piece("", "each v in top, left:\n  rect 1 1:\n    fill v"))).toEqual(["E201 5:12"]);
  });

  it("keeps two loops with one ID apart, and an ID that is taken", () => {
    expect(codesOf(piece("", "repeat 2:  #d\n  rect 1 1\nrepeat 2:  #d\n  rect 1 1"))).toEqual(["E206 5:14"]);
    expect(codesOf(piece("", "repeat 2:  #d\n  rect 1 1\nrect 1 1  #d"))).toEqual(["E206 5:13"]);
    expect(codesOf(piece("", "repeat 2:\n  rect 1 1  #d\n  rect 1 1  #d"))).toEqual(["E206 5:15"]);
  });

  it("draws other random numbers in each copy, and the same ones when lines are added around it", () => {
    const xs = (body: string): number[] => compileOk(piece("", body)).layers.filter((l) => l.kind === "shape").map((l) => l.tracks.posX?.keys[0]!.v ?? -1);
    const loop = "repeat 4:  #r\n  rect 1 1:\n    pos rand(0px, 100px) 0px";
    const drawn = xs(loop);
    expect(new Set(drawn).size).toBe(4);
    expect(xs(`rect 2 2\n# a line\n\n${loop}`).slice(1)).toEqual(drawn);
    expect(xs(loop.replace("  rect", "  rotate rand(0deg, 9deg)\n  rect"))).toEqual(drawn);
    // An ID of its own does not make every copy the same.
    expect(new Set(xs(loop.replace("1 1:", "1 1:  #x"))).size).toBe(4);
    expect(new Set(xs(loop.replace("  #r", ""))).size).toBe(4);
  });

  it("names what a loop gives when a line asks for something else", () => {
    expect(messagesOf(piece("", "repeat 2 as line:\n  rect 1 1:\n    rotate ($lin * 2)"))).toEqual([expect.stringContaining("$line")]);
    expect(messagesOf(piece("def p:\n  rect 1 1:\n    rotate $i\n", "use p"))).toEqual([expect.stringContaining("given by a loop")]);
  });
});

describe("mistakes in copies", () => {
  it("says which copy it is when not every one has the mistake", () => {
    const [d, ...more] = errorsOf(piece("", "repeat 3:  #dot\n  rect 1 1:\n    rotate (1deg / $i)"));
    expect(more).toEqual([]);
    expect(d).toMatchObject({ code: "E214", line: 5, message: expect.stringMatching(/\(in dot\.1\)$/) });
    expect(messagesOf(piece("", "repeat 9:\n  rect 1 1 at ($i * 3f)"))).toEqual([expect.stringMatching(/\(in copy 5 of 9, and 4 more\)$/)]);
    expect(messagesOf(piece("def p(x):\n  rect 1 1:\n    rotate (1deg / x)\n", "use p(1)\nuse p(0)"))).toEqual([expect.stringMatching(/\(as used on line 7\)$/)]);
    expect(messagesOf(piece("def p(x):\n  rect 1 1:\n    rotate (1deg / x)\n", "use p(1)\nuse p(0)  #second"))).toEqual([expect.stringMatching(/\(in second\)$/)]);
  });
  it("says it of the head of a loop and of a line that uses a part, too", () => {
    expect(messagesOf(piece("", "repeat 4 at ($i * 3f):\n  rect 1 1"))).toEqual([]);
    expect(messagesOf(piece("", "repeat 5 at ($i * 3f):\n  rect 1 1"))).toEqual([expect.stringMatching(/ \(in copy 5 of 5\)$/)]);
    expect(messagesOf(piece(chip, 'repeat 3:  #c\n  use chip("a") at ($i * 6f)'))).toEqual([expect.stringMatching(/ \(in c\.3\)$/)]);
    expect(messagesOf(piece(chip, 'repeat 3:  #c\n  use chip("a") at red'))).toEqual([expect.not.stringContaining("(in")]);
  });
  it("says nothing of copies when all of them have it", () => {
    expect(messagesOf(piece("", "repeat 3:  #dot\n  rect 1 1:\n    rotate red"))).toEqual([expect.not.stringContaining("dot")]);
  });
  it("says it of nothing that is found once everything in the scenes has been gone through", () => {
    const all = (top: string, body: string): string[] => compile(input(piece(top, `${body}\nrepeat 2:\n  rect 1 1`))).diagnostics.map((d) => `${d.code} ${d.message}`);
    const once = 'let q = 3px\nmusic "bed.mp3"\n';
    for (const [code, top, body] of [["W401", once, ""], ["W405", once, ""], ["E305", "", "zoom 100% -> 120% over 4f\nzoom 100% -> 130% over 4f at 2f"], ["E305", "", "flash red 4f\nflash red 4f at 2f"]] as const) {
      const found = all(top, body).filter((m) => m.startsWith(code));
      expect(found, body).toHaveLength(1);
      expect(found[0]).not.toContain("copy");
    }
  });
  it("reports two mistakes on two lines, each once", () => {
    expect(codesOf(piece("def p:\n  rect 1 1:\n    rotate 3px\n    pos 3deg 0px\n", "repeat 4:\n  use p\nuse p"))).toEqual(["E204 4:12", "E204 5:9"]);
  });
});

describe("putting a word right", () => {
  /** The text after `vs check --fix`, from the line with the scene on or from the top. */
  const fixed = (source: string): string => applyFixes(source, compile(input(source)).diagnostics);
  const styled = "def t(how = left):\n  text \"a\":\n    align how\n";

  it.each([
    ["given to a part", piece(styled, "use t(rigth)\nuse t(left)"), "rigth", "right"],
    ["that a part falls back on", piece(styled.replace("left", "lefft"), "use t(right)\nuse t"), "lefft", "left"],
    ["given by name", piece(styled, "use t(how=centr)"), "centr", "center"],
    ["in a list", piece("", 'each b in add, screan:\n  rect 9 9:\n    blend b'), "screan", "screen"],
    ["for an easing", piece("def t(e = pop):\n  rect 9 9:\n    scale 0% -> 100% ease e over 4f\n", "use t(soft)\nuse t(popp)"), "popp", "pop"],
    ["for a font, which is a text", piece("", 'each f in "Anton", "Intr":\n  text "a":\n    font f'), '"Intr"', '"Inter"'],
    ["for an image", piece('image cup = "a.png"\n', "each i in cup, cupp:\n  image i"), "each i in cup, cupp", "each i in cup, cup"],
    ["in a choice", piece("", 'repeat 2:\n  text "a":\n    font pick($i, "Anton", "Intr")'), '"Intr"', '"Inter"'],
    ["for a number of copies", piece("let three = 3\ndef p(n):\n  repeat n:\n    rect 1 1\n", "use p(2)\nuse p(thre)"), "thre)", "three)"],
    ["handed on from part to part", piece(`${styled}def u(how):\n  use t(how)\n`, "use u(rigth)"), "rigth", "right"],
  ])("is done where the word is written: %s", (_, source, wrong, right) => {
    expect(fixed(source)).toBe(source.replace(wrong, right));
    expect(errorsOf(fixed(source))).toEqual([]);
  });

  it("is left alone when it is written nowhere, or in another file", () => {
    const joined = piece("", 'each f in "In", "An":\n  text "a":\n    font (f + "tr")');
    expect(errorsOf(joined)).not.toEqual([]);
    expect(fixed(joined)).toBe(joined);
    const shared = piece('include "p.vs"\n', "use t(rigth)");
    const [error] = errorsOf(shared, { "p.vs": styled });
    expect(error).toMatchObject({ file: "p.vs", line: 3, suggestion: "right" });
    expect(error!.fix).toBeUndefined();
  });
});

describe("limits", () => {
  const quick = (source: string): { code: string; message: string; line: number }[] => {
    let found: ReturnType<typeof quick> = [];
    expect(workedOn(() => void (found = errorsOf(source).map(({ code, message, line }) => ({ code, message, line }))))).toBeLessThan(1000);
    return found;
  };
  it("takes 20,000 layers and not one more", () => {
    expect(quick(piece("", "repeat 10000:\n  rect 1 1"))).toEqual([]);
    expect(quick(piece("", "repeat 10000:\n  rect 1 1\nrect 1 1"))).toMatchObject([{ code: "E209", line: 5 }]);
  });
  it("is one clear error, and nothing else is said", () => {
    const found = quick(piece("", "repeat 200:\n  repeat 200:\n    rect 1 1:\n      rotate red"));
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain("20,000");
  });
  it("stops what multiplies without drawing anything", () => {
    // Sixteen styles, each with ten lines that use the next.
    const styles = Array.from({ length: 15 }, (_, i) => `def s${i}:\n${`  use s${i + 1}\n`.repeat(10)}`).join("");
    expect(quick(piece(`${styles}def s15:\n  opacity 50%\n`, "rect 1 1:\n  use s0")).map((d) => d.code)).toEqual(["E209"]);
  });
  it("stops a long line that is worked out for thousands of copies, and long texts", () => {
    const sum = Array.from({ length: 900 }, () => "$i").join(" + ");
    expect(quick(piece("", `repeat 9000:\n  rect 1 1:\n    rotate (${sum})`)).map((d) => d.code)).toEqual(["E209"]);
    expect(quick(piece(`let long = "${"x".repeat(9000)}"`, "repeat 9000:\n  text (long + $i)")).map((d) => d.code)).toEqual(["E209"]);
  });
  it("counts the groups that a part brings with it", () => {
    const deep = (n: number): string => Array.from({ length: n }, (_, i) => `${"  ".repeat(i + 1)}group:`).join("\n");
    const top = `def p:\n${deep(20)}\n${"  ".repeat(21)}rect 1 1\ndef q:\n${deep(20)}\n${"  ".repeat(21)}use p\n`;
    expect(quick(piece(top, "use q"))).toMatchObject([{ code: "E209", message: expect.stringContaining("32 deep") }]);
    expect(quick(piece(top, "use p"))).toEqual([]);
  });
  it("takes 16 parts inside each other", () => {
    const chain = (n: number): string => Array.from({ length: n }, (_, i) => `def p${i}:\n  ${i === n - 1 ? "rect 1 1" : `use p${i + 1}`}\n`).join("");
    expect(quick(piece(chain(16), "use p0"))).toEqual([]);
    expect(quick(piece(chain(17), "use p0"))).toMatchObject([{ code: "E209", message: expect.stringContaining("16") }]);
  });
  it("names the way round when a part uses itself", () => {
    expect(messagesOf(piece("def a:\n  use b\ndef b:\n  use a\n", "use a"))).toEqual([expect.stringContaining("a, b, a")]);
    expect(codesOf(piece("def a:\n  use a\n", "rect 1 1:\n  use a"))).toEqual(["E306 3:7"]);
  });
});

describe("included files", () => {
  const main = (rest: string): string => `project "t" 100x100 @10\ninclude "parts.vs"\n${rest}`;
  it("puts the statements of the file in its place", () => {
    const parts = 'palette tint #ff0000\nlet w = 4\ndef dot:\n  ellipse w w:\n    fill tint\nscene intro for 1s:\n  use dot  #d\n';
    const r = compile({ ...input(main("scene a for 1s:\n  use dot\n")), includes: { "parts.vs": parts } });
    expect(r.diagnostics).toEqual([]);
    expect(r.timeline!.scenes.map((s) => s.name)).toEqual(["intro", "a"]);
    expect(r.timeline!.statements["intro/1"] ?? r.timeline!.statements.d).toMatchObject({ file: "parts.vs", line: 7 });
    expect(r.timeline!.statements["a/1"]).toMatchObject({ file: "t.vs", line: 4 });
  });
  it("reports what is wrong with the file on its own lines", () => {
    const broken = errorsOf(main("scene a for 1s:\n  rect 1 1\n"), { "parts.vs": "def dot:\n  rect 1 1:\n    rotate 3 * 2\n" });
    expect(broken).toMatchObject([{ code: "E110", file: "parts.vs", line: 3 }]);
    const twice = errorsOf(main("palette tint red\nscene a for 1s:\n  rect 1 1\n"), { "parts.vs": "\n\npalette tint blue\n" });
    expect(twice).toMatchObject([{ code: "E206", file: "t.vs", line: 3, message: expect.stringContaining("line 3 of parts.vs") }]);
  });
  it("warns of nothing that a shared file has and this piece does not use", () => {
    expect(compile({ ...input(main("scene a for 1s:\n  rect 1 1\n")), includes: { "parts.vs": "let w = 4\npalette x red\ndef dot:\n  rect w w\n" } }).diagnostics).toEqual([]);
  });
  it("says so when a file is not there, is included in itself, or is on another machine", () => {
    const scene = "scene a for 1s:\n  rect 1 1\n";
    expect(errorsOf(main(scene))).toMatchObject([{ code: "E307", file: "t.vs", line: 2, col: 9 }]);
    expect(errorsOf(main(scene), { "parts.vs": 'include "more.vs"\n', "more.vs": 'include "./parts.vs"\n', "./parts.vs": 'include "more.vs"\n' })).toMatchObject([{ code: "E307", file: "more.vs", line: 1 }]);
    expect(errorsOf(main(scene), { "parts.vs": 'include "t.vs"\n', "t.vs": main(scene) })).toMatchObject([{ code: "E307", file: "parts.vs" }]);
    expect(errorsOf(`project "t" 100x100 @10\ninclude "//host/share/p.vs"\n${scene}`)).toMatchObject([{ code: "E213", line: 2 }]);
  });
  it("puts a file in once, however many ask for it", () => {
    const includes = { "parts.vs": 'include "base.vs"\n', "more.vs": 'include "./base.vs"\ndef two:\n  use one\n', "base.vs": "def one:\n  rect 1 1\n", "./base.vs": "def one:\n  rect 1 1\n" };
    expect(errorsOf(main('include "more.vs"\nscene a for 1s:\n  use one\n  use two\n'), includes)).toEqual([]);
  });
  it("belongs at the top level", () => expect(codesOf(piece("", 'include "x.vs"'))).toEqual(["E110 3:3"]));
  it("lists the files a script includes, and the files and fonts it names inside parts", () => {
    const { ast } = parse('include "a.vs"\nimage pic = "p.png"\ndef word(face = "Anton"):\n  text "x":\n    font face\nscene s for 1s:\n  use word("Inter")\n  each f in "JetBrains Mono", "Anton":\n    text "y":\n      font f\n', "t.vs");
    const refs = collectRefs(ast);
    expect(refs.includes).toEqual(["a.vs"]);
    expect(refs.sources).toEqual(["p.png"]);
    expect([...refs.fonts].sort()).toEqual(["Anton", "Inter", "JetBrains Mono"]);
  });
});

describe("the canonical form", () => {
  const messy = `include   "parts.vs"
def  chip( label ,tint=white , h = 3*2 )  :   # a part
     rect 60 h :   #plate
        fill   tint
def small  :
  opacity 0.5
  size 22
scene a for 1s :
   use  chip ( "New",tint = red , h=(2 * 4) )   at 5f + 2f for   3f :  #new
      pos 1 2
   use small
   repeat   3   as  line   at 1f :  #dot
      each a,b in 1  red ,(2 + 1) blue for 2f:
         rect a a :
             fill b
   repeat 2x3 : # two ways
      rect 1 1
`;
  const tidy = `include "parts.vs"
def chip(label, tint = white, h = 3 * 2):  # a part
  rect 60 h:  #plate
    fill tint
def small:
  opacity 50%
  size 22px
scene a for 1s:
  use chip("New", tint=red, h=2 * 4) at 5f+2f for 3f:  #new
    pos 1px 2px
  use small
  repeat 3 as line at 1f:  #dot
    each a, b in 1 red, (2 + 1) blue for 2f:
      rect a a:
        fill b
  repeat 2x3:  # two ways
    rect 1 1
`;
  it("writes every new statement one way", () => {
    expect(formatUnchecked(messy, "t.vs")).toBe(tidy);
    expect(format(messy, "t.vs")).toBe(tidy);
    expect(format(tidy, "t.vs")).toBe(tidy);
  });
  it("leaves out brackets with nothing in them", () => {
    expect(format("def a():\n  rect 1 1\nscene s for 1s:\n  use a()\n", "t.vs")).toBe("def a:\n  rect 1 1\nscene s for 1s:\n  use a\n");
  });
});

/** The tree of a piece with everything written out. */
function expanded(source: string): File {
  const { ast, diagnostics } = parse(source, "t.vs");
  const out = expand(ast, {}, "t.vs");
  expect([...diagnostics, ...out.diagnostics]).toEqual([]);
  return out.ast;
}

describe("what the compiler is given", () => {
  /** Lines without where they stand and what they come from. */
  const said = (body: readonly Stmt[]): unknown => JSON.parse(JSON.stringify(body, (k, v) => (["span", "idSpan", "nameSpan", "copy", "worked"].includes(k) ? undefined : v)));
  const scene = (source: string): Stmt[] => expanded(source).body.flatMap((s) => (s.kind === "scene" ? s.body : []));

  it("reads as if the words of an item or of an argument had been written there", () => {
    const mark = "mark hit at 3f\n";
    const top = `${mark}def one(v, h, when):\n  rect 1 1 at when:\n    pos v h -7px\n`;
    const typed = (when: string, v: string, h: string): string => `group:\n  rect 1 1 at ${when}:\n    pos ${v} ${h} -7px`;
    const plain = [typed("6f", "top", "left"), typed("hit", "card.3", "top"), typed("hit+3f", "left", "2px")].join("\n");
    expect(said(scene(piece(mark, "each v, h, when in top left 6f, card.3 top hit, left 2px (hit + 3f):\n  rect 1 1 at when:\n    pos v h -7px")))).toEqual(said(scene(piece("", plain))));
    expect(said(scene(piece(top, "use one(top, left, 6f)\nuse one(card.3, top, hit)\nuse one(left, 2px, hit + 3f)")))).toEqual(said(scene(piece("", plain))));
  });

  it("points at the line that uses a value, and not at where the value is written", () => {
    const [group] = scene(piece("", "each v in 4px:\n  rect 1 1:\n    rotate 3deg\n    pos v 0px"));
    const pos = ((group as Extract<Stmt, { kind: "element" }>).body[0] as Extract<Stmt, { kind: "element" }>).body[1] as Extract<Stmt, { kind: "prop" }>;
    expect(pos.span).toMatchObject({ line: 6 });
    expect(pos.chain.start[0]!.span).toMatchObject({ line: 6, col: 11, endCol: 12 });
  });

  it("is the very tree that was written when there is nothing to work out in it", () => {
    const { ast } = parse(piece("let w = 4", "rect w w"), "t.vs");
    expect(expand(ast, {}, "t.vs").ast).toBe(ast);
  });
});

describe("the element a name means", () => {
  class Names extends Declarations {
    constructor(private readonly tree: File) {
      super({ file: "t.vs", sources: {}, fonts: boxFonts() }, new Findings("t.vs"), tree.copies ?? {});
      this.registerIds(tree.body);
    }
    /** What `name` means in each line of the tree that sets `prop`. */
    ask(prop: string): (string | null)[] {
      const out: (string | null)[] = [];
      const look = (body: readonly Stmt[]): void => {
        for (const s of body) {
          if (s.kind === "prop" && s.name === prop) out.push(this.find(s.chain.start[0] as IdentValue, s as StmtBase));
          if ("body" in s) look(s.body);
        }
      };
      look(this.tree.body);
      return out;
    }
  }
  const asked = (top: string, body: string): (string | null)[] => new Names(expanded(piece(top, body))).ask("blend");

  it("is the one in the same copy, then the one in the copy around it, then the one outside", () => {
    const top = "def insert:\n  rect 1 1  #shape\n  rect 2 2:\n    blend shape\n";
    expect(asked(top, "use insert  #a\nuse insert  #b\nrect 9 9  #shape")).toEqual(["a.shape", "b.shape"]);
    expect(asked(top, "use insert\nuse insert")).toEqual(["a/1.shape", "a/2.shape"]);
    const outer = "rect 9 9  #far\nrepeat 2:  #c\n  rect 1 1  #near\n  repeat 2:\n    rect 1 1:\n      blend NAME";
    expect(asked("", outer.replace("NAME", "near"))).toEqual(["c.1.near", "c.1.near", "c.2.near", "c.2.near"]);
    expect(asked("", outer.replace("NAME", "far"))).toEqual(["far", "far", "far", "far"]);
    expect(asked("", outer.replace("NAME", "c.2"))).toEqual(["c.2", "c.2", "c.2", "c.2"]);
    expect(asked("", outer.replace("NAME", "gone"))).toEqual([null, null, null, null]);
  });

  it("is looked for from where the name was written, when a part is given it", () => {
    const top = "def cover(what):\n  rect 1 1  #plate\n  rect 2 2:\n    blend what\n";
    expect(asked(top, "rect 9 9  #plate\nuse cover(plate)  #o")).toEqual(["plate"]);
    expect(asked(top, "repeat 2:  #c\n  rect 9 9  #plate\n  use cover(plate)")).toEqual(["c.1.plate", "c.2.plate"]);
  });
});

describe("what vs explain says", () => {
  it("says which copy a group is, what the loop gave it, and what its lines came to", () => {
    const tl = compileOk(piece("def dot(w):\n  ellipse w w  #disc\n", "repeat 3 at ($i * 1f):  #d\n  use dot(2 * $i + 2)  #in\n  opacity ($t * 100%)  #fade"));
    const lines = explainAt(tl, 5).split("\n");
    expect(lines).toContain("  #d.2  copy 2 of 3 ($i 1, $n 3, $t 0.5)  t.vs:5");
    expect(lines).toContain("    came to: group at 1f");
    expect(lines).toContain("  #d.2.in  the part dot  in #d.2  t.vs:6");
    expect(lines).toContain("  #d.2.in.disc  ellipse 4x4  in #d.2.in  t.vs:3");
    expect(lines).toContain("    came to: ellipse 4 4");
    expect(lines).toContain("  #d.2.fade  t.vs:7  frames 1 to 9");
    expect(lines).toContain("    came to: opacity 50%");
  });
});

describe("the studies", () => {
  it("prints a picture with a part in it, and a grid of dots", () => {
    const top = `palette ink #14151a, teal #0e8f8a, sun #ffd23e
seed 11
def pear(dots):
  group:
    ellipse dots dots
  path "M 0 46 C 26 0 92 -8 132 18 C 104 62 44 76 0 46 Z":
    fill ink
    pos 84px -272px
def print(word, back, fore, dots = 13px):
  group:
    rect 94 156 radius 4:
      fill back
    text word:
      color fore
    use pear(dots) at 4f:
      pos 0px 15px
      scale 205%
    repeat 34:
      rect 7 (20 + 70 * abs(sin($i * 41deg)) * rand(0.4, 1)):
        fill ink
`;
    const tl = compileOk(piece(top, 'use print("RIPE", teal, sun)\neach word, back, fore, x in "FALL" sun ink -56%, "PEAR" ink teal 50%, "SEED" teal sun 156%:\n  use print(word, back, fore):\n    pos x 50%'));
    const words = tl.layers.filter((l) => l.kind === "text").map((l) => l.words);
    expect(words).toEqual(["RIPE", "FALL", "PEAR", "SEED"]);
    const bars = tl.layers.flatMap((l) => (l.shape?.kind === "rect" && l.shape.w === 7 ? [l.shape.h] : []));
    expect(bars).toHaveLength(4 * 34);
    expect(new Set(bars).size).toBeGreaterThan(100);
    expect(Math.min(...bars)).toBeGreaterThanOrEqual(20);
    expect(Math.max(...bars)).toBeLessThanOrEqual(90);
    expect(tl.layers.filter((l) => l.kind === "shape" && l.shape?.kind === "ellipse").map((l) => l.shape)).toEqual(Array(4).fill({ kind: "ellipse", w: 13, h: 13 }));
  });
  it("builds a toy out of two halves that are given how far they spread", () => {
    const top = `palette ink #15171d, coral #ff5b37
palette tint coral
def half:
  repeat 6:
    ellipse 30 30:
      fill mix(tint, ink, 35%)
      pos 0px 0px ($i * -7px)
def yoyo(gap):
  use half:
    pos 0px 0px 0px -> 0px 0px (gap / 2) over 3f at 1f
    tilt 0deg 180deg
  use half:
    pos 0px 0px 0px -> 0px 0px (gap / -2) over 3f at 1f
`;
    const tl = compileOk(piece(top, "use yoyo(30px) at 2f for 7f:  #first\n  pos 50% 47%"));
    const halves = tl.layers.filter((l) => l.parent === "first");
    expect(halves.map((l) => l.tracks.posZ!.keys.at(-1)!.v)).toEqual([15, -15]);
    expect(tl.layers.filter((l) => l.kind === "shape").map((l) => l.tracks.posZ!.keys[0]!.v)).toEqual([0, -7, -14, -21, -28, -35, 0, -7, -14, -21, -28, -35]);
  });
});
