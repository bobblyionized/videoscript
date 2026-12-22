/**
 * Chance, for shaders. All of it is made from whole numbers, by arithmetic that
 * rounds nothing, so every GPU draws the same.
 *
 * Whoever uses it says so with `precision highp int;` and has a `uniform uint uSeed;`.
 */

export const HASH = `
/** A whole number that looks like chance, made from another ("lowbias32"). */
uint hash(uint x) {
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  x ^= x >> 16u;
  return x;
}
`;

export const CORNERS = `${HASH}
/**
 * One for each corner of a cell: top left, top right, bottom left, bottom right. They are made for speed: a GPU takes
 * several steps for a product of two long whole numbers and one for a long and a short one, and noise needs a corner
 * twelve times for each pixel. With two products to a corner, neighbours, layers and seeds have nothing in common that
 * could be measured. With one there were waves.
 */
uvec4 corners(vec2 cell, uint layer) {
  uint start = hash(uSeed * 31u + layer);
  uvec2 at = uvec2(ivec2(cell));
  uvec2 x = (at.x + start) * 0x5f35u + uvec2(0u, 0x5f35u), y = (at.y + (start >> 16u)) * 0x9e3bu + uvec2(0u, 0x9e3bu);
  uvec4 h = x.xyxy + ((y << 16u) | (y >> 16u)).xxyy;
  h = (h ^ (h >> 15u)) * 0xb5a7u;
  h = (h ^ (h >> 13u)) * 0x6a4du;
  return h ^ (h >> 16u);
}
`;

/** Turns one layer of noise against the next, so that their cells do not line up. */
export const ASKEW = `const mat2 ASKEW = mat2(0.8, 0.6, -0.6, 0.8);`;

/** The value between the four corners of a cell. */
export const BETWEEN = `float between(vec4 corner, vec2 u) { return mix(mix(corner.x, corner.y, u.x), mix(corner.z, corner.w, u.x), u.y); }`;
