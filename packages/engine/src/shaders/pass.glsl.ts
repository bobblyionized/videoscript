/**
 * What the passes over a finished picture share: how one reads what it is
 * given, and how it writes a value that falls between two steps of eight bits.
 *
 * Every pass counts in texels, from the top left corner of its target or of
 * what it reads. See "../passes.ts" for who sets the uniforms.
 */

/**
 * A picture to read from: the function `readNAME(p)` gives what is at the point
 * p of it, mixed from the four texels around that. Past its end the last texel
 * goes on, which is a clear one unless the picture was cut off where nobody sees it.
 */
export const from = (name: string): string => `uniform sampler2D u${name};
uniform vec4 u${name}At;
vec4 read${name}(vec2 p) { return textureLod(u${name}, p * u${name}At.xy + u${name}At.zw, 0.0); }`;

/** Where a pass is on its target: the middle of the texel it is about to write. */
export const HERE = `uniform vec2 uSize;
vec2 here() { return vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y); }`;

/**
 * A colour on its way into eight bits: rounded up as often as it is near to the
 * next step, by a pattern that the eye does not find (Jimenez, 2014) and that is
 * the same on every frame. One number for the four channels keeps a
 * premultiplied colour under its alpha. What lies on a step but for what a half
 * float cannot hold stays there, so what is even stays even.
 *
 * With `uEven` it is rounded to the nearest step instead: the pencil of the
 * storyboard would draw the pattern.
 */
export const DITHER = `uniform bool uEven;
vec4 dithered(vec4 color, vec2 at) {
  float noise = uEven ? 0.5 : fract(52.9829189 * fract(dot(floor(at), vec2(0.06711056, 0.00583715))));
  vec4 steps = color * 255.0;
  vec4 whole = floor(steps + 0.5);
  return mix(floor(steps + noise), whole, lessThan(abs(steps - whole), vec4(0.13))) / 255.0;
}`;

/**
 * A colour on its way into half floats. A GPU may cut off what does not fit
 * instead of rounding it. One, come out a hair too small, would then lose a step
 * in every pass. With a quarter of a step more it stays what it is, either way.
 */
export const KEPT = `vec4 kept(vec4 color) { return color * (1.0 + 1.0 / 8192.0); }`;

/**
 * How far the shutter is open at a time from 0 to 1: more and more until the
 * moment of the frame, and then less and less. So what moves is strongest where
 * it is at the frame, and its smear fades out at both ends. With a shutter that
 * is open or shut and nothing in between, every stem of a letter becomes a flat
 * bar with hard ends, and a word looks like several copies of itself.
 */
export const OPENED = `float opened(float time) { return 1.0 - abs(2.0 * time - 1.0); }`;

/** Coded values to light, and back: the curve of sRGB. */
export const LIGHT = `vec3 toLight(vec3 c) { return mix(c / 12.92, pow((max(c, 0.0) + 0.055) / 1.055, vec3(2.4)), greaterThan(c, vec3(0.04045))); }
vec3 toCoded(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, greaterThan(c, vec3(0.0031308))); }`;

/**
 * More light than a screen can show, as the colour that it shows instead: it
 * stays what it is and goes a little towards white. Cut off channel by channel,
 * a pink would turn violet, and red light on white paper would end in a yellow rim.
 */
export const SHOWN = `vec3 shown(vec3 light) {
  float most = max(1.0, max(light.r, max(light.g, light.b)));
  return mix(light / most, vec3(1.0), 0.4 * (1.0 - 1.0 / most));
}
/** The same for coded values, of which some are more than 1. */
vec3 heldIn(vec3 c) { return max(c.r, max(c.g, c.b)) > 1.0 ? min(toCoded(shown(toLight(c))), 1.0) : c; }`;

/**
 * Reads a soft picture that is smaller than what it is spread over, without the
 * creases that a straight line from texel to texel has: a cubic B-spline, in
 * four reads. `step` is how many times smaller it is; at 1 it is read as it is.
 */
export const spread = (name: string): string => `vec4 spread${name}(vec2 p, float step) {
  if (step <= 1.0) return read${name}(p);
  vec2 q = p / step - 0.5;
  vec2 f = fract(q);
  vec2 base = floor(q) + 0.5;
  vec2 g = 1.0 - f;
  vec2 near = (g * g * g + 4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 far = 1.0 - near;
  vec2 low = base - 1.0 + (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0 / near;
  vec2 high = base + 1.0 + f * f * f / 6.0 / far;
  return near.y * (near.x * read${name}(vec2(low.x, low.y)) + far.x * read${name}(vec2(high.x, low.y)))
    + far.y * (near.x * read${name}(vec2(low.x, high.y)) + far.x * read${name}(vec2(high.x, high.y)));
}`;
