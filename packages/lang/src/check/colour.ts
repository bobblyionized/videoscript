/**
 * The colours of a piece: which of them are seen, and how much a text stands
 * out from what is behind it.
 *
 * A timeline has its colours worked out, so where one is written and what it was
 * mixed from is told by the compiler (`Colours`). A colour that is one of the
 * palette's is called by its name there, also when it was written as a number.
 */
import { EFFECTS } from "../compile/effects.js";
import { COLOR_NAMES, hexOf } from "../compile/units.js";
import type { Span } from "../syntax/ast.js";
import { colourKey, coloursOf, mixColor, toLab, toLight } from "../timeline/color.js";
import type { Color, Effect, Layer, Paint, RGBA, SceneInfo, Timeline } from "../timeline/ir.js";
import type { Picture } from "../timeline/picture.js";
import { layerIndex } from "../timeline/placement.js";
import type { DrawLayer, FrameRecipe } from "../timeline/recipe.js";
import { behind, hasItsColours, over, paintAt } from "./behind.js";
import type { Reading, TextOn } from "./readable.js";

/** What the compiler knows of the colours a script has, by `colourKey`. */
export interface Colours {
  /** Where one was first written in place, and not by a name of the palette. */
  written: Map<string, Span>;
  /** What one was mixed from. */
  mixed: Map<string, Color[]>;
}

/** Two colours this close in OKLab are taken for one. */
const ALIKE = 0.04;
/** Mixes made of mixes are followed so far. */
const DEEP = 16;

/** A colour that is seen, with its name, or as a number, and where it is written if it is not one of the palette's. */
export interface SeenColour {
  name: string;
  at?: Span;
}

const builtIn = new Map(Object.entries(COLOR_NAMES).map(([name, color]) => [colourKey(color), name] as const));

/** Every colour that is seen in the piece, or in one scene of it; those that look the same once, and by a name of the palette if one of them has one. */
export function coloursSeen(tl: Timeline, { written, mixed }: Colours, only: SceneInfo | null): SeenColour[] {
  const names = new Map<string, string>();
  for (const [name, color] of Object.entries(tl.palette)) if (!names.has(colourKey(color))) names.set(colourKey(color), name);
  const { byId, masks } = layerIndex(tl);
  const found = new Map<string, RGBA>();

  const isSeen = (layer: Layer): boolean => {
    let at: Layer | undefined = layer;
    for (let i = 0; at !== undefined && i < 64; i++) {
      if (masks.has(at.id) || !(at.end > at.start) || isNever(at)) return false;
      at = at.parent === null ? undefined : byId.get(at.parent);
      if (at !== undefined && recolouredBy(at.effects, Math.max(at.start, layer.start)) >= 0) return false;
    }
    return true;
  };
  /** Adds what a colour is made from, in each of the scenes that it is seen in. */
  const add = (color: Color, scenes: readonly SceneInfo[], depth = 0): void => {
    if (depth > DEEP) return;
    if (!Array.isArray(color)) {
      if (color.alpha <= 0) return;
      if ("mix" in color) return color.mix.forEach((part, i) => (i === 0 ? color.t < 1 : color.t > 0) && add(part, scenes, depth + 1));
      const changes = scenes.flatMap((scene) => (Object.hasOwn(scene.colors, color.name) ? [scene.colors[color.name]!] : []));
      for (const { keys } of changes) for (const { c } of keys) add(c, scenes, depth + 1);
      if (changes.length < Math.max(1, scenes.length)) add(tl.palette[color.name]!, scenes, depth + 1);
      return;
    }
    if (color[3] <= 0) return;
    const key = colourKey(color);
    const parts = names.has(key) || written.has(key) ? undefined : mixed.get(key);
    if (parts !== undefined) for (const part of parts) add(part, scenes, depth + 1);
    else if (!found.has(key)) found.set(key, color);
  };
  const painted = (paint: Paint): [name: string, still: Color][] => coloursOf(paint).map((color, i) => [paint.kind === "solid" ? "fill" : `fill.${i}`, color]);
  const addEffects = (effects: readonly Effect[], scenes: readonly SceneInfo[]): void => {
    // A shadow is where there is less light, and no colour that anybody would count.
    for (const { kind, colors, colorTracks } of effects) {
      if (kind !== "shadow") colors.forEach((still, i) => (colorTracks[i]?.keys.map(({ c }) => c) ?? [still]).forEach((color) => add(color, scenes)));
      if (EFFECTS[kind].recolours === true && colors.length === 0) for (const color of [COLOR_NAMES.black!, COLOR_NAMES.white!]) add(color, scenes);
    }
  };

  for (const layer of tl.layers) {
    if ((only !== null && (layer.scene === null ? !(layer.start < only.end && layer.end > only.start) : layer.scene !== only.name)) || !isSeen(layer)) continue;
    const scenes = only !== null ? [only] : tl.scenes.filter((s) => (layer.scene === null ? layer.start < s.end && layer.end > s.start : layer.scene === s.name));
    if (scenes.length > 0 && scenes.every((scene) => recolouredBy(scene.effects, Math.max(scene.start, layer.start)) >= 0)) continue;
    const { fill, stroke, colors, tracks, effects } = layer;
    const last = recolouredBy(effects, layer.start);
    if (last < 0) {
      const hasLine = stroke !== null && (stroke.width > 0 || (tracks.strokeWidth?.keys.some(({ v }) => v > 0) ?? false));
      for (const [name, still] of [...(fill === null ? [] : painted(fill)), ...(hasLine ? [["stroke", stroke.color] as const] : [])]) {
        for (const color of colors[name]?.keys.map(({ c }) => c) ?? [still]) add(color, scenes);
      }
    }
    addEffects(effects.slice(Math.max(0, last)), scenes);
  }
  for (const scene of only !== null ? [only] : tl.scenes) {
    addEffects(scene.effects.slice(Math.max(0, recolouredBy(scene.effects, scene.start))), [scene]);
    // What comes over the picture on the way into it.
    for (const color of scene.transition?.colors ?? []) add(color, [scene]);
  }

  const all = [...found].map(([key, color]) => {
    const [r, g, b] = color;
    const at = written.get(key);
    return { lab: toLab([toLight(r), toLight(g), toLight(b)]), own: names.get(key), name: names.get(key) ?? builtIn.get(key) ?? hexOf([r, g, b, 1]), at };
  });
  const apart: typeof all = [];
  for (const one of [...all.filter((c) => c.own !== undefined), ...all.filter((c) => c.own === undefined)]) {
    if (apart.every(({ lab }) => Math.hypot(lab[0] - one.lab[0], lab[1] - one.lab[1], lab[2] - one.lab[2]) >= ALIKE)) apart.push(one);
  }
  return apart.map(({ own, name, at }) => ({ name, ...(own === undefined && at !== undefined && { at }) }));
}

/** Which of these effects is the last that leaves nothing of the colours there were, and does so from `start` on without a break; -1 for none. */
function recolouredBy(effects: readonly Effect[], start: number): number {
  let last = -1;
  effects.forEach(({ kind, values, tracks, colors, from }, i) => {
    if (EFFECTS[kind].recolours !== true || from > start) return;
    const least = values.map((v, k) => Math.min(...(tracks[k]?.keys.map((key) => key.v) ?? [v])));
    if (!EFFECTS[kind].idle(least, colors.map(() => COLOR_NAMES.black!))) last = i;
  });
  return last;
}

/** Whether a layer never lets anything be seen of itself. */
function isNever({ tracks: { opacity } }: Layer): boolean {
  return opacity !== undefined && opacity.keys.length > 0 && !(opacity.curve?.v ?? opacity.keys.map(({ v }) => v)).some((v) => v > 0);
}

/** How much light a colour gives, from 0 to 1. */
const light = ([r, g, b]: RGBA): number => 0.2126 * toLight(r) + 0.7152 * toLight(g) + 0.0722 * toLight(b);

/** The contrast of two opaque colours as WCAG has it, from 1 to 21. */
export function contrastOf(a: RGBA, b: RGBA): number {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** How a text stands out from what is behind it. */
export interface StandsOut {
  contrast: number;
  /** Its colour, and how much of that is let through. */
  color: RGBA;
  alpha: number;
  behind: RGBA;
}

/** How the letters of a text that stand out the least do so, on a frame. Null where that cannot be said, or nothing of it is drawn. */
export function standsOut(text: TextOn, recipe: FrameRecipe, reading: Reading): StandsOut | null {
  const ids = new Set(text.leaves.map((l) => l.id));
  const drawn = new Map<string, { draw: DrawLayer; opacity: number }>();
  gather(recipe.picture, 1, ids, drawn);
  let least: StandsOut | null = null;
  const seen = new Set<string>();
  for (const leaf of text.leaves) {
    const one = drawn.get(leaf.id);
    if (one === undefined) continue;
    const { draw, opacity } = one;
    if (!hasItsColours(draw)) return null;
    const look = JSON.stringify([draw.fill, draw.stroke, opacity]);
    // The letters of one look are judged by the first of them; in a gradient each has its own colour.
    if (draw.fill?.kind !== "linear" && draw.fill?.kind !== "radial" && seen.has(look)) continue;
    seen.add(look);
    const at = reading.middleOf(text, recipe.frame, text.leaves.length === 1 ? undefined : leaf);
    const under = at === null ? null : behind(recipe, ids, at);
    if (under === null) continue;
    if (!under.sure) return null;
    const { width, height, stroke, trim } = draw;
    const hasLine = stroke !== null && stroke.width > 0;
    const inside = draw.fill !== null && trim === null ? paintAt(draw.fill, draw.paintBox ?? { x: 0, y: 0, w: width, h: height }, [width / 2, height / 2]) : null;
    // A hollow letter is its line.
    const ink = hasLine && (inside === null || inside.color[3] <= 0) ? { color: stroke.color, sure: true } : inside;
    if (ink === null || !ink.sure) return null;
    const alpha = ink.color[3] * opacity;
    if (alpha <= 0) continue;
    const color: RGBA = [ink.color[0], ink.color[1], ink.color[2], 1];
    const shown = over([color[0], color[1], color[2], alpha], under.color);
    let contrast = contrastOf(shown, under.color);
    // A line round the letters sets them off as well, once it can be seen as one.
    if (hasLine && draw.shape?.kind === "glyphs" && stroke.width >= 0.03 * draw.shape.size && alpha * stroke.color[3] > 0.9) contrast = Math.max(contrast, contrastOf(shown, stroke.color));
    if (least === null || contrast < least.contrast) least = { contrast, color, alpha, behind: under.color };
  }
  return least;
}

function gather({ layers }: Picture, opacity: number, ids: ReadonlySet<string>, into: Map<string, { draw: DrawLayer; opacity: number }>): void {
  for (const draw of layers) {
    if (draw.picture !== null) gather(draw.picture, opacity * draw.opacity, ids, into);
    else if (ids.has(draw.id)) into.set(draw.id, { draw, opacity: opacity * draw.opacity });
  }
}

/** The shade of a colour nearest to it that has a contrast of `least` with another; null when not even black and white have it. */
export function shadeWith(least: number, color: RGBA, other: RGBA): RGBA | null {
  const ends: RGBA[] = [[0, 0, 0, 1], [1, 1, 1, 1]];
  // Away from the other one first: the other way it would have to go past it.
  if (light(color) > light(other)) ends.reverse();
  for (const end of ends) {
    if (contrastOf(end, other) < least) continue;
    for (let i = 1; i <= 100; i++) {
      const [r, g, b] = mixColor(color, end, i / 100);
      const shade: RGBA = [Math.round(r * 255) / 255, Math.round(g * 255) / 255, Math.round(b * 255) / 255, 1];
      if (contrastOf(shade, other) >= least) return shade;
    }
  }
  return null;
}

/** The least opacity, in whole percent, at which a colour has a contrast of `least` with what it lies on; null when it has not. */
export function opacityWith(least: number, color: RGBA, under: RGBA): number | null {
  for (let percent = 1; percent <= 100; percent++) if (contrastOf(over([color[0], color[1], color[2], percent / 100], under), under) >= least) return percent;
  return null;
}
