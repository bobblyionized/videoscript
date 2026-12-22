/**
 * What a program of this package's does before anything else: `vs`, and the
 * server for Claude.
 *
 * **It takes a temp directory of its own.** What it and its browser need for a
 * while goes into one folder, and that goes when the program does. One that is
 * ended too suddenly to see to it leaves the folder behind, some 15 MB when it
 * had a browser; and Claude Code ends the programs of a conversation within a
 * third of a second. So the folder says in its name whose it is, and the next
 * program clears away what nobody needs any more.
 *
 * **It sees to it that the browser is found.** The driver looks for Edge in the
 * folders that a few variables name, and not every client hands on all of
 * them.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isAlive } from "./disk.js";

/** A temp directory of a program's. The number is that of its process. */
const OWN = /^videoscript-(\d+)-\w{6}$/;

/** Sets up what this process and everything it starts from here on live in. For a program to call once, and never for a part of one: it changes the environment. */
export function prepareProgram(): void {
  if (process.platform === "win32") process.env["ProgramFiles(x86)"] ??= `${process.env.SystemDrive ?? "C:"}\\Program Files (x86)`;

  const all = tmpdir();
  const own = mkdtempSync(join(all, `videoscript-${process.pid}-`));
  for (const name of ["TEMP", "TMP", "TMPDIR"]) process.env[name] = own;
  process.on("exit", () => {
    try {
      rmSync(own, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
    } catch {
      // Something in it is still in use. The next program sees to it.
    }
  });
  void clearTemp(all);
}

/** Deletes the temp directories of programs that are gone. */
export async function clearTemp(folder: string): Promise<void> {
  for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
    const pid = entry.isDirectory() ? OWN.exec(entry.name)?.[1] : undefined;
    if (pid !== undefined && !isAlive(Number(pid))) await rm(join(folder, entry.name), { recursive: true, force: true }).catch(() => undefined);
  }
}
