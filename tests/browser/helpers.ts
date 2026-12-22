import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";
// Types only from the engine: its code runs in the page, never in the test process.
import type { Quality } from "@videoscript/engine";
import {
  compile, frameRecipe, type Effect, type FrameRecipe, type Layer, type RGBA, type ShapeSpec, type Source, type Timeline, type Track, type Tracks,
} from "@videoscript/lang";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { setText, wholeShape, type Text } from "../../packages/lang/src/compile/glyphs.js";
import { LETTER_LINE } from "../../packages/lang/src/compile/paints.js";
import type { TextLayout } from "../../packages/lang/src/compile/text.js";
import { bundledFonts } from "../../packages/lang/src/node/fonts.js";
import { strokeOf } from "../../packages/lang/src/testing.js";

export { strokeOf };

export interface GpuInfo {
  vendor: string;
  renderer: string;
  software: boolean;
}

/** How the harness builds the flat test textures: texels per layer pixel, and a transparent margin in texels. */
export interface FlatTexture {
  scale?: number;
  pad?: number;
}

/** What the page's raster cache holds, and how many layers it has rasterized since the page opened. */
export interface RasterStats {
  bytes: number;
  textures: number;
  rasters: number;
  /** How many groups the page's renderer has drawn as pictures, what it holds for them, and the longest side any has had. */
  pictures: number;
  /** How often something was done to a picture or to a texture: a pattern put on it, an effect, a blur. */
  treated: number;
  targets: number;
  targetBytes: number;
  largest: number;
}

/** What a throwaway renderer on an OffscreenCanvas drew, and what it said when asked to draw after `dispose`. */
export interface OffscreenResult {
  bytes: number[];
  width: number;
  height: number;
  afterDispose: string;
}

/** A picture as the page sends it: its size, and its RGBA bytes (top row first) in base64. */
export interface PackedPicture {
  width: number;
  height: number;
  rgba: string;
}

/** A picture in the test process: RGBA bytes, top row first. */
export interface Picture {
  width: number;
  height: number;
  bytes: Uint8Array;
}

/** The size of a decoded image. */
export interface ImageSize {
  width: number;
  height: number;
}

/** What an asset pool did over its life, as the page reports it. */
export interface AssetReport {
  /** Each image the recipe draws: the size of its bitmap once `prepare` resolved, or null when it is missing. */
  images: Record<string, ImageSize | null>;
  /** What the pool has for an ID it was never asked to prepare: always null. */
  unknown: null | "something";
  /** Whether `dispose` closed each bitmap the pool held. */
  closed: Record<string, boolean>;
  /** What `image` and `prepare` say once the pool is disposed of. */
  imageAfterDispose: string;
  prepareAfterDispose: string;
}

/** One registered font face. */
export interface FontReport {
  family: string;
  weight: string;
  style: string;
  status: string;
}

/** What a Worker found after loading the fonts itself: its faces and how wide it measures a line, or why it could not. */
export interface WorkerFontReport {
  fonts: FontReport[];
  width: number;
  /** Empty when the fonts loaded. */
  error: string;
}

declare global {
  interface Window {
    vsReady?: boolean;
    vsError?: string;
    vsRender(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<PackedPicture>;
    vsRenderFlat(recipe: FrameRecipe, quality?: Partial<Quality>, texture?: FlatTexture): Promise<number[]>;
    vsRenderOffscreen(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<OffscreenResult>;
    vsRenderWithAssets(recipe: FrameRecipe, assets: Record<string, string>, quality?: Partial<Quality>): Promise<PackedPicture>;
    vsAssets(recipe: FrameRecipe, assets: Record<string, string>, disposeEarly?: boolean): Promise<AssetReport>;
    vsTextWidth(line: string, font: string): number;
    vsFonts(): FontReport[];
    vsLoadFonts(baseUrl: string): Promise<string>;
    vsFontsInWorker(line: string, font: string, baseUrl: string): Promise<WorkerFontReport>;
    vsDraw(recipe: FrameRecipe, quality?: Partial<Quality>): void;
    vsRenderFailing(recipe: FrameRecipe, id: string, quality?: Partial<Quality>): string;
    vsRasterStats(): RasterStats;
    vsRasterBudget(maxBytes?: number): void;
    vsInfo(): GpuInfo;
  }
}

/** A track that holds one value. */
export const key = (v: number): Track => ({ keys: [{ f: 0, v }] });

/** Tracks from plain numbers (held values) or ready-made tracks. */
export function tracksOf(values: Record<string, number | Track>): Tracks {
  return Object.fromEntries(Object.entries(values).map(([name, v]) => [name, typeof v === "number" ? key(v) : v]));
}

/** The effect that casts a shadow, as `over` wants it: `{ effects: [shadowOf(BLACK, 20, 0, 8)] }`. */
export const shadowOf = (color: RGBA, blur: number, x = 0, y = 0): Effect => ({ kind: "shadow", values: [blur, x, y], tracks: {}, colors: [color], colorTracks: {}, every: 0, seed: 0, from: 0 });

/** The effect that makes a layer glow, by the light of its own bright parts or in one colour. */
export const glowOf = (radius: number, strength = 1, color: RGBA | null = null): Effect => ({ kind: "glow", values: [radius, strength], tracks: {}, colors: color ? [color] : [], colorTracks: {}, every: 0, seed: 0, from: 0 });

/** A colour from 0..255 channels. */
export const rgb = (r: number, g: number, b: number, a = 255): RGBA => [r / 255, g / 255, b / 255, a / 255];

/** A solid rectangle that lasts the whole test timeline, anchored at its centre. */
export function rect(id: string, w: number, h: number, color: RGBA, tracks: Record<string, number | Track> = {}, over: Partial<Layer> = {}): Layer {
  return {
    id, kind: "shape", parent: null, scene: null, of: null, words: null, start: 0, end: 90,
    shape: { kind: "rect", w, h, radius: 0 }, source: null,
    fill: { kind: "solid", color }, paintBox: null, stroke: null,
    tracks: tracksOf(tracks), colors: {}, slot: null, anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: false, step: null, fixed: false, z: [],
    clip: false, flat: false, mask: null, effects: [], wipe: null, film: null, echo: null, wobble: null,
    ...over,
  };
}

/**
 * Any shape, lasting the whole test timeline and anchored at the centre of its box.
 * White fill and no stroke unless `over` says otherwise.
 */
export function shape(id: string, spec: ShapeSpec, over: Partial<Layer> = {}, tracks: Record<string, number | Track> = {}): Layer {
  return { ...rect(id, 0, 0, [1, 1, 1, 1], tracks), shape: spec, ...over };
}

export function backdrop(color: RGBA, id = "bg", over: Partial<Layer> = {}): Layer {
  return { ...rect(id, 0, 0, color), kind: "backdrop", shape: null, ...over };
}

/** The fonts that come with Videoscript, as the compiler has them. */
export const fonts = bundledFonts(fileURLToPath(new URL("../../packages/engine/assets/fonts", import.meta.url)));

/** The timeline of a scene of three seconds with these lines in it, 1080x1920 at 30 frames a second and black behind, compiled with the real fonts. */
export function piece(...lines: string[]): Timeline {
  const { timeline, diagnostics } = compile({
    file: "t.vs", text: ['project "t" 1080x1920 @30', "", "scene one for 3s:", "  bg #000", ...lines.map((line) => `  ${line}`), ""].join("\n"), sources: {}, fonts,
  });
  if (!timeline) throw new Error(diagnostics.map((d) => `${d.code} ${d.line}: ${d.message}`).join("\n"));
  return timeline;
}

/** All the light in a picture, which is its ink when what is behind it is black. */
export const lightOf = ({ bytes }: Pick<Picture, "bytes">): number => coverage(bytes, 0) + coverage(bytes, 1) + coverage(bytes, 2);

/** How far two pictures are from each other: the largest step of any channel, and the ink of `a` as a share of the ink of `b`. */
export function apart(a: Pick<Picture, "bytes">, b: Pick<Picture, "bytes">): { most: number; ink: number } {
  let most = 0;
  for (let i = 0; i < a.bytes.length; i++) most = Math.max(most, Math.abs(a.bytes[i]! - b.bytes[i]!));
  return { most, ink: lightOf(a) / lightOf(b) };
}

/** How a text of these tests looks: Inter at weight 700 and 100 px, white, centred, as the language's defaults are, with whatever a test changes. */
export interface TextLook {
  font: string;
  size: number;
  weight: number;
  color: RGBA;
  align: Text["align"];
  tracking: number;
  stroke: { color: RGBA; width: number } | null;
}
const PLAIN: TextLook = { font: "Inter", size: 100, weight: 700, color: [1, 1, 1, 1], align: "center", tracking: 0, stroke: null };

/** The outlines of every letter that a test has used so far. */
const outlines: Record<string, string> = {};

/** A text as the compiler lays it out, with the real fonts. */
export function textLayout(words: string, look: Partial<TextLook> = {}): TextLayout {
  const { font, size, weight, align, tracking } = { ...PLAIN, ...look };
  const { layout } = setText({
    words, look: { family: font, weight, size, tracking, tabular: false },
    align, leading: 1.2, wrap: null, fit: null, em: null,
  }, fonts);
  for (const { key, d } of layout.letters.flatMap((letter) => letter.glyphs)) outlines[key] = d;
  return layout;
}

/** The box of a text, in layer pixels. */
export const textBox = ({ text: words, ...look }: Partial<TextLook> & { text: string }): ImageSize => {
  const { width, height } = textLayout(words, look);
  return { width, height };
};

/** A text, lasting the whole test timeline and anchored at the centre of its box, in one layer however large it is. */
export function text(id: string, value: string, look: Partial<TextLook> = {}, tracks: Record<string, number | Track> = {}, over: Partial<Layer> = {}): Layer {
  const { size, color, stroke } = { ...PLAIN, ...look };
  // A size that is no size is the engine's to refuse: the letters are laid out at another.
  const letters = wholeShape(textLayout(value, size > 0 && Number.isFinite(size) ? look : { ...look, size: 100 }));
  return { ...rect(id, 0, 0, color, tracks), kind: "text", words: value, shape: { ...letters, size }, stroke: stroke && strokeOf(stroke.color, stroke.width, LETTER_LINE), ...over };
}

/** The outlines that the letters of some layers name. */
const outlinesOf = (layers: Layer[]): Record<string, string> =>
  Object.fromEntries(layers.flatMap(({ shape: s }) => (s?.kind === "glyphs" ? s.glyphs.filter(({ g }) => g in outlines).map(({ g }) => [g, outlines[g]!]) : [])));

/** An image layer drawing the source `source`, at the source's own size unless the tracks `w` and `h` say otherwise. */
export function image(id: string, source: string, tracks: Record<string, number | Track> = {}, over: Partial<Layer> = {}): Layer {
  return { ...rect(id, 0, 0, [1, 1, 1, 1], tracks), kind: "image", shape: null, fill: null, source, ...over };
}

/** A PNG file made of a function of its pixels. */
export function pngOf(width: number, height: number, color: (x: number, y: number) => readonly [number, number, number, number]): Buffer {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) png.data.set(color(x, y), (y * width + x) * 4);
  }
  return PNG.sync.write(png);
}

/** An image source of a size, as the compiler lists it. */
export const source = (id: string, width: number, height: number): Source => ({ id, kind: "image", path: `${id}.png`, duration: 0, width, height });

/** The `extra` for `tlOf` that lists image sources. */
export const sources = (...list: Source[]): Partial<Timeline> => ({ sources: Object.fromEntries(list.map((s) => [s.id, s])) });

/** A `Timeline` literal: 30 fps, 90 frames, lens 50, no scenes, the given layers in source order. */
export function tlOf(width: number, height: number, layers: Layer[], extra: Partial<Timeline> = {}): Timeline {
  return {
    version: 3, name: "test", width, height, fps: 30, duration: 90, tempo: null, palette: {}, sources: {}, layers, glyphs: outlinesOf(layers),
    camera: { lens: 50, tracks: {} }, finish: {}, audio: [], marks: {}, scenes: [], statements: {},
    ...extra,
  };
}

/** The `extra` for `tlOf` that sets camera tracks: `camera({ zoom: 2 })`. */
export const camera = (values: Record<string, number | Track>): Partial<Timeline> => ({ camera: { lens: 50, tracks: tracksOf(values) } });

/** The `extra` for `tlOf` that sets finish tracks: `finish({ exposure: 1 })`. */
export const finish = (values: Record<string, number | Track>): Partial<Timeline> => ({ finish: tracksOf(values) });

/** How long the harness page may take to come up. Well inside a test's own time, so that a page that never does is said to be that. */
const STARTUP_MS = 20_000;

/**
 * Opens a harness page and waits until its renderer is up and its fonts are loaded: the
 * renderer's page unless `path` names another (`/player.html` is the player's).
 *
 * A page that does not come up says nothing by itself: a module that fails to load (a source
 * file with a syntax error, an import that is not there) never runs, so it can set no error.
 * What the page logged and what it failed to fetch while starting is kept, and told if it fails.
 */
export async function openHarness(page: Page, path = "/"): Promise<void> {
  page.on("pageerror", (err) => console.error(`[harness] ${err.message}`));
  const trouble: string[] = [];
  const onConsole = (message: { type(): string; text(): string }): void => {
    if (message.type() === "error") trouble.push(`console: ${message.text()}`);
  };
  const onResponse = (response: { status(): number; url(): string }): void => {
    if (response.status() >= 400) trouble.push(`HTTP ${response.status()} for ${response.url()}`);
  };
  const onFailed = (request: { url(): string; failure(): { errorText: string } | null }): void => {
    trouble.push(`${request.failure()?.errorText ?? "failed"}: ${request.url()}`);
  };
  page.on("console", onConsole);
  page.on("response", onResponse);
  page.on("requestfailed", onFailed);
  try {
    await page.goto(path);
    await page.waitForFunction(() => window.vsReady === true || typeof window.vsError === "string", undefined, { timeout: STARTUP_MS });
  } catch (err) {
    const seen = trouble.length > 0 ? trouble.join("\n  ") : "the page logged no error and no request of its failed";
    throw new Error(`the harness did not start: ${err instanceof Error ? err.message.split("\n")[0] : String(err)}\n  ${seen}`);
  } finally {
    page.off("console", onConsole);
    page.off("response", onResponse);
    page.off("requestfailed", onFailed);
  }
  const error = await page.evaluate(() => window.vsError ?? null);
  if (error) throw new Error(`the harness failed to start: ${error}`);
}

function unpacked({ width, height, rgba }: PackedPicture): Picture {
  const bytes = Buffer.from(rgba, "base64");
  if (bytes.length !== width * height * 4) throw new Error(`the page sent ${bytes.length} bytes for a ${width}x${height} picture`);
  return { width, height, bytes };
}

/** Renders a hand-built recipe in the page. Returns RGBA bytes, top row first. */
export async function renderRecipe(page: Page, recipe: FrameRecipe, quality?: Partial<Quality>): Promise<number[]> {
  return [...unpacked(await page.evaluate(([r, q]) => window.vsRender(r, q), [recipe, quality] as const)).bytes];
}

/** Renders one frame of a timeline in the page. Returns RGBA bytes, top row first. */
export function render(page: Page, tl: Timeline, frame: number, quality?: Partial<Quality>): Promise<number[]> {
  return renderRecipe(page, frameRecipe(tl, frame), quality);
}

/**
 * Renders with flat one-colour textures built to order, whatever `vsRender` uses.
 * For tests of the compositor alone: how it maps a texture's scale and pad.
 */
export function renderFlat(page: Page, tl: Timeline, frame: number, texture: FlatTexture, quality?: Partial<Quality>): Promise<number[]> {
  return page.evaluate(([r, q, t]) => window.vsRenderFlat(r, q, t), [frameRecipe(tl, frame), quality, texture] as const);
}

/**
 * Renders on a renderer of its own on an OffscreenCanvas, the kind the engine has in a Worker.
 * The renderer is disposed of before this returns.
 */
export function renderOffscreen(page: Page, tl: Timeline, frame: number, quality?: Partial<Quality>): Promise<OffscreenResult> {
  return page.evaluate(([r, q]) => window.vsRenderOffscreen(r, q), [frameRecipe(tl, frame), quality] as const);
}

/**
 * Renders one frame of a timeline with the images in `assets` (source ID to URL) loaded first; a
 * source with no URL, or one that does not load, is missing.
 *
 * The bytes come back in a buffer, so this is also the way to render a large frame.
 */
export async function renderPicture(page: Page, tl: Timeline, frame: number, assets: Record<string, string> = {}, quality?: Partial<Quality>): Promise<Picture> {
  return unpacked(await page.evaluate(([r, a, q]) => window.vsRenderWithAssets(r, a, q), [frameRecipe(tl, frame), assets, quality] as const));
}

/**
 * Runs an asset pool through its life in the page, for one frame of a timeline, and reports what
 * it did: it prepares the frame three times (twice at once), notes what it holds, and is disposed
 * of. With `disposeEarly` it is disposed of while the first `prepare` is still waiting.
 */
export function assetReport(page: Page, tl: Timeline, frame: number, assets: Record<string, string>, disposeEarly = false): Promise<AssetReport> {
  return page.evaluate(([r, a, early]) => window.vsAssets(r, a, early), [frameRecipe(tl, frame), assets, disposeEarly] as const);
}

/** What the page's raster cache holds, and how many layers it has rasterized so far. */
export function rasterStats(page: Page): Promise<RasterStats> {
  return page.evaluate(() => window.vsRasterStats());
}

/** Replaces the page's raster cache with an empty one that may hold `maxBytes` of textures (the engine's default when left out). */
export function rasterBudget(page: Page, maxBytes?: number): Promise<void> {
  return page.evaluate((bytes) => window.vsRasterBudget(bytes), maxBytes);
}

export function info(page: Page): Promise<GpuInfo> {
  return page.evaluate(() => window.vsInfo());
}

/** The pixel at (x, y) of an image `width` pixels wide: `[r, g, b, a]`. */
export function px(bytes: ArrayLike<number>, width: number, x: number, y: number): [number, number, number, number] {
  const i = (y * width + x) * 4;
  if (!Number.isInteger(i) || i < 0 || i + 3 >= bytes.length) throw new Error(`pixel (${x}, ${y}) is outside the image`);
  return [bytes[i]!, bytes[i + 1]!, bytes[i + 2]!, bytes[i + 3]!];
}

/** How many pixels satisfy `test`. */
export function count(bytes: ArrayLike<number>, test: (r: number, g: number, b: number, a: number) => boolean): number {
  let n = 0;
  for (let i = 0; i < bytes.length; i += 4) if (test(bytes[i]!, bytes[i + 1]!, bytes[i + 2]!, bytes[i + 3]!)) n++;
  return n;
}

/**
 * How many pixels differ between two images of the same size, in any channel
 * by more than `beyond` levels of 255.
 *
 * Leave `beyond` out when both pictures came from the same textures: then they
 * are equal to the byte. Give 1 when the same text was rasterized twice. The
 * browser draws a 2D canvas on the GPU, and once enough has been drawn it
 * rounds a pixel or two on a letter's edge the other way (measured in Edge: 59
 * of 98 repeats of one text differed, each by 1 level).
 */
export function differing(a: ArrayLike<number>, b: ArrayLike<number>, beyond = 0): number {
  if (a.length !== b.length) throw new Error(`images differ in size: ${a.length} and ${b.length} bytes`);
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i]! - b[i]!) > beyond || Math.abs(a[i + 1]! - b[i + 1]!) > beyond || Math.abs(a[i + 2]! - b[i + 2]!) > beyond || Math.abs(a[i + 3]! - b[i + 3]!) > beyond) n++;
  }
  return n;
}

/** Mean x of the pixels that satisfy `test`, measured at pixel centres; null when there are none. */
export function centroidX(bytes: ArrayLike<number>, width: number, test: (r: number, g: number, b: number, a: number) => boolean): number | null {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    if (test(bytes[i]!, bytes[i + 1]!, bytes[i + 2]!, bytes[i + 3]!)) {
      sum += ((i / 4) % width) + 0.5;
      n++;
    }
  }
  return n === 0 ? null : sum / n;
}

/** The sum of one channel (0 red, 1 green, 2 blue, 3 alpha) over the image, in units of full pixels: a white 10x10 square sums to 100. */
export function coverage(bytes: ArrayLike<number>, channel = 0): number {
  let sum = 0;
  for (let i = channel; i < bytes.length; i += 4) sum += bytes[i]!;
  return sum / 255;
}

/** The smallest box of whole pixels holding every pixel that satisfies `test`, all four edges inclusive; null when there are none. */
export function bounds(
  bytes: ArrayLike<number>, width: number, test: (r: number, g: number, b: number, a: number) => boolean,
): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < bytes.length; i += 4) {
    if (!test(bytes[i]!, bytes[i + 1]!, bytes[i + 2]!, bytes[i + 3]!)) continue;
    const x = (i / 4) % width;
    const y = Math.floor(i / 4 / width);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return x1 >= x0 ? { x0, y0, x1, y1 } : null;
}

/** The repository root. */
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
/** Where the golden pictures are kept, and committed. */
const GOLDEN_DIR = join(ROOT, "tests", "golden");
/** Where a failed comparison leaves what it drew and where it differs. Not in the working tree. */
const GOLDEN_FAILURES = join(ROOT, "node_modules", ".cache", "videoscript-browser-tests", "golden-failures");

/** How different two pixels must be to count, as pixelmatch measures it (0 to 1). */
const GOLDEN_THRESHOLD = 0.1;
/** The share of pixels that may differ before a picture no longer matches its golden. */
const GOLDEN_MAX_DIFFERING = 0.005;

function encodePng(bytes: Uint8Array, width: number, height: number): Buffer {
  const png = new PNG({ width, height });
  png.data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return PNG.sync.write(png);
}

/** The golden picture `name`, as it is kept. */
export const golden = (name: string): PNG => PNG.sync.read(readFileSync(join(GOLDEN_DIR, name)));

/**
 * Compares a picture (RGBA bytes, top row first) with the golden picture `name` in tests/golden.
 * It fails when more than 0.5% of the pixels differ, and then leaves the picture and a map of the
 * differences in node_modules/.cache/videoscript-browser-tests/golden-failures.
 *
 * With UPDATE_GOLDENS=1 in the environment it writes the golden instead. A golden is only as
 * good as the look someone took at it: open the file before committing it.
 */
export function expectGolden(name: string, bytes: ArrayLike<number>, width: number, height: number): void {
  const actual = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
  expect(actual.length, `${name}: the picture is not ${width}x${height}`).toBe(width * height * 4);
  const file = join(GOLDEN_DIR, name);

  if (process.env.UPDATE_GOLDENS === "1") {
    mkdirSync(GOLDEN_DIR, { recursive: true });
    writeFileSync(file, encodePng(actual, width, height));
    return;
  }
  if (!existsSync(file)) throw new Error(`there is no golden tests/golden/${name}: run with UPDATE_GOLDENS=1 to make it, then look at it`);

  const kept = golden(name);
  expect([kept.width, kept.height], `${name}: the size of the golden`).toEqual([width, height]);
  const map = new Uint8Array(width * height * 4);
  const differing = pixelmatch(kept.data, actual, map, width, height, { threshold: GOLDEN_THRESHOLD });
  const share = differing / (width * height);
  if (share > GOLDEN_MAX_DIFFERING) {
    mkdirSync(GOLDEN_FAILURES, { recursive: true });
    writeFileSync(join(GOLDEN_FAILURES, name.replace(/\.png$/, ".actual.png")), encodePng(actual, width, height));
    writeFileSync(join(GOLDEN_FAILURES, name.replace(/\.png$/, ".diff.png")), encodePng(map, width, height));
  }
  expect(share, `${name}: ${differing} pixels differ from the golden (${(share * 100).toFixed(2)}%)`).toBeLessThanOrEqual(GOLDEN_MAX_DIFFERING);
}

/** The smallest box of whole pixels, inside `area` (edges inclusive), holding every pixel there that satisfies `test`; null when there are none. */
export function boundsIn(
  bytes: ArrayLike<number>, width: number, area: { x0: number; y0: number; x1: number; y1: number },
  test: (r: number, g: number, b: number, a: number) => boolean,
): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let y = area.y0; y <= area.y1; y++) {
    for (let x = area.x0; x <= area.x1; x++) {
      const i = (y * width + x) * 4;
      if (!test(bytes[i]!, bytes[i + 1]!, bytes[i + 2]!, bytes[i + 3]!)) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return x1 >= x0 ? { x0, y0, x1, y1 } : null;
}

/**
 * The centre of the light in a picture: the mean position of its pixels weighted by their red
 * channel, at pixel centres. It moves smoothly as a picture moves by a fraction of a pixel, where
 * a bounding box moves in whole pixels. Null for a picture with no red in it.
 */
export function centreOfLight(bytes: ArrayLike<number>, width: number): { x: number; y: number } | null {
  let sum = 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    const v = bytes[i]!;
    if (v === 0) continue;
    sum += v;
    sumX += v * (((i / 4) % width) + 0.5);
    sumY += v * (Math.floor(i / 4 / width) + 0.5);
  }
  return sum > 0 ? { x: sumX / sum, y: sumY / sum } : null;
}
