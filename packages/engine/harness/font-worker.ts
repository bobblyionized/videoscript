// A Worker for the browser tests: it loads the bundled fonts into its own font
// set, the way the engine's Worker will, and answers with the faces it has and
// the box it measures for a text. Started by vsFontsInWorker in harness.ts.

import { loadFonts, textBox } from "@videoscript/engine";
import type { RGBA, TextSpec } from "@videoscript/lang";

interface Request {
  spec: TextSpec<RGBA>;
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
  const { spec, baseUrl } = event.data;
  try {
    await loadFonts(baseUrl);
    scope.postMessage({
      fonts: [...scope.fonts].map((font) => ({ family: unquoted(font.family), weight: font.weight, style: font.style, status: font.status })),
      box: textBox(spec),
      error: "",
    });
  } catch (err) {
    scope.postMessage({ fonts: [], box: { width: 0, height: 0 }, error: err instanceof Error ? err.message : String(err) });
  }
};
