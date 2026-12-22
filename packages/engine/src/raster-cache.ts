import type { DrawLayer, FrameRecipe } from "@videoscript/lang";
import { createTexture, deleteTexture } from "./gl/targets.js";
import { Lru } from "./lru.js";
import type { LayerTexture, SeenIn, TextureLookup } from "./layer-texture.js";
import { treatmentReach } from "./effects.js";
import type { Outlines } from "./letters.js";
import { aimHomography, cameraOf, layerHomography, onScreenScale, shiftHomography } from "./math.js";
import { contentBox, contentKey, gridShift, rasterScale, rasterizeLayer, spill } from "./raster.js";
import type { Quality } from "./renderer.js";

/** The default budget: 512 MB of textures. */
const DEFAULT_MAX_BYTES = 512 * 1024 * 1024;

/**
 * The textures of the layers being drawn, kept from frame to frame.
 *
 * A texture is made the first time a frame needs it and reused for as long as
 * the layer's content and the size it is shown at stay the same: its key is
 * what the layer is (`contentKey`) and the scale it was rasterized at, never
 * where the layer is. So a layer that only moves, turns or fades costs nothing
 * after its first frame, and one that changes (an animated fill, a trim) costs
 * one raster per frame it changes in.
 *
 * Textures are held up to a budget in bytes; past it the least recently used
 * go. The cache belongs to one WebGL context, the renderer's.
 */
export class RasterCache {
  private readonly textures: Lru<string, LayerTexture>;
  /** Evicted textures the frame being drawn may still be using. Freed when the next frame starts. */
  private retired: WebGLTexture[] = [];
  private rasters = 0;
  private disposed = false;

  /** `maxBytes` is the budget for the textures kept, at four bytes a texel. */
  constructor(private readonly gl: WebGL2RenderingContext, maxBytes = DEFAULT_MAX_BYTES) {
    // Evicting must not free: the texture may have been handed to the frame being drawn.
    this.textures = new Lru<string, LayerTexture>(maxBytes, (texture) => this.retired.push(texture.tex));
  }

  /**
   * The texture lookup for one frame, to hand to `Renderer.render` with the
   * same recipe and quality.
   *
   * Each layer is rasterized at the scale it is shown at, which for a layer
   * turned away from the camera is that of the nearest part that is drawn: its
   * on-screen scale in the recipe times `quality.scale`, or in the picture it is
   * in times the scale of that, rounded up to a step (`rasterScale`).
   * A layer with nothing to draw, with content that is not made of finite
   * numbers, or that the camera cannot see as an area gets `null`, and the
   * renderer skips it.
   *
   * `images` finds a decoded image by its source ID, or `null` when it is
   * missing; a layer whose image is missing gets a placeholder. The texture of
   * an image is kept under its source ID: one ID must mean one picture for as
   * long as the cache lives.
   *
   * Every texture a lookup returns stays alive until the next call of
   * `lookupFor` (or `dispose`), even when the budget has pushed it out of the
   * cache meanwhile: a frame whose layers do not all fit the budget is still
   * drawn whole. So use a lookup for the frame it was made for, and make a new
   * one for the next.
   */
  lookupFor(recipe: FrameRecipe, quality: Quality, images: (id: string) => ImageBitmap | null): TextureLookup {
    this.assertAlive();
    this.release();
    const qualityScale = quality.scale > 0 && Number.isFinite(quality.scale) ? quality.scale : 1;

    const { picture } = recipe;
    const all: SeenIn = { picture, scale: qualityScale, x: 0, y: 0, width: picture.width * qualityScale, height: picture.height * qualityScale };

    return (layer, seen = all) => {
      this.assertAlive();
      const box = contentBox(layer);
      if (!box) return null;
      let content: string;
      try {
        content = contentKey(layer);
      } catch {
        // A number in the content is not finite. There is no picture of that to draw.
        return null;
      }
      const onScreen = this.onScreen(seen, layer, box, recipe.glyphs);
      if (onScreen === null) return null;
      const scale = rasterScale(layer, onScreen, recipe.glyphs);

      // A placeholder is not the picture: when the image turns up, it is drawn, not the texture of its absence.
      const placeholder = layer.kind === "image" && layer.source !== null && images(layer.source) === null;
      const shift = gridShift(layer, scale);
      const key = `${content}@${scale}+${shift}${placeholder ? "?" : ""}`;
      const cached = this.textures.get(key);
      if (cached) return cached;

      const { canvas, pad } = rasterizeLayer(layer, scale, images, recipe.glyphs);
      const texture: LayerTexture = {
        tex: createTexture(this.gl, canvas.width, canvas.height, canvas),
        width: canvas.width,
        height: canvas.height,
        scale,
        pad,
        shift,
      };
      // The crossed box in the place of a missing one is a drawing, and is drawn as one.
      if (layer.kind === "image" && !placeholder) texture.picture = true;
      if (placeholder) texture.missing = true;
      // The pixels are on the GPU now: give the canvas's memory back at once rather than when it is collected.
      canvas.width = 0;
      canvas.height = 0;
      this.rasters++;
      this.textures.set(key, texture, texture.width * texture.height * 4);
      return texture;
    };
  }

  /**
   * What the cache holds: the bytes and the number of its textures, and how
   * many layers it has rasterized since it was made (every one of them a
   * texture that was not already there).
   */
  stats(): { bytes: number; textures: number; rasters: number } {
    return { bytes: this.textures.bytes, textures: this.textures.size, rasters: this.rasters };
  }

  /** Frees every texture. Lookups made earlier must not be used again. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.textures.clear();
    this.release();
  }

  private assertAlive(): void {
    if (this.disposed) throw new Error("this RasterCache has been disposed");
  }

  /** Frees the textures evicted since the last frame started. */
  private release(): void {
    for (const texture of this.retired) deleteTexture(this.gl, texture);
    this.retired = [];
  }

  /**
   * Pixels per layer pixel where the layer is shown largest: anything of it
   * that may have ink, so its stroke too, or when none of that is in the part
   * that is drawn, what its effects reach. `null` when the camera cannot see the
   * layer as an area.
   *
   * It is measured where the layer is at the frame time. Across a shutter in
   * which the scale changes, the blurred taps share that one texture.
   */
  private onScreen({ picture, scale, x, y, width, height }: SeenIn, layer: DrawLayer, box: { width: number; height: number }, glyphs: Outlines): number | null {
    // A backdrop skips the camera: its box is the picture.
    if (layer.kind === "backdrop") return scale;
    const homography = layerHomography(cameraOf(picture, layer).viewProj, layer.model, picture.width, picture.height);
    if (!homography) return null;
    const past = spill(layer, glyphs);
    const h = shiftHomography(aimHomography(homography, x / scale, y / scale), -past, -past);
    const reach = treatmentReach(layer, { x0: -past, y0: -past, x1: box.width + past, y1: box.height + past }, { x0: 0, y0: 0, x1: box.width, y1: box.height });
    return scale * onScreenScale(h, box.width + 2 * past, box.height + 2 * past, { width: width / scale, height: height / scale }, reach);
  }
}
