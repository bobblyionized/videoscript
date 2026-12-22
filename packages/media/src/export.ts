/**
 * The export, from encoded segments to a finished file.
 *
 * A video is encoded in pieces of two seconds, each drawn and encoded by
 * whoever has the renderer (the editor's page, the page `vs render` drives, or
 * FFmpeg fed with raw frames) and handed in here. `ExportStore` keeps the
 * pieces in the project's cache, says which are still to be drawn, and joins
 * them, with the music, into the output:
 *
 *   begin       takes a copy of the project as it is now, a "job", of all of
 *               it or of a part, at its full size or as a draft, and lists its
 *               segments and those of them that are not in the cache
 *   putSegment  checks one encoded segment and puts it in the cache
 *   finish      joins a job's segments and writes the file
 *
 * What the cache promises. A segment is trusted when `<hash>.mp4` is in the
 * cache's `segments` folder, and that name is only ever given to a file that
 * is complete: the bytes are written under a temporary name, flushed to the
 * disk, decoded from the first frame to the last, and then renamed. An upload
 * that is cut short, a page that is closed and a program that dies leave at
 * most a temporary file, which nothing reads and the next export clears away.
 * The output is made the same way, so an export that fails leaves the one
 * before it as it was.
 *
 * What a hash stands for. It covers everything that decides how a segment
 * looks, its size and the bitrate too, so segments made at two bitrates have
 * two names and a draft's are never taken for the video's. It does not cover
 * where the segment is: the piece is cut at the same frames whatever part of it
 * is wanted, so a part and the whole share what they have in common.
 *
 * Joining copies the encoded picture as it is, which is only right when every
 * segment was encoded the same way. FFmpeg does not check that: segments of
 * two encoders give a file with the right number of frames, the wrong times
 * and no complaint. So `finish` compares them first.
 *
 * No message made here names a folder of this machine, except one the caller
 * gave as the place for the output.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import { mkdir, rename, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep, toNamespacedPath } from "node:path";
import { segmentKey, segmentRanges, videoSize, type ExportSettings, type Segment, type Timeline } from "@videoscript/lang";
import { sha256 } from "@videoscript/lang/node";
import { clearAway, discard, inUse, patiently, remove, sameFile, temporaryIn, writeThrough } from "./disk.js";
import { ffFile } from "./ffpath.js";
import { fileProblem, type Session, type SourceFile } from "./session.js";
import { VsError, type Toolchain } from "./toolchain.js";

/** The bitrates an export can be begun with, in bits per second. */
export const MIN_BITRATE = 100_000;
export const MAX_BITRATE = 200_000_000;

/** What `sha256` gives. Anything else is not the name of a segment. */
const HASH = /^[0-9a-f]{64}$/;
/** How many jobs are kept. Beginning another forgets the oldest. */
const MAX_JOBS = 8;

/** The sound of the output: AAC, stereo. */
const SAMPLE_RATE = 48_000;
const AUDIO_BITRATE = "192k";

/** Pixels every player can show: 8 bits, colour at half resolution. The second is the same in full range. */
const PIXELS: readonly string[] = ["yuv420p", "yuvj420p"];
/** The colour matrices a segment can declare and be tagged BT.709: that one, or nothing. */
const RELABELLED: readonly (string | undefined)[] = [undefined, "unknown", "bt709"];

/** How many ffprobes look at segments at the same time. */
const LOOKS_AT_ONCE = 4;
/** Decoding a segment to check it takes half the time this way (0.35 s and not 0.75 s, for two seconds of 1080x1920 at 60 fps). */
const DECODE_THREADS = 4;
/** Decoding two seconds takes under one; this is for a machine that is very slow or very busy. */
const FFPROBE_TIMEOUT_MS = 2 * 60_000;
/** Joining copies the picture, and `+faststart` copies it once more. This is for an hour of video on a slow disk. */
const FFMPEG_TIMEOUT_MS = 30 * 60_000;
/** Only the end of what FFmpeg says is of use. */
export const STDERR_KEPT = 16 * 1024;
/**
 * Where the encoded file of a segment is kept. A segment counts as cached when
 * this file exists; the export writes it. This function is the whole rule.
 */
export function segmentFile(cacheDir: string, hash: string): string {
  return join(cacheDir, "segments", `${hash}.mp4`);
}

/** The export asked for is not one this store knows. Its code is that of "nothing to export"; the class tells it from an empty piece. */
export class UnknownExport extends VsError {
  constructor() {
    super("X103", "nothing to export: no such export is open here (the server was started again since, or many others were begun): begin it again");
    this.name = "UnknownExport";
  }
}

// ---------------------------------------------------------------------------
// File names
// ---------------------------------------------------------------------------

/** What Windows keeps for devices, alone or with anything after a dot. */
const DEVICE = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³])(?:\.|$)/i;
/** The longest name given, in bytes of UTF-8. A folder takes 255, on every system. */
const MAX_NAME_BYTES = 200;

/**
 * The file name of an export called `name`: `.mp4` after it, and nothing in it
 * that Windows forbids or bends. Forbidden characters become `_`; dots and
 * spaces at either end go; the name of a device gets a `_` in front; a name
 * with nothing left is `video`. A name that is already fit comes back as it
 * is, so a name is fit exactly when this changes nothing.
 *
 * `what` goes after the name and says which video of the piece it is. It is
 * there in full however long the name is.
 */
export function exportFileName(name: string, what = ""): string {
  const tidy = name.replace(/[<>:"/\\|?*]|\p{Cc}|\p{Cs}/gu, "_").replace(/^[. ]+/, "");
  let stem = "";
  let bytes = Buffer.byteLength(`_${what}.mp4`);
  for (const letter of tidy) {
    bytes += Buffer.byteLength(letter);
    if (bytes > MAX_NAME_BYTES) break;
    stem += letter;
  }
  stem = `${stem.replace(/[. ]+$/, "") || "video"}${what}`;
  return `${DEVICE.test(stem) ? "_" : ""}${stem}.mp4`;
}

// ---------------------------------------------------------------------------
// The disk (disk.ts has the rest)
// ---------------------------------------------------------------------------

/** True while the file has the size and time it is known by. */
const isUnchanged = (file: SourceFile, now: { size: number; mtimeMs: number } | null): boolean => now !== null && now.size === file.size && now.mtimeMs === file.mtimeMs;

function look(file: string): { size: number; mtimeMs: number; isFile(): boolean } | null {
  try {
    return statSync(file);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// FFmpeg and ffprobe
// ---------------------------------------------------------------------------

interface Ran {
  /** The exit code; null when it was stopped for taking too long. */
  code: number | null;
  stdout: string;
  /** The end of it. */
  stderr: string;
}

/**
 * Runs one of the two programs, with its arguments as an array and no shell,
 * and resolves when the process is gone, however it ended. When `signal`
 * aborts, the process is killed, and the promise rejects with the signal's
 * reason once it is dead: whoever waits for this call waits for the process.
 *
 * @throws VsError `X001` when the program cannot be started.
 */
export function run(name: "ffmpeg" | "ffprobe", program: string, args: string[], options: { signal: AbortSignal; timeout: number; input?: string; cwd?: string }): Promise<Ran> {
  const { signal, timeout, input = "", cwd } = options;
  return new Promise((done, fail) => {
    signal.throwIfAborted();
    const unstarted = (error: NodeJS.ErrnoException) => fail(new VsError("X001", `toolchain missing: run setup again: ${name} cannot be started (${error.code ?? "unknown error"})`));
    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn(program, args, { cwd, shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    } catch (error) {
      // A file that is no program, or half of one, is refused by the call itself and not later.
      return unstarted(error as NodeJS.ErrnoException);
    }
    let stdout = "";
    let stderr = "";
    let late = false;
    const stop = () => void child.kill("SIGKILL");
    const timer = setTimeout(() => {
      late = true;
      stop();
    }, timeout);
    signal.addEventListener("abort", stop, { once: true });
    const over = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
    };
    child.stdout.setEncoding("utf8").on("data", (text: string) => (stdout += text));
    child.stderr.setEncoding("utf8").on("data", (text: string) => (stderr = (stderr + text).slice(-STDERR_KEPT)));
    child.once("error", (error: NodeJS.ErrnoException) => {
      // Without a process there is nothing to wait for. Any other error leaves one, and its end is heard below.
      if (child.pid !== undefined) return;
      over();
      unstarted(error);
    });
    child.once("close", (code) => {
      over();
      if (signal.aborted) fail(signal.reason);
      else done({ code: late ? null : code, stdout, stderr });
    });
    // A program that ends without reading its input is judged by its exit code.
    child.stdin.on("error", () => undefined);
    child.stdin.end(input);
  });
}

/** What ffprobe says of one stream. A field it does not know is not there. */
interface Stream {
  codec_type?: string;
  codec_name?: string;
  profile?: string;
  level?: number;
  width?: number;
  height?: number;
  pix_fmt?: string;
  time_base?: string;
  duration?: string;
  color_range?: string;
  color_space?: string;
  color_transfer?: string;
  color_primaries?: string;
  /** Frames by the file's index. */
  nb_frames?: string;
  /** Frames that came out of the decoder. */
  nb_read_frames?: string;
  /** Frames that were read, still encoded. */
  nb_read_packets?: string;
}

const STREAM_FIELDS = [
  "codec_type", "codec_name", "profile", "level", "width", "height", "pix_fmt", "time_base", "duration",
  "color_range", "color_space", "color_transfer", "color_primaries", "nb_frames", "nb_read_frames", "nb_read_packets",
] as const satisfies readonly (keyof Stream)[];

interface Seen {
  streams: Stream[];
  /** False when ffprobe had anything to complain of on the way. */
  clean: boolean;
}

/** What the pictures of a video are like. */
export interface Format {
  width: number;
  height: number;
  fps: number;
}

/** What two segments must have in common to be joined without encoding them again. */
const wayEncoded = (s: Stream): string => JSON.stringify([s.time_base, s.profile, s.level, s.pix_fmt, s.color_range, s.color_space, s.color_transfer, s.color_primaries]);

const frameCount = (n: number): string => `${n} frame${n === 1 ? "" : "s"}`;
/** A number of seconds for a message. */
const secondsOf = (n: number): string => `${Math.round(n * 1000) / 1000} s`;

/**
 * Why a file is not the segment it should be, in words that go after "it";
 * null when it is. Without `decoded`, only what the file says of itself is
 * looked at: enough for a file that was decoded before it got its name.
 */
function unfit(seen: Seen | null, segment: Segment, format: Format, decoded: boolean): string | null {
  const stream = seen?.streams[0];
  if (seen === null || stream === undefined) return "it cannot be read as a video";
  if (seen.streams.length !== 1) return `it has ${seen.streams.length} streams, and a segment is one stream of pictures`;
  if (stream.codec_type !== "video" || stream.codec_name !== "h264") return `it is ${stream.codec_name ?? "of an unknown kind"}, not h264`;
  if (stream.width !== format.width || stream.height !== format.height) return `it is ${stream.width}x${stream.height}, not ${format.width}x${format.height}`;
  if (stream.pix_fmt === undefined || !PIXELS.includes(stream.pix_fmt)) return `its pixels are ${stream.pix_fmt ?? "unknown"}, not yuv420p`;

  const wanted = segment.end - segment.start;
  // Three counts that agree in a whole file: the index, what was read, and what the decoder made of it. In a file that
  // has lost its end the first still says that everything is there. (A file written in fragments has no such count.)
  const counts = [...(stream.nb_frames === undefined ? [] : [stream.nb_frames]), ...(decoded ? [stream.nb_read_packets, stream.nb_read_frames] : [])].map(Number);
  const wrong = counts.find((n) => n !== wanted);
  if (wrong !== undefined) return Number.isNaN(wrong) ? "its frames cannot be counted" : `it has ${frameCount(wrong)}, not ${wanted}`;
  if (!seen.clean) return "it does not decode without errors";

  const lasts = Number(stream.duration);
  const should = wanted / format.fps;
  if (!(Math.abs(lasts - should) <= 0.5 / format.fps)) return `it lasts ${secondsOf(lasts)}, not ${secondsOf(should)}`;
  return null;
}

/**
 * Why some bytes are not a whole MP4 file, in words that go after "it"; null
 * when they may be one. Such a file is a row of parts, each with its length in
 * front, so one that has lost its end shows wherever it was cut, even where
 * nothing of the picture is lost and a decoder would not mind.
 */
function incomplete(data: Buffer): string | null {
  if (data.length < 8 || data.toString("latin1", 4, 8) !== "ftyp") return "it cannot be read as an MP4 file";
  let at = 0;
  while (at < data.length) {
    if (at + 8 > data.length) return "it has been cut short";
    let size = data.readUInt32BE(at);
    if (size === 0) return null; // "to the end of the file"
    if (size === 1) size = at + 16 > data.length ? Infinity : Number(data.readBigUInt64BE(at + 8));
    if (size < 8) return "it cannot be read as an MP4 file";
    at += size;
  }
  return at === data.length ? null : "it has been cut short";
}

/** A path as FFmpeg's concat list takes it: in quotes, inside which only the quote itself needs care. */
const quoted = (path: string): string => `'${path.replaceAll("'", "'\\''")}'`;

/**
 * The list FFmpeg joins the segments by. Each is given the length it has on
 * the timeline, in whole microseconds counted from the start of the piece: so
 * the place of every segment is exact, and no error adds up from one to the
 * next, whatever each file says of its own length.
 */
function concatList(files: readonly string[], segments: readonly Segment[], fps: number): string {
  const at = (frame: number) => Math.round((frame * 1e6) / fps);
  const lines = segments.map((s, i) => `file ${quoted(ffFile(files[i]!))}\nduration ${((at(s.end) - at(s.start)) / 1e6).toFixed(6)}\n`);
  return `ffconcat version 1.0\n${lines.join("")}`;
}

/**
 * The music of the piece as one filter graph, from the inputs after the first
 * to `[music]`: each clip from its own place in its file, at its own loudness,
 * at its own frame; and all of it cut, or filled up with silence, to exactly
 * the length of the picture. The music of a part is cut out of that of the
 * whole piece when it is mixed, so it is the same to the sample.
 */
function musicGraph({ timeline, from, to }: Job): string {
  const samples = (frames: number) => Math.round((frames * SAMPLE_RATE) / timeline.fps);
  const clips = timeline.audio.map((clip, i) => {
    const delay = samples(clip.start) > 0 ? `,adelay=delays=${samples(clip.start)}S:all=1` : "";
    return `[${i + 1}:a:0]atrim=start=${clip.sourceIn.toFixed(6)},asetpts=PTS-STARTPTS,volume=${clip.gainDb.toFixed(6)}dB,` +
      `aresample=${SAMPLE_RATE},aformat=sample_fmts=fltp:channel_layouts=stereo${delay}[clip${i}]`;
  });
  const all = timeline.audio.map((_, i) => `[clip${i}]`).join("");
  const mixed = timeline.audio.length > 1 ? `amix=inputs=${timeline.audio.length}:duration=longest:normalize=0,` : "";
  const [first, end] = [samples(from), samples(to)];
  const cut = first === 0 ? `atrim=end_sample=${end}` : `atrim=start_sample=${first}:end_sample=${end},asetpts=PTS-STARTPTS`;
  return [...clips, `${all}${mixed}apad=whole_len=${end},${cut}[music]`].join(";");
}

/**
 * The last thing FFmpeg said, to go after "ffmpeg failed". The paths it was
 * given are put back to their names, and if any path is left even so, nothing
 * of it is repeated: these words can end up in a web page.
 */
export function complaint(stderr: string, given: readonly string[]): string {
  let line = stderr.split(/\r?\n/).filter((text) => text.trim() !== "").at(-1) ?? "";
  line = line.replace(/^\[[^\]]*\] /, "").trim();
  for (const path of given) {
    // The long form first: it has the plain one in it.
    for (const spelt of [toNamespacedPath(path), path, path.replaceAll("\\", "/")]) line = line.replaceAll(`file:${spelt}`, basename(path)).replaceAll(spelt, basename(path));
  }
  if (line === "" || /[A-Za-z]:[\\/]|\\\\|(?:^|[\s'"(=:])\/\w/.test(line)) return "";
  return `: ${line.slice(0, 200)}`;
}

/** Does `work` for every item, a few at a time. When one fails, the others are waited for before the failure is passed on. */
async function each<T, R>(items: readonly T[], atOnce: number, work: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i]!, i);
    }
  };
  const ended = await Promise.allSettled(Array.from({ length: Math.min(atOnce, items.length) }, worker));
  for (const end of ended) if (end.status === "rejected") throw end.reason;
  return results;
}

// ---------------------------------------------------------------------------
// The store
// ---------------------------------------------------------------------------

/** What an export is to have of the piece: all of it, as large as it is, unless this says otherwise. */
export interface Part {
  /** The frame it begins with. */
  from?: number;
  /** The frame after its last one. */
  to?: number;
  /** A half gives a draft: half as wide and half as high, with less motion blur. */
  scale?: ExportSettings["scale"];
}

/** Why there is nothing to see from one frame up to another, in words that go after "nothing to render:"; null when there is. */
function nothingIn(from: number, to: number, duration: number): string | null {
  const has = `the piece has the frames 0 to ${duration - 1}`;
  if (!Number.isInteger(from) || from < 0 || from >= duration) return `the part begins at frame ${from}, and ${has}`;
  if (!Number.isInteger(to) || to > duration) return `the part ends before frame ${to}, and ${has}`;
  return from < to ? null : `the part begins at frame ${from} and ends before frame ${to}, so there is no frame in it`;
}

/** The project as it was when an export of it began, and what the export has of it. Nothing saved later changes it. */
interface Job {
  timeline: Timeline;
  /** The frames of the timeline that it has, [from, to). */
  from: number;
  to: number;
  format: Format;
  /** What tells its file from those of the piece's other videos (see `exportFileName`). */
  what: string;
  segments: readonly Segment[];
  /** What the segments' hashes are for, in bits per second. */
  bitrate: number;
  /** The files behind the timeline's sources, by id: where they are, and what they are known by. */
  sources: ReadonlyMap<string, SourceFile>;
}

/** A segment that an open job has, and what its pictures are to be like. */
export interface AwaitedSegment {
  segment: Segment;
  format: Format;
  bitrate: number;
}

export class ExportStore {
  /** Where an output goes that is given no place: `.videoscript/out` beside the entry. */
  readonly outDir: string;

  private readonly session: Session;
  private readonly tc: Toolchain;
  /** The project's folder. */
  private readonly folder: string;
  private readonly segmentsDir: string;
  /** By id, the oldest first. */
  private readonly jobs = new Map<string, Job>();
  /** What is known of files in the cache, by hash, for as long as each has the size and time it had. */
  private readonly known = new Map<string, { size: number; mtimeMs: number; stream: Stream }>();
  /** The folders that have been cleared of what dead programs left in them. */
  private readonly cleared = new Map<string, Promise<void>>();
  /** The calls that have not settled yet. */
  private readonly running = new Set<Promise<unknown>>();
  private readonly stopping = new AbortController();

  constructor(session: Session, tc: Toolchain) {
    this.session = session;
    this.tc = tc;
    this.folder = dirname(session.entry);
    this.segmentsDir = dirname(segmentFile(session.cacheDir, ""));
    this.outDir = join(dirname(session.cacheDir), "out");
  }

  /**
   * Begins an export of the project as the session has it now: the last
   * timeline that compiled, or the `part` of it that is wanted. `missing` are
   * the segments of `all` that have to be drawn, from that same timeline, and
   * handed to `putSegment` before `finish` is called with the job's id.
   *
   * The hashes are for `bitrate`, in bits per second. For the whole piece at
   * the session's own bitrate they are those of the session's state.
   *
   * @throws VsError `X103` when there is no timeline or it has no length;
   *   `X104` when there is no frame in the part, or one that the piece has not;
   *   `X002` when the music is no longer the file the timeline was made with.
   * @throws RangeError when the bitrate is not a whole number from
   *   `MIN_BITRATE` to `MAX_BITRATE`.
   */
  begin(bitrate: number, part: Part = {}): { jobId: string; all: Segment[]; missing: Segment[] } {
    this.stopping.signal.throwIfAborted();
    if (!Number.isInteger(bitrate) || bitrate < MIN_BITRATE || bitrate > MAX_BITRATE) {
      throw new RangeError(`the bitrate is a whole number of bits per second from ${MIN_BITRATE} to ${MAX_BITRATE}, not ${String(bitrate)}`);
    }
    const { timeline, frames } = this.session.state();
    if (timeline === null) throw new VsError("X103", "nothing to export: the project has errors and has not compiled yet");
    const { duration } = timeline;
    if (!(duration > 0)) throw new VsError("X103", "nothing to export: the piece has no length, because it has no scenes");

    if (frames.length !== duration) throw new Error("nothing of this session can be exported: it was opened without the hashes of its frames");

    const { from = 0, to = duration, scale = this.session.settings.scale } = part;
    const why = nothingIn(from, to, duration);
    if (why !== null) throw new VsError("X104", `nothing to render: ${why}`);
    const settings: ExportSettings = { ...this.session.settings, bitrate, scale };
    const segments = segmentRanges(timeline, from, to).map((range): Segment => ({ ...range, hash: sha256(segmentKey(timeline, frames.slice(range.start, range.end), settings)) }));

    const sources = new Map<string, SourceFile>();
    for (const id of Object.keys(timeline.sources)) {
      const file = this.session.sourceFile(id);
      if (file !== null) sources.set(id, file);
    }
    // Said now, and not after minutes of drawing.
    for (const clip of timeline.audio) {
      const file = sources.get(clip.source);
      if (file === undefined || !isUnchanged(file, look(file.path))) throw this.musicChanged(timeline, clip.source);
    }

    const jobId = randomUUID();
    const what = `${from === 0 && to === duration ? "" : `-${from}-${to}`}${scale === 1 ? "" : "-draft"}`;
    this.jobs.set(jobId, { timeline, from, to, format: { ...videoSize(timeline, scale), fps: timeline.fps }, what, segments, bitrate, sources });
    for (const oldest of this.jobs.keys()) {
      if (this.jobs.size <= MAX_JOBS) break;
      this.jobs.delete(oldest);
    }
    const isCached = (s: Segment) => look(segmentFile(this.session.cacheDir, s.hash))?.isFile() === true;
    return { jobId, all: segments.map((s) => ({ ...s })), missing: segments.filter((s) => !isCached(s)).map((s) => ({ ...s })) };
  }

  /**
   * Takes the encoded file of one segment: an MP4 with one H.264 stream of the
   * export's frame size and rate, 8-bit 4:2:0, and exactly the segment's
   * frames, the first of them a key frame. It is decoded in full to see that
   * it is. Only then does it get the name under which it is trusted; whatever
   * happens before that, nothing of it is left.
   *
   * @throws VsError `X102` when no open job has a segment of that hash, or the
   *   file is not that segment; `X003` when the cache cannot be written.
   */
  putSegment(hash: string, data: Buffer): Promise<void> {
    return this.track(async (signal) => {
      const { segment, format } = this.awaited(hash);
      const invalid = (why: string) => new VsError("X102", `invalid segment (frames ${segment.start} to ${segment.end - 1}): ${why}`);
      const broken = incomplete(data);
      if (broken !== null) throw invalid(broken);
      const file = segmentFile(this.session.cacheDir, hash);
      const temporary = temporaryIn(this.segmentsDir);
      try {
        await this.writing(this.segmentsDir, async () => {
          await mkdir(this.segmentsDir, { recursive: true });
          await this.clear(this.segmentsDir);
          await writeThrough(temporary, data);
        });
        const seen = await this.probe(temporary, "frames", signal);
        const why = unfit(seen, segment, format, true);
        if (why !== null) throw invalid(why);

        const { size, mtimeMs } = await stat(temporary);
        try {
          await rename(temporary, file);
        } catch (error) {
          if (!inUse(error)) throw error;
          // The file of that name is being read, or another upload of the segment is just taking the name. What is there
          // does as well, if it is good.
          if (unfit(await this.probe(file, "frames", signal), segment, format, true) === null) return;
          await this.writing(this.segmentsDir, () => patiently(() => rename(temporary, file), signal));
        }
        this.known.set(hash, { size, mtimeMs, stream: seen!.streams[0]! });
      } finally {
        await discard(temporary);
      }
    });
  }

  /**
   * The segment a hash stands for in the jobs that are open.
   *
   * @throws VsError `X102` when none of them has a segment of that hash.
   */
  awaited(hash: string): AwaitedSegment {
    if (HASH.test(hash)) {
      for (const { segments, format, bitrate } of this.jobs.values()) {
        const segment = segments.find((s) => s.hash === hash);
        if (segment !== undefined) return { segment, format, bitrate };
      }
    }
    throw new VsError("X102", "invalid segment: no export that is open here is waiting for a segment of this name");
  }

  /**
   * A path for a segment that is still being encoded: a temporary name in the
   * folder of segments, which is there when this resolves. Whoever asked for it
   * deletes it (`discard`); were the program to die first, a later one does.
   */
  async workFile(): Promise<string> {
    await this.writing(this.segmentsDir, async () => {
      await mkdir(this.segmentsDir, { recursive: true });
      await this.clear(this.segmentsDir);
    });
    return temporaryIn(this.segmentsDir);
  }

  /**
   * Makes sure, as far as that can be told before the work, that `finish` will
   * be able to write to `out`: said now, and not after minutes of drawing. The
   * folders it needs are made. A file that is open in a player is not looked
   * for, since it may be closed by the time the new one is there.
   *
   * @throws VsError `X003` when it cannot, `X103` for a job that is not open.
   */
  async checkOutput(jobId: string, out?: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (job === undefined) throw new UnknownExport();
    await this.prepare(this.outputOf(job, out), job);
  }

  /**
   * Writes the video of a job: its segments joined in order, with the picture
   * copied as it was encoded and tagged BT.709, and the music of the timeline
   * encoded to AAC and made exactly as long as the picture. A timeline without
   * music gives a file without sound.
   *
   * `out` is where to, a path that ends in `.mp4`;
   * `.videoscript/out/<project name>.mp4` when left out, where a part has its
   * frames in the name and a draft the word. A file that is there
   * is replaced once the new one is complete and has been checked, and not
   * before. The job stays open: it can be finished again.
   *
   * Resolves with the absolute path of the file, and the frames and seconds
   * counted in it.
   *
   * @throws VsError `X101` while segments are missing; begin again to learn
   *   which. That includes files in the cache that turn out not to be usable,
   *   which are deleted: damaged ones, and those encoded another way than the
   *   newest, which cannot be joined to it.
   * @throws VsError `X103` for a job that is not open, `X002` when the music is
   *   no longer the file the job began with, `X003` when the output cannot be
   *   written.
   */
  finish(jobId: string, out?: string): Promise<{ output: string; frames: number; seconds: number }> {
    return this.track(async (signal) => {
      const job = this.jobs.get(jobId);
      if (job === undefined) throw new UnknownExport();
      const { timeline } = job;
      const output = this.outputOf(job, out);
      const picture = await this.ready(job, signal);
      for (const clip of timeline.audio) {
        const file = job.sources.get(clip.source)!;
        if (!isUnchanged(file, look(file.path))) throw this.musicChanged(timeline, clip.source);
      }

      const temporary = temporaryIn(dirname(output));
      try {
        await this.prepare(output, job);
        const problem = await this.join(job, picture, temporary, signal);
        const seen = problem === null ? await this.probe(temporary, "packets", signal) : null;
        const made = { frames: Number(seen?.streams[0]?.nb_read_packets), seconds: Number(seen?.streams[0]?.duration) };
        if (problem !== null || !isWhole(seen, made, job)) {
          // A segment that was good when it was stored may not be any more. If one is to blame, it can be drawn again.
          const damaged = await this.weed(job, signal);
          if (damaged > 0) throw this.missing(damaged, job, "damaged in the cache");
          throw new VsError("X003", `cannot write "${this.shown(output)}": ${problem ?? "the segments did not join into the whole piece"}`);
        }
        await this.writing(output, () => patiently(() => rename(temporary, output), signal), "it is open in another program: close it there and export again");
        return { output, ...made };
      } finally {
        await discard(temporary);
      }
    });
  }

  /**
   * Where the file behind a source id of an open job is, as an absolute path;
   * null for any other id, and when the file no longer holds the bytes the id
   * stands for. The session answers for the project as it is now; a page that
   * is drawing an export needs the sources the export began with.
   */
  sourcePath(id: string): string | null {
    for (const job of this.jobs.values()) {
      const file = job.sources.get(id);
      if (file !== undefined && isUnchanged(file, look(file.path))) return file.path;
    }
    return null;
  }

  /**
   * Stops everything that is under way and resolves when it has stopped: no
   * process and no temporary file is left. The calls that were stopped reject.
   * After it nothing can be begun.
   */
  async close(): Promise<void> {
    this.stopping.abort(new Error("the export was stopped: the project has been closed"));
    await Promise.allSettled([...this.running]);
  }

  // -------------------------------------------------------------------------

  private track<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const { signal } = this.stopping;
    if (signal.aborted) return Promise.reject(signal.reason);
    const call = work(signal);
    this.running.add(call);
    const settled = () => void this.running.delete(call);
    call.then(settled, settled);
    return call;
  }

  /** Where the video of a job goes, in full. */
  private outputOf({ timeline, what }: Job, out: string | undefined): string {
    return out === undefined ? join(this.outDir, exportFileName(timeline.name, what)) : resolve(out);
  }

  /** Makes the folders of an output, and makes sure that a file can be written there under its name. */
  private async prepare(output: string, job: Job): Promise<void> {
    const refused = (why: string) => new VsError("X003", `cannot write "${this.shown(output)}": ${why}`);
    if (extname(output).toLowerCase() !== ".mp4") throw refused("the video is an MP4 file, and its name has to end in .mp4");
    for (const { path } of job.sources.values()) if (await sameFile(path, output)) throw refused("the piece uses this file");
    const folder = dirname(output);
    const trial = temporaryIn(folder);
    try {
      await this.writing(output, async () => {
        await mkdir(folder, { recursive: true });
        await this.clear(folder);
        const there = await stat(output).catch(() => null);
        if (there?.isDirectory()) throw Object.assign(new Error("a folder"), { code: "EISDIR" });
        if (there !== null && (there.mode & 0o200) === 0) throw refused("the file that is there is read-only");
        await writeFile(trial, "", { flag: "wx" });
      });
    } finally {
      await discard(trial);
    }
  }

  /** Clears a folder of what dead programs left in it, the first time this store writes there. */
  private clear(folder: string): Promise<void> {
    let done = this.cleared.get(folder);
    if (done === undefined) this.cleared.set(folder, (done = clearAway(folder)));
    return done;
  }

  /** A path as a message may show it: from the project's folder when it is in it, else as it is, since then the caller gave it. */
  private shown(path: string): string {
    const inside = relative(this.folder, path);
    return inside === "" || inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside) ? path : inside.split(sep).join("/");
  }

  /** Runs what writes to `target`, and turns a refusal of the system into `X003`. */
  private async writing<T>(target: string, work: () => Promise<T>, whenInUse?: string): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (typeof (error as NodeJS.ErrnoException | null)?.code !== "string" || error instanceof VsError) throw error;
      const why = whenInUse !== undefined && inUse(error) ? whenInUse : fileProblem(error);
      throw new VsError("X003", `cannot write "${this.shown(target)}": ${why}`);
    }
  }

  private musicChanged(timeline: Timeline, id: string): VsError {
    return new VsError("X002", `cannot read "${timeline.sources[id]?.path ?? "the music"}": the file is gone, or is not the one the project was read with: begin the export again`);
  }

  private missing(count: number, job: Job, why?: string): VsError {
    return new VsError("X101", `${count} of ${job.segments.length} segments ${count === 1 ? "is" : "are"} missing${why === undefined ? "" : ` (${why})`}: begin the export again and draw what it lists`);
  }

  /**
   * Looks at a file with ffprobe; null when it cannot read it. With `count`
   * "packets" the frames are read through, with "frames" they are decoded too.
   */
  private async probe(file: string, count: "nothing" | "packets" | "frames", signal: AbortSignal): Promise<Seen | null> {
    const counting = count === "nothing" ? [] : count === "packets" ? ["-count_packets"] : ["-threads", String(DECODE_THREADS), "-count_packets", "-count_frames"];
    const args = ["-v", "error", ...counting, "-show_entries", `stream=${STREAM_FIELDS.join(",")}`, "-print_format", "json", ffFile(file)];
    const { code, stdout, stderr } = await run("ffprobe", this.tc.ffprobe, args, { signal, timeout: FFPROBE_TIMEOUT_MS });
    if (code !== 0) return null;
    try {
      const { streams } = JSON.parse(stdout) as { streams?: Stream[] };
      return Array.isArray(streams) ? { streams, clean: stderr.trim() === "" } : null;
    } catch {
      return null;
    }
  }

  /**
   * Makes sure that every segment of a job is in the cache and that they can
   * be joined, and returns what they have in common. Files that are not what
   * their name says are deleted.
   *
   * @throws VsError `X101` when any is missing after that.
   */
  private async ready(job: Job, signal: AbortSignal): Promise<Stream> {
    const found = await each(job.segments, LOOKS_AT_ONCE, async (segment) => {
      const file = segmentFile(this.session.cacheDir, segment.hash);
      const info = look(file);
      if (info === null || !info.isFile()) return null;
      const { size, mtimeMs } = info;
      const known = this.known.get(segment.hash);
      if (known !== undefined && known.size === size && known.mtimeMs === mtimeMs) return { file, mtimeMs, stream: known.stream };
      // Stored by another program, or before this one was started.
      const seen = await this.probe(file, "nothing", signal);
      if (unfit(seen, segment, job.format, false) !== null) {
        await this.drop(file);
        return null;
      }
      const stream = seen!.streams[0]!;
      this.known.set(segment.hash, { size, mtimeMs, stream });
      return { file, mtimeMs, stream };
    });

    const there = found.filter((f) => f !== null);
    let count = found.length - there.length;
    // The encoder now in use is the one that made the newest file. The others are the ones to give way: were it the
    // other way round, what is drawn again would be refused again, for ever.
    const newest = there.reduce<(typeof there)[number] | null>((a, b) => (a === null || b.mtimeMs > a.mtimeMs ? b : a), null);
    const others = there.filter((f) => wayEncoded(f.stream) !== wayEncoded(newest!.stream));
    for (const { file } of others) await this.drop(file);
    count += others.length;
    if (count > 0 || newest === null) throw this.missing(count, job, others.length > 0 ? `${others.length} of them encoded another way than the newest, which cannot be joined` : undefined);
    return newest.stream;
  }

  /** Decodes every segment of a job again and deletes those that are damaged. Returns how many were. */
  private async weed(job: Job, signal: AbortSignal): Promise<number> {
    const damaged = await each(job.segments, LOOKS_AT_ONCE, async (segment) => {
      const file = segmentFile(this.session.cacheDir, segment.hash);
      if (unfit(await this.probe(file, "frames", signal), segment, job.format, true) === null) return false;
      await this.drop(file);
      this.known.delete(segment.hash);
      return true;
    });
    return damaged.filter(Boolean).length;
  }

  /** Takes a file out of the cache. One that stays would be listed as cached and refused, over and over. */
  private drop(file: string): Promise<void> {
    return this.writing(this.segmentsDir, () => remove(file));
  }

  /** Runs FFmpeg on the segments and the music of a job. Returns why it failed, or null. */
  private async join(job: Job, picture: Stream, target: string, signal: AbortSignal): Promise<string | null> {
    const { timeline, segments } = job;
    const files = segments.map((s) => segmentFile(this.session.cacheDir, s.hash));
    const music = timeline.audio.map((clip) => job.sources.get(clip.source)!.path);
    // Named in the file and in the picture itself, since players read one or the other. Only names are changed, so a
    // picture that says its numbers mean something else keeps its own; and the range is always the encoder's to say.
    const colour = RELABELLED.includes(picture.color_space)
      ? ["-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709"]
      : [];
    const sound = music.length > 0 ? ["-filter_complex", musicGraph(job), "-map", "[music]", "-c:a", "aac", "-b:a", AUDIO_BITRATE] : [];
    const args = [
      "-hide_banner", "-nostdin", "-v", "error", "-y",
      // The list comes in on standard input: there is no file of it to write, to name or to leave behind.
      "-f", "concat", "-safe", "0", "-protocol_whitelist", "file,pipe", "-i", "pipe:0",
      ...music.flatMap((path) => ["-i", ffFile(path)]),
      "-map", "0:v:0", "-c:v", "copy", ...colour, ...sound,
      // Nothing of the song's own notes (its title, its chapters, its cover) goes into the video.
      "-map_metadata", "-1", "-map_chapters", "-1",
      "-movflags", "+faststart", "-f", "mp4", ffFile(target),
    ];
    const { code, stderr } = await run("ffmpeg", this.tc.ffmpeg, args, { signal, timeout: FFMPEG_TIMEOUT_MS, input: concatList(files, segments, timeline.fps) });
    if (code === 0) return null;
    return code === null ? "ffmpeg took too long and was stopped" : `ffmpeg failed${complaint(stderr, [target, ...files, ...music])}`;
  }
}

/** True when the file FFmpeg made is all of what was wanted: every frame, at the right length, with sound only if there is music and none after the picture. */
function isWhole(seen: Seen | null, made: { frames: number; seconds: number }, { timeline, from, to, format: { fps } }: Job): boolean {
  if (seen === null || seen.streams[0]?.codec_type !== "video") return false;
  if (made.frames !== to - from || !(Math.abs(made.seconds - (to - from) / fps) <= 0.5 / fps)) return false;
  const sound = seen.streams.slice(1);
  if (sound.length !== (timeline.audio.length > 0 ? 1 : 0)) return false;
  return sound.every((s) => s.codec_type === "audio" && Number(s.duration) <= made.seconds + 0.001);
}
