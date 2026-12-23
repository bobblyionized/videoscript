#!/usr/bin/env node
import { createRequire as createRequireOfBundle } from "node:module";
const require = createRequireOfBundle(import.meta.url);
import {
  ALL_CODES,
  BROWSERS,
  ENGINE_VERSION,
  Session,
  StillsPage,
  TOOL_CODES,
  TimeProblem,
  VsError,
  applyFixes,
  assetFolders,
  boardProject,
  complaint,
  discard,
  explainAt,
  explainCode,
  explainElement,
  exportFileName,
  ffFile,
  fileProblem,
  findToolchain,
  format,
  formatDiagnostic,
  frameAt,
  frameIn,
  framesOf,
  madeBy,
  openEditor,
  parse,
  prepareProgram,
  refuseTheirs,
  remove,
  renderProject,
  resolveDataDir,
  run,
  sameFile,
  shownTime,
  temporaryIn,
  tile,
  unknownElement,
  unreadable,
  writePictures,
  writeText
} from "./chunk-ZRKKZV5N.mjs";
import "./chunk-YA3WLFMC.mjs";
import "./chunk-K43TCBV3.mjs";

// packages/media/dist/cli.js
import { existsSync, realpathSync } from "node:fs";
import { readFile as readFile2, stat as stat2 } from "node:fs/promises";
import { basename as basename2, dirname as dirname2, extname as extname2, join as join2, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

// packages/media/dist/sheet.js
import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
var MAX_TILES = 60;
var MAX_SHEETS = 99;
var MAX_SHOWN = MAX_TILES * MAX_SHEETS;
var MAX_SIDE = 2e3;
var GAP = 6;
var GAP_COLOUR = "0x24262c";
var MIN_TILE = 160;
var MAX_COLUMNS = 24;
var MIN_ROWS = 3;
var PROBE_TIMEOUT_MS = 6e4;
var DECODE_TIMEOUT_MS = 30 * 6e4;
var none = (why) => new VsError("X301", `no video to take frames from: ${why}`);
async function lookAt(tc, path, signal) {
  const info = await stat(path).catch((error) => {
    throw unreadable(path, error);
  });
  if (!info.isFile())
    throw none(`"${basename(path)}" is not a file`);
  const ask = async (timeout, ...more) => {
    const { code, stdout } = await run("ffprobe", tc.ffprobe, [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      ...more,
      "-show_entries",
      "stream=width,height,avg_frame_rate,nb_frames,nb_read_frames",
      "-print_format",
      "json",
      ffFile(path)
    ], { signal, timeout });
    if (code !== 0)
      return void 0;
    return JSON.parse(stdout).streams?.[0];
  };
  const stream = await ask(PROBE_TIMEOUT_MS);
  const frames = Number(stream?.nb_frames ?? (stream === void 0 ? 0 : (await ask(DECODE_TIMEOUT_MS, "-count_frames"))?.nb_read_frames));
  const [over, under] = String(stream?.avg_frame_rate).split("/").map(Number);
  const video = { path, width: Number(stream?.width), height: Number(stream?.height), frames, fps: over / under };
  if (!(video.width > 0 && video.height > 0 && frames > 0 && video.fps > 0 && Number.isFinite(video.fps)))
    throw none(`"${basename(path)}" has no picture that FFmpeg can read`);
  return video;
}
var countOf = ({ from, to, every }) => Math.floor((to - from) / every) + 1;
var HAIR = 1e-6;
var startOf = (n, row) => Math.floor(n * row + 0.5 + HAIR);
var rowStart = (n, row) => `floor((${n})*${row}+${0.5 + HAIR})`;
var rowOf = (frame2, row) => `(ceil((${frame2}+${0.5 - HAIR})/${row})-1)`;
function rowsOf({ from, to, every }, row) {
  let rows = 0;
  let columns = 1;
  for (; startOf(rows, row) <= to - from; rows++) {
    const end = Math.min(startOf(rows + 1, row), to - from + 1);
    columns = Math.max(columns, Math.ceil((end - startOf(rows, row)) / every));
  }
  return { rows, columns };
}
var SIGNATURE_LENGTH = 8;
function pictures(bytes) {
  const found = [];
  let start = 0;
  for (let at = SIGNATURE_LENGTH; at + 8 <= bytes.length; ) {
    const type = bytes.toString("latin1", at + 4, at + 8);
    at += bytes.readUInt32BE(at) + 12;
    if (type !== "IEND" || at > bytes.length)
      continue;
    found.push(bytes.subarray(start, at));
    start = at;
    at += SIGNATURE_LENGTH;
  }
  return found;
}
async function take(tc, video, filters, targets, signal) {
  const folder = dirname(targets[0]);
  try {
    await mkdir(folder, { recursive: true });
  } catch (error) {
    throw new VsError("X003", `cannot write "${targets[0]}": ${fileProblem(error)}`);
  }
  for (const target of targets)
    await refuseTheirs(target, "vs sheet");
  const together = temporaryIn(folder);
  try {
    const { code, stderr } = await run("ffmpeg", tc.ffmpeg, [
      "-hide_banner",
      "-nostdin",
      "-v",
      "error",
      "-i",
      ffFile(video.path),
      "-map",
      "0:v:0",
      "-vf",
      filters,
      // One after another into one file: a pattern for the names of several would read a "%" in a folder's name as part of it.
      "-fps_mode",
      "passthrough",
      "-frames:v",
      String(targets.length),
      "-c:v",
      "png",
      "-f",
      "image2pipe",
      "-y",
      ffFile(together)
    ], {
      signal,
      timeout: DECODE_TIMEOUT_MS,
      // The font is named without its folder, whose path would have to be escaped twice, and which FreeType cannot open in every script.
      cwd: assetFolders().fontsDir
    });
    if (code === null)
      throw none(`FFmpeg was not done with "${basename(video.path)}" after ${DECODE_TIMEOUT_MS / 6e4} minutes`);
    const made = code === 0 ? pictures(await readFile(together)) : [];
    if (made.length !== targets.length)
      throw none(`FFmpeg cannot read "${basename(video.path)}" to its end${complaint(stderr, [video.path, together])}`);
    await writePictures(targets.map((path, i) => ({ path, png: made[i] })), "vs sheet", { signal });
  } finally {
    await discard(together);
  }
}
function pictureFolder(video) {
  const folder = dirname(video);
  return basename(folder) === "out" && basename(dirname(folder)) === ".videoscript" ? folder : join(folder, ".videoscript", "out");
}
var stemOf = (path) => basename(path, extname(path));
function planOf(video, shown) {
  const largest = Math.max(1, MIN_TILE / video.width);
  const { from, every, row } = shown;
  if (row === void 0) {
    const count2 = countOf(shown);
    const sheets2 = Math.ceil(count2 / MAX_TILES);
    return { sheets: sheets2, ...tile(Math.ceil(count2 / sheets2), video, { side: MAX_SIDE, gap: GAP, strip: 0, largest }), between: [] };
  }
  const { rows, columns } = rowsOf(shown, row);
  const share = (n) => (MAX_SIDE - GAP * (n + 1)) / n;
  const scale = Math.min(largest, share(columns) / video.width, share(Math.min(rows, MIN_ROWS)) / video.height);
  const [width, height] = [video.width, video.height].map((side) => Math.max(1, Math.floor(side * scale + HAIR)));
  const sheets = Math.ceil(rows / Math.floor((MAX_SIDE - GAP) / (height + GAP)));
  const [line, place] = [`floor(t/${columns})`, `mod(t,${columns})`];
  const frame2 = `(T-${from})`;
  return {
    sheets,
    columns,
    rows: Math.ceil(rows / sheets),
    width,
    height,
    between: [
      // A frame's time says from here on where it stands: the number of its place, one row after the other.
      `setpts='(${rowOf(frame2, row)}*${columns}+(${frame2}-${rowStart(rowOf(frame2, row), row)})/${every})/TB'`,
      // The places that a shorter row leaves free get the picture before them, and then no picture.
      "fps=fps=1:start_time=0",
      `drawbox=x=0:y=0:w=iw:h=ih:color=${GAP_COLOUR}:t=fill:enable='gte(${rowStart(line, row)}+${place}*${every},${rowStart(`${line}+1`, row)})'`
    ]
  };
}
async function drawSheets(tc, video, shown, out, signal) {
  const { from, to, every, row } = shown;
  const { sheets, columns, rows, width, height, between } = planOf(video, shown);
  const tiles = row === void 0 ? Math.ceil(countOf(shown) / sheets) : columns * rows;
  const frame2 = `(n-${from})`;
  const target = out ?? join(pictureFolder(video.path), `${stemOf(video.path)}-sheet.png`);
  const stem = stemOf(target);
  const numbered = (sheet2) => join(dirname(target), `${stem}-${String(sheet2).padStart(2, "0")}${extname(target)}`);
  const targets = sheets === 1 ? [target] : Array.from({ length: sheets }, (_, i) => numbered(i + 1));
  const size = Math.min(28, Math.max(18, Math.round(Math.min(width, height) / 12)));
  const edge = Math.round(size / 4);
  await take(tc, video, [
    // Ends the video there, so that FFmpeg does not read the rest of it.
    `trim=end_frame=${to + 1}`,
    // The time of every frame is its number, which it keeps when others are left out.
    "setpts=N/TB",
    `select='gte(n,${from})*not(mod(${row === void 0 ? frame2 : `${frame2}-${rowStart(rowOf(frame2, row), row)}`},${every}))'`,
    // The careful arithmetic: the quick one shifts every colour a little, and it is colours that are looked at.
    `scale=${width}:${height}:flags=bicubic+accurate_rnd+full_chroma_int`,
    "format=rgb24",
    `drawtext=fontfile=${LABEL_FONT}:text='%{eif\\:round(t)\\:d}':x=${edge}:y=${edge}:fontsize=${size}:fontcolor=white:box=1:boxborderw=${edge}:boxcolor=black@0.7`,
    ...between,
    `tile=${columns}x${rows}:nb_frames=${tiles}:margin=${GAP}:padding=${GAP}:color=${GAP_COLOUR}`
  ].join(), targets, signal);
  if (out === void 0) {
    for (const name of await readdir(dirname(target)).catch(() => [])) {
      const path = join(dirname(target), name);
      const isSheet = name === basename(target) || name.startsWith(`${stem}-`) && /^-\d\d\.png$/.test(name.slice(stem.length));
      if (isSheet && !targets.includes(path) && await madeBy(path) === "ours")
        await remove(path).catch(() => void 0);
    }
  }
  return targets;
}
var LABEL_FONT = "JetBrainsMono-Variable.ttf";
async function drawFrame(tc, video, frame2, out, signal) {
  const target = out ?? join(pictureFolder(video.path), `${stemOf(video.path)}-frame-${frame2}.png`);
  await take(tc, video, `trim=end_frame=${frame2 + 1},select='eq(n,${frame2})'`, [target], signal);
  return target;
}

// packages/media/dist/cli.js
var USAGE = [
  "usage: vs COMMAND [options]",
  "",
  "  vs check FILE [--fix] [--json]     list the problems of a file, one to a line; --fix applies the fixes they carry",
  "  vs fmt FILE [--write] [--check]    print the canonical form; --write rewrites the file, --check only says if it would",
  "  vs explain CODE                    what a diagnostic code means",
  "  vs explain FILE @TIME              what is on screen at a time (@1s, @45f, @hit, @two.start) and which line put it there;",
  "                                     the @ may be left out, and in PowerShell has to be, or be quoted",
  '  vs explain FILE "#ID" [@TIME]      one element over its life: when it is there, where on the frame, and what moves it; or only',
  "                                     at that time, with what it is in and what it holds. The shell wants the # in quotes",
  "  vs compile FILE [-o PATH]          the timeline as JSON, to PATH, which ends in .json, or to standard output",
  "  vs board FILE [-o DIR] [--headed] [--browser NAME]",
  "                                     draw the storyboard: the scenes as sketched panels with captions and arrows, on sheets",
  "                                     board-01.png, board-02.png, \u2026 in .videoscript/out beside the file, or in DIR, and print",
  "                                     their paths; NAME is msedge (the default) or chrome, and --headed shows its window",
  "  vs frame FILE @TIME [-o PNG]       one frame as it will be in the video, at full size and without a render, as",
  "                                     NAME-frame-N.png in .videoscript/out beside the file, or PNG; its path is the last line",
  "                                     printed. The TIME is written as for vs explain; it takes --browser and --headed too",
  "  vs render FILE [-o OUT] [--from TIME] [--to TIME] [--draft] [--headed] [--allow-software] [--browser NAME] [--raw]",
  "                                     make the video: an MP4 with the music, in .videoscript/out beside the file, or at OUT, a",
  "                                     path that ends in .mp4; its path is the last line printed. What an earlier render or the",
  "                                     editor has drawn is used again. --from and --to make only what is between two times, with",
  "                                     its frames in the name; --draft makes it half as wide and high, in less time, as",
  "                                     NAME-draft.mp4. A CPU instead of a GPU is refused unless --allow-software; --raw has FFmpeg",
  "                                     encode in place of the browser; Ctrl+C stops it",
  "  vs sheet FILE [--every N] [--row DUR] [--from TIME] [--to TIME] [--at TIME] [--draft] [-o PNG]",
  "                                     look at a video: FILE is an .mp4, or a .vs file whose video was rendered to its usual",
  "                                     place. About 40 frames spread over all of it, each with its number, on one picture:",
  "                                     NAME-sheet.png in .videoscript/out beside the file, or PNG. --every N takes every Nth",
  "                                     frame, --from and --to a part, --at one frame at full size. More than 60 frames go on more",
  "                                     sheets, -01, -02, \u2026; their paths are the last lines printed. --row 1b begins a new row with",
  "                                     every beat, so that whatever is on the beat stands in the first column; a DUR is 1b, 1bar,",
  "                                     0.5s or 12f. --draft is of the video that vs render --draft made. A TIME is written as for",
  "                                     vs explain, and for an .mp4 as 12f or 1.5s",
  "  vs serve FILE [--port N] [--no-watch]",
  "                                     keep the project open for the editor, on this machine only, and print the address:",
  "                                     http://127.0.0.1:4717, or the next free port (N is tried first when given);",
  "                                     the project is read again whenever a file changes, unless --no-watch; Ctrl+C stops it",
  "",
  "  --data DIR    the data directory with the toolchain; else the one in VIDEOSCRIPT_DATA, else in CLAUDE_PLUGIN_DATA",
  "  -h, --help    this text",
  "",
  "exit codes: 0 done, 1 the file needs work, 2 the command could not be run, 3 no usable browser or GPU"
];
var OPTIONS = {
  fix: { type: "boolean" },
  json: { type: "boolean" },
  write: { type: "boolean" },
  check: { type: "boolean" },
  out: { type: "string", short: "o" },
  headed: { type: "boolean" },
  browser: { type: "string" },
  "allow-software": { type: "boolean" },
  raw: { type: "boolean" },
  draft: { type: "boolean" },
  every: { type: "string" },
  row: { type: "string" },
  from: { type: "string" },
  to: { type: "string" },
  at: { type: "string" },
  port: { type: "string" },
  "no-watch": { type: "boolean" },
  data: { type: "string" },
  help: { type: "boolean", short: "h" }
};
var UsageError = class extends Error {
};
function toolchain(flags) {
  return findToolchain(resolveDataDir(flags.data));
}
async function readEntry(file) {
  try {
    return await readFile2(resolve(file), "utf8");
  } catch (error) {
    throw unreadable(file, error);
  }
}
var REWRITE_TRIES = 5;
var neverStill = (shown) => new VsError("X003", `cannot write "${shown}": it is being changed by another program all the time, and was left as it is`);
function printText(text, out) {
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "")
    lines.pop();
  for (const line of lines)
    out(line);
}
var judgedLast = (diagnostics) => {
  const judges = (d) => d.code.startsWith("W5");
  return [...diagnostics.filter((d) => !judges(d)), ...diagnostics.filter(judges)];
};
function printDiagnostics(diagnostics, out) {
  for (const d of judgedLast(diagnostics))
    out(formatDiagnostic(d));
}
var hasErrors = (diagnostics) => diagnostics.some((d) => d.severity === "error");
var opened = (file, tc) => Session.open(file, tc, { engine: ENGINE_VERSION }, { hashes: false });
var FIX_PASSES = 10;
async function check(args, flags, out) {
  const session = await opened(args[0], toolchain(flags));
  let state = session.state();
  if (flags.fix) {
    let rewritten = false;
    let overtaken = 0;
    for (let pass = 0; pass < FIX_PASSES; ) {
      const text = session.text();
      const fixed = applyFixes(text, state.diagnostics.filter((d) => d.file === basename2(session.entry)));
      if (fixed === text)
        break;
      if (await writeText(session.entry, args[0], fixed, text)) {
        rewritten = true;
        pass++;
      } else if (++overtaken === REWRITE_TRIES)
        throw neverStill(args[0]);
      state = await session.refresh();
    }
    if (rewritten && !flags.json)
      out(`fixed ${basename2(session.entry)}`);
  }
  if (flags.json)
    out(JSON.stringify(judgedLast(state.diagnostics)));
  else
    printDiagnostics(state.diagnostics, out);
  return hasErrors(state.diagnostics) ? 1 : 0;
}
async function fmt(args, flags, out) {
  if (flags.check && flags.write)
    throw new UsageError('"--check" and "--write" cannot be used together');
  for (let tries = 0; tries < REWRITE_TRIES; tries++) {
    const code = await formatOnce(args[0], flags, out);
    if (code !== null)
      return code;
  }
  throw neverStill(args[0]);
}
async function formatOnce(file, flags, out) {
  const name = basename2(file);
  const text = await readEntry(file);
  const errors = parse(text, name).diagnostics.filter((d) => d.severity === "error");
  if (errors.length > 0) {
    printDiagnostics(errors, out);
    return 1;
  }
  const formatted = format(text, name);
  if (flags.check) {
    if (formatted === text)
      return 0;
    out(`${name} is not in canonical form: "vs fmt --write" rewrites it`);
    return 1;
  }
  if (flags.write) {
    if (formatted === text)
      return 0;
    if (!await writeText(resolve(file), file, formatted, text))
      return null;
    out(`formatted ${name}`);
    return 0;
  }
  printText(formatted, out);
  return 0;
}
async function explain(args, flags, out) {
  if (args.length === 1) {
    const asked = args[0];
    const paragraph = explainCode(asked) ?? TOOL_CODES.get(asked.trim().toUpperCase());
    if (paragraph !== void 0) {
      out(paragraph);
      return 0;
    }
    if (/\.vs$/i.test(asked) || /[\\/]/.test(asked) || existsSync(asked)) {
      throw new UsageError('a file is explained at a time: vs explain FILE @TIME, as in @1s, @45f or @hit (PowerShell drops an unquoted @1s: write 1s or "@1s"); or by an element of it: vs explain FILE "#title", in quotes');
    }
    out(`unknown code "${asked}": the codes are ${[...ALL_CODES, ...TOOL_CODES.keys()].join(", ")}`);
    return 2;
  }
  const session = await opened(args[0], toolchain(flags));
  const { timeline, diagnostics } = session.state();
  if (timeline === null) {
    printDiagnostics(diagnostics, out);
    return 1;
  }
  const [, what, when] = args;
  const isElement = when !== void 0 || what.startsWith("#");
  try {
    if (!isElement)
      printText(explainAt(timeline, frameAt(timeline, what)), out);
    else {
      const frame2 = when === void 0 ? null : frameAt(timeline, when);
      const text = explainElement(timeline, what, frame2);
      if (text === null) {
        out(unknownElement(timeline, what));
        return 2;
      }
      printText(text, out);
    }
  } catch (error) {
    if (!(error instanceof TimeProblem))
      throw error;
    const element = isElement ? null : explainElement(timeline, what);
    if (element === null) {
      out(error.message);
      return 2;
    }
    printText(element, out);
  }
  return 0;
}
function stableJson(value, indent = "") {
  if (value === null || typeof value !== "object")
    return JSON.stringify(value) ?? "null";
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.length === 0)
      return "[]";
    if (value.every((v) => v === null || typeof v !== "object"))
      return `[${value.map((v) => stableJson(v)).join(", ")}]`;
    return `[
${value.map((v) => inner + stableJson(v, inner)).join(",\n")}
${indent}]`;
  }
  const record = value;
  const keys = Object.keys(record).filter((key) => record[key] !== void 0).sort();
  if (keys.length === 0)
    return "{}";
  return `{
${keys.map((key) => `${inner}${JSON.stringify(key)}: ${stableJson(record[key], inner)}`).join(",\n")}
${indent}}`;
}
async function compileFile(args, flags, out) {
  if (flags.out !== void 0 && extname2(flags.out).toLowerCase() !== ".json") {
    throw new UsageError(`the timeline is written as JSON: "-o" takes a path that ends in .json, not "${flags.out}"`);
  }
  const session = await opened(args[0], toolchain(flags));
  const { timeline, diagnostics } = session.state();
  if (timeline === null) {
    printDiagnostics(diagnostics, out);
    return 1;
  }
  const json = stableJson(timeline);
  if (flags.out === void 0) {
    printText(json, out);
    return 0;
  }
  printDiagnostics(diagnostics, out);
  for (const [i, path] of [session.entry, ...session.files()].entries()) {
    if (await sameFile(path, flags.out))
      throw new VsError("X003", `cannot write "${flags.out}": it is ${i === 0 ? "the script itself" : "a file the script uses"}`);
  }
  await writeText(resolve(flags.out), flags.out, `${json}
`);
  out(`wrote ${flags.out} (${timeline.duration} frames)`);
  return 0;
}
function browserOf(flags) {
  if (flags.browser === void 0 || BROWSERS.includes(flags.browser))
    return flags.browser;
  throw new UsageError(`"--browser" takes ${BROWSERS.join(" or ")}, not "${flags.browser}"`);
}
function board(args, flags, out, run2) {
  const browser = browserOf(flags);
  return interruptible(run2.signal, async (signal) => {
    const session = await opened(args[0], toolchain(flags));
    const { timeline, diagnostics } = session.state();
    if (timeline === null) {
      printDiagnostics(diagnostics, out);
      return 1;
    }
    try {
      const paths = await boardProject(session, { outDir: flags.out, headed: flags.headed, browser, signal });
      for (const path of paths)
        out(path);
      if (paths.length === 0)
        out("no scenes: nothing to board");
      return 0;
    } catch (error) {
      if (!signal.aborted)
        throw error;
      out("stopped: no sheet was written");
      return 2;
    }
  });
}
var INTERRUPTS = ["SIGINT", "SIGTERM", "SIGHUP"];
async function interruptible(given, work) {
  if (given !== void 0)
    return work(given);
  const stop = new AbortController();
  const deaf = () => {
    for (const name of INTERRUPTS)
      process.off(name, interrupted);
  };
  const interrupted = () => {
    deaf();
    stop.abort();
  };
  for (const name of INTERRUPTS)
    process.on(name, interrupted);
  try {
    return await work(stop.signal);
  } finally {
    deaf();
  }
}
function pictureAt(flags, what) {
  if (flags.out === void 0)
    return void 0;
  if (extname2(flags.out).toLowerCase() !== ".png")
    throw new UsageError(`${what} is a PNG: "-o" takes a path that ends in .png, not "${flags.out}"`);
  return resolve(flags.out);
}
function frame(args, flags, out, run2) {
  const browser = browserOf(flags);
  const target = pictureAt(flags, "a frame");
  return interruptible(run2.signal, async (signal) => {
    const session = await opened(args[0], toolchain(flags));
    const { timeline, diagnostics } = session.state();
    if (timeline === null) {
      printDiagnostics(diagnostics, out);
      return 1;
    }
    const last = timeline.duration - 1;
    if (last < 0)
      throw new VsError("X103", "nothing to draw: the piece has no scenes");
    const stills = new StillsPage(session, { headed: flags.headed, browser });
    try {
      const asked = frameAt(timeline, args[1]);
      const wanted = asked === timeline.duration ? last : asked;
      if (wanted < 0 || wanted > last)
        throw new TimeProblem(`"${args[1]}" is frame ${asked}, and the piece has the frames 0 to ${last}`);
      const path = target ?? join2(dirname2(session.cacheDir), "out", `${exportFileName(timeline.name).replace(/\.mp4$/, "")}-frame-${wanted}.png`);
      await refuseTheirs(path, "vs frame");
      const [picture] = await stills.frames(timeline, [wanted], { signal });
      await writePictures([{ path, png: picture }], "vs frame", { signal });
      out(`frame ${wanted} (${shownTime(timeline, wanted)})`);
      out(path);
      return 0;
    } catch (error) {
      if (!(error instanceof TimeProblem) && !signal.aborted)
        throw error;
      out(error instanceof TimeProblem ? error.message : "stopped: no picture was written");
      return 2;
    } finally {
      await stills.close();
    }
  });
}
var TOLD_MS = 2e3;
var count = (n, thing) => `${n} ${thing}${n === 1 ? "" : "s"}`;
var oneDecimal = (n) => String(Number(n.toFixed(1)));
function teller(out) {
  let tenth = 0;
  let last = 0;
  let drew = false;
  return (progress) => {
    switch (progress.phase) {
      case "drawing": {
        const { segments, total, frames, renderer } = progress;
        out(`drawing ${segments} of ${count(total, "segment")} (${count(frames, "frame")}) on ${renderer}`);
        drew = true;
        tenth = 0;
        last = performance.now();
        break;
      }
      case "drawn": {
        const now = Math.floor(progress.frames * 10 / progress.of);
        if (now <= tenth || now >= 10 || performance.now() - last < TOLD_MS)
          break;
        tenth = now;
        last = performance.now();
        out(`drawn ${progress.frames} of ${count(progress.of, "frame")}`);
        break;
      }
      case "fallback":
        out(`encoding with FFmpeg in place of the browser, as --raw does, for which every segment is drawn anew. The reason: ${progress.reason}`);
        break;
      case "joining":
        if (!drew)
          out(`nothing to draw: ${progress.total === 1 ? "the one segment is" : `all ${progress.total} segments are`} in the cache`);
        break;
    }
  };
}
function render(args, flags, out, run2) {
  const browser = browserOf(flags);
  return interruptible(run2.signal, async (signal) => {
    const began = performance.now();
    try {
      const session = await Session.open(args[0], toolchain(flags), { engine: ENGINE_VERSION });
      const { timeline, diagnostics } = session.state();
      printDiagnostics(diagnostics, out);
      if (timeline === null)
        return 1;
      const frameOf = (written) => written === void 0 ? void 0 : frameAt(timeline, written);
      const made = await renderProject(session, {
        out: flags.out,
        from: frameOf(flags.from),
        to: frameOf(flags.to),
        draft: flags.draft,
        headed: flags.headed,
        browser,
        allowSoftware: flags["allow-software"],
        mode: flags.raw ? "raw" : void 0,
        signal,
        onProgress: teller(out)
      });
      const by = made.rendered === 0 ? "" : `, encoded by ${made.encoder === null ? "the browser" : `FFmpeg (${made.encoder})`}`;
      const as = flags.draft ? ` as a draft of ${made.width}x${made.height}` : "";
      out(`rendered ${count(made.frames, "frame")} (${oneDecimal(made.seconds)} s)${as} in ${oneDecimal((performance.now() - began) / 1e3)} s: ${count(made.rendered, "segment")} drawn, ${made.reused} reused${by}`);
      out(made.output);
      return 0;
    } catch (error) {
      if (error instanceof TimeProblem) {
        out(error.message);
        return 2;
      }
      if (!signal.aborted)
        throw error;
      out("stopped: there is no new video; the segments that were done are kept, and the next render goes on from them");
      return 2;
    }
  });
}
function aborted(signal) {
  return new Promise((done) => {
    if (signal.aborted)
      done();
    else
      signal.addEventListener("abort", () => done(), { once: true });
  });
}
async function videoOf(session, timeline, draft, out) {
  const path = join2(dirname2(session.cacheDir), "out", exportFileName(timeline.name, draft ? "-draft" : ""));
  const render2 = `"vs render${draft ? " --draft" : ""}"`;
  const made = await stat2(path).catch(() => null);
  if (made === null)
    throw new VsError("X301", `no video to take frames from: "${basename2(session.entry)}" has not been rendered to .videoscript/out/${basename2(path)}: run ${render2} first, or name the .mp4`);
  const isNewer = async (file) => ((await stat2(file).catch(() => null))?.mtimeMs ?? 0) > made.mtimeMs;
  let newer = await isNewer(session.entry) ? "the script" : void 0;
  for (const file of session.files())
    if (newer === void 0 && await isNewer(file))
      newer = relative(dirname2(session.entry), file).replaceAll("\\", "/");
  if (newer !== void 0)
    out(`the video is older than ${newer}: ${render2} makes it anew`);
  return path;
}
var ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
var USUAL_TILES = 40;
var USUAL_COLUMNS = 12;
async function sheet(args, flags, out, run2) {
  const { every, row, from, to, at } = flags;
  if (at !== void 0 && (every ?? row ?? from ?? to) !== void 0)
    throw new UsageError('"--at" is one frame: it cannot be used with "--every", "--row", "--from" or "--to"');
  if (every !== void 0 && !/^0*[1-9]\d{0,8}$/.test(every))
    throw new UsageError(`"--every" takes a whole number from 1, not "${every}"`);
  const target = pictureAt(flags, "a sheet");
  const file = args[0];
  const isVideo = extname2(file).toLowerCase() === ".mp4";
  if (isVideo && flags.draft === true)
    throw new UsageError(`"--draft" is of a .vs file: "${basename2(file)}" is a video already`);
  const tc = toolchain(flags);
  return interruptible(run2.signal, async (signal) => {
    let path = resolve(file);
    let timeline = null;
    if (!isVideo) {
      const session = await opened(file, tc);
      const state = session.state();
      timeline = state.timeline;
      if (timeline === null) {
        printDiagnostics(state.diagnostics, out);
        return 1;
      }
      path = await videoOf(session, timeline, flags.draft === true, out);
    }
    const video = await lookAt(tc, path, signal);
    const last = video.frames - 1;
    const frameOf = (written) => {
      const frame2 = timeline === null ? frameIn(video, written) : frameAt(timeline, written);
      if (frame2 === video.frames)
        return last;
      if (frame2 < 0 || frame2 > last)
        throw new TimeProblem(`"${written}" is frame ${frame2}, and the video has the frames 0 to ${last}`);
      return frame2;
    };
    try {
      if (at !== void 0) {
        const frame2 = frameOf(at);
        const picture = await drawFrame(tc, video, frame2, target, signal);
        out(`frame ${frame2}`);
        out(picture);
        return 0;
      }
      const shown = { from: from === void 0 ? 0 : frameOf(from), to: to === void 0 ? last : frameOf(to), every: 1 };
      if (shown.to < shown.from)
        throw new TimeProblem(`"--from" is frame ${shown.from} and "--to" frame ${shown.to}: the part has to begin before it ends`);
      if (row !== void 0)
        shown.row = rowIn(framesOf(timeline ?? { fps: video.fps }, row), row);
      shown.every = every !== void 0 ? Number(every) : shown.row === void 0 ? Math.ceil((shown.to - shown.from + 1) / USUAL_TILES) : Math.ceil(shown.row / USUAL_COLUMNS);
      const taken = `every ${shown.every === 1 ? "" : `${ordinal(shown.every)} `}frame`;
      const count2 = countOf(shown);
      if (count2 > MAX_SHOWN)
        throw new TimeProblem(`that is ${count2} frames, and ${MAX_SHEETS} sheets have room for ${MAX_SHOWN}: take fewer with --every, --from or --to`);
      if (shown.row !== void 0) {
        const { columns } = rowsOf(shown, shown.row);
        if (columns > MAX_COLUMNS)
          throw new TimeProblem(`"--row ${row}" with ${taken} has ${columns} frames side by side, and there is room for ${MAX_COLUMNS}: write --every ${Math.ceil(shown.row / MAX_COLUMNS)}, or a shorter row`);
      }
      const sheets = await drawSheets(tc, video, shown, target, signal);
      out(`${taken}, ${shown.from} to ${shown.to}${row === void 0 ? "" : `, a row for each ${row}`}`);
      for (const path2 of sheets)
        out(path2);
      return 0;
    } catch (error) {
      if (!(error instanceof TimeProblem) && !signal.aborted)
        throw error;
      out(error instanceof TimeProblem ? error.message : "stopped: no sheet was written");
      return 2;
    }
  });
}
function rowIn(frames, written) {
  if (frames >= 2)
    return frames;
  throw new TimeProblem(`"--row ${written}" is ${frames} ${frames === 1 ? "frame" : "frames"}: a row has 2 or more`);
}
async function serve(args, flags, out, run2) {
  let port;
  if (flags.port !== void 0) {
    port = /^\d{1,5}$/.test(flags.port) ? Number(flags.port) : Number.NaN;
    if (!(port <= 65535))
      throw new UsageError(`"--port" takes a number from 0 to 65535, not "${flags.port}"`);
  }
  const editor = await openEditor(args[0], toolchain(flags), { port, watch: flags["no-watch"] !== true });
  try {
    out(`serving ${basename2(args[0])} at ${editor.url}`);
    if (!existsSync(join2(assetFolders().editorDir, "index.html")))
      out("the editor is not built: this address serves the project's state and media, and no page");
    await interruptible(run2.signal, aborted);
  } finally {
    await editor.close();
  }
  return 0;
}
var COMMANDS = {
  check: { options: ["fix", "json"], args: [1, 1], takes: "one file", run: check },
  fmt: { options: ["write", "check"], args: [1, 1], takes: "one file", run: fmt },
  explain: { options: [], args: [1, 3], takes: "a code, or a file with a time, an element or both", run: explain },
  compile: { options: ["out"], args: [1, 1], takes: "one file", run: compileFile },
  board: { options: ["out", "headed", "browser"], args: [1, 1], takes: "one file", run: board },
  frame: { options: ["out", "headed", "browser"], args: [2, 2], takes: "a file and a time", run: frame },
  render: { options: ["out", "from", "to", "draft", "headed", "allow-software", "browser", "raw"], args: [1, 1], takes: "one file", run: render },
  sheet: { options: ["every", "row", "from", "to", "at", "draft", "out"], args: [1, 1], takes: "one file", run: sheet },
  serve: { options: ["port", "no-watch"], args: [1, 1], takes: "one file", run: serve }
};
var takesValue = (name) => OPTIONS[name].type === "string";
function readArgs(argv) {
  const { tokens } = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: false, tokens: true });
  const args = [];
  const flags = {};
  const typed = /* @__PURE__ */ new Map();
  for (const token of tokens) {
    if (token.kind === "positional")
      args.push(token.value);
    if (token.kind !== "option")
      continue;
    if (!Object.hasOwn(OPTIONS, token.name))
      throw new UsageError(`unknown option "${token.rawName}"`);
    const name = token.name;
    typed.set(name, token.rawName);
    if (takesValue(name)) {
      if (typeof token.value !== "string" || !token.inlineValue && token.value.startsWith("-"))
        throw new UsageError(`"${token.rawName}" needs a value`);
      flags[name] = token.value;
    } else {
      if (token.value !== void 0)
        throw new UsageError(`"${token.rawName}" takes no value`);
      flags[name] = true;
    }
  }
  return { args, flags, typed };
}
async function dispatch(argv, out, run2) {
  const { args, flags, typed } = readArgs(argv);
  const name = args[0];
  if (flags.help || name === "help") {
    for (const line of USAGE)
      out(line);
    return 0;
  }
  if (name === void 0)
    throw new UsageError("");
  const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : void 0;
  if (command === void 0)
    throw new UsageError(`unknown command "${name}"`);
  for (const [option, raw] of typed) {
    if (option !== "data" && !command.options.includes(option))
      throw new UsageError(`"${raw}" is not an option of "vs ${name}"`);
  }
  const rest = args.slice(1);
  if (rest.length < command.args[0] || rest.length > command.args[1])
    throw new UsageError(`"vs ${name}" takes ${command.takes}`);
  return command.run(rest, flags, out, run2);
}
var EXITS = { X006: 1, X103: 1, X201: 3, X202: 3, X203: 3, X206: 1 };
function print(line) {
  process.stdout.write(`${line}
`);
}
async function main(argv, out = print, run2 = {}) {
  try {
    return await dispatch(argv, out, run2);
  } catch (error) {
    if (error instanceof UsageError) {
      if (error.message !== "")
        out(error.message);
      for (const line of USAGE)
        out(line);
      return 2;
    }
    out(error instanceof VsError ? error.message : `vs: ${error instanceof Error ? error.message : String(error)}`);
    return error instanceof VsError ? EXITS[error.code] ?? 2 : 2;
  }
}
function isProgram() {
  const script = process.argv[1];
  if (script === void 0)
    return false;
  try {
    const run2 = realpathSync.native(script);
    const self = realpathSync.native(fileURLToPath(import.meta.url));
    if (!/^(cli|vs)(\.[cm]?[jt]s)?$/.test(basename2(self)))
      return false;
    return process.platform === "win32" ? run2.toLowerCase() === self.toLowerCase() : run2 === self;
  } catch {
    return false;
  }
}
if (isProgram()) {
  prepareProgram();
  process.stdout.on("error", (error) => {
    if (error.code !== "EPIPE")
      throw error;
  });
  void main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
export {
  main
};
