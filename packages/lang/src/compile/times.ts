/**
 * Time: the frame a written time falls on, and how long a written duration is.
 *
 * Built on values.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It owns the tempo and works out the marks. Where the
 * scenes are is filled in by `readScenes` in piece.ts, before any time is asked
 * for that depends on it.
 *
 * How time is handled, since everything else leans on it:
 *   - All arithmetic is in frames, which may be fractional, and is exact until
 *     the end. Scenes are laid end to end on a running total. A block (the
 *     piece, a scene, an element) knows its exact bounds, and every time written
 *     in it is measured from those: a bare time from its start, `end` from its
 *     end. Marks, scene edges and `@bar:beat` positions are absolute. So a beat
 *     is the same moment however it is reached.
 *   - What appears, goes or jumps does so on a whole frame, the exact time
 *     rounded with `round`, and in no other way: the bounds of scenes and of
 *     elements, the start of a flash, a still value written with `at`, the jump
 *     at the start of a move. What happens on one beat is seen on one frame.
 *   - What moves keeps its exact time. Its keys are absolute timeline frames and
 *     may be fractional.
 *   - A time that misses its block by less than a frame is on the block's
 *     edge: that much is rounding, and is never an error.
 *   - `<` and `>` are the exact start and end of the statement of the same kind
 *     that is before in the block. The copies of a loop are one statement.
 */
import { correction } from "../diagnostics.js";
import { partsOf } from "../expand/sums.js";
import type { BesideValue, ElementKind, MposValue, NumValue, Scalar, SceneStmt, Span, TimeExpr, Unit } from "../syntax/ast.js";
import type { SceneInfo } from "../timeline/ir.js";
import type { Crossing } from "./crossings.js";
import type { EffectLines } from "./effect-lines.js";
import { lineOf } from "./findings.js";
import type { Added, Motion } from "./motion.js";
import { suggest } from "./names.js";
import type { MarkRec } from "./scope.js";
import { durationFrames, namedColor, positionFrames, tidy, type Tempo } from "./units.js";
import { Values, describeValue } from "./values.js";

/**
 * Two times closer than this, in frames, are the same time. It is well above
 * the noise a sum of times can pick up, a millionth or so for each time that
 * went through `tidy`, and far below any difference that could be meant.
 */
export const EPS = 1e-4;
/**
 * How far a time may fall outside its block and still be taken as the block's
 * edge: anything under one frame. A scene in beats and an element in seconds
 * that is meant to be as long rarely agree to the last fraction of a frame.
 * That is rounding, not a mistake, and it must not be reported as one.
 */
export const SLACK = 1 - EPS;
/** The longest time anything may be, in frames: half a year at 60 fps. Beyond it whole frames stop being exact. */
const MAX_FRAMES = 1e9;
/** What stands in for a missing `tempo`, once its absence has been reported. */
const STAND_IN_TEMPO: Tempo = { bpm: 120, offset: 0 };

/** What can count from the one before it with `<` and `>`, each kind for itself. */
export type Kind = "element" | "animation" | "flash" | "palette";

/** A statement that the next one of its kind can count from. */
export interface Beside {
  /** One that depends on how many letters or words there are is not a number. */
  t0: number;
  t1: number;
  /** Its line; of a copy that of the loop. */
  line: Span;
  /** False when something is wrong with its times, which has been said. */
  sound: boolean;
  /** What would give it an end of its own, when it has none and goes on for as long as its block. */
  open: string | undefined;
  /** The one before it. `noted` fills it in. */
  before: Beside | undefined;
}

/** A block of time that statements are written in: the piece, a scene, or an element. */
export interface Block {
  /** The exact bounds: what the times written in the block are measured from. */
  t0: number;
  t1: number;
  /** The frames the block is there for, [start, end): its bounds, rounded. */
  start: number;
  end: number;
  /** The scene the block is, or is inside. */
  scene: SceneRec | null;
  kind: "piece" | "scene" | "element";
  /** For an element with others in it: which one it is, for messages. */
  holder?: ElementKind;
  /** Inside a panel, near or far: the size of its box where that is largest. A percent in a place or a size is a share of the box. */
  panel?: { w: number; h: number } | undefined;
  /**
   * In a copy of a loop that has no place of its own, which stands in the middle of the frame: where the frame's corner is
   * from there. What is in it is placed in the frame all the same, as it would be without the loop.
   */
  corner?: readonly [x: number, y: number, z: number] | undefined;
  /** False when the bounds are a stand-in after a problem, or the block is empty: then nothing inside is blamed for not fitting. */
  sound: boolean;
  /** The last statement of each kind so far. */
  last: { [K in Kind]?: Beside };
}

/** What `<` and `>` mean for one statement. */
export interface Near {
  kind: Kind;
  before: Beside | undefined;
}
/** The statement before the one on `line`. When that is a copy of the same loop, it is the one before the loop. */
export function nearOf(block: Block, kind: Kind, line: Span): Near {
  const last = block.last[kind];
  return { kind, before: last?.line === line ? last.before : last };
}
/** Notes a statement for the next one of its kind. The copies of a loop, which have one line, become one. */
export function noted(block: Block, kind: Kind, own: Beside): void {
  const last = block.last[kind];
  if (last?.line === own.line) {
    last.t0 = Math.min(last.t0, own.t0);
    last.t1 = Math.max(last.t1, own.t1);
    last.sound &&= own.sound;
    last.open ??= own.open;
    return;
  }
  // Nobody asks for the one before that.
  if (last !== undefined) last.before = undefined;
  own.before = last;
  block.last[kind] = own;
}

export interface Counter {
  backdrops: number;
}
export interface SceneRec {
  stmt: SceneStmt;
  info: SceneInfo;
  /** The exact bounds. Those in `info` are rounded. */
  t0: number;
  t1: number;
  sound: boolean;
  counter: Counter;
  /** The camera and finish statements written in the scene. */
  motions: Motion[];
  /** What the scene adds to the camera and the finish. */
  added: Added[];
  /** What is done to the picture of the scene. */
  effects: EffectLines;
  /** The palette names that have another colour in the scene, at least for a while. */
  changing: ReadonlySet<string>;
  /** How it takes over from the one before it. */
  crossing?: Crossing;
  /** The scene after it. */
  next?: SceneRec;
}

/**
 * The whole frame a time is on. Everything that is there on one frame and not
 * on the one before it goes through here, so that two things at the same time
 * are never a frame apart. A half goes up, and so does what is within `EPS` of
 * a half: 84.375 + 28.125 and 4 x 28.125 are one beat, and must be one frame
 * whichever side of 112.5 the noise has left them on.
 */
export const round = (frames: number): number => Math.floor(frames + 0.5 + EPS);

export class Times extends Values {
  protected tempo: Tempo | null = null;
  /** When the last scene ends, exactly, and the frame that is on: the length of the piece. */
  protected t1 = 0;
  protected end = 0;
  protected readonly sceneByName = new Map<string, SceneRec>();
  private tempoMissing = false;
  /** True while the tempo's offset is read: marks and scenes are not known yet, and may depend on it. */
  private plain = false;

  protected readTempo(): void {
    const s = this.tempoStmt;
    if (s === undefined) return;
    const bpm = this.number(s.bpm, "number", "the tempo");
    if (bpm === undefined) return;
    if (!(bpm > 0)) {
      this.report("E209", s.bpm.span, "the tempo is more than zero beats per minute");
      return;
    }
    this.tempo = { bpm, offset: 0 };
    if (s.offset === undefined) return;
    // The offset is read with an offset of zero, and before marks and scenes, which may be written in beats themselves.
    this.plain = true;
    const frames = this.time(s.offset, { t0: 0, t1: 0, start: 0, end: 0, scene: null, kind: "piece", sound: false, last: {} }, "the tempo's offset");
    this.plain = false;
    if (frames !== undefined) this.tempo.offset = tidy(frames / this.fps);
  }

  protected piece(): Block {
    return { t0: 0, t1: this.t1, start: 0, end: this.end, scene: null, kind: "piece", sound: this.end > 0, last: {} };
  }

  /** How a block is named in a message about a statement written in it. */
  protected where(block: Block): string {
    if (block.kind === "element") return "its element";
    return block.scene !== null ? `the scene "${block.scene.info.name}"` : "the piece";
  }

  /**
   * Reports a statement that starts when its block is over: it could never be
   * seen, and is nearly always a time counted from the wrong start. It is
   * measured in frames, like what is drawn. Says whether it did.
   */
  protected startsTooLate(what: string, t: number, block: Block, at: Span): boolean {
    const f = round(t);
    if (!block.sound || f < block.end) return false;
    const frames = (n: number): string => `${n} frame${n === 1 ? "" : "s"}`;
    this.report("E302", at, block.kind === "element"
      ? `${what} starts ${frames(f - block.start)} into its element, which is ${frames(block.end - block.start)} long: a bare time counts from the start of the element, not of the scene`
      : `${what} starts when ${this.where(block)} is over (on frame ${f}, and it ends on frame ${block.end})`);
    return true;
  }

  /** The block a statement is in, in a message. Only a group has elements in it. */
  private around(block: Block, kind: Kind): string {
    return kind === "element" && block.kind === "element" ? "the group it is in" : this.where(block);
  }

  /**
   * Reports what starts at the end of something that has none of its own, so
   * that nothing is left of the block for it. Says whether it did.
   */
  protected waitsForEver(at: TimeExpr | undefined, t: number, block: Block, { kind, before }: Near): boolean {
    if (at?.base.kind !== "beside" || at.base.edge !== "end" || before?.open === undefined || !block.sound || round(t) < block.end) return false;
    this.report("E308", at.span, `">" is the end of the ${kind} on ${lineOf(before.line, at.span)}, which ${kind === "element" ? "is there" : "goes on"} until ${this.around(block, kind)} ends: give that one ${before.open}`);
    return true;
  }

  /** `<` or `>`: the start or the end of the statement before. */
  private beside(base: BesideValue, block: Block, what: string, near: Near | undefined): number | undefined {
    const sign = base.edge === "start" ? "<" : ">";
    if (near === undefined) this.report("E308", base.span, `"${sign}" is the ${base.edge} of the element or the animation before, and has no meaning in ${what}`);
    else if (near.before === undefined) {
      this.report("E308", base.span, `there is no ${near.kind} before this one in ${this.around(block, near.kind)}, and "<" and ">" are the start and the end of that`);
    } else if (near.before.sound) {
      const t = base.edge === "start" ? near.before.t0 : near.before.t1;
      if (!Number.isNaN(t)) return t;
      this.report("E308", base.span, `"${sign}" is the ${base.edge} of the ${near.kind} on ${lineOf(near.before.line, base.span)}, which goes on letter by letter or word by word, so that its ${base.edge} depends on how many there are: write the time itself, as in "at 20f"`);
    }
    return undefined;
  }

  /** Beats were written and there is no tempo. Said once, with a stand-in tempo from then on: one missing line is one diagnostic. */
  private needTempo(at: Span): void {
    if (!this.tempoMissing) this.report("E210", at, 'beats and bars need a tempo: add a line such as "tempo 120" at the top level');
    this.tempoMissing = true;
    this.tempo = { ...STAND_IN_TEMPO };
  }

  /** The length of a written time, in frames. `at` is where it is used. */
  private frames(v: NumValue, what: string, at: Span): number | undefined {
    let sum = 0;
    for (const part of partsOf(v)) {
      const d = this.partFrames(part.value, part.unit, what, at);
      if (d === undefined || v.more === undefined) return d;
      sum += d;
    }
    return tidy(sum);
  }

  private partFrames(value: number, unit: Unit, what: string, at: Span): number | undefined {
    let d = durationFrames(value, unit, { fps: this.fps, tempo: this.tempo });
    if (d === "tempo") {
      this.needTempo(at);
      d = durationFrames(value, unit, { fps: this.fps, tempo: this.tempo });
    }
    if (typeof d !== "number") {
      this.report("E204", at, `${what} is a time: write it in s, ms, f, b or bar${unit === "" ? "" : `, not "${unit}"`}`);
      return undefined;
    }
    if (!Number.isFinite(d) || Math.abs(d) > MAX_FRAMES) {
      this.report("E209", at, "this time is too long");
      return undefined;
    }
    return d;
  }

  /** A duration: a length of time, in frames, which may be fractional. */
  protected duration(value: Scalar, what: string): number | undefined {
    const v = this.deref(value);
    if (v === undefined) return undefined;
    if (v.kind === "num") return this.frames(v, what, value.span);
    if (v.kind !== "ident") this.report("E204", value.span, `${what} is a time, not ${describeValue(v)}`);
    else if (this.marks.has(v.name)) this.report("E204", value.span, `${what} is a length of time, and the mark "${v.name}" is a point in time`);
    else if (this.palette.has(v.name) || namedColor(v.name) !== undefined) this.report("E204", value.span, `${what} is a time, and "${v.name}" is a colour`);
    else this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("num"));
    return undefined;
  }

  /** The frame a musical position falls on. */
  private position(pos: MposValue, at: Span): number | undefined {
    let f = positionFrames(pos, { fps: this.fps, tempo: this.tempo });
    if (f === "tempo") {
      this.needTempo(at);
      f = positionFrames(pos, { fps: this.fps, tempo: this.tempo });
    }
    if (typeof f !== "number") {
      this.report("E209", at, "there is no such position: it is BAR:BEAT or BAR:BEAT.SIXTEENTH, each counted from 1, with 4 beats to a bar and 4 sixteenths to a beat");
      return undefined;
    }
    if (!Number.isFinite(f) || Math.abs(f) > MAX_FRAMES) {
      this.report("E209", at, "this position is too late");
      return undefined;
    }
    return f;
  }

  /**
   * The absolute frame of a point in time written in `block`. May be fractional, and may lie outside the block: the caller
   * decides what that means. `near` is for a statement that can count from the one before it.
   */
  protected time(expr: TimeExpr, block: Block, what: string, near?: Near): number | undefined {
    let t = expr.base.kind === "beside" ? this.beside(expr.base, block, what, near) : this.timeBase(expr.base, block, what, expr.base.span);
    if (t === undefined) return undefined;
    for (const { sign, value } of expr.offsets) {
      const d = this.duration(value, "the amount a time is moved by");
      if (d === undefined) return undefined;
      t += sign === "-" ? -d : d;
    }
    return t;
  }

  private timeBase(base: Exclude<TimeExpr["base"], BesideValue>, block: Block, what: string, at: Span): number | undefined {
    if (base.kind === "mpos") return this.position(base, at);
    if (base.kind === "num") {
      const d = this.frames(base, what, at);
      return d === undefined ? undefined : block.t0 + d;
    }
    // What could not be worked out has been reported.
    if (base.kind !== "ident") return undefined;
    const name = base.name;
    if (name === "end") return block.t1;
    if (name.includes(".")) return this.sceneEdge(base.name, base.span, block);
    if (this.lets.has(name)) {
      const v = this.deref(base);
      if (v === undefined) return undefined;
      // A let that names a mark, or `end`, is read as that; it is no longer a let, so this cannot go round again.
      if (v.kind === "num" || v.kind === "mpos" || v.kind === "ident") return this.timeBase(v, block, what, at);
      this.report("E204", at, `${what} is a time, and "${name}" is ${describeValue(v)}`);
      return undefined;
    }
    const mark = this.marks.get(name);
    if (mark !== undefined && !this.plain) return this.markFrame(mark, at);
    if (this.plain) this.report("E205", base.span, `${what} is a plain time: marks and scenes are placed after it, and may depend on it`);
    else this.unknownName("E205", base.span, `unknown mark "${name}"`, name, [...this.marks.keys(), ...this.letsOf("num")]);
    return undefined;
  }

  /** `NAME.start` or `NAME.end`: an edge of a scene. `scene` names the enclosing one, and `next` the one after it. */
  private sceneEdge(name: string, span: Span, block: Block): number | undefined {
    const parts = name.split(".");
    const sceneName = parts[0]!;
    const edge = parts[1];
    if (parts.length !== 2 || (edge !== "start" && edge !== "end")) {
      const near = parts.length === 2 ? suggest(edge ?? "", ["start", "end"]) : undefined;
      this.report("E205", span, `"${name}" is not a time: an edge of a scene is written SCENE.start or SCENE.end`,
        correction(span, near && { suggestion: `${sceneName}.${near.suggestion}`, safe: near.safe }));
      return undefined;
    }
    const named = this.sceneByName.get(sceneName);
    const rec = sceneName === "scene" && block.scene !== null ? block.scene : sceneName === "next" ? (named ?? block.scene?.next) : named;
    if (rec !== undefined && !this.plain) return edge === "start" ? rec.t0 : rec.t1;
    if (this.plain) {
      this.report("E205", span, "the tempo's offset is a plain time: scenes are placed after it, and may depend on it");
      return undefined;
    }
    const message = sceneName === "scene" ? '"scene" means the enclosing scene, and there is none here'
      : sceneName !== "next" ? `unknown scene "${sceneName}"`
      : block.scene === null ? '"next" means the scene after the enclosing one, and there is none here'
      : `there is no scene after "${block.scene.info.name}"`;
    // Never a fix, for the reason `unknownName` in scope.ts gives.
    const found = suggest(sceneName, [...this.sceneByName.keys()]);
    this.report("E205", span, message, found && { suggestion: `${found.suggestion}.${edge}` });
    return undefined;
  }

  /** The frame of a mark, worked out the first time it is asked for, so that marks can be built on each other in any order. */
  protected markFrame(rec: MarkRec, at: Span): number | undefined {
    if (rec.state === "busy") {
      this.report("E205", at, `the mark "${rec.stmt.name}" is defined in terms of itself`);
      return undefined;
    }
    if (rec.state === "new") {
      rec.state = "busy";
      const t = this.time(rec.stmt.at, this.piece(), `the time of the mark "${rec.stmt.name}"`);
      rec.state = "done";
      if (t !== undefined) {
        if (t < -EPS) this.report("E304", rec.stmt.at.span, `the mark "${rec.stmt.name}" is before the start of the piece`);
        else rec.frame = tidy(t);
      }
    }
    return rec.frame;
  }
}
