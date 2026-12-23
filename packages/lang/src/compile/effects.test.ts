import { describe, expect, test } from "vitest";
import { applyFixes } from "../fix.js";
import { format, formatUnchecked } from "../fmt.js";
import type { ElementKind } from "../syntax/ast.js";
import { codesOf, compileOk, inputOf } from "../testing.js";
import { mixColor } from "../timeline/color.js";
import type { EffectKind, Layer, RGBA, Timeline } from "../timeline/ir.js";
import type { EffectDraw } from "../timeline/picture.js";
import { frameRecipe, type DrawLayer } from "../timeline/recipe.js";
import { evalTrack } from "../timeline/tracks.js";
import { compile, type CompileInput } from "./compile.js";
import { EFFECTS, EFFECT_KINDS, neededBy, reachOfEffects, sidesOf } from "./effects.js";

/** A scene of 60 frames in a piece of 1000 x 800, with these lines in it. */
const scene = (...lines: string[]): string => ['project "t" 1000x800 @30', "scene s for 2s:", ...lines.map((line) => `  ${line}`), ""].join("\n");
const pieceOf = (...lines: string[]): Timeline => compileOk(scene(...lines));
const named = (tl: Timeline, id: string): Layer => tl.layers.find((layer) => layer.id === id)!;
/** The layer of a rect with these properties. */
const rect = (...props: string[]): Layer => named(pieceOf(`rect 100 100${props.length > 0 ? ":" : ""}  #a`, ...props.map((p) => `  ${p}`)), "a");
const diagnose = (text: string) => compile(inputOf(text)).diagnostics;
/** The code, the message and the correction of the only diagnostic. */
const only = (...lines: string[]): { code: string; message: string; fix?: string } => {
  const diagnostics = diagnose(scene(...lines));
  expect(diagnostics.map((d) => d.message)).toHaveLength(1);
  const [d] = diagnostics;
  return { code: d!.code, message: d!.message, ...(d!.suggestion === undefined ? {} : { fix: d!.suggestion }) };
};
const [BLACK, RED, BLUE]: [RGBA, RGBA, RGBA] = [[0, 0, 0, 1], [1, 0, 0, 1], [0, 0, 1, 1]];
const effect = (over: object): object => ({ tracks: {}, colors: [], colorTracks: {}, every: 0, seed: 0, from: 0, ...over });
/** The effects of the first layer that is drawn on a frame. */
const drawn = (tl: Timeline, frame: number): EffectDraw[] => frameRecipe(tl, frame).picture.layers[0]!.effects;
/** An effect that can be seen, of each kind. */
const SOME: Record<EffectKind, string> = {
  shadow: "black 9px 3px 0px", glow: "9px", gradientmap: "red, blue", duotone: "red blue", threshold: "50%", posterize: "4", invert: "100%", tint: "red 50%",
  halftone: "9px", pixelate: "9px", scramble: "4 9px", rgbsplit: "9px", zoomblur: "9%", displace: "9px 40px", grit: "100%", reflect: "9px 50%",
};
/** Those that have values with which they do nothing. The others change every colour, whatever they are given. */
const COMES_AND_GOES = EFFECT_KINDS.filter((kind) => EFFECTS[kind].nothing !== null);

describe("shadow", () => {
  test("is an effect with its colour, its blur and its offset", () => {
    expect(rect("shadow black 30px 4px 10px").effects).toEqual([effect({ kind: "shadow", values: [30, 4, 10], colors: [BLACK] })]);
    expect(rect("shadow none").effects).toEqual([]);
    expect(rect().effects).toEqual([]);
  });

  test("applies to everything that is drawn, a group as well", () => {
    for (const what of ["group", "panel 100 100", "ellipse 10 10", "line 0 0 10 10", 'text "a"']) {
      const tl = pieceOf(`${what}:  #a`, "  shadow black 30px 0px 10px");
      expect(named(tl, "a").effects, what).toEqual([effect({ kind: "shadow", values: [30, 0, 10], colors: [BLACK] })]);
    }
  });

  test("can change, all its numbers at once", () => {
    const [shadow] = rect("shadow black 10px 0px 5px -> black 50px 0px 25px ease linear over 20f").effects;
    expect(shadow).toMatchObject({ kind: "shadow", values: [10, 0, 5], from: 0 });
    // The X that stays is no track.
    expect(Object.keys(shadow!.tracks)).toEqual(["0", "2"]);
    expect([0, 10, 20, 50].map((f) => evalTrack(shadow!.tracks[0], f, 0))).toEqual([10, 30, 50, 50]);
    expect(evalTrack(shadow!.tracks[2], 10, 0)).toBe(15);
  });

  test("can be changed later by a second line, and not twice for the same time", () => {
    const [shadow, ...more] = rect("shadow black 10px 0px 5px", "shadow black 10px 0px 5px -> black 30px 0px 5px ease linear over 10f at 20f").effects;
    expect(more).toEqual([]);
    expect(shadow!.from).toBe(0);
    expect([19, 20, 25, 30].map((f) => evalTrack(shadow!.tracks[0], f, 0))).toEqual([10, 10, 20, 30]);
    expect(only("rect 1 1:", "  shadow black 1px 0px 0px", "  shadow black 2px 0px 0px").code).toBe("E305");
  });

  test("with one value and a time, it begins to act then", () => {
    expect(rect("shadow black 10px 0px 5px at 20f").effects).toEqual([effect({ kind: "shadow", values: [10, 0, 5], colors: [BLACK], from: 20 })]);
    // From the beginning is no time of its own.
    expect(rect("shadow black 10px 0px 5px at 0f").effects[0]!.from).toBe(0);
    const [shadow] = rect("shadow black 10px 0px 5px at 20f", "shadow black 10px 0px 5px -> black 40px 0px 5px ease linear over 10f at 30f").effects;
    expect(shadow).toMatchObject({ from: 20, values: [10, 0, 5] });
    expect([0, 20, 30, 40].map((f) => evalTrack(shadow!.tracks[0], f, 0))).toEqual([10, 10, 10, 40]);
  });

  test("counts its time from the piece's first frame, in any scene", () => {
    const tl = compileOk(['project "t" 100x100 @30', "scene a for 1s:", "  rect 1 1", "scene b for 1s:", "  rect 1 1:  #r", "    shadow black 1px 0px 0px at 10f", ""].join("\n"));
    expect(named(tl, "r").effects[0]!.from).toBe(40);
  });

  test("says what is wrong with it", () => {
    expect(only("rect 1 1:", "  shadow black -1px 0px 0px")).toMatchObject({ code: "E209", message: expect.stringContaining("the blur of a shadow cannot be negative") });
    expect(only("rect 1 1:", "  shadow 10px 4px 0px 0px")).toMatchObject({ code: "E204", message: expect.stringContaining("the colour of a shadow takes a colour") });
    expect(only("rect 1 1:", "  shadow 10px 0px 0px").code).toBe("E110");
    expect(only("rect 1 1:", "  shadow black 10px").code).toBe("E110");
    expect(only("rect 1 1:", "  shadow black 10px 0px 0px 4px").code).toBe("E110");
    expect(only("rect 1 1:", "  shadow none -> black 10px 0px 0px")).toMatchObject({ code: "E212", message: expect.stringContaining('write "shadow alpha(black, 0%) 0px 0px 0px" where there is none') });
    expect(only("rect 1 1:", "  shadow none", "  shadow black 10px 0px 0px").code).toBe("E305");
    expect(only("rect 1 1:", "  shadow none at 5f").code).toBe("E212");
  });
});

describe("glow", () => {
  test("takes a radius, and if it is told so a strength and a colour", () => {
    const glow = (line: string): object[] => rect(line).effects;
    expect(glow("glow 40px")).toEqual([effect({ kind: "glow", values: [40, 1] })]);
    expect(glow("glow 40px 60%")).toEqual([effect({ kind: "glow", values: [40, 0.6] })]);
    expect(glow("glow 40px black")).toEqual([effect({ kind: "glow", values: [40, 1], colors: [BLACK] })]);
    expect(glow("glow 40px #000")).toEqual([effect({ kind: "glow", values: [40, 1], colors: [BLACK] })]);
    expect(glow("glow 40px 60% black")).toEqual([effect({ kind: "glow", values: [40, 0.6], colors: [BLACK] })]);
    expect(glow("glow none")).toEqual([]);
  });

  test("finds its colour through a palette and a let", () => {
    const tl = compileOk(['project "t" 100x100 @30', "palette sun #ff0000", "let c = #00ff00", "let much = 50%", "scene s for 1s:", "  rect 1 1:  #a", "    glow 10px sun", "  rect 1 1:  #b", "    glow 10px much c", ""].join("\n"));
    expect([named(tl, "a"), named(tl, "b")].map((l) => [l.effects[0]!.values, l.effects[0]!.colors])).toEqual([[[10, 1], [[1, 0, 0, 1]]], [[10, 0.5], [[0, 1, 0, 1]]]]);
  });

  test("can change: what a step leaves out is what it is when nothing is written", () => {
    const [glow] = rect("glow 0px -> 60px ease linear over 10f -> 20px 200% ease linear over 10f").effects;
    expect(glow!.values).toEqual([0, 1]);
    expect([0, 5, 10, 20].map((f) => [evalTrack(glow!.tracks[0], f, 0), evalTrack(glow!.tracks[1], f, 0)])).toEqual([[0, 1], [30, 1], [60, 1], [20, 2]]);
  });

  test("says what is wrong with it", () => {
    expect(only("rect 1 1:", "  glow red")).toMatchObject({ code: "E204" });
    expect(only("rect 1 1:", "  glow -4px")).toMatchObject({ code: "E209", message: expect.stringContaining("the radius of a glow is between 0px and 500px") });
    expect(only("rect 1 1:", "  glow 501px").code).toBe("E209");
    expect(only("rect 1 1:", "  glow 40px -10%")).toMatchObject({ code: "E209", message: expect.stringContaining("the strength of a glow is between 0% and 1000%") });
    expect(only("rect 1 1:", "  glow 40px red 50%")).toMatchObject({ code: "E110", message: expect.stringContaining("R [STRENGTH] [COLOR]") });
    expect(only("rect 1 1:", "  glow 40px redd")).toMatchObject({ code: "E201", fix: "red" });
    expect(only("rect 1 1:", "  glo 40px")).toMatchObject({ code: "E202", fix: "glow" });
  });
});

describe("what changes about an effect", () => {
  const moved = (...lines: string[]): Timeline => pieceOf("rect 100 100:  #a", ...lines.map((line) => `  ${line}`));

  test("is its colour too, mixed as every other", () => {
    const tl = moved("shadow black 10px 0px 5px -> red 10px 0px 5px ease linear over 10f");
    const [shadow] = named(tl, "a").effects;
    expect(shadow).toMatchObject({ values: [10, 0, 5], tracks: {}, colors: [BLACK] });
    expect(shadow!.colorTracks[0]!.keys.map(({ f, c }) => [f, c])).toEqual([[0, BLACK], [10, RED]]);
    expect([0, 5, 10, 40].map((f) => drawn(tl, f)[0]!.colors)).toEqual([[BLACK], [mixColor(BLACK, RED, 0.5)], [RED], [RED]]);
    const glow = moved("glow 10px red -> 30px 50% blue ease linear over 10f");
    expect(drawn(glow, 5)).toMatchObject([{ kind: "glow", values: [20, 0.75], colors: [mixColor(RED, BLUE, 0.5)] }]);
  });

  test("holds, starts again and goes on in the next line, colour and numbers together", () => {
    const tl = moved("shadow black 4px 0px 0px -> red 8px 0px 0px ease linear over 4f -> hold 2f every 10f times 2", "shadow red 8px 0px 0px -> blue 0px 0px 0px ease linear over 4f at 30f");
    const at = (f: number) => [drawn(tl, f)[0]!.values[0], drawn(tl, f)[0]!.colors[0]];
    expect([0, 4, 6, 9, 10, 14, 29, 34].map(at)).toEqual([[4, BLACK], [8, RED], [8, RED], [8, RED], [4, BLACK], [8, RED], [8, RED], [0, BLUE]]);
  });

  test("can come from nothing and go to it", () => {
    expect(EFFECT_KINDS.filter((kind) => !COMES_AND_GOES.includes(kind))).toEqual(["gradientmap", "duotone", "threshold"]);
    for (const kind of COMES_AND_GOES) {
      const nothing = EFFECTS[kind].nothing!;
      const tl = moved(`${kind} ${nothing} -> ${SOME[kind]} ease linear over 10f -> hold 10f -> ${nothing} ease linear over 10f`);
      expect([0, 5, 15, 25, 30].map((f) => drawn(tl, f).map((e) => e.kind)), kind).toEqual([[], [kind], [kind], [kind], []]);
      for (const line of [`${kind} none -> ${SOME[kind]}`, `${kind} ${SOME[kind]} -> none`, `${kind} none at 5f`]) expect(only("rect 1 1:", `  ${line}`), line).toMatchObject({ code: "E212", message: expect.stringContaining(nothing) });
    }
  });

  test("follows the palette of the scene", () => {
    const tl = compileOk(['project "t" 100x100 @30', "palette sun red", "scene s for 1s:", "  palette sun blue at 10f", "  group:", "    shadow sun 4px 0px 0px", "    glow 10px alpha(sun, 50%)", "    rect 10 10", ""].join("\n"));
    expect([9, 10].map((f) => drawn(tl, f).map((e) => e.colors[0]))).toEqual([[RED, [1, 0, 0, 0.5]], [BLUE, [0, 0, 1, 0.5]]]);
  });

  test("goes along a smooth line where it is numbers and nothing else", () => {
    const [glow] = rect("glow 0px -> 40px 50% -> 10px smooth over 1s").effects;
    expect(Object.values(glow!.tracks).map((track) => track.curve !== undefined)).toEqual([true, true]);
    expect(only("rect 1 1:", "  glow 0px red -> 40px red smooth over 1s")).toMatchObject({ code: "E212", message: expect.stringContaining("a colour has neither") });
    expect(only("rect 1 1:", "  shadow black 0px 0px 0px -> black 4px 0px 0px smooth over 1s").code).toBe("E212");
  });

  test("is not the number of its colours, in a move and from line to line", () => {
    expect(only("rect 1 1:", "  glow 10px -> 40px blue")).toEqual({ code: "E215", message: 'a "glow" without a colour of its own cannot turn into one with a colour of its own: give both a colour, or neither' });
    expect(only("rect 1 1:", "  glow 10px", "  glow 40px red at 5f")).toEqual({ code: "E215", message: 'this is a "glow" with a colour of its own, and the one on line 4 is one without a colour of its own: give both a colour, or neither' });
  });

  test("is nothing that a wiggle could be added to", () => {
    for (const line of ["wiggle glow 3px every 1s", "sway shadow 3px every 1s"]) expect(only("rect 1 1:", `  ${line}`)).toMatchObject({ code: "E212", message: expect.stringContaining("is an effect") });
  });
});

describe("treatments and displacements", () => {
  const one = (line: string): object => {
    const { effects } = rect(line);
    expect(effects, line).toHaveLength(1);
    const { seed, ...rest } = effects[0]!;
    return rest;
  };
  const like = (over: object): object => {
    const { seed, ...rest } = effect(over) as { seed: number };
    return rest;
  };

  test("have the values that the engine draws them with, and what is left out is as the reference says", () => {
    expect(one("duotone red blue")).toEqual(like({ kind: "duotone", values: [], colors: [RED, BLUE] }));
    expect(one("threshold 40%")).toEqual(like({ kind: "threshold", values: [0.4], colors: [BLACK, [1, 1, 1, 1]] }));
    expect(one("threshold 40% red blue")).toEqual(like({ kind: "threshold", values: [0.4], colors: [RED, BLUE] }));
    expect(one("posterize 5")).toEqual(like({ kind: "posterize", values: [5] }));
    expect(one("invert 30%")).toEqual(like({ kind: "invert", values: [0.3] }));
    expect(one("tint red 30%")).toEqual(like({ kind: "tint", values: [0.3], colors: [RED] }));
    expect(one("halftone 12px")).toEqual(like({ kind: "halftone", values: [12, 45] }));
    expect(one("halftone 12px 32deg")).toEqual(like({ kind: "halftone", values: [12, 32] }));
    expect(one("pixelate 44px")).toEqual(like({ kind: "pixelate", values: [44] }));
    expect(one("rgbsplit 10px")).toEqual(like({ kind: "rgbsplit", values: [10, 0] }));
    expect(one("rgbsplit -10px 4px")).toEqual(like({ kind: "rgbsplit", values: [-10, 4] }));
    expect(one("zoomblur 30%")).toEqual(like({ kind: "zoomblur", values: [0.3] }));
    expect(one("displace 8px 40px")).toEqual(like({ kind: "displace", values: [8, 40] }));
    expect(one("grit 100%")).toEqual(like({ kind: "grit", values: [1, 0] }));
    expect(one("grit 60% 4px")).toEqual(like({ kind: "grit", values: [0.6, 4] }));
    // Two frames, and drawn again.
    expect(one("scramble 6 40px")).toEqual(like({ kind: "scramble", values: [6, 40], every: 2 }));
  });

  test("a map has a place for each of its colours: the first and the last at the ends, and the others evenly between those that say", () => {
    expect(one("gradientmap #000, #f00")).toEqual(like({ kind: "gradientmap", values: [0, 1], colors: [BLACK, RED] }));
    expect(one("gradientmap black, red 40%, blue, #fff")).toEqual(like({ kind: "gradientmap", values: [0, 0.4, 0.7, 1], colors: [BLACK, RED, BLUE, [1, 1, 1, 1]] }));
    expect(one("gradientmap black 20%, red 80%")).toEqual(like({ kind: "gradientmap", values: [0.2, 0.8], colors: [BLACK, RED] }));
    const tl = compileOk(['project "t" 100x100 @30', "palette ink #000000, sun #ff0000", "let half = 50%", "scene s for 1s:", "  rect 1 1:  #a", "    gradientmap ink, mix(ink, sun, 50%) half, sun  #b", ""].join("\n"));
    expect(named(tl, "a").effects[0]).toMatchObject({ values: [0, 0.5, 1], colors: [BLACK, mixColor(BLACK, RED, 0.5), RED] });
    expect(Object.keys(tl.statements)).toContain("b");
  });

  test("a map can move, its places and its colours, to one with as many", () => {
    const [map] = rect("gradientmap black, red 50%, blue -> black, blue 80%, red ease linear over 10f").effects;
    expect(map).toMatchObject({ values: [0, 0.5, 1], colors: [BLACK, RED, BLUE] });
    expect(Object.keys(map!.tracks)).toEqual(["1"]);
    expect(Object.keys(map!.colorTracks)).toEqual(["1", "2"]);
    const tl = pieceOf("rect 100 100:", "  gradientmap black, red 50%, blue -> black, blue 80%, red ease linear over 10f");
    expect(drawn(tl, 5)[0]!.values[1]).toBeCloseTo(0.65, 9);
    expect(drawn(tl, 5)[0]!.colors).toEqual([BLACK, mixColor(RED, BLUE, 0.5), mixColor(BLUE, RED, 0.5)]);
    expect(only("rect 1 1:", "  gradientmap red, blue -> red, blue, black")).toEqual({ code: "E215", message: 'a "gradientmap" of 2 colours cannot turn into one of 3 colours: both have as many, and one can be there twice' });
  });

  test("say what is wrong with them", () => {
    const wrong = (line: string): { code: string; message: string; fix?: string } => only("rect 1 1:", `  ${line}`);
    expect(wrong("threshold 200%")).toMatchObject({ code: "E209", message: "the level of a threshold is between 0% and 100%" });
    expect(wrong("threshold 50% red")).toMatchObject({ code: "E110", message: expect.stringContaining("one for what is darker and one for what is lighter, or neither") });
    expect(wrong("halftone dots")).toMatchObject({ code: "E204", message: expect.stringContaining("\"dots\" is not a number") });
    expect(wrong("halftone red").code).toBe("E204");
    expect(wrong("halftone 12px 32deg 4px").code).toBe("E110");
    expect(wrong("halftone 40%").code).toBe("E204");
    expect(wrong("pixelat 4px")).toMatchObject({ code: "E202", fix: "pixelate" });
    expect(wrong("pixelate -4px")).toMatchObject({ code: "E209", message: expect.stringContaining("the size of the cells of a pixelate") });
    for (const n of ["1", "2.5", "65", "-2"]) expect(wrong(`posterize ${n}`), n).toMatchObject({ code: "E209", message: "the steps of a posterize are a whole number from 2 to 64, or 0 for none" });
    for (const n of ["0", "2.5", "501"]) expect(wrong(`scramble ${n} 40px`), n).toMatchObject({ code: "E209", message: "the rows of a scramble are a whole number from 1 to 500" });
    expect(wrong("scramble 4 -40px").code).toBe("E209");
    expect(wrong("zoomblur 95%")).toMatchObject({ code: "E209", message: "the length of a zoomblur is between 0% and 90%" });
    expect(wrong("displace 8px")).toMatchObject({ code: "E110", message: expect.stringContaining("AMOUNT SIZE") });
    expect(wrong("displace 8px 0px")).toMatchObject({ code: "E209", message: expect.stringContaining("the size of the waves of a displace is 1px or more") });
    expect(wrong("invert 120%").code).toBe("E209");
    expect(wrong("tint 30% red").code).toBe("E204");
    expect(wrong("grit 4px").code).toBe("E204");
    expect(wrong("grit 60% -4px")).toMatchObject({ code: "E209", message: "the size of the grains of a grit cannot be negative" });
    expect(wrong("duotone red").code).toBe("E110");
    expect(wrong("duotone none -> red blue")).toMatchObject({ code: "E212", message: expect.stringContaining('give the line that has it an "at"') });
    expect(wrong("gradientmap red").code).toBe("E110");
    expect(wrong("gradientmap red, linear(red, blue)")).toMatchObject({ code: "E204", message: expect.stringContaining("not a gradient") });
    expect(wrong("gradientmap red, blue 120%").code).toBe("E209");
    expect(wrong("gradientmap red 60%, blue 40%, black").code).toBe("E209");
    expect(wrong("gradientmap linear(red, blue)")).toMatchObject({ message: expect.stringContaining("gradientmap red, blue") });
    expect(wrong("gradientmpa red, blue")).toMatchObject({ code: "E202", fix: "gradientmap" });
  });

  test("a digit colour at the end of the line is a colour while one is still to come, and an ID after that", () => {
    const idOf = (line: string): string[] => Object.keys(pieceOf("rect 1 1:  #a", `  ${line}`).statements).filter((id) => id !== "a");
    expect(idOf("duotone red #123")).toEqual([]);
    expect(idOf("duotone red blue #123")).toEqual(["123"]);
    expect(idOf("threshold 50% #000 #fff")).toEqual([]);
    expect(idOf("threshold 50% #000 #fff  #cut")).toEqual(["cut"]);
    expect(idOf("gradientmap #000, #fff")).toEqual([]);
    expect(idOf("gradientmap #000, #fff  #123")).toEqual(["123"]);
    expect(idOf("gradientmap #000 -> hold 4f, #fff".replace(" -> hold 4f", ""))).toEqual([]);
    expect(idOf("tint #000 40%  #t")).toEqual(["t"]);
  });

  test("begin to act on the frame that a line with one value and a time says", () => {
    const tl = pieceOf("rect 100 100:", "  pixelate 44px at 5f");
    expect([0, 4, 5, 59].map((f) => drawn(tl, f).map((e) => e.values))).toEqual([[], [], [[44]], [[44]]]);
    // One that moves has its first value from the start, as every property has.
    const soft = pieceOf("rect 100 100:", "  blur 0px -> 10px ease linear over 5f at 5f");
    expect([0, 5, 6, 10].map((f) => frameRecipe(soft, f).picture.layers[0]!.blur)).toEqual([0, 0, expect.closeTo(2, 5), 10]);
    const cells = pieceOf("rect 100 100:", "  pixelate 4px -> 14px ease linear over 5f at 5f");
    expect([0, 5, 6, 10].map((f) => drawn(cells, f)[0]!.values[0])).toEqual([4, 4, expect.closeTo(6, 5), 14]);
    expect(drawn(pieceOf("rect 100 100:", "  pixelate 44px at 59f"), 59)).toHaveLength(1);
  });

  test("that change nothing are not there", () => {
    for (const line of ["pixelate 0px", "pixelate 0.9px", "halftone 0.2px", "posterize 0", "invert 0%", "tint red 0%", "tint alpha(red, 0%) 50%", "rgbsplit 0px", "rgbsplit 0px 0px", "zoomblur 0%", "displace 0px 10px", "grit 0%", "scramble 4 0px"]) {
      expect(drawn(pieceOf("rect 100 100:", `  ${line}`), 3), line).toEqual([]);
    }
  });

  test("whole numbers stay whole on the way from one to the other", () => {
    const steps = pieceOf("rect 100 100:", "  posterize 0 -> 8 ease linear over 32f");
    expect([0, 4, 5, 6, 8, 9, 10, 32].map((f) => drawn(steps, f)[0]?.values[0])).toEqual([undefined, undefined, undefined, 2, 2, 2, 3, 8]);
    const rows = pieceOf("rect 100 100:", "  scramble 10 40px -> 2 40px ease linear over 32f");
    expect([0, 1, 3, 5, 7, 32].map((f) => drawn(rows, f)[0]!.values[0])).toEqual([10, 10, 9, 9, 8, 2]);
  });
});

describe("the rows of a scramble", () => {
  const rows = (...lines: string[]): number[] => drawn(pieceOf(...lines), 0)[0]!.values;

  test("divide what it is on, so where that ends below its middle and how high it is are told with them", () => {
    for (const what of ["rect 100 40", "ellipse 100 40", "panel 100 40"]) expect(rows(`${what}:`, "  fill red", "  scramble 6 40px"), what).toEqual([6, 40, 20, 40]);
    // A group has no box, and its picture is as large as the frame.
    expect(rows("group:  #a", "  scramble 6 40px", "  rect 100 40:", "    pos 0px 80px -> 0px 30px over 10f", "  ellipse 10 10:", "    pos 0px -25px")).toEqual([6, 40, 50, 80]);
  });

  test("are the same for a text in one piece and in letters", () => {
    const text = ['text "Loop\\nhole":  #a', "  size 60px", "  scramble 6 40px"];
    const [whole, cut] = [rows(...text), rows(...text, "  each letter:", "    rotate 0deg")];
    expect(whole.slice(0, 2)).toEqual([6, 40]);
    expect(whole[3]).toBeGreaterThan(120);
    whole.forEach((v, i) => expect(cut[i]).toBeCloseTo(v, 2));
  });
});

describe("reflect", () => {
  const values = (tl: Timeline, frame = 0): number[] => drawn(tl, frame)[0]!.values;
  const of = (first: string, ...lines: string[]): Timeline => pieceOf(`${first}:  #a`, ...lines.map((line) => `  ${line}`));

  test("takes a gap, and if it is told so how much of the image there is and how far down", () => {
    const written = (line: string): number[] => rect(line).effects[0]!.values;
    expect(written("reflect 20px")).toEqual([20, 0.25, 0.6]);
    expect(written("reflect 20px 50%")).toEqual([20, 0.5, 0.6]);
    expect(written("reflect 20px 50% 100%")).toEqual([20, 0.5, 1]);
    expect(written("reflect 0px")).toEqual([0, 0.25, 0.6]);
  });

  test("is drawn below the box that the thing has on the frame: from its middle to its lower edge, and how high it is", () => {
    for (const what of ["rect 100 40", "ellipse 100 40", "panel 100 40", 'path "M 0 0 H 100 V 40 H 0 Z"']) expect(values(of(what, "fill red", "reflect 20px")), what).toEqual([20, 0.25, 0.6, 20, 40]);
    const grows = of("rect 100 40", "size 100px 40px -> 100px 80px ease linear over 10f", "reflect 20px");
    expect([0, 5, 10].map((f) => values(grows, f).slice(3))).toEqual([[20, 40], [30, 60], [40, 80]]);
    // From its middle, wherever the point is that it is placed by. Its scale and its turn are done to the image as well.
    expect(values(of("rect 100 40", "anchor 0% 0%", "scale 200%", "rotate 45deg", "reflect 20px"))).toEqual([20, 0.25, 0.6, 20, 40]);
  });

  test("of a group is below what is in it when it has settled, and stays there while the group turns", () => {
    const tl = of("group", "tilt 0deg 0deg -> 360deg 0deg ease linear", "reflect 20px", "rect 100 40:", "  pos 0px 30px -> 0px 10px ease linear over 10f", "ellipse 10 10:", "  pos 0px -25px");
    for (const f of [0, 5, 10, 25, 59]) expect(values(tl, f)).toEqual([20, 0.25, 0.6, 30, 60]);
    // A text with a marked word is a group, and its box is that of its lines.
    const word = of('text "Lo*op*"', "size 100px", "reflect 20px", "em:", "  color red");
    const still = of('text "Loop"', "size 100px", "reflect 20px");
    const [, , , bottom, height] = values(still);
    expect(bottom).toBeCloseTo(height! / 2, 6);
    expect(height).toBeGreaterThan(100);
    for (const f of [3, 59]) values(word, f).forEach((v, i) => expect(v).toBeCloseTo(values(still)[i]!, 2));
    // And a group in a group.
    expect(drawn(of("group", "reflect 20px", "group:", "  scale 200%", "  rect 100 40"), 0)[0]!.values.slice(3)).toEqual([40, 80]);
  });

  test("of nothing is nothing", () => {
    for (const line of ["reflect 20px 0%", "reflect 20px 50% 0%"]) expect(drawn(of("rect 100 40", line), 0), line).toEqual([]);
    expect(drawn(of("rect 100 0", "reflect 20px"), 0)).toEqual([]);
    expect(compileOk(scene("group:  #a", "  reflect 20px", "rect 1 1")).layers).toHaveLength(2);
    expect(frameRecipe(compileOk(scene("group:", "  reflect 20px", "  group:", "    scale 200%", "rect 1 1")), 0).picture.layers).toHaveLength(1);
  });

  test("can change, and goes with the other effects in the order they are written", () => {
    const tl = of("rect 100 40", "reflect 0px 0% -> 20px 50% ease linear over 10f", "shadow black 10px 0px 0px");
    expect([0, 5, 10].map((f) => drawn(tl, f).map(({ kind, values: v }) => [kind, ...v]))).toEqual([[["shadow", 10, 0, 0]], [["reflect", 10, 0.25, 0.6, 20, 40], ["shadow", 10, 0, 0]], [["reflect", 20, 0.5, 0.6, 20, 40], ["shadow", 10, 0, 0]]]);
  });

  test("reaches down as far as the image goes, and needs what lies as far above", () => {
    const box = { left: 50, top: 20, right: 50, bottom: 20 };
    const reach = (gap: number, length: number, extent = box): number[] => reachOfEffects([{ kind: "reflect", values: [gap, 0.5, length, 20, 40] }], extent);
    expect(reach(20, 0.5)).toEqual([0, 0, 0, 40]);
    expect(reach(20, 1)).toEqual([0, 0, 0, 60]);
    // What goes past the box goes past it in the image, and what there is not is not there in it.
    expect(reach(20, 1, { ...box, bottom: 30 })).toEqual([0, 0, 0, 50]);
    expect(reach(20, 1, { ...box, top: 0 })).toEqual([0, 0, 0, 40]);
    // The mirror is 30 below the middle. For the rows from 40 to 60 it takes those from 20 down to 0, and for what lies above it nothing.
    const needed = (top: number, bottom: number): (number | undefined)[] => Object.values(neededBy({ kind: "reflect", values: [20, 0.5, 1, 20, 40] }, { left: 7, top: -top, right: 9, bottom }, box));
    expect(needed(40, 60)).toEqual([7, 0, 9, 60]);
    expect(needed(-20, 25)).toEqual([7, 20, 9, 25]);
    expect(needed(-5, 75)).toEqual([7, 15, 9, 75]);
    // Another effect needs as much more to one side as it reaches to the other.
    expect(neededBy({ kind: "shadow", values: [0, 10, 4] }, { left: 1, top: 2, right: 3, bottom: 4 }, box)).toEqual({ left: 11, top: 6, right: 3, bottom: 4 });
  });

  test("says what is wrong with it", () => {
    const wrong = (line: string): { code: string; message: string; fix?: string } => only("rect 1 1:", `  ${line}`);
    expect(wrong("reflect -4px")).toMatchObject({ code: "E209", message: "the gap of a reflect cannot be negative" });
    expect(wrong("reflect 4px 120%")).toMatchObject({ code: "E209", message: "the opacity of a reflect is between 0% and 100%" });
    expect(wrong("reflect 4px 20% 200%")).toMatchObject({ code: "E209", message: "the length of a reflect is between 0% and 100%" });
    expect(wrong("reflect")).toMatchObject({ code: "E110" });
    expect(wrong("reflect 4px 20% 30% 4px").code).toBe("E110");
    expect(wrong("reflect 40%").code).toBe("E204");
    expect(wrong("reflect red").code).toBe("E204");
    expect(wrong("reflekt 4px")).toMatchObject({ code: "E202", fix: "reflect" });
    expect(only("reflect 4px", "rect 1 1")).toMatchObject({ code: "E212", message: expect.stringContaining("write it indented under an element or a group") });
  });
});

describe("what is random about an effect", () => {
  const seeds = (tl: Timeline, frames: number[]): number[] => frames.map((f) => drawn(tl, f)[0]!.seed);
  const of = (...lines: string[]): Timeline => pieceOf("rect 100 100:", ...lines.map((line) => `  ${line}`));

  test("is drawn again after every step, and stands still in between", () => {
    const [a, b, c, d] = seeds(of("scramble 6 40px"), [0, 1, 2, 3]);
    expect(b).toBe(a);
    expect(c).not.toBe(a);
    expect(d).toBe(c);
    const boil = seeds(of("displace 8px 40px every 6f"), [0, 1, 5, 6, 11, 12]);
    expect(new Set(boil.slice(0, 3)).size).toBe(1);
    expect(boil[3]).toBe(boil[4]);
    expect(new Set([boil[0], boil[3], boil[5]]).size).toBe(3);
    expect(new Set(seeds(of("scramble 6 40px every 100ms"), [0, 1, 2, 3])).size).toBe(2);
  });

  test("stays as it is for one that is not drawn again", () => {
    for (const line of ["displace 8px 40px", "grit 100%"]) expect(new Set(seeds(of(line), [0, 7, 31, 59])).size, line).toBe(1);
  });

  test("is another for every element, for every piece, and the same for a seed that is written twice", () => {
    const tl = pieceOf("rect 9 9:  #a", "  grit 100%", "rect 9 9:  #b", "  grit 100%", "rect 9 9:  #c", "  scramble 4 9px seed 7", "rect 9 9:  #d", "  scramble 4 9px seed 7", "rect 9 9:  #e", "  scramble 4 9px seed 8", "rect 9 9:  #f", "  scramble 4 9px");
    const seed = Object.fromEntries("abcdef".split("").map((id) => [id, named(tl, id).effects[0]!.seed]));
    expect(seed.c).toBe(seed.d);
    expect(new Set(Object.values(seed)).size).toBe(5);
    const other = compileOk(scene("rect 9 9:  #a", "  grit 100%", "rect 9 9:  #c", "  scramble 4 9px seed 7").replace("scene s", "seed 5\nscene s"));
    expect(named(other, "a").effects[0]!.seed).not.toBe(seed.a);
    expect(named(other, "c").effects[0]!.seed).not.toBe(seed.c);
    // The one thing in it that is not random has none.
    expect(rect("halftone 9px").effects[0]!.seed).toBe(0);
  });

  test("goes along with a move, whose own way to start again is a loop", () => {
    const [glitch] = rect("scramble 12 60px -> 3 0px ease linear over 10f every 3f seed 4 at 6f").effects;
    expect(glitch).toMatchObject({ values: [12, 60], every: 3, from: 0 });
    expect(glitch!.tracks[1]!.keys.map(({ f, v }) => [f, v])).toEqual([[6, 60], [16, 0]]);
    const [looped] = rect("displace 0px 40px -> 9px 40px ease linear over 10f every 3f loop times 2").effects;
    expect(looped).toMatchObject({ every: 3 });
    expect([0, 10, 11, 20, 40].map((f) => evalTrack(looped!.tracks[0], f, 0))).toEqual([0, 0, expect.closeTo(0.9, 5), 9, 9]);
  });

  test("is said once for all the lines about one effect", () => {
    expect(rect("scramble 6 40px every 4f seed 2", "scramble 6 40px -> 1 0px over 5f at 1s").effects[0]).toMatchObject({ every: 4 });
    expect(rect("scramble 6 40px", "scramble 6 40px -> 1 0px over 5f every 4f at 1s").effects[0]).toMatchObject({ every: 4 });
    expect(rect("scramble 6 40px every 4f", "scramble 6 40px -> 1 0px over 5f every 4f at 1s").effects[0]).toMatchObject({ every: 4 });
    expect(only("rect 1 1:", "  scramble 6 40px every 4f", "  scramble 6 40px -> 1 0px over 5f every 3f at 1s")).toMatchObject({ code: "E305", message: expect.stringContaining('"every"') });
    expect(only("rect 1 1:", "  scramble 6 40px seed 4", "  scramble 6 40px -> 1 0px over 5f seed 3 at 1s")).toMatchObject({ code: "E305", message: expect.stringContaining('"seed"') });
  });

  test("says what is wrong with it", () => {
    const wrong = (line: string): { code: string; message: string } => only("rect 1 1:", `  ${line}`);
    expect(wrong("scramble 6 40px every 0f").code).toBe("E303");
    expect(wrong("displace 8px 40px seed 4")).toMatchObject({ code: "E110", message: expect.stringContaining('"displace"') });
    expect(wrong("scramble 6 40px every 2f every 3f").code).toBe("E110");
    expect(wrong("scramble 6 40px at 2f every 3f")).toMatchObject({ code: "E110", message: expect.stringContaining('"every" goes before it') });
    expect(wrong("scramble 6 40px every 2f times 3").code).toBe("E110");
    expect(wrong("scramble 6 40px every red").code).toBe("E204");
    expect(wrong("grit 40% every 2f").code).toBe("E110");
  });
});

describe("an effect of a scene", () => {
  const two = (...lines: string[]): string => ['project "t" 100x100 @30', "scene a for 1s:", "  rect 1 1", "scene b for 1s:", "  rect 1 1", ...lines.map((line) => `  ${line}`), ""].join("\n");

  test("acts on everything in it, while it is on", () => {
    const tl = compileOk(two("halftone 9px", "duotone red blue", "scramble 4 9px -> 1 0px ease linear over 10f at 5f"));
    expect(tl.scenes.map((s) => s.effects.map((e) => e.kind))).toEqual([[], ["halftone", "duotone", "scramble"]]);
    const on = (f: number): (string | number)[][] => frameRecipe(tl, f).picture.effects.map((e) => [e.kind, ...e.values]);
    expect(on(29)).toEqual([]);
    // The rows divide the frame.
    expect(on(30)).toEqual([["halftone", 9, 45], ["duotone"], ["scramble", 4, 9, 50, 100]]);
    expect(on(45)).toEqual([["halftone", 9, 45], ["duotone"]]);
    expect(frameRecipe(tl, 30).picture.layers.every((layer) => layer.effects.length === 0)).toBe(true);
  });

  test("follows the palette of the scene, and begins with its time", () => {
    const tl = compileOk(['project "t" 100x100 @30', "palette sun red", "scene s for 1s:", "  palette sun blue at 10f", "  duotone black sun at 5f", "  rect 10 10", ""].join("\n"));
    expect([4, 5, 10].map((f) => frameRecipe(tl, f).picture.effects.map((e) => e.colors[1]))).toEqual([[], [RED], [BLUE]]);
  });

  test("leaves rgbsplit to the finish", () => {
    const tl = compileOk(two("rgbsplit 4px"));
    expect(tl.scenes[1]!.effects).toEqual([]);
    expect(frameRecipe(tl, 40)).toMatchObject({ picture: { effects: [] }, finish: { rgbsplit: 4 } });
  });

  test("is written in a scene, and is not over before the scene is", () => {
    const wrong = (text: string): string[] => diagnose(text).map((d) => `${d.code} ${d.line} ${d.message}`);
    expect(wrong(['project "t" 100x100 @30', "halftone 9px", "scene s for 1s:", "  rect 1 1", ""].join("\n"))).toEqual([expect.stringMatching(/^E212 2 .*in a scene.*under an element/)]);
    for (const line of ["shadow black 1px 0px 0px", "grit 100%"]) expect(wrong(two(line)), line).toEqual([expect.stringMatching(/^E212 6 .*fills the frame/)]);
    expect(wrong(two("pixelate 2px -> 9px over 2s"))).toEqual([expect.stringMatching(/^E302 6 .*past the end of the scene "b"/)]);
    expect(diagnose(two("halfton 9px"))).toMatchObject([{ code: "E202", line: 6, suggestion: "halftone" }]);
    expect(wrong(two("wiggle halftone 9px every 1s"))).toEqual([expect.stringMatching(/^E212 6 .*is an effect/)]);
  });
});

describe("several effects", () => {
  test("are applied in the order they are written", () => {
    const kinds = (...props: string[]): string[] => rect(...props).effects.map((e) => e.kind);
    expect(kinds("glow 4px", "shadow black 1px 0px 0px")).toEqual(["glow", "shadow"]);
    expect(kinds("shadow black 1px 0px 0px", "opacity 50%", "glow 4px")).toEqual(["shadow", "glow"]);
    // A later line about one that is there changes it where it stands.
    expect(kinds("glow 4px", "shadow black 1px 0px 0px", "glow 4px -> 8px over 4f at 1s")).toEqual(["glow", "shadow"]);
  });

  test("a group with one is a picture as it is seen", () => {
    const tl = pieceOf("group:  #g", "  glow 40px", "  rect 10 10  #a");
    const [draw] = frameRecipe(tl, 0).picture.layers;
    expect([draw!.id, draw!.kind, draw!.effects.map((e) => e.kind)]).toEqual(["g", "picture", ["glow"]]);
  });
});

describe("blur", () => {
  test("is a track of any element", () => {
    expect(rect("blur 20px").tracks.blur).toEqual({ keys: [{ f: 0, v: 20 }] });
    expect(evalTrack(rect("blur 40px -> 0px ease linear over 10f").tracks.blur, 5, 0)).toBe(20);
    expect(evalTrack(named(pieceOf("group:  #g", "  blur 8px", "  rect 1 1"), "g").tracks.blur, 0, 0)).toBe(8);
    // Nothing, and then all at once.
    const { blur } = rect("blur 10px at 5f").tracks;
    expect([0, 4, 5, 59].map((f) => evalTrack(blur, f, 0))).toEqual([0, 0, 10, 10]);
  });

  test("goes from none to 200 pixels", () => {
    expect(codesOf(scene("rect 1 1:", "  blur 0px"))).toEqual([]);
    expect(codesOf(scene("rect 1 1:", "  blur 200px"))).toEqual([]);
    for (const line of ["blur 201px", "blur -1px"]) expect(only("rect 1 1:", `  ${line}`)).toMatchObject({ code: "E209", message: expect.stringContaining("between 0px and 200px") });
    expect(only("rect 1 1:", "  blur 20%").code).toBe("E204");
  });
});

describe("motionblur", () => {
  test("is the switch that blur was", () => {
    expect(rect("motionblur off").motionBlur).toBe(false);
    expect(rect("motionblur on").motionBlur).toBe(true);
    expect(codesOf(scene("rect 1 1:", "  motionblur off"))).toEqual([]);
  });

  test("blur on and off still mean it, with a warning that can be fixed", () => {
    const text = scene("rect 1 1:  #a", "  blur off", "rect 1 1:  #b", "  blur on");
    const diagnostics = diagnose(text);
    expect(diagnostics.map((d) => `${d.code} ${d.line}:${d.col} ${d.severity}`)).toEqual(["W408 4:5 warning", "W408 6:5 warning"]);
    expect(diagnostics[0]!.message).toBe('the switch for motion blur is "motionblur off": "blur" is a soft focus now, and takes pixels');
    expect(named(compileOk(text), "a").motionBlur).toBe(false);
    expect(named(compileOk(text), "a").tracks).toEqual({});
    const fixed = applyFixes(text, diagnostics);
    expect(fixed).toBe(text.replace("blur off", "motionblur off").replace("blur on", "motionblur on"));
    expect(diagnose(fixed)).toEqual([]);
    expect(format(text, "main.vs")).toBe(fixed);
  });

  test("the switch and the soft focus go together", () => {
    const layer = rect("motionblur off", "blur 12px");
    expect([layer.motionBlur, evalTrack(layer.tracks.blur, 0, 0)]).toEqual([false, 12]);
    const both = named(compileOk(scene("rect 1 1:  #a", "  blur off", "  blur 12px")), "a");
    expect([both.motionBlur, evalTrack(both.tracks.blur, 0, 0)]).toEqual([false, 12]);
    expect(only("rect 1 1:", "  motionblur of")).toMatchObject({ code: "E209", fix: "off" });
    expect(only("group:", "  blur off", "  rect 1 1").code).toBe("W408");
    // One line has one problem: that it does not apply here, and not also what it is called today.
    expect(only("rect 1 1:", "  blur on at 5f").code).toBe("E212");
  });

  test("of a group is that of all in it, but for what has its own", () => {
    const tl = compileOk(scene(
      "group:  #g", "  rect 1 1  #before", "  motionblur off", "  group:  #inner", "    rect 1 1  #a", "    rect 1 1:  #own", "      motionblur on",
      '  text "ab" for 20f:  #letters', "    in fade 4f by letter",
      "panel 10 10:  #p", "  motionblur off", "  rect 1 1  #b", "row:  #r", "  motionblur off", "  rect 1 1  #c", "group:  #loud", "  rect 1 1  #d"));
    const sharp = (id: string): boolean[] => tl.layers.filter((l) => l.id === id || l.of === id).map((l) => !l.motionBlur);
    for (const id of ["g", "before", "inner", "a", "p", "b", "r", "c"]) expect(sharp(id), id).toEqual([true]);
    for (const id of ["own", "loud", "d"]) expect(sharp(id), id).toEqual([false]);
    expect(sharp("letters")).toEqual([true, true, true]);
  });
});

describe("vs fmt", () => {
  test("knows what the numbers of a treatment are, and where its words go", () => {
    const lines = (...props: string[]): string => scene("rect 1px 1px:", ...props.map((p) => `  ${p}`));
    const pairs: [string, string][] = [
      ["gradientmap #1b0a3a ,#d3202a .4,  sun -> red,blue 0.6 , black over 5f", "gradientmap #1b0a3a, #d3202a 40%, sun -> red, blue 60%, black over 5f"],
      ["gradientmap red, blue (1/2)", "gradientmap red, blue (1 / 2)"],
      ["duotone red   blue", "duotone red blue"],
      ["threshold .5 red blue", "threshold 50% red blue"],
      ["posterize 5", "posterize 5"],
      ["invert 1", "invert 100%"],
      ["tint red .3", "tint red 30%"],
      ["halftone 12 32", "halftone 12px 32deg"],
      ["pixelate 44 at 5f", "pixelate 44px at 5f"],
      ["scramble 6 40 seed 3 every 2f", "scramble 6 40px every 2f seed 3"],
      ["scramble 6 40 -> 1 0 over 5f loop seed (1+2) every 3f at 2f", "scramble 6 40px -> 1 0px over 5f every 3f seed (1 + 2) loop at 2f"],
      ["rgbsplit 10 -4", "rgbsplit 10px -4px"],
      ["zoomblur .3", "zoomblur 30%"],
      ["displace 8 40 every 6f", "displace 8px 40px every 6f"],
      ["grit 1", "grit 100%"],
      ["grit .6  4", "grit 60% 4px"],
    ];
    for (const [loose, tidy] of pairs) {
      expect(formatUnchecked(lines(loose), "main.vs"), loose).toBe(lines(tidy));
      expect(formatUnchecked(lines(tidy), "main.vs"), tidy).toBe(lines(tidy));
    }
    const inScene = scene("halftone 12", "duotone red blue").replace("1px", "1");
    expect(formatUnchecked(inScene, "main.vs")).toBe(scene("halftone 12px", "duotone red blue"));
  });

  test("gives every number its unit and keeps every word", () => {
    const lines = (...props: string[]): string => scene("rect 1px 1px:", ...props.map((p) => `  ${p}`));
    const loose = lines("shadow black 30 0 10 -> black 40 0 12 over 5f", "glow 40", "blur 12 -> 0", "motionblur off");
    expect(formatUnchecked(loose, "main.vs")).toBe(lines("shadow black 30px 0px 10px -> black 40px 0px 12px over 5f", "glow 40px", "blur 12px -> 0px", "motionblur off"));
    expect(formatUnchecked(lines("glow 40 0.6 red"), "main.vs")).toBe(lines("glow 40px 60% red"));
    expect(formatUnchecked(lines("glow 40 red"), "main.vs")).toBe(lines("glow 40px red"));
    expect(formatUnchecked(lines("shadow none"), "main.vs")).toBe(lines("shadow none"));
    const camera = ['project "t" 100x100 @30', "dof 20 focus card -> 40 over 1s", ""].join("\n");
    expect(formatUnchecked(camera, "main.vs")).toBe(camera.replace("20", "20px").replace("40", "40px"));
  });
});

describe("whatever element it is on", () => {
  /** Each of them with something to be seen of it. What is written in its place goes for `@`. */
  const ELEMENTS: Record<ElementKind, string[]> = {
    group: ["group:  #it", "  @", "  rect 40 30"],
    panel: ["panel 60 50:  #it", "  @", "  rect 40 30"],
    row: ["row gap 4px:  #it", "  @", "  rect 20 20", "  ellipse 30 30"],
    stack: ["stack:  #it", "  @", "  rect 20 20", "  ellipse 30 30"],
    grid: ["grid 2:  #it", "  @", "  rect 20 20", "  ellipse 30 30"],
    ring: ["ring 40:  #it", "  @", "  rect 9 9", "  ellipse 9 9"],
    rect: ["rect 40 30:  #it", "  @"],
    ellipse: ["ellipse 40 30:  #it", "  @"],
    poly: ["poly 5 30:  #it", "  @"],
    star: ["star 5 30 12:  #it", "  @"],
    line: ["line 0 0 40 20:  #it", "  stroke red 3px", "  @"],
    burst: ["burst 8 10 30:  #it", "  stroke red 2px", "  @"],
    path: ['path "M0 0 L40 0 L20 30 Z":  #it', "  @"],
    pixels: ["pixels 6px:  #it", "  key a red", '  row "a.#"', '  row "#a."', "  @"],
    text: ['text "Hey *you*":  #it', "  @"],
    image: ["image pic:  #it", "  size 40px 30px", "  @"],
    svg: ["svg logo 60:  #it", "  @"],
  };
  const files = {
    sources: { "pic.png": { kind: "image" as const, id: "p", path: "pic.png", duration: 0, width: 40, height: 30 } },
    drawings: { "logo.svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20h-20z" fill="#123"/><circle cx="12" cy="12" r="5" fill="none" stroke="red"/></svg>' },
  };
  const withLines = (element: readonly string[], ...lines: string[]): CompileInput =>
    inputOf(['project "t" 200x200 @10', 'svg logo = "logo.svg"', 'image pic = "pic.png"', "scene s for 1s:", ...element.flatMap((line) => (line.includes("@") ? lines.map((one) => line.replace("@", one)) : [line])).map((line) => `  ${line}`), ""].join("\n"), files);
  /** What is wrong with a script, but for names in it that it does not use. */
  const wrong = (input: CompileInput): string[] => compile(input).diagnostics.filter(({ code }) => code !== "W401").map(({ code, message }) => `${code} ${message}`);
  /** Every number of a recipe is one. */
  const isSound = (value: unknown): boolean => (typeof value === "number" ? Number.isFinite(value) : typeof value !== "object" || value === null || Object.values(value).every(isSound));

  test.each(Object.entries(ELEMENTS))("%s takes every effect, a blur, a blend, steps and an echo", (_, element) => {
    const lines = [...EFFECT_KINDS.map((kind) => `${kind} ${SOME[kind]}`), "blur 4px", "blend add", "step 5fps", "echo 2 every 2f"];
    for (const line of [[], ...lines.map((one) => [one]), lines]) {
      // Something that moves, so that the copies of an echo are seen, and that is covered as it comes.
      const input = withLines(element, "pos 40px 100px -> 160px 90px over 8f", "in cover red 4f", ...line);
      expect(wrong(input), line.join()).toEqual([]);
      const tl = compile(input).timeline!;
      for (const frame of [0, 2, 3, 7]) {
        const { picture } = frameRecipe(tl, frame);
        expect(isSound(picture), `${line.join()} on ${frame}`).toBe(true);
        expect(picture.layers.some((l) => l.opacity > 0), `${line.join()} on ${frame}`).toBe(frame > 0);
      }
    }
  });

  test("and every effect is in the recipe of what has it, however that is drawn", () => {
    const kinds = (layers: readonly DrawLayer[]): string[] => layers.flatMap((l) => [...l.effects.map(({ kind }) => kind), ...(l.picture === null ? [] : kinds(l.picture.layers))]);
    for (const [name, element] of Object.entries(ELEMENTS)) {
      for (const kind of EFFECT_KINDS) expect(kinds(frameRecipe(compile(withLines(element, `${kind} ${SOME[kind]}`)).timeline!, 5).picture.layers), `${kind} on ${name}`).toEqual([kind]);
    }
  });

  test("only what has an outline is bent by a wobble", () => {
    const refused = Object.entries(ELEMENTS).filter(([, element]) => wrong(withLines(element, "wobble 3px 20px every 2f")).length > 0).map(([name]) => name);
    expect(refused).toEqual(["group", "panel", "row", "stack", "grid", "ring", "pixels", "image"]);
    expect(wrong(withLines(ELEMENTS.ring, "wobble 3px"))[0]).toMatch(/^E212 "wobble" does not apply to a ring: /);
  });
});

describe("the table", () => {
  const BOX = { left: 100, top: 100, right: 100, bottom: 100 };
  test("says how far each effect reaches", () => {
    // A blur of 40 px is a Gaussian of 20, and ends after three of them.
    expect(sidesOf(EFFECTS.shadow.reach([40, 10, -30], BOX))).toEqual([50, 90, 70, 30]);
    // One that has moved away altogether adds nothing on the other side.
    expect(sidesOf(EFFECTS.shadow.reach([10, 100, 0], BOX))).toEqual([0, 15, 115, 15]);
    const glow = EFFECTS.glow.reach([40, 1], BOX);
    expect(sidesOf(glow)).toEqual([glow, glow, glow, glow]);
    expect(glow).toBeGreaterThan(40);
    const reach = (kind: EffectKind, ...values: number[]): number[] => sidesOf(EFFECTS[kind].reach(values, BOX));
    expect(reach("pixelate", 20)).toEqual([20, 20, 20, 20]);
    expect(reach("displace", 8, 40)).toEqual([8, 8, 8, 8]);
    expect(reach("scramble", 6, 40)).toEqual([40, 0, 40, 0]);
    expect(reach("rgbsplit", -10, 4)).toEqual([10, 4, 10, 4]);
    for (const kind of ["gradientmap", "duotone", "threshold", "posterize", "invert", "tint", "halftone", "grit"] as const) expect(reach(kind, 0.5, 0.5), kind).toEqual([0, 0, 0, 0]);
  });

  test("a streak goes as far as what it is of lies from the middle", () => {
    // What is 70 from the middle is drawn out to 100, and a side on which nothing lies has none.
    expect(sidesOf(EFFECTS.zoomblur.reach([0.3], { left: 70, top: 7, right: 0, bottom: -20 })).map((side) => Math.round(side * 1e9) / 1e9)).toEqual([30, 3, 0, 0]);
    // Each effect is given what the one before it has made.
    const after = reachOfEffects([{ kind: "rgbsplit", values: [30, 0] }, { kind: "zoomblur", values: [0.5] }], { left: 100, top: 50, right: 100, bottom: 50 });
    expect(after).toEqual([160, 50, 160, 50]);
    expect(reachOfEffects([{ kind: "zoomblur", values: [0.5] }, { kind: "rgbsplit", values: [30, 0] }], { left: 100, top: 50, right: 100, bottom: 50 })).toEqual([130, 50, 130, 50]);
  });
});
