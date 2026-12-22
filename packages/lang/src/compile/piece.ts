/**
 * The piece as a whole: its scenes, laid end to end, what applies to the whole
 * frame in them (the camera, the finish and the flashes), and its music.
 *
 * Built on elements.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It works in three steps, which `run` in compile.ts
 * calls in this order: `readScenes` says when each scene is, `walk` goes
 * through everything written in the piece, and `pieceTracks` makes tracks of
 * what `walk` has found for the camera and the finish.
 */
import type { FlashStmt, PropStmt, SceneStmt, TopStmt } from "../syntax/ast.js";
import { quoteString } from "../syntax/lexer.js";
import { EASINGS } from "../timeline/easing.js";
import type { AudioClip, Key, RGBA, SceneInfo, Tracks } from "../timeline/ir.js";
import { Elements, TOP } from "./elements.js";
import { copyEase, hold, jump, write, type Motion } from "./motion.js";
import { CAMERA_TRACKS, FINISH_TRACKS, PROPERTIES, type PropertySpec } from "./properties.js";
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

/**
 * The edge of a scene, on the track of a camera or finish property: a jump to
 * `v` that is a cut even when the track is at `v` already. `evalTrackFrom`
 * takes two keys on one frame for a cut, so when a move has ended a fraction of
 * a frame before the edge, on this very value, the edge gets a key to end it.
 */
function cut(keys: Key[], f: number, v: number): void {
  jump(keys, f, v);
  const before = keys[keys.length - 2];
  if (before !== undefined && before.v === v && before.f < f && before.f > f - 1 && before.ease?.kind !== "hold") {
    keys.splice(keys.length - 1, 0, { f, v, ease: hold() });
  }
}

export class Piece extends Elements {
  protected lens = DEFAULT_LENS;
  protected readonly scenes: SceneRec[] = [];
  private readonly sceneOf = new Map<SceneStmt, SceneRec>();
  protected readonly audio: AudioClip[] = [];
  /** The camera and finish statements written at the top level. */
  private readonly pieceMotions: Motion[] = [];
  private readonly flashes: Flash[] = [];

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
      const info: SceneInfo = { name: s.name, start, end, intent: s.intent?.value ?? null, notes: [], origin: this.origin(s) };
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

  private scene(rec: SceneRec): void {
    const { stmt, info } = rec;
    const block: Block = { t0: rec.t0, t1: rec.t1, start: info.start, end: info.end, scene: rec, kind: "scene", sound: rec.sound };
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

  /**
   * The keys of one camera or finish property.
   *
   * A statement in a scene holds for that scene: the value steps in where the
   * scene starts and steps back when it ends. What it steps back to is the
   * property's default, or the still value written at the top level. An
   * animation that starts later holds its first value until then, as on a
   * layer; only a step (a still value with `at`) starts from the value at rest.
   * Both edges of the scene are cuts: no frame is blurred across them.
   *
   * `look` has one more rule, because its default depends on the scene: once
   * any scene has an origin or a look of its own, every scene start gets a key
   * for where that scene looks.
   *
   * An animation at the top level owns its property for the whole piece, so no
   * scene can also write it.
   */
  private propertyTracks(spec: PropertySpec): Map<string, Key[]> {
    const out = new Map<string, Key[]>();
    const tracks = spec.tracks!;
    const top = this.inOrder(this.pieceMotions.filter((m) => m.name === spec.name));
    const perScene = this.scenes.map((s) => this.inOrder(s.motions.filter((m) => m.name === spec.name)));
    const look = spec.name === "look";
    const rest: readonly number[] = look ? [this.width / 2, this.height / 2, 0] : (spec.defaults ?? tracks.map(() => 0));

    const still = top.length === 1 && !top[0]!.step && top[0]!.keys.length === 1 ? top[0]! : undefined;
    if (top.length > 0 && still === undefined) {
      for (const m of perScene.flat()) {
        this.report("E305", m.stmt.span, `"${spec.name}" is animated for the whole piece on line ${top[0]!.stmt.span.line}: a scene cannot set it as well`);
      }
      tracks.forEach((track, i) => {
        const keys: Key[] = [];
        for (const m of top) {
          if (i >= m.tracks.length) continue;
          // A step that opens the track starts from the default, and so does a Z that the first statement leaves out; an
          // animation's first value holds from the start, as on a layer.
          if (keys.length === 0 && (m.step || m !== top[0]) && round(m.t0) > 0) jump(keys, 0, rest[i]!);
          write(keys, m, i);
        }
        if (keys.length > 0) out.set(track, keys);
      });
      return out;
    }

    const base = tracks.map((_, i) => (still !== undefined && i < still.tracks.length ? still.keys[0]!.v[i]! : rest[i]!));
    const sceneWrites = perScene.some((ms) => ms.length > 0);
    const everyScene = look && (sceneWrites || this.scenes.some((s) => s.stmt.origin !== undefined));
    if (!sceneWrites && !everyScene) {
      if (still !== undefined) still.tracks.forEach((track, i) => out.set(track, [{ f: still.keys[0]!.f, v: still.keys[0]!.v[i]!, ease: hold() }]));
      return out;
    }

    tracks.forEach((track, i) => {
      const written = everyScene || (still !== undefined && i < still.tracks.length) || perScene.some((ms) => ms.some((m) => i < m.tracks.length));
      if (!written) return;
      const keys: Key[] = [];
      let wrote = false;
      this.scenes.forEach((scene, n) => {
        const ms = perScene[n]!.filter((m) => i < m.tracks.length);
        const home = look ? tidy(scene.info.origin[i]! + base[i]!) : base[i]!;
        const first = perScene[n]![0];
        const opening = first !== undefined && !first.step && i < first.tracks.length ? first : undefined;
        const value = opening === undefined ? home : opening.keys[0]!.v[i]!;
        // An opening move that starts just before the frame the scene does is on its way by then: the cut is where it starts.
        const start = Math.min(scene.info.start, opening?.t0 ?? Infinity);
        if (everyScene || wrote || value !== base[i]) cut(keys, start, value);
        for (const m of ms) write(keys, m, i);
        wrote = ms.length > 0;
      });
      const last = this.scenes[this.scenes.length - 1];
      if (wrote && !look && last !== undefined) cut(keys, last.info.end, base[i]!);
      // A track holds its first value before its first key, so one that starts late needs its resting value first.
      if (keys.length > 0 && keys[0]!.f > EPS) keys.unshift({ f: 0, v: base[i]!, ease: hold() });
      if (keys.length > 0) out.set(track, keys);
    });
    return out;
  }

  /**
   * A flash is a one-shot: full on the frame it starts on, gone its length
   * later, eased with `arrive`. The curve falls so steeply that a start
   * between two frames would have the first of them drawn at a tenth of the
   * flash or less, so the whole of it moves to the frame. Its colour is held
   * from its start.
   */
  private flashTracks(): Map<string, Key[]> {
    const out = new Map<string, Key[]>();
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
    if (kept.length === 0) return out;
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
    out.set("flash", flash);
    out.set("flashR", channels[0]);
    out.set("flashG", channels[1]);
    out.set("flashB", channels[2]);
    return out;
  }

  protected pieceTracks(): { camera: Tracks; finish: Tracks } {
    const built = new Map<string, Key[]>();
    for (const spec of PROPERTIES) {
      if (spec.scope === "element") continue;
      for (const [track, keys] of this.propertyTracks(spec)) built.set(track, keys);
    }
    for (const [track, keys] of this.flashTracks()) built.set(track, keys);
    const pick = (names: readonly string[]): Tracks => {
      const tracks: Tracks = {};
      for (const name of names) {
        const keys = built.get(name);
        if (keys !== undefined) tracks[name] = { keys };
      }
      return tracks;
    };
    return { camera: pick(CAMERA_TRACKS), finish: pick(FINISH_TRACKS) };
  }
}
