/**
 * The timeline: what the compiler produces and everything downstream consumes.
 * Plain data only, so it can be hashed, sent to a Worker, and saved as JSON.
 *
 * Units: positions and sizes are output pixels, times are frames, angles are
 * degrees, colours are RGBA in 0..1.
 */

import type { Box } from "./path.js";

export type RGBA = [number, number, number, number];

/**
 * A colour as a script has it. One that is made from a palette name keeps the name when the name changes its colour in
 * some scene, and is worked out for every frame (see color.ts). All others are worked out already. `alpha` is multiplied
 * with what the colour has of its own.
 */
export type Color = RGBA | { name: string; alpha: number } | { mix: [Color, Color]; t: number; alpha: number };

/** A 4x4 matrix as 16 numbers in column-major order. */
export type Mat4 = number[];

export type EaseSpec =
  | { kind: "bezier"; p: [number, number, number, number] }
  | { kind: "spring"; mass: number; stiffness: number; damping: number }
  | { kind: "fn"; name: "bounce" | "shakeDecay" }
  /** `n` jumps, the last of them at the end, and nothing in between. */
  | { kind: "steps"; n: number }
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

/** Like a key of a number. On the way from one colour to the next it goes by even steps to the eye. */
export interface ColorKey {
  f: number;
  c: Color;
  ease?: EaseSpec;
}

/** Keys sorted by frame, at least one. */
export interface ColorTrack {
  keys: ColorKey[];
}

export type ColorTracks = Record<string, ColorTrack>;

export type BlendMode = "normal" | "add" | "screen" | "multiply";

/*
 * What has colours in it is written for any kind of them: `Color` in a timeline, and `RGBA` in the recipe of a frame, where
 * no name is left.
 */

export interface GradientStop<C = Color> {
  at: number;
  color: C;
}

export type PatternKind = "rings" | "burst" | "dots" | "stripes" | "grid" | "checker" | "paper" | "noise";

/**
 * A gradient has all of its kind's values:
 *   linear: `angle`, in degrees
 *   radial: `x` and `y`, where its middle is, and `r`, how far it reaches; all three are shares of the box's width and height
 *
 * So has a pattern, whose table is in compile/patterns.ts: lengths in the layer's own pixels, angles in degrees, shares from
 * 0 to 1. Its colours are the ground and the marks on it, or the ground alone, and what chance goes by in it is its `seed`.
 */
export type Paint<C = Color> =
  | { kind: "solid"; color: C }
  | { kind: "linear" | "radial"; stops: GradientStop<C>[]; values: Record<string, number> }
  | { kind: PatternKind; colors: C[]; values: Record<string, number> };

export type CellRun = [x: number, y: number, w: number];

export type ShapeSpec =
  | { kind: "rect"; w: number; h: number; radius: number }
  | { kind: "ellipse"; w: number; h: number }
  | { kind: "poly"; sides: number; r: number }
  | { kind: "star"; points: number; r: number; inner: number }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number }
  /** So many lines around a middle, the first of them upwards: from the one distance to the other. */
  | { kind: "burst"; count: number; inner: number; outer: number }
  /**
   * What a picture in rows has of one colour: from which column of which row on, and how many cells to the right. Its box is
   * that of the whole picture. `under` are cells of other colours around these that are drawn over them later: the edge that
   * both have is no gap when this one goes on a little below it.
   */
  | { kind: "cells"; size: number; cols: number; rows: number; runs: CellRun[]; under?: CellRun[] }
  /**
   * `evenodd`: it is filled where a line out of it crosses the outline an odd number of times, and not wherever the outline
   * goes round it. A part of a drawing says with `at` where the corner of its box is in the whole, as a piece of a text does.
   */
  | { kind: "path"; d: string; evenodd?: true; at?: { x: number; y: number } }
  /**
   * Letters: the text of a layer, or the piece of it that the layer is. `size` is the font size in output pixels, `w` and `h`
   * the box, and each glyph is an outline of `Timeline.glyphs`, by its key, with the place of its origin in the box: on
   * the baseline, at the letter's left. What has no ink, a space, is not listed. A piece of a text says with `at` where the
   * corner of its box is in the box of the whole: drawn on the same grid of pixels it looks, at rest, as it would in one layer.
   */
  | { kind: "glyphs"; size: number; w: number; h: number; glyphs: { g: string; x: number; y: number }[]; at?: { x: number; y: number } };

export interface Stroke<C = Color> {
  color: C;
  width: number;
  dash: number[] | null;
  /** How a line ends, and each of its dashes. */
  cap: "butt" | "round" | "square";
  /** How it goes round a corner. One that is very sharp has no mitre. */
  join: "miter" | "round";
  /** The shares of its length over which it grows from nothing at its start and goes back to nothing at its end, as a brush leaves it. */
  taper: [start: number, end: number] | null;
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
   * `out` its head points away from the middle, and with `camera` it faces the camera, however the ring lies. `x` and `y`
   * are how far its own point is from there, in its own directions, when its middle is another point.
   */
  | { ring: number; face: "up" | "out" | "camera"; x?: number; y?: number };

/** What can be done to a finished picture. */
export type EffectKind =
  | "shadow" | "glow"
  // Treatments: other colours, or coarser ones.
  | "gradientmap" | "duotone" | "threshold" | "posterize" | "invert" | "tint" | "halftone" | "pixelate"
  // What takes a picture apart, or bends it.
  | "scramble" | "rgbsplit" | "zoomblur" | "displace" | "grit"
  | "reflect";

/** An effect on a picture. A picture has them in the order in which they are applied. */
export interface Effect {
  kind: EffectKind;
  /**
   * Its numbers, in an order that belongs to its kind. The `reflect` and the `scramble` of a group have two more: how far
   * below the group's own point its lower edge is when all in it has settled, and how high it is then. What has a box, and
   * a scene, is asked on the frame.
   */
  values: number[];
  /** Those that change over time, by their place in `values`. */
  tracks: Record<number, Track>;
  colors: Color[];
  /** The same for the colours. */
  colorTracks: Record<number, ColorTrack>;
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
 *   for what is pinned to a point of the frame or of a panel: pinX pinY, how far that point is, and in a panel
 *     pinXShare pinYShare, the part of it that is a share of the panel's box; all added to its place
 *   added to those: dx dy dz dRotate dTiltX dTiltY dBlur, and multiplied with them: dScale dOpacity
 *   with a `wipe`: wipeIn wipeOut, how far across the layer's box each of its edges has come, 0 to 1
 *   a panel, which is a group with a shape, also: w h radius
 *   shapes also: w h radius trimStart trimEnd; for a line `w` is how far to the right it goes
 *   a ring, which is a group: radius turn
 *   a gradient: fill.angle, or fill.x fill.y fill.r, and fill.at.0 fill.at.1 ... for the places of its stops
 *   a pattern: fill.NAME for each of its values, as in fill.gap and fill.phase
 *   a stroke: strokeWidth
 * Colour tracks: fill for a solid one and for the letters of a text, fill.0 fill.1 ... for the stops of a gradient or a pattern, and
 * stroke. What has no track stays as `fill` and `stroke` say. An effect has its tracks itself.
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
  colors: ColorTracks;
  /** Null for a layer whose place is all its own. */
  slot: Slot | null;
  /** Anchor inside the layer's own box, 0..1. */
  anchorX: number;
  anchorY: number;
  blend: BlendMode;
  /** Off for a group is off for all in it, unless that says otherwise. */
  motionBlur: boolean;
  /** Frames: its time, and that of what is in it, moves in steps this long, counted from its start. Null for time that runs smoothly. */
  step: number | null;
  /** Seen as if the camera had never moved, and all that is in it as well. */
  fixed: boolean;
  /**
   * Drawn after everything with a lower number, whatever its depth. The number of a group is that of the whole of it, and
   * those in it only count among each other: so these are the numbers of the groups around it that have one, from the
   * outside in, and then its own. What has none is as high as a 0.
   */
  z: readonly number[];
  /** For a panel: nothing of what is in it is drawn outside its shape. */
  clip: boolean;
  /** For a group: what is in it is drawn as one flat picture, which is then placed in the scene. */
  flat: boolean;
  /** Only what another layer covers of it is drawn, or only what that one leaves free. That layer itself is not drawn. */
  mask: { layer: string; invert: boolean } | null;
  effects: Effect[];
  /**
   * Two straight edges that go over it, each in a direction in degrees from the right: it is seen behind the first and from
   * the second on. How far they are across it is on the tracks `wipeIn` and `wipeOut`. `box` is what they go across, from
   * the layer's own point; null for its own box, as large as that is at the time.
   */
  wipe: { in: number; out: number; box: Box | null } | null;
  /**
   * What it shows from which frame on, in place of `shape` and `words`, when that changes: a number that counts, a letter that
   * is still being looked for. `x` and `y` lead from the layer's own point to the middle of the box of what is shown.
   */
  film: { f: number; shape: ShapeSpec; words: string; x: number; y: number }[] | null;
  echo: Echo | null;
  /** Its outline bends as one drawn by hand: up to `amount` pixels to a side, in bends about `size` pixels long, and anew after so many frames; 0 for never. */
  wobble: { amount: number; size: number; every: number; seed: number } | null;
}

/**
 * Copies of a layer, or of a group with all that is in it, that are drawn behind it: `count` of them, the first as it was
 * `every` frames ago, the next twice as long ago and so on. They are evenly fainter, and the last has lost the share `fade`
 * of its opacity; and evenly smaller, the last by the share `taper` of its size.
 */
export interface Echo {
  count: number;
  every: number;
  fade: number;
  taper: number;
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
  ease: EaseSpec;
  /** Its numbers, in an order that belongs to its kind. */
  values: number[];
  colors: Color[];
  seed: number;
}

export interface SceneInfo {
  name: string;
  /** Frames, [start, end). */
  start: number;
  end: number;
  intent: string | null;
  notes: string[];
  /** What the script says of single moments, in the order of time: the storyboard shows each. Only when it does. */
  moments?: { frame: number; note: string }[];
  /** Where the scene's elements sit in the world. */
  origin: [number, number, number];
  /**
   * What the scene sets of the camera and the finish, and nothing else: the tracks it does not have are the piece's (see
   * camera.ts). They count in the frames of the piece, and hold for the scene's own.
   */
  camera: Tracks;
  finish: Tracks;
  /**
   * The palette names that have another colour in this scene than in the piece's palette, at least for a while, and what
   * they are then, in the frames of the piece. They change for this scene only.
   */
  colors: ColorTracks;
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
  /** What the line came to, for one that had something to work out: a line in a loop comes to something else in every copy. */
  became?: string;
  /** For an element, how it comes and goes. */
  moves?: MoveInfo[];
  /** For a group that a part or a loop has made: the name of the part, or which copy it is, counted from 0, of how many, and how far along that is, from 0 to 1. `d` is how much later than the loop it starts, as it is written, when the loop has a stagger. */
  copy?: { part?: string; i?: number; n?: number; t?: number; d?: string };
  /** For a layout: how many children have a slot in it, and how large they make it. */
  layout?: { kind: "row" | "stack" | "grid" | "ring"; of: number; w: number; h: number };
  /** For a child of a layout: which slot it has, counted from 1, and how far the middle of that is from the middle of the layout. On a ring it is an angle, as in `Slot`. */
  slot?: { n: number; x: number; y: number } | { n: number; ring: number };
  /** For what is pinned: the point it is pinned by, as in "top left". */
  pin?: string;
  /** For a text that nobody has to read, as its `decorative on` says. */
  decorative?: true;
  /** For what is in a copy of a loop, but placed in the frame as if it were in none: where the frame's corner is from the point of the copy. Its script counts from there, and its layer from the copy. */
  corner?: [x: number, y: number];
  /** For what goes round or under something: the ID of that, or `ID.N` for a word of it. */
  beside?: { word: "around" | "under"; of: string };
  /** For a drawing: its name, how large it is, and how many parts it has. */
  drawing?: { name: string; w: number; h: number; parts: number };
  /** For what goes to others by their names, all of its ways. The camera of a scene has them too, under the ID `SCENE/look`, and that of the piece under `/look`. */
  goes?: Trip[];
}

/** Where something is for a while; and where it goes to meanwhile, when it is on its way. Frames, [start, end). */
export interface Trip {
  start: number;
  end: number;
  at: Stop;
  to?: Stop;
}

/**
 * The middle of an element, by its ID, or of a word or a part of one, as `ID.N`; and how far from there, as in
 * "+5px -5px". A place in numbers has only these, and one of a line that has no names at all nothing: its tracks say all
 * there is to say.
 */
export interface Stop {
  of?: string;
  by?: string;
}

/** A ready-made way in which an element comes, goes or changes. */
export interface MoveInfo {
  /** The line as it is written, without its times: `in rise by letter`. */
  line: string;
  /** When it is on, for all of its letters, words or lines. Frames, [start, end). */
  start: number;
  end: number;
  /** Whether the element comes by it or goes. */
  way: "in" | "out";
  /** What that comes to: for the element, or for the first of its units, whose ID is `of`. */
  does: string;
  of?: string;
  /** What the others do. */
  others?: string;
}

/** One of the things the camera is focused on, and how much it counts among them at a time. */
export interface Focus {
  /** ID of an element; null for the point the camera looks at. */
  of: string | null;
  /** For a group: the middle of what is in it, from the group's own point. Left out when it is that point. */
  middle?: [x: number, y: number, z: number];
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
   * Finish track names: blur exposure contrast saturation temperature vignette grain rgbsplit, and flash flashR flashG flashB.
   * Every flash is here, whatever scene it is written in: one may last into the next.
   */
  finish: Tracks;
  audio: AudioClip[];
  /** Mark name to frame. */
  marks: Record<string, number>;
  scenes: SceneInfo[];
  statements: Record<string, StatementInfo>;
}
