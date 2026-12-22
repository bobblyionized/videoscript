/**
 * Echoes: earlier copies of a thing, or of a whole group, behind it.
 *
 * A copy is nothing of its own. It is the thing as it was some frames ago, with
 * the place, the size, the paint and the mask of that time, and the frame recipe
 * makes it like the thing itself, only at another time. What is particular about
 * copies is here: which layers belong to one, what lies over what among them, and
 * how much is left of one.
 */
import type { Layer } from "./ir.js";
import { transformPoint } from "./mat.js";
import type { DrawLayer } from "./recipe.js";

/** That a layer belongs to a copy: of what, by its ID, and how many copies there are between it and the thing; 0 for the thing itself. */
export interface Copy {
  of: string;
  back: number;
}

/**
 * Which of two layers is drawn first because one belongs to an older copy than the other: 1 for `a`, -1 for `b`, and 0
 * when neither does. Each says of what copies it is, from the outside in: a thing that has an echo may be in a group that
 * has one too.
 *
 * This comes before what their places say. A thing that goes away from the camera would else be hidden by its own trail.
 */
export function olderOf(a: readonly Copy[], b: readonly Copy[]): number {
  for (let i = 0; i < a.length && i < b.length; i++) {
    const [one, other] = [a[i]!, b[i]!];
    if (one.of !== other.of) return 0;
    if (one.back !== other.back) return one.back > other.back ? 1 : -1;
  }
  return 0;
}

/**
 * The ID of what a layer covers while that comes or goes (see `compile/overs.ts`); null for one that covers nothing. A
 * cover stands beside the thing, since nothing that is done to the one is done to the other.
 */
export const coverOf = ({ id, of }: Pick<Layer, "id" | "of">): string | null => (of === null ? null : (/^(.+)\/(?:in|out)$/.exec(id)?.[1] ?? null));

/** What covers a layer while that comes, and while it goes. */
export const coversOf = ({ id }: Layer, byId: ReadonlyMap<string, Layer>): Layer[] => ["in", "out"].flatMap((way) => byId.get(`${id}/${way}`) ?? []);

/** What a layer goes with wherever that goes, and is copied with: the thing that it covers, or the group that it is in. */
export function goesWith(layer: Layer, byId: ReadonlyMap<string, Layer>): Layer | undefined {
  const id = coverOf(layer) ?? layer.parent;
  return id === null ? undefined : byId.get(id);
}

/** What is asked of the echoes of a piece again and again. */
export interface Echoes {
  /** What has an echo among a layer and what it goes with, from the outside in. */
  around(layer: Layer): readonly Layer[];
  /** Everything that a copy of a layer is made of, in the order of the piece: it, what covers it, what is in it, and the masks of all that. */
  cast(layer: Layer): ReadonlySet<Layer>;
  /** How many frames after a time a layer may still be seen as it was then: as long as all the echoes together are behind that it is in, itself or as a mask of what is in them. */
  lag(layer: Layer): number;
}

/** The most groups a layer is looked for in: a loop of parents ends. */
const MAX_PARENT_DEPTH = 64;
const NONE: readonly Layer[] = [];

export function echoesOf(layers: readonly Layer[], byId: ReadonlyMap<string, Layer>): Echoes {
  /** A layer and all that it goes with, from the inside out. */
  const lineOf = (layer: Layer): Layer[] => {
    const line: Layer[] = [];
    let cur: Layer | undefined = layer;
    for (let i = 0; cur !== undefined && i < MAX_PARENT_DEPTH; i++) {
      line.push(cur);
      cur = goesWith(cur, byId);
    }
    return line;
  };
  const some = layers.some((layer) => layer.echo !== null);
  const outer = new Map<Layer, readonly Layer[]>();
  const casts = new Map<Layer, ReadonlySet<Layer>>();
  const masked = some ? layers.filter((layer) => layer.mask !== null) : [];
  const lags = new Map<Layer, number>();
  const lag = (layer: Layer, depth = 0): number => {
    if (!some || depth >= MAX_PARENT_DEPTH) return 0;
    let known = lags.get(layer);
    if (known !== undefined) return known;
    const around = goesWith(layer, byId);
    const holders = [...(around === undefined ? [] : [around]), ...masked.filter(({ mask }) => mask!.layer === layer.id)];
    known = (layer.echo === null ? 0 : layer.echo.count * layer.echo.every) + Math.max(0, ...holders.map((one) => lag(one, depth + 1)));
    lags.set(layer, known);
    return known;
  };
  return {
    lag: (layer) => lag(layer),
    around: (layer) => {
      if (!some) return NONE;
      let found = outer.get(layer);
      if (found === undefined) outer.set(layer, (found = lineOf(layer).filter(({ echo }) => echo !== null).reverse()));
      return found;
    },
    cast: (layer) => {
      let all = casts.get(layer);
      if (all !== undefined) return all;
      // What covers something that is in it is in it as well.
      const wanted = new Set([layer, ...coversOf(layer, byId)]);
      // The set grows while it is gone through: a mask may be a group, and have a mask.
      for (const one of wanted) {
        for (const other of layers) if (other.parent === one.id) wanted.add(other);
        const mask = one.mask === null ? undefined : byId.get(one.mask.layer);
        if (mask !== undefined) wanted.add(mask);
      }
      casts.set(layer, (all = new Set(layers.filter((other) => wanted.has(other)))));
      return all;
    },
  };
}

/** What two draws of one thing may differ in and look the same, but for where they are and how much of them shows. */
const NOT_ITS_LOOK: ReadonlySet<string> = new Set(["id", "opacity", "model", "open", "close", "depth", "defocus"]);
/** What a number may be off by. */
const CLOSE = 0.01;

function alike(a: unknown, b: unknown, but?: ReadonlySet<string>): boolean {
  if (a === b) return true;
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= CLOSE;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => alike(v, b[i]));
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((key) => key === "id" || but?.has(key) === true || alike(x[key], y[key]));
}

/**
 * How much of a copy is to be seen for how far it is from the thing, from 0 to 1. Behind a thing that stands still there is
 * nothing: its copies would lie right under it, make its edges bolder and show through where it does. They go on the
 * last pixel of the way, so that none of them is there and then gone. A copy that looks different is all there.
 */
export function apart(copy: DrawLayer, thing: DrawLayer): number {
  const corners = [[0, 0], [copy.width, 0], [copy.width, copy.height], [0, copy.height]] as const;
  const far = Math.max(...corners.map(([x, y]) => {
    const [a, b] = [transformPoint(copy.model, [x, y, 0]), transformPoint(thing.model, [x, y, 0])];
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }));
  if (!(far < 1)) return 1;
  return alike(copy, thing, NOT_ITS_LOOK) ? far : 1;
}
