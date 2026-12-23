import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, truncate, writeFile } from "node:fs/promises";
import { request as httpRequest, type IncomingHttpHeaders } from "node:http";
import net, { type AddressInfo } from "node:net";
import { networkInterfaces, tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { WebSocket, type ClientOptions } from "ws";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import type { Diagnostic } from "@videoscript/lang";
import { tempProject } from "../../../tests/helpers/project.js";
import { main } from "./cli.js";
import * as api from "./index.js";
import { DEFAULT_PORT, segmentFile, startServer, type SegmentsMessage, type ServerHandle, type ServerOptions, type StatePayload } from "./server.js";
import { Session } from "./session.js";
import { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

const root = fileURLToPath(new URL("../../../", import.meta.url));
/** The engine's fonts, read and never written. */
const realFonts = join(root, "packages", "engine", "assets", "fonts");

let tc: Toolchain;
let dataDir: string;

/** Folders to remove when the file is done. */
const made: string[] = [];
/** What a test opened, closed after it whether it passed or not. */
const perTest: { close(): Promise<unknown> | unknown }[] = [];

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const sha256 = async (path: string) => createHash("sha256").update(await readFile(path)).digest("hex");
/** The id a source file goes by: the start of the hash of its bytes. */
const idOf = async (path: string) => (await sha256(path)).slice(0, 16);

/** What marks a secret that must never leave the machine through the server. */
const SECRET = "TOP SECRET: outside the served folder";
const INDEX = "<!doctype html><title>stand-in editor</title><p>hello</p>\n";

/**
 * A folder that stands in for the editor's built files, with a file beside it
 * that must not be reachable:
 *
 *   <tmp>/secret.txt
 *   <tmp>/site/index.html, assets/app.js, assets/style.css, assets/deep/data.json, assets/logo.svg, notes.txt, blob.bin
 *   <tmp>/site/.env, .videoscript/cache/hashes.json, assets/.hidden      (never served)
 */
async function site(): Promise<{ tmp: string; editorDir: string; secret: string }> {
  const tmp = await mkdtemp(join(tmpdir(), "vs-site-"));
  made.push(tmp);
  const editorDir = join(tmp, "site");
  await mkdir(join(editorDir, "assets", "deep"), { recursive: true });
  await mkdir(join(editorDir, ".videoscript", "cache"), { recursive: true });
  const secret = join(tmp, "secret.txt");
  await writeFile(secret, SECRET);
  await writeFile(join(editorDir, "index.html"), INDEX);
  await writeFile(join(editorDir, "assets", "app.js"), "console.log('app');\n");
  await writeFile(join(editorDir, "assets", "style.css"), "body { margin: 0 }\n");
  await writeFile(join(editorDir, "assets", "deep", "data.json"), '{"deep":true}\n');
  await writeFile(join(editorDir, "assets", "logo.svg"), '<svg xmlns="http://www.w3.org/2000/svg"/>\n');
  await writeFile(join(editorDir, "notes.txt"), "plain\n");
  await writeFile(join(editorDir, "blob.bin"), Buffer.from([0, 1, 2, 3]));
  await writeFile(join(editorDir, ".env"), SECRET);
  await writeFile(join(editorDir, ".videoscript", "cache", "hashes.json"), SECRET);
  await writeFile(join(editorDir, "assets", ".hidden"), SECRET);
  return { tmp, editorDir, secret };
}

interface Running {
  handle: ServerHandle;
  url: string;
  port: number;
  session: Session;
  /** The project's folder. */
  dir: string;
  entry: string;
  /** The entry's text as the fixture has it. */
  text: string;
  editorDir: string;
  /** A file beside the editor's folder that no request may reach. */
  secret: string;
}

/** A fresh copy of the fixture project with a server on it, on a port the system chooses unless one is given. */
async function start(options: Partial<Omit<ServerOptions, "session">> = {}, keep: { close(): unknown }[] = perTest): Promise<Running> {
  const { dir, entry } = await tempProject();
  made.push(dir);
  const pages = await site();
  const session = await Session.open(entry, tc);
  const editorDir = options.editorDir ?? pages.editorDir;
  const handle = await startServer({ port: 0, fontsDir: realFonts, ...options, editorDir, session });
  keep.push(handle);
  return { handle, url: handle.url, port: handle.port, session, dir, entry, text: await readFile(entry, "utf8"), editorDir, secret: pages.secret };
}

/** The fixture with the last scene's dot recoloured: a new timeline whose third segment alone is new. */
const recoloured = (text: string) => text.replace("fill ink\n  zoom", "fill signal\n  zoom");

interface Answer {
  status: number;
  headers: IncomingHttpHeaders;
  body: Buffer;
  text: string;
}

/**
 * One request written by hand with `node:http`. `fetch` cannot be used where
 * the exact bytes matter: it tidies `..` out of a path before sending it, and
 * it sends its own `Host` whatever header it is given.
 */
function ask(port: number, path: string, options: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: "127.0.0.1", port, path, method: options.method ?? "GET", headers: options.headers, agent: false }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => {
        const body = Buffer.concat(chunks);
        resolve({ status: res.statusCode ?? 0, headers: res.headers, body, text: body.toString("utf8") });
      });
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end(options.body);
  });
}

/** Bytes written straight to the socket, for requests no HTTP client will write. Resolves with everything the server sent back. */
function rawExchange(port: number, bytes: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    let got = "";
    socket.on("connect", () => socket.write(bytes));
    socket.on("data", (chunk) => (got += String(chunk)));
    socket.on("close", () => resolve(got));
    socket.on("error", reject);
    socket.setTimeout(3000, () => socket.destroy());
  });
}

/** A state with its segments, which is what a client has as soon as a save has been dealt with. */
type Whole = StatePayload & { segments: NonNullable<StatePayload["segments"]> };
const getState = async (url: string): Promise<Whole> => (await (await fetch(`${url}/api/state`)).json()) as Whole;

type StateMessage = Whole & { type: string };
type Said = (StatePayload & { type: "state" }) | SegmentsMessage;

/** A client of the live socket that keeps what it is sent, in order. */
class Live {
  /** The states, each once it is whole: when its segments came in a message of their own, they are put into it. */
  readonly seen: StateMessage[] = [];
  /** Everything as it was sent. */
  readonly said: Said[] = [];
  readonly closed: Promise<{ code: number; reason: string }>;
  private cursor = 0;
  private waiting: (() => void)[] = [];
  private last: (StatePayload & { type: "state" }) | null = null;

  private constructor(readonly socket: WebSocket) {
    socket.on("message", (data) => {
      const message = JSON.parse(String(data)) as Said;
      this.said.push(message);
      if (message.type === "state") this.last = message;
      else if (message.type === "segments" && this.last?.revision === message.revision) this.last = { ...this.last, ...message, type: "state" };
      if (this.last !== null && this.last.segments !== null) this.seen.push(this.last as StateMessage);
      for (const wake of this.waiting.splice(0)) wake();
    });
    this.closed = new Promise((resolve) => socket.on("close", (code, reason) => resolve({ code, reason: String(reason) })));
  }

  static open(url: string, options: ClientOptions = {}): Promise<Live> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(`${url.replace(/^http/, "ws")}/api/live`, options);
      const live = new Live(socket);
      perTest.push(live);
      socket.once("open", () => resolve(live));
      socket.once("error", reject);
    });
  }

  /** The first of all messages that passes `wanted`, as it was sent, as soon as it is there. */
  async hear(wanted: (message: Said) => boolean, ms = 20_000): Promise<Said> {
    for (const deadline = Date.now() + ms; ; ) {
      const found = this.said.find(wanted);
      if (found !== undefined) return found;
      if (Date.now() > deadline) throw new Error(`no such message within ${ms} ms among ${JSON.stringify(this.said.map(({ type, revision }) => [type, revision]))}`);
      await Promise.race([new Promise<void>((wake) => this.waiting.push(wake)), sleep(100)]);
    }
  }

  /** The next state not yet taken that passes `wanted`; the ones before it are skipped. Rejects after `ms`. */
  async take(wanted: (message: StateMessage) => boolean = () => true, ms = 2000): Promise<StateMessage> {
    const deadline = Date.now() + ms;
    for (;;) {
      while (this.cursor < this.seen.length) {
        const message = this.seen[this.cursor++]!;
        if (wanted(message)) return message;
      }
      const left = deadline - Date.now();
      if (left <= 0) throw new Error(`no such message within ${ms} ms; the last of ${this.seen.length} was ${JSON.stringify(this.seen.at(-1))?.slice(0, 300)}`);
      await new Promise<void>((wake) => {
        const timer = setTimeout(wake, left);
        this.waiting.push(() => {
          clearTimeout(timer);
          wake();
        });
      });
    }
  }

  /** Every message that arrives in the next `ms` and has not been taken. */
  async during(ms: number): Promise<StateMessage[]> {
    await sleep(ms);
    const got = this.seen.slice(this.cursor);
    this.cursor = this.seen.length;
    return got;
  }

  close(): void {
    this.socket.terminate();
  }
}

/** How the server answers a request to open the live socket: "open", or the status it refused with. */
function upgrade(port: number, options: ClientOptions = {}, path = "/api/live"): Promise<number | "open"> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`, options);
    socket.once("open", () => {
      socket.terminate();
      resolve("open");
    });
    socket.once("unexpected-response", (_req, res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    });
    socket.once("error", reject);
  });
}

/** A plain TCP server holding a port on 127.0.0.1, as some other program would. Rejects when the port cannot be had. */
function block(port: number): Promise<{ port: number; close(): Promise<void> }> {
  return new Promise((resolve, reject) => {
    const server = net.createServer((socket) => socket.destroy());
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const holder = { port: (server.address() as AddressInfo).port, close: () => new Promise<void>((done) => server.close(() => done())) };
      perTest.push(holder);
      resolve(holder);
    });
  });
}

/** True when a port on 127.0.0.1 can be bound right now. */
async function isFree(port: number): Promise<boolean> {
  try {
    await (await block(port)).close();
    return true;
  } catch {
    return false;
  }
}

/** True when a TCP connection to the address is accepted. */
function reaches(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (answer: boolean) => {
      socket.destroy();
      resolve(answer);
    };
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.setTimeout(1500, () => done(false));
  });
}

const corsHeaders = (headers: IncomingHttpHeaders) => Object.keys(headers).filter((name) => name.startsWith("access-control-"));

beforeAll(() => {
  // The repository's own data directory unless the documented override says otherwise.
  dataDir = resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata"));
  tc = findToolchain(dataDir);
});

afterEach(async () => {
  vi.restoreAllMocks();
  for (const opened of perTest.splice(0).reverse()) await opened.close();
});

afterAll(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

describe("the plan's tests", () => {
  test("state returns the compiled timeline and segment list", async () => {
    const { url } = await start();
    const response = await fetch(`${url}/api/state`);
    expect(response.status).toBe(200);
    const state = (await response.json()) as Whole;
    expect(state.timeline!.duration).toBe(180); // 180 frames
    expect(state.segments).toHaveLength(3); // 3 segments
    expect(state.segments.map((s) => s.cached)).toEqual([false, false, false]); // none cached
    // Stricter than the plan: the whole shape.
    expect(state.segments.map((s) => [s.index, s.start, s.end])).toEqual([[0, 0, 60], [1, 60, 120], [2, 120, 180]]);
    expect(state.segments.every((s) => /^[0-9a-f]{64}$/.test(s.hash))).toBe(true);
    expect(state).toMatchObject({ revision: 1, file: "mini.vs", diagnostics: [], dirtyRanges: [[0, 180]] });
    expect(state.timeline).toMatchObject({ name: "mini", width: 1080, height: 1920, fps: 30 });
    expect(Object.keys(state).sort()).toEqual(["diagnostics", "dirtyRanges", "file", "revision", "segments", "timeline"]);
  });

  test("saving the file pushes a new state over the socket", async () => {
    const { url, entry, text } = await start();
    const client = await Live.open(url);
    const first = await client.take();
    expect(first.type).toBe("state");
    expect(first.revision).toBe(1);

    await writeFile(entry, recoloured(text));
    const next = await client.take((m) => m.revision > first.revision); // within 2 s
    expect(next.type).toBe("state");
    expect(next.revision).toBe(2);
    expect(next.dirtyRanges).toEqual([[120, 180]]);
    expect(next.segments.map((s, i) => s.hash === first.segments[i]!.hash)).toEqual([true, true, false]);
    expect(next.diagnostics).toEqual([]);
    expect(await getState(url)).toEqual({ ...next, type: undefined });
  });

  test("a broken save keeps the last timeline and reports diagnostics", async () => {
    const { url, entry, text } = await start();
    const client = await Live.open(url);
    const first = await client.take();

    await writeFile(entry, `${text}wibble\n`);
    const bad = await client.take();
    expect(bad.revision).toBe(first.revision); // the same revision
    expect(bad.timeline).toEqual(first.timeline); // and timeline
    expect(bad.diagnostics.some((d) => d.code === "E111")).toBe(true); // and an E111 diagnostic
    expect(bad.segments).toEqual(first.segments);
    expect(bad.dirtyRanges).toEqual([]);
    expect(bad.diagnostics.every((d) => d.file === "mini.vs")).toBe(true);

    // The whole file replaced by one word: still the last picture, and still said to be wrong.
    await writeFile(entry, "wibble");
    const worse = await client.take();
    expect(worse.revision).toBe(first.revision);
    expect(worse.timeline).toEqual(first.timeline);
    expect(worse.diagnostics.some((d) => d.code === "E111")).toBe(true);

    // Mended: the diagnostics go, and the timeline never left.
    await writeFile(entry, text);
    const mended = await client.take();
    expect(mended.diagnostics).toEqual([]);
    expect(mended.revision).toBe(first.revision);
  });

  test("a half-written file does not crash the watcher", async () => {
    const { url, entry, text } = await start();
    const client = await Live.open(url);
    const first = await client.take();

    await truncate(entry, 0); // truncate to 0 bytes
    const empty = await client.take();
    expect(empty.revision).toBe(first.revision);
    expect(empty.timeline).toEqual(first.timeline);
    expect(empty.diagnostics.length).toBeGreaterThan(0);
    expect((await fetch(`${url}/api/state`)).status).toBe(200);

    await writeFile(entry, text.slice(0, text.indexOf('"MINI"') + 3)); // cut off inside a string
    const half = await client.take();
    expect(half.timeline).toEqual(first.timeline);
    expect(half.diagnostics.some((d) => d.code === "E103")).toBe(true);

    await writeFile(entry, text); // then restore
    const whole = await client.take();
    expect(whole.diagnostics).toEqual([]);
    expect((await getState(url)).timeline!.duration).toBe(180); // the server still answers

    // And the watcher is still watching.
    await writeFile(entry, recoloured(text));
    expect((await client.take()).revision).toBe(2);
  });

  test("sources honour Range", async () => {
    const { url, dir } = await start();
    const path = join(dir, "media", "still.png");
    const bytes = await readFile(path);
    const response = await fetch(`${url}/media/source/${await idOf(path)}`, { headers: { Range: "bytes=0-99" } });
    expect(response.status).toBe(206); // 206
    expect(response.headers.get("content-range")).toBe(`bytes 0-99/${bytes.length}`); // with Content-Range
    expect(response.headers.get("content-length")).toBe("100");
    expect(Buffer.from(await response.arrayBuffer()).equals(bytes.subarray(0, 100))).toBe(true);
  });

  test("only sources of the current timeline are served", async () => {
    const { url } = await start();
    expect((await fetch(url + "/media/source/0000000000000000")).status).toBe(404);
    expect((await fetch(url + "/media/source/..%2F..%2Fsecret")).status).toBe(404);
    expect((await fetch(url + "/media/source/missing:badge")).status).toBe(404);
  });

  test("requests for another host or from another origin are refused", async () => {
    const { url, port } = await start();
    // The plan writes this with `fetch`, which sends its own Host whatever header it is given (the request would be
    // answered with 200, having never carried the other name). `node:http` sends the header as written.
    expect((await ask(port, "/api/state", { headers: { Host: "evil.example" } })).status).toBe(403);
    expect((await fetch(url + "/api/state", { headers: { Origin: "https://evil.example" } })).status).toBe(403);
    // The premise: the same two requests without the bad header are answered.
    expect((await ask(port, "/api/state", { headers: { Host: `127.0.0.1:${port}` } })).status).toBe(200);
    expect((await fetch(url + "/api/state")).status).toBe(200);
  });

  test("the server listens on 127.0.0.1 only", async () => {
    const listen = vi.spyOn(net.Server.prototype, "listen");
    const { handle } = await start();
    const addresses = listen.mock.contexts.map((server) => (server as net.Server).address());
    listen.mockRestore();
    expect(addresses).toEqual([{ address: "127.0.0.1", family: "IPv4", port: handle.port }]); // address().address === "127.0.0.1"
    expect(handle.url).toBe(`http://127.0.0.1:${handle.port}`);

    // And from outside: the port answers on the loopback address and on no other address this machine has.
    expect(await reaches("127.0.0.1", handle.port)).toBe(true);
    const others = Object.values(networkInterfaces()).flatMap((list) => list ?? []).filter((a) => a.family === "IPv4" && !a.internal).map((a) => a.address);
    for (const address of [...others, "::1"]) expect(await reaches(address, handle.port), address).toBe(false);
  });

  test("a taken port falls through to the next one", async () => {
    const taken = await block(0); // a port some other program holds
    const { handle, url } = await start({ port: taken.port });
    expect(handle.port).toBeGreaterThan(taken.port);
    expect(handle.port).toBeLessThan(taken.port + 20);
    expect(handle.url).toBe(`http://127.0.0.1:${handle.port}`);
    expect((await getState(url)).timeline!.duration).toBe(180);
    // The next one: every port passed over on the way was taken too.
    for (let port = taken.port + 1; port < handle.port; port++) expect(await isFree(port), String(port)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// The state
// ---------------------------------------------------------------------------

describe("the state", () => {
  test("is JSON that is never kept by a browser, and HEAD gives its headers alone", async () => {
    const { port } = await start();
    const got = await ask(port, "/api/state");
    expect(got.status).toBe(200);
    expect(got.headers["content-type"]).toBe("application/json; charset=utf-8");
    expect(got.headers["cache-control"]).toBe("no-store");
    expect(got.headers["content-length"]).toBe(String(got.body.length));
    expect((JSON.parse(got.text) as StatePayload).revision).toBe(1);

    const head = await ask(port, "/api/state", { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(head.body.length).toBe(0);
    expect(head.headers["content-length"]).toBe(String(got.body.length));
    expect(head.headers["content-type"]).toBe("application/json; charset=utf-8");

    expect((await ask(port, "/api/state?now=1")).status).toBe(200); // a query is not part of the path
  });

  test("names the file by its base name and holds no path of this machine", async () => {
    const { port, dir } = await start();
    const text = (await ask(port, "/api/state")).text;
    expect((JSON.parse(text) as StatePayload).file).toBe("mini.vs");
    for (const local of [dir, dirname(dir), basename(dir), root]) {
      expect(text).not.toContain(local);
      expect(text).not.toContain(local.replaceAll("\\", "/"));
      expect(text).not.toContain(local.replaceAll("\\", "\\\\")); // as JSON writes a backslash
    }
    expect(text).not.toMatch(/[A-Za-z]:[\\/]/); // a drive
    expect(text).not.toContain("\\\\"); // any backslash at all
  });

  test("a segment is cached when its file is in the cache's segments folder", async () => {
    const { url, session, dir } = await start();
    const before = await getState(url);
    const hash = before.segments[1]!.hash;
    const file = segmentFile(session.cacheDir, hash);
    expect(file).toBe(join(dir, ".videoscript", "cache", "segments", `${hash}.mp4`));

    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, "stand-in for an encoded segment");
    // Files with other names, and a folder with the right one, are not segments.
    await writeFile(join(dirname(file), `${before.segments[0]!.hash}.mp4.tmp`), "half written");
    await mkdir(segmentFile(session.cacheDir, before.segments[2]!.hash));
    expect((await getState(url)).segments.map((s) => s.cached)).toEqual([false, true, false]);

    await rm(file);
    expect((await getState(url)).segments.map((s) => s.cached)).toEqual([false, false, false]);
  });

  test("a project that does not compile is served: no timeline, its diagnostics, no segments", async () => {
    const { dir, entry } = await tempProject();
    made.push(dir);
    await writeFile(entry, 'project "t" 1080x1920 @30\nscene s:\n  rect 10 10\n');
    const session = await Session.open(entry, tc);
    const handle = await startServer({ session, port: 0, editorDir: join(dir, "nowhere"), fontsDir: realFonts });
    perTest.push(handle);
    const state = await getState(handle.url);
    expect(state).toMatchObject({ revision: 0, timeline: null, segments: [], dirtyRanges: [] });
    expect(state.diagnostics.map((d) => d.code)).toEqual(["E301"]);

    // And it comes to life when the file is mended.
    const client = await Live.open(handle.url);
    expect((await client.take()).timeline).toBeNull();
    await writeFile(entry, 'project "t" 1080x1920 @30\nscene s for 1s:\n  rect 10 10\n');
    const mended = await client.take();
    expect(mended).toMatchObject({ revision: 1, diagnostics: [], dirtyRanges: [[0, 30]] });
    expect(mended.timeline!.duration).toBe(30);
  });

  test("a project with no scenes is served as an empty piece", async () => {
    const { dir, entry } = await tempProject();
    made.push(dir);
    await writeFile(entry, 'project "t" 1080x1920 @30\n');
    const handle = await startServer({ session: await Session.open(entry, tc), port: 0, editorDir: join(dir, "nowhere"), fontsDir: realFonts });
    perTest.push(handle);
    const state = await getState(handle.url);
    expect(state.timeline).toMatchObject({ duration: 0, scenes: [], layers: [] });
    expect(state.segments).toEqual([]);
    expect(state.dirtyRanges).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// The live socket and the watcher
// ---------------------------------------------------------------------------

describe("the live socket", () => {
  test("a client is sent the current state as soon as it connects, as a state message", async () => {
    const { url } = await start();
    const client = await Live.open(url);
    const first = await client.take(() => true, 1000);
    expect(Object.keys(first).sort()).toEqual(["diagnostics", "dirtyRanges", "file", "revision", "segments", "timeline", "type"]);
    expect(first.type).toBe("state");
    const { type: _type, ...payload } = first;
    expect(payload).toEqual(await getState(url));
    expect(await client.during(300)).toEqual([]); // once, not over and over
  });

  test("two clients both receive a pushed state", async () => {
    const { url, entry, text } = await start();
    const [a, b] = [await Live.open(url), await Live.open(url)];
    await Promise.all([a.take(), b.take()]);
    await writeFile(entry, recoloured(text));
    const [toA, toB] = await Promise.all([a.take(), b.take()]);
    expect(toA.revision).toBe(2);
    expect(toB).toEqual(toA);
  });

  test("a client connecting later gets the current state at once", async () => {
    const { url, entry, text } = await start();
    const early = await Live.open(url);
    await early.take();
    await writeFile(entry, `${recoloured(text)}wibble\n`); // a new state the late client never saw pushed
    await writeFile(entry, recoloured(text));
    await early.take((m) => m.revision === 2 && m.diagnostics.length === 0);

    const late = await Live.open(url);
    const first = await late.take(() => true, 1000);
    expect(first.revision).toBe(2);
    expect(first.diagnostics).toEqual([]);
    const { type: _type, ...payload } = first;
    expect(payload).toEqual(await getState(url));
  });

  test("the diagnostics are pushed when they change though the revision stands still", async () => {
    const { url, entry, text } = await start();
    const client = await Live.open(url);
    await client.take();
    await writeFile(entry, `${text}wibble\n`);
    const bad = await client.take();
    await writeFile(entry, `${text}\n\ngribble\n`);
    const worse = await client.take();
    expect(worse.revision).toBe(bad.revision);
    expect(worse.diagnostics).not.toEqual(bad.diagnostics);
    expect(worse.diagnostics.some((d) => d.code === "E111" && d.line > bad.diagnostics[0]!.line)).toBe(true);
  });

  test("a save that changes nothing a client shows pushes nothing", async () => {
    const { url, entry, text, session } = await start();
    const client = await Live.open(url);
    await client.take();
    const refresh = vi.spyOn(session, "refresh");
    await writeFile(entry, `${text}# just a note\n`); // a comment: the same timeline, the same diagnostics
    await writeFile(join(dirname(entry), "media", "unused.txt"), "a file the script does not name");
    expect(await client.during(600)).toEqual([]);
    expect(refresh).toHaveBeenCalled(); // it was looked at, and found to change nothing
    expect((await getState(url)).revision).toBe(1);
  });

  test("ten quick saves end in few refreshes and the state of the last one", async () => {
    const { url, entry, text, session } = await start();
    const client = await Live.open(url);
    await client.take();
    await sleep(150); // let what the copying of the project left behind settle
    const refresh = vi.spyOn(session, "refresh");

    for (let i = 1; i <= 10; i++) {
      await writeFile(entry, text.replace("scene three for 2s", `scene three for ${20 + i}f`));
      await sleep(10);
    }
    const last = await client.take((m) => m.timeline?.duration === 150);
    const stragglers = await client.during(500);
    expect(refresh.mock.calls.length).toBeGreaterThanOrEqual(1);
    expect(refresh.mock.calls.length).toBeLessThanOrEqual(3);
    expect(client.seen.length).toBeLessThanOrEqual(4); // the one on connecting, and a few
    expect(stragglers.every((m) => m.timeline?.duration === 150)).toBe(true);

    // The state is the one a fresh look at the file gives.
    const fresh = (await Session.open(entry, tc)).state();
    const served = await getState(url);
    expect(served.timeline).toEqual(JSON.parse(JSON.stringify(fresh.timeline)));
    expect(served.segments.map((s) => s.hash)).toEqual(fresh.segments.map((s) => s.hash));
    expect(served.diagnostics).toEqual([]);
    expect(last.timeline).toEqual(served.timeline);
  });

  test("changes that never stop for 80 ms are still looked at", async () => {
    const { url, entry, text, dir } = await start();
    const client = await Live.open(url);
    await client.take();
    await writeFile(entry, recoloured(text));
    // Something keeps writing into the project's folder, faster than the debounce.
    let noisy = true;
    const noise = (async () => {
      for (let i = 0; noisy; i++) {
        await writeFile(join(dir, "media", "log.txt"), String(i));
        await sleep(20);
      }
    })();
    try {
      expect((await client.take((m) => m.revision === 2, 1500)).revision).toBe(2);
    } finally {
      noisy = false;
      await noise;
    }
  });

  test("a font file put where the script says pushes the state with its letters", async () => {
    const { url, entry, dir } = await start();
    const client = await Live.open(url);
    await client.take();
    await writeFile(entry, 'project "t" 1080x1920 @30\nscene s for 1s:\n  text "Halo":\n    font "assets/Mine.ttf"\n');
    const without = await client.take();
    expect(without.diagnostics.map((d) => d.code)).toEqual(["E208"]);
    await mkdir(join(dir, "assets"), { recursive: true });
    await copyFile(join(realFonts, "Anton-Regular.ttf"), join(dir, "assets", "Mine.ttf"));
    const with_ = await client.take((m) => m.diagnostics.length === 0);
    expect(Object.keys(with_.timeline!.glyphs).map((key) => key.split(":")[0])).toEqual(Array(4).fill("assets/Mine.ttf"));
  });

  test("an asset replaced on disk pushes a state with a new source id", async () => {
    const { url, dir } = await start();
    const still = join(dir, "media", "still.png");
    const oldId = await idOf(still);
    const client = await Live.open(url);
    const first = await client.take();
    expect(Object.keys(first.timeline!.sources)).toContain(oldId);
    expect((await fetch(`${url}/media/source/${oldId}`)).status).toBe(200);

    await copyFile(join(dir, "media", "odd name ünï.png"), still);
    const next = await client.take((m) => m.revision === 2);
    const newId = await idOf(still);
    expect(newId).not.toBe(oldId);
    expect(Object.keys(next.timeline!.sources)).toContain(newId);
    expect(Object.keys(next.timeline!.sources)).not.toContain(oldId);
    expect(next.timeline!.sources[newId]).toMatchObject({ kind: "image", path: "media/still.png", width: 1081, height: 607 });
    expect(next.dirtyRanges).toEqual([[60, 120]]); // the scene that shows the picture

    // The old id is gone with the old bytes; the new one answers with the new ones.
    expect((await fetch(`${url}/media/source/${oldId}`)).status).toBe(404);
    const served = await fetch(`${url}/media/source/${newId}`);
    expect(served.status).toBe(200);
    expect(Buffer.from(await served.arrayBuffer()).equals(await readFile(still))).toBe(true);
  });

  test("an asset that goes missing, and comes back, is noticed", async () => {
    const { url, dir } = await start();
    const still = join(dir, "media", "still.png");
    const id = await idOf(still);
    const bytes = await readFile(still);
    const client = await Live.open(url);
    await client.take();

    await rm(still);
    const gone = await client.take((m) => m.diagnostics.some((d) => d.code === "W405"));
    expect(Object.keys(gone.timeline!.sources)).toContain("missing:still");
    expect((await fetch(`${url}/media/source/${id}`)).status).toBe(404);
    expect((await fetch(`${url}/media/source/missing:still`)).status).toBe(404);

    await writeFile(still, bytes);
    const back = await client.take((m) => m.diagnostics.length === 0);
    expect(Object.keys(back.timeline!.sources)).toContain(id);
    expect((await fetch(`${url}/media/source/${id}`)).status).toBe(200);
  });

  test("the file deleted and then recreated", async () => {
    const { url, entry, text } = await start();
    const client = await Live.open(url);
    const first = await client.take();

    await rm(entry);
    const gone = await client.take();
    expect(gone.revision).toBe(first.revision);
    expect(gone.timeline).toEqual(first.timeline); // the picture stays
    expect(gone.segments).toEqual(first.segments);
    // And the client is told that what it shows is no longer what is on disk, in the words the command line uses.
    expect(gone.diagnostics).toEqual([
      { code: "X002", severity: "error", file: "mini.vs", line: 1, col: 1, endLine: 1, endCol: 1, message: 'cannot read "mini.vs": the file does not exist' },
    ]);
    expect((await getState(url)).timeline!.duration).toBe(180);
    expect(await client.during(400)).toEqual([]); // said once

    await writeFile(entry, recoloured(text));
    const back = await client.take();
    expect(back.revision).toBe(2);
    expect(back.diagnostics).toEqual([]);
  });

  test("a folder where the file was is no more readable than nothing", async () => {
    const { url, entry, text } = await start();
    const client = await Live.open(url);
    const first = await client.take();
    await rm(entry);
    await mkdir(entry);
    const blocked = await client.take((m) => m.diagnostics.some((d) => d.message.includes("it is a folder")));
    expect(blocked.timeline).toEqual(first.timeline);
    expect(blocked.diagnostics.map((d) => d.code)).toEqual(["X002"]);
    await rm(entry, { recursive: true });
    await writeFile(entry, text);
    const back = await client.take((m) => m.diagnostics.length === 0);
    expect(back.revision).toBe(first.revision);
  });

  test("a save by writing a temporary file and renaming it over the entry is noticed", async () => {
    const { url, entry, text } = await start();
    const client = await Live.open(url);
    await client.take();
    await writeFile(`${entry}.tmp`, recoloured(text));
    await rename(`${entry}.tmp`, entry);
    expect((await client.take((m) => m.revision === 2)).diagnostics).toEqual([]);

    // And a save that moves the old file aside first.
    await rename(entry, `${entry}.bak`);
    await writeFile(entry, text);
    const again = await client.take((m) => m.revision === 3);
    expect(again.diagnostics).toEqual([]);
  });

  test("an entry that cannot be read yet is looked at again without waiting for another change", async () => {
    const { url, entry, text, session } = await start();
    const client = await Live.open(url);
    await client.take();
    await sleep(150);

    // The program that saved the file still holds it for the first two looks, and lets go without a further change on disk.
    const realRefresh = session.refresh.bind(session);
    const realProblem = session.problem.bind(session);
    let held = 2;
    let holding = false;
    const refresh = vi.spyOn(session, "refresh").mockImplementation(async () => {
      holding = held > 0;
      if (holding) {
        held--;
        return session.state();
      }
      return realRefresh();
    });
    vi.spyOn(session, "problem").mockImplementation(() => (holding ? "the file is in use" : realProblem()));

    await writeFile(entry, recoloured(text));
    const waiting = await client.take();
    expect(waiting.revision).toBe(1);
    expect(waiting.diagnostics).toMatchObject([{ code: "X002", message: 'cannot read "mini.vs": the file is in use' }]);
    const read = await client.take((m) => m.revision === 2);
    expect(read.diagnostics).toEqual([]);
    expect(refresh.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  test("a refresh that fails keeps the server serving, says so, and the next save is read", async () => {
    const { url, entry, text, session } = await start();
    const client = await Live.open(url);
    const first = await client.take();
    await sleep(150);

    vi.spyOn(session, "refresh").mockRejectedValueOnce(new VsError("X001", `toolchain missing: run setup again: ffprobe cannot be started at ${join(dataDir, "ffprobe.exe")} (ENOENT)`));
    await writeFile(entry, recoloured(text));
    const failed = await client.take();
    expect(failed.revision).toBe(first.revision);
    expect(failed.timeline).toEqual(first.timeline);
    expect(failed.diagnostics).toEqual([
      {
        code: "X001", severity: "error", file: "mini.vs", line: 1, col: 1, endLine: 1, endCol: 1,
        message: 'the project could not be read again: the toolchain is missing or cannot be started ("vs check mini.vs" says more)',
      },
    ]);
    expect((await fetch(`${url}/api/state`)).status).toBe(200);

    await writeFile(entry, `${recoloured(text)}# again\n`);
    const next = await client.take((m) => m.revision === 2);
    expect(next.diagnostics).toEqual([]);
  });

  test("a fault that is not the user's to fix is reported as one too, in words that name no folder of this machine", async () => {
    const { url, entry, text, session, dir } = await start();
    const client = await Live.open(url);
    await client.take();
    await sleep(150);
    vi.spyOn(session, "refresh")
      .mockRejectedValueOnce(Object.assign(new Error(`EMFILE: too many open files, open '${entry}'`), { code: "EMFILE", path: entry }))
      .mockRejectedValueOnce(new VsError("X999", `something else failed at ${dir}`));
    await writeFile(entry, recoloured(text));
    const failed = await client.take();
    expect(failed.diagnostics).toEqual([
      {
        code: "X005", severity: "error", file: "mini.vs", line: 1, col: 1, endLine: 1, endCol: 1,
        message: 'the project could not be read again: a fault in the program ("vs check mini.vs" says more)',
      },
    ]);
    await writeFile(entry, `${recoloured(text)}# again\n`);
    const other = await client.take();
    expect(other.diagnostics.map((d) => [d.code, d.message])).toEqual([["X999", 'the project could not be read again: a tool it needs failed ("vs check mini.vs" says more)']]);
    for (const message of [failed, other]) {
      const sent = JSON.stringify(message);
      expect(sent).not.toContain(basename(dir));
      expect(sent).not.toMatch(/[A-Za-z]:[\\/]/);
      expect(sent).not.toMatch(/\bat \w+ \(/); // nor a stack
    }
    // Nothing was left broken by either.
    await writeFile(entry, `${recoloured(text)}# and again\n`);
    expect((await client.take((m) => m.revision === 2)).diagnostics).toEqual([]);
  });

  test("the cache folder's own changes do not start a refresh", async () => {
    const { url, session, dir } = await start();
    const client = await Live.open(url);
    await client.take();
    await sleep(200);
    const refresh = vi.spyOn(session, "refresh");

    const cache = join(dir, ".videoscript", "cache");
    await writeFile(join(cache, "hashes.json"), await readFile(join(cache, "hashes.json")));
    await mkdir(join(cache, "segments"), { recursive: true });
    await writeFile(join(cache, "segments", "x.mp4"), "stand-in");
    await mkdir(join(dir, ".videoscript", "out"), { recursive: true });
    await writeFile(join(dir, ".videoscript", "out", "mini.mp4"), "stand-in");
    expect(await client.during(500)).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  test("with watch off nothing is refreshed and nothing is pushed", async () => {
    const { url, entry, text, session } = await start({ watch: false });
    const client = await Live.open(url);
    expect((await client.take()).revision).toBe(1); // the state is still sent on connecting
    const refresh = vi.spyOn(session, "refresh");
    await writeFile(entry, recoloured(text));
    expect(await client.during(500)).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
    expect((await getState(url)).revision).toBe(1);
  });

  test("what a client sends is ignored, and does not disturb the others", async () => {
    const { url, entry, text } = await start();
    const [chatty, quiet] = [await Live.open(url), await Live.open(url)];
    await Promise.all([chatty.take(), quiet.take()]);
    chatty.socket.send("hello");
    chatty.socket.send(JSON.stringify({ type: "state", revision: 99 }));
    chatty.socket.send(Buffer.alloc(1024));
    expect(await quiet.during(200)).toEqual([]);
    await writeFile(entry, recoloured(text));
    expect((await quiet.take()).revision).toBe(2);
    expect((await chatty.take()).revision).toBe(2);
  });

  test("a client that goes away does not stop the pushes to the rest", async () => {
    const { url, entry, text } = await start();
    const [leaver, stayer] = [await Live.open(url), await Live.open(url)];
    await Promise.all([leaver.take(), stayer.take()]);
    leaver.socket.terminate();
    await leaver.closed;
    await writeFile(entry, recoloured(text));
    expect((await stayer.take()).revision).toBe(2);
  });

  test("only /api/live is a socket, and asking for it without an upgrade says what it is", async () => {
    const { port } = await start();
    expect(await upgrade(port)).toBe("open");
    for (const path of ["/", "/api/state", "/api/live/more", "/api/nope", "/media/source/0000000000000000"]) {
      expect(await upgrade(port, {}, path), path).toBe(404);
    }
    const plain = await ask(port, "/api/live");
    expect(plain.status).toBe(426);
    expect(plain.headers.upgrade).toBe("websocket");
  });
});

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

describe("sources", () => {
  let server: Running;
  let image: { id: string; bytes: Buffer };
  let audio: { id: string; bytes: Buffer };
  const shared: { close(): unknown }[] = [];

  beforeAll(async () => {
    server = await start({}, shared);
    const still = join(server.dir, "media", "still.png");
    const click = join(server.dir, "media", "click_120bpm.wav");
    image = { id: await idOf(still), bytes: await readFile(still) };
    audio = { id: await idOf(click), bytes: await readFile(click) };
  });
  afterAll(async () => {
    for (const opened of shared) await opened.close();
  });

  test("a source is served whole, with its length and its kind, and says it takes ranges", async () => {
    const picture = await ask(server.port, `/media/source/${image.id}`);
    expect(picture.status).toBe(200);
    expect(picture.headers["content-type"]).toBe("image/png");
    expect(picture.headers["content-length"]).toBe(String(image.bytes.length));
    expect(picture.headers["accept-ranges"]).toBe("bytes");
    expect(picture.headers["content-range"]).toBeUndefined();
    expect(picture.body.equals(image.bytes)).toBe(true);

    const sound = await ask(server.port, `/media/source/${audio.id}`);
    expect(sound.status).toBe(200);
    expect(sound.headers["content-type"]).toBe("audio/wav");
    expect(sound.body.equals(audio.bytes)).toBe(true);
  });

  test("a source is never a page: only pictures and sound have a type, and whatever it is, it runs nothing", async () => {
    // A sound file that is a web page as well: the page is in a chunk of its own, which every reader of WAV skips.
    const page = Buffer.from("<!doctype html><script>fetch('/api/state')</script><!-- ");
    const chunk = Buffer.alloc(8);
    chunk.write("note", 0, "latin1");
    chunk.writeUInt32LE(page.length + (page.length % 2), 4);
    const song = Buffer.concat([audio.bytes.subarray(0, 12), chunk, page, Buffer.alloc(page.length % 2), audio.bytes.subarray(12)]);
    song.writeUInt32LE(song.length - 8, 4);

    const port = server.port;
    const type = async (name: string): Promise<string | undefined> => {
      await writeFile(join(server.dir, name), song);
      await writeFile(server.entry, server.text.replace("media/click_120bpm.wav", name));
      await server.session.refresh();
      const source = Object.values(server.session.state().timeline!.sources).find((s) => s.path === name);
      expect(source, `${name} is the piece's music`).toBeDefined();
      const got = await ask(port, `/media/source/${source!.id}`);
      expect(got.status, name).toBe(200);
      expect(got.body.equals(song), name).toBe(true);
      expect(got.headers["content-security-policy"], name).toBe("default-src 'none'; sandbox");
      expect(got.headers["x-content-type-options"], name).toBe("nosniff");
      return got.headers["content-type"];
    };
    try {
      for (const name of ["song.html", "song.js", "song.xhtml", "song.txt", "song.mp4", "song"]) expect(await type(name), name).toBe("application/octet-stream");
      expect(await type("song.WAV")).toBe("audio/wav");
    } finally {
      await writeFile(server.entry, server.text);
      await server.session.refresh();
    }
    // What is refused says the same: there is no answer under this address that a browser would run.
    for (const id of ["0000000000000000", "nonsense"]) {
      const refused = await ask(port, `/media/source/${id}`);
      expect(refused.status).toBe(404);
      expect(refused.headers["content-security-policy"]).toBe("default-src 'none'; sandbox");
    }
  });

  test("HEAD gives the headers of a source and none of its bytes", async () => {
    const head = await ask(server.port, `/media/source/${image.id}`, { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(head.body.length).toBe(0);
    expect(head.headers["content-length"]).toBe(String(image.bytes.length));
    expect(head.headers["content-type"]).toBe("image/png");
    expect(head.headers["accept-ranges"]).toBe("bytes");

    const part = await ask(server.port, `/media/source/${image.id}`, { method: "HEAD", headers: { Range: "bytes=10-19" } });
    expect(part.status).toBe(206);
    expect(part.body.length).toBe(0);
    expect(part.headers["content-length"]).toBe("10");
    expect(part.headers["content-range"]).toBe(`bytes 10-19/${image.bytes.length}`);
  });

  test("the three forms of a range: a-b, a- and -n", async () => {
    const size = audio.bytes.length;
    const cases: [string, number, number][] = [
      ["bytes=0-99", 0, 99],
      ["bytes=100-199", 100, 199],
      ["bytes=0-0", 0, 0],
      [`bytes=${size - 1}-${size - 1}`, size - 1, size - 1],
      [`bytes=${size - 10}-`, size - 10, size - 1],
      ["bytes=0-", 0, size - 1],
      ["bytes=-50", size - 50, size - 1],
      ["bytes=-1", size - 1, size - 1],
      [`bytes=-${size}`, 0, size - 1],
      [`bytes=-${size + 1000}`, 0, size - 1], // more than there is: all of it
      [`bytes=100-${size + 1000}`, 100, size - 1], // an end past the end is the end
      ["bytes=5-99999999999999999999999", 5, size - 1],
      [" bytes=7-8 ", 7, 8],
      ["Bytes=7-8", 7, 8], // the name of the unit in any case
    ];
    for (const [range, start, end] of cases) {
      const got = await ask(server.port, `/media/source/${audio.id}`, { headers: { Range: range } });
      expect(got.status, range).toBe(206);
      expect(got.headers["content-range"], range).toBe(`bytes ${start}-${end}/${size}`);
      expect(got.headers["content-length"], range).toBe(String(end - start + 1));
      expect(got.headers["content-type"], range).toBe("audio/wav");
      expect(got.headers["accept-ranges"], range).toBe("bytes");
      expect(got.body.equals(audio.bytes.subarray(start, end + 1)), range).toBe(true);
    }
  });

  test("a range that cannot be satisfied is 416 and says how long the file is", async () => {
    const size = image.bytes.length;
    for (const range of [`bytes=${size}-`, `bytes=${size}-${size + 10}`, `bytes=${size + 5}-`, "bytes=-0", "bytes=99999999999999999999999-"]) {
      const got = await ask(server.port, `/media/source/${image.id}`, { headers: { Range: range } });
      expect(got.status, range).toBe(416);
      expect(got.headers["content-range"], range).toBe(`bytes */${size}`);
      expect(got.body.includes(image.bytes.subarray(0, 16)), range).toBe(false);
      expect(got.headers["x-content-type-options"], range).toBe("nosniff");
    }
  });

  test("a Range that is malformed, or in a form not taken, is ignored: the whole file with 200", async () => {
    const ignored = [
      "bytes=abc", "bytes=", "bytes=-", "bytes", "0-99", "items=0-99", "bytes=0-99,200-299", "bytes=5-2", "bytes=1.5-9", "bytes=-5-9",
      "bytes= 0-99", "bytes=0 - 99", "bytes=0x10-0x20", "BYTES=0-99x",
    ];
    for (const range of ignored) {
      const got = await ask(server.port, `/media/source/${image.id}`, { headers: { Range: range } });
      expect(got.status, range).toBe(200);
      expect(got.headers["content-range"], range).toBeUndefined();
      expect(got.body.equals(image.bytes), range).toBe(true);
    }
    // A range that depends on a validator this server does not give is not honoured either.
    const conditional = await ask(server.port, `/media/source/${image.id}`, { headers: { Range: "bytes=0-9", "If-Range": '"some-tag"' } });
    expect(conditional.status).toBe(200);
    expect(conditional.body.equals(image.bytes)).toBe(true);
  });

  test("anything that is not the id of a source in the timeline is 404", async () => {
    const paths = [
      "/media/source/0000000000000000", // well formed, and not a source
      `/media/source/${image.id.toUpperCase()}`,
      `/media/source/${image.id}0`,
      `/media/source/${image.id.slice(1)}`,
      `/media/source/${image.id}/`,
      `/media/source/${image.id}/extra`,
      `/media/source/${image.id}%00`,
      `/media/source/${image.id}%0A`,
      `/media/source/%20${image.id}`,
      `/media/source/${image.id}.png`,
      "/media/source/",
      "/media/source",
      "/media",
      "/media/",
      "/media/still.png",
      "/media/source/still.png",
      "/media/source/missing:still",
      "/media/source/..%2F..%2Fsecret",
      "/media/source/..%2Fstill.png",
      "/media/source/../source/" + image.id, // not tidied: the path is taken as it is written
      "/media/source/__proto__",
      "/media/source/constructor",
      `/media/sources/${image.id}`,
      `/media/Source/${image.id}`,
      `//media/source/${image.id}`,
    ];
    for (const path of paths) {
      const got = await ask(server.port, path);
      expect(got.status, path).toBe(404);
      expect(got.body.includes(image.bytes.subarray(0, 16)), path).toBe(false);
    }
    // The premise: the id itself is served, also when its letters are written as escapes.
    expect((await ask(server.port, `/media/source/${image.id}`)).status).toBe(200);
    const escaped = [...image.id].map((c) => `%${c.charCodeAt(0).toString(16)}`).join("");
    expect((await ask(server.port, `/media/source/${escaped}`)).status).toBe(200);
  });

  test("a source the script stops naming stops being served, though its file is still there", async () => {
    const { url, entry, text, dir } = await start();
    const id = await idOf(join(dir, "media", "still.png"));
    const client = await Live.open(url);
    await client.take();
    expect((await fetch(`${url}/media/source/${id}`)).status).toBe(200);
    await writeFile(entry, text.replace('image still = "media/still.png"\n', "").replace("  image still:\n    size 960px 540px\n", ""));
    const next = await client.take((m) => m.revision === 2);
    expect(Object.keys(next.timeline!.sources)).not.toContain(id);
    expect((await fetch(`${url}/media/source/${id}`)).status).toBe(404);
    expect(existsSync(join(dir, "media", "still.png"))).toBe(true);
  });

  test("the project's files are reachable by id only, and its cache folder not at all", async () => {
    for (const path of [
      "/media/still.png", "/mini.vs", "/.videoscript/cache/hashes.json", "/.videoscript/", "/api/.videoscript/cache/hashes.json",
      "/media/source/.videoscript", "/media/source/hashes.json", "/fonts/.videoscript/cache/hashes.json", "/media/source/..%2F.videoscript%2Fcache%2Fhashes.json",
    ]) {
      const got = await ask(server.port, path);
      expect(got.status, path).toBe(404);
      expect(got.text, path).not.toContain("still.png");
    }
    expect(existsSync(join(server.dir, ".videoscript", "cache", "hashes.json"))).toBe(true); // the premise: it is there to be asked for
  });
});

// ---------------------------------------------------------------------------
// Other websites
// ---------------------------------------------------------------------------

describe("other websites", () => {
  let server: Running;
  let id: string;
  let own: string;
  /** One address of every kind the server answers. */
  let everyRoute: string[];
  const shared: { close(): unknown }[] = [];

  beforeAll(async () => {
    server = await start({}, shared);
    id = await idOf(join(server.dir, "media", "still.png"));
    own = `127.0.0.1:${server.port}`;
    everyRoute = ["/api/state", `/media/source/${id}`, "/fonts/Inter-Variable.ttf", "/", "/assets/app.js"];
  });
  afterAll(async () => {
    for (const opened of shared) await opened.close();
  });

  test("only the two names of this machine's loopback address are a Host", async () => {
    for (const path of everyRoute) {
      expect((await ask(server.port, path, { headers: { Host: own } })).status, path).toBe(200);
      expect((await ask(server.port, path, { headers: { Host: `localhost:${server.port}` } })).status, path).toBe(200);
    }
    const refused = [
      "evil.example", `evil.example:${server.port}`, `127.0.0.1.evil.example:${server.port}`, `localhost.evil.example:${server.port}`,
      `evil.example.localhost:${server.port}`, "127.0.0.1", "localhost", `127.0.0.1:${server.port + 1}`, `localhost:${server.port}0`,
      `[::1]:${server.port}`, `0.0.0.0:${server.port}`, `127.0.0.2:${server.port}`, `localhost.:${server.port}`, `LOCALHOST:${server.port}`,
      `127.0.0.1:${server.port}:80`, `user@127.0.0.1:${server.port}`, ` 127.0.0.1:${server.port}x`,
    ];
    for (const host of refused) {
      for (const path of everyRoute) {
        const got = await ask(server.port, path, { headers: { Host: host } });
        expect(got.status, `${host} ${path}`).toBe(403);
        expect(got.text, `${host} ${path}`).toBe("forbidden\n");
        expect(got.headers["x-content-type-options"], host).toBe("nosniff");
      }
    }
  });

  test("a request with no Host at all, or an empty one, is refused", async () => {
    // Written by hand: an HTTP client fills in a Host that is missing or empty.
    for (const request of ["GET /api/state HTTP/1.0\r\n\r\n", "GET /api/state HTTP/1.1\r\nHost:\r\nConnection: close\r\n\r\n"]) {
      const answer = await rawExchange(server.port, request);
      expect(answer, request).toMatch(/^HTTP\/1\.1 403 /);
      expect(answer, request).not.toContain('"timeline"');
    }
    // The premise: the same bytes with the right Host are answered.
    expect(await rawExchange(server.port, `GET /api/state HTTP/1.1\r\nHost: ${own}\r\nConnection: close\r\n\r\n`)).toMatch(/^HTTP\/1\.1 200 /);
  });

  test("an Origin that is not the server's own is refused on every route", async () => {
    const foreign = [
      "https://evil.example", "http://evil.example", `http://evil.example:${server.port}`, "null", `https://127.0.0.1:${server.port}`,
      `http://127.0.0.1:${server.port + 1}`, "http://127.0.0.1", `http://localhost:${server.port}`, `http://127.0.0.1:${server.port}/`,
      `http://127.0.0.1:${server.port}.evil.example`, `HTTP://127.0.0.1:${server.port}`, "",
    ];
    for (const origin of foreign) {
      for (const path of everyRoute) {
        const got = await ask(server.port, path, { headers: { Origin: origin } });
        expect(got.status, `${origin} ${path}`).toBe(403);
        expect(got.text, `${origin} ${path}`).toBe("forbidden\n");
      }
    }
    // Its own origin is the scheme and the Host it was asked under, whichever of the two names that is.
    for (const path of everyRoute) {
      expect((await ask(server.port, path, { headers: { Origin: `http://${own}` } })).status, path).toBe(200);
      const byName = { Host: `localhost:${server.port}`, Origin: `http://localhost:${server.port}` };
      expect((await ask(server.port, path, { headers: byName })).status, path).toBe(200);
      // One name's page asking the other name is another origin.
      expect((await ask(server.port, path, { headers: { Host: `localhost:${server.port}`, Origin: `http://${own}` } })).status, path).toBe(403);
    }
  });

  test("a link on another site opens the editor, and never the project's data or its files", async () => {
    for (const site of ["cross-site", "same-site"]) {
      const followed = { "Sec-Fetch-Site": site, "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document" };
      for (const path of ["/", "/index.html", "/index.html?auto=1", "/assets/app.js"]) expect((await ask(server.port, path, { headers: followed })).status, `${site} ${path}`).toBe(200);
      for (const path of ["/api/state", "/api/nope", "/api", `/media/source/${id}`, "/media/source/0000000000000000", "/media", "/%6dedia/source/" + id, "/fonts/Inter-Variable.ttf"]) {
        const got = await ask(server.port, path, { headers: followed });
        expect(got.status, `${site} ${path}`).toBe(403);
        expect(got.text, `${site} ${path}`).toBe("forbidden\n");
      }
    }
    // A program, or a browser too old to say where a request comes from, is judged by its Host and Origin alone.
    for (const path of everyRoute) expect((await ask(server.port, path)).status, path).toBe(200);
  });

  test("a request a browser marks as coming from another site is refused, unless it is the user opening the page", async () => {
    const meta = (site: string, mode?: string, dest?: string): Record<string, string> => ({
      "Sec-Fetch-Site": site,
      ...(mode === undefined ? {} : { "Sec-Fetch-Mode": mode }),
      ...(dest === undefined ? {} : { "Sec-Fetch-Dest": dest }),
    });
    for (const path of everyRoute) {
      // Another site's <img>, <script>, <audio> or no-cors fetch: these carry no Origin, and are still not answered.
      expect((await ask(server.port, path, { headers: meta("cross-site", "no-cors", "image") })).status, path).toBe(403);
      expect((await ask(server.port, path, { headers: meta("cross-site", "no-cors", "script") })).status, path).toBe(403);
      expect((await ask(server.port, path, { headers: meta("cross-site") })).status, path).toBe(403);
      // Another port of this machine is the same site and another origin.
      expect((await ask(server.port, path, { headers: meta("same-site", "no-cors", "audio") })).status, path).toBe(403);
      // Framed by another site.
      expect((await ask(server.port, path, { headers: meta("cross-site", "navigate", "iframe") })).status, path).toBe(403);
      expect((await ask(server.port, path, { headers: meta("wibble") })).status, path).toBe(403);
      // The page's own requests, and an address typed or opened from a terminal.
      expect((await ask(server.port, path, { headers: meta("same-origin", "cors", "empty") })).status, path).toBe(200);
      expect((await ask(server.port, path, { headers: meta("none", "navigate", "document") })).status, path).toBe(200);
    }
    // A link followed from elsewhere.
    expect((await ask(server.port, "/", { headers: meta("cross-site", "navigate", "document") })).status).toBe(200);
    // Following a link is a GET: nothing else comes in that way.
    const posted = await ask(server.port, "/api/state", { method: "POST", headers: meta("cross-site", "navigate", "document") });
    expect(posted.status).toBe(403);
  });

  test("the live socket is refused before the upgrade for another host, origin or site", async () => {
    const port = server.port;
    expect(await upgrade(port, { origin: "https://evil.example" })).toBe(403);
    expect(await upgrade(port, { origin: "null" })).toBe(403);
    expect(await upgrade(port, { origin: `http://localhost:${port}` })).toBe(403);
    expect(await upgrade(port, { origin: `http://127.0.0.1:${port + 1}` })).toBe(403);
    expect(await upgrade(port, { headers: { Host: "evil.example" } })).toBe(403);
    expect(await upgrade(port, { headers: { Host: `evil.example:${port}` } })).toBe(403);
    expect(await upgrade(port, { headers: { "Sec-Fetch-Site": "cross-site" } })).toBe(403);
    expect(await upgrade(port, { headers: { "Sec-Fetch-Site": "same-site" } })).toBe(403);

    // No page at all (a program), and the server's own page under either name.
    expect(await upgrade(port)).toBe("open");
    expect(await upgrade(port, { origin: `http://${own}` })).toBe("open");
    expect(await upgrade(port, { origin: `http://${own}`, headers: { "Sec-Fetch-Site": "same-origin" } })).toBe("open");
    expect(await upgrade(port, { origin: `http://localhost:${port}`, headers: { Host: `localhost:${port}` } })).toBe("open");
  });

  test("a refused socket is sent nothing of the project", async () => {
    const key = Buffer.from("0123456789abcdef").toString("base64");
    const handshake = (extra: string) =>
      `GET /api/live HTTP/1.1\r\nHost: ${own}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n${extra}\r\n`;
    const refused = await rawExchange(server.port, handshake("Origin: https://evil.example\r\n"));
    expect(refused).toMatch(/^HTTP\/1\.1 403 Forbidden\r\n/);
    expect(refused).not.toContain("101");
    expect(refused).not.toContain("mini.vs");
    expect(refused.toLowerCase()).not.toContain("access-control-");
  });

  test("an Upgrade to anything but a WebSocket is not an upgrade", async () => {
    // What a client offering HTTP/2 over plain text sends. It is to be answered as the plain request it also is.
    const offer = (path: string) => `GET ${path} HTTP/1.1\r\nHost: ${own}\r\nConnection: Upgrade, HTTP2-Settings, close\r\nUpgrade: h2c\r\nHTTP2-Settings: AAMAAABkAAQAoAAAAAIAAAAA\r\n\r\n`;
    const answer = await rawExchange(server.port, offer("/api/state"));
    expect(answer).not.toMatch(/^HTTP\/1\.1 101 /);
    // Node has let a server decline an upgrade since 24.9; before that every Upgrade reaches the socket code, which refuses this one.
    const [major, minor] = process.versions.node.split(".").map(Number) as [number, number];
    if (major > 24 || (major === 24 && minor >= 9)) {
      expect(answer).toMatch(/^HTTP\/1\.1 200 /);
      expect(answer).toContain('"revision":1');
      expect(await rawExchange(server.port, offer("/api/live"))).toMatch(/^HTTP\/1\.1 426 /);
    } else {
      expect(answer).toMatch(/^HTTP\/1\.1 (200|404) /);
    }
    // The checks still come first.
    const foreign = offer("/api/state").replace("Upgrade: h2c", "Upgrade: h2c\r\nOrigin: https://evil.example");
    expect(await rawExchange(server.port, foreign)).toMatch(/^HTTP\/1\.1 403 /);
  });

  test("no answer carries a CORS header, and every answer says not to guess its type", async () => {
    const preflight = { Origin: "https://evil.example", "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "content-type" };
    const answers = [
      await ask(server.port, "/api/state"),
      await ask(server.port, "/api/state", { headers: { Origin: `http://${own}` } }),
      await ask(server.port, "/api/state", { headers: { Origin: "https://evil.example" } }),
      await ask(server.port, "/api/state", { method: "OPTIONS", headers: preflight }),
      await ask(server.port, "/api/state", { method: "OPTIONS", headers: { ...preflight, Origin: `http://${own}` } }),
      await ask(server.port, "/api/state", { method: "OPTIONS" }),
      await ask(server.port, `/media/source/${id}`),
      await ask(server.port, `/media/source/${id}`, { headers: { Range: "bytes=0-9" } }),
      await ask(server.port, `/media/source/${id}`, { headers: { Range: "bytes=999999999-" } }),
      await ask(server.port, "/media/source/0000000000000000"),
      await ask(server.port, "/fonts/Inter-Variable.ttf"),
      await ask(server.port, "/fonts/nope.ttf"),
      await ask(server.port, "/"),
      await ask(server.port, "/nope"),
      await ask(server.port, "/%zz"),
      await ask(server.port, "/api/live"),
      await ask(server.port, "/api/state", { method: "POST", body: "{}" }),
      await ask(server.port, "/api/state", { headers: { Host: "evil.example" } }),
    ];
    expect(answers.map((a) => a.status)).toEqual([200, 200, 403, 403, 405, 405, 200, 206, 416, 404, 200, 404, 200, 404, 400, 426, 405, 403]);
    for (const answer of answers) {
      expect(corsHeaders(answer.headers), String(answer.status)).toEqual([]);
      expect(answer.headers["x-content-type-options"], String(answer.status)).toBe("nosniff");
      // Not a CORS header: it tells a browser that another site may not even embed the answer.
      expect(answer.headers["cross-origin-resource-policy"], String(answer.status)).toBe("same-origin");
      expect(answer.headers["cache-control"], String(answer.status)).toBe("no-store");
    }
  });

  test("only GET and HEAD are answered", async () => {
    for (const path of [...everyRoute, "/nope", "/api/live"]) {
      for (const method of ["POST", "PUT", "DELETE", "PATCH", "OPTIONS"]) {
        const got = await ask(server.port, path, { method, body: method === "DELETE" || method === "OPTIONS" ? undefined : '{"x":1}' });
        expect(got.status, `${method} ${path}`).toBe(405);
        expect(got.headers.allow, `${method} ${path}`).toBe("GET, HEAD");
        expect(got.text, `${method} ${path}`).toBe("method not allowed\n");
      }
      const head = await ask(server.port, path, { method: "HEAD" });
      expect(head.body.length, path).toBe(0);
      expect(head.status, path).toBe((await ask(server.port, path)).status);
    }
    // Nothing was changed by any of them.
    expect((await getState(server.url)).revision).toBe(1);
    expect(await readFile(server.entry, "utf8")).toBe(server.text);
  });

  test("an address that is not a path on this server is a bad request", async () => {
    for (const target of [`http://evil.example/api/state`, `http://${own}/api/state`, "*", "api/state"]) {
      const answer = await rawExchange(server.port, `GET ${target} HTTP/1.1\r\nHost: ${own}\r\nConnection: close\r\n\r\n`);
      expect(answer, target).toMatch(/^HTTP\/1\.1 400 /);
      expect(answer, target).not.toContain('"timeline"');
    }
    for (const path of ["/%", "/%zz", "/api/%E0%A4%A", "/media/source/%ff", "/fonts/%c3%28"]) {
      expect((await ask(server.port, path)).status, path).toBe(400);
    }
  });
});

// ---------------------------------------------------------------------------
// The editor's files and the fonts
// ---------------------------------------------------------------------------

test("a server at work on a long piece still answers", async () => {
  // Twenty minutes: hashing its segments takes a second or more, and it is done after every save that may have changed them.
  const long = `project "long" 64x64 @30\nscene a for 36000f:\n  rect 10 10\n`;
  const { url, session, entry } = await start({ watch: false });
  await writeFile(entry, long);
  let done = false;
  const update = session.refresh().then((state) => {
    done = true;
    return state;
  });
  let answers = 0;
  while (!done) {
    const { revision, segments } = (await (await fetch(`${url}/api/state`)).json()) as StatePayload;
    if (done) break;
    // The piece as it was until the new one has compiled, and then that, without its segments until they are ready.
    expect([[1, false], [2, true]]).toContainEqual([revision, segments === null]);
    if (revision === 2) answers++;
  }
  expect(answers).toBeGreaterThan(3);
  expect(await update).toMatchObject({ revision: 2, diagnostics: [] });
});

describe("a save of a long piece", () => {
  /** Twenty minutes, half of them of one colour and half of another. */
  const long = (one: string, two: string): string =>
    `project "long" 64x64 @30\n${[one, two].map((color, i) => `scene s${i} for 18000f:\n  rect 10 10:\n    fill ${color}\n`).join("")}`;
  const hashes = (segments: readonly { hash: string }[]): string[] => segments.map(({ hash }) => hash);

  /** A server with that piece, a client that has it, and what follows. */
  async function opened(): Promise<Running & { client: Live; first: Whole }> {
    const running = await start();
    const client = await Live.open(running.url);
    await writeFile(running.entry, long("#ff0000", "#0000ff"));
    const first = await client.take((m) => m.timeline?.duration === 36_000, 20_000);
    return { ...running, client, first };
  }

  test("is shown as soon as it has compiled, and its segments follow by themselves", async () => {
    const { url, entry, session, client, first } = await opened();
    await writeFile(entry, long("#ff0000", "#ffff00"));
    const early = await client.hear((m) => m.revision > first.revision);
    expect(early).toMatchObject({ type: "state", revision: first.revision + 1, diagnostics: [], segments: null, dirtyRanges: [] });
    expect(session.state().revision).toBe(first.revision);
    expect(await getState(url)).toEqual({ ...early, type: undefined });

    const late = await client.hear((m) => m.type === "segments" && m.revision > first.revision);
    expect(Object.keys(late).sort()).toEqual(["dirtyRanges", "revision", "segments", "type"]);
    expect(late).toMatchObject({ revision: first.revision + 1, dirtyRanges: [[18_000, 36_000]] });
    expect(hashes(late.segments!)).toEqual(hashes((await Session.open(entry, tc)).state().segments));
    expect(await getState(url)).toEqual({ ...early, ...late, type: undefined });
  });

  test("does not wait for the segments of the save before it", async () => {
    const { entry, client, first } = await opened();
    await writeFile(entry, long("#00ff00", "#0000ff"));
    await client.hear((m) => m.revision === first.revision + 1);
    await writeFile(entry, long("#00ff00", "#ffff00"));
    const late = await client.hear((m) => m.type === "segments" && m.revision > first.revision);
    // Those of the first of them are never told of, since nobody shows it any more, and what it has changed is not forgotten.
    expect(late).toMatchObject({ revision: first.revision + 2, dirtyRanges: [[0, 36_000]] });
    expect(client.said.filter((m) => m.revision > first.revision).map((m) => [m.type, m.revision - first.revision])).toEqual([["state", 1], ["state", 2], ["segments", 2]]);
  });

  test("does not keep the server from closing", async () => {
    const { entry, session, handle, client, first } = await opened();
    await writeFile(entry, long("#00ff00", "#ffff00"));
    await client.hear((m) => m.revision > first.revision);
    await handle.close();
    expect(session.state().revision).toBe(first.revision);
    expect(session.shown().revision).toBe(first.revision + 1);
  });
});

describe("the editor's files", () => {
  let server: Running;
  const shared: { close(): unknown }[] = [];

  beforeAll(async () => {
    server = await start({}, shared);
  });
  afterAll(async () => {
    for (const opened of shared) await opened.close();
  });

  test("the root is index.html, and files are served with their types", async () => {
    const cases: [string, string, string | Buffer][] = [
      ["/", "text/html; charset=utf-8", INDEX],
      ["/index.html", "text/html; charset=utf-8", INDEX],
      ["/?board=1", "text/html; charset=utf-8", INDEX],
      ["/index.html?auto=1&mode=raw", "text/html; charset=utf-8", INDEX],
      ["/assets/app.js", "text/javascript; charset=utf-8", "console.log('app');\n"],
      ["/assets/style.css", "text/css; charset=utf-8", "body { margin: 0 }\n"],
      ["/assets/deep/data.json", "application/json; charset=utf-8", '{"deep":true}\n'],
      ["/assets/logo.svg", "image/svg+xml", '<svg xmlns="http://www.w3.org/2000/svg"/>\n'],
      ["/notes.txt", "text/plain; charset=utf-8", "plain\n"],
      ["/blob.bin", "application/octet-stream", Buffer.from([0, 1, 2, 3])],
      ["/%69ndex.html", "text/html; charset=utf-8", INDEX], // an escape that spells a plain letter
    ];
    for (const [path, type, body] of cases) {
      const got = await ask(server.port, path);
      expect(got.status, path).toBe(200);
      expect(got.headers["content-type"], path).toBe(type);
      expect(got.body.equals(Buffer.from(body)), path).toBe(true);
      expect(got.headers["content-length"], path).toBe(String(Buffer.from(body).length));
      expect(got.headers["accept-ranges"], path).toBeUndefined();
    }
  });

  test("a file that is not there, and a folder, are 404", async () => {
    for (const path of ["/nope", "/nope.html", "/assets", "/assets/", "/assets/deep", "/assets/deep/", "/assets/nope.js", "/index.html/", "/index.html/x", "/assets/app.js/..", "//", "/assets//app.js"]) {
      const got = await ask(server.port, path);
      expect(got.status, path).toBe(404);
      expect(got.text, path).toBe("not found\n");
      expect(got.headers["content-type"], path).toBe("text/plain; charset=utf-8");
    }
  });

  test("no spelling of a path leaves the editor's folder", async () => {
    const outside = server.secret;
    const slashed = outside.replaceAll("\\", "/");
    const paths = [
      "/../secret.txt",
      "/..%2Fsecret.txt",
      "/..%2fsecret.txt",
      "/%2e%2e/secret.txt",
      "/%2E%2E%2Fsecret.txt",
      "/.%2e/secret.txt",
      "/..\\secret.txt",
      "/..%5Csecret.txt",
      "/..%5csecret.txt",
      "/%2e%2e%5csecret.txt",
      "/assets/../../secret.txt",
      "/assets/..%2F..%2Fsecret.txt",
      "/assets%2F..%2F..%2Fsecret.txt",
      "/assets/deep/../../../secret.txt",
      "/assets\\..\\..\\secret.txt",
      "/....//secret.txt",
      "/..../secret.txt",
      "/..;/secret.txt",
      "/%252e%252e/secret.txt", // escaped twice: unescaped once, and no further
      "/..%252Fsecret.txt",
      "/..%c0%afsecret.txt", // an overlong slash
      "/./secret.txt",
      "//secret.txt",
      `/${outside}`, // an absolute path of this machine, as it is
      `/${slashed}`,
      `//${slashed}`,
      `/${encodeURIComponent(outside)}`,
      `/${encodeURIComponent(slashed)}`,
      `/${slashed.replace(":", "%3A")}`,
      `/${slashed.slice(0, 2)}secret.txt`, // a path relative to a drive
      `/%5C%5Clocalhost%5C${encodeURIComponent(outside.replace(":", "$"))}`, // a share of this machine
      `/%5C%5C%3F%5C${encodeURIComponent(outside)}`,
      `/file:%2F%2F%2F${encodeURIComponent(slashed)}`,
      "/secret.txt",
      "/index.html%00",
      "/index.html%00.txt",
      "/%00",
      "/assets/app.js%00.css",
      "/..%00/secret.txt",
    ];
    for (const path of paths) {
      const got = await ask(server.port, path);
      expect([400, 404], path).toContain(got.status);
      expect(got.text, path).not.toContain("TOP SECRET");
    }
    expect(await readFile(outside, "utf8")).toBe(SECRET); // the premise: it is there to be read
    // The usual escapes of a path that does stay inside are a path like any other.
    expect((await ask(server.port, "/assets%2Fapp.js")).status).toBe(404); // a slash in a name is not a separator
  });

  test("names that Windows would take for another file are not that file", async () => {
    for (const path of [
      "/INDEX.HTML", "/Index.html", "/index.html.", "/index.html%20", "/index.html::$DATA", "/index.html:stream", "/INDEX~1.HTM", "/ASSETS/app.js",
      "/assets./app.js", "/con", "/nul", "/NUL", "/aux.html", "/com1", "/assets/nul",
    ]) {
      const got = await ask(server.port, path);
      expect(got.status, path).toBe(404);
      expect(got.body.length, path).toBeLessThan(40);
    }
  });

  test("names that start with a dot are never served, a cache folder least of all", async () => {
    for (const path of ["/.env", "/.videoscript/cache/hashes.json", "/.videoscript", "/assets/.hidden", "/.", "/..", "/.git/config", "/%2evideoscript/cache/hashes.json", "/%2Eenv"]) {
      const got = await ask(server.port, path);
      expect(got.status, path).toBe(404);
      expect(got.text, path).not.toContain("TOP SECRET");
    }
    expect(existsSync(join(server.editorDir, ".env"))).toBe(true); // the premise
    expect(existsSync(join(server.editorDir, ".videoscript", "cache", "hashes.json"))).toBe(true);
  });

  test("a link inside the editor's folder to somewhere outside it is not followed", async () => {
    const tmp = dirname(server.editorDir);
    await mkdir(join(tmp, "private"), { recursive: true });
    await writeFile(join(tmp, "private", "secret.txt"), SECRET);
    // A junction needs no privilege on Windows; elsewhere this is an ordinary symbolic link.
    await symlink(join(tmp, "private"), join(server.editorDir, "linked"), "junction");
    const through = await ask(server.port, "/linked/secret.txt");
    expect(through.status).toBe(404);
    expect(through.text).not.toContain("TOP SECRET");

    // A link to a file needs a privilege Windows does not always give: tested where it can be made.
    const made = await symlink(server.secret, join(server.editorDir, "link.txt"), "file").then(() => true, () => false);
    if (made) {
      const file = await ask(server.port, "/link.txt");
      expect(file.status).toBe(404);
      expect(file.text).not.toContain("TOP SECRET");
    }
  });

  test("the paths the server keeps for itself are never files of the editor", async () => {
    // An editor build that happened to hold these names must not be able to stand in for the routes.
    await mkdir(join(server.editorDir, "api"), { recursive: true });
    await writeFile(join(server.editorDir, "api", "state"), SECRET);
    await writeFile(join(server.editorDir, "api", "other.txt"), SECRET);
    await mkdir(join(server.editorDir, "fonts"), { recursive: true });
    await writeFile(join(server.editorDir, "fonts", "Fake.ttf"), SECRET);
    await mkdir(join(server.editorDir, "media", "source"), { recursive: true });
    await writeFile(join(server.editorDir, "media", "source", "0000000000000000"), SECRET);

    expect((await getState(server.url)).revision).toBe(1);
    for (const path of ["/api/other.txt", "/api", "/api/", "/fonts/Fake.ttf", "/media/source/0000000000000000", "/api/state/x"]) {
      const got = await ask(server.port, path);
      expect(got.status, path).toBe(404);
      expect(got.text, path).not.toContain("TOP SECRET");
    }
  });

  test("an editor folder that is not there yet gives 404 and no crash; the API still answers", async () => {
    const { url, port, dir } = await start({ editorDir: join(tmpdir(), "vs-no-such-editor-folder") });
    for (const path of ["/", "/index.html", "/assets/app.js"]) expect((await ask(port, path)).status, path).toBe(404);
    expect((await getState(url)).timeline!.duration).toBe(180);
    expect((await ask(port, `/media/source/${await idOf(join(dir, "media", "still.png"))}`)).status).toBe(200);
  });

  test("a file changed on disk is served as it now is", async () => {
    const page = join(server.editorDir, "live.html");
    await writeFile(page, "one");
    expect((await ask(server.port, "/live.html")).text).toBe("one");
    await writeFile(page, "two, and longer");
    const again = await ask(server.port, "/live.html");
    expect(again.text).toBe("two, and longer");
    expect(again.headers["content-length"]).toBe("15");
  });
});

describe("fonts", () => {
  let server: Running;
  const shared: { close(): unknown }[] = [];

  beforeAll(async () => {
    server = await start({}, shared);
  });
  afterAll(async () => {
    for (const opened of shared) await opened.close();
  });

  test("the engine's four fonts and their licences are served by name", async () => {
    for (const name of ["Inter-Variable.ttf", "Anton-Regular.ttf", "InstrumentSerif-Regular.ttf", "JetBrainsMono-Variable.ttf"]) {
      const got = await ask(server.port, `/fonts/${name}`);
      expect(got.status, name).toBe(200);
      expect(got.headers["content-type"], name).toBe("font/ttf");
      expect(got.body.equals(await readFile(join(realFonts, name))), name).toBe(true);
      expect(got.headers["content-length"], name).toBe(String(got.body.length));
      const head = await ask(server.port, `/fonts/${name}`, { method: "HEAD" });
      expect(head.status, name).toBe(200);
      expect(head.body.length, name).toBe(0);
      expect(head.headers["content-length"], name).toBe(String(got.body.length));
    }
    const licence = await ask(server.port, "/fonts/Inter-OFL.txt");
    expect(licence.status).toBe(200);
    expect(licence.headers["content-type"]).toBe("text/plain; charset=utf-8");
    expect(licence.text).toContain("SIL Open Font License");
  });

  test("only plain names of files that are in the folder", async () => {
    const pkg = "package.json";
    for (const path of [
      "/fonts/nope.ttf", "/fonts/", "/fonts", "/fonts/Inter-Variable", "/fonts/Inter-Variable.ttf/", "/fonts/Inter-Variable.ttf/x",
      "/fonts/INTER-VARIABLE.TTF", "/fonts/inter-variable.ttf", "/fonts/Inter-Variable.ttf.", "/fonts/Inter-Variable.ttf%20",
      "/fonts/Inter-Variable.ttf%00", "/fonts/Inter-Variable.ttf::$DATA", "/fonts/INTER-~1.TTF",
      `/fonts/../${pkg}`, `/fonts/..%2F${pkg}`, `/fonts/..%2F..%2F${pkg}`, `/fonts/..%5C..%5C${pkg}`, `/fonts/%2e%2e%2f%2e%2e%2f${pkg}`,
      "/fonts/..%2Ffonts%2FInter-Variable.ttf", "/fonts/.%2FInter-Variable.ttf", "/fonts/.", "/fonts/..",
      `/fonts/${encodeURIComponent(join(realFonts, "Inter-Variable.ttf"))}`, `/fonts/${encodeURIComponent(join(root, "package.json"))}`,
      "/fonts/nul", "/fonts/con",
    ]) {
      const got = await ask(server.port, path);
      expect(got.status, path).toBe(404);
      expect(got.text, path).toBe("not found\n");
    }
  });

  test("a folder, a hidden file and a file under a folder are not fonts", async () => {
    const fontsDir = await mkdtemp(join(tmpdir(), "vs-fonts-"));
    made.push(fontsDir);
    await writeFile(join(fontsDir, "Face.woff2"), "woff2 bytes");
    await writeFile(join(fontsDir, "Face.otf"), "otf bytes");
    await writeFile(join(fontsDir, ".hidden.ttf"), SECRET);
    await mkdir(join(fontsDir, "more"));
    await writeFile(join(fontsDir, "more", "Deep.ttf"), SECRET);
    await mkdir(join(fontsDir, "Folder.ttf"));
    const { port } = await start({ fontsDir });

    const woff = await ask(port, "/fonts/Face.woff2");
    expect([woff.status, woff.headers["content-type"], woff.text]).toEqual([200, "font/woff2", "woff2 bytes"]);
    expect((await ask(port, "/fonts/Face.otf")).headers["content-type"]).toBe("font/otf");
    for (const path of ["/fonts/.hidden.ttf", "/fonts/more/Deep.ttf", "/fonts/more%2FDeep.ttf", "/fonts/more", "/fonts/Folder.ttf", "/fonts/Inter-Variable.ttf"]) {
      const got = await ask(port, path);
      expect(got.status, path).toBe(404);
      expect(got.text, path).not.toContain("TOP SECRET");
    }
  });
});

// ---------------------------------------------------------------------------
// Starting and stopping
// ---------------------------------------------------------------------------

describe("starting and stopping", () => {
  test("with no port given it is the next free one when 4717 is taken", async () => {
    expect(DEFAULT_PORT).toBe(4717);
    // Held by this test, or already by something else on this machine: taken either way.
    await block(DEFAULT_PORT).catch(() => undefined);
    expect(await isFree(DEFAULT_PORT)).toBe(false);
    const { handle, url } = await start({ port: undefined });
    expect(handle.port).toBeGreaterThan(DEFAULT_PORT);
    expect(handle.port).toBeLessThan(DEFAULT_PORT + 20);
    for (let port = DEFAULT_PORT + 1; port < handle.port; port++) expect(await isFree(port), String(port)).toBe(false);
    expect((await getState(url)).revision).toBe(1);
  });

  test("with no port given it is 4717 when that is free", async (context) => {
    if (!(await isFree(DEFAULT_PORT))) return context.skip(); // something on this machine has it: the test above covers that
    const { handle } = await start({ port: undefined });
    expect(handle.port).toBe(4717);
    expect(handle.url).toBe("http://127.0.0.1:4717");
  });

  test("two ports in a row taken: the third", async () => {
    const first = await block(0);
    await block(first.port + 1).catch(() => undefined); // if it cannot be held here, something else holds it
    const { handle } = await start({ port: first.port });
    expect(handle.port).toBeGreaterThan(first.port + 1);
    for (let port = first.port + 1; port < handle.port; port++) expect(await isFree(port), String(port)).toBe(false);
  });

  test("when no port can be had it fails with a code, and leaves nothing running", async () => {
    const { dir, entry } = await tempProject();
    made.push(dir);
    const session = await Session.open(entry, tc);
    const options = { session, editorDir: join(dir, "nowhere"), fontsDir: realFonts };

    await block(65535).catch(() => undefined); // the last port there is: nothing comes after it
    const error = await startServer({ ...options, port: 65535 }).then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(VsError);
    expect((error as VsError).code).toBe("X004");
    expect((error as VsError).message).toMatch(/^X004 cannot listen on 127\.0\.0\.1: port 65535 is taken/);

    for (const port of [-1, 65536, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(startServer({ ...options, port }), String(port)).rejects.toThrow(/^X004 cannot listen on 127\.0\.0\.1: .* is not a port/);
    }

    // Nothing was left watching: a save is not looked at.
    const refresh = vi.spyOn(session, "refresh");
    await writeFile(entry, `${await readFile(entry, "utf8")}# note\n`);
    await sleep(300);
    expect(refresh).not.toHaveBeenCalled();
  });

  test("closing closes the sockets and the watcher and frees the port", async () => {
    const { handle, url, port, entry, text, session } = await start();
    const client = await Live.open(url);
    await client.take();
    await fetch(`${url}/api/state`); // a connection a client keeps open between requests
    const refresh = vi.spyOn(session, "refresh");

    const began = Date.now();
    await handle.close();
    expect(Date.now() - began).toBeLessThan(1500);
    expect(await client.closed).toEqual({ code: 1001, reason: "the server is closing" });
    expect(await reaches("127.0.0.1", port)).toBe(false);
    await expect(fetch(`${url}/api/state`)).rejects.toThrow();

    // The watcher is gone: a save is not looked at.
    await writeFile(entry, recoloured(text));
    await sleep(300);
    expect(refresh).not.toHaveBeenCalled();
    expect(session.state().revision).toBe(1);

    // The port can be had again at once, and closing twice is no error.
    const again = await startServer({ session, port, editorDir: join(tmpdir(), "nowhere"), fontsDir: realFonts });
    perTest.push(again);
    expect(again.port).toBe(port);
    await handle.close();
    expect((await getState(again.url)).revision).toBe(1);
  });

  test("closing does not wait for a client that never answers", async () => {
    const { handle, port } = await start();
    // A socket opened by hand that takes the upgrade and then says nothing more, not even goodbye.
    const key = Buffer.from("0123456789abcdef").toString("base64");
    const mute = net.connect({ host: "127.0.0.1", port });
    perTest.push({ close: () => mute.destroy() });
    const upgraded = new Promise<void>((resolve) => mute.once("data", () => resolve()));
    const ended = new Promise<void>((resolve) => mute.once("close", () => resolve()));
    mute.on("error", () => undefined);
    mute.write(`GET /api/live HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    await upgraded;

    const began = Date.now();
    await handle.close();
    expect(Date.now() - began).toBeLessThan(2500);
    await ended; // the server hung up
    expect(await reaches("127.0.0.1", port)).toBe(false);
  });

  test("closing in the middle of a save leaves nothing running", async () => {
    const { handle, entry, text, session } = await start();
    const refresh = vi.spyOn(session, "refresh");
    await writeFile(entry, recoloured(text));
    await handle.close(); // before the debounce has run out
    const calls = refresh.mock.calls.length;
    await sleep(400);
    expect(refresh.mock.calls.length).toBe(calls);
    expect(calls).toBeLessThanOrEqual(1);
  });

  test("the project's folder removed and made again: the last state is served meanwhile, and saves are seen again", async () => {
    const { url, dir, entry, text } = await start();
    const client = await Live.open(url);
    const first = await client.take();
    const copy = `${dir}-copy`;
    made.push(copy);
    await cp(join(dir, "media"), join(copy, "media"), { recursive: true });

    const before = process.cpuUsage();
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    const gone = await client.take((m) => m.diagnostics.some((d) => d.code === "X002"), 4000);
    expect(gone.revision).toBe(first.revision);
    expect(gone.timeline).toEqual(first.timeline);
    expect((await getState(url)).timeline!.duration).toBe(180);
    await sleep(700); // long enough for the server to have looked for the folder and not found it
    // Windows reports a watched folder that is gone without pause, for as long as it is watched: a server still
    // listening to that spends this whole time working. One that let go spends next to none of it.
    const spent = process.cpuUsage(before);
    expect((spent.user + spent.system) / 1000).toBeLessThan(350);

    await cp(join(copy, "media"), join(dir, "media"), { recursive: true });
    await writeFile(entry, text);
    const back = await client.take((m) => m.diagnostics.length === 0, 6000);
    expect(back.timeline).toEqual(first.timeline);
    await sleep(700); // and long enough for it to be watching the new folder
    await writeFile(entry, recoloured(text));
    expect((await client.take((m) => m.revision === back.revision + 1, 6000)).diagnostics).toEqual([]);
  });

  test("the project's folder renamed away and back: the server goes on answering, and saves are seen again", async () => {
    const { url, dir, entry, text } = await start();
    const client = await Live.open(url);
    const first = await client.take();
    const aside = `${dir}-aside`;
    made.push(aside);

    await rename(dir, aside);
    await sleep(300);
    expect((await getState(url)).timeline).toEqual(first.timeline);
    await rename(aside, dir);
    await sleep(700);
    await writeFile(entry, recoloured(text));
    const next = await client.take((m) => m.revision === 2 && m.diagnostics.length === 0, 6000);
    expect(next.timeline!.duration).toBe(180);
  });
});

// ---------------------------------------------------------------------------
// vs serve
// ---------------------------------------------------------------------------

describe("vs serve", () => {
  const savedEnv = { VIDEOSCRIPT_DATA: process.env.VIDEOSCRIPT_DATA, CLAUDE_PLUGIN_DATA: process.env.CLAUDE_PLUGIN_DATA };
  let dir: string;
  let entry: string;
  let text: string;

  beforeAll(() => {
    process.env.VIDEOSCRIPT_DATA = dataDir;
    delete process.env.CLAUDE_PLUGIN_DATA;
  });
  afterAll(() => {
    for (const [name, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  async function fixture(): Promise<void> {
    ({ dir, entry } = await tempProject());
    made.push(dir);
    text = await readFile(entry, "utf8");
  }

  /** Runs `vs serve` in this process until `stop` is called. Resolves once it has printed its address. */
  async function serving(args: string[]): Promise<{ url: string; lines: string[]; stop(): Promise<number> }> {
    const lines: string[] = [];
    const stopper = new AbortController();
    let announce!: (url: string) => void;
    const announced = new Promise<string>((resolve) => (announce = resolve));
    const done = main(["serve", ...args], (line) => {
      lines.push(line);
      const address = /http:\/\/127\.0\.0\.1:\d+/.exec(line);
      if (address) announce(address[0]);
    }, { signal: stopper.signal });
    let stopped: Promise<number> | null = null;
    const stop = () => {
      stopper.abort();
      return (stopped ??= done);
    };
    perTest.push({ close: stop });
    const early = done.then((code) => {
      throw new Error(`vs serve ended with ${code} before printing an address:\n${lines.join("\n")}`);
    });
    const url = await Promise.race([announced, early]);
    return { url, lines, stop };
  }

  /** Runs a `vs serve` that is expected to end by itself. */
  async function run(args: string[]): Promise<{ code: number; lines: string[]; text: string }> {
    const lines: string[] = [];
    const code = await main(["serve", ...args], (line) => lines.push(line), { signal: new AbortController().signal });
    return { code, lines, text: lines.join("\n") };
  }

  test("prints the address, serves the project and its fonts, reloads on a save, and ends with 0 when stopped", async () => {
    await fixture();
    const { url, lines, stop } = await serving([entry, "--port", "0"]);
    expect(lines[0]).toBe(`serving mini.vs at ${url}`);
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    // One more line, and only while the editor has not been built: the address has no page to show yet.
    const built = existsSync(join(root, "packages", "editor", "dist", "index.html"));
    expect(lines.slice(1)).toEqual(built ? [] : ["the editor is not built: this address serves the project's state and media, and no page"]);
    expect((await fetch(`${url}/`)).status).toBe(built ? 200 : 404);
    expect(lines.join("\n")).not.toContain(dir); // the file is named, not where it is kept

    const state = await getState(url);
    expect(state).toMatchObject({ revision: 1, file: "mini.vs" });
    expect(state.timeline!.duration).toBe(180);
    // The fonts are found from where the command itself is.
    const font = await fetch(`${url}/fonts/Anton-Regular.ttf`);
    expect(font.status).toBe(200);
    expect(font.headers.get("content-type")).toBe("font/ttf");

    const client = await Live.open(url);
    await client.take();
    await writeFile(entry, recoloured(text));
    expect((await client.take((m) => m.revision === 2)).diagnostics).toEqual([]);

    expect(await stop()).toBe(0);
    expect((await client.closed).code).toBe(1001);
    await expect(fetch(`${url}/api/state`)).rejects.toThrow();
  });

  test("the segments are of the engine as it is: one drawn by an older engine is not taken for current", async () => {
    await fixture();
    const { url } = await serving([entry, "--port", "0"]);
    const served = (await getState(url)).segments.map((s) => s.hash);
    const hashes = async (engine?: string): Promise<string[]> => (await Session.open(entry, tc, { engine })).state().segments.map((s) => s.hash);
    expect(served).toEqual(await hashes(ENGINE_VERSION));
    for (const [i, hash] of (await hashes("0.0.1")).entries()) expect(served[i]).not.toBe(hash);
    for (const [i, hash] of (await hashes()).entries()) expect(served[i]).not.toBe(hash);
  });

  test("with no signal to stop it, it runs until the process is interrupted, and then lets go of the process", async () => {
    await fixture();
    const before = { SIGINT: process.listeners("SIGINT"), SIGTERM: process.listeners("SIGTERM") };
    const lines: string[] = [];
    let announce!: (url: string) => void;
    const announced = new Promise<string>((resolve) => (announce = resolve));
    const done = main(["serve", entry, "--port", "0"], (line) => {
      lines.push(line);
      const address = /http:\/\/127\.0\.0\.1:\d+/.exec(line);
      if (address) announce(address[0]);
    });
    const url = await announced;
    // What Ctrl+C would call, called by hand: sending the signal itself would reach the test runner too.
    const added = process.listeners("SIGINT").filter((listener) => !before.SIGINT.includes(listener));
    perTest.push({ close: () => added.forEach((listener) => (listener as () => void)()) });
    expect(added).toHaveLength(1);
    expect(process.listeners("SIGTERM").filter((listener) => !before.SIGTERM.includes(listener))).toEqual(added);
    expect((await getState(url)).revision).toBe(1);

    (added[0] as () => void)();
    expect(await done).toBe(0);
    await expect(fetch(`${url}/api/state`)).rejects.toThrow();
    expect(process.listeners("SIGINT")).toEqual(before.SIGINT);
    expect(process.listeners("SIGTERM")).toEqual(before.SIGTERM);
  });

  test("a signal that has already aborted starts nothing that outlives the call", async () => {
    await fixture();
    const stopper = new AbortController();
    stopper.abort();
    const lines: string[] = [];
    expect(await main(["serve", entry, "--port", "0"], (line) => lines.push(line), { signal: stopper.signal })).toBe(0);
    const address = /http:\/\/127\.0\.0\.1:\d+/.exec(lines[0] ?? "");
    expect(address).not.toBeNull();
    await expect(fetch(`${address![0]}/api/state`)).rejects.toThrow();
  });

  test("--no-watch serves the project as it was when the command started", async () => {
    await fixture();
    const { url, stop } = await serving([entry, "--no-watch", "--port=0"]);
    const client = await Live.open(url);
    await client.take();
    await writeFile(entry, recoloured(text));
    expect(await client.during(500)).toEqual([]);
    expect((await getState(url)).revision).toBe(1);
    expect(await stop()).toBe(0);
  });

  test("--port chooses the port, and a taken one falls through to the next", async () => {
    await fixture();
    const spare = await block(0);
    await spare.close(); // a port that was free a moment ago
    const chosen = await serving([entry, "--port", String(spare.port)]);
    expect(chosen.url).toBe(`http://127.0.0.1:${spare.port}`);

    // The same port again, while the first server still has it.
    const second = await serving([entry, "--port", String(spare.port)]);
    const port = Number(new URL(second.url).port);
    expect(port).toBeGreaterThan(spare.port);
    expect(second.lines[0]).toBe(`serving mini.vs at http://127.0.0.1:${port}`);
    expect((await getState(second.url)).revision).toBe(1);
    expect(await second.stop()).toBe(0);
    expect(await chosen.stop()).toBe(0);
  });

  test("a file that does not compile is served all the same", async () => {
    await fixture();
    await writeFile(entry, `${text}wibble\n`);
    const { url, stop } = await serving([entry, "--port", "0"]);
    const state = await getState(url);
    expect(state.timeline).toBeNull();
    expect(state.diagnostics.some((d: Diagnostic) => d.code === "E111")).toBe(true);
    expect(await stop()).toBe(0);
  });

  test("a port that is not a port, and a wrong command line, are usage errors", async () => {
    await fixture();
    for (const port of ["abc", "70000", "65536", "1.5", "0x10", "", "4717 "]) {
      const r = await run([entry, `--port=${port}`]);
      expect(r.code, port).toBe(2);
      expect(r.lines[0], port).toBe(`"--port" takes a number from 0 to 65535, not "${port}"`);
      expect(r.text, port).toMatch(/^usage: vs /m);
    }
    for (const args of [[entry, "--port"], [entry, "--port", "-1"], [], [entry, entry], [entry, "--fix"], [entry, "--no-watch=1"]]) {
      const r = await run(args);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.text, args.join(" ")).toMatch(/^usage: vs /m);
    }
  });

  test("a port that cannot be had is X004 and exit 2", async () => {
    await fixture();
    await block(65535).catch(() => undefined); // the last port there is, held here or by something else
    const r = await run([entry, "--port", "65535"]);
    expect(r.code).toBe(2);
    expect(r.lines).toEqual(["X004 cannot listen on 127.0.0.1: port 65535 is taken"]);
  });

  test("a file that is not there is one line and exit 2, and nothing is left listening", async () => {
    await fixture();
    const listen = vi.spyOn(net.Server.prototype, "listen");
    const r = await run([join(dir, "nope.vs")]);
    expect(r.code).toBe(2);
    expect(r.lines).toEqual([`X002 cannot read "${join(dir, "nope.vs")}": the file does not exist`]);
    expect(listen).not.toHaveBeenCalled();
  });

  test("a toolchain that is not there is X001 and exit 2", async () => {
    await fixture();
    const empty = join(dir, "empty-data");
    await mkdir(empty);
    const r = await run([entry, "--data", empty]);
    expect(r.code).toBe(2);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatch(/^X001 toolchain missing/);
  });

  test("the usage text names the command and its options, and the new codes are explained", async () => {
    const lines: string[] = [];
    expect(await main(["--help"], (line) => lines.push(line))).toBe(0);
    const usage = lines.join("\n");
    expect(usage).toContain("vs serve FILE [--port N] [--no-watch]");
    expect(usage).toContain("4717");
    for (const code of ["X004", "X005"]) {
      const explained: string[] = [];
      expect(await main(["explain", code], (line) => explained.push(line)), code).toBe(0);
      expect(explained, code).toHaveLength(1);
      expect(explained[0], code).toMatch(new RegExp(`^${code} \\w.{60,}`));
    }
  });

  test("the other commands are untouched by --port and --no-watch", async () => {
    await fixture();
    for (const args of [["check", entry, "--port", "1"], ["check", entry, "--no-watch"], ["compile", entry, "--port=1"]]) {
      const lines: string[] = [];
      expect(await main(args, (line) => lines.push(line)), args.join(" ")).toBe(2);
      expect(lines.join("\n"), args.join(" ")).toMatch(/is not an option of "vs (check|compile)"/);
    }
  });
});

// ---------------------------------------------------------------------------
// The package and the built command
// ---------------------------------------------------------------------------

test("the package exports the server, and depends on ws and the two packages it is built on", async () => {
  expect(api.startServer).toBe(startServer);
  expect(api.segmentFile).toBe(segmentFile);
  expect(api.DEFAULT_PORT).toBe(4717);
  const media = JSON.parse(await readFile(join(root, "packages", "media", "package.json"), "utf8")) as { dependencies: Record<string, string> };
  expect(Object.keys(media.dependencies).sort()).toEqual(["@videoscript/engine", "@videoscript/lang", "ws"]);
  // Of the engine only its version, which loads nothing: the rest needs a browser.
  const sources = (await readdir(join(root, "packages", "media", "src"))).filter((name) => name.endsWith(".ts"));
  for (const name of sources) {
    const text = await readFile(join(root, "packages", "media", "src", name), "utf8");
    for (const [, from] of text.matchAll(/from "(@videoscript\/engine[^"]*)"/g)) expect(from, name).toBe("@videoscript/engine/version");
  }
});

const builtCli = join(root, "packages", "media", "dist", "cli.js");
/** True when `npm run build` has been run since the sources last changed: a stale build would test old code. */
const builtIsCurrent = ((): boolean => {
  const newer = (out: string, src: string) => existsSync(out) && existsSync(src) && statSync(out).mtimeMs >= statSync(src).mtimeMs;
  return newer(builtCli, join(root, "packages", "media", "src", "cli.ts"))
    && newer(join(root, "packages", "media", "dist", "server.js"), join(root, "packages", "media", "src", "server.ts"))
    && newer(join(root, "packages", "media", "dist", "session.js"), join(root, "packages", "media", "src", "session.ts"))
    && existsSync(join(root, "packages", "lang", "dist", "node", "index.js"));
})();

describe.skipIf(!builtIsCurrent)("the built command (skipped until `npm run build` is current)", () => {
  const children: ChildProcess[] = [];
  afterEach(() => {
    for (const child of children.splice(0)) child.kill();
  });

  test("vs serve runs from the build output until it is ended", async () => {
    const { dir, entry } = await tempProject();
    made.push(dir);
    const child = spawn(process.execPath, [builtCli, "serve", entry, "--port", "0"], {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, VIDEOSCRIPT_DATA: dataDir },
    });
    children.push(child);
    const exited = new Promise<number | null>((resolve) => child.once("exit", (code) => resolve(code)));
    let stdout = "";
    let stderr = "";
    child.stderr.on("data", (chunk) => (stderr += String(chunk)));
    const url = await new Promise<string>((resolve, reject) => {
      child.stdout.on("data", (chunk) => {
        stdout += String(chunk);
        const address = /http:\/\/127\.0\.0\.1:\d+/.exec(stdout);
        if (address) resolve(address[0]);
      });
      void exited.then((code) => reject(new Error(`vs serve exited with ${code}: ${stdout}${stderr}`)));
    });
    expect(stdout.split("\n")[0]).toBe(`serving mini.vs at ${url}`);

    const state = await getState(url);
    expect(state.timeline!.duration).toBe(180);
    expect(state.file).toBe("mini.vs");
    expect((await fetch(`${url}/fonts/Inter-Variable.ttf`)).status).toBe(200);
    expect(child.exitCode).toBeNull(); // it keeps running
    expect(stderr).toBe("");

    child.kill();
    await exited;
    await expect(fetch(`${url}/api/state`)).rejects.toThrow();
  });
});
