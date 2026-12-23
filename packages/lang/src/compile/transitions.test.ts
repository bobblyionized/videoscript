import { describe, expect, it, test } from "vitest";
import { compile } from "./compile.js";
import { format, formatUnchecked } from "../fmt.js";
import { HEAD, codesOf, compileOk, inputOf, layer } from "../testing.js";
import { EASINGS } from "../timeline/easing.js";
import type { Transition } from "../timeline/ir.js";
import { TRANSITION_NAMES } from "./transitions.js";

const TOP = `${HEAD}\n`;
/** Two scenes of a second, the second with this in its header. Its header is line 4, and what is added begins in column 16. */
const two = (header: string, top = TOP): string => `${top}scene a for 1s:\n  bg red\nscene b for 1s ${header}:\n  bg blue\n`;
const SIXTY = 'project "t" 100x100 @60\npalette sun #ffcc00, ink #111111\n';
const into = (header: string, top = SIXTY): Transition => compileOk(two(header, top)).scenes[1]!.transition!;
const message = (text: string): string => compile(inputOf(text)).diagnostics.map((d) => d.message).join("\n");

describe("where the scenes are", () => {
  it("a flash outside of the scenes has its colour from the one that its frame belongs to", () => {
    const flashAt = (f: number) => compileOk(`${TOP}palette ink #000000\nscene a for 10f\nscene b for 10f transition fade 4f:\n  palette ink #ffffff\nflash ink 2f at ${f}f\n`).finish.flashR!.keys.at(-1)!.v;
    expect([5, 6, 7, 8, 9, 10].map(flashAt)).toEqual([0, 0, 0, 1, 1, 1]);
  });

  it("overlaps two scenes", () => {
    const tl = compileOk(two("transition fade 4f"));
    expect([tl.duration, tl.scenes[1]!.start, tl.scenes[1]!.end]).toEqual([16, 6, 16]);
    expect([tl.scenes[0]!.transition, tl.scenes[1]!.transition?.length]).toEqual([null, 4]);
  });

  test("everything after it moves up, and what is in a scene goes with it", () => {
    const tl = compileOk(`${TOP}mark hit at b.start\nmark late at c.end-2f\nscene a for 1s:\n  rect 1 1 at next.start  #x\nscene b for 1s transition fade 4f:\n  rect 1 1 at 2f for 3f  #y\n  rect 1 1 at end-3f  #z\n  zoom 100% -> 200% over 5f\nscene c for 1s transition zoom 2f:\n  rect 1 1  #w\n`);
    expect(tl.scenes.map((s) => [s.start, s.end])).toEqual([[0, 10], [6, 16], [14, 24]]);
    expect(tl.duration).toBe(24);
    expect(["x", "y", "z", "w"].map((id) => [layer(tl, id).start, layer(tl, id).end])).toEqual([[6, 10], [8, 11], [13, 16], [14, 24]]);
    expect(tl.marks).toEqual({ hit: 6, late: 22 });
    expect(tl.scenes[1]!.camera.zoom!.keys.map((k) => k.f)).toEqual([6, 11]);
  });

  test("the exact lengths are added up, and rounded once", () => {
    // Scenes of 3.75 frames and transitions of 1.25: each scene comes 2.5 frames after the one before.
    const tl = compileOk(`project "t" 100x100 @30\ntempo 120\nscene s0 for 0.25b:\n  bg red\n${[1, 2, 3, 4].map((i) => `scene s${i} for 0.25b transition fade (0.25b / 3):\n  bg red\n`).join("")}`);
    expect(tl.scenes.map((s) => [s.start, s.end, s.transition?.length ?? 0])).toEqual([[0, 4, 0], [3, 6, 1], [5, 9, 1], [8, 11, 1], [10, 14, 1]]);
    expect(tl.duration).toBe(14);
  });

  test("two may touch, and one may be as long as its scene or a single frame", () => {
    const tl = compileOk(`${TOP}scene a for 10f\nscene b for 20f transition fade 10f\nscene c for 10f transition fade 10f\n`);
    expect(tl.scenes.map((s) => [s.start, s.end])).toEqual([[0, 10], [0, 20], [10, 20]]);
    const one = compileOk(`${TOP}scene a for 10f\nscene b for 1f transition fade 1f\nscene c for 5f\n`);
    expect(one.scenes.map((s) => [s.start, s.end, s.transition?.length])).toEqual([[0, 10, undefined], [9, 10, 1], [10, 15, undefined]]);
  });
});

describe("a transition that cannot be", () => {
  it.each([
    [`${TOP}scene a for 1s transition fade:\n  bg red\n`, "E310 2:16"], [two("transition fade 11f"), "E310 4:16"],
    [`${two("transition fade 6f")}scene c for 1s transition fade 6f:\n  bg red\n`, "E310 6:16"], [two("transition fad 4f"), "E201 4:27"], [two("transition glow 4f"), "E110 4:32"],
  ])("has no room or no name: %#", (src, code) => expect(codesOf(src)).toEqual([code]));

  it.each([
    // The scene before it is the short one.
    [`${TOP}scene a for 3f\nscene b for 1s transition fade 4f\n`, "E310 3:16"],
    // Nothing is written of its length, and 32 frames of 60 are more than the scene has.
    [`${TOP}scene a for 5f\nscene b for 5f transition scramble\n`, "E310 3:16"],
    [two("transition"), "E110 4:26"], [two("transition 4f"), "E110 4:27"], [two("transition fade 0f"), "E303 4:32"], [two("transition fade 0.2f"), "E303 4:32"],
    [two("transition fade 4"), "E204 4:32"], [two("transition fade red"), "E204 4:32"], [two("transition fade 4f 5f"), "E110 4:35"], [two("transition fade 4f, 5f"), "E110 4:36"],
    [two("transition wipe 40px 4f"), "E204 4:32"], [two("transition wipe 9deg 4f 4f"), "E110 4:40"], [two("transition blur 90deg 4f"), "E204 4:32"], [two("transition blur 0px 4f"), "E209 4:32"],
    [two("transition blur 900px"), "E209 4:32"], [two("transition glow"), "E110 4:31"], [two("transition glow red, blue 4f"), "E110 4:37"], [two("transition glow 90deg 4f"), "E204 4:32"],
    [two("transition blocks 4f"), "E110 4:34"], [two("transition blocks red, bleu 4f"), "E201 4:39"], [two(`transition blocks ${Array(9).fill("red").join(", ")} 4f`), "E209 4:74"],
    [two("transition fade 4f rows 3"), "E110 4:35"], [two("transition glow red 4f bars red"), "E110 4:39"], [two("transition scramble 4f rows 0"), "E209 4:44"], [two("transition scramble 45deg 4f"), "E209 4:36"], [two("transition scramble 40px 4f"), "E204 4:36"], [two("transition scramble 0deg 4f 4f"), "E110 4:44"], [two("transition scramble 4f rows 2.5"), "E209 4:44"],
    [two("transition scramble 4f rows 3 rows 4"), "E110 4:46"], [two("transition scramble 4f bars"), "E110 4:43"], [two("transition scramble 4f bars red,"), "E110 4:48"],
    [two("transition fade over 4f"), "E110 4:32"], [two("transition fade 4f transition fade 4f"), "E110 4:35"], [two("transition fade 4f ease sof"), "E203 4:40"], [two("transition fade for 4f"), "E110 4:32"],
    [`${TOP}scene a for 1s:\n  transition fade 4f\n`, "E110 3:3"],
  ])("is reported where it is wrong: %#", (src, code) => expect(codesOf(src)).toEqual([code]));

  test("the message says what to write instead", () => {
    expect(message(`${TOP}scene a for 1s transition fade:\n  bg red\n`)).toContain('there is no scene before "a"');
    expect(message(two("transition fade 11f"))).toMatch(/11 frames.*"a".*10/);
    expect(message(`${TOP}scene a for 1s\nscene b for 4f transition fade 6f\n`)).toMatch(/6 frames.*"b".*4/);
    expect(message(`${two("transition fade 6f")}scene c for 1s transition fade 6f:\n  bg red\n`)).toMatch(/"b".*4 frames/);
    expect(message(two("transition glow 4f"))).toContain("transition glow white 4f");
    expect(message(two("transition fade over 4f"))).toContain("transition fade 12f");
    expect(message(two("transition fade for 4f"))).toContain("transition fade 4f");
    expect(message(`${TOP}scene a for 1s:\n  transition fade 4f\n`)).toContain("scene a for 2s transition fade 4f");
    expect(message(two("transition fad 4f"))).toContain(TRANSITION_NAMES.join(", "));
  });

  test("one mistake is said once: a scene that has no length of its own is not blamed as well", () => {
    expect(codesOf(`${TOP}scene a:\n  bg red\nscene b for 1s transition fade 4f:\n  bg red\n`)).toEqual(["E301 2:1"]);
    expect(codesOf(`${TOP}scene a for 1s:\n  bg red\nscene b transition fade 4f:\n  bg red\n`)).toEqual(["E301 4:1"]);
  });
});

describe("what it is made of", () => {
  test("nothing said of it is as the table has it, at 60 frames a second", () => {
    const color = [1, 0.8, 0, 1];
    const of = (header: string): unknown[] => { const t = into(header); return [t.kind, t.length, t.values, t.colors, t.ease]; };
    expect(of("transition fade")).toEqual(["fade", 12, [], [], EASINGS.soft]);
    expect(of("transition blur")).toEqual(["blur", 16, [40], [], EASINGS.linear]);
    expect(of("transition wipe")).toEqual(["wipe", 12, [0], [], EASINGS.pro]);
    expect(of("transition zoom")).toEqual(["zoom", 16, [], [], EASINGS.pro]);
    expect(of("transition glow sun")).toEqual(["glow", 6, [], [color], EASINGS.linear]);
    expect(of("transition scramble")).toEqual(["scramble", 36, [8, 180], [], EASINGS.linear]);
    expect(of("transition blocks sun")).toEqual(["blocks", 14, [], [color], EASINGS.linear]);
  });

  test("a length in frames is so many of the piece's own, and one that is not written is a time", () => {
    const thirty = SIXTY.replace("@60", "@30");
    expect([into("transition fade", thirty).length, into("transition fade 12f", thirty).length]).toEqual([6, 12]);
    // At a rate at which the time is less than a frame it takes one.
    expect(into("transition glow sun", SIXTY.replace("@60", "@5")).length).toBe(1);
  });

  test("what a name needs, and what it can have after its length", () => {
    expect(into("transition blur 12px 10f")).toMatchObject({ length: 10, values: [12] });
    expect(into("transition blur 10f")).toMatchObject({ length: 10, values: [40] });
    expect(into("transition blur 12")).toMatchObject({ length: 16, values: [12] });
    expect(into("transition wipe 90deg")).toMatchObject({ length: 12, values: [90] });
    expect(into("transition wipe -45deg 10f")).toMatchObject({ length: 10, values: [-45] });
    expect(into("transition scramble 20f rows 5 bars sun, #0000ff, white")).toMatchObject({ length: 20, values: [5, 180], colors: [[1, 0.8, 0, 1], [0, 0, 1, 1], [1, 1, 1, 1]] });
    expect(into("transition scramble bars sun rows 5")).toMatchObject({ length: 36, values: [5, 180], colors: [[1, 0.8, 0, 1]] });
    expect(into("transition scramble 0deg 20f rows 5")).toMatchObject({ length: 20, values: [5, 0] });
    expect(["0deg", "180deg", "-180deg", "360deg", "540deg", "90deg", "270deg", "-90deg", "-360deg"].map((way) => into(`transition scramble ${way}`).values[1])).toEqual([0, 180, 180, 0, 180, 90, 270, 270, 0]);
    expect(into("transition blocks sun, ink 20f")).toMatchObject({ length: 20, colors: [[1, 0.8, 0, 1], [17 / 255, 17 / 255, 17 / 255, 1]] });
    expect(into("transition zoom ease arrive").ease).toEqual(EASINGS.arrive);
    expect(into("transition zoom 10f ease bezier(0.2, 0.8, 0.2, 1)").ease).toEqual({ kind: "bezier", p: [0.2, 0.8, 0.2, 1] });
  });

  test("it stands anywhere among the options of the header", () => {
    const written = ["for 1s transition wipe 90deg 4f ease arrive", "transition wipe 90deg 4f ease arrive for 1s", 'transition wipe 90deg 4f ease arrive origin 1 2 3 for 1s intent "x"', 'origin 1 2 3 transition wipe 90deg 4f ease arrive intent "x" for 1s'];
    for (const header of written) {
      const [, b] = compileOk(`${SIXTY}scene a for 1s\nscene b ${header}\n`).scenes;
      expect(b, header).toMatchObject({ start: 56, end: 116, transition: { kind: "wipe", length: 4, values: [90], ease: EASINGS.arrive } });
    }
  });

  test("lets and calculations are worked out in it", () => {
    const top = `${SIXTY}let d = 4f\nlet way = 90deg\nlet lamp = sun\n`;
    expect(into("transition wipe way d", top)).toMatchObject({ length: 4, values: [90] });
    expect(into("transition wipe (way / 2) (d * 2)", top)).toMatchObject({ length: 8, values: [45] });
    expect(into("transition glow lamp d", top)).toMatchObject({ length: 4, colors: [[1, 0.8, 0, 1]] });
    expect(into("transition scramble rows (2 + 3) bars lamp, mix(sun, ink, 50%)", top).values).toEqual([5, 180]);
    expect(into("transition scramble (way * 2) d", top)).toMatchObject({ length: 4, values: [8, 180] });
    // Each of them is used by that, so that none is said to be unused.
    expect(codesOf(two("transition wipe way d", top.replace("palette sun #ffcc00, ink #111111\n", "").replace("let lamp = sun\n", "")))).toEqual([]);
  });

  test("a colour that the new scene changes keeps its name, and any other is a colour", () => {
    const src = `${SIXTY}scene a for 1s:\n  palette ink red\nscene b for 1s transition blocks sun, ink 10f:\n  palette sun white\n  bg sun\n`;
    expect(compileOk(src).scenes[1]!.transition!.colors).toEqual([{ name: "sun", alpha: 1 }, [17 / 255, 17 / 255, 17 / 255, 1]]);
  });

  test("a colour in place is told from an ID at the end of the line", () => {
    const [a, b] = ["transition glow #fff", "transition fade #fff"].map((header) => compile(inputOf(`${SIXTY}scene a for 1s\nscene b for 1s ${header}\n`)).timeline!);
    expect([a!.scenes[1]!.transition!.colors, Object.keys(a!.statements)]).toEqual([[[1, 1, 1, 1]], []]);
    expect(Object.keys(b!.statements)).toEqual(["fff"]);
    expect(Object.keys(compileOk(two("transition blocks #fff, #000").replace("#000:", "#000:  #cut")).statements)).toContain("cut");
  });

  test("the chance in it goes by the scene and by the seed of the piece, and by nothing else", () => {
    const seed = (header: string, top = SIXTY): number => into(header, top).seed;
    const first = seed("transition scramble");
    expect(first).toBeGreaterThan(0);
    expect(seed("transition scramble 20f rows 4")).toBe(first);
    expect(seed("transition scramble", `${SIXTY}seed 7\n`)).not.toBe(first);
    const three = compileOk(`${two("transition scramble", SIXTY)}scene c for 1s transition scramble 10f\n`);
    expect(three.scenes[1]!.transition!.seed).toBe(first);
    expect(three.scenes[2]!.transition!.seed).not.toBe(first);
    expect(seed("transition fade")).toBe(0);
  });
});

describe("the formatter", () => {
  const line = (header: string): string => formatUnchecked(`scene b ${header}\n`, "t.vs").trimEnd();
  it.each([
    ["transition   fade 12f for 1s", "for 1s transition fade 12f"],
    ['transition wipe 90 12f ease arrive intent "x" for 1s origin 1 2 3', 'for 1s origin 1px 2px 3px intent "x" transition wipe 90deg 12f ease arrive'],
    ["for 1s transition blur 40", "for 1s transition blur 40px"], ["for 1s transition blur 12f", "for 1s transition blur 12f"],
    ["for 1s transition scramble 32f bars sun ,ink,  lime rows 8 ease depart", "for 1s transition scramble 32f rows 8 bars sun, ink, lime ease depart"],
    ["for 1s transition blocks sun,#FFF 14f", "for 1s transition blocks sun, #FFF 14f"], ["for 1s transition glow (alpha(sun, 50%)) (2f*3)", "for 1s transition glow alpha(sun, 50%) (2f * 3)"],
    ["for 1s transition zoom 16f ease bezier(.2,.8,.2,1)", "for 1s transition zoom 16f ease bezier(0.2, 0.8, 0.2, 1)"],
  ])("prints %s", (from, to) => {
    expect(line(from)).toBe(`scene b ${to}`);
    expect(line(to)).toBe(`scene b ${to}`);
    expect(format(`scene b ${from}\n`, "t.vs")).toBe(`scene b ${to}\n`);
  });
});
