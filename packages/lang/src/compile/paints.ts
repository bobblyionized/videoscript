/**
 * Paints: what has a colour in it, standing still or changing over time. A
 * fill, which can be a gradient, a stroke, a shadow, the colour of a text, and
 * the background.
 *
 * Built on motion.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). A paint is taken apart into parts, one for each
 * track: the colours of a gradient, their places, its angle. The parts of two
 * paints can only turn into each other when they are of one kind, and that is
 * what E215 is about. The parts that do change become tracks, and the layer has
 * what they all begin with.
 */
import type { PaintValue, PropStmt, Scalar, Span, Value } from "../syntax/ast.js";
import { fewColours } from "../syntax/parse/values.js";
import type { Color, ColorKey, GradientStop, Key, Layer, Paint, RGBA, Shadow, Stroke } from "../timeline/ir.js";
import { lineOf } from "./findings.js";
import { Motions, same, type Motion, type Point, type PointKey } from "./motion.js";
import { GRADIENTS, type PropertySpec } from "./properties.js";
import type { Block } from "./times.js";
import { tidy } from "./units.js";
import { isNone } from "./values.js";

const WHITE: RGBA = [1, 1, 1, 1];
/** The properties with a colour in them, in the order their tracks are written in. */
export const PAINTED: readonly string[] = ["fill", "color", "stroke", "shadow"];

/** What a layer is painted with: what each paint is at first, and the tracks of what changes. */
export type Painting = Pick<Layer, "fill" | "stroke" | "shadow" | "tracks" | "colors">;
export const isPaintTrack = (track: string): boolean => /^(fill|stroke|shadow)/.test(track);
/** The tracks of one of the paints: the name of each begins with that of the paint. */
export function tracksOfPaint({ tracks, colors }: Painting, paint: "fill" | "stroke" | "shadow"): Pick<Painting, "tracks" | "colors"> {
  const own = <T>(all: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(all).filter(([name]) => name.startsWith(paint)));
  return { tracks: own(tracks), colors: own(colors) };
}

/** What a painted property comes to: null for `none`. */
type Look = { fill: Paint | null } | { stroke: Omit<Stroke, "dash"> | null } | { shadow: Shadow | null };

/** A look taken apart: what kind it is, and the point that each of its tracks has. */
interface Parts {
  /** `solid`, or the name of a gradient, and how many colours it has. A stroke and a shadow have one kind each. */
  kind: string;
  colors: number;
  points: [track: string, point: Point][];
}

function partsOf(look: Look): Parts | null {
  if ("stroke" in look) return look.stroke && { kind: "stroke", colors: 1, points: [["stroke", look.stroke.color], ["strokeWidth", look.stroke.width]] };
  if ("shadow" in look) {
    const s = look.shadow;
    return s && { kind: "shadow", colors: 1, points: [["shadow", s.color], ["shadowBlur", s.blur], ["shadowX", s.x], ["shadowY", s.y]] };
  }
  const { fill } = look;
  if (fill === null) return null;
  if (fill.kind === "solid") return { kind: "solid", colors: 1, points: [["fill", fill.color]] };
  return {
    kind: fill.kind,
    colors: fill.stops.length,
    points: [
      ...Object.entries(fill.values).map(([name, v]): [string, Point] => [`fill.${name}`, v]),
      ...fill.stops.map((s, i): [string, Point] => [`fill.at.${i}`, s.at]),
      ...fill.stops.map((s, i): [string, Point] => [`fill.${i}`, s.color]),
    ],
  };
}

/** The look whose parts are these: the same as `like` in all but its colours and numbers. */
function lookOf(like: Look, part: ReadonlyMap<string, Point>): Look {
  const number = (name: string): number => part.get(name) as number;
  const color = (name: string): Color => part.get(name) as Color;
  if ("stroke" in like) return { stroke: { color: color("stroke"), width: number("strokeWidth") } };
  if ("shadow" in like) return { shadow: { color: color("shadow"), blur: number("shadowBlur"), x: number("shadowX"), y: number("shadowY") } };
  const fill = like.fill!;
  if (fill.kind === "solid") return { fill: { kind: "solid", color: color("fill") } };
  return {
    fill: {
      kind: fill.kind,
      stops: fill.stops.map((_, i) => ({ at: number(`fill.at.${i}`), color: color(`fill.${i}`) })),
      values: Object.fromEntries(Object.keys(fill.values).map((name) => [name, number(`fill.${name}`)])),
    },
  };
}

/** What is there before the first statement of a look that only comes later: what is painted `under` it, or else a white shape, no stroke, and a shadow that nobody sees. */
function before(track: string, first: Point, under: Painting | undefined): Point {
  if (track === "strokeWidth") return under?.stroke?.width ?? 0;
  if (track === "stroke") return under?.stroke?.color ?? first;
  if (track === "fill" && under?.fill?.kind === "solid") return under.fill.color;
  if (typeof first === "number") return first;
  if (track === "shadow") return Array.isArray(first) ? [first[0], first[1], first[2], 0] : { ...first, alpha: 0 };
  return WHITE;
}

const GRADIENT_TOO = (name: string): string => `whose colours are all the same, as in ${name}(red, red)`;

/** What to say of two ends of a move that cannot turn into each other. */
function unlike(from: Parts, to: Parts): string {
  if (from.kind === "solid") return `a colour cannot turn into a gradient: write it as one ${GRADIENT_TOO(to.kind)}`;
  if (to.kind === "solid") return `a gradient cannot turn into a colour: write the colour as a gradient too, ${GRADIENT_TOO(from.kind)}`;
  if (from.kind !== to.kind) return `${from.kind}() cannot turn into ${to.kind}(): both ends of a move are the same kind of paint`;
  return `a gradient of ${from.colors} colours cannot turn into one of ${to.colors}: both ends of a move have as many, and one can be there twice`;
}

/** The same for two statements on one fill, of which the first is on `line`. */
function unlikeLines(first: Parts, own: Parts, line: string): string {
  const what = ({ kind }: Parts): string => (kind === "solid" ? "a colour" : "a gradient");
  if (first.kind === "solid" || own.kind === "solid") {
    return `this is ${what(own)}, and the fill on ${line} is ${what(first)}: write the colour as a gradient too, ${GRADIENT_TOO(first.kind === "solid" ? own.kind : first.kind)}`;
  }
  if (first.kind !== own.kind) return `this is a ${own.kind}(), and the fill on ${line} is a ${first.kind}(): a fill that changes is one kind of paint all the time`;
  return `this gradient has ${own.colors} colours, and the one on ${line} has ${first.colors}: a gradient that changes has as many all the time, and one can be there twice`;
}

/** What to write in place of a `none` in something that changes. */
const INSTEAD_OF_NONE: Readonly<Record<string, string>> = {
  fill: '"none" has no colour that could change: for something that cannot be seen yet, write a colour without any of its own, as in alpha(red, 0%)',
  stroke: '"none" has nothing that could change: for a stroke that is not there yet, write a width of 0px',
  shadow: '"none" has nothing that could change: for a shadow that cannot be seen yet, write a colour without any of its own, as in alpha(black, 0%)',
};

/** One statement on something painted that changes. */
export interface Painted {
  motion: Motion<Point>;
  /** What it begins with. */
  look: Look;
  parts: Parts;
}

export class Paints extends Motions {
  // ---- what is written ----

  /** A paint: a solid colour, a gradient, or `null` for `none`. */
  private paint(value: Value, what: string): Paint | null | undefined {
    if (isNone(value)) return null;
    const v = this.deref(value);
    if (v === undefined) return undefined;
    if (isNone(v)) return null;
    if (v.kind === "paint") return this.gradient(v);
    const color = this.colorOf(v, value.span, what);
    return color === undefined ? undefined : { kind: "solid", color };
  }

  private gradient(v: PaintValue): Paint | undefined {
    const { paint } = v;
    const known = GRADIENTS[paint];
    const values: Record<string, number> = {};
    for (const name in known) values[name] = known[name]!.default;
    if (v.angle !== undefined) values.angle = v.angle;

    let written = v.stops;
    // A name in the last place may be that of an angle.
    const last = written[written.length - 1]!;
    if (paint === "linear" && v.angle === undefined && last.kind === "ident" && !v.places?.[written.length - 1] && this.deref(last)?.kind === "num") {
      const angle = this.number(last, "angle", "the angle of linear()");
      if (angle === undefined) return undefined;
      values.angle = angle;
      written = written.slice(0, -1);
    }
    if (written.length < 2) {
      this.report("E110", v.span, fewColours(paint));
      return undefined;
    }
    const colors: Color[] = [];
    for (const stop of written) {
      const color = this.color(stop, `a stop of ${paint}()`);
      if (color === undefined) return undefined;
      colors.push(color);
    }
    const places = this.places(written.map((_, i) => v.places?.[i] ?? null));
    if (places === undefined) return undefined;
    for (const { name, nameSpan, value } of v.values ?? []) {
      if (!Object.hasOwn(known, name)) {
        this.misspelt("E201", nameSpan, `${paint}() has no "${name}": it has ${Object.keys(known).join(", ")}`, name, Object.keys(known));
        return undefined;
      }
      const { kind, range: [least, most] } = known[name]!;
      const n = this.number(value, kind, `"${name}" of ${paint}()`);
      if (n === undefined) return undefined;
      if (n < least || n > most) {
        const shown = (limit: number): string => (kind === "percent" ? `${limit * 100}%` : `${limit}`);
        this.report("E209", value.span, `"${name}" of ${paint}() is ${n < 0 && least === 0 ? "zero or more" : `between ${shown(least)} and ${shown(most)}`}`);
        return undefined;
      }
      values[name] = n;
    }
    return { kind: paint, stops: colors.map((color, i): GradientStop => ({ at: places[i]!, color })), values };
  }

  /** Where the stops of a gradient are, from 0 to 1. The first and the last are at its ends, and any others evenly between those that say, when they do not say it themselves. */
  private places(written: readonly (Scalar | null)[]): number[] | undefined {
    const last = written.length - 1;
    const at: (number | undefined)[] = [];
    /** Where the last one is that says so. */
    let known = 0;
    const percent = (v: number): string => `${Number((v * 100).toFixed(3))}%`;
    for (const place of written) {
      if (place === null) {
        at.push(undefined);
        continue;
      }
      const n = this.number(place, "percent", "the place of a stop");
      if (n === undefined) return undefined;
      if (n < 0 || n > 1) {
        this.report("E209", place.span, "a stop is between 0% and 100% of the way");
        return undefined;
      }
      if (n < known) {
        this.report("E209", place.span, `the stops of a gradient go from its start to its end, and ${percent(n)} is before the ${percent(known)} of the stop before it`);
        return undefined;
      }
      known = n;
      at.push(n);
    }
    at[0] ??= 0;
    at[last] ??= 1;
    for (let i = 1, from = 0; i <= last; i++) {
      if (at[i] === undefined) continue;
      for (let j = from + 1; j < i; j++) at[j] = tidy(at[from]! + ((at[i]! - at[from]!) * (j - from)) / (i - from));
      from = i;
    }
    return at as number[];
  }

  /** What the values of a painted property come to. The colour of a text is a fill too: that of its letters. */
  protected look(spec: PropertySpec, values: readonly Value[]): Look | undefined {
    const { name } = spec;
    if ((name === "stroke" || name === "shadow") && values.length === 1 && isNone(values[0])) return name === "stroke" ? { stroke: null } : { shadow: null };
    if (!this.count(spec, values)) return undefined;
    if (name === "fill" || name === "bg") {
      const fill = this.paint(values[0]!, `"${name}"`);
      return fill === undefined ? undefined : { fill };
    }
    const color = this.color(values[0]!, name === "color" ? '"color"' : `the colour of "${name}"`);
    if (color === undefined) return undefined;
    if (name === "color") return { fill: { kind: "solid", color } };
    const n: number[] = [];
    for (const [i, what] of (name === "stroke" ? ["width"] : ["blur", "X", "Y"]).entries()) {
      const v = this.number(values[i + 1]!, "length", `the ${what} of "${name}"`);
      if (v === undefined) return undefined;
      if (i === 0 && v < 0) {
        this.report("E209", values[1]!.span, name === "stroke" ? "the width of a stroke cannot be negative" : "the blur of a shadow cannot be negative");
        return undefined;
      }
      n.push(v);
    }
    return name === "stroke" ? { stroke: { color, width: n[0]! } } : { shadow: { color, blur: n[0]!, x: n[1]!, y: n[2]! } };
  }

  // ---- what changes ----

  /** One statement on something painted that changes, by itself or together with others. */
  protected painted(p: PropStmt, spec: PropertySpec, block: Block): Painted | undefined {
    let first: Pick<Painted, "look" | "parts"> | undefined;
    /** The end of the step that is read, once there is one: where the next one starts. */
    let end: { parts: Parts; span: Span } | undefined;
    const motion = this.animation<Point>(p, block, {
      tuple: (values) => {
        const look = this.look(spec, values);
        if (look === undefined) return undefined;
        const parts = partsOf(look);
        if (parts === null) {
          this.report("E212", values[0]!.span, INSTEAD_OF_NONE[Object.keys(look)[0]!]!);
          return undefined;
        }
        if (end !== undefined && (end.parts.kind !== parts.kind || end.parts.colors !== parts.colors)) {
          this.report("E215", end.span, unlike(end.parts, parts));
          return undefined;
        }
        first ??= { look, parts };
        end = { parts, span: values[0]!.span };
        return parts.points.map(([, point]) => point);
      },
      tracks: () => first!.parts.points.map(([track]) => track),
      isAngle: (part) => first!.parts.points[part]![0] === "fill.angle",
      smooth: false,
    });
    return motion && { motion, ...first! };
  }

  /**
   * Puts the statements on one painted property on its layer: what changes as
   * tracks, and everything as it is at first. `under` is what is seen until then.
   */
  protected paintLayer(layer: Painting, all: readonly Painted[], block: Block, under?: Painting): void {
    const [first, ...others] = all;
    if (first === undefined) return;
    const alike = others.filter(({ motion: { stmt }, parts }) => {
      if (parts.kind === first.parts.kind && parts.colors === first.parts.colors) return true;
      this.findings.at(stmt.span, stmt.copy);
      this.report("E215", stmt.chain.start[0]!.span, unlikeLines(first.parts, parts, lineOf(first.motion.stmt.span, stmt.span)));
      return false;
    });
    const kept = [first, ...alike];
    // What is there before the earliest of them has its places and its angle, whichever is written first.
    const earliest = new Map(kept.reduce((a, b) => (b.motion.t0 < a.motion.t0 ? b : a)).parts.points);
    const keys = this.keysOf([kept.map(({ motion }) => motion)], block, (track) => before(track, earliest.get(track)!, under));
    const start = new Map<string, Point>();
    for (const [track, { keys: own }] of keys) {
      start.set(track, own[0]!.v);
      if (own.every(({ v }) => same(v, own[0]!.v))) continue;
      if (typeof own[0]!.v === "number") layer.tracks[track] = { keys: own as Key[] };
      else layer.colors[track] = { keys: colorKeys(own as PointKey<Color>[]) };
    }
    this.lay(layer, lookOf(first.look, start));
  }

  /** Puts a look on a layer. */
  protected lay(layer: Painting, look: Look): void {
    if ("shadow" in look) layer.shadow = look.shadow;
    else if ("stroke" in look) layer.stroke = look.stroke && { ...look.stroke, dash: null };
    else layer.fill = look.fill;
  }
}

/** Keys of colours as the timeline has them. */
export const colorKeys = (keys: readonly PointKey<Color>[]): ColorKey[] => keys.map(({ f, v, ease }) => (ease === undefined ? { f, c: v } : { f, c: v, ease }));
