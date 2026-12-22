/** How a layer is painted at one time: its fill, stroke, shadow and letters with every number and every colour worked out. */
import { colorAlong, type Meaning } from "./color.js";
import type { Color, Layer, Paint, RGBA, Shadow, Stroke, TextSpec } from "./ir.js";
import { evalTrack } from "./tracks.js";

export interface Look {
  fill: Paint<RGBA> | null;
  stroke: Stroke<RGBA> | null;
  shadow: Shadow<RGBA> | null;
  text: TextSpec<RGBA> | null;
}

/** `now` is what time it is for the layer. What a palette name is does not wait for a layer whose time moves in steps, so `meaning` is that of the frame. */
export function lookOf(layer: Layer, now: number, meaning: Meaning): Look {
  const { tracks, colors, fill, stroke, shadow, text } = layer;
  const color = (name: string, still: Color): RGBA => colorAlong(colors[name], now, still, meaning);
  const number = (name: string, still: number): number => evalTrack(tracks[name], now, still);
  const paint = (p: Paint): Paint<RGBA> => {
    if (p.kind === "solid") return { kind: "solid", color: color("fill", p.color) };
    const values: Record<string, number> = {};
    for (const name in p.values) values[name] = number(`fill.${name}`, p.values[name]!);
    return { kind: p.kind, stops: p.stops.map((s, i) => ({ at: number(`fill.at.${i}`, s.at), color: color(`fill.${i}`, s.color) })), values };
  };
  return {
    fill: fill && paint(fill),
    stroke: stroke && { color: color("stroke", stroke.color), width: number("strokeWidth", stroke.width), dash: stroke.dash },
    shadow: shadow && { color: color("shadow", shadow.color), blur: number("shadowBlur", shadow.blur), x: number("shadowX", shadow.x), y: number("shadowY", shadow.y) },
    text: text && {
      ...text,
      color: color("fill", text.color),
      stroke: text.stroke && { color: color("stroke", text.stroke.color), width: number("strokeWidth", text.stroke.width) },
    },
  };
}
