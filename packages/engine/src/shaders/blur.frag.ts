import { DITHER, HERE, KEPT, LIGHT, from, spread } from "./pass.glsl.js";

/** The most pairs of texels that the blur reads on each side of one. */
export const MAX_PAIRS = 8;

/**
 * Makes a picture half as large, or with a `uStep` of 1 copies it. `uCorner` is
 * the point of the picture where the target begins.
 *
 * Four reads, `uApart` from the middle each way. At half a texel that is the
 * mean of the four texels that become one, which keeps the most detail. Before
 * a blur it is three quarters, so that a texel takes 1, 3, 3 and 1 parts of
 * eight from the four on its line: a point keeps its place then, whichever
 * texel it falls on, and is spread by exactly as much.
 *
 * With `uLight` it keeps the light that the picture gives off, as linear light:
 * at 1 that of its bright parts in their own colours, at 2 that of a thing that
 * shines in `uColor` wherever there is anything of it. How bright a part is goes
 * by its strongest channel, for a pure blue is a light too.
 */
export const GATHER_FRAG = `#version 300 es
precision highp float;
${from("Source")}
${HERE}
${LIGHT}
${KEPT}
uniform float uStep;
uniform float uApart;
uniform vec2 uCorner;
uniform int uLight;
uniform vec3 uColor;
out vec4 outColor;

/** From the first of these on a colour shines, and from the second on all of it does. */
const vec2 BRIGHT = vec2(0.3, 0.75);

vec4 light(vec4 c) {
  if (uLight == 0 || !(c.a > 0.0)) return c;
  if (uLight == 2) return vec4(uColor * c.a, c.a);
  vec3 own = min(c.rgb / c.a, 1.0);
  return vec4(toLight(own) * c.a * smoothstep(BRIGHT.x, BRIGHT.y, max(own.r, max(own.g, own.b))), c.a);
}

void main() {
  vec2 p = here() * uStep + uCorner;
  vec2 d = vec2(uApart, -uApart);
  outColor = kept(0.25 * (light(readSource(p + d.xx)) + light(readSource(p + d.xy)) + light(readSource(p + d.yx)) + light(readSource(p + d.yy))));
}
`;

/**
 * A Gaussian along one axis, `uWay`. Two texels beside each other are one read
 * between them, nearer to the one that counts for more: `uPairs` holds, for
 * every such read, how far away it is and how much it counts, and it is taken on
 * both sides.
 */
export const GAUSS_FRAG = `#version 300 es
precision highp float;
${from("Source")}
${HERE}
${KEPT}
uniform vec2 uCorner;
uniform vec2 uWay;
uniform float uMiddle;
uniform int uCount;
uniform vec2 uPairs[${MAX_PAIRS}];
out vec4 outColor;
void main() {
  vec2 p = here() + uCorner;
  vec4 sum = uMiddle * readSource(p);
  for (int i = 0; i < uCount; i++) sum += uPairs[i].y * (readSource(p + uPairs[i].x * uWay) + readSource(p - uPairs[i].x * uWay));
  outColor = kept(sum);
}
`;

/**
 * A blurred picture at the size of what it was made from. `uSoftCorner` is the point of the target where it begins. A
 * whole frame is thinner towards its edge, for nothing comes in from outside: what there is of it counts for all.
 */
export const BLURRED_FRAG = `#version 300 es
precision highp float;
${from("Soft")}
${spread("Soft")}
${HERE}
${DITHER}
uniform vec2 uSoftCorner;
uniform float uStep;
uniform float uWhole;
out vec4 outColor;
void main() {
  vec4 soft = spreadSoft(here() - uSoftCorner, uStep);
  outColor = dithered(clamp(uWhole > 0.0 ? soft / soft.a : soft, 0.0, 1.0), here());
}
`;
