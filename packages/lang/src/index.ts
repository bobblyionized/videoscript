/** Videoscript language: timeline types, easings, and (as the milestone proceeds) the parser and compiler. */
export const LANG_VERSION = "0.0.2";

export * from "./timeline/ir.js";
export { DEFAULT_EASE, EASINGS, evalEase } from "./timeline/easing.js";
export { evalTrack } from "./timeline/tracks.js";
export { BUNDLED_FONTS, type BundledFont } from "./timeline/fonts.js";
