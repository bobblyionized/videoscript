// The setup script, with a stand-in for npm: it copies the packages out of the data folder the other tests use, so
// nothing is downloaded, and it can be told to stop half way through a file, as a download that is killed does.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, cp, mkdir, mkdtemp, readFile, readdir, rm, stat, truncate, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findToolchain, resolveDataDir } from "@videoscript/media";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";

// A program that was only just written is scanned when it is first started, which can take seconds.
vi.setConfig({ testTimeout: 120_000 });

const root = fileURLToPath(new URL("../", import.meta.url));
const setup = join(root, "plugin", "scripts", "setup.mjs");
/** The installed packages the stand-in copies. Only read. */
const installed = join(resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata")), "node_modules");
const EXE = process.platform === "win32" ? ".exe" : "";
const FFMPEG = join("node_modules", "ffmpeg-static", `ffmpeg${EXE}`);
const FFPROBE = join("node_modules", "ffprobe-static", "bin", process.platform, process.arch, `ffprobe${EXE}`);

/**
 * What stands in for npm. `npm install … NAME@VERSION …` in a folder gives it
 * `node_modules/NAME`. FAKE_NPM says how it behaves:
 *
 *   half    writes half of FFmpeg, says so in FAKE_NPM_LOG, and is never done
 *   broken  writes half of FFmpeg and calls it a success
 *   fail    fails, as npm does without a network
 */
const FAKE_NPM = `
import { appendFileSync, closeSync, copyFileSync, cpSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs";
import { basename, dirname, join } from "node:path";
const { FAKE_NPM: mode, FAKE_NPM_FROM: from, FAKE_NPM_LOG: log, FAKE_NPM_FILES: files } = process.env;
const packages = process.argv.slice(2).filter((a) => a !== "install" && !a.startsWith("--")).map((a) => a.replace(/@[^@]*$/, ""));
appendFileSync(log, JSON.stringify({ pid: process.pid, cwd: process.cwd(), packages }) + "\\n");
// npm and the FFmpeg package keep what they have fetched under this folder.
mkdirSync(join(process.env.LOCALAPPDATA, "npm-cache"), { recursive: true });
if (mode === "fail") { console.error("npm error network no such host"); process.exit(1); }
for (const file of JSON.parse(files)) {
  const name = file.split(/[\\\\/]/)[0];
  if (!packages.includes(name)) continue;
  const to = join("node_modules", file);
  mkdirSync(dirname(to), { recursive: true });
  if (name === "ffmpeg-static" && (mode === "half" || mode === "broken")) {
    const bytes = readFileSync(join(from, file));
    const out = openSync(to, "w");
    writeSync(out, bytes, 0, 15_482_880);
    if (mode === "half") {
      appendFileSync(log, "half\\n");
      setTimeout(() => process.exit(1), 60_000);
      await new Promise(() => {});
    }
    closeSync(out);
  } else if (name === "playwright-core") cpSync(join(from, file), to, { recursive: true });
  else copyFileSync(join(from, file), to);
}
`;

/** A folder of this file's own, with the stand-in's in it. */
let tmp: string;
let bin: string;
/** The data folder of a test, not there yet. */
let data: string;
let log: string;
let count = 0;
const children: ChildProcess[] = [];

beforeAll(async () => {
  tmp = await mkdtemp(join(tmpdir(), "vs-setup-"));
  bin = join(tmp, "bin");
  await mkdir(bin);
  await writeFile(join(bin, "npm.mjs"), FAKE_NPM);
  await writeFile(join(bin, "npm.cmd"), `@"${process.execPath}" "%~dp0npm.mjs" %*\r\n`);
  await writeFile(join(bin, "npm"), `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/npm.mjs" "$@"\n`);
  await chmod(join(bin, "npm"), 0o755);
});

beforeEach(() => {
  data = join(tmp, `data-${++count}`);
  log = join(tmp, `npm-${count}.log`);
});

afterEach(async () => {
  for (const child of children.splice(0)) child.kill();
  // The stand-in outlives the setup that started it, as npm does.
  for (const { pid } of await calls()) {
    try {
      process.kill(pid);
    } catch {
      // it has ended
    }
  }
});

afterAll(async () => {
  await rm(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

/** The environment of a run: npm is the stand-in, and no variable names a data folder. */
function env(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) if (!/^(path|VIDEOSCRIPT_DATA|CLAUDE_PLUGIN_DATA)$/i.test(name)) clean[name] = value;
  const files = [`ffmpeg-static/ffmpeg${EXE}`, `ffprobe-static/bin/${process.platform}/${process.arch}/ffprobe${EXE}`, "playwright-core"];
  return { ...clean, PATH: [bin, process.env.PATH].join(delimiter), FAKE_NPM_FROM: installed, FAKE_NPM_LOG: log, FAKE_NPM_FILES: JSON.stringify(files), ...extra };
}

interface Ran {
  code: number | null;
  out: string;
  err: string;
}

function run(args: string[], options: { env?: Record<string, string>; cwd?: string; script?: string } = {}): Ran {
  const { status, stdout, stderr } = spawnSync(process.execPath, [options.script ?? setup, ...args], { cwd: options.cwd ?? tmp, env: env(options.env), encoding: "utf8", windowsHide: true });
  return { code: status, out: stdout, err: stderr };
}

/** What the stand-in was asked for, call by call. */
async function calls(): Promise<{ pid: number; cwd: string; packages: string[] }[]> {
  if (!existsSync(log)) return [];
  return (await readFile(log, "utf8")).split("\n").filter((line) => line.startsWith("{")).map((line) => JSON.parse(line) as { pid: number; cwd: string; packages: string[] });
}

/** The data folder is whole: the command finds its tools, they run, and nothing is left over from installing them. */
async function expectWhole(): Promise<void> {
  const tc = findToolchain(data);
  for (const tool of [tc.ffmpeg, tc.ffprobe]) expect(spawnSync(tool, ["-version"], { windowsHide: true }).status, tool).toBe(0);
  expect(tc.encoders.libx264).toBe(true);
  expect((await readdir(data)).sort()).toEqual(["node_modules", "toolchain.json"]);
}

const TOOLS = ["--only", "ffmpeg,playwright"];

describe("setup", () => {
  test("installs what is missing, says what it has, and does nothing the second time", async () => {
    const first = run(["--data", data, ...TOOLS]);
    expect(first, first.err).toMatchObject({ code: 0, err: "" });
    expect(first.out).toMatch(/^ok {4}ffmpeg {2}\S+; encoders: .*libx264.*\nok {4}playwright {2}[\d.]+; browsers: .+\nwrote .*toolchain\.json\r?\n$/);
    await expectWhole();
    expect((await calls()).map((c) => c.packages)).toEqual([["ffmpeg-static", "ffprobe-static"], ["playwright-core"]]);

    expect(run(["--data", data, ...TOOLS]).code).toBe(0);
    expect(run(["--data", data, ...TOOLS, "--check"]).code).toBe(0);
    expect(await calls()).toHaveLength(2);
  });

  test("stopped while FFmpeg is being written, it finishes on the next run, though npm is still at work", async () => {
    const child = spawn(process.execPath, [setup, "--data", data, "--only", "ffmpeg"], { cwd: tmp, env: env({ FAKE_NPM: "half" }), stdio: "ignore", windowsHide: true });
    children.push(child);
    const ended = new Promise((resolve) => child.once("exit", resolve));
    await vi.waitFor(async () => expect(await readFile(log, "utf8")).toContain("half"), { timeout: 20_000 });
    child.kill("SIGKILL");
    await ended;

    // Nothing is where a tool belongs until it is whole, so nothing takes it for one.
    expect(existsSync(join(data, FFMPEG))).toBe(false);
    expect(run(["--data", data, "--only", "ffmpeg", "--check"])).toMatchObject({ code: 1, out: expect.stringMatching(/^FAIL {2}ffmpeg /) as unknown });

    const next = run(["--data", data, "--only", "ffmpeg"]);
    expect(next.code, next.out + next.err).toBe(0);
    const tc = findToolchain(data);
    expect(spawnSync(tc.ffmpeg, ["-version"], { windowsHide: true }).status).toBe(0);

    // What the killed run left goes once its npm has ended.
    for (const { pid } of (await calls()).slice(0, 1)) process.kill(pid);
    await vi.waitFor(async () => {
      expect(run(["--data", data, "--only", "ffmpeg"]).code).toBe(0);
      await expectWhole();
    }, { timeout: 10_000, interval: 500 });
  });

  test("stopped at any other moment, it finishes on the next run", async () => {
    const whole = Date.now();
    expect(run(["--data", data, ...TOOLS]).code).toBe(0);
    const takes = Date.now() - whole;
    await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    // Each run goes on from where the one before was stopped, a little later than that one.
    for (const part of [0.3, 0.6, 0.9]) {
      const child = spawn(process.execPath, [setup, "--data", data, ...TOOLS], { cwd: tmp, env: env(), stdio: "ignore", windowsHide: true });
      children.push(child);
      const ended = new Promise((resolve) => child.once("exit", resolve));
      await new Promise((resolve) => setTimeout(resolve, takes * part));
      child.kill("SIGKILL");
      await ended;
    }
    await vi.waitFor(async () => {
      const last = run(["--data", data, ...TOOLS]);
      expect(last.code, last.out + last.err).toBe(0);
      await expectWhole();
    }, { timeout: 20_000, interval: 500 });
    expect(findToolchain(data).playwright).toBe(join(data, "node_modules", "playwright-core"));
  });

  test("a tool that does not run is not there: it is installed again, and only it", async () => {
    expect(run(["--data", data, ...TOOLS]).code).toBe(0);
    for (const [broken, name] of [[FFMPEG, "ffmpeg-static"], [FFPROBE, "ffprobe-static"]] as const) {
      await truncate(join(data, broken), 15_482_880);
      const check = run(["--data", data, ...TOOLS, "--check"]);
      expect(check.code, broken).toBe(1);
      expect(check.out, broken).toMatch(/^FAIL {2}ffmpeg {2}.*does not run/);
      const again = run(["--data", data, ...TOOLS]);
      expect(again.code, again.out + again.err).toBe(0);
      expect((await calls()).at(-1)!.packages).toEqual([name]);
      await expectWhole();
    }
    // The driver is code: it is there when it loads.
    await rm(join(data, "node_modules", "playwright-core", "lib"), { recursive: true });
    expect(run(["--data", data, ...TOOLS, "--check"]).out).toMatch(/^FAIL {2}playwright /m);
    expect(run(["--data", data, ...TOOLS]).code).toBe(0);
    await expectWhole();
  });

  test("an install that fails, or gives something that does not run, says so and leaves what was there", async () => {
    const offline = run(["--data", data, "--only", "ffmpeg"], { env: { FAKE_NPM: "fail" } });
    expect(offline).toMatchObject({ code: 1, err: "" });
    expect(offline.out).toMatch(/^FAIL {2}ffmpeg {2}npm install failed: npm error network no such host/);
    const broken = run(["--data", data, "--only", "ffmpeg"], { env: { FAKE_NPM: "broken" } });
    expect(broken).toMatchObject({ code: 1, err: "" });
    expect(broken.out).toMatch(/^FAIL {2}ffmpeg {2}.*does not run/);
    expect(existsSync(join(data, FFMPEG))).toBe(false);
    expect(await readdir(data)).toEqual(["toolchain.json"]);
    expect(() => findToolchain(data)).toThrow(/X001.*does not run/);
    expect(run(["--data", data, "--only", "ffmpeg"]).code).toBe(0);
    await expectWhole();
  });

  test("a toolchain.json that cannot be read is written again; one that is missing or tells of another place is a failed check", async () => {
    expect(run(["--data", data, ...TOOLS]).code).toBe(0);
    const manifest = join(data, "toolchain.json");
    const good = await readFile(manifest, "utf8");
    for (const bad of [good.slice(0, 200), "[1,2]"]) {
      await writeFile(manifest, bad);
      const check = run(["--data", data, ...TOOLS, "--check"]);
      expect(check, bad).toMatchObject({ code: 1, err: "" });
      expect(check.out, bad).toMatch(/^FAIL {2}ffmpeg {2}.*toolchain\.json/);
      expect(run(["--data", data, ...TOOLS]), bad).toMatchObject({ code: 0, err: "" });
      await expectWhole();
    }
    await rm(manifest);
    expect(run(["--data", data, ...TOOLS, "--check"]).code).toBe(1);
    expect(existsSync(manifest), "a check writes nothing").toBe(false);

    // A data folder that was copied: its description still names the programs of the other one.
    await writeFile(manifest, good.replaceAll(JSON.stringify(data).slice(1, -1), JSON.stringify(`${data}-elsewhere`).slice(1, -1)));
    expect(run(["--data", data, ...TOOLS, "--check"]).code).toBe(1);
    expect(run(["--data", data, ...TOOLS]).code).toBe(0);
    await expectWhole();
    expect(await calls(), "and none of that installed anything").toHaveLength(2);
  });

  test("a component is recorded as soon as it is there, and the others keep their records", async () => {
    expect(run(["--data", data, "--only", "playwright"]).code).toBe(0);
    const child = spawn(process.execPath, [setup, "--data", data, "--only", "ffmpeg"], { cwd: tmp, env: env(), stdio: "ignore", windowsHide: true });
    children.push(child);
    await new Promise((resolve) => child.once("exit", resolve));
    const manifest = JSON.parse(await readFile(join(data, "toolchain.json"), "utf8")) as Record<string, { ok: boolean }>;
    expect(manifest).toMatchObject({ playwright: { ok: true }, ffmpeg: { ok: true } });
  });
});

describe("the data folder of setup", () => {
  /** The plugin on its own, as it is installed: its scripts, with no repository around them. */
  let alone: string;
  /** A folder of somebody's own, with a package.json that is none of ours. */
  let project: string;
  beforeEach(async () => {
    alone = join(tmp, `plugin-${count}`, "scripts", "setup.mjs");
    await mkdir(dirname(alone), { recursive: true });
    await cp(setup, alone);
    project = join(tmp, `project-${count}`);
    await mkdir(project);
    await writeFile(join(project, "package.json"), '{ "name": "mine" }\n');
  });

  test("is --data, then VIDEOSCRIPT_DATA, then CLAUDE_PLUGIN_DATA; an empty one is none", () => {
    const other = { VIDEOSCRIPT_DATA: join(tmp, "no-a"), CLAUDE_PLUGIN_DATA: join(tmp, "no-b") };
    const wrote = (args: string[], extra: Record<string, string>): string => /^wrote (.*)[\\/]toolchain\.json/m.exec(run([...args, "--only", "playwright"], { env: extra, script: alone }).out)?.[1] ?? "";
    expect(wrote(["--data", data], other)).toBe(data);
    expect(wrote([], { ...other, VIDEOSCRIPT_DATA: data })).toBe(data);
    expect(wrote(["--data", ""], { VIDEOSCRIPT_DATA: "", CLAUDE_PLUGIN_DATA: data })).toBe(data);
  });

  test("is never the folder it is run from: without a name for one it stops, and says how to give it", async () => {
    for (const args of [[], ["--data", ""], ["--data"]]) {
      for (const extra of [{}, { CLAUDE_PLUGIN_DATA: "" }] as Record<string, string>[]) {
        const got = run(["--only", "playwright", ...args], { env: extra, cwd: project, script: alone });
        expect(got.code, args.join(" ")).toBe(2);
        expect(got.err, args.join(" ")).toMatch(/^setup failed: .*--data DIR.*VIDEOSCRIPT_DATA/);
      }
    }
    expect(await readdir(project)).toEqual(["package.json"]);
    expect(await readFile(join(project, "package.json"), "utf8")).toBe('{ "name": "mine" }\n');
    expect(await calls()).toEqual([]);
  });

  test("in a checkout of the repository it is .vsdata there, wherever it is run from", async () => {
    const repo = join(tmp, `repo-${count}`);
    await mkdir(join(repo, "plugin", "scripts"), { recursive: true });
    await cp(setup, join(repo, "plugin", "scripts", "setup.mjs"));
    await cp(join(root, "package.json"), join(repo, "package.json"));
    const got = run(["--only", "playwright"], { cwd: project, script: join(repo, "plugin", "scripts", "setup.mjs") });
    expect(got.code, got.err).toBe(0);
    expect(existsSync(join(repo, ".vsdata", "toolchain.json"))).toBe(true);
    // The same place in somebody else's repository is not ours.
    await writeFile(join(repo, "package.json"), '{ "name": "mine" }\n');
    expect(run(["--only", "playwright"], { cwd: project, script: join(repo, "plugin", "scripts", "setup.mjs") }).code).toBe(2);
    expect(await readdir(project)).toEqual(["package.json"]);
  });

  test("a folder with a package.json of its own is not changed by an install into it", async () => {
    expect(run(["--data", project, "--only", "playwright"]).code).toBe(0);
    expect(await readFile(join(project, "package.json"), "utf8")).toBe('{ "name": "mine" }\n');
    expect((await stat(join(project, "node_modules", "playwright-core", "package.json"))).isFile()).toBe(true);
  });
});

describe("python", () => {
  const python = process.platform === "win32" ? join("venv", "Scripts", "python.exe") : join("venv", "bin", "python");
  /** Any Python the script would take, as it looks for one. */
  const base = (process.platform === "win32" ? [["py", "-3.12"], ["python"]] : [["python3.12"], ["python3"]]).find(([cmd, ...pre]) => spawnSync(cmd!, [...pre, "-c", "import sys; sys.exit(sys.version_info < (3, 12))"], { windowsHide: true }).status === 0);

  test.skipIf(base === undefined)("an environment that was never finished is made again", async () => {
    // What a run that was stopped leaves: Python itself is there and runs, and pip never came.
    expect(spawnSync(base![0]!, [...base!.slice(1), "-m", "venv", "--without-pip", join(data, "venv")], { windowsHide: true }).status).toBe(0);
    expect(run(["--data", data, "--only", "python", "--check"]).code).toBe(1);
    const got = run(["--data", data, "--only", "python"]);
    expect(got.code, got.out + got.err).toBe(0);
    expect(spawnSync(join(data, python), ["-c", "import pip"], { windowsHide: true }).status).toBe(0);
    expect(run(["--data", data, "--only", "python", "--check"]).code).toBe(0);
  });
});
