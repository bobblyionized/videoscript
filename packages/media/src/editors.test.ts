import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { tempProject } from "../../../tests/helpers/project.js";
import { editorOf, openEditor, type OpenEditor } from "./editors.js";
import { findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";

// The note that says where the editor on a script is, and who believes it.

const root = fileURLToPath(new URL("../../../", import.meta.url));
let tc: Toolchain;
let dir: string;
let entry: string;
const open: OpenEditor[] = [];
const others: Server[] = [];

beforeAll(() => {
  tc = findToolchain(resolveDataDir(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata")));
});
beforeEach(async () => {
  ({ dir, entry } = await tempProject());
});
afterEach(async () => {
  await Promise.all(open.splice(0).map((editor) => editor.close()));
  await Promise.all(others.splice(0).map((server) => new Promise((done) => server.close(done))));
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

const cache = (): string => join(dir, ".videoscript", "cache");
const notes = async (): Promise<string[]> => (await readdir(cache()).catch(() => [])).filter((name) => name.startsWith("editor-"));
const start = async (options?: Parameters<typeof openEditor>[2]): Promise<OpenEditor> => {
  const editor = await openEditor(entry, tc, { port: 0, ...options });
  open.push(editor);
  return editor;
};
const leave = async (note: unknown): Promise<void> => {
  await mkdir(cache(), { recursive: true });
  await writeFile(join(cache(), "editor-mini.vs.json"), typeof note === "string" ? note : JSON.stringify(note));
};

test("an editor that is open is found by its script, and one that was closed is not", async () => {
  expect(await editorOf(entry)).toBeNull();
  const editor = await start();
  expect(editor.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
  expect(await editorOf(entry)).toBe(editor.url);
  expect(await notes()).toEqual(["editor-mini.vs.json"]);
  expect(((await (await fetch(`${editor.url}/api/state`)).json()) as { file: string }).file).toBe("mini.vs");
  await editor.close();
  expect(await editorOf(entry)).toBeNull();
  expect(await notes()).toEqual([]);
});

test("another script in the same folder has another editor", async () => {
  const other = join(dir, "other.vs");
  await writeFile(other, await readFile(entry, "utf8"));
  const editor = await start();
  expect(await editorOf(other)).toBeNull();
  const second = await openEditor(other, tc, { port: 0 });
  open.push(second);
  expect([await editorOf(entry), await editorOf(other)]).toEqual([editor.url, second.url]);
});

test("the note of a second one on the same script stays when the first is closed", async () => {
  const [first, second] = [await start(), await start()];
  expect(first.url).not.toBe(second.url);
  await first.close();
  expect(await editorOf(entry)).toBe(second.url);
});

test("a note is not believed when its process is gone, when nothing answers, or when what answers has another script", async () => {
  const editor = await start();
  const note = JSON.parse(await readFile(join(cache(), "editor-mini.vs.json"), "utf8")) as { url: string; pid: number };
  expect(note).toEqual({ url: editor.url, pid: process.pid });
  // No process has a number like this: they are multiples of four on Windows, and far smaller elsewhere.
  await leave({ ...note, pid: 0x7fffffff });
  expect(await editorOf(entry)).toBeNull();
  await leave({ ...note, url: "http://127.0.0.1:9" });
  expect(await editorOf(entry)).toBeNull();

  const strange = createServer((_, response) => response.end(JSON.stringify({ file: "strange.vs" })));
  others.push(strange);
  await new Promise<void>((done) => strange.listen(0, "127.0.0.1", done));
  await leave({ ...note, url: `http://127.0.0.1:${(strange.address() as AddressInfo).port}` });
  expect(await editorOf(entry)).toBeNull();
});

test("nobody is asked at an address that is not an editor's, and what is no note is none", async () => {
  let asked = 0;
  const elsewhere = createServer((_, response) => {
    asked++;
    response.end(JSON.stringify({ file: "mini.vs" }));
  });
  others.push(elsewhere);
  await new Promise<void>((done) => elsewhere.listen(0, "127.0.0.1", done));
  const { port } = elsewhere.address() as AddressInfo;
  const own = { pid: process.pid };
  for (const url of [`http://localhost:${port}`, `http://127.0.0.1:${port}/x?`, `http://user@127.0.0.1:${port}`, `https://127.0.0.1:${port}`, `http://127.0.0.1:${port}\n`, 5, null]) {
    await leave({ ...own, url });
    expect(await editorOf(entry), String(url)).toBeNull();
  }
  for (const text of ["", "[]", "null", "{", JSON.stringify({ url: `http://127.0.0.1:${port}` }), JSON.stringify({ url: `http://127.0.0.1:${port}`, pid: "1" })]) {
    await leave(text);
    expect(await editorOf(entry), text).toBeNull();
  }
  expect(asked).toBe(0);
  // The same address, as it would be written, is asked.
  await leave({ ...own, url: `http://127.0.0.1:${port}` });
  expect(await editorOf(entry)).toBe(`http://127.0.0.1:${port}`);
});
