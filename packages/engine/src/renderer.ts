import type { BlendMode, DrawLayer, FinishDraw, FrameRecipe } from "@videoscript/lang";
import { createContext, gpuInfo, type Canvas, type GpuInfo } from "./gl/context.js";
import { createProgram, deleteProgram, uniform, type Program } from "./gl/program.js";
import { createTarget, deleteTarget, makeLevels, resizeTarget, type Target } from "./gl/targets.js";
import { MAX_BLUR_TAPS, filterReads, invert3, shiftHomography, tapBounds, tapHomographies } from "./math.js";
import { FINISH_FRAG } from "./shaders/finish.frag.js";
import { CALM_LAYER_FRAG, LAYER_FRAG } from "./shaders/layer.frag.js";
import { QUAD_ATTRIBUTES, QUAD_VERT } from "./shaders/quad.vert.js";

/**
 * The compositor: draws a `FrameRecipe` with WebGL2.
 *
 * The preview, the storyboard and the exporter all draw through this one class
 * with the same shaders; they differ only in the `Quality` they ask for.
 *
 * Raw WebGL calls live here and in `gl/`. What is drawn (the shader sources,
 * the order of the passes, the blend factors, the finish values) is plain
 * data, so another backend can draw the same thing.
 */

/** Part of every export segment's key. It lives in version.ts, which Node code can import without loading the renderer. */
export { ENGINE_VERSION } from "./version.js";

export interface Quality {
  /** Output pixels per frame pixel: the canvas is the frame size times this. */
  scale: number;
  /**
   * Samples across the shutter for motion blur: a layer that moves is drawn at
   * this many times between shutter open and close, averaged. 1 draws each
   * layer once, where it is at the frame. A whole number from 1 to
   * `MAX_BLUR_TAPS`; a larger one is that limit, a fraction counts down, and
   * anything that is no count is 1.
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
export const QUALITY_FINAL: Quality = Object.freeze({ scale: 1, blurTaps: 12, grain: true, look: "normal" });
/** The preview while playing or scrubbing. */
export const QUALITY_PLAY: Quality = Object.freeze({ scale: 0.5, blurTaps: 1, grain: false, look: "normal" });
/** Storyboard panels. */
export const QUALITY_BOARD: Quality = Object.freeze({ scale: 0.5, blurTaps: 1, grain: false, look: "sketch" });

/** A layer's content as a texture with premultiplied alpha, top row at v = 0. */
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
   * Whether the coarser levels of the texture have been made. The renderer
   * makes them, and notes it here, the first time a layer is squeezed so far
   * that it needs them, or is a picture on a storyboard: most layers never do,
   * and they take a third more memory. Who changes the texture's picture has to
   * clear this.
   */
  levels?: boolean;
  /** Whether it is a picture from a file: the storyboard draws those without their grain. */
  picture?: boolean;
}

/** The box of the layer a texture was made for, in layer pixels: the one it carries, else the one its size implies. */
export function textureBox(texture: LayerTexture): { width: number; height: number } {
  return texture.box ?? {
    width: (texture.width - 2 * texture.pad) / texture.scale,
    height: (texture.height - 2 * texture.pad) / texture.scale,
  };
}

/** Finds the texture for a layer of the recipe being drawn. `null`: the layer is skipped. */
export type TextureLookup = (layer: DrawLayer) => LayerTexture | null;

/**
 * The passes of one frame, in order. Layers are composited into the scene
 * target (RGBA8, premultiplied alpha, cleared to opaque black); the finish
 * pass then draws the scene target to the canvas.
 */
export const PASSES = [
  { name: "layers", into: "scene", vert: QUAD_VERT, frag: LAYER_FRAG },
  { name: "finish", into: "canvas", vert: QUAD_VERT, frag: FINISH_FRAG },
] as const;

type PassName = (typeof PASSES)[number]["name"];
type BlendFactor = "ONE" | "DST_COLOR" | "ONE_MINUS_SRC_ALPHA" | "ONE_MINUS_SRC_COLOR";

/**
 * Blend factors for the colour channels, as the names of GL constants:
 * result = source x first + destination x second. The source is premultiplied
 * and the destination opaque, so with layer colour s, coverage a and
 * destination d:
 *
 *   normal    s·a + d·(1 - a)
 *   add       s·a + d
 *   screen    s·a + d·(1 - s·a)      which is 1 - (1 - d)(1 - s) at full coverage
 *   multiply  s·a·d + d·(1 - a)      which is s·d at full coverage
 *
 * Destination alpha is never written: the frame stays opaque.
 */
export const BLEND_FACTORS: Record<BlendMode, readonly [source: BlendFactor, destination: BlendFactor]> = {
  normal: ["ONE", "ONE_MINUS_SRC_ALPHA"],
  add: ["ONE", "ONE"],
  screen: ["ONE", "ONE_MINUS_SRC_COLOR"],
  multiply: ["DST_COLOR", "ONE_MINUS_SRC_ALPHA"],
};

/** Exposure beyond this many stops either way changes nothing more: the picture is already white or black. */
const MAX_STOPS = 16;

const finite = (v: number, fallback: number): number => (Number.isFinite(v) ? v : fallback);
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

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

/** The finish pass's inputs: a recipe's finish values made safe to hand to a shader. */
export interface FinishUniforms {
  /** RGB split in output pixels. */
  split: number;
  /** Exposure as a multiplier. */
  gain: number;
  temperature: number;
  contrast: number;
  saturation: number;
  vignette: number;
  /** Flash colour, then its amount. */
  flash: [number, number, number, number];
  /** 0 when the quality has no grain. */
  grain: number;
  /** An unsigned 32-bit whole number. */
  seed: number;
}

/**
 * Turns a recipe's finish values into shader inputs. Every value is clamped to
 * the range the shader is written for, and one that is not a number falls back
 * to its neutral value, so a bad track can spoil a look but never a frame.
 *
 * `pxScale` is output pixels per frame pixel: lengths in the recipe are in
 * frame pixels.
 */
export function finishUniforms(finish: FinishDraw, quality: Quality, pxScale: number): FinishUniforms {
  const scale = Number.isFinite(pxScale) && pxScale > 0 ? pxScale : 1;
  return {
    split: finite(finish.rgbsplit, 0) * scale,
    gain: Math.pow(2, clamp(finite(finish.exposure, 0), -MAX_STOPS, MAX_STOPS)),
    temperature: clamp(finite(finish.temperature, 0), -1, 1),
    contrast: Math.max(0, finite(finish.contrast, 1)),
    saturation: Math.max(0, finite(finish.saturation, 1)),
    vignette: clamp(finite(finish.vignette, 0), 0, 1),
    flash: [
      clamp(finite(finish.flashColor[0], 1), 0, 1),
      clamp(finite(finish.flashColor[1], 1), 0, 1),
      clamp(finite(finish.flashColor[2], 1), 0, 1),
      clamp(finite(finish.flash, 0), 0, 1),
    ],
    grain: quality.grain ? clamp(finite(finish.grain, 0), 0, 1) : 0,
    seed: Math.round(finite(finish.seed, 0)) >>> 0,
  };
}

/**
 * Writes a 3x3 row-major matrix into `out` at `offset` as the nine floats
 * WebGL wants, column by column, scaled so its largest entry is 1. The map is
 * the same (the scale is positive, so the sign of the depth term is kept), and
 * the numbers stay inside what a 32-bit float in the shader can hold.
 */
function writeNormalized(out: Float32Array, offset: number, m: number[]): void {
  let largest = 0;
  for (const v of m) largest = Math.max(largest, Math.abs(v));
  const d = largest > 0 ? largest : 1;
  out[offset] = m[0]! / d;
  out[offset + 1] = m[3]! / d;
  out[offset + 2] = m[6]! / d;
  out[offset + 3] = m[1]! / d;
  out[offset + 4] = m[4]! / d;
  out[offset + 5] = m[7]! / d;
  out[offset + 6] = m[2]! / d;
  out[offset + 7] = m[5]! / d;
  out[offset + 8] = m[8]! / d;
}

/** A sketch line is a pixel thick for each time this many output pixels go into the width of the frame. */
const SKETCH_WIDTH = 270;
/** How far apart the reads are that take the grain out of a picture, in widths of a line. Five of them make a row. */
const CALM = 1.5;

/**
 * How thick the sketch's lines are, in output pixels, on a frame that many
 * pixels wide, and how far its edge filter reaches. Every panel is shown at
 * the same width, so a frame drawn larger needs thicker lines to look the same
 * there: a little over a pixel on a panel 320 px wide.
 */
export function sketchReach(width: number): number {
  return Number.isFinite(width) ? Math.max(1, Math.round(width / SKETCH_WIDTH)) : 1;
}

interface Size {
  width: number;
  height: number;
}

/**
 * The homography of a layer whose model does not hold its anchor (a text),
 * with the anchor applied: the layer's box, as its texture gives it, shifted
 * so that the anchor point lies where the model puts the box's corner.
 */
export function anchored(homography: number[], layer: DrawLayer, texture: LayerTexture): number[] {
  const box = textureBox(texture);
  return shiftHomography(homography, -layer.ax * box.width, -layer.ay * box.height);
}

/** One draw of pass 1. */
interface PlacedLayer {
  texture: LayerTexture;
  opacity: number;
  blend: BlendMode;
  /** x0, y0, x1, y1 in output pixels: the part of the output the draw covers. */
  rect: [number, number, number, number];
  /** How many times the layer is sampled across the shutter: 1 when it is not blurred. */
  taps: number;
  /** How many reads of the texture each of those samples takes along the way the layer is squeezed; 0 for a plain one. */
  reads: number;
  /** How far apart the reads are that the storyboard makes a picture calm with, in output pixels; 0 for every other layer. */
  calm: number;
  /** Output pixel to layer pixel for every tap: `taps` 3x3 matrices, each column by column, one after another. */
  inverses: Float32Array;
}

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  private readonly canvas: Canvas;
  private readonly gpu: GpuInfo;
  private readonly maxSize: number;
  private readonly programs: Record<PassName, Program>;
  /** Draws the pictures of a storyboard. Made when the first of them is: an export never needs it. */
  private calmLayers: Program | null = null;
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

    const programs = {} as Record<PassName, Program>;
    for (const pass of PASSES) programs[pass.name] = createProgram(gl, pass.name, pass.vert, pass.frag, QUAD_ATTRIBUTES);
    this.programs = programs;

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
   * `quality.scale`.
   *
   * Layers are drawn in the recipe's order (backdrops, then far to near). A
   * layer is skipped when it has no opacity, when `textures` has nothing for
   * it, or when its geometry is degenerate: scaled to nothing, edge-on, behind
   * the camera, off the frame, or not finite. A skipped layer leaves the frame
   * exactly as it was.
   *
   * With `quality.blurTaps` above 1, a layer that moves during the shutter
   * (by its own `open` and `close`, or by the camera's) is drawn blurred: it
   * is sampled at that many times between open and close and the samples are
   * averaged, in one draw over the bounds of all of them. A layer under a
   * moving camera blurs whether or not its own motion blur is on; a backdrop
   * never does. A layer that is still is drawn once, exactly as with one tap.
   * A layer that is degenerate at any time of the shutter, passes behind the
   * camera during it, or changes size out of all proportion is skipped
   * (`tapHomographies` has the rules).
   *
   * A text layer is placed by its anchor here: its matrices put the top left
   * corner of its box on its position, and the box, which the texture knows,
   * is then shifted by (-ax x width, -ay x height), the same for every tap.
   */
  render(recipe: FrameRecipe, textures: TextureLookup, quality: Quality): void {
    this.assertAlive();
    const gl = this.gl;
    const size = outputSize(recipe.width, recipe.height, quality.scale, this.maxSize);
    // Only when it changes: assigning a canvas size throws its contents away.
    if (this.canvas.width !== size.width) this.canvas.width = size.width;
    if (this.canvas.height !== size.height) this.canvas.height = size.height;
    resizeTarget(gl, this.scene, size.width, size.height);

    // Textures are looked up before anything is drawn. A lookup may rasterize
    // and upload, and is free to leave the context in whatever state it likes:
    // everything the draws depend on is set after it, here.
    const placed = this.placeLayers(recipe, textures, quality, size);
    gl.bindVertexArray(this.corners.vertexArray);
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DITHER);
    gl.colorMask(true, true, true, true);
    gl.viewport(0, 0, size.width, size.height);

    this.drawLayers(placed, size);
    this.drawFinish(recipe, quality, size);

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
    for (const program of Object.values(this.programs)) deleteProgram(gl, program);
    if (this.calmLayers) deleteProgram(gl, this.calmLayers);
    gl.deleteVertexArray(this.corners.vertexArray);
    gl.deleteBuffer(this.corners.buffer);
    deleteTarget(gl, this.scene);
  }

  private assertAlive(): void {
    if (this.disposed) throw new Error("this Renderer has been disposed");
  }

  /**
   * Works out what pass 1 will draw: for each layer that shows, its texture,
   * a rectangle of output pixels that covers it, and the way back from an
   * output pixel to a layer pixel for every tap of its motion blur. Layers
   * that draw nothing are left out, and a layer whose geometry already rules
   * it out is never looked up.
   */
  private placeLayers(recipe: FrameRecipe, textures: TextureLookup, quality: Quality, size: Size): PlacedLayer[] {
    const placed: PlacedLayer[] = [];
    for (const layer of recipe.layers) {
      const opacity = Math.min(1, layer.opacity);
      if (!(opacity > 0)) continue;
      // One homography for a layer that is still, for a backdrop, and at one tap; one for every tap otherwise.
      const homographies = tapHomographies(recipe, layer, quality.blurTaps, size);
      if (!homographies) continue;
      const texture = textures(layer);
      if (!texture) continue;
      // The anchor of a text is a shift within its own plane: the same shift at every tap.
      const cover = this.cover(layer.kind === "text" ? homographies.map((h) => anchored(h, layer, texture)) : homographies, texture, size);
      if (!cover) continue;
      const calm = quality.look === "sketch" && texture.picture === true ? CALM * sketchReach(size.width) : 0;
      if (calm > 0) this.level(texture);
      placed.push({ texture, opacity, blend: layer.blend, calm, ...cover });
    }
    return placed;
  }

  /**
   * The output rectangle a texture covers when it is drawn through each of
   * `homographies` (the union of what each covers), and the inverses of them
   * all; `null` when nothing of it shows, or when one of them has no inverse.
   *
   * The layer's box is taken from the texture, not from the recipe: the
   * texture is what is drawn, and for text only the rasterizer knows the box.
   */
  private cover(homographies: number[][], texture: LayerTexture, size: Size): Pick<PlacedLayer, "rect" | "taps" | "reads" | "inverses"> | null {
    if (!(texture.scale > 0) || !(texture.width > 0) || !(texture.height > 0) || !(texture.pad >= 0)) return null;
    // What the texture holds inside its margin, which is the layer's box rounded up to whole texels:
    // every texel that may have ink in it is covered.
    const boxWidth = (texture.width - 2 * texture.pad) / texture.scale;
    const boxHeight = (texture.height - 2 * texture.pad) / texture.scale;
    const bounds = tapBounds(homographies, boxWidth, boxHeight, size.width, size.height, texture.pad / texture.scale);
    if (!bounds) return null;
    const taps = Math.min(homographies.length, MAX_BLUR_TAPS);
    const inverses = new Float32Array(taps * 9);
    for (let i = 0; i < taps; i++) {
      const inverse = invert3(homographies[i]!);
      // One tap that cannot be mapped back spoils the average: the layer is left out whole.
      if (!inverse) return null;
      writeNormalized(inverses, i * 9, inverse);
    }
    const { reads, levels } = filterReads(homographies, boxWidth, boxHeight, texture.pad / texture.scale, texture.scale, size);
    if (levels) this.level(texture);
    // A pixel whose middle lies just outside a squeezed layer still covers a part of it.
    const spare = reads > 0 ? 1 : 0;
    return {
      rect: bounds === "full" ? [0, 0, size.width, size.height] : [
        Math.max(0, bounds.x0 - spare), Math.max(0, bounds.y0 - spare), Math.min(size.width, bounds.x1 + spare), Math.min(size.height, bounds.y1 + spare),
      ],
      taps,
      reads,
      inverses,
    };
  }

  /** Makes the coarser levels of a texture that has none yet. */
  private level(texture: LayerTexture): void {
    if (texture.levels) return;
    makeLevels(this.gl, texture.tex);
    texture.levels = true;
  }

  /** Pass 1: every placed layer, in order, into the scene target. */
  private drawLayers(placed: PlacedLayer[], size: Size): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.framebuffer);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    let program: Program | null = null;
    for (const { texture, opacity, blend, rect, taps, reads, calm, inverses } of placed) {
      const its = calm > 0 ? (this.calmLayers ??= createProgram(gl, "calm layers", QUAD_VERT, CALM_LAYER_FRAG, QUAD_ATTRIBUTES)) : this.programs.layers;
      if (its !== program) {
        program = its;
        gl.useProgram(program.handle);
        gl.uniform1i(uniform(program, "uTexture"), 0);
        gl.uniform2f(uniform(program, "uSize"), size.width, size.height);
      }
      const [source, destination] = BLEND_FACTORS[blend] ?? BLEND_FACTORS.normal;
      gl.blendFuncSeparate(gl[source], gl[destination], gl.ZERO, gl.ONE);
      gl.bindTexture(gl.TEXTURE_2D, texture.tex);
      // The first `taps` entries of the shader's array; it reads no further.
      gl.uniformMatrix3fv(uniform(program, "uInverse"), false, inverses);
      gl.uniform1i(uniform(program, "uTaps"), taps);
      gl.uniform1i(uniform(program, "uReads"), reads);
      gl.uniform1f(uniform(program, "uCalm"), calm);
      gl.uniform4f(
        uniform(program, "uTexel"),
        texture.scale / texture.width, texture.scale / texture.height, texture.pad / texture.width, texture.pad / texture.height,
      );
      gl.uniform4f(uniform(program, "uRect"), rect[0], rect[1], rect[2], rect[3]);
      gl.uniform1f(uniform(program, "uOpacity"), opacity);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
  }

  /** Pass 2: the scene target through the finish shader onto the canvas. */
  private drawFinish(recipe: FrameRecipe, quality: Quality, size: Size): void {
    const gl = this.gl;
    const program = this.programs.finish;
    const u = finishUniforms(recipe.finish, quality, size.width / recipe.width);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(program.handle);
    gl.bindTexture(gl.TEXTURE_2D, this.scene.texture);
    gl.uniform1i(uniform(program, "uScene"), 0);
    gl.uniform2f(uniform(program, "uSize"), size.width, size.height);
    gl.uniform4f(uniform(program, "uRect"), 0, 0, size.width, size.height);
    gl.uniform1f(uniform(program, "uSplit"), u.split);
    gl.uniform1f(uniform(program, "uGain"), u.gain);
    gl.uniform1f(uniform(program, "uTemperature"), u.temperature);
    gl.uniform1f(uniform(program, "uContrast"), u.contrast);
    gl.uniform1f(uniform(program, "uSaturation"), u.saturation);
    gl.uniform1f(uniform(program, "uVignette"), u.vignette);
    gl.uniform4f(uniform(program, "uFlash"), u.flash[0], u.flash[1], u.flash[2], u.flash[3]);
    gl.uniform1f(uniform(program, "uGrain"), u.grain);
    gl.uniform1ui(uniform(program, "uSeed"), u.seed);
    gl.uniform1i(uniform(program, "uSketch"), quality.look === "sketch" ? sketchReach(size.width) : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
