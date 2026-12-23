/**
 * What a script expects of itself, `expect text readable` and the like: each
 * measured on the timeline, and a warning where it is not so.
 *
 * Whoever reads such a warning cannot see the picture, and is going to act on
 * it. So each says what was measured, when and on what, and what would mend it.
 * What is about one text is reported where that is written, and all else on the
 * line of the expectation.
 *
 * One at the top level is for the whole piece, but for the scenes that expect
 * the same thing themselves: there theirs counts. The colours and the fonts are
 * counted for the piece in any case, since a scene has only some of them.
 */
import { lineOf } from "../compile/findings.js";
import { hexOf } from "../compile/units.js";
import type { Expectation, ExpectStmt, Span } from "../syntax/ast.js";
import { quoted, type Report } from "../syntax/lexer.js";
import type { RGBA, SceneInfo, Timeline } from "../timeline/ir.js";
import { isDecorative, layerIndex } from "../timeline/placement.js";
import { frameRecipe, type FrameRecipe } from "../timeline/recipe.js";
import { colourKey } from "../timeline/color.js";
import { coloursSeen, opacityWith, shadeWith, standsOut, type Colours } from "./colour.js";
import { Reading, type TextOn } from "./readable.js";
import { Stills } from "./still.js";

/** An expectation with its bound worked out: `margin` a share of the frame's shorter side, `still` in frames. */
export interface Expected {
  stmt: ExpectStmt;
  bound: number;
  /** The scene it is written in; null for one of the whole piece. */
  scene: SceneInfo | null;
}

/** What the compiler knows and the timeline does not say. */
export interface Facts {
  /** Where each element is written, by its ID, and in which copy. */
  written: ReadonlyMap<string, { span: Span; copy?: string }>;
  /** The font families of each text, by its ID. */
  fonts: ReadonlyMap<string, readonly string[]>;
  colours: Colours;
}

/** `about`: the line and the copy that a problem is found in, for one that is written once and there more often. */
type Say = (code: string, span: Span, message: string, about?: { span: Span; copy?: string }) => void;

/** Reports what is not as it is expected to be. The timeline is one that compiled without an error. */
export function checkExpectations(tl: Timeline, expected: readonly Expected[], facts: Facts, report: Report, back: (line: Span | null, copy?: string) => void): void {
  if (expected.length === 0 || tl.duration <= 0) return;
  const say: Say = (code, span, message, about) => {
    back(about?.span ?? null, about?.copy);
    report(code, span, message);
  };
  const check = new Check(tl, expected, facts, say);
  for (const one of expected) check[one.stmt.what](one);
}

const two = (n: number): string => n.toFixed(2);
/** At most this many colours or fonts are listed. */
const MOST = 12;

class Check implements Record<Expectation, (expected: Expected) => void> {
  private readonly reading: Reading;
  private readonly index;
  private readonly recipes = new Map<number, FrameRecipe>();
  private stills: Stills | undefined;

  constructor(private readonly tl: Timeline, private readonly all: readonly Expected[], private readonly facts: Facts, private readonly say: Say) {
    this.index = layerIndex(tl);
    this.reading = new Reading(tl);
  }

  // ---- texts ----

  text(expected: Expected): void {
    for (const text of this.texts(expected)) {
      const { from, frames, needs, outside } = this.reading.timeOf(text);
      if (frames >= needs - 1e-6) continue;
      const least = `${two(needs / this.tl.fps)} s`;
      // Rounded down: a time that is a little too short must not look long enough.
      const [has, since] = [`${two(Math.floor((frames / this.tl.fps) * 100 + 1e-6) / 100)} s`, this.when(from)];
      this.about("W501", text, frames > 0
        ? `can be read for ${has} (from ${since}) and needs ${least}: keep it for longer, let it come in faster, or say it in fewer words; one that nobody has to read says "decorative on"`
        : outside
          ? `cannot be read: its middle is outside the frame for all the time it is there, and it needs ${least} in it. Move it in, or let it stop on its way`
          : `is never all there to be read, and needs ${least}: some of it goes, or its time is over, before all of it has come (at ${since}). Let it come in faster, or go later`);
    }
  }

  contrast(expected: Expected): void {
    const least = expected.bound;
    for (const text of this.texts(expected)) {
      const { rest } = this.reading.timeOf(text);
      const found = rest === null ? null : standsOut(text, this.recipe(rest), this.reading);
      if (found === null || found.contrast >= least - 1e-6) continue;
      const { color, alpha, behind } = found;
      const part = Math.round(alpha * 100);
      const is = `${this.colour(color)}${part < 100 ? ` at ${part}%` : ""} on ${this.colour(behind)}`;
      const full = part < 100 ? opacityWith(least, color, behind) : null;
      const shade = shadeWith(least, color, behind);
      // Written out only as far as it is not enough, so that 4.496 does not read as the 4.5 it was to have.
      const has = Math.floor(found.contrast * 100 + 1e-6) / 100;
      this.about("W504", text, `has a contrast of ${has} to what is behind it, and ${least} is expected: ${is} (at ${this.when(rest!)}). ${full !== null ? `At ${full}% of its opacity it would have that`
        : shade !== null ? `In ${hexOf(shade)}${part < 100 ? ", and with nothing shining through it," : ""} it would have that` : "No shade of it has that: make what is behind it darker or lighter"}, and a plain shape between the two helps as well`);
    }
  }

  margin(expected: Expected): void {
    const { width, height } = this.tl;
    const least = expected.bound * Math.min(width, height);
    for (const text of this.texts(expected)) {
      const { rest } = this.reading.timeOf(text);
      const ink = rest === null ? null : this.reading.inkAt(text, rest);
      if (ink === null) continue;
      const sides = [["left", ink.left], ["right", width - ink.right], ["top", ink.top], ["bottom", height - ink.bottom]] as const;
      const [side, gap] = sides.reduce((a, b) => (b[1] < a[1] ? b : a));
      if (gap >= least - 0.5) continue;
      const [left, right, top, bottom] = sides.map(([, d]) => Math.ceil(least - d - 1e-6)) as [number, number, number, number];
      // Moved away from one edge it must not come too close to the one across.
      const fits = ink.right - ink.left <= width - 2 * least && ink.bottom - ink.top <= height - 2 * least;
      const ways = [left > 0 && `${left}px to the right`, right > 0 && `${right}px to the left`, top > 0 && `${top}px down`, bottom > 0 && `${bottom}px up`].filter((way) => way !== false);
      const share = `${Math.round(expected.bound * 1e4) / 100}% (${Math.round(least)}px)`;
      this.about("W505", text, `${gap < 0 ? `reaches ${Math.ceil(-gap - 1e-6)}px past the ${side} edge of the frame, and is to stay ${share} away from it`
        : `is ${Math.floor((gap / Math.min(width, height)) * 1000 + 1e-6) / 10}% (${Math.floor(gap + 1e-6)}px) from the ${side} edge of the frame, and ${share} is expected`} (at ${this.when(rest!)}): ${fits ? `move it ${ways.join(" and ")}, or make it smaller` : "there is no room for it in this size, so make it smaller or break it into lines"}`);
    }
  }

  /** The texts that an expectation is about: those that somebody has to read. */
  private texts({ stmt, scene }: Expected): TextOn[] {
    const own = new Set(scene === null ? this.all.flatMap((e) => (e.stmt.what === stmt.what && e.scene !== null ? [e.scene.name] : [])) : []);
    return this.reading.texts.filter(({ layer }) => !isDecorative(this.tl, layer) && (scene === null ? layer.scene === null || !own.has(layer.scene) : layer.scene === scene.name));
  }

  /** Reports something of a text, where that is written. */
  private about(code: string, { layer, words }: TextOn, message: string): void {
    const at = this.facts.written.get(layer.id);
    if (at !== undefined) this.say(code, at.span, `${quoted(words)} ${message}`, at);
  }

  // ---- what is counted ----

  palette({ stmt, bound, scene }: Expected): void {
    const seen = coloursSeen(this.tl, this.facts.colours, scene);
    if (seen.length <= bound) return;
    const inPlace = seen.filter(({ at }) => at !== undefined).length;
    this.say("W502", stmt.span, `${seen.length} colours are seen${scene === null ? "" : " in this scene"}, and no more than ${bound} ${bound === 1 ? "is" : "are"} expected: ${listed(seen, stmt.span)}. ${
      inPlace > 0 ? `Take a colour of the palette for ${inPlace === 1 ? "the one" : "those"} with a line behind ${inPlace === 1 ? "it" : "them"}, or` : "Do without one of them, or"} raise the number if all are meant`);
  }

  fonts({ stmt, bound, scene }: Expected): void {
    const seen = new Map<string, Span | undefined>();
    for (const { layer } of this.reading.texts) {
      if (scene !== null && layer.scene !== scene.name) continue;
      for (const family of this.facts.fonts.get(layer.id) ?? []) if (!seen.has(family)) seen.set(family, this.facts.written.get(layer.id)?.span);
    }
    if (seen.size <= bound) return;
    this.say("W503", stmt.span, `${seen.size} fonts are seen${scene === null ? "" : " in this scene"}, and no more than ${bound} ${bound === 1 ? "is" : "are"} expected: ${
      listed([...seen].map(([name, at]) => ({ name, ...(at !== undefined && { at }) })), stmt.span)}, each with the first text that has it. Set the odd one in one of the others, or raise the number if all are meant`);
  }

  // ---- what stands still ----

  still({ stmt, bound, scene }: Expected): void {
    this.stills ??= new Stills(this.tl);
    const own = scene === null ? this.all.flatMap((e) => (e.stmt.what === "still" && e.scene !== null ? [e.scene] : [])) : [];
    const spans: { from: number; to: number }[] = [];
    let at = scene?.start ?? 0;
    for (const { start, end } of own.sort((a, b) => a.start - b.start)) {
      if (start > at) spans.push({ from: at, to: start });
      at = Math.max(at, end);
    }
    const last = scene?.end ?? this.tl.duration;
    if (last > at) spans.push({ from: at, to: last });
    const runs = spans.flatMap((span) => this.stills!.longer(bound, span)).sort((a, b) => b.to - b.from - (a.to - a.from));
    const [longest, ...others] = runs;
    if (longest === undefined) return;
    const { fps } = this.tl;
    const said = others.slice(0, 3).sort((a, b) => a.from - b.from).map(({ from, to }) => `${this.when(from)} to ${this.when(to)}`);
    const rest = others.length - said.length;
    this.say("W506", stmt.span, `nothing moves for ${two((longest.to - longest.from) / fps)} s, from ${this.when(longest.from)} to ${this.when(longest.to)}, and no more than ${two(bound / fps)} s is expected${
      said.length === 0 ? "" : `; too long as well: ${said.join(", ")}${rest > 0 ? ` and ${rest} more` : ""}`}. Keep something moving there, as a camera that creeps in or a "sway" does, or let what comes next begin earlier`);
  }

  // ---- words ----

  private when(frame: number): string {
    return `${two(frame / this.tl.fps)}s`;
  }

  /** A colour by the name it has in the palette, with what that is, or as it is written. */
  private colour(color: RGBA): string {
    const own = Object.entries(this.tl.palette).find(([, c]) => colourKey(c) === colourKey(color));
    const hex = hexOf([color[0], color[1], color[2], 1]);
    return own === undefined ? hex : `${own[0]} (${hex})`;
  }

  private recipe(frame: number): FrameRecipe {
    let recipe = this.recipes.get(frame);
    if (recipe === undefined) {
      if (this.recipes.size >= 16) this.recipes.clear();
      this.recipes.set(frame, (recipe = frameRecipe(this.tl, frame, this.index)));
    }
    return recipe;
  }
}

function listed(all: readonly { name: string; at?: Span }[], from: Span): string {
  const names = all.slice(0, MOST).map(({ name, at }) => (at === undefined ? name : `${name} (${lineOf(at, from)})`));
  return `${names.join(", ")}${all.length > MOST ? ` and ${all.length - MOST} more` : ""}`;
}
