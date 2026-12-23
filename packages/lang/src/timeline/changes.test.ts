import { readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { compile } from "../compile/compile.js";
import { compileOk, inputOf } from "../testing.js";
import { changedFrames, compared, later, looksSame, movedScenes } from "./changes.js";
import type { Timeline } from "./ir.js";
import { layerIndex } from "./placement.js";
import { frameRecipe } from "./recipe.js";

const piece = (body: string, head = "100x100 @10"): ReturnType<typeof compileOk> => compileOk(`project "t" ${head}\n${body}`);

describe("changedFrames", () => {
  it("finds the frames that an edit changes", () => {
    const dim = (o: string) => piece(`scene a for 1s:\n  rect 4 4:\n    opacity 100%\n    opacity ${o} at 5f\n`);
    expect(changedFrames(dim("50%"), dim("60%"))).toEqual([{ from: 5, to: 10 }]);
    expect(changedFrames(dim("50%"), dim("50%"))).toEqual([]);
  });

  it("joins runs with a short rest between them, and keeps those apart that are far from each other", () => {
    const blinks = (second: number, on: string) => piece(`scene a for 5s:\n  rect 4 4 for 2f:\n    opacity ${on}\n  rect 4 4 at ${second}f for 2f:\n    opacity ${on}\n`);
    expect(changedFrames(blinks(7, "50%"), blinks(7, "60%"))).toEqual([{ from: 0, to: 9 }]);
    expect(changedFrames(blinks(8, "50%"), blinks(8, "60%"))).toEqual([{ from: 0, to: 2 }, { from: 8, to: 10 }]);
  });

  it("sees what a layer is, not what it is called or where it stands in the script", () => {
    const a = piece("scene a for 1s:\n  rect 4 4:  #x\n    pos 20px 20px\n  rect 9 9:\n    pos 80px 80px\n");
    const b = piece("scene b for 1s:\n  # moved\n\n  rect 4 4:  #y\n    pos 20px 20px\n  rect 9 9:\n    pos 80px 80px\n");
    expect(changedFrames(a, b)).toEqual([]);
  });

  it("follows a change of the group into what is in it", () => {
    const at = (x: number) => piece(`scene a for 2s:\n  group:  #g\n    pos ${x}px 0px\n    rect 4 4 at 5f for 3f:\n      pos 3px 3px\n`);
    expect(changedFrames(at(1), at(2))).toEqual([{ from: 5, to: 8 }]);
  });

  it("sees the camera, the light and what lies behind", () => {
    const body = (line: string) => piece(`scene a for 1s:\n  bg red\n  rect 4 4\nscene b for 1s:\n  bg red\n  ${line}\n  rect 4 4\n`);
    const plain = body("bg red");
    for (const line of ["zoom 120%", "exposure 1", "bg blue", "flash white 3f"]) expect(changedFrames(plain, body(line)).map((r) => r.from), line).toEqual([10]);
  });

  it("knows a piece that has become longer, shorter, larger or slower", () => {
    const long = (s: number, head?: string) => piece(`scene a for ${s}s:\n  bg red\n`, head);
    expect(changedFrames(long(1), long(2))).toEqual([{ from: 10, to: 20 }]);
    // What is gone has no frame that could be shown.
    expect(changedFrames(long(2), long(1))).toEqual([]);
    expect(changedFrames(long(1), long(1, "200x100 @10"))).toEqual([{ from: 0, to: 10 }]);
    expect(changedFrames(long(1), long(1, "100x100 @20"))).toEqual([{ from: 0, to: 20 }]);
  });

  it("finds a new letter where it is, and not in all the piece", () => {
    const say = (words: string) => piece(`scene a for 1s:\n  text "one"\nscene b for 1s:\n  text "${words}"\nscene c for 1s:\n  text "one"\n`);
    const more = (tl: Timeline): Timeline => ({ ...tl, glyphs: { ...tl.glyphs, "Inter:700:9:0123abcd": "M0 0H9V9Z" } });
    expect(changedFrames(say("two"), more(say("two")))).toEqual([]);
    expect(changedFrames(say("two"), more(say("three")))).toEqual([{ from: 10, to: 20 }]);
    // Other letters that take up just as much room, and the same ones in another order.
    expect(changedFrames(say("two"), say("twe"))).toEqual([{ from: 10, to: 20 }]);
    expect(changedFrames(say("two"), say("wto"))).toEqual([{ from: 10, to: 20 }]);
  });

  it("takes what cannot be told apart for the same", () => {
    const at = (x: string) => piece(`scene a for 1s:\n  rect 4 4:\n    pos ${x} 5px\n`);
    expect(changedFrames(at("5px"), at("5.000001px"))).toEqual([]);
    expect(changedFrames(at("5px"), at("5.01px"))).toEqual([{ from: 0, to: 10 }]);
  });
});

describe("a scene that is at another time", () => {
  /** Three scenes in which something goes on all the time, and one thing that lasts the whole piece and does so too. */
  const three = (first: string, more = "", second = "red") => piece(`palette tint #ff0000\nrect 90 9:\n  sway pos 9px 0px every 7f\nscene a for ${first}:\n  rect 4 4:\n    pos 0px 0px -> 90px 0px over 1s\n${more}scene b for 1.5s:\n  zoom 100% -> 150% over 1s\n  palette tint #00ff00 at 3f\n  flash white 2f at 1s\n  text "one" at 2f:\n    color ${second}\n    wiggle rotate 9deg every 5f\n  repeat 3 stagger 2f:\n    rect 5 5:\n      fill tint\n      glow 4px at 3f\n      pos 0px 0px -> 50px 50px over 7f\nscene c for 1s:\n  ellipse 9 9:\n    scale 0% -> 100% over 5f\n`);

  it("has moved and not changed", () => {
    const [before, after] = [three("1s"), three("1.7s")];
    expect(movedScenes(before, after)).toEqual([{ scene: "b", from: 17, to: 32, by: 7 }, { scene: "c", from: 32, to: 42, by: 7 }]);
    // What is left is the time that the first scene has gained.
    expect(changedFrames(before, after)).toEqual([{ from: 10, to: 17 }]);
    // Nothing is new in a scene that lasts less long, or in those after it.
    expect(movedScenes(after, before)).toEqual([{ scene: "b", from: 10, to: 25, by: -7 }, { scene: "c", from: 25, to: 35, by: -7 }]);
    expect(changedFrames(after, before)).toEqual([]);
    expect(movedScenes(before, before)).toEqual([]);
  });

  it("takes along what lasts through the scenes and goes by their time, and nothing that has a time of its own", () => {
    const card = (first: string, own = "7f") => piece(`rect 9 9:\n  sway pos 9px 0px every ${own}\nrect 30 30 at a.start+2f:  #card\n  size 30px 30px -> 50px 40px over 5f at b.start\n  pos 0px 0px -> 30px 30px over 5f at b.start-3f\n  rotate 0deg -> 90deg over 4f at c.start\n  glow 5px at c.start\n  step 5fps\nzoom 100% -> 130% over 5f at b.start\nsway look 3px 3px every 9f\nscene a for ${first}:\n  rect 4 4\nscene b for 1s:\n  rect 5 5\nscene c for 1s:\n  rect 6 6\n`);
    // The card used to set out on frame 7, which it showed on 8, its next picture. Now it still waits there.
    expect(changedFrames(card("1s"), card("1.4s"))).toEqual([{ from: 8, to: 14 }]);
    // One that swings at another pace does so from the first frame on, whose shutter is still open when it sets out.
    expect(changedFrames(card("1s"), card("1.4s", "9f"))).toEqual([{ from: 0, to: 34 }]);
  });

  it("can have changed as well", () => {
    expect(changedFrames(three("1s"), three("1.7s", "", "blue"))).toEqual([{ from: 10, to: 32 }]);
  });

  it("makes room for one that is new, and closes the gap of one that has gone", () => {
    const [before, after] = [three("1s"), three("1s", "scene new for 1s:\n  rect 9 9\n")];
    expect(changedFrames(before, after)).toEqual([{ from: 10, to: 20 }]);
    expect(movedScenes(before, after).map(({ scene, by }) => [scene, by])).toEqual([["b", 10], ["c", 10]]);
    expect(changedFrames(after, before)).toEqual([]);
  });

  it("takes the transition into it along", () => {
    const joined = (first: string, way: string, more = "") => piece(`scene a for ${first}:\n  rect 4 4:\n    pos 0px 0px -> 90px 0px over 5f\nscene b for 1s ${way}:\n  rect 5 5:\n    pos 0px 0px -> 90px 0px over 5f${more}\n`);
    const [before, after] = [joined("2s", "transition fade 5f"), joined("3s", "transition fade 5f")];
    expect(movedScenes(before, after)).toEqual([{ scene: "b", from: 25, to: 35, by: 10 }]);
    // From where the first scene began to go, and up to where it does now.
    expect(changedFrames(before, after)).toEqual([{ from: 15, to: 25 }]);
    expect(changedFrames(after, before)).toEqual([]);
    // One that is new, longer or another is seen on its own frames.
    expect(changedFrames(joined("2s", ""), before)).toEqual([{ from: 15, to: 20 }]);
    expect(changedFrames(before, joined("2s", ""))).toEqual([{ from: 15, to: 25 }]);
    expect(changedFrames(before, joined("2s", "transition wipe 5f"))).toEqual([{ from: 15, to: 20 }]);
    // And what is done to a scene after it leaves it alone.
    expect(changedFrames(before, joined("2s", "transition fade 5f", "\n  rect 1 1 at 7f"))).toEqual([{ from: 22, to: 25 }]);
  });

  it("is the same one under another name, when no other could be meant", () => {
    const named = (a: string, b: string) => piece(`scene ${a} for 1s:\n  rect 4 4\nscene ${b} for 1s:\n  rect 5 5\n`);
    expect(changedFrames(named("a", "b"), named("a", "last"))).toEqual([]);
    expect(changedFrames(named("a", "b"), named("one", "two"))).toEqual([]);
    // Two that have changed places have moved.
    const [one, other] = [named("a", "b"), piece("scene b for 1s:\n  rect 5 5\nscene a for 1s:\n  rect 4 4\n")];
    expect(changedFrames(one, other)).toEqual([]);
    expect(movedScenes(one, other)).toEqual([{ scene: "b", from: 0, to: 10, by: -10 }, { scene: "a", from: 10, to: 20, by: 10 }]);
  });
});

/** What `changedFrames` finds, worked out frame by frame. */
function exactly(before: Timeline, after: Timeline): { from: number; to: number }[] {
  const runs: { from: number; to: number }[] = [];
  const is = later(after, 0);
  const now = layerIndex(is);
  for (const { from, to, was } of compared(before, is)) {
    const then = layerIndex(was);
    for (let f = from; f < to; f++) {
      if (looksSame(frameRecipe(was, f, then), frameRecipe(is, f, now))) continue;
      const last = runs.at(-1);
      if (last && f - last.to < 6) last.to = f + 1;
      else runs.push({ from: f, to: f + 1 });
    }
  }
  return runs;
}

const ROOT = join(import.meta.dirname, "../../../..");
const SCRIPTS = new Map(readdirSync(join(ROOT, "examples"), { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".vs")).map((file) => [file, readFileSync(join(ROOT, "examples", file), "utf8")]));
/** The pieces among them. The others are parts that these include. */
const EXAMPLES = [...SCRIPTS].filter(([, text]) => /^project /m.test(text)).map(([file]) => file);
/** What a piece can include: the scripts of its folder. */
const includesOf = (piece: string): Record<string, string> => Object.fromEntries([...SCRIPTS].filter(([file]) => dirname(file) === dirname(piece)).map(([file, text]) => [basename(file), text]));

/** Some edits of a script that still compile, spread over it: a number that is another, a line that has gone. */
function editsOf(text: string, count: number, includes: Record<string, string>): Timeline[] {
  const lines = text.split("\n");
  const out: Timeline[] = [];
  for (let k = 0; k < count; k++) {
    // From one place on, the next line of which an edit compiles.
    for (let i = Math.floor(((k + 0.5) / count) * lines.length); i < lines.length; i++) {
      const line = lines[i]!;
      const number = /(?<![#\w.])\d+(?=\D*$)/.exec(line);
      const put = k % 3 === 0 || number === null ? [] : [`${line.slice(0, number.index)}${Number(number[0]) + 3}${line.slice(number.index + number[0].length)}`];
      const { timeline } = compile(inputOf([...lines.slice(0, i), ...put, ...lines.slice(i + 1)].join("\n"), { includes }));
      if (timeline === null) continue;
      out.push(timeline);
      break;
    }
  }
  return out;
}

describe("the frames that changed are those that one by one are found to have", () => {
  it.each(EXAMPLES)("%s", (file) => {
    const text = SCRIPTS.get(file)!;
    const includes = includesOf(file);
    const before = compileOk(text, { includes });
    // Five, and not more: each is a second of compiling, and all of its frames twice.
    const edits = editsOf(text, 5, includes);
    expect(edits.length).toBeGreaterThan(3);
    edits.forEach((after, i) => {
      const [a, b] = i % 2 === 0 ? [before, after] : [after, before];
      expect(changedFrames(a, b)).toEqual(exactly(a, b));
    });
  }, 120_000);
});
