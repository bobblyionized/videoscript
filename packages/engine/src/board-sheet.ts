import type { Panel } from "@videoscript/lang";

/**
 * The storyboard sheet: panels laid out on paper by scene, with what each scene
 * is for and what moves in it, twelve to a sheet at most.
 *
 * A sheet is read by a person and by a vision model, both of which want the
 * same things: a number to name a panel by, words large enough to read, and
 * motion that cannot be taken for part of the picture. So everything said
 * about motion (arrows, turns, the camera's words) is in one colour, with paper
 * around it, and nothing lies on the picture but that.
 *
 *   ===============================================    a scene: a rule as wide as its panels in this row
 *   title                             0.00s – 2.00s
 *   intent, notes, the words on screen                 said once, whatever the number of its panels
 *
 *   +---+                      +---+
 *   | 3 | start  0.00s  0f     | 4 | pose  1.20s  72f  the strip: which panel, and when it is
 *   +---+------------------+   +---+------------------+
 *   |  the picture, 320 px |   |                      |
 *   +----------------------+   +----------------------+
 *   [mark] pushes in           also moving: pick       what is said of this panel alone
 *
 * Where one scene goes over into the next, an arrow stands before the first
 * panel of the next one, in the space between the pictures, and the name of the
 * transition is the first thing under it.
 *
 * A scene that goes on in the next row, or on the next sheet, has its name
 * there again and says that it continues.
 *
 * Words are wrapped to the width they have and cut with an ellipsis after a
 * few lines, and a row is as high as the longest of them: no caption ever
 * reaches the panel below or beside it.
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

/** What a sheet says of the piece it is of. A timeline has all of it. */
export interface PieceFacts {
  name: string;
  width: number;
  height: number;
  fps: number;
  /** Frames. */
  duration: number;
}

/** The most panels on one sheet. */
export const PANELS_PER_SHEET = 12;
/** No sheet is taller than this: what reads it would make it smaller, and its words with it, or not take it at all. */
const SHEET_HEIGHT = 2000;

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
const STRIP = 26;
/** The line over a scene, and from there to its name. */
const RULE = 2;
const RULE_GAP = 8;
/** From the words of a scene to the strips of its panels, and from a picture to the words under it. */
const HEAD_GAP = 12;
const CAPTION_GAP = 10;
/** About what the head of a sheet takes up, with the margins, and a row besides its pictures: for how many rows there is room. */
const HEAD_WORDS = 130;
const ROW_WORDS = 150;

const face = (weight: number, size: number): string => `${weight} ${size}px "JetBrains Mono", Consolas, monospace`;

/** How a part of the caption is lettered, and how many lines of it are shown. */
interface Style {
  font: string;
  color: string;
  lineHeight: number;
  maxLines: number;
}
const NAME: Style = { font: face(800, 22), color: INK, lineHeight: 30, maxLines: 1 };
const FACTS: Style = { font: face(500, 14), color: FAINT, lineHeight: 20, maxLines: 2 };
const LEGEND: Style = { font: face(500, 14), color: MOTION, lineHeight: 20, maxLines: 2 };
const TITLE: Style = { font: face(800, 18), color: INK, lineHeight: 24, maxLines: 2 };
const TIME: Style = { font: face(500, 14), color: FAINT, lineHeight: 21, maxLines: 1 };
const INTENT: Style = { font: face(600, 14), color: INK, lineHeight: 20, maxLines: 4 };
/** What a script says of the moment a panel shows. */
const MOMENT: Style = { font: face(600, 14), color: INK, lineHeight: 20, maxLines: 4 };
const NOTE: Style = { font: face(400, 14), color: INK, lineHeight: 20, maxLines: 3 };
const WORDS: Style = { font: face(400, 14), color: FAINT, lineHeight: 20, maxLines: 3 };
const CAMERA: Style = { font: face(600, 14), color: MOTION, lineHeight: 20, maxLines: 2 };
const MOVING: Style = { font: face(500, 14), color: MOTION, lineHeight: 20, maxLines: 3 };
const CHANGES: Style = { font: face(500, 14), color: MOTION, lineHeight: 20, maxLines: 2 };
/** The most lines all the notes of a scene take together. */
const NOTE_LINES = 7;
/** How far a note's text is set in, to the right of its dash. */
const NOTE_INDENT = 16;

const NAME_FONT = face(700, 14);
const NAME_HEIGHT = 19;
const NAME_PADDING = 4;
/** A name longer than this part of the picture's width is cut. */
const NAME_SHARE = 0.55;
const HEAD_LENGTH = 13;
const HEAD_WIDTH = 11;
/** An arrow is drawn at least this long, however little of it is inside the frame. */
const MIN_ARROW = 26;
/** How far from the picture's edge an arrow that leaves it ends. */
const ARROW_INSET = 4;
/** A turn is drawn on what turns, at this part of the way from its middle to its corners, but not smaller or larger than can be read. The next one about the same middle is so much larger. */
const TURN_SHARE = 0.6;
const TURN_RADIUS = [18, 72] as const;
const TURN_STEP = 14;
/** Two turns as near to each other as this have one middle. */
const SAME_MIDDLE = 20;
/** The line of a turn is at least this long before its head. */
const TURN_LINE = 9;
/** However far a thing turns, its arrow does not close to a ring: that would have no direction. */
const FULLEST_TURN = 310;
/** The most names that are said of what else moves. */
const ALSO_NAMES = 4;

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
  name: string | null;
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
export function clipArrow(name: string | null, from: Point, to: Point, width: number, height: number): DrawnArrow | null {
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
  return { name, from: at(t0), to: at(t1), starts };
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

/** Where along an arrow its name is tried, best first: the middle, then toward either end. */
const ALONG: readonly number[] = [0.5, 0.35, 0.65, 0.2, 0.8, 0.05];

/**
 * A place for the name of each arrow: beside its own line, inside the picture,
 * on no other name and on no arrow's head, and on as little as possible of the
 * other lines. Null for a name that has no such place left, and for an arrow
 * without one. `widths` are the widths of the plates the names are written on,
 * 0 where there is no name. `cost` says what else a plate should not lie on:
 * the more the worse, and never where it is infinite.
 */
export function placeNames(arrows: readonly DrawnArrow[], widths: readonly number[], width: number, height: number, cost: (box: Box) => number = () => 0): (Box | null)[] {
  const heads = arrows.map(headBox);
  const placed: Box[] = [];
  return arrows.map((arrow, i) => {
    const w = widths[i]!;
    const h = NAME_HEIGHT;
    if (w === 0) return null;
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
        const under = arrows.reduce((sum, other) => sum + lineUnder(other, box), cost(box));
        if (under < least) {
          least = under;
          best = box;
        }
        if (under === 0) break;
      }
      if (least === 0) break;
    }
    if (best) placed.push(best);
    return best;
  });
}

// ---------------------------------------------------------------------------
// Turns, and all the motion of a panel
// ---------------------------------------------------------------------------

/** A turn as it is drawn, in pixels of the picture: part of a circle about the middle of what turns, from the top round to an arrow's tip. */
export interface DrawnTurn {
  at: Point;
  radius: number;
  clockwise: boolean;
  /** Where its line starts, and where it ends at the arrow's head; the angles of both, in radians, as a canvas has them. */
  from: Point;
  neck: Point;
  start: number;
  end: number;
  /** The arrow's head: its tip, and the two corners behind it. */
  tip: Point;
  base: [Point, Point];
}

function drawnTurn(at: Point, degrees: number, radius: number): DrawnTurn {
  const way = degrees < 0 ? -1 : 1;
  const sweep = (Math.min(Math.abs(degrees), FULLEST_TURN) * Math.PI) / 180;
  const on = (angle: number, r = radius): Point => [at[0] + r * Math.cos(angle), at[1] + r * Math.sin(angle)];
  const start = -Math.PI / 2;
  const tip = start + way * sweep;
  const end = tip - (way * HEAD_LENGTH) / radius;
  return { at, radius, clockwise: way > 0, from: on(start), neck: on(end), start, end, tip: on(tip), base: [on(end, radius - HEAD_WIDTH / 2), on(end, radius + HEAD_WIDTH / 2)] };
}

const around = ({ at, radius }: DrawnTurn, by = HEAD_WIDTH / 2): Box => ({ x: at[0] - radius - by, y: at[1] - radius - by, w: 2 * (radius + by), h: 2 * (radius + by) });

/** What is drawn of a panel's motion on a picture of one size, with where each name goes, and what the caption says of the rest. */
export interface Motion {
  /** An empty label is no label. A plate is where the label is written; null when there is no place for it. */
  arrows: { arrow: DrawnArrow; label: string; plate: Box | null }[];
  turns: { turn: DrawnTurn; label: string; plate: Box | null }[];
  also: string | null;
}

/** What moves besides what is drawn, in words; null when nothing does. */
export function alsoWords({ names, more }: Panel["also"]): string | null {
  const said = names.slice(0, ALSO_NAMES);
  const left = more + names.length - said.length;
  if (said.length === 0) return left === 0 ? null : `${left} more ${left === 1 ? "thing moves" : "things move"}`;
  const last = left > 0 ? `${left} more` : said.length > 1 ? said.pop()! : null;
  return `also moving: ${said.join(", ")}${last === null ? "" : ` and ${last}`}`;
}

/** Lays out a panel's motion on a picture of that size. `frame` is the size of the piece, and `measure` measures the names in the font they are written in. */
export function motionOf(panel: Panel, frame: { width: number; height: number }, width: number, height: number, measure: Measure): Motion {
  const sx = width / frame.width;
  const sy = height / frame.height;
  const plateWidth = (label: string): number => (label === "" ? 0 : Math.ceil(measure(label)) + 2 * NAME_PADDING);
  const shorten = (name: string | null, room: number): string => (name === null ? "" : (wrapText(name, room, 1, measure)[0] ?? ""));

  const turns: DrawnTurn[] = [];
  const oneMiddle = (a: Point, b: Point): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < SAME_MIDDLE;
  for (const { at, degrees, reach } of panel.turns) {
    const middle: Point = [at[0] * sx, at[1] * sy];
    let radius = Math.min(TURN_RADIUS[1], Math.max(TURN_RADIUS[0], TURN_SHARE * reach * sx));
    // A small angle on a small circle would be all head.
    radius = Math.max(radius, ((HEAD_LENGTH + TURN_LINE) / Math.min(Math.abs(degrees), FULLEST_TURN)) * (180 / Math.PI));
    // A dial that rolls and the hand that turns on it have one middle: one goes around the other.
    for (const other of turns.filter((t) => oneMiddle(t.at, middle)).sort((a, b) => a.radius - b.radius)) {
      if (Math.abs(other.radius - radius) < TURN_STEP) radius = other.radius + TURN_STEP;
    }
    turns.push(drawnTurn(middle, degrees, radius));
  }
  const clipped = panel.arrows.map(({ name, from, to }) => clipArrow(name, [from[0] * sx, from[1] * sy], [to[0] * sx, to[1] * sy], width, height));
  const arrows = clipped.filter((arrow) => arrow !== null);
  const heads = arrows.map(headBox);

  // The names of the turns first: they have few places to go, and an arrow has many.
  const taken: Box[] = [];
  const turnLabels = panel.turns.map(({ name, degrees }) => {
    const angle = `${Math.abs(degrees)}°`;
    const called = shorten(name, width * NAME_SHARE - measure(` ${angle}`));
    return called === "" ? angle : `${called} ${angle}`;
  });
  const turnPlates = turns.map((turn, i) => {
    const [w, h] = [plateWidth(turnLabels[i]!), NAME_HEIGHT];
    // Clear of every turn about the same middle.
    const r = Math.max(...turns.filter((other) => oneMiddle(other.at, turn.at)).map((other) => other.radius)) + HEAD_WIDTH / 2 + 2;
    const [x, y] = turn.at;
    const places: Point[] = [[x - w / 2, y + r], [x - w / 2, y - r - h], [x + r, y - h / 2], [x - r - w, y - h / 2], [x - w / 2, y + r + h + 1], [x - w / 2, y - r - 2 * h - 1]];
    let best: Box | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (const [px, py] of places) {
      const box: Box = { x: px, y: py, w, h };
      if (px < 2 || py < 2 || px + w > width - 2 || py + h > height - 2) continue;
      if ([...taken, ...heads].some((other) => overlap(box, other) > 0)) continue;
      const under = arrows.reduce((sum, arrow) => sum + lineUnder(arrow, box), 0) + turns.reduce((sum, other) => sum + overlap(box, around(other)), 0);
      if (under < least) [best, least] = [box, under];
      if (under === 0) break;
    }
    if (best) taken.push(best);
    return best;
  });

  const labels = arrows.map((arrow) => shorten(arrow.name, width * NAME_SHARE));
  const plates = placeNames(arrows, labels.map(plateWidth), width, height, (box) => (taken.some((other) => overlap(box, other) > 0) ? Number.POSITIVE_INFINITY : turns.reduce((sum, turn) => sum + overlap(box, around(turn)), 0)));
  // What could not be said on the picture is said under it.
  const unsaid = [
    ...arrows.flatMap(({ name }, i) => (plates[i] === null && name !== null ? [name] : [])),
    ...panel.arrows.flatMap(({ name }, i) => (clipped[i] === null && name !== null ? [name] : [])),
    ...turnLabels.filter((_, i) => turnPlates[i] === null),
  ];
  return {
    arrows: arrows.map((arrow, i) => ({ arrow, label: labels[i]!, plate: plates[i]! })),
    turns: turns.map((turn, i) => ({ turn, label: turnLabels[i]!, plate: turnPlates[i]! })),
    also: alsoWords({ names: [...unsaid, ...panel.also.names], more: panel.also.more }),
  };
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

/** Draws the arrows and turns of a panel over its picture, whose top left corner is at (x, y). Nothing is drawn outside the picture. */
function drawMotion(ctx: Context, motion: Motion, x: number, y: number, width: number, height: number): void {
  if (motion.arrows.length + motion.turns.length === 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.translate(x, y);
  ctx.lineCap = "butt";
  const weight = 2.25;

  /** Every arrow, straight or round, as two paths: its line up to the neck, and its head. */
  const shafts: { line: () => void; head: () => void; ring: Point | null }[] = [
    ...motion.arrows.map(({ arrow: { from, to, starts } }) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
      const [bx, by] = [to[0] - ux * HEAD_LENGTH, to[1] - uy * HEAD_LENGTH];
      return {
        line: () => {
          ctx.beginPath();
          ctx.moveTo(from[0], from[1]);
          ctx.lineTo(bx + ux, by + uy);
        },
        head: () => triangle(to, [bx - uy * (HEAD_WIDTH / 2), by + ux * (HEAD_WIDTH / 2)], [bx + uy * (HEAD_WIDTH / 2), by - ux * (HEAD_WIDTH / 2)]),
        ring: starts ? from : null,
      };
    }),
    ...motion.turns.map(({ turn: { at, radius, clockwise, start, end, tip, base } }) => ({
      line: () => {
        ctx.beginPath();
        ctx.arc(at[0], at[1], radius, start, end, !clockwise);
      },
      head: () => triangle(tip, ...base),
      ring: null,
    })),
  ];
  const triangle = (a: Point, b: Point, c: Point): void => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.closePath();
  };

  // All the paper under the arrows first, so that no arrow is cut by the paper of another. It also says that they
  // are not part of the picture, whose own red has none around it.
  ctx.strokeStyle = PAPER;
  ctx.lineJoin = "round";
  for (const { line, head } of shafts) {
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = weight + 3.5;
    line();
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3.5;
    head();
    ctx.stroke();
  }
  ctx.strokeStyle = MOTION;
  ctx.fillStyle = MOTION;
  for (const { line, head, ring } of shafts) {
    ctx.lineWidth = weight;
    ctx.setLineDash([7, 4]);
    line();
    ctx.stroke();
    ctx.setLineDash([]);
    head();
    ctx.fill();
    if (ring) {
      ctx.beginPath();
      ctx.arc(ring[0], ring[1], 3.5, 0, Math.PI * 2);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.fillStyle = MOTION;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // And the names over everything.
  ctx.font = NAME_FONT;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (const { label, plate } of [...motion.arrows, ...motion.turns]) {
    if (!plate) continue;
    ctx.fillStyle = PAPER;
    ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
    ctx.fillStyle = MOTION;
    ctx.fillText(label, plate.x + NAME_PADDING, plate.y + plate.h / 2 + 0.5);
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

/** What stands before the name of a transition: a picture that comes over another. 20 px wide and 18 high, its top left corner at (x, y). */
function drawTransitionMark(ctx: Context, x: number, y: number): void {
  ctx.strokeStyle = MOTION;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 2, 11, 9);
  ctx.fillStyle = PAPER;
  ctx.fillRect(x + 4, y + 5, 15, 13);
  ctx.fillStyle = MOTION;
  ctx.fillRect(x + 6, y + 7, 13, 11);
}

/** The way from one scene to the next: a short arrow that points at the picture whose left edge is `x`, in the space before it. */
function drawComing(ctx: Context, x: number, y: number): void {
  const tip = x - ARROW_INSET;
  ctx.fillStyle = MOTION;
  ctx.fillRect(x - COLUMN_GAP + ARROW_INSET, y - 1.5, COLUMN_GAP - 2 * ARROW_INSET - HEAD_LENGTH + 1, 3);
  ctx.beginPath();
  ctx.moveTo(tip, y);
  ctx.lineTo(tip - HEAD_LENGTH, y - HEAD_WIDTH / 2);
  ctx.lineTo(tip - HEAD_LENGTH, y + HEAD_WIDTH / 2);
  ctx.closePath();
  ctx.fill();
}

/** A line of words. */
interface Line {
  style: Style;
  text: string;
  /** Written at the right end of the same line. */
  right?: string;
  /** Set in under the dash of a note, or behind the mark of the camera or of a transition; those that are not "none" have the mark itself. */
  mark?: "dash" | "camera" | "transition" | "none";
  indent?: number;
  /** Space above the line, in pixels: the first line of a part has some. */
  above?: number;
}

/** Between two parts of a caption. */
const PART_GAP = 5;
/** Between two things on one line. */
const WORD_GAP = 16;
const MARK_INDENT = 30;

/** What is said of a scene, over its panels: all of it, or when it has begun in a row before, its name and that it goes on. */
function sceneLines(ctx: Context, run: Run, width: number): Line[] {
  const { title, time, intent, notes, texts } = run.panels[0]!.caption;
  const lines: Line[] = [];
  const add = (text: string, style: Style): void => {
    wrapText(text, width, style.maxLines, measureIn(ctx, style.font)).forEach((line, i) => lines.push({ style, text: line, above: i === 0 && lines.length > 0 ? PART_GAP : 0 }));
  };
  const right = run.continued ? "continued" : time;
  const beside = measureIn(ctx, TIME.font)(right) + WORD_GAP;
  const titles = wrapText(title, width - beside, TITLE.maxLines, measureIn(ctx, TITLE.font));
  (titles.length > 0 ? titles : [""]).forEach((text, i) => lines.push({ style: TITLE, text, ...(i === 0 ? { right } : {}) }));
  if (run.continued) return lines;
  if (intent !== null) add(intent, INTENT);

  const blocks = notes.map((note) => wrapText(note, width - NOTE_INDENT, NOTE.maxLines, measureIn(ctx, NOTE.font))).filter((block) => block.length > 0);
  const total = blocks.reduce((sum, block) => sum + block.length, 0);
  // When they do not all fit, the last line is for saying how many are left out.
  let room = total > NOTE_LINES ? NOTE_LINES - 1 : NOTE_LINES;
  let shown = 0;
  for (const block of blocks) {
    if (block.length > room) break;
    room -= block.length;
    shown++;
    block.forEach((text, i) => lines.push({ style: NOTE, text, mark: i === 0 ? "dash" : "none", indent: NOTE_INDENT, above: i === 0 && shown === 1 ? PART_GAP : 0 }));
  }
  const left = blocks.length - shown;
  if (left > 0) lines.push({ style: WORDS, text: `and ${left} more ${left === 1 ? "note" : "notes"}`, indent: NOTE_INDENT });

  const words = texts.map(oneLine).filter((text) => text !== "");
  if (words.length > 0) add(`on screen: ${words.map((text) => `"${text}"`).join(", ")}`, WORDS);
  return lines;
}

/** What is said under a panel: what its script says of that moment, how its scene comes in, and of what happens until the next one what the camera does, what moves without an arrow, and what comes and goes. */
function panelLines(ctx: Context, panel: Panel, motion: Motion): Line[] {
  const lines: Line[] = (panel.notes ?? []).flatMap((note, n) => wrapText(note, PANEL_WIDTH, MOMENT.maxLines, measureIn(ctx, MOMENT.font)).map((text, i) => ({ style: MOMENT, text, above: i === 0 && n > 0 ? PART_GAP : 0 })));
  if (panel.transition !== null) lines.push({ style: CAMERA, text: `transition ${panel.transition.name} ${panel.transition.time}`, mark: "transition", indent: MARK_INDENT, above: lines.length > 0 ? PART_GAP : 0 });
  wrapText(panel.camera.join(", "), PANEL_WIDTH - MARK_INDENT, CAMERA.maxLines, measureIn(ctx, CAMERA.font))
    .forEach((text, i) => lines.push({ style: CAMERA, text, mark: i === 0 ? "camera" : "none", indent: MARK_INDENT, above: i === 0 && lines.length > 0 ? PART_GAP : 0 }));
  if (motion.also !== null) {
    wrapText(motion.also, PANEL_WIDTH, MOVING.maxLines, measureIn(ctx, MOVING.font)).forEach((text, i) => lines.push({ style: MOVING, text, above: i === 0 && lines.length > 0 ? PART_GAP : 0 }));
  }
  if (panel.changes.length > 0) {
    wrapText(panel.changes.join("; "), PANEL_WIDTH, CHANGES.maxLines, measureIn(ctx, CHANGES.font)).forEach((text, i) => lines.push({ style: CHANGES, text, above: i === 0 && lines.length > 0 ? PART_GAP : 0 }));
  }
  return lines;
}

const heightOf = (lines: readonly Line[]): number => lines.reduce((sum, line) => sum + (line.above ?? 0) + line.style.lineHeight, 0);

function drawLines(ctx: Context, lines: readonly Line[], x: number, top: number, width: number): void {
  ctx.textBaseline = "alphabetic";
  let y = top;
  for (const { style, text, right, mark, indent, above } of lines) {
    y += above ?? 0;
    const baseline = Math.round(y + style.lineHeight * 0.72);
    ctx.fillStyle = style.color;
    if (mark === "dash") ctx.fillRect(x, baseline - 5, 8, 2);
    if (mark === "camera") drawCameraMark(ctx, x, baseline - 13);
    if (mark === "transition") drawTransitionMark(ctx, x, baseline - 14);
    ctx.font = style.font;
    ctx.textAlign = "left";
    ctx.fillText(text, x + (indent ?? 0), baseline);
    if (right !== undefined) {
      ctx.font = TIME.font;
      ctx.fillStyle = TIME.color;
      ctx.textAlign = "right";
      ctx.fillText(right, x + width, baseline);
    }
    y += style.lineHeight;
  }
}

/** The strip over a picture: the panel's number in a tab, which moment of the scene it is, and when, in the two ways the language writes a time. */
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
  ctx.textAlign = "right";
  ctx.font = TIME.font;
  ctx.fillStyle = FAINT;
  ctx.fillText(`${panel.time}  ${panel.frame}f`, x + PANEL_WIDTH, y + 18);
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

/** The panels of one scene that stand beside each other in one row. */
export interface Run {
  panels: Panel[];
  /** The scene has begun in a row before. */
  continued: boolean;
}

/** What goes on one sheet, and which sheet of how many it is. */
export interface SheetPlan {
  number: number;
  of: number;
  rows: Run[][];
}

/**
 * Which panels go in which row of which sheet, in their order: four to a row at
 * most when the frame is taller than wide, and three otherwise.
 *
 * A scene that fits in a row is never broken. It goes in the row that has been
 * begun when there is room for all of it, and in a new one when there is not.
 */
export function planSheets(panels: readonly Panel[], frame: { width: number; height: number }): SheetPlan[] {
  const columns = frame.height > frame.width ? 4 : 3;
  const most = Math.max(1, Math.floor((SHEET_HEIGHT - HEAD_WORDS) / (pictureSize(frame).height + STRIP + ROW_WORDS + ROW_GAP)));
  const rows: Run[][] = [];
  let used = columns;
  for (let i = 0; i < panels.length;) {
    let end = i;
    while (end < panels.length && panels[end]!.scene === panels[i]!.scene) end++;
    if (used + end - i > columns) used = columns;
    for (let from = i; from < end; from += columns) {
      const run = { panels: panels.slice(from, Math.min(end, from + columns)), continued: from > i };
      if (used === columns) {
        rows.push([run]);
        used = run.panels.length;
      } else {
        rows[rows.length - 1]!.push(run);
        used += run.panels.length;
      }
    }
    i = end;
  }
  const sheets: Run[][][] = [];
  let count = Number.POSITIVE_INFINITY;
  for (const row of rows) {
    const more = row.reduce((sum, run) => sum + run.panels.length, 0);
    if (count + more > PANELS_PER_SHEET || sheets[sheets.length - 1]!.length === most) {
      sheets.push([]);
      count = 0;
    }
    sheets[sheets.length - 1]!.push(row);
    count += more;
  }
  return sheets.map((own, i) => ({ number: i + 1, of: sheets.length, rows: own }));
}

/** The panels of a sheet, in their order. */
export const panelsOf = (sheet: SheetPlan): Panel[] => sheet.rows.flatMap((row) => row.flatMap((run) => run.panels));

const span = (panels: number): number => panels * PANEL_WIDTH + (panels - 1) * COLUMN_GAP;

/**
 * Draws one sheet. `bitmaps` are its panels' pictures, one for each and in the
 * order of `panelsOf`, as `Player.renderBoard` gives them; they are left open.
 *
 * Where there is so much to say that the sheet would be too tall, all of it is
 * drawn a little smaller.
 *
 * Load the bundled fonts first (`loadFonts`). It works in a page and in a
 * Worker.
 */
export function composeSheet(plan: SheetPlan, bitmaps: readonly ImageBitmap[], piece: PieceFacts): Sheet {
  const picture = pictureSize(piece);
  const measuring = context(new OffscreenCanvas(1, 1));
  const inRow = (row: readonly Run[]): number => row.reduce((sum, run) => sum + run.panels.length, 0);
  // Only as wide as its longest row.
  const width = span(Math.max(...plan.rows.map(inRow)));

  // The head of the sheet: what the piece is, which sheet this is, and what the red on it says.
  const which = `sheet ${plan.number} of ${plan.of}`;
  const fits = (text: string, style: Style, room: number): string[] => wrapText(text, room, style.maxLines, measureIn(measuring, style.font));
  const name = fits(piece.name, NAME, width - measureIn(measuring, TIME.font)(which) - WORD_GAP)[0] ?? "";
  const head: Line[] = [
    { style: NAME, text: name, right: which },
    ...fits(`${piece.width}x${piece.height}, ${Number(piece.fps.toFixed(3))} fps, ${(piece.duration / piece.fps).toFixed(2)}s long`, FACTS, width).map((text) => ({ style: FACTS, text })),
    ...fits("red: what moves from a panel until the next one", LEGEND, width).map((text) => ({ style: LEGEND, text })),
  ];

  // Each row is as high as its longest words over and under the panels.
  let y = MARGIN + heightOf(head) + ROW_GAP - 10;
  const rows = plan.rows.map((row) => {
    const runs = row.map((run) => ({
      run,
      lines: sceneLines(measuring, run, span(run.panels.length)),
      panels: run.panels.map((panel) => {
        measuring.font = NAME_FONT;
        const motion = motionOf(panel, piece, picture.width, picture.height, (text) => measuring.measureText(text).width);
        return { panel, motion, lines: panelLines(measuring, panel, motion) };
      }),
    }));
    const top = y;
    const strips = top + RULE + RULE_GAP + Math.max(...runs.map(({ lines }) => heightOf(lines))) + HEAD_GAP;
    const under = Math.max(...runs.flatMap(({ panels }) => panels.map(({ lines }) => heightOf(lines))));
    y = strips + STRIP + picture.height + 1 + (under > 0 ? CAPTION_GAP + under : 0) + ROW_GAP;
    return { runs, top, strips };
  });

  const height = y - ROW_GAP + MARGIN;
  const scale = Math.min(1, SHEET_HEIGHT / height);
  const canvas = new OffscreenCanvas(Math.round((2 * MARGIN + width) * scale), Math.round(height * scale));
  const ctx = context(canvas);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  drawLines(ctx, head, MARGIN, MARGIN - 6, width);

  const rects: Sheet["rects"] = [];
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (const { runs, top, strips } of rows) {
    let x = MARGIN;
    for (const { run, lines, panels } of runs) {
      ctx.fillStyle = INK;
      ctx.fillRect(x, top, span(run.panels.length), RULE);
      drawLines(ctx, lines, x, top + RULE + RULE_GAP, span(run.panels.length));
      for (const { panel, motion, lines: said } of panels) {
        const below = strips + STRIP;
        drawStrip(ctx, panel, x, strips);
        ctx.drawImage(bitmaps[rects.length]!, x, below, picture.width, picture.height);
        drawMotion(ctx, motion, x, below, picture.width, picture.height);
        // Around the picture, not on it.
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 0.5, below - 0.5, picture.width + 1, picture.height + 1);
        if (panel.transition !== null) drawComing(ctx, x, below + picture.height / 2);
        drawLines(ctx, said, x, below + picture.height + 1 + CAPTION_GAP, PANEL_WIDTH);
        const [left, top, w, h] = [x, below, picture.width, picture.height].map((n) => Math.round(n * scale)) as [number, number, number, number];
        rects.push({ index: panel.index, x: left, y: top, w, h });
        x += PANEL_WIDTH + COLUMN_GAP;
      }
    }
  }
  return { canvas, rects };
}

/** All the sheets of a board, for one that is small enough to have all its pictures at once. No panels give no sheets. */
export function composeSheets(panels: readonly Panel[], bitmaps: readonly ImageBitmap[], piece: PieceFacts): Sheet[] {
  if (panels.length !== bitmaps.length) throw new Error(`a storyboard of ${panels.length} panels needs as many pictures, not ${bitmaps.length}`);
  if (panels.length === 0) return [];
  if (!(piece.width > 0) || !(piece.height > 0) || !Number.isFinite(piece.width) || !Number.isFinite(piece.height)) {
    throw new Error(`a storyboard cannot be laid out for a frame of ${piece.width}x${piece.height}`);
  }
  let taken = 0;
  return planSheets(panels, piece).map((plan) => {
    const count = panelsOf(plan).length;
    taken += count;
    return composeSheet(plan, bitmaps.slice(taken - count, taken), piece);
  });
}
