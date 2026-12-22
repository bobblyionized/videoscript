import { rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
// Types only from the engine: its code runs in the page, never in the test process.
import type { Player, Quality } from "@videoscript/engine";
import { compile, frameRecipe, type FrameRecipe, type SourceMeta, type Timeline } from "@videoscript/lang";
// By file, not by package: the package's index also loads the server and the command line, which nothing here needs.
import { Session } from "../../packages/media/src/session.js";
import { findToolchain } from "../../packages/media/src/toolchain.js";
import { tempProject } from "../helpers/project.js";
import { count, fonts, openHarness, type GpuInfo, type ImageSize, type PackedPicture, type Picture } from "./helpers.js";

// The player: a `Player` in the page, the engine's Worker behind it, on the fixture project
// (tests/fixtures/mini.vs: three 2-second scenes at 30 fps, 1080x1920, with music).
//
// The fixture is compiled here, in the test process, by a real `Session`, so its sources carry
// the IDs the real server would serve them under. The harness server knows no project: each
// source is named to it (PUT /media/source/ID) before a page asks for it.
//
// What the player's canvas shows is compared, in the page, with the same recipe drawn by a
// renderer of the page's own (`vsCompare` in packages/engine/harness/player.ts): the two must
// agree at the same quality, pixel for pixel but for the last bit of a letter's edge (see
// SAME_PICTURE). A playing frame is drawn sharp at half size and a paused one blurred at full
// size, so the two never agree with each other.

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** The fixture's format. */
const W = 1080;
const H = 1920;
const FPS = 30;
const FRAMES = 180;
const FULL: ImageSize = { width: W, height: H };
const HALF: ImageSize = { width: W / 2, height: H / 2 };

/**
 * How many frames the playhead may be from where the time says it is, when both are read at
 * some moment: the playhead is a whole frame (up to one behind the time), it was last moved at
 * the animation frame before (half a frame at 60 Hz), and one more for a late animation frame.
 */
const LAG = 2.5;

/**
 * How far the Player's picture may be from the page's own and still be the same picture.
 *
 * Everything but text is the same to the last bit. Text is not, and not because of the Player:
 * Edge rasterizes a 2D canvas's letters on the GPU, from a glyph cache that all canvases of
 * the browser share, and what that cache holds changes from one moment to the next. The same
 * text drawn twice, some seconds apart, can come out one level (of 255) lighter or darker
 * along the edge of a letter; drawn in a page and in its Worker, it sometimes does. Measured
 * here: one edge of one letter, 325 pixels of two million, one level. So a pixel may be off by
 * two levels at most, and one pixel in two hundred may be off at all. Any real fault (another
 * frame, another quality, a layer missing or misplaced) is off by tens of levels.
 */
const SAME_PICTURE = { levels: 2, share: 0.005 };

/** Source IDs that are no file's hash. Each belongs to one test, which says whether the server knows it. */
const UNKNOWN_IMAGE = "00000000000000a1";
const LATE_IMAGE = "00000000000000a2";
const UNKNOWN_MUSIC = "00000000000000a3";

/** The placeholder for an image that is missing: a pale box, outlined and crossed in red. */
const isPale = (r: number, g: number, b: number) => r === 243 && g === 236 && b === 234;

interface MountOptions {
  mediaBase?: string;
  fontsBase?: string;
  workerUrl?: string;
  holdAudio?: boolean;
  latency?: number;
  sameCanvas?: boolean;
}

/** What the Player emitted: the data is whatever the event carries. */
interface LogEntry {
  event: "frame" | "state" | "error";
  data: { frame?: number; ms?: number; playing?: boolean; message?: string };
  at: number;
}

interface Comparison {
  width: number;
  height: number;
  referenceWidth: number;
  referenceHeight: number;
  differing: number;
  worst: number;
  where: [number, number, number, number] | null;
  waitedMs: number;
}

interface AudioStart {
  when: number;
  offset: number;
  duration: number;
  at: number;
}

declare global {
  interface Window {
    vsMount(options?: MountOptions): void;
    vsPlayer: Player;
    vsLog: LogEntry[];
    vsCanvas(): ImageSize;
    vsSnapshot(): PackedPicture;
    vsCompare(recipe: FrameRecipe, quality?: "play" | "final" | Partial<Quality>, waitMs?: number, allow?: { levels: number; share: number }): Promise<Comparison>;
    vsReferenceInfo(): GpuInfo;
    vsAudio: AudioContext[];
    vsStarts: AudioStart[];
    vsGains: GainNode[];
    vsLatency: number | null;
  }
}

/** The fixture, compiled; the same without its music; and its text, for the tests that change it. */
let fixture: Timeline;
let silent: Timeline;
let text: string;
/** What the session found out about each file the fixture names, by the path as written. */
let metas: Record<string, SourceMeta>;
let stillId: string;
let musicId: string;
let projectDir: string;
let server: string;

/** Compiles a variant of the fixture's text with the fixture's files, or with those of `sources`. */
function compiled(source: string, sources: Record<string, SourceMeta | null> = metas): Timeline {
  const result = compile({ file: "mini.vs", text: source, sources, fonts });
  if (!result.timeline) throw new Error(`the variant does not compile:\n${result.diagnostics.map((d) => `${d.code} ${d.message}`).join("\n")}`);
  return result.timeline;
}

/** A timeline with one source ID swapped for another, wherever it stands. */
function withId(tl: Timeline, from: string, to: string): Timeline {
  return JSON.parse(JSON.stringify(tl).replaceAll(`"${from}"`, `"${to}"`)) as Timeline;
}

/** Tells the harness server which file of tests/media a source ID stands for. */
async function name(id: string, file: string): Promise<void> {
  const response = await fetch(`${server}/media/source/${id}`, { method: "PUT", body: file });
  if (response.status !== 204) throw new Error(`the harness server did not take ${id} = ${file}: HTTP ${response.status}`);
}

/** Makes the harness server forget a source ID. */
async function forget(id: string): Promise<void> {
  const response = await fetch(`${server}/media/source/${id}`, { method: "DELETE" });
  if (response.status !== 204) throw new Error(`the harness server did not forget ${id}: HTTP ${response.status}`);
}

/** Mounts a Player in the page and waits until it is ready. */
function mount(page: Page, options: MountOptions = {}): Promise<GpuInfo> {
  return page.evaluate(async (o) => {
    window.vsMount(o);
    return window.vsPlayer.ready();
  }, options);
}

/** Hands the Player a timeline. */
const show = (page: Page, tl: Timeline) => page.evaluate((t) => window.vsPlayer.setTimeline(t), tl);

const seek = (page: Page, frame: number) => page.evaluate((f) => window.vsPlayer.seek(f), frame);

const playhead = (page: Page) => page.evaluate(() => ({ frame: window.vsPlayer.frame, playing: window.vsPlayer.playing }));

const canvasSize = (page: Page) => page.evaluate(() => window.vsCanvas());

/** The events of one kind the Player has emitted. */
const events = (page: Page, event: LogEntry["event"]) => page.evaluate((e) => window.vsLog.filter((entry) => entry.event === e), event);

/** How many events the Player has emitted so far: a mark to wait from. */
const mark = (page: Page) => page.evaluate(() => window.vsLog.length);

/** Waits until the Player says it drew `frame`, looking only at events after the first `from`. */
async function drawn(page: Page, frame: number, from = 0): Promise<void> {
  await page.waitForFunction(
    ([f, n]) => window.vsLog.slice(n).some((entry) => entry.event === "frame" && entry.data.frame === f),
    [frame, from] as const,
  );
}

/**
 * How the Player's canvas compares with a frame of a timeline drawn in the page at a quality, once the two
 * agree to the last bit or `waitMs` have passed. With `allow`, agreeing within it is enough to stop waiting.
 */
function compare(
  page: Page, tl: Timeline, frame: number, quality: "play" | "final" | Partial<Quality> = "final", waitMs?: number, allow?: { levels: number; share: number },
): Promise<Comparison> {
  return page.evaluate(([r, q, ms, a]) => window.vsCompare(r, q, ms, a), [frameRecipe(tl, frame), quality, waitMs, allow] as const);
}

/** The Player's canvas shows that frame of that timeline at that quality: the size, and every pixel within SAME_PICTURE. */
async function expectShows(page: Page, tl: Timeline, frame: number, quality: "play" | "final" | Partial<Quality> = "final"): Promise<void> {
  const found = await compare(page, tl, frame, quality, undefined, SAME_PICTURE);
  expect({ width: found.width, height: found.height }, `the canvas, showing frame ${frame}`).toEqual({ width: found.referenceWidth, height: found.referenceHeight });
  const where = found.where ? ` inside (${found.where[0]}, ${found.where[1]}) to (${found.where[2]}, ${found.where[3]})` : "";
  const what = `frame ${frame}: ${found.differing} pixels differ${where}, by up to ${found.worst} levels, after ${Math.round(found.waitedMs)} ms`;
  if (found.differing > 0) {
    // Said, so that how often the letters' edges come out differently can be seen in a run's output.
    console.log(`[player] ${what}`);
    test.info().annotations.push({ type: "not to the last bit", description: what });
  }
  expect(found.differing, what).toBeLessThanOrEqual(SAME_PICTURE.share * found.width * found.height);
  expect(found.differing === 0 ? 0 : found.worst, what).toBeLessThanOrEqual(SAME_PICTURE.levels);
}

/** The Player's canvas shows something else than that frame at that quality: far more than letters' edges apart. */
async function expectDiffers(page: Page, tl: Timeline, frame: number, quality: "play" | "final" | Partial<Quality> = "final"): Promise<void> {
  const found = await compare(page, tl, frame, quality, 200);
  expect(found.differing, `frame ${frame}: ${found.differing} pixels differ`).toBeGreaterThan(1000);
  expect(found.worst, `frame ${frame}: the largest difference is ${found.worst} levels`).toBeGreaterThan(40);
}

/** What the Player's canvas shows, in the test process. */
async function snapshot(page: Page): Promise<Picture> {
  const packed = await page.evaluate(() => window.vsSnapshot());
  const bytes = Buffer.from(packed.rgba, "base64");
  if (bytes.length !== packed.width * packed.height * 4) throw new Error(`the page sent ${bytes.length} bytes for a ${packed.width}x${packed.height} picture`);
  return { width: packed.width, height: packed.height, bytes };
}

/** The Player's frame at an animation frame, what is heard of the music at that moment, in seconds into the piece, and the wall clock's time, in seconds. */
interface Heard { frame: number; heard: number; now: number; state: string }

/**
 * Follows the playhead against the music for a while. What is heard is the offset the buffer was
 * last started from and the context's time since, less the time the sound takes to come out.
 */
function followMusic(page: Page, ms: number): Promise<Heard[]> {
  return page.evaluate(async (duration) => {
    const samples: Heard[] = [];
    const until = performance.now() + duration;
    while (performance.now() < until) {
      // After the animation frame's callbacks, the Player's among them: the playhead is as new as it gets.
      await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      const context = window.vsAudio[0]!;
      const start = window.vsStarts.at(-1)!;
      samples.push({ frame: window.vsPlayer.frame, heard: start.offset + (context.currentTime - (context.outputLatency || 0) - start.when), now: performance.now() / 1000, state: context.state });
    }
    return samples;
  }, ms);
}

/**
 * The samples around which the sound ran on evenly, for a third of a second before and after. On
 * a busy machine it does not always: the browser runs out of sound, and the context's clock
 * stands still for a while. The picture goes on then, and the two find each other again.
 */
function evenly(samples: Heard[]): Heard[] {
  return samples.filter((a) => samples.every((b) => Math.abs(a.now - b.now) > 0.33 || Math.abs(a.heard - b.heard - (a.now - b.now)) < 0.035));
}

/**
 * What is seen belongs to what is heard, within two frames, for as long as it is asked. `from` is
 * the frame playback began on: the picture holds it until the first sound is out, so what is
 * heard cannot be before it.
 */
async function expectInStep(page: Page, ms: number, from = 0): Promise<Heard[]> {
  let samples = await followMusic(page, ms);
  for (let again = 0; again < 5 && evenly(samples).length < samples.length / 2; again++) samples = await followMusic(page, Math.max(ms, 700));
  const even = evenly(samples);
  expect(even.length, "the browser never had sound for long enough").toBeGreaterThanOrEqual(samples.length / 2);
  for (const { frame, heard } of even) {
    expect(Math.abs(frame - Math.max(from, Math.floor(heard * FPS))), `frame ${frame} is seen with ${heard.toFixed(3)} s heard`).toBeLessThanOrEqual(2);
  }
  return samples;
}

test.beforeAll(async ({}, info) => {
  server = info.project.use.baseURL ?? "";
  if (!server) throw new Error("the Playwright configuration names no baseURL for the harness server");
  const project = await tempProject();
  projectDir = project.dir;
  const dataDir = process.env.VIDEOSCRIPT_DATA || process.env.CLAUDE_PLUGIN_DATA || join(ROOT, ".vsdata");
  const session = await Session.open(project.entry, findToolchain(dataDir));
  const state = session.state();
  if (!state.timeline) throw new Error(`the fixture does not compile:\n${state.diagnostics.map((d) => `${d.code} ${d.message}`).join("\n")}`);
  fixture = state.timeline;
  text = session.text();
  silent = { ...fixture, audio: [] };
  metas = Object.fromEntries(Object.values(fixture.sources).map((source) => [source.path, source]));

  // The session runs on the built language package and `compile` here on its sources: they must be the same compiler.
  expect(compiled(text), "packages/lang/dist is not what its sources say: run `npm run build`").toEqual(fixture);

  for (const source of Object.values(fixture.sources)) {
    const path = session.sourcePath(source.id);
    if (!path) throw new Error(`the session has no file for the source ${source.id} (${source.path})`);
    await name(source.id, basename(path));
  }
  stillId = metas["media/still.png"]!.id;
  musicId = metas["media/click_120bpm.wav"]!.id;
  expect(fixture.audio).toEqual([{ source: musicId, start: 0, sourceIn: 0, gainDb: -6 }]);
  expect([fixture.width, fixture.height, fixture.fps, fixture.duration]).toEqual([W, H, FPS, FRAMES]);
});

test.afterAll(async () => {
  if (projectDir) await rm(projectDir, { recursive: true, force: true });
});

test.beforeEach(async ({ page }) => {
  await openHarness(page, "/player.html");
});

test("ready reports a renderer", async ({ page }) => {
  const info = await mount(page);
  console.log(`[player] ${info.vendor} | ${info.renderer} | software: ${info.software}`);
  expect(info.renderer).toMatch(/\w/);
  expect(info.vendor).toMatch(/\w/);
  expect(typeof info.software).toBe("boolean");
  // The Worker draws on the GPU the page has.
  expect(info).toEqual(await page.evaluate(() => window.vsReferenceInfo()));
  expect(info.software).toBe(/swiftshader|llvmpipe|software|basic render driver/i.test(info.renderer));
  // Asked again, the answer is the same.
  expect(await page.evaluate(() => window.vsPlayer.ready())).toEqual(info);
  // Nothing is drawn, and nothing plays, before there is a timeline.
  expect(await playhead(page)).toEqual({ frame: 0, playing: false });
  expect(await page.evaluate(() => window.vsLog)).toEqual([]);
});

test("seek draws that frame at final quality", async ({ page }) => {
  await mount(page);
  await show(page, fixture);
  // One frame of each scene: the square at rest, the picture and its title, the zoom under way.
  for (const frame of [45, 75, 150]) {
    await seek(page, frame);
    expect(await playhead(page)).toEqual({ frame, playing: false });
    await expectShows(page, fixture, frame);
    expect(await canvasSize(page)).toEqual(FULL);
  }
  // A frame in which the square is moving: it is drawn blurred, as the final quality draws it.
  await seek(page, 5);
  await expectShows(page, fixture, 5);
  await expectDiffers(page, fixture, 5, { blurTaps: 1 });
  // And it is that frame, not its neighbour.
  await expectDiffers(page, fixture, 6);
});

test("play advances in real time and uses play quality", async ({ page }) => {
  await mount(page);
  await show(page, silent);
  await drawn(page, 0);
  const run = await page.evaluate(async () => {
    const player = window.vsPlayer;
    const started = performance.now();
    player.play();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return {
      frame: player.frame,
      playing: player.playing,
      elapsed: performance.now() - started,
      canvas: window.vsCanvas(),
      drawn: window.vsLog.flatMap((entry) => (entry.event === "frame" ? [entry.data.frame!] : [])),
      states: window.vsLog.flatMap((entry) => (entry.event === "state" ? [entry.data] : [])),
    };
  });
  expect(run.playing).toBe(true);
  expect(Math.abs(run.frame - FPS), `at frame ${run.frame} after ${Math.round(run.elapsed)} ms`).toBeLessThanOrEqual(3);
  // Where the time says, not merely near it: the timer above may fire late, and the playhead must not.
  expect(Math.abs(run.frame - (run.elapsed / 1000) * FPS), `at frame ${run.frame} after ${Math.round(run.elapsed)} ms`).toBeLessThanOrEqual(LAG);
  expect(run.canvas).toEqual(HALF);
  // The frames are drawn as the playhead passes them, in order.
  expect(Math.abs(run.drawn.at(-1)! - FPS)).toBeLessThanOrEqual(3);
  expect(run.drawn).toEqual([...run.drawn].sort((a, b) => a - b));
  expect(run.states).toEqual([{ playing: true, frame: 0 }]);
});

test("pause re-renders the current frame at final quality", async ({ page }) => {
  await mount(page);
  await show(page, silent);
  await page.evaluate(() => window.vsPlayer.play());
  // In the first scene's move, where a blurred frame and a sharp one differ.
  await page.waitForFunction(() => window.vsPlayer.frame >= 6);
  const paused = await page.evaluate(() => {
    window.vsPlayer.pause();
    return { frame: window.vsPlayer.frame, playing: window.vsPlayer.playing };
  });
  expect(paused.playing).toBe(false);
  expect(paused.frame).toBeGreaterThanOrEqual(6);
  expect(paused.frame).toBeLessThan(20);
  await expectShows(page, silent, paused.frame);
  expect(await canvasSize(page)).toEqual(FULL);
  // The playhead stays where it was paused, and pausing again changes nothing.
  await page.evaluate(() => window.vsPlayer.pause());
  await page.waitForTimeout(200);
  expect(await playhead(page)).toEqual(paused);
  expect((await events(page, "state")).map((entry) => entry.data)).toEqual([{ playing: true, frame: 0 }, { playing: false, frame: paused.frame }]);
});

test("with music, audio drives the clock", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/media/source/")) requests.push(path);
  });
  await mount(page);
  await show(page, fixture);
  await page.evaluate(() => window.vsPlayer.play());
  // The music comes in once it is decoded; until then the playhead runs on the wall clock.
  await page.waitForFunction(() => window.vsStarts.length > 0);
  const samples = await expectInStep(page, 1500);
  expect(samples.length).toBeGreaterThan(30);
  for (const sample of samples) expect(sample.state).toBe("running");
  // The context's clock really ran, and the playhead with it.
  expect(samples.at(-1)!.heard - samples[0]!.heard).toBeGreaterThan(1);
  expect(samples.at(-1)!.frame - samples[0]!.frame).toBeGreaterThanOrEqual(39);
  // The playhead never goes back.
  for (let i = 1; i < samples.length; i++) expect(samples[i]!.frame).toBeGreaterThanOrEqual(samples[i - 1]!.frame);

  // One context, and the music at the gain the script gives it: -6 dB.
  expect(await page.evaluate(() => window.vsAudio.length)).toBe(1);
  const gains = await page.evaluate(() => window.vsGains.map((node) => node.gain.value));
  expect(gains.length).toBeGreaterThan(0);
  for (const gain of gains) expect(gain).toBeCloseTo(Math.pow(10, -6 / 20), 4);

  // Paused, sought and played again: the music starts from where the playhead is.
  const starts = await page.evaluate(() => {
    window.vsPlayer.pause();
    window.vsPlayer.seek(90);
    const before = window.vsStarts.length;
    window.vsPlayer.play();
    return before;
  });
  await page.waitForFunction((n) => window.vsStarts.length > n, starts);
  const restart = await page.evaluate((n) => window.vsStarts[n]!, starts);
  expect(restart.offset).toBeCloseTo(90 / FPS, 6);
  await expectInStep(page, 400, 90);

  // A new version of the piece with the same music, while it plays: the music is not touched, and plays on.
  const playing = await page.evaluate(() => window.vsStarts.length);
  await show(page, compiled(text.replace(/(#dot\r?\n\s+fill) ink/, "$1 signal")));
  const after = await expectInStep(page, 300);
  if (evenly(after).length === after.length) expect(await page.evaluate(() => window.vsStarts.length)).toBe(playing);
  expect((await playhead(page)).playing).toBe(true);

  // With the music at another gain: it starts again from the playhead, at that gain.
  const louder = compiled(text.replace("gain -6db", "gain -12db"));
  expect(louder.audio).toEqual([{ source: musicId, start: 0, sourceIn: 0, gainDb: -12 }]);
  const at = (await playhead(page)).frame;
  await show(page, louder);
  await page.waitForFunction((n) => window.vsStarts.length > n, playing);
  const changed = await page.evaluate((n) => ({ start: window.vsStarts[n]!, gain: window.vsGains.at(-1)!.gain.value }), playing);
  expect(changed.gain).toBeCloseTo(Math.pow(10, -12 / 20), 4);
  expect(changed.start.offset).toBeGreaterThanOrEqual(at / FPS);
  expect(changed.start.offset).toBeLessThan(at / FPS + 0.3);
  await expectInStep(page, 300, Math.round(changed.start.offset * FPS));
  await page.evaluate(() => window.vsPlayer.pause());

  // The music was fetched once, and the same timeline given again fetches nothing.
  await show(page, fixture);
  await page.waitForTimeout(200);
  expect(requests.filter((path) => path === `/media/source/${musicId}`)).toHaveLength(1);
});

test("the music starts with its first beat, and the picture with the sound of it", async ({ page }) => {
  // A speaker that is a quarter of a second behind: more than the playhead and the music may ever be apart.
  await mount(page, { latency: 0.25 });
  await show(page, fixture);
  await page.evaluate((id) => fetch(`/media/source/${id}`).then((r) => r.arrayBuffer()), musicId);
  await page.waitForTimeout(400);
  const first = await page.evaluate(async () => {
    window.vsPlayer.play();
    while (window.vsStarts.length === 0) await new Promise((resolve) => requestAnimationFrame(resolve));
    return window.vsStarts[0]!;
  });
  // Nothing of the music is skipped: a beat on the first frame is the point of many a piece.
  expect(first.offset).toBe(0);
  const samples = await expectInStep(page, 1500);
  expect(samples.at(-1)!.frame).toBeGreaterThan(25);
  for (let i = 1; i < samples.length; i++) expect(samples[i]!.frame).toBeGreaterThanOrEqual(samples[i - 1]!.frame);
  // And it was started once: what is heard and what is seen were never taken for two playbacks.
  if (evenly(samples).length === samples.length) expect(await page.evaluate(() => window.vsStarts.length)).toBe(1);

  // Sought while it plays, it starts again exactly there.
  await seek(page, 90);
  await page.waitForFunction(() => window.vsStarts.length > 1);
  expect((await page.evaluate(() => window.vsStarts[1]!)).offset).toBeCloseTo(90 / FPS, 6);
  await expectInStep(page, 700, 90);

  // The user takes the headset off: the sound is a quarter of a second earlier, and the two find each other again.
  await page.evaluate(() => { window.vsLatency = 0.01; });
  await page.waitForTimeout(700);
  await expectInStep(page, 500);
});

test("the music ends with the piece, whether or not anybody is there to stop it", async ({ page }) => {
  // The music is longer than the piece. A page in the background gets no animation frames, so nothing the
  // Player does at the last frame can be relied on: the end is part of what the browser is told at the start.
  await mount(page);
  await show(page, fixture);
  await seek(page, 60);
  await page.evaluate(() => window.vsPlayer.play());
  await page.waitForFunction(() => window.vsStarts.length > 0);
  const start = await page.evaluate(() => window.vsStarts[0]!);
  expect(start.offset + start.duration).toBeCloseTo(FRAMES / FPS, 6);
});

test("a new timeline keeps the playhead and redraws", async ({ page }) => {
  await mount(page);
  await show(page, fixture);
  await seek(page, 150);
  await expectShows(page, fixture, 150);
  // The dot of scene three, in another colour.
  const edited = compiled(text.replace(/(#dot\r?\n\s+fill) ink/, "$1 signal"));
  expect(edited).not.toEqual(fixture);
  await show(page, edited);
  expect(await playhead(page)).toEqual({ frame: 150, playing: false });
  await expectShows(page, edited, 150);
  await expectDiffers(page, fixture, 150);

  // While playing, too: the picture changes and the playhead runs on.
  await show(page, silent);
  await seek(page, 120);
  await page.evaluate(() => window.vsPlayer.play());
  await page.waitForFunction(() => window.vsPlayer.frame >= 125);
  await show(page, { ...edited, audio: [] });
  const after = await playhead(page);
  expect(after.playing).toBe(true);
  expect(after.frame).toBeGreaterThanOrEqual(125);
  expect(after.frame).toBeLessThan(140);
  await page.waitForFunction((f) => window.vsPlayer.frame >= f + 5, after.frame);
  await page.evaluate(() => window.vsPlayer.pause());
  await expectShows(page, edited, (await playhead(page)).frame);
});

test("seeking past the end clamps to the last frame; an empty timeline draws black and does not throw", async ({ page }) => {
  await mount(page);
  await show(page, fixture);
  await seek(page, 100_000);
  expect(await playhead(page)).toEqual({ frame: FRAMES - 1, playing: false });
  await expectShows(page, fixture, FRAMES - 1);
  await seek(page, Number.POSITIVE_INFINITY);
  expect((await playhead(page)).frame).toBe(FRAMES - 1);
  await seek(page, -3);
  expect((await playhead(page)).frame).toBe(0);
  await expectShows(page, fixture, 0);
  // A time inside a frame is that frame; what is no number moves nothing.
  await seek(page, 59.9);
  expect((await playhead(page)).frame).toBe(59);
  await seek(page, Number.NaN);
  expect((await playhead(page)).frame).toBe(59);
  await expectShows(page, fixture, 59);

  // A project with no scenes: no frames at all.
  const empty = compiled('project "empty" 1080x1920 @30\n', {});
  expect(empty.duration).toBe(0);
  const from = await mark(page);
  await show(page, empty);
  expect(await playhead(page)).toEqual({ frame: 0, playing: false });
  await drawn(page, 0, from);
  await expectShows(page, empty, 0);
  const picture = await snapshot(page);
  expect([picture.width, picture.height]).toEqual([W, H]);
  expect(count(picture.bytes, (r, g, b, a) => r === 0 && g === 0 && b === 0 && a === 255)).toBe(W * H);
  // There is nothing to play and nowhere to seek to.
  await page.evaluate(() => {
    window.vsPlayer.play();
    window.vsPlayer.seek(40);
    window.vsPlayer.pause();
  });
  expect(await playhead(page)).toEqual({ frame: 0, playing: false });
  await page.waitForTimeout(200);
  expect(await events(page, "error")).toEqual([]);
  expect(await events(page, "state")).toEqual([]);

  // And back to a piece with frames: it draws again.
  await show(page, fixture);
  await seek(page, 45);
  await expectShows(page, fixture, 45);
});

test("a burst of seeks draws only the newest", async ({ page }) => {
  await mount(page);
  await show(page, fixture);
  await drawn(page, 0);
  const frames = await page.evaluate(async () => {
    const from = window.vsLog.length;
    for (let frame = 1; frame <= 60; frame++) window.vsPlayer.seek(frame);
    const seen = () => window.vsLog.slice(from).flatMap((entry) => (entry.event === "frame" ? [entry.data.frame!] : []));
    while (!seen().includes(60)) await new Promise((resolve) => setTimeout(resolve, 5));
    // Nothing more is on its way.
    await new Promise((resolve) => setTimeout(resolve, 300));
    return seen();
  });
  console.log(`[player] 60 seeks at once drew ${frames.length} frame(s): ${frames.join(", ")}`);
  test.info().annotations.push({ type: "burst", description: `60 seeks drew frames ${frames.join(", ")}` });
  expect(frames.at(-1)).toBe(60);
  // The Worker may have begun on an early one before the rest arrived; it draws none of those in between.
  expect(frames.length).toBeLessThanOrEqual(3);
  expect((await playhead(page)).frame).toBe(60);
  await expectShows(page, fixture, 60);
});

test("seek while playing carries on from the new frame", async ({ page }) => {
  await mount(page);
  await show(page, silent);
  await page.evaluate(() => window.vsPlayer.play());
  await page.waitForFunction(() => window.vsPlayer.frame >= 5);
  const run = await page.evaluate(async () => {
    const player = window.vsPlayer;
    player.seek(100);
    const started = performance.now();
    const at = { frame: player.frame, playing: player.playing };
    await new Promise((resolve) => setTimeout(resolve, 500));
    return { at, frame: player.frame, playing: player.playing, elapsed: performance.now() - started, canvas: window.vsCanvas() };
  });
  expect(run.at).toEqual({ frame: 100, playing: true });
  expect(run.playing).toBe(true);
  expect(Math.abs(run.frame - (100 + (run.elapsed / 1000) * FPS))).toBeLessThanOrEqual(LAG);
  expect(run.canvas).toEqual(HALF);
  // Playing was never interrupted: one change of state, the start.
  expect((await events(page, "state")).map((entry) => entry.data)).toEqual([{ playing: true, frame: 0 }]);
});

test("playback stops on the last frame and says so; play at the end starts again", async ({ page }) => {
  await mount(page);
  await show(page, silent);
  await seek(page, FRAMES - 10);
  await page.evaluate(() => window.vsPlayer.play());
  await page.waitForFunction(() => window.vsLog.some((entry) => entry.event === "state" && entry.data.playing === false));
  expect(await playhead(page)).toEqual({ frame: FRAMES - 1, playing: false });
  const states = await events(page, "state");
  expect(states.map((entry) => entry.data)).toEqual([{ playing: true, frame: FRAMES - 10 }, { playing: false, frame: FRAMES - 1 }]);
  // Ten frames were left to play: a third of a second, and what the animation frame that noticed took to come.
  const took = states[1]!.at - states[0]!.at;
  expect(took).toBeGreaterThan(330);
  expect(took).toBeLessThan(500);
  // The last frame is left on screen as a paused frame is.
  await expectShows(page, silent, FRAMES - 1);
  expect(await canvasSize(page)).toEqual(FULL);

  // Play at the end: there is nothing after the last frame, so it starts from the first.
  const again = await page.evaluate(async () => {
    const player = window.vsPlayer;
    player.play();
    const at = { frame: player.frame, playing: player.playing };
    await new Promise((resolve) => setTimeout(resolve, 300));
    return { at, frame: player.frame, playing: player.playing };
  });
  expect(again.at).toEqual({ frame: 0, playing: true });
  expect(again.playing).toBe(true);
  expect(Math.abs(again.frame - 9)).toBeLessThanOrEqual(3);
});

test("a shorter timeline pulls the playhead back to its last frame", async ({ page }) => {
  const short = { ...compiled(text.slice(0, text.indexOf("scene two"))), audio: [] };
  expect(short.duration).toBe(60);
  await mount(page);
  await show(page, fixture);
  await seek(page, 150);
  await expectShows(page, fixture, 150);
  await show(page, short);
  expect(await playhead(page)).toEqual({ frame: 59, playing: false });
  await expectShows(page, short, 59);

  // While playing past the new end: the playhead goes to the last frame, and playback ends there.
  await show(page, silent);
  await seek(page, 100);
  await page.evaluate(() => window.vsPlayer.play());
  await page.waitForFunction(() => window.vsPlayer.frame >= 103);
  await show(page, short);
  expect((await playhead(page)).frame).toBe(59);
  await page.waitForFunction(() => !window.vsPlayer.playing);
  expect(await playhead(page)).toEqual({ frame: 59, playing: false });
  await expectShows(page, short, 59);
});

test("a timeline and a seek given before the player is ready are drawn once it is", async ({ page }) => {
  const before = await page.evaluate(async (tl) => {
    window.vsMount();
    const player = window.vsPlayer;
    // No timeline yet: the frame is kept for the one that comes.
    player.seek(75);
    const waiting = { frame: player.frame, playing: player.playing };
    player.setTimeline(tl);
    const set = { frame: player.frame, playing: player.playing };
    await player.ready();
    return { waiting, set };
  }, fixture);
  expect(before.waiting).toEqual({ frame: 75, playing: false });
  expect(before.set).toEqual({ frame: 75, playing: false });
  await expectShows(page, fixture, 75);

  // A frame kept from before the timeline is held to the timeline's length when it comes.
  const clamped = await page.evaluate(async (tl) => {
    window.vsMount();
    const player = window.vsPlayer;
    player.seek(5000);
    player.setTimeline(tl);
    return player.frame;
  }, fixture);
  expect(clamped).toBe(FRAMES - 1);
  await expectShows(page, fixture, FRAMES - 1);
});

test("dispose stops the worker; disposing twice and using the player afterwards are harmless", async ({ page }) => {
  await mount(page);
  await show(page, fixture);
  await page.evaluate(() => window.vsPlayer.play());
  await page.waitForFunction(() => window.vsPlayer.frame >= 3);
  expect(page.workers()).toHaveLength(1);
  const after = await page.evaluate((tl) => {
    const player = window.vsPlayer;
    player.dispose();
    player.dispose();
    const disposed = { frame: player.frame, playing: player.playing };
    player.play();
    player.seek(30);
    player.setTimeline(tl);
    player.pause();
    return { disposed, then: { frame: player.frame, playing: player.playing }, events: window.vsLog.length, audio: window.vsAudio.map((context) => context.state) };
  }, fixture);
  expect(after.disposed.playing).toBe(false);
  expect(after.then).toEqual(after.disposed);
  await expect.poll(() => page.workers().length).toBe(0);
  // Nothing more is heard from it, and its music is let go of.
  await page.waitForTimeout(300);
  expect(await mark(page)).toBe(after.events);
  expect(await page.evaluate(() => window.vsAudio.map((context) => context.state))).toEqual(after.audio.map(() => "closed"));
  // It was ready, and still says what it found.
  expect((await page.evaluate(() => window.vsPlayer.ready())).renderer).toMatch(/\w/);

  // Disposed of before it was ready: whoever waits is told, and does not wait for ever.
  const early = await page.evaluate(() => {
    window.vsMount();
    const waiting = window.vsPlayer.ready().then(() => "", (error: Error) => error.message);
    window.vsPlayer.dispose();
    return waiting;
  });
  expect(early).toMatch(/disposed/);
});

test("an error in the worker reaches the error listeners and the player keeps working", async ({ page }) => {
  await mount(page);
  await show(page, fixture);
  await seek(page, 45);
  await expectShows(page, fixture, 45);
  // A timeline no frame can be made of.
  await show(page, { ...fixture, layers: null as never });
  await page.waitForFunction(() => window.vsLog.some((entry) => entry.event === "error"));
  const errors = await events(page, "error");
  expect(errors).toHaveLength(1);
  expect(errors[0]!.data.message).toMatch(/\w/);
  // The picture from before is still there, and the player is still a player.
  await expectShows(page, fixture, 45);
  expect(await playhead(page)).toEqual({ frame: 45, playing: false });
  await show(page, fixture);
  await seek(page, 150);
  await expectShows(page, fixture, 150);

  // Messages the Worker can do nothing with: one it does not know, an export without a job, and one of no timeline. Each
  // is answered, none stops it. A job is answered by its number, for whoever posted it, and is no error of the preview's;
  // with nothing being exported there is nothing to call off, and nothing to say.
  const failed = await page.evaluate(() => new Promise<{ job: number; message: string }>((resolve) => {
    const { worker } = window.vsPlayer;
    worker.addEventListener("message", (event) => {
      if (event.data.t === "exportFailed") resolve(event.data);
    });
    worker.postMessage({ t: "cancelExport" });
    worker.postMessage({ t: "nonsense" });
    worker.postMessage({ t: "export" });
    worker.postMessage({ t: "export", job: { id: 7, timeline: null, segments: [], bitrate: 1, mode: "encode" } });
  }));
  expect(failed.job).toBe(7);
  expect(failed.message).toMatch(/\w/);
  await page.waitForFunction(() => window.vsLog.filter((entry) => entry.event === "error").length >= 3);
  const more = (await events(page, "error")).slice(1).map((entry) => entry.data.message);
  expect(more).toHaveLength(2);
  expect(more[0]).toMatch(/nonsense/);
  expect(more[1]).toMatch(/export/);
  await seek(page, 75);
  await expectShows(page, fixture, 75);
});

test("a listener that is removed hears nothing more, and one that throws stops nobody", async ({ page }) => {
  await mount(page);
  const heard = await page.evaluate(async (tl) => {
    const player = window.vsPlayer;
    const frames: number[] = [];
    const off = player.on("frame", (data) => frames.push((data as { frame: number }).frame));
    player.on("frame", () => {
      throw new Error("a listener of the test's that throws");
    });
    let unknown = "";
    try {
      player.on("nonsense" as "frame", () => undefined);
    } catch (error) {
      unknown = (error as Error).message;
    }
    const wait = async (frame: number) => {
      while (!window.vsLog.some((entry) => entry.event === "frame" && entry.data.frame === frame)) await new Promise((resolve) => setTimeout(resolve, 5));
    };
    player.setTimeline(tl);
    await wait(0);
    player.seek(10);
    await wait(10);
    off();
    off();
    player.seek(20);
    await wait(20);
    return { frames, unknown };
  }, fixture);
  expect(heard.frames).toEqual([0, 10]);
  // An event the player does not have is said at once, not listened for in vain.
  expect(heard.unknown).toMatch(/nonsense/);
});

test("the worker draws play quality at half size, sharp", async ({ page }) => {
  await mount(page);
  await show(page, fixture);
  await drawn(page, 0);
  // Straight to the Worker, so the frame holds still: the square mid-move, which final quality would blur.
  await page.evaluate(() => window.vsPlayer.worker.postMessage({ t: "seek", frame: 5, quality: "play" }));
  await expectShows(page, fixture, 5, "play");
  expect(await canvasSize(page)).toEqual(HALF);
  // A frame the Worker is asked for past the end is the last one; one that is no number is the first.
  await page.evaluate(() => window.vsPlayer.worker.postMessage({ t: "seek", frame: 1e9, quality: "final" }));
  await expectShows(page, fixture, FRAMES - 1);
  const from = await mark(page);
  await page.evaluate(() => window.vsPlayer.worker.postMessage({ t: "seek", frame: Number.NaN, quality: "final" }));
  await drawn(page, 0, from);
  await expectShows(page, fixture, 0);
});

test("a missing image draws its placeholder and holds nothing up", async ({ page }) => {
  // The file was not there when the script was compiled: the compiler says so in the source's ID.
  const missing = compiled(text, { "media/click_120bpm.wav": metas["media/click_120bpm.wav"]! });
  expect(Object.keys(missing.sources)).toContain("missing:still");
  // The file was there, and the server no longer has it: an ID that is asked for and refused.
  await forget(UNKNOWN_IMAGE);
  const refused = withId(fixture, stillId, UNKNOWN_IMAGE);

  const requests: string[] = [];
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  await mount(page);
  for (const tl of [missing, refused]) {
    await show(page, tl);
    const from = await mark(page);
    const started = Date.now();
    await seek(page, 75);
    await drawn(page, 75, from);
    expect(Date.now() - started).toBeLessThan(2000);
    await expectShows(page, tl, 75);
    const picture = await snapshot(page);
    expect(count(picture.bytes, isPale)).toBeGreaterThan(50_000);
    // The title under the picture is drawn all the same, and the other scenes with it.
    await seek(page, 45);
    await expectShows(page, tl, 45);
  }
  expect(await events(page, "error")).toEqual([]);
  // Nothing is fetched for a source the compiler marked missing.
  expect(requests.filter((path) => path.includes("missing"))).toEqual([]);
  expect(requests).toContain(`/media/source/${UNKNOWN_IMAGE}`);
});

test("an image that was missing is drawn once it is there", async ({ page }) => {
  const missing = compiled(text, { "media/click_120bpm.wav": metas["media/click_120bpm.wav"]! });
  await mount(page);

  // Under a new ID: the file turned up, and the next compile gave it the ID of its bytes.
  await show(page, missing);
  await seek(page, 75);
  await expectShows(page, missing, 75);
  expect(count((await snapshot(page)).bytes, isPale)).toBeGreaterThan(50_000);
  await show(page, fixture);
  await expectShows(page, fixture, 75);
  expect(count((await snapshot(page)).bytes, isPale)).toBe(0);

  // Under the same ID: the server refused it once, and has it by the time the next timeline comes.
  await forget(LATE_IMAGE);
  try {
    const late = withId(fixture, stillId, LATE_IMAGE);
    await show(page, late);
    await expectShows(page, late, 75);
    expect(count((await snapshot(page)).bytes, isPale)).toBeGreaterThan(50_000);
    await name(LATE_IMAGE, "still.png");
    await show(page, late);
    await expectShows(page, late, 75);
    expect(count((await snapshot(page)).bytes, isPale)).toBe(0);
  } finally {
    await forget(LATE_IMAGE);
  }
});

test("fonts that cannot be loaded fail ready and name the font", async ({ page }) => {
  const failure = await page.evaluate(async () => {
    window.vsMount({ fontsBase: "/fonts/nowhere/" });
    const message = await window.vsPlayer.ready().then(() => "", (error: Error) => error.message);
    return { message, errors: window.vsLog.flatMap((entry) => (entry.event === "error" ? [entry.data.message] : [])) };
  });
  expect(failure.message).toMatch(/Inter/);
  expect(failure.message).toMatch(/404/);
  expect(failure.errors).toEqual([failure.message]);
  // Asked again, the same answer; and the player can be used, to no effect, and disposed of.
  const again = await page.evaluate(async (tl) => {
    const player = window.vsPlayer;
    player.setTimeline(tl);
    player.seek(10);
    const message = await player.ready().then(() => "", (error: Error) => error.message);
    player.dispose();
    return message;
  }, fixture);
  expect(again).toBe(failure.message);
});

test("a Worker that cannot be started fails ready, and a canvas is one player's only", async ({ page }) => {
  const failure = await page.evaluate(async () => {
    window.vsMount({ workerUrl: "/nowhere/worker.js" });
    const message = await window.vsPlayer.ready().then(() => "", (error: Error) => error.message);
    return { message, errors: window.vsLog.flatMap((entry) => (entry.event === "error" ? [entry.data.message] : [])) };
  });
  expect(failure.message).toMatch(/Worker/);
  expect(failure.errors).toEqual([failure.message]);

  // A player that works, and a second one asked to take its canvas: refused, in words, and its Worker is not left running.
  await mount(page);
  await show(page, fixture);
  await seek(page, 45);
  const refused = await page.evaluate(() => {
    try {
      window.vsMount({ sameCanvas: true });
      return "";
    } catch (error) {
      return (error as Error).message;
    }
  });
  expect(refused).toMatch(/canvas cannot be handed/);
  await expect.poll(() => page.workers().length).toBe(1);
  // The first player is none the worse.
  await expectShows(page, fixture, 45);
  await seek(page, 150);
  await expectShows(page, fixture, 150);
});

test("music that cannot be loaded is an error, and the piece plays on the wall clock", async ({ page }) => {
  await forget(UNKNOWN_MUSIC);
  const tl = withId(fixture, musicId, UNKNOWN_MUSIC);
  await mount(page);
  await show(page, tl);
  await page.waitForFunction(() => window.vsLog.some((entry) => entry.event === "error"));
  const errors = await events(page, "error");
  expect(errors).toHaveLength(1);
  expect(errors[0]!.data.message).toMatch(/click_120bpm\.wav/);
  expect(errors[0]!.data.message).toMatch(/404/);
  const run = await page.evaluate(async () => {
    const player = window.vsPlayer;
    const started = performance.now();
    player.play();
    await new Promise((resolve) => setTimeout(resolve, 500));
    return { frame: player.frame, playing: player.playing, elapsed: performance.now() - started, starts: window.vsStarts.length };
  });
  expect(run.playing).toBe(true);
  expect(Math.abs(run.frame - (run.elapsed / 1000) * FPS)).toBeLessThanOrEqual(LAG);
  expect(run.starts).toBe(0);
  // Said once, not at every play.
  expect(await events(page, "error")).toHaveLength(1);
});

test("a context that may not start yet: the wall clock plays, and the first user action brings the music in", async ({ page }) => {
  await mount(page, { holdAudio: true });
  await show(page, fixture);
  const held = await page.evaluate(async () => {
    const player = window.vsPlayer;
    const started = performance.now();
    player.play();
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { frame: player.frame, playing: player.playing, elapsed: performance.now() - started, states: window.vsAudio.map((context) => context.state), starts: window.vsStarts.length };
  });
  // No music yet, and the playhead has gone on: it gave the context the third of a second one may need to start, and no more.
  expect(held.states).toEqual(["suspended"]);
  expect(held.starts).toBe(0);
  expect(held.playing).toBe(true);
  expect(held.frame).toBeGreaterThanOrEqual((held.elapsed / 1000 - 0.3) * FPS - LAG);

  // A click anywhere on the page: the context may start now, and the music joins at the playhead.
  const before = await playhead(page);
  await page.mouse.click(600, 300);
  await page.waitForFunction(() => window.vsStarts.length > 0);
  const joined = await page.evaluate(() => ({ start: window.vsStarts[0]!, frame: window.vsPlayer.frame, state: window.vsAudio[0]!.state }));
  expect(joined.state).toBe("running");
  // It joined past where the playhead was before the click, and not far past.
  expect(joined.start.offset).toBeGreaterThan(before.frame / FPS);
  expect(joined.start.offset).toBeLessThan(before.frame / FPS + 1);
  expect(joined.frame).toBeGreaterThanOrEqual(before.frame);
  const samples = await expectInStep(page, 800);
  for (let i = 1; i < samples.length; i++) expect(samples[i]!.frame).toBeGreaterThanOrEqual(samples[i - 1]!.frame);
});

test("a software renderer is reported as one", async ({ playwright, baseURL }) => {
  // A browser of this test's own, with the GPU taken away: Chromium falls back to SwiftShader.
  const browser = await playwright.chromium.launch({ channel: "msedge", headless: true, args: ["--disable-gpu"] });
  try {
    const page = await browser.newPage({ baseURL });
    await openHarness(page, "/player.html");
    const info = await mount(page);
    console.log(`[player] without a GPU: ${info.vendor} | ${info.renderer} | software: ${info.software}`);
    expect(info.software).toBe(true);
    expect(info.renderer).toMatch(/swiftshader|llvmpipe|software|basic render driver/i);
    // Slow, but it draws the same picture.
    await show(page, fixture);
    await seek(page, 45);
    await expectShows(page, fixture, 45);
  } finally {
    await browser.close();
  }
});

/** The middle, the mean and the largest of some numbers. */
function spread(values: number[]): { median: number; mean: number; max: number } {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: sorted[Math.floor(sorted.length / 2)] ?? 0, mean: values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length), max: sorted.at(-1) ?? 0 };
}

const ms = (v: number) => v.toFixed(1);

/** Plays the piece from its first frame to its end, and says what was drawn on the way. */
async function playThrough(page: Page): Promise<{ numbers: number[]; took: number; worst: number; worstAt: number; gap: number; cost: ReturnType<typeof spread> }> {
  const before = await mark(page);
  await seek(page, 0);
  // The playback before this one may still be drawing its last frame again.
  await drawn(page, 0, before);
  const from = await mark(page);
  await page.evaluate(() => window.vsPlayer.play());
  await page.waitForFunction((n) => window.vsLog.slice(n).some((entry) => entry.event === "state" && entry.data.playing === false), from, { timeout: 15_000 });
  // The stop has the frame it is on drawn as a still.
  await page.waitForFunction((n) => {
    const log = window.vsLog.slice(n);
    return log.slice(log.findIndex((entry) => entry.event === "state" && entry.data.playing === false)).some((entry) => entry.event === "frame");
  }, from);
  const log = await page.evaluate((n) => window.vsLog.slice(n), from);
  const states = log.filter((entry) => entry.event === "state");
  const stop = states[1]!.at;
  const frames = log.filter((entry) => entry.event === "frame" && entry.at <= stop);
  // Most often that is the last one again, better. On a machine that was held up at the very end it is the first time that one is seen.
  const still = log.find((entry) => entry.event === "frame" && entry.at > stop);
  if (still !== undefined && still.data.frame !== frames.at(-1)?.data.frame) frames.push(still);
  const numbers = frames.map((entry) => entry.data.frame!);
  let worst = 0;
  let worstAt = 0;
  let gap = 0;
  for (let i = 1; i < frames.length; i++) {
    const skipped = numbers[i]! - numbers[i - 1]! - 1;
    if (skipped > worst) {
      worst = skipped;
      worstAt = numbers[i]!;
    }
    gap = Math.max(gap, frames[i]!.at - frames[i - 1]!.at);
  }
  return { numbers, took: states[1]!.at - states[0]!.at, worst, worstAt, gap, cost: spread(frames.map((entry) => entry.data.ms!)) };
}

test("playing the whole piece keeps up: at most 2 frames skipped at a time", async ({ page }) => {
  test.setTimeout(120_000);
  // The piece is played twice: from cold, when every texture is made as the playhead reaches it, and again
  // with them all there. A machine that is busy with something else can hold a browser up for a tenth of a
  // second, which is three frames and no fault of the player's. So a play that skipped more is not the end:
  // the whole of it is tried again on a fresh page, three times at most. A player that cannot keep up fails
  // every time; what each attempt measured is said either way.
  const lines: string[] = [];
  let kept = false;
  for (let attempt = 1; attempt <= 3 && !kept; attempt++) {
    if (attempt > 1) await openHarness(page, "/player.html");
    await mount(page);
    await show(page, silent);
    await drawn(page, 0);
    kept = true;
    for (const pass of ["cold", "warm"]) {
      const run = await playThrough(page);
      const line = `attempt ${attempt}, ${pass}: ${new Set(run.numbers).size} of ${FRAMES} frames drawn in ${Math.round(run.took)} ms; `
        + `worst skip ${run.worst}${run.worst > 0 ? ` (before frame ${run.worstAt})` : ""}; longest wait between two frames ${ms(run.gap)} ms; `
        + `ms per frame median ${ms(run.cost.median)}, mean ${ms(run.cost.mean)}, max ${ms(run.cost.max)}`;
      console.log(`[player] ${line}`);
      test.info().annotations.push({ type: "playback", description: line });
      lines.push(line);
      // Whatever the machine does, the frames come in order and end on the last one.
      expect(run.numbers).toEqual([...run.numbers].sort((a, b) => a - b));
      expect(run.numbers.at(-1)).toBe(FRAMES - 1);
      // Six seconds of piece in six seconds of time, and never more than two frames skipped at once.
      if (run.worst > 2 || Math.abs(run.took - (FRAMES / FPS) * 1000) >= 150) kept = false;
    }
  }
  expect(kept, lines.join("\n")).toBe(true);
});

test("what a frame costs at play and at final quality", async ({ page }) => {
  await mount(page);
  await show(page, silent);
  await drawn(page, 0);
  // Every frame, one after another, each waited for: straight to the Worker, so both qualities are asked the same way.
  const costs = await page.evaluate(async (frames) => {
    const out: Record<string, number[]> = {};
    for (const pass of ["play", "final", "play again", "final again"]) {
      const quality = pass.startsWith("play") ? "play" : "final";
      const times: number[] = [];
      for (let frame = 0; frame < frames; frame++) {
        const from = window.vsLog.length;
        window.vsPlayer.worker.postMessage({ t: "seek", frame, quality });
        let found: { data: { ms?: number } } | undefined;
        while (!(found = window.vsLog.slice(from).find((entry) => entry.event === "frame" && entry.data.frame === frame))) {
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
        times.push(found.data.ms!);
      }
      out[pass] = times;
    }
    return out;
  }, FRAMES);
  for (const [pass, times] of Object.entries(costs)) {
    const cost = spread(times);
    const line = `${pass}: ms per frame median ${ms(cost.median)}, mean ${ms(cost.mean)}, max ${ms(cost.max)} (frame ${times.indexOf(cost.max)})`;
    console.log(`[player] ${line}`);
    test.info().annotations.push({ type: "frame cost", description: line });
  }
  // Half of all frames must fit in a frame's time with room to spare, or nothing plays in real time.
  expect(spread(costs["play again"]!).median).toBeLessThan(1000 / FPS / 2);
  expect(spread(costs["final again"]!).median).toBeLessThan(1000 / FPS);
});
