import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { StillsPage, editorOf, writeText } from "@videoscript/media";
import { PNG } from "pngjs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { builtEditor } from "../../../tests/helpers/editor.js";
import { TOOLS } from "./tools.js";
import { Work } from "./work.js";
import { MOST_LINES } from "./words.js";

// What Claude gets back from each tool, with the installed Edge, the built pages and the real engine. How it is said is
// tested in words.test.ts, and that the frames are those of the video in tests/browser/stills.spec.ts.

vi.mock("@videoscript/media", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@videoscript/media")>();
  return { ...actual, writeText: vi.fn(actual.writeText) };
});
const written = vi.mocked(writeText);

const root = fileURLToPath(new URL("../../../", import.meta.url));
const data = resolve(process.env.VIDEOSCRIPT_DATA || join(root, ".vsdata"));

/** Three seconds at ten frames each. The square in the last one moves. */
const FLAGS = `project "Three flags" 400x200 @10
scene one for 1s:
  bg #ff0000
  text "Hello":
    size 40px
scene two for 1s:
  bg #00ff00
scene three for 1s:
  bg #0000ff
  rect 40 40:  #box
    fill #ffffff
    pos 20px 100px -> 380px 100px over 1s ease linear
`;

let home: string;
let work: Work;
/** The answers of one conversation, whose browser stays open over the tests. */
beforeAll(() => {
  builtEditor("stills.html");
}, 120_000);
beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), "vs-work-"));
  work = new Work({ data, home });
});
afterAll(async () => {
  await work.close();
  await rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}, 60_000);
afterEach(() => {
  vi.restoreAllMocks();
  written.mockClear();
});

let count = 0;
/** A script of its own for a test. */
async function script(text = FLAGS): Promise<string> {
  const name = `piece${++count}.vs`;
  await writeFile(join(home, name), text);
  return name;
}
const now = (name: string): Promise<string> => readFile(join(home, name), "utf8");

interface Said {
  lines: string[];
  text: string;
  pictures: { bytes: Buffer; type: string }[];
  isError: boolean;
}
async function ask(name: string, args: Record<string, unknown>, { signal = new AbortController().signal, progress = () => undefined as void, by = work } = {}): Promise<Said> {
  const { content, isError = false } = await by.run(name, args, { signal, progress });
  const text = content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");
  return { text, lines: text.split("\n"), isError, pictures: content.flatMap((part) => (part.type === "image" ? [{ bytes: Buffer.from(part.data, "base64"), type: part.mimeType }] : [])) };
}
const sizeOf = ({ pictures }: Said): [number, number] => {
  expect(pictures).toHaveLength(1);
  expect(pictures[0]!.type).toBe("image/png");
  const { width, height } = PNG.sync.read(pictures[0]!.bytes);
  return [width, height];
};

describe("vs_check", () => {
  test("a piece without problems: how long it is, how large, and its scenes", async () => {
    const file = await script();
    expect(await ask("vs_check", { file })).toMatchObject({
      isError: false, pictures: [],
      lines: [`${file}: no problems. 3s (30 frames), 400x200 at 10 fps; scenes one 0s to 1s, two 1s to 2s, three 2s to 3s`],
    });
  });

  test("one with errors: how many, and each with its line and what to write instead", async () => {
    const file = await script(FLAGS.replace("fill #ffffff", "fil #ffffff"));
    const { lines, isError } = await ask("vs_check", { file });
    expect(isError).toBe(false);
    expect(lines).toEqual([`${file} does not compile: 1 error`, expect.stringMatching(/^E202 line 11:5: unknown property "fil".*did you mean "fill"\?$/), "  | fil #ffffff"]);
  });

  test("it sees what was saved since the last call", async () => {
    const file = await script();
    await ask("vs_check", { file });
    await writeFile(join(home, file), FLAGS.replace("scene two for 1s", "scene two for 2s"));
    expect((await ask("vs_check", { file })).text).toContain("4s (40 frames)");
  });
});

describe("vs_apply", () => {
  test("puts the edit in, saves the script, and shows the frames that it changed", async () => {
    const file = await script();
    const answer = await ask("vs_apply", { file, edits: [{ op: "replace", at: "7", expect: "bg #00ff00", text: "bg #00ffff" }] });
    expect(answer.isError).toBe(false);
    expect(answer.lines).toEqual([`saved ${file}`, "changed: frames 10 to 19 (1s to 1.9s)"]);
    expect(await now(file)).toBe(FLAGS.replace("#00ff00", "#00ffff"));
    // Nothing moves in that scene, so a few frames say it all.
    const [width, height] = sizeOf(answer);
    expect(Math.max(width, height)).toBeLessThanOrEqual(1568);
    const { data: pixels } = PNG.sync.read(answer.pictures[0]!.bytes);
    const middle = (Math.floor(height / 2) * width + Math.floor(width / 4)) * 4;
    expect([...pixels.subarray(middle, middle + 3)].map((v) => Math.round(v / 64) * 64)).toEqual([0, 256, 256]);
  });

  test("several edits go in together, by ID and by line, and what moved in the file and in time is said", async () => {
    const file = await script();
    const answer = await ask("vs_apply", {
      file, pictures: false,
      edits: [
        { op: "replace", at: "2", expect: "scene one for 1s:", text: "scene one for 2s:" },
        { op: "replace", at: "4", expect: 'text "Hello":', text: "rect 10 10  #dot" },
        { op: "delete", at: "#box", expect: "rect 40 40:  #box" },
      ],
    });
    expect(answer.pictures).toEqual([]);
    expect(answer.lines).toEqual([
      `saved ${file}`,
      expect.stringMatching(/^changed: frames 0 to 19 \(0s to 1\.9s\), frames 30 to 39 \(3s to 3\.9s\)$/),
      "moved: two and three start 1s later, two at 2s",
      "lines 6 to 9 are now 1 further up",
    ]);
    expect(await now(file)).toBe('project "Three flags" 400x200 @10\nscene one for 2s:\n  bg #ff0000\n  rect 10 10  #dot\nscene two for 1s:\n  bg #00ff00\nscene three for 1s:\n  bg #0000ff\n');
  });

  test("with a mistake nothing is saved, and the answer has the line as the edit would have made it", async () => {
    const file = await script();
    const answer = await ask("vs_apply", { file, edits: [{ op: "replace", at: "#box", expect: "rect 40 40:  #box", text: "rect 40 40:  #box\n  opacity 120%" }] });
    expect(answer).toMatchObject({ isError: true, pictures: [] });
    expect(answer.lines).toEqual([`nothing was saved: with this edit ${file} has 1 error`, expect.stringMatching(/^E209 line 11:13: /), "  | opacity 120%"]);
    expect(await now(file)).toBe(FLAGS);
    expect(written).not.toHaveBeenCalled();
    // And the next one is made to what is there.
    expect((await ask("vs_check", { file })).text).toContain("no problems");
  });

  test("an edit that finds something else changes nothing, and gets what is there now", async () => {
    const file = await script();
    const answer = await ask("vs_apply", { file, edits: [{ op: "delete", at: "4", expect: 'text "Hello":' }, { op: "replace", at: "7", expect: "bg #123456", text: "bg #ffffff" }] });
    expect(answer.isError).toBe(true);
    expect(answer.lines).toEqual([
      "nothing was changed. edits[1], line 7: this is another line",
      `${file} has there now:`,
      "  5 |     size 40px",
      "  6 | scene two for 1s:",
      "  7 |   bg #00ff00",
      "  8 | scene three for 1s:",
      "  9 |   bg #0000ff",
    ]);
    expect(await now(file)).toBe(FLAGS);
  });

  test("what the owner has written since stays", async () => {
    const file = await script();
    await ask("vs_check", { file });
    await writeFile(join(home, file), FLAGS.replace("Hello", "Good morning"));
    const answer = await ask("vs_apply", { file, pictures: false, edits: [{ op: "replace", at: "7", expect: "bg #00ff00", text: "bg #ffffff" }] });
    // Only the edit is the answer's business.
    expect(answer.lines).toEqual([`saved ${file}`, "changed: frames 10 to 19 (1s to 1.9s)"]);
    expect(await now(file)).toBe(FLAGS.replace("Hello", "Good morning").replace("#00ff00", "#ffffff"));
  });

  test("a script that somebody saves while the edit is tried is not overwritten", async () => {
    const file = await script();
    const theirs = FLAGS.replace("Hello", "Mine");
    const actual = (await vi.importActual<typeof import("@videoscript/media")>("@videoscript/media")).writeText;
    written.mockImplementationOnce(async (...args) => {
      await writeFile(join(home, file), theirs);
      return actual(...args);
    });
    const answer = await ask("vs_apply", { file, edits: [{ op: "replace", at: "7", expect: "bg #00ff00", text: "bg #ffffff" }] });
    expect(answer).toMatchObject({ isError: true, pictures: [], lines: [`nothing was saved: somebody else has just changed ${file}. Look at it again, and then apply what still fits`] });
    expect(await now(file)).toBe(theirs);
    expect((await ask("vs_apply", { file, pictures: false, edits: [{ op: "replace", at: "4", expect: 'text "Mine":', text: 'text "Ours":' }] })).lines[0]).toBe(`saved ${file}`);
  });

  test("an edit that changes nothing is not saved, and one that nobody can see says so", async () => {
    const file = await script();
    const edit = { op: "replace", at: "7", expect: "bg #00ff00", text: "bg #00ff00" };
    expect((await ask("vs_apply", { file, edits: [edit] })).lines).toEqual([`${file} says this already: nothing was changed`]);
    expect(written).not.toHaveBeenCalled();
    const answer = await ask("vs_apply", { file, edits: [{ ...edit, text: "bg #00ff00\n# as in the flag" }] });
    expect(answer).toMatchObject({ isError: false, pictures: [], lines: [`saved ${file}`, "no frame looks different", "lines from 8 on are now 1 further down"] });
  });

  test("a script that has never compiled is mended the same way", async () => {
    const file = await script(FLAGS.replace("fill #ffffff", "fil #ffffff").replace("size 40px", "siz 40px"));
    const mended = { op: "replace", at: "11", expect: "fil #ffffff", text: "fill #ffffff" };
    const half = await ask("vs_apply", { file, edits: [mended] });
    expect(half.lines[0]).toBe(`nothing was saved: with this edit ${file} has 1 error (it had 2 before)`);
    const whole = await ask("vs_apply", { file, pictures: false, edits: [mended, { op: "replace", at: "5", expect: "siz 40px", text: "size 40px" }] });
    expect(whole.lines).toEqual([`saved ${file}`, "changed: all 30 frames"]);
    expect(await now(file)).toBe(FLAGS);
  });

  test("a warning is told when the edit has brought it, and not again with every other", async () => {
    const file = await script();
    const missing = await ask("vs_apply", { file, pictures: false, edits: [{ op: "insert_after", at: "7", expect: "bg #00ff00", text: 'image photo = "nowhere.png"' }] });
    // An image is named at the top of a file, not in a scene.
    expect(missing.isError).toBe(true);
    const first = await ask("vs_apply", { file, pictures: false, edits: [{ op: "insert_after", at: "1", expect: 'project "Three flags" 400x200 @10', text: 'image photo = "nowhere.png"' }, { op: "insert_after", at: "7", expect: "bg #00ff00", text: "image photo" }] });
    expect(first.lines).toEqual(expect.arrayContaining([expect.stringMatching(/^1 warning that was not there before:$/), expect.stringMatching(/^W405 line 2:/)]));
    const second = await ask("vs_apply", { file, pictures: false, edits: [{ op: "replace", at: "8", expect: "bg #00ff00", text: "bg #00ffff" }] });
    expect(second.text).not.toContain("W405");
    expect((await ask("vs_apply", { file, pictures: false, detail: "full", edits: [{ op: "replace", at: "8", expect: "bg #00ffff", text: "bg #00ff00" }] })).text).toContain("W405");
  });

  test("the edit is done even when no picture of it can be drawn", async () => {
    const file = await script();
    vi.spyOn(StillsPage.prototype, "sheet").mockRejectedValueOnce(new Error("X203 the browser stopped"));
    const answer = await ask("vs_apply", { file, edits: [{ op: "replace", at: "7", expect: "bg #00ff00", text: "bg #ffffff" }] });
    expect(answer).toMatchObject({ isError: false, pictures: [], lines: [`saved ${file}`, "changed: frames 10 to 19 (1s to 1.9s)", "there is no picture of it: X203 the browser stopped"] });
    expect(await now(file)).toContain("#ffffff");
  });

  test("what is no edit is refused by name, and edits may come as a text", async () => {
    const file = await script();
    const refused = async (edits: unknown): Promise<string> => {
      const answer = await ask("vs_apply", { file, edits });
      expect(answer.isError).toBe(true);
      return answer.text;
    };
    expect(await refused([])).toBe('"edits" has no edit in it');
    expect(await refused(undefined)).toBe('"edits" has no edit in it');
    expect(await refused("[{")).toBe('"edits" has to be a list');
    expect(await refused([{ op: "change", at: "7", expect: "x" }])).toBe('edits[0]: "op" is "replace", "insert_after" or "delete"');
    expect(await refused([{ op: "delete", expect: "x" }])).toBe('edits[0]: "at" is the #id of a statement or the number of its line');
    expect(await refused([{ op: "delete", at: "7" }])).toBe('edits[0]: "expect" is the first line of the statement as it is now');
    expect(await refused([{ op: "delete", at: "#bo", expect: "x" }])).toBe("nothing was changed. edits[0]: there is no statement #bo; did you mean #box?");
    expect(await now(file)).toBe(FLAGS);
    const answer = await ask("vs_apply", { file, pictures: false, edits: JSON.stringify([{ op: "replace", at: 7, expect: "bg #00ff00", text: "bg #ffffff" }]) });
    expect(answer.lines[0]).toBe(`saved ${file}`);
  });

  test("two at once take turns, and neither is lost", async () => {
    const file = await script();
    const answers = await Promise.all([
      ask("vs_apply", { file, pictures: false, edits: [{ op: "replace", at: "7", expect: "bg #00ff00", text: "bg #ffffff" }] }),
      ask("vs_apply", { file, pictures: false, edits: [{ op: "replace", at: "3", expect: "bg #ff0000", text: "bg #000000" }] }),
    ]);
    expect(answers.map(({ lines }) => lines[0])).toEqual([`saved ${file}`, `saved ${file}`]);
    expect(await now(file)).toBe(FLAGS.replace("#00ff00", "#ffffff").replace("#ff0000", "#000000"));
  });
});

describe("vs_sheet", () => {
  test("with only the file, the frames that say most, on one picture", async () => {
    const file = await script();
    const answer = await ask("vs_sheet", { file });
    expect(answer.lines).toHaveLength(1);
    const said = /^piece\d+\.vs, (\d+) frames: (.*)$/.exec(answer.text);
    expect(said).not.toBeNull();
    const frames = said![2]!.split(", ").map((frame) => Number(/^(\d+)f \([\d.]+s\)$/.exec(frame)![1]));
    expect(frames).toHaveLength(Number(said![1]));
    expect(frames.length).toBeLessThanOrEqual(12);
    // Every scene is among them.
    expect(new Set(frames.map((f) => Math.floor(f / 10)))).toEqual(new Set([0, 1, 2]));
    expect(Math.max(...sizeOf(answer))).toBeLessThanOrEqual(1568);
  });

  test("times, a stretch, and how many", async () => {
    const file = await script();
    expect((await ask("vs_sheet", { file, at: ["1.5s", "29f", "two.start"] })).text).toBe(`${file}, 3 frames: 15f (1.5s), 29f (2.9s), 10f (1s)`);
    const stretch = await ask("vs_sheet", { file, from: "1s", to: "2s", count: 4 });
    expect(stretch.lines[0]).toMatch(/^piece\d+\.vs, 4 frames: 10f \(1s\), /);
    expect(stretch.lines[0]).toMatch(/19f \(1\.9s\)$/);
    expect((await ask("vs_sheet", { file, from: "three.start", count: 2 })).text).toMatch(/, 2 frames: 20f \(2s\), 29f \(2\.9s\)$/);
    // One by itself is as large as the piece, and there is no use in more.
    const [width] = sizeOf(await ask("vs_sheet", { file, at: "end" }));
    expect(width).toBe(412);
  });

  test("a time that is not on the piece, and one that is none", async () => {
    const file = await script();
    const refused = async (args: Record<string, unknown>): Promise<string> => {
      const answer = await ask("vs_sheet", { file, ...args });
      expect(answer).toMatchObject({ isError: true, pictures: [] });
      return answer.text;
    };
    expect(await refused({ at: ["1s", "5s"] })).toBe('"5s" is frame 50, and the piece has the frames 0 to 29');
    expect(await refused({ from: "2s", to: "1s" })).toBe('there is nothing between frame 20 and frame 10: "to" has to be later than "from"');
    expect(await refused({ at: 15 })).toBe('"@15" needs a unit: write @15f for frames or @15s for seconds');
    expect(await refused({ at: "tow.start" })).toMatch(/^unknown scene "tow"/);
    expect(await refused({ at: ["1s"], count: 3 })).toBe('"at" shows just those times: leave out "from", "to" and "count", or "at"');
    expect(await refused({ count: 60 })).toBe('"count" is a whole number from 1 to 36');
    expect(await refused({ at: Array.from({ length: 40 }, () => "1s") })).toBe('"at" has 40 times, and there is room for 36');
  });

  test("a piece with an error or without a scene has nothing to show, and says what is wrong", async () => {
    const broken = await ask("vs_sheet", { file: await script(FLAGS.replace("fill #ffffff", "fil #ffffff")) });
    expect(broken).toMatchObject({ isError: true, pictures: [] });
    expect(broken.lines).toEqual([expect.stringMatching(/^piece\d+\.vs has to compile first: it has 1 error$/), expect.stringMatching(/^E202 line 11:5: /), "  | fil #ffffff"]);
    const empty = await ask("vs_sheet", { file: await script('project "e" 100x100 @10\n') });
    expect(empty).toMatchObject({ isError: true, lines: [expect.stringMatching(/has no scenes yet, so there is nothing to see$/)] });
  });
});

describe("vs_board", () => {
  test("the panels in words, the first sheet as a picture and the paths of all", async () => {
    const file = await script();
    const answer = await ask("vs_board", { file });
    expect(answer.isError).toBe(false);
    expect(answer.lines.slice(0, 3)).toEqual(["one, 0.00s to 1.00s", '  on screen: "Hello"', expect.stringMatching(/^ {2}1 pose \d+f: nothing moves$/)]);
    expect(answer.text).toMatch(/^ {2}3 start 20f: box moves$/m);
    const path = answer.lines.at(-1)!;
    expect(answer.lines.at(-2)).toBe("The sheet:");
    expect(path).toBe(join(home, ".videoscript", "out", "board-01.png"));
    expect((await readFile(path)).equals(answer.pictures[0]!.bytes)).toBe(true);
    expect(Math.max(...sizeOf(answer))).toBeLessThanOrEqual(2000);
  });
});

describe("vs_explain", () => {
  test("a moment, an element, and an element at a moment", async () => {
    const file = await script();
    const moment = await ask("vs_explain", { file, at: "2.5s" });
    expect(moment.lines[0]).toBe("frame 25 of 30 (2.5s of 3s), 400x200 at 10 fps");
    expect(moment.text).toMatch(/#box {2}rect 40x40 {2}piece\d+\.vs:10/);
    const element = await ask("vs_explain", { file, id: "#box" });
    expect(element.lines.slice(1, 3)).toEqual(["there on frames 20 to 29 (2s to 2.9s), in scene three", "  frame 20 (2s): x 0 to 40, y 80 to 120"]);
    expect((await ask("vs_explain", { file, id: "box", at: "20f" })).lines[0]).toBe("frame 20 (2s), in scene three");
  });

  test("a code needs no file, also one of the tools' own", async () => {
    expect((await ask("vs_explain", { code: "e209" })).text).toMatch(/^E209 /);
    expect((await ask("vs_explain", { code: "X001" })).text).toMatch(/^X001 /);
    expect(await ask("vs_explain", { code: "E999" })).toMatchObject({ isError: true, text: 'there is no code "E999": a problem begins with its code, as E209' });
  });

  test("an element that is not there, and nothing to explain", async () => {
    const file = await script();
    expect(await ask("vs_explain", { file, id: "#bix" })).toMatchObject({ isError: true, text: "nothing is called #bix → did you mean #box?: the IDs are #box" });
    expect(await ask("vs_explain", { file })).toMatchObject({ isError: true, text: 'say what to explain: a time as "at", an element as "id", or a "code"' });
  });

  test("a short answer has at most forty lines, and says how to have the rest", async () => {
    const many = Array.from({ length: 30 }, (_, i) => `  rect 4 4:  #dot${i}\n    pos ${i * 3}px 10px\n`).join("");
    const file = await script(`project "many" 100x100 @10\nscene one for 1s:\n${many}`);
    const short = await ask("vs_explain", { file, at: "0s" });
    expect(short.lines.length).toBeLessThanOrEqual(MOST_LINES);
    // Every element is named, and the values are what is left out.
    for (let i = 0; i < 30; i++) expect(short.text).toContain(`#dot${i} `);
    expect(short.lines.at(-1)).toBe('the values are left out: detail "full" has them all, and "id" those of one element');
    const full = await ask("vs_explain", { file, at: "0s", detail: "full" });
    expect(full.lines.length).toBeGreaterThan(60);
  });
});

describe("vs_render", () => {
  test("makes the video, says how far it is, and draws nothing twice", async () => {
    const file = await script();
    const told: [number, number, string][] = [];
    const first = await ask("vs_render", { file }, { progress: (done?: number, of?: number, message?: string) => void told.push([done!, of!, message!]) });
    expect(first.isError).toBe(false);
    const out = join(home, ".videoscript", "out");
    expect(first.lines[0]).toBe(join(out, `${file.replace(".vs", ".mp4")}`).replace(file.replace(".vs", ""), "Three flags"));
    expect(first.lines[1]).toMatch(/^3s \(30 frames\), 400x200 at 10 fps, [\d.]+ MB$/);
    expect(first.lines[2]).toMatch(/^drew 2 of 2 parts in [\d.]+s on .+/);
    expect(told.at(-1)).toEqual([30, 30, "drawn 30 of 30 frames"]);
    expect(existsSync(first.lines[0]!)).toBe(true);
    expect((await ask("vs_render", { file })).lines[2]).toMatch(/^nothing had to be drawn: it was all there from before \([\d.]+s\)$/);

    // A part of it, half as large, and in a file of its own.
    const part = await ask("vs_render", { file, from: "1s", to: "2s", draft: true, out: "part.mp4" });
    expect(part.lines[0]).toBe(join(home, "part.mp4"));
    expect(part.lines[1]).toMatch(/^1s \(10 frames\), 200x100 at 10 fps, /);
  }, 120_000);

  test("only beside the script, and only a video", async () => {
    const file = await script();
    expect(await ask("vs_render", { file, out: "../film.mp4" })).toMatchObject({ isError: true, text: '"../film.mp4" is outside of the folder of the script, and nothing is written there' });
    expect(await ask("vs_render", { file, out: "film.mov" })).toMatchObject({ isError: true, text: '"out" is the path of an .mp4, not "film.mov"' });
    expect(await ask("vs_render", { file, from: "5s" })).toMatchObject({ isError: true, text: expect.stringMatching(/^X104 /) });
  });

  test("one that is called off leaves nothing behind but what it has drawn", async () => {
    const file = await script(FLAGS.replace('"Three flags" 400x200 @10', '"Stopped" 1080x1920 @60'));
    const stop = new AbortController();
    const rendering = ask("vs_render", { file }, { signal: stop.signal, progress: () => stop.abort(new Error("enough")) });
    await expect(rendering).rejects.toThrow("enough");
    const files = await readdir(join(home, ".videoscript", "out")).catch(() => []);
    expect(files.filter((name) => name.startsWith("Stopped"))).toEqual([]);
    // The next one does not wait for it.
    expect((await ask("vs_render", { file: await script(), draft: true })).isError).toBe(false);
  }, 120_000);
});

describe("vs_editor", () => {
  test("gives the address of an editor that shows the script, and the same one again", async () => {
    const own = new Work({ data, home });
    const file = await script();
    try {
      const first = await ask("vs_editor", { file }, { by: own });
      expect(first.lines[0]).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
      const state = (await (await fetch(`${first.lines[0]}/api/state`)).json()) as { file: string };
      expect(state.file).toBe(file);
      // Asked for at once, or by another conversation, it is the same one.
      const again = await Promise.all([ask("vs_editor", { file }, { by: own }), ask("vs_editor", { file: join(home, file) }, { by: own }), ask("vs_editor", { file })]);
      for (const { lines } of again) expect(lines).toEqual([first.lines[0], `the editor is open there already, and shows ${file} as it is saved`]);
      expect(await editorOf(join(home, file))).toBe(first.lines[0]);
    } finally {
      await own.close();
    }
    // It goes with the one who opened it.
    expect(await editorOf(join(home, file))).toBeNull();
  });
});

describe("whichever tool it is", () => {
  const ARGS: Record<string, Record<string, unknown>> = {
    vs_apply: { edits: [{ op: "delete", at: "1", expect: "x" }] },
    vs_explain: { at: "1s" },
  };

  test("without the programs that draw, it says which command installs them, and starts nothing", async () => {
    const empty = await mkdtemp(join(tmpdir(), "vs-data-"));
    const without = new Work({ data: empty, home });
    const file = await script();
    try {
      for (const { name } of TOOLS) {
        const answer = await ask(name, { file, ...ARGS[name] }, { by: without });
        expect(answer, name).toMatchObject({ isError: true, pictures: [] });
        expect(answer.text, name).toMatch(/^X001 toolchain missing: run setup \(node ".*setup\.mjs" --data ".*" --only ffmpeg,playwright\)/);
      }
      expect((await ask("vs_explain", { code: "E209" }, { by: without })).isError).toBe(false);
      expect(await readdir(empty)).toEqual([]);
    } finally {
      await without.close();
      await rm(empty, { recursive: true, force: true });
    }
  });

  test("a script outside of the project folder is refused, and so is a call that leaves out the script", async () => {
    for (const { name } of TOOLS) {
      const away = await ask(name, { file: "../other.vs", ...ARGS[name] });
      expect(away, name).toMatchObject({ isError: true, text: '"../other.vs" is outside of the project folder: if that is the one you mean, write its path in full' });
      expect(await ask(name, { ...ARGS[name] }), name).toMatchObject({ isError: true, text: `${name} needs "file"` });
    }
  });

  test("an argument that it does not know is refused, so that nothing is passed over in silence", async () => {
    const file = await script();
    expect((await ask("vs_sheet", { file, frames: ["1s"] })).text).toBe('vs_sheet does not take "frames": it takes file, at, from, to and count');
    expect((await ask("vs_check", { file, detail: "everything" })).text).toBe('"detail" is "short" or "full"');
    // This one some of the tools have, and it does no harm.
    expect((await ask("vs_sheet", { file, at: "0s", detail: "short" })).isError).toBe(false);
  });

  test("a call that is given up is over at once, and the next is answered", async () => {
    const file = await script();
    const stop = new AbortController();
    const sheet = ask("vs_sheet", { file, count: 12 }, { signal: stop.signal });
    setTimeout(() => stop.abort(new Error("enough")), 30);
    await expect(sheet).rejects.toThrow("enough");
    expect((await ask("vs_sheet", { file, at: "0s" })).isError).toBe(false);
  });
});
