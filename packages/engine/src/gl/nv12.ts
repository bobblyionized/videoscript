import { COVER_VERT, NV12_FRAG } from "../shaders/nv12.frag.js";
import { createProgram, deleteProgram, uniform, type Program } from "./program.js";
import { createTarget, deleteTarget, type Target } from "./targets.js";

/** What `Nv12Reader` gives, in the words of a `VideoFrame`: BT.709 in video range. */
export const NV12_COLOUR: Readonly<VideoColorSpaceInit> = Object.freeze({ primaries: "bt709", transfer: "bt709", matrix: "bt709", fullRange: false });

/**
 * A copy of what `Nv12Reader` gives without what it leaves between the rows:
 * the frame as a file of raw video has it, `width * height * 1.5` bytes.
 */
export function packedNv12(bytes: Uint8Array, stride: number, width: number, height: number): ArrayBuffer {
  const rows = height * 1.5;
  const packed = new Uint8Array(width * rows);
  if (stride === width) packed.set(bytes.subarray(0, packed.length));
  else for (let row = 0; row < rows; row++) packed.set(bytes.subarray(row * stride, row * stride + width), row * width);
  return packed.buffer;
}

/**
 * Reads frames off a canvas as a video encoder takes them: NV12, BT.709, video
 * range (`shaders/nv12.frag.ts` has the sums).
 *
 * A browser would do this by itself when handed the canvas, but not in one way:
 * which matrix, which range and how it rounds depend on the encoder it picks
 * and on the GPU's driver. Done here it is the same everywhere. It is also
 * faster: less than half the bytes come off the GPU, and the encoder has
 * nothing left to convert.
 *
 * It works on the context of the renderer that draws the canvas and leaves
 * nothing bound.
 */
export class Nv12Reader {
  /** Bytes from one row to the next, in both planes: the width, rounded up to a multiple of four. */
  readonly stride: number;
  private readonly program: Program;
  /** The canvas's picture, as a texture. */
  private readonly frame: Target;
  private readonly packed: Target;
  private readonly bytes: Uint8Array;

  /** For a canvas of this size, which must be even both ways. */
  constructor(private readonly gl: WebGL2RenderingContext, private readonly width: number, private readonly height: number) {
    this.stride = Math.ceil(width / 4) * 4;
    this.program = createProgram(gl, "nv12", COVER_VERT, NV12_FRAG, []);
    this.frame = createTarget(gl, width, height);
    this.packed = createTarget(gl, this.stride / 4, height * 1.5);
    this.bytes = new Uint8Array(this.stride * height * 1.5);
  }

  /** The planes of what `read` gives, as a `VideoFrame` wants them: luma, then chroma. */
  get layout(): PlaneLayout[] {
    return [{ offset: 0, stride: this.stride }, { offset: this.stride * this.height, stride: this.stride }];
  }

  /**
   * The canvas's picture. Call it in the same task as the draw: afterwards the
   * canvas may have been cleared. It waits for the GPU to finish the frame.
   *
   * The bytes are the reader's own, and the next call writes over them.
   */
  read(): Uint8Array {
    const { gl, width, height, frame, packed, program } = this;
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame.framebuffer);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    gl.bindFramebuffer(gl.FRAMEBUFFER, packed.framebuffer);
    gl.viewport(0, 0, packed.width, packed.height);
    gl.useProgram(program.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, frame.texture);
    gl.uniform1i(uniform(program, "uFrame"), 0);
    gl.uniform2i(uniform(program, "uSize"), width, height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.PACK_ROW_LENGTH, 0);
    gl.pixelStorei(gl.PACK_SKIP_ROWS, 0);
    gl.pixelStorei(gl.PACK_SKIP_PIXELS, 0);
    gl.readPixels(0, 0, packed.width, packed.height, gl.RGBA, gl.UNSIGNED_BYTE, this.bytes);

    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.bytes;
  }

  dispose(): void {
    deleteProgram(this.gl, this.program);
    deleteTarget(this.gl, this.frame);
    deleteTarget(this.gl, this.packed);
  }
}
