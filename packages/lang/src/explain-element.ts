/**
 * One element of a piece: where it is on the frame, when, and why. Its place there comes from many lines of the script,
 * its own and those of the groups around it and the camera, and nobody can work that out from the text.
 *
 * Plain text, and pure, as in `explain.ts`. A line that begins with four spaces says more of the one before it, so a short
 * answer can do without it.
 */
import { areaOf, outlineOf, wholeFrames, type Corner, type Span } from "./board/stage.js";
import { nearest } from "./compile/names.js";
import { describedAt, frames, name, show, type Described } from "./explain.js";
import { cameraAtRest, cameraPose, cameraTracks, sceneAt } from "./timeline/camera.js";
import { isMove } from "./timeline/color.js";
import type { ColorTrack, Layer, Timeline, Track } from "./timeline/ir.js";
import { isGiven, layerIndex, layersAt, type LayerIndex } from "./timeline/placement.js";

/** As deep as the frame recipe follows parents. */
const MAX_PARENT_DEPTH = 64;
/** So many of the things in a group are named. */
const MOST_NAMES = 12;
/** What keeps a frame or a pixel from being missed by a rounding: all of them are worked out, and 53.9999 is 54. */
const HAIR = 1e-3;

/** The first names of a list: `#a, #b and 3 more`. */
const some = (names: readonly string[]): string => `${names.slice(0, MOST_NAMES).join(", ")}${names.length > MOST_NAMES ? ` and ${names.length - MOST_NAMES} more` : ""}`;

const seconds = (tl: Timeline, frame: number): string => `${show(frame / tl.fps)}s`;

/** An element and what the compiler has made of it: a text is one thing to whoever wrote it, however many layers it is drawn in. */
interface Element {
  layer: Layer;
  /** The groups it is in, from the nearest. */
  groups: Layer[];
  /** What is drawn of it: itself, the pieces of a text, or everything in a group. */
  drawn: Layer[];
}

function elementOf(tl: Timeline, { byId }: LayerIndex, id: string): Element | null {
  const found = byId.get(id);
  if (found === undefined) return null;
  const layer = (found.of === null ? undefined : byId.get(found.of)) ?? found;
  const above = (l: Layer): Layer[] => {
    const all: Layer[] = [];
    for (let cur = l.parent === null ? undefined : byId.get(l.parent); cur !== undefined && all.length < MAX_PARENT_DEPTH; cur = cur.parent === null ? undefined : byId.get(cur.parent)) all.push(cur);
    return all;
  };
  // A panel is drawn itself, and what is in it is cut to it.
  const holds = layer.kind === "group" && layer.shape === null;
  return { layer, groups: above(layer), drawn: holds ? tl.layers.filter((l) => l !== layer && !(l.kind === "group" && l.shape === null) && above(l).includes(layer)) : [layer] };
}

/** What is written in a group. The pieces of a text are in it, but nobody has written them. */
const childrenOf = (tl: Timeline, group: Layer): Layer[] => tl.layers.filter((l) => l.parent === group.id && l.of !== group.id);

/** The frames on which an element is there: while it lasts, and all the groups around it. Null when there is none. */
function lifeOf({ layer, groups }: Element): Span | null {
  const all = [layer, ...groups];
  return wholeFrames(Math.max(...all.map((l) => l.start)), Math.min(...all.map((l) => l.end)));
}

/** A move of something: from when, until when. A step is over as it begins. */
interface Move {
  from: number;
  to: number;
}

function movesOf(tracks: readonly (Track | ColorTrack | undefined)[]): Move[] {
  return tracks.flatMap((track) => {
    const keys = track?.keys ?? [];
    return keys.slice(1).flatMap((b, i): Move[] => {
      const a = keys[i]!;
      if (isMove(a, b)) return [{ from: Math.floor(a.f + HAIR), to: Math.ceil(b.f - HAIR) }];
      const same = "v" in a && "v" in b ? a.v === b.v : JSON.stringify("c" in a && a.c) === JSON.stringify("c" in b && b.c);
      return same ? [] : [{ from: Math.ceil(b.f - HAIR), to: Math.ceil(b.f - HAIR) }];
    });
  });
}

const tracksOf = ({ tracks, colors, effects }: Layer): (Track | ColorTrack | undefined)[] =>
  [...Object.values(tracks), ...Object.values(colors), ...effects.flatMap((e) => [...Object.values(e.tracks), ...Object.values(e.colorTracks)])];

/** Where the things that are drawn of an element are on a frame, in the whole pixels that they reach into, and how much of them can be seen. */
function whereabouts(tl: Timeline, index: LayerIndex, { drawn }: Element, frame: number): string {
  const scene = sceneAt(tl, frame);
  const places = layersAt(tl, frame, index, scene);
  const [moving, still] = [cameraPose(tl, frame, frame, scene).viewProj, cameraAtRest(tl).viewProj];
  const parentOf = (layer: Layer): Layer | undefined => (layer.parent === null ? undefined : index.byId.get(layer.parent));
  const there = drawn.filter((layer) => layer.kind !== "backdrop" && places.alive(layer));
  const outlines = (whole: boolean): Corner[][] => there.map((layer) => outlineOf(tl, places, parentOf, layer.fixed ? still : moving, layer, frame, whole));
  const [all, seen] = [outlines(true), outlines(false)];
  const corners = all.flat();
  if (corners.length === 0) return there.length > 0 ? "behind the camera" : drawn.some((l) => l.kind === "backdrop") ? "the whole frame" : "nothing of it is there";
  const between = (of: (c: Corner) => number): string => `${show(Math.floor(Math.min(...corners.map(of)) + HAIR))} to ${show(Math.ceil(Math.max(...corners.map(of)) - HAIR))}`;
  const area = (of: Corner[][]): number => of.reduce((sum, outline) => sum + areaOf(outline), 0);
  // A line that goes straight across has no area, and is seen all the same.
  const part = area(all) > 0 ? area(seen) / area(all) : Number(seen.some((outline) => outline.length > 0));
  return `x ${between((c) => c.x)}, y ${between((c) => c.y)}${part === 0 ? ", out of sight" : part < 0.995 ? `, ${Math.max(1, Math.round(part * 100))}% of it in sight` : ""}`;
}

/** What is told of an element or a group, as `explainAt` has it: its line, and under that where it is, if that is asked for, and more of it. */
const told = ({ head, became, values, more }: Described, at?: string): string[] => [
  `  ${head}`,
  ...[...(at === undefined ? [] : [`at ${at}`]), ...(became === undefined ? [] : [`came to: ${became}`]), ...(values.length === 0 ? [] : [values.join(", ")]), ...more].map((line) => `    ${line}`),
];

/** One element on one frame: where it is, its values, and those of the groups it is in and of what is in it. */
function onFrame(tl: Timeline, index: LayerIndex, element: Element, frame: number): string[] {
  const { layer, groups } = element;
  const life = lifeOf(element);
  const scene = sceneAt(tl, frame);
  if (life === null || frame < life.first || frame > life.last) return [`${name(layer.id)} is not there on frame ${show(frame)}${life === null ? ", nor on any other" : `: it is there on ${frames(life.first, life.last + 1)}`}`];
  const { of } = describedAt(tl, frame);
  const others = (title: string, layers: readonly Layer[], place?: (id: string) => string): string[] => {
    const lines = layers.flatMap((l) => {
      const known = of.get(l.id);
      return known === undefined ? [] : told(known, place?.(l.id));
    });
    return lines.length === 0 ? [] : [title, ...lines];
  };
  const own = of.get(layer.id);
  return [
    `frame ${show(frame)} (${seconds(tl, frame)})${scene === null ? "" : `, in scene ${scene.name}`}`,
    ...(own === undefined ? [`  ${name(layer.id)}`] : told(own)),
    `it is at ${whereabouts(tl, index, element, frame)}`,
    ...others("it is in:", groups),
    ...others("it holds:", childrenOf(tl, layer), (id) => whereabouts(tl, index, elementOf(tl, index, id)!, frame)),
  ];
}

/** One element over its life: where it is and what it has on its first and its last frame, and wherever something that has a say in it starts or arrives. */
function overLife(tl: Timeline, index: LayerIndex, element: Element): string[] {
  const { layer, groups, drawn } = element;
  const life = lifeOf(element);
  if (life === null) return [`${name(layer.id)} is not there on any frame`];

  /** What else moves it, by who that is; its own moves are under "". */
  const moves = new Map<string, Move[]>([["", movesOf([...tracksOf(layer), ...(layer.words === null ? [] : drawn.filter((l) => l !== layer).flatMap(tracksOf))])]]);
  for (const group of groups) moves.set(name(group.id), movesOf(Object.values(group.tracks)));
  if (drawn.some((l) => !l.fixed && l.kind !== "backdrop")) {
    const views = new Set(tl.scenes.filter((s) => s.start <= life.last && s.end > life.first).map((s) => cameraTracks(tl, s)));
    moves.set("the camera", [...views].flatMap(({ lookX, lookY, lookZ, zoom, yaw, pitch, roll }) => movesOf([lookX, lookY, lookZ, zoom, yaw, pitch, roll])));
  }
  const inLife = (frame: number): boolean => frame >= life.first && frame <= life.last;
  const stops = [...new Set([life.first, ...[...moves.values()].flat().flatMap(({ from, to }) => [from, to]).filter(inLife), life.last])].sort((a, b) => a - b);
  /** Who else begins a move on a frame, and until when it goes on; on the first, who is on the way already. */
  const others = (frame: number): string[] => [...moves].flatMap(([who, all]) => {
    const until = Math.max(...all.filter(({ from, to }) => to > from && (from === frame || (frame === life.first && from < frame && to > frame))).map(({ to }) => to));
    return who === "" || !(until > frame) ? [] : [`${who} moves until frame ${show(until)}`];
  });

  const lines: string[] = [];
  let before: { at: string; values: readonly string[]; more: readonly string[] } | null = null;
  for (const frame of stops) {
    const described = describedAt(tl, frame).of.get(layer.id);
    const at = whereabouts(tl, index, element, frame);
    const { head = name(layer.id), values = [], more = [] } = described ?? {};
    if (before === null) {
      lines.push(head, ...(described?.became === undefined ? [] : [`  came to: ${described.became}`]));
      const scenes = tl.scenes.filter((s) => s.start <= life.last && s.end > life.first).map((s) => s.name);
      lines.push(`there on ${frames(life.first, life.last + 1)} (${seconds(tl, life.first)} to ${seconds(tl, life.last)})${scenes.length === 0 ? "" : `, in ${scenes.length === 1 ? "scene" : "the scenes"} ${scenes.join(", ")}`}`);
      const holds = childrenOf(tl, layer).map((l) => name(l.id));
      if (holds.length > 0) lines.push(`holds ${some(holds)}`);
      if (index.masks.has(layer.id)) lines.push("it is a mask, and not drawn itself");
    }
    const [fresh, news] = [values.filter((v) => !before?.values.includes(v)), more.filter((m) => !before?.more.includes(m))];
    const moving = others(frame);
    lines.push(`  frame ${show(frame)} (${seconds(tl, frame)}): ${[before?.at === at ? "the same place" : at, ...moving].join("; ")}`);
    if (fresh.length > 0) lines.push(`    ${fresh.join(", ")}`);
    lines.push(...news.map((line) => `    ${line}`));
    before = { at, values, more };
  }
  return lines;
}

/** What an ID is without its `#`, and without what may stand around it. */
const bareOf = (id: string): string => id.trim().replace(/^#/, "");

/** What to say when nothing has an ID: the one that was probably meant, and those there are. */
export function unknownElement(tl: Timeline, id: string): string {
  const names = [...new Set([...tl.layers.map((l) => l.id), ...Object.keys(tl.statements)])].filter(isGiven);
  const near = nearest(bareOf(id), names);
  return `nothing is called ${name(bareOf(id))}${near === undefined ? "" : ` → did you mean ${name(near)}?`}: ${names.length === 0 ? "no line of the file has an ID" : `the IDs are ${some(names.map(name))}`}`;
}

/**
 * An element by its ID, written with its `#` or without. With a frame, where it is there, its values, and those of the
 * groups it is in and of what it holds. With none, when it is there, and where it is and what it has wherever a move of
 * its own, of a group around it or of the camera starts or arrives.
 *
 * Another statement with an ID, such as a move of the camera, says where it is written and when it is on. Null when nothing
 * has the ID.
 */
export function explainElement(tl: Timeline, id: string, frame: number | null = null): string | null {
  const bare = bareOf(id);
  const index = layerIndex(tl);
  const element = elementOf(tl, index, bare);
  let lines: string[];
  if (element !== null) lines = frame === null ? overLife(tl, index, element) : onFrame(tl, index, element, frame);
  else {
    const s = Object.hasOwn(tl.statements, bare) ? tl.statements[bare] : undefined;
    if (s === undefined) return null;
    lines = [`${name(bare)}  ${s.file}:${s.line}`, `on from ${frames(s.start, s.end)} (${seconds(tl, s.start)} to ${seconds(tl, s.end - 1)})`, ...(s.became === undefined ? [] : [`  came to: ${s.became}`])];
  }
  return lines.map((line) => `${line}\n`).join("");
}
