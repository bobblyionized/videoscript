#!/usr/bin/env node
// Generates the media that tests and benchmarks use. Nothing here is committed:
// every file is synthesized by FFmpeg from its built-in test sources.
//
//   node scripts/gen-test-media.mjs [--out tests/media] [--data <dir>] [--force]

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

function parseArgs(argv) {
  const args = { out: "tests/media", data: null, force: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--out") args.out = argv[++i];
    else if (argv[i] === "--data") args.data = argv[++i];
    else if (argv[i] === "--force") args.force = true;
    else throw new Error(`unknown argument: ${argv[i]}`);
  }
  args.out = resolve(args.out);
  args.data = resolve(args.data ?? process.env.VIDEOSCRIPT_DATA ?? process.env.CLAUDE_PLUGIN_DATA ?? ".vsdata");
  return args;
}

/** Each entry: file name and the FFmpeg arguments that produce it (output path appended). */
export const MEDIA = [
  {
    name: "still.png",
    args: ["-f", "lavfi", "-i", "testsrc2=size=1920x1080:rate=1", "-frames:v", "1"],
  },
  {
    // An awkward name (space, non-ASCII) and odd pixel dimensions.
    name: "odd name ünï.png",
    args: ["-f", "lavfi", "-i", "smptebars=size=1081x607:rate=1", "-frames:v", "1"],
  },
  {
    // 8 seconds at 120 BPM: a 20 ms 1 kHz click on every beat, the first at 0 s.
    name: "click_120bpm.wav",
    args: ["-f", "lavfi", "-i", "aevalsrc=0.6*sin(2*PI*1000*t)*lt(mod(t\\,0.5)\\,0.02):d=8:s=48000", "-ac", "2"],
  },
];

function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = join(args.data, "toolchain.json");
  if (!existsSync(manifest)) {
    console.error(`toolchain missing: run "node plugin/scripts/setup.mjs --data ${args.data}" first`);
    process.exit(1);
  }
  const ffmpeg = JSON.parse(readFileSync(manifest, "utf8")).ffmpeg?.ffmpeg;
  if (!ffmpeg || !existsSync(ffmpeg)) {
    console.error("toolchain.json has no usable ffmpeg entry: re-run the setup script");
    process.exit(1);
  }
  mkdirSync(args.out, { recursive: true });
  let failed = false;
  for (const item of MEDIA) {
    const target = join(args.out, item.name);
    if (existsSync(target) && !args.force) {
      console.log(`keep  ${item.name}`);
      continue;
    }
    const r = spawnSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...item.args, target], {
      encoding: "utf8",
      windowsHide: true,
    });
    if (r.status === 0 && existsSync(target)) console.log(`made  ${item.name}`);
    else {
      failed = true;
      console.log(`FAIL  ${item.name}  ${(r.stderr || "").trim().slice(-300)}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"))) {
  main();
}
