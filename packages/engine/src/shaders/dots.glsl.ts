/** Round dots on a grid, for the pattern of that name and for a halftone. */
export const DOTS = `
/**
 * How much of a pixel each of four dots covers whose middle is \`d\` pixels away. An edge is taken as straight on its way through the
 * pixel, and a dot has less than that says, by pi / 12 of a pixel in all. So it is drawn a little smaller, and one that
 * is smaller than the pixel fainter too, by as much as makes a dot of every size cover what it should. \`drawn\` is the
 * radius it is drawn with, for one that has the radius \`r\`, and \`covered\` is given that.
 */
float drawn(float r) { return r < 0.5773503 ? 0.8660254 * r : sqrt(r * r - 1.0 / 12.0); }
vec4 covered(vec4 d, vec4 drawn) {
  vec4 r = 1.1547005 * drawn;
  vec4 faint = mix(r / (0.4330127 * (1.0 + r * r)), vec4(1.0), step(0.5, drawn));
  return faint * clamp(min(drawn, d + 0.5) - max(-drawn, d - 0.5), 0.0, 1.0);
}
/** Dots that do not reach each other add up. Those that do, being wider than their cells, share something of a pixel, by the angle at which their edges cross. */
float shared(float wide) { return wide > 1.0 ? min(1.0, 2.0 - asin(1.0 / wide) * 1.2732395) : 0.0; }
float joined(float one, float other, float both) { return one + other - both * one * other; }
float together(vec4 dots, float both) { return clamp(joined(joined(dots.x, dots.y, both), joined(dots.z, dots.w, both), both), 0.0, 1.0); }
`;
