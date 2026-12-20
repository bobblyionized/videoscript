// Worker side of the bench. Everything the real engine will do in a Worker is
// measured here: 2D rasterization, texture upload, compositing, encoding, readback.

import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from "mediabunny";

const W = 1080;
const H = 1920;
const FPS = 60;

type Op = (args: Record<string, unknown>) => Promise<{ result: unknown; transfer?: Transferable[] }>;

const VERT = `#version 300 es
in vec2 a;
out vec2 uv;
void main() { uv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG_PASS = `#version 300 es
precision highp float;
uniform sampler2D tex;
uniform float t;
in vec2 uv;
out vec4 o;
void main() { o = texture(tex, uv + vec2(sin(t + uv.y * 6.0), cos(t + uv.x * 6.0)) * 0.002); }`;

const FRAG_TAPS = `#version 300 es
precision highp float;
uniform sampler2D tex;
uniform float t;
in vec2 uv;
out vec4 o;
void main() {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + 0.5) / 12.0 - 0.5;
    acc += texture(tex, uv + vec2(k * 0.02, k * 0.01 * sin(t)));
  }
  o = acc / 12.0;
}`;

const FRAG_GEN = `#version 300 es
precision highp float;
uniform float t;
in vec2 uv;
out vec4 o;
void main() {
  float a = 0.5 + 0.5 * sin(uv.x * 20.0 + t * 3.0);
  float b = 0.5 + 0.5 * cos(uv.y * 14.0 - t * 2.0);
  float ring = smoothstep(0.02, 0.0, abs(length(uv - 0.5) - 0.2 - 0.1 * sin(t)));
  o = vec4(a, b, 0.5 + 0.5 * sin(t + uv.x * uv.y * 9.0), 1.0) * 0.8 + ring;
}`;

function makeGl(width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height);
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) throw new Error("no webgl2 in worker");
  return { canvas, gl };
}

function program(gl: WebGL2RenderingContext, frag: string): WebGLProgram {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader error");
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, "a");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link error");
  return p;
}

function quad(gl: WebGL2RenderingContext) {
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return vao;
}

function target(gl: WebGL2RenderingContext, width: number, height: number) {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fbo };
}

const capability: Op = async () => {
  const { canvas, gl } = makeGl(64, 64);
  let videoFrameFromCanvas = false;
  try {
    gl.clearColor(1, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const f = new VideoFrame(canvas, { timestamp: 0 });
    videoFrameFromCanvas = f.codedWidth === 64;
    f.close();
  } catch {
    videoFrameFromCanvas = false;
  }
  const canvas2d = !!new OffscreenCanvas(8, 8).getContext("2d");
  const fontsInWorker = typeof (self as unknown as { fonts?: unknown }).fonts === "object";
  const encode: Record<string, boolean> = {};
  for (const hw of ["prefer-hardware", "prefer-software", "no-preference"] as const) {
    try {
      const r = await VideoEncoder.isConfigSupported({
        codec: "avc1.64002a", width: W, height: H, bitrate: 12e6, framerate: FPS, hardwareAcceleration: hw,
      });
      encode[hw] = !!r.supported;
    } catch {
      encode[hw] = false;
    }
  }
  let mediabunnyAvc = false;
  try {
    mediabunnyAvc = await canEncodeVideo("avc", { width: W, height: H, bitrate: 12e6 });
  } catch {
    mediabunnyAvc = false;
  }
  return { result: { webgl2: true, videoFrameFromCanvas, canvas2d, fontsInWorker, encode, mediabunnyAvc } };
};

/** 100 mixed layers drawn with a 2D canvas, then uploaded as textures. */
const raster: Op = async () => {
  const { gl } = makeGl(64, 64);
  const layers: OffscreenCanvas[] = [];
  const t0 = performance.now();
  for (let i = 0; i < 100; i++) {
    const c = new OffscreenCanvas(512, 512);
    const ctx = c.getContext("2d")!;
    const kind = i % 4;
    if (kind === 0) {
      const g = ctx.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(1, "#8fa8ff");
      ctx.shadowColor = "rgba(0,0,0,0.25)";
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(56, 56, 400, 400, 48);
      ctx.fill();
    } else if (kind === 1) {
      ctx.strokeStyle = "#ff5b2e";
      ctx.lineWidth = 12;
      ctx.setLineDash([40, 18]);
      ctx.beginPath();
      ctx.ellipse(256, 256, 200, 140, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 2) {
      ctx.fillStyle = "#0d0d0e";
      ctx.font = "700 96px sans-serif";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText("Halo " + i, 256, 256);
    } else {
      ctx.fillStyle = "#7bd88f";
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 90 : 220;
        const a = (k / 10) * Math.PI * 2;
        ctx.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
    layers.push(c);
  }
  const rasterMs = performance.now() - t0;
  const t1 = performance.now();
  for (const c of layers) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }
  gl.finish();
  const uploadMs = performance.now() - t1;
  const big = new OffscreenCanvas(2048, 2048);
  const bctx = big.getContext("2d")!;
  const t2 = performance.now();
  bctx.fillStyle = "#0d0d0e";
  bctx.font = "900 420px sans-serif";
  bctx.fillText("HALO", 60, 1100);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, big);
  gl.finish();
  const bigMs = performance.now() - t2;
  return {
    result: {
      layers: 100,
      rasterMsPerLayer: +(rasterMs / 100).toFixed(3),
      uploadMsPerLayer: +(uploadMs / 100).toFixed(3),
      big2048Ms: +bigMs.toFixed(2),
    },
  };
};

/** Milliseconds per 1080x1920 frame for N full-screen passes, and for one 12-tap pass. */
const composite: Op = async () => {
  const { gl } = makeGl(W, H);
  const vao = quad(gl);
  const gen = program(gl, FRAG_GEN);
  const pass = program(gl, FRAG_PASS);
  const taps = program(gl, FRAG_TAPS);
  const a = target(gl, W, H);
  const b = target(gl, W, H);
  gl.viewport(0, 0, W, H);
  gl.bindVertexArray(vao);

  const onePixel = new Uint8Array(4);
  const run = (passes: number, prog: WebGLProgram) => {
    const frames = 40;
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.fbo);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, onePixel);
    const t0 = performance.now();
    for (let f = 0; f < frames; f++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fbo);
      gl.useProgram(gen);
      gl.uniform1f(gl.getUniformLocation(gen, "t"), f / 60);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      let src = a;
      let dst = b;
      gl.useProgram(prog);
      gl.uniform1f(gl.getUniformLocation(prog, "t"), f / 60);
      for (let p = 0; p < passes; p++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.bindTexture(gl.TEXTURE_2D, src.tex);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        [src, dst] = [dst, src];
      }
      // gl.finish() returns early on ANGLE, so read one pixel back: that blocks until the GPU is done.
      gl.bindFramebuffer(gl.FRAMEBUFFER, src.fbo);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, onePixel);
    }
    return +((performance.now() - t0) / frames).toFixed(3);
  };

  return { result: { msPerFrame: { passes1: run(1, pass), passes4: run(4, pass), passes8: run(8, pass), taps12: run(1, taps) } } };
};

/** Frames per second through the hardware or software H.264 encoder into MP4 segments. */
const encode: Op = async (args) => {
  const hw = String(args.hw ?? "no-preference") as "no-preference" | "prefer-hardware" | "prefer-software";
  const frames = Number(args.frames ?? 240);
  const segments = Number(args.segments ?? 1);
  const keep = !!args.keep;
  const { canvas, gl } = makeGl(W, H);
  const vao = quad(gl);
  const gen = program(gl, FRAG_GEN);
  gl.viewport(0, 0, W, H);
  gl.bindVertexArray(vao);
  gl.useProgram(gen);
  const ut = gl.getUniformLocation(gen, "t");
  const out: ArrayBuffer[] = [];
  let bytes = 0;
  const t0 = performance.now();
  for (let s = 0; s < segments; s++) {
    const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
    const source = new CanvasSource(canvas, { codec: "avc", bitrate: 12e6, keyFrameInterval: 2, hardwareAcceleration: hw });
    output.addVideoTrack(source, { frameRate: FPS });
    await output.start();
    for (let f = 0; f < frames; f++) {
      const n = s * frames + f;
      gl.uniform1f(ut, n / FPS);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      await source.add(f / FPS, 1 / FPS, f === 0 ? { keyFrame: true } : undefined);
    }
    source.close();
    await output.finalize();
    const buf = output.target.buffer!;
    bytes += buf.byteLength;
    if (keep) out.push(buf);
  }
  const seconds = (performance.now() - t0) / 1000;
  const total = frames * segments;
  return {
    result: { hw, frames: total, fps: +(total / seconds).toFixed(1), mbps: +((bytes * 8) / (total / FPS) / 1e6).toFixed(2), segments: out },
    transfer: out,
  };
};

/** Frames per second for reading 1080x1920 RGBA back to the CPU, synchronously and through a pixel pack buffer. */
const readback: Op = async () => {
  const { gl } = makeGl(W, H);
  const vao = quad(gl);
  const gen = program(gl, FRAG_GEN);
  gl.viewport(0, 0, W, H);
  gl.bindVertexArray(vao);
  gl.useProgram(gen);
  const ut = gl.getUniformLocation(gen, "t");
  const pixels = new Uint8Array(W * H * 4);
  const frames = 30;

  let t0 = performance.now();
  for (let f = 0; f < frames; f++) {
    gl.uniform1f(ut, f / FPS);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }
  const syncFps = +(frames / ((performance.now() - t0) / 1000)).toFixed(1);

  const pbo = gl.createBuffer()!;
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, pixels.byteLength, gl.STREAM_READ);
  t0 = performance.now();
  for (let f = 0; f < frames; f++) {
    gl.uniform1f(ut, f / FPS);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!;
    gl.flush();
    for (;;) {
      const r = gl.clientWaitSync(sync, 0, 0);
      if (r === gl.ALREADY_SIGNALED || r === gl.CONDITION_SATISFIED) break;
      if (r === gl.WAIT_FAILED) throw new Error("clientWaitSync failed");
      await new Promise((res) => setTimeout(res, 0));
    }
    gl.deleteSync(sync);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
  }
  const pboFps = +(frames / ((performance.now() - t0) / 1000)).toFixed(1);
  return { result: { syncFps, pboFps, megabytesPerFrame: +(pixels.byteLength / 1e6).toFixed(2) } };
};

const OPS: Record<string, Op> = { capability, raster, composite, encode, readback };

self.onmessage = async (e: MessageEvent<{ id: number; op: string; args?: Record<string, unknown> }>) => {
  const { id, op, args } = e.data;
  try {
    const fn = OPS[op];
    if (!fn) throw new Error(`unknown op ${op}`);
    const { result, transfer } = await fn(args ?? {});
    (self as unknown as Worker).postMessage({ id, ok: true, result }, transfer ?? []);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, ok: false, error: String((err as Error)?.message ?? err) });
  }
};
