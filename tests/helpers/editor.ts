/**
 * The editor's built pages, for tests that run them the way the command does:
 * served from `packages/editor/dist`.
 *
 * Only Node built-ins are used here, so a Vitest test and a Playwright spec can
 * both import this file.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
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

/**
 * Makes sure `packages/editor/dist` has the page called `page`, built from the
 * sources as they are now, and returns the folder. A build that is out of date
 * is made again over the old one: nothing is deleted, because another test may
 * be reading it. Throws with Vite's output when it cannot be built.
 */
export function builtEditor(page: string): string {
  const file = join(dist, page);
  if (existsSync(file) && statSync(file).mtimeMs >= newestSource()) return dist;
  const build = spawnSync(process.execPath, [
    join(root, "node_modules", "vite", "bin", "vite.js"), "build", "--config", join(editor, "vite.config.ts"), "--emptyOutDir", "false", "--logLevel", "warn",
  ], { cwd: root, encoding: "utf8", windowsHide: true, env: { ...process.env, NODE_ENV: "production" } });
  if (build.status !== 0 || !existsSync(file)) throw new Error(`the editor's ${page} could not be built:\n${build.stdout}${build.stderr}`);
  return dist;
}
