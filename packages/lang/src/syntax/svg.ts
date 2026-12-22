/**
 * Reads an SVG file as shapes: `svg logo = "logo.svg"`.
 *
 * What comes out is a list of outlines, each with its paint, in the drawing's
 * own pixels from its top left corner. Everything about where a thing stands
 * and what it has from the group around it is worked out here, so that a part
 * of a drawing is an ordinary shape to the rest of the compiler.
 *
 * It reads what drawing programs write: groups, transforms, classes, `use` and
 * symbols. What cannot be an outline (text, images) or has no counterpart in
 * the language (masks, filters) is left out and named.
 *
 * A file may come from anywhere. Nothing in it is run, nothing that it names is
 * fetched, and there is an end to how much of it is read. Nothing here throws.
 */
import { pathBounds, readPath, type PathSeg } from "../timeline/path.js";
import { readColor, writeColor } from "./svg/colors.js";
import { fit, HERE, isStraight, numbersIn, outlines, place, readLength, readTransform, readViewBox, scaleOf, within, writePath, type Matrix } from "./svg/geometry.js";
import { PLAIN, Styles, type Style } from "./svg/style.js";
import { MAX_DEPTH, readXml, type XmlElement } from "./svg/xml.js";

export interface DrawingPart {
  /** Path data, in the drawing's pixels from its top left corner. */
  d: string;
  /** What makes a hole: every second outline around it, or outlines that run against each other. */
  rule: "nonzero" | "evenodd";
  /** Colours as the language writes them, a `#` and 3, 6 or 8 digits, or null for none. */
  fill: string | null;
  stroke: string | null;
  /** In the drawing's pixels; 0 without a stroke. */
  strokeWidth: number;
  dash: number[] | null;
  cap: "butt" | "round" | "square";
  join: "miter" | "round";
  /** That of the part and of all the groups around it. */
  opacity: number;
}

export interface Drawing {
  width: number;
  height: number;
  /** In the order in which they are drawn. */
  parts: DrawingPart[];
  /** What the file has and the drawing has not, in the order in which it was met: "text", "images". */
  left: string[];
  /** Whether a group that is see-through as a whole has parts that may lie over each other: here each of them is see-through by itself. */
  showsThrough: boolean;
  /** Why there is nothing to draw, as a sentence without its full stop. With one there are no parts. */
  problem: string | null;
}

const MAX_CHARACTERS = 5_000_000;
const MAX_PARTS = 2000;
const MAX_POINTS = 200_000;
/** How many elements are looked at, each as often as it is used: `use` in `use` makes a small file large. */
const MAX_ELEMENTS = 50_000;
/** Where a coordinate stops being one. The language itself goes no farther. */
const FARTHEST = 1e9;

/** What an element has from those it stands in. */
interface Around {
  style: Style;
  matrix: Matrix;
  opacity: number;
  /** The size that percentages are part of. */
  view: { w: number; h: number };
  depth: number;
  /** The names that are being used right now: what uses itself is left alone. */
  using: readonly string[];
}

interface Part extends Omit<DrawingPart, "d"> {
  segs: PathSeg[];
}

class TooMuch extends Error {}

/** An element's name without the prefix of SVG, or null for one that belongs to somebody else. */
function nameOf(element: XmlElement): string | null {
  const [prefix, name] = element.name.includes(":") ? element.name.split(":", 2) : ["", element.name];
  return prefix === "" || prefix === "svg" ? name! : null;
}

/** What is left out, by the element that says it. */
const LEFT: ReadonlyMap<string, string> = new Map([
  ["text", "text"], ["image", "images"], ["foreignObject", "HTML"],
  ["animate", "animations"], ["animateTransform", "animations"], ["animateMotion", "animations"], ["set", "animations"],
]);
const SHAPES: ReadonlySet<string> = new Set(["path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);

class Reader {
  readonly parts: Part[] = [];
  readonly left = new Set<string>();
  showsThrough = false;
  private readonly byId = new Map<string, XmlElement>();
  private readonly styles: Styles;
  private elements = 0;
  private points = 0;

  constructor(root: XmlElement) {
    let css = "";
    const look = (element: XmlElement): void => {
      const id = element.attributes.get("id");
      if (id !== undefined && !this.byId.has(id)) this.byId.set(id, element);
      if (nameOf(element) === "style") css += `${element.text}\n`;
      element.children.forEach(look);
    };
    look(root);
    this.styles = new Styles(css);
  }

  /** The drawing starts here: the outermost element, whose own frame is the drawing's. */
  root(root: XmlElement, view: { w: number; h: number }, matrix: Matrix): void {
    this.inside(root, { style: PLAIN, matrix, opacity: 1, view, depth: 0, using: [] });
    if (!this.styles.complete) this.left.add("some of its style rules");
  }

  /** What stands in an element, after what the element itself says about it. */
  private inside(element: XmlElement, around: Around): void {
    const own = this.own(element, around);
    if (own) this.together(own, around, () => element.children.forEach((child) => this.element(child, own)));
  }

  /** Draws what an element hands its opacity on to, and looks whether that is the same as fading it as one. */
  private together(own: Around, around: Around, draw: () => void): void {
    const first = this.parts.length;
    draw();
    if (own.opacity < around.opacity && !this.showsThrough) this.showsThrough = areStacked(this.parts.slice(first));
  }

  /** What an element hands on to what is in it, or null when it is not drawn at all. */
  private own(element: XmlElement, around: Around): Around | null {
    if (++this.elements > MAX_ELEMENTS) throw new TooMuch("it is made of more elements than can be read");
    if (around.depth > MAX_DEPTH) throw new TooMuch(`elements stand more than ${MAX_DEPTH} deep in each other`);
    const style = this.styles.of(element, around.style);
    if (style.display === "none") return null;
    if (style["clip-path"] !== "none" && !this.cutsNothing(style["clip-path"], around.view)) this.left.add("clip paths");
    if (style.mask !== "none") this.left.add("masks");
    if (style.filter !== "none") this.left.add("filters");
    return {
      style,
      matrix: style.transform === "none" ? around.matrix : within(around.matrix, readTransform(style.transform)),
      opacity: around.opacity * share(style.opacity),
      view: around.view,
      depth: around.depth + 1,
      using: around.using,
    };
  }

  private element(element: XmlElement, around: Around): void {
    const name = nameOf(element);
    if (name === null) return;
    if (LEFT.has(name)) this.left.add(LEFT.get(name)!);
    else if (name === "g" || name === "a") this.inside(element, around);
    else if (name === "use") this.use(element, around);
    else if (name === "svg") {
      const own = this.own(element, around);
      if (own) this.together(own, around, () => this.frame(element, element, own));
    } else if (name === "switch") {
      const own = this.own(element, around);
      const first = element.children.find((c) => nameOf(c) !== "foreignObject" && !c.attributes.has("requiredExtensions"));
      if (own && first) this.element(first, own);
    } else if (SHAPES.has(name)) this.shape(name, element, around);
  }

  /** The thing that `href="#name"` stands for. */
  private target(element: XmlElement): { name: string; element: XmlElement } | null {
    const href = element.attributes.get("href") ?? element.attributes.get("xlink:href") ?? "";
    if (href !== "" && !href.startsWith("#")) this.left.add("linked files");
    const found = href.startsWith("#") ? this.byId.get(href.slice(1)) : undefined;
    return found ? { name: href.slice(1), element: found } : null;
  }

  private use(element: XmlElement, around: Around): void {
    const target = this.target(element);
    if (!target || around.using.includes(target.name)) return;
    const own = this.own(element, around);
    if (!own) return;
    const [x, y] = [this.length(element, "x", own) ?? 0, this.length(element, "y", own) ?? 0];
    const there: Around = { ...own, matrix: within(own.matrix, [1, 0, 0, 1, x, y]), using: [...own.using, target.name] };
    const name = nameOf(target.element);
    this.together(own, around, () => {
      if (name !== "symbol" && name !== "svg") return this.element(target.element, there);
      const inner = this.own(target.element, there);
      if (inner) this.together(inner, there, () => this.frame(target.element, element, inner));
    });
  }

  /** What stands in a symbol or in a drawing within the drawing: it has a frame of its own, whose size `sized` gives. */
  private frame(element: XmlElement, sized: XmlElement, own: Around): void {
    const size = (side: "width" | "height", whole: number): number => this.length(sized, side, own) ?? this.length(element, side, own) ?? whole;
    const [w, h] = [size("width", own.view.w), size("height", own.view.h)];
    if (!(w > 0 && h > 0)) return;
    // A symbol stands where its `use` is; a drawing says for itself.
    const [x, y] = sized === element ? [this.length(element, "x", own) ?? 0, this.length(element, "y", own) ?? 0] : [0, 0];
    const box = readViewBox(element.attributes.get("viewBox"));
    const inner = within([1, 0, 0, 1, x, y], box ? fit(box, w, h, element.attributes.get("preserveAspectRatio")) : HERE);
    const next: Around = { ...own, matrix: within(own.matrix, inner), view: box ? { w: box[2], h: box[3] } : { w, h } };
    for (const child of element.children) this.element(child, next);
  }

  /** A length of an element: across for what lies across, down for what lies down, and between the two for the rest. */
  private length(element: XmlElement, name: string, { view }: Pick<Around, "view">): number | null {
    const whole = /^(x|x1|x2|cx|rx|width)$/.test(name) ? view.w : /^(y|y1|y2|cy|ry|height)$/.test(name) ? view.h : Math.hypot(view.w, view.h) / Math.SQRT2;
    return readLength(element.attributes.get(name), whole);
  }

  /** The outline of a shape as path data. Without one there is nothing to draw. */
  private outline(name: string, element: XmlElement, around: Around): string {
    const of = (key: string): number => this.length(element, key, around) ?? 0;
    switch (name) {
      case "rect": {
        const [w, h] = [of("width"), of("height")];
        if (!(w > 0 && h > 0)) return "";
        const [rx, ry] = [this.length(element, "rx", around), this.length(element, "ry", around)];
        return outlines.rect(of("x"), of("y"), w, h, Math.min(w / 2, rx ?? ry ?? 0), Math.min(h / 2, ry ?? rx ?? 0));
      }
      case "circle":
      case "ellipse": {
        const [rx, ry] = name === "circle" ? [of("r"), of("r")] : [this.length(element, "rx", around) ?? of("ry"), this.length(element, "ry", around) ?? of("rx")];
        return rx > 0 && ry > 0 ? outlines.ellipse(of("cx"), of("cy"), rx, ry) : "";
      }
      case "line":
        return outlines.points([of("x1"), of("y1"), of("x2"), of("y2")], false);
      case "polyline":
      case "polygon":
        return outlines.points(numbersIn(element.attributes.get("points") ?? ""), name === "polygon");
      default:
        return element.attributes.get("d") ?? "";
    }
  }

  private shape(name: string, element: XmlElement, around: Around): void {
    const own = this.own(element, around);
    if (!own) return;
    const { style, matrix, opacity } = own;
    for (const child of element.children) if (LEFT.has(nameOf(child) ?? "")) this.left.add(LEFT.get(nameOf(child)!)!);
    if (["marker-start", "marker-mid", "marker-end"].some((m) => style[m as "marker-end"] !== "none")) this.left.add("markers");
    if (style.visibility !== "visible" || !(opacity > 0)) return;

    const scale = style["vector-effect"] === "non-scaling-stroke" ? 1 : scaleOf(matrix);
    const strokeWidth = scale * (readLength(style["stroke-width"], Math.hypot(around.view.w, around.view.h) / Math.SQRT2) ?? 1);
    const paints = this.paint(style.fill, style["fill-opacity"], style);
    const stroke = strokeWidth > 0 ? this.paint(style.stroke, style["stroke-opacity"], style) : null;
    if (paints === null && stroke === null) return;

    const segs = place(readPath(this.outline(name, element, around)).segs, matrix);
    if (!segs.some((s) => s.kind === "L" || s.kind === "C")) return;
    if (!segs.every((s) => Object.values(s).every((v) => typeof v === "string" || Math.abs(v) <= FARTHEST))) return;
    this.points += segs.length;
    if (this.points > MAX_POINTS) throw new TooMuch(`its outlines have more than ${MAX_POINTS} points`);
    // A line has no inside, and is to have none when it is bent.
    const fill = paints === null || isStraight(segs) ? null : paints;
    if (fill === null && stroke === null) return;
    if (this.parts.length === MAX_PARTS) throw new TooMuch(`it has more than ${MAX_PARTS} parts`);
    this.parts.push({
      segs,
      rule: style["fill-rule"] === "evenodd" ? "evenodd" : "nonzero",
      fill,
      stroke,
      strokeWidth: stroke === null ? 0 : strokeWidth,
      dash: stroke === null ? null : dashes(style["stroke-dasharray"], scale),
      cap: style["stroke-linecap"] as DrawingPart["cap"],
      // The language has no cut corner. A round one is as wide.
      join: style["stroke-linejoin"].startsWith("miter") ? "miter" : "round",
      opacity,
    });
  }

  /** A paint as the language writes it, or null for none, and for what cannot be seen. */
  private paint(value: string, opacity: string, style: Style): string | null {
    let color = value;
    const url = /^url\(\s*["']?#?([^"')]*)["']?\s*\)\s*(.*)$/.exec(value);
    if (url) {
      const target = this.byId.get(url[1]!);
      const kind = target ? nameOf(target) : null;
      if (kind === "linearGradient" || kind === "radialGradient") {
        this.left.add("gradients");
        color = this.mean(target!, style) ?? "none";
      } else {
        if (kind === "pattern") this.left.add("patterns");
        color = url[2] === "" ? "none" : url[2]!;
      }
    }
    if (/^currentcolor$/i.test(color)) color = style.color;
    const written = writeColor(color, share(opacity));
    return written === null || readColor(written)![3] === 0 ? null : written;
  }

  /** The one colour that is nearest to a gradient: the mean of it from end to end. */
  private mean(gradient: XmlElement, style: Style): string | null {
    // One gradient can have the stops of another.
    let from = gradient;
    const stopsOf = (e: XmlElement): XmlElement[] => e.children.filter((c) => nameOf(c) === "stop");
    for (let i = 0; i < 8 && stopsOf(from).length === 0; i++) from = this.target(from)?.element ?? from;
    let last = 0;
    const stops = stopsOf(from).slice(0, 256).flatMap((element) => {
      const own = this.styles.of(element, style);
      const color = readColor(/^currentcolor$/i.test(own["stop-color"]) ? own.color : own["stop-color"]);
      last = Math.max(last, share(element.attributes.get("offset") ?? "0"));
      return color ? [{ at: last, color: [...color.slice(0, 3), color[3] * share(own["stop-opacity"])] }] : [];
    });
    const sum = [0, 0, 0, 0];
    stops.forEach(({ at, color }, i) => {
      const [before, after] = [stops[i - 1]?.at, stops[i + 1]?.at];
      const width = (before === undefined ? at : (at - before) / 2) + (after === undefined ? 1 - at : (after - at) / 2);
      sum[3]! += width * color[3]!;
      for (const c of [0, 1, 2]) sum[c]! += width * color[3]! * color[c]!;
    });
    return sum[3]! > 0 ? `rgb(${sum[0]! / sum[3]!} ${sum[1]! / sum[3]!} ${sum[2]! / sum[3]!} / ${sum[3]})` : null;
  }

  /** Whether a clip path is a plain rect around the whole drawing: several programs put one around everything. */
  private cutsNothing(value: string, view: { w: number; h: number }): boolean {
    const target = this.byId.get(/^url\(\s*["']?#([^"')]*)/.exec(value)?.[1] ?? "");
    const inner = target?.children.filter((c) => nameOf(c) !== null) ?? [];
    const rect = inner[0];
    if (!target || inner.length !== 1 || nameOf(rect!) !== "rect" || [target, rect!].some((e) => e.attributes.has("transform") || e.attributes.has("clipPathUnits"))) return false;
    const of = (key: string): number => this.length(rect!, key, { view }) ?? 0;
    return !rect!.attributes.has("rx") && of("x") <= 0 && of("y") <= 0 && of("x") + of("width") >= view.w && of("y") + of("height") >= view.h;
  }
}

/** A share from 0 to 1, written as such or as a percentage. */
const share = (text: string): number => Math.min(1, Math.max(0, readLength(text, 1) ?? 1));

/** What is drawn and what is not along a line, in turn, or null for a line without gaps. */
function dashes(text: string, scale: number): number[] | null {
  const n = numbersIn(text).map((v) => v * scale);
  if (n.length === 0 || n.some((v) => !(v >= 0)) || !(n.reduce((a, b) => a + b, 0) > 0)) return null;
  // An odd number of them starts over in the other role.
  return n.length % 2 === 1 ? [...n, ...n] : n;
}

/** The box of a part, line and all, as its left, top, right and bottom edge. */
function edgesOf({ segs, strokeWidth }: Part): [number, number, number, number] {
  const { x, y, w, h } = pathBounds(writePath(segs, 6));
  const edge = strokeWidth / 2;
  return [x - edge, y - edge, x + w + edge, y + h + edge];
}

/** Whether the boxes of two of these lie over each other, by more than a rounding. */
function areStacked(parts: readonly Part[]): boolean {
  const boxes = parts.map(edgesOf).sort((a, b) => a[0] - b[0]);
  return boxes.some(([, top, right, bottom], i) => {
    for (let k = i + 1; k < boxes.length && boxes[k]![0] < right - 1e-3; k++) if (boxes[k]![1] < bottom - 1e-3 && boxes[k]![3] > top + 1e-3) return true;
    return false;
  });
}

export const listed = (words: readonly string[]): string => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

export function readSvg(text: string): Drawing {
  const nothing = (problem: string, left: string[] = []): Drawing => ({ width: 0, height: 0, parts: [], left, showsThrough: false, problem });
  if (text.length > MAX_CHARACTERS) return nothing(`it is larger than ${MAX_CHARACTERS / 1e6} MB`);
  const { root, problem } = readXml(text);
  if (!root) return nothing(problem!);
  if (nameOf(root) !== "svg") return nothing(`it is no SVG drawing: its first element is <${root.name}>`);

  const box = readViewBox(root.attributes.get("viewBox"));
  const [w, h] = (["width", "height"] as const).map((side) => readLength(root.attributes.get(side), null) ?? 0) as [number, number];
  let size = box ? { w: box[2], h: box[3] } : w > 0 && h > 0 ? { w, h } : null;
  const reader = new Reader(root);
  try {
    reader.root(root, size ?? { w: 100, h: 100 }, box ? [1, 0, 0, 1, -box[0], -box[1]] : HERE);
  } catch (error) {
    if (error instanceof TooMuch) return nothing(error.message, [...reader.left]);
    throw error;
  }
  const left = [...reader.left];
  if (reader.parts.length === 0) return nothing(`nothing in it can be drawn${left.length > 0 ? `: it has only ${listed(left)}` : ""}`, left);

  // A drawing that does not say how large it is is as large as what is in it, lines and all.
  let matrix = HERE;
  if (!size) {
    const [x, y, x2, y2] = reader.parts.reduce(([x0, y0, x1, y1], part) => {
      const [left, top, right, bottom] = edgesOf(part);
      return [Math.min(x0, left), Math.min(y0, top), Math.max(x1, right), Math.max(y1, bottom)];
    }, [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number]);
    size = { w: x2 - x, h: y2 - y };
    matrix = [1, 0, 0, 1, -x, -y];
  }
  // A drawing 24 pixels wide may be shown a hundred times as large: it is its size that says which digits count.
  const digits = Math.min(12, Math.max(2, 5 - Math.floor(Math.log10(Math.max(size.w, size.h)))));
  return { width: size.w, height: size.h, parts: reader.parts.map(({ segs, ...part }) => ({ d: writePath(place(segs, matrix), digits), ...part })), left, showsThrough: reader.showsThrough, problem: null };
}
