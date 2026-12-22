/**
 * Names: finding the word an author probably meant, and saying whether that is
 * sure enough to be put in unasked.
 *
 * The parser asks here too, for the words of the grammar. This file imports
 * nothing, so that it can.
 */

/** The number of single-character insertions, deletions and replacements that turn `a` into `b`. */
export function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row.push(Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    prev = row;
  }
  return prev[b.length]!;
}

/**
 * The candidate closest to `word`, if one is close enough to be what was meant:
 * within two edits, and within one for a word of two to four letters; a single
 * letter is never corrected. A short word must not be turned into a different
 * one (`ink` is not `line`). The closest candidate wins. Of several equally
 * close, one that `word` is the beginning of goes first (`of` is `off` cut
 * short, not `on`), and then the first in the list.
 */
export function nearest(word: string, candidates: readonly string[]): string | undefined {
  let best: string | undefined;
  let bestDistance = Math.min(word.length <= 4 ? 1 : 2, word.length - 1) + 1;
  for (const candidate of candidates) {
    // A difference in length is a lower bound on the distance, and a cheap one.
    if (Math.abs(candidate.length - word.length) > bestDistance) continue;
    const d = editDistance(word, candidate);
    if (d < bestDistance || (d === bestDistance && best !== undefined && candidate.startsWith(word) && !best.startsWith(word))) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best;
}

export interface Suggestion {
  suggestion: string;
  /** Whether a tool may put it in without asking. */
  safe: boolean;
}

/** True when `a` and `b` are the same but for two neighbouring letters that have changed places. */
function swapped(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i + 1 < a.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

/** `card2` and `card3`, `gapX` and `gapY`: names that differ in a number or an axis are different things, however close they look. */
function differInKind(word: string, candidate: string): boolean {
  const digits = (s: string): string => s.replace(/\D/g, "");
  if (digits(word) !== digits(candidate)) return true;
  // A capital at the end of a name is an axis. In a word nobody knows, a small letter may be meant as one too.
  return (/[xyz]$/i.test(word) || /[XYZ]$/.test(candidate)) && word.at(-1) !== candidate.at(-1);
}

/**
 * What to suggest for a word that names nothing, if anything is close enough.
 *
 * `vs check --fix` applies a fix without asking, and a wrong one compiles, so
 * nobody looks at it again. A suggestion is therefore safe only when it is
 * hardly a guess: the word differs from one candidate in case only, or it is
 * one edit, or one swap of two neighbouring letters, away from that candidate
 * and from no other. A name that differs in kind never is.
 */
export function suggest(word: string, candidates: readonly string[]): Suggestion | undefined {
  const names = [...new Set(candidates)];
  const lower = word.toLowerCase();
  const same = names.filter((name) => name.toLowerCase() === lower);
  if (same.length > 0) return { suggestion: same[0]!, safe: same.length === 1 };
  const suggestion = nearest(word, names);
  if (suggestion === undefined) return undefined;
  const slips = names.filter((name) => Math.abs(name.length - word.length) <= 1 && (swapped(word, name) || editDistance(word, name) === 1));
  return { suggestion, safe: slips.length === 1 && slips[0] === suggestion && !differInKind(word, suggestion) };
}
