/**
 * What an edit changes: the frames that show something new after it, and the
 * scenes that are only at another time.
 *
 * Make a scene a second longer, and every frame behind it is another than the
 * one that had its number. None of them shows anything new. So each scene is
 * compared with what it was before, wherever that was, and with it all that
 * lasts through the scenes and goes by their time: a card that is written
 * outside of them and turns `at colors.start`.
 */
import { scenesAt } from "./camera.js";
import { mayDiffer, type Run } from "./differ.js";
import type { ColorTrack, Effect, Layer, SceneInfo, Timeline, Track } from "./ir.js";
import { layerIndex } from "./placement.js";
import { frameRecipe } from "./recipe.js";

/** Two runs with fewer frames than this between them are one: nobody would look at them apart. */
const APART = 6;
/** Numbers that are nearer to each other than this, or than this share of them, are the same to anyone who looks. */
const NEAR = 1e-5;

/**
 * What a recipe has and nobody sees: an ID is what a thing is called, not how it looks; and the table of outlines is of all
 * the letters of the piece, while each that is drawn has the hash of its own in its key. (The `glyphs` of a shape are those
 * that it draws, as a list.)
 */
const isUnseen = (key: string, value: unknown): boolean => key === "id" || (key === "glyphs" && !Array.isArray(value));

/** Whether two recipes, or parts of them, draw the same, `but` for what these keys hold. Numbers may be as far apart as `near`. */
export function looksSame(a: unknown, b: unknown, but?: ReadonlySet<string>, near = NEAR): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= near * Math.max(1, Math.abs(a));
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => but?.has(key) || isUnseen(key, a[key as keyof typeof a]) || (Object.hasOwn(b, key) && looksSame(a[key as keyof typeof a], b[key as keyof typeof b], but, near)));
}

// ---------------------------------------------------------------------------
// The same piece, later
// ---------------------------------------------------------------------------

/** A time without the noise in its last digits, which another sum of the same times would have otherwise. */
const tidy = (frame: number): number => Math.round(frame * 1e6) / 1e6;

function trackLater<T extends Track | ColorTrack>(track: T, by: number): T {
  const { moves } = track as Track;
  return { ...track, keys: track.keys.map((key) => ({ ...key, f: tidy(key.f + by) })), ...(moves && { moves: moves.map((move) => ({ ...move, from: tidy(move.from + by) })) }) };
}
const tracksLater = <T extends Track | ColorTrack>(tracks: Record<string, T>, by: number): Record<string, T> =>
  Object.fromEntries(Object.entries(tracks).map(([name, track]) => [name, trackLater(track, by)]));
const effectsLater = (effects: readonly Effect[], by: number): Effect[] =>
  // From 0 on is all along, whenever that is.
  effects.map((effect) => ({ ...effect, from: effect.from === 0 ? 0 : tidy(effect.from + by), tracks: tracksLater(effect.tracks, by), colorTracks: tracksLater(effect.colorTracks, by) }));

const layerLater = (layer: Layer, by: number): Layer => ({
  ...layer, start: layer.start + by, end: layer.end + by,
  tracks: tracksLater(layer.tracks, by), colors: tracksLater(layer.colors, by), effects: effectsLater(layer.effects, by),
  film: layer.film && layer.film.map((shown) => ({ ...shown, f: tidy(shown.f + by) })),
});

const sceneLater = (scene: SceneInfo, by: number): SceneInfo => ({
  ...scene, start: scene.start + by, end: scene.end + by,
  camera: tracksLater(scene.camera, by), finish: tracksLater(scene.finish, by), colors: tracksLater(scene.colors, by), effects: effectsLater(scene.effects, by),
  ...(scene.focus && { focus: scene.focus.map((focus) => ({ ...focus, weight: trackLater(focus.weight, by) })) }),
});

/** Everything in a piece so many frames later. */
export const later = (tl: Timeline, by: number): Timeline => ({
  ...tl, duration: tl.duration + by,
  layers: tl.layers.map((layer) => layerLater(layer, by)), scenes: tl.scenes.map((scene) => sceneLater(scene, by)),
  finish: tracksLater(tl.finish, by),
  camera: { ...tl.camera, tracks: tracksLater(tl.camera.tracks, by), ...(tl.camera.focus && { focus: tl.camera.focus.map((focus) => ({ ...focus, weight: trackLater(focus.weight, by) })) }) },
});

// ---------------------------------------------------------------------------
// Where things have gone
// ---------------------------------------------------------------------------

/** The scenes of `after` that were there before, each with what it was: the one of its name, and for as many new names as others have gone, the one that is as far down among those. */
function whatWas(before: Timeline, after: Timeline): Map<SceneInfo, SceneInfo> {
  const named = new Map(before.scenes.map((scene) => [scene.name, scene]));
  const names = new Set(after.scenes.map((scene) => scene.name));
  const [gone, fresh] = [before.scenes.filter((scene) => !names.has(scene.name)), after.scenes.filter((scene) => !named.has(scene.name))];
  if (gone.length === fresh.length) fresh.forEach((scene, i) => named.set(scene.name, gone[i]!));
  return new Map(after.scenes.flatMap((scene) => {
    const was = named.get(scene.name);
    return was === undefined ? [] : [[scene, was] as const];
  }));
}

/** The scenes of `after` that begin at another time than they did, and how many frames later. */
export function movedScenes(before: Timeline, after: Timeline): (Run & { scene: string; by: number })[] {
  return [...whatWas(before, after)].flatMap(([{ name, start, end }, was]) => (start === was.start ? [] : [{ scene: name, from: start, to: end, by: start - was.start }]));
}

/** A piece with one layer, or one track of its camera or its finish, and nothing else. */
const bare = (tl: Timeline, only: Partial<Timeline>): Timeline => ({ ...tl, layers: [], scenes: [], finish: {}, camera: { lens: tl.camera.lens, tracks: {} }, ...only });

/**
 * `before` as it is to be compared with the frames `on` of `after`, which are those of scenes that have come `by` frames
 * later: with every scene at its new place, and all that is outside of the scenes wherever it is more like it is now,
 * moved along with them or left where it was.
 */
function movedAlong(before: Timeline, after: Timeline, by: number, on: Run): Timeline {
  const [moved, stayed] = [later(before, by), by === 0 ? null : later(before, 0)];
  const { from, to } = on;
  const apart = (a: Partial<Timeline>, b: Partial<Timeline>): number =>
    mayDiffer(bare(after, a), bare(after, b)).reduce((sum, run) => sum + Math.max(0, Math.min(to, run.to) - Math.max(from, run.from)), 0);
  const nearer = <T>(one: T, other: T | undefined, is: T | undefined, as: (it: T) => Partial<Timeline>): T =>
    other === undefined || is === undefined || apart(as(one), as(is)) <= apart(as(other), as(is)) ? one : other;

  const now = new Map(after.layers.map((layer) => [layer.id, layer]));
  /** What began before these frames or ends after them, now as well, is there for all of them, whenever that was; and what lasts to the end of the piece does so in a longer one. */
  const asLong = (layer: Layer | undefined, is: Layer, toTheEnd: boolean): Layer | undefined => layer && {
    ...layer, start: Math.max(layer.start, is.start) <= from ? is.start : layer.start, end: toTheEnd || Math.min(layer.end, is.end) >= to ? is.end : layer.end,
  };
  const layers = moved.layers.map((layer, i) => {
    const is = layer.scene === null ? now.get(layer.id) : undefined;
    if (is === undefined) return layer;
    const toTheEnd = before.layers[i]!.end === before.duration && is.end === after.duration;
    return nearer(asLong(layer, is, toTheEnd)!, asLong(stayed?.layers[i], is, toTheEnd), is, (it) => ({ layers: [it] }));
  });
  const tracks = (of: (tl: Timeline) => Record<string, Track>, as: (tracks: Record<string, Track>) => Partial<Timeline>): Record<string, Track> =>
    Object.fromEntries(Object.entries(of(moved)).map(([name, track]) => [name, nearer(track, stayed === null ? undefined : of(stayed)[name], of(after)[name], (it) => as({ [name]: it }))]));
  return {
    ...moved, duration: after.duration, layers,
    camera: { ...moved.camera, tracks: tracks((tl) => tl.camera.tracks, (camera) => ({ camera: { lens: after.camera.lens, tracks: camera } })) },
    finish: tracks((tl) => tl.finish, (finish) => ({ finish })),
  };
}

/** Frames of `after`, and the piece that they are to be compared with, in which what was before has the times that it has now. */
export interface Compared extends Run {
  was: Timeline;
}

/** What each frame of `after` is to be compared with, for as long as there is something. */
export function compared(before: Timeline, after: Timeline): Compared[] {
  const were = whatWas(before, after);
  const cuts = [...new Set([0, ...after.scenes.flatMap(({ start, end }) => [start, end])])].filter((frame) => frame < after.duration).sort((a, b) => a - b);
  const places = cuts.map((from, i) => {
    // While a scene takes over from another one, both go by its time: a longer scene has the same end, only later.
    const scene = scenesAt(after, from).at(-1);
    const was = scene && were.get(scene);
    return { from, to: cuts[i + 1] ?? after.duration, by: scene === undefined || was === undefined ? 0 : scene.start - was.start };
  });
  const pieces = new Map<number, Timeline>();
  return places.map(({ from, to, by }) => {
    let was = pieces.get(by);
    if (was === undefined) {
      const all = places.filter((place) => place.by === by);
      pieces.set(by, (was = movedAlong(before, after, by, { from: all[0]!.from, to: all.at(-1)!.to })));
    }
    return { from, to, was };
  });
}

/**
 * The frames of `after` that show something which `before` did not, as runs, `to` not included. What a piece has lost
 * is not among them, and neither is what is only at another time (see `movedScenes`).
 */
export function changedFrames(before: Timeline, after: Timeline): Run[] {
  const { duration } = after;
  if (duration === 0) return [];
  if (before.width !== after.width || before.height !== after.height || before.fps !== after.fps) return [{ from: 0, to: duration }];
  const is = later(after, 0);
  const index = layerIndex(is);
  const stretches = compared(before, is);
  /** Of each piece that is compared with: where it may differ, and what is looked up in it. */
  const known = new Map(stretches.map(({ was }) => [was, { may: new Uint8Array(duration), index: layerIndex(was) }]));
  for (const [was, { may }] of known) for (const { from, to } of mayDiffer(was, is)) may.fill(1, from, to);
  let at = 0;
  /** Whether a frame has changed. It is worked out only where it may have. */
  const changed = (frame: number): boolean => {
    while (frame >= stretches[at]!.to) at++;
    while (frame < stretches[at]!.from) at--;
    const { was } = stretches[at]!;
    const { may, index: wasIndex } = known.get(was)!;
    return may[frame] === 1 && !looksSame(frameRecipe(was, frame, wasIndex), frameRecipe(is, frame, index));
  };

  const out: Run[] = [];
  for (let frame = 0; frame < duration; ) {
    const last = out.at(-1);
    if (last !== undefined && frame - last.to < APART) {
      // Whatever is changed so near behind a run belongs to it, and all that is before it: only the farthest has to be found.
      let far = Math.min(last.to + APART, duration) - 1;
      while (far >= frame && !changed(far)) far--;
      if (far >= frame) last.to = far + 1;
      frame = far >= frame ? far + 1 : last.to + APART;
    } else {
      if (changed(frame)) out.push({ from: frame, to: frame + 1 });
      frame++;
    }
  }
  return out;
}
