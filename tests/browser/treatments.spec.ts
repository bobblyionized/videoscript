import { expect, test, type Page } from "@playwright/test";
import { mixColor } from "@videoscript/lang";
import { compileOk } from "../../packages/lang/src/testing.js";
import { differing, fonts, openHarness, render } from "./helpers.js";
import { CARD, FADE, RAMP, ROUND, SQUARE, at, channel, flat, fx, hex, luma, mean, openPasses, sum, treated, type Effect, type Pixels } from "./pass-pictures.js";

/** The effects that treat a picture as a printer or a glitch would: first each by itself, and then as a script has them. */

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
    const rows = runs(await shifts(page, fx("scramble", [6, 40, 100, 200], [], seed * 7919)));
    expect(rows.length, `seed ${seed}`).toBe(6);
    for (const { by, length } of rows) {
      expect(Math.abs(by)).toBeLessThanOrEqual(40);
      expect(length / (200 / 6)).toBeGreaterThan(0.38);
      expect(length / (200 / 6)).toBeLessThan(1.62);
    }
    expect(Math.max(...rows.map((r) => r.length)) / Math.min(...rows.map((r) => r.length))).toBeGreaterThan(1.3);
    rows.slice(1).forEach(({ by }, i) => expect(Math.abs(by - rows[i]!.by)).toBeGreaterThan(10));
  }
  expect(await shifts(page, fx("scramble", [6, 40, 100, 200], [], 5))).toEqual(await shifts(page, fx("scramble", [6, 40, 100, 200], [], 5)));
  expect(await shifts(page, fx("scramble", [6, 40, 100, 200], [], 5))).not.toEqual(await shifts(page, fx("scramble", [6, 40, 100, 200], [], 6)));
  expect(runs(await shifts(page, fx("scramble", [40, 40, 100, 200], [], 3))).length).toBe(40);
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

test("makes grains as wide as it is told, and wider ones where the layer is larger", async ({ page }) => {
  /** How often one is there and its neighbour in the row is not, for every hundred texels where about half of them are. */
  const edges = async (size: number, scale: number): Promise<number> => {
    const [before, after] = [await treated(page, FADE, [], { scale }), await treated(page, FADE, [fx("grit", [1, size])], { scale })].map((p) => channel(p, 3)) as [number[], number[]];
    expect(mean(after) / mean(before), `${size} ${scale}`).toBeCloseTo(1, size > 4 ? 0.9 : 1.3);
    const w = Math.ceil(200 * scale), half = [...after.keys()].filter((i) => before[i]! > 90 && before[i]! < 165 && i % w < w - 1);
    return (100 * half.filter((i) => Math.abs(after[i]! - after[i + 1]!) > 127).length) / half.length;
  };
  const [fine, three, six, twice] = [await edges(0, 1), await edges(3, 1), await edges(6, 1), await edges(3, 2)];
  expect(three / fine).toBeLessThan(0.65);
  expect(six / three).toBeGreaterThan(0.38);
  expect(six / three).toBeLessThan(0.65);
  expect(twice / six).toBeGreaterThan(0.75);
  expect(twice / six).toBeLessThan(1.33);
  // Never finer than can be seen, however small it is told or shown.
  expect((await edges(0.4, 1)) / fine).toBeGreaterThan(0.75);
  expect((await edges(0.4, 1)) / fine).toBeLessThan(1.33);
});

test("does one after the other, in the order they are written", async ({ page }) => {
  const [red, blue] = [hex("#ff0000"), hex("#0000ff")];
  const dots = fx("halftone", [24, 45]), two = fx("duotone", [], [red, blue]);
  expect(others(await treated(page, flat("#808080"), [dots, two]), [[255, 0, 0, 255], [0, 0, 255, 255]]) / 40000).toBeLessThan(0.12);
  expect(others(await treated(page, flat("#808080"), [two, dots]), [BLACK, WHITE]) / 40000).toBeLessThan(0.12);
});

const EVERY: Effect[] = [
  fx("gradientmap", [0, 0.3, 1], [hex("#102030"), hex("#ff8040"), hex("#ffffff")]), fx("duotone", [], [hex("#102030"), hex("#ff8040")]), fx("threshold", [0.45]), fx("posterize", [5]), fx("invert", [0.7]), fx("tint", [0.4], [hex("#2f4bd6")]),
  fx("halftone", [9, 32]), fx("pixelate", [13.5]), fx("scramble", [7, 24, 100, 200]), fx("rgbsplit", [5, 3]), fx("zoomblur", [0.4]), fx("displace", [6, 25]), fx("grit", [0.8]), fx("grit", [0.8, 5]), fx("reflect", [0, 0.7, 1, 80, 160]), fx("reflect", [16, 0.7, 0.5, 20, 100]),
];
for (const [i, effect] of EVERY.entries()) {
  const again = EVERY.findIndex(({ kind }) => kind === effect.kind) < i ? ", again" : "";
  test(`draws a part of ${effect.kind} as it draws the whole${again}`, async ({ page }) => {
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
  test(`never has more colour than alpha with ${effect.kind}${again}`, async ({ page }) => {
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

test.describe("from the script to the picture", () => {
  test.beforeEach(({ page }) => openHarness(page));

  /** A scene of these lines on a frame of 200 x 200 at 60 pictures a second. */
  const piece = (...lines: string[]): string => [`project "t" 200x200 @60`, "scene s for 1s:", ...lines.map((line) => `  ${line}`), ""].join("\n");
  const drawn = async (page: Page, script: string, frame = 0, quality?: Parameters<typeof render>[3]): Promise<Pixels> => {
    const tl = compileOk(script, { fonts });
    const bytes = await render(page, tl, frame, quality);
    const w = Math.round(tl.width * (quality?.scale ?? 1));
    return { w, h: bytes.length / 4 / w, ms: 0, bytes: new Uint8Array(bytes) };
  };
  const [RED, BLUE] = [[255, 0, 0, 255], [0, 0, 255, 255]];
  const RAMPED = (...effects: string[]): string => piece("rect 200 200:", "  fill linear(black, white, 90deg)", ...effects.map((e) => `  ${e}`));
  const GREY = (grey: number, ...effects: string[]): string => piece("rect 200 200:", `  fill #${grey.toString(16).padStart(2, "0").repeat(3)}`, ...effects.map((e) => `  ${e}`));

  test("maps brightness to colours, with places and without", async ({ page }) => {
    for (const [grey, want] of [[0, [16, 32, 48, 255]], [128, mixColor(hex("#102030"), hex("#ff8040"), 128 / 255).map((v) => v * 255)], [255, [255, 128, 64, 255]]] as const) {
      near(at(await drawn(page, GREY(grey, "gradientmap #102030, #ff8040")), 100, 100), [...want], 2);
    }
    for (const [grey, want] of [[0, RED], [51, RED], [102, BLUE], [204, WHITE], [255, WHITE]] as const) near(at(await drawn(page, GREY(grey, "gradientmap red 20%, blue 40%, white 80%")), 9, 9), want, 1);
  });

  test("knows only the colours it is given", async ({ page }) => {
    expect(others(await drawn(page, RAMPED("threshold 50% red blue")), [RED, BLUE])).toBeLessThanOrEqual(2 * 200);
    expect(others(await drawn(page, RAMPED("threshold 50%")), [BLACK, WHITE])).toBeLessThanOrEqual(2 * 200);
    expect(others(await drawn(page, RAMPED("posterize 2")), [BLACK, WHITE])).toBeLessThanOrEqual(2 * 200);
    expect(others(await drawn(page, GREY(128, "halftone 12px")), [BLACK, WHITE]) / 40000).toBeLessThan(0.25);
  });

  test("prints as dark as it was", async ({ page }) => {
    for (const grey of [0, 64, 128, 192, 255]) expect(Math.abs(mean(channel(await drawn(page, GREY(grey, "halftone 12px 32deg")), 0)) - grey), `${grey}`).toBeLessThan(0.015 * 255);
  });

  test("keeps the edge of what it prints", async ({ page }) => {
    const disc = (...effects: string[]): string => piece("bg #0000ff", "ellipse 140 90:", "  fill black", "  tilt 0deg 30deg", ...effects.map((e) => `  ${e}`));
    // All black it prints all black, so that only its edge could tell the two apart.
    expect(differing((await drawn(page, disc("halftone 12px 32deg"))).bytes, (await drawn(page, disc("invert 0.001%"))).bytes, 2)).toBe(0);
  });

  test("makes cells of one colour, one on the middle", async ({ page }) => {
    const [p, ramp] = [await drawn(page, RAMPED("pixelate 20px")), await drawn(page, RAMPED())];
    for (let cell = 0; cell < 9; cell++) {
      const [left, of] = [10 + 20 * cell, (picture: Pixels) => [...Array(20).keys()].flatMap((dx) => [91, 100, 108].map((y) => at(picture, 10 + 20 * cell + dx, y)[0]!))];
      expect(new Set(of(p)).size, `from ${left}`).toBe(1);
      expect(Math.abs(of(p)[0]! - mean(of(ramp))), `from ${left}`).toBeLessThanOrEqual(2);
    }
  });

  test("makes nothing of nothing: the light of a small card is not more in cells of any size", async ({ page }) => {
    const card = (effect: string): string => piece("bg black", "panel 87 53 radius 9:", "  fill white", `  ${effect}`);
    const before = sum(channel(await drawn(page, card("invert 0%")), 0));
    for (const size of [5, 9, 17, 23, 38, 50]) expect(sum(channel(await drawn(page, card(`pixelate ${size}px`)), 0)) / before, `${size} px`).toBeCloseTo(1, 1.7);
    // The card ends inside its middle row of cells, and the rows above and below stay as empty as they were.
    for (const size of [54, 60, 71]) {
      const p = await drawn(page, card(`pixelate ${size}px`));
      const beside = Math.max(...[...Array(200).keys()].flatMap((x) => [100 - size / 2 - 5, 100 + size / 2 + 5].map((y) => at(p, x, Math.round(y))[0]!)));
      expect(beside, `beside the cells of ${size} px`).toBeLessThanOrEqual(4);
    }
  });

  test("is a sketch on the storyboard: its cells and its rows, and no dots, streaks, fringes or grain", async ({ page }) => {
    const card = (effect: string): string => piece("bg #888", "panel 120 120:", "  fill linear(#fff, #000, 90deg)", `  ${effect}`);
    const sketch = async (effect: string): Promise<Uint8Array> => (await drawn(page, card(effect), 0, { look: "sketch" })).bytes;
    const plain = await sketch("invert 0%");
    for (const effect of ["halftone 9px", "zoomblur 40%", "rgbsplit 9px", "grit 100%", "pixelate 5px"]) expect(differing(await sketch(effect), plain, 40), effect).toBeLessThan(40);
    for (const effect of ["pixelate 24px", "scramble 5 40px", "displace 12px 40px", "threshold 50%", "invert 100%"]) expect(differing(await sketch(effect), plain, 40), effect).toBeGreaterThan(150);
  });

  /** How far each line of a white bar has gone that stands in the middle, 40 px wide. */
  const gone = (p: Pixels): number[] => [...Array(p.h).keys()].map((y) => [...Array(p.w).keys()].find((x) => at(p, x, y)[0]! > 127)! - 80);
  test("moves whole rows, and draws them again every second frame", async ({ page }) => {
    const script = piece("rect 40 200:", "  scramble 6 40px");
    const [a, b, c] = [gone(await drawn(page, script, 0)), gone(await drawn(page, script, 1)), gone(await drawn(page, script, 2))];
    expect(runs(a).length).toBe(6);
    expect(Math.max(...a.map(Math.abs))).toBeLessThanOrEqual(40);
    expect(b).toEqual(a);
    expect(c).not.toEqual(a);
    // The same rows in a group without a box, whose picture is as large as the frame: they divide what is in it.
    const seen = (p: Pixels, from: number, to: number): number[] => gone(p).slice(from, to);
    const [bar, group] = [["rect 40 90:", "  pos 100px 80px", "  scramble 6 40px"], ["group:", "  pos 100px 80px", "  scramble 6 40px", "  rect 40 90", "  rect 40 90"]].map((lines) => piece(...lines));
    const [alone, together] = [seen(await drawn(page, bar!), 35, 125), seen(await drawn(page, group!), 35, 125)];
    expect(runs(alone).length).toBe(6);
    expect(together).toEqual(alone);
  });

  test("splits the channels without losing light", async ({ page }) => {
    const square = (...effects: string[]): string => piece("bg black", "rect 80 80:", ...effects.map((e) => `  ${e}`), "  motionblur off");
    const [before, after] = [await drawn(page, square()), await drawn(page, square("rgbsplit 10px"))];
    for (const k of [0, 1, 2]) expect(sum(channel(after, k))).toBe(sum(channel(before, k)));
    expect([-5, 5, 40, 75, 85].map((x) => at(after, 60 + x, 100))).toEqual([[0, 0, 255, 255], [0, 255, 255, 255], WHITE, [255, 255, 0, 255], [255, 0, 0, 255]]);
  });

  test("streaks from the middle outward, and is cut nowhere", async ({ page }) => {
    const p = await drawn(page, piece("bg black", "ellipse 130 130:", "  fill none", "  stroke white 10px", "  zoomblur 30%"));
    for (const d of [0, 20, 40, 57]) expect(at(p, 100 + d, 100)[0], `${d} px from the middle`).toBe(0);
    const tail = [71, 76, 81, 86, 91, 96].map((d) => at(p, 100 + d, 100)[0]!);
    for (let i = 1; i < tail.length; i++) expect(tail[i]!, `${tail}`).toBeLessThan(tail[i - 1]!);
    expect(tail.at(-1)).toBeGreaterThan(2);
    // Something that lies beside the middle of its group streaks away from that only.
    const wide = await drawn(page, `project "t" 400x200 @60\nscene s for 1s:\n  bg black\n  group:\n    pos 0px 100px\n    zoomblur 80%\n    rect 20 60:\n      pos 90px 0px\n`);
    const line = [...Array(400).keys()].map((x) => at(wide, x, 100)[0]!);
    // At a distance d the mean runs from 0.2 d to d, and that much of it lies on the dot: nothing before it, and none of it is cut on the way out to the frame's other side.
    for (let d = 5; d < 395; d += 10) expect(Math.abs(line[d]! / 255 - Math.max(0, Math.min(100, d + 0.5) - Math.max(80, 0.2 * (d + 0.5))) / (0.8 * (d + 0.5))), `at ${d}`).toBeLessThan(0.02);
  });

  test("bends no farther than it says, again and again when it is told to", async ({ page }) => {
    const bent = piece("bg black", "rect 80 80:", "  displace 8px 40px every 6f");
    const [a, b, c] = [await drawn(page, bent, 0), await drawn(page, bent, 5), await drawn(page, bent, 6)];
    let farthest = 0;
    for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (at(a, x, y)[0]! > 0) farthest = Math.max(farthest, Math.hypot(Math.max(0, 59.5 - x, x - 139.5), Math.max(0, 59.5 - y, y - 139.5)));
    expect(farthest).toBeGreaterThan(3);
    expect(farthest).toBeLessThanOrEqual(9);
    expect(differing(a.bytes, b.bytes)).toBe(0);
    expect(differing(a.bytes, c.bytes, 40)).toBeGreaterThan(300);
  });

  test("turns a soft edge to grain that stays where it is, and keeps its light", async ({ page }) => {
    const fade = (...effects: string[]): string => piece("bg black", "rect 200 200:", "  fill radial(white 20%, alpha(white, 0%), r=50%)", ...effects.map((e) => `  ${e}`));
    const [before, after, next] = [await drawn(page, fade()), await drawn(page, fade("grit 100%")), await drawn(page, fade("grit 100%"), 1)];
    const values = channel(after, 0);
    expect(values.filter((v) => v === 0 || v === 255).length / values.length).toBeGreaterThan(0.95);
    expect(Math.abs(mean(values) / mean(channel(before, 0)) - 1)).toBeLessThan(0.02);
    expect(differing(after.bytes, next.bytes)).toBe(0);
  });

  test("changes nothing where it does nothing", async ({ page }) => {
    const card = (...effects: string[]): string => piece("bg #223", "panel 150 120 radius 20:", "  fill linear(#ffb25e, #5b2a86, 30deg)", ...effects.map((e) => `  ${e}`), "  tilt 10deg 24deg", '  text "Halo":', "    size 40px");
    const before = (await drawn(page, card())).bytes;
    for (const effect of ["pixelate 0px", "halftone 0.2px", "posterize 0", "invert 0%", "tint red 0%", "rgbsplit 0px", "zoomblur 0%", "displace 0px 10px", "grit 0%", "scramble 4 0px"]) {
      expect(differing((await drawn(page, card(effect))).bytes, before), effect).toBe(0);
    }
  });

  test("does one after the other, in the order they are written", async ({ page }) => {
    const share = async (allowed: number[][], ...effects: string[]): Promise<number> => others(await drawn(page, GREY(128, ...effects)), allowed) / 40000;
    expect(await share([RED, BLUE], "halftone 24px", "duotone red blue")).toBeLessThan(0.12);
    expect(await share([BLACK, WHITE], "duotone red blue", "halftone 24px")).toBeLessThan(0.12);
  });

  test("lies on the thing: what it draws moves and turns with that, and is as sharp when it is near", async ({ page }) => {
    const dots = (...lines: string[]): string => piece("bg black", "panel 80 80:", "  fill linear(white, black)", "  halftone 10px 20deg", ...lines.map((line) => `  ${line}`));
    const [still, moved] = [await drawn(page, dots()), await drawn(page, dots("pos 137px 81px"))];
    for (let y = 0; y < 80; y += 3) for (let x = 0; x < 80; x += 3) expect(at(moved, 97 + x, 41 + y), `${x} ${y}`).toEqual(at(still, 60 + x, 60 + y));
    // Seen twice as large the edge of a dot is no softer: about a pixel for every pixel of its length.
    const near = await drawn(page, dots("scale 200%"));
    const soft = (p: Pixels): number => channel(p, 0).filter((v) => v > 20 && v < 235).length;
    expect(soft(near) / soft(still)).toBeLessThan(2.4);
  });

  test.describe("a mirror image", () => {
    /** How bright each row is in a column, or at the brightest place of some. */
    const rows = (p: Pixels, x: number, to = x): number[] => [...Array(p.h).keys()].map((y) => Math.max(...[...Array(to - x + 1).keys()].map((i) => at(p, x + i, y)[0]!)));
    /** The first and the last row, or column, that is not black. */
    const lit = (line: readonly number[], least = 0): [number, number] => [line.findIndex((v) => v > least), line.length - 1 - [...line].reverse().findIndex((v) => v > least)];

    test("lies the gap below a thing, as strong as it is told, and fades to nothing", async ({ page }) => {
      const p = await drawn(page, piece("bg black", "rect 40 40:", "  pos 100px 60px", "  reflect 20px 50%"));
      const down = rows(p, 100);
      expect(down.slice(0, 100)).toEqual([...Array(40).fill(0), ...Array(40).fill(255), ...Array(20).fill(0)]);
      expect(Math.abs(down[100]! - 128)).toBeLessThanOrEqual(4);
      for (let i = 0; i < 40; i++) expect(Math.abs(down[100 + i]! - 127.5 * Math.max(0, 1 - (i + 0.5) / 24)), `row ${i}`).toBeLessThanOrEqual(1);
      // As wide as the thing, and nowhere else.
      for (const y of [100, 110, 120]) expect([...Array(200).keys()].filter((x) => at(p, x, y)[0]! > 0), `row ${y}`).toEqual([...Array(40).keys()].map((i) => 80 + i));
      // Without a number for either it is a quarter as strong, and as long.
      const plain = rows(await drawn(page, piece("bg black", "rect 40 40:", "  pos 100px 60px", "  reflect 20px")), 100);
      expect(Math.abs(plain[100]! - 63)).toBeLessThanOrEqual(2);
      expect(lit(plain.slice(100))[1]).toBeGreaterThan(20);
    });

    test("is upside down", async ({ page }) => {
      const p = await drawn(page, piece("bg black", "rect 60 60:", "  pos 100px 60px", "  fill linear(black, white, 90deg)", "  reflect 10px 100% 100%"));
      const down = rows(p, 100);
      for (let i = 0; i < 60; i++) expect(Math.abs(down[100 + i]! - down[89 - i]! * (1 - (i + 0.5) / 60)), `row ${i}`).toBeLessThanOrEqual(1.5);
    });

    test("lies under what is drawn, and shows through where that does", async ({ page }) => {
      // With no gap and a line about it the image reaches into the thing.
      const p = await drawn(page, piece("bg black", "rect 60 60:", "  pos 100px 60px", "  fill #202020", "  stroke #ff0000 10px", "  reflect 0px 100% 100%"));
      const plain = await drawn(page, piece("bg black", "rect 60 60:", "  pos 100px 60px", "  fill #202020", "  stroke #ff0000 10px"));
      for (let y = 0; y < 95; y++) expect(at(p, 100, y), `row ${y}`).toEqual(at(plain, 100, y));
    });

    test("has no line where the mirror is, though a shadow lies across it", async ({ page }) => {
      const down = rows(await drawn(page, piece("bg white", "rect 60 60:", "  pos 100px 60px", "  shadow black 0px 0px 40px", "  reflect 24px 60%")), 100);
      expect(down[89]).toBe(255);
      // From the lower edge of the thing to the top of its image, which is black there but for what the sheet lets through.
      const between = down.slice(91, 113);
      expect(Math.max(...between.slice(1).map((v, i) => Math.abs(v - between[i]!)))).toBeLessThanOrEqual(10);
    });

    test("is there when the thing itself is out of sight", async ({ page }) => {
      const above = (what: string, ...inside: string[]): string => piece("bg black", `${what}:`, "  pos 100px -30px", "  reflect 20px 100% 100%", ...inside);
      const want = [...Array(200).keys()].map((y) => (y < 10 || y >= 50 ? 0 : 255 * (1 - (y - 9.5) / 40)));
      for (const [name, script] of Object.entries({
        rect: above("rect 40 40"), panel: above("panel 40 40", "  fill white"), group: above("group", "  rect 40 40"), flat: above("group", "  flat on", "  rect 40 40"),
        inside: piece("bg black", "group:", "  glow 0px 100% -> 1px 1%", "  rect 40 40:", "    pos 0px -130px", "    reflect 20px 100% 100%"),
      })) {
        const down = rows(await drawn(page, script), 100);
        want.forEach((v, y) => expect(Math.abs(down[y]! - v), `${name}, row ${y}`).toBeLessThanOrEqual(name === "inside" ? 6 : 1.5));
      }
      // Blown up, with only the end of the image on the frame.
      const near = await drawn(page, piece("bg black", "rect 40 40:", "  pos 100px -300px", "  scale 1000%", "  reflect 0px 100% 100%"));
      const down = rows(near, 100);
      for (let y = 5; y < 195; y += 10) expect(Math.abs(down[y]! - 255 * (1 - (y + 100.5) / 400)), `row ${y}`).toBeLessThanOrEqual(1.5);
    });

    test("stays where it is while a group turns over it", async ({ page }) => {
      const turning = piece("bg black", "group:", "  pos 100px 60px", "  tilt 0deg 0deg -> 0deg 360deg ease linear", "  reflect 20px 50% 100%", "  rect 60 40", "  rect 60 40:", "    pos 0px 0px 12px");
      for (const f of [0, 7, 14, 23, 30, 38, 45, 52, 59]) {
        const p = await drawn(page, turning, f, { blurTaps: 1 });
        const down = rows(p, 0, 199);
        // Things nearer to the camera are larger, and so is their image: a pixel or two.
        const [top, bottom] = [lit(down.slice(0, 90), 100), lit(down.slice(90), 20)];
        expect(Math.abs(top[1] - 79), `frame ${f}`).toBeLessThanOrEqual(3);
        expect(Math.abs(bottom[0] + 90 - 100), `frame ${f}`).toBeLessThanOrEqual(3);
        expect(Math.abs((top[1] + bottom[0] + 90) / 2 - 89.5), `the mirror on frame ${f}`).toBeLessThanOrEqual(0.5);
      }
    });

    const HALF = ["def half:", "  repeat 6:", "    ellipse 300 300:", "      fill #ff5b37", "      pos 0px 0px ($i * -7px)", "  ellipse 300 300:", "    fill white", "    pos 0px 0px -42px", "def yoyo(gap):", "  use half:", "    pos 0px 0px (gap / 2)", "    tilt 0deg 180deg", "  use half:", "    pos 0px 0px (gap / -2)"];
    test("of a thick thing that is edge on shows its wall", async ({ page }) => {
      const toy = (angle: number): string => ['project "t" 600x900 @60', ...HALF, "scene s for 1s:", "  bg black", "  use yoyo(30px):", "    pos 50% 260px", `    tilt 0deg ${angle}deg`, "    reflect 70px 60% 100%", ""].join("\n");
      const p = await drawn(page, toy(90));
      const across = (y: number): [number, number] => lit([...Array(600).keys()].map((x) => at(p, x, y)[0]!), 8);
      const [thing, image] = [across(260), across(630)];
      // Twice 42 and the 30 between them, seen where the discs are 150 px nearer to a camera that stands 1500 px away on a frame 1080 wide.
      const [wide, away] = [114, (1500 * 600) / 1080];
      expect(Math.abs(thing[1] - thing[0] + 1 - (wide * away) / (away - 150))).toBeLessThanOrEqual(3);
      expect(image.map((x, i) => Math.abs(x - thing[i]!)).every((d) => d <= 1), `${thing} and ${image}`).toBe(true);
      const down = rows(p, 0, 599);
      expect(Math.abs(lit(down.slice(0, 440), 100)[1] - 409)).toBeLessThanOrEqual(2);
      expect(Math.abs(lit(down.slice(440), 8)[0] + 440 - 480)).toBeLessThanOrEqual(2);
    });

    test("is on the storyboard, and gone with the thing", async ({ page }) => {
      const card = (...lines: string[]): string => piece("bg #ffffff", "rect 60 60:", "  pos 100px 60px", "  fill #203050", ...lines.map((line) => `  ${line}`));
      const [without, sketch] = [await drawn(page, card(), 0, { look: "sketch" }), await drawn(page, card("reflect 10px 60%"), 0, { look: "sketch" })];
      expect(differing(sketch.bytes, without.bytes, 20)).toBeGreaterThan(200);
      expect(differing((await drawn(page, card("reflect 10px", "opacity 0%"))).bytes, (await drawn(page, card("opacity 0%"))).bytes)).toBe(0);
    });
  });

  test("is done to everything in a scene, with nothing missing at the edges of the frame", async ({ page }) => {
    const all = (...effects: string[]): string => piece(...effects, "bg linear(#ff8040, #ffffff, 90deg)", "rect 60 60:", "  fill #2040c0");
    for (const effect of ["pixelate 37px", "halftone 13px 30deg", "scramble 7 60px", "displace 25px 40px", "zoomblur 70%", "posterize 4", "invert 30%", "glow 40px"]) for (const scale of [1, 0.655]) {
      const p = await drawn(page, all(effect), 0, { scale });
      const darkest = (x: number, y: number): number => Math.max(...at(p, x, y).slice(0, 3));
      // Everything on the frame has a strong red or blue in it, but for the dots, so what is nearly black is a hole.
      let holes = 0;
      for (let i = 0; i < p.w; i++) for (const [x, y] of [[i, 0], [i, p.h - 1], [0, i], [p.w - 1, i]] as const) if (darkest(x, y) < 90) holes++;
      if (!effect.startsWith("halftone")) expect(holes, `${effect} at ${scale}`).toBe(0);
      expect(differing(p.bytes, (await drawn(page, all(), 0, { scale })).bytes, 8) / (p.w * p.h), `${effect} at ${scale}`).toBeGreaterThan(0.1);
    }
    // One after the other, and only in the scene that says so.
    const two = await drawn(page, all("halftone 24px", "duotone red blue"));
    expect(others(two, [RED, BLUE]) / 40000).toBeLessThan(0.15);
    // A row that is pushed out on one side comes in on the other.
    const rows = await drawn(page, piece("scramble 5 80px seed 3", "bg black", "rect 200 200:", "  fill linear(black, white, 90deg)"));
    const line = (y: number): number[] => [...Array(200).keys()].map((x) => at(rows, x, y)[0]!).sort((a, b) => a - b);
    const plain = await drawn(page, RAMPED());
    for (const y of [3, 60, 120, 196]) expect(Math.max(...line(y).map((v, x) => Math.abs(v - at(plain, x, y)[0]!)))).toBeLessThanOrEqual(1);
  });

  test.describe("a scene out of focus", () => {
    const halves = (...effects: string[]): string => piece(...effects, "bg black", "rect 100 200:", "  pos 150px 100px");
    const row = (p: Pixels, y = 100): number[] => [...Array(p.w).keys()].map((x) => at(p, x, y)[0]!);

    test("is as soft as a thing with the same blur, right to the edges of the frame", async ({ page }) => {
      for (const scale of [1, 0.655]) {
        // Of one colour it stays that, in the corners too: what nobody sees past the edges takes nothing away.
        const flat = await drawn(page, piece("blur 60px", "bg #ff8040"), 0, { scale });
        expect(flat.bytes.reduce((most, v, i) => Math.max(most, Math.abs(v - [255, 128, 64, 255][i % 4]!)), 0), `${scale}`).toBeLessThanOrEqual(1);
      }
      const soft = await drawn(page, halves("blur 12px"));
      const thing = await drawn(page, piece("bg black", "rect 100 200:", "  pos 150px 100px", "  blur 12px"));
      const [a, b] = [row(soft), row(thing)];
      expect(Math.max(...a.slice(0, 150).map((v, x) => Math.abs(v - b[x]!)))).toBeLessThanOrEqual(2);
      // Of a thing half is gone where it ends, a scene has no end there.
      expect([a[60]!, a[199]!]).toEqual([0, 255]);
      expect(Math.abs(b[199]! - 133)).toBeLessThanOrEqual(1);
      // From the first row to the last the same.
      expect(Math.max(...[0, 1, 50, 199].flatMap((y) => row(soft, y).map((v, x) => Math.abs(v - a[x]!))))).toBeLessThanOrEqual(1);
    });

    test("comes after what else is done to it, and before the finish", async ({ page }) => {
      // The dots are gone, and what is left is as light as they were.
      const dots = await drawn(page, piece("halftone 10px", "blur 14px", "bg #808080"));
      const greys = row(dots).slice(40, 160);
      expect(Math.max(...greys) - Math.min(...greys)).toBeLessThanOrEqual(6);
      expect(mean(greys)).toBeGreaterThan(100);
      expect(mean(greys)).toBeLessThan(156);
      // A contrast that makes a soft edge hard.
      const hard = row(await drawn(page, halves("contrast 4000%", "blur 12px")));
      expect(hard.filter((v) => v > 5 && v < 250).length).toBeLessThanOrEqual(4);
    });

    test("moves, and a pencil draws none of it", async ({ page }) => {
      const pulled = halves("blur 30px -> 0px over 10f");
      const [first, half, last] = [await drawn(page, pulled, 0), await drawn(page, pulled, 5), await drawn(page, pulled, 10)];
      const grey = (p: Pixels): number => row(p).filter((v) => v > 5 && v < 250).length;
      expect(grey(first)).toBeGreaterThan(grey(half));
      expect(grey(half)).toBeGreaterThan(grey(last));
      expect(differing(last.bytes, (await drawn(page, halves())).bytes)).toBe(0);
      const [sketch, without] = [await drawn(page, pulled, 0, { look: "sketch" }), await drawn(page, halves(), 0, { look: "sketch" })];
      expect(differing(sketch.bytes, without.bytes)).toBe(0);
    });
  });
});
