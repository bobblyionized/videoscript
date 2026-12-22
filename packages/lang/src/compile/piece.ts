/**
 * The piece as a whole: its scenes, laid end to end, what applies to the whole
 * frame (the camera, the finish and the flashes), and its music.
 *
 * Built on focus.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It works in three steps, which `run` in compile.ts
 * calls in this order: `readScenes` says when each scene is, `walk` goes
 * through everything written in the piece, and `pieceTracks` makes tracks of
 * what `walk` has found for the camera and the finish.
 */
import type { FlashStmt, PropStmt, SceneStmt, TopStmt } from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import { EASINGS } from "../timeline/easing.js";
import type { AudioClip, Focus, Key, RGBA, SceneInfo, Track, Tracks } from "../timeline/ir.js";
import { evalTrack } from "../timeline/tracks.js";
import { TOP } from "./elements.js";
import { Focusing } from "./focus.js";
import { copyEase, hold, jump, type Motion } from "./motion.js";
import { CAMERA_TRACKS, FINISH_TRACKS, PROPERTIES } from "./properties.js";
import { put } from "./scope.js";
import { EPS, SLACK, round, type Block, type SceneRec } from "./times.js";
import { tidy } from "./units.js";

/**
 * The most frames a piece has: more than two hours at 60 fps. Every save hashes each segment of the piece, so the time
 * that takes grows with its length, and a slip of the finger ("for 3000s") must not stop whoever is waiting for it.
 */
const MAX_PIECE = 500_000;
const DEFAULT_LENS = 50;

interface Flash {
  stmt: FlashStmt;
  /** The exact times, which say whether two flashes overlap. */
  t0: number;
  t1: number;
  color: RGBA;
}

/** What the tracks of the camera and the finish are at when nothing is written. For the camera's `look`, that is the middle of the frame. */
const AT_REST: ReadonlyMap<string, number> = new Map(
  PROPERTIES.flatMap(({ scope, tracks, defaults }) => (scope === "element" || tracks === null ? [] : tracks.map((track, i): [string, number] => [track, defaults?.[i] ?? 0]))),
);
/** The camera's `look`, axis by axis. */
const LOOK: readonly string[] = ["lookX", "lookY", "lookZ"];

export class Piece extends Focusing {
  protected lens = DEFAULT_LENS;
  protected readonly scenes: SceneRec[] = [];
  private readonly sceneOf = new Map<SceneStmt, SceneRec>();
  protected readonly audio: AudioClip[] = [];
  /** The camera and finish statements written at the top level. */
  private readonly pieceMotions: Motion[] = [];
  private readonly flashes: Flash[] = [];
  /** Whether the piece animates its camera's `look`. */
  private pieceLooksAround = false;

  // ---- settings ----

  protected readLens(): void {
    const s = this.lensStmt;
    if (s === undefined) return;
    const lens = this.number(s.value, "number", "the lens");
    if (lens === undefined) return;
    if (lens > 0) this.lens = lens;
    else this.report("E209", s.value.span, "the lens is a focal length of more than zero");
  }

  protected readMusic(): void {
    const s = this.musicStmt;
    if (s === undefined) return;
    let sourceIn = 0;
    let gainDb = 0;
    let failed = false;
    if (s.from !== undefined) {
      const frames = this.time(s.from, this.piece(), '"from"');
      if (frames === undefined) failed = true;
      else if (frames < -EPS) {
        this.report("E304", s.from.span, "the music cannot start from before the beginning of its file");
        failed = true;
      } else sourceIn = tidy(frames / this.fps);
    }
    if (s.gain !== undefined && !failed) {
      const gain = this.number(s.gain, "gain", '"gain"');
      if (gain === undefined) failed = true;
      else gainDb = gain;
    }
    const path = s.path.value;
    if (this.elsewhere(path, s.path.span)) return;
    const meta = this.lookUp(path);
    if (meta === null || !("kind" in meta) || meta.kind !== "audio") {
      this.report("W405", s.path.span, meta === null
        ? `the file ${quoteString(path)} was not found: the piece has no music`
        : "problem" in meta ? `${quoteString(path)} cannot be used: ${meta.problem}; the piece has no music`
        : `${quoteString(path)} is not a sound file: the piece has no music`);
      return;
    }
    if (failed) return;
    // A length of zero is one that is not known.
    if (s.from !== undefined && meta.duration > 0 && sourceIn >= meta.duration - EPS / this.fps) {
      this.report("E302", s.from.span, `the music starts ${sourceIn}s into ${quoteString(path)}, which is ${tidy(meta.duration)}s long: there is nothing left of it to hear`);
      return;
    }
    put(this.sources, meta.id, { id: meta.id, kind: "audio", path: meta.path, duration: meta.duration, width: meta.width, height: meta.height });
    this.audio.push({ source: meta.id, start: 0, sourceIn, gainDb });
  }

  /** Lays the scenes end to end, on an exact running total, so that rounding never adds up. */
  protected readScenes(body: readonly TopStmt[]): void {
    let cursor = 0;
    for (const s of body) {
      if (s.kind !== "scene") continue;
      const first = this.sceneByName.get(s.name);
      if (s.name === TOP) this.report("E206", s.nameSpan, `a scene cannot be named "${TOP}": that name numbers the elements outside every scene`);
      else if (first !== undefined) this.report("E206", s.nameSpan, `the scene "${s.name}" is already defined on line ${first.stmt.span.line}`);

      let frames: number | undefined;
      if (s.duration === undefined) this.report("E301", s.span, `the scene "${s.name}" needs a duration: write it as "scene ${s.name} for 2s"`);
      else {
        const d = this.duration(s.duration, "the duration of a scene");
        if (d !== undefined && d <= 0) this.report("E303", s.duration.span, "a scene lasts longer than zero");
        else frames = d;
      }
      const t0 = cursor;
      const start = round(t0);
      if (frames !== undefined && cursor + frames > MAX_PIECE) {
        const count = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
        this.report("E209", s.duration?.span ?? s.span, `the piece is too long: it can have ${count(MAX_PIECE)} frames, which is ${Math.floor(MAX_PIECE / this.fps / 60)} minutes at ${this.fps} fps, and this scene ends at frame ${count(Math.ceil(cursor + frames))}`);
        frames = undefined;
      }
      cursor += frames ?? 0;
      const end = round(cursor);
      if (frames !== undefined && end <= start) {
        this.report("E303", s.duration?.span ?? s.span, `the scene "${s.name}" is shorter than one frame`);
        frames = undefined;
      }
      const info: SceneInfo = { name: s.name, start, end, intent: s.intent?.value ?? null, notes: [], origin: this.origin(s), camera: {}, finish: {}, effects: [], transition: null };
      const rec: SceneRec = { stmt: s, info, t0, t1: cursor, sound: frames !== undefined, counter: { elements: 0, backdrops: 0 }, motions: [] };
      this.scenes.push(rec);
      this.sceneOf.set(s, rec);
      if (first === undefined) this.sceneByName.set(s.name, rec);
    }
    this.t1 = cursor;
    this.end = round(cursor);
  }

  private origin(s: SceneStmt): [number, number, number] {
    if (s.origin === undefined) return [0, 0, 0];
    const x = this.number(s.origin[0], "lengthX", "the X of an origin");
    const y = x === undefined ? undefined : this.number(s.origin[1], "lengthY", "the Y of an origin");
    const z = y === undefined ? undefined : this.number(s.origin[2], "length", "the Z of an origin");
    return x === undefined || y === undefined || z === undefined ? [0, 0, 0] : [x, y, z];
  }

  // ---- the body ----

  protected walk(body: readonly TopStmt[]): void {
    const piece = this.piece();
    for (const s of body) {
      switch (s.kind) {
        case "scene":
          this.scene(this.sceneOf.get(s)!);
          break;
        case "element":
          this.element(s, piece, null);
          break;
        case "bg":
          this.backdrop(s, piece);
          break;
        case "prop":
          this.pieceProperty(s, piece);
          break;
        case "flash":
          this.flash(s, piece);
          break;
        case "blank":
        case "comment":
          break;
        default:
          // A declaration holds for the whole piece.
          if (s.id !== undefined) this.statement(s.id, s, 0, this.end);
      }
    }
  }

  private sceneBlock(rec: SceneRec): Block {
    return { t0: rec.t0, t1: rec.t1, start: rec.info.start, end: rec.info.end, scene: rec, kind: "scene", sound: rec.sound };
  }

  private scene(rec: SceneRec): void {
    const { stmt, info } = rec;
    const block = this.sceneBlock(rec);
    if (stmt.id !== undefined) this.statement(stmt.id, stmt, info.start, info.end);
    for (const s of stmt.body) {
      switch (s.kind) {
        case "note":
          info.notes.push(s.text.value);
          if (s.id !== undefined) this.statement(s.id, s, info.start, info.end);
          break;
        case "bg":
          this.backdrop(s, block);
          break;
        case "element":
          this.element(s, block, null);
          break;
        case "prop":
          this.pieceProperty(s, block);
          break;
        case "flash":
          this.flash(s, block);
          break;
        default:
          break;
      }
    }
  }

  // ---- camera and finish ----

  /** A camera or finish statement, in a scene or at the top level. */
  private pieceProperty(p: PropStmt, block: Block): void {
    const spec = this.property(p, "scene");
    let m: Motion | undefined;
    if (spec !== undefined) {
      // A scene's `look` is measured from the scene's origin, like everything else in the scene.
      m = this.motion(p, spec, block, spec.name === "look" ? block.scene?.info.origin : undefined);
      if (m !== undefined && spec.name === "dof" && !this.readFocus(p, m)) m = undefined;
      if (m !== undefined && block.scene !== null && block.sound && m.t1 >= block.t1 + SLACK) {
        const moved = p.chain.at !== undefined && p.chain.steps.length > 1 ? ' (its "at" moves every step, not the last one alone)' : "";
        this.report("E302", p.span, `this animation runs past the end of the scene "${block.scene.info.name}", where "${p.name}" reverts${moved}: shorten it, or write it at the top level`);
        m = undefined;
      }
      if (m !== undefined) (block.scene?.motions ?? this.pieceMotions).push(m);
    }
    if (p.id !== undefined) this.statement(p.id, p, m === undefined ? block.start : round(m.t0), block.end);
  }

  private flash(stmt: FlashStmt, block: Block): void {
    const color = this.color(stmt.color, '"flash"');
    let t0 = block.t0;
    let length: number | undefined;
    let failed = color === undefined;
    if (!failed) {
      length = this.duration(stmt.duration, "the length of a flash");
      if (length === undefined) failed = true;
      else if (length <= 0) {
        this.report("E303", stmt.duration.span, "a flash lasts longer than zero");
        failed = true;
      }
    }
    if (!failed && stmt.at !== undefined) {
      const at = this.time(stmt.at, block, '"at"');
      if (at === undefined) failed = true;
      else if (block.sound && at <= block.t0 - SLACK) {
        this.report("E304", stmt.at.span, `a flash cannot start before ${this.where(block)} does`);
        failed = true;
      } else if (this.startsTooLate("a flash", at, block, stmt.at.span)) failed = true;
      else t0 = block.sound ? Math.max(at, block.t0) : at;
    }
    if (!failed && color !== undefined && length !== undefined) this.flashes.push({ stmt, t0, t1: t0 + length, color });
    if (stmt.id !== undefined) this.statement(stmt.id, stmt, round(t0), round(t0) + (length ?? 0));
  }

  /** The value of a camera or finish track when nothing is written on it. */
  private untouched(track: string): number {
    return track === "lookX" ? this.width / 2 : track === "lookY" ? this.height / 2 : AT_REST.get(track)!;
  }

  /**
   * What a scene sets of the camera and the finish, and only that: what it
   * leaves out is the piece's (camera.ts in the timeline puts the two
   * together). So a step in a scene starts from what the piece has on its
   * first frame.
   *
   * `look` has one more rule, because the scene may be elsewhere in the world.
   * Where it says nothing of where it looks, its camera goes along to its
   * origin, by as much as that is away; and what it leaves out of a `look` of
   * its own is there too. A `look` that the piece animates is a way through
   * the world: a scene either leaves the camera on it or looks by itself.
   */
  private sceneTracks(rec: SceneRec, camera: Tracks, finish: Tracks, focus: readonly Focus[]): void {
    const { info } = rec;
    const { motions, added, things } = this.withFocus(rec.motions, info, focus);
    const block = this.sceneBlock(rec);
    /** Where the scene's camera looks, on one axis, for as long as the scene does not say so. */
    const home = (axis: number): number => {
      const name = LOOK[axis]!;
      const still = this.pieceLooksAround ? undefined : camera[name];
      return tidy(info.origin[axis]! + evalTrack(still, 0, this.untouched(name)));
    };
    const atRest = (track: string): number => {
      const axis = LOOK.indexOf(track);
      return added.get(track) ?? (axis < 0 ? evalTrack(camera[track] ?? finish[track], info.start, this.untouched(track)) : home(axis));
    };
    const { camera: own, focus: ownFocus } = this.splitFocus(this.tracksOf(motions, [...CAMERA_TRACKS, ...added.keys()], block, atRest), things);
    if (ownFocus.length > 0) info.focus = ownFocus;
    info.finish = this.tracksOf(motions, FINISH_TRACKS, block, atRest);

    const look: Tracks = {};
    const alongOrigin = !this.pieceLooksAround || motions.some((m) => m.name === "look");
    LOOK.forEach((name, axis) => {
      const written = own[name];
      if (written !== undefined) look[name] = written;
      else if (alongOrigin && (this.pieceLooksAround || info.origin[axis] !== 0)) look[name] = { keys: [{ f: info.start, v: home(axis) }] };
    });
    info.camera = { ...look, ...own };
  }

  /**
   * A flash is a one-shot: full on the frame it starts on, gone its length
   * later, eased with `arrive`. The curve falls so steeply that a start
   * between two frames would have the first of them drawn at a tenth of the
   * flash or less, so the whole of it moves to the frame. Its colour is held
   * from its start.
   */
  private flashTracks(): Tracks {
    const sorted = [...this.flashes].sort((a, b) => a.t0 - b.t0 || a.stmt.span.line - b.stmt.span.line);
    const kept: Flash[] = [];
    for (const fl of sorted) {
      const prev = kept[kept.length - 1];
      if (prev !== undefined && (fl.t0 < prev.t1 - EPS || fl.t0 <= prev.t0 + EPS)) {
        const [first, second] = prev.stmt.span.line <= fl.stmt.span.line ? [prev, fl] : [fl, prev];
        this.report("E305", second.stmt.span, `this flash overlaps the one on line ${first.stmt.span.line}`);
        continue;
      }
      kept.push(fl);
    }
    if (kept.length === 0) return {};
    const flash: Key[] = [];
    const channels: [Key[], Key[], Key[]] = [[], [], []];
    // Before the first flash there is none: without this key the track would hold the flash's full value from frame 0.
    if (round(kept[0]!.t0) > 0) flash.push({ f: 0, v: 0, ease: hold() });
    for (const fl of kept) {
      const start = round(fl.t0);
      // The colour's alpha is how strong the flash is at its start.
      jump(flash, start, fl.color[3]);
      flash.push({ f: tidy(start + fl.t1 - fl.t0), v: 0, ease: copyEase(EASINGS.arrive!) });
      channels.forEach((keys, i) => jump(keys, start, fl.color[i]!));
    }
    const track = (keys: Key[]): Track => ({ keys });
    return { flash: track(flash), flashR: track(channels[0]), flashG: track(channels[1]), flashB: track(channels[2]) };
  }

  /** The camera and the finish: of each scene, which goes with the scene, and of the piece. */
  protected pieceTracks(): { camera: Tracks; finish: Tracks; focus: Focus[] } {
    const { motions, added, things } = this.withFocus(this.pieceMotions, null, []);
    const atRest = (track: string): number => added.get(track) ?? this.untouched(track);
    const { camera, focus } = this.splitFocus(this.tracksOf(motions, [...CAMERA_TRACKS, ...added.keys()], this.piece(), atRest), things);
    const finish = this.tracksOf(motions, FINISH_TRACKS, this.piece(), atRest);
    this.pieceLooksAround = LOOK.some((name) => (camera[name]?.keys.length ?? 0) > 1);
    for (const rec of this.scenes) this.sceneTracks(rec, camera, finish, focus);
    // Every flash is the piece's, wherever it is written: one at the end of a scene goes on in the next.
    return { camera, finish: { ...finish, ...this.flashTracks() }, focus };
  }
}
