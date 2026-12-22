import { execFileSync, spawn as startProcess, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { AudioClip, ProjectState, Segment } from "@videoscript/lang";
import { tempProject } from "../../../tests/helpers/project.js";
import { H264, boxes, decodedLumas, encodeSegment, loudness, lumas, samples, shownAt, streamInfo, type Shape } from "../test/segments.js";
import { ExportStore, MAX_BITRATE, MIN_BITRATE, exportFileName, segmentFile, type Part } from "./export.js";
import * as api from "./index.js";
import { DEFAULT_EXPORT_SETTINGS, Session } from "./session.js";
import { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

/** Every process the store has started, so that a test can see that none is left. */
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

/** What a rename has to get past before it is done, when a test sets it. */
const disk = vi.hoisted(() => ({ beforeRename: null as null | ((from: string, to: string) => void) }));
vi.mock("node:fs/promises", async (original) => {
  const real = await original<typeof import("node:fs/promises")>();
  const rename = async (from: string, to: string) => {
    disk.beforeRename?.(from, to);
    return real.rename(from, to);
  };
  return { ...real, rename, default: { ...real, rename } };
});

// Every test here runs FFmpeg several times, and other programs may be keeping the machine busy.
vi.setConfig({ testTimeout: 120_000 });

const root = fileURLToPath(new URL("../../../", import.meta.url));
const windows = process.platform === "win32";

let tc: Toolchain;
const made: string[] = [];
const stores: ExportStore[] = [];

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const isRunning = (child: ChildProcess) => child.exitCode === null && child.signalCode === null && child.pid !== undefined;

beforeAll(() => {
  tc = findToolchain(resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata")));
});

afterEach(async () => {
  disk.beforeRename = null;
  // Whatever a test did, once its calls have settled no process of the store is left.
  expect(spawned.filter(({ child }) => isRunning(child)).map(({ program }) => basename(program))).toEqual([]);
  spawned.length = 0;
  for (const opened of stores.splice(0)) await opened.close();
});

afterAll(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

interface Opened {
  dir: string;
  entry: string;
  session: Session;
  store: ExportStore;
}

function storeOf(session: Session): ExportStore {
  const store = new ExportStore(session, tc);
  stores.push(store);
  return store;
}

/** The fixture project: 180 frames, 1080x1920, 30 fps, with music. */
async function fixture(): Promise<Opened> {
  const { dir, entry } = await tempProject();
  made.push(dir);
  const session = await Session.open(entry, tc);
  return { dir, entry, session, store: storeOf(session) };
}

/** A small project, 64x64 unless its first line says otherwise. `folder` is the name of the folder it is in, `files` go beside it. */
async function small(body: string, options: { head?: string; folder?: string; files?: Record<string, Buffer> } = {}): Promise<Opened> {
  const top = await mkdtemp(join(tmpdir(), "vs-export-"));
  made.push(top);
  const dir = options.folder === undefined ? top : join(top, options.folder);
  await mkdir(dir, { recursive: true });
  for (const [name, bytes] of Object.entries(options.files ?? {})) await writeFile(join(dir, name), bytes);
  const entry = join(dir, "small.vs");
  await writeFile(entry, `${options.head ?? 'project "small" 64x64 @30'}\n${body}\n`);
  const session = await Session.open(entry, tc);
  expect(session.state().diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  return { dir, entry, session, store: storeOf(session) };
}

const FOUR_SECONDS = "scene one for 4s:\n  rect 10 10";
const TINY: Shape = { frames: 60, width: 64, height: 64 };

const segmentsDir = (p: Opened) => join(p.session.cacheDir, "segments");
const outDir = (p: Opened) => join(p.dir, ".videoscript", "out");
/** The names in a folder; none when there is no such folder. */
const names = async (folder: string) => (existsSync(folder) ? (await readdir(folder)).sort() : []);

/** Uploads a stand-in for each segment. The luma of every frame of it is its number on the timeline. */
async function draw(p: Opened, segments: readonly Segment[], shape: Partial<Shape> = {}): Promise<void> {
  const { width, height, fps } = p.session.state().timeline!;
  for (const s of segments) await p.store.putSegment(s.hash, encodeSegment(tc, { frames: s.end - s.start, first: s.start, width, height, fps, ...shape }));
}

/** Begins, draws what is missing and gives the job back. */
async function drawn(p: Opened, shape: Partial<Shape> = {}, part?: Part): Promise<string> {
  const { jobId, missing } = p.store.begin(12e6, part);
  await draw(p, missing, shape);
  return jobId;
}

/** Sound made by one of FFmpeg's formulas, as a WAV file. */
function wav(formula: string, seconds: number): Buffer {
  return execFileSync(tc.ffmpeg, ["-hide_banner", "-v", "error", "-f", "lavfi", "-i", `aevalsrc='${formula}':s=48000:d=${seconds}`, "-f", "wav", "pipe:1"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1e9 });
}

/** The names of a file's codecs, in the order of its streams. */
const streams = async (_tc: Toolchain, file: string) => streamInfo(_tc, file).map((s) => s.codec_name);

const failure = async (run: Promise<unknown>): Promise<VsError> => {
  const error = await run.then(() => new Error("it did not fail"), (e: unknown) => e);
  expect(error).toBeInstanceOf(VsError);
  return error as VsError;
};

/** Holds a file open the way a video player does, so that it can be read and not replaced. Resolves once it is held. */
async function hold(file: string): Promise<() => Promise<void>> {
  const script = "$f = [IO.File]::Open($env:VS_HOLD, 'Open', 'Read', 'Read'); [Console]::Out.WriteLine('held'); [void][Console]::In.ReadLine(); $f.Close()";
  const child = startProcess("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { windowsHide: true, env: { ...process.env, VS_HOLD: file }, stdio: ["pipe", "pipe", "inherit"] });
  const gone = new Promise<void>((resolve) => child.once("close", () => resolve()));
  await new Promise<void>((resolve) => child.stdout!.once("data", () => resolve()));
  spawned.splice(spawned.findIndex((s) => s.child === child), 1); // it is the test's, not the store's
  return async () => {
    child.stdin!.end("\n");
    await gone;
  };
}

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

test("a video is never written over the project's own music, whatever that is called", async () => {
  const song = wav("sin(440*2*PI*t)", 1);
  const p = await small(`music "song.mp4"\n${FOUR_SECONDS}`, { files: { "song.mp4": song } });
  expect(p.session.state().timeline!.audio).toHaveLength(1);
  const { jobId } = p.store.begin(12e6);
  for (const said of [failure(p.store.checkOutput(jobId, join(p.dir, "SONG.mp4"))), failure(p.store.finish(await drawn(p), join(p.dir, "song.mp4")))]) {
    expect((await said).message).toMatch(/^X003 cannot write "song\.mp4": the piece uses this file/i);
  }
  expect((await readFile(join(p.dir, "song.mp4"))).equals(song)).toBe(true);
});

describe("the plan's tests", () => {
  let p: Opened;
  let store: ExportStore;
  beforeEach(async () => {
    p = await fixture();
    store = p.store;
  });

  test("finish joins segments in order and muxes the music", async () => {
    const jobId = await drawn(p);
    const r = await store.finish(jobId);
    expect(r.frames).toBe(180);
    expect(await streams(tc, r.output)).toEqual(["h264", "aac"]);
    // Stricter than the plan: every frame is the one it should be, and shown when it should be.
    expect(decodedLumas(tc, r.output)).toEqual(lumas(0, 180));
    const times = shownAt(tc, r.output);
    expect(times).toHaveLength(180);
    for (const [i, t] of times.entries()) expect(Math.abs(t - i / 30), `frame ${i}`).toBeLessThan(0.0005);
    expect(r.seconds).toBe(6);
    expect(r.output).toBe(join(p.dir, ".videoscript", "out", "mini.mp4"));
    const [picture, sound] = streamInfo(tc, r.output);
    expect(picture).toMatchObject({ width: 1080, height: 1920, avg_frame_rate: "30/1", nb_read_frames: "180" });
    expect(sound).toMatchObject({ sample_rate: "48000", channels: 2 });
    // The click track clicks every half second: at its start, and half a second in.
    const music = samples(tc, r.output);
    expect(loudness(music, 0.5, 0.52)).toBeGreaterThan(20 * loudness(music, 0.3, 0.45));
  });

  test("finish refuses while segments are missing", async () => {
    const { jobId, missing } = store.begin(12e6);
    await expect(store.finish(jobId)).rejects.toThrow(/X101/);
    await expect(store.finish(jobId)).rejects.toThrow(/3 of 3/);
    await draw(p, missing.slice(0, 2));
    await expect(store.finish(jobId)).rejects.toThrow(/X101 .*1 of 3/);
    expect(await names(outDir(p))).toEqual([]);
  });

  test("a truncated upload is rejected and never cached", async () => {
    const { hash } = store.begin(12e6).missing[1]!;
    const good = encodeSegment(tc, { frames: 60, first: 60 });
    await expect(store.putSegment(hash, good.subarray(0, 500))).rejects.toThrow(/X102/);
    expect(store.begin(12e6).missing.map((s) => s.hash)).toContain(hash);
    expect(await names(segmentsDir(p))).toEqual([]);
  });

  test("a segment with the wrong frame count is rejected", async () => {
    const { hash } = store.begin(12e6).missing[0]!;
    for (const frames of [59, 61, 1]) {
      const error = await failure(store.putSegment(hash, encodeSegment(tc, { frames })));
      expect(error.code).toBe("X102");
      expect(error.message).toContain(`${frames} frame`);
      expect(error.message).toContain("60");
    }
    expect(store.begin(12e6).missing).toHaveLength(3);
    expect(await names(segmentsDir(p))).toEqual([]);
  });

  test("an empty timeline cannot be exported", async () => {
    const empty = await small("");
    expect(empty.session.state().timeline).toMatchObject({ duration: 0 });
    expect(() => empty.store.begin(12e6)).toThrow(/X103/);

    // Nor can a project that has never compiled.
    await writeFile(empty.entry, 'project "t" 64x64 @30\nscene s:\n  rect 10 10\n');
    const none = await Session.open(empty.entry, tc);
    expect(none.state().timeline).toBeNull();
    expect(() => storeOf(none).begin(12e6)).toThrow(/X103/);
  });

  test("a second begin reports only uncached segments", async () => {
    const first = store.begin(12e6);
    expect(first.all.map((s) => [s.index, s.start, s.end])).toEqual([[0, 0, 60], [1, 60, 120], [2, 120, 180]]);
    expect(first.missing).toEqual(first.all);
    await draw(p, [first.missing[1]!]);

    const second = store.begin(12e6);
    expect(second.jobId).not.toBe(first.jobId);
    expect(second.all).toEqual(first.all);
    expect(second.missing).toEqual([first.all[0], first.all[2]]);

    // Another store on the same project, as after the server was started again, finds the same.
    expect(storeOf(await Session.open(p.entry, tc)).begin(12e6).missing).toEqual([first.all[0], first.all[2]]);
    await draw(p, second.missing);
    expect(store.begin(12e6).missing).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// begin
// ---------------------------------------------------------------------------

describe("begin", () => {
  test("a segment made at one bitrate is never handed back for another", async () => {
    const p = await small(FOUR_SECONDS);
    await drawn(p);
    expect(p.store.begin(12e6).missing).toEqual([]);

    const other = p.store.begin(20e6);
    expect(other.missing).toEqual(other.all);
    expect(other.all.map((s) => [s.index, s.start, s.end])).toEqual([[0, 0, 60], [1, 60, 120]]);
    const usual = p.session.state().segments.map((s) => s.hash);
    for (const s of other.all) {
      expect(s.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(usual).not.toContain(s.hash);
    }
    // They have the names a project opened at that bitrate gives them, so the two share what they draw.
    expect(other.all).toEqual((await Session.open(p.entry, tc, { bitrate: 20e6 })).state().segments);

    // Each bitrate keeps its own.
    await draw(p, other.missing);
    expect(p.store.begin(20e6).missing).toEqual([]);
    expect(p.store.begin(12e6).missing).toEqual([]);
    expect(await names(segmentsDir(p))).toHaveLength(4);
    expect((await p.store.finish(other.jobId)).frames).toBe(120);
  });

  test("a bitrate that is not one is refused", async () => {
    const p = await small(FOUR_SECONDS);
    for (const bitrate of [0, -1, NaN, Infinity, 12e6 + 0.5, MIN_BITRATE - 1, MAX_BITRATE + 1, "12000000" as unknown as number]) {
      expect(() => p.store.begin(bitrate), String(bitrate)).toThrow(RangeError);
    }
    for (const bitrate of [MIN_BITRATE, MAX_BITRATE]) expect(p.store.begin(bitrate).all).toHaveLength(2);
  });

  test("a job is the project as it was when it began, whatever is saved meanwhile", async () => {
    const tone = wav("0.5*sin(2*PI*440*t)", 4);
    const p = await small(`music "tone.wav"\n${FOUR_SECONDS}`, { files: { "tone.wav": tone } });
    const before = p.store.begin(12e6);
    await draw(p, [before.missing[0]!]);

    // Other pictures, another length and no music.
    await writeFile(p.entry, 'project "renamed" 64x64 @30\nscene one for 6s:\n  rect 20 20\n');
    expect((await p.session.refresh()).segments).toHaveLength(3);
    const after = p.store.begin(12e6);
    expect(after.missing).toHaveLength(3);

    // A segment of the old version is still taken, under its own name, and the old version is what comes out.
    await draw(p, [before.missing[1]!]);
    const old = await p.store.finish(before.jobId);
    expect(basename(old.output)).toBe("small.mp4");
    expect(old.frames).toBe(120);
    expect(decodedLumas(tc, old.output)).toEqual(lumas(0, 120));
    expect(await streams(tc, old.output)).toEqual(["h264", "aac"]);

    await expect(p.store.finish(after.jobId)).rejects.toThrow(/X101 .*3 of 3/);
    await draw(p, after.missing);
    const fresh = await p.store.finish(after.jobId);
    expect(basename(fresh.output)).toBe("renamed.mp4");
    expect(fresh.frames).toBe(180);
    expect(await streams(tc, fresh.output)).toEqual(["h264"]);
  });

  test("what the caller does to the answer does not change the job", async () => {
    const p = await small(FOUR_SECONDS);
    const { jobId, all, missing } = p.store.begin(12e6);
    await draw(p, [...missing]);
    all.reverse();
    all[0]!.end = 3;
    missing.length = 0;
    expect(decodedLumas(tc, (await p.store.finish(jobId)).output)).toEqual(lumas(0, 120));
    expect(p.store.begin(12e6).all.map((s) => s.end)).toEqual([60, 120]);
  });

  test("the sources of a job can be found for as long as it is open, by their ids", async () => {
    const p = await fixture();
    const { sources } = p.session.state().timeline!;
    const still = Object.values(sources).find((s) => s.path === "media/still.png")!;
    expect(p.store.sourcePath(still.id)).toBeNull(); // no job
    p.store.begin(12e6);
    await writeFile(p.entry, (await readFile(p.entry, "utf8")).replace("image still:", "rect 10 10:"));
    await p.session.refresh();
    expect(p.session.sourcePath(still.id)).toBeNull(); // the project has moved on
    expect(p.store.sourcePath(still.id)).toBe(join(p.dir, "media", "still.png"));
    // Never other bytes than those the id stands for.
    await copyFile(join(p.dir, "media", "odd name ünï.png"), join(p.dir, "media", "still.png"));
    expect(p.store.sourcePath(still.id)).toBeNull();
    for (const id of ["", "0000000000000000", "missing:x", "../secret", "__proto__"]) expect(p.store.sourcePath(id), id).toBeNull();
  });

  test("music that is no longer the file the project was read with is refused before anything is drawn", async () => {
    const p = await small(`music "tone.wav"\n${FOUR_SECONDS}`, { files: { "tone.wav": wav("0.5*sin(2*PI*440*t)", 4) } });
    await writeFile(join(p.dir, "tone.wav"), wav("0.5*sin(2*PI*220*t)", 3));
    expect(() => p.store.begin(12e6)).toThrow(/X002 .*tone\.wav/);
    await p.session.refresh();
    const { jobId } = p.store.begin(12e6);
    await drawn(p);
    await rm(join(p.dir, "tone.wav"));
    const error = await failure(p.store.finish(jobId));
    expect(error.message).toMatch(/^X002 .*tone\.wav/);
    expect(error.message).not.toContain(p.dir);
    expect(await names(outDir(p))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// putSegment
// ---------------------------------------------------------------------------

describe("putSegment", () => {
  test("a hash that is not one, or that no export is waiting for, is refused and nothing is written", async () => {
    const p = await small(FOUR_SECONDS);
    const good = encodeSegment(tc, TINY);
    const hash = p.session.state().segments[0]!.hash;
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    // A segment of the project, and still nobody has begun to export it.
    await expect(p.store.putSegment(hash, good)).rejects.toThrow(/X102/);
    p.store.begin(12e6);
    const wrong = ["", "abc", hash.slice(1), `${hash}0`, hash.toUpperCase(), "0".repeat(64), `../${hash}`, `..\\..\\${hash}`, `${hash}\n`, `${hash.slice(0, 63)}g`, "__proto__", "constructor"];
    for (const name of wrong) {
      const error = await failure(p.store.putSegment(name, good));
      expect(error.code, name).toBe("X102");
    }
    expect(spawned).toEqual([]);
    expect(await names(segmentsDir(p))).toEqual([]);
    expect(await names(p.dir)).toEqual([".videoscript", "small.vs"].filter((name) => existsSync(join(p.dir, name))));

    await p.store.putSegment(hash, good);
    expect(await names(segmentsDir(p))).toEqual([`${hash}.mp4`]);
    expect(await readFile(segmentFile(p.session.cacheDir, hash))).toEqual(good);
  });

  test("anything but one H.264 picture of the right size, rate and length is refused, and says why", async () => {
    const p = await small(FOUR_SECONDS);
    const { hash } = p.store.begin(12e6).missing[0]!;
    const good = encodeSegment(tc, TINY);
    const cases: [string, Buffer, RegExp][] = [
      ["nothing", Buffer.alloc(0), /cannot be read/],
      ["noise", Buffer.from("not a video at all ".repeat(100)), /cannot be read/],
      ["a picture", await readFile(join(root, "tests", "media", "still.png")), /./],
      ["a sound", wav("sin(t)", 2), /./],
      ["another codec", encodeSegment(tc, { ...TINY, video: ["-c:v", "mpeg4"] }), /mpeg4/],
      ["another size", encodeSegment(tc, { ...TINY, width: 64, height: 128 }), /64x128.*64x64/],
      ["the size on its side", encodeSegment(tc, { ...TINY, width: 128, height: 64 }), /128x64/],
      ["another rate", encodeSegment(tc, { ...TINY, fps: 60 }), /1(\.0+)? s.*2(\.0+)? s/],
      ["a sound track", encodeSegment(tc, { ...TINY, sound: true }), /2 streams/],
      ["colour at full resolution", encodeSegment(tc, { ...TINY, video: ["-c:v", "libx264", "-pix_fmt", "yuv444p"] }), /yuv444p/],
      ["the header alone", good.subarray(0, 48), /./],
      ["half", good.subarray(0, good.length >> 1), /./],
      ["all but the last byte", good.subarray(0, good.length - 1), /cut short/],
      ["a byte too many", Buffer.concat([good, Buffer.from([0])]), /cut short/],
    ];
    for (const [what, data, why] of cases) {
      const error = await failure(p.store.putSegment(hash, data));
      expect(error.message, what).toMatch(/^X102 /);
      expect(error.message, what).toMatch(why);
      expect(error.message, what).not.toContain(p.dir);
      expect(error.message, what).not.toMatch(/[A-Za-z]:[\\/]/);
      expect(await names(segmentsDir(p)), what).toEqual([]);
    }
    expect(p.store.begin(12e6).missing).toHaveLength(2);
  });

  test("an upload cut anywhere is refused when its index comes first, as a browser writes it", async () => {
    // With the index at the front, a file that has lost its end still opens and still says it has every frame.
    const p = await small(FOUR_SECONDS);
    const { hash } = p.store.begin(12e6).missing[0]!;
    const whole = encodeSegment(tc, { ...TINY, video: [...H264, "-movflags", "+faststart"] });
    expect(boxes(whole)).toEqual(["ftyp", "moov", "free", "mdat"]);
    for (const lost of [1, 2, 7, 50, whole.length >> 2, whole.length >> 1]) {
      await expect(p.store.putSegment(hash, whole.subarray(0, whole.length - lost)), `${lost} bytes lost`).rejects.toThrow(/X102/);
    }
    // The right length, and the end of it never written.
    const holed = Buffer.from(whole);
    holed.fill(0, whole.length - (whole.length >> 2));
    await expect(p.store.putSegment(hash, holed)).rejects.toThrow(/X102/);
    expect(await names(segmentsDir(p))).toEqual([]);
    await p.store.putSegment(hash, whole);
    expect(p.store.begin(12e6).missing).toHaveLength(1);
  });

  test("two uploads of one segment at the same time leave one good file", async () => {
    const p = await small(FOUR_SECONDS);
    const { hash } = p.store.begin(12e6).missing[0]!;
    const one = encodeSegment(tc, TINY);
    const two = encodeSegment(tc, { ...TINY, video: [...H264, "-movflags", "+faststart"] });
    const other = storeOf(p.session); // as another program on the same project would be
    other.begin(12e6);
    await Promise.all([one, two, one, two, one, two].map((data, i) => (i % 3 === 0 ? other : p.store).putSegment(hash, data)));
    expect(await names(segmentsDir(p))).toEqual([`${hash}.mp4`]);
    const kept = await readFile(segmentFile(p.session.cacheDir, hash));
    expect(kept.equals(one) || kept.equals(two)).toBe(true);

    // A bad one beside a good one is refused on its own.
    const results = await Promise.allSettled([p.store.putSegment(hash, one), p.store.putSegment(hash, one.subarray(0, 400)), p.store.putSegment(hash, two)]);
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
    expect(await names(segmentsDir(p))).toEqual([`${hash}.mp4`]);
  });

  test("a rename the system refuses for a moment is tried again; one it keeps refusing is an error that leaves nothing", async () => {
    const p = await small(FOUR_SECONDS);
    const [a, b] = p.store.begin(12e6).missing as [Segment, Segment];
    let refusals = 0;
    const refuse = (code: string) => {
      refusals++;
      throw Object.assign(new Error(`${code}: operation not permitted, rename 'C:\\somewhere\\secret'`), { code });
    };
    disk.beforeRename = () => {
      if (refusals < 3) refuse(["EPERM", "EACCES", "EBUSY"][refusals]!);
    };
    await p.store.putSegment(a.hash, encodeSegment(tc, TINY));
    expect(refusals).toBe(3);
    expect(p.store.begin(12e6).missing).toEqual([b]);

    disk.beforeRename = () => refuse("EPERM");
    const error = await failure(p.store.putSegment(b.hash, encodeSegment(tc, { ...TINY, first: 60 })));
    expect(error.code).toBe("X003");
    expect(error.message).not.toContain("secret");
    expect(await names(segmentsDir(p))).toEqual([`${a.hash}.mp4`]);

    // Over a file that is there and good, a refusal is no loss.
    await p.store.putSegment(a.hash, encodeSegment(tc, TINY));
    expect(await names(segmentsDir(p))).toEqual([`${a.hash}.mp4`]);
  });

  test("what a program that died left half written is cleared away, and what one is still writing is not", async () => {
    const p = await small(FOUR_SECONDS);
    const { jobId, missing } = p.store.begin(12e6);
    const dead = startProcess(process.execPath, ["-e", ""], { windowsHide: true });
    await new Promise((resolve) => dead.once("close", resolve));
    const alive = startProcess(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { windowsHide: true });
    try {
      const half = encodeSegment(tc, TINY).subarray(0, 900);
      const left = `.vs-${dead.pid}-0123456789ab.part`;
      const writing = `.vs-${alive.pid}-0123456789ab.part`;
      const ancient = `.vs-${alive.pid}-ba9876543210.part`; // the number of a process is used again in time
      const notes = ["notes.part", ".vs-notes.part", `.vs-${dead.pid}-0123456789ab.part.txt`];
      for (const folder of [segmentsDir(p), outDir(p)]) {
        await mkdir(folder, { recursive: true });
        for (const name of [left, writing, ancient, ...notes]) await writeFile(join(folder, name), half);
        const longAgo = new Date(Date.now() - 3 * 24 * 3600 * 1000);
        await utimes(join(folder, ancient), longAgo, longAgo);
      }
      expect(p.store.begin(12e6).missing).toHaveLength(2); // none of them was ever taken for a segment

      await draw(p, missing);
      expect(await names(segmentsDir(p))).toEqual([writing, ...notes, ...missing.map((s) => `${s.hash}.mp4`)].sort());
      await p.store.finish(jobId);
      expect(await names(outDir(p))).toEqual([writing, ...notes, "small.mp4"].sort());
    } finally {
      alive.kill();
      await new Promise((resolve) => alive.once("close", resolve));
    }
  });
});

// ---------------------------------------------------------------------------
// finish: the picture
// ---------------------------------------------------------------------------

describe("finish", () => {
  test("a job nobody began, or that is long gone, is an error of its own and touches nothing", async () => {
    const p = await small(FOUR_SECONDS);
    for (const id of ["", "nope", "00000000-0000-0000-0000-000000000000", "__proto__"]) {
      const error = await failure(p.store.finish(id));
      expect(error.message, id).toMatch(/^X103 .*begin/);
    }
    const first = await drawn(p);
    for (let i = 0; i < 20; i++) p.store.begin(12e6);
    await expect(p.store.finish(first)).rejects.toThrow(/X103/);
    expect(await names(outDir(p))).toEqual([]);
  });

  test("a job can be finished twice, to the same file, byte for byte", async () => {
    const p = await small(`music "tone.wav"\n${FOUR_SECONDS}`, { files: { "tone.wav": wav("0.5*sin(2*PI*440*t)", 5) } });
    const jobId = await drawn(p);
    const a = await p.store.finish(jobId);
    const bytes = await readFile(a.output);
    await sleep(1100); // MP4 keeps time in whole seconds: a clock in the file would show
    const b = await p.store.finish(jobId);
    expect(b).toEqual(a);
    expect((await readFile(b.output)).equals(bytes)).toBe(true);
    expect(await names(outDir(p))).toEqual(["small.mp4"]);
  });

  test("the index comes first, so the file plays while it loads", async () => {
    const p = await small(FOUR_SECONDS);
    const { output } = await p.store.finish(await drawn(p));
    const parts = boxes(await readFile(output));
    expect(parts.indexOf("moov")).toBeGreaterThan(-1);
    expect(parts.indexOf("moov")).toBeLessThan(parts.indexOf("mdat"));
  });

  test("the picture is tagged BT.709 and keeps the range it was encoded in", async () => {
    // As Edge's hardware encoder writes it: full range, and the transfer curve of sRGB.
    const browser = [...H264, "-color_range", "pc", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1"];
    const tagged = { color_space: "bt709", color_primaries: "bt709", color_transfer: "bt709" };
    const a = await small(FOUR_SECONDS);
    const full = await a.store.finish(await drawn(a, { video: browser }));
    expect(streamInfo(tc, full.output)[0]).toMatchObject({ ...tagged, color_range: "pc" });

    // An encoder that says nothing about colour.
    const b = await small(FOUR_SECONDS);
    const silent = await b.store.finish(await drawn(b));
    expect(streamInfo(tc, silent.output)[0]).toMatchObject(tagged);
    expect(streamInfo(tc, silent.output)[0]!.color_range).not.toBe("pc");

    // One whose numbers mean something else: another name on them would change the colours.
    const c = await small(FOUR_SECONDS);
    const older = [...H264, "-color_range", "tv", "-colorspace", "smpte170m", "-color_primaries", "smpte170m", "-color_trc", "smpte170m"];
    const kept = await c.store.finish(await drawn(c, { video: older }));
    expect(streamInfo(tc, kept.output)[0]).toMatchObject({ color_space: "smpte170m", color_primaries: "smpte170m", color_transfer: "smpte170m" });
  });

  test("segments written in fragments join too", async () => {
    const p = await small(FOUR_SECONDS);
    const { output } = await p.store.finish(await drawn(p, { video: [...H264, "-movflags", "frag_keyframe+empty_moov"] }));
    expect(decodedLumas(tc, output)).toEqual(lumas(0, 120));
    // Found in the cache by a store that did not put it there.
    const later = storeOf(p.session);
    expect((await later.finish(later.begin(12e6).jobId)).frames).toBe(120);
  });

  test("segments with B-frames join frame for frame too", async () => {
    const p = await small("scene one for 5s:\n  rect 10 10");
    const video = ["-c:v", "libx264", "-preset", "medium", "-bf", "3", "-crf", "6", "-pix_fmt", "yuv420p"];
    const { output, frames, seconds } = await p.store.finish(await drawn(p, { video }));
    expect({ frames, seconds }).toEqual({ frames: 150, seconds: 5 });
    expect(decodedLumas(tc, output)).toEqual(lumas(0, 150));
    for (const [i, t] of shownAt(tc, output).entries()) expect(Math.abs(t - i / 30), `frame ${i}`).toBeLessThan(0.0005);
  });

  test("a frame rate that does not divide a second, and a last segment of one frame", async () => {
    const p = await small("scene one for 121f:\n  rect 10 10", { head: 'project "ntsc" 64x64 @29.97' });
    const begun = p.store.begin(12e6);
    expect(begun.all.map((s) => s.end - s.start)).toEqual([60, 60, 1]);
    await draw(p, begun.missing);
    const { output, frames, seconds } = await p.store.finish(begun.jobId);
    expect(frames).toBe(121);
    expect(Math.abs(seconds - 121 / 29.97)).toBeLessThan(0.002);
    expect(decodedLumas(tc, output)).toEqual(lumas(0, 121));
    for (const [i, t] of shownAt(tc, output).entries()) expect(Math.abs(t - i / 29.97), `frame ${i}`).toBeLessThan(0.002);
  });

  test("a segment that is a little short does not pull the next ones forward", async () => {
    const p = await small("scene one for 8s:\n  rect 10 10");
    // Each is short by four tenths of a frame, which is let through. Three of them add up to more than a frame.
    const { output } = await p.store.finish(await drawn(p, { fps: 30.2 }));
    const own = streamInfo(tc, segmentFile(p.session.cacheDir, p.session.state().segments[0]!.hash))[0]!;
    expect(Number(own.duration)).toBeCloseTo(60 / 30.2, 3);
    const times = shownAt(tc, output);
    expect(times).toHaveLength(240);
    for (const n of [0, 1, 2, 3]) expect(times[n * 60], `segment ${n}`).toBeCloseTo(n * 2, 3);
    expect(decodedLumas(tc, output)).toEqual(lumas(0, 240));
  });

  test("segments of two encoders are not joined: the older ones have to be drawn again", async () => {
    // FFmpeg joins these without a word into a file with the right number of frames and the wrong times.
    const p = await small("scene one for 6s:\n  rect 10 10");
    const { jobId, all } = p.store.begin(12e6);
    await draw(p, [all[0]!, all[2]!]);
    await sleep(30);
    await draw(p, [all[1]!], { video: ["-c:v", "libx264", "-preset", "medium", "-bf", "3", "-pix_fmt", "yuv420p", "-video_track_timescale", "90000"] });
    const error = await failure(p.store.finish(jobId));
    expect(error.message).toMatch(/^X101 .*2 of 3/);
    expect(p.store.begin(12e6).missing).toEqual([all[0], all[2]]);
    expect(await names(outDir(p))).toEqual([]);

    // Drawn by the encoder now in use, they join.
    await draw(p, [all[0]!, all[1]!, all[2]!]);
    expect(decodedLumas(tc, (await p.store.finish(jobId)).output)).toEqual(lumas(0, 180));
  });

  test("a file in the cache that is not the segment it should be is dropped and has to be drawn again", async () => {
    const p = await small("scene one for 6s:\n  rect 10 10");
    const jobId = await drawn(p);
    const { all } = p.store.begin(12e6);
    const file = (i: number) => segmentFile(p.session.cacheDir, all[i]!.hash);
    // One that is no video, one with a frame too few, and one whose index is whole and whose end is gone.
    const fast = [...H264, "-movflags", "+faststart"];
    const whole = encodeSegment(tc, { ...TINY, first: 120, video: fast });
    const spoil: [number, Buffer][] = [[0, Buffer.from("stand-in")], [1, encodeSegment(tc, { ...TINY, frames: 59 })], [2, whole.subarray(0, whole.length - (whole.length >> 2))]];
    for (const [i, bytes] of spoil) {
      const good = await readFile(file(i));
      await writeFile(file(i), bytes);
      // Also by a store that has never seen the file: a server started after the disk went wrong.
      const later = storeOf(p.session);
      for (const store of [p.store, later]) {
        await writeFile(file(i), bytes);
        const job = store === later ? later.begin(12e6).jobId : jobId;
        const error = await failure(store.finish(job));
        expect(error.message, `segment ${i}`).toMatch(/^X101 .*1 of 3/);
        expect(existsSync(file(i)), `segment ${i}`).toBe(false);
      }
      await writeFile(file(i), good);
    }
    expect((await p.store.finish(jobId)).frames).toBe(180);
  });
});

// ---------------------------------------------------------------------------
// finish: the music
// ---------------------------------------------------------------------------

describe("the music", () => {
  /** A second of silence, then a tone of loudness 0.5 / √2 to the end. */
  const late = (seconds: number) => wav("if(lt(t,1),0,0.5*sin(2*PI*440*t))", seconds);
  const TONE = 0.5 / Math.SQRT2;
  const HALF = 10 ** (-6 / 20);

  const lengths = (file: string) => {
    const [picture, sound] = streamInfo(tc, file);
    return { picture: Number(picture!.duration), sound: Number(sound!.duration), frames: Number(picture!.nb_read_frames) };
  };

  test("starts at its own time and is as loud as it is set, and a short song does not shorten the video", async () => {
    const p = await small(`music "late.wav" from 1s gain -6db\n${FOUR_SECONDS}`, { files: { "late.wav": late(3) } });
    const { output } = await p.store.finish(await drawn(p));
    const sound = samples(tc, output);
    // One second into the file is where the tone begins, so it is there from the first frame, and it lasts two seconds.
    for (const at of [0.05, 0.5, 1, 1.5, 1.8]) expect(loudness(sound, at, at + 0.15) / (TONE * HALF), `at ${at}`).toBeCloseTo(1, 1);
    expect(loudness(sound, 2.1, 3.9)).toBeLessThan(0.001);
    expect(lengths(output)).toEqual({ picture: 4, sound: 4, frames: 120 });
  });

  test("a long song stops with the picture", async () => {
    const p = await small(`music "late.wav"\n${FOUR_SECONDS}`, { files: { "late.wav": late(30) } });
    const { output, seconds } = await p.store.finish(await drawn(p));
    expect(seconds).toBe(4);
    expect(lengths(output)).toEqual({ picture: 4, sound: 4, frames: 120 });
    const sound = samples(tc, output);
    expect(loudness(sound, 0, 0.9)).toBeLessThan(0.001);
    expect(loudness(sound, 1.1, 3.9) / TONE).toBeCloseTo(1, 1);
  });

  test("a click lands on its frame", async () => {
    // One short click at 1.5 s of the file, which is 0.5 s of the video.
    const click = wav("if(between(t,1.5,1.51),0.9*sin(2*PI*1000*t),0)", 4);
    const p = await small(`music "click.wav" from 1s\n${FOUR_SECONDS}`, { files: { "click.wav": click } });
    const sound = samples(tc, (await p.store.finish(await drawn(p))).output);
    const onset = sound.findIndex((v) => Math.abs(v) > 0.3) / 48000;
    expect(Math.abs(onset - 0.5)).toBeLessThan(0.003);
  });

  test("music that has run out before the video begins leaves silence, as long as the picture", async () => {
    const p = await small(`music "late.wav" from 2.99s\n${FOUR_SECONDS}`, { files: { "late.wav": late(3) } });
    const real = p.session.state();
    // The language does not let a piece begin after the end of its music; the file format does.
    const past = await finishWith(p, real, [{ ...real.timeline!.audio[0]!, sourceIn: 60 }]);
    expect(lengths(past)).toEqual({ picture: 4, sound: 4, frames: 120 });
    expect(loudness(samples(tc, past), 0, 3.9)).toBeLessThan(0.0001);
  });

  test("two clips are mixed, each from its own frame", async () => {
    const p = await small(`music "late.wav" from 1s\n${FOUR_SECONDS}`, { files: { "late.wav": late(2) } });
    const real = p.session.state();
    const clip = real.timeline!.audio[0]!;
    // Each is one second of tone: one at the start, one from frame 60, at half the loudness.
    const output = await finishWith(p, real, [clip, { ...clip, start: 60, gainDb: -6 }]);
    const sound = samples(tc, output);
    expect(loudness(sound, 0.05, 0.9) / TONE).toBeCloseTo(1, 1);
    expect(loudness(sound, 1.1, 1.9)).toBeLessThan(0.001);
    expect(loudness(sound, 2.05, 2.9) / (TONE * HALF)).toBeCloseTo(1, 1);
    expect(loudness(sound, 3.1, 3.9)).toBeLessThan(0.001);
    expect(lengths(output)).toEqual({ picture: 4, sound: 4, frames: 120 });
  });

  /** Finishes an export of the project with other clips in its timeline than its script can ask for. */
  async function finishWith(p: Opened, state: ProjectState, audio: AudioClip[]): Promise<string> {
    const session = Object.create(p.session) as Session;
    session.state = () => ({ ...state, timeline: { ...state.timeline!, audio } });
    const store = storeOf(session);
    const jobId = await drawn({ ...p, session, store });
    return (await store.finish(jobId)).output;
  }

  test("is AAC in stereo at 48 kHz and 192 kbps, from a mono file at another rate, with cover art", async () => {
    const noisy = join(await mkdtemp(join(tmpdir(), "vs-noise-")), "noise.mp3");
    made.push(dirname(noisy));
    execFileSync(tc.ffmpeg, [
      "-v", "error", "-f", "lavfi", "-i", "anoisesrc=r=44100:d=8:a=0.4:c=pink:seed=1", "-f", "lavfi", "-i", "color=c=red:s=64x64:d=1:r=1", "-map", "0:a", "-map", "1:v",
      "-ac", "1", "-c:v", "mjpeg", "-disposition:v", "attached_pic", "-metadata", "title=Somebody's song", noisy,
    ], { windowsHide: true });
    const p = await small(`music "noise.mp3"\n${"scene one for 6s:\n  rect 10 10"}`, { files: { "noise.mp3": await readFile(noisy) } });
    const { output } = await p.store.finish(await drawn(p));
    const info = streamInfo(tc, output);
    expect(info.map((s) => s.codec_name)).toEqual(["h264", "aac"]); // the cover is not a second picture
    expect(info[1]).toMatchObject({ sample_rate: "48000", channels: 2 });
    expect(Number(info[1]!.bit_rate)).toBeGreaterThan(170_000);
    expect(Number(info[1]!.bit_rate)).toBeLessThan(215_000);
    expect((await readFile(output)).includes("Somebody's song")).toBe(false);
  });

  test("no music, no sound track", async () => {
    const p = await small(FOUR_SECONDS);
    const { output } = await p.store.finish(await drawn(p));
    expect(await streams(tc, output)).toEqual(["h264"]);
  });
});

// ---------------------------------------------------------------------------
// A part of the piece, and a draft
// ---------------------------------------------------------------------------

describe("a part of the piece", () => {
  const at = (segments: readonly Segment[]) => segments.map((s) => [s.index, s.start, s.end]);

  test("shares what it has in common with the whole piece, and with every other part", async () => {
    const p = await small("scene one for 6s:\n  rect 10 10:\n    pos 10% 50% -> 90% 50% over 6s ease linear");
    const whole = p.store.begin(12e6);
    const part = p.store.begin(12e6, { from: 45, to: 150 });
    expect(at(part.all)).toEqual([[0, 45, 60], [1, 60, 120], [2, 120, 150]]);
    expect(part.missing).toEqual(part.all);
    expect(part.all[1]).toEqual(whole.all[1]);
    // A shorter piece of a segment is not the segment.
    expect(new Set([...whole.all, ...part.all].map((s) => s.hash)).size).toBe(5);

    await draw(p, part.missing);
    expect(at(p.store.begin(12e6).missing)).toEqual([[0, 0, 60], [2, 120, 180]]);
    expect(at(p.store.begin(12e6, { from: 60, to: 180 }).missing)).toEqual([[2, 120, 180]]);
    expect(p.store.begin(12e6, { from: 45, to: 120 }).missing).toEqual([]);
    expect(at(p.store.begin(12e6, { to: 60 }).all)).toEqual([[0, 0, 60]]);
    expect(at(p.store.begin(12e6, { from: 120 }).all)).toEqual([[2, 120, 180]]);
  });

  test("has its own frames, from the first one on, and its own name", async () => {
    const p = await fixture();
    const { output, frames, seconds } = await p.store.finish(await drawn(p, {}, { from: 45, to: 150 }));
    expect(output).toBe(join(outDir(p), "mini-45-150.mp4"));
    expect([frames, seconds]).toEqual([105, 3.5]);
    expect(decodedLumas(tc, output)).toEqual(lumas(45, 150));
    for (const [i, t] of shownAt(tc, output).entries()) expect(Math.abs(t - i / 30), `frame ${i}`).toBeLessThan(0.0005);
    expect((await p.store.finish(await drawn(p, {}, { from: 0, to: 180 }))).output).toBe(join(outDir(p), "mini.mp4"));
    expect((await p.store.finish(await drawn(p, {}, { from: 120 }), join(p.dir, "end.mp4"))).output).toBe(join(p.dir, "end.mp4"));
    expect(await names(outDir(p))).toEqual(["mini-45-150.mp4", "mini.mp4"]);
  });

  test("has the music that the whole piece has there, to the sample", async () => {
    // Every moment of it sounds different: a tone that rises all the time.
    const rising = wav("0.5*sin(2*PI*(200+150*t)*t)", 12);
    const p = await small(`music "rising.wav" from 1s\nscene one for 8s:\n  rect 10 10`, { files: { "rising.wav": rising } });
    const whole = samples(tc, (await p.store.finish(await drawn(p))).output);
    const { output, seconds } = await p.store.finish(await drawn(p, {}, { from: 77, to: 200 }));
    expect(seconds).toBeCloseTo(123 / 30, 5);
    const part = samples(tc, output);
    const [picture, sound] = streamInfo(tc, output);
    expect(Math.abs(Number(sound!.duration) - Number(picture!.duration))).toBeLessThan(0.001);
    const first = (77 * 48000) / 30;
    /** How much louder the part is than what is left when the whole is taken from it, so many samples off. */
    const off = (by: number): number => {
      let left = 0;
      let all = 0;
      for (let i = 4800; i < 4800 * 30; i++) {
        left += (part[i]! - whole[first + i + by]!) ** 2;
        all += part[i]! ** 2;
      }
      return Math.sqrt(left / all);
    };
    // What AAC makes of the same sound in another place differs a little.
    expect(off(0)).toBeLessThan(0.02);
    for (const by of [-1, 1]) expect(off(by), String(by)).toBeGreaterThan(2 * off(0));
  });

  test("has a clip that begins in it, one that ended before it, and one that comes after it", async () => {
    const p = await small(`music "tone.wav"\nscene one for 8s:\n  rect 10 10`, { files: { "tone.wav": wav("0.5*sin(2*PI*440*t)", 1) } });
    const real = p.session.state();
    const clip = real.timeline!.audio[0]!;
    const session = Object.create(p.session) as Session;
    session.state = () => ({ ...real, timeline: { ...real.timeline!, audio: [clip, { ...clip, start: 90 }, { ...clip, start: 210 }] } });
    const store = storeOf(session);
    const { output } = await store.finish(await drawn({ ...p, session, store }, {}, { from: 60, to: 180 }));
    const sound = samples(tc, output);
    expect(loudness(sound, 0, 0.9)).toBeLessThan(0.001);
    expect(loudness(sound, 1.05, 1.95) / (0.5 / Math.SQRT2)).toBeCloseTo(1, 1);
    expect(loudness(sound, 2.1, 3.9)).toBeLessThan(0.001);
    expect(Number(streamInfo(tc, output)[1]!.duration)).toBeCloseTo(4, 3);
  });

  test("has at least one frame, and none that the piece has not: X104", async () => {
    const p = await small(FOUR_SECONDS);
    const said = (part: Part): string => {
      try {
        p.store.begin(12e6, part);
      } catch (error) {
        expect(error).toBeInstanceOf(VsError);
        return (error as VsError).message;
      }
      return "nothing";
    };
    expect(said({ from: 30, to: 30 })).toBe("X104 nothing to render: the part begins at frame 30 and ends before frame 30, so there is no frame in it");
    expect(said({ from: 60, to: 30 })).toBe("X104 nothing to render: the part begins at frame 60 and ends before frame 30, so there is no frame in it");
    expect(said({ from: 120 })).toBe("X104 nothing to render: the part begins at frame 120, and the piece has the frames 0 to 119");
    expect(said({ from: 0, to: 121 })).toBe("X104 nothing to render: the part ends before frame 121, and the piece has the frames 0 to 119");
    expect(said({ from: -1 })).toBe("X104 nothing to render: the part begins at frame -1, and the piece has the frames 0 to 119");
    for (const part of [{ from: 0.5 }, { to: 59.5 }, { from: NaN }]) expect(said(part)).toMatch(/^X104 /);
    expect(p.store.begin(12e6, { from: 119, to: 120 }).all).toHaveLength(1);
  });
});

describe("a draft", () => {
  test("is half as large, has segments of its own and never ends up in the video", async () => {
    const p = await fixture();
    const whole = p.store.begin(12e6);
    const draft = p.store.begin(12e6, { scale: 0.5 });
    expect(draft.missing.map((s) => [s.index, s.start, s.end])).toEqual([[0, 0, 60], [1, 60, 120], [2, 120, 180]]);
    expect(draft.all.some((s) => whole.all.some((w) => w.hash === s.hash))).toBe(false);

    // Neither is taken for the other.
    const full = encodeSegment(tc, { frames: 60 });
    expect((await failure(p.store.putSegment(draft.all[0]!.hash, full))).message).toMatch(/^X102 .*it is 1080x1920, not 540x960$/);
    await draw(p, draft.missing, { width: 540, height: 960 });
    const { output, frames } = await p.store.finish(draft.jobId);
    expect(output).toBe(join(outDir(p), "mini-draft.mp4"));
    expect(frames).toBe(180);
    expect(streamInfo(tc, output)[0]).toMatchObject({ width: 540, height: 960 });
    expect(await streams(tc, output)).toEqual(["h264", "aac"]);
    expect(p.store.begin(12e6).missing).toHaveLength(3);

    const { jobId, missing } = p.store.begin(12e6, { from: 90, to: 120, scale: 0.5 });
    await draw(p, missing, { width: 540, height: 960 });
    expect(basename((await p.store.finish(jobId)).output)).toBe("mini-90-120-draft.mp4");
  });

  test("of a piece whose half is no even number", async () => {
    const p = await small("scene one for 1s:\n  rect 10 10", { head: 'project "odd" 66x70 @30' });
    const { jobId, missing } = p.store.begin(12e6, { scale: 0.5 });
    await draw(p, missing, { width: 34, height: 36 });
    expect(streamInfo(tc, (await p.store.finish(jobId)).output)[0]).toMatchObject({ width: 34, height: 36 });
  });
});

// ---------------------------------------------------------------------------
// finish: the file
// ---------------------------------------------------------------------------

describe("the output file", () => {
  test("is named after the project, in letters any system takes", () => {
    const cases: [string, string][] = [
      ["mini", "mini"],
      ["Two words", "Two words"],
      ["v1.2 final", "v1.2 final"],
      ["Città ünï 日本語", "Città ünï 日本語"],
      ['a/b: "c"', "a_b_ _c_"],
      ["..\\..\\up", "_.._up"],
      ["a<b>c|d?e*f", "a_b_c_d_e_f"],
      ["tab\there\nand\0there\x7f", "tab_here_and_there_"],
      ["con", "_con"],
      ["NUL", "_NUL"],
      ["Com1", "_Com1"],
      ["lpt9.take two", "_lpt9.take two"],
      ["COM¹", "_COM¹"],
      ["CONOUT$", "_CONOUT$"],
      ["console", "console"],
      ["com10", "com10"],
      ["ends with a dot.", "ends with a dot"],
      ["  spaces  ", "spaces"],
      [".hidden", "hidden"],
      ["...", "video"],
      [" . . ", "video"],
      ["", "video"],
      ["\ud800 half a letter", "_ half a letter"],
    ];
    for (const [name, stem] of cases) expect(exportFileName(name), JSON.stringify(name)).toBe(`${stem}.mp4`);
    // Long names are cut to what a folder can hold, between letters and not inside one.
    for (const letter of ["x", "é", "字", "𝒳"]) {
      const cut = exportFileName(letter.repeat(400));
      expect(Buffer.byteLength(cut), letter).toBeLessThanOrEqual(200);
      expect(Buffer.byteLength(cut), letter).toBeGreaterThan(150);
      expect(cut.slice(0, -4).replaceAll(letter, ""), letter).toBe("");
    }
    // What tells a part or a draft from the whole is never cut off, so it is never written over the whole.
    expect(exportFileName("mini", "-45-150-draft")).toBe("mini-45-150-draft.mp4");
    expect(exportFileName("con", "-draft")).toBe("con-draft.mp4");
    expect(exportFileName("nul.", "-1-2")).toBe("nul-1-2.mp4");
    expect(exportFileName("nul.x", "-1-2")).toBe("_nul.x-1-2.mp4");
    for (const letter of ["x", "字"]) {
      const cut = exportFileName(letter.repeat(400), "-45-150-draft");
      expect(cut.endsWith("-45-150-draft.mp4"), letter).toBe(true);
      expect(Buffer.byteLength(cut), letter).toBeLessThanOrEqual(200);
      expect(Buffer.byteLength(cut), letter).toBeGreaterThan(190);
    }
    // A name made safe is safe: making it again changes nothing.
    for (const [name] of cases) expect(exportFileName(exportFileName(name).slice(0, -4)), JSON.stringify(name)).toBe(exportFileName(name));
  });

  test("awkward project names give a real file in the out folder, and nothing outside it", async () => {
    const wanted: [string, string][] = [["con", "_con.mp4"], ['a/b: \\"c\\"', "a_b_ _c_.mp4"], ["...", "video.mp4"], ["日本語 ünï", "日本語 ünï.mp4"], ["..\\\\..\\\\up", "_.._up.mp4"], ["100% %d %03d", "100% %d %03d.mp4"]];
    for (const [written, file] of wanted) {
      const p = await small("scene one for 1s:\n  rect 10 10", { head: `project "${written}" 64x64 @30` });
      const { output, frames } = await p.store.finish(await drawn(p));
      expect(output, written).toBe(join(outDir(p), file));
      expect(frames, written).toBe(30);
      expect(await names(outDir(p)), written).toEqual([file]);
      expect((await names(p.dir)), written).toEqual([".videoscript", "small.vs"]);
    }
  });

  test("a project in a folder with spaces, a quote and other letters", async () => {
    const tone = wav("0.5*sin(2*PI*440*t)", 5);
    for (const folder of ["Bob's  “cut” ünï 日本 100% #1 [a],b;c=d", "it''s 'quoted'", "\u0438\u043c\u044f"]) {
      const p = await small(`music "my 'song' é.wav"\n${FOUR_SECONDS}`, { folder, files: { "my 'song' é.wav": tone } });
      const { output, frames } = await p.store.finish(await drawn(p));
      expect(output, folder).toBe(join(p.dir, ".videoscript", "out", "small.mp4"));
      expect(frames, folder).toBe(120);
      expect(decodedLumas(tc, output), folder).toEqual(lumas(0, 120));
      expect(await streams(tc, output), folder).toEqual(["h264", "aac"]);
    }
  });

  test("a caller in Node can put it anywhere, and the folder is made", async () => {
    const p = await small(FOUR_SECONDS);
    const jobId = await drawn(p);
    const out = join(p.dir, "somewhere else", "it's here", "final cut.mp4");
    const r = await p.store.finish(jobId, out);
    expect(r.output).toBe(out);
    expect(await names(dirname(out))).toEqual(["final cut.mp4"]);
    expect(await names(outDir(p))).toEqual([]);
    // A path that is not written in full is taken from the working directory, and comes back in full.
    const relative = `vs-export-test-${process.pid}.mp4`;
    try {
      const here = await p.store.finish(jobId, relative);
      expect(isAbsolute(here.output)).toBe(true);
      expect(here.output).toBe(join(process.cwd(), relative));
    } finally {
      await rm(join(process.cwd(), relative), { force: true });
    }
  });

  test("a place that cannot be written is X003, says so in words, and leaves nothing", async () => {
    const p = await small(FOUR_SECONDS);
    const jobId = await drawn(p);
    await mkdir(join(outDir(p), "small.mp4"), { recursive: true });
    await writeFile(join(outDir(p), "small.mp4", "keep.txt"), "mine");
    const folder = await failure(p.store.finish(jobId));
    expect(folder.message).toBe('X003 cannot write ".videoscript/out/small.mp4": it is a folder');
    expect(await names(outDir(p))).toEqual(["small.mp4"]);
    expect(await names(join(outDir(p), "small.mp4"))).toEqual(["keep.txt"]);

    await writeFile(join(p.dir, "file"), "a file where a folder has to be");
    expect((await failure(p.store.finish(jobId, join(p.dir, "file", "x.mp4")))).message).toMatch(/^X003 cannot write .*x\.mp4": /);
  });

  test("an export that fails leaves the one before it as it was", async () => {
    const p = await small(`music "tone.wav"\n${FOUR_SECONDS}`, { files: { "tone.wav": wav("0.5*sin(2*PI*440*t)", 5) } });
    const jobId = await drawn(p);
    const { output } = await p.store.finish(jobId);
    const before = await readFile(output);

    // FFmpeg fails half way: what it is given for music is, at the last moment, not sound.
    const broken = { ...tc, ffmpeg: process.execPath };
    const store = new ExportStore(p.session, broken);
    stores.push(store);
    const error = await failure(store.finish(store.begin(12e6).jobId));
    expect(error.message).toMatch(/^X003 cannot write "\.videoscript\/out\/small\.mp4": /);
    expect(error.message).not.toMatch(/[A-Za-z]:[\\/]/);
    expect(await names(outDir(p))).toEqual(["small.mp4"]);
    expect((await readFile(output)).equals(before)).toBe(true);
    // The segments were not to blame, and are kept.
    expect(p.store.begin(12e6).missing).toEqual([]);

    // An FFmpeg that is not there is the toolchain's fault and is said to be.
    const absent = new ExportStore(p.session, { ...tc, ffmpeg: join(p.dir, "no-ffmpeg.exe") });
    stores.push(absent);
    const missing = await failure(absent.finish(absent.begin(12e6).jobId));
    expect(missing.code).toBe("X001");
    expect(missing.message).not.toContain(p.dir);
    expect((await readFile(output)).equals(before)).toBe(true);
    expect(await names(outDir(p))).toEqual(["small.mp4"]);
  });

  test.skipIf(!windows)("an output that is open in a player is not touched, and the message says what to do", async () => {
    const p = await small(FOUR_SECONDS);
    const jobId = await drawn(p);
    const { output } = await p.store.finish(jobId);
    const before = await stat(output);
    const letGo = await hold(output);
    try {
      const error = await failure(p.store.finish(jobId));
      expect(error.message).toMatch(/^X003 cannot write "\.videoscript\/out\/small\.mp4": .*open in another program/);
      expect(await names(outDir(p))).toEqual(["small.mp4"]);
      expect((await stat(output)).mtimeMs).toBe(before.mtimeMs);
      // A segment that is being read by an export is left as it is: the bytes under its name are as good.
      const { hash } = p.store.begin(12e6).all[0]!;
      const release = await hold(segmentFile(p.session.cacheDir, hash));
      try {
        await p.store.putSegment(hash, encodeSegment(tc, TINY));
        expect(await names(segmentsDir(p))).toHaveLength(2);
      } finally {
        await release();
      }
    } finally {
      await letGo();
    }
    expect((await p.store.finish(jobId)).frames).toBe(120);
  });

  test("two exports finishing at once both come out whole", async () => {
    const p = await small(FOUR_SECONDS);
    const jobId = await drawn(p);
    const again = p.store.begin(12e6).jobId;
    const [a, b, c] = await Promise.all([p.store.finish(jobId), p.store.finish(again), p.store.finish(jobId, join(p.dir, "copy.mp4"))]);
    expect([a.frames, b.frames, c.frames]).toEqual([120, 120, 120]);
    expect(await names(outDir(p))).toEqual(["small.mp4"]);
    expect(decodedLumas(tc, a.output)).toEqual(lumas(0, 120));
  });
});

// ---------------------------------------------------------------------------
// Stopping
// ---------------------------------------------------------------------------

describe("close", () => {
  /** Resolves once the store has started `program`, and gives the process. */
  async function started(program: string): Promise<ChildProcess> {
    for (let i = 0; i < 2000; i++) {
      const found = spawned.find((s) => s.program === program && isRunning(s.child));
      if (found !== undefined) return found.child;
      await sleep(2);
    }
    throw new Error("it was never started");
  }

  test("stops FFmpeg in the middle of an export and clears up before it resolves", async () => {
    const p = await small(`music "tone.wav"\n${"scene one for 30s:\n  rect 10 10"}`, { files: { "tone.wav": wav("0.5*sin(2*PI*440*t)", 30) } });
    const begun = p.store.begin(12e6);
    const { output } = await p.store.finish(await drawn(p));
    const before = await readFile(output);
    const run = p.store.finish(begun.jobId).then(() => "finished", (e: unknown) => String(e));
    spawned.length = 0;
    const child = await started(tc.ffmpeg);
    await p.store.close();
    expect(isRunning(child)).toBe(false);
    expect(child.killed).toBe(true); // stopped, and not waited for
    expect(await run).toMatch(/closed/);
    expect(await names(outDir(p))).toEqual(["small.mp4"]);
    expect((await readFile(output)).equals(before)).toBe(true);
  });

  test("stops a segment being checked, which is then not in the cache; after it nothing starts", async () => {
    const p = await small(FOUR_SECONDS);
    const { jobId, missing } = p.store.begin(12e6);
    const run = p.store.putSegment(missing[0]!.hash, encodeSegment(tc, TINY)).then(() => "stored", (e: unknown) => String(e));
    await started(tc.ffprobe);
    await p.store.close();
    expect(await run).toMatch(/closed/);
    expect(await names(segmentsDir(p))).toEqual([]);
    spawned.length = 0;
    await expect(p.store.putSegment(missing[0]!.hash, encodeSegment(tc, TINY))).rejects.toThrow(/closed/);
    await expect(p.store.finish(jobId)).rejects.toThrow(/closed/);
    expect(() => p.store.begin(12e6)).toThrow(/closed/);
    expect(spawned).toEqual([]);
    await p.store.close(); // twice is once
  });
});

test("the package exports the store", () => {
  expect(api.ExportStore).toBe(ExportStore);
  expect(api.segmentFile).toBe(segmentFile);
  expect(api.exportFileName).toBe(exportFileName);
  expect([api.MIN_BITRATE, api.MAX_BITRATE]).toEqual([MIN_BITRATE, MAX_BITRATE]);
  expect(DEFAULT_EXPORT_SETTINGS.bitrate).toBe(12_000_000);
  expect(DEFAULT_EXPORT_SETTINGS.bitrate).toBeGreaterThan(MIN_BITRATE);
});
