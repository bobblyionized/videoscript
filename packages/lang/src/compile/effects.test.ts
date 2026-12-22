import { describe, expect, test } from "vitest";
import { applyFixes } from "../fix.js";
import { format, formatUnchecked } from "../fmt.js";
import { codesOf, compileOk, inputOf } from "../testing.js";
import { mixColor } from "../timeline/color.js";
import type { EffectKind, Layer, RGBA, Timeline } from "../timeline/ir.js";
import type { EffectDraw } from "../timeline/picture.js";
import { frameRecipe } from "../timeline/recipe.js";
import { evalTrack } from "../timeline/tracks.js";
import { compile } from "./compile.js";
import { EFFECTS, EFFECT_KINDS, sidesOf } from "./effects.js";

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
const SOME: Record<EffectKind, string> = { shadow: "black 9px 3px 0px", glow: "9px" };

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
    for (const kind of EFFECT_KINDS) {
      const { nothing } = EFFECTS[kind];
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
    expect(only("group:", "  motionblur off", "  rect 1 1").code).toBe("E212");
    // One line has one problem: that it does not apply here, and not also what it is called today.
    expect(only("group:", "  blur off", "  rect 1 1").code).toBe("E212");
    expect(only("rect 1 1:", "  blur on at 5f").code).toBe("E212");
  });
});

describe("vs fmt", () => {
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

describe("the table", () => {
  test("says how far each effect reaches", () => {
    // A blur of 40 px is a Gaussian of 20, and ends after three of them.
    expect(sidesOf(EFFECTS.shadow.reach([40, 10, -30]))).toEqual([50, 90, 70, 30]);
    // One that has moved away altogether adds nothing on the other side.
    expect(sidesOf(EFFECTS.shadow.reach([10, 100, 0]))).toEqual([0, 15, 115, 15]);
    const glow = EFFECTS.glow.reach([40, 1]);
    expect(sidesOf(glow)).toEqual([glow, glow, glow, glow]);
    expect(glow).toBeGreaterThan(40);
  });
});
