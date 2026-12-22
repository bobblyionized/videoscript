/** Round dots on a grid, for the pattern of that name and for a halftone. */
export const DOTS = `
/**
 * How much of a pixel a dot covers whose middle is \`d\` pixels away. An edge is taken as straight on its way through the
 * pixel, and a dot has less than that says, by pi / 12 of a pixel in all. So it is drawn a little smaller, and one that
 * is smaller than the pixel fainter too, by as much as makes a dot of every size cover what it should.
 */
float covered(float d, float r) {
  float small = 0.8660254 * r;
  float reach = r < 0.5773503 ? small : sqrt(r * r - 1.0 / 12.0);
  float faint = r < 0.5773503 ? r / (0.4330127 * (1.0 + r * r)) : 1.0;
  return faint * clamp(min(reach, d + 0.5) - max(-reach, d - 0.5), 0.0, 1.0);
}
/** Dots that do not reach each other add up. Those that do, being wider than their cells, share something of a pixel, by the angle at which their edges cross. */
float shared(float wide) { return wide > 1.0 ? min(1.0, 2.0 - asin(1.0 / wide) * 1.2732395) : 0.0; }
float joined(float share, float one, float both) { return min(1.0, share + one - both * share * one); }
`;
