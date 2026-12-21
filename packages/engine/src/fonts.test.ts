import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BUNDLED_FONTS } from "@videoscript/lang";
import { describe, expect, test } from "vitest";
import { FONT_FILES, FONT_WEIGHTS, fontsGeneration, loadFonts } from "./fonts.js";

// The table of bundled fonts against the files it names. Loading them into a browser is
// tested in one: tests/browser/text.spec.ts.

const FONTS = fileURLToPath(new URL("../assets/fonts/", import.meta.url));

/** The tables of an OpenType file: tag to offset. */
function tables(file: Buffer): Map<string, number> {
  const found = new Map<string, number>();
  const count = file.readUInt16BE(4);
  for (let i = 0; i < count; i++) {
    const entry = 12 + i * 16;
    found.set(file.toString("latin1", entry, entry + 4), file.readUInt32BE(entry + 8));
  }
  return found;
}

/** The variation axes of a font file, tag to [lowest, highest]; empty for a static font. */
function axes(file: Buffer): Record<string, [number, number]> {
  const fvar = tables(file).get("fvar");
  if (fvar === undefined) return {};
  const first = fvar + file.readUInt16BE(fvar + 4);
  const count = file.readUInt16BE(fvar + 8);
  const size = file.readUInt16BE(fvar + 10);
  const fixed = (at: number) => file.readInt32BE(at) / 65536;
  const found: Record<string, [number, number]> = {};
  for (let i = 0; i < count; i++) {
    const axis = first + i * size;
    found[file.toString("latin1", axis, axis + 4)] = [fixed(axis + 4), fixed(axis + 12)];
  }
  return found;
}

describe("the bundled fonts", () => {
  test("every bundled family has a file, and nothing else is listed", () => {
    expect(Object.keys(FONT_FILES)).toEqual([...BUNDLED_FONTS]);
    expect(Object.keys(FONT_WEIGHTS)).toEqual([...BUNDLED_FONTS]);
    expect(new Set(Object.values(FONT_FILES)).size).toBe(BUNDLED_FONTS.length);
    for (const family of BUNDLED_FONTS) {
      const file = FONT_FILES[family]!;
      expect(file, family).toMatch(/^[A-Za-z]+-(Variable|Regular)\.ttf$/);
      expect(existsSync(join(FONTS, file)), file).toBe(true);
      // A TrueType file, not a page saying where to find one.
      expect(readFileSync(join(FONTS, file)).readUInt32BE(0), file).toBe(0x00010000);
    }
  });

  test("every font file is listed and sits beside its licence", () => {
    const present = readdirSync(FONTS);
    const fonts = present.filter((name) => name.endsWith(".ttf")).sort();
    expect(fonts).toEqual(Object.values(FONT_FILES).sort());
    for (const font of fonts) {
      const licence = `${font.split("-")[0]}-OFL.txt`;
      expect(present, font).toContain(licence);
      const text = readFileSync(join(FONTS, licence), "utf8");
      expect(text, licence).toMatch(/SIL Open Font License, Version 1\.1/);
      expect(text, licence).toMatch(/^Copyright \d{4}/);
    }
    expect(present.filter((name) => !name.endsWith(".ttf") && !name.endsWith("-OFL.txt"))).toEqual([]);
  });

  test("each family is registered for the weights its file really has", () => {
    for (const family of BUNDLED_FONTS) {
      const weight = axes(readFileSync(join(FONTS, FONT_FILES[family]!))).wght;
      // A variable font by the range of its weight axis; a static one, which has no axis, for every weight.
      expect(FONT_WEIGHTS[family], family).toEqual(weight ?? [1, 1000]);
    }
    // As they stand today.
    expect(FONT_WEIGHTS).toEqual({ "Inter": [100, 900], "Anton": [1, 1000], "Instrument Serif": [1, 1000], "JetBrains Mono": [100, 800] });
  });
});

describe("loadFonts", () => {
  test("where there is no font set it says so, as a rejection", async () => {
    // Vitest runs in Node: no page, no Worker.
    const before = fontsGeneration();
    await expect(loadFonts("/fonts")).rejects.toThrow(/no font set/);
    expect(fontsGeneration()).toBe(before);
  });

  test("an address it cannot make absolute is a rejection too, not a throw", async () => {
    const target = { add: () => undefined } as unknown as FontFaceSet;
    await expect(loadFonts("fonts", target)).rejects.toThrow();
  });
});
