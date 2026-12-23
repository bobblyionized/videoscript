import { createRequire as createRequireOfBundle } from "node:module";
const require = createRequireOfBundle(import.meta.url);
import {
  INSTRUCTIONS,
  TOOLS
} from "./chunk-RUUU775K.mjs";
import "./chunk-K43TCBV3.mjs";

// packages/mcp/dist/server.js
import { Console } from "node:console";
import { parseArgs } from "node:util";

// packages/mcp/dist/index.js
var MCP_VERSION = "0.0.1";

// packages/mcp/dist/protocol.js
var VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
var NOT_JSON = -32700;
var NO_REQUEST = -32600;
var NO_METHOD = -32601;
var BAD_PARAMS = -32602;
var fieldsOf = (value) => typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
function speak({ input, output, name, version, instructions, tools, run, problem }) {
  const stops = /* @__PURE__ */ new Map();
  const running = /* @__PURE__ */ new Set();
  let gone = false;
  const send = (message) => {
    if (!gone)
      output.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}
`);
  };
  const refuse = (id, code, message) => send({ id, error: { code, message } });
  const call = async (id, tool, params) => {
    const stop = new AbortController();
    stops.set(id, stop);
    const { progressToken } = fieldsOf(params._meta);
    let furthest = -Infinity;
    const progress = (done, of, message) => {
      if (progressToken === void 0 || stops.get(id) !== stop || stop.signal.aborted || !(done > furthest))
        return;
      furthest = done;
      send({ method: "notifications/progress", params: { progressToken, progress: done, total: of, message } });
    };
    let answer;
    try {
      answer = await run(tool.name, fieldsOf(params.arguments), { signal: stop.signal, progress });
    } catch (error) {
      if (!stop.signal.aborted)
        problem?.(error);
      answer = { content: [{ type: "text", text: `${tool.name} failed: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
    }
    if (stops.get(id) === stop)
      stops.delete(id);
    if (!stop.signal.aborted)
      send({ id, result: answer });
  };
  const take = (message) => {
    const { id, method, params } = fieldsOf(message);
    if (typeof method !== "string")
      return;
    const given = fieldsOf(params);
    if (id === void 0 || id === null) {
      if (method === "notifications/cancelled")
        stops.get(given.requestId)?.abort(new Error("the call was cancelled"));
      return;
    }
    if (method === "initialize") {
      const wanted = String(given.protocolVersion);
      const protocolVersion = VERSIONS.includes(wanted) ? wanted : VERSIONS[0];
      return send({ id, result: { protocolVersion, capabilities: { tools: {} }, serverInfo: { name, version }, instructions } });
    }
    if (method === "ping")
      return send({ id, result: {} });
    if (method === "tools/list")
      return send({ id, result: { tools } });
    if (method !== "tools/call")
      return refuse(id, NO_METHOD, `there is no method "${method}"`);
    const tool = tools.find((each) => each.name === given.name);
    if (tool === void 0)
      return refuse(id, BAD_PARAMS, `there is no tool "${String(given.name)}"`);
    const under = call(id, tool, given);
    running.add(under);
    void under.then(() => running.delete(under));
  };
  const read = (line) => {
    if (line.trim() === "")
      return;
    let said;
    try {
      said = JSON.parse(line);
    } catch {
      return refuse(null, NOT_JSON, "that is not JSON");
    }
    const messages = Array.isArray(said) ? said : [said];
    if (messages.length === 0)
      return refuse(null, NO_REQUEST, "there is nothing in that");
    for (const message of messages)
      take(message);
  };
  let rest = "";
  input.setEncoding("utf8");
  input.on("data", (chunk) => {
    const [first, ...more] = chunk.split("\n");
    rest += first;
    for (const next of more) {
      read(rest);
      rest = next;
    }
  });
  return new Promise((resolve) => {
    const end = () => {
      if (gone)
        return;
      gone = true;
      for (const stop of stops.values())
        stop.abort(new Error("the client is gone"));
      void Promise.all(running).then(() => resolve());
    };
    for (const stream of [input, output]) {
      stream.on("error", end);
      stream.on("close", end);
    }
    input.on("end", end);
  });
}

// packages/mcp/dist/server.js
var PATIENCE_MS = 1e4;
globalThis.console = new Console(process.stderr, process.stderr);
process.on("uncaughtException", (error) => console.error(error));
process.on("unhandledRejection", (error) => console.error(error));
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.once(signal, () => process.stdin.destroy());
var { data } = parseArgs({ options: { data: { type: "string" } }, strict: false }).values;
var work = null;
var working = () => work ??= import("./work-2DUPVGRB.mjs").then(({ Work, prepareProgram }) => {
  prepareProgram();
  return new Work({
    data: typeof data === "string" ? data : void 0,
    // What the conversation is about. The folder that the program is started in need not be it.
    home: process.env.CLAUDE_PROJECT_DIR || process.cwd()
  });
});
await speak({
  input: process.stdin,
  output: process.stdout,
  name: "videoscript",
  version: MCP_VERSION,
  instructions: INSTRUCTIONS,
  tools: TOOLS,
  run: async (name, args, call) => (await working()).run(name, args, call),
  problem: (error) => console.error(error)
});
var late = setTimeout(() => process.exit(0), PATIENCE_MS);
late.unref();
await work?.then((it) => it.close()).catch((error) => console.error(error));
process.exit(0);
