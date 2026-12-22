import { frameRecipe, layerIndex, videoSize, type ExportSettings, type Segment, type Timeline } from "@videoscript/lang";
import { BufferTarget, EncodedPacket, EncodedVideoPacketSource, Mp4OutputFormat, Output } from "mediabunny";
import { AssetPool, MISSING_PREFIX, imagesIn } from "./assets.js";
import { encoderConfig, encoderProblem, sizeProblem } from "./encoder.js";
import { loadFonts } from "./fonts.js";
import { gpuProblem } from "./gl/context.js";
import { NV12_COLOUR, Nv12Reader, packedNv12 } from "./gl/nv12.js";
import { sourceUrl, type ExportJob, type FromWorker } from "./protocol.js";
import { RasterCache } from "./raster-cache.js";
import { QUALITY_DRAFT, QUALITY_FINAL, Renderer, type Quality } from "./renderer.js";

/**
 * The export's half in the engine's Worker: draws the segments of a job frame
 * by frame at final quality, or as a draft, encodes each into an MP4 file of
 * its own, and hands it over. In the mode "raw" it hands over the frames
 * themselves, for FFmpeg to encode: the same pictures, to the byte, that the
 * browser's encoder would have been given.
 *
 * What is handed over is kept under the segment's hash and trusted from then
 * on, by exports weeks from now. So nothing is made do with: a picture that
 * cannot be had, or is not the one the timeline names, a frame the encoder has
 * lost, a GPU that was reset, each ends the export with an error, and the
 * segment it happened in is never handed over.
 *
 * It has a canvas, a renderer, textures and images of its own, so what the
 * preview shows is not touched. The two share the Worker's one thread, and a
 * frame is what the export draws at a time: between two of them whatever has
 * come in for the preview has its turn.
 */

/** Where to fetch from, as the Worker was told, and how the page keeps up. */
export interface ExportEnv {
  mediaBase: string;
  fontsBase: string;
  /** Resolves when another segment (in the mode "raw": another frame) may be drawn: the page has not too many on hand. Always, when left out. */
  room?(): Promise<void>;
}

/** The budget for an export's textures. The preview has its own beside it. */
const TEXTURE_BYTES = 256 * 1024 * 1024;
/** How many frames may wait for the encoder: enough that it never waits for the next, and no more, since each is a whole picture in memory. */
const MAX_QUEUED = 3;
/**
 * How many times a segment's first frame is encoded before the segment begins,
 * for nothing but the encoder's sake. An encoder starts out careful with its
 * bits and learns what it can afford within a few frames; a segment is two
 * seconds, so without this every other second of a flat background would begin
 * a few levels off its colour and then slide back. Measured on Intel's encoder:
 * six are enough, and the key frame then gets eight times the bits.
 */
const LEAD_IN = 12;
/** How long the encoder may be waited for without a sign of life. */
const STALL_MS = 30_000;

/** What a failed export can be followed by. Segments that were done are in the cache. */
const AGAIN = "Export again: what has been drawn so far is kept.";

const describe = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** The browser's encoder has failed, or cannot do the piece. FFmpeg may still: that is what the mode "raw" is for. */
export class EncoderFailure extends Error {}

/** The export was called off. Nobody is told: whoever did it knows. */
class CalledOff extends Error {}

/** Lets everything else the Worker has to do have its turn. */
class Turns {
  private readonly channel = new MessageChannel();
  private readonly waiting: (() => void)[] = [];

  constructor() {
    this.channel.port1.onmessage = () => this.waiting.shift()?.();
  }

  /** Resolves after every message already in the Worker's queue has been handled. */
  next(): Promise<void> {
    return new Promise((resolve) => {
      this.waiting.push(resolve);
      this.channel.port2.postMessage(null);
    });
  }

  close(): void {
    this.channel.port1.close();
  }
}

// ---------------------------------------------------------------------------
// The images
// ---------------------------------------------------------------------------

/** The images a segment shows, by source ID. One that the compiler already marked missing is not among them: its placeholder is part of the timeline. */
function imagesOf(tl: Timeline, segment: Segment): Set<string> {
  const ids = new Set<string>();
  for (const layer of tl.layers) {
    if (layer.kind === "image" && layer.source !== null && !layer.source.startsWith(MISSING_PREFIX) && layer.start < segment.end && layer.end > segment.start) ids.add(layer.source);
  }
  return ids;
}

/** What the user calls a source: its path, as the script has it. */
const nameOf = (tl: Timeline, id: string): string => tl.sources[id]?.path ?? id;

/**
 * Fetches the file behind a source and makes sure that it is the one: an ID is
 * the beginning of the SHA-256 of the file's bytes. The server answers by the
 * name of a file, and takes a moment to notice when another is put in its
 * place; a picture drawn from that would be kept under the wrong hash.
 */
async function fetchSource(tl: Timeline, id: string, mediaBase: string): Promise<Blob> {
  const name = nameOf(tl, id);
  let response: Response;
  let bytes: ArrayBuffer;
  try {
    response = await fetch(sourceUrl(mediaBase, id));
    bytes = await response.arrayBuffer();
  } catch (err) {
    throw new Error(`The image ${name} could not be fetched from the server (${describe(err)}). Export again.`);
  }
  if (!response.ok) throw new Error(`The image ${name} cannot be read (status ${response.status}): its file is gone, or has changed since the project was read. Check the file and export again.`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (!hash.startsWith(id)) throw new Error(`The image ${name} has changed since the project was read. Export again, once the preview shows the new one.`);
  return new Blob([bytes], { type: response.headers.get("Content-Type") ?? "" });
}

// ---------------------------------------------------------------------------
// The pictures
// ---------------------------------------------------------------------------

/** Draws the frames of a timeline for a video of it, on a canvas of its own, and reads them back for an encoder. */
class FrameDrawer {
  private readonly canvas = new OffscreenCanvas(1, 1);
  private readonly renderer = new Renderer(this.canvas);
  private readonly cache = new RasterCache(this.renderer.gl, TEXTURE_BYTES);
  private readonly reader: Nv12Reader;
  private readonly quality: Quality;
  private readonly size: { width: number; height: number };
  private readonly index;
  /** The images of the segment being drawn, decoded, and which they are. */
  private pool: AssetPool | null = null;
  private pooled: ReadonlySet<string> = new Set();

  /** `images` has the address of every image that will be shown, by source ID. */
  constructor(private readonly tl: Timeline, scale: ExportSettings["scale"], private readonly images: ReadonlyMap<string, string>) {
    this.quality = scale === 1 ? QUALITY_FINAL : QUALITY_DRAFT;
    this.size = videoSize(tl, scale);
    this.index = layerIndex(tl);
    this.reader = new Nv12Reader(this.renderer.gl, this.size.width, this.size.height);
  }

  get layout(): PlaneLayout[] {
    return this.reader.layout;
  }

  /** A copy of a drawn frame, with nothing between its rows. */
  packed(bytes: Uint8Array): ArrayBuffer {
    return packedNv12(bytes, this.reader.stride, this.size.width, this.size.height);
  }

  /** Makes ready for the frames of a segment. Images decoded for the one before are let go of, unless this one has no others: a piece of a hundred pictures never has them all in memory. */
  turnTo(segment: Segment): void {
    const wanted = imagesOf(this.tl, segment);
    if (this.pool && [...wanted].every((id) => this.pooled.has(id))) return;
    this.pool?.dispose();
    this.pool = new AssetPool({ urlFor: (id) => this.images.get(id)! });
    this.pooled = wanted;
  }

  /** One frame of the segment as NV12. The bytes are good until the next call. */
  async draw(frame: number): Promise<Uint8Array> {
    const { tl, pool, renderer, canvas, quality, size } = this;
    if (!pool) throw new Error("no segment was turned to");
    const recipe = frameRecipe(tl, frame, this.index);
    await pool.prepare(recipe);
    for (const source of imagesIn(recipe.picture)) {
      if (source.startsWith(MISSING_PREFIX)) continue;
      // The preview draws a placeholder for it. Here it would be in the video for good.
      if (pool.image(source) === null) throw new Error(`The image ${nameOf(tl, source)} cannot be decoded by this browser. Save it as a PNG or a JPEG and export again.`);
    }
    renderer.render(recipe, this.cache.lookupFor(recipe, quality, (id) => pool.image(id)), quality, size);
    const bytes = this.reader.read();
    // Asked last: whatever came of a context that was lost on the way is not the picture.
    if (renderer.gl.isContextLost()) throw new Error(`The GPU was reset while the video was being drawn. ${AGAIN}`);
    // A layer the GPU had no room for is missing from the picture, and nothing else says so.
    const problem = gpuProblem(renderer.gl);
    if (problem) throw new Error(`The GPU ${problem} while the video was being drawn. Close what else uses it (games, other videos). ${AGAIN}`);
    if (canvas.width !== size.width || canvas.height !== size.height) throw new Error(`This GPU cannot draw a picture of ${size.width}x${size.height}. Make the piece smaller in the project line and export again.`);
    return bytes;
  }

  dispose(): void {
    this.pool?.dispose();
    this.reader.dispose();
    this.cache.dispose();
    this.renderer.dispose();
    // At once, not when the canvas is collected: a browser has room for a few contexts only, and takes back the oldest
    // for a new one. That would be the preview's.
    this.renderer.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

// ---------------------------------------------------------------------------
// The encoder
// ---------------------------------------------------------------------------

/**
 * One segment on its way through the browser's encoder. Each has an encoder of
 * its own, so that a segment is the same whether or not others were drawn
 * before it.
 *
 * An encoder's errors come out of band, and a broken one never answers what it
 * was asked before. So everything that waits for it here waits for its failure
 * as well, and for no longer than it shows signs of life.
 */
class SegmentEncoder {
  private readonly encoder: VideoEncoder;
  /** The segment's frames, encoded, as they came out. */
  private readonly packets: EncodedPacket[] = [];
  /** What a decoder has to be told. It comes with the first chunk, which is one of the lead-in. */
  private meta: EncodedVideoChunkMetadata | undefined;
  private failure: Error | null = null;
  /** Rejects when the encoder fails. */
  private readonly broken: Promise<never>;
  private reject!: (reason: Error) => void;
  private patience: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly config: VideoEncoderConfig, private readonly fps: number) {
    this.broken = new Promise<never>((_, reject) => (this.reject = reject));
    // It may fail while nobody waits: the next call says so.
    this.broken.catch(() => undefined);
    this.encoder = new VideoEncoder({
      output: (chunk, meta) => {
        // An encoder counts in whole microseconds. The frame it means is certain, and its time is the frame's.
        const index = Math.round((chunk.timestamp * fps) / 1e6) - LEAD_IN;
        if (meta?.decoderConfig) this.meta = meta;
        if (index >= 0) this.packets.push(EncodedPacket.fromEncodedChunk(chunk).clone({ timestamp: index / fps, duration: 1 / fps }));
        if (this.patience !== null) this.arm();
      },
      error: (error) => this.fail(`stopped working (${error.message.replace(/\.$/, "")})`),
    });
    this.encoder.configure(config);
  }

  /** Encodes the segment's frame `index`, and resolves when there is room for the next. The bytes are copied. */
  async add(bytes: Uint8Array, layout: PlaneLayout[], index: number): Promise<void> {
    for (let i = index === 0 ? 0 : LEAD_IN; i < LEAD_IN; i++) await this.encode(bytes, layout, i, i === 0);
    // Segments are joined as they are, so each has to begin with a picture that needs no other.
    await this.encode(bytes, layout, LEAD_IN + index, index === 0);
  }

  /** Hands the encoder its frame number `count`, the lead-in counted. */
  private async encode(bytes: Uint8Array, layout: PlaneLayout[], count: number, keyFrame: boolean): Promise<void> {
    if (this.failure) throw this.failure;
    const { width, height } = this.config;
    const at = (i: number): number => Math.round((i * 1e6) / this.fps);
    const frame = new VideoFrame(bytes as Uint8Array<ArrayBuffer>, {
      format: "NV12", codedWidth: width, codedHeight: height, layout, colorSpace: NV12_COLOUR,
      timestamp: at(count), duration: at(count + 1) - at(count),
    });
    try {
      this.encoder.encode(frame, { keyFrame });
    } catch (err) {
      // It has broken down since the last frame. The reason comes out of band, and may still be on its way.
      await Promise.race([this.broken, new Promise((resolve) => setTimeout(resolve, 1000))]).catch(() => undefined);
      this.fail(`stopped working (${describe(err)})`);
      throw this.failure ?? err;
    } finally {
      frame.close();
    }
    while (this.encoder.encodeQueueSize > MAX_QUEUED) {
      await this.wait(new Promise((resolve) => this.encoder.addEventListener("dequeue", resolve, { once: true })));
    }
  }

  /** Has the encoder finish and returns the segment as an MP4 file. `frames` is how many it was given. */
  async finish(frames: number): Promise<ArrayBuffer> {
    if (this.failure) throw this.failure;
    await this.wait(this.encoder.flush());
    if (this.packets.length !== frames) throw new EncoderFailure(`The video encoder lost ${frames - this.packets.length} of ${frames} frames. ${AGAIN}`);
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const track = new EncodedVideoPacketSource("avc");
    output.addVideoTrack(track, { frameRate: this.fps });
    await output.start();
    for (const [i, packet] of this.packets.entries()) await track.add(packet, i === 0 ? this.meta : undefined);
    await output.finalize();
    return target.buffer!;
  }

  close(): void {
    this.disarm();
    if (this.encoder.state !== "closed") this.encoder.close();
  }

  private fail(what: string): void {
    this.failure ??= new EncoderFailure(`The video encoder ${what}. ${AGAIN} If it goes on, restart the browser.`);
    this.reject(this.failure);
  }

  private async wait(work: Promise<unknown>): Promise<void> {
    this.arm();
    try {
      await Promise.race([work, this.broken]);
    } catch (err) {
      // A flush that was cut short says so in its own words, which may come before the reason.
      throw this.failure ?? err;
    } finally {
      this.disarm();
    }
  }

  private arm(): void {
    this.disarm();
    this.patience = setTimeout(() => this.fail(`stopped answering for ${STALL_MS / 1000} seconds`), STALL_MS);
  }

  private disarm(): void {
    if (this.patience !== null) clearTimeout(this.patience);
    this.patience = null;
  }
}

// ---------------------------------------------------------------------------
// The job
// ---------------------------------------------------------------------------

/**
 * Draws and encodes the segments of a job, in order, and hands each over with
 * an `exportSegment`; the last is followed by `exportDone`. In the mode "raw"
 * every frame is handed over instead, with an `exportRaw`. `cancelled` is
 * asked at every frame: once it says yes nothing more is posted, and the call
 * resolves.
 *
 * Rejects, with words for the user, when a segment cannot be made as it should
 * be: with an `EncoderFailure` when it is the encoder's fault. Whatever it took
 * is given back by the time it settles.
 */
export async function runExport(job: ExportJob, env: ExportEnv, post: (message: FromWorker, transfer?: Transferable[]) => void, cancelled: () => boolean): Promise<void> {
  const { timeline: tl, segments, bitrate } = job;
  const goOn = (): void => {
    if (cancelled()) throw new CalledOff();
  };
  const turns = new Turns();
  const images = new Map<string, string>();
  let drawer: FrameDrawer | null = null;
  try {
    goOn();
    if (job.mode !== "encode" && job.mode !== "raw") throw new Error(`the engine's Worker cannot export in the mode "${String(job.mode)}"`);
    // A size that no H.264 video can have is nobody's fault but the piece's, whoever encodes. A draft could do with it,
    // and is no use when the video it is a draft of cannot be made.
    const size = sizeProblem(tl);
    if (size !== null) throw new Error(size);
    const format = { ...videoSize(tl, job.scale), fps: tl.fps };
    if (job.mode === "encode") {
      const problem = await encoderProblem(format, bitrate);
      if (problem !== null) throw new EncoderFailure(problem);
    }
    // Loaded long ago, when the Worker started; this makes sure.
    await loadFonts(env.fontsBase);
    // All images of the job before the first frame: one that is not there is said now, and not after minutes of drawing.
    for (const id of new Set(segments.flatMap((segment) => [...imagesOf(tl, segment)]))) {
      goOn();
      images.set(id, URL.createObjectURL(await fetchSource(tl, id, env.mediaBase)));
    }
    goOn();

    const config = encoderConfig(format, bitrate);
    const total = segments.reduce((sum, segment) => sum + segment.end - segment.start, 0);
    let done = 0;
    const pictures = (drawer = new FrameDrawer(tl, job.scale, images));
    /** Draws the frames of a segment one after another and gives each to `take`, whose bytes are good until it resolves. */
    const drawn = async (segment: Segment, take: (bytes: Uint8Array, frame: number) => Promise<void>): Promise<void> => {
      for (let frame = segment.start; frame < segment.end; frame++) {
        // Before it is drawn, not after: a frame that waits is one more in memory.
        if (job.mode === "raw") await env.room?.();
        await turns.next();
        goOn();
        const bytes = await pictures.draw(frame);
        goOn();
        await take(bytes, frame);
        goOn();
        post({ t: "exportProgress", job: job.id, index: segment.index, done: ++done, total });
      }
    };
    for (const segment of segments) {
      if (job.mode === "encode") await env.room?.();
      goOn();
      pictures.turnTo(segment);
      if (job.mode === "raw") {
        await drawn(segment, async (bytes, frame) => {
          const data = pictures.packed(bytes);
          post({ t: "exportRaw", job: job.id, index: segment.index, frame, width: format.width, height: format.height, data }, [data]);
        });
        continue;
      }
      const encoder = new SegmentEncoder(config, tl.fps);
      let data: ArrayBuffer;
      try {
        await drawn(segment, (bytes, frame) => encoder.add(bytes, pictures.layout, frame - segment.start));
        data = await encoder.finish(segment.end - segment.start);
      } finally {
        encoder.close();
      }
      goOn();
      // The bytes go to the page; nothing of them stays here.
      post({ t: "exportSegment", job: job.id, index: segment.index, hash: segment.hash, data }, [data]);
    }
    post({ t: "exportDone", job: job.id });
  } catch (err) {
    // Whatever went wrong after it was called off is of no interest.
    if (!cancelled()) throw err;
  } finally {
    drawer?.dispose();
    for (const address of images.values()) URL.revokeObjectURL(address);
    turns.close();
  }
}
