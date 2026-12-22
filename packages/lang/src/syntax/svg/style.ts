/** Which paint, line and place an element of a drawing has: from its attributes, the rules in `<style>`, and what it stands in. */
import { readColor } from "./colors.js";
import type { XmlElement } from "./xml.js";

const number = /^\s*[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?(?:%|[a-z]{2,4})?\s*$/i;
const isNumber = (v: string): boolean => number.test(v);
const isPaint = (v: string): boolean => /^(none|currentcolor)$/i.test(v) || v.startsWith("url(") || readColor(v) !== null;
const isColor = (v: string): boolean => /^currentcolor$/i.test(v) || readColor(v) !== null;
const oneOf = (...words: string[]) => (v: string): boolean => words.includes(v);
const anything = (): boolean => true;

/**
 * The properties that are read, each with what it is when nobody says
 * anything, whether an element has it from the one it stands in, and which
 * values it knows. One it does not know counts as not written, as in a
 * browser: programs write a colour that only new browsers know after one that
 * all of them do.
 */
const PROPERTIES = {
  color: ["black", true, isColor],
  fill: ["black", true, isPaint],
  "fill-opacity": ["1", true, isNumber],
  "fill-rule": ["nonzero", true, oneOf("nonzero", "evenodd")],
  stroke: ["none", true, isPaint],
  "stroke-opacity": ["1", true, isNumber],
  "stroke-width": ["1", true, isNumber],
  "stroke-linecap": ["butt", true, oneOf("butt", "round", "square")],
  "stroke-linejoin": ["miter", true, oneOf("miter", "round", "bevel", "miter-clip", "arcs")],
  "stroke-dasharray": ["none", true, anything],
  "marker-start": ["none", true, anything],
  "marker-mid": ["none", true, anything],
  "marker-end": ["none", true, anything],
  visibility: ["visible", true, oneOf("visible", "hidden", "collapse")],
  opacity: ["1", false, isNumber],
  display: ["inline", false, anything],
  transform: ["none", false, anything],
  "clip-path": ["none", false, anything],
  mask: ["none", false, anything],
  filter: ["none", false, anything],
  "vector-effect": ["none", false, anything],
  "stop-color": ["black", false, isColor],
  "stop-opacity": ["1", false, isNumber],
} as const satisfies Record<string, readonly [string, boolean, (value: string) => boolean]>;

type Property = keyof typeof PROPERTIES;
export type Style = Readonly<Record<Property, string>>;

const NAMES = Object.keys(PROPERTIES) as Property[];
const isProperty = (name: string): name is Property => Object.hasOwn(PROPERTIES, name);

/** What holds outside of everything. */
export const PLAIN: Style = Object.fromEntries(NAMES.map((name) => [name, PROPERTIES[name][0]])) as Record<Property, string>;

interface Declaration {
  name: Property;
  value: string;
  important: boolean;
}
interface Rule {
  /** The element's name it asks for, or null for any. */
  name: string | null;
  ids: string[];
  classes: string[];
  /** How much it asks for: the rule that asks for more wins. */
  weight: number;
  /** Its place in the file: of two that weigh the same, the later wins. */
  place: number;
  own: Declaration[];
}

/** Rules beyond this many are left out: every element is held against every one of them. */
const MAX_RULES = 4000;

/** The text between separators. One in quotes or brackets separates nothing. */
function pieces(text: string, separator: string): string[] {
  const out: string[] = [];
  let [from, depth, quote] = [0, 0, ""];
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quote !== "") {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (c === separator && depth === 0) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  out.push(text.slice(from));
  return out;
}

/** `fill: red; stroke: none`: what is read here of it, in the order in which it stands. */
function declarations(text: string): Declaration[] {
  return pieces(text, ";").flatMap((piece) => {
    const colon = piece.indexOf(":");
    const name = piece.slice(0, Math.max(0, colon)).trim().toLowerCase();
    if (!isProperty(name)) return [];
    const written = piece.slice(colon + 1).trim();
    const important = /!\s*important$/i.test(written);
    return [{ name, value: important ? written.slice(0, written.lastIndexOf("!")).trim() : written, important }];
  });
}

function withoutComments(css: string): string {
  let out = "";
  for (let at = 0; ; ) {
    const start = css.indexOf("/*", at);
    if (start < 0) return out + css.slice(at);
    out += `${css.slice(at, start)} `;
    const end = css.indexOf("*/", start + 2);
    if (end < 0) return out;
    at = end + 2;
  }
}

/** Where a block ends that starts with the `{` at `from`: after its `}`, or with the text. */
function endOfBlock(css: string, from: number): number {
  let [depth, quote] = [0, ""];
  for (let i = from; i < css.length; i++) {
    const c = css[i]!;
    if (quote !== "") {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i + 1;
  }
  return css.length;
}

/** The rules of a drawing, and what comes of them for an element. */
export class Styles {
  /** Every rule by the one thing that an element must have for it: its id, a class, its name, or nothing. */
  private readonly rules = new Map<string, Rule[]>();
  /** False when the file has rules that are not followed: selectors that ask what an element stands in, or what the mouse does. */
  readonly complete: boolean;

  constructor(css: string) {
    let [place, complete] = [0, true];
    const text = withoutComments(css);
    for (let at = 0; at < text.length; ) {
      let i = at;
      while (i < text.length && text[i] !== "{" && text[i] !== ";" && text[i] !== "}") i++;
      const head = text.slice(at, i).trim();
      if (text[i] !== "{") {
        at = i + 1;
        continue;
      }
      at = endOfBlock(text, i);
      if (head.startsWith("@")) continue;
      const own = declarations(text.slice(i + 1, text[at - 1] === "}" ? at - 1 : at));
      if (own.length === 0) continue;
      for (const selector of pieces(head, ",")) {
        const parts = /^(\*|[a-z][\w-]*)?((?:[.#][\w-]+)*)$/i.exec(selector.trim());
        if (!parts || parts[0] === "" || place === MAX_RULES) {
          complete = false;
          continue;
        }
        const wanted = parts[2]!.match(/[.#][\w-]+/g) ?? [];
        const [ids, classes] = ["#", "."].map((mark) => wanted.filter((w) => w.startsWith(mark)).map((w) => w.slice(1))) as [string[], string[]];
        const name = parts[1] === undefined || parts[1] === "*" ? null : parts[1];
        const rule: Rule = { name, ids, classes, weight: ids.length * 1e6 + classes.length * 1e3 + (name === null ? 0 : 1), place: place++, own };
        const key = ids.length > 0 ? `#${ids[0]}` : classes.length > 0 ? `.${classes[0]}` : (name ?? "*");
        const same = this.rules.get(key);
        if (same) same.push(rule);
        else this.rules.set(key, [rule]);
      }
    }
    this.complete = complete;
  }

  /** The style of an element that stands in one with the style `around`. */
  of(element: XmlElement, around: Style): Style {
    const name = element.name.slice(element.name.indexOf(":") + 1);
    const id = element.attributes.get("id");
    const classes = new Set((element.attributes.get("class") ?? "").split(/\s+/).filter((c) => c !== ""));
    const keys = ["*", name, ...[...classes].map((c) => `.${c}`), ...(id === undefined ? [] : [`#${id}`])];
    const rules = keys.flatMap((key) => this.rules.get(key) ?? [])
      .filter((r) => (r.name === null || r.name === name) && r.ids.every((i) => i === id) && r.classes.every((c) => classes.has(c)))
      .sort((a, b) => a.weight - b.weight || a.place - b.place)
      .flatMap((r) => r.own);

    const style: Record<Property, string> = { ...PLAIN };
    for (const property of NAMES) if (PROPERTIES[property][1]) style[property] = around[property];
    const set = (property: Property, value: string): void => {
      if (value === "inherit") style[property] = around[property];
      else if (value !== "" && PROPERTIES[property][2](value)) style[property] = value;
    };
    for (const property of NAMES) {
      const value = element.attributes.get(property);
      if (value !== undefined) set(property, value.trim());
    }
    const own = declarations(element.attributes.get("style") ?? "");
    for (const important of [false, true]) for (const d of [...rules, ...own]) if (d.important === important) set(d.name, d.value);
    return style;
  }
}
