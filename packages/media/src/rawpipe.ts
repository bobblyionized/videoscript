/**
 * Raw frames, from a page to encoded segments: the way of an export when the
 * browser's own encoder is of no use (`vs render --raw`).
 *
 * The page draws as always and sends each frame as it is, NV12 in BT.709 video
 * range, over the socket `/api/export/raw`. FFmpeg encodes them here, one
 * process to a segment, and what it makes goes through the same `putSegment` as
 * a segment that a browser has encoded: decoded in full before it is trusted.
 *
 * The conversation. A page says one thing, a frame, in one binary message:
 *
 *   32 bytes   the hash of the segment it is of
 *    4 bytes   its number on the timeline, the lowest byte first
 *   the rest   its pixels, width * height * 1.5 bytes
 *
 * The frames of a segment come in order, from its first to its last, and the
 * next segment after that. The server answers in JSON:
 *
 *   { type: "taken", frame }            FFmpeg has the frame. The page may let go of it and send another
 *   { type: "stored", hash }            the segment is in the cache
 *   { type: "failed", code, message }   and the socket is closed: nothing more will come of it
 *
 * What keeps it from piling up. Nothing more is read from the socket while a
 * frame is on its way into FFmpeg, so however fast a page sends and however
 * slow FFmpeg is, one frame is held here, and the rest wait where they come
 * from. A page of ours does not even send them: it has a few frames unanswered
 * and no more. The size of a frame is known from the project, and a message
 * that says it is longer is refused by its first bytes, before there is room
 * made for it.
 *
 * What the cache is kept from. A segment that was encoded here cannot be joined
 * to one a browser has encoded, nor one of one FFmpeg encoder to one of
 * another, and nothing in the files gives them away. So the names differ: a
 * session for raw frames is opened with `rawEngine(encoder)` for its engine,
 * and a server that takes raw frames takes nothing else.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { readFile } from "node:fs/promises";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import type { Timeline } from "@videoscript/lang";
import { WebSocket } from "ws";
import { discard } from "./disk.js";
import { ffFile } from "./ffpath.js";
import { STDERR_KEPT, complaint, run, type AwaitedSegment, type ExportStore } from "./export.js";
import { setupCommand } from "./folders.js";
import { VsError, type Toolchain } from "./toolchain.js";

/** The encoders of FFmpeg that are used: the Intel GPU's, and FFmpeg's own. */
export type RawEncoder = "h264_qsv" | "libx264";

/** The engine a session has to be opened with for its segments to be made from raw frames by this encoder. */
export const rawEngine = (encoder: RawEncoder): string => `${ENGINE_VERSION}+raw.${encoder}`;
/** Whether an engine is one of those. */
export const isRawEngine = (engine: string): boolean => engine.includes("+raw.");

/** How long an encoder is given to show that it works. */
const TRIAL_MS = 20_000;
/**
 * The smallest picture the GPU's encoder is given. In smaller ones Intel's
 * passes over changes of a few levels, so that a fade moves in steps: up to 15
 * levels at 64x64 and 8 at 256x256, measured, and none from 542x302 on.
 */
const GPU_PIXELS = 160_000;
/** How many segments may be on their way from FFmpeg into the cache while the next one is encoded. */
const FINISHING_AT_ONCE = 2;
/** What stands before the pixels in a message: the segment's hash and the frame's number. */
const HASH_BYTES = 32;
const HEADER_BYTES = HASH_BYTES + 4;

/** What the frames are and what the file is to say of them: the colours every player takes a video to have. */
const BT709: readonly string[] = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];

interface Piece {
  width: number;
  height: number;
  fps: number;
}

/**
 * How the pictures are encoded: at the bitrate, with half as much again where
 * there is need. No frame refers to a later one, as with a browser's encoder,
 * so the times of a segment begin at zero and segments can be joined as they
 * are. Measured at 1080x1920, both are within a level of what went in, and a
 * whole render takes the same time with either: it is the frames' way out of
 * the browser that takes longest.
 */
function encoding(encoder: RawEncoder, bitrate: number, frames: number): string[] {
  const own = encoder === "libx264" ? ["-preset", "veryfast", "-pix_fmt", "yuv420p"] : ["-preset", "medium"];
  const rate = (times: number): string => String(Math.round(bitrate * times));
  return ["-c:v", encoder, ...own, "-profile:v", "high", "-b:v", rate(1), "-maxrate", rate(1.5), "-bufsize", rate(2), "-bf", "0", "-g", String(frames), ...BT709];
}

/**
 * The encoder for a piece: the GPU's when this FFmpeg has it, it works and the
 * piece is not tiny; FFmpeg's own otherwise. That it is listed only says that it was built in. So
 * it is given a few black frames of the piece's size, which takes half a second.
 *
 * @throws VsError `X001` when FFmpeg has no H.264 encoder, or cannot be started.
 */
export async function chooseRawEncoder(tc: Toolchain, piece: Piece, bitrate: number, signal: AbortSignal = new AbortController().signal): Promise<RawEncoder> {
  if (tc.encoders.h264_qsv === true && piece.width * piece.height >= GPU_PIXELS) {
    const black = `color=c=black:s=${piece.width}x${piece.height}:r=${piece.fps},format=nv12`;
    const args = ["-hide_banner", "-nostdin", "-v", "error", "-f", "lavfi", "-i", black, "-frames:v", "5", ...encoding("h264_qsv", bitrate, 5), "-f", "null", "-"];
    if ((await run("ffmpeg", tc.ffmpeg, args, { signal, timeout: TRIAL_MS })).code === 0) return "h264_qsv";
  }
  if (tc.encoders.libx264 === false) {
    throw new VsError("X001", `toolchain missing: run setup again (${setupCommand(tc.dataDir)}): this ffmpeg has no libx264, which encodes the video when the browser does not`);
  }
  return "libx264";
}

/** The size of a frame in NV12. */
const frameSize = ({ width, height }: Piece): number => width * height * 1.5;

const refused = (why: string): VsError => new VsError("X102", `invalid segment: ${why}`);
const unstarted = (code = "unknown error"): VsError => new VsError("X001", `toolchain missing: run setup again: ffmpeg cannot be started (${code})`);

/** One segment on its way through an FFmpeg of its own. */
class Encoding {
  /** The number of the frame that is due. */
  next: number;
  private readonly child: ChildProcessWithoutNullStreams;
  private stderr = "";
  private unstarted: string | null = null;
  /** Resolves when the process is gone, with its exit code; null when it was killed, or never was. */
  private readonly over: Promise<number | null>;

  /**
   * `file` is where FFmpeg writes. It is this object's to delete.
   *
   * @throws VsError `X001` when FFmpeg is no program at all. One that cannot be
   *   started for another reason is noticed by the first frame.
   */
  constructor(tc: Toolchain, encoder: RawEncoder, readonly place: AwaitedSegment, private readonly file: string) {
    const { segment, timeline, bitrate } = place;
    this.next = segment.start;
    const args = [
      "-hide_banner", "-nostdin", "-v", "error", "-y",
      "-f", "rawvideo", "-pix_fmt", "nv12", "-video_size", `${timeline.width}x${timeline.height}`, "-framerate", String(timeline.fps), ...BT709, "-i", "pipe:0",
      ...encoding(encoder, bitrate, segment.end - segment.start), "-f", "mp4", ffFile(file),
    ];
    try {
      this.child = spawn(tc.ffmpeg, args, { shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    } catch (error) {
      throw unstarted((error as NodeJS.ErrnoException).code);
    }
    const { child } = this;
    child.stdout.resume();
    child.stderr.setEncoding("utf8").on("data", (text: string) => (this.stderr = (this.stderr + text).slice(-STDERR_KEPT)));
    // A write that fails says so to whoever wrote.
    child.stdin.on("error", () => undefined);
    this.over = new Promise((resolve) => {
      child.on("error", (error: NodeJS.ErrnoException) => {
        if (child.pid !== undefined) return;
        this.unstarted = error.code ?? "unknown error";
        resolve(null);
      });
      child.once("close", (code) => resolve(code));
    });
  }

  /** Hands FFmpeg the frame that is due, and resolves when it has gone into the pipe: the bytes are not needed after. */
  async write(bytes: Buffer): Promise<void> {
    try {
      await new Promise<void>((resolve, reject) => this.child.stdin.write(bytes, (error) => (error ? reject(error) : resolve())));
    } catch {
      this.child.kill("SIGKILL");
      await this.over;
      throw this.failure();
    }
    this.next++;
  }

  /** Has FFmpeg finish, and returns the file it has made. */
  async finish(): Promise<Buffer> {
    this.child.stdin.end();
    if ((await this.over) !== 0) throw this.failure();
    return readFile(this.file).catch(() => {
      throw this.failure();
    });
  }

  /** Ends the process if it is still there, waits until it is gone, and deletes what it wrote. */
  async discard(): Promise<void> {
    this.child.kill("SIGKILL");
    await this.over;
    await discard(this.file);
  }

  private failure(): VsError {
    if (this.unstarted !== null) return unstarted(this.unstarted);
    const { start, end } = this.place.segment;
    return new VsError("X205", `ffmpeg could not encode frames ${start} to ${end - 1}${complaint(this.stderr, [this.file])}`);
  }
}

/** What a conversation needs of the pipe it is of. */
interface Surroundings {
  store: ExportStore;
  tc: Toolchain;
  encoder: RawEncoder;
  frameBytes: number;
  /** Told of every segment that has gone into the cache. */
  stored(hash: string): void;
}

/** One client, from its first message to its last. */
class Conversation {
  /** The segment whose frames are coming in. */
  private current: Encoding | null = null;
  /** Every segment whose FFmpeg or file is still there. */
  private readonly encodings = new Set<Encoding>();
  /** The segments that have all their frames and are not in the cache yet. */
  private readonly finishing = new Set<Promise<void>>();
  /** The messages, one after another. */
  private tail: Promise<void> = Promise.resolve();
  private waiting = 0;
  /** Set when nothing more is to be done for the client. */
  private over = false;

  constructor(private readonly around: Surroundings, private readonly socket: WebSocket) {
    socket.on("message", (data: Buffer, binary: boolean) => this.next(() => this.take(data, binary)));
    socket.once("close", () => {
      this.over = true;
      // What has not come whole never will. What has is as good as any other segment.
      if (this.current !== null) void this.drop(this.current);
      this.current = null;
    });
  }

  /** Ends everything that is under way, and resolves when no process and no file of it is left. */
  async stop(): Promise<void> {
    this.over = true;
    await Promise.all([...this.encodings].map((each) => this.drop(each)));
    await this.ended();
  }

  /** Resolves when what was under way at the client's last word is over. */
  async ended(): Promise<void> {
    await this.tail;
    await Promise.all([...this.finishing]);
    // One that was just being started then.
    await Promise.all([...this.encodings].map((each) => this.drop(each)));
  }

  /** Sees to a message after those before it. Until it has, nothing more is read from the socket: this is what holds a client back. */
  private next(work: () => Promise<void>): void {
    this.waiting++;
    this.socket.pause();
    this.tail = this.tail.then(async () => {
      try {
        if (!this.over) await work();
      } catch (error) {
        this.fail(error);
      }
      if (--this.waiting === 0) this.socket.resume();
    });
  }

  /** Takes a frame: starts an FFmpeg for the first of a segment, and has it finish after the last. */
  private async take(message: Buffer, binary: boolean): Promise<void> {
    if (!binary || message.length < HEADER_BYTES) throw refused("what came is not a frame");
    const hash = message.toString("hex", 0, HASH_BYTES);
    const frame = message.readUInt32LE(HASH_BYTES);
    const pixels = message.subarray(HEADER_BYTES);
    if (pixels.length !== this.around.frameBytes) throw refused(`frame ${frame} is ${pixels.length} bytes, not ${this.around.frameBytes}`);
    const place = this.current?.place ?? this.around.store.awaited(hash);
    const due = this.current?.next ?? place.segment.start;
    if (frame !== due || hash !== place.segment.hash) throw refused(`frame ${frame} came where frame ${due} was due`);
    const current = (this.current ??= await this.start(place));
    // It was over before it had begun.
    if (current === null) return;
    await current.write(pixels);
    this.say({ type: "taken", frame });
    if (current.next < place.segment.end || this.over) return;
    this.current = null;
    const work = this.keep(current).catch((error: unknown) => this.fail(error)).then(() => this.drop(current));
    this.finishing.add(work);
    void work.then(() => this.finishing.delete(work));
  }

  /** An FFmpeg for a segment; null when the client has gone by the time there would be one. */
  private async start(place: AwaitedSegment): Promise<Encoding | null> {
    const { store, tc, encoder } = this.around;
    while (this.finishing.size >= FINISHING_AT_ONCE) await Promise.race(this.finishing);
    const file = await store.workFile();
    if (this.over) return null;
    const begun = new Encoding(tc, encoder, place, file);
    this.encodings.add(begun);
    return begun;
  }

  /** Puts a segment that has all its frames into the cache. */
  private async keep(encoded: Encoding): Promise<void> {
    const { store, stored } = this.around;
    const { hash } = encoded.place.segment;
    await store.putSegment(hash, await encoded.finish());
    this.say({ type: "stored", hash });
    stored(hash);
  }

  private async drop(encoded: Encoding): Promise<void> {
    await encoded.discard();
    this.encodings.delete(encoded);
  }

  private say(message: object): void {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  /** Tells the client what went wrong and ends the conversation. What comes of ending it is not told as well. */
  private fail(error: unknown): void {
    if (this.over) return;
    // As everywhere on this server, the words of an error that is not meant for anyone are kept back.
    this.say({ type: "failed", ...(error instanceof VsError ? { code: error.code, message: error.message } : { code: "internal", message: "internal error" }) });
    this.over = true;
    this.socket.close(1011, "failed");
    // The client's goodbye has to be read too.
    this.socket.resume();
    for (const each of this.encodings) void this.drop(each);
    this.current = null;
  }
}

/**
 * The server's end of the raw frames of one project: what `/api/export/raw`
 * is connected to. One client at a time.
 */
export class RawPipe {
  /** The length of a message, in bytes: there are no others than frames, and all are of one size. */
  readonly longest: number;
  private readonly around: Surroundings;
  private readonly conversations = new Set<Conversation>();
  /** The client whose turn it is. */
  private talking: WebSocket | null = null;
  private closed = false;

  constructor(store: ExportStore, tc: Toolchain, encoder: RawEncoder, timeline: Timeline, stored: (hash: string) => void) {
    const frameBytes = frameSize(timeline);
    this.longest = HEADER_BYTES + frameBytes;
    this.around = { store, tc, encoder, frameBytes, stored };
  }

  connect(socket: WebSocket): void {
    // A client's faults are its own. The end of the connection is heard as its close.
    socket.on("error", () => undefined);
    if (this.closed) return socket.close(1001, "the server is closing");
    if (this.talking !== null) return socket.close(1013, "another page is sending frames");
    this.talking = socket;
    const conversation = new Conversation(this.around, socket);
    this.conversations.add(conversation);
    socket.once("close", () => {
      this.talking = null;
      void conversation.ended().then(() => this.conversations.delete(conversation));
    });
  }

  /** Kills every FFmpeg and resolves when nothing of theirs is left. What is already in the cache stays. */
  async close(): Promise<void> {
    this.closed = true;
    await Promise.all([...this.conversations].map((each) => each.stop()));
  }
}
