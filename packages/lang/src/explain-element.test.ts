import { describe, expect, test } from "vitest";
import { explainElement, unknownElement } from "./explain-element.js";
import * as lang from "./index.js";
import { HEAD, compileOk, inputOf, layerOf, scene, timelineOf } from "./testing.js";
import { compile } from "./compile/compile.js";
import type { Timeline } from "./timeline/ir.js";

/** What is told of an element, line by line. */
const told = (tl: Timeline, id: string, frame: number | null = null): string[] => explainElement(tl, id, frame)!.trimEnd().split("\n");
/** The lines without those that say more of the one before. */
const short = (tl: Timeline, id: string, frame: number | null = null): string[] => told(tl, id, frame).filter((line) => !line.startsWith("    "));
/** The frames that its life is told on. */
const stopsOf = (tl: Timeline, id: string): number[] => told(tl, id).flatMap((line) => /^ {2}frame (\d+)/.exec(line)?.slice(1).map(Number) ?? []);

test("the package exports them", () => {
  expect(lang).toMatchObject({ explainElement, unknownElement });
});

describe("an element over its life", () => {
  test("where it is and what it has: on its first and its last frame, and wherever a move starts or arrives", () => {
    const tl = compileOk(scene("rect 20 10:  #box\n  pos 30px 40px -> 70px 40px ease linear over 4f at 2f\n  opacity 50%\n  fill red"));
    expect(told(tl, "box")).toEqual([
      "#box  rect 20x10  t.vs:3",
      "there on frames 0 to 9 (0s to 0.9s), in scene a",
      "  frame 0 (0s): x 20 to 40, y 35 to 45",
      "    pos 30px 40px, opacity 50%, fill #ff0000",
      "  frame 2 (0.2s): the same place",
      "    pos 30px 40px (moving until frame 6)",
      "  frame 6 (0.6s): x 60 to 80, y 35 to 45",
      "    pos 70px 40px",
      "  frame 9 (0.9s): the same place",
    ]);
  });

  test("the groups around it and the camera have a say in where it is, and are named where they start to move", () => {
    const tl = compileOk(scene("group:  #row\n  pos 50px 50px -> 30px 50px ease linear over 2f at 1f\n  rect 10 10  #box\nzoom 100% -> 200% ease linear over 3f at 5f"));
    expect(told(tl, "box")).toEqual([
      "#box  rect 10x10  in #row  t.vs:5",
      "there on frames 0 to 9 (0s to 0.9s), in scene a",
      "  frame 0 (0s): x 45 to 55, y 45 to 55",
      "    fill #ffffff",
      "  frame 1 (0.1s): the same place; #row moves until frame 3",
      "  frame 3 (0.3s): x 25 to 35, y 45 to 55",
      "  frame 5 (0.5s): the same place; the camera moves until frame 8",
      "  frame 8 (0.8s): x 0 to 20, y 40 to 60",
      "  frame 9 (0.9s): the same place",
    ]);
  });

  test("one that goes to others by their names says to whom, and has no line for every frame", () => {
    const tl = compileOk(scene('rect 10 10:  #a\n  pos 20px 20px -> 40px 20px ease linear over 9f\nrect 4 4:  #b\n  pos 80px 80px\nrect 2 2:  #dot\n  pos a -> b 1px -1px ease linear over 3f -> hold 2f -> 50px 50px ease linear over 2f at 1f'));
    expect(told(tl, "dot")).toEqual([
      "#dot  rect 2x2  t.vs:7",
      "there on frames 0 to 9 (0s to 0.9s), in scene a",
      "  frame 0 (0s): x 19 to 21, y 19 to 21",
      "    pos 20px 20px (on #a until frame 1), fill #ffffff",
      "  frame 1 (0.1s): x 21 to 24, y 19 to 21",
      "    pos 22.222px 20px (on the way from #a to #b +1px -1px until frame 4)",
      "  frame 4 (0.4s): x 80 to 82, y 78 to 80",
      "    pos 81px 79px (on #b +1px -1px until frame 6)",
      "  frame 6 (0.6s): the same place",
      "    pos 81px 79px (on the way from #b +1px -1px to 50px 50px until frame 8)",
      "  frame 8 (0.8s): x 49 to 51, y 49 to 51",
      "    pos 50px 50px",
      "  frame 9 (0.9s): the same place",
    ]);
  });

  test("what the camera does by such names is one move as well, and a line in numbers next to one with names is told of by its own", () => {
    const tl = compileOk(scene("rect 10 10:  #a\n  pos 20px 20px -> 40px 20px ease linear over 9f\nrect 4 4:  #b\n  pos 80px 80px\nlook b\nlook a -> b ease linear over 3f at 2f\nlook 50px 50px -> 60px 50px ease linear over 2f at 7f"));
    expect(short(tl, "b").slice(2).map((line) => line.replace(/: x \d.*?(;|$)/, "$1"))).toEqual([
      "  frame 0 (0s)", "  frame 2 (0.2s); the camera moves until frame 5", "  frame 5 (0.5s)", "  frame 7 (0.7s); the camera moves until frame 9", "  frame 9 (0.9s)",
    ]);
  });

  test("one that comes while the camera is on its way says so on its first frame", () => {
    const tl = compileOk(scene("rect 10 10 at 4f  #late\nzoom 100% -> 200% ease linear over 8f"));
    expect(short(tl, "late")).toEqual([
      "#late  rect 10x10  t.vs:3",
      "there on frames 4 to 9 (0.4s to 0.9s), in scene a",
      "  frame 4 (0.4s): x 42 to 58, y 42 to 58; the camera moves until frame 8",
      "  frame 8 (0.8s): x 40 to 60, y 40 to 60",
      "  frame 9 (0.9s): the same place",
    ]);
  });

  test("a step is there from its frame on, and nothing moves until then", () => {
    const tl = compileOk(scene("rect 10 10:  #box\n  pos 20px 20px\n  pos 40px 20px at 5f"));
    expect(told(tl, "box").slice(2)).toEqual([
      "  frame 0 (0s): x 15 to 25, y 15 to 25", "    pos 20px 20px, fill #ffffff",
      "  frame 5 (0.5s): x 35 to 45, y 15 to 25", "    pos 40px 20px",
      "  frame 9 (0.9s): the same place",
    ]);
  });

  test("its life is no longer than that of the groups it is in, and may go over scenes", () => {
    const tl = compileOk('project "t" 100x100 @10\nrect 10 10 at a.start+5f until b.end-2f  #over\nscene a for 1s:\n  group at 2f until 8f:  #g\n    rect 10 10 at 1f  #in\nscene b for 1s:\n  bg red');
    expect(short(tl, "over")[1]).toBe("there on frames 5 to 17 (0.5s to 1.7s), in the scenes a, b");
    expect(short(tl, "in")[1]).toBe("there on frames 3 to 7 (0.3s to 0.7s), in scene a");
  });

  test("while two scenes are on it is where its own camera sees it, and in its own scene only", () => {
    const tl = compileOk('project "t" 100x100 @10\nrect 10 10  #over\nscene a for 1s:\n  rect 10 10  #in\nscene b for 1s transition fade 0.4s:\n  look 50px 50px -> 80px 50px ease linear over 0.6s\n  zoom 200%\n  rect 10 10:  #far\n    pos 90px 50px\n');
    // The second begins on frame 6, and the first is over on 10.
    expect(told(tl, "far", 6)).toEqual([
      "frame 6 (0.6s), in scene b, during transition fade from a to b", "  #far  rect 10x10  t.vs:8", "    pos 90px 50px, fill #ffffff", "it is at x 120 to 140, y 40 to 60, out of sight",
    ]);
    expect(short(tl, "far").slice(1)).toEqual([
      "there on frames 6 to 15 (0.6s to 1.5s), in scene b",
      "  frame 6 (0.6s): x 120 to 140, y 40 to 60, out of sight; the camera moves until frame 12", "  frame 12 (1.2s): x 60 to 80, y 40 to 60", "  frame 15 (1.5s): the same place",
    ]);
    expect(short(tl, "in").slice(1)).toEqual(["there on frames 0 to 9 (0s to 0.9s), in scene a", "  frame 0 (0s): x 45 to 55, y 45 to 55", "  frame 9 (0.9s): the same place"]);
    // What is in none is where most of the picture has it.
    expect([7, 8].map((frame) => told(tl, "over", frame).filter((_, i) => i === 0 || i === 3))).toEqual([
      ["frame 7 (0.7s), in scene a, during transition fade from a to b", "it is at x 45 to 55, y 45 to 55"],
      ["frame 8 (0.8s), in scene b, during transition fade from a to b", "it is at x 20 to 40, y 40 to 60"],
    ]);
  });

  test("what the frame or a panel cuts off is out of sight", () => {
    const tl = compileOk(scene([
      "rect 20 20:  #half", "  pos 0px 50px",
      "rect 20 20:  #gone", "  pos -20px 50px",
      "panel 40 40:  #win", "  rect 40 40:  #cut", "    pos 30px 0px", "  rect 10 10:  #lost", "    pos 40px 0px",
      "panel 40 40:  #open", "  clip off", "  rect 40 40:  #uncut", "    pos 30px 0px",
      "line 0px 0px 100px 0px:  #rule", "  stroke white 2px",
      "rect 10 10:  #behind", "  pos 50px 50px -5000px",
    ].join("\n")));
    const at = (id: string): string => short(tl, id)[id === "win" || id === "open" ? 3 : 2]!;
    expect(at("half")).toBe("  frame 0 (0s): x -10 to 10, y 40 to 60, 50% of it in sight");
    expect(at("gone")).toBe("  frame 0 (0s): x -30 to -10, y 40 to 60, out of sight");
    expect(at("cut")).toBe("  frame 0 (0s): x 60 to 100, y 30 to 70, 25% of it in sight");
    expect(at("lost")).toBe("  frame 0 (0s): x 85 to 95, y 45 to 55, out of sight");
    expect(at("uncut")).toBe("  frame 0 (0s): x 60 to 100, y 30 to 70");
    // A line that goes straight across has no height, and is seen all the same.
    expect(at("rule")).toBe("  frame 0 (0s): x 0 to 100, y 0 to 0");
    expect(at("behind")).toBe("  frame 0 (0s): behind the camera");
  });

  test("one that is turned or tilted takes up the room that it does", () => {
    const tl = compileOk(scene("rect 40 20:  #turned\n  rotate 90deg\nrect 40 20:  #tilted\n  tilt 0deg 60deg"));
    expect(short(tl, "turned")[2]).toBe("  frame 0 (0s): x 40 to 60, y 30 to 70");
    // Half as wide: its left side is 17.3 px nearer to the camera, 138.9 px away, and drawn 14% larger, its right side as much farther away.
    expect(short(tl, "tilted")[2]).toBe("  frame 0 (0s): x 38 to 59, y 38 to 62");
  });

  test("a group is where the things in it are, and says what they are", () => {
    const tl = compileOk(scene("group:  #row\n  rect 10 10:  #a\n    pos -20px 0px\n  group:  #more\n    rect 10 10 at 5f:\n      pos 30px 10px"));
    expect(told(tl, "row")).toEqual([
      "#row  t.vs:3",
      "there on frames 0 to 9 (0s to 0.9s), in scene a",
      "holds #a, #more",
      "  frame 0 (0s): x 25 to 35, y 45 to 55",
      "  frame 9 (0.9s): x 25 to 85, y 45 to 65",
    ]);
    // Its only child comes later.
    expect(short(tl, "more").slice(3)).toEqual(["  frame 0 (0s): nothing of it is there", "  frame 9 (0.9s): x 75 to 85, y 55 to 65"]);
    const many = compileOk(scene("group:  #row\n  repeat 15:\n    rect 4 4"));
    expect(short(many, "row")[2]).toBe("holds a/2, a/3, a/4, a/5, a/6, a/7, a/8, a/9, a/10, a/11, a/12, a/13 and 3 more");
  });

  test("a text in pieces is one thing, whichever of them is asked for", () => {
    const tl = compileOk(scene('text "ab *cd* ef":  #title\n  size 10px\n  em:\n    color red\n  opacity 0% -> 100% over 5f'));
    expect(tl.layers.map((l) => l.id)).toEqual(["title", "title:1", "title:2", "title:3"]);
    const all = told(tl, "title");
    expect(all[0]).toMatch(/^#title {2}text "ab cd ef" \d/);
    expect(all.filter((line) => line.startsWith("holds"))).toEqual([]);
    expect(all.filter((line) => line.startsWith("  frame"))).toHaveLength(3);
    expect(told(tl, "title:2")).toEqual(all);
  });

  test("what the line came to is told once, and a background is the whole frame", () => {
    const tl = compileOk(scene("let w = 20px\nrect (w * 2) 10  #box\nbg red").replace("  let w = 20px\n", "").replace('@10\n', "@10\nlet w = 20px\n"));
    expect(told(tl, "box").filter((line) => line.includes("came to"))).toEqual(["  came to: rect 40px 10"]);
    expect(short(tl, "a/bg1").slice(2)).toEqual(["  frame 0 (0s): the whole frame", "  frame 9 (0.9s): the same place"]);
  });

  test("a mask says that it is one", () => {
    const tl = compileOk(scene("ellipse 40 40  #hole\nrect 50 50:  #sheet\n  mask hole"));
    expect(short(tl, "hole")[2]).toBe("it is a mask, and not drawn itself");
    expect(short(tl, "sheet").join()).not.toContain("not drawn");
  });
});

describe("an element on one frame", () => {
  const tl = compileOk(scene('group at 2f:  #row\n  pos 50px 50px -> 30px 50px ease linear over 4f\n  panel 40 20:  #card\n    fill #112233\n    rect 10 10:  #dot\n      opacity 50%\n    text "Hi":  #label\n      size 10px'));

  test("its values, where it is, what it is in, and what it holds with the places of that", () => {
    expect(told(tl, "card", 4)).toEqual([
      "frame 4 (0.4s), in scene a",
      "  #card  panel 40x20  in #row  t.vs:5",
      "    fill #112233",
      "it is at x 20 to 60, y 40 to 60",
      "it is in:",
      "  #row  t.vs:3",
      "    pos 40px 50px (moving until frame 6)",
      "it holds:",
      "  #dot  rect 10x10  in #card  t.vs:7",
      "    at x 35 to 45, y 45 to 55",
      "    opacity 50%, fill #ffffff",
      '  #label  text "Hi" 12x12  in #card  t.vs:9',
      "    at x 34 to 46, y 44 to 56",
      '    font "Inter", size 10px, weight 700, color #ffffff',
    ]);
    expect(short(tl, "#dot", 4)).toEqual(["frame 4 (0.4s), in scene a", "  #dot  rect 10x10  in #card  t.vs:7", "it is at x 35 to 45, y 45 to 55", "it is in:", "  #card  panel 40x20  in #row  t.vs:5", "  #row  t.vs:3"]);
  });

  test("one that is not there says when it is", () => {
    expect(told(tl, "card", 1)).toEqual(["#card is not there on frame 1: it is there on frames 2 to 9"]);
    expect(told(tl, "card", 99)).toEqual(["#card is not there on frame 99: it is there on frames 2 to 9"]);
  });
});

describe("a word, a letter or a part of a drawing", () => {
  const words = compileOk(scene('group:  #row\n  text "ab cd ef":  #t\n    size 10px\n    each word stagger 2f:\n      pos 0px 10px -> 0px 0px ease linear over 4f\n      color red'));

  test("that does something by itself is told of by itself: where it is, and what is said of it", () => {
    // Eight letters of 6 px are 48, so the second word is from 44 to 56, and 12 high.
    expect(told(words, "t.2")).toEqual([
      '#t.2 "cd"  part 2 of 3 in #t  t.vs:6',
      "there on frames 2 to 9 (0.2s to 0.9s), in scene a",
      "  frame 2 (0.2s): x 44 to 56, y 54 to 66",
      '    pos 0px 10px (moving until frame 6), font "Inter", size 10px, weight 700, color #ff0000',
      "  frame 6 (0.6s): x 44 to 56, y 44 to 56",
      '    pos 0px 0px',
      "  frame 9 (0.9s): the same place",
    ]);
    expect(told(words, "#t.1").slice(0, 2)).toEqual(['#t.1 "ab"  part 1 of 3 in #t  t.vs:6', "  came to: pos 0px 10px -> 0px 0px ease linear over 4f; color red"]);
  });

  test("on one frame it stands in its text, and the text in its group", () => {
    const all = short(words, "t.2", 4);
    expect(all).toEqual([
      "frame 4 (0.4s), in scene a", '  #t.2 "cd"  part 2 of 3 in #t  t.vs:6', "it is at x 44 to 56, y 49 to 61", "it is in:", '  #t  text "ab cd ef" 48x12  in #row  t.vs:4', "  #row  t.vs:3",
    ]);
    expect(told(words, "t.3", 1)).toEqual(["#t.3 is not there on frame 1: it is there on frames 4 to 9"]);
  });

  test("the groups around it, its text among them, have a say in where it is", () => {
    const tl = compileOk(scene('text "ab cd":  #t\n  size 10px\n  pos 50px 50px -> 50px 70px ease linear over 5f\n  each word:\n    opacity 50%'));
    expect(short(tl, "t.1").slice(3)).toEqual(["  frame 0 (0s): x 35 to 47, y 44 to 56; #t moves until frame 5", "  frame 5 (0.5s): x 35 to 47, y 64 to 76", "  frame 9 (0.9s): the same place"]);
  });

  test("what lies over it for a while is told of with it, and not what lies over the others", () => {
    const tl = compileOk(scene('text "ab cd":  #t\n  size 10px\n  in cover red 4f by word stagger 3f'));
    /** Of the word itself, and not of the text that it is in. */
    const ofIt = (id: string, frame: number): string[] => told(tl, id, frame).slice(0, told(tl, id, frame).indexOf("it is in:")).filter((line) => line.includes("over it"));
    expect(ofIt("t.1", 1)).toEqual(["    over it now: a block #ff0000"]);
    expect(ofIt("t.1", 5)).toEqual([]);
    expect(ofIt("t.2", 5)).toEqual(["    over it now: a block #ff0000"]);
  });

  test("with marked words in it, it is still one thing", () => {
    const tl = compileOk(scene('text "ab c*d*":  #t\n  size 10px\n  em:\n    color red\n  each word:\n    opacity 50%'));
    const all = told(tl, "t.2");
    expect(all[0]).toBe('#t.2 "cd"  part 2 of 2 in #t  t.vs:7');
    expect(all.filter((line) => line.startsWith("holds"))).toEqual([]);
    expect(all[2]).toBe("  frame 0 (0s): x 53 to 65, y 44 to 56");
  });

  test("of a drawing says how it is painted", () => {
    const logo = '<svg viewBox="0 0 10 10"><rect width="4" height="4" fill="#f00"/><path d="M5 5 L10 10" fill="none" stroke="#0f0"/></svg>';
    const { timeline, diagnostics } = compile({ ...inputOf(`${HEAD}\nsvg logo = "logo.svg"\nscene a for 1s:\n  svg logo 20px:  #l\n    each path stagger 2f:\n      scale 0% -> 100% ease linear over 4f\n`), drawings: { "logo.svg": logo } });
    expect(diagnostics).toEqual([]);
    expect(told(timeline!, "l.2", 4).slice(0, 4)).toEqual([
      "frame 4 (0.4s), in scene a", "  #l.2  part 2 of 2 in #l  t.vs:5", "    scale 50% (moving until frame 6), stroke #00ff00 2px", "it is at x 52 to 58, y 52 to 58",
    ]);
    // All of it is told of where its parts begin to move, and where the last of them arrives.
    expect(stopsOf(timeline!, "l")).toEqual([0, 6, 9]);
  });

  test("what the words do one after the other is one move of the whole, also with time between them, and what each does later is another", () => {
    const moving = (stagger: string, more = ""): Timeline => compileOk(HEAD + `\nscene a for 3s:\n  text "ab cd ef":  #t\n    size 10px\n    each word stagger ${stagger}:\n      opacity 0% -> 100% over 2f\n${more}`);
    expect(stopsOf(moving("1f"), "t")).toEqual([0, 4, 29]);
    expect(stopsOf(moving("3f"), "t")).toEqual([0, 8, 29]);
    expect(stopsOf(moving("3f"), "t.2")).toEqual([3, 5, 29]);
    expect(stopsOf(moving("3f", "      pos 0px 0px -> 0px 9px over 2f at 12f\n"), "t")).toEqual([0, 8, 12, 20, 29]);
    // A line that names a move says from when until when it is.
    expect(stopsOf(compileOk(scene('text "ab cd ef":  #t\n  size 10px\n  in rise 2f by word stagger 3f')), "t")).toEqual([0, 8, 9]);
  });

  test("a word that does nothing by itself is told of with its text", () => {
    const tl = compileOk(scene('text "ab cd":  #t\n  size 10px\nrect around t.2  #box'));
    expect(told(tl, "t.2")).toEqual(['#t.2 is the word "cd" in #t, and does nothing by itself', ...told(tl, "t")]);
    expect(told(tl, "t.2", 3)).toEqual(['#t.2 is the word "cd" in #t, and does nothing by itself', ...told(tl, "t", 3)]);
    expect(explainElement(tl, "t.3")).toBeNull();
    expect(explainElement(tl, "box.1")).toBeNull();
    expect(unknownElement(tl, "t.3")).toBe("nothing is called #t.3: #t has 2 words");
  });

  test("what goes round something that fades says with what it does", () => {
    const tl = compileOk(scene('rect 10 10:  #a\n  opacity 40%\nrect around a  #box'));
    expect(told(tl, "box", 0)[2]).toContain("opacity 100% (40% with #a)");
  });

  test("a cursor that blinks is no move", () => {
    const tl = compileOk(HEAD + '\nscene a for 9s:\n  text "ab":  #t\n    size 10px\n    type 5f cursor block\n');
    expect(stopsOf(tl, "t")).toEqual([0, 5, 89]);
  });
});

test("an ID is written with its # or without, and what nothing is called has no explanation", () => {
  const tl = compileOk(scene("rect 10 10  #box"));
  expect(explainElement(tl, " #box ")).toBe(explainElement(tl, "box"));
  for (const id of ["nobody", "", "#", "constructor"]) expect(explainElement(tl, id), id).toBeNull();
});

test("for an ID that nothing has there is the nearest one, and those there are", () => {
  const tl = compileOk(scene("rect 10 10  #title\nrect 10 10  #box\nrect 10 10\nzoom 100% -> 120% over 4f  #push"));
  expect(unknownElement(tl, "#titel")).toBe("nothing is called #titel → did you mean #title?: the IDs are #title, #box, #push");
  expect(unknownElement(tl, "wibble")).toBe("nothing is called #wibble: the IDs are #title, #box, #push");
  expect(unknownElement(compileOk(scene("rect 10 10")), "a")).toBe("nothing is called #a: no line of the file has an ID");
  // The letters of a text are not among them: whoever is asked for one of those knows the text.
  expect(unknownElement(compileOk(scene('text "abc":  #t\n  type 1f\nrect 9 9  #box')), "x")).toBe("nothing is called #x: the IDs are #t, #box");
  const many = compileOk(scene(Array.from({ length: 14 }, (_, i) => `rect 4 4  #dot${i}`).join("\n")));
  expect(unknownElement(many, "nothing")).toMatch(/: the IDs are #dot0, .*, #dot11 and 2 more$/);
});

test("a statement that is no element says where it is written and when it is on", () => {
  const tl = compileOk(scene("rect 10 10\nzoom 100% -> 120% over 4f at 2f  #push"));
  expect(told(tl, "#push")).toEqual(["#push  t.vs:4", "on from frames 2 to 9 (0.2s to 0.9s)"]);
  expect(told(tl, "#push", 3)).toEqual(told(tl, "#push"));
});

test("a timeline made by hand, with pieces missing, is still explained", () => {
  const rect = { kind: "rect", w: 10, h: 10, radius: 0 } as const;
  const odd = timelineOf([
    layerOf("orphan", { parent: "nobody", end: 10, shape: rect }),
    layerOf("never", { start: 5, end: 5, shape: rect }),
    layerOf("nowhere", { end: 10, shape: rect, tracks: { posX: { keys: [{ f: 0, v: Number.NaN }] } } }),
    layerOf("half", { start: 1.5, end: 4.2, shape: rect }),
    layerOf("knot", { parent: "tie", end: 10, kind: "group", shape: null }),
    layerOf("tie", { parent: "knot", end: 10, kind: "group", shape: null }),
  ], { width: 100, height: 100, fps: 10, duration: 10 });
  expect(told(odd, "orphan")[1]).toBe("there on frames 0 to 9 (0s to 0.9s)");
  expect(told(odd, "never")).toEqual(["#never is not there on any frame"]);
  expect(told(odd, "never", 5)).toEqual(["#never is not there on frame 5, nor on any other"]);
  expect(told(odd, "nowhere")).toHaveLength(5);
  expect(told(odd, "half")[1]).toBe("there on frames 2 to 4 (0.2s to 0.4s)");
  expect(told(odd, "knot")[1]).toBe("there on frames 0 to 9 (0s to 0.9s)");
});

test("the same every time, and the timeline is not changed", () => {
  const tl = compileOk(scene("group:  #row\n  rect 10 10:  #box\n    scale 1 -> 2 over 5f"));
  const before = JSON.stringify(tl);
  expect(explainElement(tl, "box")).toBe(explainElement(tl, "box"));
  explainElement(tl, "row", 3);
  expect(JSON.stringify(tl)).toBe(before);
});
