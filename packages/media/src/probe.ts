/**
 * What a media file is: an image with a pixel size, or audio with a duration.
 * ffprobe reads the file; this module decides what its report means, because the
 * report alone is misleading in ways that matter here (see `classify`).
 */
import { execFile } from "node:child_process";
import { open, stat } from "node:fs/promises";
import { resolve } from "node:path";
import type { Source } from "@videoscript/lang";
import { setupCommand } from "./folders.js";
import { VsError, type Toolchain } from "./toolchain.js";

/** A timeline source before it has an id: the id comes from the file's hash. */
export type ProbeResult = Omit<Source, "id">;

/** Long enough for a huge file on a slow disk; short enough that a stalled network drive cannot hang a command for good. */
const PROBE_TIMEOUT_MS = 60_000;

/** Only the fields `classify` reads: no tags, so embedded lyrics or cover notes cannot bloat the report. */
const REPORT_ARGS = [
  "-v", "error",
  "-print_format", "json",
  "-show_entries", "stream=codec_type,codec_name,width,height,duration:stream_disposition=attached_pic:format=format_name,duration",
];

interface FfStream {
  codec_type?: unknown;
  codec_name?: unknown;
  width?: unknown;
  height?: unknown;
  duration?: unknown;
  disposition?: { attached_pic?: unknown } | null;
}

interface FfReport {
  streams?: FfStream[];
  format?: { format_name?: unknown; duration?: unknown } | null;
}

/**
 * Runs ffprobe on one input and returns its report, or null when ffprobe could
 * not read the input (or ran out of time).
 *
 * The process is started directly with an argument array: no shell ever sees the
 * path, so spaces, quotes and non-ASCII characters need no escaping.
 *
 * @throws VsError `X001` when ffprobe itself cannot be started. That is a broken
 *   toolchain, and reporting it as "not media" would make every asset look missing.
 */
function ffprobeReport({ ffprobe, dataDir }: Toolchain, args: string[]): Promise<FfReport | null> {
  return new Promise((done, fail) => {
    const unstarted = (error: unknown): void =>
      fail(new VsError("X001", `toolchain missing: run setup again (${setupCommand(dataDir)}): ffprobe cannot be started at ${ffprobe} (${String((error as { code?: unknown }).code)})`));
    try {
      execFile(
        ffprobe,
        args,
        { encoding: "utf8", shell: false, windowsHide: true, timeout: PROBE_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 },
        (error, stdout) => {
          if (error) {
            // A failed spawn carries the system call that failed; a bad exit code or a timeout does not.
            if (typeof error.syscall === "string") unstarted(error);
            else done(null);
            return;
          }
          try {
            const report: unknown = JSON.parse(stdout);
            done(typeof report === "object" && report !== null ? (report as FfReport) : null);
          } catch {
            done(null);
          }
        },
      );
    } catch (error) {
      // A file that is no program, or half of one, is refused by the call itself and not later.
      unstarted(error);
    }
  });
}

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  return typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
}

/**
 * True for the containers FFmpeg uses for single pictures: `image2` (it reads
 * JPEG this way), the `*_pipe` family (`png_pipe`, `webp_pipe`, `bmp_pipe`, …)
 * and `gif`.
 */
function isStillContainer(formatName: unknown): boolean {
  if (typeof formatName !== "string") return false;
  return formatName.split(",").some((name) => name === "image2" || name === "gif" || name.endsWith("_pipe"));
}

/**
 * Turns an ffprobe report into "image", "audio" or neither.
 *
 * An image is a file whose first stream is one picture. ffprobe has no field
 * that says so: it calls a JPEG a 0.04 s video, counts no frames for a PNG, and
 * will describe a plain `.txt` file as a 640x400 video of terminal art. The
 * container is the reliable sign, plus a real pixel size, since a text file
 * renamed to `.png` comes back as an "image" of 0x0. An animated GIF counts: it
 * is drawn as its first frame.
 *
 * Audio is a file with sound and no moving picture. Cover art inside a music
 * file is flagged as an attached picture and does not make it a video. A real
 * video is neither, even with a soundtrack: video layers are not in this
 * milestone, and half-accepting one as "audio" would hide that.
 */
function classify(report: FfReport, path: string): ProbeResult | null {
  const streams = Array.isArray(report.streams) ? report.streams : [];
  const first = streams[0];
  if (first?.codec_type === "video" && isStillContainer(report.format?.format_name)) {
    const width = toNumber(first.width);
    const height = toNumber(first.height);
    if (!(width > 0 && height > 0)) return null;
    return { kind: "image", path, duration: 0, width, height };
  }

  const audio = streams.filter((s) => s.codec_type === "audio");
  const moving = streams.some((s) => s.codec_type === "video" && toNumber(s.disposition?.attached_pic) !== 1);
  if (audio.length === 0 || moving) return null;
  // Without a length there is nothing to place on a timeline.
  const duration = [report.format?.duration, ...audio.map((s) => s.duration)].map(toNumber).find((d) => Number.isFinite(d) && d > 0);
  return duration === undefined ? null : { kind: "audio", path, duration, width: 0, height: 0 };
}

/** How much of a JPEG is searched for its EXIF block: it sits before the picture data, within the first few segments. */
const JPEG_HEAD_BYTES = 256 * 1024;

/** The EXIF orientation (1 to 8) in the start of a JPEG file; 1, "as stored", when there is none. */
function exifOrientation(head: Buffer): number {
  if (head.length < 4 || head[0] !== 0xff || head[1] !== 0xd8) return 1;
  let at = 2;
  while (at + 4 <= head.length && head[at] === 0xff) {
    const marker = head[at + 1];
    if (marker === 0xff) {
      at += 1; // padding before a marker
      continue;
    }
    if (marker === 0xda || marker === 0xd9) break; // picture data, or the end: EXIF comes before both
    const size = head.readUInt16BE(at + 2);
    if (size < 2) break;
    if (marker === 0xe1 && head.toString("latin1", at + 4, at + 10) === "Exif\0\0") {
      return tiffOrientation(head.subarray(at + 10, at + 2 + size));
    }
    at += 2 + size;
  }
  return 1;
}

/** Reads tag 0x0112 from the first directory of the TIFF block that EXIF data is. */
function tiffOrientation(tiff: Buffer): number {
  if (tiff.length < 8) return 1;
  const order = tiff.toString("latin1", 0, 2);
  if (order !== "II" && order !== "MM") return 1;
  const u16 = (at: number) => (order === "II" ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const u32 = (at: number) => (order === "II" ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));
  if (u16(2) !== 42) return 1;
  const directory = u32(4);
  if (directory + 2 > tiff.length) return 1;
  const count = u16(directory);
  for (let i = 0; i < count; i++) {
    const entry = directory + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    if (u16(entry) !== 0x0112) continue;
    const value = u16(entry + 8);
    return value >= 1 && value <= 8 ? value : 1;
  }
  return 1;
}

async function jpegOrientation(path: string): Promise<number> {
  const file = await open(path, "r");
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(JPEG_HEAD_BYTES), 0, JPEG_HEAD_BYTES, 0);
    return exifOrientation(buffer.subarray(0, bytesRead));
  } finally {
    await file.close();
  }
}

/**
 * Describes an image or audio file. Returns null when the file is missing, is
 * not a regular file, or is neither an image nor audio; the caller reports that
 * (`W405`) and draws a placeholder, so nothing here throws for a bad asset.
 *
 * `path` comes back exactly as given; a relative one is read from the working
 * directory. It is always treated as a file on disk, never as a URL.
 *
 * Width and height are the size the picture is drawn at. A phone photo taken on
 * its side is stored unrotated with an EXIF note, the browser honours the note
 * when it decodes the file, and ffprobe ignores it, so for those the two sides
 * are swapped here. Without that the default size of the layer would squash it.
 *
 * @throws VsError `X001` when ffprobe cannot be started.
 */
export async function probe(tc: Toolchain, path: string): Promise<ProbeResult | null> {
  if (path === "") return null;
  const absolute = resolve(path);
  try {
    if (!(await stat(absolute)).isFile()) return null;
  } catch {
    return null;
  }

  // "file:" plus an absolute path pins FFmpeg to the local file: without it a
  // name such as "concat:a.png" selects another protocol and "-i.png" an option.
  const input = `file:${absolute}`;
  let report: FfReport | null = null;
  // A "%d" in the name makes FFmpeg's image reader look for a numbered sequence
  // (shot1.png, shot2.png, …) and not this file. The option turns that off, but
  // every other reader rejects it, so it is tried first and only for such names.
  if (absolute.includes("%")) report = await ffprobeReport(tc, [...REPORT_ARGS, "-pattern_type", "none", input]);
  report ??= await ffprobeReport(tc, [...REPORT_ARGS, input]);
  if (!report) return null;

  const meta = classify(report, path);
  if (meta?.kind !== "image" || report.streams?.[0]?.codec_name !== "mjpeg") return meta;
  let orientation: number;
  try {
    orientation = await jpegOrientation(absolute);
  } catch {
    return null; // readable a moment ago, gone now: the same as missing
  }
  // 5 to 8 are the quarter turns (with or without a mirror).
  return orientation >= 5 ? { ...meta, width: meta.height, height: meta.width } : meta;
}
