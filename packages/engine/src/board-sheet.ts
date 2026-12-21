import type { Panel } from "@videoscript/lang";

/**
 * The storyboard sheet: panels laid out on paper with their numbers, captions
 * and arrows, twelve to a sheet at most.
 *
 * A sheet is read by a person and by a vision model, both of which want the
 * same things: a number to name a panel by, words large enough to read, and
 * motion that cannot be taken for part of the picture. So everything said
 * about motion (arrows, the camera mark) is in one colour that nothing else on
 * the paper has, and nothing lies on the picture but the arrows.
 *
 *   +---+
 *   | 3 | start                [frame mark] camera     the strip: which panel, which moment of its scene
 *   +---+-----------------------------------------+
 *   |  the picture, 320 px wide, with its arrows  |
 *   +---------------------------------------------+
 *   title                                              the caption: what is said of the scene
 *   0.00s – 2.00s                         frame 36
 *   intent, notes, the words on screen
 *
 * Words are wrapped to the width of the panel and cut with an ellipsis after a
 * few lines, and a row of panels is as high as its longest caption: no caption
 * ever reaches the panel below or beside it.
 *
 * Everything is lettered in JetBrains Mono, which the host has to have loaded
 * (`loadFonts`); without it the browser's own monospace font is used. Every
 * mark is drawn: there is no symbol or emoji in it that a font would have to
 * have.
 */

/** A sheet, and where the pictures on it are. */
export interface Sheet {
  canvas: OffscreenCanvas;
  /** The picture of each panel, in sheet pixels, without its strip and its caption. `index` is the panel's own. */
  rects: { index: number; x: number; y: number; w: number; h: number }[];
}

/** The most panels on one sheet. */
export const PANELS_PER_SHEET = 12;

const PAPER = "#f3efe6";
const INK = "#2a2a2a";
/** Ink for what matters less: 4.9 to 1 on the paper. */
const FAINT = "#6b665c";
/** Everything that says "this moves". */
const MOTION = "#c62f06";

/** The width of a panel. */
const PANEL_WIDTH = 320;
/** A frame so tall that its panel would be higher than this is drawn narrower instead: a canvas has a largest size. */
const MAX_PICTURE_HEIGHT = 1280;
const MARGIN = 32;
const COLUMN_GAP = 28;
const ROW_GAP = 34;
const HEADER = 40;
const STRIP = 26;
/** From the bottom of the picture to the top of the caption. */
const CAPTION_GAP = 10;

const face = (weight: number, size: number): string => `${weight} ${size}px "JetBrains Mono", Consolas, monospace`;

/** How a part of the caption is lettered, and how many lines of it are shown. */
interface Style {
  font: string;
  color: string;
  lineHeight: number;
  maxLines: number;
}
const TITLE: Style = { font: face(800, 18), color: INK, lineHeight: 24, maxLines: 2 };
const TIME: Style = { font: face(500, 14), color: FAINT, lineHeight: 21, maxLines: 1 };
const INTENT: Style = { font: face(600, 14), color: INK, lineHeight: 20, maxLines: 4 };
const NOTE: Style = { font: face(400, 14), color: INK, lineHeight: 20, maxLines: 3 };
const WORDS: Style = { font: face(400, 14), color: FAINT, lineHeight: 20, maxLines: 2 };
const MOVING: Style = { font: face(500, 13), color: MOTION, lineHeight: 19, maxLines: 2 };
/** The most lines all the notes of a scene take together. */
const NOTE_LINES = 7;
/** How far a note's text is set in, to the right of its dash. */
const NOTE_INDENT = 16;

const ID_FONT = face(700, 13);
const ID_HEIGHT = 18;
const ID_PADDING = 4;
/** An ID longer than this part of the picture's width is cut. */
const ID_SHARE = 0.55;
const HEAD_LENGTH = 13;
const HEAD_WIDTH = 11;
/** An arrow is drawn at least this long, however little of it is inside the frame. */
const MIN_ARROW = 26;
/** How far from the picture's edge an arrow that leaves it ends. */
const ARROW_INSET = 4;

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

/** How wide a text is, in pixels. */
export type Measure = (text: string) => number;

const ELLIPSIS = "…";
/** No caption shows more characters than this of one text. The rest need not be looked at. */
const LONGEST = 2000;

const graphemes = (text: string): string[] =>
  Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment);

/** A text as one line: line breaks, tabs and runs of spaces become one space, and what cannot be seen is left out. */
const oneLine = (text: string): string => text.slice(0, LONGEST).replace(/\s+/gu, " ").replace(/\p{Cc}/gu, "").trim();

/** The text with an ellipsis after it, shortened until both fit. */
function cut(text: string, width: number, measure: Measure): string {
  const parts = graphemes(text);
  while (parts.length > 0 && measure(parts.join("").trimEnd() + ELLIPSIS) > width) parts.pop();
  return parts.join("").trimEnd() + ELLIPSIS;
}

/**
 * Breaks a text into at most `maxLines` lines no wider than `width`: between
 * words, and inside a word only when it is wider than a whole line (a long ID,
 * or a script that is written without spaces). When there is more text than
 * lines, the last line ends in an ellipsis. An empty text has no lines.
 */
export function wrapText(text: string, width: number, maxLines: number, measure: Measure): string[] {
  const lines: string[] = [];
  let line = "";
  /** Ends the line. False when there is no room for another, though more is to come. */
  const next = (): boolean => {
    lines.push(line);
    line = "";
    return lines.length < maxLines;
  };
  const full = (): string[] => {
    const last = lines.length - 1;
    lines[last] = cut(lines[last]!, width, measure);
    return lines;
  };
  if (!(maxLines >= 1)) return [];
  for (const word of oneLine(text).split(" ")) {
    if (word === "") continue;
    const longer = line === "" ? word : `${line} ${word}`;
    if (measure(longer) <= width) {
      line = longer;
      continue;
    }
    if (line !== "" && !next()) return full();
    if (measure(word) <= width) {
      line = word;
      continue;
    }
    for (const part of graphemes(word)) {
      // One character is put down whatever its width: a line has to hold something.
      if (line !== "" && measure(line + part) > width && !next()) return full();
      line += part;
    }
  }
  if (line !== "") lines.push(line);
  return lines;
}

// ---------------------------------------------------------------------------
// Arrows
// ---------------------------------------------------------------------------

type Point = readonly [number, number];

/** An arrow as it is drawn, in pixels of the picture. */
export interface DrawnArrow {
  id: string;
  from: Point;
  to: Point;
  /** Whether the layer starts inside the frame: then a ring marks where. */
  starts: boolean;
}

/**
 * The part of an arrow that is inside a picture of that size: null when none
 * is, or when its ends are not numbers. An arrow that leaves the picture ends
 * just inside its edge, one that comes in starts there, and both keep their
 * direction. When only a scrap of it is inside, it is drawn longer than it is,
 * so that its direction can still be seen.
 */
export function clipArrow(id: string, from: Point, to: Point, width: number, height: number): DrawnArrow | null {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  if (!(length > 0) || !Number.isFinite(length)) return null;

  // Where along the arrow (0 to 1) it is inside: Liang and Barsky's way.
  let t0 = 0;
  let t1 = 1;
  for (const [start, d, size] of [[from[0], dx, width], [from[1], dy, height]] as const) {
    if (d === 0) {
      if (start < 0 || start > size) return null;
      continue;
    }
    const one = -start / d;
    const other = (size - start) / d;
    t0 = Math.max(t0, Math.min(one, other));
    t1 = Math.min(t1, Math.max(one, other));
  }
  if (!(t0 <= t1)) return null;
  const starts = t0 === 0;
  // Where it leaves the picture its head stops short of the edge, to be seen whole.
  if (t1 < 1) t1 = Math.max(t0, t1 - ARROW_INSET / length);

  const reach = MIN_ARROW / length;
  if (t1 - t0 < reach) {
    // On into the picture from where it came in, or back into it from where it leaves.
    if (starts) t0 = t1 - reach;
    else t1 = t0 + reach;
  }
  const at = (t: number): Point => [from[0] + dx * t, from[1] + dy * t];
  return { id, from: at(t0), to: at(t1), starts };
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** How much of the arrow's line runs under a box, in pixels, looked at every few pixels. */
function lineUnder(arrow: DrawnArrow, box: Box): number {
  const length = Math.hypot(arrow.to[0] - arrow.from[0], arrow.to[1] - arrow.from[1]);
  const steps = Math.max(1, Math.ceil(length / 4));
  let under = 0;
  for (let i = 0; i <= steps; i++) {
    const x = arrow.from[0] + ((arrow.to[0] - arrow.from[0]) * i) / steps;
    const y = arrow.from[1] + ((arrow.to[1] - arrow.from[1]) * i) / steps;
    if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) under += 4;
  }
  return under;
}

/** The box around an arrow's head. */
function headBox({ from, to }: DrawnArrow): Box {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const ux = (to[0] - from[0]) / length;
  const uy = (to[1] - from[1]) / length;
  const w = Math.abs(ux) * HEAD_LENGTH + Math.abs(uy) * HEAD_WIDTH;
  const h = Math.abs(uy) * HEAD_LENGTH + Math.abs(ux) * HEAD_WIDTH;
  return { x: to[0] - (ux * HEAD_LENGTH + w) / 2, y: to[1] - (uy * HEAD_LENGTH + h) / 2, w, h };
}

/** Where along an arrow its ID is tried, best first: the middle, then toward either end. */
const ALONG: readonly number[] = [0.5, 0.35, 0.65, 0.2, 0.8, 0.05];

/**
 * A place for the ID of each arrow: beside its own line, inside the picture,
 * on no other ID and on no arrow's head, and on as little as possible of the
 * other lines. Null for an ID that has no such place left. `widths` are the
 * widths of the plates the IDs are written on.
 */
export function placeIds(arrows: readonly DrawnArrow[], widths: readonly number[], width: number, height: number): (Box | null)[] {
  const heads = arrows.map(headBox);
  const placed: Box[] = [];
  return arrows.map((arrow, i) => {
    const w = widths[i]!;
    const h = ID_HEIGHT;
    const dx = arrow.to[0] - arrow.from[0];
    const dy = arrow.to[1] - arrow.from[1];
    const length = Math.hypot(dx, dy) || 1;
    // Across the line. The side above it, or to the right of an upright one, is tried first.
    let nx = -dy / length;
    let ny = dx / length;
    if (ny > 0 || (ny === 0 && nx < 0)) [nx, ny] = [-nx, -ny];
    // Far enough out that the plate clears the line it belongs to.
    const out = (Math.abs(nx) * w + Math.abs(ny) * h) / 2 + HEAD_WIDTH / 2 + 1;

    let best: Box | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (const t of ALONG) {
      for (const side of [1, -1]) {
        const x = arrow.from[0] + dx * t + nx * out * side - w / 2;
        const y = arrow.from[1] + dy * t + ny * out * side - h / 2;
        const box: Box = { x: Math.min(Math.max(x, 2), width - w - 2), y: Math.min(Math.max(y, 2), height - h - 2), w, h };
        if (placed.some((other) => overlap(box, other) > 0) || heads.some((head) => overlap(box, head) > 0)) continue;
        const cost = arrows.reduce((sum, other) => sum + lineUnder(other, box), 0);
        if (cost < least) {
          least = cost;
          best = box;
        }
        if (cost === 0) break;
      }
      if (least === 0) break;
    }
    if (best) placed.push(best);
    return best;
  });
}

// ---------------------------------------------------------------------------
// One panel
// ---------------------------------------------------------------------------

type Context = OffscreenCanvasRenderingContext2D;

/** A measurer in one font. The context's own font is changed by it. */
function measureIn(ctx: Context, font: string): Measure {
  return (text) => {
    ctx.font = font;
    return ctx.measureText(text).width;
  };
}

/** A panel's arrows, worked out for a picture of one size. */
interface Motion {
  arrows: { arrow: DrawnArrow; id: string; plate: Box | null }[];
  /** The IDs that are not on the picture: there was no place left for them, or their arrow is all outside the frame. The caption has them. */
  unnamed: string[];
}

function motionOf(ctx: Context, panel: Panel, frame: { width: number; height: number }, width: number, height: number): Motion {
  const sx = width / frame.width;
  const sy = height / frame.height;
  const measure = measureIn(ctx, ID_FONT);
  const clipped = panel.arrows.map(({ id, from, to }) => clipArrow(id, [from[0] * sx, from[1] * sy], [to[0] * sx, to[1] * sy], width, height));
  const arrows = clipped.filter((arrow) => arrow !== null);
  const ids = arrows.map((arrow) => wrapText(arrow.id, width * ID_SHARE, 1, measure)[0] ?? "");
  const plates = placeIds(arrows, ids.map((id) => Math.ceil(measure(id)) + 2 * ID_PADDING), width, height);
  return {
    arrows: arrows.map((arrow, i) => ({ arrow, id: ids[i]!, plate: plates[i]! })),
    unnamed: [...arrows.filter((_, i) => plates[i] === null).map((arrow) => arrow.id), ...panel.arrows.filter((_, i) => clipped[i] === null).map((arrow) => arrow.id)],
  };
}

/** Draws the arrows of a panel over its picture, whose top left corner is at (x, y). Nothing is drawn outside the picture. */
function drawMotion(ctx: Context, motion: Motion, x: number, y: number, width: number, height: number): void {
  if (motion.arrows.length === 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.translate(x, y);
  ctx.lineCap = "butt";
  // Where many layers move the lines are thinner, so that the picture can be seen between them.
  const weight = motion.arrows.length > 12 ? 1.5 : 2.25;

  const shafts = motion.arrows.map(({ arrow }) => {
    const dx = arrow.to[0] - arrow.from[0];
    const dy = arrow.to[1] - arrow.from[1];
    const length = Math.hypot(dx, dy);
    return { arrow, ux: dx / length, uy: dy / length, neck: [arrow.to[0] - (dx / length) * (HEAD_LENGTH - 1), arrow.to[1] - (dy / length) * (HEAD_LENGTH - 1)] as Point };
  });
  /** One path for every arrow: its line up to the neck, or its head. */
  const line = ({ arrow, neck }: (typeof shafts)[number]): void => {
    ctx.beginPath();
    ctx.moveTo(arrow.from[0], arrow.from[1]);
    ctx.lineTo(neck[0], neck[1]);
  };
  const head = ({ arrow, ux, uy }: (typeof shafts)[number]): void => {
    const bx = arrow.to[0] - ux * HEAD_LENGTH;
    const by = arrow.to[1] - uy * HEAD_LENGTH;
    ctx.beginPath();
    ctx.moveTo(arrow.to[0], arrow.to[1]);
    ctx.lineTo(bx - uy * (HEAD_WIDTH / 2), by + ux * (HEAD_WIDTH / 2));
    ctx.lineTo(bx + uy * (HEAD_WIDTH / 2), by - ux * (HEAD_WIDTH / 2));
    ctx.closePath();
  };

  // All the paper under the arrows first, so that no arrow is cut by the paper of another.
  ctx.strokeStyle = PAPER;
  ctx.lineJoin = "round";
  for (const shaft of shafts) {
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = weight + 3;
    line(shaft);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3;
    head(shaft);
    ctx.stroke();
  }
  ctx.strokeStyle = MOTION;
  ctx.fillStyle = MOTION;
  for (const shaft of shafts) {
    ctx.lineWidth = weight;
    ctx.setLineDash([7, 4]);
    line(shaft);
    ctx.stroke();
    ctx.setLineDash([]);
    head(shaft);
    ctx.fill();
    if (shaft.arrow.starts) {
      ctx.beginPath();
      ctx.arc(shaft.arrow.from[0], shaft.arrow.from[1], 3.5, 0, Math.PI * 2);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.fillStyle = MOTION;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // And the names over everything.
  ctx.font = ID_FONT;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (const { id, plate } of motion.arrows) {
    if (!plate) continue;
    ctx.fillStyle = PAPER;
    ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
    ctx.fillStyle = MOTION;
    ctx.fillText(id, plate.x + ID_PADDING, plate.y + plate.h / 2 + 0.5);
  }
  ctx.restore();
}

/** The mark of a camera move: a frame, and an arrow out of its corner. `x` and `y` are its top left; it is 22 by 16. */
function drawCameraMark(ctx: Context, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = MOTION;
  ctx.fillStyle = MOTION;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 5, 14, 10);
  // Clear of the frame's corner, so that the arrow reads as going through it.
  ctx.fillStyle = PAPER;
  ctx.fillRect(11, 3, 6, 6);
  ctx.fillStyle = MOTION;
  ctx.beginPath();
  ctx.moveTo(8, 10.5);
  ctx.lineTo(17, 3.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(21.5, 0.5);
  ctx.lineTo(13.5, 1.8);
  ctx.lineTo(18.4, 8.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A line of a caption. */
interface Line {
  style: Style;
  text: string;
  /** Written at the right end of the same line. */
  right?: string;
  /** Set in under the dash of a note; "first" has the dash. */
  note?: "first" | "rest";
  /** Space above the line, in pixels: the first line of a part has some. */
  above?: number;
}

/** Between two parts of a caption. */
const PART_GAP = 5;

function captionLines(ctx: Context, panel: Panel, unnamed: readonly string[]): Line[] {
  const { title, time, intent, notes, texts } = panel.caption;
  const lines: Line[] = [];
  const add = (text: string, style: Style): void => {
    wrapText(text, PANEL_WIDTH, style.maxLines, measureIn(ctx, style.font)).forEach((line, i) => lines.push({ style, text: line, above: i === 0 && lines.length > 0 ? PART_GAP : 0 }));
  };
  add(title, TITLE);
  lines.push({ style: TIME, text: time, right: `frame ${panel.frame}` });
  if (intent !== null) add(intent, INTENT);

  const blocks = notes.map((note) => wrapText(note, PANEL_WIDTH - NOTE_INDENT, NOTE.maxLines, measureIn(ctx, NOTE.font))).filter((block) => block.length > 0);
  const total = blocks.reduce((sum, block) => sum + block.length, 0);
  // When they do not all fit, the last line is for saying how many are left out.
  let room = total > NOTE_LINES ? NOTE_LINES - 1 : NOTE_LINES;
  let shown = 0;
  for (const block of blocks) {
    if (block.length > room) break;
    room -= block.length;
    shown++;
    block.forEach((text, i) => lines.push({ style: NOTE, text, note: i === 0 ? "first" : "rest", above: i === 0 && shown === 1 ? PART_GAP : 0 }));
  }
  const left = blocks.length - shown;
  if (left > 0) lines.push({ style: WORDS, text: `and ${left} more ${left === 1 ? "note" : "notes"}`, note: "rest" });

  const words = texts.map(oneLine).filter((text) => text !== "");
  if (words.length > 0) add(`on screen: ${words.map((text) => `"${text}"`).join(", ")}`, WORDS);
  if (unnamed.length > 0) add(`also moving: ${unnamed.join(", ")}`, MOVING);
  return lines;
}

const heightOf = (lines: readonly Line[]): number => lines.reduce((sum, line) => sum + (line.above ?? 0) + line.style.lineHeight, 0);

function drawCaption(ctx: Context, lines: readonly Line[], x: number, top: number): void {
  ctx.textBaseline = "alphabetic";
  let y = top;
  for (const { style, text, right, note, above } of lines) {
    y += above ?? 0;
    const baseline = Math.round(y + style.lineHeight * 0.72);
    ctx.font = style.font;
    ctx.fillStyle = style.color;
    ctx.textAlign = "left";
    if (note === "first") ctx.fillRect(x, baseline - 5, 8, 2);
    ctx.fillText(text, x + (note === undefined ? 0 : NOTE_INDENT), baseline);
    if (right !== undefined) {
      ctx.textAlign = "right";
      ctx.fillText(right, x + PANEL_WIDTH, baseline);
    }
    y += style.lineHeight;
  }
}

/** The strip over a picture: the panel's number in a tab, which moment of the scene it is, and the camera mark. */
function drawStrip(ctx: Context, panel: Panel, x: number, y: number): void {
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.font = face(800, 16);
  // Counted from 1, as people do.
  const number = String(panel.index + 1);
  const tab = Math.max(32, Math.ceil(ctx.measureText(number).width) + 16);
  ctx.fillStyle = INK;
  // One pixel out and one down, to join the picture's outline.
  ctx.fillRect(x - 1, y, tab, STRIP);
  ctx.fillStyle = PAPER;
  ctx.fillText(number, x - 1 + tab / 2, y + 19);

  ctx.textAlign = "left";
  ctx.font = face(600, 14);
  ctx.fillStyle = INK;
  ctx.fillText(panel.label, x + tab + 8, y + 18);
  if (panel.cameraMove) {
    const word = "camera moves";
    ctx.fillStyle = MOTION;
    ctx.textAlign = "right";
    ctx.fillText(word, x + PANEL_WIDTH, y + 18);
    drawCameraMark(ctx, x + PANEL_WIDTH - Math.ceil(ctx.measureText(word).width) - 30, y + 5);
  }
}

// ---------------------------------------------------------------------------
// The sheet
// ---------------------------------------------------------------------------

function context(canvas: OffscreenCanvas): Context {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("could not get a 2D context to draw a storyboard sheet with");
  return ctx;
}

/** The size a panel's picture is drawn at: 320 px wide, in the shape of the frame. */
function pictureSize(frame: { width: number; height: number }): { width: number; height: number } {
  const scale = Math.min(PANEL_WIDTH / frame.width, MAX_PICTURE_HEIGHT / frame.height);
  return { width: Math.max(1, Math.round(frame.width * scale)), height: Math.max(1, Math.round(frame.height * scale)) };
}

function composeSheet(panels: readonly Panel[], bitmaps: readonly ImageBitmap[], frame: { width: number; height: number }): Sheet {
  const picture = pictureSize(frame);
  // A sheet with fewer panels than a row holds is only as wide as they are.
  const columns = Math.min(panels.length, frame.height > frame.width ? 4 : 3);
  const measuring = context(new OffscreenCanvas(1, 1));
  const parts = panels.map((panel) => {
    const motion = motionOf(measuring, panel, frame, picture.width, picture.height);
    return { motion, caption: captionLines(measuring, panel, motion.unnamed) };
  });

  // The top of each row: as far down as the longest caption of the row before needs.
  const tops: number[] = [];
  let y = MARGIN + HEADER;
  for (let i = 0; i < panels.length; i += columns) {
    tops.push(y);
    const longest = Math.max(...parts.slice(i, i + columns).map(({ caption }) => heightOf(caption)));
    y += STRIP + picture.height + 1 + CAPTION_GAP + longest + ROW_GAP;
  }
  const canvas = new OffscreenCanvas(2 * MARGIN + columns * PANEL_WIDTH + (columns - 1) * COLUMN_GAP, y - ROW_GAP + MARGIN);
  const ctx = context(canvas);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = face(800, 16);
  ctx.fillStyle = INK;
  ctx.fillText("storyboard", MARGIN, MARGIN + 12);
  ctx.textAlign = "right";
  ctx.font = face(500, 14);
  ctx.fillStyle = FAINT;
  const first = panels[0]!.index + 1;
  const last = panels[panels.length - 1]!.index + 1;
  ctx.fillText(first === last ? `panel ${first}` : `panels ${first} to ${last}`, canvas.width - MARGIN, MARGIN + 12);

  const rects: Sheet["rects"] = [];
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  panels.forEach((panel, i) => {
    const x = MARGIN + (i % columns) * (PANEL_WIDTH + COLUMN_GAP);
    const top = tops[Math.floor(i / columns)]!;
    const below = top + STRIP;
    drawStrip(ctx, panel, x, top);
    ctx.drawImage(bitmaps[i]!, x, below, picture.width, picture.height);
    drawMotion(ctx, parts[i]!.motion, x, below, picture.width, picture.height);
    // Around the picture, not on it.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, below - 0.5, picture.width + 1, picture.height + 1);
    drawCaption(ctx, parts[i]!.caption, x, below + picture.height + 1 + CAPTION_GAP);
    rects.push({ index: panel.index, x, y: below, w: picture.width, h: picture.height });
  });
  return { canvas, rects };
}

/**
 * Lays panels out on sheets, in their order: twelve to a sheet at most, four
 * to a row when the frame is taller than wide and three otherwise. No panels
 * give no sheets.
 *
 * `bitmaps` are the panels' pictures, one for each and in the same order, as
 * `Player.renderBoard` gives them; they are left open. `frame` is the size of
 * the piece, which the arrows are measured in.
 *
 * Load the bundled fonts first (`loadFonts`). It works in a page and in a
 * Worker.
 */
export function composeSheets(panels: Panel[], bitmaps: ImageBitmap[], frame: { width: number; height: number }): Sheet[] {
  if (panels.length !== bitmaps.length) throw new Error(`a storyboard of ${panels.length} panels needs as many pictures, not ${bitmaps.length}`);
  if (panels.length === 0) return [];
  if (!(frame.width > 0) || !(frame.height > 0) || !Number.isFinite(frame.width) || !Number.isFinite(frame.height)) {
    throw new Error(`a storyboard cannot be laid out for a frame of ${frame.width}x${frame.height}`);
  }
  const sheets: Sheet[] = [];
  for (let i = 0; i < panels.length; i += PANELS_PER_SHEET) {
    sheets.push(composeSheet(panels.slice(i, i + PANELS_PER_SHEET), bitmaps.slice(i, i + PANELS_PER_SHEET), frame));
  }
  return sheets;
}
