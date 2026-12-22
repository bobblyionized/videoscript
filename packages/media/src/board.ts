/**
 * `vs board`: a project's storyboard as numbered PNG sheets.
 *
 * The panels are drawn by the real engine, in the page that draws single
 * frames as well (`StillsPage`): in one that the caller has open already, or
 * in one that is opened for this storyboard and closed again.
 *
 * A sheet gets its name when all of them are there. A run that fails leaves
 * the sheets of the run before as they were, and nothing of its own. And no
 * run replaces or deletes a picture that is not a sheet of this tool's
 * (`sheets.ts`).
 */
import { readdir, realpath } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import { boardPanels } from "@videoscript/lang";
import { clearAway, remove } from "./disk.js";
import { Session, compiled } from "./session.js";
import { cannotWrite, madeBy, refuseTheirs, writePictures } from "./sheets.js";
import { StillsPage, type StillsOptions } from "./stills.js";
import type { Toolchain } from "./toolchain.js";

export interface BoardOptions extends StillsOptions {
  /** The folder for the sheets, made if need be. `.videoscript/out` beside the script when left out. */
  outDir?: string;
  /** What draws them, for a caller that has it already. It is left open, and the options for a browser do not count. */
  stills?: StillsPage;
  /** Aborting it ends the work: the call rejects with the signal's reason, and the sheets of the run before are as they were. */
  signal?: AbortSignal;
}

const COMMAND = "vs board";

const sheetName = (sheet: number): string => `board-${String(sheet).padStart(2, "0")}.png`;
/** The names `sheetName` gives, and no others: no file called anything else is ever deleted. */
const SHEET_NAME = /^board-(0[1-9]|[1-9]\d)\.png$/;

/** Deletes the sheets of an earlier run whose number is above `last`: files with the names this tool gives, and its mark. */
async function clearSheets(folder: string, last: number): Promise<void> {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const number = Number(SHEET_NAME.exec(entry.name)?.[1] ?? 0);
    if (number <= last || !entry.isFile()) continue;
    const path = join(folder, entry.name);
    if ((await madeBy(path)) !== "ours") continue;
    await remove(path).catch((error: unknown) => {
      throw cannotWrite(path, error);
    });
  }
  // What a run that was killed has left of its own.
  await clearAway(folder);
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
export async function boardProject(session: Session, { outDir, stills, signal, ...opts }: BoardOptions = {}): Promise<string[]> {
  const timeline = compiled(session);
  const usual = join(dirname(session.entry), ".videoscript", "out");
  const folder = resolve(outDir ?? usual);
  // The project's own folder and nobody else's: what has a sheet's name there may be replaced, whoever made it. Where a
  // link leads out of the project, it is somebody else's after all.
  const own = outDir === undefined && !(await leadsAway(dirname(session.entry), folder));
  if (boardPanels(timeline).length === 0) {
    await clearSheets(folder, 0);
    return [];
  }

  // Said before anything is drawn.
  if (!own) await refuseTheirs(join(folder, sheetName(1)), COMMAND);
  const page = stills ?? new StillsPage(session, opts);
  let sheets: Buffer[];
  try {
    sheets = await page.board(timeline, { signal });
  } finally {
    if (page !== stills) await page.close();
  }
  const pictures = sheets.map((png, i) => ({ path: join(folder, sheetName(i + 1)), png }));
  await writePictures(pictures, COMMAND, { own, signal });
  await clearSheets(folder, sheets.length);
  return pictures.map(({ path }) => path);
}

/** Opens a project and draws its storyboard: `boardProject` for a `.vs` file. */
export async function boardFile(entry: string, tc: Toolchain, opts: BoardOptions = {}): Promise<string[]> {
  return boardProject(await Session.open(entry, tc, { engine: ENGINE_VERSION }, { hashes: false }), opts);
}
