import type { Player } from "@videoscript/engine";

/**
 * Exporting from a page: the steps between the server, which keeps and joins
 * the segments, and the engine's Worker, which draws and encodes them.
 *
 * This is the interface the editor's export button and the headless render
 * share. The drawing is not built yet (Milestone 1, Task 18).
 */

/** How an export is getting on. */
export interface ExportProgress {
  /** "drawing" while segments are drawn and handed in, "joining" while the server makes the file. */
  phase: "starting" | "drawing" | "joining";
  /** Segments drawn and stored so far, of the `total` that had to be. */
  done: number;
  total: number;
  /** Segments that were there from an earlier export. */
  reused: number;
  /** How much of the drawing is done, 0 to 1, moving within a segment too. */
  fraction: number;
}

export interface ExportResult {
  /** The file, from the project's folder. */
  output: string;
  frames: number;
  seconds: number;
  rendered: number;
  reused: number;
}

export interface ExportOptions {
  /** Bits per second; the server's own default when left out. */
  bitrate?: number;
  onProgress?(progress: ExportProgress): void;
  /** Aborting it calls the export off: the promise rejects with an error named "AbortError". */
  signal?: AbortSignal;
}

/**
 * Why this browser cannot export a piece of this size and rate, in words for
 * the user; null when it can.
 */
export async function exportProblem(_piece: { width: number; height: number; fps: number }): Promise<string | null> {
  if (typeof VideoEncoder === "undefined") return "This browser cannot encode video. Open the editor in Microsoft Edge or Google Chrome to export.";
  return "Export is not built yet.";
}

/** Exports the project the server has open. Rejects with words for the user when it fails. */
export async function exportProject(_player: Player, _options: ExportOptions = {}): Promise<ExportResult> {
  throw new Error("Export is not built yet.");
}
