import { createReadStream, statSync } from "node:fs";
import type { ServerResponse } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const pkg = (name: string) => here(`../${name}/src`);

const CONTENT_TYPES: Record<string, string> = {
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".wav": "audio/wav",
  ".txt": "text/plain; charset=utf-8",
};

/** Answers with a status and a word about it, as plain text. */
function refuse(res: ServerResponse, status: number): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.end(status === 404 ? "not found" : status === 405 ? "method not allowed" : "bad request");
}

/**
 * The file called `name` directly inside the folder `root` (an absolute path),
 * or null: for a name that reaches into another folder or out of this one, and
 * for anything that is not a file.
 */
function fileIn(root: string, name: string): { path: string; size: number } | null {
  const path = resolve(root, name);
  // Inside the folder and nowhere else, whatever the name says.
  if (name === "" || /[\\/]/.test(name) || !path.startsWith(root + sep)) return null;
  try {
    const stat = statSync(path);
    return stat.isFile() ? { path, size: stat.size } : null;
  } catch {
    return null;
  }
}

/** Sends a file whole. Nothing is cached: a test that counts requests must see every one. */
function send(res: ServerResponse, file: { path: string; size: number }, head = false): void {
  res.statusCode = 200;
  res.setHeader("Content-Type", CONTENT_TYPES[extname(file.path).toLowerCase()] ?? "application/octet-stream");
  res.setHeader("Content-Length", String(file.size));
  res.setHeader("Cache-Control", "no-store");
  if (head) res.end();
  else createReadStream(file.path).on("error", () => res.destroy()).pipe(res);
}

/** The last part of a request's path, decoded; null when it cannot be decoded. */
function lastPart(url: string | undefined): string | null {
  try {
    return decodeURIComponent((url ?? "/").split("?")[0]!.replace(/^\/+/, ""));
  } catch {
    return null;
  }
}

/**
 * Serves the files of one folder under a path of the server: `/fonts/NAME` is
 * `NAME` in the folder. Only files directly inside the folder are served, and
 * a file that is not there is a plain 404 (never the page, which is what the
 * dev server answers by default).
 */
function serveFolder(prefix: string, folder: string): Plugin {
  const root = resolve(folder);
  return {
    name: `videoscript-serve${prefix.replaceAll("/", "-")}`,
    configureServer(server) {
      server.middlewares.use(prefix, (req, res) => {
        const name = lastPart(req.url);
        if (name === null) return refuse(res, 400);
        const file = fileIn(root, name);
        if (!file) return refuse(res, 404);
        send(res, file);
      });
    },
  };
}

/** What the real server takes for a source ID: sixteen hex digits of the file's hash. */
const SOURCE_ID = /^[0-9a-f]{16}$/;

/**
 * Serves sources by their ID, the way the real server does at
 * `/media/source/ID`, for the player's Worker and its music. This server knows
 * no project, so a test says which file an ID stands for:
 *
 *   PUT    PREFIX/ID   with the name of a file of `folder` as its body: the ID is that file from now on
 *   DELETE PREFIX/ID   the ID is unknown again
 *   GET    PREFIX/ID   the file, or 404 for an ID nobody has named
 *
 * The table lasts as long as the server does, and tests share it: an ID is the
 * hash of a file's bytes, so two tests that name the same ID mean the same
 * file. A test that needs an ID to be unknown picks one of its own.
 */
function serveSources(prefix: string, folder: string): Plugin {
  const root = resolve(folder);
  const names = new Map<string, string>();
  return {
    name: `videoscript-sources${prefix.replaceAll("/", "-")}`,
    configureServer(server) {
      server.middlewares.use(prefix, (req, res) => {
        const id = lastPart(req.url);
        if (id === null) return refuse(res, 400);
        if (!SOURCE_ID.test(id)) return refuse(res, 404);
        if (req.method === "PUT") {
          const parts: Buffer[] = [];
          let size = 0;
          req.on("data", (part: Buffer) => {
            size += part.length;
            // A file name, not a file.
            if (size <= 1024) parts.push(part);
          });
          req.on("error", () => refuse(res, 400));
          req.on("end", () => {
            const name = Buffer.concat(parts).toString("utf8");
            if (size > 1024 || !fileIn(root, name)) return refuse(res, 400);
            names.set(id, name);
            res.statusCode = 204;
            res.end();
          });
          return;
        }
        if (req.method === "DELETE") {
          names.delete(id);
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== "GET" && req.method !== "HEAD") return refuse(res, 405);
        const name = names.get(id);
        // Looked up again at every request: the file may have gone since it was named.
        const file = name === undefined ? null : fileIn(root, name);
        if (!file) return refuse(res, 404);
        send(res, file, req.method === "HEAD");
      });
    },
  };
}

/**
 * Serves the engine's test harness (packages/engine/harness) for the browser
 * tests. Packages resolve to their sources, the same way vitest.config.ts maps
 * them, so the page always runs the code being edited and nothing needs a build.
 *
 * Beside the pages (index.html for the renderer, player.html for the player and
 * its Worker, board.html for the storyboard, passes.html for single passes) it serves the bundled fonts under /fonts/, the generated test
 * media (tests/media, made by scripts/gen-test-media.mjs) under /media/ by
 * name, and under /media/source/ by whatever ID a test has given a file.
 *
 * playwright.config.ts starts this server and expects it on this address.
 */
export default defineConfig({
  root: here("./harness"),
  // Beside the other tool caches at the repository root, not in a node_modules of this package.
  cacheDir: here("../../node_modules/.vite/engine-harness"),
  clearScreen: false,
  // Sources by ID come first: /media/source/ID is also a path under /media, where it would be refused as a name with a slash.
  plugins: [
    serveFolder("/fonts", here("./assets/fonts")),
    serveSources("/media/source", here("../../tests/media")),
    serveFolder("/media", here("../../tests/media")),
  ],
  resolve: {
    alias: [
      { find: /^@videoscript\/(lang|engine|media|editor|mcp)\/(.*)$/, replacement: here("..") + "/$1/src/$2" },
      { find: "@videoscript/lang", replacement: pkg("lang") },
      { find: "@videoscript/engine", replacement: pkg("engine") },
      { find: "@videoscript/media", replacement: pkg("media") },
      { find: "@videoscript/editor", replacement: pkg("editor") },
      { find: "@videoscript/mcp", replacement: pkg("mcp") },
    ],
  },
  worker: { format: "es" },
  // No hot reload: a test must never have its page swapped under it. An edited
  // source is still picked up the next time a test opens the page.
  server: { host: "127.0.0.1", port: Number(process.env.VIDEOSCRIPT_HARNESS_PORT || 5183), strictPort: true, hmr: false },
});
