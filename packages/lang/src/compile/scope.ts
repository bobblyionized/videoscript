/**
 * What a script declares: its project line, its statement IDs, its lets,
 * palette colours, marks and images, and the files that the images stand for.
 *
 * The first of the classes that make up the compiler (compile.ts lists them).
 * It owns what all the others work with: the one list of diagnostics, the
 * tables of names, and the tables of sources and statements that end up in the
 * timeline. A let, a colour or a mark is only written down here; what its value
 * stands for is worked out in values.ts and times.ts.
 */
import { correction, diagnostic, type Diagnostic } from "../diagnostics.js";
import { isBlockHeader } from "../syntax/ast.js";
import type {
  ImageDeclStmt, LensStmt, LetStmt, MarkStmt, MusicStmt, PaletteEntry, ProjectStmt, Span, Stmt, TempoStmt, TopStmt,
} from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import type { FontBook } from "../fonts/types.js";
import type { RGBA, Source, StatementInfo } from "../timeline/ir.js";
import { suggest } from "./names.js";
import { isNetworkPath } from "./paths.js";
import { COLOR_NAMES, tidy } from "./units.js";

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

export interface CompileInput {
  /** The name diagnostics carry. */
  file: string;
  text: string;
  /** What is known about each file the script names. The key is the path as written; `null`, or no entry, means the file was not found. */
  sources: Record<string, SourceMeta | SourceProblem | null>;
  /**
   * The fonts that can be used, by the names a script gives them. A font file that a script names goes by its path as
   * written; one that is not in the book has an entry in `sources` that says why.
   */
  fonts: FontBook;
}

const MAX_SIDE = 16384;
/** FFmpeg takes no picture whose sides, each with 128 added, multiply to this or more. */
const MAX_AREA = 2 ** 28;
const MAX_FPS = 240;
/** The box a missing image is drawn in, when the script gives it no size. */
const PLACEHOLDER_SIDE = 400;
/** What stands in for a `project` line that is missing or incomplete, so the rest of the file can be checked. */
const STAND_IN = { width: 1080, height: 1920, fps: 30 };
export const FIRST: Span = { line: 1, col: 1, endLine: 1, endCol: 1 };

/** Names a `let`, a palette colour or a mark cannot take, with what each already means. */
const TAKEN: ReadonlyMap<string, string> = new Map<string, string>([
  ...Object.keys(COLOR_NAMES).map((name) => [name, "a built-in colour"] as const),
  ["none", "no paint"],
  ["end", "the end of a block"],
]);

interface LetRec {
  stmt: LetStmt;
  used: boolean;
}
export interface PaletteRec {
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
export interface MarkRec {
  stmt: MarkStmt;
  frame: number | undefined;
  state: "new" | "busy" | "done";
}

/** Sets `key` on a record as a property of its own, whatever the key is: `__proto__` is a legal name in a script. */
export function put<T>(record: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(record, key, { value, enumerable: true, writable: true, configurable: true });
}

/** Every statement of a file, parents before children, in source order. A loop, not recursion: nesting is as deep as the author likes. */
export function* everyStatement(body: readonly Stmt[]): Generator<Stmt> {
  const stack: { list: readonly Stmt[]; next: number }[] = [{ list: body, next: 0 }];
  while (stack.length > 0) {
    const top = stack[stack.length - 1]!;
    const stmt = top.list[top.next++];
    if (stmt === undefined) {
      stack.pop();
      continue;
    }
    yield stmt;
    if (isBlockHeader(stmt)) stack.push({ list: stmt.body, next: 0 });
  }
}

export class Declarations {
  readonly diagnostics: Diagnostic[] = [];

  protected name = "";
  protected width = STAND_IN.width;
  protected height = STAND_IN.height;
  protected fps = STAND_IN.fps;

  protected project: ProjectStmt | undefined;
  protected tempoStmt: TempoStmt | undefined;
  protected musicStmt: MusicStmt | undefined;
  protected lensStmt: LensStmt | undefined;

  /** The names of lets, palette colours and marks: they can stand in the same places, so they share one set of names. */
  private readonly names = new Map<string, { what: string; line: number }>();
  protected readonly lets = new Map<string, LetRec>();
  protected readonly palette = new Map<string, PaletteRec>();
  protected readonly marks = new Map<string, MarkRec>();
  protected readonly images = new Map<string, ImageRec>();
  /** Statement IDs, with the line each was first written on. */
  private readonly ids = new Map<string, number>();

  protected readonly sources: Record<string, Source> = {};
  protected readonly statements: Record<string, StatementInfo> = {};

  constructor(protected readonly input: Omit<CompileInput, "text">) {}

  // ---- reporting ----

  protected report(code: string, span: Span, message: string, extra?: { suggestion?: string; fix?: Diagnostic["fix"] }): void {
    this.diagnostics.push(diagnostic(code, this.input.file, span, message, extra));
  }

  /** Reports a word that names nothing, with the nearest candidate, and with a fix that puts it in when that is safe. */
  protected misspelt(code: string, span: Span, message: string, word: string, candidates: readonly string[]): void {
    this.report(code, span, message, correction(span, suggest(word, candidates)));
  }

  /**
   * The same for a colour or a mark, and never with a fix. These are the
   * author's own names, often close to each other on purpose, and a wrong one
   * that a tool put in would show as a wrong picture and nothing else.
   */
  protected unknownName(code: string, span: Span, message: string, word: string, candidates: readonly string[]): void {
    const found = suggest(word, candidates);
    this.report(code, span, message, found && { suggestion: found.suggestion });
  }

  /** Records where a statement is and which frames it affects, under a layer's ID or the ID written on the statement. */
  protected statement(key: string, stmt: Stmt, start: number, end: number): void {
    const from = Math.max(0, Math.floor(tidy(start)));
    put(this.statements, key, { file: this.input.file, line: stmt.span.line, start: from, end: Math.max(from, Math.ceil(tidy(end))) });
  }

  // ---- declarations ----

  protected registerIds(body: readonly Stmt[]): void {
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

  protected declare(body: readonly TopStmt[]): void {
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
  protected lookUp(path: string): SourceMeta | SourceProblem | null {
    const sources = this.input.sources;
    return sources != null && Object.hasOwn(sources, path) ? (sources[path] ?? null) : null;
  }

  /** Whether a path leads to another machine, which is reported here. No file and no font is taken from there. */
  protected elsewhere(path: string, span: Span): boolean {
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

  protected readProject(): void {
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

  protected warnUnused(): void {
    for (const [name, rec] of this.lets) if (!rec.used) this.report("W401", rec.stmt.nameSpan, `"${name}" is never used`);
    for (const [name, rec] of this.palette) if (!rec.used) this.report("W401", rec.entry.nameSpan, `"${name}" is never used`);
    for (const [name, rec] of this.images) if (!rec.used) this.report("W401", rec.stmt.nameSpan, `"${name}" is never used`);
  }
}
