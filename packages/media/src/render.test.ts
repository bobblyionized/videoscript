import { execFile, spawn as startProcess, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { builtEditor } from "../../../tests/helpers/editor.js";
import { tempProject } from "../../../tests/helpers/project.js";
import { streamInfo } from "../test/segments.js";
import { openPage } from "./browser.js";
import { main } from "./cli.js";
import { segmentFile } from "./export.js";
import { assetFolders } from "./folders.js";
import * as api from "./index.js";
import { renderFile, type RenderProgress, type RenderResult } from "./render.js";
import { startServer, type ServerHandle, type StatePayload } from "./server.js";
import { Session } from "./session.js";
import { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

// `vs render`, whole: the installed Edge, the built page, the real engine, the server and FFmpeg. What the raw frames do
// on their way is in rawpipe.test.ts (the server's end) and tests/browser/raw.spec.ts (the page's).

// The real one, with its calls counted: some renders must never open a browser.
vi.mock("./browser.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./browser.js")>();
  return { ...actual, openPage: vi.fn(actual.openPage) };
});
const opened = vi.mocked(openPage);

/** Every FFmpeg and ffprobe this package has started, so that a test can see that none is left. */
const spawned = vi.hoisted(() => [] as { child: ChildProcess; program: string; args: string[] }[]);
vi.mock("node:child_process", async (original) => {
  const real = await original<typeof import("node:child_process")>();
  const spawn = (program: string, args: string[], ...rest: unknown[]) => {
    const child = (real.spawn as (...all: unknown[]) => ChildProcess)(program, args, ...rest);
    if (/ff(mpeg|probe)/.test(basename(program))) spawned.push({ child, program, args });
    return child;
  };
  return { ...real, spawn, default: { ...real, spawn } };
});

// A render starts a browser, and other programs may be keeping the machine busy.
vi.setConfig({ testTimeout: 120_000 });

const root = fileURLToPath(new URL("../../../", import.meta.url));
const windows = process.platform === "win32";

let tc: Toolchain;
let dataDir: string;
let dir: string;
let entry: string;
const made: string[] = [];
const servers: ServerHandle[] = [];
const saved = { ...process.env };

const isRunning = (child: ChildProcess) => child.exitCode === null && child.signalCode === null && child.pid !== undefined;

beforeAll(() => {
  dataDir = resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata"));
  tc = findToolchain(dataDir);
  builtEditor("export.html");
}, 120_000);

beforeEach(async () => {
  process.env.VIDEOSCRIPT_DATA = dataDir;
  delete process.env.CLAUDE_PLUGIN_DATA;
  ({ dir, entry } = await tempProject());
  made.push(dir);
  opened.mockClear();
});

afterEach(async () => {
  for (const name of new Set([...Object.keys(saved), ...Object.keys(process.env)])) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
  for (const server of servers.splice(0)) await server.close();
  // Whatever a test did, no process of the render's is left once it has settled.
  expect(spawned.filter(({ child }) => isRunning(child)).map(({ program }) => basename(program))).toEqual([]);
  spawned.length = 0;
});

afterAll(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

// ---------------------------------------------------------------------------
// Projects, and looking at what came of them
// ---------------------------------------------------------------------------

/** Four seconds of 64x64 at 30 fps: two segments of 60 frames, and no music. */
const SMALL = 'project "small" 64x64 @30\nbg #204060\nscene one for 4s:\n  rect 10 10:\n    fill white\n    pos 20% 50% -> 80% 50% ease linear\n';
/** Two minutes of a picture that takes its time: sixty segments. */
const LONG = 'project "long" 540x960 @30\nbg linear(#102030, #405060, 90deg)\nscene a for 120s:\n  ellipse 300 300:\n    fill none\n    stroke white 20px\n    trim 0% 0% -> 0% 100% ease linear\n';

async function script(name: string, text: string): Promise<string> {
  const path = join(dir, name);
  await writeFile(path, text);
  return path;
}

const segmentsDir = () => join(dir, ".videoscript", "cache", "segments");
const outDir = () => join(dir, ".videoscript", "out");
const names = async (folder: string): Promise<string[]> => (await readdir(folder).catch(() => [])).sort();
const parts = async (): Promise<string[]> => [...(await names(segmentsDir())), ...(await names(outDir()))].filter((name) => name.endsWith(".part"));
/** When each segment in the cache was written. */
const written = async (): Promise<Map<string, number>> => new Map((await names(segmentsDir())).map((name) => [name, statSync(join(segmentsDir(), name)).mtimeMs]));

/** Runs the CLI in this process and collects what it prints. */
async function run(args: string[], signal?: AbortSignal): Promise<{ code: number; lines: string[]; text: string }> {
  const lines: string[] = [];
  const code = await main(args, (line) => lines.push(line), signal === undefined ? {} : { signal });
  return { code, lines, text: lines.join("\n") };
}

/** The error a call ends with; the test fails when it does not end with one of this package's. */
async function errorOf(work: Promise<unknown>): Promise<VsError> {
  const error = await work.then(() => null, (e: unknown) => e);
  expect(error).toBeInstanceOf(VsError);
  return error as VsError;
}

/** One frame of a video as RGB, converted as the file says its colours are to be. */
function decode(file: string, frame: number): Buffer {
  const ran = spawnSync(tc.ffmpeg, [
    "-hide_banner", "-nostdin", "-v", "error", "-i", file, "-vf", `select=eq(n\\,${frame}),scale=flags=accurate_rnd+full_chroma_int+full_chroma_inp`,
    "-frames:v", "1", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
  ], { windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  if (ran.status !== 0 || ran.stdout.length === 0) throw new Error(`frame ${frame} of ${file} cannot be decoded: ${String(ran.stderr)}`);
  return ran.stdout;
}

/** The mean absolute difference between two pictures, in levels of 255. */
function difference(a: Buffer, b: Buffer): number {
  expect(a.length).toBe(b.length);
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i]! - b[i]!);
  return sum / a.length;
}

let marks = 0;
/** An argument no other browser on this machine was started with. A browser ignores what it does not know. */
const mark = (): string => `--vs-test-render=${process.pid}-${++marks}`;

/** The browser processes started with an argument. */
async function processesWith(argument: string): Promise<number[]> {
  const query = `Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${argument}*' } | ForEach-Object { $_.ProcessId }`;
  const { stdout } = await promisify(execFile)("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", query], { windowsHide: true });
  return stdout.split(/\s+/).filter(Boolean).map(Number);
}

/** Opens a file the way a player does: others may read it, and nobody may replace it. Returns how to let go of it. */
async function hold(file: string): Promise<() => Promise<void>> {
  const code = "$f = [IO.File]::Open($env:VS_HOLD, 'Open', 'Read', 'Read'); [Console]::Out.WriteLine('held'); [void][Console]::In.ReadLine(); $f.Close()";
  const child = startProcess("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", code], { windowsHide: true, env: { ...process.env, VS_HOLD: file }, stdio: ["pipe", "pipe", "inherit"] });
  const gone = new Promise<void>((resolve) => child.once("close", () => resolve()));
  await new Promise<void>((resolve) => child.stdout!.once("data", () => resolve()));
  return async () => {
    child.stdin!.end("\n");
    await gone;
  };
}

/** An editor folder whose export.html is this script and nothing else. */
async function stubEditor(code: string): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "vs-stub-"));
  made.push(folder);
  await writeFile(join(folder, "export.html"), `<!doctype html><title>stub</title><script type="module">${code}</script>`);
  return folder;
}

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

describe("the plan's tests", () => {
  test("render produces the same file shape as the editor export, and a second render with no changes reuses every segment", async () => {
    const first = await renderFile(entry, tc);
    expect(first).toMatchObject({ output: join(outDir(), "mini.mp4"), seconds: 6, frames: 180, rendered: 3, reused: 0, mode: "encode" });
    const [picture, sound, ...more] = streamInfo(tc, first.output);
    expect(more).toEqual([]);
    expect(picture).toMatchObject({ codec_name: "h264", width: 1080, height: 1920, avg_frame_rate: "30/1", nb_read_frames: "180", pix_fmt: "yuv420p" });
    expect(picture).toMatchObject({ color_range: "tv", color_space: "bt709", color_transfer: "bt709", color_primaries: "bt709" });
    expect(sound).toMatchObject({ codec_type: "audio", codec_name: "aac" });
    // The GPU by its name, which is not that of a CPU rasterizer.
    expect(first.renderer).toMatch(/\w{4,}/);
    expect(first.renderer).not.toMatch(/swiftshader|basic render/i);
    expect(opened).toHaveBeenCalledTimes(1);

    const before = await written();
    const second = await renderFile(entry, tc);
    expect(second.rendered).toBe(0);
    expect(second.reused).toBe(3);
    expect(second).toMatchObject({ output: first.output, frames: 180, seconds: 6 });
    // Stricter than the plan: with nothing to draw nobody is asked to, so there is no browser, and no GPU to name.
    expect(opened).toHaveBeenCalledTimes(1);
    expect(second.renderer).toBe("");
    expect(await written()).toEqual(before);
    expect(await parts()).toEqual([]);
  });

  test("a software renderer is refused unless allowed", async () => {
    const argument = mark();
    const refused = await errorOf(renderFile(entry, tc, { extraArgs: ["--disable-gpu", argument] }));
    expect(refused.message).toMatch(/^X201 /);
    expect(refused.message).toMatch(/--allow-software/);
    expect(refused.message).toMatch(/driver/);
    // Before anything was drawn, and with nothing left running.
    expect(await names(segmentsDir())).toEqual([]);
    expect(await names(outDir())).not.toContain("mini.mp4");
    expect(await processesWith(argument)).toEqual([]);

    const allowed = await renderFile(await script("small.vs", SMALL), tc, { extraArgs: ["--disable-gpu"], allowSoftware: true });
    expect(allowed).toMatchObject({ rendered: 2, frames: 120 });
    expect(allowed.renderer).toMatch(/swiftshader|basic render|software|llvmpipe/i);
  });

  test("a missing browser gives X202 and names the --browser flag", async () => {
    // Where Windows programs are installed, as far as this process knows: nowhere.
    const nowhere = join(dir, "no programs");
    for (const name of ["LOCALAPPDATA", "PROGRAMFILES", "PROGRAMFILES(X86)", "ProgramFiles", "ProgramFiles(x86)"]) process.env[name] = nowhere;
    const error = await errorOf(renderFile(entry, tc));
    expect(error.message).toMatch(/^X202 .*Microsoft Edge.*--browser chrome/);
    const edge = await run(["render", entry]);
    expect(edge.code).toBe(3);
    expect(edge.lines.at(-1)).toMatch(/^X202 .*Microsoft Edge.*--browser chrome/);
    const chrome = await run(["render", entry, "--browser", "chrome"]);
    expect(chrome.code).toBe(3);
    expect(chrome.lines.at(-1)).toMatch(/^X202 .*Google Chrome.*--browser msedge/);
    expect(await names(segmentsDir())).toEqual([]);
  });

  test("raw mode produces a matching file", async () => {
    const encoded = await renderFile(entry, tc, { out: join(dir, "encoded.mp4") });
    const before = await written();
    const raw = await renderFile(entry, tc, { mode: "raw", out: join(dir, "raw.mp4") });
    // Nothing of the other kind is taken for its own: all of it is drawn, under names of its own.
    expect(raw).toMatchObject({ frames: 180, seconds: 6, rendered: 3, reused: 0, mode: "raw" });
    expect(raw.renderer).toBe(encoded.renderer);
    const after = await written();
    expect(after.size).toBe(6);
    for (const [name, at] of before) expect(after.get(name), name).toBe(at);
    const [picture, sound, ...more] = streamInfo(tc, raw.output);
    expect(more).toEqual([]);
    expect(picture).toMatchObject({ codec_name: "h264", width: 1080, height: 1920, avg_frame_rate: "30/1", nb_read_frames: "180", pix_fmt: "yuv420p", color_range: "tv", color_space: "bt709" });
    expect(sound).toMatchObject({ codec_name: "aac" });
    const off = [0, 10, 45, 59, 60, 90, 150, 179].map((frame) => [frame, difference(decode(raw.output, frame), decode(encoded.output, frame))] as const);
    if (process.env.VS_REPORT) console.log(`raw against encoded: ${off.map(([frame, by]) => `${frame}: ${by.toFixed(2)}`).join(", ")}`);
    for (const [frame, by] of off) expect(by, `frame ${frame}`).toBeLessThan(frame === 45 ? 6 : 3);

    // And each kind goes on from its own segments.
    expect(await renderFile(entry, tc, { mode: "raw", out: join(dir, "raw.mp4") })).toMatchObject({ rendered: 0, reused: 3, mode: "raw" });
    expect(await renderFile(entry, tc, { out: join(dir, "raw.mp4") })).toMatchObject({ rendered: 0, reused: 3, mode: "encode" });
    expect(difference(decode(join(dir, "raw.mp4"), 45), decode(encoded.output, 45))).toBe(0);
  });

  test("the CLI exits 1 on a file with errors without launching a browser", async () => {
    await mkdir(outDir(), { recursive: true });
    await writeFile(join(outDir(), "bad.mp4"), "the last good one");
    const bad = await script("bad.vs", 'project "bad" 64x64 @30\nscene s for 1s:\n  rect 10 10:\n    scale 1 -> 2 ease snapp\n');
    const r = await run(["render", bad]);
    expect(r.code).toBe(1);
    expect(r.lines).toEqual(['E203 bad.vs:4:23 unknown easing "snapp" → did you mean "snap"? fix: 4:23-4:28="snap"']);
    expect(opened).not.toHaveBeenCalled();
    expect(await readFile(join(outDir(), "bad.mp4"), "utf8")).toBe("the last good one");
    // For a caller in Node it is an error with a code, and the first problem in it.
    const error = await errorOf(renderFile(bad, tc));
    expect(error.code).toBe("X006");
    expect(error.message).toContain("E203 bad.vs:4:23");
    expect(opened).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// A part of the piece, and a draft
// ---------------------------------------------------------------------------

describe("a part, and a draft", () => {
  /** Ten frames a second, twenty to a segment, and no two frames the same. */
  const clock = (seconds: number) => `project "clock" 192x192 @10\nbg #204060\nmark half at ${seconds / 2}s\nscene one for ${seconds}s:\n  rect 24 24:\n    fill white\n    pos 10% 50% -> 90% 50% over ${seconds}s ease linear\n`;

  test("--from 1s --to 2s of a 3 s piece at 10 fps are the frames 10 to 19 of the whole", async () => {
    const file = await script("clock.vs", clock(3));
    const whole = await run(["render", file]);
    expect(whole.code, whole.text).toBe(0);
    const part = await run(["render", file, "--from", "1s", "--to", "2s"]);
    expect(part.code, part.text).toBe(0);
    expect(part.lines[0]).toMatch(/^drawing 1 of 1 segment \(10 frames\) on /);
    expect(part.lines.at(-2)).toMatch(/^rendered 10 frames \(1 s\) in /);
    expect(part.lines.at(-1)).toBe(join(outDir(), "clock-10-20.mp4"));
    expect(streamInfo(tc, part.lines.at(-1)!)[0]).toMatchObject({ width: 192, height: 192, nb_read_frames: "10" });
    for (const frame of [0, 5, 9]) {
      const [here, there, beside] = [decode(part.lines.at(-1)!, frame), decode(whole.lines.at(-1)!, 10 + frame), decode(whole.lines.at(-1)!, 11 + frame)];
      expect(difference(here, there), `frame ${frame}`).toBeLessThan(0.5);
      expect(difference(here, beside), `frame ${frame} is not the next one`).toBeGreaterThan(0.6);
    }
    expect(await names(outDir())).toEqual(["clock-10-20.mp4", "clock.mp4"]);
  });

  test("a render of a range that overlaps another draws only what is new, and the whole takes what there is", async () => {
    const file = await script("clock.vs", clock(6));
    const drawn = async (...args: string[]) => /: (\d+) segments? drawn, (\d+) reused/.exec((await run(["render", file, ...args])).text)?.slice(1).map(Number);
    expect(await drawn("--from", "2s", "--to", "half+2s")).toEqual([2, 0]);
    expect(await drawn("--from", "@1s", "--to", "4s")).toEqual([1, 1]);
    expect(await drawn("--from", "one.start+2s", "--to", "end")).toEqual([1, 1]);
    expect(await drawn()).toEqual([1, 2]);
    opened.mockClear();
    expect(await drawn("--from", "20f", "--to", "40f")).toEqual([0, 1]);
    expect(opened).not.toHaveBeenCalled();
    expect(await names(outDir())).toEqual(["clock-10-40.mp4", "clock-20-40.mp4", "clock-20-50.mp4", "clock-20-60.mp4", "clock.mp4"]);
  });

  test("--draft of 1080x1920 is 540x960, looks like the video, and has segments of its own", async () => {
    const draft = await run(["render", entry, "--draft"]);
    expect(draft.code, draft.text).toBe(0);
    expect(draft.lines.at(-1)).toBe(join(outDir(), "mini-draft.mp4"));
    expect(draft.lines.at(-2)).toMatch(/^rendered 180 frames \(6 s\) as a draft of 540x960 in .*: 3 segments drawn, 0 reused, encoded by the browser$/);
    const [picture, sound] = streamInfo(tc, draft.lines.at(-1)!);
    expect(picture).toMatchObject({ width: 540, height: 960, nb_read_frames: "180" });
    expect(sound).toMatchObject({ codec_name: "aac" });
    expect((await run(["render", entry, "--draft"])).lines[0]).toBe("nothing to draw: all 3 segments are in the cache");

    const whole = await renderFile(entry, tc);
    expect(whole).toMatchObject({ rendered: 3, reused: 0 });
    /** A frame of the whole, made as small as the draft's. */
    const smaller = (frame: number): Buffer => {
      const large = decode(whole.output, frame);
      const small = Buffer.alloc(540 * 960 * 3);
      for (let i = 0; i < small.length; i++) {
        const [x, y, c] = [Math.floor(i / 3) % 540, Math.floor(i / 3 / 540), i % 3];
        const at = (y * 2 * 1080 + x * 2) * 3 + c;
        small[i] = Math.round((large[at]! + large[at + 3]! + large[at + 3240]! + large[at + 3243]!) / 4);
      }
      return small;
    };
    for (const frame of [0, 45, 90, 179]) expect(difference(decode(draft.lines.at(-1)!, frame), smaller(frame)), `frame ${frame}`).toBeLessThan(3);

    const both = await run(["render", entry, "--draft", "--from", "60f", "--to", "90f", "--raw"]);
    expect(both.code, both.text).toBe(0);
    expect(both.lines.at(-1)).toBe(join(outDir(), "mini-60-90-draft.mp4"));
    expect(streamInfo(tc, both.lines.at(-1)!)[0]).toMatchObject({ width: 540, height: 960, nb_read_frames: "30" });
    expect(difference(decode(both.lines.at(-1)!, 15), decode(draft.lines.at(-1)!, 75))).toBeLessThan(3);
  });

  test("an empty part, and one outside of the piece, is X104, and a time that is none is said to be; no browser is opened for either", async () => {
    const file = await script("clock.vs", clock(3));
    const cases: [string[], RegExp][] = [
      [["--from", "2s", "--to", "1s"], /^X104 nothing to render: the part begins at frame 20 and ends before frame 10, so there is no frame in it$/],
      [["--from", "1s", "--to", "1s"], /^X104 .* no frame in it$/],
      [["--from", "end"], /^X104 .*the part begins at frame 30, and the piece has the frames 0 to 29$/],
      [["--to", "3.1s"], /^X104 .*the part ends before frame 31, and the piece has the frames 0 to 29$/],
      [["--from", "0s-1f"], /^X104 .*begins at frame -1/],
      [["--from", "halff"], /^unknown mark "halff" → did you mean "half"\?/],
      [["--to", "2"], /needs a unit/],
    ];
    for (const [args, said] of cases) {
      const r = await run(["render", file, ...args]);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.lines, args.join(" ")).toEqual([expect.stringMatching(said)]);
    }
    expect((await run(["render", file, "--from"])).lines[0]).toBe('"--from" needs a value');
    expect((await run(["render", file, "--draft=1"])).lines[0]).toBe('"--draft" takes no value');
    expect(opened).not.toHaveBeenCalled();
    expect(await names(outDir())).toEqual([]);
    expect((await run(["explain", "X104"])).lines).toEqual([expect.stringMatching(/^X104 nothing to render\. .{100,}/)]);
  });
});

// ---------------------------------------------------------------------------
// The segments it shares
// ---------------------------------------------------------------------------

describe("the cache", () => {
  /** Exports the project from the editor, by its button, and says how many parts that drew. */
  async function exportInEditor(): Promise<{ drawn: number; state: StatePayload }> {
    const session = await Session.open(entry, tc, { engine: ENGINE_VERSION });
    const server = await startServer({ session, port: 0, ...assetFolders() });
    servers.push(server);
    const { page, close } = await openPage(tc, server.url);
    try {
      await page.locator('[data-vs="export"]').click();
      const panel = page.locator('[data-vs="export-panel"]');
      await page.waitForFunction(() => /^(done|failed|blocked|cancelled)$/.test(document.querySelector<HTMLElement>('[data-vs="export-panel"]')?.dataset.state ?? ""), undefined, { timeout: 60_000 });
      const said = (await panel.textContent()) ?? "";
      expect(await panel.getAttribute("data-state"), said).toBe("done");
      return { drawn: Number(/(\d+) parts? drawn/.exec(said)?.[1]), state: (await (await fetch(`${server.url}/api/state`)).json()) as StatePayload };
    } finally {
      await close();
    }
  }

  test("is the editor's too: what either has drawn, the other does not draw again", async () => {
    builtEditor("index.html");
    expect((await exportInEditor()).drawn).toBe(3);
    const before = await written();
    opened.mockClear();
    const render = await renderFile(entry, tc);
    expect(render).toMatchObject({ rendered: 0, reused: 3, frames: 180 });
    expect(opened).not.toHaveBeenCalled();
    expect(await written()).toEqual(before);

    // The other way round, and only for what has changed: the dot of the third scene.
    await writeFile(entry, (await readFile(entry, "utf8")).replace(/(#dot\r?\n\s*fill )ink/, "$1signal"));
    expect(await renderFile(entry, tc)).toMatchObject({ rendered: 1, reused: 2 });
    const again = await exportInEditor();
    expect(again.drawn).toBe(0);
    expect(again.state.segments.map((s) => s.cached)).toEqual([true, true, true]);
    for (const [name, at] of before) expect((await written()).get(name), name).toBe(at);
  });

  test("a segment that is damaged is found when they are joined, and drawn again", async () => {
    const small = await script("small.vs", SMALL);
    await renderFile(small, tc);
    const session = await Session.open(small, tc, { engine: ENGINE_VERSION });
    const [, second] = session.state().segments;
    const file = segmentFile(session.cacheDir, second!.hash);
    await writeFile(file, (await readFile(file)).subarray(0, 700));
    expect(await renderFile(small, tc)).toMatchObject({ rendered: 1, reused: 1, frames: 120 });
    expect(Number(streamInfo(tc, file)[0]!.nb_read_frames)).toBe(60);
  });

  test("another bitrate is another set of segments", async () => {
    const small = await script("small.vs", SMALL);
    await renderFile(small, tc);
    expect(await renderFile(small, tc, { bitrate: 2_000_000 })).toMatchObject({ rendered: 2, reused: 0 });
    expect(await renderFile(small, tc, { bitrate: 2_000_000 })).toMatchObject({ rendered: 0, reused: 2 });
    expect(await names(segmentsDir())).toHaveLength(4);
  });

  test("works beside vs serve on the same project, and beside another render", async () => {
    const stop = new AbortController();
    const said: string[] = [];
    const serving = main(["serve", entry, "--port", "0"], (line) => said.push(line), { signal: stop.signal });
    try {
      await vi.waitFor(() => expect(said[0]).toMatch(/http/), { timeout: 20_000 });
      const url = /http:\/\/\S+/.exec(said[0]!)![0];
      const both = await Promise.all([renderFile(entry, tc), renderFile(entry, tc)]);
      for (const one of both) expect(one).toMatchObject({ frames: 180, seconds: 6, output: join(outDir(), "mini.mp4") });
      expect(Number(streamInfo(tc, both[0].output)[0]!.nb_read_frames)).toBe(180);
      // Each segment is there once, whole, and the server that was open all along sees it.
      const state = (await (await fetch(`${url}/api/state`)).json()) as StatePayload;
      expect(state.segments.map((s) => s.cached)).toEqual([true, true, true]);
      expect(await names(segmentsDir())).toEqual(state.segments.map((s) => `${s.hash}.mp4`).sort());
      for (const name of await names(segmentsDir())) expect(Number(streamInfo(tc, join(segmentsDir(), name))[0]!.nb_read_frames), name).toBe(60);
      expect(await parts()).toEqual([]);
    } finally {
      stop.abort();
      expect(await serving).toBe(0);
    }
  });
});

// ---------------------------------------------------------------------------
// Where the file goes
// ---------------------------------------------------------------------------

describe("the output", () => {
  test("goes where -o says: a path from the working directory, or anywhere in full, with its folders made", async () => {
    const small = await script("small.vs", SMALL);
    const elsewhere = await mkdtemp(join(tmpdir(), "vs-out-"));
    made.push(elsewhere);
    const full = join(elsewhere, "a folder of ünï", "deep", "the film.mp4");
    const r = await run(["render", small, "-o", full]);
    expect(r.code).toBe(0);
    expect(r.lines.at(-1)).toBe(full);
    expect(Number(streamInfo(tc, full)[0]!.nb_read_frames)).toBe(120);
    expect(await names(join(elsewhere, "a folder of ünï", "deep"))).toEqual(["the film.mp4"]);
    // The segments stay with the project, and the usual output is not made as well.
    expect(await names(segmentsDir())).toHaveLength(2);
    expect(await names(outDir())).toEqual([]);

    const from = process.cwd();
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(elsewhere);
    try {
      expect((await run(["render", small, "--out", "here/film.MP4"])).lines.at(-1)).toBe(join(elsewhere, "here", "film.MP4"));
    } finally {
      cwd.mockRestore();
    }
    expect(process.cwd()).toBe(from);
    expect(existsSync(join(elsewhere, "here", "film.MP4"))).toBe(true);
  });

  test("a place that cannot be written is said before anything is drawn, and is left as it is", async () => {
    const small = await script("small.vs", SMALL);
    const folder = join(dir, "films.mp4");
    await mkdir(folder);
    await writeFile(join(folder, "mine.txt"), "mine");
    const file = join(dir, "a file");
    await writeFile(file, "mine");
    const locked = join(dir, "locked.mp4");
    await writeFile(locked, "mine");
    await chmod(locked, 0o444);
    for (const [out, why] of [
      [folder, /it is a folder/], [join(file, "film.mp4"), /a file is where a folder has to be/], [locked, /read-only/],
      [dir, /has to end in \.mp4/], [join(dir, "film.mov"), /has to end in \.mp4/], [join(dir, "film"), /has to end in \.mp4/],
    ] as const) {
      const r = await run(["render", small, "-o", out]);
      expect(r.code, out).toBe(2);
      expect(r.lines, out).toHaveLength(1);
      expect(r.lines[0], out).toMatch(/^X003 cannot write "/);
      expect(r.lines[0], out).toContain(`"${relative(dir, out) === "" ? dir : relative(dir, out).replaceAll("\\", "/")}"`);
      expect(r.lines[0], out).toMatch(why);
    }
    expect(opened).not.toHaveBeenCalled();
    expect(await names(segmentsDir())).toEqual([]);
    expect(await names(folder)).toEqual(["mine.txt"]);
    expect(await readFile(file, "utf8")).toBe("mine");
    expect(await readFile(locked, "utf8")).toBe("mine");
    await chmod(locked, 0o666);
  });

  test.skipIf(!windows)("a file that is open in a player stays, with words that say what to do; then only the joining is left", async () => {
    const small = await script("small.vs", SMALL);
    const first = await renderFile(small, tc);
    const before = await stat(first.output);
    const letGo = await hold(first.output);
    try {
      await writeFile(small, SMALL.replace("#204060", "#602040"));
      const r = await run(["render", small]);
      expect(r.code).toBe(2);
      expect(r.lines.at(-1)).toMatch(/^X003 cannot write ".*small\.mp4": .*open in another program/);
      expect((await stat(first.output)).mtimeMs).toBe(before.mtimeMs);
      expect(await parts()).toEqual([]);
    } finally {
      await letGo();
    }
    // What was drawn has been kept.
    expect(await renderFile(small, tc)).toMatchObject({ rendered: 0, reused: 2 });
    expect((await stat(first.output)).mtimeMs).toBeGreaterThan(before.mtimeMs);
  });
});

// ---------------------------------------------------------------------------
// The command
// ---------------------------------------------------------------------------

describe("vs render", () => {
  test("says what it does in a few plain lines, and the path of the file last, alone", async () => {
    const first = await run(["render", entry]);
    expect(first.code, first.text).toBe(0);
    if (process.env.VS_REPORT) console.log(first.text);
    expect(first.lines.at(-1)).toBe(join(outDir(), "mini.mp4"));
    expect(first.lines.length).toBeLessThanOrEqual(12);
    for (const line of first.lines) expect(line).not.toMatch(/[\r\n\u001b]/);
    // What is drawn, on which GPU; then how much of it, and how long it took.
    expect(first.lines[0]).toMatch(/^drawing 3 of 3 segments \(180 frames\) on .{6,}/);
    expect(first.lines.at(-2)).toMatch(/^rendered 180 frames \(6 s\) in \d+(\.\d+)? s: 3 segments drawn, 0 reused, encoded by the browser$/);

    const second = await run(["render", entry]);
    expect(second.code).toBe(0);
    expect(second.lines).toEqual([
      "nothing to draw: all 3 segments are in the cache",
      expect.stringMatching(/^rendered 180 frames \(6 s\) in \d+(\.\d+)? s: 0 segments drawn, 3 reused$/),
      join(outDir(), "mini.mp4"),
    ]);
  });

  test("--raw has FFmpeg encode, and says with what", async () => {
    const small = await script("small.vs", SMALL);
    const r = await run(["render", small, "--raw"]);
    expect(r.code, r.text).toBe(0);
    expect(r.lines.at(-2)).toMatch(/: 2 segments drawn, 0 reused, encoded by FFmpeg \((h264_qsv|libx264)\)$/);
    expect(r.lines.at(-1)).toBe(join(outDir(), "small.mp4"));
  });

  test("warnings are printed first, since what they are about is in the picture", async () => {
    const file = await script("gone.vs", 'project "gone" 64x64 @30\nimage badge = "media/nope.png"\nscene a for 1s:\n  image badge:\n    size 30px 30px\n');
    const r = await run(["render", file]);
    expect(r.code).toBe(0);
    expect(r.lines[0]).toMatch(/^W405 gone\.vs:2:/);
    expect(r.lines.at(-1)).toBe(join(outDir(), "gone.mp4"));
  });

  test("an empty project is told so, with 1, and no browser is opened", async () => {
    const empty = await script("empty.vs", 'project "empty" 1080x1920 @30\n');
    for (const args of [["render", empty], ["render", empty, "--raw"]]) {
      const r = await run(args);
      expect(r.code).toBe(1);
      // The compiler's own warning, and what came of it.
      expect(r.lines).toEqual([expect.stringMatching(/^W404 empty\.vs:1:1 /), expect.stringMatching(/^X103 nothing to export: .*no scenes/)]);
    }
    expect(opened).not.toHaveBeenCalled();
    expect(await names(outDir())).toEqual([]);
    expect((await errorOf(renderFile(empty, tc))).code).toBe("X103");
  });

  test("a wrong command line is a usage error", async () => {
    for (const args of [[], [entry, entry], [entry, "--browser"], [entry, "--browser", "safari"], [entry, "--headed=yes"], [entry, "--raw=1"], [entry, "--port", "1"], [entry, "-o"], [entry, "--no-watch"]]) {
      const r = await run(["render", ...args]);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.text, args.join(" ")).toMatch(/^usage: vs /m);
    }
    expect((await run(["render", entry, "--browser", "safari"])).lines[0]).toBe('"--browser" takes msedge or chrome, not "safari"');
    expect((await run(["board", entry, "--raw"])).lines[0]).toBe('"--raw" is not an option of "vs board"');
    expect((await run(["board", entry, "--allow-software"])).lines[0]).toBe('"--allow-software" is not an option of "vs board"');
    const missing = await run(["render", join(dir, "nope.vs")]);
    expect(missing.code).toBe(2);
    expect(missing.lines[0]).toMatch(/^X002 /);
    expect(opened).not.toHaveBeenCalled();
  });

  test("help names the command and its exit codes, and every code it can end with is explained", async () => {
    const { text } = await run(["--help"]);
    expect(text).toContain("vs render FILE [-o OUT] [--from TIME] [--to TIME] [--draft] [--headed] [--allow-software] [--browser NAME] [--raw]");
    expect(text).toMatch(/exit codes: 0 .*1 .*2 .*3 .*(browser|GPU)/);
    for (const code of ["X003", "X101", "X103", "X104", "X201", "X202", "X203", "X204", "X205", "X206"]) {
      const r = await run(["explain", code]);
      expect(r.code, code).toBe(0);
      expect(r.lines, code).toHaveLength(1);
      expect(r.lines[0], code).toMatch(new RegExp(`^${code} \\w.{100,}`));
    }
    expect((await run(["explain", "X201"])).text).toContain("--allow-software");
  });
});

// ---------------------------------------------------------------------------
// When it goes wrong
// ---------------------------------------------------------------------------

describe("when the browser's encoder cannot", () => {
  /** A size this browser has no encoder for, and FFmpeg has. */
  const TINY = 'project "tiny" 8x8 @30\nbg #ff5b2e\nscene a for 3s\n';

  test("FFmpeg encodes instead, and that is said, with the reason", async () => {
    const tiny = await script("tiny.vs", TINY);
    const r = await run(["render", tiny]);
    expect(r.code, r.text).toBe(0);
    const why = r.lines.findIndex((line) => /cannot encode a video of 8x8/.test(line));
    expect(why, r.text).toBeGreaterThanOrEqual(0);
    expect(r.lines[why]).toMatch(/FFmpeg/);
    // Said before anything was drawn, and nothing was.
    expect(r.lines[why + 1]).toMatch(/^drawing 2 of 2 segments/);
    expect(why).toBe(0);
    expect(r.lines.at(-2)).toMatch(/2 segments drawn, 0 reused, encoded by FFmpeg/);
    const [picture] = streamInfo(tc, join(outDir(), "tiny.mp4"));
    expect(picture).toMatchObject({ width: 8, height: 8, nb_read_frames: "90" });
  });

  test("a caller who asked for the browser's encoder gets the error and no other file", async () => {
    const error = await errorOf(renderFile(await script("tiny.vs", TINY), tc, { mode: "encode" }));
    expect(error.code).toBe("X204");
    expect(error.message).toMatch(/cannot encode a video of 8x8/);
    expect(await names(segmentsDir())).toEqual([]);
  });

  test("one that breaks down half way is replaced too; a failure of another kind is not", async () => {
    const small = await script("small.vs", SMALL);
    /** Fails in the mode "encode" with this failure, and in the mode "raw" with another. */
    const page = (failure: string) => `
      const raw = new URLSearchParams(location.search).get("mode") === "raw";
      window.vsRender = { gpu: null, fraction: 0, failure: raw ? { code: null, encoder: false, message: "raw was asked for" } : ${failure} };
      document.title = "vs:error it went wrong";`;
    const told: RenderProgress[] = [];
    const broke = await errorOf(renderFile(small, tc, { editorDir: await stubEditor(page('{ code: null, encoder: true, message: "the encoder broke down" }')), onProgress: (p) => told.push(p) }));
    expect(broke.message).toMatch(/raw was asked for/);
    expect(told).toContainEqual({ phase: "fallback", reason: "the encoder broke down" });
    expect(opened).toHaveBeenCalledTimes(2);

    opened.mockClear();
    const other = await errorOf(renderFile(small, tc, { editorDir: await stubEditor(page('{ code: null, encoder: false, message: "the picture has changed" }')) }));
    expect(other.code).toBe("X204");
    expect(other.message).toMatch(/the picture has changed/);
    expect(opened).toHaveBeenCalledTimes(1);
  });

  test("a size no H.264 video can have is an error of the script, and no browser is asked", async () => {
    const odd = await script("odd.vs", 'project "odd" 541x301 @30\nscene a for 1s:\n  rect 100 100\n');
    for (const options of [[], ["--raw"]]) {
      expect(await run(["render", odd, ...options])).toMatchObject({ code: 1, lines: [expect.stringMatching(/^E209 odd\.vs:1:15 each side of the frame .*even/)] });
    }
    expect(opened).not.toHaveBeenCalled();
    expect(await names(segmentsDir())).toEqual([]);
  });

  test("a picture the browser cannot decode is the piece's fault: X206, exit 1, and no second try", async () => {
    // Its size can be read and most of its lines are gone, which only decoding it shows.
    const whole = join(dir, "whole.jpg");
    expect(spawnSync(tc.ffmpeg, ["-v", "error", "-f", "lavfi", "-i", "testsrc2=size=320x240:rate=1", "-frames:v", "1", whole], { windowsHide: true }).status).toBe(0);
    const bytes = await readFile(whole);
    await writeFile(join(dir, "cut.jpg"), bytes.subarray(0, bytes.length >> 1));
    const file = await script("cut.vs", 'project "cut" 64x64 @30\nimage pic = "cut.jpg"\nscene a for 1s:\n  image pic\n');
    expect(await run(["check", file])).toMatchObject({ code: 0, lines: [] });
    const r = await run(["render", file]);
    expect(r.lines.at(-1)).toMatch(/^X206 the piece cannot be rendered: The image cut\.jpg cannot be decoded by this browser\. /);
    expect(r.code).toBe(1);
    expect(opened).toHaveBeenCalledTimes(1);
  });
});

describe("when the page or the browser fails", () => {
  /** Renders with a page of the test's own over an output that is there, and says how it ended and what it left. */
  async function failing(code: string, options: { stallMs?: number } = {}): Promise<{ error: VsError; processes: number[] }> {
    const small = await script("small.vs", SMALL);
    await mkdir(outDir(), { recursive: true });
    await writeFile(join(outDir(), "small.mp4"), "the last good one");
    const argument = mark();
    const error = await errorOf(renderFile(small, tc, { editorDir: await stubEditor(code), extraArgs: [argument], ...options }));
    expect(await names(outDir())).toEqual(["small.mp4"]);
    expect(await readFile(join(outDir(), "small.mp4"), "utf8")).toBe("the last good one");
    expect(await names(segmentsDir())).toEqual([]);
    return { error, processes: await processesWith(argument) };
  }

  test("what it says is the error; the old file stays, and no process or port is left", async () => {
    const { error, processes } = await failing(`
      document.title = "vs:running";
      setTimeout(() => (document.title = "vs:error the lens is cracked at " + location.origin), 50);`);
    expect(error.code).toBe("X204");
    expect(error.message).toContain("the video could not be rendered: the lens is cracked");
    const address = /http:\/\/127\.0\.0\.1:\d+/.exec(error.message);
    await expect(fetch(`${address![0]}/api/state`)).rejects.toThrow();
    expect(processes).toEqual([]);
  });

  test("a code the server gave is kept, and is not wrapped in another", async () => {
    const { error } = await failing(`
      window.vsRender = { gpu: null, fraction: 0, failure: { code: "X003", encoder: false, message: "X003 cannot write the cache: the disk is full" } };
      document.title = "vs:error X003 cannot write the cache: the disk is full";`);
    expect(error.code).toBe("X003");
    expect(error.message).toBe("X003 cannot write the cache: the disk is full");
  });

  test("one that gets nowhere is given up on, but not one that moves, however slowly", async () => {
    const { error, processes } = await failing(`window.vsRender = { gpu: null, fraction: 0, failure: null }; document.title = "vs:running";`, { stallMs: 1500 });
    expect(error.code).toBe("X204");
    expect(error.message).toMatch(/1\.5 seconds/);
    expect(processes).toEqual([]);
    const slow = await failing(`
      window.vsRender = { gpu: null, fraction: 0, failure: null };
      document.title = "vs:running";
      const timer = setInterval(() => {
        window.vsRender.fraction += 0.1;
        if (window.vsRender.fraction > 0.75) { clearInterval(timer); document.title = "vs:error it was slow and it got there"; }
      }, 500);`, { stallMs: 1500 });
    expect(slow.error.message).toMatch(/it got there/);
  });

  test("a page that is done and has drawn nothing has not rendered anything, and is not asked for ever", async () => {
    const { error } = await failing(`window.vsRender = { gpu: null, fraction: 1, failure: null }; document.title = "vs:done";`);
    expect(error.code).toBe("X101");
    expect(opened.mock.calls.length).toBeLessThanOrEqual(3);
  });

  test("a browser that dies while it draws is X203 and exit 3, and is not waited for", async () => {
    const long = await script("long.vs", LONG);
    const argument = mark();
    const killed: number[] = [];
    const error = await errorOf(renderFile(long, tc, {
      extraArgs: [argument],
      onProgress: (p) => {
        if (p.phase !== "drawing" || killed.length > 0) return;
        killed.push(0);
        void processesWith(argument).then((ids) => {
          for (const id of ids) {
            try {
              process.kill(id);
              killed.push(id);
            } catch {
              // Gone with the one before it.
            }
          }
        });
      },
    }));
    expect(killed.length).toBeGreaterThan(1);
    expect(error.code).toBe("X203");
    // Killed one after another, they are gone when Windows has got round to it, and one may have started another meanwhile, which ends by itself.
    await expect.poll(() => processesWith(argument), { timeout: 20_000, interval: 500 }).toEqual([]);
    expect(await parts()).toEqual([]);
  });

  test("a machine that cannot draw at all is told so with 3, whatever is allowed", async () => {
    const small = await script("small.vs", SMALL);
    const error = await errorOf(renderFile(small, tc, { extraArgs: ["--disable-gpu", "--disable-software-rasterizer", "--disable-3d-apis"], allowSoftware: true }));
    expect(error.code).toBe("X201");
    expect(error.message).toMatch(/WebGL2/);
    expect(error.message).not.toMatch(/--allow-software/);
  });

  test("an editor that was not built is said before a browser is opened", async () => {
    const error = await errorOf(renderFile(entry, tc, { editorDir: join(dir, "nothing") }));
    expect(error.code).toBe("X204");
    expect(error.message).toMatch(/not built/);
    expect(opened).not.toHaveBeenCalled();
  });

  test("an FFmpeg that is nowhere is the toolchain's fault: X001, however late it is noticed", async () => {
    // Noticed when the GPU's encoder is tried, or, where there is none to try, by the first frame: then it has come
    // back from the server by way of the page, and still has its own code.
    // So is one that is there and is no program, as an install that was cut off leaves it.
    await writeFile(join(dir, "half-ffmpeg.exe"), "MZ, and no more");
    for (const name of ["no-ffmpeg.exe", "half-ffmpeg.exe"]) {
      for (const encoders of [{ h264_qsv: true, libx264: true }, { libx264: true }] as Toolchain["encoders"][]) {
        const bare = { ...tc, encoders, ffmpeg: join(dir, name) };
        const error = await errorOf(renderFile(await script("mid.vs", SMALL.replace("64x64", "640x360")), bare, { mode: "raw" }));
        expect(error.message, name).toMatch(/^X001 toolchain missing: .*ffmpeg cannot be started/);
        expect(error.message, name).not.toContain(dir);
      }
    }
    expect(opened).toHaveBeenCalledTimes(2);
    expect(await names(segmentsDir())).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// When it is stopped
// ---------------------------------------------------------------------------

describe("Ctrl+C", () => {
  for (const mode of ["encode", "raw"] as const) {
    test(`stops the browser, the server and FFmpeg, and keeps the segments that were stored (${mode})`, async () => {
      const long = await script("long.vs", LONG);
      const argument = mark();
      const stop = new AbortController();
      const told: RenderProgress[] = [];
      const began = renderFile(long, tc, { mode, extraArgs: [argument], signal: stop.signal, onProgress: (p) => told.push(p) }).then(() => null, (e: unknown) => e);
      await vi.waitFor(async () => expect((await names(segmentsDir())).filter((name) => name.endsWith(".mp4")).length).toBeGreaterThanOrEqual(2), { timeout: 60_000, interval: 20 });
      const url = opened.mock.calls[0]![1];
      const at = performance.now();
      stop.abort();
      const error = (await began) as Error;
      const took = performance.now() - at;
      expect(error.name).toBe("AbortError");
      expect(took).toBeLessThan(5000);
      if (process.env.VS_REPORT) console.log(`${mode}: stopped in ${took.toFixed(0)} ms`);

      expect(spawned.filter(({ child }) => isRunning(child))).toEqual([]);
      expect(await processesWith(argument)).toEqual([]);
      await expect(fetch(url)).rejects.toThrow();
      expect(await parts()).toEqual([]);
      const kept = await names(segmentsDir());
      expect(kept.length).toBeGreaterThanOrEqual(2);
      expect(kept.length).toBeLessThan(60);
      for (const name of kept) expect(Number(streamInfo(tc, join(segmentsDir(), name))[0]!.nb_read_frames), name).toBe(60);
      expect(await names(outDir())).toEqual([]);
      expect(told.filter((p) => p.phase === "fallback")).toEqual([]);
    });
  }

  test("before it began, while the browser starts, and while the file is joined", async () => {
    const small = await script("small.vs", SMALL);
    const early = new AbortController();
    early.abort();
    expect(await renderFile(small, tc, { signal: early.signal }).catch((e: Error) => e.name)).toBe("AbortError");
    expect(opened).not.toHaveBeenCalled();

    const argument = mark();
    const starting = new AbortController();
    const render = renderFile(small, tc, { signal: starting.signal, extraArgs: [argument] }).catch((e: Error) => e.name);
    await vi.waitFor(() => expect(opened).toHaveBeenCalled(), { timeout: 20_000, interval: 5 });
    starting.abort();
    expect(await render).toBe("AbortError");
    expect(await processesWith(argument)).toEqual([]);

    await renderFile(small, tc);
    await rm(join(outDir(), "small.mp4"));
    const joining = new AbortController();
    const last = renderFile(small, tc, { signal: joining.signal, onProgress: (p) => p.phase === "joining" && joining.abort() }).catch((e: Error) => e.name);
    expect(await last).toBe("AbortError");
    expect(await names(outDir())).toEqual([]);
    expect(await parts()).toEqual([]);
  });

  test("on the command line it is said, with how to go on, and is no success", async () => {
    const long = await script("long.vs", LONG);
    const stop = new AbortController();
    const running = run(["render", long], stop.signal);
    await vi.waitFor(async () => expect((await names(segmentsDir())).filter((name) => name.endsWith(".mp4")).length).toBeGreaterThanOrEqual(1), { timeout: 60_000, interval: 20 });
    stop.abort();
    const r = await running;
    expect(r.code).toBe(2);
    expect(r.lines.at(-1)).toMatch(/^stopped: .*kept/);
  });
});

// ---------------------------------------------------------------------------
// Other websites, and the page itself
// ---------------------------------------------------------------------------

test("the page does nothing on a server that was not started for a render: any site can open its address", async () => {
  const session = await Session.open(entry, tc, { engine: ENGINE_VERSION });
  const server = await startServer({ session, port: 0, watch: false, ...assetFolders() });
  servers.push(server);
  for (const query of ["?auto=1&mode=encode", "?auto=1&mode=raw", ""]) {
    const { page, close } = await openPage(tc, `${server.url}/export.html${query}`);
    try {
      if (query === "") {
        await page.waitForFunction(() => (document.body.textContent ?? "").includes("vs render"), undefined, { timeout: 20_000 });
        expect(await page.title()).not.toMatch(/^vs:/);
      } else {
        await page.waitForFunction(() => /^vs:(done|error)/.test(document.title), undefined, { timeout: 20_000 });
        expect(await page.title()).toMatch(/^vs:error .*vs render/);
      }
    } finally {
      await close();
    }
  }
  expect(await names(segmentsDir())).toEqual([]);
  expect(await names(outDir())).toEqual([]);
});

// ---------------------------------------------------------------------------
// Memory
// ---------------------------------------------------------------------------

test("a raw render holds a few frames at a time, however many there are", async () => {
  // 300 frames of 1080x1920 are 930 MB on their way through this process.
  const heavy = await script("heavy.vs", 'project "heavy" 1080x1920 @60\nbg #204060\nscene a for 5s:\n  rect 300 300:\n    fill white\n    pos 20% 50% -> 80% 50% ease linear\n');
  const held = () => process.memoryUsage().arrayBuffers / 1e6;
  const base = held();
  let most = 0;
  let resident = 0;
  const timer = setInterval(() => {
    most = Math.max(most, held() - base);
    resident = Math.max(resident, process.memoryUsage().rss / 1e6);
  }, 10);
  const began = performance.now();
  let made: RenderResult;
  try {
    made = await renderFile(heavy, tc, { mode: "raw" });
  } finally {
    clearInterval(timer);
  }
  if (process.env.VS_REPORT) console.log(`raw: ${(made.frames / ((performance.now() - began) / 1000)).toFixed(0)} frames a second; at most ${most.toFixed(0)} MB of buffers, ${resident.toFixed(0)} MB resident`);
  expect(made).toMatchObject({ frames: 300, rendered: 3 });
  // What is waiting for the garbage collector is in it too: 80 to 95 MB were seen, for 300 frames as for 2400.
  expect(most).toBeLessThan(250);
});

test("the package exports the render", () => {
  expect(api.renderFile).toBe(renderFile);
});
