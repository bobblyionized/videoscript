import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { clearTemp, prepareProgram } from "./program.js";

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "vs-program-"));
});
afterAll(() => rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const NAMES = ["TEMP", "TMP", "TMPDIR", "ProgramFiles(x86)"];
const before = NAMES.map((name) => [name, process.env[name]] as const);
const listeners = process.listeners("exit");
beforeEach(() => {
  for (const name of ["TEMP", "TMP", "TMPDIR"]) process.env[name] = dir;
});
afterEach(() => {
  for (const listener of process.listeners("exit")) if (!listeners.includes(listener)) process.off("exit", listener);
  for (const [name, value] of before) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

test("a program has a folder of its own for what it and the programs it starts need for a while", async () => {
  prepareProgram();
  const own = tmpdir();
  expect(dirname(own)).toBe(dir);
  expect(own).toMatch(new RegExp(`videoscript-${process.pid}-\\w{6}$`));
  const { stdout } = spawnSync(process.execPath, ["-p", "require('node:os').tmpdir()"], { encoding: "utf8", windowsHide: true });
  expect(stdout.trim()).toBe(own);
  // It goes with the program, whatever is in it.
  await writeFile(join(own, "something"), "x");
  const [atExit] = process.listeners("exit").filter((listener) => !listeners.includes(listener));
  (atExit as () => void)();
  expect(existsSync(own)).toBe(false);
});

test.runIf(process.platform === "win32")("it knows the folder that Edge is in, also when whoever started it has not handed that on", () => {
  const real = process.env["ProgramFiles(x86)"]!;
  delete process.env["ProgramFiles(x86)"];
  prepareProgram();
  expect(process.env["ProgramFiles(x86)"]).toBe(real);
  process.env["ProgramFiles(x86)"] = "D:\\Programs";
  prepareProgram();
  expect(process.env["ProgramFiles(x86)"]).toBe("D:\\Programs");
});

test("what a program has left that was ended at once is cleared away by the next one, and nothing else is", async () => {
  const folder = join(dir, "many");
  const gone = spawnSync(process.execPath, ["-e", ""], { windowsHide: true }).pid;
  const names = [`videoscript-${gone}-aB3dEf`, `videoscript-${process.pid}-aB3dEf`, `videoscript-${gone}`, `videoscript-notes-aB3dEf`, `my-videoscript-${gone}-aB3dEf`];
  for (const name of names) {
    await mkdir(join(folder, name, "Default"), { recursive: true });
    await writeFile(join(folder, name, "Default", "History"), "x");
  }
  await writeFile(join(folder, `videoscript-${gone}-aFile1`), "x");
  await clearTemp(folder);
  expect((await readdir(folder)).sort()).toEqual([...names.slice(1), `videoscript-${gone}-aFile1`].sort());
  // A folder that is not there has nothing to clear.
  await clearTemp(join(dir, "nowhere"));
});
