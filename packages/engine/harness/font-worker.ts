// A Worker for the browser tests: it loads the bundled fonts into its own font
// set, the way the engine's Worker will, and answers with the faces it has and
// how wide it measures a line. Started by vsFontsInWorker in harness.ts.

import { loadFonts } from "@videoscript/engine";
import { widthOf } from "./measure.js";

interface Request {
  line: string;
  font: string;
  baseUrl: string;
}

/** The Worker's own scope: its font set, and its way back to the page. */
const scope = globalThis as unknown as {
  fonts: Iterable<FontFace>;
  postMessage(message: unknown): void;
  onmessage: ((event: MessageEvent<Request>) => void) | null;
};

const unquoted = (family: string): string => family.replace(/^["']|["']$/g, "");

scope.onmessage = async (event) => {
  const { line, font, baseUrl } = event.data;
  try {
    await loadFonts(baseUrl);
    scope.postMessage({
      fonts: [...scope.fonts].map((font) => ({ family: unquoted(font.family), weight: font.weight, style: font.style, status: font.status })),
      width: widthOf(line, font),
      error: "",
    });
  } catch (err) {
    scope.postMessage({ fonts: [], width: 0, error: err instanceof Error ? err.message : String(err) });
  }
};
