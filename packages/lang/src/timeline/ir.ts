/**
 * The timeline: what the compiler produces and everything downstream consumes.
 * Plain data only, so it can be hashed, sent to a Worker, and saved as JSON.
 *
 * Units: positions and sizes are output pixels, times are frames, angles are
 * degrees, colours are RGBA in 0..1.
 */

import type { Box } from "./path.js";

export type RGBA = [number, number, number, number];

/** A 4x4 matrix as 16 numbers in column-major order. */
export type Mat4 = number[];

export type EaseSpec =
  | { kind: "bezier"; p: [number, number, number, number] }
  | { kind: "spring"; mass: number; stiffness: number; damping: number }
  | { kind: "fn"; name: "bounce" | "shakeDecay" }
  | { kind: "hold" };

/** One keyframe. `ease` shapes the segment that ends at this key; without it the segment is linear. */
export interface Key {
  f: number;
  v: number;
  ease?: EaseSpec;
}

/** A motion without an end, added to what the keys say. */
export interface Move {
  /** A sway is a sine. A wiggle is seeded noise that changes its mind about once in a period. */
  kind: "wiggle" | "sway";
  /** The furthest it goes to either side. */
  amount: number;
  /** Frames. */
  period: number;
  /** The frame at which it sets out, from where the keys have the value. */
  from: number;
  /** For a wiggle: another seed is another way. */
  seed: number;
}

/** Keys sorted by frame. Without any, the value is the one the property has when nothing is set. */
export interface Track {
  keys: Key[];
  /**
   * The keys then run from 0 to 1 and say how far along a line the value is: a smooth one through the values `v` at the
   * places `at`, which run from 0 to 1 as well. Past its ends it goes straight on.
   */
  curve?: { at: number[]; v: number[] };
  moves?: Move[];
}

export type Tracks = Record<string, Track>;

export type BlendMode = "normal" | "add" | "screen" | "multiply";

export interface GradientStop {
  at: number;
  color: RGBA;
}

export type Paint =
  | { kind: "solid"; color: RGBA }
  | { kind: "linear"; stops: GradientStop[]; angle: number }
  | { kind: "radial"; stops: GradientStop[] };

export type ShapeSpec =
  | { kind: "rect"; w: number; h: number; radius: number }
  | { kind: "ellipse"; w: number; h: number }
  | { kind: "poly"; sides: number; r: number }
  | { kind: "star"; points: number; r: number; inner: number }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number }
  | { kind: "path"; d: string }
  /**
   * Letters: the text of a layer, or the piece of it that the layer is. `size` is the font size in output pixels, `w` and `h`
   * the box, and each glyph is an outline of `Timeline.glyphs`, by its key, with the place of its origin in the box: on
   * the baseline, at the letter's left. What has no ink, a space, is not listed. A piece of a text says with `at` where the
   * corner of its box is in the box of the whole: drawn on the same grid of pixels it looks, at rest, as it would in one layer.
   */
  | { kind: "glyphs"; size: number; w: number; h: number; glyphs: { g: string; x: number; y: number }[]; at?: { x: number; y: number } };

export interface Stroke {
  color: RGBA;
  width: number;
  dash: number[] | null;
}

export interface Source {
  id: string;
  kind: "image" | "audio";
  path: string;
  /** Seconds. 0 for images. */
  duration: number;
  width: number;
  height: number;
}

export type LayerKind = "shape" | "text" | "image" | "group" | "backdrop";

/** Where a layout has put a child. What the child says of its own place counts from there. */
export type Slot =
  | { x: number; y: number; z: number; rotate: number }
  /**
   * On the ring that its parent is, whose tracks `radius` and `turn` say how wide it is and how far it has gone round.
   * `ring` is the child's angle on it in degrees, clockwise from the right. With `up` the child stays upright, with
   * `out` its head points away from the middle, and with `camera` it faces the camera, however the ring lies.
   */
  | { ring: number; face: "up" | "out" | "camera" };

/** What can be done to a finished picture. */
export type EffectKind = "shadow" | "glow";

/** An effect on a picture. A picture has them in the order in which they are applied. */
export interface Effect {
  kind: EffectKind;
  /** Its numbers, in an order that belongs to its kind. */
  values: number[];
  /** Those that change over time, by their place in `values`. */
  tracks: Record<number, Track>;
  colors: RGBA[];
  /** After how many frames what is random about it is drawn again; 0 for never. */
  every: number;
  seed: number;
  /** It acts from this frame on; 0 for all along. */
  from: number;
}

/**
 * Track names on a layer:
 *   every layer: posX posY posZ scaleX scaleY rotate tiltX tiltY opacity blur
 *   inside a panel also: posXShare posYShare wShare hShare, shares of the panel's box, added to posX posY w h
 *   added to those: dx dy dz dRotate dTiltX dTiltY, and multiplied with them: dScale dOpacity
 *   a panel, which is a group with a shape, also: w h radius fillR fillG fillB fillA
 *   shapes also: w h radius trimStart trimEnd fillR fillG fillB fillA
 *   a ring, which is a group: radius turn
 */
export interface Layer {
  id: string;
  kind: LayerKind;
  /** ID of the enclosing group, if any. */
  parent: string | null;
  /** Name of the scene the layer belongs to; null for layers that last the whole piece. */
  scene: string | null;
  /** ID of the element the layer is a piece of, when one element is made of several: the letters of a text. */
  of: string | null;
  /** What it says, for captions and checks; null for what has no words. A text made of several layers is a group with all its words, and each layer in it has its own. */
  words: string | null;
  /** Frames, [start, end). */
  start: number;
  end: number;
  /** What a shape or a text is the outline of. */
  shape: ShapeSpec | null;
  /** Source ID for images. */
  source: string | null;
  fill: Paint | null;
  /** What the fill runs over, from the left and the top of the layer's own box, when that is not the box itself: the whole text for a piece of it. */
  paintBox: Box | null;
  stroke: Stroke | null;
  tracks: Tracks;
  /** Null for a layer whose place is all its own. */
  slot: Slot | null;
  /** Anchor inside the layer's own box, 0..1. */
  anchorX: number;
  anchorY: number;
  blend: BlendMode;
  motionBlur: boolean;
  /** Frames: its time, and that of what is in it, moves in steps this long, counted from its start. Null for time that runs smoothly. */
  step: number | null;
  /** Seen as if the camera had never moved. */
  fixed: boolean;
  /** Drawn after everything with a lower number, whatever its depth. */
  z: number;
  /** For a panel: nothing of what is in it is drawn outside its shape. */
  clip: boolean;
  /** For a group: what is in it is drawn as one flat picture, which is then placed in the scene. */
  flat: boolean;
  /** Only what another layer covers of it is drawn, or only what that one leaves free. That layer itself is not drawn. */
  mask: { layer: string; invert: boolean } | null;
  effects: Effect[];
}

export interface AudioClip {
  source: string;
  /** Frame at which the clip starts on the timeline. */
  start: number;
  /** Seconds into the source at that frame. */
  sourceIn: number;
  gainDb: number;
}

export type TransitionKind = "fade" | "blur" | "wipe" | "zoom" | "glow" | "scramble" | "blocks";

/** How a scene takes over from the one before it, while both can be seen. */
export interface Transition {
  kind: TransitionKind;
  /** Frames: the scene starts so long before the other one ends. */
  length: number;
  ease: EaseSpec | null;
  /** Its numbers, in an order that belongs to its kind. */
  values: number[];
  colors: RGBA[];
  seed: number;
}

export interface SceneInfo {
  name: string;
  /** Frames, [start, end). */
  start: number;
  end: number;
  intent: string | null;
  notes: string[];
  /** Where the scene's elements sit in the world. */
  origin: [number, number, number];
  /**
   * What the scene sets of the camera and the finish, and nothing else: the tracks it does not have are the piece's (see
   * camera.ts). They count in the frames of the piece, and hold for the scene's own.
   */
  camera: Tracks;
  finish: Tracks;
  /** What its camera is focused on, for a scene that has a `dof` of its own. */
  focus?: Focus[];
  /** Effects on its whole picture. */
  effects: Effect[];
  transition: Transition | null;
}

export interface StatementInfo {
  file: string;
  line: number;
  /** Frames the statement affects, [start, end). */
  start: number;
  end: number;
}

/** One of the things the camera is focused on, and how much it counts among them at a time. */
export interface Focus {
  /** ID of an element; null for the point the camera looks at. */
  of: string | null;
  weight: Track;
}

/** The camera of the piece: where no scene has its own. Track names: lookX lookY lookZ zoom yaw pitch roll dof. */
export interface CameraSpec {
  lens: number;
  tracks: Tracks;
  /** Left out when it is always the point the camera looks at. */
  focus?: Focus[];
}

export interface Timeline {
  version: 3;
  name: string;
  width: number;
  height: number;
  fps: number;
  /** Frames. */
  duration: number;
  tempo: { bpm: number; offset: number } | null;
  palette: Record<string, RGBA>;
  sources: Record<string, Source>;
  /** Source order. Draw order is decided per frame from depth. */
  layers: Layer[];
  /**
   * The outlines of the letters that the layers are drawn with, by their keys: path data, 1000 units to the font size, Y
   * running down, from the letter's place on the baseline. A key has a hash of the outline in it, so that whatever names
   * the key says all that is drawn.
   */
  glyphs: Record<string, string>;
  camera: CameraSpec;
  /**
   * Finish track names: exposure contrast saturation temperature vignette grain rgbsplit, and flash flashR flashG flashB.
   * Every flash is here, whatever scene it is written in: one may last into the next.
   */
  finish: Tracks;
  audio: AudioClip[];
  /** Mark name to frame. */
  marks: Record<string, number>;
  scenes: SceneInfo[];
  statements: Record<string, StatementInfo>;
}
