/**
 * The compiler: the text of a `.vs` file to a `Timeline`.
 *
 * The parser has already decided what was written, and the expansion
 * (expand/expand.ts) has worked out its calculations; this decides what it means.
 * Names are resolved, units are converted to output pixels, ratios, degrees and
 * frames, defaults are filled in, and every property that can change over time
 * becomes keys on a track. The result is plain data that `recipe.ts` can
 * evaluate at any frame with no further reference to the source.
 *
 * The compiler is one object, made up of classes that each add to the one
 * before and use nothing of those that come after:
 *
 *   scope.ts      what is declared, the diagnostics, the IDs, the sources
 *   values.ts     what a written value stands for, and what a property takes
 *   times.ts      the frame a time falls on; how time is handled is told there
 *   motion.ts     the steps of a property to keys, and keys to tracks
 *   elements.ts   elements to layers
 *   piece.ts      scenes, camera, finish, flashes and music
 *   this file     the order in which all of that happens, and the timeline
 *
 * `compile` never throws. A problem is a diagnostic; after one, the compiler
 * carries on with a stand-in value so that the rest of the file is still
 * checked, and takes care that the stand-in is not blamed for anything. One
 * statement reports at most one problem: the first found.
 *
 * Everything here is pure: no clock, no randomness, no file access. The files a
 * script names are described by the caller in `CompileInput.sources`.
 */
import { diagnostic, type Diagnostic } from "../diagnostics.js";
import { expand } from "../expand/expand.js";
import type { ExprNode, File, Value } from "../syntax/ast.js";
import { parse } from "../syntax/parser.js";
import type { RGBA, Timeline } from "../timeline/ir.js";
import { Piece } from "./piece.js";
import { FIRST, everyStatement, put, type CompileInput } from "./scope.js";
import { copyColor } from "./values.js";

export type { CompileInput, SourceMeta, SourceProblem } from "./scope.js";

/** The files and the fonts a script names, exactly as written, each once, in source order. */
export interface Refs {
  sources: string[];
  fonts: string[];
}

export interface CompileResult {
  /** `null` exactly when there is an error among the diagnostics. */
  timeline: Timeline | null;
  /** In source order. */
  diagnostics: Diagnostic[];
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
    else if (s.kind === "prop" && s.name === "font" && s.chain.start[0] !== undefined) {
      // Of a calculation, every text in it: which of them it comes to is not known here, and one font too many does no harm.
      const seen = new Set<string>();
      const look = (node: ExprNode): void => {
        if ("op" in node) {
          if (node.op === "call") node.args.forEach(look);
          else if (node.op !== "neg") [node.a, node.b].forEach(look);
        } else if (node.kind === "str") add(fonts, node.value);
        else if (node.kind === "expr") look(node.node);
        else if (node.kind === "ident" && !seen.has(node.name)) {
          seen.add(node.name);
          const v = lets.get(node.name);
          if (v !== undefined) look(v);
        }
      };
      look(s.chain.start[0]);
    }
  }
  return { sources, fonts };
}

class Compiler extends Piece {
  constructor(
    input: Omit<CompileInput, "text">,
    private readonly ast: File,
  ) {
    super(input);
  }

  run(): Timeline {
    const body = this.ast.body;
    this.registerIds(body);
    this.declare(body);
    this.readProject();
    this.readTempo();
    this.readLens();
    this.readSeed();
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
      version: 3,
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
  const found: Diagnostic[] = [];
  const ast = expand(parsed.ast, (code, span, message, extra) => found.push(diagnostic(code, input.file, span, message, extra)));
  const compiler = new Compiler(input, ast);
  const timeline = compiler.run();
  const diagnostics = [...parsed.diagnostics, ...found, ...compiler.diagnostics].sort((a, b) => a.line - b.line || a.col - b.col);
  return { timeline: diagnostics.some((d) => d.severity === "error") ? null : timeline, diagnostics };
}
