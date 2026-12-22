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
 * Each stage remembers the hash of what it was last given and what it made of
 * it, and does no work when it is given the same again. A stage that does run,
 * and makes something that hashes the same as what it made before, hands on
 * the object it made before; the stage after it is then given the same again
 * and stops there. So a comment added at the end of a file is parsed and
 * compiled, the timeline comes out the same, and nothing after that runs: the
 * state holds the very timeline object it held before.
 *
 * Frames are what takes long: a minute has 3,600 of them. After an edit only
 * those are worked out of which `mayDiffer` cannot say that they are as before.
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

/** How many frames are worked out between two pauses: a few hundredths of a second for a full piece. */
const FRAMES_AT_ONCE = 30;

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

/**
 * The two hashes of a timeline. A frame is drawn from everything in a timeline
 * but `statements`, which only says where in the file each statement is; so
 * `picture` decides whether the segments can have changed, and both together
 * decide whether the timeline has.
 */
interface Print {
  picture: string;
  lines: string;
}

/** What the parse stage last did. */
interface ParseMemo {
  /** Hash of the file name and the text. */
  key: string;
  out: ParsedFile;
  /** Hash of `out`. */
  hash: string;
}

/** The files of a project as they were last parsed: the script, and those it includes by their paths. */
interface ParsedFiles {
  main: ParseMemo;
  includes: Record<string, ParseMemo>;
}

/** What the expansion last did. */
interface ExpandMemo {
  /** The file name and the hashes of all the trees. */
  key: string;
  out: Expanded;
}

/** What the compile stage last did. */
interface CompileMemo {
  /** Hash of the expansion's key, the sources and what is in the font files. */
  key: string;
  out: CompileResult;
  /** The hashes of `out.timeline`; null when there is none. */
  print: Print | null;
}

/** The last timeline that compiled, and what was made of it. */
interface Good {
  timeline: Timeline;
  print: Print;
  frames: string[];
  segments: Segment[];
}

/**
 * A value as text, for hashing and nothing else. Object keys are sorted, so
 * the text depends on what a value holds and not on the order it was built in;
 * a key is read as a property of its own, so `__proto__` is a key like any
 * other. Numbers are written exactly. That is the difference from
 * `canonicalJson`, which rounds so that float noise cannot change a frame's
 * key: this text decides whether a stage's input or output has changed, and
 * taking "nearly the same" for "the same" there would show the author a stale
 * result.
 */
function exactText(value: unknown): string {
  switch (typeof value) {
    case "string":
      return JSON.stringify(value);
    case "number":
      return Object.is(value, -0) ? "-0" : String(value);
    case "boolean":
      return value ? "true" : "false";
    case "object": {
      if (value === null) return "null";
      if (Array.isArray(value)) return "[" + value.map((v) => exactText(v)).join(",") + "]";
      const record = value as Record<string, unknown>;
      const parts: string[] = [];
      for (const key of Object.keys(record).sort()) {
        const v = record[key];
        if (v !== undefined) parts.push(JSON.stringify(key) + ":" + exactText(v));
      }
      return "{" + parts.join(",") + "}";
    }
    default:
      return "null"; // undefined; plain data holds no function, symbol or bigint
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
 * them may have changed; calling it when nothing has changed costs two hashes
 * (of the text, and of the sources and fonts) and no other work.
 */
export class Project {
  private readonly settings: ExportSettings;
  private readonly hash: (text: string) => string;
  private readonly hashes: boolean;
  private parsed: ParsedFiles | null = null;
  private expanded: ExpandMemo | null = null;
  private compiled: CompileMemo | null = null;
  private good: Good | null = null;
  /** The hashes of the letters of texts. A compile hands on those of the scenes that it takes over from the one before. */
  private readonly letters = new WeakMap<ShapeSpec, string>();
  private revision = 0;
  /** How many states have been stored. */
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
    const steps = this.steps(input);
    for (;;) {
      const step = steps.next();
      if (step.done !== true) continue;
      step.value.keep();
      return step.value.state;
    }
  }

  /**
   * Says what `update` would make of an input, for a caller that wants to see
   * it first, or that has others waiting: `pause` is called after every few
   * frames that are worked out, which is where the time goes in a long piece,
   * and the work goes on when what it returns has resolved.
   */
  async attempt(input: CompileInput, pause?: () => Promise<void> | undefined): Promise<Attempt> {
    const steps = this.steps(input);
    for (;;) {
      const step = steps.next();
      if (step.done === true) return step.value;
      await pause?.();
    }
  }

  private *steps(input: CompileInput): Generator<undefined, Attempt> {
    const { taken } = this;
    const parsed: ParsedFiles = {
      main: this.parseStage(input.text, input.file, false, this.parsed?.main),
      includes: eachInclude(input.includes, (text, path) => this.parseStage(text, path, true, own(this.parsed?.includes, path))),
    };
    const expanded = this.expandStage(parsed, input.file);
    const compiled = this.compileStage(expanded, input);
    const before = this.good;
    const timeline = compiled.out.timeline;

    let good = before;
    let revision = this.revision;
    let dirty: number[] = [];
    if (timeline !== null && compiled.print !== null && (before === null || timeline !== before.timeline)) {
      const frames = !this.hashes ? [] : before !== null && before.print.picture === compiled.print.picture ? before.frames : yield* this.draw(timeline, before);
      // Another picture hash, the same frames: music, a mark, a scene's notes.
      const segments = !this.hashes ? [] : before !== null && frames === before.frames ? before.segments : this.cut(timeline, frames);
      dirty = dirtySegments(before === null ? [] : before.segments, segments);
      good = { timeline, print: compiled.print, frames, segments };
      revision++;
    }
    const { timeline: shown, frames, segments }: Pick<ProjectState, "timeline" | "frames" | "segments"> = good ?? { timeline: null, frames: [], segments: [] };
    const dirtyRanges = frameRanges(dirty, segments);

    return {
      state: { revision, timeline: shown, diagnostics: compiled.out.diagnostics, frames, segments, dirty, dirtyRanges },
      // Everything has been worked out, and is stored in one go.
      keep: () => {
        if (this.taken !== taken) return false;
        this.taken++;
        this.parsed = parsed;
        this.expanded = expanded;
        this.compiled = compiled;
        this.good = good;
        this.revision = revision;
        return true;
      },
    };
  }

  /** Text → tree. */
  private parseStage(text: string, file: string, included: boolean, last: ParseMemo | undefined): ParseMemo {
    const key = this.hash(exactText([file, text]));
    if (last !== undefined && last.key === key) return last;
    const out = parse(text, file, included);
    const hash = this.hash(exactText([out.ast, out.diagnostics]));
    // Other text, the same tree: spaces at the end of a line, another kind of line end.
    return last !== undefined && last.hash === hash ? { key, out: last.out, hash } : { key, out, hash };
  }

  /** Tree → plain tree. */
  private expandStage({ main, includes }: ParsedFiles, file: string): ExpandMemo {
    const last = this.expanded;
    const key = exactText([file, main.hash, Object.entries(includes).map(([path, memo]) => [path, memo.hash])]);
    if (last !== null && last.key === key) return last;
    const trees: Record<string, ParsedFile> = {};
    for (const [path, memo] of Object.entries(includes)) put(trees, path, memo.out);
    return { key, out: expandParsed(main.out, file, trees) };
  }

  /** Plain tree → timeline. */
  private compileStage(expanded: ExpandMemo, input: CompileInput): CompileMemo {
    const last = this.compiled;
    const key = this.hash(exactText([expanded.key, input.sources, input.drawings ?? null, input.fonts.key]));
    if (last !== null && last.key === key) return last;
    const out = compileExpanded(expanded.out, input);
    if (out.timeline === null) return { key, out, print: null };
    const { statements, ...picture } = out.timeline;
    const print: Print = { picture: this.hash(exactText(picture)), lines: this.hash(exactText(statements)) };
    const good = this.good;
    // Another tree, the same timeline: a comment, a colour written another way, a file that is named and not used.
    if (good !== null && good.print.picture === print.picture && good.print.lines === print.lines) {
      return { key, out: { timeline: good.timeline, diagnostics: out.diagnostics }, print: good.print };
    }
    return { key, out, print };
  }

  /** Timeline → frames. Run only when the picture's hash has changed; `before` is what it was last. */
  private *draw(timeline: Timeline, before: Good | null): Generator<undefined, string[]> {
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
