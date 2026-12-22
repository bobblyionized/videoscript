// The page the player's browser tests drive (tests/browser/player.spec.ts). It mounts a
// `Player` on a canvas of its own, with the engine's real Worker, and exposes on `window`:
//
//   vsMount(options?)              make a canvas and a Player on it (the one before, if any, is disposed of)
//   vsPlayer                       that Player
//   vsLog                          every event the Player has emitted since it was mounted, with the time it came
//   vsCanvas()                     the size of the Player's canvas
//   vsSnapshot()                   what the Player's canvas shows, packed (below)
//   vsCompare(recipe, quality?, waitMs?, allow?)
//                                  draw a recipe here in the page, the way the engine does, and compare it with what
//                                  the Player's canvas shows, waiting up to `waitMs` (3 s) for the two to agree:
//                                  to the last bit, or within what `allow` lets pass
//   vsReference(recipe, quality?)  the recipe as the page's own renderer draws it, packed
//   vsReferenceInfo()              the GPU the page's own renderer found
//   vsAudio                        every AudioContext the page has made
//   vsStarts                       every start of an audio buffer: when, from what offset, for how long, and the context's time then
//   vsGains                        every gain node the page has made
//
// `quality` is "final" (the default), "play", or a partial quality whose missing parts come from QUALITY_FINAL.
//
// The Player's canvas belongs to its Worker, so the page cannot read it back from WebGL. It
// reads what the canvas shows instead, by drawing it onto a 2D canvas: the picture the Worker
// last presented. That picture arrives a moment after the Worker says it drew, which is why
// vsCompare waits.
//
// Sources are fetched by ID from /media/source/ (the test names them on the server first) and
// the bundled fonts from /fonts/.
//
// With `holdAudio`, an AudioContext made in the page behaves as one the browser will not start
// before the user has acted: it says it is suspended, and `resume` stays pending until the
// page has seen a real pointer or key event. Headless Edge starts every context at once, so
// this is the only way to see what the Player does when it may not. (The browser's own word
// on whether the user has acted is no use here: it counts a test's script as the user.)
//
// With `latency`, a context says that its sound is heard that many seconds after it was made,
// as one that plays through a Bluetooth speaker does. `vsLatency` holds the figure and can be
// changed at any time: it is what happens when the user puts a headset on.

import {
  AssetPool, Player, QUALITY_FINAL, QUALITY_PLAY, RasterCache, Renderer, loadFonts, sourceUrl, type Quality,
} from "@videoscript/engine";
import type { FrameRecipe } from "@videoscript/lang";
import workerUrl from "../src/worker.ts?worker&url";

const FONTS = "/fonts/";
const MEDIA = "/media/source/";

interface MountOptions {
  mediaBase?: string;
  fontsBase?: string;
  /** The address of the Worker's module, in place of the engine's own. */
  workerUrl?: string;
  /** Contexts made from now on may not start before a user action. */
  holdAudio?: boolean;
  /** What contexts say of their output latency, in seconds, in place of the machine's own. */
  latency?: number;
  /** Mount on the canvas of the Player before, which keeps it: a canvas can be handed over once, so this throws. */
  sameCanvas?: boolean;
  /** False for a Player that shows nothing. */
  preview?: boolean;
}

interface LogEntry {
  event: "frame" | "state" | "error";
  data: unknown;
  /** `performance.now()` when it came. */
  at: number;
}

/** A picture packed for the trip to a test: its size, and its RGBA bytes (top row first) in base64. */
interface PackedPicture {
  width: number;
  height: number;
  rgba: string;
}

/** How the Player's canvas compares with the same recipe drawn in the page. */
interface Comparison {
  /** The Player's canvas. */
  width: number;
  height: number;
  /** The picture drawn in the page. */
  referenceWidth: number;
  referenceHeight: number;
  /** Pixels that differ in any channel; -1 when the sizes differ. */
  differing: number;
  /** The largest difference in one channel, in levels. */
  worst: number;
  /** The smallest box holding every pixel that differs, edges inclusive: x0, y0, x1, y1. Null when none does. */
  where: [number, number, number, number] | null;
  /** How long the two took to agree, or how long was waited in vain. */
  waitedMs: number;
}

/** How far two pictures may be apart and still be taken to agree. */
interface Allowance {
  /** The most a channel of a pixel may differ by, in levels. */
  levels: number;
  /** The largest share of the pixels that may differ at all. */
  share: number;
}

interface AudioStart {
  when: number;
  offset: number;
  /** How much of the buffer it may play, in seconds; infinity when nothing was said. */
  duration: number;
  /** The context's `currentTime` when `start` was called. */
  at: number;
}

declare global {
  interface Window {
    /** Set once the page's own renderer is up and its fonts are loaded. */
    vsReady?: boolean;
    /** Set instead when it could not start. */
    vsError?: string;
    vsMount(options?: MountOptions): void;
    vsPlayer: Player;
    vsLog: LogEntry[];
    vsCanvas(): { width: number; height: number };
    vsSnapshot(): PackedPicture;
    vsCompare(recipe: FrameRecipe, quality?: "play" | "final" | Partial<Quality>, waitMs?: number, allow?: Allowance): Promise<Comparison>;
    vsReference(recipe: FrameRecipe, quality?: "play" | "final" | Partial<Quality>): Promise<PackedPicture>;
    vsReferenceInfo(): { vendor: string; renderer: string; software: boolean };
    vsAudio: AudioContext[];
    vsStarts: AudioStart[];
    vsGains: GainNode[];
    vsLatency: number | null;
  }
}

// What the page says about its audio, noted as it happens.
window.vsAudio = [];
window.vsStarts = [];
window.vsGains = [];
window.vsLatency = null;
let holdAudio = false;

/** Whether the page has seen an event that only a user (or a test's mouse and keyboard) can make. */
let userActed = false;
for (const action of ["pointerdown", "keydown"]) {
  window.addEventListener(action, (event) => {
    if (event.isTrusted) userActed = true;
  }, { capture: true });
}

const RealAudioContext = window.AudioContext;
window.AudioContext = class extends RealAudioContext {
  private held = holdAudio;

  constructor(options?: AudioContextOptions) {
    super(options);
    if (this.held) void super.suspend();
    window.vsAudio.push(this);
  }

  override get state(): AudioContextState {
    return this.held ? "suspended" : super.state;
  }

  override get outputLatency(): number {
    return window.vsLatency ?? super.outputLatency;
  }

  override resume(): Promise<void> {
    // As the browser does it: until the user has acted the promise stays pending.
    if (this.held && !userActed) return new Promise<void>(() => undefined);
    this.held = false;
    return super.resume();
  }
};

const realStart = AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, when?: number, offset?: number, duration?: number): void {
  window.vsStarts.push({ when: when ?? 0, offset: offset ?? 0, duration: duration ?? Number.POSITIVE_INFINITY, at: this.context.currentTime });
  if (duration === undefined) realStart.call(this, when, offset);
  else realStart.call(this, when, offset, duration);
};

const realCreateGain = BaseAudioContext.prototype.createGain;
BaseAudioContext.prototype.createGain = function (this: BaseAudioContext): GainNode {
  const node = realCreateGain.call(this);
  window.vsGains.push(node);
  return node;
};

function base64(bytes: Uint8Array | Uint8ClampedArray): string {
  let binary = "";
  // In pieces: a call cannot take millions of arguments.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

let canvas: HTMLCanvasElement | null = null;
let mediaBase = MEDIA;

function mount(options: MountOptions = {}): void {
  const stage = document.getElementById("stage");
  if (!stage) throw new Error('the page has no <div id="stage">');
  const address = new URL(options.workerUrl ?? workerUrl, location.href);
  if (options.sameCanvas) {
    if (!canvas) throw new Error("no Player is mounted");
    new Player(canvas, { mediaBase, fontsBase: options.fontsBase ?? FONTS, workerUrl: address });
    throw new Error("a second Player took a canvas that was handed over already");
  }
  if (canvas) {
    window.vsPlayer.dispose();
    canvas.remove();
  }
  holdAudio = options.holdAudio === true;
  window.vsLatency = options.latency ?? null;
  mediaBase = options.mediaBase ?? MEDIA;
  // A new canvas every time: one that has been handed to a Worker cannot be handed to another.
  canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  stage.append(canvas);
  const player = new Player(canvas, { mediaBase, fontsBase: options.fontsBase ?? FONTS, workerUrl: address, preview: options.preview });
  window.vsLog = [];
  const log = window.vsLog;
  for (const event of ["frame", "state", "error"] as const) player.on(event, (data) => log.push({ event, data, at: performance.now() }));
  window.vsPlayer = player;
}

/** What the Player's canvas shows: the picture its Worker last presented. */
function snapshot(): ImageData {
  if (!canvas) throw new Error("no Player is mounted");
  const copy = new OffscreenCanvas(canvas.width, canvas.height);
  const ctx = copy.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("could not get a 2D context to read the canvas with");
  ctx.drawImage(canvas, 0, 0);
  return ctx.getImageData(0, 0, copy.width, copy.height);
}

function differences(shot: ImageData, reference: Uint8Array, width: number, height: number): Pick<Comparison, "differing" | "worst" | "where"> {
  if (shot.width !== width || shot.height !== height) return { differing: -1, worst: 255, where: null };
  const data = shot.data;
  let differing = 0;
  let worst = 0;
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let i = 0; i < data.length; i += 4) {
    const d = Math.max(Math.abs(data[i]! - reference[i]!), Math.abs(data[i + 1]! - reference[i + 1]!), Math.abs(data[i + 2]! - reference[i + 2]!));
    if (d > 0) {
      differing++;
      if (d > worst) worst = d;
      const x = (i / 4) % width;
      const y = Math.floor(i / 4 / width);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return { differing, worst, where: differing > 0 ? [x0, y0, x1, y1] : null };
}

try {
  // The page's own renderer: what the Player's picture is held against.
  const renderer = new Renderer(new OffscreenCanvas(1, 1));
  const cache = new RasterCache(renderer.gl);
  await loadFonts(FONTS);

  window.vsMount = mount;
  window.vsLog = [];
  window.vsCanvas = () => {
    if (!canvas) throw new Error("no Player is mounted");
    return { width: canvas.width, height: canvas.height };
  };
  window.vsSnapshot = () => {
    const shot = snapshot();
    return { width: shot.width, height: shot.height, rgba: base64(shot.data) };
  };
  /** Draws a recipe with the page's own renderer, its images fetched as the Player's Worker fetches them. */
  const drawHere = async (recipe: FrameRecipe, quality: "play" | "final" | Partial<Quality>): Promise<{ bytes: Uint8Array; width: number; height: number }> => {
    const full = quality === "play" ? QUALITY_PLAY : quality === "final" ? QUALITY_FINAL : { ...QUALITY_FINAL, ...quality };
    // A pool for the call: an image that failed to load once is tried again the next time.
    const pool = new AssetPool({ urlFor: (id) => sourceUrl(mediaBase, id) });
    try {
      await pool.prepare(recipe);
      renderer.render(recipe, cache.lookupFor(recipe, full, (id) => pool.image(id)), full);
      // Read in the same task as the draw: after the frame is presented the buffer is gone.
      return { bytes: renderer.readPixels(), width: renderer.gl.drawingBufferWidth, height: renderer.gl.drawingBufferHeight };
    } finally {
      pool.dispose();
    }
  };
  window.vsReference = async (recipe, quality = "final") => {
    const drawn = await drawHere(recipe, quality);
    return { width: drawn.width, height: drawn.height, rgba: base64(drawn.bytes) };
  };
  window.vsCompare = async (recipe, quality = "final", waitMs = 3000, allow = { levels: 0, share: 0 }) => {
    const { bytes: reference, width, height } = await drawHere(recipe, quality);
    const started = performance.now();
    for (;;) {
      const shot = snapshot();
      const found = differences(shot, reference, width, height);
      const waitedMs = performance.now() - started;
      const agree = found.differing >= 0 && found.differing <= allow.share * width * height && (found.differing === 0 || found.worst <= allow.levels);
      if (agree || waitedMs >= waitMs) {
        return { width: shot.width, height: shot.height, referenceWidth: width, referenceHeight: height, ...found, waitedMs };
      }
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
  };
  window.vsReferenceInfo = () => renderer.info();
  window.vsReady = true;
} catch (err) {
  window.vsError = err instanceof Error ? err.message : String(err);
}
