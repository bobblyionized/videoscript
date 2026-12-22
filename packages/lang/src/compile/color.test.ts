import { describe, expect, it } from "vitest";
import { hasMotion } from "../board.js";
import { explainAt } from "../explain.js";
import { codesOf, compileOk, inputOf, strokeOf } from "../testing.js";
import { mixColor } from "../timeline/color.js";
import { EASINGS, evalEase } from "../timeline/easing.js";
import type { ColorTrack, Layer, Paint, RGBA, Timeline } from "../timeline/ir.js";
import { frameRecipe, type FrameRecipe } from "../timeline/recipe.js";
import { frameKeys } from "../timeline/segments.js";
import { compile } from "./compile.js";

const [RED, BLUE, BLACK, WHITE, GREEN]: [RGBA, RGBA, RGBA, RGBA, RGBA] = [[1, 0, 0, 1], [0, 0, 1, 1], [0, 0, 0, 1], [1, 1, 1, 1], [0, 1, 0, 1]];
const head = 'project "t" 100x100 @10\n';
/** A scene of one second, from line 2 on. The first line of `body` is line 3; every other line has its own indentation. */
const scene = (body: string, top = ""): string => `${head}${top}scene a for 1s:\n  ${body}\n`;
const messagesOf = (text: string): string[] => compile(inputOf(text)).diagnostics.map((d) => d.message);

/** The colour of a layer's solid fill, or of its first stop, or of its stroke when it has no fill. */
function paintOf(recipe: FrameRecipe, id: string): RGBA {
  const { fill, stroke } = recipe.picture.layers.find((l) => l.id === id)!;
  if (fill === null) return stroke!.color;
  return fill.kind === "solid" ? fill.color : (fill as Gradient).stops[0]!.color;
}
type Gradient = Extract<Paint<RGBA>, { stops: unknown }>;
/** The layer of a rect with these lines in it. */
const rectWith = (...lines: string[]): Layer => compileOk(scene(["rect 10 10:", ...lines.map((l) => `    ${l}`)].join("\n"))).layers[0]!;
const fillOf = (paint: string): Gradient => rectWith(`fill ${paint}`).fill as Gradient;
const drawn = (tl: Timeline, frame: number, id = tl.layers.at(-1)!.id) => frameRecipe(tl, frame).picture.layers.find((l) => l.id === id)!;
/** The rect of a scene with these lines in it, as it is drawn on a frame. */
const rectAt = (frame: number, ...lines: string[]) => drawn(compileOk(scene(["rect 10 10:", ...lines.map((l) => `    ${l}`)].join("\n"))), frame);
/** As exact as a colour needs to be: an eased move, a linear one too, is a hair away from the sum. */
const about = (colors: RGBA[]): number[][] => colors.map((c) => c.map((v) => Math.round(v * 1e6) / 1e6));
const pairs = (track: ColorTrack | undefined): unknown[] => track!.keys.map((k) => [k.f, k.c]);

describe("the plan's tests", () => {
  it("mixes in OKLab", () => {
    expect(mixColor([0, 0, 0, 1], [1, 1, 1, 1], 0.5).map((v) => Math.round(v * 255))).toEqual([99, 99, 99, 255]);
    expect(mixColor([1, 0, 0, 1], [0, 0, 1, 0], 0)).toEqual([1, 0, 0, 1]);
    expect(mixColor([1, 0, 0, 1], [0, 0, 1, 0], 1)).toEqual([0, 0, 1, 0]);
  });
  it("changes everything painted with a name", () => {
    const tl = compileOk(`project "t" 100x100 @10
palette tint red
scene a for 1s:
  palette tint blue over 4f ease linear at 2f
  rect 10 10:  #plain
    fill tint
  rect 10 10:  #edge
    fill none
    stroke tint 2px
  bg linear(tint, white, 90deg)
scene b for 1s:
  rect 10 10:  #later
    fill tint
`);
    const color = (id: string, f: number) => paintOf(frameRecipe(tl, f), id);
    for (const id of ["plain", "edge", "a/bg1"]) expect([color(id, 2), color(id, 6)]).toEqual([[1, 0, 0, 1], [0, 0, 1, 1]]);
    expect(color("later", 10)).toEqual([1, 0, 0, 1]); // the next scene starts from the palette again
  });
  it("takes along the colours made from a name", () => {
    const tl = compileOk(`project "t" 100x100 @10\npalette tint red\nscene a for 1s:\n  palette tint blue at 5f\n  rect 10 10:  #wall\n    fill mix(tint, black, 50%)\n  rect 10 10:  #veil\n    fill alpha(tint, 40%)\n`);
    const color = (id: string, f: number) => paintOf(frameRecipe(tl, f), id);
    expect(color("wall", 4)).toEqual(mixColor(RED, BLACK, 0.5));
    expect(color("wall", 5)).toEqual(mixColor(BLUE, BLACK, 0.5));
    expect(color("veil", 5)).toEqual([0, 0, 1, 0.4]);
  });
  it("goes through a row of palettes, and starts again", () => {
    const tl = compileOk(`project "t" 100x100 @10\npalette a red, b white\nscene s for 1s:\n  palette every 2f:\n    a red, b white\n    a blue\n    b black\n  rect 10 10:  #a\n    fill a\n  rect 10 10:  #b\n    fill b\n`);
    const both = (f: number) => ["a", "b"].map((id) => paintOf(frameRecipe(tl, f), id));
    expect([0, 2, 4, 6].map(both)).toEqual([[RED, WHITE], [BLUE, WHITE], [BLUE, BLACK], [RED, WHITE]]);
  });
  it("moves a gradient, a stroke and a shadow", () => {
    expect(codesOf(scene(`rect 10 10:
    fill linear(red, blue, 0deg) -> linear(blue, red, 90deg) over 5f
    stroke white 1px -> red 9px over 5f
    shadow #00000000 0px 0px 0px -> #00000088 30px 0px 12px over 5f`))).toEqual([]);
    expect(codesOf(scene("rect 10 10:\n    fill red -> linear(red, blue, 0deg)"))).toEqual(["E215 4:10"]);
  });
  it("puts stops where they are written", () => expect(fillOf("linear(white 0%, white 35%, blue 100%, 90deg)").stops.map((s) => s.at)).toEqual([0, 0.35, 1]));
});

describe("gradients", () => {
  it("spaces the stops that do not say where they are between those that do", () => {
    const at = (paint: string) => fillOf(paint).stops.map((s) => s.at);
    expect(at("linear(red, blue)")).toEqual([0, 1]);
    expect(at("radial(red, white, blue, black, red)")).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(at("linear(red, white 20%, blue, black, red 80%)")).toEqual([0, 0.2, 0.4, 0.6, 0.8]);
    expect(at("linear(red 40%, white, blue)")).toEqual([0.4, 0.7, 1]);
    expect(at("linear(red 30%, blue 30%)")).toEqual([0.3, 0.3]);
    expect(at("linear(red 0.25, blue (50% + 25%))")).toEqual([0.25, 0.75]);
  });
  it("has a middle and a size, as shares of the box", () => {
    expect(fillOf("radial(white, black)").values).toEqual({ x: 0.5, y: 0.5, r: 0.5 });
    expect(fillOf("radial(white, black, x=38%, y=30%, r=90%)").values).toEqual({ x: 0.38, y: 0.3, r: 0.9 });
    expect(fillOf("radial(white, black, r=(10% * 3), x=-0.2)").values).toEqual({ x: -0.2, y: 0.5, r: 0.3 });
    expect(fillOf("linear(white, black, 45deg)").values).toEqual({ angle: 45 });
    expect(fillOf("linear(white, black)").values).toEqual({ angle: 0 });
  });
  it("takes an angle and a place that are worked out, or have a name", () => {
    const tl = compileOk(scene("repeat 3:\n    rect 1 1:\n      fill linear(red, blue (40% + $i * 10%), ($i * 30deg))\n  rect 1 1:\n    fill linear(red here, blue, slope)", "let slope = 25deg\nlet here = 15%\n"));
    const fills = tl.layers.filter((l) => l.kind === "shape").map((l) => l.fill as Gradient);
    expect(fills.map((f) => [f.stops.length, f.stops.map((s) => s.at), f.values.angle])).toEqual([[2, [0, 0.4], 0], [2, [0, 0.5], 30], [2, [0, 0.6], 60], [2, [0.15, 1], 25]]);
  });
  it("takes the values of a part, and stays one when it is a value itself", () => {
    const tl = compileOk(`${head}def ball(tone, reach=80%, from=30%):\n  rect 1 1:\n    fill radial(white from, tone, x=from, r=reach)\n  rect 1 1:\n    fill if(reach > 100%, tone, linear(tone, black (from / 2), 10deg))\nscene a for 1s:\n  use ball(red)\n  use ball(blue, from=(10% + 5%), reach=120%)\n`);
    expect(tl.layers.filter((l) => l.kind === "shape").map((l) => l.fill)).toEqual([
      { kind: "radial", stops: [{ at: 0.3, color: WHITE }, { at: 1, color: RED }], values: { x: 0.3, y: 0.5, r: 0.8 } },
      { kind: "linear", stops: [{ at: 0, color: RED }, { at: 0.15, color: BLACK }], values: { angle: 10 } },
      { kind: "radial", stops: [{ at: 0.15, color: WHITE }, { at: 1, color: BLUE }], values: { x: 0.15, y: 0.5, r: 1.2 } },
      { kind: "solid", color: BLUE },
    ]);
  });
  it("takes a misspelt name for one, with whatever is between the brackets", () => {
    const [found] = compile(inputOf(scene("bg radail(red, blue, x=5%)"))).diagnostics;
    expect(found).toMatchObject({ code: "E201", line: 3, col: 6, message: 'there is no function "radail"', suggestion: "radial", fix: { text: "radial" } });
    expect(compile(inputOf(scene("bg lineer(red, blue)"))).diagnostics[0]).toMatchObject({ code: "E201", suggestion: "linear" });
  });
  it.each([
    ["linear(red 50%, blue 20%)", "E209 4:31", "the stops of a gradient go from its start to its end, and 20% is before the 50% of the stop before it"],
    ["linear(red, blue 120%)", "E209 4:27", "a stop is between 0% and 100% of the way"],
    ["linear(red 5px, blue)", "E204 4:21", 'the place of a stop takes a percent ("50%") or a ratio ("0.5"), not "px"'],
    ["linear(red, blue, 5px)", "E204 4:28", 'the angle of linear() is in degrees, not "px"'],
    ["linear(red, (3px + 2px))", "E204 4:22", "the angle of linear() is in degrees, and this is 5px"],
    ["linear(red, blue, x=5%)", "E110 4:28", '"x" does not belong to linear(), which has an angle at its end and nothing with a name'],
    ["radial(red, blue, z=5%)", "E201 4:28", 'radial() has no "z": it has x, y, r'],
    ["radial(red, blue, r=-5%)", "E209 4:30", '"r" of radial() is zero or more'],
    ["radial(red, blue, r=5px)", "E204 4:30", '"r" of radial() takes a percent ("50%") or a ratio ("0.5"), not "px"'],
    ["radial(red, blue, r=5%, r=6%)", "E110 4:34", '"r" is given twice'],
    ["radial(red, x=5%, blue)", "E110 4:28", "the colours of radial() come before what has a name"],
    ["radial(red, blue, 5%)", "E110 4:28", "radial() has no angle: after its colours come x, y and r, as in radial(white, black, x=30%, y=20%, r=80%)"],
    ["linear(red, x=5%)", "E110 4:22", '"x" does not belong to linear(), which has an angle at its end and nothing with a name'],
    ["radial(red, r=5%)", "E110 4:10", "radial() needs at least two colours"],
    ["linear(red, (5deg))", "E110 4:10", "linear() needs at least two colours"],
  ])("says what is wrong with %s", (paint, code, message) => {
    const text = scene(`rect 10 10:\n    fill ${paint}`);
    expect(codesOf(text)).toEqual([code]);
    expect(messagesOf(text)).toEqual([message]);
  });
});

describe("a colour that moves", () => {
  it("is one track, mixed as it is seen", () => {
    const layer = rectWith("fill red -> blue over 4f ease linear");
    expect(layer).toMatchObject({ fill: { kind: "solid", color: RED }, tracks: {}, colors: { fill: { keys: [{ f: 0, c: RED }, { f: 4, c: BLUE, ease: EASINGS.linear }] } } });
    expect(about([paintOf(frameRecipe(compileOk(scene("rect 1 1:  #r\n    fill red -> blue over 4f ease linear")), 1), "r")])).toEqual(about([mixColor(RED, BLUE, 0.25)]));
  });
  it("steps, holds, starts again and goes on from the statement before", () => {
    const of = (...lines: string[]) => pairs(rectWith(...lines).colors.fill);
    expect(of("fill red", "fill blue at 4f")).toEqual([[0, RED], [4, BLUE]]);
    expect(of("fill blue at 4f")).toEqual([[0, WHITE], [4, BLUE]]);
    expect(of("fill red -> blue over 2f -> hold 3f -> white over 1f")).toEqual([[0, RED], [2, BLUE], [5, BLUE], [6, WHITE]]);
    expect(of("fill red -> blue over 2f every 4f times 2")).toEqual([[0, RED], [2, BLUE], [4, BLUE], [4, RED], [6, BLUE]]);
    expect(of("fill red -> blue over 2f -> red over 2f loop times 2")).toEqual([[0, RED], [2, BLUE], [4, RED], [6, BLUE], [8, RED]]);
    expect(of("fill red -> blue over 2f", "fill blue -> white over 2f at 5f")).toEqual([[0, RED], [2, BLUE], [5, BLUE], [7, WHITE]]);
  });
  it("writes only what changes", () => {
    const stroke = rectWith("stroke white 1px -> white 9px over 5f", "dash 2 3");
    expect(stroke).toMatchObject({ stroke: strokeOf(WHITE, 1, { dash: [2, 3] }), colors: {} });
    expect(Object.keys(stroke.tracks)).toEqual(["strokeWidth"]);
    // An effect has its own, under the number of the value and of the colour.
    const { tracks, colors, effects } = rectWith("shadow black 5px 0px 0px -> #00000000 5px 0px 12px over 5f");
    expect([tracks, colors, effects.map((e) => [e.values, e.colors, Object.keys(e.tracks), Object.keys(e.colorTracks)])]).toEqual([{}, {}, [[[5, 0, 0], [BLACK], ["2"], ["0"]]]]);
    const paint = rectWith("fill radial(white, red, blue, x=20%) -> radial(white, black 30%, blue, x=80%) over 5f");
    expect([Object.keys(paint.tracks), Object.keys(paint.colors)]).toEqual([["fill.x", "fill.at.1"], ["fill.1"]]);
    expect(rectWith("fill red -> red over 5f")).toMatchObject({ fill: { kind: "solid", color: RED }, tracks: {}, colors: {} });
  });
  it("draws a gradient on its way", () => {
    const at = (f: number) => rectAt(f, "fill linear(red, white 20%, blue, 0deg) -> linear(blue, white 60%, blue, 90deg) over 4f ease linear").fill as Gradient;
    expect(at(0)).toEqual({ kind: "linear", stops: [{ at: 0, color: RED }, { at: 0.2, color: WHITE }, { at: 1, color: BLUE }], values: { angle: 0 } });
    expect(at(2)).toEqual({ kind: "linear", stops: [{ at: 0, color: mixColor(RED, BLUE, 0.5) }, { at: 0.4, color: WHITE }, { at: 1, color: BLUE }], values: { angle: 45 } });
    expect(at(4)).toEqual({ kind: "linear", stops: [{ at: 0, color: BLUE }, { at: 0.6, color: WHITE }, { at: 1, color: BLUE }], values: { angle: 90 } });
  });
  it("draws a stroke and a shadow on their way, and nothing before the first there is", () => {
    const at = (f: number) => rectAt(f, "stroke red 1px -> blue 9px over 4f ease linear", "dash 3 4", "shadow black 10px 0px 0px -> white 30px 4px 8px over 4f ease linear");
    expect(at(2)).toMatchObject({ stroke: { color: mixColor(RED, BLUE, 0.5), width: 5, dash: [3, 4] }, effects: [{ kind: "shadow", values: [20, 2, 4], colors: [mixColor(BLACK, WHITE, 0.5)] }] });
    const later = (f: number) => rectAt(f, "stroke red 4px at 5f", "shadow black 10px 1px 2px at 5f");
    expect([later(4).stroke!.width, later(4).effects]).toEqual([0, []]);
    expect(later(5)).toMatchObject({ stroke: { color: RED, width: 4 }, effects: [{ kind: "shadow", values: [10, 1, 2], colors: [BLACK] }] });
  });
  it("moves the colour and the stroke of a text", () => {
    const tl = compileOk(scene('text "Hi":\n    color red -> blue over 4f ease linear\n    stroke black 0px -> white 4px over 4f ease linear'));
    expect(drawn(tl, 0)).toMatchObject({ fill: { color: RED }, stroke: { color: BLACK, width: 0 } });
    expect(drawn(tl, 2)).toMatchObject({ fill: { color: mixColor(RED, BLUE, 0.5) }, stroke: { color: mixColor(BLACK, WHITE, 0.5), width: 2 } });
    expect(drawn(compileOk(scene('text "Hi":\n    color red at 3f')), 2).fill).toEqual({ kind: "solid", color: WHITE });
  });
  it("moves a background", () => {
    const tl = compileOk(scene("bg radial(red, blue, x=0%) -> radial(red, blue, x=100%) over 4f ease linear -> hold 2f -> radial(red, blue, x=0%) over 2f ease linear"));
    expect([0, 2, 4, 6, 7].map((f) => (drawn(tl, f).fill as Gradient).values.x)).toEqual([0, 0.5, 1, 1, 0.5]);
    expect(Object.keys(tl.layers[0]!.tracks)).toEqual(["fill.x"]);
    const top = compileOk(`${head}bg red -> blue over 4f ease linear at 12f\nscene a for 1s\nscene b for 1s\n`);
    expect([0, 12, 14, 16].map((f) => paintOf(frameRecipe(top, f), "top/bg1"))).toEqual([RED, RED, mixColor(RED, BLUE, 0.5), BLUE]);
  });
  it("turns a gradient round and round without a stumble", () => {
    const layer = rectWith("fill linear(red, blue, 0deg) -> linear(red, blue, 360deg) over 3.5f ease linear loop");
    expect(layer.tracks["fill.angle"]!.keys.map((k) => k.f)).toEqual([0, 3.5, 3.5, 7, 7, 10.5]);
  });
  it("does not wait for the next picture of a thing that moves in steps to follow the palette", () => {
    const tl = compileOk(scene("palette tint blue at 5f\n  rect 1 1:\n    step 2fps\n    fill tint\n  rect 1 1:\n    step 2fps\n    fill red -> black over 8f ease linear", "palette tint red\n"));
    expect(frameRecipe(tl, 4).picture.layers.map((l) => (l.fill as { color: RGBA }).color)).toEqual([RED, RED]);
    expect(about(frameRecipe(tl, 6).picture.layers.map((l) => (l.fill as { color: RGBA }).color))).toEqual(about([BLUE, mixColor(RED, BLACK, 5 / 8)]));
    const late = compileOk(scene("palette tint blue at 7f\n  rect 1 1:\n    step 2fps\n    fill tint", "palette tint red\n"));
    expect([6, 7].map((f) => paintOf(frameRecipe(late, f), "a/1"))).toEqual([RED, BLUE]);
  });
  it.each([
    ["fill linear(red, blue) -> radial(red, blue)", "E215 4:10", "linear() cannot turn into radial(): both ends of a move are the same kind of paint"],
    ["fill linear(red, blue) -> linear(red, white, blue)", "E215 4:10", "a gradient of 2 colours cannot turn into one of 3: both ends of a move have as many, and one can be there twice"],
    ["fill red -> linear(red, blue, 0deg)", "E215 4:10", "a colour cannot turn into a gradient: write it as one whose colours are all the same, as in linear(red, red)"],
    ["fill radial(red, blue) -> red", "E215 4:10", "a gradient cannot turn into a colour: write the colour as a gradient too, whose colours are all the same, as in radial(red, red)"],
    ["fill none -> red", "E212 4:10", '"none" has no colour that could change: for something that cannot be seen yet, write a colour without any of its own, as in alpha(red, 0%)'],
    ["stroke none -> red 2px", "E212 4:12", '"none" has nothing that could change: for a stroke that is not there yet, write a width of 0px'],
    ["shadow black 9px 0px 0px -> none", "E212 4:33", '"shadow none" is for the whole element: for one that comes or goes, write "shadow alpha(black, 0%) 0px 0px 0px" where there is none, or give the line that has it an "at"'],
    ["stroke red 2px -> red -1px", "E209 4:27", "the width of a stroke cannot be negative"],
    ["shadow red 2px 0px 0px -> red -1px 0px 0px", "E209 4:35", "the blur of a shadow cannot be negative"],
    ["stroke red -> red 2px", "E110 4:12", '"stroke" takes COLOR WIDTH: one value is not enough'],
    ["stroke red 1px -> blue 5px smooth", "E212 4:5", 'a "smooth" move is a line through places or numbers, and a colour has neither'],
    ["sway stroke 3px every 1s", "E212 4:10", '"sway" adds to numbers that can change over time, and "stroke" has a colour in it'],
  ])("says what is wrong with %s", (line, code, message) => {
    const text = scene(`rect 10 10:\n    ${line}`);
    expect(codesOf(text)).toEqual([code]);
    expect(messagesOf(text)).toEqual([message]);
  });
  it("wants the paints of all statements on one fill to be of one kind", () => {
    const text = scene("rect 10 10:\n    fill red\n    fill linear(red, blue) at 5f");
    expect(codesOf(text)).toEqual(["E215 5:10"]);
    expect(messagesOf(text)).toEqual(["this is a gradient, and the fill on line 4 is a colour: write the colour as a gradient too, whose colours are all the same, as in linear(red, red)"]);
    expect(codesOf(scene("rect 10 10:\n    fill linear(red, blue)\n    fill linear(red, white, blue) at 5f"))).toEqual(["E215 5:10"]);
    // Before its first statement a shape is white, whatever it will be.
    const tl = compileOk(scene("rect 10 10:\n    fill linear(red, blue, 90deg) at 5f"));
    expect((drawn(tl, 4).fill as Gradient).stops.map((s) => s.color)).toEqual([WHITE, WHITE]);
    expect((drawn(tl, 5).fill as Gradient).stops.map((s) => s.color)).toEqual([RED, BLUE]);
    expect(codesOf(scene("rect 10 10:\n    stroke none\n    stroke red 2px at 5f"))).toEqual(["E212 4:12"]);
    expect(codesOf(scene("rect 10 10:\n    fill red -> blue over 5f\n    fill blue -> white over 5f at 3f"))).toEqual(["E305 5:5"]);
  });
  it("changes a background at once, too, on the frame that the time is nearest to", () => {
    const seenAt = (tl: Timeline, f: number): RGBA | undefined => {
      const top = frameRecipe(tl, f).picture.layers.filter((l) => l.kind === "backdrop").at(-1);
      return top?.fill?.kind === "solid" ? top.fill.color : undefined;
    };
    const tl = compileOk(scene("bg red\n  bg blue at 2.4f\n  bg linear(red, blue) at >+3f\n  bg white at end-1f"));
    expect([0, 1, 2, 4].map((f) => seenAt(tl, f))).toEqual([RED, RED, BLUE, BLUE]);
    expect(frameRecipe(tl, 5).picture.layers.at(-1)!.fill).toMatchObject({ kind: "linear" });
    expect(seenAt(tl, 9)).toEqual(WHITE);
    // Before the first there is none, as there is without any.
    expect(frameRecipe(compileOk(scene("bg red at 5f")), 4).picture.layers).toEqual([]);
    expect(codesOf(scene("bg red at 10f"))).toEqual(["E302 3:13"]);
    expect(messagesOf(scene("bg red at 10f"))).toEqual(['a background starts when the scene "a" is over (on frame 10, and it ends on frame 10)']);
    expect(codesOf(`${head}scene a for 1s:\n  bg red\nscene b for 1s:\n  bg red at a.start\n`)).toEqual(["E304 5:13"]);
  });
  it("says what a background cannot do", () => {
    expect(codesOf(scene("bg none -> red"))).toEqual(["E212 3:6"]);
    expect(codesOf(scene("bg red -> linear(red, blue)"))).toEqual(["E215 3:6"]);
    expect(codesOf(scene("bg red -> blue white"))).toEqual(["E110 3:18"]);
    expect(codesOf(scene("bg red -> blue over 11f"))).toEqual(codesOf(scene("rect 1 1:\n    fill red -> blue over 11f")));
  });
});

describe("a palette that changes", () => {
  const tint = (lines: string, body = "rect 1 1:  #r\n    fill tint", length = "1s"): Timeline => compileOk(`${head}palette tint red, moss green\nscene a for ${length}:\n  ${lines}\n  ${body}\n`);
  const colors = (tl: Timeline, frames: number[], id = "r"): RGBA[] => frames.map((f) => paintOf(frameRecipe(tl, f), id));

  it("changes at once without a duration, and from the start without a time", () => {
    expect(colors(tint("palette tint blue"), [0, 9])).toEqual([BLUE, BLUE]);
    expect(colors(tint("palette tint blue at 4.5f"), [4, 5])).toEqual([RED, BLUE]);
    expect(tint("palette tint blue at 5f").scenes[0]!.colors).toEqual({ tint: { keys: [{ f: 0, c: RED }, { f: 5, c: BLUE, ease: { kind: "hold" } }] } });
  });
  it("eases as every other move does", () => {
    const tl = tint("palette tint blue over 8f");
    expect(colors(tl, [4])).toEqual([mixColor(RED, BLUE, evalEase(EASINGS.pro!, 0.5))]);
    expect(colors(tint("palette tint blue ease spring(0.3) over 8f"), [8])).toEqual([BLUE]);
  });
  it("goes from change to change, each for its own names", () => {
    const tl = compileOk(`${head}palette a red, b white\nscene s for 1s:\n  palette a blue over 2f ease linear at 1f\n  palette b black over 4f ease linear at 2f\n  palette a green at 5f\n  rect 1 1:  #a\n    fill a\n  rect 1 1:  #b\n    fill b\n`);
    expect(colors(tl, [1, 2, 3, 4, 5], "a")).toEqual([RED, mixColor(RED, BLUE, 0.5), BLUE, BLUE, GREEN]);
    expect(colors(tl, [2, 4, 6], "b")).toEqual([WHITE, mixColor(WHITE, BLACK, 0.5), BLACK]);
  });
  it("counts from the palette before with < and >", () => {
    const tl = tint("palette tint blue over 2f at 1f\n  palette tint green at >+2f\n  palette tint white at <+1f");
    expect(tl.scenes[0]!.colors.tint!.keys.map((k) => k.f)).toEqual([0, 1, 3, 5, 6]);
    expect(codesOf(scene("palette tint red at >", "palette tint red\n"))).toEqual(["W401 2:9", "E308 4:23"]);
  });
  it("means by a colour on the right what the piece's palette says, so two names can change places", () => {
    const tl = compileOk(`${head}palette a red, b blue\nscene s for 1s:\n  palette a b, b a at 3f\n  palette a b at 6f\n  rect 1 1:  #a\n    fill a\n  rect 1 1:  #b\n    fill b\n`);
    expect(colors(tl, [2, 3, 7], "a")).toEqual([RED, BLUE, BLUE]);
    expect(colors(tl, [2, 3, 7], "b")).toEqual([BLUE, RED, RED]);
  });
  it("takes along what the palette itself makes from a name", () => {
    const tl = compileOk(`${head}palette deep mix(shade, black, 50%), shade mix(tint, black, 50%), tint red, same tint\nlet edge = alpha(shade, 50%)\nscene s for 1s:\n  palette tint blue at 5f\n  palette same green at 7f\n${["deep", "shade", "same", "edge"].map((n) => `  rect 1 1:  #r_${n}\n    fill ${n}\n`).join("")}`);
    const shade = (c: RGBA): RGBA => mixColor(c, BLACK, 0.5);
    expect(colors(tl, [4, 5], "r_shade")).toEqual([shade(RED), shade(BLUE)]);
    expect(colors(tl, [4, 5], "r_deep")).toEqual([shade(shade(RED)), shade(shade(BLUE))]);
    expect(colors(tl, [4, 5], "r_edge")).toEqual([[...shade(RED).slice(0, 3), 0.5], [...shade(BLUE).slice(0, 3), 0.5]]);
    expect(colors(tl, [4, 5, 7], "r_same")).toEqual([RED, BLUE, GREEN]);
  });
  it("is followed by a colour on its way, by a text, a shadow and a flash", () => {
    const tl = tint("palette tint blue at 5f", 'rect 1 1:  #r\n    fill tint -> white over 8f ease linear\n    shadow alpha(tint, 50%) 4px 0px 0px\n  text "x":  #t\n    color mix(tint, white, 20%)\n    stroke tint 1px\n  flash tint 2f at 2f\n  flash tint 2f at 6f');
    expect(about(colors(tl, [4, 6]))).toEqual(about([mixColor(RED, WHITE, 0.5), mixColor(BLUE, WHITE, 0.75)]));
    expect([4, 5].map((f) => drawn(tl, f, "r").effects[0]!.colors)).toEqual([[[1, 0, 0, 0.5]], [[0, 0, 1, 0.5]]]);
    expect([4, 5].map((f) => paintOf(frameRecipe(tl, f), "t"))).toEqual([mixColor(RED, WHITE, 0.2), mixColor(BLUE, WHITE, 0.2)]);
    expect([4, 5].map((f) => drawn(tl, f, "t").stroke!.color)).toEqual([RED, BLUE]);
    expect([2, 6].map((f) => frameRecipe(tl, f).finish.flashColor)).toEqual([[1, 0, 0], [0, 0, 1]]);
  });
  it("is what the scene on the screen makes of it for what is outside every scene", () => {
    const tl = compileOk(`${head}palette tint red\nbg tint\nrect 1 1:  #mark\n  fill mix(tint, black, 50%)\nscene a for 1s:\n  palette tint blue at 5f\nscene b for 1s\n`);
    expect(colors(tl, [4, 5, 10], "top/bg1")).toEqual([RED, BLUE, RED]);
    expect(colors(tl, [5, 10], "mark")).toEqual([mixColor(BLUE, BLACK, 0.5), mixColor(RED, BLACK, 0.5)]);
  });
  it("stays with what is still there after its scene", () => {
    const tl = compileOk(`${head}palette tint red\nscene a for 1s:\n  palette tint blue at 5f\n  rect 1 1 until next.start+4f:  #r\n    fill tint\nscene b for 1s:\n  palette tint white\n  rect 1 1:  #s\n    fill tint\n`);
    expect([colors(tl, [12]), colors(tl, [12], "s")]).toEqual([[BLUE], [WHITE]]);
  });
  it("leaves the recipes of what does not change as they are", () => {
    const body = "rect 1 1:\n    fill tint\n  bg linear(moss, mix(tint, moss, 30%))\n";
    const [named, plain] = [`${head}palette tint red, moss green\nscene a for 1s:\n  ${body}scene b for 1s:\n  palette moss blue\n  rect 1 1:\n    fill moss\n`, `${head}palette tint red, moss green\nscene a for 1s:\n  ${body}scene b for 1s:\n  rect 1 1:\n    fill blue\n`].map((t) => compileOk(t));
    const keys = (tl: Timeline): string[] => Array.from({ length: 20 }, (_, f) => frameKeys(tl, (text) => text)(f));
    expect(keys(named!)).toEqual(keys(plain!));
    expect(named!.layers.filter((l) => l.scene === "a")).toEqual(plain!.layers.filter((l) => l.scene === "a"));
    // A change that changes nothing is none.
    expect(tint("palette tint red over 3f").layers[0]!.fill).toEqual({ kind: "solid", color: RED });
  });
  it("gives a name of its own to nothing that a JavaScript object has", () => {
    const tl = compileOk(`${head}palette constructor red, toString blue\nscene a for 1s:\n  palette toString white at 5f\n  rect 1 1:  #r\n    fill constructor\n  rect 1 1:  #s\n    fill toString\n`);
    expect([colors(tl, [5]), colors(tl, [4, 5], "s")]).toEqual([[RED], [BLUE, WHITE]]);
  });

  describe("in a row", () => {
    const row = (header: string, ...lines: string[]): Timeline => tint([header, ...lines.map((l) => `    ${l}`)].join("\n"), undefined, "2s");
    const keys = (tl: Timeline): number[] => tl.scenes[0]!.colors.tint!.keys.map((k) => k.f);
    it("takes its time for each change", () => {
      const tl = row("palette ease linear over 2f every 4f times 1 at 2f:", "tint blue", "tint white");
      expect(colors(tl, [2, 3, 4, 6, 7, 8, 19])).toEqual([RED, mixColor(RED, BLUE, 0.5), BLUE, BLUE, mixColor(BLUE, WHITE, 0.5), WHITE, WHITE]);
    });
    it("runs until the scene ends, or as often as it is told", () => {
      expect(keys(row("palette every 6f:", "tint blue", "tint white"))).toEqual([0, 6, 12, 18]);
      expect(keys(row("palette every 6f times 1:", "tint blue", "tint white"))).toEqual([0, 6]);
      expect(keys(row("palette every 6f times 1 at 10f:", "tint blue", "tint white"))).toEqual([0, 10, 16]);
      // One that would go on after the scene is cut off with it.
      expect(keys(row("palette over 5f every 8f:", "tint blue", "tint white")).at(-1)).toBe(21);
    });
    it("falls on whole frames and never drifts", () => {
      const tl = compileOk(`project "t" 100x100 @60\ntempo 133\npalette tint red\nscene a for 4bar:\n  palette every 0.5b:\n    tint blue\n    tint white\n  rect 1 1:\n    fill tint\n`);
      const beat = (60 * 60) / 133 / 2;
      expect(keys(tl)).toEqual(Array.from({ length: 32 }, (_, i) => Math.round(i * beat)));
    });
    it("can stand beside other changes of other names", () => {
      const text = `${head}palette a red, b red\nscene s for 1s:\n  palette every 2f:\n    a blue\n    a white\n  palette b blue at 3f\n  palette a black at 4f\n  rect 1 1:\n    fill mix(a, b)\n`;
      expect(codesOf(text.replace("mix(a, b)", "mix(a, b, 0.5)"))).toEqual(["E305 8:3"]);
    });
    it("has values that are worked out", () => {
      const tl = compileOk(`${head}palette tint red\nlet gap = 2f\nscene a for 1s:\n  palette every (gap + 1f) times (1 + 1):\n    tint mix(red, white, 50%)\n    tint pick(1, red, blue)\n  rect 1 1:  #r\n    fill tint\n`);
      expect(colors(tl, [0, 3, 6, 9])).toEqual([mixColor(RED, WHITE, 0.5), BLUE, mixColor(RED, WHITE, 0.5), BLUE]);
    });
  });

  it.each([
    ["palette tnt blue", "E201 4:11", 'unknown palette colour "tnt"'],
    ["palette white blue", "E201 4:11", '"white" is a built-in colour, and a palette in a scene gives another meaning to a name that the palette at the top has'],
    ["palette gap blue", "E201 4:11", '"gap" is a let, and a palette in a scene gives another meaning to a name that the palette at the top has'],
    ["palette tint blue, tint red", "E206 4:22", '"tint" is given twice in one palette'],
    ["palette tint 5px", "E110 4:16", undefined],
    ["palette tint blue ease linear", "E110 4:21", '"ease" shapes a change that takes some time: give it an "over", as in "ease linear over 6f"'],
    ["palette tint blue over 0f", "E303 4:26", "a change takes longer than zero: for one at once, leave the \"over\" out"],
    ["palette tint blue over 11f", "E302 4:3", 'this palette is still changing when the scene "a" ends, where every name has its own colour again: shorten it, or start it earlier'],
    ["palette tint blue at 10f", "E302 4:24", 'this palette starts when the scene "a" is over (on frame 10, and it ends on frame 10)'],
    ["palette tint blue at -1f", "E304 4:24", 'this palette cannot start before the scene "a" does'],
    ["palette tint blue every 2f", "E110 4:21", '"every" goes with several palettes, one to a line: palette every 0.5b:'],
    ["palette tint blue at 2f over 3f", "E110 4:27", '"at" goes last on its line, so "over" goes before it'],
    ["palette tint blue over 5f\n  palette tint red over 5f at 3f", "E305 5:3", '"tint" is already changing at this time, on line 4: two palettes cannot give one name a colour at once'],
    ["palette every 2f:\n    tint blue\n    5", "E110 6:5", undefined],
    ["palette every 2f:\n    palette tint blue", "E110 5:5", 'each line here is a palette already: write it without the word, as in "tint red, edge white"'],
    ["palette over 3f every 2f:\n    tint blue", "E303 4:25", "this takes 3 frames and starts again after 2: give it less time, or let it start again later"],
    ["palette every 0f:\n    tint blue", "E303 4:17", "one palette is there for longer than zero"],
    ["palette every 2f times 0:\n    tint blue", "E209 4:26", '"times" is a whole number, 1 or more'],
    ["palette every 2f times 9:\n    tint blue", "E302 4:3", undefined],
    ["palette over 3f:\n    tint blue", "E110 4:18", 'expected "every" and how long each palette is there, as in: palette every 0.5b:, found ":"'],
    ["palette every 2f\n    tint blue", "E110 4:19", 'expected ":" and, under it, one palette to a line, found the end of the line'],
    ["palette every 2f:\n    # nothing", "E102 4:19", undefined],
    ["palette every 0.0005f:\n    tint blue\n    tint red", "E209 4:17", "this comes to 20000 changes, which is more than 10000: let the palette change less often, or say how often with \"times\""],
  ])("says what is wrong with %s", (lines, code, message) => {
    const text = `${head}palette tint red\nscene a for 1s:\n  ${lines}\n  rect 1 1:\n    fill tint\nlet gap = 5px\n`;
    const found = codesOf(text).filter((c) => !c.startsWith("W401"));
    expect(found).toEqual([code]);
    if (message !== undefined) expect(messagesOf(text)[0]).toBe(message);
  });
  it("stands at the top or right in a scene, and changes only there", () => {
    expect(codesOf(scene("group:\n    palette tint blue", "palette tint red\n")).at(-1)).toBe("E110 5:5");
    expect(messagesOf(`${head}palette tint red at 5f\nscene a for 1s\n`)).toEqual(['a palette at the top is the same for the whole piece: one that changes is written in a scene']);
    expect(codesOf(`${head}palette every 2f:\n  tint red\nscene a for 1s\n`)).toEqual(["E110 2:1"]);
    // A colour can have the name of a word that would say how a palette changes.
    expect(compileOk(`${head}palette every red, over_ blue\nscene a for 1s:\n  palette every blue\n  rect 1 1:\n    fill every\n`).palette.every).toEqual(RED);
  });
  it("warns of a colour that is only ever given another meaning", () => {
    expect(codesOf(`${head}palette tint red\nscene a for 1s:\n  palette tint blue\n`)).toEqual(["W401 2:9"]);
    expect(codesOf(`${head}palette tint red, moss green\nscene a for 1s:\n  palette tint moss\n  rect 1 1:\n    fill tint\n`)).toEqual([]);
  });
  it("is explained: what it is, what follows it, and when it arrives", () => {
    const tl = tint("palette tint blue ease linear over 4f at 2f", "rect 1 1:  #r\n    fill tint\n    stroke mix(tint, black, 50%) 2px\n  rect 1 1:\n    fill linear(red 10%, moss, 30deg) -> linear(moss 20%, moss, 30deg) over 6f ease linear");
    const lines = explainAt(tl, 4).split("\n");
    expect(lines).toContain("palette: tint #8c53a2 (moving until frame 6)");
    expect(lines.some((l) => l.includes("fill #8c53a2 (follows tint), stroke #331b3c 2px (follows tint)"))).toBe(true);
    expect(lines.some((l) => /fill linear\(#[0-9a-f]{6} 16\.667%, #00ff00 100%, 30deg\) \(moving until frame 6\)/.test(l))).toBe(true);
    expect(explainAt(tint("palette tint blue"), 4)).toContain("palette: tint #0000ff\n");
    expect(explainAt(compileOk(scene("rect 1 1")), 4)).not.toContain("palette:");
  });
  it("is motion, when it takes some time", () => {
    expect([tint("palette tint blue at 5f"), tint("palette tint blue over 2f at 5f"), tint("palette moss blue", "rect 1 1:\n    fill white -> tint over 3f"), tint("palette moss blue", "rect 1 1:\n    fill red\n    fill blue at 3f")].map(hasMotion)).toEqual([false, true, true, false]);
  });
  it("is quick, with many names, many scenes and much that follows", () => {
    const names = Array.from({ length: 200 }, (_, i) => `c${i} ${i === 0 ? "red" : `mix(c${i - 1}, blue, 10%)`}`).reverse().join(", ");
    const scenes = Array.from({ length: 60 }, (_, s) => `scene s${s} for 1s:\n  palette every 1f:\n    c0 blue\n    c0 white\n${Array.from({ length: 50 }, (_, i) => `  rect 1 1:\n    fill c${(i * 7) % 60}\n`).join("")}`).join("");
    const began = performance.now();
    const tl = compileOk(`${head}palette ${names}\n${scenes}`);
    expect(performance.now() - began).toBeLessThan(1500);
    expect(paintOf(frameRecipe(tl, 1), "s0/1")).toEqual(WHITE);
  });
});

describe("lines of the studies", () => {
  /** The first colour of what a layer is painted with, as eight bits a channel. */
  const bits = (tl: Timeline, id: string, f: number): number[] => paintOf(frameRecipe(tl, f), id).map((v) => Math.round(v * 255));
  const of = (hex: string): number[] => [...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), 255];

  it("gives the thing a new colour each time it turns, and the background a moment before", () => {
    const tl = compileOk(`project "cards" 1080x1920 @60
palette ink #15171d, coral #ff5b37, moss #3f9161, plum #7a4fd0, sea #1f7fc4, sand #e5a83b
palette tint coral, wash coral
mark tall at 3.65s
mark wide at 6.23s
scene all for 8.6s:
  bg linear(white, #dfe3ee, 90deg)
  palette every 32f times 1 at tall+36f:
    tint moss
    tint plum
    tint sea
    tint sand
  palette over 14f every 32f times 1 at tall+31f:
    wash moss
    wash plum
    wash sea
    wash sand
  palette wash white over 16f at wide+36f
  ellipse 300 300:  #wall
    fill mix(tint, ink, 35%)
  ellipse 300 300:  #face
    fill tint
  rect 640 640:  #card
    fill linear(white 0%, white 30%, wash 100%, 90deg)
`);
    const [coral, moss, plum, sea, sand] = ["#ff5b37", "#3f9161", "#7a4fd0", "#1f7fc4", "#e5a83b"].map(of);
    expect([0, 254, 255, 286, 287, 319, 351, 515].map((f) => bits(tl, "face", f))).toEqual([coral, coral, moss, moss, plum, sea, sand, sand]);
    // Its wall is always the darker one of the same colour.
    const ink = of("#15171d").map((v) => v / 255) as RGBA;
    for (const [f, face] of [[0, coral], [255, moss], [351, sand]] as const) {
      expect(bits(tl, "wall", f)).toEqual(mixColor(face!.map((v) => v / 255) as RGBA, ink, 0.35).map((v) => Math.round(v * 255)));
    }
    const wash = (f: number): number[] => (drawn(tl, f, "card").fill as Gradient).stops[2]!.color.map((v) => Math.round(v * 255));
    expect([0, 250, 264, 282, 296, 328, 360, 409].map(wash)).toEqual([coral, coral, moss, moss, plum, sea, sand, sand]);
    expect(wash(257)).not.toEqual(coral);
    expect(wash(426)).toEqual([255, 255, 255, 255]);
    expect((drawn(tl, 300, "card").fill as Gradient).stops.map((s) => s.at)).toEqual([0, 0.3, 1]);
  });
  it("cuts from palette to palette on the beat, and the figure changes places with its edge", () => {
    const tl = compileOk(`project "pop" 1920x1080 @60
palette back #00b6e8, pale #83def5, figure #12131a, edge white
tempo 120
scene rings for 1bar:
  bg back
  palette every 0.5b:
    back #00b6e8, pale #83def5, figure #12131a, edge white
    back #ec2a8b, pale #ff8cc4
    back #ff7d1a, pale #ffbf7a
    back #9ad21f, pale #dcf78f, figure white, edge #12131a
  ellipse 40 40:  #cat
    fill figure
    stroke edge 10px
scene shout for 1bar:
  bg back
  palette every 1b:
    back #ff7d1a, pale #ffd21a, figure #12131a, edge white
    back #7a4fd0, pale #b99bf5, figure white, edge #12131a
  rect 4 4:  #star
    fill pale
`);
    expect([0, 14, 15, 30, 45, 59, 60, 75].map((f) => bits(tl, "rings/bg1", f))).toEqual(["#00b6e8", "#00b6e8", "#ec2a8b", "#ff7d1a", "#9ad21f", "#9ad21f", "#00b6e8", "#ec2a8b"].map(of));
    const cat = (f: number): number[][] => [drawn(tl, f, "cat").fill as Extract<Paint<RGBA>, { kind: "solid" }>, drawn(tl, f, "cat").stroke!].map(({ color }) => color.map((v) => Math.round(v * 255)));
    // A name that a line of the row leaves out keeps the colour it has.
    for (const f of [0, 15, 30, 60]) expect(cat(f)).toEqual([of("#12131a"), of("#ffffff")]);
    for (const f of [45, 59]) expect(cat(f)).toEqual([of("#ffffff"), of("#12131a")]);
    expect([120, 149, 150, 180].map((f) => bits(tl, "star", f))).toEqual(["#ffd21a", "#ffd21a", "#b99bf5", "#ffd21a"].map(of));
  });
  it("shades a figure from a light that is up and to the left, and lets a pool of light change its colour", () => {
    const pear = fillOf("radial(white 0%, #d8d8d8 30%, #4a4a4a 78%, black 100%, x=36%, y=62%, r=78%)");
    expect([pear.values, pear.stops.map((s) => s.at)]).toEqual([{ x: 0.36, y: 0.62, r: 0.78 }, [0, 0.3, 0.78, 1]]);
    const tl = compileOk(`project "type" 1920x1080 @60
palette paper #f4f1ea, signal #ff4b2b
scene pool for 3s:
  ellipse 3600 3600:  #pool
    fill radial(paper 0%, paper 55%, alpha(paper, 0%) 100%) -> radial(signal 0%, signal 55%, alpha(signal, 0%) 100%) ease soft over 40f at 60f
    scale 100% -> 0% ease pro over 100f at 20f
`);
    const stops = (f: number): number[][] => (drawn(tl, f, "pool").fill as Gradient).stops.map((s) => s.color.map((v) => Math.round(v * 255)));
    const clear = (hex: string): number[] => [...of(hex).slice(0, 3), 0];
    expect(stops(60)).toEqual([of("#f4f1ea"), of("#f4f1ea"), clear("#f4f1ea")]);
    expect(stops(100)).toEqual([of("#ff4b2b"), of("#ff4b2b"), clear("#ff4b2b")]);
    // It is as clear at its edge on the way as at both ends.
    expect(stops(80)[2]![3]).toBe(0);
  });
});
