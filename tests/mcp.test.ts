// The server for Claude: packed, started the way the plugin says, away from the repository, and spoken to by the
// official client of the protocol. What each tool does is tested in packages/mcp. Here it is that a client can use
// them, and what becomes of the processes when somebody goes.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { resolveDataDir } from "@videoscript/media";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { builtEditor } from "./helpers/editor.js";
import { processesWith } from "./helpers/processes.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const built = existsSync(join(root, "packages", "mcp", "dist", "server.js"));

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 });

let dir: string;
/** The plugin as it is installed. */
let plugin: string;
/** The folder that a conversation is about. */
let home: string;
let tools: string;

beforeAll(async () => {
  if (!built) return;
  tools = resolveDataDir();
  dir = await mkdtemp(join(tmpdir(), "vs-mcp-"));
  plugin = join(dir, "plugin");
  home = join(dir, "home");
  builtEditor("stills.html");
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(root, "scripts", "bundle-plugin.mjs"), "--no-build", "--out", join(plugin, "dist")], { encoding: "utf8", windowsHide: true });
  if (status !== 0) throw new Error(`${stdout}${stderr}`);
  await mkdir(join(plugin, "scripts"));
  await copyFile(join(root, "plugin", "scripts", "setup.mjs"), join(plugin, "scripts", "setup.mjs"));
  await copyFile(join(root, "plugin", ".mcp.json"), join(plugin, ".mcp.json"));
  await mkdir(home);
}, 180_000);
afterAll(async () => {
  if (built) await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}, 60_000);

let count = 0;
/** A folder that nobody else has. */
async function folder(name: string): Promise<string> {
  const made = join(dir, `${name}-${++count}`);
  await mkdir(made);
  return made;
}

/** How Claude Code starts the server, by what the plugin says. The folder it is started in is any. */
async function start(data: string, temp: string): Promise<{ command: string; args: string[]; cwd: string; env: Record<string, string> }> {
  const { mcpServers } = JSON.parse(await readFile(join(plugin, ".mcp.json"), "utf8")) as { mcpServers: Record<string, { command: string; args: string[] }> };
  const { command, args } = mcpServers.videoscript!;
  const filled = args.map((arg) => arg.replaceAll("${CLAUDE_PLUGIN_ROOT}", plugin).replaceAll("${CLAUDE_PLUGIN_DATA}", data));
  return { command: command === "node" ? process.execPath : command, args: filled, cwd: dir, env: { CLAUDE_PROJECT_DIR: home, TEMP: temp, TMP: temp, TMPDIR: temp } };
}

const PIECE = `project "A dot" 400x200 @10
scene one for 1s:
  text "Hello":
    size 40px
scene two for 1s:
  rect 40 40:  #dot
    pos 20px 100px -> 380px 100px over 1s ease linear
`;
/** A script of its own for a test, and its name in the folder of the conversation. */
async function script(text = PIECE): Promise<string> {
  const name = `piece${++count}.vs`;
  await writeFile(join(home, name), text);
  return name;
}

describe.skipIf(!built)("the server of the plugin (skipped until `npm run build` has been run)", () => {
  const open: Client[] = [];
  const strange: unknown[] = [];
  afterEach(async () => {
    await Promise.all(open.splice(0).map((client) => client.close()));
    // Anything on its output that is not the protocol would be here, and any answer that is not as it should be.
    expect(strange.splice(0)).toEqual([]);
  });

  async function connect(data = tools): Promise<{ client: Client; call(name: string, args?: Record<string, unknown>, options?: Parameters<Client["callTool"]>[2]): Promise<{ text: string; pictures: number; isError: boolean }> }> {
    const client = new Client({ name: "a test", version: "1.0.0" });
    client.onerror = (error) => strange.push(error);
    await client.connect(new StdioClientTransport({ ...(await start(data, await folder("temp"))), stderr: "ignore" }));
    open.push(client);
    return {
      client,
      call: async (name, args = {}, options) => {
        const { content, isError = false } = (await client.callTool({ name, arguments: args }, undefined, options)) as CallToolResult;
        return { text: content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n"), pictures: content.filter((part) => part.type === "image").length, isError };
      },
    };
  }

  test("says who it is and what it can do", async () => {
    const { client } = await connect();
    expect(client.getServerVersion()).toMatchObject({ name: "videoscript" });
    expect(client.getServerCapabilities()).toEqual({ tools: {} });
    expect(client.getInstructions()).toContain("vs_apply");
    const { tools: listed } = await client.listTools();
    expect(listed.map(({ name }) => name)).toEqual(["vs_check", "vs_apply", "vs_sheet", "vs_board", "vs_explain", "vs_render", "vs_editor"]);
    expect(JSON.stringify(listed).length).toBeLessThan(6000);
  });

  test("a piece is written, changed, looked at and rendered", async () => {
    const { call } = await connect();
    const file = await script();
    expect(await call("vs_check", { file })).toMatchObject({ isError: false, text: expect.stringContaining(`${file}: no problems. 2s (20 frames)`) });

    const mistaken = await call("vs_apply", { file, edits: [{ op: "replace", at: "4", expect: "size 40px", text: "sise 60px" }] });
    expect(mistaken).toMatchObject({ isError: true, pictures: 0 });
    expect(mistaken.text).toMatch(/^nothing was saved[\s\S]*E202 line 4/);
    expect(await readFile(join(home, file), "utf8")).toBe(PIECE);

    const good = await call("vs_apply", { file, edits: [{ op: "replace", at: "4", expect: "size 40px", text: "size 60px" }] });
    expect(good).toMatchObject({ isError: false, pictures: 1 });
    expect(await readFile(join(home, file), "utf8")).toBe(PIECE.replace("40px", "60px"));
    // Somebody else has been at it since.
    await writeFile(join(home, file), PIECE.replace("40px", "50px"));
    expect(await call("vs_apply", { file, edits: [{ op: "replace", at: "4", expect: "size 60px", text: "size 70px" }] })).toMatchObject({ isError: true, text: expect.stringContaining("4 |     size 50px") });

    const told: number[] = [];
    const video = await call("vs_render", { file, draft: true }, { onprogress: ({ progress }) => void told.push(progress) });
    expect(video).toMatchObject({ isError: false, text: expect.stringContaining("200x100 at 10 fps") });
    expect((await stat(video.text.split("\n")[0]!)).size).toBeGreaterThan(1000);
    expect(told.at(-1)).toBe(20);
  });

  test("stays in the folder of the conversation, unless a path is written in full", async () => {
    const { call } = await connect();
    await writeFile(join(dir, "other.vs"), PIECE);
    expect(await call("vs_check", { file: "../other.vs" })).toMatchObject({ isError: true, text: expect.stringContaining("outside of the project folder") });
    expect(await call("vs_check", { file: join(dir, "other.vs") })).toMatchObject({ isError: false });
  });

  test("two calls at once are both answered, and one that is called off holds up nobody", async () => {
    const { call } = await connect();
    const [one, other] = [await script(), await script(PIECE.replace("Hello", "Hallo"))];
    const answers = await Promise.all([call("vs_sheet", { file: one }), call("vs_check", { file: one }), call("vs_check", { file: other }), call("vs_explain", { code: "E209" })]);
    expect(answers.map(({ isError, pictures }) => [isError, pictures])).toEqual([[false, 1], [false, 0], [false, 0], [false, 0]]);

    const stop = new AbortController();
    const called = call("vs_render", { file: other }, { signal: stop.signal, onprogress: () => stop.abort(new Error("never mind")) });
    await expect(called).rejects.toThrow("never mind");
    expect(await call("vs_check", { file: other })).toMatchObject({ isError: false });
  });

  test("says how to install the tools when they are not there, and installs nothing", async () => {
    const empty = await folder("data");
    const { call } = await connect(empty);
    const file = await script();
    for (const [name, args] of [
      ["vs_check", {}], ["vs_sheet", {}], ["vs_board", {}], ["vs_explain", { at: "1s" }], ["vs_render", {}], ["vs_editor", {}],
      ["vs_apply", { edits: [{ op: "delete", at: "#dot", expect: "rect 40 40:  #dot" }] }],
    ] as const) {
      const answer = await call(name, { file, ...args });
      expect(answer.isError, name).toBe(true);
      expect(answer.text, name).toContain(`node "${join(plugin, "scripts", "setup.mjs")}" --data "${empty}"`);
    }
    expect(await readdir(empty)).toEqual([]);
    expect(await readFile(join(home, file), "utf8")).toBe(PIECE);
    // What needs no tools is there.
    expect(await call("vs_explain", { code: "X001" })).toMatchObject({ isError: false, text: expect.stringMatching(/^X001 /) });
  });
});

/** A client in a process of its own: it starts a server, has it draw something, says so, and then does nothing more. */
const CLIENT = `
  const { spawn } = require("node:child_process");
  const { command, args, cwd, env, file } = JSON.parse(process.argv[1]);
  const server = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "ignore"], windowsHide: true });
  const say = (message) => server.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\\n");
  let said = "";
  server.stdout.on("data", (chunk) => {
    said += chunk;
    if (said.includes('"id":2')) process.stdout.write("drawn " + server.pid + "\\n"), said = "";
  });
  server.once("close", (code) => process.stdout.write("ended " + code + "\\n"));
  process.stdin.once("data", () => server.stdin.end());
  say({ id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "x", version: "1" } } });
  say({ id: 2, method: "tools/call", params: { name: "vs_sheet", arguments: { file } } });
`;

describe.skipIf(!built || process.platform !== "win32")("when somebody goes", () => {
  const clients: ChildProcess[] = [];
  afterEach(() => {
    for (const client of clients.splice(0)) client.kill("SIGKILL");
  });

  /** A server that has a browser open, and the client that it talks to. */
  async function drawing(temp: string): Promise<{ client: ChildProcess; server: number; browser: number[]; line(): Promise<string> }> {
    const said: string[] = [];
    const client = spawn(process.execPath, ["-e", CLIENT, JSON.stringify({ ...(await start(tools, temp)), file: await script() })], { stdio: ["pipe", "pipe", "inherit"], windowsHide: true });
    clients.push(client);
    client.stdout!.setEncoding("utf8").on("data", (text: string) => said.push(...text.trim().split("\n")));
    const line = async (): Promise<string> => {
      await vi.waitFor(() => expect(said.length).toBeGreaterThan(0), { timeout: 60_000 });
      return said.shift()!;
    };
    const server = Number(/^drawn (\d+)$/.exec(await line())![1]);
    const browser = await processesWith(basename(temp));
    expect(browser.length).toBeGreaterThan(0);
    return { client, server, browser, line };
  }
  const isThere = (pid: number): boolean => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  /** The temp directory of a server. */
  const own = (server: number): unknown => expect.stringMatching(new RegExp(`^videoscript-${server}-`));
  const gone = (pids: number[]): Promise<void> => vi.waitFor(() => expect(pids.filter(isThere)).toEqual([]), { timeout: 30_000, interval: 100 });

  test("its input ends: the server ends by itself, with its browser and all that they had written for a while", async () => {
    const temp = await folder("temp");
    const { client, server, browser, line } = await drawing(temp);
    expect(await readdir(temp)).toEqual([own(server)]);
    const began = performance.now();
    client.stdin!.write("go\n");
    expect(await line()).toBe("ended 0");
    const took = performance.now() - began;
    await gone([server, ...browser]);
    // It does not wait for ever for a browser that does not go. What that leaves is cleared away by the next one.
    if (took < 8000) expect(await readdir(temp)).toEqual([]);
  });

  test("the client is killed, or the server: the browser ends too, and what is left on the disk goes with the next one", async () => {
    const temp = await folder("temp");
    const first = await drawing(temp);
    first.client.kill("SIGKILL");
    await gone([first.server, ...first.browser]);
    const second = await drawing(temp);
    process.kill(second.server, "SIGKILL");
    await gone([second.server, ...second.browser]);
    expect(await readdir(temp)).toContainEqual(own(second.server));
    const third = await drawing(temp);
    await vi.waitFor(async () => expect(await readdir(temp)).toEqual([own(third.server)]), { timeout: 20_000 });
    third.client.stdin!.write("go\n");
    expect(await third.line()).toBe("ended 0");
  });

  test("it is there in a moment, since every conversation waits for it", async () => {
    const { command, args, cwd, env } = await start(tools, await folder("temp"));
    const once = (): Promise<number> => new Promise((resolve, reject) => {
      const began = performance.now();
      const server = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "ignore"], windowsHide: true });
      server.once("error", reject);
      server.stdout.once("data", () => {
        resolve(performance.now() - began);
        server.stdin.end();
      });
      server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "x", version: "1" } } })}\n`);
    });
    // The quickest of a few: other work on the machine is not the server's fault.
    const times: number[] = [];
    while (times.length < 5 && !times.some((ms) => ms < 500)) times.push(await once());
    expect(Math.min(...times)).toBeLessThan(500);
  });
});
