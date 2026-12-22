/**
 * Writing a text that someone may have open: a script, most of all.
 */
import { constants } from "node:fs";
import { access, chmod, mkdir, readFile, realpath, rename, stat } from "node:fs/promises";
import { dirname } from "node:path";
import { discard, patiently, temporaryIn, writeThrough } from "./disk.js";
import { fileProblem } from "./session.js";
import { VsError } from "./toolchain.js";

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
export async function writeText(path: string, shown: string, text: string, expected?: string): Promise<boolean> {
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
