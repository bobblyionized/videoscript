/**
 * What the page knows of the project, and everything it works out from it. All
 * of it is plain functions of plain data: nothing here touches the page.
 */
import { isMove, type Diagnostic, type Layer, type LayerKind, type Timeline } from "@videoscript/lang";
import type { Cached, SegmentsMessage, StatePayload } from "./api.js";

/** The project as it is shown. */
export interface Project {
  file: string;
  revision: number;
  /** The last timeline that compiled. Null only when there has never been one. */
  timeline: Timeline | null;
  /** What is wrong with the file as it is now, which may be newer than the timeline. */
  diagnostics: Diagnostic[];
  /** Those of an earlier timeline for the moment that the server takes to work them out. */
  segments: Cached[];
}

/**
 * The project after the server has said something new.
 *
 * `picture` is true when there is another timeline to draw. It is false for a
 * state that differs only in its diagnostics, and then the timeline is the very
 * object it was. `changed` are the frames that look different from what was
 * shown before.
 *
 * `first` is true for the first state of a connection. It may come from another
 * server than the last one did, whose revisions mean something else, so there
 * the timelines themselves are compared. And that server may have started on a
 * file that does not compile: the picture that is here is then the last good
 * one, and it stays.
 */
export function takeState(held: Project | null, state: StatePayload, first: boolean): { project: Project; picture: boolean; changed: [number, number][] } {
  const { file, revision, diagnostics } = state;
  const known = held !== null && held.file === file ? held : null;
  const segments = state.segments ?? known?.segments ?? [];
  if (known !== null && known.timeline !== null) {
    const same = state.timeline === null || (first ? JSON.stringify(state.timeline) === JSON.stringify(known.timeline) : state.revision === known.revision);
    if (same) return { project: { file, revision, diagnostics, timeline: known.timeline, segments: state.timeline === null ? known.segments : segments }, picture: false, changed: [] };
  }
  return {
    project: { file, revision, diagnostics, timeline: state.timeline, segments },
    picture: held === null || state.timeline !== null || held.timeline !== null,
    changed: known !== null && known.timeline !== null && !first ? state.dirtyRanges : [],
  };
}

/** The project with the segments of its revision, once the server has them; null when they are of another. */
export function takeSegments(held: Project | null, { revision, segments }: SegmentsMessage): Project | null {
  return held === null || held.revision !== revision || held.timeline === null ? null : { ...held, segments };
}

/** How many problems there are, and the same in words: "2 errors, 1 warning", or nothing. */
export function counts(diagnostics: readonly Diagnostic[]): { errors: number; warnings: number; words: string } {
  const errors = diagnostics.filter((d) => d.severity === "error").length;
  const warnings = diagnostics.filter((d) => d.severity === "warning").length;
  const say = (n: number, what: string): string[] => (n === 0 ? [] : [`${n} ${what}${n === 1 ? "" : "s"}`]);
  return { errors, warnings, words: [...say(errors, "error"), ...say(warnings, "warning")].join(", ") };
}

/** Whether there is anything to show: a piece that compiled and has at least one frame. */
export function hasPicture(project: Project | null): project is Project & { timeline: Timeline } {
  const tl = project?.timeline;
  return !!tl && tl.duration >= 1 && tl.fps > 0 && tl.width > 0 && tl.height > 0;
}

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

const two = (n: number): string => String(n).padStart(2, "0");

/** A frame's time as `MM:SS.CC`, with hours in front once there are any. In seconds, because that is how the file has it. */
export function timecode(frame: number, fps: number): string {
  // A hair over, so that 0.29 s is not 0.28999…; rounded down, so that it is never the time of the frame after.
  const hundredths = fps > 0 ? Math.floor((frame / fps) * 100 + 1e-6) : 0;
  const whole = Math.floor(hundredths / 100);
  const hours = Math.floor(whole / 3600);
  return `${hours > 0 ? `${hours}:` : ""}${two(Math.floor(whole / 60) % 60)}:${two(whole % 60)}.${two(hundredths % 100)}`;
}

/** A time on the ruler: "7s" when the piece is short, else "1:15" or "1:01:15". */
export function clock(time: number, short: boolean): string {
  if (short) return `${Number(time.toFixed(3))}s`;
  const whole = Math.round(time);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  return hours > 0 ? `${hours}:${two(minutes)}:${two(whole % 60)}` : `${minutes}:${two(whole % 60)}`;
}

/** A length of time in words: "6 s", "10 min 10 s". */
export function seconds(frames: number, fps: number): string {
  const all = fps > 0 ? frames / fps : 0;
  if (all < 60) return `${Number(all.toFixed(2))} s`;
  const whole = Math.round(all);
  return `${Math.floor(whole / 60)} min${whole % 60 === 0 ? "" : ` ${whole % 60} s`}`;
}

// ---------------------------------------------------------------------------
// The ruler
// ---------------------------------------------------------------------------

/** A mark on the ruler, `x` pixels from its start. Without a label it is one of the short ones in between. */
export interface Tick {
  x: number;
  label: string;
}

/** The width of a character on the ruler. */
const CHARACTER = 6.6;
/** The least room from the end of a label to the next one: wide enough that the ruler stays quiet. Bars are short numbers and stand closer. */
const APART = 40;
const BARS_APART = 18;
/** Marks closer together than this are left out. */
const FINEST = 6;

/** Steps between labels, in seconds, and into how many parts each is divided. */
const STEPS: readonly (readonly [number, number])[] = [
  [0.1, 2], [0.2, 2], [0.5, 5], [1, 4], [2, 4], [5, 5], [10, 5], [15, 3], [30, 6], [60, 6], [120, 4], [300, 5], [600, 5], [900, 3], [1800, 6], [3600, 4],
];

/** The ruler of a piece, in seconds, for a width in pixels: as many labels as have room to be read. */
export function rulerTicks(duration: number, fps: number, width: number): Tick[] {
  const length = duration / fps;
  if (!(length > 0) || !Number.isFinite(length) || !(width > 0)) return [];
  const scale = width / length;
  const short = length < 60;
  /** The room a label needs when they are `step` apart. The longest is the last one, or one with the step's decimals. */
  const room = (step: number): number => {
    const last = Math.floor(length / step) * step;
    return Math.max(...[step, last, Math.max(0, last - step)].map((time) => clock(time, short).length)) * CHARACTER + APART;
  };
  let [step, parts] = STEPS.find(([s]) => s * scale >= room(s)) ?? STEPS.at(-1)!;
  // Beyond hours there is no natural step: twice as far each time.
  while (step * scale < room(step)) step *= 2;
  while (parts > 1 && (step / parts) * scale < FINEST) parts = parts % 2 === 0 ? parts / 2 : 1;

  const ticks: Tick[] = [];
  for (let i = 0; ; i++) {
    const time = (i * step) / parts;
    // The very end is the edge of the ruler: a label there would have no room.
    if (time >= length) break;
    const labelled = i % parts === 0;
    ticks.push({ x: time * scale, label: labelled ? clock(time, short) : "" });
  }
  // The last label may reach past the end of the ruler, and is then only a mark.
  const last = ticks.filter((tick) => tick.label !== "").at(-1);
  if (last && last.x > 0 && last.x + last.label.length * CHARACTER + 4 > width) last.label = "";
  return ticks;
}

/** The bars of a tempo, numbered from 1 as the language does, and the beats between them where there is room. */
export function barTicks(tempo: { bpm: number; offset: number }, duration: number, fps: number, width: number): Tick[] {
  const length = duration / fps;
  const beat = 60 / tempo.bpm;
  if (!(length > 0) || !(width > 0) || !(beat > 0) || !Number.isFinite(beat) || !Number.isFinite(tempo.offset) || !Number.isFinite(length)) return [];
  const scale = width / length;
  const bar = beat * 4;
  const count = Math.max(0, Math.ceil((length - tempo.offset) / bar));
  let every = 1;
  while (every * bar * scale < String(count).length * CHARACTER + BARS_APART) every *= 2;
  const beats = every === 1 && beat * scale >= FINEST;

  const ticks: Tick[] = [];
  for (let i = 0; i < count; i++) {
    const start = tempo.offset + i * bar;
    for (let b = 0; b < (beats ? 4 : 1); b++) {
      const time = start + b * beat;
      if (time < 0 || time >= length) continue;
      const labelled = b === 0 && i % every === 0;
      if (labelled || beats || bar * scale >= FINEST) ticks.push({ x: time * scale, label: labelled ? String(i + 1) : "" });
    }
  }
  return ticks;
}

// ---------------------------------------------------------------------------
// The rows
// ---------------------------------------------------------------------------

/** A layer as a row of the timeline. */
export interface Row {
  id: string;
  kind: LayerKind;
  /** How many groups it is in. */
  depth: number;
  /** When it is there, held to the time its groups are: frames, [start, end). */
  start: number;
  end: number;
  /** The stretches in which something about it changes. In order, and none touching the next. */
  moves: [number, number][];
  /** What it shows, in words: a text's own words, an image's file. Empty for the rest. */
  words: string;
  /** The line it is written on, when that is known: its number, and its file as well when that is not the script. */
  line: string | null;
}

/** Whether a row's layer is there at a frame. */
export const alive = (row: Row, frame: number): boolean => frame >= row.start && frame < row.end;

/**
 * The rows of a piece: its layers in the order of the file, each group followed by what is in it. A text in several
 * pieces is one row, as it is one text, and so is something that goes round another thing, beside that. `file` is the
 * name of the script.
 */
export function layerRows(tl: Timeline, file = ""): Row[] {
  const layers = tl.layers.filter((layer) => layer.of === null);
  const ids = new Set(layers.map((layer) => layer.id));
  /** What the compiler has put around a layer to have it go where another one goes. */
  const homes = new Map(tl.layers.flatMap((layer) => (layer.of !== null && layer.kind === "group" ? [[layer.id, layer] as const] : [])));
  const homeOf = (layer: Layer): Layer | undefined => (layer.parent === null ? undefined : homes.get(layer.parent));
  const inside = new Map<string | null, Layer[]>();
  for (const layer of layers) {
    const around = (homeOf(layer) ?? layer).parent;
    const parent = around !== null && ids.has(around) && around !== layer.id ? around : null;
    const list = inside.get(parent);
    if (list) list.push(layer);
    else inside.set(parent, [layer]);
  }
  // What a text is painted with, and how that changes, is on its pieces; and what lies over something for a while belongs to that.
  const pieces = new Map<string | null, Layer[]>();
  for (const layer of tl.layers) if (layer.of !== null) pieces.set(layer.of, [...(pieces.get(layer.of) ?? []), layer]);
  const rows: Row[] = [];
  const placed = new Set<Layer>();
  const place = (layer: Layer, depth: number, from: number, to: number): void => {
    if (placed.has(layer)) return;
    placed.add(layer);
    const home = homeOf(layer);
    const start = Math.max(from, layer.start, home?.start ?? 0);
    const end = Math.max(start, Math.min(to, layer.end, home?.end ?? to));
    // A drawing is one shape to its author, in however many layers it is drawn.
    const inParts = pieces.get(layer.id)?.some((piece) => piece.parent === layer.id) === true;
    rows.push({
      id: layer.id, kind: layer.words !== null ? "text" : inParts ? "shape" : layer.kind, depth, start, end,
      moves: movesOf([layer, ...(pieces.get(layer.id) ?? [])], tl.statements[layer.id]?.moves ?? [], start, end), words: wordsOf(tl, layer), line: lineOf(tl, layer.id, file),
    });
    for (const child of inside.get(layer.id) ?? []) place(child, depth + 1, start, end);
  };
  for (const layer of inside.get(null) ?? []) place(layer, 0, 0, tl.duration);
  // Groups that are inside each other cannot come out of the compiler. If they did, they would still be shown.
  for (const layer of layers) place(layer, 0, 0, tl.duration);
  return rows;
}

function lineOf(tl: Timeline, id: string, file: string): string | null {
  const at = tl.statements[id];
  return at === undefined ? null : `line ${at.line}${file === "" || at.file === file ? "" : ` of ${at.file}`}`;
}

function wordsOf(tl: Timeline, layer: Layer): string {
  if (layer.words !== null) return layer.words.replace(/\s+/g, " ").trim();
  const drawing = tl.statements[layer.id]?.drawing;
  if (drawing !== undefined) return drawing.name;
  if (layer.kind !== "image" || layer.source === null) return "";
  return (tl.sources[layer.source]?.path ?? layer.source.replace(/^missing:/, "")).split("/").at(-1)!;
}

/** The stretches between two keys that differ, over all the tracks of a row's layers, and those in which it comes, goes or is typed, joined where they overlap. A step is not one. */
function movesOf(layers: readonly Layer[], ways: readonly { start: number; end: number }[], start: number, end: number): [number, number][] {
  const spans = ways.map((way): [number, number] => [Math.max(start, way.start), Math.min(end, way.end)]).filter(([from, to]) => from < to);
  for (const { keys } of layers.flatMap(({ tracks, colors }) => [...Object.values(tracks), ...Object.values(colors)])) {
    for (const [i, key] of keys.entries()) {
      if (!isMove(keys[i - 1], key)) continue;
      const from = Math.max(start, keys[i - 1]!.f);
      const to = Math.min(end, key.f);
      if (from < to) spans.push([from, to]);
    }
  }
  spans.sort((a, b) => a[0] - b[0]);
  const joined: [number, number][] = [];
  for (const [from, to] of spans) {
    const last = joined.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else joined.push([from, to]);
  }
  return joined;
}
