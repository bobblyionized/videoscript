import { beforeEach, describe, expect, test, vi } from "vitest";
import { compile, compileExpanded, expandParsed, type CompileInput, type SourceMeta } from "./compile/compile.js";
import { boxFonts } from "./fonts/boxes.js";
import type { FontBook } from "./fonts/types.js";
import { sha256 } from "./node/hash.js";
import { Project, holdsSame, type ProjectState } from "./pipeline.js";
import { parse } from "./syntax/parser.js";
import { inputOf } from "./testing.js";
import { BUNDLED_FONTS } from "./timeline/fonts.js";
import { frameRecipe } from "./timeline/recipe.js";
import { frameKeys, segmentKey, segmentRanges, type ExportSettings } from "./timeline/segments.js";

// The work of each stage is wrapped so that a test can count how often it was
// done. The wrappers call straight through: nothing behaves differently.
vi.mock("./syntax/parser.js", async (original) => {
  const real = await original<typeof import("./syntax/parser.js")>();
  return { ...real, parse: vi.fn(real.parse) };
});
vi.mock("./compile/compile.js", async (original) => {
  const real = await original<typeof import("./compile/compile.js")>();
  return { ...real, compileExpanded: vi.fn(real.compileExpanded), expandParsed: vi.fn(real.expandParsed) };
});
vi.mock("./timeline/recipe.js", async (original) => {
  const real = await original<typeof import("./timeline/recipe.js")>();
  return { ...real, frameRecipe: vi.fn(real.frameRecipe) };
});

const SETTINGS: ExportSettings = { codec: "avc", bitrate: 12e6, engine: "test", scale: 1 };
const P = 'project "t" 1080x1920 @30\n';

/** 6 s at 30 fps: three scenes of 2 s, one rect each. One scene is one segment. */
const SRC = `${P}scene one for 2s:
  rect 300 300:
    fill #ff0000
scene two for 2s:
  rect 300 300:
    fill #00ff00
scene three for 2s:
  rect 300 300:
    fill #0000ff
`;

const PIC: SourceMeta = { id: "aaaaaaaaaaaaaaaa", path: "a.png", kind: "image", duration: 0, width: 1920, height: 1080 };
const BED: SourceMeta = { id: "bbbbbbbbbbbbbbbb", path: "bed.wav", kind: "audio", duration: 8, width: 0, height: 0 };
/** The same shape as `SRC`, with a picture drawn in the second scene only, and music under all of it. */
const MEDIA = `${P}image pic = "a.png"
music "bed.wav"
scene one for 2s:
  rect 300 300
scene two for 2s:
  image pic
scene three for 2s:
  rect 300 300
`;

const input = inputOf;
const media = (sources: Record<string, SourceMeta | null>, text = MEDIA): CompileInput => input(text, { sources });
const codes = (state: ProjectState): string[] => state.diagnostics.map((d) => d.code);
const hashes = (state: ProjectState): string[] => state.segments.map((s) => s.hash);

/** `text` with `from` replaced by `to`. Fails when there is nothing to replace, so no test can pass on an edit that did not happen. */
function edit(text: string, from: string, to: string): string {
  if (!text.includes(from)) throw new Error(`edit: ${JSON.stringify(from)} is not in the text`);
  return text.replace(from, to);
}

/** How often each stage has done its work since the counts were last cleared. */
const runs = () => ({
  parse: vi.mocked(parse).mock.calls.length,
  compile: vi.mocked(compileExpanded).mock.calls.length,
  /** Frames that were worked out. */
  frames: vi.mocked(frameRecipe).mock.calls.length,
});

/** What must hold for every state, whatever was fed in. */
function expectConsistent(state: ProjectState): void {
  if (state.timeline === null) {
    expect(state).toMatchObject({ revision: 0, frames: [], segments: [], dirty: [], dirtyRanges: [] });
    return;
  }
  expect(state.frames).toHaveLength(state.timeline.duration);
  for (const hash of state.frames) expect(hash).toMatch(/^[0-9a-f]{64}$/);
  expect(state.segments.map(({ index, start, end }) => ({ index, start, end }))).toEqual(segmentRanges(state.timeline));
  for (const s of state.segments) expect(s.hash).toBe(sha256(segmentKey(state.timeline, state.frames.slice(s.start, s.end), SETTINGS)));
  expect([...state.dirty].sort((a, b) => a - b)).toEqual(state.dirty);
  expect(new Set(state.dirty).size).toBe(state.dirty.length);
  // The ranges cover the dirty segments' frames exactly, in order, with no two touching.
  const framesOf = (ranges: [number, number][]) => ranges.flatMap(([a, b]) => Array.from({ length: b - a }, (_, i) => a + i));
  expect(framesOf(state.dirtyRanges)).toEqual(framesOf(state.dirty.map((i) => [state.segments[i]!.start, state.segments[i]!.end])));
  for (let i = 1; i < state.dirtyRanges.length; i++) expect(state.dirtyRanges[i]![0]).toBeGreaterThan(state.dirtyRanges[i - 1]![1]);
}

let project: Project;
beforeEach(() => {
  project = new Project(SETTINGS, sha256);
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// The tests of the plan
// ---------------------------------------------------------------------------

describe("the plan's tests", () => {
  test("a comment-only edit changes nothing downstream", () => {
    const a = project.update(input(SRC));
    const b = project.update(input(SRC + "# just a note\n"));
    expect(b.timeline).toBe(a.timeline);          // same object: early cutoff
    expect(b.dirty).toEqual([]);
    expect(b.revision).toBe(a.revision);
  });

  test("an edit dirties only the segments it touches", () => {
    // change the fill of the rect in the third scene
    project.update(input(SRC));
    const next = project.update(input(edit(SRC, "#0000ff", "#ffff00")));
    expect(next.dirty).toEqual([2]);
    expect(next.dirtyRanges).toEqual([[120, 180]]);
  });

  test("a broken save keeps the last good timeline", () => {
    const good = project.update(input(SRC));
    const bad = project.update(input(SRC + "wibble\n"));
    expect(bad.timeline).toBe(good.timeline);
    expect(bad.diagnostics.some((d) => d.code === "E111")).toBe(true);
  });

  test("an empty file is a state with no timeline and no throw", () => { expect(project.update(input("")).segments).toEqual([]); });
});

// ---------------------------------------------------------------------------
// The first update
// ---------------------------------------------------------------------------

describe("the first update", () => {
  test("a good file: revision 1, and every segment is dirty, because nothing of it was there before", () => {
    const s = project.update(input(SRC));
    expect(s.diagnostics).toEqual([]);
    expect(s.timeline).not.toBeNull();
    expect(s.timeline!.duration).toBe(180);
    expect(s.revision).toBe(1);
    expect(s.segments.map((x) => [x.index, x.start, x.end])).toEqual([[0, 0, 60], [1, 60, 120], [2, 120, 180]]);
    expect(s.dirty).toEqual([0, 1, 2]);
    expect(s.dirtyRanges).toEqual([[0, 180]]);
    expectConsistent(s);
  });

  test("a segment's hash is the hash of its segment key, under the project's settings", () => {
    const s = project.update(input(SRC));
    const tl = s.timeline!;
    expect(s.segments).toEqual(segmentRanges(tl).map((r) => ({ ...r, hash: sha256(segmentKey(tl, s.frames.slice(r.start, r.end), SETTINGS)) })));
    expect(new Set(hashes(s)).size).toBe(3);
    // The same frames for other settings are other segments.
    const smaller = new Project({ ...SETTINGS, scale: 0.5 }, sha256).update(input(SRC));
    expect(smaller.frames).toEqual(s.frames);
    expect(hashes(smaller).filter((hash) => hashes(s).includes(hash))).toEqual([]);
  });

  test("a broken file: no timeline, revision 0, nothing dirty, and the diagnostics", () => {
    const s = project.update(input(SRC + "wibble\n"));
    expect(s).toMatchObject({ revision: 0, timeline: null, segments: [], dirty: [], dirtyRanges: [] });
    expect(codes(s)).toEqual(["E111"]);
  });

  test("an empty file: no timeline, and it says what is missing", () => {
    for (const text of ["", "\n", "   \n\n", "# nothing yet\n", "\uFEFF"]) {
      const s = new Project(SETTINGS, sha256).update(input(text));
      expect(s, JSON.stringify(text)).toMatchObject({ revision: 0, timeline: null, segments: [], dirty: [], dirtyRanges: [] });
      expect(codes(s), JSON.stringify(text)).toContain("E211");
    }
  });

  test("a good file after a broken start is revision 1 with everything dirty", () => {
    project.update(input(""));
    project.update(input(SRC + "wibble\n"));
    const s = project.update(input(SRC));
    expect(s.revision).toBe(1);
    expect(s.dirty).toEqual([0, 1, 2]);
    expect(s.diagnostics).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Edits
// ---------------------------------------------------------------------------

describe("edits and the segments they dirty", () => {
  test("an edit in the first scene of three dirties the first segment only", () => {
    const a = project.update(input(SRC));
    const b = project.update(input(edit(SRC, "#ff0000", "#ff8800")));
    expect(b.dirty).toEqual([0]);
    expect(b.dirtyRanges).toEqual([[0, 60]]);
    expect(b.timeline).not.toBe(a.timeline);
    expect(b.revision).toBe(a.revision + 1);
    expect(hashes(b)[0]).not.toBe(hashes(a)[0]);
    expect(hashes(b).slice(1)).toEqual(hashes(a).slice(1));
    expectConsistent(b);
  });

  test("a palette that changes in one scene dirties what shows it, and only from when it does", () => {
    const text = edit(edit(edit(SRC, "scene one", "palette tint #ff0000, other #ffffff\nscene one"), "fill #ff0000", "fill tint"), "fill #00ff00", "fill mix(tint, #00ff00, 50%)");
    const a = project.update(input(text));
    const changing = (line: string): string => edit(text, "scene two for 2s:\n", `scene two for 2s:\n  ${line}\n`);
    // The second scene draws with the colour. The first and the third have the piece's own palette.
    const b = project.update(input(changing("palette tint #0000ff over 5f at 1s")));
    expect(b.dirty).toEqual([1]);
    expect(project.update(input(changing("palette tint #0000ff over 6f at 1s"))).dirty).toEqual([1]);
    // Back to what it was, by an edit or by a change that is none, or one that nothing shows.
    for (const line of ["palette tint #ff0000 over 5f at 1s", "palette other #0000ff", "note \"same\""]) {
      const c = project.update(input(changing(line)));
      expect(hashes(c), line).toEqual(hashes(a));
    }
  });

  test("an edit in the middle scene dirties the middle segment only", () => {
    project.update(input(SRC));
    const b = project.update(input(edit(SRC, "#00ff00", "#00ff88")));
    expect(b.dirty).toEqual([1]);
    expect(b.dirtyRanges).toEqual([[60, 120]]);
  });

  test("dirty segments that touch are one range; those that do not are separate ranges", () => {
    const oneAndTwo = edit(edit(SRC, "#ff0000", "#ff8800"), "#00ff00", "#00ff88");
    const oneAndThree = edit(edit(SRC, "#ff0000", "#ff8800"), "#0000ff", "#ffff00");
    const all = edit(oneAndTwo, "#0000ff", "#ffff00");

    project.update(input(SRC));
    const a = project.update(input(oneAndTwo));
    expect(a.dirty).toEqual([0, 1]);
    expect(a.dirtyRanges).toEqual([[0, 120]]);

    project = new Project(SETTINGS, sha256);
    project.update(input(SRC));
    const b = project.update(input(oneAndThree));
    expect(b.dirty).toEqual([0, 2]);
    expect(b.dirtyRanges).toEqual([[0, 60], [120, 180]]);

    project = new Project(SETTINGS, sha256);
    project.update(input(SRC));
    const c = project.update(input(all));
    expect(c.dirty).toEqual([0, 1, 2]);
    expect(c.dirtyRanges).toEqual([[0, 180]]);
    for (const s of [a, b, c]) expectConsistent(s);
  });

  test("dirty is measured against the update before, not against the first one", () => {
    project.update(input(SRC));
    const edited = edit(SRC, "#0000ff", "#ffff00");
    expect(project.update(input(edited)).dirty).toEqual([2]);
    expect(project.update(input(edit(edited, "#ff0000", "#ff8800"))).dirty).toEqual([0]);
  });

  test("undoing an edit dirties the same segment again and gives back the same hashes", () => {
    const a = project.update(input(SRC));
    const b = project.update(input(edit(SRC, "#0000ff", "#ffff00")));
    const c = project.update(input(SRC));
    expect(c.dirty).toEqual([2]);
    expect(hashes(c)).toEqual(hashes(a));
    expect(c.timeline).toEqual(a.timeline);
    expect(c.revision).toBe(b.revision + 1);
  });

  test("a longer piece: the added segment is dirty, the others are not", () => {
    project.update(input(SRC));
    const s = project.update(input(SRC + "scene four for 1s:\n  rect 300 300\n"));
    expect(s.timeline!.duration).toBe(210);
    expect(s.segments.map((x) => [x.start, x.end])).toEqual([[0, 60], [60, 120], [120, 180], [180, 210]]);
    expect(s.dirty).toEqual([3]);
    expect(s.dirtyRanges).toEqual([[180, 210]]);
    expectConsistent(s);
  });

  test("a shorter piece: the segments that are gone are not listed, and nothing left is dirty", () => {
    const a = project.update(input(SRC));
    const s = project.update(input(SRC.slice(0, SRC.indexOf("scene three"))));
    expect(s.timeline!.duration).toBe(120);
    expect(s.segments).toEqual(a.segments.slice(0, 2));
    expect(s.dirty).toEqual([]);
    expect(s.dirtyRanges).toEqual([]);
    expect(s.revision).toBe(a.revision + 1);
    expectConsistent(s);
  });

  test("a last segment that gets shorter is dirty", () => {
    project.update(input(SRC));
    const s = project.update(input(edit(SRC, "scene three for 2s", "scene three for 1s")));
    expect(s.segments.map((x) => [x.start, x.end])).toEqual([[0, 60], [60, 120], [120, 150]]);
    expect(s.dirty).toEqual([2]);
    expect(s.dirtyRanges).toEqual([[120, 150]]);
  });

  test("a first scene made longer dirties everything after the frames that stayed", () => {
    project.update(input(SRC));
    const s = project.update(input(edit(SRC, "scene one for 2s", "scene one for 3s")));
    expect(s.timeline!.duration).toBe(210);
    expect(s.dirty).toEqual([1, 2, 3]);
    expect(s.dirtyRanges).toEqual([[60, 210]]);
    expectConsistent(s);
  });

  test("a new frame rate or frame size dirties every segment", () => {
    project.update(input(SRC));
    const faster = project.update(input(edit(SRC, "@30", "@60")));
    expect(faster.segments.map((x) => [x.start, x.end])).toEqual([[0, 120], [120, 240], [240, 360]]);
    expect(faster.dirty).toEqual([0, 1, 2]);
    expect(faster.dirtyRanges).toEqual([[0, 360]]);
    const smaller = project.update(input(edit(SRC, "1080x1920 @30", "720x1280 @60")));
    expect(smaller.dirty).toEqual([0, 1, 2]);
    // Also when its frames are the very same ones, for another time each.
    const still = (rate: string): ProjectState => project.update(input(`project "t" 100x100 ${rate}\nscene one for 60f:\n  rect 9 9\n`));
    expect([still("@30").frames.length, still("@60").dirtyRanges]).toEqual([60, [[0, 60]]]);
  });

  test("a piece with no scenes is a timeline of no length: no segments, nothing dirty, no throw", () => {
    const empty = project.update(input(P));
    expect(codes(empty)).toEqual(["W404"]);
    expect(empty.timeline).not.toBeNull();
    expect(empty.timeline!.duration).toBe(0);
    expect(empty).toMatchObject({ revision: 1, segments: [], dirty: [], dirtyRanges: [] });

    const full = project.update(input(SRC));
    expect(full.dirty).toEqual([0, 1, 2]);
    const again = project.update(input(P));
    expect(again).toMatchObject({ revision: 3, segments: [], dirty: [], dirtyRanges: [] });
    expect(again.timeline!.duration).toBe(0);
  });

  test("an edit too small to change a frame is still an edit: the timeline says what the file says", () => {
    const a = project.update(input(SRC));
    const b = project.update(input(edit(SRC, "scene one for 2s:\n  rect 300 300:", "scene one for 2s:\n  rect 300.0000001 300:")));
    expect(a.timeline!.layers[0]!.shape).toMatchObject({ w: 300 });
    expect(b.timeline!.layers[0]!.shape).toMatchObject({ w: 300.0000001 });
    expect(b.timeline).not.toBe(a.timeline);
    expect(b.revision).toBe(a.revision + 1);
    // A frame's key is rounded to six decimals, so no segment has changed.
    expect(b.dirty).toEqual([]);
    expect(b.segments).toBe(a.segments);
  });

  test("warnings do not hold a timeline back", () => {
    const s = project.update(input(edit(SRC, "scene one", "let spare = 3\nscene one")));
    expect(codes(s)).toEqual(["W401"]);
    expect(s.timeline).not.toBeNull();
    expect(s.revision).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Edits that only move lines
// ---------------------------------------------------------------------------

describe("edits that change no picture", () => {
  test("a comment inserted in the middle moves line numbers and dirties no segment", () => {
    const a = project.update(input(SRC));
    const b = project.update(input(edit(SRC, "scene two", "# the middle part\nscene two")));
    expect(b.dirty).toEqual([]);
    expect(b.dirtyRanges).toEqual([]);
    expect(b.segments).toBe(a.segments);
    // The timeline is a new one, because it has to carry the new line numbers.
    expect(a.timeline!.statements["two/1"]!.line).toBe(6);
    expect(b.timeline!.statements["two/1"]!.line).toBe(7);
    expect(b.timeline!.statements["one/1"]!.line).toBe(3);
    expect(b.timeline).not.toBe(a.timeline);
    expect(b.revision).toBe(a.revision + 1);
    expect({ ...b.timeline!, statements: null }).toEqual({ ...a.timeline!, statements: null });
  });

  test("a blank line inserted or removed in the middle dirties no segment", () => {
    const spaced = edit(SRC, "scene two", "\nscene two");
    const a = project.update(input(SRC));
    const b = project.update(input(spaced));
    expect(b.dirty).toEqual([]);
    expect(b.segments).toBe(a.segments);
    expect(b.timeline!.statements["three/1"]!.line).toBe(a.timeline!.statements["three/1"]!.line + 1);
    const c = project.update(input(SRC));
    expect(c.dirty).toEqual([]);
    expect(c.segments).toBe(a.segments);
    expect(c.timeline!.statements).toEqual(a.timeline!.statements);
    expect(c.revision).toBe(a.revision + 2);
  });

  test("a comment at the top moves every line and dirties no segment", () => {
    const a = project.update(input(SRC));
    const b = project.update(input("# a title\n" + SRC));
    expect(b.dirty).toEqual([]);
    expect(b.segments).toBe(a.segments);
    expect(b.revision).toBe(a.revision + 1);
  });

  test("an edit that moves no line and changes no value gives the same timeline object", () => {
    const a = project.update(input(SRC));
    const same = [
      edit(SRC, "fill #ff0000", "fill #ff0000  # red"),       // a comment after a statement
      edit(SRC, "rect 300 300:", "rect 300 300:   "),           // spaces at the end of a line
      edit(SRC, "fill #0000ff\n", "fill #0000ff"),              // no newline at the end
      SRC + "\n\n# the end\n",                                  // blank lines and a comment after everything
      SRC.replace(/\n/g, "\r\n"),                               // Windows line ends
      edit(SRC, "fill #00ff00", "fill   #00ff00"),              // wider spacing inside a line
      edit(SRC, "#0000ff", "#00f"),                             // the same colour written short
    ];
    for (const text of same) {
      const b = project.update(input(text));
      expect(b.timeline, JSON.stringify(text)).toBe(a.timeline);
      expect(b.revision, JSON.stringify(text)).toBe(a.revision);
      expect(b.segments, JSON.stringify(text)).toBe(a.segments);
      expect(b.dirty, JSON.stringify(text)).toEqual([]);
      expect(b.dirtyRanges, JSON.stringify(text)).toEqual([]);
    }
  });

  test("what is expected of a piece is judged anew on every edit, and changes nothing that is drawn", () => {
    const a = project.update(input(SRC));
    const b = project.update(input(SRC + "expect palette <= 2\nexpect still <= 1s\n"));
    expect(b.diagnostics.map((d) => [d.code, d.line])).toEqual([["W502", 11], ["W506", 12]]);
    expect([b.timeline, b.revision, b.segments, b.dirty]).toEqual([a.timeline, a.revision, a.segments, []]);
    expect(b.timeline).toBe(a.timeline);
    // The expectations are the same. Two scenes that look alike are one colour less, and one long time in which nothing moves.
    const c = project.update(input(edit(SRC, "#00ff00", "#ff0000") + "expect palette <= 2\nexpect still <= 1s\n"));
    expect(c.diagnostics.map((d) => [d.code, d.message.slice(0, 45)])).toEqual([["W506", "nothing moves for 4.00 s, from 0.00s to 4.00s"]]);
    expect(c.dirty).toHaveLength(1);
  });

  test("the diagnostics follow the text even when the timeline stays the same one", () => {
    const a = project.update(input(SRC + "let spare = 3\n"));
    expect(a.diagnostics.map((d) => [d.code, d.line])).toEqual([["W401", 11]]);
    const b = project.update(input(SRC + "# a note\nlet spare = 3\n"));
    expect(b.diagnostics.map((d) => [d.code, d.line])).toEqual([["W401", 12]]);
    expect(b.timeline).toBe(a.timeline);
    expect(b.revision).toBe(a.revision);
    const c = project.update(input(SRC));
    expect(c.diagnostics).toEqual([]);
    expect(c.timeline).toBe(a.timeline);
    expect(c.revision).toBe(a.revision);
    expect(c.dirty).toEqual([]);
  });

  test("the same input twice: the second state differs only in having nothing dirty", () => {
    const a = project.update(input(SRC));
    const b = project.update(input(SRC));
    expect(b.timeline).toBe(a.timeline);
    expect(b.segments).toBe(a.segments);
    expect(b.diagnostics).toBe(a.diagnostics);
    expect(b.revision).toBe(a.revision);
    expect(b.dirty).toEqual([]);
    expect(b.dirtyRanges).toEqual([]);
    expect(b).toEqual({ ...a, dirty: [], dirtyRanges: [] });
  });

  test("a state's dirty lists are its own: changing them does not reach a later state", () => {
    project.update(input(SRC));
    const a = project.update(input(SRC));
    a.dirty.push(99);
    a.dirtyRanges.push([1, 2]);
    const b = project.update(input(SRC));
    expect(b.dirty).toEqual([]);
    expect(b.dirtyRanges).toEqual([]);
    const c = project.update(input(SRC + "wibble\n"));
    expect(c.dirty).toEqual([]);
    expect(c.dirtyRanges).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Broken saves
// ---------------------------------------------------------------------------

describe("an attempt", () => {
  test("gives what update gives, and pauses while it works out frames", async () => {
    const other = new Project(SETTINGS, sha256);
    for (const [text, frames] of [[SRC, 180], [SRC, 0], [edit(SRC, "#00ff00", "#00ffff"), 60], ["", 0], [edit(SRC, "for 2s", "for 1s"), 90]] as const) {
      let pauses = 0;
      vi.mocked(frameRecipe).mockClear();
      const { state, keep } = await project.attempt(input(text), async () => void pauses++);
      expect(keep()).toBe(true);
      // Only what is worked out again is paused in, and once before it: nothing is for the same text, and nothing for a broken one.
      expect([runs().frames, pauses]).toEqual([frames, frames === 0 ? 0 : 1 + frames / 5]);
      expect(state).toEqual(other.update(input(text)));
      expectConsistent(state);
    }
  });

  test("a pause that fails leaves the project as it was", async () => {
    const before = project.update(input(SRC));
    const longer = input(`${SRC}scene four for 2s:\n  rect 10 10\n`);
    await expect(project.attempt(longer, () => Promise.reject(new Error("called off")))).rejects.toThrow("called off");
    expect(project.update(input(SRC))).toEqual({ ...before, dirty: [], dirtyRanges: [] });
    expect(project.update(longer).dirty).toEqual([3]);
  });

  test("changes nothing until it is kept, and then the same text is no work any more", async () => {
    const before = project.update(input(SRC));
    const text = edit(SRC, "#00ff00", "#00ffff");
    const attempt = await project.attempt(input(text));
    expect(attempt.state).toMatchObject({ revision: before.revision + 1, dirty: [1] });
    const same = project.update(input(SRC));
    expect(same.timeline).toBe(before.timeline);
    expect(same.dirty).toEqual([]);

    const again = await project.attempt(input(text));
    expect(again.keep()).toBe(true);
    vi.clearAllMocks();
    const after = project.update(input(text));
    expect(runs()).toEqual({ parse: 0, compile: 0, frames: 0 });
    expect(after.timeline).toBe(again.state.timeline);
    expect(after).toEqual({ ...again.state, dirty: [], dirtyRanges: [] });
  });

  test("one that was overtaken by an update is not kept", async () => {
    project.update(input(SRC));
    const attempt = await project.attempt(input(edit(SRC, "#00ff00", "#00ffff")));
    const now = project.update(input(edit(SRC, "#0000ff", "#ffff00")));
    expect(attempt.keep()).toBe(false);
    expect(project.update(input(edit(SRC, "#0000ff", "#ffff00")))).toEqual({ ...now, dirty: [], dirtyRanges: [] });
    // Kept once, it is over: what comes after it is measured against it.
    const next = await project.attempt(input(SRC));
    expect([next.keep(), next.keep()]).toEqual([true, false]);
  });

  test("of a text that does not compile has its problems, and the last good timeline", async () => {
    const good = project.update(input(SRC));
    const { state } = await project.attempt(input(`${SRC}wibble\n`));
    expect(codes(state)).toEqual(["E111"]);
    expect(state.timeline).toBe(good.timeline);
  });
});

describe("an update in two steps", () => {
  test("shows what update shows before it works out a frame, and ends as update does", async () => {
    const other = new Project(SETTINGS, sha256);
    const wide = edit(SRC, "#00ff00", "#00ffff");
    for (const text of [SRC, SRC, wide, "", `${wide}wibble\n`, `# a line more\n${wide}`, edit(SRC, "for 2s", "for 1s")]) {
      vi.mocked(frameRecipe).mockClear();
      const shown = project.take(input(text));
      expect(runs().frames).toBe(0);
      const state = await project.finish();
      expect(state).toEqual(other.update(input(text)));
      expect(shown).toEqual({ revision: state!.revision, timeline: state!.timeline, diagnostics: state!.diagnostics });
      expect(shown.timeline).toBe(state!.timeline);
      expectConsistent(state!);
    }
  });

  test("whoever waits gets a turn before the first frame, and then after every few", async () => {
    project.take(input(SRC));
    const worked: number[] = [];
    await project.finish(async () => void worked.push(runs().frames));
    expect(worked.slice(0, 4)).toEqual([0, 5, 10, 15]);
  });

  test("called off, it leaves the frames to whoever is next", async () => {
    const before = project.update(input(SRC));
    const [longer, other] = [`${SRC}scene four for 2s:\n  rect 10 10\n`, `${edit(SRC, "#ff0000", "#ff00ff")}scene four for 2s:\n  rect 10 10\n`];
    const calledOff = (): Promise<void> => Promise.reject(new Error("called off"));
    expect(project.take(input(longer))).toMatchObject({ revision: before.revision + 1, timeline: { duration: 240 } });
    await expect(project.finish(calledOff)).rejects.toThrow("called off");
    // Another timeline has another number, also when nobody has worked out the one before.
    project.take(input(other));
    const next = await project.finish();
    expect(next).toMatchObject({ revision: before.revision + 2, dirty: [0, 3], dirtyRanges: [[0, 60], [180, 240]] });
    expect(next!.frames).toEqual(new Project(SETTINGS, sha256).update(input(other)).frames);
    expectConsistent(next!);

    // The same text again is no new timeline, but there is still something to do.
    const { timeline } = project.take(input(SRC));
    await expect(project.finish(calledOff)).rejects.toThrow("called off");
    const same = project.update(input(SRC));
    expect(same).toMatchObject({ revision: before.revision + 3, dirty: [0] });
    expect(same.timeline).toBe(timeline);
    expect(same.segments).toEqual(before.segments);
    expect(project.update(input(SRC)).dirty).toEqual([]);
  });

  test("overtaken by an update, it does not put its own in the place of that", async () => {
    project.update(input(SRC));
    project.take(input(edit(SRC, "#00ff00", "#00ffff")));
    let now: ProjectState | undefined;
    const late = await project.finish(() => {
      now ??= project.update(input(edit(SRC, "#0000ff", "#ffff00")));
      return undefined;
    });
    expect(late).toBeNull();
    expect(now).toMatchObject({ revision: 3 });
    expect(project.update(input(edit(SRC, "#0000ff", "#ffff00")))).toEqual({ ...now, dirty: [], dirtyRanges: [] });
  });

  test("there is nothing to finish before anything was taken", async () => {
    await expect(project.finish()).rejects.toThrow("nothing to finish");
  });
});

describe("two pieces of data hold the same", () => {
  test("in whatever order they were built, and a key without a value is as good as none", () => {
    const pairs: [unknown, unknown, boolean][] = [
      [{ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 }, true], [{ a: 1 }, { a: 1, b: undefined }, true], [{ b: undefined, a: 1 }, { a: 1 }, true], [{ a: undefined, b: 1 }, { b: 1, c: undefined }, true],
      [{ a: 1 }, { a: 1, b: null }, false], [{ a: 1, b: 2 }, { a: 1 }, false], [{ a: 1 }, { b: 1 }, false], [{ a: undefined }, { a: 1 }, false], [{ a: 1, c: 2 }, { a: 1, b: 2 }, false],
      [[1, 2], [1, 2, 3], false], [[], {}, false], [null, {}, false], [[undefined], [null], false], ["1", 1, false],
      // Nearly the same is not the same: it is what the file says that counts, and not what can be seen of it.
      [0.1 + 0.2, 0.3, false], [0, -0, false], [Number.NaN, Number.NaN, true],
    ];
    for (const [a, b, same] of pairs) expect([holdsSame(a, b), holdsSame(b, a)], `${JSON.stringify(a)} and ${JSON.stringify(b)}`).toEqual([same, same]);
  });

  test("a key is a key, whatever its name", () => {
    const strange = JSON.parse('{"__proto__": {"a": 1}, "toString": 2}') as unknown;
    expect(holdsSame(strange, JSON.parse('{"toString": 2, "__proto__": {"a": 1}}'))).toBe(true);
    expect(holdsSame(strange, JSON.parse('{"__proto__": {"a": 2}, "toString": 2}'))).toBe(false);
    for (const plain of [{}, { a: 1 }, { toString: 2 }]) expect([holdsSame(strange, plain), holdsSame(plain, strange)]).toEqual([false, false]);
  });
});

describe("a project of which nothing is exported", () => {
  test("works out no frames and has no segments; all the rest is as ever", async () => {
    const whole = new Project(SETTINGS, sha256);
    const light = new Project(SETTINGS, sha256, { hashes: false });
    const without = (state: ProjectState): ProjectState => ({ ...state, frames: [], segments: [], dirty: [], dirtyRanges: [] });
    for (const text of [SRC, SRC, edit(SRC, "#00ff00", "#00ffff"), `${SRC}wibble\n`, edit(SRC, "for 2s", "for 1s"), `# a line more\n${SRC}`]) {
      const wanted = without(whole.update(input(text)));
      vi.mocked(frameRecipe).mockClear();
      expect(light.update(input(text))).toEqual(wanted);
      expect(runs().frames).toBe(0);
    }
  });
});

describe("broken saves", () => {
  test("a broken save reports the last good timeline's segments, nothing dirty, the same revision, and its own diagnostics", () => {
    const good = project.update(input(edit(SRC, "scene one", "let spare = 3\nscene one")));
    expect(codes(good)).toEqual(["W401"]);
    const bad = project.update(input(SRC + "wibble\n"));
    expect(bad.timeline).toBe(good.timeline);
    expect(bad.segments).toBe(good.segments);
    expect(bad.revision).toBe(good.revision);
    expect(bad.dirty).toEqual([]);
    expect(bad.dirtyRanges).toEqual([]);
    expect(codes(bad)).toEqual(["E111"]);       // the warning of the good save is not carried along
    expect(bad.diagnostics[0]).toMatchObject({ file: "t.vs", line: 11, col: 1, severity: "error" });
  });

  test("a good save after a broken one is measured against the last good timeline", () => {
    const good = project.update(input(SRC));
    project.update(input(SRC + "wibble\n"));
    const next = project.update(input(edit(SRC, "#0000ff", "#ffff00")));
    expect(next.dirty).toEqual([2]);
    expect(next.dirtyRanges).toEqual([[120, 180]]);
    expect(next.revision).toBe(good.revision + 1);
    expect(next.diagnostics).toEqual([]);
    expect(hashes(next).slice(0, 2)).toEqual(hashes(good).slice(0, 2));
  });

  test("the same good file after a broken save is the same timeline object, with nothing dirty", () => {
    const good = project.update(input(SRC));
    project.update(input(SRC + "wibble\n"));
    const back = project.update(input(SRC));
    expect(back.timeline).toBe(good.timeline);
    expect(back.segments).toBe(good.segments);
    expect(back.revision).toBe(good.revision);
    expect(back.dirty).toEqual([]);
    expect(back.diagnostics).toEqual([]);
  });

  test("two broken saves in a row: the timeline stays, the diagnostics are the latest", () => {
    const good = project.update(input(SRC));
    const first = project.update(input(SRC + "wibble\n"));
    const second = project.update(input(SRC + 'scene four for 1s:\n  text "unfinished\n'));
    expect(codes(first)).toEqual(["E111"]);
    expect(codes(second)).toEqual(["E103"]);
    for (const bad of [first, second]) {
      expect(bad.timeline).toBe(good.timeline);
      expect(bad.segments).toBe(good.segments);
      expect(bad.revision).toBe(good.revision);
      expect(bad.dirty).toEqual([]);
    }
    const next = project.update(input(edit(SRC, "#ff0000", "#ff8800")));
    expect(next.dirty).toEqual([0]);
    expect(next.revision).toBe(good.revision + 1);
  });

  test("the same broken file twice gives the same state", () => {
    const good = project.update(input(SRC));
    const a = project.update(input(SRC + "wibble\n"));
    const b = project.update(input(SRC + "wibble\n"));
    expect(b).toEqual(a);
    expect(b.timeline).toBe(good.timeline);
  });

  test("an empty file after a good one is a broken save: the timeline stays", () => {
    const good = project.update(input(SRC));
    for (const text of ["", "\n", "   "]) {
      const s = project.update(input(text));
      expect(s.timeline).toBe(good.timeline);
      expect(s.segments).toBe(good.segments);
      expect(s.revision).toBe(good.revision);
      expect(s.dirty).toEqual([]);
      expect(codes(s)).toContain("E211");
    }
    expect(project.update(input(SRC)).dirty).toEqual([]);
  });

  test("a compile error, not only a syntax error, keeps the last good timeline", () => {
    const good = project.update(input(SRC));
    const bad = project.update(input(edit(SRC, "fill #0000ff", "fil #0000ff")));
    expect(codes(bad)).toContain("E202");
    expect(bad.timeline).toBe(good.timeline);
    expect(bad.revision).toBe(good.revision);
  });

  test("a file caught at any point of being written never throws and never loses the timeline", () => {
    const good = project.update(input(SRC));
    let broken = 0;
    for (let cut = 0; cut < SRC.length; cut += 3) {
      const s = project.update(input(SRC.slice(0, cut)));
      expect(s.timeline, `cut at ${cut}`).not.toBeNull();
      expectConsistent(s);
      if (s.diagnostics.some((d) => d.severity === "error")) {
        broken++;
        expect(s.dirty, `cut at ${cut}`).toEqual([]);
      }
    }
    expect(broken).toBeGreaterThan(10);
    const back = project.update(input(SRC));
    expect(back.timeline).toEqual(good.timeline);
    expect(hashes(back)).toEqual(hashes(good));
  });
});

// ---------------------------------------------------------------------------
// Things outside the text
// ---------------------------------------------------------------------------

describe("source files, fonts, the file name and the settings", () => {
  test("a picture replaced on disk dirties the segments that draw it, though the text is the same", () => {
    const a = project.update(media({ "a.png": PIC, "bed.wav": BED }));
    expect(a.diagnostics).toEqual([]);
    const replaced = { ...PIC, id: "cccccccccccccccc" };
    const b = project.update(media({ "a.png": replaced, "bed.wav": BED }));
    expect(b.dirty).toEqual([1]);
    expect(b.dirtyRanges).toEqual([[60, 120]]);
    expect(b.revision).toBe(a.revision + 1);
    expect(b.timeline!.layers.find((l) => l.kind === "image")!.source).toBe("cccccccccccccccc");
    expect(Object.keys(b.timeline!.sources).sort()).toEqual(["bbbbbbbbbbbbbbbb", "cccccccccccccccc"]);

    // The same file reported with another size: its box changes, so its frames do.
    const c = project.update(media({ "a.png": { ...replaced, width: 960, height: 540 }, "bed.wav": BED }));
    expect(c.dirty).toEqual([1]);
    expect(c.revision).toBe(b.revision + 1);
  });

  test("a picture that goes missing becomes a placeholder, and comes back", () => {
    const a = project.update(media({ "a.png": PIC, "bed.wav": BED }));
    const gone = project.update(media({ "a.png": null, "bed.wav": BED }));
    expect(codes(gone)).toEqual(["W405"]);
    expect(gone.timeline).not.toBeNull();
    expect(gone.dirty).toEqual([1]);
    const back = project.update(media({ "a.png": PIC, "bed.wav": BED }));
    expect(back.dirty).toEqual([1]);
    expect(back.diagnostics).toEqual([]);
    expect(hashes(back)).toEqual(hashes(a));
    expect(back.timeline).toEqual(a.timeline);
  });

  test("a file marked not found and a file with no entry are the same thing", () => {
    const a = project.update(media({ "a.png": null, "bed.wav": BED }));
    const b = project.update(media({ "bed.wav": BED }));
    expect(b.timeline).toBe(a.timeline);
    expect(b.revision).toBe(a.revision);
    expect(b.dirty).toEqual([]);
    expect(codes(b)).toEqual(["W405"]);
  });

  test("music replaced on disk is a new timeline with no dirty segment: sound is not part of a frame", () => {
    const a = project.update(media({ "a.png": PIC, "bed.wav": BED }));
    const b = project.update(media({ "a.png": PIC, "bed.wav": { ...BED, id: "dddddddddddddddd", duration: 9 } }));
    expect(b.timeline).not.toBe(a.timeline);
    expect(b.revision).toBe(a.revision + 1);
    expect(b.timeline!.audio.map((clip) => clip.source)).toEqual(["dddddddddddddddd"]);
    expect(b.dirty).toEqual([]);
    expect(b.segments).toBe(a.segments);
  });

  test("a change to a file the script names but does not draw changes nothing", () => {
    const text = edit(MEDIA, 'music "bed.wav"', 'image spare = "b.png"');
    const a = project.update(media({ "a.png": PIC, "b.png": { ...PIC, id: "eeeeeeeeeeeeeeee", path: "b.png" } }, text));
    expect(codes(a)).toEqual(["W401"]);
    const b = project.update(media({ "a.png": PIC, "b.png": { ...PIC, id: "ffffffffffffffff", path: "b.png" } }, text));
    expect(b.timeline).toBe(a.timeline);
    expect(b.revision).toBe(a.revision);
    expect(b.dirty).toEqual([]);
  });

  test("a path may be any word, `__proto__` included: a change to that file is seen", () => {
    const text = edit(MEDIA, '"a.png"', '"__proto__"');
    const sources = (meta: SourceMeta): Record<string, SourceMeta | null> => {
      const record: Record<string, SourceMeta | null> = { "bed.wav": BED };
      Object.defineProperty(record, "__proto__", { value: meta, enumerable: true, writable: true, configurable: true });
      return record;
    };
    const a = project.update(media(sources(PIC), text));
    expect(a.diagnostics).toEqual([]);
    expect(Object.keys(a.timeline!.sources).sort()).toEqual(["aaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbb"]);
    const b = project.update(media(sources({ ...PIC, id: "cccccccccccccccc" }), text));
    expect(b.dirty).toEqual([1]);
    expect(b.revision).toBe(a.revision + 1);
  });

  test("the fonts are part of what is compiled", () => {
    const text = `${P}scene s for 1s:\n  text "x":\n    font "Nope Sans"\n`;
    const bad = project.update(input(text));
    expect(bad.timeline).toBeNull();
    expect(codes(bad)).toEqual(["E208"]);
    const good = project.update(input(text, { fonts: boxFonts([...BUNDLED_FONTS, "Nope Sans"]) }));
    expect(good.diagnostics).toEqual([]);
    expect(good.timeline).not.toBeNull();
    expect(good.revision).toBe(1);
    const badAgain = project.update(input(text));
    expect(codes(badAgain)).toEqual(["E208"]);
    expect(badAgain.timeline).toBe(good.timeline);
  });

  test("a font file that changes compiles again, and the segments with its letters in them are rendered again", () => {
    const text = `${P}scene one for 2s:\n  rect 10 10\nscene two for 2s:\n  text "x":\n    font "assets/Mine.ttf"\n`;
    const families = [...BUNDLED_FONTS, "assets/Mine.ttf"];
    /** The box font, with other outlines and so with other keys for them. */
    const redrawn: FontBook = {
      ...boxFonts(families), key: "another file",
      face: (family, weight, size) => {
        const face = boxFonts(families).face(family, weight, size)!;
        return { ...face, outline: (glyph) => ({ key: `${family}:${weight}:${glyph}:11111111`, d: "M0 0L1 1Z" }) };
      },
    };
    const a = project.update(input(text, { fonts: boxFonts(families) }));
    expect(a.diagnostics).toEqual([]);
    const b = project.update(input(text, { fonts: redrawn }));
    expect(runs()).toMatchObject({ parse: 1, compile: 2 });
    expect(b.dirty).toEqual([1]);
    expect(Object.values(b.timeline!.glyphs)).toEqual(["M0 0L1 1Z"]);
    // The same files, opened again.
    expect(project.update(input(text, { fonts: { ...redrawn } })).timeline).toBe(b.timeline);
    expect(runs()).toMatchObject({ parse: 1, compile: 2 });
  });

  test("the file name is part of what is compiled", () => {
    const a = project.update(input(SRC));
    const b = project.update(input(SRC, { file: "renamed.vs" }));
    expect(b.timeline!.statements["one/1"]!.file).toBe("renamed.vs");
    expect(b.revision).toBe(a.revision + 1);
    expect(b.dirty).toEqual([]);
    expect(b.segments).toBe(a.segments);
    const bad = project.update(input(SRC + "wibble\n", { file: "renamed.vs" }));
    expect(bad.diagnostics.map((d) => d.file)).toEqual(["renamed.vs"]);
    const moved = project.update(input(SRC + "wibble\n", { file: "moved.vs" }));
    expect(moved.diagnostics.map((d) => d.file)).toEqual(["moved.vs"]);
  });

  test("the export settings are part of every segment's hash", () => {
    const under = (settings: ExportSettings): string[] => hashes(new Project(settings, sha256).update(input(SRC)));
    const base = under(SETTINGS);
    expect(under({ ...SETTINGS })).toEqual(base);
    for (const other of [{ ...SETTINGS, bitrate: 8e6 }, { ...SETTINGS, engine: "test-2" }]) {
      const changed = under(other);
      for (let i = 0; i < 3; i++) expect(changed[i]).not.toBe(base[i]);
    }
  });

  test("the settings are taken when the project is made: changing the object afterwards changes nothing", () => {
    const settings = { ...SETTINGS };
    const mine = new Project(settings, sha256);
    const a = mine.update(input(SRC));
    settings.bitrate = 1;
    settings.engine = "other";
    const b = mine.update(input(edit(SRC, "#0000ff", "#ffff00")));
    expect(b.dirty).toEqual([2]);
    expect(hashes(b).slice(0, 2)).toEqual(hashes(a).slice(0, 2));
    expect(hashes(a)).toEqual(hashes(project.update(input(SRC))));
  });

  test("update does not change what it is given", () => {
    const freeze = <T>(value: T): T => {
      if (typeof value === "object" && value !== null) {
        for (const v of Object.values(value)) freeze(v);
        Object.freeze(value);
      }
      return value;
    };
    const frozen = freeze(media({ "a.png": { ...PIC }, "bed.wav": { ...BED } }));
    const a = project.update(frozen);
    expect(a.timeline).not.toBeNull();
    expect(a).toEqual(new Project(SETTINGS, sha256).update(media({ "a.png": PIC, "bed.wav": BED })));
    expect(frozen).toEqual(media({ "a.png": PIC, "bed.wav": BED }));
  });
});

// ---------------------------------------------------------------------------
// The memos
// ---------------------------------------------------------------------------

describe("each stage runs only when what it reads has changed", () => {
  test("the same input twice runs nothing again", () => {
    project.update(input(SRC));
    expect(runs()).toEqual({ parse: 1, compile: 1, frames: 180 });
    project.update(input(SRC));
    project.update(input(SRC));
    expect(runs()).toEqual({ parse: 1, compile: 1, frames: 180 });
  });

  test("new text with the same tree is parsed and goes no further", () => {
    const a = project.update(input(edit(SRC, "scene one", "let spare = 3\nscene one")));
    const b = project.update(input(edit(SRC, "scene one", "let spare = 3   \nscene one")));
    expect(runs()).toEqual({ parse: 2, compile: 1, frames: 180 });
    expect(codes(b)).toEqual(["W401"]);
    expect(b.diagnostics).toBe(a.diagnostics);      // the result of the one compile, not of a second
  });

  test("a new tree with the same timeline is compiled and goes no further", () => {
    project.update(input(SRC));
    project.update(input(SRC + "# just a note\n"));
    expect(runs()).toEqual({ parse: 2, compile: 2, frames: 180 });
  });

  test("a timeline that differs only in line numbers is not cut into segments again", () => {
    project.update(input(SRC));
    project.update(input(edit(SRC, "scene two", "# the middle part\n\nscene two")));
    expect(runs()).toEqual({ parse: 2, compile: 2, frames: 180 });
  });

  test("what that rests on: a frame never reads the table of statements", () => {
    const tl = project.update(media({ "a.png": PIC, "bed.wav": BED })).timeline!;
    expect(Object.keys(tl.statements).length).toBeGreaterThan(0);
    const guarded = { ...tl };
    Object.defineProperty(guarded, "statements", {
      enumerable: true,
      get() {
        throw new Error("a frame read the statements");
      },
    });
    const [of, ofGuarded] = [frameKeys(tl, sha256), frameKeys(guarded, sha256)];
    for (let f = 0; f < tl.duration; f += 7) expect(ofGuarded(f)).toBe(of(f));
  });

  test("a real edit runs every stage once more", () => {
    project.update(input(SRC));
    project.update(input(edit(SRC, "#0000ff", "#ffff00")));
    expect(runs()).toEqual({ parse: 2, compile: 2, frames: 240 });
  });

  test("a changed source file compiles again without parsing again", () => {
    project.update(media({ "a.png": PIC, "bed.wav": BED }));
    project.update(media({ "a.png": { ...PIC, id: "cccccccccccccccc" }, "bed.wav": BED }));
    expect(runs()).toEqual({ parse: 1, compile: 2, frames: 240 });
  });

  test("a changed source file is not a reason to write the copies out again, and neither is a second look", () => {
    project.update(media({ "a.png": PIC, "bed.wav": BED }));
    project.update(media({ "a.png": { ...PIC, id: "cccccccccccccccc" }, "bed.wav": BED }));
    project.update(media({ "a.png": { ...PIC, id: "cccccccccccccccc" }, "bed.wav": BED }));
    expect(vi.mocked(expandParsed).mock.calls.length).toBe(1);
  });

  test("the same sources and fonts given as new objects, or in another order, run nothing again", () => {
    project.update(media({ "a.png": PIC, "bed.wav": BED }));
    project.update({ fonts: boxFonts([...BUNDLED_FONTS]), sources: { "bed.wav": { ...BED }, "a.png": { height: 1080, width: 1920, duration: 0, kind: "image", path: "a.png", id: PIC.id } }, text: MEDIA, file: "t.vs" });
    expect(runs()).toEqual({ parse: 1, compile: 1, frames: 180 });
  });

  test("what was given may be changed by whoever gave it, and given again", () => {
    const given = media({ "a.png": { ...PIC }, "bed.wav": BED });
    project.update(given);
    (given.sources["a.png"] as SourceMeta).id = "cccccccccccccccc";
    expect(project.update(given)).toMatchObject({ revision: 2, dirty: [1] });
  });

  test("a broken save cuts nothing into segments, and neither does the good file that follows it", () => {
    project.update(input(SRC));
    project.update(input(SRC + "wibble\n"));
    expect(runs()).toEqual({ parse: 2, compile: 2, frames: 180 });
    project.update(input(SRC));
    expect(runs()).toEqual({ parse: 3, compile: 3, frames: 180 });
  });

  test("only frames that the edit may have changed are worked out", () => {
    const long = `${P}${Array.from({ length: 20 }, (_, i) => `scene s${i} for 2s:\n  rect ${100 + i} 300:\n    pos 0px 0px -> 90px 0px over 10f at 1s\n`).join("")}`;
    project.update(input(long));
    expect(runs().frames).toBe(1200);
    const saves: [from: string, to: string, frames: number][] = [
      // From the frame on whose shutter is open when it sets out, until it is there.
      ["rect 107 300:\n    pos 0px 0px -> 90px", "rect 107 300:\n    pos 0px 0px -> 95px", 30],
      ["rect 107 300:\n    pos 0px 0px -> 95px 0px over 10f", "rect 107 300:\n    pos 0px 0px -> 95px 0px over 8f", 30],
      ["scene s19 for 2s", "scene s19 for 3s", 30],
      ["scene s3 for", "scene third for", 0],
    ];
    let text = long;
    for (const [from, to, frames] of saves) {
      text = edit(text, from, to);
      vi.mocked(frameRecipe).mockClear();
      const state = project.update(input(text));
      expect(runs().frames, to).toBeLessThanOrEqual(frames);
      expect(state, to).toMatchObject({ frames: new Project(SETTINGS, sha256).update(input(text)).frames });
      expectConsistent(state);
    }
  });

  test("the frames are the same list for as long as they look the same", () => {
    const a = project.update(input(SRC));
    expect(project.update(input(edit(SRC, "scene one", "scene first"))).frames).toBe(a.frames);
    expect(project.update(input(edit(SRC, "#0000ff", "#ffff00"))).frames).not.toBe(a.frames);
  });

  test("the hash function is asked for each segment key once, and not again while the picture stands", () => {
    const asked: string[] = [];
    const counted = new Project(SETTINGS, (text) => {
      asked.push(text);
      return sha256(text);
    });
    const a = counted.update(input(SRC));
    const keys = a.segments.map((s) => segmentKey(a.timeline!, a.frames.slice(s.start, s.end), SETTINGS));
    const askedForKeys = () => asked.filter((text) => keys.includes(text)).length;
    expect(askedForKeys()).toBe(3);

    // Nothing is seen that was not there before, and so nothing is hashed.
    const before = asked.length;
    counted.update(input(SRC));
    counted.update(input(SRC + "# just a note\n"));
    counted.update(input(edit(SRC, "scene two", "# the middle part\nscene two")));
    counted.update(input(SRC + "wibble\n"));
    counted.update(input(SRC));
    expect(asked.length).toBe(before);
  });
});

// ---------------------------------------------------------------------------
// Failure and repeatability
// ---------------------------------------------------------------------------

describe("whatever the text says, an update is a state and not an exception", () => {
  test("groups three thousand deep", () => {
    const depth = 3000;
    let src = `${P}scene s for 1s:\n`;
    for (let i = 1; i <= depth; i++) src += `${" ".repeat(i)}group:\n`;
    src += `${" ".repeat(depth + 1)}rect 1 1\n`;
    const state = project.update(input(src));
    expect(state.diagnostics.map((d) => [d.code, d.line])).toEqual([["E209", 35]]);
    expectConsistent(state);
  });

  test("numbers of two hundred digits, one inside the other", () => {
    const huge = "9".repeat(200);
    const state = project.update(input(`${P}scene s for 1s:\n  group:\n    scale ${huge}\n    rect 10 10:\n      scale ${huge}\n`));
    expect(state.diagnostics.map((d) => [d.code, d.line, d.col])).toEqual([["E209", 4, 11], ["E209", 6, 13]]);
    expectConsistent(state);
  });

  test("the largest numbers there are, in every place at once and as deep as groups go", () => {
    const max = 1e9;
    const all = (pad: string): string => ["pos M M M", "scale 1000000", "rotate M", "tilt M -M"].map((p) => `${pad}${p.replace(/M/g, String(max))}\n`).join("");
    let src = `${P}lens ${max}\nscene s for 5f origin ${max} ${max} -${max}:\n  look -${max} ${max} ${max} -> ${max} 0 0\n  zoom ${max}\n  orbit ${max} ${max}\n  roll ${max}\n  exposure ${max}\n`;
    for (let i = 1; i <= 32; i++) src += `${" ".repeat(i + 1)}group:\n${all(" ".repeat(i + 2))}`;
    const pad = " ".repeat(34);
    for (const shape of [`rect ${max} ${max} radius ${max}`, `star 5 ${max} ${max}`, `line -${max} 0 ${max} ${max}`, `path "M ${max} 0 l -${max} ${max} a 1 ${max} 0 1 1 -${max} ${max}"`, 'text "x"', "image nope"]) {
      src += `${pad}${shape}:\n${all(`${pad} `)}${pad} opacity 0% -> 100%\n${shape.startsWith("text") ? "" : `${pad} anchor ${max} ${max}\n`}`;
    }
    src = src.replace("scene s", 'image nope = "nope.png"\nscene s');
    const state = project.update(input(src));
    expect(state.diagnostics.filter((d) => d.severity === "error").map((d) => [d.code, d.line, d.message])).toEqual([]);
    expect(state.timeline!.layers).toHaveLength(38);
    expect(state.segments).toHaveLength(1);
  });

  test("a size that goes from next to nothing to the largest there is", () => {
    const tiny = `0.${"0".repeat(300)}1`;
    const state = project.update(input(`${P}lens ${tiny}\nscene s for 5f:\n  rect 10 10:\n    size ${tiny} ${tiny} -> 1000000000 1000000000 ease linear\n    scale ${tiny} -> 1000000\n  zoom ${tiny} -> 1000000000\n`));
    expect(state.diagnostics).toEqual([]);
    expect(state.segments).toHaveLength(1);
  });
});

describe("failure and repeatability", () => {
  test("an update that throws leaves the project exactly as it was", () => {
    const edited = edit(SRC, "#0000ff", "#ffff00");
    const reference = new Project(SETTINGS, sha256);
    reference.update(input(SRC));
    const expected = reference.update(input(edited));

    let tried = 0;
    for (let failAt = 1; ; failAt++) {
      let left = Infinity;
      const shaky = new Project(SETTINGS, (text) => {
        if (--left < 0) throw new Error("the hash failed");
        return sha256(text);
      });
      const good = shaky.update(input(SRC));
      left = failAt - 1;                        // the call number `failAt` from here throws
      let threw = false;
      try {
        shaky.update(input(edited));
      } catch (e) {
        threw = true;
        expect((e as Error).message).toBe("the hash failed");
      }
      left = Infinity;
      if (!threw) break;                        // the update asks for fewer hashes than that: every place has been tried
      tried++;

      const back = shaky.update(input(SRC));
      expect(back.timeline, `failed at ${failAt}`).toBe(good.timeline);
      expect(back.segments, `failed at ${failAt}`).toBe(good.segments);
      expect(back.revision, `failed at ${failAt}`).toBe(good.revision);
      expect(back.dirty, `failed at ${failAt}`).toEqual([]);
      expect(shaky.update(input(edited)), `failed at ${failAt}`).toEqual(expected);
    }
    expect(tried).toBeGreaterThanOrEqual(5);
  });

  test("and so does one that throws before there is a timeline", () => {
    const [good, edited] = [project.update(input(SRC)), edit(SRC, "#0000ff", "#ffff00")];
    for (const stage of [parse, expandParsed, compileExpanded]) {
      vi.mocked(stage as () => unknown).mockImplementationOnce(() => { throw new Error("a stage failed"); });
      expect(() => project.update(input(edited))).toThrow("a stage failed");
      expect(project.update(input(SRC))).toEqual({ ...good, dirty: [], dirtyRanges: [] });
    }
    expect(project.update(input(edited))).toMatchObject({ revision: good.revision + 1, dirty: [2] });
  });

  test("two projects fed the same saves give the same states", () => {
    const saves = [
      input(""), input(SRC), input(SRC + "# note\n"), input(edit(SRC, "#0000ff", "#ffff00")), input(SRC + "wibble\n"),
      input(edit(SRC, "scene two", "\nscene two")), input(P), media({ "a.png": PIC, "bed.wav": BED }), media({ "a.png": null }), input(SRC),
    ];
    const first = new Project(SETTINGS, sha256);
    const second = new Project({ ...SETTINGS }, sha256);
    for (const save of saves) {
      const a = first.update(save);
      const b = second.update({ ...structuredClone({ ...save, fonts: null }), fonts: save.fonts });
      expect(b).toEqual(a);
      expectConsistent(a);
    }
  });

  test("a state is plain data: it survives a round trip through JSON", () => {
    const s = project.update(media({ "a.png": null, "bed.wav": BED }));
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

// ---------------------------------------------------------------------------
// Included files
// ---------------------------------------------------------------------------

describe("included files", () => {
  const MAIN = `${P}include "parts.vs"\nscene one for 2s:\n  use dot\nscene two for 2s:\n  rect 300 300\n`;
  const PARTS = "def dot:\n  ellipse 40 40:\n    fill red\n";
  const withParts = (parts: string, text = MAIN): CompileInput => input(text, { includes: { "parts.vs": parts } });

  test("changing one gives a new revision, and draws again only where it is used; changing nothing gives none", () => {
    const project = new Project(SETTINGS, sha256);
    const first = project.update(withParts(PARTS));
    expect(first).toMatchObject({ revision: 1, diagnostics: [] });
    expect(project.update(withParts(PARTS))).toMatchObject({ revision: 1, dirty: [] });
    const second = project.update(withParts(edit(PARTS, "red", "blue")));
    expect(second).toMatchObject({ revision: 2, dirty: [0] });
    expect(second.timeline).toEqual(compile(withParts(edit(PARTS, "red", "blue"))).timeline);
  });

  test("a file that is not parsed again when only another has changed", () => {
    const project = new Project(SETTINGS, sha256);
    project.update(withParts(PARTS));
    vi.mocked(parse).mockClear();
    project.update(withParts(PARTS, `${MAIN}# the end\n`));
    expect(vi.mocked(parse).mock.calls.map(([, file]) => file)).toEqual(["t.vs"]);
    vi.mocked(parse).mockClear();
    project.update(withParts(`${PARTS}# the end\n`, `${MAIN}# the end\n`));
    expect(vi.mocked(parse).mock.calls.map(([, file]) => file)).toEqual(["parts.vs"]);
  });

  test("one that breaks keeps the picture, and says where it broke; one that is gone is E307 in the script", () => {
    const project = new Project(SETTINGS, sha256);
    const good = project.update(withParts(PARTS));
    const broken = project.update(withParts(edit(PARTS, "fill", "fil")));
    expect(broken).toMatchObject({ revision: 1, dirty: [], diagnostics: [{ code: "E202", file: "parts.vs", line: 3 }] });
    expect(broken.timeline).toBe(good.timeline);
    expect(project.update(input(MAIN))).toMatchObject({ revision: 1, diagnostics: [{ code: "E307", file: "t.vs", line: 2 }] });
    expect(project.update(withParts(PARTS))).toMatchObject({ revision: 1, dirty: [], diagnostics: [] });
  });
});
