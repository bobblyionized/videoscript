/** A canvas the engine can draw on: one in a Worker, or one in the page. */
export type Canvas = OffscreenCanvas | HTMLCanvasElement;

export interface GpuInfo {
  vendor: string;
  renderer: string;
  /** True when the renderer is a CPU rasterizer, which is far too slow to export with. */
  software: boolean;
}

/**
 * Names of CPU rasterizers: SwiftShader (Chromium's fallback), llvmpipe (Mesa),
 * anything calling itself "Software", and the Microsoft Basic Render Driver
 * (WARP), which is what Windows falls back to without a working GPU driver.
 */
const SOFTWARE = /swiftshader|llvmpipe|software|basic render driver/i;

export function isSoftwareRenderer(renderer: string): boolean {
  return SOFTWARE.test(renderer);
}

/**
 * Opens a WebGL2 context for compositing.
 *
 * The canvas is opaque (the frame is always filled), and has no depth buffer
 * and no multisampling: layers are flat, drawn far to near, and antialiased by
 * their own textures.
 */
export function createContext(canvas: Canvas): WebGL2RenderingContext {
  const attributes: WebGLContextAttributes = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  };
  // Both canvas types take the same arguments; the union only confuses the overloads.
  const gl = (canvas as HTMLCanvasElement).getContext("webgl2", attributes);
  if (!gl) throw new Error("WebGL2 is not available on this canvas");
  return gl;
}

/** `gl.OUT_OF_MEMORY` and the other errors a context can have, by the names WebGL gives them. `CONTEXT_LOST_WEBGL` is not among them: that is asked for apart. */
const OUT_OF_MEMORY = 0x0505;
const GL_ERRORS: Record<number, string> = { 0x0500: "INVALID_ENUM", 0x0501: "INVALID_VALUE", 0x0502: "INVALID_OPERATION", 0x0506: "INVALID_FRAMEBUFFER_OPERATION" };
const CONTEXT_LOST = 0x9242;

/**
 * What has gone wrong on a context since this was last asked, in words that
 * finish a sentence; null when nothing has.
 *
 * WebGL never throws. A call that fails does nothing: a texture stays empty, a
 * layer is not drawn, and the picture is wrong without a word. Whoever keeps a
 * picture has to ask, and once per picture is enough. Asking waits for the GPU,
 * so do it where that is done anyway.
 */
export function gpuProblem(gl: Pick<WebGL2RenderingContext, "getError">): string | null {
  let first = 0;
  // Every kind of error is kept once until it is asked for. There are fewer kinds than this.
  for (let i = 0; i < 8; i++) {
    const error = gl.getError();
    if (error === 0 || error === CONTEXT_LOST) break;
    if (error === OUT_OF_MEMORY) first = error;
    first ||= error;
  }
  if (first === 0) return null;
  return first === OUT_OF_MEMORY ? "ran out of graphics memory" : `refused to draw something (${GL_ERRORS[first] ?? `error ${first}`})`;
}

/** The GPU behind a context, by its unmasked name where the browser gives it. */
export function gpuInfo(gl: WebGL2RenderingContext): GpuInfo {
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const text = (value: unknown): string => (typeof value === "string" ? value : "");
  const vendor = text(gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR)) || text(gl.getParameter(gl.VENDOR));
  const renderer = text(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) || text(gl.getParameter(gl.RENDERER));
  return { vendor, renderer, software: isSoftwareRenderer(renderer) };
}
