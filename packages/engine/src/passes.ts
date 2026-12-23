/**
 * Passes over finished pictures: a program that reads one or more of them and
 * writes another. The blur (blur.ts) and the effects (effects.ts) are made of
 * these.
 */
import { createProgram, deleteProgram, uniform, type Program } from "./gl/program.js";
import { createTexture, deleteTexture, type Target } from "./gl/targets.js";
import type { TargetPool } from "./pool.js";
import { QUAD_ATTRIBUTES, QUAD_VERT } from "./shaders/quad.vert.js";

/**
 * A picture on its way through the passes, or a table of colours that one of
 * them looks something up in. Where they lie is counted for all that belong to
 * one layer in the same texels, those of the texture that the layer is drawn from.
 */
export interface Stage {
  tex: WebGLTexture;
  /** How many texels it has each way. */
  width: number;
  height: number;
  /** Where its top left corner lies among the layer's texels. */
  x: number;
  y: number;
  /** How many of the layer's texels one of its own stands for, each way: more than 1 for one that was made smaller to be blurred. */
  step: number;
  /** For one that was drawn by the GPU, and has its bottom row first: the size of the whole texture, whose lower left corner it is. */
  drawn?: { width: number; height: number };
}

/** A stage in a target that was lent for it. */
export interface Lent extends Stage {
  target: Target;
}

/** What a pass can write to: a stage, or the canvas, which is `null`. */
export interface Onto {
  width: number;
  height: number;
  target: { framebuffer: WebGLFramebuffer | null };
}

/** What is told to a program besides what it reads: numbers, or several of them for a vector or an array. */
export type Numbers = Record<string, number | readonly number[]>;

/** So many rows of colours are kept. A gradient that moves makes a new one on every frame. */
const MOST_ROWS = 16;

export class Passes {
  private readonly programs = new Map<string, { program: Program; types: Map<string, number> }>();
  /** Whether a target can have half floats, for what is to be blurred without steps. */
  private readonly fine: boolean;
  /** How far apart the reads are that make a photograph calm on the storyboard, in pixels; 0 in a video. The pencil wants no pattern in what is soft (see `dithered`), and no more than it can draw. */
  calm = 0;
  private readonly rows = new Map<string, WebGLTexture>();

  /** Whoever draws has the unit square bound. */
  constructor(private readonly gl: WebGL2RenderingContext, private readonly pool: TargetPool) {
    this.fine = gl.getExtension("EXT_color_buffer_float") !== null || gl.getExtension("EXT_color_buffer_half_float") !== null;
  }

  /** A target for a picture with this place and this size. With `fine` it has more than eight bits to a channel, where there are any. */
  lend(place: { x: number; y: number; width: number; height: number; step?: number }, fine = false): Lent {
    const { x, y, width, height, step = 1 } = place;
    const target = this.pool.borrow(width, height, fine && this.fine);
    return { target, tex: target.texture, x, y, width, height, step, drawn: { width: target.width, height: target.height } };
  }
  /** One for a whole frame. It ends where the frame does, so that who reads past its edge finds the edge. */
  frame({ width, height }: { width: number; height: number }, fine = false): Lent {
    const target = this.pool.borrow(width, height, fine && this.fine, true);
    return { target, tex: target.texture, x: 0, y: 0, width, height, step: 1, drawn: { width, height } };
  }
  /** One with nothing on it. */
  clear(place: { x: number; y: number; width: number; height: number; step?: number }): Lent {
    const { gl } = this;
    const stage = this.lend(place);
    gl.bindFramebuffer(gl.FRAMEBUFFER, stage.target.framebuffer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return stage;
  }
  /**
   * 256 colours in a row, premultiplied, for a program to look something up in. `name` says which: `make` is only asked
   * for one that is not there from before.
   */
  row(name: string, make: () => Uint8Array): Stage {
    const { gl, rows } = this;
    gl.activeTexture(gl.TEXTURE0);
    const tex = rows.get(name) ?? createTexture(gl, 256, 1, make());
    // The one that nobody has asked for the longest comes first, and goes first.
    rows.delete(name);
    rows.set(name, tex);
    for (const [other, old] of rows) {
      if (rows.size <= MOST_ROWS) break;
      deleteTexture(gl, old);
      rows.delete(other);
    }
    return { tex, x: 0, y: 0, width: 256, height: 1, step: 1 };
  }
  giveBack(...stages: Lent[]): void {
    for (const { target } of stages) this.pool.giveBack(target);
  }

  /** Draws over all of a target with a program, which is made the first time it is needed. `read` names what it reads, as in `from(NAME)` of the shader. */
  draw(name: string, frag: string, onto: Onto, read: Record<string, Stage>, numbers: Numbers = {}): void {
    const { gl } = this;
    let entry = this.programs.get(name);
    if (entry === undefined) {
      const program = createProgram(gl, name, QUAD_VERT, frag, QUAD_ATTRIBUTES);
      const types = new Map<string, number>();
      for (let i = 0; i < (gl.getProgramParameter(program.handle, gl.ACTIVE_UNIFORMS) as number); i++) {
        const active = gl.getActiveUniform(program.handle, i);
        if (active) types.set(active.name.replace(/\[0\]$/, ""), active.type);
      }
      this.programs.set(name, (entry = { program, types }));
    }
    const { program, types } = entry;
    gl.bindFramebuffer(gl.FRAMEBUFFER, onto.target.framebuffer);
    gl.viewport(0, 0, onto.width, onto.height);
    // All of it, for the next pass may read past the end of what is drawn now, and nothing is there.
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.useProgram(program.handle);
    gl.uniform2f(uniform(program, "uSize"), onto.width, onto.height);
    gl.uniform4f(uniform(program, "uRect"), 0, 0, onto.width, onto.height);
    gl.uniform1i(uniform(program, "uEven"), this.calm > 0 ? 1 : 0);
    Object.entries(read).forEach(([input, stage], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, stage.tex);
      gl.uniform1i(uniform(program, `u${input}`), unit);
      const { width, height, drawn } = stage;
      if (drawn) gl.uniform4f(uniform(program, `u${input}At`), 1 / drawn.width, -1 / drawn.height, 0, height / drawn.height);
      else gl.uniform4f(uniform(program, `u${input}At`), 1 / width, 1 / height, 0, 0);
    });
    gl.activeTexture(gl.TEXTURE0);
    for (const [key, value] of Object.entries(numbers)) this.set(program, key, types.get(key), typeof value === "number" ? [value] : value);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private set(program: Program, name: string, type: number | undefined, values: readonly number[]): void {
    const { gl } = this;
    const at = uniform(program, name);
    const list = [...values];
    if (type === gl.INT || type === gl.BOOL) gl.uniform1iv(at, list);
    else if (type === gl.UNSIGNED_INT) gl.uniform1uiv(at, list);
    else if (type === gl.FLOAT) gl.uniform1fv(at, list);
    else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, list);
    else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, list);
    else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, list);
  }

  dispose(): void {
    for (const { program } of this.programs.values()) deleteProgram(this.gl, program);
    this.programs.clear();
    for (const row of this.rows.values()) deleteTexture(this.gl, row);
    this.rows.clear();
  }
}
