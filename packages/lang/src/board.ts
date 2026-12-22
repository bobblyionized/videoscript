/**
 * The storyboard: which frames of a piece become panels, and what each panel
 * says. A panel is plain data. Drawing it is the engine's business.
 *
 * Each scene gives one to seven panels: a pose for each two and a half seconds
 * of it, taken where few things are on their way, and its first and its last
 * frame. A panel that looks the same as the one before it is left out. What a
 * panel says of motion is what happens from it until the next one: the arrows
 * show what travels and turns, and words say what the camera does.
 */
import { cameraWords } from "./board/camera.js";
import { changesBetween } from "./board/changes.js";
import { looksTheSame, poseFrames, recipeAt } from "./board/frames.js";
import { VISIBLE, movesBetween, type Moves } from "./board/moves.js";
import { areaOf, boxOf, cutTo, outlineIn, stageOf, wholeFrames, type Stage } from "./board/stage.js";
import { isMove } from "./timeline/color.js";
import type { ColorTracks, Layer, SceneInfo, Timeline, Track, Tracks } from "./timeline/ir.js";
import { isPanel } from "./timeline/picture.js";
import { isOver } from "./timeline/placement.js";

export interface Panel extends Moves {
  /** Name of the scene. */
  scene: string;
  /** Place of the panel in the whole board, from 0. */
  index: number;
  /** The timeline frame the panel shows, and when that is: `1.75s`. */
  frame: number;
  time: string;
  label: "pose" | "start" | "end";
  /** The scene's caption, the same on each of its panels. `texts` are the words that can be seen during the scene. */
  caption: { title: string; time: string; intent: string | null; notes: string[]; texts: string[] };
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
  const { viewProj } = stage.camera(frame);
  /** How much of a piece there is on the picture, or, with `whole`, in all. */
  const [inside, all] = [false, true].map((whole) => pieces.reduce((sum, piece) => {
    let outline = outlineIn(tl, viewProj, stage.at(frame).world(piece, frame), boxOf(stage, piece, frame), whole);
    // What a panel cuts off cannot be read either.
    for (let cur = stage.parentOf(piece), i = 0; !whole && cur !== undefined && i < 64; i++, cur = stage.parentOf(cur)) {
      if (isPanel(cur) && cur.clip) outline = cutTo(outline, outlineIn(tl, viewProj, stage.at(frame).world(cur, frame), boxOf(stage, cur, frame), true));
    }
    return sum + areaOf(outline);
  }, 0)) as [number, number];
  const picture = tl.width * tl.height;
  return inside > SPECK * picture && (inside >= PART_OF_TEXT * all || inside >= PART_OF_FRAME * picture);
}

/**
 * The words that can be seen during the scene, in source order, each once, whether or not a panel shows them. A text is looked
 * for on the frames where something about it is decided: its first and last, where it, its groups or the camera
 * arrive somewhere, and halfway between those.
 */
function textsDuring(stage: Stage): string[] {
  const cameraKeys = keyFrames(Object.values(stage.cameraTracks));
  const seen = stage.tl.layers.filter((layer) => {
    // The words of a piece are in those of the text it is a piece of.
    if (layer.of !== null || layer.words === null || layer.words.trim() === "") return false;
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

/** The panels of one scene, by frame. */
function shotsOf(stage: Stage): { label: Panel["label"]; frame: number }[] {
  const { first, last } = stage;
  const poses = poseFrames(stage).map((frame) => ({ label: "pose" as const, frame }));
  const start = { label: "start" as const, frame: first, recipe: recipeAt(stage, first) };
  const shots: { label: Panel["label"]; frame: number; recipe: ReturnType<typeof recipeAt> }[] = poses[0]!.frame > first ? [start] : [];
  for (const shot of [...poses, ...(poses[poses.length - 1]!.frame < last ? [{ label: "end" as const, frame: last }] : [])]) {
    const recipe = recipeAt(stage, shot.frame);
    const before = shots[shots.length - 1];
    if (before !== undefined && looksTheSame(stage, before.recipe, recipe)) {
      // A scene in which nothing moves is one pose, and not one start. But what has gone round once has its turn on the start.
      const { arrows, turns } = movesBetween(stage, before.frame, shot.frame);
      if (before.label !== "start" || arrows.length + turns.length > 0) continue;
      shots.pop();
    }
    shots.push({ ...shot, recipe });
  }
  return shots.map(({ label, frame }) => ({ label, frame }));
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
    const shots = shotsOf(stage);
    shots.forEach(({ label, frame }, i) => {
      const next = shots[i + 1]?.frame ?? span.last;
      // What has begun before the first panel is said under that one, and nothing is said twice.
      const changes = changesBetween(stage, i === 0 ? span.first : frame, i === shots.length - 1 ? span.last + 1 : next);
      const { arrows, turns, also } = movesBetween(stage, frame, next);
      panels.push({
        scene: scene.name, index: panels.length, frame, time: seconds(tl, frame), label, caption: captionOf(tl, scene, texts),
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
 * still a piece without motion.
 */
export function hasMotion(tl: Timeline): boolean {
  const moves = (tracks: Tracks): boolean =>
    Object.values(tracks).some((track) => track !== undefined && ((track.moves ?? []).some((m) => m.amount !== 0) || track.keys.some((k, i) => isMove(track.keys[i - 1], k))));
  const fades = (colors: ColorTracks): boolean => Object.values(colors).some(({ keys }) => keys.some((k, i) => isMove(keys[i - 1], k)));
  return moves(tl.camera.tracks) || moves(tl.finish) || tl.scenes.some((s) => moves(s.camera) || moves(s.finish) || fades(s.colors))
    || tl.layers.some((l) => moves(l.tracks) || fades(l.colors) || (l.film?.length ?? 0) > 1) || Object.values(tl.statements).some((s) => s.moves !== undefined);
}
