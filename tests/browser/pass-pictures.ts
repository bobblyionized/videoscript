import type { Page } from "@playwright/test";
import type { RGBA, TransitionDraw } from "@videoscript/lang";
import type { BetweenJob, PassPicture, TreatJob } from "../../packages/engine/harness/passes.js";
import type { TreatmentKind } from "../../packages/engine/dist/treatments.js";

/** Pictures that went through the engine's effects or its transitions, on the page made for that (packages/engine/harness/passes.ts). */

export interface Pixels { w: number; h: number; ms: number; bytes: Uint8Array }
export type Effect = TreatJob["effects"][number];

const unpacked = ({ w, h, base64, ms }: PassPicture): Pixels => ({ w, h, ms, bytes: new Uint8Array(Buffer.from(base64, "base64")) });
export async function openPasses(page: Page): Promise<void> {
  await page.goto("/passes.html");
  await page.waitForFunction(() => window.vsPassesReady === true);
}

export const fx = (kind: TreatmentKind, values: number[] = [], colors: RGBA[] = [], seed = 1): Effect => ({ kind, values, colors, seed });
export const hex = (h: string, a = 1): RGBA => [...([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number]), a];
/** Draws `paint`, the body of a function of a 2D context, on a layer of 200 x 200 and treats it. */
export const treated = async (page: Page, paint: string, effects: Effect[], more: Partial<TreatJob> = {}): Promise<Pixels> =>
  unpacked(await page.evaluate((job) => window.vsTreat(job), { w: 200, h: 200, paint, effects, ...more }));
/** What lies between two frames at each of some moments. */
export const between = async (page: Page, job: BetweenJob): Promise<Pixels[]> => (await page.evaluate((all) => window.vsBetween(all), job)).map(unpacked);
export type { TransitionDraw };

/** The channels of a pixel, premultiplied. */
export const at = ({ w, bytes }: Pixels, x: number, y: number): number[] => [...bytes.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)];
export const channel = ({ bytes }: Pixels, k: number): number[] => Array.from({ length: bytes.length / 4 }, (_, i) => bytes[i * 4 + k]!);
export const sum = (list: readonly number[]): number => list.reduce((all, v) => all + v, 0);
export const mean = (list: readonly number[]): number => sum(list) / list.length;
export const luma = ([r, g, b]: number[]): number => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
export const flat = (color: string): string => `c.fillStyle = "${color}"; c.fillRect(0, 0, w, h);`;
/** Black on the left to white on the right. */
export const RAMP = `const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "#000"); g.addColorStop(1, "#fff"); c.fillStyle = g; c.fillRect(0, 0, w, h);`;
export const SQUARE = (color: string): string => `c.fillStyle = "${color}"; c.fillRect(60, 60, 80, 80);`;
export const ROUND = `const g = c.createRadialGradient(90, 90, 0, 100, 100, 90); g.addColorStop(0, "#fff"); g.addColorStop(1, "#111"); c.fillStyle = g; c.beginPath(); c.ellipse(100, 100, 90, 70, 0.4, 0, 7); c.fill();`;
export const FADE = `const g = c.createRadialGradient(100, 100, 20, 100, 100, 100); g.addColorStop(0, "#ff5a2a"); g.addColorStop(1, "#ff5a2a00"); c.fillStyle = g; c.fillRect(0, 0, w, h);`;
/** Something with colours, soft and hard edges, and holes. */
export const CARD = `const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#ffb25e"); g.addColorStop(0.5, "#e4572e"); g.addColorStop(1, "#5b2a86");
  c.fillStyle = g; c.beginPath(); c.roundRect(16, 20, 168, 160, 18); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(70, 80, 28, 0, 7); c.fill();
  c.fillStyle = "#1b1030"; c.fillRect(40, 124, 100, 12); c.fillStyle = "#8fd3c180"; c.beginPath(); c.arc(140, 80, 40, 0, 7); c.fill(); c.clearRect(100, 150, 30, 12);`;
