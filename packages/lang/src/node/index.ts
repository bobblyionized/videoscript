/** Node-only parts of the language package. Everything outside this folder also runs in a browser. */
export { sha256 } from "./hash.js";
export { loadProject, type FontRef, type LoaderIO } from "./load.js";
/** What opens the fonts for `LoaderIO.fonts`. It is loaded when it is asked for. */
export const fontTools = (): Promise<typeof import("./fonts.js")> => import("./fonts.js");
