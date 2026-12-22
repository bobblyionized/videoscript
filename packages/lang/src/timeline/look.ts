/** How a layer is painted at one time: its fill and its stroke with every number and every colour worked out. */
import { PATTERNS } from "../compile/patterns.js";
import { colorAlong, type Meaning } from "./color.js";
import type { Color, Layer, Paint, RGBA, Stroke } from "./ir.js";
import { evalTrack } from "./tracks.js";

export interface Look {
  fill: Paint<RGBA> | null;
  stroke: Stroke<RGBA> | null;
}

/** `now` is what time it is for the layer. What a palette name is does not wait for a layer whose time moves in steps, so `meaning` is that of the frame. */
export function lookOf(layer: Layer, now: number, meaning: Meaning): Look {
  const { tracks, colors, fill, stroke } = layer;
  const color = (name: string, still: Color): RGBA => colorAlong(colors[name], now, still, meaning);
  const number = (name: string, still: number): number => evalTrack(tracks[name], now, still);
  const paint = (p: Paint): Paint<RGBA> => {
    if (p.kind === "solid") return { kind: "solid", color: color("fill", p.color) };
    const values: Record<string, number> = {};
    for (const name in p.values) values[name] = number(`fill.${name}`, p.values[name]!);
    if ("colors" in p) {
      // An easing may shoot past the values it runs between, and out of what they may be.
      for (const [name, { range: [least, most], whole }] of Object.entries(PATTERNS[p.kind].values)) {
        const within = Math.min(most, Math.max(least, values[name]!));
        values[name] = whole === true ? Math.round(within) : within;
      }
      return { kind: p.kind, colors: p.colors.map((c, i) => color(`fill.${i}`, c)), values };
    }
    return { kind: p.kind, stops: p.stops.map((s, i) => ({ at: number(`fill.at.${i}`, s.at), color: color(`fill.${i}`, s.color) })), values };
  };
  return {
    fill: fill && paint(fill),
    stroke: stroke && { ...stroke, color: color("stroke", stroke.color), width: number("strokeWidth", stroke.width) },
  };
}
