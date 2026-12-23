import { OPENED } from "./pass.glsl.js";

/**
 * The box of a panel: cuts a finished picture to it, and draws the line along
 * its edge.
 *
 * Every pixel gets the part of it that lies in the box, worked out and not
 * sampled, so an edge that creeps by a hundredth of a pixel a frame creeps on
 * the screen too. In a round corner that is the part of a pixel on one side of
 * a straight line, the tangent of the circle beside it.
 *
 * A box that moves while the shutter is open is taken at `uTimes` times, evenly
 * spread from open to close, and the parts are averaged as those of a layer are:
 * each counts for as much as the shutter is open then.
 *
 * `uLine` is half the width of the line, or less than 0 for the whole box.
 * Boxes are `x0, y0, x1, y1` in pixels of the target, counted from the top
 * left as everywhere else.
 */
export const BOX_FRAG = `#version 300 es
precision highp float;
uniform vec4 uOpen;
uniform vec4 uClose;
uniform vec2 uRadius;
uniform int uTimes;
uniform float uLine;
uniform vec4 uColor;
uniform vec2 uSize;
out vec4 outColor;

/** How much of a pixel lies on one side of a line that passes its middle at the distance d; n is square to the line. */
float side(float d, vec2 n) {
  n = abs(n);
  float a = max(n.x, n.y);
  float b = min(n.x, n.y);
  float whole = 0.5 * (a + b);
  float t = abs(d);
  float part = t >= whole ? 1.0 : t <= 0.5 * (a - b) ? 0.5 + t / a : 1.0 - (whole - t) * (whole - t) / (2.0 * a * b);
  return d >= 0.0 ? part : 1.0 - part;
}

/** How much of the pixel around p lies in a box with round corners. */
float inside(vec2 p, vec4 box, float radius) {
  vec2 on = clamp(min(p + 0.5, box.zw) - max(p - 0.5, box.xy), 0.0, 1.0);
  float part = on.x * on.y;
  if (radius > 0.0) {
    vec2 q = abs(p - 0.5 * (box.xy + box.zw)) - (0.5 * (box.zw - box.xy) - radius);
    float away = length(q);
    if (q.x > 0.0 && q.y > 0.0 && away > 0.0) part = min(part, side(radius - away, q / away));
  }
  return part;
}

${OPENED}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  float sum = 0.0;
  float light = 0.0;
  for (int i = 0; i < uTimes; i++) {
    float t = (float(i) + 0.5) / float(uTimes);
    float lets = opened(t);
    light += lets;
    vec4 box = mix(uOpen, uClose, t);
    float radius = mix(uRadius.x, uRadius.y, t);
    if (uLine < 0.0) {
      sum += lets * inside(p, box, radius);
      continue;
    }
    vec4 line = vec4(-uLine, -uLine, uLine, uLine);
    // The outer edge of a sharp corner is sharp too.
    float outer = inside(p, box + line, radius > 0.0 ? radius + uLine : 0.0);
    vec4 hole = box - line;
    sum += lets * (outer - (hole.z > hole.x && hole.w > hole.y ? inside(p, hole, max(0.0, radius - uLine)) : 0.0));
  }
  outColor = uColor * (sum / light);
}
`;
