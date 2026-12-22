/**
 * The editor on a script: opened by one program, and found by any other.
 *
 * Whoever opens one leaves a note in the project's cache with its address. A
 * note outlives a program that was ended in the middle of its work, and anybody
 * can write one, so it is believed only as far as it can be checked: its process
 * is there, its address is on this machine, and what answers there has the script
 * open.
 */
import { readFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import { isAlive, remove } from "./disk.js";
import { assetFolders } from "./folders.js";
import { startServer } from "./server.js";
import { Session } from "./session.js";
import { writeText } from "./textfile.js";
import type { Toolchain } from "./toolchain.js";

export interface OpenEditor {
  /** Where a browser finds it. */
  url: string;
  close(): Promise<void>;
}

interface Note {
  url: string;
  pid: number;
}

/** The addresses that `startServer` gives. */
const ADDRESS = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;
/** An editor that takes longer than this to answer is as good as none. */
const PATIENCE_MS = 3_000;

const noteOf = (entry: string): string => join(dirname(entry), ".videoscript", "cache", `editor-${basename(entry)}.json`);

async function read(entry: string): Promise<Note | null> {
  try {
    const { url, pid } = JSON.parse(await readFile(noteOf(entry), "utf8")) as Record<string, unknown>;
    return typeof url === "string" && ADDRESS.test(url) && Number.isInteger(pid) ? { url, pid: pid as number } : null;
  } catch {
    // There is none, or it is not one of ours.
    return null;
  }
}

/** The address of the editor that some program has open on a script; null when there is none that answers. */
export async function editorOf(entry: string): Promise<string | null> {
  const path = resolve(entry);
  const note = await read(path);
  if (note === null || !isAlive(note.pid)) return null;
  try {
    const answer = await fetch(`${note.url}/api/state`, { signal: AbortSignal.timeout(PATIENCE_MS), redirect: "error" });
    const { file } = (await answer.json()) as { file?: unknown };
    return answer.ok && file === basename(path) ? note.url : null;
  } catch {
    return null;
  }
}

/** Opens the editor on a script, for as long as this program goes on or until it is closed. `port` is the first that is tried. */
export async function openEditor(entry: string, toolchain: Toolchain, { port, watch = true }: { port?: number; watch?: boolean } = {}): Promise<OpenEditor> {
  // The version of the engine is part of every segment's name: one that an older engine drew is drawn again.
  const session = await Session.open(entry, toolchain, { engine: ENGINE_VERSION });
  const server = await startServer({ session, port, watch, ...assetFolders() });
  const { url } = server;
  const path = noteOf(session.entry);
  // Without a note the others open an editor of their own, and nothing else is lost.
  await writeText(path, path, `${JSON.stringify({ url, pid: process.pid } satisfies Note)}\n`).catch(() => undefined);
  return {
    url,
    close: async () => {
      // Another program may have opened one since, and left its own.
      if ((await read(session.entry))?.url === url) await remove(path).catch(() => undefined);
      await server.close();
    },
  };
}
