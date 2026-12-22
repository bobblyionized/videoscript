import type { RGBA, TextSpec as AnyText } from "@videoscript/lang";
import { cssColor } from "./color.js";
import { FONT_WEIGHTS, fontsGeneration } from "./fonts.js";

/** A text as the recipe of a frame has it, with its colours worked out. */
type TextSpec = AnyText<RGBA>;

/**
 * Text: how a `TextSpec` is laid out, measured and drawn.
 *
 * A text is a block of lines, broken only where the text has a newline. Every
 * line is `LINE_HEIGHT` times the font size high, and the block is as wide as
 * its longest line: that is the text's box, the thing `anchor` and `pos` place.
 * `align` moves the shorter lines inside it. Tracking is added between the
 * letters of a line, never after its last one, so it does not push a centred
 * line off centre.
 *
 * A text is always laid out and drawn at its own font size, in layer pixels;
 * the scale it is rasterized at is a transform on top. So its box does not
 * depend on how large it is shown, and a font that changes its drawing with
 * its size (Inter has an optical-size axis) does not change under a zoom.
 *
 * Laying out (`layoutText`) is plain arithmetic over a measurer. Measuring for
 * real (`textBox`, `textLayout`) and drawing need a 2D canvas, and the fonts
 * registered first (`loadFonts` in "fonts.ts"): a text measured before its font
 * has loaded is measured in whatever the browser falls back to.
 *
 * The letters are put down by the canvas, and the canvas fits them to its
 * pixels. Measured in Edge: at a font size of 100 canvas pixels the baseline
 * lands on a whole row wherever it is asked for, and at 200 it does not; an
 * "H" of 300 canvas pixels sat 0.4 px to one side of where the same letter
 * sat at every larger scale, while an "o" did not move at all. So the ink of a
 * text can be up to half a texel from its true place inside its texture, and
 * differently at each scale it is rasterized at. The box, the anchor and the
 * place of the texture on screen are exact; only the ink inside wanders.
 */

/** The height of a line, in font sizes. */
export const LINE_HEIGHT = 1.2;

/** The family a text is drawn in when it asks for one that is not bundled: nothing is ever drawn in a font of the machine's. */
const FALLBACK_FAMILY = "Inter";
/** The weight when a spec's is not a number. */
const FALLBACK_WEIGHT = 400;
/** How many layouts are remembered. Past it they are all forgotten: a piece has far fewer texts on screen than this. */
const MAX_LAYOUTS = 512;

/** What a measurer says of one line. */
export interface LineMeasure {
  /** From the line's start to where a next letter would go, with the tracking between its letters and none after the last. */
  width: number;
  /** How far the ink reaches left of the line's start, right of it, above the baseline and below it. Any may be negative. */
  left: number;
  right: number;
  ascent: number;
  descent: number;
}

/** Measures lines in one font at one size: a canvas, or a stand-in for one. */
export interface TextMeasurer {
  /** The font's own ascent and descent, whatever the letters. */
  font(): { ascent: number; descent: number };
  line(text: string): LineMeasure;
}

/** One line of a laid-out text, in layer pixels from the top left of the text's box. */
export interface TextLine {
  text: string;
  /** Where the line starts. */
  x: number;
  /** Where its baseline lies. */
  baseline: number;
  width: number;
}

/** A text laid out. */
export interface TextLayout {
  /** The text's box: the longest line by the number of lines. */
  readonly width: number;
  readonly height: number;
  readonly lines: readonly TextLine[];
  /**
   * How far the ink of the letters reaches past the box, on whichever side it
   * reaches furthest; 0 when it all stays inside. Letters taller than a line
   * (Anton's), a ring over a capital, a descender on the last line, a hook
   * that starts left of its letter: none of it is part of the box, and all of
   * it must fit in the margin of the texture.
   */
  readonly overhang: number;
}

const EMPTY: TextLayout = Object.freeze({ width: 0, height: 0, lines: Object.freeze([]) as readonly TextLine[], overhang: 0 });

/** The font size, or 0 when it is not a size a text can be drawn at. */
function sizeOf(spec: TextSpec): number {
  return spec.size > 0 && Number.isFinite(spec.size) ? spec.size : 0;
}

function trackingOf(spec: TextSpec): number {
  return Number.isFinite(spec.tracking) ? spec.tracking : 0;
}

function familyOf(spec: TextSpec): string {
  return Object.hasOwn(FONT_WEIGHTS, spec.font) ? spec.font : FALLBACK_FAMILY;
}

/**
 * The weight a text is drawn at: a whole number, inside the range its family
 * is registered for. A weight past the end of a variable font's range is the
 * end of the range, asked for by that number, so that it is the same drawing
 * to the last pixel. A static font is registered for every weight and is asked
 * for whatever the text says; it has one drawing to give.
 */
function weightOf(spec: TextSpec): number {
  const [lightest, heaviest] = FONT_WEIGHTS[familyOf(spec)] ?? [1, 1000];
  const weight = Number.isFinite(spec.weight) ? Math.round(spec.weight) : FALLBACK_WEIGHT;
  return Math.min(heaviest, Math.max(lightest, weight));
}

/** The stroke of a text when it has one that shows. */
function strokeOf(spec: TextSpec): { color: RGBA; width: number } | null {
  const stroke = spec.stroke;
  return stroke && stroke.color[3] > 0 && stroke.width > 0 && Number.isFinite(stroke.width) ? stroke : null;
}

/** Whether a line has anything to draw: a line of spaces has a width and no ink. */
const inked = (line: string): boolean => /\S/.test(line);

/**
 * The font of a text as a CSS shorthand, at the text's own size in pixels.
 * The family is always one of the bundled ones, so it needs no escaping.
 */
export function fontOf(spec: TextSpec): string {
  return `${weightOf(spec)} ${sizeOf(spec)}px "${familyOf(spec)}"`;
}

/**
 * Whether a text puts down any ink: it has a letter that is not a space, a
 * size above zero, and a colour or a stroke that shows.
 */
export function textInks(spec: TextSpec): boolean {
  if (typeof spec.text !== "string" || !inked(spec.text) || !(sizeOf(spec) > 0)) return false;
  return spec.color[3] > 0 || strokeOf(spec) !== null;
}

/**
 * Lays a text out with a measurer: lines broken at newlines ("\n", "\r\n" or
 * "\r"), each `LINE_HEIGHT` sizes high, in a box as wide as the longest.
 *
 * The baseline of a line sits where CSS would put it: the font's ascent and
 * descent together are centred in the line. A font taller than the line (Anton
 * is 1.5 sizes from ascent to descent) is centred the same way and reaches out
 * of it on both sides.
 *
 * A size that is not above zero gives the empty layout, as do measures that
 * are not numbers.
 */
export function layoutText(spec: TextSpec, measurer: TextMeasurer): TextLayout {
  const size = sizeOf(spec);
  if (!(size > 0) || typeof spec.text !== "string") return EMPTY;
  const texts = spec.text.split(/\r\n|\r|\n/);
  const lineHeight = LINE_HEIGHT * size;
  const font = measurer.font();
  const firstBaseline = (lineHeight - (font.ascent + font.descent)) / 2 + font.ascent;

  const measures = texts.map((text) => measurer.line(text));
  let width = 0;
  for (const m of measures) width = Math.max(width, m.width);
  const height = texts.length * lineHeight;
  const share = spec.align === "left" ? 0 : spec.align === "right" ? 1 : 0.5;

  let overhang = 0;
  const lines = texts.map((text, i): TextLine => {
    const m = measures[i]!;
    // A line is never wider than the box, but tracking can make one narrower than nothing.
    const lineWidth = Math.max(0, m.width);
    const x = (width - lineWidth) * share;
    const baseline = i * lineHeight + firstBaseline;
    if (inked(text)) overhang = Math.max(overhang, m.left - x, x + m.right - width, m.ascent - baseline, baseline + m.descent - height);
    return { text, x, baseline, width: lineWidth };
  });
  if (![width, height, overhang, firstBaseline].every(Number.isFinite)) return EMPTY;
  return { width, height, lines, overhang };
}

type Context = OffscreenCanvasRenderingContext2D;

/** Sets everything about a context that decides how a line is measured and where its letters fall. */
function style(ctx: Context, spec: TextSpec): void {
  ctx.font = fontOf(spec);
  ctx.letterSpacing = `${trackingOf(spec)}px`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.direction = "ltr";
  ctx.fontKerning = "normal";
  // Asks for letters placed and shaped as the font's outlines say, not fitted to a pixel grid: the
  // text is drawn under a transform and should be the same text at every scale. (Edge fits them
  // all the same, as far as can be measured: see the note at the top of this file.)
  ctx.textRendering = "geometricPrecision";
}

let measuring: Context | null = null;

/** A context that is only ever measured with. */
function measuringContext(): Context {
  if (measuring) return measuring;
  if (typeof OffscreenCanvas === "undefined") throw new Error("measuring text needs a 2D canvas (OffscreenCanvas), which this environment does not have");
  const ctx = new OffscreenCanvas(1, 1).getContext("2d");
  if (!ctx) throw new Error("could not get a 2D context to measure text with");
  measuring = ctx;
  return ctx;
}

let spacingTrails: boolean | null = null;

/**
 * Whether the canvas counts letter spacing after the last letter of a line
 * into the line's width. Browsers do, as CSS lays text out; asked rather than
 * assumed, since the box of every tracked text depends on it.
 */
function trailingSpacing(ctx: Context): boolean {
  if (spacingTrails !== null) return spacingTrails;
  ctx.save();
  ctx.font = `${FALLBACK_WEIGHT} 100px "${FALLBACK_FAMILY}"`;
  ctx.letterSpacing = "0px";
  const plain = ctx.measureText("H").width;
  ctx.letterSpacing = "40px";
  const spaced = ctx.measureText("H").width;
  ctx.restore();
  spacingTrails = spaced - plain > 20;
  return spacingTrails;
}

/** A measurer on a canvas, for one spec. */
function canvasMeasurer(ctx: Context, spec: TextSpec): TextMeasurer {
  const tracking = trackingOf(spec);
  const trailing = tracking !== 0 && trailingSpacing(ctx) ? tracking : 0;
  style(ctx, spec);
  return {
    font() {
      const m = ctx.measureText("");
      return { ascent: m.fontBoundingBoxAscent, descent: m.fontBoundingBoxDescent };
    },
    line(text) {
      const m = ctx.measureText(text);
      return {
        width: text.length > 0 ? m.width - trailing : 0,
        left: m.actualBoundingBoxLeft,
        right: m.actualBoundingBoxRight,
        ascent: m.actualBoundingBoxAscent,
        descent: m.actualBoundingBoxDescent,
      };
    },
  };
}

const layouts = new Map<string, TextLayout>();
/** The `fontsGeneration` the remembered layouts were measured under. */
let measuredUnder = -1;

/**
 * A text laid out and measured with the fonts registered now. Layouts are
 * remembered, since a text on screen is asked for its box every frame, and
 * forgotten when `loadFonts` registers fonts: what was measured before a font
 * arrived was measured in another.
 */
export function textLayout(spec: TextSpec): TextLayout {
  if (!(sizeOf(spec) > 0) || typeof spec.text !== "string") return EMPTY;
  if (measuredUnder !== fontsGeneration()) {
    layouts.clear();
    measuredUnder = fontsGeneration();
  }
  const key = JSON.stringify([spec.text, familyOf(spec), sizeOf(spec), weightOf(spec), spec.align, trackingOf(spec)]);
  let layout = layouts.get(key);
  if (!layout) {
    layout = layoutText(spec, canvasMeasurer(measuringContext(), spec));
    if (layouts.size >= MAX_LAYOUTS) layouts.clear();
    layouts.set(key, layout);
  }
  return layout;
}

/**
 * The box of a text in layer pixels, before any scale: as wide as its longest
 * line, and 1.2 font sizes high for every line. 0 by 0 for a text with no size.
 */
export function textBox(spec: TextSpec): { width: number; height: number } {
  const layout = textLayout(spec);
  return { width: layout.width, height: layout.height };
}

/**
 * How far a text's drawing can reach past its box, in layer pixels: the ink of
 * its letters where they overhang, and half its stroke beyond that (the joins
 * are round, so a stroke reaches half its width from the outline and no more).
 */
export function textSpill(spec: TextSpec): number {
  const stroke = strokeOf(spec);
  return textLayout(spec).overhang + (stroke ? stroke.width / 2 : 0);
}

/**
 * Draws a text with the top left corner of its box at (`x`, `y`) on the
 * canvas, at `scale` canvas pixels per layer pixel.
 *
 * The stroke is drawn first, for all the lines, and the fill over it: the
 * stroke is centred on the outline of the letters, so its outer half shows
 * round them and its inner half lies under the fill. Its joins are round.
 *
 * The context's transform and styles are left as they were found.
 */
export function drawText(ctx: OffscreenCanvasRenderingContext2D, spec: TextSpec, scale: number, x: number, y: number): void {
  if (!textInks(spec)) return;
  const lines = textLayout(spec).lines.filter((line) => inked(line.text));
  const stroke = strokeOf(spec);
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, x, y);
  style(ctx, spec);
  if (stroke) {
    ctx.lineWidth = stroke.width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.setLineDash([]);
    ctx.strokeStyle = cssColor(stroke.color);
    for (const line of lines) ctx.strokeText(line.text, line.x, line.baseline);
  }
  if (spec.color[3] > 0) {
    ctx.fillStyle = cssColor(spec.color);
    for (const line of lines) ctx.fillText(line.text, line.x, line.baseline);
  }
  ctx.restore();
}
