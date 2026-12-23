/**
 * The elements: from the header of a thing that is drawn, and the properties
 * under it, to a layer of the timeline.
 *
 * Built on drawings.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It owns the list of layers, and the count that gives
 * an element without an ID its name.
 */
import { MAX_LAYERS } from "../expand/expand.js";
import { holdsOthers, isLayout, type BgStmt, type ElementStmt, type IdentValue, type PropStmt, type Scalar, type Span, type StmtBase, type StrValue, type TimeExpr, type Value } from "../syntax/ast.js";
import type { Layer } from "../timeline/ir.js";
import { goesWith } from "../timeline/echo.js";
import { around, isPanel, masksOf, pictureKind } from "../timeline/picture.js";
import { pathBounds } from "../timeline/path.js";
import { isGiven, restPosition } from "../timeline/placement.js";
import { Drawings } from "./drawings.js";
import type { EffectLines } from "./effect-lines.js";
import { EFFECTS, isEffect } from "./effects.js";
import { WAYS, isWay, type Body, type Passes, type Ways } from "./entrances.js";
import type { Text } from "./glyphs.js";
import { Numbers, TOP, fullId } from "./ids.js";
import { pointName, type PinPoint } from "./layouts.js";
import type { Added, Motion } from "./motion.js";
import { PAINTED, type LineLook, type Painted } from "./paints.js";
import { pressTexts } from "./pieces.js";
import { ALIGNMENTS, BLEND_MODES, EM_PROPERTIES, LAYER_TRACKS, PLACE_TRACKS, isOldSwitch, type PropertySpec } from "./properties.js";
import { put } from "./scope.js";
import { changesIn } from "./lettering.js";
import { SLACK, nearOf, noted, round, type Block, type Counter } from "./times.js";
import { tidy, type NumberKind } from "./units.js";
import { describeValue } from "./values.js";

/** With more lines than this a burst is a disc. */
const MOST_RAYS = 512;

/** How much the last copy of an echo has lost, when it does not say. */
const FADES = 0.8;

/** What `bg` takes, as if it were a property of what it draws. */
const BACKDROP: PropertySpec = { name: "bg", scope: "element", elements: [], usage: "PAINT", slots: ["paint"], min: 1, tracks: null, painted: true };

/** Something that goes round or under something else. What that is may be written after it, so it gets its place when every element is there. */
export interface Beside {
  stmt: ElementStmt;
  layer: Layer;
  /** The group it is in, which goes where the other goes. */
  home: Layer;
}

/** An element whose `pos` goes to something by its name. Where that is comes out when every element has a place, so its own tracks for it are made last. */
export interface Led {
  layer: Layer;
  block: Block;
  /** All that is written of its place, also in numbers, and what is added to that. */
  motions: readonly Motion[];
  added: readonly Added[];
  atRest: (track: string) => number;
}

const isPinLine = (s: { kind: string }): boolean => s.kind === "prop" && (s as PropStmt).name === "pin";
/** Whether a line says where the element it is under stands. */
const isPlaceLine = (s: { kind: string }): boolean => isPinLine(s) || (s.kind === "prop" && (s as PropStmt).name === "pos");

export class Elements extends Drawings {
  private readonly unnamed = new Numbers();
  /** How many backdrops the top level has had. */
  private readonly counter: Counter = { backdrops: 0 };
  /** Top-level backdrops come first in the timeline, so that a scene's own backdrop is always drawn over them. */
  protected readonly globalBackdrops: Layer[] = [];
  protected layers: Layer[] = [];
  /** What lies over an element while it comes or goes as a whole. */
  protected laid: ReadonlyMap<Layer, readonly Layer[]> = new Map();
  protected readonly led: Led[] = [];

  private newLayer(id: string, block: Block, parent: string | null): Layer {
    const group = parent === null ? undefined : this.tree.byId.get(parent);
    return {
      id, kind: "group", parent, scene: block.scene?.info.name ?? null, of: null, words: null, start: block.start, end: block.end,
      shape: null, source: null, fill: null, paintBox: null, stroke: null, tracks: {}, colors: {}, slot: null,
      anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: group?.motionBlur ?? true, step: null, fixed: group?.fixed ?? false, z: group?.z ?? [],
      clip: false, flat: false, mask: null, effects: [], wipe: null, film: null, echo: null, wobble: null,
    };
  }

  /**
   * `bg PAINT`: a layer that fills the frame for as long as its block lasts, and may change in that time. One that does
   * not change and has an `at` comes then, over those before it.
   */
  protected backdrop(stmt: BgStmt, whole: Block): void {
    this.findings.at(stmt.span, stmt.copy);
    const block = stmt.chain.at !== undefined && stmt.chain.steps.length === 0 ? this.from(stmt.chain.at, stmt.span, whole) : whole;
    if (block === undefined) return;
    const counter = block.scene?.counter ?? this.counter;
    // Counted whether or not it has an ID of its own, so that naming one backdrop does not rename the others.
    const number = ++counter.backdrops;
    const id = stmt.id ?? `${block.scene?.info.name ?? TOP}/bg${number}`;
    this.statement(id, stmt, block.start, block.end);
    const { span, chain } = stmt;
    const layer = this.newLayer(id, block, null);
    layer.kind = "backdrop";
    if (chain.steps.length === 0) {
      const look = this.look(BACKDROP, chain.start);
      if (look !== undefined) this.lay(layer, look);
    } else {
      const moving = this.painted({ kind: "prop", name: "bg", nameSpan: { ...span, endCol: span.col + "bg".length }, chain, span }, BACKDROP, block);
      if (moving !== undefined) this.paintLayer(layer, [moving], block);
    }
    // `bg none` paints nothing, so it is no layer.
    if (layer.fill === null) return;
    this.seeded(layer, id);
    (block.scene === null ? this.globalBackdrops : this.layers).push(layer);
    this.tree.add(layer);
  }

  /** What is left of a block when a background comes in it. Undefined, with a report, when that is not in it. */
  private from(at: TimeExpr, line: Span, block: Block): Block | undefined {
    const t = this.time(at, block, '"at"', nearOf(block, "animation", line));
    noted(block, "animation", { t0: t ?? 0, t1: t ?? 0, line, sound: t !== undefined && block.sound, open: undefined, before: undefined });
    if (t === undefined) return undefined;
    if (block.sound && t <= block.t0 - SLACK) {
      this.report("E304", at.span, `a background cannot come before ${this.where(block)} starts`);
      return undefined;
    }
    return this.startsTooLate("a background", t, block, at.span) ? undefined : { ...block, start: Math.max(block.start, round(t)) };
  }

  private add(layer: Layer): void {
    this.layers.push(layer);
    this.tree.add(layer);
  }

  protected element(stmt: ElementStmt, parent: Block, parentId: string | null): void {
    // Asked for in any case, since an element with an ID is counted too.
    const number = this.unnamed.next(parent.scene?.info.name ?? null, stmt.copy);
    const id = stmt.id === undefined ? number : fullId(stmt.copy, stmt.id);
    // The head of a loop is a line of each copy it makes; everything else is of the copy it is in.
    const loop = Object.hasOwn(this.copies, id) && this.copies[id]!.n !== undefined;
    this.findings.at(stmt.span, loop ? id : stmt.copy);
    const line = loop ? this.copies[id]!.span : stmt.span;
    const block = this.bounds(stmt, parent, line);
    noted(parent, "element", { t0: block.t0, t1: block.t1, line, sound: block.sound, open: stmt.duration === undefined && stmt.until === undefined ? 'a "for"' : undefined, before: undefined });
    const beside = stmt.by !== undefined && stmt.by.word !== "hug";
    // What goes round something is in the group of that, and in no other.
    const layer = this.newLayer(id, block, beside ? null : parentId);
    // What has a slot counts from there. Which slot it is comes out when all of them are there.
    if (beside || (parent.holder !== undefined && isLayout(parent.holder) && !stmt.body.some(isPinLine))) layer.slot = { x: 0, y: 0, z: 0, rotate: 0 };
    const text = this.header(stmt, layer);
    // What goes round something counts from that, and what is pinned from the edge, wherever they are written.
    if (beside || stmt.body.some(isPinLine)) block.corner = undefined;
    const { corner } = block;
    // The points of a line are places as well.
    if (corner !== undefined && layer.shape?.kind === "line") {
      const { x1, y1, x2, y2 } = layer.shape;
      layer.shape = { kind: "line", x1: tidy(x1 + corner[0]), y1: tidy(y1 + corner[1]), x2: tidy(x2 + corner[0]), y2: tidy(y2 + corner[1]) };
    }
    if (beside) this.addBeside(stmt, layer, block);
    else this.add(layer);
    this.statement(id, stmt, block.start, block.end);
    if (corner !== undefined && Object.hasOwn(this.statements, id)) this.statements[id]!.corner = [corner[0], corner[1]];
    const lines: LineLook = text === null ? {} : text.line;
    const ways: Ways = { lines: new Map() };
    const point = this.properties(stmt, layer, block, text, lines, ways);
    if (point !== null && Object.hasOwn(this.statements, id)) this.statements[id]!.pin = pointName(point);
    // Before it is taken apart: every piece has its part of the one paint.
    this.seeded(layer, id);
    if (text !== null) {
      const { pieces, overs } = this.letters(stmt, text, layer, block, ways);
      pieces.forEach((piece) => this.add(piece));
      // What lies over the letters for a while is no part of the text: nothing makes room for it.
      this.layers.push(...overs);
    } else this.comesByItself(layer, block, ways);
    if (stmt.element === "pixels") for (const piece of this.inRows(stmt, layer, block)) this.add(piece);
    if (stmt.element === "svg") for (const piece of this.inParts(stmt, layer, block, lines, ways)) this.add(piece);
    if (!holdsOthers(stmt.element)) return;
    // A loop changes nothing about places. A copy that has one of its own is a group like any other, and what is in that counts from it.
    const through = loop && (parentId === null || parent.corner !== undefined) && !stmt.body.some(isPlaceLine);
    const within: Block = {
      ...block, holder: stmt.element, panel: (stmt.element === "panel" ? this.tree.sizeOf(layer) : null) ?? parent.panel,
      corner: through ? [-this.width / 2, -this.height / 2, 0] : undefined,
    };
    for (const child of stmt.body) {
      if (child.kind === "element") this.element(child, within, id);
    }
    this.arrange(layer, point);
  }

  protected readonly besides: Beside[] = [];
  /** It has its place among the layers, for it is drawn where it is written, and it is in no other group: it takes up nothing there. */
  private addBeside(stmt: ElementStmt, layer: Layer, block: Block): void {
    const home = this.newLayer(`${layer.id}:home`, block, null);
    home.of = layer.id;
    layer.parent = home.id;
    this.layers.push(home, layer);
    this.besides.push({ stmt, layer, home });
  }

  /** Has an element that is no text come and go as it is written. */
  private comesByItself(layer: Layer, block: Block, ways: Ways): void {
    const whole: Passes = {};
    for (const way of WAYS) if (ways[way] !== undefined) whole[way] = this.passOf(ways[way], block);
    if (whole.in === undefined && whole.out === undefined) return;
    this.turns([], { id: layer.id, each: {}, whole, marks: [], by: "letter", count: 0, marked: 0 }, block);
    this.goes(layer, block, whole);
  }

  /** The layers that something is drawn in which is no text: the parts of a drawing, the colours of a picture in rows, or itself. */
  private leavesOf(layer: Layer): readonly Layer[] {
    const pieces = this.tree.childrenOf(layer).filter((child) => child.of === layer.id);
    return pieces.length > 0 ? pieces : [layer];
  }

  /**
   * What comes and goes as a whole, now that it is known how large everything is and where it stands. What lies over an
   * element meanwhile is drawn right after it and all that is in it.
   */
  protected readEntrances(): void {
    const after = new Map<Layer, Layer[]>();
    for (const { layer, block, passes } of this.going) {
      const layout = this.tree.texts.get(layer.id);
      const far = Math.min(this.width, this.height) / 3;
      const box = this.tree.measure(layer);
      // A group with nothing in it.
      if (box === null) continue;
      const body: Body = layout !== undefined ? this.bodyOfText(layer, layout, far) : { layer, leaves: this.leavesOf(layer), box, type: null, index: 0, count: 1, far };
      const overs = this.comeAndGo(body, passes, block);
      if (overs.length > 0) after.set(layer, overs);
    }
    if (after.size === 0) return;
    this.laid = after;
    const { byId } = this.tree;
    const isIn = (what: Layer, group: Layer): boolean => around(what, byId, (g) => g === group) !== null;
    /** What is being gone through of those that have something over them, each in the one before it. */
    const open: Layer[] = [];
    const all: Layer[] = [];
    const close = (): void => void all.push(...after.get(open.pop()!)!);
    for (const layer of this.layers) {
      while (open.length > 0 && !isIn(layer, open.at(-1)!)) close();
      all.push(layer);
      if (after.has(layer)) open.push(layer);
    }
    while (open.length > 0) close();
    this.layers = all;
  }

  /** Where the echoes are written. */
  private readonly echoes = new Map<Layer, PropStmt>();
  /** Where it is written of something that it ignores the camera. */
  private readonly fixedBy = new Map<Layer, PropStmt>();
  /** The masks that were asked for. They are looked up when every element is there, since a mask may be written after what it covers. */
  private readonly masks: { layer: Layer; stmt: PropStmt; name: IdentValue; invert: boolean }[] = [];

  /** The element that a statement names, as `mask` does, or the background; `undefined` when there is none. */
  protected elementNamed(name: IdentValue, by: StmtBase): Layer | undefined {
    const id = this.find(name, by);
    return id === null ? undefined : this.tree.byId.get(id);
  }

  /**
   * Tells what a group stands on: how far below its own point the lower edge of all that is in it lies, and how high that
   * is. Only once everything has its place is it known.
   */
  protected readFeet(): void {
    for (const layer of this.layers) {
      if (layer.kind !== "group" || isPanel(layer)) continue;
      for (const { kind, values } of layer.effects) {
        if (EFFECTS[kind].onFoot !== true) continue;
        const box = this.tree.measure(layer);
        values.push(...(box === null ? [0, 0] : [round(box.y + box.h), box.h]));
      }
    }
  }

  /** Sees to it that a piece has no more layers with the copies of its echoes than it may have without. Each copy of a group has all the copies of what is in it. */
  protected readEchoes(): void {
    const { byId } = this.tree;
    let drawn = 0;
    for (const layer of this.echoes.size === 0 ? [] : this.layers) {
      let [times, nearest]: [number, Layer | null] = [1, null];
      for (let one: Layer | undefined = layer; one !== undefined; one = goesWith(one, byId)) {
        if (one.echo === null) continue;
        times *= one.echo.count + 1;
        nearest ??= one;
      }
      drawn += times;
      const stmt = nearest && this.echoes.get(nearest);
      if (drawn <= MAX_LAYERS || !stmt) continue;
      this.findings.back(stmt.span, stmt.copy);
      this.report("E209", stmt.span, "with all the copies of this echo the piece has more than 20,000 layers: each of them has everything again that is in the group");
      return;
    }
  }

  /** Says of what ignores the camera when it cannot: what is in a picture is seen as a part of that. Which groups are pictures is known when the masks are. */
  protected readFixed(): void {
    const { byId } = this.tree;
    const masks = masksOf(this.layers);
    for (const [layer, stmt] of this.fixedBy) {
      const picture = around(layer, byId, (group) => pictureKind(group, masks) !== null);
      if (picture === null || picture.fixed) continue;
      this.findings.back(stmt.span, stmt.copy);
      const what = `${isPanel(picture) ? "the panel" : "the group"}${isGiven(picture.id) ? ` "${picture.id}"` : ""}`;
      this.report("E212", stmt.nameSpan, `this element is in ${what}, which the camera sees as one picture: write "fixed on" for all of that, or put this element beside it`);
    }
  }

  /** Puts the masks on their layers, those that can be drawn. */
  protected readMasks(): void {
    const { byId } = this.tree;
    const asked = this.masks.flatMap(({ layer, stmt, name: named, invert }) => {
      this.findings.at(stmt.span, stmt.copy);
      const { name, span: at } = named;
      const mask = this.elementNamed(named, stmt);
      if (mask === undefined) {
        const example = `ellipse 200 200  #${name}`;
        this.unknownName("E201", at, `there is no element called "${name}": a mask is another element, by the ID at the end of its line, as in "${example}"`, name, this.elementNames(stmt));
        return [];
      }
      const inside = (what: Layer, group: Layer): boolean => around(what, byId, (g) => g === group) !== null;
      let problem: string | undefined;
      if (mask.kind === "backdrop") problem = `"${name}" is a background, which covers everything: a mask is an element`;
      else if (mask === layer) problem = "an element cannot be the mask of itself";
      else if (inside(layer, mask)) problem = `"${name}" is around this element: a mask stands beside what it covers, not around it`;
      else if (inside(mask, layer)) problem = `"${name}" is inside what it would cover: write it beside the ${isPanel(layer) ? "panel" : "group"}, not in it`;
      else if (mask.start >= layer.end || layer.start >= mask.end) problem = `"${name}" and this element are never there at the same time, so nothing of this element would be seen`;
      if (problem !== undefined) {
        this.report("E209", at, problem);
        return [];
      }
      return [{ layer, stmt, name, at, invert, mask }];
    });
    const ids = new Set(asked.map(({ mask }) => mask.id));
    // A mask makes a picture of its group, so whose picture an element is in is known only when all the masks are.
    for (const { layer, mask, invert } of asked) layer.mask = { layer: mask.id, invert };
    const home = (layer: Layer): Layer | null => around(layer, byId, (group) => pictureKind(group, ids) !== null);
    for (const { layer, mask, stmt, name, at } of asked) {
      this.findings.back(stmt.span, stmt.copy);
      if (home(layer) !== home(mask)) {
        layer.mask = null;
        this.report("E209", at, `"${name}" is not in the same picture as this element: a panel, a flat group, a group that has a mask or is one, and a group with an effect, a blur or a "wipe" are pictures of their own, and a mask has to be in the same one as what it covers`);
        continue;
      }
      let next: Layer | undefined = mask;
      for (let i = 0; next !== undefined && next !== layer && i < asked.length; i++) next = next.mask === null ? undefined : byId.get(next.mask.layer);
      if (next !== layer) continue;
      layer.mask = null;
      this.report("E209", at, `"${name}" and this element are masks of each other: one of them has to be drawn by itself`);
    }
    this.maskWithThem();
    pressTexts(this.layers, masksOf(this.layers));
  }

  /** What lies over an element is covered by the same mask; and what lies over a mask is no part of it, and not drawn either. */
  private maskWithThem(): void {
    const masks = masksOf(this.layers);
    const gone = new Set<Layer>();
    for (const [layer, overs] of this.laid) {
      for (const over of overs) {
        if (masks.has(layer.id)) gone.add(over);
        else if (layer.mask !== null) over.mask = { ...layer.mask };
      }
    }
    if (gone.size > 0) this.layers = this.layers.filter((layer) => !gone.has(layer));
  }

  /** When an element starts and ends: its parent's bounds, unless `at` and `for` or `until` say otherwise. `line` is what `<` and `>` count from. */
  private bounds(stmt: ElementStmt, parent: Block, line: Span): Block {
    let { t0, t1, sound } = parent;
    const near = stmt.at === undefined && stmt.until === undefined ? undefined : nearOf(parent, "element", line);
    const home = parent.holder !== undefined ? `the ${parent.holder} it is in` : this.where(parent);
    if (stmt.at !== undefined) {
      const t = this.time(stmt.at, parent, '"at"', near);
      if (t === undefined || this.waitsForEver(stmt.at, t, parent, near!)) sound = false;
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
    // An element of a scene that says until when it is there may still be there in the next one.
    const outlives = stmt.until !== undefined && parent.kind === "scene";
    const limit = outlives ? this.piece() : parent;
    if (stmt.until !== undefined) {
      const t = this.time(stmt.until, parent, '"until"', near);
      if (t === undefined) sound = false;
      else if (sound && round(t) <= round(t0) && round(t0) < parent.end) {
        this.report("E303", stmt.until.span, "this element is gone before it has begun");
        sound = false;
      } else t1 = t > limit.t1 && t < limit.t1 + SLACK ? limit.t1 : t;
    }
    const start = round(t0);
    const end = round(t1);
    if (sound && start > parent.end) {
      this.report("E302", stmt.span, `this element starts after ${home} ends (frame ${start}, and the end is frame ${parent.end})`);
      sound = false;
    } else if (sound && end > limit.end) {
      this.report("E302", stmt.span, `this element ends after ${outlives ? "the piece" : home} ends (frame ${end}, and the end is frame ${limit.end})`);
      sound = false;
    } else if (sound && start >= end) {
      this.report("E303", (stmt.duration ?? stmt.at ?? stmt).span, "this element lasts no frames at all");
      sound = false;
    }
    return { t0, t1: Math.max(t0, t1), start, end: Math.max(start, end), scene: parent.scene, kind: "element", panel: parent.panel, corner: parent.corner, sound, last: {} };
  }

  /** What the header of an element says it is: a shape with its numbers, a text, which comes back as it is until its properties say more, or an image. */
  private header(stmt: ElementStmt, layer: Layer): Text | null {
    const args = stmt.args;
    // What goes round or under something is as large as that, which places.ts sees to.
    const beside = stmt.by !== undefined && stmt.by.word !== "hug";
    let failed = false;
    /** A number from the header; 0, and no second report, once one has gone wrong. */
    const num = (value: Scalar | StrValue | undefined, kind: NumberKind, what: string): number => {
      if (failed || value === undefined) return 0;
      const n = this.number(value, kind, what);
      if (n === undefined) failed = true;
      return n ?? 0;
    };
    const size = (value: Scalar | StrValue | undefined, what: string): number => {
      if (failed || value === undefined) return 0;
      const n = this.atLeastZero(value, what);
      if (n === undefined) failed = true;
      return n ?? 0;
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
        return null;
      case "row":
      case "stack":
      case "grid":
      case "ring":
        this.arrangement(stmt, layer, stmt.element);
        return null;
      case "panel": {
        const hugs = stmt.by !== undefined;
        if (hugs) this.hug(stmt, layer);
        const w = hugs ? 0 : size(args[0], "the width of a panel");
        const h = hugs ? 0 : size(args[1], "the height of a panel");
        layer.shape = { kind: "rect", w, h, radius: stmt.radius === undefined ? 0 : size(stmt.radius, "the radius of a panel") };
        layer.clip = layer.flat = true;
        return null;
      }
      case "rect": {
        const w = beside ? 0 : size(args[0], "the width of a rect");
        const h = beside ? 0 : size(args[1], "the height of a rect");
        layer.shape = { kind: "rect", w, h, radius: stmt.radius === undefined ? 0 : size(stmt.radius, "the radius of a rect") };
        break;
      }
      case "ellipse": {
        const w = beside ? 0 : size(args[0], "the width of an ellipse");
        layer.shape = { kind: "ellipse", w, h: beside ? 0 : size(args[1], "the height of an ellipse") };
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
        if (beside) {
          layer.shape = { kind: "line", x1: 0, y1: 0, x2: 0, y2: 0 };
          break;
        }
        const x1 = num(args[0], "length", "x1");
        const y1 = num(args[1], "length", "y1");
        const x2 = num(args[2], "length", "x2");
        layer.shape = { kind: "line", x1, y1, x2, y2: num(args[3], "length", "y2") };
        break;
      }
      case "burst": {
        const lines = num(args[0], "number", "the number of lines");
        if (!failed && !(Number.isInteger(lines) && lines >= 1 && lines <= MOST_RAYS)) {
          this.report("E209", args[0]!.span, `a burst has a whole number of lines, from 1 to ${MOST_RAYS}`);
          failed = true;
        }
        const inner = size(args[1], "where the lines of a burst begin");
        layer.shape = { kind: "burst", count: failed ? 1 : lines, inner, outer: size(args[2], "where the lines of a burst end") };
        break;
      }
      case "pixels":
        // Its rows are read when its fill is known.
        layer.shape = { kind: "cells", size: size(args[0], "the size of a cell"), cols: 0, rows: 0, runs: [] };
        break;
      case "path":
        layer.shape = { kind: "path", d: (args[0] === undefined ? undefined : this.pathData(args[0])) ?? "" };
        break;
      case "text":
        layer.kind = "text";
        layer.fill = { kind: "solid", color: [1, 1, 1, 1] };
        return this.textOf(stmt);
      case "image": {
        layer.kind = "image";
        const arg = args[0];
        if (arg === undefined || arg.kind !== "ident") return null;
        const rec = this.images.get(arg.name);
        if (rec === undefined) {
          this.misspelt("E201", arg.span, `unknown image "${arg.name}": an image is declared at the top level, as image ${arg.name} = "path"`, arg.name, [...this.images.keys()]);
          return null;
        }
        rec.used = true;
        // Only an image that is drawn is listed, so nothing else is loaded.
        if (!Object.hasOwn(this.sources, rec.source.id)) put(this.sources, rec.source.id, { ...rec.source });
        layer.source = rec.source.id;
        return null;
      }
      case "svg":
        this.drawingNamed(stmt, layer, size);
        return null;
    }
    // Every shape is filled white until it says otherwise.
    layer.kind = "shape";
    layer.fill = { kind: "solid", color: [1, 1, 1, 1] };
    return null;
  }

  /**
   * The properties written under an element: the fixed ones go on the layer, or on the text that will be one, what is said of its lines in `line`, and how it comes and goes in `ways`; the rest become tracks. Gives back the
   * point that it is pinned by, or null.
   */
  private properties(stmt: ElementStmt, layer: Layer, block: Block, text: Text | null, line: LineLook, ways: Ways): PinPoint | null {
    const motions: Motion[] = [];
    const added: Added[] = [];
    const fixed = new Map<string, PropStmt>();
    /** What is painted and changes. One statement on a property that does makes every one of them a part of that. */
    const painted = new Map<string, Painted[]>();
    const effects: EffectLines = new Map();
    let pinned: PinPoint | null = null;
    const isPinned = stmt.body.some(isPinLine);

    let additions = 0;
    for (const s of stmt.body) {
      if (s.kind === "moveProp") {
        const taken = this.takenBy(stmt, s.name, false);
        if (taken !== undefined) {
          this.findings.at(s.span, s.copy);
          this.report("E212", s.nameSpan, taken);
          continue;
        }
        const more = this.moveProp(s, stmt.element, block, `${layer.id} ${additions++}`);
        if (more !== undefined) added.push(more);
      }
      if (isWay(s)) this.comes(s, stmt.element, block, ways);
      // Only a style can bring it to something else than a text.
      if ((s.kind === "em" || s.kind === "units") && text === null && !(s.kind === "units" && s.by === "path" && stmt.element === "svg")) {
        this.findings.at(s.span, s.copy);
        const what = s.kind === "em" ? '"em" says how the marked words of a text look' : s.by === "path" ? '"each path" says what each part of a drawing does' : `"each ${s.by}" says what each ${s.by} of a text does`;
        this.report("E212", s.span, `${what}, and this is a ${stmt.element}`);
      }
      if (s.kind !== "prop") continue;
      this.findings.at(s.span, s.copy);
      // `blur on` is what `motionblur on` was called before `blur` was a soft focus.
      const isOld = isOldSwitch(s.name, s.chain.start);
      const p: PropStmt = isOld ? { ...s, name: "motionblur" } : s;
      const id = p.id && fullId(p.copy, p.id);
      const spec = this.property(p, stmt.element);
      const taken = spec && this.takenBy(stmt, spec.name, isPinned);
      if (taken !== undefined) {
        this.report("E212", p.nameSpan, taken);
        continue;
      }
      const paints = spec?.painted && changesIn(stmt.body, p.name);
      if (spec !== undefined && (spec.tracks !== null || paints)) {
        let m: { t0: number } | undefined;
        if (paints) {
          const one = this.painted(p, spec, block);
          if (one !== undefined) painted.set(p.name, [...(painted.get(p.name) ?? []), one]);
          m = one?.motion;
        } else if (isEffect(spec.name)) m = this.effectLine(p, spec, spec.name, block, effects);
        else if (spec.name === "pin") {
          const pin = this.pin(p, spec, layer, block, pinned);
          if (pin !== undefined) {
            motions.push(pin.motion);
            pinned = pin.point;
          }
          m = pin?.motion;
        } else {
          const one = this.motion(p, spec, block, spec.name === "pos" ? block.corner : undefined, true);
          const held = one?.places === undefined ? undefined : this.heldBy(stmt, isPinned);
          if (held !== undefined) this.report("E212", p.nameSpan, held);
          else if (one !== undefined) motions.push(one);
          m = one;
        }
        if (id !== undefined) this.statement(id, p, m === undefined ? block.start : round(m.t0), block.end, stmt.element);
        continue;
      }
      if (id !== undefined) this.statement(id, p, block.start, block.end, stmt.element);
      if (spec === undefined) continue;
      if (!this.isFixed(p, fixed)) continue;
      const values = p.chain.start;
      if (text !== null && !spec.painted && EM_PROPERTIES.includes(spec.name)) {
        this.lettered(spec, values, text.look);
        continue;
      }
      switch (spec.name) {
        case "anchor": {
          const v = this.anchorOf(layer, stmt, spec, values);
          if (v !== undefined) [layer.anchorX, layer.anchorY] = [v[0]!, v[1]!];
          break;
        }
        case "blend": {
          const mode = this.count(spec, values) ? this.word(values[0]!, BLEND_MODES, "blend") : undefined;
          if (mode !== undefined) layer.blend = mode;
          break;
        }
        case "motionblur": {
          const on = this.count(spec, values) ? this.word(values[0]!, ["on", "off"] as const, "motionblur") : undefined;
          if (on === undefined) break;
          layer.motionBlur = on === "on";
          if (!isOld) break;
          const { line, col, endLine, endCol } = p.nameSpan;
          this.report("W408", p.nameSpan, `the switch for motion blur is "motionblur ${on}": "blur" is a soft focus now, and takes pixels`, {
            suggestion: "motionblur", fix: { line, col, endLine, endCol, text: "motionblur" },
          });
          break;
        }
        case "fill":
        case "stroke":
        case "color": {
          const look = this.look(spec, values);
          if (look !== undefined) this.lay(layer, look);
          break;
        }
        case "step": {
          const rate = this.numbers(spec, values);
          // A step is never shorter than a frame.
          if (rate !== undefined) layer.step = Math.max(1, tidy(this.fps / rate[0]!));
          break;
        }
        case "echo":
          layer.echo = this.echo(p, spec, values);
          this.echoes.set(layer, p);
          break;
        case "cap":
        case "join":
        case "dash":
        case "taper":
          this.lined(spec, values, line);
          break;
        case "wobble":
          layer.wobble = this.wobbling(p, spec, layer.id);
          break;
        case "clip":
        case "flat": {
          const on = this.count(spec, values) ? this.word(values[0]!, ["on", "off"] as const, spec.name) : undefined;
          if (on !== undefined) layer[spec.name] = on === "on";
          break;
        }
        case "decorative": {
          const on = this.count(spec, values) ? this.word(values[0]!, ["on", "off"] as const, "decorative") : undefined;
          if (on === "on" && Object.hasOwn(this.statements, layer.id)) this.statements[layer.id]!.decorative = true;
          break;
        }
        case "fixed": {
          const on = this.count(spec, values) ? this.word(values[0]!, ["on", "off"] as const, "fixed") : undefined;
          // What is in a group that ignores the camera ignores it, whatever is said of it.
          if (on !== "on") break;
          layer.fixed = true;
          this.fixedBy.set(layer, p);
          break;
        }
        case "zindex": {
          const level = this.numbers(spec, values);
          if (level !== undefined) layer.z = [...layer.z, level[0]!];
          break;
        }
        case "mask": {
          if (!this.count(spec, values)) break;
          const [name, how] = values;
          if (name!.kind !== "ident") {
            this.report("E204", name!.span, `"mask" takes the name of an element, the ID at the end of its line, not ${describeValue(name!)}`);
            break;
          }
          const invert = how !== undefined && how.kind === "ident" && how.name === "invert";
          if (how !== undefined && !invert) {
            const message = '"mask" takes the name of an element, and after it only "invert"';
            if (how.kind === "ident") this.misspelt("E209", how.span, message, how.name, ["invert"]);
            else this.report("E204", how.span, message);
            break;
          }
          this.masks.push({ layer, stmt: p, name: name!, invert });
          break;
        }
        case "align": {
          const align = this.count(spec, values) ? this.word(values[0]!, ALIGNMENTS, "align") : undefined;
          if (align !== undefined && text !== null) text.align = align;
          break;
        }
        case "leading":
        case "wrap":
        case "fit": {
          const v = this.numbers(spec, values);
          if (v !== undefined && text !== null) text[spec.name] = v[0]!;
          break;
        }
      }
    }

    this.drawnOnce(stmt.body.find((s) => s.kind === "prop" && s.name === "trim"), ways);
    // A group is held by its box, which is not known yet; anything else by its own point.
    if (pinned !== null && (layer.shape !== null || !holdsOthers(stmt.element))) [layer.anchorX, layer.anchorY] = [(pinned[0] + 1) / 2, (pinned[1] + 1) / 2];
    const atRest = (track: string): number => this.laidAtRest(layer, track, pinned, block) ?? this.atRest(layer, track, isPinned);
    const isLed = motions.some((m) => m.places !== undefined);
    layer.tracks = this.tracksOf(motions, isLed ? LAYER_TRACKS.filter((track) => !PLACE_TRACKS.includes(track)) : LAYER_TRACKS, block, atRest, added);
    if (isLed) {
      this.led.push({ layer, block, motions: motions.filter((m) => m.name === "pos"), added, atRest });
      this.tree.away.add(layer);
    }
    if (stmt.element === "ring") layer.tracks.radius ??= { keys: [{ f: block.start, v: this.laidAtRest(layer, "radius", null, block)! }] };
    for (const name of painted.size === 0 ? [] : PAINTED) this.paintLayer(layer, painted.get(name) ?? [], block);
    if (layer.stroke !== null) Object.assign(layer.stroke, line);
    layer.effects = this.effects(effects, block, layer.id);
    return pinned;
  }

  /**
   * The point an element is held by, as shares of its box: two numbers, or for a path the word `origin`. That is the point its
   * numbers count from, which is mostly outside the box. By its box a path is placed alone; by this point the paths of one
   * drawing keep the places to each other that their numbers give them.
   */
  private anchorOf(layer: Layer, { element }: ElementStmt, spec: PropertySpec, values: readonly Value[]): readonly number[] | undefined {
    const [first, more] = values;
    const word = first?.kind === "ident" && (more === undefined ? first.name === "origin" || !this.lets.has(first.name) : first.name === "origin" && !this.lets.has("origin")) ? first : undefined;
    if (word === undefined) return this.numbers(spec, values);
    if (word.name !== "origin") this.misspelt("E209", word.span, `"anchor" takes ${spec.usage}, and "${word.name}" is neither`, word.name, ["origin"]);
    else if (more !== undefined) this.report("E110", more.span, '"anchor origin" takes nothing more: this value is one too many');
    else if (layer.shape?.kind !== "path") {
      this.report("E212", word.span, `"origin" is the point that the numbers of a "path" count from, and ${element === "image" || element === "ellipse" || element === "svg" ? "an" : "a"} ${element} has none: give it X Y, in percent of its box`);
    } else if (layer.shape.d !== "") {
      const { x, y, w, h } = pathBounds(layer.shape.d);
      if (w > 0 && h > 0) return [tidy(-x / w), tidy(-y / h)];
      this.report("E212", word.span, 'this path is as thin as a line and has no box that a point could be a share of: write it as a "line", from X1 Y1 to X2 Y2');
    }
    return undefined;
  }

  /** Why a property cannot stand on this element, when something else on it says the same already. */
  private takenBy(stmt: ElementStmt, name: string, pinned: boolean): string | undefined {
    if (name === "anchor" && pinned) return 'a "pin" says already which point of the element is placed, and where: leave out the "anchor"';
    if (stmt.by?.word === "hug" && name === "size") return 'a panel that hugs is as large as what is in it: leave out the "size", or give it one in its header, as in "panel 300 200", in place of "hug"';
    if (stmt.by === undefined || stmt.by.word === "hug") return undefined;
    const what = `what goes ${stmt.by.word} something has its place and its size from that`;
    if (name === "size") return `${what}: the numbers after its name say how much larger it is, as in "${stmt.element} around ${stmt.by.name.name} 20px 10px"`;
    return name === "pin" ? `${what}: a "pos" moves it from there` : undefined;
  }

  /** Why an element cannot go to something by its name, when something else says already where it is. */
  private heldBy({ by }: ElementStmt, pinned: boolean): string | undefined {
    const numbers = 'only how far from there, in numbers, as in "pos 0px -20px"';
    if (pinned) return `a "pin" says where this element is, and a "pos" next to it ${numbers}`;
    return by === undefined || by.word === "hug" ? undefined : `what goes ${by.word} something has its place from that, and a "pos" says ${numbers}`;
  }

  /** `echo N every D [fade P] [taper P]`: so many copies of the element, each as it was that much earlier than the one before it. */
  private echo({ every, fade, taper }: PropStmt, spec: PropertySpec, values: readonly Value[]): Layer["echo"] {
    const [count] = this.numbers(spec, values) ?? [];
    if (count === undefined || every === undefined) return null;
    if (!Number.isInteger(count)) {
      this.report("E209", values[0]!.span, `"echo" is ${spec.rangeText}`);
      return null;
    }
    const apart = this.duration(every, '"every"');
    const lost = fade === undefined ? FADES : this.number(fade, "percent", '"fade"');
    const smaller = taper === undefined ? 0 : this.number(taper, "percent", '"taper"');
    if (apart === undefined || lost === undefined || smaller === undefined) return null;
    if (!(apart > 0)) this.report("E209", every.span, "each copy of an echo is some time behind the next one: more than zero");
    else if (lost < 0 || lost > 1) this.report("E209", fade!.span, 'the "fade" of an echo, which is how much of it the last copy has lost, is between 0% and 100%');
    else if (smaller < 0 || smaller > 1) this.report("E209", taper!.span, 'the "taper" of an echo, which is how much smaller the last copy is, is between 0% and 100%');
    else return { count, every: tidy(apart), fade: lost, taper: smaller };
    return null;
  }

  /** The value a track has when nothing is written on it: what a step starts from. These are the defaults `placement.ts` and `recipe.ts` use. */
  private atRest(layer: Layer, track: string, pinned: boolean): number {
    const shape = layer.shape;
    switch (track) {
      case "posX":
        return pinned ? 0 : restPosition(layer, this.width, this.height)[0];
      case "posY":
        return pinned ? 0 : restPosition(layer, this.width, this.height)[1];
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
      default:
        return 0;
    }
  }
}
