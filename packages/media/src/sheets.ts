/**
 * How this tool writes its pictures, and knows them again.
 *
 * `vs board` and `vs sheet` number the sheets they write, and a later run with
 * fewer of them has to take the rest away, or an old sheet would be read as
 * part of the new set. Their names say nothing about who made them: a folder
 * named with -o may hold someone's `board-07.png`. So every sheet carries a
 * mark, and no file without it is deleted or replaced.
 */
import { mkdir, open, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { crc32 } from "node:zlib";
import { clearAway, discard, inUse, patiently, temporaryIn, writeThrough } from "./disk.js";
import { fileProblem } from "./session.js";
import { VsError } from "./toolchain.js";

/** A PNG starts with its signature and a chunk of a fixed length, and other chunks may come from there on. */
const FIRST_CHUNK_ENDS = 33;

/** A chunk of text, which every reader of PNG skips: who made the picture, under the name the standard has for that. */
const MARK = ((): Buffer => {
  const body = Buffer.from("tEXtSoftware\0Videoscript", "latin1");
  const chunk = Buffer.alloc(body.length + 8);
  chunk.writeUInt32BE(body.length - 4, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(body), body.length + 4);
  return chunk;
})();

/** The same picture with the mark in it. */
export const marked = (png: Buffer): Buffer => Buffer.concat([png.subarray(0, FIRST_CHUNK_ENDS), MARK, png.subarray(FIRST_CHUNK_ENDS)]);

/** Whose a file is: "ours" when it has the mark, "theirs" when it has not or cannot be read, "nobody" when it is not there. */
export async function madeBy(path: string): Promise<"ours" | "theirs" | "nobody"> {
  try {
    const file = await open(path, "r");
    try {
      const { buffer, bytesRead } = await file.read(Buffer.alloc(FIRST_CHUNK_ENDS + MARK.length), 0, FIRST_CHUNK_ENDS + MARK.length, 0);
      return buffer.subarray(FIRST_CHUNK_ENDS, bytesRead).equals(MARK) ? "ours" : "theirs";
    } finally {
      await file.close();
    }
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT" ? "nobody" : "theirs";
  }
}

/** Refuses a name that someone else's picture has. `command` is who is asking: "vs board". */
export async function refuseTheirs(path: string, command: string): Promise<void> {
  if ((await madeBy(path)) !== "theirs") return;
  throw new VsError("X003", `cannot write "${path}": a picture that "${command}" did not make has this name: move it, or name another ${command === "vs board" ? "folder" : "file"} with -o`);
}

/** Why a file cannot be written, as an error with a code. */
export function cannotWrite(path: string, error: unknown): VsError {
  return new VsError("X003", `cannot write "${path}": ${inUse(error) ? "it is open in another program: close it there and try again" : fileProblem(error)}`);
}

export interface WriteOptions {
  /** For a folder that is the project's own and nobody else's: what has one of the names there is replaced, whoever made it. */
  own?: boolean;
  signal?: AbortSignal;
}

/**
 * Writes pictures into one folder, made if need be, with the mark in each, and
 * over earlier ones of this tool's if there are any. None of them has its name
 * before all of them are on the disk: a call that fails leaves what was there.
 * `command` is who writes them: "vs board".
 *
 * @throws VsError `X003` when one cannot be written, or someone else's picture
 *   has its name.
 * @throws the signal's reason when it was aborted before they were there.
 */
export async function writePictures(pictures: readonly { path: string; png: Buffer }[], command: string, { own = false, signal }: WriteOptions = {}): Promise<void> {
  if (pictures.length === 0) return;
  const folder = dirname(pictures[0]!.path);
  const parts = pictures.map(() => temporaryIn(folder));
  try {
    for (const [i, { path, png }] of pictures.entries()) {
      signal?.throwIfAborted();
      try {
        await mkdir(folder, { recursive: true });
        await writeThrough(parts[i]!, marked(png));
      } catch (error) {
        throw new VsError("X003", `cannot write "${path}": ${fileProblem(error)}`);
      }
    }
    if (!own) for (const { path } of pictures) await refuseTheirs(path, command);
    signal?.throwIfAborted();
    for (const [i, { path }] of pictures.entries()) {
      try {
        await patiently(() => rename(parts[i]!, path), signal);
      } catch (error) {
        signal?.throwIfAborted();
        throw cannotWrite(path, error);
      }
    }
  } finally {
    for (const part of parts) await discard(part);
    // What a run that was killed has left of its own.
    await clearAway(folder);
  }
}
