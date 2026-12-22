/**
 * A throwaway copy of the fixture project, for any test that needs a real
 * `.vs` file with real media beside it.
 *
 * Only Node built-ins are used here, so a Vitest test and a Playwright spec can
 * both import this file.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const fixture = join(root, "tests", "fixtures", "mini.vs");
const mediaDir = join(root, "tests", "media");

/** The files `scripts/gen-test-media.mjs` makes. They are never committed. */
const MEDIA = ["still.png", "odd name ünï.png", "huge_8000x6000.png", "click_120bpm.wav"];

/** The data directory the repository's tools use: the documented variables, then `.vsdata` in the repository. */
function dataDir(): string {
  return process.env.VIDEOSCRIPT_DATA || process.env.CLAUDE_PLUGIN_DATA || join(root, ".vsdata");
}

/** Generates the test media when any of it is missing. Throws with the generator's output when it cannot. */
export function ensureMedia(): void {
  if (MEDIA.every((name) => existsSync(join(mediaDir, name)))) return;
  const gen = spawnSync(process.execPath, [join(root, "scripts", "gen-test-media.mjs"), "--out", mediaDir, "--data", dataDir()], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
  });
  const missing = MEDIA.filter((name) => !existsSync(join(mediaDir, name)));
  if (gen.status !== 0 || missing.length > 0) {
    throw new Error(`gen-test-media did not make the test media (${missing.join(", ") || "exit " + String(gen.status)}):\n${gen.stdout}${gen.stderr}`);
  }
}

/**
 * Copies `tests/fixtures/mini.vs` into a fresh folder in the OS temp directory
 * and everything in `tests/media` into its `media/` subfolder. `entry` is the
 * copy of `mini.vs`. The folder is the caller's to change and to remove.
 */
export async function tempProject(): Promise<{ dir: string; entry: string }> {
  ensureMedia();
  const dir = await mkdtemp(join(tmpdir(), "vs-project-"));
  const entry = join(dir, "mini.vs");
  await copyFile(fixture, entry);
  await cp(mediaDir, join(dir, "media"), { recursive: true });
  return { dir, entry };
}
