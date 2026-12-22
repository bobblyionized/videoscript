/** What an edit changes: the frames that look different after it. */
import type { Timeline } from "./ir.js";
import { layerIndex } from "./placement.js";
import { frameRecipe } from "./recipe.js";

/** Two runs with fewer frames than this between them are one: nobody would look at them apart. */
const APART = 6;

/** Whether two recipes draw the same. An ID is what a thing is called, not how it looks. */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => key === "id" || (Object.hasOwn(b, key) && same(a[key as keyof typeof a], b[key as keyof typeof b])));
}

/** The frames of `after` that are not the same in `before`, as runs, `to` not included. What a piece has lost at its end is not among them. */
export function changedFrames(before: Timeline, after: Timeline): { from: number; to: number }[] {
  const format = before.width === after.width && before.height === after.height && before.fps === after.fps;
  const [was, is] = [layerIndex(before), layerIndex(after)];
  const runs: { from: number; to: number }[] = [];
  for (let f = 0; f < after.duration; f++) {
    if (format && f < before.duration && same(frameRecipe(before, f, was), frameRecipe(after, f, is))) continue;
    const last = runs.at(-1);
    if (last && f - last.to < APART) last.to = f + 1;
    else runs.push({ from: f, to: f + 1 });
  }
  return runs;
}
