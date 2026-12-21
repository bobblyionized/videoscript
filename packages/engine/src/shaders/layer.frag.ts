/**
 * Draws one layer.
 *
 * Each output pixel is sent back through the inverse of the layer's homography
 * to the point of the layer it shows. `uInverse` is that inverse (output pixel
 * to layer pixel, homogeneous). Its third component is 1 / depth, so a pixel
 * whose point lies behind the camera has it negative and is dropped: this is
 * what cuts a layer that passes through the plane of the camera.
 *
 * `uTexel` turns a layer pixel into a texture coordinate: `uv = p * xy + zw`
 * (the texture's scale and its transparent margin, both over its size).
 *
 * The texture holds premultiplied alpha, so opacity multiplies all four
 * channels. Every test is written so that a NaN fails it and the pixel is
 * dropped rather than drawn.
 */
export const LAYER_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform mat3 uInverse;
uniform vec4 uTexel;
uniform vec2 uSize;
uniform float uOpacity;
out vec4 outColor;
void main() {
  // gl_FragCoord counts up from the bottom row; output pixels count down from the top.
  vec3 q = uInverse * vec3(gl_FragCoord.x, uSize.y - gl_FragCoord.y, 1.0);
  if (!(q.z > 0.0)) discard;
  vec2 uv = (q.xy / q.z) * uTexel.xy + uTexel.zw;
  if (!(uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0)) discard;
  outColor = texture(uTexture, uv) * uOpacity;
}
`;
