#!/usr/bin/env node
// Videoscript toolchain installer.
//
// Installs the heavy tools the plugin needs into a data directory that survives
// plugin updates (${CLAUDE_PLUGIN_DATA}), and writes toolchain.json describing
// what it found. Safe to re-run: every step is skipped when already done.
//
//   node setup.mjs [--data <dir>] [--check] [--only ffmpeg,python,playwright]
//
//   --data   data directory (default: $CLAUDE_PLUGIN_DATA, else ./.vsdata)
//   --check  report only; install nothing; exit 1 if something is missing
//   --only   comma-separated components (default: all)

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const COMPONENTS = ["ffmpeg", "python", "playwright"];
const FFMPEG_PACKAGES = ["ffmpeg-static@^5.2.0", "ffprobe-static@^3.1.0"];
const ENCODERS_OF_INTEREST = ["h264_qsv", "hevc_qsv", "libx264", "aac"];
const PLAYWRIGHT_PACKAGE = "playwright-core@^1.49.0";

function parseArgs(argv) {
  const args = { data: null, check: false, only: COMPONENTS };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") args.check = true;
    else if (a === "--data") args.data = argv[++i];
    else if (a === "--only") args.only = argv[++i].split(",").map((s) => s.trim());
    else throw new Error(`unknown argument: ${a}`);
  }
  for (const c of args.only) {
    if (!COMPONENTS.includes(c)) throw new Error(`unknown component "${c}" (have: ${COMPONENTS.join(", ")})`);
  }
  args.data = resolve(args.data ?? process.env.CLAUDE_PLUGIN_DATA ?? ".vsdata");
  return args;
}

function run(cmd, cmdArgs, opts = {}) {
  const r = spawnSync(cmd, cmdArgs, { encoding: "utf8", windowsHide: true, ...opts });
  if (r.error) throw r.error;
  return r;
}

// ---- ffmpeg -----------------------------------------------------------------

function ffmpegPaths(data) {
  const exe = process.platform === "win32" ? ".exe" : "";
  const ffprobeDir = join(data, "node_modules", "ffprobe-static", "bin", process.platform, process.arch);
  return {
    ffmpeg: join(data, "node_modules", "ffmpeg-static", `ffmpeg${exe}`),
    ffprobe: join(ffprobeDir, `ffprobe${exe}`),
  };
}

function setupFfmpeg(data, check) {
  const paths = ffmpegPaths(data);
  const present = existsSync(paths.ffmpeg) && existsSync(paths.ffprobe);
  if (!present) {
    if (check) return { ok: false, reason: "ffmpeg/ffprobe not installed" };
    const pkg = join(data, "package.json");
    if (!existsSync(pkg)) {
      writeFileSync(pkg, JSON.stringify({ name: "videoscript-data", private: true }, null, 2) + "\n");
    }
    // npm is a .cmd shim on Windows, so it has to go through the shell.
    const r = run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error", ...FFMPEG_PACKAGES], {
      cwd: data,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (r.status !== 0) return { ok: false, reason: `npm install failed: ${(r.stderr || r.stdout).trim().slice(-400)}` };
    if (!existsSync(paths.ffmpeg)) return { ok: false, reason: `ffmpeg binary missing after install: ${paths.ffmpeg}` };
    if (!existsSync(paths.ffprobe)) return { ok: false, reason: `ffprobe binary missing after install: ${paths.ffprobe}` };
  }
  const ver = run(paths.ffmpeg, ["-hide_banner", "-version"]);
  if (ver.status !== 0) return { ok: false, reason: "ffmpeg does not run" };
  const version = (ver.stdout.split("\n")[0] ?? "").replace(/^ffmpeg version\s+/, "").split(" ")[0];
  const enc = run(paths.ffmpeg, ["-hide_banner", "-encoders"]).stdout;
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

function setupPython(data, check) {
  const venv = join(data, "venv");
  const venvPython = process.platform === "win32" ? join(venv, "Scripts", "python.exe") : join(venv, "bin", "python");
  if (!existsSync(venvPython)) {
    if (check) return { ok: false, reason: "python venv not created" };
    const base = findPython();
    if (!base) return { ok: false, reason: "Python 3.12 or newer not found on this machine" };
    const r = run(base.exe, ["-m", "venv", venv]);
    if (r.status !== 0) return { ok: false, reason: `venv creation failed: ${(r.stderr || "").trim().slice(-400)}` };
  }
  const v = run(venvPython, ["-c", "import sys;print('%d.%d.%d'%sys.version_info[:3])"]);
  if (v.status !== 0) return { ok: false, reason: "venv python does not run" };
  return { ok: true, python: venvPython, version: v.stdout.trim() };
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

function setupPlaywright(data, check) {
  const moduleDir = join(data, "node_modules", "playwright-core");
  if (!existsSync(join(moduleDir, "package.json"))) {
    if (check) return { ok: false, reason: "playwright-core not installed" };
    const pkg = join(data, "package.json");
    if (!existsSync(pkg)) {
      writeFileSync(pkg, JSON.stringify({ name: "videoscript-data", private: true }, null, 2) + "\n");
    }
    const r = run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error", PLAYWRIGHT_PACKAGE], {
      cwd: data,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (r.status !== 0) return { ok: false, reason: `npm install failed: ${(r.stderr || r.stdout).trim().slice(-400)}` };
  }
  const version = JSON.parse(readFileSync(join(moduleDir, "package.json"), "utf8")).version;
  const edge = findBrowser(["Microsoft\\Edge\\Application\\msedge.exe"]);
  const chrome = findBrowser(["Google\\Chrome\\Application\\chrome.exe"]);
  if (!edge && !chrome) return { ok: false, reason: "neither Microsoft Edge nor Google Chrome was found" };
  return { ok: true, module: moduleDir, version, edge, chrome };
}

// ---- main -------------------------------------------------------------------

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.check) mkdirSync(args.data, { recursive: true });

  const manifestPath = join(args.data, "toolchain.json");
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
  const steps = { ffmpeg: setupFfmpeg, python: setupPython, playwright: setupPlaywright };

  let failed = false;
  for (const name of args.only) {
    const result = steps[name](args.data, args.check);
    manifest[name] = result;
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
    manifest.updated = new Date().toISOString();
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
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
