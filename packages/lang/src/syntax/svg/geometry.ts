/** Where the shapes of a drawing are: its lengths, transforms and outlines. */
import type { PathSeg } from "../../timeline/path.js";

/** `x' = a x + c y + e` and `y' = b x + d y + f`, in the order in which SVG writes them. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];
export const HERE: Matrix = [1, 0, 0, 1, 0, 0];

/** First `inner`, then `outer`. */
export const within = (outer: Matrix, inner: Matrix): Matrix => {
  const [a, b, c, d, e, f] = outer;
  const [g, h, i, j, k, l] = inner;
  return [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
};

/** How much larger things are drawn. When it is not the same in every direction, the mean of them. */
export const scaleOf = ([a, b, c, d]: Matrix): number => Math.sqrt(Math.abs(a * d - b * c));

/** What a point may lie beside a line, as a part of how long that is, and be on it. */
const BESIDE = 1e-6;

/** Whether every part of an outline runs along one straight line. Nothing is inside of it then. */
export function isStraight(segs: readonly PathSeg[]): boolean {
  const lines: [x: number, y: number][][] = [];
  for (const seg of segs) {
    if (seg.kind === "M") lines.push([[seg.x, seg.y]]);
    else if (seg.kind === "L") lines.at(-1)?.push([seg.x, seg.y]);
    else if (seg.kind === "C") lines.at(-1)?.push([seg.x1, seg.y1], [seg.x2, seg.y2], [seg.x, seg.y]);
  }
  return lines.every((points) => {
    const [x, y] = points[0]!;
    const [far, length] = points.reduce<readonly [readonly [number, number], number]>(([best, most], p) => (Math.hypot(p[0] - x, p[1] - y) > most ? [p, Math.hypot(p[0] - x, p[1] - y)] : [best, most]), [points[0]!, 0]);
    return points.every((p) => Math.abs((p[0] - x) * (far[1] - y) - (p[1] - y) * (far[0] - x)) <= BESIDE * length * length);
  });
}

const NUMBERS = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
/** The numbers in a list, however they are kept apart: `10,20`, `10 20`, `10-20`. */
export const numbersIn = (text: string): number[] => (text.match(NUMBERS) ?? []).map(Number);

const turned = (degrees: number): Matrix => {
  const t = (degrees * Math.PI) / 180;
  return [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0];
};
const slope = (degrees: number): number => Math.tan((degrees * Math.PI) / 180);

/** One step of a transform, or null when there is none of that name or it has too few numbers. */
function step(name: string, n: number[]): Matrix | null {
  const [a, b, c] = n;
  if (a === undefined) return null;
  switch (name) {
    case "matrix": return n.length >= 6 ? (n.slice(0, 6) as unknown as Matrix) : null;
    case "translate": return [1, 0, 0, 1, a, b ?? 0];
    case "scale": return [a, 0, 0, b ?? a, 0, 0];
    case "rotate": return b === undefined || c === undefined ? turned(a) : within([1, 0, 0, 1, b, c], within(turned(a), [1, 0, 0, 1, -b, -c]));
    case "skewX": return [1, 0, slope(a), 1, 0, 0];
    case "skewY": return [1, slope(a), 0, 1, 0, 0];
    default: return null;
  }
}

/** A `transform`. One that cannot be read to its end changes nothing, as in a browser. */
export function readTransform(text: string): Matrix {
  let matrix = HERE;
  const steps = text.split(")");
  const rest = steps.pop()!.trim();
  if (rest !== "") return HERE;
  for (const written of steps) {
    const open = written.indexOf("(");
    const next = open < 0 ? null : step(written.slice(0, open).replace(/^[\s,]+|\s+$/g, ""), numbersIn(written.slice(open + 1)));
    if (!next) return HERE;
    matrix = within(matrix, next);
  }
  return matrix;
}

/** Pixels in one of each unit. A font's size is not known here; 16 px is what a browser starts with. */
const UNITS: ReadonlyMap<string, number> = new Map([["", 1], ["px", 1], ["pt", 4 / 3], ["pc", 16], ["in", 96], ["cm", 96 / 2.54], ["mm", 9.6 / 2.54], ["q", 2.4 / 2.54], ["em", 16], ["rem", 16], ["ex", 8]]);

/** A length in pixels, or null for what is none. `whole` is what a percentage is a part of; without it a percentage is none. */
export function readLength(text: string | undefined, whole: number | null): number | null {
  const found = /^\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)(%|[a-z]{0,3})\s*$/i.exec(text ?? "");
  if (!found) return null;
  const n = Number(found[1]);
  if (found[2] === "%") return whole === null ? null : (n / 100) * whole;
  const unit = UNITS.get(found[2]!.toLowerCase());
  return unit === undefined ? null : n * unit;
}

/** What puts a box into a frame of `w` by `h` at the origin, by the rules of `preserveAspectRatio`: as large as fits, in the middle, unless it says otherwise. */
export function fit([x, y, boxW, boxH]: readonly number[], w: number, h: number, aspect = ""): Matrix {
  const [sx, sy] = [w / boxW!, h / boxH!];
  if (/^\s*none/.test(aspect)) return [sx, 0, 0, sy, -x! * sx, -y! * sy];
  const s = /slice\s*$/.test(aspect) ? Math.max(sx, sy) : Math.min(sx, sy);
  const share = (axis: string): number => ({ Min: 0, Max: 1 })[new RegExp(`${axis}(Min|Mid|Max)`).exec(aspect)?.[1] as "Min" | "Max"] ?? 0.5;
  return [s, 0, 0, s, (w - boxW! * s) * share("x") - x! * s, (h - boxH! * s) * share("Y") - y! * s];
}

/** A `viewBox`: left, top, width and height, or null when there is none that has a size. */
export function readViewBox(text: string | undefined): [number, number, number, number] | null {
  const n = numbersIn(text ?? "");
  return n.length === 4 && n[2]! > 0 && n[3]! > 0 ? (n as [number, number, number, number]) : null;
}

/**
 * Path data for the shapes that have a name. They start where the language's
 * own do, a rect at the left end of its top edge and an ellipse at the top,
 * and run clockwise, so that a line that is drawn on comes from there.
 */
export const outlines = {
  rect(x: number, y: number, w: number, h: number, rx: number, ry: number): string {
    if (!(rx > 0 && ry > 0)) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
    const arc = `A${rx} ${ry} 0 0 1 `;
    return `M${x + rx} ${y}H${x + w - rx}${arc}${x + w} ${y + ry}V${y + h - ry}${arc}${x + w - rx} ${y + h}H${x + rx}${arc}${x} ${y + h - ry}V${y + ry}${arc}${x + rx} ${y}Z`;
  },
  ellipse(cx: number, cy: number, rx: number, ry: number): string {
    const arc = `A${rx} ${ry} 0 0 1 `;
    return `M${cx} ${cy - ry}${arc}${cx + rx} ${cy}${arc}${cx} ${cy + ry}${arc}${cx - rx} ${cy}${arc}${cx} ${cy - ry}Z`;
  },
  points(n: number[], closed: boolean): string {
    const pairs = Array.from({ length: Math.floor(n.length / 2) }, (_, i) => `${n[2 * i]} ${n[2 * i + 1]}`);
    return pairs.length < 2 ? "" : `M${pairs.join("L")}${closed ? "Z" : ""}`;
  },
};

/** An outline, moved. */
export function place(segs: readonly PathSeg[], [a, b, c, d, e, f]: Matrix): PathSeg[] {
  const at = (x: number, y: number): [number, number] => [a * x + c * y + e, b * x + d * y + f];
  return segs.map((s): PathSeg => {
    if (s.kind === "Z") return s;
    const [x, y] = at(s.x, s.y);
    if (s.kind !== "C") return { kind: s.kind, x, y };
    const [[x1, y1], [x2, y2]] = [at(s.x1, s.y1), at(s.x2, s.y2)];
    return { kind: "C", x1, y1, x2, y2, x, y };
  });
}

/** An outline as path data, with so many digits after the point. */
export function writePath(segs: readonly PathSeg[], digits: number): string {
  const by = 10 ** digits;
  // Adding 0 makes 0 of -0.
  const n = (v: number): number => Math.round(v * by) / by + 0;
  return segs.map((s) => (s.kind === "Z" ? "Z" : s.kind === "C" ? `C${n(s.x1)} ${n(s.y1)} ${n(s.x2)} ${n(s.y2)} ${n(s.x)} ${n(s.y)}` : `${s.kind}${n(s.x)} ${n(s.y)}`)).join("");
}
