import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Where the editor's built files and the engine's fonts are: beside this file
 * when it is part of the one-file program (`editor` and `fonts`), in their
 * packages when it is run from the repository. The first that exists is taken;
 * when neither does, the server is given the first and answers 404 for it.
 */
export function assetFolders(): { editorDir: string; fontsDir: string } {
  const here = dirname(fileURLToPath(import.meta.url));
  const first = (folders: string[]): string => folders.find((folder) => existsSync(folder)) ?? folders[0]!;
  return {
    editorDir: first([join(here, "editor"), join(here, "..", "..", "editor", "dist")]),
    fontsDir: first([join(here, "fonts"), join(here, "..", "..", "engine", "assets", "fonts")]),
  };
}
