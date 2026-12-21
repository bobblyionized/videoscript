import { BUNDLED_FONTS, type BundledFont } from "@videoscript/lang";

/**
 * The fonts the engine ships and draws text in. The files are in
 * `assets/fonts`, each beside its licence (the SIL Open Font License), and are
 * served to the engine from wherever its host puts them.
 *
 * Nothing is ever synthesized. A browser asked for a weight a font does not
 * have fakes it by smearing the letters wider, unless the font is registered as
 * covering that weight: so each face is registered with a weight range, and
 * the browser picks the nearest weight inside it and draws that, as it is.
 */

interface Face {
  file: string;
  /**
   * The range of the file's weight axis ("wght" in its "fvar" table), or null
   * for a static font, which has one weight and is registered as every weight
   * so that it is the answer to any of them.
   */
  weights: readonly [number, number] | null;
}

const FACES: Record<BundledFont, Face> = {
  "Inter": { file: "Inter-Variable.ttf", weights: [100, 900] },
  "Anton": { file: "Anton-Regular.ttf", weights: null },
  "Instrument Serif": { file: "InstrumentSerif-Regular.ttf", weights: null },
  "JetBrains Mono": { file: "JetBrainsMono-Variable.ttf", weights: [100, 800] },
};

/** Every weight CSS has: what a static font is registered for. */
const ANY_WEIGHT: readonly [number, number] = [1, 1000];

/** Family to file name, one entry for every name in `BUNDLED_FONTS`. */
export const FONT_FILES: Record<string, string> = Object.fromEntries(BUNDLED_FONTS.map((family) => [family, FACES[family].file]));

/**
 * Family to the weights it is registered for, lowest and highest: the range a
 * variable font really has, and 1 to 1000 for a static one.
 */
export const FONT_WEIGHTS: Record<string, readonly [number, number]> = Object.fromEntries(
  BUNDLED_FONTS.map((family) => [family, FACES[family].weights ?? ANY_WEIGHT]),
);

/** What has been registered in each font set, by family. A failed load is forgotten, so it can be tried again. */
const registered = new WeakMap<FontFaceSet, Map<string, Promise<void>>>();

let generation = 0;

/**
 * A number that changes whenever `loadFonts` has finished registering fonts.
 * Whatever was measured under an earlier number may have been measured in a
 * fallback font, and is to be measured again.
 */
export function fontsGeneration(): number {
  return generation;
}

/** The font set of this page or this Worker. */
function ownFontSet(): FontFaceSet {
  const scope = globalThis as { document?: { fonts?: FontFaceSet }; fonts?: FontFaceSet };
  const set = scope.document?.fonts ?? scope.fonts;
  if (!set) throw new Error("there is no font set here to register fonts in (not a page and not a Worker?)");
  return set;
}

/** `baseUrl` as an absolute address that ends in a slash, so that file names resolve inside it. */
function directory(baseUrl: string): URL {
  const here = (globalThis as { location?: { href?: string } }).location?.href;
  return new URL(baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`, here);
}

async function register(family: BundledFont, base: URL, target: FontFaceSet): Promise<void> {
  const face = FACES[family];
  const url = new URL(encodeURIComponent(face.file), base).href;
  const [lightest, heaviest] = face.weights ?? ANY_WEIGHT;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    // From the bytes, not from the address: the font is parsed here and now, and a file that is not a font fails here.
    const font = new FontFace(family, await response.arrayBuffer(), { weight: `${lightest} ${heaviest}`, style: "normal" });
    await font.load();
    target.add(font);
  } catch (err) {
    throw new Error(`could not load the font ${family} from ${url}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/**
 * Registers every bundled font, fetched from `baseUrl` (a directory holding
 * the files of `FONT_FILES`; relative to the page or the Worker when it is not
 * absolute), in `target`: by default the page's font set, or the Worker's when
 * called in one. Resolves when all of them can be drawn with. Wait for it
 * before measuring or drawing any text.
 *
 * A family already registered in `target` is left alone, so calling this again
 * costs nothing. When a font cannot be loaded the promise rejects, naming it;
 * the others stay registered, and a later call tries the failed ones again.
 */
export function loadFonts(baseUrl: string, target?: FontFaceSet): Promise<void> {
  let set: FontFaceSet;
  let base: URL;
  try {
    set = target ?? ownFontSet();
    base = directory(baseUrl);
  } catch (err) {
    return Promise.reject(err instanceof Error ? err : new Error(String(err)));
  }
  let families = registered.get(set);
  if (!families) {
    families = new Map();
    registered.set(set, families);
  }
  const known = families;
  const loads = BUNDLED_FONTS.map((family) => {
    let load = known.get(family);
    if (!load) {
      const started = register(family, base, set);
      started.catch(() => {
        if (known.get(family) === started) known.delete(family);
      });
      known.set(family, started);
      load = started;
    }
    return load;
  });
  return Promise.allSettled(loads).then((results) => {
    // Whatever was measured before these arrived was measured in a fallback.
    generation++;
    const failures = results.flatMap((r) => (r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : String(r.reason)] : []));
    if (failures.length > 0) throw new Error(failures.join("; "));
  });
}
