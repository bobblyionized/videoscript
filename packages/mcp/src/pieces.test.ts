import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { StillsPage, type Session } from "@videoscript/media";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { Pieces, Unfit, besideScript, scriptAt } from "./pieces.js";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const data = resolve(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata"));
const TEXT = 'project "p" 100x100 @10\nscene one for 1s:\n  rect 10 10\n';
const never = new AbortController().signal;

let top: string;
let home: string;
let away: string;
const made: Pieces[] = [];

beforeAll(async () => {
  top = await mkdtemp(join(tmpdir(), "vs-pieces-"));
});
afterAll(() => rm(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
beforeEach(async () => {
  const each = await mkdtemp(join(top, "t-"));
  [home, away] = [join(each, "home"), join(each, "away")];
  await mkdir(join(home, "films"), { recursive: true });
  await mkdir(away);
  for (const path of [join(home, "a.vs"), join(home, "films", "b.vs"), join(home, "films", "c.vs"), join(away, "other.vs")]) await writeFile(path, TEXT);
  // A junction, which needs no rights on Windows. Elsewhere it is an ordinary link.
  await symlink(away, join(home, "linked"), "junction");
});
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(made.splice(0).map((pieces) => pieces.close()));
});

const pieces = (): Pieces => {
  const all = new Pieces(data, home);
  made.push(all);
  return all;
};

describe("scriptAt", () => {
  test("a script is named from the project folder, or in full", async () => {
    expect(await scriptAt("a.vs", home)).toBe(join(home, "a.vs"));
    expect(await scriptAt("films/b.vs", home)).toBe(join(home, "films", "b.vs"));
    expect(await scriptAt("./films/../a.vs", home)).toBe(join(home, "a.vs"));
    expect(await scriptAt(join(away, "other.vs"), home)).toBe(join(away, "other.vs"));
  });

  test("a way out of the project folder is refused, also by a link", async () => {
    for (const written of ["../away/other.vs", "films/../../away/other.vs", "linked/other.vs"]) {
      const refused = await scriptAt(written, home).catch((error: unknown) => error);
      expect(refused, written).toBeInstanceOf(Unfit);
      expect((refused as Error).message).toBe(`"${written}" is outside of the project folder: if that is the one you mean, write its path in full`);
    }
  });

  test("what is no script, and what is not there, says so", async () => {
    await expect(scriptAt("notes.txt", home)).rejects.toThrow('"notes.txt" is not a .vs file');
    await expect(scriptAt("films", home)).rejects.toThrow('"films" is not a .vs file');
    await expect(scriptAt("nope.vs", home)).rejects.toThrow('X002 cannot read "nope.vs": the file does not exist');
  });
});

describe("besideScript", () => {
  test("a file goes into the folder of the script or below it, named from the project folder or from there", async () => {
    const entry = join(home, "films", "b.vs");
    const films = (...names: string[]): string => join(home, "films", ...names);
    expect(await besideScript(entry, "films/out.mp4", home)).toBe(films("out.mp4"));
    expect(await besideScript(entry, "out.mp4", home)).toBe(films("out.mp4"));
    expect(await besideScript(entry, "new/folder/out.mp4", home)).toBe(films("new", "folder", "out.mp4"));
    expect(await besideScript(entry, films("out.mp4"), home)).toBe(films("out.mp4"));
  });

  test("and nowhere else", async () => {
    for (const written of ["../out.mp4", "../../away/out.mp4", "linked/out.mp4", "linked/new/out.mp4", join(away, "out.mp4"), join(home, "..", "out.mp4")]) {
      await expect(besideScript(join(home, "a.vs"), written, home), written).rejects.toThrow(`"${written}" is outside of the folder of the script, and nothing is written there`);
    }
    // The folder above the script's own is in the project, and not in the script's folder.
    await expect(besideScript(join(home, "films", "b.vs"), join(home, "out.mp4"), home)).rejects.toThrow(Unfit);
  });
});

describe("Pieces", () => {
  test("a script stays open, and each call finds it as it is on the disk", async () => {
    const all = pieces();
    const seen: Session[] = [];
    const look = (written: string) => all.use(written, never, async ({ session }) => {
      seen.push(session);
      return session.state().timeline?.duration;
    });
    expect(await look("a.vs")).toBe(10);
    await writeFile(join(home, "a.vs"), TEXT.replace("for 1s", "for 2s"));
    expect(await look("films/../a.vs")).toBe(20);
    expect(seen[0]).toBe(seen[1]);
    expect(seen[0]!.settings.engine).not.toBe("unversioned");
  });

  test("the calls about one script take turns, and those about another do not wait for them", async () => {
    const all = pieces();
    const said: string[] = [];
    let let_go = (): void => undefined;
    const held = new Promise<void>((done) => (let_go = done));
    const first = all.use("a.vs", never, async () => {
      said.push("first begins");
      await held;
      said.push("first ends");
    });
    const second = all.use("a.vs", never, async () => void said.push("second"));
    await all.use("films/b.vs", never, async () => void said.push("other"));
    let_go();
    await Promise.all([first, second]);
    expect(said.indexOf("other")).toBeLessThan(said.indexOf("first ends"));
    expect(said.filter((s) => s !== "other")).toEqual(["first begins", "first ends", "second"]);
  });

  test("in the order they came, however long it takes to find each", async () => {
    const all = pieces();
    // The first two open their scripts; and some of these paths are longer ways to the same one.
    const came = ["a.vs", "films/b.vs", "films/../films/../a.vs", join(home, "a.vs"), "./a.vs", "films/b.vs", "a.vs", "films/.././a.vs"];
    const got: number[] = [];
    await Promise.all(came.map((written, i) => all.use(written, never, async ({ session }) => void (session.entry.endsWith("a.vs") && got.push(i)))));
    expect(got).toEqual([0, 2, 3, 4, 6, 7]);
  });

  test("a call that fails or is called off is no trouble for the next", async () => {
    const all = pieces();
    await expect(all.use("a.vs", never, () => Promise.reject(new Error("no")))).rejects.toThrow("no");
    const stop = new AbortController();
    const hanging = all.use("a.vs", stop.signal, () => new Promise((done) => setTimeout(done, 100)));
    const waiting = all.use("a.vs", stop.signal, () => Promise.reject(new Error("it was called off before its turn")));
    setTimeout(() => stop.abort(new Error("enough")), 20);
    await expect(hanging).rejects.toThrow("enough");
    await expect(waiting).rejects.toThrow("enough");
    expect(await all.use("a.vs", never, async () => "fine")).toBe("fine");
  });

  test("only the two used last stay open, and one that goes is closed once it is done", async () => {
    const closed = vi.spyOn(StillsPage.prototype, "close");
    const all = pieces();
    const open = new Map<string, unknown>();
    const look = (written: string) => all.use(written, never, async (piece) => {
      const same = open.get(written) === piece;
      open.set(written, piece);
      return same;
    });
    await look("a.vs");
    await look("films/b.vs");
    expect(await look("a.vs")).toBe(true);
    await look("films/c.vs");
    await vi.waitFor(() => expect(closed).toHaveBeenCalledTimes(1), { timeout: 20_000 });
    // That was b, which had waited longest.
    expect(await look("a.vs")).toBe(true);
    expect(await look("films/b.vs")).toBe(false);
  });

  test("a script that cannot be read says why, and is read again by the next call", async () => {
    const all = pieces();
    const look = () => all.use("a.vs", never, async ({ session }) => session.text());
    expect(await look()).toBe(TEXT);
    await rm(join(home, "a.vs"));
    await expect(look()).rejects.toThrow('X002 cannot read "a.vs": the file does not exist');
    await writeFile(join(home, "a.vs"), `${TEXT}\n`);
    expect(await look()).toBe(`${TEXT}\n`);
  });

  test("without the tools that draw there is the command that installs them", async () => {
    const empty = await mkdtemp(join(top, "data-"));
    const without = new Pieces(empty, home);
    made.push(without);
    await expect(without.use("a.vs", never, async () => "fine")).rejects.toThrow(/^X001 toolchain missing: run setup \(node ".*setup\.mjs" --data ".*" --only ffmpeg,playwright\)/);
  });

  test("once it is closed nothing is opened any more", async () => {
    const all = pieces();
    await all.use("a.vs", never, async () => undefined);
    await all.close();
    await expect(all.use("a.vs", never, async () => undefined)).rejects.toThrow("closing");
  });
});
