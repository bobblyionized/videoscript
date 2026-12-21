import { MAX_BLUR_TAPS } from "../math.js";

/**
 * Draws one layer, with its motion blur.
 *
 * Each output pixel is sent back through the inverse of the layer's homography
 * to the point of the layer it shows. `uInverse` holds that inverse (output
 * pixel to layer pixel, homogeneous) once for every tap: every time the layer
 * is sampled while the shutter is open. `uTaps` says how many of the array's
 * entries are in use; a layer that is not blurred has one.
 *
 * The pixel is the average of what the taps find there. A tap that finds
 * nothing counts as clear, so where the layer is at some taps only, it shows
 * in part: that is the smear. A pixel no tap finds anything at is left alone.
 *
 * The third component of a mapped point is 1 / depth, so a point that lies
 * behind the camera has it negative and is dropped: this is what cuts a layer
 * that passes through the plane of the camera.
 *
 * `uTexel` turns a layer pixel into a texture coordinate: `uv = p * xy + zw`
 * (the texture's scale and its transparent margin, both over its size). The
 * texture has one level and is read at that level whatever the taps do to its
 * size on screen.
 *
 * The texture holds premultiplied alpha, so the average is of premultiplied
 * colours and opacity multiplies all four channels. Every test is written so
 * that a NaN fails it and the tap is dropped rather than drawn.
 */
export const LAYER_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform mat3 uInverse[${MAX_BLUR_TAPS}];
uniform int uTaps;
uniform vec4 uTexel;
uniform vec2 uSize;
uniform float uOpacity;
out vec4 outColor;
void main() {
  // gl_FragCoord counts up from the bottom row; output pixels count down from the top.
  vec3 pixel = vec3(gl_FragCoord.x, uSize.y - gl_FragCoord.y, 1.0);
  int taps = clamp(uTaps, 1, ${MAX_BLUR_TAPS});
  vec4 sum = vec4(0.0);
  bool found = false;
  for (int i = 0; i < taps; i++) {
    vec3 q = uInverse[i] * pixel;
    if (q.z > 0.0) {
      vec2 uv = (q.xy / q.z) * uTexel.xy + uTexel.zw;
      if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
        sum += textureLod(uTexture, uv, 0.0);
        found = true;
      }
    }
  }
  if (!found) discard;
  outColor = sum / float(taps) * uOpacity;
}
`;
