/**
 * The editor's built pages, for tests that run them the way the command does:
 * served from `packages/editor/dist`.
 *
 * Only Node built-ins are used here, so a Vitest test and a Playwright spec can
 * both import this file.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const editor = join(root, "packages", "editor");
const dist = join(editor, "dist");

/** The pages are built from the sources of these three packages. */
const SOURCES = ["lang", "engine", "editor"].map((name) => join(root, "packages", name, "src"));

/** When the newest of the files a build is made from was changed. Tests are in none. */
function newestSource(): number {
  let newest = 0;
  const look = (path: string): void => {
    newest = Math.max(newest, statSync(path).mtimeMs);
  };
  for (const folder of SOURCES) {
    for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
      if (entry.isFile() && !entry.name.endsWith(".test.ts")) look(join(entry.parentPath, entry.name));
    }
  }
  for (const entry of readdirSync(editor, { withFileTypes: true })) if (entry.isFile() && /\.(html|config\.ts)$/.test(entry.name)) look(join(editor, entry.name));
  return newest;
}

/** Whether a process is still there. Text that is no number yet comes from one that is writing it. */
function isThere(pid: string): boolean {
  if (!/^\d+$/.test(pid)) return true;
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
}

/** Runs `work` while no other process is at it: test files run side by side, and Vite refuses to build a project twice at once. */
function alone<T>(work: () => T): T {
  const turn = join(root, "node_modules", ".cache", "videoscript-editor-build");
  mkdirSync(dirname(turn), { recursive: true });
  for (;;) {
    try {
      writeFileSync(turn, String(process.pid), { flag: "wx" });
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      // One that was ended in the middle of it has left its turn behind.
      if (existsSync(turn) && !isThere(readFileSync(turn, "utf8"))) rmSync(turn, { force: true });
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
  try {
    return work();
  } finally {
    rmSync(turn, { force: true });
  }
}

/**
 * Makes sure `packages/editor/dist` has the page called `page`, built from the
 * sources as they are now, and returns the folder. A build that is out of date
 * is made again over the old one: nothing is deleted, because another test may
 * be reading it. Throws with Vite's output when it cannot be built.
 */
export function builtEditor(page: string): string {
  const file = join(dist, page);
  const isBuilt = (): boolean => existsSync(file) && statSync(file).mtimeMs >= newestSource();
  if (isBuilt()) return dist;
  return alone(() => {
    // Whoever had the turn before may have built it.
    if (isBuilt()) return dist;
    const build = spawnSync(process.execPath, [
      join(root, "node_modules", "vite", "bin", "vite.js"), "build", "--config", join(editor, "vite.config.ts"), "--emptyOutDir", "false", "--logLevel", "warn",
    ], { cwd: root, encoding: "utf8", windowsHide: true, env: { ...process.env, NODE_ENV: "production" } });
    if (build.status !== 0 || !existsSync(file)) throw new Error(`the editor's ${page} could not be built:\n${build.stdout}${build.stderr}`);
    return dist;
  });
}
