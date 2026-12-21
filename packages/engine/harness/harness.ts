// The page the browser tests drive (tests/browser). It owns one Renderer on one
// canvas, with one RasterCache for its textures, and exposes them on `window`:
//
//   vsRender(recipe, quality?)           draw a recipe, return the canvas as RGBA bytes, top row first
//   vsRenderFlat(recipe, quality?, tex?) the same, with the flat textures below in place of the rasterizer
//   vsRenderOffscreen(recipe, quality?)  the same as vsRender on a renderer and a cache of their own, made and disposed of for the call
//   vsRasterStats()                      what the page's raster cache holds, and how many layers it has rasterized
//   vsRasterBudget(maxBytes?)            replace the page's raster cache with an empty one of that budget (the engine's default when left out)
//   vsInfo()                             the GPU the renderer found
//
// `quality` may be partial; what is missing comes from QUALITY_FINAL.
//
// vsRender draws the way the engine does: every layer rasterized by the engine
// and cached from one call to the next. vsRenderFlat gives every layer a flat
// texture of its solid fill colour instead, with a density and a margin the
// caller picks, so the compositor can be tested apart from whatever makes the
// textures.

import {
  QUALITY_FINAL, RasterCache, Renderer, createTexture, deleteTexture, type LayerTexture, type Quality, type TextureLookup,
} from "@videoscript/engine";
import type { FrameRecipe } from "@videoscript/lang";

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
    vsRender(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<number[]>;
    vsRenderFlat(recipe: FrameRecipe, quality?: Partial<Quality>, texture?: FlatTexture): Promise<number[]>;
    vsRenderOffscreen(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<OffscreenResult>;
    vsRasterStats(): { bytes: number; textures: number; rasters: number };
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

/** Nothing here has images yet: every source is missing. */
const noImages = (): ImageBitmap | null => null;

/** Draws with the engine's rasterizer, keeping textures in `cache` for the next call. */
function draw(renderer: Renderer, cache: RasterCache, recipe: FrameRecipe, quality: Partial<Quality> | undefined): number[] {
  assertContext(renderer);
  const full = { ...QUALITY_FINAL, ...quality };
  renderer.render(recipe, cache.lookupFor(recipe, full, noImages), full);
  // Read in the same task as the draw: after the frame is presented the buffer is gone.
  return Array.from(renderer.readPixels());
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
    const bytes = draw(renderer, cache, recipe, quality);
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
  }
}

try {
  const canvas = document.getElementById("view");
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('the page has no <canvas id="view">');
  const renderer = new Renderer(canvas);
  let cache = new RasterCache(renderer.gl);
  window.vsRender = async (recipe, quality) => draw(renderer, cache, recipe, quality);
  window.vsRenderFlat = async (recipe, quality, texture) => drawFlat(renderer, recipe, quality, texture ?? {});
  window.vsRenderOffscreen = async (recipe, quality) => drawOffscreen(recipe, quality);
  window.vsRasterStats = () => cache.stats();
  window.vsRasterBudget = (maxBytes) => {
    cache.dispose();
    cache = new RasterCache(renderer.gl, maxBytes);
  };
  window.vsInfo = () => renderer.info();
  window.vsReady = true;
} catch (err) {
  window.vsError = err instanceof Error ? err.message : String(err);
}
