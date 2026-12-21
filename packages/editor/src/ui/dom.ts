/**
 * Making elements. Every word on the page goes through here or through
 * `textContent`, never through markup: names and messages come from a file, and
 * a name that looks like HTML is a name.
 */

export type Child = Node | string | null;

type Attributes = Record<string, string | number | boolean | null | undefined>;

/** An element with attributes and children. An attribute that is `true` is empty; one that is `false`, null or undefined is left out. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Attributes = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  set(made, attributes);
  for (const child of children) if (child !== null) made.append(child);
  return made;
}

const SVG = "http://www.w3.org/2000/svg";

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Attributes = {}, ...children: Child[]): SVGElementTagNameMap[K] {
  const made = document.createElementNS(SVG, tag);
  set(made, attributes);
  for (const child of children) if (child !== null) made.append(child);
  return made;
}

function set(on: Element, attributes: Attributes): void {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === false || value === null || value === undefined) continue;
    on.setAttribute(name, value === true ? "" : String(value));
  }
}

/** Sets an element's text, when it is another one: a page that is read aloud or selected from is not disturbed for nothing. */
export function say(on: Element, text: string): void {
  if (on.textContent !== text) on.textContent = text;
}

/** One of the colours of the page, as styles.css names it. */
export const tone = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
