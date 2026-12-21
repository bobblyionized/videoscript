/**
 * Content hashes of source files. A source's id is taken from the hash of its
 * bytes, so a renamed asset keeps its cached work and a replaced one loses it.
 * Hashing a long music file on every save would be slow, so answers are kept in
 * `hashes.json` and reused while the file's size and modification time stand.
 */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

interface Entry {
  size: number;
  mtimeMs: number;
  hash: string;
}

/** Bumped when the layout of `hashes.json` changes; a file with another version is ignored. */
const FORMAT_VERSION = 1;

/** A file being written while it is hashed is read again this many times before giving up on a stable answer. */
const MAX_READS = 3;

async function sha256File(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}

/**
 * Reads a `hashes.json`. The cache is only an optimisation, so anything
 * unexpected (a half-written file, another version, a hand edit) means "no
 * entries" or "not this entry", never an error.
 */
function parseEntries(text: string): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return entries;
  }
  if (typeof data !== "object" || data === null) return entries;
  const { version, files } = data as { version?: unknown; files?: unknown };
  if (version !== FORMAT_VERSION || typeof files !== "object" || files === null) return entries;
  for (const [path, value] of Object.entries(files as Record<string, unknown>)) {
    if (typeof value !== "object" || value === null) continue;
    const { size, mtimeMs, hash } = value as Record<string, unknown>;
    if (typeof size === "number" && typeof mtimeMs === "number" && typeof hash === "string" && /^[0-9a-f]{64}$/.test(hash)) {
      entries.set(path, { size, mtimeMs, hash });
    }
  }
  return entries;
}

/** The two things a cached hash is trusted on. */
type Stamp = Pick<Entry, "size" | "mtimeMs">;
const sameStamp = (a: Stamp, b: Stamp) => a.size === b.size && a.mtimeMs === b.mtimeMs;

/** SHA-256 of files, remembered in `hashes.json` inside `cacheDir`. */
export class HashCache {
  private readonly file: string;
  private entries: Promise<Map<string, Entry>> | null = null;
  /** The tail of the queue of writes, so two saves never interleave. */
  private saved: Promise<void> = Promise.resolve();

  /** `cacheDir` is created when the first hash is saved. */
  constructor(cacheDir: string) {
    this.file = join(resolve(cacheDir), "hashes.json");
  }

  /**
   * SHA-256 of the file's bytes, as lowercase hex. The file is read only when it
   * is new to the cache or its size or modification time changed; entries are
   * keyed by absolute path, so every spelling of a path shares one.
   *
   * Rejects with the file system's error (`ENOENT`, …) when the file cannot be read.
   */
  async hashFile(path: string): Promise<string> {
    const absolute = resolve(path);
    const entries = await this.load();
    let hash = "";
    for (let read = 0; read < MAX_READS; read++) {
      const before = await stat(absolute);
      const known = entries.get(absolute);
      if (known && sameStamp(known, before)) return known.hash;
      hash = await sha256File(absolute);
      // Remembered only if the file held still: one caught mid-save would otherwise
      // leave a hash of half its bytes under the size and time of the finished file.
      if (sameStamp(before, await stat(absolute))) {
        entries.set(absolute, { size: before.size, mtimeMs: before.mtimeMs, hash });
        await this.save(entries);
        return hash;
      }
    }
    return hash; // still changing: answer for the bytes just read, remember nothing
  }

  private load(): Promise<Map<string, Entry>> {
    this.entries ??= readFile(this.file, "utf8").then(parseEntries, () => new Map<string, Entry>());
    return this.entries;
  }

  private save(entries: Map<string, Entry>): Promise<void> {
    this.saved = this.saved.then(() => this.write(entries));
    return this.saved;
  }

  /**
   * Writes the whole cache under a temporary name and renames it into place, so
   * a reader (or a crash) never sees half a file. Failing to save is not an
   * error: a read-only project still hashes, it just hashes again next time.
   */
  private async write(entries: Map<string, Entry>): Promise<void> {
    const files: Record<string, Entry> = {};
    for (const path of [...entries.keys()].sort()) files[path] = entries.get(path)!;
    const temporary = `${this.file}.${process.pid}.tmp`;
    try {
      await mkdir(dirname(this.file), { recursive: true });
      await writeFile(temporary, JSON.stringify({ version: FORMAT_VERSION, files }, null, 2) + "\n");
      await rename(temporary, this.file);
    } catch {
      await rm(temporary, { force: true }).catch(() => {});
    }
  }
}

/** The id of a source in a timeline: the first 16 hex characters of its content hash. */
export function sourceId(hash: string): string {
  return hash.slice(0, 16);
}
