// Stand-ins for the browser's encoder and video frames, for export-worker.ts: the browser's own,
// counted, and made to fail when the Worker's address asks for it:
//
//   #fail=N   the encoder breaks down at the N-th frame the Worker gives it, once, the way a
//             real one does: it closes, and its error comes out of band
//   #hang=N   from the N-th frame on the encoder takes frames and never answers again
//   #hurry=1  waits of ten seconds and more take a hundredth of the time
//   #full=N   the GPU has no room for the N-th texture of an export, once: it keeps nothing of
//             it and draws on, and says so only to who asks for its errors, as a real one does
//
// What it has counted so far it says on the BroadcastChannel "vs-export-stats" to whoever
// posts "?" there.

export interface ExportStats {
  /** Encoders made, and how many of them are not closed. */
  encoders: number;
  encodersOpen: number;
  /** Frames given to an encoder. */
  encoded: number;
  /** The most frames that were waiting for an encoder right after one was given to it. */
  mostQueued: number;
  /** Video frames that were made and not closed: now, and the most at any time. */
  framesOpen: number;
  mostFramesOpen: number;
  /** WebGL contexts made in the Worker, and how many of them have been given back. */
  contexts: number;
  contextsLost: number;
}

const flags = new URLSearchParams(self.location.hash.slice(1));
const failAt = Number(flags.get("fail") ?? Number.POSITIVE_INFINITY);
const hangAt = Number(flags.get("hang") ?? Number.POSITIVE_INFINITY);
const fullAt = Number(flags.get("full") ?? Number.POSITIVE_INFINITY);

const stats: ExportStats = { encoders: 0, encodersOpen: 0, encoded: 0, mostQueued: 0, framesOpen: 0, mostFramesOpen: 0, contexts: 0, contextsLost: 0 };
const channel = new BroadcastChannel("vs-export-stats");
channel.onmessage = (event) => {
  if (event.data === "?") channel.postMessage({ ...stats });
};

if (flags.get("hurry") === "1") {
  const setTimer = self.setTimeout.bind(self);
  self.setTimeout = ((work: () => void, ms = 0) => setTimer(work, ms >= 10_000 ? ms / 100 : ms)) as typeof self.setTimeout;
}

const RealEncoder = self.VideoEncoder;
self.VideoEncoder = class extends RealEncoder {
  private readonly broken: (error: DOMException) => void;
  private stuck = false;
  private counted = true;

  constructor(init: VideoEncoderInit) {
    super(init);
    this.broken = init.error;
    stats.encoders++;
    stats.encodersOpen++;
  }

  private gone(): void {
    if (this.counted) stats.encodersOpen--;
    this.counted = false;
  }

  override get encodeQueueSize(): number {
    return this.stuck ? 1000 : super.encodeQueueSize;
  }

  override encode(frame: VideoFrame, options?: VideoEncoderEncodeOptions): void {
    stats.encoded++;
    if (stats.encoded === failAt) {
      this.close();
      setTimeout(() => this.broken(new DOMException("Encoding error.", "EncodingError")), 5);
      return;
    }
    if (stats.encoded >= hangAt) this.stuck = true;
    if (this.stuck) return;
    super.encode(frame, options);
    stats.mostQueued = Math.max(stats.mostQueued, super.encodeQueueSize);
  }

  override flush(): Promise<void> {
    return this.stuck ? new Promise(() => undefined) : super.flush();
  }

  override close(): void {
    this.gone();
    super.close();
  }
};

const RealFrame = self.VideoFrame;
self.VideoFrame = class extends RealFrame {
  private open = true;

  constructor(...args: ConstructorParameters<typeof RealFrame>) {
    super(...args);
    stats.framesOpen++;
    stats.mostFramesOpen = Math.max(stats.mostFramesOpen, stats.framesOpen);
  }

  override close(): void {
    if (this.open) stats.framesOpen--;
    this.open = false;
    super.close();
  }
} as unknown as typeof RealFrame;

/** The textures given to exports so far. */
let textures = 0;

function runOutOfRoom(gl: WebGL2RenderingContext): void {
  const texImage2D = gl.texImage2D.bind(gl) as (...args: unknown[]) => void;
  const getError = gl.getError.bind(gl);
  let full = false;
  gl.texImage2D = ((...args: unknown[]) => {
    if (++textures === fullAt) full = true;
    else texImage2D(...args);
  }) as typeof gl.texImage2D;
  gl.getError = () => {
    if (!full) return getError();
    full = false;
    return gl.OUT_OF_MEMORY;
  };
}

const getContext = OffscreenCanvas.prototype.getContext;
OffscreenCanvas.prototype.getContext = function (this: OffscreenCanvas, ...args: unknown[]) {
  const context = (getContext as (...a: unknown[]) => unknown).apply(this, args);
  if (args[0] === "webgl2" && context) {
    stats.contexts++;
    this.addEventListener("webglcontextlost", () => stats.contextsLost++);
    // The first context of the Worker is the preview's.
    if (stats.contexts > 1) runOutOfRoom(context as WebGL2RenderingContext);
  }
  return context;
} as typeof getContext;
