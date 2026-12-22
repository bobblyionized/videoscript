/**
 * The targets that pictures are drawn into, lent out and taken back.
 *
 * Making a texture takes longer than drawing into one, and nearly every frame
 * wants the sizes of the one before. A target that nobody has wanted for a
 * second is freed; so is the one that has lain there longest, when more lie
 * there than there is room for.
 *
 * What somebody gets has a size that depends on what they ask for, and on
 * nothing else. A larger one that happens to lie there would do as well, but
 * where a picture is read between its texels, or from a coarser level near its
 * end, the last bits depend on how large the texture is, and on whether it is
 * read by its levels at all. So a frame would come out a little differently
 * after others than by itself.
 */
import { createTarget, deleteTarget, forgetLevels, type Target } from "./gl/targets.js";

/** So many frames a target lies there before it is freed. */
const KEEP_FRAMES = 60;
/** What may lie there unused, in bytes. A panel that grows wants a larger target every few frames, and leaves the last one behind. */
const MOST_IDLE = 128 * 1024 * 1024;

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

  /** A target with room for something of this size, of bytes or of half floats, or with `exact` one that has no more than that. What was drawn into it before is still there. */
  borrow(width: number, height: number, fine = false, exact = false): Target {
    const [w, h] = exact ? [width, height] : [roomFor(width), roomFor(height)];
    // The one that was given back last: the others can go the sooner.
    const at = this.idle.map(({ target }) => target.width === w && target.height === h && target.fine === fine).lastIndexOf(true);
    const target = at >= 0 ? this.idle.splice(at, 1)[0]!.target : createTarget(this.gl, w, h, fine);
    if (at >= 0) forgetLevels(this.gl, target.texture);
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
