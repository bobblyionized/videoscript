import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { explainAt } from "../explain.js";
import { format } from "../fmt.js";
import { codesOf, compileOk, inputOf, layer, scene } from "../testing.js";
import type { Layer, Paint, RGBA, Timeline } from "../timeline/ir.js";
import { frameRecipe } from "../timeline/recipe.js";
import { compile } from "./compile.js";
import { PATTERNS, type PatternKind } from "./patterns.js";
import { convert } from "./units.js";

const KINDS = Object.keys(PATTERNS) as PatternKind[];

it("has the names and the defaults of the design", () => {
  const design = readFileSync(fileURLToPath(new URL("../../../../docs/superpowers/specs/2026-12-21-motion-toolkit-design.md", import.meta.url)), "utf8");
  const line = design.split("\n").find((l) => l.startsWith("`rings(A, B"))!;
  const written = [...line.matchAll(/`(\w+)\(([^)]*)\)`/g)].map(([, name, inside]) => {
    const parts = inside!.split(", ");
    const values = parts.filter((p) => p.includes("=")).map((p) => p.split("=") as [string, string]);
    return [name!, { colors: parts.length - values.length, values }] as const;
  });
  expect(written.map(([name]) => name).sort()).toEqual([...KINDS].sort());
  for (const [name, { colors, values }] of written) {
    const spec = PATTERNS[name as PatternKind];
    expect(spec.colors, name).toBe(colors);
    // `x` and `y` are named in the sentence below the list.
    expect(Object.keys(spec.values).filter((v) => v !== "x" && v !== "y"), name).toEqual(values.map(([v]) => v));
    for (const [v, text] of values) {
      const [, number, unit] = /^(-?[\d.]+)(.*)$/.exec(text)!;
      expect(convert(Number(number), unit as "px", spec.values[v]!.kind, { width: 1080, height: 1920 }), `${name} ${v}`).toBe(spec.values[v]!.default);
    }
  }
});

it.each(KINDS)("has defaults within its ranges: %s", (kind) => {
  for (const { default: value, range: [low, high] } of Object.values(PATTERNS[kind].values)) {
    expect(value).toBeGreaterThanOrEqual(low);
    expect(value).toBeLessThanOrEqual(high);
  }
});

it("has a centre where there is one", () => expect(KINDS.filter((k) => "x" in PATTERNS[k].values && "y" in PATTERNS[k].values)).toEqual(["rings", "burst"]));

type Pattern<C = RGBA> = Extract<Paint<C>, { kind: PatternKind }>;
const [RED, BLUE, WHITE]: [RGBA, RGBA, RGBA] = [[1, 0, 0, 1], [0, 0, 1, 1], [1, 1, 1, 1]];
const rect = (...lines: string[]): string => scene(["rect 40 40:  #r", ...lines.map((l) => `  ${l}`)].join("\n"));
const rectOf = (...lines: string[]): Layer => layer(compileOk(rect(...lines)), "r");
/** The fill of a layer as it is drawn on a frame. */
const fillAt = (tl: Timeline, frame: number, id = "r"): Pattern => frameRecipe(tl, frame).picture.layers.find((l) => l.id === id)!.fill as Pattern;
const only = (text: string) => {
  const { diagnostics } = compile(inputOf(text));
  expect(diagnostics.map((d) => d.message)).toHaveLength(1);
  return diagnostics[0]!;
};
/** One of each, with nothing said but the colours. */
const PLAIN = KINDS.map((kind) => [kind, `${kind}(${PATTERNS[kind].colors === 1 ? "red" : "red, blue"})`] as const);
const usual = (kind: PatternKind): Record<string, number> => Object.fromEntries(Object.entries(PATTERNS[kind].values).map(([name, v]) => [name, v.default]));
const seedless = ({ seed: _, ...values }: Record<string, number>): Record<string, number> => values;

describe("a pattern is a paint", () => {
  it.each(PLAIN)("%s has its colours and all of its values", (kind, written) => {
    const { fill, tracks, colors } = rectOf(`fill ${written}`);
    expect(fill).toMatchObject({ kind, colors: PATTERNS[kind].colors === 1 ? [RED] : [RED, BLUE] });
    expect(seedless((fill as Pattern).values)).toEqual(usual(kind));
    expect([tracks, colors]).toEqual([{}, {}]);
  });
  it("takes what is written by its name, in any order and any unit", () => {
    expect((rectOf("fill dots(red, blue, fade=100%, gap=54px, angle=20deg, size=0.8)").fill as Pattern).values).toEqual({ gap: 54, size: 0.8, angle: 20, fade: 1 });
    expect((rectOf("fill rings(red, blue, x=-20%, y=120%, phase=-0.25)").fill as Pattern).values).toEqual({ gap: 60, width: 0.5, phase: -0.25, x: -0.2, y: 1.2 });
  });
  it("stands wherever a paint does: a shape, a panel, a text, its marked words and a background", () => {
    const tl = compileOk(scene('bg grid(red, blue)\nrect 9 9:  #r\n  fill dots(red, blue)\npanel 50 50:  #p\n  fill stripes(red, blue)\ntext "a *b* c":  #t\n  color burst(red, blue)\n  em:\n    color checker(red, blue)'));
    expect(tl.layers.map((l) => l.fill?.kind)).toEqual(["grid", "dots", "stripes", undefined, "burst", "checker", "burst"]);
    const [group, first, marked] = ["t", "t:1", "t:2"].map((id) => layer(tl, id)) as [Layer, Layer, Layer];
    // One pattern runs through all the letters, wherever the text is cut.
    expect(first.paintBox).toMatchObject({ x: 0, y: 0 });
    expect(layer(tl, "t:3").paintBox!.x).toBeLessThan(0);
    expect([group.fill, marked.paintBox]).toEqual([null, null]);
    // What is in a panel is laid on the panel's own ground.
    expect(frameRecipe(tl, 0).picture.layers.find((l) => l.id === "p")!.picture!.layers[0]).toMatchObject({ kind: "backdrop", fill: { kind: "stripes" }, width: 50, height: 50 });
  });
  it("is worked out in a part, in a loop and under a name", () => {
    const tl = compileOk(`project "t" 100x100 @10\nlet p = rings(red, blue, gap=20px)\ndef tile(tone, side=4px):\n  rect 9 9:\n    fill checker(tone, mix(tone, white, 100%), size=(side * 2))\nscene a for 1s:\n  rect 9 9:\n    fill p\n  use tile(red)\n  use tile(blue, side=(3px + 2px))\n  repeat 2:\n    rect 9 9:\n      fill stripes(red, blue, angle=($i * 30deg), phase=($i / 2))\n`);
    expect(tl.layers.filter((l) => l.kind === "shape").map((l) => l.fill)).toEqual([
      { kind: "rings", colors: [RED, BLUE], values: { ...usual("rings"), gap: 20 } },
      { kind: "checker", colors: [RED, WHITE], values: { size: 8 } },
      { kind: "checker", colors: [BLUE, WHITE], values: { size: 10 } },
      { kind: "stripes", colors: [RED, BLUE], values: { ...usual("stripes"), angle: 0 } },
      { kind: "stripes", colors: [RED, BLUE], values: { ...usual("stripes"), angle: 30, phase: 0.5 } },
    ]);
  });
  it("leaves its name to whatever else has it", () => {
    const tl = compileOk(`project "t" 100x100 @10\npalette paper red, dots blue\ndef print(grid, noise):\n  rect 9 9:\n    fill paper\n    halftone grid (10deg + 5deg)\n    rotate noise\nscene a for 1s:\n  bg paper(paper, amount=45%)\n  rect 9 9:\n    fill dots(dots, paper)\n    glow 5px dots\n  use print(4px, 5deg)\n`);
    expect(tl.layers.filter((l) => l.fill !== null).map((l) => (l.fill as Pattern).kind)).toEqual(["paper", "dots", "solid"]);
    expect(tl.layers.find((l) => l.effects[0]?.kind === "halftone")!.effects[0]!.values).toEqual([4, 15]);
  });
});

describe("a pattern that changes", () => {
  it("has a track for each number that does, and none for the others", () => {
    const tl = compileOk('project "t" 1080x1920 @10\npalette a red, b blue\nscene s for 1s:\n  bg rings(a, b, gap=150px, phase=0) -> rings(a, b, gap=150px, phase=3) ease linear\n');
    const [bg] = tl.layers;
    expect(Object.keys(bg!.tracks)).toEqual(["fill.phase"]);
    expect(bg!.tracks["fill.phase"]!.keys.map(({ f, v }) => [f, v])).toEqual([[0, 0], [10, 3]]);
    expect(bg!.colors).toEqual({});
    expect(fillAt(tl, 5, bg!.id).values).toMatchObject({ gap: 150, phase: 1.5 });
  });
  it("mixes its colours, and follows the palette", () => {
    const moving = compileOk(rect("fill dots(red, blue) -> dots(blue, blue) ease linear over 4f"));
    expect(Object.keys(layer(moving, "r").colors)).toEqual(["fill.0"]);
    expect([0, 4].map((f) => fillAt(moving, f).colors)).toEqual([[RED, BLUE], [BLUE, BLUE]]);
    const tl = compileOk('project "t" 100x100 @10\npalette ink red, ground white\nscene s for 1s:\n  palette ink blue at 5f\n  rect 9 9:  #r\n    fill stripes(ground, ink)\n');
    expect([4, 5].map((f) => fillAt(tl, f).colors)).toEqual([[WHITE, RED], [WHITE, BLUE]]);
  });
  it("goes from line to line, and begins with white", () => {
    const tl = compileOk(rect("fill stripes(red, blue, gap=10px) at 3f", "fill stripes(red, blue, gap=20px) at 6f"));
    expect([0, 3, 6].map((f) => [fillAt(tl, f).values.gap, fillAt(tl, f).colors])).toEqual([[10, [WHITE, WHITE]], [10, [RED, BLUE]], [20, [RED, BLUE]]]);
  });
  it("starts over without a stumble after a whole turn, and after a whole number of periods", () => {
    const keys = (from: string, to: string, name: string) => rectOf(`fill ${from} -> ${to} over 3.4f ease linear loop times 2`).tracks[`fill.${name}`]!.keys.map((k) => k.f);
    expect(keys("burst(red, blue)", "burst(red, blue, turn=360deg)", "turn")).toEqual([0, 3.4, 3.4, 6.8]);
    expect(keys("rings(red, blue)", "rings(red, blue, phase=2)", "phase")).toEqual([0, 3.4, 3.4, 6.8]);
    // Half a period on it is another picture, and the cut lies on a whole frame.
    expect(keys("rings(red, blue)", "rings(red, blue, phase=0.5)", "phase")).toEqual([0, 3, 3, 3.4, 6.8]);
  });
  it("never leaves what its numbers may be, however far an easing shoots", () => {
    const tl = compileOk(rect("fill burst(red, blue, rays=40) -> burst(red, blue, rays=1) over 8f ease spring(0.2)"));
    const small = compileOk(rect("fill dots(red, blue, gap=40px, fade=0%) -> dots(red, blue, gap=1px, fade=100%) over 8f ease spring(0.2)"));
    for (let f = 0; f < 10; f++) {
      const { rays } = fillAt(tl, f).values;
      expect(rays).toBe(Math.round(rays!));
      expect(rays).toBeGreaterThanOrEqual(1);
      expect(fillAt(small, f).values.gap).toBeGreaterThanOrEqual(1);
      expect(fillAt(small, f).values.fade).toBeLessThanOrEqual(1);
    }
  });
});

describe("chance in a pattern", () => {
  const seeds = (top: string, ...ids: string[]): number[] => {
    const tl = compileOk(`project "t" 100x100 @10\n${top}scene a for 1s:\n  rect 9 9:  #r\n    fill noise(red, blue)\n  rect 9 9:  #q\n    fill noise(red, blue) -> noise(red, blue, phase=1)\n  rect 9 9:  #p\n    fill paper(red)\n  text "one *two* three":  #t\n    color noise(red, blue)\n`);
    return ids.map((id) => fillAt(tl, 3, id).values.seed!);
  };
  it("is the same every time, and another for each element and each seed of the piece", () => {
    const [r, q, p] = seeds("", "r", "q", "p");
    expect(seeds("", "r", "q", "p")).toEqual([r, q, p]);
    expect(new Set([r, q, p, ...seeds("seed 2\n", "r", "q", "p")]).size).toBe(6);
    for (const seed of [r, q, p]) expect(Number.isInteger(seed) && seed! >= 0 && seed! < 2 ** 32).toBe(true);
  });
  it("is one for all the pieces of a text", () => {
    const tl = compileOk(scene('text "one *two* three":  #t\n  color noise(red, blue)\n  em:\n    weight 900'));
    expect(new Set(tl.layers.filter((l) => l.of === "t").map((l) => (l.fill as Pattern).values.seed)).size).toBe(1);
  });
  it("is in the two that have any", () => expect(PLAIN.filter(([, written]) => "seed" in (rectOf(`fill ${written}`).fill as Pattern).values).map(([kind]) => kind)).toEqual(["paper", "noise"]));
});

describe("what is wrong with a pattern", () => {
  it.each([
    ["rings(red, blue, gab=3px)", "E201 4:27", 'rings() has no "gab": it has gap, width, phase, x, y', "gap"],
    ["ring(red, blue, gap=3px)", "E201 4:10", 'there is no function "ring"', "rings"],
    ["strips(red, blue)", "E201 4:10", 'there is no function "strips"', "stripes"],
    ["rings(red)", "E110 4:10", 'rings() takes two colours, the ground and the marks on it, as in "rings(white, black, gap=60px)"'],
    ["rings(red, blue, white)", "E110 4:10", 'rings() takes two colours, the ground and the marks on it, as in "rings(white, black, gap=60px)"'],
    ["paper(red, blue)", "E110 4:10", 'paper() takes one colour, as in "paper(white, amount=40%)"'],
    ["paper(amount=40%)", "E110 4:10", 'paper() takes one colour, as in "paper(white, amount=40%)"'],
    ["burst(red, blue, 12)", "E110 4:27", 'a number in burst() has its name in front of it, as in "burst(white, black, rays=24)"'],
    ["dots(red 20%, blue)", "E110 4:19", 'the colours of dots() have no places, and there is a "," between them, as in "dots(white, black, gap=40px)"'],
    ["dots(gap=20px, red, blue)", "E110 4:25", "the colours of dots() come before what has a name"],
    ["dots(red, blue, gap=20px, gap=30px)", "E110 4:36", '"gap" is given twice'],
    ["dots(red, linear(red, blue))", "E204 4:20", "dots() takes colours, not a gradient"],
    ["linear(red, dots(red, blue))", "E204 4:22", "a stop of linear() is a colour, not a pattern"],
    ["dots(red, blue, gap=0px)", "E209 4:30", '"gap" of dots() is 1px or more'],
    ["dots(red, blue, gap=2000000px)", "E209 4:30", '"gap" of dots() is 1000000px at most'],
    ["dots(red, blue, size=200%)", "E209 4:31", '"size" of dots() is between 0% and 150%'],
    ["burst(red, blue, rays=0)", "E209 4:32", '"rays" of burst() is between 1 and 720'],
    ["burst(red, blue, rays=2.5)", "E209 4:32", '"rays" of burst() is a whole number'],
    ["dots(red, blue, gap=5deg)", "E204 4:30", undefined],
    ["noise(red, none)", "E204 4:21", undefined],
  ] as [string, string, string | undefined, string?][])("%s", (paint, at, message, suggestion) => {
    const text = rect(`fill ${paint}`);
    expect(codesOf(text)).toEqual([at]);
    const found = only(text);
    if (message !== undefined) expect(found.message).toBe(message);
    expect(found.suggestion).toBe(suggestion);
  });
  it.each([
    ["rings(red, blue) -> dots(red, blue)", "rings() cannot turn into dots(): both ends of a move are the same kind of paint"],
    ["rings(red, blue) -> linear(red, blue)", "rings() cannot turn into linear(): both ends of a move are the same kind of paint"],
    ["red -> rings(red, blue)", "a colour cannot turn into a pattern: write it as one whose colours are all the same, as in rings(red, red)"],
    ["red -> paper(red)", "a colour cannot turn into a pattern: write it as one whose colours are all the same, as in paper(red, amount=0%)"],
    ["noise(red, blue) -> red", "a pattern cannot turn into a colour: write the colour as a pattern too, whose colours are all the same, as in noise(red, red)"],
  ])("%s", (move, message) => {
    const found = only(rect(`fill ${move}`));
    expect([found.code, found.message]).toEqual(["E215", message]);
  });
  it("says so of two lines as well", () => {
    expect(only(rect("fill rings(red, blue)", "fill dots(red, blue) at 5f"))).toMatchObject({ code: "E215", message: "this is a dots(), and the fill on line 4 is a rings(): a fill that changes is one kind of paint all the time" });
    expect(only(rect("fill red", "fill dots(red, blue) at 5f")).message).toBe("this is a pattern, and the fill on line 4 is a colour: write the colour as a pattern too, whose colours are all the same, as in dots(red, red)");
  });
  it("goes where a paint goes, and not where a colour does", () => {
    expect(only(rect("stroke dots(red, blue) 2px")).message).toBe('the colour of "stroke" takes a colour, not a pattern');
    expect(only(scene("flash dots(red, blue) 2f"))).toMatchObject({ code: "E204", message: '"flash" takes a colour, not a pattern' });
    expect(codesOf(scene('text "a":\n  color none'))).toEqual(["E204 4:11"]);
    expect(only(scene("bg dots (red, blue)"))).toMatchObject({ code: "E110", message: 'the bracket of a function touches its name: write "dots("', fix: { text: "" } });
  });
});

describe("what is told of a pattern", () => {
  it("is written in one way", () => {
    const of = (line: string): string => format(`project "t" 100x100 @10\n${line}\nscene a for 1s\n`, "t.vs").split("\n")[1]!;
    expect(of("bg rings( red,blue ,gap = 150,width=.5, phase=0 )->rings(red,blue,gap=150,phase=3)  ease linear")).toBe("bg rings(red, blue, gap=150px, width=50%, phase=0) -> rings(red, blue, gap=150px, phase=3) ease linear");
    expect(of("bg burst(red,blue,rays=26,turn=28,x=.5)")).toBe("bg burst(red, blue, rays=26, turn=28deg, x=50%)");
    expect(of("let p = dots(red,blue,size=(1-.5),angle=20)")).toBe("let p = dots(red, blue, size=1 - 0.5, angle=20deg)");
    expect(of("bg paper(paper,amount=.45)")).toBe("bg paper(paper, amount=45%)");
  });
  it("names what is not as usual on a frame, and no seed", () => {
    const said = (f: number, ...lines: string[]): string => explainAt(compileOk(rect(...lines)), f);
    expect(said(5, "fill rings(red, blue, gap=150px, phase=0) -> rings(red, blue, gap=150px, phase=3) ease linear")).toContain("fill rings(#ff0000, #0000ff, gap=150px, phase=1.5)");
    expect(said(0, "fill dots(red, blue, angle=20deg, fade=100%)")).toContain("fill dots(#ff0000, #0000ff, angle=20deg, fade=100%)");
    expect(said(0, "fill noise(red, blue)")).toContain("fill noise(#ff0000, #0000ff)\n");
  });
});
