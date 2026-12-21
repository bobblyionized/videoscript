/**
 * Fixes: applying the edits that diagnostics carry.
 *
 * A fix replaces a range of the text (a range of zero width inserts). Its
 * lines and columns are those of the text the diagnostics were made from:
 * 1-based, the end exclusive, columns counted in UTF-16 code units from the
 * start of the line, as in `Span`.
 *
 * `applyFixes` never throws. A fix that points outside the text is ignored.
 * Of two fixes that overlap, the one that starts first is applied and the
 * other is left out: its range no longer means what it meant, and checking the
 * result again brings it back if it is still wanted.
 */
import type { Diagnostic } from "./diagnostics.js";

interface Edit {
  /** Offsets into the text, the end exclusive. */
  start: number;
  end: number;
  text: string;
}

/**
 * Applies every fix among the diagnostics to the text they were made from, and
 * returns the new text. The result does not depend on the order of the
 * diagnostics, except that of two different edits of exactly the same place
 * the first given is the one applied. The edits are made last position first,
 * so that an edit never moves the place of one still to be made.
 */
export function applyFixes(text: string, diagnostics: Diagnostic[]): string {
  /** Where each line starts. A final line break is followed by one more, empty, line: a fix may add to the end of the file. */
  const starts: number[] = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);

  /** The offset of a line and column, or `undefined` when the text has no such place. */
  const offset = (line: number, col: number): number | undefined => {
    if (!Number.isInteger(line) || !Number.isInteger(col) || line < 1 || line > starts.length || col < 1) return undefined;
    const start = starts[line - 1]!;
    // The line ends before its line break, and before the "\r" of a Windows one, which the lexer does not count either.
    let end = line < starts.length ? starts[line]! - 1 : text.length;
    if (end > start && text.charCodeAt(end - 1) === 13) end--;
    const at = start + col - 1;
    return at <= end ? at : undefined;
  };

  const edits: Edit[] = [];
  for (const d of diagnostics) {
    const fix = d.fix;
    if (fix === undefined || typeof fix.text !== "string") continue;
    const start = offset(fix.line, fix.col);
    const end = offset(fix.endLine, fix.endCol);
    if (start === undefined || end === undefined || end < start) continue;
    edits.push({ start, end, text: fix.text });
  }
  if (edits.length === 0) return text;

  // In the order of the text. The sort is stable, so edits at the same place stay in the order they were given.
  edits.sort((a, b) => a.start - b.start || a.end - b.end);
  const kept: Edit[] = [];
  for (const edit of edits) {
    const last = kept[kept.length - 1];
    if (last !== undefined) {
      // Reaches into the range of the edit before it.
      if (edit.start < last.end) continue;
      // The same point as an insertion already taken: the same insertion given twice, or a second one that would have to go before or after it.
      if (edit.start === edit.end && last.start === last.end && edit.start === last.start) continue;
    }
    kept.push(edit);
  }

  let out = text;
  for (let i = kept.length - 1; i >= 0; i--) {
    const edit = kept[i]!;
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}
