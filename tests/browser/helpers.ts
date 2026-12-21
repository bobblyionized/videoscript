import type { Page } from "@playwright/test";
// Types only from the engine: its code runs in the page, never in the test process.
import type { Quality } from "@videoscript/engine";
import { frameRecipe, type FrameRecipe, type Layer, type RGBA, type ShapeSpec, type Timeline, type Track, type Tracks } from "@videoscript/lang";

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
}

/** What a throwaway renderer on an OffscreenCanvas drew, and what it said when asked to draw after `dispose`. */
export interface OffscreenResult {
  bytes: number[];
  width: number;
  height: number;
  afterDispose: string;
}

declare global {
  interface Window {
    vsReady?: boolean;
    vsError?: string;
    vsRender(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<number[]>;
    vsRenderFlat(recipe: FrameRecipe, quality?: Partial<Quality>, texture?: FlatTexture): Promise<number[]>;
    vsRenderOffscreen(recipe: FrameRecipe, quality?: Partial<Quality>): Promise<OffscreenResult>;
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

/** A colour from 0..255 channels. */
export const rgb = (r: number, g: number, b: number, a = 255): RGBA => [r / 255, g / 255, b / 255, a / 255];

/** A solid rectangle that lasts the whole test timeline, anchored at its centre. */
export function rect(id: string, w: number, h: number, color: RGBA, tracks: Record<string, number | Track> = {}, over: Partial<Layer> = {}): Layer {
  return {
    id, kind: "shape", parent: null, scene: null, start: 0, end: 90,
    shape: { kind: "rect", w, h, radius: 0 }, text: null, source: null,
    fill: { kind: "solid", color }, stroke: null, shadow: null,
    tracks: tracksOf(tracks), anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: false,
    ...over,
  };
}

/**
 * Any shape, lasting the whole test timeline and anchored at the centre of its box.
 * White fill, no stroke and no shadow unless `over` says otherwise.
 */
export function shape(id: string, spec: ShapeSpec, over: Partial<Layer> = {}, tracks: Record<string, number | Track> = {}): Layer {
  return { ...rect(id, 0, 0, [1, 1, 1, 1], tracks), shape: spec, ...over };
}

export function backdrop(color: RGBA, id = "bg", over: Partial<Layer> = {}): Layer {
  return { ...rect(id, 0, 0, color), kind: "backdrop", shape: null, ...over };
}

/** A `Timeline` literal: 30 fps, 90 frames, lens 50, no scenes, the given layers in source order. */
export function tlOf(width: number, height: number, layers: Layer[], extra: Partial<Timeline> = {}): Timeline {
  return {
    version: 2, name: "test", width, height, fps: 30, duration: 90, tempo: null, palette: {}, sources: {}, layers,
    camera: { lens: 50, tracks: {} }, finish: {}, audio: [], marks: {}, scenes: [], statements: {},
    ...extra,
  };
}

/** The `extra` for `tlOf` that sets camera tracks: `camera({ zoom: 2 })`. */
export const camera = (values: Record<string, number | Track>): Partial<Timeline> => ({ camera: { lens: 50, tracks: tracksOf(values) } });

/** The `extra` for `tlOf` that sets finish tracks: `finish({ exposure: 1 })`. */
export const finish = (values: Record<string, number | Track>): Partial<Timeline> => ({ finish: tracksOf(values) });

/** Opens the harness page and waits until its renderer is up. */
export async function openHarness(page: Page): Promise<void> {
  page.on("pageerror", (err) => console.error(`[harness] ${err.message}`));
  await page.goto("/");
  await page.waitForFunction(() => window.vsReady === true || typeof window.vsError === "string");
  const error = await page.evaluate(() => window.vsError ?? null);
  if (error) throw new Error(`the harness failed to start: ${error}`);
}

/** Renders a hand-built recipe in the page. Returns RGBA bytes, top row first. */
export function renderRecipe(page: Page, recipe: FrameRecipe, quality?: Partial<Quality>): Promise<number[]> {
  return page.evaluate(([r, q]) => window.vsRender(r, q), [recipe, quality] as const);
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

/** How many pixels differ between two images of the same size. */
export function differing(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) throw new Error(`images differ in size: ${a.length} and ${b.length} bytes`);
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++;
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
