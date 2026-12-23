/**
 * The texts: from what is written under a text to the layers that its letters
 * are drawn in.
 *
 * Built on lettering.ts, which has read all of that, as one of the classes that
 * make up the compiler (compile.ts lists them). How the letters are cut into
 * layers is worked out in glyphs.ts, which of them move together in pieces.ts,
 * where they stand in text.ts, and what they show when that changes in films.ts.
 * It owns the table of outlines.
 */
import { MAX_LAYERS } from "../expand/expand.js";
import { Random } from "../expand/random.js";
import type { ElementStmt, Stmt, UnitsStmt } from "../syntax/ast.js";
import type { Layer } from "../timeline/ir.js";
import { insteadOf, type Lines, type OwnLine, type Turn } from "./each.js";
import type { Body, Mover, Passes, Plan, Ways } from "./entrances.js";
import { WAYS } from "./entrances.js";
import { EACH, type Decoding, type Entry, type Typing } from "./entries.js";
import { countingFilms, lookingFilm, type Piece } from "./films.js";
import { lineOf } from "./findings.js";
import { cutText, lettersIn, runsIn, setText, unitGroup, wholeShape, type Corner, type LetterRun, type SetText, type Text } from "./glyphs.js";
import { Lettering, type Apart, type Marks } from "./lettering.js";
import { cursorOf } from "./overs.js";
import { isPaintTrack, type Painting } from "./paints.js";
import { footOf, inkIn, unitsOf, type Unit, type UnitKind } from "./pieces.js";
import { put } from "./scope.js";
import type { TextLayout } from "./text.js";
import { EPS, SLACK, round, type Block } from "./times.js";
import { framesOf } from "./told.js";
import { kindred, looking, typed, type Typed } from "./typing.js";
import { tidy } from "./units.js";

/** So many letters can a piece have. A script of an hour's talk has a quarter of them; a loop round a long text has them soon, and each has to be placed. */
const MAX_LETTERS = 200_000;
/** Seconds between one letter and another in the place of one that is looked for. */
const LOOKS_AGAIN = 1 / 30;

const faster = (pace: Typing["pace"], scale: number): Typing["pace"] => ("each" in pace ? { each: pace.each * scale } : { over: pace.over * scale });

/** What the layer of a text is placed by, in its layout. */
const middleOf = ({ anchorX, anchorY }: Layer, { width, height }: TextLayout): Corner => ({ x: anchorX * width, y: anchorY * height });

/** The layers of a text besides its own: those that it is drawn in, and those that lie over them for a while. */
interface Made {
  pieces: Layer[];
  overs: Layer[];
}

/** A text while its layers are made. */
interface Making {
  stmt: ElementStmt;
  text: Text;
  set: SetText;
  /** Its own layer. */
  whole: Layer;
  block: Block;
  marks: Marks | null;
  units: Lines<UnitsStmt> | null;
  ways: Ways;
  plan: Pick<Plan, "each" | "whole">;
  /** The layers that letters are drawn in, and which: filled in as they are made. */
  drawn: Piece[];
}

/** A unit on its way to be a layer, or several. */
interface Part {
  unit: Unit;
  id: string;
  turn: Turn;
  cuts: LetterRun[];
  /** Which of the movers it is, and each marked word in it that moves by itself. */
  mover: number;
  inner: (number | null)[];
}

export class Texts extends Lettering {
  /** The outlines of the letters of all layers, by their keys. */
  protected readonly glyphs: Record<string, string> = {};
  /** What comes and goes as a whole, for when it is known how large everything is. */
  protected readonly going: { layer: Layer; block: Block; passes: Passes }[] = [];
  /** How many letters the texts have. */
  private amount = 0;
  /** Whether that is too much: it is said once, and no text is laid out any more. */
  private full = false;

  /** Has something come and go as a whole, once everything is there. */
  protected goes(layer: Layer, block: Block, passes: Passes): void {
    if (passes.in !== undefined || passes.out !== undefined) this.going.push({ layer, block, passes });
  }

  /**
   * Lays a text out and gives its layer the letters; or makes the layer a group,
   * and gives back a layer to put in it for each piece of the text.
   */
  protected letters(stmt: ElementStmt, text: Text, layer: Layer, block: Block, ways: Ways): Made {
    const marks = this.emphasis(stmt, layer, block);
    const units = this.units(stmt, block);
    const apart = this.takenApart(stmt, units?.stmt ?? null, ways);
    this.trimmed(stmt, layer, marks, units);
    this.findings.back(stmt.span, stmt.copy);
    text.em = marks?.em ?? null;
    if (marks?.em.stroke?.stroke) Object.assign(marks.em.stroke.stroke, text.line);
    layer.words = text.words;
    const fonts = this.input.fonts;
    if (fonts.families.length === 0) {
      this.report("E208", stmt.span, "there is no font to draw this text with: none was found");
      return { pieces: [], overs: [] };
    }
    this.amount += text.words.length;
    if (this.full || this.amount > MAX_LETTERS) return this.tooMuch(stmt, "the texts of the piece have more than 200,000 letters: a loop writes its texts once for every copy");
    const number = this.counts(stmt, text, layer, block, apart);
    this.findings.back(stmt.span, stmt.copy);
    const set = setText(text, fonts);
    const { layout, words, marked } = set;
    this.tree.texts.set(layer.id, layout);
    const { family, weight } = text.look;
    this.capitals.set(layer.id, (fonts.face(family, weight, layout.size) ?? fonts.face(fonts.families[0]!, weight, layout.size)!).capHeight);
    this.undrawn(stmt, text);
    this.facts.fonts.set(layer.id, [...new Set(layout.letters.flatMap(({ blank, run }) => (blank ? [] : [(marked[run] ? text.em?.look.family : undefined) ?? family])))]);
    layer.words = words;
    if (marks !== null && !marked.includes(true)) this.report("W401", marks.stmt.span, 'no word of this text is marked, so "em" changes nothing: put stars around one, as in "one *word*"');
    for (const letter of layout.letters) for (const { key, d } of letter.glyphs) if (d !== "") this.keep(key, d);

    const plan: Making["plan"] = { each: {}, whole: {} };
    for (const way of WAYS) {
      const entry: Entry | undefined = ways[way];
      if (entry === undefined) continue;
      if (entry.stmt.by !== undefined || entry.name === "scatter") plan.each[way] = entry;
      else plan.whole[way] = this.passOf(entry, block);
    }
    const making: Making = { stmt, text, set, whole: layer, block, marks, units, ways, plan, drawn: [] };
    const made = apart === null ? this.cut(making) : this.apart(making, apart);
    for (const said of [units, marks]) if (said !== null) this.recordOwn(said.lines, block);
    if (made === null) return { pieces: [], overs: [] };
    this.goes(layer, block, plan.whole);
    const isWhole = made.pieces.length === 0;
    if (number !== null) countingFilms({ ...text, words: number.words }, set, number.said, layer, isWhole ? [{ layer, from: 0, to: 0 }] : making.drawn, fonts, this.keep);
    if (isWhole) {
      layer.shape = wholeShape(layout);
      return made;
    }
    // What it is painted with is on the pieces now, and what is done to the picture of the whole on the group.
    Object.assign(layer, { kind: "group", fill: null, stroke: null, colors: {}, wobble: null });
    layer.tracks = Object.fromEntries(Object.entries(layer.tracks).filter(([name]) => !isPaintTrack(name)));
    return made;
  }

  private readonly keep = (key: string, d: string): void => {
    if (!Object.hasOwn(this.glyphs, key)) put(this.glyphs, key, d);
  };

  /** The layers of a text that nothing is said of unit by unit: none when it is one layer, and null when there are too many. */
  private cut({ stmt, set, whole, block, marks, plan, drawn }: Making): Made | null {
    const { layout, marked } = set;
    const cuts = set.cuts ?? [];
    if (marks !== null && !marked.includes(true)) this.anyway(marks.lines, null, block, whole);
    if (this.tooMany(stmt, cuts.length)) return null;
    const at = middleOf(whole, layout);
    const ids = new Map(cuts.map((cut, k) => [cut, `${whole.id}:${k + 1}`]));
    const theirs = marks === null ? [] : cuts.filter((cut) => cut.marked);
    // What `>` is in the first of them it is in all.
    const own = (): Block => ({ ...block, last: { ...block.last } });
    const movers = theirs.map((cut, i): Mover => ({ lines: marks!.lines, turn: { i, n: null, delay: 0 }, block: own(), marked: i, key: ids.get(cut)! }));
    const { turns } = this.turns(movers, { ...plan, id: whole.id, marks: marks?.lines ?? [], by: "word", count: 0, marked: movers.length }, block);
    const made: Made = { pieces: [], overs: [] };
    for (const cut of cuts) {
      const i = theirs.indexOf(cut);
      const said = i < 0 ? null : marks;
      const id = ids.get(cut)!;
      this.statement(id, said?.stmt ?? stmt, block.start, block.end);
      const layer = this.drawn(whole, layout, cut, { id, parent: whole.id, at, said, colour: null, turn: movers[i]?.turn ?? { i: 0, n: null, delay: 0 }, block: own(), moves: said?.lines ?? [] });
      drawn.push({ layer, from: cut.from, to: cut.to });
      made.pieces.push(layer);
      if (i >= 0) made.overs.push(...this.comeAndGo(this.bodyOf(layer, [layer], set, cut, i, theirs.length), turns[i]!.passes, block));
    }
    return made;
  }

  /** The layers of a text whose letters, words or lines do something by themselves, and null when there are too many. */
  private apart(making: Making, { by, line }: Apart): Made | null {
    const { stmt, set, whole, block, units, marks, ways, plan } = making;
    const { layout, marked } = set;
    const all = unitsOf(layout, by, marked);
    if (this.tooMany(stmt, all.length)) return null;
    const lines = units?.lines ?? [];
    const typing = ways.type === undefined ? null : this.typedIn(layout, ways.type, block);
    const lands = ways.decode === undefined ? null : this.foundIn(all.length, ways.decode, block, whole.id);
    const starts = this.startsOf(all, making, typing?.typed.at ?? null);
    if (all.length === 0 || starts === undefined) this.anyway(lines, 1, block, whole);
    if (marks !== null && (starts === undefined || !marked.includes(true))) this.anyway(marks.lines, 1, block, whole);
    if (starts === undefined) return { pieces: [], overs: [] };

    const movers: Mover[] = [];
    let words = 0;
    const ofMarked = marks === null ? lines : insteadOf(lines, marks.lines);
    const parts = all.map((unit): Part => {
      const { t0, delay } = starts[unit.index]!;
      const id = `${whole.id}.${unit.index + 1}`;
      const turn: Turn = { i: unit.index, n: all.length, delay };
      const own: Block = { ...block, t0, start: round(t0), last: {} };
      const add = (key: string, said: readonly OwnLine[], isMarked: boolean): number => movers.push({ lines: said, turn, block: own, marked: isMarked ? words++ : null, key }) - 1;
      const cuts = runsIn(layout, marked, unit.from, unit.to);
      const mover = add(id, unit.marked ? ofMarked : lines, unit.marked);
      // Of a unit that is marked all moves together, also the comma behind it. In another one a marked word does so by itself.
      return { unit, id, turn, cuts, mover, inner: cuts.map((cut, k) => (cut.marked && !unit.marked ? add(`${id}:${k + 1}`, marks!.lines, true) : null)) };
    });
    const until = lands?.map((land, i) => starts[i]!.t0 + land) ?? [];
    const { turns, scale } = this.turns(movers, { ...plan, id: whole.id, marks: marks?.lines ?? [], by, count: all.length, marked: words, until }, block);

    if (all.length > 0 && typing !== null) {
      const [first, last] = [starts[0]!.t0, starts.at(-1)!.t0].map((t) => block.t0 + (t - block.t0) * scale) as [number, number];
      this.told(whole.id, { line: "type", start: tidy(first), end: tidy(last), way: "in", does: `${all.length === 1 ? "one letter" : `${all.length} letters one after the other, the last of them after ${framesOf(last - first)}`}` });
    }
    if (all.length > 0 && lands !== null) {
      const found = lands.map((land, i) => (starts[i]!.t0 + land - starts[0]!.t0) * scale);
      const last = found.reduce((a, b) => Math.max(a, b), 0);
      const first = block.t0 + (starts[0]!.t0 - block.t0) * scale;
      this.told(whole.id, { line: "decode", start: tidy(first), end: tidy(first + last), way: "in", does: `each letter shows others until it is found, ${found.length === 1 ? `after ${framesOf(last)}` : `the first after ${framesOf(found[0]!)} and the last after ${framesOf(last)}`}` });
    }

    const made: Made = { pieces: [], overs: [] };
    for (const part of parts) this.unit(making, part, movers, turns, line, made);
    if (lands !== null) {
      for (const { layer, from } of making.drawn) {
        const i = all.findIndex((unit) => unit.from === from);
        this.looksFor(making, layer, from, turns[parts[i]!.mover]!.block.t0, lands[i]! * scale);
      }
    }
    if (typing !== null) this.cursor(making, typing.scale * scale, scale, turns.map(({ passes }) => passes), made);
    return this.tooMany(stmt, made.pieces.length + made.overs.length) ? null : made;
  }

  /** The layers of one unit. */
  private unit({ set, whole, marks, units, drawn }: Making, { unit, id, turn, cuts, mover, inner }: Part, movers: readonly Mover[], turns: readonly { block: Block; passes: Passes }[], line: Stmt, made: Made): void {
    const { layout } = set;
    const { block: own } = turns[mover]!;
    const { lines: moves } = movers[mover]!;
    this.statement(id, unit.marked && marks !== null ? marks.stmt : line, own.start, own.end);
    // For one of them it is told what the lines came to: the others differ from it, and there may be hundreds.
    if (unit.index === 0 && moves.length > 0) this.statements[id]!.became = this.cameTo(moves, turn);
    const colour = this.colourOf(units?.lines ?? [], turn, own, whole, id);
    const letters = (cut: LetterRun, as: { id: string; parent: string; at: Corner; moves: readonly OwnLine[] }): Layer => {
      const layer = this.drawn(whole, layout, cut, { ...as, said: cut.marked ? marks : null, colour, turn, block: own });
      drawn.push({ layer, from: cut.from, to: cut.to });
      made.pieces.push(layer);
      return layer;
    };
    const go = (layer: Layer, leaves: readonly Layer[], of: LetterRun | Unit, i: number): void => {
      made.overs.push(...this.comeAndGo(this.bodyOf(layer, leaves, set, of, turn.i, turn.n!), turns[i]!.passes, turns[i]!.block));
    };
    const at = middleOf(whole, layout);
    if (cuts.length === 1) {
      const layer = letters(cuts[0]!, { id, parent: whole.id, at, moves });
      go(layer, [layer], unit, mover);
      return;
    }
    const group = unitGroup(whole, unit, id, at);
    Object.assign(group, { start: own.start, tracks: this.movesOf(moves, turn, own, id) });
    made.pieces.push(group);
    const middle: Corner = { x: unit.box.x + unit.box.w / 2, y: unit.box.y + unit.box.h / 2 };
    const leaves = cuts.map((cut, k) => {
      const key = `${id}:${k + 1}`;
      this.statement(key, cut.marked ? marks!.stmt : line, own.start, own.end);
      return letters(cut, { id: key, parent: id, at: middle, moves: inner[k] === null ? [] : marks!.lines });
    });
    leaves.forEach((leaf, k) => {
      if (inner[k] != null) go(leaf, [leaf], cuts[k]!, inner[k]);
    });
    go(group, leaves, unit, mover);
  }

  /** When each unit is there from, and how much later than the first of them. `keys` is when each letter is typed. */
  private startsOf(all: readonly Unit[], { whole, block, units, ways }: Making, keys: readonly number[] | null): { t0: number; delay: number }[] | undefined {
    const own = units?.stmt.stagger ?? units?.stmt.at;
    if (keys !== null) {
      if (own !== undefined) {
        this.findings.back(units!.stmt.span, units!.stmt.copy);
        this.report("E110", own.span, `the letters come as they are typed, by "type" on ${lineOf(ways.type!.stmt.span, own.span)}: "each ${units!.stmt.by}" has no "stagger" and no "at" beside it`);
        return undefined;
      }
      const first = keys[all[0]?.from ?? 0] ?? block.t0;
      return all.map(({ from }) => ({ t0: keys[from]!, delay: tidy(keys[from]! - first) }));
    }
    if (own === undefined) return all.map(() => ({ t0: ways.decode?.at ?? block.t0, delay: 0 }));
    this.findings.back(units!.stmt.span, units!.stmt.copy);
    return this.starts(units!.stmt, Math.max(1, all.length), block, whole.id);
  }

  /** When each letter of a text is typed. What has no time for all of them is typed faster, by `scale`. */
  private typedIn(layout: TextLayout, { stmt, pace, at }: Typing, block: Block): { typed: Typed; scale: number } {
    const own = typed(layout, pace, at);
    const scale = this.inTime(stmt, own.end, at, block, "the last letter has been typed");
    return { typed: scale === 1 ? own : typed(layout, faster(pace, scale), at), scale };
  }

  /** How long each of `n` letters is looked for until it is found. What has no time for all of them goes faster. */
  private foundIn(n: number, { stmt, length, stagger, at }: Decoding, block: Block, key: string): number[] {
    this.findings.back(stmt.span, stmt.copy);
    const waits = stagger === null ? undefined : this.waits(stagger, "letter", Math.max(1, n), `${key} decode`);
    const lands = Array.from({ length: n }, (_, i) => length + (stagger === null ? i * EACH * this.fps : (waits?.[i] ?? 0)));
    const scale = this.inTime(stmt, at + lands.reduce((a, b) => Math.max(a, b), 0), at, block, "the last letter has been found");
    return lands.map((land) => land * scale);
  }

  /** By how much something has to be shorter that starts at `at` and is over at `end`, so that it is over when the text is. That is said. */
  private inTime(stmt: Stmt, end: number, at: number, block: Block, what: string): number {
    if (!block.sound || end <= block.t1 + EPS) return 1;
    if (end - block.t1 >= SLACK) {
      const [needs, has] = [end - at, block.t1 - at].map((n) => Math.round(n * 10) / 10);
      this.findings.back(stmt.span, stmt.copy);
      this.report("W409", stmt.span, `it takes ${needs} frames until ${what}, and the text is there for ${has}${at > block.t0 + EPS ? " from then on" : ""}: it goes faster, to fit. Give it less time, or the text more`);
    }
    return (block.t1 - at) / (end - at);
  }

  /** Has a letter show others from the frame `from` on until it is found, so many frames later. */
  private looksFor({ text, set, whole }: Making, layer: Layer, i: number, from: number, length: number): void {
    const { letters, sizes } = set.layout;
    const { text: letter, run } = letters[i]!;
    const { family, weight } = set.marked[run] ? { ...text.look, ...text.em?.look } : text.look;
    const face = this.input.fonts.face(family, weight, sizes[run]!);
    const others = letters.filter(({ blank }) => !blank).map((other) => other.text);
    const choices = kindred(letter, others, (char) => face?.has(char) === true);
    const every = Math.max(1, LOOKS_AGAIN * this.fps);
    const said = looking(letter, choices, { from: tidy(from), lands: tidy(from + length), every }, new Random(this.seed, `${whole.id} ${i} decode`));
    if (said.length > 1) layer.film = lookingFilm(text, set, i, said, this.input.fonts, this.keep);
  }

  /** The cursor of a text that is typed `less` as fast as it is written, in an entrance made shorter by `scale`. */
  private cursor({ set, whole, block, ways }: Making, less: number, scale: number, passes: readonly Passes[], { overs }: Made): void {
    const { stmt, pace, cursor, at } = ways.type!;
    if (cursor === "none") return;
    // It goes when the letters do.
    const until = passes.reduce((end, { out }) => (out === undefined ? end : Math.min(end, round(out.from))), block.end);
    if (until <= block.start) return;
    const times = typed(set.layout, faster(pace, less), block.t0 + (at - block.t0) * scale);
    overs.push(cursorOf(whole, times, cursor, middleOf(whole, set.layout), { size: set.layout.size, capHeight: this.capitals.get(whole.id)! }, { start: block.start, end: until, fps: this.fps }));
    this.statement(`${whole.id}/cursor`, stmt, block.start, until, "text");
  }

  /** How high the capitals of each text are, in its sizes, by the ID of its element. */
  private readonly capitals = new Map<string, number>();

  /** What a move has to know of some letters that are a layer, or a group of them. */
  private bodyOf(layer: Layer, leaves: readonly Layer[], set: SetText, { from, to, by }: { from: number; to: number; by?: UnitKind }, index: number, count: number): Body {
    const { x, y, w, h } = lettersIn(set.layout, from, to).box;
    return { layer, leaves, index, count, box: { x: -w / 2, y: -h / 2, w, h }, type: this.typeOf(layer.of!, set.layout, from, to, { x: x + w / 2, y: y + h / 2 }, by === "letter"), far: set.layout.width / 3 };
  }

  /** Where the letters `from` to `to` of a text have their capitals, their baseline and their ink, from the point `at` of its layout. */
  private typeOf(id: string, layout: TextLayout, from: number, to: number, at: Corner, letter = false): Body["type"] {
    const { size, lines, letters } = layout;
    const [first, last] = [lines[letters[from]?.line ?? 0], lines[letters[to - 1]?.line ?? 0]];
    const ink = inkIn(layout, from, to);
    return {
      size, capitals: (first?.baseline ?? 0) - this.capitals.get(id)! * size - at.y, baseline: (last?.baseline ?? 0) - at.y,
      ink: ink.w === 0 && ink.h === 0 ? ink : { ...ink, x: ink.x - at.x, y: ink.y - at.y }, foot: footOf(layout), letter,
    };
  }

  /** The same for the whole of a text. */
  protected bodyOfText(layer: Layer, layout: TextLayout, far: number): Body {
    const at = middleOf(layer, layout);
    const leaves: Layer[] = [];
    const add = (l: Layer): void => (l.kind === "text" ? void leaves.push(l) : this.tree.childrenOf(l).forEach(add));
    add(layer);
    return { layer, leaves, index: 0, count: 1, box: { x: -at.x, y: -at.y, w: layout.width, h: layout.height }, type: this.typeOf(layer.id, layout, 0, layout.letters.length, at), far };
  }

  /** Some letters as a layer. What they do is in `moves`, and `said` is what `em` says of them when they are marked. */
  private drawn(
    whole: Layer, layout: TextLayout, cut: LetterRun,
    { id, parent, at, said, colour, turn, block, moves }: { id: string; parent: string; at: Corner; said: Marks | null; colour: Painting | null; turn: Turn; block: Block; moves: readonly OwnLine[] },
  ): Layer {
    const around = colour ?? whole;
    const fill = (said && this.colourOf(said.lines, turn, block, around, id)) ?? around;
    const layer = cutText(whole, layout, cut, { id, parent, at, fill, stroke: said?.em.stroke ?? whole });
    layer.start = block.start;
    layer.tracks = { ...this.movesOf(moves, turn, block, id), ...layer.tracks };
    return layer;
  }

  /** Works lines out that nothing in this text is there for, so that what is wrong with them is still said. */
  private anyway(lines: readonly OwnLine[], n: Turn["n"], block: Block, whole: Layer): void {
    const own = { ...block, last: { ...block.last } };
    this.movesOf(lines, { i: 0, n, delay: 0 }, own, whole.id);
    this.colourOf(lines, { i: 0, n, delay: 0 }, own, whole, whole.id);
  }

  /** Whether `count` layers more are too many for the piece, which is reported. */
  private tooMany(stmt: ElementStmt, count: number): boolean {
    if (this.tree.byId.size + count <= MAX_LAYERS) return false;
    this.tooMuch(stmt, "the piece has more than 20,000 layers: a text is drawn in several when it has marked words, is very long, or has letters, words or lines that move by themselves");
    return true;
  }

  private tooMuch(stmt: ElementStmt, message: string): Made {
    if (!this.full) this.report("E209", stmt.span, message);
    this.full = true;
    return { pieces: [], overs: [] };
  }
}
