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
/** What is in a folder. The parts that the two programs share are named after what is in them, which is left out here. */
const names = async (folder: string) => [...new Set((await readdir(folder)).map((name) => name.replace(/-[0-9A-Z]{8}\.mjs$/, "-*.mjs")))].sort();
const WHOLE = ["THIRD-PARTY.md", "bundle.json", "chunk-*.mjs", "editor", "examples", "fonts", "fonts-*.mjs", "mcp.mjs", "vs.mjs", "work-*.mjs"];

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

    // It has all that a text needs beside it: the fonts, what opens them, and the tables which that reads.
    await writeFile(join(work, "b.vs"), 'project "b" 400x400 @30\nscene s for 1s:\n  text "Ag *fi* é":  #t\n    size 40px\n    em:\n      font "Anton"\n');
    const data = join(tmp, "data");
    await mkdir(data);
    // Set up, as far as the command can tell. It does not start the program for a script without sound or video.
    const program = join(data, "program.exe");
    await writeFile(program, "");
    await writeFile(join(data, "toolchain.json"), JSON.stringify({ ffmpeg: { ok: true, ffmpeg: program, ffprobe: program } }));
    const vs = (...args: string[]) => spawnSync(process.execPath, [join(out, "vs.mjs"), ...args, "--data", data], { cwd: work, env, encoding: "utf8", windowsHide: true });
    expect(vs("check", "b.vs")).toMatchObject({ status: 0, stderr: "" });
    expect(vs("compile", "b.vs", "-o", "b.json")).toMatchObject({ status: 0, stderr: "" });
    const { glyphs } = JSON.parse(await readFile(join(work, "b.json"), "utf8")) as { glyphs: Record<string, unknown> };
    expect([...new Set(Object.keys(glyphs).map((key) => key.split(":")[0]))].sort()).toEqual(["Anton", "Inter"]);
  });

  test("the server for Claude has next to nothing with it when it starts, and shares the rest with the command", async () => {
    const out = join(tmp, "server");
    expect(bundle(out)).toMatchObject({ status: 0 });
    /** A program and all that it loads before it does anything. */
    const atOnce = async (file: string, found = new Map<string, number>()): Promise<Map<string, number>> => {
      if (found.has(file)) return found;
      const text = await readFile(join(out, file), "utf8");
      found.set(file, text.length);
      for (const [, next] of text.matchAll(/^(?:import|export)\b[^;"]*"\.\/([^"]+)";?$/gm)) await atOnce(next!, found);
      return found;
    };
    const total = (files: Map<string, number>): number => [...files.values()].reduce((sum, length) => sum + length, 0);
    // It is started with every conversation, also with those that make no video.
    expect(total(await atOnce("mcp.mjs"))).toBeLessThan(60_000);
    const work = (await readdir(out)).find((name) => name.startsWith("work-"))!;
    expect(await readFile(join(out, "mcp.mjs"), "utf8")).toContain(`import("./${work}")`);
    // The language and the rendering are there once.
    const [command, tools] = [await atOnce("vs.mjs"), await atOnce(work)];
    const own = [...tools].filter(([name]) => !command.has(name));
    expect(total(command)).toBeGreaterThan(200_000);
    expect(total(new Map(own))).toBeLessThan(100_000);
  });

  test("says of everything in it that is the work of others whose it is, with its licence", async () => {
    const out = join(tmp, "licences");
    expect(bundle(out)).toMatchObject({ status: 0 });
    const said = await readFile(join(out, "THIRD-PARTY.md"), "utf8");
    const parts = new Map(said.split(/^## /m).slice(1).map((part) => [part.slice(0, part.indexOf("\n")).replace(/ [\d.]+$/, ""), part]));
    for (const [name, words] of [
      ["ws", "Permission is hereby granted"], ["Mediabunny", "Mozilla Public License 2.0"],
      ["fontkit", "Copyright (c) 2014-present Devon Govett"], ["restructure", "Copyright (c) 2015-present Devon Govett"],
      ["unicode-properties", "Permission is hereby granted"], ["unicode-trie", "Permission is hereby granted"], ["dfa", "Devon Govett"],
      ["clipper-lib", "Boost Software License - Version 1.0"], ["clipper-lib", "Angus Johnson 2010-2017"], ["clipper-lib", "Copyright (c) 2003-2005  Tom Wu"],
    ] as const) expect(parts.get(name), name).toContain(words);
  });
});
