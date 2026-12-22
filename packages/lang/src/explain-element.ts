/**
 * One element of a piece: where it is on the frame, when, and why. Its place there comes from many lines of the script,
 * its own and those of the groups around it and the camera, and nobody can work that out from the text.
 *
 * Plain text, and pure, as in `explain.ts`. A line that begins with four spaces says more of the one before it, so a short
 * answer can do without it.
 */
import { areaOf, outlineOf, wholeFrames, type Corner, type Span } from "./board/stage.js";
import { nearest } from "./compile/names.js";
import { describedAt, frames, looksOf, name, partOf, show, tripsOf, type Described } from "./explain.js";
import { quoted } from "./syntax/lexer.js";
import { cameraAtRest, cameraPose, cameraTracks, sceneAt, scenesAt } from "./timeline/camera.js";
import { isMove } from "./timeline/color.js";
import type { ColorTrack, Layer, SceneInfo, Timeline, Track, Trip } from "./timeline/ir.js";
import { isGiven, layerIndex, layersAt, type LayerIndex } from "./timeline/placement.js";
import { tracksOfLayer } from "./timeline/tracks.js";

/** As deep as the frame recipe follows parents. */
const MAX_PARENT_DEPTH = 64;
/** So many of the things in a group are named. */
const MOST_NAMES = 12;
/** What keeps a frame or a pixel from being missed by a rounding: all of them are worked out, and 53.9999 is 54. */
const HAIR = 1e-3;

/** The first names of a list: `#a, #b and 3 more`. */
const some = (names: readonly string[]): string => `${names.slice(0, MOST_NAMES).join(", ")}${names.length > MOST_NAMES ? ` and ${names.length - MOST_NAMES} more` : ""}`;

const seconds = (tl: Timeline, frame: number): string => `${show(frame / tl.fps)}s`;

/**
 * An element and what the compiler has made of it: a text is one thing to whoever wrote it, however many layers it is
 * drawn in. Or a part of one that does something by itself, such as a word.
 */
interface Element {
  layer: Layer;
  /** For a part that is asked for, and not all of it, what `describedAt` is to tell of besides. */
  part: Layer | null;
  /** The groups it is in, from the nearest. */
  groups: Layer[];
  /** What is drawn of it: itself, the pieces of a text, or everything in a group. */
  drawn: Layer[];
  /** What it has been made into, and what lies over that for a while. The cursor of a text blinks, which is no move. */
  pieces: Layer[];
}

function elementOf(tl: Timeline, { byId }: LayerIndex, id: string): Element | null {
  const found = byId.get(id);
  if (found === undefined) return null;
  const isPart = partOf(tl, found) !== null && byId.has(found.of!);
  const layer = (found.of === null || isPart ? undefined : byId.get(found.of)) ?? found;
  const above = (l: Layer): Layer[] => {
    const all: Layer[] = [];
    for (let cur = l.parent === null ? undefined : byId.get(l.parent); cur !== undefined && all.length < MAX_PARENT_DEPTH; cur = cur.parent === null ? undefined : byId.get(cur.parent)) all.push(cur);
    return all;
  };
  // A panel is drawn itself, and what is in it is cut to it.
  const holds = layer.kind === "group" && layer.shape === null;
  return {
    layer, part: isPart ? layer : null, groups: above(layer),
    pieces: tl.layers.filter((l) => (isPart ? l.parent === layer.id || l.id.startsWith(`${layer.id}/`) : l.of === layer.id) && !l.id.endsWith("/cursor")),
    drawn: holds ? tl.layers.filter((l) => l !== layer && !(l.kind === "group" && l.shape === null) && above(l).includes(layer)) : [layer],
  };
}

/** What is written in a group. The pieces of a text are in it, but nobody has written them. */
const childrenOf = (tl: Timeline, group: Layer): Layer[] => tl.layers.filter((l) => l.parent === group.id && l.of !== group.id && (group.of === null || l.of !== group.of));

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

/**
 * The same for all there is to move something, of which `places` are where it is. Where that goes by the names of others,
 * its tracks have a key on every frame, and `trips` say what it does.
 */
function movesBy(tracks: readonly (Track | ColorTrack | undefined)[], places: readonly (Track | undefined)[], trips: readonly Trip[]): Move[] {
  if (trips.length === 0) return movesOf(tracks);
  const [others, own] = [movesOf(tracks.filter((track) => !(places as typeof tracks).includes(track))), movesOf(places)];
  return [...others, ...trips.flatMap(({ start, end, at, to }): Move[] => {
    const [from, until] = [Math.floor(start + HAIR), Math.ceil(end - HAIR)];
    if (to === undefined && at.of === undefined && at.by === undefined) return own.filter((m) => m.from >= from && m.to <= until);
    return [{ from: to === undefined ? Math.ceil(start - HAIR) : from, to: to === undefined ? Math.ceil(start - HAIR) : until }];
  })];
}

/**
 * What the pieces of something do one after the other, as whoever wrote it sees it: one move, from where the first of them
 * starts to where the last arrives. The same move of another piece is as far into the life of that. What overlaps is one, too.
 */
function together(pieces: readonly Layer[], named: readonly Move[]): Move[] {
  const written = new Map<string, Move>();
  for (const piece of pieces) {
    for (const { from, to } of movesOf(tracksOfLayer(piece))) {
      const key = `${Math.round(from - piece.start)} ${Math.round(to - piece.start)}`;
      const known = written.get(key);
      written.set(key, known === undefined ? { from, to } : { from: Math.min(known.from, from), to: Math.max(known.to, to) });
    }
  }
  const all: Move[] = [];
  for (const { from, to } of [...written.values(), ...named].sort((a, b) => a.from - b.from)) {
    const last = all.at(-1);
    if (last !== undefined && from <= last.to) last.to = Math.max(last.to, to);
    else all.push({ from, to });
  }
  return all;
}

/** The scene whose camera sees an element: its own, or for one that is in none the one that is on. While two are on that is the one that is seen most. */
const sceneOf = (tl: Timeline, layer: Layer, frame: number): SceneInfo | null => tl.scenes.find(({ name }) => name === layer.scene) ?? sceneAt(tl, frame);

/** The scenes that are on at some time in the life of an element that it is seen in. */
const scenesOf = (tl: Timeline, layer: Layer, life: Span): SceneInfo[] =>
  tl.scenes.filter((s) => (layer.scene === null || layer.scene === s.name) && s.start <= life.last && s.end > life.first);

/** Where the things that are drawn of an element are on a frame, in the whole pixels that they reach into, and how much of them can be seen. */
function whereabouts(tl: Timeline, index: LayerIndex, { layer: whole, drawn }: Element, frame: number): string {
  const scene = sceneOf(tl, whole, frame);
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
  const { layer, part, groups } = element;
  const life = lifeOf(element);
  const scene = sceneOf(tl, layer, frame);
  const [old, next] = scenesAt(tl, frame);
  if (life === null || frame < life.first || frame > life.last) return [`${name(layer.id)} is not there on frame ${show(frame)}${life === null ? ", nor on any other" : `: it is there on ${frames(life.first, life.last + 1)}`}`];
  const { of } = describedAt(tl, frame, part);
  const others = (title: string, layers: readonly Layer[], place?: (id: string) => string): string[] => {
    const lines = layers.flatMap((l) => {
      const known = of.get(l.id);
      return known === undefined ? [] : told(known, place?.(l.id));
    });
    return lines.length === 0 ? [] : [title, ...lines];
  };
  const own = of.get(layer.id);
  return [
    `frame ${show(frame)} (${seconds(tl, frame)})${scene === null ? "" : `, in scene ${scene.name}`}${next === undefined ? "" : `, during transition ${next.transition!.kind} from ${old!.name} to ${next.name}`}`,
    ...(own === undefined ? [`  ${name(layer.id)}`] : told(own)),
    `it is at ${whereabouts(tl, index, element, frame)}`,
    ...others("it is in:", groups),
    ...others("it holds:", childrenOf(tl, layer), (id) => whereabouts(tl, index, elementOf(tl, index, id)!, frame)),
  ];
}

/** One element over its life: where it is and what it has on its first and its last frame, and wherever something that has a say in it starts or arrives. */
function overLife(tl: Timeline, index: LayerIndex, element: Element): string[] {
  const { layer, part, groups, drawn, pieces } = element;
  const life = lifeOf(element);
  if (life === null) return [`${name(layer.id)} is not there on any frame`];

  /** What else moves it, by who that is; its own moves are under "". */
  const named = (Object.hasOwn(tl.statements, layer.id) ? tl.statements[layer.id]!.moves : undefined) ?? [];
  // Letters that are typed do not move: they are there, one after the other. The line that does that says until when.
  const byLine = named.map(({ start, end }): Move => ({ from: Math.floor(start + HAIR), to: Math.ceil(end - HAIR) }));
  const placed = ({ id, tracks: { posX, posY, posZ, posXShare, posYShare } }: Layer, all: readonly (Track | ColorTrack | undefined)[]): Move[] => movesBy(all, [posX, posY, posZ, posXShare, posYShare], tripsOf(tl, id));
  const moves = new Map<string, Move[]>([["", [...placed(layer, tracksOfLayer(layer)), ...together(pieces, byLine)]]]);
  for (const group of groups) moves.set(name(group.id), placed(group, Object.values(group.tracks)));
  if (drawn.some((l) => !l.fixed && l.kind !== "backdrop")) {
    const views = new Map(scenesOf(tl, layer, life).map((s) => [cameraTracks(tl, s), s]));
    moves.set("the camera", [...views].flatMap(([{ lookX, lookY, lookZ, zoom, yaw, pitch, roll }, s]) => movesBy([lookX, lookY, lookZ, zoom, yaw, pitch, roll], [lookX, lookY, lookZ], looksOf(tl, s))));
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
    const described = describedAt(tl, frame, part).of.get(layer.id);
    const at = whereabouts(tl, index, element, frame);
    const { head = name(layer.id), values = [], more = [] } = described ?? {};
    if (before === null) {
      lines.push(head, ...(described?.became === undefined ? [] : [`  came to: ${described.became}`]));
      const scenes = scenesOf(tl, layer, life).map((s) => s.name);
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

/** The text that a name like `title.2` counts the words of, and those words; null when there is none. */
function wordsOf({ byId }: LayerIndex, bare: string): { text: Layer; words: string[]; number: number } | null {
  const [, whole, number] = /^(.+)\.(\d+)$/.exec(bare) ?? [];
  const text = whole === undefined ? undefined : byId.get(whole);
  return text === undefined || text.words === null || text.of !== null ? null : { text, words: text.words.split(/\s+/).filter((word) => word !== ""), number: Number(number) };
}

/** What to say when nothing has an ID: the one that was probably meant, and those there are. */
export function unknownElement(tl: Timeline, id: string): string {
  const { byId } = layerIndex(tl);
  const counted = wordsOf(layerIndex(tl), bareOf(id));
  if (counted !== null) return `nothing is called ${name(bareOf(id))}: ${name(counted.text.id)} has ${counted.words.length === 1 ? "one word" : `${counted.words.length} words`}`;
  // The parts of a text have IDs of their own, and nobody has written them.
  const names = [...new Set([...tl.layers.map((l) => l.id), ...Object.keys(tl.statements)])].filter((one) => isGiven(one) && (byId.get(one)?.of ?? null) === null);
  const near = nearest(bareOf(id), names);
  return `nothing is called ${name(bareOf(id))}${near === undefined ? "" : ` → did you mean ${name(near)}?`}: ${names.length === 0 ? "no line of the file has an ID" : `the IDs are ${some(names.map(name))}`}`;
}

/**
 * An element by its ID, written with its `#` or without; or a word, a letter or a part of a drawing by the number that it
 * has behind that. With a frame, where it is there, its values, and those of the groups it is in and of what it holds.
 * With none, when it is there, and where it is and what it has wherever a move of its own, of a group around it or of the
 * camera starts or arrives.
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
    const counted = wordsOf(index, bare);
    const word = counted?.words[counted.number - 1];
    // A word that does nothing by itself is no layer. It has a name all the same, by which something can go round it.
    if (s === undefined && word !== undefined) return `${name(bare)} is the word ${quoted(word)} in ${name(counted!.text.id)}, and does nothing by itself\n${explainElement(tl, counted!.text.id, frame)}`;
    if (s === undefined) return null;
    lines = [`${name(bare)}  ${s.file}:${s.line}`, `on from ${frames(s.start, s.end)} (${seconds(tl, s.start)} to ${seconds(tl, s.end - 1)})`, ...(s.became === undefined ? [] : [`  came to: ${s.became}`])];
  }
  return lines.map((line) => `${line}\n`).join("");
}
