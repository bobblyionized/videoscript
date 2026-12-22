// The page that draws single frames of a piece, and its storyboard (stills.html). It draws nothing by itself: whoever
// has opened it calls `window.vsStills`, as often as it likes, and is given pictures (packages/media/src/stills.ts).
//
// The timeline comes with the call, as text, so that a picture is always of the piece it was asked of, whatever has
// become of the project meanwhile. The images in it are asked of the server that serves the page.
//
// The page's title says when it can be called: `vs:running`, then `vs:done`, or `vs:error` and the reason.
import { Player, composeSheet, loadFonts, panelsOf, planSheets, type SheetPlan as BoardPlan } from "@videoscript/engine";
import workerUrl from "@videoscript/engine/worker?worker&url";
import { boardPanels, type Timeline } from "@videoscript/lang";

/** What a picture on a sheet is called: on the left over it, and on the right as far as there is room. */
export interface Caption {
  left: string;
  right: string;
}

/** Where the pictures of a sheet go (`tile` in the language's board/tiles.ts), all in pixels. */
export interface SheetPlan {
  columns: number;
  rows: number;
  width: number;
  height: number;
  gap: number;
  strip: number;
}

export interface Stills {
  /**
   * Draws frames, as PNGs in base64. `timeline` is the piece as JSON, or null
   * for the one of the call before. `width` makes them that many pixels wide
   * instead of as wide as the piece.
   */
  frames(timeline: string | null, frames: number[], width: number | null): Promise<string[]>;
  /** The same frames side by side on one picture, each under its caption: a PNG, or a JPEG where that would be large. */
  sheet(timeline: string | null, frames: number[], captions: Caption[], plan: SheetPlan): Promise<{ type: string; data: string }>;
  /** One sheet of the storyboard, numbered from 1, as a PNG, and how many there are. */
  board(timeline: string | null, sheet: number): Promise<{ data: string; of: number }>;
}

const FONTS = "/fonts/";
const MEDIA = "/media/source/";

/** Not a pure grey, which a frame may well be. */
const GROUND = "#24262c";
const LEFT_INK = "#f4f2ed";
const RIGHT_INK = "#a9acb5";
/**
 * A PNG of more bytes than this has photographs or textures on it. In those nobody sees what a JPEG of this quality
 * leaves out, and it is a sixth as large.
 */
const LARGE_PNG = 1_000_000;
const JPEG_QUALITY = 0.95;
/** The files that the sheets of a storyboard go into are numbered with two digits. */
const MAX_SHEETS = 99;
/** The size of the captions in their strip, and what is left free between the two. */
const LETTERS = 0.68;
const BETWEEN = 10;

const canvas = document.getElementById("view");
const status = document.getElementById("status");
if (!(canvas instanceof HTMLCanvasElement) || status === null) throw new Error("the page has no #view or no #status");

const player = new Player(canvas, { mediaBase: MEDIA, fontsBase: FONTS, workerUrl: new URL(workerUrl, import.meta.url), preview: false });

async function base64(blob: Blob): Promise<string> {
  const reader = new FileReader();
  const read = new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("the picture could not be read back"));
  });
  reader.readAsDataURL(blob);
  // "data:image/png;base64," and then the bytes.
  return (await read).replace(/^[^,]*,/, "");
}

/** As much of a text as there is room for, with a sign that it goes on where it is cut. */
function fitted(ctx: OffscreenCanvasRenderingContext2D, text: string, room: number): string {
  if (ctx.measureText(text).width <= room) return text;
  let end = text.length;
  while (end > 0 && ctx.measureText(`${text.slice(0, end)}...`).width > room) end--;
  return end === 0 ? "" : `${text.slice(0, end)}...`;
}

/** The piece that the pictures are of, and the sheets of its storyboard once one of them has been asked for. */
let piece: Timeline | null = null;
let sheets: BoardPlan[] | null = null;

function given(timeline: string | null): Timeline {
  if (timeline !== null) {
    piece = JSON.parse(timeline) as Timeline;
    sheets = null;
    player.setTimeline(piece);
  }
  if (piece === null) throw new Error("the page has not been given a piece");
  return piece;
}

function plannedFor(timeline: Timeline): BoardPlan[] {
  if (sheets !== null) return sheets;
  const panels = boardPanels(timeline);
  const plan = planSheets(panels, timeline);
  if (plan.length > MAX_SHEETS) throw new Error(`the piece has ${panels.length} panels on ${plan.length} sheets, and a storyboard has room for ${MAX_SHEETS}`);
  return (sheets = plan);
}

const stills: Stills = {
  async frames(timeline, frames, width) {
    given(timeline);
    const bitmaps = await player.renderStills(frames, width ?? undefined);
    const out: string[] = [];
    for (const bitmap of bitmaps) {
      const picture = new OffscreenCanvas(bitmap.width, bitmap.height);
      picture.getContext("bitmaprenderer")!.transferFromImageBitmap(bitmap);
      out.push(await base64(await picture.convertToBlob({ type: "image/png" })));
    }
    return out;
  },

  async sheet(timeline, frames, captions, { columns, rows, width, height, gap, strip }) {
    given(timeline);
    const bitmaps = await player.renderStills(frames, width);
    const sheet = new OffscreenCanvas(gap + columns * (width + gap), gap + rows * (strip + height + gap));
    // Drawn once and read once: nothing is won by drawing it on the GPU.
    const ctx = sheet.getContext("2d", { alpha: false, willReadFrequently: true })!;
    ctx.fillStyle = GROUND;
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.font = `500 ${Math.round(strip * LETTERS)}px "JetBrains Mono"`;
    ctx.textBaseline = "middle";
    for (const [i, bitmap] of bitmaps.entries()) {
      const x = gap + (i % columns) * (width + gap);
      const y = gap + Math.floor(i / columns) * (strip + height + gap);
      const middle = y + strip / 2;
      const { left, right } = captions[i] ?? { left: "", right: "" };
      ctx.fillStyle = LEFT_INK;
      ctx.textAlign = "left";
      ctx.fillText(left, x, middle);
      ctx.fillStyle = RIGHT_INK;
      ctx.textAlign = "right";
      ctx.fillText(fitted(ctx, right, width - ctx.measureText(left).width - BETWEEN), x + width, middle);
      ctx.drawImage(bitmap, x, y + strip, width, height);
      bitmap.close();
    }
    const png = await sheet.convertToBlob({ type: "image/png" });
    const picture = png.size <= LARGE_PNG ? png : await sheet.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY });
    return { type: picture.type, data: await base64(picture) };
  },

  async board(timeline, number) {
    const shown = given(timeline);
    const plan = plannedFor(shown);
    const sheet = plan[number - 1];
    if (sheet === undefined) throw new Error(`the storyboard has ${plan.length} sheets, and no sheet ${number}`);
    const bitmaps = await player.renderBoard(panelsOf(sheet));
    const { canvas } = composeSheet(sheet, bitmaps, shown);
    for (const bitmap of bitmaps) bitmap.close();
    return { data: await base64(await canvas.convertToBlob({ type: "image/png" })), of: plan.length };
  },
};

declare global {
  interface Window {
    vsStills?: Stills;
  }
}

document.title = "vs:running";
try {
  // What is written on sheets is written here in the page; the Worker loads its fonts for itself.
  await Promise.all([player.ready(), loadFonts(FONTS)]);
  window.vsStills = stills;
  status.textContent = "Ready";
  document.title = "vs:done";
} catch (err) {
  // One line: a title has no others.
  const message = (err instanceof Error ? err.message : String(err)).replace(/\s+/g, " ").slice(0, 500);
  status.textContent = message;
  document.title = `vs:error ${message}`;
}
