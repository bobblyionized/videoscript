/**
 * The elements: from the header of a thing that is drawn, and the properties
 * under it, to a layer of the timeline.
 *
 * Built on texts.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It owns the list of layers, and the count that gives
 * an element without an ID its name.
 */
import { MAX_LAYERS } from "../expand/expand.js";
import type { BgStmt, ElementStmt, IdentValue, PropStmt, Scalar, Span, StrValue, Value } from "../syntax/ast.js";
import type { Layer } from "../timeline/ir.js";
import { around, isPanel, pictureKind } from "../timeline/picture.js";
import { restPosition } from "../timeline/placement.js";
import type { EffectLines } from "./effect-lines.js";
import { EFFECTS, isEffect } from "./effects.js";
import type { Text } from "./glyphs.js";
import { Numbers, TOP, fullId } from "./ids.js";
import type { Added, Motion } from "./motion.js";
import { LETTER_LINE, PAINTED, type Painted } from "./paints.js";
import { ALIGNMENTS, BLEND_MODES, EM_PROPERTIES, LAYER_TRACKS, isOldSwitch, type PropertySpec } from "./properties.js";
import { put } from "./scope.js";
import { Texts, changesIn } from "./texts.js";
import { SLACK, nearOf, noted, round, type Block, type Counter } from "./times.js";
import { tidy, type NumberKind } from "./units.js";
import { describeValue } from "./values.js";

/** How much the last copy of an echo has lost, when it does not say. */
const FADES = 0.8;

/** What `bg` takes, as if it were a property of what it draws. */
const BACKDROP: PropertySpec = { name: "bg", scope: "element", elements: [], usage: "PAINT", slots: ["paint"], min: 1, tracks: null, painted: true };

export class Elements extends Texts {
  private readonly unnamed = new Numbers();
  /** How many backdrops the top level has had. */
  private readonly counter: Counter = { backdrops: 0 };
  /** Top-level backdrops come first in the timeline, so that a scene's own backdrop is always drawn over them. */
  protected readonly globalBackdrops: Layer[] = [];
  protected readonly layers: Layer[] = [];

  private newLayer(id: string, block: Block, parent: string | null): Layer {
    return {
      id, kind: "group", parent, scene: block.scene?.info.name ?? null, of: null, words: null, start: block.start, end: block.end,
      shape: null, source: null, fill: null, paintBox: null, stroke: null, tracks: {}, colors: {}, slot: null,
      anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true, step: null, fixed: false, z: 0,
      clip: false, flat: false, mask: null, effects: [], wipe: null, film: null, echo: null, wobble: null,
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
    this.seeded(layer, id);
    (block.scene === null ? this.globalBackdrops : this.layers).push(layer);
    this.tree.add(layer);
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
    const layer = this.newLayer(id, block, parentId);
    const text = this.header(stmt, layer);
    this.add(layer);
    this.statement(id, stmt, block.start, block.end);
    this.properties(stmt, layer, block, text);
    this.seeded(layer, id);
    if (text !== null) for (const piece of this.letters(stmt, text, layer, block)) this.add(piece);
    if (stmt.element !== "group" && stmt.element !== "panel") return;
    const within: Block = { ...block, holder: stmt.element, panel: (stmt.element === "panel" ? this.tree.sizeOf(layer) : null) ?? parent.panel };
    for (const child of stmt.body) {
      if (child.kind === "element") this.element(child, within, id);
    }
  }

  /** Where the echoes are written. */
  private readonly echoes = new Map<Layer, PropStmt>();
  /** The masks that were asked for. They are looked up when every element is there, since a mask may be written after what it covers. */
  private readonly masks: { layer: Layer; stmt: PropStmt; name: IdentValue; invert: boolean }[] = [];

  /** The element that a statement names, as `mask` does, or the background; `undefined` when there is none. */
  protected elementNamed(name: IdentValue, by: PropStmt): Layer | undefined {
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
      for (let one: Layer | undefined = layer; one !== undefined; one = one.parent === null ? undefined : byId.get(one.parent)) {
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
        this.report("E209", at, `"${name}" is not in the same picture as this element: a panel, a flat group and a group that has a mask or is one are pictures of their own, and a mask has to be in the same one as what it covers`);
        continue;
      }
      let next: Layer | undefined = mask;
      for (let i = 0; next !== undefined && next !== layer && i < asked.length; i++) next = next.mask === null ? undefined : byId.get(next.mask.layer);
      if (next !== layer) continue;
      layer.mask = null;
      this.report("E209", at, `"${name}" and this element are masks of each other: one of them has to be drawn by itself`);
    }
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
    return { t0, t1: Math.max(t0, t1), start, end: Math.max(start, end), scene: parent.scene, kind: "element", panel: parent.panel, sound, last: {} };
  }

  /** What the header of an element says it is: a shape with its numbers, a text, which comes back as it is until its properties say more, or an image. */
  private header(stmt: ElementStmt, layer: Layer): Text | null {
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
        return null;
      case "panel": {
        const w = size(args[0], "the width of a panel");
        const h = size(args[1], "the height of a panel");
        layer.shape = { kind: "rect", w, h, radius: stmt.radius === undefined ? 0 : size(stmt.radius, "the radius of a panel") };
        layer.clip = layer.flat = true;
        return null;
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
    }
    // Every shape is filled white until it says otherwise.
    layer.kind = "shape";
    layer.fill = { kind: "solid", color: [1, 1, 1, 1] };
    return null;
  }

  /** The properties written under an element: the fixed ones go on the layer, or on the text that will be one, the rest become tracks. */
  private properties(stmt: ElementStmt, layer: Layer, block: Block, text: Text | null): void {
    const motions: Motion[] = [];
    const added: Added[] = [];
    const fixed = new Map<string, PropStmt>();
    /** What is painted and changes. One statement on a property that does makes every one of them a part of that. */
    const painted = new Map<string, Painted[]>();
    const effects: EffectLines = new Map();
    let dash: number[] | null = null;

    let additions = 0;
    for (const s of stmt.body) {
      if (s.kind === "moveProp") {
        const more = this.moveProp(s, stmt.element, block, `${layer.id} ${additions++}`);
        if (more !== undefined) added.push(more);
      }
      // Only a style can bring it to something else than a text.
      if (s.kind === "em" && text === null) {
        this.findings.at(s.span, s.copy);
        this.report("E212", s.span, `"em" says how the marked words of a text look, and this is a ${stmt.element}`);
      }
      if (s.kind !== "prop") continue;
      this.findings.at(s.span, s.copy);
      // `blur on` is what `motionblur on` was called before `blur` was a soft focus.
      const isOld = isOldSwitch(s.name, s.chain.start);
      const p: PropStmt = isOld ? { ...s, name: "motionblur" } : s;
      const id = p.id && fullId(p.copy, p.id);
      const spec = this.property(p, stmt.element);
      const paints = spec?.painted && changesIn(stmt.body, p.name);
      if (spec !== undefined && (spec.tracks !== null || paints)) {
        let m: { t0: number } | undefined;
        if (paints) {
          const one = this.painted(p, spec, block);
          if (one !== undefined) painted.set(p.name, [...(painted.get(p.name) ?? []), one]);
          m = one?.motion;
        } else if (isEffect(spec.name)) m = this.effectLine(p, spec, spec.name, block, effects);
        else {
          const one = this.motion(p, spec, block);
          if (one !== undefined) motions.push(one);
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

    layer.tracks = this.tracksOf(motions, LAYER_TRACKS, block, (track) => this.atRest(layer, track), added);
    for (const name of painted.size === 0 ? [] : PAINTED) this.paintLayer(layer, painted.get(name) ?? [], block);
    if (layer.stroke !== null) Object.assign(layer.stroke, { dash }, text !== null && LETTER_LINE);
    layer.effects = this.effects(effects, block, layer.id);
  }

  /** `echo N every D [fade P]`: so many copies of the element, each as it was that much earlier than the one before it. */
  private echo({ every, fade }: PropStmt, spec: PropertySpec, values: readonly Value[]): Layer["echo"] {
    const [count] = this.numbers(spec, values) ?? [];
    if (count === undefined || every === undefined) return null;
    if (!Number.isInteger(count)) {
      this.report("E209", values[0]!.span, `"echo" is ${spec.rangeText}`);
      return null;
    }
    const apart = this.duration(every, '"every"');
    const lost = fade === undefined ? FADES : this.number(fade, "percent", '"fade"');
    if (apart === undefined || lost === undefined) return null;
    if (!(apart > 0)) this.report("E209", every.span, "each copy of an echo is some time behind the next one: more than zero");
    else if (lost < 0 || lost > 1) this.report("E209", fade!.span, 'the "fade" of an echo, which is how much of it the last copy has lost, is between 0% and 100%');
    else return { count, every: tidy(apart), fade: lost };
    return null;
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
