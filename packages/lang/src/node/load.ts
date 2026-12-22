/**
 * The loader: from the path of a `.vs` file to everything `compile` and
 * `Project.update` need, which is the text and what is known about each file
 * the text names.
 *
 * The loader does no reading of its own. Files are read and probed through the
 * `LoaderIO` it is handed, so the caller decides what a disk is (and a test
 * can use a table). It keeps nothing between calls: a caller that wants a
 * probe remembered remembers it inside `probe`.
 *
 * It lives in the Node entry because it works on paths with `node:path`.
 */
import { basename, dirname, isAbsolute, join, normalize } from "node:path";
import { collectRefs, type CompileInput, type SourceMeta, type SourceProblem } from "../compile/compile.js";
import { isFontFile, isNetworkPath } from "../compile/paths.js";
import { everyStatement } from "../compile/scope.js";
import type { FontBook } from "../fonts/types.js";
import { parse } from "../syntax/parser.js";

export interface LoaderIO {
  /** The text of a file. Rejects when the file cannot be read. */
  readFile(path: string): Promise<string>;
  /**
   * What a media file is; what is wrong with one that is there and cannot be
   * used; or null when it is missing. A rejection is for something else: the
   * machinery that probes is broken. It is not turned into "not found".
   */
  probe(path: string): Promise<SourceMeta | SourceProblem | null>;
  /**
   * The fonts to set the script's texts in: those that every script can use,
   * and those in the files that this one names, each under its path as written.
   * Asked for only when there is a text: a font takes longer to open than all
   * else about a small script. What is wrong with a file goes to `problems`, by
   * the same path, and null there says that it was not found; that font is then
   * not in the book. A rejection is for something else, as with `probe`.
   */
  fonts(files: readonly FontRef[]): Promise<{ book: FontBook; problems: Record<string, SourceProblem | null> }>;
}

/** A font file that a script names: how it is written there, and where that is. */
export interface FontRef {
  written: string;
  path: string;
}

/** For a script without a text. */
const NO_FONTS: FontBook = { families: [], key: "none", face: () => null };

/** Sets `key` on a record as a property of its own, whatever the key is: `__proto__` is a legal path. */
function put<T>(record: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(record, key, { value, enumerable: true, writable: true, configurable: true });
}

/**
 * Reads the entry file and probes every file it names.
 *
 * In the result, `file` is the entry's own name without its folders, so that
 * diagnostics and timelines are the same wherever the project is kept, and
 * `text` is exactly what was read. `sources` has one key for each path the
 * script names, as written, in source order; its value is what the probe said,
 * untouched, or null for a file the probe did not find.
 *
 * A path the script names is taken relative to the entry file's folder, with
 * `.` and `..` worked out; a path written in full stays as it is. A relative
 * entry gives relative paths: where the process runs is never asked. Files are
 * probed one at a time, in source order, and a file named more than once,
 * however it is spelt, is probed once. An empty path is not probed: it names
 * the folder itself. Nor is one that leads to another machine: the compiler
 * refuses it, and the probe would already have connected to the place.
 *
 * A file with syntax errors loads like any other, since the caller wants its
 * diagnostics from `compile`.
 *
 * Rejects with the reader's error when the entry cannot be read, and with the
 * probe's error when a probe fails; nothing is probed after that.
 */
export async function loadProject(entry: string, io: LoaderIO): Promise<CompileInput> {
  const text = await io.readFile(entry);
  const file = basename(entry);
  const folder = dirname(entry);
  const sources: Record<string, SourceMeta | SourceProblem | null> = {};
  const known = new Map<string, SourceMeta | SourceProblem | null>();
  const { ast } = parse(text, file);
  const refs = collectRefs(ast);
  const placeOf = (written: string): string => (isAbsolute(written) ? normalize(written) : join(folder, written));
  for (const written of refs.sources) {
    let meta: SourceMeta | SourceProblem | null = null;
    if (written !== "" && !isNetworkPath(written)) {
      const path = placeOf(written);
      const seen = known.get(path);
      if (seen !== undefined) meta = seen;
      else {
        meta = (await io.probe(path)) ?? null;
        known.set(path, meta);
      }
    }
    put(sources, written, meta);
  }
  let fonts = NO_FONTS;
  if ([...everyStatement(ast.body)].some((s) => s.kind === "element" && s.element === "text")) {
    const files = refs.fonts.filter((written) => isFontFile(written) && !isNetworkPath(written));
    const { book, problems } = await io.fonts(files.map((written) => ({ written, path: placeOf(written) })));
    fonts = book;
    for (const [written, problem] of Object.entries(problems)) put(sources, written, problem);
  }
  return { file, text, sources, fonts };
}
