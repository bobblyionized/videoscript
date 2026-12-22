/**
 * The elements: from the header of a thing that is drawn, and the properties
 * under it, to a layer of the timeline.
 *
 * Built on motion.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It owns the list of layers, and the count that gives
 * an element without an ID its name.
 */
import { correction } from "../diagnostics.js";
import type { BgStmt, ElementStmt, PropStmt, Scalar, Span, StrValue, Value } from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import type { Effect, EffectKind, Layer, RGBA } from "../timeline/ir.js";
import { around, isPanel, pictureKind } from "../timeline/picture.js";
import { restPosition } from "../timeline/placement.js";
import { effectTracks, isEffect } from "./effects.js";
import { Motions, type Motion } from "./motion.js";
import { suggest } from "./names.js";
import { isFontFile } from "./paths.js";
import { ALIGNMENTS, BLEND_MODES, LAYER_TRACKS, isOldSwitch, type PropertySpec } from "./properties.js";
import { put } from "./scope.js";
import { SLACK, round, type Block, type Counter } from "./times.js";
import { tidy, type NumberKind } from "./units.js";
import { describeValue, isNone } from "./values.js";

const DEFAULT_FONT = "Inter";
/** A text's default size, as a percent of the frame's height. */
const DEFAULT_TEXT_PERCENT = 8;
const DEFAULT_WEIGHT = 700;
/** The first part of the ID of an element outside every scene, as a scene's name is for the elements inside it. */
export const TOP = "top";

/** The lines about one effect on an element. */
interface EffectLines {
  motions: Motion[];
  /** The line that says there is none. */
  none: PropStmt | null;
}

export class Elements extends Motions {
  private readonly counter: Counter = { elements: 0, backdrops: 0 };
  /** Top-level backdrops come first in the timeline, so that a scene's own backdrop is always drawn over them. */
  protected readonly globalBackdrops: Layer[] = [];
  protected readonly layers: Layer[] = [];

  private newLayer(id: string, block: Block, parent: string | null): Layer {
    return {
      id, kind: "group", parent, scene: block.scene?.info.name ?? null, of: null, words: null, start: block.start, end: block.end,
      shape: null, text: null, source: null, fill: null, stroke: null, tracks: {}, slot: null,
      anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true, step: null, fixed: false, z: 0,
      clip: false, flat: false, mask: null, effects: [],
    };
  }

  /** `bg PAINT`: a layer that fills the frame for as long as its block lasts. */
  protected backdrop(stmt: BgStmt, block: Block): void {
    const counter = block.scene?.counter ?? this.counter;
    // Counted whether or not it has an ID of its own, so that naming one backdrop does not rename the others.
    const number = ++counter.backdrops;
    const id = stmt.id ?? `${block.scene?.info.name ?? TOP}/bg${number}`;
    this.statement(id, stmt, block.start, block.end);
    const fill = this.paint(stmt.paint, '"bg"');
    // `bg none` paints nothing, so it is no layer.
    if (fill === undefined || fill === null) return;
    const layer = this.newLayer(id, block, null);
    layer.kind = "backdrop";
    layer.fill = fill;
    (block.scene === null ? this.globalBackdrops : this.layers).push(layer);
  }

  protected element(stmt: ElementStmt, parent: Block, parentId: string | null): void {
    const counter = parent.scene?.counter ?? this.counter;
    // Every element is counted, named or not, so that naming one does not renumber the rest.
    const number = ++counter.elements;
    const id = stmt.id ?? `${parent.scene?.info.name ?? TOP}/${number}`;
    const block = this.bounds(stmt, parent);
    const layer = this.newLayer(id, block, parentId);
    this.header(stmt, layer);
    this.layers.push(layer);
    this.statement(id, stmt, block.start, block.end);
    this.properties(stmt, layer, block);
    if (stmt.element !== "group" && stmt.element !== "panel") return;
    const within: Block = { ...block, holder: stmt.element, inPanel: parent.inPanel === true || stmt.element === "panel" };
    for (const child of stmt.body) {
      if (child.kind === "element") this.element(child, within, id);
    }
  }

  /** The masks that were asked for. They are looked up when every element is there, since a mask may be written after what it covers. */
  private readonly masks: { layer: Layer; stmt: PropStmt; name: string; at: Span; invert: boolean }[] = [];

  /** The element that a statement names, as `mask` does; `undefined` when there is none. */
  protected elementNamed(name: string, _from: PropStmt): Layer | undefined {
    return this.layers.find((layer) => layer.id === name) ?? this.globalBackdrops.find((layer) => layer.id === name);
  }

  /** The names an author can use for an element. One that the compiler made (`logo/2`) cannot be written. */
  protected elementNames(): string[] {
    return this.layers.map((layer) => layer.id).filter((id) => !id.includes("/"));
  }

  /** Puts the masks on their layers, those that can be drawn. */
  protected readMasks(): void {
    const byId = new Map(this.layers.map((layer) => [layer.id, layer] as const));
    const asked = this.masks.flatMap((m) => {
      const mask = this.elementNamed(m.name, m.stmt);
      if (mask === undefined) {
        const example = `ellipse 200 200  #${m.name}`;
        this.unknownName("E201", m.at, `there is no element called "${m.name}": a mask is another element, by the ID at the end of its line, as in "${example}"`, m.name, this.elementNames());
        return [];
      }
      const { layer } = m;
      const inside = (what: Layer, group: Layer): boolean => around(what, byId, (g) => g === group) !== null;
      let problem: string | undefined;
      if (mask.kind === "backdrop") problem = `"${m.name}" is a background, which covers everything: a mask is an element`;
      else if (mask === layer) problem = "an element cannot be the mask of itself";
      else if (inside(layer, mask)) problem = `"${m.name}" is around this element: a mask stands beside what it covers, not around it`;
      else if (inside(mask, layer)) problem = `"${m.name}" is inside what it would cover: write it beside the ${isPanel(layer) ? "panel" : "group"}, not in it`;
      else if (mask.start >= layer.end || layer.start >= mask.end) problem = `"${m.name}" and this element are never there at the same time, so nothing of this element would be seen`;
      if (problem !== undefined) {
        this.report("E209", m.at, problem);
        return [];
      }
      return [{ ...m, mask }];
    });
    const ids = new Set(asked.map(({ mask }) => mask.id));
    // A mask makes a picture of its group, so whose picture an element is in is known only when all the masks are.
    for (const { layer, mask, invert } of asked) layer.mask = { layer: mask.id, invert };
    const home = (layer: Layer): Layer | null => around(layer, byId, (group) => pictureKind(group, ids) !== null);
    for (const { layer, mask, name, at } of asked) {
      if (home(layer) !== home(mask)) {
        layer.mask = null;
        this.report("E209", at, `"${name}" is not in the same picture as this element: a panel, a flat group and a group with a mask are pictures of their own, and a mask has to be in the same one as what it covers`);
        continue;
      }
      let next: Layer | undefined = mask;
      for (let i = 0; next !== undefined && next !== layer && i < asked.length; i++) next = next.mask === null ? undefined : byId.get(next.mask.layer);
      if (next !== layer) continue;
      layer.mask = null;
      this.report("E209", at, `"${name}" and this element are masks of each other: one of them has to be drawn by itself`);
    }
  }

  /** When an element starts and ends: its parent's bounds, unless `at` and `for` say otherwise. */
  private bounds(stmt: ElementStmt, parent: Block): Block {
    let { t0, t1, sound } = parent;
    const home = parent.holder !== undefined ? `the ${parent.holder} it is in` : this.where(parent);
    if (stmt.at !== undefined) {
      const t = this.time(stmt.at, parent, '"at"');
      if (t === undefined) sound = false;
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
    const start = round(t0);
    const end = round(t1);
    if (sound && (start > parent.end || end > parent.end)) {
      const over = start > parent.end ? "starts" : "ends";
      this.report("E302", stmt.span, `this element ${over} after ${home} ends (frame ${over === "starts" ? start : end}, and the end is frame ${parent.end})`);
      sound = false;
    } else if (sound && start >= end) {
      this.report("E303", (stmt.duration ?? stmt.at ?? stmt).span, "this element lasts no frames at all");
      sound = false;
    }
    return { t0, t1: Math.max(t0, t1), start, end: Math.max(start, end), scene: parent.scene, kind: "element", inPanel: parent.inPanel === true, sound };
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
      case "panel": {
        const w = size(args[0], "the width of a panel");
        const h = size(args[1], "the height of a panel");
        layer.shape = { kind: "rect", w, h, radius: stmt.radius === undefined ? 0 : size(stmt.radius, "the radius of a panel") };
        layer.clip = layer.flat = true;
        return;
      }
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
    // `blur on` is what `motionblur on` was called before `blur` was a soft focus.
    const props = stmt.body.filter((s): s is PropStmt => s.kind === "prop").map((p) => (isOldSwitch(p.name, p.chain.start) ? { ...p, name: "motionblur", old: true } : p));
    // A fill that is only ever one paint is a fact about the layer. One that steps or moves is four tracks, and then every fill statement is.
    const movingFill = props.some((p) => p.name === "fill" && (p.chain.steps.length > 0 || p.chain.at !== undefined));
    const motions: Motion[] = [];
    const fixed = new Map<string, PropStmt>();
    /** The lines about each effect, in the order in which the first of each is written: that in which they act. */
    const effects = new Map<EffectKind, EffectLines>();
    let stroke: { color: RGBA; width: number } | null = null;
    let dash: number[] | null = null;

    for (const p of props) {
      const spec = this.property(p, stmt.element);
      if (spec !== undefined && isEffect(spec.name)) {
        const m = this.effectLine(p, spec, spec.name, block, effects);
        if (p.id !== undefined) this.statement(p.id, p, m === undefined ? block.start : round(m.t0), block.end);
        continue;
      }
      if (spec !== undefined && spec.tracks !== null && (spec.name !== "fill" || movingFill)) {
        const m = this.motion(p, spec, block);
        if (m !== undefined) motions.push(m);
        if (p.id !== undefined) this.statement(p.id, p, m === undefined ? block.start : round(m.t0), block.end);
        continue;
      }
      if (p.id !== undefined) this.statement(p.id, p, block.start, block.end);
      if (spec === undefined) continue;
      if (p.chain.steps.length > 0 || p.chain.at !== undefined) {
        this.report("E212", p.nameSpan, `"${p.name}" is fixed for the whole element: it cannot change over time`);
        continue;
      }
      const first = fixed.get(p.name);
      if (first !== undefined) {
        this.report("E305", p.span, `"${p.name}" is already set on line ${first.span.line}`);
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
        case "motionblur": {
          const on = this.count(spec, values) ? this.word(values[0]!, ["on", "off"] as const, "motionblur") : undefined;
          if (on === undefined) break;
          layer.motionBlur = on === "on";
          if (!("old" in p)) break;
          const { line, col, endLine, endCol } = p.nameSpan;
          this.report("W408", p.nameSpan, `the switch for motion blur is "motionblur ${on}": "blur" is a soft focus now, and takes pixels`, {
            suggestion: "motionblur", fix: { line, col, endLine, endCol, text: "motionblur" },
          });
          break;
        }
        case "fill": {
          const paint = this.count(spec, values) ? this.paint(values[0]!, '"fill"') : undefined;
          if (paint !== undefined) layer.fill = paint;
          break;
        }
        case "stroke": {
          if (values.length === 1 && isNone(values[0])) break;
          if (!this.count(spec, values)) break;
          const color = this.color(values[0]!, 'the colour of "stroke"');
          const width = color === undefined ? undefined : this.number(values[1]!, "length", 'the width of "stroke"');
          if (color === undefined || width === undefined) break;
          if (width < 0) this.report("E209", values[1]!.span, "the width of a stroke cannot be negative");
          else stroke = { color, width };
          break;
        }
        case "dash":
          dash = this.numbers(spec, values) ?? null;
          break;
        case "clip":
        case "flat": {
          const on = this.count(spec, values) ? this.word(values[0]!, ["on", "off"] as const, spec.name) : undefined;
          if (on !== undefined) layer[spec.name] = on === "on";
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
          this.masks.push({ layer, stmt: p, name: name!.name, at: name!.span, invert });
          break;
        }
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
        case "color": {
          const color = this.count(spec, values) ? this.color(values[0]!, '"color"') : undefined;
          if (color !== undefined && layer.text !== null) layer.text.color = color;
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

    // A text draws its own stroke, with the text; a shape's stroke is the layer's, and carries the dashes.
    if (stroke !== null && layer.text !== null) layer.text.stroke = stroke;
    else if (stroke !== null) layer.stroke = { color: stroke.color, width: stroke.width, dash };

    layer.effects = [...effects].flatMap(([kind, { motions: lines }]) => this.effect(kind, lines, block));
    layer.tracks = this.tracksOf(motions, LAYER_TRACKS, block, (track) => this.atRest(layer, track));
    const { fillR, fillG, fillB, fillA } = layer.tracks;
    if (fillR !== undefined && fillG !== undefined && fillB !== undefined && fillA !== undefined) {
      // The colour the tracks start from, so that the layer reads the same with and without them.
      layer.fill = { kind: "solid", color: [fillR.keys[0]!.v, fillG.keys[0]!.v, fillB.keys[0]!.v, fillA.keys[0]!.v] };
    }
  }

  /** One line about an effect, put with the others about it. `none` is for an element that is to have none, and stands alone. */
  private effectLine(p: PropStmt, spec: PropertySpec, kind: EffectKind, block: Block, effects: Map<EffectKind, EffectLines>): Motion | undefined {
    let lines = effects.get(kind);
    if (lines === undefined) effects.set(kind, (lines = { motions: [], none: null }));
    const { start, steps, at } = p.chain;
    if ([start, ...steps.map((step) => step.values)].some((values) => values.length === 1 && isNone(values[0]))) {
      const [first] = lines.motions;
      const before = lines.none ?? first?.stmt;
      if (steps.length > 0 || at !== undefined) this.report("E212", p.nameSpan, `"${kind} none" is for the whole element: for ${kind === "glow" ? "a glow" : `a ${kind}`} that comes in later, let its numbers grow from 0px, or give the line that has it an "at"`);
      else if (before !== undefined) this.report("E305", p.span, `"${kind}" is already set on line ${before.span.line}`);
      else lines.none = p;
      return undefined;
    }
    if (lines.none !== null) {
      this.report("E305", p.span, `"${kind}" is already set on line ${lines.none.span.line}`);
      return undefined;
    }
    const m = this.motion(p, spec, block);
    if (m !== undefined) lines.motions.push(m);
    return m;
  }

  /** The effect that some lines make together: its numbers, those of them that change as tracks, and the colour that all the lines have to agree on. */
  private effect(kind: EffectKind, lines: readonly Motion[], block: Block): Effect[] {
    const motions = this.inOrder(lines);
    const [first] = motions;
    if (first === undefined) return [];
    const colorOf = (values: readonly Value[]): RGBA | null => this.effectTuple(this.property(first.stmt, "group")!, kind, values)?.color ?? null;
    const color = colorOf(first.stmt.chain.start);
    for (const { stmt } of motions) {
      const other = [stmt.chain.start, ...stmt.chain.steps.map((step) => step.values)].find((values) => JSON.stringify(colorOf(values)) !== JSON.stringify(color));
      if (other === undefined) continue;
      this.report("E212", other.find((value) => this.deref(value)?.kind !== "num")?.span ?? stmt.span, `the colour of a ${kind} stays the same: what can change over time is its numbers`);
      return [];
    }
    const values = first.keys[0]!.v;
    const names = effectTracks(kind);
    const tracks: Effect["tracks"] = {};
    for (const [name, track] of Object.entries(this.tracksOf(motions, names, block, (name) => values[names.indexOf(name)]!))) {
      if (track.keys.some((key) => key.v !== track.keys[0]!.v)) tracks[names.indexOf(name)] = track;
    }
    // One value and a time: until then there is nothing. A line that moves has its first value from the start, as every property has.
    const from = first.step && round(first.t0) > block.start ? round(first.t0) : 0;
    return [{ kind, values: [...values], tracks, colors: color === null ? [] : [color], every: 0, seed: 0, from }];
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
      case "fillR":
      case "fillG":
      case "fillB":
      case "fillA": {
        // A panel has no fill until it says so.
        const color: RGBA = layer.fill !== null && layer.fill.kind === "solid" ? layer.fill.color : [1, 1, 1, isPanel(layer) ? 0 : 1];
        return color["RGBA".indexOf(track[4]!)]!;
      }
      default:
        return 0;
    }
  }
}
