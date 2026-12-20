// Main-thread side of the bench. Every function returns plain JSON so the
// Playwright driver can read it with page.evaluate().

const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
let nextId = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

worker.onmessage = (e: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
  const p = pending.get(e.data.id);
  if (!p) return;
  pending.delete(e.data.id);
  if (e.data.ok) p.resolve(e.data.result);
  else p.reject(new Error(e.data.error));
};

function call<T>(op: string, args: Record<string, unknown> = {}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    worker.postMessage({ id, op, args });
  });
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function capability() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2");
  let renderer = "none";
  let vendor = "none";
  let floatTargets = false;
  if (gl) {
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    vendor = dbg ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)) : String(gl.getParameter(gl.VENDOR));
    floatTargets = !!gl.getExtension("EXT_color_buffer_float");
  }
  const software = /swiftshader|llvmpipe|software|basic render/i.test(renderer);
  let avcDecode = false;
  try {
    avcDecode = !!(await VideoDecoder.isConfigSupported({ codec: "avc1.640028" })).supported;
  } catch {
    avcDecode = false;
  }
  const inWorker = await call<Record<string, unknown>>("capability");
  return { userAgent: navigator.userAgent, webgl2: !!gl, renderer, vendor, software, floatTargets, avcDecode, worker: inWorker };
}

const api = {
  capability,
  raster: () => call("raster"),
  composite: () => call("composite"),
  readback: () => call("readback"),
  encode: (hw: string, frames: number) => call("encode", { hw, frames, segments: 1 }),
  encodeSegments: async (hw: string) => {
    const r = await call<{ segments: ArrayBuffer[]; fps: number }>("encode", { hw, frames: 120, segments: 3, keep: true });
    return { fps: r.fps, segments: r.segments.map(toBase64) };
  },
};

(window as unknown as { vsBench: typeof api }).vsBench = api;
