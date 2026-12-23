#!/usr/bin/env node
// Builds plugin/dist: the `vs` command, the server that Claude Code starts for
// the plugin's tools, the parts these two share, the editor's pages, the fonts
// and the example the skill points at. It is committed, so that installing the
// plugin needs no build.
//
//   node scripts/bundle-plugin.mjs [--check] [--no-build] [--out <dir>]
//
//   --check     build nothing: exit 1 when plugin/dist was made from other sources than the ones here
//   --no-build  take the packages as they were last built
//   --out       another folder than plugin/dist; it is emptied first, so it has to be new, empty, or filled by this script
//
// It can be stopped at any moment and run again: the folder is marked as this
// script's before anything goes into it, and until it is emptied.

import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const at = (...parts) => join(ROOT, ...parts);

/**
 * What says from which sources a bundle was made. It also marks a folder as
 * this script's own, to be emptied: by what it says, since another program may
 * well have a `bundle.json` too. One that names no sources is of a bundle that
 * is being made, or was stopped.
 */
const MANIFEST = "bundle.json";
const MADE_BY = "scripts/bundle-plugin.mjs of Videoscript";

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { check: false, build: true, out: at("plugin", "dist") };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--check") args.check = true;
    else if (argv[i] === "--no-build") args.build = false;
    else if (argv[i] === "--out") args.out = resolve(argv[++i] ?? fail('"--out" needs a folder'));
    else fail(`unknown argument: ${argv[i]}`);
  }
  return args;
}

/** Every file below a folder, with forward slashes, sorted. */
function filesIn(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort();
}

const TEXT = new Set([".vs", ".ts", ".js", ".mjs", ".json", ".html", ".css", ".md", ".txt"]);

/**
 * One hash of everything the bundle is made from: the packages' sources
 * without their tests, the pages, the fonts, the versions of what is packed
 * with them, and this script. Line ends do not count, since Git changes them
 * from one machine to the next.
 */
function sourcesHash() {
  const hash = createHash("sha256");
  const add = (path) => {
    const bytes = readFileSync(at(path));
    hash.update(`${path}\0`).update(TEXT.has(extname(path)) ? bytes.toString("utf8").replaceAll("\r\n", "\n") : bytes).update("\0");
  };
  for (const name of ["lang", "engine", "media", "mcp", "editor"]) {
    for (const file of filesIn(at("packages", name, "src"))) if (!file.endsWith(".test.ts")) add(`packages/${name}/src/${file}`);
  }
  for (const page of readdirSync(at("packages", "editor")).filter((name) => /\.(html|config\.ts)$/.test(name)).sort()) add(`packages/editor/${page}`);
  for (const folder of ["packages/engine/assets/fonts", "packages/editor/assets/fonts"]) for (const file of filesIn(at(folder))) add(`${folder}/${file}`);
  for (const name of ["mediabunny", ...IN_PROGRAMS.keys()]) hash.update(`${name}@${packageOf(name).version}\0`);
  for (const file of filesIn(at("scripts", "licences"))) add(`scripts/licences/${file}`);
  for (const file of scriptsOf(EXAMPLES)) add(`examples/${file}`);
  add("scripts/bundle-plugin.mjs");
  return hash.digest("hex");
}

/** The pieces the skill points at as something to learn from, one of each family, and the scripts of each: the piece and what it includes. */
const EXAMPLES = ["cards", "type", "scramble", "pop"];
const scriptsOf = (pieces) => pieces.flatMap((name) => readdirSync(at("examples", name)).filter((file) => file.endsWith(".vs")).sort().map((file) => `${name}/${file}`));

/**
 * The packages from npm whose code ends up in the programs, and the name of the
 * licence of each. Its words are in the package's own LICENSE, or in
 * `scripts/licences` for one that brings none. (The pages have Mediabunny.)
 */
const IN_PROGRAMS = new Map([
  ["ws", "MIT licence"], ["fontkit", "MIT licence"], ["restructure", "MIT licence"], ["unicode-properties", "MIT licence"],
  ["unicode-trie", "MIT licence"], ["dfa", "MIT licence"], ["clipper-lib", "Boost Software License 1.0"],
]);

const packageOf = (name) => JSON.parse(readFileSync(at("node_modules", name, "package.json"), "utf8"));

function run(command) {
  // npm is a .cmd shim on Windows, so it has to go through the shell. The command is one of this script's own.
  const { status, error } = spawnSync(command, { cwd: ROOT, stdio: "inherit", shell: true, windowsHide: true });
  if (error || status !== 0) fail(`"${command}" failed`);
}

/** The manifest in a folder, or null when there is none that this script has written. */
function manifestIn(out) {
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(join(out, MANIFEST), "utf8"));
  } catch {
    return null;
  }
  if (typeof manifest !== "object" || manifest === null) return null;
  // The first bundles had these two and no name.
  const first = Object.keys(manifest).sort().join() === "sources,version" && /^[0-9a-f]{64}$/.test(manifest.sources);
  return manifest.madeBy === MADE_BY || first ? manifest : null;
}

const mark = (out, more) => writeFileSync(join(out, MANIFEST), `${JSON.stringify({ madeBy: MADE_BY, ...more }, null, 2)}\n`);

/** Empties the folder the bundle goes into, if it may be, and marks it. The mark is there before the emptying starts, and stays. */
function clear(out) {
  mkdirSync(out, { recursive: true });
  if (readdirSync(out).length > 0 && manifestIn(out) === null) fail(`${out} has something in it that this script did not make: nothing was changed`);
  mark(out, {});
  for (const name of readdirSync(out)) if (name !== MANIFEST) rmSync(join(out, name), { recursive: true });
}

/** `unicode-properties` reads its table from a file beside its own when it runs in Node. The one it has for browsers is a module, which can be packed. */
const tablesInside = {
  name: "tables-inside",
  setup: (build) => build.onResolve({ filter: /^#binary-trie$/ }, () => ({ path: at("node_modules", "unicode-properties", "binaryTrie.browser.js") })),
};

/** What is packed, by the name of the file it is started by. The command only runs itself when that is `vs` or `cli`, so nothing may import it. */
const PROGRAMS = { vs: "packages/media/dist/cli.js", mcp: "packages/mcp/dist/server.js" };

async function bundlePrograms(out) {
  const { metafile } = await build({
    entryPoints: Object.fromEntries(Object.entries(PROGRAMS).map(([name, path]) => [name, at(path)])),
    outdir: out,
    outExtension: { ".js": ".mjs" },
    // What both need is there once, and what the server needs only when it is asked for something is not read before.
    // The parts lie beside the programs: the code in them looks for the editor and the fonts beside its own file.
    splitting: true,
    chunkNames: "[name]-[hash]",
    absWorkingDir: ROOT,
    bundle: true,
    platform: "node",
    target: "node22",
    format: "esm",
    // `ws` is a CommonJS package that asks for Node's own modules by `require`, which an ES module does not have.
    banner: { js: 'import { createRequire as createRequireOfBundle } from "node:module";\nconst require = createRequireOfBundle(import.meta.url);' },
    // The driver of the browser is loaded from the data directory, by path, when it is needed.
    external: ["playwright-core"],
    // `ws` looks for two add-ons that are not here. Without this it would look in every folder above the bundle.
    define: { "process.env.WS_NO_BUFFER_UTIL": '"1"', "process.env.WS_NO_UTF_8_VALIDATE": '"1"' },
    plugins: [tablesInside],
    legalComments: "none",
    logLevel: "warning",
    metafile: true,
  });
  // The bundle is public. What is not ours goes into it only with its licence.
  const packed = Object.values(metafile.outputs).flatMap(({ inputs }) => Object.keys(inputs)).map((path) => /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)?.[1]);
  const unknown = [...new Set(packed)].filter((name) => name !== undefined && !IN_PROGRAMS.has(name));
  if (unknown.length > 0) fail(`${unknown.join(", ")} would be packed without a licence: add it to IN_PROGRAMS in scripts/bundle-plugin.mjs`);
}

/** The words the licences ask to go along with what is packed. */
function notices() {
  const { version: mediabunny } = packageOf("mediabunny");
  const licence = (name) => {
    const own = at("node_modules", name, "LICENSE");
    return readFileSync(existsSync(own) ? own : at("scripts", "licences", `${name}.txt`), "utf8").replaceAll("\r\n", "\n").trim();
  };
  const inPrograms = [...IN_PROGRAMS].map(([name, under]) => `## ${name} ${packageOf(name).version}

In the \`.mjs\` files. Under the ${under}:

${licence(name).split("\n").map((line) => (line === "" ? ">" : `> ${line}`)).join("\n")}
`);
  return `# What is packed with Videoscript

Videoscript itself is under the MIT licence. These parts of the bundle are the work of others.

## Mediabunny ${mediabunny}

In \`editor/assets/\`. Under the Mozilla Public License 2.0, unmodified. Its source code is at
<https://github.com/Vanilagy/mediabunny> and in the npm package \`mediabunny@${mediabunny}\`; the licence is at
<https://mozilla.org/MPL/2.0/>.

${inPrograms.join("\n")}
## Fonts

Inter, Anton, Instrument Serif and JetBrains Mono in \`fonts/\`, and Instrument Sans and JetBrains Mono in
\`editor/assets/\`, are under the SIL Open Font License 1.1. The licence of each is beside it, in a file named after the
family.

## Not packed, installed by the setup script

FFmpeg and ffprobe (through the npm packages \`ffmpeg-static\` and \`ffprobe-static\`) and \`playwright-core\` are downloaded
into the plugin's data directory, under their own licences, when the setup script is run. The FFmpeg build is under the
GPL.
`;
}

/** Fails when a file of the bundle names a folder of the machine it was made on. */
function lookForPaths(out) {
  const spelt = (path) => {
    const plain = path.replace(/[\\/]+$/, "");
    return [plain, plain.replaceAll("\\", "/"), plain.replaceAll("\\", "\\\\")];
  };
  const names = [...new Set([...spelt(ROOT), ...spelt(homedir())])].map((name) => name.toLowerCase());
  for (const file of filesIn(out)) {
    if (!TEXT.has(extname(file))) continue;
    const text = readFileSync(join(out, file), "utf8").toLowerCase();
    const found = names.find((name) => text.includes(name));
    if (found !== undefined) fail(`${file} names a folder of this machine, and the bundle is public`);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const sources = sourcesHash();
  if (args.check) {
    const made = manifestIn(args.out)?.sources ?? null;
    if (made === sources) return console.log("the bundle is of these sources");
    fail(made === null ? 'there is no bundle: run "npm run bundle"' : 'the bundle is of other sources: run "npm run bundle"');
  }
  if (args.build) run("npm run build");
  for (const needed of [...Object.values(PROGRAMS), "packages/editor/dist/index.html"]) if (!existsSync(at(needed))) fail(`${needed} is missing: build the packages first`);

  clear(args.out);
  await bundlePrograms(args.out);
  cpSync(at("packages", "editor", "dist"), join(args.out, "editor"), { recursive: true });
  cpSync(at("packages", "engine", "assets", "fonts"), join(args.out, "fonts"), { recursive: true });
  // Vite packs the fonts of the interface with the pages, and leaves their licences behind.
  for (const file of filesIn(at("packages", "editor", "assets", "fonts"))) {
    if (file.endsWith("-OFL.txt")) cpSync(at("packages", "editor", "assets", "fonts", file), join(args.out, "editor", "assets", file));
  }
  for (const file of scriptsOf(EXAMPLES)) cpSync(at("examples", ...file.split("/")), join(args.out, "examples", ...file.split("/")));
  writeFileSync(join(args.out, "THIRD-PARTY.md"), notices());
  lookForPaths(args.out);
  // Last: from here on it is a whole bundle.
  const { version } = JSON.parse(readFileSync(at("plugin", ".claude-plugin", "plugin.json"), "utf8"));
  mark(args.out, { version, sources });

  const files = filesIn(args.out);
  const bytes = files.reduce((sum, file) => sum + readFileSync(join(args.out, file)).length, 0);
  console.log(`${files.length} files, ${(bytes / 1e6).toFixed(1)} MB in ${relative(process.cwd(), args.out) || "."}`);
}

await main();
