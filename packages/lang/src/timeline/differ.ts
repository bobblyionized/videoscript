/**
 * On which frames two versions of a piece may look different, without working
 * out a frame of either.
 *
 * A frame is made of the layers that are there, the scene that is on, its
 * camera and its finish, and during a transition of two of each. From one start or end to the next these are the same
 * ones, and all that changes in between are tracks. So both versions are cut
 * at every start and end of either, and each stretch is described: what is
 * there, in which order, and what is in what. Where the descriptions say the
 * same, so do the frames. Where they differ in nothing but keys, the frames
 * are the same up to the last key before those that differ, and again from the
 * first one after them.
 *
 * What is not known to be the same may differ: a field that is new in a layer,
 * a scene or the piece counts without a word about it here. What is left out is
 * named, in `Version`, and has to be something that no frame is drawn from.
 */
import { SHUTTER, cameraTracks, finishTracks, scenesAt } from "./camera.js";
import { namesIn } from "./color.js";
import type { ColorKey, ColorTrack, Effect, Key, Layer, RGBA, SceneInfo, Timeline, Track } from "./ir.js";
import { layerIndex, type LayerIndex } from "./placement.js";
import { sharedBy } from "./shared.js";
import { focusOf } from "./soft.js";

/** Frames, `to` not included. */
export interface Run {
  from: number;
  to: number;
}

/** What changes with time: a track of numbers, or of colours. */
type Moving = Track | ColorTrack;

/** A part of a description: what stays as it is, as a number that stands for its words, and what moves. Two that stay the same have as many things that move, and in the same order. */
interface Part {
  still: number;
  moving: readonly Moving[];
  /** The same number for the same moves. */
  moves: number;
}

/** A stretch of a piece, as a list of parts, and as numbers that say what belongs to what. */
interface Stretch {
  parts: Part[];
  ties: number[];
}

/** The same number for the same words, in both versions. */
class Words {
  private readonly known = new Map<string, number>();
  numberOf(text: string): number {
    let number = this.known.get(text);
    if (number === undefined) this.known.set(text, (number = this.known.size));
    return number;
  }
}

/** Nothing around it, and something around it that is not there. */
const NONE = -1;
const GONE = -2;
/** The most groups a layer is looked for in: a loop of parents ends. */
const MAX_PARENT_DEPTH = 64;

/** One of the two versions, ready to be described. */
class Version {
  private readonly index: LayerIndex;
  private readonly byId: ReadonlyMap<string, Layer>;
  private readonly masks: ReadonlySet<string>;
  private readonly scenes: ReadonlyMap<string, SceneInfo>;
  private readonly known = new Map<Layer, { part: Part; free: readonly string[] }>();
  /** The layers there are on each stretch, in source order. */
  private readonly there: Layer[][];
  /** The longest that something shows a time that has gone, in frames. */
  readonly late: number;
  /** As much of that as is by the copies of an echo: they also show what has gone. */
  readonly trail: number;
  /** All that holds for every frame. */
  readonly whole: string;

  constructor(private readonly tl: Timeline, private readonly cuts: readonly number[], private readonly words: Words) {
    // Of the piece itself: what is asked for elsewhere, and what is not seen.
    const { name: _, duration: _d, tempo: _t, palette: _p, sources: _s, layers, glyphs: _g, camera: { tracks: _c, focus: _f, ...lens }, finish: _i, audio: _a, marks: _m, scenes, statements: _l, ...rest } = tl;
    this.whole = JSON.stringify([rest, lens]);
    this.index = layerIndex(tl);
    this.byId = this.index.byId;
    this.masks = this.index.masks;
    this.scenes = new Map(scenes.map((scene) => [scene.name, scene]));
    const { lag } = this.index.echoes;
    this.trail = layers.reduce((most, layer) => Math.max(most, lag(layer)), 0);
    this.late = layers.reduce((most, { step }) => Math.max(most, step ?? 0), 0) + this.trail;

    const place = new Map(cuts.map((frame, i) => [frame, i]));
    this.there = cuts.map(() => []);
    const lives = new Map<Layer, Run>();
    /** A layer is there for as long as it and every group around it is. */
    const lifeOf = (layer: Layer, depth = 0): Run => {
      let life = lives.get(layer);
      if (life !== undefined) return life;
      const parent = layer.parent === null || depth >= MAX_PARENT_DEPTH ? undefined : this.byId.get(layer.parent);
      const around = parent === undefined ? { from: -Infinity, to: Infinity } : lifeOf(parent, depth + 1);
      life = { from: Math.max(layer.start, around.from), to: Math.min(layer.end, around.to) };
      lives.set(layer, life);
      return life;
    };
    for (const layer of layers) {
      const { from, to } = lifeOf(layer);
      if (!(from < to)) continue;
      const [first, end] = [place.get(from) ?? 0, place.get(to) ?? cuts.length];
      for (let i = first; i < end; i++) this.there[i]!.push(layer);
    }
  }

  private part(still: unknown, moving: readonly Moving[]): Part {
    return { still: this.words.numberOf(JSON.stringify(still)), moving, moves: moving.length === 0 ? NONE : this.words.numberOf(JSON.stringify(moving)) };
  }

  /** What is done to a layer or to a scene, that began at `since`: what of it stays, and what moves. */
  private effectsOf(effects: readonly Effect[], since: number): { still: unknown[]; moving: Moving[] } {
    return {
      still: effects.map(({ tracks, colorTracks, ...effect }) => [effect, Object.keys(tracks), Object.keys(colorTracks), effect.every > 0 ? since : null]),
      moving: effects.flatMap(({ tracks, colorTracks }) => [...Object.values(tracks), ...Object.values(colorTracks)]),
    };
  }

  /** What the names of colours stand for in a scene, with all those that they are made from: a colour that stays, or how it changes. */
  private colorsOf(names: readonly string[], scene: SceneInfo | null): { still: [string, RGBA | null][]; moving: ColorTrack[] } {
    const found = new Map<string, RGBA | ColorTrack>();
    const look = (name: string): void => {
      if (found.has(name)) return;
      const own = scene !== null && Object.hasOwn(scene.colors, name) ? scene.colors[name] : undefined;
      const is = own ?? (Object.hasOwn(this.tl.palette, name) ? this.tl.palette[name] : undefined);
      if (is === undefined) return;
      found.set(name, is);
      if (own !== undefined) namesIn(JSON.stringify(own)).forEach(look);
    };
    names.forEach(look);
    const all = [...found].sort(([a], [b]) => (a < b ? -1 : 1));
    return {
      still: all.map(([name, is]) => [name, Array.isArray(is) ? is : null]),
      moving: all.flatMap(([, is]) => (Array.isArray(is) ? [] : [is])),
    };
  }

  /** A layer by itself. `free` are the names of colours in one that has those of whatever scene is on. */
  private layer(layer: Layer): { part: Part; free: readonly string[] } {
    let known = this.known.get(layer);
    if (known !== undefined) return known;
    // Its name, what it is called with, and what it says are not seen; what it belongs to is in the ties, and for how long it is there in the stretches.
    const { id, parent: _p, scene: inScene, of: _o, words: _w, start, end, mask, tracks, colors, effects, ...rest } = layer;
    /** What has a time of its own counts it from its start. */
    const timed = [layer.step, layer.wipe, layer.film, layer.echo].some((it) => it !== null);
    const scene = inScene === null ? undefined : this.scenes.get(inScene);
    const source = layer.source === null ? undefined : this.tl.sources[layer.source];
    const names = [...new Set(namesIn(JSON.stringify([rest, colors, effects])))];
    const own = scene === undefined ? null : this.colorsOf(names, scene);
    const [moved, tinted] = [Object.keys(tracks).sort(), Object.keys(colors).sort()];
    // What is drawn again and again counts from the start of the scene.
    const since = scene?.start ?? 0;
    const done = this.effectsOf(effects, since);
    const still = [
      rest, timed ? [start, end] : null, (layer.wobble?.every ?? 0) > 0 ? since : null, mask === null ? null : mask.invert, this.masks.has(id), moved, tinted,
      done.still, scene?.origin, source && [source.width, source.height], own?.still,
    ];
    const moving = [...moved.map((name) => tracks[name]!), ...tinted.map((name) => colors[name]!), ...done.moving, ...(own?.moving ?? [])];
    known = { part: this.part(still, moving), free: own === null ? names : [] };
    this.known.set(layer, known);
    return known;
  }

  /** What is there from one cut to the next. */
  stretch(i: number): Stretch {
    const { tl } = this;
    const frame = this.cuts[i]!;
    const parts: Part[] = [];
    const ties: number[] = [];

    // Scenes can be on two at a time. What one says of its colours is with whoever has them.
    const on = scenesAt(tl, frame);
    const [old, next] = on;
    for (const s of on) {
      const { name: _n, intent: _i, notes: _o, moments: _m, start, end: _e, camera: _c, finish: _f, colors: _p, focus: _u, effects, transition, ...rest } = s;
      // How it has come is seen for as long as the other one is there.
      const comes = s === next ? transition : null;
      const [colors, done] = [this.colorsOf(namesIn(JSON.stringify([comes, effects])), s), this.effectsOf(effects, start)];
      parts.push(this.part([rest, comes === null ? null : [comes, start], done.still, colors.still], [...done.moving, ...colors.moving]));
    }
    ties.push(on.length);

    const seen = on.length === 0 ? [null] : on;
    for (const scene of seen) {
      for (const tracks of [cameraTracks(tl, scene), finishTracks(tl, scene)]) {
        const names = Object.keys(tracks).sort();
        parts.push(this.part(names, names.map((name) => tracks[name]!)));
      }
      // What the camera is focused on counts with everything around it, also when it is not there.
      for (const { of, middle, weight } of focusOf(tl, scene)) {
        parts.push(this.part(middle ?? null, [weight]));
        let cur = of === null ? undefined : this.byId.get(of);
        for (let depth = 0; cur !== undefined && depth < MAX_PARENT_DEPTH; depth++) {
          parts.push(this.layer(cur).part);
          cur = cur.parent === null ? undefined : this.byId.get(cur.parent);
        }
        ties.push(parts.length);
      }
    }
    // What two scenes have in common is settled for all of a transition, from all that there is in it.
    const shared = next === undefined ? null : sharedBy(tl, old!, next, this.index);
    if (shared !== null) ties.push(shared.own);

    const layers = this.there[i]!;
    const places = new Map(layers.map((layer, k) => [layer.id, k]));
    const pieces = new Map<string, number>();
    const placeOf = (id: string | null): number => (id === null ? NONE : (places.get(id) ?? GONE));
    const free = new Set<string>();
    layers.forEach((layer, k) => {
      const { part, free: names } = this.layer(layer);
      parts.push(part);
      names.forEach((name) => free.add(name));
      if (layer.of !== null && !pieces.has(layer.of)) pieces.set(layer.of, k);
      ties.push(placeOf(layer.parent), placeOf(layer.mask?.layer ?? null), layer.of === null ? NONE : pieces.get(layer.of)!, on.findIndex((s) => s.name === layer.scene));
      if (shared !== null) ties.push(Number(shared.over.has(layer)));
    });
    if (free.size > 0) {
      for (const scene of seen) {
        const colors = this.colorsOf([...free], scene);
        parts.push(this.part(colors.still, colors.moving));
      }
    }
    return { parts, ties };
  }
}

/**
 * The times between which two tracks can have different values: from the last key before those that differ to the first
 * after them. Null when they are the same.
 */
function apart(a: Moving, b: Moving): [first: number, last: number] | null {
  const [{ curve: curveA, moves: movesA = [] }, { curve: curveB, moves: movesB = [] }] = [a as Track, b as Track];
  if (JSON.stringify(curveA) !== JSON.stringify(curveB)) return [-Infinity, Infinity];
  let [first, last] = [Infinity, -Infinity];
  for (let i = 0; i < Math.max(movesA.length, movesB.length); i++) {
    const [one, other] = [movesA[i], movesB[i]];
    if (JSON.stringify(one) !== JSON.stringify(other)) [first, last] = [Math.min(first, one?.from ?? Infinity, other?.from ?? Infinity), Infinity];
  }
  const [m, n] = [a.keys.length, b.keys.length];
  const same = (one: Key | ColorKey, other: Key | ColorKey): boolean => JSON.stringify(one) === JSON.stringify(other);
  let head = 0;
  while (head < m && head < n && same(a.keys[head]!, b.keys[head]!)) head++;
  if (head < m || head < n) {
    let tail = 0;
    while (tail < Math.min(m, n) - head && same(a.keys[m - 1 - tail]!, b.keys[n - 1 - tail]!)) tail++;
    // The way to a key belongs to it. What holds until its key comes is not on its way there.
    const [one, other] = [a.keys[head], b.keys[head]];
    const jump = one?.ease?.kind === "hold" && other?.ease?.kind === "hold" && one.f === other.f;
    first = Math.min(first, head === 0 ? -Infinity : jump ? one.f : a.keys[head - 1]!.f);
    // And one that is reached another way, but is where it was, is behind them. After the last key of all it does not even matter when that was.
    const [lastOne, lastOther] = [a.keys[m - 1 - tail], b.keys[n - 1 - tail]];
    const isLevel = lastOne !== undefined && lastOther !== undefined && same({ ...lastOne, f: 0, ease: undefined }, { ...lastOther, f: 0, ease: undefined });
    if (tail === 0) last = isLevel ? Math.max(last, lastOne.f, lastOther.f) : Infinity;
    else last = Math.max(last, isLevel && lastOne.f === lastOther.f && m - tail > head && n - tail > head ? lastOne.f : a.keys[m - tail]!.f);
  }
  return first <= last ? [first, last] : null;
}

/**
 * The frames of `after` on which something may look other than on the same frame of `before`, as runs in order, no two of
 * which touch. On all the others the two are the same, to the last bit of every number.
 */
export function mayDiffer(before: Timeline, after: Timeline): Run[] {
  const { duration } = after;
  const runs: Run[] = [];
  const add = (from: number, to: number): void => {
    const last = runs.at(-1);
    if (!(from < to)) return;
    if (last !== undefined && from <= last.to) last.to = Math.max(last.to, to);
    else runs.push({ from, to });
  };

  const starts = [before, after].flatMap((tl) => [...tl.layers, ...tl.scenes].flatMap(({ start, end }) => [start, end]));
  const cuts = [...new Set([0, before.duration, ...starts])].filter((frame) => frame >= 0 && frame < duration).sort((a, b) => a - b);
  const words = new Words();
  const [was, is] = [new Version(before, cuts, words), new Version(after, cuts, words)];
  if (was.whole !== is.whole) {
    add(0, duration);
    return runs;
  }
  const [late, trail] = [Math.max(was.late, is.late), Math.max(was.trail, is.trail)];
  const parted = new Map<string, readonly [number, number][]>();
  /** When two parts that stay the same move another way. */
  const timesOf = (a: Part, b: Part): readonly [number, number][] => {
    const key = `${a.moves} ${b.moves}`;
    let times = parted.get(key);
    if (times === undefined) parted.set(key, (times = a.moving.flatMap((moving, i) => { const time = apart(moving, b.moving[i]!); return time === null ? [] : [time]; })));
    return times;
  };

  cuts.forEach((from, i) => {
    const to = Math.min(cuts[i + 1] ?? duration, duration);
    if (from >= before.duration) return add(from, to);
    const [a, b] = [was.stretch(i), is.stretch(i)];
    const still = a.parts.length === b.parts.length && a.parts.every((part, k) => part.still === b.parts[k]!.still) && a.ties.length === b.ties.length && a.ties.every((tie, k) => tie === b.ties[k]);
    // The copies of a group still show what has gone from it, and what is there from the next cut on is described without that.
    const end = Math.min(duration, to + trail);
    if (!still) return add(from, end);
    const times = a.parts.flatMap((part, k) => (part.moves === b.parts[k]!.moves ? [] : timesOf(part, b.parts[k]!)));
    // A frame is seen for as long as its shutter is open, and what goes in steps or leaves an echo shows on it what was before.
    const frames = times.map(([first, last]): Run => ({ from: Math.max(from, Math.ceil(first - SHUTTER)), to: Math.min(end, Math.floor(last + SHUTTER + late) + 1) }));
    for (const run of frames.sort((x, y) => x.from - y.from)) add(run.from, run.to);
  });
  return runs;
}
