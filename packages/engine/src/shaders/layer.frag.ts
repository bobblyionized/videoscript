import { MAX_BLUR_TAPS, PLAIN_READ } from "../math.js";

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
 * (the texture's scale and its transparent margin, both over its size).
 *
 * `uReads` says how a tap looks at the texture. At 0 it takes one read at the
 * point itself, which is right for a layer whose texels are about as large as
 * the output's pixels: every layer that is only moved, turned and scaled.
 *
 * Above 0 the layer is squeezed on the screen, one way more than the other,
 * and the pixel covers a patch of the texture (`patchOf`) that one read in its
 * middle does not stand for. So `uReads` reads are spread over the pixel, in a
 * row along the way the layer is squeezed, and each is sent through the map on
 * its own: near a horizon, where a pixel reaches from a point of the floor to
 * infinity, the patch is nothing like its slope at the middle. The outer reads
 * lie half a read's width inside the pixel's ends, so where the layer is not
 * squeezed after all (the near edge of a card tilted a little) they fall
 * together and the picture is as sharp as a plain read. A read stands for one
 * texel each way, or for more where the patch is wide as well: then it is
 * taken from a coarser level, which the renderer has made.
 *
 * A coarser level mixes the texels along the texture's border with what is
 * inside it, and clamping would carry that colour outwards for ever. So a read
 * counts for as much as it overlaps the texture, and for nothing beyond it.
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
uniform int uReads;
uniform vec4 uTexel;
uniform vec2 uSize;
uniform float uOpacity;
out vec4 outColor;

const float PLAIN = ${PLAIN_READ.toFixed(9)};

/** How much of a read at p (in texels), width texels wide, lies on the texture. */
float overlap(vec2 p, vec2 size, float width) {
  vec2 on = clamp(min(p + 0.5 * width, size) - max(p - 0.5 * width, vec2(0.0)), 0.0, width) / width;
  return on.x * on.y;
}

/** What the layer shows over the whole of one output pixel. q is the pixel's middle seen through the inverse m. */
vec4 patchOf(mat3 m, vec3 pixel, vec3 q) {
  vec2 size = vec2(textureSize(uTexture, 0));
  vec2 scale = uTexel.xy * size;
  vec2 origin = uTexel.zw * size;
  // How far the point moves over the texture, in texels, for one output pixel to the right and for one down.
  vec2 p = q.xy / q.z;
  vec2 right = (m[0].xy - p * m[0].z) / q.z * scale;
  vec2 down = (m[1].xy - p * m[1].z) / q.z * scale;
  // The way over the pixel that covers most of the texture, and how many texels it covers that way and the other.
  float xx = dot(right, right);
  float xy = dot(right, down);
  float yy = dot(down, down);
  float skew = 0.5 * (xx - yy);
  float root = sqrt(skew * skew + xy * xy);
  float longest = sqrt(0.5 * (xx + yy) + root);
  if (!(longest > 0.0 && longest < 1e9)) return vec4(0.0);
  float widest = abs(right.x * down.y - right.y * down.x) / longest;
  vec2 way = skew >= 0.0 ? vec2(skew + root, xy) : vec2(xy, root - skew);
  way = dot(way, way) > 0.0 ? normalize(way) : vec2(1.0, 0.0);

  float reads = float(uReads);
  float width = max(1.0, max(widest, longest / reads) / PLAIN);
  float level = log2(width);
  vec2 stride = uReads > 1 ? way * max(0.0, 1.0 - width / longest) / (reads - 1.0) : vec2(0.0);
  vec2 at = pixel.xy - stride * 0.5 * (reads - 1.0);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < uReads; i++) {
    vec3 r = m * vec3(at + stride * float(i), 1.0);
    if (r.z > 0.0) {
      vec2 texel = r.xy / r.z * scale + origin;
      float weight = overlap(texel, size, width);
      if (weight > 0.0) sum += weight * textureLod(uTexture, texel / size, level);
    }
  }
  return sum / reads;
}

void main() {
  // gl_FragCoord counts up from the bottom row; output pixels count down from the top.
  vec3 pixel = vec3(gl_FragCoord.x, uSize.y - gl_FragCoord.y, 1.0);
  int taps = clamp(uTaps, 1, ${MAX_BLUR_TAPS});
  vec4 sum = vec4(0.0);
  bool found = false;
  for (int i = 0; i < taps; i++) {
    vec3 q = uInverse[i] * pixel;
    if (q.z > 0.0) {
      if (uReads > 0) {
        sum += patchOf(uInverse[i], pixel, q);
        found = true;
      } else {
        vec2 uv = (q.xy / q.z) * uTexel.xy + uTexel.zw;
        if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
          sum += textureLod(uTexture, uv, 0.0);
          found = true;
        }
      }
    }
  }
  if (!found) discard;
  outColor = sum / float(taps) * uOpacity;
}
`;
