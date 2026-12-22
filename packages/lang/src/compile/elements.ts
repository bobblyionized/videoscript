/**
 * The elements: from the header of a thing that is drawn, and the properties
 * under it, to a layer of the timeline.
 *
 * Built on paints.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It owns the list of layers, and the count that gives
 * an element without an ID its name.
 */
import { correction } from "../diagnostics.js";
import type { BgStmt, ElementStmt, PropStmt, Scalar, Span, StrValue, Value } from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import type { Layer } from "../timeline/ir.js";
import { restPosition } from "../timeline/placement.js";
import type { Added, Motion } from "./motion.js";
import { lineOf } from "./findings.js";
import { Numbers, TOP, fullId } from "./ids.js";
import { suggest } from "./names.js";
import { Paints, type Painted } from "./paints.js";
import { isFontFile } from "./paths.js";
import { ALIGNMENTS, BLEND_MODES, LAYER_TRACKS, type PropertySpec } from "./properties.js";
import { put } from "./scope.js";
import { SLACK, nearOf, noted, round, type Block, type Counter } from "./times.js";
import { tidy, type NumberKind } from "./units.js";
import { describeValue } from "./values.js";

const DEFAULT_FONT = "Inter";
/** A text's default size, as a percent of the frame's height. */
const DEFAULT_TEXT_PERCENT = 8;
const DEFAULT_WEIGHT = 700;
/** What `bg` takes, as if it were a property of what it draws. */
const BACKDROP: PropertySpec = { name: "bg", scope: "element", elements: [], usage: "PAINT", slots: ["paint"], min: 1, tracks: null, painted: true };
/** The properties with a colour in them, in the order their tracks are written in. */
const PAINTED: readonly string[] = ["fill", "color", "stroke", "shadow"];

export class Elements extends Paints {
  private readonly unnamed = new Numbers();
  /** How many backdrops the top level has had. */
  private readonly counter: Counter = { backdrops: 0 };
  /** Top-level backdrops come first in the timeline, so that a scene's own backdrop is always drawn over them. */
  protected readonly globalBackdrops: Layer[] = [];
  protected readonly layers: Layer[] = [];

  private newLayer(id: string, block: Block, parent: string | null): Layer {
    return {
      id, kind: "group", parent, scene: block.scene?.info.name ?? null, of: null, words: null, start: block.start, end: block.end,
      shape: null, text: null, source: null, fill: null, stroke: null, shadow: null, tracks: {}, colors: {}, slot: null,
      anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true, step: null, fixed: false, z: 0,
      clip: false, flat: false, mask: null, effects: [],
    };
  }

  /** `bg PAINT`: a layer that fills the frame for as long as its block lasts, and may change in that time. */
  protected backdrop(stmt: BgStmt, block: Block): void {
    this.findings.at(stmt.span, stmt.copy);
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
    (block.scene === null ? this.globalBackdrops : this.layers).push(layer);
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

  /** When an element starts and ends: its parent's bounds, unless `at` and `for` or `until` say otherwise. `line` is what `<` and `>` count from. */
  private bounds(stmt: ElementStmt, parent: Block, line: Span): Block {
    let { t0, t1, sound } = parent;
    const near = stmt.at === undefined && stmt.until === undefined ? undefined : nearOf(parent, "element", line);
    // Only a group has elements in it.
    const home = parent.kind === "element" ? "the group it is in" : this.where(parent);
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
    return { t0, t1: Math.max(t0, t1), start, end: Math.max(start, end), scene: parent.scene, kind: "element", sound, last: {} };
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
        layer.words = layer.text.text;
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

  /** The properties written under an element: the fixed ones go on the layer, the rest become tracks. */
  private properties(stmt: ElementStmt, layer: Layer, block: Block): void {
    const motions: Motion[] = [];
    const added: Added[] = [];
    const fixed = new Map<string, PropStmt>();
    /** What is painted and changes. One statement on a property that does makes every one of them a part of that. */
    const painted = new Map<string, Painted[]>();
    const changes = (p: PropStmt): boolean => p.chain.steps.length > 0 || p.chain.at !== undefined;
    let dash: number[] | null = null;

    let additions = 0;
    for (const p of stmt.body) {
      if (p.kind === "moveProp") {
        const more = this.moveProp(p, stmt.element, block, `${layer.id} ${additions++}`);
        if (more !== undefined) added.push(more);
      }
      if (p.kind !== "prop") continue;
      this.findings.at(p.span, p.copy);
      const id = p.id && fullId(p.copy, p.id);
      const spec = this.property(p, stmt.element);
      const paints = spec?.painted && stmt.body.some((q) => q.kind === "prop" && q.name === p.name && changes(q));
      if (spec !== undefined && (spec.tracks !== null || paints)) {
        let m: { t0: number } | undefined;
        if (paints) {
          const one = this.painted(p, spec, block);
          if (one !== undefined) painted.set(p.name, [...(painted.get(p.name) ?? []), one]);
          m = one?.motion;
        } else {
          const one = this.motion(p, spec, block);
          if (one !== undefined) motions.push(one);
          m = one;
        }
        if (id !== undefined) this.statement(id, p, m === undefined ? block.start : round(m.t0), block.end, stmt.element);
        continue;
      }
      if (id !== undefined) this.statement(id, p, block.start, block.end, stmt.element);
      if (spec === undefined) continue;
      if (changes(p)) {
        this.report("E212", p.nameSpan, `"${p.name}" is fixed for the whole element: it cannot change over time`);
        continue;
      }
      const first = fixed.get(p.name);
      if (first !== undefined) {
        this.report("E305", p.span, `"${p.name}" is already set on ${lineOf(first.span, p.span)}`);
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
        case "fill":
        case "stroke":
        case "shadow":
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
        case "dash":
          dash = this.numbers(spec, values) ?? null;
          break;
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

    layer.tracks = this.tracksOf(motions, LAYER_TRACKS, block, (track) => this.atRest(layer, track), added);
    for (const name of painted.size === 0 ? [] : PAINTED) this.paintLayer(layer, painted.get(name) ?? [], block);
    if (layer.stroke !== null) layer.stroke.dash = dash;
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

  /** The value a track has when nothing is written on it: what a step starts from. These are the defaults `placement.ts` and `recipe.ts` use. */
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
      default:
        return 0;
    }
  }
}
