import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PNG } from "pngjs";
import { build } from "vite";
import type { Layer, Timeline } from "@videoscript/lang";
// By file, not by package: the package's index also loads the command line, which nothing here needs.
import { segmentFile, startServer, type ServerHandle, type StatePayload } from "../../packages/media/src/server.js";
import { Session } from "../../packages/media/src/session.js";
import { findToolchain } from "../../packages/media/src/toolchain.js";
import { builtEditor } from "../helpers/editor.js";
import { tempProject } from "../helpers/project.js";
import { count, differing, type Picture } from "./helpers.js";

// The editor: index.html as it is built, on the real server, on a copy of the fixture project
// (tests/fixtures/mini.vs: three 2-second scenes at 30 fps, 1080x1920, with music).
//
// What the page says is read from its text, and what it shows from a picture of it. Whatever has a
// `data-vs` name is found by that name; the names are the page's promise to its tests.

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const FONTS = join(ROOT, "packages", "engine", "assets", "fonts");
/** The fixture's length in frames. */
const FRAMES = 180;

let editorDir: string;
let project: { dir: string; entry: string };
let server: ServerHandle | null = null;
/** The one that the server serves. */
let session: Session;
/** What went wrong in the page that no test asked for. Looked at after every test. */
let faults: string[] = [];

test.use({ viewport: { width: 1280, height: 800 } });

test.beforeAll(() => {
  test.setTimeout(120_000);
  editorDir = builtEditor("index.html");
});
test.beforeEach(async ({ page }) => {
  project = await tempProject();
  faults = [];
  page.on("pageerror", (err) => faults.push(err.message));
});
test.afterEach(async ({ page }) => {
  // The page first: it would start to look for a server that is gone.
  await page.close();
  await server?.close();
  server = null;
  await rm(project.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  expect(faults, "errors nobody caught in the page").toEqual([]);
});

/** Serves the project the way `vs serve` does, watching its folder. */
async function serve(port = 0, dir = editorDir): Promise<ServerHandle> {
  const dataDir = process.env.VIDEOSCRIPT_DATA || process.env.CLAUDE_PLUGIN_DATA || join(ROOT, ".vsdata");
  session = await Session.open(project.entry, findToolchain(dataDir));
  server = await startServer({ session, port, editorDir: dir, fontsDir: FONTS });
  return server;
}

const vs = (page: Page, name: string): Locator => page.locator(`[data-vs="${name}"]`);

/** Serves the project and opens the editor on it, once it has been told what the project is. */
async function open(page: Page, dir = editorDir): Promise<void> {
  await page.goto((await serve(0, dir)).url);
  await expect(vs(page, "status")).toContainText("Revision 1");
}

/** Writes the project's file with one change made to it. */
async function save(change: (text: string) => string): Promise<void> {
  const text = await readFile(project.entry, "utf8");
  const next = change(text);
  expect(next, "the change has to change something").not.toBe(text);
  await writeFile(project.entry, next);
}

/** The frame the page says it is on. */
async function frameOf(page: Page): Promise<number> {
  const said = /frame (\d+)/.exec((await vs(page, "timecode").textContent()) ?? "");
  expect(said, "the timecode names a frame").not.toBeNull();
  return Number(said![1]);
}

/** What is on a part of the page, in its own pixels. */
async function look(part: Locator): Promise<Picture> {
  const { width, height, data } = PNG.sync.read(await part.screenshot());
  return { width, height, bytes: data };
}

/** The signal orange of the fixture's square. It is thousands of pixels large here; the still of scene two has some twenty of about that colour. */
const isOrange = (r: number, g: number, b: number): boolean => r > 220 && g > 60 && g < 130 && b < 90;
/** A grey: the fixture's paper has a trace of yellow, 10 levels at most. */
const isGrey = (r: number, g: number, b: number): boolean => Math.max(r, g, b) - Math.min(r, g, b) <= 10;

/** How many pixels of the preview are the orange of the square. */
const orange = async (page: Page): Promise<number> => count((await look(vs(page, "player"))).bytes, isOrange);

const isPlaying = async (page: Page): Promise<boolean> => (await vs(page, "play").getAttribute("aria-label"))!.startsWith("Pause");

/** Where a frame is on the page: the middle of the playhead has to be there when it is on that frame. */
async function xOf(page: Page, frame: number, frames = FRAMES): Promise<number> {
  const box = (await vs(page, "timeline").boundingBox())!;
  return box.x + (frame / frames) * box.width;
}
async function playheadX(page: Page): Promise<number> {
  const box = (await vs(page, "playhead").boundingBox())!;
  return box.x + box.width / 2;
}

// ---------------------------------------------------------------------------
// The player and the playhead
// ---------------------------------------------------------------------------

test("the player shows the first frame", async ({ page }) => {
  await open(page);
  await expect.poll(async () => {
    const { bytes } = await look(vs(page, "player"));
    return new Set(Array.from({ length: bytes.length / 4 }, (_, i) => bytes.slice(i * 4, i * 4 + 3).join())).size;
  }, { timeout: 5000 }).toBeGreaterThan(1);
  // And it is the first frame: the square, at 20% of the width.
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  expect(await frameOf(page)).toBe(0);
  // In the shape of the piece, whole, in the space there is for it.
  const box = (await vs(page, "player").boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(1080 / 1920, 2);
  expect(box.height).toBeGreaterThan(300);
});

test("space plays and the timecode advances", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Space");
  await expect.poll(() => frameOf(page)).toBeGreaterThan(5);
  expect(await isPlaying(page)).toBe(true);
  const at = await frameOf(page);
  await expect.poll(() => frameOf(page)).toBeGreaterThan(at + 5);
  // The playhead goes with it.
  expect(await playheadX(page)).toBeGreaterThan(await xOf(page, at));
  await page.keyboard.press("Space");
  await expect.poll(() => isPlaying(page)).toBe(false);
  const stopped = await frameOf(page);
  await page.waitForTimeout(200);
  expect(await frameOf(page)).toBe(stopped);
});

test("playback stops on the last frame, and the button plays again from the start", async ({ page }) => {
  await open(page);
  await page.mouse.click(await xOf(page, 165), (await vs(page, "timeline").boundingBox())!.y + 60);
  await vs(page, "play").click();
  await expect.poll(() => frameOf(page), { timeout: 5000 }).toBe(FRAMES - 1);
  await expect.poll(() => isPlaying(page)).toBe(false);
  await vs(page, "play").click();
  await expect.poll(() => frameOf(page)).toBeLessThan(100);
  expect(await isPlaying(page)).toBe(true);
});

test("clicking the timeline seeks", async ({ page }) => {
  await open(page);
  const box = (await vs(page, "timeline").boundingBox())!;
  for (const [share, down] of [[0.25, 8], [0.8, 60], [0.5, 100]] as const) {
    await page.mouse.click(box.x + box.width * share, box.y + down);
    await expect.poll(async () => Math.abs((await frameOf(page)) - share * FRAMES), `at ${share}`).toBeLessThanOrEqual(1);
    expect(Math.abs((await playheadX(page)) - (box.x + box.width * share))).toBeLessThan(box.width / FRAMES + 1);
  }
  // Seconds, as the file has them: frame 90 is second 3.
  await expect(vs(page, "timecode")).toContainText("00:03.00");
  // The picture follows: the square is not in scene two, whose still has a few orange pixels of its own.
  await expect.poll(() => orange(page)).toBeLessThan(100);
});

test("the playhead can be dragged, past either end too", async ({ page }) => {
  await open(page);
  const box = (await vs(page, "timeline").boundingBox())!;
  const head = (await vs(page, "playhead").boundingBox())!;
  await page.mouse.move(head.x + head.width / 2, head.y + 6);
  await page.mouse.down();
  const seen: number[] = [];
  for (const share of [0.2, 0.4, 0.6]) {
    await page.mouse.move(box.x + box.width * share, box.y + 6, { steps: 5 });
    await expect.poll(async () => Math.abs((await frameOf(page)) - share * FRAMES)).toBeLessThanOrEqual(1);
    seen.push(await frameOf(page));
  }
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  // Off the timeline and off the page's middle: the drag goes on, held to the piece.
  await page.mouse.move(box.x + box.width + 200, box.y - 300, { steps: 3 });
  await expect.poll(() => frameOf(page)).toBe(FRAMES - 1);
  await page.mouse.move(20, box.y - 300, { steps: 3 });
  await expect.poll(() => frameOf(page)).toBe(0);
  await page.mouse.up();
  // Let go of, it stays.
  await page.mouse.move(box.x + box.width * 0.5, box.y + 6);
  await page.waitForTimeout(100);
  expect(await frameOf(page)).toBe(0);
  expect(await isPlaying(page)).toBe(false);
});

test("the grip is whole on the first and the last frame, and can be taken by either half", async ({ page }) => {
  await open(page);
  for (const key of ["Home", "End"]) {
    await page.keyboard.press(key);
    const head = (await vs(page, "playhead").boundingBox())!;
    const hit = await page.evaluate(([x, y, w]) => [3, w! - 3].map((dx) => document.elementFromPoint(x! + dx, y! + 5)?.closest("[data-vs]")?.getAttribute("data-vs")), [head.x, head.y, head.width]);
    expect(hit, key).toEqual(["playhead", "playhead"]);
  }
});

test("a drag while playing holds the picture, and playback goes on from where it is let go", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Space");
  await expect.poll(() => frameOf(page)).toBeGreaterThan(3);
  const box = (await vs(page, "timeline").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + 8);
  await page.mouse.down();
  await expect.poll(() => frameOf(page)).toBe(90);
  await page.waitForTimeout(250);
  expect(await frameOf(page)).toBe(90);
  await page.mouse.up();
  await expect.poll(() => frameOf(page)).toBeGreaterThan(92);
  expect(await isPlaying(page)).toBe(true);
});

test("a drag that is let go of on the storyboard does not start the piece where nobody can see it", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Space");
  await expect.poll(() => frameOf(page)).toBeGreaterThan(3);
  const box = (await vs(page, "timeline").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + 8);
  await page.mouse.down();
  await expect.poll(() => frameOf(page)).toBe(90);
  await page.keyboard.press("b");
  await expect(vs(page, "board")).toBeVisible();
  await page.mouse.up();
  await page.waitForTimeout(300);
  await page.keyboard.press("t");
  expect(await isPlaying(page)).toBe(false);
  expect(await frameOf(page)).toBe(90);
});

// ---------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------

test("arrows step one frame, Home and End go to the ends, B and T switch views", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowLeft");
  expect(await frameOf(page)).toBe(0);
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  expect(await frameOf(page)).toBe(3);
  await page.keyboard.press("ArrowLeft");
  expect(await frameOf(page)).toBe(2);
  await page.keyboard.press("End");
  expect(await frameOf(page)).toBe(FRAMES - 1);
  await page.keyboard.press("ArrowRight");
  expect(await frameOf(page)).toBe(FRAMES - 1);
  await page.keyboard.press("Home");
  expect(await frameOf(page)).toBe(0);

  await page.keyboard.press("b");
  await expect(vs(page, "board")).toBeVisible();
  await expect(vs(page, "player")).toBeHidden();
  await page.keyboard.press("T"); // with Caps Lock on, say
  await expect(vs(page, "player")).toBeVisible();
  await expect(vs(page, "board")).toBeHidden();
});

test("a key held with Ctrl, Alt or the Windows key is not the editor's", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowRight");
  for (const chord of ["Control+ArrowRight", "Alt+ArrowRight", "Meta+ArrowRight", "Control+b", "Alt+b", "Control+Space", "Alt+Space", "Control+Home"]) await page.keyboard.press(chord);
  await page.waitForTimeout(150);
  expect(await frameOf(page)).toBe(1);
  expect(await isPlaying(page)).toBe(false);
  await expect(vs(page, "player")).toBeVisible();
});

test("space on a button that has the focus presses that button, once, and does nothing else", async ({ page }) => {
  await open(page);
  // The play button: pressed by the page's key and by the button's own, it would stop again at once.
  await vs(page, "play").focus();
  await page.keyboard.press("Space");
  await expect.poll(() => frameOf(page)).toBeGreaterThan(3);
  expect(await isPlaying(page)).toBe(true);
  await page.keyboard.press("Space");
  await expect.poll(() => isPlaying(page)).toBe(false);
  // Another button: it is that one's.
  await vs(page, "tab-board").focus();
  await page.keyboard.press("Space");
  await expect(vs(page, "board")).toBeVisible();
  await page.keyboard.press("t");
  expect(await isPlaying(page)).toBe(false);
});

test("a button clicked with the mouse does not keep the space key for itself", async ({ page }) => {
  await open(page);
  await vs(page, "tab-board").click();
  await vs(page, "tab-timeline").click();
  await page.keyboard.press("Space");
  await expect.poll(() => isPlaying(page)).toBe(true);
  await expect.poll(() => frameOf(page)).toBeGreaterThan(3);
});

test("on the storyboard, where there is no playhead to see, space and the arrows leave it alone", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect.poll(() => isPlaying(page)).toBe(true);
  // Going to the board stops playback: nobody would see it.
  await page.keyboard.press("b");
  await expect.poll(() => isPlaying(page)).toBe(false);
  const at = await frameOf(page);
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("t");
  await page.waitForTimeout(100);
  expect(await frameOf(page)).toBe(at);
  expect(await isPlaying(page)).toBe(false);
});

// ---------------------------------------------------------------------------
// Saves
// ---------------------------------------------------------------------------

test("a save is drawn before its frames are hashed, and what it changed is lit once they are", async ({ page }) => {
  await open(page);
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  // The light stays on, so that there is time to look at it.
  await page.addStyleTag({ content: ".washes i { animation-play-state: paused !important; }" });
  // The server hears that the frames are hashed when this test says so.
  let hashed = (): void => undefined;
  const held = new Promise<void>((resolve) => (hashed = resolve));
  session.refresh = async (...asked) => {
    const state = await Session.prototype.refresh.apply(session, asked);
    await held;
    return state;
  };
  await save((text) => text.replace('intent "a square slides in":\n', 'intent "a square slides in":\n  saturation 0%\n'));
  await expect(vs(page, "status")).toContainText("Revision 2");
  await expect.poll(() => orange(page)).toBe(0);
  const wash = page.locator(".washes i");
  await expect(wash).toHaveCount(0);

  hashed();
  await expect(wash).toHaveCount(1);
  // The first two of the six seconds.
  const [lit, lanes] = [(await wash.boundingBox())!, (await vs(page, "timeline").boundingBox())!];
  expect(Math.abs(lit.x - lanes.x)).toBeLessThan(1.5);
  expect(lit.width / lanes.width).toBeCloseTo(1 / 3, 2);
});

test("saving the file hot-reloads the picture", async ({ page }) => {
  await open(page);
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  await save((text) => text.replace('intent "a square slides in":\n', 'intent "a square slides in":\n  saturation 0%\n'));
  await expect(vs(page, "status")).toContainText("Revision 2");
  await expect.poll(() => orange(page)).toBe(0);
  // Grey, and still there: not a picture that has gone.
  const { bytes } = await look(vs(page, "player"));
  expect(count(bytes, (r, g, b) => !isGrey(r, g, b))).toBe(0);
  expect(count(bytes, (r) => r < 200)).toBeGreaterThan(100);
});

test("a broken save lists the diagnostic and keeps the picture", async ({ page }) => {
  await open(page);
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  await expect(vs(page, "diagnostics")).not.toContainText("E111");
  await save((text) => `${text}wibble\n`);
  await expect(vs(page, "diagnostics")).toContainText("E111");
  // Where it is, and that the picture is not of what is on the disk.
  const lines = (await readFile(project.entry, "utf8")).split("\n").length - 1;
  await expect(vs(page, "diagnostics")).toContainText(`${lines}:1`);
  await expect(vs(page, "diagnostics")).toContainText("last version that did");
  await expect(vs(page, "status")).toContainText("Revision 1");
  await expect(vs(page, "status")).toContainText("1 error");
  expect(await orange(page)).toBeGreaterThan(100);
  await expect(vs(page, "empty")).toBeHidden();
  // It can still be played and moved.
  await page.keyboard.press("ArrowRight");
  expect(await frameOf(page)).toBe(1);
  // Put right, it goes away.
  await save((text) => text.replace("wibble\n", ""));
  await expect(vs(page, "diagnostics")).not.toContainText("E111");
  await expect(vs(page, "status")).not.toContainText("error");
});

test("a file emptied or cut short by a save never blanks the page", async ({ page }) => {
  await open(page);
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  const whole = await readFile(project.entry, "utf8");
  await writeFile(project.entry, "");
  await expect(vs(page, "status")).toContainText("error");
  expect(await orange(page)).toBeGreaterThan(100);
  await writeFile(project.entry, whole.slice(0, whole.indexOf("fill signal") + 3));
  await page.waitForTimeout(300);
  expect(await orange(page)).toBeGreaterThan(100);
  await writeFile(project.entry, whole);
  await expect(vs(page, "status")).not.toContainText("error");
  expect(await orange(page)).toBeGreaterThan(100);
});

test("a file that cannot be read is said to be that, at the same revision, until it can", async ({ page }) => {
  await open(page);
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  await rename(project.entry, `${project.entry}.away`);
  await expect(vs(page, "diagnostics")).toContainText("X002", { timeout: 10_000 });
  await expect(vs(page, "status")).toContainText("Revision 1");
  expect(await orange(page)).toBeGreaterThan(100);
  await rename(`${project.entry}.away`, project.entry);
  await expect(vs(page, "diagnostics")).not.toContainText("X002", { timeout: 10_000 });
});

test("two quick saves end on the newest picture", async ({ page }) => {
  await open(page);
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  const isBlue = (r: number, g: number, b: number): boolean => b > 200 && r < 60 && g < 60;
  const isGreen = (r: number, g: number, b: number): boolean => g > 150 && r < 60 && b < 60;
  await save((text) => text.replace("signal #ff5b2e", "signal #1010ee"));
  await page.waitForTimeout(120); // past the server's 80 ms: two states, not one
  await save((text) => text.replace("signal #1010ee", "signal #10bb10"));
  await expect.poll(async () => count((await look(vs(page, "player"))).bytes, isGreen)).toBeGreaterThan(100);
  await page.waitForTimeout(400);
  const { bytes } = await look(vs(page, "player"));
  expect(count(bytes, isGreen)).toBeGreaterThan(100);
  expect(count(bytes, isBlue)).toBe(0);
});

test("the playhead keeps its frame through a save, paused and playing", async ({ page }) => {
  await open(page);
  const box = (await vs(page, "timeline").boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.3, box.y + 8);
  await expect.poll(() => frameOf(page)).toBe(54);
  await save((text) => text.replace("signal #ff5b2e", "signal #1010ee"));
  await expect(vs(page, "status")).toContainText("Revision 2");
  expect(await frameOf(page)).toBe(54);

  // Every frame the page names while it plays through a save: they only go up.
  await page.evaluate(() => {
    const seen: number[] = ((window as unknown as { seen: number[] }).seen = []);
    const code = document.querySelector('[data-vs="timecode"]')!;
    new MutationObserver(() => seen.push(Number(/frame (\d+)/.exec(code.textContent!)![1]))).observe(code, { childList: true, characterData: true, subtree: true });
  });
  await page.keyboard.press("Space");
  await expect.poll(() => frameOf(page)).toBeGreaterThan(65);
  await save((text) => text.replace("signal #1010ee", "signal #10bb10"));
  await expect(vs(page, "status")).toContainText("Revision 3");
  const at = await frameOf(page);
  expect(await isPlaying(page)).toBe(true);
  await expect.poll(() => frameOf(page)).toBeGreaterThan(at + 5);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen.length).toBeGreaterThan(10);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
});

test("a piece made shorter than where the playhead is holds it to its new last frame", async ({ page }) => {
  await open(page);
  await page.keyboard.press("End");
  await save((text) => text.slice(0, text.indexOf("scene three")));
  await expect(vs(page, "status")).toContainText("Revision 2");
  await expect.poll(() => frameOf(page)).toBe(119);
  expect(Math.abs((await playheadX(page)) - (await xOf(page, 119, 120)))).toBeLessThan(2);
});

// ---------------------------------------------------------------------------
// The server going away
// ---------------------------------------------------------------------------

test("when the server stops the page says so and keeps the picture; when it is back the page catches up", async ({ page }) => {
  await open(page);
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  const { port } = server!;
  await server!.close();
  await expect(vs(page, "status")).toContainText("Disconnected");
  await expect(vs(page, "status")).not.toContainText("Revision");
  // In words, with what to do about it.
  await expect(vs(page, "diagnostics")).toContainText("vs serve mini.vs");
  expect(await orange(page)).toBeGreaterThan(100);
  // What it has it can still show.
  await page.keyboard.press("ArrowRight");
  expect(await frameOf(page)).toBe(1);
  await page.waitForTimeout(1200); // some tries in vain

  // The file is changed while nobody serves it. The new server counts its revisions from 1, as the old one did.
  await save((text) => text.replace("signal #ff5b2e", "signal #1010ee"));
  const again = await serve(port);
  expect(again.port).toBe(port);
  await expect(vs(page, "status")).toContainText("Revision 1", { timeout: 10_000 });
  await expect.poll(() => orange(page)).toBe(0);
  await expect(vs(page, "diagnostics")).not.toContainText("vs serve");
  // And it is live again.
  await save((text) => text.replace("signal #1010ee", "signal #ff5b2e"));
  await expect(vs(page, "status")).toContainText("Revision 2");
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
});

test("a server that comes back on a broken file does not take the picture away", async ({ page }) => {
  await open(page);
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  const { port } = server!;
  await server!.close();
  await save((text) => `${text}wibble\n`);
  await serve(port);
  await expect(vs(page, "diagnostics")).toContainText("E111", { timeout: 10_000 });
  expect(await orange(page)).toBeGreaterThan(100);
  await expect(vs(page, "empty")).toBeHidden();
});

test("the tries to reconnect come further and further apart", async ({ page }) => {
  await open(page);
  const tries: number[] = [];
  page.on("websocket", () => tries.push(Date.now()));
  await server!.close();
  await expect.poll(() => tries.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(5);
  const waits = tries.slice(1).map((t, i) => t - tries[i]!);
  // Each about twice the one before. The first is soon: a restart takes a second.
  expect(waits.at(-1)!).toBeGreaterThan(waits[0]! * 2);
  expect(waits[0]!).toBeLessThan(1500);
});

// ---------------------------------------------------------------------------
// The storyboard
// ---------------------------------------------------------------------------

/** How many different greys a panel's picture has: 0 while it has none. */
const drawn = (panel: Locator): Promise<number> => panel.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  const seen = new Set<number>();
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 255) seen.add(data[i]!);
  return seen.size;
});

test("the storyboard shows at least one panel per scene with its caption", async ({ page }) => {
  await open(page);
  await vs(page, "tab-board").click();
  await expect(vs(page, "panel")).toHaveCount(6); // one: start, pose (the move has settled by the pose); two: pose; three: start, pose, end
  const board = vs(page, "board");
  await expect(board).toContainText("a square slides in");
  await expect(board).toContainText("the picture and a title");
  await expect(board).toContainText("a slow push");
  await expect(board).toContainText("2.00s – 4.00s");
  // The words that are on screen in scene two.
  await expect(board).toContainText("MINI");
  // In reading order, each with its number, and every one with its picture.
  const panels = await vs(page, "panel").all();
  const places: { x: number; y: number }[] = [];
  for (const [i, panel] of panels.entries()) {
    await expect(panel).toContainText(String(i + 1));
    await expect.poll(() => drawn(panel), `panel ${i + 1}`).toBeGreaterThan(1);
    places.push((await panel.boundingBox())!);
  }
  for (const [i, place] of places.slice(1).entries()) {
    const before = places[i]!;
    expect(place.y > before.y + 1 || (Math.abs(place.y - before.y) <= 1 && place.x > before.x), `panel ${i + 2} comes after panel ${i + 1}`).toBe(true);
  }
  // Each says when it is, in the two ways the language writes a time.
  for (const [i, frame] of [0, 36, 96, 120, 156, 179].entries()) await expect(panels[i]!).toContainText(`${(frame / 30).toFixed(2)}s${frame}f`);
  // The square travels: an arrow with its name, on the first panel of its scene and no other.
  await expect(panels[0]!.locator("[data-arrow]")).toHaveCount(1);
  await expect(panels[0]!).toContainText("sq");
  await expect(panels[1]!.locator("[data-arrow]")).toHaveCount(0);
  // The camera moves in scene three: from its start to its pose, and from there to its end.
  for (const [i, panel] of panels.entries()) await expect(panel.locator("[data-camera]")).toHaveText(i === 3 || i === 4 ? "pushes in" : "");
  for (const [i, panel] of panels.entries()) await expect(panel.locator("[data-camera] svg")).toHaveCount(i === 3 || i === 4 ? 1 : 0);
});

/** Two scenes of two seconds, the second of which wipes in over the last second of the first. */
const WIPE = `project "wipe" 1080x1080 @30\nbg #f4f1ea\nscene one for 2s:\n  rect 300 300:  #sq\n    pos 20% 50% -> 80% 50% ease soft over 2s\nscene two for 2s transition wipe 1s:\n  ellipse 300 300:  #dot\n    fill #ff5b2e\n`;

test("the storyboard says how one scene goes over into the next, before its first panel and under it", async ({ page }) => {
  await writeFile(project.entry, WIPE);
  await open(page);
  await vs(page, "tab-board").click();
  const panels = await vs(page, "panel").all();
  const said = await Promise.all(panels.map(async (panel) => ((await panel.locator("[data-comes]").isVisible()) ? await panel.locator("[data-comes]").textContent() : null)));
  const at = said.findIndex((words) => words !== null);
  expect(said.filter((words) => words !== null)).toEqual(["transition wipe 1.00s"]);
  // Nothing moves in the second scene: it has one panel, of a time when it is the only one.
  await expect(panels[at]!).toContainText("2.60s78f");
  await expect(panels[at]!).toHaveAttribute("aria-label", /scene two.*transition wipe 1\.00s/i);
  await expect(page.locator("[data-coming]:visible")).toHaveCount(1);
  // The arrow is between the two pictures, half way up.
  const [arrow, picture, before] = await Promise.all([page.locator("[data-coming]:visible"), panels[at]!.locator("canvas"), panels[at - 1]!.locator("canvas")].map(async (part) => (await part.boundingBox())!));
  expect(arrow!.x + arrow!.width).toBeLessThan(picture!.x);
  expect(Math.abs(arrow!.y + arrow!.height / 2 - (picture!.y + picture!.height / 2))).toBeLessThan(1.5);
  if (before!.y === picture!.y) expect(arrow!.x).toBeGreaterThan(before!.x + before!.width);
});

test("a moment that the script has a note for has a panel of its own, with the note under it", async ({ page }) => {
  await writeFile(project.entry, 'project "still" 1080x1080 @30\nscene one for 2s:\n  rect 300 300\n  note "the whole scene"\n  note "<b>the hit</b>" at 21f\n');
  await open(page);
  await vs(page, "tab-board").click();
  await expect(vs(page, "panel")).toHaveCount(1);
  const panel = vs(page, "panel").first();
  await expect(panel).toContainText("0.70s21f");
  await expect(panel.locator("[data-said]")).toHaveText("<b>the hit</b>");
  await expect(panel).toHaveAttribute("aria-label", /0\.70s\. <b>the hit<\/b>\. Open/);
  await expect(vs(page, "board").locator(".about")).toHaveText("the whole scene");
});

test("the bar of the scenes shows where two of them are on, and which is the one of the playhead", async ({ page }) => {
  await writeFile(project.entry, WIPE);
  await open(page);
  // One is on from frame 0 to 60 and two from 30 to 90. The one is seen for more than half until frame 45.
  const name = page.locator(".scene-name");
  const seek = async (frame: number): Promise<void> => {
    const box = (await vs(page, "timeline").boundingBox())!;
    await page.mouse.click(await xOf(page, frame + 0.5, 90), box.y + 10);
    await expect.poll(() => frameOf(page)).toBe(frame);
  };
  /** The colours of the bar at a frame, from top to bottom, each once for as long as it goes on. */
  const bar = (frame: number): Promise<string[]> => page.locator('[data-vs="timeline"] canvas').evaluate((canvas: HTMLCanvasElement, at) => {
    const ratio = canvas.width / canvas.clientWidth;
    const px = (rule: string): number => parseFloat(getComputedStyle(canvas).getPropertyValue(rule)) * ratio;
    const tone = (rule: string): string => {
      const c = document.createElement("canvas").getContext("2d")!;
      c.fillStyle = getComputedStyle(canvas).getPropertyValue(rule);
      return c.fillStyle as string;
    };
    const names: Record<string, string> = { [tone("--band")]: "band", [tone("--band-here")]: "here" };
    const { data, height } = canvas.getContext("2d")!.getImageData(Math.round(((at + 0.5) / 90) * canvas.width), Math.round(px("--ruler") + 4 * ratio), 1, Math.round(px("--scenes") - 8 * ratio));
    const seen: string[] = [];
    for (let y = 0; y < height; y++) {
      const what = names[`#${[0, 1, 2].map((i) => data[y * 4 + i]!.toString(16).padStart(2, "0")).join("")}`];
      if (what !== undefined && seen.at(-1) !== what) seen.push(what);
    }
    return seen;
  }, frame);
  await seek(44);
  await expect(name).toHaveText("one");
  // Where both are on, the one that goes is over a slanted line and the one that comes under it.
  await expect.poll(() => bar(45)).toEqual(["here", "band"]);
  expect([await bar(28), await bar(62)]).toEqual([["here"], ["band"]]);
  await seek(45);
  await expect(name).toHaveText("two");
  await expect.poll(() => bar(45)).toEqual(["band", "here"]);
  await seek(75);
  await expect(name).toHaveText("two");
});

test("the storyboard says what turns, what stays unnamed, and what else moves", async ({ page }) => {
  // Eight squares that each go their own way, one of them without a name, and a hand that turns.
  const ways = Array.from({ length: 8 }, (_, i) => `  rect 90 90:${i === 7 ? "" : `  #go${i}`}\n    fill #0d0d0e\n    pos ${10 + i * 11}% 12% -> ${90 - i * 11}% ${20 + i * 9}% ease soft over 2s\n`).join("");
  await writeFile(project.entry, `project "ways" 1080x1080 @30\nbg #f4f1ea\nscene one for 2s:\n  rect 60 500:  #hand\n    fill #ff5b2e\n    rotate 0deg -> 240deg ease soft over 2s\n${ways}`);
  await open(page);
  await vs(page, "tab-board").click();
  const first = vs(page, "panel").first();
  await expect(first.locator("[data-turn]")).toHaveCount(1);
  await expect(first).toContainText(/hand \d+°/);
  // Six at most, and the others in words. What has no name has an arrow and is called nothing: never by the name the language gave it.
  await expect(first.locator("[data-arrow], [data-turn]")).toHaveCount(6);
  await expect(first.locator("[data-moving]")).toContainText(/^also moving: go\d/);
  await expect(vs(page, "board")).not.toContainText("one/");
});

test("a scene of seven panels goes on in a second row, and each of them is drawn", async ({ page }) => {
  await writeFile(project.entry, `project "long" 1080x1920 @30\nbg #f4f1ea\nscene long for 15s intent "it walks across":\n  rect 200 200:  #walker\n    fill #ff5b2e\n    pos 10% 50% -> 90% 50% ease linear over 15s\nscene short for 1s:\n  rect 300 300\n`);
  await open(page);
  await vs(page, "tab-board").click();
  await expect(vs(page, "panel")).toHaveCount(8);
  for (const [width, height] of [[1280, 800], [1920, 1080], [900, 700]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    const boxes = await Promise.all((await vs(page, "panel").all()).map(async (panel) => (await panel.boundingBox())!));
    // All as wide as each other, inside the board and in reading order.
    for (const [i, box] of boxes.entries()) {
      expect(Math.abs(box.width - boxes[0]!.width), `panel ${i + 1} at ${width}`).toBeLessThan(2);
      expect(box.x + box.width, `panel ${i + 1} at ${width}`).toBeLessThanOrEqual(width);
      const before = boxes[i - 1];
      if (before) expect(box.y > before.y + 1 || box.x >= before.x + before.width, `panel ${i + 1} at ${width}`).toBe(true);
    }
    expect(await spills(page), String(width)).toEqual([]);
    // What the scene is for is over its panels: under two rows of them nobody would find it.
    expect((await vs(page, "board").getByText("it walks across").boundingBox())!.y, String(width)).toBeLessThan(boxes[0]!.y);
  }
  // Five poses of one scene have one label: each has its own picture all the same, also after a save.
  const pictures = async (): Promise<string[]> => Promise.all((await vs(page, "panel").all()).slice(0, 7).map((panel) => panel.locator("canvas").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())));
  await expect.poll(async () => new Set(await pictures()).size, { timeout: 15_000 }).toBe(7);
  await save((text) => text.replace("200 200", "400 400"));
  await expect(vs(page, "status")).toContainText("Revision 2");
  await expect.poll(async () => new Set(await pictures()).size, { timeout: 15_000 }).toBe(7);
});

test("clicking a panel opens the timeline at its frame", async ({ page }) => {
  await open(page);
  await vs(page, "tab-board").click();
  await vs(page, "panel").nth(2).click();
  await expect(vs(page, "player")).toBeVisible();
  await expect(vs(page, "board")).toBeHidden();
  expect(await frameOf(page)).toBe(96);
  // And from the keyboard.
  await page.keyboard.press("b");
  await vs(page, "panel").nth(3).focus();
  await page.keyboard.press("Enter");
  await expect(vs(page, "player")).toBeVisible();
  expect(await frameOf(page)).toBe(120);
  await page.keyboard.press("ArrowRight");
  expect(await frameOf(page)).toBe(121);
});

test("a project with no motion opens on the storyboard", async ({ page }) => {
  await save((text) => text.replace("pos 20% 50% -> 50% 50% ease arrive over 20f", "pos 50% 50%").replace("  zoom 100% -> 120% ease soft\n", ""));
  await open(page);
  await expect(vs(page, "board")).toBeVisible();
  await expect(vs(page, "player")).toBeHidden();
  await expect(vs(page, "panel")).toHaveCount(3);
  for (const panel of await vs(page, "panel").all()) await expect.poll(() => drawn(panel)).toBeGreaterThan(1);
  // Until something moves: then the piece is animated, and the timeline is what to look at.
  await save((text) => text.replace("pos 50% 50%\n", "pos 20% 50% -> 50% 50% ease arrive over 20f\n"));
  await expect(vs(page, "player")).toBeVisible();
});

test("a view the user has chosen stays, whatever is saved", async ({ page }) => {
  await open(page);
  await page.keyboard.press("b");
  await save((text) => text.replace("signal #ff5b2e", "signal #1010ee"));
  await expect(vs(page, "status")).toContainText("Revision 2");
  await page.waitForTimeout(200);
  await expect(vs(page, "board")).toBeVisible();
});

test("the storyboard is drawn again after a save, and keeps its panels through a broken one", async ({ page }) => {
  await open(page);
  await page.keyboard.press("b");
  const first = vs(page, "panel").nth(1);
  await expect.poll(() => drawn(first)).toBeGreaterThan(1);
  /** How much of a panel's picture is darker than paper. */
  const dark = (): Promise<number> => first.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]! < 200) n++;
    return n / (data.length / 4);
  });
  const before = await dark();
  await save((text) => text.replace("rect 300 300", "rect 900 900"));
  await expect.poll(dark).toBeGreaterThan(before * 2);

  await save((text) => text.replace("a slow push", "a slower push") + "wibble\n");
  await expect(vs(page, "diagnostics")).toContainText("E111");
  await expect(vs(page, "panel")).toHaveCount(6);
  await expect(vs(page, "board")).toContainText("a slow push");
  expect(await drawn(first)).toBeGreaterThan(1);
  // Several saves on top of each other: a board that is overtaken is not a failure.
  for (let i = 0; i < 4; i++) {
    await save((text) => text.replace("wibble\n", "").replace(/rect \d+ \d+/, `rect ${300 + i * 10} 300`));
    await page.waitForTimeout(110);
  }
  await expect.poll(dark).toBeLessThan(before * 1.5);
  await expect(vs(page, "board")).not.toContainText("could not");
});

test("a board of more panels than one sheet holds is drawn whole", async ({ page }) => {
  await writeFile(project.entry, `project "many" 1920x1080 @30\nbg #f4f1ea\n${Array.from({ length: 30 }, (_, i) => `scene s${i} for 1s intent "card ${i}":\n  rect ${200 + i * 20} 300:\n    fill #0d0d0e\n`).join("")}`);
  await open(page);
  await expect(vs(page, "panel")).toHaveCount(30);
  await expect.poll(async () => (await Promise.all((await vs(page, "panel").all()).map(drawn))).filter((greys) => greys > 1).length, { timeout: 15_000 }).toBe(30);
});

test("a board that is overtaken by saves while it is drawn is not a failure", async ({ page }) => {
  await writeFile(project.entry, `project "many" 1920x1080 @30\nbg #f4f1ea\n${Array.from({ length: 40 }, (_, i) => `scene s${i} for 1s:\n  rect ${200 + i * 20} 300:\n    fill #0d0d0e\n`).join("")}`);
  const { url } = await serve();
  const state = (await (await fetch(`${url}/api/state`)).json()) as StatePayload;
  let push = (_revision: number): void => undefined;
  await page.routeWebSocket(/\/api\/live$/, (socket) => {
    push = (revision) => socket.send(JSON.stringify({ type: "state", ...state, revision, timeline: { ...state.timeline!, name: `version ${revision}` } }));
    push(1);
  });
  await page.goto(url);
  await expect(vs(page, "panel")).toHaveCount(40);
  // Everything the page ever says in an alert, and how many boards were called off.
  await page.evaluate(() => {
    const said: string[] = ((window as unknown as { said: string[] }).said = []);
    new MutationObserver(() => said.push(document.querySelector('[role="alert"]')!.textContent!)).observe(document.querySelector('[role="alert"]')!, { childList: true, characterData: true, subtree: true, attributes: true });
  });
  for (let revision = 2; revision <= 12; revision++) {
    push(revision);
    await page.waitForTimeout(25);
  }
  await expect(vs(page, "status")).toContainText("Revision 12");
  await expect.poll(async () => (await Promise.all((await vs(page, "panel").all()).map(drawn))).filter((greys) => greys > 1).length, { timeout: 15_000 }).toBe(40);
  expect((await page.evaluate(() => (window as unknown as { said: string[] }).said)).filter((text) => text !== "")).toEqual([]);
});

// ---------------------------------------------------------------------------
// Nothing to show
// ---------------------------------------------------------------------------

test("an empty project shows the empty state", async ({ page }) => {
  await writeFile(project.entry, 'project "t" 1080x1920 @30\n');
  await open(page);
  await expect(vs(page, "empty")).toBeVisible();
  await expect(vs(page, "empty")).toContainText("scene");
  await expect(vs(page, "diagnostics")).toContainText("W404");
  await expect(vs(page, "export")).toBeDisabled();
  // Keys and views change nothing and break nothing.
  for (const key of ["Space", "ArrowRight", "End", "t", "Space", "ArrowRight", "b"]) await page.keyboard.press(key);
  await expect(vs(page, "empty")).toBeVisible();
  // The first scene that is saved shows.
  await save((text) => `${text}scene one for 1s intent "a first card":\n  rect 500 500\n`);
  await expect(vs(page, "empty")).toBeHidden();
  await expect(vs(page, "board")).toContainText("a first card");
  // And when all of them go again, so does the picture: that file does compile.
  await writeFile(project.entry, 'project "t" 1080x1920 @30\n');
  await expect(vs(page, "empty")).toBeVisible();
});

test("a file that has never compiled is said to be that, with what is wrong", async ({ page }) => {
  await writeFile(project.entry, "wibble\n");
  await page.goto((await serve()).url);
  await expect(vs(page, "empty")).toBeVisible();
  await expect(vs(page, "empty")).toContainText("mini.vs");
  await expect(vs(page, "diagnostics")).toContainText("E111");
  await expect(vs(page, "status")).toContainText("1 error");
  await expect(vs(page, "export")).toBeDisabled();
  await writeFile(project.entry, 'project "t" 1080x1920 @30\nscene one for 1s:\n  rect 500 500\n');
  await expect(vs(page, "empty")).toBeHidden();
  await expect(vs(page, "panel")).toHaveCount(1);
});

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

test("a browser without a hardware or software H.264 encoder still previews, and export explains itself", async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as { VideoEncoder?: unknown }).VideoEncoder;
  });
  await open(page);
  await expect.poll(() => orange(page)).toBeGreaterThan(100);
  await vs(page, "export").click();
  await expect(vs(page, "export-panel")).toBeVisible();
  await expect(vs(page, "export-panel")).toContainText(/Microsoft Edge|Google Chrome/);
  await expect(vs(page, "export-panel")).toHaveAttribute("data-state", "blocked");
  await page.keyboard.press("Space");
  await expect.poll(() => frameOf(page)).toBeGreaterThan(3);
});

/** What the stand-in for the export does; set in the page before its own script runs. */
interface StandIn {
  problem?: string;
  calls: { size: [number, number, number]; aborted: boolean }[];
  report?(progress: { phase: "starting" | "drawing" | "joining"; done: number; total: number; reused: number; fraction: number }): void;
  finish?(result: { output: string; frames: number; seconds: number; rendered: number; reused: number }): void;
  fail?(message: string): void;
}

test.describe("the export button, with a stand-in for the export", () => {
  // The page is built once more with `src/export.ts` replaced by a module that does what the test tells it. The
  // real one draws and encodes, and has tests of its own (tests/browser/export.spec.ts).
  const STAND_IN = `
    const at = () => (window.vsExport ??= { calls: [] });
    let piece = null;
    export async function exportProblem(p) { piece = p; return at().problem ?? null; }
    export function exportProject(player, options = {}) {
      const call = { size: [piece.width, piece.height, piece.fps], aborted: false, player: typeof player.seek };
      at().calls.push(call);
      return new Promise((resolve, reject) => {
        at().report = (progress) => options.onProgress?.(progress);
        at().finish = resolve;
        at().fail = (message) => reject(new Error(message));
        options.signal?.addEventListener("abort", () => { call.aborted = true; reject(new DOMException("called off", "AbortError")); });
      });
    }
    // What the page of "vs render" takes from the same module. It is built along with the editor and not opened here.
    export const drawProject = exportProject;
    export const exportFailure = (error) => ({ message: String(error), code: null, encoder: false });`;
  const dir = join(ROOT, "node_modules", ".cache", "videoscript-editor-stand-in");

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    await build({
      configFile: join(ROOT, "packages", "editor", "vite.config.ts"),
      logLevel: "warn",
      build: { outDir: dir, emptyOutDir: true },
      plugins: [{
        name: "stand-in-for-the-export",
        enforce: "pre",
        load: (id: string) => (/[\\/]editor[\\/]src[\\/]export\.ts$/.test(id) ? STAND_IN : null),
      }],
    });
  });

  const tell = <K extends "report" | "finish" | "fail">(page: Page, what: K, value: Parameters<NonNullable<StandIn[K]>>[0]): Promise<void> =>
    page.evaluate(([name, v]) => (window as unknown as { vsExport: Record<string, (value: unknown) => void> }).vsExport[name]!(v), [what, value] as const);
  const calls = (page: Page): Promise<StandIn["calls"]> => page.evaluate(() => (window as unknown as { vsExport: StandIn }).vsExport.calls);

  test("shows how far it is, then the file that was made", async ({ page }) => {
    await open(page, dir);
    const button = vs(page, "export");
    const panel = vs(page, "export-panel");
    await expect(panel).toBeHidden();
    await button.click();
    await expect(panel).toHaveAttribute("data-state", "running");
    await expect.poll(async () => (await calls(page)).length).toBe(1);
    expect((await calls(page))[0]!.size).toEqual([1080, 1920, 30]);

    const bar = panel.getByRole("progressbar");
    await tell(page, "report", { phase: "drawing", done: 1, total: 3, reused: 2, fraction: 0.4 });
    await expect(panel).toContainText("1 of 3");
    await expect(panel).toContainText("40%");
    await expect(bar).toHaveAttribute("aria-valuenow", "40");
    await expect(button).toContainText("40%");
    // While it runs there is one export: the button does not start another, and the piece can be watched.
    await button.click({ force: true });
    await page.keyboard.press("Space");
    await expect.poll(() => frameOf(page)).toBeGreaterThan(3);
    expect(await calls(page)).toHaveLength(1);

    await tell(page, "report", { phase: "joining", done: 3, total: 3, reused: 2, fraction: 1 });
    await expect(panel).toContainText(/join/i);
    await tell(page, "finish", { output: ".videoscript/out/mini.mp4", frames: 180, seconds: 6, rendered: 1, reused: 2 });
    await expect(panel).toHaveAttribute("data-state", "done");
    await expect(panel).toContainText(".videoscript/out/mini.mp4");
    await expect(bar).toBeHidden();
    // Put away, it is gone; and the button exports again.
    await panel.getByRole("button", { name: "Close" }).click();
    await expect(panel).toBeHidden();
    await button.click();
    await expect.poll(async () => (await calls(page)).length).toBe(2);
  });

  test("can be cancelled, and started again", async ({ page }) => {
    await open(page, dir);
    const panel = vs(page, "export-panel");
    await vs(page, "export").click();
    await expect.poll(async () => (await calls(page)).length).toBe(1);
    await panel.getByRole("button", { name: "Cancel" }).click();
    await expect(panel).toHaveAttribute("data-state", "cancelled");
    expect((await calls(page))[0]!.aborted).toBe(true);
    await expect(panel).not.toContainText("called off"); // the error's words are not for the user
    await vs(page, "export").click();
    await expect.poll(async () => (await calls(page)).length).toBe(2);
    await expect(panel).toHaveAttribute("data-state", "running");
    // What an export that was cancelled still has to say is not said of the one after it.
    expect((await calls(page))[1]!.aborted).toBe(false);
  });

  test("a failure is said in its own words, and can be tried again", async ({ page }) => {
    await open(page, dir);
    const panel = vs(page, "export-panel");
    await vs(page, "export").click();
    await expect.poll(async () => (await calls(page)).length).toBe(1);
    await tell(page, "fail", "The disk is full.");
    await expect(panel).toHaveAttribute("data-state", "failed");
    await expect(panel).toContainText("The disk is full.");
    await panel.getByRole("button", { name: "Try again" }).click();
    await expect.poll(async () => (await calls(page)).length).toBe(2);
    await expect(panel).toHaveAttribute("data-state", "running");
  });

  test("goes on through a save and a change of view", async ({ page }) => {
    await open(page, dir);
    await vs(page, "export").click();
    await expect.poll(async () => (await calls(page)).length).toBe(1);
    await save((text) => text.replace("signal #ff5b2e", "signal #1010ee"));
    await expect(vs(page, "status")).toContainText("Revision 2");
    await page.keyboard.press("b");
    await expect(vs(page, "export-panel")).toBeVisible();
    await tell(page, "report", { phase: "drawing", done: 2, total: 3, reused: 0, fraction: 0.7 });
    await expect(vs(page, "export-panel")).toContainText("70%");
    expect((await calls(page))[0]!.aborted).toBe(false);
  });

  test("a piece this browser cannot export is not begun", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { vsExport: StandIn }).vsExport = { calls: [], problem: "The frame is 1081 wide, and H.264 needs an even number." };
    });
    await open(page, dir);
    await vs(page, "export").click();
    await expect(vs(page, "export-panel")).toHaveAttribute("data-state", "blocked");
    await expect(vs(page, "export-panel")).toContainText("needs an even number");
    expect(await calls(page)).toHaveLength(0);
  });

  test("without a server there is no export, and the page says why", async ({ page }) => {
    await open(page, dir);
    await server!.close();
    await expect(vs(page, "status")).toContainText("Disconnected");
    await vs(page, "export").click();
    await expect(vs(page, "export-panel")).toHaveAttribute("data-state", "blocked");
    await expect(vs(page, "export-panel")).toContainText("server");
    expect(await page.evaluate(() => (window as { vsExport?: StandIn }).vsExport?.calls.length ?? 0)).toBe(0);
  });
});

test("the timeline shows which export segments are cached", async ({ page }) => {
  const session = await Session.open(project.entry, findToolchain(process.env.VIDEOSCRIPT_DATA || process.env.CLAUDE_PLUGIN_DATA || join(ROOT, ".vsdata")));
  const segments = session.state().segments;
  expect(segments).toHaveLength(3);
  await mkdir(join(session.cacheDir, "segments"), { recursive: true });
  await writeFile(segmentFile(session.cacheDir, segments[1]!.hash), "stands for a segment");
  await open(page);
  await expect(vs(page, "segments")).toContainText("1 of 3");
  // The middle third of the strip is green, and only it.
  const { width, height, bytes } = await look(vs(page, "timeline"));
  const isGreen = (r: number, g: number, b: number): boolean => g > 150 && g > r + 40 && g > b + 40;
  const columns = new Set<number>();
  for (let y = height - 24; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    if (isGreen(bytes[i]!, bytes[i + 1]!, bytes[i + 2]!)) columns.add(x);
  }
  const xs = [...columns];
  expect(Math.abs(Math.min(...xs) - width / 3)).toBeLessThan(4);
  expect(Math.abs(Math.max(...xs) - (2 * width) / 3)).toBeLessThan(4);
  expect(columns.size).toBeGreaterThan(width / 3 - 8);
});

// ---------------------------------------------------------------------------
// The timeline's rows
// ---------------------------------------------------------------------------

/** What is wider than the place it has and is not cut on purpose; and what sticks out of the window. */
const spills = (page: Page): Promise<string[]> => page.evaluate(() => {
  const found: string[] = [];
  const name = (el: Element): string => `${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""} "${(el.textContent ?? "").slice(0, 30)}"`;
  if (document.documentElement.scrollWidth > innerWidth) found.push(`the page is ${document.documentElement.scrollWidth} wide`);
  if (document.documentElement.scrollHeight > innerHeight) found.push(`the page is ${document.documentElement.scrollHeight} high`);
  for (const el of document.querySelectorAll<HTMLElement>("body *")) {
    if (!el.checkVisibility() || el instanceof SVGElement) continue;
    const style = getComputedStyle(el);
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && style.overflowX === "visible" && style.display !== "inline" && !el.closest('[data-vs="timeline"], [data-vs="panel"]')) found.push(`spills: ${name(el)}`);
    const box = el.getBoundingClientRect();
    if (box.right > innerWidth + 1 || box.left < -1) found.push(`out of the window: ${name(el)}`);
  }
  return found;
});

test("a piece with 200 layers scrolls its rows under a ruler that stays", async ({ page }) => {
  await writeFile(project.entry, `project "dense" 1920x1080 @30\nbg #202024\nscene all for 4s:\n${Array.from({ length: 200 }, (_, i) => `  rect 40 40:  #dot${i}\n    pos ${(i % 20) * 90 + 100}px ${Math.floor(i / 20) * 90 + 100}px\n    opacity 0% -> 100% over ${10 + (i % 30)}f\n`).join("")}`);
  await open(page);
  await expect(vs(page, "row")).toHaveCount(201);
  const rows = vs(page, "rows");
  const box = (await rows.boundingBox())!;
  // The picture keeps the larger part of the window.
  expect((await vs(page, "player").boundingBox())!.height).toBeGreaterThan(330);
  const last = vs(page, "row").last();
  await expect(last).not.toBeInViewport();
  const ruler = await look(vs(page, "timeline"));
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 600);
  await expect(last).toBeInViewport();
  await expect(last).toContainText("dot199");
  // The ruler and the scenes are where they were, and a click on them still seeks.
  await expect.poll(async () => {
    const now = await look(vs(page, "timeline"));
    return differing(now.bytes.subarray(0, 24 * now.width * 4), ruler.bytes.subarray(0, 24 * ruler.width * 4));
  }).toBe(0);
  await page.mouse.click(await xOf(page, 60, 120), (await vs(page, "timeline").boundingBox())!.y + 8);
  await expect.poll(async () => Math.abs((await frameOf(page)) - 60)).toBeLessThanOrEqual(1);
  // The last row's bar is beside its name: something is drawn on that line.
  const lanes = (await vs(page, "timeline").boundingBox())!;
  const row = (await last.boundingBox())!;
  const shot = await look(vs(page, "timeline"));
  const y = Math.round(row.y - lanes.y + row.height / 2);
  const line = shot.bytes.subarray(y * shot.width * 4, (y + 1) * shot.width * 4);
  expect(count(line, (r) => r > 40)).toBeGreaterThan(shot.width / 2);
  expect(await spills(page)).toEqual([]);
});

test("a piece of ten minutes stays usable", async ({ page }) => {
  await writeFile(project.entry, `project "long" 1920x1080 @10\nbg #202024\n${Array.from({ length: 60 }, (_, i) => `scene part_${i} for 10s:\n  rect 300 300:\n    pos 20% 50% -> 80% 50%\n`).join("")}`);
  await open(page);
  await expect(vs(page, "timecode")).toContainText("10:00");
  const box = (await vs(page, "timeline").boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.75, box.y + 8);
  await expect.poll(async () => Math.abs((await frameOf(page)) - 4500)).toBeLessThanOrEqual(8);
  await expect(vs(page, "timecode")).toContainText("07:3");
  await page.keyboard.press("ArrowRight");
  await expect(vs(page, "row")).toHaveCount(61);
  expect(await spills(page)).toEqual([]);
});

test("a tempo adds a line of bars, and marks a line of marks", async ({ page }) => {
  await open(page);
  await expect(vs(page, "bars")).toHaveCount(0);
  await expect(vs(page, "marks")).toHaveCount(0);
  const before = (await vs(page, "timeline").boundingBox())!.height;
  await save((text) => text.replace("bg paper\n", "bg paper\ntempo 120\nmark hit at 2.5s\nmark drop at 4s\n"));
  await expect(vs(page, "bars")).toBeVisible();
  await expect(vs(page, "marks")).toBeVisible();
  expect((await vs(page, "timeline").boundingBox())!.height).toBeGreaterThan(before);
});

test("rows are indented under their groups, however deep, and keep their names", async ({ page }) => {
  const deep = Array.from({ length: 30 }, (_, i) => `${"  ".repeat(i + 1)}group:  #g${i}\n`).join("");
  await writeFile(project.entry, `project "deep" 1920x1080 @30\nscene one for 2s:\n${deep}${"  ".repeat(31)}rect 100 100:  #inner\n${"  ".repeat(32)}fill white\n  rect 50 50:  #after\n    fill white\n`);
  await open(page);
  await page.keyboard.press("t");
  const x = (id: string): Promise<number> => vs(page, "row").filter({ hasText: new RegExp(`^${id}$`) }).evaluate((row) => row.querySelector("svg")!.getBoundingClientRect().x);
  const [g0, g1, g2, after] = [await x("g0"), await x("g1"), await x("g2"), await x("after")];
  expect(g1).toBeGreaterThan(g0 + 5);
  expect(g2).toBeGreaterThan(g1 + 5);
  expect(after).toBe(g0);
  // The deepest one can still be read.
  const inner = vs(page, "row").filter({ hasText: /^inner$/ });
  const { room, needs } = await inner.locator("span").last().evaluate((el) => ({ room: el.clientWidth, needs: el.scrollWidth }));
  expect(needs).toBeLessThanOrEqual(room);
  expect(await spills(page)).toEqual([]);
});

// ---------------------------------------------------------------------------
// What a file can put on the page
// ---------------------------------------------------------------------------

/** Opens the page on a state made up here, for what no file on this disk can hold. */
async function openOn(page: Page, change: (state: StatePayload) => void): Promise<void> {
  const { url } = await serve();
  const state = (await (await fetch(`${url}/api/state`)).json()) as StatePayload;
  change(state);
  await page.routeWebSocket(/\/api\/live$/, (socket) => socket.send(JSON.stringify({ type: "state", ...state })));
  await page.goto(url);
  await expect(vs(page, "status")).toContainText(`Revision ${state.revision}`);
}

const MARKUP = `<img src=x onerror="window.pwned=1"><b>bold</b>&amp;<script>window.pwned=1</script>`;

/** The same for a layer, whose name has no slash when an author gave it. */
const NAMED = MARKUP.replaceAll("/", "");

test("names that hold HTML are shown as text and never parsed", async ({ page }) => {
  await openOn(page, (state) => {
    const tl = state.timeline as Timeline;
    tl.name = MARKUP;
    const [scene] = tl.scenes;
    Object.assign(scene!, { name: MARKUP, intent: MARKUP, notes: [MARKUP] });
    for (const layer of tl.layers) if (layer.scene === "one") Object.assign(layer, { id: NAMED, scene: MARKUP });
    tl.layers.find((layer) => layer.kind === "text")!.words = MARKUP;
    state.file = `${MARKUP}.vs`;
    state.diagnostics = [{ code: "E201", severity: "error", file: MARKUP, line: 1, col: 1, endLine: 1, endCol: 1, message: MARKUP, suggestion: MARKUP }];
    tl.marks = { [MARKUP]: 40 };
  });
  await expect(vs(page, "row").filter({ hasText: "onerror" })).toHaveCount(1);
  await expect(vs(page, "diagnostics")).toContainText("<b>bold</b>&amp;");
  await page.keyboard.press("b");
  await expect(vs(page, "board")).toContainText("<b>bold</b>&amp;");
  await expect(vs(page, "panel")).toHaveCount(6);
  await expect(vs(page, "panel").first().locator("[data-arrow]")).toHaveCount(1);
  await expect(vs(page, "panel").first()).toContainText("<img src=x");
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => ({ pwned: (window as { pwned?: number }).pwned ?? 0, parsed: document.querySelectorAll("body b, body img, body script:not([type=module])").length }))).toEqual({ pwned: 0, parsed: 0 });
});

test("long names and long diagnostics are held to their places", async ({ page }) => {
  const long = "a_name_that_goes_on_and_on_without_a_single_space_".repeat(5);
  const words = "a sentence that is a good deal longer than the column it has to stand in ".repeat(6);
  await openOn(page, (state) => {
    const tl = state.timeline as Timeline;
    tl.name = long;
    state.file = `${long}.vs`;
    tl.scenes.forEach((scene, i) => Object.assign(scene, { name: i === 1 ? words : long + String(i), intent: i === 0 ? long : words, notes: [long, words] }));
    tl.layers = tl.layers.map((layer): Layer => ({ ...layer, id: layer.id + long, scene: layer.scene === null ? null : long }));
    tl.marks = { [long]: 10, [`${long}2`]: 12, end: 178 };
    state.diagnostics = Array.from({ length: 40 }, (_, i) => ({ code: "E201", severity: i % 3 ? "error" as const : "warning" as const, file: long, line: 1000 + i, col: 120, endLine: 1000 + i, endCol: 1, message: i % 2 ? long : words, suggestion: long }));
  });
  for (const key of ["t", "b"]) {
    await page.keyboard.press(key);
    expect(await spills(page), key).toEqual([]);
  }
  // The list scrolls by itself, and its last entry can be reached.
  await expect(vs(page, "diagnostic")).toHaveCount(40);
  await vs(page, "diagnostic").last().scrollIntoViewIfNeeded();
  await expect(vs(page, "diagnostic").last()).toBeInViewport();
  // The export button is still there to be pressed.
  await expect(vs(page, "export")).toBeInViewport({ ratio: 1 });
});

test("thousands of diagnostics do not drown the page", async ({ page }) => {
  await openOn(page, (state) => {
    state.diagnostics = Array.from({ length: 5000 }, (_, i) => ({ code: "E111", severity: "error" as const, file: "mini.vs", line: i + 1, col: 1, endLine: i + 1, endCol: 1, message: "unknown statement" }));
  });
  await expect(vs(page, "status")).toContainText("5000 errors");
  expect(await vs(page, "diagnostic").count()).toBeLessThanOrEqual(200);
  await expect(vs(page, "diagnostics")).toContainText("4800 more");
});

test("no emoji or icon fonts", async ({ page }) => {
  await save((text) => `${text.replace("bg paper\n", "bg paper\ntempo 120\nmark hit at 2.5s\n")}wibble\n`);
  await page.goto((await serve()).url);
  await expect(vs(page, "empty")).toBeVisible();
  await save((text) => text.replace("wibble\n", ""));
  await expect(vs(page, "status")).toContainText("Revision 1");
  for (const key of ["t", "b"]) {
    await page.keyboard.press(key);
    const seen = await page.evaluate(() => {
      const strings: string[] = [document.title];
      const walk = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) if (!walk.currentNode.parentElement!.closest("script, style")) strings.push(walk.currentNode.textContent!);
      for (const el of document.querySelectorAll("*")) {
        for (const name of ["aria-label", "title", "placeholder", "alt"]) strings.push(el.getAttribute(name) ?? "");
        // What a stylesheet writes, too.
        for (const part of ["::before", "::after", "::marker"]) strings.push(getComputedStyle(el, part).content.replace(/^(none|normal)$/, ""));
      }
      const families = new Set([...document.querySelectorAll("*")].map((el) => getComputedStyle(el).fontFamily.split(",")[0]!.replaceAll('"', "")));
      return { text: strings.join("\n"), families: [...families], faces: [...document.fonts].map((face) => face.family.replaceAll('"', "")) };
    });
    // Emoji, dingbats, arrows, geometric shapes, technical signs, box drawing, private use (icon fonts), and the
    // letters that stand in for icons: multiplication signs as "close", guillemets as "next".
    expect(/[\p{Extended_Pictographic}\u2190-\u21ff\u2300-\u23ff\u2500-\u27bf\u2900-\u2bff\ue000-\uf8ff\u00d7\u2022\u00ab\u00bb\u2039\u203a]/u.exec(seen.text)?.[0] ?? "", key).toBe("");
    expect(seen.families.filter((family) => !["Instrument Sans", "JetBrains Mono"].includes(family)).filter((family) => family !== "Times New Roman"), key).toEqual([]);
    expect(new Set(seen.faces)).toEqual(new Set(["Instrument Sans", "JetBrains Mono"]));
    // The buttons that show an icon show a drawing.
    for (const name of ["play", "step-back", "step-forward", "export", "tab-board", "tab-timeline"]) await expect(vs(page, name).locator("svg"), name).toHaveCount(1);
  }
  expect(await page.locator("svg text").filter({ hasText: /./ }).evaluateAll((all) => all.every((t) => t.closest('[data-vs="panel"]') !== null))).toBe(true);
});

// ---------------------------------------------------------------------------
// The room it takes, and who can use it
// ---------------------------------------------------------------------------

// The last is half a screen: the editor beside the window the file is written in.
for (const [width, height] of [[1280, 800], [1920, 1080], [960, 1040]] as const) {
  test(`at ${width}x${height} nothing overlaps and nothing is cut`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await save((text) => text.replace("bg paper\n", "bg paper\ntempo 120\nmark hit at 2.5s\nimage unused = \"media/still.png\"\n"));
    await open(page);
    await expect(vs(page, "status")).toContainText("warning");
    for (const [key, names] of [["t", ["top", "stage", "transport", "timeline-area", "diagnostics"]], ["b", ["top", "board", "diagnostics"]]] as const) {
      await page.keyboard.press(key);
      expect(await spills(page), key).toEqual([]);
      const boxes = await Promise.all(names.map(async (name) => ({ name, ...(await vs(page, name).boundingBox())! })));
      for (const [i, a] of boxes.entries()) {
        expect(a.x >= 0 && a.y >= 0 && a.x + a.width <= width && a.y + a.height <= height, `${a.name} is in the window`).toBe(true);
        for (const b of boxes.slice(i + 1)) {
          const over = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.5;
          expect(over, `${a.name} over ${b.name}`).toBe(false);
        }
      }
      // They fill it, too.
      const area = boxes.reduce((sum, b) => sum + b.width * b.height, 0);
      expect(area / (width * height)).toBeGreaterThan(0.97);
      // What stands in the top bar stands apart.
      const parts = await vs(page, "top").evaluate((top) => [...top.querySelectorAll("h1, button, [data-vs=status]")].map((el) => {
        const { x, right } = el.getBoundingClientRect();
        return { x, right, text: el.textContent ?? "" };
      }).sort((a, b) => a.x - b.x));
      for (const [i, part] of parts.slice(1).entries()) expect(part.x, `"${part.text}" after "${parts[i]!.text}"`).toBeGreaterThanOrEqual(parts[i]!.right);
    }
  });
}

test("every control has a name, and the keyboard's focus can be seen on each", async ({ page }) => {
  await open(page);
  for (const view of ["t", "b"]) {
    await page.keyboard.press(view);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const seen: string[] = [];
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      const at = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const style = getComputedStyle(el);
        return {
          what: el.getAttribute("data-vs") ?? el.tagName, tag: el.tagName, role: el.getAttribute("role"),
          name: (el.getAttribute("aria-label") ?? document.getElementById(el.getAttribute("aria-labelledby") ?? "")?.textContent ?? el.textContent ?? "").trim(),
          ring: style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) >= 2,
        };
      });
      if (at === null) break;
      expect(at.name, `the name of ${at.what}`).not.toBe("");
      expect(at.ring, `a ring on ${at.what}`).toBe(true);
      seen.push(at.what);
    }
    for (const name of view === "t" ? ["tab-board", "tab-timeline", "export", "step-back", "play", "step-forward", "playhead"] : ["tab-board", "tab-timeline", "export", "panel"]) expect(seen, view).toContain(name);
  }
  // The views say which one is on, and the playhead says where it is.
  await expect(vs(page, "tab-board")).toHaveAttribute("aria-pressed", "true");
  await expect(vs(page, "tab-timeline")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("t");
  await vs(page, "playhead").focus();
  await page.keyboard.press("ArrowRight");
  await expect(vs(page, "playhead")).toHaveAttribute("role", "slider");
  await expect(vs(page, "playhead")).toHaveAttribute("aria-valuenow", "1");
  await expect(vs(page, "playhead")).toHaveAttribute("aria-valuemax", String(FRAMES - 1));
  await expect(vs(page, "playhead")).toHaveAttribute("aria-valuetext", /one/);
});

test("nothing on the page moves by itself for who has asked for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await save((text) => text.replace("signal #ff5b2e", "signal #1010ee"));
  await expect(vs(page, "status")).toContainText("Revision 2");
  const moving = await page.evaluate(() => [
    ...document.getAnimations().map((a) => (a as CSSAnimation).animationName ?? "a transition"),
    ...[...document.querySelectorAll("*")].filter((el) => getComputedStyle(el).transitionDuration.split(",").some((d) => Number.parseFloat(d) > 0.001)).map((el) => el.outerHTML.slice(0, 80)),
  ]);
  expect(moving).toEqual([]);
  // The piece itself still plays: that is what the button is for.
  await page.keyboard.press("Space");
  await expect.poll(() => frameOf(page)).toBeGreaterThan(3);
});

test("an engine that cannot start is said in words, and the rest of the page works", async ({ page }) => {
  const { url } = await serve();
  await page.route("**/assets/worker-*.js", (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto(url);
  await expect(vs(page, "status")).toContainText("Revision 1");
  await expect(vs(page, "diagnostics")).toContainText(/preview/i);
  await expect(vs(page, "diagnostics")).toContainText(/Worker/);
  await expect(vs(page, "row")).toHaveCount(5);
  await page.keyboard.press("b");
  await expect(vs(page, "panel")).toHaveCount(6);
  await expect(vs(page, "board")).toContainText("a square slides in");
  await expect(vs(page, "board")).toContainText("could not be drawn");
});
