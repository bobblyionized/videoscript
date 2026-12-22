/**
 * The engine's version, in a module of its own with nothing of the browser in
 * it: Node code (the export cache, the command line) imports it from
 * "@videoscript/engine/version" without loading anything that draws.
 *
 * It is part of every export segment's key: change it whenever the same recipe
 * would draw differently, or its picture would be handed to the encoder
 * differently.
 */
export const ENGINE_VERSION = "0.0.10";
