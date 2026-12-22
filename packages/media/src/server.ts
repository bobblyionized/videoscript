/**
 * The localhost server: one open project, served to the editor in a browser on
 * this machine and to nothing else.
 *
 *   GET /api/state         the project's state as JSON (`StatePayload`)
 *   WS  /api/live          the same state as `{ type: "state", … }`: once on
 *                          connecting, and again whenever it changes
 *   GET /media/source/ID   the bytes of a source file of the current timeline,
 *                          by its content id, with `Range`
 *   GET /fonts/NAME        a file of the fonts folder
 *   POST /api/export/begin, PUT /api/export/segment/HASH, POST /api/export/finish
 *                          an export (`ExportStore`), driven by the page that
 *                          draws it; each step is told on the live socket as
 *                          `{ type: "export", … }` (`ExportMessage`)
 *   PUT /api/board/sheet/N one sheet of a storyboard, as a PNG. Only a server
 *                          that was started to draw one takes any (`board`)
 *   GET /api/render        says that this server was started to render the
 *                          project (`render`); any other answers 404
 *   WS  /api/export/raw    the frames of an export as they were drawn, for
 *                          FFmpeg to encode (`RawPipe`). It is there only on a
 *                          server that was started for that, and takes the
 *                          place of the uploads of encoded segments
 *   GET anything else      a file of the editor's folder; `/` is `index.html`
 *
 * The server keeps the state fresh itself. It watches the project's folder
 * and, 80 ms after the last change, asks the session to look again; a state
 * that differs in anything a client shows is pushed to every socket. A save
 * that does not compile is such a state: the last good timeline with the new
 * diagnostics. Nothing a save can do stops the server.
 *
 * Who is answered. Any page in the user's browser can send requests to
 * 127.0.0.1, so listening on that address alone keeps out other machines and
 * not other websites. Every request and every socket therefore has to pass
 * `trusts` before anything else is looked at, and no answer carries a header
 * that would let another origin read it.
 *
 * The project's own files are not trusted either: a project can be somebody
 * else's. A source is only ever sent as a picture, as sound or as bytes to
 * download, and never as something this server's origin would run
 * (`SOURCE_TYPES`, `SOURCE_POLICY`).
 *
 * What is answered with. No path taken from a request is ever handed to the
 * file system. A source is found by its id through the session; a font and a
 * file of the editor are found by comparing each part of the path with the
 * names a folder really holds (`fileWithin`). The project's own folder is not
 * served at all, and its `.videoscript` folder least of all: the hash cache
 * in it is keyed by paths of this machine.
 *
 * Adding a route: put an entry in `routes` in the constructor. It is matched
 * after the trust check, its path's `:name` parts arrive decoded in
 * `call.params`, and a method it does not list is answered with 405. A second
 * socket is a second `WebSocketServer` in `sockets`, keyed by its path. A route
 * that takes a body reads it with `readBody` or `readJson`, which hold it to a
 * size, and is run by `replyJson`, which turns what goes wrong into an answer.
 */
import { watch, type Dirent, type FSWatcher } from "node:fs";
import { open, readdir, stat, type FileHandle } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { basename, dirname, extname, isAbsolute, join } from "node:path";
import type { Duplex } from "node:stream";
import { pipeline } from "node:stream/promises";
import { WebSocket, WebSocketServer } from "ws";
import type { Diagnostic, ProjectState, Segment, Timeline } from "@videoscript/lang";
import { ExportStore, MAX_BITRATE, MIN_BITRATE, UnknownExport, exportFileName, segmentFile } from "./export.js";
import { RawPipe, isRawEngine, rawEngine, type RawEncoder } from "./rawpipe.js";
import type { Session } from "./session.js";
import { VsError } from "./toolchain.js";

/** Whether a segment is cached is the export's to say; the server only repeats it. */
export { segmentFile };

/** Where the sheets of a storyboard go while one is being drawn. */
export interface SheetSink {
  /** Whether sheets are expected now. While they are not, every one is refused. */
  readonly open: boolean;
  /** Keeps the bytes of a sheet, a whole PNG. Sheets are numbered from 1. */
  put(sheet: number, png: Buffer): Promise<void>;
}

export interface ServerOptions {
  /** The open project. The server refreshes it; nothing else should while the server runs. */
  session: Session;
  /** The port to try first: 4717 when left out. A port that is taken falls through to the next. 0 lets the system choose. */
  port?: number;
  /** The folder of the editor's built files. `/` is its `index.html`. It need not exist: then every page is 404. */
  editorDir: string;
  /** The folder of the engine's font files, served flat as `/fonts/NAME`. */
  fontsDir: string;
  /** Watch the project's folder and refresh when something in it changes. On unless this is `false`. */
  watch?: boolean;
  /**
   * Set by a run that has a page draw a storyboard (`vs board`): the page hands
   * the sheets to the server, and they go here. Left out, as `vs serve` does,
   * no page can hand in anything.
   */
  board?: SheetSink;
  /**
   * Set by a run that has a page render the project (`vs render`). The page
   * that does it asks for this first: it works by itself, and any website can
   * open its address, so on a server that somebody only edits with it must do
   * nothing.
   *
   * With `raw`, the page sends its frames as they are and this encoder of
   * FFmpeg's encodes them. The session has to be opened with
   * `rawEngine(encoder)` for its engine, and an encoded segment is then not
   * taken: the two kinds must not be joined, so they never share a name.
   */
  render?: { raw?: RawEncoder };
}

export interface ServerHandle {
  /** `http://127.0.0.1:PORT`, with no slash at the end. */
  url: string;
  port: number;
  /** The exports the routes drive. A caller in Node can finish one at any path on the disk; a page cannot. */
  exports: ExportStore;
  /** Stops watching and exporting, closes every socket and connection, and frees the port. Safe to call twice. */
  close(): Promise<void>;
}

/** What a client is told about the project: the body of `GET /api/state`, and of a `state` message on the live socket. */
export interface StatePayload {
  /** Goes up by one each time `timeline` becomes a different one. Diagnostics can change while it stands still. */
  revision: number;
  /** The entry file's own name, without its folders. */
  file: string;
  /** The last timeline that compiled; null before the first. */
  timeline: Timeline | null;
  /**
   * The diagnostics of the text last read. When the state is older than the
   * disk (the entry cannot be read, the refresh itself failed) the reason
   * comes first, as an error at 1:1 with a tool code (`X002`, `X001`, `X005`).
   * Like everything else in a state, it names no folder of this machine.
   */
  diagnostics: Diagnostic[];
  /** The export segments of `timeline`, each with whether its encoded file is in the cache. */
  segments: (Segment & { cached: boolean })[];
  /**
   * The frames whose picture changed, as [start, end) ranges. In a pushed
   * state: since the state pushed before it. In an answer to `GET /api/state`
   * and in the first message on a socket: in the last refresh, whenever that
   * was. A reader with no earlier state to compare with should not lean on it.
   */
  dirtyRanges: [number, number][];
}

/** What the live socket says of exports, whoever drives them. */
export type ExportMessage =
  /** An export was begun: how many segments it has, and how many of them have to be drawn. The rest are in the cache. */
  | { type: "export"; phase: "begun"; jobId: string; total: number; missing: number }
  /** A segment was checked and stored. It may belong to more than one export. */
  | { type: "export"; phase: "segment"; hash: string }
  /** The segments are being joined. `done` or `failed` follows. */
  | { type: "export"; phase: "finishing"; jobId: string }
  /** `output` is the path from the project's folder. */
  | { type: "export"; phase: "done"; jobId: string; output: string; frames: number; seconds: number }
  | { type: "export"; phase: "failed"; jobId: string; code: string; message: string };

/** The port `vs serve` asks for first. */
export const DEFAULT_PORT = 4717;

/** The only address listened on. */
const HOST = "127.0.0.1";
/** How many ports are tried, counting up from the first, before giving up. */
const PORT_TRIES = 20;
/** How long the project's folder has to be quiet before it is read again. */
const DEBOUNCE_MS = 80;
/** A folder that is never quiet that long is read again this often all the same. */
const MAX_WAIT_MS = 500;
/** When the entry cannot be read, it is tried again after these waits, with no change on disk needed. */
const RETRY_MS: readonly number[] = [100, 200, 400, 800, 1600];
/** While the project's folder is not there to be watched, it is looked for this often. */
const REWATCH_MS = 500;
/** How long a socket is given to say goodbye when the server closes, before it is cut. */
const CLOSE_GRACE_MS = 500;
/** The live socket only talks. Anything longer than this from a client closes that client. */
const MAX_INCOMING_BYTES = 64 * 1024;
/** A request in JSON is a few names and numbers. */
const MAX_JSON_BYTES = 16 * 1024;
/** Two seconds at the highest bitrate are 50 MB. An encoder may overshoot, though not by this much. */
const MAX_SEGMENT_BYTES = 128 * 1024 * 1024;
/** A sheet of twelve large panels is about 1 MB. */
const MAX_SHEET_BYTES = 32 * 1024 * 1024;
/** The most sheets a storyboard can have: their files are numbered with two digits. */
export const MAX_SHEETS = 99;
/** The rest of a body that is too large is thrown away for this long, so that a client that writes first can read why. */
const DRAIN_MS = 10_000;

/** The id of a source: the first 16 hex characters of the hash of its bytes. */
const SOURCE_ID = /^[0-9a-f]{16}$/;
/** A change, named from the project's folder, that is inside the folder of caches and outputs. */
const OWN_FOLDER = /^\.videoscript(?:[\\/]|$)/i;

/**
 * The content types a source of the project can have, by file extension:
 * pictures and sound, none of which a browser runs anything from. SVG is left
 * out because it can hold scripts.
 */
const SOURCE_TYPES: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
};

/** The content types of the editor's own files and of the fonts, by file extension. */
const PAGE_TYPES: Readonly<Record<string, string>> = {
  ...SOURCE_TYPES,
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

/** The content type of a file by its extension. One that is not listed is `application/octet-stream`, which a browser will only download. */
const typeOf = (path: string, types: Readonly<Record<string, string>>): string => types[extname(path).toLowerCase()] ?? "application/octet-stream";

/**
 * Sent with every answer under `/media/source`. A project's files come from
 * anywhere, and one file can be a song and a web page at once; opened as a
 * document, it is given an origin of its own, runs nothing and loads nothing.
 * An image or a sound that a page fetches is not a document, and is not touched
 * by this.
 */
const SOURCE_POLICY = "default-src 'none'; sandbox";

/** The words sent with a status that has no other body. */
const REASONS: Readonly<Record<number, string>> = {
  400: "bad request",
  403: "forbidden",
  404: "not found",
  405: "method not allowed",
  416: "range not satisfiable",
  426: "upgrade required",
  500: "internal error",
};

/** The status of an answer that carries a code of this package. 409 is for what beginning again puts right; any other code is a fault on this machine: 500. */
const STATUS: Readonly<Record<string, number>> = { X002: 409, X101: 409, X102: 422, X103: 409, X104: 400 };

/** A request that a route will not act on. The client is told the status, the code and the message. */
class Refusal extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

/** The client hung up before its request was complete. There is nobody to answer. */
class ClientGone extends Error {}

/** A failure as a client is told of it. The words of an error that is not meant for anyone are kept back. */
function failure(error: unknown): { status: number; code: string; message: string } {
  if (error instanceof Refusal) return { status: error.status, code: error.code, message: error.message };
  if (error instanceof UnknownExport) return { status: 404, code: error.code, message: error.message };
  if (error instanceof VsError) return { status: STATUS[error.code] ?? 500, code: error.code, message: error.message };
  return { status: 500, code: "internal", message: "internal error" };
}

/**
 * The whole body of a request, up to `limit` bytes.
 *
 * A body that is longer is refused with 413, by its declared length when it has
 * one, else when it passes the limit. What is still on its way is read and
 * thrown away for a while, because a browser reads an answer only after it has
 * written its request; a client that is not done by then is cut off.
 *
 * Rejects with `ClientGone` when the connection ends before the body does, so
 * what an interrupted upload has sent never reaches the caller.
 */
function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    let chunks: Buffer[] = [];
    let size = 0;
    const take = (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) refuse();
      else chunks.push(chunk);
    };
    const refuse = () => {
      chunks = [];
      req.off("data", take);
      req.resume();
      const cut = setTimeout(() => req.destroy(), DRAIN_MS);
      req.once("close", () => clearTimeout(cut));
      reject(new Refusal(413, "too-large", `the body is larger than ${limit} bytes`));
    };
    req.on("error", () => reject(new ClientGone()));
    req.once("close", () => reject(new ClientGone()));
    req.once("end", () => (req.complete ? resolve(Buffer.concat(chunks, size)) : reject(new ClientGone())));
    if (req.destroyed) return reject(new ClientGone());
    if (Number(req.headers["content-length"]) > limit) return refuse();
    req.on("data", take);
  });
}

const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** The last chunk of every PNG, whole: it is empty, so its bytes never differ. */
const PNG_END = Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
/** True for a PNG from its signature to its last chunk: not another kind of file, and not one cut short on the way. */
const isPng = (bytes: Buffer): boolean => bytes.subarray(0, PNG_START.length).equals(PNG_START) && bytes.subarray(-PNG_END.length).equals(PNG_END);

/** The body of a request as a JSON object. No body is an empty one. */
async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const text = (await readBody(req, MAX_JSON_BYTES)).toString("utf8");
  if (text.trim() === "") return {};
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    value = null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Refusal(400, "bad-request", "the body is not a JSON object");
  return value as Record<string, unknown>;
}

/** One request on its way through a route. */
interface Call {
  req: IncomingMessage;
  res: ServerResponse;
  /** True for HEAD: the headers of the answer and none of its body. */
  head: boolean;
  /** The decoded parts of the path that the route's pattern left open, in order. */
  params: string[];
}

interface Route {
  /** The methods answered. `GET` takes `HEAD` with it. Any other method is 405. */
  methods: readonly string[];
  /** The path, as `/api/state` or `/media/source/:id`: a part that starts with a colon matches any one part. */
  path: string;
  handle(call: Call): Promise<void> | void;
}

/**
 * The parts of a request's path, each unescaped once; null when the target is
 * not a path on this server (`http://…`, `*`) or holds an escape that is not
 * one. The parts are split before they are unescaped, so an escaped slash is a
 * character of a name and never a separator. Nothing is tidied: `..` stays a
 * part called `..`, for the route to refuse.
 */
function pathParts(target: string | undefined): string[] | null {
  if (target === undefined || !target.startsWith("/")) return null;
  const query = target.indexOf("?");
  const parts: string[] = [];
  for (const raw of (query < 0 ? target : target.slice(0, query)).slice(1).split("/")) {
    try {
      parts.push(decodeURIComponent(raw));
    } catch {
      return null;
    }
  }
  return parts;
}

/** The open parts of `pattern` as they are in `parts`, or null when the path is not of that pattern. */
function match(pattern: string, parts: readonly string[]): string[] | null {
  const wanted = pattern.slice(1).split("/");
  if (wanted.length !== parts.length) return null;
  const params: string[] = [];
  for (const [i, want] of wanted.entries()) {
    if (want.startsWith(":")) params.push(parts[i]!);
    else if (want !== parts[i]) return null;
  }
  return params;
}

/**
 * True for a name that can only mean an entry of the folder it is looked up
 * in: not empty, no separator of either kind, no colon (a drive, or a stream
 * of a file on Windows), no NUL, and no dot in front (`.`, `..`, and every
 * hidden file and folder, `.videoscript` among them).
 */
function plainName(name: string): boolean {
  return name !== "" && !name.startsWith(".") && !/[\\/:\0]/.test(name);
}

/**
 * The file reached from `root` by going down through `names`, one folder at a
 * time; null when there is no such file.
 *
 * The names come from a request and are never used to open anything. Each is
 * compared with the entries its folder really has, and the path is built from
 * the entry that is equal to it, letter for letter. So a name that the file
 * system would have bent into something else (another case, a trailing dot, a
 * short name, a device) finds nothing; neither does a link, which is neither
 * a file nor a folder here and is not followed.
 */
async function fileWithin(root: string, names: readonly string[]): Promise<string | null> {
  if (names.length === 0) return null;
  let path = root;
  for (const [i, name] of names.entries()) {
    if (!plainName(name)) return null;
    let entries: Dirent[];
    try {
      entries = await readdir(path, { withFileTypes: true });
    } catch {
      return null;
    }
    const entry = entries.find((e) => e.name === name);
    if (entry === undefined || !(i === names.length - 1 ? entry.isFile() : entry.isDirectory())) return null;
    path = join(path, entry.name);
  }
  return path;
}

/**
 * The bytes a `Range` header asks for, of a file of `size` bytes: the first
 * and last, both counted; "none" when the range is well formed and holds no
 * byte of the file (416); null when there is no header, or it is not one
 * range of bytes in one of the three forms `a-b`, `a-` and `-n`, in which
 * case it is ignored and the whole file is sent.
 */
function byteRange(header: string | undefined, size: number): { start: number; end: number } | "none" | null {
  if (header === undefined) return null;
  const m = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (m === null || (m[1] === "" && m[2] === "")) return null;
  if (m[1] === "") {
    const last = Number(m[2]);
    return last === 0 || size === 0 ? "none" : { start: Math.max(0, size - last), end: size - 1 };
  }
  const start = Number(m[1]);
  const end = m[2] === "" ? size - 1 : Number(m[2]);
  if (m[2] !== "" && end < start) return null;
  return start >= size ? "none" : { start, end: Math.min(end, size - 1) };
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function isFolder(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

/** An error about the project as a whole, placed at the top of the file since it has no place in the text. */
function standing(file: string, code: string, message: string): Diagnostic {
  return { code, severity: "error", file, line: 1, col: 1, endLine: 1, endCol: 1, message };
}

/** What stands for a state when deciding whether clients have it already. The timeline is the same for as long as the revision is. */
const fingerprint = (payload: StatePayload): string => JSON.stringify([payload.revision, payload.diagnostics, payload.segments]);

/** Says goodbye to a socket and resolves when it is gone, cutting it if it does not answer in time. */
function farewell(client: WebSocket): Promise<void> {
  return new Promise((resolve) => {
    if (client.readyState === WebSocket.CLOSED) return resolve();
    const cut = setTimeout(() => client.terminate(), CLOSE_GRACE_MS);
    client.once("close", () => {
      clearTimeout(cut);
      resolve();
    });
    client.close(1001, "the server is closing");
  });
}

class LocalServer {
  private readonly session: Session;
  /** The entry's own name: all a client is told of where the project is. */
  private readonly file: string;
  /** The project's folder: what is watched. */
  private readonly folder: string;
  private readonly editorDir: string;
  private readonly fontsDir: string;
  private readonly watching: boolean;
  private readonly firstPort: number;

  private readonly exports: ExportStore;
  private readonly board: SheetSink | null;
  /** The end of the raw frames; null when the browser encodes. */
  private readonly raw: RawPipe | null;

  private readonly http: Server;
  private readonly live: WebSocketServer;
  /** The sockets, by path. */
  private readonly sockets: Map<string, WebSocketServer>;
  private readonly routes: readonly Route[];
  /** The route of everything that no other route's first part claims. */
  private readonly pages: Route;
  /** First parts of paths that belong to the routes, whatever the editor's folder holds. */
  private readonly reserved: ReadonlySet<string>;

  private port = 0;
  /** The Host values answered to. Anything else is a name some other site pointed at this machine. */
  private hosts: ReadonlySet<string> = new Set();

  private watcher: FSWatcher | null = null;
  /** The pending look for a folder to watch, while there is none. */
  private rewatch: NodeJS.Timeout | null = null;
  /** The pending look at the project, set by a change or by a retry. */
  private timer: NodeJS.Timeout | null = null;
  /** When the first change not yet looked at came in. */
  private waitingSince: number | null = null;
  /** How many retries the entry has had since it last could not be read. */
  private retries = 0;
  /** Why the last refresh failed outright; null when it did not. */
  private fault: Diagnostic | null = null;
  /** The refreshes, one after another. */
  private refreshing: Promise<void> = Promise.resolve();
  /** Everything sent to the sockets, one after another, so that states arrive in the order they came to be. */
  private sending: Promise<void> = Promise.resolve();
  /** The fingerprint of the state the sockets have. */
  private pushed = "";
  /** The session's state that push was made from: a refresh since then gives another object. */
  private pushedFrom: ProjectState | null = null;
  /** Set the moment `close` is called: from then on nothing new is started. */
  private closed = false;
  private closing: Promise<void> | null = null;

  constructor(opts: ServerOptions) {
    this.session = opts.session;
    this.file = basename(opts.session.entry);
    this.folder = dirname(opts.session.entry);
    this.editorDir = opts.editorDir;
    this.fontsDir = opts.fontsDir;
    this.watching = opts.watch !== false;
    this.firstPort = opts.port ?? DEFAULT_PORT;

    this.exports = new ExportStore(opts.session, opts.session.toolchain);
    this.board = opts.board ?? null;
    this.raw = this.pipeFor(opts.render?.raw);

    this.routes = [
      { methods: ["GET"], path: "/api/state", handle: (call) => this.sendState(call) },
      { methods: ["GET"], path: "/api/live", handle: (call) => this.sendUpgradeRequired(call) },
      { methods: ["GET"], path: "/media/source/:id", handle: (call) => this.sendSource(call) },
      { methods: ["GET"], path: "/fonts/:file", handle: (call) => this.sendFont(call) },
      { methods: ["POST"], path: "/api/export/begin", handle: (call) => this.replyJson(call, () => this.beginExport(call)) },
      ...(this.raw === null
        ? [{ methods: ["PUT"], path: "/api/export/segment/:hash", handle: (call: Call) => this.replyJson(call, () => this.storeSegment(call)) }]
        : [{ methods: ["GET"], path: "/api/export/raw", handle: (call: Call) => this.sendUpgradeRequired(call) }]),
      { methods: ["POST"], path: "/api/export/finish", handle: (call) => this.replyJson(call, () => this.finishExport(call)) },
      { methods: ["PUT"], path: "/api/board/sheet/:n", handle: (call) => this.replyJson(call, () => this.storeSheet(call)) },
      ...(opts.render === undefined ? [] : [{ methods: ["GET"], path: "/api/render", handle: (call: Call) => this.replyJson(call, async () => ({ mode: this.raw === null ? "encode" : "raw" })) }]),
    ];
    this.pages = { methods: ["GET"], path: "/*", handle: (call) => this.sendPage(call) };
    this.reserved = new Set(this.routes.map((route) => route.path.split("/")[1]!));

    this.live = new WebSocketServer({ noServer: true, maxPayload: MAX_INCOMING_BYTES });
    this.live.on("connection", (client) => this.greet(client));
    this.sockets = new Map([["/api/live", this.live]]);
    if (this.raw !== null) {
      const { raw } = this;
      // A message that says it is longer than a frame is refused before there is room made for it.
      const frames = new WebSocketServer({ noServer: true, maxPayload: raw.longest });
      frames.on("connection", (client) => raw.connect(client));
      this.sockets.set("/api/export/raw", frames);
    }

    // Only a request for a WebSocket is an upgrade. Any other `Upgrade` header is ignored, as HTTP allows, and the
    // request answered as the plain one it also is. (A Node too old to know the option hands every such request
    // to `upgrade`, which refuses it.)
    const wantsSocket = (req: IncomingMessage) => req.headers.upgrade?.toLowerCase() === "websocket";
    this.http = createServer({ shouldUpgradeCallback: wantsSocket }, (req, res) => {
      void this.answer(req, res).catch(() => {
        // A fault in a route. The client is told that much and no more; a body already on its way is cut short.
        if (res.headersSent) res.destroy();
        else this.sendReason({ req, res, head: req.method === "HEAD", params: [] }, 500);
      });
    });
    this.http.on("upgrade", (req, socket, head) => this.upgrade(req, socket, head));
  }

  /**
   * What takes the raw frames of the project as it is now; null when the
   * browser encodes. A session that is opened for the other kind of segment is
   * a fault in the program, and is not worked with: what is stored under its
   * names would be taken for what it is not.
   */
  private pipeFor(encoder: RawEncoder | undefined): RawPipe | null {
    const { session } = this;
    const { engine } = session.settings;
    if (encoder === undefined ? isRawEngine(engine) : engine !== rawEngine(encoder)) {
      throw new Error(`the session was opened with the engine "${engine}", which is not for segments ${encoder === undefined ? "a browser has encoded" : `made from raw frames by ${encoder}`}`);
    }
    if (encoder === undefined) return null;
    const { timeline } = session.state();
    if (timeline === null) throw new Error("raw frames need a project that compiles");
    return new RawPipe(this.exports, session.toolchain, encoder, timeline, (hash) => this.segmentStored(hash));
  }

  // -------------------------------------------------------------------------
  // Starting and stopping
  // -------------------------------------------------------------------------

  async start(): Promise<ServerHandle> {
    const first = this.firstPort;
    if (!Number.isInteger(first) || first < 0 || first > 65535) throw new VsError("X004", `cannot listen on ${HOST}: ${String(first)} is not a port`);
    for (let port = first; ; port++) {
      try {
        this.port = await this.listen(port);
        break;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        // EACCES is how Windows refuses a port it has set aside: as good as taken.
        if (code !== "EADDRINUSE" && code !== "EACCES") {
          throw new VsError("X004", `cannot listen on ${HOST}:${port}: ${error instanceof Error ? error.message : String(error)}`);
        }
        if (first === 0 || port >= 65535 || port - first + 1 >= PORT_TRIES) {
          throw new VsError("X004", `cannot listen on ${HOST}: ${port === first ? `port ${first} is` : `ports ${first} to ${port} are`} taken`);
        }
      }
    }
    // A browser leaves the port out of Host when it is the one HTTP has by default.
    this.hosts = new Set([`${HOST}:${this.port}`, `localhost:${this.port}`, ...(this.port === 80 ? [HOST, "localhost"] : [])]);
    const { state, payload } = await this.snapshot();
    this.pushed = fingerprint(payload);
    this.pushedFrom = state;
    if (this.watching) this.watchFolder();
    return { url: `http://${HOST}:${this.port}`, port: this.port, exports: this.exports, close: () => this.close() };
  }

  /** Listens on one port of the loopback address. Rejects with the system's error when it cannot. */
  private listen(port: number): Promise<number> {
    return new Promise((resolve, reject) => {
      const failed = (error: Error) => {
        this.http.off("listening", listening);
        reject(error);
      };
      const listening = () => {
        this.http.off("error", failed);
        resolve((this.http.address() as AddressInfo).port);
      };
      this.http.once("error", failed);
      this.http.once("listening", listening);
      this.http.listen(port, HOST);
    });
  }

  close(): Promise<void> {
    this.closed = true;
    this.closing ??= this.shutDown();
    return this.closing;
  }

  private async shutDown(): Promise<void> {
    if (this.timer !== null) clearTimeout(this.timer);
    if (this.rewatch !== null) clearTimeout(this.rewatch);
    this.timer = this.rewatch = null;
    this.watcher?.close();
    this.watcher = null;

    const stopped = new Promise<void>((resolve) => this.http.close(() => resolve()));
    // The sockets are no longer the HTTP server's to close: each is told, and cut if it does not answer.
    const gone = [...this.sockets.values()].flatMap((hub) => [...hub.clients].map(farewell));
    for (const hub of this.sockets.values()) hub.close();
    this.http.closeAllConnections();
    await Promise.all([this.exports.close(), this.raw?.close(), ...gone]);
    await stopped;
    // A refresh under way is let finish, so that nothing of this server touches the disk after it has closed.
    await this.refreshing;
    await this.sending;
  }

  // -------------------------------------------------------------------------
  // Who is answered
  // -------------------------------------------------------------------------

  /**
   * True when a request comes from this server's own page, or from no page at
   * all (a program, an address typed into the browser).
   *
   *   - `Host` has to be one of the two names of this address with this port.
   *     A site that points its own name at 127.0.0.1 (DNS rebinding) still
   *     sends its own name here.
   *   - `Origin`, when a browser sends it, has to be this server under the
   *     same name. Browsers send it with every request another site can make
   *     that could change something, and with every socket.
   *   - `Sec-Fetch-Site`, when a browser sends it, has to say the request is
   *     the page's own or the user's. That closes what `Origin` leaves open:
   *     another site's `<img>`, `<script>` or `<audio>` aimed here carries no
   *     `Origin`. A link followed from another site to a page here is the
   *     user opening the editor, and is let through as the plain GET it is. A
   *     link to anything else here, the project's state or one of its files,
   *     is nobody opening the editor, and is not.
   */
  private trusts(req: IncomingMessage): boolean {
    const host = req.headers.host;
    if (host === undefined || !this.hosts.has(host)) return false;
    const origin = req.headers.origin;
    if (origin !== undefined && origin !== `http://${host}`) return false;
    const site = req.headers["sec-fetch-site"];
    if (site === undefined || site === "same-origin" || site === "none") return true;
    const reading = req.method === "GET" || req.method === "HEAD";
    if (!reading || req.headers.upgrade !== undefined || req.headers["sec-fetch-mode"] !== "navigate" || req.headers["sec-fetch-dest"] !== "document") return false;
    // An address that cannot be read is let through to be told so.
    const parts = pathParts(req.url);
    return parts === null || !this.reserved.has(parts[0]!);
  }

  // -------------------------------------------------------------------------
  // Requests
  // -------------------------------------------------------------------------

  private async answer(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // On every answer, the refusals too. Nothing is to be guessed at, kept, or embedded by another site.
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    const call: Call = { req, res, head: req.method === "HEAD", params: [] };

    if (!this.trusts(req)) return this.sendReason(call, 403);
    const parts = pathParts(req.url);
    if (parts === null) return this.sendReason(call, 400);

    let route: Route | undefined;
    for (const candidate of this.routes) {
      const params = match(candidate.path, parts);
      if (params === null) continue;
      route = candidate;
      call.params = params;
      break;
    }
    if (route === undefined) {
      if (this.reserved.has(parts[0]!)) return this.sendReason(call, 404);
      route = this.pages;
      call.params = parts;
    }

    const method = req.method === "HEAD" ? "GET" : (req.method ?? "");
    if (!route.methods.includes(method)) {
      res.setHeader("Allow", route.methods.flatMap((m) => (m === "GET" ? ["GET", "HEAD"] : [m])).join(", "));
      return this.sendReason(call, 405);
    }
    await route.handle(call);
  }

  private send(call: Call, status: number, type: string, body: string | Buffer): void {
    const bytes = typeof body === "string" ? Buffer.from(body, "utf8") : body;
    call.res.writeHead(status, { "Content-Type": type, "Content-Length": bytes.length });
    call.res.end(call.head ? undefined : bytes);
  }

  /** An answer that is only its status, in a few words. It never says what was looked for or why it was refused. */
  private sendReason(call: Call, status: number): void {
    this.send(call, status, "text/plain; charset=utf-8", `${REASONS[status] ?? "error"}\n`);
  }

  private async sendState(call: Call): Promise<void> {
    const { payload } = await this.snapshot();
    this.send(call, 200, "application/json; charset=utf-8", JSON.stringify(payload));
  }

  /** A socket asked for as a page. */
  private sendUpgradeRequired(call: Call): void {
    call.res.setHeader("Upgrade", "websocket");
    this.sendReason(call, 426);
  }

  private async sendSource(call: Call): Promise<void> {
    call.res.setHeader("Content-Security-Policy", SOURCE_POLICY);
    const id = call.params[0]!;
    // The session answers only for ids of the timeline now shown, and only while the file still holds those bytes.
    // An export under way is of the timeline it began with, which may name files that the one now shown does not.
    const path = SOURCE_ID.test(id) ? (this.session.sourcePath(id) ?? this.exports.sourcePath(id)) : null;
    if (path === null) return this.sendReason(call, 404);
    await this.sendFile(call, path, typeOf(path, SOURCE_TYPES), true);
  }

  private async sendFont(call: Call): Promise<void> {
    const path = await fileWithin(this.fontsDir, call.params);
    if (path === null) return this.sendReason(call, 404);
    await this.sendFile(call, path, typeOf(path, PAGE_TYPES), false);
  }

  private async sendPage(call: Call): Promise<void> {
    const names = call.params.length === 1 && call.params[0] === "" ? ["index.html"] : call.params;
    const path = await fileWithin(this.editorDir, names);
    if (path === null) return this.sendReason(call, 404);
    await this.sendFile(call, path, typeOf(path, PAGE_TYPES), false);
  }

  /**
   * Sends a file this server chose, as the content type the caller says. With
   * `ranges` it answers a `Range` header with that part (206), or with 416 when
   * the file has no such part.
   *
   * The file is opened once and both sized and read through that one handle,
   * so the length sent is the length of what is sent even if the file is
   * replaced meanwhile.
   */
  private async sendFile(call: Call, path: string, type: string, ranges: boolean): Promise<void> {
    const { req, res } = call;
    let file: FileHandle;
    try {
      file = await open(path, "r");
    } catch {
      return this.sendReason(call, 404);
    }
    try {
      const info = await file.stat();
      if (!info.isFile()) return this.sendReason(call, 404);
      const size = info.size;
      if (ranges) res.setHeader("Accept-Ranges", "bytes");
      // A range that depends on a validator is not honoured: this server gives none to depend on.
      const range = ranges && req.headers["if-range"] === undefined ? byteRange(req.headers.range, size) : null;
      if (range === "none") {
        res.setHeader("Content-Range", `bytes */${size}`);
        return this.sendReason(call, 416);
      }
      const start = range?.start ?? 0;
      const end = range?.end ?? size - 1;
      if (range !== null) res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
      res.writeHead(range === null ? 200 : 206, { "Content-Type": type, "Content-Length": end - start + 1 });
      if (call.head || end < start) {
        res.end();
        return;
      }
      // A client that hangs up half way ends the pipeline with an error, which is no fault of the server's.
      await pipeline(file.createReadStream({ start, end, autoClose: false }), res).catch(() => res.destroy());
    } finally {
      await file.close().catch(() => undefined);
    }
  }

  // -------------------------------------------------------------------------
  // Exports
  // -------------------------------------------------------------------------

  /** Answers a request with what `work` gives, as JSON; when it fails, with `{ code, message }` and a status that goes with it. */
  private async replyJson(call: Call, work: () => Promise<object>): Promise<void> {
    let status = 200;
    let body: object;
    try {
      body = await work();
    } catch (error) {
      if (error instanceof ClientGone || this.closed) {
        call.res.destroy();
        return;
      }
      const { status: refused, code, message } = failure(error);
      status = refused;
      body = { code, message };
    }
    this.send(call, status, "application/json; charset=utf-8", JSON.stringify(body));
  }

  /**
   * `{ bitrate?, from?, to?, scale? }` → the job, with the timeline its
   * segments are cut from. The page has to draw that one: its own copy may be of an earlier save, and a
   * picture drawn from it would be kept under the name of another.
   */
  private async beginExport(call: Call): Promise<object> {
    const { bitrate = this.session.settings.bitrate, from, to, scale = this.session.settings.scale } = await readJson(call.req);
    if (typeof bitrate !== "number" || !Number.isInteger(bitrate) || bitrate < MIN_BITRATE || bitrate > MAX_BITRATE) {
      throw new Refusal(400, "bad-request", `"bitrate" is a whole number of bits per second from ${MIN_BITRATE} to ${MAX_BITRATE}`);
    }
    const isFrame = (frame: unknown): frame is number | undefined => frame === undefined || typeof frame === "number";
    if (!isFrame(from) || !isFrame(to)) throw new Refusal(400, "bad-request", '"from" and "to" are numbers of frames');
    if (scale !== 1 && scale !== 0.5) throw new Refusal(400, "bad-request", '"scale" is 1, or 0.5 for a draft');
    // One after the other with nothing awaited between them, so that both are of one refresh.
    const { jobId, all, missing } = this.exports.begin(bitrate, { from, to, scale });
    const { revision, timeline } = this.session.state();
    this.announce({ type: "export", phase: "begun", jobId, total: all.length, missing: missing.length });
    return { jobId, bitrate, scale, revision, timeline, all, missing };
  }

  /** The bytes of one encoded segment → `{ hash }`, once they have been checked and stored. */
  private async storeSegment(call: Call): Promise<object> {
    const hash = call.params[0]!;
    await this.exports.putSegment(hash, await readBody(call.req, MAX_SEGMENT_BYTES));
    await this.segmentStored(hash);
    return { hash };
  }

  /** Tells the clients of the live socket of a segment that is new in the cache. */
  private async segmentStored(hash: string): Promise<void> {
    this.announce({ type: "export", phase: "segment", hash });
    if (!this.closed) await this.publish();
  }

  /**
   * `{ jobId, out? }` → `{ output, frames, seconds }`. `out` is a file name and
   * never a path, and the file goes to the folder of outputs: a page has no
   * say in where on the disk anything is written.
   */
  private async finishExport(call: Call): Promise<object> {
    const { jobId, out } = await readJson(call.req);
    if (typeof jobId !== "string") throw new Refusal(400, "bad-request", '"jobId" is the id that begin answered with');
    // A name is fit to be a file's when making it fit changes nothing.
    if (out !== undefined && (typeof out !== "string" || !out.endsWith(".mp4") || exportFileName(out.slice(0, -".mp4".length)) !== out)) {
      throw new Refusal(400, "bad-request", '"out" is a plain file name that ends in .mp4, with no folder: the file goes to .videoscript/out');
    }
    this.announce({ type: "export", phase: "finishing", jobId });
    try {
      const { output, frames, seconds } = await this.exports.finish(jobId, out === undefined ? undefined : join(this.exports.outDir, out));
      const made = { output: `.videoscript/out/${basename(output)}`, frames, seconds };
      this.announce({ type: "export", phase: "done", jobId, ...made });
      return made;
    } catch (error) {
      const { code, message } = failure(error);
      this.announce({ type: "export", phase: "failed", jobId, code, message });
      // Files that could not be used have been taken out of the cache.
      if (!this.closed) await this.publish();
      throw error;
    }
  }

  /** Tells the clients of the live socket how an export is going, in its turn among the states. */
  private announce(message: ExportMessage): void {
    if (!this.closed) void this.queue(async () => this.broadcast(message));
  }

  // -------------------------------------------------------------------------
  // The storyboard
  // -------------------------------------------------------------------------

  /**
   * A PNG → `{ sheet }`, once it is kept. The page has no say in where: the run
   * that started this server chose the folder, and names the file by the number.
   */
  private async storeSheet(call: Call): Promise<object> {
    const expected = (): SheetSink => {
      if (this.board === null || !this.board.open) throw new Refusal(409, "no-board", "no storyboard is being drawn on this server");
      return this.board;
    };
    // Looked at before the body is read, and again after: it may have been over by the time the last byte came.
    expected();
    const n = call.params[0]!;
    const sheet = /^[1-9]\d?$/.test(n) ? Number(n) : Number.NaN;
    if (!(sheet <= MAX_SHEETS)) throw new Refusal(400, "bad-request", `the sheets of a storyboard are numbered from 1 to ${MAX_SHEETS}`);
    const bytes = await readBody(call.req, MAX_SHEET_BYTES);
    if (!isPng(bytes)) throw new Refusal(422, "not-png", "the sheet is not a whole PNG");
    await expected().put(sheet, bytes);
    return { sheet };
  }

  // -------------------------------------------------------------------------
  // Sockets
  // -------------------------------------------------------------------------

  /** A request to open a socket. It is refused in plain HTTP, before any upgrade, unless it is trusted and names a socket. */
  private upgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    socket.on("error", () => undefined);
    const refuse = (status: number, text: string) => {
      socket.once("finish", () => socket.destroy());
      socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\nX-Content-Type-Options: nosniff\r\n\r\n`);
    };
    if (this.closed) return refuse(503, "Service Unavailable");
    if (!this.trusts(req)) return refuse(403, "Forbidden");
    const parts = pathParts(req.url);
    const hub = parts === null ? undefined : this.sockets.get(`/${parts.join("/")}`);
    if (hub === undefined) return refuse(parts === null ? 400 : 404, parts === null ? "Bad Request" : "Not Found");
    hub.handleUpgrade(req, socket, head, (client) => hub.emit("connection", client, req));
  }

  /** A new client of the live socket is sent the state as it is now, in its turn among the pushes. */
  private greet(client: WebSocket): void {
    // What a client says is not listened to, and its faults are its own.
    client.on("error", () => undefined);
    void this.queue(async () => {
      const { payload } = await this.snapshot();
      if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify({ type: "state", ...payload }));
    });
  }

  /** Sends one message to every client of the live socket. */
  private broadcast(message: { type: string }): void {
    const text = JSON.stringify(message);
    for (const client of this.live.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(text);
    }
  }

  /** Runs `job` after everything queued before it, whether or not that failed. */
  private queue(job: () => Promise<void>): Promise<void> {
    const run = this.sending.then(job);
    this.sending = run.catch(() => undefined);
    return this.sending;
  }

  // -------------------------------------------------------------------------
  // The state
  // -------------------------------------------------------------------------

  /** The session's state now, and what a client is told of it. */
  private async snapshot(): Promise<{ state: ProjectState; payload: StatePayload }> {
    // Everything of the session is read before the first wait, so that it is all of one refresh.
    const state = this.session.state();
    const unread = this.session.problem();
    const fault = this.fault;
    const cached = await Promise.all(state.segments.map((segment) => isFile(segmentFile(this.session.cacheDir, segment.hash))));
    const diagnostics = [...state.diagnostics];
    if (fault !== null) diagnostics.unshift(fault);
    if (unread !== null) diagnostics.unshift(standing(this.file, "X002", `cannot read "${this.file}": ${unread}`));
    const payload: StatePayload = {
      revision: state.revision,
      file: this.file,
      timeline: state.timeline,
      diagnostics,
      segments: state.segments.map((segment, i) => ({ ...segment, cached: cached[i]! })),
      dirtyRanges: state.dirtyRanges,
    };
    return { state, payload };
  }

  /**
   * Pushes the state to every socket if it differs, in anything a client
   * shows, from the one they were last sent: the revision (and so the
   * timeline), the diagnostics, or a segment's hash or whether it is cached.
   * Call it after anything that may have changed one of those.
   */
  private publish(): Promise<void> {
    return this.queue(async () => {
      const { state, payload } = await this.snapshot();
      const print = fingerprint(payload);
      if (print === this.pushed) return;
      // With no refresh since the last push, no picture has changed since then, whatever else has.
      if (state === this.pushedFrom) payload.dirtyRanges = [];
      this.pushed = print;
      this.pushedFrom = state;
      this.broadcast({ type: "state", ...payload });
    });
  }

  // -------------------------------------------------------------------------
  // Watching
  // -------------------------------------------------------------------------

  /**
   * Watches the project's folder and everything under it. The whole folder,
   * not the entry alone: the files the script names change too, and a program
   * that saves by writing a new file and moving it into place never touches
   * the old one. The `.videoscript` folder is left out, or the cache this
   * server's own refresh writes there would start the next refresh.
   *
   * When there is no folder to watch, one is looked for until there is.
   */
  private watchFolder(): void {
    if (this.closed || this.watcher !== null) return;
    try {
      const watcher = watch(this.folder, { recursive: true }, (_event, name) => {
        if (this.watcher !== watcher) return;
        if (typeof name === "string") {
          if (OWN_FOLDER.test(name)) return;
          // Changes are named from the watched folder. A name in full is the folder itself: Windows says that the
          // folder has been removed this way, and goes on saying it without pause for as long as it is listened to.
          if (isAbsolute(name)) this.unwatch();
        }
        this.changed();
      });
      watcher.on("error", () => {
        if (this.watcher !== watcher) return;
        this.unwatch();
        this.changed();
      });
      this.watcher = watcher;
    } catch {
      this.watchLater();
    }
  }

  /** Lets go of a watcher that has nothing more to say, and starts looking for a folder to watch. */
  private unwatch(): void {
    this.watcher?.close();
    this.watcher = null;
    this.watchLater();
  }

  private watchLater(): void {
    if (this.closed || this.rewatch !== null) return;
    this.rewatch = setTimeout(() => {
      this.rewatch = null;
      this.watchFolder();
      // Watching again: whatever happened while nothing was is looked at now.
      if (this.watcher !== null) this.changed();
    }, REWATCH_MS);
  }

  /** Something in the folder changed: look at the project once the folder has been quiet for a moment. */
  private changed(): void {
    if (this.closed) return;
    const now = performance.now();
    this.waitingSince ??= now;
    this.retries = 0;
    this.lookIn(Math.min(DEBOUNCE_MS, Math.max(0, this.waitingSince + MAX_WAIT_MS - now)));
  }

  private lookIn(ms: number): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.waitingSince = null;
      this.refreshing = this.refreshing.then(() => this.refresh()).catch(() => undefined);
    }, ms);
  }

  /** Asks the session to look at the disk again, and tells the clients what came of it. Never rejects. */
  private async refresh(): Promise<void> {
    if (this.closed) return;
    try {
      await this.session.refresh();
      this.fault = null;
    } catch (error) {
      // The machinery failed and the state is as it was. The server goes on serving it, and says that it is not
      // newer. The error's own words are not passed on: they can name folders of this machine, and a state never does.
      const why = !(error instanceof VsError) ? "a fault in the program"
        : error.code === "X001" ? "the toolchain is missing or cannot be started"
        : "a tool it needs failed";
      this.fault = standing(this.file, error instanceof VsError ? error.code : "X005", `the project could not be read again: ${why} ("vs check ${this.file}" says more)`);
    }
    if (this.closed) return;
    if (this.session.problem() === null) this.retries = 0;
    else {
      // An entry that cannot be read is more often between two saves, or still held by the program that wrote it,
      // than gone, and being let go of is not a change the watcher hears of. So it is looked at again unasked.
      if (this.timer === null && this.retries < RETRY_MS.length) this.lookIn(RETRY_MS[this.retries++]!);
      // If it is the folder that is gone, the watcher is watching nothing (or the folder under its new name).
      if (this.watcher !== null && !(await isFolder(this.folder)) && !this.closed) this.unwatch();
    }
    await this.publish().catch(() => undefined);
  }
}

/**
 * Starts the server for an open project on 127.0.0.1 and resolves once it is
 * listening.
 *
 * @throws VsError `X004` when no port can be had: the one asked for and the
 *   nineteen after it are all taken, or it is not a port.
 */
export function startServer(opts: ServerOptions): Promise<ServerHandle> {
  return new LocalServer(opts).start();
}
