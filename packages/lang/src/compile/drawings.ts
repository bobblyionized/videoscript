/**
 * Drawings: how their lines are drawn, their ends and corners, their taper and
 * the bends of a hand; the pictures that are written in rows, and those that
 * come from an SVG file.
 *
 * Built on layouts.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). What a taper and a wobble do to an outline is worked
 * out in timeline/brush.ts and timeline/bend.ts, when it is drawn.
 */
import { MAX_LAYERS } from "../expand/expand.js";
import { Random } from "../expand/random.js";
import type { ElementStmt, PropStmt, Scalar, Span, StrValue, UnitsStmt, Value } from "../syntax/ast.js";
import type { Drawing } from "../syntax/svg.js";
import type { CellRun, Layer, Paint, ShapeSpec, Track, Tracks } from "../timeline/ir.js";
import type { Box } from "../timeline/path.js";
import { DRAWING, type Lines, type Turn } from "./each.js";
import type { Ways } from "./entrances.js";
import { lineOf } from "./findings.js";
import { Layouts } from "./layouts.js";
import { isPaintTrack, tracksOfPaint, type LineLook, type Painting } from "./paints.js";
import { CAPS, JOINS, type PropertySpec } from "./properties.js";
import { PLACEHOLDER_SIDE, put } from "./scope.js";
import { partsAt, type SvgPart } from "./svg-parts.js";
import { round, type Block } from "./times.js";
import { tidy } from "./units.js";
import { isNone } from "./values.js";

/** How long the bends of a wobble are when that is not written, and the least that they can be: in anything shorter nobody would see a bend. */
const BENDS = 120;
const LEAST_BEND = 1;

/** The most rows that a picture has, and the most cells in one of them: a larger one is an image. */
const MOST_CELLS = 512;
/** The cells of a row that are empty, and the one that has the fill. */
const EMPTY: ReadonlySet<string> = new Set([".", " "]);
const FILLED = "#";

type Cells = Extract<ShapeSpec, { kind: "cells" }>;

/** The cells of a picture that `has` picks, neighbours in a row as one. */
function runsOf(rows: readonly string[][], has: (cell: string, x: number, y: number) => boolean): CellRun[] {
  const runs: CellRun[] = [];
  rows.forEach((row, y) => row.forEach((cell, x) => {
    if (!has(cell, x, y)) return;
    const last = runs.at(-1);
    if (last !== undefined && last[1] === y && last[0] + last[2] === x) last[2]++;
    else runs.push([x, y, 1]);
  }));
  return runs;
}

/** One of the layers that `whole` is drawn with, over all of its box. The place of it, its opacity and what is done to its picture are those of the whole. */
const pieceOf = (whole: Layer, id: string, shape: ShapeSpec, own: Pick<Layer, "fill" | "stroke" | "tracks" | "colors">, middle: readonly [x: number, y: number]): Layer => ({
  ...whole, id, kind: "shape", parent: whole.id, of: whole.id, shape, ...own, paintBox: null,
  anchorX: 0.5, anchorY: 0.5, blend: "normal", effects: [], mask: null, wipe: null, film: null, echo: null, slot: { x: tidy(middle[0]), y: tidy(middle[1]), z: 0, rotate: 0 },
});

/** Which parts what is written of a paint is for: those that have it in the file, or all of them when there is none. */
const thoseWith = (parts: readonly SvgPart[], paint: "fill" | "stroke"): ((part: SvgPart) => boolean) =>
  parts.some((part) => part[paint] !== null) ? (part) => part[paint] !== null : () => true;
/** How the line of a part is drawn, by its file. A stroke in the script says its colour and its width, and leaves this. */
const linesOfFile = ({ stroke }: SvgPart): LineLook => (stroke === null ? {} : { dash: stroke.dash, cap: stroke.cap, join: stroke.join });
/** The box of the drawing, from the corner of a part's own: a gradient runs over the whole of it. */
const wholeBox = ({ box }: SvgPart, { w, h }: { w: number; h: number }): Box => ({ x: -box.x + 0, y: -box.y + 0, w, h });

const UNPAINTED: Painting = { fill: null, stroke: null, tracks: {}, colors: {} };

const timesAsMuch = ({ keys, moves, ...rest }: Track, by: number): Track => ({
  ...rest, keys: keys.map((key) => ({ ...key, v: tidy(key.v * by) })), ...(moves && { moves: moves.map((m) => ({ ...m, amount: m.amount * by })) }),
});

export class Drawings extends Layouts {
  /** Reads one of the properties that say how a line is drawn into `line`. */
  protected lined(spec: PropertySpec, values: readonly Value[], line: LineLook): void {
    switch (spec.name) {
      case "cap": {
        const cap = this.count(spec, values) ? this.word(values[0]!, CAPS, "cap") : undefined;
        if (cap !== undefined) line.cap = cap;
        break;
      }
      case "join": {
        const join = this.count(spec, values) ? this.word(values[0]!, JOINS, "join") : undefined;
        if (join !== undefined) line.join = join;
        break;
      }
      case "dash": {
        const dash = this.numbers(spec, values);
        if (dash !== undefined) line.dash = dash;
        break;
      }
      case "taper": {
        const [start, end = start] = this.numbers(spec, values) ?? [];
        // A line that is thin at neither end is an ordinary one.
        if (start !== undefined) line.taper = start > 0 || end! > 0 ? [start, end!] : null;
        break;
      }
    }
  }

  /**
   * Reads the rows of a `pixels` and gives its layer their cells; or, when they have several colours, makes the layer a
   * group, and gives back a layer to put in it for each of them.
   */
  protected inRows(stmt: ElementStmt, layer: Layer, block: Block): Layer[] {
    const colors = this.keys(stmt);
    const rows: string[][] = [];
    const unknown = new Set<string>();
    let sound = true;
    for (const s of stmt.body) {
      if (s.kind !== "cells") continue;
      this.findings.at(s.span, s.copy);
      if (rows.length === MOST_CELLS) {
        this.report("E209", s.span, `a picture in rows has at most ${MOST_CELLS} of them: a larger one is an image`);
        sound = false;
        break;
      }
      const row = [...(this.string(s.text, "a row") ?? "")];
      if (row.length > MOST_CELLS) {
        this.report("E209", s.text.span, `a row has at most ${MOST_CELLS} cells, and this one has ${row.length}: a larger picture is an image`);
        sound = false;
      }
      const strange = row.find((cell) => !EMPTY.has(cell) && !colors.has(cell) && !unknown.has(cell));
      if (strange !== undefined) {
        unknown.add(strange);
        this.report("E201", s.text.span, `"${strange}" has no colour: write "key ${/^[a-z0-9]$/i.test(strange) ? strange : "a"} COLOR" above the rows; "." and a space are empty, and "#" is the fill`);
      }
      rows.push(row);
    }
    this.findings.back(stmt.span, stmt.copy);
    if (rows.length === 0 && sound) this.report("E110", stmt.span, '"pixels" has no rows: write them under it, one to a line, as in row "..##.."');
    const { size } = layer.shape as Cells;
    const cols = Math.max(0, ...rows.map((row) => row.length));
    const used = new Set(rows.flat());
    const shown = [...colors].filter(([letter, fill]) => used.has(letter) && fill !== null);
    const cellsOf = (index: number): Cells => {
      const [letter] = shown[index]!;
      const over = new Set(shown.slice(index + 1).filter(([, fill]) => fill?.kind === "solid" && this.isOpaque(fill.color)).map(([later]) => later));
      const beside = (x: number, y: number): boolean => [y - 1, y, y + 1].some((j) => [x - 1, x, x + 1].some((i) => rows[j]?.[i] === letter));
      const under = over.size === 0 ? [] : runsOf(rows, (cell, x, y) => over.has(cell) && beside(x, y));
      return { kind: "cells", size, cols, rows: rows.length, runs: runsOf(rows, (cell) => cell === letter), ...(under.length > 0 && { under }) };
    };
    if (shown.length <= 1) {
      layer.shape = shown.length === 0 ? { kind: "cells", size, cols, rows: rows.length, runs: [] } : cellsOf(0);
      if (shown.length === 1 && shown[0]![0] !== FILLED) this.repaint(layer, shown[0]![1]!);
      return [];
    }
    if (this.noRoom(stmt, shown.length, `this picture is drawn in ${shown.length}, one for each colour`)) return [];
    const { w, h } = { w: cols * size, h: rows.length * size };
    const pieces = shown.map(([letter, fill], i) => {
      const own = letter === FILLED ? { fill: layer.fill, tracks: tracksOfPaint(layer, "fill").tracks, colors: layer.colors } : { fill: fill!, tracks: {}, colors: {} };
      return pieceOf(layer, `${layer.id}:${i + 1}`, cellsOf(i), { ...own, stroke: null }, [(0.5 - layer.anchorX) * w, (0.5 - layer.anchorY) * h]);
    });
    for (const piece of pieces) this.statement(piece.id, stmt, block.start, block.end);
    this.inPieces(layer, { w, h });
    return pieces;
  }

  /** What the elements that are drawings show, by their layers. */
  private readonly shows = new Map<Layer, { name: string; drawing: Drawing | null; scale: number }>();
  protected isDrawing(layer: Layer): boolean {
    return this.shows.get(layer)?.drawing != null;
  }

  /** What the header of an `svg` says: which drawing, and how wide. */
  protected drawingNamed({ args: [name, width] }: ElementStmt, layer: Layer, size: (value: Scalar | StrValue | undefined, what: string) => number): void {
    layer.kind = "shape";
    layer.shape = { kind: "path", d: "" };
    if (name === undefined || name.kind !== "ident") return;
    const rec = this.svgs.get(name.name);
    if (rec === undefined) {
      this.misspelt("E201", name.span, `unknown drawing "${name.name}": a drawing is declared at the top level, as svg ${name.name} = "drawing.svg"`, name.name, [...this.svgs.keys()]);
      return;
    }
    rec.used = true;
    const { drawing } = rec;
    const own = drawing?.width ?? PLACEHOLDER_SIDE;
    this.shows.set(layer, { name: name.name, drawing, scale: width === undefined ? 1 : size(width, "the width of a drawing") / own });
  }

  /**
   * Makes the layer of an `svg` a group, and gives back a layer to put in it for each part of the drawing. What is written on
   * the element holds for the parts that have such a thing: a `fill` is for those that are filled, unless none is, and with
   * `fill none` those are lines as well. With a file that is not there the layer is a placeholder.
   */
  protected inParts(stmt: ElementStmt, layer: Layer, block: Block, line: LineLook, ways: Ways): Layer[] {
    const shown = this.shows.get(layer);
    const { fill, stroke, wobble } = layer;
    const painted = { fill: tracksOfPaint(layer, "fill"), stroke: tracksOfPaint(layer, "stroke") };
    const { trimStart, trimEnd } = layer.tracks;
    const { drawing, scale, name } = shown ?? { drawing: null, scale: 0, name: "" };
    const { w, h } = { w: tidy((drawing?.width ?? PLACEHOLDER_SIDE) * scale), h: tidy((drawing?.height ?? PLACEHOLDER_SIDE) * scale) };
    // Whatever is in the drawing, what is wrong with these lines is said.
    const units = this.unitLines(stmt, block);
    const apart = units?.stmt.by === "path" ? units : null;
    this.drawnOnce(apart?.lines.find((s) => s.kind === "prop" && s.name === "trim"), ways);
    this.findings.back(stmt.span, stmt.copy);
    this.inPieces(layer, { w, h });
    delete layer.tracks.trimStart;
    delete layer.tracks.trimEnd;
    if (drawing === null) {
      if (apart !== null) this.paths(apart, [], [], block, layer.id, line);
      const id = `missing:${name}`;
      if (!Object.hasOwn(this.sources, id)) put(this.sources, id, { id, kind: "image", path: this.svgs.get(name)?.stmt.path.value ?? "", duration: 0, width: PLACEHOLDER_SIDE, height: PLACEHOLDER_SIDE });
      const still = (v: number): Track => ({ keys: [{ f: block.start, v }] });
      Object.assign(layer, { kind: "image", source: id });
      Object.assign(layer.tracks, { w: still(w), h: still(h) });
      return [];
    }
    if (Object.hasOwn(this.statements, layer.id)) this.statements[layer.id]!.drawing = { name, w, h, parts: drawing.parts.length };
    const parts = partsAt(drawing, scale);
    if (this.noRoom(stmt, parts.length, `this drawing has ${parts.length} parts, and each is a layer`)) return [];
    const says = (paint: "fill" | "stroke"): boolean => stmt.body.some((s) => s.kind === "prop" && s.name === paint);
    /** Which parts what is written of a paint is for. */
    const taking = (paint: "fill" | "stroke"): ((part: SvgPart) => boolean) => (says(paint) ? thoseWith(parts, paint) : () => false);
    const [filled, lined] = [taking("fill"), taking("stroke")];
    // A part whose fill is taken away would not be seen at all without a line.
    const stroked = (part: SvgPart): boolean => lined(part) || (says("stroke") && fill === null && filled(part));
    const pieces = parts.map((part, i): Layer => {
      const { box, shape, opacity } = part;
      const own = [...(filled(part) ? [painted.fill] : []), ...(stroked(part) ? [painted.stroke] : [])];
      const edge = stroked(part) ? stroke && { ...stroke, ...linesOfFile(part) } : part.stroke;
      const tracks: Tracks = {
        ...Object.assign({}, ...own.map((p) => p.tracks)),
        ...(trimStart && { trimStart }), ...(trimEnd && { trimEnd }),
        ...(opacity < 1 && { opacity: { keys: [{ f: block.start, v: opacity }] } }),
      };
      const piece = pieceOf(layer, `${layer.id}.${i + 1}`, shape, {
        fill: filled(part) ? fill : part.fill, stroke: edge && { ...edge, ...line }, tracks, colors: Object.assign({}, ...own.map((p) => p.colors)),
      }, [box.x + box.w / 2 - layer.anchorX * w, box.y + box.h / 2 - layer.anchorY * h]);
      if (apart === null) this.statement(piece.id, stmt, block.start, block.end);
      // A gradient runs over the whole of the drawing.
      return { ...piece, wobble, ...(filled(part) && { paintBox: wholeBox(part, { w, h }) }) };
    });
    if (apart !== null) this.paths(apart, pieces, parts, block, layer.id, line);
    return pieces;
  }

  /** Gives the parts of a drawing what `each path` says of every one of them, at its turn. */
  private paths({ stmt, lines }: Lines<UnitsStmt>, pieces: readonly Layer[], parts: readonly SvgPart[], block: Block, key: string, line: LineLook): void {
    this.findings.back(stmt.span, stmt.copy);
    const starts = this.starts(stmt, Math.max(1, pieces.length), block, key);
    if (starts === undefined || pieces.length === 0) {
      // There is nothing to say them of, and what is wrong with them is said all the same.
      const [turn, own] = [{ i: 0, n: 1, delay: 0 }, { ...block, last: {} }];
      this.movesOf(lines, turn, own, key, {}, DRAWING);
      for (const paint of ["fill", "stroke"] as const) this.colourOf(lines, turn, own, UNPAINTED, key, paint, DRAWING);
    }
    if (starts === undefined) return;
    const takes = { fill: thoseWith(parts, "fill"), stroke: thoseWith(parts, "stroke") };
    pieces.forEach((piece, i) => {
      const part = parts[i]!;
      const { t0, delay } = starts[i]!;
      const own: Block = { ...block, t0, start: round(t0), last: {} };
      const turn: Turn = { i, n: pieces.length, delay };
      this.statement(piece.id, stmt, own.start, own.end);
      // For one of them it is told what the lines came to: the others differ from it, and there may be hundreds.
      if (i === 0) this.statements[piece.id]!.became = this.cameTo(lines, turn, DRAWING);
      const moves = this.movesOf(lines, turn, own, piece.id, {}, DRAWING);
      if (part.opacity < 1 && moves.opacity !== undefined) moves.opacity = timesAsMuch(moves.opacity, part.opacity);
      piece.start = own.start;
      piece.tracks = { ...piece.tracks, ...moves };
      for (const paint of ["fill", "stroke"] as const) {
        const bare = paint === "stroke" && piece.fill === null && part.fill !== null;
        const said = takes[paint](part) || bare ? this.colourOf(lines, turn, own, piece, key, paint, DRAWING) : null;
        if (said === null) continue;
        const kept = <T>(all: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(all).filter(([name]) => !name.startsWith(paint)));
        piece.tracks = { ...kept(piece.tracks), ...said.tracks };
        piece.colors = { ...kept(piece.colors), ...said.colors };
        if (paint === "fill") Object.assign(piece, { fill: said.fill, paintBox: piece.paintBox ?? wholeBox(part, this.tree.drawings.get(key)!) });
        else piece.stroke = said.stroke && { ...said.stroke, ...linesOfFile(part), ...line };
      }
    });
    this.recordOwn(lines, block, DRAWING);
  }

  /** What the letters in the rows of a picture stand for: the fill, which is the element's own, and after it the keys. Null is a letter without a colour of its own accord. */
  private keys(stmt: ElementStmt): Map<string, Paint | null> {
    const colors = new Map<string, Paint | null>([[FILLED, { kind: "solid", color: [1, 1, 1, 1] }]]);
    const written = new Map<string, Span>();
    for (const s of stmt.body) {
      if (s.kind !== "key") continue;
      this.findings.at(s.span, s.copy);
      for (const { name, nameSpan, color: value } of s.entries) {
        const before = written.get(name);
        if (before !== undefined) {
          this.report("E305", nameSpan, `"${name}" already has a colour on ${lineOf(before, nameSpan)}`);
          continue;
        }
        written.set(name, nameSpan);
        const color = isNone(value) ? null : this.color(value, `the colour of "${name}"`);
        // With one that is wrong, and has been reported, the letter is known all the same.
        colors.set(name, color === null || color === undefined ? null : { kind: "solid", color });
      }
    }
    return colors;
  }

  /** Paints a layer that has only one colour in that one. */
  private repaint(layer: Layer, fill: Paint): void {
    layer.fill = fill;
    layer.colors = {};
    layer.tracks = Object.fromEntries(Object.entries(layer.tracks).filter(([name]) => !isPaintTrack(name)));
  }

  private crowded = false;
  /** Whether a piece has no room for this many layers more. It is said of the first element that this is so for. */
  private noRoom(stmt: ElementStmt, count: number, why: string): boolean {
    if (this.tree.byId.size + count <= MAX_LAYERS) return false;
    if (!this.crowded) this.report("E209", stmt.span, `the piece has more than 20,000 layers: ${why}, and every copy of a loop has them all`);
    return (this.crowded = true);
  }

  /** Makes the layer of an element the group that its pieces are in. What it is painted with is on those. */
  private inPieces(layer: Layer, size: { w: number; h: number }): void {
    this.tree.drawings.set(layer.id, size);
    Object.assign(layer, { kind: "group", shape: null, fill: null, stroke: null, colors: {}, wobble: null });
    layer.tracks = Object.fromEntries(Object.entries(layer.tracks).filter(([name]) => !isPaintTrack(name)));
  }

  /** What a `wobble` comes to; null for one that bends nothing, or that is wrong. `place` is what it belongs to, whose drawing it stays wherever that is moved to in the script. */
  protected wobbling(p: PropStmt, spec: PropertySpec, place: string): Layer["wobble"] {
    const [amount, size = BENDS] = this.numbers(spec, p.chain.start) ?? [];
    if (amount === undefined) return null;
    if (size < LEAST_BEND) {
      this.report("E209", p.chain.start[1]!.span, `the bends of a "wobble" are at least ${LEAST_BEND}px long`);
      return null;
    }
    const every = p.every && this.period(p.every, 'each drawing of a "wobble" is there for longer than zero');
    if (p.every !== undefined && every === undefined) return null;
    if (amount === 0) return null;
    return { amount, size, every: tidy(every ?? 0), seed: Math.floor(2 ** 31 * new Random(this.seed, `${place} wobble`).next()) };
  }
}
