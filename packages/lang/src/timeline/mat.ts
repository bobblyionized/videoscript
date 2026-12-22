import type { Mat4 } from "./ir.js";

/**
 * 4x4 matrices as 16 numbers in column-major order (the layout WebGL expects).
 *
 * World axes: X runs right, Y runs down, Z runs away from the viewer.
 * Angles are degrees. Positive rotation about Z turns clockwise on screen;
 * positive rotation about Y sends the right edge away from the viewer;
 * positive rotation about X sends the top edge away from the viewer.
 */

const RAD = Math.PI / 180;

export function identity(): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

/** `a × b`: applying the result is the same as applying `b` first, then `a`. */
export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + row]! * b[col * 4 + k]!;
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

export function translation(x: number, y: number, z: number): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
}

export function scaling(x: number, y: number, z: number): Mat4 {
  return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
}

export function rotationX(deg: number): Mat4 {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1];
}

export function rotationY(deg: number): Mat4 {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
}

export function rotationZ(deg: number): Mat4 {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

export type Vec3 = [number, number, number];

/** Transforms a point by an affine matrix (no perspective divide). */
export function transformPoint(m: Mat4, p: Vec3): Vec3 {
  const [x, y, z] = p;
  return [
    m[0]! * x + m[4]! * y + m[8]! * z + m[12]!,
    m[1]! * x + m[5]! * y + m[9]! * z + m[13]!,
    m[2]! * x + m[6]! * y + m[10]! * z + m[14]!,
  ];
}

/** The way back of an affine matrix; null for one that leaves nothing of a space to come back from, as a scale of 0 does. */
export function inverse(m: Mat4): Mat4 | null {
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
  const det = a * (e * i - f * h) + b * (f * g - d * i) + c * (d * h - e * g);
  if (!(Math.abs(det) > 1e-12)) return null;
  const across = [(e * i - h * f) / det, (h * c - b * i) / det, (b * f - e * c) / det] as const;
  const down = [(g * f - d * i) / det, (a * i - g * c) / det, (d * c - a * f) / det] as const;
  const ahead = [(d * h - g * e) / det, (g * b - a * h) / det, (a * e - d * b) / det] as const;
  const back = (axis: 0 | 1 | 2): number => -(across[axis] * x + down[axis] * y + ahead[axis] * z);
  return [...across, 0, ...down, 0, ...ahead, 0, back(0), back(1), back(2), 1];
}

/**
 * Projects a point through a view-projection matrix. `x` and `y` are normalized
 * device coordinates after the divide; `w` is the depth in front of the camera.
 * A point at or behind the camera has `w <= 0` and its `x`, `y` are not meaningful.
 */
export function project(m: Mat4, p: Vec3): { x: number; y: number; w: number } {
  const [x, y, z] = p;
  const cx = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
  const cy = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
  const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
  const d = Math.abs(w) < 1e-9 ? 1e-9 : w;
  return { x: cx / d, y: cy / d, w };
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a: Vec3, fallback: Vec3): Vec3 => {
  const len = Math.hypot(a[0], a[1], a[2]);
  return len < 1e-9 ? fallback : [a[0] / len, a[1] / len, a[2] / len];
};

/**
 * View matrix for a camera at `eye` looking at `target`. Camera space keeps the
 * world's handedness: X right, Y down, Z forward. `up` is the direction that
 * should appear upward on screen (the world's up is `[0, -1, 0]`).
 */
export function lookAt(eye: Vec3, target: Vec3, up: Vec3): Mat4 {
  const forward = normalize(sub(target, eye), [0, 0, 1]);
  const right = normalize(cross(forward, up), [1, 0, 0]);
  const down = cross(forward, right);
  return [
    right[0], down[0], forward[0], 0,
    right[1], down[1], forward[1], 0,
    right[2], down[2], forward[2], 0,
    -dot(right, eye), -dot(down, eye), -dot(forward, eye), 1,
  ];
}

/**
 * Perspective projection with a focal length in pixels. A point at camera-space
 * depth `f` maps one to one onto a `width` x `height` frame. Y is flipped so the
 * top of the frame is +1 in normalized device coordinates, as WebGL expects.
 */
export function perspective(f: number, width: number, height: number, near: number, far: number): Mat4 {
  const a = (far + near) / (far - near);
  const b = (-2 * far * near) / (far - near);
  return [(2 * f) / width, 0, 0, 0, 0, (-2 * f) / height, 0, 0, 0, 0, a, 1, 0, 0, b, 0];
}
