import { describe, expect, test } from "vitest";
import { ALL_CODES, formatDiagnostic } from "../diagnostics.js";
import type {
  BgStmt, CommentStmt, ElementStmt, EmStmt, ExpectStmt, FlashStmt, ImageDeclStmt, LensStmt, LetStmt, MarkStmt, MusicStmt, NoteStmt, PaintValue,
  PaletteStmt, ProjectStmt, PropStmt, SceneStmt, Stmt, TempoStmt,
} from "./ast.js";
import { parse } from "./parser.js";

/** The code block in the plan's "Language subset", verbatim. */
const EXAMPLE = `project "halo" 1080x1920 @60
palette ink #0d0d0e, paper #f4f1ea, signal #ff5b2e
tempo 120
music "assets/bed.wav" gain -6db
image badge = "assets/badge.png"
let lift = -90px
mark hit at 2.5s
lens 50
bg linear(#ffffff, #8fa8ff, 90deg)

scene logo for 2s intent "a ring of dots resolves into the mark":
  note "dots orbit in, snap to centre, mark pops"
  ellipse 28 28:  #dot
    fill ink
    pos 50% 42%
    scale 0% -> 100% ease pop over 10f
  zoom 100% -> 106% ease soft

scene card for 3s intent "the card tilts in and settles":
  group:  #card
    pos 50% 50%
    tilt 0deg 28deg -> 0deg 0deg ease spring.default over 36f
    rect 760 940 radius 72:
      fill white
      shadow #00000033 60px 0px 24px
    image badge:
      pos 0px lift
    text "Halo One" at 12f:
      font "Inter"
      size 3.4%
      color ink
      pos 0px 300px
      opacity 0% -> 100% over 10f
  flash white 2f at hit
`;

/** Parses and insists on a clean result. */
function clean(src: string) {
  const { ast, diagnostics } = parse(src, "t.vs");
  expect(diagnostics).toEqual([]);
  return ast;
}
/** The first statement of a clean parse. */
const top = <T extends Stmt>(src: string): T => clean(src).body[0] as T;
/** The body of a scene whose lines are given without their indentation. */
function sceneBody(...lines: string[]): Stmt[] {
  return (clean(`scene s for 2s:\n${lines.map((l) => `  ${l}\n`).join("")}`).body[0] as SceneStmt).body;
}
const diags = (src: string) => parse(src, "t.vs").diagnostics;
const codes = (src: string) => diags(src).map((d) => d.code);
const kinds = (body: Stmt[]) => body.map((s) => s.kind);

describe("the tests named in the plan", () => {
  test("parses the example in the plan without diagnostics", () => {
    const { ast, diagnostics } = parse(EXAMPLE, "halo.vs");
    expect(diagnostics).toEqual([]);
    expect(ast.body.map((s) => s.kind)).toEqual(["project", "palette", "tempo", "music", "imageDecl", "let", "mark", "lens", "bg", "blank", "scene", "blank", "scene"]);
    const card = (ast.body[12] as SceneStmt).body[0] as ElementStmt;
    expect(card.element).toBe("group");
    expect(card.body.map((s) => (s as ElementStmt | PropStmt).kind)).toEqual(["prop", "prop", "element", "element", "element"]);
  });
  test("statement ids and comments", () => {
    const { ast } = parse('scene s for 2s:\n  rect 100 100:  #box\n    scale 100% -> 110%  # push\n', "t.vs");
    const box = (ast.body[0] as SceneStmt).body[0] as ElementStmt;
    expect(box.id).toBe("box");
    expect((box.body[0] as PropStmt).comment).toBe("push");
  });
  test("a color at the end of a line is a color, not an id", () => {
    const { ast } = parse("bg #fff\n", "t.vs");
    expect(ast.body[0]!.id).toBeUndefined();
  });
  test("animation chains", () => {
    const { ast } = parse("zoom 100% -> 120% ease snap over 6f -> 100% ease arrive at 2s\n", "t.vs");
    const p = ast.body[0] as PropStmt;
    expect(p.chain.steps).toHaveLength(2);
    expect(p.chain.steps[0]).toMatchObject({ ease: "snap" });
  });
  test("tuple values in a chain", () => {
    const p = parse("tilt 0deg 28deg -> 0deg 0deg ease spring.default over 36f\n", "t.vs").ast.body[0] as PropStmt;
    expect(p.chain.start).toHaveLength(2);
    expect(p.chain.steps[0]).toMatchObject({ values: [{ value: 0 }, { value: 0 }], ease: "spring.default" });
  });
  test("paint functions", () => {
    const p = parse("fill linear(#fff, signal, 45deg)\n", "t.vs").ast.body[0] as PropStmt;
    expect(p.chain.start[0]).toMatchObject({ kind: "paint", paint: "linear", angle: 45 });
    expect((p.chain.start[0] as PaintValue).stops).toHaveLength(2);
  });
  test("element headers", () => {
    const e = parse('scene s for 2s:\n  text "Hi" at 12f for 1s\n', "t.vs").ast.body[0] as SceneStmt;
    expect(e.body[0]).toMatchObject({ kind: "element", element: "text" });
    expect((e.body[0] as ElementStmt).at).toBeDefined();
  });
  test("errors carry positions and keep going", () => {
    const { diagnostics } = parse('image a = "a.png\n\tzoom 1\nwibble 3\n', "t.vs");
    expect(diagnostics.map((d) => d.code)).toEqual(["E103", "E102", "E111"]);
    expect(diagnostics[0]).toMatchObject({ line: 1, col: 11 });
  });
});

describe("the example, in detail", () => {
  const ast = clean(EXAMPLE);
  const logo = ast.body[10] as SceneStmt;
  const card = ast.body[12] as SceneStmt;

  test("scenes carry their header and their body", () => {
    expect(logo).toMatchObject({ name: "logo", duration: { kind: "num", value: 2, unit: "s" }, intent: { kind: "str", value: "a ring of dots resolves into the mark" } });
    expect(kinds(logo.body)).toEqual(["note", "element", "prop"]);
    expect(card.name).toBe("card");
    expect(kinds(card.body)).toEqual(["element", "flash"]);
  });
  test("ids name elements", () => {
    expect((logo.body[1] as ElementStmt).id).toBe("dot");
    expect((card.body[0] as ElementStmt).id).toBe("card");
  });
  test("the nested text element", () => {
    const text = (card.body[0] as ElementStmt).body[4] as ElementStmt;
    expect(text).toMatchObject({ element: "text", args: [{ kind: "str", value: "Halo One" }], at: { base: { kind: "num", value: 12, unit: "f" } } });
    expect(text.body.map((s) => (s as PropStmt).name)).toEqual(["font", "size", "color", "pos", "opacity"]);
  });
  test("a let name stands where a value could", () => {
    const image = (card.body[0] as ElementStmt).body[3] as ElementStmt;
    expect((image.body[0] as PropStmt).chain.start).toMatchObject([{ kind: "num", value: 0, unit: "px" }, { kind: "ident", name: "lift" }]);
  });
  test("the tree is plain data and parsing is repeatable", () => {
    expect(JSON.parse(JSON.stringify(ast))).toEqual(ast);
    expect(parse(EXAMPLE, "t.vs")).toEqual(parse(EXAMPLE, "t.vs"));
  });
  test("Windows line endings give the same tree", () => {
    const crlf = parse(EXAMPLE.replace(/\n/g, "\r\n"), "t.vs");
    expect(crlf.diagnostics).toEqual([]);
    expect(crlf.ast).toEqual(ast);
  });
});

describe("top-level statements", () => {
  test("project", () => {
    expect(top<ProjectStmt>('project "halo" 1080x1920 @60\n')).toMatchObject({
      kind: "project", name: { kind: "str", value: "halo" }, size: { kind: "size", w: 1080, h: 1920 }, fps: { kind: "fps", value: 60 },
    });
    expect(top<ProjectStmt>('project "t" @29.97 1920x1080\n')).toMatchObject({ size: { w: 1920, h: 1080 }, fps: { value: 29.97 } });
  });
  test("a project without a size or a rate still parses: E211 is the compiler's", () => {
    const p = top<ProjectStmt>('project "t"\n');
    expect(p.size).toBeUndefined();
    expect(p.fps).toBeUndefined();
  });
  test("palette", () => {
    const p = top<PaletteStmt>("palette ink #0d0d0e, paper #f4f1ea, accent red\n");
    expect(p.entries.map((e) => e.name)).toEqual(["ink", "paper", "accent"]);
    expect(p.entries.map((e) => e.color)).toMatchObject([{ kind: "color", hex: "0d0d0e" }, { kind: "color", hex: "f4f1ea" }, { kind: "ident", name: "red" }]);
  });
  test("tempo", () => {
    expect(top<TempoStmt>("tempo 120\n")).toMatchObject({ kind: "tempo", bpm: { kind: "num", value: 120, unit: "" } });
    expect(top<TempoStmt>("tempo 120\n").offset).toBeUndefined();
    expect(top<TempoStmt>("tempo 96 offset 250ms\n")).toMatchObject({ bpm: { value: 96 }, offset: { base: { kind: "num", value: 250, unit: "ms" } } });
  });
  test("music", () => {
    expect(top<MusicStmt>('music "assets/bed.wav" gain -6db\n')).toMatchObject({ kind: "music", path: { kind: "str", value: "assets/bed.wav" }, gain: { kind: "num", value: -6, unit: "db" } });
    expect(top<MusicStmt>('music "a.wav" from 1s gain -6db\n')).toMatchObject({ from: { base: { value: 1, unit: "s" } }, gain: { value: -6 } });
    expect(top<MusicStmt>('music "a.wav" gain -3db from 2s\n')).toMatchObject({ from: { base: { value: 2, unit: "s" } }, gain: { value: -3 } });
    expect(top<MusicStmt>('music "a.wav" from @5:1 gain -3db\n')).toMatchObject({ from: { base: { kind: "mpos", bar: 5, beat: 1 } }, gain: { value: -3 } });
    expect(top<MusicStmt>('music "a.wav" from 1s\n').from!.offsets).toEqual([]);
    expect(top<MusicStmt>('music "a.wav"\n').gain).toBeUndefined();
  });
  test("image declaration", () => {
    expect(top<ImageDeclStmt>('image badge = "assets/badge.png"\n')).toMatchObject({ kind: "imageDecl", name: "badge", path: { kind: "str", value: "assets/badge.png" } });
  });
  test("let takes any one value", () => {
    expect(top<LetStmt>("let lift = -90px\n")).toMatchObject({ kind: "let", name: "lift", value: { kind: "num", value: -90, unit: "px" } });
    expect(top<LetStmt>("let c = #ff5b2e\n").value).toMatchObject({ kind: "color", hex: "ff5b2e" });
    expect(top<LetStmt>('let title = "Halo One"\n').value).toMatchObject({ kind: "str", value: "Halo One" });
    expect(top<LetStmt>("let other = lift\n").value).toMatchObject({ kind: "ident", name: "lift" });
    expect(top<LetStmt>("let sky = radial(#fff, #8fa8ff)\n").value).toMatchObject({ kind: "paint", paint: "radial" });
  });
  test("mark", () => {
    expect(top<MarkStmt>("mark hit at 2.5s\n")).toMatchObject({ kind: "mark", name: "hit", at: { base: { kind: "num", value: 2.5, unit: "s" } } });
    expect(top<MarkStmt>("mark drop at @17:3\n").at.base).toMatchObject({ kind: "mpos", bar: 17, beat: 3 });
  });
  test("lens", () => {
    expect(top<LensStmt>("lens 50\n")).toMatchObject({ kind: "lens", value: { kind: "num", value: 50, unit: "" } });
  });
  test("expect says what the piece is to be, with a bound for all but a text", () => {
    expect(top<ExpectStmt>("expect text readable\n")).toMatchObject({ kind: "expect", what: "text" });
    expect(top<ExpectStmt>("expect text readable\n").bound).toBeUndefined();
    expect(top<ExpectStmt>("expect palette <= 5  #few\n")).toMatchObject({ what: "palette", bound: { op: "<=", value: { value: 5, unit: "" } }, id: "few" });
    expect(top<ExpectStmt>("expect contrast >= (3 * 1.5)\n")).toMatchObject({ what: "contrast", bound: { op: ">=", value: { kind: "expr" } } });
    expect(top<ExpectStmt>("expect still <= 1b\n").bound).toMatchObject({ value: { value: 1, unit: "b" } });
    const [scene] = clean("scene a for 1s:\n  expect margin >= 4%\n").body as SceneStmt[];
    expect(scene!.body).toMatchObject([{ kind: "expect", what: "margin", bound: { value: { value: 4, unit: "%" } } }]);
  });
  test.each([
    ["expect", 'E110 1:7 expected what is expected of the piece, as in: expect text readable, found the end of the line'],
    ["expect colours <= 3", 'E201 1:8 "colours" is nothing that can be expected: it is text, palette, fonts, contrast, margin or still'],
    ["expect palete <= 3", 'E201 1:8 "palete" is nothing that can be expected: it is text, palette, fonts, contrast, margin or still → did you mean "palette"? fix: 1:8-1:14="palette"'],
    ["expect text", 'E110 1:12 expected "readable" after "expect text", found the end of the line'],
    ["expect text readible", 'E110 1:13 a text can be expected to be readable, and not "readible": write "expect text readable" → did you mean "readable"? fix: 1:13-1:21="readable"'],
    ["expect palette 5", 'E110 1:16 after "expect palette" stands "<=" and how many colours there may be, as in: expect palette <= 5'],
    ["expect fonts >= 2", 'E110 1:14 after "expect fonts" stands "<=" and how many fonts there may be, as in: expect fonts <= 2'],
    ["expect contrast <= 3", 'E110 1:17 after "expect contrast" stands ">=" and how much a text has to stand out, from 1 to 21, as in: expect contrast >= 4.5'],
    ["expect margin", 'E110 1:14 after "expect margin" stands ">=" and how far a text has to stay from the edge, as a share of the frame\'s shorter side, as in: expect margin >= 4%'],
    ["expect still <= 1s more", 'E110 1:20 unexpected "more"'],
    ["rect 5 5:\n  expect text readable", 'E110 2:3 "expect" is only allowed at the top level, for the piece, or directly inside a scene, for that scene'],
  ])("%s", (src, said) => {
    expect(diags(`${src}\n`).map((d) => formatDiagnostic(d).replace("t.vs:", ""))).toEqual([said]);
  });
  test("bg takes a colour, a name, none or a gradient", () => {
    expect(top<BgStmt>("bg #fff\n").chain).toMatchObject({ steps: [], start: [{ kind: "color", hex: "fff" }] });
    expect(top<BgStmt>("bg #fff\n").chain.start[0]).toMatchObject({ kind: "color", hex: "fff" });
    expect(top<BgStmt>("bg ink\n").chain.start[0]).toMatchObject({ kind: "ident", name: "ink" });
    expect(top<BgStmt>("bg none\n").chain.start[0]).toMatchObject({ kind: "ident", name: "none" });
    expect(top<BgStmt>("bg linear(#ffffff, #8fa8ff, 90deg)\n").chain.start[0]).toMatchObject({
      kind: "paint", paint: "linear", angle: 90, stops: [{ kind: "color", hex: "ffffff" }, { kind: "color", hex: "8fa8ff" }],
    });
  });
  test("a gradient says where its colours are, and what it has a name for", () => {
    const paint = (text: string) => top<BgStmt>(`bg ${text}\n`).chain.start[0] as PaintValue;
    const bare = paint("radial(red, blue)");
    expect([bare.places, bare.values, bare.angle]).toEqual([undefined, undefined, undefined]);
    expect(paint("linear(red 10%, gap, (blue) .5, 90deg)")).toMatchObject({
      stops: [{ name: "red" }, { name: "gap" }, { name: "blue" }], places: [{ value: 10, unit: "%" }, null, { value: 0.5, unit: "" }], angle: 90,
    });
    expect(paint("radial(red, blue, r=80%, x=side)").values).toMatchObject([
      { name: "r", nameSpan: { col: 22, endCol: 23 }, value: { value: 80, unit: "%", span: { col: 24, endCol: 27 } } }, { name: "x", value: { kind: "ident", name: "side" } },
    ]);
  });
  test("a background can change", () => {
    expect(top<BgStmt>("bg red -> blue ease linear over 2f -> hold 3f at 1s\n").chain).toMatchObject({
      start: [{ name: "red" }], steps: [{ values: [{ name: "blue" }], ease: "linear", over: { value: 2 } }, { hold: { value: 3 } }], at: { base: { value: 1 } },
    });
  });
  test("camera and finish properties, flash and elements at the top level", () => {
    const ast = clean("zoom 110%\nsaturation 80%\nflash white 2f at 1s\nrect 100 100:\n  fill red\n");
    expect(kinds(ast.body)).toEqual(["prop", "prop", "flash", "element"]);
    expect((ast.body[3] as ElementStmt).body).toHaveLength(1);
  });
  test("an empty file is an empty tree", () => {
    expect(parse("", "t.vs")).toEqual({ ast: { kind: "file", body: [] }, diagnostics: [] });
  });
  test("a last line without a newline", () => {
    expect(kinds(clean("lens 50").body)).toEqual(["lens"]);
  });
});

describe("scenes", () => {
  test("for, origin and intent in the documented order", () => {
    expect(top<SceneStmt>('scene far for 1bar origin 2000px 0px 500px intent "over there":\n  rect 1 1\n')).toMatchObject({
      kind: "scene", name: "far", duration: { kind: "num", value: 1, unit: "bar" },
      origin: [{ value: 2000, unit: "px" }, { value: 0, unit: "px" }, { value: 500, unit: "px" }], intent: { value: "over there" },
    });
  });
  test("the clauses may come in any order", () => {
    expect(top<SceneStmt>('scene a intent "x" origin 0 0 500 for 2s\n')).toMatchObject({ duration: { value: 2, unit: "s" }, origin: [{ value: 0 }, { value: 0 }, { value: 500 }], intent: { value: "x" } });
  });
  test("a scene without a duration still parses: E301 is the compiler's", () => {
    const s = top<SceneStmt>("scene s:\n  rect 10 10\n");
    expect(s.duration).toBeUndefined();
    expect(kinds(s.body)).toEqual(["element"]);
  });
  test("a scene with no body needs no colon", () => {
    const ast = clean("scene one for 2s\nscene two for 2s origin 2000px 0px 0px\n");
    expect(ast.body.map((s) => (s as SceneStmt).name)).toEqual(["one", "two"]);
    expect((ast.body[0] as SceneStmt).body).toEqual([]);
  });
  test("note, bg and flash inside a scene", () => {
    const body = sceneBody('note "dots orbit in"', "bg #000", "flash #fff 2f", "flash white 3f at hit+2f");
    expect(kinds(body)).toEqual(["note", "bg", "flash", "flash"]);
    expect((body[0] as NoteStmt).text).toMatchObject({ kind: "str", value: "dots orbit in" });
    expect(body[2] as FlashStmt).toMatchObject({ color: { kind: "color", hex: "fff" }, duration: { kind: "num", value: 2, unit: "f" } });
    expect((body[2] as FlashStmt).at).toBeUndefined();
    expect((body[3] as FlashStmt).at).toMatchObject({ base: { kind: "ident", name: "hit" }, offsets: [{ sign: "+", value: { kind: "num", value: 2, unit: "f" } }] });
  });
  test("a note of a moment", () => {
    const [whole, moment] = sceneBody('note "dots orbit in"', 'note "the mark pops" at hit+2f  #pop') as NoteStmt[];
    expect(whole!.at).toBeUndefined();
    expect(moment).toMatchObject({ text: { value: "the mark pops" }, id: "pop", at: { base: { kind: "ident", name: "hit" }, offsets: [{ sign: "+", value: { value: 2, unit: "f" } }] } });
    expect(codes('scene s for 2s:\n  note "x" at\n')).toEqual(["E110"]);
    expect(codes('scene s for 2s:\n  note "x" for 2f\n')).toEqual(["E110"]);
  });
});

describe("elements", () => {
  test("every element kind and its header values", () => {
    const body = sceneBody(
      "group", "rect 760 940 radius 72", "ellipse 28 28", "poly 6 120", "star 5 200 80", "line 0 0 300 -40",
      'path "M0 0 L10 10 Z"', 'text "Halo One"', "image badge",
    ) as ElementStmt[];
    expect(body.map((e) => e.kind)).toEqual(Array(9).fill("element"));
    expect(body.map((e) => e.element)).toEqual(["group", "rect", "ellipse", "poly", "star", "line", "path", "text", "image"]);
    expect(body.map((e) => e.args.length)).toEqual([0, 2, 2, 2, 3, 4, 1, 1, 1]);
    expect(body[1]).toMatchObject({ args: [{ kind: "num", value: 760, unit: "" }, { kind: "num", value: 940, unit: "" }], radius: { kind: "num", value: 72, unit: "" } });
    expect(body[5]!.args.map((a) => (a as { value: number }).value)).toEqual([0, 0, 300, -40]);
    expect(body[6]!.args[0]).toMatchObject({ kind: "str", value: "M0 0 L10 10 Z" });
    expect(body[8]!.args[0]).toMatchObject({ kind: "ident", name: "badge" });
    for (const e of body) expect(e.body).toEqual([]);
  });
  test("at and for, in either order", () => {
    const [a, b, c] = sceneBody('text "Hi" at 12f for 1s', "ellipse 50 50 for 1b at 1b", "rect 10 10 at 0.5s") as ElementStmt[];
    expect(a).toMatchObject({ at: { base: { value: 12, unit: "f" } }, duration: { value: 1, unit: "s" } });
    expect(b).toMatchObject({ at: { base: { value: 1, unit: "b" } }, duration: { value: 1, unit: "b" } });
    expect(c!.at).toMatchObject({ base: { value: 0.5, unit: "s" } });
    expect(c!.duration).toBeUndefined();
  });
  test("let names stand for header values", () => {
    const [r, t] = sceneBody("rect w h radius r for d", "text title") as ElementStmt[];
    expect(r).toMatchObject({ args: [{ kind: "ident", name: "w" }, { kind: "ident", name: "h" }], radius: { kind: "ident", name: "r" }, duration: { kind: "ident", name: "d" } });
    expect(t!.args[0]).toMatchObject({ kind: "ident", name: "title" });
  });
  test("an image element and an image declaration are told apart", () => {
    const ast = clean('image badge = "b.png"\nimage badge:\n  pos 10px 20px\nimage badge at 1s\n');
    expect(kinds(ast.body)).toEqual(["imageDecl", "element", "element"]);
  });
  test("the marked words of a text have a block of their own, with properties and comments in it", () => {
    const [text] = sceneBody('text "one *two*":', "  size 60px", "  em:  #loud  # louder", "    # about the colour", "    color red", "", "    weight 900", "  align left") as [ElementStmt];
    expect(kinds(text.body)).toEqual(["prop", "em", "prop"]);
    const em = text.body[1] as EmStmt;
    expect(em).toMatchObject({ id: "loud", comment: "louder", span: { line: 4, col: 5 } });
    expect(kinds(em.body)).toEqual(["comment", "prop", "blank", "prop"]);
  });
  test("such a block stands directly under a text, and has a colon and something in it", () => {
    const said = (...lines: string[]): string[] => diags(`scene s for 2s:\n${lines.map((l) => `  ${l}\n`).join("")}`).map((d) => `${d.code} ${d.line}:${d.col} ${d.message}`);
    const place = expect.stringMatching(/directly under a text/) as string;
    expect(said("em:", "  color red")).toEqual([place]);
    expect(said("rect 1 1:", "  em:", "    color red")).toEqual([place]);
    expect(said("group:", "  em:", "    color red")).toEqual([place]);
    expect(said('text "a":', "  em:", "    em:", "      color red")).toEqual([place]);
    expect(codes("em:\n  color red\n")).toEqual(["E110"]);
    expect(said('text "a *b*":', "  em")).toEqual([expect.stringMatching(/^E110 3:\d+ .*":" after "em".*marked/)]);
    expect(said('text "a *b*":', "  em color red")).toEqual([expect.stringMatching(/^E110 3:8 /)]);
    expect(said('text "a *b*":', "  em:")).toEqual([expect.stringMatching(/^E102 3:/)]);
    expect(said('text "a *b*":', "  em #x:", "    color red")).toEqual([expect.stringMatching(/^E110 3:8 .*after the colon/)]);
    // No other element, and nothing else that has a block.
    expect(said('text "a *b*":', "  em:", "    rect 1 1")).toEqual([expect.stringMatching(/^E110 4:7 only a group/)]);
    expect(said('text "a":', "  rect 1 1")).toEqual([expect.stringMatching(/^E110 3:5 only a group/)]);
    // Misspelt, with the word that was meant.
    expect(diags('scene s for 2s:\n  text "a *b*":\n    eme:\n      color red\n')).toMatchObject([{ code: "E111", suggestion: "em" }]);
  });
  test("groups nest, and a dedent can close several blocks at once", () => {
    const ast = clean("scene s for 2s:\n  group:  #outer\n    group:  #inner\n      rect 1 1:\n        fill red\nlens 50\n");
    expect(kinds(ast.body)).toEqual(["scene", "lens"]);
    const outer = (ast.body[0] as SceneStmt).body[0] as ElementStmt;
    const inner = outer.body[0] as ElementStmt;
    const rect = inner.body[0] as ElementStmt;
    expect([outer.id, inner.id, rect.element]).toEqual(["outer", "inner", "rect"]);
    expect(kinds(rect.body)).toEqual(["prop"]);
  });
  test("any consistent indent width works, block by block", () => {
    const ast = clean("scene a for 1s:\n    group:\n     rect 1 1:\n            fill red\n     ellipse 2 2\nscene b for 1s:\n rect 3 3\n");
    const group = (ast.body[0] as SceneStmt).body[0] as ElementStmt;
    expect(group.body.map((s) => (s as ElementStmt).element)).toEqual(["rect", "ellipse"]);
    expect(kinds((ast.body[1] as SceneStmt).body)).toEqual(["element"]);
  });
  test("groups nest 32 deep, and what is in the next one is reported once and left out", () => {
    const nest = (depth: number, after = ""): ReturnType<typeof parse> => {
      let src = "";
      for (let i = 0; i < depth; i++) src += `${" ".repeat(i)}group:\n`;
      return parse(`${src}${" ".repeat(depth)}rect 1 1\n${after}`, "deep.vs");
    };
    /** How many elements are inside each other, the last one included. */
    const depthOf = (stmt: Stmt | undefined): number => {
      let seen = 0;
      for (let s = stmt; s !== undefined; s = (s as ElementStmt).body[0]) seen++;
      return seen;
    };
    expect(nest(32).diagnostics).toEqual([]);
    expect(depthOf(nest(32).ast.body[0])).toBe(33);
    for (const depth of [33, 34, 1000]) {
      const { ast, diagnostics } = nest(depth, "lens 50\n");
      expect(diagnostics, String(depth)).toMatchObject([{ code: "E209", line: 33, col: 33, endCol: 39, message: "groups can be nested 32 deep at most" }]);
      expect(depthOf(ast.body[0])).toBe(33);
      // Whatever comes after it is read as ever.
      expect(kinds(ast.body)).toEqual(["element", "lens"]);
    }
    // One deep block does not use up what the next one has.
    expect(nest(32, "group:\n  group:\n    rect 1 1\n").diagnostics).toEqual([]);
  });
});

describe("values", () => {
  const value = (src: string) => top<LetStmt>(`let v = ${src}\n`).value;

  test("numbers with every unit", () => {
    const units = { "1.5s": [1.5, "s"], "250ms": [250, "ms"], "12f": [12, "f"], "2b": [2, "b"], "1bar": [1, "bar"], "108%": [108, "%"], "1.2": [1.2, ""], "40px": [40, "px"], "15deg": [15, "deg"], "-3db": [-3, "db"] } as const;
    for (const [src, [n, unit]] of Object.entries(units)) expect(value(src), src).toMatchObject({ kind: "num", value: n, unit });
  });
  test("signs and leading dots", () => {
    expect(value("-90px")).toMatchObject({ value: -90, unit: "px" });
    expect(value("+4px")).toMatchObject({ value: 4, unit: "px" });
    expect(value(".5")).toMatchObject({ value: 0.5, unit: "" });
    expect(value("-.25s")).toMatchObject({ value: -0.25, unit: "s" });
    expect(Object.is((value("-0") as { value: number }).value, 0)).toBe(true);
  });
  test("colours in the three lengths", () => {
    expect(value("#fff")).toMatchObject({ kind: "color", hex: "fff" });
    expect(value("#0D0d0e")).toMatchObject({ kind: "color", hex: "0D0d0e" });
    expect(value("#00000033")).toMatchObject({ kind: "color", hex: "00000033" });
  });
  test("strings, with escapes and any Unicode", () => {
    expect(value('"text"')).toMatchObject({ kind: "str", value: "text" });
    expect(value('"She said \\"hi\\" \\\\ twice\\nnext"')).toMatchObject({ value: 'She said "hi" \\ twice\nnext' });
    expect(value('"assets/odd name ünï 図.png"')).toMatchObject({ value: "assets/odd name ünï 図.png" });
    expect(value('"# not a comment"')).toMatchObject({ value: "# not a comment" });
    expect(value('""')).toMatchObject({ value: "" });
  });
  test("names, sizes, rates and musical positions", () => {
    expect(value("signal")).toMatchObject({ kind: "ident", name: "signal" });
    expect(value("1080x1920")).toMatchObject({ kind: "size", w: 1080, h: 1920 });
    expect(value("@60")).toMatchObject({ kind: "fps", value: 60 });
    expect(value("@17:3")).toMatchObject({ kind: "mpos", bar: 17, beat: 3 });
    expect((value("@17:3") as { sixteenth?: number }).sixteenth).toBeUndefined();
    expect(value("@17:3.2")).toMatchObject({ kind: "mpos", bar: 17, beat: 3, sixteenth: 2 });
  });
  test("gradients", () => {
    expect(value("linear(#fff, signal, 45deg)")).toMatchObject({ kind: "paint", paint: "linear", angle: 45, stops: [{ kind: "color", hex: "fff" }, { kind: "ident", name: "signal" }] });
    expect(value("linear(ink, paper, #fff, -30)")).toMatchObject({ paint: "linear", angle: -30 });
    expect((value("linear(ink, paper)") as PaintValue).angle).toBeUndefined();
    const radial = value("radial( white , #8fa8ff,black )") as PaintValue;
    expect(radial).toMatchObject({ kind: "paint", paint: "radial" });
    expect(radial.stops).toHaveLength(3);
    expect(radial.angle).toBeUndefined();
  });
});

describe("properties and animation chains", () => {
  const prop = (src: string) => top<PropStmt>(`${src}\n`);

  test("a static value and a static tuple", () => {
    expect(prop("opacity 50%")).toMatchObject({ kind: "prop", name: "opacity", chain: { start: [{ kind: "num", value: 50, unit: "%" }], steps: [] } });
    expect(prop("pos 50% 42% -120px").chain.start).toMatchObject([{ value: 50, unit: "%" }, { value: 42, unit: "%" }, { value: -120, unit: "px" }]);
    expect(prop("pos 50% 42%").chain.at).toBeUndefined();
  });
  test("words, strings and colours are values too", () => {
    expect(prop("blend screen").chain.start).toMatchObject([{ kind: "ident", name: "screen" }]);
    expect(prop('font "Inter"').chain.start).toMatchObject([{ kind: "str", value: "Inter" }]);
    expect(prop("stroke #fff 2px").chain.start).toMatchObject([{ kind: "color", hex: "fff" }, { kind: "num", value: 2, unit: "px" }]);
    expect(prop("shadow #00000033 60px 0px 24px").chain.start).toHaveLength(4);
  });
  test("a chain of three steps keeps each step's ease and duration", () => {
    const c = prop("scale 0% -> 120% ease pop over 8f -> 95% over 4f ease soft -> 100%").chain;
    expect(c.start).toMatchObject([{ value: 0, unit: "%" }]);
    expect(c.steps).toMatchObject([
      { values: [{ value: 120 }], ease: "pop", over: { value: 8, unit: "f" } },
      { values: [{ value: 95 }], ease: "soft", over: { value: 4, unit: "f" } },
      { values: [{ value: 100 }] },
    ]);
    expect(c.steps[2]).not.toHaveProperty("ease");
    expect(c.steps[2]).not.toHaveProperty("over");
    expect(c.at).toBeUndefined();
  });
  test("at ends the chain and belongs to the whole of it", () => {
    const c = prop("zoom 100% -> 120% ease snap over 6f -> 100% ease arrive at 2s").chain;
    expect(c.steps[1]).toMatchObject({ values: [{ value: 100 }], ease: "arrive" });
    expect(c.at).toMatchObject({ base: { kind: "num", value: 2, unit: "s" } });
  });
  test("arrows need no spaces", () => {
    expect(prop("scale 1.05->1.2   ease snap").chain).toMatchObject({ start: [{ value: 1.05, unit: "" }], steps: [{ values: [{ value: 1.2, unit: "" }], ease: "snap" }] });
  });
  test("colours animate", () => {
    const c = prop("fill #ff0000 -> #0000ff over 10f").chain;
    expect(c).toMatchObject({ start: [{ kind: "color", hex: "ff0000" }], steps: [{ values: [{ kind: "color", hex: "0000ff" }], over: { value: 10, unit: "f" } }] });
  });
  test("an unknown property inside a block parses: E202 is the compiler's", () => {
    const rect = sceneBody("rect 10 10:", "  scael 2")[0] as ElementStmt;
    expect(rect.body[0]).toMatchObject({ kind: "prop", name: "scael" });
  });
  test("the span of an easing name is where a fix would go", () => {
    const ast = parse('project "t" 1080x1920 @30\nscene s for 1s:\n  rect 10 10:\n    scale 1 -> 2 ease snapp\n', "t.vs").ast;
    const p = ((ast.body[1] as SceneStmt).body[0] as ElementStmt).body[0] as PropStmt;
    expect(p.chain.steps[0]).toMatchObject({ ease: "snapp", easeSpan: { line: 4, col: 23, endLine: 4, endCol: 28 } });
  });
});

describe("time expressions", () => {
  const at = (src: string) => top<PropStmt>(`opacity 0% -> 100% at ${src}\n`).chain.at;

  test("a plain time", () => {
    expect(at("12f")).toMatchObject({ base: { kind: "num", value: 12, unit: "f" } });
    expect(at("12f")!.offsets).toEqual([]);
  });
  test("marks, scene edges and the element's end", () => {
    expect(at("hit")).toMatchObject({ base: { kind: "ident", name: "hit" } });
    expect(at("scene.start")).toMatchObject({ base: { kind: "ident", name: "scene.start" } });
    expect(at("logo.end")).toMatchObject({ base: { kind: "ident", name: "logo.end" } });
    expect(at("end")).toMatchObject({ base: { kind: "ident", name: "end" } });
  });
  test("offsets, written tight or spaced", () => {
    expect(at("end-6f")).toMatchObject({ base: { kind: "ident", name: "end" }, offsets: [{ sign: "-", value: { kind: "num", value: 6, unit: "f" } }] });
    expect(at("hit+2f")).toMatchObject({ base: { name: "hit" }, offsets: [{ sign: "+", value: { value: 2, unit: "f" } }] });
    expect(at("card.start + 1s")).toMatchObject({ base: { name: "card.start" }, offsets: [{ sign: "+", value: { value: 1, unit: "s" } }] });
    expect(at("scene.end - 1.5s")).toMatchObject({ base: { name: "scene.end" }, offsets: [{ sign: "-", value: { value: 1.5, unit: "s" } }] });
    expect(at("1s+6f")).toMatchObject({ base: { value: 1, unit: "s" }, offsets: [{ sign: "+", value: { value: 6, unit: "f" } }] });
    expect(at("hit - pad")).toMatchObject({ base: { name: "hit" }, offsets: [{ sign: "-", value: { kind: "ident", name: "pad" } }] });
  });
  test("musical positions", () => {
    expect(at("@17:3")).toMatchObject({ base: { kind: "mpos", bar: 17, beat: 3 } });
    expect(at("@17:3.2+1b")).toMatchObject({ base: { kind: "mpos", bar: 17, beat: 3, sixteenth: 2 }, offsets: [{ sign: "+", value: { value: 1, unit: "b" } }] });
  });
  test("the offset's span leaves out the sign", () => {
    expect(at("end-6f")!.offsets[0]!.value.span).toEqual({ line: 1, col: 27, endLine: 1, endCol: 29 });
    expect(at("end-6f")!.span).toEqual({ line: 1, col: 23, endLine: 1, endCol: 29 });
  });
});

describe("ids, colours and comments at the end of a line", () => {
  test("a hash after a complete value is an id", () => {
    expect(top<PropStmt>("fill #fff  #k1\n")).toMatchObject({ id: "k1", chain: { start: [{ kind: "color", hex: "fff" }] } });
    expect(top<PropStmt>("fill ink  #bed\n")).toMatchObject({ id: "bed", chain: { start: [{ kind: "ident", name: "ink" }] } });
    expect(top<PropStmt>("shadow #00000033 60px 0px 24px  #sh\n")).toMatchObject({ id: "sh" });
    expect(top<PropStmt>("scale 1.05->1.2   ease snap   #k1\n")).toMatchObject({ id: "k1" });
    expect(top<PropStmt>("opacity 0% -> 100% at hit  #fade\n")).toMatchObject({ id: "fade" });
  });
  test("a hash where the grammar needs a value is a colour", () => {
    expect(top<PropStmt>("fill #fff\n").id).toBeUndefined();
    // A glow ends in a colour, if it has one, and only what is no colour, or comes after it, is an ID.
    expect(top<PropStmt>("glow 40px #ffcc00\n")).toMatchObject({ chain: { start: [{ kind: "num" }, { kind: "color", hex: "ffcc00" }] } });
    expect(top<PropStmt>("glow 40px #ffcc00\n").id).toBeUndefined();
    expect(top<PropStmt>("glow 40px 60% #fc0  # warm\n")).toMatchObject({ comment: "warm", chain: { start: [{}, {}, { hex: "fc0" }] } });
    expect(top<PropStmt>("glow 40px  #light\n")).toMatchObject({ id: "light", chain: { start: [{ kind: "num" }] } });
    expect(top<PropStmt>("glow 40px #fc0  #abc\n")).toMatchObject({ id: "abc", chain: { start: [{ kind: "num" }, { hex: "fc0" }] } });
    expect(top<PropStmt>("glow 40px sun  #abc\n")).toMatchObject({ id: "abc", chain: { start: [{ kind: "num" }, { name: "sun" }] } });
    expect(top<PropStmt>("glow 10px #fc0 -> 40px #fc0  #abc\n")).toMatchObject({ id: "abc", chain: { steps: [{ values: [{ kind: "num" }, { hex: "fc0" }] }] } });
    // Where no colour is awaited, nothing has changed.
    expect(top<PropStmt>("pos 1 2  #abc\n")).toMatchObject({ id: "abc" });
    expect(top<PropStmt>("color #bed\n")).toMatchObject({ chain: { start: [{ kind: "color", hex: "bed" }] } });
    const fade = top<PropStmt>("fill #f00 -> #00f\n");
    expect(fade.id).toBeUndefined();
    expect(fade.chain.steps[0]).toMatchObject({ values: [{ kind: "color", hex: "00f" }] });
    expect(top<PropStmt>("fill #f00 -> #00f  #k\n")).toMatchObject({ id: "k", chain: { steps: [{ values: [{ hex: "00f" }] }] } });
    expect(top<PaletteStmt>("palette ink #0d0d0e, signal #ff5b2e\n").id).toBeUndefined();
    expect(top<PaletteStmt>("palette ink #0d0d0e, signal #ff5b2e  #pal\n")).toMatchObject({ id: "pal" });
    expect(top<LetStmt>("let c = #abc\n").id).toBeUndefined();
    expect(top<FlashStmt>("flash #fff 2f\n").id).toBeUndefined();
  });
  test("ids on every kind of statement, even when they look like a colour", () => {
    const body = sceneBody("rect 10 10  #bed", "group:  #face", "  pos 1px 2px", 'note "x"  #n1', "flash white 2f  #f1", "bg #000  #back");
    expect(body.map((s) => s.id)).toEqual(["bed", "face", "n1", "f1", "back"]);
    expect(top<SceneStmt>("scene s for 2s:  #s1\n  rect 1 1\n").id).toBe("s1");
    expect(top<LensStmt>("lens 50  #l\n").id).toBe("l");
  });
  test("an id and a comment on one line", () => {
    const e = sceneBody("ellipse 28 28:  #dot  # the dot", "  fill ink")[0] as ElementStmt;
    expect(e).toMatchObject({ id: "dot", comment: "the dot" });
    expect(kinds(e.body)).toEqual(["prop"]);
  });
  test("trailing comments", () => {
    expect(top<LensStmt>("lens 50 # wide\n")).toMatchObject({ comment: "wide", value: { value: 50 } });
    expect(top<LensStmt>("lens 50 # wide\n").id).toBeUndefined();
    expect(top<LensStmt>("lens 50 #\n").comment).toBe("");
    expect(top<BgStmt>("bg #fff # paper\n")).toMatchObject({ chain: { start: [{ hex: "fff" }], steps: [] }, comment: "paper" });
    expect(top<LensStmt>("lens 50\n").comment).toBeUndefined();
  });
  test("a comment keeps its own spacing after the first space", () => {
    expect(top<CommentStmt>("#   fill red  \n")).toMatchObject({ kind: "comment", text: "  fill red" });
  });
});

describe("comment lines and blank lines", () => {
  test("a line starting with # is a comment, with or without a space", () => {
    const ast = clean("# a note\n#note\n#\nlens 50\n");
    expect(kinds(ast.body)).toEqual(["comment", "comment", "comment", "lens"]);
    expect(ast.body.slice(0, 3).map((s) => (s as CommentStmt).text)).toEqual(["a note", "note", ""]);
  });
  test("a comment sits in the block its indentation points at", () => {
    const ast = clean("scene a for 2s:\n  rect 10 10:\n    fill red\n    # c1\n  # c2\n\n# c3\nscene b for 2s\n");
    expect(kinds(ast.body)).toEqual(["scene", "blank", "comment", "scene"]);
    const a = ast.body[0] as SceneStmt;
    expect(kinds(a.body)).toEqual(["element", "comment"]);
    expect(kinds((a.body[0] as ElementStmt).body)).toEqual(["prop", "comment"]);
    expect((ast.body[2] as CommentStmt).text).toBe("c3");
  });
  test("comments before the first line of a block belong to the block", () => {
    for (const lead of ["    # lead", "# lead", "  # lead"]) {
      const s = top<SceneStmt>(`scene a for 2s:\n${lead}\n  rect 10 10\n`);
      expect(kinds(s.body), lead).toEqual(["comment", "element"]);
    }
  });
  test("a comment indented deeper than its neighbours stays with them", () => {
    expect(kinds(clean("lens 50\n      # deep\nlens 35\n").body)).toEqual(["lens", "comment", "lens"]);
  });
  test("a comment at the end of the file closes blocks by its own indentation", () => {
    const ast = clean("scene a for 2s:\n  rect 1 1\n  # still in the scene\n# outside\n");
    expect(kinds(ast.body)).toEqual(["scene", "comment"]);
    expect(kinds((ast.body[0] as SceneStmt).body)).toEqual(["element", "comment"]);
  });
  test("every blank line is kept, at the level of the line that follows it", () => {
    expect(kinds(clean("lens 50\n\n   \nlens 35\n").body)).toEqual(["lens", "blank", "blank", "lens"]);
    const ast = clean("scene a for 2s:\n\n  rect 10 10\n\n  ellipse 5 5\n\nlens 50\n");
    expect(kinds(ast.body)).toEqual(["scene", "blank", "lens"]);
    expect(kinds((ast.body[0] as SceneStmt).body)).toEqual(["blank", "element", "blank", "element"]);
  });
  test("blank lines at the end of the file are top-level", () => {
    const ast = clean("scene a for 2s:\n  rect 1 1\n\n\n");
    expect(kinds(ast.body)).toEqual(["scene", "blank", "blank"]);
    expect(kinds((ast.body[0] as SceneStmt).body)).toEqual(["element"]);
  });
  test("a comment-only file", () => {
    expect(kinds(clean("# just a note\n").body)).toEqual(["comment"]);
  });
});

describe("spellings the formatter will have to normalise", () => {
  test("the loose input of the formatter's own test parses clean", () => {
    const ast = clean('project "t" 1080x1920 @30\nscene  s  for 2s :\n    rect 10 10:\n        scale 1.05->1.2   ease snap   #k1\n        pos 5 6\n#note\n');
    expect(kinds(ast.body)).toEqual(["project", "scene", "comment"]);
    const rect = (ast.body[1] as SceneStmt).body[0] as ElementStmt;
    expect(rect.body).toMatchObject([
      { kind: "prop", name: "scale", id: "k1", chain: { start: [{ value: 1.05, unit: "" }], steps: [{ values: [{ value: 1.2, unit: "" }], ease: "snap" }] } },
      { kind: "prop", name: "pos", chain: { start: [{ value: 5, unit: "" }, { value: 6, unit: "" }] } },
    ]);
    expect((ast.body[2] as CommentStmt).text).toBe("note");
  });
});

describe("spans", () => {
  test("lines and columns are 1-based and end columns are exclusive", () => {
    const p = top<PropStmt>("pos 50% 42%\n");
    expect(p.span).toEqual({ line: 1, col: 1, endLine: 1, endCol: 12 });
    expect(p.nameSpan).toEqual({ line: 1, col: 1, endLine: 1, endCol: 4 });
    expect(p.chain.start.map((v) => v.span)).toEqual([{ line: 1, col: 5, endLine: 1, endCol: 8 }, { line: 1, col: 9, endLine: 1, endCol: 12 }]);
  });
  test("a statement's span is its own line up to the id, without the comment", () => {
    const box = sceneBody("rect 100 100:  #box  # c", "  fill red")[0] as ElementStmt;
    expect(box.span).toEqual({ line: 2, col: 3, endLine: 2, endCol: 22 });
    expect(box.idSpan).toEqual({ line: 2, col: 18, endLine: 2, endCol: 22 });
    expect(box.body[0]!.span).toEqual({ line: 3, col: 5, endLine: 3, endCol: 13 });
  });
  test("names, strings and gradients carry spans", () => {
    const img = top<ImageDeclStmt>('image badge = "b.png"\n');
    expect(img.nameSpan).toEqual({ line: 1, col: 7, endLine: 1, endCol: 12 });
    expect(img.path.span).toEqual({ line: 1, col: 15, endLine: 1, endCol: 22 });
    const bg = top<BgStmt>("bg linear(#fff, ink, 45deg)\n");
    expect(bg.chain.start[0]!.span).toEqual({ line: 1, col: 4, endLine: 1, endCol: 28 });
    expect((bg.chain.start[0] as PaintValue).stops[1]!.span).toEqual({ line: 1, col: 17, endLine: 1, endCol: 20 });
  });
  test("a byte order mark is skipped and counts as the first column", () => {
    const lens = top<LensStmt>("\uFEFFlens 50\n");
    expect(lens.span).toEqual({ line: 1, col: 2, endLine: 1, endCol: 9 });
  });
  test("tabs and extra spaces between tokens are only spacing", () => {
    expect(top<LensStmt>("lens\t50   \n")).toMatchObject({ value: { value: 50 }, span: { col: 1, endCol: 8 } });
  });
});

describe("lexical errors", () => {
  test("E101 points at the character", () => {
    expect(diags("zoom 1 $\n")).toMatchObject([{ code: "E101", severity: "error", file: "t.vs", line: 1, col: 8, endLine: 1, endCol: 9 }]);
    expect(codes("text 'single'\n")).toEqual(["E101"]);
    expect(diags("zoom 1 \u201Cx\u201D\n")[0]).toMatchObject({ code: "E101", col: 8 });
  });
  test("E103 runs from the opening quote to the end of the line", () => {
    expect(diags('image a = "a.png\n')).toMatchObject([{ code: "E103", line: 1, col: 11, endLine: 1, endCol: 17 }]);
    expect(codes('scene s for 2s:\n  note "ends with a backslash\\\n')).toEqual(["E103"]);
  });
  test("an unknown escape is an error, so a backslash is never silently dropped", () => {
    const [d] = diags('image a = "assets\\badge.png"\n');
    expect(d).toMatchObject({ code: "E101", line: 1, col: 18, endCol: 20 });
    expect(top<ImageDeclStmt>('image a = "assets\\\\badge.png"\n').path.value).toBe("assets\\badge.png");
  });
  test("E204 for a unit that does not exist", () => {
    expect(diags("zoom 10pt\n")).toMatchObject([{ code: "E204", line: 1, col: 6, endCol: 10 }]);
    expect(codes("zoom 12fpm\n")).toEqual(["E204"]);
    // It is one since a layer can have a rate of its own. Only `step` takes it, which is for the compiler to say.
    expect(codes("zoom 12fps\n")).toEqual([]);
  });
  test("a number has a limit, and past it is E209", () => {
    expect(codes("lens 1000000000\nroll -1000000000deg\nlens 999999999.999\n")).toEqual([]);
    for (const over of ["1000000001", "-1000000001", "1000000000.5", "9".repeat(400)]) {
      expect(diags(`roll ${over}deg\n`), over).toMatchObject([{ code: "E209", line: 1, col: 6, message: "this number is too large: a number goes up to 1000000000" }]);
    }
    // In a let as well, used or not, and in the numbers that are written in a way of their own.
    expect(codes("let w = 2000000000\n")).toEqual(["E209"]);
    expect(codes('project "t" 2000000000x100 @30\n')).toEqual(["E209"]);
    expect(codes('project "t" 100x100 @2000000000\n')).toEqual(["E209"]);
    expect(codes("mark a at @2000000000:1\n")).toEqual(["E209"]);
  });
  test("a malformed musical position", () => {
    expect(codes("mark a at @17:\n")).toEqual(["E110"]);
    expect(codes("mark a at @\n")).toEqual(["E101"]);
  });
});

describe("indentation errors", () => {
  test("a tab in the indentation", () => {
    expect(diags("scene s for 2s:\n\trect 10 10\n")).toMatchObject([{ code: "E102", line: 2, col: 1, endLine: 2, endCol: 2 }]);
  });
  test("a file indented with tabs gets one E102 per line and keeps its shape", () => {
    const { ast, diagnostics } = parse("scene s for 2s:\n\trect 10 10:\n\t\tfill red\n\tellipse 5 5\nlens 50\n", "t.vs");
    expect(diagnostics.map((d) => [d.code, d.line])).toEqual([["E102", 2], ["E102", 3], ["E102", 4]]);
    expect(kinds(ast.body)).toEqual(["scene", "lens"]);
    expect(((ast.body[0] as SceneStmt).body as ElementStmt[]).map((e) => e.element)).toEqual(["rect", "ellipse"]);
  });
  test("an indent that no colon asked for", () => {
    const { ast, diagnostics } = parse("lens 50\n  zoom 1\nlens 35\n", "t.vs");
    expect(diagnostics).toMatchObject([{ code: "E102", line: 2, col: 1, endLine: 2, endCol: 3 }]);
    expect(kinds(ast.body)).toEqual(["lens", "lens"]);
  });
  test("a first line that is indented", () => {
    expect(diags("  lens 50\nlens 35\n")).toMatchObject([{ code: "E102", line: 1, col: 1 }]);
  });
  test("a missing colon is reported once and the block is still attached", () => {
    const { ast, diagnostics } = parse("scene s for 2s\n  rect 10 10\n  ellipse 5 5\n", "t.vs");
    expect(diagnostics).toMatchObject([{ code: "E102", line: 2 }]);
    expect(kinds((ast.body[0] as SceneStmt).body)).toEqual(["element", "element"]);
  });
  test("a dedent to a width no outer block has", () => {
    const { ast, diagnostics } = parse("scene s for 2s:\n    rect 10 10\n  ellipse 5 5\nlens 50\n", "t.vs");
    expect(diagnostics).toMatchObject([{ code: "E102", line: 3, col: 1, endLine: 3, endCol: 3 }]);
    expect(kinds(ast.body)).toEqual(["scene", "element", "lens"]);
  });
  test("a colon with nothing indented under it", () => {
    expect(diags("scene s for 2s:\nlens 50\n")).toMatchObject([{ code: "E102", line: 1, col: 15, endLine: 1, endCol: 16 }]);
    expect(diags("group:\n")).toMatchObject([{ code: "E102", line: 1, col: 6 }]);
    expect(diags("scene s for 2s:\n  rect 1 1:\n  ellipse 2 2\n")).toMatchObject([{ code: "E102", line: 2, col: 11 }]);
  });
});

describe("one mistake reads as one diagnostic", () => {
  const lines = EXAMPLE.split("\n");
  /** The example with line `n` (1-based) rewritten. */
  const withLine = (n: number, change: (line: string) => string) => lines.map((l, i) => (i === n - 1 ? change(l) : l)).join("\n");

  test("a stray character before a block's first line does not blame the lines after it", () => {
    expect(lines[23]).toBe("      fill white");
    expect(diags(withLine(24, (l) => `"${l}`)).map((d) => [d.code, d.line])).toEqual([["E103", 24]]);
    expect(diags(withLine(24, (l) => `:${l}`)).map((d) => [d.code, d.line])).toEqual([["E110", 24]]);
    expect(diags(withLine(24, (l) => `$${l}`)).map((d) => [d.code, d.line])).toEqual([["E101", 24]]);
  });
  test("a line pulled out of its block gives one indentation error, on that line or the header above it", () => {
    expect(diags(withLine(24, () => " fill white")).map((d) => [d.code, d.line])).toEqual([["E102", 24]]);
    expect(lines[19]).toBe("  group:  #card");
    expect(diags(withLine(21, () => "pos 50% 50%")).map((d) => [d.code, d.line])).toEqual([["E102", 20]]);
  });
  test("a header split in two is reported on its two halves and nowhere after them", () => {
    expect(diags(withLine(23, () => "    rect\n 760 940 radius 72:")).map((d) => [d.code, d.line])).toEqual([["E110", 23], ["E110", 24]]);
  });
  test("each top-level block starts with a clean record", () => {
    const src = "scene a for 1s:\n    rect 1 1\n  rect 2 2\n    rect 3 3\n  rect 4 4\nscene b for 1s:\n    rect 1 1\n  rect 2 2\n";
    expect(diags(src).map((d) => [d.code, d.line])).toEqual([["E102", 3], ["E102", 8]]);
  });
  test("an indentation error held back by an earlier error shows up once that one is fixed", () => {
    const broken = "scene a for 1s:\n    rect 1\n    rect 2 2\n  rect 3 3\n";
    expect(diags(broken).map((d) => [d.code, d.line])).toEqual([["E110", 2]]);
    expect(diags(broken.replace("rect 1\n", "rect 1 1\n")).map((d) => [d.code, d.line])).toEqual([["E102", 4]]);
  });
  test("syntax errors are never held back", () => {
    const src = "scene a for 1s:\n    rect 1\n  rect 3\n      fill\n";
    expect(diags(src).map((d) => [d.code, d.line])).toEqual([["E110", 2], ["E110", 3], ["E110", 4]]);
  });
  test("an empty block is not reported when the line after it is the broken one", () => {
    expect(diags("scene s for 2s:\n  group:\n  rect 10\n").map((d) => [d.code, d.line])).toEqual([["E110", 3]]);
    expect(diags("scene s for 2s:\n  group:\n\n  # c\n  rect 10 10\n").map((d) => [d.code, d.line])).toEqual([["E102", 2]]);
  });
});

describe("syntax errors", () => {
  test("E110 at the end of a line that stops too soon", () => {
    expect(diags("lens\n")).toMatchObject([{ code: "E110", line: 1, col: 5 }]);
    expect(diags("scene s for 2s:\n  scale\n")).toMatchObject([{ code: "E110", line: 2, col: 8 }]);
    expect(codes("zoom 1 -> 2 over\n")).toEqual(["E110"]);
    expect(codes("zoom 1 -> 2 ease\n")).toEqual(["E110"]);
    expect(codes("zoom 1 ->\n")).toEqual(["E110"]);
    expect(codes("opacity 0% -> 100% at\n")).toEqual(["E110"]);
    expect(codes("mark hit at hit +\n")).toEqual(["E110"]);
    expect(codes("palette ink #0d0d0e,\n")).toEqual(["E110"]);
    expect(codes("lens  # todo\n")).toEqual(["E110"]);
  });
  test("E110 for a token the grammar has no place for", () => {
    expect(diags("tempo 120 extra\n")).toMatchObject([{ code: "E110", line: 1, col: 11, endCol: 16 }]);
    expect(codes("mark hit 2s\n")).toEqual(["E110"]);
    expect(codes('image a = b\n')).toEqual(["E110"]);
    expect(codes("zoom 1 ease snap\n")).toEqual(["E110"]);
    expect(codes("zoom ease snap\n")).toEqual(["E110"]);
    expect(codes("zoom 1 -> 2 at 1s -> 3\n")).toEqual(["E110"]);
    expect(codes("fill red:\n")).toEqual(["E110"]);
    expect(codes("100% -> 110%\n")).toEqual(["E110"]);
    expect(codes('"text"\n')).toEqual(["E110"]);
    expect(codes("zoom 1 + 2\n")).toEqual(["E110"]);
  });
  test("element and scene headers are checked", () => {
    expect(codes("scene s for 2s:\n  rect 10\n")).toEqual(["E110"]);
    expect(codes("scene s for 2s:\n  rect 10 at 1s\n")).toEqual(["E110"]);
    expect(codes("scene s for 2s:\n  ellipse 5 5 radius 2\n")).toEqual(["E110"]);
    expect(codes('scene s for 2s:\n  rect "a" 10\n')).toEqual(["E110"]);
    expect(codes("scene s for 2s:\n  text 12\n")).toEqual(["E110"]);
    expect(codes("scene s for 2s:\n  image \"a.png\"\n")).toEqual(["E110"]);
    expect(codes("scene s for 2s for 3s\n")).toEqual(["E110"]);
    expect(codes("scene s for 2s origin 1 2\n")).toEqual(["E110"]);
    expect(codes("scene for 2s\n")).toEqual(["E110"]);
    expect(codes("scene s for 2s:\n  rect 10 10 at 1s at 2s\n")).toEqual(["E110"]);
  });
  test("names", () => {
    expect(codes("let a.b = 1\n")).toEqual(["E110"]);
    expect(codes("let at = 1\n")).toEqual(["E110"]);
    expect(codes("let x 1\n")).toEqual(["E110"]);
    expect(codes('image over = "a.png"\n')).toEqual(["E110"]);
  });
  test("a hash that is not a colour where a colour is needed", () => {
    expect(diags("fill #dot\n")).toMatchObject([{ code: "E110", line: 1, col: 6, endCol: 10 }]);
    expect(codes("bg #ffff\n")).toEqual(["E110"]);
  });
  test("the ID of an element with its hash gets a fix that takes it off, and what is no element's stays a colour", () => {
    const file = (line: string): string => `scene s for 2s:\n  rect 1 1  #card\n  repeat 2:  #dot\n    ${line}\n`;
    for (const [line, col, id] of [["pos #card", 9, "card"], ["pos #dot.2 5px 5px", 9, "dot"], ["mask #card", 10, "card"], ["pos 5px 5px -> #card over 5f", 20, "card"]] as const) {
      expect(diags(file(line))).toMatchObject([{ code: "E110", line: 4, col, fix: { line: 4, col, endLine: 4, endCol: col + 1, text: "" }, message: expect.stringContaining(`write ${id}`) }]);
    }
    for (const line of ["pos #other", "color #dots"]) expect(diags(file(line))).toMatchObject([{ code: "E110", message: expect.stringContaining("is not a colour") }]);
  });
  test("how far from an element, written as a calculation, gets a fix that puts the signs in front of the numbers", () => {
    const fixed = (line: string): unknown => diags(`scene s for 2s:\n  rect 1 1  #card\n  rect 2 2:\n    ${line}\n`).map(({ code, fix }) => [code, fix && `${line.slice(0, fix.col - 5)}${fix.text}${line.slice(fix.endCol - 5)}`]);
    expect(fixed("pos card + 5px - 5px")).toEqual([["E110", "pos card +5px -5px"]]);
    expect(fixed("pos card.2 - 5px 3px -> card + 1% -2px 3px ease pro over 5f")).toEqual([["E110", "pos card.2 -5px 3px -> card + 1% -2px 3px ease pro over 5f"]]);
    expect(fixed("pos 1px 1px -> card + 1% -2px 3px ease pro over 5f")).toEqual([["E110", "pos 1px 1px -> card +1% -2px 3px ease pro over 5f"]]);
    // The name of a number: that is one.
    expect(fixed("pos left + 5px 3px")).toEqual([["E110", "pos (left + 5px) 3px"]]);
    expect(fixed("pos card * 2 3px")).toEqual([["E110", "pos (card * 2) 3px"]]);
    expect(fixed("pin top-left 5px")).toEqual([["E110", "pin top left 5px"]]);
  });
  test("a comment without its space gets a fix that adds it", () => {
    const [d] = diags("scale 1 -> 2  #push it harder\n");
    expect(d).toMatchObject({ code: "E110", line: 1, col: 15, endCol: 20, fix: { line: 1, col: 16, endLine: 1, endCol: 16, text: " " } });
    expect(diags("lens 50 #a b\n")).toMatchObject([{ code: "E110", fix: { line: 1, col: 10, endLine: 1, endCol: 10, text: " " } }]);
    expect(diags("lens 50  #TODO: check\n")).toMatchObject([{ code: "E110", col: 10, fix: { col: 11, endCol: 11, text: " " } }]);
  });
  test("an id written before the colon gets a fix that moves it, and the block is not blamed", () => {
    expect(diags("scene s for 2s:\n  rect 100 100 #box:  # c\n    fill red\n")).toMatchObject([
      { code: "E110", line: 2, col: 16, endLine: 2, endCol: 20, fix: { line: 2, col: 16, endLine: 2, endCol: 21, text: ":  #box" } },
    ]);
    expect(diags("scene s for 2s #s1:\n  rect 1 1\n")).toMatchObject([{ code: "E110", line: 1, fix: { text: ":  #s1" } }]);
  });
  test("a fix is offered only where it cannot leave the line broken", () => {
    expect(diags("fill #dot red\n")).toMatchObject([{ code: "E110", line: 1, col: 6 }]);
    expect(diags("fill #dot red\n")[0]!.fix).toBeUndefined();
    expect(diags("bg linear(#fff, #dot)\n")[0]!.fix).toBeUndefined();
    expect(diags("fill red #k1:\n")[0]!.fix).toMatchObject({ text: " " });
  });
  test("gradients", () => {
    expect(diags("bg linear(#fff, #000\n")).toMatchObject([{ code: "E110", line: 1, col: 21 }]);
    expect(codes("bg linear(#fff)\n")).toEqual(["E110"]);
    expect(codes("bg linear()\n")).toEqual(["E110"]);
    expect(codes("bg linear(45deg, #fff, #000)\n")).toEqual(["E110"]);
    expect(codes("bg radial(#fff, #000, 45deg)\n")).toEqual(["E110"]);
    expect(codes("bg linear(#fff #000)\n")).toEqual(["E110"]);
    expect(codes("bg linear(#fff, #dot)\n")).toEqual(["E110"]);
    expect(diags("bg linear(#fff, #000, 45px)\n")).toMatchObject([{ code: "E204", line: 1, col: 23, endCol: 27 }]);
  });
  test("statements in the wrong place", () => {
    expect(diags("scene s for 2s:\n  scene t for 1s:\n    rect 1 1\n  rect 2 2\n")).toMatchObject([{ code: "E110", line: 2, col: 3 }]);
    expect(codes('scene s for 2s:\n  project "x" 10x10 @30\n')).toEqual(["E110"]);
    expect(codes("scene s for 2s:\n  let a = 1\n")).toEqual(["E110"]);
    expect(codes('scene s for 2s:\n  image a = "a.png"\n')).toEqual(["E110"]);
    expect(codes('note "x"\n')).toEqual(["E110"]);
    expect(codes('scene s for 2s:\n  group:\n    note "x"\n')).toEqual(["E110"]);
    expect(codes('scene s for 2s:\n  rect 10 10:\n    text "x"\n')).toEqual(["E110"]);
    expect(codes("scene s for 2s:\n  rect 10 10:\n    bg #fff\n")).toEqual(["E110"]);
    expect(codes("scene s for 2s:\n  group:\n    flash white 2f\n")).toEqual(["E110"]);
  });
});

describe("unknown statements", () => {
  test("no suggestion when nothing is close", () => {
    const [d] = diags("frobnicate 3\n");
    expect(d).toMatchObject({ code: "E111", severity: "error", file: "t.vs", line: 1, col: 1, endLine: 1, endCol: 11 });
    expect(d!.suggestion).toBeUndefined();
    expect(d!.fix).toBeUndefined();
    expect(codes("frobnicate\n")).toEqual(["E111"]);
  });
  test("the nearest keyword comes with a fix, and the block under it does not cascade", () => {
    expect(diags("scen logo for 2s:\n  rect 10 10\n")).toMatchObject([
      { code: "E111", line: 1, col: 1, endLine: 1, endCol: 5, suggestion: "scene", fix: { line: 1, col: 1, endLine: 1, endCol: 5, text: "scene" } },
    ]);
    expect(diags("lense 50\n")[0]).toMatchObject({ code: "E111", suggestion: "lens" });
    expect(diags("Project \"t\"\n")[0]).toMatchObject({ code: "E111", suggestion: "project" });
    expect(diags("zom 110%\n")[0]).toMatchObject({ code: "E111", suggestion: "zoom" });
    expect(diags("sceen logo for 2s\n")[0]).toMatchObject({ code: "E111", suggestion: "scene" });
    expect(diags("pallete ink #000\n")[0]).toMatchObject({ code: "E111", suggestion: "palette" });
    expect(diags("le x = 1\n")[0]).toMatchObject({ code: "E111", suggestion: "let" });
  });
  test("a fix is offered only when the word is one slip away from a single keyword", () => {
    expect(diags("lense 50\n")[0]!.fix).toMatchObject({ text: "lens" });
    expect(diags("Project \"t\"\n")[0]!.fix).toMatchObject({ text: "project" });
    expect(diags("SCENE logo for 2s\n")[0]).toMatchObject({ suggestion: "scene", fix: { text: "scene" } });
    expect(diags("sceen logo for 2s\n")[0]!.fix).toMatchObject({ text: "scene" });
    // Two slips, and the letter of an axis that would be lost.
    expect(diags("pallete ink #000\n")[0]!.fix).toBeUndefined();
    expect(diags("scaleX 50%\n")[0]).toMatchObject({ code: "E111", suggestion: "scale" });
    expect(diags("scaleX 50%\n")[0]!.fix).toBeUndefined();
  });
  test("a short word is not corrected into a different one", () => {
    for (const src of ["ink #0d0d0e\n", "img badge\n", "b 1\n", "x\n"]) {
      const [d] = diags(src);
      expect(d, src).toMatchObject({ code: "E111" });
      expect(d!.suggestion, src).toBeUndefined();
      expect(d!.fix, src).toBeUndefined();
    }
  });
  test("the message can be printed with its suggestion and fix", () => {
    expect(formatDiagnostic(diags("scen logo for 2s\n")[0]!)).toBe('E111 t.vs:1:1 unknown statement "scen" → did you mean "scene"? fix: 1:1-1:5="scene"');
  });
  test("inside a block, a line that opens a block must be a statement", () => {
    expect(diags("scene s for 2s:\n  grup:\n    pos 1px 2px\n  rect 1 1\n")).toMatchObject([{ code: "E111", line: 2, col: 3, endCol: 7, suggestion: "group" }]);
    expect(diags("scene s for 2s:\n  rec 10 10:  #box\n    fill red\n")).toMatchObject([{ code: "E111", line: 2, suggestion: "rect" }]);
  });
});

describe("words that are also names of built-in object members", () => {
  test("are unknown statements at the top level", () => {
    for (const word of ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"]) {
      expect(diags(`${word} 3\n`), word).toMatchObject([{ code: "E111", line: 1, col: 1 }]);
      expect(diags(`${word} 3\n`)[0]!.suggestion, word).toBeUndefined();
    }
  });
  test("are ordinary property names inside a block", () => {
    const body = sceneBody("constructor 3", "__proto__ 4", "toString 5") as PropStmt[];
    expect(body.map((p) => p.name)).toEqual(["constructor", "__proto__", "toString"]);
    expect(Object.getPrototypeOf(body[1])).toBe(Object.prototype);
  });
});

describe("recovery", () => {
  test("statements after an error are still parsed", () => {
    const { ast, diagnostics } = parse('lens\nproject "t" 1080x1920 @30\nwibble\nscene s for 1s:\n  rect 10 10:\n    fill\n    pos 1px 2px\n  ellipse 5 5\n', "t.vs");
    expect(diagnostics.map((d) => [d.code, d.line])).toEqual([["E110", 1], ["E111", 3], ["E110", 6]]);
    expect(kinds(ast.body)).toEqual(["project", "scene"]);
    const scene = ast.body[1] as SceneStmt;
    expect(kinds(scene.body)).toEqual(["element", "element"]);
    expect(((scene.body[0] as ElementStmt).body as PropStmt[]).map((p) => p.name)).toEqual(["pos"]);
  });
  test("a broken block header does not blame its body, and the body is still checked", () => {
    expect(diags("scene s fro 2s:\n  rect 10 10:\n    fill red\n  ellipse\nlens 50\n").map((d) => [d.code, d.line])).toEqual([["E110", 1], ["E110", 4]]);
  });
  test("at most one diagnostic per line, in source order", () => {
    const list = diags('\tzoom "a\nzoom $ "b\n  lens\n');
    expect(list.map((d) => d.line)).toEqual([1, 2, 3]);
    expect(list.every((d) => d.file === "t.vs" && d.severity === "error")).toBe(true);
  });
  test("appending a stray word to a good file reports only that word", () => {
    expect(diags(`${EXAMPLE}wibble\n`)).toMatchObject([{ code: "E111", line: 35, col: 1 }]);
  });
});

describe("the parser never throws, and never drops a line without saying so", () => {
  /** The line of every statement in the tree, in the order they are stored. */
  function statementLines(body: Stmt[]): number[] {
    const out: number[] = [];
    const todo: Stmt[] = [...body].reverse();
    while (todo.length > 0) {
      const s = todo.pop()!;
      out.push(s.span.line);
      if (s.kind === "scene" || s.kind === "element") for (let i = s.body.length - 1; i >= 0; i--) todo.push(s.body[i]!);
    }
    return out;
  }
  /** Problems with one parse result, as text; empty when the result is sound. */
  function problems(text: string): string[] {
    const out: string[] = [];
    let result: ReturnType<typeof parse>;
    try {
      result = parse(text, "m.vs");
    } catch (err) {
      return [`threw ${String(err)}`];
    }
    const lineCount = text.split("\n").length;
    let last = 0;
    for (const d of result.diagnostics) {
      if (!ALL_CODES.includes(d.code)) out.push(`unknown code ${d.code}`);
      if (d.severity !== "error" || d.file !== "m.vs") out.push(`bad header on ${d.code}`);
      if (!(d.line >= 1 && d.line <= lineCount && d.col >= 1 && d.endLine === d.line && d.endCol >= d.col)) out.push(`bad position ${d.code} ${d.line}:${d.col}-${d.endLine}:${d.endCol}`);
      if (d.line <= last) out.push(`line ${d.line} reported twice or out of order`);
      if (d.message.length === 0) out.push(`empty message on ${d.code}`);
      last = d.line;
    }
    // Every line is one statement, in order. A clean parse must account for all of them:
    // a line that is missing from the tree without a diagnostic would be compiled as if it had never been written.
    const lines = statementLines(result.ast.body);
    if (lines.some((line, i) => i > 0 && line <= lines[i - 1]!)) out.push("statements out of source order");
    const written = text.split("\n").length - (text === "" || text.endsWith("\n") ? 1 : 0);
    if (result.diagnostics.length === 0 && lines.length !== written) out.push(`${written} lines but ${lines.length} statements and no diagnostic`);
    if (lines.length > written) out.push("more statements than lines");
    return out;
  }
  /** Runs every text and returns the first few failures. */
  function sweep(texts: Iterable<string>): string[] {
    const failures: string[] = [];
    for (const text of texts) {
      const found = problems(text);
      if (found.length > 0 && failures.length < 5) failures.push(`${JSON.stringify(text.slice(0, 60))}: ${found.join("; ")}`);
    }
    return failures;
  }

  test("on any prefix of the example (a half-written file)", () => {
    function* prefixes() {
      for (let i = 0; i <= EXAMPLE.length; i++) yield EXAMPLE.slice(0, i);
    }
    expect(sweep(prefixes())).toEqual([]);
  });
  test("with any one character removed", () => {
    function* deletions() {
      for (let i = 0; i < EXAMPLE.length; i++) yield EXAMPLE.slice(0, i) + EXAMPLE.slice(i + 1);
    }
    expect(sweep(deletions())).toEqual([]);
  });
  test("with a stray character inserted anywhere", () => {
    function* insertions() {
      for (const ch of ["\t", '"', "#", ":", "(", ")", "\n", " ", "$", "-", "@", "\\", ",", ">", "\r", "\u00e9"]) {
        for (let i = 0; i <= EXAMPLE.length; i++) yield EXAMPLE.slice(0, i) + ch + EXAMPLE.slice(i);
      }
    }
    expect(sweep(insertions())).toEqual([]);
  });
  test("with any one line removed, doubled or moved to the end", () => {
    const lines = EXAMPLE.split("\n");
    function* shuffles() {
      for (let i = 0; i < lines.length; i++) {
        yield [...lines.slice(0, i), ...lines.slice(i + 1)].join("\n");
        yield [...lines.slice(0, i + 1), ...lines.slice(i)].join("\n");
        yield [...lines.slice(0, i), ...lines.slice(i + 1), lines[i]].join("\n");
      }
    }
    expect(sweep(shuffles())).toEqual([]);
  });
  test("on text that is not Videoscript at all", () => {
    expect(sweep(["\u0000", "\uFEFF", "\r\n\r\n", "::::", "-> -> ->", "((((", "@@@", '"', "#", "\t\t\t", " \n  \n   x", "scene\n\tscene\n\t\tscene", "a".repeat(5000), "😀 😀"])).toEqual([]);
  });
});
