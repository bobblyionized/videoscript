// The examples are what a reader copies from, so each of them compiles with nothing to say about it, in the form that
// `vs fmt` gives it, with the fonts that come with the engine.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { compile, format, formatDiagnostic, type SourceMeta } from "@videoscript/lang";
import { loadProject } from "@videoscript/lang/node";
import { bundledFonts } from "../packages/lang/src/node/fonts.js";
import { describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../", import.meta.url));
const examples = join(root, "examples");
const fonts = bundledFonts(join(root, "packages", "engine", "assets", "fonts"));
const read = (path: string): string => readFileSync(path, "utf8").replaceAll("\r\n", "\n");

/** Local media is not in the repository: a file that a script names is taken to be there, as what its ending says it is. */
const probe = async (path: string): Promise<SourceMeta> => {
  const image = /\.(png|jpe?g|webp)$/i.test(path);
  return { id: "0".repeat(16), path, kind: image ? "image" : "audio", duration: image ? 0 : 30, width: image ? 1200 : 0, height: image ? 1200 : 0 };
};
const load = (path: string) => loadProject(path, { readFile: async (file) => read(file), probe, fonts: async () => ({ book: fonts, problems: {} }) });

const folders = readdirSync(examples, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name).sort();

describe.each(folders)("examples/%s", (folder) => {
  const scripts = readdirSync(join(examples, folder)).filter((name) => name.endsWith(".vs")).sort();
  const readme = read(join(examples, folder, "README.md"));
  /** The one that is a piece; the others are what it includes. */
  const pieces = scripts.filter((name) => /^project /m.test(read(join(examples, folder, name))));

  test("is one piece, and every other script in it is a part of that", async () => {
    expect(pieces).toHaveLength(1);
    const { includes = {} } = await load(join(examples, folder, pieces[0]!));
    expect([...Object.keys(includes), pieces[0]].sort()).toEqual(scripts);
  });

  test("compiles, and there is nothing to say about it", async () => {
    const { timeline, diagnostics } = compile(await load(join(examples, folder, pieces[0]!)));
    expect(diagnostics.map(formatDiagnostic)).toEqual([]);
    expect(timeline?.duration).toBeGreaterThan(0);
  });

  test("is in canonical form", () => {
    for (const name of scripts) expect(format(read(join(examples, folder, name)), name), name).toBe(read(join(examples, folder, name)));
  });

  test("says how it is made, and what it points at is there", () => {
    const named = [...readme.matchAll(/examples\/[\w./-]+\.vs/g)].map(([path]) => path);
    expect(named).toContain(`examples/${folder}/${pieces[0]}`);
    for (const path of named) expect(existsSync(join(root, path)), path).toBe(true);
    for (const [, target] of readme.matchAll(/\]\((?!https?:|#)([^)#\s]+)/g)) expect(existsSync(join(examples, folder, target!)), `${target} in ${relative(root, join(examples, folder))}`).toBe(true);
    for (const name of scripts.filter((script) => !pieces.includes(script))) expect(readme, basename(name)).toContain(name);
  });
});
