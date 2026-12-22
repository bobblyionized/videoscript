/**
 * What a media file is: an image with a pixel size, or audio with a duration.
 * ffprobe reads the file; this module decides what its report means, because the
 * report alone is misleading in ways that matter here (see `classify`). What
 * ffprobe cannot tell of a picture is read from its first bytes (`picture.ts`).
 */
import { execFile } from "node:child_process";
import { open, stat } from "node:fs/promises";
import { resolve } from "node:path";
import type { Source, SourceProblem } from "@videoscript/lang";
import { ffFile } from "./ffpath.js";
import { setupCommand } from "./folders.js";
import { HEAD_BYTES, avifSize, isOnItsSide, pictureKind, webpSize, type PictureKind } from "./picture.js";
import { VsError, type Toolchain } from "./toolchain.js";

/** A timeline source before it has an id: the id comes from the file's hash. */
export type ProbeResult = Omit<Source, "id">;

/** A file that is there and cannot be used. `passing` when that may have changed in a moment: another program has it open. */
export interface Unusable extends SourceProblem {
  passing?: true;
}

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
 * True for the containers FFmpeg uses for pictures: `image2` (it reads JPEG
 * this way), the `*_pipe` family (`png_pipe`, `bmp_pipe`, …), `gif`, `apng` and `ico`.
 */
function isPictureContainer(formatName: unknown): boolean {
  if (typeof formatName !== "string") return false;
  return formatName.split(",").some((name) => ["image2", "gif", "apng", "ico"].includes(name) || name.endsWith("_pipe"));
}

/**
 * The reader ffprobe is told to use for a kind of picture. Left to itself it
 * goes by the end of the name as well, and a PNG that is called `a.jpg`, which
 * a browser draws, would be a damaged JPEG.
 */
const READERS: Readonly<Partial<Record<PictureKind, string>>> = { png: "png_pipe", jpeg: "jpeg_pipe", gif: "gif", bmp: "bmp_pipe", ico: "ico" };
/** Kinds that people have another name for than FFmpeg has. */
const NAMES: Readonly<Record<string, string>> = { targa: "TGA", jpeg2000: "JPEG 2000", jpegls: "JPEG-LS", photocd: "Photo CD" };

const SVG: Unusable = { problem: 'it is an SVG, which is drawn as shapes: declare it with "svg" in place of "image", and draw it with "svg" too' };
const PACKED: Unusable = { problem: 'it is a packed SVG: save it as a plain one, and declare that with "svg" in place of "image"' };
/** What to say of a file nothing is known about. A packed SVG shows by its name alone. */
const neither = (path: string): Unusable => (/\.svgz$/i.test(path) ? PACKED : /\.svg$/i.test(path) ? SVG : { problem: "it is neither a picture nor a sound" });
const DAMAGED: Unusable = { problem: "it is damaged, or only part of it is there" };
const undecodable = (codec: string): Unusable => ({ problem: `it is a ${NAMES[codec] ?? codec.toUpperCase()}, which a browser cannot decode: save it as a PNG or a JPEG` });

/**
 * Turns an ffprobe report into an image, audio, or what is wrong with the file.
 *
 * An image is a file whose first stream is one picture. ffprobe has no field
 * that says so: it calls a JPEG a 0.04 s video, counts no frames for a PNG, and
 * will describe a plain `.txt` file as a 640x400 video of terminal art. The
 * container is the reliable sign, plus a real pixel size, since a text file
 * renamed to `.png` comes back as an "image" of 0x0. It has to be of a kind that
 * the browser decodes, too, and `kind` is null for any other. One that moves
 * counts: it is drawn as its first frame.
 *
 * Audio is a file with sound and no moving picture. Cover art inside a music
 * file is flagged as an attached picture and does not make it a video. A real
 * video is neither, even with a soundtrack: video layers are not in this
 * milestone, and half-accepting one as "audio" would hide that.
 */
function classify(report: FfReport, path: string, kind: PictureKind | null): ProbeResult | Unusable {
  const streams = Array.isArray(report.streams) ? report.streams : [];
  const first = streams[0];
  if (first?.codec_type === "video" && isPictureContainer(report.format?.format_name)) {
    // An icon has the same picture in several sizes, and a browser takes the largest.
    const sizes = (kind === "ico" ? streams : [first]).map((s) => ({ width: toNumber(s.width), height: toNumber(s.height) }));
    const { width, height } = sizes.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
    if (!(width > 0 && height > 0)) return kind === null ? neither(path) : DAMAGED;
    if (kind === null) return undecodable(String(first.codec_name));
    return { kind: "image", path, duration: 0, width, height };
  }

  const audio = streams.filter((s) => s.codec_type === "audio");
  const moving = streams.some((s) => s.codec_type === "video" && toNumber(s.disposition?.attached_pic) !== 1);
  if (moving && report.format?.format_name !== "tty") return { problem: "it is a video, and video is not supported yet" };
  if (moving || audio.length === 0) return kind === null ? neither(path) : DAMAGED;
  // Without a length there is nothing to place on a timeline.
  const duration = [report.format?.duration, ...audio.map((s) => s.duration)].map(toNumber).find((d) => Number.isFinite(d) && d > 0);
  return duration === undefined ? { problem: "nothing in it says how long its sound is" } : { kind: "audio", path, duration, width: 0, height: 0 };
}

async function headOf(path: string): Promise<Buffer> {
  const file = await open(path, "r");
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(HEAD_BYTES), 0, HEAD_BYTES, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

/** Why a file cannot be read, when it is there; `null` when it is not. */
function unread(error: unknown): Unusable | null {
  const code = String((error as { code?: unknown }).code);
  return code === "ENOENT" || code === "ENOTDIR" ? null : { problem: `it cannot be read (${code})`, passing: true };
}

/**
 * Describes an image or audio file. Returns null when there is no such file,
 * and what is wrong with one that is there and cannot be used; the caller
 * reports both (`W405`) and draws a placeholder, so nothing here throws for a bad
 * asset.
 *
 * `path` comes back exactly as given; a relative one is read from the working
 * directory. It is always treated as a file on disk, never as a URL.
 *
 * Width and height are the size the picture is drawn at, which for a photo
 * taken on its side is not the size it is stored at (`isOnItsSide`). Without that
 * the default size of the layer would squash it.
 *
 * @throws VsError `X001` when ffprobe cannot be started.
 */
export async function probe(tc: Toolchain, path: string): Promise<ProbeResult | Unusable | null> {
  if (path === "") return null;
  const absolute = resolve(path);
  let bytes: number;
  let head: Buffer;
  try {
    const info = await stat(absolute);
    if (!info.isFile()) return info.isDirectory() ? { problem: "it is a folder" } : neither(path);
    bytes = info.size;
    head = await headOf(absolute);
  } catch (error) {
    return unread(error);
  }

  const kind = pictureKind(head);
  if (kind === "svg") return SVG;
  if (bytes === 0) return { problem: "it is empty" };
  if (kind === "heic") return undecodable(kind);
  if (kind === "webp" || kind === "avif") {
    const size = kind === "webp" ? webpSize(head, bytes) : avifSize(head, bytes);
    return size === null ? DAMAGED : { kind: "image", path, duration: 0, ...size };
  }

  const reader = kind === null ? undefined : READERS[kind];
  const report = await ffprobeReport(tc, [...REPORT_ARGS, ...(reader === undefined ? [] : ["-f", reader]), ffFile(absolute)]);
  if (!report) return kind === null ? neither(path) : DAMAGED;

  const meta = classify(report, path, kind);
  return "kind" in meta && isOnItsSide(kind, head) ? { ...meta, width: meta.height, height: meta.width } : meta;
}
