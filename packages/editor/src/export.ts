import { encoderProblem, sizeProblem, type ExportJob, type FromWorker, type Player, type ToWorker } from "@videoscript/engine";
import { videoSize, type ExportSettings, type Segment, type Timeline } from "@videoscript/lang";

/**
 * Exporting from a page: the steps between the server, which keeps and joins
 * the segments, and the engine's Worker, which draws and encodes them.
 *
 * This is the interface the editor's export button and the headless render
 * share. An export goes
 *
 *   begin      the server takes the project as it is now and says which
 *              segments it does not have
 *   drawing    the Worker draws those, and each goes to the server as it comes
 *   joining    the server joins them all, with the music, into the file
 *
 * What is drawn is the timeline the server answered with, never the page's own
 * copy, which may be of another save. The preview goes on beside it.
 *
 * Every segment that has reached the server stays there. So an export that
 * failed or was called off is not lost: the next one draws the rest.
 *
 * In the mode "raw" the browser's encoder has no part in it: the frames go to
 * the server as they were drawn, over a socket (packages/media/src/rawpipe.ts
 * has the conversation), and FFmpeg encodes them there. Only a server that was
 * started for that takes any.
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
  /** The part of the piece that is wanted, from a frame up to another; all of it when left out. */
  from?: number;
  to?: number;
  /** A half gives a draft: half as wide and high, with less motion blur. */
  scale?: ExportSettings["scale"];
  /** Who encodes: the browser ("encode", when left out), or FFmpeg at the server's end ("raw"). */
  mode?: ExportJob["mode"];
  onProgress?(progress: ExportProgress): void;
  /** Aborting it calls the export off: the promise rejects with an error named "AbortError". */
  signal?: AbortSignal;
}

/** What the server takes when it is not told a bitrate. Whether a piece can be encoded depends on it only at the edges. */
const USUAL_BITRATE = 12_000_000;

/** How many times an export is begun, when segments turn out to be missing at the end, before it is given up. */
const ATTEMPTS = 3;

const NO_RAW = "This server takes no raw frames: only vs render --raw starts one that does.";
const NO_SERVER = "The Videoscript server does not answer. Start it again with vs serve, open its page and export again: what has been drawn so far is kept.";

/** The answer to `POST /api/export/begin`. */
interface Begun {
  jobId: string;
  bitrate: number;
  scale: ExportSettings["scale"];
  timeline: Timeline;
  all: Segment[];
  missing: Segment[];
}

/** The answer to `POST /api/export/finish`. */
interface Finished {
  output: string;
  frames: number;
  seconds: number;
}

/** The server said no. */
class Refused extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }

  /** Whether beginning again can help: segments are missing after all, or the server has forgotten the export (it was started again). */
  get again(): boolean {
    return this.code === "X101" || (this.code === "X103" && this.status === 404);
  }
}

/** The browser's encoder failed, or cannot do the piece. The mode "raw" does without it. */
class EncoderFailure extends Error {}

/** What is known of a failed export: its words, the code the server gave it if it was the server that refused, and whether the browser's encoder is to blame. */
export interface ExportFailure {
  message: string;
  code: string | null;
  encoder: boolean;
}

/** Sorts what `exportProject` and `drawProject` reject with. */
export function exportFailure(err: unknown): ExportFailure {
  return {
    message: err instanceof Error ? err.message : String(err),
    code: err instanceof Refused && err.code !== "" ? err.code : null,
    encoder: err instanceof EncoderFailure,
  };
}

const calledOff = (why: string): DOMException => new DOMException(`the export was called off: ${why}`, "AbortError");

/** Sends a request to the server and returns the JSON it answers with. An abort rejects with the signal's reason. */
async function ask<T>(method: string, path: string, body: string | ArrayBuffer, signal: AbortSignal): Promise<T> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(path, { method, body, signal, headers: { "Content-Type": typeof body === "string" ? "application/json" : "video/mp4" } });
    text = await response.text();
  } catch {
    signal.throwIfAborted();
    throw new Error(NO_SERVER);
  }
  let answer: unknown;
  try {
    answer = JSON.parse(text);
  } catch {
    answer = null;
  }
  if (response.ok && typeof answer === "object" && answer !== null) return answer as T;
  const { code, message } = (answer ?? {}) as { code?: unknown; message?: unknown };
  throw new Refused(response.status, typeof code === "string" ? code : "", typeof message === "string" ? message : `The server refused the export (status ${response.status}). Reload the page and export again.`);
}

/** Counts the jobs given to Workers: each has a number of its own. */
let jobs = 0;

/** What the Worker hands over: a segment it has encoded, or a frame as it was drawn. */
type HandedOver = Extract<FromWorker, { t: "exportSegment" | "exportRaw" }>;

/**
 * Has the Worker draw segments, and gives what it hands over to `take`, piece
 * by piece as it comes. Resolves when all of it has been taken. Whatever else
 * ends it (the Worker fails, `take` does, the signal aborts) ends the Worker's
 * part too.
 */
function draw(worker: Worker, begun: Begun, mode: ExportJob["mode"], signal: AbortSignal, take: (piece: HandedOver) => Promise<void>, drawn: (share: number) => void): Promise<void> {
  const job = ++jobs;
  const post = (message: ToWorker): void => worker.postMessage(message);
  return new Promise<void>((resolve, reject) => {
    let taking = 0;
    let handedOver = false;
    let over = false;
    const end = (error?: unknown): void => {
      // Once: calling off a second time could hit the export after this one.
      if (over) return;
      over = true;
      worker.removeEventListener("message", onMessage);
      worker.removeEventListener("error", onError);
      worker.removeEventListener("messageerror", onUnreadable);
      signal.removeEventListener("abort", onAbort);
      if (error === undefined) return resolve();
      post({ t: "cancelExport" });
      reject(error);
    };
    const onAbort = (): void => end(signal.reason);
    const onError = (event: Event): void => end(new Error(`The engine stopped working${(event as ErrorEvent).message ? ` (${(event as ErrorEvent).message})` : ""}. Reload the page and export again.`));
    const onUnreadable = (): void => end(new Error("A message from the engine could not be read. Reload the page and export again."));
    const onMessage = (event: Event): void => {
      const message = (event as MessageEvent<FromWorker>).data;
      // Everything else the Worker says is the preview's, or of an export that is over.
      if (!("job" in message) || message.job !== job) return;
      switch (message.t) {
        case "exportProgress":
          drawn(message.done / message.total);
          break;
        case "exportSegment":
        case "exportRaw":
          taking++;
          take(message).then(() => {
            if (over) return;
            taking--;
            // It may draw another now.
            post({ t: "exportTaken", job });
            if (handedOver && taking === 0) end();
          }).catch(end);
          break;
        case "exportDone":
          handedOver = true;
          if (taking === 0) end();
          break;
        case "exportFailed":
          end(message.encoder ? new EncoderFailure(message.message) : new Error(message.message));
          break;
        default:
          break;
      }
    };
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    worker.addEventListener("messageerror", onUnreadable);
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) return onAbort();
    post({ t: "export", job: { id: job, timeline: begun.timeline, segments: begun.missing, bitrate: begun.bitrate, scale: begun.scale, mode } });
  });
}

/** One that waits for an answer from the other end of the socket. */
interface Waiting {
  resolve(): void;
  reject(reason: unknown): void;
}

/** The way of raw frames to the server. Whatever ends it early rejects everything that still waits, and whatever is asked of it after. */
class FrameSocket {
  /** The frames that have been sent and not been answered, by number. */
  private readonly unanswered = new Map<number, Waiting>();
  /** The segments the server has said are in the cache. */
  private stored = 0;
  /** Who waits for that many of them. */
  private goal: (Waiting & { count: number }) | null = null;
  private failure: { reason: unknown } | null = null;

  private constructor(private readonly socket: WebSocket, private readonly signal: AbortSignal, private readonly onStored: (hash: string) => void) {
    socket.addEventListener("message", (event) => this.hear(event.data));
    socket.addEventListener("close", () => this.fail(new Error(NO_SERVER)));
    signal.addEventListener("abort", this.onAbort, { once: true });
  }

  /** Opens the socket. `onStored` is told of every segment that has reached the cache. */
  static open(signal: AbortSignal, onStored: (hash: string) => void): Promise<FrameSocket> {
    return new Promise((resolve, reject) => {
      signal.throwIfAborted();
      const socket = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/export/raw`);
      const frames = new FrameSocket(socket, signal, onStored);
      socket.addEventListener("open", () => resolve(frames), { once: true });
      // Why it could not be opened a page is not told. After it has been open, this comes too late to matter.
      socket.addEventListener("close", () => reject(signal.aborted ? signal.reason : new Error(NO_RAW)), { once: true });
    });
  }

  /**
   * Sends a frame, and resolves when the server has it off its hands.
   *
   * It goes as a Blob and not as the buffer it is. A browser that is driven
   * from outside, as the one of `vs render` is, tells whoever drives it of
   * every message on a socket, with a copy of the bytes spelt out as text;
   * what is in a Blob it does not look into. Measured with frames of
   * 1080x1920, that is 65 frames a second in place of 29.
   */
  send(hash: string, frame: number, data: ArrayBuffer): Promise<void> {
    if (this.failure !== null) return Promise.reject(this.failure.reason);
    const header = new DataView(new ArrayBuffer(36));
    for (let i = 0; i < 32; i++) header.setUint8(i, Number.parseInt(hash.slice(i * 2, i * 2 + 2), 16));
    header.setUint32(32, frame, true);
    this.socket.send(new Blob([header, data]));
    return new Promise((resolve, reject) => this.unanswered.set(frame, { resolve, reject }));
  }

  /** Resolves when `count` segments are in the cache. */
  storing(count: number): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.failure !== null) return reject(this.failure.reason);
      this.goal = { count, resolve, reject };
      this.reached();
    });
  }

  close(): void {
    this.signal.removeEventListener("abort", this.onAbort);
    this.fail(new Error("the socket was closed"));
    this.socket.close();
  }

  private readonly onAbort = (): void => {
    this.fail(this.signal.reason);
    this.socket.close();
  };

  private hear(data: unknown): void {
    const message = JSON.parse(String(data)) as { type: string; frame?: number; hash?: string; code?: string; message?: string };
    if (message.type === "taken") {
      this.unanswered.get(message.frame!)?.resolve();
      this.unanswered.delete(message.frame!);
    } else if (message.type === "stored") {
      this.stored++;
      this.onStored(message.hash!);
      this.reached();
    } else if (message.type === "failed") this.fail(new Refused(0, message.code ?? "", message.message ?? "The server could not encode the frames."));
  }

  private reached(): void {
    if (this.goal !== null && this.stored >= this.goal.count) this.goal.resolve();
  }

  private fail(reason: unknown): void {
    if (this.failure !== null) return;
    this.failure = { reason };
    for (const { reject } of this.unanswered.values()) reject(reason);
    this.unanswered.clear();
    this.goal?.reject(reason);
  }
}

/** The same as `draw` for the mode "raw": the frames go over a socket, and it is over when what became of them is in the cache. */
async function drawRaw(worker: Worker, begun: Begun, signal: AbortSignal, stored: (hash: string) => void, drawn: (share: number) => void): Promise<void> {
  const hashes = new Map(begun.missing.map(({ index, hash }) => [index, hash]));
  const frames = await FrameSocket.open(signal, stored);
  try {
    await draw(worker, begun, "raw", signal, async (piece) => {
      if (piece.t === "exportRaw") await frames.send(hashes.get(piece.index)!, piece.frame, piece.data);
    }, drawn);
    await frames.storing(begun.missing.length);
  } finally {
    frames.close();
  }
}

/** Tells the caller how the export is getting on. What it says never goes backwards, whatever has to be done over. */
class Teller {
  private readonly now: ExportProgress = { phase: "starting", done: 0, total: 0, reused: 0, fraction: 0 };

  constructor(private readonly listener: ((progress: ExportProgress) => void) | undefined) {}

  get done(): number {
    return this.now.done;
  }

  tell(change: Partial<ExportProgress>): void {
    const { fraction } = this.now;
    Object.assign(this.now, change);
    this.now.fraction = Math.max(fraction, this.now.fraction);
    try {
      this.listener?.({ ...this.now });
    } catch (err) {
      // The listener's own failure is the page's to hear of, and nothing to stop an export for.
      setTimeout(() => {
        throw err;
      }, 0);
    }
  }
}

/** What one export has to go by, over all its attempts. */
interface Work {
  player: Player;
  /** What the server is asked for. */
  wanted: Pick<ExportOptions, "bitrate" | "from" | "to" | "scale">;
  mode: ExportJob["mode"];
  teller: Teller;
  signal: AbortSignal;
  /** The segments drawn in this export so far. */
  rendered: Set<string>;
}

/** Why a piece cannot be exported in this mode; null when it can. Asked before anything is drawn. */
async function obstacle(mode: ExportJob["mode"], { timeline, bitrate, scale }: Begun): Promise<Error | null> {
  // A size that no video can have is the piece's fault, and the same for every encoder.
  const size = sizeProblem(timeline);
  if (size !== null) return new Error(size);
  const problem = mode === "raw" ? null : await encoderProblem({ ...videoSize(timeline, scale), fps: timeline.fps }, bitrate);
  return problem === null ? null : new EncoderFailure(problem);
}

/** Begins an export and draws what it lacks. `reused` are the segments that were there before all of this. */
async function drawMissing({ player, wanted, mode, teller, signal, rendered }: Work): Promise<{ begun: Begun; reused: number }> {
  signal.throwIfAborted();
  const begun = await ask<Begun>("POST", "/api/export/begin", JSON.stringify(wanted), signal);
  const { all, missing } = begun;
  const lacking = new Set(missing.map((segment) => segment.hash));
  const reused = all.filter(({ hash }) => !rendered.has(hash) && !lacking.has(hash)).length;
  if (missing.length === 0) return { begun, reused };
  const problem = await obstacle(mode, begun);
  signal.throwIfAborted();
  if (problem !== null) throw problem;
  const before = teller.done;
  const total = before + missing.length;
  teller.tell({ phase: "drawing", total, reused });
  const stored = (hash: string): void => {
    rendered.add(hash);
    teller.tell({ done: teller.done + 1 });
  };
  const drawn = (share: number): void => teller.tell({ fraction: (before + share * missing.length) / total });
  if (mode === "raw") await drawRaw(player.worker, begun, signal, stored, drawn);
  else {
    await draw(player.worker, begun, mode, signal, async (piece) => {
      if (piece.t !== "exportSegment") return;
      await ask("PUT", `/api/export/segment/${piece.hash}`, piece.data, signal);
      stored(piece.hash);
    }, drawn);
  }
  return { begun, reused };
}

async function run(work: Work): Promise<ExportResult> {
  const { player, teller, signal } = work;
  teller.tell({});
  // A Worker that cannot draw says so here, and why.
  await player.ready();
  for (let attempt = 1; ; attempt++) {
    const { begun, reused } = await drawMissing(work);
    teller.tell({ phase: "joining", reused, fraction: 1 });
    try {
      const { output, frames, seconds } = await ask<Finished>("POST", "/api/export/finish", JSON.stringify({ jobId: begun.jobId }), signal);
      return { output, frames, seconds, rendered: begun.all.length - reused, reused };
    } catch (err) {
      if (!(err instanceof Refused) || !err.again || attempt === ATTEMPTS) throw err;
    }
  }
}

/** The players with an export under way. */
const busy = new WeakSet<Player>();

/**
 * Why this browser cannot export a piece of this size and rate, in words for
 * the user; null when it can.
 */
export function exportProblem(piece: { width: number; height: number; fps: number }): Promise<string | null> {
  return encoderProblem(piece, USUAL_BITRATE);
}

/**
 * Exports the project the server has open. Rejects with words for the user when it fails.
 *
 * It always settles: aborting the signal, or disposing of the player, rejects
 * it at once with an error named "AbortError". One export at a time: a second
 * for the same player is refused while the first is under way.
 */
export function exportProject(player: Player, options: ExportOptions = {}): Promise<ExportResult> {
  return alone(player, options, run);
}

/**
 * The export without its last step: draws the segments the server does not
 * have, and leaves the joining to whoever wants the file. It is for the page
 * `vs render` drives. The command joins them itself, because the file may go
 * anywhere on the disk then, and a page has no say in that. Otherwise it is
 * as `exportProject`.
 */
export function drawProject(player: Player, options: ExportOptions = {}): Promise<{ rendered: number; reused: number }> {
  return alone(player, options, async (work) => {
    work.teller.tell({});
    await player.ready();
    const { begun, reused } = await drawMissing(work);
    return { rendered: begun.all.length - reused, reused };
  });
}

/** Does the work of an export for a player that has no other under way, and ends it when it is called off. */
async function alone<T>(player: Player, options: ExportOptions, task: (work: Work) => Promise<T>): Promise<T> {
  if (options.signal?.aborted) throw calledOff("it was no longer wanted");
  if (player.gone.aborted) throw calledOff("the player has been disposed of");
  if (busy.has(player)) throw new Error("An export is already under way. Wait for it to end, or stop it first.");
  busy.add(player);
  const stop = new AbortController();
  const onAbort = (): void => stop.abort(calledOff("it was no longer wanted"));
  const onGone = (): void => stop.abort(calledOff("the player was disposed of"));
  options.signal?.addEventListener("abort", onAbort, { once: true });
  player.gone.addEventListener("abort", onGone, { once: true });
  // Whatever the work is waiting for, the caller is told of an abort now.
  const aborted = new Promise<never>((_, reject) => stop.signal.addEventListener("abort", () => reject(stop.signal.reason), { once: true }));
  try {
    const { bitrate, from, to, scale } = options;
    const work: Work = { player, wanted: { bitrate, from, to, scale }, mode: options.mode ?? "encode", teller: new Teller(options.onProgress), signal: stop.signal, rendered: new Set() };
    return await Promise.race([task(work), aborted]);
  } finally {
    options.signal?.removeEventListener("abort", onAbort);
    player.gone.removeEventListener("abort", onGone);
    busy.delete(player);
  }
}
