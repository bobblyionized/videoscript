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
  /** How large the video is, of the size of the piece. Half of it is a draft, which has less motion blur too. */
  scale: 1 | 0.5;
}

/**
 * The size of a piece's video: that of the piece, or for a draft half of each side. A video has an even number of pixels
 * both ways, so the half is rounded to one; the whole is left as it is, for whoever encodes it to refuse.
 */
export function videoSize({ width, height }: Pick<Timeline, "width" | "height">, scale: ExportSettings["scale"]): { width: number; height: number } {
  if (scale === 1) return { width, height };
  const even = (side: number): number => 2 * Math.max(1, Math.round((side * scale) / 2));
  return { width: even(width), height: even(height) };
}

export interface Segment {
  index: number;
  /** Frames, [start, end). */
  start: number;
  end: number;
  hash: string;
}

/**
 * Cuts the frames from `from` up to `to` into segments of SEGMENT_SECONDS. The cuts are those of the whole piece: only the
 * first and the last segment may be shorter, and all the others are the very ones that the whole piece has.
 */
export function segmentRanges(tl: Pick<Timeline, "fps" | "duration">, from = 0, to = tl.duration): { index: number; start: number; end: number }[] {
  const size = Math.max(1, Math.round(SEGMENT_SECONDS * tl.fps));
  const out: { index: number; start: number; end: number }[] = [];
  for (let start = from; start < to; ) {
    const index = Math.floor(start / size);
    const end = Math.min(to, (index + 1) * size);
    out.push({ index, start, end });
    start = end;
  }
  return out;
}

type NameOf = (shape: ShapeSpec) => string;

/**
 * A recipe without the IDs of its layers and without the table of outlines. An
 * ID is what a layer is called, and not how it looks: naming an element,
 * renaming a scene or writing one more element above the others changes IDs all
 * through a piece, and must not have it all rendered again. The outlines are of
 * all the letters of the piece; a letter that is drawn names its own, by a key
 * with a hash of it. And the letters of a text are there by a name: a piece
 * shows thousands of them on each of its frames, and they are the same on all.
 *
 * This holds because the engine draws nothing from an ID. Whatever it is to
 * draw from (a seed for a layer's own noise, say) has to be in the recipe
 * under another name, or a change of it would leave an old picture in the cache.
 */
const recipeWithoutIds = (recipe: FrameRecipe, nameOf: NameOf): object =>
  ({ ...recipe, glyphs: undefined, picture: pictureWithoutIds(recipe.picture, nameOf), next: recipe.next && { picture: pictureWithoutIds(recipe.next.picture, nameOf) }, over: recipe.over && pictureWithoutIds(recipe.over, nameOf) });

/** The same for one picture, and the pictures and masks in it at every depth. */
const pictureWithoutIds = (picture: Picture, nameOf: NameOf): object => ({ ...picture, layers: picture.layers.map((layer) => layerWithoutId(layer, nameOf)) });
const layerWithoutId = (layer: DrawLayer, nameOf: NameOf): object => ({
  ...layer, id: undefined,
  shape: layer.shape?.kind === "glyphs" ? nameOf(layer.shape) : layer.shape,
  picture: layer.picture && pictureWithoutIds(layer.picture, nameOf),
  mask: layer.mask && { ...layer.mask, layer: layerWithoutId(layer.mask.layer, nameOf) },
});

/**
 * The hashes of a piece's frames: two that have the same one look the same. `names` has the hashes of the letters of texts,
 * for as long as those are in use: whoever hashes one version of a piece after the other gives the same one every time.
 */
export function frameKeys(tl: Timeline, hash: (text: string) => string, names = new WeakMap<ShapeSpec, string>()): (frame: number) => string {
  const index = layerIndex(tl);
  const nameOf: NameOf = (shape) => {
    let name = names.get(shape);
    if (name === undefined) names.set(shape, (name = hash(canonicalJson(shape))));
    return name;
  };
  return (frame) => hash(canonicalJson(recipeWithoutIds(frameRecipe(tl, frame, index), nameOf)));
}

/**
 * Everything that decides how a segment looks, as canonical text: the export
 * settings, the frame format, and the hash of every frame in it (see
 * `frameKeys`). Hash it to get the segment's cache key.
 */
export function segmentKey(tl: Pick<Timeline, "width" | "height" | "fps">, frames: readonly string[], settings: ExportSettings): string {
  return canonicalJson({ settings, width: tl.width, height: tl.height, fps: tl.fps, frames });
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
