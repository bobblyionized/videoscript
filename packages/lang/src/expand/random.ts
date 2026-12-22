import { chance } from "../timeline/noise.js";

/** FNV-1a, 32 bits. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h;
}

/**
 * The numbers `rand` and its like draw, from 0 up to 1. They belong to the
 * piece's seed and to a place in the piece, given by its path: the same place
 * has the same numbers every time, and moving other things about in the script
 * does not shuffle them.
 */
export class Random {
  /** Worked out when it is first needed: most places have no number to draw. */
  private own: number | undefined;
  private drawn = 0;

  constructor(
    private readonly seed: number,
    private readonly path: string,
  ) {}

  next(): number {
    this.own ??= Math.imul(this.seed, 0x9e3779b1) ^ hash(this.path);
    return chance(this.own, this.drawn++);
  }

  /** The one number that belongs to the piece's seed and `key`, wherever in the piece it is asked for. */
  shared(key: number): number {
    return new Random(this.seed, `=${key}`).next();
  }
}
