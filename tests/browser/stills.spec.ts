import { rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
// Types only from the engine: its code runs in the page, never in the test process.
import type { Player, Quality } from "@videoscript/engine";
import { boardPanels, frameRecipe, type FrameRecipe, type Panel, type SceneInfo, type Timeline, type Track } from "@videoscript/lang";
// By file, not by package: the package's index also loads the command line, which nothing here needs.
import { startServer, type ServerHandle } from "../../packages/media/src/server.js";
import { Session } from "../../packages/media/src/session.js";
import { findToolchain } from "../../packages/media/src/toolchain.js";
import { builtEditor } from "../helpers/editor.js";
import { tempProject } from "../helpers/project.js";
import { backdrop, differing, finish, image, openHarness, rect, rgb, source, sources, text, tlOf, type PackedPicture, type Picture } from "./helpers.js";

// Single frames as the video has them (`Player.renderStills`). They come from the Worker the way the panels of a
// storyboard do, whose turns with the preview, and whose end when something overtakes it, tests/browser/board.spec.ts
// looks at. The page that makes PNGs and sheets of them is tested in packages/media/src/stills.test.ts.

declare global {
  interface Window {
    vsMount(options?: { fontsBase?: string; workerUrl?: string; preview?: boolean }): void;
    vsPlayer: Player;
    vsReference(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<PackedPicture>;
    vsStills(frames: number[], width?: number): Promise<PackedPicture[]>;
    vsBoard(panels: Panel[]): Promise<PackedPicture[]>;
  }
}

const unpack = (packed: PackedPicture): Picture => ({ width: packed.width, height: packed.height, bytes: Buffer.from(packed.rgba, "base64") });
const ramp = (a: number, b: number, f0: number, f1: number): Track => ({ keys: [{ f: f0, v: a }, { f: f1, v: b, ease: { kind: "bezier", p: [0, 0, 1, 1] } }] });
const scene = (name: string, start: number, end: number): SceneInfo => ({ name, start, end, intent: null, notes: [], origin: [0, 0, 0], camera: {}, finish: {}, colors: {}, effects: [], transition: null });

/** A card with a word on it and a square that crosses the picture so fast that it is blurred: 1080x1920, 90 frames, with a vignette and grain. */
const piece = (): Timeline => tlOf(1080, 1920, [
  backdrop(rgb(244, 241, 234), "bg", { end: 90 }),
  rect("card", 640, 820, rgb(255, 91, 46), { posX: 540, posY: 960 }, { end: 90 }),
  text("title", "Halo", { size: 220, color: rgb(13, 13, 14) }, { posX: 540, posY: 700 }, { end: 90 }),
  rect("mover", 200, 200, rgb(30, 60, 200), { posX: ramp(-100, 1180, 30, 45), posY: 1200 }, { end: 90, motionBlur: true }),
], { duration: 90, scenes: [scene("a", 0, 90)], ...finish({ vignette: 0.4, grain: 0.1 }) });

/** Mounts a Player and gives it a timeline. */
async function show(page: Page, tl: Timeline): Promise<void> {
  await page.evaluate(async (t) => {
    window.vsMount();
    await window.vsPlayer.ready();
    window.vsPlayer.setTimeline(t);
  }, tl);
}
const stills = async (page: Page, frames: number[], width?: number): Promise<Picture[]> => (await page.evaluate(([f, w]) => window.vsStills(f, w), [frames, width] as const)).map(unpack);
const reference = async (page: Page, tl: Timeline, frame: number, quality?: Partial<Quality>): Promise<Picture> =>
  unpack(await page.evaluate(([r, q]) => window.vsReference(r, q), [frameRecipe(tl, frame), quality] as const));

/** The mean difference of a channel, in levels. */
function apart(a: Picture, b: Picture): number {
  expect([a.width, a.height]).toEqual([b.width, b.height]);
  let sum = 0;
  for (let i = 0; i < a.bytes.length; i++) sum += Math.abs(a.bytes[i]! - b.bytes[i]!);
  return sum / a.bytes.length;
}
/** Every pixel of the small picture as the mean of those it stands for. */
function shrunk({ width, height, bytes }: Picture, to: { width: number; height: number }): Picture {
  const out = new Uint8Array(to.width * to.height * 4);
  for (let y = 0; y < to.height; y++) {
    const [y0, y1] = [Math.floor((y * height) / to.height), Math.floor(((y + 1) * height) / to.height)];
    for (let x = 0; x < to.width; x++) {
      const [x0, x1] = [Math.floor((x * width) / to.width), Math.floor(((x + 1) * width) / to.width)];
      const sums = [0, 0, 0, 0];
      for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) for (let c = 0; c < 4; c++) sums[c]! += bytes[(v * width + u) * 4 + c]!;
      for (let c = 0; c < 4; c++) out[(y * to.width + x) * 4 + c] = sums[c]! / ((y1 - y0) * (x1 - x0));
    }
  }
  return { ...to, bytes: out };
}

test.describe("renderStills", () => {
  test.beforeEach(async ({ page }) => {
    await openHarness(page, "/board.html");
  });

  test("the frames as the video has them, with their motion blur and their grain, in the order asked for", async ({ page }) => {
    const tl = piece();
    await show(page, tl);
    const [moving, still] = await stills(page, [37, 80]);
    // A page and a Worker can rasterize a letter a level or two apart (tests/browser/player.spec.ts says why).
    for (const [got, frame] of [[moving!, 37], [still!, 80]] as const) {
      const wanted = await reference(page, tl, frame);
      expect([got.width, got.height]).toEqual([1080, 1920]);
      expect(differing(got.bytes, wanted.bytes, 3) / (1080 * 1920), `frame ${frame}`).toBeLessThan(0.001);
    }
    // The square is where it is at that frame, and it is blurred: without its blur the picture is another one.
    expect(apart(moving!, await reference(page, tl, 37, { blurTaps: 1 }))).toBeGreaterThan(0.2);
    expect(apart(moving!, still!)).toBeGreaterThan(0.5);
  });

  test("a picture that is less wide shows the whole frame, and looks as the frame does from farther away", async ({ page }) => {
    const tl = piece();
    await show(page, tl);
    const [got] = await stills(page, [37], 270);
    expect([got!.width, got!.height]).toEqual([270, 480]);
    // Its blur and its vignette too; and of the grain, which is gone, there is next to nothing left in the frame from that far.
    expect(apart(got!, shrunk(await reference(page, tl, 37, { grain: false }), got!))).toBeLessThan(0.4);
    expect(apart(got!, shrunk(await reference(page, tl, 37), got!))).toBeLessThan(2);
    // An odd width, and a height that is no whole number: the nearest one.
    const [odd] = await stills(page, [37], 253);
    expect([odd!.width, odd!.height]).toEqual([253, 450]);
    // Never larger than the piece is: there is nothing more to see. And no width that is one is the piece's own.
    for (const width of [4000, 0, -3, Number.NaN]) expect((await stills(page, [0], width)).map((p) => p.width), String(width)).toEqual([1080]);
  });

  test("frames outside the piece are the nearest ones in it, and no frames are no work", async ({ page }) => {
    const tl = piece();
    await show(page, tl);
    const [before, first, after, last] = await stills(page, [-5, 0, 400, 89], 108);
    expect(differing(before!.bytes, first!.bytes)).toBe(0);
    expect(differing(after!.bytes, last!.bytes)).toBe(0);
    expect(await stills(page, [])).toEqual([]);
  });

  test("they wait for their images", async ({ page, baseURL }) => {
    // An ID of this test's own: no other test names it.
    const id = "00000000000000e1";
    expect((await fetch(`${baseURL}/media/source/${id}`, { method: "PUT", body: "still.png" })).status).toBe(204);
    const tl = tlOf(1080, 1080, [backdrop(rgb(244, 241, 234)), image("still", id, { posX: 540, posY: 540, w: 800, h: 450 })], sources(source(id, 1280, 720)));
    await show(page, tl);
    const [got] = await stills(page, [0]);
    expect(apart(got!, await reference(page, tl, 0))).toBeLessThan(0.5);
  });

  /** What became of a call, as a word: "3 bitmaps", or the error's name and message. */
  const outcome = `(promise) => promise.then((b) => b.length + " bitmaps", (e) => e.name + ": " + e.message)`;

  test("they and a storyboard do not call each other off, but a new timeline ends both", async ({ page }) => {
    const tl = piece();
    await show(page, tl);
    const seen = await page.evaluate(async ([panels, settle, timeline]) => {
      const became = eval(settle) as (promise: Promise<ImageBitmap[]>) => Promise<string>;
      const many = Array.from({ length: 12 }, (_, i) => i * 7);
      const both = await Promise.all([became(window.vsPlayer.renderBoard(panels)), became(window.vsPlayer.renderStills(many, 200))]);
      // Of its own kind the newest is the one that is wanted.
      const two = await Promise.all([became(window.vsPlayer.renderStills(many, 200)), became(window.vsPlayer.renderStills([3], 200))]);
      const ended = [became(window.vsPlayer.renderBoard(panels)), became(window.vsPlayer.renderStills(many, 200))];
      window.vsPlayer.setTimeline(timeline);
      return { both, two, ended: await Promise.all(ended) };
    }, [boardPanels(tl), outcome, tl] as const);
    expect(seen.both).toEqual([`${boardPanels(tl).length} bitmaps`, "12 bitmaps"]);
    expect(seen.two[0]).toMatch(/^AbortError: the pictures were called off: others were asked for/);
    expect(seen.two[1]).toBe("1 bitmaps");
    for (const [i, what] of ["the storyboard was", "the pictures were"].entries()) expect(seen.ended[i]).toMatch(new RegExp(`^AbortError: ${what} called off: the timeline was replaced`));
  });

  test("without a timeline, and from a player that is gone, they are an error and not a wait", async ({ page }) => {
    const said = await page.evaluate(async (settle) => {
      const became = eval(settle) as (promise: Promise<ImageBitmap[]>) => Promise<string>;
      window.vsMount();
      const early = await became(window.vsPlayer.renderStills([0]));
      window.vsPlayer.dispose();
      return [early, await became(window.vsPlayer.renderStills([0]))];
    }, outcome);
    expect(said[0]).toMatch(/^Error: there is no timeline/);
    expect(said[1]).toMatch(/^AbortError: .*disposed/);
  });

  test("a player without a preview draws nothing but the pictures it is asked for, and loads no music", async ({ page }) => {
    const music = "00000000000000e2";
    const tl: Timeline = { ...piece(), audio: [{ source: music, start: 0, sourceIn: 0, gainDb: 0 }] };
    const asked: string[] = [];
    page.on("request", (request) => asked.push(request.url()));
    await show(page, tl);
    const [wanted] = await stills(page, [37], 270);
    // The player as the editor has it: a frame of the preview, and the music (which this server does not have).
    await page.waitForFunction(() => window.vsLog.some(({ event }) => event === "frame") && window.vsLog.some(({ event }) => event === "error"));
    expect(asked.filter((url) => url.endsWith(music))).toHaveLength(1);

    const quiet = await page.evaluate(async (t) => {
      window.vsMount({ preview: false });
      await window.vsPlayer.ready();
      window.vsPlayer.setTimeline(t);
      window.vsPlayer.seek(40);
      const first = await window.vsStills([37], 270);
      // A new version of the piece draws no frame of it either.
      window.vsPlayer.setTimeline(t);
      const second = await window.vsStills([37], 270);
      return { pictures: [...first, ...second], events: window.vsLog, canvas: window.vsCanvas(), frame: window.vsPlayer.frame };
    }, tl);
    for (const packed of quiet.pictures) expect(differing(unpack(packed).bytes, wanted!.bytes, 3) / (270 * 480)).toBeLessThan(0.001);
    expect(quiet).toMatchObject({ events: [], canvas: { width: 16, height: 16 }, frame: 40 });
    expect(asked.filter((url) => url.endsWith(music))).toHaveLength(1);
  });
});

/** The page as it is built, on the real server: whoever opens it waits for its title, and must not wait for ever. */
test.describe("stills.html", () => {
  const ROOT = fileURLToPath(new URL("../../", import.meta.url));
  let editorDir: string;
  let dir: string;
  let server: ServerHandle;

  test.beforeAll(() => {
    test.setTimeout(120_000);
    editorDir = builtEditor("stills.html");
  });
  test.beforeEach(async () => {
    const project = await tempProject();
    dir = project.dir;
    const dataDir = process.env.VIDEOSCRIPT_DATA || process.env.CLAUDE_PLUGIN_DATA || join(ROOT, ".vsdata");
    const session = await Session.open(project.entry, findToolchain(dataDir));
    server = await startServer({ session, port: 0, watch: false, editorDir, fontsDir: join(ROOT, "packages", "engine", "assets", "fonts") });
  });
  test.afterEach(async () => {
    await server.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  test("is ready when it says so, and draws nothing by itself", async ({ page }) => {
    await page.goto(`${server.url}/stills.html`);
    await expect(page).toHaveTitle("vs:done", { timeout: 20_000 });
    const said = await page.evaluate(() => (window as unknown as { vsStills: { frames(piece: null, frames: number[], width: null): Promise<string[]> } }).vsStills.frames(null, [0], null).then(() => "", (e: Error) => e.message));
    expect(said).toBe("the page has not been given a piece");
  });

  test("a part of the page that does not load is an error, not a wait", async ({ page }) => {
    await page.route("**/assets/stills-*.js", (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto(`${server.url}/stills.html`);
    await expect(page).toHaveTitle(/^vs:error /);
  });

  test("a Worker that does not load is an error, not a wait", async ({ page }) => {
    await page.route("**/assets/worker-*.js", (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto(`${server.url}/stills.html`);
    await expect(page).toHaveTitle(/^vs:error .*Worker/);
  });
});
