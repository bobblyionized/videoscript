// The page the storyboard's browser tests drive (tests/browser/board.spec.ts). It is the player's page
// (player.ts, with all that it puts on `window`) and two functions more:
//
//   vsBoard(panels)                  the Player's `renderBoard`, its bitmaps packed and closed
//   vsSheets(panels, frame, fill?)   `composeSheets` with bitmaps for those panels: the Player's own, or with `fill`
//                                    (a CSS colour) flat ones of the size a panel is drawn at. Each sheet comes packed,
//                                    with where its panels are.
//
// The sheets are lettered in JetBrains Mono, which player.ts has loaded into the page with the other bundled fonts.
import "./player.js";
import { QUALITY_BOARD, composeSheets, outputSize, type Sheet } from "@videoscript/engine";
import type { Panel } from "@videoscript/lang";

/** A picture packed for the trip to a test: its size, and its RGBA bytes (top row first) in base64. */
interface PackedPicture {
  width: number;
  height: number;
  rgba: string;
}

declare global {
  interface Window {
    vsBoard(panels: Panel[]): Promise<PackedPicture[]>;
    vsSheets(panels: Panel[], frame: { width: number; height: number }, fill?: string): Promise<(PackedPicture & { rects: Sheet["rects"] })[]>;
  }
}

function base64(bytes: Uint8ClampedArray): string {
  let binary = "";
  // In pieces: a call cannot take millions of arguments.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function pack(picture: ImageBitmap | OffscreenCanvas): PackedPicture {
  const copy = new OffscreenCanvas(picture.width, picture.height);
  const ctx = copy.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("could not get a 2D context to read the picture with");
  ctx.drawImage(picture, 0, 0);
  return { width: copy.width, height: copy.height, rgba: base64(ctx.getImageData(0, 0, copy.width, copy.height).data) };
}

/** A flat bitmap of the size a panel of that frame is drawn at. */
function flat(frame: { width: number; height: number }, fill: string): ImageBitmap {
  const size = outputSize(frame.width, frame.height, QUALITY_BOARD.scale);
  const canvas = new OffscreenCanvas(size.width, size.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("could not get a 2D context to draw a flat panel with");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, size.width, size.height);
  return canvas.transferToImageBitmap();
}

window.vsBoard = async (panels) => {
  const bitmaps = await window.vsPlayer.renderBoard(panels);
  const packed = bitmaps.map(pack);
  for (const bitmap of bitmaps) bitmap.close();
  return packed;
};

window.vsSheets = async (panels, frame, fill) => {
  const bitmaps = fill === undefined ? await window.vsPlayer.renderBoard(panels) : panels.map(() => flat(frame, fill));
  const sheets = composeSheets(panels, bitmaps, frame).map((sheet) => ({ ...pack(sheet.canvas), rects: sheet.rects }));
  for (const bitmap of bitmaps) bitmap.close();
  return sheets;
};
