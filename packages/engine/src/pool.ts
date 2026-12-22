/**
 * The targets that pictures are drawn into, lent out and taken back.
 *
 * Making a texture takes longer than drawing into one, and nearly every frame
 * wants the sizes of the one before. A target that nobody has wanted for a
 * second is freed; so is the one that has lain there longest, when more lie
 * there than there is room for.
 */
import { createTarget, deleteTarget, type Target } from "./gl/targets.js";

/** So many frames a target lies there before it is freed. */
const KEEP_FRAMES = 60;
/** What may lie there unused, in bytes. A panel that grows wants a larger target every few frames, and leaves the last one behind. */
const MOST_IDLE = 128 * 1024 * 1024;
/** A free target is taken when it is no more than this much larger than what is wanted: it has to be cleared whole. */
const ROOMY = 2;
/** For something small any of the small ones will do. */
const SMALL = 256 * 256;

/** The size of a target for something of this size: a multiple of 64, and of more for a large one, so that a growing thing need not have a new one on every frame. */
export function roomFor(side: number): number {
  const step = side <= 512 ? 64 : side <= 1024 ? 128 : 256;
  return Math.max(step, Math.ceil(side / step) * step);
}

const bytesOf = (target: Target): number => target.width * target.height * (target.fine ? 8 : 4);

export class TargetPool {
  /** What lies there, with the frame it was given back on. The one that has lain there longest comes first. */
  private idle: { target: Target; since: number }[] = [];
  private readonly lent = new Set<Target>();
  private frame = 0;
  private largest = 0;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** A target at least this large, of bytes or of half floats. What was drawn into it before is still there. */
  borrow(width: number, height: number, fine = false): Target {
    const most = Math.max(SMALL, ROOMY * width * height);
    let best = -1;
    this.idle.forEach(({ target }, i) => {
      const area = target.width * target.height;
      if (target.fine !== fine || target.width < width || target.height < height || area > most) return;
      const other = this.idle[best]?.target;
      if (other === undefined || area < other.width * other.height) best = i;
    });
    const target = best >= 0 ? this.idle.splice(best, 1)[0]!.target : createTarget(this.gl, roomFor(width), roomFor(height), fine);
    this.lent.add(target);
    this.largest = Math.max(this.largest, target.width, target.height);
    return target;
  }

  giveBack(target: Target): void {
    if (this.lent.delete(target)) this.idle.push({ target, since: this.frame });
  }

  /** A frame has been drawn: frees what has not been wanted for a while. */
  tick(): void {
    this.frame++;
    let bytes = this.idle.reduce((sum, { target }) => sum + bytesOf(target), 0);
    this.idle = this.idle.filter(({ target, since }) => {
      if (this.frame - since <= KEEP_FRAMES && bytes <= MOST_IDLE) return true;
      bytes -= bytesOf(target);
      deleteTarget(this.gl, target);
      return false;
    });
  }

  /** How many targets there are, what they hold, and the longest side that any has had. */
  stats(): { targets: number; targetBytes: number; largest: number } {
    const all = [...this.lent, ...this.idle.map(({ target }) => target)];
    return { targets: all.length, targetBytes: all.reduce((sum, target) => sum + bytesOf(target), 0), largest: this.largest };
  }

  /** Frees everything, lent or not. */
  dispose(): void {
    for (const target of [...this.lent, ...this.idle.map((one) => one.target)]) deleteTarget(this.gl, target);
    this.lent.clear();
    this.idle = [];
  }
}
