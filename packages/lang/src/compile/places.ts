/**
 * Places by name: where the element is that a line names, or a word of a text,
 * and what is made as large as it.
 *
 * Built on elements.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). `placeNamed` is the one way from a name to a box.
 * What goes round something, or runs under it, is given its place here, when
 * every element is there: the other may be written after it. It is put in a
 * group of its own, its home, that stands where the other stands and moves as it
 * does, beside it in the same picture.
 */
import type { IdentValue, StmtBase } from "../syntax/ast.js";
import type { Layer, Track, Tracks } from "../timeline/ir.js";
import type { Vec3 } from "../timeline/mat.js";
import type { Box } from "../timeline/path.js";
import { Elements, type Beside } from "./elements.js";
import { fullId } from "./ids.js";
import { boxAround, isPinned } from "./measure.js";
import { copyTrack } from "./motion.js";
import { unitsOf } from "./pieces.js";
import { tidy } from "./units.js";

/** Something that a name stands for. All of it counts from the point that its layer is placed by, without the layer's own scale and turn. */
export interface Place {
  layer: Layer;
  /** What it takes up: the lines of a text, or of a word in it, from top to bottom. */
  box: Box;
  /** The same with letters as they are drawn. */
  ink: Box;
  /** How much farther away its middle is than that point: nothing but for a group with something in it that is. */
  deep: number;
  /** What its letters stand on, for a text, a word, or a group with nothing else in it: how far down that is, from where to where the last line of them goes, and the size of the font. */
  line: { baseline: number; x: number; w: number; size: number } | null;
  /** The number of the word, for one. */
  word?: number;
}

/** What a thing hands on to what goes round it: where it is and how it shows, and nothing of how it looks. */
const HANDED_ON: readonly string[] = [
  "posX", "posY", "posZ", "posXShare", "posYShare", "pinX", "pinY", "pinXShare", "pinYShare", "scaleX", "scaleY", "rotate", "tiltX", "tiltY", "opacity",
  "dx", "dy", "dz", "dRotate", "dTiltX", "dTiltY", "dScale", "dOpacity",
];

/**
 * The space around a text, around one word of it, which has others beside it, and between letters and a line below, when
 * none is written: shares of the size of the font.
 */
const AROUND = 0.2;
const AROUND_WORD = 0.1;
const UNDER = 0.12;
/** The same for what has no letters: a share of the shorter side of the frame. */
const FREE = 0.012;

/** How far from the sides of a box an ellipse goes that runs through its corners, when it is as far from all four. */
function throughCorners(w: number, h: number): number {
  let [near, far] = [0, (Math.max(w, h) / 2) * (Math.SQRT2 - 1)];
  for (let i = 0; i < 40; i++) {
    const m = (near + far) / 2;
    if (Math.hypot(w / (w + 2 * m), h / (h + 2 * m)) > 1) near = m;
    else far = m;
  }
  return far;
}

/** A track whose every value is `by` times what it was, and then `plus` more; never below `least`. */
function reckoned(track: Track, by: number, plus: number, least = -Infinity): Track {
  const of = (v: number): number => tidy(Math.max(least, v * by + plus)) + 0;
  const { keys, curve, moves } = copyTrack(track);
  return {
    // Along a curve the keys say how far, and not how much.
    keys: curve === undefined ? keys.map((k) => ({ ...k, v: of(k.v) })) : keys,
    ...(curve && { curve: { at: curve.at, v: curve.v.map(of) } }),
    ...(moves && { moves: moves.map((m) => ({ ...m, amount: tidy(m.amount * by) })) }),
  };
}

/** The middle between two sides of a box. One that is off the point that a thing turns about by no more than the box may be is that point. */
const middleOf = (from: number, size: number): number => {
  const middle = tidy(from + size / 2);
  return Math.abs(middle) < 2e-3 ? 0 : middle;
};

export class Places extends Elements {
  // ---- from a name to a place ----

  /**
   * What a name stands for in the statement that uses it: an element, or word N of a text for `NAME.N` when no element is
   * called that. Undefined when it is none of them, with a report that says what `use` is ("around"). With `orPoint` a
   * group with nothing in it stands for its own point.
   */
  protected placeNamed(name: IdentValue, by: StmtBase, use: string, orPoint = false): Place | undefined {
    const layer = this.elementNamed(name, by);
    if (layer !== undefined) return this.placeOf(layer, name, use, orPoint);
    const [, whole, number] = /^(.+)\.(\d+)$/.exec(name.name) ?? [];
    if (whole !== undefined) {
      const text = this.elementNamed({ ...name, name: whole }, by);
      if (text !== undefined && this.isDrawing(text)) return this.partOf(text, whole, Number(number), name);
      if (text !== undefined) return this.wordOf(text, whole, Number(number), name);
      const first = this.find({ ...name, name: `${whole}.1` }, by);
      const n = first !== null && Object.hasOwn(this.copies, first) ? this.copies[first]!.n : undefined;
      if (n !== undefined) {
        this.report("E201", name.span, `there is no "${name.name}": "${whole}" has ${n === 1 ? "one copy" : `${n} copies`}`);
        return undefined;
      }
    }
    this.unknownName("E201", name.span, `there is no element called "${name.name}": "${use}" takes the ID at the end of an element's line, as in "rect 200 100  #${whole ?? name.name}"`, name.name, this.elementNames(by));
    return undefined;
  }

  private placeOf(layer: Layer, { name, span }: IdentValue, use: string, orPoint: boolean): Place | undefined {
    if (layer.kind === "backdrop") {
      this.report("E209", span, `"${name}" is a background, which covers everything: "${use}" takes an element`);
      return undefined;
    }
    const [box, ink] = [this.tree.measure(layer), this.tree.measure(layer, true)];
    if (box !== null && ink !== null) return { layer, box, ink, deep: this.tree.depth(layer), line: this.lineOf(layer) };
    const point: Box = { x: 0, y: 0, w: 0, h: 0 };
    if (orPoint) return { layer, box: point, ink: point, deep: 0, line: null };
    this.report("E209", span, `"${name}" has nothing in it that takes up room, so there is no place that "${use}" could go by`);
    return undefined;
  }

  private wordOf(layer: Layer, name: string, number: number, { span }: IdentValue): Place | undefined {
    const text = this.tree.texts.get(layer.id);
    const words = text === undefined ? [] : unitsOf(text, "word");
    const word = words[number - 1];
    if (text !== undefined && word !== undefined) {
      const at = (box: Box): Box => boxAround([{ ...box, x: box.x - layer.anchorX * text.width, y: box.y - layer.anchorY * text.height }])!;
      const letter = text.letters[word.from]!;
      const [box, ink] = [at(word.box), at(word.ink)];
      return { layer, box, ink, deep: 0, line: { baseline: tidy(text.lines[letter.line]!.baseline - layer.anchorY * text.height), x: ink.x, w: ink.w, size: text.sizes[letter.run]! }, word: number };
    }
    this.report("E201", span, text === undefined
      ? `there is no "${name}.${number}": "${name}" has no words, and no copies either`
      : `there is no word ${number} in "${name}": "${name}" has ${words.length === 0 ? "no words" : words.length === 1 ? "one word" : `${words.length} words`}`);
    return undefined;
  }

  private partOf(layer: Layer, name: string, number: number, { span }: IdentValue): Place | undefined {
    const parts = this.tree.childrenOf(layer);
    const part = parts[number - 1];
    const own = part && this.tree.measure(part);
    if (part !== undefined && own) {
      const box = this.tree.settled(part, layer, own);
      return { layer, box, ink: box, deep: 0, line: null };
    }
    this.report("E201", span, `there is no part ${number} in "${name}": the drawing has ${parts.length === 1 ? "one part" : `${parts.length} parts`}`);
    return undefined;
  }

  /** The middle of what a name stands for, from the point that its layer is placed by. Null when its size changes, and with it its middle. */
  protected middleOf(place: Place): Vec3 | null {
    const { box: { x, y, w, h }, deep } = place;
    return this.changes(place) ? null : [middleOf(x, w), middleOf(y, h), Math.abs(deep) < 2e-3 ? 0 : deep];
  }

  /** What the letters of an element stand on. */
  private lineOf(layer: Layer): Place["line"] {
    const text = this.tree.texts.get(layer.id);
    if (text !== undefined) {
      const last = unitsOf(text, "line").at(-1);
      if (last === undefined) return null;
      return {
        baseline: tidy(text.lines[text.letters[last.from]!.line]!.baseline - layer.anchorY * text.height),
        x: tidy(last.ink.x - layer.anchorX * text.width), w: last.ink.w, size: text.size,
      };
    }
    if (this.tree.sizeOf(layer) !== null) return null;
    const [child, ...others] = this.tree.childrenOf(layer).filter((l) => !isPinned(l));
    const own = child === undefined || others.length > 0 ? null : this.lineOf(child);
    if (own === null) return null;
    const { x, y, w } = this.tree.settled(child!, layer, { x: own.x, y: own.baseline, w: own.w, h: 0 });
    return { baseline: tidy(y), x: tidy(x), w: tidy(w), size: own.w > 0 ? (own.size * w) / own.w : own.size };
  }

  // ---- what goes round or under something ----

  /** Gives everything that goes round or under something its place. */
  protected readBesides(): void {
    const all = new Map(this.besides.map((one) => [one.layer.id, one] as const));
    const left = new Set(this.besides);
    /** Those that are waiting for the one they go round, from the first. */
    const open: Beside[] = [];
    /** Those that would go round each other, which have no place. */
    const looped = new Set<Beside>();
    const settle = (one: Beside): void => {
      left.delete(one);
      open.push(one);
      const { stmt, layer } = one;
      const { word, name } = stmt.by as { word: "around" | "under"; name: IdentValue };
      const id = this.find(name, stmt);
      const other = id === null ? undefined : all.get(id);
      if (other !== undefined && open.includes(other)) {
        // Said of the first of them only: with that one changed the others are right.
        for (const each of open.slice(open.indexOf(other))) looped.add(each);
        const first = other.stmt.by as { word: string; name: IdentValue };
        this.findings.at(other.stmt.span, other.stmt.copy);
        this.report("E209", first.name.span, other === one ? `an element cannot go ${word} itself` : `"${first.name.name}" and this element go round each other: one of them needs a size of its own`);
      } else if (other !== undefined && left.has(other)) settle(other);
      open.pop();
      this.findings.at(stmt.span, stmt.copy);
      this.tree.byId.set(one.home.id, one.home).set(layer.id, layer);
      if (looped.has(one)) return;
      // What had no name to go by has been reported already.
      const place = name.name === "" ? undefined : this.placeNamed(name, stmt, word);
      if (place === undefined) return;
      if (place.layer.start >= layer.end || layer.start >= place.layer.end) {
        this.report("E209", name.span, `"${name.name}" and this element are never there at the same time, so nothing of it would be seen`);
        return;
      }
      const info = Object.hasOwn(this.statements, layer.id) ? this.statements[layer.id] : undefined;
      if (info !== undefined) info.beside = { word, of: place.word === undefined ? place.layer.id : fullId(place.layer.id, `${place.word}`) };
      this.settleHome(one, place.layer);
      if (word === "around") this.goAround(one, place);
      else this.runUnder(one, place);
    };
    for (const one of this.besides) if (left.has(one)) settle(one);
  }

  /** The homes that have their place, each with what it stands by. */
  protected readonly homes: { home: Layer; what: Layer }[] = [];

  /** Has a home stand where something stands, for as long as it is there. How it moves comes later (see `handOn`). */
  private settleHome({ layer, home }: Beside, what: Layer): void {
    const { parent, scene, start, end, slot, step, fixed, z } = what;
    Object.assign(home, { parent, scene, start, end, step, fixed, z, slot: slot && { ...slot } });
    Object.assign(layer, { scene, fixed: fixed || layer.fixed, z: [...z, ...layer.z] });
    this.homes.push({ home, what });
  }

  /** Has every home move as what it stands by does, also while that comes and goes: so this is done when it is known how it does. */
  protected handOn(homes: readonly { home: Layer; what: Layer }[] = this.homes): void {
    for (const { home, what } of homes) {
      const tracks: Tracks = {};
      for (const name of HANDED_ON) if (what.tracks[name] !== undefined) tracks[name] = copyTrack(what.tracks[name]!);
      home.tracks = tracks;
    }
  }

  /** What suits the letters, or without any the frame: `share` of the size of the font. */
  private freeSpace({ line }: Place, share: number): number {
    return Math.round(line === null ? FREE * Math.min(this.width, this.height) : share * line.size);
  }

  /** The distances in the header; what is not written is `rest`. */
  private distancesOf({ stmt }: Beside, rest: number, what: string): [number, number] {
    const [x = rest, y = x] = stmt.args.map((arg) => this.number(arg, "length", what) ?? 0);
    return [x, y];
  }

  private goAround(one: Beside, place: Place): void {
    const { layer } = one;
    const { shape } = layer;
    if (shape?.kind !== "rect" && shape?.kind !== "ellipse") return;
    const { x, y, w, h } = place.ink;
    let rest = this.freeSpace(place, place.word === undefined ? AROUND : AROUND_WORD);
    // An ellipse as far away as a rect would cut off the corners, except of what is round itself.
    if (shape.kind === "ellipse" && place.layer.shape?.kind !== "ellipse") rest = tidy(throughCorners(w, h) + rest / 2);
    const margins = this.distancesOf(one, rest, "the space around it");
    const [width, height] = [Math.max(0, tidy(w + 2 * margins[0])), Math.max(0, tidy(h + 2 * margins[1]))];
    layer.shape = { ...shape, w: width, h: height };
    if (this.changes(place)) {
      const { layer: of } = place;
      this.follow(layer, "w", "pinX", of, [layer.anchorX - of.anchorX, (2 * layer.anchorX - 1) * margins[0]], 2 * margins[0]);
      this.follow(layer, "h", "pinY", of, [layer.anchorY - of.anchorY, (2 * layer.anchorY - 1) * margins[1]], 2 * margins[1]);
    } else layer.slot = { x: tidy(x + w / 2 + (layer.anchorX - 0.5) * width), y: tidy(y + h / 2 + (layer.anchorY - 0.5) * height), z: place.deep, rotate: 0 };
  }

  private runUnder(one: Beside, place: Place): void {
    const { layer } = one;
    const [gap] = this.distancesOf(one, this.freeSpace(place, UNDER), "the distance down to the line");
    const { ink, line } = place;
    // What has no letters has a lower edge.
    const [x, y, w] = line === null ? [ink.x, ink.y + ink.h, ink.w] : [line.x, line.baseline, line.w];
    layer.shape = { kind: "line", x1: 0, y1: 0, x2: w, y2: 0 };
    if (this.changes(place)) {
      const { layer: of } = place;
      this.follow(layer, "w", "pinX", of, [layer.anchorX - of.anchorX, 0], 0);
      this.follow(layer, null, "pinY", of, [1 - of.anchorY, gap], 0);
    } else layer.slot = { x: tidy(x + layer.anchorX * w), y: tidy(y + gap), z: place.deep, rotate: 0 };
  }

  /** Whether the size of something can be another at another time. */
  protected changes({ layer: { tracks }, word }: Place): boolean {
    return word === undefined && (tracks.w !== undefined || tracks.h !== undefined || tracks.wShare !== undefined || tracks.hShare !== undefined);
  }

  /**
   * Has a layer be as large along one axis as another at every moment, and `more`; and its own point stand where that
   * makes it go round: `at` is how much of the other's size that is away from the other's point, and how many pixels.
   */
  private follow(layer: Layer, size: "w" | "h" | null, pin: "pinX" | "pinY", of: Layer, at: readonly [by: number, plus: number], more: number): void {
    const own = pin === "pinX" ? "w" : "h";
    const [pixels, share] = [of.tracks[own], of.tracks[`${own}Share`]];
    const still: Track = { keys: [{ f: of.start, v: this.tree.sizeOf(of)?.[own] ?? 0 }] };
    if (size !== null) {
      layer.tracks[size] = reckoned(pixels ?? still, 1, more, share === undefined ? 0 : undefined);
      if (share !== undefined) layer.tracks[`${size}Share`] = copyTrack(share);
    }
    layer.tracks[pin] = reckoned(pixels ?? still, at[0], at[1]);
    if (share !== undefined && at[0] !== 0) layer.tracks[`${pin}Share`] = reckoned(share, at[0], 0);
  }
}
