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

/** The GPU behind a context, by its unmasked name where the browser gives it. */
export function gpuInfo(gl: WebGL2RenderingContext): GpuInfo {
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const text = (value: unknown): string => (typeof value === "string" ? value : "");
  const vendor = text(gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR)) || text(gl.getParameter(gl.VENDOR));
  const renderer = text(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) || text(gl.getParameter(gl.RENDERER));
  return { vendor, renderer, software: isSoftwareRenderer(renderer) };
}
