import { describe, expect, test } from "vitest";
import type { Diagnostic, Panel, Timeline } from "@videoscript/lang";
import { boardInWords, changesInWords, excerpt, lengthInWords, limited, linesMoved, problemsInWords } from "./words.js";

const problem = (code: string, line: number, col: number, message: string, more: Partial<Diagnostic> = {}): Diagnostic =>
  ({ code, severity: code.startsWith("E") ? "error" : "warning", file: "a.vs", line, col, endLine: line, endCol: col + 1, message, ...more });

describe("problemsInWords", () => {
  const text = 'project "a" 100x100 @10\nscene s for 1s:\n  rect 4 4:\n    opacity 120%\n    fil red\n';

  test("each with where it is, what to write instead, and the line itself; errors first", () => {
    expect(problemsInWords([
      problem("W401", 1, 1, "nothing uses it"),
      problem("E202", 5, 5, 'unknown property "fil"', { suggestion: "fill" }),
      problem("E209", 4, 13, "opacity goes from 0% to 100%", { fix: { line: 4, col: 13, endLine: 4, endCol: 17, text: "100%" } }),
    ], { name: "a.vs", text }, false)).toEqual([
      'E202 line 5:5: unknown property "fil"; did you mean "fill"?',
      "  | fil red",
      'E209 line 4:13: opacity goes from 0% to 100%; write "100%"',
      "  | opacity 120%",
      "W401 line 1:1: nothing uses it",
      '  | project "a" 100x100 @10',
    ]);
  });

  test("one in another file says so, and has no line to show", () => {
    expect(problemsInWords([problem("E110", 2, 3, "expected a colon", { file: "parts/logo.vs" })], { name: "a.vs", text }, false)).toEqual(["E110 parts/logo.vs line 2:3: expected a colon"]);
  });

  test("a short answer has the first of many and says how many are left out", () => {
    const many = Array.from({ length: 30 }, (_, i) => problem(i < 14 ? "E209" : "W401", 4, 13, `number ${i}`));
    const short = problemsInWords(many, { name: "a.vs", text }, false);
    expect(short).toHaveLength(21);
    expect(short.at(-1)).toBe('4 errors and 16 warnings more: detail "full" has them all');
    expect(problemsInWords(many, { name: "a.vs", text }, true)).toHaveLength(60);
  });
});

test("excerpt shows a long line around the place that is meant", () => {
  expect(excerpt("   fill red  ", 4)).toBe("fill red");
  expect(excerpt("", 1)).toBe("");
  const long = `path "${"M 0 0 L 9 9 ".repeat(100)}Q"`;
  const shown = excerpt(long, long.length - 1);
  expect(shown.length).toBeLessThanOrEqual(120);
  expect(shown).toMatch(/^\.\.\..*L 9 9 Q"$/);
  expect(excerpt(long, 8)).toMatch(/^path "M 0 0 .*\.\.\.$/);
  expect(excerpt(long, 600)).toMatch(/^\.\.\..*\.\.\.$/);
});

test("limited keeps an answer to the length of a short one, and says what would help", () => {
  const lines = Array.from({ length: 60 }, (_, i) => `line ${i}`);
  expect(limited(lines.slice(0, 40), 40, "unused")).toEqual(lines.slice(0, 40));
  expect(limited(lines, 40, 'detail "full" has them')).toEqual([...lines.slice(0, 39), '21 lines more: detail "full" has them']);
});

const piece = (over: Partial<Timeline> = {}): Timeline => ({
  duration: 60, fps: 10, width: 1080, height: 1920, layers: [], scenes: [["one", 0, 20], ["two", 20, 45], ["three", 45, 60]].map(([name, start, end]) => ({ name, start, end, transition: null })), ...over,
}) as unknown as Timeline;

test("lengthInWords says how long a piece is, how large, and which scenes it has", () => {
  expect(lengthInWords(piece())).toBe("6s (60 frames), 1080x1920 at 10 fps; scenes one 0s to 2s, two 2s to 4.5s, three 4.5s to 6s");
  const wipe = { name: "two", start: 18, end: 45, transition: { kind: "wipe" } } as Timeline["scenes"][number];
  expect(lengthInWords(piece({ scenes: [piece().scenes[0]!, wipe] }))).toMatch(/scenes one 0s to 2s, two 1\.8s to 4\.5s \(wipe\)$/);
  expect(lengthInWords(piece({ scenes: [], duration: 0 } as Partial<Timeline>))).toBe("1080x1920 at 10 fps; no scenes yet");
  const many = Array.from({ length: 20 }, (_, i) => ({ name: `s${i}`, start: i * 3, end: i * 3 + 3, transition: null })) as Timeline["scenes"];
  expect(lengthInWords(piece({ scenes: many }))).toMatch(/s0 0s to 0\.3s, .* and 12 more$/);
});

describe("changesInWords", () => {
  const tl = piece();
  test("the frames, with their times", () => {
    expect(changesInWords(tl, [{ from: 5, to: 10 }, { from: 30, to: 31 }], [], false)).toEqual(["changed: frames 5 to 9 (0.5s to 0.9s), frame 30 (3s)"]);
    expect(changesInWords(tl, [{ from: 0, to: 60 }], [], false)).toEqual(["changed: all 60 frames"]);
    expect(changesInWords(tl, [], [], false)).toEqual(["no frame looks different"]);
  });
  test("many of them are cut short, unless all are asked for", () => {
    const runs = Array.from({ length: 9 }, (_, i) => ({ from: i * 6, to: i * 6 + 1 }));
    expect(changesInWords(tl, runs, [], false)[0]).toMatch(/frame 30 \(3s\) and 3 more$/);
    expect(changesInWords(tl, runs, [], true)[0]).toMatch(/frame 48 \(4\.8s\)$/);
  });
  test("a scene that only starts at another time is said to have moved, those that went with it in one breath", () => {
    const moved = (scene: string, from: number, by: number) => ({ scene, from, to: from + 5, by });
    expect(changesInWords(tl, [], [moved("two", 20, 5)], false)).toEqual(["no frame looks different", "moved: two starts 0.5s later, at 2s"]);
    expect(changesInWords(tl, [{ from: 0, to: 5 }], [moved("two", 20, -3), moved("three", 45, -3)], false)).toEqual(["changed: frames 0 to 4 (0s to 0.4s)", "moved: two and three start 0.3s earlier, two at 2s"]);
    expect(changesInWords(tl, [], [moved("one", 0, 5), moved("two", 20, 5), moved("three", 45, 7)], false)[1]).toBe("moved: one and two start 0.5s later, one at 0s; three starts 0.7s later, at 4.5s");
  });
});

test("linesMoved says which line numbers are not what they were", () => {
  const move = (from: number, to: number | null, by: number) => ({ from, to, by });
  expect(linesMoved([])).toBeNull();
  expect(linesMoved([move(3, null, 2)])).toBe("lines from 3 on are now 2 further down");
  expect(linesMoved([move(9, 9, -1)])).toBe("line 9 is now 1 further up");
  expect(linesMoved([move(2, 4, 1), move(6, 6, 3), move(8, null, -2)])).toBe("lines 2 to 4 are now 1 further down, line 6 is 3 further down, lines from 8 on are 2 further up");
  // Of many the last counts: most of a file comes after it.
  const many = Array.from({ length: 9 }, (_, i) => move(i * 10 + 1, i === 8 ? null : i * 10 + 5, i + 1));
  expect(linesMoved(many)).toBe("lines 1 to 5 are now 1 further down, lines 11 to 15 are 2 further down, lines 21 to 25 are 3 further down, ..., lines from 81 on are 9 further down");
});

test("boardInWords tells what is on the panels, scene by scene", () => {
  const panel = (index: number, scene: string, over: Partial<Panel> = {}): Panel => ({
    scene, index, frame: index * 10, time: `${index}.00s`, label: "pose", transition: null, camera: [], changes: [], arrows: [], turns: [], also: { names: [], more: 0 },
    caption: { title: scene, time: "0.00s – 2.00s", intent: null, notes: [], texts: [] }, ...over,
  });
  const caption = { title: "one", time: "0.00s – 2.00s", intent: "a sun rises", notes: ["it swells"], texts: ["Halo", "One"] };
  const panels = [
    panel(0, "one", { label: "start", caption, camera: ["pushes in"], arrows: [{ name: "#sun", from: [0, 0], to: [9, 9] }, { name: null, from: [0, 0], to: [9, 9] }], turns: [{ name: "#dial", at: [0, 0], degrees: 90, reach: 9 }], also: { names: ["#glow"], more: 2 } }),
    panel(1, "one", { caption, notes: ["it stands", "and rings"] }), panel(2, "two", { transition: { name: "wipe", time: "0.20s" } }), panel(3, "two", { changes: ["title: in rise by letter, type", "Halo: out fade"] }),
  ];
  expect(boardInWords(panels, false)).toEqual([
    "one, 0.00s to 2.00s: a sun rises",
    '  on screen: "Halo", "One"',
    "  1 start 0f: pushes in; #sun, #dial, #glow and 3 more move",
    '  2 pose 10f "it stands" "and rings": nothing moves',
    "two, 0.00s to 2.00s, by transition wipe 0.20s",
    "  3 pose 20f: nothing moves",
    "  4 pose 30f: title: in rise by letter, type; Halo: out fade",
  ]);
  expect(boardInWords(panels, true)).toContain("  note: it swells");
});
