/**
 * The incremental pipeline: one open project, given its file again each time
 * the file is saved, answering with what there is to show and what has to be
 * drawn again.
 *
 * A save goes through five stages:
 *
 *   text → tree           `parse`, of the file and of each file it includes
 *   tree → plain tree     `expandParsed`, which works out calculations and copies
 *   plain tree → timeline `compileExpanded`, with the sources and the fonts
 *   timeline → frames     `frameKeys`, a hash of how each frame looks
 *   frames → segments     `segmentKey` of each two-second range, hashed
 *
 * Each stage remembers what it was last given and what it made of it, and does
 * no work when it is given the same again. A stage that does run, and makes the
 * same as it made before, hands on the object it made before; the stage after
 * it is then given that again and stops there. So a comment added at the end of
 * a file is parsed and compiled, the timeline comes out the same, and nothing
 * after that runs: the state holds the very timeline object it held before.
 *
 * Frames are what takes long: a minute has 3,600 of them. After an edit only
 * those are worked out of which `mayDiffer` cannot say that they are as before.
 * And whoever shows the piece need not wait for them, since the timeline is all
 * that a picture is drawn from: an update can be made in two steps, `take`,
 * which ends with the timeline, and `finish`.
 *
 * Two things follow from what the stages read:
 *   - A timeline records the line of each statement, and a frame does not. An
 *     edit that only moves lines (a comment or a blank line put in the middle)
 *     gives a new timeline, since whoever shows line numbers needs the new
 *     ones, but the segments are neither cut again nor dirty.
 *   - Sound is not part of a frame. Music replaced on disk gives a new
 *     timeline and no dirty segment.
 *
 * A save that does not compile changes nothing that is shown: the state keeps
 * the last timeline that did compile, with its segments, and carries the new
 * diagnostics. The next good save is measured against that timeline.
 *
 * An update can be tried first (`attempt`): its state is there to be looked at,
 * and the project takes it over only if it is kept.
 *
 * Everything here is pure: no clock, no randomness, no file access, no Node
 * API. The hash function is the caller's, so this runs in a browser too.
 */
import { compileExpanded, eachInclude, expandParsed, type CompileInput, type CompileResult, type ParsedFile } from "./compile/compile.js";
import { put } from "./compile/scope.js";
import type { Diagnostic } from "./diagnostics.js";
import type { Expanded } from "./expand/expand.js";
import { parse } from "./syntax/parser.js";
import { mayDiffer } from "./timeline/differ.js";
import type { ShapeSpec, Timeline } from "./timeline/ir.js";
import { dirtySegments, frameKeys, segmentKey, segmentRanges, type ExportSettings, type Segment } from "./timeline/segments.js";

/** How many frames are worked out between two pauses: a few hundredths of a second for the fullest piece. */
const FRAMES_AT_ONCE = 5;

/**
 * What a project is after an update. The timeline, the diagnostics, the frames
 * and the segments are shared with the project and with other states: read
 * them, do not change them. `dirty` and `dirtyRanges` belong to the state.
 */
export interface ProjectState {
  /**
   * Counts the timelines the project has had: 0 before the first good compile,
   * and one more each time `timeline` becomes a different one. It stands still
   * through broken saves and through edits that leave the timeline as it was.
   * The diagnostics can change while it stands still.
   */
  revision: number;
  /** The last good timeline; null before the first good compile. The same object for as long as the revision is the same. */
  timeline: Timeline | null;
  /** Of this update's text, also when the timeline is an earlier one. */
  diagnostics: Diagnostic[];
  /** A hash of how each frame of `timeline` looks, from which the key of any part of it can be made (see `segmentKey`). The same object for as long as they all look the same. A project that works out no hashes has none, no segments and nothing dirty. */
  frames: string[];
  /** The segments of `timeline`, in order; empty when there is no timeline or it has no length. The same object for as long as no segment changes. */
  segments: Segment[];
  /**
   * Indices into `segments` of those that are new or changed since the state
   * before this one, in rising order. After the first good compile that is
   * every segment. Segments that are gone because the piece got shorter are
   * not listed: `segments` is simply shorter.
   */
  dirty: number[];
  /** The frames of the dirty segments as [start, end) ranges, in order, with segments that touch joined into one range. */
  dirtyRanges: [number, number][];
}

/** What there is to show of a project as soon as its text has compiled, before a frame of it has been worked out. */
export type Shown = Pick<ProjectState, "revision" | "timeline" | "diagnostics">;

/** What an update makes of a project. The project is as it was before until this is kept. */
export interface Attempt {
  state: ProjectState;
  /** Makes it the project's state. False, and nothing is done, when the project has taken another one since this was begun. */
  keep(): boolean;
}

export interface ProjectOptions {
  /** False for a project of which nothing is exported: its frames need no hashes then, which for a long piece are most of the work. */
  hashes?: boolean;
}

/** Called between frames, for whoever else is waiting: the work goes on when what it returns has resolved. */
type Pause = () => Promise<void> | undefined;

/** What the parse stage last did. */
interface ParseMemo {
  file: string;
  text: string;
  /** The same object for as long as the tree and the problems are the same. */
  out: ParsedFile;
}

/** The files of a project as they were last parsed: the script, and those it includes by their paths. */
interface ParsedFiles {
  main: ParseMemo;
  includes: Record<string, ParseMemo>;
}

/** What the expansion last did. */
interface ExpandMemo {
  file: string;
  main: ParsedFile;
  includes: Record<string, ParsedFile>;
  out: Expanded;
}

/** What the compile stage last did. */
interface CompileMemo {
  expanded: Expanded;
  /** What was known of the files, as a copy: the caller may change its own. */
  sources: CompileInput["sources"];
  drawings: CompileInput["drawings"] | null;
  /** Stands for what is in the font files. */
  fonts: string;
  out: CompileResult;
}

/** What the stages up to the timeline last did. */
interface Compiled {
  files: ParsedFiles;
  expanded: ExpandMemo;
  memo: CompileMemo;
  /** The last timeline that compiled, which may be that of an earlier text. */
  timeline: Timeline | null;
  revision: number;
}

/** The last timeline whose frames have all been worked out, and what came of it. */
interface Drawn {
  timeline: Timeline;
  frames: string[];
  segments: Segment[];
}

/**
 * Whether two pieces of plain data hold the same, to the last bit of every
 * number, in whatever order they were built; a key without a value is as good
 * as none. That is the difference from `looksSame`, which lets float noise pass
 * between two frames: this decides whether a stage's input or output has
 * changed, and taking "nearly the same" for "the same" there would show the
 * author a stale result.
 */
export function holdsSame(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!holdsSame(a[i], b[i])) return false;
    return true;
  }
  const [one, other] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const [keys, others] = [Object.keys(one), Object.keys(other)];
  // Nearly always both were built by the same line, and have the same keys in the same order.
  let i = 0;
  for (; i < keys.length && keys[i] === others[i]; i++) if (!holdsSame(one[keys[i]!], other[keys[i]!])) return false;
  for (let k = i; k < keys.length; k++) {
    const key = keys[k]!;
    if (!holdsSame(one[key], Object.hasOwn(other, key) ? other[key] : undefined)) return false;
  }
  for (let k = i; k < others.length; k++) if (other[others[k]!] !== undefined && !Object.hasOwn(one, others[k]!)) return false;
  return true;
}

/** Whether two timelines are drawn the same. All of a timeline is for that but `statements`, which only says where in the file each statement is. */
const drawsSame = (a: Timeline, b: Timeline): boolean => a === b || holdsSame({ ...a, statements: undefined }, { ...b, statements: undefined });

/** What a project is with these, where `before` is what was worked out last. */
function stateOf({ timeline, revision, memo }: Compiled, drawn: Drawn | null, before: Drawn | null): ProjectState {
  const { frames, segments }: Pick<Drawn, "frames" | "segments"> = drawn ?? { frames: [], segments: [] };
  const dirty = dirtySegments(before?.segments ?? [], segments);
  return { revision, timeline, diagnostics: memo.out.diagnostics, frames, segments, dirty, dirtyRanges: frameRanges(dirty, segments) };
}

/** Runs work that pauses to its end, with whatever `pause` does in between. */
async function inTurns<T>(steps: Generator<undefined, T>, pause?: Pause): Promise<T> {
  for (;;) {
    const step = steps.next();
    if (step.done === true) return step.value;
    await pause?.();
  }
}

/** The same without a pause. */
function atOnce<T>(steps: Generator<undefined, T>): T {
  for (;;) {
    const step = steps.next();
    if (step.done === true) return step.value;
  }
}

const own = <T>(record: Record<string, T> | undefined, key: string): T | undefined => (record !== undefined && Object.hasOwn(record, key) ? record[key] : undefined);

/** The frames of the segments listed in `dirty` (rising indices), with segments that touch joined. */
function frameRanges(dirty: number[], segments: Segment[]): [number, number][] {
  const out: [number, number][] = [];
  for (const index of dirty) {
    const segment = segments[index];
    if (segment === undefined) continue;
    const last = out[out.length - 1];
    if (last !== undefined && last[1] === segment.start) last[1] = segment.end;
    else out.push([segment.start, segment.end]);
  }
  return out;
}

/**
 * One open project. Make one for each file and each set of export settings,
 * and call `update` with the file's text, sources and fonts every time any of
 * them may have changed; calling it when nothing has changed costs next to
 * nothing.
 */
export class Project {
  private readonly settings: ExportSettings;
  private readonly hash: (text: string) => string;
  private readonly hashes: boolean;
  private compiled: Compiled | null = null;
  private drawn: Drawn | null = null;
  /** The hashes of the letters of texts. A compile hands on those of the scenes that it takes over from the one before. */
  private readonly letters = new WeakMap<ShapeSpec, string>();
  /** How many times something new was stored. */
  private taken = 0;

  /**
   * `settings` go into every segment's hash and are fixed for the project's
   * life: they are copied here, and a project for other settings is another
   * `Project`. `hash` must give the same string for the same text, every time,
   * and different strings for different texts as surely as SHA-256 does:
   * everything the project takes for unchanged, it takes on the word of this
   * function.
   */
  constructor(settings: ExportSettings, hash: (text: string) => string, { hashes = true }: ProjectOptions = {}) {
    this.settings = { ...settings };
    this.hash = hash;
    this.hashes = hashes;
  }

  /**
   * Takes the file as it is now and returns the project's new state. `input`
   * is not changed and not kept.
   *
   * Never throws because of what the text says: an empty file, a half-written
   * one and one full of errors are all states. If something does throw (the
   * hash function, or a stage on a timeline it cannot handle), the project is
   * left exactly as it was before the call, and can be updated again.
   */
  update(input: CompileInput): ProjectState {
    const before = this.drawn;
    const compiled = this.compile(input);
    const drawn = atOnce(this.draw(compiled.timeline, before));
    // Everything has been worked out, and is stored in one go.
    this.store(compiled, drawn);
    return stateOf(compiled, drawn, before);
  }

  /**
   * Says what `update` would make of an input, for a caller that wants to see
   * it first. `pause` is for one that has others waiting: it is called after
   * every few frames that are worked out, which is where the time goes in a
   * long piece.
   */
  async attempt(input: CompileInput, pause?: Pause): Promise<Attempt> {
    const { taken, drawn: before } = this;
    const compiled = this.compile(input);
    const drawn = await inTurns(this.draw(compiled.timeline, before), pause);
    return {
      state: stateOf(compiled, drawn, before),
      keep: () => {
        if (this.taken !== taken) return false;
        this.store(compiled, drawn);
        return true;
      },
    };
  }

  /**
   * The first half of an update, for a caller that shows the piece: takes the
   * file as it is now and returns what there is to show of it. Its frames are
   * left to `finish`, or to the next update.
   */
  take(input: CompileInput): Shown {
    const compiled = this.compile(input);
    this.store(compiled, this.drawn);
    const { revision, timeline, memo } = compiled;
    return { revision, timeline, diagnostics: memo.out.diagnostics };
  }

  /**
   * The other half: works out the frames of what was taken, and returns the
   * state that `update` would have. `pause` is called before the first of them
   * and after every few. When it fails so does this, and as much is left to do
   * as there was.
   *
   * Null when the project has taken another update meanwhile, whose frames are
   * not these.
   */
  async finish(pause?: Pause): Promise<ProjectState | null> {
    const { compiled, drawn: before, taken } = this;
    if (compiled === null) throw new Error("there is nothing to finish: the project has not taken anything yet");
    const drawn = await inTurns(this.draw(compiled.timeline, before), pause);
    if (this.taken !== taken) return null;
    this.store(compiled, drawn);
    return stateOf(compiled, drawn, before);
  }

  private store(compiled: Compiled, drawn: Drawn | null): void {
    this.taken++;
    this.compiled = compiled;
    this.drawn = drawn;
  }

  /** Text → timeline: the stages that every save goes through, none of which stores anything. */
  private compile(input: CompileInput): Compiled {
    const last = this.compiled;
    const files: ParsedFiles = {
      main: this.parseStage(input.text, input.file, false, last?.files.main),
      includes: eachInclude(input.includes, (text, path) => this.parseStage(text, path, true, own(last?.files.includes, path))),
    };
    const expanded = this.expandStage(files, input.file, last?.expanded);
    const memo = this.compileStage(expanded, input, last);
    const { timeline } = memo.out;
    const [was, revision] = [last?.timeline ?? null, last?.revision ?? 0];
    return { files, expanded, memo, timeline: timeline ?? was, revision: timeline === null || timeline === was ? revision : revision + 1 };
  }

  /** Text → tree. */
  private parseStage(text: string, file: string, included: boolean, last: ParseMemo | undefined): ParseMemo {
    if (last !== undefined && last.file === file && last.text === text) return last;
    const out = parse(text, file, included);
    // Other text, the same tree: spaces at the end of a line, another kind of line end.
    return { file, text, out: last !== undefined && holdsSame(last.out, out) ? last.out : out };
  }

  /** Tree → plain tree. */
  private expandStage({ main, includes }: ParsedFiles, file: string, last: ExpandMemo | undefined): ExpandMemo {
    const trees: Record<string, ParsedFile> = {};
    for (const [path, memo] of Object.entries(includes)) put(trees, path, memo.out);
    const paths = Object.keys(trees);
    if (last !== undefined && last.file === file && last.main === main.out && holdsSame(Object.keys(last.includes), paths) && paths.every((path) => last.includes[path] === trees[path])) return last;
    return { file, main: main.out, includes: trees, out: expandParsed(main.out, file, trees) };
  }

  /** Plain tree → timeline. */
  private compileStage(expanded: ExpandMemo, input: CompileInput, before: Compiled | null): CompileMemo {
    const last = before?.memo;
    const { sources, drawings = null, fonts: { key: fonts } } = input;
    if (last !== undefined && last.expanded === expanded.out && last.fonts === fonts && holdsSame(last.sources, sources) && holdsSame(last.drawings, drawings)) return last;
    const out = compileExpanded(expanded.out, input);
    const { timeline } = out;
    const was = before?.timeline ?? null;
    const memo = { expanded: expanded.out, ...(JSON.parse(JSON.stringify({ sources, drawings })) as Pick<CompileMemo, "sources" | "drawings">), fonts };
    if (timeline === null || was === null || !drawsSame(was, timeline)) return { ...memo, out };
    // Another tree, the same timeline: a comment, a colour written another way, a file that is named and not used. Or only the lines are others.
    return { ...memo, out: { timeline: holdsSame(was.statements, timeline.statements) ? was : { ...was, statements: timeline.statements }, diagnostics: out.diagnostics } };
  }

  /** Timeline → frames and segments; `before` is what they were last. Null when there is no timeline, or nobody wants them. */
  private *draw(timeline: Timeline | null, before: Drawn | null): Generator<undefined, Drawn | null> {
    if (!this.hashes || timeline === null) return null;
    if (before !== null && drawsSame(before.timeline, timeline)) return { ...before, timeline };
    yield;
    const frames = yield* this.keys(timeline, before);
    // Another timeline, the same frames: music, a mark, a scene's notes.
    return { timeline, frames, segments: before !== null && frames === before.frames ? before.segments : this.cut(timeline, frames) };
  }

  /** Timeline → frames. */
  private *keys(timeline: Timeline, before: Drawn | null): Generator<undefined, string[]> {
    const keyOf = frameKeys(timeline, this.hash, this.letters);
    const was = before === null || before.timeline.fps !== timeline.fps ? [] : before.frames;
    const frames = was.slice(0, timeline.duration);
    let left = FRAMES_AT_ONCE;
    for (const { from, to } of before === null ? [{ from: 0, to: timeline.duration }] : mayDiffer(before.timeline, timeline)) {
      for (let frame = from; frame < to; frame++) {
        frames[frame] = keyOf(frame);
        if (--left > 0) continue;
        left = FRAMES_AT_ONCE;
        yield;
      }
    }
    return frames.length === was.length && frames.every((key, frame) => key === was[frame]) ? was : frames;
  }

  /** Frames → segments. */
  private cut(timeline: Timeline, frames: readonly string[]): Segment[] {
    return segmentRanges(timeline).map(({ index, start, end }) => ({ index, start, end, hash: this.hash(segmentKey(timeline, frames.slice(start, end), this.settings)) }));
  }
}
