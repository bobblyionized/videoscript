/** A path reduced to absolute moves, lines, cubic curves and closes. */
export type PathSeg =
  | { kind: "M"; x: number; y: number }
  | { kind: "L"; x: number; y: number }
  | { kind: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { kind: "Z" };

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What a path's data comes to, and where reading it stopped if it could not be read to the end. */
export interface PathData {
  /** Everything up to the last complete command. */
  segs: PathSeg[];
  /** `at` is an index into the string; the length of the string when it is cut short. */
  problem: { at: number; why: string } | null;
}

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
/** What may stand between two numbers, or a number and a command: spaces, with one comma at most. */
const SEPARATOR = /\s*,?\s*/y;
/** How many numbers each command takes at a time. */
const ARGS: ReadonlyMap<string, number> = new Map([["M", 2], ["L", 2], ["H", 1], ["V", 1], ["C", 6], ["S", 4], ["Q", 4], ["T", 2], ["A", 7], ["Z", 0]]);
/** The same limit as for a number of the language. It keeps every sum and product made from them finite. */
const MAX_NUMBER = 1e9;

/**
 * Converts an SVG elliptical arc to cubic curves (the standard
 * endpoint-to-centre conversion). An ellipse so thin that the arithmetic runs
 * out of digits is a line, as one with no width at all is.
 */
function arcToCubics(
  x0: number, y0: number, rxIn: number, ryIn: number, rotDeg: number, large: boolean, sweep: boolean, x: number, y: number,
): PathSeg[] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0 || (x0 === x && y0 === y)) return [{ kind: "L", x, y }];
  const phi = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x0 - x) / 2;
  const dy = (y0 - y) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  const lambda = Math.hypot(x1p / rx, y1p / ry);
  if (lambda > 1) {
    rx *= lambda;
    ry *= lambda;
  }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const coef = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x0 + x) / 2;
  const cy = sin * cxp + cos * cyp + (y0 + y) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const theta1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let delta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;

  const pieces = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / pieces;
  const k = (4 / 3) * Math.tan(step / 4);
  const out: PathSeg[] = [];
  const point = (t: number): [number, number, number, number] => {
    const ct = Math.cos(t);
    const st = Math.sin(t);
    return [cx + rx * ct * cos - ry * st * sin, cy + rx * ct * sin + ry * st * cos, -rx * st * cos - ry * ct * sin, -rx * st * sin + ry * ct * cos];
  };
  for (let i = 0; i < pieces; i++) {
    const a = theta1 + i * step;
    const b = a + step;
    const [ax, ay, adx, ady] = point(a);
    const [bx, by, bdx, bdy] = point(b);
    const seg = { x1: ax + k * adx, y1: ay + k * ady, x2: bx - k * bdx, y2: by - k * bdy, x: bx, y: by };
    if (!Object.values(seg).every(Number.isFinite)) return [{ kind: "L", x, y }];
    out.push({ kind: "C", ...seg });
  }
  return out;
}

/**
 * Reads SVG path data into absolute segments. It never throws: at the first
 * thing that cannot be read it stops, and says where that is and why.
 */
export function readPath(d: string): PathData {
  const out: PathSeg[] = [];
  let pos = 0;
  const stop = (at: number, why: string): PathData => ({ segs: out, problem: { at, why } });
  /** Moves past what the pattern matches here, and gives the text of it. */
  const take = (pattern: RegExp): string => {
    pattern.lastIndex = pos;
    const text = pattern.exec(d)?.[0] ?? "";
    pos += text.length;
    return text;
  };

  /** The command that numbers belong to: `written` is its letter in the string, which after a move is not what is done. */
  let cmd = "";
  let written = "";
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let lastCtrlX = 0;
  let lastCtrlY = 0;
  let lastKind = "";

  if (d.trim() === "") return stop(0, "there is no path data");
  take(/\s*/y);
  if (d[pos] !== "M" && d[pos] !== "m") return stop(pos, 'path data starts with "M"');
  for (;;) {
    take(SEPARATOR);
    if (pos === d.length) return { segs: out, problem: null };
    const next = String.fromCodePoint(d.codePointAt(pos)!);
    if (ARGS.has(next.toUpperCase())) {
      cmd = written = next;
      pos++;
    } else if (!/[-+.\d]/.test(next)) return stop(pos, `"${next}" is not a command`);
    else if (cmd === "") return stop(pos, "a command is missing before this number");
    const upper = cmd.toUpperCase();
    const count = ARGS.get(upper)!;
    const rel = cmd !== upper;
    if (count === 0) {
      out.push({ kind: "Z" });
      cx = startX;
      cy = startY;
      lastKind = "Z";
      cmd = "";
      continue;
    }
    const a: number[] = [];
    while (a.length < count) {
      take(SEPARATOR);
      const at = pos;
      // A flag is one digit, and the number after it may follow at once: `0 01100 0` is 0, 0, 1, 100 and 0.
      const flag = upper === "A" && (a.length === 3 || a.length === 4);
      const text = take(flag ? /[01]/y : NUMBER);
      if (text === "") {
        if (flag && at < d.length) return stop(at, 'an arc\'s fourth and fifth values are flags, "0" or "1"');
        return stop(at, count === 1 ? `"${written}" takes a number, and it is missing here` : `"${written}" takes ${count} numbers at a time, and one is missing here`);
      }
      const n = Number(text);
      if (Math.abs(n) > MAX_NUMBER) return stop(at, "this number is too large");
      a.push(n);
    }

    const ox = rel ? cx : 0;
    const oy = rel ? cy : 0;
    switch (upper) {
      case "M":
        cx = a[0]! + ox;
        cy = a[1]! + oy;
        startX = cx;
        startY = cy;
        out.push({ kind: "M", x: cx, y: cy });
        // Further coordinate pairs after a move are implicit line-tos.
        cmd = rel ? "l" : "L";
        break;
      case "L":
        cx = a[0]! + ox;
        cy = a[1]! + oy;
        out.push({ kind: "L", x: cx, y: cy });
        break;
      case "H":
        cx = a[0]! + ox;
        out.push({ kind: "L", x: cx, y: cy });
        break;
      case "V":
        cy = a[0]! + oy;
        out.push({ kind: "L", x: cx, y: cy });
        break;
      case "C":
        lastCtrlX = a[2]! + ox;
        lastCtrlY = a[3]! + oy;
        out.push({ kind: "C", x1: a[0]! + ox, y1: a[1]! + oy, x2: lastCtrlX, y2: lastCtrlY, x: a[4]! + ox, y: a[5]! + oy });
        cx = a[4]! + ox;
        cy = a[5]! + oy;
        break;
      case "S": {
        const x1 = lastKind === "C" ? 2 * cx - lastCtrlX : cx;
        const y1 = lastKind === "C" ? 2 * cy - lastCtrlY : cy;
        lastCtrlX = a[0]! + ox;
        lastCtrlY = a[1]! + oy;
        out.push({ kind: "C", x1, y1, x2: lastCtrlX, y2: lastCtrlY, x: a[2]! + ox, y: a[3]! + oy });
        cx = a[2]! + ox;
        cy = a[3]! + oy;
        break;
      }
      case "Q":
      case "T": {
        let qx: number;
        let qy: number;
        let ex: number;
        let ey: number;
        if (upper === "Q") {
          qx = a[0]! + ox;
          qy = a[1]! + oy;
          ex = a[2]! + ox;
          ey = a[3]! + oy;
        } else {
          qx = lastKind === "Q" ? 2 * cx - lastCtrlX : cx;
          qy = lastKind === "Q" ? 2 * cy - lastCtrlY : cy;
          ex = a[0]! + ox;
          ey = a[1]! + oy;
        }
        // A quadratic curve written as the equivalent cubic.
        out.push({
          kind: "C",
          x1: cx + (2 / 3) * (qx - cx), y1: cy + (2 / 3) * (qy - cy),
          x2: ex + (2 / 3) * (qx - ex), y2: ey + (2 / 3) * (qy - ey),
          x: ex, y: ey,
        });
        lastCtrlX = qx;
        lastCtrlY = qy;
        cx = ex;
        cy = ey;
        break;
      }
      case "A": {
        const ex = a[5]! + ox;
        const ey = a[6]! + oy;
        out.push(...arcToCubics(cx, cy, a[0]!, a[1]!, a[2]!, a[3]! !== 0, a[4]! !== 0, ex, ey));
        cx = ex;
        cy = ey;
        break;
      }
    }
    lastKind = upper === "S" ? "C" : upper === "T" ? "Q" : upper;
  }
}

/** The segments of SVG path data, up to the last complete command when something in it cannot be read. */
export const parsePath = (d: string): PathSeg[] => readPath(d).segs;

/** Extreme values of one coordinate of a cubic curve on 0..1, including its end points. */
function cubicExtent(p0: number, p1: number, p2: number, p3: number): [number, number] {
  let lo = Math.min(p0, p3);
  let hi = Math.max(p0, p3);
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  const at = (t: number) => {
    const m = 1 - t;
    return m * m * m * p0 + 3 * m * m * t * p1 + 3 * m * t * t * p2 + t * t * t * p3;
  };
  // The curve turns where at² + bt + c is zero. For a quadratic curve `a` is nothing but the rounding error of its cubic form, and
  // the textbook formula then loses every digit of the one root that counts. Adding two numbers of the same sign loses none, and
  // needs no limit for what is small. A root that is not there comes out as no number or an infinite one, and is passed over.
  const s = Math.sqrt(b * b - 4 * a * c);
  const q = -(b + (b < 0 ? -s : s)) / 2;
  for (const t of [q / a, c / q]) {
    if (t > 0 && t < 1) {
      const v = at(t);
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  }
  return [lo, hi];
}

/** Tight bounding box of SVG path data. An empty or unreadable path gives an empty box at the origin. */
export function pathBounds(d: string): Box {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const s of parsePath(d)) {
    if (s.kind === "M") {
      add(s.x, s.y);
      cx = sx = s.x;
      cy = sy = s.y;
    } else if (s.kind === "L") {
      add(s.x, s.y);
      cx = s.x;
      cy = s.y;
    } else if (s.kind === "C") {
      const [x0, x1] = cubicExtent(cx, s.x1, s.x2, s.x);
      const [y0, y1] = cubicExtent(cy, s.y1, s.y2, s.y);
      add(x0, y0);
      add(x1, y1);
      cx = s.x;
      cy = s.y;
    } else {
      cx = sx;
      cy = sy;
    }
  }
  if (![minX, minY, maxX, maxY].every(Number.isFinite)) return { x: 0, y: 0, w: 0, h: 0 };
  const r = (n: number) => Math.round(n * 1e6) / 1e6;
  return { x: r(minX), y: r(minY), w: r(maxX - minX), h: r(maxY - minY) };
}

export interface Polyline {
  points: [number, number][];
  closed: boolean;
  /** For a line that has been bent: how far along the line each point was before that, in pixels, and for a closed one the length of all of it at the end. */
  along?: number[];
}

/**
 * Flattens SVG path data into polylines, one per subpath. Curves are split until
 * they are within `tolerance` pixels of the true curve.
 */
export function flattenPath(d: string, tolerance = 0.25): Polyline[] {
  const lines: Polyline[] = [];
  let current: Polyline | null = null;
  let cx = 0;
  let cy = 0;
  const push = (x: number, y: number) => {
    if (!current) {
      current = { points: [[cx, cy]], closed: false };
      lines.push(current);
    }
    const last = current.points[current.points.length - 1]!;
    if (last[0] !== x || last[1] !== y) current.points.push([x, y]);
  };
  for (const s of parsePath(d)) {
    if (s.kind === "M") {
      current = { points: [[s.x, s.y]], closed: false };
      lines.push(current);
      cx = s.x;
      cy = s.y;
    } else if (s.kind === "L") {
      push(s.x, s.y);
      cx = s.x;
      cy = s.y;
    } else if (s.kind === "C") {
      // The control polygon's length bounds the curve's; enough steps keep each chord within tolerance.
      const len = Math.hypot(s.x1 - cx, s.y1 - cy) + Math.hypot(s.x2 - s.x1, s.y2 - s.y1) + Math.hypot(s.x - s.x2, s.y - s.y2);
      const steps = Math.min(256, Math.max(2, Math.ceil(Math.sqrt(len / Math.max(tolerance, 0.01)) * 1.2)));
      const x0 = cx;
      const y0 = cy;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const m = 1 - t;
        push(
          m * m * m * x0 + 3 * m * m * t * s.x1 + 3 * m * t * t * s.x2 + t * t * t * s.x,
          m * m * m * y0 + 3 * m * m * t * s.y1 + 3 * m * t * t * s.y2 + t * t * t * s.y,
        );
      }
      cx = s.x;
      cy = s.y;
    } else if (current) {
      const cur: Polyline = current;
      cur.closed = true;
      cx = cur.points[0]![0];
      cy = cur.points[0]![1];
      current = null;
    }
  }
  return lines.filter((l) => l.points.length > 1);
}

/** Length of a polyline, including the closing edge when it is closed. */
export function polylineLength(line: Polyline): number {
  let total = 0;
  for (let i = 1; i < line.points.length; i++) {
    total += Math.hypot(line.points[i]![0] - line.points[i - 1]![0], line.points[i]![1] - line.points[i - 1]![1]);
  }
  if (line.closed && line.points.length > 1) {
    const a = line.points[0]!;
    const b = line.points[line.points.length - 1]!;
    total += Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  return total;
}
