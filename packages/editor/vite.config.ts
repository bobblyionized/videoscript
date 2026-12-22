import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * Builds the editor's pages into `dist`, where the media package's server
 * finds them (packages/media/src/folders.ts). `npm run build` runs it.
 *
 * Each page is an entry of `input`:
 *
 *   index.html   the editor (`vs serve`)
 *   board.html   draws a project's storyboard, by itself (`vs board`)
 *   export.html  draws a project's video, by itself (`vs render`)
 *   stills.html  draws single frames of a project when it is asked to (`vs frame`)
 *
 * Packages resolve to their sources, the same way vitest.config.ts maps them,
 * so a build never holds an older engine than the repository does.
 */
export default defineConfig({
  root: here("."),
  // Every address in a page is relative to it: the build works wherever it is served from.
  base: "./",
  // Beside the other tool caches at the repository root, not in a node_modules of this package.
  cacheDir: here("../../node_modules/.vite/editor"),
  clearScreen: false,
  resolve: {
    alias: [
      { find: /^@videoscript\/(lang|engine)\/(.*)$/, replacement: here("..") + "/$1/src/$2" },
      { find: "@videoscript/lang", replacement: here("../lang/src") },
      { find: "@videoscript/engine", replacement: here("../engine/src") },
    ],
  },
  worker: { format: "es" },
  build: {
    outDir: here("./dist"),
    emptyOutDir: true,
    // The pages run in the Edge or Chrome that is installed, which keeps itself up to date.
    target: "esnext",
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: { index: here("./index.html"), board: here("./board.html"), export: here("./export.html"), stills: here("./stills.html") },
      // What the pages share. It would be named after a module that is in it, which may be the Worker's address:
      // then two files are called "worker", and only one of them is it.
      output: { chunkFileNames: "assets/shared-[hash].js" },
    },
  },
});
