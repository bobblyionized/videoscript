/**
 * The properties of the language, as a table: what each one takes, where it may
 * be written, and which tracks it writes when it can change over time.
 *
 * The compiler reads the table to check and convert values. The formatter
 * reads the same table to know that a bare number after `scale` is a ratio and
 * one after `pos` is pixels, so the two can never disagree about a property.
 */
import type { ElementKind, LayoutKind, PaintValue, Value } from "../syntax/ast.js";
import type { BlendMode, EffectKind } from "../timeline/ir.js";
import { EFFECTS, EFFECT_KINDS, effectTracks, isEffect } from "./effects.js";
import { PATTERNS, PATTERN_KINDS, type PatternKind, type PatternSpec, type PatternValue } from "./patterns.js";
import type { NumberKind } from "./units.js";

/**
 * What one value of a property is: a number of some kind (see `NumberKind`),
 * a solid colour, a paint (a colour, `none`, a gradient or a pattern), one of a few words,
 * the ID of an element, a quoted string, or a row of colours with their places.
 */
export type SlotKind = NumberKind | "color" | "paint" | "word" | "element" | "string" | "map";

export interface PropertySpec {
  name: string;
  /** Where the property is written: under an element, or at the scene or top level for the camera and the finish. */
  scope: "element" | "camera" | "finish";
  /** The elements it applies to; empty for the camera and the finish. */
  elements: readonly ElementKind[];
  /** The value as the language reference writes it, for messages: `X Y [Z]`. */
  usage: string;
  /** What each value is, in order. The length is the most values the property takes. */
  slots: readonly SlotKind[];
  /** The fewest values it takes. */
  min: number;
  /** The tracks it writes, one per slot, when it can change over time; `null` when it is fixed for the whole element. */
  tracks: readonly string[] | null;
  /** True for what has a colour in it, which can change over time too: paints.ts says on which tracks. */
  painted?: true;
  /** Inside a panel, the tracks for what its first values say in percent: a share of the panel's box, added to the pixels. */
  shares?: readonly string[];
  /** The value each track has when nothing is written, where that does not depend on the frame or the element. */
  defaults?: readonly number[];
  /** The lowest and highest number any of its values may be, after conversion. */
  range?: readonly [number, number];
  /** The range in the words of the language, for the message: "between 0% and 100%". */
  rangeText?: string;
  /** The words a `word` slot accepts. */
  words?: readonly string[];
  /** How long a step of it takes, in seconds, and how it is eased, when that is not said. A step of any other takes all the time that is left. */
  pace?: { seconds: number; ease: string };
}

export const SHAPE_KINDS: readonly ElementKind[] = ["rect", "ellipse", "poly", "star", "line", "burst", "path"];
export const LAYOUT_KINDS: readonly LayoutKind[] = ["row", "stack", "grid", "ring"];
/** What has an outline that a line can run along: the shapes, and a text, whose letters are outlines. */
const LINED: readonly ElementKind[] = [...SHAPE_KINDS, "svg", "text"];
/** What is as large as what is in it. */
const GROUPS: readonly ElementKind[] = ["group", ...LAYOUT_KINDS];
/** Everything that has a box of its own: every element but those. */
const BOXED: readonly ElementKind[] = ["panel", ...SHAPE_KINDS, "pixels", "svg", "text", "image"];
export const ELEMENT_KINDS: readonly ElementKind[] = [...GROUPS, ...BOXED];
/** The points of a frame or a panel that an element can be pinned to, by the words for them: where they are to the sides and up and down, from -1 to 1. */
export const PIN_POINTS: Readonly<Record<string, readonly [x: number, y: number]>> = {
  center: [0, 0], top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0],
};

export const BLEND_MODES: readonly BlendMode[] = ["normal", "add", "screen", "multiply"];
export const ALIGNMENTS = ["left", "center", "right"] as const;
export const FIGURES = ["normal", "tabular"] as const;
export const CAPS = ["round", "butt", "square"] as const;
export const JOINS = ["round", "miter"] as const;
/** What can be written under `em`, for the marked words of a text alone. The rest of what a text takes is about all of it. */
export const EM_PROPERTIES: readonly string[] = ["font", "size", "weight", "color", "stroke", "tracking", "figures"];
/** What a letter, a word or a line of a text can do by itself, and so can a marked word. The expansion leaves these lines as they are written: they are worked out for each of them. */
export const UNIT_PROPERTIES: readonly string[] = ["pos", "scale", "rotate", "tilt", "opacity", "color", "blur", "trim"];
/** The same for a part of a drawing. */
export const PATH_PROPERTIES: readonly string[] = ["pos", "scale", "rotate", "tilt", "opacity", "fill", "stroke", "trim", "blur"];

const NOT_NEGATIVE = { range: [0, Infinity], rangeText: "zero or more" } as const;
const MORE_THAN_ZERO = { range: [Number.MIN_VALUE, Infinity], rangeText: "more than zero" } as const;
const WHOLE = { range: [0, 1], rangeText: "between 0% and 100%" } as const;
/** How far out of focus something can be. */
const SOFT = { range: [0, 200], rangeText: "between 0px and 200px" } as const;
/** Scales multiply all the way down a nest of groups. With no more than this at each step, what comes out at the bottom is still a number. */
const SCALE = { range: [-1e6, 1e6], rangeText: "between -100000000% and 100000000%" } as const;

function element(name: string, elements: readonly ElementKind[], usage: string, slots: readonly SlotKind[], extra: Partial<PropertySpec> = {}): PropertySpec {
  return { name, scope: "element", elements, usage, slots, min: slots.length, tracks: null, ...extra };
}
/** An effect, which can be on everything that is drawn, and all of which can change. Its ranges are in its own table. */
function effect(kind: EffectKind): PropertySpec {
  const { usage, slots } = EFFECTS[kind];
  return element(kind, ELEMENT_KINDS, usage, slots.map((slot) => slot.kind), { min: slots.filter((slot) => slot.rest === undefined && slot.free !== true).length, tracks: effectTracks(kind) });
}
function piece(scope: "camera" | "finish", name: string, usage: string, slots: readonly SlotKind[], tracks: readonly string[], extra: Partial<PropertySpec> = {}): PropertySpec {
  return { name, scope, elements: [], usage, slots, min: slots.length, tracks, ...extra };
}

/**
 * Every property, in the order of the language reference. `size` is there
 * twice: on a panel, a rect, an ellipse or an image it is a width and a height that can
 * move; on a text it is the font size.
 */
export const PROPERTIES: readonly PropertySpec[] = [
  element("pos", ELEMENT_KINDS, "X Y [Z]", ["lengthX", "lengthY", "length"], { min: 2, tracks: ["posX", "posY", "posZ"], shares: ["posXShare", "posYShare"] }),
  element("pin", ELEMENT_KINDS, "POINT [DX [DY]]", ["word", "lengthX", "lengthY"], { min: 1, tracks: ["pinX", "pinY"], shares: ["pinXShare", "pinYShare"], words: Object.keys(PIN_POINTS) }),
  element("scale", ELEMENT_KINDS, "S or SX SY", ["percent", "percent"], { min: 1, tracks: ["scaleX", "scaleY"], defaults: [1, 1], ...SCALE }),
  element("rotate", ELEMENT_KINDS, "DEGREES", ["angle"], { tracks: ["rotate"], defaults: [0] }),
  element("tilt", ELEMENT_KINDS, "X Y", ["angle", "angle"], { tracks: ["tiltX", "tiltY"], defaults: [0, 0] }),
  element("opacity", ELEMENT_KINDS, "PERCENT", ["percent"], { tracks: ["opacity"], defaults: [1], ...WHOLE }),
  element("anchor", BOXED, 'X Y, or "origin" on a path', ["percent", "percent"]),
  element("blend", ELEMENT_KINDS, "normal, add, screen or multiply", ["word"], { words: BLEND_MODES }),
  element("blur", ELEMENT_KINDS, "PIXELS", ["length"], { tracks: ["blur"], defaults: [0], ...SOFT }),
  element("motionblur", ELEMENT_KINDS, "on or off", ["word"], { words: ["on", "off"] }),
  element("fill", ["panel", ...SHAPE_KINDS, "pixels", "svg"], "PAINT", ["paint"], { painted: true }),
  element("stroke", ["panel", ...SHAPE_KINDS, "svg", "text"], "COLOR WIDTH", ["color", "length"], { painted: true, ...NOT_NEGATIVE }),
  element("cap", LINED, "round, butt or square", ["word"], { words: CAPS }),
  element("join", LINED, "round or miter", ["word"], { words: JOINS }),
  element("dash", LINED, "ON OFF", ["length", "length"], NOT_NEGATIVE),
  element("taper", LINED, "START END", ["percent", "percent"], { min: 1, ...WHOLE }),
  element("wobble", LINED, "AMOUNT [SIZE] [every D]", ["length", "length"], { min: 1, ...NOT_NEGATIVE }),
  element("trim", LINED, "START END", ["percent", "percent"], { tracks: ["trimStart", "trimEnd"], defaults: [0, 1], ...WHOLE }),
  element("size", ["panel", "rect", "ellipse", "image"], "W H", ["length", "length"], { tracks: ["w", "h"], shares: ["wShare", "hShare"], ...NOT_NEGATIVE }),
  element("size", ["text"], "SIZE", ["lengthY"], MORE_THAN_ZERO),
  element("radius", ["panel", "rect", "ring"], "R", ["length"], { tracks: ["radius"], ...NOT_NEGATIVE }),
  element("turn", ["ring"], "DEGREES", ["angle"], { tracks: ["turn"], defaults: [0] }),
  ...EFFECT_KINDS.map(effect),
  element("echo", ELEMENT_KINDS, "N every D [fade P] [taper P]", ["number"], { range: [1, 30], rangeText: "a whole number of copies, from 1 to 30" }),
  element("clip", ["panel"], "on or off", ["word"], { words: ["on", "off"] }),
  element("flat", GROUPS, "on or off", ["word"], { words: ["on", "off"] }),
  element("fixed", ELEMENT_KINDS, "on or off", ["word"], { words: ["on", "off"] }),
  element("zindex", ELEMENT_KINDS, "NUMBER", ["number"]),
  element("mask", ELEMENT_KINDS, "NAME [invert]", ["element", "word"], { min: 1, words: ["invert"] }),
  element("step", ELEMENT_KINDS, "RATE", ["rate"], { range: [Number.MIN_VALUE, Infinity], rangeText: "more than zero" }),
  element("font", ["text"], '"FAMILY"', ["string"]),
  element("weight", ["text"], "WEIGHT", ["number"], { range: [1, 1000], rangeText: "a whole number from 1 to 1000" }),
  element("color", ["text"], "PAINT", ["paint"], { painted: true }),
  element("align", ["text"], "left, center or right", ["word"], { words: ALIGNMENTS }),
  element("tracking", ["text"], "PIXELS", ["length"]),
  element("leading", ["text"], "PERCENT", ["percent"], MORE_THAN_ZERO),
  element("wrap", ["text"], "WIDTH", ["lengthX"], MORE_THAN_ZERO),
  element("fit", ["text"], "WIDTH", ["lengthX"], MORE_THAN_ZERO),
  element("figures", ["text"], "normal or tabular", ["word"], { words: FIGURES }),
  element("decorative", ["text"], "on or off", ["word"], { words: ["on", "off"] }),
  element("count", ["text"], "NUMBER", ["number"], { tracks: ["count"], pace: { seconds: 0.8, ease: "arrive" } }),
  piece("camera", "look", "X Y [Z]", ["lengthX", "lengthY", "length"], ["lookX", "lookY", "lookZ"], { min: 2 }),
  piece("camera", "zoom", "PERCENT", ["percent"], ["zoom"], { defaults: [1], ...NOT_NEGATIVE }),
  piece("camera", "orbit", "YAW PITCH", ["angle", "angle"], ["yaw", "pitch"], { defaults: [0, 0] }),
  piece("camera", "roll", "DEGREES", ["angle"], ["roll"], { defaults: [0] }),
  piece("camera", "dof", "R [focus NAME]", ["length", "word", "element"], ["dof"], { min: 1, defaults: [0], words: ["focus"], ...SOFT }),
  piece("finish", "blur", "PIXELS", ["length"], ["blur"], { defaults: [0], ...SOFT }),
  piece("finish", "exposure", "STOPS", ["number"], ["exposure"], { defaults: [0] }),
  piece("finish", "contrast", "PERCENT", ["percent"], ["contrast"], { defaults: [1], ...NOT_NEGATIVE }),
  piece("finish", "saturation", "PERCENT", ["percent"], ["saturation"], { defaults: [1], ...NOT_NEGATIVE }),
  piece("finish", "temperature", "a number from -1 to 1", ["number"], ["temperature"], { defaults: [0], range: [-1, 1], rangeText: "between -1 and 1" }),
  piece("finish", "vignette", "PERCENT", ["percent"], ["vignette"], { defaults: [0], ...WHOLE }),
  piece("finish", "grain", "PERCENT", ["percent"], ["grain"], { defaults: [0], ...WHOLE }),
  piece("finish", "rgbsplit", "PIXELS", ["length"], ["rgbsplit"], { defaults: [0] }),
];

/** The tracks for shares of a panel's box. */
export const SHARE_TRACKS: ReadonlySet<string> = new Set(PROPERTIES.flatMap(({ shares }) => shares ?? []));

/** Every property name once, in the order of the table. */
export const PROPERTY_NAMES: readonly string[] = [...new Set(PROPERTIES.map((p) => p.name))];

/**
 * True for `blur on` and `blur off`, as the switch for motion blur was written before `blur` was a soft focus. They
 * mean `motionblur on` and `motionblur off`.
 */
export function isOldSwitch(name: string, values: readonly Value[]): boolean {
  const [value] = values;
  return name === "blur" && values.length === 1 && value?.kind === "ident" && (value.name === "on" || value.name === "off");
}

/** Where a property is being written: under an element of some kind, or at the scene or top level. */
export type PropertyPlace = ElementKind | "scene";

/**
 * The property `name` as it applies in `place`. `"unknown"` when no property
 * has that name; `"misplaced"` when one does but not there (a `radius` on an
 * ellipse, a `pos` in a scene, a `zoom` under an element).
 *
 * An effect can be in a scene too, unless the finish has one of its name.
 */
export function findProperty(name: string, place: PropertyPlace): PropertySpec | "unknown" | "misplaced" {
  let effect: PropertySpec | undefined;
  let known = false;
  for (const spec of PROPERTIES) {
    if (spec.name !== name) continue;
    known = true;
    if (place === "scene" ? spec.scope !== "element" : spec.scope === "element" && spec.elements.includes(place)) return spec;
    if (place === "scene" && isEffect(name) && EFFECTS[name].notInScene === undefined) effect = spec;
  }
  return effect ?? (known ? "misplaced" : "unknown");
}

/** The names that can be written in `place`, in the order of the table. */
export function propertiesOf(place: PropertyPlace): string[] {
  return PROPERTY_NAMES.filter((name) => typeof findProperty(name, place) !== "string");
}

/** The tracks that a `pos` writes. */
export const PLACE_TRACKS: readonly string[] = ["posX", "posY", "posZ", "posXShare", "posYShare"];
/**
 * The order tracks are written in, so that the same script always gives the
 * same timeline whatever order its properties are in. The names are the ones
 * `recipe.ts` reads.
 */
export const LAYER_TRACKS: readonly string[] = [
  ...PLACE_TRACKS, "pinX", "pinY", "pinXShare", "pinYShare", "scaleX", "scaleY", "rotate", "tiltX", "tiltY", "opacity", "blur", "w", "h", "wShare", "hShare", "radius", "turn",
  "trimStart", "trimEnd", "count",
];
export const CAMERA_TRACKS: readonly string[] = ["lookX", "lookY", "lookZ", "zoom", "yaw", "pitch", "roll", "dof"];
export const FINISH_TRACKS: readonly string[] = ["blur", "exposure", "contrast", "saturation", "temperature", "vignette", "grain", "rgbsplit", "flash", "flashR", "flashG", "flashB"];

/** One of the numbers of a gradient or a pattern. */
export type PaintNumber = PatternValue;

const place: PaintNumber = { kind: "percent", default: 0.5, range: [-100, 100] };
/**
 * What the kinds of gradient and of pattern have besides their colours, in the order in which it is written. All but the
 * angle of a `linear`, which stands in the last place, is given by its name.
 */
export const PAINT_NUMBERS: Readonly<Record<PaintValue["paint"], Readonly<Record<string, PaintNumber>>>> = {
  linear: { angle: { kind: "angle", default: 0, range: [-Infinity, Infinity], period: 360 } },
  radial: { x: place, y: place, r: { ...place, range: [0, 100] } },
  map: {},
  ...(Object.fromEntries(PATTERN_KINDS.map((kind) => [kind, PATTERNS[kind].values])) as Record<PatternKind, PatternSpec["values"]>),
};
