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
  /** How much farther in than its margin the box begins, across and down, in parts of a texel: 0 up to 1. Not at all when it is left out. */
  shift?: readonly [x: number, y: number];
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

/** Where the layer's box begins in a texture, across and down, in texels. */
export const cornerOf = ({ pad, shift }: LayerTexture): [x: number, y: number] => [pad + (shift?.[0] ?? 0), pad + (shift?.[1] ?? 0)];

/** The camera that a layer is seen by, how large what it sees is drawn, and the part of that which is drawn. */
export interface SeenIn {
  picture: Pick<Picture, "width" | "height" | "camera">;
  /** So many pixels to one of the picture's. */
  scale: number;
  /** Where the part begins, and how large it is, in those pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Finds the texture for a layer of the recipe being drawn. `null`: the layer
 * is skipped. `seen` says what picture the layer is in; without it, that is the
 * frame's own, and all of it.
 */
export type TextureLookup = (layer: DrawLayer, seen?: SeenIn) => LayerTexture | null;
