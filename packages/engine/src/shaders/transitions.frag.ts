/**
 * From one scene to the next: each of these reads two finished pictures of the
 * whole frame, the one before and the one after, and writes what is between.
 */
import { HASH } from "./noise.glsl.js";
import { DITHER, HERE, LIGHT, from, spread } from "./pass.glsl.js";

const BOTH = `#version 300 es
precision highp float;
precision highp int;
${from("Old")}
${from("New")}
${HERE}
out vec4 outColor;
`;

/** One over the other. */
export const FADE_FRAG = `${BOTH}
${DITHER}
uniform float uShare;
void main() { outColor = dithered(vec4(mix(readOld(here()).rgb, readNew(here()).rgb, uShare), 1.0), here()); }
`;

/**
 * The same with both out of focus. A blurred frame is thinner towards its edge,
 * for nothing comes in from outside. What there is of it counts for all.
 */
export const DISSOLVE_FRAG = `${BOTH}
${spread("Old")}
${spread("New")}
${DITHER}
uniform float uShare;
uniform vec3 uOlds;
uniform vec3 uNews;
void main() {
  vec4 old = spreadOld(here() - uOlds.xy, uOlds.z), next = spreadNew(here() - uNews.xy, uNews.z);
  outColor = dithered(vec4(mix(old.rgb / old.a, next.rgb / next.a, uShare), 1.0), here());
}
`;

/** The new picture behind an edge. `uWay` is the direction it goes in, and `uAt` how far along it is, from the middle of the frame. */
export const WIPE_FRAG = `${BOTH}
uniform vec2 uWay;
uniform float uAt;
void main() {
  // One pixel soft, at every angle.
  float past = (uAt - dot(here() - 0.5 * uSize, uWay)) / max(abs(uWay.x), abs(uWay.y));
  outColor = mix(readOld(here()), readNew(here()), clamp(past + 0.5, 0.0, 1.0));
}
`;

/**
 * A light that grows from the middle until it has covered a picture, and out of
 * which the new one comes. It is mixed as light is, so it reaches far into the dark.
 * `uReach` is how far it has come and `uSoft` how wide its edge is, in pixels.
 */
export const GLOW_THROUGH_FRAG = `${BOTH}
${DITHER}
${LIGHT}
uniform vec3 uColor;
uniform float uReach;
uniform float uSoft;
uniform float uShare;
void main() {
  if (uShare > 0.0) { outColor = dithered(vec4(mix(uColor, readNew(here()).rgb, uShare), 1.0), here()); return; }
  float light = smoothstep(0.0, 1.0, (uReach - distance(here(), 0.5 * uSize)) / uSoft);
  vec3 old = readOld(here()).rgb;
  outColor = light <= 0.0 ? vec4(old, 1.0) : light >= 1.0 ? vec4(uColor, 1.0) : dithered(vec4(toCoded(mix(toLight(old), toLight(uColor), light)), 1.0), here());
}
`;

/** So many colours bars can have. */
export const MOST_BARS = 8;

/**
 * Two pictures and bars of colour, cut into rows that slide. It is one still
 * picture for each step.
 *
 * What is cut is a whole of its own: the picture with the bars over it. So a
 * row that has slid takes its piece of a bar along. A picture that leaves the
 * frame on one side comes in on the other; a bar that stands at a side goes on
 * out there.
 *
 *   uRows, uShift    so many rows, and the farthest one goes, in widths of the frame
 *   uChanged         the share of the rows that show the new picture
 *   uSettled         so many rows from the top are where they belong
 *   uTorn            how far the thin rows go that break up all edges; 0 for none
 *   uBands           over how many bands the bars are spread
 *   uFrom, uTo       where bars may begin and end, in widths of the frame: each
 *                    begins and ends somewhere between two values of its own
 *   uPlenty          the share of the bands that have one
 */
export const SCRAMBLE_THROUGH_FRAG = `${BOTH}
${HASH}
uniform uint uSeed;
uniform float uRows;
uniform float uShift;
uniform float uChanged;
uniform float uSettled;
uniform float uTorn;
uniform float uBands;
uniform vec2 uFrom;
uniform vec2 uTo;
uniform float uPlenty;
uniform int uCount;
uniform vec3 uColors[${MOST_BARS}];

float chance(uint of) { return float(hash(uSeed * 31u + of) >> 8u) / 16777216.0; }
/** From 0 to 1, for a row and one of its uses: never near that of the next row. See the scramble among the effects. */
float lot(float row, uint use, float shaken) { return fract(0.61803399 * row + chance(use) + shaken * chance(16u + 8u * uint(row) + use)); }
/** A way to go, from -1 to 1, that is never next to nothing. */
float away(float way) { return way < 0.0 ? 0.75 * way - 0.25 : 0.75 * way + 0.25; }
/** Which of so many uneven rows a height from 0 to 1 is in. */
float rowAt(float y, float rows, uint use) {
  float t = y * rows, row = floor(t);
  float top = row <= 0.0 ? 0.0 : row + 0.6 * lot(row, use, 0.3) - 0.3, bottom = row + 1.0 >= rows ? rows : row + 0.7 + 0.6 * lot(row + 1.0, use, 0.3);
  return clamp(t < top ? row - 1.0 : t >= bottom ? row + 1.0 : row, 0.0, rows - 1.0);
}

void main() {
  vec2 p = here() / uSize;
  float row = rowAt(p.y, uRows, 0u);
  float slid = row >= uSettled ? round(uShift * uSize.x * away(2.0 * lot(row, 1u, 0.2) - 1.0)) / uSize.x : 0.0;
  float x = p.x - slid;
  if (uTorn > 0.0) x -= round(uTorn * uSize.x * (2.0 * chance(4096u + uint(p.y * 48.0)) - 1.0)) / uSize.x;
  if (uCount > 0) {
    float band = rowAt(p.y, uBands, 2u);
    float left = mix(uFrom.x, uFrom.y, lot(band, 3u, 0.3)), right = mix(uTo.x, uTo.y, lot(band, 4u, 0.3));
    // One of which next to nothing is in the frame looks like a mistake.
    bool shows = min(right + slid, 1.0) - max(left + slid, 0.0) > 0.03;
    if (shows && lot(band, 5u, 0.0) < uPlenty && x >= left && x < right) {
      outColor = vec4(uColors[(int(band) + int(chance(6u) * float(uCount))) % uCount], 1.0);
      return;
    }
  }
  vec2 q = vec2(fract(x) * uSize.x, here().y);
  outColor = lot(row, 7u, 0.0) < uChanged ? readNew(q) : readOld(q);
}
`;

/** Bars of the same height, one of each colour, over the old picture or the new one. `uEnds` is where each begins and ends, in widths of the frame. */
export const BLOCKS_FRAG = `${BOTH}
uniform int uCount;
uniform vec3 uColors[${MOST_BARS}];
uniform vec2 uEnds[${MOST_BARS}];
uniform bool uAfter;
void main() {
  vec2 p = here() / uSize;
  int bar = min(int(p.y * float(uCount)), uCount - 1);
  if (p.x >= uEnds[bar].x && p.x < uEnds[bar].y) outColor = vec4(uColors[bar], 1.0);
  else outColor = uAfter ? readNew(here()) : readOld(here());
}
`;
