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
 *   paints.ts     what something is painted with, still or changing
 *   effect-lines.ts  what is done to its picture, still or changing
 *   entries.ts    the lines that say how something comes and goes
 *   each.ts       what the letters, words or lines of a text do by themselves
 *   entrances.ts  when each of them comes and goes, and what that does to its layer
 *   lettering.ts  what is written of a text and of its marked words
 *   texts.ts      texts to the layers their letters are in
 *   layouts.ts    rows, stacks, grids and rings, what hugs its content, and `pin`
 *   drawings.ts   how lines are drawn
 *   elements.ts   elements to layers
 *   places.ts     where something is that is named, and what goes round it
 *   focus.ts      what the camera is focused on
 *   palettes.ts   what a scene makes of the palette
 *   crossings.ts  how one scene takes over from the one before it
 *   followers.ts  what goes to where something is that it names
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
import { checkExpectations } from "../check/expect.js";
import type { Diagnostic } from "../diagnostics.js";
import { expand, type Expanded } from "../expand/expand.js";
import { plainPath } from "../expand/include.js";
import type { ExprNode, File, Value } from "../syntax/ast.js";
import { parse } from "../syntax/parser.js";
import type { Timeline } from "../timeline/ir.js";
import { Findings } from "./findings.js";
import { Piece } from "./piece.js";
import { FIRST, everyStatement, put, type CompileInput } from "./scope.js";

export type { CompileInput, SourceMeta, SourceProblem } from "./scope.js";

/** The files and the fonts a script names, exactly as written, each once, in source order. */
export interface Refs {
  sources: string[];
  /** The SVG files. */
  drawings: string[];
  fonts: string[];
  /** The files it includes, which may name more of all of them. */
  includes: string[];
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
 * after syntax errors. A font given through a `let`, or to a part or a loop, is
 * followed to its string.
 */
export function collectRefs(ast: File): Refs {
  const sources: string[] = [];
  const drawings: string[] = [];
  const fonts: string[] = [];
  const includes: string[] = [];
  /** Everything a name is given anywhere: which of it a line comes to see is not known here, and one font too many does no harm. */
  const given = new Map<string, Value[]>();
  const give = (name: string | undefined, value: Value | undefined): void => {
    if (name !== undefined && value !== undefined) given.set(name, [...(given.get(name) ?? []), value]);
  };
  const defs = new Map(ast.body.flatMap((s) => (s.kind === "def" ? [[s.name, s] as const] : [])));
  for (const s of everyStatement(ast.body)) {
    if (s.kind === "let") give(s.name, s.value);
    else if (s.kind === "def") for (const p of s.params) give(p.name, p.default);
    else if (s.kind === "each") for (const item of s.items) s.names.forEach((name, i) => give(name, item[i]));
    // Which part a name stands for that is handed on is not known here either, so it may be any.
    else if (s.kind === "use") for (const def of defs.has(s.name) ? [defs.get(s.name)!] : defs.values()) s.args.forEach((a, i) => give(a.name ?? def.params[i]?.name, a.value));
  }
  const add = (list: string[], item: string): void => {
    if (!list.includes(item)) list.push(item);
  };
  for (const s of everyStatement(ast.body)) {
    if (s.kind === "music" || s.kind === "imageDecl") add(sources, s.path.value);
    else if (s.kind === "svgDecl") add(drawings, s.path.value);
    else if (s.kind === "include") add(includes, s.path.value);
    else if (s.kind === "prop" && s.name === "font" && s.chain.start[0] !== undefined) {
      // Of a choice, everything that may be chosen. A text that is put together is only known when it is worked out.
      const seen = new Set<string>();
      const look = (node: ExprNode): void => {
        if ("op" in node) {
          if (node.op === "call") node.args.forEach(look);
        } else if (node.kind === "str") add(fonts, node.value);
        else if (node.kind === "expr") look(node.node);
        else if (node.kind === "ident" && !seen.has(node.name)) {
          seen.add(node.name);
          given.get(node.name)?.forEach(look);
        }
      };
      look(s.chain.start[0]);
    }
  }
  return { sources, drawings, fonts, includes };
}

class Compiler extends Piece {
  constructor(
    input: Omit<CompileInput, "text">,
    findings: Findings,
    private readonly ast: File,
  ) {
    super(input, findings, ast.copies ?? {});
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
    this.readPalettes();
    this.walk(body);
    this.readBesides();
    this.readEntrances();
    this.handOn();
    this.readNames();
    this.readMasks();
    this.readFixed();
    this.readFeet();
    this.readEchoes();
    // From here on nothing is about one line of one copy any more.
    this.findings.back(null);
    this.readMusic();
    const { camera, finish, focus } = this.pieceTracks();
    if (this.scenes.length === 0) {
      this.report("W404", this.project?.span ?? FIRST, 'the piece has no scenes, so it has no length: add one, such as "scene one for 2s:"');
    }
    this.warnUnused();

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
      palette: this.colors(),
      sources: this.sources,
      layers: [...this.globalBackdrops, ...this.layers],
      glyphs: this.glyphs,
      camera: { lens: this.lens, tracks: camera, ...(focus.length === 0 ? {} : { focus }) },
      finish,
      audio: this.audio,
      marks,
      scenes: this.scenes.map((s) => s.info),
      statements: this.statements,
    };
  }

  /** Compares the finished piece with what the script expects of it. */
  check(timeline: Timeline): void {
    checkExpectations(timeline, this.expected, this.facts, this.findings.report, (line, copy) => this.findings.back(line, copy));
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
  const includes = eachInclude(input.includes, (text, path): ParsedFile => parse(text, path, true));
  return compileParsed(parse(input.text, input.file), input, includes);
}

/** Something of each file in `includes`, by one spelling of its path: a file that is written in two ways is one file. */
export function eachInclude<T>(includes: CompileInput["includes"], of: (text: string, path: string) => T): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [written, text] of Object.entries(includes ?? {})) {
    const path = plainPath(written);
    if (!Object.hasOwn(out, path)) put(out, path, of(text, path));
  }
  return out;
}

/** What `parse` gives for a file. */
export interface ParsedFile {
  ast: File;
  diagnostics: Diagnostic[];
}

/**
 * `compile` for a file that is already parsed: `parsed` is what `parse` gave
 * for the file's text, and `includes` what it gave for the files it includes.
 * This is all of `compile` after the parse, so the result depends on the trees,
 * the parser's diagnostics, the file name, the sources and the fonts, and on
 * nothing else: the text is never seen here. A caller that keeps the trees (the
 * incremental pipeline) can therefore skip this step whenever those are
 * unchanged.
 */
export function compileParsed(parsed: ParsedFile, input: Omit<CompileInput, "text">, includes: Readonly<Record<string, ParsedFile>> = {}): CompileResult {
  return compileExpanded(expandParsed(parsed, input.file, includes), input);
}

/** The first half of `compileParsed`: everything that does not depend on the sources and the fonts. */
export function expandParsed(parsed: ParsedFile, file: string, includes: Readonly<Record<string, ParsedFile>> = {}): Expanded {
  const before = [parsed, ...Object.values(includes)].flatMap((p) => p.diagnostics);
  if (before.some((d) => d.severity === "error")) return { ast: parsed.ast, diagnostics: before, stopped: true };
  const trees: Record<string, File> = {};
  for (const [path, { ast }] of Object.entries(includes)) put(trees, path, ast);
  const expanded = expand(parsed.ast, trees, file);
  return before.length === 0 ? expanded : { ...expanded, diagnostics: [...before, ...expanded.diagnostics] };
}

/** The second half: a tree with nothing left in it to work out, to a timeline. */
export function compileExpanded(expanded: Expanded, input: Omit<CompileInput, "text">): CompileResult {
  const { ast, stopped } = expanded;
  let timeline: Timeline | null = null;
  let diagnostics = expanded.diagnostics;
  if (!stopped) {
    const findings = new Findings(input.file);
    const compiler = new Compiler(input, findings, ast);
    timeline = compiler.run();
    const isError = ({ severity }: Diagnostic): boolean => severity === "error";
    if (!diagnostics.some(isError) && !findings.list().some(isError)) compiler.check(timeline);
    diagnostics = [...diagnostics, ...findings.list(ast.copies)];
  }
  // Those of the main file first, then those of each file it includes.
  const files = [...new Set([input.file, ...diagnostics.map((d) => d.file)])];
  const sorted = [...diagnostics].sort((a, b) => files.indexOf(a.file) - files.indexOf(b.file) || a.line - b.line || a.col - b.col);
  return { timeline: sorted.some((d) => d.severity === "error") ? null : timeline, diagnostics: sorted };
}
