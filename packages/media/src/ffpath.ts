import { resolve, toNamespacedPath } from "node:path";

/**
 * A file on this machine as FFmpeg and ffprobe are to be given it.
 *
 * "file:" and an absolute path pin them to that file: without it a name such
 * as "concat:a.png" selects another protocol, and "-i.png" is an option.
 *
 * On Windows the path is in its extended form, `\\?\C:\…`, or
 * `\\?\UNC\server\share\…` for a project on a share. A program that is given a
 * plain path cannot go past 260 characters, and ffprobe gives up far earlier.
 * It is always given like this, and not only when it is long, so that there is
 * one way and every run tests it. No message repeats it: `complaint` takes it
 * out of what FFmpeg says.
 */
export const ffFile = (path: string): string => `file:${toNamespacedPath(resolve(path))}`;
