import { spawnSync, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import type { Socket } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Segment } from "@videoscript/lang";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { WebSocket } from "ws";
import { decodedLumas, encodeSegment, lumaOf, lumas, streamInfo } from "../test/segments.js";
import { complaint, segmentFile } from "./export.js";
import { RawPipe, chooseRawEncoder, rawEngine, type RawEncoder } from "./rawpipe.js";
import { startServer, type ServerHandle } from "./server.js";
import { Session } from "./session.js";
import { findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

// The server's end of the raw frames: a socket that takes them, FFmpeg that encodes them, and the store that keeps what
// comes out. The page is played by a plain WebSocket client, which can do everything wrong that a page could.

/** Every FFmpeg and ffprobe the server has started; and what to start in place of an FFmpeg that takes raw frames. */
const spawned = vi.hoisted(() => ({ all: [] as { child: ChildProcess; program: string; args: string[] }[], instead: null as string | null }));
vi.mock("node:child_process", async (original) => {
  const real = await original<typeof import("node:child_process")>();
  const spawn = (program: string, args: string[], ...rest: unknown[]) => {
    const other = spawned.instead !== null && args.includes("rawvideo") && args.includes("pipe:0");
    const child = (real.spawn as (...all: unknown[]) => ChildProcess)(other ? process.execPath : program, other ? ["-e", spawned.instead, "--", ...args] : args, ...rest);
    spawned.all.push({ child, program, args });
    return child;
  };
  return { ...real, spawn, default: { ...real, spawn } };
});

vi.setConfig({ testTimeout: 60_000 });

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
  spawned.instead = null;
  for (const opened of perTest.splice(0).reverse()) await opened.close();
  expect(spawned.all.filter(({ child }) => isRunning(child)).map(({ program }) => basename(program))).toEqual([]);
  spawned.all.length = 0;
});

afterAll(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

// ---------------------------------------------------------------------------
// A server that takes raw frames, and a client that sends them
// ---------------------------------------------------------------------------

interface Running {
  handle: ServerHandle;
  session: Session;
  dir: string;
  /** Bytes of one frame. */
  size: number;
  all: Segment[];
}

const PIECE = 'project "raw" 64x64 @30\nscene one for 5s:\n  rect 10 10\n';

/** 150 frames of 64x64: segments of 60, 60 and 30. */
async function serve(options: { text?: string; encoder?: RawEncoder; toolchain?: Toolchain; engine?: string; raw?: boolean; files?: string[]; below?: string } = {}): Promise<Running> {
  const { text = PIECE, encoder = "libx264", toolchain = tc, raw = true, files = [], below = "" } = options;
  const top = await mkdtemp(join(tmpdir(), "vs-raw-"));
  made.push(top);
  const dir = join(top, below);
  await mkdir(dir, { recursive: true });
  for (const file of files) await copyFile(file, join(dir, basename(file)));
  const entry = join(dir, "raw.vs");
  await writeFile(entry, text);
  const session = await Session.open(entry, toolchain, { engine: options.engine ?? (raw ? rawEngine(encoder) : ENGINE_VERSION) });
  const handle = await startServer({ session, port: 0, watch: false, editorDir: join(dir, "no-editor"), fontsDir: join(dir, "no-fonts"), render: raw ? { raw: encoder } : {} });
  perTest.push(handle);
  const { width, height } = session.state().timeline!;
  return { handle, session, dir, size: width * height * 1.5, all: handle.exports.begin(session.settings.bitrate).all };
}

const segmentsDir = (r: Running) => join(r.session.cacheDir, "segments");

type Said = { type: string; frame?: number; hash?: string; code?: string; message?: string };

class Client {
  readonly said: Said[] = [];
  readonly closed: Promise<number>;
  private constructor(readonly socket: WebSocket) {
    socket.on("message", (data) => this.said.push(JSON.parse(String(data)) as Said));
    socket.on("error", () => undefined);
    this.closed = new Promise((resolve) => socket.once("close", (code) => resolve(code)));
  }

  static async open(r: Running, headers: Record<string, string> = {}): Promise<Client> {
    const client = new Client(new WebSocket(`${r.handle.url.replace("http", "ws")}/api/export/raw`, { headers }));
    perTest.push({ close: () => client.socket.terminate() });
    await new Promise<void>((resolve, reject) => {
      client.socket.once("open", resolve);
      client.socket.once("unexpected-response", (_req, res) => reject(new Error(`status ${res.statusCode}`)));
      client.socket.once("error", reject);
    });
    return client;
  }

  frame(segment: Segment | string, n: number, bytes: Buffer): void {
    const header = Buffer.alloc(36);
    header.write(typeof segment === "string" ? segment : segment.hash, "hex");
    header.writeUInt32LE(n, 32);
    this.socket.send(Buffer.concat([header, bytes]));
  }

  taken(): number[] {
    return this.said.filter((m) => m.type === "taken").map((m) => m.frame!);
  }

  stored(): string[] {
    return this.said.filter((m) => m.type === "stored").map((m) => m.hash!);
  }

  /** What it was told it did wrong, once the server has closed the socket. */
  async failure(): Promise<Said> {
    await this.closed;
    const failed = this.said.filter((m) => m.type === "failed");
    expect(failed).toHaveLength(1);
    return failed[0]!;
  }
}

/** A frame of one grey that says which it is. */
function grey(r: Running, n: number): Buffer {
  const bytes = Buffer.alloc(r.size, 128);
  bytes.fill(lumaOf(n), 0, (r.size * 2) / 3);
  return bytes;
}

function sendSegment(r: Running, client: Client, segment: Segment, upTo = segment.end): void {
  for (let n = segment.start; n < upTo; n++) client.frame(segment, n, grey(r, n));
}

const run = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, i) => from + i);

// ---------------------------------------------------------------------------
// What comes of the frames
// ---------------------------------------------------------------------------

describe("raw frames", () => {
  test("become the segments they are of: every frame once, in its place, as bright as it was", async () => {
    const r = await serve();
    const client = await Client.open(r);
    for (const segment of r.all) sendSegment(r, client, segment);
    await vi.waitFor(() => expect(client.stored().sort()).toEqual(r.all.map((s) => s.hash).sort()), { timeout: 20_000 });
    // Each is answered once, in order, when FFmpeg has it.
    expect(client.taken()).toEqual(run(0, 150));
    expect(await names(segmentsDir(r))).toEqual(r.all.map((s) => `${s.hash}.mp4`).sort());
    const { output, frames } = await r.handle.exports.finish(r.handle.exports.begin(r.session.settings.bitrate).jobId);
    expect(frames).toBe(150);
    const seen = decodedLumas(tc, output);
    expect(seen).toHaveLength(150);
    for (const [i, luma] of lumas(0, 150).entries()) expect(Math.abs(seen[i]! - luma), `frame ${i}`).toBeLessThanOrEqual(1);
    const [stream] = streamInfo(tc, output);
    expect(stream).toMatchObject({ codec_name: "h264", pix_fmt: "yuv420p", color_range: "tv", color_space: "bt709", color_transfer: "bt709", color_primaries: "bt709" });
  });

  test("a project deeper than the 260 characters Windows paths once had is read, encoded and joined like any other", async () => {
    // Beyond that a program sees only what it asks for in the long form of a path, and the older of the two tools
    // gives up a good deal earlier.
    const top = await mkdtemp(join(tmpdir(), "vs-raw-"));
    made.push(top);
    const [pic, bed] = [join(top, "pic.png"), join(top, "it's a bed.wav")];
    for (const args of [["testsrc2=size=64x64:rate=1", "-frames:v", "1", pic], ["sine=frequency=440:duration=5", bed]]) {
      expect(spawnSync(tc.ffmpeg, ["-v", "error", "-f", "lavfi", "-i", ...args], { windowsHide: true }).status).toBe(0);
    }
    const below = join(...Array.from({ length: 6 }, (_, i) => `a folder whose name is a good deal longer than most, ünï, ${i}`));
    const text = 'project "raw" 64x64 @30\nimage pic = "pic.png"\nmusic "it\'s a bed.wav"\nscene one for 5s:\n  image pic\n';
    const r = await serve({ text, files: [pic, bed], below });
    expect(r.dir.length).toBeGreaterThan(400);
    expect(r.session.state().diagnostics).toEqual([]);
    const client = await Client.open(r);
    for (const segment of r.all) sendSegment(r, client, segment);
    await vi.waitFor(() => expect(client.stored()).toHaveLength(3), { timeout: 20_000 });
    const { output } = await r.handle.exports.finish(r.handle.exports.begin(r.session.settings.bitrate).jobId);
    await copyFile(output, join(top, "out.mp4"));
    expect(decodedLumas(tc, join(top, "out.mp4"))).toHaveLength(150);
    expect(streamInfo(tc, join(top, "out.mp4")).map((s) => s.codec_name)).toEqual(["h264", "aac"]);
  });

  test.runIf(process.platform === "win32")("what FFmpeg says of a file is told by the file's name, however its path was given", async () => {
    const file = "C:\\Users\\some one\\halo\\.videoscript\\cache\\segments\\ab.mp4";
    for (const spelt of [file, `file:${file}`, `file:\\\\?\\${file}`, `\\\\?\\${file}`, `file:${file.replaceAll("\\", "/")}`]) {
      expect(complaint(`[in#0 @ 0001] Error opening input: ${spelt}: No such file\n`, [file]), spelt).toBe(": Error opening input: ab.mp4: No such file");
    }
    const share = "\\\\server\\share\\halo\\ab.mp4";
    expect(complaint(`file:\\\\?\\UNC\\server\\share\\halo\\ab.mp4: Permission denied\n`, [share])).toBe(": ab.mp4: Permission denied");
    expect(complaint("C:\\Users\\some one\\other.mp4: No such file\n", [file])).toBe("");
  });

  test("the encoder is told the piece's rate and no other colours than the frames have", async () => {
    const r = await serve({ text: 'project "raw" 66x50 @29.97\nscene one for 1s:\n  rect 10 10\n' });
    const client = await Client.open(r);
    sendSegment(r, client, r.all[0]!);
    await vi.waitFor(() => expect(client.stored()).toHaveLength(1), { timeout: 20_000 });
    const [stream] = streamInfo(tc, segmentFile(r.session.cacheDir, r.all[0]!.hash));
    expect(stream).toMatchObject({ width: 66, height: 50, avg_frame_rate: "2997/100" });
    // An array of arguments and no shell, and nothing of a path that came from the socket.
    const { args } = spawned.all.find((s) => s.args.includes("rawvideo"))!;
    expect(args.join(" ")).toMatch(/-f rawvideo -pix_fmt nv12 -video_size 66x50 -framerate 29\.97/);
    expect(args.filter((a) => a === "bt709").length).toBeGreaterThanOrEqual(6);
  });

  test("a slow FFmpeg holds the client back: the server does not pile up what it cannot pass on", async () => {
    // Takes a little, waits, takes a little more: ten frames of 1.4 MB in a second.
    spawned.instead = `
      let left = 0;
      process.stdin.pause();
      setInterval(() => { left = 1.4e6; process.stdin.resume(); }, 100);
      process.stdin.on("data", (chunk) => { if ((left -= chunk.length) <= 0) process.stdin.pause(); });
      process.stdin.on("end", () => process.exit(1));`;
    const connect = vi.spyOn(RawPipe.prototype, "connect");
    const r = await serve({ text: 'project "raw" 1280x720 @30\nscene one for 2s:\n  rect 10 10\n' });
    const client = await Client.open(r);
    // The server's end of the connection. What it has not read is with the client, or in the system's hands.
    const theirs = (connect.mock.calls[0]![0] as unknown as { _socket: Socket })._socket;
    connect.mockRestore();
    const bytes = grey(r, 0);
    // It does not wait for the answers, as a page would.
    for (let n = 0; n < 60; n++) client.frame(r.all[0]!, n, bytes);
    await sleep(1500);
    const taken = client.taken();
    expect(taken.length).toBeGreaterThan(2);
    expect(taken.length).toBeLessThan(40);
    expect(taken).toEqual(run(0, taken.length));
    const read = theirs.bytesRead / r.size;
    if (process.env.VS_REPORT) console.log(`${taken.length} of 60 frames taken, ${read.toFixed(1)} read`);
    // The one that is being passed on, the beginning of the next, and one of which the answer is still on its way here.
    expect(read - taken.length).toBeLessThan(3);
    client.socket.terminate();
    await vi.waitFor(() => expect(spawned.all.filter(({ child }) => isRunning(child))).toEqual([]), { timeout: 10_000 });
    expect(await names(segmentsDir(r))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// What is refused
// ---------------------------------------------------------------------------

describe("what is not as it should be", () => {
  test("ends the conversation with the reason, and leaves nothing", async () => {
    const r = await serve();
    const [a, b] = r.all as [Segment, Segment, Segment];
    const good = grey(r, 0);
    const cases: [what: string, send: (client: Client) => void, why: RegExp][] = [
      ["a segment nobody waits for", (c) => c.frame("0".repeat(64), 0, good), /waiting/],
      ["a frame left out", (c) => (c.frame(a, 0, good), c.frame(a, 2, good)), /frame 2 .*frame 1/],
      ["the first frame left out", (c) => c.frame(a, 1, good), /frame 1 .*frame 0/],
      ["a frame sent twice", (c) => (c.frame(a, 0, good), c.frame(a, 0, good)), /frame 0 .*frame 1/],
      ["a frame of another segment", (c) => c.frame(b, 0, good), /frame 0 .*frame 60/],
      ["the right number and the wrong segment", (c) => (c.frame(a, 0, good), c.frame(b, 1, good)), /frame 1 .*was due/],
      ["the next segment before the end of this one", (c) => (sendSegment(r, c, a, 30), c.frame(b, 60, good)), /frame 60 .*frame 30/],
      ["one frame too many", (c) => (sendSegment(r, c, a, 60), c.frame(a, 60, good)), /frame 60 .*frame 0/],
      ["a frame that is too small", (c) => c.frame(a, 0, good.subarray(1)), /6143 bytes.*6144/],
      ["an empty frame", (c) => c.frame(a, 0, Buffer.alloc(0)), /0 bytes.*6144/],
      ["less than a header", (c) => c.socket.send(Buffer.alloc(35)), /not a frame/],
      ["words", (c) => c.socket.send("wibble, and more of it than there is in a header"), /not a frame/],
    ];
    for (const [what, send, why] of cases) {
      const client = await Client.open(r);
      send(client);
      const failed = await client.failure();
      expect(failed.code, what).toBe("X102");
      expect(failed.message, what).toMatch(why);
      expect(failed.message, what).not.toContain(r.dir);
      await vi.waitFor(async () => expect((await names(segmentsDir(r))).filter((name) => name !== `${a.hash}.mp4`), what).toEqual([]), { timeout: 5000 });
      // The one case in which a segment was whole before anything was wrong.
      if (what !== "one frame too many") expect(await names(segmentsDir(r)), what).toEqual([]);
      else await rm(segmentFile(r.session.cacheDir, a.hash), { force: true });
    }
    // And after all that it still works.
    const client = await Client.open(r);
    sendSegment(r, client, r.all[2]!);
    await vi.waitFor(() => expect(client.stored()).toEqual([r.all[2]!.hash]), { timeout: 20_000 });
  });

  test("a message larger than a frame of the piece is cut off by its length, before it has come", async () => {
    const r = await serve();
    const client = await Client.open(r);
    client.frame(r.all[0]!, 0, Buffer.alloc(r.size + 1));
    expect(await client.closed).toBe(1009);
    expect(client.taken()).toEqual([]);
    await vi.waitFor(async () => expect(await names(segmentsDir(r))).toEqual([]), { timeout: 5000 });
  });

  test("one client at a time: another is turned away, and the first goes on", async () => {
    const r = await serve();
    const first = await Client.open(r);
    sendSegment(r, first, r.all[0]!, 30);
    const second = await Client.open(r);
    expect(await second.closed).toBe(1013);
    for (let n = 30; n < 60; n++) first.frame(r.all[0]!, n, grey(r, n));
    await vi.waitFor(() => expect(first.stored()).toHaveLength(1), { timeout: 20_000 });
    first.socket.close();
    await first.closed;
    const third = await vi.waitFor(async () => {
      const client = await Client.open(r);
      sendSegment(r, client, r.all[1]!);
      await vi.waitFor(() => expect(client.stored()).toHaveLength(1), { timeout: 5000 });
      return client;
    }, { timeout: 20_000 });
    expect(third.taken()).toEqual(run(60, 120));
  });

  test("another website cannot send any; and a server that renders nothing, or lets the browser encode, has no such socket", async () => {
    const r = await serve();
    for (const headers of [{ Origin: "https://evil.example" }, { Origin: "null" }, { Host: "evil.example" }, { "Sec-Fetch-Site": "cross-site" }] as Record<string, string>[]) {
      await expect(Client.open(r, headers), JSON.stringify(headers)).rejects.toThrow("403");
    }
    expect((await fetch(`${r.handle.url}/api/export/raw`)).status).toBe(426);
    const plain = await serve({ raw: false });
    await expect(Client.open(plain)).rejects.toThrow("404");
    expect((await fetch(`${plain.handle.url}/api/export/raw`)).status).toBe(404);
  });

  test("the two kinds of segment cannot get into each other's names", async () => {
    // A session whose names are those of the browser's encoder does not take raw frames at all.
    await expect(serve({ engine: ENGINE_VERSION })).rejects.toThrow(/engine/);
    await expect(serve({ encoder: "libx264", engine: rawEngine("h264_qsv") })).rejects.toThrow(/engine/);
    await expect(serve({ raw: false, engine: rawEngine("libx264") })).rejects.toThrow(/engine/);
    // Nor does a server for raw frames take a segment a browser has encoded.
    const r = await serve();
    const [a] = r.all as [Segment];
    const upload = await fetch(`${r.handle.url}/api/export/segment/${a.hash}`, { method: "PUT", body: new Uint8Array(encodeSegment(tc, { frames: 60, width: 64, height: 64 })) });
    expect(upload.status).toBe(404);
    expect(await names(segmentsDir(r))).toEqual([]);
    // The names differ by the version, by the way of encoding and by the encoder.
    expect(new Set([ENGINE_VERSION, rawEngine("libx264"), rawEngine("h264_qsv")]).size).toBe(3);
    for (const encoder of ["libx264", "h264_qsv"] as const) expect(rawEngine(encoder)).toContain(`${ENGINE_VERSION}+raw`);
  });
});

// ---------------------------------------------------------------------------
// When it ends early
// ---------------------------------------------------------------------------

describe("when it ends early", () => {
  test("a socket that drops half way leaves nothing in the cache and no FFmpeg; what was whole is kept", async () => {
    const r = await serve();
    const client = await Client.open(r);
    sendSegment(r, client, r.all[0]!);
    sendSegment(r, client, r.all[1]!, 90);
    await vi.waitFor(() => expect(client.taken().length).toBeGreaterThanOrEqual(80), { timeout: 20_000 });
    client.socket.terminate();
    await vi.waitFor(async () => expect(await names(segmentsDir(r))).toEqual([`${r.all[0]!.hash}.mp4`]), { timeout: 20_000 });
    await vi.waitFor(() => expect(spawned.all.filter(({ child }) => isRunning(child))).toEqual([]), { timeout: 5000 });
    expect(r.handle.exports.begin(r.session.settings.bitrate).missing.map((s) => s.index)).toEqual([1, 2]);
  });

  test("closing the server kills FFmpeg at once, wherever it is, and leaves no temporary file", async () => {
    for (const upTo of [1, 40, 60]) {
      const r = await serve();
      const client = await Client.open(r);
      sendSegment(r, client, r.all[0]!, upTo);
      await vi.waitFor(() => expect(client.taken().length).toBe(upTo), { timeout: 20_000 });
      const at = performance.now();
      await r.handle.close();
      expect(performance.now() - at).toBeLessThan(3000);
      expect(spawned.all.filter(({ child }) => isRunning(child))).toEqual([]);
      expect((await names(segmentsDir(r))).filter((name) => name.endsWith(".part"))).toEqual([]);
      await client.closed;
    }
  });

  test("closing does not wait for an FFmpeg that has stopped listening", async () => {
    spawned.instead = "process.stdin.pause(); setInterval(() => {}, 1000);";
    const r = await serve({ text: 'project "raw" 640x360 @30\nscene one for 2s:\n  rect 10 10\n' });
    const client = await Client.open(r);
    sendSegment(r, client, r.all[0]!, 20);
    await vi.waitFor(() => expect(spawned.all.some((s) => s.args.includes("rawvideo"))).toBe(true), { timeout: 5000 });
    await sleep(300);
    const at = performance.now();
    await r.handle.close();
    expect(performance.now() - at).toBeLessThan(3000);
    expect(await names(segmentsDir(r))).toEqual([]);
  });

  test("an FFmpeg that fails is X205 with its last words, and none of a path of this machine", async () => {
    const said = "process.stderr.write('[h264 @ 000] the encoder is out of ink\\n');";
    for (const [what, code] of [
      ["at once", `${said} process.exit(1);`],
      ["after some frames", `${said} let n = 0; process.stdin.on("data", (c) => { if ((n += c.length) > 50000) process.exit(1); });`],
      ["at the end", `${said} process.stdin.resume().on("end", () => process.exit(1));`],
    ] as const) {
      spawned.instead = code;
      const r = await serve();
      const client = await Client.open(r);
      sendSegment(r, client, r.all[0]!);
      const failed = await client.failure();
      expect(failed.code, what).toBe("X205");
      expect(failed.message, what).toMatch(/^X205 .*frames 0 to 59.*out of ink/);
      expect(failed.message, what).not.toContain(tmpdir());
      await vi.waitFor(async () => expect(await names(segmentsDir(r)), what).toEqual([]), { timeout: 5000 });
    }
  });

  test("an FFmpeg that says it is done and has written nothing of use is not believed", async () => {
    spawned.instead = `process.stdin.resume().on("end", () => { require("node:fs").writeFileSync(process.argv.at(-1).replace(/^file:/, ""), "not a film"); process.exit(0); });`;
    const r = await serve();
    const client = await Client.open(r);
    sendSegment(r, client, r.all[0]!);
    expect((await client.failure()).code).toBe("X102");
    await vi.waitFor(async () => expect(await names(segmentsDir(r))).toEqual([]), { timeout: 5000 });
  });
});

// ---------------------------------------------------------------------------
// Which encoder
// ---------------------------------------------------------------------------

describe("chooseRawEncoder", () => {
  const piece = { width: 640, height: 360, fps: 30 };
  const listed = (): Toolchain => ({ ...tc, encoders: { h264_qsv: true, libx264: true } });

  test("the GPU's when it is listed and works; FFmpeg's own when it is listed and does not", async () => {
    // Whatever this machine has, the one chosen encodes.
    expect(["h264_qsv", "libx264"]).toContain(await chooseRawEncoder(listed(), piece, 12e6));
    // A program that fails whatever it is asked: an encoder that is listed and has no hardware.
    expect(await chooseRawEncoder({ ...listed(), ffmpeg: tc.ffprobe }, piece, 12e6)).toBe("libx264");
    expect(spawned.all).toHaveLength(2);
  });

  test("one that is not listed is not tried, nor is the GPU's for a tiny picture, whose fades it draws in steps", async () => {
    expect(await chooseRawEncoder(listed(), { width: 256, height: 256, fps: 30 }, 12e6)).toBe("libx264");
    expect(await chooseRawEncoder({ ...tc, encoders: { libx264: true } }, piece, 12e6)).toBe("libx264");
    expect(await chooseRawEncoder({ ...tc, encoders: {} }, piece, 12e6)).toBe("libx264");
    expect(spawned.all).toEqual([]);
  });

  test("an FFmpeg with neither is a toolchain to set up again", async () => {
    await expect(chooseRawEncoder({ ...tc, encoders: { h264_qsv: false, libx264: false } }, piece, 12e6)).rejects.toThrow(/^X001 .*libx264/);
  });

  test("each encodes what it is given", async () => {
    for (const encoder of ["libx264", ...((await chooseRawEncoder(tc, piece, 12e6)) === "h264_qsv" ? ["h264_qsv" as const] : [])] as RawEncoder[]) {
      const r = await serve({ encoder, text: PIECE.replace("64x64", "640x360") });
      const client = await Client.open(r);
      sendSegment(r, client, r.all[2]!);
      await vi.waitFor(() => expect(client.stored(), encoder).toHaveLength(1), { timeout: 20_000 });
      const seen = decodedLumas(tc, segmentFile(r.session.cacheDir, r.all[2]!.hash));
      expect(seen, encoder).toHaveLength(30);
      for (const [i, luma] of lumas(120, 150).entries()) expect(Math.abs(seen[i]! - luma), `${encoder}, frame ${120 + i}`).toBeLessThanOrEqual(1);
      expect(spawned.all.some((s) => s.args.includes(encoder))).toBe(true);
    }
  });
});
