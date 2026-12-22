import { DITHER, HERE, from } from "../pass.glsl.js";

/**
 * A picture over its image in a mirror that lies below it. `uCorner` is the
 * point of the picture where the target begins; the rest is counted down the
 * picture. A row under the mirror (`uMirror`) shows the row that lies as far
 * above it, with `uOpacity` as far down as `uTop`, where the image of the
 * thing's lower edge is, and evenly less of it from there on, until `uLength`
 * farther down there is nothing.
 *
 * What hangs down past the mirror has no image above it, and what there is of
 * it between the mirror and `uTop` begins at nothing: the shadow of a card lies
 * across the mirror, and would have a line there. Where the picture covers
 * everything it stays as it is, to the last bit.
 */
export const REFLECT_FRAG = `#version 300 es
precision highp float;
${from("Source")}
${HERE}
${DITHER}
uniform vec2 uCorner;
uniform float uMirror;
uniform float uTop;
uniform float uLength;
uniform float uOpacity;
out vec4 outColor;
void main() {
  vec2 p = here();
  vec2 q = p + uCorner;
  vec4 own = readSource(q);
  float left = uOpacity * clamp(1.0 - (q.y - uTop) / uLength, 0.0, 1.0) * clamp((q.y - uMirror + 0.5) / max(uTop - uMirror, 1.0), 0.0, 1.0) * (1.0 - own.a);
  outColor = left > 0.0 ? dithered(own + left * readSource(vec2(q.x, 2.0 * uMirror - q.y)), p) : own;
}
`;
