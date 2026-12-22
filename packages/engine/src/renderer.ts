import type { FrameRecipe, Picture } from "@videoscript/lang";
import { drawFinish } from "./finish.js";
import { createContext, gpuInfo, type Canvas, type GpuInfo } from "./gl/context.js";
import { createProgram, deleteProgram, type Program } from "./gl/program.js";
import { createTarget, deleteTarget, resizeTarget, type Target } from "./gl/targets.js";
import type { TextureLookup } from "./layer-texture.js";
import type { Lent } from "./passes.js";
import { Painter, frameView } from "./picture.js";
import { drawPicture, drawShared, type Laid } from "./scenes.js";
import { shows } from "./transitions.js";
import { FINISH_FRAG } from "./shaders/finish.frag.js";
import { LAYER_FRAG } from "./shaders/layer.frag.js";
import { QUAD_ATTRIBUTES, QUAD_VERT } from "./shaders/quad.vert.js";

/**
 * The compositor: draws a `FrameRecipe` with WebGL2.
 *
 * The preview, the storyboard and the exporter all draw through this one class
 * with the same shaders; they differ only in the `Quality` they ask for.
 *
 * This is the canvas and the frame's own target. How layers are drawn, and
 * groups that are pictures of their own, is in "picture.ts", what is done to the
 * whole frame at the end in "finish.ts", and how two scenes come to be on one
 * frame in "scenes.ts".
 *
 * Raw WebGL calls live here, there and in `gl/`. What is drawn (the shader sources,
 * the order of the passes, the blend factors, the finish values) is plain
 * data, so another backend can draw the same thing.
 */

/** Part of every export segment's key. It lives in version.ts, which Node code can import without loading the renderer. */
export { ENGINE_VERSION } from "./version.js";
export { BLEND_FACTORS, sketchReach } from "./picture.js";
export { finishUniforms, type FinishUniforms } from "./finish.js";

export interface Quality {
  /** Output pixels per frame pixel: the canvas is the frame size times this. */
  scale: number;
  /**
   * The most samples across the shutter for motion blur: a layer that moves is
   * drawn at so many times between shutter open and close, averaged, or at as
   * many as the way it goes takes, when that is fewer. 1 draws each layer once,
   * where it is at the frame. A whole number from 1 to `MAX_BLUR_TAPS`; a
   * larger one is that limit, a fraction counts down, and anything that is no
   * count is 1.
   */
  blurTaps: number;
  /** Whether the finish pass adds grain. */
  grain: boolean;
  /**
   * "sketch" is the storyboard's look: pencil lines and four flat greys on
   * paper, and a light wash where a colour is strong. Grain has no place in it,
   * whatever `grain` says, and neither has the grain of a picture.
   */
  look: "normal" | "sketch";
}

/** Export, and the preview when paused. */
export const QUALITY_FINAL: Quality = Object.freeze({ scale: 1, blurTaps: 64, grain: true, look: "normal" });
/** The export of a draft: half as wide and high, and otherwise the video as it will be. At this size its motion blur costs next to nothing. */
export const QUALITY_DRAFT: Quality = Object.freeze({ scale: 0.5, blurTaps: 64, grain: true, look: "normal" });
/** The preview while playing or scrubbing. */
export const QUALITY_PLAY: Quality = Object.freeze({ scale: 0.5, blurTaps: 1, grain: false, look: "normal" });
/** Storyboard panels. */
export const QUALITY_BOARD: Quality = Object.freeze({ scale: 0.5, blurTaps: 1, grain: false, look: "sketch" });

/**
 * A single frame to look at: as it is in the video, or, when `width` is less
 * than the piece's, that many pixels wide and as it looks from farther away.
 * From there its grain is too fine to be seen, and at full strength in fewer
 * pixels it would be coarser than it is.
 */
export function stillQuality(piece: { width: number }, width?: number): Quality {
  if (width === undefined || !(width > 0 && width < piece.width)) return QUALITY_FINAL;
  return { ...QUALITY_FINAL, scale: width / piece.width, grain: false };
}

/**
 * The passes of one frame, in order. Layers are composited into the scene
 * target (RGBA8, premultiplied alpha, cleared to opaque black); the finish
 * pass then draws the scene target to the canvas. Where two scenes share a frame
 * each has a target of its own, and a transition draws both into this one.
 */
export const PASSES = [
  { name: "layers", into: "scene", vert: QUAD_VERT, frag: LAYER_FRAG },
  { name: "finish", into: "canvas", vert: QUAD_VERT, frag: FINISH_FRAG },
] as const;

/**
 * The size of the canvas for a frame at a quality scale: at least one pixel
 * each way. A scale that is not a positive number means full size. A result
 * larger than `max` on either side (the GPU's limit) is shrunk to fit with its
 * shape kept.
 */
export function outputSize(width: number, height: number, scale: number, max = Number.POSITIVE_INFINITY): { width: number; height: number } {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  let w = Number.isFinite(width) && width > 0 ? width * s : 0;
  let h = Number.isFinite(height) && height > 0 ? height * s : 0;
  const over = Math.max(w, h) / max;
  if (over > 1) {
    w /= over;
    h /= over;
  }
  return { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) };
}

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  private readonly canvas: Canvas;
  private readonly gpu: GpuInfo;
  private readonly maxSize: number;
  private readonly layers: Program;
  private readonly painter: Painter;
  private readonly corners: { vertexArray: WebGLVertexArrayObject; buffer: WebGLBuffer };
  /** Where layers are composited before the finish pass. Stored bottom row first, as WebGL draws. */
  private readonly scene: Target;
  private disposed = false;

  constructor(canvas: OffscreenCanvas | HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = createContext(canvas);
    this.gl = gl;
    this.gpu = gpuInfo(gl);
    const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array | null;
    this.maxSize = Math.max(1, Math.min(
      (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number | null) ?? 1,
      (gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number | null) ?? 1,
      viewport?.[0] ?? 1,
      viewport?.[1] ?? 1,
    ));

    const [{ name, vert, frag }] = PASSES;
    this.layers = createProgram(gl, name, vert, frag, QUAD_ATTRIBUTES);
    this.painter = new Painter(gl, this.layers);

    // The unit square, as a strip. Every draw is this square placed by the vertex shader.
    const vertexArray = gl.createVertexArray();
    const buffer = gl.createBuffer();
    if (!vertexArray || !buffer) throw new Error("could not create the quad (is the WebGL context lost?)");
    gl.bindVertexArray(vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    this.corners = { vertexArray, buffer };

    const size = outputSize(canvas.width, canvas.height, 1, this.maxSize);
    this.scene = createTarget(gl, size.width, size.height);
  }

  /** The GPU doing the drawing. `software` is true for SwiftShader, llvmpipe, WARP, or anything named "Software". */
  info(): { vendor: string; renderer: string; software: boolean } {
    return { ...this.gpu };
  }

  /**
   * Draws a frame onto the canvas, which is resized to the recipe's size times
   * `quality.scale`, or to the size `wanted`: a draft's canvas has to have an
   * even number of pixels both ways, and half of the frame need not have.
   *
   * Layers are drawn in the recipe's order (backdrops, then far to near). A
   * layer is skipped when it has no opacity, when `textures` has nothing for
   * it, or when its geometry is degenerate: scaled to nothing, edge-on, behind
   * the camera, off the frame, or not finite. A skipped layer leaves the frame
   * exactly as it was.
   *
   * With `quality.blurTaps` above 1, a layer that moves during the shutter
   * (by its own `open` and `close`, or by the camera's) is drawn blurred: it
   * is sampled at several times between open and close, the more the farther it
   * goes and no more than that many, and the samples are averaged, in one draw
   * over the bounds of all of them. A layer under a
   * moving camera blurs whether or not its own motion blur is on; a backdrop
   * never does. A layer that is still is drawn once, exactly as with one tap.
   * A layer that is degenerate at any time of the shutter, passes behind the
   * camera during it, or changes size out of all proportion is skipped
   * (`tapHomographies` has the rules).
   */
  render(recipe: FrameRecipe, textures: TextureLookup, quality: Quality, wanted?: { width: number; height: number }): void {
    this.assertAlive();
    const gl = this.gl;
    const size = wanted === undefined ? outputSize(recipe.width, recipe.height, quality.scale, this.maxSize) : outputSize(wanted.width, wanted.height, 1, this.maxSize);
    // Only when it changes: assigning a canvas size throws its contents away.
    if (this.canvas.width !== size.width) this.canvas.width = size.width;
    if (this.canvas.height !== size.height) this.canvas.height = size.height;
    resizeTarget(gl, this.scene, size.width, size.height);

    // Textures are looked up before anything is drawn. A lookup may rasterize
    // and upload, and is free to leave the context in whatever state it likes:
    // everything the draws depend on is set after it, here.
    const { painter } = this;
    painter.begin(recipe.glyphs, textures, quality.blurTaps);
    const laid = (picture: Picture): Laid => {
      const { layers } = picture;
      const view = frameView(picture, size, quality);
      const first = layers.findIndex(({ kind }) => kind !== "backdrop"), backdrops = first < 0 ? layers.length : first;
      return { picture, ground: painter.place(view, layers.slice(0, backdrops)), placed: painter.place(view, layers.slice(backdrops)) };
    };
    const { transition } = recipe;
    // Of two scenes only what is seen of them is drawn.
    const seen = transition === null ? { old: true, next: false } : shows(transition);
    const old = seen.old ? laid(recipe.picture) : null, next = seen.next && recipe.next ? laid(recipe.next.picture) : null;
    const over = recipe.over && laid(recipe.over);
    gl.bindVertexArray(this.corners.vertexArray);
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DITHER);
    gl.colorMask(true, true, true, true);

    painter.drawSheets();
    const pxScale = size.width / recipe.width;
    const scene: Lent = { target: this.scene, tex: this.scene.texture, x: 0, y: 0, ...size, step: 1, drawn: size };
    if (transition === null) drawPicture(gl, painter, scene, old!, pxScale);
    else drawShared(gl, painter, scene, { old, next, over, transition, apart: recipe.apart }, quality, pxScale);
    drawFinish(painter.passes, scene, { ...size, target: { framebuffer: null } }, recipe.finish, quality, pxScale);
    painter.done();

    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    gl.useProgram(null);
  }

  /**
   * The canvas as RGBA bytes, top row first.
   *
   * Call it in the same task as `render`: once the browser has presented the
   * frame, the canvas's buffer is no longer readable.
   */
  readPixels(): Uint8Array {
    this.assertAlive();
    const gl = this.gl;
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const stride = width * 4;
    const pixels = new Uint8Array(stride * height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.PACK_ROW_LENGTH, 0);
    gl.pixelStorei(gl.PACK_SKIP_ROWS, 0);
    gl.pixelStorei(gl.PACK_SKIP_PIXELS, 0);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

    // WebGL reads the bottom row first: swap rows end for end.
    const row = new Uint8Array(stride);
    for (let top = 0, bottom = height - 1; top < bottom; top++, bottom--) {
      const a = top * stride;
      const b = bottom * stride;
      row.set(pixels.subarray(a, a + stride));
      pixels.copyWithin(a, b, b + stride);
      pixels.set(row, b);
    }
    return pixels;
  }

  /**
   * Frees what the renderer created. The context stays with its canvas, and
   * textures made by others on the same context are theirs to free.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    deleteProgram(gl, this.layers);
    this.painter.dispose();
    gl.deleteVertexArray(this.corners.vertexArray);
    gl.deleteBuffer(this.corners.buffer);
    deleteTarget(gl, this.scene);
  }

  /** Lets go of the pictures that are kept from the last frame. For when a texture they were drawn from was not what it should have been. */
  forget(): void {
    this.painter.forget();
  }

  /**
   * How many pictures (panels, flat groups) have been drawn since the renderer
   * was made, how often something was done to one or to a texture (a pattern,
   * effects, a blur), and what is held for them: the number of targets, their bytes,
   * and the longest side that any has had.
   */
  stats(): { pictures: number; treated: number; targets: number; targetBytes: number; largest: number } {
    return this.painter.stats();
  }

  private assertAlive(): void {
    if (this.disposed) throw new Error("this Renderer has been disposed");
  }
}
