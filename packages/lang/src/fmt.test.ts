import { describe, expect, test } from "vitest";
import { compile, type CompileInput, type SourceMeta } from "./compile/compile.js";
import { EFFECTS, isEffect } from "./compile/effects.js";
import { MOVES, MOVE_NAMES } from "./compile/moves.js";
import { PATTERNS, PATTERN_KINDS, type PatternKind } from "./compile/patterns.js";
import { EM_PROPERTIES, PATH_PROPERTIES, PROPERTIES, findProperty, type PropertyPlace, type PropertySpec, type SlotKind } from "./compile/properties.js";
import { convert } from "./compile/units.js";
import { format, formatUnchecked, plainNumber } from "./fmt.js";
import * as lang from "./index.js";
import { holdsOthers, isHeader, isLayout, type ElementKind, type File, type Stmt } from "./syntax/ast.js";
import { parse } from "./syntax/parser.js";
import { inputOf } from "./testing.js";
import { EASINGS } from "./timeline/easing.js";
import { BUNDLED_FONTS } from "./timeline/fonts.js";
import type { Timeline } from "./timeline/ir.js";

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

/** The same piece as `EXAMPLE`, written the way nobody should: every spelling the language accepts, none of them canonical. */
const MESSY = `


project   "halo"  @60   1080x1920
palette ink #0d0d0e ,paper #f4f1ea,   signal #ff5b2e
tempo 120
music "assets/bed.wav"   gain   -6
image badge="assets/badge.png"
let lift=-90px
mark hit at 2.5s
lens 50
bg linear( #ffffff,#8fa8ff ,90 )



scene logo intent "a ring of dots resolves into the mark" for 2s :
     note   "dots orbit in, snap to centre, mark pops"
     ellipse 28 28 :#dot
        fill ink
        pos 50% 42%
        scale 0->1 over 10f ease pop
     zoom 1->1.06 ease soft

scene card for 3s intent "the card tilts in and settles":
 group:  #card
  pos 50% 50%
  tilt 0 28->0 0 ease spring.default over 36f
  rect 760 940 radius 72:
        fill white
        shadow #00000033 60 0 24
  image badge:
   pos 0 lift
  text "Halo One" at 12f:
            font "Inter"
            size 3.4%
            color ink
            pos 0 300
            opacity 0->1 over 10f
 flash white 2f at hit

`;

const SOURCES: Record<string, SourceMeta | null> = {
  "a.png": { id: "aaaaaaaaaaaaaaaa", path: "a.png", kind: "image", duration: 0, width: 1920, height: 1080 },
  "assets/badge.png": { id: "2222222222222222", path: "assets/badge.png", kind: "image", duration: 0, width: 512, height: 512 },
  "assets/bed.wav": { id: "1111111111111111", path: "assets/bed.wav", kind: "audio", duration: 12, width: 0, height: 0 },
};
const input = (text: string): CompileInput => inputOf(text, { sources: SOURCES });

const fmt = (text: string): string => format(text, "t.vs");
/** Formats one line that stands at the top level, and gives it back without its line break. */
function line(src: string): string {
  const out = fmt(`${src}\n`);
  expect(out.endsWith("\n"), out).toBe(true);
  return out.slice(0, -1);
}
/** Formats lines written directly inside a scene, and gives them back without their indentation. */
function inScene(...lines: string[]): string[] {
  const out = fmt(`scene s for 2s:\n${lines.map((l) => `  ${l}\n`).join("")}`).split("\n");
  expect(out[0]).toBe("scene s for 2s:");
  expect(out.pop()).toBe("");
  return out.slice(1).map((l) => {
    expect(l.startsWith("  "), l).toBe(true);
    return l.slice(2);
  });
}
/** Formats property lines written under one element (its header given in canonical form), and gives them back without their indentation. */
function under(header: string, ...props: string[]): string[] {
  const out = inScene(`${header}:`, ...props.map((p) => `  ${p}`));
  expect(out[0]).toBe(`${header}:`);
  return out.slice(1).map((l) => {
    expect(l.startsWith("  "), l).toBe(true);
    return l.slice(2);
  });
}
/** The syntax errors of a text, as codes. */
const syntaxErrors = (text: string): string[] => parse(text, "t.vs").diagnostics.map((d) => d.code);

/** Every statement of a tree, parents before children. */
function* statements(body: readonly Stmt[]): Generator<Stmt> {
  for (const s of body) {
    yield s;
    if (isHeader(s)) yield* statements(s.body);
  }
}
/** Every comment of a file, in order: comment lines and comments after statements. */
function comments(text: string): string[] {
  const out: string[] = [];
  for (const s of statements(parse(text, "t.vs").ast.body)) {
    if (s.kind === "comment") out.push(s.text);
    else if (s.comment !== undefined) out.push(s.comment);
  }
  return out;
}
/** Every statement ID of a file, in order. */
function ids(text: string): string[] {
  const out: string[] = [];
  for (const s of statements(parse(text, "t.vs").ast.body)) if (s.id !== undefined) out.push(s.id);
  return out;
}
/** The shape of a file: which statements are in which block, comments with their text, blank lines left out. */
function shape(ast: File): unknown {
  const walk = (body: readonly Stmt[]): unknown[] =>
    body.filter((s) => s.kind !== "blank").map((s) => {
      if (s.kind === "comment") return `# ${s.text}`;
      if (s.kind === "scene") return [`scene ${s.name}`, walk(s.body)];
      if (s.kind === "element") return [s.element, walk(s.body)];
      if (s.kind === "em") return ["em", walk(s.body)];
      return s.kind === "prop" ? s.name : s.kind;
    });
  return walk(ast.body);
}
/** What a text compiles to, with the line numbers taken out: formatting moves lines and nothing else. */
function meaning(text: string): { timeline: Timeline | null; codes: string[] } {
  const r = compile(input(text));
  const timeline = r.timeline === null ? null : (JSON.parse(JSON.stringify(r.timeline)) as Timeline);
  if (timeline !== null) for (const s of Object.values(timeline.statements)) s.line = 0;
  return { timeline, codes: r.diagnostics.map((d) => d.code).sort() };
}

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

describe("the plan's tests", () => {
  test("canonical form", () => {
    expect(format('project "t" 1080x1920 @30\nscene  s  for 2s :\n    rect 10 10:\n        scale 1.05->1.2   ease snap   #k1\n        pos 5 6\n#note\n', "t.vs"))
      .toBe('project "t" 1080x1920 @30\nscene s for 2s:\n  rect 10 10:\n    scale 105% -> 120% ease snap  #k1\n    pos 5px 6px\n# note\n');
  });
  test("format is idempotent and keeps comments and single blank lines", () => {
    expect(format(format(EXAMPLE, "d.vs"), "d.vs")).toBe(format(EXAMPLE, "d.vs"));
    expect(format(EXAMPLE, "d.vs")).toBe(EXAMPLE);
  });
  test("format leaves a file with syntax errors untouched", () => {
    const text = 'project  "t"   1080x1920 @30\nscene  s  for 2s :\n    note "never closed\n    rect 10   10\n';
    expect(syntaxErrors(text)).toEqual(["E103"]);
    expect(format(text, "t.vs")).toBe(text);
  });
});

describe("the example of the language reference", () => {
  test("every accepted spelling of it comes out as the reference writes it", () => {
    expect(syntaxErrors(MESSY)).toEqual([]);
    expect(fmt(MESSY)).toBe(EXAMPLE);
  });
  test("formatting it changes nothing about what it compiles to", () => {
    const before = meaning(MESSY);
    expect(before.timeline).not.toBeNull();
    expect(meaning(fmt(MESSY))).toEqual(before);
    expect(meaning(EXAMPLE)).toEqual(before);
  });
});

// ---------------------------------------------------------------------------
// Every statement
// ---------------------------------------------------------------------------

describe("top-level statements", () => {
  test.each([
    ['project   "t"   1080x1920   @30', 'project "t" 1080x1920 @30'],
    ['project "t" @30 1080x1920', 'project "t" 1080x1920 @30'],
    ['project "t"', 'project "t"'],
    ['project "t" @29.97', 'project "t" @29.97'],
    ['project "t" 1080x1920', 'project "t" 1080x1920'],
    ["palette ink #0d0d0e ,paper   #F4F1EA,signal red", "palette ink #0d0d0e, paper #F4F1EA, signal red"],
    ["palette   one   #fff", "palette one #fff"],
    ["tempo 120   offset  0.5s", "tempo 120 offset 0.5s"],
    ["tempo 92.5", "tempo 92.5"],
    ["tempo 120 offset hit - 1b", "tempo 120 offset hit-1b"],
    ['music "a.wav"', 'music "a.wav"'],
    ['music "a.wav" gain -6 from 1s', 'music "a.wav" from 1s gain -6db'],
    ['music   "a.wav"   gain   -6db', 'music "a.wav" gain -6db'],
    ['music "a.wav" from 1.5s', 'music "a.wav" from 1.5s'],
    ['image badge="a b/badge.png"', 'image badge = "a b/badge.png"'],
    ["let lift=-90px", "let lift = -90px"],
    ["let k   =   1.05", "let k = 1.05"],
    ["let c = #FFF", "let c = #FFF"],
    ['let name = "Inter"', 'let name = "Inter"'],
    ["let g = linear(#fff,#000,45)", "let g = linear(#fff, #000, 45deg)"],
    ["let where = @2:3.2", "let where = @2:3.2"],
    ["let frame = 1920x1080", "let frame = 1920x1080"],
    ["let rate = @60", "let rate = @60"],
    ["let other = lift", "let other = lift"],
    ["mark hit at 2.5s", "mark hit at 2.5s"],
    ["mark late at  hit + 6f", "mark late at hit+6f"],
    ["mark m at @17:3", "mark m at @17:3"],
    ["mark m at @017:03.2 - 1b", "mark m at @17:3.2-1b"],
    ["mark x at logo.end -1b", "mark x at logo.end-1b"],
    ["mark x at scene.start", "mark x at scene.start"],
    ["lens   35", "lens 35"],
    ["bg  #fff", "bg #fff"],
    ["bg none", "bg none"],
    ["bg radial( white , black )", "bg radial(white, black)"],
    ["bg linear(#fff,#000)", "bg linear(#fff, #000)"],
    ["bg linear(#fff, #000, 45)", "bg linear(#fff, #000, 45deg)"],
    ["bg linear(ink,paper,signal,-30deg)", "bg linear(ink, paper, signal, -30deg)"],
    ["bg linear(ink 0,paper  .35 , signal 100%,90)", "bg linear(ink 0%, paper 35%, signal 100%, 90deg)"],
    ["bg radial(#fff,#000,x = .25 ,r=1)", "bg radial(#fff, #000, x=25%, r=100%)"],
    ["bg radial(#fff,#000 (5%*$i),y=(10% +5%))", "bg radial(#fff, #000 5% * $i, y=10% + 5%)"],
    ["bg linear(#fff (0-5%),(#000)  (-1*gap))", "bg linear(#fff 0 - 5%, #000 (-1 * gap))"],
    ["bg   #fff->#000 over 2f  ease linear at 3f", "bg #fff -> #000 ease linear over 2f at 3f"],
    ["let g = radial(#fff, #000, x=.3)", "let g = radial(#fff, #000, x=30%)"],
    ["flash white 2f at hit", "flash white 2f at hit"],
    ["flash  #fff   0.2s", "flash #fff 0.2s"],
    ["flash white 2f at @3:1 + 2f", "flash white 2f at @3:1+2f"],
    ["scene  a  for  2s", "scene a for 2s"],
    ["scene a", "scene a"],
    ["rect 10   10", "rect 10 10"],
    ["zoom 1.05", "zoom 105%"],
    ["look 540 960", "look 540px 960px"],
  ])("%s", (src, expected) => {
    expect(line(src)).toBe(expected);
  });

  test("a scene header: the duration first, then the origin in pixels, then the intent, and at the end how it comes", () => {
    expect(fmt('scene  a  intent "x" origin 0 0 500 for 1bar:\n  rect 1 1\n')).toBe('scene a for 1bar origin 0px 0px 500px intent "x":\n  rect 1 1\n');
    expect(fmt("scene a origin -5 10% depth for 2s\n")).toBe("scene a for 2s origin -5px 10% depth\n");
    expect(fmt('scene a transition wipe 90 12f origin 0 0 500 for 1bar intent "x"  #a\n')).toBe('scene a for 1bar origin 0px 0px 500px intent "x" transition wipe 90deg 12f  #a\n');
  });

  test("strings keep their value: quotes, backslashes and line breaks are written as escapes", () => {
    const src = 'scene s for 1s intent "say \\"hi\\"":\n  note "a\\\\b\\nc"\n  text "tab\there":\n    font "Instrument Serif"\n';
    expect(fmt(src)).toBe(src);
    const notes = (parse(fmt(src), "t.vs").ast.body[0] as { body: Stmt[] }).body[0] as { text: { value: string } };
    expect(notes.text.value).toBe("a\\b\nc");
  });
});

describe("statements inside a scene", () => {
  test("notes, backdrops, flashes and camera and finish properties", () => {
    expect(inScene('note   "dots orbit in"', 'note "it pops"   at  hit + 2f', "bg   radial(#fff,#000)", "flash  white  2f  at  10f", "zoom 1 -> 1.2", "saturation 0.8")).toEqual([
      'note "dots orbit in"', 'note "it pops" at hit+2f', "bg radial(#fff, #000)", "flash white 2f at 10f", "zoom 100% -> 120%", "saturation 80%",
    ]);
  });

  test.each([
    [["palette  ink   red ,edge #FFF"], ["palette ink red, edge #FFF"]],
    [["palette ink red over 6f ease   linear at  < + 1b"], ["palette ink red ease linear over 6f at <+1b"]],
    [["palette ink mix(red,blue ,50%) at end-1b"], ["palette ink mix(red, blue, 50%) at end-1b"]],
    [["palette times 2 every .5b over 2f ease spring( .4 )  at 1b :  # row", "    ink red,edge blue   # one", "    edge   ink  #two"],
      ["palette ease spring(0.4) over 2f every 0.5b times 2 at 1b:  # row", "  ink red, edge blue  # one", "  edge ink  #two"]],
  ])("a palette: %j", (src, expected) => {
    expect(inScene(...src)).toEqual(expected);
    expect(inScene(...expected)).toEqual(expected);
  });

  test.each([
    ["group", "group"],
    ["rect 760 940", "rect 760 940"],
    ["rect 760   940   radius   72", "rect 760 940 radius 72"],
    ["rect 760 940 for 1s at 12f radius 72", "rect 760 940 radius 72 at 12f for 1s"],
    ["ellipse 28 28", "ellipse 28 28"],
    ["poly 6 120", "poly 6 120"],
    ["star 5 120 50", "star 5 120 50"],
    ["line -100 0 100 0.5", "line -100 0 100 0.5"],
    ['path "M 0 0 L 10 10 Z"', 'path "M 0 0 L 10 10 Z"'],
    ['text "Hi \\"there\\""  at 12f', 'text "Hi \\"there\\"" at 12f'],
    ["text title", "text title"],
    ["image badge for 1s", "image badge for 1s"],
    ["rect w h radius r", "rect w h radius r"],
    ['text "x" at hit + 2f for 1b', 'text "x" at hit+2f for 1b'],
    ["rect 1 1 at scene.start", "rect 1 1 at scene.start"],
    ["rect 1 1 at end - 6f", "rect 1 1 at end-6f"],
    ["rect 1 1 at end -6f", "rect 1 1 at end-6f"],
    ["rect 1 1 at end-lift", "rect 1 1 at end-lift"],
    ["rect 1 1 at 1s+6f", "rect 1 1 at 1s+6f"],
    ["rect 1 1 at -5f", "rect 1 1 at -5f"],
    ["rect 1 1 at @2:1", "rect 1 1 at @2:1"],
    ["row", "row"],
    ["row at 2f align   end gap 9 stagger 2f from end for 1s", "row gap 9 align end stagger 2f from end at 2f for 1s"],
    ["stack spread 1s align start gap (2*9px)", "stack gap (2 * 9px) align start spread 1s"],
    ["grid  7 cell 9 9  gap 24px   12px", "grid 7 gap 24px 12px cell 9 9"],
    ["grid 7 cell 90px 80px", "grid 7 cell 90px 80px"],
    ["ring 240px face out arc 180 start -90deg", "ring 240px start -90deg arc 180 face out"],
    ["ring  radius", "ring radius"],
    ["panel   hug 44 24px  radius 48 at 1s", "panel hug 44 24px radius 48 at 1s"],
    ["rect around title", "rect around title"],
    ["rect around title.2 30  20px for 1s radius 9px", "rect around title.2 30 20px radius 9px for 1s"],
    ["ellipse around dot.3.plate (2*9)", "ellipse around dot.3.plate (2 * 9)"],
    ["line  under title  8px until 1s", "line under title 8px until 1s"],
  ])("element header: %s", (src, expected) => {
    expect(inScene(src)).toEqual([expected]);
  });

  test("the sizes in an element header are left as they are written", () => {
    expect(inScene("rect 10 20 radius 4", "rect 10px 20px radius 4px", "ellipse 1.50 2", "line 0 0 100px 0")).toEqual([
      "rect 10 20 radius 4", "rect 10px 20px radius 4px", "ellipse 1.5 2", "line 0 0 100px 0",
    ]);
  });

  test("a header has its colon exactly when something is indented under it", () => {
    expect(fmt("scene s for 2s :\n  group :\n    rect 1 1 :\n      fill red\n    ellipse 2 2\n")).toBe("scene s for 2s:\n  group:\n    rect 1 1:\n      fill red\n    ellipse 2 2\n");
  });
});

// ---------------------------------------------------------------------------
// Properties and their values
// ---------------------------------------------------------------------------

describe("properties", () => {
  test("a shape: bare numbers take the unit of the place they are in", () => {
    expect(under("rect 10 10",
      "pos 5 6", "pos 5 6 7", "scale 1.05", "scale 1.05 0.5", "rotate 15", "tilt 0 28", "opacity 0.5", "anchor 0 1", "blend add", "blur 12", "motionblur off",
      "fill #fff", "stroke red 4", "dash 4 2", "trim 0 0.5", "size 40 30", "radius 8", "shadow #00000033 60 0 24", "glow 40 0.6 red",
    )).toEqual([
      "pos 5px 6px", "pos 5px 6px 7px", "scale 105%", "scale 105% 50%", "rotate 15deg", "tilt 0deg 28deg", "opacity 50%", "anchor 0% 100%", "blend add", "blur 12px", "motionblur off",
      "fill #fff", "stroke red 4px", "dash 4px 2px", "trim 0% 50%", "size 40px 30px", "radius 8px", "shadow #00000033 60px 0px 24px", "glow 40px 60% red",
    ]);
  });

  test("a pin: its numbers are lengths, whether its point has one word or two", () => {
    // Behind the name of an element, how far from it is written with its sign.
    expect(under("rect 10 10", "pos card +5 -5", "pos card.2 5 5 5 -> card   +0.50 +5 0 over 3f", "pos +5 +5", "pos left 5", "pos left 5 +5")).toEqual([
      "pos card +5px -5px", "pos card.2 5px 5px 5px -> card +0.5px 5px 0px over 3f", "pos 5px 5px", "pos left 5px", "pos left 5px 5px",
    ]);
    expect(inScene("look card.1 +5 5 -> card.2 -5 5 -5 over 3f")).toEqual(["look card.1 +5px 5px -> card.2 -5px 5px -5px over 3f"]);
    expect(under("rect 10 10", "pin center", "pin   top left 48  0.5", "pin left 4 -> 8 -> hold 2f -> 2% over 3f", "pin bottom right (2*9)", "pin way 4 5")).toEqual([
      "pin center", "pin top left 48px 0.5px", "pin left 4px -> 8px -> hold 2f -> 2% over 3f", "pin bottom right (2 * 9)", "pin way 4px 5px",
    ]);
    expect(under("ring 90px", "turn 0 -> 80", "radius 4 -> 9px")).toEqual(["turn 0deg -> 80deg", "radius 4px -> 9px"]);
  });

  test("a text: its size is a length, its weight a plain number", () => {
    expect(under('text "x"', 'font   "Inter"', "size 60", "size 3.4%", "weight 700", "color ink", "align left", "tracking 2", "stroke #000 3")).toEqual([
      'font "Inter"', "size 60px", "size 3.4%", "weight 700", "color ink", "align left", "tracking 2px", "stroke #000 3px",
    ]);
    expect(under('text "x"', "leading 0.95", "leading   95%", "wrap 600", "wrap 80%", "fit 50%", "fit 400px", "figures   tabular")).toEqual([
      "leading 95%", "leading 95%", "wrap 600px", "wrap 80%", "fit 50%", "fit 400px", "figures tabular",
    ]);
  });

  test("the block for the marked words of a text, which means what it would under the text", () => {
    const src = 'scene s for 2s:\n text "one *two*"   :\n    size 60\n    em   :   #loud  # louder\n        size 5%\n        # about the colour\n        color   red\n\n\n        tracking 2\n    align left\n rect 1 1\n';
    const out = 'scene s for 2s:\n  text "one *two*":\n    size 60px\n    em:  #loud  # louder\n      size 5%\n      # about the colour\n      color red\n\n      tracking 2px\n    align left\n  rect 1 1\n';
    expect(fmt(src)).toBe(out);
    expect(fmt(out)).toBe(out);
  });

  test("the camera and the finish", () => {
    expect(inScene("look 540 960 100", "zoom 1.06", "orbit 10 -5", "roll 3", "exposure 0.5", "contrast 1.1", "saturation 0.8", "temperature -0.3", "vignette 0.3", "grain 0.1", "rgbsplit 3", "blur 4 -> 0 over 6f")).toEqual([
      "look 540px 960px 100px", "zoom 106%", "orbit 10deg -5deg", "roll 3deg", "exposure 0.5", "contrast 110%", "saturation 80%", "temperature -0.3", "vignette 30%", "grain 10%", "rgbsplit 3px", "blur 4px -> 0px over 6f",
    ]);
  });

  /** What a bare `0.5` becomes in a slot of each kind, and a value that is already canonical there. */
  const SAMPLE: Record<SlotKind, { bare: string; canonical: string }> = {
    percent: { bare: "0.5", canonical: "50%" },
    length: { bare: "0.5", canonical: "0.5px" },
    lengthX: { bare: "0.5", canonical: "0.5px" },
    lengthY: { bare: "0.5", canonical: "0.5px" },
    angle: { bare: "0.5", canonical: "0.5deg" },
    number: { bare: "0.5", canonical: "0.5" },
    gain: { bare: "0.5", canonical: "0.5db" },
    rate: { bare: "0.5", canonical: "0.5fps" },
    color: { bare: "#abc", canonical: "#abc" },
    paint: { bare: "#abc", canonical: "#abc" },
    word: { bare: "left", canonical: "left" },
    element: { bare: "cutout", canonical: "cutout" },
    string: { bare: '"Inter"', canonical: '"Inter"' },
    map: { bare: "#abc 0,#def 1", canonical: "#abc 0%, #def 100%" },
  };
  const place = (spec: PropertySpec): PropertyPlace => spec.elements[0] ?? "scene";
  const header = (kind: ElementKind): string =>
    ({ group: "group", panel: "panel 1 1", row: "row", stack: "stack", grid: "grid 2", ring: "ring 9", rect: "rect 1 1", ellipse: "ellipse 1 1", poly: "poly 3 1", star: "star 3 2 1", line: "line 0 0 1 1", burst: "burst 3 1 2", path: 'path "M0 0"', pixels: "pixels 2", svg: "svg logo", text: 'text "x"', image: "image a" })[kind];

  test.each(PROPERTIES.map((spec) => [`${spec.name} (${place(spec)})`, spec] as const))("the table of properties decides the units: %s", (_, spec) => {
    const where = place(spec);
    expect(findProperty(spec.name, where)).toBe(spec);
    for (let count = spec.min; count <= spec.slots.length; count++) {
      const slots = spec.slots.slice(0, count);
      const src = `${spec.name} ${slots.map((k) => SAMPLE[k].bare).join(" ")}`;
      const expected = `${spec.name} ${slots.map((k) => SAMPLE[k].canonical).join(" ")}`;
      const got = where === "scene" ? inScene(src) : under(header(where), src);
      expect(got, src).toEqual([expected]);
      // What is canonical stays as it is, and so does every step of an animation.
      const chain = `${expected} -> ${slots.map((k) => SAMPLE[k].bare).join(" ")} over 5f`;
      const chained = `${expected} -> ${slots.map((k) => SAMPLE[k].canonical).join(" ")} over 5f`;
      expect(where === "scene" ? inScene(expected, chain) : under(header(where), expected, chain), chain).toEqual([expected, chained]);
    }
  });

  test("a property written where it does not apply is still a property: its numbers mean what they mean elsewhere", () => {
    expect(under("rect 10 10", "zoom 1.05", "tracking 2")).toEqual(["zoom 105%", "tracking 2px"]);
    expect(under("group", "size 40 30", "radius 8", "trim 0 1")).toEqual(["size 40px 30px", "radius 8px", "trim 0% 100%"]);
    expect(inScene("pos 5 6", "opacity 0.5")).toEqual(["pos 5px 6px", "opacity 50%"]);
  });

  test("an unknown property is printed as it is written, tidied", () => {
    expect(under("rect 10 10", "wibble   1.05   -> 2", "scael 1.05")).toEqual(["wibble 1.05 -> 2", "scael 1.05"]);
  });

  test("names, and numbers that already have a unit, are never touched", () => {
    expect(under("rect 10 10", "scale k", "pos lift 50%", "scale 105%", "scale 5px", "pos 5deg 6", "rotate 2s", "opacity 12.5%")).toEqual([
      "scale k", "pos lift 50%", "scale 105%", "scale 5px", "pos 5deg 6px", "rotate 2s", "opacity 12.5%",
    ]);
  });

  test("values beyond what a property takes are kept, as written", () => {
    expect(under("rect 10 10", "rotate 1 2 3", "opacity 0.5 0.5")).toEqual(["rotate 1deg 2 3", "opacity 50% 0.5"]);
  });

  test("a let is not rewritten: only the place it is used knows what its number is", () => {
    expect(fmt("let k = 1.05\nlet d = 40\nscene s for 1s:\n  rect d d:\n    scale k\n")).toBe("let k = 1.05\nlet d = 40\nscene s for 1s:\n  rect d d:\n    scale k\n");
  });
});

describe("animations", () => {
  test.each([
    ["scale 0->1 ease pop over 10f->1.2 over 5f->1 at 12f", "scale 0% -> 100% ease pop over 10f -> 120% over 5f -> 100% at 12f"],
    ["tilt 0 28->0 0 ease spring.default over 36f", "tilt 0deg 28deg -> 0deg 0deg ease spring.default over 36f"],
    ["opacity 1 -> 0 over 6f at end-6f", "opacity 100% -> 0% over 6f at end-6f"],
    ["opacity 0 -> 1 over 10f ease soft", "opacity 0% -> 100% ease soft over 10f"],
    ["fill #ff0000->#0000ff over 10f", "fill #ff0000 -> #0000ff over 10f"],
    ["pos 0% 50% -> 100% 50% over 1s", "pos 0% 50% -> 100% 50% over 1s"],
    ["pos 0 0 -> lift 50%", "pos 0px 0px -> lift 50%"],
    ["pos 0 0 0 -> 10 20 30 over 250ms -> 0 0 0", "pos 0px 0px 0px -> 10px 20px 30px over 250ms -> 0px 0px 0px"],
    ["rotate 0 -> 360 over 1bar", "rotate 0deg -> 360deg over 1bar"],
    ["rotate 0 -> 90 over 2b at @2:1", "rotate 0deg -> 90deg over 2b at @2:1"],
    ["scale 1 -> 1.2 over dur at hit - 1b", "scale 100% -> 120% over dur at hit-1b"],
    ["scale 1 at 10f", "scale 100% at 10f"],
    ["size 10 10 -> 40 40 ease bounce", "size 10px 10px -> 40px 40px ease bounce"],
    ["trim 0 0 -> 0 1 ease linear over 20f", "trim 0% 0% -> 0% 100% ease linear over 20f"],
  ])("%s", (src, expected) => {
    expect(under("rect 10 10", src)).toEqual([expected]);
  });

  test.each([
    ["scale 0->1 over 10f->hold  20f->1.2 over 5f", "scale 0% -> 100% over 10f -> hold 20f -> 120% over 5f"],
    ["pos 0 0->50 5%->9 9   smooth over 1b ease linear at <", "pos 0px 0px -> 50px 5% -> 9px 9px smooth ease linear over 1b at <"],
    ["rotate 0->90 over 2f every   5f times 2 at > + 1f", "rotate 0deg -> 90deg over 2f every 5f times 2 at >+1f"],
    ["rotate 0->90 times 2 every 5f", "rotate 0deg -> 90deg every 5f times 2"],
    ["scale 1->1.1 over 1b->1 over 1b loop at <-2f", "scale 100% -> 110% over 1b -> 100% over 1b loop at <-2f"],
    ["scale 0->1 ease spring( .36 ) over 9f", "scale 0% -> 100% ease spring(0.36) over 9f"],
    ["scale 0->1 ease bezier(.2,.8, 1/2 ,max(0,1))->2 ease steps(4)", "scale 0% -> 100% ease bezier(0.2, 0.8, 1 / 2, max(0, 1)) -> 200% ease steps(4)"],
    ["wiggle  pos 6 .5% every  2s", "wiggle pos 6px 0.5% every 2s"],
    ["sway rotate 3 every (1b*3) at 1s", "sway rotate 3deg every (1b * 3) at 1s"],
    ["wiggle scale .05 seed 4 every 1s at >", "wiggle scale 5% every 1s seed 4 at >"],
    ["step 12", "step 12fps"],
    ["fill linear(red .1,blue)->linear(blue .9,red) over 5f", "fill linear(red 10%, blue) -> linear(blue 90%, red) over 5f"],
    ["stroke red 1->blue 9 over 5f  every 6f", "stroke red 1px -> blue 9px over 5f every 6f"],
    ["shadow #0000ff80 4 0 0->#0000ff00 9 1 2", "shadow #0000ff80 4px 0px 0px -> #0000ff00 9px 1px 2px"],
  ])("time: %s", (src, expected) => {
    expect(under("rect 10 10", src)).toEqual([expected]);
    expect(under("rect 10 10", expected)).toEqual([expected]);
  });

  test.each([
    ["expect   text  readable   #r", "expect text readable  #r"],
    ["expect palette<=5", "expect palette <= 5"],
    ["expect fonts <=  (1+1)", "expect fonts <= (1 + 1)"],
    ["expect contrast>= 4.50", "expect contrast >= 4.5"],
    ["expect margin >= .04", "expect margin >= 4%"],
    ["expect still <= .5b", "expect still <= 0.5b"],
  ])("what is expected: %s", (src, expected) => {
    expect(format(`${src}\n`, "t.vs")).toBe(`${expected}\n`);
    expect(format(`scene a for 1s:\n    ${src}\n`, "t.vs")).toBe(`scene a for 1s:\n  ${expected}\n`);
  });

  test.each([
    ["rect 1 1 until   9f at 3f", "rect 1 1 at 3f until 9f"],
    ["rect 1 1 until next.end - 5f", "rect 1 1 until next.end-5f"],
    ["rect 1 1 for 2f at >", "rect 1 1 at > for 2f"],
    ["rect 1 1 at < + 1b", "rect 1 1 at <+1b"],
    ["repeat 3 stagger 2f from  center at 5f", "repeat 3 stagger 2f from center at 5f"],
    ["repeat 3 as big until 9f spread 1b", "repeat 3 as big spread 1b until 9f"],
    ["each a in 1,2 stagger ( 1b/4 ) for 5f", "each a in 1, 2 stagger (1b / 4) for 5f"],
  ])("time in a header: %s", (src, expected) => {
    expect(inScene(`${src}:`, "  scale 1")[0]).toBe(`${expected}:`);
  });

  test("an easing the language does not have is kept: the formatter does not judge", () => {
    expect(under("rect 10 10", "scale 1 -> 2   ease snapp")).toEqual(["scale 100% -> 200% ease snapp"]);
  });
});

describe("numbers", () => {
  test.each([
    ["rotate .5", "rotate 0.5deg"],
    ["rotate +5", "rotate 5deg"],
    ["rotate 007", "rotate 7deg"],
    ["rotate 1.50", "rotate 1.5deg"],
    ["rotate -0", "rotate 0deg"],
    ["rotate -0.0deg", "rotate 0deg"],
    ["exposure 0.0000001", "exposure 0.0000001"],
    ["exposure -0.00000000125", "exposure -0.00000000125"],
    ["rgbsplit 1000000000", "rgbsplit 1000000000px"],
    ["rgbsplit 123456789.01234567890123456789", "rgbsplit 123456789.01234567px"],
    ["scale .5", "scale 50%"],
    ["scale 2", "scale 200%"],
    ["scale -1", "scale -100%"],
    ["scale 0", "scale 0%"],
    ["scale 1.0", "scale 100%"],
    ["scale 0.07", "scale 7%"],
    ["scale 0.57", "scale 57%"],
    ["scale 1.1", "scale 110%"],
    ["scale 0.125", "scale 12.5%"],
    ["opacity 0.005", "opacity 0.5%"],
    ["scale 0.00000001", "scale 0.000001%"],
    ["scale 1234567.8", "scale 123456780%"],
    // As a percent it would be past the largest number there is.
    ["scale 1000000000", "scale 1000000000"],
  ])("%s", (src, expected) => {
    expect(under("rect 10 10", src)).toEqual([expected]);
  });

  test("a number is never printed with an exponent, which the language cannot read", () => {
    const out = fmt("let tiny = 0.000000000001\nlet huge = 1000000000\nscene s for 2s:\n  rect 1 1:\n    scale 0.000000000001\n");
    expect(out).not.toMatch(/\de[+-]?\d/);
    expect(syntaxErrors(out)).toEqual([]);
    expect(out).toBe("let tiny = 0.000000000001\nlet huge = 1000000000\nscene s for 2s:\n  rect 1 1:\n    scale 0.0000000001%\n");
  });

  test("a ratio becomes a percent only when the compiler reads both as the same number", () => {
    const frame = { width: 1080, height: 1920 };
    let rewritten = 0;
    let kept = 0;
    for (let k = 1; k <= 2000; k++) {
      const ratio = String(k / 1000);
      const [out] = under("rect 10 10", `scale ${ratio}`);
      if (out === `scale ${ratio}`) {
        kept++;
        continue;
      }
      rewritten++;
      const m = /^scale (-?[0-9.]+)%$/.exec(out!);
      expect(m, out).not.toBeNull();
      expect(convert(Number(m![1]), "%", "percent", frame), ratio).toBe(Number(ratio));
      // The percent is the ratio with its point moved two places: nothing is rounded.
      expect(Number(m![1]), ratio).toBeCloseTo(Number(ratio) * 100, 9);
    }
    expect(rewritten).toBeGreaterThan(1000);
    // Every whole percent is exact, so none of those is left behind.
    for (let p = 0; p <= 300; p++) expect(under("rect 10 10", `scale ${String(p / 100)}`)).toEqual([`scale ${p}%`]);
    // Whatever was kept is kept for that reason and no other.
    const [third] = under("rect 10 10", "scale 0.333");
    expect(third).toBe(convert(33.3, "%", "percent", frame) === 0.333 ? "scale 33.3%" : "scale 0.333");
    expect(kept + rewritten).toBe(2000);
  });
});

// ---------------------------------------------------------------------------
// Comments, IDs, blank lines
// ---------------------------------------------------------------------------

describe("comments", () => {
  test("a comment is written with one space after its #", () => {
    expect(fmt("#note\n# note\n#   indented\n#\n#    \n")).toBe("# note\n# note\n#   indented\n#\n#\n");
  });

  test("a row of # marks stays a row", () => {
    expect(fmt("## heading\n########\n#! odd\n")).toBe("## heading\n########\n# ! odd\n");
  });

  test("a comment after a statement follows two spaces", () => {
    expect(inScene("rect 10 10 # the box", "zoom 1.05     #    push in", "note \"n\" #", "flash white 2f# bang")).toEqual([
      "rect 10 10  # the box", "zoom 105%  #    push in", 'note "n"  #', "flash white 2f  # bang",
    ]);
  });

  test("an ID follows two spaces, after the colon of a header, and a comment follows the ID", () => {
    expect(inScene("rect 10 10:#box# the box", "  fill red  #paint", "ellipse 5 5 #dot", "zoom 1 -> 2   #grow   # push")).toEqual([
      "rect 10 10:  #box  # the box", "  fill red  #paint", "ellipse 5 5  #dot", "zoom 100% -> 200%  #grow  # push",
    ]);
  });

  test("an ID after a colour stays an ID, and a colour at the end of a line stays a colour", () => {
    const out = under("rect 10 10", "fill #fff #abc", "stroke #000 2 #def", "fill #fff");
    expect(out).toEqual(["fill #fff  #abc", "stroke #000 2px  #def", "fill #fff"]);
    expect(ids(`scene s for 2s:\n  rect 10 10:\n${out.map((l) => `    ${l}\n`).join("")}`)).toEqual(["abc", "def"]);
  });

  test("every kind of statement keeps its ID and its comment", () => {
    const src = [
      'project "t" 1080x1920 @30 #p # the piece',
      "palette ink #000 #pal # colours",
      "tempo 120 #t # beat",
      'music "a.wav" #m # bed',
      'image a = "a.png" #i # picture',
      "let k = 2 #konst # twice",
      "let c = #fff #white # a colour and then an ID",
      "mark hit at 1s #h # the hit",
      "lens 50 #l # normal",
      "bg black #b # dark",
      "bg #fff #paper # light",
      "zoom 1 #z # camera",
      "flash white 2f #pop # bang",
      "scene one for 1s #first # empty",
      "scene two for 1s: #second # full",
      '  note "n" #memo # remember',
      "  group: #g # pair",
      "    rect 1 1 #r # square",
      "    scale 1 #s # same",
      "",
    ].join("\n");
    expect(syntaxErrors(src)).toEqual([]);
    const out = fmt(src);
    expect(out).toBe([
      'project "t" 1080x1920 @30  #p  # the piece',
      "palette ink #000  #pal  # colours",
      "tempo 120  #t  # beat",
      'music "a.wav"  #m  # bed',
      'image a = "a.png"  #i  # picture',
      "let k = 2  #konst  # twice",
      "let c = #fff  #white  # a colour and then an ID",
      "mark hit at 1s  #h  # the hit",
      "lens 50  #l  # normal",
      "bg black  #b  # dark",
      "bg #fff  #paper  # light",
      "zoom 100%  #z  # camera",
      "flash white 2f  #pop  # bang",
      "scene one for 1s  #first  # empty",
      "scene two for 1s:  #second  # full",
      '  note "n"  #memo  # remember',
      "  group:  #g  # pair",
      "    rect 1 1  #r  # square",
      "    scale 100%  #s  # same",
      "",
    ].join("\n"));
    expect(ids(out)).toEqual(ids(src));
    expect(ids(out)).toHaveLength(19);
    expect(comments(out)).toEqual(comments(src));
    expect(comments(out)).toHaveLength(19);
  });

  test("a comment line takes the indentation of the block it belongs to", () => {
    // Between two lines of a scene, written at the margin: it belongs to the scene.
    expect(fmt("scene s for 2s:\n  rect 10 10:\n    fill red\n# about the zoom\n  zoom 1\n")).toBe("scene s for 2s:\n  rect 10 10:\n    fill red\n  # about the zoom\n  zoom 100%\n");
    // Indented deeper than the block that is ending: it belongs to that block.
    expect(fmt("scene s for 2s:\n  rect 10 10:\n    fill red\n        # still about the rect\nscene t for 1s\n")).toBe("scene s for 2s:\n  rect 10 10:\n    fill red\n    # still about the rect\nscene t for 1s\n");
    // Before the first line of a block: it belongs to the block.
    expect(fmt("scene s for 2s:\n# first\n      rect 10 10\n")).toBe("scene s for 2s:\n  # first\n  rect 10 10\n");
    // The last line of the file, inside a block.
    expect(fmt("scene s for 2s:\n    rect 10 10\n    # last word\n")).toBe("scene s for 2s:\n  rect 10 10\n  # last word\n");
    // The last line of the file, at the margin.
    expect(fmt("scene s for 2s:\n    rect 10 10\n# last word\n")).toBe("scene s for 2s:\n  rect 10 10\n# last word\n");
  });

  test("a comment keeps its blank lines: one before, one after", () => {
    const src = "scene a for 1s:\n  rect 10 10\n\n\n  # trailing comment in a\n\n\nscene b for 1s\n";
    expect(fmt(src)).toBe("scene a for 1s:\n  rect 10 10\n\n  # trailing comment in a\n\nscene b for 1s\n");
  });

  test("a file with only comments", () => {
    expect(fmt("#a\n\n\n# b\n#\n")).toBe("# a\n\n# b\n#\n");
    expect(fmt("   # indented, alone")).toBe("# indented, alone\n");
  });

  test("the text of a comment is never changed", () => {
    const texts = ["plain", "  two spaces first", "# starts with a mark", "-> 100% ease over at for", "\"quoted\" #id 50%", "tab\tinside", "trailing mark #", ""];
    const src = texts.map((t) => `#${t === "" ? "" : ` ${t}`}\n`).join("") + texts.map((t, i) => `let v${i} = ${i} #${t === "" ? "" : ` ${t}`}\n`).join("");
    expect(comments(src)).toEqual([...texts, ...texts]);
    expect(comments(fmt(src))).toEqual([...texts, ...texts]);
    expect(fmt(fmt(src))).toBe(fmt(src));
  });
});

describe("blank lines", () => {
  test("a run of blank lines becomes one; those at the start and the end of the file go", () => {
    const src = '\n\nproject "t" 1080x1920 @30\n\n\n\nscene s for 2s:\n\n\n  rect 10 10\n   \n\t\n  zoom 1\n\n\n';
    expect(fmt(src)).toBe('project "t" 1080x1920 @30\n\nscene s for 2s:\n\n  rect 10 10\n\n  zoom 100%\n');
  });

  test("no blank line is added where there was none", () => {
    const src = 'project "t" 1080x1920 @30\nscene a for 1s:\n  rect 1 1\nscene b for 1s:\n  rect 2 2\n';
    expect(fmt(src)).toBe(src);
  });

  test("an empty file, and a file of blank lines, format to nothing", () => {
    expect(fmt("")).toBe("");
    expect(fmt("\n")).toBe("");
    expect(fmt("\n\n\n")).toBe("");
    expect(fmt("   \n\t\n  ")).toBe("");
  });

  test("the file ends with exactly one line break", () => {
    expect(fmt("rect 10 10")).toBe("rect 10 10\n");
    expect(fmt("rect 10 10\n\n\n\n")).toBe("rect 10 10\n");
    expect(fmt("rect 10 10   ")).toBe("rect 10 10\n");
    expect(fmt("scene s for 1s:\n  rect 10 10")).toBe("scene s for 1s:\n  rect 10 10\n");
  });
});

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

describe("indentation and spacing", () => {
  test("any consistent indentation becomes two spaces a level", () => {
    const body = (a: string, b: string, c: string): string => `scene s for 2s:\n${a}group:\n${a}${b}rect 1 1:\n${a}${b}${c}fill red\n${a}${b}ellipse 2 2\n${a}zoom 1\n`;
    const canonical = "scene s for 2s:\n  group:\n    rect 1 1:\n      fill red\n    ellipse 2 2\n  zoom 100%\n";
    for (const [a, b, c] of [[" ", " ", " "], ["   ", "     ", " "], ["        ", "  ", "    "], ["  ", "  ", "  "]] as const) {
      expect(fmt(body(a, b, c))).toBe(canonical);
    }
  });

  test("tabs and runs of spaces between words become one space; spaces at the end of a line go", () => {
    expect(fmt('project\t"t"\t\t1080x1920 \t @30   \nscene s for 2s:\t\n  rect\t10\t10:  \t\n    scale\t1.05\t->\t1.2\t\n')).toBe('project "t" 1080x1920 @30\nscene s for 2s:\n  rect 10 10:\n    scale 105% -> 120%\n');
  });

  test("a tab in the indentation is a syntax error, so the file comes back as it is", () => {
    const text = "scene s for 2s:\n\trect 10   10\n";
    expect(syntaxErrors(text)).toEqual(["E102"]);
    expect(fmt(text)).toBe(text);
  });

  test("Windows line endings are kept, and nothing else differs", () => {
    const crlf = MESSY.replace(/\n/g, "\r\n");
    const out = fmt(crlf);
    expect(out).toBe(EXAMPLE.replace(/\n/g, "\r\n"));
    expect(out.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(fmt(out)).toBe(out);
    expect(comments(fmt("# one  \r\nrect 1 1 # two  \r\n"))).toEqual(["one", "two"]);
  });

  test("the first line break of the file decides how lines end", () => {
    expect(fmt("rect 1 1\r\nrect 2 2\nrect 3 3")).toBe("rect 1 1\r\nrect 2 2\r\nrect 3 3\r\n");
    expect(fmt("rect 1 1\nrect 2 2\r\nrect 3 3\r\n")).toBe("rect 1 1\nrect 2 2\nrect 3 3\n");
    expect(fmt("rect 1 1")).toBe("rect 1 1\n");
  });

  test("a byte order mark stays where it is", () => {
    expect(fmt('\uFEFFproject   "t" 1080x1920 @30\n')).toBe('\uFEFFproject "t" 1080x1920 @30\n');
    expect(fmt("\uFEFF")).toBe("\uFEFF");
    expect(fmt("\uFEFF\n\n# only\n")).toBe("\uFEFF# only\n");
  });
});

// ---------------------------------------------------------------------------
// What the formatter must never do
// ---------------------------------------------------------------------------

describe("a file with syntax errors comes back unchanged", () => {
  test.each([
    ["E101", "scene s for 2s:\n  rect 10   10 ?\n"],
    ["E101", "scene s for 2s:\n  text 'single'\n"],
    ["E102", "scene s for 2s:\n    rect 10 10\n  zoom   1\n   roll 2\n"],
    ["E102", "scene s for 2s:\nrect   10 10\n"],
    ["E102", "rect 10 10\n    fill   red\n"],
    ["E102", "  rect   10 10\n"],
    ["E103", 'project "t   1080x1920 @30\nscene  s  for 2s\n'],
    ["E110", "scene s for 2s:\n  rect   10\n"],
    ["E110", "scene s for 2s:\n  rect 10 10 #box:\n    fill   red\n"],
    ["E110", "scene s for 2s:\n  rect 10 10 #c more\n"],
    ["E110", "scene s for 2s:\n  rect 1 1:\n    scale   1 ease snap\n"],
    ["E111", "wibble   3\n"],
    ["E204", "scene s for 2s:\n  rect 10pt   10\n"],
    ["E209", "lens   1" + "0".repeat(400) + "\n"],
  ])("%s: %j", (code, text) => {
    expect(syntaxErrors(text)).toContain(code);
    expect(fmt(text)).toBe(text);
    expect(fmt(text.replace(/\n/g, "\r\n"))).toBe(text.replace(/\n/g, "\r\n"));
  });

  test("one broken line is enough, however much of the rest could be formatted", () => {
    const text = `${MESSY}scene last for 1s:\n  rect 10 10 ?\n`;
    expect(fmt(text)).toBe(text);
  });
});

describe("every change of one character to the example", () => {
  /** One parse of a text: whether it has syntax errors, and what a formatter must not lose. */
  function read(text: string): { broken: boolean; kept: unknown } {
    const { ast, diagnostics } = parse(text, "t.vs");
    const all = [...statements(ast.body)];
    const notes = all.flatMap((s) => (s.kind === "comment" ? [s.text] : s.comment !== undefined ? [s.comment] : []));
    return { broken: diagnostics.length > 0, kept: { comments: notes, ids: all.flatMap((s) => (s.id === undefined ? [] : [s.id])), shape: shape(ast) } };
  }
  /** What must hold for any text at all. True when the text could be formatted. */
  function check(text: string): boolean {
    const before = read(text);
    const out = fmt(text);
    if (before.broken) {
      expect(out, text).toBe(text);
      return false;
    }
    expect(formatUnchecked(text, "t.vs"), text).toBe(out);
    expect(read(out), text).toEqual(before);
    expect(fmt(out), text).toBe(out);
    expect(meaning(out), text).toEqual(meaning(text));
    return true;
  }

  test("with one character taken out", () => {
    let valid = 0;
    for (let i = 0; i < MESSY.length; i++) if (check(MESSY.slice(0, i) + MESSY.slice(i + 1))) valid++;
    // Enough of them still parse for this to be a test of the printer and not only of the way out.
    expect(valid).toBeGreaterThan(MESSY.length / 3);
  });

  test.each(["#", '"', "\n", " ", "-", ":"])("with %j put in", (ch) => {
    let valid = 0;
    for (let i = 0; i <= MESSY.length; i++) if (check(MESSY.slice(0, i) + ch + MESSY.slice(i))) valid++;
    expect(valid).toBeGreaterThan(0);
  });

  test("with two neighbours swapped", () => {
    for (let i = 0; i + 1 < MESSY.length; i++) check(MESSY.slice(0, i) + MESSY[i + 1]! + MESSY[i]! + MESSY.slice(i + 2));
  });
});

describe("a file with mistakes that are not syntax is still formatted", () => {
  test("unknown names, properties and easings; values out of range; a missing project line", () => {
    const src = "scene s for 2s:\n  image nothing:\n    wibble   1.05\n    scale 1 -> 2   ease snapp\n    opacity   50\n  rect 1 1 at   nowhere\n";
    expect(syntaxErrors(src)).toEqual([]);
    expect(compile(input(src)).diagnostics.filter((d) => d.severity === "error").length).toBeGreaterThan(3);
    expect(fmt(src)).toBe("scene s for 2s:\n  image nothing:\n    wibble 1.05\n    scale 100% -> 200% ease snapp\n    opacity 5000%\n  rect 1 1 at nowhere\n");
  });

  test("its diagnostics are the same before and after", () => {
    const src = "scene s for 2s:\n  image nothing:\n    wibble   1.05\n    scale 1 -> 2   ease snapp\n    opacity   50\n  rect 1 1 at   nowhere\n";
    expect(meaning(fmt(src))).toEqual(meaning(src));
  });
});

describe("plainNumber", () => {
  test("writes every number in plain digits that read back as the same number", () => {
    const numbers = [0, 1, -1, 0.5, 1.05, 100, 1e21, 1e22, 1.5e300, 1e-7, 1.25e-9, 5e-324, 123456789012345680000, 0.1 + 0.2, 1 / 3, -1e-10, 2 ** 53, 1.7976931348623157e308];
    for (let k = -30; k <= 30; k++) numbers.push(10 ** k, 7.25 * 10 ** k, -3.0000001 * 10 ** k);
    for (const n of numbers) {
      const text = plainNumber(n);
      expect(text, String(n)).toMatch(/^-?\d+(\.\d+)?$/);
      expect(Number(text), text).toBe(n);
    }
  });

  test.each([
    [0, "0"], [-0, "0"], [1.5, "1.5"], [-2.25, "-2.25"], [1e21, "1000000000000000000000"], [1.5e22, "15000000000000000000000"],
    [1e-7, "0.0000001"], [-1.25e-9, "-0.00000000125"], [123456.789, "123456.789"],
  ])("%s is written %s", (n, text) => {
    expect(plainNumber(n)).toBe(text);
  });
});

describe("text in other scripts", () => {
  test("strings, comments and names in a string are kept as they are", () => {
    const src = 'scene s for 1s:   # caf\u00e9 \u65e5\u672c\u8a9e\n  text   "caf\u00e9 \u65e5\u672c\u8a9e \u{20000}"\n# \u00fc\n';
    expect(syntaxErrors(src)).toEqual([]);
    expect(fmt(src)).toBe('scene s for 1s:  # caf\u00e9 \u65e5\u672c\u8a9e\n  text "caf\u00e9 \u65e5\u672c\u8a9e \u{20000}"\n# \u00fc\n');
  });
});

describe("the package", () => {
  test("exports the formatter", () => {
    expect(lang.format).toBe(format);
    expect(Object.keys(lang)).not.toContain("formatUnchecked");
  });
});

describe("format is idempotent and loses nothing", () => {
  const SAMPLES: Record<string, string> = {
    example: EXAMPLE,
    messy: MESSY,
    comments: "#a\n\n  # b\nproject \"t\" 1080x1920 @30\nscene s for 2s: #s # c\n# d\n    rect 1 1: # e\n# f\n        fill red #k # g\n      # h\n    zoom 1\n# i\n",
    nesting: "project \"t\" 1080x1920 @30\nscene s for 2s:\n group:\n  group:\n   group:\n    group:\n     rect 1 1:\n      pos 1 2\n     # deep\n    ellipse 2 2\n  text \"x\"\n zoom 1\n",
    times: "project \"t\" 1080x1920 @30\ntempo 120 offset 0.5s\nmark a at @2:1\nmark b at a + 1b\nscene s for 2bar:\n  rect 1 1 at b - 2f for 1b:\n    scale 0 -> 1 over 100ms -> 1.2 over 3f -> 1 at end - 10f\n  flash white 2f at scene.end - 2f\n",
    paints: "project \"t\" 1080x1920 @30\npalette a #123, b #abcdef80\nbg linear(a, b, white, 30)\nscene s for 1s:\n  bg radial(#fff, a)\n  rect 1 1:\n    fill linear(a,b)\n  ellipse 1 1:\n    fill none\n    stroke b 2\n",
  };

  test.each(Object.entries(SAMPLES))("%s", (_, src) => {
    expect(syntaxErrors(src)).toEqual([]);
    const once = fmt(src);
    expect(fmt(once)).toBe(once);
    expect(syntaxErrors(once)).toEqual([]);
    expect(comments(once)).toEqual(comments(src));
    expect(ids(once)).toEqual(ids(src));
    expect(shape(parse(once, "t.vs").ast)).toEqual(shape(parse(src, "t.vs").ast));
    expect(meaning(once)).toEqual(meaning(src));
    expect(formatUnchecked(src, "t.vs")).toBe(once);
  });

  test("the result is the same whatever the file is called, and the same every time", () => {
    expect(format(MESSY, "a.vs")).toBe(format(MESSY, "some dir/b.vs"));
    expect(format(MESSY, "a.vs")).toBe(format(MESSY, "a.vs"));
  });

  test("blocks nested as deep as they go are formatted like any others", () => {
    const nest = (depth: number): string => {
      let src = "scene s for 1s:\n";
      for (let i = 1; i <= depth; i++) src += `${" ".repeat(i)}group:\n`;
      return `${src}${" ".repeat(depth + 1)}rect 1   1\n`;
    };
    const depth = 32;
    const out = fmt(nest(depth));
    const lines = out.split("\n");
    expect(lines).toHaveLength(depth + 3);
    expect(lines[depth + 1]).toBe(`${"  ".repeat(depth + 1)}rect 1 1`);
    expect(fmt(out)).toBe(out);
    // Deeper than that is an error, and a file with one comes back untouched, with all that is in it.
    expect(format(nest(33), "t.vs")).toBe(nest(33));
    expect(format(nest(1500), "t.vs")).toBe(nest(1500));
  });
});

// ---------------------------------------------------------------------------
// Generated files
// ---------------------------------------------------------------------------

/** A repeatable source of numbers in [0, 1): the tests must give the same result every run. */
function generator(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** A valid piece, written with every freedom the language gives: spacing, indentation, clause order, bare numbers, comments, IDs, blank lines. */
function generate(seed: number): string {
  const next = generator(seed);
  const int = (lo: number, hi: number): number => lo + Math.floor(next() * (hi - lo + 1));
  const pick = <T>(items: readonly T[]): T => items[int(0, items.length - 1)]!;
  const chance = (p: number): boolean => next() < p;
  const shuffle = <T>(items: T[]): T[] => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = int(0, i);
      [items[i], items[j]] = [items[j]!, items[i]!];
    }
    return items;
  };
  const gap = (): string => pick([" ", " ", " ", "  ", "    ", "\t", " \t"]);
  const words = (...tokens: string[]): string => tokens.filter((t) => t !== "").reduce((a, b) => (a === "" ? b : a + gap() + b), "");
  let idCount = 0;
  /** What may follow a statement: an ID, a comment, stray spaces. */
  const tail = (): string => {
    let out = "";
    if (chance(0.25)) out += `${gap()}#id${++idCount}`;
    if (chance(0.25)) out += gap() + pick(["# note", "#", "#   wide", "## loud", "# -> 50% at end  "]);
    return out + pick(["", "", "", " ", "\t "]);
  };
  const out: string[] = [];
  const emit = (indent: number, text: string): void => {
    if (chance(0.15)) for (let n = int(1, 3); n > 0; n--) out.push(pick(["", "", "   ", "\t"]));
    if (chance(0.15)) out.push(" ".repeat(int(0, 12)) + pick(["# a line of its own", "#tight", "#", "## banner ##"]));
    out.push(" ".repeat(indent) + text);
  };

  const colour = (): string => pick(["white", "black", "red", "c1", "c2", "#fff", "#0d0d0e", "#FF5B2E80"]);
  /** A percent, written as a percent or as the ratio it stands for. */
  const percent = (lo: number, hi: number): string => {
    const p = chance(0.7) ? int(lo, hi) : Math.min(hi, int(lo, hi - 1) + pick([0.5, 0.25, 0.1, 0.3]));
    if (chance(0.5)) return `${p}%`;
    // Exact: the digits of the percent with the point moved two places.
    const [whole, frac = ""] = String(p).split(".");
    const digits = whole!.padStart(3, "0");
    return `${digits.slice(0, -2).replace(/^0+(?=\d)/, "")}.${digits.slice(-2)}${frac}`.replace(/\.?0+$/, "") || "0";
  };
  /** The same value as a calculation, written as untidily as everything else. */
  const calculated = (kind: SlotKind, plain: string): string => {
    const open = pick(["(", "( "]);
    const by = pick(["*", " *", "* ", "  *  "]);
    if (kind === "word" || kind === "string") return `if(1${pick(["<", " < "])}2,${plain},${plain})`;
    if (kind === "color" || kind === "paint") return pick([`mix(${plain},${colour()} ,${pick(["30%", "0.5"])})`, `alpha( ${plain}, 40%)`, `pick(3, red,${plain})`, `(${plain})`]);
    return pick([`${open}${plain}${by}1)`, `${open}1${by}(${plain}))`, `${open}(${plain}+${plain})/2)`, `(${plain} -0)`, `max( ${plain})`, `${open}-(-${plain.startsWith("-") ? `(${plain})` : plain}))`, `pick(0,${plain},rand(1, 2))`, `(${plain})`]);
  };
  /** A gradient, with whatever it can say of its colours and itself. */
  const gradient = (kind: "linear" | "radial", colours: number): string => {
    let place = 0;
    const stop = (): string => {
      if (chance(0.5)) return colour();
      place += int(0, 30);
      return words(colour(), pick([`${place}%`, `(${place}% * 1)`, `(${place}%-0%)`]));
    };
    const items = Array.from({ length: colours }, stop);
    if (kind === "linear" && chance(0.5)) items.push(pick(["45", "90deg", "-30deg", "(2*15deg)", ".5deg"]));
    if (kind === "radial") items.push(...shuffle(["x", "y", "r"]).slice(0, int(0, 3)).map((name) => name + pick(["=", " = ", "= "]) + pick(["30%", ".3", "0.25", "(10% + 5%)", "1"])));
    return `${kind}${pick(["(", "( "])}${items.join(pick([",", ", ", " , "]))}${pick([")", " )"])}`;
  };
  /** A pattern, with some of its values in any order. */
  const pattern = (kind: PatternKind): string => {
    const { colors, values } = PATTERNS[kind];
    const some = shuffle(Object.entries(values)).slice(0, int(0, Object.keys(values).length));
    const items = [
      ...Array.from({ length: colors }, colour),
      ...some.map(([name, v]) => name + pick(["=", " = ", "= "]) + (v.kind === "percent" ? pick(["30%", ".3", "0.25", "(10% + 5%)", "1"]) : v.kind === "length" ? pick(["40", "54px", "(2 *20px)", "12.5"])
        : v.kind === "angle" ? pick(["45", "-30deg", "(2*15deg)"]) : v.whole === true ? pick(["12", "(3*4)"]) : pick(["0", ".5", "3", "(1/2)"]))),
    ];
    return `${kind}(${items.join(pick([",", ", ", " , "]))}${pick([")", " )"])}`;
  };
  /** What the paints of one line are: both ends of a move are of one kind. */
  let form: () => string = colour;
  /** How many colours each map of one line has. */
  let mapped = 2;
  /** The colours of a `gradientmap`, which has no brackets of its own: a calculation has to have them. */
  const map = (): string => {
    let place = 0;
    return Array.from({ length: mapped }, () => {
      const c = chance(0.8) ? colour() : pick([`mix(red, ${colour()},30%)`, "(blue)", "alpha( c1 , .5)"]);
      if (chance(0.5)) return c;
      place += int(0, 25);
      return words(c, pick([`${place}%`, `${place / 100}`, `(${place}% * 1)`]));
    }).join(pick([",", ", ", " , "]));
  };
  /** The elements that have been named, by a mask or a focus, and are yet to be written beside whatever names them. */
  const named: string[] = [];
  let names = 0;
  /** Whether what is being written is inside a panel, where a size may be a share of it. */
  let inPanel = false;
  const value = (spec: PropertySpec, kind: SlotKind, slot: number): string => {
    const plain = plainValue(spec, kind, slot);
    // A gradient is no part of a calculation but as a whole, and the name of an element is none at all.
    return chance(0.8) || kind === "element" || kind === "map" || (kind === "paint" && plain.includes("(")) ? plain : calculated(kind, plain);
  };
  const plainValue = (spec: PropertySpec, kind: SlotKind, slot: number): string => {
    const effect = isEffect(spec.name) ? EFFECTS[spec.name].slots[slot]! : undefined;
    const [lo, hi] = (effect === undefined ? spec.range : effect.range) ?? [-Infinity, Infinity];
    // Whole copies, and few: a group with an echo may be in another one, and a piece can only have so many layers.
    if (spec.name === "echo") return String(int(lo, 3));
    if (effect?.whole === true) return String(effect.never === undefined ? int(lo, hi) : pick([lo, int(effect.never + 1, hi)]));
    switch (kind) {
      case "percent":
        return percent(lo > 0 ? 1 : Math.max(0, lo * 100), Math.min(200, hi * 100));
      case "length":
      case "lengthX":
      case "lengthY": {
        // A size is more than nothing.
        const least = lo > 0 || (spec.name === "wobble" && slot === 1) ? 1 : 0;
        if ((kind !== "length" || (inPanel && spec.name === "size")) && chance(0.3)) return `${int(least, 100)}%`;
        const n = int(lo >= 0 ? least : -300, Math.min(600, hi));
        return chance(0.5) ? `${n}` : `${n}px`;
      }
      case "angle":
        return `${int(-180, 180)}${chance(0.5) ? "deg" : ""}`;
      case "number":
        return spec.name === "weight" ? String(int(1, 9) * 100) : pick(["-1", "-0.5", "0", "0.25", "1"]);
      case "gain":
        return `${int(-12, 0)}${chance(0.5) ? "db" : ""}`;
      case "rate":
        return `${int(1, 30)}${chance(0.5) ? "fps" : ""}`;
      case "color":
        return colour();
      case "paint":
        return form();
      case "word":
        return pick(spec.words!);
      case "element":
        named.push(`thing${++names}`);
        return named.at(-1)!;
      case "string":
        return `"${pick(BUNDLED_FONTS)}"`;
      case "map":
        return map();
    }
  };
  /** One property line: a still value, or an animation that fits in twenty frames. */
  const property = (spec: PropertySpec): string => {
    const some = int(spec.min, spec.slots.length);
    // The word that a name comes after does not stand without it, nor one colour of a "threshold" without the other.
    const count = (some > 0 && spec.slots[some] === "element") || (spec.name === "threshold" && some === 2) ? some + 1 : some;
    const slots = spec.slots.slice(0, count);
    /** The point that something is pinned by, and from how many edges that has a distance. */
    const point = pick([["center"], ["center"], ["top"], ["left"], ["bottom", "right"], ["top", "left"], ["right", "top"]]);
    const edges = point[0] === "center" ? 0 : point.length;
    const pin = spec.name === "pin";
    const moving = (spec.tracks !== null || spec.painted === true) && !(pin && edges === 0) && chance(0.4);
    const [kind, colours] = [pick(["linear", "radial"] as const), int(2, 4)];
    const repeats = pick(PATTERN_KINDS);
    form = chance(0.4) ? colour : chance(0.5) ? () => gradient(kind, colours) : () => pattern(repeats);
    mapped = colours;
    // What says how often something is drawn again, and with which seed, is of the line and not of a step. So is how far apart the copies of an echo are, which has to be there, and how much the last one has lost.
    const own = [
      ...(["scramble", "displace", "wobble"].includes(spec.name) && chance(0.4) || spec.name === "echo" ? [words("every", pick(["3f", "100ms", "(1f + 1f)"]))] : []),
      ...(spec.name === "scramble" && chance(0.4) ? [words("seed", pick(["7", "(1+ 2)"]))] : []),
      ...(spec.name === "echo" && chance(0.4) ? [words("fade", pick([".4", "80%", "(1 / 2)"]))] : []),
      ...(spec.name === "echo" && chance(0.4) ? [words("taper", pick([".6", "100%", "(1 / 4)"]))] : []),
    ];
    const distances = (least: number): string[] => Array.from({ length: int(least, edges) }, (_, i) => value(spec, i === 0 ? "lengthX" : "lengthY", i + 1));
    const tuple = (): string => (pin ? words(...distances(1)) : words(...slots.map((k, i) => value(spec, k, i))));
    let text = pin ? words("pin", ...point, ...distances(0)) : words(spec.name, tuple());
    if (!moving) return words(text, ...shuffle(own));
    const steps = int(1, 3);
    /** So that it is over in eighteen frames. */
    const holds = steps < 3 ? 0.3 : 0;
    const arrow = (): string => pick([" -> ", "->", " ->", "-> "]);
    const ease = (): string => words("ease", chance(0.8) ? pick(Object.keys(EASINGS)) : pick(["spring(.4)", "spring( 1/2 )", "bezier(.2, 0,1 ,1.5)", "steps( 3 )"]));
    const smooth = !spec.painted && !slots.some((k) => k === "color" || k === "element" || k === "map") && chance(0.15);
    // What starts again has to be over by then, and has to have an end.
    const starts = [["loop"], ["loop", "times 2"], ["every 20f"], ["every (1s - 10f)", "times  1"]];
    const again = chance(0.25) ? pick(["scramble", "displace"].includes(spec.name) ? starts.slice(0, 2) : starts) : [];
    for (let i = 1; i <= steps; i++) {
      const clauses: string[] = [];
      const last = i === steps;
      if (!smooth || last) {
        if (chance(0.5)) clauses.push(ease());
        if (!last || again[0] === "loop" || chance(0.5)) clauses.push(words("over", pick(["3f", "5f", "100ms", "0.1s"])));
      }
      text += arrow() + words(tuple(), ...(smooth && last ? ["smooth"] : []), ...shuffle(clauses));
      if (!smooth && (!last || again[0] === "loop") && chance(holds)) text += arrow() + words("hold", pick(["2f", "(1f+1f)", "50ms"]));
    }
    text = words(text, ...shuffle([...again, ...own]));
    if (chance(0.3)) text = words(text, "at", pick(again.length > 1 ? ["2f", "0.1s"] : ["2f", "0.1s", "end-18f", "end - 19f"]));
    return text;
  };
  /** The same under an element or a loop. What is in a group may be in a picture, which ignores the camera as a whole or not at all. */
  const ownProperty = (spec: PropertySpec, depth: number): string => (spec.name === "fixed" && depth > 0 ? "fixed off" : property(spec));
  /** How something comes and goes; a text, by its letters, words or lines. The lines of a block have their own lines after them, two further in. */
  const comings = (kind: ElementKind, specs: readonly PropertySpec[]): string[] => {
    const has = (name: string): boolean => specs.some((spec) => spec.name === name);
    const isText = kind === "text";
    const unit = pick(has("count") ? ["word", "line"] : ["letter", "word", "line"]);
    const typed = isText && unit === "letter" && chance(0.3);
    const later = (): string => words(pick(["stagger", "spread"]), pick(["1f", "20ms", "(1f+1f)"]), ...(chance(0.5) ? ["from", pick(["start", "end", "center", "edges", "random"])] : []));
    const move = (way: "in" | "out", by: boolean): string => {
      const hasNoOutline = holdsOthers(kind) || kind === "pixels" || kind === "image";
      const names = MOVE_NAMES.filter((name) => !(name === "draw" && (hasNoOutline || has("trim"))) && !(name === "scatter" && has("count")));
      const name = pick(names);
      const { takes } = MOVES[name];
      const args = takes === "color" ? [colour()] : takes === "angle" && chance(0.5) ? [pick(["45", "90deg", "( 30deg*2)"])] : [];
      const clauses = [
        ...(by && chance(0.6) ? [`by${gap()}${unit}`, ...(chance(0.6) ? [later()] : [])] : []),
        ...(chance(0.3) ? [words("ease", pick(["linear", "pop", "spring( .4 )"]))] : []), ...(chance(0.3) ? [words("at", way === "in" ? pick(["2f", ".1s"]) : pick(["end-9f", "end - .3s"]))] : []),
      ];
      return words(way, name, ...args, ...(chance(0.7) ? [pick(["4f", "0.1s", "(2f*2)"])] : []), ...shuffle(clauses));
    };
    const lines = (["in", "out"] as const).filter(() => chance(0.5)).map((way) => move(way, isText));
    if (typed) lines.push(pick(["type", "type 1f cursor  block", "type over .5s at 2f", "type 1f at 1f cursor none", "decode", "decode 6f stagger 1f from end at 2f"]));
    if (!isText || !chance(0.4)) return shuffle(lines);
    const block = [words("each", unit, ...(!typed && chance(0.5) ? [later()] : [])) + pick([":", " :"])];
    if (chance(0.7)) block.push(`  ${words("rotate", pick(["($i*3deg)", "4", "20 -> 0 over 3f"]))}`);
    block.push(`  ${chance(0.5) ? move("in", false) : words("opacity", "0%", "->", "100%", "over", "3f")}`);
    return [...shuffle(lines), ...block];
  };
  /** A motion on top of a property. */
  const added = (place: PropertyPlace, sized = true): string => {
    const spec = pick(PROPERTIES.filter((p) => p.tracks !== null && !isEffect(p.name) && p.name !== "pin" && (sized || p.name !== "size") && findProperty(p.name, place) === p));
    const amounts = spec.slots.slice(0, int(spec.min, spec.slots.length)).flatMap((k, i) => (k === "word" || k === "element" ? [] : [value(spec, k, i)]));
    const move = pick(["wiggle", "sway"]);
    const clauses = [words("every", pick(["1s", "20f", "(2 * .5b)"])), ...(move === "wiggle" && chance(0.3) ? [words("seed", pick(["4", "(1+2)"]))] : [])];
    return words(move, spec.name, ...amounts, ...shuffle(clauses), ...(chance(0.2) ? ["at", pick(["2f", "end-18f"])] : []));
  };
  const propertiesOf = (place: PropertyPlace): PropertySpec[] => {
    const seen = new Set<string>();
    const specs: PropertySpec[] = [];
    for (const spec of PROPERTIES) {
      if (seen.has(spec.name) || findProperty(spec.name, place) !== spec) continue;
      seen.add(spec.name);
      specs.push(spec);
    }
    return shuffle(specs).slice(0, int(0, 5));
  };

  /** A loop, or a use of the part that the file starts with: a header that makes groups, with what is in it. */
  const copies = (indent: number, depth: number): void => {
    const spaced = (open: string, close: string, ...items: string[]): string => open + pick(["", " "]) + items.join(pick([",", ", ", " , "])) + pick(["", " "]) + close;
    const heads: (() => string)[] = [
      () => words("repeat", pick(["2", "3", "2x2", "(1+1)", "max(1,2)"]), ...(chance(0.3) ? ["as", "big"] : [])),
      () => words("each", "a", "in", pick(["1, 2", "5,(2*3)", "lift , 4px"])),
      () => words("each", "a,", "b", "in", pick(["1 red, 2 c1", "(1+ 1) blue,3 mix(red,c2,50%)"])),
      () => "use " + "part" + pick(["", " "]) + spaced("(", ")", ...pick([['"x"'], ['"x"', "red"], ['word="x"', "tone = c2"], ['"a"+"b"', "turn=2*3deg"], ["pad(3,2)", "c1", "-(4deg)"]])),
    ];
    const clauses = depth === 0 && chance(0.4) ? [words("at", pick(["5f", "(2f*2)", "(end -2s)+2f"])), ...(chance(0.5) ? [pick(["for 20f", "for\t(2s/2)", "until  scene.start + 45f"])] : [])] : [];
    const which = int(0, heads.length - 1);
    const isUse = which === 3;
    if (!isUse && depth === 0 && chance(0.4)) clauses.push(words(pick(["stagger", "spread"]), pick(["2f", "50ms", "(1f*2)"]), ...(chance(0.5) ? ["from", pick(["start", "end", "center", "edges", "random"])] : [])));
    const text = words(heads[which]!(), ...shuffle(clauses));
    const specs = propertiesOf("group");
    if (isUse && specs.length === 0) return emit(indent, text + tail());
    emit(indent, text + pick([":", " :"]) + tail());
    const inner = indent + int(1, 4);
    for (const spec of specs) emit(inner, ownProperty(spec, depth) + tail());
    if (chance(0.15)) emit(inner, added("group") + tail());
    const mine = named.splice(0);
    if (!isUse) for (let i = int(1, 2); i > 0; i--) element(inner, depth + 1);
    for (const id of mine) emit(indent, words("rect 10 10", `#${id}`));
  };

  const element = (indent: number, depth: number): void => {
    if (depth < 2 && chance(0.25)) return copies(indent, depth);
    const kind = pick<ElementKind>(depth < 2 ? ["group", "panel", "row", "stack", "grid", "ring", "rect", "ellipse", "poly", "star", "line", "burst", "path", "pixels", "text", "image", "svg"] : ["rect", "ellipse", "text"]);
    /** Whether its size is that of something else, or of what is in it. */
    const by = chance(0.2) ? { panel: "hug", rect: "around", ellipse: "around", line: "under" }[kind as string] : undefined;
    const holds = holdsOthers(kind);
    const size = (): string => `${int(1, 400)}${chance(0.2) ? "px" : ""}`;
    // A point that it is pinned by is its anchor, and what has its size from something else is given none.
    const specs = propertiesOf(kind).filter((spec, _, all) => (spec.name !== "anchor" || !all.some((other) => other.name === "pin")) && (by === undefined || (spec.name !== "size" && (by === "hug" || spec.name !== "pin"))));
    // The letters of a text are trimmed where they have an outline.
    if (kind === "text" && specs.some((spec) => spec.name === "trim") && !specs.some((spec) => spec.name === "stroke")) specs.push(findProperty("stroke", kind) as PropertySpec);
    const args: Record<ElementKind, () => string[]> = {
      group: () => [],
      row: () => [],
      stack: () => [],
      grid: () => [String(int(1, 5))],
      ring: () => [size()],
      panel: () => [size(), size()],
      rect: () => [size(), size()],
      ellipse: () => [size(), size()],
      poly: () => [String(int(3, 8)), size()],
      star: () => [String(int(3, 8)), size(), size()],
      line: () => [String(int(-100, 0)), "0", size(), size()],
      burst: () => [String(int(1, 9)), size(), size()],
      pixels: () => [size()],
      path: () => [pick(['"M 0 0 L 100 0 L 50 80 Z"', '"M0 0C10 0 20 10 20 20"'])],
      text: () => [specs.some((spec) => spec.name === "count") ? pick(['"{}%"', '"{,} of {}"', '"{:}"']) : pick(['"Hi"', '"two words"', '"say \\"hi\\""', '"a\\\\b"', '"line\\nbreak"', '"# not a comment"', '"one *marked* word"'])],
      image: () => ["pic"],
      svg: () => pick([["logo"], ["logo", size()]]),
    };
    const clauses: string[] = [];
    if ((kind === "rect" || kind === "panel") && chance(0.4)) clauses.push(words("radius", size()));
    if (kind === "row" || kind === "stack" || kind === "grid") {
      if (chance(0.5)) clauses.push(words("gap", size(), ...(kind === "grid" && chance(0.5) ? [size()] : [])));
      if (chance(0.3)) clauses.push(kind === "grid" ? words("cell", size(), size()) : words("align", pick(["start", "center", "end", ...(kind === "row" ? ["baseline"] : [])])));
    }
    if (kind === "ring") for (const option of [words("start", pick(["-90", "0deg", "(3*30deg)"])), words("arc", pick(["180", "90deg"])), words("face", pick(["up", "out", "camera"]))]) if (chance(0.3)) clauses.push(option);
    const staggered = isLayout(kind) && depth === 0 && chance(0.4);
    if (staggered) clauses.push(words(pick(["stagger", "spread"]), pick(["1f", "20ms", "(1f*2)"]), ...(chance(0.5) ? ["from", pick(["start", "end", "center", "edges", "random"])] : [])));
    // Only an element directly in a scene is moved in time: the times of its children are measured from it.
    if (depth === 0 && chance(0.3)) clauses.push(words("at", pick(["5f", "0.2s", "10f", "(2f+3f )", "(end -2s)+2f"])));
    // What comes later than its layout and ends with it is there for less time.
    if (depth === 0 && chance(0.3)) clauses.push(pick([...(staggered ? [] : ["for 20f"]), "for  1s", "for 40f", "until 45f", "until  end-5f"]));
    const children = holds ? int(specs.length === 0 ? 1 : 0, 3) : 0;
    const em = kind === "text" && chance(0.3) ? propertiesOf(kind).filter((spec) => EM_PROPERTIES.includes(spec.name)) : [];
    const rows = kind === "pixels" ? [pick(["key a red ,b mix( c1,c2,50% )", "key   a none,b #abc"]), ...shuffle(['row "#. a"', 'row   "b"', 'row ("#"+"..#")']).slice(0, int(1, 3))] : [];
    const parts = kind === "svg" && depth === 0 && chance(0.4) ? propertiesOf(kind).filter((spec) => PATH_PROPERTIES.includes(spec.name)) : [];
    const comes = chance(0.4) ? comings(kind, [...specs, ...parts]) : [];
    const hasBody = specs.length + children + em.length + rows.length + parts.length + comes.length > 0;
    const beside = by === undefined || by === "hug" ? undefined : `beside${++names}`;
    const header = by === undefined ? args[kind]() : [by, ...(beside === undefined ? [] : [beside]), ...Array.from({ length: int(by === "hug" ? 1 : 0, by === "under" ? 1 : 2) }, size)];
    emit(indent, words(kind, ...header, ...shuffle(clauses)) + (hasBody ? pick([":", " :", ":"]) : "") + tail());
    if (beside !== undefined) named.push(beside);
    if (!hasBody) return;
    const inner = indent + int(1, 4);
    for (const spec of specs) emit(inner, ownProperty(spec, depth) + tail());
    for (const row of rows) emit(inner, row + tail());
    for (const line of comes) emit(inner + (line.startsWith("  ") ? 2 : 0), line.trimStart() + tail());
    if (em.length > 0) {
      emit(inner, pick(["em:", "em :"]) + tail());
      for (const spec of em) emit(inner + 2, property(spec) + tail());
    }
    if (parts.length > 0) {
      emit(inner, words("each", "path", ...(chance(0.5) ? ["stagger", pick(["1f", "(1f*1)"])] : [])) + pick([":", " :"]) + tail());
      for (const spec of parts) emit(inner + 2, property(spec) + tail());
    }
    if (specs.length > 0 && chance(0.15)) emit(inner, added(kind, by === undefined) + tail());
    if (!holds && chance(0.2)) emit(inner, `use ${pick(["quiet", "quiet()", "quiet( 30% )", "quiet(o=(1/4))"])}${pick(["", "  # why", "\t## why"])}`);
    const mine = named.splice(0);
    const outside = inPanel;
    if (kind === "panel") inPanel = true;
    for (let i = 0; i < children; i++) element(inner, depth + 1);
    inPanel = outside;
    for (const id of mine) emit(indent, words("ellipse", size(), size(), `#${id}`));
  };

  emit(0, words("project", '"fuzz"', ...shuffle(["1080x1920", "@30"])) + tail());
  emit(0, words("palette", "c1", "#123456,", "c2", pick(["#abc", "white", "c1"])) + tail());
  emit(0, words("tempo", "120") + tail());
  emit(0, words("image", "pic", pick(["=", " = "]), '"a.png"') + tail());
  emit(0, words("svg", "logo", pick(["=", " = "]), '"a.svg"') + tail());
  emit(0, words("let", "lift", "=", pick(["-90px", "40", "12.5%"])) + tail());
  if (chance(0.5)) emit(0, words("mark", "hit", "at", pick(["1s", "@1:2", "10f + 5f"])) + tail());
  const [first, second] = [int(1, 4), int(1, 4)];
  emit(0, `def${gap()}part${pick(["", " "])}(word,${gap()}tone=c1 , turn = 3*4deg )${pick([":", " :"])}${tail()}`);
  emit(first, words("rect", "10", "9:") + tail());
  emit(first + second, words("fill", "tone") + tail());
  emit(first, words("text", "word:") + tail());
  emit(first + second, words("rotate", "turn") + tail());
  emit(0, `def quiet${pick([" ( o=50% )", "(o = 0.5)"])}:${tail()}`);
  emit(first, words("opacity", "o") + tail());
  if (chance(0.5)) emit(0, words("lens", pick(["35", "50", "85"])) + tail());
  const expected = (): string => words("expect", ...pick([["text", "readable"], ["palette", "<=", "5"], ["fonts<=2"], ["contrast", ">=", pick(["4.5", "(3*1.5)"])], ["margin", ">=", pick([".04", "4%", "(2%*2)"])], ["still<=", pick(["1s", "0.5b", "(1s+4f)"])]]));
  if (chance(0.5)) emit(0, expected() + tail());
  const paper = PROPERTIES.find((p) => p.name === "fill")!;
  if (chance(0.5)) emit(0, property({ ...paper, name: "bg" }).replace(/ at \S+$/, "") + tail());
  for (let n = int(1, 3), i = 1; i <= n; i++) {
    const clauses = [words("for", pick(["2s", "60f", "2000ms", "1bar", "4b"]))];
    if (chance(0.3)) clauses.push(words("origin", pick(["0", "100px", "-50"]), pick(["0", "25%"]), pick(["0", "500", "200px"])));
    if (chance(0.5)) clauses.push(words("intent", pick(['"it moves"', '"a \\"quoted\\" word"'])));
    if (i > 1 && chance(0.6)) {
      const listed = (): string => Array.from({ length: int(1, 4) }, colour).join(pick([",", ", ", " , "]));
      const [name, ...of] = pick([
        ["fade"], ["zoom"], ["wipe", pick(["90", "-45deg", "(2*15deg)"])], ["blur", pick(["40", "12px", "(2 *20px)"])], ["glow", chance(0.8) ? colour() : pick(["mix(c1,white,20%)", "(red)"])], ["blocks", listed()], ["scramble", pick(["0deg", "180deg", "(90deg * 2)"])],
      ]);
      const needed = name === "glow" || name === "blocks";
      const more = [...(name === "scramble" && chance(0.5) ? [words("rows", pick(["5", "(2+4)"]))] : []), ...(name === "scramble" && chance(0.5) ? [words("bars", listed())] : []), ...(chance(0.3) ? [words("ease", pick(["linear", "spring(.4)", "bezier(.2, 0,1 ,1.5)"]))] : [])];
      clauses.push(words("transition", name!, ...(needed || chance(0.5) ? of : []), ...(chance(0.7) ? [pick(["12f", "0.2s", "(4f * 3)", "0.25b"])] : []), ...shuffle(more)));
    }
    emit(0, words("scene", `s${i}`, ...shuffle(clauses)) + pick([":", " :"]) + tail());
    const inner = int(1, 4);
    if (chance(0.4)) emit(inner, words("note", '"remember this"') + tail());
    if (chance(0.3)) emit(inner, words("bg", colour()) + tail());
    if (chance(0.3)) emit(inner, expected() + tail());
    if (chance(0.4)) {
      const entries = (): string => ["c1", "c2"].slice(int(0, 1)).map((name) => words(name, chance(0.7) ? colour() : pick(["mix(c1,white,20%)", "alpha( c2, .5)", "(red)"]))).join(pick([",", ", ", " , "]));
      const over = chance(0.5) ? shuffle([words("over", pick(["3f", "0.1s", "(1f+2f)"])), ...(chance(0.5) ? [words("ease", pick(["linear", "spring(.4)", "bezier(.2, 0,1 ,1.5)"]))] : [])]) : [];
      const at = chance(0.4) ? ["at", pick(["5f", ".2s", "end - 24f"])] : [];
      if (chance(0.5)) emit(inner, words("palette", entries(), ...over, ...at) + tail());
      else {
        const lines = int(1, 3);
        emit(inner, words("palette", ...shuffle([...over, words("every", pick(["5f", "0.4b", "(1b/2)"])), ...(chance(0.4) ? ["times 1"] : [])]), ...at) + pick([":", " :"]) + tail());
        for (let i = 0; i < lines; i++) emit(inner + 2, entries() + tail());
      }
    }
    for (let k = int(1, 3); k > 0; k--) element(inner, 0);
    for (const spec of propertiesOf("scene").slice(0, 3)) emit(inner, property(spec) + tail());
    if (chance(0.15)) emit(inner, added("scene") + tail());
    for (const id of named.splice(0)) emit(inner, words("ellipse 10 10", `#${id}`));
    // One at the end only in the last scene: the next one may begin with a flash, and that before this one ends.
    if (chance(0.3)) emit(inner, words("flash", colour(), pick(["2f", "0.1s"]), ...(chance(0.5) ? ["at", pick(["5f", i === n ? "end-12f" : "9f"])] : [])) + tail());
  }
  if (chance(0.3)) out.push("", "   ", "# the end");
  return out.join(pick(["\n", "\n", "\r\n"])) + pick(["\n", "", "\n\n"]);
}

describe("generated files", () => {
  const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

  test("the generator writes valid pieces, and writes them untidily", () => {
    let untidy = 0;
    for (const seed of SEEDS) {
      const src = generate(seed);
      expect(syntaxErrors(src), `seed ${seed}\n${src}`).toEqual([]);
      const errors = compile(input(src)).diagnostics.filter((d) => d.severity === "error");
      expect(errors.map((d) => `${d.code} ${d.line}:${d.col} ${d.message}`), `seed ${seed}\n${src}`).toEqual([]);
      if (fmt(src) !== src) untidy++;
    }
    expect(untidy).toBeGreaterThan(SEEDS.length * 0.95);
  });

  test("formatting one is idempotent, loses nothing, and does not change what it compiles to", () => {
    for (const seed of SEEDS) {
      const src = generate(seed);
      const once = fmt(src);
      const label = `seed ${seed}\n${src}\n---\n${once}`;
      expect(formatUnchecked(src, "t.vs"), label).toBe(once);
      expect(fmt(once), label).toBe(once);
      expect(syntaxErrors(once), label).toEqual([]);
      expect(comments(once), label).toEqual(comments(src));
      expect(ids(once), label).toEqual(ids(src));
      expect(shape(parse(once, "t.vs").ast), label).toEqual(shape(parse(src, "t.vs").ast));
      expect(meaning(once), label).toEqual(meaning(src));
    }
  });

  test("the result has the canonical layout", () => {
    for (const seed of SEEDS) {
      const src = generate(seed);
      const once = fmt(src);
      const eol = /\r\n/.test(src.slice(0, src.indexOf("\n") + 1)) ? "\r\n" : "\n";
      expect(once.endsWith(eol), `seed ${seed}`).toBe(true);
      const lines = once.slice(0, -eol.length).split(eol);
      let blank = true;
      for (const l of lines) {
        const label = `seed ${seed}: ${JSON.stringify(l)}`;
        expect(l, label).not.toMatch(/[\r\n]/);
        // No two blank lines in a row, and none at the start of the file.
        expect(l === "" && blank, label).toBe(false);
        blank = l === "";
        if (blank) continue;
        expect(l, label).not.toMatch(/\s$/);
        expect(l, label).toMatch(/^(  )*\S/);
        if (l.trimStart().startsWith("#")) continue;
        // Outside strings and comments: one space between words, two before an ID or a comment, no tabs.
        const code = l.trimStart().replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/  #.*$/, "");
        expect(code, label).not.toMatch(/\s\s|\t/);
        expect(code, label).not.toMatch(/\S->|->\S/);
      }
      expect(blank, `seed ${seed}`).toBe(false);
    }
  });
});
