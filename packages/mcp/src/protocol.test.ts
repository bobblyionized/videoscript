import { PassThrough } from "node:stream";
import { setImmediate as soon } from "node:timers/promises";
import { describe, expect, test } from "vitest";
import { speak, type Answer, type Call, type SpeakOptions } from "./protocol.js";

// What a client that has never heard of us sees on the wire. That the client of the official SDK gets along with it is
// tested on the packed server, in tests/mcp.test.ts.

interface Message {
  jsonrpc: string;
  id?: unknown;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
}

const said = (text: string): Answer => ({ content: [{ type: "text", text }] });

/** A server on two streams. `got` is every message it has written; `next` waits for the next one. */
function connect(run: SpeakOptions["run"] = async () => said("done")) {
  const input = new PassThrough();
  const output = new PassThrough();
  const got: Message[] = [];
  const waiting: ((message: Message) => void)[] = [];
  let unread = 0;
  let rest = "";
  output.setEncoding("utf8");
  output.on("data", (chunk: string) => {
    const lines = (rest + chunk).split("\n");
    rest = lines.pop()!;
    for (const line of lines) {
      const message = JSON.parse(line) as Message;
      got.push(message);
      waiting.shift()?.(message);
    }
  });
  const problems: string[] = [];
  const over = speak({
    input, output, name: "videoscript", version: "1.2.3", instructions: "Read this first.",
    tools: [{ name: "vs_one", description: "One thing.", inputSchema: { type: "object", properties: {} } }],
    run, problem: (error) => problems.push(String(error)),
  });
  const write = (message: unknown): void => void input.write(`${typeof message === "string" ? message : JSON.stringify(message)}\n`);
  const next = (): Promise<Message> => {
    const index = unread++;
    return got.length > index ? Promise.resolve(got[index]!) : new Promise((resolve) => waiting.push(resolve));
  };
  const ask = (id: unknown, method: string, params?: unknown): Promise<Message> => {
    write({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) });
    return next();
  };
  return { input, output, got, problems, over, write, next, ask };
}

describe("speak", () => {
  test("introduces itself in the version the client speaks, or in its own newest", async () => {
    const { ask, write, got } = connect();
    const hello = (version: string) => ask(1, "initialize", { protocolVersion: version, capabilities: {}, clientInfo: { name: "t", version: "0" } });
    expect(await hello("2025-06-18")).toEqual({
      jsonrpc: "2.0", id: 1,
      result: { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "videoscript", version: "1.2.3" }, instructions: "Read this first." },
    });
    expect((await hello("2024-11-05")).result!.protocolVersion).toBe("2024-11-05");
    expect((await hello("2099-01-01")).result!.protocolVersion).toBe("2025-11-25");
    // What needs no answer gets none.
    write({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect(await ask("a", "ping")).toEqual({ jsonrpc: "2.0", id: "a", result: {} });
    expect(got).toHaveLength(4);
  });

  test("lists its tools and runs them, with what they are given", async () => {
    const calls: [string, unknown][] = [];
    const { ask } = connect(async (name, args) => {
      calls.push([name, args]);
      return { content: [{ type: "text", text: "two" }, { type: "image", data: "QUJD", mimeType: "image/png" }], isError: true };
    });
    expect((await ask(1, "tools/list")).result).toEqual({ tools: [{ name: "vs_one", description: "One thing.", inputSchema: { type: "object", properties: {} } }] });
    expect((await ask(2, "tools/call", { name: "vs_one", arguments: { file: "a.vs" } })).result).toEqual({ content: [{ type: "text", text: "two" }, { type: "image", data: "QUJD", mimeType: "image/png" }], isError: true });
    await ask(3, "tools/call", { name: "vs_one" });
    expect(calls).toEqual([["vs_one", { file: "a.vs" }], ["vs_one", {}]]);
    expect(await ask(4, "tools/call", { name: "vs_two" })).toMatchObject({ id: 4, error: { code: -32602, message: 'there is no tool "vs_two"' } });
  });

  test("answers calls as they are done, not in the order they came", async () => {
    const open = new Map<string, (answer: Answer) => void>();
    const { ask, next, write } = connect((_, args) => new Promise((resolve) => open.set(String(args.file), resolve)));
    const first = ask(1, "tools/call", { name: "vs_one", arguments: { file: "slow" } });
    write({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "vs_one", arguments: { file: "quick" } } });
    await soon();
    open.get("quick")!(said("quick"));
    expect((await first).id).toBe(2);
    open.get("slow")!(said("slow"));
    expect((await next()).id).toBe(1);
  });

  test("a tool that throws is an answer the model can read, and the server goes on", async () => {
    const { ask, problems } = connect(async () => {
      throw new Error("the disk is on fire");
    });
    const { result } = await ask(1, "tools/call", { name: "vs_one" });
    expect(result).toEqual({ content: [{ type: "text", text: "vs_one failed: the disk is on fire" }], isError: true });
    expect(problems.join()).toContain("the disk is on fire");
    expect((await ask(2, "ping")).result).toEqual({});
  });

  test("tells how far a call is when it was asked to, only ever forwards, and not after the end", async () => {
    let late!: Call;
    const run = async (_: string, __: unknown, call: Call): Promise<Answer> => {
      late = call;
      call.progress(1, 10, "one");
      call.progress(1, 10, "still one");
      call.progress(0, 10, "again from the start");
      call.progress(4, 10, "four");
      return said("done");
    };
    const { ask, next, got } = connect(run);
    expect(await ask(1, "tools/call", { name: "vs_one", _meta: { progressToken: "p" } })).toEqual({ jsonrpc: "2.0", method: "notifications/progress", params: { progressToken: "p", progress: 1, total: 10, message: "one" } });
    expect((await next()).params).toEqual({ progressToken: "p", progress: 4, total: 10, message: "four" });
    expect((await next()).id).toBe(1);
    late.progress(9, 10, "too late");
    // Nobody asked here: nothing is told.
    expect((await ask(2, "tools/call", { name: "vs_one" })).id).toBe(2);
    expect(got).toHaveLength(4);
  });

  test("a call that is cancelled is aborted and never answered", async () => {
    let signal!: AbortSignal;
    const { ask, write, got } = connect((_, __, call) => new Promise((_resolve, reject) => {
      signal = call.signal;
      signal.addEventListener("abort", () => reject(signal.reason as Error));
    }));
    write({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "vs_one" } });
    await soon();
    write({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 7, reason: "never mind" } });
    // One that is over, or was never there, is nobody's.
    write({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 99 } });
    expect((await ask(8, "ping")).id).toBe(8);
    expect(signal.aborted).toBe(true);
    await soon();
    expect(got).toHaveLength(1);
  });

  test("what is no message, and what it does not know, is said so, and nothing is confused by it", async () => {
    const { ask, write, next, got } = connect();
    write("this is not JSON");
    expect(await next()).toMatchObject({ id: null, error: { code: -32700 } });
    write("[]");
    expect(await next()).toMatchObject({ id: null, error: { code: -32600 } });
    write({ jsonrpc: "2.0", id: 5 });
    // An answer to something we have not asked.
    write({ jsonrpc: "2.0", id: 6, result: {} });
    write("");
    write({ jsonrpc: "2.0", method: "notifications/of_the_future" });
    expect(await ask(9, "resources/list")).toMatchObject({ id: 9, error: { code: -32601, message: 'there is no method "resources/list"' } });
    expect(got).toHaveLength(3);
  });

  test("a message may come in pieces, several at once, in a batch, and with line separators in its texts", async () => {
    const texts: unknown[] = [];
    const { input, next } = connect(async (_, args) => {
      texts.push(args.text);
      return said(String(args.text));
    });
    const call = (id: number, text: string) => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "vs_one", arguments: { text } } });
    // JSON leaves these two as they are, and they end a line for some readers.
    const odd = "a\u2028b\u2029c é \u{1f3ac}";
    const bytes = Buffer.from(`${JSON.stringify(call(1, odd))}\r\n${JSON.stringify([call(2, "two"), call(3, "three")])}\n`, "utf8");
    for (const byte of bytes) input.write(Buffer.from([byte]));
    expect([(await next()).id, (await next()).id, (await next()).id]).toEqual([1, 2, 3]);
    expect(texts).toEqual([odd, "two", "three"]);
  });

  test("when the client is gone the calls are aborted, and it is over when they have ended", async () => {
    let ended = false;
    const { input, over, write } = connect(async (_, __, { signal }) => {
      await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve()));
      await soon();
      ended = true;
      return said("too late");
    });
    write({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "vs_one" } });
    await soon();
    input.end();
    await over;
    expect(ended).toBe(true);
  });

  test("a client that has stopped listening is gone too", async () => {
    const { output, over, write } = connect();
    output.destroy(Object.assign(new Error("write EPIPE"), { code: "EPIPE" }));
    write({ jsonrpc: "2.0", id: 1, method: "ping" });
    await over;
  });
});
