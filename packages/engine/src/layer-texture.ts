/**
 * What a layer is drawn from: a texture, and how it lies on the layer. The
 * rasterizer makes them for shapes, texts and images, the painter for groups
 * that are drawn as one picture.
 */
import type { DrawLayer, Picture } from "@videoscript/lang";

/** A layer's content as a texture with premultiplied alpha, top row at v = 0 unless it is `drawn`. */
export interface LayerTexture {
  tex: WebGLTexture;
  /** Texture size in texels. */
  width: number;
  height: number;
  /** Texels per layer pixel. */
  scale: number;
  /** The transparent margin, in texels, on every side of the layer's box. */
  pad: number;
  /**
   * The layer's box in layer pixels, when whoever made the texture knows it
   * exactly. Without it the box is what the texture holds inside its margin,
   * `(size - 2 x pad) / scale`, which is the box rounded up to whole texels.
   * That is close enough to cover a layer and not to anchor one: a text is
   * placed by its box, and must not shift by a part of a texel whenever it is
   * rasterized at another scale. So a text's texture carries its measured box.
   */
  box?: { width: number; height: number };
  /**
   * Whether the coarser levels of the texture have been made. The painter
   * makes them, and notes it here, the first time a layer is squeezed so far
   * that it needs them, or is a picture on a storyboard: most layers never do,
   * and they take a third more memory. Who changes the texture's picture has to
   * clear this.
   */
  levels?: boolean;
  /** Whether it is a picture from a file: the storyboard draws those without their grain. */
  picture?: boolean;
  /** Whether it stands in for a file that is not there, or not there yet. */
  missing?: boolean;
  /**
   * Set for a texture that was drawn into by the GPU: the size of the whole
   * texture, of which this one is the corner that was drawn first. Such a
   * texture has its bottom row first.
   */
  drawn?: { width: number; height: number };
}

/** The box of the layer a texture was made for, in layer pixels: the one it carries, else the one its size implies. */
export function textureBox(texture: LayerTexture): { width: number; height: number } {
  return texture.box ?? {
    width: (texture.width - 2 * texture.pad) / texture.scale,
    height: (texture.height - 2 * texture.pad) / texture.scale,
  };
}

/** The camera that a layer is seen by, and how large what it sees is drawn: so many pixels to one of the picture's. */
export interface SeenIn {
  picture: Pick<Picture, "width" | "height" | "camera">;
  scale: number;
}

/**
 * Finds the texture for a layer of the recipe being drawn. `null`: the layer
 * is skipped. `seen` says what picture the layer is in; without it, that is the
 * frame's own.
 */
export type TextureLookup = (layer: DrawLayer, seen?: SeenIn) => LayerTexture | null;
