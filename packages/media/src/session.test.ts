import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { ExportStore } from "./export.js";
import { DEFAULT_EXPORT_SETTINGS, Session } from "./session.js";
import { findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

// A script that is tried before it is saved, and a session of which nothing is exported. How a session follows the
// disk is tested where it does so all the time: in server.test.ts.

const root = fileURLToPath(new URL("../../../", import.meta.url));

let tc: Toolchain;
let dir: string;
const made: string[] = [];

beforeAll(() => {
  tc = findToolchain(resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata")));
});
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "vs-session-"));
  made.push(dir);
});
afterAll(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

const PIECE = 'project "t" 200x200 @10\nscene one for 1s:\n  bg #ff0000\nscene two for 1s:\n  bg #0000ff\n';

async function save(name: string, text: string): Promise<string> {
  const path = join(dir, name);
  await writeFile(path, text);
  return path;
}

describe("an attempt", () => {
  test("is what a text would make of the project; the file, the text and the state stay as they are", async () => {
    const entry = await save("piece.vs", PIECE);
    const session = await Session.open(entry, tc);
    const before = session.state();
    const { state } = await session.attempt(PIECE.replace("scene two for 1s", "scene two for 2s"));
    expect(state.timeline?.duration).toBe(30);
    expect(session.state()).toBe(before);
    expect(session.text()).toBe(PIECE);
    expect((await session.refresh()).timeline).toBe(before.timeline);
  });

  test("once it is kept it is the state, and reading the same text from the disk changes nothing any more", async () => {
    const entry = await save("piece.vs", PIECE);
    const session = await Session.open(entry, tc);
    const text = `${PIECE}  text "Hallo" at 2f\n`;
    const { state, keep } = await session.attempt(text);
    await writeFile(entry, text);
    expect(keep()).toBe(true);
    expect(session.state()).toBe(state);
    expect(session.text()).toBe(text);
    const after = await session.refresh();
    expect(after.timeline).toBe(state.timeline);
    expect(after.revision).toBe(state.revision);
  });

  test("one that came too late is not kept", async () => {
    const entry = await save("piece.vs", PIECE);
    const session = await Session.open(entry, tc);
    const { keep } = await session.attempt(PIECE.replace("#ff0000", "#00ff00"));
    await save("piece.vs", PIECE.replace("#0000ff", "#ffffff"));
    const now = await session.refresh();
    expect(keep()).toBe(false);
    expect(session.state()).toBe(now);
    expect(session.text()).toContain("#ffffff");
  });

  test("its problems are those of the text, with the files that it names", async () => {
    await mkdir(join(dir, "parts"));
    await save("parts/dot.vs", "def dot:\n  ellipse 20 20:\n    fill #ffffff\n");
    const session = await Session.open(await save("piece.vs", PIECE), tc);
    const using = await session.attempt(PIECE.replace("scene one", 'include "parts/dot.vs"\nscene one').replace("bg #ff0000", "use dot"));
    expect(using.state.diagnostics).toEqual([]);
    expect(using.state.timeline?.layers.some((layer) => layer.shape?.kind === "ellipse")).toBe(true);
    const missing = await session.attempt(PIECE.replace("scene one", 'image still = "nowhere.png"\nscene one').replace("bg #ff0000", "image still"));
    expect(missing.state.diagnostics.map((d) => d.code)).toEqual(["W405"]);
    expect(missing.state.diagnostics[0]!.file).toBe("piece.vs");
    // Nothing of what was only tried is part of the project.
    expect(session.files()).toEqual([]);
    expect(using.keep()).toBe(true);
    expect(session.files()).toEqual([join(dir, "parts", "dot.vs")]);
  });
});

describe("a session of which nothing is exported", () => {
  test("has the timeline and the problems, and none of the hashes", async () => {
    const entry = await save("piece.vs", PIECE);
    const [whole, light] = [await Session.open(entry, tc), await Session.open(entry, tc, {}, { hashes: false })];
    expect(whole.state().frames).toHaveLength(20);
    expect(light.state()).toMatchObject({ revision: 1, diagnostics: [], frames: [], segments: [], dirty: [] });
    expect(light.state().timeline).toEqual(whole.state().timeline);
  });

  test("is not exported by mistake: parts made of it would be taken for others", async () => {
    const session = await Session.open(await save("piece.vs", PIECE), tc, {}, { hashes: false });
    const store = new ExportStore(session, tc);
    expect(() => store.begin(DEFAULT_EXPORT_SETTINGS.bitrate)).toThrow(/hashes/);
    await store.close();
  });
});
