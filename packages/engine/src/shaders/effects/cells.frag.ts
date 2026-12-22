/**
 * What is one thing to a cell: coarse pixels, and the dots of a print. The
 * cells are squares of a grid that is laid from the middle of the layer, one of
 * them right on it, and that may be turned.
 *
 * First everything in each cell becomes one texel of a small picture
 * (`MEANS_FRAG`), and then the cells are drawn from that.
 */
import { DOTS } from "../dots.glsl.js";
import { HERE, from } from "../pass.glsl.js";

/** `uMiddle` is where the middle cell has its own, in the texels of what is read; `uTurn` the cosine and the sine of the grid's angle; `uSide` how wide a cell is. */
const GRID = `
uniform vec2 uMiddle;
uniform vec2 uTurn;
uniform float uSide;
/** The number of the cell that the first texel of the small picture stands for. */
uniform vec2 uFirst;
vec2 inCells(vec2 p) {
  p -= uMiddle;
  return vec2(uTurn.x * p.x + uTurn.y * p.y, uTurn.x * p.y - uTurn.y * p.x) / uSide;
}
vec2 fromCells(vec2 q) {
  return uMiddle + uSide * vec2(uTurn.x * q.x - uTurn.y * q.y, uTurn.y * q.x + uTurn.x * q.y);
}
`;

/** The mean of each cell, from `uTaps` reads each way; or with `uDots` the radius, in cells, of a dot that covers as much of it as the mean is dark. */
export const MEANS_FRAG = `#version 300 es
precision highp float;
precision highp int;
${from("Source")}
${HERE}
${GRID}
uniform int uTaps;
uniform bool uDots;
out vec4 outColor;

const float PI = 3.141592653589793;

float radiusFor(float share) {
  if (share <= 0.25 * PI) return sqrt(max(share, 0.0) / PI);
  // Dots as wide as their cells touch, and from there on they run into each other: what they cover is found, not worked out.
  float low = 0.5, high = 0.70710678;
  for (int i = 0; i < 12; i++) {
    float r = 0.5 * (low + high), h = sqrt(r * r - 0.25);
    if (2.0 * h + 2.0 * r * r * (asin(0.5 / r) - asin(h / r)) < share) low = r;
    else high = r;
  }
  // Black has no gaps, not even as wide as an edge is soft.
  return high + 0.05 * smoothstep(0.985, 1.0, share);
}

void main() {
  vec2 cell = uFirst + here() - 0.5;
  vec4 sum = vec4(0.0);
  for (int j = 0; j < uTaps; j++) for (int i = 0; i < uTaps; i++) sum += readSource(fromCells(cell + (vec2(i, j) + 0.5) / float(uTaps) - 0.5));
  sum /= float(uTaps * uTaps);
  if (!uDots) outColor = sum;
  else outColor = vec4(sum.a > 0.0 ? radiusFor(1.0 - min(dot(sum.rgb, vec3(0.2126, 0.7152, 0.0722)) / sum.a, 1.0)) : 0.0, 0.0, 0.0, 1.0);
}
`;

/** Every cell in its own colour. An edge between two of them that falls inside a texel is mixed from both. */
export const PIXELS_FRAG = `#version 300 es
precision highp float;
${from("Cells")}
${HERE}
${GRID}
uniform vec2 uCorner;
out vec4 outColor;
void main() {
  vec2 t = inCells(here() + uCorner) + 0.5;
  vec2 cell = floor(t), in01 = t - cell;
  // Read right in the middle of a texel, or between two of them on the last half texel before an edge.
  outColor = readCells(cell - uFirst + clamp(in01 * uSide, 0.0, 0.5) + clamp((in01 - 1.0) * uSide + 0.5, 0.0, 0.5));
}
`;

/** Black dots on white. The layer keeps its edge, and the dots are cut by it. */
export const DOTS_FRAG = `#version 300 es
precision highp float;
${from("Source")}
${from("Cells")}
${HERE}
${GRID}
uniform vec2 uCorner;
out vec4 outColor;

${DOTS}
void main() {
  vec4 own = readSource(here() + uCorner);
  if (!(own.a > 0.0)) { outColor = vec4(0.0); return; }
  vec2 q = inCells(here() + uCorner);
  vec4 radii;
  for (int i = 0; i < 4; i++) radii[i] = readCells(floor(q) + vec2(i & 1, i >> 1) - uFirst + 0.5).r;
  float both = shared(0.5 * (radii.x + radii.y + radii.z + radii.w)), share = 0.0;
  for (int i = 0; i < 4; i++) {
    share = joined(share, covered(distance(q, floor(q) + vec2(i & 1, i >> 1)) * uSide, radii[i] * uSide), both);
  }
  // Finer than three texels it cannot be shown: it goes over into the grey that it stands for.
  float dark = 1.0 - min(dot(own.rgb, vec3(0.2126, 0.7152, 0.0722)) / own.a, 1.0);
  outColor = vec4(vec3((1.0 - mix(share, dark, smoothstep(1.0 / 3.0, 0.5, 1.0 / uSide))) * own.a), own.a);
}
`;
