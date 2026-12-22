/**
 * Palettes that change: what a scene gives the names of the piece's palette
 * for another meaning, and when.
 *
 * Built on focus.ts, as one of the classes that make up the compiler
 * (compile.ts lists them). All scenes are gone through before anything in them
 * is read, since a colour that is made from a name which changes keeps the
 * name, and every other colour is worked out at once.
 *
 * The colours in such a palette are those that the piece's palette has, so that
 * two names can change places, and nothing goes round in a circle. The other way
 * it goes on: a colour that the piece's palette makes from another one follows
 * that wherever it changes.
 */
import type { PaletteEntry, PaletteStmt, PalettesStmt, Span, Value } from "../syntax/ast.js";
import type { Color, ColorTracks, EaseSpec, RGBA } from "../timeline/ir.js";
import { lineOf } from "./findings.js";
import { Focusing } from "./focus.js";
import { MAX_KEYS, copyEase, hold, jump, same, type PointKey } from "./motion.js";
import { colorKeys } from "./paints.js";
import { put } from "./scope.js";
import { EPS, SLACK, noted, round, type Block, type SceneRec } from "./times.js";
import { tidy } from "./units.js";

/** One palette of a scene: at a time, some names go to other colours. */
interface Turn {
  t: number;
  colors: ReadonlyMap<string, RGBA>;
}
/** A statement on the palette, resolved. */
interface Change {
  span: Span;
  turns: readonly Turn[];
  /** How long each turn takes; without it, it is a jump. */
  over: { length: number; ease: EaseSpec } | undefined;
  /** From its first turn until the last one has arrived. */
  t0: number;
  t1: number;
}

export class Palettes extends Focusing {
  protected readonly scenes: SceneRec[] = [];

  protected sceneBlock(rec: SceneRec): Block {
    return { t0: rec.t0, t1: rec.t1, start: rec.info.start, end: rec.info.end, scene: rec, kind: "scene", sound: rec.sound, last: {} };
  }

  /** What the palette is in every scene, and which names keep their name because of that. */
  protected readPalettes(): void {
    const everywhere = new Set<string>();
    let followers: ReadonlyMap<string, readonly string[]> | undefined;
    for (const rec of this.scenes) {
      const block = this.sceneBlock(rec);
      const changes: Change[] = [];
      for (const s of rec.stmt.body) {
        if (s.kind !== "palette" && s.kind !== "palettes") continue;
        this.findings.at(s.span, s.copy);
        const change = s.kind === "palette" ? this.oneTurn(s, block) : this.row(s, block);
        noted(block, "palette", {
          t0: change?.t0 ?? 0, t1: change?.t1 ?? 0, line: s.span, sound: change !== undefined,
          open: s.kind === "palettes" && s.times === undefined ? 'a "times"' : undefined, before: undefined,
        });
        if (change !== undefined) changes.push(change);
        const start = change === undefined ? block.start : round(change.t0);
        for (const one of s.kind === "palettes" ? [s, ...s.body] : [s]) if (one.id !== undefined) this.statement(one.id, one, start, block.end);
      }
      if (changes.length === 0) continue;
      followers ??= this.followers();
      const changing = this.sceneColors(rec, changes, followers);
      rec.changing = changing;
      for (const name of changing) everywhere.add(name);
    }
    this.changing = everywhere;
  }

  // ---- statements ----

  private oneTurn(s: PaletteStmt, block: Block): Change | undefined {
    const colors = this.meanings(s.entries);
    if (colors === undefined) return undefined;
    const over = this.arrival(s);
    if (over === null) return undefined;
    const t = s.at === undefined ? block.t0 : this.begins(s.at, "this palette", s.span, block, "palette");
    if (t === undefined) return undefined;
    return this.fits(s, { span: s.span, turns: [{ t, colors }], over, t0: t, t1: t + (over?.length ?? 0) }, block);
  }

  private row(s: PalettesStmt, block: Block): Change | undefined {
    const lines: ReadonlyMap<string, RGBA>[] = [];
    for (const line of s.body) {
      if (line.kind !== "paletteLine") continue;
      const colors = this.meanings(line.entries);
      if (colors === undefined) return undefined;
      lines.push(colors);
    }
    // Its lines could not be read, and that is reported.
    if (lines.length === 0) return undefined;
    const over = this.arrival(s);
    if (over === null) return undefined;
    const every = this.period(s.every, "one palette is there for longer than zero");
    if (every === undefined) return undefined;
    if (over !== undefined && over.length >= every + SLACK) {
      this.report("E303", s.every.span, `this takes ${tidy(over.length)} frames and starts again after ${tidy(every)}: give it less time, or let it start again later`);
      return undefined;
    }
    let count = Infinity;
    if (s.times !== undefined) {
      const times = this.times(s.times);
      if (times === undefined) return undefined;
      count = times * lines.length;
    }
    const t0 = s.at === undefined ? block.t0 : this.begins(s.at, "this row of palettes", s.span, block, "palette");
    if (t0 === undefined) return undefined;
    // The scene ends a row that does not say how often it goes. In a scene that is not sound one round stands for all.
    if (s.times === undefined) count = block.sound ? Math.max(1, Math.ceil((block.t1 - t0 - EPS) / every)) : lines.length;
    else if (block.sound && round(t0 + (count - 1) * every) >= block.end) {
      this.report("E302", s.span, `this row of palettes is not over when ${this.where(block)} ends, where every name has its own colour again: let it run fewer times, or start it earlier`);
      return undefined;
    }
    if (count > MAX_KEYS) {
      this.report("E209", s.every.span, `this comes to ${count} changes, which is more than ${MAX_KEYS}: let the palette change less often, or say how often with "times"`);
      return undefined;
    }
    const names = new Set(lines.flatMap((colors) => [...colors.keys()]));
    if (!this.room(s.span, count, names.size)) return undefined;
    const turns = Array.from({ length: count }, (_, i): Turn => ({ t: t0 + i * every, colors: lines[i % lines.length]! }));
    const change: Change = { span: s.span, turns, over, t0, t1: turns[count - 1]!.t + (over?.length ?? 0) };
    return s.times === undefined ? { ...change, t1: block.t1 } : this.fits(s, change, block);
  }

  /** Reports a change that the scene leaves no time for. */
  private fits(s: PaletteStmt | PalettesStmt, change: Change, block: Block): Change | undefined {
    if (!block.sound || change.t1 < block.t1 + SLACK) return change;
    this.report("E302", s.span, `this palette is still changing when ${this.where(block)} ends, where every name has its own colour again: shorten it, or start it earlier`);
    return undefined;
  }

  /** How long a change takes, and with which easing. Undefined for one at once, and null, with a report, when it cannot be told. */
  private arrival(s: PaletteStmt | PalettesStmt): Change["over"] | null {
    if (s.over === undefined) return undefined;
    const ease = this.ease(s);
    if (ease === undefined) return null;
    const length = this.duration(s.over, '"over"');
    if (length !== undefined && length > 0) return { length, ease };
    if (length !== undefined) this.report("E303", s.over.span, 'a change takes longer than zero: for one at once, leave the "over" out');
    return null;
  }

  /** What a palette gives its names. Undefined, with a report, when one is not a name of the piece's palette, or its colour is none. */
  private meanings(entries: readonly PaletteEntry[]): ReadonlyMap<string, RGBA> | undefined {
    const colors = new Map<string, RGBA>();
    for (const { name, nameSpan, color: value } of entries) {
      if (!this.palette.has(name)) {
        const other = this.meaningOf(name);
        if (other === undefined) this.unknownName("E201", nameSpan, `unknown palette colour "${name}"`, name, [...this.palette.keys()]);
        else this.report("E201", nameSpan, `"${name}" is ${other}, and a palette in a scene gives another meaning to a name that the palette at the top has`);
        return undefined;
      }
      if (colors.has(name)) {
        this.report("E206", nameSpan, `"${name}" is given twice in one palette`);
        return undefined;
      }
      const color = this.color(value, `the palette colour "${name}"`);
      if (color === undefined) return undefined;
      // No name keeps its name yet.
      colors.set(name, color as RGBA);
      if ((color as RGBA)[3] < 1) this.sheer = true;
    }
    return colors;
  }

  // ---- tracks ----

  /** For each palette name those whose colour the piece's palette makes from it. */
  private followers(): ReadonlyMap<string, readonly string[]> {
    const out = new Map<string, string[]>();
    const follow = (value: Value, name: string): void => {
      const v = this.deref(value);
      if (v?.kind === "mix") for (const part of v.of) follow(part, name);
      else if (v?.kind === "ident" && this.palette.has(v.name)) out.set(v.name, [...(out.get(v.name) ?? []), name]);
    };
    for (const [name, rec] of this.palette) follow(rec.entry.color, name);
    return out;
  }

  /** Writes what the names of a scene are, and says which of them are something else than in the rest of the piece. */
  private sceneColors(rec: SceneRec, changes: readonly Change[], followers: ReadonlyMap<string, readonly string[]>): ReadonlySet<string> {
    const { info } = rec;
    const byName = new Map<string, Change[]>();
    for (const change of changes) {
      for (const name of new Set(change.turns.flatMap(({ colors }) => [...colors.keys()]))) byName.set(name, [...(byName.get(name) ?? []), change]);
    }
    // To give a name the colour it has changes nothing.
    const changing = new Set([...byName].filter(([name, all]) => all.some(({ turns }) => turns.some(({ colors }) => {
      const [own, color] = [this.palette.get(name)!.color, colors.get(name)];
      return own !== undefined && color !== undefined && !same(own, color);
    }))).map(([name]) => name));
    // What is added on the way is gone through as well.
    for (const name of changing) for (const follower of followers.get(name) ?? []) changing.add(follower);

    const colors: ColorTracks = {};
    this.changing = changing;
    for (const [name, { entry, color }] of this.palette) {
      if (color === undefined || !changing.has(name)) continue;
      const keys: PointKey<Color>[] = [{ f: info.start, v: this.color(entry.color, `the palette colour "${name}"`)! }];
      for (const change of this.inTurn(name, byName.get(name) ?? [])) turned(keys, name, change);
      delete keys[0]!.ease;
      put(colors, name, { keys: colorKeys(keys) });
    }
    this.changing = new Set();
    info.colors = colors;
    return changing;
  }

  /** The changes of one name in the order of time, with any that overlap an earlier one reported and left out. */
  private inTurn(name: string, changes: readonly Change[]): Change[] {
    const kept: Change[] = [];
    for (const change of [...changes].sort((a, b) => a.t0 - b.t0 || a.span.line - b.span.line)) {
      const prev = kept[kept.length - 1];
      if (prev === undefined || (change.t0 >= prev.t1 - EPS && change.t0 > prev.t0 + EPS)) {
        kept.push(change);
        continue;
      }
      const [first, second] = prev.span.line <= change.span.line ? [prev, change] : [change, prev];
      this.findings.at(second.span, undefined);
      this.report("E305", second.span, `"${name}" is already changing at this time, on ${lineOf(first.span, second.span)}: two palettes cannot give one name a colour at once`);
    }
    return kept;
  }
}

/** Has a name go through the turns of a change that are about it, after all that it has gone through. */
function turned(keys: PointKey<Color>[], name: string, { turns, over }: Change): void {
  for (const { t, colors } of turns) {
    const v = colors.get(name);
    const last = keys[keys.length - 1]!;
    if (v === undefined || same(last.v, v)) continue;
    if (over === undefined) {
      jump(keys, round(t), v);
      continue;
    }
    if (t > last.f + EPS) keys.push({ f: tidy(t), v: last.v, ease: hold() });
    keys.push({ f: Math.max(tidy(t + over.length), last.f), v, ease: copyEase(over.ease) });
  }
}
