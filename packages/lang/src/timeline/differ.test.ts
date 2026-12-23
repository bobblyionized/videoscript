import { describe, expect, it } from "vitest";
import { canonicalJson } from "./canonical.js";
import { compile } from "../compile/compile.js";
import { compileOk, inputOf, layerOf, sceneOf, timelineOf } from "../testing.js";
import { mayDiffer, type Run } from "./differ.js";
import { EASINGS } from "./easing.js";
import type { Layer, Timeline, Track } from "./ir.js";
import { frameRecipe } from "./recipe.js";

const known = new WeakMap<Timeline, Map<number, string>>();
/** What is seen on a frame, as text: nothing in it is called by its name. */
function seen(tl: Timeline, frame: number): string {
  let frames = known.get(tl);
  if (frames === undefined) known.set(tl, (frames = new Map()));
  let text = frames.get(frame);
  if (text === undefined) frames.set(frame, (text = JSON.stringify({ ...frameRecipe(tl, frame), glyphs: null }, (key, value: unknown) => (key === "id" ? undefined : value))));
  return text;
}

/** The frames of `after` that are not in `runs` although they look other than in `before`. */
function missed(before: Timeline, after: Timeline, runs: readonly Run[]): number[] {
  const out: number[] = [];
  const format = canonicalJson([before.width, before.height, before.fps]) === canonicalJson([after.width, after.height, after.fps]);
  for (let f = 0; f < after.duration; f++) {
    if (runs.some(({ from, to }) => f >= from && f < to)) continue;
    if (!format || f >= before.duration || seen(before, f) !== seen(after, f)) out.push(f);
  }
  return out;
}

const piece = (body: string, head = "100x100 @10"): Timeline => compileOk(`project "t" ${head}\n${body}`);
const track = (...keys: [f: number, v: number][]): Track => ({ keys: keys.map(([f, v]) => ({ f, v })) });
const alone = (over: Partial<Layer>, piece_: Partial<Timeline> = {}): Timeline => timelineOf([layerOf("a", over)], piece_);

describe("where two versions of a piece may differ", () => {
  it("is nowhere for the same piece, whatever its things are called", () => {
    const one = piece("scene a for 1s:\n  rect 4 4\n  group:\n    ellipse 5 5\n");
    const other = piece("# a note\nscene b for 1s intent \"the same\":\n  note \"nothing\"\n  rect 4 4:  #x\n    opacity 100%\n  group:  #g\n    ellipse 5 5\n");
    expect(mayDiffer(one, one)).toEqual([]);
    // A track that says what is the case without it is another thing, and only the frames can tell that it looks the same.
    expect(mayDiffer(one, piece("scene b for 1s:\n  rect 4 4:  #x\n    pos 50% 50%\n  group:  #g\n    ellipse 5 5\n"))).toEqual([{ from: 0, to: 10 }]);
    expect(missed(one, other, mayDiffer(one, other))).toEqual([]);
    const named = piece("scene b for 1s intent \"the same\":\n  note \"nothing\"\n  rect 4 4  #x\n  group:  #g\n    ellipse 5 5\n");
    expect(mayDiffer(one, named)).toEqual([]);
    // A note with a time is for the storyboard: nothing is drawn again for it.
    const noted = (at: string) => piece(`scene a for 1s:\n  note "it lands" at ${at}\n  rect 4 4\n  group:\n    ellipse 5 5\n`);
    expect(mayDiffer(one, noted("3f"))).toEqual([]);
    expect(mayDiffer(noted("3f"), noted("6f"))).toEqual([]);
  });

  it("is the life of what was changed, added or taken away", () => {
    const with_ = (line: string) => piece(`scene a for 3s:\n  ellipse 9 9\n${line === "" ? "" : `  ${line}\n`}`);
    expect(mayDiffer(with_("rect 4 4 at 1s for 1s"), with_("rect 5 4 at 1s for 1s"))).toEqual([{ from: 10, to: 20 }]);
    expect(mayDiffer(with_(""), with_("rect 4 4 at 1s for 1s"))).toEqual([{ from: 10, to: 20 }]);
    expect(mayDiffer(with_("rect 4 4 at 1s for 1s"), with_(""))).toEqual([{ from: 10, to: 20 }]);
  });

  it("is also when something is elsewhere that goes to it by its name", () => {
    const car = (goes: string, more = "") => piece(`scene a for 4s:\n  group:\n    opacity 0%\n    rect 9 9:  #car\n      pos 0px 0px -> 50px 0px over 5f at 1s\n      pos ${goes} at 2s\n${more}  ellipse 4 4:\n    pos car\n`);
    expect(mayDiffer(car("50px 0px -> 50px 20px over 4f"), car("50px 0px -> 50px 20px over 6f"))).toEqual([{ from: 20, to: 27 }]);
    // A thing that it does not go to is none of its business.
    const other = "    rect 7 7:\n      pos 5px 5px\n";
    expect(mayDiffer(car("0px 0px"), car("0px 0px", other))).toEqual([{ from: 0, to: 40 }]);
  });

  it("is the time that something is there for longer, and not all of its life", () => {
    const lives = (when: string, more = "") => piece(`scene a for 3s:\n  ellipse 9 9\n  group ${when}:\n    rect 4 4\n${more}`);
    expect(mayDiffer(lives("at 1s for 5f"), lives("at 1s for 1s"))).toEqual([{ from: 15, to: 20 }]);
    expect(mayDiffer(lives("at 5f for 1s"), lives("at 7f for 1s"))).toEqual([{ from: 5, to: 7 }, { from: 15, to: 17 }]);
    // Steps are counted from its start, so it is another one all through.
    const step = "    step 5fps\n";
    expect(mayDiffer(lives("at 5f for 1s", step), lives("at 7f for 1s", step))).toEqual([{ from: 5, to: 17 }]);
  });

  it("is between the keys around those that differ, and as far as the shutter reaches", () => {
    const moving = (v: number) => alone({ tracks: { posX: track([10, 0], [20, 5], [30, v], [40, 5], [50, 0]) } });
    expect(mayDiffer(moving(1), moving(2))).toEqual([{ from: 20, to: 41 }]);
    // The shutter is open a quarter of a frame to each side, so a key between two frames can be seen on both.
    const odd = (v: number) => alone({ tracks: { posX: track([10.1, 0], [20.1, 5], [30, v], [40.9, 5], [50, 0]) } });
    expect(mayDiffer(odd(1), odd(2))).toEqual([{ from: 20, to: 42 }]);
    const first = (v: number) => alone({ tracks: { posX: track([10, v], [20, 5], [30, 0]) } });
    expect(mayDiffer(first(1), first(2))).toEqual([{ from: 0, to: 21 }]);
    const last = (v: number) => alone({ tracks: { posX: track([10, 1], [20, 5], [30, v]) } });
    expect(mayDiffer(last(1), last(2))).toEqual([{ from: 20, to: 90 }]);
  });

  it("ends with the later of two last keys at which it stands still where it did", () => {
    const until = (f: number, v = 5) => alone({ tracks: { posX: track([10, 1], [f, v]) } });
    expect(mayDiffer(until(20), until(30))).toEqual([{ from: 10, to: 31 }]);
    expect(mayDiffer(until(30), until(20))).toEqual([{ from: 10, to: 31 }]);
    expect(mayDiffer(until(20), until(30, 6))).toEqual([{ from: 10, to: 90 }]);
    // One key more, and one that is another in the middle, with others after it.
    expect(mayDiffer(until(20), alone({ tracks: { posX: track([10, 1], [20, 5], [40, 5]) } }))).toEqual([{ from: 20, to: 41 }]);
    const between = (f: number) => alone({ tracks: { posX: track([10, 1], [f, 5], [50, 7]) } });
    expect(mayDiffer(between(20), between(30))).toEqual([{ from: 10, to: 51 }]);
  });

  it("knows a key that was put in, taken out or eased another way", () => {
    const keys = (...at: [number, number][]) => alone({ tracks: { posX: track(...at) } });
    expect(mayDiffer(keys([0, 0], [20, 1], [60, 2]), keys([0, 0], [20, 1], [40, 3], [60, 2]))).toEqual([{ from: 20, to: 61 }]);
    const eased = (name: string) => alone({ tracks: { posX: { keys: [{ f: 0, v: 0 }, { f: 10, v: 1 }, { f: 20, v: 2, ease: EASINGS[name]! }, { f: 30, v: 3 }] } } });
    // The way to a key is its own: once there, all is as it was.
    expect(mayDiffer(eased("pro"), eased("soft"))).toEqual([{ from: 10, to: 21 }]);
    const jump = (v: number) => alone({ tracks: { posX: { keys: [{ f: 0, v: 0 }, { f: 20, v, ease: { kind: "hold" } }, { f: 40, v: 1, ease: { kind: "hold" } }] } } });
    expect(mayDiffer(jump(2), jump(3))).toEqual([{ from: 20, to: 41 }]);
  });

  it("goes on for as long as a step holds a time that has gone", () => {
    const stepped = (v: number) => alone({ step: 7, tracks: { posX: track([10, 0], [20, v], [30, 0]) } });
    // Of the time 30, at which they meet again, the last frame is 7 later at most.
    expect(mayDiffer(stepped(1), stepped(2))).toEqual([{ from: 10, to: 38 }]);
    const echoed = (v: number) => alone({ echo: { count: 3, every: 4, fade: 1, taper: 0 }, tracks: { posX: track([10, 0], [20, v], [30, 0]) } });
    expect(mayDiffer(echoed(1), echoed(2))).toEqual([{ from: 10, to: 43 }]);
  });

  it("goes on for as long as the copies of copies are behind", () => {
    const nested = (v: number) => timelineOf([
      layerOf("g", { kind: "group", shape: null, fill: null, echo: { count: 2, every: 5, fade: 0, taper: 0 } }),
      layerOf("a", { parent: "g", echo: { count: 3, every: 4, fade: 0, taper: 0 }, tracks: { posX: track([10, 0], [20, v], [30, 0]) } }),
    ]);
    expect(missed(nested(1), nested(2), mayDiffer(nested(1), nested(2)))).toEqual([]);
    expect(mayDiffer(nested(1), nested(2))).toEqual([{ from: 10, to: 53 }]);
    // A mask shows as late as what it is the mask of.
    const masked = (v: number) => timelineOf([
      layerOf("a", { mask: { layer: "m", invert: false }, echo: { count: 3, every: 4, fade: 0, taper: 0 }, tracks: { posX: track([0, 0], [80, 80]) } }),
      layerOf("m", { kind: "group", shape: null, fill: null }),
      layerOf("in", { parent: "m", echo: { count: 1, every: 9, fade: 0, taper: 0 }, tracks: { posX: track([10, 0], [20, v], [30, 0]) } }),
    ]);
    expect(missed(masked(1), masked(2), mayDiffer(masked(1), masked(2)))).toEqual([]);
    expect(mayDiffer(masked(1), masked(2))).toEqual([{ from: 10, to: 52 }]);
  });

  it("goes on after a thing has gone that the copies of its group still show", () => {
    const gone = (width: number) => piece(`scene a for 2s:\n  group:\n    echo 2 every 3f fade 0%\n    pos 0px 0px -> 90px 0px ease linear\n    rect ${width} 4 for 5f\n    rect 1 1\n  ellipse 9 9 at 7f\n`);
    expect(missed(gone(4), gone(5), mayDiffer(gone(4), gone(5)))).toEqual([]);
    expect(mayDiffer(gone(4), gone(5))).toEqual([{ from: 0, to: 11 }]);
    // The same when it is only its way that is another, up to the moment it goes.
    const going = (far: number) => piece(`scene a for 2s:\n  group:\n    echo 2 every 3f fade 0%\n    pos 0px 0px -> 90px 0px ease linear\n    rect 9 4 for 5f:\n      pos 0px 0px -> 0px ${far}px over 5f\n    rect 1 1\n`);
    expect(missed(going(4), going(5), mayDiffer(going(4), going(5)))).toEqual([]);
  });

  it("knows from when on it is counted that something is drawn again", () => {
    // The thing is there on the same frames, in a scene that begins one later.
    const since = (first: number, line: string, inScene = "") => piece(`scene one for ${first}f:\n  rect 4 4\nscene two for ${30 - first}f:\n${inScene}  rect 40 40 at ${15 - first}f for 6f:\n    ${line}\n`);
    for (const line of ["wobble 3px 20px every 2f", "scramble 4 9px every 2f"]) {
      const [a, b] = [since(10, line), since(11, line)];
      expect(missed(a, b, mayDiffer(a, b)), line).toEqual([]);
    }
    const [a, b] = [since(10, "fill red", "  displace 3px 20px every 2f\n"), since(11, "fill red", "  displace 3px 20px every 2f\n")];
    expect(missed(a, b, mayDiffer(a, b))).toEqual([]);
  });

  it("is only a part of a scene when it is only for a while that something else is done to that", () => {
    const tinted = (share: number) => piece(`scene a for 3s:\n  tint red 0% -> red ${share}% over 5f -> red 0% over 5f at 1s\n  rect 4 4\n`);
    expect(missed(tinted(40), tinted(50), mayDiffer(tinted(40), tinted(50)))).toEqual([]);
    expect(mayDiffer(tinted(40), tinted(50))).toEqual([{ from: 10, to: 21 }]);
  });

  it("is all that comes after a drift that was changed", () => {
    const drifting = (amount: number) => alone({ tracks: { posX: { keys: [], moves: [{ kind: "sway", amount, period: 20, from: 30, seed: 0 }] } } });
    expect(mayDiffer(drifting(1), drifting(2))).toEqual([{ from: 30, to: 90 }]);
  });

  it("follows the camera and the finish of the scene that is on", () => {
    const zoomed = (v: number, own = false) => timelineOf([layerOf("a")], {
      camera: { lens: 50, tracks: { zoom: track([0, 1], [40, v], [50, 1]) } },
      scenes: [sceneOf("one", 0, 30), sceneOf("two", 30, 45, own ? { camera: { zoom: track([30, 2]) } } : {}), sceneOf("three", 45, 90)],
    });
    expect(mayDiffer(zoomed(2), zoomed(3))).toEqual([{ from: 0, to: 51 }]);
    // The second scene has a zoom of its own, and does not see that of the piece.
    expect(mayDiffer(zoomed(2, true), zoomed(3, true))).toEqual([{ from: 0, to: 30 }, { from: 45, to: 51 }]);
    const graded = (v: number) => timelineOf([layerOf("a")], { finish: { exposure: track([0, 0], [40, v], [50, 0]) } });
    expect(mayDiffer(graded(1), graded(2))).toEqual([{ from: 0, to: 51 }]);
  });

  it("knows who has a colour of the palette, and in which scene it is another", () => {
    const palette = (ink: string, inTwo = "") => piece(`palette ink ${ink}, sun #ffb52e, half mix(ink, sun, 50%)\nscene one for 1s:\n  rect 4 4:\n    fill ink\nscene two for 1s:\n${inTwo}  rect 4 4:\n    fill half\nscene three for 1s:\n  rect 4 4:\n    fill sun\n`);
    expect(mayDiffer(palette("#000000"), palette("#101010"))).toEqual([{ from: 0, to: 20 }]);
    // It is ink that changes, five frames into the scene, and what is made from it.
    expect(mayDiffer(palette("#000000", "  palette ink #ff0000 at 5f\n"), palette("#000000", "  palette ink #ff8800 at 5f\n"))).toEqual([{ from: 15, to: 20 }]);
    // What is outside the scenes has the colours of the one that is on.
    const outside = (red: string) => piece(`palette ink #000000\nrect 4 4:\n  fill ink\nscene one for 1s:\n  rect 4 4\nscene two for 1s:\n  palette ink ${red}\n  rect 4 4\n`);
    expect(mayDiffer(outside("#ff0000"), outside("#ff8800"))).toEqual([{ from: 10, to: 20 }]);
  });

  it("follows the element that is in focus, also after it has gone", () => {
    const focus = (z: number) => piece(`scene a for 1s:\n  dof 10px focus far\n  rect 4 4 for 4f:  #far\n    pos 10px 10px ${z}px\n  rect 4 4 at 6f\nscene b for 1s:\n  rect 4 4\n`);
    expect(missed(focus(100), focus(200), mayDiffer(focus(100), focus(200)))).toEqual([]);
    // Of a group it is the middle of what is in it: here of something that has a colour and nothing else to see.
    const inGroup = (z: number) => piece(`scene a for 1s:\n  dof 10px focus g\n  group:  #g\n    rect 4 4:\n      pos 0px 0px ${z}px\n      opacity 0%\n  rect 30 30`);
    expect(missed(inGroup(100), inGroup(200), mayDiffer(inGroup(100), inGroup(200)))).toEqual([]);
    expect(mayDiffer(inGroup(100), inGroup(200))).toEqual([{ from: 0, to: 10 }]);
    expect(mayDiffer(focus(100), focus(200))).toEqual([{ from: 0, to: 10 }]);
  });

  it("is everywhere for another format, and at the end of a piece that has become longer", () => {
    const long = (s: number, head?: string) => piece(`scene a for 1s:\n  rect 4 4\nscene b for ${s}s:\n  rect 5 5\n`, head);
    for (const head of ["200x100 @10", "100x200 @10"]) expect(mayDiffer(long(1), long(1, head)), head).toEqual([{ from: 0, to: 20 }]);
    expect(mayDiffer(long(1), long(1, "100x100 @20"))).toEqual([{ from: 0, to: 40 }]);
    expect(mayDiffer(long(1), long(2))).toEqual([{ from: 20, to: 30 }]);
    expect(mayDiffer(long(2), long(1))).toEqual([]);
    expect(mayDiffer(piece(""), long(1))).toEqual([{ from: 0, to: 20 }]);
    expect(mayDiffer(long(1), piece(""))).toEqual([]);
  });

  it("does not take a thing for another that only stands elsewhere in the order", () => {
    const at = (a: string, b: string) => piece(`scene a for 1s:\n  ${a}\n  ${b}\n`);
    expect(mayDiffer(at("rect 40 40", "ellipse 40 40"), at("ellipse 40 40", "rect 40 40"))).toEqual([{ from: 0, to: 10 }]);
    // The same things in the same order, and one of them is no longer in the group.
    const inside = (is: boolean) => piece(`scene a for 1s:\n  group:\n    opacity 50%\n    rect 1 1\n${is ? "  " : ""}  rect 4 4\n`);
    expect(mayDiffer(inside(true), inside(false))).toEqual([{ from: 0, to: 10 }]);
  });
});

/** Pieces that have between them something of everything that a frame is made of. */
const FRAME = `project "t" 200x200 @10
palette ink #16181d, paper #eceae4, sun #ffb52e, warm mix(sun, ink, 30%)
bg paper -> ink over 1s at 1s
zoom 100% -> 120% over 1s at 2s
grain 4%
rect 30 30:  #rider
  fill warm
  pos 20px 20px -> 180px 180px ease pro over 3s
  step 5fps
group:
  fixed on
  zindex 2
  pos 160px 40px
  rect 30 30
  ellipse 20 20:
    fill ink
    zindex -1
    pos 9px 9px -> -9px 9px over 1s
scene one for 1.5s intent "first":
  note "words"
  palette sun #ff5b2e over 5f at 5f
  look 100px 100px -> 110px 90px over 1s
  dof 12px focus card -> 12px focus near over 5f at 5f
  panel 80 60 radius 8:  #card
    fill sun
    stroke ink 2px -> ink 6px over 5f
    tilt 0deg 0deg -> 10deg 30deg over 1s
    text "Hey you" at 2f:
      size 20px
      color paper
      wiggle pos 2px 2px every 5f
    rect 40 30:
      size 50% 50%
      fill linear(ink, sun, 30deg)
      mask hole
    ellipse 20 20:  #hole
      pos 0px 0px -> 10px 10px over 8f
  rect 20 20 for 8f:  #near
    pos 40px 150px 60px
    shadow alpha(ink, 40%) 4px 0px 2px -> alpha(ink, 80%) 8px 0px 4px over 5f
  flash sun 3f at 1s
scene two for 1.5s origin 300 0 0 transition wipe 30deg 4f ease soft:
  orbit 0deg 0deg -> 20deg 10deg over 1s
  exposure 0 -> 0.5 over 5f
  group:  #all
    pos 100px 100px
    rotate 0deg -> 40deg over 1s
    glow 4px
    repeat 3 stagger 2f:  #dots
      ellipse 12 12:
        fill sun
        pos ($i * 20px) 0px ($i * 30px)
        scale 0% -> 100% ease spring.stiff over 6f
  text "One\\nTwo" until end-3f:
    size 24px
    opacity 0% -> 100% over 4f
    blur 6px -> 0px over 4f
scene three for 1s:
  bg sun
  line 10 10 90 90:
    stroke ink 4px
    trim 0% 0% -> 0% 100% over 8f
    dash 4px 4px
  star 5 30 12 at 3f:
    blend multiply
`;

const WORDS = `project "t" 200x200 @10
palette ink #16181d, sun #ffb52e
image still = "still.png"
bg #eceae4
scene one for 2s:
  text "Ab cd":  #title
    size 24px
    pos 100px 30px -> 100px 40px over 1s
    color linear(ink, sun, 90deg)
    each letter stagger 1f from center:
      pos 0px 20px -> 0px 0px ease arrive over 5f
      opacity 0% -> 100% over 4f
      wiggle rotate 9deg every 6f
    out drop 5f by letter stagger 1f
  text "{,} cups":
    count 10 -> 2400 ease linear over 8f at 2f
    size 14px
    pos 60px 70px
    figures tabular
  text "typed":
    type 2f cursor bar at 3f
    size 14px
    pos 150px 70px
    color ink
  text "Found":
    decode 6f stagger 1f at 1f
    size 14px
    pos 60px 100px
    color ink
  text "Go *now* go":
    size 16px
    pos 140px 100px
    color ink
    em:
      font "Anton"
      color sun -> ink over 6f at 5f
    in cover ink 8f by word stagger 2f
    out uncover sun 6f by word
  text "LINE":
    size 30px
    pos 60px 150px
    stroke ink 1px
    trim 0% 0% -> 0% 100% over 9f
  text "Two\\nrows":
    size 14px
    pos 150px 150px
    in scatter 6f by line stagger 3f
    out draw 7f
  image still:
    size 30px 30px
    pos 20px 180px
    in wipe 30deg 6f
    out pop 4f at 1.2s
  rect around title 4px 3px radius 4:
    fill none
    stroke sun 2px
    in draw 6f at 2f
scene two for 1s:
  rect 60 30:  #chip
    in flip 5f
    out focus 4f
  line under chip 3px:
    stroke sun 3px
    in fade
`;

const PLACES = `project "t" 200x200 @10
palette ink #16181d, sun #ffb52e
svg logo = "logo.svg"
bg #eceae4
scene one for 2s:
  row gap 6px align end stagger 2f:  #bars
    pin bottom 10px -> 30px over 8f
    each h in 20, 34, 28:
      rect 12 h radius 3:
        fill sun
        pos 0px 20px -> 0px 0px over 5f
  panel hug 8px 4px radius 6:
    pin top left 6px 8px
    fill ink
    stack gap 3px align start:
      text "One":
        size 12px
      rect 20 4 at 4f
  ring 30 start 20deg arc 300deg face out:
    pos 140px 60px
    radius 30px -> 40px over 1s
    turn 0deg -> 90deg ease linear over 2s
    ellipse 8 8:
      fill sun
    rect 8 8:
      in pop 5f
  grid 2 gap 4px 6px cell 14px 12px:
    pos 40px 110px
    tilt 20deg 0deg
    repeat 4 stagger 1f:
      rect 10 8
  burst 8 10 24:
    pos 100px 110px
    stroke ink 3px
    cap round
    taper 10% 40%
    trim 0% 0% -> 0% 100% over 8f
  pixels 4px:
    pos 160px 130px
    fill sun -> ink over 9f
    key a sun, b ink
    row ".#a#."
    row "#bab#"
  svg logo 40:  #mark
    pos 100px 160px
    stroke ink 2px
    each path stagger 3f:
      scale 0% -> 100% over 6f
      rotate -40deg -> 0deg over 6f
scene two for 1s:
  svg logo 60:
    wobble 2px 20px every 2f
    dash 6px 3px
    in draw 6f
  path "M0 0 L40 0 L40 30":
    pos 150px 150px
    fill none
    stroke sun 4px
    join round
    wobble 3px 30px
  rect 50 50:
    pos 50px 150px
    mask hole invert
  group:  #hole
    pos 50px 150px
    ellipse 20 20:
      pos -9px 0px -> 9px 0px over 8f
`;

const LOOKS = `project "t" 200x200 @10
palette ink #16181d, sun #ffb52e
blur 6px -> 0px over 5f
bg rings(white, sun, gap=30px, phase=0) -> rings(white, sun, gap=30px, phase=2) ease linear
scene one for 1.5s:
  displace 3px 40px every 3f
  duotone ink sun at 1s
  ellipse 40 40:
    pos 50px 50px -> 150px 60px over 1.2s
    fill dots(sun, ink, gap=8px, size=20%) -> dots(sun, ink, gap=8px, size=90%) over 9f
    echo 3 every 2f fade 70%
  group:  #pack
    pos 60px 130px -> 120px 130px over 1s
    echo 2 every 3f
    reflect 3px 40% 80%
    rect 30 24 for 8f:
      echo 2 every 1f fade 50%
      rotate 0deg -> 60deg over 8f
      fill noise(ink, sun, size=20px, phase=0) -> noise(ink, sun, size=20px, phase=1) over 9f
    ellipse 14 14 at 3f:
      in cover ink 5f
      mask lid
    rect 20 9:  #lid
      pos 4px 0px
  rect 50 50:
    pos 150px 150px
    fill checker(white, ink, size=10px)
    scramble 5 12px every 2f seed 4
    halftone 5px 30deg
    gradientmap ink, sun 40%, white
  text "Look":
    size 30px
    pos 100px 90px
    color stripes(ink, sun, gap=6px)
    rgbsplit 0px -> 3px over 6f
    posterize 4
    pixelate 0px -> 5px over 7f at 6f
scene two for 1.5s transition glow sun 5f:
  blur 0px -> 8px over 6f at 8f
  tint sun 0% -> sun 60% over 6f
  scramble 6 0px -> 6 14px over 5f at 5f
  zoomblur 0% -> 20% over 6f
  panel 90 70:
    pos 60px 60px
    fill paper(sun, amount=60%)
    invert 0% -> 100% over 8f
    grit 0% -> 40% over 8f
    rect 40 20:
      threshold 50% ink sun
      step 5fps
      pos -20px 0px -> 20px 0px
  text "Letters":
    size 20px
    pos 120px 150px
    each letter:
      pos 0px 0px -> 0px -9px over 4f -> 0px 0px over 4f at ($i * 1f)
    echo 2 every 2f
    glow 6px 120%
  rect 30 30:
    pos 150px 60px
    fill burst(white, ink, rays=8, turn=0deg) -> burst(white, ink, rays=8, turn=45deg) over 1s
    shadow ink 6px 2px 2px
  ellipse 60 30:
    pos 40px 160px
    fill grid(white, ink, gap=9px, width=2px)
    blur 0px -> 5px over 9f
`;

const NAMES = `project "t" 200x200 @10
palette ink #16181d, sun #ffb52e
bg #eceae4
scene one for 2s origin 40px 0px 10px:
  orbit 0deg 10deg -> 30deg 20deg over 1s
  ring 50 face camera:  #wheel
    tilt 70deg 0deg
    turn 0deg -> 120deg ease soft
    repeat 4:  #card
      rect 24 30:
        fill ink
  ellipse 8 8:  #ball
    fill sun
    pos card.1 0px -6px -> card.3 ease pro over 5f -> hold 2f -> card.4 1px 2px 3px over 5f
  rect 4 4:
    pos ball -> title.2 over 6f -> 10px 20px over 4f at 8f
    step 5fps
  text "go by it":  #title
    size 20px
    pos 100px 170px -> 90px 150px over 7f
    in rise 4f
  rect around title.2 3px 2px:
    fill none
    stroke sun 2px
  look wheel -> title.3 over 6f at 1s
scene two for 1s:
  group:  #sled
    pos 40px 40px -> 160px 90px over 8f
    rotate 0deg -> 70deg over 8f
    rect 30 10  #seat
    ellipse 6 6:
      pos seat 10px -8px -> post over 5f at 2f
  rect 8 40 at 2f for 6f:  #post
    pos 150px 150px
  ellipse 5 5:
    pos sled -> post -> seat smooth over 7f loop
  look seat 0px 4px
`;

const LOGO = '<svg viewBox="0 0 100 100"><rect x="10" y="10" width="30" height="30" fill="#f00"/><path d="M50 50 L90 90" stroke="#0f0" stroke-width="4"/><circle cx="70" cy="30" r="12" fill="#00f"/></svg>';
const FILES = { sources: { "still.png": { kind: "image" as const, id: "still.png", path: "still.png", duration: 0, width: 40, height: 40 } }, drawings: { "logo.svg": LOGO } };

/**
 * Small edits of a script, one at a time: a line gone, twice or changed places with the next, and every number another.
 * Those that no longer compile are left out.
 */
function* editsOf(text: string): Generator<[what: string, text: string]> {
  const lines = text.split("\n");
  for (let i = 1; i < lines.length - 1; i++) {
    const line = lines[i]!;
    const now = (...put: string[]): string => [...lines.slice(0, i), ...put, ...lines.slice(i + 1)].join("\n");
    yield [`without line ${i + 1}, ${line.trim()}`, now()];
    yield [`with line ${i + 1} twice, ${line.trim()}`, now(line, line)];
    yield [`with lines ${i + 1} and ${i + 2} the other way round`, [...lines.slice(0, i), lines[i + 1]!, line, ...lines.slice(i + 2)].join("\n")];
    for (const match of line.matchAll(/(?<![#\w.])\d+(\.\d+)?/g)) {
      const other = String(Math.round((Number(match[0]) * 1.5 + 1) * 10) / 10);
      yield [`with ${other} for ${match[0]} in line ${i + 1}, ${line.trim()}`, now(line.slice(0, match.index) + other + line.slice(match.index + match[0].length))];
    }
  }
}

describe("nothing that differs is missed", () => {
  it.each([
    ["the camera, the scenes and their colours", FRAME], ["texts and how they come and go", WORDS], ["layouts, lines and drawings", PLACES], ["effects, patterns and echoes", LOOKS],
    ["things that go to others by their names", NAMES],
  ])("in any small edit of a piece with %s", (_, piece_) => {
    const { timeline: before, diagnostics } = compile(inputOf(piece_, FILES));
    if (before === null) throw new Error(JSON.stringify(diagnostics));
    let compiled = 0;
    let [named, different] = [0, 0];
    for (const [what, text] of editsOf(piece_)) {
      const { timeline: after } = compile(inputOf(text, FILES));
      if (after === null) continue;
      compiled++;
      for (const [a, b] of [[before, after], [after, before]] as const) {
        const runs = mayDiffer(a, b);
        expect(missed(a, b, runs), what).toEqual([]);
        for (const [i, { from, to }] of runs.entries()) {
          expect(from, what).toBeGreaterThan(i === 0 ? -1 : runs[i - 1]!.to);
          expect(to, what).toBeGreaterThan(from);
          expect(to, what).toBeLessThanOrEqual(b.duration);
        }
        // How many of those are drawn again for nothing is asked of some of the edits: that takes longer than all the rest.
        if (compiled % 4 > 0) continue;
        for (const { from, to } of runs) for (let f = from; f < to; f++, named++) if (f >= a.duration || seen(a, f) !== seen(b, f)) different++;
      }
    }
    expect(compiled).toBeGreaterThan(100);
    expect(different / named).toBeGreaterThan(0.7);
  }, 60_000);
});
