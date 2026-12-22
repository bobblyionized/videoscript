/** Fonts from the disk. It is read when a script has a text (`fontTools`): what opens fonts takes longer to load than all the rest of the language. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { openFonts } from "../fonts/book.js";
import type { FontBook } from "../fonts/types.js";
import { BUNDLED_FONTS, FONT_FILES } from "../timeline/fonts.js";

export { FontProblem, joinBooks, openFontFile } from "../fonts/book.js";

const books = new Map<string, FontBook>();

/** The fonts that come with Videoscript, from the folder their files are in. The files are read once for each process. */
export function bundledFonts(folder: string): FontBook {
  let book = books.get(folder);
  if (book === undefined) books.set(folder, (book = openFonts(BUNDLED_FONTS.map((family) => ({ family, bytes: readFileSync(join(folder, FONT_FILES[family])) })))));
  return book;
}
