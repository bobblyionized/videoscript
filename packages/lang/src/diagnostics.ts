/**
 * Diagnostics: the one shape every stage (lexer, parser, compiler, loader)
 * reports problems in, and the one way they are printed.
 */
import type { Suggestion } from "./compile/names.js";
import type { Span } from "./syntax/ast.js";

/**
 * One problem in one place. Lines and columns are 1-based and end columns are
 * exclusive, as in `Span`. `suggestion` is the word the author probably meant;
 * `fix` is an edit that can be applied without asking: replace the range with
 * `text` (a range of zero width inserts).
 */
export interface Diagnostic {
  code: string;
  severity: "error" | "warning" | "info";
  file: string;
  line: number;
  col: number;
  endLine: number;
  endCol: number;
  message: string;
  suggestion?: string;
  fix?: { line: number; col: number; endLine: number; endCol: number; text: string };
}

/** Every code any stage may report, in the order of the language reference. */
export const ALL_CODES: string[] = [
  "E101", // unexpected character
  "E102", // bad indentation
  "E103", // unterminated string
  "E110", // unexpected token
  "E111", // unknown statement
  "E201", // unknown name (image, palette colour, let)
  "E202", // unknown property
  "E203", // unknown easing
  "E204", // wrong unit
  "E205", // unknown mark or scene
  "E206", // duplicate name or ID
  "E208", // unknown font
  "E209", // value out of range
  "E210", // beats used without tempo
  "E211", // project needs a size and a frame rate
  "E212", // property does not apply to this element
  "E213", // path on the network
  "E214", // a calculation without a result
  "E215", // two paints that cannot turn into each other
  "E216", // `count` in a text without `{}`
  "E217", // a drawing that cannot be read
  "E301", // scene needs a duration
  "E302", // element extends past its scene
  "E303", // zero or negative duration
  "E304", // time before the start
  "E305", // overlapping animations of one property
  "E306", // a part that uses itself
  "E307", // a file that cannot be included
  "E308", // nothing before this
  "E309", // a place that cannot be reached by name
  "E310", // no room for a transition
  "W401", // unused let, image, part or palette colour
  "W404", // no scenes
  "W405", // file not found
  "W406", // character not in the font
  "W407", // right-to-left text
  "W408", // `blur on` or `blur off`
  "W409", // an entrance and an exit that had to be shortened
  "W410", // parts of a drawing that are left out
  "W501", // a text that is gone before it can be read
  "W502", // more colours than expected
  "W503", // more fonts than expected
  "W504", // a text too close in colour to what is behind it
  "W505", // a text too close to the edge
  "W506", // a longer standstill than expected
];

/** The severity a code stands for: its first letter says it, so no stage can label a code differently from another. */
export function severityOf(code: string): Diagnostic["severity"] {
  if (code.startsWith("E")) return "error";
  if (code.startsWith("W")) return "warning";
  return "info";
}

/** Builds a diagnostic for a source range, in the file the range names or else in `file`. Optional parts that are not given are left out, not set to undefined. */
export function diagnostic(
  code: string, file: string, span: Span, message: string,
  extra: { suggestion?: string; fix?: Diagnostic["fix"] } = {},
): Diagnostic {
  const d: Diagnostic = {
    code, severity: severityOf(code), file: span.file ?? file,
    line: span.line, col: span.col, endLine: span.endLine, endCol: span.endCol,
    message,
  };
  if (extra.suggestion !== undefined) d.suggestion = extra.suggestion;
  if (extra.fix !== undefined) d.fix = extra.fix;
  return d;
}

/**
 * What a diagnostic on a misspelt word at `span` carries besides its message:
 * the word that was probably meant, and a fix that puts it in when `suggest`
 * calls that safe. `text` is how the word is written there.
 */
export function correction(span: Span, found: Suggestion | undefined, text = found?.suggestion ?? ""): Parameters<typeof diagnostic>[4] {
  if (found === undefined) return undefined;
  // What stands here may be the name of a part's value, and the word that is wrong be written where the part is used.
  const at = span.written === undefined ? span : span.written;
  if (!found.safe || at === null || at.file !== span.file) return { suggestion: found.suggestion };
  const { line, col, endLine, endCol } = at;
  return { suggestion: found.suggestion, fix: { line, col, endLine, endCol, text } };
}

/**
 * One line of text for a terminal or a log:
 * `CODE file:line:col message`, then ` → did you mean "x"?` and
 * ` fix: L:C-L:C="text"` when present. The fix text is written as a JSON
 * string so the line stays one line whatever the text holds.
 */
export function formatDiagnostic(d: Diagnostic): string {
  let out = `${d.code} ${d.file}:${d.line}:${d.col} ${d.message}`;
  if (d.suggestion !== undefined) out += ` → did you mean "${d.suggestion}"?`;
  if (d.fix !== undefined) out += ` fix: ${d.fix.line}:${d.fix.col}-${d.fix.endLine}:${d.fix.endCol}=${JSON.stringify(d.fix.text)}`;
  return out;
}
