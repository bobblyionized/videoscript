import type { ExportSettings, Panel, Segment, Timeline } from "@videoscript/lang";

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
 *
 * An export is a job of the same kind. It carries its own timeline, so neither
 * the preview nor a new timeline has a part in it. `export` starts it; the
 * Worker tells how it is getting on with `exportProgress`, hands over each
 * segment with `exportSegment`, and ends with one `exportDone` or one
 * `exportFailed`. The page answers each segment with `exportTaken` when it has
 * passed it on: the Worker draws no further than two segments ahead of that.
 *
 * In the mode "raw" nothing is encoded here. Each frame goes to the page as it
 * is, with `exportRaw`, and it is the frames that are answered with
 * `exportTaken`: a few of them are on their way at a time, and no more.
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
  /**
   * Draw and encode these segments. The newest job wins: another `export` ends
   * the one before without a word.
   */
  | { t: "export"; job: ExportJob }
  /** The page has done with one more segment of the job (in the mode "raw": one more frame) and does not hold it any longer. */
  | { t: "exportTaken"; job: number }
  /** End the export under way, without a word. */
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
  /** The job has drawn `done` of its `total` frames, counted over all its segments. `index` is the segment it is at. */
  | { t: "exportProgress"; job: number; index: number; done: number; total: number }
  /** A segment of the job as an MP4 file. `index` and `hash` are the segment's own. */
  | { t: "exportSegment"; job: number; index: number; hash: string; data: ArrayBuffer }
  /**
   * A frame of a job in the mode "raw": NV12 in BT.709, video range, as
   * `gl/nv12.ts` makes it, with nothing between the rows, so `data` is
   * `width * height * 1.5` bytes. `index` is the segment it is of and `frame`
   * its number on the timeline. The frames come in order, each once.
   */
  | { t: "exportRaw"; job: number; index: number; frame: number; width: number; height: number; data: ArrayBuffer }
  /** All segments of the job have been handed over. */
  | { t: "exportDone"; job: number }
  /**
   * The job cannot be finished: no more of its segments will come. The message
   * is for the user. `encoder` is true when it was the browser's encoder that
   * failed, or that cannot do the piece: the mode "raw" does without it.
   */
  | { t: "exportFailed"; job: number; message: string; encoder: boolean };

export interface ExportJob {
  /** The job's number, which its messages carry. Every job of a Worker has one of its own. */
  id: number;
  /** What to draw: the timeline the segments' hashes were made from, and no other. */
  timeline: Timeline;
  /** The segments to render, each a range of frames with the hash it is kept under. */
  segments: Segment[];
  /** Bits per second. */
  bitrate: number;
  /** 1 draws the frames as large as the piece is, a half those of a draft: `videoSize` has their size. */
  scale: ExportSettings["scale"];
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
