/**
 * The problems found in a piece, each of them once.
 *
 * A line in a part or a loop is worked on once for every copy of it, and what is
 * wrong with it is found as often. It is one mistake on one line, so it is said
 * once. When only some of the copies have it, it is also said which.
 */
import { diagnostic, type Diagnostic } from "../diagnostics.js";
import type { Copy, Span } from "../syntax/ast.js";
import type { Report } from "../syntax/lexer.js";

interface Found {
  diagnostic: Diagnostic;
  /** The line that was worked on when it was first found, and the copies of it that have it. */
  line: Span | null;
  copies: Set<string>;
}

export class Findings {
  private readonly found = new Map<string, Found>();
  /** The line that is being worked on, and the copy it is worked on for. */
  private line: Span | null = null;
  private copy: string | undefined;
  /** In how many copies each line has been worked on. */
  private readonly visits = new Map<Span, number>();

  constructor(private readonly file: string) {}

  /** Whoever starts on a line says so here, with the copy the line is in if it is in one. */
  at(line: Span, copy: string | undefined): void {
    this.back(line, copy);
    if (copy !== undefined) this.visits.set(line, (this.visits.get(line) ?? 0) + 1);
  }

  /** Goes back to a line after others, or to none. */
  back(line: Span | null, copy?: string): void {
    this.line = line;
    this.copy = copy;
  }

  readonly report: Report = (code, span, message, extra) => {
    const key = `${code} ${span.file ?? ""} ${span.line}:${span.col}-${span.endLine}:${span.endCol}`;
    let found = this.found.get(key);
    if (found === undefined) this.found.set(key, (found = { diagnostic: diagnostic(code, this.file, span, message, extra), line: this.line, copies: new Set() }));
    if (this.copy !== undefined) found.copies.add(this.copy);
  };

  /** All of them, in the order they were found. `copies` says what each copy is. */
  list(copies: Readonly<Record<string, Copy>> = {}): Diagnostic[] {
    return [...this.found.values()].map(({ diagnostic: d, line, copies: having }) => {
      const [first] = having;
      if (first === undefined || line === null || having.size >= (this.visits.get(line) ?? 0)) return d;
      return { ...d, message: `${d.message} (${which(first, copies)}${having.size > 1 ? `, and ${having.size - 1} more` : ""})` };
    });
  }
}

/** Which copy a path stands for, in words: by its name, by its number in the loop, or by the line that uses the part. */
function which(path: string, copies: Readonly<Record<string, Copy>>): string {
  if (!path.includes("/")) return `in ${path}`;
  for (let at: string | undefined = path; at !== undefined; at = copies[at]?.outer) {
    const copy: Copy | undefined = copies[at];
    if (copy?.n !== undefined) return `in copy ${copy.i! + 1} of ${copy.n}`;
  }
  const use = copies[path];
  return use === undefined ? `in ${path}` : `as used on ${lineOf(use.span)}`;
}

/** A line as a message names it. `from` is where the message is: the file is only named when it is another. */
export function lineOf(span: Span, from?: Span): string {
  return `line ${span.line}${span.file === from?.file ? "" : ` of ${span.file ?? "the main file"}`}`;
}
