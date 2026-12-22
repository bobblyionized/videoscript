import { describe, expect, it } from "vitest";
import { workedOn } from "../../../../tests/helpers/time.js";
import { compile, type CompileInput } from "../compile/compile.js";
import { applyFixes } from "../fix.js";
import { format } from "../fmt.js";
import { compileOk, inputOf } from "../testing.js";
import type { Layer } from "../timeline/ir.js";

/** The line is line 5 and starts at column 5. */
const text = (line: string) => `project "t" 100x100 @10\nlet lift = 10px\nscene a for 1s:\n  rect 10 10:\n    ${line}\n`;
const input = (source: string): CompileInput => inputOf(source);

/** The values the layers of a script have on their first frame, by track. */
const rest = (layer: Layer): Record<string, number> => Object.fromEntries(Object.entries(layer.tracks).map(([name, track]) => [name, track!.keys[0]!.v]));
const at = (line: string): Record<string, number> => rest(compileOk(text(line)).layers[0]!);
/** The errors of a script, without its warnings: most of these lines leave a let unused. */
const errorsOf = (source: string) => compile(input(source)).diagnostics.filter((d) => d.severity === "error");
const codes = (source: string): string[] => errorsOf(source).map((d) => `${d.code} ${d.line}:${d.col}`);
const codesFor = (line: string): string[] => codes(text(line));
const messageFor = (line: string): string => errorsOf(text(line))[0]!.message;
/** A line once every fix has been put in. */
const fixed = (line: string): string => applyFixes(text(line), compile(input(text(line))).diagnostics).split("\n")[4]!.trim();

/** When the element of a line starts, in a piece with a mark. */
function startOf(line: string, { tempo, hit, fps }: { tempo: number; hit: string; fps: number }): number {
  return compileOk(`project "t" 100x100 @${fps}\ntempo ${tempo}\nmark hit at ${hit}\nscene a for 9s:\n  ${line}\n`).layers[0]!.start;
}
const wordsOf = (line: string): string | null => compileOk(`project "t" 100x100 @10\nscene a for 1s:\n  ${line}\n`).layers[0]!.words;

describe("calculations", () => {
  it.each([
    ["rotate (3 * 30deg)", { rotate: 90 }],
    ["rotate (-(10deg + 5deg) / 3)", { rotate: -5 }],
    ["pos (50% - 40px) (100% / 4)", { posX: 10, posY: 25 }],
    ["pos (lift + 5px) max(3px, 7px)", { posX: 15, posY: 7 }],
    ["pos 10px -5px", { posX: 10, posY: -5 }], // two values, as before
    ["pos (10px -5px) 0px", { posX: 5, posY: 0 }], // one sum: brackets mean arithmetic
    ["rotate if(2 > 1, 10deg, 20deg)", { rotate: 10 }],
    ["rotate pick(4, 10deg, 20deg, 30deg)", { rotate: 20 }],
    ["rotate (90deg * sin(30deg))", { rotate: 45 }],
  ])("reads %s", (line, want) => expect(at(line)).toMatchObject(want));

  it.each([
    ["rotate 3 * 30deg", "E110 5:14"], ["rotate (10deg + 5px)", "E214 5:12"], ["rotate (1deg / 0)", "E214 5:12"],
    ["pos (10px * 10px) 0px", "E214 5:9"], ["rotate wobbly(3)", "E201 5:12"], ["rotate $i", "E201 5:12"],
  ])("says what is wrong with %s", (line, code) => expect(codesFor(line)).toEqual([code]));

  it("offers the brackets as a fix", () => expect(fixed("rotate 3 * 30deg")).toBe("rotate (3 * 30deg)"));
  it("adds beats to frames in a time", () => expect(startOf("rect 10 10 at (hit + 1b - 2f)", { tempo: 60, hit: "1s", fps: 10 })).toBe(18));
  it("joins text", () => expect(wordsOf('text ("No. " + pad(3 + 1, 2))')).toBe("No. 04"));
  it("says how a number becomes one", () => {
    const [error] = errorsOf('project "t" 100x100 @10\nscene a for 1s:\n  repeat 3:\n    text $i\n');
    expect(error).toMatchObject({ code: "E204", line: 4, message: expect.stringContaining('join it to one, as in ("" + 3)') });
    expect(wordsOf('text ("" + 3)')).toBe("3");
  });
  it("gives the same random number for the same place in the piece", () => {
    const a = at("pos rand(-50px, 50px) rand(-50px, 50px)");
    expect(at("pos rand(-50px, 50px) rand(-50px, 50px)")).toEqual(a); // the same script, the same number
    expect(a.posX).not.toBe(a.posY); // two calls, two numbers
    expect(at("# a line above\n    pos rand(-50px, 50px) rand(-50px, 50px)")).toEqual(a);
  });
});

describe("operators", () => {
  it.each([
    ["(1 + 2 * 3)", 7], ["((1 + 2) * 3)", 9], ["(10 - 2 - 3)", 5], ["(10 -2 * 3)", 4], ["(12 / 2 / 3)", 2], ["(2 - -3)", 5], ["(-lift2 + 1)", -3],
    ["(- 4)", -4], ["(-(-4))", 4], ["(3 * -2)", -6], ["(((5)))", 5], ["(1/4+0.25)", 0.5], ["(0.1 + 0.2)", 0.3], ["(2deg * 3 + 1)", 7],
    ["(1 < 2)", 1], ["(2 <= 2)", 1], ["(3 > 4)", 0], ["(3 >= 4)", 0], ["(0.1 + 0.2 == 0.3)", 1], ["(1 != 1)", 0], ["((1 < 2) == 1)", 1],
    ["(($0 == 0) * 3)", 3],
  ])("%s is %d", (value, want) => {
    const source = `project "t" 100x100 @10\nlet lift2 = 4\nlet zero = 0\nscene a for 1s:\n  rect 10 10:\n    rotate ${value.replace("$0", "zero")}\n`;
    expect(compileOk(source).layers[0]!.tracks.rotate!.keys[0]!.v).toBe(want);
  });

  it("takes any units that can stand in the same place, and converts each where it is used", () => {
    expect(at("pos (50% + 10) (25% + 25% - 5px)")).toMatchObject({ posX: 60, posY: 45 });
    expect(at("scale (0.5 + 25%)")).toMatchObject({ scaleX: 0.75 });
    expect(startOf("rect 1 1 at (1b + 2f + 100ms + 1s)", { tempo: 60, hit: "0s", fps: 10 })).toBe(23);
    // A sum of two units means different things to the two axes, and is not worked out before it is known which.
    expect(rest(compileOk('project "t" 200x100 @10\nlet place = (50% - 10px)\nscene a for 1s:\n  rect 9 9:\n    pos place place\n').layers[0]!)).toEqual({ posX: 90, posY: 40 });
  });

  it("scales and turns a sum around as a whole", () => {
    expect(at("pos ((50% - 10px) * 2) (-(10% - 30px))")).toMatchObject({ posX: 80, posY: 20 });
    expect(at("pos ((50% - 10px) / 2) mix(0px, 50% + 10px, 50%)")).toMatchObject({ posX: 20, posY: 30 });
  });

  it.each([
    ["rotate (5deg * 2deg)", "one of the two"], ["rotate (5deg / 2deg)", "divided by a plain number"], ["rotate (1deg < 2px)", "compare"],
    ["rotate (1s + 2)", "a time"], ["rotate (red + 1)", '"red" is a colour'], ["rotate (#fff * 2)", "a colour"], ['rotate ("a" * 2)', "a text"],
  ])("says why there is no result: %s", (line, part) => expect(messageFor(line)).toContain(part));

  it("does not blame a name for the calculation it is in, but for itself", () => {
    expect(codesFor("rotate (3 * lifd)")).toEqual(["E201 5:17"]);
    expect(errorsOf(text("rotate (3 * lifd)"))[0]).toMatchObject({ suggestion: "lift" });
    expect(codesFor("rotate (3 * mxa(1, 2))")).toEqual(["E201 5:17"]);
    expect(fixed("rotate (3 * maxx(1, 2))")).toBe("rotate (3 * max(1, 2))");
  });

  it("offers the brackets wherever a value stands, and for all of the calculation", () => {
    expect(fixed("pos lift + 5px 20px")).toBe("pos (lift + 5px) 20px");
    expect(fixed("pos 1px 2 * (3px + 1px) - 4px")).toBe("pos 1px (2 * (3px + 1px) - 4px)");
    expect(fixed("opacity 0% -> 100% over 2 * 3f")).toBe("opacity 0% -> 100% over (2 * 3f)");
    expect(fixed("rotate 2 * max(1deg, 2deg) at 1f")).toBe("rotate (2 * max(1deg, 2deg)) at 1f");
    expect(fixed("rotate 9deg at 2 * 3f + 1f")).toBe("rotate 9deg at (2 * 3f + 1f)");
    expect(fixed("rotate 9deg at 2f+3f-1f")).toBe("rotate 9deg at (2f + 3f - 1f)");
    expect(fixed("rotate 2 *")).toBe("rotate 2 *"); // half a calculation has no fix
    expect(codesFor("rotate 2 *")).toEqual(["E110 5:14"]);
  });

  it.each([
    ["rotate (3deg", "E110 5:17"], ["rotate ()", "E110 5:13"], ["rotate (3deg 4deg)", "E110 5:18"], ["rotate (3deg +)", "E110 5:19"], ["rotate max(1deg,)", "E110 5:21"],
    ["rotate if(1 = 1, 2deg, 3deg)", "E110 5:17"], ["rotate (1 < 2 < 3)", "E110 5:19"], ["rotate max (1deg, 2deg)", "E110 5:21"], ["rotate (at + 1)", "E110 5:13"],
  ])("reads no half of a bracket: %s", (line, code) => expect(codesFor(line)).toEqual([code]));

  it("puts right a comparison with one sign too few, and a space before a function's bracket", () => {
    expect(fixed("rotate if(1 = 1, 2deg, 3deg)")).toBe("rotate if(1 == 1, 2deg, 3deg)");
    expect(fixed("rotate max (1deg, 2deg)")).toBe("rotate max(1deg, 2deg)");
  });
});

describe("functions", () => {
  it.each([
    ["min(3, 1, 2)", 1], ["max(3, 1, 2)", 3], ["max(4)", 4], ["clamp(5, 1, 3)", 3], ["clamp(0, 1, 3)", 1], ["clamp(2, 1, 3)", 2],
    ["abs(-4deg)", 4], ["round(2.5)", 3], ["round(-2.5)", -2], ["floor(2.9deg)", 2], ["ceil(2.1)", 3], ["floor(0.7 / 0.1)", 7],
    ["mod(7, 3)", 1], ["mod(-1, 3)", 2], ["mod(50deg, 40deg)", 10], ["sin(90)", 1], ["cos(60deg)", 0.5], ["cos(90)", 0],
    ["if(0, 1, 2)", 2], ["if(1, 1, 2)", 1], ["pick(0, 5, 6)", 5], ["pick(-1, 5, 6, 7)", 7], ["pick(1.9, 5, 6, 7)", 6],
    ["mix(10, 20, 0.25)", 12.5], ["mix(10deg, 20deg, 50%)", 15], ["rand(4, 4)", 4], ["max(1s, 500ms) == 1s", 1],
  ])("%s is %d", (call, want) => expect(at(`rotate ${call.includes("==") ? `(${call})` : call}`).rotate).toBe(want));

  it("does not work out what is not taken", () => {
    expect(at("rotate if(1 == 1, 5deg, 1deg / 0)").rotate).toBe(5);
    expect(at("rotate pick(0, 5deg, 1deg / 0)").rotate).toBe(5);
    // A number that is not drawn keeps its place, so the next one stays what it was.
    expect(at("pos if(1, 0px, rand(0px, 9px)) rand(0px, 99px)").posY).toBe(at("pos if(0, 0px, rand(0px, 9px)) rand(0px, 99px)").posY);
  });

  it("writes numbers with leading zeros", () => {
    for (const [value, want] of [["pad(7, 3)", "007"], ["pad(1234, 2)", "1234"], ["pad(-4, 2)", "-04"], ['("x" + 3 + "y" + 0.5)', "x3y0.5"], ['if(1, "a", "b")', "a"]] as const) {
      expect(wordsOf(`text ${value}`), value).toBe(want);
    }
  });

  it("mixes two colours, and thins one", () => {
    const fill = (value: string) => compileOk(text(`fill ${value}`)).layers[0]!.fill;
    expect(fill("mix(red, blue, 0%)")).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
    expect(fill("mix(red, blue, 1)")).toEqual({ kind: "solid", color: [0, 0, 1, 1] });
    expect(fill("alpha(red, 40%)")).toEqual({ kind: "solid", color: [1, 0, 0, 0.4] });
    expect(fill("alpha(alpha(red, 50%), 50%)")).toEqual({ kind: "solid", color: [1, 0, 0, 0.25] });
    expect(fill("linear(red, alpha(red, 0%), 90deg)")).toMatchObject({ kind: "linear", stops: [{ color: [1, 0, 0, 1] }, { color: [1, 0, 0, 0] }] });
    const [r, g, b, a] = (fill("mix(black, white, 50%)") as { color: number[] }).color;
    expect([r, g, b].map((v) => Math.round(v! * 255))).toEqual([99, 99, 99]);
    expect(a).toBe(1);
  });

  it.each([
    ["rotate min()", "E214 5:12"], ["rotate clamp(1, 2)", "E214 5:12"], ["rotate abs(1, 2)", "E214 5:12"], ["rotate min(1deg, 2px)", "E214 5:12"], ["rotate mod(1, 0)", "E214 5:12"],
    ["rotate sin(3px)", "E214 5:12"], ["rotate round(5px + 10%)", "E214 5:12"], ["rotate mix(1deg, red, 50%)", "E214 5:12"], ["rotate mix(1deg, 2deg, 3px)", "E214 5:12"],
    ["rotate pad(1.5, 2)", "E214 5:12"], ["rotate pick(1)", "E214 5:12"], ["rotate alpha(3, 50%)", "E214 5:12"], ["rotate rand(1deg, 2px)", "E214 5:12"], ["rotate pad(1, 2)", "E204 5:12"],
    ["fill alpha(rde, 50%)", "E201 5:16"], ["fill mix(red, 3, 50%)", "E214 5:10"], ["fill alpha(red, 150%)", "E214 5:10"],
  ])("says what a function takes: %s", (line, code) => expect(codesFor(line)).toEqual([code]));
  it("shows how the function is written", () => expect(messageFor("rotate clamp(1, 2)")).toContain("clamp(X, LOW, HIGH)"));
});

describe("random numbers", () => {
  const seeded = (seed: string, body: string) => compileOk(`project "t" 100x100 @10\n${seed}\nscene a for 1s:\n${body}`).layers.map(rest);
  const rect = "  rect 10 10:\n    rotate rand(0deg, 360deg)\n";

  it("belong to the seed, and one is the seed of a piece that has none", () => {
    expect(seeded("seed 1", rect)).toEqual(seeded("", rect));
    expect(seeded("seed 2", rect)).not.toEqual(seeded("", rect));
  });
  it("belong to the element: another before it leaves them alone when it has an ID, and no two elements share one", () => {
    const named = "  rect 10 10:  #r\n    rotate rand(0deg, 360deg)\n";
    const [own] = seeded("", named);
    expect(seeded("", `  rect 5 5\n${named}`)[1]).toEqual(own);
    expect(seeded("", `  # note\n\n${rect}`)).toEqual(seeded("", rect));
    const [a, b] = seeded("", rect + rect);
    expect(a).not.toEqual(b);
  });
  it("differ from one statement on a property to the next", () => {
    const [layer] = compileOk(text("rotate rand(0deg, 360deg)\n    rotate rand(0deg, 360deg) at 5f")).layers;
    const [first, second] = layer!.tracks.rotate!.keys;
    expect(first!.v).not.toBe(second!.v);
  });
  it("are the same wherever they are given the same seed of their own", () => {
    const { posX, posY } = at("pos rand(0px, 100px, 7) rand(0px, 100px, 7)");
    expect(posX).toBe(posY);
    expect(at("pos rand(0px, 100px, 8) 0px").posX).not.toBe(posX);
  });
  it("stay between the two numbers, and fill what is between them", () => {
    const body = Array.from({ length: 400 }, () => "  rect 1 1:\n    rotate rand(-10deg, 30deg)\n").join("");
    const all = seeded("", body).map((r) => r.rotate!);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(-10);
    expect(Math.min(...all)).toBeLessThan(-8);
    expect(Math.max(...all)).toBeLessThanOrEqual(30);
    expect(Math.max(...all)).toBeGreaterThan(28);
  });
  it("draw a let once", () => {
    const [a, b] = compileOk('project "t" 100x100 @10\nlet turn = rand(0deg, 360deg)\nscene a for 1s:\n  rect 1 1:\n    rotate turn\n  rect 1 1:\n    rotate (turn + 0deg)\n').layers.map(rest);
    expect(a).toEqual(b);
  });
  it.each([["seed 1.5", "E209 2:6"], ["seed 3px", "E204 2:6"], ["seed 1\nseed 2", "E206 3:1"], ["seed", "E110 2:5"]])("say what a seed is: %s", (seed, code) => {
    expect(codes(`project "t" 100x100 @10\n${seed}\nscene a for 1s:\n${rect}`)).toEqual([code]);
  });
});

describe("where a calculation can stand", () => {
  const compiled = (body: string) => compileOk(`project "t" 200x100 @10\npalette ink #102030, paper mix(ink, white, 50%)\ntempo (60 * 2)\nmark hit at 1s\nlet half = (100% / 2)\nlet two = (1 + 1)\n${body}`);

  it("a header, a duration, a time, a paint, the camera, a let and a palette", () => {
    const tl = compiled(`lens (20 + 15)
bg mix(ink, paper, 50%)
scene a for (two * 1s):
  rect (4 * two) max(1, 5) radius (two + 1) at (hit + 2f) for (3f * two):
    size (4px * two) 5px -> (8px * two) 5px over (two * 2f)
  zoom (half * 3)
  flash alpha(white, half) (two * 1f) at (hit - 1f)
scene b for 1s origin (half + 5px) (two * 3px) 0
`);
    expect(tl.camera.lens).toBe(35);
    expect(tl.tempo).toMatchObject({ bpm: 120 });
    expect(tl.duration).toBe(30);
    expect(tl.scenes[1]!.origin).toEqual([105, 6, 0]);
    const rect = tl.layers.find((l) => l.kind === "shape")!;
    expect(rect).toMatchObject({ start: 12, end: 18, shape: { w: 8, h: 5, radius: 3 } });
    expect(rect.tracks.w!.keys.map((k) => [k.f, k.v])).toEqual([[12, 8], [16, 16]]);
    expect(tl.scenes[0]!.camera.zoom!.keys[0]!.v).toBe(1.5);
    expect(tl.finish.flash!.keys.map((k) => [k.f, k.v])).toEqual([[0, 0], [9, 0.5], [11, 0]]);
  });

  it("the edge of a scene and the end of a block", () => {
    const tl = compiled("scene a for 2s:\n  rect 5 5 at (end - 1s - 2f)\n  rect 5 5 at (a.start + 3f)\n  rect 5 5 at if(two == 2, hit, end)\n  rect 5 5 at max(2f, 4f)+1f\n");
    expect(tl.layers.map((l) => l.start)).toEqual([8, 3, 10, 5]);
  });

  it.each([
    ["mark late at (hitt + 1f)", "E205 7:15"], ["let late = (hit + 1f)", "E214 7:12"], ["mark late at (hit * 2)", "E214 7:14"], ["mark late at (hit - hit)", "E214 7:14"],
    ["let late = (late + 1)", "E201 7:5"], ["let a = (b + 1)\nlet b = (a + 1)", "E201 7:5"], ["let a = (hlaf + 1)", "E201 7:10"],
  ])("says what cannot be worked out: %s", (line, code) => {
    expect(codes(`project "t" 200x100 @10\npalette ink #102030, paper white\ntempo 60\nmark hit at 1s\nlet half = 50%\nlet two = 2\n${line}\nscene a for 2s:\n  rect 5 5\n`)).toEqual([code]);
  });
  it("a let that has no result is reported once, however often it is used", () => {
    expect(codes('project "t" 100x100 @10\nlet a = (1px / 0)\nscene s for 1s:\n  rect 5 5:\n    pos a a\n    rotate (a * 2)\n  rect a 5\n')).toEqual(["E214 2:9"]);
  });

  it("counts a name in a calculation as used, also where it is not taken", () => {
    const warnings = compile(input('project "t" 100x100 @10\npalette ink #111111, paper white\nlet a = 1\nlet b = 2\nlet c = 3\nscene s for 1s:\n  rect 5 5:\n    rotate if(1, a, b)\n    fill pick(0, ink, paper)\n')).diagnostics;
    expect(warnings.map((d) => `${d.code} ${d.line}:${d.col}`)).toEqual(["W401 5:5"]);
  });

  it("is one value in a row of values", () => {
    expect(at("pos lift (2px + 3px)")).toMatchObject({ posX: 10, posY: 5 });
    expect(codesFor("pos lift(2px + 3px)")).toEqual(["E201 5:9"]);
    expect(codesFor("pos (1px + 2px)")).toEqual(["E110 5:9"]);
  });
});

describe("a calculation nobody could mean", () => {
  it("is refused when its result is too large, on the way there too", () => {
    expect(codesFor("rotate (1000000 * 1000000deg)")).toEqual(["E209 5:12"]);
    expect(codesFor("rotate (1000000000deg * 1000000000 * 1000000000 * 0)")).toEqual(["E209 5:12"]);
    expect(at("rotate (500000000deg + 500000000deg)").rotate).toBe(1e9);
  });

  it("is refused when it is too long or too deep, without a crash", () => {
    const quick = (line: string): string[] => {
      let found: string[] = [];
      expect(workedOn(() => void (found = codesFor(line)))).toBeLessThan(1000);
      return found.map((c) => c.split(" ")[0]!);
    };
    expect(quick(`rotate ${"(".repeat(20000)}1${")".repeat(20000)}`)).toEqual(["E209"]);
    expect(quick(`rotate ${"abs(".repeat(20000)}1${")".repeat(20000)}`)).toEqual(["E209"]);
    expect(quick(`fill ${"linear(red, ".repeat(20000)}`)).toEqual(["E209"]);
    expect(quick(`rotate (${"1 + ".repeat(50000)}1)`)).toEqual(["E209"]);
    expect(quick(`rotate (${"- ".repeat(50000)}1)`)).toEqual(["E209"]);
    expect(at(`rotate (${"1 + ".repeat(300)}1)`).rotate).toBe(301);
    expect(at(`rotate ${"(1 + ".repeat(20)}1${")".repeat(20)}`).rotate).toBe(21);
  });

  it("does not fill the memory by way of lets that double", () => {
    const doubling = (first: string, join: (name: string) => string): string =>
      `project "t" 100x100 @10\nlet a0 = ${first}\n${Array.from({ length: 60 }, (_, i) => `let a${i + 1} = ${join(`a${i}`)}\n`).join("")}scene s for 1s:\n`;
    expect(workedOn(() => {
      expect(codes(`${doubling('"xxxxxxxx"', (a) => `(${a} + ${a})`)}  text a60\n`).map((c) => c.split(" ")[0])).toEqual(["E209"]);
      expect(codes(`${doubling("red", (a) => `mix(${a}, ${a}, 50%)`)}  rect 1 1:\n    fill a60\n`).map((c) => c.split(" ")[0])).toEqual(["E209"]);
    })).toBeLessThan(1000);
  });
});

describe("the studies' calculations", () => {
  it.each([
    ["rotate (30deg / -2)", { rotate: -15 }],
    ["pos 0px 0px (2 * -7px)", { posZ: -14 }],
    ["scale (70% + 25% * 2)", { scaleX: 1.2, scaleY: 1.2 }],
    ["pos 50% (28% + 1 * 44%)", { posX: 50, posY: 72 }],
  ])("%s", (line, want) => expect(at(line)).toMatchObject(want));
  it("heights of a row of bars, and blocks of two sizes", () => {
    const shape = (header: string) => compileOk(`project "t" 100x100 @10\nlet i = 3\nscene a for 1s:\n  ${header}\n`).layers[0]!.shape as { w: number; h: number };
    const bar = shape("rect 7 (20 + 70 * abs(sin(i * 41deg)) * rand(0.4, 1))");
    expect(bar.h).toBeGreaterThan(20 + 70 * 0.838 * 0.4);
    expect(bar.h).toBeLessThan(90);
    const { w, h } = shape("rect rand(20, 130) pick(floor(rand(0, 3)), 44, 44, 8)");
    expect(w).toBeGreaterThanOrEqual(20);
    expect(w).toBeLessThanOrEqual(130);
    expect([44, 8]).toContain(h);
  });
});

describe("the form of a calculation", () => {
  it.each([
    ["rotate ( 3*30deg )", "rotate (3 * 30deg)"], ["rotate (3*(30deg))", "rotate (3 * 30deg)"], ["rotate ((3*30deg))", "rotate (3 * 30deg)"], ["rotate ((1+2)*3deg)", "rotate ((1 + 2) * 3deg)"],
    ["rotate (1deg-(2deg-3deg))", "rotate (1deg - (2deg - 3deg))"], ["rotate ((1deg-2deg)-3deg)", "rotate (1deg - 2deg - 3deg)"], ["rotate (10deg -5deg)", "rotate (10deg - 5deg)"],
    ["rotate max( 1deg,2deg )", "rotate max(1deg, 2deg)"], ["rotate (max(1deg,2deg))", "rotate max(1deg, 2deg)"], ["rotate (5deg)", "rotate 5deg"], ["rotate (5)", "rotate 5deg"],
    ["rotate (-lift)", "rotate (-lift)"], ["rotate (- (1deg + 2deg))", "rotate (-(1deg + 2deg))"], ["rotate (-(-lift))", "rotate (-(-lift))"], ["rotate (2deg - -3deg)", "rotate (2deg - -3deg)"],
    ["rotate if(1<2,1deg,2deg)", "rotate if(1 < 2, 1deg, 2deg)"], ["rotate ((1<2)==(2>1))", "rotate ((1 < 2) == (2 > 1))"], ["rotate (6deg/(2*3))", "rotate (6deg / (2 * 3))"],
    ["rotate ( $i*3deg )", "rotate ($i * 3deg)"], ["rotate ($i)", "rotate $i"], ["fill mix( #FFF,ink , 3% )", "fill mix(#FFF, ink, 3%)"], ["fill linear(mix(red,blue,0.5),red)", "fill linear(mix(red, blue, 0.5), red)"],
    ["rotate 1deg at (hit+1b-2f)", "rotate 1deg at (hit + 1b - 2f)"], ["rotate 1deg at $d+2f", "rotate 1deg at $d+2f"], ["rotate 1deg -> 2deg over (2*3f)", "rotate 1deg -> 2deg over (2 * 3f)"],
  ])("%s", (line, want) => {
    const out = format(text(line), "t.vs");
    expect(out.split("\n")[4]!.trim()).toBe(want);
    expect(format(out, "t.vs")).toBe(out);
  });
  it("of a header, a text and a seed", () => {
    const messy = 'project "t" 10x10 @10\nseed  5\nscene a for ( 2*1s ):\n  rect (2*3)  4 radius (1+1) at (2f*2) for ( 9f-1f )\n  text ( "No. "+pad(3,2) )\n  path  ("M 0 0"+" L 1 1")\n';
    expect(format(messy, "t.vs")).toBe('project "t" 10x10 @10\nseed 5\nscene a for (2 * 1s):\n  rect (2 * 3) 4 radius (1 + 1) at (2f * 2) for (9f - 1f)\n  text ("No. " + pad(3, 2))\n  path ("M 0 0" + " L 1 1")\n');
  });
});
