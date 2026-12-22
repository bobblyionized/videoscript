/**
 * Reads XML, as far as drawings need it: elements, attributes and text.
 *
 * What it reads may come from anywhere. So nothing in it is run or fetched,
 * the entities a file defines for itself stay as they are written (they can be
 * made to grow without end), and reading takes time in proportion to the
 * length of the text. It never throws.
 */

export interface XmlElement {
  /** As written, with its prefix if it has one: `path`, `svg:path`, `sodipodi:namedview`. */
  name: string;
  attributes: Map<string, string>;
  children: XmlElement[];
  /** The text that stands directly in it. */
  text: string;
  /** The line its tag starts in, from 1. */
  line: number;
}

/** How deep elements may stand in each other. */
export const MAX_DEPTH = 32;

const NAME = /[A-Za-z_:][\w:.-]*/y;
const SPACE = /\s*/y;
const ENTITIES: ReadonlyMap<string, string> = new Map([["lt", "<"], ["gt", ">"], ["amp", "&"], ["quot", '"'], ["apos", "'"]]);

/** The characters that entities stand for, where it is one of the five or a character by number. */
function unescape(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-fA-F]{1,6})|(\w{1,8}));/g, (whole, decimal?: string, hex?: string, name?: string) => {
    if (name !== undefined) return ENTITIES.get(name) ?? whole;
    const code = decimal !== undefined ? Number(decimal) : parseInt(hex!, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

/** Where a DOCTYPE ends that starts at `from`: at the `>` that stands neither in quotes nor in its own part in brackets. */
function endOfDoctype(text: string, from: number): number {
  let inner = false;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") {
      i = text.indexOf(c, i + 1);
      if (i < 0) return -1;
    } else if (text.startsWith("<!--", i)) {
      i = text.indexOf("-->", i);
      if (i < 0) return -1;
      i += 2;
    } else if (c === "[") inner = true;
    else if (c === "]") inner = false;
    else if (c === ">" && !inner) return i + 1;
  }
  return -1;
}

/** The first element of a text with everything in it, or why it cannot be read, as a sentence without its full stop. */
export function readXml(text: string): { root: XmlElement | null; problem: string | null } {
  let pos = text.startsWith("\uFEFF") ? 1 : 0;
  let root: XmlElement | null = null;
  /** The elements that are open, the innermost last. */
  const open: XmlElement[] = [];

  /** Lines are counted as far as has been asked for, and the end of the one it has got to is looked for once. */
  let [lineEnd, line] = [text.indexOf("\n"), 1];
  const lineAt = (at: number): number => {
    for (; lineEnd >= 0 && lineEnd < at; lineEnd = text.indexOf("\n", lineEnd + 1)) line++;
    return line;
  };
  const stop = (at: number, why: string) => ({ root: null, problem: `line ${lineAt(at)}: ${why}` });
  /** Moves past what the pattern matches here, and gives the text of it. */
  const take = (pattern: RegExp): string => {
    pattern.lastIndex = pos;
    const found = pattern.exec(text)?.[0] ?? "";
    pos += found.length;
    return found;
  };

  if (text.slice(pos).trim() === "") return { root: null, problem: "it is empty" };
  while (pos < text.length) {
    const tag = text.indexOf("<", pos);
    const between = text.slice(pos, tag < 0 ? text.length : tag);
    const inner = open.at(-1);
    if (inner) inner.text += unescape(between);
    else if (between.trim() !== "") return stop(pos, root ? "there is text after the first element has ended" : "there is text where the first element should be");
    if (tag < 0) break;
    pos = tag;

    /** Moves past everything up to and with `end`, if it comes at all. */
    const past = (end: string): boolean => {
      const at = text.indexOf(end, pos);
      if (at < 0) return false;
      pos = at + end.length;
      return true;
    };
    if (text.startsWith("<!--", pos)) {
      if (!past("-->")) return stop(tag, "a comment is never finished");
    } else if (text.startsWith("<![CDATA[", pos)) {
      if (!past("]]>")) return stop(tag, "a CDATA section is never finished");
      if (inner) inner.text += text.slice(tag + 9, pos - 3);
    } else if (text.startsWith("<!", pos)) {
      const end = endOfDoctype(text, pos + 2);
      if (end < 0) return stop(tag, "the DOCTYPE is never finished");
      pos = end;
    } else if (text.startsWith("<?", pos)) {
      if (!past("?>")) return stop(tag, "a tag is never finished");
    } else if (text.startsWith("</", pos)) {
      pos += 2;
      const name = take(NAME);
      take(SPACE);
      if (pos >= text.length) return stop(tag, "a tag is never finished");
      if (text[pos] !== ">") return stop(tag, `</${name}> has something in it besides its name`);
      if (!inner) return stop(tag, `</${name}> closes nothing`);
      if (inner.name !== name) return { root: null, problem: `line ${inner.line}: <${inner.name}> is closed by </${name}>` };
      pos++;
      open.pop();
    } else {
      pos++;
      const name = take(NAME);
      if (name === "") return stop(tag, pos >= text.length ? "a tag is never finished" : '"<" is followed by no name');
      const element: XmlElement = { name, attributes: new Map(), children: [], text: "", line: lineAt(tag) };
      let closed = false;
      for (;;) {
        take(SPACE);
        if (pos >= text.length) return stop(tag, "a tag is never finished");
        if (text[pos] === ">") break;
        if (text.startsWith("/>", pos)) {
          closed = true;
          pos++;
          break;
        }
        const key = take(NAME);
        if (key === "") return stop(pos, `"${String.fromCodePoint(text.codePointAt(pos)!)}" is out of place in <${name}>`);
        take(SPACE);
        if (pos >= text.length) return stop(tag, "a tag is never finished");
        if (text[pos] !== "=") return stop(pos, `a value is missing in <${name}>`);
        pos++;
        take(SPACE);
        const quote = text[pos];
        if (quote !== '"' && quote !== "'") return stop(pos, pos >= text.length ? "a tag is never finished" : `a value without quotes in <${name}>`);
        const end = text.indexOf(quote, pos + 1);
        if (end < 0) return stop(tag, "a tag is never finished");
        element.attributes.set(key, unescape(text.slice(pos + 1, end)));
        pos = end + 1;
      }
      pos++;
      if (inner) inner.children.push(element);
      else if (root) return stop(tag, "there is a second element after the first has ended");
      else root = element;
      if (closed) continue;
      if (open.length === MAX_DEPTH) return stop(tag, `elements stand more than ${MAX_DEPTH} deep in each other`);
      open.push(element);
    }
  }
  const last = open.at(-1);
  if (last) return { root: null, problem: `line ${last.line}: <${last.name}> is never closed` };
  return root ? { root, problem: null } : { root: null, problem: "there is no element in it" };
}
