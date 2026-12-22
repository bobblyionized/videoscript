/**
 * How things come and go: from the lines `in …` and `out …` of an element, of a
 * text and of its letters, to when each unit has its turn, what the move puts
 * on its layer, and which layers lie over it meanwhile.
 *
 * Built on each.ts, as one of the classes that make up the compiler (compile.ts
 * lists them). What a single move does to a single unit is in moves.ts, and
 * what is laid over it in overs.ts.
 *
 * An entrance is as long as from the start of the element to the end of its
 * last unit, and an exit as from the start of its first unit to the end of the
 * element. When the two have no room one after the other, all of it is made
 * shorter alike, with the time between the units, and that is said.
 */
import { Random } from "../expand/random.js";
import type { DecodeStmt, ElementStmt, MoveStmt, Stmt, TypeStmt, UnitKind } from "../syntax/ast.js";
import { valueWords, written } from "../fmt.js";
import type { Layer, MoveInfo, Tracks } from "../timeline/ir.js";
import type { Box } from "../timeline/path.js";
import { restValue } from "../timeline/tracks.js";
import { Each, type OwnEntries, type OwnLine, type Turn } from "./each.js";
import { secondOf, type Decoding, type Entry, type Typing } from "./entries.js";
import { lineOf } from "./findings.js";
import { fullId } from "./ids.js";
import { LayerTree } from "./measure.js";
import { MOVES, fitEnds, joined, type MoveInput } from "./moves.js";
import { blockOver, outlineOver } from "./overs.js";
import { LAYOUT_KINDS } from "./properties.js";
import { EPS, SLACK, round, type Block } from "./times.js";
import { moveWords, othersWords } from "./told.js";
import { tidy } from "./units.js";

export const WAYS = ["in", "out"] as const;
export type Way = (typeof WAYS)[number];

/** One move of one unit: from when until when it is on, in frames of the piece. */
export interface Pass {
  entry: Entry;
  from: number;
  to: number;
  /** Others by the same line come after it, or have gone before it (see `MoveInput.passing`). */
  passing?: true;
}
export type Passes = Partial<Record<Way, Pass>>;

/** What is written under one element of how it comes and goes. */
export interface Ways {
  in?: Entry;
  out?: Entry;
  type?: Typing;
  decode?: Decoding;
  /** The first line of each kind, also when something was wrong with it. */
  lines: Map<string, MoveStmt | TypeStmt | DecodeStmt>;
}

/** Something that has a turn of its own: a unit of a text, or a marked word. */
export interface Mover {
  lines: readonly OwnLine[];
  turn: Turn;
  /** The time it is there for. */
  block: Block;
  /** Which of the marked words it is; null for what is none. */
  marked: number | null;
  key: string;
}

/** What says when units have their turns, besides their own lines. */
export interface Plan {
  /** The ID of the element. */
  id: string;
  /** What comes and goes unit by unit, by a line of the whole text. */
  each: Partial<Record<Way, Entry>>;
  /** What the element does as a whole. */
  whole: Passes;
  /** The lines under `em`, which stand in for those of the text. */
  marks: readonly OwnLine[];
  by: UnitKind;
  /** How many units there are, and how many marked words. */
  count: number;
  marked: number;
  /** When letters that are looked for have been found: the entrance is not over before. */
  until?: readonly number[];
}

/** What a move has to know of what it is about. */
export interface Body {
  layer: Layer;
  /** The layers that it is drawn in: itself, or those in it. */
  leaves: readonly Layer[];
  /** From its own point. */
  box: Box;
  type: MoveInput["type"];
  index: number;
  count: number;
  far: number;
}

/** What has no outline that could draw itself. */
const NO_OUTLINE: ReadonlySet<string> = new Set(["group", ...LAYOUT_KINDS, "panel", "pixels", "image"]);
/** What is only lines: a fill of them would not be seen. */
const isLines = ({ shape }: Layer): boolean => shape?.kind === "line" || shape?.kind === "burst";

export class Entrances extends Each {
  /** The layers so far, each by its ID and with what is in it, and how large they are. What lies over another for a while is not in it: nothing makes room for that. */
  protected readonly tree = new LayerTree(this.sources);
  /** What is still to be said of a pass: what it does is known when it is done. */
  private readonly untold = new Map<Pass, MoveInfo>();
  /** What the moves have put on a layer so far. */
  private readonly moved = new WeakMap<Layer, Record<Way, Tracks>>();

  /** Reads one of the lines that say how an element comes and goes into `ways`. */
  protected comes(s: MoveStmt | TypeStmt | DecodeStmt, element: ElementStmt["element"], block: Block, ways: Ways): void {
    this.findings.at(s.span, s.copy);
    const kind = s.kind === "move" ? s.way : "letters";
    const first = ways.lines.get(kind);
    if (first !== undefined) {
      this.report("E305", s.span, s.kind === "move" && first.kind === "move" ? secondOf(s, first)
        : `the letters of this text come by "${first.kind}" already, on ${lineOf(first.span, s.span)}: a text is typed or decoded, and once`);
      return;
    }
    ways.lines.set(kind, s);
    if (s.kind !== "move") {
      if (element !== "text") this.report("E212", s.span, `"${s.kind}" is for the letters of a text, and this is ${element === "image" || element === "ellipse" ? "an" : "a"} ${element}`);
      else if (s.kind === "type") ways.type = this.typing(s, block);
      else ways.decode = this.decoding(s, block);
      return;
    }
    const isText = element === "text";
    const units = isText && (s.by !== undefined || s.name.name === "scatter");
    if (!isText && s.by !== undefined) {
      this.report("E212", s.bySpan!, `only a text has letters, words and lines: leave out "by ${s.by}"`);
      return;
    }
    if (s.stagger !== undefined && !units) {
      this.report("E110", s.stagger.span, isText
        ? `say what comes one after the other, as in: ${s.way} ${s.name.name} by letter stagger 2f`
        : 'only the letters, words and lines of a text come one after the other here; for several elements there is a loop, as in "repeat 5 stagger 2f:"');
      return;
    }
    if (s.name.name === "draw" && NO_OUTLINE.has(element)) {
      const isPicture = element === "image" || element === "pixels";
      this.report("E212", s.name.span, `"draw" draws an outline, and ${element === "image" ? "an image" : element === "pixels" ? "a picture in rows" : `a ${element}`} has none${isPicture ? "" : ": write it under what is in it"}`);
      return;
    }
    ways[s.way] = this.entry(s, block, units && s.stagger !== undefined);
  }

  /** Has an outline drawn by one line only: the move that draws it goes when a `trim` says how much of it there is. */
  protected drawnOnce(trim: Stmt | undefined, ways: Ways): void {
    if (trim === undefined) return;
    for (const way of WAYS) {
      const entry = ways[way];
      if (entry?.name !== "draw") continue;
      this.findings.at(entry.stmt.span, entry.stmt.copy);
      this.report("E305", entry.stmt.span, `"${way} draw" says how much of the outline is drawn, and so does "trim" on ${lineOf(trim.span, entry.stmt.span)}: keep one of them`);
      ways[way] = undefined;
    }
  }

  /** The move of something as a whole. */
  protected passOf(entry: Entry | undefined, block: Block): Pass | undefined {
    if (entry === undefined) return undefined;
    const from = entry.at ?? (entry.stmt.way === "in" ? block.t0 : block.t1 - entry.length);
    return { entry, from, to: from + entry.length };
  }

  /**
   * When each of `movers` comes and goes, and from when on it is there: its block, which begins earlier when the entrance had
   * to be made shorter by `scale`. The passes of the whole are made to fit with them.
   */
  protected turns(movers: readonly Mover[], plan: Plan, block: Block): { turns: { block: Block; passes: Passes }[]; scale: number } {
    const turns = movers.map((m) => ({ block: m.block, passes: {} as Passes }));
    const own = movers.map((m): OwnEntries => {
      const entries: OwnEntries = {};
      if (m.lines.some((s) => s.kind === "move")) this.movesOf(m.lines, m.turn, { ...m.block, last: { ...m.block.last } }, m.key, entries);
      return entries;
    });
    for (const way of WAYS) this.wayOf(way, movers, own, plan, turns.map(({ passes }) => passes));
    if (!block.sound) return { turns, scale: 1 };

    const passes = (way: Way): Pass[] => [...turns.map((t) => t.passes[way]), plan.whole[way]].filter((p) => p !== undefined);
    const [ins, outs] = [passes("in"), passes("out")];
    this.endInTime(outs, block);
    // Whoever has not come yet cannot leave.
    const there = [...ins.map(({ to }) => to), ...(plan.until ?? []), ...(outs.length > 0 ? turns.map((t) => t.block.t0) : [])];
    const [into, out] = [there.reduce((a, b) => Math.max(a, b), block.t0) - block.t0, block.t1 - outs.reduce((a, { from }) => Math.min(a, from), block.t1)];
    const length = block.t1 - block.t0;
    const scale = fitEnds(into, out, length);
    if (scale < 1) {
      if (into + out - length >= SLACK) this.tooLong(ins[0], outs[0], into, out, block);
      const [early, late] = [(t: number): number => block.t0 + (t - block.t0) * scale, (t: number): number => block.t1 - (block.t1 - t) * scale];
      for (const p of ins) [p.from, p.to] = [early(p.from), early(p.to)];
      for (const p of outs) [p.from, p.to] = [late(p.from), late(p.to)];
      for (const t of turns) t.block = { ...t.block, t0: early(t.block.t0), start: round(early(t.block.t0)) };
    }
    for (const way of WAYS) markPassing(way, turns.map((t) => t.passes[way]));
    for (const way of WAYS) this.announce(way, movers, own, plan, turns.map((t) => t.passes[way]));
    for (const way of WAYS) {
      const [stmt, all] = [(plan.each[way] ?? plan.whole[way]?.entry)?.stmt, passes(way)];
      if (stmt?.id === undefined || all.length === 0) continue;
      this.statement(fullId(stmt.copy, stmt.id), stmt, all.reduce((a, { from }) => Math.min(a, from), Infinity), all.reduce((a, { to }) => Math.max(a, to), 0), "text");
    }
    return { turns, scale };
  }

  /** Notes a way in which an element comes, goes or changes. */
  protected told(id: string, move: MoveInfo): void {
    const info = Object.hasOwn(this.statements, id) ? this.statements[id] : undefined;
    if (info !== undefined) (info.moves ??= []).push(move);
  }

  /** Notes for the element how it comes, or goes: once for every line that says so, with the first of the units that it is for. */
  private announce(way: Way, movers: readonly Mover[], own: readonly OwnEntries[], { id, whole, marks }: Plan, passes: readonly (Pass | undefined)[]): void {
    const note = (first: Pass, all: readonly Pass[], more: Partial<MoveInfo>, isMarked: boolean): void => {
      const { stmt: { by }, name, args } = first.entry;
      const line = written({ kind: "move", way, name: { kind: "ident", name, span: first.entry.stmt.span }, args, ...(by !== undefined && { by }), span: first.entry.stmt.span }, "text");
      const [start, end] = [all.reduce((a, { from }) => Math.min(a, from), Infinity), all.reduce((a, { to }) => Math.max(a, to), 0)];
      const move: MoveInfo = { line: isMarked ? `em: ${line}` : line, start: tidy(start), end: tidy(end), way, does: "", ...more };
      this.untold.set(first, move);
      this.told(id, move);
    };
    if (whole[way] !== undefined) note(whole[way], [whole[way]], {}, false);
    const groups = new Map<OwnLine | null, number[]>();
    passes.forEach((pass, i) => {
      if (pass === undefined) return;
      const line = own[i]![way]?.line ?? null;
      groups.set(line, [...(groups.get(line) ?? []), i]);
    });
    for (const [line, units] of groups) {
      const all = units.map((i) => passes[i]!);
      const [first] = all as [Pass, ...Pass[]];
      const alike = all.every(({ entry }) => entry.name === first.entry.name && entry.length === first.entry.length && JSON.stringify([entry.color, entry.angle, entry.ease]) === JSON.stringify([first.entry.color, first.entry.angle, first.entry.ease]));
      const others = othersWords(first.entry.name, all.map(({ from }) => from - first.from), alike);
      note(first, all, { of: movers[units[0]!]!.key, ...(others !== undefined && { others }) }, line !== null && marks.includes(line));
    }
  }

  /** The entrance, or the exit, of each unit. */
  private wayOf(way: Way, movers: readonly Mover[], own: readonly OwnEntries[], { each, marks, by, count, marked }: Plan, out: readonly Passes[]): void {
    const shared = each[way];
    const none = movers.map(() => 0);
    const waits = (entry: Entry | undefined, n: number, unit: UnitKind): number[] | undefined => {
      const stagger = entry?.stmt.stagger;
      if (stagger === undefined) return undefined;
      this.findings.back(entry!.stmt.span, entry!.stmt.copy);
      return this.waits(stagger, unit, Math.max(1, n), `${movers[0]?.key ?? ""} ${way}`);
    };
    const ofText = waits(shared, count, by);
    const isMarked = (i: number): boolean => own[i]![way] !== undefined && marks.includes(own[i]![way]!.line);
    const ofMarks = waits(own.find((_, i) => isMarked(i))?.[way]?.entry, marked, "word");
    // Under "each letter stagger 2f" the last to come is the last to go.
    const delays = movers.map(({ turn }) => turn.delay);

    movers.forEach((m, i) => {
      const mine = own[i]![way];
      const entry = mine?.entry ?? shared;
      if (entry === undefined) return;
      const theirs = mine !== undefined && isMarked(i);
      const staggered = theirs && mine.entry.stmt.stagger !== undefined;
      const inText = mine === undefined || (theirs && !staggered && shared !== undefined);
      const all = staggered ? (ofMarks ?? none) : inText ? (ofText ?? none) : way === "out" ? delays : none;
      const wait = staggered ? (all[m.marked ?? 0] ?? 0) : inText ? (all[m.turn.i] ?? 0) : way === "out" ? m.turn.delay : 0;
      const last = all.reduce((a, b) => Math.max(a, b), 0);
      // What a line of the text says counts from its start, and each unit is later by as much as it is behind the first.
      const later = shared?.at === undefined ? undefined : Math.max(m.block.t0, shared.at + m.turn.delay);
      const at = mine?.entry.at ?? (inText ? later : undefined);
      const from = at !== undefined ? at + wait : way === "in" ? m.block.t0 + wait : m.block.t1 - last + wait - entry.length;
      out[i]![way] = { entry, from, to: from + entry.length };
    });
  }

  /** Makes an exit that starts too late to be over in time so much shorter. */
  private endInTime(outs: readonly Pass[], block: Block): void {
    const first = outs.reduce((a, { from }) => Math.min(a, from), Infinity);
    const last = outs.reduce((a, { to }) => Math.max(a, to), -Infinity);
    if (!(last > block.t1 + EPS)) return;
    const k = Math.max(0, block.t1 - first) / (last - first);
    for (const p of outs) [p.from, p.to] = [first + (p.from - first) * k, first + (p.to - first) * k];
    if (last - block.t1 < SLACK) return;
    const { stmt, name } = outs[0]!.entry;
    this.findings.back(stmt.span, stmt.copy);
    this.report("W409", stmt.span, `"out ${name}" starts ${frames(block.t1 - first)} before the end and takes ${frames(last - first)}, so it is shortened to fit: start it earlier, or leave out "at", and it is over when the element is`);
  }

  /** Says that an entrance and an exit have no room. */
  private tooLong(into: Pass | undefined, out: Pass | undefined, a: number, b: number, block: Block): void {
    const { stmt } = (out ?? into)!.entry;
    const length = frames(block.t1 - block.t0);
    this.findings.back(stmt.span, stmt.copy);
    const comes = `"in${into === undefined ? "" : ` ${into.entry.name}`}"`;
    this.report("W409", stmt.span, out === undefined
      ? `${comes} takes ${frames(a)}, and the element is there for ${length}: it is shortened to fit. Give it less time, or the element more`
      : `${a <= EPS ? `"out ${out.entry.name}" takes ${frames(b)}` : `coming takes ${frames(a)} and "out ${out.entry.name}" ${frames(b)}`}, and the element is there for ${length}: ${a <= EPS ? "it is" : "both are"} shortened to fit. Give ${a <= EPS ? "it" : "them"} less time, or the element more`);
  }

  /**
   * Puts on a unit, or on an element as a whole, what its moves do to it, and gives back the layers that lie over it for that
   * time. `life` is when it is there.
   */
  protected comeAndGo({ layer, leaves, box, type, index, count, far }: Body, passes: Passes, life: { start: number; end: number }): Layer[] {
    const overs: Layer[] = [];
    // Nothing is laid over what cannot be seen.
    const isEmpty = type !== null && type.ink.w === 0 && type.ink.h === 0;
    for (const way of WAYS) {
      const pass = passes[way];
      if (pass === undefined) continue;
      const { name, color, angle, ease, stmt } = pass.entry;
      for (const own of name === "draw" ? leaves : [layer]) {
        const output = MOVES[name].write({
          way, from: tidy(pass.from), to: tidy(pass.to), life, fps: this.fps, ease, index, count, box, type, far, angle, passing: pass.passing === true,
          scale: { x: restValue(own.tracks.scaleX, life.start, life.end, 1), y: restValue(own.tracks.scaleY, life.start, life.end, 1) },
          filled: own.fill !== null && !isLines(own),
          random: new Random(this.seed, `${layer.id} move`),
        });
        const { tracks, wipe, over } = output;
        const info = this.untold.get(pass);
        if (info !== undefined) info.does = moveWords(name, way, output, pass.from, pass.to, pass.entry.args[0] === undefined ? "" : valueWords(pass.entry.args[0]), angle);
        this.untold.delete(pass);
        if (wipe === undefined) this.putOn(own, way, tracks);
        else this.wipe(own, leaves, way, wipe, tracks, type?.ink ?? (own.kind === "group" && own.shape === null ? box : null));
        for (const one of isEmpty ? [] : over) {
          const id = `${own.id}/${way}`;
          const laid = one.kind === "outline" ? outlineOver(own, id, one, life) : blockOver(own, id, one, color!, life, (source) => ({ w: this.sources[source]?.width ?? 0, h: this.sources[source]?.height ?? 0 }));
          if (laid.start >= laid.end) continue;
          this.statement(id, stmt, laid.start, laid.end, "text");
          overs.push(laid);
        }
      }
    }
    return overs;
  }

  private putOn(layer: Layer, way: Way, tracks: Tracks): void {
    let kept = this.moved.get(layer);
    if (kept === undefined) this.moved.set(layer, (kept = { in: {}, out: {} }));
    Object.assign(kept[way], tracks);
    Object.assign(layer.tracks, joined(kept.in, kept.out));
  }

  /** Has an edge go over a layer. For a text that is only drawn in pieces and stands still, each of them has its part of it: a picture of the whole would be drawn for nothing. */
  private wipe(layer: Layer, leaves: readonly Layer[], way: Way, angle: number, tracks: Tracks, box: Box | null): void {
    const inPieces = box !== null && layer.shape === null && leaves.length > 0 && leaves.every((l) => l !== layer && l.parent === layer.id && Object.keys(l.tracks).every((name) => /^(fill|stroke|trim|wipe)/.test(name)))
      && this.tree.childrenOf(layer).length === leaves.length && layer.effects.length === 0 && layer.tracks.blur === undefined && layer.blend === "normal";
    // An edge goes on until it is past the stroke as well: past the widest, for all of them, or it would not be one line.
    const past = ({ stroke }: Layer): number => Math.abs(stroke?.width ?? 0) / 2;
    const widest = inPieces ? Math.max(...leaves.map(past)) : 0;
    for (const own of inPieces ? leaves : [layer]) {
      const more = inPieces ? widest - past(own) : 0;
      const slot = own !== layer && own.slot !== null && !("ring" in own.slot) ? own.slot : { x: 0, y: 0 };
      own.wipe = { in: 0, out: 0, ...own.wipe, [way]: angle, box: box && { x: tidy(box.x - slot.x - more), y: tidy(box.y - slot.y - more), w: tidy(box.w + 2 * more), h: tidy(box.h + 2 * more) } };
      this.putOn(own, way, tracks);
    }
  }
}

/** Marks those of the passes of a text's units that others come after: of all that one line has come, only the last in the text has nothing behind it, and only when it is the last to come or the first to go. */
function markPassing(way: Way, passes: readonly (Pass | undefined)[]): void {
  const lines = new Map<MoveStmt, Pass[]>();
  for (const p of passes) if (p !== undefined) lines.set(p.entry.stmt, [...(lines.get(p.entry.stmt) ?? []), p]);
  for (const all of lines.values()) {
    const last = all.at(-1)!;
    const isAlone = all.every((p) => (way === "in" ? p.to <= last.to + EPS : p.from >= last.from - EPS));
    for (const p of all) if (p !== last || !isAlone) p.passing = true;
  }
}

/** A number of frames, in a message. */
const frames = (n: number): string => {
  const whole = Math.round(n * 10) / 10;
  return `${whole} frame${whole === 1 ? "" : "s"}`;
};

/** Whether a line is one of those that say how something comes and goes. */
export const isWay = (s: Stmt): s is MoveStmt | TypeStmt | DecodeStmt => s.kind === "move" || s.kind === "type" || s.kind === "decode";
