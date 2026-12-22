/**
 * Included files: `include "parts/cards.vs"` makes way for what the file says.
 *
 * All paths, those in an included file too, are counted from the main file. A
 * file is put in once, by the first line that asks for it: what it says are
 * mostly names, and a second time every one of them would be taken.
 */
import { isNetworkPath } from "../compile/paths.js";
import type { File, IncludeStmt, TopStmt } from "../syntax/ast.js";
import { quoteString, type Report } from "../syntax/lexer.js";

/** One spelling for each file: `./parts.vs` and `more/../parts.vs` are `parts.vs`. */
export function plainPath(path: string): string {
  const out: string[] = [];
  for (const part of path.replace(/\\/g, "/").split("/")) {
    if (part === "." || (part === "" && out.length > 0)) continue;
    if (part === ".." && out.length > 0 && out.at(-1) !== "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

/** The statements of a file with those of the files it includes. `main` is the file's own name; `includes` has the others by `plainPath` of what is written. Null, with a report, when one is not there: whatever it was to bring would be missed all over the script. */
export function flatten(file: File, main: string, includes: Readonly<Record<string, File>>, report: Report): TopStmt[] | null {
  const out: TopStmt[] = [];
  let missing = false;
  /** Files that are in, or that have been complained about. */
  const done = new Set<string>();
  const reading: string[] = [plainPath(main)];
  const put = (s: IncludeStmt): void => {
    const written = s.path.value;
    const path = plainPath(written);
    if (isNetworkPath(written)) {
      report("E213", s.path.span, `${quoteString(written)} is on the network, and a script names files on this machine only: copy the file into the project`);
    } else if (reading.includes(path)) {
      report("E307", s.path.span, reading.at(-1) === path ? `${quoteString(written)} is this file: it cannot be put into itself` : `${quoteString(written)} is being read already: ${[...reading.slice(reading.indexOf(path)), path].join(", ")} go round in a circle`);
    } else if (!done.has(path)) {
      done.add(path);
      const found = Object.hasOwn(includes, path) ? includes[path] : undefined;
      if (found === undefined) {
        missing = true;
        const from = s.span.file === undefined ? "" : `: a path is counted from the folder of ${main}, also in a file that it includes`;
        report("E307", s.path.span, `the file ${quoteString(written)} was not found, or cannot be read${from}`);
        return;
      }
      reading.push(path);
      walk(found);
      reading.pop();
    }
  };
  const walk = ({ body }: File): void => {
    for (const s of body) {
      if (s.kind === "include") put(s);
      else out.push(s);
    }
  };
  walk(file);
  return missing ? null : out;
}
