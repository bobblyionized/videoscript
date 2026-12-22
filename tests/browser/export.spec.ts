import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { frameRecipe, videoSize, type Timeline } from "@videoscript/lang";
// By file, not by package: the packages' indexes load what only a browser has, or the command line.
import { ENGINE_VERSION } from "../../packages/engine/src/version.js";
import { segmentFile } from "../../packages/media/src/export.js";
import { startServer, type ServerHandle, type StatePayload } from "../../packages/media/src/server.js";
import { Session } from "../../packages/media/src/session.js";
import { findToolchain, type Toolchain } from "../../packages/media/src/toolchain.js";
import { streamInfo } from "../../packages/media/test/segments.js";
import { tempProject } from "../helpers/project.js";

// The export, from the page to the file: `exportProject` in a page with a `Player`, the engine's
// Worker that draws and encodes the segments, and the real server that checks and joins them.
//
// The page is the export's own harness (packages/engine/harness/export.html), built into a
// temporary folder and served as if it were the editor. The project is the fixture
// (tests/fixtures/mini.vs: three 2-second scenes at 30 fps, 1080x1920, with an image and music),
// so an export has three segments of 60 frames.
//
// What comes out is judged from outside: decoded with FFmpeg, the way a player would, going by
// what the file says of its own colours.

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const W = 1080;
const H = 1920;
/** How many frames the exporter gives an encoder before a segment begins (LEAD_IN in packages/engine/src/exporter.ts). */
const LEAD_IN = 12;

interface Progress {
  phase: "starting" | "drawing" | "joining";
  done: number;
  total: number;
  reused: number;
  fraction: number;
}

type Outcome =
  | { ok: true; result: { output: string; frames: number; seconds: number; rendered: number; reused: number }; ms: number }
  | { ok: false; name: string; message: string; ms: number };

interface Stats {
  encoders: number;
  encodersOpen: number;
  encoded: number;
  mostQueued: number;
  framesOpen: number;
  mostFramesOpen: number;
  contexts: number;
  contextsLost: number;
}

interface Packed {
  width: number;
  height: number;
  data: string;
}

/** What of the piece is exported, and how. */
interface Wanted {
  bitrate?: number;
  from?: number;
  to?: number;
  scale?: 1 | 0.5;
}

/** What the harness puts on `window.vsExport` (packages/engine/harness/export.ts). */
interface Harness {
  mount(worker?: string): Promise<void>;
  player: { seek(frame: number): void; play(): void; pause(): void; dispose(): void };
  frames: { frame: number; at: number }[];
  errors: string[];
  show(): Promise<number>;
  start(options?: Wanted): void;
  abort(): void;
  progress: Progress[];
  outcome(): Promise<Outcome>;
  problem(piece: { width: number; height: number; fps: number }): Promise<string | null>;
  snapshot(): Packed;
  reference(recipe: unknown, scale?: 1 | 0.5): Promise<Packed>;
  nv12(recipe: unknown): Promise<Packed & { stride: number }>;
  stats(): Promise<Stats>;
}

let pageDir: string;
let tc: Toolchain;
let project: { dir: string; entry: string };
let server: ServerHandle | null = null;
/** The page's window, as the harness made it. */
const harness = <T, A>(page: Page, work: (h: Harness, arg: A) => T | Promise<T>, arg?: A): Promise<T> =>
  page.evaluate(`(${work.toString()})(window.vsExport, ${JSON.stringify(arg) ?? "undefined"})`) as Promise<T>;

/** Builds pages into a folder, from the sources as they are now. */
function built(config: string, outDir: string, page: string): void {
  const build = spawnSync(process.execPath, [
    join(ROOT, "node_modules", "vite", "bin", "vite.js"), "build", "--config", join(ROOT, config), "--outDir", outDir, "--emptyOutDir", "--logLevel", "warn",
  ], { cwd: ROOT, encoding: "utf8", windowsHide: true, env: { ...process.env, NODE_ENV: "production" } });
  if (build.status !== 0 || !existsSync(join(outDir, page))) throw new Error(`${page} could not be built:\n${build.stdout}${build.stderr}`);
}

test.beforeAll(async () => {
  test.setTimeout(120_000);
  tc = findToolchain(process.env.VIDEOSCRIPT_DATA || process.env.CLAUDE_PLUGIN_DATA || join(ROOT, ".vsdata"));
  pageDir = await mkdtemp(join(tmpdir(), "vs-export-page-"));
  built(join("packages", "engine", "vite.export.config.ts"), pageDir, "export.html");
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

/** Serves the project the way `vs serve` does, with the export's harness for an editor. */
async function serve(options: { text?: string; watch?: boolean; editorDir?: string } = {}): Promise<Session> {
  if (options.text !== undefined) await writeFile(project.entry, options.text);
  const session = await Session.open(project.entry, tc, { engine: ENGINE_VERSION });
  server = await startServer({ session, port: 0, watch: options.watch === true, editorDir: options.editorDir ?? pageDir, fontsDir: join(ROOT, "packages", "engine", "assets", "fonts") });
  return session;
}

/** Opens the harness with a Player on the project. `worker`: what is asked of the watched Worker; the real one when left out. */
async function open(page: Page, worker?: string): Promise<void> {
  await page.goto(`${server!.url}/export.html`);
  await page.waitForFunction(() => window.vsReady === true || typeof window.vsError === "string", undefined, { timeout: 20_000 });
  expect(await page.evaluate(() => window.vsError ?? null)).toBeNull();
  await harness(page, (h, w) => h.mount(w ?? undefined), worker ?? null);
}

const state = async (): Promise<StatePayload> => (await (await fetch(`${server!.url}/api/state`)).json()) as StatePayload;

/** Runs an export to its end. */
async function run(page: Page, options: Wanted = {}): Promise<{ outcome: Outcome; progress: Progress[] }> {
  await harness(page, (h, o) => h.start(o), options);
  return finished(page);
}
async function finished(page: Page): Promise<{ outcome: Outcome; progress: Progress[] }> {
  const outcome = await harness(page, (h) => h.outcome());
  return { outcome, progress: await harness(page, (h) => h.progress) };
}
/** The result of an export that has to have worked. */
function made(outcome: Outcome): Extract<Outcome, { ok: true }>["result"] {
  if (!outcome.ok) throw new Error(`the export failed: ${outcome.name}: ${outcome.message}`);
  return outcome.result;
}
/** Resolves once the export under way has drawn that share of its frames. */
const drawnTo = (page: Page, share: number): Promise<unknown> =>
  page.waitForFunction((s) => ((window as unknown as { vsExport: Harness }).vsExport.progress.at(-1)?.fraction ?? 0) >= s, share, { polling: 5, timeout: 20_000 });

const outputOf = (result: { output: string }): string => join(project.dir, result.output);

/** One frame of a video as RGB, top row first, converted as the file says its colours are to be. */
function decode(file: string, frame: number): Buffer {
  const run = spawnSync(tc.ffmpeg, [
    "-hide_banner", "-nostdin", "-v", "error", "-i", file, "-vf", `select=eq(n\\,${frame}),scale=flags=accurate_rnd+full_chroma_int+full_chroma_inp`,
    "-frames:v", "1", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
  ], { windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  if (run.status !== 0 || run.stdout.length === 0) throw new Error(`frame ${frame} of ${file} cannot be decoded: ${String(run.stderr)}`);
  return run.stdout;
}

/** A frame of the timeline as the page's own renderer draws it at final quality, or as a draft: RGBA, top row first. */
async function reference(page: Page, tl: Timeline, frame: number, scale: 1 | 0.5 = 1): Promise<Buffer> {
  const packed = await harness(page, (h, [r, s]) => h.reference(r, s), [frameRecipe(tl, frame), scale] as const);
  expect({ width: packed.width, height: packed.height }).toEqual(videoSize(tl, scale));
  return Buffer.from(packed.data, "base64");
}

/** The mean absolute difference between two pictures over their colour channels, in levels of 255. */
function difference(rgb: Buffer, rgba: Buffer): number {
  const pixels = rgba.length / 4;
  expect(rgb.length).toBe(pixels * 3);
  let sum = 0;
  for (let i = 0; i < pixels; i++) for (let c = 0; c < 3; c++) sum += Math.abs(rgb[i * 3 + c]! - rgba[i * 4 + c]!);
  return sum / (pixels * 3);
}

/** The mean colour of a box of a picture with `channels` bytes a pixel. */
function mean(bytes: Buffer, width: number, channels: number, x0: number, y0: number, x1: number, y1: number): [number, number, number] {
  const sum = [0, 0, 0];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let c = 0; c < 3; c++) sum[c]! += bytes[(y * width + x) * channels + c]!;
  return sum.map((s) => s / ((y1 - y0) * (x1 - x0))) as [number, number, number];
}

const segmentsDir = (): string => join(project.dir, ".videoscript", "cache", "segments");
/** Everything in the cache's folder of segments. */
const stored = (): string[] => (existsSync(segmentsDir()) ? readdirSync(segmentsDir()).sort() : []);

/** Every segment in the cache decodes to what its name promises, and there is nothing else there. */
async function cacheIsSound(session: Session): Promise<void> {
  const hashes = new Map(session.state().segments.map((s) => [`${s.hash}.mp4`, s.end - s.start]));
  // An upload that was cut off is cleared away by the server in its own time.
  await expect.poll(() => stored().filter((name) => !hashes.has(name)), { timeout: 10_000 }).toEqual([]);
  for (const name of stored()) {
    const [stream] = streamInfo(tc, join(segmentsDir(), name));
    expect(Number(stream!.nb_read_frames), name).toBe(hashes.get(name));
  }
}

/** What an export says of itself never goes backwards, and ends with everything done. */
function expectSteady(progress: Progress[], total: number): void {
  expect(progress[0]).toMatchObject({ phase: "starting", done: 0, fraction: 0 });
  const order = ["starting", "drawing", "joining"];
  for (const [i, now] of progress.entries()) {
    const before = progress[i - 1] ?? now;
    expect(order.indexOf(now.phase)).toBeGreaterThanOrEqual(order.indexOf(before.phase));
    expect(now.done).toBeGreaterThanOrEqual(before.done);
    expect(now.fraction).toBeGreaterThanOrEqual(before.fraction);
    expect(now.done).toBeLessThanOrEqual(now.total);
    if (now.phase !== "starting") expect(now.total).toBe(total);
  }
  expect(progress.at(-1)).toMatchObject({ phase: "joining", done: total, total, fraction: 1 });
}

// ---------------------------------------------------------------------------
// What comes out
// ---------------------------------------------------------------------------

test("an export produces a playable file, and says how it is getting on", async ({ page }) => {
  const session = await serve();
  await open(page);
  const { outcome, progress } = await run(page);
  const result = made(outcome);
  expect(result).toEqual({ output: ".videoscript/out/mini.mp4", frames: 180, seconds: 6, rendered: 3, reused: 0 });
  const [picture, sound, ...more] = streamInfo(tc, outputOf(result));
  expect(more).toEqual([]);
  expect(picture).toMatchObject({ codec_name: "h264", width: W, height: H, avg_frame_rate: "30/1", nb_read_frames: "180", pix_fmt: "yuv420p" });
  // The colours every player takes a video to have, said in so many words.
  expect(picture).toMatchObject({ color_range: "tv", color_space: "bt709", color_transfer: "bt709", color_primaries: "bt709" });
  expect(sound).toMatchObject({ codec_type: "audio", codec_name: "aac" });

  expectSteady(progress, 3);
  // It moves within a segment, not only from one to the next.
  expect(new Set(progress.map((p) => p.fraction)).size).toBeGreaterThan(30);
  await cacheIsSound(session);
});

test("export from the editor produces a playable file", async ({ page }) => {
  test.setTimeout(60_000);
  // The real page, built beside the harness's: `packages/editor/dist` is for the commands.
  const editorDir = join(pageDir, "editor");
  built(join("packages", "editor", "vite.config.ts"), editorDir, "index.html");
  await serve({ editorDir });
  await page.goto(server!.url);
  await page.locator('[data-vs="export"]').click();
  const panel = page.locator('[data-vs="export-panel"]');
  await expect(panel).toHaveAttribute("data-state", /^(done|failed|blocked|cancelled)$/, { timeout: 30_000 });
  await expect(panel).toHaveAttribute("data-state", "done");
  await expect(panel).toContainText(".videoscript/out/mini.mp4");
  const [picture, sound, ...more] = streamInfo(tc, join(project.dir, ".videoscript", "out", "mini.mp4"));
  expect(more).toEqual([]);
  expect(picture).toMatchObject({ codec_name: "h264", width: W, height: H, avg_frame_rate: "30/1", nb_read_frames: "180" });
  expect(sound).toMatchObject({ codec_type: "audio", codec_name: "aac" });
});

test("the exported frame matches the preview frame", async ({ page }) => {
  const session = await serve();
  await open(page);
  const file = outputOf(made((await run(page)).outcome));
  const tl = session.state().timeline!;
  // The square landing; the picture and the title; the camera pushing in; and the first and last frames there are.
  for (const frame of [45, 0, 10, 59, 60, 90, 150, 179]) {
    const off = difference(decode(file, frame), await reference(page, tl, frame));
    expect(off, `frame ${frame}`).toBeLessThan(frame === 45 ? 4 : 2);
  }
  // And it is that frame, not one beside it. In frame 10 the square is on its way: where it is not where it was, or will be.
  const picture = decode(file, 10);
  const own = await reference(page, tl, 10);
  for (const beside of [9, 11]) {
    const other = await reference(page, tl, beside);
    let toOwn = 0;
    let toOther = 0;
    for (let i = 0; i < own.length / 4; i++) {
      if (Math.abs(own[i * 4 + 2]! - other[i * 4 + 2]!) < 100) continue;
      toOwn += Math.abs(picture[i * 3 + 2]! - own[i * 4 + 2]!);
      toOther += Math.abs(picture[i * 3 + 2]! - other[i * 4 + 2]!);
    }
    expect(toOther, `beside frame ${beside}`).toBeGreaterThan(0);
    expect(toOwn, `beside frame ${beside}`).toBeLessThan(toOther / 5);
  }
});

/** The patches of the colour test: four to a row, sixteen in all. */
const PATCHES: [name: string, colour: [number, number, number]][] = [
  ["red", [255, 0, 0]], ["green", [0, 255, 0]], ["blue", [0, 0, 255]], ["cyan", [0, 255, 255]],
  ["magenta", [255, 0, 255]], ["yellow", [255, 255, 0]], ["black", [0, 0, 0]], ["near black", [6, 6, 6]],
  ["dark grey", [24, 24, 24]], ["grey 64", [64, 64, 64]], ["grey 128", [128, 128, 128]], ["grey 192", [192, 192, 192]],
  ["near white", [249, 249, 249]], ["white", [255, 255, 255]], ["orange", [255, 91, 46]], ["paper", [244, 241, 234]],
];
const hex = (colour: number[]): string => `#${colour.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

test("colours come out as they went in, from black to white", async ({ page }) => {
  await serve({
    text: [
      'project "patches" 1080x1920 @30', "bg black", "scene all for 2s:",
      ...PATCHES.flatMap(([, colour], i) => ["  rect 270 480:", `    fill ${hex(colour)}`, `    pos ${135 + 270 * (i % 4)}px ${240 + 480 * Math.floor(i / 4)}px`]), "",
    ].join("\n"),
  });
  await open(page);
  const file = outputOf(made((await run(page)).outcome));
  const table: string[] = [];
  // The first frame too, which an encoder left to itself makes the coarsest of all: every two seconds begin with one.
  // What is left is the rounding of eight-bit luma and chroma, which is a level or two in a saturated colour.
  for (const [frame, allowed] of [[0, 2], [1, 2], [59, 2]] as const) {
    const picture = decode(file, frame);
    for (const [i, [name, colour]] of PATCHES.entries()) {
      const x = 270 * (i % 4);
      const y = 480 * Math.floor(i / 4);
      const seen = mean(picture, W, 3, x + 16, y + 16, x + 254, y + 464);
      const off = seen.map((v, c) => v - colour[c]!);
      table.push(`frame ${frame} ${name}: ${off.map((v) => v.toFixed(1)).join(" ")}`);
      for (const v of off) expect.soft(Math.abs(v), `frame ${frame}, ${name}, off by ${off.map((d) => d.toFixed(1)).join(", ")}`).toBeLessThanOrEqual(allowed);
    }
  }
  if (process.env.VS_REPORT) console.log(table.join("\n"));
});

test("the reader's NV12 is BT.709 in video range, at any even size", async ({ page }) => {
  await serve();
  await open(page);
  for (const [width, height] of [[64, 48], [66, 50], [542, 302], [1080, 1920]] as const) {
    // Everything a picture can have: a gradient, colour next to colour, a hard edge at an odd pixel.
    const text = `project "t" ${width}x${height} @30\nbg linear(#ff0000, #00ff88, #2030ff, 30deg)\nscene a for 1s:\n  rect 21 17:\n    fill white\n    pos 19.5px 20.5px\n  ellipse 15 15:\n    fill #ffcc00\n    pos ${width - 9}px ${height - 9}px\n`;
    await writeFile(project.entry, text);
    const tl = (await Session.open(project.entry, tc)).state().timeline!;
    const rgba = await reference(page, tl, 0);
    const packed = await harness(page, (h, r) => h.nv12(r), frameRecipe(tl, 0));
    const nv12 = Buffer.from(packed.data, "base64");
    expect(packed.stride).toBeGreaterThanOrEqual(width);
    expect(nv12.length).toBe(packed.stride * height * 1.5);

    const rgb = (x: number, y: number): number[] => {
      const i = (y * width + Math.min(width - 1, Math.max(0, x))) * 4;
      return [rgba[i]! / 255, rgba[i + 1]! / 255, rgba[i + 2]! / 255];
    };
    const luma = ([r, g, b]: number[]): number => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    let worst = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) worst = Math.max(worst, Math.abs(nv12[y * packed.stride + x]! - (16 + 219 * luma(rgb(x, y)))));
    expect(worst, `${width}x${height} luma`).toBeLessThan(0.51);
    worst = 0;
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        // The colour of a pair of rows, centred on the left one of each pair of pixels.
        const c = [0, 1, 2].map((i) => [y, y + 1].reduce((sum, row) => sum + rgb(x - 1, row)[i]! + 2 * rgb(x, row)[i]! + rgb(x + 1, row)[i]!, 0) / 8);
        const at = packed.stride * (height + y / 2) + x;
        worst = Math.max(worst, Math.abs(nv12[at]! - (128 + (224 * (c[2]! - luma(c))) / 1.8556)), Math.abs(nv12[at + 1]! - (128 + (224 * (c[0]! - luma(c))) / 1.5748)));
      }
    }
    expect(worst, `${width}x${height} chroma`).toBeLessThan(0.51);
  }
});

test("a size whose rows are no multiple of four comes out straight", async ({ page }) => {
  const session = await serve({ text: 'project "odd rows" 542x302 @25\nbg linear(#ff0000, #0000ff, 0deg)\nscene a for 1s:\n  rect 100 100:\n    fill white\n' });
  await open(page);
  const result = made((await run(page)).outcome);
  expect(result).toMatchObject({ output: ".videoscript/out/odd rows.mp4", frames: 25, seconds: 1 });
  expect(difference(decode(outputOf(result), 12), await reference(page, session.state().timeline!, 12))).toBeLessThan(3);
});

test("a draft is the same frames at half the size, and a half that is odd is made even", async ({ page }) => {
  const text = 'project "half" 1082x1350 @30\nbg linear(#ff5b2e, #2030ff, 30deg)\nscene a for 4s:\n  rect 300 300:\n    fill white\n    pos 20% 50% -> 80% 50% over 4s ease linear\n  text "Half":\n    size 200px\n    pos 50% 20%\n';
  const session = await serve({ text });
  await open(page);
  const { outcome, progress } = await run(page, { scale: 0.5, from: 15, to: 75 });
  const result = made(outcome);
  expect(result).toEqual({ output: ".videoscript/out/half-15-75-draft.mp4", frames: 60, seconds: 2, rendered: 2, reused: 0 });
  expectSteady(progress, 2);
  const [picture, ...more] = streamInfo(tc, outputOf(result));
  expect(more).toEqual([]);
  expect(picture).toMatchObject({ codec_name: "h264", width: 542, height: 676, avg_frame_rate: "30/1", nb_read_frames: "60", color_space: "bt709" });
  const tl = session.state().timeline!;
  for (const frame of [0, 30, 59]) {
    const own = difference(decode(outputOf(result), frame), await reference(page, tl, 15 + frame, 0.5));
    expect(own, `frame ${frame}`).toBeLessThan(2);
    // The square moves 5 pixels of the piece in a frame: four frames on it is another picture.
    expect(difference(decode(outputOf(result), frame), await reference(page, tl, 19 + frame, 0.5)), `frame ${frame} is not the fourth after it`).toBeGreaterThan(own + 0.5);
  }

  // What is drawn for a draft is not taken for the video, nor the other way round; and the rest of the draft is all that is left of it.
  expect(made((await run(page, { from: 15, to: 75 })).outcome)).toMatchObject({ rendered: 2, reused: 0 });
  expect(made((await run(page, { scale: 0.5 })).outcome)).toMatchObject({ output: ".videoscript/out/half-draft.mp4", frames: 120, rendered: 2, reused: 0 });
  expect(made((await run(page, { scale: 0.5, from: 15 })).outcome)).toMatchObject({ output: ".videoscript/out/half-15-120-draft.mp4", rendered: 0, reused: 2 });
});

test("an image whose file the compiler could not find is drawn as its placeholder", async ({ page }) => {
  const text = 'project "gone" 540x540 @30\nimage badge = "media/nope.png"\nbg white\nscene a for 1s:\n  image badge:\n    size 300px 300px\n';
  const session = await serve({ text });
  await open(page);
  const result = made((await run(page)).outcome);
  const picture = decode(outputOf(result), 15);
  expect(difference(picture, await reference(page, session.state().timeline!, 15))).toBeLessThan(3);
  // The box is there: not everything is white.
  expect(mean(picture, 540, 3, 130, 130, 410, 410)[1]).toBeLessThan(250);
});

// ---------------------------------------------------------------------------
// What is drawn, and what is not
// ---------------------------------------------------------------------------

test("after a one-line edit only the dirty segments are rendered", async ({ page }) => {
  const session = await serve({ watch: true });
  await open(page);
  const first = made((await run(page)).outcome);
  expect(first).toMatchObject({ rendered: 3, reused: 0 });
  const before = new Map(stored().map((name) => [name, statSync(join(segmentsDir(), name)).mtimeMs]));
  const { revision } = await state();

  const text = await readFile(project.entry, "utf8");
  const edited = text.replace(/(#dot\r?\n\s*fill )ink/, "$1signal");
  expect(edited).not.toBe(text);
  await writeFile(project.entry, edited);
  await expect.poll(async () => (await state()).revision, { timeout: 10_000 }).toBeGreaterThan(revision);

  const { outcome, progress } = await run(page);
  const second = made(outcome);
  expect(second).toMatchObject({ rendered: 1, reused: 2, frames: 180 });
  expect(progress.at(-1)).toMatchObject({ done: 1, total: 1, reused: 2 });
  for (const [name, mtime] of before) expect(statSync(join(segmentsDir(), name)).mtimeMs, name).toBe(mtime);
  expect(stored()).toHaveLength(4);
  // The dot is orange now, though the page still shows the piece as it was: what is drawn is what the server says.
  const [r, , b] = mean(decode(outputOf(second), 150), W, 3, W / 2 - 20, H / 2 - 20, W / 2 + 20, H / 2 + 20);
  expect(r).toBeGreaterThan(240);
  expect(b).toBeLessThan(80);
  expect(difference(decode(outputOf(second), 150), await reference(page, session.state().timeline!, 150))).toBeLessThan(2);
});

test("with everything in the cache nothing is drawn: it goes straight to joining", async ({ page }) => {
  await serve();
  await open(page, "watched");
  made((await run(page)).outcome);
  const { encoded } = await harness(page, (h) => h.stats());
  expect(encoded).toBe(180 + 3 * LEAD_IN);
  const { outcome, progress } = await run(page);
  expect(made(outcome)).toMatchObject({ rendered: 0, reused: 3, frames: 180 });
  expect(progress.map((p) => p.phase)).not.toContain("drawing");
  expect(progress.at(-1)).toEqual({ phase: "joining", done: 0, total: 0, reused: 3, fraction: 1 });
  expect((await harness(page, (h) => h.stats())).encoded).toBe(encoded);
  // Another bitrate is another set of segments.
  expect(made((await run(page, { bitrate: 2_000_000 })).outcome)).toMatchObject({ rendered: 3, reused: 0 });
});

test("a segment that has gone from the cache by the time of joining is drawn again", async ({ page }) => {
  const session = await serve();
  await open(page);
  made((await run(page)).outcome);
  // Deleted between the beginning and the end of the next export.
  let finishes = 0;
  await page.route("**/api/export/finish", async (route) => {
    if (++finishes === 1) await unlink(segmentFile(session.cacheDir, session.state().segments[1]!.hash));
    await route.continue();
  });
  const { outcome, progress } = await run(page);
  expect(made(outcome)).toMatchObject({ rendered: 1, reused: 2, frames: 180 });
  expect(finishes).toBe(2);
  for (const [i, now] of progress.entries()) expect(now.fraction).toBeGreaterThanOrEqual(progress[i - 1]?.fraction ?? 0);
  expect(progress.at(-1)).toMatchObject({ phase: "joining", done: 1, total: 1, reused: 2, fraction: 1 });
});

test("it does not begin again without end", async ({ page }) => {
  await serve();
  await open(page);
  let begins = 0;
  await page.route("**/api/export/begin", async (route) => {
    begins++;
    await route.continue();
  });
  await page.route("**/api/export/finish", (route) => route.fulfill({ status: 409, json: { code: "X101", message: "1 of 3 segments is missing: begin the export again and draw what it lists" } }));
  const { outcome } = await run(page);
  expect(outcome).toMatchObject({ ok: false, name: "Error" });
  expect((outcome as { message: string }).message).toMatch(/segments/);
  expect(begins).toBe(3);
  await page.unroute("**/api/export/finish");
  expect(made((await run(page)).outcome)).toMatchObject({ rendered: 0, reused: 3 });
});

// ---------------------------------------------------------------------------
// The preview beside it
// ---------------------------------------------------------------------------

test("the preview can be scrubbed and played during an export, and shows its own picture", async ({ page }) => {
  // Long enough to have time to look: three times the fixture's length, at 60 fps.
  const text = (await readFile(join(ROOT, "tests", "fixtures", "mini.vs"), "utf8")).replace("@30", "@60");
  const session = await serve({ text });
  await open(page, "watched");
  const tl = session.state().timeline!;
  await harness(page, (h) => h.start());
  await drawnTo(page, 0.02);

  // Scrubbed: every frame asked for comes, soon.
  const waits = await harness(page, async (h) => {
    const times: number[] = [];
    for (const frame of [200, 20, 340, 130, 77, 250, 301, 9, 180, 240]) {
      const from = h.frames.length;
      const asked = performance.now();
      h.player.seek(frame);
      while (!h.frames.slice(from).some((f) => f.frame === frame)) {
        if (performance.now() - asked > 3000) throw new Error(`frame ${frame} was never drawn`);
        await new Promise((resolve) => setTimeout(resolve, 1));
      }
      times.push(performance.now() - asked);
    }
    return times;
  });
  // Played: the playhead moves in real time and the frames under it are drawn.
  const played = await harness(page, async (h) => {
    h.player.seek(0);
    const from = h.frames.length;
    h.player.play();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const drawn = h.frames.slice(from).length;
    h.player.pause();
    return { drawn, last: h.frames.at(-1)!.frame };
  });
  const during = await harness(page, (h) => h.progress.at(-1)!);
  expect(during.phase).toBe("drawing");
  waits.sort((a, b) => a - b);
  if (process.env.VS_REPORT) console.log(`seeks during an export: median ${waits[5]!.toFixed(0)} ms, worst ${waits.at(-1)!.toFixed(0)} ms; ${played.drawn} frames drawn in a second of playing`);
  expect(waits[5]).toBeLessThan(120);
  expect(played.drawn).toBeGreaterThan(20);
  expect(played.last).toBeGreaterThan(40);

  // And the picture is the preview's own, during the export and after it.
  const shows = async (frame: number): Promise<void> => {
    await harness(page, (h, f) => h.player.seek(f), frame);
    const wanted = await reference(page, tl, frame);
    await expect.poll(async () => {
      const shot = await harness(page, (h) => h.snapshot());
      if (shot.width !== W || shot.height !== H) return 255;
      const bytes = Buffer.from(shot.data, "base64");
      let off = 0;
      for (let i = 0; i < bytes.length; i++) off += Math.abs(bytes[i]! - wanted[i]!);
      return off / bytes.length;
    }, { timeout: 5000 }).toBeLessThan(0.05);
  };
  await shows(330);
  const { outcome } = await finished(page);
  expect(made(outcome)).toMatchObject({ frames: 360, rendered: 3 });
  await shows(200);
  expect(await harness(page, (h) => h.errors)).toEqual([]);
});

test("a new timeline during an export changes the preview and not the export", async ({ page }) => {
  await serve({ watch: true });
  await open(page);
  const { revision } = await state();
  await harness(page, (h) => h.start());
  await drawnTo(page, 0.05);
  const text = await readFile(project.entry, "utf8");
  await writeFile(project.entry, text.replace(/(#dot\r?\n\s*fill )ink/, "$1signal").replace('image still = "media/still.png"', 'image still = "media/odd name ünï.png"'));
  await expect.poll(async () => (await state()).revision, { timeout: 10_000 }).toBeGreaterThan(revision);
  await harness(page, (h) => h.show());
  const result = made((await finished(page)).outcome);
  expect(result).toMatchObject({ frames: 180, rendered: 3, reused: 0 });
  // The dot is as it was when the export began.
  const [r] = mean(decode(outputOf(result), 150), W, 3, W / 2 - 20, H / 2 - 20, W / 2 + 20, H / 2 + 20);
  expect(r).toBeLessThan(20);
});

// ---------------------------------------------------------------------------
// When it ends early
// ---------------------------------------------------------------------------

test("an export that is called off ends at once, leaves nothing wrong behind, and the next one works", async ({ page }) => {
  const session = await serve();
  await open(page, "watched");
  await harness(page, (h) => h.start());
  await drawnTo(page, 0.45);
  const ended = await harness(page, async (h) => {
    const at = performance.now();
    h.abort();
    return { outcome: await h.outcome(), ms: performance.now() - at };
  });
  expect(ended.outcome).toMatchObject({ ok: false, name: "AbortError" });
  expect(ended.ms).toBeLessThan(100);
  // The Worker stops too, and lets go of everything.
  await expect.poll(async () => (await harness(page, (h) => h.stats())).encodersOpen, { timeout: 3000 }).toBe(0);
  const { encoded, framesOpen } = await harness(page, (h) => h.stats());
  expect(framesOpen).toBe(0);
  expect(encoded).toBeLessThan(180 + 3 * LEAD_IN);
  await page.waitForTimeout(300);
  expect((await harness(page, (h) => h.stats())).encoded).toBe(encoded);
  await cacheIsSound(session);
  const kept = stored().length;
  expect(kept).toBeLessThan(3);

  const { outcome, progress } = await run(page);
  expect(made(outcome)).toMatchObject({ frames: 180, rendered: 3 - kept, reused: kept });
  expectSteady(progress, 3 - kept);
  await cacheIsSound(session);
});

test("calling off before it begins, twice, and after it has ended", async ({ page }) => {
  await serve();
  await open(page);
  const early = await harness(page, async (h) => {
    h.start();
    h.abort();
    h.abort();
    return h.outcome();
  });
  expect(early).toMatchObject({ ok: false, name: "AbortError" });
  expect(made((await run(page)).outcome)).toMatchObject({ rendered: 3 });
  await harness(page, (h) => h.abort());
  // While the file is being joined.
  const late = await harness(page, async (h) => {
    h.start();
    while (h.progress.at(-1)?.phase !== "joining") await new Promise((resolve) => setTimeout(resolve, 1));
    h.abort();
    return h.outcome();
  });
  expect(late).toMatchObject({ ok: false, name: "AbortError" });
  expect(made((await run(page)).outcome)).toMatchObject({ rendered: 0, reused: 3 });
});

test("a second export while one is under way is refused, and the first goes on", async ({ page }) => {
  await serve();
  await open(page);
  await harness(page, (h) => h.start());
  await drawnTo(page, 0.1);
  const { first, second } = await harness(page, async (h) => {
    const one = h.outcome();
    h.start();
    return { second: await h.outcome(), first: await one };
  });
  expect(second).toMatchObject({ ok: false, name: "Error" });
  expect((second as { message: string }).message).toMatch(/already/);
  expect(made(first)).toMatchObject({ frames: 180, rendered: 3 });
});

test("disposing of the player ends the export", async ({ page }) => {
  await serve();
  await open(page);
  await harness(page, (h) => h.start());
  await drawnTo(page, 0.2);
  const outcome = await harness(page, (h) => {
    h.player.dispose();
    return h.outcome();
  });
  expect(outcome).toMatchObject({ ok: false, name: "AbortError" });
  // And one asked of a player that is gone does not wait for it.
  expect((await run(page)).outcome).toMatchObject({ ok: false, name: "AbortError" });
  await harness(page, (h) => h.mount());
  expect(made((await run(page)).outcome).frames).toBe(180);
});

test("an encoder that breaks down half way fails the export in words, and the next one works", async ({ page }) => {
  const session = await serve();
  await open(page, "fail=100");
  const { outcome } = await run(page);
  expect(outcome).toMatchObject({ ok: false, name: "Error" });
  expect((outcome as { message: string }).message).toMatch(/video encoder.*Encoding error/);
  expect((outcome as { message: string }).message).toMatch(/again/);
  expect(await harness(page, (h) => h.stats())).toMatchObject({ encodersOpen: 0, framesOpen: 0 });
  await cacheIsSound(session);
  const kept = stored().length;
  expect(kept).toBe(1);
  expect(made((await run(page)).outcome)).toMatchObject({ rendered: 2, reused: 1, frames: 180 });
  // The preview has heard nothing of it.
  expect(await harness(page, (h) => h.errors)).toEqual([]);
});

test("an encoder that stops answering is not waited for without end", async ({ page }) => {
  await serve();
  await open(page, "hang=70&hurry=1");
  const { outcome } = await run(page);
  expect(outcome).toMatchObject({ ok: false, name: "Error" });
  expect((outcome as { message: string }).message).toMatch(/video encoder.*stopped answering/);
  expect((outcome as { ms: number }).ms).toBeLessThan(15_000);
});

test("a GPU that has no room for a layer fails the export: no segment is kept without it", async ({ page }) => {
  await serve();
  // The first four are the ones it draws into. The sixth is a layer's, in the first segment.
  await open(page, "full=6");
  const { outcome } = await run(page);
  expect(outcome).toMatchObject({ ok: false, name: "Error", encoder: false });
  expect((outcome as { message: string }).message).toMatch(/graphics memory/);
  expect((outcome as { message: string }).message).toMatch(/again/);
  expect(stored()).toEqual([]);
  // The next one finds room, and has every segment still to draw.
  expect(made((await run(page)).outcome)).toMatchObject({ rendered: 3, reused: 0, frames: 180 });
});

test("a server that goes away ends the export, and says so", async ({ page }) => {
  await serve();
  await open(page);
  await harness(page, (h) => h.start());
  await drawnTo(page, 0.2);
  await server!.close();
  const { outcome } = await finished(page);
  expect(outcome).toMatchObject({ ok: false, name: "Error" });
  expect((outcome as { message: string }).message).toMatch(/server.*vs serve/);
  // Nor does one that begins without it wait.
  const { outcome: next } = await run(page);
  expect((next as { message: string }).message).toMatch(/server.*vs serve/);
});

test("an image that has changed or gone since the project was read fails the export, and no segment is drawn without it", async ({ page }) => {
  const session = await serve();
  await open(page);
  const picture = join(project.dir, "media", "still.png");
  const bytes = await readFile(picture);
  // Another picture under the same name, which the server has not noticed.
  await writeFile(picture, await readFile(join(project.dir, "media", "odd name ünï.png")));
  const changed = (await run(page)).outcome;
  expect(changed).toMatchObject({ ok: false, name: "Error" });
  expect((changed as { message: string }).message).toMatch(/media\/still\.png.*changed/);
  await unlink(picture);
  const gone = (await run(page)).outcome;
  expect((gone as { message: string }).message).toMatch(/media\/still\.png/);
  // Found out before anything was drawn.
  expect(stored()).toEqual([]);

  // As it was: the same bytes, and a picture that is no picture is what would have been stored.
  await writeFile(picture, bytes);
  const again = await Session.open(project.entry, tc, { engine: ENGINE_VERSION });
  expect(again.state().segments.map((s) => s.hash)).toEqual(session.state().segments.map((s) => s.hash));
  const result = made((await run(page)).outcome);
  expect(result.rendered).toBe(3);
  expect(difference(decode(outputOf(result), 90), await reference(page, session.state().timeline!, 90))).toBeLessThan(2);
});

test("an image that is lost on the way fails the export once, and is fetched again the next time", async ({ page }) => {
  await serve();
  await open(page);
  await page.route("**/media/source/*", (route) => route.abort());
  const { outcome } = await run(page);
  expect(outcome).toMatchObject({ ok: false, name: "Error" });
  expect((outcome as { message: string }).message).toMatch(/media\/still\.png/);
  expect(stored()).toEqual([]);
  await page.unroute("**/media/source/*");
  expect(made((await run(page)).outcome)).toMatchObject({ rendered: 3, frames: 180 });
});

// ---------------------------------------------------------------------------
// What cannot be exported
// ---------------------------------------------------------------------------

test("a size H.264 cannot hold is said in plain words before anything is drawn", async ({ page }) => {
  await serve({ text: 'project "tiny" 8x8 @30\nscene a for 1s:\n  rect 100 100:\n    fill white\n' });
  await open(page, "watched");
  const said = (width: number, height: number, fps: number): Promise<string | null> => harness(page, (h, p) => h.problem(p), { width, height, fps });
  const problem = await said(8, 8, 30);
  expect(problem).toMatch(/8x8/);
  const { outcome } = await run(page);
  expect(outcome).toMatchObject({ ok: false, name: "Error", message: problem });
  expect((await harness(page, (h) => h.stats())).encoded).toBe(0);

  // An odd side is an error in the script already (E209). Should one still come this far, it is said here too.
  const odd = await said(541, 301, 30);
  expect(odd).toMatch(/541x301/);
  expect(odd).toMatch(/even/);
  expect(odd).toMatch(/540x300/);
  for (const [width, height, fps] of [[1080, 1920, 60], [1080, 1920, 29.97], [1920, 1080, 24], [2160, 3840, 60], [64, 64, 30]] as const) expect(await said(width, height, fps), `${width}x${height}`).toBeNull();
  expect(await said(1081, 1920, 30)).toMatch(/1080x1920/);
  expect(await said(1080, 1921, 30)).toMatch(/1080x1920/);
  expect(await said(12_000, 12_000, 30)).toMatch(/12000x12000/);
});

test("a piece without scenes, and a file that has never compiled, are said to be nothing to export", async ({ page }) => {
  await serve({ text: 'project "empty" 1080x1920 @30\n' });
  await open(page);
  expect((await run(page)).outcome).toMatchObject({ ok: false, message: expect.stringMatching(/no scenes/) });
  await server!.close();
  await serve({ text: "wibble\n" });
  await open(page);
  expect((await run(page)).outcome).toMatchObject({ ok: false, message: expect.stringMatching(/errors/) });
});

// ---------------------------------------------------------------------------
// What it holds on to
// ---------------------------------------------------------------------------

test("a long piece is drawn in the space of a short one", async ({ page }) => {
  test.setTimeout(60_000);
  // A minute, thirty segments. The disc's outline grows in every frame, so every frame needs a texture of its own.
  await serve({
    text: 'project "long" 360x640 @30\nbg linear(#102030, #405060, 90deg)\nscene a for 60s:\n  ellipse 300 300:\n    fill none\n    stroke white 20px\n    trim 0% 0% -> 0% 100% ease linear\n  text "long":\n    size 8%\n    rotate 0deg -> 720deg ease linear\n',
  });
  await open(page, "watched");
  // The most segments that were with the page at once: drawn, and not yet taken by the server.
  let held = 0;
  let most = 0;
  page.on("request", (r) => void (/\/api\/export\/segment\//.test(r.url()) && (most = Math.max(most, ++held))));
  page.on("requestfinished", (r) => void (/\/api\/export\/segment\//.test(r.url()) && held--));
  const { outcome, progress } = await run(page);
  expect(made(outcome)).toMatchObject({ frames: 1800, seconds: 60, rendered: 30 });
  expectSteady(progress, 30);
  const stats = await harness(page, (h) => h.stats());
  expect(stats).toMatchObject({ encoded: 1800 + 30 * LEAD_IN, framesOpen: 0, encodersOpen: 0 });
  // Frames are closed as they are handed over, and no more are handed over than the encoder can take.
  expect(stats.mostFramesOpen).toBeLessThanOrEqual(2);
  expect(stats.mostQueued).toBeLessThanOrEqual(5);
  expect(most).toBeLessThanOrEqual(3);
  if (process.env.VS_REPORT) console.log(`a minute of 360x640 in ${(outcome.ms / 1000).toFixed(1)} s; ${JSON.stringify(stats)}; ${most} uploads at once`);
});

test("many exports one after another do not use up the browser's WebGL contexts", async ({ page }) => {
  await serve();
  await open(page, "watched");
  // A browser keeps sixteen, and takes the oldest back for the next: that one is the preview's.
  await harness(page, async (h) => {
    for (let i = 0; i < 20; i++) {
      h.start();
      while (!(h.progress.at(-1)!.fraction > 0)) await new Promise((resolve) => setTimeout(resolve, 1));
      h.abort();
      await h.outcome();
    }
  });
  await expect.poll(async () => {
    const { contexts, contextsLost } = await harness(page, (h) => h.stats());
    return contexts - contextsLost;
  }, { timeout: 5000 }).toBe(1);
  await harness(page, (h) => h.player.seek(100));
  await expect.poll(() => harness(page, (h) => h.frames.at(-1)!.frame), { timeout: 5000 }).toBe(100);
  expect(await harness(page, (h) => h.errors)).toEqual([]);
  expect(made((await run(page)).outcome).frames).toBe(180);
});
