/**
 * What the camera is focused on: from the names in the `dof` lines of a block
 * to how much each of them counts at a time.
 *
 * Built on elements.ts, as one of the classes that make up the compiler
 * (compile.ts lists them), because the names are those of elements. A `dof` is
 * read where it stands, and its names are looked up when every element is
 * there: a thing may be written after the line that focuses on it.
 *
 * A step from one thing to another is a pull of focus: one counts for less and
 * less, the other for more and more, by the easing of the step, and the camera
 * is focused on the mean of the two. So each of them has a track, which is 1
 * where it alone is meant. These are written by the same lines as the strength
 * of the blur, and therefore with it, as tracks of one property.
 */
import type { PropStmt, Span } from "../syntax/ast.js";
import type { Focus, Tracks } from "../timeline/ir.js";
import { evalTrack } from "../timeline/tracks.js";
import { Elements } from "./elements.js";
import type { Motion } from "./motion.js";
import { describeValue } from "./values.js";

/** An element, by its ID, or null for the point the camera looks at, which is meant where nothing is said. */
type Thing = string | null;
interface NameAt {
  name: string;
  at: Span;
}

/** What the tracks are called until they are taken apart again. */
const PREFIX = "focus.";

export interface Focused {
  motions: Motion[];
  /** The tracks that were added, and what each is at before the first line begins. */
  added: Map<string, number>;
  things: Thing[];
}

export class Focusing extends Elements {
  /** What the keys of each `dof` are focused on, as it is written. */
  private readonly written = new Map<Motion, (NameAt | null)[]>();

  /** Reads what a `dof` is focused on, step by step. False, with a report, when it cannot be read. */
  protected readFocus(p: PropStmt, m: Motion): boolean {
    const names: (NameAt | null)[] = [];
    for (const [, word, name] of [p.chain.start, ...p.chain.steps.map((step) => step.values)]) {
      if (word === undefined) {
        names.push(null);
        continue;
      }
      const message = '"dof" takes a radius, and after it only "focus" and the name of an element';
      if (word.kind !== "ident") this.report("E204", word.span, `${message}, not ${describeValue(word)}`);
      else if (word.name !== "focus") this.misspelt("E209", word.span, message, word.name, ["focus"]);
      else if (name === undefined) this.report("E110", word.span, 'after "focus" comes the name of an element, the ID at the end of its line');
      else if (name.kind !== "ident") this.report("E204", name.span, `"focus" takes the name of an element, the ID at the end of its line, not ${describeValue(name)}`);
      else {
        names.push({ name: name.name, at: name.span });
        continue;
      }
      return false;
    }
    this.written.set(m, names);
    return true;
  }

  /**
   * The motions of a block, with the tracks of what they are focused on added to those of `dof`, and without a `dof`
   * whose name is that of nothing. `scene` is the block's, and `piece` what the whole piece is focused on, which is
   * what the scene comes from when its first `dof` begins later than it does.
   */
  protected withFocus(motions: readonly Motion[], scene: { name: string; start: number } | null, piece: readonly Focus[]): Focused {
    const on = new Map<Motion, Thing[]>();
    const kept = motions.filter((m) => {
      const names = this.written.get(m);
      if (names === undefined) return true;
      const things = names.map((named) => (named === null ? null : this.thing(named, m.stmt, scene?.name ?? null)));
      if (!things.every((thing) => thing !== undefined)) return false;
      on.set(m, things);
      return true;
    });
    const things = [...new Set<Thing>([...on.values()].flat())];
    if (things.every((thing) => thing === null)) return { motions: kept, added: new Map(), things: [] };
    const before = new Map<Thing, number>(piece.map(({ of, weight }) => [of, evalTrack(weight, scene?.start ?? 0, 0)]));
    if (before.size === 0) before.set(null, 1);
    for (const [thing, weight] of before) if (weight !== 0 && !things.includes(thing)) things.push(thing);
    const names = things.map((_, i) => `${PREFIX}${i}`);
    return {
      things,
      added: new Map(names.map((name, i) => [name, before.get(things[i]!) ?? 0])),
      motions: kept.map((m) => {
        const of = on.get(m);
        if (of === undefined) return m;
        return { ...m, tracks: [...m.tracks, ...names], keys: m.keys.map((key, i) => ({ ...key, v: [...key.v, ...things.map((thing) => (thing === of[i] ? 1 : 0))] })) };
      }),
    };
  }

  /** Takes the added tracks out again: the camera's own, and what it is focused on. */
  protected splitFocus(tracks: Tracks, things: readonly Thing[]): { camera: Tracks; focus: Focus[] } {
    const camera: Tracks = {};
    for (const [name, track] of Object.entries(tracks)) if (!name.startsWith(PREFIX)) camera[name] = track;
    const focus: Focus[] = [];
    things.forEach((of, i) => {
      const weight = tracks[`${PREFIX}${i}`];
      if (weight !== undefined && weight.keys.some((key) => key.v !== 0)) focus.push({ of, weight });
    });
    return { camera, focus };
  }

  /** The element that a name after "focus" is that of. */
  private thing({ name, at }: NameAt, stmt: PropStmt, scene: string | null): string | undefined {
    const layer = this.elementNamed(name, stmt);
    if (layer === undefined) {
      this.unknownName("E201", at, `there is no element called "${name}": "focus" takes the ID at the end of an element's line, as in "rect 200 200  #${name}"`, name, this.elementNames());
      return undefined;
    }
    let problem: string | undefined;
    if (layer.kind === "backdrop") problem = `"${name}" is a background, which is no place to focus on`;
    else if (layer.scene !== null && layer.scene !== scene) {
      problem = scene === null
        ? `"${name}" is in the scene "${layer.scene}": write this "dof" in that scene`
        : `"${name}" is in another scene, "${layer.scene}": the camera focuses on something in its own scene, or outside of all`;
    }
    if (problem === undefined) return layer.id;
    this.report("E209", at, problem);
    return undefined;
  }
}
