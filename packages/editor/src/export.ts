import { encoderProblem, type FromWorker, type Player, type ToWorker } from "@videoscript/engine";
import type { Segment, Timeline } from "@videoscript/lang";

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

/** What the server takes when it is not told a bitrate. Whether a piece can be encoded depends on it only at the edges. */
const USUAL_BITRATE = 12_000_000;

/** How many times an export is begun, when segments turn out to be missing at the end, before it is given up. */
const ATTEMPTS = 3;

const NO_SERVER = "The Videoscript server does not answer. Start it again with vs serve, open its page and export again: what has been drawn so far is kept.";

/** The answer to `POST /api/export/begin`. */
interface Begun {
  jobId: string;
  bitrate: number;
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

/**
 * Has the Worker draw segments, and gives each to `take` as it comes. Resolves
 * when all of them have been taken. Whatever else ends it (the Worker fails,
 * `take` does, the signal aborts) ends the Worker's part too.
 */
function draw(worker: Worker, begun: Begun, signal: AbortSignal, take: (hash: string, data: ArrayBuffer) => Promise<void>, drawn: (share: number) => void): Promise<void> {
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
          taking++;
          take(message.hash, message.data).then(() => {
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
          end(new Error(message.message));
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
    post({ t: "export", job: { id: job, timeline: begun.timeline, segments: begun.missing, bitrate: begun.bitrate, mode: "encode" } });
  });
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

async function run(player: Player, bitrate: number | undefined, teller: Teller, signal: AbortSignal): Promise<ExportResult> {
  teller.tell({});
  // A Worker that cannot draw says so here, and why.
  await player.ready();
  /** The segments drawn in this export, over all its attempts. */
  const rendered = new Set<string>();
  for (let attempt = 1; ; attempt++) {
    signal.throwIfAborted();
    const begun = await ask<Begun>("POST", "/api/export/begin", JSON.stringify(bitrate === undefined ? {} : { bitrate }), signal);
    const { all, missing, timeline } = begun;
    const lacking = new Set(missing.map((segment) => segment.hash));
    /** The segments of the piece that were there before this export. */
    const reused = all.filter(({ hash }) => !rendered.has(hash) && !lacking.has(hash)).length;
    if (missing.length > 0) {
      const problem = await encoderProblem(timeline, begun.bitrate);
      signal.throwIfAborted();
      if (problem !== null) throw new Error(problem);
      const before = teller.done;
      const total = before + missing.length;
      teller.tell({ phase: "drawing", total, reused });
      await draw(player.worker, begun, signal, async (hash, data) => {
        await ask("PUT", `/api/export/segment/${hash}`, data, signal);
        rendered.add(hash);
        teller.tell({ done: teller.done + 1 });
      }, (share) => teller.tell({ fraction: (before + share * missing.length) / total }));
    }
    teller.tell({ phase: "joining", reused, fraction: 1 });
    try {
      const { output, frames, seconds } = await ask<Finished>("POST", "/api/export/finish", JSON.stringify({ jobId: begun.jobId }), signal);
      return { output, frames, seconds, rendered: all.length - reused, reused };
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
export async function exportProject(player: Player, options: ExportOptions = {}): Promise<ExportResult> {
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
    return await Promise.race([run(player, options.bitrate, new Teller(options.onProgress), stop.signal), aborted]);
  } finally {
    options.signal?.removeEventListener("abort", onAbort);
    player.gone.removeEventListener("abort", onGone);
    busy.delete(player);
  }
}
