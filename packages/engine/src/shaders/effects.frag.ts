import { DITHER, HERE, LIGHT, from, spread } from "./pass.glsl.js";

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
 * channel. What is behind it is then lightened and in no channel darkened, and
 * on black it is exactly the sum. On the picture itself the light is added as
 * light adds up, in linear values, unless the glow has a colour of its own
 * (`uBehind`): that one stands behind the picture.
 *
 * Where there is more light than a screen can show, the colour stays what it is
 * and goes a little towards white (`shown`). Cut off channel by channel, a pink
 * would turn violet.
 */
export const GLOW_FRAG = `#version 300 es
precision highp float;
${from("Source")}
${Array.from({ length: HALOS }, (_, i) => `${from(`Soft${i}`)}\n${spread(`Soft${i}`)}`).join("\n")}
${HERE}
${DITHER}
${LIGHT}
uniform vec2 uCorner;
/** Of each blur, where it begins on the target, and how many times smaller it is. */
uniform vec3 uSofts[${HALOS}];
uniform float uWeights[${HALOS}];
uniform bool uBehind;
out vec4 outColor;

vec3 shown(vec3 light) {
  float most = max(1.0, max(light.r, max(light.g, light.b)));
  return mix(light / most, vec3(1.0), 0.4 * (1.0 - 1.0 / most));
}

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
