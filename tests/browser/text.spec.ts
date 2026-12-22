import { expect, test, type Page } from "@playwright/test";
import { BUNDLED_FONTS, compile, pathBounds, type Layer, type Paint, type RGBA, type Timeline } from "@videoscript/lang";
import type { TextLayout } from "../../packages/lang/src/compile/text.js";
import {
  backdrop, bounds, boundsIn, camera, centreOfLight, count, coverage, differing, expectGolden, fonts, golden, openHarness, px, rasterStats, rect, renderPicture, rgb, shadowOf,
  text, textBox, textLayout, tlOf, type Picture,
} from "./helpers.js";

// Text: laid out here, by the compiler, and drawn in the page from its outlines.
// Every test draws a 1080x1920 frame with the default camera (focal length 50 x 1080 / 36 = 1500 px),
// so a layer at depth 0 is drawn one to one and a text sits with its anchor on (540, 960) unless it
// is moved. The fonts are the four that come with Videoscript.

const W = 1080;
const H = 1920;
const CX = W / 2;
const CY = H / 2;
/** 12% of the frame's height: 230.4 px. */
const SIZE = 0.12 * H;
/** Every line is 1.2 times the font size high. */
const LINE = 1.2;

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(255, 255, 255);
const GREY = rgb(128, 128, 128);
const RED = rgb(255, 0, 0);
const CLEAR: RGBA = [1, 1, 1, 0];

const lit = (r: number) => r > 0;
const full = (r: number) => r === 255;
const isWhite = (r: number, g: number, b: number) => r === 255 && g === 255 && b === 255;
const isBlack = (r: number, g: number, b: number) => r === 0 && g === 0 && b === 0;
const notGrey = (r: number, g: number, b: number) => r !== 128 || g !== 128 || b !== 128;

/** The frame with a backdrop (black unless given) and the layers. */
function draw(page: Page, layers: Layer[], extra: Partial<Timeline> = {}, bg: RGBA = BLACK): Promise<Picture> {
  return renderPicture(page, tlOf(W, H, [backdrop(bg), ...layers], extra), 0);
}

const at = (picture: Picture, x: number, y: number) => px(picture.bytes, picture.width, x, y);

/** The middle of a box of pixels with inclusive edges. */
const middle = (box: { x0: number; y0: number; x1: number; y1: number }) => ({ x: (box.x0 + box.x1 + 1) / 2, y: (box.y0 + box.y1 + 1) / 2 });

/** The lit box of a picture, which must have one. */
function inkOf(picture: Picture, test: (r: number, g: number, b: number, a: number) => boolean = lit): { x0: number; y0: number; x1: number; y1: number } {
  const box = bounds(picture.bytes, picture.width, test);
  expect(box, "the picture has no ink").not.toBeNull();
  return box!;
}

/**
 * Where the ink of a white text on black ends on each side, in parts of a pixel: from the outermost row or column that is
 * lit in full somewhere, out by what the ones beyond it are lit at most. So it does not matter over how many an edge is spread.
 */
function sidesOf(picture: Picture): { left: number; top: number; right: number; bottom: number } {
  const { x0, y0, x1, y1 } = inkOf(picture);
  const column = (x: number): number => Math.max(...Array.from({ length: y1 - y0 + 1 }, (_, i) => at(picture, x, y0 + i)[0])) / 255;
  const row = (y: number): number => Math.max(...Array.from({ length: x1 - x0 + 1 }, (_, i) => at(picture, x0 + i, y)[0])) / 255;
  const end = (lit: (n: number) => number, from: number, step: 1 | -1): number => {
    let part = 0;
    let n = from;
    for (; lit(n) < 1; n += step) part += lit(n);
    return step === 1 ? n - part : n + 1 + part;
  };
  return { left: end(column, x0, 1), top: end(row, y0, 1), right: end(column, x1, -1), bottom: end(row, y1, -1) };
}

/** Where the outlines of a text end on each side when its box is in the middle of the frame. */
function inkBox({ width, height, letters }: TextLayout, size: number): ReturnType<typeof sidesOf> {
  const k = size / 1000;
  const boxes = letters.flatMap((letter) => letter.glyphs).filter((g) => g.d !== "").map(({ d, x, y }) => {
    const box = pathBounds(d);
    return { left: x + box.x * k, top: y + box.y * k, right: x + (box.x + box.w) * k, bottom: y + (box.y + box.h) * k };
  });
  const [x, y] = [CX - width / 2, CY - height / 2];
  return {
    left: x + Math.min(...boxes.map((b) => b.left)), top: y + Math.min(...boxes.map((b) => b.top)),
    right: x + Math.max(...boxes.map((b) => b.right)), bottom: y + Math.max(...boxes.map((b) => b.bottom)),
  };
}

/** The runs of pixels along row `y` that are neither black nor white: one for every edge the row crosses. */
function edgesAlong(picture: Picture, y: number): number[] {
  const runs: number[] = [];
  let run = 0;
  for (let x = 0; x < picture.width; x++) {
    const v = at(picture, x, y)[0];
    if (v > 0 && v < 255) run++;
    else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  if (run > 0) runs.push(run);
  return runs;
}

test.beforeEach(async ({ page }) => {
  await openHarness(page);
});

test("each bundled font draws", async ({ page }) => {
  // "Halo One" at 12% of 1920 in every face. JetBrains Mono is 0.6 em a letter: its eight letters are
  // 1105.9 px wide at this size, wider than the frame, so it alone is drawn on two lines.
  const faces = [
    { font: "Inter", golden: "text-inter.png", value: "Halo One" },
    { font: "Anton", golden: "text-anton.png", value: "Halo One" },
    { font: "Instrument Serif", golden: "text-serif.png", value: "Halo One" },
    { font: "JetBrains Mono", golden: "text-mono.png", value: "Halo\nOne" },
  ];
  expect(faces.map((f) => f.font)).toEqual([...BUNDLED_FONTS]);

  const pictures: Picture[] = [];
  for (const { font, golden: name, value } of faces) {
    const picture = await draw(page, [text("t", value, { font, size: SIZE })]);
    expect([picture.width, picture.height], font).toEqual([W, H]);
    // White on black, antialiased in grey: no coloured fringe, and the frame stays opaque.
    expect(count(picture.bytes, (r, g, b, a) => r !== g || g !== b || a !== 255), font).toBe(0);
    expect(count(picture.bytes, full), font).toBeGreaterThan(20000);
    // Uncropped: the ink stays clear of the frame's edges, and inside the text's own box about the centre.
    const ink = inkOf(picture);
    const box = textBox({ text: value, font, size: SIZE });
    expect(ink.x0, font).toBeGreaterThanOrEqual(16);
    expect(ink.x1, font).toBeLessThanOrEqual(W - 17);
    expect(ink.x0, font).toBeGreaterThanOrEqual(Math.floor(CX - box.width / 2) - 2);
    expect(ink.x1, font).toBeLessThanOrEqual(Math.ceil(CX + box.width / 2) + 2);
    expect(ink.y0, font).toBeGreaterThanOrEqual(Math.floor(CY - box.height / 2));
    expect(ink.y1, font).toBeLessThanOrEqual(Math.ceil(CY + box.height / 2));
    expectGolden(name, picture.bytes, W, H);
    // Its ink ends where the font's outlines do.
    const is = sidesOf(picture);
    const outlines = inkBox(textLayout(value, { font, size: SIZE }), SIZE);
    // The goldens are Milestone 1's, when the browser set the text. It put a baseline on a whole pixel, and fitted the height of
    // Anton's and Instrument Serif's letters to whole ones: by more than half a pixel, taken together. Across it did neither.
    const was = sidesOf({ width: W, height: H, bytes: golden(name).data });
    for (const [side, most] of [["left", 0.5], ["top", 0.7], ["right", 0.5], ["bottom", 0.7]] as const) {
      expect(Math.abs(is[side] - outlines[side]), `${font}: ${side}`).toBeLessThanOrEqual(0.15);
      expect(Math.abs(is[side] - was[side]), `${font}: ${side} against Milestone 1`).toBeLessThanOrEqual(most);
    }
    pictures.push(picture);
  }

  // Four faces, four pictures: a face that had fallen back to another would match it.
  for (let i = 0; i < pictures.length; i++) {
    for (let j = i + 1; j < pictures.length; j++) {
      expect(differing(pictures[i]!.bytes, pictures[j]!.bytes), `${faces[i]!.font} against ${faces[j]!.font}`).toBeGreaterThan(20000);
    }
  }
});

test("a line is as wide as the browser makes it", async ({ page }) => {
  for (const font of BUNDLED_FONTS) {
    const width = await page.evaluate((f) => window.vsTextWidth("Halo One", f), `700 100px "${font}"`);
    expect(Math.abs(textBox({ text: "Halo One", font }).width - width), font).toBeLessThanOrEqual(0.05);
  }
});

test("the faces are the bundled ones, measured as their files say", () => {
  // JetBrains Mono gives every letter 600 of its 1000 units, whatever the letter and whatever the size.
  for (const size of [10.5, 33.3, SIZE]) {
    const mono = textBox({ text: "Halo One", font: "JetBrains Mono", size });
    expect(mono.width, `at ${size}`).toBeCloseTo(8 * 0.6 * size, 2);
    expect(mono.height, `at ${size}`).toBeCloseTo(LINE * size, 6);
    expect(textBox({ text: "iiiiiiii", font: "JetBrains Mono", size }).width, `at ${size}`).toBeCloseTo(mono.width, 2);
  }
  // The others are proportional: an "i" is far narrower than an "m".
  for (const font of ["Inter", "Anton", "Instrument Serif"]) {
    const narrow = textBox({ text: "iiii", font, size: SIZE });
    const wide = textBox({ text: "mmmm", font, size: SIZE });
    expect(narrow.width * 2, font).toBeLessThan(wide.width);
  }
  // Anton is the condensed one, Inter at weight 700 the wide one.
  const width = (font: string) => textBox({ text: "Halo One", font, size: SIZE }).width;
  expect(width("Anton")).toBeLessThan(width("Inter") * 0.85);
  expect(width("Instrument Serif")).toBeLessThan(width("Inter"));
});

test("stroke and shadow", async ({ page }) => {
  const stroke = { color: BLACK, width: 6 };
  const shadow = shadowOf(rgb(0, 0, 0, 153), 30, 0, 18);
  const plain = await draw(page, [text("t", "Halo One", { size: SIZE })], {}, GREY);
  const stroked = await draw(page, [text("t", "Halo One", { size: SIZE, stroke })], {}, GREY);
  const both = await draw(page, [text("t", "Halo One", { size: SIZE, stroke }, {}, { effects: [shadow] })], {}, GREY);
  expectGolden("text-stroke.png", both.bytes, W, H);

  // The stroke lies under the fill: the letters keep the white they had. (Not to the pixel: at an
  // edge where the fill covers all but a 500th of a pixel, grey shows through as white and black does not.)
  const whites = count(plain.bytes, isWhite);
  expect(whites).toBeGreaterThan(50000);
  expect(Math.abs(count(stroked.bytes, isWhite) - whites)).toBeLessThanOrEqual(whites * 0.005);
  let gained = 0;
  for (let i = 0; i < stroked.bytes.length; i += 4) if (stroked.bytes[i] === 255 && plain.bytes[i] !== 255) gained++;
  expect(gained).toBe(0);
  // It is centred on the outline, so half of it, 3 px, shows outside the letters all round.
  const ink = inkOf(plain, notGrey);
  const outlined = inkOf(stroked, notGrey);
  for (const [side, grown] of [["x0", ink.x0 - outlined.x0], ["y0", ink.y0 - outlined.y0], ["x1", outlined.x1 - ink.x1], ["y1", outlined.y1 - ink.y1]] as const) {
    expect(grown, side).toBeGreaterThanOrEqual(2);
    expect(grown, side).toBeLessThanOrEqual(4);
  }
  const blacks = count(stroked.bytes, isBlack);
  expect(blacks).toBeGreaterThan(1000);
  // Nothing but white, black, grey and the greys between them.
  expect(count(stroked.bytes, (r, g, b, a) => r !== g || g !== b || a !== 255)).toBe(0);

  // The shadow falls below the letters and fades: under the stroked text there is a band that the
  // stroke alone leaves untouched and the shadow darkens, softly.
  const band = { x0: outlined.x0, x1: outlined.x1, y0: outlined.y1 + 6, y1: outlined.y1 + 26 };
  expect(boundsIn(stroked.bytes, W, band, notGrey)).toBeNull();
  const levels = new Set<number>();
  let darkest = 255;
  for (let y = band.y0; y <= band.y1; y++) {
    for (let x = band.x0; x <= band.x1; x++) {
      const v = at(both, x, y)[0];
      levels.add(v);
      darkest = Math.min(darkest, v);
    }
  }
  expect(darkest).toBeLessThan(110);
  expect(darkest).toBeGreaterThan(40);
  expect(levels.size).toBeGreaterThan(20);
  // It is cast by the fill and the stroke together and lies under both: neither loses a pixel to it.
  expect(count(both.bytes, isWhite)).toBe(count(stroked.bytes, isWhite));
  expect(count(both.bytes, isBlack)).toBeGreaterThanOrEqual(blacks);
  // Far from the letters the backdrop is untouched.
  expect(at(both, 10, 10)).toEqual([128, 128, 128, 255]);
  expect(at(both, CX, outlined.y1 + 200)).toEqual([128, 128, 128, 255]);
});

test("a stroke has round joins, and shows whole where the letters have no fill", async ({ page }) => {
  // A 20 px outline of an H with no fill: 10 px each side of the letter's edge.
  const plain = await draw(page, [text("t", "H", { size: SIZE })]);
  const outline = await draw(page, [text("t", "H", { size: SIZE, color: CLEAR, stroke: { color: WHITE, width: 20 } })]);
  const ink = inkOf(plain);
  const box = inkOf(outline);
  for (const [side, grown] of [["x0", ink.x0 - box.x0], ["y0", ink.y0 - box.y0], ["x1", box.x1 - ink.x1], ["y1", box.y1 - ink.y1]] as const) {
    expect(grown, side).toBeGreaterThanOrEqual(9);
    expect(grown, side).toBeLessThanOrEqual(11);
  }
  // The H's corners are square. A mitred join would fill the corner of the outline's box; a round
  // one leaves it empty (the corner is 14 px from the letter's, the stroke reaches 10) and is solid
  // again 8 px from the letter's corner.
  expect(at(outline, box.x0 + 1, box.y0 + 1)).toEqual([0, 0, 0, 255]);
  expect(at(outline, box.x1 - 1, box.y1 - 1)).toEqual([0, 0, 0, 255]);
  expect(at(outline, box.x0 + 5, box.y0 + 5)).toEqual([255, 255, 255, 255]);
  expect(at(outline, box.x1 - 5, box.y1 - 5)).toEqual([255, 255, 255, 255]);
  // The stem is about 36 px wide: the stroke's inner halves leave its middle empty, where the fill would be.
  const stem = boundsIn(plain.bytes, W, { x0: ink.x0, x1: CX, y0: CY - 60, y1: CY - 60 }, full)!;
  const core = Math.round((stem.x0 + stem.x1) / 2);
  expect(stem.x1 - stem.x0).toBeGreaterThan(26);
  expect(at(plain, core, CY - 60)).toEqual([255, 255, 255, 255]);
  expect(at(outline, core, CY - 60)).toEqual([0, 0, 0, 255]);
  expect(at(outline, stem.x0 + 4, CY - 60)).toEqual([255, 255, 255, 255]);
});

test("the anchor centres the measured box on pos", async ({ page }) => {
  // HOH is as symmetric as a word gets: its ink is centred in its box to within a pixel.
  const centred = await draw(page, [text("t", "HOH", { size: SIZE })]);
  const mid = middle(inkOf(centred));
  expect(Math.abs(mid.x - CX)).toBeLessThanOrEqual(3);
  expect(Math.abs(mid.y - CY)).toBeLessThanOrEqual(3);

  // The same with the text somewhere else, turned, scaled, and seen by a camera that has moved.
  const cases: [name: string, tracks: Record<string, number>, extra: Partial<Timeline>, x: number, y: number][] = [
    ["moved", { posX: 300, posY: 1400 }, {}, 300, 1400],
    ["turned", { rotate: 90 }, {}, CX, CY],
    ["turned a little", { rotate: 20 }, {}, CX, CY],
    ["scaled", { scaleX: 1.5, scaleY: 0.5 }, {}, CX, CY],
    ["zoomed", {}, camera({ zoom: 1.7 }), CX, CY],
    ["camera rolled", { posX: 300, posY: 1400 }, camera({ lookX: 300, lookY: 1400, roll: 30 }), CX, CY],
  ];
  for (const [name, tracks, extra, x, y] of cases) {
    const picture = await draw(page, [text("t", "HOH", { size: SIZE }, tracks)], extra);
    const m = middle(inkOf(picture));
    expect(Math.abs(m.x - x), `${name}: x`).toBeLessThanOrEqual(3);
    expect(Math.abs(m.y - y), `${name}: y`).toBeLessThanOrEqual(3);
  }
});

test("any anchor puts that point of the measured box on pos", async ({ page }) => {
  const box = textBox({ text: "HOH", size: SIZE });
  expect(box.height).toBeCloseTo(LINE * SIZE, 6);
  expect(box.width).toBeGreaterThan(400);
  expect(box.width).toBeLessThan(540);
  for (const [ax, ay] of [[0.5, 0.5], [0, 0], [1, 1], [0, 1], [0.25, 0.75]] as const) {
    const picture = await draw(page, [text("t", "HOH", { size: SIZE }, {}, { anchorX: ax, anchorY: ay })]);
    const mid = middle(inkOf(picture));
    expect(Math.abs(mid.x - (CX + (0.5 - ax) * box.width)), `anchor ${ax} ${ay}: x`).toBeLessThanOrEqual(3);
    expect(Math.abs(mid.y - (CY + (0.5 - ay) * box.height)), `anchor ${ax} ${ay}: y`).toBeLessThanOrEqual(3);
  }
  // Anchored by its top left corner, the whole text is right of pos and below it.
  const corner = inkOf(await draw(page, [text("t", "HOH", { size: SIZE }, {}, { anchorX: 0, anchorY: 0 })]));
  expect(corner.x0).toBeGreaterThanOrEqual(CX);
  expect(corner.y0).toBeGreaterThanOrEqual(CY);
  expect(corner.x1).toBeLessThanOrEqual(Math.ceil(CX + box.width));
  expect(corner.y1).toBeLessThanOrEqual(Math.ceil(CY + box.height));
});

test("the anchor holds to a fraction of a pixel while the camera zooms", async ({ page }) => {
  // A text anchored by a corner of its box on the point the camera looks at. Zooming scales the
  // picture about that point and nothing else: the centre of the light moves away from it in
  // proportion. The texture is rasterized anew at some zooms (1.01 is the first past a step) and its
  // size, which is the box rounded up to whole texels, must not leak into where the text is put.
  //
  // The letters are round and large on purpose. A texture is made for the next step of the scale and read between its
  // texels, so that a thin straight stem has a little more light or less, by where it falls: that moves the centre of a
  // small word, and is not what is measured here.
  for (const [ax, ay] of [[1, 1], [0, 1], [0.5, 0.5]] as const) {
    const centre = async (zoom: number) => {
      const picture = await draw(page, [text("t", "oo", { size: 300 }, {}, { anchorX: ax, anchorY: ay })], camera({ zoom }));
      const ink = inkOf(picture);
      expect(ink.x0, `zoom ${zoom}`).toBeGreaterThan(2);
      expect(ink.x1, `zoom ${zoom}`).toBeLessThan(W - 3);
      return centreOfLight(picture.bytes, W)!;
    };
    const one = await centre(1);
    if (ax === 1) expect(one.x).toBeLessThan(CX - 100);
    if (ax === 0) expect(one.x).toBeGreaterThan(CX + 100);
    for (const zoom of [1.01, 1.15, 1.3, 0.8]) {
      const c = await centre(zoom);
      expect(Math.abs(c.x - (CX + zoom * (one.x - CX))), `anchor ${ax} ${ay}, zoom ${zoom}: x`).toBeLessThanOrEqual(0.1);
      expect(Math.abs(c.y - (CY + zoom * (one.y - CY))), `anchor ${ax} ${ay}, zoom ${zoom}: y`).toBeLessThanOrEqual(0.1);
    }
  }
});

test("alignment moves lines inside the box", async ({ page }) => {
  // Three blocks of two lines, the second line the shorter: aligned left, centred, aligned right.
  // All three boxes are the width of the longer line and centred on x = 540.
  const SIZE_A = 150;
  const blocks = [
    { align: "left", y: 400 },
    { align: "center", y: 960 },
    { align: "right", y: 1520 },
  ] as const;
  const picture = await draw(page, blocks.map(({ align, y }) => text(align, "Halo One\nHalo", { size: SIZE_A, align }, { posY: y })));
  expectGolden("text-align.png", picture.bytes, W, H);

  const line = LINE * SIZE_A;
  const box = textBox({ text: "Halo One\nHalo", size: SIZE_A });
  expect(box.height).toBeCloseTo(2 * line, 6);
  expect(box.width).toBeCloseTo(textBox({ text: "Halo One", size: SIZE_A }).width, 6);

  const first: { x0: number; x1: number }[] = [];
  for (const { align, y } of blocks) {
    const upper = boundsIn(picture.bytes, W, { x0: 0, x1: W - 1, y0: y - line, y1: y - 1 }, lit);
    const lower = boundsIn(picture.bytes, W, { x0: 0, x1: W - 1, y0: y, y1: y + line - 1 }, lit);
    expect(upper, align).not.toBeNull();
    expect(lower, align).not.toBeNull();
    first.push(upper!);
    // The long line fills the box, and the box is centred on the frame.
    expect(Math.abs(middle(upper!).x - CX), align).toBeLessThanOrEqual(3);
    expect(upper!.x1 - upper!.x0, align).toBeGreaterThan(box.width - 40);
    // The short line is the same word as the start of the long one, well under half as wide.
    const width = lower!.x1 - lower!.x0;
    expect(width, align).toBeLessThan((upper!.x1 - upper!.x0) * 0.5);
    if (align === "left") {
      // Both lines start with an H at the left edge of the box.
      expect(Math.abs(lower!.x0 - upper!.x0), align).toBeLessThanOrEqual(1);
    } else if (align === "right") {
      // An o and an e end within a couple of pixels of each other.
      expect(Math.abs(lower!.x1 - upper!.x1), align).toBeLessThanOrEqual(4);
    } else {
      expect(Math.abs(middle(lower!).x - middle(upper!).x), align).toBeLessThanOrEqual(4);
    }
    // The lines are one line height apart: both start with an H, whose top is a hard edge.
    const upperH = boundsIn(picture.bytes, W, { x0: upper!.x0, x1: upper!.x0 + 40, y0: y - line, y1: y - 1 }, lit)!;
    const lowerH = boundsIn(picture.bytes, W, { x0: lower!.x0, x1: lower!.x0 + 40, y0: y, y1: y + line - 1 }, lit)!;
    expect(lowerH.y0 - upperH.y0, align).toBe(line);
  }
  // The long line is in the same place whatever the alignment.
  expect(first[1]).toMatchObject({ x0: first[0]!.x0, x1: first[0]!.x1 });
  expect(first[2]).toMatchObject({ x0: first[0]!.x0, x1: first[0]!.x1 });
});

test("tracking widens the box", async ({ page }) => {
  // Eight characters have seven gaps: 20 px in each is 140 px, and none after the last letter.
  const tight = inkOf(await draw(page, [text("t", "Halo One", { size: 100 })]));
  const loose = inkOf(await draw(page, [text("t", "Halo One", { size: 100, tracking: 20 })]));
  const grown = loose.x1 - loose.x0 - (tight.x1 - tight.x0);
  expect(grown).toBeGreaterThanOrEqual(100);
  expect(Math.abs(grown - 140)).toBeLessThanOrEqual(2);
  // The box grows by exactly that, so the text stays centred on its anchor.
  const box = textBox({ text: "Halo One", size: 100 });
  const wide = textBox({ text: "Halo One", size: 100, tracking: 20 });
  expect(wide.width - box.width).toBeCloseTo(140, 3);
  expect(wide.height).toBeCloseTo(box.height, 6);
  expect(Math.abs(middle(loose).x - middle(tight).x)).toBeLessThanOrEqual(1.5);
  expect(loose.y0).toBe(tight.y0);
  expect(loose.y1).toBe(tight.y1);

  // Negative tracking pulls the letters together.
  const packed = inkOf(await draw(page, [text("t", "Halo One", { size: 100, tracking: -5 })]));
  expect(Math.abs(tight.x1 - tight.x0 - (packed.x1 - packed.x0) - 35)).toBeLessThanOrEqual(2);
  expect(textBox({ text: "Halo One", size: 100, tracking: -5 }).width - box.width).toBeCloseTo(-35, 3);
  // One letter has no gap to widen.
  expect(textBox({ text: "H", size: 100, tracking: 20 }).width).toBeCloseTo(textBox({ text: "H", size: 100 }).width, 3);
  // Each line is tracked on its own.
  expect(textBox({ text: "Halo One\nHalo", size: 100, tracking: 20 }).width).toBeCloseTo(wide.width, 3);
});

test("a weight a font does not have is not faked", async ({ page }) => {
  const drawn = (font: string, weight: number) => draw(page, [text("t", "Halo One", { font, size: 180, weight })]);
  const before = (await rasterStats(page)).rasters;

  // Anton has one weight. Asked for bold it is drawn as it is, not smeared wider.
  const anton = await drawn("Anton", 400);
  expect(count(anton.bytes, full)).toBeGreaterThan(20000);
  expect(differing((await drawn("Anton", 700)).bytes, anton.bytes, 1)).toBe(0);
  expect(differing((await drawn("Anton", 900)).bytes, anton.bytes, 1)).toBe(0);
  expect(differing((await drawn("Anton", 100)).bytes, anton.bytes, 1)).toBe(0);
  // They are the same letters, and so one texture beside the backdrop's.
  expect((await rasterStats(page)).rasters - before).toBe(2);

  // So has Instrument Serif.
  const serif = await drawn("Instrument Serif", 400);
  expect(differing((await drawn("Instrument Serif", 700)).bytes, serif.bytes, 1)).toBe(0);
  expect(differing((await drawn("Instrument Serif", 1000)).bytes, serif.bytes, 1)).toBe(0);

  // JetBrains Mono runs from 100 to 800: past 800 it stays at 800.
  const heavy = await drawn("JetBrains Mono", 800);
  expect(differing((await drawn("JetBrains Mono", 900)).bytes, heavy.bytes, 1)).toBe(0);
  expect(differing((await drawn("JetBrains Mono", 1000)).bytes, heavy.bytes, 1)).toBe(0);
  // Inside its range the weight is real: more weight, more ink.
  const light = await drawn("JetBrains Mono", 100);
  expect(count(heavy.bytes, full)).toBeGreaterThan(count(light.bytes, full) * 1.5);

  // Inter runs from 100 to 900, and every step of it is its own drawing.
  const inks: number[] = [];
  for (const weight of [100, 400, 700, 900]) inks.push(count((await drawn("Inter", weight)).bytes, full));
  for (let i = 1; i < inks.length; i++) expect(inks[i]!, `step ${i}`).toBeGreaterThan(inks[i - 1]! * 1.1);
  expect(differing((await drawn("Inter", 1000)).bytes, (await drawn("Inter", 900)).bytes, 1)).toBe(0);
  expect(differing((await drawn("Inter", 1)).bytes, (await drawn("Inter", 100)).bytes, 1)).toBe(0);
});

test("the fonts are registered with the weights they have", async ({ page }) => {
  const fonts = await page.evaluate(() => window.vsFonts());
  const byFamily = Object.fromEntries(fonts.map((f) => [f.family, f]));
  expect(Object.keys(byFamily).sort()).toEqual([...BUNDLED_FONTS].sort());
  expect(fonts).toHaveLength(BUNDLED_FONTS.length);
  for (const font of fonts) {
    expect(font.status, font.family).toBe("loaded");
    expect(font.style, font.family).toBe("normal");
  }
  // The variable fonts by the range of their weight axis; a static font as every weight, so none is synthesized.
  expect(byFamily["Inter"]!.weight).toBe("100 900");
  expect(byFamily["JetBrains Mono"]!.weight).toBe("100 800");
  expect(byFamily["Anton"]!.weight).toBe("1 1000");
  expect(byFamily["Instrument Serif"]!.weight).toBe("1 1000");

  // Loading again registers nothing twice, wherever it is told to look.
  expect(await page.evaluate(() => window.vsLoadFonts("/fonts"))).toBe("");
  expect(await page.evaluate(() => window.vsLoadFonts("/fonts/nowhere"))).toBe("");
  expect(await page.evaluate(() => window.vsFonts().length)).toBe(BUNDLED_FONTS.length);
});

test("fonts load in a Worker, where a text measures the same", async ({ page }) => {
  const line = ["Halo One", '400 77.5px "Instrument Serif"'] as const;
  const report = await page.evaluate(([words, font]) => window.vsFontsInWorker(words, font, "/fonts"), line);
  expect(report.error).toBe("");
  expect(report.fonts.map((f) => f.family).sort()).toEqual([...BUNDLED_FONTS].sort());
  for (const font of report.fonts) expect(font.status, font.family).toBe("loaded");
  expect(report.width).toBeGreaterThan(100);
  expect(report.width).toBeCloseTo(await page.evaluate(([words, font]) => window.vsTextWidth(words, font), line), 4);

  // Fonts that cannot be fetched are an error that names the font, not a silent fallback.
  const failed = await page.evaluate((s) => window.vsFontsInWorker(...s, "/fonts/nowhere"), line);
  expect(failed.error).toMatch(/Inter/);
  expect(failed.error).toMatch(/404/);
});

test("text stays sharp under camera zoom", async ({ page }) => {
  // An H at 400%: its stems are about 140 px wide, and a row above the crossbar cuts both.
  const picture = await draw(page, [text("t", "H", { size: SIZE })], camera({ zoom: 4 }));
  const row = CY - 200;
  const edges = edgesAlong(picture, row);
  expect(edges).toHaveLength(4);
  for (const run of edges) expect(run).toBeLessThanOrEqual(3);
  // Between the edges the stems are solid and the gap is empty.
  let solid = 0;
  for (let x = 0; x < W; x++) if (at(picture, x, row)[0] === 255) solid++;
  expect(solid).toBeGreaterThan(200);
  expect(solid).toBeLessThan(400);
  expect(at(picture, CX, row)).toEqual([0, 0, 0, 255]);
  expect(at(picture, CX, CY)).toEqual([255, 255, 255, 255]);

  // The same holds at any zoom, a round figure or not, and with the layer scaled instead.
  for (const zoom of [1, 1.3, 2.6]) {
    const zoomed = await draw(page, [text("t", "H", { size: SIZE })], camera({ zoom }));
    const runs = edgesAlong(zoomed, CY - Math.round(50 * zoom));
    expect(runs, `zoom ${zoom}`).toHaveLength(4);
    for (const run of runs) expect(run, `zoom ${zoom}`).toBeLessThanOrEqual(3);
  }
  const scaled = await draw(page, [text("t", "H", { size: SIZE }, { scaleX: 4, scaleY: 4 })]);
  expect(differing(scaled.bytes, picture.bytes)).toBeLessThan(200);
});

test("lines break at newlines and are 1.2 times the size apart", async ({ page }) => {
  for (const [value, lines] of [["H", 1], ["H\nH", 2], ["H\nH\nH", 3], ["H\r\nH", 2], ["H\rH", 2], ["H\n", 2], ["\nH", 2], ["H\n\nH", 3]] as const) {
    const box = textBox({ text: value, size: 100 });
    expect(box.height, JSON.stringify(value)).toBeCloseTo(lines * LINE * 100, 6);
    expect(box.width, JSON.stringify(value)).toBeCloseTo(textBox({ text: "H", size: 100 }).width, 6);
  }
  // Three lines: three H's, each 120 px below the last, the block centred on its anchor.
  const picture = await draw(page, [text("t", "H\nH\nH", { size: 100 })]);
  const ink = inkOf(picture);
  expect(Math.abs(middle(ink).y - CY)).toBeLessThanOrEqual(2);
  const tops: number[] = [];
  for (let y = ink.y0; y <= ink.y1; y++) {
    if (at(picture, CX - 25, y)[0] === 255 && at(picture, CX - 25, y - 1)[0] !== 255) tops.push(y);
  }
  expect(tops).toHaveLength(3);
  expect(tops[1]! - tops[0]!).toBe(120);
  expect(tops[2]! - tops[1]!).toBe(120);
  // An empty line between two takes its room.
  const gap = inkOf(await draw(page, [text("t", "H\n\nH", { size: 100 })]));
  expect(gap.y1 - gap.y0).toBe(ink.y1 - ink.y0);
  expect(gap.y0).toBe(ink.y0);
});

test("a text with nothing to show draws nothing", async ({ page }) => {
  const empty = await draw(page, []);
  const base = (await rasterStats(page)).rasters;
  const nothing: [name: string, layer: Layer][] = [
    ["an empty text", text("t", "")],
    ["only spaces", text("t", "     ")],
    ["only newlines", text("t", "\n\n\n")],
    ["spaces, tabs and newlines", text("t", " \t\n \r\n ")],
    ["a size of zero", text("t", "Halo One", { size: 0 })],
    ["a negative size", text("t", "Halo One", { size: -40 })],
    ["a size that is not a number", text("t", "Halo One", { size: Number.NaN })],
    ["an infinite size", text("t", "Halo One", { size: Number.POSITIVE_INFINITY })],
    ["a colour with no alpha and no stroke", text("t", "Halo One", { color: CLEAR })],
    ["a colour with no alpha and a stroke with no width", text("t", "Halo One", { color: CLEAR, stroke: { color: WHITE, width: 0 } })],
    ["a colour with no alpha and a stroke with no alpha", text("t", "Halo One", { color: CLEAR, stroke: { color: CLEAR, width: 8 } })],
    ["no opacity", text("t", "Halo One", {}, { opacity: 0 })],
    ["a scale of zero", text("t", "Halo One", {}, { scaleX: 0, scaleY: 0 })],
    ["a text layer with no letters", text("t", "Halo One", {}, {}, { shape: null })],
    ["letters that are not in the table", text("t", "Halo One", {}, {}, { shape: { kind: "glyphs", size: 0, w: 100, h: 100, glyphs: [{ g: "nowhere", x: 0, y: 0 }] } })],
  ];
  for (const [name, layer] of nothing) {
    const picture = await draw(page, [layer]);
    expect(differing(picture.bytes, empty.bytes), name).toBe(0);
  }
  // None of them was rasterized: there is no texture to make of nothing.
  expect((await rasterStats(page)).rasters).toBe(base);

  // Spaces still take their room beside letters: they are part of the line.
  const spaced = textBox({ text: "  H  ", size: 100 });
  expect(spaced.width).toBeGreaterThan(textBox({ text: "H", size: 100 }).width + 60);
  // And a text that shares the frame with such a layer is drawn as ever.
  const alone = await draw(page, [text("h", "Halo")]);
  const beside = await draw(page, [text("e", ""), text("h", "Halo"), text("s", "   ", { size: -3 })]);
  expect(differing(beside.bytes, alone.bytes)).toBe(0);
});

test("a very long line is drawn from a texture that fits", async ({ page }) => {
  // 2700 characters at 230 px would be a third of a million pixels wide. No texture is: it is drawn
  // from one 4096 texels wide at most, however coarse that makes it.
  const long = "Halo One ".repeat(300);
  const box = textBox({ text: long, size: SIZE });
  expect(box.width).toBeGreaterThan(250000);
  expect(box.height).toBeCloseTo(LINE * SIZE, 6);
  const before = await rasterStats(page);
  const picture = await draw(page, [text("t", long, { size: SIZE })]);
  const after = await rasterStats(page);
  // One texture for the backdrop and one for the text.
  expect(after.rasters - before.rasters).toBe(2);
  const textBytes = after.bytes - before.bytes - W * H * 4;
  expect(textBytes).toBeGreaterThan(0);
  expect(textBytes).toBeLessThanOrEqual(4096 * 16 * 4);
  // It runs across the whole frame as a band about the middle, with nothing far above or below it.
  const ink = inkOf(picture);
  expect(ink.x0).toBe(0);
  expect(ink.x1).toBe(W - 1);
  expect(ink.y0).toBeGreaterThan(CY - 0.6 * SIZE - 120);
  expect(ink.y1).toBeLessThan(CY + 0.6 * SIZE + 120);
  expect(at(picture, CX, CY)[0]).toBeGreaterThan(40);

  // Shrunk until the whole line fits the frame it is one unbroken hairline, to 40 px from the frame's edges.
  const scale = (W - 80) / box.width;
  const fitted = inkOf(await draw(page, [text("t", long, { size: SIZE }, { scaleX: scale, scaleY: scale })]));
  expect(Math.abs(fitted.x0 - 40)).toBeLessThanOrEqual(3);
  expect(Math.abs(fitted.x1 - (W - 41))).toBeLessThanOrEqual(3);
  expect(fitted.y1 - fitted.y0).toBeLessThanOrEqual(3);
  expect(Math.abs((fitted.y0 + fitted.y1 + 1) / 2 - CY)).toBeLessThanOrEqual(2);
});

test("ink that reaches past the line box is not cut off", async ({ page }) => {
  // Rings above capitals, descenders, a hook that starts left of its letter, and Anton, whose letters
  // are taller than a 1.2 line: all of it can lie outside the text's box, in the margin of the
  // texture. A black stroke under the letters on a black backdrop changes nothing that can be seen but
  // widens that margin by 150 px: if the two pictures differ, the narrower margin was cutting ink off.
  const far = { color: BLACK, width: 300 };
  const small = (layers: Layer[]) => renderPicture(page, tlOf(900, 700, [backdrop(BLACK), ...layers]), 0);
  for (const font of BUNDLED_FONTS) {
    for (const value of ["Ågjpqy", "fjÅ\nÇyg", "j"]) {
      // Small light letters are made up for at their edges, and with those the rounding of a pixel that they hardly touch.
      for (const [size, rounding, dots] of [[200, 1, 0], [150, 16, 3]] as const) {
        const plain = await small([text("t", value, { font, size })]);
        const roomy = await small([text("t", value, { font, size, stroke: far })]);
        expect(count(plain.bytes, full), `${font} ${JSON.stringify(value)} at ${size}`).toBeGreaterThan(800);
        expect(differing(roomy.bytes, plain.bytes, rounding), `${font} ${JSON.stringify(value)} at ${size}`).toBeLessThanOrEqual(dots);
      }
    }
  }
  // And some of it does lie outside. Anton's ring is 30 px above the box of its line and its cedilla
  // 20 px below; Instrument Serif's j starts 11 px left of its box and its f ends 5 px right of it.
  const outside = async (value: string, font: string) => {
    const box = textBox({ text: value, font, size: 150 });
    const ink = inkOf(await small([text("t", value, { font, size: 150 })]));
    return {
      left: 450 - box.width / 2 - ink.x0, right: ink.x1 + 1 - (450 + box.width / 2),
      top: 350 - box.height / 2 - ink.y0, bottom: ink.y1 + 1 - (350 + box.height / 2),
    };
  };
  const anton = await outside("ÅÇ", "Anton");
  expect(anton.top).toBeGreaterThan(20);
  expect(anton.bottom).toBeGreaterThan(10);
  expect((await outside("j", "Instrument Serif")).left).toBeGreaterThan(5);
  expect((await outside("f", "Instrument Serif")).right).toBeGreaterThan(2);
  // Inter keeps inside its line but for a ring.
  const inter = await outside("gjpqy", "Inter");
  expect(inter.top).toBeLessThan(0);
  expect(inter.bottom).toBeLessThan(0);
});

test("colour, alpha and opacity", async ({ page }) => {
  const red = await draw(page, [text("t", "H", { size: SIZE, color: RED })]);
  expect(at(red, CX - 60, CY)).toEqual([255, 0, 0, 255]);
  expect(count(red.bytes, (_r, g, b) => g !== 0 || b !== 0)).toBe(0);
  // A colour that is half transparent, and a layer at half opacity, both let half the backdrop through.
  const sheer = await draw(page, [text("t", "H", { size: SIZE, color: rgb(255, 255, 255, 128) })]);
  expect(Math.abs(at(sheer, CX - 60, CY)[0] - 128)).toBeLessThanOrEqual(2);
  const faded = await draw(page, [text("t", "H", { size: SIZE }, { opacity: 0.5 })]);
  expect(Math.abs(at(faded, CX - 60, CY)[0] - 128)).toBeLessThanOrEqual(2);
  // A stroke has its own colour.
  const edged = await draw(page, [text("t", "H", { size: SIZE, stroke: { color: RED, width: 10 } })]);
  expect(at(edged, CX - 60, CY)).toEqual([255, 255, 255, 255]);
  expect(count(edged.bytes, (r, g, b) => r === 255 && g === 0 && b === 0)).toBeGreaterThan(1500);
});

test("a shadow falls where its offset puts it", async ({ page }) => {
  // A hard white shadow of a black H on black: the H itself cannot be seen, its shadow can.
  const plain = inkOf(await draw(page, [text("t", "H", { size: SIZE })]));
  const cast = (x: number, y: number) => draw(page, [text("t", "H", { size: SIZE, color: BLACK }, {}, { effects: [shadowOf(WHITE, 0, x, y)] })]);
  const right = inkOf(await cast(300, 0));
  expect(right.x1 - plain.x1).toBe(300);
  expect(right.y0).toBe(plain.y0);
  expect(right.y1).toBe(plain.y1);
  const down = inkOf(await cast(-120, 400));
  expect(down.y1 - plain.y1).toBe(400);
  expect(down.x0 - plain.x0).toBe(-120);
  // The letters lie over their shadow.
  const over = await draw(page, [text("t", "H", { size: SIZE, color: RED }, {}, { effects: [shadowOf(WHITE, 0, 20, 20)] })]);
  expect(at(over, CX - 60, CY)).toEqual([255, 0, 0, 255]);
  expect(count(over.bytes, isWhite)).toBeGreaterThan(2000);
});

test("a text needs no font in the page that draws it", async ({ page }) => {
  const layer = text("t", "Halo One", { size: 180, font: "Instrument Serif" });
  const before = await draw(page, [layer]);
  await page.evaluate(() => {
    document.fonts.clear();
    window.vsRasterBudget();
  });
  expect(await page.evaluate(() => window.vsFonts().length)).toBe(0);
  const without = await draw(page, [layer]);
  expect(count(without.bytes, full)).toBeGreaterThan(10000);
  expect(differing(without.bytes, before.bytes, 1)).toBe(0);
});

test("texts with the same content share one texture, wherever they are", async ({ page }) => {
  const before = (await rasterStats(page)).rasters;
  const picture = await draw(page, [
    text("a", "Halo", { size: 120 }, { posY: 400 }),
    text("b", "Halo", { size: 120 }, { posY: 960, rotate: 12, opacity: 0.6 }),
    text("c", "Halo", { size: 120 }, { posY: 1500 }, { anchorX: 0, anchorY: 1 }),
  ]);
  expect((await rasterStats(page)).rasters - before).toBe(2);
  expect(count(picture.bytes, full)).toBeGreaterThan(10000);
  // The same frame again rasterizes nothing.
  await draw(page, [text("a", "Halo", { size: 120 }, { posY: 400 })]);
  expect((await rasterStats(page)).rasters - before).toBe(2);
  // A text over a shape, and under one, keeps the order of the recipe.
  const under = await draw(page, [text("t", "H", { size: SIZE }), rect("r", 400, 400, RED)]);
  expect(at(under, CX - 60, CY)).toEqual([255, 0, 0, 255]);
  const above = await draw(page, [rect("r", 400, 400, RED), text("t", "H", { size: SIZE })]);
  expect(at(above, CX - 60, CY)).toEqual([255, 255, 255, 255]);
});

test("hollow letters have nothing where their strokes cross", async ({ page }) => {
  // Inter draws an A from two legs and a bar that lie over each other. Drawn round as one outline, the bar has nothing in it.
  const outline = { color: WHITE, width: 4 };
  const layout = textLayout("AVOWAL", { size: SIZE });
  const picture = await draw(page, [text("t", "AVOWAL", { size: SIZE, color: CLEAR, stroke: outline })]);
  const solid = await draw(page, [text("t", "AVOWAL", { size: SIZE })]);
  const crossbars = layout.letters.filter((letter) => letter.text === "A").map((letter) => {
    const x = Math.round(CX - layout.width / 2 + letter.x + letter.width / 2);
    // Up the middle of the letter from its baseline, the first ink is the bar's.
    const rows: number[] = [];
    for (let y = Math.round(CY - layout.height / 2 + layout.lines[0]!.baseline); rows.length === 0 || at(solid, x, y)[0] === 255; y--) if (at(solid, x, y)[0] === 255) rows.push(y);
    return { x, y0: rows.at(-1)!, y1: rows[0]!, y: Math.round((rows[0]! + rows.at(-1)!) / 2), reach: Math.round(letter.width / 4) };
  });
  expect(crossbars).toHaveLength(2);
  for (const { x, y, y0, y1, reach } of crossbars) {
    expect(y1 - y0).toBeGreaterThan(20);
    // Out past where the legs begin, on both sides.
    for (let dx = -reach; dx <= reach; dx++) expect(at(picture, x + dx, y), `${dx} from the middle`).toEqual([0, 0, 0, 255]);
    // And the bar's own edges are drawn.
    expect(Math.max(at(picture, x, y0)[0], at(picture, x, y0 - 1)[0])).toBeGreaterThan(200);
    expect(Math.max(at(picture, x, y1)[0], at(picture, x, y1 + 1)[0])).toBeGreaterThan(200);
  }
});

/** The timeline of a scene with this in it, compiled with the real fonts: 1080 x 1920 and black behind. */
function piece(...lines: string[]): Timeline {
  const { timeline, diagnostics } = compile({
    file: "t.vs", text: ['project "t" 1080x1920 @30', "", "scene one for 3s:", "  bg #000", ...lines.map((line) => `  ${line}`), ""].join("\n"), sources: {}, fonts,
  });
  if (!timeline) throw new Error(diagnostics.map((d) => `${d.code} ${d.line}: ${d.message}`).join("\n"));
  return timeline;
}
const frameOf = (page: Page, tl: Timeline): Promise<Picture> => renderPicture(page, tl, 0);

test("a line of 200 letters is sharp at its far end", async ({ page }) => {
  // At 160 px it is some fifteen thousand pixels wide: in one texture there would be a texel for every four of them.
  const words = "HILL HILT LILT ".repeat(14).slice(1, 201);
  const tl = piece(`text "${words}":  #t`, "  size 160px", "  anchor 100% 50%", "  pos 1000px 960px");
  expect(tl.layers.filter((layer) => layer.of === "t").length).toBeGreaterThan(5);
  const picture = await frameOf(page, tl);
  const runs = edgesAlong(picture, CY - 20);
  expect(runs.length).toBeGreaterThan(8);
  for (const run of runs) expect(run).toBeLessThanOrEqual(2);
  // And its end is where it was asked to be.
  expect(Math.abs(inkOf(picture).x1 - 1000)).toBeLessThanOrEqual(12);
});

test("a text in pieces looks, at rest, as it does in one layer", async ({ page }) => {
  for (const [font, size, tracking, zoom] of [["Inter", 100, 0, 100], ["Inter", 37.3, -2, 100], ["Inter", 60, -3, 130], ["Anton", 151, -6, 100], ["Instrument Serif", 90, 3.7, 100], ["JetBrains Mono", 28, 0, 100]] as const) {
    const words = (line: string, ...more: string[]) => piece(`text "${line}":  #t`, `  font "${font}"`, `  size ${size}px`, `  tracking ${tracking}px`, "  pos 540.3px 959.6px", `  scale ${zoom}%`, ...more);
    const whole = words("Make AVA fly\\nto Yes.");
    // Marked, and marked with what it has already.
    const cut = words("Make *AVA* fly\\nto *Y*es.", "  em:", "    color #fff");
    expect(whole.layers.filter((layer) => layer.kind === "text")).toHaveLength(1);
    expect(cut.layers.filter((layer) => layer.kind === "text").length).toBeGreaterThanOrEqual(5);
    const [a, b] = [await frameOf(page, cut), await frameOf(page, whole)];
    expect(Math.abs(coverage(a.bytes) / coverage(b.bytes) - 1), `${font} ${size}`).toBeLessThanOrEqual(0.0025);
    // Where the edges of two letters meet in one pixel, two layers cover it a little less than one. Nowhere else is there a difference to see.
    expect(differing(a.bytes, b.bytes, 16), `${font} ${size}`).toBeLessThanOrEqual(300);
    expect(differing(a.bytes, b.bytes, 64), `${font} ${size}`).toBe(0);
  }
});

test("a paint runs over the whole of a text, also when that is in pieces", async ({ page }) => {
  const sweeps: Paint[] = [
    { kind: "linear", values: { angle: 20 }, stops: [{ at: 0, color: RED }, { at: 0.5, color: WHITE }, { at: 1, color: rgb(0, 80, 255) }] },
    { kind: "radial", values: { x: 0.4, y: 0.6, r: 0.7 }, stops: [{ at: 0, color: WHITE }, { at: 1, color: rgb(0, 80, 255) }] },
  ];
  for (const fill of sweeps) {
    const painted = (tl: Timeline): Timeline => ({ ...tl, layers: tl.layers.map((layer) => (layer.kind === "text" ? { ...layer, fill } : layer)) });
    const whole = await frameOf(page, painted(piece('text "Make AVA\\nfly now":  #t', "  size 200px")));
    const cut = await frameOf(page, painted(piece('text "Make *AVA*\\nfly *now*":  #t', "  size 200px", "  em:", "    weight 700")));
    expect(count(whole.bytes, (r, g, b) => r + g + b > 300)).toBeGreaterThan(20000);
    expect(differing(cut.bytes, whole.bytes, 8), fill.kind).toBeLessThanOrEqual(5);
  }
});

test("what is done to the picture of a text is done once, also when that is in pieces", async ({ page }) => {
  // So large that nothing is made up for at the edges of light letters, which there is less of in red. The letters are so
  // close that the shadow of each would fall on the next.
  const words = (line: string, ...more: string[]) => frameOf(page, piece("rect 1080 1920:", "  fill #808080", `text "${line}":  #t`, "  size 200px", "  tracking -8px", ...more));
  const isGround = (picture: Picture, i: number): boolean => [0, 1, 2].every((c) => picture.bytes[i + c] === 128);
  const letters = await words("abcd");
  for (const [name, reach, ...effect] of [
    ["shadow", 20000, "  shadow #000000cc 40px 0px 30px"], ["see-through shadow", 20000, "  shadow #000000cc 40px 0px 30px", "  opacity 50%"],
    ["glow", 20000, "  glow 60px 100% #40ff80"], ["shadow under a screen", 20000, "  shadow #000000 30px 20px 20px", "  blend screen"],
  ] as [string, number, ...string[]][]) {
    const [whole, red] = [await words("abcd", ...effect), await words("ab*cd*", ...effect, "  em:", "    color red")];
    let [outside, worst, darker] = [0, 0, 0];
    for (let i = 0; i < letters.bytes.length; i += 4) {
      if (isGround(letters, i)) {
        if (!isGround(whole, i)) outside++;
        for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(whole.bytes[i + c]! - red.bytes[i + c]!));
      } else if ([0, 4, -4, 4 * W, -4 * W].every((to) => letters.bytes[i + to] === 255)) {
        // White or red, there is as much red light inside the letters: nothing has fallen on them.
        darker = Math.max(darker, Math.abs(whole.bytes[i]! - red.bytes[i]!));
      }
    }
    if (name !== "shadow under a screen") expect(outside, name).toBeGreaterThan(reach);
    expect(worst, `${name}: beside the letters`).toBeLessThanOrEqual(2);
    expect(darker, `${name}: on the letters`).toBeLessThanOrEqual(1);
  }
});

test("a text with an effect is as sharp as one without, in one layer and in pieces", async ({ page }) => {
  // A shadow that is not to be seen: all that it does is that the text goes through a picture of its own.
  for (const [size, at] of [[200, "540px 960px"], [64, "540.3px 959.6px"]] as const) {
    const words = (line: string, ...more: string[]) => frameOf(page, piece(`text "${line}":  #t`, `  size ${size}px`, `  pos ${at}`, ...more));
    const whole = await words("Make AVA fly");
    const pictured = await words("Make AVA fly", "  shadow #00000000 0px 0px 0px");
    const cut = await words("Make *AVA* fly", "  shadow #00000000 0px 0px 0px", "  em:", "    color #fff");
    for (const [name, picture] of [["whole", pictured], ["in pieces", cut]] as const) {
      expect(Math.abs(coverage(picture.bytes) / coverage(whole.bytes) - 1), `${size} px, ${name}`).toBeLessThanOrEqual(0.0025);
      expect(differing(picture.bytes, whole.bytes, 16), `${size} px, ${name}`).toBeLessThanOrEqual(300);
      expect(differing(picture.bytes, whole.bytes, 64), `${size} px, ${name}`).toBe(0);
    }
  }
});

test("small letters are as heavy as a browser draws them, light ones and dark", async ({ page }) => {
  // Light letters on dark lose the light of their edges, and a small letter is all edge: drawn as they are they look too thin.
  for (const [font, weight] of [["Inter", 400], ["Inter", 700], ["Anton", 400], ["Instrument Serif", 400], ["JetBrains Mono", 500]] as const) {
    for (const size of [24, 32, 48]) {
      for (const [name, color, under] of [["light", WHITE, BLACK], ["dark", BLACK, WHITE]] as const) {
        const line = "Halo gravity, 25 texts";
        const ours = await draw(page, [text("t", line, { font, weight, size, color })], {}, under);
        const theirs = await page.evaluate(([words, css, style]) => {
          const ctx = new OffscreenCanvas(1080, 200).getContext("2d")!;
          Object.assign(ctx, { font: css, fillStyle: style, textRendering: "geometricPrecision" });
          ctx.fillText(words, 20, 100);
          return ctx.getImageData(0, 0, 1080, 200).data.reduce((sum, v, i) => (i % 4 === 3 ? sum + v : sum), 0) / 255;
        }, [line, `${weight} ${size}px "${font}"`, name === "light" ? "#fff" : "#000"] as const);
        const ink = name === "light" ? coverage(ours.bytes) : W * H - coverage(ours.bytes);
        expect(Math.abs(ink / theirs - 1), `${name} ${font} ${weight} at ${size}`).toBeLessThanOrEqual(0.05);
      }
    }
  }
});
