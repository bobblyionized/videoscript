/**
 * What a pass finds past the edges of a whole frame: the frame again, as in a
 * mirror. Nothing lies there, and what bends or gathers up a frame would bring
 * that in.
 *
 * `uFrame` is the size of the frame in texels, and 0 for anything that is not
 * one: past the edges of that it is clear. What is read stays half a texel
 * inside, for beyond the frame its target is empty.
 */
export const MIRROR = `uniform vec2 uFrame;
vec2 inFrame(vec2 p) {
  return uFrame.x > 0.0 ? clamp(uFrame - abs(mod(p, 2.0 * uFrame) - uFrame), vec2(0.5), uFrame - 0.5) : p;
}`;
