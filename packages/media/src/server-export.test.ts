import { execFileSync, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { request as httpRequest, type IncomingHttpHeaders } from "node:http";
import net from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { WebSocket } from "ws";
import type { Segment, Timeline } from "@videoscript/lang";
import { tempProject } from "../../../tests/helpers/project.js";
import { decodedLumas, encodeSegment, lumas, streamInfo } from "../test/segments.js";
import { main } from "./cli.js";
import { ExportStore, segmentFile } from "./export.js";
import { startServer, type ExportMessage, type SegmentsMessage, type ServerHandle, type StatePayload } from "./server.js";
import { Session } from "./session.js";
import { findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

/** Every FFmpeg and ffprobe the export has started. */
const spawned = vi.hoisted(() => [] as { child: ChildProcess; program: string }[]);
vi.mock("node:child_process", async (original) => {
  const real = await original<typeof import("node:child_process")>();
  const spawn = (program: string, ...rest: unknown[]) => {
    const child = (real.spawn as (...args: unknown[]) => ChildProcess)(program, ...rest);
    spawned.push({ child, program });
    return child;
  };
  return { ...real, spawn, default: { ...real, spawn } };
});

// Every test here runs FFmpeg several times, and other programs may be keeping the machine busy.
vi.setConfig({ testTimeout: 120_000 });

const root = fileURLToPath(new URL("../../../", import.meta.url));
let tc: Toolchain;
const made: string[] = [];
const perTest: { close(): Promise<unknown> | unknown }[] = [];

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const isRunning = (child: ChildProcess) => child.exitCode === null && child.signalCode === null && child.pid !== undefined;
const names = async (folder: string) => (existsSync(folder) ? (await readdir(folder)).sort() : []);

beforeAll(() => {
  tc = findToolchain(resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata")));
});

afterEach(async () => {
  for (const opened of perTest.splice(0).reverse()) await opened.close();
  expect(spawned.filter(({ child }) => isRunning(child)).map(({ program }) => basename(program))).toEqual([]);
  spawned.length = 0;
});

afterAll(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

// ---------------------------------------------------------------------------
// Projects and requests
// ---------------------------------------------------------------------------

interface Running {
  handle: ServerHandle;
  port: number;
  session: Session;
  dir: string;
  entry: string;
}

async function serve(dir: string, entry: string): Promise<Running> {
  made.push(dir);
  const session = await Session.open(entry, tc);
  const handle = await startServer({ session, port: 0, editorDir: join(dir, "no-editor"), fontsDir: join(dir, "no-fonts") });
  perTest.push(handle);
  return { handle, port: handle.port, session, dir, entry };
}

/** A server on the fixture project: 180 frames, 1080x1920, 30 fps, with music. */
async function fixture(): Promise<Running> {
  const { dir, entry } = await tempProject();
  return serve(dir, entry);
}

/** A server on a small project: 120 frames, 64x64, 30 fps, no music. */
async function small(text = 'project "small" 64x64 @30\nscene one for 4s:\n  rect 10 10\n'): Promise<Running> {
  const dir = await mkdtemp(join(tmpdir(), "vs-routes-"));
  const entry = join(dir, "small.vs");
  await writeFile(entry, text);
  return serve(dir, entry);
}

const segmentsDir = (r: Running) => join(r.session.cacheDir, "segments");
const outDir = (r: Running) => join(r.dir, ".videoscript", "out");

interface Answer {
  status: number;
  headers: IncomingHttpHeaders;
  text: string;
}

function ask(port: number, method: string, path: string, body?: string | Buffer, headers: Record<string, string> = {}): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: "127.0.0.1", port, path, method, headers, agent: false }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, text: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end(body);
  });
}

interface Begun {
  jobId: string;
  bitrate: number;
  scale: number;
  revision: number;
  timeline: Timeline;
  all: Segment[];
  missing: Segment[];
}
interface Refused {
  code: string;
  message: string;
}

/** Every answer of the export's routes, to look through at the end of a test for what must not be in one. */
const post = async <T>(r: Running, path: string, body?: unknown): Promise<{ status: number; body: T; headers: IncomingHttpHeaders; text: string }> => {
  const answer = await ask(r.port, "POST", path, body === undefined ? undefined : JSON.stringify(body), { "Content-Type": "application/json" });
  return { ...answer, body: JSON.parse(answer.text) as T };
};
const begin = async (r: Running, body: unknown = {}) => (await post<Begun>(r, "/api/export/begin", body)).body;
const put = async (r: Running, hash: string, data: Buffer) => {
  const answer = await ask(r.port, "PUT", `/api/export/segment/${hash}`, data);
  return { ...answer, body: JSON.parse(answer.text) as Partial<Refused> & { hash?: string } };
};

/** The stand-in for a segment: every frame's luma is its number on the timeline. */
const drawing = (timeline: Timeline, s: Segment) =>
  encodeSegment(tc, { frames: s.end - s.start, first: s.start, width: timeline.width, height: timeline.height, fps: timeline.fps });

/** Begins an export and uploads everything it lacks. */
async function drawn(r: Running, body: unknown = {}): Promise<Begun> {
  const begun = await begin(r, body);
  for (const s of begun.missing) expect((await put(r, s.hash, drawing(begun.timeline, s))).status).toBe(200);
  return begun;
}

/** A state with its segments: no save is being dealt with where this is asked for. */
type Whole = StatePayload & { segments: NonNullable<StatePayload["segments"]> };
const getState = async (r: Running) => JSON.parse((await ask(r.port, "GET", "/api/state")).text) as Whole;

type Message = (StatePayload & { type: "state" }) | SegmentsMessage | ExportMessage;

/** A client of the live socket, and everything it has been sent. */
async function listen(r: Running): Promise<{ seen: Message[]; until(wanted: (m: Message) => boolean): Promise<Message> }> {
  const socket = new WebSocket(`ws://127.0.0.1:${r.port}/api/live`);
  const seen: Message[] = [];
  socket.on("message", (data) => seen.push(JSON.parse(String(data)) as Message));
  perTest.push({ close: () => socket.terminate() });
  const until = async (wanted: (m: Message) => boolean) => {
    for (let i = 0; i < 400; i++) {
      const found = seen.find(wanted);
      if (found !== undefined) return found;
      await sleep(10);
    }
    throw new Error(`no such message among ${JSON.stringify(seen.map((m) => (m.type === "state" ? "state" : m)))}`);
  };
  await until((m) => m.type === "state");
  return { seen, until };
}

/** Nothing in a text that says where on this machine anything is. */
function expectNoPath(text: string, r: Running): void {
  for (const local of [r.dir, dirname(r.dir), basename(r.dir), tc.dataDir]) {
    expect(text).not.toContain(local);
    expect(text).not.toContain(local.replaceAll("\\", "/"));
    expect(text).not.toContain(local.replaceAll("\\", "\\\\"));
  }
  expect(text).not.toMatch(/[A-Za-z]:[\\/]/);
}

// ---------------------------------------------------------------------------

describe("an export over HTTP", () => {
  test("begin, upload what is missing, finish: the file is there, and the live socket has told it all", async () => {
    const r = await fixture();
    const live = await listen(r);

    const answer = await post<Begun>(r, "/api/export/begin", { bitrate: 12_000_000 });
    expect(answer.status).toBe(200);
    expect(answer.headers["content-type"]).toBe("application/json; charset=utf-8");
    const state = await getState(r);
    const own = state.segments.map(({ cached: _cached, ...s }) => s);
    // The timeline comes with the job: it is what the hashes are of, and what has to be drawn.
    expect(answer.body).toEqual({ jobId: expect.stringMatching(/^[0-9a-f-]{36}$/), bitrate: 12_000_000, scale: 1, revision: 1, timeline: state.timeline, all: own, missing: own });

    const { jobId, timeline, missing } = answer.body;
    for (const [i, s] of missing.entries()) {
      const stored = await put(r, s.hash, drawing(timeline, s));
      expect(stored.status).toBe(200);
      expect(stored.body).toEqual({ hash: s.hash });
      expect((await getState(r)).segments.map((x) => x.cached)).toEqual([0, 1, 2].map((n) => n <= i));
    }
    const again = await begin(r);
    expect(again.missing).toEqual([]);

    const done = await post<object>(r, "/api/export/finish", { jobId });
    expect(done.status).toBe(200);
    expect(done.body).toEqual({ output: ".videoscript/out/mini.mp4", frames: 180, seconds: 6 });
    const output = join(outDir(r), "mini.mp4");
    expect(streamInfo(tc, output).map((s) => s.codec_name)).toEqual(["h264", "aac"]);
    expect(decodedLumas(tc, output)).toEqual(lumas(0, 180));

    await live.until((m) => m.type === "export" && m.phase === "done");
    expect(live.seen.filter((m) => m.type === "export")).toEqual([
      { type: "export", phase: "begun", jobId, total: 3, missing: 3 },
      ...missing.map((s) => ({ type: "export", phase: "segment", hash: s.hash })),
      { type: "export", phase: "begun", jobId: again.jobId, total: 3, missing: 0 },
      { type: "export", phase: "finishing", jobId },
      { type: "export", phase: "done", jobId, output: ".videoscript/out/mini.mp4", frames: 180, seconds: 6 },
    ]);
    // With each stored segment they are all pushed too, which says that no picture changed. The timeline is not sent again.
    expect(live.seen.filter((m) => m.type === "state")).toHaveLength(1);
    const pushed = live.seen.filter((m) => m.type === "segments");
    expect(pushed.map((m) => m.segments.filter((s) => s.cached).length)).toEqual([1, 2, 3]);
    for (const m of pushed) expect(m).toEqual({ type: "segments", revision: 1, segments: expect.anything(), dirtyRanges: [] });
    expectNoPath(JSON.stringify(live.seen), r);
    expectNoPath(answer.text + done.text, r);
  });

  test("the bitrate is 12 Mbps unless another is asked for, and another has segments of its own", async () => {
    const r = await small();
    const usual = await drawn(r);
    expect(usual.bitrate).toBe(12_000_000);
    // No body at all is the same as an empty one.
    const bare = await ask(r.port, "POST", "/api/export/begin");
    expect(JSON.parse(bare.text)).toMatchObject({ bitrate: 12_000_000, missing: [] });

    const other = await begin(r, { bitrate: 8_000_000 });
    expect(other.bitrate).toBe(8_000_000);
    expect(other.missing).toHaveLength(2);
    expect(other.all.map((s) => s.hash)).not.toEqual(usual.all.map((s) => s.hash));
    // The state speaks of the usual bitrate, and is not changed by what is stored for another.
    expect((await put(r, other.all[0]!.hash, drawing(other.timeline, other.all[0]!))).status).toBe(200);
    expect((await getState(r)).segments.map((s) => s.hash)).toEqual(usual.all.map((s) => s.hash));
    expect((await begin(r, { bitrate: 8_000_000 })).missing).toHaveLength(1);
  });

  test("a part of the piece has the frames that were asked for, and shares its segments", async () => {
    const r = await small('project "small" 64x64 @30\nscene one for 4s:\n  rect 10 10:\n    pos 10% 50% -> 90% 50% over 4s ease linear\n');
    const whole = await drawn(r);
    const part = await begin(r, { from: 30, to: 120 });
    expect(part).toMatchObject({ scale: 1, bitrate: 12_000_000, timeline: whole.timeline });
    expect(part.all.map(({ start, end }) => [start, end])).toEqual([[30, 60], [60, 120]]);
    expect(part.missing).toEqual([part.all[0]]);
    expect(part.all[1]!.hash).toBe(whole.all[1]!.hash);
    expect((await put(r, part.missing[0]!.hash, drawing(part.timeline, part.missing[0]!))).status).toBe(200);
    const done = await post<object>(r, "/api/export/finish", { jobId: part.jobId });
    expect(done.body).toEqual({ output: ".videoscript/out/small-30-120.mp4", frames: 90, seconds: 3 });
    expect(decodedLumas(tc, join(outDir(r), "small-30-120.mp4"))).toEqual(lumas(30, 120));
    // One end alone will do, and what is stored for a part does not make the state's own segments cached.
    expect((await begin(r, { from: 60 })).all).toEqual([whole.all[1]]);
    expect((await begin(r, { to: 60 })).all).toEqual([whole.all[0]]);
    expect((await getState(r)).segments.map((s) => s.hash)).toEqual(whole.all.map((s) => s.hash));
  });

  test("a draft is half as wide and high, and nothing of any other size is taken for it", async () => {
    const r = await small();
    const whole = await drawn(r);
    const draft = await begin(r, { scale: 0.5 });
    expect(draft).toMatchObject({ scale: 0.5, timeline: whole.timeline });
    expect(draft.missing).toHaveLength(2);
    expect(whole.all.map((s) => s.hash)).not.toContain(draft.all[0]!.hash);
    const large = await put(r, draft.all[0]!.hash, drawing(whole.timeline, draft.all[0]!));
    expect(large.status).toBe(422);
    expect(large.body).toEqual({ code: "X102", message: expect.stringMatching(/ it is 64x64, not 32x32$/) });
    for (const s of draft.all) expect((await put(r, s.hash, drawing({ ...draft.timeline, width: 32, height: 32 }, s))).status).toBe(200);
    const done = await post<object>(r, "/api/export/finish", { jobId: draft.jobId });
    expect(done.body).toEqual({ output: ".videoscript/out/small-draft.mp4", frames: 120, seconds: 4 });
    expect(streamInfo(tc, join(outDir(r), "small-draft.mp4"))[0]).toMatchObject({ width: 32, height: 32, nb_read_frames: "120" });
  });

  test("begun while the frames of a save are hashed, it is of what is shown, and waits for them", async () => {
    const long = (color: string): string => `project "long" 64x64 @30\nscene s for 36000f:\n  rect 10 10:\n    fill ${color}\n`;
    const r = await fixture();
    const live = await listen(r);
    await writeFile(r.entry, long("#ff0000"));
    const early = (await live.until((m) => m.type === "state" && m.revision === 2)) as StatePayload;
    expect(early.segments).toBeNull();
    expect(r.session.state().revision).toBe(1);
    const begun = await begin(r, { from: 0, to: 60 });
    expect(begun).toMatchObject({ revision: 2, all: [{ start: 0, end: 60 }] });
    expect(begun.timeline).toEqual(early.timeline);
  });

  test("a save while an export runs changes neither what it is of nor what it can fetch", async () => {
    const r = await fixture();
    const begun = await begin(r);
    const still = Object.values(begun.timeline.sources).find((s) => s.path === "media/still.png")!;
    await put(r, begun.all[0]!.hash, drawing(begun.timeline, begun.all[0]!));

    const live = await listen(r);
    await writeFile(r.entry, (await readFile(r.entry, "utf8")).replace("image still:", "rect 10 10:").replace(/^music.*$/m, ""));
    await live.until((m) => m.type === "state" && m.revision === 2);
    // The new version does not have the picture; the page drawing the old one still needs it.
    expect((await ask(r.port, "GET", `/media/source/${still.id}`)).status).toBe(200);

    for (const s of begun.missing.slice(1)) expect((await put(r, s.hash, drawing(begun.timeline, s))).status).toBe(200);
    const done = await post(r, "/api/export/finish", { jobId: begun.jobId });
    expect(done.body).toMatchObject({ frames: 180 });
    expect(streamInfo(tc, join(outDir(r), "mini.mp4")).map((s) => s.codec_name)).toEqual(["h264", "aac"]);

    const next = await begin(r);
    expect(next.revision).toBe(2);
    expect(next.timeline.audio).toEqual([]);
    expect(next.timeline).toEqual((await getState(r)).timeline);
  });
});

describe("what is refused, and how", () => {
  test("an empty piece and one that has not compiled: 409 X103", async () => {
    for (const text of ['project "t" 64x64 @30\n', 'project "t" 64x64 @30\nscene s:\n  rect 10 10\n']) {
      const r = await small(text);
      const answer = await post<Refused>(r, "/api/export/begin", {});
      expect(answer.status, text).toBe(409);
      expect(answer.body, text).toEqual({ code: "X103", message: expect.stringMatching(/^X103 nothing to export: /) });
      expect(answer.headers["content-type"]).toBe("application/json; charset=utf-8");
    }
  });

  test("a body that is not what the route takes: 400, and nothing is begun", async () => {
    const r = await small();
    const { jobId } = await drawn(r);
    const live = await listen(r);
    const bad: [string, string][] = [
      ["/api/export/begin", "{"], ["/api/export/begin", "[]"], ["/api/export/begin", "null"], ["/api/export/begin", '"x"'], ["/api/export/begin", "12000000"],
      ...["0", "-5", "1.5", '"12000000"', "null", "1e99", "true", "99999", "200000001"].map((b): [string, string] => ["/api/export/begin", `{"bitrate":${b}}`]),
      ...['"0"', "null", "[0]", "true"].flatMap((b): [string, string][] => [["/api/export/begin", `{"from":${b}}`], ["/api/export/begin", `{"to":${b}}`]]),
      ...["0", "2", "0.25", '"0.5"', "null", "true"].map((b): [string, string] => ["/api/export/begin", `{"scale":${b}}`]),
      ["/api/export/finish", ""], ["/api/export/finish", "{}"], ["/api/export/finish", '{"jobId":7}'], ["/api/export/finish", "nonsense"],
    ];
    for (const [path, body] of bad) {
      const answer = await ask(r.port, "POST", path, body);
      expect(answer.status, `${path} ${body}`).toBe(400);
      expect(JSON.parse(answer.text), `${path} ${body}`).toEqual({ code: "bad-request", message: expect.stringMatching(/\w{3}/) });
    }
    await sleep(50);
    expect(live.seen.filter((m) => m.type === "export")).toEqual([]);
    expect(await names(outDir(r))).toEqual([]);
    expect((await post(r, "/api/export/finish", { jobId })).status).toBe(200);
  });

  test("a part with no frame in it, or that the piece does not have, is 400 X104, and nothing is begun", async () => {
    const r = await small();
    const live = await listen(r);
    for (const body of [{ from: 30, to: 30 }, { from: 60, to: 30 }, { from: 120 }, { from: -1 }, { to: 121 }, { to: 0 }, { from: 1.5 }, { to: 1.5 }, { from: 1e99 }]) {
      const answer = await post<Refused>(r, "/api/export/begin", body);
      expect(answer.status, JSON.stringify(body)).toBe(400);
      expect(answer.body, JSON.stringify(body)).toEqual({ code: "X104", message: expect.stringMatching(/^X104 nothing to render: the part (begins|ends) /) });
    }
    await sleep(50);
    expect(live.seen.filter((m) => m.type === "export")).toEqual([]);
  });

  test("finish with segments missing is 409 X101; a job that is not open is 404 X103", async () => {
    const r = await small();
    const live = await listen(r);
    const { jobId, all, timeline } = await begin(r);
    await put(r, all[0]!.hash, drawing(timeline, all[0]!));
    const early = await post<Refused>(r, "/api/export/finish", { jobId });
    expect(early.status).toBe(409);
    expect(early.body).toEqual({ code: "X101", message: expect.stringMatching(/^X101 1 of 2 segments is missing/) });
    expect(await live.until((m) => m.type === "export" && m.phase === "failed")).toEqual({ type: "export", phase: "failed", jobId, ...early.body });

    const unknown = await post<Refused>(r, "/api/export/finish", { jobId: "00000000-0000-0000-0000-000000000000" });
    expect(unknown.status).toBe(404);
    expect(unknown.body.code).toBe("X103");
    expect(await names(outDir(r))).toEqual([]);
  });

  test("a cached file that turns out to be damaged is X101, and the state stops calling it cached", async () => {
    const r = await small();
    const { jobId, all } = await drawn(r);
    const live = await listen(r);
    await writeFile(segmentFile(r.session.cacheDir, all[1]!.hash), "damaged");
    expect((await getState(r)).segments.map((s) => s.cached)).toEqual([true, true]);
    expect((await post<Refused>(r, "/api/export/finish", { jobId })).body.code).toBe("X101");
    const state = (await live.until((m) => m.type === "segments" && m.segments.some((s) => !s.cached))) as SegmentsMessage;
    expect(state.segments.map((s) => s.cached)).toEqual([true, false]);
    expect((await begin(r)).missing).toEqual([all[1]]);
  });

  test("a file that is not the segment is 422 X102 and is not kept", async () => {
    const r = await small();
    const { all, timeline } = await begin(r);
    const good = drawing(timeline, all[0]!);
    const hash = all[0]!.hash;
    const bad: [string, Buffer][] = [
      [hash, Buffer.alloc(0)], [hash, good.subarray(0, 500)], [hash, good.subarray(0, good.length - 1)],
      [hash, encodeSegment(tc, { frames: 59, width: 64, height: 64 })],
      ["0".repeat(64), good], ["nope", good], [hash.toUpperCase(), good],
      ["..%2F..%2F..%2Fevil", good], ["..%5C..%5Cevil", good], [`${hash}.mp4`, good], [`${hash}%00`, good], ["C%3A%5Cevil", good],
    ];
    for (const [name, data] of bad) {
      const answer = await put(r, name, data);
      expect(answer.status, name).toBe(422);
      expect(answer.body, name).toEqual({ code: "X102", message: expect.stringMatching(/^X102 invalid segment/) });
      expectNoPath(answer.text, r);
    }
    expect(await names(segmentsDir(r))).toEqual([]);
    expect((await names(r.dir)).filter((name) => name !== ".videoscript")).toEqual(["small.vs"]);
    expect((await getState(r)).segments.map((s) => s.cached)).toEqual([false, false]);
  });

  test("an upload the client gives up on half way leaves nothing, and the server goes on", async () => {
    const r = await small();
    const { all, timeline } = await begin(r);
    const good = drawing(timeline, all[0]!);
    const head = (length: number) => `PUT /api/export/segment/${all[0]!.hash} HTTP/1.1\r\nHost: 127.0.0.1:${r.port}\r\nContent-Length: ${length}\r\n\r\n`;
    for (const sent of [0, 100, good.length - 1]) {
      const socket = net.connect({ host: "127.0.0.1", port: r.port });
      await new Promise<void>((done) => socket.once("connect", () => done()));
      await new Promise<void>((done) => socket.write(Buffer.concat([Buffer.from(head(good.length)), good.subarray(0, sent)]), () => done()));
      await sleep(30);
      socket.destroy();
    }
    // Sent in pieces of unknown total, and cut before the last.
    const socket = net.connect({ host: "127.0.0.1", port: r.port });
    socket.on("error", () => undefined);
    await new Promise<void>((done) => socket.once("connect", () => done()));
    socket.write(head(0).replace("Content-Length: 0", "Transfer-Encoding: chunked"));
    socket.write(`${good.length.toString(16)}\r\n`);
    socket.write(good);
    await sleep(50);
    socket.destroy();

    await sleep(150);
    expect(spawned).toEqual([]); // it was never so much as looked at
    expect(await names(segmentsDir(r))).toEqual([]);
    expect((await begin(r)).missing).toHaveLength(2);
    expect((await put(r, all[0]!.hash, good)).status).toBe(200);
  });

  test("a body over the limit is 413, whether it says so in front or not, and the connection is not left hanging", async () => {
    const r = await small();
    const { all, jobId } = await begin(r);
    const large = JSON.stringify({ jobId, padding: "x".repeat(20_000) });
    const refused = { code: "too-large", message: expect.stringMatching(/larger than \d+/) };
    const declared = await ask(r.port, "POST", "/api/export/finish", large, { "Content-Length": String(large.length) });
    expect([declared.status, JSON.parse(declared.text)]).toEqual([413, refused]);
    const streamed = await ask(r.port, "POST", "/api/export/begin", large, { "Transfer-Encoding": "chunked" });
    expect([streamed.status, JSON.parse(streamed.text)]).toEqual([413, refused]);

    // A segment may be large, and there is an end to it: this one is refused by its length alone, before any of it is sent.
    const answer = await new Promise<string>((resolve, reject) => {
      const socket = net.connect({ host: "127.0.0.1", port: r.port });
      let got = "";
      socket.on("connect", () => socket.write(`PUT /api/export/segment/${all[0]!.hash} HTTP/1.1\r\nHost: 127.0.0.1:${r.port}\r\nContent-Length: ${129 * 1024 * 1024}\r\n\r\n`));
      socket.on("data", (chunk) => {
        got += String(chunk);
        if (got.includes("too-large")) socket.destroy();
      });
      socket.on("close", () => resolve(got));
      socket.on("error", reject);
    });
    expect(answer).toMatch(/^HTTP\/1\.1 413 /);
    expect(await names(segmentsDir(r))).toEqual([]);

    // One client, one connection, and the next request on it is answered.
    const { Agent } = await import("node:http");
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    perTest.push({ close: () => agent.destroy() });
    const onOne = (path: string, method: string, body?: string) =>
      new Promise<number>((resolve, reject) => {
        const req = httpRequest({ host: "127.0.0.1", port: r.port, path, method, agent }, (res) => res.resume().on("end", () => resolve(res.statusCode ?? 0)));
        req.on("error", reject);
        req.end(body);
      });
    expect(await onOne("/api/export/begin", "POST", "y".repeat(3_000_000))).toBe(413);
    expect(await onOne("/api/state", "GET")).toBe(200);
  });

  test("a page can name the file and not the place", async () => {
    const r = await small();
    const { jobId } = await drawn(r);
    const outside = join(r.dir, "taken.mp4");
    const refused: unknown[] = [
      "../evil.mp4", "..\\evil.mp4", "../../small.mp4", "a/b.mp4", "a\\b.mp4", outside, outside.replaceAll("\\", "/"), "C:evil.mp4", "\\\\server\\share\\x.mp4", "/evil.mp4",
      "x.mp4:stream.mp4", "evil.exe", "evil", "evil.mp4.exe", "evil.MP4.", "x.mp4 ", "x.mp4\0", "x\n.mp4", ".mp4", "..mp4", ".hidden.mp4", " x.mp4", "x .mp4 ", "x..mp4",
      "con.mp4", "NUL.mp4", "aux.x.mp4", "a?.mp4", "a*.mp4", 'a".mp4', "<a>.mp4", "a|b.mp4", `${"x".repeat(300)}.mp4`, "", 7, null, {}, ["x.mp4"], true,
    ];
    for (const out of refused) {
      const answer = await post<Refused>(r, "/api/export/finish", { jobId, out });
      expect(answer.status, JSON.stringify(out)).toBe(400);
      expect(answer.body.code, JSON.stringify(out)).toBe("bad-request");
      expectNoPath(answer.text, r);
    }
    expect(await names(r.dir)).toEqual([".videoscript", "small.vs"]);
    expect(await names(outDir(r))).toEqual([]);

    for (const out of ["take two.mp4", "Città 日本.mp4", "v1.2.mp4", "100%.mp4"]) {
      const answer = await post(r, "/api/export/finish", { jobId, out });
      expect(answer.body, out).toEqual({ output: `.videoscript/out/${out}`, frames: 120, seconds: 4 });
      expect((await stat(join(outDir(r), out))).size, out).toBeGreaterThan(500);
    }
    expect(await names(outDir(r))).toHaveLength(4);
  });

  test("music replaced while the export runs is 409 X002, named as the script names it", async () => {
    const { dir, entry } = await tempProject();
    await writeFile(entry, 'project "song" 64x64 @30\nmusic "media/click_120bpm.wav"\nscene one for 4s:\n  rect 10 10\n');
    const r = await serve(dir, entry);
    const { jobId } = await drawn(r);
    await rm(join(dir, "media", "click_120bpm.wav"));
    const answer = await post<Refused>(r, "/api/export/finish", { jobId });
    expect(answer.status).toBe(409);
    expect(answer.body).toEqual({ code: "X002", message: expect.stringMatching(/^X002 cannot read "media\/click_120bpm\.wav": /) });
    expect(await names(outDir(r))).toEqual([]);
  });

  test("an output that cannot be written is 500 X003, by its path in the project", async () => {
    const r = await small();
    const { jobId } = await drawn(r);
    await mkdir(join(outDir(r), "small.mp4"), { recursive: true });
    const answer = await post<Refused>(r, "/api/export/finish", { jobId });
    expect(answer.status).toBe(500);
    expect(answer.body).toEqual({ code: "X003", message: 'X003 cannot write ".videoscript/out/small.mp4": it is a folder' });
  });

  test("a fault of the program is 500 in JSON, and its own words are kept back", async () => {
    const r = await small();
    vi.spyOn(ExportStore.prototype, "begin").mockImplementationOnce(() => {
      throw new Error(`cannot open ${r.dir}\\secret`);
    });
    const answer = await post<Refused>(r, "/api/export/begin", {});
    expect(answer.status).toBe(500);
    expect(answer.body).toEqual({ code: "internal", message: "internal error" });
    vi.restoreAllMocks();
    expect((await begin(r)).all).toHaveLength(2);
  });

  test("another website cannot drive an export", async () => {
    const r = await small();
    const { jobId, all, timeline } = await drawn(r);
    await rm(segmentFile(r.session.cacheDir, all[0]!.hash));
    const live = await listen(r);
    const good = drawing(timeline, all[0]!);
    const foreign: Record<string, string>[] = [{ Origin: "https://evil.example" }, { Origin: "null" }, { Host: "evil.example" }, { "Sec-Fetch-Site": "cross-site" }, { "Sec-Fetch-Site": "same-site" }];
    for (const headers of foreign) {
      const answers = [
        await ask(r.port, "POST", "/api/export/begin", "{}", headers),
        await ask(r.port, "PUT", `/api/export/segment/${all[0]!.hash}`, good, headers),
        await ask(r.port, "POST", "/api/export/finish", JSON.stringify({ jobId }), headers),
      ];
      expect(answers.map((a) => [a.status, a.text]), JSON.stringify(headers)).toEqual([[403, "forbidden\n"], [403, "forbidden\n"], [403, "forbidden\n"]]);
    }
    expect(await names(outDir(r))).toEqual([]);
    expect(await names(segmentsDir(r))).toHaveLength(1);
    expect(live.seen.filter((m) => m.type === "export")).toEqual([]);

    // The server's own page.
    const own = { Origin: `http://127.0.0.1:${r.port}`, "Sec-Fetch-Site": "same-origin" };
    expect((await ask(r.port, "PUT", `/api/export/segment/${all[0]!.hash}`, good, own)).status).toBe(200);
    const done = await ask(r.port, "POST", "/api/export/finish", JSON.stringify({ jobId }), own);
    expect(done.status).toBe(200);
    expect(Object.keys(done.headers).filter((name) => name.startsWith("access-control-"))).toEqual([]);
    expect(done.headers).toMatchObject({ "cache-control": "no-store", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin" });
  });

  test("each route takes its one method, and nothing else is under /api/export", async () => {
    const r = await small();
    const routes: [string, string][] = [["/api/export/begin", "POST"], [`/api/export/segment/${"0".repeat(64)}`, "PUT"], ["/api/export/finish", "POST"]];
    for (const [path, method] of routes) {
      for (const other of ["GET", "HEAD", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"].filter((m) => m !== method)) {
        const answer = await ask(r.port, other, path);
        expect(answer.status, `${other} ${path}`).toBe(405);
        expect(answer.headers.allow, `${other} ${path}`).toBe(method);
      }
    }
    for (const path of ["/api/export", "/api/export/", "/api/export/segment", "/api/export/segment/a/b", "/api/export/begin/x", "/api/export/cancel"]) {
      expect((await ask(r.port, "POST", path, "{}")).status, path).toBe(404);
    }
  });
});

describe("the server and its store", () => {
  test("a caller in Node finishes the same job at a path of its own", async () => {
    const r = await small();
    const { jobId } = await drawn(r);
    const out = join(r.dir, "elsewhere", "cut.mp4");
    expect(await r.handle.exports.finish(jobId, out)).toEqual({ output: out, frames: 120, seconds: 4 });
  });

  test("closing in the middle of a finish and of an upload stops both and leaves nothing half done", async () => {
    const dir = await mkdtemp(join(tmpdir(), "vs-routes-"));
    const song = join(dir, "tone.wav");
    execFileSync(tc.ffmpeg, ["-v", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=120", song], { windowsHide: true });
    await writeFile(join(dir, "small.vs"), 'project "small" 64x64 @30\nmusic "tone.wav"\nscene one for 4s:\n  rect 10 10\n');
    const r = await serve(dir, join(dir, "small.vs"));
    const { jobId, all, timeline } = await drawn(r);
    const gone = (e: unknown) => String(e);
    const finishing = post(r, "/api/export/finish", { jobId }).then(() => "answered", gone);
    const uploading = put(r, all[0]!.hash, drawing(timeline, all[0]!)).then(() => "answered", gone);
    for (let i = 0; i < 1000 && !spawned.some((s) => s.program === tc.ffmpeg && isRunning(s.child)); i++) await sleep(2);
    await r.handle.close();
    expect(spawned.filter((s) => isRunning(s.child))).toEqual([]);
    await Promise.all([finishing, uploading]);
    for (const folder of [segmentsDir(r), outDir(r)]) expect((await names(folder)).filter((name) => name.endsWith(".part"))).toEqual([]);
    expect(await names(segmentsDir(r))).toHaveLength(2);
    await r.handle.close();
  });
});

test("the codes of the export are explained", async () => {
  for (const code of ["X101", "X102", "X103"]) {
    const lines: string[] = [];
    expect(await main(["explain", code], (line) => lines.push(line)), code).toBe(0);
    expect(lines, code).toHaveLength(1);
    expect(lines[0], code).toMatch(new RegExp(`^${code} \\w.{60,}`));
    const unknown: string[] = [];
    await main(["explain", "X999"], (line) => unknown.push(line));
    expect(unknown[0]).toContain(code);
  }
});
