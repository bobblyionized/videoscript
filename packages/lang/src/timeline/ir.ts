/**
 * The timeline: what the compiler produces and everything downstream consumes.
 * Plain data only, so it can be hashed, sent to a Worker, and saved as JSON.
 *
 * Units: positions and sizes are output pixels, times are frames, angles are
 * degrees, colours are RGBA in 0..1.
 */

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
  | { kind: "path"; d: string };

export interface Stroke {
  color: RGBA;
  width: number;
  dash: number[] | null;
}

export interface Shadow {
  color: RGBA;
  blur: number;
  x: number;
  y: number;
}

export interface TextSpec {
  text: string;
  font: string;
  /** Font size in output pixels. */
  size: number;
  weight: number;
  color: RGBA;
  align: "left" | "center" | "right";
  /** Extra space between letters, in output pixels. */
  tracking: number;
  stroke: { color: RGBA; width: number } | null;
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

/**
 * Track names on a layer:
 *   every layer: posX posY posZ scaleX scaleY rotate tiltX tiltY opacity
 *   shapes also: w h radius trimStart trimEnd fillR fillG fillB fillA
 */
export interface Layer {
  id: string;
  kind: LayerKind;
  /** ID of the enclosing group, if any. */
  parent: string | null;
  /** Name of the scene the layer belongs to; null for layers that last the whole piece. */
  scene: string | null;
  /** Frames, [start, end). */
  start: number;
  end: number;
  shape: ShapeSpec | null;
  text: TextSpec | null;
  /** Source ID for images. */
  source: string | null;
  fill: Paint | null;
  stroke: Stroke | null;
  shadow: Shadow | null;
  tracks: Tracks;
  /** Anchor inside the layer's own box, 0..1. */
  anchorX: number;
  anchorY: number;
  blend: BlendMode;
  motionBlur: boolean;
}

export interface AudioClip {
  source: string;
  /** Frame at which the clip starts on the timeline. */
  start: number;
  /** Seconds into the source at that frame. */
  sourceIn: number;
  gainDb: number;
}

export interface SceneInfo {
  name: string;
  start: number;
  end: number;
  intent: string | null;
  notes: string[];
  /** Where the scene's elements sit in the world. */
  origin: [number, number, number];
}

export interface StatementInfo {
  file: string;
  line: number;
  /** Frames the statement affects, [start, end). */
  start: number;
  end: number;
}

/** Camera track names: lookX lookY lookZ zoom yaw pitch roll. */
export interface CameraSpec {
  lens: number;
  tracks: Tracks;
}

export interface Timeline {
  version: 2;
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
  camera: CameraSpec;
  /** Finish track names: exposure contrast saturation temperature vignette grain rgbsplit flash flashR flashG flashB. */
  finish: Tracks;
  audio: AudioClip[];
  /** Mark name to frame. */
  marks: Record<string, number>;
  scenes: SceneInfo[];
  statements: Record<string, StatementInfo>;
}
