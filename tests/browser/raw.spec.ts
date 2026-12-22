import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { frameRecipe, type Timeline } from "@videoscript/lang";
// By file, not by package: the packages' indexes load what only a browser has, or the command line.
import { ENGINE_VERSION } from "../../packages/engine/src/version.js";
import { chooseRawEncoder, rawEngine, type RawEncoder } from "../../packages/media/src/rawpipe.js";
import { startServer, type ServerHandle } from "../../packages/media/src/server.js";
import { Session } from "../../packages/media/src/session.js";
import { findToolchain, type Toolchain } from "../../packages/media/src/toolchain.js";
import { decodedLumas, streamInfo } from "../../packages/media/test/segments.js";
import { tempProject } from "../helpers/project.js";

// The export in the mode "raw", from the page to the file: the engine's Worker draws the frames and hands them over as
// they are, the page passes them on over a socket, and FFmpeg encodes them on the server's side. It is what `vs render`
// falls back to when the browser's encoder is of no use.
//
// The page is the export's own harness (see export.spec.ts), served by the real server, which here was started for a
// raw render. The server's end alone, with everything a page could do wrong, is in packages/media/src/rawpipe.test.ts.

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const W = 1080;
const H = 1920;
/** How many frames may be on their way from the Worker at once (RAW_FRAMES_AHEAD in packages/engine/src/worker.ts). */
const FRAMES_AHEAD = 4;

type Outcome =
  | { ok: true; result: { output: string; frames: number; seconds: number; rendered: number; reused: number }; ms: number }
  | { ok: false; name: string; message: string; encoder: boolean; ms: number };

/** What the harness puts on `window.vsExport` that is used here (packages/engine/harness/export.ts). */
interface Harness {
  mount(worker?: string): Promise<void>;
  start(options?: { bitrate?: number; mode?: "encode" | "raw" }): void;
  abort(): void;
  progress: { phase: string; done: number; total: number; reused: number; fraction: number }[];
  outcome(): Promise<Outcome>;
  reference(recipe: unknown): Promise<{ width: number; height: number; data: string }>;
  stats(): Promise<{ encoders: number; contexts: number; contextsLost: number }>;
}

let pageDir: string;
let tc: Toolchain;
let project: { dir: string; entry: string };
let server: ServerHandle | null = null;

const harness = <T, A>(page: Page, work: (h: Harness, arg: A) => T | Promise<T>, arg?: A): Promise<T> =>
  page.evaluate(`(${work.toString()})(window.vsExport, ${JSON.stringify(arg) ?? "undefined"})`) as Promise<T>;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  tc = findToolchain(process.env.VIDEOSCRIPT_DATA || process.env.CLAUDE_PLUGIN_DATA || join(ROOT, ".vsdata"));
  pageDir = await mkdtemp(join(tmpdir(), "vs-raw-page-"));
  const build = spawnSync(process.execPath, [
    join(ROOT, "node_modules", "vite", "bin", "vite.js"), "build", "--config", join(ROOT, "packages", "engine", "vite.export.config.ts"), "--outDir", pageDir, "--emptyOutDir", "--logLevel", "warn",
  ], { cwd: ROOT, encoding: "utf8", windowsHide: true, env: { ...process.env, NODE_ENV: "production" } });
  if (build.status !== 0 || !existsSync(join(pageDir, "export.html"))) throw new Error(`the harness could not be built:\n${build.stdout}${build.stderr}`);
});
test.afterAll(async () => {
  await rm(pageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});
test.beforeEach(async () => {
  project = await tempProject();
});
test.afterEach(async () => {
  await server?.close();
  server = null;
  await rm(project.dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

/** Serves the project the way a render does: for raw frames, or for the browser's encoder. */
async function serve(options: { text?: string; mode?: "encode" | "raw"; encoder?: RawEncoder } = {}): Promise<Session> {
  await server?.close();
  if (options.text !== undefined) await writeFile(project.entry, options.text);
  const raw = options.mode !== "encode";
  const { encoder = "libx264" } = options;
  const session = await Session.open(project.entry, tc, { engine: raw ? rawEngine(encoder) : ENGINE_VERSION });
  server = await startServer({ session, port: 0, watch: false, editorDir: pageDir, fontsDir: join(ROOT, "packages", "engine", "assets", "fonts"), render: raw ? { raw: encoder } : {} });
  return session;
}

/** Opens the harness with a Player on the project. `worker`: what is asked of the watched Worker; the real one when left out. */
async function open(page: Page, worker?: string): Promise<void> {
  await page.goto(`${server!.url}/export.html`);
  await page.waitForFunction(() => window.vsReady === true || typeof window.vsError === "string", undefined, { timeout: 20_000 });
  expect(await page.evaluate(() => window.vsError ?? null)).toBeNull();
  await harness(page, (h, w) => h.mount(w ?? undefined), worker ?? null);
}

async function run(page: Page, mode: "encode" | "raw" = "raw"): Promise<Outcome> {
  await harness(page, (h, m) => h.start({ mode: m }), mode);
  return harness(page, (h) => h.outcome());
}
function made(outcome: Outcome): Extract<Outcome, { ok: true }>["result"] {
  if (!outcome.ok) throw new Error(`the export failed: ${outcome.name}: ${outcome.message}`);
  return outcome.result;
}

const outputOf = (result: { output: string }): string => join(project.dir, result.output);
const segmentsDir = (): string => join(project.dir, ".videoscript", "cache", "segments");
const stored = (): string[] => (existsSync(segmentsDir()) ? readdirSync(segmentsDir()).sort() : []);

/** One frame of a video as RGB, top row first, converted as the file says its colours are to be. */
function decode(file: string, frame: number): Buffer {
  const ran = spawnSync(tc.ffmpeg, [
    "-hide_banner", "-nostdin", "-v", "error", "-i", file, "-vf", `select=eq(n\\,${frame}),scale=flags=accurate_rnd+full_chroma_int+full_chroma_inp`,
    "-frames:v", "1", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
  ], { windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  if (ran.status !== 0 || ran.stdout.length === 0) throw new Error(`frame ${frame} of ${file} cannot be decoded: ${String(ran.stderr)}`);
  return ran.stdout;
}

async function reference(page: Page, tl: Timeline, frame: number): Promise<Buffer> {
  return Buffer.from((await harness(page, (h, r) => h.reference(r), frameRecipe(tl, frame))).data, "base64");
}

/** The mean absolute difference between a decoded picture (RGB) and a drawn one (RGBA), in levels of 255. */
function difference(rgb: Buffer, rgba: Buffer): number {
  const pixels = rgba.length / 4;
  expect(rgb.length).toBe(pixels * 3);
  let sum = 0;
  for (let i = 0; i < pixels; i++) for (let c = 0; c < 3; c++) sum += Math.abs(rgb[i * 3 + c]! - rgba[i * 4 + c]!);
  return sum / (pixels * 3);
}

/** The mean colour of a box of an RGB picture `W` pixels wide. */
function mean(bytes: Buffer, x0: number, y0: number, x1: number, y1: number): [number, number, number] {
  const sum = [0, 0, 0];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let c = 0; c < 3; c++) sum[c]! += bytes[(y * W + x) * 3 + c]!;
  return sum.map((s) => s / ((y1 - y0) * (x1 - x0))) as [number, number, number];
}

// ---------------------------------------------------------------------------
// What comes out
// ---------------------------------------------------------------------------

test("raw frames make the film the preview shows, with no encoder of the browser's", async ({ page }) => {
  const session = await serve();
  await open(page, "watched");
  const outcome = await run(page);
  const result = made(outcome);
  expect(result).toEqual({ output: ".videoscript/out/mini.mp4", frames: 180, seconds: 6, rendered: 3, reused: 0 });
  if (process.env.VS_REPORT) console.log(`raw, the fixture: ${outcome.ms.toFixed(0)} ms, ${(180_000 / outcome.ms).toFixed(0)} frames a second with the joining`);
  expect((await harness(page, (h) => h.stats())).encoders).toBe(0);
  const [picture, sound, ...more] = streamInfo(tc, outputOf(result));
  expect(more).toEqual([]);
  expect(picture).toMatchObject({ codec_name: "h264", width: W, height: H, avg_frame_rate: "30/1", nb_read_frames: "180", color_range: "tv", color_space: "bt709" });
  expect(sound).toMatchObject({ codec_name: "aac" });
  const tl = session.state().timeline!;
  for (const frame of [45, 0, 10, 59, 60, 90, 150, 179]) {
    expect(difference(decode(outputOf(result), frame), await reference(page, tl, frame)), `frame ${frame}`).toBeLessThan(frame === 45 ? 4 : 2);
  }
  expect(stored()).toEqual(session.state().segments.map((s) => `${s.hash}.mp4`).sort());

  const progress = await harness(page, (h) => h.progress);
  for (const [i, now] of progress.entries()) expect(now.fraction).toBeGreaterThanOrEqual(progress[i - 1]?.fraction ?? 0);
  expect(progress.at(-1)).toEqual({ phase: "joining", done: 3, total: 3, reused: 0, fraction: 1 });
  // The next one draws nothing.
  expect(made(await run(page))).toMatchObject({ rendered: 0, reused: 3 });
});

/** The patches of the colour test: four to a row, sixteen in all. */
const PATCHES: [name: string, colour: [number, number, number]][] = [
  ["red", [255, 0, 0]], ["green", [0, 255, 0]], ["blue", [0, 0, 255]], ["cyan", [0, 255, 255]],
  ["magenta", [255, 0, 255]], ["yellow", [255, 255, 0]], ["black", [0, 0, 0]], ["near black", [6, 6, 6]],
  ["dark grey", [24, 24, 24]], ["dark red", [40, 4, 4]], ["dark blue", [4, 6, 40]], ["grey 128", [128, 128, 128]],
  ["near white", [249, 249, 249]], ["white", [255, 255, 255]], ["orange", [255, 91, 46]], ["paper", [244, 241, 234]],
];
const hex = (colour: number[]): string => `#${colour.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

test("the colours are those of the other mode, saturated and nearly black ones too", async ({ page }) => {
  test.setTimeout(60_000);
  const text = [
    'project "patches" 1080x1920 @30', "bg black", "scene all for 2s:",
    ...PATCHES.flatMap(([, colour], i) => ["  rect 270 480:", `    fill ${hex(colour)}`, `    pos ${135 + 270 * (i % 4)}px ${240 + 480 * Math.floor(i / 4)}px`]), "",
  ].join("\n");
  const frames = [0, 1, 59];
  /** The colour of every patch in each of those frames, one frame after another. */
  const seenIn = async (mode: "encode" | "raw", encoder?: RawEncoder): Promise<[number, number, number][]> => {
    await serve({ text, mode, encoder });
    await open(page);
    const file = outputOf(made(await run(page, mode)));
    return frames.flatMap((frame) => {
      const picture = decode(file, frame);
      return PATCHES.map((_, i) => mean(picture, 270 * (i % 4) + 16, 480 * Math.floor(i / 4) + 16, 270 * (i % 4) + 254, 480 * Math.floor(i / 4) + 464));
    });
  };
  const encoded = await seenIn("encode");
  // FFmpeg's own encoder, and the GPU's where there is one.
  for (const encoder of new Set<RawEncoder>(["libx264", await chooseRawEncoder(tc, { width: W, height: H, fps: 30 }, 12e6)])) {
    let truth = 0;
    let other = 0;
    for (const [n, raw] of (await seenIn("raw", encoder)).entries()) {
      const [name, colour] = PATCHES[n % PATCHES.length]!;
      const where = `${encoder}, frame ${frames[Math.floor(n / PATCHES.length)]}, ${name}`;
      const fromTruth = raw.map((v, c) => v - colour[c]!);
      const fromOther = raw.map((v, c) => v - encoded[n]![c]!);
      truth = Math.max(truth, ...fromTruth.map(Math.abs));
      other = Math.max(other, ...fromOther.map(Math.abs));
      for (const v of fromTruth) expect.soft(Math.abs(v), `${where}: ${fromTruth.map((d) => d.toFixed(1)).join(", ")}`).toBeLessThanOrEqual(2);
      for (const v of fromOther) expect.soft(Math.abs(v), `${where}, against the other mode: ${fromOther.map((d) => d.toFixed(1)).join(", ")}`).toBeLessThanOrEqual(2);
    }
    if (process.env.VS_REPORT) console.log(`${encoder}: at most ${truth.toFixed(2)} levels from the colours given, ${other.toFixed(2)} from the other mode`);
  }
});

test("a size whose rows are no multiple of four comes out straight", async ({ page }) => {
  const session = await serve({ text: 'project "odd rows" 542x302 @25\nbg linear(#ff0000, #0000ff, 0deg)\nscene a for 1s:\n  rect 100 100:\n    fill white\n' });
  await open(page);
  const result = made(await run(page));
  expect(result).toMatchObject({ output: ".videoscript/out/odd rows.mp4", frames: 25, seconds: 1 });
  expect(difference(decode(outputOf(result), 12), await reference(page, session.state().timeline!, 12))).toBeLessThan(3);
});

// ---------------------------------------------------------------------------
// On the way
// ---------------------------------------------------------------------------

/** 150 frames of 64x64 whose grey gets lighter by one level every frame: segments of 60, 60 and 30. */
const RAMP = 'project "ramp" 64x64 @30\nscene a for 5s:\n  rect 64 64:\n    fill white\n    opacity 0% -> 100% ease linear\nbg black\n';

test("every frame is sent once and in order, and no more are on the way than were agreed, however slow the other end", async ({ page }) => {
  await serve({ text: RAMP });
  const sent: number[] = [];
  const sizes = new Set<number>();
  let most = 0;
  let answered = 0;
  /** While it is shut, no answer reaches the page. */
  let shut = true;
  const held: (() => void)[] = [];
  await page.routeWebSocket("**/api/export/raw", (ws) => {
    const upstream = ws.connectToServer();
    ws.onMessage((message) => {
      const bytes = Buffer.from(message);
      // The hash of the segment, the number of the frame, and its pixels.
      sent.push(bytes.readUInt32LE(32));
      sizes.add(bytes.length - 36);
      most = Math.max(most, sent.length - answered);
      upstream.send(message);
    });
    upstream.onMessage((message) => {
      const pass = (): void => {
        if (typeof message === "string" && (JSON.parse(message) as { type: string }).type === "taken") answered++;
        ws.send(message);
      };
      if (shut) held.push(pass);
      else pass();
    });
  });
  await open(page);
  await harness(page, (h) => h.start({ mode: "raw" }));
  await expect.poll(() => sent.length, { timeout: 10_000 }).toBe(FRAMES_AHEAD);
  // Nobody answers: it waits, and draws no further.
  await page.waitForTimeout(500);
  expect(sent).toEqual([0, 1, 2, 3]);
  const progress = await harness(page, (h) => h.progress.at(-1)!.fraction);
  expect(progress).toBeLessThanOrEqual(FRAMES_AHEAD / 150);
  // One answer is one more frame.
  held.shift()!();
  await expect.poll(() => sent.length, { timeout: 5000 }).toBe(FRAMES_AHEAD + 1);
  await page.waitForTimeout(200);
  expect(sent).toHaveLength(FRAMES_AHEAD + 1);
  shut = false;
  for (const pass of held.splice(0)) pass();
  const result = made(await harness(page, (h) => h.outcome()));
  expect(result).toMatchObject({ frames: 150, rendered: 3 });
  expect(sent).toEqual(Array.from({ length: 150 }, (_, i) => i));
  expect(most).toBeLessThanOrEqual(FRAMES_AHEAD);
  expect([...sizes]).toEqual([64 * 64 * 1.5]);
  // And they are the frames they should be: each lighter than the one before, or as light.
  const lumas = decodedLumas(tc, outputOf(result));
  expect(lumas).toHaveLength(150);
  for (const [i, luma] of lumas.entries()) expect(luma, `frame ${i}`).toBeGreaterThanOrEqual((lumas[i - 1] ?? 0) - 1);
  expect(lumas[149]! - lumas[0]!).toBeGreaterThan(200);
});

const fractionOf = (page: Page, share: number): Promise<unknown> =>
  page.waitForFunction((s) => ((window as unknown as { vsExport: Harness }).vsExport.progress.at(-1)?.fraction ?? 0) >= s, share, { polling: 5, timeout: 20_000 });

test("one that is called off stops drawing, lets go of the socket, and what was stored is used by the next", async ({ page }) => {
  await serve();
  const closed: boolean[] = [];
  page.on("websocket", (ws) => ws.url().endsWith("/api/export/raw") && ws.on("close", () => closed.push(true)));
  await open(page, "watched");
  await harness(page, (h) => h.start({ mode: "raw" }));
  await fractionOf(page, 0.6);
  await expect.poll(() => stored().filter((name) => name.endsWith(".mp4")).length, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
  await harness(page, (h) => h.abort());
  expect(await harness(page, (h) => h.outcome())).toMatchObject({ ok: false, name: "AbortError" });
  await expect.poll(() => closed.length, { timeout: 5000 }).toBe(1);
  // The export's own canvas is given back: the preview's is the one that is left.
  await expect.poll(async () => {
    const { contexts, contextsLost } = await harness(page, (h) => h.stats());
    return contexts - contextsLost;
  }, { timeout: 5000 }).toBe(1);
  await expect.poll(() => stored().filter((name) => name.endsWith(".part")), { timeout: 5000 }).toEqual([]);
  const kept = stored().length;
  expect(kept).toBeGreaterThanOrEqual(1);
  expect(kept).toBeLessThan(3);
  await expect.poll(async () => (await run(page)).ok, { timeout: 20_000 }).toBe(true);
  expect(stored()).toHaveLength(3);
});

test("a server that goes away in the middle ends it, in words", async ({ page }) => {
  await serve();
  await open(page);
  await harness(page, (h) => h.start({ mode: "raw" }));
  await fractionOf(page, 0.2);
  await server!.close();
  const outcome = await harness(page, (h) => h.outcome());
  expect(outcome).toMatchObject({ ok: false, name: "Error", encoder: false });
  expect((outcome as { message: string }).message).toMatch(/server/);
  expect(stored().filter((name) => name.endsWith(".part"))).toEqual([]);
});

test("a server that takes no raw frames is said to be that", async ({ page }) => {
  await serve({ mode: "encode" });
  await open(page);
  const outcome = await run(page, "raw");
  expect(outcome).toMatchObject({ ok: false, name: "Error" });
  expect((outcome as { message: string }).message).toMatch(/raw frames/);
  expect(stored()).toEqual([]);
});

test("what the encoder is to blame for is told apart from what it is not", async ({ page }) => {
  await serve({ mode: "encode" });
  await open(page, "fail=20");
  expect(await run(page, "encode")).toMatchObject({ ok: false, name: "Error", encoder: true, message: expect.stringMatching(/video encoder/) });
  // An image that has changed is the same in any mode.
  await writeFile(join(project.dir, "media", "still.png"), await readFile(join(project.dir, "media", "odd name ünï.png")));
  await open(page);
  expect(await run(page, "encode")).toMatchObject({ ok: false, encoder: false, message: expect.stringMatching(/still\.png.*changed/) });
  // Neither is it to blame for a script that does not compile.
  await serve({ mode: "encode", text: 'project "odd" 541x301 @30\nscene a for 1s:\n  rect 100 100\n' });
  await open(page);
  expect(await run(page, "encode")).toMatchObject({ ok: false, encoder: false, message: expect.stringMatching(/has errors/) });
  await serve({ mode: "encode", text: 'project "tiny" 8x8 @30\nscene a for 1s\n' });
  await open(page);
  expect(await run(page, "encode")).toMatchObject({ ok: false, encoder: true, message: expect.stringMatching(/8x8/) });
});
