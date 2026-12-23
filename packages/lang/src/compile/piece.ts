/**
 * The piece as a whole: its scenes, one after the other, what applies to the whole
 * frame (the camera, the finish and the flashes), and its music.
 *
 * Built on followers.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It works in three steps, which `run` in compile.ts
 * calls in this order: `readScenes` says when each scene is, `walk` goes
 * through everything written in the piece, and `pieceTracks` makes tracks of
 * what `walk` has found for the camera and the finish. Between the first two,
 * `readPalettes` in palettes.ts says which colours change, and between the last
 * two `readNames` gives its place to what goes to something by its name.
 */
import type { Expected } from "../check/expect.js";
import type { Expectation, ExpectStmt, FlashStmt, MovePropStmt, NoteStmt, PropStmt, Scalar, SceneStmt, TopStmt } from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import { resolveColor } from "../timeline/color.js";
import { EASINGS } from "../timeline/easing.js";
import type { AudioClip, Color, EffectKind, Focus, Key, RGBA, SceneInfo, Track, Tracks } from "../timeline/ir.js";
import { evalTrack } from "../timeline/tracks.js";
import { lineOf } from "./findings.js";
import { Followers } from "./followers.js";
import { TOP } from "./ids.js";
import { copyEase, copyTrack, hold, jump, type Added, type Motion, type Point } from "./motion.js";
import { CAMERA_TRACKS, FINISH_TRACKS, PROPERTIES, type PropertySpec } from "./properties.js";
import { put } from "./scope.js";
import { EPS, SLACK, nearOf, noted, round, type Block, type SceneRec } from "./times.js";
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
/** How the camera is turned. */
const TURNS: readonly string[] = ["yaw", "pitch", "roll"];

export class Piece extends Followers {
  protected lens = DEFAULT_LENS;
  private readonly sceneOf = new Map<SceneStmt, SceneRec>();
  protected readonly audio: AudioClip[] = [];
  /** The camera and finish statements written at the top level. */
  private readonly pieceMotions: Motion[] = [];
  /** What is added to them there. */
  private readonly pieceAdded: Added[] = [];
  private readonly flashes: Flash[] = [];
  protected readonly expected: Expected[] = [];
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

  protected readSeed(): void {
    const s = this.seedStmt;
    if (s === undefined) return;
    const seed = this.number(s.value, "number", "the seed");
    if (seed !== undefined && !Number.isInteger(seed)) this.report("E209", s.value.span, "the seed is a whole number");
    else if (seed !== undefined) this.seed = seed;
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

  /** Lays the scenes end to end, or one over the end of the other for as long as a transition takes, on an exact running total, so that rounding never adds up. */
  protected readScenes(body: readonly TopStmt[]): void {
    let cursor = 0;
    for (const s of body) {
      if (s.kind !== "scene") continue;
      const first = this.sceneByName.get(s.name);
      if (s.name === TOP) this.report("E206", s.nameSpan, `a scene cannot be named "${TOP}": that name numbers the elements outside every scene`);
      else if (first !== undefined) this.report("E206", s.nameSpan, `the scene "${s.name}" is already defined on ${lineOf(first.stmt.span, s.span)}`);

      let frames: number | undefined;
      if (s.duration === undefined) this.report("E301", s.span, `the scene "${s.name}" needs a duration: write it as "scene ${s.name} for 2s"`);
      else {
        const d = this.duration(s.duration, "the duration of a scene");
        if (d !== undefined && d <= 0) this.report("E303", s.duration.span, "a scene lasts longer than zero");
        else frames = d;
      }
      const before = this.scenes.at(-1);
      const crossing = this.crossing(s, before, frames);
      cursor -= crossing?.length ?? 0;
      const t0 = cursor;
      const start = round(t0);
      if (crossing !== undefined) crossing.frames = before!.info.end - start;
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
      const info: SceneInfo = { name: s.name, start, end, intent: s.intent?.value ?? null, notes: [], origin: this.origin(s), camera: {}, finish: {}, colors: {}, effects: [], transition: null };
      const rec: SceneRec = { stmt: s, info, t0, t1: cursor, sound: frames !== undefined, counter: { backdrops: 0 }, motions: [], added: [], effects: new Map(), changing: new Set(), ...(crossing && { crossing }) };
      if (before !== undefined) before.next = rec;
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
        case "moveProp":
          this.pieceAddition(s, piece);
          break;
        case "flash":
          this.flash(s, piece);
          break;
        case "expect":
          this.expectation(s, null);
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

  private scene(rec: SceneRec): void {
    const { stmt, info } = rec;
    const block = this.sceneBlock(rec);
    // What is outside all scenes is seen in each of them, and keeps every name that changes in one.
    const outside = this.changing;
    this.changing = rec.changing;
    if (stmt.id !== undefined) this.statement(stmt.id, stmt, info.start, info.end);
    info.transition = this.crossed(rec);
    for (const s of stmt.body) {
      switch (s.kind) {
        case "note":
          this.note(s, info, block);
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
        case "moveProp":
          this.pieceAddition(s, block);
          break;
        case "flash":
          this.flash(s, block);
          break;
        case "expect":
          this.expectation(s, info);
          break;
        default:
          break;
      }
    }
    this.changing = outside;
    info.effects = this.effects(rec.effects, block, `scene ${info.name}`);
  }

  /** What the piece or a scene of it is expected to be. It is looked at when all else is done, and only in a piece without an error. */
  private expectation(stmt: ExpectStmt, scene: SceneInfo | null): void {
    const { what, bound, id } = stmt;
    if (id !== undefined) this.statement(id, stmt, scene?.start ?? 0, scene?.end ?? this.end);
    this.findings.at(stmt.span, stmt.copy);
    const first = this.expected.find((e) => e.stmt.what === what && e.scene === scene);
    if (first !== undefined) {
      this.report("E206", stmt.span, `"expect ${what}" is already said on ${lineOf(first.stmt.span, stmt.span)}: one of the two is enough`);
      return;
    }
    const most = bound === undefined ? 0 : this.boundOf(what, bound.value);
    if (most !== undefined) this.expected.push({ stmt, bound: most, scene });
  }

  private boundOf(what: Expectation, value: Scalar): number | undefined {
    const name = `"expect ${what}"`;
    const n = what === "still" ? this.duration(value, name) : this.number(value, what === "margin" ? "percent" : "number", name);
    if (n === undefined) return undefined;
    const problem = what === "contrast" ? ((n < 1 || n > 21) && "a contrast is from 1, no difference at all, to 21, black on white: 4.5 is the least for what is to be read, and 3 for large type")
      : what === "margin" ? ((n <= 0 || n >= 0.5) && "a margin is more than 0% and less than 50%, which would leave no room between two edges")
      : what === "still" ? (n <= 0 && "the longest time in which nothing moves is more than zero")
      : (n < 1 || !Number.isInteger(n)) && `${name} takes a whole number of ${what === "palette" ? "colours" : "fonts"}, 1 or more`;
    if (problem === false) return n;
    this.report("E209", value.span, problem);
    return undefined;
  }

  // ---- camera and finish ----

  /** A camera or finish statement in a scene or at the top level, or an effect of a scene. */
  private pieceProperty(p: PropStmt, block: Block): void {
    this.findings.at(p.span, p.copy);
    const spec = this.property(p, "scene");
    let m: Motion | Motion<Point> | undefined;
    if (spec !== undefined) {
      let moves: Motion | undefined;
      if (spec.scope === "element") m = this.sceneEffect(p, spec, block);
      else {
        // A scene's `look` is measured from the scene's origin, like everything else in the scene.
        m = moves = this.motion(p, spec, block, spec.name === "look" ? block.scene?.info.origin : undefined, true);
        if (moves !== undefined && spec.name === "dof" && !this.readFocus(p, moves)) m = moves = undefined;
      }
      if (m !== undefined && block.scene !== null && block.sound && m.t1 >= block.t1 + SLACK) {
        const moved = p.chain.at !== undefined && p.chain.steps.length > 1 ? ' (its "at" moves every step, not the last one alone)' : "";
        this.report("E302", p.span, `this animation runs past the end of the scene "${block.scene.info.name}", ${spec.scope === "element" ? `and "${p.name}" with it${moved}: shorten it` : `where "${p.name}" reverts${moved}: shorten it, or write it at the top level`}`);
        m = moves = undefined;
      }
      if (moves !== undefined) (block.scene?.motions ?? this.pieceMotions).push(moves);
    }
    if (p.id !== undefined) this.statement(p.id, p, m === undefined ? block.start : round(m.t0), block.end);
  }

  /** An effect that acts on everything in a scene. */
  private sceneEffect(p: PropStmt, spec: PropertySpec, block: Block): Motion<Point> | undefined {
    if (block.scene !== null) return this.effectLine(p, spec, spec.name as EffectKind, block, block.scene.effects);
    this.report("E212", p.nameSpan, `"${p.name}" is done to a picture: write it in a scene, for everything in that, or under an element`);
    return undefined;
  }

  /** A `wiggle` or a `sway` of the camera or the finish. */
  private pieceAddition(s: MovePropStmt, block: Block): void {
    const list = block.scene?.added ?? this.pieceAdded;
    const more = this.moveProp(s, "scene", block, `${block.scene?.info.name ?? TOP} ${list.length}`);
    if (more !== undefined) list.push(more);
  }

  /** A note is about its scene, or with a time about one moment of it. */
  private note(stmt: NoteStmt, info: SceneInfo, block: Block): void {
    this.findings.at(stmt.span, stmt.copy);
    const { at, text, id } = stmt;
    if (at === undefined) {
      info.notes.push(text.value);
      if (id !== undefined) this.statement(id, stmt, info.start, info.end);
      return;
    }
    const t = this.time(at, block, "a note");
    if (t === undefined || !block.sound) return;
    const frame = round(t);
    if (frame < block.start) this.report("E304", at.span, `a note cannot be of a moment before ${this.where(block)} starts`);
    else if (frame >= block.end) this.report("E302", at.span, `a note cannot be of a moment after ${this.where(block)} is over (it is on frame ${frame}, and the scene ends on frame ${block.end})`);
    else {
      (info.moments ??= []).push({ frame, note: text.value });
      info.moments.sort((a, b) => a.frame - b.frame);
      if (id !== undefined) this.statement(id, stmt, frame, frame + 1);
    }
  }

  private flash(stmt: FlashStmt, block: Block): void {
    this.findings.at(stmt.span, stmt.copy);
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
      const near = nearOf(block, "flash", stmt.span);
      const at = this.time(stmt.at, block, '"at"', near);
      if (at === undefined) failed = true;
      else if (block.sound && at <= block.t0 - SLACK) {
        this.report("E304", stmt.at.span, `a flash cannot start before ${this.where(block)} does`);
        failed = true;
      } else if (this.startsTooLate("a flash", at, block, stmt.at.span)) failed = true;
      else t0 = block.sound ? Math.max(at, block.t0) : at;
    }
    noted(block, "flash", { t0, t1: t0 + (length ?? 0), line: stmt.span, sound: !failed, open: undefined, before: undefined });
    if (!failed && color !== undefined && length !== undefined) {
      this.flashes.push({ stmt, t0, t1: t0 + length, color: this.colorAt(color, block, round(t0)) });
    }
    if (stmt.id !== undefined) this.statement(stmt.id, stmt, round(t0), round(t0) + (length ?? 0));
  }

  /** What a colour written in a block is on a frame. */
  private colorAt(color: Color, block: Block, frame: number): RGBA {
    if (Array.isArray(color)) return color;
    // Of two that are seen at once, the one that a frame belongs to (see `sceneAt`).
    const scene = block.scene ?? this.scenes.filter(({ info, crossing }) => frame < info.end && frame + 0.5 >= info.start + (crossing?.frames ?? 0) / 2).at(-1);
    return resolveColor({ palette: this.colors() }, scene?.info ?? null, color, frame);
  }

  /** Has everything that goes to something by its name go there. What stands in a ring may face the camera, and how that is turned has no names in it. */
  protected readNames(): void {
    const known = new Map<SceneInfo | null, Tracks>();
    const turns = (scene: SceneInfo | null): Tracks => {
      let own = known.get(scene);
      if (own === undefined) known.set(scene, (own = turnsOf(scene)));
      return own;
    };
    const turnsOf = (scene: SceneInfo | null): Tracks => {
      if (scene === null) return this.tracksOf(this.pieceMotions, TURNS, this.piece(), (track) => this.untouched(track), this.pieceAdded);
      const rec = this.scenes.find(({ info }) => info === scene)!;
      const atRest = (track: string): number => evalTrack(turns(null)[track], scene.start, this.untouched(track));
      const under = (track: string): Track => copyTrack(turns(null)[track] ?? { keys: [{ f: scene.start, v: atRest(track) }] });
      return this.tracksOf(rec.motions, TURNS, this.sceneBlock(rec), atRest, rec.added, under);
    };
    this.settleLed(turns);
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
    const { info, added } = rec;
    const block = this.sceneBlock(rec);
    const { motions, weights, things } = this.withFocus(this.lookingAt(rec.motions, block), info, focus);
    /** Where the scene's camera looks, on one axis, for as long as the scene does not say so. */
    const home = (axis: number): number => {
      const name = LOOK[axis]!;
      const still = this.pieceLooksAround ? undefined : camera[name];
      return tidy(info.origin[axis]! + evalTrack(still, 0, this.untouched(name)));
    };
    const atRest = (track: string): number => {
      const axis = LOOK.indexOf(track);
      return weights.get(track) ?? (axis < 0 ? evalTrack(camera[track] ?? finish[track], info.start, this.untouched(track)) : home(axis));
    };
    /** What the scene adds to where it says nothing itself goes on top of what the piece does there. */
    const under = (track: string): Track => {
      const piece = camera[track] ?? finish[track];
      if (piece !== undefined && (this.pieceLooksAround || !LOOK.includes(track))) return copyTrack(piece);
      return { keys: [{ f: info.start, v: atRest(track) }], ...swayed(track) };
    };
    /** What the piece adds to a `look` goes along with the scene's camera to wherever it is. */
    const swayed = (track: string): Pick<Track, "moves"> => {
      const moves = camera[track]?.moves;
      return moves === undefined ? {} : { moves: moves.map((m) => ({ ...m })) };
    };
    const { camera: own, focus: ownFocus } = this.splitFocus(this.tracksOf(motions, [...CAMERA_TRACKS, ...weights.keys()], block, atRest, added, under), things);
    // With a `dof` of its own a scene has its own things in focus, and those of the piece when all it does is add to the piece's.
    const inFocus = motions.some((m) => m.name === "dof") || own.dof === undefined ? ownFocus : focus.map(({ weight, ...thing }) => ({ ...thing, weight: copyTrack(weight) }));
    if (inFocus.length > 0) info.focus = inFocus;
    info.finish = this.tracksOf(motions, FINISH_TRACKS, block, atRest, added, under);

    const look: Tracks = {};
    const alongOrigin = !this.pieceLooksAround || motions.some((m) => m.name === "look");
    LOOK.forEach((name, axis) => {
      const written = own[name];
      if (written !== undefined) look[name] = written;
      else if (alongOrigin && (this.pieceLooksAround || info.origin[axis] !== 0)) look[name] = { keys: [{ f: info.start, v: home(axis) }], ...swayed(name) };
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
        this.report("E305", second.stmt.span, `this flash overlaps the one on ${lineOf(first.stmt.span, second.stmt.span)}`);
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
    const { motions, weights, things } = this.withFocus(this.lookingAt(this.pieceMotions, this.piece()), null, []);
    const atRest = (track: string): number => weights.get(track) ?? this.untouched(track);
    const { camera, focus } = this.splitFocus(this.tracksOf(motions, [...CAMERA_TRACKS, ...weights.keys()], this.piece(), atRest, this.pieceAdded), things);
    const finish = this.tracksOf(motions, FINISH_TRACKS, this.piece(), atRest, this.pieceAdded);
    this.pieceLooksAround = LOOK.some((name) => (camera[name]?.keys.length ?? 0) > 1);
    for (const rec of this.scenes) this.sceneTracks(rec, camera, finish, focus);
    // Every flash is the piece's, wherever it is written: one at the end of a scene goes on in the next.
    return { camera, finish: { ...finish, ...this.flashTracks() }, focus };
  }
}
