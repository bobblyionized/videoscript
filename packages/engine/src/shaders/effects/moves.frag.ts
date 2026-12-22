/**
 * What takes a picture apart and puts it down elsewhere: in rows, by colour,
 * streaked from the middle, or bent. The last one breaks its soft edges up.
 */
import { ASKEW, BETWEEN, CORNERS, HASH } from "../noise.glsl.js";
import { DITHER, HERE, KEPT, from } from "../pass.glsl.js";

const MOVE = `#version 300 es
precision highp float;
precision highp int;
${from("Source")}
${HERE}
uniform vec2 uCorner;
out vec4 outColor;
`;

/**
 * Rows of uneven height, each moved sideways by its own amount.
 *
 * Neighbours are to look different: one row that moved as far as the next is one
 * thick row. Chance alone gives that too often. So the numbers of the rows are
 * spread by the golden ratio, which never puts two neighbours near each other,
 * and chance only shakes them.
 *
 * `uBox` is where the rows begin and how much of the picture they divide, in
 * texels. What is above and below it goes on in rows. With `uRound` more than 0
 * what leaves the picture on one side comes in on the other: it is that wide.
 */
export const SCRAMBLE_FRAG = `${MOVE}
uniform uint uSeed;
uniform vec2 uBox;
uniform float uRows;
uniform float uShift;
uniform float uRound;
${HASH}
float chance(uint of) { return float(hash(uSeed * 31u + of) >> 8u) / 16777216.0; }
/** From -1 to 1, for a row and one of its two uses. */
float lot(float row, uint use, float shaken) {
  return 2.0 * fract(0.61803399 * row + chance(use) + shaken * chance(8u + 2u * uint(int(row) + 4096) + use)) - 1.0;
}
float edge(float row) { return row <= 0.0 || row >= uRows ? row : row + 0.3 * lot(row, 0u, 0.3); }
void main() {
  vec2 p = here() + uCorner;
  float t = (p.y - uBox.x) / uBox.y * uRows, row = floor(t);
  if (t < edge(row)) row--;
  else if (t >= edge(row + 1.0)) row++;
  float way = lot(row, 1u, 0.2);
  // Every row goes somewhere: one that stayed would look forgotten.
  p.x -= round(uShift * (way < 0.0 ? 0.8 * way - 0.2 : 0.8 * way + 0.2));
  if (uRound > 0.0) p.x = mod(p.x, uRound);
  outColor = readSource(p);
}
`;

/**
 * The red of a picture to one side and its blue to the other.
 *
 * Where only one of them is there, something has to stand for the others. For a
 * light thing that is darkness, as if it shone; for a dark one it is light, for
 * a dark thing is seen before something light, and would otherwise only get
 * wider.
 */
export const SPLIT_FRAG = `${MOVE}
uniform vec2 uApart;
void main() {
  vec2 p = here() + uCorner;
  vec4 red = readSource(p - uApart), green = readSource(p), blue = readSource(p + uApart);
  vec3 alphas = vec3(red.a, green.a, blue.a);
  float alpha = max(alphas.r, max(alphas.g, alphas.b));
  vec4 sum = red + green + blue;
  float bright = sum.a > 0.0 ? dot(sum.rgb, vec3(0.2126, 0.7152, 0.0722)) / sum.a : 1.0;
  outColor = vec4(vec3(red.r, green.g, blue.b) + (alpha - alphas) * (1.0 - smoothstep(0.35, 0.65, bright)), alpha);
}
`;

/** The most reads that one of the two passes of a zoom blur takes. */
export const ZOOM_READS = 12;

/**
 * The mean of what lies on the way to the middle. Two of these make one blur: the
 * first takes many reads close together, the second as many whose gaps are just
 * what the first has filled, so 12 and 12 do what 144 would.
 *
 * Each read is `uRatio` times as far from the middle as the one before, and the
 * first is `uFrom` of the way. One farther out stands for a longer piece of the
 * way, and counts for more.
 *
 * With a `uMirror` the picture is the size of that and goes on outside as in a
 * mirror, for a frame that is shown smaller than it is.
 */
export const ZOOM_FRAG = `${MOVE}
${DITHER}
uniform vec2 uMiddle;
uniform float uFrom;
uniform float uRatio;
uniform bool uLast;
uniform vec2 uMirror;
${KEPT}
vec4 at(vec2 p) {
  // Past the end of a target is nothing, so what is read stays half a texel inside.
  return readSource(uMirror.x > 0.0 ? clamp(uMirror - abs(mod(p, 2.0 * uMirror) - uMirror), vec2(0.5), uMirror - 0.5) : p);
}
void main() {
  vec2 away = here() + uCorner - uMiddle;
  vec4 sum = vec4(0.0);
  float share = uFrom, all = 0.0;
  for (int i = 0; i < ${ZOOM_READS}; i++) {
    sum += share * at(uMiddle + share * away);
    all += share;
    share *= uRatio;
  }
  sum /= all;
  outColor = uLast ? dithered(sum, here()) : kept(sum);
}
`;

/** Reads each texel from a place beside it, up to `uMost` texels away, that changes smoothly with cells of `uSide`. */
export const DISPLACE_FRAG = `${MOVE}
uniform uint uSeed;
uniform vec2 uMiddle;
uniform float uSide;
uniform float uMost;
${CORNERS}
${ASKEW}
${BETWEEN}
/** Two heights for every place, one for each way it is bent. Every corner of a cell has a slope for both. */
vec2 hills(vec2 p, uint layer) {
  vec2 cell = floor(p), f = p - cell;
  uvec4 h = corners(cell, layer);
  vec4 dx = f.x - vec4(0.0, 1.0, 0.0, 1.0), dy = f.y - vec4(0.0, 0.0, 1.0, 1.0);
  vec4 s[4];
  for (int i = 0; i < 4; i++) s[i] = vec4((h >> uint(8 * i)) & 255u) / 127.5 - 1.0;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return vec2(between(s[0] * dx + s[1] * dy, u), between(s[2] * dx + s[3] * dy, u));
}
void main() {
  vec2 p = here() + uCorner;
  vec2 q = (p - uMiddle) / uSide;
  vec2 bend = 2.2 * (hills(q + vec2(0.37, 0.71), 0u) + 0.4 * hills(ASKEW * q * 2.0 + vec2(0.13, 0.29), 1u));
  outColor = readSource(p + uMost * bend / max(1.0, length(bend)));
}
`;

/**
 * Turns what is half there into grains that are there or not, as many of them
 * as it was there: a soft edge breaks up instead of fading.
 *
 * Every grain has a number of its own and shows where the alpha is above that.
 * They lie at random round the corners of a grid, and a texel belongs to the
 * nearest one.
 */
export const GRIT_FRAG = `${MOVE}
uniform uint uSeed;
uniform vec2 uMiddle;
uniform float uSide;
uniform float uShare;
${CORNERS}
void main() {
  vec2 p = here() + uCorner;
  vec4 own = readSource(p);
  if (own.a <= 0.0 || own.a >= 1.0) { outColor = own; return; }
  vec2 q = (p - uMiddle) / uSide, cell = floor(q);
  uvec4 h = corners(cell, 0u);
  float nearest = 9.0, grain = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 to = q - cell - vec2(i & 1, i >> 1) + 0.5 - vec2(h[i] & 255u, (h[i] >> 8u) & 255u) / 255.0;
    if (dot(to, to) < nearest) {
      nearest = dot(to, to);
      grain = (float(h[i] >> 16u) + 0.5) / 65536.0;
    }
  }
  float alpha = mix(own.a, own.a > grain ? 1.0 : 0.0, uShare);
  outColor = vec4(own.rgb / own.a * alpha, alpha);
}
`;
