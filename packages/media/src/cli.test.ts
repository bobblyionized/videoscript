import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { copyFile, link, lstat, mkdir, readFile, readdir, rm, stat, symlink, truncate, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, posix, relative, sep, win32 } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { ALL_CODES, BUNDLED_FONTS, format, type Diagnostic, type Timeline } from "@videoscript/lang";
import { tempProject } from "../../../tests/helpers/project.js";
import { main } from "./cli.js";
import { writeThrough } from "./disk.js";
import * as api from "./index.js";
import { probe } from "./probe.js";
import { DEFAULT_EXPORT_SETTINGS, Session } from "./session.js";
import { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

// The real probe, with its calls counted: a session must not ask ffprobe twice about a file that has not changed.
vi.mock("./probe.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./probe.js")>();
  return { ...actual, probe: vi.fn(actual.probe) };
});
const probed = vi.mocked(probe);
// What is written beside a project, with a way in for another program: one that saves the same file just then.
const realWrite = (await vi.importActual<typeof import("./disk.js")>("./disk.js")).writeThrough;
vi.mock("./disk.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./disk.js")>();
  return { ...actual, writeThrough: vi.fn(actual.writeThrough) };
});
const written = vi.mocked(writeThrough);
/** The base names of the files ffprobe was asked about since the last `mockClear`, in order. */
const probedNames = (): string[] => probed.mock.calls.map(([, path]) => basename(path));

const root = fileURLToPath(new URL("../../../", import.meta.url));
/** The fonts that come with Videoscript, for a test that wants a real font file. */
const bundled = join(root, "packages", "engine", "assets", "fonts");

let tc: Toolchain;
let dataDir: string;
/** A fresh copy of the fixture project for every test. */
let dir: string;
let entry: string;
const made: string[] = [];
const p = (...parts: string[]) => join(dir, ...parts);

const savedEnv = { VIDEOSCRIPT_DATA: process.env.VIDEOSCRIPT_DATA, CLAUDE_PLUGIN_DATA: process.env.CLAUDE_PLUGIN_DATA };

/** Runs the CLI in this process and collects what it prints. */
async function run(args: string[]): Promise<{ code: number; lines: string[]; text: string }> {
  const lines: string[] = [];
  const code = await main(args, (line) => lines.push(line));
  return { code, lines, text: lines.join("\n") };
}

/** Writes a `.vs` file into the project and returns its path. */
async function script(name: string, text: string): Promise<string> {
  const path = p(name);
  await writeFile(path, text);
  return path;
}

const sha256File = async (path: string) => createHash("sha256").update(await readFile(path)).digest("hex");

const P30 = 'project "t" 1080x1920 @30\n';
/** One error, and it carries a fix. */
const BAD = `${P30}scene s for 1s:\n  rect 10 10:\n    scale 1 -> 2 ease snapp\n`;
const BAD_FIXED = BAD.replace("snapp", "snap");
/** One warning and nothing else: the image is used, and its file is not there. */
const WARN = `${P30}image ghost = "media/ghost.png"\nscene s for 1s:\n  image ghost\n`;
/** What it expects of itself is not so, in the second line of the piece already, and further down an image is missing. */
const EXPECTS = `${P30}expect palette <= 1\nimage ghost = "media/ghost.png"\nscene s for 1s:\n  expect still <= 0.5s\n  rect 10 10:\n    fill red\n  rect 20 20:\n    fill blue\n  image ghost\n`;
/** One error that no fix can be offered for. */
const NO_FIX = `${P30}scene s:\n  rect 10 10\n`;
/** Reads, and is not in canonical form (the text of the plan's formatter test). */
const UNTIDY = `${P30}scene  s  for 2s :\n    rect 10 10:\n        scale 1.05->1.2   ease snap   #k1\n        pos 5 6\n#note\n`;
const TIDY = `${P30}scene s for 2s:\n  rect 10 10:\n    scale 105% -> 120% ease snap  #k1\n    pos 5px 6px\n# note\n`;
/** Does not read: the string is never closed. */
const SYNTAX = `${P30}scene s for 1s:\n  text "oops:\n`;
/** Three scenes of two seconds with a tempo and a mark, for times given by name and in beats. */
const TIMES = `${P30}tempo 120\nmark hit at 2.5s\nscene one for 2s:\n  rect 10 10\nscene two for 2s:\n  rect 20 20\nscene three for 2s:\n  rect 30 30\n`;

beforeAll(() => {
  // The repository's own data directory unless the documented override says otherwise.
  dataDir = resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata"));
  tc = findToolchain(dataDir);
});

beforeEach(async () => {
  process.env.VIDEOSCRIPT_DATA = dataDir;
  delete process.env.CLAUDE_PLUGIN_DATA;
  ({ dir, entry } = await tempProject());
  made.push(dir);
  probed.mockClear();
});

afterEach(() => {
  for (const [name, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

afterAll(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

describe("the plan's tests", () => {
  test("check passes on the fixture", async () => {
    expect(await main(["check", entry])).toBe(0);
  });

  test("check prints what the piece expects of itself last, and it is no error", async () => {
    const path = await script("expects.vs", EXPECTS);
    const { code, lines } = await run(["check", path]);
    expect(code).toBe(0);
    expect(lines.map((line) => line.split(" ").slice(0, 2))).toEqual([["W405", "expects.vs:3:15"], ["W502", "expects.vs:2:1"], ["W506", "expects.vs:5:3"]]);
    const json = JSON.parse((await run(["check", path, "--json"])).text) as { code: string }[];
    expect(json.map((d) => d.code)).toEqual(["W405", "W502", "W506"]);
  });

  test("check prints diagnostics and exits 1 on errors", async () => {
    const bad = await script("bad.vs", BAD);
    const lines: string[] = [];
    expect(await main(["check", bad], (l) => lines.push(l))).toBe(1);
    expect(lines[0]).toMatch(/^E203 bad\.vs:\d+:\d+ unknown easing "snapp" → did you mean "snap"\? fix: /);
    // Stricter than the plan: the whole line, and nothing after it.
    expect(lines).toEqual(['E203 bad.vs:4:23 unknown easing "snapp" → did you mean "snap"? fix: 4:23-4:28="snap"']);
  });

  test("check --fix rewrites the file and then passes", async () => {
    const bad = await script("bad.vs", BAD);
    const first = await run(["check", bad, "--fix"]);
    expect(await readFile(bad, "utf8")).toBe(BAD_FIXED);
    expect(first.code).toBe(0); // nothing is wrong with the file as it now stands
    expect(first.lines).toEqual(["fixed bad.vs"]);
    const second = await run(["check", bad]);
    expect(second.code).toBe(0); // exit 0 on the second run
    expect(second.lines).toEqual([]);
  });

  test("fmt --check exits 1 when the file is not canonical; --write fixes it", async () => {
    const untidy = await script("untidy.vs", UNTIDY);
    const check = await run(["fmt", untidy, "--check"]);
    expect(check.code).toBe(1);
    expect(check.text).toContain("untidy.vs");
    expect(await readFile(untidy, "utf8")).toBe(UNTIDY); // --check never writes

    expect((await run(["fmt", untidy, "--write"])).code).toBe(0);
    expect(await readFile(untidy, "utf8")).toBe(TIDY);
    expect(await run(["fmt", untidy, "--check"])).toMatchObject({ code: 0, lines: [] });
  });

  test("explain code and explain at a time", async () => {
    const code = await run(["explain", "E203"]);
    expect(code.code).toBe(0);
    expect(code.lines).toHaveLength(1); // one paragraph
    expect(code.lines[0]).toMatch(/^E203 unknown easing\. .{100,}/);
    expect(code.lines[0]).toContain("snap");

    const at = await run(["explain", entry, "@1s"]);
    expect(at.code).toBe(0);
    expect(at.lines[0]).toMatch(/^frame 30 of 180 /);
    expect(at.text).toMatch(/^scene one, frames 0 to 59$/m);
    expect(at.text).toMatch(/#sq {2}rect 300x300 {2}mini\.vs:8/);
  });

  test("compile writes a timeline with real source ids and metadata", async () => {
    const target = p("timeline.json");
    const r = await run(["compile", entry, "-o", target]);
    expect(r.code).toBe(0);
    const tl = JSON.parse(await readFile(target, "utf8")) as Timeline;
    expect(tl.duration).toBe(180); // 180 frames
    expect(tl).toMatchObject({ version: 3, name: "mini", width: 1080, height: 1920, fps: 30 });

    const sources = Object.values(tl.sources);
    const images = sources.filter((s) => s.kind === "image");
    expect(images).toHaveLength(1);
    expect(images[0]!.id).toMatch(/^[0-9a-f]{16}$/); // a 16-hex image source
    expect(images[0]).toMatchObject({ width: 1920, height: 1080, duration: 0, path: "media/still.png" }); // 1920 wide
    // The id is the start of the hash of the file's bytes, and the record is keyed by it.
    expect(images[0]!.id).toBe((await sha256File(p("media", "still.png"))).slice(0, 16));
    expect(tl.sources[images[0]!.id]).toEqual(images[0]);

    expect(tl.audio).toHaveLength(1); // one audio clip
    const music = tl.sources[tl.audio[0]!.source]!;
    expect(music.id).toBe((await sha256File(p("media", "click_120bpm.wav"))).slice(0, 16));
    expect(music).toMatchObject({ kind: "audio", path: "media/click_120bpm.wav", width: 0, height: 0 });
    expect(music.duration).toBeCloseTo(8, 1);
    expect(tl.audio[0]).toMatchObject({ start: 0, sourceIn: 0, gainDb: -6 });
    expect(sources).toHaveLength(2);
    // The image layer draws that source.
    expect(tl.layers.find((l) => l.kind === "image")!.source).toBe(images[0]!.id);
  });

  test("an unknown command prints usage and exits 2", async () => {
    const r = await run(["wibble"]);
    expect(r.code).toBe(2);
    expect(r.lines[0]).toBe('unknown command "wibble"');
    expect(r.text).toMatch(/^usage: vs /m);
    for (const command of ["vs check FILE", "vs fmt FILE", "vs explain CODE", "vs explain FILE @TIME", "vs compile FILE", "--data DIR"]) {
      expect(r.text, command).toContain(command);
    }
  });
});

// ---------------------------------------------------------------------------
// The command line
// ---------------------------------------------------------------------------

describe("the command line", () => {
  test("no command at all prints usage and exits 2; asking for help exits 0", async () => {
    const none = await run([]);
    expect(none.code).toBe(2);
    expect(none.text).toMatch(/^usage: vs /m);
    for (const ask of [["--help"], ["-h"], ["help"]]) {
      const r = await run(ask);
      expect(r.code, ask[0]).toBe(0);
      expect(r.lines[0], ask[0]).toMatch(/^usage: vs /);
    }
  });

  test("an option that does not exist, or belongs to another command, is a usage error", async () => {
    for (const args of [["check", entry, "--wibble"], ["check", entry, "--write"], ["fmt", entry, "--fix"], ["compile", entry, "--json"], ["explain", "E203", "-o", "x"]]) {
      const r = await run(args);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.text, args.join(" ")).toMatch(/^usage: vs /m);
      expect(r.lines[0], args.join(" ")).toContain(args[args.length - 1] === "x" ? "-o" : args[args.length - 1]);
    }
    expect(await readFile(entry, "utf8")).toBe(await readFile(join(root, "tests", "fixtures", "mini.vs"), "utf8"));
  });

  test("a command with no file, or with too many, is a usage error", async () => {
    for (const args of [["check"], ["fmt"], ["compile"], ["explain"], ["check", entry, entry], ["compile", entry, "extra"], ["explain", entry, "#dot", "@1s", "@2s"]]) {
      const r = await run(args);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.text, args.join(" ")).toMatch(/^usage: vs /m);
    }
  });

  test("an option that needs a value and has none is a usage error", async () => {
    expect((await run(["check", entry, "--data"])).code).toBe(2);
    expect((await run(["compile", entry, "-o"])).code).toBe(2);
  });

  test("options may come before the command and in the --name=value form", async () => {
    expect((await run(["--data", dataDir, "check", entry])).code).toBe(0);
    expect((await run(["check", `--data=${dataDir}`, entry])).code).toBe(0);
  });

  test("a file that is not there is reported in one line, with exit 2 and no stack trace", async () => {
    for (const args of [["check", p("nope.vs")], ["fmt", p("nope.vs")], ["fmt", p("nope.vs"), "--write"], ["compile", p("nope.vs")], ["explain", p("nope.vs"), "@1s"]]) {
      const r = await run(args);
      expect(r.code, args[0]).toBe(2);
      expect(r.lines, args[0]).toHaveLength(1);
      expect(r.lines[0], args[0]).toBe(`X002 cannot read "${p("nope.vs")}": the file does not exist`); // the path as it was typed
      expect(r.text, args[0]).not.toMatch(/^\s+at /m);
    }
    expect(existsSync(p("nope.vs"))).toBe(false); // and it is not created
  });

  test("a folder given as the file is reported the same way", async () => {
    const r = await run(["check", p("media")]);
    expect(r.code).toBe(2);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatch(/^X002 cannot read /);
  });

  test("main never ends the process and prints only through the callback", async () => {
    const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
    const stdout = vi.spyOn(process.stdout, "write");
    const stderr = vi.spyOn(process.stderr, "write");
    try {
      await run(["check", await script("bad.vs", BAD)]);
      await run(["wibble"]);
      await run(["check", p("nope.vs")]);
      await run(["explain", entry, "@1s"]);
      expect(exit).not.toHaveBeenCalled();
      expect(stdout).not.toHaveBeenCalled();
      expect(stderr).not.toHaveBeenCalled();
    } finally {
      exit.mockRestore();
      stdout.mockRestore();
      stderr.mockRestore();
    }
  });
});

// ---------------------------------------------------------------------------
// The data directory
// ---------------------------------------------------------------------------

describe("the data directory", () => {
  test("is --data, then VIDEOSCRIPT_DATA, then CLAUDE_PLUGIN_DATA", async () => {
    const empty = p("empty-data");
    await mkdir(empty);

    // The flag wins over both variables.
    process.env.VIDEOSCRIPT_DATA = empty;
    process.env.CLAUDE_PLUGIN_DATA = empty;
    expect((await run(["check", entry, "--data", dataDir])).code).toBe(0);
    process.env.VIDEOSCRIPT_DATA = dataDir;
    process.env.CLAUDE_PLUGIN_DATA = dataDir;
    const flagged = await run(["check", entry, "--data", empty]);
    expect(flagged.code).toBe(2);
    expect(flagged.lines).toHaveLength(1);
    expect(flagged.lines[0]).toMatch(/^X001 toolchain missing: run setup/);
    expect(flagged.lines[0]).toContain(empty); // says which directory it looked in

    // VIDEOSCRIPT_DATA wins over CLAUDE_PLUGIN_DATA.
    process.env.VIDEOSCRIPT_DATA = dataDir;
    process.env.CLAUDE_PLUGIN_DATA = empty;
    expect((await run(["check", entry])).code).toBe(0);
    process.env.VIDEOSCRIPT_DATA = empty;
    process.env.CLAUDE_PLUGIN_DATA = dataDir;
    const fromEnv = await run(["check", entry]);
    expect(fromEnv.code).toBe(2);
    expect(fromEnv.lines[0]).toContain(empty);

    // CLAUDE_PLUGIN_DATA is used when VIDEOSCRIPT_DATA is not set.
    delete process.env.VIDEOSCRIPT_DATA;
    expect((await run(["check", entry])).code).toBe(0);
  });

  test("every command that reads media needs the toolchain; fmt and explain CODE do not", async () => {
    const empty = p("empty-data");
    await mkdir(empty);
    for (const args of [["check", entry], ["compile", entry], ["explain", entry, "@1s"]]) {
      const r = await run([...args, "--data", empty]);
      expect(r.code, args[0]).toBe(2);
      expect(r.lines[0], args[0]).toMatch(/^X001 /);
    }
    expect((await run(["fmt", entry, "--check", "--data", empty])).code).toBe(0);
    expect((await run(["explain", "E203", "--data", empty])).code).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// check
// ---------------------------------------------------------------------------

describe("check", () => {
  test("a file with nothing wrong prints nothing", async () => {
    expect(await run(["check", entry])).toEqual({ code: 0, lines: [], text: "" });
  });

  test("a file with only warnings prints them and exits 0", async () => {
    const r = await run(["check", await script("warn.vs", WARN)]);
    expect(r.code).toBe(0);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatch(/^W405 warn\.vs:2:15 the file "media\/ghost\.png" was not found/);
  });

  test("--json prints one JSON array of diagnostics", async () => {
    const r = await run(["check", await script("bad.vs", BAD), "--json"]);
    expect(r.code).toBe(1);
    expect(r.lines).toHaveLength(1); // one line, so it can be read straight off a pipe
    expect(JSON.parse(r.lines[0]!)).toEqual([
      {
        code: "E203", severity: "error", file: "bad.vs", line: 4, col: 23, endLine: 4, endCol: 28,
        message: 'unknown easing "snapp"', suggestion: "snap",
        fix: { line: 4, col: 23, endLine: 4, endCol: 28, text: "snap" },
      },
    ]);
  });

  test("--json prints an empty array for a clean file, and warnings with exit 0", async () => {
    expect(await run(["check", entry, "--json"])).toMatchObject({ code: 0, lines: ["[]"] });
    const r = await run(["check", await script("warn.vs", WARN), "--json"]);
    expect(r.code).toBe(0);
    const diagnostics = JSON.parse(r.text) as Diagnostic[];
    expect(diagnostics.map((d) => [d.code, d.severity, d.file, d.line])).toEqual([["W405", "warning", "warn.vs", 2]]);
  });

  test("--fix when nothing is fixable leaves the file alone and still reports", async () => {
    const path = await script("nofix.vs", NO_FIX);
    const before = await stat(path);
    const listed = JSON.parse((await run(["check", path, "--json"])).text) as Diagnostic[];
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.every((d) => d.fix === undefined)).toBe(true); // the premise: no diagnostic offers a fix

    const r = await run(["check", path, "--fix"]);
    expect(r.code).toBe(1);
    expect(r.lines).toEqual((await run(["check", path])).lines); // the same report as without --fix
    expect(r.lines[0]).toMatch(/^E301 nofix\.vs:2:/);
    expect(await readFile(path, "utf8")).toBe(NO_FIX);
    expect((await stat(path)).mtimeMs).toBe(before.mtimeMs); // not rewritten
  });

  test("--fix on a clean file changes nothing and says nothing", async () => {
    const before = await stat(entry);
    expect(await run(["check", entry, "--fix"])).toMatchObject({ code: 0, lines: [] });
    expect((await stat(entry)).mtimeMs).toBe(before.mtimeMs);
  });

  test("--fix applies every fix, and reports what is left", async () => {
    const text = `${P30}scene s for 1s:\n  rect 10 10:\n    scale 1 -> 2 ease snapp\n  text "x":\n    font "anton"\nscene t:\n  rect 10 10\n`;
    const path = await script("two.vs", text);
    const r = await run(["check", path, "--fix"]);
    expect(await readFile(path, "utf8")).toBe(text.replace("snapp", "snap").replace('"anton"', '"Anton"'));
    expect(r.code).toBe(1); // the scene with no duration cannot be fixed for the author
    expect(r.lines[0]).toBe("fixed two.vs");
    expect(r.lines.slice(1).map((l) => l.split(" ")[0])).toEqual(["E301"]);
  });

  test("--fix mends the file it is given, and not one that it includes: that is only listed", async () => {
    const parts = await script("parts.vs", "def dot:\n  elipse 4 4\n");
    const path = await script("uses.vs", `${P30}include "parts.vs"\nscene s for 1s:\n  use dot:\n    scael 50%\n`);
    const r = await run(["check", path, "--fix"]);
    expect(await readFile(path, "utf8")).toContain("    scale 50%\n");
    expect(await readFile(parts, "utf8")).toBe("def dot:\n  elipse 4 4\n");
    expect(r.code).toBe(1);
    expect(r.lines[0]).toBe("fixed uses.vs");
    expect(r.lines[1]).toMatch(/^E202 parts\.vs:2:3 /);
  });

  test("--fix never puts an older text over a newer one: what was saved meanwhile is what gets fixed", async () => {
    const text = `${P30}image pic = "media/still.png"\nscene s for 1s:\n  image pic:\n    scale 1 -> 2 ease snapp\n`;
    const newer = `${text}scene added for 1s:\n  rect 10 10\n`;
    // Saved while the file's media is being looked at, which can take seconds; and again while the fix is being written.
    const bad = await script("bad.vs", text);
    probed.mockImplementationOnce(async (...args) => {
      await writeFile(bad, newer);
      return probe(...args);
    });
    expect(await run(["check", bad, "--fix"])).toMatchObject({ code: 0, lines: ["fixed bad.vs"] });
    expect(await readFile(bad, "utf8")).toBe(newer.replace("snapp", "snap"));

    await writeFile(bad, text);
    written.mockImplementationOnce(async (...args) => {
      await writeFile(bad, newer);
      return writeThrough(...args);
    });
    expect(await run(["check", bad, "--fix"])).toMatchObject({ code: 0, lines: ["fixed bad.vs"] });
    expect(await readFile(bad, "utf8")).toBe(newer.replace("snapp", "snap"));
    expect((await readdir(dir)).filter((name) => name.startsWith(".vs-"))).toEqual([]);
  });

  test("--fix gives up on a file that does not stop changing, and leaves it to whoever is writing it", async () => {
    const bad = await script("bad.vs", BAD);
    let n = 0;
    written.mockImplementation(async (...args) => {
      await writeFile(bad, `${BAD}# ${++n}\n`);
      return realWrite(...args);
    });
    try {
      const r = await run(["check", bad, "--fix"]);
      expect(r.code).toBe(2);
      expect(r.lines).toEqual([`X003 cannot write "${bad}": it is being changed by another program all the time, and was left as it is`]);
    } finally {
      written.mockImplementation(realWrite);
    }
    expect(n).toBeGreaterThan(2);
    expect(await readFile(bad, "utf8")).toBe(`${BAD}# ${n}\n`);
    expect((await readdir(dir)).filter((name) => name.startsWith(".vs-"))).toEqual([]);
  });

  test("a script is whole at every moment while it is rewritten, and stays so when the disk is full", async () => {
    for (const [command, text] of [[["check", "--fix"], BAD], [["fmt", "--write"], UNTIDY]] as const) {
      const file = await script("whole.vs", text);
      written.mockImplementationOnce(async (to, data) => {
        await writeFile(to, data.subarray(0, 10));
        expect(await readFile(file, "utf8"), command[0]).toBe(text);
        throw Object.assign(new Error("full"), { code: "ENOSPC" });
      });
      const r = await run([command[0], file, command[1]]);
      expect(r, command[0]).toMatchObject({ code: 2, lines: [`X003 cannot write "${file}": the disk is full`] });
      expect(await readFile(file, "utf8"), command[0]).toBe(text);
      expect((await readdir(dir)).filter((name) => name.startsWith(".vs-")), command[0]).toEqual([]);
    }
  });

  test("a script that is reached by a link stays where it is, and the link stays a link", async () => {
    await mkdir(p("real"));
    await writeFile(p("real", "bad.vs"), BAD);
    await symlink(p("real"), p("way"), "junction");
    expect((await run(["check", p("way", "bad.vs"), "--fix"])).code).toBe(0);
    expect(await readFile(p("real", "bad.vs"), "utf8")).toBe(BAD_FIXED);
    expect((await lstat(p("way"))).isSymbolicLink()).toBe(true);
  });

  test("--fix keeps the line endings and everything else it was not asked to change", async () => {
    const crlf = BAD.replaceAll("\n", "\r\n");
    const path = await script("crlf.vs", crlf);
    expect((await run(["check", path, "--fix"])).code).toBe(0);
    expect(await readFile(path, "utf8")).toBe(BAD_FIXED.replaceAll("\n", "\r\n"));
  });

  test("--fix with --json prints only the array of what is left", async () => {
    const path = await script("bad.vs", BAD);
    expect(await run(["check", path, "--fix", "--json"])).toMatchObject({ code: 0, lines: ["[]"] });
    expect(await readFile(path, "utf8")).toBe(BAD_FIXED);
  });

  test("a file name with spaces and non-ASCII characters", async () => {
    const odd = p("odd näme ü.vs");
    await copyFile(entry, odd);
    expect(await run(["check", odd])).toMatchObject({ code: 0, lines: [] });
    await writeFile(odd, BAD);
    const r = await run(["check", odd]);
    expect(r.code).toBe(1);
    expect(r.lines[0]).toMatch(/^E203 odd näme ü\.vs:4:23 /);
  });

  test("a project in a folder with spaces and non-ASCII characters", async () => {
    const folder = p("my prøject (v2)");
    await mkdir(join(folder, "media"), { recursive: true });
    await copyFile(entry, join(folder, "mini.vs"));
    for (const name of ["still.png", "click_120bpm.wav"]) await copyFile(p("media", name), join(folder, "media", name));
    expect(await run(["check", join(folder, "mini.vs")])).toMatchObject({ code: 0, lines: [] });
    expect(existsSync(join(folder, ".videoscript", "cache", "hashes.json"))).toBe(true);
    const compiled = await run(["compile", join(folder, "mini.vs")]);
    expect(compiled.code).toBe(0);
    expect(compiled.text).toBe((await run(["compile", entry])).text); // the same timeline as from any other folder
  });

  test("the diagnostics name the file by its base name, however the path was given", async () => {
    const bad = await script("bad.vs", BAD);
    const r = await run(["check", relative(process.cwd(), bad)]);
    expect(r.lines[0]).toMatch(/^E203 bad\.vs:4:23 /);
    expect(r.text).not.toContain(dir);
  });

  test("the project cache is .videoscript/cache/hashes.json beside the .vs file", async () => {
    expect(existsSync(p(".videoscript"))).toBe(false);
    expect((await run(["check", entry])).code).toBe(0);
    const cache = JSON.parse(await readFile(p(".videoscript", "cache", "hashes.json"), "utf8")) as { version: number; files: Record<string, { hash: string }> };
    expect(cache.version).toBe(1);
    expect(Object.keys(cache.files).map((path) => basename(path)).sort()).toEqual(["click_120bpm.wav", "still.png"]);
    expect(Object.values(cache.files).every((f) => /^[0-9a-f]{64}$/.test(f.hash))).toBe(true);
    // Nothing else is left beside the file.
    expect((await readdir(dir)).sort()).toEqual([".videoscript", "media", "mini.vs"]);
    expect(await readdir(p(".videoscript"))).toEqual(["cache"]);
  });

  test("a file that names no media leaves no cache behind", async () => {
    const plain = await script("plain.vs", `${P30}scene s for 1s:\n  rect 10 10\n`);
    expect((await run(["check", plain])).code).toBe(0);
    expect(existsSync(p(".videoscript"))).toBe(false);
  });

  test("awkward assets: odd names, a huge picture and a missing one", async () => {
    const text = `${P30}image odd = "media/odd name ünï.png"\nimage huge = "media/huge_8000x6000.png"\nimage gone = "media/gone.png"\n`
      + "scene s for 1s:\n  image odd\n  image huge\n  image gone\n";
    const r = await run(["check", await script("assets.vs", text)]);
    expect(r.code).toBe(0);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatch(/^W405 assets\.vs:4:14 /);
  });

  test("a font file the script names is used, and one that cannot be is refused with the reason, and without a path of this machine", async () => {
    await mkdir(p("fonts", "A folder.ttf"), { recursive: true });
    await copyFile(join(bundled, "Anton-Regular.ttf"), p("fonts", "Mine ünï.ttf"));
    await writeFile(p("fonts", "Custom Face.ttf"), "not a real font, but a file with a font's name");
    await writeFile(p("fonts", "Cut.ttf"), (await readFile(join(bundled, "Anton-Regular.ttf"))).subarray(0, 50_000));
    const use = (font: string) => `${P30}scene s for 1s:\n  text "x":\n    font "${font}"\n`;
    for (const font of ["fonts/Mine ünï.ttf", "./fonts/../fonts/Mine ünï.ttf", p("fonts", "Mine ünï.ttf").replaceAll("\\", "/")]) {
      expect(await run(["check", await script("font.vs", use(font))]), font).toMatchObject({ code: 0, lines: [] });
    }
    const names = `the fonts are ${BUNDLED_FONTS.join(", ")}`;
    for (const [font, said] of [["fonts/Custom Face.ttf", "cannot be used: it is not a font that can be read here"], ["fonts/Cut.ttf", "cannot be used: the file is cut short"],
      ["fonts/A folder.ttf", "cannot be used: it is a folder"], ["fonts/Missing.ttf", "was not found"], ["nowhere/Missing.ttf", "was not found"],
      ["Nope Sans", names], ["media/still.png", names]] as const) {
      const r = await run(["check", await script("font.vs", use(font))]);
      expect(r.code, font).toBe(1);
      expect(r.lines, font).toHaveLength(1);
      expect(r.lines[0], font).toMatch(/^E208 font\.vs:4:10 /);
      expect(r.lines[0], font).toContain(said);
      expect(r.lines[0], font).toContain(`"${font}"`);
      expect(r.lines[0], font).not.toContain(dir);
    }
  });

  test("a file on another machine is refused, and nobody asks for it", async () => {
    // Asking is what gives the user away, so it is the asking that is counted here, whoever does it.
    probed.mockClear();
    const text = `${P30}image a = "//127.0.0.1/share/a.png"\nimage b = "file://127.0.0.1/share/b.png"\nmusic "//127.0.0.1/share/c.wav"\n`
      + 'scene s for 1s:\n  image a\n  image b\n  text "x":\n    font "//127.0.0.1/share/d.ttf"\n';
    const r = await run(["check", await script("far.vs", text)]);
    expect(r.code).toBe(1);
    expect(r.lines.map((line) => line.split(" ").slice(0, 2).join(" "))).toEqual(["E213 far.vs:2:11", "E213 far.vs:3:11", "E213 far.vs:4:7", "E213 far.vs:9:10"]);
    expect(probed).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// fmt
// ---------------------------------------------------------------------------

describe("fmt", () => {
  test("with neither flag it prints the canonical form and leaves the file alone", async () => {
    const untidy = await script("untidy.vs", UNTIDY);
    const before = await stat(untidy);
    const r = await run(["fmt", untidy]);
    expect(r.code).toBe(0);
    expect(r.lines.map((l) => `${l}\n`).join("")).toBe(TIDY);
    expect(await readFile(untidy, "utf8")).toBe(UNTIDY);
    expect((await stat(untidy)).mtimeMs).toBe(before.mtimeMs);
  });

  test("the fixture is already canonical", async () => {
    const text = await readFile(entry, "utf8");
    expect(format(text, "mini.vs")).toBe(text);
    expect(await run(["fmt", entry, "--check"])).toMatchObject({ code: 0, lines: [] });
    expect((await run(["fmt", entry])).lines.map((l) => `${l}\n`).join("")).toBe(text);
  });

  test("--write on a canonical file does not rewrite it", async () => {
    const before = await stat(entry);
    expect(await run(["fmt", entry, "--write"])).toMatchObject({ code: 0, lines: [] });
    expect((await stat(entry)).mtimeMs).toBe(before.mtimeMs);
  });

  test("--write says what it rewrote", async () => {
    const untidy = await script("untidy.vs", UNTIDY);
    expect(await run(["fmt", untidy, "--write"])).toMatchObject({ code: 0, lines: ["formatted untidy.vs"] });
  });

  test("--write on a file with syntax errors leaves it untouched and exits 1", async () => {
    const broken = await script("broken.vs", SYNTAX);
    const before = await stat(broken);
    const r = await run(["fmt", broken, "--write"]);
    expect(r.code).toBe(1);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatch(/^E103 broken\.vs:3:8 /);
    expect(await readFile(broken, "utf8")).toBe(SYNTAX);
    expect((await stat(broken)).mtimeMs).toBe(before.mtimeMs);
  });

  test("--check, and no flag, on a file with syntax errors print the errors and exit 1", async () => {
    const broken = await script("broken.vs", SYNTAX);
    for (const flags of [["--check"], []]) {
      const r = await run(["fmt", broken, ...flags]);
      expect(r.code).toBe(1);
      expect(r.lines).toHaveLength(1);
      expect(r.lines[0]).toMatch(/^E103 broken\.vs:3:8 /);
    }
  });

  test("a file that reads but does not compile is still formatted", async () => {
    // The formatter works on what is written, so an unknown easing or a missing picture is not its business.
    const path = await script("bad.vs", `${P30}image ghost = "media/ghost.png"\nscene  s for 1s:\n  rect 10 10:\n    scale 1->2 ease snapp\n`);
    expect((await run(["fmt", path, "--write"])).code).toBe(0);
    expect(await readFile(path, "utf8")).toBe(`${P30}image ghost = "media/ghost.png"\nscene s for 1s:\n  rect 10 10:\n    scale 100% -> 200% ease snapp\n`);
    expect(existsSync(p(".videoscript"))).toBe(false); // nothing was probed or hashed
    expect(probed).not.toHaveBeenCalled();
  });

  test("--write keeps Windows line endings", async () => {
    const path = await script("crlf.vs", UNTIDY.replaceAll("\n", "\r\n"));
    expect((await run(["fmt", path, "--write"])).code).toBe(0);
    expect(await readFile(path, "utf8")).toBe(TIDY.replaceAll("\n", "\r\n"));
    expect((await run(["fmt", path, "--check"])).code).toBe(0);
  });

  test("--check and --write together are refused", async () => {
    const untidy = await script("untidy.vs", UNTIDY);
    const r = await run(["fmt", untidy, "--check", "--write"]);
    expect(r.code).toBe(2);
    expect(await readFile(untidy, "utf8")).toBe(UNTIDY);
  });

  test("an empty file is canonical and prints nothing", async () => {
    const empty = await script("empty.vs", "");
    expect(await run(["fmt", empty])).toMatchObject({ code: 0, lines: [] });
    expect(await run(["fmt", empty, "--check"])).toMatchObject({ code: 0, lines: [] });
  });
});

// ---------------------------------------------------------------------------
// explain
// ---------------------------------------------------------------------------

describe("explain CODE", () => {
  test("every code has its paragraph, in either case", async () => {
    for (const code of ALL_CODES) {
      const r = await run(["explain", code]);
      expect(r.code, code).toBe(0);
      expect(r.lines, code).toHaveLength(1);
      expect(r.lines[0]!.startsWith(`${code} `), code).toBe(true);
    }
    expect((await run(["explain", "e203"])).lines).toEqual((await run(["explain", "E203"])).lines);
  });

  test("the codes the command line itself reports are explained too", async () => {
    for (const code of ["X001", "X002", "X003"]) {
      const r = await run(["explain", code]);
      expect(r.code, code).toBe(0);
      expect(r.lines, code).toHaveLength(1);
      expect(r.lines[0], code).toMatch(new RegExp(`^${code} \\w.{60,}`));
    }
  });

  test("an unknown code exits 2 and says which codes there are", async () => {
    const r = await run(["explain", "E999"]);
    expect(r.code).toBe(2);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatch(/^unknown code "E999": /);
    for (const code of ALL_CODES) expect(r.lines[0], code).toContain(code);
  });

  test("a file with no time is told how to ask", async () => {
    const r = await run(["explain", entry]);
    expect(r.code).toBe(2);
    expect(r.lines[0]).toContain("@TIME");
    expect(r.lines[0]).not.toMatch(/^unknown code/);
    // PowerShell drops an unquoted @1s before the program sees it: the answer has to say how to get a time through.
    expect(r.lines[0]).toMatch(/PowerShell.*1s/);
  });
});

describe("explain FILE @TIME", () => {
  /** The frame the answer is about, from its first line. */
  const frameOf = async (path: string, time: string): Promise<number> => {
    const r = await run(["explain", path, time]);
    expect(r.code, time).toBe(0);
    const m = /^frame (-?\d+) /.exec(r.lines[0] ?? "");
    expect(m, `${time}: ${r.lines[0]}`).not.toBeNull();
    return Number(m![1]);
  };

  test("a time in seconds, milliseconds and frames", async () => {
    expect(await frameOf(entry, "@1s")).toBe(30);
    expect(await frameOf(entry, "@1.5s")).toBe(45);
    expect(await frameOf(entry, "@1500ms")).toBe(45);
    expect(await frameOf(entry, "@45f")).toBe(45);
    expect(await frameOf(entry, "@0f")).toBe(0);
    expect(await frameOf(entry, "@0")).toBe(0); // zero is the same time in every unit, as in the language
    expect(await frameOf(entry, "@179f")).toBe(179); // the last frame
    expect(await frameOf(entry, "@0.1s")).toBe(3); // 0.1 * 30 is 3.0000000000000004, and is frame 3
    expect(await frameOf(entry, "@4.1s")).toBe(123); // 4.1 * 30 is 122.99999999999999, and is frame 123, as in the compiler
    expect(await frameOf(entry, "@250ms")).toBe(7); // 7.5 frames in: frame 7 is the one on screen
    expect(await frameOf(entry, "@1s+15f")).toBe(45);
    expect(await frameOf(entry, "@2s-1f")).toBe(59);
    expect(await frameOf(entry, "1s")).toBe(30); // the "@" may be left out
  });

  test("the answer names the scene, the layers and the lines that put them there", async () => {
    const two = await run(["explain", entry, "@75f"]);
    expect(two.code).toBe(0);
    expect(two.text).toMatch(/^scene two, frames 60 to 119$/m);
    expect(two.text).toMatch(/^ {2}intent: the picture and a title$/m);
    expect(two.text).toMatch(/image media\/still\.png 960x540 {2}mini\.vs:13/);
    // Its size is that of its letters, as the compiler has measured them, and a line is 1.2 times as high as they are large.
    expect(two.text).toMatch(/text "MINI" 325\.875x230\.4 {2}mini\.vs:15/);
    expect(two.text).not.toContain("#sq");
    expect(two.text).not.toContain(dir); // the picture is named as the script names it

    const three = await run(["explain", entry, "@5s"]);
    expect(three.text).toMatch(/^scene three, frames 120 to 179$/m);
    expect(three.text).toMatch(/#dot {2}ellipse 400x400 {2}mini\.vs:22/);
    expect(three.text).toMatch(/zoom 1\d\d(\.\d+)?% \(moving until frame 180\)/);
  });

  test("a time past the end is answered in one line, not with an error", async () => {
    const r = await run(["explain", entry, "@10s"]);
    expect(r).toMatchObject({ code: 0, lines: ["frame 300 is past the end: the piece runs from frame 0 to frame 179 (6s at 30 fps)"] });
    expect((await run(["explain", entry, "@6s"])).lines).toEqual(["frame 180 is past the end: the piece runs from frame 0 to frame 179 (6s at 30 fps)"]);
    expect((await run(["explain", entry, "@end"])).lines[0]).toMatch(/^frame 180 is past the end/);
    expect((await run(["explain", entry, "@0s-1f"])).lines[0]).toMatch(/^frame -1 is before the start/);
    expect((await run(["explain", entry, "@999999999999s"])).lines[0]).toMatch(/ is past the end/);
  });

  test("a time given by a mark, a scene edge or the end", async () => {
    const path = await script("times.vs", TIMES);
    expect(await frameOf(path, "@hit")).toBe(75);
    expect((await run(["explain", path, "@hit"])).text).toMatch(/^marks on this frame: hit$/m);
    expect(await frameOf(path, "@hit-1f")).toBe(74);
    expect(await frameOf(path, "@hit+0.5s")).toBe(90);
    expect(await frameOf(path, "@two.start")).toBe(60);
    expect(await frameOf(path, "@one.end")).toBe(60);
    expect(await frameOf(path, "@three.end-1f")).toBe(179);
    expect(await frameOf(path, "@end-1f")).toBe(179);
    expect(await frameOf(path, "@end-1s")).toBe(150);
  });

  test("a time in beats, bars and musical positions, with the file's tempo", async () => {
    const path = await script("times.vs", TIMES); // 120 beats a minute: a beat is 15 frames
    expect(await frameOf(path, "@2b")).toBe(30);
    expect(await frameOf(path, "@1bar")).toBe(60);
    expect(await frameOf(path, "@1:1")).toBe(0);
    expect(await frameOf(path, "@2:1")).toBe(60);
    expect(await frameOf(path, "@1:2.3")).toBe(22); // a beat and two sixteenths: 22.5 frames in
    expect(await frameOf(path, "@2:1-1b")).toBe(45);

    // A position counts from the tempo's offset; a length in beats does not.
    const late = await script("late.vs", TIMES.replace("tempo 120", "tempo 120 offset 1s"));
    expect(await frameOf(late, "@1:1")).toBe(30);
    expect(await frameOf(late, "@2b")).toBe(30);
  });

  test("a time that cannot be worked out exits 2 and says why", async () => {
    const path = await script("times.vs", TIMES);
    const fails = async (file: string, time: string, why: RegExp) => {
      const r = await run(["explain", file, time]);
      expect(r.code, time).toBe(2);
      expect(r.lines, time).toHaveLength(1);
      expect(r.lines[0], time).toMatch(why);
    };
    await fails(path, "@45", /needs a unit.*@45f.*@45s/);
    await fails(path, "@45px", /not a time/);
    await fails(path, "@45furlongs", /unknown unit "furlongs"/);
    await fails(path, "@hitt", /^unknown mark "hitt" → did you mean "hit"\?: the marks are hit$/);
    await fails(path, "@wibble", /^unknown mark "wibble": the marks are hit$/);
    await fails(entry, "@wibble", /^unknown mark "wibble": the file has no marks$/);
    await fails(path, "@two", /"two" is a scene: write @two\.start or @two\.end/);
    await fails(path, "@twoo.start", /^unknown scene "twoo" → did you mean "two\.start"\?: the scenes are one, two, three$/);
    await fails(path, "@tow.end", /^unknown scene "tow": the scenes are one, two, three$/); // the language's rule: a short word is not corrected over two edits
    await fails(path, "@two.middle", /SCENE\.start or SCENE\.end/);
    await fails(path, "@scene.start", /enclosing scene/);
    await fails(path, "@0:1", /count from 1/);
    await fails(path, "@1:5", /count from 1/);
    await fails(path, "@", /not a time/);
    await fails(path, "@1s+", /not a time/);
    await fails(path, "@1s+2", /needs a unit/);
    // The fixture has no tempo line.
    await fails(entry, "@2b", /no tempo/);
    await fails(entry, "@1bar", /no tempo/);
    await fails(entry, "@1:1", /no tempo/);
    await fails(entry, "@1s+1b", /no tempo/);
  });

  test("a file with errors gets its diagnostics and exit 1", async () => {
    const r = await run(["explain", await script("bad.vs", BAD), "@0s"]);
    expect(r.code).toBe(1);
    expect(r.lines[0]).toMatch(/^E203 bad\.vs:4:23 /);
  });

  test("a piece with no scenes is answered, not refused", async () => {
    const r = await run(["explain", await script("empty.vs", P30), "@0s"]);
    expect(r).toMatchObject({ code: 0, lines: ["the piece has no frames: it has no scenes"] });
  });
});

describe("explain FILE ID", () => {
  test("one element over its life, or at a time, with its # or without", async () => {
    const life = await run(["explain", entry, "#dot"]);
    expect(life.code).toBe(0);
    expect(life.lines.slice(0, 3)).toEqual([
      expect.stringMatching(/^#dot {2}ellipse 400x400 {2}mini\.vs:22$/),
      "there on frames 120 to 179 (4s to 5.967s), in scene three",
      expect.stringMatching(/^ {2}frame 120 \(4s\): x \d+ to \d+, y \d+ to \d+; the camera moves until frame 180$/),
    ]);
    expect((await run(["explain", entry, "dot"])).lines).toEqual(life.lines);

    const then = await run(["explain", entry, "#dot", "@5s"]);
    expect(then).toMatchObject({ code: 0 });
    expect(then.lines[0]).toBe("frame 150 (5s), in scene three");
    expect((await run(["explain", entry, "dot", "150f"])).lines).toEqual(then.lines);
    expect((await run(["explain", entry, "#dot", "@1s"])).lines).toEqual(["#dot is not there on frame 30: it is there on frames 120 to 179"]);
  });

  test("a name that is a mark as well is the mark, unless it has its #", async () => {
    const path = await script("both.vs", `${TIMES}\n  rect 10 10  #hit\n`);
    expect((await run(["explain", path, "hit"])).lines[0]).toMatch(/^frame 75 /);
    expect((await run(["explain", path, "#hit"])).lines[0]).toMatch(/^#hit {2}rect 10x10 {2}both\.vs:/);
  });

  test("an ID that nothing has, and a time that is none, exit 2 and say what there is", async () => {
    expect(await run(["explain", entry, "#dott"])).toMatchObject({ code: 2, lines: [expect.stringMatching(/^nothing is called #dott → did you mean #dot\?: the IDs are /)] });
    expect(await run(["explain", entry, "#wibble", "@1s"])).toMatchObject({ code: 2, lines: [expect.stringMatching(/^nothing is called #wibble: the IDs are /)] });
    expect(await run(["explain", entry, "#dot", "@wibble"])).toMatchObject({ code: 2, lines: [expect.stringMatching(/^unknown mark "wibble"/)] });
  });
});

// ---------------------------------------------------------------------------
// compile
// ---------------------------------------------------------------------------

describe("compile", () => {
  /** True if the text holds anything that looks like a path on this machine. */
  const expectNoLocalPath = (text: string) => {
    for (const local of [dir, dirname(dir), root]) {
      expect(text).not.toContain(local);
      expect(text).not.toContain(local.replaceAll("\\", "/"));
      expect(text).not.toContain(local.replaceAll("\\", "\\\\")); // as JSON writes a backslash
    }
    expect(text).not.toMatch(/[A-Za-z]:[\\/]/); // a drive
    expect(text).not.toContain("\\\\"); // any backslash at all
    expect(text).not.toMatch(/"path": "\//); // a path from the root
  };

  test("without -o the timeline goes to standard output, and it is the same text as with -o", async () => {
    const printed = await run(["compile", entry]);
    expect(printed.code).toBe(0);
    const tl = JSON.parse(printed.text) as Timeline;
    expect(tl.duration).toBe(180);

    const target = p("timeline.json");
    const written = await run(["compile", entry, "-o", target]);
    expect(written).toMatchObject({ code: 0, lines: [`wrote ${target} (180 frames)`] });
    const file = await readFile(target, "utf8");
    expect(file).toBe(`${printed.text}\n`);
    expect(file.endsWith("}\n")).toBe(true);
    expect(file).not.toContain("\r");
  });

  test("there is no absolute path anywhere in the output", async () => {
    const printed = await run(["compile", entry]);
    expectNoLocalPath(printed.text);
    const tl = JSON.parse(printed.text) as Timeline;
    for (const source of Object.values(tl.sources)) {
      expect(isAbsolute(source.path), source.path).toBe(false);
      expect(win32.isAbsolute(source.path), source.path).toBe(false);
      expect(posix.isAbsolute(source.path), source.path).toBe(false);
    }
    expect(Object.values(tl.sources).map((s) => s.path).sort()).toEqual(["media/click_120bpm.wav", "media/still.png"]);
    for (const statement of Object.values(tl.statements)) expect(statement.file).toBe("mini.vs");
  });

  test("a file named in full in the script is still written relative to the script", async () => {
    // Authors do write absolute paths. The timeline says where the file is from the script's folder, and no more.
    const absolute = p("media", "still.png").replaceAll("\\", "/");
    const text = `${P30}image a = "${absolute}"\nimage b = "./media/../media/still.png"\nscene s for 1s:\n  image a\n  image b\n`;
    const printed = await run(["compile", await script("abs.vs", text)]);
    expect(printed.code).toBe(0);
    expectNoLocalPath(printed.text);
    const tl = JSON.parse(printed.text) as Timeline;
    expect(Object.values(tl.sources).map((s) => s.path)).toEqual(["media/still.png"]); // one file, one source
    expect(probedNames()).toEqual(["still.png"]); // and it was probed once
  });

  test("the output is the same every time, and wherever the project is kept", async () => {
    const first = (await run(["compile", entry])).text;
    expect((await run(["compile", entry])).text).toBe(first);
    const other = await tempProject();
    made.push(other.dir);
    expect((await run(["compile", other.entry])).text).toBe(first);
  });

  test("keys are sorted, so the text does not depend on how the timeline was built", async () => {
    const text = (await run(["compile", entry])).text;
    const sorted = (value: unknown): boolean => {
      if (Array.isArray(value)) return value.every(sorted);
      if (typeof value !== "object" || value === null) return true;
      const keys = Object.keys(value);
      return keys.join("\n") === [...keys].sort().join("\n") && Object.values(value).every(sorted);
    };
    expect(sorted(JSON.parse(text))).toBe(true);
    expect(text.split("\n")[1]).toMatch(/^ {2}"audio": \[$/); // indented by two spaces
  });

  test("-o creates the folders it needs", async () => {
    const target = p("out", "deep er", "tl.json");
    expect((await run(["compile", entry, "-o", target])).code).toBe(0);
    expect((JSON.parse(await readFile(target, "utf8")) as Timeline).duration).toBe(180);
  });

  test("--out is the long form of -o", async () => {
    const target = p("long.json");
    expect((await run(["compile", entry, "--out", target])).code).toBe(0);
    expect(existsSync(target)).toBe(true);
  });

  test("a file with errors writes nothing and exits 1", async () => {
    const bad = await script("bad.vs", BAD);
    const target = p("out", "tl.json");
    const r = await run(["compile", bad, "-o", target]);
    expect(r.code).toBe(1);
    expect(r.lines).toEqual(['E203 bad.vs:4:23 unknown easing "snapp" → did you mean "snap"? fix: 4:23-4:28="snap"']);
    expect(existsSync(target)).toBe(false);
    expect(existsSync(p("out"))).toBe(false); // not even the folder

    const printed = await run(["compile", bad]);
    expect(printed.code).toBe(1);
    expect(printed.lines).toEqual(r.lines); // the diagnostics, and no JSON
  });

  test("an older output is left as it was when the file no longer compiles", async () => {
    const target = p("tl.json");
    expect((await run(["compile", entry, "-o", target])).code).toBe(0);
    const good = await readFile(target, "utf8");
    await writeFile(entry, BAD);
    expect((await run(["compile", entry, "-o", target])).code).toBe(1);
    expect(await readFile(target, "utf8")).toBe(good);
  });

  test("warnings do not stop it: with -o they are printed, without -o only the JSON is", async () => {
    const warn = await script("warn.vs", WARN);
    const target = p("warn.json");
    const written = await run(["compile", warn, "-o", target]);
    expect(written.code).toBe(0);
    expect(written.lines).toHaveLength(2);
    expect(written.lines[0]).toMatch(/^W405 warn\.vs:2:15 /);
    expect(written.lines[1]).toBe(`wrote ${target} (30 frames)`);
    const tl = JSON.parse(await readFile(target, "utf8")) as Timeline;
    expect(Object.keys(tl.sources)).toEqual(["missing:ghost"]);
    expect(tl.sources["missing:ghost"]).toMatchObject({ kind: "image", path: "media/ghost.png" });

    const printed = await run(["compile", warn]);
    expect(printed.code).toBe(0);
    expect(JSON.parse(printed.text)).toEqual(tl); // nothing but the timeline, so it can be piped
  });

  test("a piece with no scenes compiles to a timeline of no frames", async () => {
    const r = await run(["compile", await script("empty.vs", P30)]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.text)).toMatchObject({ duration: 0, scenes: [], layers: [] });
  });

  test("awkward assets and an awkward file name", async () => {
    const text = `${P30}image odd = "media/odd name ünï.png"\nimage huge = "media/huge_8000x6000.png"\nscene s for 1s:\n  image odd\n  image huge\n`;
    const r = await run(["compile", await script("ödd name.vs", text)]);
    expect(r.code).toBe(0);
    const tl = JSON.parse(r.text) as Timeline;
    const byPath = Object.fromEntries(Object.values(tl.sources).map((s) => [s.path, s]));
    expect(byPath["media/odd name ünï.png"]).toMatchObject({ kind: "image", width: 1081, height: 607 });
    expect(byPath["media/huge_8000x6000.png"]).toMatchObject({ kind: "image", width: 8000, height: 6000 });
    expect(Object.values(tl.statements).every((s) => s.file === "ödd name.vs")).toBe(true);
  });

  test("-o is a .json file, and never the script or a file the script names", async () => {
    const before = { script: await readFile(entry), picture: await sha256File(p("media", "still.png")) };
    for (const target of [entry, p("media", "still.png"), p("timeline"), p("tl.json.txt")]) {
      const r = await run(["compile", entry, "-o", target]);
      expect(r.code, target).toBe(2);
      expect(r.lines[0], target).toBe(`the timeline is written as JSON: "-o" takes a path that ends in .json, not "${target}"`);
    }
    expect(await readFile(entry)).toEqual(before.script);
    expect(await sha256File(p("media", "still.png"))).toBe(before.picture);

    // One with the right name can still be one of the project's own, under any spelling and whatever it is.
    const text = `${P30}image notes = "media/Notes.json"\nmusic "bed.json"\nscene s for 1s:\n  image notes\n`;
    await writeFile(p("media", "Notes.json"), '{"mine":1}');
    await copyFile(p("media", "click_120bpm.wav"), p("bed.json"));
    const named = await script("named.json", text);
    await link(named, p("linked.json"));
    for (const [target, what] of [[named, "the script itself"], [p("linked.json"), "the script itself"], [p("media", ".", "Notes.json"), "a file the script uses"], [p("bed.json"), "a file the script uses"]] as const) {
      const bytes = await readFile(target);
      const r = await run(["compile", named, "-o", target]);
      expect(r.code, target).toBe(2);
      expect(r.lines.at(-1), target).toBe(`X003 cannot write "${target}": it is ${what}`);
      expect(await readFile(target), target).toEqual(bytes);
    }
    expect((await run(["compile", named, "-o", p("TL.JSON")])).code).toBe(0);
  });

  test("an output that cannot be written is one line and exit 2", async () => {
    // A folder cannot be created under a file.
    const r = await run(["compile", entry, "-o", p("mini.vs", "tl.json")]);
    expect(r.code).toBe(2);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toBe(`X003 cannot write "${p("mini.vs", "tl.json")}": a file is where a folder has to be`);
    expect(await readFile(entry, "utf8")).toBe(await readFile(join(root, "tests", "fixtures", "mini.vs"), "utf8"));
  });
});

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

describe("Session", () => {
  const imageId = async () => (await sha256File(p("media", "still.png"))).slice(0, 16);
  const audioId = async () => (await sha256File(p("media", "click_120bpm.wav"))).slice(0, 16);

  test("open compiles the project and says where its cache is", async () => {
    const session = await Session.open(entry, tc);
    expect(session.entry).toBe(entry);
    expect(session.cacheDir).toBe(p(".videoscript", "cache"));
    const state = session.state();
    expect(state.revision).toBe(1);
    expect(state.diagnostics).toEqual([]);
    expect(state.timeline!.duration).toBe(180);
    expect(state.segments.map((s) => [s.index, s.start, s.end])).toEqual([[0, 0, 60], [1, 60, 120], [2, 120, 180]]);
    expect(state.segments.every((s) => /^[0-9a-f]{64}$/.test(s.hash))).toBe(true);
    expect(state.dirty).toEqual([0, 1, 2]);
    expect(state.dirtyRanges).toEqual([[0, 180]]);
    expect(session.text()).toBe(await readFile(entry, "utf8"));
    expect(session.problem()).toBeNull();
    expect(existsSync(p(".videoscript", "cache", "hashes.json"))).toBe(true);
  });

  test("a file it includes is read again with it, and is one of its files", async () => {
    const parts = await script("parts.vs", "def dot:\n  ellipse 40 40\n");
    const session = await Session.open(await script("uses.vs", `${P30}include "parts.vs"\nimage gone = "gone.png"\nscene s for 1s:\n  use dot\n  image gone\n`), tc);
    expect(session.state()).toMatchObject({ revision: 1, diagnostics: [{ code: "W405" }] });
    expect(session.files()).toEqual([parts, p("gone.png")]);
    expect(await session.refresh()).toMatchObject({ revision: 1, dirty: [] });
    await writeFile(parts, "def dot:\n  ellipse 60 60\n");
    expect(await session.refresh()).toMatchObject({ revision: 2, dirty: [0] });
    await rm(parts);
    // What is shown stays, and the script says what it misses.
    const state = await session.refresh();
    expect(state.revision).toBe(2);
    expect(state.diagnostics).toMatchObject([{ code: "E307", file: "uses.vs", line: 2 }]);
    expect(state.timeline).not.toBeNull();
    expect(session.problem()).toBeNull();
  });

  test("a drawing is one of its files, and one that is saved again is drawn again", async () => {
    const svg = (width: number): string => `<svg viewBox="0 0 40 40"><rect width="${width}" height="9" fill="#f00"/></svg>`;
    const logo = await script("logo.svg", svg(20));
    const session = await Session.open(await script("draws.vs", `${P30}svg logo = "logo.svg"\nscene s for 1s:\n  svg logo  #l\n`), tc);
    expect(session.state()).toMatchObject({ revision: 1, diagnostics: [] });
    expect(session.files()).toEqual([logo]);
    expect(await session.refresh()).toMatchObject({ revision: 1, dirty: [] });
    await writeFile(logo, svg(30));
    expect(await session.refresh()).toMatchObject({ revision: 2, dirty: [0] });
    await writeFile(logo, "<svg");
    // One that is only half written keeps what was there on the screen.
    expect(await session.refresh()).toMatchObject({ revision: 2, diagnostics: [{ code: "E217", line: 2 }] });
    expect(session.state().timeline).not.toBeNull();
    await rm(logo);
    expect(await session.refresh()).toMatchObject({ revision: 3, diagnostics: [{ code: "W405" }] });
  });

  test("a relative entry is made absolute", async () => {
    const session = await Session.open(relative(process.cwd(), entry), tc);
    expect(session.entry).toBe(entry);
    expect(session.cacheDir).toBe(p(".videoscript", "cache"));
    expect(session.sourcePath(await imageId())).toBe(p("media", "still.png"));
  });

  test("sourcePath answers only for ids in the current timeline", async () => {
    const session = await Session.open(entry, tc);
    const image = await imageId();
    const audio = await audioId();
    expect(session.sourcePath(image)).toBe(p("media", "still.png"));
    expect(session.sourcePath(audio)).toBe(p("media", "click_120bpm.wav"));
    for (const id of ["0000000000000000", "", "missing:still", "../../secret", "__proto__", "constructor", "toString", image.toUpperCase(), `${image}0`]) {
      expect(session.sourcePath(id), id).toBeNull();
    }

    // The picture is dropped from the script: its id is no longer served, though the file is still on disk.
    const text = await readFile(entry, "utf8");
    await writeFile(entry, text.replace('image still = "media/still.png"\n', "").replace("  image still:\n    size 960px 540px\n", ""));
    const next = await session.refresh();
    expect(next.diagnostics).toEqual([]);
    expect(Object.keys(next.timeline!.sources)).toEqual([audio]);
    expect(session.sourcePath(image)).toBeNull();
    expect(session.sourcePath(audio)).toBe(p("media", "click_120bpm.wav"));

    // And it is served again when the script names it again.
    await writeFile(entry, text);
    await session.refresh();
    expect(session.sourcePath(image)).toBe(p("media", "still.png"));
  });

  test("a source in the timeline carries the path as the script has it, never where it is on this machine", async () => {
    const session = await Session.open(entry, tc);
    const sources = session.state().timeline!.sources;
    expect(sources[await imageId()]).toEqual({ id: await imageId(), kind: "image", path: "media/still.png", duration: 0, width: 1920, height: 1080 });
    expect(sources[await audioId()]!.path).toBe("media/click_120bpm.wav");
    expect(JSON.stringify(session.state())).not.toContain(basename(dir));
  });

  test("a second refresh with no change probes nothing and changes nothing", async () => {
    const session = await Session.open(entry, tc);
    expect(probedNames().sort()).toEqual(["click_120bpm.wav", "still.png"]);
    const before = session.state();

    probed.mockClear();
    const again = await session.refresh();
    expect(probed).not.toHaveBeenCalled();
    expect(again.timeline).toBe(before.timeline); // the very same object
    expect(again.segments).toBe(before.segments);
    expect(again.revision).toBe(before.revision);
    expect(again.dirty).toEqual([]);
    expect(again.dirtyRanges).toEqual([]);
    expect(session.state()).toBe(again);

    // An edit to the script that touches no file is not a reason to ask ffprobe either.
    await writeFile(entry, (await readFile(entry, "utf8")).replace("fill ink\n  zoom", "fill signal\n  zoom"));
    const edited = await session.refresh();
    expect(probed).not.toHaveBeenCalled();
    expect(edited.revision).toBe(before.revision + 1);
    expect(edited.dirty).toEqual([2]);
    expect(edited.dirtyRanges).toEqual([[120, 180]]);
  });

  test("a file that changed on disk is probed again, and only that file", async () => {
    const session = await Session.open(entry, tc);
    const oldId = await imageId();
    probed.mockClear();

    await copyFile(p("media", "odd name ünï.png"), p("media", "still.png"));
    const next = await session.refresh();
    expect(probedNames()).toEqual(["still.png"]);
    const newId = await imageId();
    expect(newId).not.toBe(oldId);
    expect(next.timeline!.sources[newId]).toMatchObject({ kind: "image", path: "media/still.png", width: 1081, height: 607 });
    expect(next.revision).toBe(2);
    expect(session.sourcePath(newId)).toBe(p("media", "still.png"));
    expect(session.sourcePath(oldId)).toBeNull();
  });

  test("a file the script starts to name is probed on the next refresh; the others are not asked about again", async () => {
    const session = await Session.open(entry, tc);
    probed.mockClear();
    const text = await readFile(entry, "utf8");
    await writeFile(entry, text.replace("bg paper\n", 'image odd = "media/odd name ünï.png"\nbg paper\n').replace("  text \"MINI\":", "  image odd\n  text \"MINI\":"));
    const next = await session.refresh();
    expect(next.diagnostics).toEqual([]);
    expect(probedNames()).toEqual(["odd name ünï.png"]);
    const odd = Object.values(next.timeline!.sources).find((s) => s.path === "media/odd name ünï.png")!;
    expect(odd).toMatchObject({ width: 1081, height: 607 });
    expect(session.sourcePath(odd.id)).toBe(p("media", "odd name ünï.png"));
  });

  test("a file that goes missing, and comes back, is noticed", async () => {
    const session = await Session.open(entry, tc);
    const id = await imageId();
    const bytes = await readFile(p("media", "still.png"));

    await rm(p("media", "still.png"));
    const gone = await session.refresh();
    expect(gone.diagnostics.map((d) => d.code)).toEqual(["W405"]);
    expect(Object.keys(gone.timeline!.sources)).toContain("missing:still");
    expect(session.sourcePath(id)).toBeNull();
    expect(session.sourcePath("missing:still")).toBeNull();

    await writeFile(p("media", "still.png"), bytes);
    const back = await session.refresh();
    expect(back.diagnostics).toEqual([]);
    expect(session.sourcePath(id)).toBe(p("media", "still.png"));
  });

  test("a broken save keeps the last good timeline and lists the diagnostics", async () => {
    const session = await Session.open(entry, tc);
    const good = session.state();
    const text = await readFile(entry, "utf8");

    await writeFile(entry, `${text}wibble\n`);
    const bad = await session.refresh();
    expect(bad.timeline).toBe(good.timeline);
    expect(bad.revision).toBe(good.revision);
    expect(bad.segments).toBe(good.segments);
    expect(bad.dirty).toEqual([]);
    expect(bad.diagnostics.some((d) => d.code === "E111")).toBe(true);
    expect(session.text()).toBe(`${text}wibble\n`);
    // What the last good timeline draws can still be fetched.
    expect(session.sourcePath(await imageId())).toBe(p("media", "still.png"));

    // The diagnostics follow the text though the revision stands still.
    await writeFile(entry, `${text}wobble\n`);
    const worse = await session.refresh();
    expect(worse.revision).toBe(good.revision);
    expect(worse.diagnostics).not.toEqual(bad.diagnostics);

    await writeFile(entry, text);
    const mended = await session.refresh();
    expect(mended.timeline).toBe(good.timeline);
    expect(mended.diagnostics).toEqual([]);
    expect(mended.revision).toBe(good.revision);
  });

  test("an id never answers with a file whose bytes are no longer the ones it stands for", async () => {
    const session = await Session.open(entry, tc);
    const oldId = await imageId();
    const good = session.state();
    // The script breaks, and the picture is replaced while it is broken: the timeline shown is the old one.
    await writeFile(entry, `${await readFile(entry, "utf8")}wibble\n`);
    await copyFile(p("media", "odd name ünï.png"), p("media", "still.png"));
    const bad = await session.refresh();
    expect(bad.timeline).toBe(good.timeline);
    expect(Object.keys(bad.timeline!.sources)).toContain(oldId);
    // The old id is still in that timeline, and the file at its path now holds another picture.
    expect(session.sourcePath(oldId)).toBeNull();
    expect(session.sourcePath(await audioId())).toBe(p("media", "click_120bpm.wav"));
  });

  test("a half-written file is a state, not a crash", async () => {
    const session = await Session.open(entry, tc);
    const good = session.state();
    const text = await readFile(entry, "utf8");

    await truncate(entry, 0);
    const empty = await session.refresh();
    expect(empty.timeline).toBe(good.timeline);
    expect(empty.diagnostics.length).toBeGreaterThan(0);

    await writeFile(entry, text.slice(0, text.indexOf('"MINI"') + 3)); // cut off inside a string
    const half = await session.refresh();
    expect(half.timeline).toBe(good.timeline);
    expect(half.diagnostics.some((d) => d.code === "E103")).toBe(true);

    await writeFile(entry, text);
    expect((await session.refresh()).diagnostics).toEqual([]);
  });

  test("a file that is momentarily not there keeps the last state", async () => {
    const session = await Session.open(entry, tc);
    const good = session.state();
    const text = await readFile(entry, "utf8");

    await rm(entry);
    const missing = await session.refresh(); // does not reject
    expect(missing.timeline).toBe(good.timeline);
    expect(missing.revision).toBe(good.revision);
    expect(missing.diagnostics).toBe(good.diagnostics);
    expect(missing.segments).toBe(good.segments);
    // The first state said every segment was new. Nothing is new now.
    expect(missing.dirty).toEqual([]);
    expect(missing.dirtyRanges).toEqual([]);
    expect(session.state()).toBe(missing);
    expect(session.text()).toBe(text);
    expect(session.sourcePath(await imageId())).toBe(p("media", "still.png"));
    // Whoever shows the state can say that what is shown is no longer what is on disk.
    expect(session.problem()).toBe("the file does not exist");

    // A folder where the file was is no more readable than nothing.
    await mkdir(entry);
    expect((await session.refresh()).timeline).toBe(good.timeline);
    expect(session.problem()).toBe("it is a folder");
    await rm(entry, { recursive: true });

    await writeFile(entry, text.replace("fill ink\n  zoom", "fill signal\n  zoom"));
    const back = await session.refresh();
    expect(back.revision).toBe(good.revision + 1);
    expect(back.dirty).toEqual([2]);
    expect(session.problem()).toBeNull();
  });

  test("opening a file that is not there is an error with a code, and creates nothing", async () => {
    const error = await Session.open(p("nope.vs"), tc).then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(VsError);
    expect((error as VsError).code).toBe("X002");
    expect((error as VsError).message).toMatch(/^X002 cannot read .*nope\.vs.*: the file does not exist$/);
    expect(existsSync(p(".videoscript"))).toBe(false);
  });

  test("opening a file with errors gives a state with no timeline", async () => {
    const session = await Session.open(await script("bad.vs", BAD), tc);
    const state = session.state();
    expect(state.timeline).toBeNull();
    expect(state.revision).toBe(0);
    expect(state.segments).toEqual([]);
    expect(state.diagnostics.map((d) => [d.code, d.file])).toEqual([["E203", "bad.vs"]]);
    expect(session.sourcePath("0000000000000000")).toBeNull();

    await writeFile(session.entry, BAD_FIXED);
    const fixed = await session.refresh();
    expect(fixed.timeline!.duration).toBe(30);
    expect(fixed.revision).toBe(1);
  });

  test("a toolchain that cannot probe is an error, not a project of missing files", async () => {
    const broken: Toolchain = { ...tc, ffprobe: p("no-such-ffprobe.exe") };
    await expect(Session.open(entry, broken)).rejects.toThrow(/X001/);
    // A script that names no media never needs ffprobe.
    const plain = await Session.open(await script("plain.vs", `${P30}scene s for 1s:\n  rect 10 10\n`), broken);
    expect(plain.state().timeline!.duration).toBe(30);
  });

  test("a probe that fails during a refresh rejects and leaves the state as it was", async () => {
    const session = await Session.open(entry, tc);
    const good = session.state();
    probed.mockRejectedValueOnce(new VsError("X001", "toolchain missing: ffprobe cannot be started"));
    await copyFile(p("media", "odd name ünï.png"), p("media", "still.png")); // a reason to probe
    await expect(session.refresh()).rejects.toThrow(/X001/);
    expect(session.state()).toBe(good);
    // The next refresh is not poisoned by the one that failed.
    const next = await session.refresh();
    expect(next.revision).toBe(good.revision + 1);
    expect(Object.values(next.timeline!.sources).find((s) => s.kind === "image")).toMatchObject({ width: 1081 });
  });

  test("refreshes asked for at the same time run one after another", async () => {
    const session = await Session.open(entry, tc);
    const text = await readFile(entry, "utf8");
    await writeFile(entry, text.replace("fill ink\n  zoom", "fill signal\n  zoom"));
    const [a, b, c] = await Promise.all([session.refresh(), session.refresh(), session.refresh()]);
    expect(a!.revision).toBe(2);
    expect(a!.dirty).toEqual([2]);
    expect(b!.revision).toBe(2);
    expect(b!.dirty).toEqual([]);
    expect(c!.timeline).toBe(a!.timeline);
    expect(session.state()).toBe(c);
  });

  test("the export settings are part of every segment's hash, and have defaults", async () => {
    expect(DEFAULT_EXPORT_SETTINGS).toEqual({ codec: "avc", bitrate: 12_000_000, engine: "unversioned", scale: 1 });
    const usual = await Session.open(entry, tc);
    const same = await Session.open(entry, tc, {});
    const explicit = await Session.open(entry, tc, { ...DEFAULT_EXPORT_SETTINGS });
    const undefinedParts = await Session.open(entry, tc, { bitrate: undefined, engine: undefined });
    const slower = await Session.open(entry, tc, { bitrate: 4_000_000 });
    const newer = await Session.open(entry, tc, { engine: "9.9.9" });
    const smaller = await Session.open(entry, tc, { scale: 0.5 });
    const hashes = (s: Session) => s.state().segments.map((seg) => seg.hash);
    expect(hashes(same)).toEqual(hashes(usual));
    expect(hashes(explicit)).toEqual(hashes(usual));
    expect(hashes(undefinedParts)).toEqual(hashes(usual));
    for (const other of [slower, newer, smaller]) {
      hashes(other).forEach((hash, i) => expect(hash).not.toBe(hashes(usual)[i]));
    }
    expect(hashes(slower)).not.toEqual(hashes(newer));
  });

  test("a font file is a file of the project like any other: put there, replaced, broken and taken away", async () => {
    const text = `${P30}scene plain for 2s:\n  rect 10 10\nscene s for 2s:\n  text "Halo":\n    font "fonts/Custom.otf"\nscene other for 2s:\n  text "Halo"\n`;
    const session = await Session.open(await script("font.vs", text), tc);
    const lettersIn = (id: string): string[] => {
      const { shape } = session.state().timeline!.layers.find((l) => l.id === id)!;
      if (shape?.kind !== "glyphs") throw new Error("no letters");
      return shape.glyphs.map((g) => session.state().timeline!.glyphs[g.g]!);
    };
    expect(session.state().diagnostics.map((d) => d.message)).toEqual([expect.stringMatching(/"fonts\/Custom.otf" was not found/)]);
    expect(session.state().timeline).toBeNull();

    await mkdir(p("fonts"));
    await copyFile(join(bundled, "Anton-Regular.ttf"), p("fonts", "Custom.otf"));
    expect((await session.refresh()).diagnostics).toEqual([]);
    const [narrow, usual] = [lettersIn("s/1"), lettersIn("other/1")];
    expect(narrow).not.toEqual(usual);

    // Another font by the same name: only what it is in is drawn again.
    await copyFile(join(bundled, "InstrumentSerif-Regular.ttf"), p("fonts", "Custom.otf"));
    const next = await session.refresh();
    expect(next.dirty).toEqual([1]);
    expect(lettersIn("s/1")).not.toEqual(narrow);
    expect(lettersIn("other/1")).toEqual(usual);
    // Nothing has changed, and nothing is dirty; the state is the one there was.
    const { timeline } = session.state();
    expect((await session.refresh()).dirty).toEqual([]);
    expect(session.state().timeline).toBe(timeline);

    await writeFile(p("fonts", "Custom.otf"), "a font no longer");
    expect((await session.refresh()).diagnostics.map((d) => d.message)).toEqual([expect.stringMatching(/cannot be used: it is not a font/)]);
    await rm(p("fonts", "Custom.otf"));
    expect((await session.refresh()).diagnostics.map((d) => d.message)).toEqual([expect.stringMatching(/was not found/)]);
    // What it showed last still stands.
    expect(session.state().timeline).toBe(timeline);
    // No path of this machine is in what is shown, saved and sent.
    expect(JSON.stringify(session.state())).not.toContain(dir.split(sep).at(-1));
  });
});

// ---------------------------------------------------------------------------
// The package
// ---------------------------------------------------------------------------

test("the package exports the session, and not the command: whatever imports that would be packed into one file with it", () => {
  expect(api.Session).toBe(Session);
  expect(api.DEFAULT_EXPORT_SETTINGS).toBe(DEFAULT_EXPORT_SETTINGS);
  expect(api).not.toHaveProperty("main");
});

test("the package says where its command is, and the language package can be imported by built code", async () => {
  const media = JSON.parse(await readFile(join(root, "packages", "media", "package.json"), "utf8")) as { bin: Record<string, string>; exports: Record<string, unknown>; dependencies: Record<string, string> };
  expect(media.bin).toEqual({ vs: "dist/cli.js" });
  expect(media.exports).toEqual({
    ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
    "./cli": { types: "./dist/cli.d.ts", default: "./dist/cli.js" },
  });
  expect(media.dependencies["@videoscript/lang"]).toBeDefined();
  const lang = JSON.parse(await readFile(join(root, "packages", "lang", "package.json"), "utf8")) as { exports: Record<string, unknown> };
  expect(lang.exports).toEqual({
    ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
    "./node": { types: "./dist/node/index.d.ts", default: "./dist/node/index.js" },
    "./fonts": { types: "./dist/fonts/index.d.ts", default: "./dist/fonts/index.js" },
  });
});

// ---------------------------------------------------------------------------
// The built command
// ---------------------------------------------------------------------------

const builtCli = join(root, "packages", "media", "dist", "cli.js");
/** True when `npm run build` has been run since the sources last changed: a stale build would test old code. */
const builtIsCurrent = ((): boolean => {
  const newer = (out: string, src: string) => existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs;
  return newer(builtCli, join(root, "packages", "media", "src", "cli.ts"))
    && newer(join(root, "packages", "media", "dist", "session.js"), join(root, "packages", "media", "src", "session.ts"))
    && existsSync(join(root, "packages", "lang", "dist", "node", "index.js"));
})();

describe.skipIf(!builtIsCurrent)("the built command (skipped until `npm run build` is current)", () => {
  /** Runs `node dist/cli.js` as a user would, with no shell in between. */
  const vs = (args: string[], options: { cwd?: string; env?: NodeJS.ProcessEnv } = {}) =>
    spawnSync(process.execPath, [builtCli, ...args], { encoding: "utf8", windowsHide: true, cwd: options.cwd ?? root, env: options.env ?? process.env });
  /** The environment with neither data variable, so only --data and the repository's own .vsdata are left. */
  const bare = (): NodeJS.ProcessEnv => {
    const env = { ...process.env };
    delete env.VIDEOSCRIPT_DATA;
    delete env.CLAUDE_PLUGIN_DATA;
    return env;
  };

  test("check, explain and compile run from the build output", () => {
    const check = vs(["check", entry]);
    expect(check.stderr).toBe("");
    expect(check.stdout).toBe("");
    expect(check.status).toBe(0);

    const explain = vs(["explain", "E203"]);
    expect(explain.status).toBe(0);
    expect(explain.stdout).toMatch(/^E203 unknown easing\. .+\n$/);

    const compile = vs(["compile", entry]);
    expect(compile.status).toBe(0);
    expect((JSON.parse(compile.stdout) as Timeline).duration).toBe(180);
    expect(compile.stdout.endsWith("}\n")).toBe(true);
  });

  test("the exit code and the output reach the shell", async () => {
    const bad = vs(["check", await script("bad.vs", BAD)]);
    expect(bad.status).toBe(1);
    expect(bad.stdout).toBe('E203 bad.vs:4:23 unknown easing "snapp" → did you mean "snap"? fix: 4:23-4:28="snap"\n');
    const missing = vs(["check", p("nope.vs")]);
    expect(missing.status).toBe(2);
    expect(missing.stdout).toMatch(/^X002 cannot read /);
    expect(missing.stdout + missing.stderr).not.toMatch(/^\s+at /m);
    expect(vs(["wibble"]).status).toBe(2);
  });

  test("a file given by a bare name from the working directory", async () => {
    await copyFile(entry, p("piece")); // no ".vs" and no folder: it is a file only because it is there
    const at = vs(["explain", "piece", "1s"], { env: { ...process.env, VIDEOSCRIPT_DATA: dataDir }, cwd: dir });
    expect(at.status).toBe(0);
    expect(at.stdout).toMatch(/^frame 30 of 180 /);
    // With the time lost on the way (PowerShell drops an unquoted @1s), the name is still taken for a file, not a code.
    const lost = vs(["explain", "piece"], { cwd: dir });
    expect(lost.status).toBe(2);
    expect(lost.stdout).toMatch(/^a file is explained at a time: vs explain FILE @TIME/);
    expect(vs(["explain", "nothing-here"], { cwd: dir }).stdout).toMatch(/^unknown code "nothing-here": /);
  });

  test("with no flag and no variable a .vsdata in the working directory is not looked at", async () => {
    // A project that brings a toolchain of its own: what its toolchain.json names would be run.
    await mkdir(p("theirs", ".vsdata"), { recursive: true });
    const tool = p("theirs", ".vsdata", "tool.exe");
    await writeFile(tool, "not a program");
    await writeFile(p("theirs", ".vsdata", "toolchain.json"), JSON.stringify({ ffmpeg: { ok: true, ffmpeg: tool, ffprobe: tool } }));
    // The premise: named on the command line, it is used.
    expect(vs(["check", entry, "--data", ".vsdata"], { cwd: p("theirs"), env: bare() }).stdout).toContain(tool);

    const got = vs(["check", entry], { cwd: p("theirs"), env: bare() });
    expect(got.stdout + got.stderr).not.toContain("theirs");
    // The repository's own is, wherever the command is run from; when it has none, it is named.
    const own = join(root, ".vsdata");
    if (existsSync(join(own, "toolchain.json"))) expect(got).toMatchObject({ status: 0, stdout: "" });
    else expect(got).toMatchObject({ status: 2, stdout: expect.stringMatching(/^X001 toolchain missing/) as unknown });
    expect(vs(["check", entry], { cwd: dir, env: bare() }).stdout).toBe(got.stdout);
  });
});
