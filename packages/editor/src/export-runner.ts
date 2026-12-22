// The page that draws a project's video for the command `vs render` (export.html). It needs nobody at the keyboard:
//
//   export.html?auto=1&mode=encode   draws the segments the project lacks, and hands each to the server, encoded
//   export.html?auto=1&mode=raw      the same, with the frames as they are, for FFmpeg to encode
//   &software=1                      draws even when it would be done by the CPU
//   &bitrate=N                       for this many bits per second; the server's own default when left out
//   &from=N&to=N                     the frames from one up to another; all of them when left out
//   &scale=0.5                       a draft, half as wide and high
//
// How it is getting on is in the page's title: `vs:running`, then `vs:done`, or `vs:error` and the reason. The rest of
// what the command wants to know is in `window.vsRender`. When it is done all segments are in the cache; to join them
// into a file is the command's part, which alone knows where the file goes.
//
// Any website can open this address in the user's browser. So the page asks the server first whether it was started to
// render, and does nothing on one that was not. Without `auto=1` it does nothing at all, and says what it is for.
import { Player, type PlayerInfo } from "@videoscript/engine";
import workerUrl from "@videoscript/engine/worker?worker&url";
import { FONTS, MEDIA } from "./api.js";
import { drawProject, exportFailure, type ExportFailure } from "./export.js";

/** What the command reads (packages/media/src/render.ts has the same shape). */
interface RenderState {
  /** The GPU that draws, once it is known. */
  gpu: PlayerInfo | null;
  /** Whether it has begun to draw: it can, and something is missing. */
  drawing: boolean;
  /** How much of what had to be drawn is drawn, 0 to 1. */
  fraction: number;
  /** Why it failed, sorted. The title has the words as well. */
  failure: ExportFailure | null;
}

declare global {
  interface Window {
    vsRender?: RenderState;
  }
}

const state: RenderState = { gpu: null, drawing: false, fraction: 0, failure: null };

/** Refused for a reason that has a code of its own. */
class NoGpu extends Error {}

/** The GPU the Worker draws with. Rejects when there is none, or only a CPU that was not asked for. */
async function gpuOf(player: Player, softwareToo: boolean): Promise<PlayerInfo> {
  let gpu: PlayerInfo;
  try {
    gpu = await player.ready();
  } catch (err) {
    // Whatever the Worker says, a browser that has no WebGL2 for the page either has none.
    if (new OffscreenCanvas(1, 1).getContext("webgl2") !== null) throw err;
    throw new NoGpu("no usable GPU: this browser has no WebGL2, with which every frame is drawn. Update the graphics driver, or try the other browser with --browser");
  }
  if (gpu.software && !softwareToo) {
    throw new NoGpu(`software renderer: the browser draws with the CPU here (${gpu.renderer}), which takes many times as long as a GPU. Update the graphics driver and see that the browser may use the GPU, or try the other browser with --browser; to draw with the CPU all the same, add --allow-software`);
  }
  return gpu;
}

async function render(asked: URLSearchParams): Promise<void> {
  if (!(await fetch("/api/render")).ok) throw new Error('no render is under way on this server: this page works for the command "vs render" only');
  const mode = asked.get("mode") === "raw" ? "raw" : "encode";
  const number = (name: string): number | undefined => (asked.has(name) ? Number(asked.get(name)) : undefined);
  const view = document.getElementById("view") as HTMLCanvasElement;
  // Nothing is shown and nothing is played: it is there for its Worker, and is never given a timeline.
  const player = new Player(view, { mediaBase: MEDIA, fontsBase: FONTS, workerUrl: new URL(workerUrl, import.meta.url) });
  try {
    state.gpu = await gpuOf(player, asked.get("software") === "1");
    await drawProject(player, {
      mode, bitrate: number("bitrate"), from: number("from"), to: number("to"), scale: number("scale") === 0.5 ? 0.5 : 1,
      onProgress: ({ phase, fraction }) => {
        state.drawing = phase === "drawing";
        state.fraction = fraction;
      },
    });
  } finally {
    player.dispose();
  }
}

const asked = new URLSearchParams(location.search);
if (asked.get("auto") === "1") {
  window.vsRender = state;
  document.title = "vs:running";
  const status = document.getElementById("status")!;
  status.textContent = "Drawing the video";
  try {
    await render(asked);
    status.textContent = "All of it is drawn";
    document.title = "vs:done";
  } catch (err) {
    const failure = exportFailure(err);
    state.failure = err instanceof NoGpu ? { ...failure, code: "X201" } : failure;
    // One line: a title has no others.
    const words = failure.message.replace(/\s+/g, " ").slice(0, 500);
    status.textContent = words;
    document.title = `vs:error ${words}`;
  }
}
