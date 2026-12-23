/**
 * From one scene to the next: each of these reads two finished pictures of the
 * whole frame, the one before and the one after, and writes what is between.
 */
import { HASH } from "./noise.glsl.js";
import { DITHER, HERE, LIGHT, OPENED, from, spread } from "./pass.glsl.js";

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

/** So many rows a strip can be cut into, and so many pieces of it can be out of place. */
export const MOST_CUTS = 100;
export const MOST_PIECES = 8;

/**
 * One long strip that runs to the left through the frame: the old picture, bars
 * of colour, the new picture. It is cut into rows, and each shows another moment
 * of its way. Where the edges are at a moment is worked out here as `edgesAt`
 * does it in "../strip.ts", which says what the rows and the pieces are.
 *
 * To the right it runs as in a mirror (`uMirror`), and up as to the left with the
 * frame lying on its side (`uDown`): then what is called a row here is a column.
 *
 *   uRow      down to where a row goes, its moment, and how far the new picture
 *             stays behind the last bar there
 *   uPiece    a piece of the frame that is out of place, and its moment
 *   uTorn     how far the edges are torn; 0 for not at all
 *   uOpen     how much of the way goes by while the shutter is open
 *   uEdge     where in the strip each bar begins, and last the new picture
 */
export const SCRAMBLE_THROUGH_FRAG = `${BOTH}
${HASH}
${DITHER}
uniform uint uSeed;
uniform bool uMirror;
uniform bool uDown;
uniform int uRows;
uniform vec3 uRow[${MOST_CUTS}];
uniform int uPieces;
uniform vec4 uPiece[${MOST_PIECES}];
uniform float uPieceAt[${MOST_PIECES}];
uniform float uTorn;
uniform float uOpen;
uniform float uSliver;
uniform int uCount;
uniform float uEdge[${MOST_BARS + 1}];
uniform vec3 uColors[${MOST_BARS}];

/** Of a picture that rushes by, two samples are this many pixels apart: with a read between two pixels each of them counts. Only a smear that is longer than the most of them reach has wider gaps. */
const float APART = 2.0;
const int LEAST = 8, MOST = 96;

float edge(int bar, float at) {
  float u = clamp((at - 0.03) / 0.92, 0.0, 1.0);
  return 1.0 + uEdge[bar] - u * u * (3.0 - 2.0 * u) * (1.0 + uEdge[uCount]);
}
float chance(uint of) { return float(hash(uSeed * 31u + of) >> 8u) / 16777216.0; }
/** A line that goes up and down, from -1 to 1, once in about each two whole steps. */
float ragged(float y, uint use) {
  float from = floor(y), on = y - from;
  return 2.0 * mix(chance(use + uint(from)), chance(use + uint(from) + 1u), on * on * (3.0 - 2.0 * on)) - 1.0;
}

${OPENED}

/** What stands so far from the side that the strip runs to, on a frame that is so long that way. */
vec2 seenAt(float x, float size) {
  float along = uMirror ? size - x : x;
  return uDown ? vec2(here().x, along) : vec2(along, here().y);
}

void main() {
  vec2 p = uDown ? here().yx / uSize.yx : here() / uSize;
  float size = uDown ? uSize.y : uSize.x;
  if (uMirror) p.x = 1.0 - p.x;
  int row = 0, last = uRows - 1;
  while (row < last) {
    int middle = (row + last) / 2;
    if (p.y < uRow[middle].x) last = middle; else row = middle + 1;
  }
  float at = uRow[row].y, gap = uRow[row].z;
  vec2 seen = vec2(0.0, 1.0);
  for (int i = 0; i < uPieces; i++) {
    vec4 piece = uPiece[i];
    if (all(greaterThanEqual(p, piece.xy)) && all(lessThan(p, piece.xy + piece.zw))) { at = uPieceAt[i]; gap = 0.0; seen = clamp(vec2(piece.x, piece.x + piece.z), 0.0, 1.0); }
  }
  float x = p.x;
  if (uTorn > 0.0) x += uTorn * (0.55 * ragged(p.y * 90.0, 4096u) + 0.45 * ragged(p.y * 260.0, 8192u));

  // Which part of the strip this is: -1 the old picture, then the bars, and the new picture after them. What is next to
  // nothing of one is given to the one before it, or to the first of all.
  int part = -2, widest = -1;
  float begins = -9.0, most = 0.0;
  for (int i = -1; i <= uCount; i++) {
    float ends = i < uCount ? edge(i + 1, at) : 9.0, wide = min(ends, seen.y) - max(begins, seen.x);
    if (wide > uSliver && (part == -2 || x >= begins)) part = i;
    if (wide > most) { most = wide; widest = i; }
    begins = ends;
  }
  if (part == -2) part = widest;
  if (part >= 0 && part < uCount) { outColor = vec4(uColors[part], 1.0); return; }

  float home = edge(uCount, at), stays = min(1.0, home + min(gap, 1.25 * home));
  bool next = part == uCount && (x >= stays || stays - home <= uSliver);
  // The old picture leaves with the strip, and a picture is soft from its own speed. What is left of the old one behind the bars stands where it was.
  float gone = next ? -stays : part < 0 ? 1.0 - edge(0, at) : 0.0, open = 0.5 * uOpen;
  float soft = next || part < 0 ? size * (edge(0, at - open) - edge(0, at + open)) : 0.0;
  float from = x * size + round(size * gone);
  if (soft < 1.0) { outColor = next ? readNew(seenAt(from, size)) : readOld(seenAt(from, size)); return; }
  int taps = clamp(int(ceil(soft / APART)), LEAST, MOST);
  vec4 sum = vec4(0.0);
  float light = 0.0;
  for (int i = 0; i < taps; i++) {
    float time = (float(i) + 0.5) / float(taps), lets = opened(time);
    vec2 one = seenAt(from + soft * (time - 0.5), size);
    light += lets;
    sum += lets * (next ? readNew(one) : readOld(one));
  }
  outColor = dithered(vec4(sum.rgb / light, 1.0), here());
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
