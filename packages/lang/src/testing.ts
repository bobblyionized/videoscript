/**
 * Short ways for a test to compile a script. For the tests of this repository:
 * the package's index does not export them.
 */
import { compile, type CompileInput } from "./compile/compile.js";
import { formatDiagnostic } from "./diagnostics.js";
import { BUNDLED_FONTS } from "./timeline/fonts.js";
import type { Timeline } from "./timeline/ir.js";

/** What `compile` is given for a text when a test says no more: no file is found, and the fonts are the bundled ones. */
const input = (text: string, over: Partial<CompileInput>): CompileInput => ({ file: "t.vs", text, sources: {}, fonts: [...BUNDLED_FONTS], ...over });

/** The timeline of a script. Warnings are let through; an error throws, with every diagnostic on a line of its own, as `vs check` prints it. */
export function compileOk(text: string, over: Partial<CompileInput> = {}): Timeline {
  const { timeline, diagnostics } = compile(input(text, over));
  if (timeline === null) throw new Error(diagnostics.map(formatDiagnostic).join("\n"));
  return timeline;
}

/** The diagnostics of a script, warnings too, in source order, each as its code and where it starts: `E110 3:12`. */
export function codesOf(text: string, over: Partial<CompileInput> = {}): string[] {
  return compile(input(text, over)).diagnostics.map((d) => `${d.code} ${d.line}:${d.col}`);
}
