/**
 * Whether a path as it is written in a script leads to another machine:
 * `//host/share/a.png`, `\\host\share\a.png`, `\\?\UNC\…` and
 * `file://host/a.png`.
 *
 * It has to be asked of the path as written, before anything else is done with
 * it: on Windows only asking whether such a file is there connects to the
 * host, and tells it who the user is. A project that lives on a share is not
 * meant: what its script names is written from the script's own folder.
 */
export function isNetworkPath(written: string): boolean {
  return /^(?:[\\/]{2}|file:[\\/]{2}[^\\/])/i.test(written);
}

/** Whether a font is given as the file it is in, and not as the name of a family. */
export function isFontFile(name: string): boolean {
  return /\.(?:ttf|otf|ttc|woff2?)$/i.test(name);
}
