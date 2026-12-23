import { MAX_BLUR_TAPS, PLAIN_READ } from "../math.js";
import { DITHER, OPENED } from "./pass.glsl.js";

/**
 * Draws one layer, with its motion blur.
 *
 * Each output pixel is sent back through the inverse of the layer's homography
 * to the point of the layer it shows. `uInverse` holds that inverse (output
 * pixel to layer pixel, homogeneous) once for every tap: every time the layer
 * is sampled while the shutter is open. `uTaps` says how many of the array's
 * entries are in use; a layer that is not blurred has one.
 *
 * The pixel is the average of what the taps find there, each counting for as
 * much as the shutter is open then (see `OPENED`). A tap that finds
 * nothing counts as clear, so where the layer is at some taps only, it shows
 * in part: that is the smear. A pixel that comes out clear is left alone: it
 * would change nothing, and to blend it all the same takes a seventh of the time
 * of an ordinary frame. Only a mask has to say where it is not, and is drawn
 * with `uEverywhere`.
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
 * Of a layer that moves, no tap has to see the whole patch, since the taps are
 * averaged. Each has its reads at places of its own along the row, by steps of
 * the golden ratio, which any few taps in a row are spread evenly by. So there
 * are fewer reads to a tap, and between them the taps read the patch in
 * `uStrips` parts, each of them more than once.
 *
 * A coarser level mixes the texels along the texture's border with what is
 * inside it, and clamping would carry that colour outwards for ever. So a read
 * counts for as much as it overlaps the texture, and for nothing beyond it.
 *
 * A layer can be cut by straight edges (`uEdge`): the two that it comes and goes
 * by, and the one where it is too near to the camera. Of an output pixel that one
 * of them runs through, as much is seen as lies on its near side.
 *
 * The texture holds premultiplied alpha, so the average is of premultiplied
 * colours and opacity multiplies all four channels. Every test is written so
 * that a NaN fails it and the tap is dropped rather than drawn.
 */
const layerFrag = (more: string, main: string): string => `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform mat3 uInverse[${MAX_BLUR_TAPS}];
uniform int uTaps;
uniform int uReads;
uniform float uStrips;
uniform vec4 uTexel;
uniform vec2 uSize;
uniform float uOpacity;
uniform bool uEverywhere;
uniform int uEdges;
/** Of a point p of the layer, dot(xy, p) <= z is seen. */
uniform vec3 uEdge[3];
out vec4 outColor;

const float PLAIN = ${PLAIN_READ.toFixed(9)};
const float GOLDEN = 0.618033989;

/** How much of a read at p (in texels), width texels wide, lies on the texture. */
float overlap(vec2 p, vec2 size, float width) {
  vec2 on = clamp(min(p + 0.5 * width, size) - max(p - 0.5 * width, vec2(0.0)), 0.0, width) / width;
  return on.x * on.y;
}

/** How much of an output pixel is on the near side of the edges. q is its middle seen through the inverse m. */
float within(mat3 m, vec3 q) {
  vec2 p = q.xy / q.z;
  float on = 1.0;
  for (int i = 0; i < uEdges; i++) {
    vec2 way = uEdge[i].xy;
    // How much farther along that way it is for one output pixel to the right, and for one down.
    vec2 step = vec2(dot(way, m[0].xy - p * m[0].z), dot(way, m[1].xy - p * m[1].z)) / q.z;
    on *= clamp(0.5 - (dot(way, p) - uEdge[i].z) / max(length(step), 1e-9), 0.0, 1.0);
  }
  return on;
}

/** What tap i shows over the whole of one output pixel. q is the pixel's middle seen through the inverse m. */
vec4 patchOf(mat3 m, vec3 pixel, vec3 q, int i, int taps) {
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
  float width = max(1.0, max(widest, longest / uStrips) / PLAIN);
  float level = log2(width);
  // From one end of the row to the other; and where in its part of the row a read lies, when each tap has its own.
  vec2 row = way * max(0.0, 1.0 - width / longest);
  float first = taps == 1 ? 0.0 : fract(0.5 + float(i) * GOLDEN);
  float parts = taps == 1 ? max(1.0, reads - 1.0) : reads;
  vec2 at = pixel.xy - row * (uReads == 1 && taps == 1 ? 0.0 : 0.5);
  vec4 sum = vec4(0.0);
  for (int k = 0; k < uReads; k++) {
    vec3 r = m * vec3(at + row * (float(k) + first) / parts, 1.0);
    if (r.z > 0.0) {
      vec2 texel = r.xy / r.z * scale + origin;
      float weight = overlap(texel, size, width);
      if (weight > 0.0) sum += weight * textureLod(uTexture, texel / size, level);
    }
  }
  return sum / reads;
}

${OPENED}

/** What the taps find at a pixel. */
vec4 sharp(vec3 pixel, int taps) {
  vec4 sum = vec4(0.0);
  float light = 0.0;
  for (int i = 0; i < taps; i++) {
    float lets = opened((float(i) + 0.5) / float(taps));
    light += lets;
    vec3 q = uInverse[i] * pixel;
    if (q.z > 0.0) {
      float on = lets * (uEdges > 0 ? within(uInverse[i], q) : 1.0);
      if (!(on > 0.0)) continue;
      if (uReads > 0) {
        sum += on * patchOf(uInverse[i], pixel, q, i, taps);
      } else {
        vec2 uv = (q.xy / q.z) * uTexel.xy + uTexel.zw;
        if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) sum += on * textureLod(uTexture, uv, 0.0);
      }
    }
  }
  return sum / light;
}

${more}void main() {
  // gl_FragCoord counts up from the bottom row; output pixels count down from the top.
  vec3 pixel = vec3(gl_FragCoord.x, uSize.y - gl_FragCoord.y, 1.0);
  int taps = clamp(uTaps, 1, ${MAX_BLUR_TAPS});
  ${main}
  if (!uEverywhere && outColor == vec4(0.0)) discard;
}
`;

/** Every layer of a video, and of a storyboard all but its pictures. */
export const LAYER_FRAG = layerFrag("", "outColor = sharp(pixel, taps) * uOpacity;");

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
vec4 calmed(mat3 m, vec2 pixel, vec4 found) {
  if (!(found.a > 0.0)) return found;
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
  if (!(sum.a > 0.0)) return found;
  vec3 calm = sum.rgb / sum.a;
  vec3 off = found.rgb / found.a - calm;
  float most = max(abs(off.r), max(abs(off.g), abs(off.b)));
  return vec4(clamp(calm + off * smoothstep(0.35, 0.6, most), 0.0, 1.0), 1.0) * found.a;
}

`, "outColor = calmed(uInverse[taps / 2], pixel.xy, sharp(pixel, taps)) * uOpacity;");

/** A pixel is never read more often than this when it is out of focus. An even number. */
const MOST_READS = 48;

/**
 * Draws a layer that the camera does not have in focus.
 *
 * Every pixel is the average over a disc, whose radius comes from how far away
 * the layer is at that pixel. So a floor is sharp along one line and gets
 * softer before and behind it. `uNear` gives one over that distance: it changes
 * evenly over the screen, for the layer is a plane.
 *
 * The reads lie in rows across the disc, one read to a row, and each counts for
 * as much as its row is long. The rows are evenly spaced along the way that the
 * layer is squeezed on the screen, for that is where a line on a floor is thin
 * and a gap would show. There are more on a larger disc, and on a layer that is
 * squeezed more. Their number is no whole one: the outermost count in part, so
 * none appears at once while a disc grows. Each is as wide as its share of the
 * disc, from a coarser level of the texture, and leaves no gap to the next.
 *
 * They come in pairs, one straight across the pixel from the other. The way
 * that a layer is squeezed has no front and no back; reads that are not the same
 * turned by half a turn would have to be given one, and where that changes over
 * there would be a line in the picture.
 *
 * When the layer moves as well, every pair is taken at another time of the
 * shutter, and more of them near the moment of the frame, where that is open
 * farthest. Where a read lies in its row and when it is taken go on by a fixed
 * part from one pair to the next, and start at another. Those four numbers are
 * the ones, of many thousands tried, with which the edge of a disc is nearest to
 * what it should be, whichever way it lies and moves.
 */
export const SOFT_LAYER_FRAG = layerFrag(`uniform vec3 uNear;
/** How far a point infinitely far away is spread, the distance that is in focus, and the most that anything is spread, in output pixels. */
uniform vec3 uFocus;
${DITHER}

const float PI = 3.141592653589793;
/** Which part of its row the first read lies at and how much farther along that of the next pair does; and the same for the part of the light that has come in when it is taken. */
const vec2 ALONG = vec2(0.715, 0.599);
const vec2 LATER = vec2(0.29, 0.16);

/** How many reads a disc takes that is so large, in output pixels. */
float readsFor(float radius) { return 16.0 + 16.0 * clamp((radius - 6.0) / 34.0, 0.0, 1.0) + 16.0 * clamp((radius - 40.0) / 60.0, 0.0, 1.0); }

/**
 * The patch of the texture under one output pixel, whose middle is q through the inverse m: how many texels it is long
 * and how many wide, and the way over the pixel that it is longest. Nothing where it has no size.
 */
vec4 patchAt(mat3 m, vec3 q, vec2 scale) {
  if (!(q.z > 0.0)) return vec4(0.0);
  vec2 p = q.xy / q.z;
  vec2 right = (m[0].xy - p * m[0].z) / q.z * scale;
  vec2 down = (m[1].xy - p * m[1].z) / q.z * scale;
  float xx = dot(right, right);
  float xy = dot(right, down);
  float yy = dot(down, down);
  float skew = 0.5 * (xx - yy);
  float root = sqrt(skew * skew + xy * xy);
  float longest = sqrt(0.5 * (xx + yy) + root);
  if (!(longest > 0.0 && longest < 1e9)) return vec4(0.0);
  // One that is as wide as it is long is longest no way, and the last bits of these numbers would choose one. So level counts for a little more.
  float lean = skew + 0.01 * (xx + yy);
  float most = sqrt(lean * lean + xy * xy);
  vec2 way = lean >= 0.0 ? vec2(lean + most, xy) : vec2(xy, most - lean);
  return vec4(longest, abs(right.x * down.y - right.y * down.x) / longest, dot(way, way) > 0.0 ? normalize(way) : vec2(1.0, 0.0));
}

/** The time by which such a part of all the light has come in, from 0 to 1 (see \`opened\`). */
float timeOf(float light) { return light < 0.5 ? sqrt(0.5 * light) : 1.0 - sqrt(0.5 * (1.0 - light)); }

/** The inverse at a time of the shutter, from 0 to 1. */
mat3 inverseAt(float time, int taps) {
  if (taps == 1) return uInverse[0];
  float at = time * float(taps) - 0.5;
  int i = clamp(int(floor(at)), 0, taps - 2);
  float t = at - float(i);
  return uInverse[i] * (1.0 - t) + uInverse[i + 1] * t;
}

/** How far a layer goes at a pixel while the shutter is open, in output pixels. */
float travel(vec3 pixel, int taps) {
  if (taps == 1) return 0.0;
  mat3 m = uInverse[taps / 2];
  vec3 q = m * pixel;
  vec3 a = uInverse[0] * pixel;
  vec3 b = uInverse[taps - 1] * pixel;
  if (!(q.z > 0.0 && a.z > 0.0 && b.z > 0.0)) return 0.0;
  vec2 p = q.xy / q.z;
  vec2 right = (m[0].xy - p * m[0].z) / q.z;
  vec2 down = (m[1].xy - p * m[1].z) / q.z;
  vec2 way = b.xy / b.z - a.xy / a.z;
  float area = right.x * down.y - right.y * down.x;
  float far = length(vec2(way.x * down.y - way.y * down.x, way.y * right.x - way.x * right.y) / area) * float(taps) / float(taps - 1);
  return far < 1e5 ? far : 0.0;
}

/** What the layer has at a place of the output, through the inverse m: over as many pixels as \`share\`, and over so many of the way that it is squeezed. */
vec4 readAt(mat3 m, vec2 at, vec2 size, vec2 scale, vec2 origin, float share, float row) {
  vec3 q = m * vec3(at, 1.0);
  vec4 under = patchAt(m, q, scale);
  if (!(under.x > 0.0)) return vec4(0.0);
  float width = max(1.0, max(under.y * max(share, 1.0 / PLAIN), under.x * row));
  vec2 texel = q.xy / q.z * scale + origin;
  float weight = overlap(texel, size, width) * (uEdges > 0 ? within(m, q) : 1.0);
  return weight > 0.0 ? weight * textureLod(uTexture, texel / size, log2(width)) : vec4(0.0);
}

/** The average over a disc round a pixel, and over the time that the shutter is open. */
vec4 disc(vec3 pixel, int taps, float radius) {
  vec2 size = vec2(textureSize(uTexture, 0));
  vec2 scale = uTexel.xy * size;
  vec2 origin = uTexel.zw * size;
  vec4 middle = patchAt(uInverse[taps / 2], uInverse[taps / 2] * pixel, scale);
  // Beyond the horizon of a floor there is no patch: there it is squeezed the way that it gets nearer.
  bool there = middle.x > 0.0;
  vec2 way = there ? middle.zw : dot(uNear.xy, uNear.xy) > 0.0 ? normalize(uNear.xy) : vec2(1.0, 0.0);
  float squeezed = there ? middle.x / max(middle.y, 1e-6) : ${MOST_READS}.0;
  // What the disc sweeps over, and as a disc of that size.
  float swept = PI * radius * radius + 2.0 * radius * travel(pixel, taps);
  float reads = min(${MOST_READS}.0, max(max(readsFor(sqrt(swept / PI)), float(taps)), 5.0 * squeezed));
  float share = sqrt(swept / reads);
  // The rows go over the pixel itself as well, which on a layer that is squeezed covers more of the texture than a read.
  float across = sqrt(radius * radius + 0.25);
  float pairs = 0.5 * reads;
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = 0; i < ${MOST_READS / 2}; i++) {
    float left = min(1.0, pairs - float(i));
    if (left <= 0.0) break;
    float row = (float(i) + 0.5 * left) / pairs;
    float chord = sqrt(1.0 - row * row);
    total += 2.0 * left * chord;
    float along = chord * (2.0 * fract(ALONG.x + float(i) * ALONG.y) - 1.0);
    vec2 away = across * row * way + radius * along * vec2(-way.y, way.x);
    mat3 m = inverseAt(timeOf(fract(LATER.x + float(i) * LATER.y)), taps);
    sum += left * chord * readAt(m, pixel.xy + away, size, scale, origin, share, across / pairs);
    sum += left * chord * readAt(m, pixel.xy - away, size, scale, origin, share, across / pairs);
  }
  return sum / total;
}

`, `float radius = min(uFocus.z, uFocus.x * abs(1.0 - uFocus.y * max(0.0, dot(uNear, pixel))));
  // Hardly out of focus, a layer is drawn half as if it were in focus, so that nothing jumps where that begins.
  float soft = smoothstep(0.25, 0.75, radius);
  vec4 found = soft < 1.0 ? sharp(pixel, taps) : vec4(0.0);
  if (soft > 0.0) found = mix(found, disc(pixel, taps, radius), soft);
  outColor = dithered(found * uOpacity, gl_FragCoord.xy);`);
