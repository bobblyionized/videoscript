/**
 * The compiler: the text of a `.vs` file to a `Timeline`.
 *
 * The parser has already decided what was written; this decides what it means.
 * Names are resolved, units are converted to output pixels, ratios, degrees and
 * frames, defaults are filled in, and every property that can change over time
 * becomes keys on a track. The result is plain data that `recipe.ts` can
 * evaluate at any frame with no further reference to the source.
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
 *
 * `compile` never throws. A problem is a diagnostic; after one, the compiler
 * carries on with a stand-in value so that the rest of the file is still
 * checked, and takes care that the stand-in is not blamed for anything. One
 * statement reports at most one problem: the first found.
 *
 * Everything here is pure: no clock, no randomness, no file access. The files a
 * script names are described by the caller in `CompileInput.sources`.
 */
import { correction, diagnostic, type Diagnostic } from "../diagnostics.js";
import type {
  BgStmt, ChainStep, ElementStmt, File, FlashStmt, ImageDeclStmt, LensStmt, LetStmt, MarkStmt, MposValue, MusicStmt, NumValue,
  PaletteEntry, ProjectStmt, PropStmt, Scalar, SceneStmt, Span, Stmt, StrValue, TempoStmt, TimeExpr, TopStmt, Value,
} from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import { parse } from "../syntax/parser.js";
import { DEFAULT_EASE, EASINGS } from "../timeline/easing.js";
import type {
  AudioClip, EaseSpec, GradientStop, Key, Layer, Paint, RGBA, SceneInfo, Source, StatementInfo, Timeline, Tracks,
} from "../timeline/ir.js";
import { restPosition } from "../timeline/recipe.js";
import { readPath } from "../timeline/path.js";
import { suggest } from "./names.js";
import { isFontFile, isNetworkPath } from "./paths.js";
import {
  ALIGNMENTS, BLEND_MODES, CAMERA_TRACKS, FINISH_TRACKS, LAYER_TRACKS, PROPERTIES, PROPERTY_NAMES, findProperty, propertiesOf,
  type PropertyPlace, type PropertySpec,
} from "./properties.js";
import {
  COLOR_NAMES, convert, describeKind, durationFrames, hexColor, namedColor, positionFrames, tidy, type NumberKind, type Tempo,
} from "./units.js";

/** Why a file that is there cannot be used, as a sentence without its full stop: "it is a video, and …". */
export interface SourceProblem {
  problem: string;
}

/** What the caller found out about one file a script names. The fields are those of a timeline `Source`. */
export interface SourceMeta {
  id: string;
  path: string;
  kind: "image" | "audio";
  /** Seconds; 0 for an image. */
  duration: number;
  width: number;
  height: number;
}

/** The files and the fonts a script names, exactly as written, each once, in source order. */
export interface Refs {
  sources: string[];
  fonts: string[];
}

export interface CompileInput {
  /** The name diagnostics carry. */
  file: string;
  text: string;
  /** What is known about each file the script names. The key is the path as written; `null`, or no entry, means the file was not found. */
  sources: Record<string, SourceMeta | SourceProblem | null>;
  /** The font families that can be used. */
  fonts: string[];
}

export interface CompileResult {
  /** `null` exactly when there is an error among the diagnostics. */
  timeline: Timeline | null;
  /** In source order. */
  diagnostics: Diagnostic[];
}

/**
 * Two times closer than this, in frames, are the same time. It is well above
 * the noise a sum of times can pick up, a millionth or so for each time that
 * went through `tidy`, and far below any difference that could be meant.
 */
const EPS = 1e-4;
/**
 * How far a time may fall outside its block and still be taken as the block's
 * edge: anything under one frame. A scene in beats and an element in seconds
 * that is meant to be as long rarely agree to the last fraction of a frame.
 * That is rounding, not a mistake, and it must not be reported as one.
 */
const SLACK = 1 - EPS;
/** The longest time anything may be, in frames: half a year at 60 fps. Beyond it whole frames stop being exact. */
const MAX_FRAMES = 1e9;
/**
 * The most frames a piece has: more than two hours at 60 fps. Every save hashes each segment of the piece, so the time
 * that takes grows with its length, and a slip of the finger ("for 3000s") must not stop whoever is waiting for it.
 */
const MAX_PIECE = 500_000;
const MAX_SIDE = 16384;
/** FFmpeg takes no picture whose sides, each with 128 added, multiply to this or more. */
const MAX_AREA = 2 ** 28;
const MAX_FPS = 240;
/** The box a missing image is drawn in, when the script gives it no size. */
const PLACEHOLDER_SIDE = 400;
/**
 * What other tools call a turn about one axis, in small letters. `rotate` is
 * the nearest property in letters, and for two of the three the wrong one.
 */
const TURNS: ReadonlyMap<string, { suggestion: string; message: string }> = new Map([
  ["rotatex", { suggestion: "tilt", message: 'a turn about the X axis is the first angle of "tilt X Y"' }],
  ["rotatey", { suggestion: "tilt", message: 'a turn about the Y axis is the second angle of "tilt X Y"' }],
  ["rotatez", { suggestion: "rotate", message: 'a turn about the Z axis is "rotate"' }],
]);
const DEFAULT_LENS = 50;
const DEFAULT_FONT = "Inter";
/** A text's default size, as a percent of the frame's height. */
const DEFAULT_TEXT_PERCENT = 8;
const DEFAULT_WEIGHT = 700;
/** The first part of the ID of an element outside every scene, as a scene's name is for the elements inside it. */
const TOP = "top";
/** What stands in for a `project` line that is missing or incomplete, so the rest of the file can be checked. */
const STAND_IN = { width: 1080, height: 1920, fps: 30 };
/** What stands in for a missing `tempo`, once its absence has been reported. */
const STAND_IN_TEMPO: Tempo = { bpm: 120, offset: 0 };
const FIRST: Span = { line: 1, col: 1, endLine: 1, endCol: 1 };

/** Names a `let`, a palette colour or a mark cannot take, with what each already means. */
const TAKEN: ReadonlyMap<string, string> = new Map<string, string>([
  ...Object.keys(COLOR_NAMES).map((name) => [name, "a built-in colour"] as const),
  ["none", "no paint"],
  ["end", "the end of a block"],
]);

/** A block of time that statements are written in: the piece, a scene, or an element. */
interface Block {
  /** The exact bounds: what the times written in the block are measured from. */
  t0: number;
  t1: number;
  /** The frames the block is there for, [start, end): its bounds, rounded. */
  start: number;
  end: number;
  /** The scene the block is, or is inside. */
  scene: SceneRec | null;
  kind: "piece" | "scene" | "element";
  /** False when the bounds are a stand-in after a problem, or the block is empty: then nothing inside is blamed for not fitting. */
  sound: boolean;
}

/** One property statement, resolved: the keys it asks for on each of its tracks. */
interface Motion {
  stmt: PropStmt;
  name: string;
  /** The tracks it writes; a key's `v` has one number for each. */
  tracks: readonly string[];
  /** The first key has no ease. */
  keys: { f: number; v: number[]; ease?: EaseSpec }[];
  /** When the first key and the last one are. Exact, as the keys are: only `write` rounds what has to be. */
  t0: number;
  t1: number;
  /** A still value written with `at`: a step at that time, not a value for the whole block. */
  step: boolean;
}

interface Flash {
  stmt: FlashStmt;
  /** The exact times, which say whether two flashes overlap. */
  t0: number;
  t1: number;
  color: RGBA;
}

interface Counter {
  elements: number;
  backdrops: number;
}
interface LetRec {
  stmt: LetStmt;
  used: boolean;
}
interface PaletteRec {
  entry: PaletteEntry;
  color: RGBA | undefined;
  state: "new" | "busy" | "done";
  used: boolean;
}
interface ImageRec {
  stmt: ImageDeclStmt;
  source: Source;
  used: boolean;
}
interface MarkRec {
  stmt: MarkStmt;
  frame: number | undefined;
  state: "new" | "busy" | "done";
}
interface SceneRec {
  stmt: SceneStmt;
  info: SceneInfo;
  /** The exact bounds. Those in `info` are rounded. */
  t0: number;
  t1: number;
  sound: boolean;
  counter: Counter;
  /** The camera and finish statements written in the scene. */
  motions: Motion[];
}

/**
 * The whole frame a time is on. Everything that is there on one frame and not
 * on the one before it goes through here, so that two things at the same time
 * are never a frame apart. A half goes up, and so does what is within `EPS` of
 * a half: 84.375 + 28.125 and 4 x 28.125 are one beat, and must be one frame
 * whichever side of 112.5 the noise has left them on.
 */
const round = (frames: number): number => Math.floor(frames + 0.5 + EPS);
const isNone = (v: Value | undefined): boolean => v !== undefined && v.kind === "ident" && v.name === "none";
const copyColor = (c: RGBA): RGBA => [c[0], c[1], c[2], c[3]];

/** A copy of an easing, so that a timeline is a tree of its own and shares nothing with the table or with another timeline. */
function copyEase(e: EaseSpec): EaseSpec {
  switch (e.kind) {
    case "bezier":
      return { kind: "bezier", p: [e.p[0], e.p[1], e.p[2], e.p[3]] };
    case "spring":
      return { kind: "spring", mass: e.mass, stiffness: e.stiffness, damping: e.damping };
    case "fn":
      return { kind: "fn", name: e.name };
    case "hold":
      return { kind: "hold" };
  }
}
const hold = (): EaseSpec => ({ kind: "hold" });

/**
 * Has a track take the value `v` on frame `f`, at once. A move that would end
 * a fraction of a frame later ends on that frame instead: a frame shows what
 * was there before the jump or what is there after it, never a bit of both.
 */
function jump(keys: Key[], f: number, v: number): void {
  for (let i = keys.length - 1; i >= 0 && keys[i]!.f > f; i--) keys[i]!.f = f;
  // A value this leaves no time at all goes. At the start of a track it would even win: `evalTrack` takes the first key there.
  for (let last = keys[keys.length - 1]; last !== undefined && last.f === f; last = keys[keys.length - 1]) {
    const before = keys[keys.length - 2];
    const endsMove = before !== undefined && before.f < f && last.ease?.kind !== "hold";
    if (endsMove) break;
    keys.pop();
  }
  keys.push({ f, v, ease: hold() });
}

/**
 * The edge of a scene, on the track of a camera or finish property: a jump to
 * `v` that is a cut even when the track is at `v` already. `evalTrackFrom`
 * takes two keys on one frame for a cut, so when a move has ended a fraction of
 * a frame before the edge, on this very value, the edge gets a key to end it.
 */
function cut(keys: Key[], f: number, v: number): void {
  jump(keys, f, v);
  const before = keys[keys.length - 2];
  if (before !== undefined && before.v === v && before.f < f && before.f > f - 1 && before.ease?.kind !== "hold") {
    keys.splice(keys.length - 1, 0, { f, v, ease: hold() });
  }
}

/**
 * Writes one statement on one track, after everything that is before it in
 * time. `i` is the track's place among the statement's values.
 *
 * Where the value is another than the track had, it jumps, and a jump falls on
 * a whole frame. The move that may follow keeps its exact time: when the frame
 * is ahead of it, a second key marks where it starts; when the frame is behind
 * it, no frame lies in between, and the move's own start is the jump.
 */
function write(keys: Key[], m: Motion, i: number): void {
  const t0 = m.keys[0]!.f;
  const v = m.keys[0]!.v[i]!;
  const steps = m.keys.slice(1);
  const last = keys[keys.length - 1];
  const start = steps.length === 0 ? round(t0) : t0;
  if (last !== undefined && last.v !== v) {
    const f = Math.min(round(t0), start);
    jump(keys, f, v);
    if (f < start) keys.push({ f: start, v, ease: hold() });
  } else if (last === undefined || start > last.f + EPS) keys.push({ f: start, v, ease: hold() });
  // Never back in time, not even by the fraction of a frame that a jump just before it was rounded up.
  for (const k of steps) keys.push({ f: Math.max(k.f, keys[keys.length - 1]!.f), v: k.v[i]!, ease: copyEase(k.ease!) });
}

/** Sets `key` on a record as a property of its own, whatever the key is: `__proto__` is a legal name in a script. */
function put<T>(record: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(record, key, { value, enumerable: true, writable: true, configurable: true });
}

/** How a value is named in a message that says it is the wrong kind of thing. */
function describeValue(v: Value): string {
  switch (v.kind) {
    case "num":
      return `"${v.value}${v.unit}"`;
    case "color":
      return `the colour "#${v.hex}"`;
    case "str":
      return "a string";
    case "ident":
      return `"${v.name}"`;
    case "size":
      return "a frame size";
    case "fps":
      return "a frame rate";
    case "mpos":
      return "a musical position";
    case "paint":
      return "a gradient";
  }
}

/** Every statement of a file, parents before children, in source order. A loop, not recursion: nesting is as deep as the author likes. */
function* everyStatement(body: readonly Stmt[]): Generator<Stmt> {
  const stack: { list: readonly Stmt[]; next: number }[] = [{ list: body, next: 0 }];
  while (stack.length > 0) {
    const top = stack[stack.length - 1]!;
    const stmt = top.list[top.next++];
    if (stmt === undefined) {
      stack.pop();
      continue;
    }
    yield stmt;
    if (stmt.kind === "scene" || stmt.kind === "element") stack.push({ list: stmt.body, next: 0 });
  }
}

/**
 * The files and fonts a script names, for whoever has to find them before
 * `compile` can be called. Works on any tree, including one with lines missing
 * after syntax errors. A font given through a `let` is followed to its string.
 */
export function collectRefs(ast: File): Refs {
  const sources: string[] = [];
  const fonts: string[] = [];
  const lets = new Map<string, Value>();
  for (const s of ast.body) if (s.kind === "let" && !lets.has(s.name)) lets.set(s.name, s.value);
  const add = (list: string[], item: string): void => {
    if (!list.includes(item)) list.push(item);
  };
  for (const s of everyStatement(ast.body)) {
    if (s.kind === "music" || s.kind === "imageDecl") add(sources, s.path.value);
    else if (s.kind === "prop" && s.name === "font") {
      let v = s.chain.start[0];
      for (let hops = 0; v !== undefined && v.kind === "ident" && hops <= lets.size; hops++) v = lets.get(v.name);
      if (v !== undefined && v.kind === "str") add(fonts, v.value);
    }
  }
  return { sources, fonts };
}

class Compiler {
  readonly diagnostics: Diagnostic[] = [];

  private name = "";
  private width = STAND_IN.width;
  private height = STAND_IN.height;
  private fps = STAND_IN.fps;
  private tempo: Tempo | null = null;
  private lens = DEFAULT_LENS;
  /** When the last scene ends, exactly, and the frame that is on: the length of the piece. */
  private t1 = 0;
  private end = 0;

  private project: ProjectStmt | undefined;
  private tempoStmt: TempoStmt | undefined;
  private musicStmt: MusicStmt | undefined;
  private lensStmt: LensStmt | undefined;

  /** The names of lets, palette colours and marks: they can stand in the same places, so they share one set of names. */
  private readonly names = new Map<string, { what: string; line: number }>();
  private readonly lets = new Map<string, LetRec>();
  private readonly palette = new Map<string, PaletteRec>();
  private readonly marks = new Map<string, MarkRec>();
  private readonly images = new Map<string, ImageRec>();
  private readonly scenes: SceneRec[] = [];
  private readonly sceneOf = new Map<SceneStmt, SceneRec>();
  private readonly sceneByName = new Map<string, SceneRec>();
  /** Statement IDs, with the line each was first written on. */
  private readonly ids = new Map<string, number>();
  /** Lets already reported as defined in terms of themselves. */
  private readonly circular = new Set<string>();
  private tempoMissing = false;
  /** True while the tempo's offset is read: marks and scenes are not known yet, and may depend on it. */
  private plain = false;

  private readonly counter: Counter = { elements: 0, backdrops: 0 };
  /** Top-level backdrops come first in the timeline, so that a scene's own backdrop is always drawn over them. */
  private readonly globalBackdrops: Layer[] = [];
  private readonly layers: Layer[] = [];
  private readonly sources: Record<string, Source> = {};
  private readonly audio: AudioClip[] = [];
  private readonly statements: Record<string, StatementInfo> = {};
  /** The camera and finish statements written at the top level. */
  private readonly pieceMotions: Motion[] = [];
  private readonly flashes: Flash[] = [];

  constructor(
    private readonly input: Omit<CompileInput, "text">,
    private readonly ast: File,
  ) {}

  run(): Timeline {
    const body = this.ast.body;
    this.registerIds(body);
    this.declare(body);
    this.readProject();
    this.readTempo();
    this.readLens();
    for (const rec of this.palette.values()) this.paletteColor(rec);
    this.readScenes(body);
    for (const rec of this.marks.values()) this.markFrame(rec, rec.stmt.nameSpan);
    this.walk(body);
    this.readMusic();
    const { camera, finish } = this.pieceTracks();
    if (this.scenes.length === 0) {
      this.report("W404", this.project?.span ?? FIRST, 'the piece has no scenes, so it has no length: add one, such as "scene one for 2s:"');
    }
    this.warnUnused();

    const palette: Record<string, RGBA> = {};
    for (const [name, rec] of this.palette) if (rec.color !== undefined) put(palette, name, copyColor(rec.color));
    const marks: Record<string, number> = {};
    for (const [name, rec] of this.marks) if (rec.frame !== undefined) put(marks, name, rec.frame);
    return {
      version: 2,
      name: this.name,
      width: this.width,
      height: this.height,
      fps: this.fps,
      duration: this.end,
      tempo: this.tempoStmt !== undefined && this.tempo !== null ? { bpm: this.tempo.bpm, offset: this.tempo.offset } : null,
      palette,
      sources: this.sources,
      layers: [...this.globalBackdrops, ...this.layers],
      camera: { lens: this.lens, tracks: camera },
      finish,
      audio: this.audio,
      marks,
      scenes: this.scenes.map((s) => s.info),
      statements: this.statements,
    };
  }

  // ---- reporting ----

  private report(code: string, span: Span, message: string, extra?: { suggestion?: string; fix?: Diagnostic["fix"] }): void {
    this.diagnostics.push(diagnostic(code, this.input.file, span, message, extra));
  }

  /** Reports a word that names nothing, with the nearest candidate, and with a fix that puts it in when that is safe. */
  private misspelt(code: string, span: Span, message: string, word: string, candidates: readonly string[]): void {
    this.report(code, span, message, correction(span, suggest(word, candidates)));
  }

  /**
   * The same for a colour or a mark, and never with a fix. These are the
   * author's own names, often close to each other on purpose, and a wrong one
   * that a tool put in would show as a wrong picture and nothing else.
   */
  private unknownName(code: string, span: Span, message: string, word: string, candidates: readonly string[]): void {
    const found = suggest(word, candidates);
    this.report(code, span, message, found && { suggestion: found.suggestion });
  }

  /** Records where a statement is and which frames it affects, under a layer's ID or the ID written on the statement. */
  private statement(key: string, stmt: Stmt, start: number, end: number): void {
    const from = Math.max(0, Math.floor(tidy(start)));
    put(this.statements, key, { file: this.input.file, line: stmt.span.line, start: from, end: Math.max(from, Math.ceil(tidy(end))) });
  }

  // ---- declarations ----

  private registerIds(body: readonly Stmt[]): void {
    for (const s of everyStatement(body)) {
      if (s.id === undefined) continue;
      const first = this.ids.get(s.id);
      if (first === undefined) this.ids.set(s.id, s.span.line);
      else this.report("E206", s.idSpan ?? s.span, `the ID "#${s.id}" is already used on line ${first}`);
    }
  }

  /** Takes a name for a let, a palette colour or a mark. False, with a report, when it is not free. */
  private claim(name: string, span: Span, what: string): boolean {
    const meaning = TAKEN.get(name);
    if (meaning !== undefined) {
      this.report("E206", span, `"${name}" already means ${meaning}: choose another name`);
      return false;
    }
    const first = this.names.get(name);
    if (first !== undefined) {
      this.report("E206", span, `"${name}" is already ${first.what}, defined on line ${first.line}`);
      return false;
    }
    this.names.set(name, { what, line: span.line });
    return true;
  }

  private declare(body: readonly TopStmt[]): void {
    const again = (stmt: Stmt, word: string, first: Stmt): void => {
      this.report("E206", stmt.span, `"${word}" is already written on line ${first.span.line}: a file has one`);
    };
    for (const s of body) {
      switch (s.kind) {
        case "project":
          if (this.project === undefined) this.project = s;
          else again(s, "project", this.project);
          break;
        case "tempo":
          if (this.tempoStmt === undefined) this.tempoStmt = s;
          else again(s, "tempo", this.tempoStmt);
          break;
        case "music":
          if (this.musicStmt === undefined) this.musicStmt = s;
          else again(s, "music", this.musicStmt);
          break;
        case "lens":
          if (this.lensStmt === undefined) this.lensStmt = s;
          else again(s, "lens", this.lensStmt);
          break;
        case "palette":
          for (const entry of s.entries) {
            if (this.claim(entry.name, entry.nameSpan, "a palette colour")) this.palette.set(entry.name, { entry, color: undefined, state: "new", used: false });
          }
          break;
        case "let":
          if (this.claim(s.name, s.nameSpan, "a let")) this.lets.set(s.name, { stmt: s, used: false });
          break;
        case "mark":
          if (this.claim(s.name, s.nameSpan, "a mark")) this.marks.set(s.name, { stmt: s, frame: undefined, state: "new" });
          break;
        case "imageDecl": {
          const first = this.images.get(s.name);
          if (first !== undefined) this.report("E206", s.nameSpan, `the image "${s.name}" is already defined on line ${first.stmt.span.line}`);
          else this.images.set(s.name, { stmt: s, source: this.imageSource(s), used: false });
          break;
        }
        default:
          break;
      }
    }
  }

  /** What is known about a file, or `null` when it was not found. A path is looked up as a key of its own, so `constructor` is just a path. */
  private lookUp(path: string): SourceMeta | SourceProblem | null {
    const sources = this.input.sources;
    return sources != null && Object.hasOwn(sources, path) ? (sources[path] ?? null) : null;
  }

  /** Whether a path leads to another machine, which is reported here. No file and no font is taken from there. */
  private elsewhere(path: string, span: Span): boolean {
    if (!isNetworkPath(path)) return false;
    this.report("E213", span, `${quoteString(path)} is on the network, and a script names files on this machine only: copy the file into the project`);
    return true;
  }

  /** The source an image name stands for. A file that is missing, or is not an image, becomes a placeholder: a storyboard can be made before the assets exist. */
  private imageSource(stmt: ImageDeclStmt): Source {
    const path = stmt.path.value;
    const meta = this.lookUp(path);
    if (!this.elsewhere(path, stmt.path.span)) {
      if (meta !== null && "kind" in meta && meta.kind === "image") {
        return { id: meta.id, kind: "image", path: meta.path, duration: meta.duration, width: meta.width, height: meta.height };
      }
      this.report("W405", stmt.path.span, meta === null
        ? `the file ${quoteString(path)} was not found: the image "${stmt.name}" is drawn as a placeholder`
        : "problem" in meta ? `${quoteString(path)} cannot be used: ${meta.problem}; the image "${stmt.name}" is drawn as a placeholder`
        : `${quoteString(path)} is not an image: "${stmt.name}" is drawn as a placeholder`);
    }
    return { id: `missing:${stmt.name}`, kind: "image", path, duration: 0, width: PLACEHOLDER_SIDE, height: PLACEHOLDER_SIDE };
  }

  // ---- settings ----

  private readProject(): void {
    const p = this.project;
    if (p === undefined) {
      this.report("E211", FIRST, 'the file needs a project line with a size and a frame rate, such as: project "name" 1080x1920 @60');
      return;
    }
    this.name = p.name.value;
    if (p.size === undefined || p.fps === undefined) {
      const missing = p.size === undefined && p.fps === undefined ? "a size and a frame rate" : p.size === undefined ? "a size" : "a frame rate";
      this.report("E211", p.span, `project needs ${missing}: write it as project ${quoteString(p.name.value)} 1080x1920 @60`);
    }
    if (p.size !== undefined) {
      const { w, h } = p.size;
      const fits = (n: number): boolean => Number.isInteger(n) && n >= 1 && n <= MAX_SIDE;
      const even = (n: number): number => Math.max(2, n - (n % 2));
      if (!fits(w) || !fits(h)) this.report("E209", p.size.span, `the frame is from 2 to ${MAX_SIDE} pixels on each side`);
      else if (even(w) !== w || even(h) !== h) {
        const text = `${even(w)}x${even(h)}`;
        this.report("E209", p.size.span, "each side of the frame has to be an even number of pixels: an H.264 video has no other sizes", { suggestion: text, fix: { ...p.size.span, text } });
      } else if ((w + 128) * (h + 128) >= MAX_AREA) this.report("E209", p.size.span, `a frame of ${w}x${h} has more pixels than a video can have`);
      else {
        this.width = w;
        this.height = h;
      }
    }
    if (p.fps !== undefined) {
      if (p.fps.value > 0 && p.fps.value <= MAX_FPS) this.fps = p.fps.value;
      else this.report("E209", p.fps.span, `the frame rate is more than 0 and at most ${MAX_FPS}`);
    }
  }

  private readTempo(): void {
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
    const frames = this.time(s.offset, { t0: 0, t1: 0, start: 0, end: 0, scene: null, kind: "piece", sound: false }, "the tempo's offset");
    this.plain = false;
    if (frames !== undefined) this.tempo.offset = tidy(frames / this.fps);
  }

  private readLens(): void {
    const s = this.lensStmt;
    if (s === undefined) return;
    const lens = this.number(s.value, "number", "the lens");
    if (lens === undefined) return;
    if (lens > 0) this.lens = lens;
    else this.report("E209", s.value.span, "the lens is a focal length of more than zero");
  }

  private readMusic(): void {
    const s = this.musicStmt;
    if (s === undefined) return;
    let sourceIn = 0;
    let gainDb = 0;
    let failed = false;
    if (s.from !== undefined) {
      const frames = this.time(s.from, this.piece(), '"from"');
      if (frames === undefined) failed = true;
      else if (frames < -EPS) {
        this.report("E304", s.from.span, "the music cannot start from before the beginning of its file");
        failed = true;
      } else sourceIn = tidy(frames / this.fps);
    }
    if (s.gain !== undefined && !failed) {
      const gain = this.number(s.gain, "gain", '"gain"');
      if (gain === undefined) failed = true;
      else gainDb = gain;
    }
    const path = s.path.value;
    if (this.elsewhere(path, s.path.span)) return;
    const meta = this.lookUp(path);
    if (meta === null || !("kind" in meta) || meta.kind !== "audio") {
      this.report("W405", s.path.span, meta === null
        ? `the file ${quoteString(path)} was not found: the piece has no music`
        : "problem" in meta ? `${quoteString(path)} cannot be used: ${meta.problem}; the piece has no music`
        : `${quoteString(path)} is not a sound file: the piece has no music`);
      return;
    }
    if (failed) return;
    // A length of zero is one that is not known.
    if (s.from !== undefined && meta.duration > 0 && sourceIn >= meta.duration - EPS / this.fps) {
      this.report("E302", s.from.span, `the music starts ${sourceIn}s into ${quoteString(path)}, which is ${tidy(meta.duration)}s long: there is nothing left of it to hear`);
      return;
    }
    put(this.sources, meta.id, { id: meta.id, kind: "audio", path: meta.path, duration: meta.duration, width: meta.width, height: meta.height });
    this.audio.push({ source: meta.id, start: 0, sourceIn, gainDb });
  }

  /** Lays the scenes end to end, on an exact running total, so that rounding never adds up. */
  private readScenes(body: readonly TopStmt[]): void {
    let cursor = 0;
    for (const s of body) {
      if (s.kind !== "scene") continue;
      const first = this.sceneByName.get(s.name);
      if (s.name === TOP) this.report("E206", s.nameSpan, `a scene cannot be named "${TOP}": that name numbers the elements outside every scene`);
      else if (first !== undefined) this.report("E206", s.nameSpan, `the scene "${s.name}" is already defined on line ${first.stmt.span.line}`);

      let frames: number | undefined;
      if (s.duration === undefined) this.report("E301", s.span, `the scene "${s.name}" needs a duration: write it as "scene ${s.name} for 2s"`);
      else {
        const d = this.duration(s.duration, "the duration of a scene");
        if (d !== undefined && d <= 0) this.report("E303", s.duration.span, "a scene lasts longer than zero");
        else frames = d;
      }
      const t0 = cursor;
      const start = round(t0);
      if (frames !== undefined && cursor + frames > MAX_PIECE) {
        const count = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
        this.report("E209", s.duration?.span ?? s.span, `the piece is too long: it can have ${count(MAX_PIECE)} frames, which is ${Math.floor(MAX_PIECE / this.fps / 60)} minutes at ${this.fps} fps, and this scene ends at frame ${count(Math.ceil(cursor + frames))}`);
        frames = undefined;
      }
      cursor += frames ?? 0;
      const end = round(cursor);
      if (frames !== undefined && end <= start) {
        this.report("E303", s.duration?.span ?? s.span, `the scene "${s.name}" is shorter than one frame`);
        frames = undefined;
      }
      const info: SceneInfo = { name: s.name, start, end, intent: s.intent?.value ?? null, notes: [], origin: this.origin(s) };
      const rec: SceneRec = { stmt: s, info, t0, t1: cursor, sound: frames !== undefined, counter: { elements: 0, backdrops: 0 }, motions: [] };
      this.scenes.push(rec);
      this.sceneOf.set(s, rec);
      if (first === undefined) this.sceneByName.set(s.name, rec);
    }
    this.t1 = cursor;
    this.end = round(cursor);
  }

  private origin(s: SceneStmt): [number, number, number] {
    if (s.origin === undefined) return [0, 0, 0];
    const x = this.number(s.origin[0], "lengthX", "the X of an origin");
    const y = x === undefined ? undefined : this.number(s.origin[1], "lengthY", "the Y of an origin");
    const z = y === undefined ? undefined : this.number(s.origin[2], "length", "the Z of an origin");
    return x === undefined || y === undefined || z === undefined ? [0, 0, 0] : [x, y, z];
  }

  private warnUnused(): void {
    for (const [name, rec] of this.lets) if (!rec.used) this.report("W401", rec.stmt.nameSpan, `"${name}" is never used`);
    for (const [name, rec] of this.palette) if (!rec.used) this.report("W401", rec.entry.nameSpan, `"${name}" is never used`);
    for (const [name, rec] of this.images) if (!rec.used) this.report("W401", rec.stmt.nameSpan, `"${name}" is never used`);
  }

  // ---- values ----

  /**
   * Follows a name through the lets to the value it stands for. A name that is
   * not a let comes back as it is, for the caller to read as a colour, a mark
   * or a word. `undefined`, with a report, for a let defined in terms of itself.
   * The value keeps the span of where it is written, which is where a wrong
   * name inside it is reported; a value of the wrong kind is reported where it
   * is used.
   */
  private deref(value: Value): Value | undefined {
    let v = value;
    for (let hops = 0; v.kind === "ident"; hops++) {
      const rec = this.lets.get(v.name);
      if (rec === undefined) return v;
      if (hops > this.lets.size) {
        // More hops than there are lets: the chain has come back on itself. Said once for the whole ring.
        if (!this.circular.has(v.name)) this.report("E201", rec.stmt.nameSpan, `"${v.name}" is defined in terms of itself`);
        for (let name: string | undefined = v.name; name !== undefined && !this.circular.has(name); ) {
          this.circular.add(name);
          const next: Value | undefined = this.lets.get(name)?.stmt.value;
          name = next !== undefined && next.kind === "ident" ? next.name : undefined;
        }
        return undefined;
      }
      rec.used = true;
      v = rec.stmt.value;
    }
    return v;
  }

  /** The names of the lets that hold a value of this kind, as candidates for a suggestion. */
  private letsOf(kind: Value["kind"]): string[] {
    return [...this.lets].filter(([, rec]) => rec.stmt.value.kind === kind).map(([name]) => name);
  }

  /** A number written where a `kind` is expected: a ratio for a percent, output pixels for a length. */
  private number(value: Value, kind: NumberKind, what: string): number | undefined {
    const v = this.deref(value);
    if (v === undefined) return undefined;
    if (v.kind === "ident") {
      if (this.palette.has(v.name) || namedColor(v.name) !== undefined || v.name === "none" || this.marks.has(v.name)) {
        this.report("E204", value.span, `${what} takes ${describeKind(kind)}, and "${v.name}" is not a number`);
      } else this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("num"));
      return undefined;
    }
    if (v.kind !== "num") {
      this.report("E204", value.span, `${what} takes ${describeKind(kind)}, not ${describeValue(v)}`);
      return undefined;
    }
    const n = convert(v.value, v.unit, kind, { width: this.width, height: this.height });
    if (n === undefined) {
      this.report("E204", value.span, `${what} takes ${describeKind(kind)}, not "${v.unit}"`);
      return undefined;
    }
    return n;
  }

  private string(value: Value, what: string): string | undefined {
    const v = this.deref(value);
    if (v === undefined) return undefined;
    if (v.kind === "str") return v.value;
    if (v.kind === "ident") this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("str"));
    else this.report("E204", value.span, `${what} is a string in quotes, not ${describeValue(v)}`);
    return undefined;
  }

  /** The data of a path, read here to its end: what cannot be read would not be drawn, and nothing would say so. */
  private pathData(value: Value): string | undefined {
    const d = this.string(value, "the data of a path");
    if (d === undefined) return undefined;
    const { problem } = readPath(d);
    if (problem === null) return d;
    // The string is reported where it is written, which is the let when it came through one.
    const { span } = this.deref(value)!;
    // Without an escape in it, a place in the string is a column. With one, or with nothing in the string to point at, the whole string is meant.
    const exact = d.trim() !== "" && span.endCol - span.col - 2 === d.length;
    const col = span.col + 1 + problem.at;
    this.report("E209", exact ? { ...span, col, endCol: col + 1 } : span, `this path data cannot be read from here on: ${problem.why}`);
    return undefined;
  }

  private color(value: Value, what: string): RGBA | undefined {
    const v = this.deref(value);
    return v === undefined ? undefined : this.colorOf(v, value.span, what);
  }

  /** A solid colour from a value the lets have already been followed through. `at` is where the value is used. */
  private colorOf(v: Value, at: Span, what: string): RGBA | undefined {
    if (v.kind === "color") {
      const color = hexColor(v.hex);
      if (color !== undefined) return color;
    } else if (v.kind === "ident") {
      const rec = this.palette.get(v.name);
      if (rec !== undefined) {
        rec.used = true;
        const color = this.paletteColor(rec);
        return color === undefined ? undefined : copyColor(color);
      }
      const named = namedColor(v.name);
      if (named !== undefined) return named;
      if (v.name === "none") this.report("E204", at, `${what} takes a colour, and "none" is not one`);
      else this.unknownName("E201", v.span, `unknown colour "${v.name}"`, v.name, [...this.palette.keys(), ...this.letsOf("color"), ...Object.keys(COLOR_NAMES)]);
      return undefined;
    }
    this.report("E204", at, `${what} takes a colour, not ${describeValue(v)}`);
    return undefined;
  }

  /** The colour of a palette entry, worked out the first time it is asked for, so that entries can name each other in any order. */
  private paletteColor(rec: PaletteRec): RGBA | undefined {
    if (rec.state === "busy") {
      this.report("E201", rec.entry.color.span, `the palette colour "${rec.entry.name}" is defined in terms of itself`);
      return undefined;
    }
    if (rec.state === "new") {
      rec.state = "busy";
      rec.color = this.color(rec.entry.color, `the palette colour "${rec.entry.name}"`);
      rec.state = "done";
    }
    return rec.color;
  }

  /** A paint: a solid colour, a gradient, or `null` for `none`. */
  private paint(value: Value, what: string): Paint | null | undefined {
    if (isNone(value)) return null;
    const v = this.deref(value);
    if (v === undefined) return undefined;
    if (isNone(v)) return null;
    if (v.kind !== "paint") {
      const color = this.colorOf(v, value.span, what);
      return color === undefined ? undefined : { kind: "solid", color };
    }
    const stops: GradientStop[] = [];
    for (let i = 0; i < v.stops.length; i++) {
      const color = this.color(v.stops[i]!, `a stop of ${v.paint}()`);
      if (color === undefined) return undefined;
      // Evenly spaced; the parser has made sure there are at least two.
      stops.push({ at: i / (v.stops.length - 1), color });
    }
    return v.paint === "linear" ? { kind: "linear", stops, angle: v.angle ?? 0 } : { kind: "radial", stops };
  }

  /** One of a few words, such as a blend mode. A word written directly wins over a let of the same name. */
  private word<T extends string>(value: Value, options: readonly T[], name: string): T | undefined {
    const pick = (v: Value): T | undefined => (v.kind === "ident" ? options.find((o) => o === v.name) : undefined);
    const direct = pick(value);
    if (direct !== undefined) return direct;
    const v = this.deref(value);
    if (v === undefined) return undefined;
    const found = pick(v);
    if (found !== undefined) return found;
    const choices = `"${name}" is one of: ${options.join(", ")}`;
    if (v.kind === "ident") this.misspelt("E209", v.span, `${choices}; "${v.name}" is not`, v.name, options);
    else this.report("E204", value.span, `${choices}, not ${describeValue(v)}`);
    return undefined;
  }

  // ---- time ----

  private piece(): Block {
    return { t0: 0, t1: this.t1, start: 0, end: this.end, scene: null, kind: "piece", sound: this.end > 0 };
  }

  /** How a block is named in a message about a statement written in it. */
  private where(block: Block): string {
    if (block.kind === "element") return "its element";
    return block.scene !== null ? `the scene "${block.scene.info.name}"` : "the piece";
  }

  /**
   * Reports a statement that starts when its block is over: it could never be
   * seen, and is nearly always a time counted from the wrong start. It is
   * measured in frames, like what is drawn. Says whether it did.
   */
  private startsTooLate(what: string, t: number, block: Block, at: Span): boolean {
    const f = round(t);
    if (!block.sound || f < block.end) return false;
    const frames = (n: number): string => `${n} frame${n === 1 ? "" : "s"}`;
    this.report("E302", at, block.kind === "element"
      ? `${what} starts ${frames(f - block.start)} into its element, which is ${frames(block.end - block.start)} long: a bare time counts from the start of the element, not of the scene`
      : `${what} starts when ${this.where(block)} is over (on frame ${f}, and it ends on frame ${block.end})`);
    return true;
  }

  /** Beats were written and there is no tempo. Said once, with a stand-in tempo from then on: one missing line is one diagnostic. */
  private needTempo(at: Span): void {
    if (!this.tempoMissing) this.report("E210", at, 'beats and bars need a tempo: add a line such as "tempo 120" at the top level');
    this.tempoMissing = true;
    this.tempo = { ...STAND_IN_TEMPO };
  }

  /** The length of a written time, in frames. `at` is where it is used. */
  private frames(v: NumValue, what: string, at: Span): number | undefined {
    let d = durationFrames(v.value, v.unit, { fps: this.fps, tempo: this.tempo });
    if (d === "tempo") {
      this.needTempo(at);
      d = durationFrames(v.value, v.unit, { fps: this.fps, tempo: this.tempo });
    }
    if (typeof d !== "number") {
      this.report("E204", at, `${what} is a time: write it in s, ms, f, b or bar${v.unit === "" ? "" : `, not "${v.unit}"`}`);
      return undefined;
    }
    if (!Number.isFinite(d) || Math.abs(d) > MAX_FRAMES) {
      this.report("E209", at, "this time is too long");
      return undefined;
    }
    return d;
  }

  /** A duration: a length of time, in frames, which may be fractional. */
  private duration(value: Scalar, what: string): number | undefined {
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

  /** The absolute frame of a point in time written in `block`. May be fractional, and may lie outside the block: the caller decides what that means. */
  private time(expr: TimeExpr, block: Block, what: string): number | undefined {
    let t = this.timeBase(expr.base, block, what, expr.base.span);
    if (t === undefined) return undefined;
    if (expr.offset !== undefined) {
      const d = this.duration(expr.offset.value, "the amount a time is moved by");
      if (d === undefined) return undefined;
      t += expr.offset.sign === "-" ? -d : d;
    }
    return t;
  }

  private timeBase(base: TimeExpr["base"], block: Block, what: string, at: Span): number | undefined {
    if (base.kind === "mpos") return this.position(base, at);
    if (base.kind === "num") {
      const d = this.frames(base, what, at);
      return d === undefined ? undefined : block.t0 + d;
    }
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

  /** `NAME.start` or `NAME.end`: an edge of a scene. `scene` names the enclosing one. */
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
    const rec = sceneName === "scene" && block.scene !== null ? block.scene : this.sceneByName.get(sceneName);
    if (rec !== undefined && !this.plain) return edge === "start" ? rec.t0 : rec.t1;
    if (this.plain) {
      this.report("E205", span, "the tempo's offset is a plain time: scenes are placed after it, and may depend on it");
      return undefined;
    }
    const message = sceneName === "scene" ? '"scene" means the enclosing scene, and there is none here' : `unknown scene "${sceneName}"`;
    // Never a fix, for the reason `unknownName` gives.
    const found = suggest(sceneName, [...this.sceneByName.keys()]);
    this.report("E205", span, message, found && { suggestion: `${found.suggestion}.${edge}` });
    return undefined;
  }

  /** The frame of a mark, worked out the first time it is asked for, so that marks can be built on each other in any order. */
  private markFrame(rec: MarkRec, at: Span): number | undefined {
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

  // ---- the body ----

  private walk(body: readonly TopStmt[]): void {
    const piece = this.piece();
    for (const s of body) {
      switch (s.kind) {
        case "scene":
          this.scene(this.sceneOf.get(s)!);
          break;
        case "element":
          this.element(s, piece, null);
          break;
        case "bg":
          this.backdrop(s, piece);
          break;
        case "prop":
          this.pieceProperty(s, piece);
          break;
        case "flash":
          this.flash(s, piece);
          break;
        case "blank":
        case "comment":
          break;
        default:
          // A declaration holds for the whole piece.
          if (s.id !== undefined) this.statement(s.id, s, 0, this.end);
      }
    }
  }

  private scene(rec: SceneRec): void {
    const { stmt, info } = rec;
    const block: Block = { t0: rec.t0, t1: rec.t1, start: info.start, end: info.end, scene: rec, kind: "scene", sound: rec.sound };
    if (stmt.id !== undefined) this.statement(stmt.id, stmt, info.start, info.end);
    for (const s of stmt.body) {
      switch (s.kind) {
        case "note":
          info.notes.push(s.text.value);
          if (s.id !== undefined) this.statement(s.id, s, info.start, info.end);
          break;
        case "bg":
          this.backdrop(s, block);
          break;
        case "element":
          this.element(s, block, null);
          break;
        case "prop":
          this.pieceProperty(s, block);
          break;
        case "flash":
          this.flash(s, block);
          break;
        default:
          break;
      }
    }
  }

  private newLayer(id: string, block: Block, parent: string | null): Layer {
    return {
      id, kind: "group", parent, scene: block.scene?.info.name ?? null, start: block.start, end: block.end,
      shape: null, text: null, source: null, fill: null, stroke: null, shadow: null, tracks: {},
      anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true,
    };
  }

  /** `bg PAINT`: a layer that fills the frame for as long as its block lasts. */
  private backdrop(stmt: BgStmt, block: Block): void {
    const counter = block.scene?.counter ?? this.counter;
    // Counted whether or not it has an ID of its own, so that naming one backdrop does not rename the others.
    const number = ++counter.backdrops;
    const id = stmt.id ?? `${block.scene?.info.name ?? TOP}/bg${number}`;
    this.statement(id, stmt, block.start, block.end);
    const fill = this.paint(stmt.paint, '"bg"');
    // `bg none` paints nothing, so it is no layer.
    if (fill === undefined || fill === null) return;
    const layer = this.newLayer(id, block, null);
    layer.kind = "backdrop";
    layer.fill = fill;
    (block.scene === null ? this.globalBackdrops : this.layers).push(layer);
  }

  private element(stmt: ElementStmt, parent: Block, parentId: string | null): void {
    const counter = parent.scene?.counter ?? this.counter;
    // Every element is counted, named or not, so that naming one does not renumber the rest.
    const number = ++counter.elements;
    const id = stmt.id ?? `${parent.scene?.info.name ?? TOP}/${number}`;
    const block = this.bounds(stmt, parent);
    const layer = this.newLayer(id, block, parentId);
    this.header(stmt, layer);
    this.layers.push(layer);
    this.statement(id, stmt, block.start, block.end);
    this.properties(stmt, layer, block);
    if (stmt.element !== "group") return;
    for (const child of stmt.body) {
      if (child.kind === "element") this.element(child, block, id);
    }
  }

  /** When an element starts and ends: its parent's bounds, unless `at` and `for` say otherwise. */
  private bounds(stmt: ElementStmt, parent: Block): Block {
    let { t0, t1, sound } = parent;
    // Only a group has elements in it.
    const home = parent.kind === "element" ? "the group it is in" : this.where(parent);
    if (stmt.at !== undefined) {
      const t = this.time(stmt.at, parent, '"at"');
      if (t === undefined) sound = false;
      else if (t <= parent.t0 - SLACK) {
        if (parent.sound) this.report("E304", stmt.at.span, `this element starts before ${home} does`);
        sound = false;
      } else t0 = Math.max(t, parent.t0);
    }
    if (stmt.duration !== undefined) {
      const d = this.duration(stmt.duration, '"for"');
      if (d === undefined) sound = false;
      else if (d <= 0) {
        this.report("E303", stmt.duration.span, "an element lasts longer than zero");
        sound = false;
      } else {
        t1 = t0 + d;
        if (t1 > parent.t1 && t1 < parent.t1 + SLACK) t1 = parent.t1;
      }
    }
    const start = round(t0);
    const end = round(t1);
    if (sound && (start > parent.end || end > parent.end)) {
      const over = start > parent.end ? "starts" : "ends";
      this.report("E302", stmt.span, `this element ${over} after ${home} ends (frame ${over === "starts" ? start : end}, and the end is frame ${parent.end})`);
      sound = false;
    } else if (sound && start >= end) {
      this.report("E303", (stmt.duration ?? stmt.at ?? stmt).span, "this element lasts no frames at all");
      sound = false;
    }
    return { t0, t1: Math.max(t0, t1), start, end: Math.max(start, end), scene: parent.scene, kind: "element", sound };
  }

  /** What the header of an element says it is: a shape with its numbers, a text, or an image. */
  private header(stmt: ElementStmt, layer: Layer): void {
    const args = stmt.args;
    let failed = false;
    /** A number from the header; 0, and no second report, once one has gone wrong. */
    const num = (value: Scalar | StrValue | undefined, kind: NumberKind, what: string): number => {
      if (failed || value === undefined) return 0;
      const n = this.number(value, kind, what);
      if (n === undefined) failed = true;
      return n ?? 0;
    };
    const size = (value: Scalar | StrValue | undefined, what: string): number => {
      const n = num(value, "length", what);
      if (n >= 0) return n;
      this.report("E209", value!.span, `${what} cannot be negative`);
      failed = true;
      return 0;
    };
    /** How many sides or points a shape has: a whole number, and at least the three that make an outline. */
    const count = (value: Scalar | StrValue | undefined, parts: string, of: string): number => {
      const n = num(value, "number", `the number of ${parts}`);
      if (failed || (Number.isInteger(n) && n >= 3)) return n;
      this.report("E209", value!.span, `${of} has a whole number of ${parts}, 3 or more`);
      failed = true;
      return 3;
    };
    switch (stmt.element) {
      case "group":
        return;
      case "rect": {
        const w = size(args[0], "the width of a rect");
        const h = size(args[1], "the height of a rect");
        layer.shape = { kind: "rect", w, h, radius: stmt.radius === undefined ? 0 : size(stmt.radius, "the radius of a rect") };
        break;
      }
      case "ellipse": {
        const w = size(args[0], "the width of an ellipse");
        layer.shape = { kind: "ellipse", w, h: size(args[1], "the height of an ellipse") };
        break;
      }
      case "poly": {
        const sides = count(args[0], "sides", "a polygon");
        layer.shape = { kind: "poly", sides, r: size(args[1], "the radius of a polygon") };
        break;
      }
      case "star": {
        const points = count(args[0], "points", "a star");
        const r = size(args[1], "the outer radius of a star");
        layer.shape = { kind: "star", points, r, inner: size(args[2], "the inner radius of a star") };
        break;
      }
      case "line": {
        const x1 = num(args[0], "length", "x1");
        const y1 = num(args[1], "length", "y1");
        const x2 = num(args[2], "length", "x2");
        layer.shape = { kind: "line", x1, y1, x2, y2: num(args[3], "length", "y2") };
        break;
      }
      case "path":
        layer.shape = { kind: "path", d: (args[0] === undefined ? undefined : this.pathData(args[0])) ?? "" };
        break;
      case "text":
        layer.kind = "text";
        layer.text = {
          text: (args[0] === undefined ? undefined : this.string(args[0], "a text")) ?? "",
          font: DEFAULT_FONT, size: tidy((DEFAULT_TEXT_PERCENT * this.height) / 100), weight: DEFAULT_WEIGHT,
          color: [1, 1, 1, 1], align: "center", tracking: 0, stroke: null,
        };
        return;
      case "image": {
        layer.kind = "image";
        const arg = args[0];
        if (arg === undefined || arg.kind !== "ident") return;
        const rec = this.images.get(arg.name);
        if (rec === undefined) {
          this.misspelt("E201", arg.span, `unknown image "${arg.name}": an image is declared at the top level, as image ${arg.name} = "path"`, arg.name, [...this.images.keys()]);
          return;
        }
        rec.used = true;
        // Only an image that is drawn is listed, so nothing else is loaded.
        if (!Object.hasOwn(this.sources, rec.source.id)) put(this.sources, rec.source.id, { ...rec.source });
        layer.source = rec.source.id;
        return;
      }
    }
    // Every shape is filled white until it says otherwise.
    layer.kind = "shape";
    layer.fill = { kind: "solid", color: [1, 1, 1, 1] };
  }

  // ---- properties ----

  /** The property a statement names, as it applies in `place`. `undefined`, with a report, when there is none. */
  private property(p: PropStmt, place: PropertyPlace): PropertySpec | undefined {
    const found = findProperty(p.name, place);
    if (typeof found !== "string") return found;
    if (found === "unknown") {
      const turn = TURNS.get(p.name.toLowerCase());
      if (turn !== undefined) this.report("E202", p.nameSpan, `unknown property "${p.name}": ${turn.message}`, { suggestion: turn.suggestion });
      // What can be written here is tried first, so that a near miss is corrected to something that will then compile.
      else this.misspelt("E202", p.nameSpan, `unknown property "${p.name}"`, p.name, [...propertiesOf(place), ...PROPERTY_NAMES]);
      return undefined;
    }
    const spec = PROPERTIES.find((s) => s.name === p.name)!;
    let message: string;
    if (spec.scope !== "element") {
      message = `"${p.name}" belongs to the ${spec.scope}, not to an element: write it in the scene or at the top level`;
    } else if (place === "scene") {
      message = `"${p.name}" is a property of an element: write it indented under the element it belongs to`;
    } else {
      const takers = [...new Set(PROPERTIES.filter((s) => s.name === p.name).flatMap((s) => s.elements))];
      message = `"${p.name}" does not apply to ${place === "image" || place === "ellipse" ? "an" : "a"} ${place}: it applies to ${takers.join(", ")}`;
      if (p.name === "fill" && place === "text") message += '; the colour of a text is "color"';
      if (p.name === "color" && place !== "group" && place !== "image") message += '; the colour of a shape is "fill"';
    }
    this.report("E212", p.nameSpan, message);
    return undefined;
  }

  /** Checks how many values a property was given. */
  private count(spec: PropertySpec, values: readonly Value[]): boolean {
    const most = spec.slots.length;
    if (values.length >= spec.min && values.length <= most) return true;
    const takes = `"${spec.name}" takes ${spec.usage}`;
    if (values.length > most) this.report("E110", values[most]!.span, `${takes}: this value is one too many`);
    else this.report("E110", values[values.length - 1]!.span, `${takes}: ${values.length === 1 ? "one value is" : `${values.length} values are`} not enough`);
    return false;
  }

  /** The numbers of a property whose values are all numbers, converted and checked against its range. */
  private numbers(spec: PropertySpec, values: readonly Value[]): number[] | undefined {
    if (!this.count(spec, values)) return undefined;
    const out: number[] = [];
    for (let i = 0; i < values.length; i++) {
      const n = this.number(values[i]!, spec.slots[i] as NumberKind, `"${spec.name}"`);
      if (n === undefined) return undefined;
      if (spec.range !== undefined && (n < spec.range[0] || n > spec.range[1])) {
        this.report("E209", values[i]!.span, `"${spec.name}" is ${spec.rangeText ?? "out of range"}`);
        return undefined;
      }
      out.push(n);
    }
    return out;
  }

  /** The properties written under an element: the fixed ones go on the layer, the rest become tracks. */
  private properties(stmt: ElementStmt, layer: Layer, block: Block): void {
    const props = stmt.body.filter((s): s is PropStmt => s.kind === "prop");
    // A fill that is only ever one paint is a fact about the layer. One that steps or moves is four tracks, and then every fill statement is.
    const movingFill = props.some((p) => p.name === "fill" && (p.chain.steps.length > 0 || p.chain.at !== undefined));
    const motions: Motion[] = [];
    const fixed = new Map<string, PropStmt>();
    let stroke: { color: RGBA; width: number } | null = null;
    let dash: number[] | null = null;

    for (const p of props) {
      const spec = this.property(p, stmt.element);
      if (spec !== undefined && spec.tracks !== null && (spec.name !== "fill" || movingFill)) {
        const m = this.motion(p, spec, block);
        if (m !== undefined) motions.push(m);
        if (p.id !== undefined) this.statement(p.id, p, m === undefined ? block.start : round(m.t0), block.end);
        continue;
      }
      if (p.id !== undefined) this.statement(p.id, p, block.start, block.end);
      if (spec === undefined) continue;
      if (p.chain.steps.length > 0 || p.chain.at !== undefined) {
        this.report("E212", p.nameSpan, `"${p.name}" is fixed for the whole element: it cannot change over time`);
        continue;
      }
      const first = fixed.get(p.name);
      if (first !== undefined) {
        this.report("E305", p.span, `"${p.name}" is already set on line ${first.span.line}`);
        continue;
      }
      fixed.set(p.name, p);
      const values = p.chain.start;
      switch (spec.name) {
        case "anchor": {
          const v = this.numbers(spec, values);
          if (v !== undefined) [layer.anchorX, layer.anchorY] = [v[0]!, v[1]!];
          break;
        }
        case "blend": {
          const mode = this.count(spec, values) ? this.word(values[0]!, BLEND_MODES, "blend") : undefined;
          if (mode !== undefined) layer.blend = mode;
          break;
        }
        case "blur": {
          const on = this.count(spec, values) ? this.word(values[0]!, ["on", "off"] as const, "blur") : undefined;
          if (on !== undefined) layer.motionBlur = on === "on";
          break;
        }
        case "fill": {
          const paint = this.count(spec, values) ? this.paint(values[0]!, '"fill"') : undefined;
          if (paint !== undefined) layer.fill = paint;
          break;
        }
        case "stroke": {
          if (values.length === 1 && isNone(values[0])) break;
          if (!this.count(spec, values)) break;
          const color = this.color(values[0]!, 'the colour of "stroke"');
          const width = color === undefined ? undefined : this.number(values[1]!, "length", 'the width of "stroke"');
          if (color === undefined || width === undefined) break;
          if (width < 0) this.report("E209", values[1]!.span, "the width of a stroke cannot be negative");
          else stroke = { color, width };
          break;
        }
        case "dash":
          dash = this.numbers(spec, values) ?? null;
          break;
        case "shadow": {
          if (values.length === 1 && isNone(values[0])) break;
          if (!this.count(spec, values)) break;
          const color = this.color(values[0]!, 'the colour of "shadow"');
          const blur = color === undefined ? undefined : this.number(values[1]!, "length", 'the blur of "shadow"');
          if (blur !== undefined && blur < 0) {
            this.report("E209", values[1]!.span, "the blur of a shadow cannot be negative");
            break;
          }
          const x = blur === undefined ? undefined : this.number(values[2]!, "length", 'the X of "shadow"');
          const y = x === undefined ? undefined : this.number(values[3]!, "length", 'the Y of "shadow"');
          if (color !== undefined && blur !== undefined && x !== undefined && y !== undefined) layer.shadow = { color, blur, x, y };
          break;
        }
        case "font": {
          const font = this.count(spec, values) ? this.font(values[0]!) : undefined;
          if (font !== undefined && layer.text !== null) layer.text.font = font;
          break;
        }
        case "size": {
          const v = this.numbers(spec, values);
          if (v !== undefined && layer.text !== null) layer.text.size = v[0]!;
          break;
        }
        case "weight": {
          const v = this.numbers(spec, values);
          if (v === undefined || layer.text === null) break;
          if (Number.isInteger(v[0])) layer.text.weight = v[0]!;
          else this.report("E209", values[0]!.span, `"weight" is ${spec.rangeText}`);
          break;
        }
        case "color": {
          const color = this.count(spec, values) ? this.color(values[0]!, '"color"') : undefined;
          if (color !== undefined && layer.text !== null) layer.text.color = color;
          break;
        }
        case "align": {
          const align = this.count(spec, values) ? this.word(values[0]!, ALIGNMENTS, "align") : undefined;
          if (align !== undefined && layer.text !== null) layer.text.align = align;
          break;
        }
        case "tracking": {
          const v = this.numbers(spec, values);
          if (v !== undefined && layer.text !== null) layer.text.tracking = v[0]!;
          break;
        }
      }
    }

    // A text draws its own stroke, with the text; a shape's stroke is the layer's, and carries the dashes.
    if (stroke !== null && layer.text !== null) layer.text.stroke = stroke;
    else if (stroke !== null) layer.stroke = { color: stroke.color, width: stroke.width, dash };

    layer.tracks = this.layerTracks(motions, block, (track) => this.atRest(layer, track));
    const { fillR, fillG, fillB, fillA } = layer.tracks;
    if (fillR !== undefined && fillG !== undefined && fillB !== undefined && fillA !== undefined) {
      // The colour the tracks start from, so that the layer reads the same with and without them.
      layer.fill = { kind: "solid", color: [fillR.keys[0]!.v, fillG.keys[0]!.v, fillB.keys[0]!.v, fillA.keys[0]!.v] };
    }
  }

  /** A font family, which has to be one the caller offers. */
  private font(value: Value): string | undefined {
    const v = this.deref(value);
    if (v === undefined) return undefined;
    if (v.kind !== "str") {
      if (v.kind === "ident") this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("str"));
      else this.report("E204", value.span, `"font" is the name of a font in quotes, not ${describeValue(v)}`);
      return undefined;
    }
    if (this.elsewhere(v.value, v.span)) return undefined;
    const fonts = this.input.fonts ?? [];
    // Nothing can load one yet, and a family drawn in its place would be a guess that nobody is told of.
    if (isFontFile(v.value)) {
      this.report("E208", v.span, `${quoteString(v.value)} is a font file, and font files cannot be used yet: the fonts are ${fonts.join(", ")}`);
      return undefined;
    }
    if (fonts.includes(v.value)) return v.value;
    const found = suggest(v.value, fonts);
    // The fix replaces the string where it is written, which is the let when the font came through one.
    this.report("E208", v.span, `unknown font ${quoteString(v.value)}: the fonts are ${fonts.join(", ")}`, correction(v.span, found, found && quoteString(found.suggestion)));
    return undefined;
  }

  /** The value a track has when nothing is written on it: what a step starts from. These are the defaults `recipe.ts` uses. */
  private atRest(layer: Layer, track: string): number {
    const shape = layer.shape;
    switch (track) {
      case "posX":
        return restPosition(layer, this.width, this.height)[0];
      case "posY":
        return restPosition(layer, this.width, this.height)[1];
      case "scaleX":
      case "scaleY":
      case "opacity":
      case "trimEnd":
        return 1;
      case "w":
        if (shape !== null) return shape.kind === "rect" || shape.kind === "ellipse" ? shape.w : 0;
        return layer.source !== null ? (this.sources[layer.source]?.width ?? 0) : 0;
      case "h":
        if (shape !== null) return shape.kind === "rect" || shape.kind === "ellipse" ? shape.h : 0;
        return layer.source !== null ? (this.sources[layer.source]?.height ?? 0) : 0;
      case "radius":
        return shape !== null && shape.kind === "rect" ? shape.radius : 0;
      case "fillR":
      case "fillG":
      case "fillB":
      case "fillA": {
        const color: RGBA = layer.fill !== null && layer.fill.kind === "solid" ? layer.fill.color : [1, 1, 1, 1];
        return color["RGBA".indexOf(track[4]!)]!;
      }
      default:
        return 0;
    }
  }

  private ease(step: ChainStep): EaseSpec | undefined {
    const name = step.ease ?? DEFAULT_EASE;
    const spec = Object.hasOwn(EASINGS, name) ? EASINGS[name] : undefined;
    if (spec !== undefined) return spec;
    const span = step.easeSpan ?? step.span;
    const message = `unknown easing "${name}"`;
    // `spring` is the name of the whole family. The one that is meant by it is its default.
    if (name === "spring") this.report("E203", span, message, correction(span, { suggestion: "spring.default", safe: true }));
    else this.misspelt("E203", span, message, name, Object.keys(EASINGS));
    return undefined;
  }

  /** One tuple of a property that can change over time, as the numbers its tracks take. `origin` is added to a scene's `look`. */
  private tuple(spec: PropertySpec, values: readonly Value[], origin: readonly number[] | undefined): number[] | undefined {
    if (spec.name === "fill") {
      if (!this.count(spec, values)) return undefined;
      const v = this.deref(values[0]!);
      if (v === undefined) return undefined;
      if (v.kind === "paint" || isNone(v)) {
        this.report("E212", values[0]!.span, `a fill that changes over time is a solid colour throughout, not ${v.kind === "paint" ? "a gradient" : '"none"'}`);
        return undefined;
      }
      return this.colorOf(v, values[0]!.span, '"fill"');
    }
    const out = this.numbers(spec, values);
    if (out === undefined) return undefined;
    // One scale is the scale of both axes.
    if (spec.name === "scale" && out.length === 1) out.push(out[0]!);
    if (origin !== undefined) {
      for (let i = 0; i < out.length; i++) out[i] = tidy(out[i]! + origin[i]!);
    }
    return out;
  }

  /** Resolves one statement of a property that can change over time: its values, its easings, and when each key falls. */
  private motion(p: PropStmt, spec: PropertySpec, block: Block, origin?: readonly number[]): Motion | undefined {
    const { chain } = p;
    const tuples: number[][] = [];
    for (const values of [chain.start, ...chain.steps.map((s) => s.values)]) {
      const t = this.tuple(spec, values, origin);
      if (t === undefined) return undefined;
      tuples.push(t);
    }
    const parts = tuples[0]!.length;
    const odd = tuples.findIndex((t) => t.length !== parts);
    if (odd > 0) {
      this.report("E110", chain.steps[odd - 1]!.span, `"${p.name}" starts with ${parts} values, so every step needs ${parts} too`);
      return undefined;
    }
    const eases: EaseSpec[] = [];
    for (const step of chain.steps) {
      const ease = this.ease(step);
      if (ease === undefined) return undefined;
      eases.push(ease);
    }

    let t = block.t0;
    if (chain.at !== undefined) {
      const at = this.time(chain.at, block, '"at"');
      if (at === undefined) return undefined;
      if (block.sound && at <= block.t0 - SLACK) {
        this.report("E304", chain.at.span, `"${p.name}" cannot start before ${this.where(block)} does`);
        return undefined;
      }
      if (this.startsTooLate(`"${p.name}"`, at, block, chain.at.span)) return undefined;
      t = block.sound ? Math.max(at, block.t0) : at;
    }
    const keys: Motion["keys"] = [{ f: tidy(t), v: tuples[0]! }];
    for (let i = 0; i < chain.steps.length; i++) {
      const step = chain.steps[i]!;
      let length: number;
      if (step.over !== undefined) {
        const over = this.duration(step.over, '"over"');
        if (over === undefined) return undefined;
        if (over <= 0) {
          this.report("E303", step.over.span, "a step takes longer than zero");
          return undefined;
        }
        length = over;
      } else if (i < chain.steps.length - 1) {
        this.report("E303", step.span, 'this step needs "over": without it, it takes all the time that is left and the next step has none');
        return undefined;
      } else {
        // The time left in the block. In a block that is not sound that is not known, and one frame stands in.
        length = block.sound ? block.t1 - t : 1;
        if (length <= EPS) {
          this.report("E303", step.span, `no time is left in ${this.where(block)} for this step: give it "over", or start it earlier`);
          return undefined;
        }
      }
      t += length;
      keys.push({ f: tidy(t), v: tuples[i + 1]!, ease: eases[i]! });
    }
    return {
      stmt: p, name: spec.name, tracks: spec.tracks!.slice(0, parts), keys,
      t0: keys[0]!.f, t1: keys[keys.length - 1]!.f, step: chain.steps.length === 0 && chain.at !== undefined,
    };
  }

  /**
   * The statements on one property of one block, in time order, with any that
   * overlap an earlier one reported and left out. Two may meet end to start;
   * two may not cover the same time, or start at the same time.
   */
  private inOrder(motions: readonly Motion[]): Motion[] {
    const sorted = [...motions].sort((a, b) => a.t0 - b.t0 || a.stmt.span.line - b.stmt.span.line);
    const kept: Motion[] = [];
    for (const m of sorted) {
      const prev = kept[kept.length - 1];
      if (prev !== undefined && (m.t0 < prev.t1 - EPS || m.t0 <= prev.t0 + EPS)) {
        // Blame the one written second, whichever starts first.
        const [first, second] = prev.stmt.span.line <= m.stmt.span.line ? [prev, m] : [m, prev];
        this.report("E305", second.stmt.span, `"${m.name}" is already set for this time, on line ${first.stmt.span.line}: two statements on one property cannot overlap`);
        continue;
      }
      kept.push(m);
    }
    return kept;
  }

  /**
   * The tracks of a layer. On each track the first statement's start value
   * holds from before its first key, as `evalTrack` has it; every later
   * statement holds the value before it until its own start (see `write`). A
   * step (a still value with `at`) that opens a track starts from the value at
   * rest, and so does a track that the first statement leaves out: the Z that
   * only a later `pos` has must not show before that one starts.
   */
  private layerTracks(motions: readonly Motion[], block: Block, atRest: (track: string) => number): Tracks {
    const built = new Map<string, Key[]>();
    for (const name of new Set(motions.map((m) => m.name))) {
      this.inOrder(motions.filter((other) => other.name === name)).forEach((m, nth) => {
        m.tracks.forEach((track, i) => {
          let keys = built.get(track);
          if (keys === undefined) built.set(track, (keys = []));
          if (keys.length === 0 && (m.step || nth > 0) && round(m.t0) > block.start) keys.push({ f: block.start, v: atRest(track) });
          write(keys, m, i);
        });
      });
    }
    // Nothing comes before a track's first key, so there is nothing for it to hold.
    for (const keys of built.values()) delete keys[0]!.ease;
    const tracks: Tracks = {};
    for (const name of LAYER_TRACKS) {
      const keys = built.get(name);
      if (keys !== undefined) tracks[name] = { keys };
    }
    return tracks;
  }

  // ---- camera and finish ----

  /** A camera or finish statement, in a scene or at the top level. */
  private pieceProperty(p: PropStmt, block: Block): void {
    const spec = this.property(p, "scene");
    let m: Motion | undefined;
    if (spec !== undefined) {
      // A scene's `look` is measured from the scene's origin, like everything else in the scene.
      m = this.motion(p, spec, block, spec.name === "look" ? block.scene?.info.origin : undefined);
      if (m !== undefined && block.scene !== null && block.sound && m.t1 >= block.t1 + SLACK) {
        const moved = p.chain.at !== undefined && p.chain.steps.length > 1 ? ' (its "at" moves every step, not the last one alone)' : "";
        this.report("E302", p.span, `this animation runs past the end of the scene "${block.scene.info.name}", where "${p.name}" reverts${moved}: shorten it, or write it at the top level`);
        m = undefined;
      }
      if (m !== undefined) (block.scene?.motions ?? this.pieceMotions).push(m);
    }
    if (p.id !== undefined) this.statement(p.id, p, m === undefined ? block.start : round(m.t0), block.end);
  }

  private flash(stmt: FlashStmt, block: Block): void {
    const color = this.color(stmt.color, '"flash"');
    let t0 = block.t0;
    let length: number | undefined;
    let failed = color === undefined;
    if (!failed) {
      length = this.duration(stmt.duration, "the length of a flash");
      if (length === undefined) failed = true;
      else if (length <= 0) {
        this.report("E303", stmt.duration.span, "a flash lasts longer than zero");
        failed = true;
      }
    }
    if (!failed && stmt.at !== undefined) {
      const at = this.time(stmt.at, block, '"at"');
      if (at === undefined) failed = true;
      else if (block.sound && at <= block.t0 - SLACK) {
        this.report("E304", stmt.at.span, `a flash cannot start before ${this.where(block)} does`);
        failed = true;
      } else if (this.startsTooLate("a flash", at, block, stmt.at.span)) failed = true;
      else t0 = block.sound ? Math.max(at, block.t0) : at;
    }
    if (!failed && color !== undefined && length !== undefined) this.flashes.push({ stmt, t0, t1: t0 + length, color });
    if (stmt.id !== undefined) this.statement(stmt.id, stmt, round(t0), round(t0) + (length ?? 0));
  }

  /**
   * The keys of one camera or finish property.
   *
   * A statement in a scene holds for that scene: the value steps in where the
   * scene starts and steps back when it ends. What it steps back to is the
   * property's default, or the still value written at the top level. An
   * animation that starts later holds its first value until then, as on a
   * layer; only a step (a still value with `at`) starts from the value at rest.
   * Both edges of the scene are cuts: no frame is blurred across them.
   *
   * `look` has one more rule, because its default depends on the scene: once
   * any scene has an origin or a look of its own, every scene start gets a key
   * for where that scene looks.
   *
   * An animation at the top level owns its property for the whole piece, so no
   * scene can also write it.
   */
  private propertyTracks(spec: PropertySpec): Map<string, Key[]> {
    const out = new Map<string, Key[]>();
    const tracks = spec.tracks!;
    const top = this.inOrder(this.pieceMotions.filter((m) => m.name === spec.name));
    const perScene = this.scenes.map((s) => this.inOrder(s.motions.filter((m) => m.name === spec.name)));
    const look = spec.name === "look";
    const rest: readonly number[] = look ? [this.width / 2, this.height / 2, 0] : (spec.defaults ?? tracks.map(() => 0));

    const still = top.length === 1 && !top[0]!.step && top[0]!.keys.length === 1 ? top[0]! : undefined;
    if (top.length > 0 && still === undefined) {
      for (const m of perScene.flat()) {
        this.report("E305", m.stmt.span, `"${spec.name}" is animated for the whole piece on line ${top[0]!.stmt.span.line}: a scene cannot set it as well`);
      }
      tracks.forEach((track, i) => {
        const keys: Key[] = [];
        for (const m of top) {
          if (i >= m.tracks.length) continue;
          // A step that opens the track starts from the default, and so does a Z that the first statement leaves out; an
          // animation's first value holds from the start, as on a layer.
          if (keys.length === 0 && (m.step || m !== top[0]) && round(m.t0) > 0) jump(keys, 0, rest[i]!);
          write(keys, m, i);
        }
        if (keys.length > 0) out.set(track, keys);
      });
      return out;
    }

    const base = tracks.map((_, i) => (still !== undefined && i < still.tracks.length ? still.keys[0]!.v[i]! : rest[i]!));
    const sceneWrites = perScene.some((ms) => ms.length > 0);
    const everyScene = look && (sceneWrites || this.scenes.some((s) => s.stmt.origin !== undefined));
    if (!sceneWrites && !everyScene) {
      if (still !== undefined) still.tracks.forEach((track, i) => out.set(track, [{ f: still.keys[0]!.f, v: still.keys[0]!.v[i]!, ease: hold() }]));
      return out;
    }

    tracks.forEach((track, i) => {
      const written = everyScene || (still !== undefined && i < still.tracks.length) || perScene.some((ms) => ms.some((m) => i < m.tracks.length));
      if (!written) return;
      const keys: Key[] = [];
      let wrote = false;
      this.scenes.forEach((scene, n) => {
        const ms = perScene[n]!.filter((m) => i < m.tracks.length);
        const home = look ? tidy(scene.info.origin[i]! + base[i]!) : base[i]!;
        const first = perScene[n]![0];
        const opening = first !== undefined && !first.step && i < first.tracks.length ? first : undefined;
        const value = opening === undefined ? home : opening.keys[0]!.v[i]!;
        // An opening move that starts just before the frame the scene does is on its way by then: the cut is where it starts.
        const start = Math.min(scene.info.start, opening?.t0 ?? Infinity);
        if (everyScene || wrote || value !== base[i]) cut(keys, start, value);
        for (const m of ms) write(keys, m, i);
        wrote = ms.length > 0;
      });
      const last = this.scenes[this.scenes.length - 1];
      if (wrote && !look && last !== undefined) cut(keys, last.info.end, base[i]!);
      // A track holds its first value before its first key, so one that starts late needs its resting value first.
      if (keys.length > 0 && keys[0]!.f > EPS) keys.unshift({ f: 0, v: base[i]!, ease: hold() });
      if (keys.length > 0) out.set(track, keys);
    });
    return out;
  }

  /**
   * A flash is a one-shot: full on the frame it starts on, gone its length
   * later, eased with `arrive`. The curve falls so steeply that a start
   * between two frames would have the first of them drawn at a tenth of the
   * flash or less, so the whole of it moves to the frame. Its colour is held
   * from its start.
   */
  private flashTracks(): Map<string, Key[]> {
    const out = new Map<string, Key[]>();
    const sorted = [...this.flashes].sort((a, b) => a.t0 - b.t0 || a.stmt.span.line - b.stmt.span.line);
    const kept: Flash[] = [];
    for (const fl of sorted) {
      const prev = kept[kept.length - 1];
      if (prev !== undefined && (fl.t0 < prev.t1 - EPS || fl.t0 <= prev.t0 + EPS)) {
        const [first, second] = prev.stmt.span.line <= fl.stmt.span.line ? [prev, fl] : [fl, prev];
        this.report("E305", second.stmt.span, `this flash overlaps the one on line ${first.stmt.span.line}`);
        continue;
      }
      kept.push(fl);
    }
    if (kept.length === 0) return out;
    const flash: Key[] = [];
    const channels: [Key[], Key[], Key[]] = [[], [], []];
    // Before the first flash there is none: without this key the track would hold the flash's full value from frame 0.
    if (round(kept[0]!.t0) > 0) flash.push({ f: 0, v: 0, ease: hold() });
    for (const fl of kept) {
      const start = round(fl.t0);
      // The colour's alpha is how strong the flash is at its start.
      jump(flash, start, fl.color[3]);
      flash.push({ f: tidy(start + fl.t1 - fl.t0), v: 0, ease: copyEase(EASINGS.arrive!) });
      channels.forEach((keys, i) => jump(keys, start, fl.color[i]!));
    }
    out.set("flash", flash);
    out.set("flashR", channels[0]);
    out.set("flashG", channels[1]);
    out.set("flashB", channels[2]);
    return out;
  }

  private pieceTracks(): { camera: Tracks; finish: Tracks } {
    const built = new Map<string, Key[]>();
    for (const spec of PROPERTIES) {
      if (spec.scope === "element") continue;
      for (const [track, keys] of this.propertyTracks(spec)) built.set(track, keys);
    }
    for (const [track, keys] of this.flashTracks()) built.set(track, keys);
    const pick = (names: readonly string[]): Tracks => {
      const tracks: Tracks = {};
      for (const name of names) {
        const keys = built.get(name);
        if (keys !== undefined) tracks[name] = { keys };
      }
      return tracks;
    };
    return { camera: pick(CAMERA_TRACKS), finish: pick(FINISH_TRACKS) };
  }
}

/**
 * Compiles the text of a `.vs` file. Never throws.
 *
 * A file with a syntax error is not compiled further: the lines the parser
 * dropped would only come back as complaints about names and settings that are
 * in fact there. Its diagnostics are the parser's, as they are.
 */
export function compile(input: CompileInput): CompileResult {
  return compileParsed(parse(input.text, input.file), input);
}

/**
 * `compile` for a file that is already parsed: `parsed` is what `parse` gave
 * for the file's text. This is all of `compile` after the parse, so the result
 * depends on the tree, the parser's diagnostics, the file name, the sources
 * and the fonts, and on nothing else: the text is never seen here. A caller
 * that keeps the tree (the incremental pipeline) can therefore skip this step
 * whenever those are unchanged.
 */
export function compileParsed(parsed: { ast: File; diagnostics: Diagnostic[] }, input: Omit<CompileInput, "text">): CompileResult {
  if (parsed.diagnostics.some((d) => d.severity === "error")) return { timeline: null, diagnostics: parsed.diagnostics };
  const compiler = new Compiler(input, parsed.ast);
  const timeline = compiler.run();
  const diagnostics = [...parsed.diagnostics, ...compiler.diagnostics].sort((a, b) => a.line - b.line || a.col - b.col);
  return { timeline: diagnostics.some((d) => d.severity === "error") ? null : timeline, diagnostics };
}
