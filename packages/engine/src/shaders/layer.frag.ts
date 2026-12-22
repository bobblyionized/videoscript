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
const layerFrag = (more: string, result: string): string => `#version 300 es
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

${more}void main() {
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
  outColor = ${result} * uOpacity;
}
`;

/** Every layer of a video, and of a storyboard all but its pictures. */
export const LAYER_FRAG = layerFrag("", "sum / float(taps)");

/**
 * Draws a picture from a file on the storyboard, whose pencil would draw every
 * grain of a paper texture.
 *
 * It is the shader above, so the alpha is the same, and with it the outline of
 * a cut-out figure. The colour is taken from what lies around the pixel, in
 * steps of `uCalm` output pixels. It is a program of its own, and not a branch
 * of the one above, so that no frame of a video can tell that it exists.
 *
 * Twenty-five reads in a square around the pixel, each as wide as the step
 * between them, make four squares of nine that all have the pixel in a corner.
 * Beside an edge one of the four lies all on the pixel's side of it, and has
 * the least variance: it counts for the most, and the edge stays where it is.
 * On a grain they are all alike, and what is left is the average of all. What
 * stands out from that by a lot is no grain but a stroke (the letters on a
 * picture of a screen), and is put back.
 */
export const CALM_LAYER_FRAG = layerFrag(`uniform float uCalm;

/** The variance a grain may have, after a read has averaged it, and still be flat. */
const float GRAIN = 0.004;

/** What was read at a pixel, without its grain. */
vec4 calmed(mat3 m, vec2 pixel, vec4 sharp) {
  if (!(sharp.a > 0.0)) return sharp;
  vec2 size = vec2(textureSize(uTexture, 0));
  vec2 scale = uTexel.xy * size;
  vec2 origin = uTexel.zw * size;
  vec4 reads[25];
  for (int i = 0; i < 25; i++) {
    reads[i] = vec4(0.0);
    vec3 q = m * vec3(pixel + uCalm * vec2(float(i % 5 - 2), float(i / 5 - 2)), 1.0);
    if (!(q.z > 0.0)) continue;
    vec2 p = q.xy / q.z;
    vec2 right = (m[0].xy - p * m[0].z) / q.z * scale;
    vec2 down = (m[1].xy - p * m[1].z) / q.z * scale;
    float width = max(1.0, uCalm * sqrt(max(dot(right, right), dot(down, down))));
    if (!(width < 1e9)) continue;
    vec2 texel = p * scale + origin;
    float weight = overlap(texel, size, width);
    if (weight > 0.0) reads[i] = weight * textureLod(uTexture, texel / size, log2(width));
  }
  vec4 sum = vec4(0.0);
  for (int corner = 0; corner < 4; corner++) {
    vec4 total = vec4(0.0);
    float squares = 0.0;
    for (int i = 0; i < 9; i++) {
      vec4 one = reads[(i / 3 + 2 * (corner / 2)) * 5 + i % 3 + 2 * (corner % 2)];
      total += one;
      if (one.a > 0.0) squares += dot(one.rgb, one.rgb) / one.a;
    }
    if (!(total.a > 0.0)) continue;
    vec3 mean = total.rgb / total.a;
    // 1 where there is nothing but grain, and next to nothing with an edge inside.
    float calmness = pow(GRAIN / (GRAIN + max(0.0, squares / total.a - dot(mean, mean))), 4.0);
    sum += total.a * calmness * vec4(mean, 1.0);
  }
  if (!(sum.a > 0.0)) return sharp;
  vec3 calm = sum.rgb / sum.a;
  vec3 off = sharp.rgb / sharp.a - calm;
  float most = max(abs(off.r), max(abs(off.g), abs(off.b)));
  return vec4(clamp(calm + off * smoothstep(0.35, 0.6, most), 0.0, 1.0), 1.0) * sharp.a;
}

`, "calmed(uInverse[taps / 2], pixel.xy, sum / float(taps))");
