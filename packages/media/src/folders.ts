import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The folder this module is run from: `src` or `dist` of its package, or the plugin's `dist` when it is part of the one-file program. */
const here = dirname(fileURLToPath(import.meta.url));

/** Where this module is in a checkout of the repository: from source, built, and packed into the plugin. */
const PLACES = [["packages", "media", "src"], ["packages", "media", "dist"], ["plugin", "dist"]];

/**
 * The root of the repository, when this module is run from a checkout of it;
 * `null` when it is not, as in the plugin that is installed. It is found from
 * the module's own place and from nothing else, and the package.json there has
 * to be the repository's.
 */
export function repository(from: string = here): string | null {
  for (const place of PLACES) {
    const root = join(from, ...place.map(() => ".."));
    if (join(root, ...place) !== resolve(from)) continue;
    try {
      const { name } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { name?: unknown };
      if (name === "videoscript-monorepo") return root;
    } catch {
      // no package.json there, or none that can be read
    }
  }
  return null;
}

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
