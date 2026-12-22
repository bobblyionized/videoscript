import { expect, test, type Page } from "@playwright/test";
import { compile, type Timeline } from "@videoscript/lang";
import { bounds, count, coverage, differing, fonts, openHarness, renderPicture, type Picture } from "./helpers.js";

// How lines are drawn, from the script to the picture: their ends, tapers and bends, and the shapes that are made of
// lines. White on black in a frame of 400x300, seen from the front at its own size: a pixel's red is how much ink it has.

const [W, H] = [400, 300];

function piece(lines: string[], size = `${W}x${H}`): Timeline {
  const { timeline, diagnostics } = compile({
    file: "t.vs", text: [`project "t" ${size} @30`, "", "scene one for 3s:", "  bg #000", ...lines.map((line) => `  ${line}`), ""].join("\n"), sources: {}, fonts,
  });
  if (!timeline) throw new Error(diagnostics.map((d) => `${d.code} ${d.line}: ${d.message}`).join("\n"));
  return timeline;
}
const draw = async (page: Page, lines: string[], frame = 0): Promise<Picture> => renderPicture(page, piece(lines), frame);

/** How much ink a column of pixels has, in pixels, between two rows. */
const columnOf = ({ bytes, width, height }: Picture, x: number, from = 0, to = height): number => {
  let sum = 0;
  for (let y = from; y < to; y++) sum += bytes[(y * width + x) * 4]!;
  return sum / 255;
};
const inkAt = ({ bytes, width }: Picture, x: number, y: number): number => bytes[(Math.floor(y) * width + Math.floor(x)) * 4]! / 255;
const lit = (r: number): boolean => r > 8;

/** 200 px across the middle of the frame, 20 px wide. */
const LINE = "line 100 150 300 150:";
const STROKE = "  stroke white 20px";

test("a taper makes a line as thin as it says, over the share it says", async ({ page }) => {
  await openHarness(page);
  const thin = await draw(page, [LINE, STROKE, "  taper 50% 0%"]);
  // Half of the way into the taper it has the sine of 45 degrees of its width.
  expect(Math.abs(columnOf(thin, 150) - 14.1)).toBeLessThan(1);
  expect(Math.abs(columnOf(thin, 250) - 20)).toBeLessThan(1);
  expect(columnOf(thin, 101)).toBeLessThan(2);
  expect(columnOf(thin, 298)).toBeGreaterThan(19.5);

  // The same of what a trim leaves: from 200 to 300, a quarter of that is at 225.
  const cut = await draw(page, [LINE, STROKE, "  taper 50% 0%", "  trim 50% 100%"]);
  expect(Math.abs(columnOf(cut, 225) - 14.1)).toBeLessThan(1);
  expect(columnOf(cut, 190)).toBe(0);
  expect(Math.abs(columnOf(cut, 275) - 20)).toBeLessThan(1);
});

test("a taper has no steps: from column to column a line grows by next to nothing", async ({ page }) => {
  await openHarness(page);
  const both = await draw(page, [LINE, STROKE, "  taper 40% 60%"]);
  const widths = Array.from({ length: 196 }, (_, i) => columnOf(both, 102 + i));
  const steps = widths.slice(1).map((w, i) => Math.abs(w - widths[i]!));
  expect(Math.max(...steps)).toBeLessThan(0.5);
  // It rises once and falls once.
  const top = widths.indexOf(Math.max(...widths));
  widths.slice(1).forEach((w, i) => expect((w - widths[i]!) * (i < top ? 1 : -1)).toBeGreaterThan(-0.06));
});

test("a line that lets light through has one tone, with a taper as without, also where it crosses itself", async ({ page }) => {
  await openHarness(page);
  const loop = 'path "M 60 200 C 420 40 420 280 200 260 S 40 40 340 230":';
  for (const more of ["taper 20% 30%", "wobble 9px 100px", "cap round", "join round"]) {
    const { bytes } = await draw(page, [loop, "  fill none", "  stroke alpha(white, 50%) 24px", `  ${more}`]);
    const brightest = Math.max(...bytes.filter((_, i) => i % 4 === 0));
    expect(Math.abs(brightest - 128), more).toBeLessThanOrEqual(2);
    // There are no faint lines where its pieces meet: what is not whole is an edge, and a line has two of them.
    const whole = count(bytes, (r) => r > 124);
    const between = count(bytes, (r) => r > 8 && r <= 124);
    expect(between / whole, more).toBeLessThan(0.2);
  }
});

test("round and square ends reach half the width farther, on both sides; the ends of a taper are points", async ({ page }) => {
  await openHarness(page);
  const reach = async (...props: string[]): Promise<[number, number]> => {
    const { x0, x1 } = bounds((await draw(page, [LINE, STROKE, ...props.map((p) => `  ${p}`)])).bytes, W, (r) => r > 60)!;
    return [100 - x0, x1 + 1 - 300];
  };
  expect(await reach()).toEqual([0, 0]);
  for (const cap of ["round", "square"]) {
    const [left, right] = await reach(`cap ${cap}`);
    expect(Math.abs(left - 10), cap).toBeLessThanOrEqual(1);
    expect(Math.abs(right - 10), cap).toBeLessThanOrEqual(1);
  }
  const round = await draw(page, [LINE, STROKE, "  cap round"]);
  const square = await draw(page, [LINE, STROKE, "  cap square"]);
  expect([columnOf(round, 95) < 18, columnOf(square, 95) > 19.5]).toEqual([true, true]);
  // The end that has its whole width has its cap, the other is a point.
  const [thin, thick] = await reach("cap round", "taper 40% 0%");
  expect(thin).toBeLessThanOrEqual(0);
  expect(Math.abs(thick - 10)).toBeLessThanOrEqual(1);
});

test("corners are pointed, or round when that is asked for", async ({ page }) => {
  await openHarness(page);
  for (const more of [[], ["  taper 1% 1%"]]) {
    const card = (join: string): string[] => ["rect 100 100:", STROKE, "  fill none", `  join ${join}`, "  trim 10% 90%", ...more];
    const [miter, round] = [await draw(page, card("miter")), await draw(page, card("round"))];
    // The outer corner on the right of the top edge: at (250, 100), and 10 px farther both ways with a point.
    expect([inkAt(miter, 258, 91) > 0.95, inkAt(round, 258, 91) < 0.05, inkAt(round, 255, 94) > 0.95]).toEqual([true, true, true]);
  }
});

test("a wobble bends an outline no farther than it says, and what was closed stays closed", async ({ page }) => {
  await openHarness(page);
  const ring = ["ellipse 200 200:", "  fill none", "  stroke white 6px"];
  const plain = await draw(page, ring);
  for (const size of [40, 120]) {
    const bent = await draw(page, [...ring, `  wobble 10px ${size}px`]);
    expect(differing(plain.bytes, bent.bytes, 40)).toBeGreaterThan(800);
    let far = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.abs(Math.hypot(x + 0.5 - 200, y + 0.5 - 150) - 100) > 14) far = Math.max(far, inkAt(bent, x, y));
    expect(far).toBe(0);
    // Walk round it: in every direction from the middle there is a line, as thick as it was.
    const thick: number[] = [];
    for (let a = 0; a < 360; a += 1) {
      let ink = 0;
      for (let r = 80; r < 120; r += 0.5) ink += inkAt(bent, 200 + r * Math.cos((a * Math.PI) / 180), 150 + r * Math.sin((a * Math.PI) / 180)) / 2;
      thick.push(ink);
    }
    expect(Math.min(...thick), `${size}`).toBeGreaterThan(4.5);
    expect(Math.max(...thick), `${size}`).toBeLessThan(11);
  }
  // What is filled bends with its edge.
  const disc = await draw(page, ["ellipse 200 200:", "  fill white", "  wobble 10px 60px"]);
  expect(Math.abs(coverage(disc.bytes) / (Math.PI * 100 ** 2) - 1)).toBeLessThan(0.08);
  expect(differing(disc.bytes, (await draw(page, ["ellipse 200 200:", "  fill white"])).bytes, 40)).toBeGreaterThan(400);
});

test("a wobble that is drawn again leaves the dashes and the ends of a line where they were", async ({ page }) => {
  await openHarness(page);
  const tl = piece(["ellipse 260 220:", "  fill none", "  stroke white 8px", "  dash 40px 24px", "  wobble 8px 120px every 4f"]);
  /** How bright the ring is in each direction from its middle: one dash after the other. */
  const round = async (frame: number): Promise<boolean[]> => {
    const p = await renderPicture(page, tl, frame);
    return Array.from({ length: 720 }, (_, i) => {
      const a = (i * Math.PI) / 360;
      let most = 0;
      for (let k = 0.85; k < 1.15; k += 0.005) most = Math.max(most, inkAt(p, 200 + 130 * k * Math.cos(a), 150 + 110 * k * Math.sin(a)));
      return most > 0.5;
    });
  };
  const drawings = [await round(0), await round(4), await round(8), await round(12)];
  const starts = (ring: boolean[]): number[] => ring.flatMap((on, i) => (on && !ring[(i + 719) % 720] ? [i] : []));
  /** In degrees, the short way round. */
  const apart = (a: number, b: number): number => Math.min(Math.abs(a - b), 720 - Math.abs(a - b)) / 2;
  const first = starts(drawings[0]!);
  expect(first.length).toBeGreaterThan(10);
  for (const ring of drawings.slice(1)) {
    const now = starts(ring);
    expect(now).toHaveLength(first.length);
    // Eight pixels are some four degrees here, and a bend moves two ends by that much at the most, one each way. From one
    // dash to the next it is thirty.
    for (const a of now) expect(Math.min(...first.map((b) => apart(a, b)))).toBeLessThan(9);
    expect(ring).not.toEqual(drawings[0]);
  }
  // Between two drawings nothing stirs.
  expect(differing((await renderPicture(page, tl, 4)).bytes, (await renderPicture(page, tl, 7)).bytes)).toBe(0);
});

test("the letters of a text take a taper and a wobble, and in pieces they look as they do in one", async ({ page }) => {
  await openHarness(page);
  const words = (text: string, ...props: string[]): string[] => [`text "${text}":`, "  size 90px", "  color white", ...props.map((p) => `  ${p}`)];
  const plain = await draw(page, words("Wave on"));
  const bent = await draw(page, words("Wave on", "wobble 6px 60px"));
  expect(differing(plain.bytes, bent.bytes, 60)).toBeGreaterThan(600);
  expect(Math.abs(coverage(bent.bytes) / coverage(plain.bytes) - 1)).toBeLessThan(0.1);
  // A marked word is a layer of its own, and bends as it would in the whole.
  const marked = await draw(page, words("Wave *on*", "wobble 6px 60px", "em:", "  color white"));
  expect(differing(bent.bytes, marked.bytes, 40)).toBeLessThan(12);

  const outlined = (...props: string[]): string[] => ['text "Oo":', "  size 200px", "  color alpha(white, 0%)", "  stroke white 12px", ...props.map((p) => `  ${p}`)];
  const [full, thin] = [await draw(page, outlined()), await draw(page, outlined("taper 40% 40%"))];
  const share = coverage(thin.bytes) / coverage(full.bytes);
  // The mean of the sine over the two tapers, and all of it in between: 0.8 x 2 / pi + 0.2.
  expect(Math.abs(share - 0.71)).toBeLessThan(0.03);
});

test("a burst is lines around a middle, the first one up, which a trim draws all at once", async ({ page }) => {
  await openHarness(page);
  const burst = (...props: string[]): string[] => ["burst 8 20 60:", "  stroke white 6px", ...props.map((p) => `  ${p}`)];
  /** Where a line that goes out from the middle in this direction has ink, in steps of half a pixel. */
  const along = (p: Picture, degrees: number): [number, number] | null => {
    const a = (degrees * Math.PI) / 180;
    const on = Array.from({ length: 200 }, (_, i) => i / 2).filter((r) => inkAt(p, 200 + r * Math.sin(a), 150 - r * Math.cos(a)) > 0.5);
    return on.length === 0 ? null : [on[0]!, on.at(-1)!];
  };
  for (const [props, from, to] of [[[], 20, 60], [["trim 0% 50%"], 20, 40], [["trim 50% 100%"], 40, 60]] as const) {
    const p = await draw(page, burst(...props));
    for (let i = 0; i < 8; i++) {
      const [a, b] = along(p, i * 45)!;
      expect([Math.abs(a - from) < 1.5, Math.abs(b - to) < 1.5], `${props.join()} line ${i}`).toEqual([true, true]);
      expect(along(p, i * 45 + 22.5)).toBeNull();
    }
    expect(Math.abs(coverage(p.bytes) / (8 * 6 * (to - from)) - 1)).toBeLessThan(0.02);
  }
  // Each of them has its own taper: thin in the middle of the burst, whole at its rim.
  const thin = await draw(page, burst("taper 100% 0%"));
  expect(columnOf(thin, 200, 88, 128)).toBeLessThan(columnOf(await draw(page, burst()), 200, 88, 128));
  expect([inkAt(thin, 198, 92) > 0.9, inkAt(thin, 198, 127) < 0.3]).toEqual([true, true]);
});

test("the colours of a picture in rows meet without a gap, at every size, and its edges are where its cells end", async ({ page }) => {
  await openHarness(page);
  const rows = ["##aabb##", "#abbaab#", "aab##baa", "bbbaabbb", "#a#b#a#b", "##aabb##"];
  const cells = (...props: string[]): string[] => ["pixels 21px:", "  fill white", "  key a #ff0000, b #ff0080", ...rows.map((r) => `  row "${r}"`), ...props.map((p) => `  ${p}`)];
  const [w, h] = [21 * 8, 21 * 6];
  for (const [zoom, more] of [[1, []], [1.37, []], [0.61, []], [1.37, ["rotate 17deg"]], [0.83, ["rotate 45deg"]]] as const) {
    const p = await draw(page, [`zoom ${Math.round(zoom * 100)}%`, ...cells(...more)]);
    // Every colour in it has all the red there is, so that what is behind it would show as less of that.
    const turn = more.length > 0 ? (Number(/\d+/.exec(more[0]!)![0]) * Math.PI) / 180 : 0;
    let least = 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [dx, dy] = [(x + 0.5 - 200) / zoom, (y + 0.5 - 150) / zoom];
      const [u, v] = [dx * Math.cos(turn) + dy * Math.sin(turn), dy * Math.cos(turn) - dx * Math.sin(turn)];
      if (Math.abs(u) < w / 2 - 2 && Math.abs(v) < h / 2 - 2) least = Math.min(least, inkAt(p, x, y));
    }
    expect(least, `at ${zoom}, ${more.join()}`).toBeGreaterThan(0.98);
    expect(Math.abs(coverage(p.bytes) / (w * h * zoom * zoom) - 1), `at ${zoom}, ${more.join()}`).toBeLessThan(0.01);
  }
  // One colour does not run into the next: each keeps the area of its cells.
  const p = await draw(page, cells());
  const share = (color: (g: number, b: number) => boolean): number => {
    let n = 0;
    for (let i = 0; i < p.bytes.length; i += 4) if (p.bytes[i]! > 250 && color(p.bytes[i + 1]!, p.bytes[i + 2]!)) n++;
    return n / (21 * 21);
  };
  const count = (cell: string): number => rows.join("").split(cell).length - 1;
  expect(Math.abs(share((g) => g > 250) - count("#"))).toBeLessThan(0.2);
  expect(Math.abs(share((g, b) => g < 5 && b < 5) - count("a"))).toBeLessThan(0.2);
  expect(Math.abs(share((g, b) => g < 5 && b > 120) - count("b"))).toBeLessThan(0.2);
});
