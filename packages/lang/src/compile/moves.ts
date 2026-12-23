/**
 * The ready-made moves: what `in rise` or `out cover ink` does to an element,
 * or to one unit of a text.
 *
 * A move adds to what the element says of itself and replaces nothing of it.
 * So what it writes are tracks of their own, offsets that are at rest as soon
 * as the move is over. Before an entrance the element is not seen, and nor is
 * it after an exit, also when there is time left on that side.
 *
 * Everything here is about one unit and one move, in frames that are worked out
 * already. Which units there are, when each has its turn, and which layers come
 * of it, is for elements.ts.
 */
import type { Random } from "../expand/random.js";
import { EASINGS } from "../timeline/easing.js";
import type { EaseSpec, Key, Track, Tracks } from "../timeline/ir.js";
import type { Box } from "../timeline/path.js";
import { copyEase, hold } from "./motion.js";
import { EPS } from "./times.js";
import { tidy } from "./units.js";

export const MOVE_NAMES = ["fade", "rise", "drop", "left", "right", "pop", "grow", "focus", "flip", "scatter", "cover", "uncover", "wipe", "draw"] as const;
export type MoveName = (typeof MOVE_NAMES)[number];

export interface MoveInput {
  way: "in" | "out";
  /** When it begins and when it is over, in frames. */
  from: number;
  to: number;
  /** When the element is there at all. */
  life: { start: number; end: number };
  fps: number;
  ease: EaseSpec;
  /** Which unit of how many. */
  index: number;
  count: number;
  /** The unit in its own pixels, from its own anchor. */
  box: Box;
  /** Its own scale: a move goes by the size that is seen. */
  scale: { x: number; y: number };
  /**
   * For letters: the font's size, the top of the capitals in the first line, the baseline of the last, and where they are
   * drawn; how far the lowest letter of all the text goes below its line; and whether the unit is a single letter of it.
   */
  type: { size: number; capitals: number; baseline: number; ink: Box; foot: number; letter: boolean } | null;
  /** How far away `scatter` begins. */
  far: number;
  /** Whether there is a fill that can come after the outline. */
  filled: boolean;
  /** The unit's own numbers. They are the same ones for its way in and its way out. */
  random: Random;
  /** Where the edge of a `wipe` goes, in degrees. */
  angle: number;
  /** Others of the text come after it, or have gone before it: only the last word of a line has a cursor behind it. */
  passing: boolean;
}

/** Something that is laid over the unit while it comes or goes. */
export interface Over {
  /** A block of colour with its two sides as `wipeOut` and `wipeIn`, or the outline of the unit, with its trim. */
  kind: "block" | "outline";
  /** In the pixels of `MoveInput.box`. */
  box: Box;
  /** Of a block over what is no text: how far it reaches past that on every side. */
  past: number;
  tracks: Tracks;
  start: number;
  end: number;
}

/**
 * The tracks are offsets, but for two pairs. `wipeIn` is how far across the
 * element an edge has come that uncovers it, `wipeOut` one that takes it away,
 * from 0 to 1: what is seen lies between them. `trimStart` and `trimEnd` are
 * those of an outline.
 */
export interface MoveOutput {
  tracks: Tracks;
  /** The direction of the edge, in degrees, if there is one. */
  wipe?: number;
  over: Over[];
}

export interface MoveSpec {
  /** What stands behind the name. */
  takes: "color" | "angle" | null;
  /** How long it takes when nothing is said, in seconds. */
  seconds: number;
  /** How it comes. It leaves on the mirrored curve. */
  ease: string;
  write(m: MoveInput): MoveOutput;
}

/** Of a move, for the fade that comes with it: the first of an `in` and the last of an `out`. */
const FADE = 0.6;
/** Of a `draw`, for the fill: the last of an `in` and the first of an `out`. The line under it is there from end to end when half of the fill is: a fill that comes over the gaps of a line looks spilled. */
const FILL = 0.4;
/** Seconds: how long the cursor stands that an `uncover` ends with, and how long an outline takes to go when its fill has come. */
const CURSOR_STANDS = 0.2;
const OUTLINE_GOES = 0.1;

/** The curve that looks from its end as this one does from its start. Only curves by four numbers have one; the others stay as they are. */
export function mirrored(ease: EaseSpec): EaseSpec {
  if (ease.kind !== "bezier") return copyEase(ease);
  const [x1, y1, x2, y2] = ease.p;
  return { kind: "bezier", p: [1 - x2, 1 - y2, 1 - x1, 1 - y1] };
}

/** The easing of a move for which none is written. */
export function easeOf(name: MoveName, way: "in" | "out"): EaseSpec {
  const ease = EASINGS[MOVES[name].ease]!;
  return way === "in" ? copyEase(ease) : mirrored(ease);
}

/** A track that goes from one value to another. */
const run = (from: number, a: number, to: number, b: number, ease: EaseSpec): Track => ({ keys: [{ f: from, v: a }, { f: to, v: b, ease: copyEase(ease) }] });

/** A track between the value something has when it is away and the one it has at rest, in the direction of the move. */
const between = (m: MoveInput, away: number, rest: number): Track => (m.way === "in" ? run(m.from, away, m.to, rest, m.ease) : run(m.from, rest, m.to, away, m.ease));

/** The fade that comes with a move. */
function fading(m: MoveInput, share = FADE): Tracks {
  const length = share * (m.to - m.from);
  return { dOpacity: m.way === "in" ? run(m.from, 0, m.from + length, 1, EASINGS.soft!) : run(m.to - length, 1, m.to, 0, EASINGS.soft!) };
}

/** What hides the unit up to the frame `f` of an entrance, or from that frame of an exit on. Nothing, where its life ends there anyway. */
function hiding(m: MoveInput, f = m.way === "in" ? m.from : m.to): Tracks {
  if (m.way === "in") return f > m.life.start + EPS ? { dOpacity: run(m.life.start, 0, f, 1, hold()) } : {};
  return f < m.life.end - EPS ? { dOpacity: run(m.from, 1, f, 0, hold()) } : {};
}

/** A move from another place, size or turn: `away` has the offsets it begins with. `on`: it does not turn back when it leaves, but goes on. */
const offsets = (away: (m: MoveInput) => Record<string, number>, { fades = false, on = false } = {}) => (m: MoveInput): MoveOutput => {
  const side = on && m.way === "out" ? -1 : 1;
  const tracks: Tracks = {};
  for (const [name, value] of Object.entries(away(m))) tracks[name] = name === "dScale" ? between(m, value, 1) : between(m, side * value, 0);
  return { tracks: { ...tracks, ...(fades ? fading(m) : hiding(m)) }, over: [] };
};

/** 40% of the unit's height, as it is seen. */
const step = (m: MoveInput): number => 0.4 * m.box.h * Math.abs(m.scale.y);

/** Each from a side of its own: the first from the left, the last from the right, the others from above or below, and one that is alone from any of the four. */
function side(m: MoveInput): Record<string, number> {
  const [lean, coin] = [m.random.next(), m.random.next()];
  const quarter = m.count === 1 ? Math.floor(coin * 4) : m.index === 0 ? 2 : m.index === m.count - 1 ? 0 : coin < 0.5 ? 1 : 3;
  const angle = ((quarter * 90 + (2 * lean - 1) * 25) * Math.PI) / 180;
  return { dx: m.far * Math.cos(angle), dy: m.far * Math.sin(angle) };
}

/** How far a block reaches past what is no text, in pixels as they are seen: an edge is soft for a half of one to each side, and where two such edges meet, a thin line of what is covered would be seen round the block. */
const PAST = 1.5;
const pastOf = ({ type, scale }: MoveInput): number => (type === null ? PAST / Math.min(1, Math.max(0.05, Math.min(Math.abs(scale.x), Math.abs(scale.y)))) : 0);

/** How far a block reaches past the letters, in sizes of the font: to the sides, above the capitals and below the line, and below what hangs under it. Past a single letter it goes no farther than a round one does. */
const ROOM = { word: { side: 0.06, line: 0.11, tail: 0.05 }, letter: { side: 0, line: 0.03, tail: 0.03 } };

/**
 * The box of a block. Over words it is a little wider than they are, and as far
 * above the capitals as below the line, or below the lowest letter of all the
 * text, so that the blocks of one text are of one height. Over a letter it is as
 * large as that: a line of them is one row of boxes, not a pile. It reaches at
 * least as far as anything is drawn. For what is no text it is its box.
 */
function blockBox(m: MoveInput): Box {
  const { box, type } = m;
  const past = pastOf(m);
  if (type === null) return { x: box.x - past, y: box.y - past, w: box.w + 2 * past, h: box.h + 2 * past };
  const { size, capitals, baseline, ink, foot, letter } = type;
  const { side, line, tail } = ROOM[letter ? "letter" : "word"];
  const x = Math.min(box.x - side * size, ink.x);
  const y = Math.min(capitals - line * size, ink.y);
  const right = Math.max(box.x + box.w + side * size, ink.x + ink.w);
  const bottom = Math.max(baseline + Math.max(line * size, foot + tail * size), ink.y + ink.h);
  return { x: tidy(x), y: tidy(y), w: tidy(right - x), h: tidy(bottom - y) };
}

/** A block grows over the unit, which appears or goes under it, and leaves. */
function cover(m: MoveInput): MoveOutput {
  const middle = (m.from + m.to) / 2;
  const tracks: Tracks = m.way === "in"
    ? { wipeIn: run(m.from, 0, middle, 1, m.ease), wipeOut: run(middle, 0, m.to, 1, m.ease) }
    : { wipeOut: run(m.from, 1, middle, 0, m.ease), wipeIn: run(middle, 1, m.to, 0, m.ease) };
  return { tracks: hiding(m, middle), over: [{ kind: "block", box: blockBox(m), past: pastOf(m), tracks, start: m.from, end: m.to }] };
}

/** The block is there at once, and one side of it runs to the other, where it stays a moment as thin as a cursor: behind the last letter, and not on it. A box that is typed letter by letter is a cursor itself, and is gone with the last of them. */
function uncover(m: MoveInput): MoveOutput {
  const box = blockBox(m);
  const isOver = m.passing || m.type?.letter === true;
  const cursor = isOver ? 0 : 0.08 * (m.type?.size ?? m.box.h);
  if (m.type !== null) box.w = tidy(box.w + cursor);
  const thin = box.w > 0 ? Math.min(0.5, cursor / box.w) : 0;
  const stands = isOver ? 0 : CURSOR_STANDS * m.fps;
  const [start, end] = m.way === "in" ? [m.from, Math.min(m.life.end, m.to + stands)] : [Math.max(m.life.start, m.from - stands), m.to];
  return { tracks: hiding(m), over: [{ kind: "block", box, past: pastOf(m), tracks: { wipeOut: m.way === "in" ? run(m.from, 0, m.to, 1 - thin, m.ease) : run(m.from, 1 - thin, m.to, 0, m.ease) }, start, end }] };
}

/** An edge runs over the unit. */
const wipe = (m: MoveInput): MoveOutput => ({ tracks: { [m.way === "in" ? "wipeIn" : "wipeOut"]: run(m.from, 0, m.to, 1, m.ease) }, wipe: m.angle, over: [] });

/** The unit's outline draws itself, or is eaten from its start. What has a fill has an outline over it for that, which goes when the fill has come. */
function draw(m: MoveInput): MoveOutput {
  const line = (from: number, to: number): Tracks => ({ [m.way === "in" ? "trimEnd" : "trimStart"]: run(from, 0, to, 1, m.ease) });
  if (!m.filled) return { tracks: line(m.from, m.to), over: [] };
  const fill = FILL * (m.to - m.from);
  const trim = m.way === "in" ? line(m.from, m.to - fill / 2) : line(m.from + fill / 2, m.to);
  const goes = OUTLINE_GOES * m.fps;
  const soft = EASINGS.soft!;
  return m.way === "in"
    ? {
        tracks: { dOpacity: run(m.to - fill, 0, m.to, 1, soft) },
        over: [{ kind: "outline", box: { ...m.box }, past: 0, tracks: { ...trim, opacity: run(m.to, 1, m.to + goes, 0, soft) }, start: m.from, end: Math.min(m.life.end, m.to + goes) }],
      }
    : {
        tracks: { dOpacity: run(m.from, 1, m.from + fill, 0, soft) },
        over: [{ kind: "outline", box: { ...m.box }, past: 0, tracks: { ...trim, opacity: run(m.from - goes, 0, m.from, 1, soft) }, start: Math.max(m.life.start, m.from - goes), end: m.to }],
      };
}

export const MOVES: Record<MoveName, MoveSpec> = {
  fade: { takes: null, seconds: 6 / 60, ease: "soft", write: (m) => ({ tracks: { dOpacity: between(m, 0, 1) }, over: [] }) },
  rise: { takes: null, seconds: 10 / 60, ease: "arrive", write: offsets((m) => ({ dy: step(m) }), { fades: true, on: true }) },
  drop: { takes: null, seconds: 10 / 60, ease: "arrive", write: offsets((m) => ({ dy: -step(m) }), { fades: true, on: true }) },
  left: { takes: null, seconds: 10 / 60, ease: "arrive", write: offsets((m) => ({ dx: -step(m) }), { fades: true }) },
  right: { takes: null, seconds: 10 / 60, ease: "arrive", write: offsets((m) => ({ dx: step(m) }), { fades: true }) },
  pop: { takes: null, seconds: 10 / 60, ease: "pop", write: offsets(() => ({ dScale: 0 })) },
  grow: { takes: null, seconds: 12 / 60, ease: "arrive", write: offsets(() => ({ dScale: 0 })) },
  focus: { takes: null, seconds: 10 / 60, ease: "arrive", write: offsets(() => ({ dBlur: 24 }), { fades: true }) },
  flip: { takes: null, seconds: 10 / 60, ease: "arrive", write: offsets(() => ({ dTiltY: 90 }), { on: true }) },
  scatter: { takes: null, seconds: 8 / 60, ease: "arrive", write: offsets(side, { fades: true }) },
  cover: { takes: "color", seconds: 10 / 60, ease: "pro", write: cover },
  uncover: { takes: "color", seconds: 8 / 60, ease: "pro", write: uncover },
  wipe: { takes: "angle", seconds: 8 / 60, ease: "pro", write: wipe },
  draw: { takes: null, seconds: 12 / 60, ease: "soft", write: draw },
};

/** How wide the outline is of something so high (a text: of that size) that has no stroke of its own. */
export const outlineWidth = (height: number): number => Math.max(2, 0.01 * height);

/**
 * By how much an entrance and an exit are shortened so that both have room, one
 * after the other: 1 where they have. Each is as long as from the start of its
 * first unit to the end of its last.
 */
export const fitEnds = (into: number, out: number, length: number): number => (into + out > length + EPS ? length / (into + out) : 1);

/** The tracks of an entrance and of the exit after it as one set. */
export function joined(into: Tracks, out: Tracks): Tracks {
  const tracks: Tracks = { ...into };
  for (const [name, track] of Object.entries(out)) {
    const before = tracks[name];
    if (before === undefined) {
      tracks[name] = track;
      continue;
    }
    const [first, ...others] = track.keys as [Key, ...Key[]];
    const last = before.keys.at(-1)!;
    // Both are at rest in between. Where they meet, one key is enough: two on one frame would be a cut.
    const rest: Key[] = first.f > last.f + EPS ? [{ ...first, ease: hold() }] : [];
    tracks[name] = { keys: [...before.keys, ...rest, ...others] };
  }
  return tracks;
}
