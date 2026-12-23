/**
 * Whose frame it is, and where the camera is on it.
 *
 * A scene has tracks for what it sets of the camera and the finish; what it
 * does not set is the piece's. So a cut between two scenes is no jump on a
 * track: a frame belongs to one scene, and all of it is read there, the two
 * ends of its shutter as well. While one scene takes over from another a frame
 * has two pictures, and each of them belongs to one.
 */
import type { Mat4, SceneInfo, Timeline, Track, Tracks } from "./ir.js";
import { lookAt, multiply, perspective, type Vec3 } from "./mat.js";
import { evalTrackFrom } from "./tracks.js";

const RAD = Math.PI / 180;
const MIN_ZOOM = 0.001;
const MAX_ZOOM = 1000;
const MAX_PITCH = 89;
/**
 * Nothing is seen that is nearer to a camera than this part of the way to what it looks at. A sheet that all but touches
 * the eye would cover half the frame, though it is seen from its edge.
 */
export const NEAREST = 1 / 100;
const FAR = 1e6;

/** Frames each side of the frame time that the shutter is open: a 180-degree shutter, centred. */
export const SHUTTER = 0.25;

/** The scenes that are seen at a time, the older one first: two during a transition, none where there is no scene. */
export function scenesAt({ scenes }: Pick<Timeline, "scenes">, frame: number): [] | [SceneInfo] | [SceneInfo, SceneInfo] {
  const i = scenes.findIndex((s) => frame >= s.start && frame < s.end);
  const [scene, next] = i < 0 ? [] : [scenes[i], scenes[i + 1]];
  if (scene === undefined) return [];
  return next !== undefined && next.transition !== null && frame >= next.start ? [scene, next] : [scene];
}

/** When a scene takes over from the one before it: when it begins, or in the middle of the transition into it. */
export const takesOver = ({ start, transition }: SceneInfo): number => (transition === null ? start : start + transition.length / 2 - 0.5);

/** The scene a time belongs to; null where there is none. Of two that are seen it is the older one until the next one takes over. */
export function sceneAt(tl: Pick<Timeline, "scenes">, frame: number): SceneInfo | null {
  const [scene = null, next] = scenesAt(tl, frame);
  return next !== undefined && frame >= takesOver(next) ? next : scene;
}

/** The tracks of the camera that hold in a scene. */
export const cameraTracks = (tl: Timeline, scene: SceneInfo | null): Tracks => (scene === null ? tl.camera.tracks : { ...tl.camera.tracks, ...scene.camera });
/** The tracks of the finish that hold in a scene. */
export const finishTracks = (tl: Timeline, scene: SceneInfo | null): Tracks => (scene === null ? tl.finish : { ...tl.finish, ...scene.finish });

/** What a camera has before it. */
export interface Sight {
  /** The world as the camera has it: X right, Y down, Z ahead. */
  view: Mat4;
  /** How far ahead of it something has to be to be seen. */
  near: number;
}

/** The camera at one time. */
export interface CameraPose extends Sight {
  eye: Vec3;
  /** The point it looks at, and how far that is from its eye. */
  look: Vec3;
  distance: number;
  /** Degrees. */
  yaw: number;
  pitch: number;
  roll: number;
  viewProj: Mat4;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The focal length of the piece's lens, in output pixels: how far from the camera a thing is seen as large as it is. */
export const focalOf = (tl: Timeline): number => (tl.camera.lens * tl.width) / 36;

function poseOf(tl: Timeline, t: Tracks, at: number, from: number): CameraPose {
  const value = (track: Track | undefined, fallback: number): number => evalTrackFrom(track, at, from, fallback);
  const look: Vec3 = [value(t.lookX, tl.width / 2), value(t.lookY, tl.height / 2), value(t.lookZ, 0)];
  const zoom = clamp(value(t.zoom, 1), MIN_ZOOM, MAX_ZOOM);
  const yaw = value(t.yaw, 0) * RAD;
  const pitch = clamp(value(t.pitch, 0), -MAX_PITCH, MAX_PITCH) * RAD;
  const roll = value(t.roll, 0) * RAD;
  const f = focalOf(tl);
  const d = f / zoom;
  const eye: Vec3 = [
    look[0] + d * Math.sin(yaw) * Math.cos(pitch),
    look[1] - d * Math.sin(pitch),
    look[2] - d * Math.cos(yaw) * Math.cos(pitch),
  ];
  // Camera axes without roll, then the up vector turned about the view axis.
  // Positive roll turns the picture clockwise, so the camera turns the other way.
  const base = lookAt(eye, look, [0, -1, 0]);
  const right0: Vec3 = [base[0]!, base[4]!, base[8]!];
  const down0: Vec3 = [base[1]!, base[5]!, base[9]!];
  const s = Math.sin(roll);
  const c = Math.cos(roll);
  const up: Vec3 = [-(right0[0] * s + down0[0] * c), -(right0[1] * s + down0[1] * c), -(right0[2] * s + down0[2] * c)];
  const view = lookAt(eye, look, up);
  const near = d * NEAREST;
  return { eye, look, distance: d, yaw: yaw / RAD, pitch: pitch / RAD, roll: roll / RAD, view, near, viewProj: multiply(perspective(f, tl.width, tl.height, near, FAR), view) };
}

/**
 * The camera at time `at`, as seen from frame `from`: a cut between the two is not crossed (see `evalTrackFrom`), and it
 * is the camera of the frame's scene, unless another one is given.
 */
export function cameraPose(tl: Timeline, at: number, from = at, scene: SceneInfo | null = sceneAt(tl, from)): CameraPose {
  return poseOf(tl, cameraTracks(tl, scene), at, from);
}

/** The camera of a piece in which nothing is set: it stands straight before the frame, and sees what is at depth 0 as it is. */
export const cameraAtRest = (tl: Timeline): CameraPose => poseOf(tl, {}, 0, 0);

/** Camera position and combined view-projection matrix at a (possibly fractional) frame, of the scene the frame belongs to or of the one given. */
export function cameraAt(tl: Timeline, frame: number, scene?: SceneInfo): { eye: Vec3; viewProj: Mat4 } {
  const { eye, viewProj } = cameraPose(tl, frame, frame, scene);
  return { eye, viewProj };
}
