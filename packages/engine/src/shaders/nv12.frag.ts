/**
 * Turns a finished frame into the bytes a video encoder takes: NV12, which is
 * the luma of every pixel and then, for every two by two pixels, one pair of
 * chroma values. The colours are BT.709 in video range: luma from 16 to 235,
 * chroma from 16 to 240 around 128. That is what every player takes a video of
 * this size to be, whether or not it reads what the file says.
 *
 * The target is four bytes to a texel: `ceil(width / 4)` texels wide and half
 * as high again as the frame. Read back from the first row on, it is the frame
 * from its top row down, then the chroma rows.
 *
 *   rows 0 to height - 1            Y Y Y Y
 *   rows height to 1.5 height - 1   U V U V
 *
 * A chroma value belongs to the left pixel of its pair and lies between the
 * two rows, as H.264 has it unless told otherwise. So it is taken from three
 * pixels across (a quarter, a half, a quarter) in both rows.
 *
 * `uFrame` is stored bottom row first, as WebGL draws.
 */
export const NV12_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uFrame;
uniform ivec2 uSize;
out vec4 outBytes;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

// The frame's pixel at column x of row y, counted from the top. Beside the frame it goes on as it is at the edge.
vec3 pixel(int x, int y) {
  return texelFetch(uFrame, ivec2(clamp(x, 0, uSize.x - 1), uSize.y - 1 - y), 0).rgb;
}

float luma(int x, int y) {
  return (16.0 + 219.0 * dot(pixel(x, y), LUMA)) / 255.0;
}

vec2 chroma(int x, int y) {
  vec3 c = (pixel(x - 1, y) + 2.0 * pixel(x, y) + pixel(x + 1, y) + pixel(x - 1, y + 1) + 2.0 * pixel(x, y + 1) + pixel(x + 1, y + 1)) / 8.0;
  float grey = dot(c, LUMA);
  return (128.0 + 224.0 * vec2((c.b - grey) / 1.8556, (c.r - grey) / 1.5748)) / 255.0;
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  int x = cell.x * 4;
  if (cell.y < uSize.y) {
    outBytes = vec4(luma(x, cell.y), luma(x + 1, cell.y), luma(x + 2, cell.y), luma(x + 3, cell.y));
  } else {
    int y = (cell.y - uSize.y) * 2;
    outBytes = vec4(chroma(x, y), chroma(x + 2, y));
  }
}
`;

/** One triangle that covers the target, from nothing but the number of the vertex. */
export const COVER_VERT = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;
