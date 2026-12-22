import type { Segment, Timeline } from "@videoscript/lang";
import type { FromWorker, Player, ToWorker } from "@videoscript/engine";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { drawProject, exportFailure, exportProblem, exportProject, type ExportOptions, type ExportProgress } from "./export.js";

// The conversation an export is: with the server on one side and the engine's Worker on the
// other, both played by stand-ins here, so that everything that can be answered is. The real
// ones are tested together in tests/browser/export.spec.ts.

const PIECE = { width: 1080, height: 1920, fps: 30 };
const timeline = { ...PIECE, name: "t", duration: 180, audio: [], layers: [], sources: {} } as unknown as Timeline;
const segments: Segment[] = [0, 1, 2].map((index) => ({ index, start: index * 60, end: (index + 1) * 60, hash: String(index).repeat(64) }));

/** The engine's Worker, as far as an export sees it. It answers in its own time, one frame to a segment. */
class FakeWorker extends EventTarget {
  readonly sent: ToWorker[] = [];
  /** Drawn and not yet taken by the page: now, and the most at any time. */
  untaken = 0;
  mostUntaken = 0;
  private job: number | null = null;
  private wake: (() => void) | null = null;
  /** What to do in place of drawing the segment with this index. */
  instead: Record<number, (job: number) => void> = {};

  postMessage(message: ToWorker): void {
    this.sent.push(structuredClone(message));
    if (message.t === "export") void this.draw(message.job.id, message.job.segments);
    if (message.t === "cancelExport") this.job = null;
    if (message.t === "exportTaken") this.untaken--;
    this.wake?.();
  }

  say(message: FromWorker): void {
    this.dispatchEvent(new MessageEvent("message", { data: message }));
  }

  private async draw(job: number, list: Segment[]): Promise<void> {
    this.job = job;
    this.untaken = 0;
    const total = list.length * 60;
    for (const [i, segment] of list.entries()) {
      while (this.untaken >= 2) await new Promise<void>((resolve) => (this.wake = resolve));
      await new Promise((resolve) => setTimeout(resolve, 1));
      if (this.job !== job) return;
      const instead = this.instead[segment.index];
      if (instead) return instead(job);
      this.say({ t: "exportProgress", job, index: segment.index, done: i * 60 + 30, total });
      this.mostUntaken = Math.max(this.mostUntaken, ++this.untaken);
      this.say({ t: "exportProgress", job, index: segment.index, done: i * 60 + 60, total });
      this.say({ t: "exportSegment", job, index: segment.index, hash: segment.hash, data: new Uint8Array([segment.index]).buffer });
    }
    this.say({ t: "exportDone", job });
  }
}

type Reply = { status?: number; body?: unknown; text?: string } | Error | Promise<never>;

/** The server: what is in its cache, and how it answers. `over` answers in place of a route, or passes with undefined. */
class FakeServer {
  readonly cached = new Set<string>();
  readonly calls: string[] = [];
  /** What the exports were begun with. */
  readonly begun: unknown[] = [];
  over: (route: string, nth: number) => Reply | undefined | Promise<Reply | undefined> = () => undefined;

  readonly fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const route = `${init.method ?? "GET"} ${url}`;
    this.calls.push(route);
    init.signal?.throwIfAborted();
    const nth = this.calls.filter((c) => c === route).length;
    const reply = (await this.over(route, nth)) ?? this.answer(route, init);
    if (init.signal?.aborted) throw init.signal.reason;
    if (reply instanceof Error) throw reply;
    const { status = 200, body, text } = reply as { status?: number; body?: unknown; text?: string };
    return new Response(text ?? JSON.stringify(body), { status });
  };

  private answer(route: string, init: RequestInit): Reply {
    if (route === "POST /api/export/begin") {
      const { bitrate = 12e6, scale = 1 } = JSON.parse(String(init.body)) as { bitrate?: number; scale?: number };
      this.begun.push(JSON.parse(String(init.body)));
      return { body: { jobId: `job-${this.calls.length}`, bitrate, scale, revision: 1, timeline, all: segments, missing: segments.filter((s) => !this.cached.has(s.hash)) } };
    }
    if (route.startsWith("PUT /api/export/segment/")) {
      const hash = route.slice("PUT /api/export/segment/".length);
      this.cached.add(hash);
      return { body: { hash } };
    }
    if (route === "POST /api/export/finish") return { body: { output: ".videoscript/out/t.mp4", frames: 180, seconds: 6 } };
    return { status: 404, text: "not found" };
  }
}

let worker: FakeWorker;
let server: FakeServer;
let gone: AbortController;
let player: Player;

beforeEach(() => {
  worker = new FakeWorker();
  server = new FakeServer();
  gone = new AbortController();
  player = { worker, gone: gone.signal, ready: async () => ({ vendor: "", renderer: "", software: false }) } as unknown as Player;
  vi.stubGlobal("fetch", server.fetch);
  vi.stubGlobal("VideoEncoder", { isConfigSupported: async (config: VideoEncoderConfig) => ({ supported: config.width <= 4096, config }) });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const progressOf = (options: ExportOptions = {}): { progress: ExportProgress[]; options: ExportOptions } => {
  const progress: ExportProgress[] = [];
  return { progress, options: { ...options, onProgress: (p) => progress.push({ ...p }) } };
};
const X101 = { status: 409, body: { code: "X101", message: "1 of 3 segments is missing: begin the export again and draw what it lists" } };

function expectSteady(progress: ExportProgress[]): void {
  for (const [i, now] of progress.entries()) {
    const before = progress[i - 1] ?? now;
    expect(now.done).toBeGreaterThanOrEqual(before.done);
    expect(now.fraction).toBeGreaterThanOrEqual(before.fraction);
    expect(now.done).toBeLessThanOrEqual(now.total);
    expect(now.fraction).toBeLessThanOrEqual(1);
  }
}

describe("exportProject", () => {
  test("draws what is missing, hands it in and has it joined", async () => {
    server.cached.add(segments[1]!.hash);
    const { progress, options } = progressOf({ bitrate: 5_000_000 });
    await expect(exportProject(player, options)).resolves.toEqual({ output: ".videoscript/out/t.mp4", frames: 180, seconds: 6, rendered: 2, reused: 1 });
    const job = worker.sent.find((m) => m.t === "export")!;
    expect(job).toMatchObject({ job: { bitrate: 5_000_000, mode: "encode", timeline, segments: [segments[0], segments[2]] } });
    expect(progress[0]).toEqual({ phase: "starting", done: 0, total: 0, reused: 0, fraction: 0 });
    expect(progress[1]).toEqual({ phase: "drawing", done: 0, total: 2, reused: 1, fraction: 0 });
    expect(progress.at(-1)).toEqual({ phase: "joining", done: 2, total: 2, reused: 1, fraction: 1 });
    expect(progress.map((p) => p.fraction)).toContain(0.25);
    expectSteady(progress);
  });

  test("leaves the bitrate to the server when none is given", async () => {
    await exportProject(player);
    expect(worker.sent.find((m) => m.t === "export")).toMatchObject({ job: { bitrate: 12e6, scale: 1 } });
    expect(server.begun).toEqual([{}]);
  });

  test("a part and a draft are asked for at the server, every time it begins, and the Worker is told of the size", async () => {
    server.over = (route, nth) => {
      if (route !== "POST /api/export/finish" || nth > 1) return undefined;
      server.cached.delete(segments[2]!.hash);
      return X101;
    };
    await exportProject(player, { from: 30, to: 90, scale: 0.5 });
    expect(server.begun).toEqual([{ from: 30, to: 90, scale: 0.5 }, { from: 30, to: 90, scale: 0.5 }]);
    const jobs = worker.sent.filter((m) => m.t === "export");
    expect(jobs).toHaveLength(2);
    for (const job of jobs) expect(job).toMatchObject({ job: { scale: 0.5, timeline } });
  });

  test("the encoder is asked for the size the video will have", async () => {
    const asked: [number, number][] = [];
    vi.stubGlobal("VideoEncoder", { isConfigSupported: async (config: VideoEncoderConfig) => (asked.push([config.width, config.height]), { supported: true, config }) });
    await exportProject(player);
    server.cached.clear();
    await exportProject(player, { scale: 0.5 });
    expect(new Set(asked.map(String))).toEqual(new Set(["1080,1920", "540,960"]));
  });

  test("with nothing missing the Worker is not asked, and no encoder is needed", async () => {
    for (const s of segments) server.cached.add(s.hash);
    vi.stubGlobal("VideoEncoder", undefined);
    const { progress, options } = progressOf();
    await expect(exportProject(player, options)).resolves.toMatchObject({ rendered: 0, reused: 3 });
    expect(worker.sent).toEqual([]);
    expect(progress.map((p) => p.phase)).toEqual(["starting", "joining"]);
    expect(progress.at(-1)).toMatchObject({ done: 0, total: 0, reused: 3, fraction: 1 });
  });

  test("the Worker is told of every segment that was taken, so it never has more than a few on hand", async () => {
    // A server that is slower than the drawing.
    server.over = async (route) => {
      if (route.startsWith("PUT")) await new Promise((resolve) => setTimeout(resolve, 10));
      return undefined;
    };
    await exportProject(player);
    expect(worker.sent.filter((m) => m.t === "exportTaken")).toHaveLength(3);
    expect(worker.mostUntaken).toBeLessThanOrEqual(2);
  });

  test("segments missing at the end: it begins again and draws those", async () => {
    server.over = (route, nth) => {
      if (route !== "POST /api/export/finish" || nth > 1) return undefined;
      server.cached.delete(segments[1]!.hash);
      return X101;
    };
    const { progress, options } = progressOf();
    await expect(exportProject(player, options)).resolves.toMatchObject({ rendered: 3, reused: 0 });
    expect(worker.sent.filter((m) => m.t === "export").map((m) => m.t === "export" && m.job.segments.length)).toEqual([3, 1]);
    expectSteady(progress);
    expect(progress.at(-1)).toMatchObject({ phase: "joining", done: 4, total: 4, fraction: 1 });
  });

  test("an export the server no longer knows is begun again: what was drawn is still there", async () => {
    server.over = (route, nth) => (route === "POST /api/export/finish" && nth === 1 ? { status: 404, body: { code: "X103", message: "no such export" } } : undefined);
    await expect(exportProject(player)).resolves.toMatchObject({ rendered: 3, reused: 0 });
    expect(worker.sent.filter((m) => m.t === "export")).toHaveLength(1);
  });

  test("it does not begin again without end", async () => {
    server.over = (route) => (route === "POST /api/export/finish" ? X101 : undefined);
    await expect(exportProject(player)).rejects.toThrow(/segments/);
    expect(server.calls.filter((c) => c === "POST /api/export/begin")).toHaveLength(3);
  });

  test("what the server refuses is said in its words", async () => {
    const refusals: [string, Reply, RegExp][] = [
      ["POST /api/export/begin", { status: 409, body: { code: "X103", message: "nothing to export: the piece has no length, because it has no scenes" } }, /no scenes/],
      ["POST /api/export/begin", { status: 403, text: "forbidden" }, /403/],
      ["POST /api/export/begin", { status: 200, text: "<!doctype html>" }, /server/],
      ["POST /api/export/finish", { status: 409, body: { code: "X002", message: 'cannot read "bed.wav": begin the export again' } }, /bed\.wav/],
      ["POST /api/export/finish", { status: 500, body: { code: "X003", message: 'cannot write "t.mp4": it is open in another program' } }, /another program/],
      [`PUT /api/export/segment/${segments[1]!.hash}`, { status: 422, body: { code: "X102", message: "invalid segment (frames 60 to 119): it has 59 frames, not 60" } }, /frames 60 to 119/],
      [`PUT /api/export/segment/${segments[1]!.hash}`, { status: 413, body: { code: "too-large", message: "the body is larger than 128 MiB" } }, /128 MiB/],
    ];
    for (const [route, reply, words] of refusals) {
      server.cached.clear();
      server.over = (asked) => (asked === route ? reply : undefined);
      await expect(exportProject(player), route).rejects.toThrow(words);
    }
    // The Worker was stopped, and the next export works.
    expect(worker.sent.filter((m) => m.t === "cancelExport").length).toBeGreaterThanOrEqual(2);
    server.over = () => undefined;
    server.cached.clear();
    await expect(exportProject(player)).resolves.toMatchObject({ frames: 180, rendered: 3 });
  });

  test("a server that does not answer is said to be that", async () => {
    for (const lost of ["POST /api/export/begin", `PUT /api/export/segment/${segments[0]!.hash}`, "POST /api/export/finish"]) {
      server.cached.clear();
      server.over = (route) => (route === lost ? new TypeError("Failed to fetch") : undefined);
      await expect(exportProject(player), lost).rejects.toThrow(/server.*vs serve/);
    }
  });

  test("a Worker that fails the export is quoted; one that breaks down, or says what cannot be read, ends it", async () => {
    worker.instead[1] = (job) => worker.say({ t: "exportFailed", job, message: "the video encoder broke down", encoder: true });
    await expect(exportProject(player)).rejects.toThrow("the video encoder broke down");
    worker.instead[1] = () => void worker.dispatchEvent(Object.assign(new Event("error"), { message: "out of memory" }));
    await expect(exportProject(player)).rejects.toThrow(/out of memory/);
    worker.instead[1] = () => void worker.dispatchEvent(new Event("messageerror"));
    await expect(exportProject(player)).rejects.toThrow(/could not be read/);
  });

  test("the preview's troubles and the messages of another job are not the export's", async () => {
    worker.instead[2] = (job) => {
      worker.say({ t: "error", message: "the preview could not be drawn" });
      worker.say({ t: "exportFailed", job: job - 1, message: "an old one", encoder: false });
      worker.say({ t: "exportDone", job: job + 1 });
      worker.say({ t: "exportSegment", job, index: 2, hash: segments[2]!.hash, data: new ArrayBuffer(1) });
      worker.say({ t: "exportDone", job });
    };
    await expect(exportProject(player)).resolves.toMatchObject({ rendered: 3 });
  });

  test("aborting ends it at once, wherever it is", async () => {
    const reach = async (when: (stop: AbortController) => void, options: ExportOptions = {}): Promise<void> => {
      const stop = new AbortController();
      when(stop);
      const error = await exportProject(player, { ...options, signal: stop.signal }).then(() => null, (e: Error) => e);
      expect(error).toMatchObject({ name: "AbortError" });
    };
    // Before it began.
    await reach((stop) => stop.abort());
    expect(server.calls).toEqual([]);
    // With a reason of the caller's own: the name is still the agreed one.
    await reach((stop) => stop.abort(new Error("changed my mind")));
    // While the server, or the Worker, says nothing.
    const never = new Promise<never>(() => undefined);
    for (const silent of ["POST /api/export/begin", `PUT /api/export/segment/${segments[0]!.hash}`, "POST /api/export/finish"]) {
      server.cached.clear();
      server.over = (route) => (route === silent ? never : undefined);
      await reach((stop) => void setTimeout(() => stop.abort(), 30));
    }
    server.over = () => undefined;
    server.cached.clear();
    worker.instead[1] = () => undefined;
    await reach((stop) => void setTimeout(() => stop.abort(), 30));
    expect(worker.sent.at(-1)).toMatchObject({ t: "cancelExport" });
    worker.instead = {};
    await expect(exportProject(player)).resolves.toMatchObject({ frames: 180 });
  });

  test("an upload that fails late does not call off the export after it", async () => {
    // Aborted with an upload under way, which the server then refuses, while the next export is being drawn.
    const stop = new AbortController();
    let refuse!: () => void;
    const refused = new Promise<Reply>((resolve) => (refuse = () => resolve({ status: 500, body: { code: "X003", message: "late" } })));
    server.over = (route, nth) => (route === `PUT /api/export/segment/${segments[0]!.hash}` && nth === 1 ? refused : undefined);
    // It gets no further than that upload: whether another one makes it before the abort would be up to the clock.
    worker.instead[1] = () => undefined;
    const first = exportProject(player, { signal: stop.signal });
    await new Promise((resolve) => setTimeout(resolve, 10));
    stop.abort();
    await expect(first).rejects.toMatchObject({ name: "AbortError" });
    worker.instead = {};
    const second = exportProject(player);
    refuse();
    await expect(second).resolves.toMatchObject({ rendered: 3 });
    expect(worker.sent.filter((m) => m.t === "cancelExport")).toHaveLength(1);
  });

  test("disposing of the player ends it, and a player that is gone is told at once", async () => {
    worker.instead[1] = () => gone.abort();
    await expect(exportProject(player)).rejects.toMatchObject({ name: "AbortError" });
    await expect(exportProject(player)).rejects.toMatchObject({ name: "AbortError" });
  });

  test("a player that cannot draw says why", async () => {
    player = { ...player, worker, gone: gone.signal, ready: () => Promise.reject(new Error("could not load the font Inter")) } as unknown as Player;
    await expect(exportProject(player)).rejects.toThrow(/font Inter/);
  });

  test("one at a time: a second is refused while the first is under way", async () => {
    const first = exportProject(player);
    await expect(exportProject(player)).rejects.toThrow(/already/);
    await expect(first).resolves.toMatchObject({ frames: 180 });
    await expect(exportProject(player)).resolves.toMatchObject({ frames: 180 });
  });

  test("a listener that throws harms nobody but itself", async () => {
    const thrown: unknown[] = [];
    const caught = (error: unknown): void => void thrown.push(error);
    process.on("uncaughtException", caught);
    try {
      await expect(exportProject(player, { onProgress: () => { throw new Error("mine"); } })).resolves.toMatchObject({ frames: 180 });
      await new Promise((resolve) => setTimeout(resolve, 20));
    } finally {
      process.off("uncaughtException", caught);
    }
    expect(thrown.length).toBeGreaterThan(0);
  });

  test("it listens to the Worker only while it runs", async () => {
    const added = vi.spyOn(worker, "addEventListener");
    const removed = vi.spyOn(worker, "removeEventListener");
    await exportProject(player);
    worker.instead[0] = (job) => worker.say({ t: "exportFailed", job, message: "no", encoder: false });
    server.cached.clear();
    await exportProject(player).catch(() => undefined);
    expect(added.mock.calls.length).toBeGreaterThan(0);
    expect(removed.mock.calls.length).toBe(added.mock.calls.length);
  });
});

describe("exportProblem", () => {
  test("is null for a piece this browser can encode", async () => {
    await expect(exportProblem(PIECE)).resolves.toBeNull();
  });

  test("says what is wrong otherwise", async () => {
    await expect(exportProblem({ ...PIECE, width: 1081 })).resolves.toMatch(/1081x1920.*even.*1080x1920/s);
    await expect(exportProblem({ ...PIECE, width: 5000 })).resolves.toMatch(/5000x1920/);
    vi.stubGlobal("VideoEncoder", { isConfigSupported: () => Promise.reject(new TypeError("bad config")) });
    await expect(exportProblem(PIECE)).resolves.toMatch(/1080x1920/);
    vi.stubGlobal("VideoEncoder", undefined);
    await expect(exportProblem(PIECE)).resolves.toMatch(/Microsoft Edge/);
  });

  test("a piece it cannot encode is refused before the Worker is asked", async () => {
    vi.stubGlobal("VideoEncoder", { isConfigSupported: async () => ({ supported: false }) });
    await expect(exportProject(player)).rejects.toThrow(/1080x1920/);
    expect(worker.sent).toEqual([]);
  });
});

describe("drawProject", () => {
  test("draws and hands in what is missing, and leaves the joining to others", async () => {
    server.cached.add(segments[0]!.hash);
    const { progress, options } = progressOf({ bitrate: 5_000_000 });
    await expect(drawProject(player, options)).resolves.toEqual({ rendered: 2, reused: 1 });
    expect(server.calls).toEqual(["POST /api/export/begin", ...segments.slice(1).map((s) => `PUT /api/export/segment/${s.hash}`)]);
    expect(progress.map((p) => p.phase)).not.toContain("joining");
    expect(progress.at(-1)).toMatchObject({ phase: "drawing", done: 2, total: 2, fraction: 1 });
    // With nothing missing there is nothing to do, and no other work to be in the way of.
    await expect(drawProject(player)).resolves.toEqual({ rendered: 0, reused: 3 });
    await expect(exportProject(player)).resolves.toMatchObject({ rendered: 0, reused: 3 });
  });
});

describe("exportFailure", () => {
  const failureOf = (work: Promise<unknown>) => work.then(() => null, exportFailure);

  test("tells the server's refusals, with their code, from the encoder's failures and from everything else", async () => {
    server.over = (route) => (route.startsWith("PUT") ? { status: 500, body: { code: "X003", message: "X003 cannot write the cache: the disk is full" } } : undefined);
    expect(await failureOf(drawProject(player))).toEqual({ message: "X003 cannot write the cache: the disk is full", code: "X003", encoder: false });
    server.over = () => undefined;
    worker.instead[0] = (job) => worker.say({ t: "exportFailed", job, message: "it broke down", encoder: true });
    expect(await failureOf(drawProject(player))).toEqual({ message: "it broke down", code: null, encoder: true });
    worker.instead[0] = (job) => worker.say({ t: "exportFailed", job, message: "the image has changed", encoder: false });
    expect(await failureOf(drawProject(player))).toEqual({ message: "the image has changed", code: null, encoder: false });
    expect(exportFailure("no error at all")).toEqual({ message: "no error at all", code: null, encoder: false });
  });

  test("a browser without an encoder for the piece is the encoder's failure; a size no video can have is not", async () => {
    vi.stubGlobal("VideoEncoder", { isConfigSupported: async () => ({ supported: false }) });
    expect(await failureOf(drawProject(player))).toMatchObject({ encoder: true, message: expect.stringMatching(/1080x1920/) });
    vi.stubGlobal("VideoEncoder", undefined);
    expect(await failureOf(drawProject(player))).toMatchObject({ encoder: true });
    server.over = (route) => (route.endsWith("/begin") ? { body: { jobId: "odd", bitrate: 12e6, timeline: { ...timeline, width: 1081 }, all: segments, missing: segments } } : undefined);
    expect(await failureOf(drawProject(player))).toMatchObject({ encoder: false, message: expect.stringMatching(/even width/) });
    expect(worker.sent).toEqual([]);
  });
});
