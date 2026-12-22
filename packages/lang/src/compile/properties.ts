/**
 * The properties of the language, as a table: what each one takes, where it may
 * be written, and which tracks it writes when it can change over time.
 *
 * The compiler reads the table to check and convert values. The formatter
 * reads the same table to know that a bare number after `scale` is a ratio and
 * one after `pos` is pixels, so the two can never disagree about a property.
 */
import type { ElementKind, PaintValue } from "../syntax/ast.js";
import type { BlendMode } from "../timeline/ir.js";
import type { NumberKind } from "./units.js";

/**
 * What one value of a property is: a number of some kind (see `NumberKind`),
 * a solid colour, a paint (a colour, `none` or a gradient), one of a few words,
 * or a quoted string.
 */
export type SlotKind = NumberKind | "color" | "paint" | "word" | "string";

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
  /** The value each track has when nothing is written, where that does not depend on the frame or the element. */
  defaults?: readonly number[];
  /** The lowest and highest number any of its values may be, after conversion. */
  range?: readonly [number, number];
  /** The range in the words of the language, for the message: "between 0% and 100%". */
  rangeText?: string;
  /** The words a `word` slot accepts. */
  words?: readonly string[];
}

export const SHAPE_KINDS: readonly ElementKind[] = ["rect", "ellipse", "poly", "star", "line", "path"];
/** Everything that is drawn: every element but a group. */
const DRAWN: readonly ElementKind[] = [...SHAPE_KINDS, "text", "image"];
const EVERY: readonly ElementKind[] = ["group", ...DRAWN];

export const BLEND_MODES: readonly BlendMode[] = ["normal", "add", "screen", "multiply"];
export const ALIGNMENTS = ["left", "center", "right"] as const;
export const FIGURES = ["normal", "tabular"] as const;
/** What can be written under `em`, for the marked words of a text alone. The rest of what a text takes is about all of it. */
export const EM_PROPERTIES: readonly string[] = ["font", "size", "weight", "color", "stroke", "tracking", "figures"];

const NOT_NEGATIVE = { range: [0, Infinity], rangeText: "zero or more" } as const;
const MORE_THAN_ZERO = { range: [Number.MIN_VALUE, Infinity], rangeText: "more than zero" } as const;
const WHOLE = { range: [0, 1], rangeText: "between 0% and 100%" } as const;
/** Scales multiply all the way down a nest of groups. With no more than this at each step, what comes out at the bottom is still a number. */
const SCALE = { range: [-1e6, 1e6], rangeText: "between -100000000% and 100000000%" } as const;

function element(name: string, elements: readonly ElementKind[], usage: string, slots: readonly SlotKind[], extra: Partial<PropertySpec> = {}): PropertySpec {
  return { name, scope: "element", elements, usage, slots, min: slots.length, tracks: null, ...extra };
}
function piece(scope: "camera" | "finish", name: string, usage: string, slots: readonly SlotKind[], tracks: readonly string[], extra: Partial<PropertySpec> = {}): PropertySpec {
  return { name, scope, elements: [], usage, slots, min: slots.length, tracks, ...extra };
}

/**
 * Every property, in the order of the language reference. `size` is there
 * twice: on a rect, an ellipse or an image it is a width and a height that can
 * move; on a text it is the font size.
 */
export const PROPERTIES: readonly PropertySpec[] = [
  element("pos", EVERY, "X Y [Z]", ["lengthX", "lengthY", "length"], { min: 2, tracks: ["posX", "posY", "posZ"] }),
  element("scale", EVERY, "S or SX SY", ["percent", "percent"], { min: 1, tracks: ["scaleX", "scaleY"], defaults: [1, 1], ...SCALE }),
  element("rotate", EVERY, "DEGREES", ["angle"], { tracks: ["rotate"], defaults: [0] }),
  element("tilt", EVERY, "X Y", ["angle", "angle"], { tracks: ["tiltX", "tiltY"], defaults: [0, 0] }),
  element("opacity", EVERY, "PERCENT", ["percent"], { tracks: ["opacity"], defaults: [1], ...WHOLE }),
  element("anchor", DRAWN, "X Y", ["percent", "percent"]),
  element("blend", DRAWN, "normal, add, screen or multiply", ["word"], { words: BLEND_MODES }),
  element("blur", DRAWN, "on or off", ["word"], { words: ["on", "off"] }),
  element("fill", SHAPE_KINDS, "PAINT", ["paint"], { painted: true }),
  element("stroke", [...SHAPE_KINDS, "text"], "COLOR WIDTH", ["color", "length"], { painted: true, ...NOT_NEGATIVE }),
  element("dash", SHAPE_KINDS, "ON OFF", ["length", "length"], NOT_NEGATIVE),
  element("trim", SHAPE_KINDS, "START END", ["percent", "percent"], { tracks: ["trimStart", "trimEnd"], defaults: [0, 1], ...WHOLE }),
  element("size", ["rect", "ellipse", "image"], "W H", ["length", "length"], { tracks: ["w", "h"], ...NOT_NEGATIVE }),
  element("size", ["text"], "SIZE", ["lengthY"], MORE_THAN_ZERO),
  element("radius", ["rect"], "R", ["length"], { tracks: ["radius"], ...NOT_NEGATIVE }),
  element("shadow", DRAWN, "COLOR BLUR X Y", ["color", "length", "length", "length"], { painted: true }),
  element("step", EVERY, "RATE", ["rate"], { range: [Number.MIN_VALUE, Infinity], rangeText: "more than zero" }),
  element("font", ["text"], '"FAMILY"', ["string"]),
  element("weight", ["text"], "WEIGHT", ["number"], { range: [1, 1000], rangeText: "a whole number from 1 to 1000" }),
  element("color", ["text"], "COLOR", ["color"], { painted: true }),
  element("align", ["text"], "left, center or right", ["word"], { words: ALIGNMENTS }),
  element("tracking", ["text"], "PIXELS", ["length"]),
  element("leading", ["text"], "PERCENT", ["percent"], MORE_THAN_ZERO),
  element("wrap", ["text"], "WIDTH", ["lengthX"], MORE_THAN_ZERO),
  element("fit", ["text"], "WIDTH", ["lengthX"], MORE_THAN_ZERO),
  element("figures", ["text"], "normal or tabular", ["word"], { words: FIGURES }),
  piece("camera", "look", "X Y [Z]", ["lengthX", "lengthY", "length"], ["lookX", "lookY", "lookZ"], { min: 2 }),
  piece("camera", "zoom", "PERCENT", ["percent"], ["zoom"], { defaults: [1], ...NOT_NEGATIVE }),
  piece("camera", "orbit", "YAW PITCH", ["angle", "angle"], ["yaw", "pitch"], { defaults: [0, 0] }),
  piece("camera", "roll", "DEGREES", ["angle"], ["roll"], { defaults: [0] }),
  piece("finish", "exposure", "STOPS", ["number"], ["exposure"], { defaults: [0] }),
  piece("finish", "contrast", "PERCENT", ["percent"], ["contrast"], { defaults: [1], ...NOT_NEGATIVE }),
  piece("finish", "saturation", "PERCENT", ["percent"], ["saturation"], { defaults: [1], ...NOT_NEGATIVE }),
  piece("finish", "temperature", "a number from -1 to 1", ["number"], ["temperature"], { defaults: [0], range: [-1, 1], rangeText: "between -1 and 1" }),
  piece("finish", "vignette", "PERCENT", ["percent"], ["vignette"], { defaults: [0], ...WHOLE }),
  piece("finish", "grain", "PERCENT", ["percent"], ["grain"], { defaults: [0], ...WHOLE }),
  piece("finish", "rgbsplit", "PIXELS", ["length"], ["rgbsplit"], { defaults: [0] }),
];

/** Every property name once, in the order of the table. */
export const PROPERTY_NAMES: readonly string[] = [...new Set(PROPERTIES.map((p) => p.name))];

/** Where a property is being written: under an element of some kind, or at the scene or top level. */
export type PropertyPlace = ElementKind | "scene";

/**
 * The property `name` as it applies in `place`. `"unknown"` when no property
 * has that name; `"misplaced"` when one does but not there (a `radius` on an
 * ellipse, a `pos` in a scene, a `zoom` under an element).
 */
export function findProperty(name: string, place: PropertyPlace): PropertySpec | "unknown" | "misplaced" {
  let known = false;
  for (const spec of PROPERTIES) {
    if (spec.name !== name) continue;
    known = true;
    if (place === "scene" ? spec.scope !== "element" : spec.scope === "element" && spec.elements.includes(place)) return spec;
  }
  return known ? "misplaced" : "unknown";
}

/** The names that can be written in `place`, in the order of the table. */
export function propertiesOf(place: PropertyPlace): string[] {
  return PROPERTY_NAMES.filter((name) => typeof findProperty(name, place) !== "string");
}

/**
 * The order tracks are written in, so that the same script always gives the
 * same timeline whatever order its properties are in. The names are the ones
 * `recipe.ts` reads.
 */
export const LAYER_TRACKS: readonly string[] = [
  "posX", "posY", "posZ", "scaleX", "scaleY", "rotate", "tiltX", "tiltY", "opacity", "w", "h", "radius", "trimStart", "trimEnd",
];
export const CAMERA_TRACKS: readonly string[] = ["lookX", "lookY", "lookZ", "zoom", "yaw", "pitch", "roll"];
export const FINISH_TRACKS: readonly string[] = ["exposure", "contrast", "saturation", "temperature", "vignette", "grain", "rgbsplit", "flash", "flashR", "flashG", "flashB"];

/** One of the numbers of a gradient. */
export interface PaintNumber {
  kind: NumberKind;
  /** What it is when nothing is written. */
  default: number;
  /** The lowest and highest it may be, after conversion. */
  range: readonly [number, number];
}

const place: PaintNumber = { kind: "percent", default: 0.5, range: [-100, 100] };
/**
 * What the kinds of gradient have besides their colours, in the order in which it is written. All but the angle, which
 * stands in the last place, is given by its name.
 */
export const GRADIENTS: Readonly<Record<PaintValue["paint"], Readonly<Record<string, PaintNumber>>>> = {
  linear: { angle: { kind: "angle", default: 0, range: [-Infinity, Infinity] } },
  radial: { x: place, y: place, r: { ...place, range: [0, 100] } },
};
