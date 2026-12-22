/**
 * `vs render`: a project's video as an MP4 file, with nobody at an editor.
 *
 * A server is started for the project, with no watcher and on a port of its
 * own. The segments that are not in the cache are drawn by a page of the
 * editor's (`export.html?auto=1`), opened without a window in a browser of its
 * own, and handed to the server as they come. When they are all there the
 * browser is closed and the server's `ExportStore` joins them, here in Node: the
 * file may go anywhere the person at the command line says, and a page never
 * has a say in that. With nothing to draw, no browser is started.
 *
 * The segments are those of the editor's own export, under the same names, so
 * what either has drawn the other does not draw again.
 *
 * Who encodes. The browser does, in the mode "encode". When its encoder cannot
 * do the piece, or breaks down, and nobody has asked for that mode by name, the
 * piece is rendered in the mode "raw" instead: the page sends its frames as
 * they are and FFmpeg encodes them (rawpipe.ts). That is told, with the reason,
 * and never done in silence: all segments have to be drawn anew for it,
 * because the two kinds cannot be joined and are kept apart in the cache.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import { videoSize, type ExportSettings } from "@videoscript/lang";
import type { Page } from "playwright-core";
import { inSeconds, openPage, pageDone, type OpenOptions } from "./browser.js";
import { ExportStore, MIN_BITRATE, type Part } from "./export.js";
import { assetFolders } from "./folders.js";
import { chooseRawEncoder, rawEngine, type RawEncoder } from "./rawpipe.js";
import { startServer } from "./server.js";
import { Session, compiled } from "./session.js";
import { VsError, type Toolchain } from "./toolchain.js";

/** How a render is getting on. Each is told as it comes, and "drawn" many times. */
export type RenderProgress =
  /** The page is about to draw: `segments` of the `total`, `frames` in all, with this GPU. */
  | { phase: "drawing"; segments: number; total: number; frames: number; renderer: string }
  /** So many of those frames are drawn. */
  | { phase: "drawn"; frames: number; of: number }
  /** All `total` segments are there and are being made into the file. */
  | { phase: "joining"; total: number }
  /** The browser's encoder is of no use, for this reason, and FFmpeg is to encode instead. All of it begins again. */
  | { phase: "fallback"; reason: string };

export interface RenderOptions extends OpenOptions {
  /** The file, whose name ends in `.mp4`; its folders are made. When left out, `.videoscript/out/<project name>.mp4` beside the script, with the frames of a part and the word "draft" in the name. */
  out?: string;
  /** Draw even when the browser does it with the CPU, which takes many times as long. */
  allowSoftware?: boolean;
  /** Who encodes: the browser ("encode") or FFmpeg ("raw"). When left out the browser does, and FFmpeg if the browser cannot. */
  mode?: "encode" | "raw";
  /** The part of the piece that is wanted, from a frame up to another. All of it when left out. */
  from?: number;
  to?: number;
  /** Make it half as wide and high, with less motion blur: quicker, and to look at only. */
  draft?: boolean;
  /** Bits per second. The session's own when left out, which is the editor's too; a quarter of that for a draft. */
  bitrate?: number;
  /** Aborting it stops the browser, FFmpeg and the server. The call then rejects with the signal's reason, and what was stored stays. */
  signal?: AbortSignal;
  onProgress?(progress: RenderProgress): void;
  /** How long the page may go without drawing anything. Two minutes when left out, which even a CPU does not need for a frame. */
  stallMs?: number;
  /** The folder of the editor's built files, when it is not where the command looks for it. */
  editorDir?: string;
}

export interface RenderResult {
  /** The file, in full. */
  output: string;
  frames: number;
  /** How long the video is. */
  seconds: number;
  /** How large its picture is: half as large as the piece's, for a draft. */
  width: number;
  height: number;
  /** The GPU that drew, by its name; empty when nothing had to be drawn. */
  renderer: string;
  /** How many segments were drawn, and how many were in the cache. */
  rendered: number;
  reused: number;
  /** Who encoded, and in the mode "raw" with what. */
  mode: "encode" | "raw";
  encoder: RawEncoder | null;
}

const FAILED = "the video could not be rendered";
const STALL_MS = 2 * 60_000;
/** The page is looked at this often. */
const LOOK_MS = 200;
/** How many times what is missing is drawn, when segments turn out to be unusable at the end, before it is given up. */
const ATTEMPTS = 3;

/** What `ExportStore.begin` is asked for. */
function wantedOf(session: Session, { from, to, draft, bitrate }: RenderOptions): { bitrate: number; part: Part & { scale: ExportSettings["scale"] } } {
  const usual = session.settings.bitrate;
  return { bitrate: bitrate ?? (draft === true ? Math.max(MIN_BITRATE, Math.round(usual / 4)) : usual), part: { from, to, scale: draft === true ? 0.5 : session.settings.scale } };
}

/** What the page says of itself, in `window.vsRender` (packages/editor/src/export-runner.ts). */
interface PageState {
  gpu: { renderer: string; software: boolean } | null;
  /** Whether it has begun to draw: it can, and something is missing. */
  drawing: boolean;
  fraction: number;
  failure: { message: string; code: string | null; encoder: boolean } | null;
}

/** The browser's encoder cannot do the piece, or has failed: the one failure there is another way for. */
class EncoderFailure extends VsError {
  constructor(readonly reason: string) {
    super("X204", `${FAILED}: ${reason}`);
  }
}

/**
 * What the page says when it is the piece that has to be changed: no second
 * try and no other encoder would help. The page passes on the engine's words
 * and no more than that, so the words are what it is told by here (they are in
 * `packages/engine/src/exporter.ts`). A render that fails for another reason
 * is not the script's fault.
 */
const OF_THE_PIECE = /^The image .* cannot be decoded by this browser\b|^This GPU cannot draw a picture of /s;

/** What the page says now; null when it says nothing, or is gone. */
const stateOf = (page: Page): Promise<PageState | null> =>
  page.evaluate(() => (window as unknown as { vsRender?: PageState }).vsRender ?? null).catch(() => null);

/** The page's failure as an error: with the code the server gave it, if it was the server that refused. */
function failureOf({ message, code, encoder }: NonNullable<PageState["failure"]>): VsError {
  if (encoder) return new EncoderFailure(message);
  if (OF_THE_PIECE.test(message)) return new VsError("X206", `the piece cannot be rendered: ${message}`);
  // Such words begin with their code, as every message of this package does.
  if (code !== null && /^X\d{3}$/.test(code)) return new VsError(code, message.replace(`${code} `, ""));
  return new VsError("X204", `${FAILED}: ${message}`);
}

/**
 * Waits until the page has drawn everything, for as long as it gets on.
 * `look` is given what it says of itself whenever that has changed.
 */
async function drawn(page: Page, look: (state: PageState) => void, stallMs: number, signal: AbortSignal | undefined): Promise<void> {
  const stop = new AbortController();
  /** How long nothing has changed. It is counted in looks and not read off a clock, so that a machine that slept is not taken for a page that hangs. */
  let quiet = 0;
  let last = "";
  let looking = false;
  const watched = new Promise<never>((_, reject) => {
    const timer = setInterval(() => {
      quiet += LOOK_MS;
      if (quiet >= stallMs) reject(new VsError("X204", `${FAILED}: the page that draws it got nowhere for ${inSeconds(stallMs)}`));
      if (looking) return;
      looking = true;
      void stateOf(page).then((state) => {
        looking = false;
        const now = JSON.stringify(state);
        if (state === null || now === last || stop.signal.aborted) return;
        last = now;
        quiet = 0;
        look(state);
      });
    }, LOOK_MS);
    const onAbort = () => reject(signal!.reason);
    signal?.addEventListener("abort", onAbort, { once: true });
    stop.signal.addEventListener("abort", () => {
      clearInterval(timer);
      signal?.removeEventListener("abort", onAbort);
    });
    if (signal?.aborted) onAbort();
  });
  const done = pageDone(page, FAILED, 0);
  // When the other ends it, this one fails after the race is over.
  done.catch(() => undefined);
  try {
    await Promise.race([done, watched]);
  } finally {
    stop.abort();
  }
}

/** Renders a project one way, in the names of the session it is given. */
async function renderAs(session: Session, encoder: RawEncoder | null, opts: RenderOptions): Promise<RenderResult> {
  const { signal, onProgress } = opts;
  const { fontsDir, editorDir } = { ...assetFolders(), ...(opts.editorDir === undefined ? {} : { editorDir: opts.editorDir }) };
  const { bitrate, part } = wantedOf(session, opts);
  const size = videoSize(compiled(session), part.scale);
  const mode = encoder === null ? "encode" : "raw";

  // Any free port: the one of `vs serve` may be in use, by the same project.
  const server = await startServer({ session, port: 0, watch: false, editorDir, fontsDir, render: encoder === null ? {} : { raw: encoder } });
  const stop = () => void server.close();
  signal?.addEventListener("abort", stop, { once: true });
  try {
    /** The segments that were not there when they were wanted, over all attempts. */
    const lacking = new Set<string>();
    let renderer = "";
    for (let attempt = 1; ; attempt++) {
      signal?.throwIfAborted();
      const { jobId, all, missing } = server.exports.begin(bitrate, part);
      if (missing.length > 0) {
        for (const { hash } of missing) lacking.add(hash);
        if (!existsSync(join(editorDir, "export.html"))) {
          throw new VsError("X204", `${FAILED}: the page that draws it is not built (in the repository, "npm run build" builds it)`);
        }
        const frames = missing.reduce((sum, { start, end }) => sum + end - start, 0);
        const asked = new URLSearchParams({ auto: "1", mode, bitrate: String(bitrate), scale: String(part.scale) });
        if (part.from !== undefined) asked.set("from", String(part.from));
        if (part.to !== undefined) asked.set("to", String(part.to));
        if (opts.allowSoftware === true) asked.set("software", "1");
        const address = `${server.url}/export.html?${asked}`;
        const { page, close } = await openPage(session.toolchain, address, opts);
        try {
          let begun = false;
          const look = ({ gpu, drawing, fraction }: PageState): void => {
            if (gpu === null || !drawing) return;
            renderer = gpu.renderer;
            if (!begun) onProgress?.({ phase: "drawing", segments: missing.length, total: all.length, frames, renderer });
            begun = true;
            if (fraction > 0) onProgress?.({ phase: "drawn", frames: Math.round(fraction * frames), of: frames });
          };
          try {
            await drawn(page, look, opts.stallMs ?? STALL_MS, signal);
          } catch (error) {
            signal?.throwIfAborted();
            const failure = (await stateOf(page))?.failure ?? null;
            throw failure === null ? error : failureOf(failure);
          }
          // A short piece is drawn between two looks.
          const last = await stateOf(page);
          if (last !== null) look(last);
        } finally {
          await close();
        }
      }
      onProgress?.({ phase: "joining", total: all.length });
      try {
        const { output, frames, seconds } = await server.exports.finish(jobId, opts.out);
        return { output, frames, seconds, ...size, renderer, rendered: lacking.size, reused: all.length - lacking.size, mode, encoder };
      } catch (error) {
        // Segments of the cache that are no good have been taken out of it. The next attempt draws them.
        if (!(error instanceof VsError) || error.code !== "X101" || attempt === ATTEMPTS) throw error;
      }
    }
  } catch (error) {
    // Whatever broke because it was all being stopped is not what went wrong.
    signal?.throwIfAborted();
    throw error;
  } finally {
    signal?.removeEventListener("abort", stop);
    await server.close();
  }
}

/**
 * Renders an open project. The session is one for the browser's encoder, with
 * `{ engine: ENGINE_VERSION }`; for the mode "raw" another is opened for the
 * same file, in whose names FFmpeg's segments are kept.
 *
 * An output that is there is replaced by a whole new one, or stays as it is.
 *
 * @throws VsError `X006` when the file has errors, `X103` when it has no
 *   scenes and `X104` when there is no such part of it, all before a browser is
 *   started; `X003` when the output cannot be
 *   written; `X201` when there is no GPU to draw with, `X202` when the browser
 *   is not installed, `X203` when it fails, `X204` when the page does, `X206`
 *   when something in the piece cannot be drawn into a video, `X205`
 *   when FFmpeg does.
 * @throws the signal's reason when it was aborted. By then the browser, FFmpeg
 *   and the server are gone, and so is every temporary file.
 */
export async function renderProject(session: Session, opts: RenderOptions = {}): Promise<RenderResult> {
  opts.signal?.throwIfAborted();
  const { toolchain, settings, entry } = session;
  const timeline = compiled(session);
  const { bitrate, part } = wantedOf(session, opts);
  // Asked before anything is started: whether there is something to render, and whether it can be put where it is to go.
  const store = new ExportStore(session, toolchain);
  await store.checkOutput(store.begin(bitrate, part).jobId, opts.out);
  if (opts.mode !== "raw") {
    try {
      return await renderAs(session, null, opts);
    } catch (error) {
      if (opts.mode === "encode" || !(error instanceof EncoderFailure)) throw error;
      opts.onProgress?.({ phase: "fallback", reason: error.reason });
    }
  }
  const encoder = await chooseRawEncoder(toolchain, { ...videoSize(timeline, part.scale), fps: timeline.fps }, bitrate, opts.signal);
  const raw = await Session.open(entry, toolchain, { ...settings, engine: rawEngine(encoder) });
  // It has been read again, and may have been saved meanwhile.
  compiled(raw);
  return renderAs(raw, encoder, opts);
}

/** Opens a project and renders it: `renderProject` for a `.vs` file. */
export async function renderFile(entry: string, tc: Toolchain, opts: RenderOptions = {}): Promise<RenderResult> {
  opts.signal?.throwIfAborted();
  return renderProject(await Session.open(entry, tc, { engine: ENGINE_VERSION }), opts);
}
