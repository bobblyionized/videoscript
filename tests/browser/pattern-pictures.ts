import type { Page } from "@playwright/test";
import type { PatternKind } from "@videoscript/lang";
import type {} from "../../packages/engine/harness/passes.js";

/** One pattern on a page, by the engine's program and by a 2D canvas. */

export type Color = [number, number, number, number];
export interface Look {
  w?: number;
  h?: number;
  /** How many of the layer's pixels one of the picture's is wide: 0.25 is a zoom of 400%. */
  pixel?: number;
  colors?: Color[];
  /** How much of each pixel is filled, or one value for all of them. */
  mask?: number[];
  /** A line over it all, or for letters under it, in a colour that is not premultiplied, and how much of each pixel that covers. */
  stroke?: { color: Color; mask: number[]; under: boolean } | null;
  /** To find how long it takes it is drawn so often. */
  times?: number;
}
export interface Pixels {
  w: number;
  h: number;
  bytes: Uint8Array;
}

export const RED: Color = [255, 0, 0, 255];
export const BLUE: Color = [0, 0, 255, 255];
export const BLACK: Color = [0, 0, 0, 1];
export const WHITE: Color = [1, 1, 1, 1];

const unpack = (w: number, h: number, base64: string): Pixels => ({ w, h, bytes: new Uint8Array(Buffer.from(base64, "base64")) });
export const at = ({ w, bytes }: Pixels, x: number, y: number): number[] => [...bytes.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)];

/** Draws a pattern over a box of `w` by `h` of the picture's pixels, on the page made for single passes (packages/engine/harness/passes.ts). */
export async function draw(page: Page, kind: PatternKind, values: Record<string, number>, { w = 200, h = 200, pixel = 1, colors = [[1, 0, 0, 1], [0, 0, 1, 1]], mask = [255], stroke = null, times = 0 }: Look = {}): Promise<Pixels & { ms: number }> {
  const drawn = await page.evaluate((job) => window.vsPattern(job), { w, h, scale: 1 / pixel, paint: { kind, colors, values }, mask, stroke, times });
  return { ...unpack(w, h, drawn.base64), ms: drawn.ms };
}

/** The same with a 2D canvas: white marks on black, from bars, circles, wedges and squares. */
export async function byCanvas(page: Page, kind: PatternKind, v: Record<string, number>, { w = 200, h = 200, pixel = 1 }: Look = {}): Promise<Pixels> {
  const base64 = await page.evaluate(({ kind, v, w, h, pixel }) => {
    const c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "white";
    c.scale(1 / pixel, 1 / pixel);
    const [W, H] = [w * pixel, h * pixel];
    c.translate((v.x ?? 0.5) * W, (v.y ?? 0.5) * H);
    const far = Math.hypot(W, H) * 1.5;
    const shapes = new Path2D();
    const gap = v.gap!;
    /** A circle from many short lines. The canvas's own arcs are up to a quarter of a pixel off. */
    const round = (x: number, y: number, r: number, way: 1 | -1): void => {
      const n = Math.max(24, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.5, (0.004 * pixel) / r))));
      for (let i = 0; i < n; i++) shapes[i === 0 ? "moveTo" : "lineTo"](x + r * Math.cos((way * i * 2 * Math.PI) / n), y + r * Math.sin((way * i * 2 * Math.PI) / n));
      shapes.closePath();
    };
    if (kind === "stripes") {
      c.rotate((v.angle! * Math.PI) / 180);
      for (let k = -Math.ceil(far / gap); k * gap < far; k++) shapes.rect((k + (v.phase ?? 0) - v.width! / 2) * gap, -far, v.width! * gap, 2 * far);
    } else if (kind === "rings") {
      for (let k = -5; k * gap < far; k++) {
        const [inner, outer] = [k + 1 - v.width! + (v.phase ?? 0), k + 1 + (v.phase ?? 0)].map((r) => Math.max(0, r * gap)) as [number, number];
        if (outer <= 0) continue;
        round(0, 0, outer, 1);
        if (inner > 0) round(0, 0, inner, -1);
      }
    } else if (kind === "burst") {
      c.rotate((v.turn! * Math.PI) / 180);
      for (let k = 0; k < v.rays!; k++) {
        const [a, b] = [-0.25, 0.25].map((d) => ((k + d) * 2 * Math.PI) / v.rays!) as [number, number];
        shapes.moveTo(0, 0);
        shapes.lineTo(far * Math.cos(a), far * Math.sin(a));
        shapes.lineTo(far * Math.cos(b), far * Math.sin(b));
        shapes.closePath();
      }
    } else if (kind === "dots") {
      const turn = (v.angle! * Math.PI) / 180;
      const n = Math.ceil(far / gap);
      for (let i = -n; i <= n; i++) {
        for (let j = -n; j <= n; j++) {
          const [x, y] = [(i * Math.cos(turn) - j * Math.sin(turn)) * gap, (i * Math.sin(turn) + j * Math.cos(turn)) * gap];
          const r = 0.5 * v.size! * gap * (1 - v.fade! * (1 - Math.min(1, Math.max(0, y / H + 0.5))));
          if (r > 0) round(x, y, r, 1);
        }
      }
    } else if (kind === "grid") {
      for (let k = -Math.ceil(far / gap); k * gap < far; k++) {
        shapes.rect((k + 0.5) * gap - v.width! / 2, -far, v.width!, 2 * far);
        shapes.rect(-far, (k + 0.5) * gap - v.width! / 2, 2 * far, v.width!);
      }
    } else {
      const n = Math.ceil(far / v.size!);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if ((i + j) % 2 !== 0) shapes.rect((i - 0.5) * v.size!, (j - 0.5) * v.size!, v.size!, v.size!);
    }
    c.fill(shapes, "nonzero");
    const bytes = c.getImageData(0, 0, w, h).data;
    let text = "";
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }, { kind, v, w, h, pixel });
  return unpack(w, h, base64);
}
