import { describe, expect, it } from "vitest";
import { Random } from "../expand/random.js";
import { EASINGS } from "../timeline/easing.js";
import type { EaseSpec, Tracks } from "../timeline/ir.js";
import { evalTrack } from "../timeline/tracks.js";
import { MOVES, MOVE_NAMES, easeOf, fitEnds, joined, type MoveInput, type MoveName, type MoveOutput } from "./moves.js";

// Something 40 wide and 20 high that is there for the frames 0 to 10, at ten frames a second.
const LIFE = { start: 0, end: 10 };

/** What a move writes: `in NAME` over five frames from the start, or `out NAME` over five up to the end. */
function move(way: "in" | "out", name: MoveName, over: Partial<MoveInput> = {}): MoveOutput {
  const [from, to] = way === "in" ? [0, 5] : [5, 10];
  return MOVES[name].write({
    way, from, to, life: LIFE, fps: 10, ease: easeOf(name, way), index: 0, count: 1, box: { x: -20, y: -10, w: 40, h: 20 }, scale: { x: 1, y: 1 },
    type: null, far: 30, filled: true, random: new Random(1, "a"), angle: 0, passing: false, ...over,
  });
}
const REST: Record<string, number> = { dScale: 1, dOpacity: 1, opacity: 1, trimEnd: 1, wipeIn: 1 };
const read = (tracks: Tracks, f: number, name: string): number => evalTrack(tracks[name], f, REST[name] ?? 0);
/** Whether anything of it is seen, by the tracks that can hide it. */
const seen = (tracks: Tracks, f: number): boolean =>
  read(tracks, f, "dOpacity") > 0 && read(tracks, f, "dScale") !== 0 && read(tracks, f, "wipeIn") > read(tracks, f, "wipeOut") && read(tracks, f, "trimEnd") > read(tracks, f, "trimStart");

describe("what a move adds to an element", () => {
  it.each<["in" | "out", MoveName, number, Record<string, number>]>([
    ["in", "fade", 0, { dOpacity: 0 }], ["in", "fade", 5, { dOpacity: 1 }],
    ["in", "rise", 0, { dy: 8, dOpacity: 0 }], ["in", "rise", 3, { dOpacity: 1 }], ["in", "rise", 5, { dy: 0, dOpacity: 1 }],
    ["in", "drop", 0, { dy: -8, dOpacity: 0 }], ["in", "left", 0, { dx: -8, dOpacity: 0 }], ["in", "right", 0, { dx: 8, dOpacity: 0 }],
    ["in", "pop", 0, { dScale: 0 }], ["in", "grow", 0, { dScale: 0 }], ["in", "grow", 5, { dScale: 1 }],
    ["in", "focus", 0, { dBlur: 24, dOpacity: 0 }], ["in", "focus", 5, { dBlur: 0, dOpacity: 1 }], ["in", "flip", 0, { dTiltY: 90 }],
    ["out", "fade", 5, { dOpacity: 1 }], ["out", "fade", 10, { dOpacity: 0 }],
    ["out", "rise", 5, { dy: 0, dOpacity: 1 }], ["out", "rise", 7, { dOpacity: 1 }], ["out", "rise", 10, { dy: -8, dOpacity: 0 }], ["out", "drop", 10, { dy: 8 }],
    ["out", "left", 10, { dx: -8 }], ["out", "right", 10, { dx: 8 }], ["out", "grow", 10, { dScale: 0 }], ["out", "focus", 10, { dBlur: 24 }], ["out", "flip", 10, { dTiltY: -90 }],
  ])("%s %s at frame %i", (way, name, f, want) => {
    const { tracks } = move(way, name);
    for (const [track, value] of Object.entries(want)) expect([track, read(tracks, f, track)]).toEqual([track, expect.closeTo(value, 6)]);
  });

  it("goes past its size and back when it pops, and gathers itself before it goes", () => {
    const sizes = (way: "in" | "out", from: number): number[] => Array.from({ length: 51 }, (_, i) => read(move(way, "pop").tracks, from + i / 10, "dScale"));
    expect(Math.max(...sizes("in", 0))).toBeGreaterThan(1.08);
    expect(Math.max(...sizes("out", 5))).toBeGreaterThan(1.08);
    // The way out is the way in, seen backwards.
    sizes("out", 5).reverse().forEach((v, i) => expect(v).toBeCloseTo(sizes("in", 0)[i]!, 5));
  });

  it("goes by the height that is seen, when the element is scaled", () => {
    expect(read(move("in", "rise", { scale: { x: 1, y: 2 } }).tracks, 0, "dy")).toBeCloseTo(16, 9);
    expect(read(move("in", "rise", { scale: { x: 1, y: -0.5 } }).tracks, 0, "dy")).toBeCloseTo(4, 9);
  });

  it("is over when it is over: nothing is left of it", () => {
    for (const name of MOVE_NAMES) {
      const { tracks } = move("in", name);
      for (const track of Object.keys(tracks)) expect([name, track, read(tracks, 5, track)]).toEqual([name, track, REST[track] ?? 0]);
    }
  });

  it("hides the element before its entrance and after its exit, however long either is away", () => {
    for (const name of MOVE_NAMES) {
      const late = move("in", name, { from: 4, to: 8 }).tracks;
      const early = move("out", name, { from: 2, to: 6 }).tracks;
      expect([name, seen(late, 0), seen(late, 3.99), seen(late, 8)]).toEqual([name, false, false, true]);
      expect([name, seen(early, 2), seen(early, 6), seen(early, 9)]).toEqual([name, true, false, false]);
    }
  });

  it("shares no easing with the table or with another track", () => {
    const eases = new Set<EaseSpec>(Object.values(EASINGS));
    for (const name of MOVE_NAMES) {
      const { tracks, over } = move("in", name);
      for (const track of [tracks, ...over.map((o) => o.tracks)].flatMap((t) => Object.values(t))) {
        for (const { ease } of track.keys) {
          if (ease === undefined) continue;
          expect(eases.has(ease)).toBe(false);
          eases.add(ease);
        }
      }
    }
  });
});

describe("scatter", () => {
  const start = (index: number, count: number, random = new Random(7, `t.${index}`)): [number, number] => {
    const { tracks } = move("in", "scatter", { index, count, far: 100, random });
    return [read(tracks, 0, "dx"), read(tracks, 0, "dy")];
  };

  it("lets every unit come from a side of its own, all as far", () => {
    const from = [0, 1, 2, 3, 4].map((i) => start(i, 5));
    from.forEach(([x, y]) => expect(Math.hypot(x, y)).toBeCloseTo(100, 6));
    expect(from[0]![0]).toBeLessThan(-85);
    expect(from[4]![0]).toBeGreaterThan(85);
    for (const [x, y] of from.slice(1, 4)) expect(Math.abs(y)).toBeGreaterThan(Math.abs(x));
    expect(new Set(from.map(([x, y]) => Math.round(Math.atan2(y, x) * 10))).size).toBe(5);
  });

  it("lets what is alone come from any side", () => {
    const sides = new Set(Array.from({ length: 40 }, (_, i) => start(0, 1, new Random(1, `card.${i}`))).map(([x, y]) => (Math.abs(x) > Math.abs(y) ? (x < 0 ? "left" : "right") : y < 0 ? "above" : "below")));
    expect([...sides].sort()).toEqual(["above", "below", "left", "right"]);
  });

  it("goes back where it came from", () => {
    const [there, back] = (["in", "out"] as const).map((way) => move(way, "scatter", { index: 1, count: 3, random: new Random(3, "t.2") }).tracks);
    for (const track of ["dx", "dy"]) expect(read(back!, 10, track)).toBeCloseTo(read(there!, 0, track), 9);
  });
});

describe("a block", () => {
  // The word "ab" at 100 px: its box is 120 by 120, its capitals reach from 20 to 90.
  const word = { box: { x: 0, y: 0, w: 120, h: 120 }, type: { size: 100, capitals: 20, baseline: 90, ink: { x: 5, y: 20, w: 110, h: 70 }, foot: 0, letter: false } };
  /** The left and the right end of what is seen of it at a frame, in pixels of the element. */
  const span = ({ over }: MoveOutput, f: number): [number, number] => {
    const { box, tracks } = over[0]!;
    return [box.x + read(tracks, f, "wipeOut") * box.w, box.x + read(tracks, f, "wipeIn") * box.w];
  };

  it("covers a word at half time, when the word appears, and leaves to the other side", () => {
    const cover = move("in", "cover", { ...word, to: 10 });
    expect(cover.over).toMatchObject([{ kind: "block", start: 0, end: 10, box: { x: -6, y: 9, w: 132, h: 92 } }]);
    expect(span(cover, 0)).toEqual([-6, -6]);
    expect(span(cover, 5)).toEqual([-6, 126]);
    expect(span(cover, 10)).toEqual([126, 126]);
    expect([4.9, 5].map((f) => read(cover.tracks, f, "dOpacity"))).toEqual([0, 1]);
  });

  it("goes the same way back when the word leaves", () => {
    const [there, back] = [move("in", "cover", word), move("out", "cover", word)];
    for (const u of [0, 0.7, 1.9, 2.5, 3.1, 4.4, 5]) {
      const [a, b] = [span(there, u), span(back, 10 - u)];
      expect([b[0], b[1]]).toEqual([expect.closeTo(a[0], 4), expect.closeTo(a[1], 4)]);
    }
    expect([7.4, 7.5].map((f) => read(back.tracks, f, "dOpacity"))).toEqual([1, 0]);
  });

  it("uncovers a word down to the width of a cursor, which stands for a moment and is gone", () => {
    const out = move("in", "uncover", word);
    expect(out.over).toMatchObject([{ start: 0, end: 7 }]);
    // It is 8 wide, and as far behind the word as the block that covers it reaches: not on its last letter.
    expect(span(out, 0)).toEqual([-6, 134]);
    expect(span(out, 5)).toEqual([expect.closeTo(126, 9), 134]);
    expect(span(out, 6.9)).toEqual(span(out, 5));
    // The word is under it from the start.
    expect(read(out.tracks, 0, "dOpacity")).toBe(1);
  });

  it("comes back as a cursor and covers the word again when it leaves", () => {
    const out = move("out", "uncover", word);
    expect(out.over).toMatchObject([{ start: 3, end: 10 }]);
    expect([3, 5, 10].map((f) => Math.round(span(out, f)[0]))).toEqual([126, 126, -6]);
  });

  it("leaves no cursor behind a word that others come after", () => {
    const [there, back] = [move("in", "uncover", { ...word, passing: true }), move("out", "uncover", { ...word, passing: true })];
    expect([there.over, back.over]).toMatchObject([[{ start: 0, end: 5 }], [{ start: 5, end: 10 }]]);
    expect([span(there, 0), span(there, 5)]).toEqual([[-6, 126], [126, 126]]);
    expect([span(back, 5), span(back, 10)]).toEqual([[126, 126], [-6, 126]]);
  });

  it("reaches as far below the line as the lowest letter of the text, for every word of it, and as far above and below where there are only capitals", () => {
    const [up, down] = [0, 21].map((foot) => move("in", "cover", { ...word, type: { ...word.type, foot } }).over[0]!.box);
    // 11 above the capitals, and 11 below the line or 5 below the tail of a "g".
    expect([up!.y, up!.y + up!.h]).toEqual([9, 101]);
    expect([down!.y, down!.y + down!.h]).toEqual([9, 116]);
  });

  it("is as high as a letter and as wide, and leaves no cursor behind the last of them", () => {
    const letter = { ...word, type: { ...word.type, letter: true } };
    const [covered, there, back] = [move("in", "cover", letter), move("in", "uncover", letter), move("out", "uncover", letter)];
    // Its round ones go a hair past the line and past the capitals.
    for (const { over } of [covered, there, back]) expect(over[0]!.box).toEqual({ x: 0, y: 17, w: 120, h: 76 });
    expect([there.over, back.over]).toMatchObject([[{ start: 0, end: 5 }], [{ start: 5, end: 10 }]]);
    expect([span(there, 0), span(there, 5)]).toEqual([[0, 120], [120, 120]]);
    // A "g" among them has all of them reach down as far as it does.
    expect(move("in", "uncover", { ...word, type: { ...word.type, letter: true, foot: 21 } }).over[0]!.box).toEqual({ x: 0, y: 17, w: 120, h: 97 });
  });

  it("reaches as far as the ink, and a pixel and a half past what is no text, whatever its scale", () => {
    const deep = { ...word, type: { ...word.type, ink: { x: -20, y: -4, w: 150, h: 130 } } };
    expect(move("in", "cover", deep).over[0]!.box).toEqual({ x: -20, y: -4, w: 150, h: 130 });
    expect(move("in", "cover").over[0]).toMatchObject({ box: { x: -21.5, y: -11.5, w: 43, h: 23 }, past: 1.5 });
    expect(move("in", "cover", { scale: { x: 0.5, y: -2 } }).over[0]).toMatchObject({ box: { x: -23, y: -13, w: 46, h: 26 }, past: 3 });
    expect(move("in", "uncover").over[0]!.box).toEqual({ x: -21.5, y: -11.5, w: 43, h: 23 });
  });

  it("stays in the life of what it covers", () => {
    expect(move("in", "uncover", { from: 6, to: 9 }).over).toMatchObject([{ start: 6, end: 10 }]);
    expect(move("out", "uncover", { from: 1, to: 5 }).over).toMatchObject([{ start: 0, end: 5 }]);
  });
});

describe("an edge", () => {
  it("uncovers an element in its direction, and takes it away in the same one", () => {
    const [there, back] = [move("in", "wipe", { angle: 30 }), move("out", "wipe", { angle: 30 })];
    expect([there.wipe, back.wipe]).toEqual([30, 30]);
    expect([0, 5].map((f) => read(there.tracks, f, "wipeIn"))).toEqual([0, 1]);
    expect([5, 10].map((f) => read(back.tracks, f, "wipeOut"))).toEqual([0, 1]);
  });
});

describe("an outline", () => {
  it("draws itself, and the fill comes over the last two fifths", () => {
    const { tracks, over } = move("in", "draw", { to: 10 });
    expect(over).toMatchObject([{ kind: "outline", start: 0 }]);
    expect([0, 10].map((f) => read(over[0]!.tracks, f, "trimEnd"))).toEqual([0, 1]);
    // From end to end when half of the fill is there: it does not come over a line with gaps in it.
    expect(read(over[0]!.tracks, 7, "trimEnd")).toBeLessThan(1);
    expect(read(over[0]!.tracks, 8, "trimEnd")).toBe(1);
    expect([5.9, 6.1, 10].map((f) => read(tracks, f, "dOpacity"))).toEqual([0, expect.closeTo(0, 1), 1]);
    expect(read(tracks, 6.1, "dOpacity")).toBeGreaterThan(0);
  });

  it("goes when the fill has come", () => {
    const { over } = move("in", "draw");
    expect(over[0]!.end).toBe(6);
    expect([5, 5.5, 6].map((f) => read(over[0]!.tracks, f, "opacity"))).toEqual([1, expect.closeTo(0.5, 6), 0]);
  });

  it("is eaten from its start, once the fill has gone", () => {
    const { tracks, over } = move("out", "draw", { from: 0 });
    expect([0, 10].map((f) => [read(over[0]!.tracks, f, "trimStart"), read(over[0]!.tracks, f, "trimEnd")])).toEqual([[0, 1], [1, 1]]);
    expect([2, 3].map((f) => read(over[0]!.tracks, f, "trimStart") > 0)).toEqual([false, true]);
    expect([0, 4, 7].map((f) => read(tracks, f, "dOpacity"))).toEqual([1, 0, 0]);
  });

  it("is the element itself when that has no fill", () => {
    const { tracks, over } = move("in", "draw", { filled: false });
    expect(over).toEqual([]);
    expect([0, 5].map((f) => read(tracks, f, "trimEnd"))).toEqual([0, 1]);
    expect(tracks.dOpacity).toBeUndefined();
  });
});

describe("an entrance and an exit", () => {
  it("are one track when they move the same thing", () => {
    const both = joined(move("in", "rise").tracks, move("out", "rise").tracks);
    expect([0, 5, 10].map((f) => read(both, f, "dy"))).toEqual([expect.closeTo(8, 9), 0, expect.closeTo(-8, 9)]);
    expect([0, 3, 5, 7, 10].map((f) => read(both, f, "dOpacity"))).toEqual([0, 1, 1, 1, 0]);
  });

  it("meet without a gap or a step", () => {
    const [there, back] = [move("in", "fade", { to: 5 }).tracks, move("out", "fade", { from: 5 }).tracks];
    const both = joined(there, back);
    expect(both.dOpacity!.keys.map((k) => k.f)).toEqual([0, 5, 10]);
    expect([4.9, 5, 5.1].every((f) => read(both, f, "dOpacity") > 0.99)).toBe(true);
  });

  it("keep what only one of them moves", () => {
    const both = joined(move("in", "pop").tracks, move("out", "fade").tracks);
    expect([read(both, 0, "dScale"), read(both, 0, "dOpacity"), read(both, 10, "dScale"), read(both, 10, "dOpacity")]).toEqual([0, 1, 1, 0]);
  });

  it.each([[4, 5, 10, 1], [6, 6, 6, 0.5], [30, 10, 8, 0.2], [0, 12, 6, 0.5], [0, 0, 5, 1], [5, 5, 10, 1]])("that take %i and %i frames of %i are shortened to %d of their time", (a, b, length, want) =>
    expect(fitEnds(a, b, length)).toBeCloseTo(want, 9));
});

describe("the easing of a move", () => {
  it("is the mirrored one for a way out", () => {
    expect([easeOf("rise", "in"), easeOf("rise", "out")]).toEqual([EASINGS.arrive, EASINGS.depart]);
    const { p } = easeOf("pop", "out") as { p: number[] };
    (EASINGS.anticipate as { p: number[] }).p.forEach((v, i) => expect(p[i]).toBeCloseTo(v, 9));
    // One that is alike from both ends stays what it is.
    const pro = easeOf("cover", "out") as { p: number[] };
    (EASINGS.pro as { p: number[] }).p.forEach((v, i) => expect(pro.p[i]).toBeCloseTo(v, 9));
  });
});
