/**
 * The page's way to the server that serves it: what the server says of the
 * project, live, for as long as there is a server, and again when there is one
 * again.
 *
 * Every address is relative to the page. The server answers nobody else.
 */
import type { Diagnostic, Segment, Timeline } from "@videoscript/lang";

/** Where the engine fetches a source from, by its ID, and the fonts. */
export const MEDIA = "/media/source/";
export const FONTS = "/fonts/";

/**
 * What the server says of the project. The same shape as `StatePayload` in
 * `packages/media/src/server.ts`, which explains each field; it is written
 * down again here because that package is for Node and this one for a browser.
 */
export interface StatePayload {
  revision: number;
  file: string;
  timeline: Timeline | null;
  diagnostics: Diagnostic[];
  segments: Cached[] | null;
  dirtyRanges: [number, number][];
}

/** An export segment, and whether it is in the cache. */
export type Cached = Segment & { cached: boolean };

/** What the server says when nothing but the segments of a revision has changed. They follow every state that had none. */
export interface SegmentsMessage {
  type: "segments";
  revision: number;
  segments: Cached[];
  dirtyRanges: [number, number][];
}

/** What the server says of exports, whoever drives them. Only what is used here. */
export type ExportMessage = { type: "export"; phase: string; hash?: string };

/** Whether there is a server: `lost` from the moment the socket closes or cannot be opened until it is open again. */
export type Link = "connecting" | "live" | "lost";

export interface Listeners {
  onLink?(link: Link): void;
  onSegments?(message: SegmentsMessage): void;
  onExport?(message: ExportMessage): void;
}

/** The waits between tries, in milliseconds. The last one is kept to. */
const WAITS: readonly number[] = [250, 500, 1000, 2000, 4000, 8000];

/**
 * Listens to the project. `onState` is called with every state the server
 * sends, one on every connection and one for each change after it; `first` is
 * true for the one that a connection starts with. Its revision may be that of
 * another server, which counts from 1 again.
 *
 * A connection that ends, for whatever reason, is made anew after a wait that
 * grows with each try in vain. A page that comes back into view tries at once.
 *
 * Returns a function that ends it.
 */
export function connect(onState: (state: StatePayload, first: boolean) => void, { onLink, onSegments, onExport }: Listeners = {}): () => void {
  let socket: WebSocket | null = null;
  let timer = 0;
  let tries = 0;
  let ended = false;

  const open = (): void => {
    clearTimeout(timer);
    let first = true;
    const mine = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/live`);
    socket = mine;
    mine.addEventListener("message", (event) => {
      if (socket !== mine) return;
      const message = read(event.data);
      if (message?.type === "state") {
        // Only now is it known to be a server that has something to say.
        tries = 0;
        onLink?.("live");
        onState(message as unknown as StatePayload, first);
        first = false;
      } else if (message?.type === "segments") onSegments?.(message as SegmentsMessage);
      else if (message?.type === "export") onExport?.(message as ExportMessage);
    });
    // An error is always followed by a close.
    mine.addEventListener("close", () => {
      if (socket !== mine) return;
      socket = null;
      onLink?.("lost");
      timer = window.setTimeout(open, WAITS[Math.min(tries++, WAITS.length - 1)]);
    });
  };

  /** A page in the background has its timers slowed down. When it is looked at again it does not wait. */
  const seen = (): void => {
    if (document.visibilityState === "visible" && socket === null && !ended) open();
  };

  onLink?.("connecting");
  open();
  document.addEventListener("visibilitychange", seen);
  return () => {
    ended = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", seen);
    const last = socket;
    socket = null;
    last?.close();
  };
}

/** A message as an object with a type; null for anything else. */
function read(data: unknown): { type: string } | null {
  try {
    const message: unknown = typeof data === "string" ? JSON.parse(data) : null;
    return typeof message === "object" && message !== null && typeof (message as { type?: unknown }).type === "string" ? (message as { type: string }) : null;
  } catch {
    return null;
  }
}
