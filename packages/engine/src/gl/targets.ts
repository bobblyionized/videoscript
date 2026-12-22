/** A texture the engine can render into. */
export interface Target {
  framebuffer: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
  /** Half floats, not bytes. */
  fine: boolean;
}

/** Whatever `texImage2D` accepts as a picture: a canvas, a bitmap, a video frame. */
export type TextureSource = TexImageSource;

/**
 * Creates a texture with linear filtering that clamps at its edges: of bytes,
 * or for storage alone with `fine` of half floats.
 *
 * `pixels` is tightly packed RGBA, top row first, with premultiplied alpha, or
 * a picture source of the same size (drawn premultiplied, as a 2D canvas is),
 * or `null` for storage alone. Row 0 of the data lands at texture coordinate
 * 0, so the top of a layer is at v = 0.
 *
 * Leaves the texture bound to the active unit.
 */
export function createTexture(gl: WebGL2RenderingContext, width: number, height: number, pixels: Uint8Array | TextureSource | null, fine = false): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error("could not create a texture (is the WebGL context lost?)");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  // These are context-wide and another user of the context may have changed them.
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  if (pixels === null && fine) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else if (pixels === null || pixels instanceof Uint8Array) {
    // Bytes are stored as given: they are premultiplied already.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  } else {
    // A picture source is asked for premultiplied: for a 2D canvas that is its own storage, copied as it is.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

/**
 * Makes the coarser levels of a texture from its picture, each half as large
 * as the one before, and lets the shader read between them. A read that asks
 * for the first level finds what it found before.
 *
 * Leaves the texture bound to the active unit.
 */
export function makeLevels(gl: WebGL2RenderingContext, texture: WebGLTexture): void {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}

/**
 * Has a texture read as a new one is, whatever `makeLevels` has set. A graphics
 * card may round what it reads between two levels otherwise than within one,
 * also where all of it comes from the first.
 *
 * Leaves the texture bound to the active unit.
 */
export function forgetLevels(gl: WebGL2RenderingContext, texture: WebGLTexture): void {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
}

/** Frees a texture made by `createTexture`. */
export function deleteTexture(gl: WebGL2RenderingContext, texture: WebGLTexture): void {
  gl.deleteTexture(texture);
}

function attach(gl: WebGL2RenderingContext, target: Target): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`render target ${target.width}x${target.height} is incomplete (status 0x${status.toString(16)})`);
  }
}

/** Creates a render target of bytes, or with `fine` of half floats, which takes twice the memory. Leaves the default framebuffer bound. */
export function createTarget(gl: WebGL2RenderingContext, width: number, height: number, fine = false): Target {
  const framebuffer = gl.createFramebuffer();
  if (!framebuffer) throw new Error("could not create a framebuffer (is the WebGL context lost?)");
  const target: Target = { framebuffer, texture: createTexture(gl, width, height, null, fine), width, height, fine };
  attach(gl, target);
  return target;
}

/** Gives a target a new size, discarding its contents. Does nothing when the size is unchanged. */
export function resizeTarget(gl: WebGL2RenderingContext, target: Target, width: number, height: number): void {
  if (target.width === width && target.height === height) return;
  deleteTexture(gl, target.texture);
  target.texture = createTexture(gl, width, height, null, target.fine);
  target.width = width;
  target.height = height;
  attach(gl, target);
}

export function deleteTarget(gl: WebGL2RenderingContext, target: Target): void {
  gl.deleteFramebuffer(target.framebuffer);
  deleteTexture(gl, target.texture);
}
