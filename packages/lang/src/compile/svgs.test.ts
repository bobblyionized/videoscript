import { describe, expect, it } from "vitest";
import { explainAt } from "../explain.js";
import { format } from "../fmt.js";
import { boxOf, codesOf, compileOk, HEAD, inputOf, layer, middleOf, opacityOf } from "../testing.js";
import type { Layer, ShapeSpec, Timeline } from "../timeline/ir.js";
import { collectRefs, compile } from "./compile.js";
import { parse } from "../syntax/parser.js";

type Path = Extract<ShapeSpec, { kind: "path" }>;

/** Two parts, one that is filled and one that is a line, in a frame twice as wide as high. */
const LOGO = '<svg viewBox="0 0 100 50"><rect width="20" height="10" fill="red"/><path fill="none" stroke="#00f" stroke-width="2" d="M 60 40 h 20"/></svg>';
const textOf = (...body: string[]): string => `${HEAD}\nsvg logo = "logo.svg"\nscene a for 1s:\n${body.map((line) => `  ${line}\n`).join("")}`;
const withDrawing = (svg: string, ...body: string[]): Timeline => compileOk(textOf(...body), { drawings: { "logo.svg": svg } });
const logo = (...body: string[]): Timeline => withDrawing(LOGO, ...body);
const saidOf = (svg: string | null, ...body: string[]): string[] =>
  compile(inputOf(textOf(...(body.length === 0 ? ["svg logo"] : body)), svg === null ? {} : { drawings: { "logo.svg": svg } })).diagnostics.map((d) => `${d.code} ${d.line}:${d.col} ${d.message}`);
const partsOf = (tl: Timeline, id: string): Layer[] => tl.layers.filter((l) => l.of === id);
const RED = [1, 0, 0, 1];
const BLUE = [0, 0, 1, 1];
const WHITE = [1, 1, 1, 1];

describe("svg", () => {
  it("puts a drawing in place, part by part", () => {
    const tl = logo("svg logo 200px:  #l", "  pos 50% 50%");
    expect(tl.layers.filter((l) => l.parent === "l").map((l) => l.id)).toEqual(["l.1", "l.2"]);
    // Twice as large, the middle of the viewBox at the middle of the frame.
    expect(boxOf(tl, "l.1", 0)).toMatchObject({ x: -50, y: 0, w: 40, h: 20 });
    expect(boxOf(tl, "l.2", 0)).toMatchObject({ x: 70, y: 80, w: 40, h: 0 });
    expect(partsOf(tl, "l").map((l) => l.kind)).toEqual(["shape", "shape"]);
    expect(layer(tl, "l.1")).toMatchObject({ fill: { kind: "solid", color: RED }, stroke: null });
    expect(layer(tl, "l.2")).toMatchObject({ fill: null, stroke: { color: BLUE, width: 4, cap: "butt", join: "miter", dash: null, taper: null } });
    expect(layer(tl, "l")).toMatchObject({ kind: "group", shape: null, fill: null, stroke: null });
    // Where a part lies in the whole decides how it falls on the pixels, and how it bends.
    expect((layer(tl, "l.1").shape as Path).at).toEqual({ x: 0, y: 0 });
    expect((layer(tl, "l.2").shape as Path).at).toEqual({ x: 120, y: 80 });
  });

  it("is as large as it says in the file, without a width", () => {
    const tl = logo("svg logo  #l");
    expect([boxOf(tl, "l.1", 0), layer(tl, "l.2").stroke!.width]).toEqual([{ x: 0, y: 25, w: 20, h: 10 }, 2]);
  });

  it("is one thing: it is placed by its point, takes its room in a layout, and moves and fades as a whole", () => {
    const tl = logo("row gap 10px:", "  svg logo 200  #l", "  rect 20 20  #r");
    expect(boxOf(tl, "r", 0).x - boxOf(tl, "l.1", 0).x).toBe(210);
    const held = logo("svg logo:  #l", "  anchor 0% 0%", "  pos 10px 20px", "  opacity 50%", "  scale 200%");
    expect(boxOf(held, "l.1", 0)).toMatchObject({ x: 10, y: 20, w: 40, h: 20 });
    expect(opacityOf(held, "l.1", 0)).toBe(0.5);
    expect(boxOf(logo("svg logo:  #l", "  pin bottom right 5px"), "l.1", 0)).toMatchObject({ x: -5, y: 45 });
  });

  it("gives its parts what is written on it: a fill to those that have one, a stroke to those that have one, and how lines are drawn to all", () => {
    const tl = logo("svg logo:  #l", "  fill white", "  stroke red 6px", "  cap round", "  trim 0% 0% -> 0% 100% over 5f", "  wobble 2px");
    const [filled, line] = partsOf(tl, "l") as [Layer, Layer];
    expect([filled.fill, filled.stroke, line.fill]).toEqual([{ kind: "solid", color: WHITE }, null, null]);
    expect(line.stroke).toMatchObject({ color: RED, width: 6, cap: "round", join: "miter" });
    for (const part of [filled, line]) expect([part.tracks.trimEnd!.keys.map((k) => k.v), part.wobble!.amount]).toEqual([[0, 1], 2]);
    // They bend as one drawing.
    expect(filled.wobble).toEqual(line.wobble);
    expect([layer(tl, "l").wobble, layer(tl, "l").tracks.trimEnd]).toEqual([null, undefined]);
  });

  it("draws the lines of a drawing that has only fills, or whose fills are taken away, and fills one that has only lines", () => {
    // What was only filled would not be seen at all.
    const outlined = logo("svg logo:  #l", "  fill none", "  stroke white 3px").layers.filter((l) => l.of === "l");
    expect(outlined.map((l) => [l.fill, l.stroke?.width ?? null])).toEqual([[null, 3], [null, 3]]);
    expect(partsOf(logo("svg logo:  #l", "  fill none"), "l").map((l) => [l.fill, l.stroke?.width ?? null])).toEqual([[null, null], [null, 2]]);
    const solid = '<svg viewBox="0 0 10 10"><rect width="4" height="4"/><circle r="2" cx="7" cy="7"/></svg>';
    expect(partsOf(withDrawing(solid, "svg logo:  #l", "  fill none", "  stroke white 3px"), "l").map((l) => [l.fill, l.stroke!.width])).toEqual([[null, 3], [null, 3]]);
    const lines = '<svg viewBox="0 0 10 10" fill="none" stroke="black"><rect width="4" height="4"/></svg>';
    expect(partsOf(withDrawing(lines, "svg logo:  #l", "  fill red"), "l").map((l) => [l.fill, l.stroke!.color])).toEqual([[{ kind: "solid", color: RED }, [0, 0, 0, 1]]]);
  });

  it("changes its colours, and lays a gradient over the whole of it", () => {
    const tl = logo("svg logo 200:  #l", "  fill linear(red, blue, 0deg)", "  stroke white 2px -> red 8px over 5f");
    // From the corner of the part to the box of the drawing.
    expect(layer(tl, "l.1").paintBox).toEqual({ x: 0, y: 0, w: 200, h: 100 });
    const line = layer(tl, "l.2");
    expect([line.colors.stroke!.keys.map((k) => k.c), line.tracks.strokeWidth!.keys.map((k) => k.v)]).toEqual([[WHITE, RED], [2, 8]]);
    expect([layer(tl, "l.1").colors, layer(tl, "l.1").tracks]).toEqual([{}, {}]);
  });

  it("keeps the holes, the dashes and the opacity that the file says", () => {
    const svg = '<svg viewBox="0 0 20 20"><path fill-rule="evenodd" opacity=".5" d="M0 0H10V10H0Z M2 2H8V8H2Z"/><path d="M0 15H20" stroke="red" stroke-dasharray="3 1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const tl = withDrawing(svg, "svg logo 40:  #l", "  opacity 50%");
    expect((layer(tl, "l.1").shape as Path).evenodd).toBe(true);
    expect([opacityOf(tl, "l.1", 0), opacityOf(tl, "l.2", 0)]).toEqual([0.25, 0.5]);
    expect(layer(tl, "l.2").stroke).toMatchObject({ dash: [6, 2], cap: "round", join: "round" });
    const own = withDrawing(svg, "svg logo 40:  #l", "  dash 5px 5px", "  cap butt");
    expect(layer(own, "l.2").stroke).toMatchObject({ dash: [5, 5], cap: "butt", join: "round" });
    // A stroke says its colour and its width, and no more than that is another one.
    const recoloured = withDrawing(svg, "svg logo 40:  #l", "  stroke white 8px", "  join miter");
    expect(layer(recoloured, "l.2").stroke).toMatchObject({ color: WHITE, width: 8, dash: [6, 2], cap: "round", join: "miter" });
    const changing = withDrawing(svg, "svg logo 40:  #l", "  stroke white 0px -> white 8px over 3f");
    expect(layer(changing, "l.2").stroke).toMatchObject({ dash: [6, 2], cap: "round", join: "round" });
  });

  it("goes round a part of it, and round all that is drawn", () => {
    const tl = logo("svg logo 200  #l", "rect around l.1 5px  #one", "rect around l 0px  #all");
    expect(boxOf(tl, "one", 0)).toMatchObject({ x: -55, y: -5, w: 50, h: 30 });
    expect(boxOf(tl, "all", 0)).toMatchObject({ x: -50, y: 0, w: 160, h: 80 });
    expect(saidOf(LOGO, "svg logo  #l", "rect around l.3 5px")).toEqual(['E201 5:15 there is no part 3 in "l": the drawing has 2 parts']);
  });

  it("is there as often as it is written, and in loops and parts", () => {
    const tl = logo("repeat 3:  #r", "  svg logo ($i * 100 + 100):  #l", "    pos ($i * 10px) 0px");
    expect(["r.1.l.1", "r.3.l.2"].map((id) => boxOf(tl, id, 0).w)).toEqual([20, 60]);
    expect(middleOf(tl, "r.2.l.1", 0)[0] - middleOf(tl, "r.1.l.1", 0)[0]).toBeCloseTo(10 - 40);
    const parts = compileOk(`${HEAD}\nsvg logo = "logo.svg"\ndef mark(which):\n  svg which  #s\nscene a for 1s:\n  use mark(logo)  #m\n`, { drawings: { "logo.svg": LOGO } });
    expect(partsOf(parts, "m.s")).toHaveLength(2);
  });

  it("is stopped when its parts come to more layers than a piece can have", () => {
    const many = `<svg viewBox="0 0 9 9">${'<rect width="5" height="5"/>'.repeat(300)}</svg>`;
    const message = expect.stringMatching(/^E209 5:5 .*20,000 layers.*300 parts/);
    expect(saidOf(many, "repeat 60:", "  svg logo")).toEqual([]);
    expect(saidOf(many, "repeat 90:", "  svg logo")).toEqual([message]);
    expect(saidOf(many, "repeat 90:", "  svg logo", "repeat 90:", "  svg logo")).toEqual([message]);
  });
});

describe("the file of an svg", () => {
  it.each(["", "<svg", "<html></html>", `<svg>${"<g>".repeat(40)}${"</g>".repeat(40)}</svg>`])("does not fall over %#", (text) => {
    expect(saidOf(text)).toEqual([expect.stringMatching(/^E217 2:12 "logo\.svg" cannot be drawn: /)]);
  });
  it("is a placeholder when it is missing, as large as the drawing would be", () => {
    expect(saidOf(null)).toEqual(['W405 2:12 the file "logo.svg" was not found: the drawing "logo" is drawn as a placeholder']);
    const tl = compileOk(textOf("svg logo 60:  #l", "  fill red -> blue", "  trim 0% 50%", "  wobble 3px"));
    expect(layer(tl, "l")).toMatchObject({ kind: "image", source: "missing:logo", shape: null, fill: null, stroke: null, wobble: null, colors: {} });
    expect(boxOf(tl, "l", 0)).toEqual({ x: 20, y: 20, w: 60, h: 60 });
    expect(tl.sources["missing:logo"]).toMatchObject({ kind: "image", path: "logo.svg" });
  });
  it("names what is left out, once", () => {
    const svg = '<svg viewBox="0 0 9 9"><rect width="9" height="9"/><text>a</text><text>b</text><image/></svg>';
    expect(saidOf(svg, "svg logo", "svg logo")).toEqual(['W410 2:12 "logo.svg" has text and images in it, which are left out: only outlines are drawn']);
  });
  it("says when parts show through each other that the file fades as one", () => {
    const svg = '<svg viewBox="0 0 9 9"><g opacity=".5"><rect width="6" height="6"/><rect x="3" width="6" height="6"/></g></svg>';
    expect(saidOf(svg, "svg logo")).toEqual(['W410 2:12 "logo.svg" fades a group as one, and here each part of it fades by itself: where they lie over each other the lower one shows through. Join them in the file, or give them solid colours']);
  });
  it("is not taken from the network, and is named when nothing uses it", () => {
    expect(codesOf(textOf("svg logo").replace("logo.svg", "//a.b/logo.svg"))).toEqual(["E213 2:12"]);
    expect(saidOf(LOGO, "rect 5 5")).toEqual(['W401 2:5 "logo" is never used']);
  });
  it("is named among the drawings of a script, not among the media", () => {
    const { ast } = parse(`${HEAD}\nsvg a = "a.svg"\nimage b = "b.png"\nsvg c = "a.svg"\n`, "t.vs");
    expect(collectRefs(ast)).toMatchObject({ sources: ["b.png"], drawings: ["a.svg"] });
  });
});

describe("the lines of an svg", () => {
  it.each<[string, string[], RegExp]>([
    ["an unknown name", ["svg lgoo"], /^E201 4:7 unknown drawing "lgoo": a drawing is declared at the top level, as svg lgoo = "drawing\.svg"/],
    ["no name", ["svg"], /^E110 4:6 /], ["a path in place of a name", ['svg "logo.svg"'], /^E110 4:7 .*svg NAME = "logo\.svg"/],
    ["a width below nothing", ["svg logo -5"], /^E209 4:12 /], ["two numbers", ["svg logo 5 6"], /^E110 4:14 /],
    ["a declaration in a scene", ['svg x = "x.svg"'], /^E110 4:3 a drawing is declared at the top level/], ["a size", ["svg logo:", "  size 5px 5px"], /^E212 5:5 /],
  ])("reports %s", (_, body, message) => expect(saidOf(LOGO, ...body).find((d) => d.startsWith("E"))).toMatch(message));
  it("declares a name once", () => {
    const text = textOf("svg logo").replace("scene a", 'svg logo = "b.svg"\nscene a');
    expect(compile(inputOf(text, { drawings: { "logo.svg": LOGO } })).diagnostics.map((d) => `${d.line}:${d.col} ${d.message}`)).toEqual(['3:5 the drawing "logo" is already defined on line 2']);
  });
  it("is written in one form", () => {
    const written = format(`${HEAD}\nsvg   logo="logo.svg"  # ours\nscene a for 1s:\n  svg   logo   200px   at 5f :  #l\n      trim 0 .5\n`, "t.vs").split("\n").slice(1, -1);
    expect(written).toEqual(['svg logo = "logo.svg"  # ours', "scene a for 1s:", "  svg logo 200px at 5f:  #l", "    trim 0% 50%"]);
  });
  it("is told of once", () => {
    const told = explainAt(logo("svg logo 200:  #l", "  trim 0% 50%"), 0);
    expect(told).toContain("  #l  svg logo 200x100 in 2 parts  t.vs:4\n    trim 0% 50%, fill #ff0000, stroke #0000ff 4px\n");
    expect(told).not.toContain("l.1");
  });
  it("is told of as long as nothing of it is seen, and with how far it is uncovered", () => {
    const tl = logo("svg logo:  #l", "  in wipe 4f ease linear");
    expect(explainAt(tl, 0)).toMatch(/groups:\n  #l  svg logo 100x50 in 2 parts, of which nothing is seen  t\.vs:4\n(    .*\n)*    in wipe, from frame 0 to 4, on now: an edge that goes to the right uncovers it\n/);
    expect(explainAt(tl, 3)).toContain("  #l  svg logo 100x50 in 2 parts  t.vs:4\n    uncovered as far as 75% (moving until frame 4), fill #ff0000, stroke #0000ff 2px\n");
    expect(explainAt(tl, 0) + explainAt(tl, 3)).not.toMatch(/NaN|undefined/);
  });
});
