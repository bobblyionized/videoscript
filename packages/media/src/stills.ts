/**
 * Single frames of a piece as pictures, each as it will be in the video, with
 * nothing rendered for it, and the sheets of its storyboard: `vs frame`,
 * `vs board`, and what Claude's tools answer with.
 *
 * A picture needs the engine, the engine needs a browser, and a browser takes
 * seconds to start. So the browser stays open for a while after a picture has
 * been drawn, with a page in it (`stills.html`) that keeps the textures of the
 * piece, and the next picture takes a fraction of a second. Whoever makes a
 * `StillsPage` closes it at the end.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { boardPanels, scenesAt, tile, type Tiling, type Timeline } from "@videoscript/lang";
import type { Page } from "playwright-core";
import { inSeconds, openPage, pageDone, reason, type OpenOptions } from "./browser.js";
import { assetFolders } from "./folders.js";
import { startServer } from "./server.js";
import type { Session } from "./session.js";
import { shownTime } from "./times.js";
import { VsError } from "./toolchain.js";

export interface StillsOptions extends Omit<OpenOptions, "signal"> {
  /** How long the browser stays open after the last picture. A minute when left out. */
  keepMs?: number;
  /** How long one call may take, once the page is there. A minute and five seconds for each frame or panel when left out, which even a machine without a GPU does not need. */
  timeoutMs?: number;
  /** The folder of the editor's built files, when it is not where the command looks for it. */
  editorDir?: string;
}

export interface Picture {
  picture: Buffer;
  type: "image/png" | "image/jpeg";
}

/** Several frames on one picture: a PNG, or a JPEG when that would be more than a megabyte. */
export interface Sheet extends Picture {
  width: number;
  height: number;
  /** Where the frames are on it: in rows, the first one first. */
  plan: SheetPlan;
}

/** Rows and columns, the size of a frame, what is between them and the height of the strip over each with its time. */
export interface SheetPlan extends Tiling {
  gap: number;
  strip: number;
}

/** What the page has on `window` (packages/editor/src/stills-runner.ts). */
interface PageStills {
  frames(timeline: string | null, frames: number[], width: number | null): Promise<string[]>;
  sheet(timeline: string | null, frames: number[], captions: { left: string; right: string }[], plan: SheetPlan): Promise<{ type: Sheet["type"]; data: string }>;
  board(timeline: string | null, sheet: number): Promise<{ data: string; of: number }>;
}

/** Something to draw: what it is called in an error, and how many pictures go into it. */
interface Wanted {
  what: "the frames" | "the storyboard";
  pictures: number;
}

const KEEP_MS = 60_000;
const TIMEOUT_MS = 60_000;
const TIMEOUT_PER_PICTURE_MS = 5_000;

/** The longest side of a sheet: what is larger is made smaller before Claude sees it. */
export const SHEET_SIDE = 1568;
const GAP = 6;
const STRIP = 22;
/** The frames of a piece smaller than this are enlarged on a sheet, or there would be no room for what is written over them. */
const MIN_TILE = 200;
/** Where several share a sheet, the shorter side of a frame is at most this: all that matters is seen in it, and a sheet of a few frames costs whoever looks at it no more than one of many. */
const TILE_SIDE = 480;

/** How so many frames of a piece are laid out on a sheet. */
export function planSheet(frames: number, piece: { width: number; height: number }): SheetPlan {
  const most = frames > 1 ? Math.min(1, TILE_SIDE / Math.min(piece.width, piece.height)) : 1;
  return { ...tile(Math.max(1, frames), piece, { side: SHEET_SIDE, gap: GAP, strip: STRIP, largest: Math.max(most, MIN_TILE / piece.width) }), gap: GAP, strip: STRIP };
}

/** A browser with the page in it, and the server that the page comes from. */
interface Opened {
  page: Page;
  /** Rejects with `Gone` when the browser goes away by itself. */
  lost: Promise<never>;
  close(): Promise<void>;
}

/** The browser has gone away by itself. */
class Gone extends Error {}

/** Work that took too long. The page may be stuck: it is not asked again. */
class TooLong extends Error {}

/** What went wrong while something was drawn, as an error with a code. */
function told(error: unknown, what: Wanted["what"]): VsError {
  if (error instanceof VsError) return error;
  if (error instanceof Gone) return new VsError("X203", `${what} could not be drawn: the browser stopped before it was done`);
  return new VsError("X204", `${what} could not be drawn: ${reason(error).replace(/^[A-Za-z]*Error: /, "")}`);
}

/** What `work` comes to, unless it takes longer than that. */
async function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TooLong(`the page that draws it was not done after ${inSeconds(ms)}`)), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** What a frame on a sheet is called: on the left its number and its time, on the right its scene, or while that takes over from another one how it does. */
export function captionOf(timeline: Timeline, frame: number): { left: string; right: string } {
  const [scene, next] = scenesAt(timeline, frame);
  return { left: `${frame}f ${shownTime(timeline, frame)}`, right: next === undefined ? (scene?.name ?? "") : `${next.transition!.kind} to ${next.name}` };
}

/** What `work` comes to, unless the signal aborts first: then its reason, and nobody waits for the work any more. */
export function unless<T>(signal: AbortSignal, work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = (): void => reject(signal.reason as Error);
    if (signal.aborted) abort();
    signal.addEventListener("abort", abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

export class StillsPage {
  /** The page, while it is opened and as long as it is open. */
  private opened: Promise<Opened> | null = null;
  /** The piece that the page was last given, which need not be sent again. */
  private has: Timeline | null = null;
  /** The calls take turns: this is the last of them. */
  private tail: Promise<unknown> = Promise.resolve();
  /** The browsers that are being closed. */
  private readonly going = new Set<Promise<void>>();
  private waiting = 0;
  private rest: NodeJS.Timeout | undefined;
  private readonly ended = new AbortController();

  /** `session` is where the images of a piece come from. Nothing is opened before the first picture. */
  constructor(private readonly session: Session, private readonly opts: StillsOptions = {}) {}

  /**
   * Draws frames of a piece, as PNGs in the order asked for: as large as the
   * piece, or `width` pixels wide where that is less.
   *
   * @throws VsError `X202` when the browser is not installed, `X203` when it
   *   fails, `X204` when the page does.
   * @throws the signal's reason when it was aborted.
   */
  async frames(timeline: Timeline, frames: readonly number[], { width, signal }: { width?: number; signal?: AbortSignal } = {}): Promise<Buffer[]> {
    if (frames.length === 0) return [];
    const pictures = await this.ask(timeline, { what: "the frames", pictures: frames.length }, signal, (page, text) =>
      page.evaluate(([piece, wanted, wide]) => (window as unknown as { vsStills: PageStills }).vsStills.frames(piece, wanted, wide), [text, [...frames], width ?? null] as [string | null, number[], number | null]));
    return pictures.map((picture) => Buffer.from(picture, "base64"));
  }

  /** Draws frames side by side on one picture, each under its number, its time and its scene. Otherwise as `frames`. */
  async sheet(timeline: Timeline, frames: readonly number[], { signal }: { signal?: AbortSignal } = {}): Promise<Sheet> {
    const plan = planSheet(frames.length, timeline);
    const captions = frames.map((frame) => captionOf(timeline, frame));
    const { type, data } = await this.ask(timeline, { what: "the frames", pictures: frames.length }, signal, (page, text) =>
      page.evaluate(([piece, wanted, said, where]) => (window as unknown as { vsStills: PageStills }).vsStills.sheet(piece, wanted, said, where), [text, [...frames], captions, plan] as [string | null, number[], typeof captions, SheetPlan]));
    return { picture: Buffer.from(data, "base64"), type, width: GAP + plan.columns * (plan.width + GAP), height: GAP + plan.rows * (STRIP + plan.height + GAP), plan };
  }

  /** Draws the storyboard of a piece: its sheets as PNGs, in their order, and none when it has no panels. Otherwise as `frames`. */
  async board(timeline: Timeline, { signal }: { signal?: AbortSignal } = {}): Promise<Buffer[]> {
    const panels = boardPanels(timeline).length;
    if (panels === 0) return [];
    return this.ask(timeline, { what: "the storyboard", pictures: panels }, signal, async (page, text, stop) => {
      const sheets: Buffer[] = [];
      // One at a time: the pictures of a long piece are too many to have at once, and whoever calls it off waits for nobody.
      for (let sheet = 1, last = 1; sheet <= last; sheet++) {
        stop.throwIfAborted();
        const { data, of } = await page.evaluate(([piece, number]) => (window as unknown as { vsStills: PageStills }).vsStills.board(piece, number), [sheet === 1 ? text : null, sheet] as [string | null, number]);
        sheets.push(Buffer.from(data, "base64"));
        last = of;
      }
      return sheets;
    });
  }

  /** Ends what is under way and closes the browser. Nothing can be drawn after that. Safe to call twice. */
  async close(): Promise<void> {
    this.ended.abort(new Error("the page that draws the pictures was closed"));
    clearTimeout(this.rest);
    await this.tail;
    this.shut();
    await Promise.all(this.going);
  }

  /** Has the page do something when its turn has come: open, and with the piece in it. */
  private ask<T>(timeline: Timeline, { what, pictures }: Wanted, signal: AbortSignal | undefined, work: (page: Page, text: string | null, stop: AbortSignal) => Promise<T>): Promise<T> {
    const stop = signal === undefined ? this.ended.signal : AbortSignal.any([signal, this.ended.signal]);
    clearTimeout(this.rest);
    this.waiting++;
    const turn = this.tail.then(async () => {
      for (;;) {
        stop.throwIfAborted();
        const kept = this.opened !== null;
        try {
          const { page, lost } = await unless(stop, (this.opened ??= this.open(what)));
          const text = timeline === this.has ? null : JSON.stringify(timeline);
          // Until it has answered, nobody knows which piece it has.
          this.has = null;
          const time = this.opts.timeoutMs ?? TIMEOUT_MS + pictures * TIMEOUT_PER_PICTURE_MS;
          const answer = await within(time, unless(stop, Promise.race([work(page, text, stop), lost])));
          this.has = timeline;
          return answer;
        } catch (error) {
          // The page is not at fault, and is still there for the next call, which it does before it finishes this one.
          stop.throwIfAborted();
          this.shut();
          // One that has been open for a while may have lost its GPU, or its browser: a new one may well do it.
          if (!kept || error instanceof TooLong) throw told(error, what);
        }
      }
    });
    const over = (): void => {
      if (--this.waiting > 0 || this.ended.signal.aborted) return;
      this.rest = setTimeout(() => this.shut(), this.opts.keepMs ?? KEEP_MS);
      this.rest.unref();
    };
    this.tail = turn.then(over, over);
    // One that is called off does not wait for its turn to say so.
    return unless(stop, turn);
  }

  /** `what` it is opened for is what could not be drawn if it cannot be. */
  private async open(what: Wanted["what"]): Promise<Opened> {
    const { fontsDir, editorDir } = { ...assetFolders(), ...(this.opts.editorDir === undefined ? {} : { editorDir: this.opts.editorDir }) };
    if (!existsSync(join(editorDir, "stills.html"))) {
      throw new VsError("X204", `${what} could not be drawn: the page that draws it is not built (in the repository, "npm run build" builds it)`);
    }
    // Any free port: the one of `vs serve` may be in use, by the same project.
    const server = await startServer({ session: this.session, port: 0, watch: false, editorDir, fontsDir });
    try {
      const { page, close } = await openPage(this.session.toolchain, `${server.url}/stills.html`, { ...this.opts, signal: this.ended.signal });
      const lost = new Promise<never>((_, reject) => {
        const gone = (): void => reject(new Gone());
        page.once("crash", gone);
        page.once("close", gone);
      });
      lost.catch(() => undefined);
      try {
        await pageDone(page, `${what} could not be drawn`, this.opts.timeoutMs ?? TIMEOUT_MS);
      } catch (error) {
        await close();
        throw error;
      }
      return { page, lost, close: () => close().then(() => server.close()) };
    } catch (error) {
      await server.close();
      throw error;
    }
  }

  /** Lets go of the browser. It may take seconds until it has gone, and nobody waits for that: the next call opens another one. */
  private shut(): void {
    const { opened } = this;
    this.opened = null;
    this.has = null;
    if (opened === null) return;
    const going = opened.then(({ close }) => close()).catch(() => undefined);
    this.going.add(going);
    void going.finally(() => this.going.delete(going));
  }
}
