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
 */
export const FINISH_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uSize;
uniform float uSplit;
uniform float uGain;
uniform float uTemperature;
uniform float uContrast;
uniform float uSaturation;
uniform float uVignette;
uniform vec4 uFlash;
uniform float uGrain;
uniform uint uSeed;
out vec4 outColor;

// A 32-bit mixer with low bias ("lowbias32").
uint hash(uint x) {
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  x ^= x >> 16u;
  return x;
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = texelFetch(uScene, cell, 0).rgb;

  if (uSplit != 0.0) {
    float shift = uSplit / uSize.x;
    c.r = texture(uScene, vec2(uv.x - shift, uv.y)).r;
    c.b = texture(uScene, vec2(uv.x + shift, uv.y)).b;
  }

  c *= uGain;
  c *= vec3(1.0 + 0.2 * uTemperature, 1.0, 1.0 - 0.2 * uTemperature);
  c = max((c - 0.5) * uContrast + 0.5, 0.0);
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSaturation);

  // 0 at the centre of the frame, 1 in its corners, whatever its shape.
  float reach = length(uv - 0.5) * 1.41421356;
  c *= 1.0 - uVignette * smoothstep(0.3, 1.0, reach);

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
