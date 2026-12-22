/**
 * What the tools do. This module brings the language, the fonts, the server and
 * the browser's driver with it, so `server.ts` loads it when the first tool is
 * called, and not when the server starts.
 *
 * An answer is a few lines and at most one picture. Whatever keeps a tool from
 * doing what it was asked is an answer too, with `isError`, in words that say
 * what to do instead.
 */
import { readFile, realpath, stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import { ENGINE_VERSION } from "@videoscript/engine/version";
import {
  boardPanels, changedFrames, evenFrames, explainAt, explainCode, explainElement, movedScenes, tellingFrames, unknownElement,
  type Diagnostic, type Timeline,
} from "@videoscript/lang";
import {
  Session, TOOL_CODES, TimeProblem, VsError, boardProject, editorOf, frameAt, openEditor, renderProject, shownTime, unless, writeText,
  type OpenEditor, type Picture,
} from "@videoscript/media";
import { applyEdits, type Edit, type Refusal } from "./apply.js";
import { Pieces, Unfit, besideScript, scriptAt } from "./pieces.js";
import type { Answer, Call, Tool } from "./protocol.js";
import { TOOLS } from "./tools.js";
import { MOST_LINES, boardInWords, changesInWords, counted, lengthInWords, limited, linesMoved, listed, problemsInWords } from "./words.js";

export { prepareProgram } from "@videoscript/media";

/** So many frames are on a picture when nobody has said how many. */
const FRAMES = 12;
const MOST_FRAMES = 36;

const say = (lines: readonly string[], picture?: Picture | null): Answer => ({
  content: [
    { type: "text", text: lines.join("\n") },
    ...(picture ? [{ type: "image" as const, data: picture.picture.toString("base64"), mimeType: picture.type }] : []),
  ],
});
const wrong = (lines: readonly string[]): Answer => ({ ...say(lines), isError: true });

const quoted = (names: readonly string[]): string => listed(names.map((name) => `"${name}"`));
const isError = (d: Diagnostic): boolean => d.severity === "error";

/** How many problems there are: `2 errors and 1 warning`. */
function sum(problems: readonly Diagnostic[]): string {
  const errors = problems.filter(isError).length;
  const others = problems.length - errors;
  return listed([...(errors > 0 ? [counted(errors, "error")] : []), ...(others > 0 ? [counted(others, "warning")] : [])]);
}

/** What a tool was called with. A model may leave out what it need not say, or say null; anything else has to be what the tool's list says it is. */
class Args {
  constructor(private readonly tool: Tool, private readonly given: Record<string, unknown>) {
    const known = Object.keys(tool.inputSchema.properties);
    // Some of the tools take "detail", and whoever gives it to another one means no harm.
    const strange = Object.keys(given).filter((name) => !known.includes(name) && name !== "detail");
    if (strange.length > 0) throw new Unfit(`${tool.name} does not take ${quoted(strange)}: it takes ${listed(known)}`);
  }

  has(name: string): boolean {
    return this.given[name] !== undefined && this.given[name] !== null;
  }

  text(name: string): string | undefined {
    if (!this.has(name)) return undefined;
    const value = this.given[name];
    // A time without its unit comes as a number. Whoever reads it says what is missing.
    if (typeof value === "number") return String(value);
    if (typeof value !== "string" || value.trim() === "") throw new Unfit(`"${name}" has to be a text with something in it`);
    return value;
  }

  need(name: string): string {
    const value = this.text(name);
    if (value === undefined) throw new Unfit(`${this.tool.name} needs "${name}"`);
    return value;
  }

  flag(name: string): boolean | undefined {
    if (!this.has(name)) return undefined;
    const value = this.given[name];
    if (typeof value !== "boolean") throw new Unfit(`"${name}" is true or false`);
    return value;
  }

  count(name: string, most: number): number | undefined {
    if (!this.has(name)) return undefined;
    const value = Number(this.given[name]);
    if (!Number.isInteger(value) || value < 1 || value > most) throw new Unfit(`"${name}" is a whole number from 1 to ${most}`);
    return value;
  }

  /** A list, also when it comes as one thing or as JSON in a text. */
  list(name: string): unknown[] {
    let value = this.given[name];
    if (typeof value === "string" && value.trimStart().startsWith("[")) {
      try {
        value = JSON.parse(value);
      } catch {
        throw new Unfit(`"${name}" has to be a list`);
      }
    }
    return value === undefined || value === null ? [] : Array.isArray(value) ? value : [value];
  }

  /** Whether everything is wanted, and not only what is needed most often. */
  get all(): boolean {
    const detail = this.text("detail");
    if (detail !== undefined && detail !== "short" && detail !== "full") throw new Unfit('"detail" is "short" or "full"');
    return detail === "full";
  }
}

const OPS = ["replace", "insert_after", "delete"] as const;

function editsOf(args: Args): Edit[] {
  const edits = args.list("edits");
  if (edits.length === 0) throw new Unfit('"edits" has no edit in it');
  return edits.map((edit, i) => {
    const { op, at, expect, text } = (typeof edit === "object" && edit !== null ? edit : {}) as Record<string, unknown>;
    if (!OPS.includes(op as Edit["op"])) throw new Unfit(`edits[${i}]: "op" is ${listed(OPS.map((o) => `"${o}"`)).replace(" and ", " or ")}`);
    if (typeof at !== "string" && typeof at !== "number") throw new Unfit(`edits[${i}]: "at" is the #id of a statement or the number of its line`);
    if (typeof expect !== "string") throw new Unfit(`edits[${i}]: "expect" is the first line of the statement as it is now`);
    if (text !== undefined && text !== null && typeof text !== "string") throw new Unfit(`edits[${i}]: "text" is a text`);
    return { op: op as Edit["op"], at: String(at), expect, ...(typeof text === "string" ? { text } : {}) };
  });
}

/** Why an edit does not fit, with what stands around the place now, so that the next try can. */
function refusalInWords({ edit, line, found, why }: Refusal, name: string, text: string): string[] {
  const lines = text.split(/\r?\n/);
  const around = line < 1 ? [] : [line - 2, line - 1, line, line + 1, line + 2].filter((n) => n >= 1 && n <= lines.length && (n === line || lines[n - 1]!.trim() !== ""));
  return [
    `nothing was changed. edits[${edit}]${line < 1 ? "" : `, line ${line}`}: ${why}`,
    ...(line < 1 || found === "" ? [] : [`${name} has there now:`, ...around.map((n) => `  ${n} | ${lines[n - 1]!.slice(0, 160)}`)]),
  ];
}

/** Has one thing done after the other. */
class Turns {
  private tail: Promise<unknown> = Promise.resolve();
  take<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
    const turn = this.tail.then(() => {
      signal.throwIfAborted();
      return work();
    });
    this.tail = turn.catch(() => undefined);
    return unless(signal, turn);
  }
}

export class Work {
  private readonly pieces: Pieces;
  /** Two renders at once would each take twice as long. */
  private readonly renders = new Turns();
  private readonly openings = new Turns();
  /** The editors that this server has opened, by the real paths of their scripts. */
  private readonly editors = new Map<string, OpenEditor>();
  private readonly doing: Readonly<Record<string, (args: Args, call: Call) => Promise<Answer>>> = {
    vs_check: (args, call) => this.check(args, call),
    vs_apply: (args, call) => this.apply(args, call),
    vs_sheet: (args, call) => this.sheet(args, call),
    vs_board: (args, call) => this.board(args, call),
    vs_explain: (args, call) => this.explain(args, call),
    vs_render: (args, call) => this.render(args, call),
    vs_editor: (args, call) => this.editor(args, call),
  };

  /** `data` is the data directory with the toolchain; `home` the project folder, which paths are taken from. */
  constructor({ data, home }: { data: string | undefined; home: string }) {
    this.pieces = new Pieces(data, home);
  }

  async run(name: string, given: Record<string, unknown>, call: Call): Promise<Answer> {
    try {
      return await this.doing[name]!(new Args(TOOLS.find((tool) => tool.name === name)!, given), call);
    } catch (error) {
      // What the caller can do something about says so itself. The rest is a fault in here, and is passed on as one.
      if (error instanceof Unfit || error instanceof VsError || error instanceof TimeProblem) return wrong([error.message]);
      throw error;
    }
  }

  /** Ends everything that is open. */
  async close(): Promise<void> {
    await Promise.all([this.pieces.close(), ...[...this.editors.values()].map((editor) => editor.close())]);
  }

  /** What a script compiles to. */
  private good(session: Session): Timeline {
    const { timeline, diagnostics } = session.state();
    if (timeline === null || diagnostics.some(isError)) {
      const name = basename(session.entry);
      throw new Unfit([`${name} has to compile first: it has ${sum(diagnostics.filter(isError))}`, ...problemsInWords(diagnostics.filter(isError), { name, text: session.text() }, false)].join("\n"));
    }
    return timeline;
  }

  /** The same, of a piece that has something to look at. */
  private seen(session: Session): Timeline {
    const timeline = this.good(session);
    if (!(timeline.duration > 0)) throw new Unfit(`${basename(session.entry)} has no scenes yet, so there is nothing to see`);
    return timeline;
  }

  private check(args: Args, { signal }: Call): Promise<Answer> {
    const all = args.all;
    return this.pieces.use(args.need("file"), signal, async ({ session }) => {
      const { timeline, diagnostics } = session.state();
      const name = basename(session.entry);
      const head = timeline === null || diagnostics.some(isError)
        ? `${name} does not compile: ${sum(diagnostics)}`
        : `${name}: ${diagnostics.length === 0 ? "no problems" : sum(diagnostics)}. ${lengthInWords(timeline)}`;
      return say([head, ...problemsInWords(diagnostics, { name, text: session.text() }, all)]);
    });
  }

  private apply(args: Args, { signal }: Call): Promise<Answer> {
    const edits = editsOf(args);
    const all = args.all;
    const pictures = args.flag("pictures") ?? true;
    return this.pieces.use(args.need("file"), signal, async ({ session, stills }) => {
      const name = basename(session.entry);
      const text = session.text();
      const was = session.state();
      const edited = applyEdits(text, edits);
      if ("refused" in edited) return wrong(refusalInWords(edited.refused, name, text));
      if (edited.text === text) return say([`${name} says this already: nothing was changed`]);

      const attempt = await session.attempt(edited.text);
      const { timeline, diagnostics } = attempt.state;
      if (timeline === null || diagnostics.some(isError)) {
        const errors = diagnostics.filter(isError);
        const before = was.diagnostics.filter(isError).length;
        return wrong([
          `nothing was saved: with ${edits.length === 1 ? "this edit" : "these edits"} ${name} has ${sum(errors)}${before > 0 ? ` (it had ${before} before)` : ""}`,
          ...problemsInWords(errors, { name, text: edited.text }, all),
        ]);
      }
      // Nobody may lose what they have written: only the text that the edits were made to is replaced.
      if (!(await writeText(session.entry, name, edited.text, text))) return wrong([`nothing was saved: somebody else has just changed ${name}. Look at it again, and then apply what still fits`]);
      attempt.keep();

      const known = new Set(was.diagnostics.map((d) => `${d.code} ${d.message}`));
      const fresh = all ? diagnostics : diagnostics.filter((d) => !known.has(`${d.code} ${d.message}`));
      const runs = was.timeline === null ? [{ from: 0, to: timeline.duration }] : changedFrames(was.timeline, timeline);
      const lines = [
        `saved ${name}`,
        ...changesInWords(timeline, runs, was.timeline === null ? [] : movedScenes(was.timeline, timeline), all),
        linesMoved(edited.moved) ?? "",
        ...(fresh.length === 0 ? [] : [`${sum(fresh)}${all ? "" : ` that ${fresh.length === 1 ? "was" : "were"} not there before`}:`, ...problemsInWords(fresh, { name, text: edited.text }, all)]),
      ].filter((line) => line !== "");

      const frames = pictures ? tellingFrames(timeline, runs, FRAMES) : [];
      if (frames.length === 0) return say(lines);
      try {
        return say(lines, await stills.sheet(timeline, frames, { signal }));
      } catch (error) {
        // The edit is done, whatever has become of the picture.
        signal.throwIfAborted();
        return say([...lines, `there is no picture of it: ${error instanceof Error ? error.message : String(error)}`]);
      }
    });
  }

  private sheet(args: Args, { signal }: Call): Promise<Answer> {
    const at = args.list("at").map(String);
    const [from, to, count] = [args.text("from"), args.text("to"), args.count("count", MOST_FRAMES)];
    if (at.length > 0 && (from ?? to ?? count) !== undefined) throw new Unfit('"at" shows just those times: leave out "from", "to" and "count", or "at"');
    if (at.length > MOST_FRAMES) throw new Unfit(`"at" has ${at.length} times, and there is room for ${MOST_FRAMES}`);
    return this.pieces.use(args.need("file"), signal, async ({ session, stills }) => {
      const timeline = this.seen(session);
      const last = timeline.duration - 1;
      /** The frame of a time that is on the piece. Its very end is where nothing comes after its last frame. */
      const frame = (written: string, end: boolean): number => {
        const found = frameAt(timeline, written);
        if (found >= 0 && found <= (end ? last + 1 : last)) return found;
        if (found === last + 1) return last;
        throw new Unfit(`"${written}" is frame ${found}, and the piece has the frames 0 to ${last}`);
      };
      let frames: number[];
      if (at.length > 0) frames = at.map((written) => frame(written, false));
      else if (from === undefined && to === undefined) frames = tellingFrames(timeline, [{ from: 0, to: timeline.duration }], count ?? FRAMES);
      else {
        const [first, end] = [from === undefined ? 0 : frame(from, false), to === undefined ? timeline.duration : frame(to, true)];
        if (end <= first) throw new Unfit(`there is nothing between frame ${first} and frame ${end}: "to" has to be later than "from"`);
        frames = evenFrames(first, end, count ?? FRAMES);
      }
      return say([`${basename(session.entry)}, ${counted(frames.length, "frame")}: ${frames.map((f) => `${f}f (${shownTime(timeline, f)})`).join(", ")}`], await stills.sheet(timeline, frames, { signal }));
    });
  }

  private board(args: Args, { signal }: Call): Promise<Answer> {
    const all = args.all;
    return this.pieces.use(args.need("file"), signal, async ({ session, stills }) => {
      const timeline = this.seen(session);
      const paths = await boardProject(session, { stills, signal });
      const words = boardInWords(boardPanels(timeline), all);
      const sheets = [paths.length === 1 ? "The sheet:" : `The ${paths.length} sheets, of which the first is shown:`, ...paths];
      return say([...(all ? words : limited(words, MOST_LINES - sheets.length, 'detail "full" has them')), ...sheets], { picture: await readFile(paths[0]!), type: "image/png" });
    });
  }

  private async explain(args: Args, { signal }: Call): Promise<Answer> {
    const [code, at, id, all] = [args.text("code"), args.text("at"), args.text("id"), args.all];
    if (code !== undefined) {
      const words = explainCode(code) ?? TOOL_CODES.get(code.trim().toUpperCase());
      if (words === undefined) throw new Unfit(`there is no code "${code}": a problem begins with its code, as E209`);
      return say([words]);
    }
    if (at === undefined && id === undefined) throw new Unfit('say what to explain: a time as "at", an element as "id", or a "code"');
    return this.pieces.use(args.need("file"), signal, async ({ session }) => {
      const timeline = this.good(session);
      const frame = at === undefined ? null : frameAt(timeline, at);
      const text = id === undefined ? explainAt(timeline, frame!) : explainElement(timeline, id, frame);
      if (text === null) throw new Unfit(unknownElement(timeline, id!));
      const lines = text.trimEnd().split("\n");
      if (all || lines.length <= MOST_LINES) return say(lines);
      // First what there is, and only then what is to be said of each.
      const heads = lines.filter((line) => !line.startsWith("    "));
      const help = `detail "full" has them all${id === undefined ? ', and "id" those of one element' : ""}`;
      return say(heads.length < MOST_LINES ? [...heads, `the values are left out: ${help}`] : limited(heads, MOST_LINES, help));
    });
  }

  private async render(args: Args, { signal, progress }: Call): Promise<Answer> {
    const file = args.need("file");
    const [from, to, draft, out] = [args.text("from"), args.text("to"), args.flag("draft") ?? false, args.text("out")];
    const toolchain = this.pieces.toolchain();
    const entry = await scriptAt(file, this.pieces.home);
    if (out !== undefined && extname(out).toLowerCase() !== ".mp4") throw new Unfit(`"out" is the path of an .mp4, not "${out}"`);
    const target = out === undefined ? undefined : await besideScript(entry, out, this.pieces.home);
    return this.renders.take(signal, async () => {
      // A session of its own: the script may be changed while this goes on.
      const session = await Session.open(entry, toolchain, { engine: ENGINE_VERSION });
      const timeline = this.seen(session);
      const began = performance.now();
      let [gpu, instead] = ["", ""];
      const result = await renderProject(session, {
        out: target, draft, signal,
        from: from === undefined ? undefined : frameAt(timeline, from),
        to: to === undefined ? undefined : frameAt(timeline, to),
        onProgress: (step) => {
          if (step.phase === "drawing") gpu = step.renderer;
          else if (step.phase === "drawn") progress(step.frames, step.of, `drawn ${step.frames} of ${counted(step.of, "frame")}`);
          else if (step.phase === "fallback") instead = step.reason;
        },
      });
      const { size } = await stat(result.output);
      const took = `${Number(((performance.now() - began) / 1000).toFixed(1))}s`;
      const parts = result.rendered + result.reused;
      const warnings = session.state().diagnostics.length;
      return say([
        result.output,
        `${Number(result.seconds.toFixed(2))}s (${counted(result.frames, "frame")}), ${result.width}x${result.height} at ${timeline.fps} fps, ${(size / 1e6).toFixed(1)} MB`,
        result.rendered === 0 ? `nothing had to be drawn: it was all there from before (${took})` : `drew ${result.rendered} of ${counted(parts, "part")} in ${took}${gpu === "" ? "" : ` on ${gpu}`}${result.reused > 0 ? "; the others were there from before" : ""}`,
        ...(instead === "" ? [] : [`FFmpeg encoded it in place of the browser: ${instead}`]),
        ...(warnings === 0 ? [] : [`${counted(warnings, "warning")}: vs_check has ${warnings === 1 ? "it" : "them"}`]),
      ]);
    });
  }

  private editor(args: Args, { signal }: Call): Promise<Answer> {
    const file = args.need("file");
    const toolchain = this.pieces.toolchain();
    return this.openings.take(signal, async () => {
      const entry = await scriptAt(file, this.pieces.home);
      const name = basename(entry);
      const key = await realpath(entry);
      // One that somebody has opened with "vs serve", or another conversation, does as well as one of ours.
      const open = this.editors.get(key)?.url ?? (await editorOf(entry));
      if (open !== null) return say([open, `the editor is open there already, and shows ${name} as it is saved`]);
      const editor = await openEditor(entry, toolchain);
      this.editors.set(key, editor);
      return say([editor.url, `the editor shows ${name} there, and every change as it is saved, for as long as this conversation is open. Give the user the address as a link`]);
    });
  }
}
