import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { encodeSegment, lumaOf, type Shape } from "../test/segments.js";
import { main } from "./cli.js";
import { findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

// `vs sheet` on small videos whose every frame is one flat grey that says which frame it is (`test/segments.ts`). So
// what is on a sheet is read back from its pixels, and not from what the command says it did.

vi.setConfig({ testTimeout: 60_000 });

const root = fileURLToPath(new URL("../../../", import.meta.url));

let tc: Toolchain;
let dir: string;

beforeAll(() => {
  process.env.VIDEOSCRIPT_DATA = resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata"));
  tc = findToolchain(process.env.VIDEOSCRIPT_DATA);
});
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "vs-sheet-"));
});
afterEach(() => rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

async function run(...args: string[]): Promise<{ code: number; lines: string[] }> {
  const lines: string[] = [];
  return { code: await main(["sheet", ...args], (line) => lines.push(line)), lines };
}

const SMALL: Shape = { frames: 60, width: 96, height: 54 };

async function video(name: string, shape: Partial<Shape> = {}): Promise<string> {
  const file = join(dir, name);
  await mkdir(join(file, ".."), { recursive: true });
  await writeFile(file, encodeSegment(tc, { ...SMALL, ...shape }));
  return file;
}

const outDir = () => join(dir, ".videoscript", "out");
const names = async (folder: string) => (existsSync(folder) ? (await readdir(folder)).sort() : []);

interface Tile {
  x: number;
  y: number;
  width: number;
  height: number;
  /** The frame it shows, by its grey: over again after 200. */
  frame: number;
  /** Where the label has its light pixels, as a text, to be compared with another label. */
  label: string;
}

/** The tiles of a sheet in reading order, found by the colour of what is between them. */
async function tilesOf(file: string): Promise<{ width: number; height: number; tiles: Tile[] }> {
  const { width, height, data } = PNG.sync.read(await readFile(file));
  const at = (x: number, y: number) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)];
  const between = at(0, 0).join();
  /** The stretches of a line of pixels that are not the colour in between. */
  const stretches = (length: number, isGap: (i: number) => boolean): [number, number][] => {
    const found: [number, number][] = [];
    for (let i = 0; i < length; i++) {
      if (isGap(i)) continue;
      const last = found.at(-1);
      if (last !== undefined && last[1] === i) last[1] = i + 1;
      else found.push([i, i + 1]);
    }
    return found;
  };
  const firstRow = Array.from({ length: height }, (_, y) => y).find((y) => at(width >> 1, y).join() !== between || at(8, y).join() !== between)!;
  const columns = stretches(width, (x) => at(x, firstRow).join() === between);
  const rows = stretches(height, (y) => at(columns[0]![0], y).join() === between);
  const tiles: Tile[] = [];
  for (const [top, bottom] of rows) {
    for (const [left, right] of columns) {
      const [r, g, b] = at(right - 3, bottom - 3) as [number, number, number];
      if ([r, g, b].join() === between) continue; // no tile here: the last row is not full
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(2);
      let label = "";
      for (let y = top; y < (top + bottom) / 2; y++) for (let x = left; x < right; x++) if (at(x, y)[0]! > 235 && r < 200) label += `${x - left},${y - top};`;
      tiles.push({ x: left, y: top, width: right - left, height: bottom - top, frame: Math.round((g * 219) / 255) + 16, label });
    }
  }
  return { width, height, tiles };
}

/** The greys of these frames, give or take the one that is lost in turning them into a picture and back. */
function expectFrames(tiles: Tile[], frames: number[]): void {
  expect(tiles).toHaveLength(frames.length);
  for (const [i, frame] of frames.entries()) expect(Math.abs(tiles[i]!.frame - lumaOf(frame)), `tile ${i}, frame ${frame}`).toBeLessThanOrEqual(1);
}

const steps = (from: number, to: number, every: number) => Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every);

describe("vs sheet of an .mp4", () => {
  test("shows some forty frames spread over all of it, the first one first", async () => {
    const file = await video("halo one.mp4", { frames: 518 });
    const r = await run(file);
    const sheet = join(outDir(), "halo one-sheet.png");
    expect(r).toEqual({ code: 0, lines: ["every 13th frame, 0 to 517", sheet] });
    expect(await names(outDir())).toEqual(["halo one-sheet.png"]);
    const { width, height, tiles } = await tilesOf(sheet);
    expectFrames(tiles, steps(0, 517, 13));
    expect(width).toBeLessThanOrEqual(2000);
    expect(height).toBeLessThanOrEqual(2000);
    // The shape of the video, and in rows.
    for (const tile of tiles) expect(tile.width / tile.height).toBeCloseTo(96 / 54, 1);
    expect(tiles[1]!.y).toBe(tiles[0]!.y);
    expect(tiles[1]!.x).toBeGreaterThan(tiles[0]!.x);
  });

  test("a video shorter than that has all its frames on it", async () => {
    const { lines } = await run(await video("short.mp4", { frames: 7 }));
    expect(lines[0]).toBe("every frame, 0 to 6");
    expectFrames((await tilesOf(lines[1]!)).tiles, steps(0, 6, 1));
  });

  test("every tile says which frame of the video it is, not which tile", async () => {
    const file = await video("long.mp4", { frames: 180 });
    const all = await tilesOf((await run(file, "--from", "0f", "--to", "23f", "--every", "1", "-o", join(dir, "all.png"))).lines[1]!);
    const some = await tilesOf((await run(file, "--from", "0f", "--to", "161f", "--every", "7", "-o", join(dir, "some.png"))).lines[1]!);
    const later = await tilesOf((await run(file, "--from", "14f", "--to", "37f", "--every", "1", "-o", join(dir, "later.png"))).lines[1]!);
    expect([all, some, later].map(({ tiles }) => tiles.length)).toEqual([24, 24, 24]);
    for (const { label, height } of all.tiles) {
      // A number that can be read: more than a few light pixels, in the upper half.
      expect(label.split(";").length).toBeGreaterThan(8);
      expect(Math.max(...label.split(";").slice(0, -1).map((pixel) => Number(pixel.split(",")[1])))).toBeLessThan(height / 2);
    }
    expect(new Set(all.tiles.map((tile) => tile.label)).size).toBe(24);
    for (const frame of [0, 7, 14, 21]) expect(some.tiles[frame / 7]!.label, `frame ${frame}`).toBe(all.tiles[frame]!.label);
    for (const frame of [14, 20, 23]) expect(later.tiles[frame - 14]!.label, `frame ${frame}`).toBe(all.tiles[frame]!.label);
  });

  test("--every, --from and --to choose the frames; a time is in frames or in seconds", async () => {
    const file = await video("part.mp4", { frames: 180 });
    for (const [args, said, frames] of [
      [["--every", "10"], "every 10th frame, 0 to 179", steps(0, 179, 10)],
      [["--every", "2", "--from", "1s", "--to", "1.5s"], "every 2nd frame, 30 to 45", steps(30, 45, 2)],
      [["--from", "@100f", "--to", "103f"], "every frame, 100 to 103", steps(100, 103, 1)],
      [["--every", "33", "--from", "500ms"], "every 33rd frame, 15 to 179", steps(15, 179, 33)],
      // The end of a video is where the frame after its last one would start.
      [["--every", "21", "--to", "6s"], "every 21st frame, 0 to 179", steps(0, 179, 21)],
    ] as const) {
      const r = await run(file, ...args);
      expect(r.lines[0], args.join(" ")).toBe(said);
      expectFrames((await tilesOf(r.lines[1]!)).tiles, [...frames]);
    }
  });

  test("more than sixty go on more sheets, evenly, and an older set does not mix with a newer one", async () => {
    const file = await video("many.mp4", { frames: 180 });
    const first = await run(file, "--every", "1");
    const sheets = ["many-sheet-01.png", "many-sheet-02.png", "many-sheet-03.png"].map((name) => join(outDir(), name));
    expect(first).toEqual({ code: 0, lines: ["every frame, 0 to 179", ...sheets] });
    for (const [i, sheet] of sheets.entries()) {
      const { width, tiles } = await tilesOf(sheet);
      expect(width).toBeLessThanOrEqual(2000);
      expectFrames(tiles, steps(i * 60, i * 60 + 59, 1));
    }
    // 61 are two sheets of about thirty, and not a full one with one tile after it.
    const second = await run(file, "--every", "1", "--to", "60f");
    expect(second.lines.slice(1)).toEqual(sheets.slice(0, 2));
    expect((await tilesOf(sheets[0]!)).tiles).toHaveLength(31);
    expectFrames((await tilesOf(sheets[1]!)).tiles, steps(31, 60, 1));
    expect(await names(outDir())).toEqual(["many-sheet-01.png", "many-sheet-02.png"]);
    await run(file);
    expect(await names(outDir())).toEqual(["many-sheet.png"]);
  });

  describe("--row", () => {
    /** The frames of a sheet, row by row, each with the column it stands in. */
    const rowsOf = async (path: string): Promise<{ tiles: Tile[]; rows: Tile[][] }> => {
      const { tiles } = await tilesOf(path);
      const rows = [...new Set(tiles.map(({ y }) => y))].map((y) => tiles.filter((tile) => tile.y === y));
      // Whatever begins a row stands under what began the one before it, and every row goes on without a gap.
      const step = tiles[1]!.x - tiles[0]!.x;
      for (const row of rows) for (const [i, tile] of row.entries()) expect(tile.x).toBe(tiles[0]!.x + i * step);
      return { tiles, rows };
    };

    test("begins a new row whenever so much time has gone by, with every frame of it", async () => {
      const file = await video("beat.mp4");
      const r = await run(file, "--row", "12f");
      expect(r).toEqual({ code: 0, lines: ["every frame, 0 to 59, a row for each 12f", join(outDir(), "beat-sheet.png")] });
      const { tiles, rows } = await rowsOf(r.lines[1]!);
      expectFrames(tiles, steps(0, 59, 1));
      expect(rows.map((row) => row.length)).toEqual([12, 12, 12, 12, 12]);
      expect(tiles[0]!.width / tiles[0]!.height).toBeCloseTo(96 / 54, 1);
      // From where it is told to begin, up to where it is told to end.
      const part = await run(file, "--row", "0.2s", "--from", "10f", "--to", "30f");
      expect(part.lines[0]).toBe("every frame, 10 to 30, a row for each 0.2s");
      const some = await rowsOf(part.lines[1]!);
      expectFrames(some.tiles, steps(10, 30, 1));
      expect(some.rows.map((row) => row.length)).toEqual([6, 6, 6, 3]);
    });

    test("stays in step with a length that is not a whole number of frames", async () => {
      const file = await video("swing.mp4");
      // 7.5 frames: the rows begin at 0, 7.5, 15, 22.5 and so on, on the frame that is nearest.
      const r = await run(file, "--row", "250ms");
      const { tiles, rows } = await rowsOf(r.lines[1]!);
      expectFrames(tiles, steps(0, 59, 1));
      expect(rows.map((row) => row.length)).toEqual([8, 7, 8, 7, 8, 7, 8, 7]);
      // Their numbers are those of the frames, blank places or not: as on a sheet of the same size without any.
      const whole = await tilesOf((await run(file, "--row", "8f", "-o", join(dir, "whole.png"))).lines[1]!);
      for (const frame of [0, 7, 8, 14, 15, 37, 59]) expect(tiles[frame]!.label, `frame ${frame}`).toBe(whole.tiles[frame]!.label);
    });

    test("leaves out as many frames as it takes to have some twelve in a row, or as it is told", async () => {
      const file = await video("fast.mp4", { frames: 120 });
      const usual = await run(file, "--row", "1s");
      expect(usual.lines[0]).toBe("every 3rd frame, 0 to 119, a row for each 1s");
      const { tiles, rows } = await rowsOf(usual.lines[1]!);
      expectFrames(tiles, steps(0, 119, 3));
      expect(rows.map((row) => row.length)).toEqual([10, 10, 10, 10]);
      // Every row begins at its own first frame, however many are left out: 0, 10, 20, and not 0, 12, 20.
      const told = await rowsOf((await run(file, "--row", "10f", "--every", "4", "--to", "39f")).lines[1]!);
      expectFrames(told.tiles, [0, 4, 8, 10, 14, 18, 20, 24, 28, 30, 34, 38]);
    });

    test("puts whole rows on more sheets, evenly", async () => {
      const file = await video("rows.mp4", { frames: 185 });
      const { lines } = await run(file, "--row", "6f");
      expect(lines.slice(1).map((path) => basename(path))).toEqual(["rows-sheet-01.png", "rows-sheet-02.png"]);
      const [first, second] = [await rowsOf(lines[1]!), await rowsOf(lines[2]!)];
      expect([first.rows.length, second.rows.length]).toEqual([16, 15]);
      expectFrames([...first.tiles, ...second.tiles], steps(0, 184, 1));
      for (const path of lines.slice(1)) for (const side of await tilesOf(path).then(({ width, height }) => [width, height])) expect(side).toBeLessThanOrEqual(2000);
    });

    test("has room for three rows of a tall picture at least, so that they can be compared", async () => {
      const file = await video("tall.mp4", { frames: 7, width: 54, height: 960 });
      const { lines } = await run(file, "--row", "2f");
      expect(lines.slice(1).map((path) => basename(path))).toEqual(["tall-sheet-01.png", "tall-sheet-02.png"]);
      const { rows, tiles } = await rowsOf(lines[1]!);
      expect(rows.map((row) => row.length)).toEqual([2, 2]);
      expect(tiles[0]!.height).toBeGreaterThan(640);
      expect((await rowsOf((await run(file, "--row", "2f", "--to", "5f")).lines[1]!)).rows.map((row) => row.length)).toEqual([2, 2, 2]);
    });

    test("says what is wrong with a length", async () => {
      const file = await video("w.mp4");
      for (const [args, said] of [
        [["--row", "1b"], '"1b" is in beats, and a video has no tempo: name its .vs file'],
        [["--row", "9"], '"9" is not a length of time: write 1b for a beat, 1bar, 0.5s or 12f'],
        [["--row", "@9f"], '"@9f" is not a length of time: write 1b for a beat, 1bar, 0.5s or 12f'],
        [["--row", "1f"], '"--row 1f" is 1 frame: a row has 2 or more'],
        [["--row", "60f", "--every", "2"], '"--row 60f" with every 2nd frame has 30 frames side by side, and there is room for 24: write --every 3, or a shorter row'],
        [["--row", "9f", "--at", "3f"], '"--at" is one frame: it cannot be used with "--every", "--row", "--from" or "--to"'],
      ] as const) {
        const r = await run(file, ...args);
        expect(r.code, args.join(" ")).toBe(2);
        expect(r.lines[0], args.join(" ")).toBe(said);
      }
      expect(existsSync(outDir())).toBe(false);
    });
  });

  test("--at is that one frame at full size, with nothing written on it", async () => {
    const file = await video("one.mp4", { frames: 60, width: 320, height: 180 });
    await run(file);
    for (const [time, frame] of [["12f", 12], ["1.5s", 45], ["@59f", 59], ["2s", 59]] as const) {
      const picture = join(outDir(), `one-frame-${frame}.png`);
      expect(await run(file, "--at", time), time).toEqual({ code: 0, lines: [`frame ${frame}`, picture] });
      const { width, height, data } = PNG.sync.read(await readFile(picture));
      expect([width, height]).toEqual([320, 180]);
      const greys = new Set(Array.from({ length: width * height }, (_, i) => data[i * 4]!));
      expect(greys.size).toBe(1);
      expect(Math.abs(Math.round(([...greys][0]! * 219) / 255) + 16 - lumaOf(frame))).toBeLessThanOrEqual(1);
    }
    // Looking closer at a frame does not cost the sheet it was found on.
    expect(await names(outDir())).toEqual(["one-frame-12.png", "one-frame-45.png", "one-frame-59.png", "one-sheet.png"]);
  });

  test("a video in the folder of outputs gets its sheets there too, under any name and however deep", async () => {
    const below = join(...Array.from({ length: 5 }, (_, i) => `a folder whose name is a good deal longer than most, ünï, ${i}`), ".videoscript", "out");
    const file = await video(join(below, "50% off, it's %d [1].mp4"), { frames: 5 });
    const r = await run(file);
    expect(r).toEqual({ code: 0, lines: ["every frame, 0 to 4", join(dir, below, "50% off, it's %d [1]-sheet.png")] });
    expectFrames((await tilesOf(r.lines[1]!)).tiles, steps(0, 4, 1));
  });

  test("a video that does not say how many frames it has is counted", async () => {
    const file = await video("whole.mp4", { frames: 33 });
    const parts = join(dir, "parts.mp4");
    expect(spawnSync(tc.ffmpeg, ["-v", "error", "-i", file, "-c", "copy", "-movflags", "frag_keyframe+empty_moov", parts], { windowsHide: true }).status).toBe(0);
    const { lines } = await run(parts, "--every", "4");
    expect(lines[0]).toBe("every 4th frame, 0 to 32");
    expectFrames((await tilesOf(lines[1]!)).tiles, steps(0, 32, 4));
  });

  test("-o names the file, and nobody else's picture is replaced", async () => {
    const file = await video("o.mp4", { frames: 130 });
    const target = join(dir, "notes", "look.png");
    expect((await run(file, "-o", target)).lines[1]).toBe(target);
    expect((await run(file, "--every", "1", "-o", target)).lines.slice(1).map((path) => basename(path))).toEqual(["look-01.png", "look-02.png", "look-03.png"]);
    // Only the names nobody chose are cleaned up: a picture that was named on the command line may be one to keep.
    expect(await names(join(dir, "notes"))).toEqual(["look-01.png", "look-02.png", "look-03.png", "look.png"]);
    const mine = join(dir, "notes", "mine.png");
    await writeFile(mine, "mine");
    const refused = await run(file, "-o", mine);
    expect(refused.code).toBe(2);
    expect(refused.lines.at(-1)).toBe(`X003 cannot write "${mine}": a picture that "vs sheet" did not make has this name: move it, or name another file with -o`);
    expect(await readFile(mine, "utf8")).toBe("mine");
    expect(await names(join(dir, "notes"))).toEqual(["look-01.png", "look-02.png", "look-03.png", "look.png", "mine.png"]);
    // The project's folder of outputs may lead somewhere else.
    await mkdir(join(dir, ".videoscript"));
    await symlink(join(dir, "notes"), outDir(), "junction");
    await copyFile(mine, join(dir, "notes", "o-sheet.png"));
    expect((await run(file)).code).toBe(2);
    expect(await readFile(join(dir, "notes", "o-sheet.png"), "utf8")).toBe("mine");
  });

  test("a wrong command line says what is wrong, and a file without a picture that it has none", async () => {
    const file = await video("w.mp4", { frames: 60 });
    for (const [args, said] of [
      [["--every", "0"], /^"--every" takes a whole number from 1, not "0"/],
      [["--every", "1.5"], /^"--every" takes a whole number from 1/],
      [["--from", "40f", "--to", "20f"], /^"--from" is frame 40 and "--to" frame 20/],
      [["--at", "3f", "--every", "2"], /^"--at" is one frame/],
      [["-o", join(dir, "x.jpg")], /^a sheet is a PNG: "-o" takes a path that ends in \.png/],
      [["--from", "hit"], /^"hit" is not a time of a video: write 12f or 1\.5s/],
      [["--from", "12"], /^"12" is not a time of a video/],
      [["--at", "61f"], /^"61f" is frame 61, and the video has the frames 0 to 59/],
    ] as const) {
      const r = await run(file, ...args);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.lines[0], args.join(" ")).toMatch(said);
    }
    expect((await run(join(dir, "nope.mp4"))).lines[0]).toMatch(/^X002 cannot read ".*nope\.mp4": the file does not exist/);
    await writeFile(join(dir, "text.mp4"), "no video at all");
    spawnSync(tc.ffmpeg, ["-v", "error", "-f", "lavfi", "-i", "sine=duration=1", "-c:a", "aac", join(dir, "sound.mp4")], { windowsHide: true });
    for (const name of ["text.mp4", "sound.mp4"]) {
      const r = await run(join(dir, name));
      expect(r.code, name).toBe(2);
      expect(r.lines.at(-1), name).toMatch(/^X301 no video to take frames from: ".*" has no picture that FFmpeg can read/);
    }
    expect(existsSync(outDir())).toBe(false);
  });

  test("one that is stopped leaves the sheets there were, and nothing of its own", async () => {
    const file = await video("stop.mp4", { frames: 180 });
    const sheet = (await run(file)).lines[1]!;
    const before = await readFile(sheet);
    const stop = new AbortController();
    const lines: string[] = [];
    const running = main(["sheet", file, "--every", "3"], (line) => lines.push(line), { signal: stop.signal });
    // FFmpeg has begun as soon as there is a file it writes to.
    await vi.waitFor(async () => expect((await names(outDir())).length).toBeGreaterThan(1), { timeout: 10_000, interval: 1 });
    stop.abort();
    expect(await running).toBe(2);
    expect(lines).toEqual(["stopped: no sheet was written"]);
    expect(await names(outDir())).toEqual(["stop-sheet.png"]);
    expect(await readFile(sheet)).toEqual(before);
  });

  test("a set of more than 99 sheets is not begun", async () => {
    const file = await video("w.mp4", { frames: 6000, width: 16, height: 16 });
    const r = await run(file, "--every", "1");
    expect(r.code).toBe(2);
    expect(r.lines[0]).toMatch(/^that is 6000 frames, and 99 sheets have room for 5940: take fewer with --every, --from or --to/);
  });
});

describe("vs sheet of a .vs file", () => {
  const TEXT = 'project "Halo One" 96x54 @30\ntempo 120\nmark hit at 1s\nscene one for 1s:\n  rect 10 10\nscene two for 1s:\n  rect 10 10\n';
  const script = async () => {
    const file = join(dir, "piece.vs");
    await writeFile(file, TEXT);
    return file;
  };

  test("is of the video that was last rendered from it, at the times the script has", async () => {
    const file = await script();
    await video(".videoscript/out/Halo One.mp4");
    const sheet = join(outDir(), "Halo One-sheet.png");
    expect(await run(file, "--every", "1", "--from", "@hit", "--to", "two.start+5f")).toEqual({ code: 0, lines: ["every frame, 30 to 35", sheet] });
    expectFrames((await tilesOf(sheet)).tiles, steps(30, 35, 1));
    expect((await run(file, "--from", "1:3", "--to", "end")).lines[0]).toBe("every frame, 30 to 59");
    expect((await run(file, "--at", "@two.end-1f")).lines).toEqual(["frame 59", join(outDir(), "Halo One-frame-59.png")]);
    const wrong = await run(file, "--at", "@nowhere");
    expect(wrong.code).toBe(2);
    expect(wrong.lines[0]).toMatch(/^unknown mark "nowhere"/);
  });

  test("--row 1b has a beat of it on every row", async () => {
    const file = await script();
    await video(".videoscript/out/Halo One.mp4");
    const r = await run(file, "--row", "1b");
    expect(r).toEqual({ code: 0, lines: ["every 2nd frame, 0 to 59, a row for each 1b", join(outDir(), "Halo One-sheet.png")] });
    // 15 frames to a beat: the second row begins with the second beat, and not with the frame after the last one of the first.
    expectFrames((await tilesOf(r.lines[1]!)).tiles, [...steps(0, 14, 2), ...steps(15, 29, 2), ...steps(30, 44, 2), ...steps(45, 59, 2)]);
    expect((await run(file, "--row", "0.5bar", "--every", "3")).lines[0]).toBe("every 3rd frame, 0 to 59, a row for each 0.5bar");
    await writeFile(file, TEXT.replace("tempo 120\n", ""));
    const none = await run(file, "--row", "1b");
    expect(none.code).toBe(2);
    expect(none.lines.at(-1)).toBe('"1b" is in beats, and the file has no tempo line');
  });

  test("--draft is of the draft", async () => {
    const file = await script();
    const none = await run(file, "--draft");
    expect(none.code).toBe(2);
    expect(none.lines).toEqual(['X301 no video to take frames from: "piece.vs" has not been rendered to .videoscript/out/Halo One-draft.mp4: run "vs render --draft" first, or name the .mp4']);
    await video(".videoscript/out/Halo One-draft.mp4");
    expect(await run(file, "--draft")).toEqual({ code: 0, lines: ["every 2nd frame, 0 to 59", join(outDir(), "Halo One-draft-sheet.png")] });
    const film = await video("film.mp4");
    expect((await run(film, "--draft")).lines[0]).toBe('"--draft" is of a .vs file: "film.mp4" is a video already');
  });

  test("without a video it says to render first; with an older one, that it is older", async () => {
    const file = await script();
    const none = await run(file);
    expect(none.code).toBe(2);
    expect(none.lines).toEqual(['X301 no video to take frames from: "piece.vs" has not been rendered to .videoscript/out/Halo One.mp4: run "vs render" first, or name the .mp4']);
    const made = await video(".videoscript/out/Halo One.mp4");
    expect((await run(file)).lines).toHaveLength(2);
    await utimes(made, new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
    const older = await run(file);
    expect(older.code).toBe(0);
    expect(older.lines).toEqual(['the video is older than the script: "vs render" makes it anew', "every 2nd frame, 0 to 59", join(outDir(), "Halo One-sheet.png")]);
  });

  test("a picture of the piece that was changed after the render makes the video older too", async () => {
    const file = await script();
    await writeFile(join(dir, "pic.png"), PNG.sync.write(new PNG({ width: 4, height: 4 })));
    await writeFile(file, TEXT.replace("tempo", 'image pic = "pic.png"\ntempo').replace("rect 10 10", "image pic"));
    await video(".videoscript/out/Halo One.mp4");
    expect((await run(file)).lines).toHaveLength(2);
    await utimes(join(dir, "pic.png"), new Date(), new Date(Date.now() + 60_000));
    expect((await run(file)).lines[0]).toBe('the video is older than pic.png: "vs render" makes it anew');
  });

  test("so does a file of parts that it includes", async () => {
    const file = await script();
    await writeFile(join(dir, "parts.vs"), "def dot:\n  rect 10 10\n");
    await writeFile(file, TEXT.replace("tempo", 'include "parts.vs"\ntempo').replace("rect 10 10", "use dot"));
    await video(".videoscript/out/Halo One.mp4");
    expect((await run(file)).lines).toHaveLength(2);
    await utimes(join(dir, "parts.vs"), new Date(), new Date(Date.now() + 60_000));
    expect((await run(file)).lines[0]).toBe('the video is older than parts.vs: "vs render" makes it anew');
  });

  test("one with errors prints them and exits 1", async () => {
    const file = join(dir, "bad.vs");
    await writeFile(file, TEXT.replace("rect", "rekt"));
    const r = await run(file);
    expect(r.code).toBe(1);
    expect(r.lines[0]).toMatch(/^E202 bad\.vs:5:3 /);
  });

  test("the usage text has it, and its code is explained", async () => {
    const lines: string[] = [];
    await main(["--help"], (line) => lines.push(line));
    expect(lines.join("\n")).toContain("vs sheet FILE [--every N] [--row DUR] [--from TIME] [--to TIME] [--at TIME] [--draft] [-o PNG]");
    const said: string[] = [];
    expect(await main(["explain", "X301"], (line) => said.push(line))).toBe(0);
    expect(said[0]).toMatch(/^X301 no video to take frames from\. .{100,}/);
  });
});
