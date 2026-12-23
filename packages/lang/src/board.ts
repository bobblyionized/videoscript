/**
 * The storyboard: which frames of a piece become panels, and what each panel
 * says. A panel is plain data. Drawing it is the engine's business.
 *
 * Each scene gives one to seven panels: a pose for each two and a half seconds
 * of it, taken where few things are on their way, and its first and its last
 * frame. A panel that looks the same as the one before it is left out. A moment
 * that the script has a note for has a panel in any case, with the note, and the
 * poses are for the long stretches between such moments. What a panel says of
 * motion is what happens from it until the next one: the arrows show what travels
 * and turns, and words say what the camera does.
 *
 * What two scenes look like while one goes over into the other says nothing of
 * either, and a drawing of it is a smear. So none is taken from there unasked: a
 * scene begins where the transition into it is over, and its first panel has the
 * name of that.
 */
import { cameraWords } from "./board/camera.js";
import { changesBetween } from "./board/changes.js";
import { looksTheSame, poseFrames, recipeAt } from "./board/frames.js";
import { VISIBLE, movesBetween, type Moves } from "./board/moves.js";
import { areaOf, outlineOf, stageOf, wholeFrames, type Span, type Stage } from "./board/stage.js";
import { isMove } from "./timeline/color.js";
import type { ColorTrack, Layer, SceneInfo, Timeline, Track } from "./timeline/ir.js";
import { isDecorative, isOver } from "./timeline/placement.js";
import { tracksOfEffects, tracksOfLayer } from "./timeline/tracks.js";

export interface Panel extends Moves {
  /** Name of the scene. */
  scene: string;
  /** Place of the panel in the whole board, from 0. */
  index: number;
  /** The timeline frame the panel shows, and when that is: `1.75s`. */
  frame: number;
  time: string;
  label: "pose" | "start" | "end";
  /** On the first panel of a scene: how the one before goes over into it, and how long that takes. */
  transition: { name: string; time: string } | null;
  /** The scene's caption, the same on each of its panels. `texts` are the words that can be seen during the scene. */
  caption: { title: string; time: string; intent: string | null; notes: string[]; texts: string[] };
  /** What the script says of just this moment. Only when it does. */
  notes?: string[];
  /** What the camera does until the next panel: `pushes in`, `pans left`. Two at most, and none when it stands still. */
  camera: string[];
  /** What comes and goes until then, by the lines that say so: `Loop: in scatter by letter`. */
  changes: string[];
}

/** A text is looked for on no more frames of a scene than this. */
const LOOKS = 24;
/** Of a text so much must lie in the picture, or it must take up so much of the picture. */
const PART_OF_TEXT = 0.25;
const PART_OF_FRAME = 0.1;
/** Smaller than this part of the picture nobody can read it, or it is seen from its edge. */
const SPECK = 2e-5;
/** So many texts of one or two characters are a dial's figures or a word's letters, and one entry. */
const MANY = 3;

/** Whether the words of a layer can be seen on a frame. `pieces` are the layers that draw them: a text in several is a group, and what is seen of it is what is seen of them. */
function isSeen(stage: Stage, layer: Layer, pieces: Layer[], frame: number): boolean {
  if (!(stage.at(frame).opacity(layer) >= VISIBLE)) return false;
  const { tl } = stage;
  /** How much of the pieces there is on the picture, and how much in all. */
  const [inside, all] = [false, true].map((whole) => pieces.reduce((sum, piece) => sum + areaOf(outlineOf(tl, stage.at(frame), stage.parentOf, stage.viewOf(piece, frame), piece, frame, whole)), 0)) as [number, number];
  const picture = tl.width * tl.height;
  return inside > SPECK * picture && (inside >= PART_OF_TEXT * all || inside >= PART_OF_FRAME * picture);
}

/**
 * The words that can be seen during the scene, in source order, each once, whether or not a panel shows them; not those that
 * nobody has to read. A text is looked for on the frames where something about it is decided: its first and last, where it, its groups or the camera
 * arrive somewhere, and halfway between those.
 */
function textsDuring(stage: Stage): string[] {
  const cameraKeys = keyFrames(Object.values(stage.cameraTracks));
  const seen = stage.tl.layers.filter((layer) => {
    // The words of a piece are in those of the text it is a piece of.
    if (layer.of !== null || layer.words === null || layer.words.trim() === "" || isDecorative(stage.tl, layer)) return false;
    const pieces = layer.kind === "group" ? stage.tl.layers.filter((l) => l.of === layer.id && !isOver(l)) : [layer];
    const { first, last } = stage.life.get(layer.id)!;
    const keys = [first, last, ...cameraKeys];
    for (let cur: Layer | undefined = layer, i = 0; cur !== undefined && i < 64; i++, cur = stage.parentOf(cur)) keys.push(...keyFrames(Object.values(cur.tracks)));
    if (layer.kind === "group") for (const piece of pieces) keys.push(piece.start, ...keyFrames(Object.values(piece.tracks)));
    const stops = [...new Set(keys.map(Math.round))].filter((f) => f >= first && f <= last).sort((a, b) => a - b);
    const frames = stops.flatMap((f, i) => (i === 0 ? [f] : [Math.round((stops[i - 1]! + f) / 2), f]));
    const every = Math.max(1, frames.length / LOOKS);
    return Array.from({ length: Math.ceil(frames.length / every) }, (_, i) => frames[Math.floor(i * every)]!).some((f) => isSeen(stage, layer, pieces, f));
  }).map((layer) => layer.words!);

  const texts: string[] = [];
  for (let i = 0; i < seen.length;) {
    let end = i;
    while (end < seen.length && [...seen[end]!.trim()].length <= 2) end++;
    // A dial's figures stand one after another. A short word among longer ones is a word.
    if (end - i >= MANY) texts.push(seen.slice(i, end).map((words) => words.trim()).join(", "));
    else texts.push(...seen.slice(i, (end = Math.max(end, i + 1))));
    i = end;
  }
  return [...new Set(texts)];
}
const keyFrames = (tracks: Track[]): number[] => tracks.flatMap((track) => (track.keys.length > 1 ? track.keys.map((k) => k.f) : []));

/** A time as the language writes it: `1.75s`. */
const seconds = (tl: Timeline, frame: number): string => `${(frame / tl.fps).toFixed(2)}s`;

const captionOf = (tl: Timeline, scene: SceneInfo, texts: string[]): Panel["caption"] =>
  ({ title: scene.name, time: `${seconds(tl, scene.start)} – ${seconds(tl, scene.end)}`, intent: scene.intent, notes: [...scene.notes], texts: [...texts] });

/** The frame on which most of a scene is seen that is never seen alone: the last one of the transition into it, or the first one of that into the next, whichever takes longer. */
function clearest({ first, last }: Span, { transition }: SceneInfo): number {
  const comes = transition?.length ?? 0;
  return 2 * comes >= last + 1 - first ? Math.min(last, first + comes - 1) : first + comes;
}

/** What becomes a panel: a frame, and what the script says of just that. */
type Shot = Pick<Panel, "label" | "frame" | "notes">;

/** The moments of a scene that the script has a note for, by frame. */
function momentsOf(scene: SceneInfo): Shot[] {
  const shots: (Shot & { notes: string[] })[] = [];
  for (const { frame, note } of scene.moments ?? []) {
    const same = shots.find((shot) => shot.frame === frame);
    if (same !== undefined) same.notes.push(note);
    else shots.push({ label: "pose", frame, notes: [note] });
  }
  return shots.sort((a, b) => a.frame - b.frame);
}

/** The panels of one scene, by frame. */
function shotsOf(stage: Stage, scene: SceneInfo): Shot[] {
  const moments = momentsOf(scene);
  if (stage.alone === null) return moments.length > 0 ? moments : [{ label: "pose", frame: clearest(stage, scene) }];
  const { first, last } = stage.alone;
  const wanted: Shot[] = [...moments, ...poseFrames(stage, stage.alone, moments.map(({ frame }) => frame)).map((frame) => ({ label: "pose" as const, frame }))];
  for (const [label, frame] of [["start", first], ["end", last]] as const) if (!wanted.some((shot) => shot.frame === frame)) wanted.push({ label, frame });

  const shots: (Shot & { recipe: ReturnType<typeof recipeAt> })[] = [];
  for (const shot of wanted.sort((a, b) => a.frame - b.frame)) {
    const recipe = recipeAt(stage, shot.frame);
    const before = shots[shots.length - 1];
    // With another scene around it, a frame is like none on which this one is alone.
    if (before !== undefined && before.frame >= first === shot.frame >= first && before.frame <= last === shot.frame <= last && looksTheSame(stage, before.recipe, recipe)) {
      const { arrows, turns } = movesBetween(stage, before.frame, shot.frame);
      const isStill = arrows.length + turns.length === 0;
      // What somebody has asked for stays, and takes the place of what looks the same and nobody has.
      if (shot.notes === undefined) {
        // A scene in which nothing moves is one pose, and not one start. But what has gone round once has its turn on the start.
        if (before.label !== "start" || !isStill) continue;
        shots.pop();
      } else if (before.notes === undefined && isStill) shots.pop();
    }
    shots.push({ ...shot, recipe });
  }
  return shots.map(({ recipe: _, ...shot }) => shot);
}

/**
 * The panels of a piece, scene by scene, each scene's in the order of time. A
 * scene without a single whole frame has none, and neither has a piece without
 * scenes, a frame size or a frame rate.
 */
export function boardPanels(tl: Timeline): Panel[] {
  if (![tl.width, tl.height, tl.fps].every((n) => Number.isFinite(n) && n > 0)) return [];
  const byId = new Map(tl.layers.map((l) => [l.id, l] as const));
  const focal = (tl.camera.lens * tl.width) / 36;
  const panels: Panel[] = [];
  for (const scene of tl.scenes) {
    const span = Number.isFinite(scene.start) && Number.isFinite(scene.end) ? wholeFrames(scene.start, scene.end) : null;
    if (span === null) continue;
    const stage = stageOf(tl, byId, scene, span);
    const texts = textsDuring(stage);
    const shots = shotsOf(stage, scene);
    const { transition } = scene;
    shots.forEach(({ label, frame, notes }, i) => {
      const next = shots[i + 1]?.frame ?? span.last;
      // What has begun before the first panel is said under that one, and nothing is said twice.
      const changes = changesBetween(stage, i === 0 ? span.first : frame, i === shots.length - 1 ? span.last + 1 : next);
      const { arrows, turns, also } = movesBetween(stage, i === 0 && transition !== null ? span.first : frame, next, frame);
      panels.push({
        scene: scene.name, index: panels.length, frame, time: seconds(tl, frame), label, caption: captionOf(tl, scene, texts), ...(notes !== undefined && { notes }),
        transition: i === 0 && transition !== null ? { name: transition.kind, time: seconds(tl, transition.length) } : null,
        camera: cameraWords(stage.camera(frame), stage.camera(next), focal, tl.width, tl.height),
        changes, arrows, turns, also: { ...also, names: also.names.filter((name) => !changes.some((change) => change.startsWith(`${name}: `))) },
      });
    });
  }
  return panels;
}

/**
 * Whether anything in the piece moves: some track goes from one value to
 * another over time, or wiggles or sways, or a text is typed or shows other
 * letters from frame to frame. A step is a cut and not a move, and so is a scene
 * with a `zoom` or a `saturation` of its own: a storyboard laid out that way is
 * still a piece without motion. A transition is motion.
 */
export function hasMotion(tl: Timeline): boolean {
  const moves = (tracks: readonly (Track | ColorTrack | undefined)[]): boolean =>
    tracks.some((track) => track !== undefined && (("moves" in track && (track.moves ?? []).some((m) => m.amount !== 0)) || track.keys.some((k, i) => isMove(track.keys[i - 1], k))));
  return moves([...Object.values(tl.camera.tracks), ...Object.values(tl.finish)])
    || tl.scenes.some((s) => s.transition !== null || moves([...Object.values(s.camera), ...Object.values(s.finish), ...Object.values(s.colors), ...tracksOfEffects(s.effects)]))
    || tl.layers.some((l) => moves(tracksOfLayer(l)) || (l.film?.length ?? 0) > 1) || Object.values(tl.statements).some((s) => s.moves !== undefined);
}
