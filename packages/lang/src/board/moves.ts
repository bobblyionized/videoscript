/**
 * What travels and what turns between two frames, for the arrows of a panel.
 *
 * It is what a thing does itself that counts, not what the camera makes of it:
 * both ends of an arrow are seen by the camera of the panel. And things are
 * taken together as far as they go together: a group whose parts all go the
 * same way is one thing, by the group's name. A text is one thing in any case:
 * when its letters fly in from all sides, no arrow could say so.
 */
import type { Layer, Mat4, Timeline } from "../timeline/ir.js";
import { identity, multiply, transformPoint, translation, type Vec3 } from "../timeline/mat.js";
import { isPanel } from "../timeline/picture.js";
import { isOver } from "../timeline/placement.js";
import { evalTrack } from "../timeline/tracks.js";
import { boxOf, inFrame, seenAt, type Stage } from "./stage.js";

type Point = [number, number];

export interface Moves {
  /** What travels, in output pixels. An end may lie outside the frame. */
  arrows: { name: string | null; from: Point; to: Point }[];
  /** What turns, about its middle, in degrees: positive is clockwise. It reaches so many pixels from there to its corners. A thing that travels as well has its name on its arrow. */
  turns: { name: string | null; at: Point; degrees: number; reach: number }[];
  /** What moves as well and has no arrow: the names the author gave, or the words of a text whose letters go every way, and how many more there are. */
  also: { names: string[]; more: number };
}

/** A thing that travels less than this part of the frame's diagonal gets no arrow, and one that turns by fewer degrees no turn. */
const MIN_TRAVEL = 0.04;
const MIN_TURN = 45;
/** Two ways are nearly the same when they differ by less than this part of them, or by less than half of what counts as a way at all. Of a turn it is less: a hand that lags a quarter behind the dial it is on turns on it. */
const NEARLY = 0.25;
const NEARLY_TURNED = 0.1;
/** The letters of a text go together when what they do in all is so much of what each of them does. */
const TOGETHER = 0.85;
/** A panel with more arrows than this cannot be read. */
const MOST = 6;
/** Two things as near to each other as this part of the diagonal, at both ends, share an arrow. */
const SAME_PLACE = 0.02;
/** An opacity from which a thing can be seen. */
export const VISIBLE = 0.1;
/** The most characters of a text's words on an arrow. */
const WORDS = 24;

/** A layer or a group, while something of it is seen between the two frames. */
interface Part {
  layer: Layer;
  /** The first and the last frame on which it is seen. */
  first: number;
  last: number;
  parent: Part | null;
  /** Empty for a layer. A panel that can be seen itself has its own sheet among them, as a part with the panel's layer that does nothing by itself. */
  kids: Part[];
  /** It is the sheet of the panel that it is in. */
  sheet: boolean;
  /** It ignores the camera, or all that is in it does. */
  fixed: boolean;
  /** All the layers in it; for a layer itself. */
  leaves: Part[];
}

/** From the least to the greatest corner of something, in the coordinates it was asked in. */
type Bounds = [Vec3, Vec3];
const EMPTY: Bounds = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
const around = (points: Vec3[]): Bounds => points.reduce<Bounds>(([lo, hi], p) =>
  [[Math.min(lo[0], p[0]), Math.min(lo[1], p[1]), Math.min(lo[2], p[2])], [Math.max(hi[0], p[0]), Math.max(hi[1], p[1]), Math.max(hi[2], p[2])]], EMPTY);
const middleOf = ([lo, hi]: Bounds): Vec3 => [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];

const plus = (a: number[], b: number[]): number[] => a.map((n, i) => n + b[i]!);
const minus = (a: number[], b: number[]): number[] => a.map((n, i) => n - b[i]!);
const size = (a: number[]): number => Math.hypot(...a);
/** To a hundredth, and never "-0". */
const hundredth = (v: number): number => Math.round(v * 100) / 100 + 0;
const rounded = ([x, y]: Point): Point => [hundredth(x), hundredth(y)];

/**
 * The name the author gave a layer: its ID without what the compiler has put to it. That is the number of a copy
 * (`dot.3`), and a number after a slash for what has no name: `a/3` has none, and `a/3.plate` is a `plate`.
 * A piece of a text (`title:1`) has only its words.
 */
function givenName({ id }: Layer): string | null {
  if (id.includes(":")) return null;
  const said = id.slice(id.lastIndexOf("/") + 1).split(".").filter((part) => !/^\d+$/.test(part));
  return said.length === 0 ? null : said.join(".");
}

/** The line a layer is written on. Layers of one line are copies of each other. */
function lineOf(tl: Timeline, { id }: Layer): string {
  const info = Object.hasOwn(tl.statements, id) ? tl.statements[id] : undefined;
  return info === undefined ? id : `${info.file}:${info.line}`;
}

/** What a layer is called on the board: by its given name, its words, its file or the drawing it shows. */
export function nameOfLayer(tl: Timeline, layer: Layer): string | null {
  const given = givenName(layer);
  if (given !== null) return given;
  const drawing = Object.hasOwn(tl.statements, layer.id) ? tl.statements[layer.id]!.drawing : undefined;
  if (drawing !== undefined) return drawing.name;
  if (layer.words !== null) {
    const words = [...layer.words.trim().replace(/\s+/g, " ")];
    if (words.length === 0) return null;
    return `"${words.length + 2 > WORDS ? `${words.slice(0, WORDS - 3).join("").trimEnd()}…` : words.join("")}"`;
  }
  if (layer.kind === "image" && layer.source !== null) return tl.sources[layer.source]?.path.split(/[\\/]/).pop() ?? null;
  return null;
}

/** The same for a thing with parts: a group without a name is called by the only thing in it that has one. A text in pieces is a group with all of its words. */
function nameOf(tl: Timeline, { layer, kids }: Part): string | null {
  const own = nameOfLayer(tl, layer);
  if (own !== null || kids.length === 0 || layer.words !== null) return own;
  const names = new Set(kids.map((kid) => nameOf(tl, kid)).filter((name) => name !== null));
  return names.size === 1 ? [...names][0]! : null;
}

/** Whether a part is a text whose letters, words or lines do something by themselves. The pieces it is only cut into have a colon in their IDs. */
const isApart = ({ layer, kids }: Part): boolean => layer.kind === "group" && layer.words !== null && kids.some((kid) => kid.layer.of === layer.id && !kid.layer.id.includes(":", layer.id.length));

/** The parts of a scene that are seen between two frames, from the top. A group in which nothing is seen is left out, and so is one that is in itself. */
function partsBetween(stage: Stage, from: number, to: number): Part[] {
  const inside = new Map<string | null, Layer[]>();
  for (const layer of stage.tl.layers) {
    // What lies over a thing for a moment does not travel by itself.
    if (layer.kind === "backdrop" || isOver(layer) || stage.isMask(layer)) continue;
    const parent = stage.parentOf(layer)?.id ?? null;
    const kids = inside.get(parent);
    if (kids === undefined) inside.set(parent, [layer]);
    else kids.push(layer);
  }
  const make = (layer: Layer, parent: Part | null): Part | null => {
    const part: Part = { layer, first: Infinity, last: -Infinity, parent, kids: [], sheet: parent?.layer === layer, fixed: layer.fixed, leaves: [] };
    if (layer.kind === "group" && !part.sheet) {
      const own = isPanel(layer) && (layer.fill !== null || layer.stroke !== null) ? [layer] : [];
      part.kids = [...own, ...(inside.get(layer.id) ?? [])].flatMap((kid) => make(kid, part) ?? []);
      part.leaves = part.kids.flatMap((kid) => kid.leaves);
      part.fixed = part.kids.every((kid) => kid.fixed);
      part.first = Math.min(...part.kids.map((kid) => kid.first));
      part.last = Math.max(...part.kids.map((kid) => kid.last));
      return part.kids.length > 0 ? part : null;
    }
    const life = stage.life.get(layer.id)!;
    let [first, last] = [Math.max(from, life.first), Math.min(to, life.last)];
    const seen = (frame: number): boolean => stage.at(frame).opacity(layer) >= VISIBLE;
    while (first <= last && !seen(first)) first++;
    while (first <= last && !seen(last)) last--;
    part.leaves = [part];
    [part.first, part.last] = [first, last];
    return first <= last ? part : null;
  };
  return (inside.get(null) ?? []).flatMap((layer) => make(layer, null) ?? []);
}

/** Something that moves as one: `leaves` of `part`, by `way` in all. */
interface Move {
  part: Part;
  leaves: Part[];
  name: string | null;
  /** The name is one that the author gave. */
  given: boolean;
  way: number[];
  /** It is a text whose letters, words or lines go each their own way: `way` is that of the one that goes farthest. */
  apart?: true;
}

/** One way of moving: travelling, in two numbers, or turning, in one. */
interface Kind {
  /** What a part does itself in its group, between two frames. */
  own(part: Part, first: number, last: number): number[];
  /** What counts as moving. */
  least: number;
  nearly: number;
  /** Whether the letters of a text that all do the same do it as one thing. Each turns about its own middle, and that does not turn the text. */
  asOne: boolean;
  /** Whether a layer shows it when `part` moves. */
  shows(leaf: Part, part: Part): boolean;
}

/** How far a ring turns between two frames, when that is enough to be shown as a turn. */
function turned(ring: Layer | undefined, first: number, last: number): number {
  if (ring?.tracks.turn === undefined) return 0;
  const by = evalTrack(ring.tracks.turn, last, 0) - evalTrack(ring.tracks.turn, first, 0);
  return Math.abs(by) >= MIN_TURN && Number.isFinite(by) ? by : 0;
}

/** Where something on a ring is at a frame, without that the ring has turned by so much: it goes along with that turn, and its own way is what is left. */
function unturned([x, y, z]: Vec3, { slot }: Layer, ring: Layer, frame: number, by: number): Vec3 {
  const back = ([a, b]: Point): Point => {
    const [cos, sin] = [Math.cos((by * Math.PI) / 180), Math.sin((by * Math.PI) / 180)];
    return [a * cos + b * sin, b * cos - a * sin];
  };
  if (slot === null || !("ring" in slot)) return [x, y, z];
  if (slot.face === "out") return [...back([x, y]), z];
  const [angle, radius] = [((slot.ring + evalTrack(ring.tracks.turn, frame, 0)) * Math.PI) / 180, evalTrack(ring.tracks.radius, frame, 0)];
  const spot: Point = [radius * Math.cos(angle), radius * Math.sin(angle)];
  const was = back(spot);
  return [x - spot[0] + was[0], y - spot[1] + was[1], z];
}

/** What a part does in all, with the groups around it. */
function inAll(kind: Kind, part: Part, { first, last }: Part = part): number[] {
  let sum = kind.own(part, first, last);
  for (let p = part.parent; p !== null; p = p.parent) sum = plus(sum, kind.own(p, first, last));
  return sum;
}

/**
 * The moves in a part, from the top down: when all that is in it goes the same way, that is one move. Otherwise what
 * only goes along with the group is the group's move, and the rest is looked at by itself.
 */
function movesIn(tl: Timeline, kind: Kind, part: Part, taken: Set<Part> = new Set()): Move[] {
  const leaves = part.leaves.filter((leaf) => !taken.has(leaf) && kind.shows(leaf, part));
  if (leaves.length === 0) return [];
  const alike = (a: number[], b: number[], way: number[]): boolean => size(minus(a, b)) <= Math.max(kind.nearly * size(way), kind.least / 2);
  const all = inAll(kind, part);
  /** What each layer does within the part. */
  const inside = leaves.map((leaf) => {
    let sum = all.map(() => 0);
    for (let p: Part | null = leaf; p !== part && p !== null; p = p.parent) sum = plus(sum, kind.own(p, leaf.first, leaf.last));
    return sum;
  });
  const mean = inside.reduce(plus).map((n) => n / inside.length);
  const way = plus(all, mean);
  if (inside.every((one) => alike(one, mean, way)) && (kind.asOne || !isApart(part))) {
    return size(way) >= kind.least ? [{ part, leaves, name: nameOf(tl, part), given: givenName(part.layer) !== null, way }] : [];
  }
  if (isApart(part)) {
    const ways = inside.map((one) => plus(all, one));
    const far = ways.reduce((a, b) => (size(b) > size(a) ? b : a));
    if (size(far) < kind.least) return [];
    const move: Move = { part, leaves, name: nameOf(tl, part), given: givenName(part.layer) !== null, way: far };
    // Those that came first have less of their way left. They go together all the same when they all go in one direction.
    const together = size(way) >= TOGETHER * (ways.reduce((sum, one) => sum + size(one), 0) / ways.length);
    return [kind.asOne && together ? move : { ...move, apart: true }];
  }
  const still = all.map(() => 0);
  const along = size(all) >= kind.least ? leaves.filter((_, i) => alike(inside[i]!, still, all)) : [];
  const rest = new Set([...taken, ...along]);
  const found: Move[] = along.length > 0 ? [{ part, leaves: along, name: givenName(part.layer), given: givenName(part.layer) !== null, way: all }] : [];
  // The letters of a word, the bars of a chart: what the author gave no name, and goes the same way, is one move too.
  for (const move of part.kids.flatMap((kid) => movesIn(tl, kind, kid, rest))) {
    const same = move.given ? undefined : found.find((f) => !f.given && f.leaves !== along && alike(f.way, move.way, f.way));
    if (same === undefined) {
      found.push(move);
      continue;
    }
    same.way = plus(same.way.map((n) => n * same.leaves.length), move.way.map((n) => n * move.leaves.length)).map((n) => n / (same.leaves.length + move.leaves.length));
    same.name = same.name === move.name ? same.name : null;
    same.part = part;
    same.leaves = [...same.leaves, ...move.leaves];
  }
  return found;
}

/** Whether the way from one point to another comes into the picture. */
function crosses(tl: Timeline, from: Point, to: Point): boolean {
  let [enters, leaves] = [0, 1];
  for (const [i, end] of [[0, tl.width], [1, tl.height]] as const) {
    const by = to[i] - from[i];
    if (by === 0) {
      if (from[i] < 0 || from[i] > end) return false;
      continue;
    }
    const [a, b] = [-from[i] / by, (end - from[i]) / by];
    enters = Math.max(enters, Math.min(a, b));
    leaves = Math.min(leaves, Math.max(a, b));
  }
  return enters < leaves;
}

/** The moves between two frames of a scene, for the panel of the first or of the frame `panel`. */
export function movesBetween(stage: Stage, from: number, to: number, panel = from): Moves {
  const { tl } = stage;
  const diagonal = Math.hypot(tl.width, tl.height);
  const see = (part: Part, p: Vec3): Point | null => seenAt(tl, stage.viewOf(part, panel), p);

  /** The middle of a layer's box, in its own coordinates. */
  const boxMiddle = (layer: Layer, frame: number): Vec3 => {
    const box = boxOf(stage, layer, frame);
    return [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, 0];
  };
  /** The parts of a group that say how much it takes up. Where there is a sheet that all else is cut to, that is the sheet. */
  const shownOf = (part: Part, leaves: Set<Part> | null): Part[] => {
    const sheet = part.layer.clip ? part.kids.find((kid) => kid.sheet && (leaves === null || leaves.has(kid))) : undefined;
    return sheet === undefined ? part.kids : [sheet];
  };
  /** What some layers of a group take up, in the group's coordinates, each where it is first seen. */
  const contentOf = (part: Part, leaves: Set<Part> | null): Bounds => around(shownOf(part, leaves).flatMap((kid): Vec3[] => {
    const local = kid.sheet ? identity() : stage.at(kid.first).local(kid.layer, kid.first);
    if (kid.kids.length === 0) {
      if (leaves !== null && !leaves.has(kid)) return [];
      const { x0, y0, x1, y1 } = boxOf(stage, kid.layer, kid.first);
      return ([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]] as Vec3[]).map((p) => transformPoint(local, p));
    }
    const [lo, hi] = contentOf(kid, leaves);
    if (!(lo[0] <= hi[0])) return [];
    return [lo[0], hi[0]].flatMap((x) => [lo[1], hi[1]].flatMap((y) => [lo[2], hi[2]].map((z) => transformPoint(local, [x, y, z]))));
  }));
  const contents = new Map<Part, Bounds>();
  const content = (part: Part): Bounds => {
    let bounds = contents.get(part);
    if (bounds === undefined) contents.set(part, (bounds = contentOf(part, null)));
    return bounds;
  };

  /**
   * The point of a part that says where it is. Growing and turning about a point of its own is something a thing does
   * in its place, wherever in it the point lies. One outside swings it about, and then its middle is what travels.
   */
  const pivotOf = (part: Part, frame: number): Vec3 => {
    const { layer } = part;
    if (part.kids.length === 0) {
      return layer.anchorX >= 0 && layer.anchorX <= 1 && layer.anchorY >= 0 && layer.anchorY <= 1 ? [0, 0, 0] : boxMiddle(layer, frame);
    }
    const [lo, hi] = content(part);
    return lo[0] <= 0 && hi[0] >= 0 && lo[1] <= 0 && hi[1] >= 0 ? [0, 0, 0] : middleOf([lo, hi]);
  };

  const originOf = ({ layer }: Part): Vec3 => tl.scenes.find((s) => s.name === layer.scene)?.origin ?? [0, 0, 0];
  /** From a part's own coordinates to the world. What ignores the camera is not where the scene is in that, and a group with nothing else in it does not say so itself. */
  const worldOf = (part: Part, frame: number, fixed = part.fixed): Mat4 => {
    const world = stage.at(frame).world(part.layer, frame);
    if (!fixed || part.layer.fixed) return world;
    const [x, y, z] = originOf(part);
    return multiply(translation(-x, -y, -z), world);
  };
  const scaleOf = (m: Mat4): number => Math.hypot(m[0]!, m[1]!, m[2]!) * Math.hypot(m[4]!, m[5]!, m[6]!);
  /** The world as a part's group has it: on the first of two frames, or on the last if the group is still too small on the first for anything to travel in it. */
  const groundOf = (part: Part, first: number, last: number): Mat4 => {
    if (part.parent === null) return part.fixed ? identity() : translation(...originOf(part));
    const [a, b] = [first, last].map((f) => worldOf(part.parent!, f, part.fixed)) as [Mat4, Mat4];
    return scaleOf(b) > 4 * scaleOf(a) ? b : a;
  };

  const known = new Map<Part, Map<number, number[]>>();
  const travel: Kind = {
    least: MIN_TRAVEL * diagonal,
    nearly: NEARLY,
    asOne: true,
    shows: () => true,
    own: (part, first, last) => {
      if (part.sheet) return [0, 0];
      let ways = known.get(part);
      if (ways === undefined) known.set(part, (ways = new Map()));
      const key = first * 1e6 + last;
      let way = ways.get(key);
      if (way !== undefined) return way;
      const [a, end] = [first, last].map((f) => transformPoint(stage.at(f).local(part.layer, f), pivotOf(part, f))) as [Vec3, Vec3];
      const by = turned(part.parent?.layer, first, last);
      const b = by === 0 ? end : unturned(end, part.layer, part.parent!.layer, last, by);
      way = [0, 0];
      // Most things stand still, and one that does need not even be in front of the camera.
      if (a.some((n, i) => n !== b[i])) {
        const ground = groundOf(part, first, last);
        const [p, q] = [see(part, transformPoint(ground, a)), see(part, transformPoint(ground, b))];
        // A layer that cannot be placed at both ends has no arrow, and one in it goes by itself.
        if (p !== null && q !== null) way = minus(q, p);
        else if (part.kids.length === 0) way = [NaN, NaN];
      }
      ways.set(key, way);
      return way;
    },
  };

  /** Whether a layer looks the same however it is turned about its middle. */
  const isDisc = ({ layer, first }: Part): boolean => {
    const box = stage.at(first).box(layer);
    return layer.shape?.kind === "ellipse" && Math.abs(box.width - box.height) < 0.01 * box.width && layer.fill?.kind !== "linear" && (layer.stroke?.dash ?? null) === null
      && layer.tracks.trimStart === undefined && layer.tracks.trimEnd === undefined;
  };
  const turn: Kind = {
    least: MIN_TURN,
    nearly: NEARLY_TURNED,
    asOne: false,
    own: ({ layer, sheet }, first, last) => {
      if (sheet) return [0];
      const by = evalTrack(layer.tracks.rotate, last, 0) - evalTrack(layer.tracks.rotate, first, 0);
      return [(Number.isFinite(by) ? by : 0) + turned(layer, first, last)];
    },
    shows: (leaf, part) => {
      if (!isDisc(leaf)) return true;
      if (leaf === part) return false;
      // Off the point the group turns about, a disc shows that it goes round.
      const [lo, hi] = content(part);
      const [x, y] = middleOf(contentOf(part, new Set([leaf])));
      return lo[0] <= 0 && hi[0] >= 0 && lo[1] <= 0 && hi[1] >= 0 && Math.hypot(x, y) > 0.1 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1]);
    },
  };

  /** Where a move starts from: the middle of what moves, where it is first seen; and how far it reaches from there, in pixels. */
  const placeOf = ({ part, leaves }: Move): { at: Point; reach: number } | null => {
    const world = worldOf(part, part.first);
    let bounds: Bounds;
    if (part.kids.length === 0) {
      const { x0, y0, x1, y1 } = boxOf(stage, part.layer, part.first);
      bounds = [[x0, y0, 0], [x1, y1, 0]];
    } else bounds = contentOf(part, new Set(leaves));
    if (turned(part.layer, part.first, part.last) !== 0) {
      // A ring turns about its own middle, wherever the things on it are.
      const far = Math.max(...bounds.flatMap(([x, y]) => [Math.abs(x), Math.abs(y)]));
      bounds = [[-far, -far, 0], [far, far, 0]];
    }
    const middle = middleOf(bounds);
    const at = see(part, transformPoint(world, middle));
    const edge = see(part, transformPoint(world, [bounds[1][0], bounds[1][1], middle[2]]));
    return at === null ? null : { at, reach: edge === null ? 0 : Math.hypot(edge[0] - at[0], edge[1] - at[1]) };
  };
  /** Whether what moves is in the picture at all, where it is first seen or where it is last, by the camera of that time. */
  const isSeen = ({ part, leaves }: Move): boolean => [part.first, part.last].some((frame) => leaves.some(({ layer }) => {
    const at = seenAt(tl, stage.viewOf(layer, frame), transformPoint(stage.at(frame).world(layer, frame), boxMiddle(layer, frame)));
    return at !== null && inFrame(tl, at);
  }));

  interface Mark { names: string[]; label: string | null; line: string; copies: number; part: Part; weight: number; order: number; shown: boolean; from: Point; to: Point | null; degrees: number; reach: number }
  const marks: Mark[] = [];
  /** Whether a move is much the same as that of a mark, wherever the two are. */
  const goAlike = (m: Mark, at: Point, to: Point | null, degrees: number): boolean => {
    if (to === null || m.to === null) return to === null && m.to === null && Math.abs(m.degrees - degrees) <= NEARLY_TURNED * Math.abs(degrees);
    const [way, other] = [minus(m.to, m.from), minus(to, at)];
    return size(minus(way, other)) <= NEARLY * size(way);
  };
  /** Takes a move to the marks, or to one that is already there: in the same place, or of another copy that goes the same way. */
  const mark = (move: Move, { at, reach }: { at: Point; reach: number }, to: Point | null, degrees: number, weight: number, inPicture: boolean): void => {
    const line = lineOf(tl, move.part.layer);
    const copy = marks.find((m) => m.line === line && goAlike(m, at, to, degrees));
    if (copy !== undefined) {
      // One arrow for them all, from the middle of where they are to the middle of where they go. A turn stays on the first of them.
      const mean = (a: Point, b: Point): Point => [0, 1].map((i) => (a[i]! * copy.copies + b[i]!) / (copy.copies + 1)) as Point;
      if (copy.to !== null && to !== null) Object.assign(copy, { from: mean(copy.from, at), to: mean(copy.to, to) });
      copy.copies++;
      copy.weight = Math.max(copy.weight, weight);
      copy.shown ||= inPicture;
      if (copy.label !== move.name) copy.label = null;
      return;
    }
    const close = (a: Point, b: Point): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) <= SAME_PLACE * diagonal;
    const same = marks.find((m) => close(m.from, at) && (to === null ? m.to === null && Math.abs(m.degrees - degrees) <= NEARLY_TURNED * Math.abs(degrees) : m.to !== null && close(m.to, to)));
    const names = move.given ? [move.name!] : [];
    if (same === undefined) {
      if (inPicture || isSeen(move)) marks.push({ names, label: move.name, line, copies: 1, part: move.part, weight, order: marks.length, shown: inPicture, from: at, to, degrees, reach });
      return;
    }
    // A name that the author gave says more than the words of a text or no name at all.
    if (same.names.length === 0 && (names.length > 0 || same.label === null)) Object.assign(same, { label: move.name, part: move.part, from: at, to });
    same.reach = Math.max(same.reach, reach);
    same.names = [...new Set([...same.names, ...names])];
    same.weight = Math.max(same.weight, weight);
  };

  /** The texts whose letters go every way. */
  const apart = new Set<string>();
  const parts = partsBetween(stage, from, to);
  const lost = new Set(parts.flatMap((part) => part.leaves).filter((leaf) => !inAll(travel, leaf).every(Number.isFinite)));
  for (const move of parts.flatMap((part) => movesIn(tl, travel, part, lost))) {
    if (move.apart) {
      if (isSeen(move) && move.name !== null) apart.add(move.name);
      continue;
    }
    const place = placeOf(move);
    const end: Point | null = place && [place.at[0] + move.way[0]!, place.at[1] + move.way[1]!];
    if (place === null || end === null || ![...place.at, ...end].every(Number.isFinite)) continue;
    mark(move, place, end, 0, size(move.way), crosses(tl, place.at, end));
  }
  for (const move of parts.flatMap((part) => movesIn(tl, turn, part))) {
    if (move.apart) {
      if (isSeen(move) && move.name !== null) apart.add(move.name);
      continue;
    }
    const place = placeOf(move);
    if (place === null) continue;
    // Seen from behind, or in a group that is mirrored, it turns the other way.
    const ground = groundOf(move.part, move.part.first, move.part.last);
    const centre = transformPoint(stage.at(move.part.first).local(move.part.layer, move.part.first), pivotOf(move.part, move.part.first));
    const [p, x, y] = [[0, 0], [1, 0], [0, 1]].map(([dx, dy]) => see(move.part, transformPoint(ground, [centre[0] + dx!, centre[1] + dy!, centre[2]])));
    const mirrored = p && x && y ? (x[0] - p[0]) * (y[1] - p[1]) - (x[1] - p[1]) * (y[0] - p[0]) < 0 : false;
    const degrees = move.way[0]! * (mirrored ? -1 : 1);
    mark(move, place, null, degrees, (Math.abs(degrees) * Math.PI * place.reach) / 180, inFrame(tl, place.at));
  }

  // What the author named first, then what goes farthest. Copies that fly apart leave room for others: one of them stands for all.
  const lines = new Map<string, Mark>();
  for (const m of marks) if (!lines.has(m.line)) lines.set(m.line, m);
  const first = (m: Mark): boolean => lines.get(m.line) === m;
  const ranked = [...marks].sort((a, b) => Number(b.names.length > 0) - Number(a.names.length > 0) || Number(first(b)) - Number(first(a)) || b.weight - a.weight);
  const kept = ranked.filter((m) => m.shown).slice(0, MOST);
  const others = ranked.filter((m) => !kept.includes(m));
  kept.sort((a, b) => a.order - b.order);
  /** A label has room for two names. */
  const namesOf = (m: Mark): string => m.names.slice(0, 2).join(", ");
  /** Copies that go different ways have one name, which is said at the first of them. */
  const labelOf = (m: Mark): string | null => {
    const names = namesOf(m);
    if (names === "") return m.label;
    return kept.find((k) => namesOf(k) === names) === m ? names : null;
  };
  const said = new Set(kept.flatMap((m) => [...m.names.slice(0, 2), ...(m.label === null ? [] : [m.label])]));
  const drawn = new Set(kept.map((m) => m.part));
  return {
    arrows: kept.flatMap((m) => (m.to === null ? [] : [{ name: labelOf(m), from: rounded(m.from), to: rounded(m.to) }])),
    turns: kept.flatMap((m) => (m.to !== null ? [] : [{ name: kept.some((k) => k.to !== null && k.part === m.part) ? null : labelOf(m), at: rounded(m.from), degrees: Math.round(m.degrees) + 0, reach: hundredth(m.reach) }])),
    also: {
      names: [...new Set([...kept.flatMap((m) => m.names.slice(2)), ...others.flatMap((m) => m.names), ...apart])].filter((name) => !said.has(name)),
      more: new Set(others.filter((m) => m.names.length === 0 && !drawn.has(m.part)).map((m) => m.part)).size,
    },
  };
}
