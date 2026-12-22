#!/usr/bin/env node
/**
 * The `vs` command: check, fmt, explain, compile, board, render, sheet and serve.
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
 *   3  there is no browser or no GPU to draw with (`board`, `render`)
 *
 * Diagnostics are printed one to a line as `CODE file:line:col message`, where
 * `file` is the entry's own name without its folders.
 */
import { constants, existsSync, realpathSync } from "node:fs";
import { access, chmod, mkdir, readFile, realpath, rename, stat } from "node:fs/promises";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import {
  ALL_CODES, applyFixes, explainAt, explainCode, format, formatDiagnostic, nearest, parse, videoSize,
  type Diagnostic, type ProjectState, type Timeline,
} from "@videoscript/lang";
import { boardProject } from "./board.js";
import { exportFileName } from "./export.js";
import { BROWSERS, type BrowserName } from "./browser.js";
import { discard, patiently, sameFile, temporaryIn, writeThrough } from "./disk.js";
import { assetFolders } from "./folders.js";
import { startServer } from "./server.js";
import { renderProject, type RenderProgress } from "./render.js";
import { Session, fileProblem, unreadable } from "./session.js";
import { MAX_SHEETS, MAX_SHOWN, countOf, drawFrame, drawSheets, lookAt, type Video } from "./sheet.js";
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
  "  vs compile FILE [-o PATH]          the timeline as JSON, to PATH, which ends in .json, or to standard output",
  "  vs board FILE [-o DIR] [--headed] [--browser NAME]",
  "                                     draw the storyboard: the scenes as sketched panels with captions and arrows, on sheets",
  "                                     board-01.png, board-02.png, … in .videoscript/out beside the file, or in DIR, and print",
  "                                     their paths; NAME is msedge (the default) or chrome, and --headed shows its window",
  "  vs render FILE [-o OUT] [--from TIME] [--to TIME] [--draft] [--headed] [--allow-software] [--browser NAME] [--raw]",
  "                                     make the video: an MP4 with the music, in .videoscript/out beside the file, or at OUT, a",
  "                                     path that ends in .mp4; its path is the last line printed. What an earlier render or the",
  "                                     editor has drawn is used again. --from and --to make only what is between two times, with",
  "                                     its frames in the name; --draft makes it half as wide and high, in less time, as",
  "                                     NAME-draft.mp4. A CPU instead of a GPU is refused unless --allow-software; --raw has FFmpeg",
  "                                     encode in place of the browser; Ctrl+C stops it",
  "  vs sheet FILE [--every N] [--from TIME] [--to TIME] [--at TIME] [-o PNG]",
  "                                     look at a video: FILE is an .mp4, or a .vs file whose video was rendered to its usual",
  "                                     place. About 40 frames spread over all of it, each with its number, on one picture:",
  "                                     NAME-sheet.png in .videoscript/out beside the file, or PNG. --every N takes every Nth",
  "                                     frame, --from and --to a part, --at one frame at full size. More than 60 frames go on more",
  "                                     sheets, -01, -02, …; their paths are the last lines printed. A TIME is written as for",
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
   * which then closes what it opened and resolves with 0, and `render`, which
   * stops what it started and resolves with 2, since there is no video.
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

/**
 * Writes a file, making the folders it needs. `shown` is the path as the user
 * knows it. The text is written under a temporary name first, so whoever reads
 * the file meanwhile, and whatever goes wrong, finds all of the old or all of
 * the new one.
 *
 * With `expected`, the file is replaced only if that is what it still holds
 * when the new text is ready; false when it is not, and then nothing has been
 * done. Someone may be at work on a script while a command rewrites it.
 */
async function writeText(path: string, shown: string, text: string, expected?: string): Promise<boolean> {
  let temporary: string | null = null;
  try {
    await mkdir(dirname(path), { recursive: true });
    // Where the path goes through a link, the file it leads to: a rename would put the new file in the link's place.
    const file = await realpath(path).catch(() => path);
    const there = await stat(file).catch(() => null);
    const unchanged = async () => expected === undefined || (await readFile(file, "utf8")) === expected;
    if (!(await unchanged())) return false;
    // A rename does not ask whether the file it replaces may be written.
    if (there !== null) await access(file, constants.W_OK);
    temporary = temporaryIn(dirname(file));
    await writeThrough(temporary, Buffer.from(text, "utf8"));
    if (there !== null) await chmod(temporary, there.mode);
    let done = false;
    await patiently(async () => {
      done = await unchanged();
      if (done) await rename(temporary!, file);
    });
    return done;
  } catch (error) {
    throw new VsError("X003", `cannot write "${shown}": ${fileProblem(error)}`);
  } finally {
    if (temporary !== null) await discard(temporary);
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

function printDiagnostics(diagnostics: readonly Diagnostic[], out: Out): void {
  for (const d of diagnostics) out(formatDiagnostic(d));
}

const hasErrors = (diagnostics: readonly Diagnostic[]): boolean => diagnostics.some((d) => d.severity === "error");

// ---------------------------------------------------------------------------
// check
// ---------------------------------------------------------------------------

/** A fix can uncover another (two fixes that overlap are applied one at a time), so fixing is repeated, but not for ever. */
const FIX_PASSES = 10;

async function check(args: string[], flags: Flags, out: Out): Promise<number> {
  const session = await Session.open(args[0]!, toolchain(flags));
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
  if (flags.json) out(JSON.stringify(state.diagnostics));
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

/** The codes this package reports itself. The language package explains its own. */
const TOOL_CODES: ReadonlyMap<string, string> = new Map([
  [
    "X001",
    'X001 toolchain missing. The command needs FFmpeg and ffprobe, which are not part of the package: the setup script installs them into the data directory and describes them in toolchain.json there. The code is given when no data directory is named, when that file is missing or cannot be trusted, when it names a program that is no longer there, and when ffprobe cannot be started. "vs board" also needs playwright-core, which drives the browser and is installed the same way. The data directory is the one given with --data, else the one in the VIDEOSCRIPT_DATA variable, else the one in CLAUDE_PLUGIN_DATA, else, in a checkout of the repository, .vsdata there. The working directory is never looked in, and a program that toolchain.json names outside the data directory is not run. Run the setup command the message gives, or point --data at a directory that has been set up.',
  ],
  [
    "X002",
    "X002 file cannot be read. The .vs file named on the command line does not exist, is a folder, or cannot be opened. A path that is not written in full is taken from the working directory. Check the spelling of the path and where the command is run from.",
  ],
  [
    "X003",
    'X003 file cannot be written. The file "vs check --fix" or "vs fmt --write" was to rewrite, the output of "vs compile -o", a sheet of "vs board" or "vs sheet" or the video of "vs render" cannot be written: the file is read-only or in use (a video that is open in a player is), the folder cannot be created, a file is where a folder would have to be, or the name of a video does not end in .mp4. It is also refused when something would be lost by it: when the output is the script or a file the script uses, when a sheet would replace a picture that this tool did not make, and when a script that was to be rewritten is being changed by another program all the time. Free the file or choose another path. A video that was drawn and could not be written is not lost: its parts are kept, and the next render only joins them.',
  ],
  [
    "X004",
    'X004 the server cannot listen. "vs serve" listens on 127.0.0.1 only, on port 4717 or the one given with --port; when that port is taken it tries the next, up to twenty in all. The code is given when every one of them is taken or set aside by the system, when the number is not a port, and when the system refuses for a reason of its own, which the message then gives. Stop the program that holds the port, or give another with --port; --port 0 takes any free port.',
  ],
  [
    "X005",
    'X005 the project could not be read again. A running server looked at the project after a change on disk and failed, for a reason that is a fault in the program and not in the file. It appears in the editor\'s list of problems, at the top of the file since it has no place in the text; what is shown is the project as it was before the change. Saving the file again makes the server look again. If the code comes back, run "vs check" on the file in a terminal: it reads the project the same way and prints the failure itself.',
  ],
  [
    "X006",
    'X006 the file has errors. What was asked for is made from what the file compiles to, and the file does not compile. The message has the first problem; "vs check" lists them all, and "vs check --fix" applies the fixes they carry. On the command line the problems are printed themselves, as "vs check" prints them.',
  ],
  [
    "X007",
    "X007 the fonts are missing. The four fonts that come with Videoscript are files beside the command, and one of them is not there or cannot be read. They are opened for every script with a text in it, whatever font that text has. The message has the folder where they were looked for. Nothing is wrong with the script: put the files back by installing the plugin again, or in the repository by checking out packages/engine/assets/fonts.",
  ],
  [
    "X101",
    "X101 segments missing. A video is exported in pieces of two seconds, which are drawn and encoded one by one, kept in .videoscript/cache/segments, and joined at the end. The code is given when the pieces are to be joined and some are not there: not all of them were drawn, the cache was emptied meanwhile, or files in it turned out to be damaged or to come from another encoder than the newest, and were deleted because they cannot be joined. Export again: only the missing pieces are drawn.",
  ],
  [
    "X102",
    "X102 invalid segment. An encoded piece of the video was handed in and is not what it should be: it was cut short on the way, it is not H.264 with 8-bit 4:2:0 colour, its frame size, frame rate or number of frames is not the project's, or no export that is under way is waiting for it. Nothing of it is kept. Export again; if the code comes back with the same reason, the encoder of this browser or graphics driver is at fault, and another browser may do better.",
  ],
  [
    "X103",
    "X103 nothing to export. The file has never compiled since it was opened, or it has no scenes and so no length: \"vs check\" lists what is wrong. The code is also given when an export is to be finished that the server does not know, because it was started again since the export began, or because many others were begun after it. Export again: the pieces that were already drawn are kept and used.",
  ],
  [
    "X104",
    'X104 nothing to render. The part of the piece that was asked for has no frame in it: it ends where it begins or before, or it reaches out of the piece. With "vs render", --from is the time of its first frame and --to the time where it stops, so the frame at that time is not in it any more: --from 1s --to 2s is one second long. Without --from it begins with the piece, without --to it ends with it. The message has the frames that were asked for and those the piece has; a scene is written as --from NAME.start --to NAME.end.',
  ],
  [
    "X201",
    'X201 no GPU to render with. Every frame is drawn with WebGL2 in a browser. The browser that was started draws with the CPU, because it finds no graphics driver it can use, and that takes many times as long as a GPU; or it has no WebGL2 at all. Nothing has been drawn. Update the graphics driver, see that the browser may use the GPU (in a remote session or a virtual machine there is often none), or try the other browser with --browser. "vs render --allow-software" renders with the CPU all the same, and the picture is as good; "vs board" does so without being asked, since a storyboard is a few pictures.',
  ],
  [
    "X202",
    'X202 browser not found. The pictures are drawn by a browser that is installed on the machine, started without a window and with a profile of its own: Microsoft Edge, unless --browser names another. The code is given when that browser is not installed where Windows installs it. Use the other one with --browser chrome or --browser msedge, or install it.',
  ],
  [
    "X203",
    "X203 the browser failed. It is installed, and it could not be started, could not open the page that draws, or stopped before the page was done: it was closed or killed, it crashed, or the graphics driver took it down. Run the command again. If the code comes back, try the other browser with --browser, or --headed, which shows the window, to see what happens in it.",
  ],
  [
    "X204",
    'X204 the page that draws failed. The browser runs and the page in it did not do its work: it said what went wrong, and the message has its words; or it had not finished after a time that is ample even on a machine without a graphics card; or the page was never built, which "npm run build" does in the repository. What an earlier run has made is left as it was. If it took too long, close other programs that use the graphics card and run the command again. If it was the browser\'s video encoder, "vs render --raw" does without it.',
  ],
  [
    "X205",
    "X205 FFmpeg could not encode. With --raw, or when the browser's own encoder is of no use, the frames of a video are encoded by FFmpeg, two seconds at a time. It ended before a part was done; the message has the frames of that part and the last thing FFmpeg said. The parts before it are kept. Render again; if the code comes back, the disk may be full, or the FFmpeg in the data directory damaged, which the setup script puts right.",
  ],
  [
    "X206",
    "X206 the piece cannot be rendered. Something in it cannot be drawn into a video, however often it is tried: a picture that is damaged or of a kind the browser cannot decode, which shows only when it is decoded and not when the file is checked, or a frame larger than this graphics card can draw. The message names it. Change it in the project and render again; the parts that were already drawn are kept.",
  ],
  [
    "X301",
    'X301 no video to take frames from. "vs sheet" shows the frames of a finished video. Given a .vs file it uses the one that "vs render" and the editor write to .videoscript/out beside it, named after the project: render the piece first, or name the .mp4 if it was rendered to another place with -o. The code is also given when the file is no video, when it has sound and no picture, and when FFmpeg cannot read it to its end, which is what a damaged file or a copy that was cut short looks like.',
  ],
]);

/** A number as the language writes one. */
const NUMBER = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
const NAME = "[A-Za-z_][A-Za-z0-9_]*";
/**
 * A time, as the language writes one at the top level: a musical position, a
 * number with a unit, or a name (a mark, `end`, or `SCENE.start` and
 * `SCENE.end`), then perhaps a duration added or taken away.
 * Groups: 1 bar, 2 beat, 3 sixteenth; 4 number, 5 unit; 6 name, 7 edge; 8 sign, 9 number, 10 unit.
 */
const TIME = new RegExp(`^(?:(\\d+):(\\d+)(?:\\.(\\d+))?|([+-]?${NUMBER})([A-Za-z%]*)|(${NAME})(?:\\.(${NAME}))?)(?:([+-])(${NUMBER})([A-Za-z%]*))?$`);

const BEATS_PER_BAR = 4;
const SIXTEENTHS_PER_BEAT = 4;

/** A problem with a time, in words. */
class TimeProblem extends Error {}

/** Removes the noise binary arithmetic leaves behind, as the compiler does: `0.1s` at 30 fps is frame 3, not 3.0000000000000004. */
function tidy(n: number): number {
  const scaled = n * 1e6;
  return Number.isFinite(scaled) ? Math.round(scaled) / 1e6 : n;
}

/**
 * The frame on screen at a time given on the command line. The time means what
 * it would mean at the top level of the script: a bare time counts from the
 * start of the piece, a length in beats does not count the tempo's offset and
 * a musical position does. The `@` in front may be left out.
 *
 * @throws TimeProblem when the text is not a time, or names what the timeline does not have.
 */
function frameAt(tl: Timeline, written: string): number {
  const text = written.replace(/\s+/g, "").replace(/^@/, "");
  const shown = `"${written}"`;
  const m = TIME.exec(text);
  if (m === null) throw new TimeProblem(`${shown} is not a time: write @1.5s, @45f, @2b, @17:3, a mark, @SCENE.start or @SCENE.end, with +DUR or -DUR after it if need be`);

  /** A length of time in frames. `lead` is what stands before the number: the "@", or the sign of an amount added or taken away. */
  const length = (digits: string, unit: string, lead: string): number => {
    const part = `"${lead}${digits}${unit}"`;
    const value = Number(digits);
    switch (unit) {
      case "s":
        return value * tl.fps;
      case "ms":
        return (value * tl.fps) / 1000;
      case "f":
        return value;
      case "b":
      case "bar":
        if (tl.tempo === null) throw new TimeProblem(`${shown} is in beats, and the file has no tempo line`);
        return ((unit === "bar" ? value * BEATS_PER_BAR : value) * 60 * tl.fps) / tl.tempo.bpm;
      case "":
        if (value === 0) return 0;
        throw new TimeProblem(`${part} needs a unit: write ${lead}${digits}f for frames or ${lead}${digits}s for seconds`);
      case "%":
      case "px":
      case "deg":
      case "db":
        throw new TimeProblem(`${part} is not a time: a time is written in s, ms, f, b or bar`);
      default:
        throw new TimeProblem(`unknown unit "${unit}" (the units of time are s ms f b bar)`);
    }
  };

  let at: number;
  if (m[1] !== undefined) {
    const bar = Number(m[1]);
    const beat = Number(m[2]);
    const sixteenth = m[3] === undefined ? 1 : Number(m[3]);
    if (!(bar >= 1) || !(beat >= 1 && beat <= BEATS_PER_BAR) || !(sixteenth >= 1 && sixteenth <= SIXTEENTHS_PER_BEAT)) {
      throw new TimeProblem(`${shown} is not a position: bars, beats and sixteenths count from 1, with four beats to a bar and four sixteenths to a beat`);
    }
    if (tl.tempo === null) throw new TimeProblem(`${shown} is a musical position, and the file has no tempo line`);
    const beats = (bar - 1) * BEATS_PER_BAR + (beat - 1) + (sixteenth - 1) / SIXTEENTHS_PER_BEAT;
    at = tl.tempo.offset * tl.fps + (beats * 60 * tl.fps) / tl.tempo.bpm;
  } else if (m[4] !== undefined) {
    at = length(m[4], m[5] ?? "", "@");
  } else {
    const name = m[6]!;
    const edge = m[7];
    const scenes = tl.scenes.map((s) => s.name);
    const scene = tl.scenes.find((s) => s.name === name);
    if (edge !== undefined) {
      if (edge !== "start" && edge !== "end") throw new TimeProblem(`"${name}.${edge}" is not a time: an edge of a scene is written SCENE.start or SCENE.end`);
      if (scene === undefined) {
        if (name === "scene") throw new TimeProblem(`"scene" means the enclosing scene, and a time on the command line is in none: name the scene, as in @${scenes[0] ?? "NAME"}.${edge}`);
        const near = nearest(name, scenes);
        const known = scenes.length === 0 ? "the file has no scenes" : `the scenes are ${scenes.join(", ")}`;
        throw new TimeProblem(`unknown scene "${name}"${near === undefined ? "" : ` → did you mean "${near}.${edge}"?`}: ${known}`);
      }
      at = edge === "start" ? scene.start : scene.end;
    } else if (name === "end") at = tl.duration;
    else if (Object.hasOwn(tl.marks, name)) at = tl.marks[name]!;
    else if (scene !== undefined) throw new TimeProblem(`"${name}" is a scene: write @${name}.start or @${name}.end`);
    else {
      const marks = Object.keys(tl.marks);
      const near = nearest(name, marks);
      const known = marks.length === 0 ? "the file has no marks" : `the marks are ${marks.join(", ")}`;
      throw new TimeProblem(`unknown mark "${name}"${near === undefined ? "" : ` → did you mean "${near}"?`}: ${known}`);
    }
  }
  if (m[8] !== undefined) {
    const moved = length(m[9]!, m[10] ?? "", m[8]);
    at += m[8] === "-" ? -moved : moved;
  }
  // A time between two frames is in the earlier one: that is the frame on screen.
  return Math.floor(tidy(at));
}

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
      throw new UsageError('a file is explained at a time: vs explain FILE @TIME, as in @1s, @45f or @hit (PowerShell drops an unquoted @1s: write 1s or "@1s")');
    }
    out(`unknown code "${asked}": the codes are ${[...ALL_CODES, ...TOOL_CODES.keys()].join(", ")}`);
    return 2;
  }

  const session = await Session.open(args[0]!, toolchain(flags));
  const { timeline, diagnostics } = session.state();
  if (timeline === null) {
    printDiagnostics(diagnostics, out);
    return 1;
  }
  let frame: number;
  try {
    frame = frameAt(timeline, args[1]!);
  } catch (error) {
    if (!(error instanceof TimeProblem)) throw error;
    out(error.message);
    return 2;
  }
  printText(explainAt(timeline, frame), out);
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
  const session = await Session.open(args[0]!, toolchain(flags));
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

async function board(args: string[], flags: Flags, out: Out): Promise<number> {
  const browser = browserOf(flags);
  const session = await Session.open(args[0]!, toolchain(flags), { engine: ENGINE_VERSION });
  const { timeline, diagnostics } = session.state();
  if (timeline === null) {
    printDiagnostics(diagnostics, out);
    return 1;
  }
  const paths = await boardProject(session, { outDir: flags.out, headed: flags.headed, browser });
  // The paths and nothing else, so that they can be read by a program; "vs check" lists the warnings.
  for (const path of paths) out(path);
  if (paths.length === 0) out("no scenes: nothing to board");
  return 0;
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
      const size = videoSize(timeline, 0.5);
      const as = flags.draft ? ` as a draft of ${size.width}x${size.height}` : "";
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

/** A time in a video that has no script: frames, seconds or milliseconds from its start. */
const VIDEO_TIME = new RegExp(`^@?(${NUMBER})(f|s|ms)$`);

/** The frame on screen at a time of a video. */
function frameIn(video: Video, written: string): number {
  const m = VIDEO_TIME.exec(written.replace(/\s+/g, ""));
  if (m === null) throw new TimeProblem(`"${written}" is not a time of a video: write 12f or 1.5s (the marks, scenes and beats of a piece are in its .vs file: name that)`);
  const value = Number(m[1]);
  return Math.floor(tidy(m[2] === "f" ? value : (value * video.fps) / (m[2] === "s" ? 1 : 1000)));
}

/** The video of a `.vs` file: the one a render without -o makes. Says so when it is older than what it is made of. */
async function videoOf(session: Session, timeline: Timeline, out: Out): Promise<string> {
  const path = join(dirname(session.cacheDir), "out", exportFileName(timeline.name));
  const made = await stat(path).catch(() => null);
  if (made === null) throw new VsError("X301", `no video to take frames from: "${basename(session.entry)}" has not been rendered to .videoscript/out/${basename(path)}: run "vs render" first, or name the .mp4`);
  const script = await stat(session.entry).catch(() => null);
  const newer = script !== null && script.mtimeMs > made.mtimeMs
    ? "the script"
    : Object.entries(timeline.sources).find(([id]) => (session.sourceFile(id)?.mtimeMs ?? 0) > made.mtimeMs)?.[1].path;
  if (newer !== undefined) out(`the video is older than ${newer}: "vs render" makes it anew`);
  return path;
}

const ordinal = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** About how many frames a sheet shows when nobody says how many. */
const USUAL_TILES = 40;

async function sheet(args: string[], flags: Flags, out: Out, run: RunOptions): Promise<number> {
  const { every, from, to, at } = flags;
  if (at !== undefined && (every ?? from ?? to) !== undefined) throw new UsageError('"--at" is one frame: it cannot be used with "--every", "--from" or "--to"');
  if (every !== undefined && !/^0*[1-9]\d{0,8}$/.test(every)) throw new UsageError(`"--every" takes a whole number from 1, not "${every}"`);
  if (flags.out !== undefined && extname(flags.out).toLowerCase() !== ".png") throw new UsageError(`a sheet is a PNG: "-o" takes a path that ends in .png, not "${flags.out}"`);
  const target = flags.out === undefined ? undefined : resolve(flags.out);
  const file = args[0]!;
  const tc = toolchain(flags);

  return interruptible(run.signal, async (signal) => {
    let path = resolve(file);
    let timeline: Timeline | null = null;
    if (extname(file).toLowerCase() !== ".mp4") {
      const session = await Session.open(file, tc);
      const state = session.state();
      timeline = state.timeline;
      if (timeline === null) {
        printDiagnostics(state.diagnostics, out);
        return 1;
      }
      path = await videoOf(session, timeline, out);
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
      const shown = { from: from === undefined ? 0 : frameOf(from), to: to === undefined ? last : frameOf(to), every: 1 };
      if (shown.to < shown.from) throw new TimeProblem(`"--from" is frame ${shown.from} and "--to" frame ${shown.to}: the part has to begin before it ends`);
      shown.every = every === undefined ? Math.ceil((shown.to - shown.from + 1) / USUAL_TILES) : Number(every);
      const count = countOf(shown);
      if (count > MAX_SHOWN) throw new TimeProblem(`that is ${count} frames, and ${MAX_SHEETS} sheets have room for ${MAX_SHOWN}: take fewer with --every, --from or --to`);
      const sheets = await drawSheets(tc, video, shown, target, signal);
      out(`every ${shown.every === 1 ? "" : `${ordinal(shown.every)} `}frame, ${shown.from} to ${shown.to}`);
      for (const path of sheets) out(path);
      return 0;
    } catch (error) {
      if (!(error instanceof TimeProblem) && !signal.aborted) throw error;
      out(error instanceof TimeProblem ? error.message : "stopped: no sheet was written");
      return 2;
    }
  });
}

async function serve(args: string[], flags: Flags, out: Out, run: RunOptions): Promise<number> {
  let port: number | undefined;
  if (flags.port !== undefined) {
    port = /^\d{1,5}$/.test(flags.port) ? Number(flags.port) : Number.NaN;
    if (!(port <= 65535)) throw new UsageError(`"--port" takes a number from 0 to 65535, not "${flags.port}"`);
  }
  // The version of the engine is part of every segment's name: one that an older engine drew is drawn again.
  const session = await Session.open(args[0]!, toolchain(flags), { engine: ENGINE_VERSION });
  const folders = assetFolders();
  const server = await startServer({ session, port, watch: flags["no-watch"] !== true, ...folders });
  try {
    out(`serving ${basename(session.entry)} at ${server.url}`);
    if (!existsSync(join(folders.editorDir, "index.html"))) out("the editor is not built: this address serves the project's state and media, and no page");
    await interruptible(run.signal, aborted);
  } finally {
    await server.close();
  }
  return 0;
}

// ---------------------------------------------------------------------------
// The command line
// ---------------------------------------------------------------------------

const COMMANDS: Readonly<Record<string, Command>> = {
  check: { options: ["fix", "json"], args: [1, 1], takes: "one file", run: check },
  fmt: { options: ["write", "check"], args: [1, 1], takes: "one file", run: fmt },
  explain: { options: [], args: [1, 2], takes: "a code, or a file and a time", run: explain },
  compile: { options: ["out"], args: [1, 1], takes: "one file", run: compileFile },
  board: { options: ["out", "headed", "browser"], args: [1, 1], takes: "one file", run: board },
  render: { options: ["out", "from", "to", "draft", "headed", "allow-software", "browser", "raw"], args: [1, 1], takes: "one file", run: render },
  sheet: { options: ["every", "from", "to", "at", "out"], args: [1, 1], takes: "one file", run: sheet },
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
  // A reader that has seen enough ("vs compile f | head") closes the pipe. That is not a failure to report.
  process.stdout.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code !== "EPIPE") throw error;
  });
  // The exit code is set, not forced, so that output still on its way to a pipe is not cut off.
  void main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
