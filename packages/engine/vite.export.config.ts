import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * Builds the export's test page (harness/export.html) for tests/browser/export.spec.ts.
 *
 * The other harness pages come from the dev server of vite.config.ts. This one
 * talks to the real media server, which answers its own pages only, so it is
 * built into a folder (given with `--outDir`) and served from there the way
 * the editor is. Packages resolve to their sources, as everywhere.
 */
export default defineConfig({
  root: here("./harness"),
  base: "./",
  cacheDir: here("../../node_modules/.vite/engine-export"),
  clearScreen: false,
  resolve: {
    alias: [
      { find: /^@videoscript\/(lang|engine)\/(.*)$/, replacement: here("..") + "/$1/src/$2" },
      { find: "@videoscript/lang", replacement: here("../lang/src") },
      { find: "@videoscript/engine", replacement: here("./src") },
    ],
  },
  worker: { format: "es" },
  build: {
    target: "esnext",
    modulePreload: { polyfill: false },
    rollupOptions: { input: { export: here("./harness/export.html") } },
  },
});
