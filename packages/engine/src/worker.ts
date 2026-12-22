import { frameRecipe, layerIndex, videoSize, type FrameRecipe, type LayerIndex, type Timeline } from "@videoscript/lang";
import { AssetPool, MISSING_PREFIX, imagesIn } from "./assets.js";
import { EncoderFailure, runExport } from "./exporter.js";
import { loadFonts } from "./fonts.js";
import { gpuProblem } from "./gl/context.js";
import { CALLED, clampFrame, sourceUrl, type ExportJob, type FromWorker, type PictureKind, type ToWorker } from "./protocol.js";
import { RasterCache } from "./raster-cache.js";
import { QUALITY_BOARD, QUALITY_FINAL, QUALITY_PLAY, Renderer, stillQuality } from "./renderer.js";

/**
 * The engine's Worker: the module a host starts as a Worker (`Player` does),
 * and talks to in the messages of protocol.ts. Loaded anywhere else it does
 * nothing.
 *
 * It owns the canvas it is handed and everything that draws on it: one
 * `Renderer`, one `RasterCache` for its textures, and an `AssetPool` for the
 * images of the piece. It keeps the timeline it was last given, and draws a
 * frame of it for each `seek`: the recipe of the frame, its images awaited,
 * then the render.
 *
 * Seeks are not queued. While a frame is being drawn the newest seek waits and
 * the ones before it are forgotten, so however fast a playhead is dragged, the
 * Worker is never more than one frame behind it.
 *
 * Pictures that are asked for beside the preview, a storyboard's panels or
 * single frames, are drawn on a canvas of their own, with a renderer and
 * textures of their own, so the canvas the user looks at never shows one. They
 * take turns with the preview, a picture and then a frame, so neither waits for
 * the whole of the other.
 *
 * An export (exporter.ts) is drawn the same way, a frame at a time beside the
 * preview, from the timeline it came with. It has a canvas, a renderer,
 * textures and images of its own for as long as it lasts.
 */

type Init = Extract<ToWorker, { t: "init" }>;
type Seek = Extract<ToWorker, { t: "seek" }>;
type Pictures = Extract<ToWorker, { t: "pictures" }>;

/** How many segments of an export may be with the page, drawn and not yet passed on, before the next is drawn. */
const SEGMENTS_AHEAD = 2;
/**
 * The same for the frames of an export in the mode "raw". A frame has four
 * stops on its way (the page, the socket, the server, FFmpeg's input), so with
 * four of them none has to stand idle. A picture of 1080x1920 is 3 MB; of very
 * large ones fewer are let go, so that they never hold more than this together.
 */
const RAW_FRAMES_AHEAD = 4;
const RAW_BYTES_AHEAD = 64 * 1024 * 1024;

/** How much of a job may be with the page at once: segments, or frames. */
function mostAhead({ mode, timeline, scale }: ExportJob): number {
  const { width, height } = videoSize(timeline, scale);
  return mode === "raw" ? Math.max(1, Math.min(RAW_FRAMES_AHEAD, Math.floor(RAW_BYTES_AHEAD / (width * height * 1.5)))) : SEGMENTS_AHEAD;
}

/** How far ahead of the playhead, in seconds, images are loaded while the piece plays. */
const LOOK_AHEAD = 1;

/** The budget for the textures of the pictures beside the preview. They are kept for the next ones: after a small edit most are still right. */
const PICTURE_TEXTURE_BYTES = 128 * 1024 * 1024;

/** The Worker's own scope: its way back to the page, and the messages that come from it. */
interface Scope {
  postMessage(message: FromWorker, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<ToWorker>) => void): void;
}

/** What the preview is drawn with, once the Worker has started. */
interface Stage {
  renderer: Renderer;
  cache: RasterCache;
}

/** The same for the pictures beside it, whose canvas is the Worker's own. */
interface PictureStage extends Stage {
  canvas: OffscreenCanvas;
}

/** An export under way. */
interface Exporting {
  job: number;
  /** Whether it was called off. It ends at its next frame, and says nothing more. */
  cancelled: boolean;
  /** Segments, or frames, that the page has been given and has not passed on yet. */
  ahead: number;
  /** Wakes the export when it waits for the page. */
  wake: (() => void) | null;
}

const describe = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** The image sources of the layers that are on at some time between two frames, in the order they come. */
function imagesBetween(tl: Timeline, from: number, to: number): Set<string> {
  const layers = tl.layers.filter((layer) => layer.kind === "image" && layer.source !== null && layer.start < to && layer.end > from);
  return new Set(layers.sort((a, b) => a.start - b.start).map((layer) => layer.source!));
}

/** Whether this module is running as a Worker's own script. */
function inWorker(): boolean {
  return "DedicatedWorkerGlobalScope" in globalThis && typeof (globalThis as { postMessage?: unknown }).postMessage === "function";
}

function run(scope: Scope): void {
  const post = (message: FromWorker, transfer: Transferable[] = []): void => scope.postMessage(message, transfer);

  /** Set by `init`; settles once the Worker can draw, with null when it cannot. */
  let started: Promise<Stage | null> | null = null;
  /** Where to fetch from, as `init` gave it: sources by ID, and the bundled fonts. */
  let env: { mediaBase: string; fontsBase: string } | null = null;

  let timeline: Timeline | null = null;
  /** What every frame of the timeline is found by; made with the first one that is drawn. */
  let index: LayerIndex | null = null;
  /** Counts the timelines given: a frame that waited for its images checks that it is still a frame of the same one. */
  let revision = 0;

  /** The images of the piece. Made when first needed, and made anew when the piece's images change. */
  let pool: AssetPool | null = null;
  /** The image sources of the timeline the pool was last checked against. */
  let poolSources = "";
  /** Whether the pool has an image that should have loaded and did not. It never tries one again. */
  let poolFailed = false;

  /** The seek to draw next: the newest one that came in. */
  let wanted: Seek | null = null;
  let drawing = false;

  /** The pictures to draw: of each kind the newest ones asked for, until they are done or a new timeline has overtaken them. */
  const pictures = new Map<PictureKind, Pictures>();
  /** What they are drawn with. Made for the first one. */
  let pictureStage: PictureStage | null = null;
  /** The export under way: the newest one asked for. */
  let exporting: Exporting | null = null;
  /** Why the Worker cannot draw, once it is known that it cannot. */
  let startProblem = "";

  /** A message to itself: whatever was queued before it was posted is handled before it arrives. */
  const channel = new MessageChannel();
  /** Who waits for such a message, in the order the messages were posted: the preview and the pictures beside it may all. */
  const waiting: (() => void)[] = [];
  channel.port1.onmessage = () => waiting.shift()?.();
  /** Resolves after every message already in the Worker's queue has been handled. */
  const queueHandled = (): Promise<void> => new Promise((resolve) => {
    waiting.push(resolve);
    channel.port2.postMessage(null);
  });

  /** One byte, to read back: see `settle`. */
  const pixel = new Uint8Array(4);

  /**
   * Waits for the GPU to finish the frame, by reading one pixel of it back.
   * A draw call only queues work; without this the time a frame took would be
   * the time it took to ask for it, and a Worker faster than its GPU would
   * pile frames up behind the one on screen.
   */
  function settle(gl: WebGL2RenderingContext): void {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  }

  async function start(message: Init): Promise<Stage | null> {
    let renderer: Renderer | null = null;
    try {
      renderer = new Renderer(message.canvas);
      // Before anything is drawn: the name in the place of a missing image, drawn in a fallback font, would stay in the cache.
      // Fonts that cannot be had are a Worker that cannot draw, not a preview in the wrong letters.
      await loadFonts(message.fontsBase);
      const stage: Stage = { renderer, cache: new RasterCache(renderer.gl) };
      post({ t: "ready", info: renderer.info() });
      return stage;
    } catch (err) {
      renderer?.dispose();
      startProblem = describe(err);
      post({ t: "error", message: startProblem });
      return null;
    }
  }

  /** The IDs of a timeline's image sources as one string, the same for the same set. Empty for a timeline that lists none it can read. */
  function imageSources(tl: Timeline): string {
    try {
      return Object.values(tl.sources).filter((source) => source.kind === "image").map((source) => source.id).sort().join("\n");
    } catch {
      return "";
    }
  }

  function images(): AssetPool {
    if (!pool) {
      // Without an address every image is missing: `init` comes before anything is drawn.
      const base = env?.mediaBase ?? "";
      pool = new AssetPool({ urlFor: (id) => sourceUrl(base, id) });
      poolFailed = false;
    }
    return pool;
  }

  /** Notes an image that is drawn as missing though the compiler found its file: the pool will never have it. */
  function noteFailures(from: AssetPool, sources: Iterable<string>): void {
    if (from !== pool) return;
    for (const id of sources) {
      if (!id.startsWith(MISSING_PREFIX) && from.missing(id)) poolFailed = true;
    }
  }

  /**
   * Starts loading the images of the piece, as many as there is room for, so
   * that playback does not stop at the first frame that shows one. Nothing
   * waits for this; a frame that needs an image still on its way waits for that
   * image alone.
   */
  async function warm(tl: Timeline, into: AssetPool): Promise<void> {
    try {
      const sources = imagesBetween(tl, 0, tl.duration);
      await into.warm(sources);
      noteFailures(into, sources);
    } catch {
      // A timeline that cannot be read: the frame that is asked for will say.
    }
  }

  function setTimeline(next: Timeline): void {
    timeline = next;
    index = null;
    revision++;
    // Pictures half of the old piece and half of the new are of neither.
    pictures.clear();
    // An ID names one picture for good, so the images already loaded are kept while the piece uses the same ones.
    // When it does not, or when one of them failed to load, a new pool starts over: what is no longer used is
    // let go of, and what failed is tried again.
    const sources = imageSources(next);
    if (pool && (sources !== poolSources || poolFailed)) {
      pool.dispose();
      pool = null;
    }
    poolSources = sources;
    if (started && sources !== "") void warm(next, images());
  }

  /** What is on a frame of the timeline that the Worker has now. */
  const recipeOf = (tl: Timeline, frame: number): FrameRecipe => frameRecipe(tl, frame, (index ??= layerIndex(tl)));

  /** Draws one seek. Resolves without drawing when the page has moved on meanwhile. */
  async function draw(stage: Stage, seek: Seek): Promise<void> {
    const tl = timeline;
    // Nothing to draw before there is a piece.
    if (!tl) return;
    const began = performance.now();
    const drawingRevision = revision;
    const frame = clampFrame(seek.frame, tl.duration);
    const recipe = recipeOf(tl, frame);
    const from = images();
    await from.prepare(recipe, "preview");
    // While the images loaded, messages were handled. A new timeline: this picture is of the old one, and the
    // seek is taken again with the new. A newer seek: this frame is no longer the one wanted.
    if (drawingRevision !== revision) {
      wanted ??= seek;
      return;
    }
    if (wanted) return;

    const { renderer, cache } = stage;
    if (renderer.gl.isContextLost()) throw new Error("the WebGL context is lost (the GPU was reset, or the browser took the context back): reload the page");
    const quality = seek.quality === "play" ? QUALITY_PLAY : QUALITY_FINAL;
    renderer.render(recipe, cache.lookupFor(recipe, quality, (id) => from.image(id)), quality);
    settle(renderer.gl);
    noteFailures(from, imagesIn(recipe.picture));
    const problem = gpuProblem(renderer.gl);
    if (problem) {
      // A texture there was no room for is kept as an empty one. All of them go, so that the next frame starts over with room.
      cache.dispose();
      renderer.forget();
      stage.cache = new RasterCache(renderer.gl);
      throw new Error(`the GPU ${problem}, so frame ${frame} may lack something: close what else uses it (games, other videos), then move the playhead`);
    }
    post({ t: "frame", frame, ms: performance.now() - began });
    if (seek.quality === "play") from.expect(imagesBetween(tl, frame, frame + LOOK_AHEAD * tl.fps));
  }

  /** Draws the wanted seek, and whichever is wanted by the time that is done, until none is. */
  async function pump(): Promise<void> {
    if (drawing) return;
    drawing = true;
    try {
      while (wanted) {
        const stage = started ? await started : null;
        // Seeks that are already queued are taken before this one is drawn: of all of them only the newest is.
        await queueHandled();
        const seek = wanted;
        wanted = null;
        // A Worker that could not start has said so once; it draws nothing.
        if (!stage || !seek) continue;
        try {
          await draw(stage, seek);
        } catch (err) {
          post({ t: "error", message: describe(err) });
        }
      }
    } finally {
      drawing = false;
    }
  }

  /** Lets go of what pictures are drawn with. The next one makes it anew. */
  function dropPictureStage(): void {
    pictureStage?.cache.dispose();
    pictureStage?.renderer.dispose();
    pictureStage = null;
  }

  /** The canvas of the pictures and what draws on it. A context the browser has taken back is replaced. */
  function stageForPictures(): PictureStage {
    if (pictureStage?.renderer.gl.isContextLost()) dropPictureStage();
    if (!pictureStage) {
      const canvas = new OffscreenCanvas(1, 1);
      const renderer = new Renderer(canvas);
      pictureStage = { canvas, renderer, cache: new RasterCache(renderer.gl, PICTURE_TEXTURE_BYTES) };
    }
    return pictureStage;
  }

  /** Draws the pictures of a job one after another, until they are done or no longer the ones wanted. */
  async function drawPictures(message: Pictures): Promise<void> {
    const { kind, job, frames, width } = message;
    const tl = timeline;
    pictures.set(kind, message);
    const overtaken = (): boolean => pictures.get(kind) !== message;
    try {
      if (!started || !(await started)) throw new Error(startProblem || "the engine's Worker was not started");
      if (!tl) throw new Error("there is no timeline to draw");
      const quality = kind === "board" ? QUALITY_BOARD : stillQuality(tl, width);
      for (const [index, frame] of frames.entries()) {
        // A turn for whatever has come in meanwhile: a seek is drawn between two pictures.
        await queueHandled();
        if (overtaken()) return;
        const recipe = recipeOf(tl, clampFrame(frame, tl.duration));
        const from = images();
        await from.prepare(recipe, kind);
        if (overtaken()) return;

        // From here to the end nothing else has a turn: both kinds are drawn on the one canvas.
        const { canvas, renderer, cache } = stageForPictures();
        renderer.render(recipe, cache.lookupFor(recipe, quality, (id) => from.image(id)), quality);
        settle(renderer.gl);
        if (renderer.gl.isContextLost()) throw new Error(`the WebGL context was lost while ${CALLED[kind]} being drawn (the GPU was reset, or the browser took the context back): ask again`);
        const problem = gpuProblem(renderer.gl);
        if (problem) {
          dropPictureStage();
          throw new Error(`the GPU ${problem} while ${CALLED[kind]} being drawn: close what else uses it (games, other videos), then ask again`);
        }
        noteFailures(from, imagesIn(recipe.picture));
        // The picture leaves the canvas whole; nothing is copied.
        const bitmap = canvas.transferToImageBitmap();
        post({ t: "picture", job, index, bitmap }, [bitmap]);
      }
    } catch (err) {
      // Those that have been overtaken have nobody left to tell.
      if (!overtaken()) post({ t: "picturesFailed", job, message: describe(err) });
    } finally {
      if (!overtaken()) pictures.delete(kind);
    }
  }

  /** Calls off the export under way, if there is one. */
  function cancelExport(): void {
    if (!exporting) return;
    exporting.cancelled = true;
    exporting.wake?.();
    exporting = null;
  }

  /**
   * Runs an export to its end. It takes the place of the one before, which may
   * still be drawing its last frame: they have nothing in common but the
   * thread, so the new one need not wait for it.
   */
  async function startExport(job: ExportJob): Promise<void> {
    cancelExport();
    const mine: Exporting = { job: job.id, cancelled: false, ahead: 0, wake: null };
    exporting = mine;
    try {
      if (!started || !(await started) || !env) throw new Error(startProblem || "the engine's Worker was not started");
      const most = mostAhead(job);
      const room = async (): Promise<void> => {
        while (mine.ahead >= most && !mine.cancelled) await new Promise<void>((resolve) => (mine.wake = resolve));
      };
      await runExport(job, { ...env, room }, (message, transfer) => {
        if (mine.cancelled) return;
        if (message.t === "exportSegment" || message.t === "exportRaw") mine.ahead++;
        post(message, transfer);
      }, () => mine.cancelled);
    } catch (err) {
      if (!mine.cancelled) post({ t: "exportFailed", job: job.id, message: describe(err), encoder: err instanceof EncoderFailure });
    } finally {
      if (exporting === mine) exporting = null;
    }
  }

  scope.addEventListener("message", (event) => {
    const message = event.data;
    try {
      switch (message?.t) {
        case "init":
          if (started) throw new Error("the engine's Worker was started twice");
          env = { mediaBase: message.mediaBase, fontsBase: message.fontsBase };
          started = start(message);
          break;
        case "timeline":
          setTimeline(message.timeline);
          break;
        case "seek":
          wanted = message;
          void pump();
          break;
        case "pictures":
          void drawPictures(message);
          break;
        case "export":
          if (typeof message.job !== "object" || message.job === null) throw new Error("an export was asked for without a job");
          void startExport(message.job);
          break;
        case "exportTaken":
          // One of an export that is over makes no difference.
          if (exporting?.job === message.job) {
            exporting.ahead--;
            exporting.wake?.();
          }
          break;
        case "cancelExport":
          cancelExport();
          break;
        default:
          throw new Error(`the engine's Worker does not know the message ${JSON.stringify((message as { t?: unknown } | null)?.t)}`);
      }
    } catch (err) {
      post({ t: "error", message: describe(err) });
    }
  });
}

if (inWorker()) run(globalThis as unknown as Scope);
