/**
 * What colour there is behind a text, at one point of a frame.
 *
 * The recipe of the frame has everything that is drawn, in the order it is
 * drawn. So the point is followed through it: from the frame into every flat
 * picture on the way to the text, and in each of them through all that is drawn
 * before the text. What lets light through is laid over what is under it, as the
 * engine does it. Of an image, a pattern or a blend nothing can be said without
 * drawing it: then there is no verdict, unless something opaque lies on top.
 */
import type { Paint, RGBA } from "../timeline/ir.js";
import { shapeOutline } from "../timeline/outline.js";
import type { Box, Polyline } from "../timeline/path.js";
import type { Picture } from "../timeline/picture.js";
import type { DrawLayer, FrameRecipe } from "../timeline/recipe.js";

type Point = readonly [x: number, y: number];
type Outlines = FrameRecipe["glyphs"];

/** What is seen at a point. `sure` is false where that depends on something that has to be drawn first. */
interface Seen {
  color: RGBA;
  sure: boolean;
}

const NOTHING: Seen = { color: [0, 0, 0, 0], sure: true };
/** As good as opaque. */
const OPAQUE = 0.995;
/** Effects that leave the colours of what they are on as they are. */
const HARMLESS: ReadonlySet<string> = new Set(["shadow", "glow", "reflect"]);
/** And those that only push it about. Another thing may lie at a point then, but a text has its colours, and what is all pushed alike lies on what it lay on. */
const PUSHING: ReadonlySet<string> = new Set(["displace", "scramble"]);

/** One colour laid over another. */
export function over(top: RGBA, under: RGBA): RGBA {
  const rest = under[3] * (1 - top[3]);
  const alpha = top[3] + rest;
  if (alpha <= 0) return [0, 0, 0, 0];
  const mixed = (i: 0 | 1 | 2): number => (top[i] * top[3] + under[i] * rest) / alpha;
  return [mixed(0), mixed(1), mixed(2), alpha];
}

const laid = (top: Seen, under: Seen): Seen =>
  top.color[3] <= 0 ? under : { color: over(top.color, under.color), sure: top.sure && (under.sure || top.color[3] >= OPAQUE) };

/**
 * What is behind the first of the texts `ids` that is drawn, at a point of the frame, on the black that every frame begins
 * with. Null when none of them is drawn.
 */
export function behind(recipe: FrameRecipe, ids: ReadonlySet<string>, [x, y]: Point): { color: RGBA; sure: boolean } | null {
  const { seen, found } = through(recipe.picture, [x, y], ids, recipe.glyphs);
  return found ? { color: over(seen.color, [0, 0, 0, 1]), sure: seen.sure && keepsColours(recipe.picture.effects) } : null;
}

const isIn = ({ layers }: Picture, ids: ReadonlySet<string>): boolean => layers.some((l) => ids.has(l.id) || (l.picture !== null && isIn(l.picture, ids)));

/** What a picture shows at a point of its own, up to the text if that is in it. */
function through(picture: Picture, at: Point, ids: ReadonlySet<string> | null, glyphs: Outlines): { seen: Seen; found: boolean } {
  let seen = NOTHING;
  for (const layer of picture.layers) {
    if (ids?.has(layer.id) === true && layer.picture === null) return { seen, found: true };
    if (ids !== null && layer.picture !== null && isIn(layer.picture, ids)) {
      const inside = pointOn(layer, picture, at);
      const inner = inside === null ? { seen: NOTHING, found: true } : through(layer.picture, inside, ids, glyphs);
      const all = laid(inner.seen, seen);
      return { seen: { ...all, sure: all.sure && isPlain(layer) }, found: inner.found };
    }
    seen = laid(shownBy(layer, picture, at, glyphs), seen);
  }
  return { seen, found: false };
}

const keepsColours = (effects: DrawLayer["effects"]): boolean => effects.every(({ kind }) => HARMLESS.has(kind) || PUSHING.has(kind));
/** Whether a layer is seen in the colours that it is said to have, wherever these are. */
export const hasItsColours = ({ blend, effects }: DrawLayer): boolean => blend === "normal" && keepsColours(effects);
/** Whether it shows them just where they are. */
const isPlain = ({ blend, effects }: DrawLayer): boolean => blend === "normal" && effects.every(({ kind }) => HARMLESS.has(kind));

/** Where on a layer, from the left and the top of its box, a point of the picture is that the layer is in. Null when it is edge on or behind the camera. */
function pointOn({ kind, model, fixed }: DrawLayer, { width, height, camera }: Picture, [x, y]: Point): Point | null {
  // It covers all of its picture, wherever the camera is; only a paint has a place on it.
  if (kind === "backdrop") return [x - model[12]!, y - model[13]!];
  const view = fixed ? camera.rest : camera.viewProj;
  const row = (i: number): [number, number, number] => {
    const on = (c: number): number => view[i]! * model[c]! + view[4 + i]! * model[c + 1]! + view[8 + i]! * model[c + 2]! + view[12 + i]! * model[c + 3]!;
    return [on(0), on(4), on(12)];
  };
  const [across, down, far] = [row(0), row(1), row(3)];
  const [px, py] = [(2 * x) / width - 1, 1 - (2 * y) / height];
  const [a, b, c] = [across[0] - px * far[0], across[1] - px * far[1], px * far[2] - across[2]];
  const [d, e, f] = [down[0] - py * far[0], down[1] - py * far[1], py * far[2] - down[2]];
  const det = a * e - b * d;
  const [u, v] = [(c * e - b * f) / det, (a * f - c * d) / det];
  return Number.isFinite(u) && Number.isFinite(v) && far[0] * u + far[1] * v + far[2] > 0 ? [u, v] : null;
}

/** What one layer shows at a point of the picture it is in. */
function shownBy(layer: DrawLayer, picture: Picture, at: Point, glyphs: Outlines): Seen {
  if (layer.opacity <= 0) return NOTHING;
  const p = pointOn(layer, picture, at);
  if (p === null || layer.edges?.some(({ x, y, d }) => x * p[0] + y * p[1] > d) === true) return NOTHING;
  let { color, sure } = inkOf(layer, p, glyphs);
  if (layer.mask !== null) {
    const { layer: other, invert } = layer.mask;
    const covers = shownBy(other, picture, at, glyphs);
    const share = invert ? 1 - covers.color[3] : covers.color[3];
    color = [color[0], color[1], color[2], color[3] * share];
    sure &&= covers.sure;
  }
  return { color: [color[0], color[1], color[2], color[3] * Math.min(1, layer.opacity)], sure: sure && isPlain(layer) };
}

function inkOf(layer: DrawLayer, p: Point, glyphs: Outlines): Seen {
  const { kind, shape, fill, width, height, trim } = layer;
  const isInBox = p[0] >= 0 && p[1] >= 0 && p[0] <= width && p[1] <= height;
  if (layer.picture !== null) {
    const { clip } = layer.picture;
    return clip === null || isInside(shapeOutline({ kind: "rect", ...clip.at }), [p[0] - clip.at.x, p[1] - clip.at.y]) ? through(layer.picture, p, null, glyphs).seen : NOTHING;
  }
  if (kind === "image") return isInBox ? { color: [0.5, 0.5, 0.5, 1], sure: false } : NOTHING;
  if (fill === null) return NOTHING;
  if (kind !== "backdrop") {
    if (shape === null || !isInBox || (kind === "text" && trim !== null)) return NOTHING;
    if (!isInside(shapeOutline(shape, 1, glyphs), p, shape.kind === "path" && shape.evenodd === true)) return NOTHING;
  }
  return paintAt(fill, layer.paintBox ?? { x: 0, y: 0, w: width, h: height }, p);
}

/** Whether a point is inside an outline: by how often that goes round it, or by whether a line out of it crosses it an odd number of times. */
function isInside(lines: readonly Polyline[], [x, y]: Point, evenOdd = false): boolean {
  let [round, crossed] = [0, 0];
  for (const { points } of lines) {
    points.forEach(([bx, by], i) => {
      const [ax, ay] = points[(i + points.length - 1) % points.length]!;
      if (ay <= y === by <= y || ax + ((y - ay) / (by - ay)) * (bx - ax) <= x) return;
      round += by > ay ? 1 : -1;
      crossed++;
    });
  }
  return evenOdd ? crossed % 2 === 1 : round !== 0;
}

/** The colour of a paint at a point, as "raster.ts" of the engine lays it over a box. */
export function paintAt(paint: Paint<RGBA>, { x, y, w, h }: Box, p: Point): Seen {
  if (paint.kind === "solid") return { color: paint.color, sure: true };
  if (paint.kind !== "linear" && paint.kind !== "radial") return { color: [0.5, 0.5, 0.5, 1], sure: false };
  const { stops, values } = paint;
  let along: number;
  if (paint.kind === "linear") {
    const angle = ((values.angle ?? 0) * Math.PI) / 180;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    const length = Math.abs(w * dx) + Math.abs(h * dy);
    along = length > 0 ? ((p[0] - x - w / 2) * dx + (p[1] - y - h / 2) * dy) / length + 0.5 : 0;
  } else along = Math.hypot((p[0] - x) / w - (values.x ?? 0.5), (p[1] - y) / h - (values.y ?? 0.5)) / Math.max(1e-6, values.r ?? 0.5);
  const next = stops.findIndex((stop) => stop.at > along);
  const [from, to] = [stops[next === -1 ? stops.length - 1 : Math.max(0, next - 1)]!, stops[next === -1 ? stops.length - 1 : next]!];
  const share = to.at > from.at ? Math.max(0, (along - from.at) / (to.at - from.at)) : 0;
  const mixed = (i: 0 | 1 | 2 | 3): number => from.color[i] + (to.color[i] - from.color[i]) * share;
  return { color: [mixed(0), mixed(1), mixed(2), mixed(3)], sure: true };
}
