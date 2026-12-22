/**
 * How pictures of one shape stand on a sheet: the arithmetic of it, for whoever
 * draws the sheet (FFmpeg for the frames of a video, a page for those of a
 * piece).
 */

/** What a sheet has room for, in pixels. */
export interface Room {
  /** The longest that a side of the sheet may be. */
  side: number;
  /** What is between the pictures, and around them. */
  gap: number;
  /** The height of the strip over each picture, for what is said of it. */
  strip: number;
  /** How many times as large as it is a picture may be drawn. */
  largest: number;
}

export interface Tiling {
  columns: number;
  rows: number;
  /** The size of a picture. */
  width: number;
  height: number;
}

/** So much of the largest size that they could have the pictures keep, when the sheet is smaller for it. */
const NEARLY = 0.9;

/**
 * The rows and columns of `count` pictures of this shape, and their size: as
 * large as the sheet lets them be, or nearly, on the smallest sheet that does.
 */
export function tile(count: number, shape: { width: number; height: number }, { side, gap, strip, largest }: Room): Tiling {
  /** How much of a side each of so many has. */
  const share = (n: number): number => (side - gap * (n + 1)) / n;
  // A hair over, so that what is a whole number but for rounding is that number.
  const pixels = (length: number): number => Math.max(1, Math.floor(length + 1e-6));
  const tilings = Array.from({ length: count }, (_, i) => {
    const columns = i + 1;
    const rows = Math.ceil(count / columns);
    const scale = Math.min(largest, share(columns) / shape.width, (share(rows) - strip) / shape.height);
    return { columns, rows, width: pixels(shape.width * scale), height: pixels(shape.height * scale) };
  });
  const area = ({ columns, rows, width, height }: Tiling): number => (columns * (width + gap) + gap) * (rows * (height + strip + gap) + gap);
  const widest = Math.max(...tilings.map(({ width }) => width));
  // Of two that are as small, the one with fewer rows: a sheet is read along them.
  return tilings.filter(({ width }) => width >= NEARLY * widest).reduceRight((best, tiling) => (area(tiling) < area(best) ? tiling : best));
}
