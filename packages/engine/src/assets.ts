import type { DrawLayer, FrameRecipe } from "@videoscript/lang";
import { MAX_TEXTURE_SIDE } from "./raster.js";

/**
 * The images a piece draws, decoded and kept for the rasterizer.
 *
 * An image is asked for by its source ID the first time a frame needs it:
 * every layer and every later frame gets the same bitmap. An image that cannot
 * be had (its address cannot be made, the request fails, the file is not a
 * picture, the compiler already marked it `missing:NAME`) is missing from then
 * on, and the rasterizer draws a placeholder for it. Nothing here throws for a
 * bad file.
 *
 * Decoded, a picture takes four bytes a pixel: a hundred photographs would be
 * several gigabytes. So the bitmaps are held up to a budget; past it the ones
 * that were used longest ago are closed, and loaded again if a frame comes back
 * to them. The budget yields to one thing: the images of the frame that was
 * drawn last stay. The next one most likely shows them too, and a collage that
 * is larger than the budget would else be decoded anew for every frame.
 */

/** The default budget: 256 MB of decoded pictures, some thirty of 1920x1080. */
const DEFAULT_MAX_BYTES = 256 * 1024 * 1024;
/** How many images are loaded at the same time ahead of the frames that show them. */
const AHEAD = 4;

/** IDs the compiler gives a source whose file it could not find start with this. There is nothing to fetch for one. */
export const MISSING_PREFIX = "missing:";

/** The sources of the images on a frame, however deep: in the pictures in it, and in their masks. */
export function imagesIn({ picture, next, over }: Pick<FrameRecipe, "picture" | "next" | "over">): Set<string> {
  const found = new Set<string>();
  const look = (layer: DrawLayer): void => {
    if (layer.kind === "image" && layer.source !== null) found.add(layer.source);
    layer.picture?.layers.forEach(look);
    if (layer.mask !== null) look(layer.mask.layer);
  };
  for (const one of [picture, next?.picture, over]) one?.layers.forEach(look);
  return found;
}

interface Entry {
  /** The decoded image; null while it loads and when it is missing. */
  bitmap: ImageBitmap | null;
  /** Settles (never rejects) when the image is loaded or known missing; null once it has. */
  loading: Promise<void> | null;
  /** How many count on it at the moment: a frame about to be drawn, a frame that was drawn last. It is not closed while any does. */
  holds: number;
}

const release = (entries: Iterable<Entry>): void => {
  for (const entry of entries) entry.holds--;
};

/** What a decoded picture takes in memory. */
const bytesOf = (bitmap: ImageBitmap): number => bitmap.width * bitmap.height * 4;

/**
 * A bitmap no larger than a texture can be. A larger one is scaled down to fit,
 * its shape kept, and closed: no texture ever shows more of an image than
 * `MAX_TEXTURE_SIDE` texels a side, so holding more would only hold memory (an
 * 8000x6000 picture is 192 MB decoded, and 50 MB once fitted).
 */
async function fitted(bitmap: ImageBitmap): Promise<ImageBitmap> {
  const longer = Math.max(bitmap.width, bitmap.height);
  if (longer <= MAX_TEXTURE_SIDE) return bitmap;
  try {
    const k = MAX_TEXTURE_SIDE / longer;
    return await createImageBitmap(bitmap, {
      resizeWidth: Math.max(1, Math.round(bitmap.width * k)),
      resizeHeight: Math.max(1, Math.round(bitmap.height * k)),
      resizeQuality: "high",
    });
  } finally {
    bitmap.close();
  }
}

export class AssetPool {
  /** Oldest use first: a Map keeps insertion order, and every use re-inserts. */
  private readonly entries = new Map<string, Entry>();
  private readonly maxBytes: number;
  /** The bytes of the bitmaps held now. */
  private bytes = 0;
  /** What each image takes, of those that were ever loaded: whether one fits need not be found out twice. */
  private readonly sizes = new Map<string, number>();
  /** How many images are on their way. */
  private underway = 0;
  /** The images of the last frame of each who draws from the pool. */
  private readonly latest = new Map<string, Set<Entry>>();
  /** Stops the requests still under way when the pool is disposed of. */
  private readonly stop = new AbortController();
  private disposed = false;

  /**
   * `urlFor` gives the address to fetch a source from, by its ID. It may throw
   * for an ID it has no address for: that source is missing. `maxBytes` is the
   * budget for the decoded pictures.
   */
  constructor(private readonly opts: { urlFor(sourceId: string): string; maxBytes?: number }) {
    this.maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;
  }

  /**
   * Starts loading every image the recipe draws that is not loaded or loading
   * already, and resolves when each of them is loaded or known to be missing.
   * It never rejects for an image; it rejects only when the pool has been
   * disposed of.
   *
   * Draw the recipe when this resolves, and in the same task: an image still on
   * its way is drawn as missing. The recipe's images stay from then on until
   * the same `user` prepares another: whoever draws frames of their own beside
   * somebody else's gives themselves a name.
   */
  prepare(recipe: FrameRecipe, user = ""): Promise<void> {
    if (this.disposed) return Promise.reject(new Error("this AssetPool has been disposed"));
    const frame = new Set<Entry>();
    for (const source of imagesIn(recipe)) {
      const entry = this.entries.get(source) ?? this.start(source);
      this.touch(source, entry);
      frame.add(entry);
    }
    // Held twice: until it is drawn, and until the same user has drawn another.
    for (const entry of frame) entry.holds += 2;
    const before = this.latest.get(user);
    this.latest.set(user, frame);
    return Promise.all([...frame].map((entry) => entry.loading)).then(() => {
      setTimeout(() => {
        release(frame);
        if (before) release(before);
        this.trim();
      }, 0);
    });
  }

  /**
   * Says which images the coming frames will need, the first one first, so that
   * they are there by then. Meant to be called again and again while the frames
   * go by: it loads a few at a time, in place of what was used longest ago, and
   * no more of them than there is room for.
   */
  expect(ids: Iterable<string>): void {
    if (this.disposed) return;
    const coming: [string, Entry][] = [];
    let bytes = 0;
    for (const id of ids) {
      bytes += this.sizes.get(id) ?? 0;
      if (bytes > this.maxBytes && coming.length > 0) break;
      let entry = this.entries.get(id);
      if (!entry) {
        if (this.underway >= AHEAD) break;
        entry = this.start(id);
        void entry.loading?.then(() => this.trim());
      }
      coming.push([id, entry]);
    }
    // The one that is needed first is let go of last.
    for (const [id, entry] of coming.reverse()) this.touch(id, entry);
  }

  /**
   * Loads images before anything needs them, in the order given, for as long as
   * there is room in the budget. It closes nothing to make room, and resolves
   * when it is done; it never rejects.
   */
  async warm(ids: Iterable<string>): Promise<void> {
    const queue = ids[Symbol.iterator]();
    const load = async (): Promise<void> => {
      for (let next = queue.next(); !next.done && !this.disposed && this.bytes < this.maxBytes; next = queue.next()) {
        const id = next.value;
        if (this.entries.has(id)) continue;
        if (this.bytes + (this.sizes.get(id) ?? 0) > this.maxBytes) return;
        const entry = this.start(id);
        await entry.loading;
        // How large it is was not known before. One too many: it waits for its frame, unless that has come already.
        if (this.bytes > this.maxBytes && entry.holds === 0) this.close(id, entry);
      }
    };
    await Promise.all(Array.from({ length: AHEAD }, load));
  }

  /** The decoded image of a source, or `null` when it is missing, still loading, was never asked for, or has been closed since. */
  image(id: string): ImageBitmap | null {
    if (this.disposed) throw new Error("this AssetPool has been disposed");
    return this.entries.get(id)?.bitmap ?? null;
  }

  /** Whether a source was asked for and cannot be had. It will not be tried again. */
  missing(id: string): boolean {
    const entry = this.entries.get(id);
    return entry !== undefined && entry.loading === null && entry.bitmap === null;
  }

  /**
   * Closes every bitmap and drops every request still under way. A `prepare`
   * that was waiting resolves. The pool cannot be used again.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop.abort();
    for (const entry of this.entries.values()) entry.bitmap?.close();
    this.entries.clear();
    this.latest.clear();
    this.bytes = 0;
  }

  /** Makes an image the most recently used. */
  private touch(id: string, entry: Entry): void {
    this.entries.delete(id);
    this.entries.set(id, entry);
  }

  private start(id: string): Entry {
    const entry: Entry = { bitmap: null, loading: null, holds: 0 };
    this.entries.set(id, entry);
    if (id.startsWith(MISSING_PREFIX)) return entry;
    this.underway++;
    entry.loading = this.load(id).then((bitmap) => {
      this.underway--;
      entry.loading = null;
      // Disposed of meanwhile: the bitmap has nowhere to go.
      if (this.disposed) {
        bitmap?.close();
        return;
      }
      entry.bitmap = bitmap;
      if (!bitmap) return;
      this.bytes += bytesOf(bitmap);
      this.sizes.set(id, bytesOf(bitmap));
    });
    return entry;
  }

  /** Closes what was used longest ago until the rest fits the budget. What a frame counts on stays. */
  private trim(): void {
    for (const [id, entry] of this.entries) {
      if (this.bytes <= this.maxBytes) return;
      if (entry.holds === 0 && entry.bitmap) this.close(id, entry);
    }
  }

  /** Lets go of an image as if it had never been asked for. */
  private close(id: string, entry: Entry): void {
    if (!entry.bitmap) return;
    this.bytes -= bytesOf(entry.bitmap);
    entry.bitmap.close();
    this.entries.delete(id);
  }

  /** Fetches and decodes one image. `null`, never a rejection, when that cannot be done. */
  private async load(id: string): Promise<ImageBitmap | null> {
    try {
      const response = await fetch(this.opts.urlFor(id), { signal: this.stop.signal });
      if (!response.ok) return null;
      return await fitted(await createImageBitmap(await response.blob()));
    } catch {
      return null;
    }
  }
}
