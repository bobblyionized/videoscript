/**
 * The parts of an SVG file as shapes of the language, at the size that a script
 * draws them in.
 *
 * What a file says and how large a line wants it is remembered here for the
 * last few files: a script is compiled again on every save, and its drawings
 * are seldom what has changed.
 */
import { readSvg, type Drawing } from "../syntax/svg.js";
import { place, writePath } from "../syntax/svg/geometry.js";
import type { Paint, ShapeSpec, Stroke } from "../timeline/ir.js";
import { pathBounds, readPath, type Box } from "../timeline/path.js";
import { hexColor, tidy } from "./units.js";

export interface SvgPart {
  shape: Extract<ShapeSpec, { kind: "path" }>;
  /** Where it lies in the drawing, counted from the top left corner of that. */
  box: Box;
  fill: Paint | null;
  stroke: Stroke | null;
  opacity: number;
}

/** How many files are remembered, the last that were read. */
const KEPT = 16;
const files = new Map<string, Drawing>();
const sizes = new WeakMap<Drawing, Map<number, readonly SvgPart[]>>();

/** What is in a file with this text. */
export function drawingOf(text: string): Drawing {
  const known = files.get(text);
  const drawing = known ?? readSvg(text);
  // Of what is no drawing nothing is kept: it can be as large as a file can be.
  if (drawing.problem !== null) return drawing;
  // The one that was asked for last is the last to be forgotten.
  files.delete(text);
  files.set(text, drawing);
  if (files.size > KEPT) files.delete(files.keys().next().value!);
  return drawing;
}

/** How many digits after the point a drawing of this size is written with: enough for one that is shown many times as large. */
const digitsFor = (size: number): number => Math.min(12, Math.max(2, 5 - Math.floor(Math.log10(Math.max(size, 1e-6)))));

/** The parts of a drawing at `scale` times its size. */
export function partsAt(drawing: Drawing, scale: number): readonly SvgPart[] {
  let known = sizes.get(drawing);
  if (known === undefined) sizes.set(drawing, (known = new Map()));
  let parts = known.get(scale);
  if (parts !== undefined) return parts;
  const digits = digitsFor(Math.max(drawing.width, drawing.height) * scale);
  const paint = (color: string | null): Paint | null => (color === null ? null : { kind: "solid", color: hexColor(color.slice(1)) ?? [0, 0, 0, 1] });
  parts = drawing.parts.map((part): SvgPart => {
    const d = scale === 1 ? part.d : writePath(place(readPath(part.d).segs, [scale, 0, 0, scale, 0, 0]), digits);
    const { x, y, w, h } = pathBounds(d);
    const line = paint(part.stroke);
    return {
      shape: { kind: "path", d, ...(part.rule === "evenodd" && { evenodd: true as const }), at: { x: tidy(x), y: tidy(y) } },
      box: { x: tidy(x), y: tidy(y), w: tidy(w), h: tidy(h) },
      fill: paint(part.fill),
      stroke: line?.kind !== "solid" ? null : {
        color: line.color, width: tidy(part.strokeWidth * scale), dash: part.dash === null ? null : part.dash.map((v) => tidy(v * scale)), cap: part.cap, join: part.join, taper: null,
      },
      opacity: part.opacity,
    };
  });
  if (known.size >= KEPT) known.clear();
  known.set(scale, parts);
  return parts;
}
