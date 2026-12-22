import type { AudioClip, Panel, Timeline } from "@videoscript/lang";
import { MISSING_PREFIX } from "./assets.js";
import { CALLED, clampFrame, sourceUrl, type FromWorker, type PictureKind, type ToWorker } from "./protocol.js";

/**
 * The preview: a canvas that shows one frame of a timeline, and a playhead
 * that can be moved and played.
 *
 * The player draws nothing itself. It hands its canvas to the engine's Worker
 * and tells it which frame to draw: at final quality while the playhead
 * stands still, at play quality (half size, no motion blur) while it runs.
 * What it owns is the clock. Without music that is the wall clock; with music
 * the playhead is held to what is heard: the AudioContext's clock, less the
 * time a sound takes from there to the ear. So the picture and the sound cannot
 * drift apart, and a beat is seen when it is heard, also over a Bluetooth
 * speaker that is a quarter of a second behind.
 */

/** The GPU the Worker draws with. `software` is true for a CPU rasterizer. */
export interface PlayerInfo {
  vendor: string;
  renderer: string;
  software: boolean;
}

/**
 * What a player says, and what comes with it:
 *
 *   "frame"  { frame, ms }       the Worker has drawn a frame, in `ms` milliseconds
 *   "state"  { playing, frame }  playing began, or stopped (by `pause` or at the end), at that frame
 *   "error"  { message }         something failed: the Worker could not start or draw, the music could not be loaded
 */
export type PlayerEvent = "frame" | "state" | "error";

/** How far apart, in seconds, the playhead and the music may be and still be the same playback. Past it the music is started again at the playhead. */
export const CLOCK_SLIP = 0.08;
/** How fast the playhead closes on the music: the time, in milliseconds, in which about two thirds of the gap between them goes. */
export const CLOCK_EASE_MS = 150;
/** How long, in milliseconds, the audio clock may stand still before it is taken to have stopped. */
const STALL_MS = 100;
/**
 * How far ahead, in seconds, the music is scheduled. The context's clock as a
 * page reads it is up to a step old, and a start in the past would begin
 * whenever the audio thread got to it: late by an amount nobody can know. A
 * start a little ahead begins exactly when and where it was told to.
 */
const AUDIO_LEAD = 0.04;
/**
 * How long, in seconds, a context has to have run before it can be relied on.
 * One that is started for the first time says it is running a tenth of a second
 * before its clock moves, and knows how late its sound is only after that.
 */
const AUDIO_SETTLES = 0.05;
/** How long, in milliseconds, the picture holds its first frame for a context that is still starting. Then it goes on, and the music joins when it can. */
const START_PATIENCE_MS = 300;
/** What a user does that lets a browser start audio. */
const USER_ACTIONS = ["pointerdown", "pointerup", "keydown"] as const;

/**
 * Where playback is, in seconds into the timeline.
 *
 * It runs on the wall clock, which is smooth: a frame is shown for as long as
 * a frame lasts. An AudioContext's clock is not. It moves in steps of 10 to 20
 * milliseconds, so a playhead read straight off it shows one frame for three
 * screen refreshes and the next for one. So the music does not set the
 * position; it corrects it. `follow` is told where the music is and moves the
 * position a part of the way there, every time it is called: the steps average
 * out, and over any length of time the playhead keeps the music's pace
 * exactly.
 *
 * It never runs backwards: the most `follow` takes back in a stretch of time
 * is `CLOCK_SLIP / CLOCK_EASE_MS` of that stretch, about half of it.
 */
export class PlayClock {
  /** Seconds into the timeline at `wall`. */
  private position: number;
  /** Milliseconds on the wall clock (`performance.now()`). */
  private wall: number;

  constructor(position: number, wall: number) {
    this.position = position;
    this.wall = wall;
  }

  /** Seconds into the timeline at wall time `wall`. */
  at(wall: number): number {
    return this.position + (wall - this.wall) / 1000;
  }

  /** Starts again from `position` at wall time `wall`. */
  reset(position: number, wall: number): void {
    this.position = position;
    this.wall = wall;
  }

  /**
   * Moves the position toward where the music is (`heard`, seconds into the
   * timeline) and returns true; or, when the two are more than `CLOCK_SLIP`
   * apart, changes nothing and returns false: they are no longer the same
   * playback, and it is the music that has to come to the playhead.
   */
  follow(wall: number, heard: number): boolean {
    const position = this.at(wall);
    const gap = heard - position;
    if (!(Math.abs(gap) <= CLOCK_SLIP)) return false;
    const share = 1 - Math.exp(-Math.max(0, wall - this.wall) / CLOCK_EASE_MS);
    this.position = position + gap * share;
    this.wall = wall;
    return true;
  }
}

/**
 * How long a sound takes, in seconds, from the clock of a context to the ear.
 * A browser that does not know says 0 or nothing at all.
 */
function latencyOf(context: AudioContext): number {
  const latency = context.outputLatency;
  return latency > 0 && Number.isFinite(latency) ? latency : 0;
}

/**
 * When and from where a clip has to be started so that it is in place at
 * `position` (seconds into the timeline): `delay` seconds from now, `offset`
 * seconds into its source.
 */
export function clipStart(clip: AudioClip, fps: number, position: number): { delay: number; offset: number } {
  const begins = clip.start / fps;
  return position >= begins ? { delay: 0, offset: clip.sourceIn + (position - begins) } : { delay: begins - position, offset: clip.sourceIn };
}

/** A gain in decibels as the factor a gain node takes. Minus infinity is silence; anything else that is no finite number changes nothing. */
export function gainOf(db: number): number {
  if (db === Number.NEGATIVE_INFINITY) return 0;
  return Number.isFinite(db) ? Math.pow(10, db / 20) : 1;
}

/** Whether two timelines sound the same: the same clips of the same sources, in the same places, at the same gains. */
export function sameMusic(a: readonly AudioClip[] | undefined, b: readonly AudioClip[] | undefined): boolean {
  const one = a ?? [];
  const other = b ?? [];
  return one.length === other.length && one.every((clip, i) => {
    const against = other[i]!;
    return clip.source === against.source && clip.start === against.start && clip.sourceIn === against.sourceIn && clip.gainDb === against.gainDb;
  });
}

/** Whether a timeline can be played: it has frames, and a rate to play them at. */
function playable(tl: Timeline): boolean {
  return tl.duration >= 1 && Number.isFinite(tl.fps) && tl.fps > 0;
}

const describe = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** The error of work that was called off, not one that failed: its name is "AbortError", as it is of a fetch that was stopped. */
const calledOff = (message: string): DOMException => new DOMException(message, "AbortError");

/** What a call for pictures is overtaken by. */
const OVERTAKEN: Readonly<Record<PictureKind, string>> = { board: "another one was asked for before it was done", stills: "others were asked for before they were done" };

/** Pictures on their way from the Worker. */
interface PictureJob {
  job: number;
  /** Those that have come, each at its place in the list. */
  bitmaps: (ImageBitmap | null)[];
  /** How many have not. */
  left: number;
  resolve(bitmaps: ImageBitmap[]): void;
  reject(reason: Error): void;
}

/** One source of music: its buffer once it is decoded, null while it is on its way. */
interface Music {
  buffer: AudioBuffer | null;
}

/** The music as it is sounding: its nodes, and where it was started. */
interface Sound {
  nodes: AudioNode[];
  sources: AudioBufferSourceNode[];
  /** The context's time it was started for, and the timeline position (seconds) whose sound the context makes then. It is heard `latencyOf` later. */
  time: number;
  position: number;
  /** The last value seen on the context's clock, and the wall time it was first seen at: `-Infinity` until the clock has moved. */
  clock: number;
  clockAt: number;
}

export class Player {
  /** The engine's Worker. The exporter posts its job through it and listens for its own answers. */
  readonly worker: Worker;

  /** Where sources are fetched from, as an absolute address. */
  private readonly mediaBase: string;
  /** Whether the playhead's frame is drawn, and the music loaded. */
  private readonly preview: boolean;
  private readonly listeners: Record<PlayerEvent, Set<(data: unknown) => void>> = { frame: new Set(), state: new Set(), error: new Set() };
  private readonly whenReady: Promise<PlayerInfo>;
  /** How to settle `whenReady`; null once it is settled. */
  private answer: { resolve(info: PlayerInfo): void; reject(reason: Error): void } | null = null;

  private timeline: Timeline | null = null;
  /** The playhead. */
  private current = 0;
  /** The clock of the playback under way; null while paused. */
  private clock: PlayClock | null = null;
  /** Whether playback has only just begun, from rest or from a seek, and no frame has gone by since: the one moment the picture may wait for the sound. */
  private fresh = false;
  /** When playback began, on the wall clock. */
  private began = 0;
  private animation = 0;
  private disposed = false;

  /** The pictures being drawn: of each kind those last asked for. */
  private readonly pictures = new Map<PictureKind, PictureJob>();
  /** Counts the calls for pictures. */
  private jobs = 0;
  /** Why the Worker will never answer anything: its script could not be loaded. Null while it might. */
  private deaf: string | null = null;

  /** Made when a timeline first has music. A browser may keep it suspended until the user has acted. */
  private context: AudioContext | null = null;
  /** The music of the current timeline by source ID: decoded, or still on its way. One that failed is forgotten, to be tried with the next timeline. */
  private readonly music = new Map<string, Music>();
  private sound: Sound | null = null;
  /** Stops the fetches under way when the player is disposed of. Its signal is `gone`. */
  private readonly stop = new AbortController();

  /**
   * Starts the Worker at `workerUrl` (the engine's worker module, as a module
   * Worker) and hands it the canvas, for good: a canvas can be given to one
   * player only, and stays the Worker's after `dispose`. The canvas's own size
   * changes with the quality being drawn, so give it a size on the page in
   * CSS.
   *
   * `mediaBase` is the address a source's ID is appended to and `fontsBase`
   * the folder of the bundled fonts; both may be relative to the page.
   *
   * `preview: false` is for a page that is there for its pictures
   * (`renderBoard`, `renderStills`): the canvas stays empty and no music is
   * loaded. A frame nobody sees can cost more than all the pictures, since it
   * is drawn at the full size of the piece.
   */
  constructor(canvas: HTMLCanvasElement, opts: { mediaBase: string; fontsBase: string; workerUrl: URL; preview?: boolean | undefined }) {
    this.mediaBase = new URL(opts.mediaBase, document.baseURI).href;
    this.preview = opts.preview !== false;
    const fontsBase = new URL(opts.fontsBase, document.baseURI).href;
    this.whenReady = new Promise<PlayerInfo>((resolve, reject) => {
      this.answer = { resolve, reject };
    });
    // A host that never asks is not an unhandled rejection.
    this.whenReady.catch(() => undefined);

    this.worker = new Worker(opts.workerUrl, { type: "module", name: "videoscript-engine" });
    this.worker.addEventListener("message", this.onMessage);
    this.worker.addEventListener("error", this.onWorkerError);
    this.worker.addEventListener("messageerror", this.onMessageError);
    let offscreen: OffscreenCanvas;
    try {
      offscreen = canvas.transferControlToOffscreen();
    } catch (err) {
      this.worker.terminate();
      throw new Error(`the canvas cannot be handed to the engine's Worker (it has been drawn on, or belongs to another player): ${describe(err)}`);
    }
    this.post({ t: "init", canvas: offscreen, mediaBase: this.mediaBase, fontsBase }, [offscreen]);
    for (const action of USER_ACTIONS) window.addEventListener(action, this.wake, { capture: true, passive: true });
  }

  /**
   * Aborted when the player is disposed of. For whoever works with the Worker
   * directly, as the exporter does: from then on nothing answers.
   */
  get gone(): AbortSignal {
    return this.stop.signal;
  }

  /**
   * Resolves with the GPU the Worker draws with, once it can draw. Rejects
   * when it cannot: no WebGL2, the bundled fonts cannot be loaded, the Worker
   * did not start, or the player was disposed of first. Timelines and seeks
   * given before it resolves are kept and drawn when it does.
   */
  ready(): Promise<PlayerInfo> {
    return this.whenReady;
  }

  /** The playhead: the frame last asked for, or the frame the clock is at while playing. */
  get frame(): number {
    return this.current;
  }

  get playing(): boolean {
    return this.clock !== null;
  }

  /**
   * Shows a timeline: the first one, or a new version of the piece. The
   * playhead stays on its frame, held to the new length, and that frame is
   * drawn again. Playback carries on: undisturbed when the piece has the rate
   * and the music it had, from the playhead's frame when either is new. If
   * the new piece has no frame left to play, playback stops.
   */
  setTimeline(tl: Timeline): void {
    if (this.disposed) return;
    this.callOff("the timeline was replaced");
    const before = this.timeline;
    const kept = this.current;
    this.timeline = tl;
    this.current = clampFrame(this.current, tl.duration);
    this.post({ t: "timeline", timeline: tl });
    if (this.preview) this.loadMusic(tl);
    if (this.clock) {
      if (!playable(tl)) {
        this.halt();
        return;
      }
      const undisturbed = before !== null && this.current === kept && before.fps === tl.fps && sameMusic(before.audio, tl.audio);
      if (!undisturbed) {
        // Another rate, other music or another frame: the clock and the music start again from the frame.
        this.silence();
        this.clock.reset(this.current / tl.fps, performance.now());
        this.fresh = true;
      }
    }
    this.request();
  }

  /**
   * Starts playing from the playhead; from the first frame when the playhead
   * is on the last one, since there is nothing after it to play. Does nothing
   * while playing, and nothing without a timeline that has frames.
   */
  play(): void {
    const tl = this.timeline;
    if (this.disposed || this.clock || !tl || !playable(tl)) return;
    if (this.current >= clampFrame(Number.POSITIVE_INFINITY, tl.duration)) this.current = 0;
    this.began = performance.now();
    this.clock = new PlayClock(this.current / tl.fps, this.began);
    this.fresh = true;
    // Play is most often a user's action, the one thing that lets a held context start.
    this.wake();
    this.request();
    this.animation = requestAnimationFrame(this.tick);
    this.emit("state", { playing: true, frame: this.current });
  }

  /** Stops playing and draws the frame the playhead is on at final quality. Does nothing while paused. */
  pause(): void {
    if (this.disposed || !this.clock) return;
    this.halt();
  }

  /**
   * Moves the playhead to a frame and draws it: at final quality while
   * paused, and while playing at play quality, with playback carrying on from
   * there. A frame outside the timeline is the nearest one in it, a time
   * inside a frame is that frame, and a value that is no number is ignored.
   * Before there is a timeline the frame is kept for the one that comes.
   */
  seek(frame: number): void {
    if (this.disposed || typeof frame !== "number" || Number.isNaN(frame)) return;
    const tl = this.timeline;
    this.current = tl ? clampFrame(frame, tl.duration) : Math.max(0, Math.floor(frame));
    if (this.clock && tl) {
      this.silence();
      this.clock.reset(this.current / tl.fps, performance.now());
      this.fresh = true;
    }
    this.request();
  }

  /**
   * Draws storyboard panels: the frame of each, in the sketch look and at half
   * size, on a canvas apart from the player's. The preview is not disturbed,
   * and the playhead can be moved and played meanwhile.
   *
   * Resolves with a bitmap for every panel, in the order of the list. They are
   * the caller's: close them when they are no longer needed. A panel whose
   * frame is outside the timeline shows the nearest one in it.
   *
   * Rejects with an error named "AbortError" when the work is called off: by
   * another call (only the newest storyboard is drawn), by `setTimeline`, or
   * by `dispose`. Rejects with any other error when the panels cannot be
   * drawn. It always settles, and a rejected call leaves no bitmap behind.
   */
  renderBoard(panels: readonly Panel[]): Promise<ImageBitmap[]> {
    return this.draw("board", panels.map((panel) => panel.frame));
  }

  /**
   * Draws single frames as the video has them, or, when `width` is less than
   * the piece's, that many pixels wide. Otherwise it is as `renderBoard`, and
   * the two do not get in each other's way.
   */
  renderStills(frames: readonly number[], width?: number): Promise<ImageBitmap[]> {
    return this.draw("stills", [...frames], width);
  }

  /** Calls `cb` with the event's data (see `PlayerEvent`) every time the event happens. Returns a function that stops it. */
  on(event: PlayerEvent, cb: (data: unknown) => void): () => void {
    const listeners = this.listeners[event];
    if (!listeners) throw new Error(`a player has no event "${String(event)}"`);
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  }

  /**
   * Stops everything: playback, the music, the Worker. Listeners hear nothing
   * more, and whoever waits on `ready` or on pictures is answered.
   * Harmless when called again; every other method does nothing afterwards.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.animation);
    this.clock = null;
    this.silence();
    this.stop.abort();
    this.music.clear();
    void this.context?.close().catch(() => undefined);
    this.context = null;
    for (const action of USER_ACTIONS) window.removeEventListener(action, this.wake, { capture: true });
    this.worker.removeEventListener("message", this.onMessage);
    this.worker.removeEventListener("error", this.onWorkerError);
    this.worker.removeEventListener("messageerror", this.onMessageError);
    this.worker.terminate();
    this.answer?.reject(new Error("the player was disposed of before it was ready"));
    this.answer = null;
    this.callOff("the player was disposed of");
    for (const listeners of Object.values(this.listeners)) listeners.clear();
  }

  private post(message: ToWorker, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, transfer);
  }

  /** Asks the Worker for the playhead's frame, at the quality the state calls for. */
  private request(): void {
    if (!this.timeline || !this.preview) return;
    this.post({ t: "seek", frame: this.current, quality: this.clock ? "play" : "final" });
  }

  private emit(event: PlayerEvent, data: unknown): void {
    for (const listener of [...this.listeners[event]]) {
      try {
        listener(data);
      } catch (err) {
        // A listener's own failure is the page's to hear of, and nobody else's to pay for.
        setTimeout(() => {
          throw err;
        }, 0);
      }
    }
  }

  private draw(kind: PictureKind, frames: number[], width?: number): Promise<ImageBitmap[]> {
    if (this.disposed) return Promise.reject(calledOff("the player has been disposed of"));
    const overtook = this.drop(kind, calledOff(`${CALLED[kind]} called off: ${OVERTAKEN[kind]}`));
    const job = ++this.jobs;
    const wanted: ToWorker = { t: "pictures", kind, job, frames, ...(width !== undefined && { width }) };
    if (frames.length === 0) {
      // Nothing to draw; but the Worker may still be at those before.
      if (overtook) this.post(wanted);
      return Promise.resolve([]);
    }
    if (this.deaf !== null) return Promise.reject(new Error(this.deaf));
    if (!this.timeline) return Promise.reject(new Error("there is no timeline to draw"));
    return new Promise((resolve, reject) => {
      this.pictures.set(kind, { job, bitmaps: frames.map(() => null), left: frames.length, resolve, reject });
      this.post(wanted);
    });
  }

  /** Ends the pictures of a kind that are being drawn, if any are, with this reason. True when some were. */
  private drop(kind: PictureKind, reason: Error): boolean {
    const mine = this.pictures.get(kind);
    if (!mine) return false;
    this.pictures.delete(kind);
    for (const bitmap of mine.bitmaps) bitmap?.close();
    mine.reject(reason);
    return true;
  }

  /** Ends all pictures that are being drawn because of something that has happened. */
  private callOff(why: string): void {
    for (const kind of [...this.pictures.keys()]) this.drop(kind, calledOff(`${CALLED[kind]} called off: ${why}`));
  }

  /** The kind and the job that a number is of, while it is being drawn. */
  private jobOf(job: number): [PictureKind, PictureJob] | undefined {
    return [...this.pictures].find(([, mine]) => mine.job === job);
  }

  /** A picture has come. One of a job that was called off is let go of. */
  private takePicture(job: number, index: number, bitmap: ImageBitmap): void {
    const [kind, mine] = this.jobOf(job) ?? [];
    if (!kind || !mine || mine.bitmaps[index] !== null) {
      bitmap.close();
      return;
    }
    mine.bitmaps[index] = bitmap;
    if (--mine.left > 0) return;
    this.pictures.delete(kind);
    mine.resolve(mine.bitmaps as ImageBitmap[]);
  }

  /** Something failed. Before the Worker is ready, that is why it will not be. */
  private fail(message: string): void {
    this.answer?.reject(new Error(message));
    this.answer = null;
    this.emit("error", { message });
  }

  private readonly onMessage = (event: MessageEvent<FromWorker>): void => {
    const message = event.data;
    switch (message.t) {
      case "ready":
        this.answer?.resolve(message.info);
        this.answer = null;
        break;
      case "frame":
        this.emit("frame", { frame: message.frame, ms: message.ms });
        break;
      case "error":
        this.fail(message.message);
        break;
      case "picture":
        this.takePicture(message.job, message.index, message.bitmap);
        break;
      case "picturesFailed": {
        const [kind] = this.jobOf(message.job) ?? [];
        if (kind) this.drop(kind, new Error(message.message));
        break;
      }
      default:
        // The answers to an export are for whoever posted the job.
        break;
    }
  };

  private readonly onWorkerError = (event: ErrorEvent): void => {
    const message = event.message ? `the engine's Worker failed: ${event.message}` : "the engine's Worker could not be started";
    // Before it was ready, a failure like this is of its script: nothing in it is listening.
    if (this.answer) this.deaf = message;
    for (const kind of [...this.pictures.keys()]) this.drop(kind, new Error(message));
    this.fail(message);
  };

  private readonly onMessageError = (): void => {
    const message = "a message from the engine's Worker could not be read";
    // It may have been a picture: one that never comes would be waited for without end.
    for (const kind of [...this.pictures.keys()]) this.drop(kind, new Error(message));
    this.fail(message);
  };

  /** Stops playing where the playhead is, and has that frame drawn as a still. */
  private halt(): void {
    cancelAnimationFrame(this.animation);
    this.clock = null;
    this.silence();
    this.request();
    this.emit("state", { playing: false, frame: this.current });
  }

  /** One animation frame of playback: reads the clock and asks for the frame it is at. */
  private readonly tick = (): void => {
    const tl = this.timeline;
    const clock = this.clock;
    if (!tl || !clock) return;
    const position = this.keepTime(clock, tl, performance.now());
    // A hair over, so that a position that is a frame's start but for rounding is that frame.
    const frame = Math.floor(position * tl.fps + 1e-6);
    if (frame >= tl.duration) {
      // The last frame has had its time.
      this.current = clampFrame(frame, tl.duration);
      this.halt();
      return;
    }
    // The clock never runs backwards, so a frame is asked for once, when the playhead first reaches it.
    if (frame > this.current) {
      this.current = frame;
      this.fresh = false;
      this.request();
    }
    this.animation = requestAnimationFrame(this.tick);
  };

  /**
   * Where playback is at wall time `now`, in seconds, after seeing to the
   * music: it is started when it can sound and is not sounding, the clock is
   * eased toward what is heard of it while it runs, and it is started again at
   * the playhead when the two have come apart. The playhead does not wait for
   * music that cannot sound yet, but for the moment a context takes to start
   * when it is played for the first time.
   */
  private keepTime(clock: PlayClock, tl: Timeline, now: number): number {
    const context = this.context;
    const sound = this.sound;
    if (sound && context) {
      const time = context.currentTime;
      if (time !== sound.clock) {
        sound.clock = time;
        sound.clockAt = now;
      }
      if (context.state !== "running") {
        this.silence();
      } else if (now - sound.clockAt <= STALL_MS && !clock.follow(now, sound.position + (time - latencyOf(context) - sound.time))) {
        // The context's clock stood still for a while, or jumped, or the sound comes out somewhere else now, sooner or
        // later than before. The picture went on; the music joins it again below.
        this.silence();
      }
    }
    if (!this.sound && context && !this.musicOnItsWay()) {
      if (this.fresh && this.starting(context) && now - this.began < START_PATIENCE_MS) clock.reset(this.current / tl.fps, now);
      else if (context.state === "running") this.sing(context, tl, clock, now);
    }
    return clock.at(now);
  }

  /** Whether a context is on its way to sounding for the first time. One that the browser holds back until the user has acted is not. */
  private starting(context: AudioContext): boolean {
    return context.currentTime < AUDIO_SETTLES && this.music.size > 0 && (context.state === "running" || navigator.userActivation?.hasBeenActive !== false);
  }

  /** Whether some music of the current timeline is still being fetched or decoded. The music starts when all of it can. */
  private musicOnItsWay(): boolean {
    for (const entry of this.music.values()) if (entry.buffer === null) return true;
    return false;
  }

  /**
   * Starts every clip of the timeline whose music is decoded, in step with the
   * picture. What is started at wall time `now` is made `AUDIO_LEAD` later and
   * heard later still.
   *
   * While the picture runs, the music starts from where the picture will be by
   * the time it is heard. When playback has only just begun it is the other way
   * round: the music starts from the playhead, to the sample, and the picture
   * holds its frame until the first sound of it is out. Else the beat a piece
   * opens on would be cut off every time it is played.
   *
   * A clip is started for as long as the piece lasts and no longer. In a page
   * that is not looked at nothing here runs at the last frame.
   */
  private sing(context: AudioContext, tl: Timeline, clock: PlayClock, now: number): void {
    const time = context.currentTime + AUDIO_LEAD;
    const lag = AUDIO_LEAD + latencyOf(context);
    const playhead = this.current / tl.fps;
    const clips = (tl.audio ?? []).flatMap((clip) => {
      const buffer = this.music.get(clip.source)?.buffer;
      return buffer ? [{ clip, buffer }] : [];
    });
    /** Where a clip is started from to be in place at `position`; null when it is over by then, or the piece is. */
    const startOf = (clip: AudioClip, buffer: AudioBuffer, position: number) => {
      const { delay, offset } = clipStart(clip, tl.fps, position);
      const left = tl.duration / tl.fps - position - delay;
      return offset >= 0 && offset < buffer.duration && left > 0 ? { delay, offset, left } : null;
    };
    const waits = this.fresh && clips.some(({ clip, buffer }) => startOf(clip, buffer, playhead)?.delay === 0);
    const position = waits ? playhead : clock.at(now) + lag;

    const nodes: AudioNode[] = [];
    const sources: AudioBufferSourceNode[] = [];
    for (const { clip, buffer } of clips) {
      const start = startOf(clip, buffer, position);
      if (!start) continue;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      gain.gain.value = gainOf(clip.gainDb);
      source.connect(gain);
      gain.connect(context.destination);
      source.start(time + start.delay, start.offset, start.left);
      sources.push(source);
      nodes.push(source, gain);
    }
    if (sources.length === 0) return;
    if (waits) clock.reset(playhead - lag, now);
    this.fresh = false;
    this.sound = { nodes, sources, time, position, clock: context.currentTime, clockAt: Number.NEGATIVE_INFINITY };
  }

  /** Stops the music that is sounding, if any. */
  private silence(): void {
    const sound = this.sound;
    if (!sound) return;
    this.sound = null;
    for (const source of sound.sources) {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
    for (const node of sound.nodes) node.disconnect();
  }

  /** Asks a suspended context to start. It will when the browser lets it: at once, or at the user's next action. */
  private readonly wake = (): void => {
    const context = this.context;
    if (context && context.state === "suspended") void context.resume().catch(() => undefined);
  };

  /** Fetches and decodes the music of a timeline that is not here yet, and lets go of what the timeline no longer uses. */
  private loadMusic(tl: Timeline): void {
    const wanted = new Set<string>();
    // A source the compiler marked missing has no file: the piece is silent there.
    for (const clip of tl.audio ?? []) if (!clip.source.startsWith(MISSING_PREFIX)) wanted.add(clip.source);
    for (const id of [...this.music.keys()]) if (!wanted.has(id)) this.music.delete(id);
    for (const id of wanted) {
      if (this.music.has(id)) continue;
      const entry: Music = { buffer: null };
      this.music.set(id, entry);
      const name = tl.sources?.[id]?.path ?? id;
      this.fetchMusic(id).then(
        (buffer) => {
          entry.buffer = buffer;
        },
        (err: unknown) => {
          // Music the piece has dropped meanwhile is nobody's loss.
          if (this.disposed || this.music.get(id) !== entry) return;
          // Forgotten, so that the next timeline tries again; until then the piece plays without it.
          this.music.delete(id);
          this.emit("error", { message: `could not load the music ${name}: ${describe(err)}` });
        },
      );
    }
  }

  /** One source, fetched and decoded. The context is made here, the first time there is music to decode. */
  private async fetchMusic(id: string): Promise<AudioBuffer> {
    this.context ??= new AudioContext({ latencyHint: "interactive" });
    const context = this.context;
    const response = await fetch(sourceUrl(this.mediaBase, id), { signal: this.stop.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await context.decodeAudioData(await response.arrayBuffer());
  }
}
