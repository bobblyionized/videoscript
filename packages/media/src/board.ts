/**
 * `vs board`: a project's storyboard as numbered PNG sheets.
 *
 * The panels are drawn by the real engine, which needs a browser. So a server
 * is started for the project, with no watcher and on a port of its own, a page
 * of the editor (`board.html?auto=1`) is opened on it without a window, and
 * the page draws every sheet and hands it back to the server. The server takes
 * sheets only because this run gave it a `SheetStore` to put them in, and only
 * for as long as that is open.
 *
 * A sheet gets its name when all of them are there. A run that fails leaves
 * the sheets of the run before as they were, and nothing of its own. And no
 * run replaces or deletes a picture that is not a sheet of this tool's
 * (`sheets.ts`).
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, realpath, rename } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import { boardPanels } from "@videoscript/lang";
import { openPage, pageDone, type OpenOptions, type OpenedPage } from "./browser.js";
import { clearAway, discard, inUse, patiently, remove, temporaryIn, writeThrough } from "./disk.js";
import { assetFolders } from "./folders.js";
import { startServer, type ServerHandle, type SheetSink } from "./server.js";
import { Session, compiled, fileProblem } from "./session.js";
import { madeBy, marked, refuseTheirs } from "./sheets.js";
import { VsError, type Toolchain } from "./toolchain.js";

export interface BoardOptions extends OpenOptions {
  /** The folder for the sheets, made if need be. `.videoscript/out` beside the script when left out. */
  outDir?: string;
  /** How long the page may take. A minute and five seconds for each panel when left out, which even a machine without a GPU does not need. */
  timeoutMs?: number;
  /** The folder of the editor's built files, when it is not where the command looks for it. */
  editorDir?: string;
}

const TIMEOUT_MS = 60_000;
const TIMEOUT_PER_PANEL_MS = 5_000;

const FAILED = "the storyboard could not be drawn";

const sheetName = (sheet: number): string => `board-${String(sheet).padStart(2, "0")}.png`;
/** The names `sheetName` gives, and no others: no file called anything else is ever deleted. */
const SHEET_NAME = /^board-(0[1-9]|[1-9]\d)\.png$/;

/**
 * The sheets of one run: written under temporary names as they come in, and
 * given their real names together.
 */
export class SheetStore implements SheetSink {
  /** The temporary file of each sheet that has come in, by its number. */
  private readonly parts = new Map<number, string>();
  /** The writes under way. */
  private readonly writing = new Set<Promise<void>>();
  private taking = true;
  /** Why a sheet could not be written, for the run to report: the page that sent it is told less. */
  private problem: VsError | null = null;

  /** `own` for a folder that is the project's own and nobody else's: what has a sheet's name there may be replaced, whoever made it. */
  constructor(readonly dir: string, private readonly own = false) {}

  /** Whether sheets are still taken. */
  get open(): boolean {
    return this.taking;
  }

  /** The first sheet that could not be written, as an error; null while there is none. */
  get failure(): VsError | null {
    return this.problem;
  }

  /** Keeps the bytes of a sheet. A sheet that comes again takes the place of the one before. */
  put(sheet: number, png: Buffer): Promise<void> {
    if (!this.taking) return Promise.reject(new VsError("X204", `${FAILED}: a sheet came in after the end`));
    const write = this.write(sheet, png);
    this.writing.add(write);
    const done = (): void => void this.writing.delete(write);
    write.then(done, done);
    return write;
  }

  private async write(sheet: number, png: Buffer): Promise<void> {
    const temporary = temporaryIn(this.dir);
    try {
      await mkdir(this.dir, { recursive: true });
      await writeThrough(temporary, marked(png));
    } catch (error) {
      await discard(temporary);
      const why = fileProblem(error);
      this.problem ??= new VsError("X003", `cannot write "${join(this.dir, sheetName(sheet))}": ${why}`);
      // This one goes back to the page: it names no folder.
      throw new VsError("X003", `cannot write ${sheetName(sheet)}: ${why}`);
    }
    const before = this.parts.get(sheet);
    this.parts.set(sheet, temporary);
    if (before !== undefined) await discard(before);
  }

  /**
   * Gives every sheet its name, over the sheet of the run before, and deletes
   * the sheets that run had beyond these. Resolves with their paths, in order.
   *
   * @throws VsError `X204` when a sheet is missing, `X003` when a file cannot
   *   be replaced or is someone else's. What was not renamed is deleted.
   */
  async commit(): Promise<string[]> {
    this.taking = false;
    await Promise.allSettled([...this.writing]);
    try {
      const sheets = [...this.parts.keys()].sort((a, b) => a - b);
      for (let i = 0; i < Math.max(1, sheets.length); i++) {
        if (sheets[i] !== i + 1) throw new VsError("X204", `${FAILED}: the page said it was done, and sheet ${i + 1} is missing`);
      }
      for (const sheet of sheets) await this.free(sheet);
      const paths: string[] = [];
      for (const sheet of sheets) {
        const path = join(this.dir, sheetName(sheet));
        await this.change(path, () => patiently(() => rename(this.parts.get(sheet)!, path)));
        this.parts.delete(sheet);
        paths.push(path);
      }
      await this.clear(sheets.length);
      return paths;
    } finally {
      await this.discard();
    }
  }

  /**
   * Makes sure that a sheet can have its name.
   *
   * @throws VsError `X003` when a picture has it that is no sheet of ours.
   */
  async free(sheet: number): Promise<void> {
    if (!this.own) await refuseTheirs(join(this.dir, sheetName(sheet)), "vs board");
  }

  /** Deletes the sheets of an earlier run whose number is above `last`: files with the names this tool gives, and its mark. */
  async clear(last: number): Promise<void> {
    const entries = await readdir(this.dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const number = Number(SHEET_NAME.exec(entry.name)?.[1] ?? 0);
      if (number <= last || !entry.isFile()) continue;
      const path = join(this.dir, entry.name);
      if ((await madeBy(path)) === "ours") await this.change(path, () => remove(path));
    }
    // What a run that was killed has left of its own.
    await clearAway(this.dir);
  }

  /** Takes no more sheets and deletes what has not been given a name. */
  async discard(): Promise<void> {
    this.taking = false;
    await Promise.allSettled([...this.writing]);
    for (const temporary of this.parts.values()) await discard(temporary);
    this.parts.clear();
  }

  private async change(path: string, work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      throw new VsError("X003", `cannot write "${path}": ${inUse(error) ? "it is open in another program: close it there and try again" : fileProblem(error)}`);
    }
  }
}

/** Whether a folder in a project is, by way of a link, not in the project. One that is not there yet leads nowhere. */
async function leadsAway(project: string, folder: string): Promise<boolean> {
  const [top, real] = await Promise.all([realpath(project), realpath(folder).catch(() => null)]);
  return real !== null && real !== join(top, relative(project, folder));
}

/**
 * Draws the storyboard of an open project. Resolves with the paths of the
 * sheets, in order; with none, and without opening a browser, when the piece
 * has no panels. Old sheets that the new storyboard does not have are deleted.
 *
 * @throws VsError `X006` when the file has errors, `X202` when the browser is
 *   not installed, `X203` when it fails, `X204` when the page does, `X003`
 *   when a sheet cannot be written, or a picture that is not ours has its name.
 */
export async function boardProject(session: Session, opts: BoardOptions = {}): Promise<string[]> {
  const timeline = compiled(session);
  const folder = join(dirname(session.entry), ".videoscript", "out");
  // Where a link leads out of the project, the folder is somebody else's after all.
  const own = opts.outDir === undefined && !(await leadsAway(dirname(session.entry), folder));
  const store = new SheetStore(resolve(opts.outDir ?? folder), own);
  const panels = boardPanels(timeline).length;
  if (panels === 0) {
    await store.clear(0);
    return [];
  }

  await store.free(1);

  const { fontsDir, editorDir } = { ...assetFolders(), ...(opts.editorDir === undefined ? {} : { editorDir: opts.editorDir }) };
  if (!existsSync(join(editorDir, "board.html"))) {
    throw new VsError("X204", `${FAILED}: the page that draws it is not built (in the repository, "npm run build" builds it)`);
  }

  let server: ServerHandle | null = null;
  let opened: OpenedPage | null = null;
  try {
    // Any free port: the one of `vs serve` may be in use, by the same project.
    server = await startServer({ session, port: 0, watch: false, editorDir, fontsDir, board: store });
    opened = await openPage(session.toolchain, `${server.url}/board.html?auto=1`, opts);
    await pageDone(opened.page, FAILED, opts.timeoutMs ?? TIMEOUT_MS + TIMEOUT_PER_PANEL_MS * panels);
  } catch (error) {
    await store.discard();
    // The page only knows that a sheet was refused. The store knows why.
    throw store.failure ?? error;
  } finally {
    await opened?.close();
    await server?.close();
  }
  return store.commit();
}

/** Opens a project and draws its storyboard: `boardProject` for a `.vs` file. */
export async function boardFile(entry: string, tc: Toolchain, opts: BoardOptions = {}): Promise<string[]> {
  return boardProject(await Session.open(entry, tc, { engine: ENGINE_VERSION }), opts);
}
