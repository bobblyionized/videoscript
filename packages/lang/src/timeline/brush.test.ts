import { describe, expect, it } from "vitest";
import { brushOutline, type Brush } from "./brush.js";
import { shapeOutline, trimPolylines } from "./outline.js";
import { flattenPath, type Polyline } from "./path.js";

type Point = [number, number];
const plain: Brush = { width: 20, taper: [0, 0], cap: "butt", join: "miter", dash: null };
const line = (...points: Point[]): Polyline => ({ points, closed: false });
const straight = line([0, 0], [200, 0]);

/** How often polygons go round a point, each way counted against the other. */
function winding(polygons: Polyline[], [x, y]: Point): number {
  let n = 0;
  for (const { points } of polygons) {
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length]!;
      if (ay <= y !== by <= y) {
        const side = (bx - ax) * (y - ay) - (x - ax) * (by - ay);
        if (by > ay ? side > 0 : side < 0) n += by > ay ? 1 : -1;
      }
    });
  }
  return n;
}
const covers = (polygons: Polyline[], x: number, y: number): boolean => winding(polygons, [x, y]) !== 0;
/** How much ink there is on the upright line through `x`. */
const widthAt = (polygons: Polyline[], at: number): number => {
  const x = at + 1e-5; // beside the points of the pieces, not on them
  const crossings = polygons.flatMap(({ points }) => points.flatMap(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]!;
    return ax <= x !== bx <= x ? [{ y: ay + ((x - ax) / (bx - ax)) * (by - ay), way: bx > ax ? 1 : -1 }] : [];
  })).sort((a, b) => a.y - b.y);
  let [n, ink] = [0, 0];
  crossings.forEach(({ y, way }, i) => {
    n += way;
    if (n !== 0) ink += crossings[i + 1]!.y - y;
  });
  return ink;
};

/** What a brush leaves that is a disc whose size follows the taper: whether a place is inside, or how far from the edge. */
function pressed(source: Polyline, width: number, [start, end]: readonly [number, number]): (p: Point) => number {
  const path = source.closed ? [...source.points, source.points[0]!] : source.points;
  const at: { x: number; y: number; s: number }[] = [];
  let length = 0;
  path.forEach(([x, y], i) => {
    if (i === 0) return void at.push({ x, y, s: 0 });
    const [px, py] = path[i - 1]!;
    const d = Math.hypot(x - px, y - py);
    const n = Math.ceil(d / 0.25);
    for (let k = 1; k <= n; k++) at.push({ x: px + ((x - px) * k) / n, y: py + ((y - py) * k) / n, s: length + (d * k) / n });
    length += d;
  });
  const share = (part: number, over: number): number => (over > 0 ? Math.sin((Math.PI / 2) * Math.min(1, part / over)) : 1);
  const discs = at.map(({ x, y, s }) => ({ x, y, r: (width / 2) * share(s / length, start) * share(1 - s / length, end) }));
  return ([x, y]) => Math.max(...discs.map((d) => d.r - Math.hypot(x - d.x, y - d.y)));
}

describe("brushOutline", () => {
  it("is as wide as it is told", () => {
    const flat = brushOutline([straight], plain);
    for (const x of [1, 50, 199]) expect(widthAt(flat, x)).toBeCloseTo(20, 1);
    expect([covers(flat, -0.1, 0), covers(flat, 200.1, 0)]).toEqual([false, false]);
  });

  it("grows from nothing over the share that it is told", () => {
    const tapered = brushOutline([straight], { ...plain, taper: [0.5, 0] });
    expect(widthAt(tapered, 50)).toBeCloseTo(20 * Math.SQRT1_2, 0);
    expect(widthAt(tapered, 150)).toBeCloseTo(20, 1);
    expect(widthAt(tapered, 1)).toBeLessThan(1);
    const both = brushOutline([straight], { ...plain, taper: [0.25, 0.75] });
    expect(widthAt(both, 25)).toBeCloseTo(widthAt(both, 125), 0);
    // Counted along what is seen: the half that is left of it has the same shape on half the way.
    const half = brushOutline(trimPolylines([straight], 0.5, 1), { ...plain, taper: [0.5, 0] });
    expect(widthAt(half, 125)).toBeCloseTo(20 * Math.SQRT1_2, 0);
  });

  it("has no steps in a taper", () => {
    const tapered = brushOutline([straight], { ...plain, width: 60, taper: [0.4, 0.4] });
    const widths = Array.from({ length: 78 }, (_, i) => widthAt(tapered, 2 + i));
    const growth = widths.slice(1).map((w, i) => w - widths[i]!);
    // It grows by less and less, all the way.
    growth.slice(1).forEach((g, i) => expect(g).toBeLessThanOrEqual(growth[i]! + 0.06));
    expect(Math.min(...growth)).toBeGreaterThan(0);
  });

  it.each([
    ["a sharp turn", line([0, 0], [120, 0], [20, 30]), [0, 0]],
    ["a turn back", line([0, 0], [120, 0], [10, 0]), [0, 0]],
    ["a signature", flattenPath("M 0 60 C 40 -40 60 -40 60 30 S 20 90 40 40 S 120 -30 130 40 S 90 90 200 20")[0]!, [0.3, 0.6]],
    ["a loop in its own width", flattenPath("M 0 40 C 90 40 60 10 50 20 S 30 40 130 45")[0]!, [0, 0.5]],
    ["a short thick one", line([0, 0], [6, 2]), [0.5, 0.5]],
    ["a circle", shapeOutline({ kind: "ellipse", w: 120, h: 80 })[0]!, [0.5, 0.5]],
  ] as const)("covers what a round brush covers, and nothing else: %s", (_, source, taper) => {
    const width = 24;
    const drawn = brushOutline([source], { width, taper, cap: "round", join: "round", dash: null });
    const inside = pressed(source, width, taper);
    const xs = source.points.map((p) => p[0]);
    const ys = source.points.map((p) => p[1]);
    let compared = 0;
    for (let i = 0; i < 3000; i++) {
      const p: Point = [Math.min(...xs) - 20 + ((i * 0.754877666) % 1) * (Math.max(...xs) - Math.min(...xs) + 40), Math.min(...ys) - 20 + ((i * 0.569840291) % 1) * (Math.max(...ys) - Math.min(...ys) + 40)];
      const depth = inside(p);
      if (Math.abs(depth) < 0.25) continue;
      compared++;
      expect(covers(drawn, ...p), `${p}, ${depth.toFixed(2)} inside`).toBe(depth > 0);
    }
    expect(compared).toBeGreaterThan(2000);
  });

  it("turns every piece the same way, so that one never takes away from another", () => {
    const drawn = brushOutline([line([0, 0], [120, 0], [20, 30], [80, -40], [80, 50])], { ...plain, taper: [0.2, 0.2], join: "round", cap: "round" });
    for (let i = 0; i < 2000; i++) expect(winding(drawn, [((i * 0.7548) % 1) * 160 - 20, ((i * 0.5698) % 1) * 140 - 60])).toBeGreaterThanOrEqual(0);
  });

  it("ends as it is told", () => {
    const ends = (cap: Brush["cap"]) => brushOutline([straight], { ...plain, cap });
    expect([covers(ends("square"), -9.9, 9.9), covers(ends("square"), -10.1, 0)]).toEqual([true, false]);
    expect([covers(ends("round"), -9.8, 0), covers(ends("round"), -9.9, 9.9), covers(ends("round"), 209.8, 0)]).toEqual([true, false, true]);
    // A tapered end has no width that could be capped.
    expect(covers(brushOutline([straight], { ...plain, cap: "square", taper: [0.1, 0] }), -0.5, 0)).toBe(false);
  });

  it("turns corners as it is told", () => {
    const corner = line([0, 0], [100, 0], [100, 100]);
    const turned = (join: Brush["join"]) => brushOutline([corner], { ...plain, join });
    expect([covers(turned("miter"), 109.9, -9.9), covers(turned("round"), 109.9, -9.9)]).toEqual([true, false]);
    expect(covers(turned("round"), 106.9, -6.9)).toBe(true);
    // A point whose tip would be longer than four times the width is cut off, as in a drawing of the web. This one would be five times as long.
    const needle = brushOutline([line([0, 0], [200, 0], [0, 80])], plain);
    expect([covers(needle, 201, -1), covers(needle, 225, -5)]).toEqual([true, false]);
    // And this one is a little over three times.
    const point = brushOutline([line([0, 0], [200, 0], [0, 138])], plain);
    expect(covers(point, 225, -8.5)).toBe(true);
  });

  it("closes what is closed, unless it is tapered", () => {
    const square = shapeOutline({ kind: "rect", w: 100, h: 100, radius: 0 });
    const closed = brushOutline(square, plain);
    expect([covers(closed, -9.9, -9.9), covers(closed, 50, 50), covers(closed, 109.9, 109.9)]).toEqual([true, false, true]);
    expect(covers(brushOutline(square, { ...plain, taper: [0.2, 0.2] }), -9.9, -9.9)).toBe(false);
  });

  it("measures tapers and dashes along the line as it was, where that is said", () => {
    // Its first half has been drawn out to three quarters of it.
    const drawnOut: Polyline = { ...straight, points: [[0, 0], [75, 0], [100, 0]], along: [0, 50, 100] };
    const dashed = brushOutline([drawnOut], { ...plain, dash: [10] });
    expect([10, 20, 40, 77, 82, 87].map((x) => covers(dashed, x, 0))).toEqual([true, false, true, false, true, false]);
    const thin = brushOutline([drawnOut], { ...plain, taper: [0.5, 0] });
    expect([covers(thin, 25, 5.2), covers(thin, 25, 4.8), covers(thin, 74, 9.9)]).toEqual([false, true, true]);
  });

  it("cuts dashes out of the whole, so that a taper goes on over the gaps", () => {
    const dashed = brushOutline([straight], { ...plain, dash: [30, 10], taper: [0.5, 0] });
    expect([10, 35, 50, 75].map((x) => covers(dashed, x, 0))).toEqual([true, false, true, false]);
    expect(widthAt(dashed, 50)).toBeCloseTo(20 * Math.SQRT1_2, 0);
    // An odd number of them starts over in the other role, and nothing but gaps is nothing.
    expect([5, 15, 25, 35].map((x) => covers(brushOutline([straight], { ...plain, dash: [10] }), x, 0))).toEqual([true, false, true, false]);
    expect(brushOutline([straight], { ...plain, dash: [0, 10] })).toEqual([]);
    expect(widthAt(brushOutline([straight], { ...plain, dash: [0, 0] }), 60)).toBeCloseTo(20, 1);
  });

  it("starts over with every line", () => {
    const burst = brushOutline([line([0, 0], [100, 0]), line([0, 60], [100, 60])], { ...plain, taper: [0, 1] });
    for (const y of [0, 60]) expect([covers(burst, 10, y + 9), covers(burst, 95, y + 5)]).toEqual([true, false]);
  });

  it("makes nothing of nothing", () => {
    for (const lines of [[], [line()], [line([3, 3])], [line([3, 3], [3, 3])]]) expect(brushOutline(lines, plain)).toEqual([]);
    for (const width of [0, -4, NaN]) expect(brushOutline([straight], { ...plain, width })).toEqual([]);
    expect(JSON.stringify(brushOutline([line([0, 0], [0, 0], [50, 0], [50, 0])], { ...plain, taper: [1, 1], cap: "round" }))).not.toMatch(/null/);
  });
});
