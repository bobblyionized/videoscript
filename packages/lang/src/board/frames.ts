/**
 * Which frames of a scene are worth a panel: where few things are on their way,
 * and where the picture is another one than on the panel before.
 */
import { isMove } from "../timeline/color.js";
import { evalEase } from "../timeline/easing.js";
import type { ColorKey, ColorTrack, EaseSpec, Key, Track } from "../timeline/ir.js";
import { transformPoint } from "../timeline/mat.js";
import { frameRecipe, type DrawLayer, type FrameRecipe } from "../timeline/recipe.js";
import type { Picture } from "../timeline/picture.js";
import { areaOf, outlineIn, seenAt, type Corner, type Stage } from "./stage.js";

/** A pose for so many seconds of a scene, and so many at most. */
const SECONDS_A_POSE = 2.5;
const MOST_POSES = 5;
/** A calm moment is looked for a little past the middle of a stretch, where things have usually arrived... */
const POSE = 0.6;
/** ...and in this part of it: what is calm near the ends is on the pictures before and after. */
const MIDDLE = [0.25, 0.85] as const;
/** So near to where it starts from or goes to, as a part of its way, a thing stands still for the eye. */
const RESTS = 0.02;

/** From where to where, as parts of its time, a move is on its way: a spring is there long before its last swing is over. */
function onTheWay(ease: EaseSpec | undefined): [number, number] {
  if (ease === undefined) return [RESTS, 1 - RESTS];
  const steps = 100;
  let leaves = 0;
  while (leaves < steps && Math.abs(evalEase(ease, (leaves + 1) / steps)) <= RESTS) leaves++;
  let arrives = steps;
  while (arrives > leaves && Math.abs(1 - evalEase(ease, (arrives - 1) / steps)) <= RESTS) arrives--;
  return [leaves / steps, arrives / steps];
}

/** Of the finish the pencil drawing has the grade only: the flash, the vignette, the grain and the split hide a layout and are left out of it (see the engine's finish pass, which decides this). */
const GRADE = ["exposure", "contrast", "saturation", "temperature"] as const;

/** How many things are on their way on each frame of a scene, from its first: layers and groups, the camera, the grade, the palette. Each counts once, whatever about it changes. */
export function busyFrames(stage: Stage): number[] {
  const { tl, first, last } = stage;
  const busy = new Array<number>(last - first + 1).fill(0);
  const counted = new Array<number>(busy.length).fill(-1);
  const ways = new Map<string, [number, number]>();
  const wayOf = (ease: EaseSpec | undefined): [number, number] => {
    const name = JSON.stringify(ease) ?? "";
    let way = ways.get(name);
    if (way === undefined) ways.set(name, (way = onTheWay(ease)));
    return way;
  };
  type AnyKey = Key | ColorKey;
  /** The way from one key to the next; 0 when there is none: a cut has nothing between its two values. That of a colour has no direction, and no number. */
  const step = (a: AnyKey | undefined, b: AnyKey | undefined): number => (b === undefined || !isMove(a, b) ? 0 : "v" in a! && "v" in b ? b.v - a.v : NaN);

  let thing = 0;
  const count = (tracks: (Track | ColorTrack | undefined)[], from: number, to: number, partOf = false): void => {
    if (!partOf) thing++;
    for (const track of tracks) {
      const keys: readonly AnyKey[] = track?.keys ?? [];
      for (let i = 1; i < keys.length; i++) {
        const [a, b] = [keys[i - 1]!, keys[i]!];
        if (b.f <= from || a.f >= to || step(a, b) === 0) continue;
        const [leaves, arrives] = wayOf(b.ease);
        let start = a.f + leaves * (b.f - a.f);
        let end = a.f + arrives * (b.f - a.f);
        // A move at one speed that goes straight on at a key does not rest there: a long way is often written as many short ones.
        if (b.ease === undefined || (b.ease.kind === "bezier" && b.ease.p[0] === b.ease.p[1] && b.ease.p[2] === b.ease.p[3])) {
          if (step(keys[i - 2], a) * step(a, b) > 0) start = a.f - 0.5;
          if (step(b, keys[i + 1]) * step(a, b) > 0) end = b.f + 0.5;
        }
        for (let f = Math.max(from, Math.floor(start) + 1); f <= to && f < end; f++) {
          if (counted[f - first] === thing) continue;
          counted[f - first] = thing;
          busy[f - first]!++;
        }
      }
    }
  };
  for (const layer of tl.layers) {
    const life = stage.life.get(layer.id)!;
    // The pieces of a text come right after it, and are one thing with it, however many letters fly in.
    count([...Object.values(layer.tracks), ...Object.values(layer.colors)], life.first, life.last, layer.of !== null);
  }
  count(Object.values(stage.colorTracks), first, last);
  count(Object.values(stage.cameraTracks), first, last);
  count(GRADE.map((name) => stage.finishTracks[name]), first, last);
  return busy;
}

/** Frames from `from` up to before `to`, in order: that many equal stretches, and of each the calmest near where it would fall. `busy` is what `busyFrames` says of the scene that they are in. */
export function calmFrames({ first, last }: Stage, busy: readonly number[], from: number, to: number, count: number): number[] {
  const stretch = (to - from) / count;
  const end = Math.min(last, to - 1);
  const calm: number[] = [];
  for (let i = 0; i < count; i++) {
    const start = from + i * stretch;
    const middle = Math.min(end, Math.round(start + POSE * stretch));
    let best = middle;
    /** Fewer things on their way, then nearer, then later: what has just arrived says more than what is about to leave. */
    const better = (f: number): boolean => {
      const [now, then] = [busy[f - first]!, busy[best - first]!];
      if (now !== then) return now < then;
      const [near, far] = [Math.abs(f - middle), Math.abs(best - middle)];
      return near !== far ? near < far : f > best;
    };
    const until = Math.min(end, Math.floor(start + MIDDLE[1] * stretch));
    for (let f = Math.ceil(start + MIDDLE[0] * stretch); f <= until; f++) if (better(f)) best = f;
    if (calm.length === 0 || best > calm[calm.length - 1]!) calm.push(best);
  }
  return calm;
}

/** The pose frames of a scene, in order: one for each stretch of about two and a half seconds. */
export function poseFrames(stage: Stage): number[] {
  const { tl, first, last } = stage;
  const count = Math.min(MOST_POSES, Math.max(1, Math.round((last + 1 - first) / tl.fps / SECONDS_A_POSE)));
  return calmFrames(stage, busyFrames(stage), first, last + 1, count);
}

/** What is moved by less than this part of the frame's diagonal looks the same: on a panel it is about a pixel. */
const SAME_PLACE = 0.002;
/** So much of an opacity, a colour or a grade cannot be told apart either. */
const SAME_SHADE = 0.03;
const SAME_TRIM = 0.01;

const differs = (x: number, y: number, by: number): boolean => Math.abs(x - y) > by;

/**
 * Whether two frames give the same drawing. It counts what the pencil shows and nothing else, or a scene would get a
 * second panel that is the same picture: no motion blur, nothing of the finish but the grade, and no difference that
 * is too small to be seen on a panel.
 */
export function looksTheSame(stage: Stage, a: FrameRecipe, b: FrameRecipe): boolean {
  const { tl } = stage;
  if (GRADE.some((name) => differs(a.finish[name], b.finish[name], SAME_SHADE))) return false;

  return samePicture(a.picture, b.picture, SAME_PLACE * Math.hypot(tl.width, tl.height));
}

/** The same for two pictures of one group, or of the whole frame, in which a thing may be out of place by `least` pixels. */
function samePicture(a: Picture, b: Picture, least: number): boolean {
  /** The corners of what is seen of a layer; null when nothing is. */
  const seen = (picture: Picture, draw: DrawLayer): Corner[] | null => {
    if (!(draw.opacity > SAME_SHADE)) return null;
    if (draw.kind === "backdrop") return [];
    const outline = outlineIn(picture, picture.camera.viewProj, draw.model, { x0: 0, y0: 0, x1: draw.width, y1: draw.height });
    return outline.length === 0 ? null : outline;
  };
  /** The layers with the masks on them: a mask that moves shows as much as what it covers. */
  const all = (picture: Picture): DrawLayer[] => picture.layers.flatMap((draw) => [draw, ...(draw.mask === null ? [] : [draw.mask.layer])]);
  const shown = (picture: Picture) => all(picture).flatMap((draw) => {
    const outline = seen(picture, draw);
    return outline === null ? [] : [{ draw, outline }];
  });
  const [inA, inB] = [shown(a), shown(b)];
  const [allA, allB] = [new Map(all(a).map((l) => [l.id, l] as const)), new Map(all(b).map((l) => [l.id, l] as const))];

  /** Whether everything that `from` shows is as good as in the same place in `to`, and in the same shade. */
  const keeps = (from: ReturnType<typeof shown>, to: Picture, others: Map<string, DrawLayer>): boolean => from.every(({ draw, outline }) => {
    const other = others.get(draw.id);
    if (other === undefined || differs(draw.opacity, other.opacity, SAME_SHADE)) return false;
    if (draw.fill?.kind === "solid" && other.fill?.kind === "solid" && draw.fill.color.some((c, i) => differs(c, (other.fill as { color: number[] }).color[i]!, SAME_SHADE))) return false;
    if ((draw.trim ?? [0, 1]).some((t, i) => differs(t, (other.trim ?? [0, 1])[i]!, SAME_TRIM))) return false;
    if (draw.shape?.kind === "rect" && other.shape?.kind === "rect" && differs(draw.shape.radius, other.shape.radius, least)) return false;
    // An edge that has come farther, and letters that are others now.
    if (draw.edges?.length !== other.edges?.length || draw.edges?.some((edge, i) => differs(edge.d, other.edges![i]!.d, least))) return false;
    if (draw.shape?.kind === "glyphs" && other.shape?.kind === "glyphs" && draw.shape !== other.shape && draw.shape.glyphs.map(({ g }) => g).join() !== other.shape.glyphs.map(({ g }) => g).join()) return false;
    if (differs(draw.picture?.clip?.at.radius ?? 0, other.picture?.clip?.at.radius ?? 0, least)) return false;
    // The same points of the layer, as the other frame has them. A box that has grown has them farther out.
    const [sx, sy] = [draw.width > 0 ? other.width / draw.width : 1, draw.height > 0 ? other.height / draw.height : 1];
    return outline.every(({ u, v, x, y }) => {
      const at = seenAt(to, to.camera.viewProj, transformPoint(other.model, [u * sx, v * sy, 0]));
      return at !== null && Math.hypot(at[0] - x, at[1] - y) <= least;
    });
  });
  if (!keeps(inA, b, allB) || !keeps(inB, a, allA)) return false;

  // What lies over what: the same layers, one drawn before the other on one frame and after it on the other.
  const [idsA, idsB] = [inA.map((s) => s.draw.id), inB.map((s) => s.draw.id)];
  const [inBoth, there] = [new Set(idsB), new Set(idsA)];
  const order = idsB.filter((id) => there.has(id));
  if (!idsA.filter((id) => inBoth.has(id)).every((id, i) => id === order[i])) return false;

  // And what is in the pictures among them. A small picture may be off by more of its own pixels.
  return inA.every(({ draw }) => {
    const other = allB.get(draw.id)?.picture;
    if (draw.picture === null || other === null || other === undefined) return draw.picture === (other ?? null);
    const whole = outlineIn(a, a.camera.viewProj, draw.model, { x0: 0, y0: 0, x1: draw.width, y1: draw.height }, true);
    const size = Math.sqrt(areaOf(whole) / (draw.width * draw.height));
    return samePicture(draw.picture, other, size > 0 && Number.isFinite(size) ? least / size : least);
  });
}

/** The picture of a frame. */
export const recipeAt = (stage: Stage, frame: number): FrameRecipe => frameRecipe(stage.tl, frame);
