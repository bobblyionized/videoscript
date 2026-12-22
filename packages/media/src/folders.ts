import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The folder this module is run from: `src` or `dist` of its package, or the plugin's `dist` when it is part of the one-file program. */
const here = dirname(fileURLToPath(import.meta.url));

/** The first of some paths that exists; the first of all when none does. */
const first = (paths: string[]): string => paths.find((path) => existsSync(path)) ?? paths[0]!;

/**
 * Where the editor's built files and the engine's fonts are: beside this file
 * when it is part of the one-file program (`editor` and `fonts`), in their
 * packages when it is run from the repository. The first that exists is taken;
 * when neither does, the server is given the first and answers 404 for it.
 */
export function assetFolders(): { editorDir: string; fontsDir: string } {
  return {
    editorDir: first([join(here, "editor"), join(here, "..", "..", "editor", "dist")]),
    fontsDir: first([join(here, "fonts"), join(here, "..", "..", "engine", "assets", "fonts")]),
  };
}

/**
 * The command that installs what a data directory lacks, to be run as it
 * stands. The script is found where the plugin has it, or the repository; its
 * path is given in full, since nobody knows from which folder it will be run.
 */
export function setupCommand(dataDir: string): string {
  const script = first([join(here, "..", "scripts", "setup.mjs"), join(here, "..", "..", "..", "plugin", "scripts", "setup.mjs")]);
  return `node "${script}" --data "${dataDir}" --only ffmpeg,playwright`;
}
