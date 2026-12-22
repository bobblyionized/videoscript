/**
 * Where something is that a line goes to by its name, at any time of the piece.
 *
 * That is worked out by the code that places things in a frame (placement.ts),
 * in a piece that has nothing else in it: the thing, the one that goes to it,
 * and what is around the two. What is around both holds both in the same way,
 * so of that only the size is left. Two things in a group that turns are still
 * to each other, and so are two in one that has come out of nothing and is as
 * large as nothing yet.
 */
import type { Layer, Mat4, SceneInfo, Timeline, Track, Tracks } from "../timeline/ir.js";
import { sceneAt, takesOver } from "../timeline/camera.js";
import { inverse, transformPoint, type Vec3 } from "../timeline/mat.js";
import { layerIndex, layersAt, type LayersAt } from "../timeline/placement.js";
import { PLACE_TRACKS } from "./properties.js";

/** A time from one frame to another, which are the same for something that is done at once. */
export type Stretch = readonly [from: number, to: number];

/** One of the places of a line, at any time. */
export interface Goal {
  /**
   * Where it is at time `t`, on that side of a jump that `frame` is on. Null while there is no telling, as there is not in
   * a group that is as large as nothing.
   */
  at(t: number, frame: number): Vec3 | null;
  /** Whether it can be somewhere else just before a frame than on it. */
  sides: boolean;
  /** When it may not be where it was just before, in the order of time and none touching the next. Between these it stands still. */
  moves: readonly Stretch[];
}

/** What something is that a line goes to. */
export interface Aim {
  layer: Layer;
  /** The middle of it, from the point that its layer is placed by. Null when its size changes: then it is the middle of the box it has at the time. */
  middle: readonly [x: number, y: number] | null;
}

/** What there is to know of the piece. */
export interface Setting extends Pick<Timeline, "width" | "height" | "fps" | "sources"> {
  byId: ReadonlyMap<string, Layer>;
  scenes: readonly SceneInfo[];
  /** How the camera is turned in a scene, or by the piece. */
  turns(scene: SceneInfo | null): Tracks;
  /** Where things are on whole frames, as far as somebody has asked: many may go to one, and the camera with them. */
  seen: Map<string, Map<number, Vec3>>;
}

/** The tracks that say how large something is; and with those of a ring, where in it stands what is in it. */
const SIZED: readonly string[] = ["w", "h", "wShare", "hShare"];
const HOLDING: readonly string[] = [...SIZED, "radius", "turn"];
/** Those that say how something stands: where, and how it is turned and how large. */
const PLACED: readonly string[] = [...PLACE_TRACKS, "pinX", "pinY", "pinXShare", "pinYShare"];
const POSED: readonly string[] = ["rotate", "tiltX", "tiltY", "scaleX", "scaleY"];
/** The same with what is added to that while it comes and goes. */
const GOING: readonly string[] = [...PLACED, "dx", "dy", "dz"];
const TURNING: readonly string[] = [...POSED, "dRotate", "dTiltX", "dTiltY", "dScale"];

const only = (tracks: Tracks, names: readonly string[]): Tracks => Object.fromEntries(names.flatMap((name) => (tracks[name] === undefined ? [] : [[name, tracks[name]]])));
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const still = (v: number): Track => ({ keys: [{ f: 0, v }] });

/** When the value of a track is not what it was just before. */
function changes({ keys, moves = [] }: Track): Stretch[] {
  const out = moves.map(({ from }): Stretch => [from, Infinity]);
  for (let i = 1; i < keys.length; i++) {
    const [a, b] = [keys[i - 1]!, keys[i]!];
    if (a.v !== b.v) out.push([b.ease?.kind === "hold" ? b.f : a.f, b.f]);
  }
  return out;
}

/** Whether something that has these tracks can be somewhere else just before a frame than on it: at a step, between two keys on one frame, and in an easing that goes in steps. */
const jumps = (tracks: Tracks): boolean =>
  Object.values(tracks).some(({ keys }) => keys.some(({ f, v, ease }, i) => i > 0 && (f === keys[i - 1]!.f || ease?.kind === "steps" || (ease?.kind === "hold" && v !== keys[i - 1]!.v))));

/** What moves in steps shows a change up to one of them late: by how much that can be for some layers. */
const delayOf = (layers: readonly Layer[]): number => Math.max(0, ...layers.map(({ step }) => step ?? 0));

/** The same stretches in the order of time, with those that touch made one. */
function joined(stretches: Stretch[]): Stretch[] {
  const out: [from: number, to: number][] = [];
  for (const [from, to] of stretches.sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last !== undefined && from <= last[1]) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out;
}

/** Those of some stretches that reach into the time between two others, and only what is in it. */
export function within(stretches: readonly Stretch[], from: number, to: number): Stretch[] {
  // Many lines ask one thing that never stops, for a little of its time each.
  let [first, end] = [0, stretches.length];
  while (first < end) {
    const middle = (first + end) >> 1;
    if (stretches[middle]![1] > from) end = middle;
    else first = middle + 1;
  }
  const out: Stretch[] = [];
  for (let i = first; i < stretches.length && stretches[i]![0] < to; i++) out.push([Math.max(from, stretches[i]![0]), Math.min(to, stretches[i]![1])]);
  return out;
}

const facesCamera = ({ slot }: Layer): boolean => slot !== null && "ring" in slot && slot.face === "camera";

/** A layer and the groups around it, from the inside out. */
export function outwards(layer: Layer, byId: ReadonlyMap<string, Layer>): Layer[] {
  const out: Layer[] = [];
  for (let at: Layer | undefined = layer; at !== undefined && !out.includes(at); at = at.parent === null ? undefined : byId.get(at.parent)) out.push(at);
  return out;
}

/** The layers at each frame of a piece that has only these, all of them in the scene of that name or in none. `turned` says whether it matters how the camera is turned. */
function pieceOf(layers: readonly Layer[], { byId: _, turns, scenes, ...setting }: Setting, name: string | null, turned: boolean): (frame: number) => LayersAt {
  const tl: Timeline = {
    version: 3, name: "", ...setting, duration: 0, tempo: null, palette: {}, layers: [...layers], glyphs: {}, finish: {}, audio: [], marks: {}, statements: {},
    camera: { lens: 50, tracks: turned ? turns(null) : {} }, scenes: scenes.map((s) => ({ ...s, camera: turned ? turns(s) : {} })),
  };
  const index = layerIndex(tl);
  const scene = tl.scenes.find((s) => s.name === name) ?? null;
  const known = new Map<number, LayersAt>();
  return (frame) => {
    let at = known.get(frame);
    if (at === undefined) {
      // They are asked for frame by frame, and each of them from the one before it as well.
      if (known.size > 3) known.clear();
      known.set(frame, (at = layersAt(tl, frame, index, scene ?? sceneAt(tl, frame))));
    }
    return at;
  };
}

/**
 * Where something is for `led`, which goes to it: what its `pos` has to be there. Without one it is the place in the world,
 * for the camera, which looks where the thing will be and not at how it comes and goes. Something that is not there yet is
 * where it begins, and what is not there any more where it has ended.
 */
export function goalOf({ layer, middle }: Aim, led: Layer | null, setting: Setting): Goal {
  const { byId, scenes, turns } = setting;
  const theirs = outwards(layer, byId);
  const own = led === null ? [] : outwards(led, byId);
  const shared = new Set(own.filter((one) => theirs.includes(one)));
  // What faces the camera is turned by all that is around it.
  const turned = [...theirs, ...own].some((one) => !shared.has(one) && facesCamera(one));
  const alone = new Map<string, Layer>();
  for (const one of theirs) alone.set(one.id, led === null ? { ...one, tracks: only(one.tracks, [...HOLDING, ...PLACED, ...POSED]) } : one);
  for (const one of own) alone.set(one.id, one === led ? { ...one, tracks: { posX: still(0), posY: still(0) } } : shared.has(one) && !turned ? { ...one, slot: null, tracks: only(one.tracks, HOLDING) } : one);
  const [aim, self] = [alone.get(layer.id)!, led === null ? null : alone.get(led.id)!];
  const scene = led?.scene ?? layer.scene;
  const layersOn = pieceOf([...alone.values()], setting, scene, turned);

  const { start, end } = layer;
  const pointAt = (t: number, frame: number): Vec3 => {
    const there = layersOn(clamp(frame, start, end - 1));
    const when = clamp(t, start, end);
    let [x, y] = middle ?? [0, 0];
    if (middle === null) {
      const { width, height } = there.box(aim, when);
      [x, y] = [(0.5 - aim.anchorX) * width, (0.5 - aim.anchorY) * height];
    }
    return transformPoint(there.world(aim, when), [x, y, 0]);
  };
  // Where it is on a whole frame is the same for all that go there from groups that it is in as well, or from none of them.
  const key = JSON.stringify([layer.id, middle, theirs.filter((one) => shared.has(one)).map(({ id }) => id), turned, scene, led === null]);
  const seen = setting.seen.get(key) ?? new Map<number, Vec3>();
  setting.seen.set(key, seen);
  const point = (t: number, frame: number): Vec3 => {
    if (t !== frame) return pointAt(t, frame);
    const known = seen.get(t) ?? pointAt(t, frame);
    seen.set(t, known);
    return known;
  };
  const sides = [...alone.values()].some(({ step, tracks }) => step !== null || jumps(tracks))
    || (turned && ([turns(null), ...scenes.map(turns)].some(jumps) || (scene === null && scenes.length > 1)));
  // The space of what goes there is mostly the same all the time.
  const isStill = !turned && own.every(({ id }) => Object.values(alone.get(id)!.tracks).every((track) => changes(track).length === 0));
  const backAt = (t: number, frame: number): Mat4 | null => inverse(layersOn(frame).world(self!, t));
  const back = self !== null && isStill ? backAt(start, start) : undefined;
  const at = (t: number, frame: number): Vec3 | null => {
    const there = point(t, frame);
    if (self === null) return there;
    const way = back === undefined ? backAt(t, frame) : back;
    return way && transformPoint(way, there);
  };

  const all: Stretch[] = [];
  const late = delayOf([...alone.values()]);
  const add = (tracks: Tracks, from = -Infinity, to = Infinity): void => {
    for (const [a, b] of Object.values(tracks).flatMap(changes)) if (b + late > from && a < to) all.push([Math.max(from, a), Math.min(to, b + late)]);
  };
  // What turns about its own middle, or grows from there, has it where it was.
  const isAboutIt = middle !== null && middle[0] === 0 && middle[1] === 0;
  const moving = (one: Layer): Tracks => only(one.tracks, one === aim && isAboutIt ? GOING : [...HOLDING, ...GOING, ...TURNING]);
  for (const one of alone.values()) {
    if (theirs.some(({ id }) => id === one.id)) add(moving(one), start, end);
    if (own.some(({ id }) => id === one.id)) add(moving(one));
  }
  if (turned) {
    add(turns(null));
    for (const s of scenes) {
      if (scene !== null && s.name !== scene) continue;
      const first = scene === null ? Math.ceil(takesOver(s)) : s.start;
      add(turns(s), first, s.end);
      all.push([first, first]);
    }
  }
  return { at, sides, moves: joined(all) };
}

/** Numbers as a place: the same all the time, unless a part of them is a share of a panel that grows. */
export function numbersOf(at: Vec3, share: readonly [x: number, y: number], led: Layer | null, setting: Setting): Goal {
  if (led === null || (share[0] === 0 && share[1] === 0)) return { at: () => at, sides: false, moves: [] };
  const around = outwards(led, setting.byId).slice(1).map((one): Layer => ({ ...one, slot: null, tracks: only(one.tracks, SIZED) }));
  const self: Layer = { ...led, tracks: { posXShare: still(0) } };
  const layersOn = pieceOf([...around, self], setting, null, false);
  const late = delayOf([...around, self]);
  return {
    at: (t, frame) => {
      const { width, height } = layersOn(frame).panel(self, t);
      return [at[0] + share[0] * width, at[1] + share[1] * height, at[2]];
    },
    sides: [...around, self].some(({ step, tracks }) => step !== null || jumps(tracks)),
    moves: joined(around.flatMap(({ tracks }) => Object.values(tracks).flatMap(changes)).map(([a, b]): Stretch => [a, b + late])),
  };
}

/** A place that is as far from another as a third one says. */
export const from = (goal: Goal, by: Goal): Goal => ({
  at: (t, frame) => {
    const [p, d] = [goal.at(t, frame), by.at(t, frame)];
    return p && d && [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
  },
  sides: goal.sides || by.sides,
  moves: by.moves.length === 0 ? goal.moves : joined([...goal.moves, ...by.moves]),
});
