/**
 * What gives things a place among others: a row, a stack, a grid and a ring, a
 * panel that hugs what is in it, and `pin`.
 *
 * Built on texts.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). The arithmetic is in layout.ts, and how large
 * something is in measure.ts. A child gets a slot: that its middle is there,
 * and what the child itself says of its place counts from it.
 */
import { correction } from "../diagnostics.js";
import { type ElementStmt, type LayoutKind, type PropStmt, type Scalar, type Span, type Value } from "../syntax/ast.js";
import type { Layer, Track } from "../timeline/ir.js";
import type { Box } from "../timeline/path.js";
import { restPosition } from "../timeline/placement.js";
import { gridSlots, ringAngles, rowSlots, stackSlots, type Align, type Cell, type Laid } from "./layout.js";
import { isPinned } from "./measure.js";
import type { Motion } from "./motion.js";
import { suggest } from "./names.js";
import { PIN_POINTS, PROPERTIES, type PropertySpec } from "./properties.js";
import { Texts } from "./texts.js";
import type { Block } from "./times.js";
import { tidy, type NumberKind } from "./units.js";

const ALIGN: readonly Align[] = ["start", "center", "end", "baseline"];
const FACES = ["up", "out", "camera"] as const;

/** What the header of a layout says, worked out. What a kind has nothing of is as if it were not written. */
interface Arrangement {
  kind: LayoutKind;
  gap: readonly [x: number, y: number];
  align: Align;
  cols: number;
  cell: { w: number; h: number } | null;
  start: number | null;
  arc: number;
  face: (typeof FACES)[number];
}

/** Where an element is pinned: to the sides, and up and down, from -1 to 1. */
export type PinPoint = readonly [x: number, y: number];

/** The points in the words of the language. */
const POINT_NAMES: readonly string[] = [...Object.keys(PIN_POINTS), "top left", "top right", "bottom left", "bottom right"];
const POINTS = "center, top, bottom, left, right, or a corner such as top left";
export const pointName = ([x, y]: PinPoint): string => [["top", "", "bottom"][y + 1]!, ["left", "", "right"][x + 1]!].filter((word) => word !== "").join(" ") || "center";

const NOTHING: Box = { x: 0, y: 0, w: 0, h: 0 };

/** A track with a number added to every value it has. */
const shifted = (track: Track, by: number): Track => ({
  ...track,
  // Along a curve the keys say how far, and not where.
  keys: track.curve === undefined ? track.keys.map((k) => ({ ...k, v: tidy(k.v + by) })) : track.keys,
  ...(track.curve && { curve: { at: track.curve.at, v: track.curve.v.map((v) => tidy(v + by)) } }),
});

export class Layouts extends Texts {
  private readonly arrangements = new Map<Layer, Arrangement>();
  /** The radius that the header of each ring says. */
  private readonly radii = new Map<Layer, number>();
  /** The space around what is in a panel that hugs. */
  private readonly margins = new Map<Layer, readonly [x: number, y: number]>();

  // ---- headers ----

  /** A size or a distance of a header; undefined, with a report, for one that is none or is below zero. */
  protected atLeastZero(value: Value, what: string): number | undefined {
    const n = this.number(value, "length", what);
    if (n === undefined || n >= 0) return n;
    this.report("E209", value.span, `${what} cannot be negative`);
    return undefined;
  }

  /** Reads the header of a layout. The places are given when all that is in it is there. */
  protected arrangement(stmt: ElementStmt, layer: Layer, kind: LayoutKind): void {
    const { gap, align, cell, start, arc, face } = stmt.layout ?? {};
    const out: Arrangement = { kind, gap: [0, 0], align: "center", cols: 1, cell: null, start: null, arc: 360, face: "up" };
    if (gap !== undefined) {
      const x = this.number(gap[0]!, "length", `the gap of a ${kind}`);
      const y = gap[1] === undefined ? x : this.number(gap[1], "length", `the gap of a ${kind}`);
      if (x !== undefined && y !== undefined) out.gap = [x, y];
    }
    if (align !== undefined) out.align = this.word(align, kind === "stack" ? ALIGN.filter((a) => a !== "baseline") : ALIGN, "align") ?? "center";
    if (cell !== undefined) {
      const w = this.atLeastZero(cell[0]!, "the width of a cell");
      const h = w === undefined ? undefined : this.atLeastZero(cell[1]!, "the height of a cell");
      if (w !== undefined && h !== undefined) out.cell = { w, h };
    }
    if (start !== undefined) out.start = this.number(start, "angle", "the start of a ring") ?? null;
    if (arc !== undefined) out.arc = this.number(arc, "angle", "the arc of a ring") ?? 360;
    if (face !== undefined) out.face = this.word(face, FACES, "face") ?? "up";
    const [first] = stmt.args as Scalar[];
    if (kind === "grid" && first !== undefined) {
      const cols = this.number(first, "number", "the number of columns");
      if (cols !== undefined && Number.isInteger(cols) && cols >= 1) out.cols = cols;
      else if (cols !== undefined) this.report("E209", first.span, "a grid has a whole number of columns, 1 or more");
    }
    if (kind === "ring" && first !== undefined) this.radii.set(layer, this.atLeastZero(first, "the radius of a ring") ?? 0);
    this.arrangements.set(layer, out);
  }

  /** Reads the margins of a panel that hugs what is in it. */
  protected hug(stmt: ElementStmt, layer: Layer): void {
    const x = this.atLeastZero(stmt.args[0]!, "the space in a panel that hugs");
    const y = stmt.args[1] === undefined ? x : this.atLeastZero(stmt.args[1], "the space in a panel that hugs");
    this.margins.set(layer, [x ?? 0, y ?? 0]);
  }

  // ---- places ----

  /** Gives what is in a group its place, once all of it is there, and a panel that hugs that its size. `point` is where the group itself is pinned. */
  protected arrange(layer: Layer, point: PinPoint | null): void {
    const arrangement = this.arrangements.get(layer);
    if (arrangement !== undefined) this.giveSlots(layer, arrangement);
    const margin = this.margins.get(layer);
    if (margin !== undefined && layer.shape?.kind === "rect") {
      const box = this.tree.contents(layer) ?? NOTHING;
      layer.shape = { ...layer.shape, w: tidy(box.w + 2 * margin[0]), h: tidy(box.h + 2 * margin[1]) };
      this.shift(layer, -(box.x + box.w / 2), -(box.y + box.h / 2));
    }
    if (point !== null && layer.shape === null) this.hold(layer, point);
  }

  private giveSlots(layer: Layer, { kind, gap, align, cols, cell, start, arc, face }: Arrangement): void {
    const children = this.tree.childrenOf(layer).filter((child) => !isPinned(child));
    const boxes = children.map((child) => this.tree.measure(child) ?? NOTHING);
    const infos = children.map((child) => (Object.hasOwn(this.statements, child.id) ? this.statements[child.id] : undefined));
    let box: Box;
    if (kind === "ring") {
      const angles = ringAngles(children.length, start, arc).map((angle) => tidy(angle));
      children.forEach((child, i) => {
        const [x, y] = middle(boxes[i]!);
        child.slot = { ring: angles[i]!, face, ...(x !== 0 && { x: tidy(-x) }), ...(y !== 0 && { y: tidy(-y) }) };
        if (infos[i] !== undefined) infos[i].slot = { n: i + 1, ring: angles[i]! };
      });
      box = this.tree.contents(layer) ?? NOTHING;
    } else {
      const cells = boxes.map(({ y, w, h }, i): Cell => {
        const base = align === "baseline" ? this.tree.baseline(children[i]!) : null;
        return { w, h, base: base === null ? null : base - y };
      });
      const laid: Laid = kind === "row" ? rowSlots(cells, gap[0], align) : kind === "stack" ? stackSlots(cells, gap[0], align) : gridSlots(cells, cols, gap[0], gap[1], cell);
      children.forEach((child, i) => {
        const [slot, [x, y]] = [laid.slots[i]!, middle(boxes[i]!)];
        child.slot = { x: tidy(slot.x - x), y: tidy(slot.y - y), z: 0, rotate: 0 };
        if (infos[i] !== undefined) infos[i].slot = { n: i + 1, x: tidy(slot.x), y: tidy(slot.y) };
      });
      box = { x: tidy(-laid.w / 2), y: tidy(-laid.h / 2), w: tidy(laid.w), h: tidy(laid.h) };
      this.tree.laid.set(layer.id, box);
    }
    const own = Object.hasOwn(this.statements, layer.id) ? this.statements[layer.id] : undefined;
    if (own !== undefined) own.layout = { kind, of: children.length, w: box.w, h: box.h };
  }

  /** Moves all that is in a group but what is pinned there. */
  private shift(group: Layer, dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    for (const child of this.tree.childrenOf(group)) {
      const { slot, tracks } = child;
      if (isPinned(child) || (slot !== null && "ring" in slot)) continue;
      // Where a line stands is what its points say, for as long as nothing else does.
      const [x, y] = restPosition(child, 0, 0);
      const from = slot ?? { x: saysNothing(tracks.posX) ? x : 0, y: saysNothing(tracks.posY) ? y : 0, z: 0, rotate: 0 };
      child.slot = { ...from, x: tidy(from.x + dx), y: tidy(from.y + dy) };
    }
    const laid = this.tree.laid.get(group.id);
    if (laid !== undefined) this.tree.laid.set(group.id, { ...laid, x: tidy(laid.x + dx), y: tidy(laid.y + dy) });
  }

  /**
   * Has a pinned group stand where a rect with the same box would: the point of its box that it is pinned by becomes the
   * group's own, so that it grows and turns from there. The children of a ring cannot be moved off its middle, so there
   * the ring moves.
   */
  private hold(layer: Layer, [px, py]: PinPoint): void {
    const box = this.tree.measure(layer);
    if (box === null) return;
    const [x, y] = [box.x + ((px + 1) / 2) * box.w, box.y + ((py + 1) / 2) * box.h];
    if (this.arrangements.get(layer)?.kind !== "ring") return this.shift(layer, -x, -y);
    const { pinX, pinY } = layer.tracks;
    layer.tracks = { ...layer.tracks, ...(pinX && { pinX: shifted(pinX, -x) }), ...(pinY && { pinY: shifted(pinY, -y) }) };
  }

  // ---- pin ----

  /** The point that a `pin` line names with its first words, and how many of them it takes; undefined, with a report, when they name none. */
  private pointIn(values: readonly Value[], at: Span): { point: PinPoint; words: number } | undefined {
    const of = (value: Value | undefined): { name: string; way: PinPoint | undefined } | undefined => {
      const v = value && (value.kind === "ident" && Object.hasOwn(PIN_POINTS, value.name) ? value : this.deref(value));
      return v?.kind === "ident" ? { name: v.name, way: Object.hasOwn(PIN_POINTS, v.name) ? PIN_POINTS[v.name] : undefined } : undefined;
    };
    const [first, second] = [of(values[0]), of(values[1])];
    if (values[0]?.kind === "lost") return undefined;
    if (first === undefined) {
      this.report("E110", values[0]?.span ?? at, `"pin" takes a point first: ${POINTS}; and then how far that is from the edges, as in "pin top left 40px"`);
      return undefined;
    }
    if (first.way === undefined) {
      this.report("E209", values[0]!.span, `"pin" takes a point: ${POINTS}; "${first.name}" is not one`, correction(values[0]!.span, suggest(first.name, POINT_NAMES)));
      return undefined;
    }
    if (second === undefined) return { point: first.way, words: 1 };
    // A name for a number is a distance, and what is wrong with any other is for whoever reads distances to say.
    if (second.way === undefined) return { point: first.way, words: 1 };
    const [[ax, ay], [bx, by]] = [first.way, second.way];
    // One of the two says where it is to the sides, and the other how high.
    if ((ax === 0) !== (bx === 0) && (ay === 0) !== (by === 0)) return { point: [ax + bx, ay + by], words: 2 };
    this.report("E209", values[1]!.span, `there is no point "${first.name} ${second.name}": the points are ${POINT_NAMES.slice(0, -1).join(", ")} and ${POINT_NAMES.at(-1)!}`);
    return undefined;
  }

  /**
   * A `pin` line. The element is placed by the point of itself that is pinned, and its place is that point of the
   * nearest panel, or of the frame, moved inwards by what is written. `before` is the point of an earlier `pin` of the
   * same element, which has to be the same: from one point to another there is no way.
   */
  protected pin(p: PropStmt, spec: PropertySpec, layer: Layer, block: Block, before: PinPoint | null): { motion: Motion; point: PinPoint } | undefined {
    const found = this.pointIn(p.chain.start, p.span);
    if (found === undefined) return undefined;
    const { point, words } = found;
    if (before !== null && (before[0] !== point[0] || before[1] !== point[1])) {
      this.report("E209", p.chain.start[0]!.span, `this element is pinned by its ${pointName(before)} already, and the point of a "pin" cannot change: only its distances can`);
      return undefined;
    }
    const { panel } = block;
    const motion = this.animation(p, block, {
      tuple: (values) => this.distances(spec, point, values === p.chain.start ? values.slice(words) : values, block, layer),
      tracks: () => [...spec.tracks!, ...(panel === undefined ? [] : spec.shares!)],
      isAngle: () => false,
      smooth: () => true,
      ...(panel !== undefined && { extra: [panel.w, panel.h] }),
    });
    return motion && { motion, point };
  }

  /** What the tracks of a `pin` have for its distances: how far the point is from where the element would stand without a place, and in a panel the shares of that. */
  private distances(spec: PropertySpec, point: PinPoint, values: readonly Value[], block: Block, layer: Layer): number[] | undefined {
    if (values.some((v) => v.kind === "lost")) return undefined;
    const name = pointName(point);
    const word = values.find((v) => v.kind === "ident" && Object.hasOwn(PIN_POINTS, v.name));
    if (word !== undefined) {
      this.report("E110", word.span, 'the point of a "pin" cannot change, so a step has only distances, as in "pin top left 0px -> 40px"');
      return undefined;
    }
    const edges = point.filter((side) => side !== 0).length;
    if (values.length > edges) {
      this.report("E110", values[edges]!.span, edges === 0 ? 'the center touches no edge, so there is no distance from one: a "pos" next to the "pin" moves it from there'
        : edges === 1 ? `"pin ${name}" takes one distance, that from the ${name} edge: a "pos" next to it moves it to the side`
        : `"pin" takes ${spec.usage}: this value is one too many`);
      return undefined;
    }
    const pixels: number[] = [];
    const shares: number[] = [];
    for (const axis of [0, 1] as const) {
      const [side, kind] = [point[axis], axis === 0 ? "lengthX" : "lengthY"] as const;
      // One distance counts for both edges of a corner.
      const value = side === 0 ? undefined : (values[edges === 2 ? axis : 0] ?? values[0]);
      let [far, share] = [0, 0];
      if (value !== undefined) {
        const read = this.distance(spec, value, kind, block);
        if (read === undefined) return undefined;
        [far, share] = read;
      }
      // Without a panel it is the frame, whose size is known; and what stands in nothing counts from the frame's corner.
      const whole = axis === 0 ? this.width : this.height;
      const edge = block.panel === undefined ? (side / 2) * whole + (layer.parent === null ? whole / 2 : 0) : 0;
      pixels.push(tidy(edge - side * far));
      shares.push(tidy(side / 2 - side * share));
    }
    return block.panel === undefined ? pixels : [...pixels, ...shares];
  }

  /** One distance: its pixels, and in a panel the share of that. */
  private distance(spec: PropertySpec, value: Value, kind: NumberKind, block: Block): readonly [far: number, share: number] | undefined {
    if (block.panel !== undefined) return this.withShares({ ...spec, slots: [kind] }, 1, [value]) as [number, number] | undefined;
    const far = this.number(value, kind, '"pin"');
    return far === undefined ? undefined : [far, 0];
  }

  /**
   * What the tracks have that say where something pinned is, or how wide a ring is, when no line says anything of them:
   * the point itself, without a distance, and the radius in the ring's header. Undefined for any other track.
   */
  protected laidAtRest(layer: Layer, track: string, point: PinPoint | null, block: Block): number | undefined {
    if (track === "radius") return this.radii.get(layer);
    const spec = point === null ? undefined : PROPERTIES.find((s) => s.name === "pin")!;
    const i = spec === undefined ? -1 : [...spec.tracks!, ...spec.shares!].indexOf(track);
    return i < 0 ? undefined : this.distances(spec!, point!, [], block, layer)![i];
  }
}

const middle = ({ x, y, w, h }: Box): [x: number, y: number] => [x + w / 2, y + h / 2];
/** Whether a track leaves the value what it is without one. */
const saysNothing = (track: Track | undefined): boolean => track === undefined || track.keys.length === 0;
