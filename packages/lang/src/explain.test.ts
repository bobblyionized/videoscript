import { describe, expect, test } from "vitest";
import { compile, type CompileInput, type SourceMeta } from "./compile/compile.js";
import { PROPERTY_NAMES } from "./compile/properties.js";
import { ALL_CODES } from "./diagnostics.js";
import { explainAt, explainCode } from "./explain.js";
import * as lang from "./index.js";
import { inputOf, layerOf, sceneOf, timelineOf } from "./testing.js";
import { EASINGS, evalEase } from "./timeline/easing.js";
import { BUNDLED_FONTS } from "./timeline/fonts.js";
import type { Layer, Timeline } from "./timeline/ir.js";

const SOURCES: Record<string, SourceMeta | null> = {
  "a.png": { id: "aaaaaaaaaaaaaaaa", path: "a.png", kind: "image", duration: 0, width: 1920, height: 1080 },
};
const input = (text: string): CompileInput => inputOf(text, { sources: SOURCES });
/** Compiles and insists on a timeline. */
function timeline(text: string): Timeline {
  const r = compile(input(text));
  expect(r.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  return r.timeline!;
}

const SCRIPT = `project "t" 1080x1920 @30
palette ink #0d0d0e
mark hit at 15f
scene one for 2s intent "a square grows":
  note "keep it centred"
  bg ink
  rect 100 100 radius 8:
    scale 1 -> 2
    fill red
  group:  #pair
    pos 25% 50%
    opacity 50%
    text "Hi":
      pos 0px 40px
  zoom 100% -> 120% over 30f  #push
  saturation 80%
scene two for 1s:
  ellipse 50 50:  #dot
    fill none
    stroke white 4px
`;
const tl = timeline(SCRIPT);

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

/** The plan's list of diagnostic codes, verbatim. */
const TITLES: Record<string, string> = {
  E101: "unexpected character",
  E102: "bad indentation",
  E103: "unterminated string",
  E110: "unexpected token",
  E111: "unknown statement",
  E201: "unknown name (image, palette colour, `let`)",
  E202: "unknown property",
  E203: "unknown easing",
  E204: "wrong unit",
  E205: "unknown mark or scene",
  E206: "duplicate name or ID",
  E208: "unknown font",
  E209: "value out of range",
  E210: "beats used without `tempo`",
  E211: "project needs a size and a frame rate",
  E212: "property does not apply to this element",
  E213: "path on the network",
  E214: "a calculation without a result",
  E215: "two paints that cannot turn into each other",
  E216: "nothing to count in this text",
  E217: "a drawing that cannot be read",
  E301: "scene needs a duration",
  E302: "element extends past its scene",
  E303: "zero or negative duration",
  E304: "time before the start",
  E305: "overlapping animations of one property",
  E306: "a part that uses itself",
  E307: "a file that cannot be included",
  E308: "nothing before this",
  E309: "a place that cannot be reached by name",
  E310: "no room for a transition",
  W401: "unused `let`, `image`, palette colour or part",
  W404: "no scenes",
  W405: "file not found (an image draws as a placeholder; music is silent)",
  W406: "character not in the font",
  W407: "right-to-left text",
  W408: "motion blur has a switch of its own",
  W409: "an entrance and an exit that had to be shortened",
  W410: "parts of a drawing that are left out",
  W501: "a text that is gone before it can be read",
  W502: "more colours than expected",
  W503: "more fonts than expected",
  W504: "a text too close in colour to what is behind it",
  W505: "a text too close to the edge",
  W506: "a longer standstill than expected",
};

describe("the plan's tests", () => {
  test("every diagnostic code has an explanation", () => {
    // The plan checks each explanation against /\w{20,}/, which asks for one unbroken word of twenty letters
    // and so fails on any plain sentence. What it is after is a real paragraph, and this asks for more of
    // one: at least twenty words, on one line, with single spaces.
    for (const code of ALL_CODES) expect(explainCode(code), code).toMatch(/^\S+( \S+){19,}$/);
  });
  test("explainAt names the scene and the statement behind each value", () => {
    expect(explainAt(tl, 15)).toMatch(/scene one/);
    expect(explainAt(tl, 15)).toMatch(/one\/1 .*rect/);
  });
});

describe("the package", () => {
  test("exports explainCode and explainAt", () => {
    expect(lang.explainCode).toBe(explainCode);
    expect(lang.explainAt).toBe(explainAt);
  });
});

// ---------------------------------------------------------------------------
// explainCode
// ---------------------------------------------------------------------------

describe("explainCode", () => {
  test("the plan's list and the list of codes are the same list", () => {
    expect(Object.keys(TITLES)).toEqual(ALL_CODES);
  });

  test.each(ALL_CODES)("%s: one paragraph that opens with the code and what it stands for", (code) => {
    const text = explainCode(code)!;
    const title = TITLES[code]!.replace(/`/g, "").replace(/ \(.*\)$/, "");
    expect(text.startsWith(`${code} ${title}. `), text).toBe(true);
    expect(text.endsWith("."), text).toBe(true);
    expect(text).not.toMatch(/[\r\n\t]/);
    // Plain text a terminal of any kind can show.
    expect(text).toMatch(/^[\x20-\x7e]+$/);
    // It says what to do, not only what is wrong: every paragraph is more than its title.
    expect(text.split(". ").length, text).toBeGreaterThanOrEqual(3);
    expect(text.length).toBeGreaterThan(200);
    expect(text.length).toBeLessThan(1200);
  });

  test("no two codes share an explanation", () => {
    expect(new Set(ALL_CODES.map((c) => explainCode(c))).size).toBe(ALL_CODES.length);
  });

  test("a code that does not exist has none", () => {
    for (const code of ["E999", "E100", "E207", "W402", "", "E", "203", "E2030", "error", "toString", "constructor", "__proto__", "hasOwnProperty"]) {
      expect(explainCode(code), code).toBeNull();
    }
    for (let n = 100; n < 500; n++) {
      for (const letter of ["E", "W"]) {
        const code = `${letter}${n}`;
        if (!ALL_CODES.includes(code)) expect(explainCode(code), code).toBeNull();
      }
    }
  });

  test("the code may be written in lower case, or with spaces around it", () => {
    expect(explainCode("e203")).toBe(explainCode("E203"));
    expect(explainCode("  W404\n")).toBe(explainCode("W404"));
    expect(explainCode("e203")).not.toBeNull();
  });

  test("the lists an explanation gives are the language's own", () => {
    const easings = explainCode("E203")!;
    for (const name of Object.keys(EASINGS)) expect(easings, name).toContain(name);
    const fonts = explainCode("E208")!;
    for (const font of BUNDLED_FONTS) expect(fonts, font).toContain(font);
    const properties = explainCode("E202")!;
    for (const name of PROPERTY_NAMES) expect(properties, name).toMatch(new RegExp(`\\b${name}\\b`));
  });

  test("the same every time", () => {
    for (const code of ALL_CODES) expect(explainCode(code)).toBe(explainCode(code));
  });
});

// ---------------------------------------------------------------------------
// explainAt
// ---------------------------------------------------------------------------

/** A number as `explainAt` writes it: three decimals at most. */
const shown = (n: number): string => String(Math.round(n * 1000) / 1000);

describe("explainAt", () => {
  test("says of a text that nobody has to read it, whole or in pieces", () => {
    const said = (...lines: string[]): boolean => explainAt(timeline(['project "t" 1000x1000 @10', "scene a for 2s:", '  text "481":', ...lines.map((line) => `    ${line}`), ""].join("\n")), 15).includes("color #ffffff, decorative on\n");
    expect([said("size 40px"), said("decorative off"), said("decorative on"), said("decorative on", "in rise 2f by letter stagger 1f")]).toEqual([false, false, true, true]);
  });

  test("the notes of a scene, and those of a moment with its frame", () => {
    const said = explainAt(timeline('project "t" 100x100 @10\nscene a for 2s:\n  note "a square grows"\n  note "it lands" at 1s\n  note "it starts" at 0f\n  rect 9 9\n'), 3).split("\n");
    expect(said.slice(1, 5)).toEqual(["scene a, frames 0 to 19", "  note: a square grows", "  note of frame 0: it starts", "  note of frame 10: it lands"]);
  });

  test("a frame in the middle of a scene: the scene, the camera, the finish, every layer drawn, the groups, the named statements", () => {
    const scale = shown(100 * (1 + evalEase(EASINGS.pro!, 0.25)));
    expect(scale).toMatch(/^1\d\d\.\d+$/);
    expect(explainAt(tl, 15)).toBe([
      "frame 15 of 90 (0.5s of 3s), 1080x1920 at 30 fps",
      "scene one, frames 0 to 59",
      "  intent: a square grows",
      "  note: keep it centred",
      "marks on this frame: hit",
      "camera: look 540px 960px 0px, zoom 110% (moving until frame 30), orbit 0deg 0deg, roll 0deg",
      "finish: saturation 80%",
      "drawn, back to front:",
      "  one/bg1  bg  t.vs:6",
      "    fill #0d0d0e",
      "  one/1  rect 100x100 radius 8  t.vs:7",
      `    scale ${scale}% (moving until frame 60), fill #ff0000`,
      '  one/3  text "Hi" 184.32x184.32  in #pair  t.vs:13',
      '    pos 0px 40px, opacity 100% (50% with its groups), font "Inter", size 153.6px, weight 700, color #ffffff',
      "groups:",
      "  #pair  t.vs:10",
      "    pos 270px 960px, opacity 50%",
      "named statements in effect:",
      "  #push  t.vs:15  frames 0 to 59",
      "",
    ].join("\n"));
  });

  test("the first frame of the next scene: what the last scene set is gone", () => {
    expect(explainAt(tl, 60)).toBe([
      "frame 60 of 90 (2s of 3s), 1080x1920 at 30 fps",
      "scene two, frames 60 to 89",
      "camera: look 540px 960px 0px, zoom 100%, orbit 0deg 0deg, roll 0deg",
      "finish: nothing set",
      "drawn, back to front:",
      "  #dot  ellipse 50x50  t.vs:18",
      "    fill none, stroke #ffffff 4px",
      "",
    ].join("\n"));
  });

  test("the first and the last frame of the piece", () => {
    expect(explainAt(tl, 0)).toMatch(/^frame 0 of 90 \(0s of 3s\)/);
    expect(explainAt(tl, 0)).toMatch(/scale 100% \(moving until frame 60\)/);
    expect(explainAt(tl, 89)).toMatch(/^frame 89 of 90 \(2\.967s of 3s\)/);
    expect(explainAt(tl, 89)).toMatch(/scene two, frames 60 to 89/);
    // A move that has arrived is no longer moving.
    expect(explainAt(tl, 30)).toMatch(/zoom 120%, orbit/);
    expect(explainAt(tl, 59)).toMatch(/scale 19\d\.\d+% \(moving until frame 60\)/);
  });

  test("past the end, before the start, and not a frame at all: one line that says so", () => {
    expect(explainAt(tl, 90)).toBe("frame 90 is past the end: the piece runs from frame 0 to frame 89 (3s at 30 fps)\n");
    expect(explainAt(tl, 1e9)).toBe("frame 1000000000 is past the end: the piece runs from frame 0 to frame 89 (3s at 30 fps)\n");
    expect(explainAt(tl, -1)).toBe("frame -1 is before the start: the piece runs from frame 0 to frame 89 (3s at 30 fps)\n");
    expect(explainAt(tl, Number.NaN)).toBe("NaN is not a frame number\n");
    expect(explainAt(tl, Number.POSITIVE_INFINITY)).toBe("Infinity is not a frame number\n");
  });

  test("a piece with no scenes has no frames to explain", () => {
    const empty = timeline('project "t" 1080x1920 @30\nbg black\n');
    expect(empty.duration).toBe(0);
    for (const frame of [0, 1, -1, 1e9, Number.NaN]) {
      expect(explainAt(empty, frame)).toBe("the piece has no frames: it has no scenes\n");
    }
    // A timeline built by hand, with scenes that have no length.
    expect(explainAt({ ...empty, scenes: [sceneOf("s", 0, 0)] }, 0)).toBe("the piece has no frames\n");
  });

  test("a frame between two frames is explained as it is", () => {
    const text = explainAt(tl, 15.5);
    expect(text).toMatch(/^frame 15\.5 of 90 \(0\.517s of 3s\)/);
    expect(text).toMatch(/scene one, frames 0 to 59/);
    expect(text).toMatch(/marks on this frame: hit/);
  });

  test("an ID written in the script is shown with its #, a generated one as it is", () => {
    const text = explainAt(tl, 15);
    expect(text).toMatch(/^ {2}#pair {2}/m);
    expect(text).toMatch(/^ {2}one\/1 {2}/m);
    expect(text).not.toMatch(/#one\//);
    expect(explainAt(tl, 60)).toMatch(/^ {2}#dot {2}ellipse/m);
  });

  test("every kind of layer says what it is", () => {
    const all = timeline(`project "t" 1080x1920 @30
image pic = "a.png"
bg linear(#ffffff, #000000, 90deg)
scene s for 1s:
  bg radial(red, blue)
  rect 10 20
  ellipse 30 40
  poly 6 120
  star 5 120 50
  line -100 0 100 0.5
  path "M 0 0 L 100 0 L 50 80 Z"
  path "M 0 0 L 100 0 L 50 80 L 25 40 L 10 10 L 5 5 Z"
  text "say \\"hi\\""
  image pic
  group
`);
    const text = explainAt(all, 3);
    expect(text.split("\n").filter((l) => /^ {2}\S/.test(l))).toEqual([
      "  top/bg1  bg  t.vs:3",
      "  s/bg1  bg  t.vs:5",
      "  s/1  rect 10x20  t.vs:6",
      "  s/2  ellipse 30x40  t.vs:7",
      "  s/3  poly 6 120  t.vs:8",
      "  s/4  star 5 120 50  t.vs:9",
      "  s/5  line -100 0 100 0.5  t.vs:10",
      '  s/6  path "M 0 0 L 100 0 L 50 80 Z"  t.vs:11',
      '  s/7  path "M 0 0 L 100 0 L 50 80 L 25 40 L 10 10..."  t.vs:12',
      '  s/8  text "say \\"hi\\"" 737.28x184.32  t.vs:13',
      "  s/9  image a.png 1920x1080  t.vs:14",
      "  s/10  t.vs:15",
    ]);
    expect(text).toMatch(/^ {4}fill linear\(#ffffff, #000000, 90deg\)$/m);
    expect(text).toMatch(/^ {4}fill radial\(#ff0000, #0000ff\)$/m);
  });

  test("what an element and the camera go to by its name, and from where", () => {
    const tl = timeline(`project "t" 100x100 @10
rect 6 6:  #far
  pos 90px 90px
look far
scene a for 1s:
  repeat 2:  #card
    rect 10 10:  #spot
      pos (20px + $i * 30px) 50px
    rect 2 2:
      pos spot -> title 5% 0px smooth ease linear over 5f
  text "ab cd":  #title
    size 10px
    pos 50px 20px -> 50px 30px ease linear over 9f
  rect 3 3:  #one
    pos title.2 -> card.1 ease linear over 3f every 5f
  look title.2 -> 50px 50px ease linear over 4f at 2f
scene b for 1s:
  rect 1 1:
    pos far
`);
    const notes = (frame: number, what: RegExp): (string | undefined)[] => explainAt(tl, frame).split("\n").filter((line) => what.test(line)).map((line) => /\((on [^)]*)\)/.exec(line)?.[1]);
    expect(notes(0, /^camera/)).toEqual(["on #title.2 until frame 2"]);
    expect(notes(3, /^camera/)).toEqual(["on the way from #title.2 to 50px 50px until frame 6"]);
    // It stands where it is then, and its numbers say so.
    expect(notes(8, /^camera/)).toEqual([undefined]);
    expect(notes(12, /^camera/)).toEqual(["on #far"]);
    // The one that is gone to has nothing to say of it.
    expect(notes(12, /^ {4}pos /)).toEqual([undefined, "on #far"]);
    // Round after round.
    expect([1, 4, 6, 9].map((frame) => explainAt(tl, frame).split("\n").find((line, i, all) => all[i - 1]?.includes("#one"))!.replace(/.*\((on .*)\).*/, "$1"))).toEqual([
      "on the way from #title.2 to #card.1 until frame 3", "on #card.1 until frame 5", "on the way from #title.2 to #card.1 until frame 8", "on #card.1",
    ]);
    // What is in a copy has the name of that before its own.
    expect(explainAt(tl, 2)).toContain("(on the way from #card.2.spot to #title +5px 0px until frame 5)");
    expect(explainAt(tl, 2)).not.toContain("named statements");
  });

  test("the camera's depth of field, and what it is focused on", () => {
    const tl = timeline(`project "t" 1080x1920 @30
scene s for 3s:
  dof 40px focus near -> 20px focus far ease linear over 1s at 1s
  rect 10 10  #near
  rect 10 10  #far
scene plain for 1s:
  dof 12px
`);
    const camera = (frame: number): string => explainAt(tl, frame).split("\n").find((line) => line.startsWith("camera: "))!.replace(/.*roll 0deg/, "");
    expect(camera(0)).toBe(", dof 40px focus #near");
    expect(camera(45)).toBe(", dof 30px focus between #near and #far (moving until frame 60)");
    expect(camera(80)).toBe(", dof 20px focus #far");
    expect(camera(100)).toBe(", dof 12px");
  });

  test("the values of a layer are those written for it, at this frame, in the units of the language", () => {
    const moving = timeline(`project "t" 1080x1920 @30
scene s for 2s:
  rect 100 50 radius 4:
    pos 10% 50% 200px -> 90% 50% 0px ease linear
    scale 100% 50%
    rotate 0deg -> 90deg ease linear
    tilt 10deg 20deg
    opacity 0% -> 100% ease linear over 30f
    size 100px 50px -> 300px 150px ease linear
    radius 4px -> 24px ease linear
    trim 0% 0% -> 0% 100% ease linear
    fill #40000080 -> #00004040 ease linear
    stroke white 3px
    dash 6px 2px
    shadow #00000080 10px 2px 4px
    anchor 0% 100%
    blend add
    motionblur off
    blur 0px -> 8px ease linear over 2s
    glow 40px 60% #ffcc00
  text "x":
    font "Anton"
    size 100px
    weight 400
    color red
    align left
    tracking 5px
    stroke black 2px
`);
    const lines = explainAt(moving, 30).split("\n");
    const at = (prefix: string): string => lines[lines.findIndex((l) => l.startsWith(prefix)) + 1]!;
    expect(lines.find((l) => l.startsWith("  s/1 "))).toBe("  s/1  rect 200x100 radius 14  t.vs:3");
    expect(at("  s/1 ")).toBe([
      "    pos 540px 960px 100px (moving until frame 60)", "scale 100% 50%", "rotate 45deg (moving until frame 60)", "tilt 10deg 20deg", "opacity 100%",
      "size 200px 100px (moving until frame 60)", "radius 14px (moving until frame 60)", "trim 0% 50% (moving until frame 60)",
      "fill #2a0d1b60 (moving until frame 60)", "stroke #ffffff 3px dash 6px 2px", "shadow #00000080 10px 2px 4px", "glow 40px 60% #ffcc00", "blur 4px (moving until frame 60)", "anchor 0% 100%", "blend add", "motionblur off",
    ].join(", "));
    expect(at("  s/2 ")).toBe('    font "Anton", size 100px, weight 400, color #ff0000, stroke #000000 2px');
    // Half way through the fade.
    expect(explainAt(moving, 15)).toMatch(/opacity 50% \(moving until frame 30\)/);
  });

  test("a panel, what is in it, a mask and a flat group", () => {
    const text = explainAt(timeline(`project "t" 1080x1920 @30
scene one for 2s:
  panel 400 200 radius 24:  #card
    pos 540 600
    fill #202020
    stroke white 2px
    size 400 200 -> 800 400 over 1s
    rect 100 100:  #dot
      pos 25% -25%
      size 50% 100%
      mask hole invert
    ellipse 50 50  #hole
    panel 80 80:  #inner
      clip off
      rect 10 10  #tiny
  group:  #sheet
    flat on
    text "Hi"
  group:  #plain
    pos 10 20
    rect 5 5  #five
`), 15);
    expect(text.split("\n").slice(4).join("\n").trimEnd()).toBe(`drawn, back to front:
  #card  panel 600x300 radius 24  t.vs:3
    pos 540px 600px, size 600px 300px (moving until frame 30), fill #202020, stroke #ffffff 2px
  #dot  rect 300x300  in #card  t.vs:8
    pos 150px -75px (25% -25% of its panel), size 300px 300px (50% 100% of its panel), fill #ffffff, mask hole invert
  #inner  panel 80x80  in #card  t.vs:13
    clip off
  #tiny  rect 10x10  in #inner  t.vs:15
    fill #ffffff
  #sheet  group, drawn as one picture  t.vs:16
    flat on
  one/7  text "Hi" 184.32x184.32  in #sheet  t.vs:18
    font "Inter", size 153.6px, weight 700, color #ffffff
  #five  rect 5x5  in #plain  t.vs:21
    fill #ffffff
masks, which are not drawn themselves:
  #hole  ellipse 50x50  in #card  t.vs:12
    fill #ffffff
groups:
  #plain  t.vs:19
    pos 10px 20px`);
  });

  test("a layout, what has a slot in it, what is pinned, and what goes round something", () => {
    const text = explainAt(timeline(`project "t" 1000x1000 @30
scene one for 2s:
  row gap 10:  #swatches
    pin bottom left 40px 40px -> 60px 40px ease linear over 20f
    repeat 2:  #s
      ellipse 20 20
    rect 30 10:  #last
      pos 0px 2px
  ring 200 start 0deg:  #wheel
    turn 0deg -> 30deg ease linear over 1s
    rect 10 10  #a
    rect 10 10  #b
  panel hug 5px:  #card
    fill #202020
    rect 10 10:  #dot
      pin top right 1px
    rect 20 20  #body
  stack:  #none
    flat on
  row:  #flat
    flat on
    rect 5 5  #five
  rect around last 4px  #mark
  text "one two":  #title
    size 100px
  line under title.2:  #rule
    stroke white 2px
`), 10);
    expect(text.split("\n").slice(4).join("\n").trimEnd()).toBe(`drawn, back to front:
  one/s.1/1  ellipse 20x20  in #s.1  t.vs:6
    fill #ffffff
  one/s.2/1  ellipse 20x20  in #s.2  t.vs:6
    fill #ffffff
  #last  rect 30x10  slot 3 of 3, 30px 0px from the middle of #swatches  t.vs:7
    pos 0px 2px, fill #ffffff
  #a  rect 10x10  slot 1 of 2, at 0deg on #wheel  t.vs:11
    fill #ffffff
  #b  rect 10x10  slot 2 of 2, at 180deg on #wheel  t.vs:12
    fill #ffffff
  #card  panel 30x30  t.vs:13
    fill #202020
  #dot  rect 10x10  in #card  t.vs:15
    pin top right at 14px -14px (50% -50% of its panel and some pixels), fill #ffffff, anchor 100% 0%
  #body  rect 20x20  in #card  t.vs:17
    fill #ffffff
  #flat  row of 1, 5 x 5 px, drawn as one picture  t.vs:20
    flat on
  #five  rect 5x5  slot 1 of 1, 0px 0px from the middle of #flat  t.vs:22
    fill #ffffff
  #mark  rect 38x18  around #last  t.vs:23
    fill #ffffff
  #title  text "one two" 420x120  t.vs:24
    font "Inter", size 100px, weight 700, color #ffffff
  #rule  line 0 0 170 0  under #title.2  t.vs:26
    stroke #ffffff 2px
groups:
  #swatches  row of 3, 90 x 20 px  t.vs:3
    pin bottom left at 50px 960px (moving until frame 20)
  #s.1  copy 1 of 2 ($i 0, $n 2, $t 0)  slot 1 of 3, -35px 0px from the middle of #swatches  t.vs:5
  #s.2  copy 2 of 2 ($i 1, $n 2, $t 1)  slot 2 of 3, -5px 0px from the middle of #swatches  t.vs:5
  #wheel  ring of 2, 410 x 410 px  t.vs:9
    radius 200px, turn 10deg (moving until frame 30)
  #none  stack of 0, 0 x 0 px  t.vs:18`);
  });

  describe("while one scene goes over into the next", () => {
    const TWO = `project "t" 100x100 @10
palette sun #ffcc00
rect 5 5:  #corner
  fixed on
  zindex 3
  pos 95px 5px
rect 10 10:  #both
  fill sun
rect 10 10:  #same
  fill red
scene one for 1s intent "first":
  grain 5%
  rect 10 10  #a
scene two for 1s transition wipe 90deg 0.4s intent "second":
  palette sun red
  zoom 200%
  group:  #g
    rect 20 20:  #b
      pos 0px 50px -> 100px 50px ease linear over 1s
`;

    test("says so first, and tells of each scene as it is, and of what lies over both", () => {
      expect(explainAt(timeline(TWO), 7)).toBe(`frame 7 of 16 (0.7s of 1.6s), 100x100 at 10 fps
transition wipe 90deg from scene one to scene two: frame 2 of 4, 16% of the way
scene one, frames 0 to 9
  intent: first
camera: look 50px 50px 0px, zoom 100%, orbit 0deg 0deg, roll 0deg
finish: grain 5%
drawn, back to front:
  #both  rect 10x10  t.vs:7
    fill #ffcc00
  #same  rect 10x10  t.vs:9
    fill #ff0000
  #a  rect 10x10  t.vs:13
    fill #ffffff
scene two, frames 6 to 15
  intent: second
palette: sun #ff0000
camera: look 50px 50px 0px, zoom 200%, orbit 0deg 0deg, roll 0deg
finish: nothing set
drawn, back to front:
  #both  rect 10x10  t.vs:7
    fill #ff0000 (follows sun)
  #same  as in scene one
  #b  rect 20x20  in #g  t.vs:18
    pos 10px 50px (moving until frame 16), fill #ffffff
over both scenes, back to front:
  #corner  rect 5x5  t.vs:3
    pos 95px 5px, fixed on, zindex 3, fill #ffffff
groups:
  #g  t.vs:17
`);
      expect([5, 10].map((frame) => explainAt(timeline(TWO), frame).includes("transition"))).toEqual([false, false]);
    });

    test("names every kind with what it takes, its colours as they are, and its steps", () => {
      const line = (how: string, frame = 7): string => explainAt(timeline(TWO.replace("wipe 90deg 0.4s", how)), frame).split("\n")[1]!;
      expect(line("fade 0.4s")).toBe("transition fade from scene one to scene two: frame 2 of 4, 31% of the way");
      expect(line("blur 0.4s")).toBe("transition blur 40px from scene one to scene two: frame 2 of 4, 38% of the way");
      expect(line("zoom 0.4s ease linear")).toBe("transition zoom from scene one to scene two: frame 2 of 4, 38% of the way");
      expect(line("glow sun 0.4s")).toBe("transition glow #ff0000 from scene one to scene two: frame 2 of 4, 38% of the way");
      expect(line("scramble 0.5s rows 5 bars sun, blue", 9)).toBe("transition scramble 180deg rows 5 bars #ff0000, #0000ff from scene one to scene two: frame 5 of 5, step 5 of 5, 90% of the way");
      expect(line("blocks black 0.4s", 6)).toBe("transition blocks #000000 from scene one to scene two: frame 1 of 4, step 1 of 4, 13% of the way");
    });

    test("an effect that both scenes have is told of in both, also where it is done to what lies over them", () => {
      const both = timeline(TWO.replace("  grain 5%", "  blur 4px\n  invert 100%").replace("  zoom 200%", "  blur 4px\n  invert 100%"));
      const text = explainAt(both, 7);
      expect(text).toContain("over both scenes");
      expect(text.match(/^finish: blur 4px$/gm)).toHaveLength(2);
      expect(text.match(/^effects on the scene: invert 100%$/gm)).toHaveLength(2);
    });
  });

  test("an element that has not started, or has ended, is not listed", () => {
    const timed = timeline('project "t" 1080x1920 @30\nscene s for 2s:\n  rect 1 1 at 10f for 10f  #brief\n  ellipse 2 2  #always\n');
    expect(explainAt(timed, 9)).not.toMatch(/#brief/);
    expect(explainAt(timed, 10)).toMatch(/#brief {2}rect 1x1 {2}t\.vs:3/);
    expect(explainAt(timed, 19)).toMatch(/#brief/);
    expect(explainAt(timed, 20)).not.toMatch(/#brief/);
    for (const f of [9, 10, 19, 20]) expect(explainAt(timed, f)).toMatch(/#always {2}ellipse 2x2/);
  });

  test("a frame on which nothing is drawn says so", () => {
    const bare = timeline('project "t" 1080x1920 @30\nscene s for 1s:\n  rect 1 1 at 10f\n');
    expect(explainAt(bare, 0)).toBe([
      "frame 0 of 30 (0s of 1s), 1080x1920 at 30 fps",
      "scene s, frames 0 to 29",
      "camera: look 540px 960px 0px, zoom 100%, orbit 0deg 0deg, roll 0deg",
      "finish: nothing set",
      "drawn: nothing",
      "",
    ].join("\n"));
  });

  test("the finish and a flash", () => {
    const graded = timeline('project "t" 1080x1920 @30\nscene s for 1s:\n  exposure 0.5\n  contrast 110%\n  temperature -0.25\n  vignette 30%\n  grain 10%\n  rgbsplit 3px\n  flash red 10f at 10f  #bang\n  blur 8px\n');
    expect(explainAt(graded, 0)).toMatch(/^finish: blur 8px, exposure 0\.5, contrast 110%, temperature -0\.25, vignette 30%, grain 10%, rgbsplit 3px$/m);
    expect(explainAt(graded, 10)).toMatch(/, rgbsplit 3px, flash 100% #ff0000$/m);
    expect(explainAt(graded, 10)).toMatch(/^ {2}#bang {2}t\.vs:9 {2}frames 10 to 19$/m);
    expect(explainAt(graded, 20)).not.toMatch(/flash|#bang/);
  });

  test("the example of the language reference can be explained at every frame", () => {
    const example = timeline(`project "halo" 1080x1920 @60
palette ink #0d0d0e, paper #f4f1ea, signal #ff5b2e
tempo 120
image badge = "a.png"
let lift = -90px
mark hit at 2.5s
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
`);
    for (let f = 0; f < example.duration; f++) {
      const text = explainAt(example, f);
      expect(text).toMatch(f < 120 ? /^scene logo, frames 0 to 119$/m : /^scene card, frames 120 to 299$/m);
      expect(text).toMatch(/^ {2}top\/bg1 {2}bg {2}t\.vs:7$/m);
      expect(text.includes("  #dot  ellipse 28x28  t.vs:11")).toBe(f < 120);
      expect(text.includes("  #card  t.vs:18")).toBe(f >= 120);
      expect(text.includes('  card/4  text "Halo One" 313.344x78.336  in #card  t.vs:26')).toBe(f >= 132);
      expect(text.includes("marks on this frame: hit")).toBe(f === 150);
      expect(text).not.toMatch(/NaN|undefined|null|Infinity/);
      expect(text.endsWith("\n")).toBe(true);
    }
    expect(explainAt(example, 150)).toMatch(/^finish: flash 100% #ffffff$/m);
    expect(explainAt(example, 126)).toMatch(/tilt 0deg \d+(\.\d+)?deg \(moving until frame 156\)/);
  });

  test("the same every time, and the timeline is not changed", () => {
    const copy = JSON.parse(JSON.stringify(tl)) as Timeline;
    expect(explainAt(tl, 15)).toBe(explainAt(tl, 15));
    expect(explainAt(copy, 15)).toBe(explainAt(tl, 15));
    expect(tl).toEqual(copy);
  });

  test("a text in pieces is one text, with a line for each way that its words look", () => {
    const marked = timeline(`project "t" 1080x1920 @30
scene s for 1s:
  group:
    opacity 50%
    text "make it *move* now":  #title
      size 100px
      pos 0px -480px -> 100px -480px ease linear over 20f
      anchor 0% 50%
      blend add
      stroke blue 2px
      em:
        color red
        weight 900
  rect 10 10
`);
    const lines = explainAt(marked, 3).split("\n");
    expect(lines.slice(lines.indexOf("drawn, back to front:"))).toEqual([
      "drawn, back to front:",
      '  #title  text "make it move now" 960x120  in s/1  t.vs:5',
      "    pos 15px -480px (moving until frame 20), opacity 100% (50% with its groups), anchor 0% 50%, blend add",
      '    "make it", "now": font "Inter", size 100px, weight 700, color #ffffff, stroke #0000ff 2px',
      '    "move": font "Inter", size 100px, weight 900, color #ff0000, stroke #0000ff 2px',
      "  s/3  rect 10x10  t.vs:14",
      "    fill #ffffff",
      "groups:",
      "  s/1  t.vs:3",
      "    opacity 50%",
      "",
    ]);
    // With an effect it is drawn as one picture, and is still a text. It is told of where it lies in a panel, too.
    const lit = explainAt(timeline(`project "t" 1080x1920 @30
scene s for 1s:
  panel 600 300:
    text "a *b*":  #t
      size 100px
      opacity 50%
      shadow black 10px 0px 4px
      em:
        color red
`), 3).split("\n");
    expect(lit.slice(lit.indexOf("drawn, back to front:"))).toEqual([
      "drawn, back to front:",
      "  s/1  panel 600x300  t.vs:3",
      '  #t  text "a b" 180x120  in s/1  t.vs:4',
      "    opacity 50%, shadow #000000 10px 0px 4px",
      '    "a": font "Inter", size 100px, weight 700, color #ffffff',
      '    "b": font "Inter", size 100px, weight 700, color #ff0000',
      "",
    ]);
    // A long text, which is in pieces only because it is too wide for one picture.
    const long = explainAt(timeline(`project "t" 1080x1920 @30\nscene s for 1s:\n  text "${"word ".repeat(40).trim()}":\n    size 160px\n`), 3).split("\n");
    expect(long.slice(long.indexOf("drawn, back to front:"))).toEqual([
      "drawn, back to front:",
      '  s/1  text "word word word word word word word wo..." 19104x192  t.vs:3',
      '    font "Inter", size 160px, weight 700, color #ffffff',
      "",
    ]);
  });

  test("a text whose letters move is one text, with what the lines came to for the first of them", () => {
    const tl = timeline(`project "t" 1080x1920 @30
scene s for 1s:
  text "Halo":  #title
    size 100px
    opacity 50%
    each letter stagger 2f:
      pos ($i * 40px - 60px) 90px -> 0px 0px ease linear over 9f
      opacity 0% -> 100% ease linear over 5f
  text "a *b*, c":  #two
    size 100px
    each word:
      scale 50%
    em:
      color red
      rotate 9deg
`);
    const lines = explainAt(tl, 3).split("\n");
    expect(lines.slice(lines.indexOf("drawn, back to front:"))).toEqual([
      "drawn, back to front:",
      '  #title  text "Halo" 240x120  t.vs:3',
      '    opacity 50%, font "Inter", size 100px, weight 700, color #ffffff',
      "    4 parts that do something by themselves, each 2 frames after the one before, from frame 0; 2 of them are there",
      '    #title.1 "H" came to: pos -60px 90px -> 0px 0px ease linear over 9f; opacity 0% -> 100% ease linear over 5f',
      "    the others differ in pos",
      '    #title.1 "H" now: pos -40px 60px (moving until frame 9), opacity 60% (moving until frame 5)',
      '  #two  text "a b, c" 360x120  t.vs:9',
      '    "a", ",", "c": font "Inter", size 100px, weight 700, color #ffffff',
      '    "b": font "Inter", size 100px, weight 700, color #ff0000',
      "    3 parts that do something by themselves, all from frame 0",
      '    #two.1 "a" came to: scale 50%',
      "    the others differ in rotate",
      "",
    ]);
  });

  test("the letters of a text say what differs, and what does not", () => {
    const parts = (each: string, line: string, frame = 5): string[] =>
      explainAt(timeline(`project "t" 1080x1920 @30\nscene s for 1s:\n  text "abcdef":  #t\n    each letter${each}:\n      ${line}\n`), frame).split("\n").filter((l) => /parts|others|now/.test(l)).map((l) => l.trim());
    expect(parts(" stagger 1f", "opacity 0% -> 100% over 3f")).toEqual([
      "6 parts that do something by themselves, each a frame after the one before, from frame 0", "the others do the same", expect.stringMatching(/^#t\.4 "d" now: opacity \d/),
    ]);
    expect(parts(" stagger 2f from center", "color mix(red, blue, $t)")).toEqual([
      "6 parts that do something by themselves, the first from frame 0 and the last from frame 4", "the others differ in color",
    ]);
    expect(parts("", "wiggle pos 3px 3px every 1s")).toEqual(["6 parts that do something by themselves, all from frame 0", "the others differ in pos"]);
  });

  test("letters that all look different are not told of one by one", () => {
    const text = explainAt(timeline('project "t" 1080x1920 @30\nscene s for 1s:\n  text "abcdef":\n    each letter:\n      color mix(red, blue, $t)\n'), 0);
    expect(text.match(/color #/g)).toHaveLength(4);
    expect(text).toMatch(/^ {4}and 2 more that look different$/m);
  });

  test("a text of which nothing is there yet is among the groups", () => {
    const text = explainAt(timeline('project "t" 1080x1920 @30\nscene s for 1s:\n  text "ab":  #t\n    each letter stagger 2f at 10f:\n      rotate 3deg\n'), 3);
    expect(text).toMatch(/^groups:\n {2}#t {2}text "ab", of which nothing is seen {2}t\.vs:3$/m);
    expect(text).not.toContain("t.1");
  });

  test("a marked word that moves by itself says how", () => {
    const text = explainAt(timeline('project "t" 1080x1920 @30\nscene s for 1s:\n  text "a *b*":\n    size 100px\n    em:\n      pos 0px 40px -> 0px 0px ease linear over 10f\n      blur 4px\n'), 5);
    expect(text).toMatch(/^ {4}"a": font "Inter"/m);
    expect(text).toMatch(/^ {4}"b": pos 0px 20px \(moving until frame 10\), blur 4px, font "Inter"/m);
  });

  /** What is told of the first thing that is drawn, without where it is written. */
  const toldOf = (element: string, frame: number): string[] => {
    const lines = explainAt(timeline(`project "t" 1080x1920 @30\nscene s for 2s:\n  ${element}\n`), frame).split("\n");
    const first = lines.findIndex((line) => /^(drawn, back to front|groups):$/.test(line)) + 2;
    const end = lines.findIndex((line, i) => i > first && !line.startsWith("    "));
    return lines.slice(first, end).map((line) => line.trim());
  };

  test("a ready-made move is told as the lines it stands for", () => {
    expect(toldOf('text "ab":  #t\n    pos 0px 0px\n    size 50px\n    in rise 5f\n    out left 10f', 30)).toEqual([
      'pos 0px 0px, font "Inter", size 50px, weight 700, color #ffffff',
      "in rise, from frame 0 to 5: pos 0px 24px -> 0px 0px ease arrive over 5f; opacity 0% -> 100% ease soft over 3f",
      "out left, from frame 50 to 60: pos 0px 0px -> -24px 0px ease depart over 10f; opacity 100% -> 0% ease soft over 6f at 4f",
    ]);
    expect(toldOf("rect 10 10:\n    in pop 12f ease spring(0.4)\n    out flip 8f ease bezier(0.1, 0.2, 0.3, 0.4)", 30)).toEqual([
      "fill #ffffff", "in pop, from frame 0 to 12: scale 0% -> 100% ease spring(0.4) over 12f", "out flip, from frame 52 to 60: tilt 0deg 0deg -> 0deg -90deg ease bezier(0.1, 0.2, 0.3, 0.4) over 8f",
    ]);
  });

  test("while a move is on, it is told how far it has come", () => {
    const [now, move] = toldOf("rect 10 10:\n    pos 50px 50px\n    in rise 10f ease linear", 3);
    expect(now).toBe("pos 50px 50px, 0px 2.8px away from there (moving until frame 10), opacity 50% (moving until frame 6), fill #ffffff");
    expect(move).toMatch(/^in rise, from frame 0 to 10, on now: /);
    expect(toldOf("rect 10 10:\n    in wipe 45 10f ease linear\n    out focus 10f ease linear", 4)[0]).toBe("uncovered as far as 40% (moving until frame 10), fill #ffffff");
    expect(toldOf("rect 10 10:\n    in wipe 45 10f ease linear\n    out focus 10f ease linear", 55)[0]).toMatch(/^opacity 93\.\d+% \(moving until frame 60\), fill #ffffff, blur 12px \(moving until frame 60\)$/);
  });

  test("letters that come one after the other: the first of them, and how the others do it", () => {
    const [look, now, scatter, ...none] = toldOf('text "abcd":  #t\n    in scatter 8f by letter stagger 2f', 3);
    expect(look).toMatch(/^font "Inter"/);
    expect(now).toMatch(/^#t\.1 "a" now: -?[\d.]+px -?[\d.]+px away from there \(moving until frame 8\), opacity/);
    expect(scatter).toMatch(/^in scatter by letter, from frame 0 to 14, on now: #t\.1 "a" pos -[\d.]+px -?[\d.]+px -> 0px 0px ease arrive over 8f; opacity 0% -> 100% ease soft over 4\.8f; the others come from sides of their own, each 2 frames after the one in front of it$/);
    expect(none).toEqual([]);
    const others = (line: string): string => toldOf(`text "abcd":  #t\n    ${line}`, 30).at(-1)!.replace(/^.*?; the/, "the");
    expect(others("in fade 5f by letter")).toBe("the others do the same, at the same time");
    expect(others("out fade 5f by letter stagger 1f")).toBe("the others do the same, each a frame after the one in front of it");
    expect(others("in fade 5f by letter stagger 2f from center")).toBe("the others do the same, the first 2 frames before it and the last together with this one");
    expect(others("each letter:\n      in fade (3f + $i * 1f)")).toBe("the others do it in their own way, at the same time");
    expect(toldOf('text "a":  #t\n    in scatter by letter stagger 2f', 30).at(-1)).not.toContain("others");
  });

  test("what a move lays over something is told in a sentence, and stands with what it lies over", () => {
    const [hidden, cover, over] = toldOf("rect 10 10:  #r\n    in cover red 10f", 3);
    expect(hidden).toBe("opacity 0%, fill #ffffff");
    expect(cover).toBe("in cover red, from frame 0 to 10, on now: a block of red grows over it from the left, it is there after 5 frames, and the block leaves to the right");
    expect(over).toBe("over it now: a block #ff0000");
    expect(toldOf("rect 10 10:  #r\n    in cover red 10f", 30)).toEqual(["fill #ffffff", cover!.replace(", on now", "")]);
    expect(toldOf("rect 10 10:\n    in draw 10f", 5)).toEqual([
      "opacity 0%, fill #ffffff", "in draw, from frame 0 to 10, on now: its outline: trim 0% 0% -> 0% 100% ease soft over 8f; its fill: opacity 0% -> 100% ease soft over 4f at 6f", "over it now: an outline",
    ]);
    // Of letters under blocks there are as many blocks, and not one more piece.
    const letters = toldOf('text "abc":  #t\n    in cover red 10f by letter', 8);
    expect(letters.at(-1)).toBe("over it now: 3 times a block #ff0000");
    expect(letters.filter((line) => line.includes("font"))).toHaveLength(1);
    // A group is no layer of the picture, and its block is.
    const text = explainAt(timeline('project "t" 1080x1920 @30\nscene s for 2s:\n  group:  #g\n    in cover red 10f\n    rect 10 10\n'), 8);
    expect(text).toMatch(/^groups:\n {2}#g {2}t\.vs:3\n {4}in cover red, .*\n {4}over it now: a block #ff0000$/m);
    expect(text).not.toContain("g/in");
  });

  test("a text that is typed, looked for or counted says what can be read of it", () => {
    expect(toldOf('text "Hey you":  #t\n    type 2f', 5).slice(1)).toEqual([
      'it reads "Hey" now', "type, from frame 0 to 12, on now: 6 letters one after the other, the last of them after 12 frames", "over it now: the cursor",
    ]);
    expect(toldOf('text "Hey you":  #t\n    type 2f cursor none', 40).slice(1)).toEqual(["type, from frame 0 to 12: 6 letters one after the other, the last of them after 12 frames"]);
    expect(toldOf('text "seen {}":  #t\n    count 0 -> 10 ease linear over 1s', 15)).toEqual([expect.stringMatching(/, count 5 \(moving until frame 30\)$/), 'it reads "seen 5" now']);
    const looked = toldOf('text "found":  #t\n    decode 10f stagger 2f', 12);
    expect(looked.slice(1)).toEqual([expect.stringMatching(/^it reads "fo[a-z]{3}" now$/), "decode, from frame 0 to 18, on now: each letter shows others until it is found, the first after 10 frames and the last after 18 frames"]);
    expect(looked[1]).not.toContain("found");
  });

  test("a timeline made by hand, with pieces missing, is still explained", () => {
    const layer = (id: string, over: Partial<Layer>): Layer => layerOf(id, { end: 10, shape: { kind: "rect", w: 10, h: 10, radius: 0 }, ...over });
    const odd: Timeline = timelineOf([
      layer("orphan", { parent: "nobody" }),
      layer("picture", { kind: "image", shape: null, fill: null, source: "gone" }),
      layer("broken", { tracks: { posX: { keys: [{ f: 0, v: Number.NaN }] }, opacity: { keys: [] } } }),
      layer("words", { kind: "text", shape: null }),
      layer("letters", { kind: "text", words: "abc", shape: { kind: "glyphs", size: 10, w: 18, h: 12, glyphs: [{ g: "no key", x: 0, y: 8 }] } }),
    ], { name: "odd", width: 100, height: 100, duration: 10, marks: { odd: Number.NaN } });
    const text = explainAt(odd, 5);
    expect(text).toMatch(/^frame 5 of 10/);
    expect(text).toMatch(/^no scene covers this frame$/m);
    expect(text).toMatch(/^ {2}#orphan {2}rect 10x10 {2}in #nobody$/m);
    expect(text).toMatch(/^ {2}#picture {2}image$/m);
    expect(text).toMatch(/^ {2}#broken {2}rect 10x10$/m);
    expect(text).toMatch(/^ {2}#words {2}text "" 0x0$/m);
    expect(text).toMatch(/^ {2}#letters {2}text "abc" 18x12\n {4}size 10px, color #ffffff$/m);
  });
});
