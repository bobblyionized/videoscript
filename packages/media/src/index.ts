/** Videoscript media: the Node side. The toolchain, probing, hashing, an open project, the localhost server and the `vs` command; export assembly builds on these. */
export const MEDIA_VERSION = "0.0.1";

export { VsError, findToolchain, resolveDataDir, type Toolchain } from "./toolchain.js";
export { probe, type ProbeResult } from "./probe.js";
export { HashCache, sourceId } from "./hashes.js";
export { DEFAULT_EXPORT_SETTINGS, Session } from "./session.js";
export { DEFAULT_PORT, segmentFile, startServer, type ServerHandle, type ServerOptions, type StatePayload } from "./server.js";
export { main, type RunOptions } from "./cli.js";
