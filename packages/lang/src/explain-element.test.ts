import { describe, expect, test } from "vitest";
import { explainElement, unknownElement } from "./explain-element.js";
import * as lang from "./index.js";
import { compileOk, layerOf, scene, timelineOf } from "./testing.js";
import type { Timeline } from "./timeline/ir.js";

/** What is told of an element, line by line. */
const told = (tl: Timeline, id: string, frame: number | null = null): string[] => explainElement(tl, id, frame)!.trimEnd().split("\n");
/** The lines without those that say more of the one before. */
const short = (tl: Timeline, id: string, frame: number | null = null): string[] => told(tl, id, frame).filter((line) => !line.startsWith("    "));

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
