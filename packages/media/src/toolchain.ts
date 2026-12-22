/**
 * Where the heavy tools live. `plugin/scripts/setup.mjs` installs FFmpeg, ffprobe
 * and the Playwright driver into a data directory and describes them in
 * `toolchain.json`; this module finds that directory and reads the description,
 * so nothing else in the package guesses at paths.
 */
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { repository, setupCommand } from "./folders.js";

/**
 * A failure the user can act on, with a stable code (`X001` here, `X1xx` for
 * export, `X2xx` for rendering). The code leads the message so that it survives
 * every way an error gets printed, and so that callers can match on it.
 */
export class VsError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(`${code} ${message}`);
    this.name = "VsError";
    this.code = code;
  }
}

export interface Toolchain {
  /** Absolute path of the data directory. */
  dataDir: string;
  ffmpeg: string;
  ffprobe: string;
  /** Encoder name to "this FFmpeg build has it", for the encoders setup looked for. */
  encoders: Record<string, boolean>;
  /** Folder of the `playwright-core` module in the data directory; null when it is not installed there. */
  playwright: string | null;
}

/**
 * The data directory, as an absolute path: the `--data` flag, then
 * `VIDEOSCRIPT_DATA`, then `CLAUDE_PLUGIN_DATA`, then `.vsdata` of the
 * repository this package is in, for whoever works on it. A variable that is
 * set but empty is skipped, since that is how a shell "unsets" one.
 * `plugin/scripts/setup.mjs` goes by the same rule.
 *
 * The folder the command is run from is never looked in. It is a project, a
 * project can be somebody else's, and the programs a data directory names are
 * run.
 *
 * @throws VsError `X001` when none of them names one.
 */
export function resolveDataDir(flag?: string): string {
  const chosen = [flag, process.env.VIDEOSCRIPT_DATA, process.env.CLAUDE_PLUGIN_DATA].find((dir) => dir !== undefined && dir !== "");
  if (chosen !== undefined) return resolve(chosen);
  const root = repository();
  if (root !== null) return join(root, ".vsdata");
  throw new VsError("X001", `no data folder: name the one that setup has filled with --data DIR, or set VIDEOSCRIPT_DATA; to fill one, run ${setupCommand("DIR")}`);
}

/** True for a path inside a folder, however either is written. */
function isInside(folder: string, path: string): boolean {
  const way = relative(folder, path);
  return way !== "" && way !== ".." && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/**
 * Reads `toolchain.json` from the data directory.
 *
 * FFmpeg and ffprobe are required and are checked to exist, so a data directory
 * that was emptied or half installed fails here, with one clear message, rather
 * than later as a spawn error in the middle of a render. Playwright and the
 * encoder list are optional: only some commands need them.
 *
 * Setup installs everything inside the data directory, so a description that
 * names a program anywhere else was not written by it, or was copied from
 * another place, and that program is not run.
 *
 * @throws VsError `X001` when the toolchain is not there or cannot be trusted.
 */
export function findToolchain(dataDir: string): Toolchain {
  const dir = resolve(dataDir);
  const manifestPath = join(dir, "toolchain.json");
  const missing = (why: string) =>
    new VsError("X001", `toolchain missing: run setup (${setupCommand(dir)}): ${why}`);

  let text: string;
  try {
    text = readFileSync(manifestPath, "utf8");
  } catch {
    throw missing(`no readable toolchain.json in ${dir}`);
  }
  let manifest: Record<string, unknown> | null;
  try {
    manifest = asRecord(JSON.parse(text));
  } catch {
    manifest = null;
  }
  if (!manifest) throw missing(`${manifestPath} is not a toolchain description`);

  const ff = asRecord(manifest.ffmpeg);
  if (!ff) throw missing("setup has not installed ffmpeg");
  if (ff.ok !== true) throw missing(`the ffmpeg install failed${typeof ff.reason === "string" ? ` (${ff.reason})` : ""}`);
  const binary = (name: "ffmpeg" | "ffprobe"): string => {
    const written = ff[name];
    if (typeof written !== "string" || written === "") throw missing(`toolchain.json names no ${name}`);
    const path = resolve(dir, written);
    if (!isInside(dir, path)) throw missing(`toolchain.json names an ${name} outside the data folder, which is not run: ${path}`);
    if (!existsSync(path)) throw missing(`${name} is not at ${path}`);
    return path;
  };
  const ffmpeg = binary("ffmpeg");
  const ffprobe = binary("ffprobe");

  const encoders: Record<string, boolean> = {};
  for (const [name, has] of Object.entries(asRecord(ff.encoders) ?? {})) {
    if (typeof has === "boolean") encoders[name] = has;
  }

  // Believed only if the module is really there: the browser driver loads it from this folder.
  const pw = asRecord(manifest.playwright);
  const module = pw?.ok === true && typeof pw.module === "string" ? resolve(dir, pw.module) : null;
  const playwright = module !== null && isInside(dir, module) && existsSync(join(module, "package.json")) ? module : null;

  return { dataDir: dir, ffmpeg, ffprobe, encoders, playwright };
}
