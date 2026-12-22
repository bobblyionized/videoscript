import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import { PNG } from "pngjs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { builtEditor } from "../../../tests/helpers/editor.js";
import { tempProject } from "../../../tests/helpers/project.js";
import { SheetStore, boardFile } from "./board.js";
import { loadDriver, openPage } from "./browser.js";
import { main } from "./cli.js";
import * as api from "./index.js";
import { startServer, type ServerHandle } from "./server.js";
import { Session } from "./session.js";
import { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

// `vs board`, with the installed Edge, the built page and the real engine; and what it is made of: the browser that is
// opened and closed (browser.ts), the sheets on the disk (`SheetStore`) and the server's route for them.

// The real one, with its calls counted: some boards must never open a browser.
vi.mock("./browser.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./browser.js")>();
  return { ...actual, openPage: vi.fn(actual.openPage) };
});
const opened = vi.mocked(openPage);

const root = fileURLToPath(new URL("../../../", import.meta.url));

let tc: Toolchain;
let dataDir: string;
let dir: string;
let entry: string;
const made: string[] = [];
const servers: ServerHandle[] = [];
const saved = { ...process.env };

beforeAll(() => {
  dataDir = resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata"));
  tc = findToolchain(dataDir);
  builtEditor("board.html");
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
});

afterAll(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

const outDir = () => join(dir, ".videoscript", "out");
const listing = async (folder: string): Promise<string[]> => (await readdir(folder).catch(() => [])).sort();

/** Runs the CLI in this process and collects what it prints. */
async function run(args: string[]): Promise<{ code: number; lines: string[]; text: string }> {
  const lines: string[] = [];
  const code = await main(args, (line) => lines.push(line));
  return { code, lines, text: lines.join("\n") };
}

async function script(name: string, text: string): Promise<string> {
  const path = join(dir, name);
  await writeFile(path, text);
  return path;
}

const pngSize = async (path: string): Promise<{ width: number; height: number }> => {
  const { width, height } = PNG.sync.read(await readFile(path));
  return { width, height };
};

/** A PNG of one colour. */
function png(width = 4, height = 3, grey = 200): Buffer {
  const picture = new PNG({ width, height });
  picture.data.fill(grey);
  return PNG.sync.write(picture);
}

const P30 = 'project "t" 1080x1920 @30\n';
/** One panel: a scene in which nothing moves. */
const still = (n: number): string => `${P30}${Array.from({ length: n }, (_, i) => `scene s${i} for 1s:\n  rect 100 100\n`).join("")}`;

/** The error a call ends with; the test fails when it does not end with one of this package's. */
async function errorOf(work: Promise<unknown>): Promise<VsError> {
  const error = await work.then(() => null, (e: unknown) => e);
  expect(error).toBeInstanceOf(VsError);
  return error as VsError;
}

/** An editor folder whose board.html is this script and nothing else. */
async function stubEditor(code: string): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "vs-stub-"));
  made.push(folder);
  await writeFile(join(folder, "board.html"), `<!doctype html><title>stub</title><script type="module">${code}</script>`);
  return folder;
}

let marks = 0;
/** An argument no other browser on this machine was started with. A browser ignores what it does not know. */
const mark = (): string => `--vs-test-run=${process.pid}-${++marks}`;

/** The browser processes started with an argument. */
async function processesWith(argument: string): Promise<number[]> {
  const query = `Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${argument}*' } | ForEach-Object { $_.ProcessId }`;
  const { stdout } = await promisify(execFile)("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", query], { windowsHide: true });
  return stdout.split(/\s+/).filter(Boolean).map(Number);
}

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

describe("the plan's tests", () => {
  test("vs board writes numbered sheets and prints them", async () => {
    const lines: string[] = [];
    expect(await main(["board", entry], (l) => lines.push(l))).toBe(0);
    expect(lines[0]).toMatch(/board-01\.png$/);
    expect(await pngSize(lines[0]!)).toMatchObject({ width: expect.any(Number) });
    // Stricter than the plan: that one path and nothing else, in the folder of outputs beside the script.
    expect(lines).toEqual([join(outDir(), "board-01.png")]);
    expect(await listing(outDir())).toEqual(["board-01.png"]);
    // Six portrait panels, of three scenes: two and one beside each other, and three in a row under them.
    const { width, height, data } = PNG.sync.read(await readFile(lines[0]!));
    expect(width).toBe(2 * 32 + 3 * 320 + 2 * 28);
    expect(height).toBeGreaterThan(2 * 569);
    expect([...data.subarray(0, 4)]).toEqual([243, 239, 230, 255]);
    // The arrow of the square that slides in is on it, in the one colour that says "this moves".
    let motion = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]! > 170 && data[i + 1]! < 90 && data[i + 2]! < 60) motion++;
    expect(motion).toBeGreaterThan(200);
  });

  test("an empty project says so and writes nothing", async () => {
    const empty = await script("empty.vs", P30);
    const r = await run(["board", empty]);
    expect(r.code).toBe(0);
    expect(r.lines).toEqual(["no scenes: nothing to board"]);
    expect(await listing(outDir())).toEqual([]);
    expect(existsSync(outDir())).toBe(false);
    expect(opened).not.toHaveBeenCalled();
  });

  test("a missing browser gives X202 and names the --browser flag", async () => {
    // Where Windows programs are installed, as far as this process knows: nowhere.
    const nowhere = join(dir, "no programs");
    for (const name of ["LOCALAPPDATA", "PROGRAMFILES", "PROGRAMFILES(X86)", "ProgramFiles", "ProgramFiles(x86)"]) process.env[name] = nowhere;
    const edge = await run(["board", entry]);
    // Not 2: "vs render" and "vs board" say in the same way that there is nothing to draw with.
    expect(edge.code).toBe(3);
    expect(edge.lines).toHaveLength(1);
    expect(edge.lines[0]).toMatch(/^X202 .*Microsoft Edge.*--browser chrome/);
    const chrome = await run(["board", entry, "--browser", "chrome"]);
    expect(chrome.code).toBe(3);
    expect(chrome.lines).toHaveLength(1);
    expect(chrome.lines[0]).toMatch(/^X202 .*Google Chrome.*--browser msedge/);
    expect(await listing(outDir())).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// vs board
// ---------------------------------------------------------------------------

describe("vs board", () => {
  test("opens the project with the engine's own version, from the command line and from a program", async () => {
    const open = vi.spyOn(Session, "open");
    try {
      const empty = await script("empty.vs", P30);
      await run(["board", empty]);
      await boardFile(empty, tc);
      expect(open.mock.calls.map(([, , settings]) => settings)).toEqual([{ engine: ENGINE_VERSION }, { engine: ENGINE_VERSION }]);
    } finally {
      open.mockRestore();
    }
  });

  test("-o puts the sheets in another folder, made if need be; a shorter board leaves no old sheet behind", async () => {
    const out = join(dir, "sheets of ünï", "deep");
    const file = await script("thirteen.vs", still(13));
    const first = await run(["board", file, "-o", out]);
    expect(first.lines).toEqual([join(out, "board-01.png"), join(out, "board-02.png")]);
    expect(first.code).toBe(0);
    expect(await listing(out)).toEqual(["board-01.png", "board-02.png"]);
    const before = await readFile(join(out, "board-01.png"));
    // Thirteen panels: twelve in three rows of four, and a sheet with one.
    expect((await pngSize(first.lines[0]!)).width).toBe(1428);
    expect((await pngSize(first.lines[1]!)).width).toBe(384);

    // What is in the folder by the user's own hand stays, whatever it is called.
    const theirs = ["board-1.png", "board-03.jpg", "my-board-02.png", "board-003.png", "board-00.png", "notes.txt", "Board-04.png", "board-05.png"];
    for (const name of theirs) await writeFile(join(out, name), "mine");
    await copyFile(join(out, "board-02.png"), join(out, "board-07.png")); // from an older run, when there were more
    await writeFile(file, still(1));
    const second = await run(["board", file, "--out", out]);
    expect(second.lines).toEqual([join(out, "board-01.png")]);
    expect(await listing(out)).toEqual(["board-01.png", ...theirs].sort());
    for (const name of theirs) expect(await readFile(join(out, name), "utf8")).toBe("mine");
    expect((await readFile(join(out, "board-01.png"))).equals(before)).toBe(false);

    // And one that has become empty leaves none.
    await writeFile(file, P30);
    expect((await run(["board", file, "-o", out])).lines).toEqual(["no scenes: nothing to board"]);
    expect(await listing(out)).toEqual([...theirs].sort());
  }, 60_000);

  test("a folder of pictures that happen to have such names loses none of them", async () => {
    const photos = join(dir, "photos");
    await mkdir(photos);
    const theirs = ["board-01.png", "board-02.png", "board-17.png"];
    for (const [i, name] of theirs.entries()) await writeFile(join(photos, name), png(i + 5, 7));
    const unharmed = async () => {
      expect(await listing(photos)).toEqual(theirs);
      for (const [i, name] of theirs.entries()) expect(await pngSize(join(photos, name)), name).toEqual({ width: i + 5, height: 7 });
    };
    // Nothing to board: an older board would have to go, and there is none here.
    const empty = await script("empty.vs", P30);
    expect(await run(["board", empty, "-o", photos])).toMatchObject({ code: 0, lines: ["no scenes: nothing to board"] });
    await unharmed();
    // A board that would need one of the names. It is said before anything is drawn.
    const r = await run(["board", entry, "-o", photos]);
    expect(r).toMatchObject({ code: 2, lines: [`X003 cannot write "${join(photos, "board-01.png")}": a picture that "vs board" did not make has this name: move it, or name another folder with -o`] });
    expect(opened).not.toHaveBeenCalled();
    await unharmed();
    // The same where the project's own folder of outputs leads somewhere else.
    await mkdir(join(dir, ".videoscript"), { recursive: true });
    await symlink(photos, outDir(), "junction");
    expect((await run(["board", empty])).code).toBe(0);
    expect((await run(["board", entry])).code).toBe(2);
    await unharmed();
  });

  test("a file with errors prints them and exits 1 without opening a browser; the old sheets stay", async () => {
    await mkdir(outDir(), { recursive: true });
    await writeFile(join(outDir(), "board-01.png"), "the last good one");
    const bad = await script("bad.vs", `${P30}scene s for 1s:\n  rect 10 10:\n    scale 1 -> 2 ease snapp\n`);
    const r = await run(["board", bad]);
    expect(r.code).toBe(1);
    expect(r.lines).toEqual(['E203 bad.vs:4:23 unknown easing "snapp" → did you mean "snap"? fix: 4:23-4:28="snap"']);
    expect(opened).not.toHaveBeenCalled();
    expect(await readFile(join(outDir(), "board-01.png"), "utf8")).toBe("the last good one");
    // For a caller in Node it is an error with a code, and the first problem in it.
    const error = await errorOf(boardFile(bad, tc));
    expect(error.code).toBe("X006");
    expect(error.message).toContain("E203 bad.vs:4:23");
    expect(opened).not.toHaveBeenCalled();
  });

  test("a wrong command line is a usage error", async () => {
    for (const args of [[], [entry, entry], [entry, "--browser"], [entry, "--browser", "safari"], [entry, "--headed=yes"], [entry, "--port", "1"], [entry, "-o"]]) {
      const r = await run(["board", ...args]);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.text, args.join(" ")).toMatch(/^usage: vs /m);
    }
    expect((await run(["board", entry, "--browser", "safari"])).lines[0]).toBe('"--browser" takes msedge or chrome, not "safari"');
    expect((await run(["check", entry, "--headed"])).lines[0]).toBe('"--headed" is not an option of "vs check"');
    expect(opened).not.toHaveBeenCalled();
    const missing = await run(["board", join(dir, "nope.vs")]);
    expect(missing.code).toBe(2);
    expect(missing.lines[0]).toMatch(/^X002 /);
  });

  test("help names the command, and every code it can end with is explained", async () => {
    expect((await run(["--help"])).text).toContain("vs board FILE [-o DIR] [--headed] [--browser NAME]");
    for (const code of ["X006", "X202", "X203", "X204"]) {
      const r = await run(["explain", code]);
      expect(r.code, code).toBe(0);
      expect(r.lines, code).toHaveLength(1);
      expect(r.lines[0], code).toMatch(new RegExp(`^${code} \\w.{100,}`));
    }
    expect((await run(["explain", "X202"])).text).toContain("--browser");
    // A driver that is not installed is a toolchain that is not complete.
    expect((await run(["explain", "X001"])).text).toContain("playwright-core");
  });

  test("a machine without a GPU makes a board too", async () => {
    const paths = await boardFile(await script("one.vs", still(1)), tc, { extraArgs: ["--disable-gpu"] });
    expect(paths.map((path) => basename(path))).toEqual(["board-01.png"]);
    expect((await pngSize(paths[0]!)).width).toBe(384);
  }, 60_000);
});

// ---------------------------------------------------------------------------
// When it goes wrong
// ---------------------------------------------------------------------------

describe("when the page fails", () => {
  /** Runs a board with a page of the test's own, and says how it ended and what it left. */
  async function failing(code: string, timeoutMs = 20_000): Promise<{ error: VsError; processes: number[]; files: string[] }> {
    await mkdir(outDir(), { recursive: true });
    await writeFile(join(outDir(), "board-01.png"), "the last good one");
    const argument = mark();
    const error = await errorOf(boardFile(entry, tc, { editorDir: await stubEditor(code), extraArgs: [argument], timeoutMs }));
    expect(opened).toHaveBeenCalledTimes(1);
    return { error, processes: await processesWith(argument), files: await listing(outDir()) };
  }

  test("what it says is the error; the old sheets stay, and no process, file or port is left", async () => {
    const { error, processes, files } = await failing(`
      document.title = "vs:running";
      setTimeout(() => (document.title = "vs:error the lens is cracked at " + location.origin), 50);`);
    expect(error.code).toBe("X204");
    expect(error.message).toContain("the storyboard could not be drawn: the lens is cracked");
    const address = /http:\/\/127\.0\.0\.1:\d+/.exec(error.message);
    expect(address).not.toBeNull();
    await expect(fetch(`${address![0]}/api/state`)).rejects.toThrow();
    expect(error.message).not.toContain("vs:error");
    expect(processes).toEqual([]);
    expect(files).toEqual(["board-01.png"]);
    expect(await readFile(join(outDir(), "board-01.png"), "utf8")).toBe("the last good one");
  }, 60_000);

  test("one that never finishes is given up on, and says how long was waited", async () => {
    const { error, processes, files } = await failing(`document.title = "vs:running";`, 1500);
    expect(error.code).toBe("X204");
    expect(error.message).toMatch(/1\.5 seconds/);
    expect(processes).toEqual([]);
    expect(files).toEqual(["board-01.png"]);
  }, 60_000);

  test("one that is done without a sheet, or with one missing, has failed", async () => {
    const none = await failing(`document.title = "vs:done";`);
    expect(none.error.code).toBe("X204");
    // A sheet 2 and no sheet 1. What was handed in is not kept.
    opened.mockClear();
    const bytes = `Uint8Array.from(atob("${png().toString("base64")}"), (c) => c.charCodeAt(0))`;
    const gap = await failing(`await fetch("/api/board/sheet/2", { method: "PUT", body: ${bytes} }); document.title = "vs:done";`);
    expect(gap.error.code).toBe("X204");
    expect(gap.error.message).toMatch(/sheet 1/);
    expect(gap.files).toEqual(["board-01.png"]);
  }, 60_000);

  test("a sheet that cannot be written is X003 and says why, wherever it was noticed", async () => {
    // A file where the folder would have to be.
    const blocked = join(dir, "blocked");
    await writeFile(blocked, "a file");
    const error = await errorOf(boardFile(entry, tc, { outDir: blocked }));
    expect(error.code).toBe("X003");
    expect(error.message).toMatch(/a file is where a folder has to be/);
    expect(await readFile(blocked, "utf8")).toBe("a file");
  }, 60_000);

  test("a browser that dies while it draws is X203, and is not waited for", async () => {
    const argument = mark();
    const editorDir = await stubEditor(`document.title = "vs:running";`);
    const running = errorOf(boardFile(entry, tc, { editorDir, extraArgs: [argument], timeoutMs: 60_000 }));
    let ids: number[] = [];
    await vi.waitFor(async () => {
      ids = await processesWith(argument);
      expect(ids.length).toBeGreaterThan(0);
    }, { timeout: 20_000, interval: 200 });
    for (const id of ids) {
      try {
        process.kill(id);
      } catch {
        // Gone with the one before it.
      }
    }
    expect((await running).code).toBe("X203");
    // Killed one after another, they are gone when Windows has got round to it, and one may have started another meanwhile, which ends by itself.
    await expect.poll(() => processesWith(argument), { timeout: 20_000, interval: 500 }).toEqual([]);
    expect(await listing(outDir())).toEqual([]);
  }, 90_000);

  test("an editor that was not built is said before a browser is opened", async () => {
    const error = await errorOf(boardFile(entry, tc, { editorDir: join(dir, "nothing") }));
    expect(error.code).toBe("X204");
    expect(error.message).toMatch(/not built/);
    expect(opened).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// The browser
// ---------------------------------------------------------------------------

describe("openPage", () => {
  /** A page to open that is on no project's server. */
  async function site(): Promise<{ url: string; close(): Promise<void> }> {
    const server = createServer((req, res) => {
      res.statusCode = req.url === "/" ? 200 : 404;
      res.setHeader("Content-Type", "text/html");
      res.end("<!doctype html><title>a page</title>");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    return {
      url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
      close: () => new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
    };
  }

  test("is a browser of its own, with a profile of its own, and closing it closes that one", async () => {
    const { url, close } = await site();
    const [one, two] = [mark(), mark()];
    try {
      const first = await openPage(tc, url, { extraArgs: [one] });
      const second = await openPage(tc, url, { extraArgs: [two] });
      try {
        expect(await first.page.title()).toBe("a page");
        expect(await processesWith(one)).not.toEqual([]);
        // The profile is a folder made for this run in the temp directory, never the user's own.
        const query = `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${one}*' } | ForEach-Object { $_.CommandLine }`;
        const { stdout } = await promisify(execFile)("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", query], { windowsHide: true });
        const profile = /--user-data-dir="?([^"\r\n]+?)"?(?: --|\r|\n|$)/.exec(stdout)?.[1];
        expect(profile).toBeDefined();
        expect(profile!.toLowerCase()).not.toContain("user data");
        expect(isAbsolute(relative(tmpdir(), profile!)) || relative(tmpdir(), profile!).startsWith("..")).toBe(false);
        expect(stdout).toContain("--headless");
        // It shows files of a project that may be anybody's: what a browser does to contain a page that has gone bad stays on.
        expect(stdout).not.toContain("--no-sandbox");

        await first.close();
        await first.close(); // a second time is harmless
        expect(await processesWith(one)).toEqual([]);
        expect(await second.page.title()).toBe("a page");
        expect(await processesWith(two)).not.toEqual([]);
      } finally {
        await first.close();
        await second.close();
      }
      expect(await processesWith(two)).toEqual([]);
    } finally {
      await close();
    }
  }, 90_000);

  test("a page that is not there closes the browser again", async () => {
    const { url, close } = await site();
    const argument = mark();
    try {
      const refused = await errorOf(openPage(tc, `${url}nothing`, { extraArgs: [argument] }));
      expect(refused.code).toBe("X203");
      expect(refused.message).toContain("404");
      expect(await processesWith(argument)).toEqual([]);
    } finally {
      await close();
    }
  }, 60_000);

  test("a browser that is there and does not start is X203; a driver that is nowhere is X001", async () => {
    const fake = join(dir, "fake-driver");
    await mkdir(fake);
    await writeFile(join(fake, "package.json"), JSON.stringify({ name: "playwright-core", version: "0.0.0", main: "index.js" }));
    await writeFile(join(fake, "index.js"), 'exports.chromium = { launch: async () => { throw new Error("browserType.launch: Failed to launch: the profile is locked\\nCall log:\\n  - long and of no use"); } };');
    const error = await errorOf(openPage({ ...tc, playwright: fake }, "http://127.0.0.1:1/"));
    expect(error.code).toBe("X203");
    expect(error.message).toContain("the profile is locked");
    expect(error.message).not.toContain("of no use");

    // What was asked for is what is started: without a window unless it says so, Edge unless it names another.
    await writeFile(join(fake, "index.js"), 'exports.chromium = { launch: async (options) => { throw new Error(JSON.stringify(options)); } };');
    const asked = async (options: Parameters<typeof openPage>[2]) => {
      const again = join(dir, `fake-driver-${++marks}`);
      await cp(fake, again, { recursive: true });
      const { message } = await errorOf(openPage({ ...tc, playwright: again }, "http://127.0.0.1:1/", options));
      return JSON.parse(message.slice(message.indexOf("{"))) as { channel: string; headless: boolean; args: string[] };
    };
    expect(await asked({})).toMatchObject({ channel: "msedge", headless: true });
    expect(await asked({ headed: true, browser: "chrome", extraArgs: ["--one-more"] })).toMatchObject({ channel: "chrome", headless: false });
    const { args } = await asked({ extraArgs: ["--one-more"] });
    expect(args).toEqual([
      "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows", "--one-more",
    ]);

    // Neither in the data directory nor beside this program.
    const missing = (() => {
      try {
        return loadDriver([join(dir, "nothing"), "no-such-package-as-this"], tc.dataDir);
      } catch (thrown) {
        return thrown;
      }
    })() as VsError;
    expect(missing).toBeInstanceOf(VsError);
    expect(missing.code).toBe("X001");
    expect(missing.message).toContain("setup.mjs");
  });

  test("without a driver in the data directory, the one beside this program is used", async () => {
    const { url, close } = await site();
    try {
      const { page, close: shut } = await openPage({ ...tc, playwright: null }, url);
      expect(await page.title()).toBe("a page");
      await shut();
    } finally {
      await close();
    }
  }, 60_000);
});

// ---------------------------------------------------------------------------
// The sheets on the disk
// ---------------------------------------------------------------------------

describe("SheetStore", () => {
  test("nothing has a sheet's name until all of them are there", async () => {
    const folder = join(dir, "sheets");
    const store = new SheetStore(folder);
    expect(existsSync(folder)).toBe(false); // nothing is made before there is something to keep
    await store.put(2, png(2, 2));
    await store.put(1, png(1, 1));
    await store.put(1, png(3, 3)); // a second try takes the place of the first
    expect((await listing(folder)).every((name) => name.endsWith(".part"))).toBe(true);
    expect(await listing(folder)).toHaveLength(2);
    expect(store.open).toBe(true);
    expect(await store.commit()).toEqual([join(folder, "board-01.png"), join(folder, "board-02.png")]);
    expect(await listing(folder)).toEqual(["board-01.png", "board-02.png"]);
    expect(await pngSize(join(folder, "board-01.png"))).toEqual({ width: 3, height: 3 });
    expect(store.open).toBe(false);
    await expect(store.put(3, png())).rejects.toThrow();
    expect(await listing(folder)).toEqual(["board-01.png", "board-02.png"]);
  });

  test("a name that is taken by someone else's picture stops all of them, before any is there", async () => {
    const folder = join(dir, "sheets");
    await mkdir(folder);
    await writeFile(join(folder, "board-02.png"), png(9, 9));
    const store = new SheetStore(folder);
    await store.put(1, png());
    await store.put(2, png());
    await expect(store.commit()).rejects.toThrow(/^X003 .*board-02\.png.*did not make/);
    expect(await listing(folder)).toEqual(["board-02.png"]);
    expect(await pngSize(join(folder, "board-02.png"))).toEqual({ width: 9, height: 9 });
  });

  test("the mark that tells a sheet from other pictures is in the picture, and changes nothing of it", async () => {
    const folder = join(dir, "sheets");
    for (const side of [3, 5]) {
      const store = new SheetStore(folder);
      await store.put(1, png(side, side)); // over its own: no one's else
      await store.commit();
      const made = await readFile(join(folder, "board-01.png"));
      expect(PNG.sync.read(made).data).toEqual(PNG.sync.read(png(side, side)).data);
      expect(made.includes("Software\0Videoscript")).toBe(true);
    }
  });

  test("one that is given up leaves nothing, and what was there before as it was", async () => {
    const folder = join(dir, "sheets");
    await mkdir(folder);
    await writeFile(join(folder, "board-02.png"), "old");
    const store = new SheetStore(folder);
    await store.put(1, png());
    await store.discard();
    await store.discard();
    expect(await listing(folder)).toEqual(["board-02.png"]);
    await expect(store.put(1, png())).rejects.toThrow();
    // A sheet that was being written when it was given up is taken away too.
    const late = new SheetStore(folder);
    const writing = late.put(1, png()).catch(() => undefined);
    await late.discard();
    await writing;
    expect(await listing(folder)).toEqual(["board-02.png"]);
  });
});

describe("PUT /api/board/sheet/:n", () => {
  async function serve(board?: SheetStore): Promise<string> {
    const session = await Session.open(entry, tc);
    const server = await startServer({ session, port: 0, editorDir: dir, fontsDir: dir, watch: false, board });
    servers.push(server);
    return server.url;
  }
  const put = (url: string, n: string, body: Buffer | string, headers: Record<string, string> = {}) =>
    fetch(`${url}/api/board/sheet/${n}`, { method: "PUT", body: typeof body === "string" ? body : new Uint8Array(body), headers });
  const said = async (answer: Response): Promise<[number, string]> => [answer.status, ((await answer.json()) as { code: string }).code];

  test("takes a sheet while a board is expected, and tells nobody where it went", async () => {
    const store = new SheetStore(join(dir, "sheets"));
    const url = await serve(store);
    const answer = await put(url, "1", png());
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ sheet: 1 });
    expect((await put(url, "99", png())).status).toBe(200);
    expect((await listing(store.dir)).filter((name) => name.endsWith(".png"))).toEqual([]);
    await store.discard();
  });

  test("a server that expects no board writes nothing, ever", async () => {
    const before = await listing(dir);
    const url = await serve();
    expect(await said(await put(url, "1", png()))).toEqual([409, "no-board"]);
    // And one whose board is over takes no more.
    const store = new SheetStore(join(dir, "sheets"));
    const after = await serve(store);
    expect((await put(after, "1", png())).status).toBe(200);
    await store.commit();
    expect(await said(await put(after, "1", png(9, 9)))).toEqual([409, "no-board"]);
    expect(await listing(store.dir)).toEqual(["board-01.png"]);
    expect(await pngSize(join(store.dir, "board-01.png"))).toEqual({ width: 4, height: 3 });
    expect((await listing(dir)).filter((name) => name !== ".videoscript" && name !== "sheets")).toEqual(before.filter((name) => name !== ".videoscript"));
  });

  test("only a whole PNG, only a number from 1 to 99, and only so large", async () => {
    const store = new SheetStore(join(dir, "sheets"));
    const url = await serve(store);
    const whole = png(40, 40);
    for (const [what, body] of [
      ["nothing", ""], ["text", "not a picture"], ["a JPEG", Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46])], ["a PNG's first bytes", whole.subarray(0, 8)],
      ["a PNG cut short", whole.subarray(0, whole.length - 5)], ["a page that starts like one", Buffer.concat([whole.subarray(0, 8), Buffer.from("<script>")])],
    ] as const) {
      expect(await said(await put(url, "1", body as Buffer)), what).toEqual([422, "not-png"]);
    }
    for (const n of ["0", "100", "01", "-1", "1.5", "1e1", "one", "%31%30%30", "..%2F..%2Fout", "1%00"]) {
      const answer = await put(url, n, whole);
      expect([400, 404], n).toContain(answer.status);
    }
    const large = await put(url, "1", Buffer.concat([whole, Buffer.alloc(40 * 1024 * 1024)])).catch(() => null);
    if (large !== null) expect(await said(large)).toEqual([413, "too-large"]);
    expect(await listing(store.dir)).toEqual([]);
    await store.discard();
  });

  test("another website cannot hand one in, and nothing but PUT is answered", async () => {
    const store = new SheetStore(join(dir, "sheets"));
    const url = await serve(store);
    expect((await put(url, "1", png(), { Origin: "https://evil.example" })).status).toBe(403);
    for (const method of ["GET", "POST", "DELETE"]) expect((await fetch(`${url}/api/board/sheet/1`, { method })).status, method).toBe(405);
    expect((await fetch(`${url}/api/board/sheet`, { method: "PUT" })).status).toBe(404);
    expect(await listing(store.dir)).toEqual([]);
    await store.discard();
  });
});

test("the package exports the storyboard and the browser", () => {
  expect(api.boardFile).toBe(boardFile);
  expect(api.openPage).toBe(openPage);
});
