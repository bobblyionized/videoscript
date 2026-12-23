/**
 * Where nothing in the picture moves: the runs of frames whose recipes are the
 * same but for the grain.
 *
 * A recipe takes a while to make, and a long piece has thousands. So what the
 * tracks say comes first. Where none of them is on its way, two frames are the
 * same; where one takes something that is seen to another place, they are not.
 * Two recipes are compared only for what is left: the ends of a move, which the
 * open shutter still sees, colours, effects, what has an echo.
 */
import { isMove } from "../timeline/color.js";
import { looksSame } from "../timeline/changes.js";
import type { ColorKey, ColorTracks, Effect, Key, Layer, Timeline, Track, Tracks } from "../timeline/ir.js";
import { beatOf, layerIndex, stepAt } from "../timeline/placement.js";
import { masksOf, type Picture } from "../timeline/picture.js";
import { frameRecipe, type DrawLayer, type FrameRecipe } from "../timeline/recipe.js";
import { evalTrack } from "../timeline/tracks.js";

/** Frames, [from, to). */
export interface Still {
  from: number;
  to: number;
}

/** Whether two frames show the same to the last digit: where nothing is on its way, not one number changes. */
const isEqual = (a: unknown, b: unknown): boolean => looksSame(a, b, undefined, 0);

/** From a frame to the next one: nothing changes; something may; something does. */
const [SAME, PERHAPS, OTHER] = [0, 1, 2] as const;

export class Stills {
  private readonly changes: Uint8Array;
  private readonly index;
  private readonly recipes = new Map<number, FrameRecipe>();

  constructor(private readonly tl: Timeline) {
    this.index = layerIndex(tl);
    this.changes = changesOf(tl);
  }

  /** The runs of more than `most` frames between two frames in which nothing moves, the longest first. */
  longer(most: number, { from, to }: Still): Still[] {
    const runs: Still[] = [];
    // So many frames in a row have to be like the one before them.
    const need = Math.max(1, Math.floor(most + 1e-6));
    let start = from;
    while (start + need < to) {
      const last = start + need - 1;
      // One frame that is another than the one before it is enough, and one that the tracks tell of costs nothing.
      let g = last;
      while (g >= start && this.changes[g] !== OTHER) g--;
      if (g < start) for (g = last; g >= start && this.isSame(g); ) g--;
      if (g >= start) {
        start = g + 1;
        continue;
      }
      let end = start + need;
      while (end + 1 < to && this.isSame(end)) end++;
      runs.push({ from: start, to: end + 1 });
      start = end + 1;
    }
    return runs.sort((a, b) => b.to - b.from - (a.to - a.from));
  }

  /** Whether the frame after this one shows the same. */
  private isSame(frame: number): boolean {
    if (this.changes[frame] !== PERHAPS) return this.changes[frame] === SAME;
    const [a, b] = [this.recipe(frame), this.recipe(frame + 1)];
    return isEqual(a.picture, b.picture) && isEqual(a.next, b.next) && isEqual(a.transition, b.transition) && isEqual(a.over, b.over) && isEqual(a.apart, b.apart) && isEqual({ ...a.finish, seed: 0 }, { ...b.finish, seed: 0 });
  }

  private recipe(frame: number): FrameRecipe {
    let recipe = this.recipes.get(frame);
    if (recipe === undefined) {
      const { picture, next, over, ...others } = frameRecipe(this.tl, frame, this.index);
      recipe = { ...others, picture: seenIn(picture), next: next && { picture: seenIn(next.picture) }, over: over && seenIn(over) };
      // The next one to be asked for is beside it.
      if (this.recipes.size > 8) this.recipes.clear();
      this.recipes.set(frame, recipe);
    }
    return recipe;
  }
}

/** Whether the camera makes a difference to a layer: a background is everywhere, and what is fixed ignores it. */
const isWatched = ({ kind, fixed }: Pick<Layer | DrawLayer, "kind" | "fixed">): boolean => kind !== "backdrop" && !fixed;

/** A picture without the layers that let everything through, and with a camera at rest if there is nothing that it sees. */
function seenIn(picture: Picture): Picture {
  const layers = picture.layers.filter((l) => l.opacity > 0).map((l): DrawLayer => (l.picture === null ? l : { ...l, picture: seenIn(l.picture) }));
  const { camera } = picture;
  return { ...picture, layers, camera: layers.some(isWatched) ? camera : { viewProj: camera.rest, open: camera.rest, close: camera.rest, rest: camera.rest } };
}

/** The tracks of a layer and of a camera that move all there is of it, so that another value is another picture. */
const MOVERS: ReadonlySet<string> = new Set(["posX", "posY", "scaleX", "scaleY", "rotate", "tiltX", "tiltY", "opacity", "dx", "dy", "dScale", "dRotate", "dTiltX", "dTiltY", "dOpacity", "lookX", "lookY", "zoom", "yaw", "pitch", "roll"]);

type At = (frame: number) => boolean;

/** What is known of something besides what its tracks say. */
interface How {
  /** Whether it is seen on a frame. Without it, it may be on any. */
  isSeen?: At | null;
  /** So long after its tracks it may still do what they say. */
  later?: number;
  /** The time that its tracks are read at on a frame. Null where they are read at several, as those of an echo are. */
  clock?: ((frame: number) => number) | null;
  /** Whether there is anything on a frame that they move, where that is not certain. */
  isSure?: At;
}
const onTime = (frame: number): number => frame;

/** What the tracks say of every frame and the one after it. */
function changesOf(tl: Timeline): Uint8Array {
  const out = new Uint8Array(tl.duration + 1);
  const { byId, echoes } = layerIndex(tl);
  /** Something may change between these two times, if it is seen then, and does where `isOther` says so. A frame more at each end, for the shutter. */
  const mark = (a: number, b: number, { isSeen = null, later = 0, clock = onTime }: How = {}, isOther: At | null = null): void => {
    const last = Math.min(out.length, Math.ceil(b + later) + 1);
    for (let f = Math.max(0, Math.floor(a) - 1); f < last; f++) {
      if (out[f] === OTHER || (out[f] === PERHAPS && isOther === null)) continue;
      // Between two steps nothing goes on, whatever the tracks say, and neither does what nobody sees.
      if ((clock !== null && clock(f) === clock(f + 1)) || (isSeen !== null && !isSeen(f) && !isSeen(f + 1))) continue;
      out[f] = isOther?.(f) === true ? OTHER : PERHAPS;
    }
  };
  const follow = (tracks: Tracks | ColorTracks, from: number, to: number, how: How = {}): void => {
    const { clock = onTime, isSure = () => true } = how;
    for (const [name, track] of Object.entries(tracks)) {
      if (name === "grain") continue;
      const isOther = MOVERS.has(name) && clock !== null ? (f: number): boolean =>
        f >= from && f + 1 < to && isSure(f) && isSure(f + 1) && evalTrack(track as Track, clock(f), 0) !== evalTrack(track as Track, clock(f + 1), 0) : null;
      const keys: readonly (Key | ColorKey)[] = track.keys;
      keys.forEach((key, i) => {
        const before = keys[i - 1];
        if (before === undefined) return;
        if (isMove(before, key)) mark(before.f, key.f, how, isOther);
        else if ("v" in key ? key.v !== (before as Key).v : JSON.stringify(key.c) !== JSON.stringify((before as ColorKey).c)) mark(key.f, key.f, how, isOther);
      });
      if ("moves" in track && (track.moves?.length ?? 0) > 0) mark(from, to, how, isOther);
    }
  };
  /** The same for what is done to a picture from one time to another. */
  const treat = (effects: readonly Effect[], start: number, end: number, how: How = {}): void => {
    for (const { from, every, tracks, colorTracks } of effects) {
      if (every > 0) mark(start, end, how);
      if (from > start) mark(from, from, how);
      follow(tracks, start, end, how);
      follow(colorTracks, start, end, how);
    }
  };
  /** A layer and the groups around it. */
  const lineOf = (layer: Layer | undefined): Layer[] => {
    const line: Layer[] = [];
    for (let at = layer; at !== undefined && line.length < 64; at = at.parent === null ? undefined : byId.get(at.parent)) line.push(at);
    return line;
  };
  /** When it is for a layer on a frame: earlier, for one that moves in steps. */
  const clockOf = (layer: Layer): ((frame: number) => number) => {
    const beat = beatOf(layer, byId);
    return beat === undefined ? onTime : (f) => stepAt(beat, f);
  };
  /** Whether anything of a layer is let through, by itself and by the groups around it. */
  const seenBy = (layer: Layer): At | null => {
    const faders = lineOf(layer).flatMap((one) => [one.tracks.opacity, one.tracks.dOpacity].flatMap((track) => (track === undefined ? [] : [{ track, clock: clockOf(one) }])));
    return faders.length === 0 ? null : (f) => faders.every(({ track, clock }) => evalTrack(track, clock(f), 1) > 0);
  };

  const focus = [...(tl.camera.focus ?? []), ...tl.scenes.flatMap((s) => s.focus ?? [])];
  /** What the camera is focused on: it is followed also where it is not seen, and when it has gone. */
  const followed = new Set(focus.flatMap(({ of }) => (of === null ? [] : lineOf(byId.get(of)))));
  /** How long after a colour of the palette has changed some copy may still have the one before. */
  let latest = Math.max(0, ...tl.layers.map((l) => l.step ?? 0));
  const masks = masksOf(tl.layers);
  /** What a camera that moves makes of a frame: it is the same with nothing there that the camera sees. */
  const watched = new Uint8Array(tl.duration + 2);
  const watch = (layer: Layer, lag: number): void => {
    if (!isWatched(layer)) return;
    // What comes behind an edge or letter by letter may not be there yet, and a group is what is in it.
    const isPlain = layer.kind !== "group" && layer.wipe === null && layer.film === null && !masks.has(layer.id);
    const isLetThrough = seenBy(layer);
    const last = Math.min(tl.duration, Math.ceil(layer.end + lag));
    for (let f = Math.max(0, Math.floor(layer.start)); f < last; f++) {
      if (watched[f] === OTHER) continue;
      if (isLetThrough === null ? isPlain && f < layer.end : lag === 0 && isLetThrough(f) && isPlain) watched[f] = OTHER;
      else if (lag > 0 || isLetThrough === null || isLetThrough(f)) watched[f] = PERHAPS;
    }
  };
  for (const layer of tl.layers) {
    const { start, end, film, wobble, effects } = layer;
    // What goes in steps, and what is echoed, does what its tracks say some time after.
    const lag = echoes.lag(layer);
    const later = (beatOf(layer, byId)?.step ?? 0) + lag;
    latest = Math.max(latest, later);
    const isSeen = lag > 0 || followed.has(layer) ? null : seenBy(layer);
    const how: How = { isSeen, later, clock: lag > 0 ? null : clockOf(layer) };
    const [from, to] = followed.has(layer) ? [0, tl.duration] : [start, end];
    watch(layer, lag);
    // Its life goes by the frame, whatever its clock says.
    mark(start, start, { isSeen });
    mark(end, end + lag, { isSeen });
    follow(layer.tracks, from, to, how);
    follow(layer.colors, start, end, how);
    for (const { f } of film ?? []) mark(f, f, how);
    if ((wobble?.every ?? 0) > 0) mark(start, end, how);
    treat(effects, start, end, how);
  }
  const films = (tracks: Tracks, from: number, to: number): void => follow(tracks, from, to, { isSeen: (f) => watched[f] !== SAME, isSure: (f) => watched[f] === OTHER });
  films(tl.camera.tracks, 0, tl.duration);
  follow(tl.finish, 0, tl.duration);
  for (const { start, end, camera, finish, colors, effects, transition } of tl.scenes) {
    mark(start, start + (transition?.length ?? 0));
    mark(end, end);
    films(camera, start, end);
    follow(finish, start, end);
    // A copy has the colours of its time.
    follow(colors, start, end, { later: latest, clock: null });
    treat(effects, start, end);
  }
  for (const { weight } of focus) follow({ weight }, 0, tl.duration);
  return out;
}
