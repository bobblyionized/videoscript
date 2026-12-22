import { canonicalJson } from "./canonical.js";
import type { ShapeSpec, Timeline } from "./ir.js";
import { layerIndex } from "./placement.js";
import type { Picture } from "./picture.js";
import { frameRecipe, type DrawLayer, type FrameRecipe } from "./recipe.js";

/** Length of one export segment. Segments are encoded separately and joined without re-encoding. */
export const SEGMENT_SECONDS = 2;

export interface ExportSettings {
  codec: "avc";
  /** Bits per second. */
  bitrate: number;
  /** Engine version. A new engine may draw the same recipe differently, so it is part of every key. */
  engine: string;
}

export interface Segment {
  index: number;
  /** Frames, [start, end). */
  start: number;
  end: number;
  hash: string;
}

/** Cuts the timeline into segments of SEGMENT_SECONDS; the last one may be shorter. */
export function segmentRanges(tl: Timeline): { index: number; start: number; end: number }[] {
  const size = Math.max(1, Math.round(SEGMENT_SECONDS * tl.fps));
  const out: { index: number; start: number; end: number }[] = [];
  for (let start = 0, index = 0; start < tl.duration; start += size, index++) {
    out.push({ index, start, end: Math.min(tl.duration, start + size) });
  }
  return out;
}

/**
 * A recipe without the IDs of its layers and without the table of outlines. An
 * ID is what a layer is called, and not how it looks: naming an element,
 * renaming a scene or writing one more element above the others changes IDs all
 * through a piece, and must not have it all rendered again. The outlines are of
 * all the letters of the piece; a letter that is drawn names its own, by a key
 * with a hash of it.
 *
 * This holds because the engine draws nothing from an ID. Whatever it is to
 * draw from (a seed for a layer's own noise, say) has to be in the recipe
 * under another name, or a change of it would leave an old picture in the cache.
 */
/** The letters of a text as canonical text, each written once: they are the same on every frame, and in every scene that a compile takes over from the one before. */
const written = new WeakMap<ShapeSpec, string>();
function lettersOf(shape: ShapeSpec): string {
  let text = written.get(shape);
  if (text === undefined) written.set(shape, (text = canonicalJson(shape)));
  return text;
}

type ShapeOf = (shape: ShapeSpec) => ShapeSpec | number;
const recipeWithoutIds = (recipe: FrameRecipe, shapeOf: ShapeOf): object =>
  ({ ...recipe, glyphs: undefined, picture: pictureWithoutIds(recipe.picture, shapeOf), next: recipe.next && pictureWithoutIds(recipe.next, shapeOf) });

/** The same for one picture, and the pictures and masks in it at every depth. */
const pictureWithoutIds = (picture: Picture, shapeOf: ShapeOf): object => ({ ...picture, layers: picture.layers.map((layer) => layerWithoutId(layer, shapeOf)) });
const layerWithoutId = (layer: DrawLayer, shapeOf: ShapeOf): object => ({
  ...layer, id: undefined,
  shape: layer.shape && shapeOf(layer.shape),
  picture: layer.picture && pictureWithoutIds(layer.picture, shapeOf),
  mask: layer.mask && { ...layer.mask, layer: layerWithoutId(layer.mask.layer, shapeOf) },
});

/**
 * Everything that decides how a segment looks, as canonical text: the export
 * settings, the frame format, and the recipe of every frame in the range. The
 * letters of a text stand at the end, once, and a frame has their number there:
 * a piece shows thousands of them on each of its frames.
 * Hash it to get the segment's cache key.
 */
export function segmentKey(tl: Timeline, start: number, end: number, settings: ExportSettings): string {
  const frames: string[] = [];
  const index = layerIndex(tl);
  // Numbered by what they say and not by which object says it: that depends on what a compile had in hand.
  const letters = new Map<string, number>();
  const shapeOf = (shape: ShapeSpec): ShapeSpec | number => {
    if (shape.kind !== "glyphs") return shape;
    const text = lettersOf(shape);
    if (!letters.has(text)) letters.set(text, letters.size);
    return letters.get(text)!;
  };
  for (let f = start; f < end; f++) frames.push(canonicalJson(recipeWithoutIds(frameRecipe(tl, f, index), shapeOf)));
  return canonicalJson({ settings, width: tl.width, height: tl.height, fps: tl.fps }) + "[" + frames.join(",") + "][" + [...letters.keys()].join(",") + "]";
}

/** Indices of segments in `next` that are new or differ from `prev`. */
export function dirtySegments(prev: Segment[], next: Segment[]): number[] {
  const dirty: number[] = [];
  for (const seg of next) {
    const old = prev[seg.index];
    if (!old || old.hash !== seg.hash || old.start !== seg.start || old.end !== seg.end) dirty.push(seg.index);
  }
  return dirty;
}
