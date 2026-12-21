/**
 * The one vertex shader: a rectangle given in output pixels.
 *
 * `aCorner` walks the unit square. `uRect` is `(x0, y0, x1, y1)` in output
 * pixels with the origin at the top left, and `uSize` the size of the target.
 * A layer covers its on-screen bounds with it; the finish pass covers the
 * whole target.
 */
export const QUAD_VERT = `#version 300 es
in vec2 aCorner;
uniform vec4 uRect;
uniform vec2 uSize;
void main() {
  vec2 px = mix(uRect.xy, uRect.zw, aCorner);
  vec2 ndc = px / uSize * 2.0 - 1.0;
  // Output pixels run down from the top; clip space runs up from the bottom.
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}
`;

/** Attribute names in location order, shared by every program that uses this shader. */
export const QUAD_ATTRIBUTES = ["aCorner"];
