// The page the tests of single passes drive: a picture drawn on a 2D canvas is
// put through the engine's effects or its transitions, without a layer or a
// frame around it. It exposes two functions on `window`:
//
//   vsTreat(job)       draw something, do effects to it one after the other, return what comes out, packed
//   vsPattern(job)     fill a mask with a pattern and return what comes out, packed
//   vsBetween(job)     draw two frames and return what a transition makes of them, for as many of its moments as are asked for
//
// What is to be drawn is given as the body of a function of a 2D context `c`
// and the size `w` and `h`. With `times` a job is also drawn so many times over
// to find how long it takes.

import type { RGBA, TransitionDraw } from "@videoscript/lang";
import { createContext } from "../src/gl/context.js";
import { createTexture, deleteTexture } from "../src/gl/targets.js";
import { Passes, type Lent, type Stage } from "../src/passes.js";
import { drawPattern, type PatternPaint } from "../src/patterns.js";
import { TargetPool } from "../src/pool.js";
import { TRANSITIONS } from "../src/transitions.js";
import { TREATMENTS, type Asked, type TreatmentKind } from "../src/treatments.js";

/** Something to be drawn and treated. */
export interface TreatJob {
  /** The size of the layer, in its own pixels. */
  w: number;
  h: number;
  paint: string;
  effects: (Asked & { kind: TreatmentKind })[];
  /** Texels to a pixel. */
  scale?: number;
  /** How far past its box it is drawn, in the layer's pixels. */
  past?: number;
  /** The part that is drawn, in the layer's texels from the corner of its box; all of it when left out. */
  part?: [x0: number, y0: number, x1: number, y1: number];
  times?: number;
}

/** A pattern on a picture of `w` by `h`, and how much of each pixel of that is filled, 0 to 255: one number for all, or one for each. */
export interface PatternJob {
  w: number;
  h: number;
  /** Pixels of the picture to one of the layer. */
  scale: number;
  paint: PatternPaint;
  mask: number[];
  stroke: { color: RGBA; mask: number[]; under: boolean } | null;
  times?: number;
}

/** Two frames, and the moments of what is between them. */
export interface BetweenJob {
  w: number;
  h: number;
  old: string;
  next: string;
  draws: TransitionDraw[];
  scale?: number;
  times?: number;
}

/** What came out: its RGBA bytes, top row first, in base64, and the milliseconds that one took when `times` asked for them. */
export interface PassPicture {
  w: number;
  h: number;
  base64: string;
  ms: number;
}

declare global {
  interface Window {
    vsPassesReady?: boolean;
    vsTreat(job: TreatJob): PassPicture;
    vsPattern(job: PatternJob): PassPicture;
    vsBetween(job: BetweenJob): PassPicture[];
  }
}

/** The clear texels around a layer's texture, as the rasterizer leaves them. */
const PAD = 2;
/** What comes out of an effect that is followed by another is drawn this far past the layer, so that nothing is missing. */
const ROOM = 200;

const gl = createContext(new OffscreenCanvas(1, 1));
gl.bindVertexArray(gl.createVertexArray());
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const pool = new TargetPool(gl);
const passes = new Passes(gl, pool);

function painted(width: number, height: number, paint: string, w: number, h: number, ready: (c: OffscreenCanvasRenderingContext2D) => void = () => {}): WebGLTexture {
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext("2d")!;
  ready(c);
  new Function("c", "w", "h", paint)(c, w, h);
  return createTexture(gl, width, height, canvas);
}

/** What is on a target, top row first. */
function packed({ target, width, height }: Lent, ms: number): PassPicture {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
  const bytes = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
  let text = "";
  const row = width * 4;
  for (let y = height - 1; y >= 0; y--) for (let x = 0; x < row; x += 8192) text += String.fromCharCode(...bytes.subarray(y * row + x, y * row + Math.min(row, x + 8192)));
  return { w: width, h: height, base64: btoa(text), ms };
}

/** The milliseconds that drawing it once takes: the best of three rounds of so many, after a third as many to get going. */
function timed(times: number, once: () => Lent): number {
  if (!(times > 0)) return 0;
  const one = new Uint8Array(4);
  const run = (n: number): number => {
    const began = performance.now();
    for (let i = 0; i < n; i++) {
      const drawn = once();
      passes.giveBack(drawn);
      if (i < n - 1) continue;
      // Only a read waits for the GPU.
      gl.bindFramebuffer(gl.FRAMEBUFFER, drawn.target.framebuffer);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    }
    return (performance.now() - began) / n;
  };
  run(Math.ceil(times / 3));
  return Math.min(run(times), run(times), run(times));
}

function done(...textures: WebGLTexture[]): void {
  pool.tick();
  for (const texture of textures) deleteTexture(gl, texture);
  const trouble = gl.getError();
  if (trouble) throw new Error(`WebGL error ${trouble}`);
}

window.vsTreat = ({ w, h, paint, effects, scale = 1, past = 0, part, times = 0 }) => {
  const [width, height] = [Math.ceil(w * scale) + 2 * PAD, Math.ceil(h * scale) + 2 * PAD];
  const tex = painted(width, height, paint, w, h, (c) => {
    c.translate(PAD, PAD);
    c.scale(scale, scale);
  });
  const box = { x0: PAD, y0: PAD, x1: PAD + w * scale, y1: PAD + h * scale };
  const far = Math.round(past * scale);
  const place = part ? { x: PAD + part[0], y: PAD + part[1], width: part[2] - part[0], height: part[3] - part[1] }
    : { x: PAD - far, y: PAD - far, width: Math.ceil(w * scale) + 2 * far, height: Math.ceil(h * scale) + 2 * far };
  // An effect that does nothing, for a picture of what is there before one does something.
  const list = effects.length > 0 ? effects : [{ kind: "invert" as const, values: [0], colors: [], seed: 0 }];
  const once = (): Lent => {
    let source: Stage = { tex, width, height, x: 0, y: 0, step: 1 };
    let lent: Lent | null = null;
    list.forEach((effect, i) => {
      // What is only a part in the end needs all of what comes before.
      const onto = passes.lend(i === list.length - 1 ? place : { x: PAD - ROOM, y: PAD - ROOM, width: width + 2 * ROOM, height: height + 2 * ROOM });
      TREATMENTS[effect.kind](passes, effect, { source, onto, scale, box });
      if (lent) passes.giveBack(lent);
      source = lent = onto;
    });
    return lent!;
  };
  const ms = timed(times, once);
  const drawn = once();
  const out = packed(drawn, ms);
  passes.giveBack(drawn);
  done(tex);
  return out;
};

window.vsPattern = ({ w, h, scale, paint, mask, stroke, times = 0 }) => {
  const every = (all: number[], i: number): number => all[Math.min(i, all.length - 1)]!;
  const one = mask.length === 1 && (stroke?.mask.length ?? 1) === 1;
  const size = one ? { width: 1, height: 1 } : { width: w, height: h };
  const tex = createTexture(gl, size.width, size.height, Uint8Array.from({ length: size.width * size.height * 4 }, (_, i) => (i % 4 === 0 ? every(mask, i >> 2) : i % 4 === 1 && stroke ? every(stroke.mask, i >> 2) : 0)));
  const source: Stage = { tex, x: 0, y: 0, width: w, height: h, step: 1 };
  const once = (): Lent => {
    const onto = passes.lend({ x: 0, y: 0, width: w, height: h });
    drawPattern(passes, { paint, over: { x: 0, y: 0, w: w / scale, h: h / scale }, stroke: stroke?.color ?? null, strokeUnder: stroke?.under ?? false }, { source, onto, scale, box: { x0: 0, y0: 0, x1: w, y1: h } }, 1);
    return onto;
  };
  const ms = timed(times, once);
  const drawn = once();
  const out = packed(drawn, ms);
  passes.giveBack(drawn);
  done(tex);
  return out;
};

window.vsBetween = ({ w, h, old, next, draws, scale = 1, times = 0 }) => {
  const place = { x: 0, y: 0, width: w, height: h };
  const textures = [painted(w, h, old, w, h), painted(w, h, next, w, h)] as const;
  const [a, b] = textures.map((tex): Stage => ({ tex, ...place, step: 1 })) as [Stage, Stage];
  const out = draws.map((draw) => {
    const once = (): Lent => {
      const onto = passes.lend(place);
      TRANSITIONS[draw.kind](passes, draw, { old: a, next: b, onto, scale });
      return onto;
    };
    const ms = timed(times, once);
    const drawn = once();
    const picture = packed(drawn, ms);
    passes.giveBack(drawn);
    return picture;
  });
  done(...textures);
  return out;
};
window.vsPassesReady = true;
