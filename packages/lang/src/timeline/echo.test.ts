import { describe, expect, it } from "vitest";
import { compile } from "../compile/compile.js";
import { format, formatUnchecked } from "../fmt.js";
import { codesOf, compileOk, inputOf, scene } from "../testing.js";
import type { Timeline } from "./ir.js";
import { transformPoint } from "./mat.js";
import { frameRecipe, type DrawLayer } from "./recipe.js";

const round = (v: number): number => Math.round(v * 1000) / 1000 + 0;
/** Where a layer is placed, in the picture it is in. */
const placeOf = (l: DrawLayer): number[] => transformPoint(l.model, [l.ax * l.width, l.ay * l.height, 0]).map(round);
const xOf = (l: DrawLayer): number => placeOf(l)[0]!;
/** How far a layer is turned about Z. */
const turnOf = ({ model }: DrawLayer): number => round((Math.atan2(model[1]!, model[0]!) * 180) / Math.PI);
const drawn = (tl: Timeline, f: number): DrawLayer[] => frameRecipe(tl, f).picture.layers;
/** Every layer of a frame, from the back to the front: its X, and how much of it shows. */
const seen = (tl: Timeline, f: number): number[][] => drawn(tl, f).map((l) => [xOf(l), round(l.opacity)]);
const only = (...lines: string[]): string => {
  const { diagnostics } = compile(inputOf(scene(["rect 4 4:", ...lines.map((l) => `  ${l}`)].join("\n"))));
  expect(diagnostics.map((d) => d.message), lines.join()).toHaveLength(1);
  return `${diagnostics[0]!.code} ${diagnostics[0]!.message}`;
};
/** A small square that goes a hundred pixels to the right in ten frames, with more lines about it. */
const moving = (...lines: string[]): Timeline => compileOk(scene(["rect 4 4:  #r", "  pos 0px 50px -> 100px 50px ease linear over 10f", ...lines.map((l) => `  ${l}`)].join("\n")));

describe("an echo", () => {
  it("draws a thing where it was", () => {
    const at = (f: number) => frameRecipe(compileOk(scene("rect 4 4:  #r\n    pos 0px 50px -> 100px 50px ease linear over 10f\n    echo 3 every 2f fade 60%")), f).picture.layers.map((l) => [xOf(l), round(l.opacity)]);
    expect(at(8)).toEqual([[20, 0.4], [40, 0.6], [60, 0.8], [80, 1]]);
    expect(at(3)).toEqual([[10, 0.8], [30, 1]]); // nothing from before its start
  });

  it("fades by 80% when it does not say how much, and draws no copy that has faded away", () => {
    expect(seen(moving("echo 4 every 1f"), 8)).toEqual([[40, 0.2], [50, 0.4], [60, 0.6], [70, 0.8], [80, 1]]);
    expect(seen(moving("echo 2 every 1f fade 100%"), 8)).toEqual([[70, 0.5], [80, 1]]);
    expect(seen(moving("echo 2 every 1f fade 0%"), 8)).toEqual([[60, 1], [70, 1], [80, 1]]);
  });

  it("goes back by times that lie between two frames", () => {
    expect(seen(moving("echo 2 every 1.5f fade 0%"), 9).map(([x]) => x)).toEqual([60, 75, 90]);
  });

  it("is of the element and not of the scene: a copy is never from before the element is there, or from after it has gone", () => {
    const tl = compileOk(scene("rect 4 4 at 4f for 4f:  #r\n  pos 0px 50px -> 100px 50px ease linear over 10f\n  echo 9 every 1f fade 0%"));
    expect([3, 4, 6, 7, 8].map((f) => drawn(tl, f).length)).toEqual([0, 1, 3, 4, 0]);
  });

  it("is not there where the thing stands still", () => {
    const tl = compileOk(scene("rect 4 4:  #r\n  pos 0px 50px -> 40px 50px ease linear over 4f\n  echo 2 every 1f fade 0%"));
    expect(seen(tl, 4)).toEqual([[20, 1], [30, 1], [40, 1]]);
    expect(seen(tl, 5)).toEqual([[30, 1], [40, 1]]);
    expect(seen(tl, 6)).toEqual([[40, 1]]);
    // One that has as good as arrived goes out softly: its edge would lie on that of the thing and make it bolder.
    const slow = compileOk(scene("rect 4 4:  #r\n  pos 0px 50px -> 2px 50px ease linear over 8f\n  echo 2 every 1f fade 0%"));
    expect(seen(slow, 4)).toEqual([[0.5, 0.5], [0.75, 0.25], [1, 1]]);
  });

  it("is there when it is something else than its place that changes", () => {
    const of = (...lines: string[]): number => drawn(compileOk(scene(["star 5 40 20:  #r", ...lines.map((l) => `  ${l}`), "  echo 2 every 1f"].join("\n"))), 5).length;
    expect(of("rotate 0deg -> 90deg ease linear")).toBe(3);
    expect(of("scale 50% -> 100% ease linear")).toBe(3);
    expect(of("trim 0% 0% -> 0% 100% ease linear")).toBe(3);
    expect(of("fill red -> blue ease linear")).toBe(3);
    expect(of("blur 0px -> 9px ease linear")).toBe(3);
    expect(of("tilt 0deg 0deg -> 0deg 90deg ease linear")).toBe(3);
    // How much of it shows is no other look.
    expect(of("opacity 100% -> 50% ease linear")).toBe(1);
  });

  it("fades with the thing, and is gone with it", () => {
    const tl = moving("opacity 100% -> 0% ease linear over 5f at 5f", "echo 2 every 2f fade 0%");
    expect(seen(tl, 5)).toEqual([[10, 1], [30, 1], [50, 1]]);
    expect(seen(tl, 7)).toEqual([[30, 0.6], [50, 0.6], [70, 0.6]]);
    expect(seen(tl, 9)).toEqual([[50, 0.2], [70, 0.2], [90, 0.2]]);
    // And comes with it: what was fainter then is so now.
    const comes = moving("opacity 0% -> 100% ease linear over 5f", "echo 1 every 2f fade 0%");
    expect(seen(comes, 4)).toEqual([[20, 0.4], [40, 0.8]]);
  });

  it("is seen by the camera of now", () => {
    const tl = compileOk(scene("look 50px 50px -> 150px 50px ease linear\nrect 4 4:  #r\n  echo 3 every 2f"));
    // The camera moves and the thing does not: there is nothing to trail.
    expect(drawn(tl, 8)).toHaveLength(1);
    const both = compileOk(scene("look 50px 50px -> 150px 50px ease linear\nrect 4 4:  #r\n  pos 0px 50px -> 100px 50px ease linear\n  echo 1 every 2f fade 0%"));
    const { picture } = frameRecipe(both, 8);
    expect(picture.layers.map(xOf)).toEqual([60, 80]);
    expect(picture.camera.viewProj).toEqual(frameRecipe(compileOk(scene("look 50px 50px -> 150px 50px ease linear\nrect 4 4")), 8).picture.camera.viewProj);
  });

  it("has the size, the colour and the letters of its time", () => {
    const tl = compileOk(scene("rect 10 10:  #r\n  size 10px 10px -> 110px 110px ease linear\n  fill #000000 -> #ffffff ease linear\n  echo 2 every 2f fade 0%"));
    const layers = drawn(tl, 6);
    expect(layers.map((l) => round(l.width))).toEqual([30, 50, 70]);
    const reds = layers.map((l) => (l.fill?.kind === "solid" ? l.fill.color[0] : NaN));
    expect(reds[0]).toBeLessThan(reds[1]!);
    expect(reds[1]).toBeLessThan(reds[2]!);
  });

  it("is blurred by the motion of its time, and stands still between two steps", () => {
    const [last, now] = drawn(moving("echo 1 every 1f fade 0%"), 5) as [DrawLayer, DrawLayer];
    expect(round(last.close[12]! - last.open[12]!)).toBe(5);
    expect(round(now.close[12]! - now.open[12]!)).toBe(5);
    const steps = moving("step 5fps", "echo 2 every 2f fade 0%");
    expect(seen(steps, 6).map(([x]) => x)).toEqual([20, 40, 60]);
    expect(seen(steps, 7).map(([x]) => x)).toEqual([20, 40, 60]);
  });

  it.each([["echo 0 every 2f", "E209 4:10"], ["echo 31 every 2f", "E209 4:10"], ["echo 5 every 0f", "E209 4:18"]])("%s is out of range", (line, code) => expect(codesOf(scene(`rect 4 4:\n  ${line}`))).toEqual([code]));
});

describe("an echo of what is covered while it comes", () => {
  it("has the cover of that time with it, over the copy and under the thing", () => {
    const tl = compileOk(scene("rect 40 40:  #r\n  pos 0px 50px -> 100px 50px ease linear over 10f\n  in cover red 8f\n  echo 1 every 1f fade 50%\nrect 9 9  #over"));
    // In the second half of its time the block leaves, and the thing is seen behind it.
    expect(drawn(tl, 7).map((l) => [l.id, xOf(l), round(l.opacity)])).toEqual([["r~1", 60, 0.5], ["r/in~1", 60, 0.5], ["r", 70, 1], ["r/in", 70, 1], ["over", 50, 1]]);
    // In the first half there is only the block.
    expect(drawn(tl, 3).filter((l) => l.opacity > 0).map((l) => [l.id, xOf(l), round(l.opacity)])).toEqual([["r/in~1", 20, 0.5], ["r/in", 30, 1], ["over", 50, 1]]);
  });

  it("does so on its way out as well, and for a group", () => {
    const tl = compileOk(scene("group:  #g\n  pos 0px 50px -> 100px 50px ease linear over 10f\n  out uncover red 4f\n  echo 1 every 1f fade 0%\n  rect 40 40  #r"));
    for (const frame of [7, 9]) {
      const ids = drawn(tl, frame).map((l) => l.id);
      expect(ids, `${frame}`).toEqual(expect.arrayContaining(["g/out~1", "g/out"]));
      expect(ids.indexOf("g/out~1"), `${frame}`).toBeLessThan(ids.indexOf("g/out"));
    }
  });
});

describe("the echo of a group", () => {
  const TWO = "group:  #g\n  rotate 0deg -> 90deg ease linear over 9f\n  echo 2 every 3f fade 50%\n  rect 10 10:  #a\n    pos -20px 0px\n  rect 10 10:  #b\n    pos 20px 0px";

  it("is one of the whole of it", () => {
    const layers = drawn(compileOk(scene(TWO)), 9);
    expect(layers.map(turnOf)).toEqual([30, 30, 60, 60, 90, 90]);
    expect(layers.map((l) => round(l.opacity))).toEqual([0.5, 0.5, 0.75, 0.75, 1, 1]);
    // Every copy of the first lies before the thing itself, and every pair lies together.
    expect(layers.map((l) => l.id.slice(0, 1))).toEqual(["a", "b", "a", "b", "a", "b"]);
    expect(new Set(layers.map((l) => l.id)).size).toBe(6);
  });

  it("goes along with a group around it", () => {
    const tl = compileOk(scene("group:  #g\n  pos 0px 0px -> 100px 0px ease linear\n  rect 4 4:  #r\n    pos 0px 50px\n    echo 2 every 2f fade 0%"));
    expect(seen(tl, 8)).toEqual([[40, 1], [60, 1], [80, 1]]);
  });

  it("holds the echoes of what is in it", () => {
    const tl = compileOk(scene([
      "group:  #g", "  pos 0px 0px -> 0px 100px ease linear", "  echo 1 every 1f fade 50%",
      "  rect 4 4:  #r", "    pos 0px 0px -> 100px 0px ease linear", "    echo 1 every 2f fade 50%",
    ].join("\n")));
    expect(drawn(tl, 8).map((l) => [...placeOf(l).slice(0, 2), round(l.opacity)])).toEqual([[50, 50, 0.25], [70, 70, 0.5], [60, 60, 0.5], [80, 80, 1]]);
  });

  it("is a picture of its own for each time, when the group is one", () => {
    const tl = compileOk(scene(`${TWO.replace("#g", "#g\n  glow 9px")}`));
    const layers = drawn(tl, 9);
    expect(layers.map((l) => l.kind)).toEqual(["picture", "picture", "picture"]);
    expect(layers.map((l) => round(l.opacity))).toEqual([0.5, 0.75, 1]);
    // It fades as a whole: what is in it is all there.
    expect(layers.map((l) => l.picture!.layers.map((c) => c.opacity))).toEqual([[1, 1], [1, 1], [1, 1]]);
    expect(layers.map(turnOf)).toEqual([30, 60, 90]);
  });

  it("does it for a text in pieces", () => {
    const tl = compileOk(scene('text "one *two*":  #t\n  size 10px\n  pos 0px 50px -> 100px 50px ease linear\n  em:\n    color red\n  echo 2 every 2f fade 0%'));
    const layers = drawn(tl, 8);
    const pieces = drawn(tl, 0).length;
    expect(pieces).toBeGreaterThan(1);
    expect(layers).toHaveLength(3 * pieces);
  });
});

describe("an echo in a picture", () => {
  it("is where the thing was in the panel, also while that goes its own way", () => {
    const tl = compileOk(scene("panel 80 80:  #p\n  pos 0px 50px -> 100px 50px ease linear\n  rect 4 4:  #r\n    pos 0px -20px -> 0px 20px ease linear over 10f\n    echo 2 every 2f fade 0%\n  rect 4 4:  #still\n    echo 2 every 2f"));
    const [panel] = drawn(tl, 8);
    // The plane begins at the panel's corner.
    expect(panel!.picture!.layers.map((l) => [l.id.slice(0, 1), ...placeOf(l).slice(0, 2)])).toEqual([["r", 40, 36], ["r", 40, 44], ["r", 40, 52], ["s", 40, 40]]);
  });

  it("stays by the point that a panel grows about", () => {
    const tl = compileOk(scene("panel 40 40:  #p\n  anchor 0% 0%\n  pos 0px 0px\n  size 40px 40px -> 80px 80px ease linear over 4f\n  rect 4 4:  #r\n    echo 1 every 2f fade 0%"));
    // Its middle was at 30 and is at 40.
    expect(drawn(tl, 4)[0]!.picture!.layers.map((l) => placeOf(l).slice(0, 2))).toEqual([[30, 30], [40, 40]]);
  });

  it("trails behind a thing that is only carried by a group with an effect, as it would without the effect", () => {
    const carried = (line: string): DrawLayer[] => drawn(compileOk(scene(`group:  #g\n  pos 0px 50px -> 100px 50px ease linear${line}\n  rect 4 4:  #r\n    echo 2 every 2f fade 0%`)), 8);
    const plain = carried("").map(xOf);
    expect(plain).toEqual([40, 60, 80]);
    const [glowing] = carried("\n  glow 9px");
    expect(glowing!.picture!.layers.map((l) => xOf(l))).toEqual(plain.map((x) => x - 80 + 50));
  });

  it("wears its mask as that was", () => {
    const tl = compileOk(scene("rect 40 40:  #r\n  pos 0px 50px -> 100px 50px ease linear\n  mask hole\n  echo 1 every 4f fade 0%\nellipse 20 20:  #hole\n  pos 100px 50px -> 0px 50px ease linear"));
    const layers = drawn(tl, 8);
    expect(layers.map(xOf)).toEqual([40, 80]);
    expect(layers.map((l) => xOf(l.mask!.layer))).toEqual([60, 20]);
    expect(layers.map((l) => l.mask!.layer.opacity)).toEqual([1, 1]);
  });
});

describe("what lies over what", () => {
  it("is the thing over every copy of it, wherever it was", () => {
    // It goes away from the camera, so that all its copies are nearer than it is itself.
    const tl = compileOk(scene("rect 40 40:  #r\n  pos 50px 50px 0px -> 50px 50px 500px ease linear\n  echo 3 every 2f"));
    expect(drawn(tl, 8).map((l) => placeOf(l)[2])).toEqual([100, 200, 300, 400]);
    const turns = compileOk(scene("group:  #g\n  tilt 0deg 0deg -> 0deg 170deg ease linear\n  echo 3 every 2f\n  rect 60 60  #a\n  rect 40 40:  #b\n    pos 0px 0px 30px"));
    expect(drawn(turns, 9).slice(-2).every((l) => !l.id.includes("~"))).toBe(true);
  });

  it("leaves the rest of the scene where it is", () => {
    const tl = compileOk(scene("rect 90 90  #under\nrect 4 4:  #r\n  pos 0px 50px -> 100px 50px ease linear\n  echo 2 every 2f\nrect 90 90  #over"));
    expect(drawn(tl, 8).map((l) => l.id.split("~")[0])).toEqual(["under", "r", "r", "r", "over"]);
    // A copy of what was behind something is behind it still.
    const deep = compileOk(scene("rect 90 90:  #plate\n  pos 50px 50px -100px\nrect 40 40:  #r\n  pos 50px 50px 0px -> 50px 50px -200px ease linear\n  echo 1 every 6f"));
    expect(drawn(deep, 9).map((l) => l.id.split("~")[0])).toEqual(["r", "plate", "r"]);
  });
});

describe("a tail that tapers", () => {
  /** How wide a layer is drawn, with every size around it. */
  const wide = (l: DrawLayer): number => round(l.width * Math.hypot(l.model[0]!, l.model[1]!, l.model[2]!));

  it("has copies that are evenly smaller, each where the thing was", () => {
    expect(drawn(moving("echo 4 every 1f fade 0% taper 80%"), 8).map((l) => [xOf(l), wide(l), round(l.opacity)])).toEqual([[40, 0.8, 1], [50, 1.6, 1], [60, 2.4, 1], [70, 3.2, 1], [80, 4, 1]]);
    // One that has nothing left is not drawn.
    expect(drawn(moving("echo 4 every 1f fade 0% taper 100%"), 8).map((l) => [xOf(l), wide(l)])).toEqual([[50, 1], [60, 2], [70, 3], [80, 4]]);
    // It fades as well when it says so, and by 80% when it does not.
    expect(drawn(moving("echo 2 every 1f taper 50%"), 8).map((l) => [wide(l), round(l.opacity)])).toEqual([[2, 0.2], [3, 0.6], [4, 1]]);
  });

  it("shrinks about the point that the thing is placed by, in whatever that is", () => {
    const corner = compileOk(scene("rect 40 40:  #r\n  anchor 0% 0%\n  pos 0px 50px -> 100px 50px ease linear over 10f\n  echo 2 every 2f fade 0% taper 50%"));
    expect(drawn(corner, 8).map((l) => [...transformPoint(l.model, [0, 0, 0]).slice(0, 2).map(round), wide(l)])).toEqual([[40, 50, 20], [60, 50, 30], [80, 50, 40]]);
    const ring = compileOk(scene("ring 30 face camera:\n  tilt 60deg 0deg\n  turn 0deg -> 90deg ease linear\n  rect 10 10:  #r\n    scale 200%\n    echo 1 every 5f fade 0% taper 50%"));
    const [copy, thing] = drawn(ring, 8) as [DrawLayer, DrawLayer];
    expect([copy, thing].map(wide)).toEqual([10, 20]);
    const plain = drawn(compileOk(scene("ring 30 face camera:\n  tilt 60deg 0deg\n  turn 0deg -> 90deg ease linear\n  rect 10 10:  #r\n    scale 200%\n    echo 1 every 5f fade 0%")), 8);
    expect([copy, thing].map(placeOf)).toEqual(plain.map(placeOf));
  });

  it("makes a group smaller as a whole, and its picture when it is one", () => {
    const group = (line = ""): DrawLayer[] => drawn(compileOk(scene(`group:  #g\n  pos 0px 50px -> 100px 50px ease linear over 10f${line}\n  echo 1 every 2f fade 0% taper 50%\n  rect 10 10:\n    pos 20px 0px`)), 8);
    expect(group().map((l) => [xOf(l), wide(l)])).toEqual([[70, 5], [100, 10]]);
    expect(group("\n  glow 9px").map((l) => round(Math.hypot(l.model[0]!, l.model[1]!)))).toEqual([0.5, 1]);
  });

  it("takes the block that covers a thing with it", () => {
    const tl = compileOk(scene("rect 40 40:  #r\n  anchor 0% 50%\n  pos 0px 50px -> 100px 50px ease linear over 10f\n  in cover red 8f\n  echo 1 every 1f fade 0% taper 50%"));
    const sizes = Object.fromEntries(drawn(tl, 7).map((l) => [l.id, [xOf(l), wide(l) / wide(drawn(tl, 7).find(({ id }) => id === l.id.split("~")[0])!)]]));
    expect(sizes).toEqual({ "r~1": [60, 0.5], "r/in~1": [60, 0.5], r: [70, 1], "r/in": [70, 1] });
  });

  it("is not there behind a thing at rest either", () => {
    const line = "rect 4 4:  #r\n  pos 0px 50px -> 40px 50px ease linear over 4f\n  echo 2 every 1f fade 0% taper 50%";
    const tl = compileOk(scene(line));
    expect([4, 5, 6].map((f) => drawn(tl, f).length)).toEqual([3, 2, 1]);
    // Nor in a picture, nor in a group that has come to rest.
    const inside = compileOk(scene(`group:\n  glow 3px\n  ${line.replaceAll("\n", "\n  ")}`));
    expect([4, 5, 6].map((f) => drawn(inside, f)[0]!.picture!.layers.length)).toEqual([3, 2, 1]);
    const whole = compileOk(scene("group:\n  pos 0px 50px -> 40px 50px ease linear over 4f\n  echo 2 every 1f fade 0% taper 50%\n  rect 4 4:\n    pos 9px 0px"));
    expect([4, 5, 6].map((f) => drawn(whole, f).length)).toEqual([3, 2, 1]);
  });
});

describe("the line of an echo", () => {
  it("is a number of copies, how far apart they are, and how much the last one has lost", () => {
    const of = (line: string) => compileOk(scene(`rect 4 4:  #r\n  ${line}`)).layers[0]!.echo;
    expect(of("echo 6 every 2f fade 80%")).toEqual({ count: 6, every: 2, fade: 0.8, taper: 0 });
    expect(of("echo 1 every 300ms")).toEqual({ count: 1, every: 3, fade: 0.8, taper: 0 });
    expect(of("echo 30 fade 0% every 0.5f")).toEqual({ count: 30, every: 0.5, fade: 0, taper: 0 });
    expect(of("echo (2 * 3) every (1f + 1f) fade (100% / 4)")).toEqual({ count: 6, every: 2, fade: 0.25, taper: 0 });
    expect(of("echo 12 every 0.25f taper 100% fade 0%")).toEqual({ count: 12, every: 0.25, fade: 0, taper: 1 });
    expect(of("echo 12 every 0.25f taper (100% / 2)")).toEqual({ count: 12, every: 0.25, fade: 0.8, taper: 0.5 });
    expect(of("opacity 50%")).toBeNull();
    for (const what of ["group", "panel 4 4", 'text "a"', "ellipse 4 4", "line 0 0 4 4", "star 5 4 2"]) expect(codesOf(scene(`${what}:\n  echo 2 every 1f`)), what).toEqual([]);
  });

  it("says what is wrong with it", () => {
    expect(only("echo 6")).toBe('E110 expected "every" and how long each copy is behind the next one, as in: echo 6 every 2f, found the end of the line');
    expect(only("echo every 2f")).toMatch(/^E110 /);
    expect(only("echo 2.5 every 2f")).toBe('E209 "echo" is a whole number of copies, from 1 to 30');
    expect(only("echo 31 every 2f")).toMatch(/^E209 .*from 1 to 30/);
    expect(only("echo 5 every 0f")).toBe("E209 each copy of an echo is some time behind the next one: more than zero");
    expect(only("echo 5 every -2f")).toMatch(/^E(209|303) /);
    expect(only("echo 5 every 2px")).toMatch(/^E204 /);
    for (const fade of ["120%", "-5%"]) expect(only(`echo 5 every 2f fade ${fade}`)).toBe('E209 the "fade" of an echo, which is how much of it the last copy has lost, is between 0% and 100%');
    expect(only("echo 5 every 2f fade 3px")).toMatch(/^E204 /);
    for (const taper of ["120%", "-5%"]) expect(only(`echo 5 every 2f taper ${taper}`)).toBe('E209 the "taper" of an echo, which is how much smaller the last copy is, is between 0% and 100%');
    expect(only("echo 5 every 2f taper 3px")).toMatch(/^E204 /);
    expect(only("echo 5 every 2f taper")).toMatch(/^E110 .*taper 100%/);
    expect(only("echo 5 every 2f taper 50% taper 50%")).toMatch(/^E110 /);
    expect(only("scramble 5 9px taper 50%")).toMatch(/^E/);
    expect(only("echo 5 every 2f fade")).toMatch(/^E110 .*fade 80%/);
    expect(only("echo 5 every 2f every 3f")).toMatch(/^E110 /);
    expect(only("echo 5 every 2f seed 3")).toMatch(/^E110 .*seed/);
    expect(only("echo 5 every 2f loop")).toMatch(/^E/);
    expect(only("echo 5 -> 6 every 2f")).toMatch(/^E212 /);
    expect(only("echo 5 every 2f at 3f")).toMatch(/^E212 /);
    expect(only("echo 5 every 2f", "echo 4 every 2f")).toMatch(/^E305 /);
    expect(only("ecco 5 every 2f")).toMatch(/^E(202|110) /);
    expect(only("wiggle echo 3 every 2f")).toMatch(/^E212 /);
    // It is of a thing, not of a scene, a piece or a word of a text.
    expect(codesOf(scene("echo 5 every 2f\nrect 4 4"))).toEqual(["E212 3:3"]);
    expect(codesOf(scene('text "a *b*":\n  em:\n    echo 5 every 2f'))).toEqual([expect.stringMatching(/^E212 /)]);
    expect(codesOf('project "t" 100x100 @30\necho 5 every 2f\nscene s for 1s:\n  rect 4 4\n')).toEqual([expect.stringMatching(/^E212 2:/)]);
  });

  it("counts its copies as layers, of which a piece has 20,000", () => {
    const many = (n: number, ...around: string[]): string[] => codesOf(scene([...around.flatMap((echo, i) => [`${"  ".repeat(i)}group:`, `${"  ".repeat(i + 1)}${echo}`]), `${"  ".repeat(around.length)}repeat ${n}:`, `${"  ".repeat(around.length + 1)}rect 4 4`].join("\n")));
    // A copy of a loop is a group and what is in it.
    expect(many(322, "echo 30 every 1f")).toEqual([]);
    expect(many(323, "echo 30 every 1f")).toEqual(["E209 4:5"]);
    // One in another: each copy of the group has all the copies of what is in it. The inner one is named, once.
    expect(many(9, "echo 30 every 1f", "echo 30 every 1f")).toEqual([]);
    expect(many(10, "echo 30 every 1f", "echo 30 every 1f")).toEqual(["E209 6:7"]);
    // What covers a thing is a layer too, and there again for each copy.
    const covered = (n: number): string[] => codesOf(scene(`repeat ${n}:\n  rect 4 4:\n    in cover red 4f\n    echo 30 every 1f`));
    expect(covered(317)).toEqual([]);
    expect(covered(318)).toEqual(["E209 6:7"]);
    const { diagnostics } = compile(inputOf(scene("repeat 50:\n  group:\n    echo 30 every 1f\n    repeat 20:\n      rect 4 4")));
    expect(diagnostics.map((d) => d.message)).toEqual(["with all the copies of this echo the piece has more than 20,000 layers: each of them has everything again that is in the group (in copy 16 of 50)"]);
  });

  it("is written one way", () => {
    const line = (text: string): string => formatUnchecked(scene(`rect 4px 4px:\n  ${text}`), "main.vs").split("\n").find((l) => l.includes("echo"))!.trim();
    expect(line("echo  6   fade .8  every 2f")).toBe("echo 6 every 2f fade 80%");
    expect(line("echo 6 every (1f+1f)")).toBe("echo 6 every (1f + 1f)");
    expect(line("echo 6 taper 1  every 2f fade  0")).toBe("echo 6 every 2f fade 0% taper 100%");
    const right = scene("rect 4px 4px:\n  echo 6 every 2f fade 80%");
    expect(format(right, "main.vs")).toBe(right);
  });
});
