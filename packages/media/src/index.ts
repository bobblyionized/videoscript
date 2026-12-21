/** Videoscript media: the Node side. The toolchain, probing, hashing, an open project, the localhost server, export assembly and the `vs` command. */
export const MEDIA_VERSION = "0.0.1";

export { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";
export { probe, type ProbeResult } from "./probe.js";
export { HashCache, sourceId } from "./hashes.js";
export { DEFAULT_EXPORT_SETTINGS, Session, type SourceFile } from "./session.js";
export { ExportStore, MAX_BITRATE, MIN_BITRATE, UnknownExport, exportFileName, segmentFile } from "./export.js";
export { DEFAULT_PORT, startServer, type ExportMessage, type ServerHandle, type ServerOptions, type StatePayload } from "./server.js";
export { main, type RunOptions } from "./cli.js";
