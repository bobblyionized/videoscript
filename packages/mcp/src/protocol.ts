/**
 * The Model Context Protocol, as far as a server of tools needs it: JSON-RPC
 * messages, one to a line, read from one stream and written to another.
 *
 * It is written out here because it is this short. The official SDK would add
 * 600 KB to the plugin and more than half as much again to the time the server
 * takes to start, which every session of Claude's pays whether it makes a
 * video or not. `tests/mcp.test.ts` has the SDK's own client talk to this.
 *
 * What a client may count on:
 *
 * - Calls run side by side, and each is answered when it is done.
 * - A call that is cancelled has its signal aborted, and gets no answer.
 * - A tool that throws is an answer with `isError`, which the model reads. Only
 *   a message this server can make nothing of is an error of the protocol.
 * - When the client goes away (either stream ends), every call is aborted, and
 *   `speak` resolves as soon as the last one has cleared away after itself.
 */
import type { Readable, Writable } from "node:stream";

export interface Answer {
  content: ({ type: "text"; text: string } | { type: "image"; data: string; mimeType: string })[];
  isError?: boolean;
}

export interface Tool {
  name: string;
  description: string;
  /** JSON Schema, of an object. */
  inputSchema: { type: "object"; properties: Record<string, object>; required?: string[] };
  /** `readOnlyHint`: the tool changes nothing, so a client may run it beside others and without asking. */
  annotations?: { title?: string; readOnlyHint?: boolean };
}

/** What a tool is given beside its arguments. */
export interface Call {
  /** Aborted when nobody waits for the answer any more. */
  signal: AbortSignal;
  /** Says how far the call is. Told only to a client that asked, and only when it is further than before. */
  progress(done: number, of: number, message: string): void;
}

export interface SpeakOptions {
  input: Readable;
  output: Writable;
  name: string;
  version: string;
  /** What the model is told of the server before it has looked at a tool. */
  instructions: string;
  tools: readonly Tool[];
  /** Runs one of `tools`. The arguments are an object, and nothing else is known of them. */
  run(name: string, args: Record<string, unknown>, call: Call): Promise<Answer>;
  /** Told of what a tool has thrown, for a log. */
  problem?(error: unknown): void;
}

/** The versions this can speak, the newest first. What sets them apart is of no concern to a server that only has tools. */
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const NOT_JSON = -32700;
const NO_REQUEST = -32600;
const NO_METHOD = -32601;
const BAD_PARAMS = -32602;

type Fields = Record<string, unknown>;
const fieldsOf = (value: unknown): Fields => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Fields) : {});

/** Serves one client, and resolves when it has gone and nothing runs any more. */
export function speak({ input, output, name, version, instructions, tools, run, problem }: SpeakOptions): Promise<void> {
  /** The calls under way, by the id the client gave them. */
  const stops = new Map<unknown, AbortController>();
  const running = new Set<Promise<void>>();
  let gone = false;

  const send = (message: Fields): void => {
    if (!gone) output.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  };
  const refuse = (id: unknown, code: number, message: string): void => send({ id, error: { code, message } });

  const call = async (id: unknown, tool: Tool, params: Fields): Promise<void> => {
    const stop = new AbortController();
    stops.set(id, stop);
    const { progressToken } = fieldsOf(params._meta);
    let furthest = -Infinity;
    const progress = (done: number, of: number, message: string): void => {
      if (progressToken === undefined || stops.get(id) !== stop || stop.signal.aborted || !(done > furthest)) return;
      furthest = done;
      send({ method: "notifications/progress", params: { progressToken, progress: done, total: of, message } });
    };
    let answer: Answer;
    try {
      answer = await run(tool.name, fieldsOf(params.arguments), { signal: stop.signal, progress });
    } catch (error) {
      if (!stop.signal.aborted) problem?.(error);
      answer = { content: [{ type: "text", text: `${tool.name} failed: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
    }
    if (stops.get(id) === stop) stops.delete(id);
    if (!stop.signal.aborted) send({ id, result: answer });
  };

  const take = (message: unknown): void => {
    const { id, method, params } = fieldsOf(message);
    // An answer, then, and this server asks nothing.
    if (typeof method !== "string") return;
    const given = fieldsOf(params);
    if (id === undefined || id === null) {
      if (method === "notifications/cancelled") stops.get(given.requestId)?.abort(new Error("the call was cancelled"));
      return;
    }
    if (method === "initialize") {
      const wanted = String(given.protocolVersion);
      const protocolVersion = VERSIONS.includes(wanted) ? wanted : VERSIONS[0]!;
      return send({ id, result: { protocolVersion, capabilities: { tools: {} }, serverInfo: { name, version }, instructions } });
    }
    if (method === "ping") return send({ id, result: {} });
    if (method === "tools/list") return send({ id, result: { tools } });
    if (method !== "tools/call") return refuse(id, NO_METHOD, `there is no method "${method}"`);
    const tool = tools.find((each) => each.name === given.name);
    if (tool === undefined) return refuse(id, BAD_PARAMS, `there is no tool "${String(given.name)}"`);
    const under = call(id, tool, given);
    running.add(under);
    void under.then(() => running.delete(under));
  };

  const read = (line: string): void => {
    if (line.trim() === "") return;
    let said: unknown;
    try {
      said = JSON.parse(line);
    } catch {
      return refuse(null, NOT_JSON, "that is not JSON");
    }
    // One version of the protocol has several messages in one line.
    const messages = Array.isArray(said) ? said : [said];
    if (messages.length === 0) return refuse(null, NO_REQUEST, "there is nothing in that");
    for (const message of messages) take(message);
  };

  let rest = "";
  input.setEncoding("utf8");
  input.on("data", (chunk: string) => {
    // Only where a line really ends: a text may hold characters that other readers take for the end of one.
    const [first, ...more] = chunk.split("\n");
    rest += first!;
    for (const next of more) {
      read(rest);
      rest = next;
    }
  });

  return new Promise((resolve) => {
    const end = (): void => {
      if (gone) return;
      gone = true;
      for (const stop of stops.values()) stop.abort(new Error("the client is gone"));
      void Promise.all(running).then(() => resolve());
    };
    for (const stream of [input, output]) {
      stream.on("error", end);
      stream.on("close", end);
    }
    input.on("end", end);
  });
}
