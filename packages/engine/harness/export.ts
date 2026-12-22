// The page the export's browser tests drive (tests/browser/export.spec.ts), built by
// ../vite.export.config.ts and served by the real media server as if it were the editor. It
// has a `Player` on the project the server has open, and runs `exportProject` the way the
// editor's button does. On `window.vsExport`:
//
//   mount(worker?)      a Player on a canvas of its own (the one before is disposed of), showing the
//                         project as the server has it. `worker` is what goes after the "#" of the
//                         watched Worker's address (export-stubs.ts); without it the real Worker is used
//   player              that Player
//   frames              every frame the Player's Worker has said it drew, with the time it came
//   errors              every error the Player has reported
//   show()              gives the Player the project as the server has it now, and returns its revision
//   start(options?)     starts an export and returns at once
//   abort()             aborts it
//   progress            what the export under way, or the last one, has said of how it is getting on
//   outcome()           how it ended
//   problem(piece)      what `exportProblem` says
//   snapshot()          what the Player's canvas shows
//   reference(recipe, scale?)   the recipe as the page's own renderer draws it at final quality, or with a scale of
//                         a half as a draft; its images are from the server
//   nv12(recipe)        the same picture, as the exporter's reader hands it to the encoder
//   stats()             what the watched Worker has counted
//
// Pictures travel packed: their size, and their bytes in base64.
import { exportFailure, exportProblem, exportProject, type ExportOptions, type ExportProgress, type ExportResult } from "../../editor/src/export.js";
import { AssetPool, Nv12Reader, Player, QUALITY_DRAFT, QUALITY_FINAL, RasterCache, Renderer, loadFonts, sourceUrl } from "@videoscript/engine";
import { videoSize, type ExportSettings, type FrameRecipe, type Timeline } from "@videoscript/lang";
import workerUrl from "../src/worker.ts?worker&url";
import type { ExportStats } from "./export-stubs.ts";
import watchedUrl from "./export-worker.ts?worker&url";

const FONTS = "/fonts/";
const MEDIA = "/media/source/";

interface Packed {
  width: number;
  height: number;
  data: string;
}

/** How an export ended. `ms` is how long it took, and `encoder` whether the browser's encoder was to blame. */
type Outcome = { ok: true; result: ExportResult; ms: number } | { ok: false; name: string; message: string; encoder: boolean; ms: number };

interface Harness {
  mount(worker?: string): Promise<void>;
  player: Player;
  frames: { frame: number; at: number }[];
  errors: string[];
  show(): Promise<number>;
  start(options?: Pick<ExportOptions, "bitrate" | "mode" | "from" | "to" | "scale">): void;
  abort(): void;
  progress: ExportProgress[];
  outcome(): Promise<Outcome>;
  problem(piece: { width: number; height: number; fps: number }): Promise<string | null>;
  snapshot(): Packed;
  reference(recipe: FrameRecipe, scale?: ExportSettings["scale"]): Promise<Packed>;
  nv12(recipe: FrameRecipe): Promise<Packed & { stride: number }>;
  stats(): Promise<ExportStats>;
}

declare global {
  interface Window {
    /** Set once the page's own renderer is up and its fonts are loaded. */
    vsReady?: boolean;
    /** Set instead when it could not start. */
    vsError?: string;
    vsExport: Harness;
  }
}

function base64(bytes: Uint8Array | Uint8ClampedArray): string {
  let binary = "";
  // In pieces: a call cannot take millions of arguments.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

let canvas: HTMLCanvasElement | null = null;
let stop = new AbortController();
let outcome: Promise<Outcome> | null = null;

// Filled in below.
const harness = (window.vsExport = {} as Harness);

harness.mount = async (worker) => {
  if (canvas) {
    harness.player.dispose();
    canvas.remove();
  }
  // A new canvas every time: one that has been handed to a Worker cannot be handed to another.
  canvas = document.createElement("canvas");
  document.getElementById("stage")!.append(canvas);
  const address = new URL(worker === undefined ? workerUrl : `${watchedUrl}#${worker}`, location.href);
  const player = new Player(canvas, { mediaBase: MEDIA, fontsBase: FONTS, workerUrl: address });
  harness.player = player;
  const frames: Harness["frames"] = (harness.frames = []);
  const errors: string[] = (harness.errors = []);
  player.on("frame", (data) => frames.push({ frame: (data as { frame: number }).frame, at: performance.now() }));
  player.on("error", (data) => errors.push((data as { message: string }).message));
  await player.ready();
  await harness.show();
};

harness.show = async () => {
  const { timeline, revision } = (await (await fetch("/api/state")).json()) as { timeline: Timeline | null; revision: number };
  if (timeline) harness.player.setTimeline(timeline);
  return revision;
};

harness.start = (options = {}) => {
  stop = new AbortController();
  const progress: ExportProgress[] = (harness.progress = []);
  const began = performance.now();
  outcome = exportProject(harness.player, { ...options, signal: stop.signal, onProgress: (p) => progress.push({ ...p }) }).then(
    (result): Outcome => ({ ok: true, result, ms: performance.now() - began }),
    (err: unknown): Outcome => {
      const { name, message } = err instanceof Error ? err : { name: "not an error", message: String(err) };
      return { ok: false, name, message, encoder: exportFailure(err).encoder, ms: performance.now() - began };
    },
  );
};
harness.abort = () => stop.abort();
harness.progress = [];
harness.outcome = () => outcome ?? Promise.reject(new Error("no export was started"));
harness.problem = exportProblem;

harness.snapshot = () => {
  if (!canvas) throw new Error("no Player is mounted");
  const copy = new OffscreenCanvas(canvas.width, canvas.height);
  const ctx = copy.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(canvas, 0, 0);
  return { width: copy.width, height: copy.height, data: base64(ctx.getImageData(0, 0, copy.width, copy.height).data) };
};

harness.stats = () => new Promise((resolve) => {
  const channel = new BroadcastChannel("vs-export-stats");
  channel.onmessage = (event) => {
    if (event.data === "?") return;
    channel.close();
    resolve(event.data as ExportStats);
  };
  channel.postMessage("?");
});

try {
  // The page's own renderer: what an export's picture is held against.
  const renderer = new Renderer(new OffscreenCanvas(1, 1));
  const cache = new RasterCache(renderer.gl);
  await loadFonts(FONTS);
  const drawn = async <T>(recipe: FrameRecipe, scale: ExportSettings["scale"], read: () => T): Promise<T> => {
    const quality = scale === 1 ? QUALITY_FINAL : QUALITY_DRAFT;
    const pool = new AssetPool({ urlFor: (id) => sourceUrl(MEDIA, id) });
    try {
      await pool.prepare(recipe);
      renderer.render(recipe, cache.lookupFor(recipe, quality, (id) => pool.image(id)), quality, videoSize(recipe, scale));
      // In the same task as the draw: after the frame is presented the buffer is gone.
      return read();
    } finally {
      pool.dispose();
    }
  };
  harness.reference = (recipe, scale = 1) => drawn(recipe, scale, () => ({ width: renderer.gl.drawingBufferWidth, height: renderer.gl.drawingBufferHeight, data: base64(renderer.readPixels()) }));
  harness.nv12 = (recipe) => drawn(recipe, 1, () => {
    const reader = new Nv12Reader(renderer.gl, recipe.width, recipe.height);
    try {
      return { width: recipe.width, height: recipe.height, stride: reader.stride, data: base64(reader.read()) };
    } finally {
      reader.dispose();
    }
  });
  window.vsReady = true;
} catch (err) {
  window.vsError = err instanceof Error ? err.message : String(err);
}
