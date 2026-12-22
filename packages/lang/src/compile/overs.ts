/**
 * The layers that a ready-made move lays over what comes or goes: the block of
 * a `cover`, the outline of a `draw`; and the cursor of a text that is typed.
 *
 * Each stands beside the layer that it is for, in the same group and the same
 * slot, and has its place, its turn, its size and its opacity. It has nothing of
 * what the move adds to these: the block stands still while the word under it
 * comes up.
 */
import { coloursOf } from "../timeline/color.js";
import type { Color, ColorTracks, Layer, ShapeSpec, Stroke, Track, Tracks } from "../timeline/ir.js";
import type { Box } from "../timeline/path.js";
import { shapeBox } from "../timeline/placement.js";
import { copyTrack, hold } from "./motion.js";
import { outlineWidth, type Over } from "./moves.js";
import { LETTER_LINE, tracksOfPaint, type Painting } from "./paints.js";
import { cursorBox, blink, type Typed } from "./typing.js";
import { tidy } from "./units.js";

const PLACE = ["posX", "posY", "posZ", "posXShare", "posYShare", "pinX", "pinY", "pinXShare", "pinYShare", "scaleX", "scaleY", "rotate", "tiltX", "tiltY", "opacity", "blur"] as const;
const SIZE = ["w", "h", "wShare", "hShare", "radius"] as const;

const copied = (tracks: Tracks, names: readonly string[]): Tracks => Object.fromEntries(names.flatMap((name) => (tracks[name] === undefined ? [] : [[name, copyTrack(tracks[name])]])));

/** What no layer over another has for itself. */
const PLAIN = { words: null, source: null, fill: null, paintBox: null, stroke: null, clip: false, flat: false, mask: null, film: null, echo: null, wobble: null } as const;

/** A layer in the place of `layer`, with the tracks that say where that is. */
function beside(layer: Layer, id: string, { start, end }: Pick<Over, "start" | "end">, life: { start: number; end: number }): Layer {
  const tracks = copied(layer.tracks, PLACE);
  // Without a place a line is where its points are, and what lies over it is no line.
  if (layer.shape?.kind === "line" && layer.slot === null && layer.tracks.pinX === undefined) {
    const { x1, y1, x2, y2 } = layer.shape;
    tracks.posX ??= { keys: [{ f: life.start, v: Math.min(x1, x2) + layer.anchorX * Math.abs(x2 - x1) }] };
    tracks.posY ??= { keys: [{ f: life.start, v: Math.min(y1, y2) + layer.anchorY * Math.abs(y2 - y1) }] };
  }
  return {
    ...layer, ...PLAIN, id, of: layer.of ?? layer.id, kind: "shape", shape: null, effects: [], wipe: null, colors: {}, tracks,
    // On the whole frames around it: a frame too many shows the block as it is at that end, one too few what it was to hide.
    start: Math.max(life.start, Math.floor(start + 1e-6)), end: Math.min(life.end, Math.ceil(end - 1e-6)),
  };
}

/** The size that a layer has of its own, for one that is no text and no group: with that its block changes as it does. */
function ownSize({ kind, shape, source }: Layer, sizes: (source: string) => { w: number; h: number }): { w: number; h: number; radius: number } | null {
  if (kind === "text" || (kind === "group" && shape === null)) return null;
  if (shape === null) return source === null ? null : { ...sizes(source), radius: 0 };
  return { ...shapeBox(shape), radius: shape.kind === "rect" ? shape.radius : 0 };
}

/** The tracks of a size, with something added to it. */
const added = (tracks: Tracks, more: number): Tracks =>
  Object.fromEntries(Object.entries(tracks).map(([name, track]) => [name, name.endsWith("Share") ? track : { ...track, ...(track.curve && { curve: { ...track.curve, v: track.curve.v.map((v) => v + more) } }), keys: track.curve ? track.keys : track.keys.map((key) => ({ ...key, v: tidy(key.v + more) })) }]));

/** A block of colour. `sizes` has those of the pictures. */
export function blockOver(layer: Layer, id: string, { box, past, tracks, ...time }: Over, color: Color, life: { start: number; end: number }, sizes: (source: string) => { w: number; h: number }): Layer {
  const over = beside(layer, id, time, life);
  const own = ownSize(layer, sizes);
  const { w, h } = own === null ? box : { w: tidy(own.w + 2 * past), h: tidy(own.h + 2 * past) };
  const { radius } = own ?? { radius: 0 };
  // Its point is where that of the layer is, whatever stands past the layer's sides.
  const anchor = own === null ? { x: -box.x, y: -box.y } : { x: past + layer.anchorX * own.w, y: past + layer.anchorY * own.h };
  const isRound = radius > 0 || layer.tracks.radius !== undefined;
  return {
    ...over,
    shape: { kind: "rect", w, h, radius: isRound ? tidy(radius + past) : 0 }, fill: { kind: "solid", color },
    anchorX: w === 0 ? 0.5 : tidy(anchor.x / w), anchorY: h === 0 ? 0.5 : tidy(anchor.y / h),
    tracks: { ...over.tracks, ...(own !== null && { ...added(copied(layer.tracks, ["w", "h", "wShare", "hShare"]), 2 * past), ...added(copied(layer.tracks, ["radius"]), past) }), ...tracks }, wipe: { in: 0, out: 0, box: null },
  };
}

const isSeen = (color: Color): boolean => (Array.isArray(color) ? color[3] : color.alpha) > 0;
/** The colour of a fill and how it changes, for a line that has it: of a gradient or a pattern the first one that is seen. */
function lineOfFill({ fill, colors }: Painting): { color: Color; colors: ColorTracks } {
  if (fill === null) return { color: [1, 1, 1, 1], colors: {} };
  const all = coloursOf(fill);
  const i = Math.max(0, all.findIndex((color, k) => (colors[`fill.${k}`]?.keys.map(({ c }) => c) ?? [color]).some(isSeen)));
  const own = colors[fill.kind === "solid" ? "fill" : `fill.${i}`];
  return { color: all[i]!, colors: own === undefined ? {} : { stroke: own } };
}

/** The outline of a layer, to be drawn by its `trim`. One without a stroke has a thin one in the colour of its fill. */
export function outlineOver(layer: Layer, id: string, { box, tracks, ...time }: Over, life: { start: number; end: number }): Layer {
  const over = beside(layer, id, time, life);
  const { opacity, ...trim } = tracks;
  const own = tracksOfPaint(layer, "stroke");
  const line = lineOfFill(layer);
  const size = layer.shape?.kind === "glyphs" ? layer.shape.size : box.h;
  const thin: Stroke = { color: line.color, width: outlineWidth(size), dash: null, cap: "butt", join: "miter", taper: null, ...(layer.kind === "text" && LETTER_LINE) };
  const drawn = layer.stroke !== null && (layer.stroke.width > 0 || own.tracks.strokeWidth !== undefined);
  return {
    ...over, kind: layer.kind, shape: layer.shape && { ...layer.shape }, wobble: layer.wobble,
    stroke: drawn ? { ...layer.stroke! } : thin, colors: drawn ? own.colors : line.colors,
    tracks: { ...over.tracks, ...copied(layer.tracks, SIZE), ...(drawn && own.tracks), ...trim, ...(opacity !== undefined && { dOpacity: opacity }) },
  };
}

/** A track that goes from value to value without anything in between. */
const held = (keys: { f: number; v: number }[]): Track => ({ keys: keys.map((key, i) => (i === 0 ? key : { ...key, ease: hold() })) });

/** The cursor of a text that is typed. `whole` is the text's own layer, `at` what that is placed by, in the layout, and `font` what its letters are drawn with. */
export function cursorOf(
  whole: Layer, { cursor, end }: Typed, kind: "bar" | "block", at: { x: number; y: number }, font: { size: number; capHeight: number }, life: { start: number; end: number; fps: number },
): Layer {
  const box: Box = cursorBox(kind, font.size, font.capHeight);
  const { color, colors } = lineOfFill(whole);
  const blinks = blink(end, life.end, life.fps);
  return {
    ...whole, ...PLAIN, id: `${whole.id}/cursor`, of: whole.id, parent: whole.id, kind: "shape", effects: [], wipe: null, blend: "normal",
    shape: { kind: "rect", w: box.w, h: box.h, radius: 0 }, fill: { kind: "solid", color },
    colors: colors.stroke === undefined ? {} : { fill: colors.stroke },
    slot: { x: 0, y: 0, z: 0, rotate: 0 }, anchorX: tidy(-box.x / box.w), anchorY: tidy(-box.y / box.h),
    tracks: {
      posX: held(cursor.map(({ f, x }) => ({ f, v: tidy(x - at.x) }))), posY: held(cursor.map(({ f, y }) => ({ f, v: tidy(y - at.y) }))),
      ...(blinks !== null && { opacity: blinks }),
    },
    start: life.start, end: life.end,
  };
}

/** The shape of a layer, if it is letters. */
export const glyphsIn = ({ shape }: Layer): Extract<ShapeSpec, { kind: "glyphs" }> | null => (shape?.kind === "glyphs" ? shape : null);
