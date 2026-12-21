import type { FrameRecipe } from "@videoscript/lang";
import { MAX_TEXTURE_SIDE } from "./raster.js";

/**
 * The images a piece draws, decoded and kept for the rasterizer.
 *
 * An image is asked for by its source ID the first time a frame needs it, and
 * once only: every layer and every later frame gets the same bitmap. An image
 * that cannot be had (its address cannot be made, the request fails, the file
 * is not a picture, the compiler already marked it `missing:NAME`) is missing
 * from then on, and the rasterizer draws a placeholder for it. Nothing here
 * throws for a bad file.
 */

/** IDs the compiler gives a source whose file it could not find start with this. There is nothing to fetch for one. */
export const MISSING_PREFIX = "missing:";

interface Entry {
  /** The decoded image; null while it loads and when it is missing. */
  bitmap: ImageBitmap | null;
  /** Settles (never rejects) when the image is loaded or known missing; null once it has. */
  loading: Promise<void> | null;
}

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
  private readonly entries = new Map<string, Entry>();
  /** Stops the requests still under way when the pool is disposed of. */
  private readonly stop = new AbortController();
  private disposed = false;

  /** `urlFor` gives the address to fetch a source from, by its ID. It may throw for an ID it has no address for: that source is missing. */
  constructor(private readonly opts: { urlFor(sourceId: string): string }) {}

  /**
   * Starts loading every image the recipe draws that is not loaded or loading
   * already, and resolves when each of them is loaded or known to be missing.
   * It never rejects for an image; it rejects only when the pool has been
   * disposed of.
   *
   * Draw the recipe after this resolves: an image still on its way is drawn as
   * missing.
   */
  prepare(recipe: FrameRecipe): Promise<void> {
    if (this.disposed) return Promise.reject(new Error("this AssetPool has been disposed"));
    const waits: Promise<void>[] = [];
    for (const layer of recipe.layers) {
      if (layer.kind !== "image" || layer.source === null) continue;
      const entry = this.entries.get(layer.source) ?? this.start(layer.source);
      if (entry.loading) waits.push(entry.loading);
    }
    return Promise.all(waits).then(() => undefined);
  }

  /** The decoded image of a source, or `null` when it is missing, still loading, or was never asked for. */
  image(id: string): ImageBitmap | null {
    if (this.disposed) throw new Error("this AssetPool has been disposed");
    return this.entries.get(id)?.bitmap ?? null;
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
  }

  private start(id: string): Entry {
    const entry: Entry = { bitmap: null, loading: null };
    this.entries.set(id, entry);
    if (id.startsWith(MISSING_PREFIX)) return entry;
    entry.loading = this.load(id).then((bitmap) => {
      entry.loading = null;
      // Disposed of meanwhile: the bitmap has nowhere to go.
      if (this.disposed) bitmap?.close();
      else entry.bitmap = bitmap;
    });
    return entry;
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
