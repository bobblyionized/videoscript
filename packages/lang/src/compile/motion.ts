/**
 * Motion: from a property's statements, with their steps and easings, to the
 * keys on its tracks.
 *
 * Built on times.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). It goes in two steps: `motion` reads one statement
 * and says which keys it asks for; `write` puts them on a track, after what is
 * there already, and rounds what has to be on a whole frame. `tracksOf` does
 * that for all the statements of a block, whatever they are about: a layer, or
 * the camera and the finish of a scene or of the piece.
 */
import { correction } from "../diagnostics.js";
import type { ChainStep, PropStmt, Value } from "../syntax/ast.js";
import { DEFAULT_EASE, EASINGS } from "../timeline/easing.js";
import type { EaseSpec, EffectKind, Key, RGBA, Tracks } from "../timeline/ir.js";
import { EFFECTS, isEffect } from "./effects.js";
import type { PropertySpec } from "./properties.js";
import { EPS, SLACK, Times, round, type Block } from "./times.js";
import { hundredth, tidy } from "./units.js";
import { isNone } from "./values.js";

/** One property statement, resolved: the keys it asks for on each of its tracks. */
export interface Motion {
  stmt: PropStmt;
  name: string;
  /** The tracks it writes; a key's `v` has one number for each. */
  tracks: readonly string[];
  /** How many of them, at the end, are for shares of a panel's box. */
  shares: number;
  /** The first key has no ease. */
  keys: { f: number; v: number[]; ease?: EaseSpec }[];
  /** When the first key and the last one are. Exact, as the keys are: only `write` rounds what has to be. */
  t0: number;
  t1: number;
  /** A still value written with `at`: a step at that time, not a value for the whole block. */
  step: boolean;
}

/** A copy of an easing, so that a timeline is a tree of its own and shares nothing with the table or with another timeline. */
export function copyEase(e: EaseSpec): EaseSpec {
  switch (e.kind) {
    case "bezier":
      return { kind: "bezier", p: [e.p[0], e.p[1], e.p[2], e.p[3]] };
    case "spring":
      return { kind: "spring", mass: e.mass, stiffness: e.stiffness, damping: e.damping };
    case "fn":
      return { kind: "fn", name: e.name };
    case "hold":
      return { kind: "hold" };
  }
}
export const hold = (): EaseSpec => ({ kind: "hold" });

/**
 * Has a track take the value `v` on frame `f`, at once. A move that would end
 * a fraction of a frame later ends on that frame instead: a frame shows what
 * was there before the jump or what is there after it, never a bit of both.
 */
export function jump(keys: Key[], f: number, v: number): void {
  for (let i = keys.length - 1; i >= 0 && keys[i]!.f > f; i--) keys[i]!.f = f;
  // A value this leaves no time at all goes. At the start of a track it would even win: `evalTrack` takes the first key there.
  for (let last = keys[keys.length - 1]; last !== undefined && last.f === f; last = keys[keys.length - 1]) {
    const before = keys[keys.length - 2];
    const endsMove = before !== undefined && before.f < f && last.ease?.kind !== "hold";
    if (endsMove) break;
    keys.pop();
  }
  keys.push({ f, v, ease: hold() });
}

/**
 * Writes one statement on one track, after everything that is before it in
 * time. `i` is the track's place among the statement's values.
 *
 * Where the value is another than the track had, it jumps, and a jump falls on
 * a whole frame. The move that may follow keeps its exact time: when the frame
 * is ahead of it, a second key marks where it starts; when the frame is behind
 * it, no frame lies in between, and the move's own start is the jump.
 */
export function write(keys: Key[], m: Motion, i: number): void {
  const t0 = m.keys[0]!.f;
  const v = m.keys[0]!.v[i]!;
  const steps = m.keys.slice(1);
  const last = keys[keys.length - 1];
  const start = steps.length === 0 ? round(t0) : t0;
  if (last !== undefined && last.v !== v) {
    const f = Math.min(round(t0), start);
    jump(keys, f, v);
    if (f < start) keys.push({ f: start, v, ease: hold() });
  } else if (last === undefined || start > last.f + EPS) keys.push({ f: start, v, ease: hold() });
  // Never back in time, not even by the fraction of a frame that a jump just before it was rounded up.
  for (const k of steps) keys.push({ f: Math.max(k.f, keys[keys.length - 1]!.f), v: k.v[i]!, ease: copyEase(k.ease!) });
}

export class Motions extends Times {
  private ease(step: ChainStep): EaseSpec | undefined {
    const name = step.ease ?? DEFAULT_EASE;
    const spec = Object.hasOwn(EASINGS, name) ? EASINGS[name] : undefined;
    if (spec !== undefined) return spec;
    const span = step.easeSpan ?? step.span;
    const message = `unknown easing "${name}"`;
    // `spring` is the name of the whole family. The one that is meant by it is its default.
    if (name === "spring") this.report("E203", span, message, correction(span, { suggestion: "spring.default", safe: true }));
    else this.misspelt("E203", span, message, name, Object.keys(EASINGS));
    return undefined;
  }

  /** The ratio a percent stands for; `undefined` for anything else. */
  protected ratio(value: Value): number | undefined {
    const v = this.deref(value);
    return v !== undefined && v.kind === "num" && v.unit === "%" ? hundredth(v.value) : undefined;
  }

  /** A tuple of a place or a size inside a panel: all its numbers in pixels, and then, for each that can be a share of the panel's box, the share. */
  private withShares(spec: PropertySpec, many: number, values: readonly Value[]): number[] | undefined {
    if (!this.count(spec, values)) return undefined;
    const shares = values.slice(0, many).map((v) => this.ratio(v));
    const pixels = this.numbers(spec, values.map((v, i): Value => (shares[i] === undefined ? v : { kind: "num", value: 0, unit: "px", span: v.span })));
    if (pixels === undefined) return undefined;
    const low = shares.findIndex((share) => share !== undefined && spec.range !== undefined && share < spec.range[0]);
    if (low >= 0) {
      this.report("E209", values[low]!.span, `"${spec.name}" is ${spec.rangeText ?? "out of range"}`);
      return undefined;
    }
    return [...pixels, ...shares.map((share) => share ?? 0)];
  }

  /**
   * One tuple of an effect: its numbers, with those that are not written as they are at rest, and its colour. What may
   * be left out is told from the next thing by what it is: `glow 40px red` has no strength.
   */
  protected effectTuple(spec: PropertySpec, kind: EffectKind, values: readonly Value[]): { numbers: number[]; color: RGBA | null } | undefined {
    if (!this.count(spec, values)) return undefined;
    const numbers: number[] = [];
    let color: RGBA | null = null;
    let next = 0;
    for (const slot of EFFECTS[kind].slots) {
      const value = values[next];
      if (slot.kind === "color") {
        if (value === undefined && slot.free === true) continue;
        const found = this.color(value!, slot.what);
        if (found === undefined) return undefined;
        color = found;
      } else {
        const isNumber = value !== undefined && this.deref(value)?.kind === "num";
        if (slot.rest !== undefined && !isNumber) {
          numbers.push(slot.rest);
          continue;
        }
        const n = this.number(value!, slot.kind, slot.what);
        if (n === undefined) return undefined;
        if (slot.range !== undefined && (n < slot.range[0] || n > slot.range[1])) {
          this.report("E209", value!.span, `${slot.what} ${slot.rangeText}`);
          return undefined;
        }
        numbers.push(n);
      }
      next++;
    }
    if (next === values.length) return { numbers, color };
    this.report("E110", values[next]!.span, `"${kind}" takes ${spec.usage}, in this order: this value is one too many`);
    return undefined;
  }

  /** One tuple of a property that can change over time, as the numbers its tracks take. `origin` is added to a scene's `look`, and `shares` says that a percent can be one of a panel. */
  private tuple(spec: PropertySpec, values: readonly Value[], origin: readonly number[] | undefined, shares: boolean): number[] | undefined {
    if (spec.name === "fill") {
      if (!this.count(spec, values)) return undefined;
      const v = this.deref(values[0]!);
      if (v === undefined) return undefined;
      if (v.kind === "paint" || isNone(v)) {
        this.report("E212", values[0]!.span, `a fill that changes over time is a solid colour throughout, not ${v.kind === "paint" ? "a gradient" : '"none"'}`);
        return undefined;
      }
      return this.colorOf(v, values[0]!.span, '"fill"');
    }
    if (isEffect(spec.name)) return this.effectTuple(spec, spec.name, values)?.numbers;
    // What the camera is focused on is no number: see focus.ts.
    if (spec.name === "dof") {
      const [first] = values;
      if (first?.kind === "ident" && first.name === "focus") {
        this.report("E110", first.span, 'before "focus", "dof" takes how soft things far away are, as in "dof 40px focus card"');
        return undefined;
      }
      return this.count(spec, values) ? this.numbers(spec, values.slice(0, 1)) : undefined;
    }
    if (spec.shares !== undefined && shares) return this.withShares(spec, spec.shares.length, values);
    const lost = spec.shares === undefined ? -1 : values.findIndex((v, i) => spec.slots[i] === "length" && i < spec.shares!.length && this.ratio(v) !== undefined);
    if (lost >= 0) {
      this.report("E204", values[lost]!.span, `"${spec.name}" takes pixels here: a percent is a share of the panel that an element is inside of, and this one is not inside a panel`);
      return undefined;
    }
    const out = this.numbers(spec, values);
    if (out === undefined) return undefined;
    // One scale is the scale of both axes.
    if (spec.name === "scale" && out.length === 1) out.push(out[0]!);
    if (origin !== undefined) {
      for (let i = 0; i < out.length; i++) out[i] = tidy(out[i]! + origin[i]!);
    }
    return out;
  }

  /** Resolves one statement of a property that can change over time: its values, its easings, and when each key falls. */
  protected motion(p: PropStmt, spec: PropertySpec, block: Block, origin?: readonly number[]): Motion | undefined {
    const { chain } = p;
    /** The tracks behind those of the property, for the shares. All its statements in a panel write them: one in pixels ends the share of the one before it. */
    const shares = block.inPanel === true ? (spec.shares ?? []) : [];
    const tuples: number[][] = [];
    for (const values of [chain.start, ...chain.steps.map((s) => s.values)]) {
      const t = this.tuple(spec, values, origin, shares.length > 0);
      if (t === undefined) return undefined;
      tuples.push(t);
    }
    const parts = tuples[0]!.length - shares.length;
    const odd = tuples.findIndex((t) => t.length - shares.length !== parts);
    if (odd > 0) {
      this.report("E110", chain.steps[odd - 1]!.span, `"${p.name}" starts with ${parts} values, so every step needs ${parts} too`);
      return undefined;
    }
    const eases: EaseSpec[] = [];
    for (const step of chain.steps) {
      const ease = this.ease(step);
      if (ease === undefined) return undefined;
      eases.push(ease);
    }

    let t = block.t0;
    if (chain.at !== undefined) {
      const at = this.time(chain.at, block, '"at"');
      if (at === undefined) return undefined;
      if (block.sound && at <= block.t0 - SLACK) {
        this.report("E304", chain.at.span, `"${p.name}" cannot start before ${this.where(block)} does`);
        return undefined;
      }
      if (this.startsTooLate(`"${p.name}"`, at, block, chain.at.span)) return undefined;
      t = block.sound ? Math.max(at, block.t0) : at;
    }
    const keys: Motion["keys"] = [{ f: tidy(t), v: tuples[0]! }];
    for (let i = 0; i < chain.steps.length; i++) {
      const step = chain.steps[i]!;
      let length: number;
      if (step.over !== undefined) {
        const over = this.duration(step.over, '"over"');
        if (over === undefined) return undefined;
        if (over <= 0) {
          this.report("E303", step.over.span, "a step takes longer than zero");
          return undefined;
        }
        length = over;
      } else if (i < chain.steps.length - 1) {
        this.report("E303", step.span, 'this step needs "over": without it, it takes all the time that is left and the next step has none');
        return undefined;
      } else {
        // The time left in the block. In a block that is not sound that is not known, and one frame stands in.
        length = block.sound ? block.t1 - t : 1;
        if (length <= EPS) {
          this.report("E303", step.span, `no time is left in ${this.where(block)} for this step: give it "over", or start it earlier`);
          return undefined;
        }
      }
      t += length;
      keys.push({ f: tidy(t), v: tuples[i + 1]!, ease: eases[i]! });
    }
    return {
      stmt: p, name: spec.name, shares: shares.length, tracks: [...spec.tracks!.slice(0, parts), ...shares], keys,
      t0: keys[0]!.f, t1: keys[keys.length - 1]!.f, step: chain.steps.length === 0 && chain.at !== undefined,
    };
  }

  /**
   * The statements on one property of one block, in time order, with any that
   * overlap an earlier one reported and left out. Two may meet end to start;
   * two may not cover the same time, or start at the same time.
   */
  protected inOrder(motions: readonly Motion[]): Motion[] {
    const sorted = [...motions].sort((a, b) => a.t0 - b.t0 || a.stmt.span.line - b.stmt.span.line);
    const kept: Motion[] = [];
    for (const m of sorted) {
      const prev = kept[kept.length - 1];
      if (prev !== undefined && (m.t0 < prev.t1 - EPS || m.t0 <= prev.t0 + EPS)) {
        // Blame the one written second, whichever starts first.
        const [first, second] = prev.stmt.span.line <= m.stmt.span.line ? [prev, m] : [m, prev];
        this.report("E305", second.stmt.span, `"${m.name}" is already set for this time, on line ${first.stmt.span.line}: two statements on one property cannot overlap`);
        continue;
      }
      kept.push(m);
    }
    return kept;
  }

  /**
   * The tracks of `names` that the statements of a block make, in that order.
   * On each track the first statement's start value holds from before its first
   * key, as `evalTrack` has it; every later statement holds the value before it
   * until its own start (see `write`). A step (a still value with `at`) that
   * opens a track starts from the value at rest, and so does a track that the
   * first statement leaves out: the Z that only a later `pos` has must not show
   * before that one starts.
   */
  protected tracksOf(motions: readonly Motion[], names: readonly string[], block: Block, atRest: (track: string) => number): Tracks {
    const built = new Map<string, Key[]>();
    const own = motions.filter((m) => names.includes(m.tracks[0]!));
    for (const name of new Set(own.map((m) => m.name))) {
      this.inOrder(own.filter((other) => other.name === name)).forEach((m, nth) => {
        m.tracks.forEach((track, i) => {
          let keys = built.get(track);
          if (keys === undefined) built.set(track, (keys = []));
          if (keys.length === 0 && (m.step || nth > 0) && round(m.t0) > block.start) keys.push({ f: block.start, v: atRest(track) });
          write(keys, m, i);
        });
      });
    }
    // A share that is nothing all along says nothing.
    const isShare = new Set(motions.flatMap((m) => m.tracks.slice(m.tracks.length - m.shares)));
    for (const [name, keys] of built) if (isShare.has(name) && keys.every((k) => k.v === 0)) built.delete(name);
    // Nothing comes before a track's first key, so there is nothing for it to hold.
    for (const keys of built.values()) delete keys[0]!.ease;
    const tracks: Tracks = {};
    for (const name of names) {
      const keys = built.get(name);
      if (keys !== undefined) tracks[name] = { keys };
    }
    return tracks;
  }
}
