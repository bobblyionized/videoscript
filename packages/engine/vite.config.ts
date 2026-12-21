import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const pkg = (name: string) => here(`../${name}/src`);

/**
 * Serves the engine's test harness (packages/engine/harness) for the browser
 * tests. Packages resolve to their sources, the same way vitest.config.ts maps
 * them, so the page always runs the code being edited and nothing needs a build.
 *
 * playwright.config.ts starts this server and expects it on this address.
 */
export default defineConfig({
  root: here("./harness"),
  // Beside the other tool caches at the repository root, not in a node_modules of this package.
  cacheDir: here("../../node_modules/.vite/engine-harness"),
  clearScreen: false,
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
