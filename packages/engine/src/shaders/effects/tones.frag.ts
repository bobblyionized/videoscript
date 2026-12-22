/**
 * What changes a picture's colours and leaves everything where it is. The edge
 * of a layer stays as it was: a colour is taken out of its alpha, changed, and
 * put back.
 *
 * `uCorner` is the point of the picture where the target begins, here and in
 * all other effects.
 */
import { HERE, from } from "../pass.glsl.js";

const TONE = `#version 300 es
precision highp float;
${from("Source")}
${HERE}
uniform vec2 uCorner;
out vec4 outColor;

/** How bright a colour is, as it is coded. */
float bright(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

/** Every colour as the grey that is as bright: what dots become that are too fine to be seen. */
export const GREY_FRAG = `${TONE}
void main() {
  vec4 own = readSource(here() + uCorner);
  outColor = vec4(vec3(bright(own.rgb)), own.a);
}
`;

/** Brightness to colour, looked up in a row of 256 premultiplied ones. */
export const MAP_FRAG = `${TONE}
${from("Row")}
void main() {
  vec4 own = readSource(here() + uCorner);
  outColor = own.a > 0.0 ? own.a * readRow(vec2(0.5 + 255.0 * min(bright(own.rgb) / own.a, 1.0), 0.5)) : vec4(0.0);
}
`;

/**
 * Four reads around a texel, half a texel away each: every one is the mean of
 * four. Together they make a value that the grain of eight bits does not show
 * in, and tell which way it rises and how fast. With both, the line where a
 * value is crossed can be drawn as soft as the edge of a shape: `crossed` is how
 * much of the texel lies beyond it.
 */
const AROUND = `
vec4 around[4];
void look(vec2 p) {
  for (int i = 0; i < 4; i++) around[i] = readSource(p + vec2(i & 1, i >> 1) - 0.5);
}
/** So much of eight bits is nothing: a flat colour that is right on the line is beyond it. */
const float NONE = 0.25 / 255.0;
float crossed(float over, vec2 rise) { return clamp((over + NONE) / max(length(rise), NONE) + 0.5, 0.0, 1.0); }
`;

/** One colour where it is darker than `uAt` and another where it is not, both premultiplied. */
export const THRESHOLD_FRAG = `${TONE}
${AROUND}
uniform float uAt;
uniform vec4 uBelow;
uniform vec4 uAbove;
void main() {
  vec2 p = here() + uCorner;
  float alpha = readSource(p).a;
  if (!(alpha > 0.0)) { outColor = vec4(0.0); return; }
  look(p);
  vec4 sum = around[0] + around[1] + around[2] + around[3];
  float middle = bright(sum.rgb) / sum.a;
  vec4 l;
  for (int i = 0; i < 4; i++) l[i] = around[i].a > 0.0 ? bright(around[i].rgb) / around[i].a : middle;
  outColor = alpha * mix(uBelow, uAbove, crossed(middle - uAt, 0.5 * vec2(l.y + l.w - l.x - l.z, l.z + l.w - l.x - l.y)));
}
`;

/** Every channel in `uSteps` steps. */
export const POSTERIZE_FRAG = `${TONE}
${AROUND}
uniform float uSteps;
void main() {
  vec2 p = here() + uCorner;
  vec4 own = readSource(p);
  if (!(own.a > 0.0)) { outColor = vec4(0.0); return; }
  look(p);
  vec4 sum = around[0] + around[1] + around[2] + around[3];
  vec3 colors[4];
  for (int i = 0; i < 4; i++) colors[i] = around[i].a > 0.0 ? around[i].rgb / around[i].a : sum.rgb / sum.a;
  vec3 across = 0.5 * (colors[1] + colors[3] - colors[0] - colors[2]), down = 0.5 * (colors[2] + colors[3] - colors[0] - colors[1]);
  float last = uSteps - 1.0;
  vec3 color;
  for (int k = 0; k < 3; k++) {
    vec2 rise = vec2(across[k], down[k]) * last;
    // Where it rises by a step from one texel to the next, there is an edge already, and the texel's own colour counts.
    float steep = min(length(rise), 1.0);
    float value = clamp(mix(sum[k] / sum.a, own[k] / own.a, steep), 0.0, 1.0) * last;
    float step = min(floor(value), last - 1.0);
    color[k] = (step + crossed(value - step - 0.5, rise * (1.0 - steep))) / last;
  }
  outColor = vec4(color * own.a, own.a);
}
`;

/** So much of the way to another colour, or with `uOpposite` to its own opposite. */
export const TOWARD_FRAG = `${TONE}
uniform bool uOpposite;
uniform vec3 uToward;
uniform float uShare;
void main() {
  vec4 own = readSource(here() + uCorner);
  outColor = vec4(mix(own.rgb, uOpposite ? own.a - own.rgb : own.a * uToward, uShare), own.a);
}
`;
