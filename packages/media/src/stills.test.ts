import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { builtEditor } from "../../../tests/helpers/editor.js";
import { processesWith } from "../../../tests/helpers/processes.js";
import { tempProject } from "../../../tests/helpers/project.js";
import { openPage } from "./browser.js";
import { main } from "./cli.js";
import { Session, compiled } from "./session.js";
import { madeBy } from "./sheets.js";
import { StillsPage, captionOf, planSheet, type StillsOptions } from "./stills.js";
import { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

// Single frames as pictures, and the storyboard, with the installed Edge, the built page and the real engine. That each
// is the frame as it is in the video is tested in tests/browser/stills.spec.ts, and what is on a storyboard in
// board.spec.ts; here it is who asks, who answers and who tidies up.

// The real one, with its calls counted: a page that is kept is not opened again.
vi.mock("./browser.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./browser.js")>();
  return { ...actual, openPage: vi.fn(actual.openPage) };
});
const opened = vi.mocked(openPage);

const root = fileURLToPath(new URL("../../../", import.meta.url));

let tc: Toolchain;
let dataDir: string;
let dir: string;
const made: string[] = [];
const pages: StillsPage[] = [];

beforeAll(() => {
  dataDir = resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata"));
  tc = findToolchain(dataDir);
  builtEditor("stills.html");
}, 120_000);

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "vs-stills-"));
  made.push(dir);
  opened.mockClear();
});

// On a machine that is busy a browser can take its time to go.
afterEach(async () => {
  await Promise.all(pages.splice(0).map((page) => page.close()));
}, 60_000);

afterAll(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

/** Three seconds at ten frames each: red, green, blue. The square in the last one moves. */
const FLAGS = `project "Three flags" 400x200 @10
scene one for 1s:
  bg #ff0000
scene two for 1s:
  bg #00ff00
scene three for 1s:
  bg #0000ff
  rect 40 40:
    fill #ffffff
    pos 20px 100px -> 380px 100px over 1s ease linear
`;

async function script(name: string, text: string): Promise<string> {
  const path = join(dir, name);
  await writeFile(path, text);
  return path;
}

async function project(text = FLAGS): Promise<Session> {
  return Session.open(await script("piece.vs", text), tc);
}

function stillsOf(session: Session, opts?: StillsOptions): StillsPage {
  const page = new StillsPage(session, opts);
  pages.push(page);
  return page;
}

const read = (png: Buffer): PNG => PNG.sync.read(png);
const at = (picture: PNG, x: number, y: number): number[] => [...picture.data.subarray((y * picture.width + x) * 4, (y * picture.width + x) * 4 + 3)];
/** Which of the three channels is the brightest there. */
const flag = (picture: PNG, x: number, y: number): string => {
  const [r, g, b] = at(picture, x, y) as [number, number, number];
  return Math.max(r, g, b) < 120 ? "none" : r > g && r > b ? "red" : g > b ? "green" : "blue";
};

async function errorOf(work: Promise<unknown>): Promise<Error> {
  const error = await work.then(() => null, (e: unknown) => e);
  expect(error).toBeInstanceOf(Error);
  return error as Error;
}

/** An editor folder whose stills.html is this script and nothing else. */
async function stubEditor(code: string): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "vs-stub-"));
  made.push(folder);
  await writeFile(join(folder, "stills.html"), `<!doctype html><title>stub</title><script type="module">${code}</script>`);
  return folder;
}

let marks = 0;
/** An argument no other browser on this machine was started with. A browser ignores what it does not know. */
const mark = (): string => `--vs-test-run=${process.pid}-stills-${++marks}`;

describe("planSheet", () => {
  const PORTRAIT = { width: 1080, height: 1920 };
  const across = ({ columns, width, gap }: ReturnType<typeof planSheet>): number => gap + columns * (width + gap);
  const down = ({ rows, height, gap, strip }: ReturnType<typeof planSheet>): number => gap + rows * (strip + height + gap);

  test("a frame by itself is as large as a sheet may be; several are as large as is needed to see them, and no larger", () => {
    expect(planSheet(1, PORTRAIT)).toMatchObject({ columns: 1, rows: 1, width: 862, height: 1534 });
    expect(planSheet(2, PORTRAIT)).toMatchObject({ columns: 2, rows: 1, width: 480 });
    expect(planSheet(2, { width: 3840, height: 2160 })).toMatchObject({ width: 775, height: 435 });
    // Many share the sheet.
    const twelve = planSheet(12, PORTRAIT);
    expect(twelve.columns * twelve.rows).toBe(12);
    expect(twelve.width).toBeGreaterThan(240);
    for (const plan of [planSheet(1, PORTRAIT), planSheet(2, PORTRAIT), twelve, planSheet(36, PORTRAIT), planSheet(5, { width: 1920, height: 1080 })]) {
      expect(Math.max(across(plan), down(plan))).toBeLessThanOrEqual(1568);
    }
  });

  test("no frame is shown larger than it is, but for those too small to have words over them", () => {
    expect(planSheet(1, { width: 400, height: 200 })).toMatchObject({ width: 400, height: 200 });
    expect(planSheet(3, { width: 400, height: 200 })).toMatchObject({ width: 400, height: 200 });
    expect(planSheet(1, { width: 100, height: 100 })).toMatchObject({ width: 200, height: 200 });
    expect(planSheet(4, { width: 100, height: 100 })).toMatchObject({ width: 200, height: 200 });
  });
});

/** A piece of so many scenes in which nothing moves: a panel for each on its storyboard. */
const still = (scenes: number): string => `project "t" 1080x1920 @30\n${Array.from({ length: scenes }, (_, i) => `scene s${i} for 1s:\n  rect 100 100\n`).join("")}`;

test("a frame on a sheet has its number, its time and its scene, or how that goes over into the next", async () => {
  const timeline = compiled(await project(FLAGS.replace("scene two for 1s:", "scene two for 1s transition wipe 0.3s:")));
  // The second scene begins on frame 7, and the first is over on 10. The third begins on 17.
  expect([6, 7, 9, 10, 17].map((frame) => captionOf(timeline, frame))).toEqual([
    { left: "6f 0.6s", right: "one" }, { left: "7f 0.7s", right: "wipe to two" }, { left: "9f 0.9s", right: "wipe to two" }, { left: "10f 1s", right: "two" }, { left: "17f 1.7s", right: "three" },
  ]);
});

describe("StillsPage", () => {
  test("draws the frames asked for, as large as the piece or as wide as is said", async () => {
    const session = await project();
    const stills = stillsOf(session);
    const [blue, red] = (await stills.frames(compiled(session), [25, 3])).map(read);
    expect([blue!.width, blue!.height]).toEqual([400, 200]);
    expect([flag(blue!, 5, 5), flag(red!, 5, 5)]).toEqual(["blue", "red"]);
    // Halfway through its second the square is in the middle.
    expect(at(blue!, 200, 100)).toEqual([255, 255, 255]);
    const [small] = (await stills.frames(compiled(session), [12], { width: 100 })).map(read);
    expect([small!.width, small!.height, flag(small!, 50, 25)]).toEqual([100, 50, "green"]);
    expect(await stills.frames(compiled(session), [])).toEqual([]);
    // All of that in one browser.
    expect(opened).toHaveBeenCalledTimes(1);
  }, 60_000);

  test("lays frames out on a sheet, each under its number, its time and its scene", async () => {
    const session = await project();
    const stills = stillsOf(session);
    const sheet = await stills.sheet(compiled(session), [0, 9, 10, 19, 20, 25, 29]);
    expect(sheet.type).toBe("image/png");
    const picture = read(sheet.picture);
    expect([picture.width, picture.height]).toEqual([sheet.width, sheet.height]);
    expect(Math.max(sheet.width, sheet.height)).toBeLessThanOrEqual(1568);
    // Seven pictures as large as they are, or nearly: in rows, the first one first, and what is left over empty.
    const { columns, rows, width, height, gap, strip } = sheet.plan;
    expect(columns * rows).toBeGreaterThanOrEqual(7);
    expect(width).toBeGreaterThan(300);
    const middle = (i: number): [number, number] => [gap + (i % columns) * (width + gap) + Math.round(width / 4), gap + Math.floor(i / columns) * (height + strip + gap) + strip + Math.round(height / 4)];
    const seen = Array.from({ length: columns * rows }, (_, i) => flag(picture, ...middle(i)));
    expect(seen).toEqual(["red", "red", "green", "green", "blue", "blue", "blue", ...Array<string>(columns * rows - 7).fill("none")]);
    // There is something written over each of them, at both ends, and nothing on them.
    const ink = (i: number, side: "left" | "right"): number => {
      const x0 = gap + (i % columns) * (width + gap) + (side === "left" ? 0 : Math.floor(width / 2));
      const y0 = gap + Math.floor(i / columns) * (height + strip + gap);
      let lit = 0;
      for (let y = y0; y < y0 + strip; y++) for (let x = x0; x < x0 + Math.floor(width / 2); x++) if (at(picture, x, y)[0]! > 120) lit++;
      return lit;
    };
    for (let i = 0; i < 7; i++) expect([ink(i, "left") > 40, ink(i, "right") > 20], String(i)).toEqual([true, true]);
    expect(ink(7, "left")).toBe(0);
  }, 60_000);

  test("a sheet that would be a large PNG is a JPEG", async () => {
    // A photograph is mostly noise to a PNG, and noise is all there is to this one. Every frame shows another part of it.
    const noise = new PNG({ width: 400, height: 1400 });
    for (let i = 0, seed = 1; i < noise.data.length; i++) {
      seed = (seed * 48271) % 2147483647;
      noise.data[i] = i % 4 === 3 ? 255 : seed & 255;
    }
    await writeFile(join(dir, "noise.png"), PNG.sync.write(noise));
    const session = await project('project "t" 400x200 @10\nimage photo = "noise.png"\nscene a for 12f:\n  repeat 12:\n    image photo at ($i * 1f) for 1f:\n      pos 200px (700px - $i * 100px)\n');
    const stills = stillsOf(session);
    const frames = Array.from({ length: 12 }, (_, i) => i);
    const { type, picture, width, height } = await stills.sheet(compiled(session), frames);
    expect(type).toBe("image/jpeg");
    expect([...picture.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    // Three bytes for each of its pixels are what the PNG would have come to. No photograph is as hard on a JPEG as this.
    expect(picture.length).toBeLessThan(width * height * 3 * 0.6);
    // A single frame is a PNG whatever is on it: whoever asks for one wants its pixels.
    expect(read((await stills.frames(compiled(session), [0]))[0]!).width).toBe(400);
  }, 60_000);

  test("what has changed in the piece is seen in the next picture, in the same browser and in under a second", async () => {
    const session = await project();
    const stills = stillsOf(session);
    const first = await stills.frames(compiled(session), [3]);
    expect(flag(read(first[0]!), 5, 5)).toBe("red");
    await script("piece.vs", FLAGS.replace("#ff0000", "#00ff00"));
    await session.refresh();
    const began = performance.now();
    const second = await stills.frames(compiled(session), [3]);
    const took = performance.now() - began;
    expect(flag(read(second[0]!), 5, 5)).toBe("green");
    expect(opened).toHaveBeenCalledTimes(1);
    expect(took).toBeLessThan(1000);
  }, 60_000);

  test("the images of a piece are in its pictures", async () => {
    const { dir: folder } = await tempProject();
    made.push(folder);
    await writeFile(join(folder, "with.vs"), 'project "t" 200x200 @10\nimage still = "media/still.png"\nscene a for 1s:\n  bg #000000\n  image still:\n    pos 100px 100px\n');
    const session = await Session.open(join(folder, "with.vs"), tc);
    const timeline = compiled(session);
    expect(Object.keys(timeline.sources)).toHaveLength(1);
    const [picture] = (await stillsOf(session).frames(timeline, [0])).map(read);
    // As large as it is, its middle at 100, 100: each place has the colour that the file has there.
    const file = read(await readFile(join(folder, "media", "still.png")));
    let apart = 0;
    for (let y = 4; y < 200; y += 8) {
      for (let x = 4; x < 200; x += 8) {
        const there = at(file, x + file.width / 2 - 100, y + file.height / 2 - 100);
        if (at(picture!, x, y).some((c, i) => Math.abs(c - there[i]!) > 3)) apart++;
      }
    }
    expect(apart).toBe(0);
  }, 60_000);

  test("calls are answered one after another, each with what it asked for", async () => {
    const session = await project();
    const stills = stillsOf(session);
    const timeline = compiled(session);
    const answers = await Promise.all([stills.frames(timeline, [3]), stills.sheet(timeline, [13]), stills.frames(timeline, [23, 13])]);
    expect(answers[0].map((png) => flag(read(png), 5, 5))).toEqual(["red"]);
    expect(flag(read(answers[1].picture), 60, 60)).toBe("green");
    expect(answers[2].map((png) => flag(read(png), 5, 5))).toEqual(["blue", "green"]);
    expect(opened).toHaveBeenCalledTimes(1);
  }, 60_000);

  test("draws the storyboard, a sheet after another, in the browser that draws the frames", async () => {
    const session = await project(still(13));
    const stills = stillsOf(session);
    const [frames, sheets] = await Promise.all([stills.frames(compiled(session), [3], { width: 90 }), stills.board(compiled(session))]);
    expect(frames).toHaveLength(1);
    // Eight panels in two rows of four, and one and four more.
    expect(sheets.map((png) => read(png).width)).toEqual([1428, 1428]);
    expect(read(sheets[0]!).data.subarray(0, 4)).toEqual(Buffer.from([243, 239, 230, 255]));
    expect(sheets[0]!.equals(sheets[1]!)).toBe(false);
    // Of another piece, its own.
    await script("piece.vs", still(1));
    await session.refresh();
    expect((await stills.board(compiled(session))).map((png) => read(png).width)).toEqual([384]);
    await script("piece.vs", still(0));
    await session.refresh();
    expect(await stills.board(compiled(session))).toEqual([]);
    expect(opened).toHaveBeenCalledTimes(1);
    // There are only so many numbers for the files.
    await script("piece.vs", still(800));
    await session.refresh();
    expect((await errorOf(stills.board(compiled(session)))).message).toBe("X204 the storyboard could not be drawn: the piece has 800 panels on 100 sheets, and a storyboard has room for 99");
  }, 90_000);

  test("a storyboard that is called off ends with the sheet it is at", async () => {
    const session = await project();
    const code = `let calls = 0;
      window.vsStills = {
        board: async (piece, sheet) => { calls++; await new Promise((done) => setTimeout(done, 150)); return { data: btoa(String(sheet)), of: 40 }; },
        frames: async () => [btoa(String(calls))],
      };
      document.title = "vs:done";`;
    const stills = stillsOf(session, { editorDir: await stubEditor(code) });
    const asked = async (): Promise<number> => Number((await stills.frames(compiled(session), [0]))[0]!.toString());
    expect(await asked()).toBe(0);
    const stop = new AbortController();
    const work = errorOf(stills.board(compiled(session), { signal: stop.signal }));
    const pause = (ms: number): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, ms));
    await pause(400);
    stop.abort(new Error("enough"));
    expect((await work).message).toBe("enough");
    const calls = await asked();
    expect(calls).toBeGreaterThan(0);
    expect(calls).toBeLessThan(40);
    await pause(500);
    expect(await asked()).toBe(calls);
    expect(opened).toHaveBeenCalledTimes(1);
  }, 60_000);

  test("the browser goes some time after the last picture, and another one comes for the next", async () => {
    const session = await project();
    const argument = mark();
    const stills = stillsOf(session, { keepMs: 700, extraArgs: [argument] });
    await stills.frames(compiled(session), [3]);
    await vi.waitFor(async () => expect(await processesWith(argument)).toEqual([]), { timeout: 45_000, interval: 300 });
    expect(flag(read((await stills.frames(compiled(session), [13]))[0]!), 5, 5)).toBe("green");
    expect(opened).toHaveBeenCalledTimes(2);
    await stills.close();
    expect(await processesWith(argument)).toEqual([]);
    // It is over then, and says so.
    expect((await errorOf(stills.frames(compiled(session), [3]))).message).toMatch(/closed/);
  }, 90_000);

  test("a browser that takes its time to go holds nobody up but whoever closes the page", async () => {
    const session = await project();
    const real = opened.getMockImplementation()!;
    let go!: () => void;
    const held = new Promise<void>((resolve) => (go = resolve));
    opened.mockImplementationOnce(async (...args) => {
      const one = await real(...args);
      return { ...one, close: () => held.then(one.close) };
    });
    const stills = stillsOf(session, { keepMs: 100 });
    const pause = (ms: number): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, ms));
    await stills.frames(compiled(session), [3]);
    await pause(400);
    expect(flag(read((await stills.frames(compiled(session), [13]))[0]!), 5, 5)).toBe("green");
    expect(opened).toHaveBeenCalledTimes(2);
    let closed = false;
    const closing = stills.close().then(() => (closed = true));
    await pause(400);
    expect(closed).toBe(false);
    go();
    await closing;
  }, 60_000);

  test("a browser that has died meanwhile is replaced without a word", async () => {
    const session = await project();
    const argument = mark();
    const stills = stillsOf(session, { extraArgs: [argument] });
    await stills.frames(compiled(session), [3]);
    for (const pid of await processesWith(argument)) {
      try {
        process.kill(pid);
      } catch {
        // It went with the one before.
      }
    }
    expect(flag(read((await stills.frames(compiled(session), [13]))[0]!), 5, 5)).toBe("green");
    expect(opened).toHaveBeenCalledTimes(2);
  }, 90_000);

  test("a call can be called off while it waits and while it is being drawn, and the next one is not disturbed", async () => {
    const session = await project();
    const stills = stillsOf(session);
    const timeline = compiled(session);
    const gone = new AbortController();
    gone.abort(new Error("no longer wanted"));
    expect((await errorOf(stills.frames(timeline, [3], { signal: gone.signal }))).message).toBe("no longer wanted");
    expect(opened).not.toHaveBeenCalled();
    const [one, two] = [new AbortController(), new AbortController()];
    const first = errorOf(stills.frames(timeline, Array.from({ length: 30 }, (_, i) => i), { signal: one.signal }));
    const second = errorOf(stills.frames(timeline, [3], { signal: two.signal }));
    two.abort(new Error("not this one either"));
    // The one that waits does not have to wait for its turn to say so.
    expect((await second).message).toBe("not this one either");
    one.abort(new Error("enough"));
    expect((await first).message).toBe("enough");
    expect(flag(read((await stills.frames(timeline, [13]))[0]!), 5, 5)).toBe("green");
    expect(opened).toHaveBeenCalledTimes(1);
  }, 60_000);

  test("closing it ends what is under way and leaves no browser", async () => {
    const session = await project();
    const argument = mark();
    const stills = stillsOf(session, { extraArgs: [argument] });
    const work = errorOf(stills.frames(compiled(session), Array.from({ length: 30 }, (_, i) => i)));
    await vi.waitFor(() => expect(opened).toHaveBeenCalled(), { timeout: 20_000, interval: 5 });
    await stills.close();
    expect((await work).message).toMatch(/closed/);
    expect(await processesWith(argument)).toEqual([]);
    await stills.close(); // a second time is harmless
  }, 60_000);

  test("a page that fails says why, one that says nothing is given up on, and one that is not built is named", async () => {
    const session = await project();
    const timeline = compiled(session);
    const failing = await errorOf(stillsOf(session, { editorDir: await stubEditor('document.title = "vs:error no WebGL here";') }).frames(timeline, [0]));
    expect(failing).toBeInstanceOf(VsError);
    expect(failing.message).toBe("X204 the frames could not be drawn: no WebGL here");
    const silent = await errorOf(stillsOf(session, { editorDir: await stubEditor(""), timeoutMs: 1000 }).frames(timeline, [0]));
    expect(silent.message).toMatch(/^X204 the frames could not be drawn: .* not done after 1 second/);
    const broken = 'window.vsStills = { frames: async () => { throw new Error("the GPU ran out of memory"); } }; document.title = "vs:done";';
    const said = await errorOf(stillsOf(session, { editorDir: await stubEditor(broken) }).frames(timeline, [0]));
    expect(said.message).toBe("X204 the frames could not be drawn: the GPU ran out of memory");
    const stuck = 'window.vsStills = { frames: () => new Promise(() => {}) }; document.title = "vs:done";';
    const hung = await errorOf(stillsOf(session, { editorDir: await stubEditor(stuck), timeoutMs: 1000 }).frames(timeline, [0]));
    expect(hung.message).toMatch(/^X204 the frames could not be drawn: .* not done after 1 second/);
    const nowhere = join(dir, "nothing");
    await mkdir(nowhere);
    expect((await errorOf(stillsOf(session, { editorDir: nowhere }).frames(timeline, [0]))).message).toMatch(/^X204 the frames could not be drawn: .*not built.*npm run build/);
    // Whatever was asked for is what could not be drawn.
    expect((await errorOf(stillsOf(session, { editorDir: nowhere }).board(timeline))).message).toMatch(/^X204 the storyboard could not be drawn: .*not built/);
  }, 120_000);
});

describe("vs frame", () => {
  async function run(...args: string[]): Promise<{ code: number; lines: string[] }> {
    const lines: string[] = [];
    const code = await main([...args, "--data", dataDir], (line) => lines.push(line));
    return { code, lines };
  }
  const outDir = (): string => join(dir, ".videoscript", "out");

  test("draws one frame of a script as a picture, without a render, and prints which one and where it is", async () => {
    const file = await script("piece.vs", FLAGS);
    const r = await run("frame", file, "@two.start+3f");
    const path = join(outDir(), "Three flags-frame-13.png");
    expect(r).toEqual({ code: 0, lines: ["frame 13 (1.3s)", path] });
    const picture = read(await readFile(path));
    expect([picture.width, picture.height, flag(picture, 5, 5)]).toEqual([400, 200, "green"]);
    // It knows its own pictures again, and replaces them.
    expect(await madeBy(path)).toBe("ours");
    expect((await run("frame", file, "1.3s")).code).toBe(0);
    expect(await readdir(outDir())).toEqual(["Three flags-frame-13.png"]);
  }, 60_000);

  test("-o puts it elsewhere, but not over a picture that is not ours", async () => {
    const file = await script("piece.vs", FLAGS);
    const path = join(dir, "deep", "one.png");
    expect(await run("frame", file, "0f", "-o", path)).toEqual({ code: 0, lines: ["frame 0 (0s)", path] });
    expect(flag(read(await readFile(path)), 5, 5)).toBe("red");
    await writeFile(path, PNG.sync.write(new PNG({ width: 2, height: 2 })));
    opened.mockClear();
    const refused = await run("frame", file, "0f", "-o", path);
    expect(refused.code).toBe(2);
    expect(refused.lines[0]).toMatch(/^X003 .*did not make/);
    // That was known before anything was drawn.
    expect(opened).not.toHaveBeenCalled();
    const jpg = await run("frame", file, "0f", "-o", "one.jpg");
    expect(jpg.code).toBe(2);
    expect(jpg.lines[0]).toBe('a frame is a PNG: "-o" takes a path that ends in .png, not "one.jpg"');
  }, 60_000);

  test("a time that is not in the piece, and a script that does not compile, are said before a browser is opened", async () => {
    const file = await script("piece.vs", FLAGS);
    expect(await run("frame", file, "3.5s")).toEqual({ code: 2, lines: ['"3.5s" is frame 35, and the piece has the frames 0 to 29'] });
    // The end of the piece is where nothing comes after its last frame.
    expect((await run("frame", file, "end")).lines[0]).toBe("frame 29 (2.9s)");
    opened.mockClear();
    expect((await run("frame", file, "@nowhere")).code).toBe(2);
    const broken = await script("broken.vs", FLAGS.replace("bg #ff0000", "bgg #ff0000"));
    const r = await run("frame", broken, "0f");
    expect(r.code).toBe(1);
    expect(r.lines[0]).toMatch(/^E202 broken\.vs:3:3 /);
    const empty = await script("empty.vs", 'project "t" 400x200 @10\n');
    expect(await run("frame", empty, "0f")).toEqual({ code: 1, lines: ["X103 nothing to draw: the piece has no scenes"] });
    expect((await run("frame", file)).lines[0]).toMatch(/takes a file and a time/);
    expect(opened).not.toHaveBeenCalled();
    expect(existsSync(join(outDir(), "Three flags-frame-0.png"))).toBe(false);
  }, 60_000);
});
