import { DOTS } from "./dots.glsl.js";
import { ASKEW, BETWEEN, CORNERS } from "./noise.glsl.js";
import { HERE, from } from "./pass.glsl.js";

/**
 * Fills a shape with a pattern: rings, rays, dots, bars, lines, squares, paper
 * or noise, in one pass over the texture that holds the shape: how much of each
 * texel is filled in red, and how much its line covers in green.
 *
 * A pattern is worked out where it is drawn and not read from a texture, so it
 * is sharp at every zoom and costs no memory when it moves.
 *
 * `B` is the share of a pixel that the marks cover, taken over the whole pixel
 * and not at its middle: an edge is as soft as that of any other shape. For
 * what repeats along a line that share is exact. `filled` is how much of the
 * line from 0 to `t` is marked, so the difference between the pixel's ends is
 * what is marked in it.
 *
 * What repeats more often than every other pixel cannot be shown. Left alone it
 * would come out as other, coarser patterns that crawl as soon as something
 * moves, so from three pixels down to two it fades into its mean.
 *
 * `uFrom` is the target's first corner, from the middle of what the pattern is
 * laid over, or from its centre where it has one, and `uPixel` how wide one of
 * the target's pixels is, both in the layer's pixels. `uGrain` is how many texels
 * of the mask one of those is.
 *
 * A noise can take two passes, for which `uPass` stands: how much of each place
 * is marks, on a target of its own, and then the colours from that.
 *
 * The meaning of `uValues` for each kind is written in `patterns.ts`, and both
 * places have to agree. Colours are premultiplied.
 */
export const PATTERN_FRAG = `#version 300 es
precision highp float;
precision highp int;
${from("Mask")}
${from("Share")}
${HERE}
uniform vec2 uCorner;
uniform vec2 uShareCorner;
uniform float uGrain;
uniform vec4 uStroke;
uniform bool uStrokeUnder;
uniform int uPass;
uniform int uKind;
uniform vec2 uFrom;
uniform float uPixel;
uniform float uValues[5];
uniform vec4 uColors[2];
uniform uint uSeed;
out vec4 outColor;

const float PI = 3.141592653589793;

// ---------------------------------------------------------------------------
// What repeats along a line
// ---------------------------------------------------------------------------

/** 1 for a pattern that has two pixels to a period or fewer, 0 from three on. \`w\` is a pixel in periods. */
float fine(float w) {
  return smoothstep(1.0 / 3.0, 0.5, w);
}

float filled(float t, float share) {
  return floor(t) * share + min(fract(t), share);
}

/** How much of the stretch from a to b is marked, when the first \`share\` of every whole number is. */
float marked(float a, float b, float share) {
  return mix((filled(b, share) - filled(a, share)) / (b - a), share, fine(b - a));
}

float pulse(float t, float w, float share) {
  return marked(t - 0.5 * w, t + 0.5 * w, share);
}

/** A point as it lies to axes that are turned by an angle. */
vec2 turned(vec2 p, float angle) {
  float c = cos(angle), s = sin(angle);
  return vec2(c * p.x + s * p.y, c * p.y - s * p.x);
}

// ---------------------------------------------------------------------------
// The patterns
// ---------------------------------------------------------------------------

float stripes(vec2 p) {
  float gap = uValues[0], share = uValues[1];
  // A bar has its middle where the line is a whole number.
  return pulse(turned(p, uValues[2]).x / gap - uValues[3] + 0.5 * share, uPixel / gap, share);
}

float rings(vec2 p) {
  float gap = uValues[0], share = uValues[1], r = length(p);
  // The marks are the last part of every period. In the middle a pixel does not reach to the other side.
  float shift = share - uValues[2];
  return marked(max(0.0, r - 0.5 * uPixel) / gap + shift, (r + 0.5 * uPixel) / gap + shift, share);
}

float burst(vec2 p) {
  float r = max(length(p), 1e-3 * uPixel), perTurn = uValues[0] / (2.0 * PI);
  return pulse((atan(p.y, p.x) - uValues[1]) * perTurn + 0.25, uPixel * perTurn / r, 0.5);
}

${DOTS}
/** How much of its cell a dot covers that is as wide as so many cells. */
float roundShare(float size) {
  float r = 0.5 * size;
  if (r <= 0.5) return PI * r * r;
  if (r >= sqrt(0.5)) return 1.0;
  float h = sqrt(r * r - 0.25);
  return 2.0 * h + 2.0 * r * r * (asin(0.5 / r) - asin(h / r));
}

float dots(vec2 p) {
  float gap = uValues[0], angle = uValues[2], fade = uValues[3], height = uValues[4];
  vec2 q = turned(p, angle) / gap;
  float here = uValues[1] * (1.0 - fade * (1.0 - clamp(p.y / height + 0.5, 0.0, 1.0)));
  vec4 away, wide;
  // A dot may be wider than its cell, so the four around the place are looked at.
  for (int i = 0; i < 4; i++) {
    vec2 middle = floor(q) + vec2(i & 1, i >> 1);
    // One size for the whole dot, from where its middle is.
    float down = clamp(turned(middle * gap, -angle).y / height + 0.5, 0.0, 1.0);
    away[i] = distance(q, middle) * gap / uPixel;
    wide[i] = drawn(0.5 * uValues[1] * (1.0 - fade * (1.0 - down)) * gap / uPixel);
  }
  return mix(together(covered(away, wide), shared(here)), roundShare(here), fine(uPixel / gap));
}

float grid(vec2 p) {
  float gap = uValues[0], share = min(1.0, uValues[1] / gap), w = uPixel / gap;
  vec2 t = p / gap + 0.5 + 0.5 * share;
  return 1.0 - (1.0 - pulse(t.x, w, share)) * (1.0 - pulse(t.y, w, share));
}

float checker(vec2 p) {
  float w = uPixel / uValues[0];
  // Along each axis +1 and -1 in turn, taken over the pixel. A period is two squares.
  vec2 a = p / uValues[0] + 0.5 - 0.5 * w, b = a + w;
  vec2 side = (abs(mod(a, 2.0) - 1.0) - abs(mod(b, 2.0) - 1.0)) / w;
  return 0.5 - 0.5 * side.x * side.y * (1.0 - fine(0.5 * w));
}

// ---------------------------------------------------------------------------
// Chance
// ---------------------------------------------------------------------------

${CORNERS}
${BETWEEN}

/**
 * Hills and hollows with one of either to a cell, from about -0.7 to 0.7. Each corner of a cell has a slope, and the slopes
 * turn: once or twice around, one way or the other, while the phase goes from 0 to 1. So it changes in place, never turns
 * inside out as a whole, and is back where it was. \`around\` is the cosine and the sine of once around, and of twice.
 */
float hills(vec2 p, uint layer, vec4 around) {
  vec2 cell = floor(p), f = p - cell;
  uvec4 h = corners(cell, layer);
  // Fifteen bits for either part of the slope, one for how often it turns and one for which way.
  vec4 x = 1.2 * (vec4(h & 32767u) / 16384.0 - 1.0), y = 1.2 * (vec4((h >> 15u) & 32767u) / 16384.0 - 1.0);
  vec4 twice = vec4((h >> 30u) & 1u), way = 1.0 - 2.0 * vec4(h >> 31u);
  vec4 c = mix(around.xxxx, around.zzzz, twice), s = way * mix(around.yyyy, around.wwww, twice);
  vec4 height = (x * c - y * s) * (f.x - vec4(0.0, 1.0, 0.0, 1.0)) + (x * s + y * c) * (f.y - vec4(0.0, 0.0, 1.0, 1.0));
  return between(height, f * f * f * (f * (f * 6.0 - 15.0) + 10.0));
}

/** A height for every place, from 0 to 1, with cells of 1. */
float bumps(vec2 p, uint layer) {
  vec2 cell = floor(p), f = p - cell;
  return between(vec4(corners(cell, layer) >> 8u) / 16777216.0, f * f * (3.0 - 2.0 * f));
}

${ASKEW}

float noise(vec2 p) {
  vec2 q = p / uValues[0];
  float c = cos(2.0 * PI * uValues[1]), s = sin(2.0 * PI * uValues[1]), sum = 0.0, weight = 1.0;
  for (uint i = 0u; i < 3u; i++) {
    // Each finer layer lies askew to the one before and beside it: at the corners of its cells every one of them is 0.
    sum += weight * hills(q + vec2(0.37, 0.71), i, vec4(c, s, c * c - s * s, 2.0 * c * s));
    q = ASKEW * q * 2.0;
    weight *= 0.5;
  }
  return smoothstep(-0.5, 0.5, sum);
}

/** Lighter or darker than the paper's colour, from -1 to 1. */
float paper(vec2 p) {
  // The grain stays about two of the target's pixels wide however near it is: paper has finer grain in its grain.
  float near = max(0.0, -log2(uPixel)), size = 1.4;
  vec2 light = vec2(0.6, 0.8) * 0.45;
  float grain = 0.0;
  for (int i = 0; i < 2; i++) {
    // One grain goes over into the next. The two have nothing to do with each other, so their squares add up to one: with
    // shares that did, the paper would be smoother half way, and a zoom would run over it like a breath.
    float level = floor(near) + float(i), share = sqrt(i == 0 ? 1.0 - fract(near) : fract(near));
    if (share == 0.0) continue;
    vec2 q = ASKEW * p / (size * exp2(-level));
    // Half of it is relief, lit from one side: what falls away from the light is darker. With that alone it would be leather.
    float relief = bumps(q + light, 8u + uint(level)) - bumps(q - light, 8u + uint(level));
    grain += 0.45 * share * (relief + 2.0 * bumps(q * 1.45, 40u + uint(level)) - 1.0);
  }
  // From farther away a pixel is the mean of many grains.
  grain *= min(1.0, 1.0 / uPixel);
  const vec4 STILL = vec4(1.0, 0.0, 1.0, 0.0);
  float slow = hills(p / 300.0 + 0.4, 6u, STILL) + 0.4 * hills(ASKEW * p / 130.0 + 0.7, 7u, STILL);
  return clamp(0.68 * grain + 0.32 * clamp(1.3 * slow, -1.0, 1.0), -1.0, 1.0);
}

void main() {
  vec2 p = uFrom + here() * uPixel;
  if (uPass == 1) { outColor = vec4(noise(p)); return; }
  vec4 color;
  if (uKind == 6) {
    color = uColors[0];
    color.rgb = clamp(color.rgb + 0.08 * uValues[0] * paper(p) * color.a, 0.0, color.a);
  } else {
    float share = uKind == 0 ? rings(p) : uKind == 1 ? burst(p) : uKind == 2 ? dots(p) : uKind == 3 ? stripes(p) : uKind == 4 ? grid(p) : uKind == 5 ? checker(p) : uPass == 2 ? readShare(0.5 * (here() + uShareCorner)).r : noise(p);
    color = mix(uColors[0], uColors[1], clamp(share, 0.0, 1.0));
    // A colour that changes slowly would show as bands, one for each of the 256 steps. Each pixel is put up or down by up to
    // one step, most of them by little, so that no step has an edge and none looks smoother than the next.
    if (uKind == 7 && share > 0.0 && share < 1.0) {
      uvec2 at = uvec2(ivec2(floor(here() + uCorner)));
      uint h = hash(at.x + hash(at.y));
      color.rgb = clamp(color.rgb + (float(h >> 16u) - float(h & 65535u)) / (65536.0 * 255.0), 0.0, color.a);
    }
  }
  vec2 covered = readMask((here() + uCorner) * uGrain).rg;
  vec4 fill = color * covered.r, line = uStroke * covered.g;
  outColor = uStrokeUnder ? fill + line * (1.0 - fill.a) : line + fill * (1.0 - line.a);
}
`;
