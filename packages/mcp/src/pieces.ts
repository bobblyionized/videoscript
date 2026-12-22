/**
 * The scripts that Claude is at work on. They are kept open from one call to
 * the next, so that only what an edit has changed is worked out again, and
 * each has a page that keeps its browser for a while (`StillsPage`).
 *
 * The calls about one script take turns: each finds it as the one before has
 * left it. Paths are looked at here as well. A script is named from the project
 * folder or in full, and what a tool writes stays in the script's own folder.
 */
import { realpath } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import { Session, StillsPage, findToolchain, resolveDataDir, unless, unreadable, type Toolchain } from "@videoscript/media";

/** What a tool was asked for and cannot do. The words are for the model, which can ask for something else. */
export class Unfit extends Error {}

/** So many scripts stay open. Each may have a browser. */
const MOST_OPEN = 2;

/** Whether a path is that of a folder or of something in it. Both are real paths, with no link left in them. */
function within(folder: string, path: string): boolean {
  const way = relative(folder, path);
  return way !== ".." && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}

/** The full path of the script that is meant. `home` is the project folder, which paths are taken from. */
export async function scriptAt(written: string, home: string): Promise<string> {
  const path = resolve(home, written);
  if (extname(path).toLowerCase() !== ".vs") throw new Unfit(`"${written}" is not a .vs file`);
  const stayIn = (folder: string, there: string): void => {
    if (!isAbsolute(written) && !within(folder, there)) throw new Unfit(`"${written}" is outside of the project folder: if that is the one you mean, write its path in full`);
  };
  // Said before anybody has looked whether it is there.
  stayIn(resolve(home), path);
  // And where a link leads, there it is.
  const real = await realpath(path).catch((error: unknown) => {
    throw unreadable(written, error);
  });
  stayIn(await realpath(home), real);
  return path;
}

/** Where a path really leads. As much of the way as is there can lead somewhere else by a link; the rest is made by us. */
async function leadsTo(path: string): Promise<string> {
  let there = path;
  for (;;) {
    const real = await realpath(there).catch(() => null);
    if (real !== null) return join(real, relative(there, path));
    if (dirname(there) === there) return path;
    there = dirname(there);
  }
}

/**
 * The full path of a file that a tool may write for a script: in the folder of
 * the script, or below it. `written` is taken from `home`, as every path is, or
 * else from the folder of the script, which is what a mere name means.
 */
export async function besideScript(entry: string, written: string, home: string): Promise<string> {
  const folder = dirname(entry);
  for (const path of [resolve(home, written), resolve(folder, written)]) {
    if (within(await realpath(folder), await leadsTo(path))) return path;
  }
  throw new Unfit(`"${written}" is outside of the folder of the script, and nothing is written there`);
}

/** A script that is open: the project, and the page that draws its pictures. */
export interface Piece {
  readonly session: Session;
  readonly stills: StillsPage;
}

/** A script, from when it was first asked for. */
interface Place {
  piece: Promise<Piece>;
  /** The last of the calls about it that are in line. */
  tail: Promise<unknown>;
  /** Whether nobody has had it yet: then it is as it was read a moment ago. */
  fresh: boolean;
}

export class Pieces {
  /** By the real path of the script, the one used last at the end. */
  private readonly open = new Map<string, Place>();
  /** The last call that has got in line. */
  private door: Promise<unknown> = Promise.resolve();
  private closed = false;

  /** `data` is the data directory with the toolchain, when the server was told of one; `home` the folder that paths are taken from. */
  constructor(private readonly data: string | undefined, readonly home: string) {}

  /**
   * The tools that draw and probe. Looked up for every call, since they may
   * have been installed since the last one.
   *
   * @throws VsError `X001`, with the command that installs them, when they are not there.
   */
  toolchain(): Toolchain {
    return findToolchain(resolveDataDir(this.data));
  }

  /**
   * Has `work` done with a script as it is on the disk by then. The calls about
   * one script take turns, in the order they came. When the signal aborts, nobody
   * waits for this one any more; what is under way ends by itself.
   */
  async use<T>(written: string, signal: AbortSignal, work: (piece: Piece) => Promise<T>): Promise<T> {
    const toolchain = this.toolchain();
    // One after the other here too: a path that is looked up sooner than the one before must not get in line sooner.
    const lined = this.door.then(async () => {
      const entry = await scriptAt(written, this.home);
      const place = this.placeOf(await realpath(entry), entry, toolchain);
      const turn = place.tail.then(async () => {
        signal.throwIfAborted();
        const piece = await place.piece;
        if (!place.fresh) await piece.session.refresh();
        place.fresh = false;
        const problem = piece.session.problem();
        if (problem !== null) throw new Unfit(`"${written}" cannot be read: ${problem}`);
        signal.throwIfAborted();
        return work(piece);
      });
      place.tail = turn.catch(() => undefined);
      return { turn };
    });
    this.door = lined.catch(() => undefined);
    return unless(signal, lined.then(({ turn }) => turn));
  }

  private placeOf(key: string, entry: string, toolchain: Toolchain): Place {
    if (this.closed) throw new Error("the server is closing");
    const place = this.open.get(key) ?? { piece: this.start(entry, toolchain), tail: Promise.resolve(), fresh: true };
    // The last one in the map is the one used last.
    this.open.delete(key);
    this.open.set(key, place);
    // One that could not be opened is not kept: the next call tries again.
    place.piece.catch(() => this.open.get(key) === place && this.open.delete(key));
    for (const old of [...this.open.keys()].slice(0, -MOST_OPEN)) this.drop(old);
    return place;
  }

  private async start(entry: string, toolchain: Toolchain): Promise<Piece> {
    // Nothing is exported from this one, so its frames need no hashes, which for a long piece are most of the work.
    const session = await Session.open(entry, toolchain, { engine: ENGINE_VERSION }, { hashes: false });
    return { session, stills: new StillsPage(session) };
  }

  /** Lets go of a script as soon as the calls about it are done. */
  private drop(key: string): void {
    const place = this.open.get(key)!;
    this.open.delete(key);
    void place.tail.then(() => place.piece).then(({ stills }) => stills.close()).catch(() => undefined);
  }

  /** Closes every browser at once, whatever is under way in them. */
  async close(): Promise<void> {
    this.closed = true;
    await Promise.all([...this.open.values()].map(({ piece }) => piece.then(({ stills }) => stills.close()).catch(() => undefined)));
    this.open.clear();
  }
}
