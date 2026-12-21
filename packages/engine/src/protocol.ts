import type { Panel, Segment, Timeline } from "@videoscript/lang";

/**
 * What the page and the engine's Worker say to each other. Every message is
 * plain data with a tag `t`; a canvas, a buffer or a bitmap travels as a
 * transferable.
 *
 * The page speaks first, with `init`, and the Worker answers `ready` once it
 * can draw, or `error` if it cannot. After that the Worker draws on `seek`,
 * with the timeline it was last given, and answers each frame it draws with
 * `frame`. It answers anything that goes wrong with `error` and carries on.
 *
 * A storyboard is a job beside that: `board` asks for panels, each comes back
 * as a `boardPanel`, and what the preview shows is not touched. The messages
 * of a job carry its number, because the last panels of one job can still be
 * on their way when the next is asked for.
 */

export type ToWorker =
  /**
   * The canvas to draw on, and where to fetch from: `mediaBase` is the address
   * a source's ID is appended to, `fontsBase` the folder of the bundled fonts.
   * Both are best given absolute: a relative one is taken from the Worker's
   * own address.
   */
  | { t: "init"; canvas: OffscreenCanvas; mediaBase: string; fontsBase: string }
  /** The piece to draw from now on. Nothing is drawn until the next `seek`. */
  | { t: "timeline"; timeline: Timeline }
  /**
   * Draw this frame. The newest seek wins; older ones are dropped. A frame
   * outside the timeline is the nearest one inside it.
   */
  | { t: "seek"; frame: number; quality: "play" | "final" }
  /**
   * Draw these panels of the timeline as it is now, in the storyboard's look.
   * Each is answered with a `boardPanel`, or the job as a whole with one
   * `boardFailed`. The newest job wins: another `board`, or a new timeline,
   * ends the one before without a word.
   */
  | { t: "board"; job: number; panels: Panel[] }
  | { t: "export"; job: ExportJob }
  | { t: "cancelExport" };

export type FromWorker =
  /** The Worker can draw. `software` is true for a CPU rasterizer, which is far too slow to export with. */
  | { t: "ready"; info: { vendor: string; renderer: string; software: boolean } }
  /** A seek was drawn: the frame (after clamping) and how long it took, from taking the seek up to the GPU being done. */
  | { t: "frame"; frame: number; ms: number }
  | { t: "error"; message: string }
  /** A panel of a storyboard. `index` is its place in the job's list. The bitmap is the receiver's to close. */
  | { t: "boardPanel"; job: number; index: number; bitmap: ImageBitmap }
  /** The job cannot be finished: no more of its panels will come. */
  | { t: "boardFailed"; job: number; message: string }
  | { t: "exportProgress"; index: number; done: number; total: number }
  | { t: "exportSegment"; index: number; hash: string; data: ArrayBuffer }
  | { t: "exportDone" };

export interface ExportJob {
  timeline: Timeline;
  /** The segments to render, each a range of frames with the hash it is kept under. */
  segments: Segment[];
  /** Bits per second. */
  bitrate: number;
  /** "encode" encodes in the Worker; "raw" hands frames back for FFmpeg to encode. */
  mode: "encode" | "raw";
}

/**
 * The frame of a timeline `duration` frames long that a request for `frame`
 * means: the frame holding that time, held to the first and the last. A
 * request that is no number, and any request of a timeline with no frames, is
 * frame 0. The page and the Worker both clamp with this, so a playhead and the
 * picture under it always name the same frame.
 */
export function clampFrame(frame: number, duration: number): number {
  const last = Number.isFinite(duration) ? Math.max(0, Math.floor(duration) - 1) : 0;
  // A message can carry anything: whatever is not a number is no frame either.
  if (typeof frame !== "number" || Number.isNaN(frame)) return 0;
  return Math.min(last, Math.max(0, Math.floor(frame)));
}

/**
 * Where a source is fetched from: its ID after `mediaBase`, which is taken as
 * a folder whether or not it ends in a slash. The Worker fetches images this
 * way and the page the music.
 */
export function sourceUrl(mediaBase: string, id: string): string {
  return `${mediaBase.endsWith("/") ? mediaBase : `${mediaBase}/`}${encodeURIComponent(id)}`;
}
