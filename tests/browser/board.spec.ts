import { expect, test, type Page } from "@playwright/test";
// Types only from the engine: its code runs in the page, never in the test process.
import type { PieceFacts, Player, Quality } from "@videoscript/engine";
import { boardPanels, frameRecipe, type FrameRecipe, type Layer, type Panel, type RGBA, type SceneInfo, type Timeline, type Track } from "@videoscript/lang";
import { ensureMedia } from "../helpers/project.js";
import {
  backdrop, bounds, boundsIn, camera, count, differing, expectGolden, finish, glowOf, key, openHarness, pngOf, px, rect, renderPicture, rgb, shadowOf, source, sources, text, tlOf, tracksOf, image,
  type GpuInfo, type PackedPicture, type Picture,
} from "./helpers.js";

// The storyboard, from the shader to the sheet: the sketch look of the finish pass, the panels the
// Worker draws (`Player.renderBoard`), and the sheets they are laid out on (`composeSheets`). The
// page that does all of it for a project is tested in packages/media/src/stills.test.ts, and the
// command that opens the page in board.test.ts there.

/** QUALITY_BOARD, spelled out: the engine is not loaded in the test process. packages/engine/src/renderer.test.ts holds the preset to it. */
const BOARD: Quality = { scale: 0.5, blurTaps: 1, grain: false, look: "sketch" };

/** Renders one frame as a storyboard panel. RGBA bytes, top row first. */
const sketch = async (page: Page, tl: Timeline, frame = 0): Promise<Uint8Array> => (await renderPicture(page, tl, frame, {}, BOARD)).bytes;

/** The four fills on paper, darkest first: 0.62 to 0.9 of #f3efe6, in even steps. */
const FILLS = [0.62, 0.62 + 0.28 / 3, 0.62 + 0.56 / 3, 0.9].map((grey) => [243, 239, 230].map((paper) => Math.round(grey * paper)) as [number, number, number]);

/** Which of the four fills a pixel is (0 the darkest), or -1 when it is none: a line, or the edge of one. */
const fillOf = (pixel: ArrayLike<number>): number => FILLS.findIndex((fill) => fill.every((v, i) => Math.abs(pixel[i]! - v) <= 1));

/** Darker than any fill: part of a line. */
const isLine = (r: number, g: number, b: number): boolean => Math.max(r, g, b) < 135;
/** The one colour on a sheet, for whatever says that something moves; the soft pixels on its edges are left out. */
const isMotion = (r: number, g: number, b: number): boolean => r > 170 && g < 90 && b < 60;
/** As dark as a line drawn in full. */
const isFullLine = (r: number, g: number, b: number): boolean => Math.max(r, g, b) < 60;

test.describe("the sketch look", () => {
  test.beforeEach(async ({ page }) => {
    await openHarness(page);
  });

  test("the sketch look is paper, grey fills and dark outlines", async ({ page }) => {
    // The plan's test. Its blue is a middle blue: the blue of #0000ff has a luma of 0.07, which four greys that keep
    // their order from dark to light can only give the darkest of the four, and that is 151 on this paper, not 180.
    const tl = tlOf(200, 200, [backdrop(rgb(74, 144, 226)), rect("card", 100, 100, rgb(220, 30, 30))]);
    const out = await sketch(page, tl);
    expect(out).toHaveLength(100 * 100 * 4);
    // Paper and pencil, and a marker over it: both fills are light, the brighter one lighter, each with a breath of its own colour.
    const sky = px(out, 100, 5, 5);
    const card = px(out, 100, 50, 50);
    expect(Math.min(...sky.slice(0, 3))).toBeGreaterThan(110);
    expect(Math.min(...card.slice(0, 3))).toBeGreaterThan(100);
    expect(sky[2]! - sky[0]!).toBeGreaterThan(25);
    expect(card[0]! - card[2]!).toBeGreaterThan(25);
    // The rect is 50 px wide on this canvas, from 25 to 75: its edge is drawn on all four sides.
    for (const [x, y] of [[25, 50], [74, 50], [50, 25], [50, 74]] as const) expect(Math.max(...px(out, 100, x, y).slice(0, 3)), `(${x}, ${y})`).toBeLessThan(90);
    // The line is there and nowhere else: on the darker side of the edge, which here is the rect's.
    expect(bounds(out, 100, isLine)).toEqual({ x0: 25, y0: 25, x1: 74, y1: 74 });
    expect(count(out, (r, g, b, a) => a !== 255)).toBe(0);
  });

  test("fills are four flat greys, in the order of their brightness", async ({ page }) => {
    // Eleven swatches from black to white, 40 px each.
    const swatches = Array.from({ length: 11 }, (_, i) => rect(`s${i}`, 40, 200, [i / 10, i / 10, i / 10, 1], { posX: 20 + 40 * i, posY: 100 }));
    const out = await sketch(page, tlOf(440, 200, swatches));
    const seen = swatches.map((_, i) => fillOf(px(out, 220, 10 + 20 * i, 50)));
    // 0 to 0.2, 0.3 to 0.4, 0.5 to 0.7, 0.8 to 1: four equal parts of the range.
    expect(seen).toEqual([0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 3]);
  });

  test("a strong colour is a light wash of itself, a weak one is none", async ({ page }) => {
    const swatch = async (color: RGBA): Promise<number[]> => px(await sketch(page, tlOf(200, 200, [backdrop(color)])), 100, 50, 50).slice(0, 3);
    const strong: [string, RGBA][] = [
      ["red", rgb(255, 59, 31)], ["dark red", rgb(150, 20, 20)], ["orange", rgb(255, 140, 0)], ["yellow", rgb(255, 214, 10)], ["green", rgb(40, 190, 80)],
      ["blue", rgb(20, 60, 235)], ["violet", rgb(130, 60, 230)], ["pink", rgb(255, 80, 160)],
    ];
    for (const [name, color] of strong) {
      const got = await swatch(color);
      const spread = Math.max(...got) - Math.min(...got);
      // Its own colour: the channels keep their order. A wash: clearly less of it than there was, and light enough for the pencil's lines to stand on.
      const order = (c: readonly number[]): number[] => [0, 1, 2].sort((a, b) => c[b]! - c[a]!);
      expect(order(got)[0], name).toBe(order(color)[0]);
      expect(order(got)[2], name).toBe(order(color)[2]);
      expect(spread, name).toBeGreaterThan(40);
      expect(spread, name).toBeLessThan(0.75 * 255 * (Math.max(...color.slice(0, 3)) - Math.min(...color.slice(0, 3))));
      expect(Math.max(...got), name).toBeGreaterThan(135);
      // And never the red of an arrow.
      expect(isMotion(got[0]!, got[1]!, got[2]!), name).toBe(false);
    }
    const weak: [string, RGBA, number][] = [
      ["off-white", rgb(244, 241, 234), 3], ["cream", rgb(238, 225, 196), 3], ["slate", rgb(86, 98, 116), 1], ["near-black", rgb(13, 13, 26), 0], ["grey", rgb(128, 128, 128), 2],
    ];
    for (const [name, color, fill] of weak) expect(fillOf(await swatch(color)), name).toBe(fill);
  });

  test("a red dot is red on the board, and nothing beside it is", async ({ page }) => {
    const dot = { ...rect("dot", 0, 0, rgb(232, 52, 28), { posX: 540, posY: 540 }), shape: { kind: "ellipse" as const, w: 120, h: 120 } };
    const out = await sketch(page, tlOf(1080, 1080, [backdrop(rgb(20, 21, 26)), dot]));
    const red = (r: number, g: number, b: number): boolean => r - Math.max(g, b) > 40;
    const box = bounds(out, 540, red)!;
    expect(box.x0).toBeGreaterThanOrEqual(240);
    expect(box.x1).toBeLessThan(300);
    expect(count(out, red)).toBeGreaterThan(0.8 * Math.PI * 30 * 30);
  });

  test("a picture is drawn by its shapes, not by its grain, and its outline stays sharp", async ({ page }) => {
    // A disc cut out of paper: every texel its own grey, in clumps too, and a darker square in its middle.
    let seed = 7;
    const random = (): number => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8) / 0x1000000 - 0.5;
    const clumps = Array.from({ length: 257 * 257 }, random);
    const size = 1024;
    const file = pngOf(size, size, (x, y) => {
      const grey = (Math.abs(x - 512) < 160 && Math.abs(y - 512) < 160 ? 120 : 215) + 50 * random() + 30 * clumps[(y >> 2) * 257 + (x >> 2)]!;
      return [grey, grey, grey - 6, Math.hypot(x - 512, y - 512) < 480 ? 255 : 0].map(Math.round) as [number, number, number, number];
    });
    await page.route("**/gen/grain.png", (route) => route.fulfill({ status: 200, contentType: "image/png", body: file }));
    const draw = async (tracks: Record<string, number> = {}): Promise<Uint8Array> =>
      (await renderPicture(page, tlOf(1080, 1080, [backdrop(rgb(252, 252, 252)), image("cut", "grain", { posX: 540, posY: 540, ...tracks })], sources(source("grain", size, size))), 0, { grain: "/gen/grain.png" }, BOARD)).bytes;
    const lineAt = (out: Uint8Array, x: number, y: number): boolean => isLine(...(px(out, 540, Math.round(x), Math.round(y)).slice(0, 3) as [number, number, number]));

    const out = await draw();
    // At half size: the disc has a radius of 240 around (270, 270), and the square reaches 80 each way.
    let grain = 0;
    let area = 0;
    for (let y = 0; y < 540; y++) for (let x = 0; x < 540; x++) {
      const [dx, dy] = [Math.abs(x + 0.5 - 270), Math.abs(y + 0.5 - 270)];
      if (Math.hypot(dx, dy) > 230 || Math.abs(Math.max(dx, dy) - 80) < 10) continue;
      area++;
      if (lineAt(out, x, y)) grain++;
    }
    expect(grain / area).toBeLessThan(0.002);
    /** Whether there is a line within `reach` pixels of a point, looking along a direction. */
    const near = (x: number, y: number, ux: number, uy: number, reach: number): boolean => Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach).some((d) => lineAt(out, x + d * ux, y + d * uy));
    let square = 0;
    for (let i = -70; i < 70; i++) for (const [x, y, ux, uy] of [[270 + i, 190, 0, 1], [270 + i, 350, 0, 1], [190, 270 + i, 1, 0], [350, 270 + i, 1, 0]] as const) if (near(x, y, ux, uy, 4)) square++;
    expect(square / 560).toBeGreaterThan(0.95);
    // The outline is where the alpha ends, all the way round.
    let round = 0;
    for (let i = 0; i < 360; i++) {
      const [ux, uy] = [Math.cos((i * Math.PI) / 180), Math.sin((i * Math.PI) / 180)];
      if (near(269.5 + 239 * ux, 269.5 + 239 * uy, ux, uy, 2)) round++;
    }
    expect(round).toBe(360);

    // The same picture as a floor, that reaches from under the camera to far away.
    const floor = await draw({ w: 2400, h: 2400, tiltX: 80, posY: 800 });
    expect(count(floor, isLine) / (540 * 540)).toBeLessThan(0.02);
  });

  test("grain, flash and the rgb split do not show; the grade does", async ({ page }) => {
    const layers = [backdrop(rgb(74, 144, 226)), rect("card", 100, 100, rgb(220, 30, 30))];
    const plain = await sketch(page, tlOf(200, 200, layers));
    const noisy = await sketch(page, tlOf(200, 200, layers, finish({ grain: 0.5, flash: 1, rgbsplit: 20 })));
    expect(differing(plain, noisy)).toBe(0);
    // A scene that has faded to black is drawn dark: the panel must not promise a picture that is not there.
    const faded = await sketch(page, tlOf(200, 200, layers, finish({ exposure: -8 })));
    expect(count(faded, (r, g, b) => fillOf([r, g, b]) === 0)).toBe(100 * 100);
  });

  /** A card in the middle of a backdrop, as the board draws it, and how much of its outline is there. */
  async function outlined(page: Page, back: RGBA, card: RGBA): Promise<{ out: Uint8Array; drawn: number }> {
    const out = await sketch(page, tlOf(200, 200, [backdrop(back), rect("card", 100, 100, card)]));
    // The card is 50 px wide here, from 25 to 74. A line is on the darker side of an edge, so it is the last pixel of
    // the card or the first outside it. Looked for along the middle of each side.
    const dark = (x: number, y: number): boolean => Math.max(...px(out, 100, x, y).slice(0, 3)) < 100;
    let found = 0;
    for (let i = 35; i < 65; i++) for (const [inside, outside] of [[25, 24], [74, 75]] as const) {
      if (dark(inside, i) || dark(outside, i)) found++;
      if (dark(i, inside) || dark(i, outside)) found++;
    }
    return { out, drawn: found / 120 };
  }

  test("white on white and black on black still show their edges", async ({ page }) => {
    const cases: [string, RGBA, RGBA][] = [
      ["a white card on off-white", rgb(244, 241, 234), rgb(255, 255, 255)],
      ["an off-white card on white", rgb(255, 255, 255), rgb(246, 246, 246)],
      ["a near-black card on black", rgb(13, 13, 14), rgb(26, 26, 28)],
      ["black on near-black", rgb(16, 16, 18), rgb(6, 6, 7)],
    ];
    for (const [name, back, card] of cases) {
      const { out, drawn } = await outlined(page, back, card);
      expect(drawn, name).toBe(1);
      // And the fill is flat on both sides of the line.
      expect(fillOf(px(out, 100, 50, 50)), name).toBeGreaterThanOrEqual(0);
      expect(fillOf(px(out, 100, 50, 50)), name).toBe(fillOf(px(out, 100, 5, 5)));
    }
  });

  test("two colours of the same luma still have a line between them", async ({ page }) => {
    // Both have a luma of 0.48: on luma alone this card would not be on the board at all.
    const { drawn } = await outlined(page, rgb(123, 123, 123), rgb(255, 91, 46));
    expect(drawn).toBe(1);
  });

  test("what is smooth gets no lines: a gradient, a soft shadow, a vignette, the frame's own border", async ({ page }) => {
    const gradient = backdrop([1, 1, 1, 1], "bg", { fill: { kind: "linear", stops: [{ at: 0, color: rgb(255, 255, 255) }, { at: 1, color: rgb(143, 168, 255) }], values: { angle: 90 } } });
    const dark = backdrop([1, 1, 1, 1], "bg", { fill: { kind: "linear", stops: [{ at: 0, color: rgb(8, 8, 10) }, { at: 1, color: rgb(40, 40, 48) }], values: { angle: 0 } } });
    const card = rect("card", 600, 600, rgb(255, 255, 255), {}, { effects: [shadowOf([0, 0, 0, 0.35], 60, 0, 24)] });
    // At both reaches of the line: a panel 540 px wide, and one 960.
    for (const [w, h] of [[1080, 1920], [1920, 1080]] as const) {
      for (const [name, back] of [["light", gradient], ["dark", dark]] as const) {
        expect(count(await sketch(page, tlOf(w, h, [back])), isLine), `${name}, ${w}x${h}`).toBe(0);
      }
      expect(count(await sketch(page, tlOf(w, h, [backdrop(rgb(200, 200, 200))], finish({ vignette: 0.6 }))), isLine), `vignette, ${w}x${h}`).toBe(0);
      // A card with a soft shadow: its outline, a line's width outside its edge, and none around the shadow.
      const out = await sketch(page, tlOf(w, h, [backdrop(rgb(244, 241, 234)), card]));
      const box = bounds(out, w / 2, isLine)!;
      const reach = w === 1080 ? 2 : 4;
      const edge = { x0: w / 4 - 150, y0: h / 4 - 150, x1: w / 4 + 149, y1: h / 4 + 149 };
      expect(box, `shadow, ${w}x${h}`).toEqual({ x0: edge.x0 - reach, y0: edge.y0 - reach, x1: edge.x1 + reach, y1: edge.y1 + reach });
    }
  });

  test("a soft shadow leaves no dots round a card, nor does a glow", async ({ page }) => {
    for (const [name, effects] of [["shadow", shadowOf([0, 0, 0, 0.35], 40, 0, 16)], ["wide shadow", shadowOf([0, 0, 0, 0.5], 120, 0, 30)], ["glow", glowOf(100)]] as const) {
      const out = await sketch(page, tlOf(1080, 1080, [backdrop(rgb(150, 148, 140)), rect("card", 400, 400, rgb(255, 255, 255), {}, { effects: [effects] })]));
      // From three widths of a line outside the card there are only fills.
      let marks = 0;
      for (let y = 0; y < 540; y++) for (let x = 0; x < 540; x++) if (Math.max(Math.abs(x - 269.5), Math.abs(y - 269.5)) > 106 && fillOf(px(out, 540, x, y)) < 0) marks++;
      expect(marks, name).toBe(0);
    }
  });

  test("shows what is blurred or out of focus as it is without that", async ({ page }) => {
    const word = (blur: number): Timeline => tlOf(1080, 540, [backdrop(rgb(240, 238, 232)), text("t", "Soft", { size: 300, color: rgb(24, 24, 32) }, { blur })]);
    const plain = await sketch(page, word(0));
    expect(count(plain, isLine)).toBeGreaterThan(1000);
    expect(await sketch(page, word(60))).toEqual(plain);
    const floor = (dof: number): Timeline => tlOf(1080, 1080, [backdrop(rgb(240, 238, 232)), rect("near", 300, 300, rgb(200, 40, 30), { posX: 300, posZ: -300 }), rect("far", 300, 300, rgb(24, 24, 32), { posX: 900, posZ: 900 })],
      { camera: { lens: 50, tracks: tracksOf({ dof }), focus: [{ of: null, weight: key(1) }] } });
    expect(await sketch(page, floor(80))).toEqual(await sketch(page, floor(0)));
  });

  test("the line keeps its weight on a sheet, whatever the size of the frame", async ({ page }) => {
    // A panel is 320 px wide on a sheet, however wide it was drawn: a line drawn twice as wide a frame has to be twice as thick.
    const width = async (w: number, h: number): Promise<number> => {
      const out = await sketch(page, tlOf(w, h, [backdrop(rgb(244, 241, 234)), rect("card", w / 2, h / 2, rgb(30, 30, 30))]));
      const row = Math.round(h / 4) * (w / 2);
      let dark = 0;
      for (let x = 0; x < w / 4; x++) if (isFullLine(out[(row + x) * 4]!, out[(row + x) * 4 + 1]!, out[(row + x) * 4 + 2]!)) dark++;
      return (dark / (w / 2)) * 320;
    };
    for (const [w, h] of [[1080, 1920], [1920, 1080], [3840, 2160]] as const) {
      const on = await width(w, h);
      expect(on, `${w}x${h}`).toBeGreaterThanOrEqual(1);
      expect(on, `${w}x${h}`).toBeLessThanOrEqual(2);
    }
  });

  test("small text stays legible: dark letters are not thickened, light ones stay light", async ({ page }) => {
    // 2.4% of the frame's height, regular weight: strokes of two or three pixels on a panel.
    const line = text("line", "wireless, light, all day", { size: 46, weight: 400, color: rgb(13, 13, 14) });
    const tl = tlOf(1080, 1920, [backdrop(rgb(244, 241, 234)), line]);
    const plain = (await renderPicture(page, tl, 0, {}, { ...BOARD, look: "normal" })).bytes;
    const drawn = await sketch(page, tl);
    // Leaving out the soft pixels on the edges of the letters: what is letter is line, and what is not is not.
    let ink = 0;
    let drawnInk = 0;
    let smudged = 0;
    for (let i = 0; i < plain.length; i += 4) {
      const line = isLine(drawn[i]!, drawn[i + 1]!, drawn[i + 2]!);
      if (plain[i]! < 90) {
        ink++;
        if (line) drawnInk++;
      } else if (plain[i]! > 200 && line) smudged++;
    }
    expect(ink).toBeGreaterThan(500);
    expect(drawnInk / ink).toBeGreaterThan(0.97);
    expect(smudged / ink).toBeLessThan(0.01);

    const light = tlOf(1080, 1920, [backdrop(rgb(255, 91, 46)), text("line", "wireless", { size: 60, weight: 700 })]);
    const over = (await renderPicture(page, light, 0, {}, { ...BOARD, look: "normal" })).bytes;
    const outlinedText = await sketch(page, light);
    let letters = 0;
    let kept = 0;
    for (let i = 0; i < over.length; i += 4) {
      if (over[i + 1]! < 250) continue;
      letters++;
      // Lighter than the third fill: the lightest one, but for a trace of the line beside it.
      if (outlinedText[i]! > FILLS[2]![0]) kept++;
    }
    expect(letters).toBeGreaterThan(500);
    expect(kept / letters).toBeGreaterThan(0.95);
  });

  test("an empty frame, a layer that fills it and a camera that sees nothing draw flat paper", async ({ page }) => {
    const flat = async (layers: Layer[], extra: Partial<Timeline> = {}): Promise<number> => {
      const out = await sketch(page, tlOf(200, 200, layers, extra));
      const first = fillOf(out.slice(0, 3));
      expect(count(out, (r, g, b) => fillOf([r, g, b]) !== first)).toBe(0);
      return first;
    };
    expect(await flat([])).toBe(0);
    expect(await flat([rect("all", 400, 400, rgb(255, 255, 255))])).toBe(3);
    expect(await flat([backdrop(rgb(255, 255, 255)), rect("card", 50, 50, rgb(0, 0, 0))], camera({ zoom: 0 }))).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// The panels: Player.renderBoard and the Worker behind it
// ---------------------------------------------------------------------------

/** Where the panels of a sheet are, as `composeSheets` says. */
interface Rect {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

declare global {
  interface Window {
    vsMount(options?: { fontsBase?: string; workerUrl?: string }): void;
    vsPlayer: Player;
    vsCanvas(): { width: number; height: number };
    vsSnapshot(): PackedPicture;
    vsReference(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<PackedPicture>;
    vsBoard(panels: Panel[]): Promise<PackedPicture[]>;
    vsSheets(panels: Panel[], piece: PieceFacts, fill?: string): Promise<(PackedPicture & { rects: Rect[] })[]>;
  }
}

const unpack = (packed: PackedPicture): Picture => ({ width: packed.width, height: packed.height, bytes: Buffer.from(packed.rgba, "base64") });

/** A linear move from `a` at frame `f0` to `b` at frame `f1`. */
const ramp = (a: number, b: number, f0: number, f1: number): Track => ({ keys: [{ f: f0, v: a }, { f: f1, v: b, ease: { kind: "bezier", p: [0, 0, 1, 1] } }] });
const scene = (name: string, start: number, end: number, over: Partial<SceneInfo> = {}): SceneInfo => ({ name, start, end, intent: null, notes: [], origin: [0, 0, 0], camera: {}, finish: {}, colors: {}, effects: [], transition: null, ...over });
const during = (start: number, end: number): Partial<Layer> => ({ start, end });

/**
 * The timeline of the plan (packages/lang/src/board.test.ts), with a backdrop: 30 fps, 1080x1920, three scenes of 60
 * frames. `a` holds a card and the text "Halo", `b` moves a rect, `c` holds a disc while the camera zooms in. Seven panels.
 */
const three = (): Timeline => tlOf(1080, 1920, [
  backdrop(rgb(244, 241, 234), "bg", { end: 180 }),
  rect("card", 640, 820, rgb(255, 255, 255), { posX: 540, posY: 960 }, during(0, 60)),
  text("title", "Halo", { size: 220, color: rgb(13, 13, 14) }, { posX: 540, posY: 960 }, during(0, 60)),
  rect("mover", 260, 260, rgb(255, 91, 46), { posX: ramp(200, 800, 60, 120), posY: 960 }, during(60, 120)),
  { ...rect("disc", 0, 0, rgb(30, 30, 34), { posX: 540, posY: 960 }, during(120, 180)), shape: { kind: "ellipse", w: 420, h: 420 } },
], {
  duration: 180,
  scenes: [scene("a", 0, 60, { intent: "a still card", notes: ["nothing moves yet"] }), scene("b", 60, 120), scene("c", 120, 180)],
  camera: { lens: 50, tracks: { zoom: ramp(1, 1.5, 120, 180) } },
});

/** A panel of a frame, for what only looks at the frame. */
const panelAt = (frame: number, index = 0): Panel => ({
  scene: "s", index, frame, time: `${(frame / 30).toFixed(2)}s`, label: "pose", transition: null, caption: { title: "s", time: "0.00s – 1.00s", intent: null, notes: [], texts: [] },
  camera: [], changes: [], arrows: [], turns: [], also: { names: [], more: 0 },
});

test.describe("renderBoard", () => {
  test.beforeEach(async ({ page }) => {
    await openHarness(page, "/board.html");
  });

  /** Mounts a Player, shows it a timeline and waits until it has drawn a frame of it. */
  async function show(page: Page, tl: Timeline, frame = 0): Promise<GpuInfo> {
    const info = await page.evaluate(() => {
      window.vsMount();
      return window.vsPlayer.ready();
    });
    await page.evaluate(([t, f]) => new Promise<void>((resolve) => {
      const off = window.vsPlayer.on("frame", (data) => {
        if ((data as { frame: number }).frame !== f) return;
        off();
        resolve();
      });
      window.vsPlayer.seek(f);
      window.vsPlayer.setTimeline(t);
    }), [tl, frame] as const);
    return info;
  }

  const board = async (page: Page, panels: Panel[]): Promise<Picture[]> => (await page.evaluate((p) => window.vsBoard(p), panels)).map(unpack);
  /** A frame in the sketch look, as the page's own renderer draws it. */
  const reference = async (page: Page, tl: Timeline, frame: number): Promise<Picture> =>
    unpack(await page.evaluate(([r, q]) => window.vsReference(r, q), [frameRecipe(tl, frame), BOARD] as const));

  /**
   * The same picture, but for a few pixels. A page and a Worker can rasterize a letter or a scaled image a level or
   * two apart (tests/browser/player.spec.ts says why), and the sketch turns a level into a line or none where a pixel
   * is on the boundary. `share` is how many pixels may differ: a scaled image with a fine pattern has many such.
   */
  function expectSame(got: Picture, wanted: Picture, what: string, share = 0.001): void {
    expect([got.width, got.height], what).toEqual([wanted.width, wanted.height]);
    expect(differing(got.bytes, wanted.bytes, 3) / (got.width * got.height), what).toBeLessThan(share);
  }

  /** What became of a board, as a word: "3 bitmaps", or the error's name and message. */
  const outcome = `(promise) => promise.then((b) => b.length + " bitmaps " + b.every((x) => x.width > 0), (e) => e.name + ": " + e.message)`;

  test("gives one bitmap for each panel, in order, each the engine's own sketch of that frame", async ({ page }) => {
    const tl = three();
    await show(page, tl);
    const panels = boardPanels(tl);
    expect(panels.map((p) => p.frame)).toEqual([36, 60, 96, 119, 120, 156, 179]);
    const drawn = await board(page, panels);
    expect(drawn).toHaveLength(7);
    for (const [i, panel] of panels.entries()) expectSame(drawn[i]!, await reference(page, tl, panel.frame), `panel ${i}, frame ${panel.frame}`);
    expect([drawn[0]!.width, drawn[0]!.height]).toEqual([540, 960]);
    // In the order given, not in the order of time: the place in the list is what counts.
    const [last, first] = await board(page, [panels[6]!, panels[0]!]);
    expectSame(last!, drawn[6]!, "the last panel first");
    expectSame(first!, drawn[0]!, "the first panel last");
  });

  test("leaves the preview as it is: the same picture at its own quality, before, during and after", async ({ page }) => {
    const tl = three();
    await show(page, tl, 45);
    const seen = await page.evaluate(async (panels) => {
      const shot = () => {
        const { width, height, rgba } = window.vsSnapshot();
        return `${width}x${height} ${rgba.length} ${rgba.slice(1_000_000, 1_000_400)}`;
      };
      await new Promise((resolve) => setTimeout(resolve, 200));
      const before = shot();
      const frames: unknown[] = [];
      window.vsPlayer.on("frame", (data) => frames.push(data));
      let done = false;
      const board = window.vsPlayer.renderBoard(panels).finally(() => (done = true));
      const during = new Set<string>();
      while (!done) {
        const { width, height } = window.vsCanvas();
        during.add(`${width}x${height}`);
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      const count = (await board).length;
      await new Promise((resolve) => setTimeout(resolve, 200));
      return { before, after: shot(), during: [...during], frames, count };
    }, boardPanels(tl));
    expect(seen.count).toBe(7);
    expect(seen.before).toMatch(/^1080x1920 /);
    expect(seen.after).toBe(seen.before);
    expect(seen.during).toEqual(["1080x1920"]);
    expect(seen.frames).toEqual([]); // nothing was drawn on it at all
  });

  test("a seek during a board is drawn while the board goes on", async ({ page }) => {
    const tl = three();
    await show(page, tl);
    // Sixty panels, so that there is something to be in the middle of.
    const many = Array.from({ length: 60 }, (_, i) => panelAt(i * 3, i));
    const seen = await page.evaluate(async (panels) => {
      const order: string[] = [];
      window.vsPlayer.on("frame", (data) => order.push(`frame ${(data as { frame: number }).frame}`));
      let arrived = 0;
      window.vsPlayer.worker.addEventListener("message", (event) => {
        if (event.data.t === "picture" && ++arrived === 5) window.vsPlayer.seek(150);
      });
      const bitmaps = await window.vsPlayer.renderBoard(panels);
      order.push(`board of ${bitmaps.length}`);
      return order;
    }, many);
    expect(seen).toEqual(["frame 150", "board of 60"]);
    // And what it drew is the preview's: that frame, whole and at final quality.
    await expect.poll(async () => {
      const [shot, wanted] = await Promise.all([
        page.evaluate(() => window.vsSnapshot()),
        page.evaluate((r) => window.vsReference(r), frameRecipe(tl, 150)),
      ]);
      return shot.width === wanted.width && differing(unpack(shot).bytes, unpack(wanted).bytes, 2) < 10_000;
    }).toBe(true);
  });

  test("playback goes on during a board, and the board is finished during playback", async ({ page }) => {
    const tl = three();
    await show(page, tl);
    const seen = await page.evaluate(async (panels) => {
      let frames = 0;
      window.vsPlayer.play();
      window.vsPlayer.on("frame", () => frames++);
      const bitmaps = await window.vsPlayer.renderBoard(panels);
      return { count: bitmaps.length, frames, playing: window.vsPlayer.playing };
    }, Array.from({ length: 40 }, (_, i) => panelAt(i * 4, i)));
    expect(seen.count).toBe(40);
    expect(seen.playing).toBe(true);
    expect(seen.frames).toBeGreaterThan(0);
  });

  test("a second board before the first is done: the first is told, the second is drawn", async ({ page }) => {
    const tl = three();
    await show(page, tl);
    const seen = await page.evaluate(async ([panels, settle]) => {
      const became = eval(settle) as (promise: Promise<ImageBitmap[]>) => Promise<string>;
      const first = became(window.vsPlayer.renderBoard(panels));
      const second = became(window.vsPlayer.renderBoard(panels.slice(0, 2)));
      // One in the middle of its work, too.
      await second;
      const third = became(window.vsPlayer.renderBoard(panels));
      await new Promise((resolve) => setTimeout(resolve, 30));
      const fourth = became(window.vsPlayer.renderBoard(panels.slice(3)));
      return Promise.all([first, second, third, fourth]);
    }, [boardPanels(tl), outcome] as const);
    expect(seen[0]).toMatch(/^AbortError: /);
    expect(seen[1]).toBe("2 bitmaps true");
    expect(seen[2]).toMatch(/^(AbortError: |7 bitmaps true$)/); // a fast machine may have been done
    expect(seen[3]).toBe("4 bitmaps true");
    // The bitmaps of the last one are its own, not those left over from the one before.
    const drawn = await page.evaluate(async (panels) => {
      window.vsPlayer.renderBoard(panels).catch(() => undefined);
      return window.vsBoard([panels[6]!]);
    }, boardPanels(tl));
    expectSame(unpack(drawn[0]!), await reference(page, tl, 179), "the panel of the second board");
  });

  test("the bitmaps of a board that was called off are closed", async ({ page }) => {
    const tl = three();
    await show(page, tl);
    const seen = await page.evaluate(async (panels) => {
      const close = ImageBitmap.prototype.close;
      let closed = 0;
      let came = 0;
      ImageBitmap.prototype.close = function (this: ImageBitmap) {
        closed++;
        close.call(this);
      };
      window.vsPlayer.worker.addEventListener("message", (event) => {
        // Called off with some panels here and more on their way.
        if (event.data.t === "picture" && ++came === 3) window.vsPlayer.renderBoard([]).catch(() => undefined);
      });
      const said = await window.vsPlayer.renderBoard([...panels, ...panels, ...panels]).then(() => "drawn", (error: Error) => error.name);
      // The Worker stops too: long after, no more has come.
      await new Promise((resolve) => setTimeout(resolve, 500));
      ImageBitmap.prototype.close = close;
      return { said, closed, came };
    }, boardPanels(tl));
    expect(seen.said).toBe("AbortError");
    expect(seen.closed).toBe(seen.came);
    expect(seen.came).toBeLessThan(10);
  });

  test("a new timeline during a board ends it, and the next board is of the new one", async ({ page }) => {
    const tl = three();
    await show(page, tl);
    const next = { ...tl, layers: tl.layers.map((l) => (l.id === "card" ? { ...l, fill: { kind: "solid" as const, color: rgb(20, 20, 20) } } : l)) };
    const seen = await page.evaluate(async ([panels, settle, timeline]) => {
      const became = eval(settle) as (promise: Promise<ImageBitmap[]>) => Promise<string>;
      const first = became(window.vsPlayer.renderBoard(panels));
      window.vsPlayer.setTimeline(timeline);
      return { first: await first, second: await window.vsBoard(panels.slice(0, 1)) };
    }, [boardPanels(tl), outcome, next] as const);
    expect(seen.first).toMatch(/^AbortError: .*timeline/);
    expectSame(unpack(seen.second[0]!), await reference(page, next, 36), "the first panel of the new timeline");
  });

  test("dispose during a board ends it, and a disposed player says so", async ({ page }) => {
    const tl = three();
    await show(page, tl);
    const seen = await page.evaluate(async ([panels, settle]) => {
      const became = eval(settle) as (promise: Promise<ImageBitmap[]>) => Promise<string>;
      const first = became(window.vsPlayer.renderBoard(panels));
      window.vsPlayer.dispose();
      return [await first, await became(window.vsPlayer.renderBoard(panels))];
    }, [boardPanels(tl), outcome] as const);
    for (const said of seen) expect(said).toMatch(/^AbortError: .*disposed/);
  });

  test("no panels is no work, and no timeline is an error, not a wait", async ({ page }) => {
    const seen = await page.evaluate(async (settle) => {
      const became = eval(settle) as (promise: Promise<ImageBitmap[]>) => Promise<string>;
      window.vsMount();
      return { none: await window.vsPlayer.renderBoard([]), early: await became(window.vsPlayer.renderBoard([{ frame: 0 } as never])) };
    }, outcome);
    expect(seen.none).toEqual([]);
    expect(seen.early).toMatch(/^Error: .*timeline/);
    // An empty board also ends the one before it.
    const tl = three();
    await show(page, tl);
    const ended = await page.evaluate(async ([panels, settle]) => {
      const became = eval(settle) as (promise: Promise<ImageBitmap[]>) => Promise<string>;
      const first = became(window.vsPlayer.renderBoard(panels));
      return [await window.vsPlayer.renderBoard([]), await first];
    }, [boardPanels(tl), outcome] as const);
    expect(ended[0]).toEqual([]);
    expect(ended[1]).toMatch(/^AbortError: /);
  });

  test("a board asked for before the player is ready is drawn once it is", async ({ page }) => {
    const tl = three();
    const drawn = await page.evaluate(async ([t, panels]) => {
      window.vsMount();
      window.vsPlayer.setTimeline(t);
      return window.vsBoard(panels);
    }, [tl, boardPanels(tl).slice(0, 2)] as const);
    expect(drawn).toHaveLength(2);
    expectSame(unpack(drawn[0]!), await reference(page, tl, 36), "the first panel");
  });

  test("a panel whose frame is outside the timeline is the nearest one inside; an empty timeline is an empty picture", async ({ page }) => {
    const tl = three();
    await show(page, tl);
    const drawn = await board(page, [-5, 1e9, 60.5].map((frame, i) => panelAt(frame, i)));
    for (const [i, frame] of [0, 179, 60].entries()) expectSame(drawn[i]!, await reference(page, tl, frame), `asked for ${[-5, 1e9, 60.5][i]}`);

    const empty = tlOf(200, 100, [], { duration: 0 });
    await page.evaluate((t) => window.vsPlayer.setTimeline(t), empty);
    const [nothing] = await board(page, [panelAt(0)]);
    expect([nothing!.width, nothing!.height]).toEqual([100, 50]);
    expect(count(nothing!.bytes, (r, g, b) => fillOf([r, g, b]) !== 0)).toBe(0);
  });

  test("a timeline nothing can be drawn of fails the board, and the player goes on", async ({ page }) => {
    const tl = three();
    await show(page, tl);
    const said = await page.evaluate(async ([t, panels, settle]) => {
      const became = eval(settle) as (promise: Promise<ImageBitmap[]>) => Promise<string>;
      window.vsPlayer.setTimeline({ ...t, layers: null as never });
      return became(window.vsPlayer.renderBoard(panels));
    }, [tl, boardPanels(tl), outcome] as const);
    expect(said).toMatch(/^Error: \w/);
    await page.evaluate((t) => window.vsPlayer.setTimeline(t), tl);
    expect(await board(page, boardPanels(tl).slice(0, 1))).toHaveLength(1);
  });

  test("a Worker that cannot draw, or cannot be started, fails the board", async ({ page }) => {
    const tl = three();
    const said = await page.evaluate(async ([t, settle]) => {
      const became = eval(settle) as (promise: Promise<ImageBitmap[]>) => Promise<string>;
      const results: string[] = [];
      for (const options of [{ fontsBase: "/no-such-fonts/" }, { workerUrl: "/no-such-worker.js" }]) {
        window.vsMount(options);
        window.vsPlayer.setTimeline(t);
        // Once while it is starting, and once when it has failed.
        results.push(await became(window.vsPlayer.renderBoard([{ frame: 0 } as never])));
        await window.vsPlayer.ready().catch(() => undefined);
        results.push(await became(window.vsPlayer.renderBoard([{ frame: 0 } as never])));
      }
      return results;
    }, [tl, outcome] as const);
    expect(said).toHaveLength(4);
    for (const line of said) expect(line).toMatch(/^Error: \w/);
    expect(said[0]).toMatch(/font/);
  });

  test("images are waited for; a missing one is a crossed box", async ({ page, baseURL }) => {
    ensureMedia();
    // An ID of this test's own: no other test names it.
    const id = "00000000000000b1";
    expect((await fetch(`${baseURL}/media/source/${id}`, { method: "PUT", body: "still.png" })).status).toBe(204);
    const missing = "missing:badge";
    const tl = tlOf(1080, 1080, [
      backdrop(rgb(244, 241, 234)),
      image("still", id, { posX: 540, posY: 300, w: 800, h: 450 }),
      image("badge", missing, { posX: 540, posY: 800, w: 400, h: 300 }),
    ], sources(source(id, 1280, 720), source(missing, 0, 0)));
    const drawn = await page.evaluate(async ([t, panel]) => {
      window.vsMount();
      window.vsPlayer.setTimeline(t);
      return window.vsBoard([panel]);
    }, [tl, panelAt(0)] as const);
    expectSame(unpack(drawn[0]!), await reference(page, tl, 0), "the panel with images", 0.02);
    // Lines inside the picture and inside the crossed box.
    const { bytes, width } = unpack(drawn[0]!);
    const linesIn = (x0: number, y0: number, x1: number, y1: number): number => {
      let n = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (isLine(...(px(bytes, width, x, y).slice(0, 3) as [number, number, number]))) n++;
      return n;
    };
    expect(linesIn(100, 60, 440, 240)).toBeGreaterThan(500);
    expect(linesIn(180, 335, 360, 465)).toBeGreaterThan(200);
  });
});

// ---------------------------------------------------------------------------
// The sheets: composeSheets
// ---------------------------------------------------------------------------

/** The paper of a sheet, #f3efe6. */
const isPaper = (pixel: ArrayLike<number>): boolean => pixel[0] === 243 && pixel[1] === 239 && pixel[2] === 230;
test.describe("sheets", () => {
  test.beforeEach(async ({ page }) => {
    await openHarness(page, "/board.html");
  });

  interface SheetPicture extends Picture {
    rects: Rect[];
  }

  const pieceOf = (width: number, height: number): PieceFacts => ({ name: "piece", width, height, fps: 30, duration: 300 });
  const PORTRAIT = pieceOf(1080, 1920);
  const LANDSCAPE = pieceOf(1920, 1080);
  const SQUARE = pieceOf(1080, 1080);

  /** Sheets of panels whose pictures are flat grey: for what is around the pictures. */
  const flatSheets = async (page: Page, panels: Panel[], piece: PieceFacts): Promise<SheetPicture[]> =>
    (await page.evaluate(([p, f]) => window.vsSheets(p, f, "#c4c1ba"), [panels, piece] as const)).map((sheet) => ({ ...unpack(sheet), rects: sheet.rects }));

  const panel = (index: number, over: Partial<Panel> = {}, caption: Partial<Panel["caption"]> = {}): Panel => {
    const base = panelAt(index * 10, index);
    return { ...base, ...over, caption: { ...base.caption, title: `scene ${index}`, ...caption } };
  };
  /** Panels of one long scene. */
  const panels = (n: number): Panel[] => Array.from({ length: n }, (_, i) => panel(i));
  /** Panels of scenes with so many panels each. */
  const scenes = (...counts: number[]): Panel[] => counts.flatMap((n, s) => Array.from({ length: n }, () => s)).map((s, i) => panel(i, { scene: `scene ${s}` }, { title: `scene ${s}`, intent: "what it is for" }));

  /** The rects row by row: how many are in each. */
  function rows(sheet: SheetPicture): number[] {
    const tops = [...new Set(sheet.rects.map((r) => r.y))];
    return tops.map((y) => sheet.rects.filter((r) => r.y === y).length);
  }

  /** The rule over the scene of a panel: its row, and how far it goes to the right from the panel's left edge. On a sheet that is drawn smaller it may lie between two rows, and is not quite as dark. */
  function ruleOver({ bytes, width }: SheetPicture, r: Rect): { y: number; length: number } {
    for (let y = r.y - 30; y >= 0; y--) {
      let x = r.x;
      while (x < width && px(bytes, width, x, y)[0]! < 140) x++;
      if (x > r.x + 200) return { y: y - 1, length: x - r.x };
    }
    throw new Error(`no rule over panel ${r.index}`);
  }

  test("sheets: four columns for portrait, three for landscape, twelve panels at most, and never taller than 2000 px", async ({ page }) => {
    const cases: [string, PieceFacts, number, number[][]][] = [
      ["no panels", PORTRAIT, 0, []],
      ["one", PORTRAIT, 1, [[1]]],
      ["seven portrait", PORTRAIT, 7, [[4, 3]]],
      ["eight portrait", PORTRAIT, 8, [[4, 4]]],
      ["nine portrait", PORTRAIT, 9, [[4, 4], [1]]],
      ["thirty portrait", PORTRAIT, 30, [[4, 4], [4, 4], [4, 4], [4, 2]]],
      ["five landscape", LANDSCAPE, 5, [[3, 2]]],
      ["thirteen landscape", LANDSCAPE, 13, [[3, 3, 3, 3], [1]]],
      ["ten square", SQUARE, 10, [[3, 3, 3], [1]]],
    ];
    for (const [name, frame, n, layout] of cases) {
      const sheets = await flatSheets(page, panels(n), frame);
      expect(sheets.map(rows), name).toEqual(layout);
      // Every panel once, in order, 320 px wide in the shape of the frame, inside its sheet and clear of the others.
      expect(sheets.flatMap((sheet) => sheet.rects.map((r) => r.index)), name).toEqual(Array.from({ length: n }, (_, i) => i));
      for (const sheet of sheets) {
        expect(sheet.height, name).toBeLessThanOrEqual(2000);
        for (const [i, r] of sheet.rects.entries()) {
          expect([r.w, r.h], name).toEqual([320, Math.round((320 * frame.height) / frame.width)]);
          expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= sheet.width && r.y + r.h <= sheet.height, name).toBe(true);
          for (const other of sheet.rects.slice(i + 1)) expect(r.x + r.w <= other.x || other.x + other.w <= r.x || r.y + r.h <= other.y || other.y + other.h <= r.y, name).toBe(true);
          // The picture is there, in its place, with its outline around it.
          expect(px(sheet.bytes, sheet.width, r.x + 160, r.y + r.h / 2 | 0).slice(0, 3), name).toEqual([196, 193, 186]);
          expect(px(sheet.bytes, sheet.width, r.x - 1, r.y + 60).slice(0, 3), name).toEqual([42, 42, 42]);
          expect(px(sheet.bytes, sheet.width, r.x + r.w, r.y + 60).slice(0, 3), name).toEqual([42, 42, 42]);
        }
      }
    }
  });

  test("each panel carries its number, what moves until the next one, and what the camera does", async ({ page }) => {
    const tl = three();
    const list = boardPanels(tl);
    expect(list).toHaveLength(7);
    // Scene b: its rect goes on from the start and from the pose, and is there at the end. Scene c: only the camera moves.
    expect(list.map((p) => p.arrows.length)).toEqual([0, 1, 1, 0, 0, 0, 0]);
    expect(list.map((p) => p.camera)).toEqual([[], [], [], [], ["pushes in"], ["pushes in"], []]);
    const sheets = await page.evaluate(async ([t, p]) => {
      window.vsMount();
      window.vsPlayer.setTimeline(t);
      return window.vsSheets(p, t);
    }, [tl, list] as const);
    expect(sheets).toHaveLength(1);
    const sheet = { ...unpack(sheets[0]!), rects: sheets[0]!.rects };
    expectGolden("board-sheet.png", sheet.bytes, sheet.width, sheet.height);

    // What the golden shows, said in pixels: each arrow on its panel, from where the rect is there to where it is next.
    const motionIn = (r: Rect): { from: number; to: number } | null => {
      const box = boundsIn(sheet.bytes, sheet.width, { x0: r.x, y0: r.y, x1: r.x + r.w - 1, y1: r.y + r.h - 1 }, isMotion);
      return box === null ? null : { from: box.x0 - r.x, to: box.x1 - r.x };
    };
    const drawn = sheet.rects.map(motionIn);
    expect(drawn.map((x) => x !== null)).toEqual([false, true, true, false, false, false, false]);
    // From x 200 to 560 of 1080, and from there to 790, on 320 px. A ring is around where it starts.
    expect(drawn[1]!.from).toBeGreaterThan(50);
    expect(drawn[1]!.from).toBeLessThan(60);
    expect(Math.abs(drawn[1]!.to - drawn[2]!.from)).toBeLessThan(12);
    expect(drawn[2]!.to).toBeGreaterThan(228);
    expect(drawn[2]!.to).toBeLessThan(238);
    // The camera's mark and words are under the two panels of scene c from which it moves, and under no other.
    const under = sheet.rects.map((r) => boundsIn(sheet.bytes, sheet.width, { x0: r.x, y0: r.y + r.h + 4, x1: r.x + r.w - 1, y1: r.y + r.h + 32 }, isMotion));
    expect(under.map((box) => box !== null)).toEqual([false, false, false, false, true, true, false]);
    // Every panel has its tab, dark, with a light number in it.
    for (const r of sheet.rects) {
      expect(px(sheet.bytes, sheet.width, r.x + 1, r.y - 20).slice(0, 3)).toEqual([42, 42, 42]);
      expect(boundsIn(sheet.bytes, sheet.width, { x0: r.x, y0: r.y - 24, x1: r.x + 29, y1: r.y - 3 }, (cr) => cr > 200)).not.toBeNull();
    }
  });

  test("how a scene goes over into the next is a word and an arrow between the two", async ({ page }) => {
    const wipe = { transition: { name: "wipe", time: "0.20s" } };
    // Two scenes in a row and a third in the next, and the same without the transitions.
    const list = (over: Partial<Panel>): Panel[] => scenes(2, 1, 2).map((p, i) => (i === 2 || i === 3 ? { ...p, ...over } : p));
    const [[plain], [sheet]] = [await flatSheets(page, list({}), LANDSCAPE), await flatSheets(page, list(wipe), LANDSCAPE)];
    expect(rows(sheet!)).toEqual([3, 2]);
    const motionIn = (of: SheetPicture, x0: number, y0: number, x1: number, y1: number) => boundsIn(of.bytes, of.width, { x0, y0, x1, y1 }, isMotion);
    for (const [i, r] of sheet!.rects.entries()) {
      const comes = i === 2 || i === 3;
      // Between the pictures, or in the margin when the scene before is in the row above: from left to right, half way up.
      const [left, mark] = [i === 3 ? 32 : 28, motionIn(sheet!, Math.max(0, r.x - 32), r.y - 26, r.x - 1, r.y + r.h)];
      expect(mark !== null, `panel ${i}`).toBe(comes);
      if (mark !== null) {
        expect(mark.x0).toBeGreaterThan(r.x - left);
        expect(mark.x1).toBeLessThan(r.x - 2);
        expect(mark.x1 - mark.x0).toBeGreaterThan(16);
        expect(Math.abs((mark.y0 + mark.y1) / 2 - (r.y + r.h / 2))).toBeLessThan(1.5);
        // The head is at the right end: that column of it is a point, and a third of the way back it is high.
        const high = (x: number): number => { const b = motionIn(sheet!, x, r.y, x, r.y + r.h); return b === null ? 0 : b.y1 - b.y0 + 1; };
        expect(high(mark.x1 - 1)).toBeLessThan(5);
        expect(high(mark.x1 - 10)).toBeGreaterThan(7);
        expect(high(mark.x0 + 2)).toBeLessThan(5);
      }
      // Its name stands under the panel, and nothing lies on the picture.
      const words = motionIn(sheet!, r.x, r.y + r.h + 4, r.x + r.w - 1, r.y + r.h + 32);
      expect(words !== null, `panel ${i}`).toBe(comes);
      if (words !== null) expect(words.x1 - words.x0).toBeGreaterThan(200);
      expect(motionIn(sheet!, r.x, r.y, r.x + r.w - 1, r.y + r.h - 1)).toBeNull();
    }
    expect(motionIn(plain!, 0, 120, plain!.width - 1, plain!.height - 1)).toBeNull();
    // What else is said under the panel has its own line under that.
    const [both] = await flatSheets(page, list({ ...wipe, camera: ["pushes in"], changes: ["title: in fade"] }), LANDSCAPE);
    expect(both!.height).toBeGreaterThanOrEqual(sheet!.height + 40);
  });

  test("what a note says of a moment stands under its panel, in ink, and over what is said of the motion", async ({ page }) => {
    const list = (over: Partial<Panel>): Panel[] => scenes(3).map((p, i) => (i === 1 ? { ...p, ...over } : p));
    const [[plain], [sheet], [both]] = [await flatSheets(page, list({}), LANDSCAPE), await flatSheets(page, list({ notes: ["it lands", "and rings"] }), LANDSCAPE), await flatSheets(page, list({ notes: ["it lands"], camera: ["pushes in"] }), LANDSCAPE)];
    const isInk = (cr: number, cg: number, cb: number): boolean => cr < 110 && Math.abs(cr - cg) < 12 && Math.abs(cg - cb) < 12;
    /** The words under each panel: how many lines of them are in ink, and whether there are any in the colour of motion under those. */
    const under = (of: SheetPicture) => of.rects.map((r) => {
      const inked = (y: number): boolean => boundsIn(of.bytes, of.width, { x0: r.x, y0: y, x1: r.x + r.w - 1, y1: y }, isInk) !== null;
      let [lines, last] = [0, 0];
      for (let y = r.y + r.h + 4; y < Math.min(of.height, r.y + r.h + 64); y++) if (inked(y)) [lines, last] = [lines + (inked(y - 1) ? 0 : 1), y];
      return [lines > 0, boundsIn(of.bytes, of.width, { x0: r.x, y0: Math.max(last, r.y + r.h + 4), x1: r.x + r.w - 1, y1: Math.min(of.height - 1, r.y + r.h + 64) }, isMotion) !== null];
    });
    expect(under(plain!)).toEqual([[false, false], [false, false], [false, false]]);
    expect(under(sheet!)).toEqual([[false, false], [true, false], [false, false]]);
    expect(under(both!)).toEqual([[false, false], [true, true], [false, false]]);
    // Two notes are two lines.
    expect(sheet!.height).toBeGreaterThanOrEqual(plain!.height + 40);
  });

  test("the words of a scene stand once, over all of its panels", async ({ page }) => {
    // In a row of four: two scenes beside each other. In the next: a long one, that goes on in the third.
    const [sheet] = await flatSheets(page, scenes(3, 1, 6), pieceOf(1000, 1010));
    const { bytes, width, rects } = sheet!;
    expect(rows(sheet!)).toEqual([4, 4, 2]);
    const across = (n: number): number => n * 320 + (n - 1) * 28;
    expect([0, 3, 4, 8].map((i) => ruleOver(sheet!, rects[i]!).length)).toEqual([across(3), across(1), across(4), across(2)]);
    /** How many lines of words there are between a rule and the strip of a panel under it. */
    const linesOver = (r: Rect): number => {
      const inked = (y: number): boolean => boundsIn(bytes, width, { x0: r.x, y0: y, x1: r.x + 200, y1: y }, (cr) => cr < 120) !== null;
      let lines = 0;
      for (let y = ruleOver(sheet!, r).y + 4; y < r.y - 26; y++) if (inked(y) && !inked(y - 1)) lines++;
      return lines;
    };
    // Its name and what it is for; where it goes on, its name alone.
    expect(linesOver(rects[4]!)).toBe(2);
    expect(linesOver(rects[8]!)).toBe(1);
  });

  const LOREM = "the card turns from twenty-eight degrees to flat while the badge pops at the top right and the caption letters come in one by one, left to right, ";

  test("long words wrap and are cut: nothing reaches the next panel, below or beside", async ({ page }) => {
    const long = panels(7).map((p, i): Panel => ({
      ...p,
      scene: `scene ${i}`,
      label: "start",
      camera: i % 2 === 0 ? ["pulls back", "orbits right"] : [],
      caption: {
        title: ["a scene with a name that goes on and on ".repeat(6), "one_very_long_scene_name_without_a_single_space_".repeat(5), "short"][i % 3]!,
        time: "118.00s – 122.50s",
        intent: i === 3 ? null : LOREM.repeat(1 + i),
        notes: Array.from({ length: i }, (_, n) => LOREM.repeat(n + 1)),
        texts: [LOREM, "Halo\nOne", "0123456789".repeat(30)].slice(0, 1 + (i % 3)),
      },
      arrows: Array.from({ length: i }, (_, n) => ({ name: `layer_with_a_long_name_${n}`, from: [100 + n * 20, 200 + n * 40] as [number, number], to: [900 - n * 10, 1700 - n * 30] as [number, number] })),
      also: { names: Array.from({ length: i }, (_, n) => `another_layer_with_a_long_name_${n}`), more: i },
    }));
    for (const frame of [PORTRAIT, LANDSCAPE]) {
      const [sheet] = await flatSheets(page, long, frame);
      const { bytes, width, height, rects } = sheet!;
      // With so many words over them, two rows of tall panels would be taller than a sheet may be: all of it is drawn smaller.
      const scale = rects[0]!.w / 320;
      expect(scale, `${frame.width}x${frame.height}`).toBeGreaterThan(0.75);
      if (frame === PORTRAIT) expect(scale).toBeLessThan(0.95);
      expect(height).toBeLessThanOrEqual(2000);
      /** A distance on a sheet that is not drawn smaller, on this one. */
      const s = (n: number): number => n * scale;
      // Whole pixels of what is between two edges: where a sheet is drawn smaller, an edge may lie inside of one, and is told rounded.
      const clear = (x0: number, y0: number, x1: number, y1: number, what: string): void => {
        const inside = scale === 1 ? 0 : 1.5;
        for (let y = Math.ceil(y0 + inside); y < y1 - inside; y++) for (let x = Math.ceil(x0); x < x1 - inside; x++) if (!isPaper(px(bytes, width, x, y))) throw new Error(`${what}: ink at (${x}, ${y}), which should be clear from (${x0}, ${y0}) to (${x1}, ${y1})`);
      };
      const top = Math.min(...rects.map((r) => r.y)) - s(26);
      // Between the columns, from the first row to the bottom of the sheet, but for the one pixel of an outline.
      for (const x of new Set(rects.map((r) => r.x))) clear(x + s(321) + (scale === 1 ? 0 : 1), top, Math.min(width, x + s(320 + 27)), height, `right of the column at ${x}`);
      clear(0, top, Math.min(...rects.map((r) => r.x)) - 1, height, "left of the first column");
      // Between the words of a scene and its panels, between a row and the rule of the next, and under the last.
      for (const r of rects) {
        clear(0, r.y - s(26 + 8), width, r.y - s(26), `over the strip of panel ${r.index}`);
        clear(0, ruleOver(sheet!, r).y - s(26), width, ruleOver(sheet!, r).y, `over the rule of panel ${r.index}`);
      }
      clear(0, height - s(24), width, height, "under the last row");
      // And yet every scene has its words over its panel, and every panel its own under it: the camera's, and what else moves.
      for (const r of rects) {
        const top = ruleOver(sheet!, r).y + 4;
        expect(boundsIn(bytes, width, { x0: r.x, y0: top, x1: r.x + r.w - 1, y1: top + 40 }, (cr) => cr < 120), `words over panel ${r.index}`).not.toBeNull();
        expect(boundsIn(bytes, width, { x0: r.x, y0: r.y + r.h + 4, x1: r.x + r.w - 1, y1: r.y + r.h + 40 }, isMotion), `words under panel ${r.index}`).not.toBeNull();
      }
    }
  });

  test("an arrow that leaves the frame is clipped to its panel and keeps its direction", async ({ page }) => {
    const [out, into, across, far, nowhere] = [
      [[540, 960], [5000, 960]], [[-3000, 960], [540, 960]], [[-500, -500], [1580, 2420]], [[1070, 960], [90_000, 960]], [[-500, 100], [-100, 1800]],
    ] as [[number, number], [number, number]][];
    const list = [out!, into!, across!, far!, nowhere!].map(([from, to], i) => panel(i, { scene: `scene ${i}`, arrows: [{ name: "mover", from, to }] }));
    const [sheet] = await flatSheets(page, list, PORTRAIT);
    const { bytes, width, height, rects } = sheet!;
    // Nothing of an arrow is outside a picture: not over it, beside it or under it. The one arrow that never comes into
    // the frame has nothing to draw, and its layer is named in the caption instead.
    const named: number[] = [];
    let strays = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!isMotion(...(px(bytes, width, x, y).slice(0, 3) as [number, number, number]))) continue;
        if (rects.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) continue;
        // The line at the top that says what the red is.
        if (y < 100) continue;
        const above = rects.filter((r) => x >= r.x && x < r.x + r.w && y >= r.y + r.h + 8).at(-1);
        if (above === undefined) strays++;
        else if (!named.includes(above.index)) named.push(above.index);
      }
    }
    expect(strays).toBe(0);
    expect(named).toEqual([4]);
    /** How tall the arrow is at a column of the picture, along its middle: the head is taller than the line. */
    const thick = (i: number, x: number): number => {
      const r = rects[i]!;
      const box = boundsIn(bytes, width, { x0: r.x + x, y0: r.y + (r.h >> 1) - 9, x1: r.x + x, y1: r.y + (r.h >> 1) + 9 }, isMotion);
      return box === null ? 0 : box.y1 - box.y0 + 1;
    };
    /** Where the head is, as a column of the picture: the last one thicker than the line. The ring at the start is before it. */
    const headAt = (i: number): number => Array.from({ length: 320 }, (_, x) => x).filter((x) => thick(i, x) >= 7).at(-1) ?? -1;
    // Out to the right: from the middle, and the head just inside the right edge.
    expect(headAt(0)).toBeGreaterThan(295);
    // In from the left: the line from the left edge, the head at the middle.
    expect(headAt(1)).toBeGreaterThan(140);
    expect(headAt(1)).toBeLessThan(155);
    expect(thick(1, 6) + thick(1, 7) + thick(1, 8) + thick(1, 9) + thick(1, 14)).toBeGreaterThan(0);
    // All but gone from the start: still long enough to have a direction.
    expect(headAt(3)).toBeGreaterThan(295);
    expect(thick(3, 294) + thick(3, 296) + thick(3, 298)).toBeGreaterThan(0);
    // Corner to corner and out at both ends.
    const box = boundsIn(bytes, width, { x0: rects[2]!.x, y0: rects[2]!.y, x1: rects[2]!.x + 319, y1: rects[2]!.y + rects[2]!.h - 1 }, isMotion)!;
    expect(box.y1 - box.y0).toBeGreaterThan(400);
    expect(boundsIn(bytes, width, { x0: rects[4]!.x, y0: rects[4]!.y, x1: rects[4]!.x + 319, y1: rects[4]!.y + rects[4]!.h - 1 }, isMotion)).toBeNull();
  });

  test("captions in other scripts are drawn", async ({ page }) => {
    const said = ["Übergang — größer", "карточка наклоняется", "カードが傾いて止まる", "البطاقة تميل", "카드가 기울어진다"];
    const blank = panel(0, { scene: "blank" }, { title: "", intent: null });
    const [sheet] = await flatSheets(page, [blank, ...said.map((intent, i) => panel(i + 1, { scene: intent }, { title: "", intent }))], LANDSCAPE);
    const { bytes, width, rects } = sheet!;
    const inkOf = (r: Rect): number => {
      let n = 0;
      // The last line over the strip.
      for (let y = r.y - 26 - 34; y < r.y - 26 - 12; y++) for (let x = r.x; x < r.x + r.w; x++) if (px(bytes, width, x, y)[0] < 120) n++;
      return n;
    };
    expect(inkOf(rects[0]!)).toBe(0);
    for (const [i, text] of said.entries()) expect(inkOf(rects[i + 1]!), text).toBeGreaterThan(60);
  });

  test("a frame without a size is refused", async ({ page }) => {
    const said = await page.evaluate((list) => window.vsSheets(list, { name: "t", width: 0, height: 100, fps: 30, duration: 1 }, "red").then(() => "", (e: Error) => e.message), panels(1));
    expect(said).toMatch(/0x100/);
  });
});
