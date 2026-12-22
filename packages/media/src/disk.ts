/**
 * Writing files that others may be reading, on a system that refuses to touch
 * a file in use.
 *
 * Whatever this package puts beside a project is written under a temporary
 * name, in the folder it is for, and renamed when it is whole. So a file with
 * a real name is a complete one, whatever became of the program that wrote it.
 * A temporary name says which process it belongs to: what a dead one has left
 * is cleared away by a later run.
 */
import { randomBytes } from "node:crypto";
import { open, readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";

/** A rename that is refused because a file is in use is tried again after these waits. */
const RENAME_WAITS_MS: readonly number[] = [20, 50, 100, 200, 400, 800];

/** A file being written: the process that writes it, and a number of its own. */
const TEMPORARY = /^\.vs-(\d+)-[0-9a-f]{12}\.part$/;
/** A temporary file this old is nobody's, whatever process now has the number in its name. */
const ABANDONED_MS = 24 * 3600 * 1000;

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** True for the errors Windows gives for a file that is in use, by a reader, a virus scanner, or a rename of a moment ago. */
export function inUse(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  return code === "EPERM" || code === "EACCES" || code === "EBUSY";
}

/** Runs `change`, and again for as long as the file it is about is in use, up to about a second and a half. */
export async function patiently(change: () => Promise<void>, signal?: AbortSignal): Promise<void> {
  for (const wait of RENAME_WAITS_MS) {
    try {
      return await change();
    } catch (error) {
      if (!inUse(error)) throw error;
    }
    await sleep(wait);
    signal?.throwIfAborted();
  }
  return change();
}

/** Deletes a file that may not be there. */
export async function remove(file: string): Promise<void> {
  try {
    await patiently(() => unlink(file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

/** The same for a temporary file: one that cannot be deleted now is cleared away by a later run (`clearAway`). */
export const discard = (file: string): Promise<void> => remove(file).catch(() => undefined);

/** A name for a file being written in `folder`, that no other file has. */
export const temporaryIn = (folder: string): string => join(folder, `.vs-${process.pid}-${randomBytes(6).toString("hex")}.part`);

/** Writes a new file and has the system put it on the disk, so that a name given to it afterwards never outlives its bytes. */
export async function writeThrough(file: string, data: Buffer): Promise<void> {
  const handle = await open(file, "wx");
  try {
    await handle.writeFile(data);
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/** Whether two paths lead to one file, however they are spelt: in other letters, through a link, or as a second name of it. */
export async function sameFile(a: string, b: string): Promise<boolean> {
  const [one, other] = await Promise.all([a, b].map((path) => stat(path, { bigint: true }).catch(() => null)));
  return one != null && other != null && one.dev === other.dev && one.ino === other.ino;
}

/** Whether there is a process with this number. */
export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0); // asks, and sends nothing
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Deletes the temporary files of processes that are gone. Another program may be at work on the same project: its files are left. */
export async function clearAway(folder: string): Promise<void> {
  const entries = await readdir(folder).catch(() => [] as string[]);
  for (const name of entries) {
    const pid = TEMPORARY.exec(name)?.[1];
    if (pid === undefined) continue;
    const file = join(folder, name);
    const info = await stat(file).catch(() => null);
    if (info === null || (isAlive(Number(pid)) && Date.now() - info.mtimeMs < ABANDONED_MS)) continue;
    await discard(file);
  }
}
