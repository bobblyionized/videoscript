import { DITHER, HERE, LIGHT, SHOWN, from, spread } from "./pass.glsl.js";

/**
 * A picture on its shadow. `uCorner` is the point of the picture where the
 * target begins; `uSoft` is its blurred outline, `uStep` times smaller, whose
 * corner lies at `uSoftCorner` on the target once the shadow has been moved to
 * its place. The colour is premultiplied.
 *
 * Where the picture covers everything it stays as it is, to the last bit.
 */
export const SHADOW_FRAG = `#version 300 es
precision highp float;
${from("Source")}
${from("Soft")}
${spread("Soft")}
${HERE}
${DITHER}
uniform vec2 uCorner;
uniform vec2 uSoftCorner;
uniform float uStep;
uniform vec4 uColor;
out vec4 outColor;
void main() {
  vec2 p = here();
  vec4 own = readSource(p + uCorner);
  float shade = own.a < 1.0 ? clamp(spreadSoft(p - uSoftCorner, uStep).a, 0.0, 1.0) * (1.0 - own.a) : 0.0;
  outColor = shade > 0.0 ? dithered(own + uColor * shade, p) : own;
}
`;

/** So many blurs of its light make a glow. */
export const HALOS = 3;

/**
 * A picture with its light around it: some blurs of the light it gives off, each
 * wider than the one before, added up by `uWeights`.
 *
 * Beside the picture there is nothing that the light could be added to yet, so
 * it goes on its way as a colour whose alpha is no more than its weakest
 * channel. So it is added to what is behind it, and that may come to more than a
 * screen can show: `HELD_FRAG` sees to it. On the picture itself the light is
 * added as light adds up, in linear values, unless the glow has a colour of its
 * own (`uBehind`): that one stands behind the picture.
 */
export const GLOW_FRAG = `#version 300 es
precision highp float;
${from("Source")}
${Array.from({ length: HALOS }, (_, i) => `${from(`Soft${i}`)}\n${spread(`Soft${i}`)}`).join("\n")}
${HERE}
${DITHER}
${LIGHT}
${SHOWN}
uniform vec2 uCorner;
/** Of each blur, where it begins on the target, and how many times smaller it is. */
uniform vec3 uSofts[${HALOS}];
uniform float uWeights[${HALOS}];
uniform bool uBehind;
out vec4 outColor;

void main() {
  vec2 p = here();
  vec4 own = readSource(p + uCorner);
  vec3 light = max(vec3(0.0), ${Array.from({ length: HALOS }, (_, i) => `uWeights[${i}] * spreadSoft${i}(p - uSofts[${i}].xy, uSofts[${i}].z).rgb`).join(" + ")});
  vec3 beside = min(toCoded(shown(light)), 1.0);
  vec4 halo = vec4(beside, min(beside.r, min(beside.g, beside.b)));
  vec4 lit = own;
  if (!uBehind && own.a > 0.0) lit = vec4(own.a * min(toCoded(shown(toLight(min(own.rgb / own.a, 1.0)) + light)), 1.0), own.a);
  outColor = dithered(lit + (1.0 - own.a) * halo, p);
}
`;

/**
 * A picture on which light was added up in half floats, as a screen shows it.
 * What is no brighter than white stays as it is, to the last bit. The rest keeps
 * its hue: on light paper a red glow is a red tint, for paper cannot get any
 * lighter, and everything else in it gets darker beside the red.
 */
export const HELD_FRAG = `#version 300 es
precision highp float;
${from("Source")}
${HERE}
${DITHER}
${LIGHT}
${SHOWN}
out vec4 outColor;
void main() {
  vec4 seen = readSource(here());
  outColor = dithered(vec4(heldIn(seen.rgb), seen.a), here());
}
`;
