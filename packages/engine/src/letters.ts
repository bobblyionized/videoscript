import { canonicalJson, coloursOf, pathBounds, shapeOutline, type Paint, type Polyline, type RGBA, type ShapeSpec } from "@videoscript/lang";

/**
 * Letters: what a text is drawn with.
 *
 * The compiler has placed every letter of a text and has its outline, so that
 * nothing is measured here and no font is asked for: a text is a list of
 * outlines, each named by its key, with a place in the layer's box. The
 * outlines are in the recipe (`FrameRecipe.glyphs`), 1000 units to the font
 * size.
 *
 * What is worked out about a text or an outline is remembered. A shape is the
 * same object on every frame, and a key has a hash of its outline in it and so
 * means one outline for ever.
 */

export type Letters = Extract<ShapeSpec, { kind: "glyphs" }>;
/** The outlines of letters by their keys, as path data. */
export type Outlines = Readonly<Record<string, string>>;

/** Units of an outline to the font size. */
const UNITS = 1000;

/**
 * The parts of a texel that a letter can begin at, and every point of what is filled of it can be on. The browser rounds an
 * edge to a quarter of a texel, and one that is a little off may be rounded the other way, all along a stem: so they are much
 * finer than anybody could see. They are parts that a computer's numbers have none of their own rounding for, however far from
 * the corner of the texture: the same letter comes out the same wherever it stands.
 */
export const GRID = 1024;
const onGrid = (v: number): number => Math.round(v * GRID) / GRID;

/** How many outlines are kept as paths. Past it they are all let go: a piece has some hundreds. */
const MOST_PATHS = 4096;

const keys = new WeakMap<Letters, string>();

/** The letters and their places in the layer's box as text, for the key of a texture. Throws when a number in it is not finite. */
export function lettersKey(letters: Letters): string {
  let key = keys.get(letters);
  if (key === undefined) {
    const { at: _, ...own } = letters;
    keys.set(letters, (key = canonicalJson(own)));
  }
  return key;
}

const reaches = new WeakMap<Letters, number>();

/**
 * How far the letters reach past the box, in layer pixels, on whichever side
 * they reach farthest; 0 when all of them stay inside. A ring over a capital, a
 * hook that starts left of its letter, a letter taller than its line: none of
 * it is part of the box, and all of it has to fit in the margin of the texture.
 */
export function overhang(letters: Letters, outlines: Outlines): number {
  let reach = reaches.get(letters);
  if (reach !== undefined) return reach;
  const k = letters.size / UNITS;
  const bounds = new Map<string, ReturnType<typeof pathBounds>>();
  reach = 0;
  for (const { g, x, y } of letters.glyphs) {
    let ink = bounds.get(g);
    if (!ink) bounds.set(g, (ink = pathBounds(outlines[g] ?? "")));
    const far = Math.max(-(x + ink.x * k), x + (ink.x + ink.w) * k - letters.w, -(y + ink.y * k), y + (ink.y + ink.h) * k - letters.h);
    if (ink.w > 0 && ink.h > 0 && far > reach) reach = far;
  }
  reaches.set(letters, reach);
  return reach;
}

interface Traced {
  lines: Polyline[];
  path: Path2D;
}
const traced = new Map<string, Traced>();
/** Outlines by the exact size they have in texels. */
const sized = new Map<string, Path2D>();

function pathAlong(lines: readonly Polyline[]): Path2D {
  const path = new Path2D();
  for (const { points, closed } of lines) {
    points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
    if (closed) path.closePath();
  }
  return path;
}

/**
 * The outline of a letter as a path of straight lines, in its own units, fine
 * enough for a font size of `texels`. (Why not the curves themselves:
 * `drawShape` in "raster.ts".) One is kept for each outline and each doubling
 * of the size.
 */
function outlineOf(key: string, outlines: Outlines, texels: number, flatness: number): Traced {
  const level = Math.max(0, Math.ceil(Math.log2(texels)));
  const name = `${key}@${level}`;
  let own = traced.get(name);
  if (!own) {
    const lines = shapeOutline({ kind: "glyphs", size: UNITS, w: 0, h: 0, glyphs: [{ g: key, x: 0, y: 0 }] }, (flatness * UNITS) / 2 ** level, outlines);
    own = { lines, path: pathAlong(lines) };
    if (traced.size >= MOST_PATHS) traced.clear();
    traced.set(name, own);
  }
  return own;
}

/** The same with every point on the grid of the texels, from the letter's place on the baseline. */
function pathInTexels(key: string, outlines: Outlines, texels: number, flatness: number): Path2D {
  const name = `${key}@${texels}`;
  let path = sized.get(name);
  if (!path) {
    const k = texels / UNITS;
    path = pathAlong(outlineOf(key, outlines, texels, flatness).lines.map(({ points, closed }) => ({ points: points.map(([x, y]): [number, number] => [onGrid(x * k), onGrid(y * k)]), closed })));
    if (sized.size >= MOST_PATHS) sized.clear();
    sized.set(name, path);
  }
  return path;
}

/**
 * All the letters as one path, in layer pixels from the corner of the layer's
 * box. It is one path so that it is filled at once and stroked at once: where
 * letters lie over each other a colour that lets light through is not laid
 * down twice. `flatness` is the tolerance, in texels, that curves are
 * flattened to at `scale` texels to the pixel.
 */
export function lettersPath(letters: Letters, outlines: Outlines, scale: number, flatness: number): Path2D {
  const all = new Path2D();
  const k = letters.size / UNITS;
  for (const { g, x, y } of letters.glyphs) all.addPath(outlineOf(g, outlines, letters.size * scale, flatness).path, { a: k, b: 0, c: 0, d: k, e: x, f: y });
  return all;
}

/** The same as the lines it is made of, for what does something to them: every line of a letter by itself, the holes after what they are in. */
export function lettersLines(letters: Letters, outlines: Outlines, scale: number, flatness: number): Polyline[] {
  const k = letters.size / UNITS;
  return letters.glyphs.flatMap(({ g, x, y }) =>
    outlineOf(g, outlines, letters.size * scale, flatness).lines.map(({ points, closed }) => ({ points: points.map(([px, py]): [number, number] => [x + px * k, y + py * k]), closed })));
}

/** Lines in layer pixels from the corner of the layer's box as they are filled: in texels, with that corner at `corner`, and every point on the grid. */
export const inTexels = (lines: readonly Polyline[], scale: number, [left, top]: readonly [number, number]): Polyline[] =>
  lines.map(({ points, closed }) => ({ points: points.map(([x, y]): [number, number] => [left + onGrid(x * scale), top + onGrid(y * scale)]), closed }));

/**
 * The letters as one path to be filled, in texels: what `lettersPath` gives, at `scale` texels to the pixel with the corner of
 * the layer's box at `corner`, and every point on the grid.
 */
export function lettersInTexels(letters: Letters, outlines: Outlines, scale: number, flatness: number, [left, top]: readonly [number, number]): Path2D {
  const all = new Path2D();
  const texels = letters.size * scale;
  for (const { g, x, y } of letters.glyphs) all.addPath(pathInTexels(g, outlines, texels, flatness), { a: 1, b: 0, c: 0, d: 1, e: left + onGrid(x * scale), f: top + onGrid(y * scale) });
  return all;
}

/** Up to this font size, in texels, letters are made up for in full, and from twice this not at all. */
const SMALL = 100;
/** As bright as this a colour begins to need it, 0 to 1. */
const LIGHT = 0.35;
/** How much light the numbers of a colour stand for: the number to this power. Browsers draw their own text by the same rule. */
const GAMMA = 2.8;
/** The part of a pixel up to which the way there is straight. The power rises from nothing like a wall, and would make a dot of what hardly touches a pixel. */
const HARDLY = 0.05;

const brightness = ([r, g, b]: RGBA): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * How bright a paint is, 0 to 1: the mean of its colours. That of a pattern comes in sixteenths. Its letters are drawn
 * without its colours, and are not to be drawn again for every small change of those.
 */
export function lightOf(paint: Paint<RGBA>): number {
  const colors = coloursOf(paint);
  const light = colors.reduce((sum, color) => sum + brightness(color), 0) / colors.length;
  return "colors" in paint ? Math.round(16 * light) / 16 : light;
}

/**
 * How far small letters in a paint have to be made up for, 0 to 1.
 *
 * Colours are mixed by their numbers, and a screen does not shine by them: the
 * middle between black and white is a fifth of the light. So the edges of white
 * letters on dark go missing to the eye. A shape is none the worse for it, but
 * a letter of 30 px is nearly all edge and looks a weight too thin. Whatever
 * draws text for a screen makes up for that, and so is it done here. Dark
 * letters do not need it, and nor do large ones, which are drawn as the shapes
 * they are; in between it fades, so that no size stands out under a zoom.
 */
export function thinness(paint: Paint<RGBA>, texels: number): number {
  const light = lightOf(paint);
  const small = 1 - Math.log2(texels / SMALL);
  return Math.min(1, Math.max(0, (light - LIGHT) / (1 - LIGHT))) * Math.min(1, Math.max(0, small)) || 0;
}

/** What covers `part` of a pixel (0 to 1), when it is made up for as far as `share`. Nothing stays nothing, and all of it all. */
export function madeUp(part: number, share: number): number {
  const full = part < HARDLY ? (part / HARDLY) * HARDLY ** (1 / GAMMA) : part ** (1 / GAMMA);
  return part + share * (full - part);
}
