import { describe, expect, it } from "vitest";
import { explainAt } from "../explain.js";
import { format } from "../fmt.js";
import { HEAD, codesOf, compileOk, inputOf, layer, scene, strokeOf } from "../testing.js";
import type { Layer, Timeline } from "../timeline/ir.js";
import { frameRecipe, type DrawLayer } from "../timeline/recipe.js";
import { compile } from "./compile.js";

const RED = [1, 0, 0, 1] as const;
const with_ = (header: string, ...props: string[]): string => scene([`${header}${props.length === 0 ? "" : ":"}  #x`, ...props.map((p) => `  ${p}`)].join("\n"));
const made = (header: string, ...props: string[]): Layer => layer(compileOk(with_(header, ...props)), "x");
const saidOf = (...props: string[]): string => compile(inputOf(with_("rect 40 20", ...props))).diagnostics.map((d) => `${d.code} ${d.line}:${d.col} ${d.message}`).join("\n");
const drawn = (tl: Timeline, id: string, frame: number): DrawLayer => {
  const found = frameRecipe(tl, frame).picture.layers.find((l) => l.id === id);
  if (found === undefined) throw new Error(`"${id}" is not drawn on frame ${frame}`);
  return found;
};

describe("cap, join and taper", () => {
  it("say how a line ends, turns and thins out", () => {
    expect(made("path \"M 0 0 L 9 9\"", "stroke red 4px", "cap round", "join round", "taper 10% 35%", "dash 6px 3px").stroke)
      .toEqual(strokeOf([...RED], 4, { cap: "round", join: "round", taper: [0.1, 0.35], dash: [6, 3] }));
    // In any order, and also before the stroke.
    expect(made("rect 4 4", "taper 0% 50%", "cap square", "stroke red 4px").stroke).toEqual(strokeOf([...RED], 4, { cap: "square", taper: [0, 0.5] }));
    expect(made("rect 4 4", "stroke red 4px").stroke).toEqual(strokeOf([...RED], 4));
  });

  it("take one share for both ends", () => expect(made("line 0 0 9 9", "stroke red 4px", "taper 30%").stroke!.taper).toEqual([0.3, 0.3]));
  it("is no taper when neither end has one", () => expect(made("line 0 0 9 9", "stroke red 4px", "taper 0% 0%").stroke!.taper).toBeNull());
  it("go on without a stroke, and change nothing", () => expect(made("rect 4 4", "cap round", "taper 30%", "join round").stroke).toBeNull());

  it("hold for a stroke that changes", () => {
    const l = made("rect 4 4", "stroke red 1px -> red 9px over 5f", "cap round", "taper 20%");
    expect(l.stroke).toEqual(strokeOf([...RED], 1, { cap: "round", taper: [0.2, 0.2] }));
    expect(l.tracks.strokeWidth!.keys.map((k) => k.v)).toEqual([1, 9]);
  });

  it("are round on the letters of a text, unless they are said", () => {
    expect(made('text "ab"', "stroke red 4px").stroke).toEqual(strokeOf([...RED], 4, { cap: "round", join: "round" }));
    expect(made('text "ab"', "stroke red 4px", "join miter", "taper 20%", "dash 3px 2px").stroke).toEqual(strokeOf([...RED], 4, { cap: "round", join: "miter", taper: [0.2, 0.2], dash: [3, 2] }));
  });

  it("are those of the whole text for its marked words", () => {
    const tl = compileOk(with_('text "a *b* c"', "stroke red 4px", "join miter", "taper 20%", "em:", "  stroke white 6px"));
    const pieces = tl.layers.filter((l) => l.of === "x");
    expect(pieces.map((l) => [l.words, l.stroke!.width, l.stroke!.join, l.stroke!.taper])).toEqual([["a", 4, "miter", [0.2, 0.2]], ["b", 6, "miter", [0.2, 0.2]], ["c", 4, "miter", [0.2, 0.2]]]);
  });

  it.each([
    ["cap sharp", "E209"], ["cap 3px", "E204"], ["join bevel", "E209"], ["join", "E110"], ["taper 120%", "E209"], ["taper -5% 0%", "E209"], ["taper 10% 20% 30%", "E110"],
    ["taper 10px", "E204"], ["cap round -> butt", "E212"], ["taper 0% 0% -> 50% 50% over 5f", "E212"], ["taper 10% at 5f", "E212"],
  ])("report %s", (line, code) => expect(saidOf("stroke red 4px", line)).toMatch(new RegExp(`^${code} 5:[^\\n]+$`)));
  it("say which words there are", () => {
    expect(saidOf("cap rounded")).toBe('E209 4:9 "cap" is one of: round, butt, square; "rounded" is not');
    expect(saidOf("cap round", "cap butt")).toMatch(/^E305 5:/);
  });
  it.each(["group", "panel 40 40", "image pic"])("are not for a %s", (header) => {
    for (const line of ["cap round", "join round", "taper 10%", "wobble 3px"]) expect(codesOf(`${with_(header, line)}image pic = "a.png"\n`).filter((c) => !c.startsWith("W"))).toEqual(["E212 4:5"]);
  });
});

describe("wobble", () => {
  it("has bends 120 px long and stands still, unless it is said", () => {
    expect(made("rect 40 20", "wobble 7px").wobble).toEqual({ amount: 7, size: 120, every: 0, seed: expect.any(Number) });
    expect(made("rect 40 20", "wobble 16px 140px every 6f").wobble).toMatchObject({ amount: 16, size: 140, every: 6 });
    expect(made("rect 40 20", "wobble 16px every 200ms").wobble).toMatchObject({ amount: 16, size: 120, every: 2 });
    expect(made("rect 40 20", "wobble (2 * 4px) every (1f + 2f)").wobble).toMatchObject({ amount: 8, every: 3 });
    expect(made("rect 40 20").wobble).toBeNull();
    // Nothing that bends by nothing has to be drawn again and again.
    expect(made("rect 40 20", "wobble 0px every 6f").wobble).toBeNull();
  });

  it("is another drawing for another element, and the same one again tomorrow", () => {
    const seeds = (text: string): number[] => compileOk(text).layers.map((l) => l.wobble!.seed);
    const two = scene("ellipse 40 40:  #a\n  wobble 4px\nellipse 40 40:  #b\n  wobble 4px");
    const [a, b] = seeds(two);
    expect(a).not.toBe(b);
    expect(seeds(two)).toEqual([a, b]);
    // An element that is moved in the script keeps its drawing.
    expect(seeds(scene("ellipse 40 40:  #b\n  wobble 4px\nellipse 40 40:  #a\n  wobble 4px"))).toEqual([b, a]);
    expect(seeds(`${two}seed 2\n`)).not.toContain(a);
    const copies = compileOk(scene("repeat 3:  #c\n  ellipse 40 40:\n    wobble 4px")).layers.filter((l) => l.wobble !== null);
    expect(new Set(copies.map((l) => l.wobble!.seed)).size).toBe(3);
  });

  it("is of the letters of a text, in each of its pieces the same", () => {
    const tl = compileOk(with_('text "a *b* c"', "wobble 4px", "em:", "  color red"));
    expect(layer(tl, "x").wobble).toBeNull();
    const pieces = tl.layers.filter((l) => l.of === "x");
    expect(pieces).toHaveLength(3);
    // One field for all of them, so that a word bends as it would in the whole.
    expect(new Set(pieces.map((l) => JSON.stringify(l.wobble))).size).toBe(1);
    expect(pieces[0]!.wobble).toMatchObject({ amount: 4, size: 120 });
  });

  it.each([
    ["wobble", "E110"], ["wobble -3px", "E209"], ["wobble 3px 0px", "E209"], ["wobble 3px 40px 5px", "E110"], ["wobble 10%", "E204"], ["wobble red", "E204"],
    ["wobble 3px every", "E110"], ["wobble 3px every 0f", "E303"], ["wobble 3px every 2f every 3f", "E110"], ["wobble 3px -> 8px over 5f", "E212"], ["wobble 3px at 5f", "E212"], ["wobble 3px loop", "E110"],
  ])("reports %s", (line, code) => expect(saidOf(line)).toMatch(new RegExp(`^${code} 4:[^\\n]+$`)));
  it("says that it is there once", () => expect(saidOf("wobble 3px", "wobble 4px")).toMatch(/^E305 5:/));

  it("is drawn anew after its time, counted from the start of the scene, and comes back to its first drawing", () => {
    const tl = compileOk(`${HEAD}\nscene a for 5f:\n  rect 4 4\nscene b for 10s:\n  rect 40 20 at 1f:  #x\n    wobble 4px every 2f\n  rect 40 20:  #y\n    wobble 4px`);
    const seeds = Array.from({ length: 34 }, (_, i) => drawn(tl, "x", 6 + i).wobble!);
    expect(seeds[0]).toEqual({ amount: 4, size: 120, seed: expect.any(Number) });
    const drawings = seeds.map((w) => w.seed);
    // The scene starts on frame 5, so frame 6 is the second of the first drawing.
    expect([drawings[1] === drawings[0], drawings[1] === drawings[2], drawings[2] === drawings[3]]).toEqual([false, true, false]);
    const turns = drawings.filter((_, i) => i % 2 === 0);
    expect(new Set(turns.slice(0, 8)).size).toBe(8);
    expect(turns.slice(8, 16)).toEqual(turns.slice(0, 8));
    // What is not drawn again is the same drawing on every frame.
    expect(new Set([6, 17, 60].map((f) => drawn(tl, "y", f).wobble!.seed)).size).toBe(1);
  });

  it("stands as still as its element does", () => {
    const tl = compileOk(with_("rect 40 20", "wobble 4px every 1f", "step 2fps"));
    const drawings = Array.from({ length: 10 }, (_, f) => drawn(tl, "x", f).wobble!.seed);
    expect(new Set(drawings).size).toBe(2);
  });

  it("is not there for what has none", () => {
    expect(drawn(compileOk(with_("rect 40 20")), "x", 0).wobble).toBeNull();
  });

  it("makes an element reach farther, so that what it runs into is drawn in the right order", () => {
    // It has to be known to the ordering like a stroke; the box stays what it was.
    const { width, height } = drawn(compileOk(with_("rect 40 20", "wobble 9px")), "x", 0);
    expect([width, height]).toEqual([40, 20]);
  });
});

describe("a line, written and explained", () => {
  const tidy = (...props: string[]): string[] => format(with_("path \"M 0 0 L 90 0\"", ...props), "t.vs").split("\n").slice(3, -1).map((l) => l.trim());

  it("has one form", () => {
    expect(tidy("taper .1 .35", "cap  round", "join miter", "wobble 16 140   every 6f", "wobble 7")).toEqual(["taper 10% 35%", "cap round", "join miter", "wobble 16px 140px every 6f", "wobble 7px"]);
    expect(tidy("wobble (2*3px) every (1f+2f)  #w  # as by hand")).toEqual(["wobble (2 * 3px) every (1f + 2f)  #w  # as by hand"]);
  });

  it("is told with all that was said of it", () => {
    const tl = compileOk(with_("path \"M 0 0 L 90 0\"", "stroke red 4px", "cap round", "join round", "taper 10% 35%", "wobble 16px 140px every 6f"));
    expect(explainAt(tl, 0)).toContain("stroke #ff0000 4px cap round join round taper 10% 35%, wobble 16px 140px every 6f");
    // What is as it always is need not be said.
    expect(explainAt(compileOk(with_("rect 9 9", "stroke red 4px", "wobble 3px")), 0)).toMatch(/stroke #ff0000 4px, wobble 3px 120px\n/);
    expect(explainAt(compileOk(with_('text "ab"', "stroke red 4px")), 0)).not.toContain("cap");
  });
});
