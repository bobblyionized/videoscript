#!/usr/bin/env node
// Videoscript toolchain installer.
//
// Installs the heavy tools the plugin needs into a data directory that survives
// plugin updates (${CLAUDE_PLUGIN_DATA}), and writes toolchain.json describing
// what it found. Safe to re-run: every step is skipped when already done.
//
//   node setup.mjs [--data <dir>] [--check] [--only ffmpeg,python,playwright]
//
//   --data   data directory (default: $VIDEOSCRIPT_DATA, else $CLAUDE_PLUGIN_DATA,
//            else .vsdata of the repository this script is in, if it is in one)
//   --check  report only; install nothing; exit 1 if something is missing
//   --only   comma-separated components (default: all)
//
// It can be stopped at any moment, and the next run finishes the job. Three
// rules make that so:
//   - A tool is there when it runs. That its file exists says nothing: a
//     download that was cut off leaves a file too.
//   - npm works in a folder of its own, .installing-PID. What it made is run
//     there, and is moved to where it belongs by a rename, whole or not at all.
//     The npm of a run that was killed goes on for a while, and can do no harm.
//   - toolchain.json is written the same way, after every component. What cannot
//     be read of it counts as not written.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const COMPONENTS = ["ffmpeg", "python", "playwright"];
const ENCODERS_OF_INTEREST = ["h264_qsv", "hevc_qsv", "libx264", "aac"];
/** What toolchain.json says of a component that is a place on the disk. */
const PLACES = { ffmpeg: ["ffmpeg", "ffprobe"], python: ["python"], playwright: ["module"] };

/** How long a tool may take to say its version. The first start of a new program can be slow: it is scanned. */
const START_MS = 120_000;
const STAGING = /^\.installing-(\d+)$/;

function parseArgs(argv) {
  const args = { data: "", check: false, only: COMPONENTS };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") args.check = true;
    else if (a === "--data") args.data = argv[++i] ?? "";
    else if (a === "--only") args.only = (argv[++i] ?? "").split(",").map((s) => s.trim());
    else throw new Error(`unknown argument: ${a}`);
  }
  for (const c of args.only) {
    if (!COMPONENTS.includes(c)) throw new Error(`unknown component "${c}" (have: ${COMPONENTS.join(", ")})`);
  }
  args.data = dataDir(args.data);
  return args;
}

/**
 * The data directory. The command reads it by the same rule (`resolveDataDir`
 * in packages/media/src/toolchain.ts). A name that is empty is no name: that is
 * what a variable that is not set turns into. The folder this is run from is
 * never taken, because that is a project of the user's.
 */
function dataDir(flag) {
  const named = [flag, process.env.VIDEOSCRIPT_DATA, process.env.CLAUDE_PLUGIN_DATA].find((dir) => dir !== undefined && dir !== "");
  if (named !== undefined) return resolve(named);
  const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  if (record(readJson(join(root, "package.json"))).name === "videoscript-monorepo") return join(root, ".vsdata");
  throw new Error("no data folder: name one with --data DIR, or set VIDEOSCRIPT_DATA");
}

/** What a JSON file holds; null when it is not there, or is not JSON. */
function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

/** A value as an object with names to look up; an empty one when it is anything else. */
const record = (value) => (typeof value === "object" && value !== null && !Array.isArray(value) ? value : {});

/** What a program prints; null when it cannot be started, fails, or never ends. */
function output(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8", windowsHide: true, timeout: START_MS });
  return r.error || r.status !== 0 ? null : r.stdout;
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Does something to a file that another program (a virus scanner, a player) may be holding for a moment. */
function patiently(work) {
  for (let wait = 50; ; wait *= 2) {
    try {
      return work();
    } catch (err) {
      if (wait > 1600 || !["EBUSY", "EPERM", "EACCES", "ENOTEMPTY"].includes(err.code)) throw err;
      sleep(wait);
    }
  }
}

/** Removes a file or a folder. False when something in it is still in use. */
function remove(path) {
  try {
    rmSync(path, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    return true;
  } catch {
    return false;
  }
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}

// ---- installing -------------------------------------------------------------

/** The folder this run works in. Nothing in it is ever used from there. */
const staging = (data) => join(data, `.installing-${process.pid}`);
/** Where downloads are kept until an install is done, so that one that was stopped need not fetch them all again. */
const downloads = (data) => join(data, ".downloads");

/**
 * Clears away what runs that were stopped have left. The npm of such a run may
 * still be writing: then its folder stays until the next time. Returns whether
 * this is the only run at work.
 */
function clearStaging(data) {
  let alone = true;
  for (const name of readdirSync(data)) {
    const pid = Number(STAGING.exec(name)?.[1]);
    if (!pid || pid === process.pid) continue;
    if (alive(pid) || !remove(join(data, name))) alone = false;
  }
  return alone;
}

/**
 * Has npm install what does not run yet. `parts` are its packages, each with
 * `problem(modules)`: what is wrong with it in a node_modules folder, or null
 * when it runs. Returns why it could not be done, or null.
 *
 * The packages end up in the data directory's node_modules, but npm is never
 * run there: it would leave half a package behind when it is stopped, and it
 * would change the package.json of whatever folder that is.
 */
function install(data, parts, check) {
  const modules = join(data, "node_modules");
  const missing = () => parts.filter((part) => part.problem(modules) !== null);
  const lacking = missing();
  if (lacking.length === 0) return null;
  if (check) return lacking.map((part) => part.problem(modules)).join("; ");

  const at = staging(data);
  const names = lacking.map((part) => part.package);
  mkdirSync(at, { recursive: true });
  try {
    writeFileSync(join(at, "package.json"), JSON.stringify({ name: "videoscript-data", private: true }, null, 2) + "\n");
    // npm is a .cmd shim on Windows, so it has to go through the shell. The folder named here is where npm and the
    // FFmpeg package keep downloads: a shared one could hold a download that was cut off, and give it back for ever.
    const r = spawnSync(["npm", "install", "--no-audit", "--no-fund", "--loglevel=error", ...names].join(" "), {
      cwd: at,
      shell: true,
      encoding: "utf8",
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, LOCALAPPDATA: downloads(data), XDG_CACHE_HOME: downloads(data) },
    });
    if (r.error) return `npm cannot be started: ${r.error.message}`;
    if (r.status !== 0) return `npm install failed: ${(r.stderr || r.stdout).trim().slice(-400)}`;
    const came = join(at, "node_modules");
    const bad = lacking.map((part) => part.problem(came)).filter((problem) => problem !== null);
    if (bad.length > 0) return `${bad.join("; ")}, though npm has just installed it`;

    mkdirSync(modules, { recursive: true });
    // Another run may have done the same meanwhile: what runs is left alone, since it may be in use.
    for (const part of missing()) {
      const name = part.package.replace(/@[^@]*$/, "");
      const to = join(modules, name);
      try {
        // Out of the way first, by a rename: a folder that is deleted in place is half a folder for a while.
        if (existsSync(to)) patiently(() => renameSync(to, join(at, `old-${name}`)));
        patiently(() => renameSync(join(came, name), to));
      } catch (err) {
        return `${to} cannot be replaced (${err.code}): something in it is in use. Close it and run setup again`;
      }
    }
    return null;
  } finally {
    remove(at);
  }
}

// ---- ffmpeg -----------------------------------------------------------------

function ffmpegPaths(modules) {
  const exe = process.platform === "win32" ? ".exe" : "";
  return {
    ffmpeg: join(modules, "ffmpeg-static", `ffmpeg${exe}`),
    ffprobe: join(modules, "ffprobe-static", "bin", process.platform, process.arch, `ffprobe${exe}`),
  };
}

/** The packages are named by their exact versions: these are the ones that were tried. */
const FFMPEG_PARTS = [["ffmpeg-static@5.2.0", "ffmpeg"], ["ffprobe-static@3.1.0", "ffprobe"]].map(([name, tool]) => ({
  package: name,
  problem: (modules) => {
    const path = ffmpegPaths(modules)[tool];
    if (!existsSync(path)) return `${tool} is not installed`;
    return output(path, ["-hide_banner", "-version"]) === null ? `${tool} does not run` : null;
  },
}));

function setupFfmpeg(data, check) {
  const reason = install(data, FFMPEG_PARTS, check);
  if (reason !== null) return { ok: false, reason };
  const paths = ffmpegPaths(join(data, "node_modules"));
  const said = output(paths.ffmpeg, ["-hide_banner", "-version"]);
  const enc = output(paths.ffmpeg, ["-hide_banner", "-encoders"]);
  if (said === null || enc === null) return { ok: false, reason: "ffmpeg does not run" };
  const version = (said.split("\n")[0] ?? "").replace(/^ffmpeg version\s+/, "").split(" ")[0];
  const encoders = Object.fromEntries(
    ENCODERS_OF_INTEREST.map((e) => [e, new RegExp(`^\\s*[VAS][A-Z.]{5}\\s+${e}\\s`, "m").test(enc)]),
  );
  return { ok: true, ...paths, version, encoders };
}

// ---- python -----------------------------------------------------------------

function findPython() {
  const candidates =
    process.platform === "win32"
      ? [["py", ["-3.12"]], ["python", []], ["python3", []]]
      : [["python3.12", []], ["python3", []], ["python", []]];
  for (const [cmd, pre] of candidates) {
    try {
      const out = execFileSync(cmd, [...pre, "-c", "import sys;print(sys.executable);print('%d.%d.%d'%sys.version_info[:3])"], {
        encoding: "utf8",
        windowsHide: true,
        stdio: ["ignore", "pipe", "ignore"],
      });
      const [exe, version] = out.trim().split(/\r?\n/);
      const [maj, min] = version.split(".").map(Number);
      if (maj === 3 && min >= 12) return { exe, version };
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/**
 * A virtual environment knows its own place, so it cannot be made elsewhere and
 * moved. Instead one that is not recorded as done is taken for one that was
 * never finished, and made again.
 */
function setupPython(data, check, recorded) {
  const venv = join(data, "venv");
  const venvPython = process.platform === "win32" ? join(venv, "Scripts", "python.exe") : join(venv, "bin", "python");
  // pip comes last, and what is installed later needs it.
  const version = () => output(venvPython, ["-c", "import sys, pip;print('%d.%d.%d'%sys.version_info[:3])"])?.trim() ?? null;
  const found = recorded.ok === true && existsSync(venvPython) ? version() : null;
  if (found !== null) return { ok: true, python: venvPython, version: found };
  if (check) return { ok: false, reason: existsSync(venvPython) ? "the python venv is not finished" : "python venv not created" };

  const base = findPython();
  if (!base) return { ok: false, reason: "Python 3.12 or newer not found on this machine" };
  if (!remove(venv)) return { ok: false, reason: `${venv} cannot be replaced: something in it is in use. Close it and run setup again` };
  const r = spawnSync(base.exe, ["-m", "venv", venv], { encoding: "utf8", windowsHide: true });
  if (r.error || r.status !== 0) return { ok: false, reason: `venv creation failed: ${(r.error?.message ?? r.stderr ?? "").trim().slice(-400)}` };
  const made = version();
  return made === null ? { ok: false, reason: "venv python does not run" } : { ok: true, python: venvPython, version: made };
}

// ---- playwright -------------------------------------------------------------
// Only the driver is installed. It drives the Microsoft Edge (or Chrome) that is
// already on the machine, so no browser is downloaded.

function findBrowser(names) {
  const roots = [process.env["PROGRAMFILES(X86)"], process.env.PROGRAMFILES, process.env.LOCALAPPDATA].filter(Boolean);
  for (const root of roots) {
    for (const rel of names) {
      const full = join(root, rel);
      if (existsSync(full)) return full;
    }
  }
  return null;
}

const PLAYWRIGHT_PART = {
  package: "playwright-core@1.49.0",
  problem: (modules) => {
    const module = join(modules, "playwright-core");
    if (!existsSync(join(module, "package.json"))) return "playwright-core is not installed";
    // It is code, so to run it is to load it: in a Node of its own, where it cannot trouble this one.
    const loads = output(process.execPath, ["-e", "process.exit(typeof require(process.argv[1]).chromium.launch === 'function' ? 0 : 1)", module]);
    return loads === null ? "playwright-core does not load" : null;
  },
};

function setupPlaywright(data, check) {
  const reason = install(data, [PLAYWRIGHT_PART], check);
  if (reason !== null) return { ok: false, reason };
  const module = join(data, "node_modules", "playwright-core");
  const { version } = record(readJson(join(module, "package.json")));
  const edge = findBrowser(["Microsoft\\Edge\\Application\\msedge.exe"]);
  const chrome = findBrowser(["Google\\Chrome\\Application\\chrome.exe"]);
  if (!edge && !chrome) return { ok: false, reason: "neither Microsoft Edge nor Google Chrome was found" };
  return { ok: true, module, version, edge, chrome };
}

// ---- main -------------------------------------------------------------------

/** Records one component. What the others are is read again, since another run may have recorded one of them. */
function writeManifest(data, name, result) {
  const path = join(data, "toolchain.json");
  const manifest = { ...record(readJson(path)), [name]: result, updated: new Date().toISOString() };
  const at = staging(data);
  mkdirSync(at, { recursive: true });
  try {
    writeFileSync(join(at, "toolchain.json"), JSON.stringify(manifest, null, 2) + "\n");
    patiently(() => renameSync(join(at, "toolchain.json"), path));
  } finally {
    remove(at);
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.check) {
    mkdirSync(args.data, { recursive: true });
    clearStaging(args.data);
  }

  const manifestPath = join(args.data, "toolchain.json");
  const steps = { ffmpeg: setupFfmpeg, python: setupPython, playwright: setupPlaywright };

  let failed = false;
  for (const name of args.only) {
    const recorded = record(record(readJson(manifestPath))[name]);
    let result = steps[name](args.data, args.check, recorded);
    // The command goes by toolchain.json alone: a tool it does not tell of, or tells of elsewhere, is not there for it.
    if (args.check && result.ok && !(recorded.ok === true && PLACES[name].every((key) => recorded[key] === result[key]))) {
      result = { ok: false, reason: `installed, but not described in ${manifestPath}: run setup again` };
    }
    if (!args.check) writeManifest(args.data, name, result);
    if (result.ok) {
      const detail =
        name === "ffmpeg"
          ? `${result.version}; encoders: ${Object.entries(result.encoders).filter(([, v]) => v).map(([k]) => k).join(", ") || "none of interest"}`
          : name === "playwright"
            ? `${result.version}; browsers: ${[result.edge && "edge", result.chrome && "chrome"].filter(Boolean).join(", ")}`
            : result.version;
      console.log(`ok    ${name}  ${detail}`);
    } else {
      failed = true;
      console.log(`FAIL  ${name}  ${result.reason}`);
    }
  }

  if (!args.check) {
    // Whatever was fetched is where it belongs, or was no use. Another run may still need its own.
    if (clearStaging(args.data)) remove(downloads(args.data));
    console.log(`wrote ${manifestPath}`);
  }
  process.exit(failed ? 1 : 0);
}

try {
  main();
} catch (err) {
  console.error(`setup failed: ${err.message}`);
  process.exit(2);
}
