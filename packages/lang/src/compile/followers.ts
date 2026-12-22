/**
 * What goes to where something is: from the names in a `pos` or a `look` to numbers.
 *
 * Built on crossings.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It is done when everything else is known of every
 * element, because what is named may be written after the line that names it, may
 * move, and may go to something by its name itself. Each is settled after those
 * that it goes by.
 *
 * Where a place stands still for as long as a line has to do with it, its
 * numbers are put in for the name, and all is as if they had been written
 * there. Where it moves, what goes to it has a key on every frame: on the way
 * from one place to another it is the mix of where both are at that moment.
 */
import type { IdentValue } from "../syntax/ast.js";
import { evalEase } from "../timeline/easing.js";
import type { EaseSpec, Layer, Stop, Trip } from "../timeline/ir.js";
import type { Vec3 } from "../timeline/mat.js";
import { evalTrack } from "../timeline/tracks.js";
import { Crossings } from "./crossings.js";
import type { Led } from "./elements.js";
import { from as farFrom, goalOf, numbersOf, outwards, within, type Aim, type Goal, type Setting } from "./goals.js";
import { copyTrack, hold, lineThrough, type Motion, type Spot } from "./motion.js";
import { PLACE_TRACKS } from "./properties.js";
import { EPS, round, type Block } from "./times.js";
import { tidy } from "./units.js";

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** The frame that a time is seen from: by what comes after it, and by what leads up to it. They are two where something jumps. */
const after = (t: number): number => Math.floor(t + EPS);
const before = (t: number): number => Math.ceil(t - EPS) - 1;
/** Whether two places are one: a box is measured to a thousandth of a pixel, and what turns about its middle does so about nearly that. */
const isSame = (a: Vec3, b: Vec3): boolean => a.every((v, i) => Math.abs(v - b[i]!) < 1e-3);
/** Whether it is as good as no jump from one place to another, so that the blur of the frame need not end at a cut there. */
const isNear = (a: Vec3, b: Vec3): boolean => a.every((v, i) => Math.abs(v - b[i]!) < 1e-2);

/** Where a place is when it stands there all the time from one moment to another. Null when it moves, or when there is no telling. */
function standing({ at, sides, moves }: Goal, from: number, to: number): Vec3 | null {
  const here = at(from, after(from));
  const isHere = (t: number, frame: number): boolean => {
    const p = at(t, frame);
    return p !== null && isSame(p, here!);
  };
  if (here === null || !isHere(to, before(to))) return null;
  for (const [start, end] of within(moves, from, to)) {
    for (let f = Math.max(Math.ceil(start - EPS), after(from) + 1); f <= Math.ceil(end) && f < to - EPS; f++) if (!isHere(f, f) || (sides && !isHere(f, f - 1))) return null;
  }
  return here;
}

/** A part of a way, from one time to another. */
interface Leg {
  from: number;
  to: number;
  /** The place that it stays at, or the two that it is between. */
  of: readonly [Spot, Spot?];
  /** Where it is at time `t`, on that side of a jump that `frame` is on. */
  at: Goal["at"];
  /** Whether it can jump on a frame. */
  sides: boolean;
  /** The key that all of it comes to when what it goes by stands still; null when that moves. */
  still(): { v: Vec3; ease: EaseSpec } | null;
}

/** Leaves out which places those are. */
type Way = Omit<Leg, "of">;

const stay = (goal: Goal, from: number, to: number): Way => ({
  from, to, at: goal.at, sides: goal.sides,
  still: () => {
    const v = standing(goal, from, to);
    return v && { v, ease: hold() };
  },
});

/** How far a move has come. One in steps stands still for as long as the shutter is open (see `evalTrackFrom`). */
const wayAt = (ease: EaseSpec, from: number, to: number) => (t: number, frame: number): number =>
  evalEase(ease, clamp(((ease.kind === "steps" ? frame : t) - from) / (to - from), 0, 1));

function step(a: Goal, b: Goal, ease: EaseSpec, from: number, to: number): Way {
  if (a === b) return stay(a, from, to);
  const way = wayAt(ease, from, to);
  return {
    from, to, sides: a.sides || b.sides || ease.kind === "steps",
    at: (t, frame) => {
      const [p, q, u] = [a.at(t, frame), b.at(t, frame), way(t, frame)];
      return p && q && [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
    },
    still: () => {
      const v = standing(a, from, to) && standing(b, from, to);
      return v && { v, ease };
    },
  };
}

/** The way along a smooth line, which is another one on every frame. */
function along(goals: readonly Goal[], ease: EaseSpec, from: number, to: number): Way {
  const way = wayAt(ease, from, to);
  return {
    from, to, sides: ease.kind === "steps" || goals.some(({ sides }) => sides), still: () => null,
    at: (t, frame) => {
      const places = goals.map((goal) => goal.at(t, frame));
      if (!places.every((place) => place !== null)) return null;
      const { at, points } = lineThrough(places);
      const keys = [{ f: 0, v: way(t, frame) }];
      const on = (axis: 0 | 1 | 2): number => evalTrack({ keys, curve: { at, v: points.map((point) => point[axis]!) } }, 0, 0);
      return [on(0), on(1), on(2)];
    },
  };
}

/** For how long a line says where something is: from when on; and until the next one does, if there is one. */
interface Reach {
  from: number;
  until: number;
  /** When nobody sees it any more. */
  end: number;
}

/** The way of a line, leg by leg, with the times that its keys would have on a track (see `write` in motion.ts). `goals` has one for each of its places. */
function legsOf({ keys, places, stmt }: Motion, goals: readonly Goal[], { from, until, end }: Reach): Leg[] {
  const legs: Leg[] = [];
  const [first, last] = [goals[0]!, goals[goals.length - 1]!];
  const [begin, finish] = [places![0]!, places![places!.length - 1]!];
  // A line that ends where it began goes on from there, wherever that is.
  const goesOn = begin === finish || isOneSpot(begin, finish);
  const size = stmt.chain.smooth ? 2 : goals.length;
  let start = from;
  for (let i = 0; i < keys.length; i += size) {
    const next = keys[i + size]?.f;
    const over = next === undefined ? until : goesOn ? next : Math.min(round(next), next);
    let t = Math.min(Math.max(keys[i]!.f, start), over);
    legs.push({ ...stay(first, start, t), of: [begin] });
    for (let j = 1; j < size; j++) {
      const [to, ease] = [Math.min(keys[i + j]!.f, over), keys[i + j]!.ease!];
      const [a, b] = [places![j - 1]!, places![j]!];
      legs.push(stmt.chain.smooth ? { ...along(goals, ease, t, to), of: [begin, finish] } : { ...step(goals[j - 1]!, goals[j]!, ease, t, to), of: a === b ? [a] : [a, b] });
      t = to;
    }
    legs.push({ ...stay(last, t, Math.min(over, end)), of: [finish] });
    start = over;
  }
  return legs;
}

/** The middle between two sides of a box. One that is off the point that a thing turns about by no more than the box may be is that point. */
const middleOf = (from: number, size: number): number => {
  const middle = tidy(from + size / 2);
  return Math.abs(middle) < 2e-3 ? 0 : middle;
};

const isOneSpot = (a: Spot, b: Spot): boolean =>
  a.name?.name === b.name?.name && a.at.every((v, i) => (v ?? 0) === (b.at[i] ?? 0)) && a.share.every((v, i) => v === b.share[i]);

/** The keys of a way, up to when nobody sees it any more. */
function keysOf(legs: readonly Leg[], end: number): { f: number; v: Vec3; ease: EaseSpec | undefined; again: "cut" | undefined }[] {
  const keys: ReturnType<typeof keysOf> = [];
  const put = (f: number, v: Vec3 | null, ease?: EaseSpec): void => {
    if (v !== null) keys.push({ f, v, ease, again: undefined });
  };
  /** Has it be somewhere at once, if it is not there already. What a frame shows is what comes after a jump on it, however small that is. */
  const jump = (f: number, v: Vec3 | null): void => {
    const last = keys[keys.length - 1];
    if (v === null) return;
    if (last === undefined) keys.push({ f, v, ease: undefined, again: undefined });
    else if (!isNear(last.v, v)) keys.push({ f, v, ease: undefined, again: "cut" });
    else if (last.f === f && last.ease?.kind !== "hold") last.v = v;
  };
  for (const { from, to, at, sides, still } of legs) {
    if (to <= from + EPS || from >= end - EPS) continue;
    jump(from, at(from, after(from)));
    const one = still();
    if (one !== null) {
      put(to, one.v, one.ease);
      continue;
    }
    const last = Math.min(to, end);
    for (let f = after(from) + 1; f < last - EPS; f++) {
      if (sides) put(f, at(f, f - 1));
      if (sides) jump(f, at(f, f));
      else put(f, at(f, f));
    }
    put(last, at(last, before(last)));
  }
  return keys;
}

/** How many ways of one thing are noted for `vs explain`: a loop can have any number, which would tell nobody anything. */
const MOST_TRIPS = 500;

/** How far to a side or down, in pixels and a share of the panel, as it would be written. */
const far = (px: number, share: number): string => {
  const [pixels, percent] = [`${tidy(px)}px`, `${tidy(share * 100)}%`];
  return share === 0 ? pixels : px === 0 ? percent : `(${percent} + ${pixels})`;
};

/** A place as it would be written. An element in a copy has the ID of that one. */
function stopOf(spot: Spot, aims: ReadonlyMap<Spot, Aim>): Stop {
  const { name, at: [x, y, z], share } = spot;
  const aim = aims.get(spot);
  const isThere = aim !== undefined && [x, y, z ?? 0, ...share].every((v) => v === 0);
  const numbers = [far(x, share[0]), far(y, share[1]), ...(z === null ? [] : [far(z, 0)])].join(" ");
  if (aim === undefined || name === null) return { by: numbers };
  const by = isThere ? {} : { by: /^[-(]/.test(numbers) ? numbers : `+${numbers}` };
  const { id } = aim.layer;
  return { of: id.endsWith(name.name) ? id : `${id}${/\.\d+$/.exec(name.name)?.[0] ?? ""}`, ...by };
}

/** Something that has its place from others, and those of them that have theirs in the same way. */
interface Node {
  layer: Layer;
  needs: readonly Layer[];
  settle(): void;
}

/** Who goes to something by its name: an element, or the camera of a scene or of the piece. */
interface Goer {
  led: Layer | null;
  scene: string | null;
  /** How deep in the space a place is that is written without a third number. */
  depth: number;
}

export class Followers extends Crossings {
  private setting: Setting | undefined;

  /** Gives everything that goes to something by its name its place. `turns` says how the camera is turned, in a scene or by the piece. */
  protected settleLed(turns: Setting["turns"]): void {
    const { byId } = this.tree;
    this.setting = { width: this.width, height: this.height, fps: this.fps, sources: this.sources, byId, scenes: this.scenes.map(({ info }) => info), turns, seen: new Map() };
    const nodes = new Map<Layer, Node>();
    /** What each of them goes to, as it is written and with all that is around it. */
    const named = new Map<Layer, { m: Motion; name: IdentValue; around: readonly Layer[] }[]>();
    for (const led of this.led) {
      const { layer } = led;
      const goer: Goer = { led: layer, scene: layer.scene, depth: 0 };
      const aims = new Map<Spot, Aim>();
      const motions = this.aimed(led.motions, goer, aims);
      const names = motions.flatMap((m) => [...new Set(m.places)].flatMap(({ name }, i, all) => (name === null ? [] : [{ m, name, around: outwards(aims.get(all[i]!)!.layer, byId) }])));
      named.set(layer, names);
      nodes.set(layer, { layer, needs: [...names.flatMap(({ around }) => around), ...outwards(layer, byId).slice(1)], settle: () => this.settle(led, motions, goer, aims) });
    }
    for (const one of this.homes) if (nodes.has(one.what)) nodes.set(one.home, { layer: one.home, needs: [one.what], settle: () => this.handOn([one]) });

    const done = new Set<Node>();
    for (const first of nodes.values()) {
      /** The way to the one that is being looked at, with how many of the needs of each have been gone through. A long row of them is no deeper than a short one. */
      const open: { node: Node; next: number }[] = done.has(first) ? [] : [{ node: first, next: 0 }];
      while (open.length > 0) {
        const at = open[open.length - 1]!;
        const need = at.node.needs[at.next++];
        if (need === undefined) {
          if (!done.has(at.node)) at.node.settle();
          done.add(at.node);
          open.pop();
          continue;
        }
        const node = nodes.get(need);
        if (node === undefined || done.has(node)) continue;
        const ring = open.findIndex((one) => one.node === node);
        if (ring < 0) open.push({ node, next: 0 });
        else {
          const members = open.slice(ring).map((one) => one.node);
          this.goRound(members.map(({ layer }) => layer), named);
          for (const member of members) done.add(member);
        }
      }
    }
  }

  /** Reports a ring of names: once, with the first name in the file that is a part of it. */
  private goRound(ring: readonly Layer[], named: ReadonlyMap<Layer, readonly { m: Motion; name: IdentValue; around: readonly Layer[] }[]>): void {
    for (const { layer } of this.led) {
      if (!ring.includes(layer)) continue;
      const one = named.get(layer)!.find(({ around }) => around.some((other) => ring.includes(other)));
      // It is only in a group that is.
      if (one === undefined) continue;
      const { m: { stmt }, name: { name, span }, around } = one;
      this.findings.back(stmt.span, stmt.copy);
      this.report("E309", span, around[0] === layer ? "an element cannot go to where it is itself"
        : around.includes(layer) ? `"${name}" is in this element and goes wherever that goes`
        : `"${name}" goes to where this element goes, so neither of them has a place to begin with: write one of the two in numbers`);
      return;
    }
  }

  /** The lines whose names all stand for something that can be gone to. What that is, is put in `aims`. */
  private aimed(motions: readonly Motion[], goer: Goer, aims: Map<Spot, Aim>): readonly Motion[] {
    return motions.filter((m) => {
      for (const spot of new Set(m.places)) {
        if (spot.name === null) continue;
        this.findings.back(m.stmt.span, m.stmt.copy);
        const aim = this.aim(spot.name, m, goer);
        if (aim === undefined) return false;
        aims.set(spot, aim);
      }
      return true;
    });
  }

  private aim(name: IdentValue, { stmt, name: what }: Motion, { led, scene }: Goer): Aim | undefined {
    const place = this.placeNamed(name, stmt, what, true);
    if (place === undefined) return undefined;
    const { layer, box } = place;
    const who = led === null ? "the camera" : "this element";
    let problem: string | undefined;
    if (layer.scene !== null && layer.scene !== scene) {
      problem = scene === null ? `"${name.name}" is in the scene "${layer.scene}", and ${who} is outside of all scenes: write this "${what}" in that scene`
        : `"${name.name}" is in another scene, "${layer.scene}": ${who} can go to what is in its own scene, or outside of all`;
    } else if (layer.fixed && led === null) problem = `"${name.name}" is fixed: it ignores the camera, which cannot look at it for that reason`;
    else if (led !== null && layer.fixed !== led.fixed) {
      const [one, other] = layer.fixed ? [`"${name.name}"`, "this element"] : ["this element", `"${name.name}"`];
      problem = `${one} is fixed and ignores the camera, and ${other} does not, so they have no space in common: write "fixed on" for both of them, or for neither`;
    }
    if (problem !== undefined) {
      this.report("E309", name.span, problem);
      return undefined;
    }
    return { layer, middle: this.changes(place) ? null : [middleOf(box.x, box.w), middleOf(box.y, box.h)] };
  }

  private settle({ layer, block, added, atRest }: Led, motions: readonly Motion[], goer: Goer, aims: ReadonlyMap<Spot, Aim>): void {
    const trips: Trip[] = [];
    const tracks = this.tracksOf(this.numbered(motions, goer, aims, block, trips), PLACE_TRACKS, block, atRest, added);
    if (trips.length <= MOST_TRIPS && Object.hasOwn(this.statements, layer.id)) this.statements[layer.id]!.goes = trips;
    const { posZ } = tracks;
    if (posZ !== undefined && posZ.moves === undefined && (posZ.curve?.v ?? posZ.keys.map(({ v }) => v)).every((v) => v === 0)) delete tracks.posZ;
    layer.tracks = { ...tracks, ...layer.tracks };
    for (const over of this.laid.get(layer) ?? []) for (const [name, track] of Object.entries(tracks)) over.tracks[name] = copyTrack(track);
  }

  /** What the camera does in a scene, or in the piece, with numbers in its `look` where there are names. */
  protected lookingAt(motions: readonly Motion[], block: Block): readonly Motion[] {
    if (motions.every((m) => m.places === undefined)) return motions;
    const { info } = block.scene ?? {};
    const goer: Goer = { led: null, scene: info?.name ?? null, depth: info?.origin[2] ?? 0 };
    const aims = new Map<Spot, Aim>();
    const looks = this.aimed(motions.filter((m) => m.name === "look"), goer, aims);
    const trips: Trip[] = [];
    const all = [...motions.filter((m) => m.name !== "look"), ...this.numbered(looks, goer, aims, block, trips)];
    if (looks.length > 0) {
      const id = `${goer.scene ?? ""}/look`;
      this.statement(id, looks[0]!.stmt, block.start, block.end);
      if (trips.length <= MOST_TRIPS) this.statements[id]!.goes = trips;
    }
    return all;
  }

  /** The lines on one property with numbers for the names in them, in the order of time. Its ways go into `trips`: more than are of use to anybody are not all there. */
  private numbered(motions: readonly Motion[], { led, depth }: Goer, aims: ReadonlyMap<Spot, Aim>, block: Block, trips: Trip[]): Motion[] {
    const setting = this.setting!;
    /** When a line begins to say where it is, if others have done so before. */
    const begins = ({ step, t0 }: Motion): number => (step ? round(t0) : Math.min(round(t0), t0));
    const row = this.inOrder(motions);
    // Something that has been to a thing that is far away comes back from there, also when it is only told how far to the side and how far down.
    const third = row.find(({ places }) => places !== undefined)?.tracks[2];
    const withDepth = (m: Motion): Motion => {
      const { tracks, keys, curve } = m;
      if (third === undefined || tracks.includes(third)) return m;
      const deep = (v: readonly number[]): number[] => [...v, depth];
      return { ...m, tracks: [...tracks, third], ...(curve === undefined ? { keys: keys.map((key) => ({ ...key, v: deep(key.v) })) } : { curve: { ...curve, points: curve.points.map(deep) } }) };
    };
    const note = (start: number, end: number, at: Stop, to?: Stop): void => {
      const last = trips[trips.length - 1];
      if (end <= start + EPS || trips.length > MOST_TRIPS) return;
      if (to === undefined && last !== undefined && last.to === undefined && last.at.of === at.of && last.at.by === at.by) last.end = tidy(end);
      else trips.push({ start: tidy(start), end: tidy(end), at, ...(to && { to }) });
    };
    return row.flatMap((m, nth): Motion[] => {
      const { places, ...rest } = m;
      const next = row[nth + 1];
      const reach: Reach = { from: nth > 0 || m.step ? begins(m) : block.start, until: next === undefined ? Infinity : begins(next), end: block.end };
      if (places === undefined) {
        note(reach.from, Math.min(reach.until, reach.end), {});
        return [withDepth(m)];
      }
      const goals = new Map([...new Set(places)].map((spot): [Spot, Goal] => {
        const [x, y, z] = spot.at;
        const aim = aims.get(spot);
        const numbers = numbersOf([x, y, z ?? (aim === undefined ? depth : 0)], spot.share, led, setting);
        if (aim === undefined) return [spot, numbers];
        const goal = goalOf(aim, led, setting);
        return [spot, x === 0 && y === 0 && !z && spot.share.every((v) => v === 0) ? goal : farFrom(goal, numbers)];
      }));
      const all = places.map((spot) => goals.get(spot)!);
      const legs = legsOf(m, all, reach);
      const stops = new Map(places.map((spot) => [spot, stopOf(spot, aims)]));
      for (const { from, to, of: [a, b] } of legs.slice(0, MOST_TRIPS + 2)) note(from, Math.min(to, reach.end), stops.get(a)!, b && stops.get(b)!);
      /** A place as a key has it: with nothing for the shares of a panel, which are pixels by now. */
      const values = (place: Vec3): number[] => m.tracks.map((_, i) => tidy(place[i] ?? 0) + 0);

      const still = all.map((goal) => standing(goal, reach.from, Math.max(reach.from, Math.min(reach.until, reach.end))));
      if (still.every((place) => place !== null)) {
        const points = still.map(values);
        if (m.stmt.chain.smooth) return [{ ...rest, curve: lineThrough(points) }];
        return [{ ...rest, keys: m.keys.map((key, i) => ({ ...key, v: points[i % points.length]!, again: key.again && "cut" })) }];
      }
      const keys = keysOf(legs, reach.end).map((key) => ({ ...key, v: values(key.v) }));
      if (!this.room(m.stmt.span, keys.length, m.tracks.length)) return [];
      if (keys.length === 0) keys.push({ f: reach.from, v: values([0, 0, 0]), ease: undefined, again: undefined });
      return [{ ...rest, keys, along: true }];
    });
  }
}
