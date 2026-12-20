#!/usr/bin/env node
// Runs the bench pages in the installed Microsoft Edge through Playwright, in
// three modes, and checks that separately encoded segments join without
// re-encoding. Prints a JSON report and writes bench/out/report.json.
//
//   node bench/run.mjs [--data <dir>] [--only headless,headless-d3d11,headed] [--browser msedge|chrome]

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");

const MODES = {
  headless: { headless: true, args: [] },
  "headless-d3d11": { headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] },
  headed: {
    headless: false,
    // Off-screen so it does not cover the desktop, with throttling of hidden windows disabled.
    args: [
      "--window-position=-2400,-2400",
      "--window-size=800,600",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--disable-background-timer-throttling",
    ],
  },
};

function parseArgs(argv) {
  const args = { data: null, only: Object.keys(MODES), browser: "msedge" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--data") args.data = argv[++i];
    else if (argv[i] === "--only") args.only = argv[++i].split(",");
    else if (argv[i] === "--browser") args.browser = argv[++i];
    else throw new Error(`unknown argument: ${argv[i]}`);
  }
  args.data = resolve(args.data ?? process.env.VIDEOSCRIPT_DATA ?? process.env.CLAUDE_PLUGIN_DATA ?? join(root, ".vsdata"));
  return args;
}

function loadPlaywright(toolchain) {
  const require = createRequire(import.meta.url);
  const candidates = [toolchain.playwright?.module, "playwright-core"].filter(Boolean);
  for (const c of candidates) {
    try {
      return require(c);
    } catch {
      // try the next one
    }
  }
  throw new Error('playwright-core not found: run "node plugin/scripts/setup.mjs" first');
}

async function step(report, name, fn) {
  const t0 = Date.now();
  try {
    report[name] = await fn();
  } catch (err) {
    report[name] = { error: String(err?.message ?? err).slice(0, 300) };
  }
  report[name + "Seconds"] = +((Date.now() - t0) / 1000).toFixed(1);
}

async function runMode(chromium, url, name, browserChannel) {
  const mode = MODES[name];
  const report = { mode: name };
  let browser;
  try {
    browser = await chromium.launch({ channel: browserChannel, headless: mode.headless, args: mode.args });
  } catch (err) {
    return { mode: name, launchError: String(err?.message ?? err).slice(0, 300) };
  }
  let segments = null;
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(180000);
    await page.goto(url);
    await page.waitForFunction(() => !!window.vsBench);
    await step(report, "capability", () => page.evaluate(() => window.vsBench.capability()));
    const software = !!report.capability?.software;
    await step(report, "raster", () => page.evaluate(() => window.vsBench.raster()));
    await step(report, "composite", () => page.evaluate(() => window.vsBench.composite()));
    await step(report, "readback", () => page.evaluate(() => window.vsBench.readback()));
    // A software renderer is slow enough that 240 frames would take minutes.
    const frames = software ? 30 : 240;
    for (const hw of ["prefer-hardware", "no-preference", "prefer-software"]) {
      await step(report, `encode:${hw}`, async () => {
        const r = await page.evaluate(([h, f]) => window.vsBench.encode(h, f), [hw, frames]);
        delete r.segments;
        return r;
      });
    }
    if (!software) {
      const working = ["prefer-hardware", "no-preference", "prefer-software"].find((hw) => report[`encode:${hw}`]?.fps);
      if (working) {
        try {
          const r = await page.evaluate((h) => window.vsBench.encodeSegments(h), working);
          segments = r.segments.map((b64) => Buffer.from(b64, "base64"));
          report.segmentEncoder = working;
        } catch (err) {
          report.segmentsError = String(err?.message ?? err).slice(0, 300);
        }
      }
    }
  } finally {
    await browser.close();
  }
  return { ...report, segments };
}

function concatCheck(toolchain, segments, outDir) {
  const files = segments.map((buf, i) => {
    const p = join(outDir, `seg-${i}.mp4`);
    writeFileSync(p, buf);
    return p;
  });
  const list = join(outDir, "list.txt");
  writeFileSync(list, files.map((f) => `file '${f.replace(/\\/g, "/")}'`).join("\n") + "\n");
  const joined = join(outDir, "joined.mp4");
  const cat = spawnSync(toolchain.ffmpeg.ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", joined], { encoding: "utf8", windowsHide: true });
  if (cat.status !== 0) return { ok: false, error: (cat.stderr || "").trim().slice(-300) };
  const probe = spawnSync(toolchain.ffmpeg.ffprobe, ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames,codec_name,width,height,r_frame_rate", "-of", "json", joined], { encoding: "utf8", windowsHide: true });
  if (probe.status !== 0) return { ok: false, error: (probe.stderr || "").trim().slice(-300) };
  const stream = JSON.parse(probe.stdout).streams[0];
  const frames = Number(stream.nb_read_frames);
  return { ok: frames === 360, frames, codec: stream.codec_name, size: `${stream.width}x${stream.height}`, rate: stream.r_frame_rate };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = join(args.data, "toolchain.json");
  if (!existsSync(manifest)) throw new Error(`toolchain missing in ${args.data}: run "node plugin/scripts/setup.mjs" first`);
  const toolchain = JSON.parse(readFileSync(manifest, "utf8"));
  const { chromium } = loadPlaywright(toolchain);
  const outDir = join(here, "out");
  mkdirSync(outDir, { recursive: true });

  const server = await createServer({ configFile: join(here, "vite.config.ts"), logLevel: "error", server: { port: 4790, host: "127.0.0.1" } });
  await server.listen();
  const url = server.resolvedUrls.local[0];

  const report = { date: new Date().toISOString(), browser: args.browser, modes: [], concat: null };
  let segments = null;
  try {
    for (const name of args.only) {
      if (!MODES[name]) throw new Error(`unknown mode ${name}`);
      console.error(`running ${name} …`);
      const r = await runMode(chromium, url, name, args.browser);
      if (r.segments && !segments) segments = r.segments;
      delete r.segments;
      report.modes.push(r);
    }
  } finally {
    await server.close();
  }
  report.concat = segments ? concatCheck(toolchain, segments, outDir) : { ok: false, error: "no mode produced segments" };
  writeFileSync(join(outDir, "report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(`bench failed: ${err.message}`);
  process.exit(1);
});
