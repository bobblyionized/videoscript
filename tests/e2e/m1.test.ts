// Milestone 1 from end to end: the demo piece is checked, boarded, rendered, edited and rendered again; and the plugin,
// as it is installed, does the same without the repository around it.
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { boardPanels } from "@videoscript/lang";
import { Session, boardFile, findToolchain, renderFile, resolveDataDir, type Toolchain } from "@videoscript/media";
import { main } from "@videoscript/media/cli";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { builtEditor } from "../helpers/editor.js";
import { tempProject } from "../helpers/project.js";

const root = fileURLToPath(new URL("../../", import.meta.url));

let tc: Toolchain;
/** A folder in the OS temp directory: everything these tests write goes there. */
let dir: string;
/** The demo piece, copied there with its click track. */
let demo: string;

beforeAll(async () => {
  tc = findToolchain(resolveDataDir());
  // The track the piece is cut to is generated, and never committed.
  const track = spawnSync(process.execPath, [join(root, "scripts", "demo.mjs"), "--track-only", "--data", tc.dataDir], { encoding: "utf8", windowsHide: true });
  if (track.status !== 0) throw new Error(`the click track could not be made: ${track.stdout}${track.stderr}`);
  builtEditor("stills.html");
  builtEditor("export.html");
  dir = await mkdtemp(join(tmpdir(), "vs-e2e-"));
  const from = join(root, "examples", "m1-cards");
  await mkdir(join(dir, "demo", "assets"), { recursive: true });
  await cp(join(from, "assets", "click_120bpm.wav"), join(dir, "demo", "assets", "click_120bpm.wav"));
  demo = join(dir, "demo", "cards.vs");
  await cp(join(from, "cards.vs"), demo);
}, 120_000);

afterAll(async () => {
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

/** What ffprobe says of a video: its kinds of streams, and the frames it really has. */
function look(file: string): { streams: string[]; frames: number; size: string; seconds: number } {
  const args = ["-v", "error", "-count_packets", "-show_entries", "stream=codec_name,width,height,nb_read_packets:format=duration", "-of", "json", file];
  const { status, stdout, stderr } = spawnSync(tc.ffprobe, args, { encoding: "utf8", windowsHide: true });
  if (status !== 0) throw new Error(`ffprobe failed: ${stderr}`);
  const { streams, format } = JSON.parse(stdout) as { streams: { codec_name: string; width?: number; height?: number; nb_read_packets: string }[]; format: { duration: string } };
  return { streams: streams.map((s) => s.codec_name), frames: Number(streams[0]!.nb_read_packets), size: `${streams[0]!.width}x${streams[0]!.height}`, seconds: Number(format.duration) };
}

/** Puts a line after the one that matches. */
async function insertAfter(file: string, line: RegExp, added: string): Promise<void> {
  const lines = (await readFile(file, "utf8")).split("\n");
  const at = lines.findIndex((l) => line.test(l));
  expect(at, `no line matches ${line}`).toBeGreaterThanOrEqual(0);
  lines.splice(at + 1, 0, added);
  await writeFile(file, lines.join("\n"));
}

describe("the demo piece", () => {
  test("check, board, render, edit, render again", async () => {
    const said: string[] = [];
    expect(await main(["check", demo], (line) => said.push(line))).toBe(0);
    expect(said, "not even a warning").toEqual([]);

    const sheets = await boardFile(demo, tc);
    expect(sheets.length).toBeGreaterThanOrEqual(1);
    const panels = boardPanels((await Session.open(demo, tc)).state().timeline!);
    for (const scene of ["mark", "word", "card", "colors", "layout"]) expect(panels.some((p) => p.scene === scene), scene).toBe(true);

    const first = await renderFile(demo, tc);
    const video = look(first.output);
    expect(video).toMatchObject({ frames: 600, size: "1080x1920", streams: ["h264", "aac"] });
    expect(video.seconds).toBeCloseTo(10, 1);
    expect(first.rendered).toBe(5);

    await insertAfter(demo, /^scene mark for 2s/, "  saturation 80%");
    const second = await renderFile(demo, tc);
    expect(second.rendered).toBeLessThan(5);
    expect(second.rendered + second.reused).toBe(5);
    // Only the first two seconds have changed, and only they are drawn again.
    expect(second.rendered).toBe(1);
    expect(look(second.output).frames).toBe(600);
  }, 300_000);

  test("it keeps to the limits it was given", async () => {
    const text = await readFile(join(root, "examples", "m1-cards", "cards.vs"), "utf8");
    const { timeline } = (await Session.open(demo, tc)).state();
    expect(Object.keys(timeline!.palette).length).toBeLessThanOrEqual(5);
    expect(new Set(Object.keys(timeline!.glyphs).map((key) => key.split(":")[0])).size).toBeLessThanOrEqual(2);
    expect(text).not.toMatch(/ease linear\b/);
    expect(text).not.toMatch(/^\s*image\b/m);
    for (const { name, intent, notes } of timeline!.scenes) {
      expect(intent, name).toBeTruthy();
      expect(notes.length, name).toBeGreaterThanOrEqual(1);
    }
    expect(timeline!.scenes.map((s) => s.end - s.start)).toEqual([120, 120, 120, 120, 120]);
    expect(await main(["fmt", join(root, "examples", "m1-cards", "cards.vs"), "--check"], () => undefined)).toBe(0);
  });
});

describe("the plugin as it is installed", () => {
  /** The plugin's folder on its own, with nothing of the repository above it. */
  let plugin: string;
  beforeAll(async () => {
    plugin = join(dir, "installed", "videoscript");
    await cp(join(root, "plugin"), plugin, { recursive: true });
  });

  /** Runs the plugin's command from a folder of the user's. */
  function vs(cwd: string, ...args: string[]): { code: number | null; lines: string[] } {
    const env = { ...process.env };
    // Nothing may be found but by what is said on the command line.
    for (const name of ["VIDEOSCRIPT_DATA", "CLAUDE_PLUGIN_DATA", "NODE_PATH"]) delete env[name];
    const { status, stdout, stderr } = spawnSync(process.execPath, [join(plugin, "dist", "vs.mjs"), ...args], { cwd, env, encoding: "utf8", windowsHide: true });
    expect(stderr).toBe("");
    return { code: status, lines: stdout.split(/\r?\n/).filter((line) => line !== "") };
  }

  test("the bundled CLI runs without the workspace", async () => {
    const cwd = join(dir, "demo");
    expect(vs(cwd, "check", "cards.vs", "--data", tc.dataDir)).toEqual({ code: 0, lines: [] });
    // What needs no tools runs without them, and what does says how to get them, by a path that is there.
    expect(vs(cwd, "explain", "E203").lines[0]).toMatch(/^E203 /);
    const { code, lines } = vs(cwd, "check", "cards.vs", "--data", join(dir, "no-data"));
    expect(code).toBe(2);
    expect(lines[0]).toContain(`"${join(plugin, "scripts", "setup.mjs")}"`);
  });

  test("it boards and renders a project, with the editor's pages and the fonts it brings", async () => {
    const { dir: project } = await tempProject();
    try {
      const board = vs(project, "board", "mini.vs", "--data", tc.dataDir);
      expect(board.code, board.lines.join("\n")).toBe(0);
      expect(board.lines.map((line) => basename(line))).toEqual(["board-01.png"]);
      const render = vs(project, "render", "mini.vs", "--data", tc.dataDir);
      expect(render.code, render.lines.join("\n")).toBe(0);
      expect(look(render.lines.at(-1)!)).toMatchObject({ frames: 180, streams: ["h264", "aac"] });
    } finally {
      await rm(project, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }, 180_000);

  test("it has the licence of every font, and says what else is packed", async () => {
    const fonts = (await readdir(join(plugin, "dist", "fonts"))).sort();
    for (const font of fonts.filter((name) => name.endsWith(".ttf"))) expect(fonts, font).toContain(`${font.split("-")[0]}-OFL.txt`);
    const assets = await readdir(join(plugin, "dist", "editor", "assets"));
    for (const font of assets.filter((name) => name.endsWith(".ttf"))) expect(assets, font).toContain(`${font.split("-")[0]}-OFL.txt`);
    const notices = await readFile(join(plugin, "dist", "THIRD-PARTY.md"), "utf8");
    for (const name of ["Mediabunny", "ws", "SIL Open Font License"]) expect(notices).toContain(name);
  });
});
