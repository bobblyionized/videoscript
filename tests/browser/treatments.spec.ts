import { expect, test } from "@playwright/test";
import { mixColor } from "@videoscript/lang";
import { CARD, FADE, RAMP, ROUND, SQUARE, at, channel, flat, fx, hex, luma, mean, openPasses, sum, treated, type Effect, type Pixels } from "./pass-pictures.js";

/** The effects that treat a picture as a printer or a glitch would, each by itself. */

test.beforeEach(({ page }) => openPasses(page));

const BLACK = [0, 0, 0, 255];
const WHITE = [255, 255, 255, 255];
/** The colours of a picture, each of which has to have at least so many pixels. */
const colours = ({ bytes }: Pixels, least = 1): string[] => {
  const seen = new Map<string, number>();
  for (let i = 0; i < bytes.length; i += 4) { const c = bytes.subarray(i, i + 4).join(); seen.set(c, (seen.get(c) ?? 0) + 1); }
  return [...seen].filter(([, n]) => n >= least).map(([c]) => c).sort();
};
/** How many pixels are none of these colours. */
const others = (p: Pixels, allowed: number[][]): number => {
  const known = new Set(allowed.map((c) => c.join()));
  let n = 0;
  for (let i = 0; i < p.bytes.length; i += 4) if (!known.has(p.bytes.subarray(i, i + 4).join())) n++;
  return n;
};
const near = (got: number[], want: number[], off: number): void => got.forEach((v, i) => expect(Math.abs(v - want[i]!), `${got} for ${want}`).toBeLessThanOrEqual(off));

test("maps brightness to colours, mixed as the language mixes them", async ({ page }) => {
  const [a, b, c] = [hex("#102030"), hex("#ff8040"), hex("#2040c0")];
  const bytes = (color: readonly number[]): number[] => color.map((v) => Math.round(v * 255));
  for (const grey of [0, 40, 128, 200, 255]) {
    const px = at(await treated(page, flat(`rgb(${grey},${grey},${grey})`), [fx("duotone", [], [a, b])]), 100, 100);
    near(px, bytes(mixColor(a, b, grey / 255)), grey % 255 === 0 ? 0 : 1);
  }
  // Three, with places of their own: before the first and after the last it stays what it is.
  const map = [fx("gradientmap", [0.2, 0.4, 0.8], [a, b, c])];
  for (const [grey, want] of [[20, a], [51, a], [102, b], [204, c], [240, c], [153, mixColor(b, c, 0.5)]] as const) near(at(await treated(page, flat(`rgb(${grey},${grey},${grey})`), map), 100, 100), bytes(want), 2);
  // A colour counts by how bright it is, green most and blue least.
  const [red, green, blue] = [await treated(page, flat("#f00"), [fx("duotone", [], [hex("#000000"), hex("#ffffff")])]), await treated(page, flat("#0f0"), [fx("duotone", [], [hex("#000000"), hex("#ffffff")])]), await treated(page, flat("#00f"), [fx("duotone", [], [hex("#000000"), hex("#ffffff")])])].map((p) => at(p, 9, 9)[0]!);
  expect(green!).toBeGreaterThan(red!);
  expect(red!).toBeGreaterThan(blue!);
});

test("knows only the colours it is given", async ({ page }) => {
  const [red, blue] = [[255, 0, 0, 255], [0, 0, 255, 255]];
  const split = await treated(page, RAMP, [fx("threshold", [0.5], [hex("#ff0000"), hex("#0000ff")])]);
  expect([at(split, 98, 50), at(split, 102, 50)]).toEqual([red, blue]);
  expect(others(split, [red, blue])).toBeLessThanOrEqual(2 * 200);
  const steps = await treated(page, RAMP, [fx("posterize", [3])]);
  expect([20, 100, 180].map((x) => at(steps, x, 50)[0])).toEqual([0, 128, 255]);
  expect(others(steps, [BLACK, [128, 128, 128, 255], WHITE])).toBeLessThanOrEqual(4 * 200);
  const dots = await treated(page, flat("#808080"), [fx("halftone", [24, 45])]);
  expect(others(dots, [BLACK, WHITE]) / 40000).toBeLessThan(0.12);
});

test("takes a flat colour as it is, on the line and beside it", async ({ page }) => {
  for (const [grey, at50] of [[127, BLACK], [128, WHITE], [0, BLACK], [255, WHITE]] as const) expect(colours(await treated(page, flat(`rgb(${grey},${grey},${grey})`), [fx("threshold", [0.5])]))).toEqual([at50.join()]);
  expect(colours(await treated(page, flat("#fff"), [fx("threshold", [1])]))).toEqual([WHITE.join()]);
  expect(colours(await treated(page, flat("#000"), [fx("threshold", [0])]))).toEqual([WHITE.join()]);
  // Nothing is between two steps that was on one.
  for (const steps of [2, 3, 6, 64]) for (const k of [0, 1, steps - 1]) {
    const grey = Math.round((255 * k) / (steps - 1));
    expect(colours(await treated(page, flat(`rgb(${grey},${grey},${grey})`), [fx("posterize", [steps])])), `${k} of ${steps}`).toEqual([[grey, grey, grey, 255].join()]);
  }
});

test("draws the line where brightness is crossed as soft as the edge of a shape", async ({ page }) => {
  // A soft disc, cut at a level: the same as a disc of that radius, whose edge is one pixel soft.
  const soft = `const g = c.createRadialGradient(100, 100, 40, 100, 100, 80); g.addColorStop(0, "#fff"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, w, h);`;
  const cut = channel(await treated(page, soft, [fx("threshold", [0.5])]), 0);
  const disc = channel(await treated(page, `c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.beginPath(); c.arc(100, 100, 60, 0, 7); c.fill();`, []), 0);
  expect(mean(cut.map((v, i) => Math.abs(v - disc[i]!)))).toBeLessThan(0.8);
  expect(Math.max(...cut.map((v, i) => Math.abs(v - disc[i]!)))).toBeLessThan(110);
});

test("prints as dark as it was, at every size", async ({ page }) => {
  for (const pitch of [2, 2.6, 3.4, 6, 12, 31]) for (const grey of [0, 10, 64, 100, 160, 192, 245, 255]) {
    // Over the middle, where there are whole cells and enough of them.
    const p = await treated(page, flat(`rgb(${grey},${grey},${grey})`), [fx("halftone", [pitch, 32])], { w: 400, h: 400 });
    expect(Math.abs(mean(channel(p, 0)) - grey), `${pitch} px at ${grey}`).toBeLessThan(pitch > 20 ? 5 : 3);
  }
});

test("keeps the edge of what it treats", async ({ page }) => {
  const before = channel(await treated(page, ROUND, []), 3);
  for (const effect of [fx("halftone", [12, 45]), fx("threshold", [0.5]), fx("posterize", [4]), fx("invert", [1]), fx("tint", [0.5], [hex("#2f4bd6")]), fx("duotone", [], [hex("#1b1a5c"), hex("#ff9ec4")])]) {
    const after = channel(await treated(page, ROUND, [effect]), 3);
    expect(Math.max(...after.map((v, i) => Math.abs(v - before[i]!))), effect.kind).toBeLessThanOrEqual(1);
  }
});

test("mixes with a colour, and with its own opposite", async ({ page }) => {
  expect(at(await treated(page, flat("#ff8000"), [fx("invert", [1])]), 5, 5)).toEqual([0, 127, 255, 255]);
  near(at(await treated(page, flat("#ff8000"), [fx("invert", [0.5])]), 5, 5), [128, 128, 128, 255], 1);
  near(at(await treated(page, flat("#ff8000"), [fx("tint", [0.25], [hex("#0000ff")])]), 5, 5), [191, 96, 64, 255], 1);
  near(at(await treated(page, flat("#ff800080"), [fx("invert", [1])]), 5, 5), [0, 64, 128, 128], 1);
});

test("makes cells of one colour, one on the middle", async ({ page }) => {
  const p = await treated(page, RAMP, [fx("pixelate", [20])]);
  const ramp = await treated(page, RAMP, []);
  for (let cell = 1; cell < 10; cell++) {
    const left = 10 + (cell - 1) * 20;
    const cells = [...Array(20).keys()].flatMap((dx) => [at(p, left + dx, 90)[0]!, at(p, left + dx, 109)[0]!]);
    expect(new Set(cells).size, `cell ${cell}`).toBe(1);
    expect(Math.abs(cells[0]! - mean([...Array(20).keys()].map((dx) => at(ramp, left + dx, 100)[0]!)))).toBeLessThanOrEqual(1);
  }
  // A cell that is half covered is half there, all over, as far as it reaches.
  const half = await treated(page, SQUARE("#fff"), [fx("pixelate", [40])], { past: 20 });
  expect([at(half, 20 + 45, 120), at(half, 20 + 100, 120), at(half, 20 + 42, 20 + 50)]).toEqual([[128, 128, 128, 128], WHITE, [64, 64, 64, 64]]);
});

test("keeps the light of what it makes coarse, whatever the size of its cells", async ({ page }) => {
  const before = sum(channel(await treated(page, CARD, [], { past: 40 }), 0));
  for (const size of [1.3, 3, 7.7, 16, 33.4]) expect(sum(channel(await treated(page, CARD, [fx("pixelate", [size])], { past: 40 }), 0)) / before, `${size} px`).toBeCloseTo(1, 1.7);
});

/** The rows of a scrambled bar that is white from 80 to 120: how far each has gone, for every line. */
async function shifts(page: Parameters<typeof treated>[0], effect: Effect, h = 200): Promise<number[]> {
  const p = await treated(page, `c.fillStyle = "#fff"; c.fillRect(80, 0, 40, h);`, [effect], { past: 60, h });
  return Array.from({ length: h }, (_, y) => {
    const row = [...Array(p.w).keys()].filter((x) => at(p, x, y + 60)[3]! > 0);
    expect(row.length, `line ${y}`).toBe(40);
    return row[0]! - 60 - 80;
  });
}
const runs = (list: number[]): { by: number; length: number }[] => {
  const out: { by: number; length: number }[] = [];
  for (const by of list) { if (out.at(-1)?.by === by) out.at(-1)!.length++; else out.push({ by, length: 1 }); }
  return out;
};

test("moves whole rows of uneven height, every one its own way", async ({ page }) => {
  for (let seed = 1; seed <= 25; seed++) {
    const rows = runs(await shifts(page, fx("scramble", [6, 40], [], seed * 7919)));
    expect(rows.length, `seed ${seed}`).toBe(6);
    for (const { by, length } of rows) {
      expect(Math.abs(by)).toBeLessThanOrEqual(40);
      expect(length / (200 / 6)).toBeGreaterThan(0.38);
      expect(length / (200 / 6)).toBeLessThan(1.62);
    }
    expect(Math.max(...rows.map((r) => r.length)) / Math.min(...rows.map((r) => r.length))).toBeGreaterThan(1.3);
    rows.slice(1).forEach(({ by }, i) => expect(Math.abs(by - rows[i]!.by)).toBeGreaterThan(10));
  }
  expect(await shifts(page, fx("scramble", [6, 40], [], 5))).toEqual(await shifts(page, fx("scramble", [6, 40], [], 5)));
  expect(await shifts(page, fx("scramble", [6, 40], [], 5))).not.toEqual(await shifts(page, fx("scramble", [6, 40], [], 6)));
  expect(runs(await shifts(page, fx("scramble", [40, 40], [], 3))).length).toBe(40);
});

test("splits the colours without losing light", async ({ page }) => {
  const [before, after] = [await treated(page, SQUARE("#fff"), [], { past: 20 }), await treated(page, SQUARE("#fff"), [fx("rgbsplit", [10, 0])], { past: 20 })];
  for (const k of [0, 1, 2]) expect(sum(channel(after, k))).toBe(sum(channel(before, k)));
  expect([-5, 5, 40, 75, 85].map((x) => at(after, 20 + 60 + x, 120))).toEqual([[0, 0, 255, 255], [0, 255, 255, 255], WHITE, [255, 255, 0, 255], [255, 0, 0, 255]]);
  // Something dark is seen on something light, and there red is what is missing of it.
  const dark = await treated(page, SQUARE("#000"), [fx("rgbsplit", [0, 10])], { past: 20 });
  expect([-5, 5, 40, 75, 85].map((y) => at(dark, 120, 20 + 60 + y))).toEqual([[255, 255, 0, 255], [255, 0, 0, 255], BLACK, [0, 0, 255, 255], [0, 255, 255, 255]]);
});

test("streaks from the middle outward", async ({ page }) => {
  const ring = `c.strokeStyle = "#fff"; c.lineWidth = 10; c.beginPath(); c.arc(100, 100, 65, 0, 7); c.stroke();`;
  const p = await treated(page, ring, [fx("zoomblur", [0.3])], { past: 20 });
  // At a distance d the mean runs from 0.7 d to d: the share of that which lies on the ring.
  const share = (d: number): number => Math.max(0, Math.min(70, d) - Math.max(60, 0.7 * d)) / (0.3 * d);
  for (const d of [30, 50, 57, 63, 67, 72, 80, 88, 95, 103, 110]) {
    for (const [x, y] of [[d, 0], [0, -d], [-d * 0.6, d * 0.8]] as const) expect(Math.abs(at(p, Math.round(120 + x - 0.5), Math.round(120 + y - 0.5))[3]! / 255 - share(d)), `${d} px from the middle`).toBeLessThan(0.05);
  }
  // One long streak has no steps in it.
  const far = await treated(page, `c.fillStyle = "#fff"; c.beginPath(); c.arc(100, 40, 12, 0, 7); c.fill();`, [fx("zoomblur", [0.8])], { past: 220 });
  const line = [...Array(200).keys()].map((i) => at(far, 220 + 100, 220 - 200 + i)[3]!);
  for (let i = 1; i < line.length; i++) expect(Math.abs(line[i]! - line[i - 1]!), `${i}`).toBeLessThan(12);
});

test("bends no farther than it says, and does bend", async ({ page }) => {
  for (const [most, side] of [[8, 40], [3, 12], [20, 100]] as const) {
    const p = await treated(page, SQUARE("#fff"), [fx("displace", [most, side], [], 4)], { past: 20 });
    let farthest = 0, changed = 0;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const [px, py] = [x + 0.5 - 80, y + 0.5 - 80];
      const outside = Math.hypot(Math.max(0, -px, px - 80), Math.max(0, -py, py - 80)), inside = Math.min(px, 80 - px, py, 80 - py);
      if (at(p, x, y)[3]! > 0) farthest = Math.max(farthest, outside);
      if (inside > most + 1) expect(at(p, x, y)[3]!).toBe(255);
      if ((at(p, x, y)[3]! > 127) !== inside > 0) changed++;
    }
    expect(farthest).toBeLessThanOrEqual(most + 1);
    expect(farthest).toBeGreaterThan(most * 0.4);
    expect(changed).toBeGreaterThan(40 * most);
  }
  const [a, b] = [await treated(page, SQUARE("#fff"), [fx("displace", [8, 40], [], 1)]), await treated(page, SQUARE("#fff"), [fx("displace", [8, 40], [], 2)])];
  expect(a.bytes.some((v, i) => v !== b.bytes[i])).toBe(true);
});

test("turns a soft edge to grain and keeps its light", async ({ page }) => {
  for (const scale of [1, 1.4, 2, 3]) {
    const [before, after] = [await treated(page, FADE, [], { scale }), await treated(page, FADE, [fx("grit", [1])], { scale })].map((p) => channel(p, 3)) as [number[], number[]];
    expect(after.filter((a) => a === 0 || a === 255).length / after.length).toBeGreaterThan(0.99);
    expect(mean(after) / mean(before)).toBeCloseTo(1, 1.7);
    // Grains, and not single pixels: most have a neighbour that is like them where half of them are there.
    const w = Math.ceil(200 * scale), half = [...after.keys()].filter((i) => before[i]! > 110 && before[i]! < 145 && i % w < w - 1);
    expect(half.filter((i) => after[i] === after[i + 1]).length / half.length).toBeGreaterThan(0.57);
    expect(half.filter((i) => after[i] === after[i + 1]).length / half.length).toBeLessThan(0.85);
  }
  const soft = channel(await treated(page, FADE, [fx("grit", [0.5])]), 3);
  expect(new Set(soft).size).toBeGreaterThan(50);
  // What is all there stays as it is, whatever its colour.
  expect((await treated(page, RAMP, [fx("grit", [1])])).bytes).toEqual((await treated(page, RAMP, [])).bytes);
});

test("does one after the other, in the order they are written", async ({ page }) => {
  const [red, blue] = [hex("#ff0000"), hex("#0000ff")];
  const dots = fx("halftone", [24, 45]), two = fx("duotone", [], [red, blue]);
  expect(others(await treated(page, flat("#808080"), [dots, two]), [[255, 0, 0, 255], [0, 0, 255, 255]]) / 40000).toBeLessThan(0.12);
  expect(others(await treated(page, flat("#808080"), [two, dots]), [BLACK, WHITE]) / 40000).toBeLessThan(0.12);
});

const EVERY: Effect[] = [
  fx("gradientmap", [0, 0.3, 1], [hex("#102030"), hex("#ff8040"), hex("#ffffff")]), fx("duotone", [], [hex("#102030"), hex("#ff8040")]), fx("threshold", [0.45]), fx("posterize", [5]), fx("invert", [0.7]), fx("tint", [0.4], [hex("#2f4bd6")]),
  fx("halftone", [9, 32]), fx("pixelate", [13.5]), fx("scramble", [7, 24]), fx("rgbsplit", [5, 3]), fx("zoomblur", [0.4]), fx("displace", [6, 25]), fx("grit", [0.8]),
];
for (const effect of EVERY) {
  test(`draws a part of ${effect.kind} as it draws the whole`, async ({ page }) => {
    const whole = await treated(page, CARD, [effect], { past: 30 });
    for (const part of [[-30, -30, 40, 50], [61, 37, 183, 121], [100, 100, 230, 230]] as [number, number, number, number][]) {
      const some = await treated(page, CARD, [effect], { part });
      let most = 0;
      for (let y = 0; y < some.h; y++) for (let x = 0; x < some.w; x++) {
        const [a, b] = [at(some, x, y), at(whole, x + part[0] + 30, y + part[1] + 30)];
        a.forEach((v, k) => (most = Math.max(most, Math.abs(v - b[k]!))));
      }
      expect(most, `${part}`).toBeLessThanOrEqual(effect.kind === "zoomblur" ? 2 : 1);
    }
  });
  test(`never has more colour than alpha with ${effect.kind}`, async ({ page }) => {
    const { bytes } = await treated(page, CARD, [effect], { past: 30 });
    let over = 0;
    for (let i = 0; i < bytes.length; i += 4) over = Math.max(over, bytes[i]! - bytes[i + 3]!, bytes[i + 1]! - bytes[i + 3]!, bytes[i + 2]! - bytes[i + 3]!);
    expect(over).toBeLessThanOrEqual(0);
  });
}

test("has its grid in the same place at every scale", async ({ page }) => {
  for (const effect of [fx("halftone", [16, 45]), fx("pixelate", [20])]) {
    const [once, twice] = [await treated(page, CARD, [effect]), await treated(page, CARD, [effect], { scale: 2 })];
    const off = [...Array(once.w * once.h).keys()].map((i) => {
      const [x, y] = [i % once.w, Math.floor(i / once.w)];
      const four = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([dx, dy]) => at(twice, 2 * x + dx!, 2 * y + dy!));
      return Math.abs(luma(at(once, x, y)) - mean(four.map(luma)));
    });
    expect(mean(off), effect.kind).toBeLessThan(4);
  }
});
