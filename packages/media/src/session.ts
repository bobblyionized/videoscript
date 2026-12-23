/**
 * One open project: a `.vs` file on disk, what it compiles to, and the media
 * files it names.
 *
 * The session is where the pure language package meets the disk. It reads the
 * entry file, asks ffprobe what each named file is, gives each a content id,
 * and hands all of that to the incremental `Project`. Whoever holds a session
 * (a command, the localhost server) calls `refresh` whenever the file may have
 * changed and gets the project's new state back.
 *
 * Four things are kept between refreshes, so that a save costs a read of the
 * script and one `stat` for each file it names:
 *   - what ffprobe said about each file, for as long as the file's size and
 *     modification time stand;
 *   - the content hashes, in `.videoscript/cache/hashes.json` beside the entry;
 *   - the fonts, once a script has had a text: those that come with Videoscript, and
 *     each font file that the script names, for as long as it stands as it is;
 *   - where on this machine each source id lives.
 *
 * A text can be tried before it is saved (`attempt`): the session says what it
 * would make of the project, and is as it was until the attempt is kept.
 *
 * Where a source lives never leaves the session. A timeline is shown, saved and sent
 * to a browser, so the `path` of a source in it is the path from the entry's
 * folder, as the script would write it, and never a path on this machine.
 * `sourcePath` is the only way from an id back to a file.
 */
import { readFile, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { Project, formatDiagnostic, type Attempt, type CompileInput, type ExportSettings, type FontBook, type ProjectOptions, type ProjectState, type Shown, type SourceMeta, type SourceProblem, type Timeline } from "@videoscript/lang";
import { fontTools, loadProject, sha256, type FontRef, type LoaderIO } from "@videoscript/lang/node";
import { assetFolders } from "./folders.js";
import { HashCache, sourceId } from "./hashes.js";
import { probe } from "./probe.js";
import { VsError, type Toolchain } from "./toolchain.js";

/**
 * The export settings of a session that is given none. `engine` is the version
 * of the renderer, which this package does not know: whoever is going to
 * export passes the real one, so that segments drawn by an older engine are
 * not taken for current.
 */
export const DEFAULT_EXPORT_SETTINGS: Readonly<ExportSettings> = Object.freeze({ codec: "avc", bitrate: 12_000_000, engine: "unversioned", scale: 1 });

/** How long the frames of a long piece are hashed at a stretch, before anything else that is waiting is seen to. */
const LONGEST_TURN_MS = 20;

/** Why a refresh stops hashing frames: another one has been asked for, which has newer ones. */
class Overtaken extends Error {}

/** What a remembered probe is trusted on. */
interface Stamp {
  size: number;
  mtimeMs: number;
}

/** A source file on this machine, and the size and modification time it had when it was found to hold its id's bytes. */
export interface SourceFile extends Stamp {
  path: string;
}

/** What was learnt about a file when it had this size and modification time: what it is, or why it cannot be used. */
interface Probed extends Stamp {
  meta: SourceMeta | SourceProblem;
}

/** A font file that a script names, as it was opened when it had this size and modification time. */
interface OpenedFont extends Stamp {
  font: FontBook;
}

/** The entry file could not be read. Kept apart from every other failure: it is the one a refresh survives. */
class EntryUnreadable extends Error {
  constructor(readonly reason: unknown) {
    super("the entry file cannot be read");
  }
}

/** Why a file could not be read or written, in a few words. */
export function fileProblem(error: unknown): string {
  const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
  switch (code) {
    case "ENOENT":
      return "the file does not exist";
    case "EISDIR":
      return "it is a folder";
    case "ENOTDIR":
    case "EEXIST":
      return "a file is where a folder has to be";
    case "EACCES":
    case "EPERM":
      return "permission was denied";
    case "EBUSY":
      return "the file is in use";
    case "EROFS":
      return "the disk is read-only";
    case "ENOSPC":
      return "the disk is full";
    default:
      return typeof code === "string" ? code : error instanceof Error ? error.message : String(error);
  }
}

/** The error for an entry file that cannot be read. `entry` is shown exactly as the caller gave it. */
export function unreadable(entry: string, error: unknown): VsError {
  return new VsError("X002", `cannot read "${entry}": ${fileProblem(error)}`);
}

/**
 * What an open project compiles to, for work that needs it to.
 *
 * @throws VsError `X006` with the first problem when it does not compile.
 */
export function compiled(session: Session): Timeline {
  const { timeline, diagnostics } = session.state();
  if (timeline !== null) return timeline;
  const errors = diagnostics.filter((d) => d.severity === "error");
  const more = errors.length > 1 ? ` (and ${errors.length - 1} more)` : "";
  throw new VsError("X006", `the file has errors: ${errors[0] === undefined ? "it has never compiled" : formatDiagnostic(errors[0])}${more}`);
}

/**
 * A pause between frames that are hashed: whatever has come in meanwhile gets
 * its turn at once, and then every `LONGEST_TURN_MS`: a request, a socket, a
 * signal to stop. It fails when the work is not wanted any more.
 */
function turns(isOvertaken: () => boolean = () => false): () => Promise<void> | undefined {
  let since = -Infinity;
  return () => {
    if (performance.now() - since < LONGEST_TURN_MS) return undefined;
    return new Promise<void>((resume, stop) => setImmediate(() => {
      since = performance.now();
      if (isOvertaken()) stop(new Overtaken());
      else resume();
    }));
  };
}

export class Session {
  /** Absolute path of the `.vs` file. */
  readonly entry: string;
  /** Absolute path of `.videoscript/cache` beside the entry. It is created when there is something to keep in it. */
  readonly cacheDir: string;
  /** The tools the project is read with; the export uses the same ones. */
  readonly toolchain: Toolchain;
  /** What the hashes of the state's segments are for. */
  readonly settings: Readonly<ExportSettings>;

  private readonly folder: string;
  private readonly project: Project;
  private readonly hashes: HashCache;
  /** Absolute path to what was last learnt about the file there. */
  private readonly probes = new Map<string, Probed>();
  /** The same for the font files, by the path as the script has it: that is what the font goes by. */
  private readonly fonts = new Map<string, OpenedFont>();
  /** Source id to the absolute path of a file with that content. */
  private readonly paths = new Map<string, string>();
  private current!: ProjectState;
  /** What there is to show, when that is newer than the state: its frames have yet to be hashed. */
  private ahead: Shown | null = null;
  private source = "";
  private named: string[] = [];
  private unread: string | null = null;
  /** The refresh or attempt that is running or was last asked for, so that two never overlap. */
  private tail: Promise<unknown> = Promise.resolve();

  private constructor(entry: string, tc: Toolchain, settings: ExportSettings, options: ProjectOptions) {
    this.entry = entry;
    this.folder = dirname(entry);
    this.cacheDir = join(this.folder, ".videoscript", "cache");
    this.toolchain = tc;
    this.settings = Object.freeze({ ...settings });
    this.project = new Project(settings, sha256, options);
    this.hashes = new HashCache(this.cacheDir);
  }

  /**
   * Opens a project and compiles it once. A file full of errors opens like
   * any other: its state has diagnostics and no timeline.
   *
   * `settings` fill in for `DEFAULT_EXPORT_SETTINGS` and are fixed for the
   * session's life; they are part of every segment's hash. With `hashes: false`
   * there are none, and nothing can be exported: that is for whoever only
   * looks at the piece, since they are most of the work for a long one.
   *
   * @throws VsError `X002` when the entry cannot be read, and `X001` when a
   *   file it names has to be probed and ffprobe cannot be started.
   */
  static async open(entry: string, tc: Toolchain, settings: Partial<ExportSettings> = {}, options: ProjectOptions = {}): Promise<Session> {
    const full: ExportSettings = { ...DEFAULT_EXPORT_SETTINGS };
    if (settings.codec !== undefined) full.codec = settings.codec;
    if (settings.bitrate !== undefined) full.bitrate = settings.bitrate;
    if (settings.engine !== undefined) full.engine = settings.engine;
    if (settings.scale !== undefined) full.scale = settings.scale;
    const session = new Session(resolve(entry), tc, full, options);
    try {
      await session.look();
      await session.finish();
    } catch (error) {
      throw error instanceof EntryUnreadable ? unreadable(entry, error.reason) : error;
    }
    return session;
  }

  /**
   * Reads the entry again, probes and hashes what is new or has changed on
   * disk, and returns the project's new state.
   *
   * A save that does not compile is a state like any other: it carries the
   * new diagnostics and the last timeline that did compile. An entry that
   * cannot be read at all (it is being replaced, it is locked by the program
   * saving it, it has been deleted) changes nothing: the state before stands,
   * with nothing dirty, and the next refresh tries again.
   *
   * Refreshes asked for while one is running wait their turn, so the states
   * come back in the order the calls were made.
   *
   * Two things are for whoever shows the piece while it is written. `early` is
   * called as soon as the script has compiled: `shown` has the new timeline
   * then, and the frames have yet to be hashed, which for a long piece is most
   * of the work. And once `isOvertaken` answers true, that is given up: the
   * refresh ends with the state as it was, and the next one does what is left.
   *
   * Rejects, leaving the state as it was, only when the machinery fails:
   * `X001` when ffprobe cannot be started.
   */
  refresh(early?: () => void, isOvertaken?: () => boolean): Promise<ProjectState> {
    return this.inTurn(() => this.reload(early, isOvertaken));
  }

  /**
   * What the project would be with this text in the script. The files that it
   * names are read from the disk; the script is not, and is not written.
   *
   * Once the text has been saved, `keep` spares the next refresh from working
   * all of it out again. It answers false, and changes nothing, when the
   * session has taken another state since the attempt began.
   *
   * Rejects as `refresh` does.
   */
  attempt(text: string): Promise<Attempt> {
    return this.inTurn(() => this.compile(text));
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const run = this.tail.then(work);
    this.tail = run.catch(() => undefined);
    return run;
  }

  /** The state after the last refresh. `dirty` and `dirtyRanges` describe that refresh only. */
  state(): ProjectState {
    return this.current;
  }

  /** What there is to show. It is the state's, or newer for as long as a refresh has yet to hash the frames of it. */
  shown(): Shown {
    return this.ahead ?? this.current;
  }

  /** The entry's text as it was last read: the text the state's diagnostics are about. */
  text(): string {
    return this.source;
  }

  /** The files the script names, those in the files it includes too, as absolute paths. They need not be there. */
  files(): readonly string[] {
    return this.named;
  }

  /**
   * Why the last refresh could not read the entry, in a few words; `null` when
   * it did read it. While this is set, the state is older than the disk.
   */
  problem(): string | null {
    return this.unread;
  }

  /**
   * Where the file behind a source id is, as an absolute path; `null` for
   * anything that is not the id of a real file in the state's timeline or in
   * the one that is shown. A placeholder (`missing:NAME`) has no file.
   */
  sourcePath(id: string): string | null {
    return this.sourceFile(id)?.path ?? null;
  }

  /**
   * The same file with what it is known by. A caller that will read it later
   * (an export, minutes from now) can tell from these whether it still holds
   * the bytes the id stands for.
   */
  sourceFile(id: string): SourceFile | null {
    if (![this.shown(), this.current].some(({ timeline }) => timeline !== null && Object.hasOwn(timeline.sources, id))) return null;
    const path = this.paths.get(id);
    // The timeline may be older than the disk (a broken save keeps the last good one). A file that has since been
    // replaced no longer holds the bytes this id stands for, and an id must never answer with other bytes.
    const known = path === undefined ? undefined : this.probes.get(path);
    return path !== undefined && known !== undefined && "id" in known.meta && known.meta.id === id ? { path, size: known.size, mtimeMs: known.mtimeMs } : null;
  }

  private async reload(early?: () => void, isOvertaken?: () => boolean): Promise<ProjectState> {
    let fault: unknown = null;
    try {
      await this.look();
      early?.();
    } catch (error) {
      if (error instanceof EntryUnreadable) {
        this.unread = fileProblem(error.reason);
        // What was dirty has been reported once, by the refresh that found it.
        this.current = { ...this.current, dirty: [], dirtyRanges: [] };
      } else fault = error;
    }
    // Also when there was nothing new to be had: a refresh that this one has overtaken may have left something.
    if (this.ahead !== null) await this.finish(isOvertaken);
    if (fault !== null) throw fault;
    return this.current;
  }

  /** Reads the script and everything it names, and takes it over as far as it can be shown. */
  private async look(): Promise<void> {
    const input = await this.read();
    this.ahead = this.project.take(input);
    this.taken(input);
  }

  /** Hashes the frames of what is shown, which makes it the state; unless that is overtaken. */
  private async finish(isOvertaken?: () => boolean): Promise<void> {
    try {
      const state = await this.project.finish(turns(isOvertaken));
      // Nothing when an attempt was kept meanwhile: that is what is on the disk by now, and it has its frames.
      if (state !== null) [this.current, this.ahead] = [state, null];
    } catch (error) {
      if (!(error instanceof Overtaken)) throw error;
    }
  }

  /** What the project is with `text` in the place of the script on the disk. */
  private async compile(text: string): Promise<Attempt> {
    const input = await this.read(text);
    const { state, keep } = await this.project.attempt(input, turns());
    return {
      state,
      keep: () => {
        if (!keep()) return false;
        this.taken(input);
        this.current = state;
        this.ahead = null;
        return true;
      },
    };
  }

  /** What the project has been told is what the session knows now. */
  private taken(input: CompileInput): void {
    this.source = input.text;
    this.named = [...Object.keys(input.includes ?? {}), ...Object.keys(input.drawings ?? {}), ...Object.keys(input.sources)].map((path) => resolve(this.folder, path));
    this.unread = null;
  }

  /** The script as it is on the disk, or `text` in its place, with everything it names. */
  private read(text?: string): Promise<CompileInput> {
    const io: LoaderIO = {
      fonts: (files) => this.openFonts(files),
      readFile: async (path) => {
        if (text !== undefined && resolve(path) === this.entry) return text;
        try {
          return await readFile(path, "utf8");
        } catch (error) {
          throw new EntryUnreadable(error);
        }
      },
      probe: (path) => this.probeSource(path),
    };
    return loadProject(this.entry, io);
  }

  /**
   * How a file is named in a timeline: its path from the entry's folder, with
   * forward slashes, whatever way the script spelt it. A file that cannot be
   * reached that way (it is on another drive) goes by its name alone.
   */
  private shownPath(absolute: string): string {
    const fromFolder = relative(this.folder, absolute);
    if (fromFolder === "" || isAbsolute(fromFolder)) return basename(absolute);
    return fromFolder.split(sep).join("/");
  }

  /**
   * The loader's probe: what a file is and the id of its content, why it
   * cannot be used, or `null` when it is missing. ffprobe and the hash are
   * asked only when the file is new here or its size or modification time
   * has changed.
   */
  private async probeSource(path: string): Promise<SourceMeta | SourceProblem | null> {
    const absolute = resolve(path);
    let stamp: Stamp;
    try {
      const info = await stat(absolute);
      stamp = { size: info.size, mtimeMs: info.mtimeMs };
    } catch {
      this.probes.delete(absolute);
      return null;
    }
    const known = this.probes.get(absolute);
    if (known !== undefined && known.size === stamp.size && known.mtimeMs === stamp.mtimeMs) return this.remember(absolute, known.meta);

    const found = await probe(this.toolchain, absolute);
    // There a moment ago, gone now: the same as missing, and what was known about it no longer holds.
    const gone = (): null => {
      this.probes.delete(absolute);
      return null;
    };
    if (found === null) return gone();
    let meta: SourceMeta | SourceProblem;
    if ("problem" in found) {
      meta = { problem: found.problem };
      if (found.passing === true) {
        this.probes.delete(absolute);
        return meta;
      }
    } else {
      let hash: string;
      try {
        hash = await this.hashes.hashFile(absolute);
      } catch {
        return gone();
      }
      meta = { id: sourceId(hash), path: this.shownPath(absolute), kind: found.kind, duration: found.duration, width: found.width, height: found.height };
    }
    // Under the stamp from before the probe: a file that changed meanwhile is asked about again next time.
    this.probes.set(absolute, { ...stamp, meta });
    return this.remember(absolute, meta);
  }

  /** The loader's fonts: the ones that come with Videoscript, and those in the files that the script names. */
  private async openFonts(files: readonly FontRef[]): Promise<Awaited<ReturnType<LoaderIO["fonts"]>>> {
    const { FontProblem, bundledFonts, joinBooks, openFontFile } = await fontTools();
    const { fontsDir } = assetFolders();
    const books: FontBook[] = [];
    try {
      books.push(bundledFonts(fontsDir));
    } catch (error) {
      throw new VsError("X007", `the fonts that come with Videoscript cannot be read from "${fontsDir}": ${error instanceof FontProblem ? error.message : fileProblem(error)}`);
    }
    const problems: Record<string, SourceProblem | null> = {};
    for (const { written, path } of files) {
      let opened: OpenedFont;
      try {
        // The stamp is from before the reading: a file that changes meanwhile is read again next time.
        const { size, mtimeMs } = await stat(path);
        const known = this.fonts.get(written);
        if (known?.size === size && known.mtimeMs === mtimeMs) opened = known;
        else opened = { size, mtimeMs, font: openFontFile(written, await readFile(path)) };
      } catch (error) {
        this.fonts.delete(written);
        const code = (error as { code?: unknown } | null)?.code;
        problems[written] = code === "ENOENT" || code === "ENOTDIR" ? null : { problem: error instanceof FontProblem ? error.reason : fileProblem(error) };
        continue;
      }
      this.fonts.set(written, opened);
      books.push(opened.font);
    }
    return { book: books.length === 1 ? books[0]! : joinBooks(books), problems };
  }

  private remember(absolute: string, meta: SourceMeta | SourceProblem): SourceMeta | SourceProblem {
    if ("id" in meta) this.paths.set(meta.id, absolute);
    return meta;
  }
}
