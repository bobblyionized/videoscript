#!/usr/bin/env node
/**
 * The `vs` command: check, fmt, explain, compile, board, frame, render, sheet and serve.
 *
 * `main` takes the arguments and a function that receives each line of output,
 * and returns the exit code. It never ends the process and never prints any
 * other way, so a test (or another program) can call it and see everything it
 * did. The exit codes:
 *
 *   0  the command did what it was asked (`serve`: it ran until it was stopped)
 *   1  the `.vs` file needs work: it has errors, is not in canonical form, has
 *      no scenes where a video was asked for, or uses a picture that cannot be
 *      drawn
 *   2  the command could not be run, or not to its end: a wrong command line, a
 *      file that cannot be read or written, a toolchain that is not there, a
 *      render that was stopped, no video to take a sheet from
 *   3  there is no browser or no GPU to draw with (`board`, `frame`, `render`)
 *
 * Diagnostics are printed one to a line as `CODE file:line:col message`, where
 * `file` is the entry's own name without its folders.
 */
import { existsSync, realpathSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import {
  ALL_CODES, applyFixes, explainAt, explainCode, explainElement, format, formatDiagnostic, parse, unknownElement,
  type Diagnostic, type ProjectState, type Timeline,
} from "@videoscript/lang";
import { boardProject } from "./board.js";
import { TOOL_CODES } from "./codes.js";
import { exportFileName } from "./export.js";
import { BROWSERS, type BrowserName } from "./browser.js";
import { sameFile } from "./disk.js";
import { assetFolders } from "./folders.js";
import { renderProject, type RenderProgress } from "./render.js";
import { Session, unreadable } from "./session.js";
import { MAX_COLUMNS, MAX_SHEETS, MAX_SHOWN, countOf, drawFrame, drawSheets, lookAt, rowsOf, type Shown } from "./sheet.js";
import { refuseTheirs, writePictures } from "./sheets.js";
import { StillsPage } from "./stills.js";
import { prepareProgram } from "./program.js";
import { openEditor } from "./editors.js";
import { writeText } from "./textfile.js";
import { TimeProblem, frameAt, frameIn, framesOf, shownTime } from "./times.js";
import { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

type Out = (line: string) => void;

const USAGE: readonly string[] = [
  "usage: vs COMMAND [options]",
  "",
  "  vs check FILE [--fix] [--json]     list the problems of a file, one to a line; --fix applies the fixes they carry",
  "  vs fmt FILE [--write] [--check]    print the canonical form; --write rewrites the file, --check only says if it would",
  "  vs explain CODE                    what a diagnostic code means",
  "  vs explain FILE @TIME              what is on screen at a time (@1s, @45f, @hit, @two.start) and which line put it there;",
  "                                     the @ may be left out, and in PowerShell has to be, or be quoted",
  "  vs explain FILE \"#ID\" [@TIME]      one element over its life: when it is there, where on the frame, and what moves it; or only",
  "                                     at that time, with what it is in and what it holds. The shell wants the # in quotes",
  "  vs compile FILE [-o PATH]          the timeline as JSON, to PATH, which ends in .json, or to standard output",
  "  vs board FILE [-o DIR] [--headed] [--browser NAME]",
  "                                     draw the storyboard: the scenes as sketched panels with captions and arrows, on sheets",
  "                                     board-01.png, board-02.png, … in .videoscript/out beside the file, or in DIR, and print",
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
  "                                     sheets, -01, -02, …; their paths are the last lines printed. --row 1b begins a new row with",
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
  "exit codes: 0 done, 1 the file needs work, 2 the command could not be run, 3 no usable browser or GPU",
];

/** The options of every command; which command takes which is in `COMMANDS`. */
const OPTIONS = {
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
  help: { type: "boolean", short: "h" },
} as const;

type OptionName = keyof typeof OPTIONS;
type Flags = { [K in OptionName]?: (typeof OPTIONS)[K]["type"] extends "string" ? string : boolean };

interface Command {
  /** The options it takes, beside `--data` and `--help`. */
  options: readonly OptionName[];
  /** How many arguments it takes after its name, at least and at most. */
  args: readonly [number, number];
  /** Said when the number of arguments is wrong. */
  takes: string;
  run(args: string[], flags: Flags, out: Out, run: RunOptions): Promise<number>;
}

/** What the caller of `main` can say about a run, beside the command line. */
export interface RunOptions {
  /**
   * Ends a command that goes on for a while, in place of Ctrl+C: `serve`,
   * which then closes what it opened and resolves with 0, and those that draw,
   * which stop what they started and resolve with 2, since nothing came of it.
   */
  signal?: AbortSignal;
}

/** A command line that cannot be acted on. The message is printed above the usage text. */
class UsageError extends Error {}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

/** The toolchain of the data directory: `--data`, then what `resolveDataDir` finds without it. */
function toolchain(flags: Flags): Toolchain {
  return findToolchain(resolveDataDir(flags.data));
}

/** The text of a `.vs` file. `file` is shown in the error as it was given. */
async function readEntry(file: string): Promise<string> {
  try {
    return await readFile(resolve(file), "utf8");
  } catch (error) {
    throw unreadable(file, error);
  }
}

/** How many times a script is read again because it was saved while it was being rewritten, before that is given up. */
const REWRITE_TRIES = 5;

const neverStill = (shown: string): VsError => new VsError("X003", `cannot write "${shown}": it is being changed by another program all the time, and was left as it is`);

/** Prints a text one line at a time. The text's own line break at the end is not a line of its own. */
function printText(text: string, out: Out): void {
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  for (const line of lines) out(line);
}

/** What the piece does not keep of its own expectations (W501 to W506) comes last: it is about the whole, and is looked at when the rest is right. */
const judgedLast = (diagnostics: readonly Diagnostic[]): Diagnostic[] => {
  const judges = (d: Diagnostic): boolean => d.code.startsWith("W5");
  return [...diagnostics.filter((d) => !judges(d)), ...diagnostics.filter(judges)];
};

function printDiagnostics(diagnostics: readonly Diagnostic[], out: Out): void {
  for (const d of judgedLast(diagnostics)) out(formatDiagnostic(d));
}

const hasErrors = (diagnostics: readonly Diagnostic[]): boolean => diagnostics.some((d) => d.severity === "error");

/** Opens a script for a command that makes no video of it, and so need not know its frames by their hashes. */
const opened = (file: string, tc: Toolchain): Promise<Session> => Session.open(file, tc, { engine: ENGINE_VERSION }, { hashes: false });

// ---------------------------------------------------------------------------
// check
// ---------------------------------------------------------------------------

/** A fix can uncover another (two fixes that overlap are applied one at a time), so fixing is repeated, but not for ever. */
const FIX_PASSES = 10;

async function check(args: string[], flags: Flags, out: Out): Promise<number> {
  const session = await opened(args[0]!, toolchain(flags));
  let state: ProjectState = session.state();
  if (flags.fix) {
    let rewritten = false;
    let overtaken = 0;
    for (let pass = 0; pass < FIX_PASSES; ) {
      // The session's text is the text these diagnostics were made from, so the fixes land where they point.
      const text = session.text();
      // Those of an included file are for that file, which "vs check" can be given as well.
      const fixed = applyFixes(text, state.diagnostics.filter((d) => d.file === basename(session.entry)));
      if (fixed === text) break;
      if (await writeText(session.entry, args[0]!, fixed, text)) {
        rewritten = true;
        pass++;
      } else if (++overtaken === REWRITE_TRIES) throw neverStill(args[0]!);
      state = await session.refresh();
    }
    if (rewritten && !flags.json) out(`fixed ${basename(session.entry)}`);
  }
  if (flags.json) out(JSON.stringify(judgedLast(state.diagnostics)));
  else printDiagnostics(state.diagnostics, out);
  return hasErrors(state.diagnostics) ? 1 : 0;
}

// ---------------------------------------------------------------------------
// fmt
// ---------------------------------------------------------------------------

/** Formatting needs only the text: nothing is probed, so it works before the toolchain is set up. */
async function fmt(args: string[], flags: Flags, out: Out): Promise<number> {
  if (flags.check && flags.write) throw new UsageError('"--check" and "--write" cannot be used together');
  for (let tries = 0; tries < REWRITE_TRIES; tries++) {
    const code = await formatOnce(args[0]!, flags, out);
    if (code !== null) return code;
  }
  throw neverStill(args[0]!);
}

/** `null` when the file was saved between being read and being rewritten, and nothing has been done. */
async function formatOnce(file: string, flags: Flags, out: Out): Promise<number | null> {
  const name = basename(file);
  const text = await readEntry(file);
  // A file that cannot be read as a tree cannot be printed from one. It is left as it is.
  const errors = parse(text, name).diagnostics.filter((d) => d.severity === "error");
  if (errors.length > 0) {
    printDiagnostics(errors, out);
    return 1;
  }
  const formatted = format(text, name);
  if (flags.check) {
    if (formatted === text) return 0;
    out(`${name} is not in canonical form: "vs fmt --write" rewrites it`);
    return 1;
  }
  if (flags.write) {
    if (formatted === text) return 0;
    if (!(await writeText(resolve(file), file, formatted, text))) return null;
    out(`formatted ${name}`);
    return 0;
  }
  printText(formatted, out);
  return 0;
}

// ---------------------------------------------------------------------------
// explain
// ---------------------------------------------------------------------------

async function explain(args: string[], flags: Flags, out: Out): Promise<number> {
  if (args.length === 1) {
    const asked = args[0]!;
    const paragraph = explainCode(asked) ?? TOOL_CODES.get(asked.trim().toUpperCase());
    if (paragraph !== undefined) {
      out(paragraph);
      return 0;
    }
    // PowerShell drops an unquoted @1s before the program sees it, so this is what a time lost on the way looks like.
    if (/\.vs$/i.test(asked) || /[\\/]/.test(asked) || existsSync(asked)) {
      throw new UsageError('a file is explained at a time: vs explain FILE @TIME, as in @1s, @45f or @hit (PowerShell drops an unquoted @1s: write 1s or "@1s"); or by an element of it: vs explain FILE "#title", in quotes');
    }
    out(`unknown code "${asked}": the codes are ${[...ALL_CODES, ...TOOL_CODES.keys()].join(", ")}`);
    return 2;
  }

  const session = await opened(args[0]!, toolchain(flags));
  const { timeline, diagnostics } = session.state();
  if (timeline === null) {
    printDiagnostics(diagnostics, out);
    return 1;
  }
  const [, what, when] = args as [string, string, string?];
  const isElement = when !== undefined || what.startsWith("#");
  try {
    if (!isElement) printText(explainAt(timeline, frameAt(timeline, what)), out);
    else {
      const frame = when === undefined ? null : frameAt(timeline, when);
      const text = explainElement(timeline, what, frame);
      if (text === null) {
        out(unknownElement(timeline, what));
        return 2;
      }
      printText(text, out);
    }
  } catch (error) {
    if (!(error instanceof TimeProblem)) throw error;
    // A name without its # is a mark first, and then an element.
    const element = isElement ? null : explainElement(timeline, what);
    if (element === null) {
      out(error.message);
      return 2;
    }
    printText(element, out);
  }
  return 0;
}

// ---------------------------------------------------------------------------
// compile
// ---------------------------------------------------------------------------

/**
 * A value as JSON that is the same text for the same value, whatever order it
 * was built in: object keys sorted, two spaces of indentation, a list of plain
 * values on one line. Numbers are written exactly, so the text reads back as
 * the value it came from.
 */
function stableJson(value: unknown, indent = ""): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    if (value.every((v) => v === null || typeof v !== "object")) return `[${value.map((v) => stableJson(v)).join(", ")}]`;
    return `[\n${value.map((v) => inner + stableJson(v, inner)).join(",\n")}\n${indent}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).filter((key) => record[key] !== undefined).sort();
  if (keys.length === 0) return "{}";
  return `{\n${keys.map((key) => `${inner}${JSON.stringify(key)}: ${stableJson(record[key], inner)}`).join(",\n")}\n${indent}}`;
}

async function compileFile(args: string[], flags: Flags, out: Out): Promise<number> {
  // Asked for by name, so that a slip ("-o" and the script again) cannot replace what is not a timeline.
  if (flags.out !== undefined && extname(flags.out).toLowerCase() !== ".json") {
    throw new UsageError(`the timeline is written as JSON: "-o" takes a path that ends in .json, not "${flags.out}"`);
  }
  const session = await opened(args[0]!, toolchain(flags));
  const { timeline, diagnostics } = session.state();
  if (timeline === null) {
    printDiagnostics(diagnostics, out);
    return 1;
  }
  const json = stableJson(timeline);
  // To standard output goes the timeline and nothing else, so that it can be piped; "vs check" lists the warnings.
  if (flags.out === undefined) {
    printText(json, out);
    return 0;
  }
  printDiagnostics(diagnostics, out);
  for (const [i, path] of [session.entry, ...session.files()].entries()) {
    if (await sameFile(path, flags.out)) throw new VsError("X003", `cannot write "${flags.out}": it is ${i === 0 ? "the script itself" : "a file the script uses"}`);
  }
  await writeText(resolve(flags.out), flags.out, `${json}\n`);
  out(`wrote ${flags.out} (${timeline.duration} frames)`);
  return 0;
}

// ---------------------------------------------------------------------------
// board
// ---------------------------------------------------------------------------

/** The browser that was asked for, if one was. */
function browserOf(flags: Flags): BrowserName | undefined {
  if (flags.browser === undefined || (BROWSERS as readonly string[]).includes(flags.browser)) return flags.browser as BrowserName | undefined;
  throw new UsageError(`"--browser" takes ${BROWSERS.join(" or ")}, not "${flags.browser}"`);
}

function board(args: string[], flags: Flags, out: Out, run: RunOptions): Promise<number> {
  const browser = browserOf(flags);
  return interruptible(run.signal, async (signal) => {
    const session = await opened(args[0]!, toolchain(flags));
    const { timeline, diagnostics } = session.state();
    if (timeline === null) {
      printDiagnostics(diagnostics, out);
      return 1;
    }
    try {
      const paths = await boardProject(session, { outDir: flags.out, headed: flags.headed, browser, signal });
      // The paths and nothing else, so that they can be read by a program; "vs check" lists the warnings.
      for (const path of paths) out(path);
      if (paths.length === 0) out("no scenes: nothing to board");
      return 0;
    } catch (error) {
      if (!signal.aborted) throw error;
      out("stopped: no sheet was written");
      return 2;
    }
  });
}

// ---------------------------------------------------------------------------
// Being stopped
// ---------------------------------------------------------------------------

/** How a process is told to stop: Ctrl+C, a polite kill, and the terminal it runs in being closed. */
const INTERRUPTS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;

/**
 * Runs `work` with a signal that aborts when the command is to stop: with the
 * caller's own when there is one, else when the process is interrupted. That is
 * heard once: if closing down hangs, a second Ctrl+C ends the process the usual
 * way.
 */
async function interruptible<T>(given: AbortSignal | undefined, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (given !== undefined) return work(given);
  const stop = new AbortController();
  const deaf = () => {
    for (const name of INTERRUPTS) process.off(name, interrupted);
  };
  const interrupted = () => {
    deaf();
    stop.abort();
  };
  for (const name of INTERRUPTS) process.on(name, interrupted);
  try {
    return await work(stop.signal);
  } finally {
    deaf();
  }
}

// ---------------------------------------------------------------------------
// frame
// ---------------------------------------------------------------------------

/** A path for a picture that was asked for with -o, in full. `what` it is of is for the message: "a frame". */
function pictureAt(flags: Flags, what: string): string | undefined {
  if (flags.out === undefined) return undefined;
  if (extname(flags.out).toLowerCase() !== ".png") throw new UsageError(`${what} is a PNG: "-o" takes a path that ends in .png, not "${flags.out}"`);
  return resolve(flags.out);
}

function frame(args: string[], flags: Flags, out: Out, run: RunOptions): Promise<number> {
  const browser = browserOf(flags);
  const target = pictureAt(flags, "a frame");
  return interruptible(run.signal, async (signal) => {
    const session = await opened(args[0]!, toolchain(flags));
    const { timeline, diagnostics } = session.state();
    if (timeline === null) {
      printDiagnostics(diagnostics, out);
      return 1;
    }
    const last = timeline.duration - 1;
    if (last < 0) throw new VsError("X103", "nothing to draw: the piece has no scenes");
    const stills = new StillsPage(session, { headed: flags.headed, browser });
    try {
      const asked = frameAt(timeline, args[1]!);
      // The end of the piece is where nothing comes after its last frame.
      const wanted = asked === timeline.duration ? last : asked;
      if (wanted < 0 || wanted > last) throw new TimeProblem(`"${args[1]}" is frame ${asked}, and the piece has the frames 0 to ${last}`);
      const path = target ?? join(dirname(session.cacheDir), "out", `${exportFileName(timeline.name).replace(/\.mp4$/, "")}-frame-${wanted}.png`);
      await refuseTheirs(path, "vs frame");
      const [picture] = await stills.frames(timeline, [wanted], { signal });
      await writePictures([{ path, png: picture! }], "vs frame", { signal });
      out(`frame ${wanted} (${shownTime(timeline, wanted)})`);
      out(path);
      return 0;
    } catch (error) {
      if (!(error instanceof TimeProblem) && !signal.aborted) throw error;
      out(error instanceof TimeProblem ? error.message : "stopped: no picture was written");
      return 2;
    } finally {
      await stills.close();
    }
  });
}

// ---------------------------------------------------------------------------
// render
// ---------------------------------------------------------------------------

/** A line on how far the drawing is comes no more often than this, and at each tenth at the most. */
const TOLD_MS = 2000;

const count = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? "" : "s"}`;
const oneDecimal = (n: number): string => String(Number(n.toFixed(1)));

/** Says how a render is getting on, in lines that a program can skip and a person can read. */
function teller(out: Out): (progress: RenderProgress) => void {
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
        const now = Math.floor((progress.frames * 10) / progress.of);
        if (now <= tenth || now >= 10 || performance.now() - last < TOLD_MS) break;
        tenth = now;
        last = performance.now();
        out(`drawn ${progress.frames} of ${count(progress.of, "frame")}`);
        break;
      }
      case "fallback":
        out(`encoding with FFmpeg in place of the browser, as --raw does, for which every segment is drawn anew. The reason: ${progress.reason}`);
        break;
      case "joining":
        if (!drew) out(`nothing to draw: ${progress.total === 1 ? "the one segment is" : `all ${progress.total} segments are`} in the cache`);
        break;
    }
  };
}

function render(args: string[], flags: Flags, out: Out, run: RunOptions): Promise<number> {
  const browser = browserOf(flags);
  return interruptible(run.signal, async (signal) => {
    const began = performance.now();
    try {
      const session = await Session.open(args[0]!, toolchain(flags), { engine: ENGINE_VERSION });
      const { timeline, diagnostics } = session.state();
      // The warnings too, when it does compile: a picture that was not found is a crossed box in the video.
      printDiagnostics(diagnostics, out);
      if (timeline === null) return 1;
      const frameOf = (written: string | undefined): number | undefined => (written === undefined ? undefined : frameAt(timeline, written));
      const made = await renderProject(session, {
        out: flags.out, from: frameOf(flags.from), to: frameOf(flags.to), draft: flags.draft, headed: flags.headed, browser, allowSoftware: flags["allow-software"], mode: flags.raw ? "raw" : undefined, signal, onProgress: teller(out),
      });
      const by = made.rendered === 0 ? "" : `, encoded by ${made.encoder === null ? "the browser" : `FFmpeg (${made.encoder})`}`;
      const as = flags.draft ? ` as a draft of ${made.width}x${made.height}` : "";
      out(`rendered ${count(made.frames, "frame")} (${oneDecimal(made.seconds)} s)${as} in ${oneDecimal((performance.now() - began) / 1000)} s: ${count(made.rendered, "segment")} drawn, ${made.reused} reused${by}`);
      // Last and alone, so that a program finds it.
      out(made.output);
      return 0;
    } catch (error) {
      if (error instanceof TimeProblem) {
        out(error.message);
        return 2;
      }
      if (!signal.aborted) throw error;
      out("stopped: there is no new video; the segments that were done are kept, and the next render goes on from them");
      return 2;
    }
  });
}

// ---------------------------------------------------------------------------
// serve
// ---------------------------------------------------------------------------

/** Resolves when the signal aborts. */
function aborted(signal: AbortSignal): Promise<void> {
  return new Promise((done) => {
    if (signal.aborted) done();
    else signal.addEventListener("abort", () => done(), { once: true });
  });
}

/** The video of a `.vs` file, or its draft: the one a render without -o makes. Says so when it is older than what it is made of. */
async function videoOf(session: Session, timeline: Timeline, draft: boolean, out: Out): Promise<string> {
  const path = join(dirname(session.cacheDir), "out", exportFileName(timeline.name, draft ? "-draft" : ""));
  const render = `"vs render${draft ? " --draft" : ""}"`;
  const made = await stat(path).catch(() => null);
  if (made === null) throw new VsError("X301", `no video to take frames from: "${basename(session.entry)}" has not been rendered to .videoscript/out/${basename(path)}: run ${render} first, or name the .mp4`);
  const isNewer = async (file: string): Promise<boolean> => ((await stat(file).catch(() => null))?.mtimeMs ?? 0) > made.mtimeMs;
  let newer = (await isNewer(session.entry)) ? "the script" : undefined;
  // What it is made of: the files of parts that it includes, and its pictures, drawings, fonts and music.
  for (const file of session.files()) if (newer === undefined && (await isNewer(file))) newer = relative(dirname(session.entry), file).replaceAll("\\", "/");
  if (newer !== undefined) out(`the video is older than ${newer}: ${render} makes it anew`);
  return path;
}

const ordinal = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** About how many frames a sheet shows when nobody says how many. */
const USUAL_TILES = 40;

/** And about how many of them side by side, in a row that stands for a length of time. */
const USUAL_COLUMNS = 12;

async function sheet(args: string[], flags: Flags, out: Out, run: RunOptions): Promise<number> {
  const { every, row, from, to, at } = flags;
  if (at !== undefined && (every ?? row ?? from ?? to) !== undefined) throw new UsageError('"--at" is one frame: it cannot be used with "--every", "--row", "--from" or "--to"');
  if (every !== undefined && !/^0*[1-9]\d{0,8}$/.test(every)) throw new UsageError(`"--every" takes a whole number from 1, not "${every}"`);
  const target = pictureAt(flags, "a sheet");
  const file = args[0]!;
  const isVideo = extname(file).toLowerCase() === ".mp4";
  if (isVideo && flags.draft === true) throw new UsageError(`"--draft" is of a .vs file: "${basename(file)}" is a video already`);
  const tc = toolchain(flags);

  return interruptible(run.signal, async (signal) => {
    let path = resolve(file);
    let timeline: Timeline | null = null;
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
    /** The end of the video counts as its last frame, as the end of a piece is where nothing comes after it. */
    const frameOf = (written: string): number => {
      const frame = timeline === null ? frameIn(video, written) : frameAt(timeline, written);
      if (frame === video.frames) return last;
      if (frame < 0 || frame > last) throw new TimeProblem(`"${written}" is frame ${frame}, and the video has the frames 0 to ${last}`);
      return frame;
    };

    try {
      if (at !== undefined) {
        const frame = frameOf(at);
        const picture = await drawFrame(tc, video, frame, target, signal);
        out(`frame ${frame}`);
        out(picture);
        return 0;
      }
      const shown: Shown = { from: from === undefined ? 0 : frameOf(from), to: to === undefined ? last : frameOf(to), every: 1 };
      if (shown.to < shown.from) throw new TimeProblem(`"--from" is frame ${shown.from} and "--to" frame ${shown.to}: the part has to begin before it ends`);
      if (row !== undefined) shown.row = rowIn(framesOf(timeline ?? { fps: video.fps }, row), row);
      shown.every = every !== undefined ? Number(every) : shown.row === undefined ? Math.ceil((shown.to - shown.from + 1) / USUAL_TILES) : Math.ceil(shown.row / USUAL_COLUMNS);
      const taken = `every ${shown.every === 1 ? "" : `${ordinal(shown.every)} `}frame`;
      const count = countOf(shown);
      if (count > MAX_SHOWN) throw new TimeProblem(`that is ${count} frames, and ${MAX_SHEETS} sheets have room for ${MAX_SHOWN}: take fewer with --every, --from or --to`);
      if (shown.row !== undefined) {
        const { columns } = rowsOf(shown, shown.row);
        if (columns > MAX_COLUMNS) throw new TimeProblem(`"--row ${row}" with ${taken} has ${columns} frames side by side, and there is room for ${MAX_COLUMNS}: write --every ${Math.ceil(shown.row / MAX_COLUMNS)}, or a shorter row`);
      }
      const sheets = await drawSheets(tc, video, shown, target, signal);
      out(`${taken}, ${shown.from} to ${shown.to}${row === undefined ? "" : `, a row for each ${row}`}`);
      for (const path of sheets) out(path);
      return 0;
    } catch (error) {
      if (!(error instanceof TimeProblem) && !signal.aborted) throw error;
      out(error instanceof TimeProblem ? error.message : "stopped: no sheet was written");
      return 2;
    }
  });
}

/** The length of a row in frames, when it is one that rows can have. */
function rowIn(frames: number, written: string): number {
  if (frames >= 2) return frames;
  throw new TimeProblem(`"--row ${written}" is ${frames} ${frames === 1 ? "frame" : "frames"}: a row has 2 or more`);
}

async function serve(args: string[], flags: Flags, out: Out, run: RunOptions): Promise<number> {
  let port: number | undefined;
  if (flags.port !== undefined) {
    port = /^\d{1,5}$/.test(flags.port) ? Number(flags.port) : Number.NaN;
    if (!(port <= 65535)) throw new UsageError(`"--port" takes a number from 0 to 65535, not "${flags.port}"`);
  }
  const editor = await openEditor(args[0]!, toolchain(flags), { port, watch: flags["no-watch"] !== true });
  try {
    out(`serving ${basename(args[0]!)} at ${editor.url}`);
    if (!existsSync(join(assetFolders().editorDir, "index.html"))) out("the editor is not built: this address serves the project's state and media, and no page");
    await interruptible(run.signal, aborted);
  } finally {
    await editor.close();
  }
  return 0;
}

// ---------------------------------------------------------------------------
// The command line
// ---------------------------------------------------------------------------

const COMMANDS: Readonly<Record<string, Command>> = {
  check: { options: ["fix", "json"], args: [1, 1], takes: "one file", run: check },
  fmt: { options: ["write", "check"], args: [1, 1], takes: "one file", run: fmt },
  explain: { options: [], args: [1, 3], takes: "a code, or a file with a time, an element or both", run: explain },
  compile: { options: ["out"], args: [1, 1], takes: "one file", run: compileFile },
  board: { options: ["out", "headed", "browser"], args: [1, 1], takes: "one file", run: board },
  frame: { options: ["out", "headed", "browser"], args: [2, 2], takes: "a file and a time", run: frame },
  render: { options: ["out", "from", "to", "draft", "headed", "allow-software", "browser", "raw"], args: [1, 1], takes: "one file", run: render },
  sheet: { options: ["every", "row", "from", "to", "at", "draft", "out"], args: [1, 1], takes: "one file", run: sheet },
  serve: { options: ["port", "no-watch"], args: [1, 1], takes: "one file", run: serve },
};

/** What the user typed, sorted into arguments and options. An option is kept as it was typed, for messages. */
type ValueOption = { [K in OptionName]: (typeof OPTIONS)[K]["type"] extends "string" ? K : never }[OptionName];
const takesValue = (name: OptionName): name is ValueOption => OPTIONS[name].type === "string";

function readArgs(argv: string[]): { args: string[]; flags: Flags; typed: Map<OptionName, string> } {
  const { tokens } = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: false, tokens: true });
  const args: string[] = [];
  const flags: Flags = {};
  const typed = new Map<OptionName, string>();
  for (const token of tokens) {
    if (token.kind === "positional") args.push(token.value);
    if (token.kind !== "option") continue;
    if (!Object.hasOwn(OPTIONS, token.name)) throw new UsageError(`unknown option "${token.rawName}"`);
    const name = token.name as OptionName;
    typed.set(name, token.rawName);
    if (takesValue(name)) {
      // "--data --fix" is a value that was left out, not a directory called "--fix"; "--data=-x" says otherwise.
      if (typeof token.value !== "string" || (!token.inlineValue && token.value.startsWith("-"))) throw new UsageError(`"${token.rawName}" needs a value`);
      flags[name] = token.value;
    } else {
      if (token.value !== undefined) throw new UsageError(`"${token.rawName}" takes no value`);
      flags[name] = true;
    }
  }
  return { args, flags, typed };
}

async function dispatch(argv: string[], out: Out, run: RunOptions): Promise<number> {
  const { args, flags, typed } = readArgs(argv);
  const name = args[0];
  if (flags.help || name === "help") {
    for (const line of USAGE) out(line);
    return 0;
  }
  if (name === undefined) throw new UsageError("");
  const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
  if (command === undefined) throw new UsageError(`unknown command "${name}"`);
  for (const [option, raw] of typed) {
    if (option !== "data" && !command.options.includes(option)) throw new UsageError(`"${raw}" is not an option of "vs ${name}"`);
  }
  const rest = args.slice(1);
  if (rest.length < command.args[0] || rest.length > command.args[1]) throw new UsageError(`"vs ${name}" takes ${command.takes}`);
  return command.run(rest, flags, out, run);
}

/** The exit codes of failures that are not "the command could not be run", by their code. */
const EXITS: Readonly<Record<string, number>> = { X006: 1, X103: 1, X201: 3, X202: 3, X203: 3, X206: 1 };

/** Prints to standard output. */
function print(line: string): void {
  process.stdout.write(`${line}\n`);
}

/**
 * Runs one command. `argv` is what follows the program's name; `out` receives
 * each line of output and defaults to standard output. Resolves with the exit
 * code and never rejects: every failure is a line of output and a code.
 *
 * `vs serve` resolves only once it has been stopped: by `run.signal`, or by
 * Ctrl+C when there is none.
 */
export async function main(argv: string[], out: Out = print, run: RunOptions = {}): Promise<number> {
  try {
    return await dispatch(argv, out, run);
  } catch (error) {
    if (error instanceof UsageError) {
      if (error.message !== "") out(error.message);
      for (const line of USAGE) out(line);
      return 2;
    }
    // A failure the user can act on says so itself, code first. Anything else is a fault in this program.
    out(error instanceof VsError ? error.message : `vs: ${error instanceof Error ? error.message : String(error)}`);
    return error instanceof VsError ? (EXITS[error.code] ?? 2) : 2;
  }
}

/**
 * True when this file is the program being run, not a module someone imported.
 *
 * The file that was run has to be this one, and has to be called `cli` (as it
 * is in this package) or `vs` (as it is when bundled into one file). The name
 * matters for the second case: bundled into some other program, this module
 * and that program are the same file, and the program must not find itself
 * running `vs` with its own arguments.
 */
function isProgram(): boolean {
  const script = process.argv[1];
  if (script === undefined) return false;
  try {
    const run = realpathSync.native(script);
    const self = realpathSync.native(fileURLToPath(import.meta.url));
    if (!/^(cli|vs)(\.[cm]?[jt]s)?$/.test(basename(self))) return false;
    return process.platform === "win32" ? run.toLowerCase() === self.toLowerCase() : run === self;
  } catch {
    return false;
  }
}

if (isProgram()) {
  prepareProgram();
  // A reader that has seen enough ("vs compile f | head") closes the pipe. That is not a failure to report.
  process.stdout.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code !== "EPIPE") throw error;
  });
  // The exit code is set, not forced, so that output still on its way to a pipe is not cut off.
  void main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
