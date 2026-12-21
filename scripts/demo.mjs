#!/usr/bin/env node
// Opens the demo piece in the editor: makes the click track it is cut to, which
// is generated and never committed, and starts `vs serve` on it.
//
//   node scripts/demo.mjs [--track-only] [--force] [--data <dir>] [--port <n>]
//
//   --track-only  make the click track and stop
//   --force       make it again when it is there already
//   --port        passed on to `vs serve`

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PIECE = join(ROOT, "examples", "m1-cards", "cards.vs");
const TRACK = join(ROOT, "examples", "m1-cards", "assets", "click_120bpm.wav");
const CLI = join(ROOT, "packages", "media", "dist", "cli.js");

/**
 * Ten seconds at 120 BPM: a short wooden tick on every beat, and a low knock
 * under the first beat of every bar, which is where the scenes change. `b` is
 * the time since the beat and `m` since the bar.
 */
const beat = "mod(t\\,0.5)";
const bar = "mod(t\\,2)";
const CLICK =
  `0.20*sin(2*PI*1320*${beat})*exp(-85*${beat})`
  + `+0.10*sin(2*PI*2210*${beat})*exp(-130*${beat})`
  + `+0.55*sin(2*PI*52*${bar}+3.2*(1-exp(-45*${bar})))*exp(-11*${bar})`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { data: null, port: null, force: false, trackOnly: false };
  const value = (i) => argv[i] ?? fail(`"${argv[i - 1]}" needs a value`);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--force") args.force = true;
    else if (argv[i] === "--track-only") args.trackOnly = true;
    else if (argv[i] === "--data") args.data = value(++i);
    else if (argv[i] === "--port") args.port = value(++i);
    else fail(`unknown argument: ${argv[i]}`);
  }
  args.data = resolve(args.data ?? process.env.VIDEOSCRIPT_DATA ?? process.env.CLAUDE_PLUGIN_DATA ?? join(ROOT, ".vsdata"));
  return args;
}

/** The FFmpeg the setup script installed. */
function findFfmpeg(data) {
  const manifest = join(data, "toolchain.json");
  if (!existsSync(manifest)) fail(`toolchain missing: run "npm run setup" first`);
  const ffmpeg = JSON.parse(readFileSync(manifest, "utf8")).ffmpeg?.ffmpeg;
  if (!ffmpeg || !existsSync(ffmpeg)) fail(`toolchain.json has no usable ffmpeg entry: run "npm run setup" again`);
  return ffmpeg;
}

function makeTrack(ffmpeg) {
  mkdirSync(dirname(TRACK), { recursive: true });
  // Written under another name and renamed into place, so a run that is stopped leaves no half a track.
  const partial = join(dirname(TRACK), `.partial-${process.pid}-click.wav`);
  const made = spawnSync(
    ffmpeg,
    ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", `aevalsrc=${CLICK}:d=10:s=48000`, "-ac", "2", "-bitexact", partial],
    { encoding: "utf8", windowsHide: true },
  );
  if (made.status !== 0 || !existsSync(partial)) {
    rmSync(partial, { force: true });
    fail(`the click track could not be made: ${(made.stderr || String(made.error ?? "")).trim().slice(-300)}`);
  }
  renameSync(partial, TRACK);
}

const args = parseArgs(process.argv.slice(2));
if (args.force || !existsSync(TRACK)) {
  makeTrack(findFfmpeg(args.data));
  console.log("made  examples/m1-cards/assets/click_120bpm.wav");
}
if (!args.trackOnly) {
  if (!existsSync(CLI)) fail('the packages are not built: run "npm run build" first');
  // In this process, so that however the script is stopped, no server is left behind it.
  const { main } = await import(pathToFileURL(CLI).href);
  process.exitCode = await main(["serve", PIECE, "--data", args.data, ...(args.port === null ? [] : ["--port", args.port])]);
}
