// The skill teaches the language to a Claude that has nothing else to go by. So whatever it says is held against the
// language itself: every example compiles, and nothing it names is missing or made up.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_CODES, BUNDLED_FONTS, EASINGS, PROPERTIES, compile, explainCode, format, formatDiagnostic, type SourceMeta } from "@videoscript/lang";
import { MOVES, MOVE_NAMES } from "../packages/lang/src/compile/moves.js";
import { TRANSITIONS, TRANSITION_NAMES } from "../packages/lang/src/compile/transitions.js";
import { bundledFonts } from "../packages/lang/src/node/fonts.js";
import { EXPECTATIONS } from "../packages/lang/src/syntax/ast.js";
import { TOOLS } from "@videoscript/mcp/tools";
import { main } from "@videoscript/media/cli";
import { describe, expect, test } from "vitest";

const plugin = fileURLToPath(new URL("../plugin/", import.meta.url));
const folder = join(plugin, "skills", "videoscript");
const read = (name: string): string => readFileSync(join(folder, name), "utf8").replaceAll("\r\n", "\n");
const pages = readdirSync(folder).filter((name) => name.endsWith(".md")).sort();
const skill = read("SKILL.md");

/** The fenced blocks of a page that begin with this word: `vs` is a whole file, `vs-scene` goes into a scene, `vs-top` stands at the top level. */
function blocks(page: string, kind: string): { at: string; code: string }[] {
  const found: { at: string; code: string }[] = [];
  const lines = read(page).split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] !== `\`\`\`${kind}`) continue;
    const end = lines.indexOf("```", i + 1);
    expect(end, `${page}:${i + 1} is never closed`).toBeGreaterThan(i);
    found.push({ at: `${page}:${i + 1}`, code: `${lines.slice(i + 1, end).join("\n")}\n` });
    i = end;
  }
  return found;
}

/** Every file an example names is there, as what its ending says it is. */
function sources(code: string): Record<string, SourceMeta> {
  const known: Record<string, SourceMeta> = {};
  for (const [i, [, path]] of [...code.matchAll(/^(?:image \w+ = |music )"([^"]+)"/gm)].entries()) {
    const image = /\.(png|jpe?g|webp)$/i.test(path!);
    known[path!] = { id: String(i).padStart(16, "0"), path: path!, kind: image ? "image" : "audio", duration: image ? 0 : 30, width: image ? 1200 : 0, height: image ? 1200 : 0 };
  }
  return known;
}

const fonts = bundledFonts(fileURLToPath(new URL("../packages/engine/assets/fonts", import.meta.url)));

const LOGO = '<svg viewBox="0 0 24 24"><path d="M12 2 22 20H2z"/><path d="M12 8v6" stroke="#fff"/></svg>';

/** The problems of a whole file, as they are printed. */
const problems = (code: string): string[] => compile({ file: "example.vs", text: code, sources: sources(code), drawings: { "logo.svg": LOGO }, fonts }).diagnostics.map(formatDiagnostic);

/** A file around something that is only part of one. The names the examples use are there; that they may go unused is not a fault of theirs. */
const HEAD = `project "example" 1080x1920 @60
palette ink #16181d, paper #eceae4, sun #ffb52e, sea #1f4f73
tempo 120
image pic = "pic.png"
svg logo = "logo.svg"
mark hit at 1s
`;
/**
 * The pages about one family of pieces begin with a whole script, and what follows goes on in it: with its frame, its
 * colours, its parts and its styles, which are all there is before its first scene. A picture and a drawing are there too.
 */
const OWN_HEAD = new Set(["product.md", "type.md", "collage.md", "pop.md"]);
function headOf(page: string): string {
  if (!OWN_HEAD.has(page)) return HEAD;
  const whole = blocks(page, "vs")[0]!.code;
  return `${whole.slice(0, whole.search(/^scene /m)).trimEnd()}\n\nimage pic = "pic.png"\nsvg logo = "logo.svg"\n`;
}
const inScene = (code: string, head: string): string => `${head}\nscene s for 4s:\n${code.split("\n").map((line) => (line === "" ? line : `  ${line}`)).join("\n")}`;
const atTop = (code: string, head: string): string => `${head}\n${code}\nscene s for 4s\nscene t for 4s\n`;
const unused = (problem: string): boolean => problem.startsWith("W401 ");

describe("the examples", () => {
  test("there are some of every kind", () => {
    expect(blocks("SKILL.md", "vs").length).toBeGreaterThanOrEqual(1);
    expect(pages.flatMap((page) => blocks(page, "vs-scene")).length).toBeGreaterThanOrEqual(8);
  });

  test("each family of pieces has a page that the skill sends its reader to, with one whole piece on it", () => {
    for (const page of OWN_HEAD) {
      expect(skill, page).toContain(`](${page})`);
      expect(blocks(page, "vs").length, page).toBe(1);
      expect(blocks(page, "vs-scene").length, page).toBeGreaterThanOrEqual(2);
    }
  });

  for (const page of pages) {
    for (const { at, code } of blocks(page, "vs")) {
      test(`${at} is a whole file, without a warning and in canonical form`, () => {
        expect(problems(code)).toEqual([]);
        expect(format(code, "example.vs")).toBe(code);
      });
    }
    for (const [kind, wrap] of [["vs-scene", inScene], ["vs-top", atTop]] as const) {
      for (const { at, code } of blocks(page, kind)) {
        test(`${at} (${kind}) compiles where it says it goes, in canonical form`, () => {
          const whole = wrap(code, headOf(page));
          expect(problems(whole).filter((p) => !unused(p))).toEqual([]);
          expect(format(whole, "example.vs")).toBe(whole);
        });
      }
    }
  }

  test("the sample in the README is a whole file too", () => {
    const readme = readFileSync(join(plugin, "..", "README.md"), "utf8").replaceAll("\r\n", "\n");
    const code = /```\n(project [\s\S]*?)```/.exec(readme)?.[1] ?? "";
    expect(problems(code)).toEqual([]);
    expect(format(code, "example.vs")).toBe(code);
  });

  test("no block of the language goes unchecked: whatever looks like one says which kind it is", () => {
    for (const page of pages) {
      const kinds = [...read(page).matchAll(/^```(.*)$/gm)].map(([, kind]) => kind!).filter((_, i) => i % 2 === 0);
      for (const kind of kinds) expect(["vs", "vs-scene", "vs-top", "text", "bash"], page).toContain(kind);
    }
  });
});

describe("a line in the middle of a sentence", () => {
  const NAMES = `project "example" 1080x1920 @60
palette ink #16181d, paper #eceae4, sun #ffb52e, sea #1f4f73, tint #ff5b2e
tempo 120
image pic = "pic.png"
svg logo = "logo.svg"
mark hit at 2s
let margin = 90px
let lift = 40px
let gap = 24px
let size = 48px
`;
  /** Every place where a line, or a part of one, can stand in a scene. */
  const PLACES: readonly ((line: string, under: readonly string[]) => readonly string[])[] = [
    (line, under) => [line, ...under.map((l) => `  ${l}`)],
    ...["rect 90 90:", "group:", "panel 90 90:", "svg logo:", 'text "Two {} words":', "ring 90:"].map((around) => (line: string, under: readonly string[]) =>
      [around, `  ${line}`, ...under.map((l) => `    ${l}`), ...(/^(group|panel|ring)/.test(around) ? ["  rect 9 9"] : [])]),
    (line) => ['text "Outlined":', "  stroke ink 2px", `  ${line}`],
    (line) => ['text "By letters":', "  each letter:", `    ${line}`],
    (line) => ["pixels 9px:", `  ${line}`, '  row "##"'],
    (line) => ["panel 90 90:", "  rect 9 9:", `    ${line}`],
    (line) => ["repeat 4x3 as big:", "  rect 9 9:", `    ${line}`],
    // And what is written after something else on its line.
    ...["row", "stack", "ring 90", "repeat 3", "repeat 3 stagger 2f"].map((head) => (line: string) => [`${head} ${line}:`, "  rect 9 9"]),
    (line) => [`rect 9 9 ${line}`],
    (line) => ["repeat 3:", `  rect 9 9 ${line}`],
    (line) => ['text "Two words":', `  in rise ${line}`],
  ];
  /** The files there are to try: with it at the top level, in the first scene, which has things with the names that the guides use, or in the second. */
  function* files(TOP: string, line: string, under: readonly string[]): Generator<string> {
    const lines = (all: readonly string[]): string => all.map((l) => `  ${l}\n`).join("");
    if (line.startsWith("transition ")) yield `${TOP}scene pour for 3s:\n  rect 9 9\nscene offer for 3s ${line}\n`;
    yield `${TOP}${line}\n${lines(under)}scene pour for 3s:\n  rect 9 9\nscene offer for 3s\n`;
    for (const place of PLACES) {
      yield `${TOP}scene pour for 3s:\n  text "Three words here"  #title\n  rect 9 9  #card\n  rect 9 9  #a\n  rect 9 9 for 1s  #b\n${lines(place(line, under))}scene offer for 3s:\n  rect 9 9\n`;
      yield `${TOP}scene pour for 3s:\n  rect 9 9\nscene offer for 3s:\n${lines(place(line, under))}`;
    }
  }
  const STATEMENTS = [
    "rect", "ellipse", "poly", "star", "line", "burst", "path", "text", "image", "svg", "group", "panel", "row", "stack", "grid", "ring", "pixels", "key", "repeat", "each", "use", "def", "let", "mark", "scene", "palette",
    "flash", "note", "expect", "music", "tempo", "seed", "lens", "project", "in", "out", "type", "decode", "wiggle", "sway", "at", "until", "for", "by", "stagger", "spread", "from", "start", "arc", "face", "gap", "em", "transition",
  ];
  const words = new Set([...PROPERTIES.map(({ name }) => name), ...STATEMENTS]);

  /** Whole lines and parts of lines, of at least two words. What stands for something to be filled in is no line: `NAME`, `[at T]`, `…`. */
  const lines = pages.flatMap((page) => {
    const text = read(page).replace(/^```[\s\S]*?^```/gm, (block) => block.replace(/[^\n]/g, ""));
    const tops = OWN_HEAD.has(page) ? [NAMES, headOf(page)] : [NAMES];
    return text.split("\n").flatMap((l, i) => [...l.matchAll(/(?<!`)`([^`]+)`(?!`)/g)].map(([, span]) => ({ at: `${page}:${i + 1}`, line: span!.replaceAll("\\|", "|"), tops })));
  }).filter(({ line }) => words.has(/^\w+/.exec(line)?.[0] ?? "") && /\s/.test(line) && !/…|\[|(?<![#\w])[A-Z][A-Z\d]*(?!\w)/.test(line.replace(/"[^"]*[a-z][^"]*"/g, '""')));

  test("there are many", () => expect(lines.length).toBeGreaterThan(70));

  test("is one that the language has, somewhere", () => {
    const compiles = (code: string): boolean => compile({ file: "t.vs", text: code, sources: sources(code), drawings: { "logo.svg": LOGO }, fonts }).timeline !== null;
    const wrong = lines.filter(({ line, tops }) => {
      const whole = /^repeat [^:]*$/.test(line) ? `${line}:` : line;
      const under = whole.endsWith(":") ? [["opacity 50%"], ["rect 9 9"]] : [[]];
      return !tops.some((top) => under.some((block) => [...files(top, whole, block)].some(compiles)));
    });
    expect(wrong).toEqual([]);
  });
});

describe("what it says", () => {
  const language = read("language.md");

  test("the reference has every property, with what it takes", () => {
    for (const { name } of PROPERTIES) expect(language, name).toMatch(new RegExp(`^\\| \`${name}\` \\|`, "m"));
  });

  test("the reference has every easing, and no others", () => {
    const table = language.slice(language.indexOf("## Easings"));
    const named = [...table.slice(0, table.indexOf("\n## ", 5)).matchAll(/^\| `([\w.]+)` \|/gm)].map(([, name]) => name!);
    expect(named.sort()).toEqual(Object.keys(EASINGS).sort());
  });

  test("the reference has every ready-made move, with what stands behind its name and how long it takes", () => {
    const table = language.slice(language.indexOf("## Coming and going"), language.indexOf("## From scene to scene"));
    const rows = [...table.matchAll(/^\| (`[a-z].*?`) \| .* \| `(\d+)f` \|$/gm)].flatMap(([, names, frames]) =>
      [...names!.matchAll(/`(\w+)( \[?[A-Z]+\]?)?`/g)].map(([, name, takes]) => [name!, takes === undefined ? null : takes.replace(/\W/g, "").toLowerCase(), Number(frames)] as const));
    expect(rows.map(([name]) => name).sort()).toEqual([...MOVE_NAMES].sort());
    for (const [name, takes, frames] of rows) expect([takes, frames], name).toEqual([MOVES[name as keyof typeof MOVES].takes, Math.round(MOVES[name as keyof typeof MOVES].seconds * 60)]);
  });

  test("the reference has every transition, with what stands behind its name, how long it takes and how it goes", () => {
    const table = language.slice(language.indexOf("## From scene to scene"), language.indexOf("## Parts and copies"));
    const rows = [...table.matchAll(/^\| `(\w+)(?: (.+?))?` \| .* \| `(\d+)f` \| `(\w+)` \|$/gm)].map(([, name, takes, frames, ease]) => ({ name: name!, takes, frames: Number(frames), ease }));
    expect(rows.map(({ name }) => name)).toEqual([...TRANSITION_NAMES]);
    const TAKES = { color: "COLOR", colors: "COLOR, …", angle: "[ANGLE]", length: "[R]" };
    for (const { name, takes, frames, ease } of rows) {
      const spec = TRANSITIONS[name as keyof typeof TRANSITIONS];
      expect({ takes, frames, ease }, name).toEqual({ takes: spec.takes === null ? undefined : TAKES[spec.takes], frames: Math.round(spec.seconds * 60), ease: spec.ease });
    }
  });

  test("the reference has everything that can be expected, as it is written and with the warning that comes of it", () => {
    const table = language.slice(language.indexOf("## Expectations"), language.indexOf("## Limits"));
    const rows = [...table.matchAll(/^\| `expect (.+?)` \| .+ \| `(W\d+)` \|$/gm)].map(([, line, code]) => ({ line: line!, code: code! }));
    expect(rows.map(({ line }) => line.split(" ")[0])).toEqual([...EXPECTATIONS]);
    // All of them at once, so that none is read otherwise than the others and all of them compile.
    const compiled = compile({ file: "t.vs", text: `project "t" 100x100 @10\n${rows.map(({ line }) => `expect ${line}\n`).join("")}scene a for 1s:\n  bg white\n`, sources: {}, fonts });
    expect(compiled.diagnostics).toEqual([]);
    for (const { line, code } of rows) expect(explainCode(code), line).toContain(`"expect ${line.replace(/[\d.]+%?s?$/, "").trim()}`);
  });

  test("the reference has every bundled font", () => {
    for (const font of BUNDLED_FONTS) expect(language).toContain(font);
  });

  test("every diagnostic code it mentions is a real one", () => {
    const real = new Set([...ALL_CODES]);
    for (const page of pages) for (const [code] of read(page).matchAll(/\b[EW]\d{3}\b/g)) expect(real, `${code} in ${page}`).toContain(code);
  });

  test("it names every tool there is, and none that is not, and may use them all", () => {
    const named = new Set([...skill.matchAll(/\bvs_[a-z]+/g)].map(([name]) => name));
    expect([...named].sort()).toEqual(TOOLS.map(({ name }) => name).sort());
    // Claude Code calls them by the plugin's name and the server's.
    const [server] = Object.keys((JSON.parse(readFileSync(join(plugin, ".mcp.json"), "utf8")) as { mcpServers: object }).mcpServers);
    expect(skill).toMatch(new RegExp(`^allowed-tools: .*\\bmcp__plugin_videoscript_${server}__\\*`, "m"));
  });

  test("it names every command there is, and none that is not", async () => {
    const usage: string[] = [];
    await main(["--help"], (line) => usage.push(line));
    const real = new Set(usage.flatMap((line) => [...line.matchAll(/^\s+vs (\w+) /g)].map(([, name]) => name!)));
    const named = new Set([...skill.matchAll(/`vs ([a-z]+)/g)].map(([, name]) => name!));
    expect([...named].sort()).toEqual([...real].sort());
  });
});

describe("how it is put together", () => {
  const [, front = "", body = ""] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(skill) ?? [];

  test("the front matter has a name and says when to use it, in the room there is", () => {
    expect(front).toMatch(/^name: videoscript$/m);
    const description = /^description: (.+)$/m.exec(front)?.[1] ?? "";
    expect(description).toMatch(/^Use when /);
    expect(description.length).toBeLessThanOrEqual(1024);
  });

  test("it is short enough to be read every time", () => {
    expect(skill.split("\n").length).toBeLessThan(400);
  });

  test("the plugin's paths are only in SKILL.md: nowhere else are they filled in", () => {
    expect(body).toContain('node "${CLAUDE_PLUGIN_ROOT}/dist/vs.mjs"');
    expect(body).toContain('--data "${CLAUDE_PLUGIN_DATA}"');
    for (const page of pages) if (page !== "SKILL.md") expect(read(page), page).not.toContain("CLAUDE_");
  });

  test("every file it points at is there", () => {
    for (const page of pages) {
      for (const [, target] of read(page).matchAll(/\]\((?!https?:|#)([^)#\s]+)/g)) expect(existsSync(join(folder, dirname(page), target!)), `${target} in ${page}`).toBe(true);
    }
    for (const [, target] of skill.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+)/g)) expect(existsSync(join(plugin, target!)), target).toBe(true);
  });

  test("no symbols in place of words or icons", () => {
    for (const page of pages) expect(read(page), page).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
