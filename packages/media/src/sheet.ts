/**
 * `vs sheet`: the frames of a finished video, side by side on a picture.
 *
 * A video cannot be looked at by whoever only reads pictures, and one frame
 * says nothing of what moves. So FFmpeg takes every Nth frame, writes its
 * number in a corner of it, since that is how a note says which frame it is
 * about, and lays the frames out in rows, the first one first.
 *
 * Nothing is drawn here and nothing is uploaded: what is on a sheet is what is
 * in the file. Sheets carry this tool's mark, and no picture without it is
 * replaced or deleted (`sheets.ts`).
 */
import { mkdir, readFile, readdir, rename, stat } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { clearAway, discard, patiently, remove, temporaryIn, writeThrough } from "./disk.js";
import { complaint, run } from "./export.js";
import { ffFile } from "./ffpath.js";
import { assetFolders } from "./folders.js";
import { fileProblem, unreadable } from "./session.js";
import { madeBy, marked, refuseTheirs } from "./sheets.js";
import { VsError, type Toolchain } from "./toolchain.js";

/** The most tiles on a sheet: with more of them, a tile is too small to see anything in. */
const MAX_TILES = 60;
/** The most sheets, so that a number has two digits, as on the sheets of `vs board`. */
export const MAX_SHEETS = 99;
/** The most frames one call shows. */
export const MAX_SHOWN = MAX_TILES * MAX_SHEETS;
/** The longest side of a sheet. */
const MAX_SIDE = 2000;
/** What is between the tiles, and around them. Not a pure grey, which a frame may well be. */
const GAP = 6;
const GAP_COLOUR = "0x24262c";
/** A video smaller than this is enlarged, or its tiles would have no room for a number. */
const MIN_TILE = 160;

const PROBE_TIMEOUT_MS = 60_000;
/** Counting the frames of a file that does not say how many it has, and taking frames out of it, both decode it. */
const DECODE_TIMEOUT_MS = 30 * 60_000;

/** A video, as far as a sheet needs to know it. */
export interface Video {
  path: string;
  width: number;
  height: number;
  /** How many frames it has. */
  frames: number;
  fps: number;
}

/** Which frames a sheet shows: every `every`th from `from` to `to`, both counted. */
export interface Shown {
  from: number;
  to: number;
  every: number;
}

const none = (why: string): VsError => new VsError("X301", `no video to take frames from: ${why}`);

/**
 * Looks at a video.
 *
 * @throws VsError `X002` when the file cannot be read, `X301` when it has no
 *   picture, `X001` when ffprobe cannot be started.
 */
export async function lookAt(tc: Toolchain, path: string, signal: AbortSignal): Promise<Video> {
  const info = await stat(path).catch((error: unknown) => {
    throw unreadable(path, error);
  });
  if (!info.isFile()) throw none(`"${basename(path)}" is not a file`);
  const ask = async (timeout: number, ...more: string[]): Promise<Record<string, unknown> | undefined> => {
    const { code, stdout } = await run("ffprobe", tc.ffprobe, [
      "-v", "error", "-select_streams", "v:0", ...more, "-show_entries", "stream=width,height,avg_frame_rate,nb_frames,nb_read_frames", "-print_format", "json", ffFile(path),
    ], { signal, timeout });
    if (code !== 0) return undefined;
    return (JSON.parse(stdout) as { streams?: Record<string, unknown>[] }).streams?.[0];
  };
  const stream = await ask(PROBE_TIMEOUT_MS);
  // An MP4 that was written in fragments does not say how many frames it has.
  const frames = Number(stream?.nb_frames ?? (stream === undefined ? 0 : (await ask(DECODE_TIMEOUT_MS, "-count_frames"))?.nb_read_frames));
  const [over, under] = String(stream?.avg_frame_rate).split("/").map(Number);
  const video = { path, width: Number(stream?.width), height: Number(stream?.height), frames, fps: over! / under! };
  if (!(video.width > 0 && video.height > 0 && frames > 0 && video.fps > 0 && Number.isFinite(video.fps))) throw none(`"${basename(path)}" has no picture that FFmpeg can read`);
  return video;
}

/** How many frames those are. */
export const countOf = ({ from, to, every }: Shown): number => Math.floor((to - from) / every) + 1;

/** The rows and columns that make the tiles of this shape largest, and that size. */
function layout(tiles: number, { width, height }: Video): { columns: number; rows: number; width: number; height: number } {
  const enlarged = Math.max(1, MIN_TILE / width);
  let best = { columns: 1, rows: tiles, width: 0, height: 0 };
  for (let columns = 1; columns <= tiles; columns++) {
    const rows = Math.ceil(tiles / columns);
    const room = (n: number) => (MAX_SIDE - GAP * (n + 1)) / n;
    const scale = Math.min(enlarged, room(columns) / width, room(rows) / height);
    const size = { columns, rows, width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
    // Of two that are as large, the wider one: a sheet is read along its rows.
    if (size.width >= best.width) best = size;
  }
  return best;
}

const SIGNATURE_LENGTH = 8;

/** The pictures of a file that has several PNGs one after another. */
function pictures(bytes: Buffer): Buffer[] {
  const found: Buffer[] = [];
  let start = 0;
  for (let at = SIGNATURE_LENGTH; at + 8 <= bytes.length; ) {
    const type = bytes.toString("latin1", at + 4, at + 8);
    at += bytes.readUInt32BE(at) + 12; // its length, its type and its checksum are four bytes each
    if (type !== "IEND" || at > bytes.length) continue;
    found.push(bytes.subarray(start, at));
    start = at;
    at += SIGNATURE_LENGTH;
  }
  return found;
}

/** Has FFmpeg put a video through these filters, and gives these files the pictures that come out. */
async function take(tc: Toolchain, video: Video, filters: string, targets: readonly string[], signal: AbortSignal): Promise<void> {
  const folder = dirname(targets[0]!);
  const writing = async <T>(path: string, change: () => Promise<T>): Promise<T> => {
    try {
      return await change();
    } catch (error) {
      if (error instanceof VsError || signal.aborted) throw error;
      throw new VsError("X003", `cannot write "${path}": ${fileProblem(error)}`);
    }
  };
  await writing(targets[0]!, () => mkdir(folder, { recursive: true }));
  for (const target of targets) await refuseTheirs(target, "vs sheet");

  const parts = targets.map(() => temporaryIn(folder));
  const together = temporaryIn(folder);
  try {
    const { code, stderr } = await run("ffmpeg", tc.ffmpeg, [
      "-hide_banner", "-nostdin", "-v", "error", "-i", ffFile(video.path), "-map", "0:v:0", "-vf", filters,
      // One after another into one file: a pattern for the names of several would read a "%" in a folder's name as part of it.
      "-fps_mode", "passthrough", "-frames:v", String(targets.length), "-c:v", "png", "-f", "image2pipe", "-y", ffFile(together),
    ], {
      signal,
      timeout: DECODE_TIMEOUT_MS,
      // The font is named without its folder, whose path would have to be escaped twice, and which FreeType cannot open in every script.
      cwd: assetFolders().fontsDir,
    });
    if (code === null) throw none(`FFmpeg was not done with "${basename(video.path)}" after ${DECODE_TIMEOUT_MS / 60_000} minutes`);
    const made = code === 0 ? pictures(await writing(targets[0]!, () => readFile(together))) : [];
    if (made.length !== targets.length) throw none(`FFmpeg cannot read "${basename(video.path)}" to its end${complaint(stderr, [video.path, together])}`);
    for (const [i, target] of targets.entries()) await writing(target, () => writeThrough(parts[i]!, marked(made[i]!)));
    for (const [i, target] of targets.entries()) await writing(target, () => patiently(() => rename(parts[i]!, target), signal));
  } finally {
    for (const part of [...parts, together]) await discard(part);
    await clearAway(folder);
  }
}

/** Where the pictures of a video go that are given no place: `.videoscript/out` beside it, or beside its script, which is where a render puts it. */
export function pictureFolder(video: string): string {
  const folder = dirname(video);
  return basename(folder) === "out" && basename(dirname(folder)) === ".videoscript" ? folder : join(folder, ".videoscript", "out");
}

const stemOf = (path: string): string => basename(path, extname(path));

/**
 * Puts frames of a video on sheets, each with its number, and resolves with
 * the paths of the sheets, in order: `out`, or NAME-sheet.png in the project's
 * folder of outputs; with -01, -02 and so on after the name when there are
 * several. There, the sheets of an earlier call that are not in the new set
 * are deleted, or they would be read as part of it.
 *
 * @throws VsError `X301` when the frames cannot be read, `X003` when a sheet
 *   cannot be written, or a picture that is not a sheet has its name.
 */
export async function drawSheets(tc: Toolchain, video: Video, shown: Shown, out: string | undefined, signal: AbortSignal): Promise<string[]> {
  const { from, to, every } = shown;
  const count = countOf(shown);
  const sheets = Math.ceil(count / MAX_TILES);
  // Spread evenly: a last sheet with one tile on it is easily missed.
  const tiles = Math.ceil(count / sheets);
  const { columns, rows, width, height } = layout(tiles, video);
  const target = out ?? join(pictureFolder(video.path), `${stemOf(video.path)}-sheet.png`);
  const stem = stemOf(target);
  const numbered = (sheet: number) => join(dirname(target), `${stem}-${String(sheet).padStart(2, "0")}${extname(target)}`);
  const targets = sheets === 1 ? [target] : Array.from({ length: sheets }, (_, i) => numbered(i + 1));

  const size = Math.min(28, Math.max(18, Math.round(Math.min(width, height) / 12)));
  const edge = Math.round(size / 4);
  await take(tc, video, [
    // Ends the video there, so that FFmpeg does not read the rest of it.
    `trim=end_frame=${to + 1}`,
    `select='gte(n,${from})*not(mod(n-${from},${every}))'`,
    // The careful arithmetic: the quick one shifts every colour a little, and it is colours that are looked at.
    `scale=${width}:${height}:flags=bicubic+accurate_rnd+full_chroma_int`,
    "format=rgb24",
    `drawtext=fontfile=${LABEL_FONT}:text='%{eif\\:${from}+n*${every}\\:d}':x=${edge}:y=${edge}:fontsize=${size}:fontcolor=white:box=1:boxborderw=${edge}:boxcolor=black@0.7`,
    `tile=${columns}x${rows}:nb_frames=${tiles}:margin=${GAP}:padding=${GAP}:color=${GAP_COLOUR}`,
  ].join(), targets, signal);

  if (out === undefined) {
    for (const name of await readdir(dirname(target)).catch(() => [])) {
      const path = join(dirname(target), name);
      const isSheet = name === basename(target) || (name.startsWith(`${stem}-`) && /^-\d\d\.png$/.test(name.slice(stem.length)));
      if (isSheet && !targets.includes(path) && (await madeBy(path)) === "ours") await remove(path).catch(() => undefined);
    }
  }
  return targets;
}

/** The font of the numbers, one of those the package brings along. */
const LABEL_FONT = "JetBrainsMono-Variable.ttf";

/** Writes one frame as it is in the video, with nothing on it, and resolves with the picture's path. */
export async function drawFrame(tc: Toolchain, video: Video, frame: number, out: string | undefined, signal: AbortSignal): Promise<string> {
  const target = out ?? join(pictureFolder(video.path), `${stemOf(video.path)}-frame-${frame}.png`);
  await take(tc, video, `trim=end_frame=${frame + 1},select='eq(n,${frame})'`, [target], signal);
  return target;
}
