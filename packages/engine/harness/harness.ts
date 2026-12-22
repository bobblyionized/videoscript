// The page the browser tests drive (tests/browser). It owns one Renderer on one
// canvas, with one RasterCache for its textures, and exposes them on `window`:
//
//   vsRender(recipe, quality?)           draw a recipe, return the canvas packed: its RGBA bytes, top row first, as base64
//   vsRenderFlat(recipe, quality?, tex?) draw with the flat textures below in place of the rasterizer, return the bytes
//   vsRenderOffscreen(recipe, quality?)  draw on a renderer and a cache of their own, made and disposed of for the call
//   vsRenderWithAssets(recipe, assets, quality?)
//                                        draw a recipe after loading its images from `assets` (source ID to URL) with an
//                                        asset pool made and disposed of for the call; return the canvas packed
//   vsAssets(recipe, assets, disposeEarly?)
//                                        run an asset pool through its life for a recipe and report what it did
//   vsTextWidth(line, font)              how wide the browser itself draws a line in a font (a CSS shorthand)
//   vsFonts()                            the font faces registered in the page
//   vsLoadFonts(baseUrl)                 register the bundled fonts again; "" or what went wrong
//   vsFontsInWorker(line, font, baseUrl) load the fonts in a Worker and measure a line there
//   vsDraw(recipe, quality?)             draw a recipe and return nothing: for a test that draws hundreds
//   vsRenderFailing(recipe, id, quality?)
//                                        draw a recipe in which the texture of the layer `id` cannot be made; return what the renderer says
//   vsRasterStats()                      what the page's raster cache holds and how many layers it has rasterized; how many
//                                        pictures (panels, flat groups) its renderer has drawn, and what it holds for them
//   vsRasterBudget(maxBytes?)            replace the page's raster cache with an empty one of that budget (the engine's default when left out)
//   vsInfo()                             the GPU the renderer found
//
// `quality` may be partial; what is missing comes from QUALITY_FINAL.
//
// vsRender draws the way the engine does: every layer rasterized by the engine
// and cached from one call to the next. It has no images: every image layer is
// drawn as missing. vsRenderFlat gives every layer a flat texture of its solid
// fill colour instead, with a density and a margin the caller picks, so the
// compositor can be tested apart from whatever makes the textures.
//
// vsRenderWithAssets shares the page's raster cache with vsRender. Both return
// the picture packed: a full-size frame as an array of numbers takes longer to
// hand to a test than the test may run, and a small one takes most of the time
// of a test that looks at many.
//
// The bundled fonts are loaded from /fonts/ before the page says it is ready.

import {
  AssetPool, QUALITY_FINAL, RasterCache, Renderer, createTexture, deleteTexture, imagesIn, loadFonts,
  type LayerTexture, type Quality, type TextureLookup,
} from "@videoscript/engine";
import type { FrameRecipe } from "@videoscript/lang";
import { widthOf } from "./measure.js";

/** Where the harness server serves the bundled fonts. */
const FONTS = "/fonts";

/** How a flat texture is built: texels per layer pixel, and a transparent margin in texels. */
interface FlatTexture {
  scale?: number;
  pad?: number;
}

declare global {
  interface Window {
    /** Set once the renderer is up. */
    vsReady?: boolean;
    /** Set instead when it could not start. */
    vsError?: string;
    vsRender(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<PackedPicture>;
    vsRenderFlat(recipe: FrameRecipe, quality?: Partial<Quality>, texture?: FlatTexture): Promise<number[]>;
    vsRenderOffscreen(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<OffscreenResult>;
    vsRenderWithAssets(recipe: FrameRecipe, assets: Record<string, string>, quality?: Partial<Quality>): Promise<PackedPicture>;
    vsAssets(recipe: FrameRecipe, assets: Record<string, string>, disposeEarly?: boolean): Promise<AssetReport>;
    vsTextWidth(line: string, font: string): number;
    vsFonts(): FontReport[];
    vsLoadFonts(baseUrl: string): Promise<string>;
    vsFontsInWorker(line: string, font: string, baseUrl: string): Promise<WorkerFontReport>;
    vsDraw(recipe: FrameRecipe, quality?: Partial<Quality>): void;
    vsRenderFailing(recipe: FrameRecipe, id: string, quality?: Partial<Quality>): string;
    vsRasterStats(): { bytes: number; textures: number; rasters: number; pictures: number; treated: number; targets: number; targetBytes: number; largest: number };
    vsRasterBudget(maxBytes?: number): void;
    vsInfo(): { vendor: string; renderer: string; software: boolean };
  }
}

/** What a throwaway renderer on an OffscreenCanvas drew, and what it said when asked to draw after `dispose`. */
interface OffscreenResult {
  bytes: number[];
  width: number;
  height: number;
  afterDispose: string;
}

/** A picture packed for the trip to a test: its size, and its RGBA bytes (top row first) in base64. */
interface PackedPicture {
  width: number;
  height: number;
  rgba: string;
}

/** What an asset pool did over its life. */
interface AssetReport {
  /** Each image the recipe draws: the size of its bitmap once `prepare` resolved, or null when it is missing. */
  images: Record<string, { width: number; height: number } | null>;
  /** What the pool has for an ID it was never asked to prepare: always null. */
  unknown: null | "something";
  /** Whether `dispose` closed each bitmap the pool held. */
  closed: Record<string, boolean>;
  /** What `image` and `prepare` say once the pool is disposed of. */
  imageAfterDispose: string;
  prepareAfterDispose: string;
}

/** One registered font face. */
interface FontReport {
  family: string;
  weight: string;
  style: string;
  status: string;
}

/** What a Worker found after loading the fonts itself: its faces and the box it measures for a text, or why it could not. */
interface WorkerFontReport {
  fonts: FontReport[];
  width: number;
  error: string;
}

/** No flat texture is made larger than this on a side; a bigger layer gets a coarser one. */
const MAX_SIDE = 4096;

/**
 * One-colour textures for the layers of one render: the layer's solid fill
 * over its box, premultiplied, inside a transparent margin. A layer without a
 * solid fill or without a box (text, whose box only a rasterizer knows) gets
 * none and is skipped.
 */
class FlatTextures {
  private readonly made = new Map<string, LayerTexture>();

  constructor(private readonly gl: WebGL2RenderingContext, private readonly scale: number, private readonly pad: number) {}

  readonly lookup: TextureLookup = (layer) => {
    if (layer.fill?.kind !== "solid") return null;
    if (!(layer.width > 0) || !(layer.height > 0) || !Number.isFinite(layer.width) || !Number.isFinite(layer.height)) return null;
    const color = layer.fill.color;
    const key = `${layer.width}x${layer.height}:${color.join(",")}`;
    let texture = this.made.get(key);
    if (!texture) {
      texture = this.make(layer.width, layer.height, color);
      this.made.set(key, texture);
    }
    return texture;
  };

  private make(boxWidth: number, boxHeight: number, color: readonly number[]): LayerTexture {
    const scale = Math.min(this.scale, MAX_SIDE / boxWidth, MAX_SIDE / boxHeight);
    const pad = this.pad;
    const innerWidth = Math.max(1, Math.ceil(boxWidth * scale - 1e-9));
    const innerHeight = Math.max(1, Math.ceil(boxHeight * scale - 1e-9));
    const width = innerWidth + 2 * pad;
    const height = innerHeight + 2 * pad;

    const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
    const [r = 0, g = 0, b = 0, a = 1] = color;
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < innerHeight; y++) {
      // A box that ends part way through a texel covers that texel in part.
      const coverY = Math.min(1, boxHeight * scale - y);
      for (let x = 0; x < innerWidth; x++) {
        const alpha = a * coverY * Math.min(1, boxWidth * scale - x);
        const i = ((y + pad) * width + x + pad) * 4;
        pixels[i] = byte(r * alpha);
        pixels[i + 1] = byte(g * alpha);
        pixels[i + 2] = byte(b * alpha);
        pixels[i + 3] = byte(alpha);
      }
    }
    return { tex: createTexture(this.gl, width, height, pixels), width, height, scale, pad };
  }

  dispose(): void {
    for (const texture of this.made.values()) deleteTexture(this.gl, texture.tex);
    this.made.clear();
  }
}

/** Said plainly, so a GPU reset under a test reads as what it is and not as a wrong pixel. */
function assertContext(renderer: Renderer): void {
  if (renderer.gl.isContextLost()) throw new Error("the WebGL context is lost (the GPU was reset, or the browser took the context back)");
}

/** vsRender has no images: every source is missing. */
const noImages = (): ImageBitmap | null => null;

/** Draws with the engine's rasterizer, keeping textures in `cache` for the next call. Returns the canvas's bytes. */
function drawBytes(
  renderer: Renderer, cache: RasterCache, recipe: FrameRecipe, quality: Partial<Quality> | undefined, images: (id: string) => ImageBitmap | null,
): Uint8Array {
  assertContext(renderer);
  const full = { ...QUALITY_FINAL, ...quality };
  renderer.render(recipe, cache.lookupFor(recipe, full, images), full);
  // Read in the same task as the draw: after the frame is presented the buffer is gone.
  return renderer.readPixels();
}

function base64(bytes: Uint8Array): string {
  let binary = "";
  // In pieces: a call cannot take millions of arguments.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

const packed = ({ gl }: Renderer, bytes: Uint8Array): PackedPicture => ({ width: gl.drawingBufferWidth, height: gl.drawingBufferHeight, rgba: base64(bytes) });

/** A pool whose sources are the entries of `assets`. A source with no entry has no address, and is missing. */
function poolOf(assets: Record<string, string>): AssetPool {
  return new AssetPool({
    urlFor(id) {
      if (!Object.hasOwn(assets, id)) throw new Error(`no address for the source ${id}`);
      return assets[id]!;
    },
  });
}

/** Loads the recipe's images with a pool of its own, draws, and disposes of the pool. */
async function drawWithAssets(
  renderer: Renderer, cache: RasterCache, recipe: FrameRecipe, assets: Record<string, string>, quality: Partial<Quality> | undefined,
): Promise<PackedPicture> {
  const pool = poolOf(assets);
  try {
    await pool.prepare(recipe);
    return packed(renderer, drawBytes(renderer, cache, recipe, quality, (id) => pool.image(id)));
  } finally {
    pool.dispose();
  }
}

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * Runs a pool through its life: prepares the recipe twice at once and once
 * more, notes what it holds, disposes of it (twice: the second must be
 * harmless), and notes what it says when used after that. With `disposeEarly`
 * it is disposed of while the first `prepare` is still waiting instead.
 */
async function assetReport(recipe: FrameRecipe, assets: Record<string, string>, disposeEarly: boolean): Promise<AssetReport> {
  const pool = poolOf(assets);
  const ids = [...imagesIn(recipe.picture)];
  const images: AssetReport["images"] = {};
  const held: Record<string, ImageBitmap> = {};
  let unknown: AssetReport["unknown"] = null;
  if (disposeEarly) {
    const waiting = pool.prepare(recipe);
    pool.dispose();
    await waiting;
    for (const id of ids) images[id] = null;
  } else {
    await Promise.all([pool.prepare(recipe), pool.prepare(recipe)]);
    await pool.prepare(recipe);
    for (const id of ids) {
      const bitmap = pool.image(id);
      images[id] = bitmap ? { width: bitmap.width, height: bitmap.height } : null;
      if (bitmap) held[id] = bitmap;
    }
    unknown = pool.image("an ID that was never prepared") === null ? null : "something";
    pool.dispose();
  }
  pool.dispose();
  // A closed bitmap has no size.
  const closed = Object.fromEntries(Object.entries(held).map(([id, bitmap]) => [id, bitmap.width === 0 && bitmap.height === 0]));
  let imageAfterDispose = "";
  try {
    pool.image(ids[0] ?? "");
  } catch (err) {
    imageAfterDispose = message(err);
  }
  const prepareAfterDispose = await pool.prepare(recipe).then(() => "", message);
  return { images, unknown, closed, imageAfterDispose, prepareAfterDispose };
}

/** A font family as it was given: browsers hand some back in quotes. */
const unquoted = (family: string): string => family.replace(/^["']|["']$/g, "");

function fontReport(fonts: Iterable<FontFace>): FontReport[] {
  return [...fonts].map((font) => ({ family: unquoted(font.family), weight: font.weight, style: font.style, status: font.status }));
}

/** Starts a Worker that loads the fonts for itself and measures a line, and waits for its answer. */
function fontsInWorker(line: string, font: string, baseUrl: string): Promise<WorkerFontReport> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("./font-worker.ts", import.meta.url), { type: "module" });
    const done = (report: WorkerFontReport): void => {
      worker.terminate();
      resolve(report);
    };
    worker.onmessage = (event: MessageEvent<WorkerFontReport>) => done(event.data);
    worker.onerror = (event) => done({ fonts: [], width: 0, error: `the Worker failed: ${event.message}` });
    worker.postMessage({ line, font, baseUrl });
  });
}

/** Draws with flat one-colour textures made for the call. */
function drawFlat(renderer: Renderer, recipe: FrameRecipe, quality: Partial<Quality> | undefined, flat: FlatTexture): number[] {
  assertContext(renderer);
  const scale = flat.scale !== undefined && flat.scale > 0 ? flat.scale : 1;
  const pad = flat.pad !== undefined && flat.pad > 0 ? Math.round(flat.pad) : 0;
  const textures = new FlatTextures(renderer.gl, scale, pad);
  try {
    renderer.render(recipe, textures.lookup, { ...QUALITY_FINAL, ...quality });
    return Array.from(renderer.readPixels());
  } finally {
    textures.dispose();
  }
}

/**
 * Draws on a renderer of its own on an OffscreenCanvas, the kind of canvas the
 * engine has in a Worker, with a raster cache of its own; then disposes of
 * both (twice: the second must be harmless) and records what the renderer does
 * when asked to draw again.
 */
function drawOffscreen(recipe: FrameRecipe, quality: Partial<Quality> | undefined): OffscreenResult {
  const canvas = new OffscreenCanvas(1, 1);
  const renderer = new Renderer(canvas);
  // The cache's textures live in the renderer's context and are the cache's to free, before the renderer goes.
  const cache = new RasterCache(renderer.gl);
  try {
    const bytes = Array.from(drawBytes(renderer, cache, recipe, quality, noImages));
    cache.dispose();
    cache.dispose();
    renderer.dispose();
    renderer.dispose();
    let afterDispose = "";
    try {
      renderer.render(recipe, () => null, { ...QUALITY_FINAL, ...quality });
    } catch (err) {
      afterDispose = err instanceof Error ? err.message : String(err);
    }
    return { bytes, width: canvas.width, height: canvas.height, afterDispose };
  } finally {
    cache.dispose();
    renderer.dispose();
    // A page may have 16 contexts, and one that nobody uses any more counts until it is collected. The 17th takes the oldest, which is the page's own.
    renderer.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

try {
  const canvas = document.getElementById("view");
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('the page has no <canvas id="view">');
  const renderer = new Renderer(canvas);
  let cache = new RasterCache(renderer.gl);
  // Before anything is drawn: the name in the place of a missing image, drawn in a fallback font, would stay in the cache.
  await loadFonts(FONTS);
  window.vsRender = async (recipe, quality) => packed(renderer, drawBytes(renderer, cache, recipe, quality, noImages));
  window.vsRenderFlat = async (recipe, quality, texture) => drawFlat(renderer, recipe, quality, texture ?? {});
  window.vsRenderOffscreen = async (recipe, quality) => drawOffscreen(recipe, quality);
  window.vsRenderWithAssets = (recipe, assets, quality) => drawWithAssets(renderer, cache, recipe, assets, quality);
  window.vsAssets = (recipe, assets, disposeEarly) => assetReport(recipe, assets, disposeEarly === true);
  window.vsTextWidth = widthOf;
  window.vsFonts = () => fontReport(document.fonts);
  window.vsLoadFonts = (baseUrl) => loadFonts(baseUrl).then(() => "", message);
  window.vsFontsInWorker = fontsInWorker;
  window.vsDraw = (recipe, quality) => {
    assertContext(renderer);
    const full = { ...QUALITY_FINAL, ...quality };
    renderer.render(recipe, cache.lookupFor(recipe, full, noImages), full);
  };
  window.vsRenderFailing = (recipe, id, quality) => {
    assertContext(renderer);
    const full = { ...QUALITY_FINAL, ...quality };
    const lookup = cache.lookupFor(recipe, full, noImages);
    try {
      renderer.render(recipe, (layer, seen) => {
        if (layer.id === id) throw new Error("there is no room for this texture");
        return lookup(layer, seen);
      }, full);
      return "";
    } catch (err) {
      return message(err);
    }
  };
  window.vsRasterStats = () => ({ ...cache.stats(), ...renderer.stats() });
  window.vsRasterBudget = (maxBytes) => {
    cache.dispose();
    cache = new RasterCache(renderer.gl, maxBytes);
  };
  window.vsInfo = () => renderer.info();
  window.vsReady = true;
} catch (err) {
  window.vsError = err instanceof Error ? err.message : String(err);
}
