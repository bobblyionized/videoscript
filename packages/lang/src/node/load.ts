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
import { isNetworkPath } from "../compile/paths.js";
import { put } from "../compile/scope.js";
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
   * The font families that can be used. Read once, after the entry file has
   * been read and its files probed, so a reader that decides the fonts from
   * the text can set them while it reads.
   */
  fonts: string[];
}

/** How many files one script can include, with those that they do: a piece that was made to never end ends here. */
const MAX_INCLUDES = 256;

/**
 * Reads the entry file, the files it includes, and those that they do, and
 * probes every file that any of them names.
 *
 * In the result, `file` is the entry's own name without its folders, so that
 * diagnostics and timelines are the same wherever the project is kept, and
 * `text` is exactly what was read. `sources` has one key for each path the
 * script names, as written, in source order; its value is what the probe said,
 * untouched, or null for a file the probe did not find. `includes` has the text
 * of each included file under the path as written; one that cannot be read is
 * left out, and the compiler says so at the line that asks for it.
 *
 * A path the script names, also in a file that is included, is taken relative to the entry file's folder, with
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
  const includes: Record<string, string> = {};
  const texts = new Map([[normalize(entry), text]]);
  const named = collectRefs(parse(text, file).ast);
  // Grows while it is gone through: an included file is read for what it names when its turn comes.
  const paths = [...named.sources];
  const files = [...named.includes];
  for (let i = 0; i < files.length && texts.size <= MAX_INCLUDES; i++) {
    const written = files[i]!;
    if (written === "" || isNetworkPath(written) || Object.hasOwn(includes, written)) continue;
    const path = isAbsolute(written) ? normalize(written) : join(folder, written);
    let content = texts.get(path);
    if (content === undefined) {
      try {
        content = await io.readFile(path);
      } catch {
        continue;
      }
      texts.set(path, content);
      const more = collectRefs(parse(content, written, true).ast);
      paths.push(...more.sources);
      files.push(...more.includes);
    }
    put(includes, written, content);
  }
  for (const written of paths) {
    if (Object.hasOwn(sources, written)) continue;
    let meta: SourceMeta | SourceProblem | null = null;
    if (written !== "" && !isNetworkPath(written)) {
      const path = isAbsolute(written) ? normalize(written) : join(folder, written);
      const seen = known.get(path);
      if (seen !== undefined) meta = seen;
      else {
        meta = (await io.probe(path)) ?? null;
        known.set(path, meta);
      }
    }
    put(sources, written, meta);
  }
  return { file, text, sources, fonts: [...io.fonts], ...(files.length > 0 && { includes }) };
}
