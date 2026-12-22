/** What the camera does between two frames, in the words a person would use for it. */
import type { CameraPose } from "../timeline/camera.js";
import type { Vec3 } from "../timeline/mat.js";

/** A move that shifts the picture by less than this part of its size is not noticed: a zoom by 4 in 100, a turn by two degrees. */
const NOTICED = 0.018;
const MOST_WORDS = 2;

const RAD = Math.PI / 180;
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const between = (a: Vec3, b: Vec3): Vec3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];

/** The camera's right, down and ahead, halfway between two poses. */
function axes(a: CameraPose, b: CameraPose): [Vec3, Vec3, Vec3] {
  const row = (i: number): Vec3 => {
    const sum: Vec3 = [a.view[i]! + b.view[i]!, a.view[4 + i]! + b.view[4 + i]!, a.view[8 + i]! + b.view[8 + i]!];
    const length = Math.hypot(...sum);
    // Two that look in opposite directions have no middle: the first is as good as any.
    return length < 1e-6 ? [a.view[i]!, a.view[4 + i]!, a.view[8 + i]!] : [sum[0] / length, sum[1] / length, sum[2] / length];
  };
  return [row(0), row(1), row(2)];
}

/**
 * The camera's move from `a` to `b`, the largest part first. Each part is measured by how far it shifts the picture,
 * as a part of the picture's size, so that a pan and an orbit can be compared. `focal` is the focal length in pixels.
 *
 * What it looks at going sideways is a pan, and its eye going round what it looks at is an orbit. A camera that turns
 * on its spot changes the same angles as one that orbits, but its eye stays: that is a pan too.
 */
export function cameraWords(a: CameraPose, b: CameraPose, focal: number, width: number, height: number): string[] {
  const [right, down, ahead] = axes(a, b);
  const look = between(a.look, b.look);
  const eye = between(a.eye, b.eye);
  const distance = Math.sqrt(a.distance * b.distance);
  const pan = (dot(look, right) * focal) / distance / width;
  const tilt = (dot(look, down) * focal) / distance / height;
  // Coming nearer by half the distance makes everything twice as large, and so does a zoom to 200%: it is the same move.
  const push = Math.log(a.distance / Math.max(a.distance - dot(eye, ahead), a.distance / 100)) / 2;
  /** How far the eye goes round, by the angle it says and the way it goes: the smaller of the two, and none when they disagree. After more than half a circle it is coming back, and only the angle counts. */
  const round = (angle: number, way: number): number => {
    const arc = Math.abs(angle) * RAD;
    const gone = arc > Math.PI ? arc : angle * way > 0 ? Math.min(arc, Math.abs(way) / distance) : 0;
    return (Math.sign(angle) * gone) / 2;
  };
  const orbit = round(b.yaw - a.yaw, dot(eye, right));
  const rise = round(b.pitch - a.pitch, -dot(eye, down));
  const roll = ((b.roll - a.roll) * RAD) / 2;

  const moves: [number, string][] = [
    [push, push > 0 ? "pushes in" : "pulls back"],
    [pan, pan > 0 ? "pans right" : "pans left"],
    [tilt, tilt > 0 ? "tilts down" : "tilts up"],
    [orbit, orbit > 0 ? "orbits right" : "orbits left"],
    [rise, rise > 0 ? "rises" : "sinks"],
    [roll, "rolls"],
  ];
  return moves.filter(([by]) => Math.abs(by) > NOTICED).sort(([x], [y]) => Math.abs(y) - Math.abs(x)).slice(0, MOST_WORDS).map(([, words]) => words);
}
