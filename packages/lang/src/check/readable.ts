/**
 * When the texts of a piece can be read, and where they stand then.
 *
 * A text can be read once all of it has come and before any of it goes, while it
 * can be seen and its middle is in the frame. The ready-made moves say themselves
 * when they are over (`StatementInfo.moves`), those of the groups around a text
 * as well; a text that is faded in by hand counts from half of its opacity on.
 *
 * While one scene goes over into the next nobody reads what is in either: a text
 * counts from when that is over, and until it begins. What stands outside the
 * scenes and lies over both of them goes on being read.
 */
import { inFrame, outlineIn, seenAt, type Corner } from "../board/stage.js";
import { cameraAtRest, cameraPose, cameraTracks, sceneAt } from "../timeline/camera.js";
import { sharedBy } from "../timeline/shared.js";
import { isMove } from "../timeline/color.js";
import type { Layer, SceneInfo, Timeline, Track } from "../timeline/ir.js";
import { transformPoint } from "../timeline/mat.js";
import { pathBounds, type Box } from "../timeline/path.js";
import { isPanel } from "../timeline/picture.js";
import { isOver, layerIndex, layersAt, type LayerIndex, type LayersAt } from "../timeline/placement.js";
import { evalTrack } from "../timeline/tracks.js";

/** Seconds that a reader needs for a word, and for however few of them. */
const A_WORD = 0.25;
const AT_LEAST = 0.6;
const EPS = 1e-6;

/** A text of the piece. */
export interface TextOn {
  /** The element. */
  layer: Layer;
  /** The layers its letters are in: the element itself, or the pieces of it. */
  leaves: [Layer, ...Layer[]];
  /** All that is made for it: these, and the groups they are in. */
  parts: Layer[];
  words: string;
  /** The groups around it, the nearest first. */
  around: Layer[];
}

/** When a text can be read, in frames: the first stretch that is long enough, or else the longest one. */
export interface ReadingTime {
  from: number;
  frames: number;
  /** How many frames it takes to read. */
  needs: number;
  /** A frame on which all of it can be seen at rest, or as near to that as it comes; null when it is never all there. */
  rest: number | null;
  /** It is there and never in the frame. */
  outside: boolean;
}

/** Frames, [from, to). */
interface Stretch {
  from: number;
  to: number;
}

/** The ink of a text as the camera sees it, in pixels of the frame. */
export interface InkBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A point of a layer, in shares of its box from the top left. */
interface Heart {
  leaf: Layer;
  x: number;
  y: number;
}

const varies = (track: Track | undefined): boolean => track !== undefined && (track.keys.length > 1 || (track.moves?.length ?? 0) > 0);
/** The tracks that take a layer, or what is in it, from one place to another. */
const PLACES = ["posX", "posY", "posZ", "posXShare", "posYShare", "scaleX", "scaleY", "rotate", "tiltX", "tiltY", "radius", "turn"];
const CAMERA = ["lookX", "lookY", "lookZ", "zoom", "yaw", "pitch", "roll"];

export class Reading {
  readonly index: LayerIndex;
  readonly texts: TextOn[];
  private readonly times = new Map<TextOn, ReadingTime>();
  /** The frame on which a text was last found at rest. */
  private judged = -1;
  private readonly bounds = new Map<string, Box>();
  private readonly hearts = new Map<TextOn, Heart>();
  private last: { frame: number; at: LayersAt } | null = null;

  constructor(private readonly tl: Timeline) {
    this.index = layerIndex(tl);
    this.texts = this.find();
  }

  /** Every text that is read. What is only a mask is not, nor what is never seen, nor one without words. */
  private find(): TextOn[] {
    const { byId, masks } = this.index;
    const pieces = new Map<string, Layer[]>();
    for (const l of this.tl.layers) {
      if (l.of === null || isOver(l)) continue;
      const others = pieces.get(l.of);
      if (others === undefined) pieces.set(l.of, [l]);
      else others.push(l);
    }
    return this.tl.layers.flatMap((layer): TextOn[] => {
      if (layer.of !== null || layer.words === null || layer.words.trim() === "") return [];
      const around: Layer[] = [];
      for (let up = layer.parent; up !== null && around.length < 64; up = around[around.length - 1]!.parent) {
        const group = byId.get(up);
        if (group === undefined) break;
        around.push(group);
      }
      const parts = layer.kind === "text" ? [layer] : (pieces.get(layer.id) ?? []);
      const [first, ...others] = parts.filter((l) => l.kind === "text");
      if (first === undefined || [layer, ...around].some((l) => masks.has(l.id) || mostOf(l) <= 0)) return [];
      return [{ layer, leaves: [first, ...others], parts, words: layer.words, around }];
    });
  }

  timeOf(text: TextOn): ReadingTime {
    // All of them in one go: what is found of one text must not depend on which is asked for first.
    if (this.times.size === 0) for (const each of this.texts) this.times.set(each, this.work(each));
    return this.times.get(text)!;
  }

  private work(text: TextOn): ReadingTime {
    const { tl } = this;
    const { layer, parts, around, words } = text;
    const needs = Math.max(AT_LEAST, A_WORD * words.trim().split(/\s+/).length) * tl.fps;
    let [from, to] = [0, tl.duration];
    for (const { start, end } of [layer, ...parts, ...around]) [from, to] = [Math.max(from, start), Math.min(to, end)];
    for (const { id } of [layer, ...around]) {
      for (const { way, start, end } of (Object.hasOwn(tl.statements, id) && tl.statements[id]!.moves) || []) {
        if (way === "in") from = Math.max(from, end);
        else to = Math.min(to, start);
      }
    }
    [from, to] = [Math.ceil(from - EPS), Math.ceil(to - EPS)];
    if (from >= to) return { from, frames: 0, needs, rest: null, outside: false };

    const faders = [...new Set([layer, ...around, ...parts])].filter((l) => varies(l.tracks.opacity)).map((l) => ({ track: l.tracks.opacity, half: mostOf(l) / 2 }));
    /** The transitions while it is there, and those of them that it takes part in. */
    const shared = tl.scenes.flatMap(({ start, transition }, i) => (transition !== null && start < to && start + transition.length > from ? [{ i, from: start, to: start + transition.length }] : []));
    const hidden = shared.filter(({ i }) => {
      const [old, next] = [tl.scenes[i - 1]!, tl.scenes[i]!];
      return layer.scene === null ? !text.leaves.every((leaf) => sharedBy(tl, old, next, this.index).over.has(leaf)) : layer.scene === old.name || layer.scene === next.name;
    });
    const isThere = (f: number): boolean => hidden.every((one) => f < one.from || f >= one.to) && faders.every(({ track, half }) => evalTrack(track, f, 1) >= half - EPS);
    const camera = cameraTracks(tl, this.sceneOf(text, from));
    const moving = (tracks: readonly (Track | undefined)[]): Track[] => tracks.filter((track) => track !== undefined && varies(track)) as Track[];
    const [own, cameras] = [moving([layer, ...around].flatMap(({ tracks }) => PLACES.map((name) => tracks[name]))), moving(CAMERA.map((name) => camera[name]))];
    const goes = own.length + cameras.length > 0;
    const middle = Math.floor((from + to - 1) / 2);
    if (!goes && !this.isInFrame(text, middle)) return { from, frames: 0, needs, rest: null, outside: true };

    let best = { from, frames: 0 };
    let outside = goes;
    if (faders.length + hidden.length === 0 && !goes) best = { from, frames: to - from };
    else {
      for (let f = from, start = from; f < to && best.frames < needs - EPS; f++) {
        const isInside = !goes || this.isInFrame(text, f);
        if (isInside) outside = false;
        if (!isInside || !isThere(f)) start = f + 1;
        else if (f + 1 - start > best.frames) best = { from: start, frames: f + 1 - start };
      }
    }
    if (best.frames === 0) return { ...best, needs, rest: null, outside };
    const isSeen = (f: number): boolean => isThere(f) && (!goes || this.isInFrame(text, f));
    own.push(...faders.map(({ track }) => track!));
    // A camera that creeps in has no rest, and a text has come to its own under it all the same.
    const rest = this.restIn(restsOf([...own, ...cameras], shared, from, to), isSeen) ?? this.restIn(restsOf(own, shared, from, to), isSeen);
    return { ...best, needs, rest: rest ?? Math.floor(best.from + (best.frames - 1) / 2), outside };
  }

  /**
   * A frame in the middle of the first of these times in which a text is seen. That of the text before will do as well if it
   * is not near an end: the texts of a scene are judged on one frame then, and that has to be worked out once.
   */
  private restIn(times: readonly Stretch[], isSeen: (frame: number) => boolean): number | null {
    for (const { from, to } of times) {
      const quarter = (to - from) / 4;
      const middle = Math.floor(from + (to - from - 1) / 2);
      for (const f of this.judged >= from + quarter && this.judged < to - quarter ? [this.judged, middle] : [middle]) if (isSeen(f)) return (this.judged = f);
    }
    return null;
  }

  /** Where the layers are at a frame. */
  at(frame: number): LayersAt {
    if (this.last?.frame !== frame) this.last = { frame, at: layersAt(this.tl, frame, this.index) };
    return this.last.at;
  }

  /** The scene that a text is in, or for one that is in none the one that is on at a frame. */
  private readonly sceneOf = ({ layer }: TextOn, frame: number): SceneInfo | null => this.tl.scenes.find(({ name }) => name === layer.scene) ?? sceneAt(this.tl, frame);

  /** The camera that sees a text: that of its scene, or for what ignores it the one at rest. */
  private viewOf(text: TextOn, frame: number) {
    return [text.layer, ...text.around].some((l) => l.fixed) ? cameraAtRest(this.tl).viewProj : cameraPose(this.tl, frame, frame, this.sceneOf(text, frame)).viewProj;
  }

  /** Where in the frame the middle of a text is, or of one layer of it; null when that is behind the camera. */
  middleOf(text: TextOn, frame: number, only?: Layer): [x: number, y: number] | null {
    const at = this.at(frame);
    const { leaf, x, y } = only === undefined ? this.heartOf(text) : { leaf: only, x: 0.5, y: 0.5 };
    const { width, height } = at.box(leaf);
    return seenAt(this.tl, this.viewOf(text, frame), transformPoint(at.world(leaf, frame), [(x - leaf.anchorX) * width, (y - leaf.anchorY) * height, 0]));
  }

  /**
   * The middle of the whole of a text, as a point of the piece that is nearest to it, in shares of that piece's box: it
   * may lie outside. One piece is followed and not all of them, since this is asked for on every frame; once the letters
   * have come they all stand as they were set, and the point is the same from any of them.
   */
  private heartOf(text: TextOn): Heart {
    let heart = this.hearts.get(text);
    if (heart !== undefined) return heart;
    const boxes = text.leaves.flatMap((leaf) => (leaf.shape?.kind === "glyphs" ? [{ leaf, x: leaf.shape.at?.x ?? 0, y: leaf.shape.at?.y ?? 0, w: leaf.shape.w, h: leaf.shape.h }] : []));
    const middle = (from: "x" | "y", size: "w" | "h"): number => (Math.min(...boxes.map((b) => b[from])) + Math.max(...boxes.map((b) => b[from] + b[size]))) / 2;
    const [x, y] = [middle("x", "w"), middle("y", "h")];
    heart = { leaf: text.leaves[0], x: 0.5, y: 0.5 };
    let least = Infinity;
    for (const { leaf, x: left, y: top, w, h } of boxes) {
      const far = Math.hypot(x - left - w / 2, y - top - h / 2);
      if (far < least && w > 0 && h > 0) [least, heart] = [far, { leaf, x: (x - left) / w, y: (y - top) / h }];
    }
    this.hearts.set(text, heart);
    return heart;
  }

  private isInFrame(text: TextOn, frame: number): boolean {
    const p = this.middleOf(text, frame);
    return p !== null && inFrame(this.tl, p);
  }

  /** The box around the ink of one layer of letters, from the top left of the layer's own box; null without ink. */
  private inkOf({ shape }: Layer): Box | null {
    if (shape?.kind !== "glyphs") return null;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    const k = shape.size / 1000;
    for (const { g, x, y } of shape.glyphs) {
      let box = this.bounds.get(g);
      if (box === undefined) this.bounds.set(g, (box = pathBounds(this.tl.glyphs[g] ?? "")));
      if (box.w === 0 && box.h === 0) continue;
      [x0, y0] = [Math.min(x0, x + k * box.x), Math.min(y0, y + k * box.y)];
      [x1, y1] = [Math.max(x1, x + k * (box.x + box.w)), Math.max(y1, y + k * (box.y + box.h))];
    }
    return x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  }

  /**
   * Where the ink of a text is on a frame. Null when none of it is in the frame, and when it is meant to be cut: by the
   * frame, that it is wider or higher than, or by a panel it reaches out of.
   */
  inkAt(text: TextOn, frame: number): InkBox | null {
    const { tl } = this;
    const at = this.at(frame);
    const view = this.viewOf(text, frame);
    const seen = (layer: Layer, { x, y, w, h }: Box): Corner[] => {
      const { width, height } = at.box(layer);
      const [left, top] = [x - layer.anchorX * width, y - layer.anchorY * height];
      return outlineIn(tl, view, at.world(layer, frame), { x0: left, y0: top, x1: left + w, y1: top + h }, true);
    };
    const boxOf = (corners: readonly Corner[]): InkBox => ({
      left: Math.min(...corners.map((c) => c.x)), top: Math.min(...corners.map((c) => c.y)),
      right: Math.max(...corners.map((c) => c.x)), bottom: Math.max(...corners.map((c) => c.y)),
    });
    let ink: InkBox | null = null;
    for (const leaf of text.leaves) {
      const box = this.inkOf(leaf);
      const corners = box === null ? [] : seen(leaf, box);
      if (corners.length === 0) continue;
      const b = boxOf(corners);
      ink = ink === null ? b : { left: Math.min(ink.left, b.left), top: Math.min(ink.top, b.top), right: Math.max(ink.right, b.right), bottom: Math.max(ink.bottom, b.bottom) };
    }
    if (ink === null || ink.right <= 0 || ink.bottom <= 0 || ink.left >= tl.width || ink.top >= tl.height) return null;
    if (ink.right - ink.left > tl.width || ink.bottom - ink.top > tl.height) return null;
    for (const group of text.around) {
      if (!isPanel(group) || !group.clip) continue;
      const { width, height } = at.box(group);
      const corners = seen(group, { x: 0, y: 0, w: width, h: height });
      if (corners.length === 0) continue;
      const cut = boxOf(corners);
      if (ink.left < cut.left - 1 || ink.top < cut.top - 1 || ink.right > cut.right + 1 || ink.bottom > cut.bottom + 1) return null;
    }
    return ink;
  }
}

/** The greatest opacity that a layer ever has of its own. */
function mostOf({ tracks: { opacity } }: Layer): number {
  if (opacity === undefined || opacity.keys.length === 0) return 1;
  return Math.max(...(opacity.curve?.v ?? opacity.keys.map(({ v }) => v)));
}

/** The times between `from` and `to` in which none of the tracks is on its way, and that are not among the ones `without`, the longest first. What sways or wiggles never stops, and is where its keys say. */
function restsOf(tracks: readonly Track[], without: readonly Stretch[], from: number, to: number): Stretch[] {
  const ways = [
    ...tracks.flatMap(({ keys }) => keys.flatMap((key, i): [number, number][] => (isMove(keys[i - 1], key) ? [[keys[i - 1]!.f, key.f]] : []))),
    ...without.map((one): [number, number] => [one.from, one.to]),
  ].sort((a, b) => a[0] - b[0]);
  const rests: Stretch[] = [];
  let at = from;
  for (const [start, end] of [...ways, [to, to] as const]) {
    if (Math.min(to, start) > at) rests.push({ from: at, to: Math.min(to, start) });
    at = Math.max(at, Math.ceil(end - EPS));
  }
  return rests.sort((a, b) => b.to - b.from - (a.to - a.from));
}
