import { canonicalJson } from "./canonical.js";
import type { Timeline } from "./ir.js";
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
 * A recipe without the IDs of its layers. An ID is what a layer is called, and
 * not how it looks: naming an element, renaming a scene or writing one more
 * element above the others changes IDs all through a piece, and must not have
 * it all rendered again.
 *
 * This holds because the engine draws nothing from an ID. Whatever it is to
 * draw from (a seed for a layer's own noise, say) has to be in the recipe
 * under another name, or a change of it would leave an old picture in the cache.
 */
const recipeWithoutIds = (recipe: FrameRecipe): object => ({ ...recipe, picture: pictureWithoutIds(recipe.picture), next: recipe.next && pictureWithoutIds(recipe.next) });

/** The same for one picture, and the pictures and masks in it at every depth. */
const pictureWithoutIds = (picture: Picture): object => ({ ...picture, layers: picture.layers.map(layerWithoutId) });
const layerWithoutId = (layer: DrawLayer): object => ({
  ...layer, id: undefined,
  picture: layer.picture && pictureWithoutIds(layer.picture),
  mask: layer.mask && { ...layer.mask, layer: layerWithoutId(layer.mask.layer) },
});

/**
 * Everything that decides how a segment looks, as canonical text: the export
 * settings, the frame format, and the recipe of every frame in the range.
 * Hash it to get the segment's cache key.
 */
export function segmentKey(tl: Timeline, start: number, end: number, settings: ExportSettings): string {
  const frames: string[] = [];
  const index = layerIndex(tl);
  for (let f = start; f < end; f++) frames.push(canonicalJson(recipeWithoutIds(frameRecipe(tl, f, index))));
  return canonicalJson({ settings, width: tl.width, height: tl.height, fps: tl.fps }) + "[" + frames.join(",") + "]";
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
