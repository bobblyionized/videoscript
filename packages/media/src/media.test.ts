import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32 } from "node:zlib";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { repository, setupCommand } from "./folders.js";
import { HashCache, sourceId } from "./hashes.js";
import * as api from "./index.js";
import { probe, type ProbeResult } from "./probe.js";
import { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const mediaDir = join(root, "tests", "media");
const m = (name: string) => join(mediaDir, name);

let tc: Toolchain;
let dataDir: string;
/** A fresh folder in the OS temp directory; everything a test writes goes here. */
let tmp: string;
const t = (name: string) => join(tmp, name);

/** Runs the toolchain's FFmpeg with an argument array and fails loudly. */
function ffmpeg(args: string[]): void {
  const r = spawnSync(tc.ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...args], { encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr}`);
}

/**
 * Copies a JPEG, adding an EXIF block that holds only an orientation, the way a
 * phone marks a photo taken on its side. `order` is the byte order of the block.
 */
async function withOrientation(from: string, to: string, orientation: number, order: "II" | "MM"): Promise<void> {
  const jpeg = await readFile(from);
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), orientationBlock(orientation, order)]);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]), body]);
  await writeFile(to, Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]));
}

/** The TIFF block that EXIF data is, with an orientation and nothing else in it. */
function orientationBlock(orientation: number, order: "II" | "MM"): Buffer {
  const le = order === "II";
  const tiff = Buffer.alloc(26);
  const u16 = (v: number, at: number) => (le ? tiff.writeUInt16LE(v, at) : tiff.writeUInt16BE(v, at));
  const u32 = (v: number, at: number) => (le ? tiff.writeUInt32LE(v, at) : tiff.writeUInt32BE(v, at));
  tiff.write(order, 0, "latin1");
  u16(42, 2);
  u32(8, 4); // the first directory follows the header
  u16(1, 8); // one entry
  u16(0x0112, 10); // Orientation
  u16(3, 12); // SHORT
  u32(1, 14); // one value
  u16(orientation, 18);
  u32(0, 22); // no further directory
  return tiff;
}

/** An icon file with a plain square of each size in it. */
function icon(sizes: number[]): Buffer {
  const pictures = sizes.map((side) => {
    const header = Buffer.alloc(40);
    header.writeUInt32LE(40, 0);
    header.writeInt32LE(side, 4);
    header.writeInt32LE(side * 2, 8); // the colours and the mask under them
    header.writeUInt16LE(1, 12);
    header.writeUInt16LE(32, 14);
    return Buffer.concat([header, Buffer.alloc(side * side * 4, 200), Buffer.alloc(Math.ceil(side / 32) * 4 * side)]);
  });
  const list = Buffer.alloc(6 + 16 * sizes.length);
  list.writeUInt16LE(1, 2);
  list.writeUInt16LE(sizes.length, 4);
  let offset = list.length;
  pictures.forEach((bytes, i) => {
    const at = 6 + 16 * i;
    list[at] = list[at + 1] = sizes[i]!;
    list.writeUInt16LE(1, at + 4);
    list.writeUInt16LE(32, at + 6);
    list.writeUInt32LE(bytes.length, at + 8);
    list.writeUInt32LE(offset, at + 12);
    offset += bytes.length;
  });
  return Buffer.concat([list, ...pictures]);
}

const sha256 = async (path: string) => createHash("sha256").update(await readFile(path)).digest("hex");

beforeAll(async () => {
  // The repository's own data directory unless the documented override says otherwise.
  dataDir = resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata"));
  const gen = spawnSync(process.execPath, [join(root, "scripts", "gen-test-media.mjs"), "--out", mediaDir, "--data", dataDir], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
  });
  if (gen.status !== 0) throw new Error(`gen-test-media failed:\n${gen.stdout}${gen.stderr}`);
  for (const name of ["still.png", "odd name ünï.png", "huge_8000x6000.png", "click_120bpm.wav"]) {
    if (!existsSync(m(name))) throw new Error(`gen-test-media did not make ${name}:\n${gen.stdout}${gen.stderr}`);
  }
  tc = findToolchain(dataDir);
  tmp = await mkdtemp(join(tmpdir(), "vs-media-"));
}, 180_000);

afterAll(async () => {
  if (tmp) await rm(tmp, { recursive: true, force: true });
});

describe("toolchain", () => {
  const saved = { VIDEOSCRIPT_DATA: process.env.VIDEOSCRIPT_DATA, CLAUDE_PLUGIN_DATA: process.env.CLAUDE_PLUGIN_DATA };
  afterEach(() => {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  test("a missing toolchain gives X001", async () => {
    const emptyDir = t("empty-data");
    await mkdir(emptyDir);
    expect(() => findToolchain(emptyDir)).toThrow(/X001/);
    expect(() => findToolchain(t("no-such-data"))).toThrow(/X001/);
    try {
      findToolchain(emptyDir);
      expect.unreachable("findToolchain should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(VsError);
      expect((err as VsError).code).toBe("X001");
      expect((err as VsError).message).toMatch(/^X001 toolchain missing: run setup/);
      expect((err as VsError).message).toContain(emptyDir); // says which directory to set up
    }
  });

  test("the message is a command that can be run as it is: it names the setup script by a path that is there, and only what is needed", () => {
    const said = (() => {
      try {
        findToolchain(t("no-such-data"));
        return "";
      } catch (err) {
        return (err as Error).message;
      }
    })();
    const command = /run setup \((node "([^"]+)" --data "([^"]+)" --only ffmpeg,playwright)\)/.exec(said);
    expect(command, said).not.toBeNull();
    expect(existsSync(command![2]!), command![2]).toBe(true);
    expect(basename(command![2]!)).toBe("setup.mjs");
    expect(command![3]).toBe(t("no-such-data"));
    // The same words wherever a tool is found missing.
    expect(setupCommand("D:\\data")).toBe(`node "${command![2]}" --data "D:\\data" --only ffmpeg,playwright`);
  });

  test("findToolchain reads what setup wrote", () => {
    expect(tc.dataDir).toBe(dataDir);
    expect(existsSync(tc.ffmpeg)).toBe(true);
    expect(existsSync(tc.ffprobe)).toBe(true);
    expect(typeof tc.encoders.libx264).toBe("boolean");
    expect(typeof tc.encoders.aac).toBe("boolean");
    if (tc.playwright !== null) expect(existsSync(join(tc.playwright, "package.json"))).toBe(true);
  });

  test("a manifest that cannot be trusted gives X001", async () => {
    const dir = t("bad-data");
    await mkdir(dir);
    const manifest = (value: unknown) => writeFile(join(dir, "toolchain.json"), typeof value === "string" ? value : JSON.stringify(value));

    await manifest("{ not json");
    expect(() => findToolchain(dir)).toThrow(/X001/);
    await manifest([1, 2, 3]);
    expect(() => findToolchain(dir)).toThrow(/X001/);
    await manifest({ python: { ok: true } }); // setup ran, but never for ffmpeg
    expect(() => findToolchain(dir)).toThrow(/X001/);
    await manifest({ ffmpeg: { ok: false, reason: "npm install failed: offline" } });
    expect(() => findToolchain(dir)).toThrow(/X001.*npm install failed: offline/);
    const there = join(dir, "tool.exe");
    await writeFile(there, "");
    await manifest({ ffmpeg: { ok: true, ffmpeg: join(dir, "gone", "ffmpeg.exe"), ffprobe: there } }); // the data directory was emptied
    expect(() => findToolchain(dir)).toThrow(/X001.*ffmpeg is not at/);
    await manifest({ ffmpeg: { ok: true, ffmpeg: there, ffprobe: join(dir, "gone", "ffprobe.exe") } });
    expect(() => findToolchain(dir)).toThrow(/X001.*ffprobe is not at/);
    await manifest({ ffmpeg: { ok: true, ffmpeg: 7, ffprobe: there } });
    expect(() => findToolchain(dir)).toThrow(/X001.*names no ffmpeg/);
  });

  test("optional parts are optional", async () => {
    const dir = t("lean-data");
    await mkdir(dir);
    // Two files that are there: whether they are programs is seen when they are run.
    const tools = { ffmpeg: join(dir, "ffmpeg.exe"), ffprobe: join(dir, "ffprobe.exe") };
    for (const path of Object.values(tools)) await writeFile(path, "");
    const write = (extra: object) => writeFile(join(dir, "toolchain.json"), JSON.stringify({ ffmpeg: { ok: true, ...tools }, ...extra }));

    await write({});
    expect(findToolchain(dir)).toEqual({ dataDir: dir, ...tools, encoders: {}, playwright: null });
    await write({ playwright: { ok: false, reason: "no browser" } });
    expect(findToolchain(dir).playwright).toBeNull();
    await write({ playwright: { ok: true, module: join(dir, "gone", "playwright-core") } }); // recorded, then deleted
    expect(findToolchain(dir).playwright).toBeNull();

    const module = join(dir, "node_modules", "playwright-core");
    await mkdir(module, { recursive: true });
    await writeFile(join(module, "package.json"), "{}");
    await writeFile(
      join(dir, "toolchain.json"),
      JSON.stringify({
        ffmpeg: { ok: true, ...tools, encoders: { libx264: true, h264_qsv: false, odd: "yes" } },
        playwright: { ok: true, module },
      }),
    );
    const found = findToolchain(dir);
    expect(found.playwright).toBe(module);
    expect(found.encoders).toEqual({ libx264: true, h264_qsv: false }); // only real yes/no answers survive
  });

  test("the data directory is the flag, then VIDEOSCRIPT_DATA, then CLAUDE_PLUGIN_DATA, then .vsdata of the repository the package is in", () => {
    process.env.VIDEOSCRIPT_DATA = t("from-vs");
    process.env.CLAUDE_PLUGIN_DATA = t("from-plugin");
    expect(resolveDataDir(t("from-flag"))).toBe(t("from-flag"));
    expect(resolveDataDir()).toBe(t("from-vs"));
    delete process.env.VIDEOSCRIPT_DATA;
    expect(resolveDataDir()).toBe(t("from-plugin"));
    delete process.env.CLAUDE_PLUGIN_DATA;
    expect(resolveDataDir()).toBe(join(root, ".vsdata"));

    process.env.VIDEOSCRIPT_DATA = ""; // set but empty is not a choice; and neither is a variable's empty value given as a flag
    expect(resolveDataDir()).toBe(join(root, ".vsdata"));
    expect(resolveDataDir("")).toBe(join(root, ".vsdata"));
    expect(resolveDataDir("some/relative dir")).toBe(resolve("some/relative dir")); // always absolute

    // Never the folder a command is run from: that is a project, and a project can be somebody else's.
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(tmp);
    try {
      expect(resolveDataDir()).toBe(join(root, ".vsdata"));
    } finally {
      cwd.mockRestore();
    }
  });

  test("only a checkout of this repository has a .vsdata of its own", async () => {
    const at = async (place: string, name: string | null): Promise<string> => {
      const base = await mkdtemp(join(tmp, "repo-"));
      await mkdir(join(base, place), { recursive: true });
      if (name !== null) await writeFile(join(base, "package.json"), JSON.stringify({ name }));
      return base;
    };
    for (const place of ["packages/media/src", "packages/media/dist", "plugin/dist"]) {
      const ours = await at(place, "videoscript-monorepo");
      expect(repository(join(ours, place)), place).toBe(ours);
      // The plugin as it is installed, a project that has it in a folder of the same name, and one beside it.
      for (const name of [null, "mine"]) expect(repository(join(await at(place, name), place)), `${place} ${name}`).toBeNull();
      expect(repository(ours), place).toBeNull();
    }
    const deeper = await at("vendor/plugin/dist", "videoscript-monorepo");
    expect(repository(join(deeper, "vendor", "plugin", "dist"))).toBeNull();
    expect(repository()).toBe(join(root, "."));
  });

  test("a program outside the data directory is not run, whoever names it", async () => {
    const dir = t("pointing-out");
    const inside = join(dir, "node_modules", "tool.exe");
    await mkdir(join(dir, "node_modules", "playwright-core"), { recursive: true });
    await writeFile(inside, "");
    await writeFile(join(dir, "node_modules", "playwright-core", "package.json"), "{}");
    await writeFile(t("tool.exe"), "");
    await mkdir(`${dir}-beside`);
    await writeFile(join(`${dir}-beside`, "tool.exe"), "");
    const write = (ffmpeg: string, ffprobe: string, module = join(dir, "node_modules", "playwright-core")) =>
      writeFile(join(dir, "toolchain.json"), JSON.stringify({ ffmpeg: { ok: true, ffmpeg, ffprobe }, playwright: { ok: true, module } }));

    await write(inside, inside);
    expect(findToolchain(dir)).toMatchObject({ ffmpeg: inside, ffprobe: inside, playwright: join(dir, "node_modules", "playwright-core") });
    for (const outside of [t("tool.exe"), join(`${dir}-beside`, "tool.exe"), `${dir}/../tool.exe`, "../tool.exe", dir, "."]) {
      await write(outside, inside);
      expect(() => findToolchain(dir), outside).toThrow(/^X001 .*ffmpeg.*outside the data folder/);
      await write(inside, outside);
      expect(() => findToolchain(dir), outside).toThrow(/^X001 .*ffprobe.*outside the data folder/);
    }
    // One that is not written in full is looked for in the data directory too, and not where the command is run.
    await write("node_modules/tool.exe", inside);
    expect(findToolchain(dir).ffmpeg).toBe(inside);
    // The driver is code this program loads. One from elsewhere is as good as none.
    await mkdir(t("elsewhere/playwright-core"), { recursive: true });
    await writeFile(t("elsewhere/playwright-core/package.json"), "{}");
    await write(inside, inside, t("elsewhere/playwright-core"));
    expect(findToolchain(dir).playwright).toBeNull();
  });
});

describe("probe", () => {
  /** What there is to know about a file that can be used. */
  const usable = async (path: string): Promise<ProbeResult> => {
    const meta = await probe(tc, path);
    if (meta === null || "problem" in meta) throw new Error(`${path}: ${meta?.problem ?? "it is not there"}`);
    return meta;
  };

  test("probe reads images and audio", async () => {
    expect(await probe(tc, m("still.png"))).toMatchObject({ kind: "image", width: 1920, height: 1080, duration: 0 });
    const wav = await usable(m("click_120bpm.wav"));
    expect(wav.kind).toBe("audio");
    expect(wav.duration).toBeCloseTo(8, 1);
  });

  test("the result is exactly a source without its id", async () => {
    expect(await probe(tc, m("still.png"))).toEqual({ kind: "image", path: m("still.png"), width: 1920, height: 1080, duration: 0 });
    const wav = await usable(m("click_120bpm.wav"));
    expect(wav).toEqual({ kind: "audio", path: m("click_120bpm.wav"), width: 0, height: 0, duration: wav.duration });
  });

  test("awkward names and sizes", async () => {
    expect(await probe(tc, m("odd name ünï.png"))).toMatchObject({ kind: "image", width: 1081, height: 607 });
    expect(await probe(tc, m("huge_8000x6000.png"))).toMatchObject({ width: 8000, height: 6000 });
  });

  test("names that FFmpeg would read as something else", async () => {
    // "%02d" asks FFmpeg's image reader for a numbered sequence; a leading dash looks like an option.
    for (const name of ["shot%02d ü.png", "100% d%d.png", "-i.png", "sale 50%off [1] {x}.png"]) {
      await copyFile(m("odd name ünï.png"), t(name));
      expect(await probe(tc, t(name)), name).toMatchObject({ kind: "image", width: 1081, height: 607 });
    }
    await mkdir(t("take %d"));
    await copyFile(m("still.png"), t("take %d/frame.png"));
    expect(await probe(tc, t("take %d/frame.png"))).toMatchObject({ kind: "image", width: 1920, height: 1080 });
    await copyFile(m("click_120bpm.wav"), t("beat%d ü.wav"));
    expect(await probe(tc, t("beat%d ü.wav"))).toMatchObject({ kind: "audio" });
  });

  test("a relative path is read from the working directory and returned as given", async () => {
    const rel = relative(process.cwd(), m("still.png"));
    expect(await probe(tc, rel)).toEqual({ kind: "image", path: rel, width: 1920, height: 1080, duration: 0 });
  });

  test("only a file that is not there gives null", async () => {
    expect(await probe(tc, m("nope.png"))).toBeNull();
    expect(await probe(tc, join(m("still.png"), "inside.png"))).toBeNull();
    expect(await probe(tc, "https://example.invalid/still.png")).toBeNull(); // a path, never a URL to fetch
    expect(await probe(tc, "")).toBeNull();
  });

  test("things that only look like media are said to be neither", async () => {
    const neither = { problem: "it is neither a picture nor a sound" };
    await writeFile(t("notes.txt"), "this is not media\njust some words\n");
    await writeFile(t("words.png"), "this is not a picture\n"); // FFmpeg trusts the extension and reports a 0x0 image
    await writeFile(t("data.json"), '{"a":1}\n');
    for (const name of ["notes.txt", "words.png", "data.json"]) expect(await probe(tc, t(name)), name).toEqual(neither);
    await writeFile(t("empty.png"), "");
    expect(await probe(tc, t("empty.png"))).toEqual({ problem: "it is empty" });
    expect(await probe(tc, tmp)).toEqual({ problem: "it is a folder" });
  });

  /** One frame of 66x40, or with `rate` a few, in whatever format the name says. */
  const picture = (name: string, ...options: string[]) => ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=66x40:rate=5", ...(options.includes("-t") ? [] : ["-frames:v", "1"]), ...options, t(name)]);

  test("the pictures that can be used are those Edge and Chrome decode, a moving one by its first frame", async () => {
    // Each was tried in both with createImageBitmap (159, December 2026), from these very commands.
    const av1 = ["-c:v", "libaom-av1", "-cpu-used", "8"];
    picture("ok.png");
    picture("deep.png", "-pix_fmt", "rgb48be");
    picture("ok.jpg");
    picture("ok.gif");
    picture("ok.bmp");
    picture("ok.webp");
    picture("ok.avif", ...av1, "-still-picture", "1");
    picture("moving.png", "-t", "1", "-f", "apng");
    picture("moving.webp", "-t", "1", "-c:v", "libwebp_anim");
    picture("moving.avif", "-t", "1", ...av1);
    for (const name of ["ok.png", "deep.png", "ok.jpg", "ok.gif", "ok.bmp", "ok.webp", "ok.avif", "moving.png", "moving.webp", "moving.avif"]) {
      expect(await probe(tc, t(name)), name).toEqual({ kind: "image", path: t(name), duration: 0, width: 66, height: 40 });
      // What it is called has no say in it, as it has none in a browser.
      for (const other of ["nameless", "other.png", "other.jpg", "other.svg", "other.txt"]) {
        await copyFile(t(name), t(other));
        expect(await probe(tc, t(other)), `${name} as ${other}`).toMatchObject({ kind: "image", width: 66, height: 40 });
      }
    }
  });

  test("an icon is as large as the largest picture in it: that is the one browsers draw", async () => {
    await writeFile(t("app.ico"), icon([16, 48, 32]));
    expect(await probe(tc, t("app.ico"))).toMatchObject({ kind: "image", width: 48, height: 48 });
  });

  test("a PNG or an AVIF that says it is turned is the size it is drawn at", async () => {
    picture("up.png");
    const png = await readFile(t("up.png"));
    const chunk = Buffer.concat([Buffer.from("eXIf"), orientationBlock(6, "II")]);
    const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    length.writeUInt32BE(chunk.length - 4);
    sum.writeUInt32BE(crc32(chunk));
    await writeFile(t("turned.png"), Buffer.concat([png.subarray(0, 33), length, chunk, sum, png.subarray(33)]));
    expect(await probe(tc, t("turned.png"))).toMatchObject({ kind: "image", width: 40, height: 66 });

    // FFmpeg writes no turn into an AVIF: one of its properties, of which each frame has a "pixi", is made into one.
    picture("up.avif", "-c:v", "libaom-av1", "-still-picture", "1");
    for (const [turns, width, height] of [[0, 66, 40], [1, 40, 66], [2, 66, 40], [3, 40, 66]] as const) {
      const avif = await readFile(t("up.avif"));
      const at = avif.indexOf("pixi");
      avif.write("irot", at, "latin1");
      avif.fill(0, at + 4, at - 4 + avif.readUInt32BE(at - 4));
      avif[at + 4] = turns;
      await writeFile(t("turned.avif"), avif);
      expect(await probe(tc, t("turned.avif")), `${turns} quarter turns`).toMatchObject({ kind: "image", width, height });
    }
  });

  test("a picture browsers cannot decode is said to be there, what it is, and what to do", async () => {
    picture("scan.tiff");
    picture("old.tga");
    picture("scan.jp2");
    picture("scan.jls");
    expect(await probe(tc, t("scan.tiff"))).toEqual({ problem: "it is a TIFF, which a browser cannot decode: save it as a PNG or a JPEG" });
    expect(await probe(tc, t("old.tga"))).toEqual({ problem: "it is a TGA, which a browser cannot decode: save it as a PNG or a JPEG" });
    expect(await probe(tc, t("scan.jp2"))).toEqual({ problem: "it is a JPEG 2000, which a browser cannot decode: save it as a PNG or a JPEG" });
    expect(await probe(tc, t("scan.jls"))).toEqual({ problem: "it is a JPEG-LS, which a browser cannot decode: save it as a PNG or a JPEG" });
    // As a phone writes it: the kind is in the first bytes, and ffprobe knows nothing of it.
    await writeFile(t("phone.heic"), Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic\0\0\0\0mif1heic"), Buffer.alloc(64)]));
    expect(await probe(tc, t("phone.heic"))).toEqual({ problem: "it is a HEIC, which a browser cannot decode: save it as a PNG or a JPEG" });
  });

  test("an SVG has words of its own, however it begins", async () => {
    const svg = { problem: 'it is an SVG, which is drawn as shapes: declare it with "svg" in place of "image", and draw it with "svg" too' };
    const body = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><path d="M0 0h10v10z"/></svg>';
    for (const [name, text] of [["a.svg", body], ["b.svg", `\uFEFF<?xml version="1.0"?>\n<!-- made by hand -->\n${body}`], ["c.png", `  ${body}`]] as const) {
      await writeFile(t(name), text);
      expect(await probe(tc, t(name)), name).toEqual(svg);
    }
    await writeFile(t("d.svgz"), "\x1f\x8b, and then nothing to be read");
    expect(await probe(tc, t("d.svgz"))).toEqual({ problem: 'it is a packed SVG: save it as a plain one, and declare that with "svg" in place of "image"' });
    await writeFile(t("page.html"), `<!doctype html><p>${body}</p>`);
    expect(await probe(tc, t("page.html"))).toEqual({ problem: "it is neither a picture nor a sound" });
  });

  test("a picture that has lost its end is said to be damaged", async () => {
    picture("whole.png");
    picture("whole.webp", "-c:v", "libwebp", "-lossless", "1");
    picture("whole.avif", "-c:v", "libaom-av1", "-still-picture", "1");
    for (const [name, bytes] of [["whole.png", 60], ["whole.webp", 200], ["whole.avif", 200]] as const) {
      await writeFile(t(`cut-${name}`), (await readFile(t(name))).subarray(0, bytes));
      expect(await probe(tc, t(`cut-${name}`)), name).toEqual({ problem: "it is damaged, or only part of it is there" });
    }
  });

  test("a JPEG is an image even though FFmpeg gives it a duration", async () => {
    ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=640x360:rate=1", "-frames:v", "1", t("photo.jpg")]);
    expect(await probe(tc, t("photo.jpg"))).toEqual({ kind: "image", path: t("photo.jpg"), width: 640, height: 360, duration: 0 });
  });

  test("a photo stored on its side reports the size it is drawn at", async () => {
    ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=640x360:rate=1", "-frames:v", "1", t("plain.jpg")]);
    const cases: [number, "II" | "MM", number, number][] = [
      [1, "II", 640, 360],
      [3, "MM", 640, 360], // upside down: same box
      [6, "II", 360, 640], // quarter turns swap the sides
      [8, "MM", 360, 640],
      [5, "II", 360, 640],
      [9, "II", 640, 360], // not an orientation: ignored
    ];
    for (const [orientation, order, width, height] of cases) {
      const file = t(`turned-${orientation}.jpg`);
      await withOrientation(t("plain.jpg"), file, orientation, order);
      expect(await probe(tc, file), `orientation ${orientation}`).toMatchObject({ kind: "image", width, height });
    }
  });

  test("an animated GIF is an image (its first frame)", async () => {
    ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=64x48:rate=10", "-frames:v", "5", t("spin.gif")]);
    expect(await probe(tc, t("spin.gif"))).toMatchObject({ kind: "image", width: 64, height: 48, duration: 0 });
  });

  test("a video is said to be one, with or without sound", async () => {
    const video = { problem: "it is a video, and video is not supported yet" };
    ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=64x64:rate=30", "-frames:v", "15", "-c:v", "mpeg4", t("clip.mp4")]);
    ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=64x64:rate=30", "-f", "lavfi", "-i", "sine=frequency=440:duration=1",
      "-frames:v", "15", "-c:v", "mpeg4", "-c:a", "aac", t("talkie.mp4")]);
    ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=64x64:rate=30", "-frames:v", "1", "-c:v", "mpeg4", t("one-frame.mp4")]);
    for (const name of ["clip.mp4", "talkie.mp4", "one-frame.mp4"]) expect(await probe(tc, t(name)), name).toEqual(video);
  });

  test("music with cover art is still audio", async () => {
    ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=64x64:rate=1", "-frames:v", "1", t("cover.jpg")]);
    ffmpeg(["-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-i", t("cover.jpg"), "-map", "0:a", "-map", "1:v",
      "-c:a", "flac", "-c:v", "copy", "-disposition:v", "attached_pic", t("album.flac")]);
    const meta = await usable(t("album.flac"));
    expect(meta).toMatchObject({ kind: "audio", width: 0, height: 0 });
    expect(meta.duration).toBeCloseTo(2, 1);
  });

  test("an ffprobe that cannot start is a toolchain error, not a missing file", async () => {
    await expect(probe({ ...tc, ffprobe: t("no-ffprobe.exe") }, m("still.png"))).rejects.toThrow(/X001/);
  });

  test("so is a file in ffprobe's place that is no program, or half of one", async () => {
    // The system refuses these in another way than a file that is not there: the call that starts them throws.
    await writeFile(t("text.exe"), "not a program");
    await writeFile(t("half.exe"), (await readFile(tc.ffprobe)).subarray(0, 100_000));
    for (const name of ["text.exe", "half.exe"]) {
      const failed = probe({ ...tc, ffprobe: t(name) }, m("still.png"));
      await expect(failed, name).rejects.toBeInstanceOf(VsError);
      await expect(failed, name).rejects.toThrow(`X001 toolchain missing: run setup again (${setupCommand(tc.dataDir)}): ffprobe cannot be started at ${t(name)}`);
    }
  });
});

describe("hashes", () => {
  test("hashes are stable and cached", async () => {
    const dir = t("cache-a");
    const cache = new HashCache(dir);
    const a = await cache.hashFile(m("still.png"));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(await sha256(m("still.png")));
    expect(await cache.hashFile(m("still.png"))).toBe(a); // second call reads hashes.json, not the file
    expect(sourceId(a)).toBe(a.slice(0, 16));
    expect(sourceId(a)).toMatch(/^[0-9a-f]{16}$/);
  });

  test("the cache is hashes.json in the cache directory and is believed", async () => {
    const dir = t("cache-b/deeper"); // made on demand, parents included
    const real = await new HashCache(dir).hashFile(m("odd name ünï.png"));
    const file = join(dir, "hashes.json");
    const text = await readFile(file, "utf8");
    expect(text).toContain(real);

    // Plant a different answer: a cache that still read the file would not return it.
    const planted = "0123456789abcdef".repeat(4);
    await writeFile(file, text.replaceAll(real, planted));
    expect(await new HashCache(dir).hashFile(m("odd name ünï.png"))).toBe(planted);
    // The same file under a relative spelling is the same entry.
    expect(await new HashCache(dir).hashFile(relative(process.cwd(), m("odd name ünï.png")))).toBe(planted);
  });

  test("a changed file gets a new hash", async () => {
    const cache = new HashCache(t("cache-c"));
    const file = t("changing.bin");
    await writeFile(file, "abc");
    expect(await cache.hashFile(file)).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");

    await writeFile(file, "abcd"); // another size
    const grown = await cache.hashFile(file);
    expect(grown).toBe(await sha256(file));
    expect(grown).not.toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");

    await writeFile(file, "wxyz"); // the same size, a later time
    const later = new Date((await stat(file)).mtimeMs + 5000);
    await utimes(file, later, later);
    const rewritten = await cache.hashFile(file);
    expect(rewritten).toBe(await sha256(file));
    expect(rewritten).not.toBe(grown);

    // A new cache on the same directory sees the newest answer, not a stale one.
    expect(await new HashCache(t("cache-c")).hashFile(file)).toBe(rewritten);
  });

  test("a damaged hashes.json is ignored and replaced", async () => {
    const dir = t("cache-d");
    await mkdir(dir);
    const expected = await sha256(m("still.png"));
    const damaged = [
      "{ half a fi",
      "[]",
      JSON.stringify({ version: 1, files: { [m("still.png")]: { size: "big", mtimeMs: 1, hash: "nope" } } }),
      JSON.stringify({ version: 99, files: {} }),
    ];
    for (const text of damaged) {
      await writeFile(join(dir, "hashes.json"), text);
      expect(await new HashCache(dir).hashFile(m("still.png")), text).toBe(expected);
      expect(await readFile(join(dir, "hashes.json"), "utf8")).toContain(expected);
    }
    expect(JSON.parse(await readFile(join(dir, "hashes.json"), "utf8"))).toBeTypeOf("object");
  });

  test("hashing many files at once leaves one valid cache", async () => {
    const dir = t("cache-e");
    const cache = new HashCache(dir);
    const names = ["still.png", "odd name ünï.png", "huge_8000x6000.png", "click_120bpm.wav", "still.png"];
    const hashes = await Promise.all(names.map((name) => cache.hashFile(m(name))));
    for (const [i, name] of names.entries()) expect(hashes[i], name).toBe(await sha256(m(name)));

    const text = await readFile(join(dir, "hashes.json"), "utf8");
    expect(() => JSON.parse(text)).not.toThrow();
    for (const hash of hashes) expect(text).toContain(hash);
    expect(await readdir(dir)).toEqual(["hashes.json"]); // no temporary files left behind
  });

  test("a file that is not there cannot be hashed", async () => {
    const dir = t("cache-f");
    await expect(new HashCache(dir).hashFile(m("nope.png"))).rejects.toThrow(/ENOENT/);
    expect(existsSync(join(dir, "hashes.json"))).toBe(false); // nothing learned, nothing written
  });
});

test("the package exports the media core", () => {
  expect(api.findToolchain).toBe(findToolchain);
  expect(api.resolveDataDir).toBe(resolveDataDir);
  expect(api.VsError).toBe(VsError);
  expect(api.probe).toBe(probe);
  expect(api.HashCache).toBe(HashCache);
  expect(api.sourceId).toBe(sourceId);
});
