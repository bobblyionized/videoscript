/** The finish of a frame, and of one that lies over another. */
import { LIGHT, SHOWN } from "./pass.glsl.js";

/** What of it a scene can have to itself, but for the first step: that one is a matter of what is read. */
const OWN = `uniform vec2 uSize;
uniform float uSplit;
uniform float uGain;
uniform float uTemperature;
uniform float uContrast;
uniform float uSaturation;
uniform float uVignette;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

// Steps 2 to 5: exposure, temperature, contrast, saturation.
vec3 grade(vec3 c) {
  c *= uGain;
  c *= vec3(1.0 + 0.2 * uTemperature, 1.0, 1.0 - 0.2 * uTemperature);
  c = max((c - 0.5) * uContrast + 0.5, 0.0);
  return mix(vec3(dot(c, LUMA)), c, uSaturation);
}

// Step 6: the vignette.
vec3 darkened(vec3 c) {
  // 0 at the centre of the frame, 1 in its corners, whatever its shape.
  float reach = length(gl_FragCoord.xy / uSize - 0.5) * 1.41421356;
  return c * (1.0 - uVignette * smoothstep(0.3, 1.0, reach));
}`;

/**
 * The finish pass: the whole frame, once, from the scene target to the canvas.
 *
 * The steps run in this order, each on the result of the one before:
 *
 *   1. rgb split    the red image moves `uSplit` output pixels right, the blue as far left
 *   2. exposure     multiply by `uGain` (2 to the power of the stops)
 *   3. temperature  -1..1: warm lifts red and lowers blue by up to a fifth, cool the reverse
 *   4. contrast     scale about mid grey (0.5)
 *   5. saturation   mix between the Rec.709 luma and the colour
 *   6. vignette     darken toward the corners; the middle of the frame is untouched
 *   7. flash        mix toward `uFlash.rgb` by `uFlash.a`
 *   8. grain        one value per pixel, the same for the three channels, spread by `uGrain`
 *
 * Colours are display values, as authored: nothing is converted to linear light.
 *
 * The grain is an integer hash of the pixel and the seed, so a frame is the
 * same on every GPU and every run. A grain of 0 skips it.
 *
 * With `uSketch` above 0 the pass draws the storyboard's look instead: pencil
 * on paper. Steps 2 to 5 are applied, so a scene that has faded to black is
 * dark on the board too. The split, the flash and the grain are left out: they
 * hide a layout and are none of it. So is the vignette, whose rings would
 * stand on the paper as shapes nobody drew. What is left is
 *
 *   fills  the luma, flattened to four even greys from 0.62 to 0.9
 *   lines  in #2a2a2a wherever the picture has an edge, found with a Sobel
 *          filter that reaches `uSketch` output pixels each way
 *   paper  the two multiplied onto #f3efe6
 *   wash   where the picture is strongly coloured, a marker of that colour over
 *          the fill, under the lines
 *
 * A line is drawn on the darker side of its edge, `uSketch` pixels wide, and
 * a dark stroke thinner than that is all line. So lines never run into each
 * other across a light gap, dark letters keep their shape, light ones stay
 * light inside an outline, and small text can be read.
 *
 * Without the wash a piece whose idea is one red dot would have no red dot. It
 * is for that, and not for the colour of everything: a colour whose strongest
 * and weakest channel are less than `WASH.x` apart (off-white, slate, wood) gets
 * none, one whose are `WASH.y` apart gets all of it. It is paler than the colour
 * and never as red as the arrows that are drawn on a board.
 *
 * An edge is a step in luma or, at half the weight, in any one channel: two
 * colours can have the same luma, and a card must not be missing from the
 * board because its colour is as bright as what is behind it. A step counts
 * for more the darker the picture is around it, as it does to the eye, so a
 * near-black card on black is outlined like a white one on off-white. What
 * goes on changing at the same pace on both sides (a gradient, a soft shadow)
 * is no edge: that much is taken off what the filter found.
 */
export const FINISH_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec4 uFlash;
uniform float uGrain;
uniform uint uSeed;
uniform int uSketch;
${OWN}
out vec4 outColor;

const vec3 PAPER = vec3(243.0, 239.0, 230.0) / 255.0;
const vec3 PENCIL = vec3(42.0 / 255.0);
const vec2 WASH = vec2(0.28, 0.5);

// A 32-bit mixer with low bias ("lowbias32").
uint hash(uint x) {
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  x ^= x >> 16u;
  return x;
}

// The picture at a pixel, for the sketch. The frame's border is no edge: outside it the picture goes on as it is there.
vec3 seen(ivec2 cell) {
  return clamp(grade(texelFetch(uScene, clamp(cell, ivec2(0), ivec2(uSize) - 1), 0).rgb), 0.0, 1.0);
}

// Of two changes, what they have in common: the smaller one where they go the same way, nothing where they do not.
vec3 shared(vec3 a, vec3 b) {
  return step(0.0, a * b) * sign(a) * min(abs(a), abs(b));
}

// The change d without what is only a slope: one that was there before it and goes on after it. An edge is flat on
// one side at least, and keeps all of its change. A side that turns back says nothing of the slope (the edge of a
// card, seen from its own shadow): there the other side is asked. Twice, because a shadow's slope is not even.
vec3 abrupt(vec3 d, vec3 before, vec3 after) {
  vec3 a = mix(before, after, vec3(lessThan(before * d, vec3(0.0))));
  vec3 b = mix(after, before, vec3(lessThan(after * d, vec3(0.0))));
  return d - shared(d, 2.0 * shared(a, b));
}

vec3 sketch(ivec2 cell) {
  int r = uSketch;
  vec3 nw = seen(cell + ivec2(-r, r));
  vec3 n = seen(cell + ivec2(0, r));
  vec3 ne = seen(cell + ivec2(r, r));
  vec3 w = seen(cell + ivec2(-r, 0));
  vec3 here = seen(cell);
  vec3 e = seen(cell + ivec2(r, 0));
  vec3 sw = seen(cell + ivec2(-r, -r));
  vec3 s = seen(cell + ivec2(0, -r));
  vec3 se = seen(cell + ivec2(r, -r));

  // The Sobel filter, over 4, so that a straight edge between two flat areas measures the step between them.
  vec3 dx = (ne + 2.0 * e + se - nw - 2.0 * w - sw) / 4.0;
  vec3 dy = (nw + 2.0 * n + ne - sw - 2.0 * s - se) / 4.0;
  dx = abrupt(dx, w - seen(cell - ivec2(3 * r, 0)), seen(cell + ivec2(3 * r, 0)) - e);
  dy = abrupt(dy, s - seen(cell - ivec2(0, 3 * r)), seen(cell + ivec2(0, 3 * r)) - n);
  vec3 channels = sqrt(dx * dx + dy * dy);
  float inLuma = length(vec2(dot(dx, LUMA), dot(dy, LUMA)));
  float edge = max(inLuma, 0.5 * max(channels.r, max(channels.g, channels.b)));

  // The same nine pixels in luma: the four across, the four in the corners, the one in the middle.
  float y = dot(here, LUMA);
  vec4 across = vec4(dot(w, LUMA), dot(e, LUMA), dot(n, LUMA), dot(s, LUMA));
  vec4 corners = vec4(dot(nw, LUMA), dot(se, LUMA), dot(ne, LUMA), dot(sw, LUMA));
  // A dark stroke thinner than the filter's reach is lighter on both sides, and a change on neither.
  vec4 opposite = vec4(min(across.x, across.y), min(across.z, across.w), min(corners.x, corners.y), min(corners.z, corners.w));
  edge = max(edge, max(max(opposite.x, opposite.y), max(opposite.z, opposite.w)) - y);

  // One level of 255 is no line even on black, so that a dark gradient is not drawn as its steps.
  float light = (dot(across, vec4(1.0)) + dot(corners, vec4(1.0)) + y) / 9.0;
  float line = smoothstep(0.017, 0.032, edge / (0.24 + 0.76 * light));

  // How far this pixel is on the darker side of what is around it: 1 is all the way. Where only the colour changes
  // neither side is darker, and both are drawn.
  vec4 most = max(across, corners);
  vec4 least = min(across, corners);
  float high = max(y, max(max(most.x, most.y), max(most.z, most.w)));
  float low = min(y, min(min(least.x, least.y), min(least.z, least.w)));
  float darker = (high - y) / max(high - low, 0.001);
  line *= mix(1.0, darker, smoothstep(0.2, 0.5, (high - low) / max(edge, 0.001)));

  // A hair up: a grey that is a boundary but for rounding falls on the same side on every GPU.
  float level = min(floor(y * 4.0 + 0.001), 3.0);
  vec3 fill = vec3(0.62 + 0.28 * level / 3.0);
  vec3 area = fill * PAPER;
  // The marker is the colour at its brightest, thinned with some white, so that a dark red is red too.
  float bright = max(here.r, max(here.g, here.b));
  float chroma = bright - min(here.r, min(here.g, here.b));
  if (chroma > WASH.x) area = mix(area, mix(here / bright, vec3(1.0), 0.2), 0.42 * smoothstep(WASH.x, WASH.y, chroma));
  return mix(area, PENCIL * PAPER, line);
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  if (uSketch > 0) {
    outColor = vec4(sketch(cell), 1.0);
    return;
  }

  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = texelFetch(uScene, cell, 0).rgb;

  if (uSplit != 0.0) {
    float shift = uSplit / uSize.x;
    c.r = texture(uScene, vec2(uv.x - shift, uv.y)).r;
    c.b = texture(uScene, vec2(uv.x + shift, uv.y)).b;
  }

  c = darkened(grade(c));

  c = mix(c, uFlash.rgb, uFlash.a);

  if (uGrain > 0.0) {
    // Rows are counted from the top so the pattern does not depend on which way up the target is stored.
    uint row = uint(int(uSize.y) - 1 - cell.y);
    uint h = hash(uint(cell.x) + hash(row + hash(uSeed)));
    c += (float(h >> 8u) / 16777216.0 - 0.5) * uGrain;
  }

  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

/**
 * Steps 1 to 6 for a picture that is clear where it has nothing, laid over
 * another that has its own already. What shows through is left as it is: each
 * channel is mixed in by how much there is of it, and where the split has moved
 * one past an edge the other two are what lies under them. What there is more of
 * than it covers is the light round something that glows, and is added.
 */
export const FINISH_OVER_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uOver;
uniform sampler2D uUnder;
${OWN}
${LIGHT}
${SHOWN}
out vec4 outColor;

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec3 under = texelFetch(uUnder, cell, 0).rgb;
  vec4 here = texelFetch(uOver, cell, 0);
  vec3 c = here.rgb, cover = vec3(here.a);
  if (uSplit != 0.0) {
    vec2 uv = gl_FragCoord.xy / uSize;
    float shift = uSplit / uSize.x;
    vec4 red = texture(uOver, vec2(uv.x - shift, uv.y)), blue = texture(uOver, vec2(uv.x + shift, uv.y));
    c = vec3(red.r, c.g, blue.b);
    cover = vec3(red.a, cover.g, blue.a);
  }
  vec3 light = max(c - cover, 0.0);
  c = mix(under, (c - light) / max(cover, 0.001), greaterThan(cover, vec3(0.001)));
  outColor = vec4(heldIn(mix(under, clamp(darkened(grade(c)), 0.0, 1.0), cover) + light), 1.0);
}
`;
