import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { builtEditor } from "./helpers/editor.js";

// The script that packs the plugin, run on the packages as they were last built, and only ever into a temporary folder.

const root = fileURLToPath(new URL("../", import.meta.url));
const script = join(root, "scripts", "bundle-plugin.mjs");
const built = existsSync(join(root, "packages", "media", "dist", "cli.js"));

vi.setConfig({ testTimeout: 60_000 });

let tmp: string;
beforeAll(async () => {
  tmp = await mkdtemp(join(tmpdir(), "vs-bundle-"));
  if (built) builtEditor("index.html");
}, 120_000);
afterAll(() => rm(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const bundle = (out: string) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, "--no-build", "--out", out], { encoding: "utf8", windowsHide: true });
  return { status, said: stdout + stderr };
};
const names = async (folder: string) => (await readdir(folder)).sort();
const WHOLE = ["THIRD-PARTY.md", "bundle.json", "editor", "examples", "fonts", "vs.mjs"];

describe.skipIf(!built)("bundle-plugin --out (skipped until `npm run build` has been run)", () => {
  test("fills a folder that is new or empty, and one it has filled before", async () => {
    const out = join(tmp, "new", "bundle");
    expect(bundle(out)).toMatchObject({ status: 0 });
    expect(await names(out)).toEqual(WHOLE);
    await rm(join(out, "THIRD-PARTY.md"));
    await writeFile(join(out, "editor", "from-an-older-build.js"), "old");
    expect(bundle(out)).toMatchObject({ status: 0 });
    expect(await names(out)).toEqual(WHOLE);
    expect(existsSync(join(out, "editor", "from-an-older-build.js"))).toBe(false);
  });

  test("changes nothing in a folder that is somebody else's, whatever is in it", async () => {
    const theirs = join(tmp, "theirs");
    await mkdir(join(theirs, "bundle"), { recursive: true });
    await writeFile(join(theirs, "work.txt"), "mine");
    for (const manifest of [null, "{}", '{ "name": "a bundle of another program", "files": [] }', '{ "version": "1.0.0", "sources": ["a.js"] }', "not JSON", ""]) {
      if (manifest !== null) await writeFile(join(theirs, "bundle.json"), manifest);
      const before = await names(theirs);
      const { status, said } = bundle(theirs);
      expect(status, String(manifest)).toBe(1);
      expect(said, String(manifest)).toContain("nothing was changed");
      expect(await names(theirs), String(manifest)).toEqual(before);
      if (manifest !== null) expect(await readFile(join(theirs, "bundle.json"), "utf8")).toBe(manifest);
    }
  });

  test("takes over a bundle that was stopped at any moment, and finishes it", async () => {
    const out = join(tmp, "stopped");
    for (const [last, how] of [["bundle.json", "before anything but the mark is there"], ["vs.mjs", "in the middle"], ["fonts", "near the end"]] as const) {
      const child = spawn(process.execPath, [script, "--no-build", "--out", out], { stdio: "ignore", windowsHide: true });
      const ended = new Promise<void>((done) => child.once("close", () => done()));
      await vi.waitFor(() => expect(existsSync(join(out, last))).toBe(true), { timeout: 30_000, interval: 1 });
      child.kill("SIGKILL");
      await ended;
      const check = spawnSync(process.execPath, [script, "--check", "--out", out], { encoding: "utf8", windowsHide: true });
      expect(check.status === 0 && !existsSync(join(out, "THIRD-PARTY.md")), how).toBe(false);
      expect(bundle(out), how).toMatchObject({ status: 0 });
      expect(await names(out), how).toEqual(WHOLE);
      // Half a bundle again for the next round, from where an emptying was cut short.
      await rm(out, { recursive: true });
    }
  });

  test("a bundle from before the mark was thought of is still its own", async () => {
    const out = join(tmp, "older");
    await mkdir(out);
    await writeFile(join(out, "bundle.json"), `${JSON.stringify({ version: "0.1.0", sources: "0123456789abcdef".repeat(4) }, null, 2)}\n`);
    await writeFile(join(out, "vs.mjs"), "old");
    expect(bundle(out)).toMatchObject({ status: 0 });
    expect(await names(out)).toEqual(WHOLE);
  });

  test("the command in it, away from any repository, has no data folder until it is told of one", async () => {
    const out = join(tmp, "alone");
    expect(bundle(out)).toMatchObject({ status: 0 });
    const work = join(tmp, "work");
    // What a project could bring along: a data folder of its own, with a program in it.
    await mkdir(join(work, ".vsdata"), { recursive: true });
    await copyFile(process.execPath, join(work, ".vsdata", "ffprobe.exe"));
    const tools = { ffmpeg: { ok: true, ffmpeg: join(work, ".vsdata", "ffprobe.exe"), ffprobe: join(work, ".vsdata", "ffprobe.exe") } };
    await writeFile(join(work, ".vsdata", "toolchain.json"), JSON.stringify(tools));
    await writeFile(join(work, "a.vs"), 'project "a" 64x64 @30\nscene s for 1s:\n  rect 10 10\n');
    const env = { ...process.env, VIDEOSCRIPT_DATA: undefined, CLAUDE_PLUGIN_DATA: undefined };
    const run = spawnSync(process.execPath, [join(out, "vs.mjs"), "check", "a.vs"], { cwd: work, env, encoding: "utf8", windowsHide: true });
    expect(run.status).toBe(2);
    expect(run.stdout).toMatch(/^X001 no data folder: .*--data DIR/);
  });
});
