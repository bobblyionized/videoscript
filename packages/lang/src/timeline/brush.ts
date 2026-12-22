/**
 * Lines as the areas that a brush leaves: thin at their ends, `taper 10% 35%`.
 *
 * A stroke of the canvas is as wide at one end as at the other. Here a line is
 * followed in short steps, each as wide as the brush is pressed there. As long
 * as it bends gently they make one ribbon; where it turns sharply, or so
 * tightly that the inner edge would run backwards, a new one begins and the
 * corner is filled. Every area turns the same way, so that all of them
 * together, filled as one path by the nonzero rule, are the line, also where
 * it crosses itself: there is no seam, and no place is painted twice.
 *
 * How far along the line something is goes by the line as it was before it was
 * bent, where the line knows that (`Polyline.along`).
 */
import type { Polyline } from "./path.js";

export interface Brush {
  width: number;
  /** The shares of its length over which a line grows from nothing at its start and goes back to nothing at its end. */
  taper: readonly [start: number, end: number];
  cap: "butt" | "round" | "square";
  join: "miter" | "round";
  /** What is drawn and what is not, in turn, in pixels along the line. */
  dash: readonly number[] | null;
}

type Point = [number, number];
/** The brush at one place: where, how far along the line, and half as wide as the line is there. */
interface Dab {
  x: number;
  y: number;
  s: number;
  r: number;
}
/** What lies between two dabs: which way it goes, and in which directions from their middles its edges touch the two circles. */
interface Edge {
  u: Point;
  touch: [left: Point, right: Point];
  /** The angle between the way it goes and the places where it touches: 90 degrees where the width stays the same, more where it grows. */
  open: number;
}

/** A corner whose tip would be longer than this many times the width is cut off, as that of an ordinary stroke is. */
const MITER_LIMIT = 4;
/** Turns smaller than this are those of a curve: their tip is as good as an arc. */
const SMALL_TURN = 0.2;
/** Pieces are no shorter than this, in pixels. */
const SHORTEST = 0.25;

const turned = ([x, y]: Point, by: number): Point => [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by)];
const from = (d: Dab, [x, y]: Point, by = d.r): Point => [d.x + x * by, d.y + y * by];

/** How hard the brush is pressed at a share of the way that is `over` long at that end: from 0 to 1, without a kink where it is reached. */
const pressure = (part: number, over: number): number => (over > 0 ? Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, part) / over)) : 1);

/** The line as places of the brush, close enough that its edge shows no corners where it tapers. */
function dabs(line: Polyline, brush: Brush, tolerance: number): Dab[] {
  const path = line.closed && line.points.length > 1 ? [...line.points, line.points[0]!] : line.points;
  let length = 0;
  const places = path.flatMap(([x, y], i) => {
    const [px, py] = path[i - 1] ?? [x, y];
    const step = Math.hypot(x - px, y - py);
    const before = length;
    length = line.along?.[i] ?? length + step;
    return i === 0 || (step > 0 && length > before) ? [{ x, y, s: length }] : [];
  });
  if (!(length > 0) || !Number.isFinite(length)) return [];

  const half = brush.width / 2;
  const [start, end] = brush.taper;
  const at = (x: number, y: number, s: number): Dab => ({ x, y, s, r: half * pressure(s / length, start) * pressure((length - s) / length, end) });
  // How far apart they may be where the taper bends most.
  const zones = brush.taper.filter((t) => t > 0).map((t) => t * length * (2 / Math.PI) * Math.sqrt((8 * tolerance) / half));
  const step = Math.max(SHORTEST, Math.min(Infinity, ...zones));
  const tapers = (a: number, b: number): boolean => a < start * length || b > length * (1 - end);
  return places.flatMap((b, i) => {
    const a = places[i - 1];
    if (!a) return [at(b.x, b.y, b.s)];
    const cuts = tapers(a.s, b.s) ? Math.max(1, Math.ceil((b.s - a.s) / step)) : 1;
    return Array.from({ length: cuts }, (_, k) => {
      const t = (k + 1) / cuts;
      // The last one is where the line itself has a point, to the last digit.
      return k === cuts - 1 ? at(b.x, b.y, b.s) : at(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.s + (b.s - a.s) * t);
    });
  });
}

/** What of a line lies between the gaps, each part by itself. */
function dashed(line: Dab[], dash: readonly number[] | null): Dab[][] {
  const period = dash ? dash.reduce((sum, d) => sum + d, 0) : 0;
  if (!dash || !(period > 0) || dash.some((d) => !(d >= 0))) return [line];
  const length = line.at(-1)!.s;
  const parts: Dab[][] = [];
  let i = 1;
  /** The brush at a place that lies no earlier than the one asked for before. */
  const at = (s: number): Dab => {
    while (i < line.length - 1 && line[i]!.s < s) i++;
    const [a, b] = [line[i - 1]!, line[i]!];
    const t = (s - a.s) / (b.s - a.s);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s, r: a.r + (b.r - a.r) * t };
  };
  let [s, turn] = [0, 0];
  // A pattern finer than can be seen would only take time.
  if (period < SHORTEST) return [line];
  for (; s < length; turn++) {
    const to = Math.min(length, s + dash[turn % dash.length]!);
    if (turn % 2 === 0 && to > s) {
      const first = at(s);
      const between: Dab[] = [];
      for (let k = i; k < line.length && line[k]!.s < to; k++) if (line[k]!.s > s) between.push(line[k]!);
      parts.push([first, ...between, at(to)]);
    }
    s = to;
  }
  return parts;
}

/** The areas that a brush leaves on these lines, to be filled together by the nonzero rule. Each line has its own taper and its own dashes. */
export function brushOutline(lines: readonly Polyline[], brush: Brush, tolerance = 0.1): Polyline[] {
  if (!(brush.width > 0) || !Number.isFinite(brush.width)) return [];
  const areas: Polyline[] = [];
  /** An area, turned the way that all of them turn. */
  const add = (points: Point[]): void => {
    let area = 0;
    points.forEach(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length]!;
      area += x * ny - nx * y;
    });
    if (Math.abs(area) > 1e-9) areas.push({ points: area > 0 ? points : points.reverse(), closed: true });
  };
  /** Points on the circle of a dab, from the direction `m` on over an angle. */
  const arc = (d: Dab, m: Point, over: number): Point[] => {
    const n = Math.max(1, Math.ceil(Math.abs(over) / (2 * Math.acos(Math.max(0, 1 - tolerance / d.r)))));
    return Array.from({ length: n + 1 }, (_, k) => from(d, turned(m, (over * k) / n)));
  };

  /** What joins two dabs, or null where one lies wholly in the other. */
  const edge = (a: Dab, b: Dab): Edge | null => {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const lean = (a.r - b.r) / d;
    if (!(Math.abs(lean) < 1)) return null;
    const u: Point = [(b.x - a.x) / d, (b.y - a.y) / d];
    const out = Math.sqrt(1 - lean * lean);
    const side = (sign: number): Point => [u[0] * lean - sign * u[1] * out, u[1] * lean + sign * u[0] * out];
    return { u, touch: [side(-1), side(1)], open: Math.acos(lean) };
  };

  /** The angle from one direction to another. */
  const angle = (m: Point, n: Point): number => Math.atan2(m[0] * n[1] - m[1] * n[0], m[0] * n[0] + m[1] * n[1]);
  /** Where the edges before and after a dab meet, on either side, when it is a gentle turn between them. */
  const bent = (d: Dab, before: Edge | null, after: Edge | null): [Point, Point] | null => {
    if (!before || !after) return null;
    const turns = before.touch.map((m, side) => angle(m, after.touch[side]!));
    if (turns.some((turn) => Math.abs(turn) >= SMALL_TURN)) return null;
    return before.touch.map((m, side) => from(d, turned(m, turns[side]! / 2), d.r / Math.cos(turns[side]! / 2))) as [Point, Point];
  };

  /** Fills the corner between two edges on the side where it is open. */
  const corner = (d: Dab, before: Edge, after: Edge): void => {
    for (const side of [0, 1] as const) {
      const [m, n] = [before.touch[side], after.touch[side]];
      const open = side === 0 ? 1 : -1;
      let turn = angle(m, n);
      // Straight back: which way round is no question of the last digit.
      if (Math.PI - Math.abs(turn) < 1e-6) turn = open * Math.PI;
      if (!(turn * open > 0)) continue;
      const tip = 1 / Math.cos(turn / 2);
      const sharp = Math.abs(turn) < SMALL_TURN || (brush.join === "miter" && tip > 0 && tip <= MITER_LIMIT);
      if (sharp) add([[d.x, d.y], from(d, m), from(d, turned(m, turn / 2), d.r * tip), from(d, n)]);
      else if (brush.join === "round") add([[d.x, d.y], ...arc(d, m, turn)]);
      else add([[d.x, d.y], from(d, m), from(d, n)]);
    }
  };

  /** An end that has a width. */
  const cap = (d: Dab, { u, touch: [left, right], open }: Edge, first: boolean): void => {
    if (!(d.r > 0) || brush.cap === "butt") return;
    if (brush.cap === "round") return add([[d.x, d.y], ...(first ? arc(d, right, 2 * (Math.PI - open)) : arc(d, left, 2 * open))]);
    const out = first ? -d.r : d.r;
    const [l, r] = [from(d, left), from(d, right)];
    add([l, [l[0] + u[0] * out, l[1] + u[1] * out], [r[0] + u[0] * out, r[1] + u[1] * out], r]);
  };

  for (const line of lines) {
    const whole = dabs(line, brush, tolerance);
    if (whole.length < 2) continue;
    const parts = dashed(whole, brush.dash);
    /** A closed line has no ends, unless it is thin where they would be. */
    const ring = line.closed && parts[0] === whole && brush.taper.every((t) => !(t > 0));
    for (const part of parts) {
      const n = part.length - 1;
      const edges = part.slice(1).map((b, i) => edge(part[i]!, b));
      const after = (i: number): number | null => (i + 1 < n ? i + 1 : ring ? 0 : null);
      /** For each edge, where it meets the next one if it does so gently. */
      const meets = edges.map((e, i) => (after(i) === null ? null : bent(part[i + 1]!, e, edges[after(i)!]!)));
      const before = (i: number): number | null => (i > 0 ? i - 1 : ring ? n - 1 : null);
      const start = (i: number, side: 0 | 1): Point => (before(i) === null ? null : meets[before(i)!])?.[side] ?? from(part[i]!, edges[i]!.touch[side]);
      const end = (i: number, side: 0 | 1): Point => meets[i]?.[side] ?? from(part[i + 1]!, edges[i]!.touch[side]);
      // An edge that would run backwards between two such places is a piece by itself. That moves the places of its neighbours, so they are asked again.
      for (let settled = false; !settled; ) {
        settled = true;
        edges.forEach((e, i) => {
          if (!e || (!meets[i] && !(before(i) !== null && meets[before(i)!]))) return;
          const forward = ([0, 1] as const).every((side) => {
            const [a, b] = [start(i, side), end(i, side)];
            return (b[0] - a[0]) * e.u[0] + (b[1] - a[1]) * e.u[1] > 0;
          });
          if (forward) return;
          meets[i] = null;
          if (before(i) !== null) meets[before(i)!] = null;
          settled = false;
        });
      }

      /** Where a ribbon begins or ends inside a line it does so in the middle of it: the places that two edges touch there do not lie opposite each other. */
      const middle = (d: Dab, inside: boolean): Point[] => (inside || brush.cap === "round" ? [[d.x, d.y]] : []);
      let [lefts, rights]: [Point[], Point[]] = [[], []];
      edges.forEach((e, i) => {
        const [a, b] = [part[i]!, part[i + 1]!];
        if (!e) {
          // A brush that grows faster than it moves leaves a dot.
          if (Math.max(a.r, b.r) > 0) add(arc(a.r > b.r ? a : b, [1, 0], 2 * Math.PI));
          return;
        }
        if (lefts.length === 0) {
          lefts = [...(before(i) !== null && meets[before(i)!] ? [] : middle(a, before(i) !== null)), start(i, 0)];
          rights = [start(i, 1)];
        }
        lefts.push(end(i, 0));
        rights.push(end(i, 1));
        const next = after(i);
        if (!meets[i] || next === 0) {
          add([...lefts, ...(meets[i] ? [] : middle(b, next !== null)), ...rights.reverse()]);
          [lefts, rights] = [[], []];
        }
        if (next !== null && !meets[i] && edges[next]) corner(b, e, edges[next]);
      });
      const [first, last] = [edges[0], edges.at(-1)];
      if (first && !ring) cap(part[0]!, first, true);
      if (last && !ring) cap(part[n]!, last, false);
    }
  }
  return areas;
}
