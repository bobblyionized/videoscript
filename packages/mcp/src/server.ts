/**
 * The program that Claude Code starts beside a conversation: the tools, spoken
 * for over its standard input and output.
 *
 *   node mcp.mjs [--data DIR]
 *
 * It starts with every conversation that has the plugin, whether that makes a
 * video or not. So it has nothing with it but the list of its tools, and loads
 * what does the work when the first of them is called.
 *
 * It ends when its client does. Its browser goes with it: that is told to
 * close, and one that is not told so in time ends by itself, since what it is
 * driven through is gone.
 */
import { Console } from "node:console";
import { parseArgs } from "node:util";
import { MCP_VERSION } from "./index.js";
import { speak } from "./protocol.js";
import { INSTRUCTIONS, TOOLS } from "./tools.js";
import type { Work } from "./work.js";

/** How long the end may take. What is not done by then is not waited for. */
const PATIENCE_MS = 10_000;

// Standard output is for the protocol alone. Whatever else wants to say something says it where logs go.
globalThis.console = new Console(process.stderr, process.stderr);
// A fault in one call is no reason to leave a conversation without its tools.
process.on("uncaughtException", (error) => console.error(error));
process.on("unhandledRejection", (error) => console.error(error));
// As good as the client leaving.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.once(signal, () => process.stdin.destroy());

const { data } = parseArgs({ options: { data: { type: "string" } }, strict: false }).values;
let work: Promise<Work> | null = null;

/** What does the work, loaded once. */
const working = (): Promise<Work> =>
  (work ??= import("./work.js").then(({ Work, prepareProgram }) => {
    prepareProgram();
    return new Work({
      data: typeof data === "string" ? data : undefined,
      // What the conversation is about. The folder that the program is started in need not be it.
      home: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
    });
  }));

await speak({
  input: process.stdin,
  output: process.stdout,
  name: "videoscript",
  version: MCP_VERSION,
  instructions: INSTRUCTIONS,
  tools: TOOLS,
  run: async (name, args, call) => (await working()).run(name, args, call),
  problem: (error) => console.error(error),
});
const late = setTimeout(() => process.exit(0), PATIENCE_MS);
late.unref();
await (work as Promise<Work> | null)?.then((it) => it.close()).catch((error: unknown) => console.error(error));
process.exit(0);
