import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { compile, type CompileInput, type SourceMeta, type SourceProblem } from "../compile/compile.js";
import { boxFonts } from "../fonts/boxes.js";
import { Project } from "../pipeline.js";
import { BUNDLED_FONTS } from "../timeline/fonts.js";
import { sha256 } from "./hash.js";
import * as nodeEntry from "./index.js";
import { loadProject, type FontRef, type LoaderIO } from "./load.js";

const P = 'project "t" 1080x1920 @30\n';
const image = (id: string, path: string): SourceMeta => ({ id, path, kind: "image", duration: 0, width: 640, height: 480 });
const audio = (id: string, path: string): SourceMeta => ({ id, path, kind: "audio", duration: 8, width: 0, height: 0 });

/** What the loader found out about each file, for those that it could read. */
function usable(sources: CompileInput["sources"]): Record<string, SourceMeta | null> {
  return Object.fromEntries(Object.entries(sources).map(([written, meta]) => {
    if (meta !== null && "problem" in meta) throw new Error(`${written}: ${meta.problem}`);
    return [written, meta];
  }));
}

/**
 * A loader's view of a disk that is only two tables: text files by path, and
 * what a probe says about media files by path. A path in neither table does
 * not exist: reading it fails as the file system would, probing it gives null.
 * `read` and `probed` list the paths asked for, in order.
 */
function fakeIO(files: Record<string, string>, mediaFiles: Record<string, SourceMeta> = {}, families: string[] = [...BUNDLED_FONTS], problems: Record<string, SourceProblem | null> = {}) {
  const read: string[] = [];
  const probed: string[] = [];
  /** The font files of each time that the fonts were asked for. */
  const asked: (readonly FontRef[])[] = [];
  const io: LoaderIO = {
    async readFile(path) {
      read.push(path);
      if (!Object.hasOwn(files, path)) throw Object.assign(new Error(`ENOENT: no such file or directory, open '${path}'`), { code: "ENOENT" });
      return files[path]!;
    },
    async probe(path) {
      probed.push(path);
      return Object.hasOwn(mediaFiles, path) ? mediaFiles[path]! : null;
    },
    async fonts(files) {
      asked.push(files);
      return { book: boxFonts([...families, ...files.map((f) => f.written).filter((written) => !Object.hasOwn(problems, written))]), problems };
    },
  };
  return { io, read, probed, asked };
}

// ---------------------------------------------------------------------------
// The test of the plan
// ---------------------------------------------------------------------------

describe("the plan's test", () => {
  test("loadProject resolves refs relative to the entry file", async () => {
    const dir = join("work", "halo");
    const entry = join(dir, "main.vs");
    const text = `${P}image badge = "assets/badge.png"\nimage ghost = "assets/ghost.png"\nmusic "bed.wav" gain -6db\nscene s for 1s:\n  image badge\n  image ghost\n`;
    const badge = image("1111111111111111", join(dir, "assets", "badge.png"));
    const bed = audio("2222222222222222", join(dir, "bed.wav"));
    const { io, read, probed, asked } = fakeIO({ [entry]: text }, { [badge.path]: badge, [bed.path]: bed });

    const input = await loadProject(entry, io);

    // Sources are keyed by the path as written; a path the probe cannot find maps to null.
    expect(input.sources).toEqual({ "assets/badge.png": badge, "assets/ghost.png": null, "bed.wav": bed });
    expect(Object.keys(input.sources)).toEqual(["assets/badge.png", "assets/ghost.png", "bed.wav"]);
    expect(input.sources["assets/badge.png"]).toBe(badge);
    // The probe was asked about files next to the entry file, in source order.
    expect(probed).toEqual([join(dir, "assets", "badge.png"), join(dir, "assets", "ghost.png"), join(dir, "bed.wav")]);
    expect(read).toEqual([entry]);
    expect(input.text).toBe(text);
    expect(input.file).toBe("main.vs");
    // It has no text, so nobody opens a font for it.
    expect(asked).toEqual([]);
    expect(input.fonts.families).toEqual([]);

    // And it is what `compile` wants: the found files become sources, the missing one a placeholder with a warning.
    const result = compile(input);
    expect(result.diagnostics.map((d) => `${d.code} ${d.file}:${d.line}`)).toEqual(["W405 main.vs:3"]);
    expect(Object.keys(result.timeline!.sources).sort()).toEqual(["1111111111111111", "2222222222222222", "missing:ghost"]);
  });
});

// ---------------------------------------------------------------------------
// The entry file
// ---------------------------------------------------------------------------

describe("the entry file", () => {
  test("a missing entry file rejects with the reader's own error, and nothing is probed", async () => {
    const { io, read, probed } = fakeIO({});
    const entry = join("work", "nope.vs");
    const error: unknown = await loadProject(entry, io).then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as NodeJS.ErrnoException).code).toBe("ENOENT");
    expect(read).toEqual([entry]);
    expect(probed).toEqual([]);

    const boom = new Error("the disk is gone");
    await expect(loadProject(entry, { ...io, readFile: () => Promise.reject(boom) })).rejects.toBe(boom);
  });

  test("the text comes back exactly as read: byte order mark, line ends and all", async () => {
    for (const text of ["", "\uFEFF" + P, P.replace("\n", "\r\n") + "scene s for 1s:\r\n  rect 10 10\r\n", `${P}# no newline at the end`]) {
      const { io, probed } = fakeIO({ "main.vs": text });
      const input = await loadProject("main.vs", io);
      expect(input.text).toBe(text);
      expect(input.sources).toEqual({});
      expect(probed).toEqual([]);
    }
  });

  test("the file name diagnostics carry is the entry's own name, without its folders", async () => {
    for (const entry of ["main.vs", join("work", "halo", "main.vs"), resolve("work", "halo", "main.vs"), "work/halo/main.vs"]) {
      const { io } = fakeIO({ [entry]: P + "wibble\n" });
      const input = await loadProject(entry, io);
      expect(input.file, entry).toBe("main.vs");
      expect(compile(input).diagnostics.map((d) => d.file), entry).toEqual(["main.vs"]);
    }
  });

  test("a file with syntax errors still loads, with the files that could be read from it", async () => {
    const text = `${P}image a = "a.png"\nwibble\nimage b = "unfinished\nmusic "bed.wav"\n`;
    const pic = image("1111111111111111", "a.png");
    const { io, probed } = fakeIO({ "main.vs": text }, { "a.png": pic });
    const input = await loadProject("main.vs", io);
    expect(input.text).toBe(text);
    expect(input.sources).toEqual({ "a.png": pic, "bed.wav": null });
    expect(probed).toEqual(["a.png", "bed.wav"]);
    expect(compile(input).diagnostics.map((d) => d.code)).toEqual(["E111", "E103"]);
  });

  test("a script with a text has the loader's fonts, wherever the text is; one without has none, and they are not asked for", async () => {
    for (const body of ['text "x"\nscene s for 1s\n', 'scene s for 1s:\n  text "x":\n    font "My Face"\n', 'scene s for 1s:\n  group:\n    group:\n      text "x"\n']) {
      const { io, asked } = fakeIO({ "main.vs": P + body }, {}, ["Inter", "My Face"]);
      const input = await loadProject("main.vs", io);
      expect(input.fonts.families).toEqual(["Inter", "My Face"]);
      expect(asked).toEqual([[]]);
      expect(compile(input).diagnostics).toEqual([]);
    }
    for (const body of ["", 'scene s for 1s:\n  note "a text"\n  rect 1 1\n']) {
      const { io, asked } = fakeIO({ "main.vs": P + body });
      const input = await loadProject("main.vs", io);
      expect(input.fonts.families).toEqual([]);
      expect(asked).toEqual([]);
    }
  });

  test("font files are asked for by where they are, once each, and are in the book by what the script calls them", async () => {
    const dir = resolve("work", "halo");
    const entry = join(dir, "main.vs");
    const far = join(resolve("elsewhere"), "Far.otf");
    const text = `${P}scene s for 1s:\n  text "a":\n    font "assets/Mine.ttf"\n  text "b *c*":\n    font "assets/Mine.ttf"\n    em:\n      font "../b/Odd ünï.woff2"\n  text "d":\n    font "Anton"\n  text "e":\n    font ${JSON.stringify(far)}\n`;
    const { io, asked, probed } = fakeIO({ [entry]: text });
    const input = await loadProject(entry, io);
    expect(asked).toEqual([[
      { written: "assets/Mine.ttf", path: join(dir, "assets", "Mine.ttf") },
      { written: "../b/Odd ünï.woff2", path: join(dir, "..", "b", "Odd ünï.woff2") },
      { written: far, path: far },
    ]]);
    expect(probed).toEqual([]);
    expect(input.sources).toEqual({});
    expect(compile(input).diagnostics).toEqual([]);
  });

  test("a font file that is missing or broken is told of where it is written", async () => {
    const text = `${P}scene s for 1s:\n  text "a":\n    font "gone.ttf"\n  text "b":\n    font "bad.otf"\n  text "c":\n    font "good.ttf"\n`;
    const { io } = fakeIO({ "main.vs": text }, {}, [...BUNDLED_FONTS], { "gone.ttf": null, "bad.otf": { problem: "it is a picture" } });
    const { diagnostics } = compile(await loadProject("main.vs", io));
    expect(diagnostics.map((d) => `${d.code} ${d.line} ${d.message}`)).toEqual([
      'E208 4 the font file "gone.ttf" was not found: its path is written from the folder of the script',
      'E208 6 the font file "bad.otf" cannot be used: it is a picture',
    ]);
  });

  test("a font on the network is not looked for", async () => {
    const { io, asked } = fakeIO({ "main.vs": `${P}scene s for 1s:\n  text "a":\n    font "//host/share/a.ttf"\n` });
    expect(compile(await loadProject("main.vs", io)).diagnostics.map((d) => d.code)).toEqual(["E213"]);
    expect(asked).toEqual([[]]);
  });

  test("an error that is not about a font file is the loader's to throw", async () => {
    const boom = new Error("the disk is gone");
    const { io } = fakeIO({ "main.vs": `${P}scene s for 1s:\n  text "a"\n` });
    await expect(loadProject("main.vs", { ...io, fonts: () => Promise.reject(boom) })).rejects.toBe(boom);
  });
});

// ---------------------------------------------------------------------------
// The paths a script names
// ---------------------------------------------------------------------------

describe("the paths a script names", () => {
  test("an entry given without a folder, with a relative one, and with an absolute one", async () => {
    const text = `${P}image a = "media/a.png"\n`;
    for (const dir of [".", join("work", "halo"), resolve("work", "halo")]) {
      const entry = dir === "." ? "main.vs" : join(dir, "main.vs");
      const { io, probed } = fakeIO({ [entry]: text });
      await loadProject(entry, io);
      const expected = dir === "." ? join("media", "a.png") : join(dir, "media", "a.png");
      expect(probed, dir).toEqual([expected]);
      // A relative entry is not made absolute: the loader never asks where the process is running.
      expect(isAbsolute(probed[0]!), dir).toBe(isAbsolute(dir));
    }
  });

  test("spaces and non-ASCII characters, in the entry's path and in the paths it names", async () => {
    const dir = join("my projects", "vidéo 日本語");
    const entry = join(dir, "main file ü.vs");
    const decomposed = "media/u\u0308ber.png";             // u + combining diaeresis: not the same text as "über"
    const text = `${P}image a = "media/odd name ünï.png"\nimage b = "写真 (1).png"\nimage c = "${decomposed}"\nmusic "sound/été – demo.wav"\n`;
    const odd = image("1111111111111111", join(dir, "media", "odd name ünï.png"));
    const photo = image("2222222222222222", join(dir, "写真 (1).png"));
    const { io, probed } = fakeIO({ [entry]: text }, { [odd.path]: odd, [photo.path]: photo });

    const input = await loadProject(entry, io);

    expect(input.file).toBe("main file ü.vs");
    expect(probed).toEqual([
      join(dir, "media", "odd name ünï.png"), join(dir, "写真 (1).png"), join(dir, "media", "u\u0308ber.png"), join(dir, "sound", "été – demo.wav"),
    ]);
    expect(input.sources).toEqual({ "media/odd name ünï.png": odd, "写真 (1).png": photo, [decomposed]: null, "sound/été – demo.wav": null });
    expect(Object.keys(input.sources)).toContain(decomposed);
    expect(Object.keys(input.sources)).not.toContain(decomposed.normalize("NFC"));
    expect(compile(input).diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  });

  test("`..` and `.` are worked out before the probe is asked; the key stays as written", async () => {
    const dir = join("work", "halo");
    const entry = join(dir, "main.vs");
    const text = `${P}image a = "../shared/logo.png"\nimage b = "media/../b.png"\nimage c = "./media/./c.png"\nimage d = "../../up/d.png"\nimage e = "../../../e.png"\n`;
    const logo = image("1111111111111111", join("work", "shared", "logo.png"));
    const { io, probed } = fakeIO({ [entry]: text }, { [logo.path]: logo });

    const input = await loadProject(entry, io);

    expect(probed).toEqual([
      join("work", "shared", "logo.png"), join(dir, "b.png"), join(dir, "media", "c.png"), join("up", "d.png"), join("..", "e.png"),
    ]);
    expect(Object.keys(input.sources)).toEqual(["../shared/logo.png", "media/../b.png", "./media/./c.png", "../../up/d.png", "../../../e.png"]);
    expect(input.sources["../shared/logo.png"]).toBe(logo);
  });

  test("a path written in full is used as it is", async () => {
    const elsewhere = resolve("elsewhere", "x y.png");
    const written = elsewhere.replaceAll("\\", "/");
    const pic = image("1111111111111111", elsewhere);
    const { io, probed } = fakeIO({ [join("work", "main.vs")]: `${P}image a = "${written}"\n` }, { [elsewhere]: pic });
    const input = await loadProject(join("work", "main.vs"), io);
    expect(probed).toEqual([elsewhere]);
    expect(input.sources).toEqual({ [written]: pic });
  });

  test("a file named twice is probed once", async () => {
    const dir = join("work", "halo");
    const entry = join(dir, "main.vs");
    const text = `${P}image a = "pic.png"\nimage b = "pic.png"\nimage c = "./pic.png"\nimage d = "media/../pic.png"\nimage e = "gone.png"\nimage f = "./gone.png"\nmusic "pic.png"\n`;
    const pic = image("1111111111111111", join(dir, "pic.png"));
    const { io, probed } = fakeIO({ [entry]: text }, { [pic.path]: pic });

    const input = await loadProject(entry, io);

    expect(probed).toEqual([join(dir, "pic.png"), join(dir, "gone.png")]);
    expect(Object.keys(input.sources)).toEqual(["pic.png", "./pic.png", "media/../pic.png", "gone.png", "./gone.png"]);
    for (const key of ["pic.png", "./pic.png", "media/../pic.png"]) expect(input.sources[key]).toBe(pic);
    expect(input.sources["gone.png"]).toBeNull();
    expect(input.sources["./gone.png"]).toBeNull();
  });

  test("a path can be any text: names of object members are keys like any other, and an empty path is not found", async () => {
    const text = `${P}image a = "__proto__"\nimage b = "constructor"\nimage c = "toString"\nimage d = ""\nimage e = "hasOwnProperty"\n`;
    const proto = image("1111111111111111", "__proto__");
    const ctor = image("2222222222222222", "constructor");
    const { io, probed } = fakeIO({ "main.vs": text });
    io.probe = async (path) => {
      probed.push(path);
      return path === "__proto__" ? proto : path === "constructor" ? ctor : null;
    };

    const input = await loadProject("main.vs", io);

    expect(Object.keys(input.sources)).toEqual(["__proto__", "constructor", "toString", "", "hasOwnProperty"]);
    expect(Object.getPrototypeOf(input.sources)).toBe(Object.prototype);
    expect(Object.getOwnPropertyDescriptor(input.sources, "__proto__")!.value).toBe(proto);
    expect(Object.getOwnPropertyDescriptor(input.sources, "constructor")!.value).toBe(ctor);
    expect(Object.getOwnPropertyDescriptor(input.sources, "toString")!.value).toBeNull();
    expect(Object.getOwnPropertyDescriptor(input.sources, "")!.value).toBeNull();
    // The empty path is the entry's folder, which is no media file: the probe is not asked.
    expect(probed).toEqual(["__proto__", "constructor", "toString", "hasOwnProperty"]);
    const result = compile({ ...input, text: `${text}scene s for 1s:\n  image a\n  image b\n` });
    expect(Object.keys(result.timeline!.sources).sort()).toEqual(["1111111111111111", "2222222222222222"]);
  });

  test("a script that names no files asks the probe nothing", async () => {
    const { io, probed } = fakeIO({ "main.vs": `${P}scene s for 1s:\n  rect 10 10\n` });
    const input = await loadProject("main.vs", io);
    expect(input.sources).toEqual({});
    expect(probed).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// The probe
// ---------------------------------------------------------------------------

describe("the probe", () => {
  test("files are probed one at a time, in source order", async () => {
    const text = `${P}image a = "a.png"\nmusic "m.wav"\nimage b = "b.png"\nimage c = "c.png"\n`;
    const { io } = fakeIO({ "main.vs": text });
    const order: string[] = [];
    let running = 0;
    let most = 0;
    io.probe = async (path) => {
      order.push(`start ${path}`);
      most = Math.max(most, ++running);
      await new Promise((done) => setImmediate(done));
      running--;
      order.push(`end ${path}`);
      return null;
    };
    await loadProject("main.vs", io);
    expect(most).toBe(1);
    expect(order).toEqual(["start a.png", "end a.png", "start m.wav", "end m.wav", "start b.png", "end b.png", "start c.png", "end c.png"]);
  });

  test("a probe that throws rejects the load with that same error, and nothing after it is probed", async () => {
    const text = `${P}image a = "a.png"\nimage b = "b.png"\nimage c = "c.png"\n`;
    const { io, probed } = fakeIO({ "main.vs": text });
    const boom = Object.assign(new Error("toolchain missing: run setup again"), { code: "X001" });
    io.probe = async (path) => {
      probed.push(path);
      if (path === "b.png") throw boom;
      return null;
    };
    await expect(loadProject("main.vs", io)).rejects.toBe(boom);
    expect(probed).toEqual(["a.png", "b.png"]);

    // Not async: it throws before it returns a promise. Still a rejection, never a throw out of loadProject.
    const sync = new Error("thrown, not rejected");
    io.probe = () => {
      throw sync;
    };
    const pending = loadProject("main.vs", io);
    await expect(pending).rejects.toBe(sync);
  });

  test("a probe that answers undefined is taken as not found", async () => {
    const { io } = fakeIO({ "main.vs": `${P}image a = "a.png"\n` });
    io.probe = async () => undefined as unknown as null;
    const input = await loadProject("main.vs", io);
    expect(Object.getOwnPropertyDescriptor(input.sources, "a.png")!.value).toBeNull();
  });

  test("what the probe answers is passed on untouched", async () => {
    const answer = Object.freeze({ ...image("1111111111111111", "somewhere/else.png"), extra: "kept" });
    const { io } = fakeIO({ "main.vs": `${P}image a = "a.png"\n` }, { "a.png": answer });
    const input = await loadProject("main.vs", io);
    expect(input.sources["a.png"]).toBe(answer);
  });

  test("loading twice asks again: the loader keeps nothing between calls", async () => {
    const { io, read, probed } = fakeIO({ "main.vs": `${P}image a = "a.png"\n` });
    const first = await loadProject("main.vs", io);
    const second = await loadProject("main.vs", io);
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(read).toEqual(["main.vs", "main.vs"]);
    expect(probed).toEqual(["a.png", "a.png"]);
  });
});

// ---------------------------------------------------------------------------
// Files on the network
// ---------------------------------------------------------------------------

test("a path on the network is never probed: only asking for the file would call on the machine it names", async () => {
  const text = `${P}image a = "//cdn.example/share/a.png"\nimage b = "\\\\\\\\cdn.example\\\\share\\\\b.png"\nimage c = "file://cdn.example/c.png"\nmusic "//cdn.example/bed.wav"\n`;
  // A project that is on a share itself is another matter: what is beside the script is where the script is.
  const entry = "//server/share/halo/main.vs";
  const { io, probed } = fakeIO({ [entry]: `${text}image d = "d.png"\n` });
  const input = await loadProject(entry, io);
  expect(probed).toEqual([join("//server/share/halo", "d.png")]);
  expect(compile(input).diagnostics.filter((d) => d.severity === "error").map((d) => `${d.code}:${d.line}`)).toEqual(["E213:2", "E213:3", "E213:4", "E213:5"]);
});

// ---------------------------------------------------------------------------
// With the pipeline
// ---------------------------------------------------------------------------

describe("loader and project together", () => {
  test("a picture replaced on disk between two loads dirties what draws it", async () => {
    const dir = join("work", "halo");
    const entry = join(dir, "main.vs");
    const text = `${P}image pic = "media/pic.png"\nscene one for 2s:\n  rect 300 300\nscene two for 2s:\n  image pic\n`;
    const path = join(dir, "media", "pic.png");
    const disk: Record<string, SourceMeta> = { [path]: image("1111111111111111", path) };
    const { io } = fakeIO({ [entry]: text }, disk);
    const project = new Project({ codec: "avc", bitrate: 12e6, engine: "test", scale: 1 }, sha256);

    const a = project.update(await loadProject(entry, io));
    expect(a.diagnostics).toEqual([]);
    expect(a.dirty).toEqual([0, 1]);
    expect(project.update(await loadProject(entry, io)).dirty).toEqual([]);

    disk[path] = image("9999999999999999", path);
    const b = project.update(await loadProject(entry, io));
    expect(b.dirty).toEqual([1]);

    delete disk[path];
    const c = project.update(await loadProject(entry, io));
    expect(c.diagnostics.map((d) => d.code)).toEqual(["W405"]);
    expect(c.dirty).toEqual([1]);
    expect(c.timeline).not.toBeNull();
  });

  test("the entry's folders do not reach the timeline: the same project in two places compiles to the same thing", async () => {
    const text = `${P}scene one for 1s:\n  rect 300 300\n`;
    const here = join("here", "main.vs");
    const there = resolve("somewhere", "else", "main.vs");
    const { io } = fakeIO({ [here]: text, [there]: text });
    const a = compile(await loadProject(here, io));
    const b = compile(await loadProject(there, io));
    expect(a.timeline).not.toBeNull();
    expect(b).toEqual(a);
    expect(Object.values(a.timeline!.statements).map((s) => s.file)).toEqual(["main.vs"]);
  });
});

// ---------------------------------------------------------------------------
// On a real disk
// ---------------------------------------------------------------------------

describe("on a real disk", () => {
  test("the paths handed to the probe open the files the script names", async () => {
    const root = await mkdtemp(join(tmpdir(), "vs load ünï 日本 "));
    try {
      const dir = join(root, "my project");
      await mkdir(join(dir, "media"), { recursive: true });
      await mkdir(join(root, "shared"));
      const text = `${P}image a = "media/odd name ünï.png"\nimage b = "../shared/logo.png"\nimage c = "media/nope.png"\nmusic "media/../bed track.wav"\n`;
      const entry = join(dir, "main ü.vs");
      await writeFile(entry, text, "utf8");
      // Stand-ins: the loader never looks inside a media file, it only passes on what the probe says.
      await writeFile(join(dir, "media", "odd name ünï.png"), "a picture");
      await writeFile(join(root, "shared", "logo.png"), "a logo");
      await writeFile(join(dir, "bed track.wav"), "a tune");
      const io: LoaderIO = {
        readFile: (path) => readFile(path, "utf8"),
        probe: async (path) => {
          const there = await stat(path).then((s) => s.isFile(), () => false);
          return there ? image(sha256(await readFile(path, "utf8")).slice(0, 16), path) : null;
        },
        fonts: async () => ({ book: boxFonts(), problems: {} }),
      };

      const input = await loadProject(entry, io);

      expect(input.file).toBe("main ü.vs");
      expect(input.text).toBe(text);
      expect(Object.entries(usable(input.sources)).map(([written, meta]) => [written, meta === null ? null : meta.path])).toEqual([
        ["media/odd name ünï.png", join(dir, "media", "odd name ünï.png")],
        ["../shared/logo.png", join(root, "shared", "logo.png")],
        ["media/nope.png", null],
        ["media/../bed track.wav", join(dir, "bed track.wav")],
      ]);
      expect(usable(input.sources)["../shared/logo.png"]!.id).toBe(sha256("a logo").slice(0, 16));
      await expect(loadProject(join(dir, "nope.vs"), io)).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe("drawings", () => {
  const at = (...names: string[]): string => join("work", ...names);
  const LOGO = '<svg viewBox="0 0 4 4"><path d="M0 0H4V4Z"/></svg>';
  const scene = "scene s for 1s:\n  svg logo\n";

  test("their text is read, from the folder of the main file, and nothing is probed", async () => {
    const { io, read, probed } = fakeIO({
      [at("main.vs")]: `${P}include "parts/marks.vs"\nsvg logo = "art/logo.svg"\nsvg gone = "gone.svg"\n${scene}  svg gone\n`,
      [at("parts", "marks.vs")]: 'svg mark = "./art/logo.svg"\n', [at("art", "logo.svg")]: LOGO,
    });
    const input = await loadProject(at("main.vs"), io);
    // Named in two ways it is one file, and read once.
    expect([read.filter((path) => path.endsWith(".svg")), probed]).toEqual([[at("art", "logo.svg"), at("gone.svg")], []]);
    expect(input.drawings).toEqual({ "art/logo.svg": LOGO, "gone.svg": null, "./art/logo.svg": LOGO });
    const { diagnostics, timeline } = compile(input);
    expect(diagnostics.map((d) => `${d.code} ${d.file}:${d.line}`)).toEqual(["W405 main.vs:4"]);
    expect(timeline!.layers.map((l) => l.id.replace(/^.*\//, ""))).toEqual(["1", "1.1", "2"]);
  });

  test("none is asked for on another machine, and a script without any has no list of them", async () => {
    const { io, read } = fakeIO({ [at("main.vs")]: `${P}svg logo = "//host/share/logo.svg"\nsvg none = ""\n${scene}`, [at("plain.vs")]: P });
    expect((await loadProject(at("main.vs"), io)).drawings).toEqual({ "//host/share/logo.svg": null, "": null });
    expect(read).toEqual([at("main.vs")]);
    expect(await loadProject(at("plain.vs"), io)).not.toHaveProperty("drawings");
  });

  test("one that has changed is compiled again, and only the pictures that show it are others", () => {
    const project = new Project({ codec: "avc", bitrate: 1, engine: "0", scale: 1 }, sha256);
    const text = `${P}svg logo = "logo.svg"\nscene s for 4s:\n  rect 9 9\nscene t for 1s:\n  svg logo\n`;
    const input = (svg: string): CompileInput => ({ file: "main.vs", text, sources: {}, fonts: boxFonts([]), drawings: { "logo.svg": svg } });
    expect(project.update(input(LOGO)).revision).toBe(1);
    expect(project.update(input(LOGO))).toMatchObject({ revision: 1, dirty: [] });
    const next = project.update(input(LOGO.replace("V4", "V3")));
    expect(next.revision).toBe(2);
    expect(next.dirty.length).toBeGreaterThan(0);
    expect(next.dirty).not.toContain(0);
  });
});

describe("included files", () => {
  const main = join("work", "main.vs");
  const at = (...names: string[]): string => join("work", ...names);
  const scene = "scene s for 1s:\n  use dot\n";

  test("one is read next to the main file, and so is what an included file names, wherever that file is", async () => {
    const pic = image("1111111111111111", at("pic.png"));
    const { io, read, probed } = fakeIO({
      [main]: `${P}include "parts/dots.vs"\n${scene}`,
      [at("parts", "dots.vs")]: 'include "base.vs"\nimage pic = "pic.png"\ndef dot:\n  image pic\n  use ring\n',
      [at("base.vs")]: "def ring:\n  ellipse 9 9\n",
    }, { [pic.path]: pic });
    const input = await loadProject(main, io);
    expect(read).toEqual([main, at("parts", "dots.vs"), at("base.vs")]);
    expect(probed).toEqual([at("pic.png")]);
    expect(Object.keys(input.includes!)).toEqual(["parts/dots.vs", "base.vs"]);
    expect(input.sources).toEqual({ "pic.png": pic });
    const { diagnostics, timeline } = compile(input);
    expect(diagnostics).toEqual([]);
    expect(timeline!.layers.map((l) => l.kind)).toEqual(["group", "image", "group", "shape"]);
  });

  test("one that is missing is E307 on the line that asks for it, and does not keep the rest from being read", async () => {
    const { io } = fakeIO({ [main]: `${P}include "gone.vs"\ninclude "there.vs"\n${scene}`, [at("there.vs")]: "def dot:\n  rect 1 1\n" });
    const input = await loadProject(main, io);
    expect(input.includes).toEqual({ "there.vs": "def dot:\n  rect 1 1\n" });
    expect(compile(input).diagnostics.map((d) => `${d.code} ${d.file}:${d.line}`)).toEqual(["E307 main.vs:2"]);
  });

  describe("texts and fonts", () => {
    const mine = { written: "assets/Mine.ttf", path: at("assets", "Mine.ttf") };
    /** What is asked for, and what the compiler then says. */
    const ask = async (files: Record<string, string>): Promise<[(readonly FontRef[])[], string[]]> => {
      const { io, asked } = fakeIO(Object.fromEntries(Object.entries(files).map(([name, text]) => [at(name), text])));
      const input = await loadProject(main, io);
      return [asked, compile(input).diagnostics.map((d) => `${d.code} ${d.message}`)];
    };

    test("a text that is only in a part has fonts, also when the part is in another file", async () => {
      expect(await ask({ "main.vs": `${P}def card:\n  text "x"\nscene s for 1s:\n  use card\n` })).toEqual([[[]], []]);
      expect(await ask({ "main.vs": `${P}include "p.vs"\nscene s for 1s:\n  use card\n`, "p.vs": 'def card:\n  text "x"\n' })).toEqual([[[]], []]);
      expect(await ask({ "main.vs": `${P}scene s for 1s:\n  repeat 2:\n    text "x"\n` })).toEqual([[[]], []]);
      expect(await ask({ "main.vs": `${P}def card:\n  rect 1 1\nscene s for 1s:\n  use card\n` })).toEqual([[], []]);
    });

    test("a font file is found in a style and in an included file, from the folder of the main one", async () => {
      expect(await ask({ "main.vs": `${P}def loud:\n  font "assets/Mine.ttf"\nscene s for 1s:\n  text "x":\n    use loud\n` })).toEqual([[[mine]], []]);
      expect(await ask({ "main.vs": `${P}include "p.vs"\nscene s for 1s:\n  use card\n`, "p.vs": 'def card:\n  text "x":\n    font "assets/Mine.ttf"\n' })).toEqual([[[mine]], []]);
      expect(await ask({ "main.vs": `${P}include "p.vs"\nscene s for 1s:\n  text "x *y*":\n    use loud\n`, "p.vs": 'def loud:\n  em:\n    font "assets/Mine.ttf"\n' })).toEqual([[[mine]], []]);
    });

    test("a font file is found that is only known when everything is worked out", async () => {
      const part = "def card(words, face):\n  text words:\n    font face\n";
      expect(await ask({ "main.vs": `${P}include "p.vs"\nscene s for 1s:\n  use card("x", "assets/Mine.ttf")\n`, "p.vs": part })).toEqual([[[mine]], []]);
      expect(await ask({ "main.vs": `${P}scene s for 1s:\n  each name in "Mine", "Yours":\n    text "x":\n      font ("assets/" + name + ".ttf")\n` }))
        .toEqual([[[mine, { written: "assets/Yours.ttf", path: at("assets", "Yours.ttf") }]], []]);
      expect(await ask({ "main.vs": `${P}let folder = "assets"\nscene s for 1s:\n  text "x":\n    font (folder + "/Mine.ttf")\n` })).toEqual([[[mine]], []]);
    });
  });

  test("files that include each other are each read once, and that ends", async () => {
    const { io, read } = fakeIO({ [at("a.vs")]: `${P}include "b.vs"\n${scene}`, [at("b.vs")]: 'include "./a.vs"\ninclude "b.vs"\ndef dot:\n  rect 1 1\n' });
    const input = await loadProject(at("a.vs"), io);
    expect(read).toEqual([at("a.vs"), at("b.vs")]);
    expect(compile(input).diagnostics.map((d) => `${d.code} ${d.file}:${d.line}`)).toEqual(["E307 b.vs:1", "E307 b.vs:2"]);
  });

  test("nothing on another machine is asked for, and a script without any has no list of them", async () => {
    const { io, read } = fakeIO({ [main]: `${P}include "//host/share/p.vs"\ninclude ""\n`, [at("plain.vs")]: P });
    await loadProject(main, io);
    expect(read).toEqual([main]);
    expect(await loadProject(at("plain.vs"), io)).not.toHaveProperty("includes");
  });

  test("a chain of files that never ends is read no further than 256", async () => {
    let read = 0;
    const io: LoaderIO = { fonts: async () => ({ book: boxFonts(), problems: {} }), probe: async () => null, readFile: async () => `include "p${++read}.vs"\n` };
    await loadProject(main, io);
    expect(read).toBeLessThanOrEqual(258);
  });
});

describe("the node entry", () => {
  test("exports the loader beside the hash", () => {
    expect(nodeEntry.loadProject).toBe(loadProject);
    expect(typeof nodeEntry.sha256).toBe("function");
  });
});
