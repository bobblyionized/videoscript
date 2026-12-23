/** Frames that two scenes share: what is in the picture of each, what lies over both, and what is done to them. */
import { describe, expect, it } from "vitest";
import { EASINGS, evalEase } from "./easing.js";
import type { RGBA, Timeline } from "./ir.js";
import { cameraAt, sceneAt, scenesAt } from "./camera.js";
import { looksSame } from "./changes.js";
import type { FinishDraw } from "./finish.js";
import { frameRecipe, type FrameRecipe } from "./recipe.js";
import { HEAD, compileOk } from "../testing.js";

const TOP = HEAD + "\n";
/** Two scenes of ten frames, `a` with `inA` in it and `b` with `inB`, four of them shared: 6 to 9. `outside` is written outside of both. */
const two = ({ inA = "bg red", inB = "bg blue", outside = "", header = "transition fade 4f", top = TOP }: { inA?: string; inB?: string; outside?: string; header?: string; top?: string } = {}): Timeline => {
  const inside = (body: string): string => body.replace(/^(?=.)/gm, "  ");
  return compileOk(`${top}scene a for 1s:\n${inside(inA)}\nscene b for 1s ${header}:\n${inside(inB)}\n${outside}`);
};
const SHARED = [6, 7, 8, 9];
const ids = (picture: { layers: { id: string }[] } | null | undefined): string[] | null => picture?.layers.map((l) => l.id) ?? null;
const at = (tl: Timeline, frame = 8): FrameRecipe => frameRecipe(tl, frame);

describe("the two pictures", () => {
  it("are there for as long as both scenes are", () => {
    const tl = two();
    expect([5, 6, 9, 10].map((f) => at(tl, f).transition?.progress ?? null)).toEqual([null, 0.125, 0.875, null]);
    expect([5, 6, 9, 10].map((f) => [ids(at(tl, f).picture), ids(at(tl, f).next?.picture)])).toEqual([[["a/bg1"], null], [["a/bg1"], ["b/bg1"]], [["a/bg1"], ["b/bg1"]], [["b/bg1"], null]]);
    expect(at(tl).over).toBeNull();
    expect(at(tl, 3)).toMatchObject({ next: null, over: null, transition: null, apart: null });
  });

  it("have what is outside of the scenes in both, each seen by its scene's camera and in its scene's colours", () => {
    const tl = two({ top: `${TOP}palette ink #111111\n`, inA: "bg red\nlook 30px 0px", inB: "bg ink\npalette ink #eeeeee\nrect 4 4  #own", outside: "rect 9 9:  #both\n  fill ink\n" });
    const { picture, next, over } = at(tl);
    expect([ids(picture), ids(next!.picture), over]).toEqual([["a/bg1", "both"], ["b/bg1", "own", "both"], null]);
    expect([picture, next!.picture].map((p) => p.camera.viewProj)).toEqual(tl.scenes.map((s) => cameraAt(tl, 8, s).viewProj));
    expect(picture.camera.viewProj).not.toEqual(next!.picture.camera.viewProj);
    expect([picture, next!.picture].map((p) => (p.layers.at(-1)!.fill as { color: RGBA }).color)).toEqual([[0x11 / 255, 0x11 / 255, 0x11 / 255, 1], [0xee / 255, 0xee / 255, 0xee / 255, 1]]);
  });

  /**
   * The strictest that can be said of a seam: each picture is, to the last bit, the one that its scene would have had
   * without a transition, on the same frame of its own. So nothing in it stops, jumps or begins anew.
   */
  it("are what each scene shows without a transition, at every moment of its own", () => {
    const scene = (name: string, header: string, hue: string): string => `scene ${name} for 1s${header}:
  bg paper
  palette paper ${hue} over 3f
  orbit 0deg 0deg -> 20deg 10deg over 8f
  dof 8px focus t -> 2px focus card over 5f at 2f
  exposure 0 -> 0.4 over 9f
  blur 2px -> 0px over 9f
  displace 3px 20px every 2f
  text "one two" at 1f:  #t
    size 20px
    in rise by word stagger 1f
    out fade 3f
  group at 2f:
    echo 3 every 2f fade 60%
    pos 10px 10px -> 90px 50px over 8f
    rect 20 10:
      wobble 2px 9px every 3f
      fill ink
  panel 40 30:  #card
    rotate 0deg -> 40deg over 1s
    shadow black 8px 0px 4px
    ellipse 9 9
`;
    for (const origin of ["", " origin 500 0 200"]) {
      const text = (way: string): string => `${TOP}palette paper #ffffff, ink #111111\n${scene("a", "", "red")}${scene("b", origin + way, "blue").replaceAll("#t", "#u").replace("focus t", "focus u").replace("#card", "#sheet").replace("focus card", "focus sheet")}`;
      const [cut, tl] = [compileOk(text("")), compileOk(text(" transition fade 4f"))];
      // What the chance of a scene hangs on, and what the grain does, goes by the frame.
      const but = new Set(["seed"]);
      for (const f of SHARED) {
        const { picture, next } = at(tl, f);
        expect(looksSame(picture, at(cut, f).picture, but, 1e-9), `frame ${f} of the first`).toBe(true);
        expect(looksSame(next!.picture, at(cut, f + 4).picture, but, 1e-9), `frame ${f - 6} of the second`).toBe(true);
      }
      for (const f of [10, 11, 15]) expect(looksSame(at(tl, f).picture, at(cut, f + 4).picture, but, 1e-9), `frame ${f}`).toBe(true);
    }
  });

  it("belong to a frame's scene until the middle, and from there on to the next one", () => {
    const [tl, odd] = [two(), two({ header: "transition fade 3f" })];
    expect([5, 6, 7, 8, 9, 10].map((f) => sceneAt(tl, f)?.name)).toEqual(["a", "a", "a", "b", "b", "b"]);
    // The middle one of three is in the middle.
    expect([6, 7, 8, 9].map((f) => sceneAt(odd, f)?.name)).toEqual(["a", "a", "b", "b"]);
    expect([5, 6, 9, 10, 16].map((f) => scenesAt(tl, f).map((s) => s.name))).toEqual([["a"], ["a", "b"], ["a", "b"], ["b"], []]);
    const one = two({ header: "transition fade 1f" });
    expect([8, 9, 10].map((f) => sceneAt(one, f)?.name)).toEqual(["a", "b", "b"]);
  });

  it("may follow on one another without a frame between", () => {
    const tl = compileOk(`${TOP}scene a for 1s:\n  bg red\nscene b for 8f transition fade 4f:\n  bg blue\nscene c for 1s transition blocks white 4f:\n  bg green\n`);
    expect([9, 10].map((f) => [ids(at(tl, f).picture), ids(at(tl, f).next!.picture), at(tl, f).transition!.kind])).toEqual([[["a/bg1"], ["b/bg1"], "fade"], [["b/bg1"], ["c/bg1"], "blocks"]]);
  });
});

describe("what lies over both", () => {
  const frame = "rect 100 100:  #frame\n  fixed on\n  zindex 9\n";
  const over = (how: Parameters<typeof two>[0], f = 8): string[] | null => ids(at(two(how), f).over);

  it("leaves a frame around the picture alone", () => {
    const tl = two({ outside: frame, header: "transition zoom 4f" });
    expect(at(tl).over!.layers.map((l) => l.id)).toEqual(["frame"]);
    expect([ids(at(tl).picture), ids(at(tl).next!.picture)]).toEqual([["a/bg1"], ["b/bg1"]]);
    // It is the same from before the first frame until after the last.
    const drawn = [5, ...SHARED, 10].map((f) => { const r = at(tl, f); return (r.over ?? r.picture).layers.find((l) => l.id === "frame")!; });
    for (const one of drawn) expect(one).toEqual(drawn[0]);
  });

  it("is only what is on a level above all that either scene draws", () => {
    // On the level that scenes are on by themselves it takes part, whether they have anything there or not.
    expect(over({ outside: "rect 9 9  #logo\n" })).toBeNull();
    for (const [inA, inB, is] of [
      ["rect 1 1:\n  zindex 10", "bg blue", null], ["bg red", "rect 1 1:\n  zindex 10", null], ["bg red", "rect 1 1:\n  zindex 9\n  fixed on", null],
      ["rect 1 1:\n  zindex 9", "rect 1 1:\n  zindex 8\n  fixed on", ["frame"]], ["group:\n  zindex 9\n  rect 1 1:\n    zindex 1", "bg blue", null],
    ] as const) expect(over({ inA, inB, outside: frame }), `${inA}, ${inB}`).toEqual(is);
    expect(over({ outside: "rect 9 9:  #low\n  zindex 1\n  fixed on\nrect 9 9:  #high\n  zindex 3\n  fixed on\n", inA: "rect 1 1:\n  zindex 2" })).toEqual(["high"]);
  });

  it("is that from the first frame to the last, also when something is above it for only a while", () => {
    for (const life of ["for 7f", "at 9f"]) expect(SHARED.map((f) => over({ inA: `bg red\nrect 1 1 ${life}:\n  zindex 10`, outside: frame }, f)), life).toEqual([null, null, null, null]);
    expect(SHARED.map((f) => over({ inA: "bg red\nrect 1 1 for 6f:\n  zindex 10", outside: frame }, f))).toEqual(SHARED.map(() => ["frame"]));
  });

  it("is only what looks the same in both: otherwise it would change with a jump", () => {
    const [flying, tinted] = ["rect 9 9:  #x\n  zindex 9\n", "rect 9 9:  #x\n  zindex 9\n  fixed on\n  fill ink\n"];
    const top = `${TOP}palette ink #111111\n`;
    expect(over({ outside: flying })).toEqual(["x"]);
    expect(over({ outside: flying, inB: "zoom 120%" })).toBeNull();
    expect(over({ outside: `orbit 0deg 0deg -> 30deg 0deg over 1s\n${flying}` })).toEqual(["x"]);
    expect(over({ outside: tinted, top })).toEqual(["x"]);
    expect(over({ outside: tinted, top, inA: "palette ink #222222\nrect 1 1:\n  fill ink" })).toBeNull();
    // Of what it lies under, nothing may be over the two either: it would change places with that.
    expect(over({ outside: `${tinted}rect 5 5:  #y\n  zindex 8\n  fixed on\n`, top, inA: "palette ink #222222\nrect 1 1:\n  fill ink" })).toBeNull();
    expect(over({ outside: `${tinted}rect 5 5:  #y\n  zindex 10\n  fixed on\n`, top, inA: "palette ink #222222\nrect 1 1:\n  fill ink" })).toEqual(["y"]);
  });

  it("is a group with all that is in it, and a mask with what it is for", () => {
    const outside = "panel 50 50:  #p\n  zindex 9\n  fixed on\n  rect 5 5  #in\nrect 9 9:  #m\n  zindex 9\n  fixed on\n  mask hole\nellipse 5 5:  #hole\n  zindex 9\n  fixed on\n";
    const recipe = at(two({ outside }));
    expect([ids(recipe.over), ids(recipe.over!.layers[0]!.picture), recipe.over!.layers[1]!.mask!.layer.id]).toEqual([["p", "m"], ["p/in"], "hole"].map((x) => (Array.isArray(x) ? x.map((id) => id.replace("p/in", "in")) : x)));
    expect([ids(recipe.picture), ids(recipe.next!.picture)]).toEqual([["a/bg1"], ["b/bg1"]]);
  });

  it("is nothing while something is done to one scene as a whole", () => {
    expect(over({ outside: frame, inA: "bg red\ninvert 100%" })).toBeNull();
    expect(over({ outside: frame, inB: "bg blue\nblur 4px -> 0px over 3f" })).toBeNull();
    // What is done to the whole piece is done to the two and to what is over them, all at once.
    const { picture, next, over: lies } = at(two({ outside: `${frame}blur 4px\n` }));
    expect([picture.blur, next!.picture.blur, lies!.blur, ids(lies)]).toEqual([0, 0, 4, ["frame"]]);
    const alone = at(two({ outside: "blur 4px\n" }));
    expect([alone.picture.blur, alone.next!.picture.blur, alone.over]).toEqual([4, 4, null]);
  });
});

describe("the finish of two scenes", () => {
  const plain: FinishDraw = { exposure: 0, contrast: 1, saturation: 1, temperature: 0, vignette: 0, grain: 0, rgbsplit: 0, flash: 0, flashColor: [1, 1, 1], seed: 0 };
  it("is done once when it is the same", () => {
    const { apart, finish: whole } = at(two({ outside: "exposure 0.5\nvignette 40%\ngrain 10%\n" }));
    expect([apart, whole]).toEqual([null, { ...plain, exposure: 0.5, vignette: 0.4, grain: 0.1, seed: 8 }]);
  });

  it("is done to each as far as they differ, and to what is over them with the numbers between", () => {
    const tl = two({ inA: `bg red\nexposure -1`, inB: `bg blue\nexposure 1`, outside: "rgbsplit 4px\nsaturation 50%\nvignette 40%\n" + "rect 9 9:\n  zindex 9\n  fixed on\n" });
    const { apart, finish: whole, transition, over } = at(tl);
    const e = transition!.eased;
    expect(over).not.toBeNull();
    // Whatever comes before the last thing that differs is done with it, for these are done one after the other.
    expect(apart).toEqual({ picture: { ...plain, rgbsplit: 4, exposure: -1 }, next: { ...plain, rgbsplit: 4, exposure: 1 }, over: { ...plain, rgbsplit: 4, exposure: 2 * e - 1 } });
    expect(whole).toEqual({ ...plain, saturation: 0.5, vignette: 0.4, seed: 8 });
  });

  it("goes by the whole transition, so that nothing is done now before and now after", () => {
    const tl = two({ inB: "bg blue\nexposure 0 -> 1 over 1f -> 0 over 1f at 1f", outside: "rgbsplit 4px\n" });
    expect(SHARED.map((f) => [at(tl, f).apart!.picture.rgbsplit, at(tl, f).finish.rgbsplit])).toEqual(SHARED.map(() => [4, 0]));
    expect(SHARED.map((f) => at(tl, f).apart!.next.exposure)).toEqual([0, 0, 1, 0]);
  });

  it("leaves a flash to the end as well: it is the piece's, wherever it is written", () => {
    const tl = two({ inA: "bg red\nexposure 1", inB: "bg blue\nflash red 3f at 1f" });
    for (const f of SHARED) expect([at(tl, f).apart!.picture.flash, at(tl, f).apart!.next.flash]).toEqual([0, 0]);
    expect(at(tl, 7).finish).toMatchObject({ flash: 1, flashColor: [1, 0, 0] });
  });

  it("leaves the grain to the end: it is on the film and not in the picture", () => {
    const tl = two({ inA: `bg red\ngrain 20%` });
    expect(SHARED.map((f) => at(tl, f).apart)).toEqual([null, null, null, null]);
    for (const f of SHARED) expect(at(tl, f).finish.grain).toBeCloseTo(0.2 * (1 - at(tl, f).transition!.eased), 12);
  });

  it("starts and ends where the scenes have it", () => {
    const tl = two({ inA: `bg red\nexposure -1\ngrain 20%`, header: "transition fade 9f", outside: "exposure 1\n" });
    const [first, last] = [at(tl, 1).apart!.over.exposure, at(tl, 9).apart!.over.exposure];
    expect(first).toBeGreaterThan(-1);
    expect(first).toBeLessThan(-0.95);
    expect(last).toBeLessThan(1);
    expect(last).toBeGreaterThan(0.95);
  });
});

describe("how far a transition is", () => {
  const SIXTY = 'project "t" 100x100 @60\n';
  const drawn = (header: string, top = SIXTY) => { const tl = two({ header: `transition ${header}`, top }); const { start, transition } = tl.scenes[1]!; return Array.from({ length: transition!.length }, (_, i) => at(tl, start + i).transition!); };

  it("goes by its easing, and says how fast it goes", () => {
    const all = drawn("wipe 90deg 10f");
    expect(all.map((t) => t.progress)).toEqual(Array.from({ length: 10 }, (_, i) => (i + 0.5) / 10));
    all.forEach((t) => expect(t.eased).toBeCloseTo(evalEase(EASINGS.pro!, t.progress), 12));
    expect(all[0]).toMatchObject({ kind: "wipe", values: [90], colors: [], seed: 0, steps: 0 });
    // As much a second as it goes: over all of its frames that is the whole way.
    expect(all.reduce((sum, t) => sum + t.pace / 60, 0)).toBeCloseTo(1, 9);
    expect(drawn("wipe 10f ease linear").map((t) => t.pace)).toEqual(all.map(() => expect.closeTo(6, 4)));
  });

  it("goes in steps when it is cut by hand: so many a second, whatever the frame rate", () => {
    const steps = (header: string, fps: number): number => drawn(header, `project "t" 100x100 @${fps}\n`)[0]!.steps;
    expect([60, 30, 24].map((fps) => steps("scramble", fps))).toEqual([12, 12, 12]);
    expect([60, 30].map((fps) => steps("blocks red", fps))).toEqual([7, 7]);
    // Two at least, and never more than there are frames.
    expect([steps("scramble 2f", 60), steps("scramble 16f", 60), steps("blocks red 5f", 30), steps("scramble 1f", 60)]).toEqual([2, 5, 5, 1]);
  });

  it("gives the frames that are left over to the steps with the most to see, and none to the torn picture", () => {
    const held = (length: number, fps: number): number[] => drawn(`scramble ${length}f`, `project "t" 100x100 @${fps}\n`).map((t) => Math.floor(t.step));
    // As in the reference: of twelve pictures on fourteen frames the first wild one and the second of those that land are there twice.
    expect(held(14, 24)).toEqual([0, 1, 2, 3, 4, 4, 5, 6, 7, 8, 9, 9, 10, 11]);
    expect(held(36, 60)).toEqual(Array.from({ length: 36 }, (_, i) => Math.floor(i / 3)));
    expect(held(18, 30)).toEqual([0, 1, 2, 3, 4, 4, 5, 5, 6, 6, 7, 8, 8, 9, 9, 10, 10, 11]);
    for (const [length, fps] of [[17, 24], [20, 24], [23, 30], [50, 60], [7, 60], [11, 24]] as const) {
      const all = held(length, fps), steps = drawn(`scramble ${length}f`, `project "t" 100x100 @${fps}\n`)[0]!.steps;
      const times = Array.from({ length: steps }, (_, k) => all.filter((s) => s === k).length);
      expect(Math.max(...times) - Math.min(...times), `${length}f at ${fps}`).toBeLessThanOrEqual(1);
      expect(Math.min(...times), `${length}f at ${fps}`).toBe(Math.floor(length / steps));
      expect(all, `${length}f at ${fps}`).toEqual([...all].sort((a, b) => a - b));
      // The torn one comes right before those that land, from 65% of the time on.
      if (steps > 3) expect(times[Math.ceil(0.65 * steps - 0.5) - 1], `${length}f at ${fps}`).toBe(Math.min(...times));
    }
  });

  it("says how far it is in a step, whatever the easing", () => {
    for (const ease of ["linear", "pro", "arrive", "pop"]) for (const kind of ["scramble", "blocks red"]) {
      const all = drawn(`${kind} 16f ease ${ease}`);
      for (const t of all) {
        expect(t.step, `${kind} ${ease}`).toBeGreaterThanOrEqual(0);
        expect(t.step, `${kind} ${ease}`).toBeLessThanOrEqual(t.steps);
      }
    }
    expect(drawn("scramble 6f")[0]!.step).toBeCloseTo(1 / 6, 6);
    expect(drawn("fade")[0]!.step).toBe(0);
  });

  it("covers everything in the middle of its blocks, whatever the easing", () => {
    for (const ease of ["linear", "arrive", "depart", "pop"]) {
      const all = drawn(`blocks red 16f ease ${ease}`);
      expect(all.filter((t) => t.eased > 0.4 && t.eased < 0.6).length, ease).toBeGreaterThan(0);
      expect(all.slice(0, 8).every((t) => t.eased <= 0.5 + 0.1) && all.slice(8).every((t) => t.eased >= 0.5), ease).toBe(true);
    }
  });

  it("has its colours from the palette of the new scene, as they are at that moment", () => {
    const tl = two({ top: `${TOP}palette sun #ff0000\n`, inA: "bg sun", inB: "bg sun\npalette sun #ffff00 at 1f\npalette sun #00ff00 at 2f", header: "transition glow sun 4f" });
    expect(SHARED.map((f) => at(tl, f).transition!.colors)).toEqual([[[1, 0, 0, 1]], [[1, 1, 0, 1]], [[0, 1, 0, 1]], [[0, 1, 0, 1]]]);
  });
});
