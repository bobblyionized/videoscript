import type { Page } from "@playwright/test";
import { patternUniforms, type PatternKind } from "../../packages/engine/dist/patterns.js";
import { COVER_VERT } from "../../packages/engine/dist/shaders/nv12.frag.js";
import { PATTERN_FRAG } from "../../packages/engine/dist/shaders/patterns.frag.js";

/** One pattern on a page, by the engine's program and by a 2D canvas. */

export type Color = [number, number, number, number];
export interface Look {
  w?: number;
  h?: number;
  /** How many of the layer's pixels one of the picture's is wide: 0.25 is a zoom of 400%. */
  pixel?: number;
  colors?: Color[];
  /** The alpha of the shape that is filled, one value for every pixel, or one for all. */
  mask?: number[];
}
export interface Pixels {
  w: number;
  h: number;
  bytes: Uint8Array;
}

export const RED: Color = [255, 0, 0, 255];
export const BLUE: Color = [0, 0, 255, 255];
export const BLACK: Color = [0, 0, 0, 1];
export const WHITE: Color = [1, 1, 1, 1];

const unpack = (w: number, h: number, base64: string): Pixels => ({ w, h, bytes: new Uint8Array(Buffer.from(base64, "base64")) });
export const at = ({ w, bytes }: Pixels, x: number, y: number): number[] => [...bytes.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)];

/** Draws a pattern over a box of `w` by `h` of the picture's pixels. */
export async function draw(page: Page, kind: PatternKind, values: Record<string, number>, { w = 200, h = 200, pixel = 1, colors = [[1, 0, 0, 1], [0, 0, 1, 1]], mask = [255] }: Look = {}): Promise<Pixels> {
  const box = { x: 0, y: 0, w: w * pixel, h: h * pixel };
  const { kind: number, colors: both, values: sent, from, seed } = patternUniforms({ kind, colors, values }, box, { x: 0, y: 0, pixel });
  const base64 = await page.evaluate(({ frag, vert, w, h, pixel, number, both, sent, from, seed, mask }) => {
    const store = window as unknown as { patternGl?: WebGL2RenderingContext; patternProgram?: WebGLProgram };
    const gl = (store.patternGl ??= new OffscreenCanvas(1, 1).getContext("webgl2")!);
    if (!store.patternProgram) {
      const program = gl.createProgram()!;
      for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "no log");
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "no log");
      store.patternProgram = program;
    }
    const program = store.patternProgram;
    const texture = (tw: number, th: number, bytes: Uint8Array | null): WebGLTexture => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      return t;
    };
    const target = texture(w, h, null);
    const alpha = Uint8Array.from(mask.flatMap((a) => [0, 0, 0, a]));
    const shape = mask.length === 1 ? texture(1, 1, alpha) : texture(w, h, alpha);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.viewport(0, 0, w, h);
    gl.useProgram(program);
    const place = (name: string) => gl.getUniformLocation(program, name);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shape);
    gl.uniform1i(place("uMask"), 0);
    gl.uniform1i(place("uKind"), number);
    gl.uniform2f(place("uFrom"), from[0], from[1]);
    gl.uniform1f(place("uPixel"), pixel);
    gl.uniform1fv(place("uValues"), sent);
    gl.uniform4fv(place("uColors"), both);
    gl.uniform1ui(place("uSeed"), seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const bytes = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    const trouble = gl.getError();
    for (const t of [target, shape]) gl.deleteTexture(t);
    gl.deleteFramebuffer(frame);
    if (trouble) throw new Error(`WebGL error ${trouble}`);
    let text = "";
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }, { frag: PATTERN_FRAG, vert: COVER_VERT, w, h, pixel, number, both: [...both], sent: [...sent], from, seed, mask });
  return unpack(w, h, base64);
}

/** The same with a 2D canvas: white marks on black, from bars, circles, wedges and squares. */
export async function byCanvas(page: Page, kind: PatternKind, v: Record<string, number>, { w = 200, h = 200, pixel = 1 }: Look = {}): Promise<Pixels> {
  const base64 = await page.evaluate(({ kind, v, w, h, pixel }) => {
    const c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "white";
    c.scale(1 / pixel, 1 / pixel);
    const [W, H] = [w * pixel, h * pixel];
    c.translate((v.x ?? 0.5) * W, (v.y ?? 0.5) * H);
    const far = Math.hypot(W, H) * 1.5;
    const shapes = new Path2D();
    const gap = v.gap!;
    /** A circle from many short lines. The canvas's own arcs are up to a quarter of a pixel off. */
    const round = (x: number, y: number, r: number, way: 1 | -1): void => {
      const n = Math.max(24, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.5, (0.004 * pixel) / r))));
      for (let i = 0; i < n; i++) shapes[i === 0 ? "moveTo" : "lineTo"](x + r * Math.cos((way * i * 2 * Math.PI) / n), y + r * Math.sin((way * i * 2 * Math.PI) / n));
      shapes.closePath();
    };
    if (kind === "stripes") {
      c.rotate((v.angle! * Math.PI) / 180);
      for (let k = -Math.ceil(far / gap); k * gap < far; k++) shapes.rect((k + (v.phase ?? 0) - v.width! / 2) * gap, -far, v.width! * gap, 2 * far);
    } else if (kind === "rings") {
      for (let k = -5; k * gap < far; k++) {
        const [inner, outer] = [k + 1 - v.width! + (v.phase ?? 0), k + 1 + (v.phase ?? 0)].map((r) => Math.max(0, r * gap)) as [number, number];
        if (outer <= 0) continue;
        round(0, 0, outer, 1);
        if (inner > 0) round(0, 0, inner, -1);
      }
    } else if (kind === "burst") {
      c.rotate((v.turn! * Math.PI) / 180);
      for (let k = 0; k < v.rays!; k++) {
        const [a, b] = [-0.25, 0.25].map((d) => ((k + d) * 2 * Math.PI) / v.rays!) as [number, number];
        shapes.moveTo(0, 0);
        shapes.lineTo(far * Math.cos(a), far * Math.sin(a));
        shapes.lineTo(far * Math.cos(b), far * Math.sin(b));
        shapes.closePath();
      }
    } else if (kind === "dots") {
      const turn = (v.angle! * Math.PI) / 180;
      const n = Math.ceil(far / gap);
      for (let i = -n; i <= n; i++) {
        for (let j = -n; j <= n; j++) {
          const [x, y] = [(i * Math.cos(turn) - j * Math.sin(turn)) * gap, (i * Math.sin(turn) + j * Math.cos(turn)) * gap];
          const r = 0.5 * v.size! * gap * (1 - v.fade! * (1 - Math.min(1, Math.max(0, y / H + 0.5))));
          if (r > 0) round(x, y, r, 1);
        }
      }
    } else if (kind === "grid") {
      for (let k = -Math.ceil(far / gap); k * gap < far; k++) {
        shapes.rect((k + 0.5) * gap - v.width! / 2, -far, v.width!, 2 * far);
        shapes.rect(-far, (k + 0.5) * gap - v.width! / 2, 2 * far, v.width!);
      }
    } else {
      const n = Math.ceil(far / v.size!);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if ((i + j) % 2 !== 0) shapes.rect((i - 0.5) * v.size!, (j - 0.5) * v.size!, v.size!, v.size!);
    }
    c.fill(shapes, "nonzero");
    const bytes = c.getImageData(0, 0, w, h).data;
    let text = "";
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }, { kind, v, w, h, pixel });
  return unpack(w, h, base64);
}
