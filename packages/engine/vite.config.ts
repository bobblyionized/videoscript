import { createReadStream, statSync } from "node:fs";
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

/**
 * Serves the files of one folder under a path of the server: `/fonts/NAME` is
 * `NAME` in the folder. Only files directly inside the folder are served, and
 * a file that is not there is a plain 404 (never the page, which is what the
 * dev server answers by default).
 *
 * Nothing is cached: a test that counts requests must see every one.
 */
function serveFolder(prefix: string, folder: string): Plugin {
  const root = resolve(folder);
  return {
    name: `videoscript-serve${prefix.replaceAll("/", "-")}`,
    configureServer(server) {
      server.middlewares.use(prefix, (req, res) => {
        const refuse = (status: number): void => {
          res.statusCode = status;
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          res.end(status === 404 ? "not found" : "bad request");
        };
        let name: string;
        try {
          name = decodeURIComponent((req.url ?? "/").split("?")[0]!.replace(/^\/+/, ""));
        } catch {
          refuse(400);
          return;
        }
        const file = resolve(root, name);
        // Inside the folder and nowhere else, whatever the name says.
        if (name === "" || /[\\/]/.test(name) || !file.startsWith(root + sep)) {
          refuse(404);
          return;
        }
        let size: number;
        try {
          const stat = statSync(file);
          if (!stat.isFile()) throw new Error("not a file");
          size = stat.size;
        } catch {
          refuse(404);
          return;
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", CONTENT_TYPES[extname(file).toLowerCase()] ?? "application/octet-stream");
        res.setHeader("Content-Length", String(size));
        res.setHeader("Cache-Control", "no-store");
        createReadStream(file).on("error", () => res.destroy()).pipe(res);
      });
    },
  };
}

/**
 * Serves the engine's test harness (packages/engine/harness) for the browser
 * tests. Packages resolve to their sources, the same way vitest.config.ts maps
 * them, so the page always runs the code being edited and nothing needs a build.
 *
 * Beside the page it serves the bundled fonts under /fonts/ and the generated
 * test media (tests/media, made by scripts/gen-test-media.mjs) under /media/.
 *
 * playwright.config.ts starts this server and expects it on this address.
 */
export default defineConfig({
  root: here("./harness"),
  // Beside the other tool caches at the repository root, not in a node_modules of this package.
  cacheDir: here("../../node_modules/.vite/engine-harness"),
  clearScreen: false,
  plugins: [serveFolder("/fonts", here("./assets/fonts")), serveFolder("/media", here("../../tests/media"))],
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
  server: { host: "127.0.0.1", port: 5183, strictPort: true, hmr: false },
});
