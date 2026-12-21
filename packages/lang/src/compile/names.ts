/**
 * Names: finding the word an author probably meant.
 *
 * The parser has its own copy of this rule for the words of the grammar. The
 * two must agree, because a suggestion from either comes with a fix that tools
 * apply without asking.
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
 * letter is never corrected. A short word must not be "fixed" into a different
 * one (`ink` is not `line`). The closest candidate wins, and the first of
 * several equally close.
 */
export function nearest(word: string, candidates: readonly string[]): string | undefined {
  let best: string | undefined;
  let bestDistance = Math.min(word.length <= 4 ? 1 : 2, word.length - 1) + 1;
  for (const candidate of candidates) {
    // A difference in length is a lower bound on the distance, and a cheap one.
    if (Math.abs(candidate.length - word.length) >= bestDistance) continue;
    const d = editDistance(word, candidate);
    if (d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best;
}
