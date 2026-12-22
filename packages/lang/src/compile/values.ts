/**
 * What a written value stands for: a number in the unit its place takes, a
 * string, a colour, one of a few words; and what a property takes.
 *
 * Built on scope.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). A name is followed through the lets with `deref`,
 * wherever a value is read. A method that reads one answers `undefined` when it
 * cannot, and has then reported why.
 */
import { partsOf, sumText } from "../expand/sums.js";
import { holdsOthers, isLayout, type PropStmt, type Span, type Value } from "../syntax/ast.js";
import { ELEMENTS } from "../syntax/parse/elements.js";
import { colourKey, mixColor } from "../timeline/color.js";
import type { Color, RGBA } from "../timeline/ir.js";
import { readPath } from "../timeline/path.js";
import { EFFECTS, isEffect } from "./effects.js";
import { isPattern } from "./patterns.js";
import { PROPERTIES, PROPERTY_NAMES, findProperty, propertiesOf, type PropertyPlace, type PropertySpec } from "./properties.js";
import { Declarations, put, type PaletteRec } from "./scope.js";
import { COLOR_NAMES, convert, describeKind, hexColor, namedColor, tidy, type NumberKind } from "./units.js";

/**
 * What other tools call a turn about one axis, in small letters. `rotate` is
 * the nearest property in letters, and for two of the three the wrong one.
 */
const TURNS: ReadonlyMap<string, { suggestion: string; message: string }> = new Map([
  ["rotatex", { suggestion: "tilt", message: 'a turn about the X axis is the first angle of "tilt X Y"' }],
  ["rotatey", { suggestion: "tilt", message: 'a turn about the Y axis is the second angle of "tilt X Y"' }],
  ["rotatez", { suggestion: "rotate", message: 'a turn about the Z axis is "rotate"' }],
]);

export const isNone = (v: Value | undefined): boolean => v !== undefined && v.kind === "ident" && v.name === "none";
export const copyColor = (c: RGBA): RGBA => [c[0], c[1], c[2], c[3]];

/** How a value is named in a message that says it is the wrong kind of thing. */
export function describeValue(v: Value): string {
  switch (v.kind) {
    case "num":
      return `"${sumText(v)}"`;
    case "color":
      return `the colour "#${v.hex}"`;
    case "str":
      return "a string";
    case "ident":
      return `"${v.name}"`;
    case "size":
      return "a frame size";
    case "fps":
      return "a frame rate";
    case "mpos":
      return "a musical position";
    case "paint":
      return isPattern(v.paint) ? "a pattern" : "a gradient";
    case "mix":
      return "a mixed colour";
    case "expr":
      return "kind" in v.node && v.node.kind === "paint" ? describeValue(v.node) : "a calculation";
    case "lost":
      return "a calculation";
  }
}

export class Values extends Declarations {
  /** Lets already reported as defined in terms of themselves. */
  private readonly circular = new Set<string>();
  /** The palette names that do not mean the same all the time where a colour is read now. A colour made of one of them keeps the name. */
  protected changing: ReadonlySet<string> = new Set();
  /** Whether a scene gives one of them a colour that lets light through. */
  protected sheer = false;

  // ---- values ----

  /**
   * Follows a name through the lets to the value it stands for. A name that is
   * not a let comes back as it is, for the caller to read as a colour, a mark
   * or a word. `undefined`, with a report, for a let defined in terms of itself;
   * and for a value that is lost, which has its report already.
   * The value keeps the span of where it is written, which is where a wrong
   * name inside it is reported; a value of the wrong kind is reported where it
   * is used.
   */
  protected deref(value: Value): Value | undefined {
    let v = value;
    for (let hops = 0; v.kind === "ident"; hops++) {
      const rec = this.lets.get(v.name);
      if (rec === undefined) return v;
      if (hops > this.lets.size) {
        // More hops than there are lets: the chain has come back on itself. Said once for the whole ring.
        if (!this.circular.has(v.name)) this.report("E201", rec.stmt.nameSpan, `"${v.name}" is defined in terms of itself`);
        for (let name: string | undefined = v.name; name !== undefined && !this.circular.has(name); ) {
          this.circular.add(name);
          const next: Value | undefined = this.lets.get(name)?.stmt.value;
          name = next !== undefined && next.kind === "ident" ? next.name : undefined;
        }
        return undefined;
      }
      rec.used = true;
      v = rec.stmt.value;
    }
    return v.kind === "lost" ? undefined : v;
  }

  /** The names of the lets that hold a value of this kind, as candidates for a suggestion. */
  protected letsOf(kind: Value["kind"]): string[] {
    return [...this.lets].filter(([, rec]) => rec.stmt.value.kind === kind).map(([name]) => name);
  }

  /** A number written where a `kind` is expected: a ratio for a percent, output pixels for a length. */
  protected number(value: Value, kind: NumberKind, what: string): number | undefined {
    const v = this.deref(value);
    if (v === undefined) return undefined;
    if (v.kind === "ident") {
      if (this.palette.has(v.name) || namedColor(v.name) !== undefined || v.name === "none" || this.marks.has(v.name) || isPattern(v.name) || this.elementIds.has(v.name)) {
        this.report("E204", value.span, `${what} takes ${describeKind(kind)}, and "${v.name}" is not a number`);
      } else this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("num"));
      return undefined;
    }
    if (v.kind !== "num") {
      this.report("E204", value.span, `${what} takes ${describeKind(kind)}, not ${describeValue(v)}`);
      return undefined;
    }
    let sum = 0;
    for (const part of partsOf(v)) {
      const n = convert(part.value, part.unit, kind, { width: this.width, height: this.height });
      if (n === undefined) {
        this.report("E204", value.span, `${what} takes ${describeKind(kind)}, not "${part.unit}"`);
        return undefined;
      }
      if (v.more === undefined) return n;
      sum += n;
    }
    return tidy(sum);
  }

  protected string(value: Value, what: string): string | undefined {
    const v = this.deref(value);
    if (v === undefined) return undefined;
    if (v.kind === "str") return v.value;
    if (v.kind === "ident") this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("str"));
    else this.report("E204", value.span, `${what} is a string in quotes, not ${describeValue(v)}${v.kind === "num" ? ': to make a text of a number, join it to one, as in ("" + 3)' : ""}`);
    return undefined;
  }

  /** The data of a path, read here to its end: what cannot be read would not be drawn, and nothing would say so. */
  protected pathData(value: Value): string | undefined {
    const d = this.string(value, "the data of a path");
    if (d === undefined) return undefined;
    const { problem } = readPath(d);
    if (problem === null) return d;
    // The string is reported where it is written, which is the let when it came through one.
    const { span } = this.deref(value)!;
    // Without an escape in it, a place in the string is a column. With one, or with nothing in the string to point at, the whole string is meant.
    const exact = d.trim() !== "" && span.written === undefined && span.endCol - span.col - 2 === d.length;
    const col = span.col + 1 + problem.at;
    this.report("E209", exact ? { ...span, col, endCol: col + 1 } : span, `this path data cannot be read from here on: ${problem.why}`);
    return undefined;
  }

  protected color(value: Value, what: string): Color | undefined {
    const v = this.deref(value);
    return v === undefined ? undefined : this.colorOf(v, value.span, what);
  }

  /** A solid colour from a value the lets have already been followed through. `at` is where the value is used. */
  protected colorOf(v: Value, at: Span, what: string): Color | undefined {
    if (v.kind === "color") {
      const color = hexColor(v.hex);
      if (color !== undefined) return this.inPlace(color, v.span);
    } else if (v.kind === "mix") {
      const parts: Color[] = [];
      for (const c of v.of) {
        const color = this.color(c, what);
        if (color === undefined) return undefined;
        parts.push(color);
      }
      const [a, b] = parts as [Color, Color?];
      if (b === undefined) return Array.isArray(a) ? [a[0], a[1], a[2], a[3] * v.alpha] : { ...a, alpha: a.alpha * v.alpha };
      if (!Array.isArray(a) || !Array.isArray(b)) return { mix: [a, b], t: v.t, alpha: v.alpha };
      const mixed = mixColor(a, b, v.t);
      if (v.t > 0 && v.t < 1) this.facts.colours.mixed.set(colourKey(mixed), [a, b]);
      return [mixed[0], mixed[1], mixed[2], mixed[3] * v.alpha];
    } else if (v.kind === "ident") {
      const rec = this.palette.get(v.name);
      if (rec !== undefined) {
        rec.used = true;
        const color = this.paletteColor(rec);
        if (color === undefined) return undefined;
        return this.changing.has(v.name) ? { name: v.name, alpha: 1 } : copyColor(color);
      }
      const named = namedColor(v.name);
      if (named !== undefined) return this.inPlace(named, v.span);
      if (v.name === "none") this.report("E204", at, `${what} takes a colour, and "none" is not one`);
      else this.unknownName("E201", v.span, `unknown colour "${v.name}"`, v.name, [...this.palette.keys(), ...this.letsOf("color"), ...Object.keys(COLOR_NAMES)]);
      return undefined;
    }
    this.report("E204", at, `${what} takes a colour, not ${describeValue(v)}`);
    return undefined;
  }

  /** Remembers where a colour is first written that is no name of the palette. */
  private inPlace(color: RGBA, at: Span): RGBA {
    const { written } = this.facts.colours;
    if (!written.has(colourKey(color))) written.set(colourKey(color), at);
    return color;
  }

  /** The colour of a palette entry, worked out the first time it is asked for, so that entries can name each other in any order. */
  protected paletteColor(rec: PaletteRec): RGBA | undefined {
    if (rec.state === "busy") {
      this.report("E201", rec.entry.color.span, `the palette colour "${rec.entry.name}" is defined in terms of itself`);
      return undefined;
    }
    if (rec.state === "new") {
      rec.state = "busy";
      // All of them are asked for before any scene is read, so none changes yet.
      rec.color = this.color(rec.entry.color, `the palette colour "${rec.entry.name}"`) as RGBA | undefined;
      rec.state = "done";
    }
    return rec.color;
  }

  /** Whether a colour lets nothing show through it, whatever its names stand for in a scene. */
  protected isOpaque(color: Color): boolean {
    if (Array.isArray(color)) return color[3] === 1;
    if (color.alpha < 1) return false;
    if ("mix" in color) return color.mix.every((part) => this.isOpaque(part));
    return !this.sheer && this.palette.get(color.name)?.color?.[3] === 1;
  }

  /** The piece's palette as the timeline has it. */
  protected colors(): Record<string, RGBA> {
    const out: Record<string, RGBA> = {};
    for (const [name, rec] of this.palette) if (rec.color !== undefined) put(out, name, copyColor(rec.color));
    return out;
  }

  /** One of a few words, such as a blend mode. A word written directly wins over a let of the same name. */
  protected word<T extends string>(value: Value, options: readonly T[], name: string): T | undefined {
    const pick = (v: Value): T | undefined => (v.kind === "ident" ? options.find((o) => o === v.name) : undefined);
    const direct = pick(value);
    if (direct !== undefined) return direct;
    const v = this.deref(value);
    if (v === undefined) return undefined;
    const found = pick(v);
    if (found !== undefined) return found;
    const choices = `"${name}" is one of: ${options.join(", ")}`;
    if (v.kind === "ident") this.misspelt("E209", v.span, `${choices}; "${v.name}" is not`, v.name, options);
    else this.report("E204", value.span, `${choices}, not ${describeValue(v)}`);
    return undefined;
  }

  // ---- properties ----

  /** The property a statement names, as it applies in `place`. `undefined`, with a report, when there is none. */
  protected property(p: Pick<PropStmt, "name" | "nameSpan">, place: PropertyPlace): PropertySpec | undefined {
    const found = findProperty(p.name, place);
    if (typeof found !== "string") return found;
    if (found === "unknown") {
      const turn = TURNS.get(p.name.toLowerCase());
      if (turn !== undefined) this.report("E202", p.nameSpan, `unknown property "${p.name}": ${turn.message}`, { suggestion: turn.suggestion });
      // What can be written here is tried first, so that a near miss is corrected to something that will then compile.
      // Where something can be drawn, the word may as well be meant for that.
      else {
        const drawn = place === "scene" || holdsOthers(place) ? ELEMENTS.keys() : [];
        const comes = place === "scene" ? [] : place === "text" ? ["in", "out", "type", "decode"] : ["in", "out"];
        this.misspelt("E202", p.nameSpan, `unknown property "${p.name}"`, p.name, [...propertiesOf(place), ...comes, ...PROPERTY_NAMES, ...drawn]);
      }
      return undefined;
    }
    const spec = PROPERTIES.find((s) => s.name === p.name)!;
    let message: string;
    if (spec.scope !== "element") {
      message = `"${p.name}" belongs to the ${spec.scope}, not to an element: write it in the scene or at the top level`;
    } else if (place === "scene") {
      const why = isEffect(p.name) ? EFFECTS[p.name].notInScene : undefined;
      message = why === undefined ? `"${p.name}" is a property of an element: write it indented under the element it belongs to`
        : `"${p.name}" is for a thing in the scene, for ${why}: write it indented under an element or a group`;
    } else {
      const takers = [...new Set(PROPERTIES.filter((s) => s.name === p.name).flatMap((s) => s.elements))];
      message = `"${p.name}" does not apply to ${place === "image" || place === "ellipse" || place === "svg" ? "an" : "a"} ${place}: it applies to ${takers.join(", ")}`;
      if (p.name === "flat" && place === "panel") message = 'a panel is always flat: its children are one picture, and "flat on" is for a group';
      if (p.name === "fill" && place === "text") message += '; the colour of a text is "color"';
      if (p.name === "color" && place !== "group" && !isLayout(place) && place !== "image") message += '; the colour of a shape is "fill"';
    }
    this.report("E212", p.nameSpan, message);
    return undefined;
  }

  /** Checks how many values a property was given. */
  protected count(spec: PropertySpec, values: readonly Value[]): boolean {
    // One mistake in a line is enough: what it leaves is not counted.
    if (values.some((v) => v.kind === "lost")) return false;
    const most = spec.slots.length;
    if (values.length >= spec.min && values.length <= most) return true;
    const takes = `"${spec.name}" takes ${spec.usage}`;
    if (values.length > most) this.report("E110", values[most]!.span, `${takes}: this value is one too many`);
    else this.report("E110", values[values.length - 1]!.span, `${takes}: ${values.length === 1 ? "one value is" : `${values.length} values are`} not enough`);
    return false;
  }

  /** The numbers of a property whose values are all numbers, converted and checked against its range. */
  protected numbers(spec: PropertySpec, values: readonly Value[]): number[] | undefined {
    if (!this.count(spec, values)) return undefined;
    const out: number[] = [];
    for (let i = 0; i < values.length; i++) {
      const n = this.number(values[i]!, spec.slots[i] as NumberKind, `"${spec.name}"`);
      if (n === undefined) return undefined;
      if (spec.range !== undefined && (n < spec.range[0] || n > spec.range[1])) {
        this.report("E209", values[i]!.span, `"${spec.name}" is ${spec.rangeText ?? "out of range"}`);
        return undefined;
      }
      out.push(n);
    }
    return out;
  }
}
