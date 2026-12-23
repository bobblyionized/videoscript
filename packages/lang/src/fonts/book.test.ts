import { readFileSync } from "node:fs";
import { brotliCompressSync, constants } from "node:zlib";
import { create, type Font } from "fontkit";
import { describe, expect, it } from "vitest";
import { busy } from "../testing.js";
import { flattenPath } from "../timeline/path.js";
import { FontProblem, joinBooks, openFontFile, openFonts } from "./index.js";
import { outlineData, type FontCommand } from "./outline.js";
import type { FontFace } from "./types.js";

const file = (name: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../../engine/assets/fonts/${name}`, import.meta.url)));
const FILES = [
  { family: "Inter", bytes: file("Inter-Variable.ttf") },
  { family: "Anton", bytes: file("Anton-Regular.ttf") },
  { family: "Instrument Serif", bytes: file("InstrumentSerif-Regular.ttf") },
  { family: "JetBrains Mono", bytes: file("JetBrainsMono-Variable.ttf") },
];
const book = openFonts(FILES);
const face = (family: string, weight = 400, size = 100): FontFace => book.face(family, weight, size)!;

const outlineOf = (f: FontFace, char: string): string => f.outline(f.shape(char)[0]!.glyph).d;
const widthOf = (f: FontFace, text: string, options = {}): number => f.shape(text, options).reduce((sum, g) => sum + g.advance, 0);
const contours = (d: string): number => (d.match(/M/g) ?? []).length;

/** The outline as the font has it, with its overlaps, read past the code under test. */
function ownOutline(family: string, weight: number, char: string): string {
  const font = create(FILES.find((f) => f.family === family)!.bytes) as Font;
  const axes = Object.keys(font.variationAxes);
  const varied = axes.length === 0 ? font : font.getVariation({ wght: weight, ...(axes.includes("opsz") ? { opsz: 32 } : {}) });
  const k = 1000 / font.unitsPerEm;
  const name: Record<string, string> = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" };
  return varied.glyphForCodePoint(char.codePointAt(0)!).path.commands.map(({ command, args }) => `${name[command]} ${args.map((v, i) => (i % 2 === 0 ? v * k : -v * k)).join(" ")}`).join(" ");
}

type Rule = "nonzero" | "evenodd";

/** Where a letter is filled along a row: with overlaps counted once (nonzero), or with every second layer left out (evenodd). */
function filledAt(lines: [number, number][][], y: number, rule: Rule): [number, number][] {
  const cuts = lines.flatMap((points) => points.flatMap(([x1, y1], k): [number, number][] => {
    const [x0, y0] = points[(k + points.length - 1) % points.length]!;
    return y0 > y === y1 > y ? [] : [[x0 + ((y - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1]];
  })).sort((a, b) => a[0] - b[0]);
  let winding = 0;
  return cuts.flatMap(([x, way], k): [number, number][] => {
    winding += way;
    return k + 1 < cuts.length && (rule === "nonzero" ? winding !== 0 : k % 2 === 0) ? [[x, cuts[k + 1]![0]]] : [];
  });
}

/** How far two ways of filling a letter disagree, as a part of its width, over many rows. */
function disagree([a, ruleA]: [string, Rule], [b, ruleB]: [string, Rule]): number {
  const [linesA, linesB] = [a, b].map((d) => flattenPath(d, 1).map((line) => line.points)) as [[number, number][][], [number, number][][]];
  const [xs, ys] = [0, 1].map((i) => linesA.flat().map((p) => p[i]!)) as [number[], number[]];
  const [top, bottom, rows] = [Math.min(...ys), Math.max(...ys), 61];
  const long = (spans: [number, number][]): number => spans.reduce((sum, [from, to]) => sum + to - from, 0);
  let off = 0;
  for (let i = 0; i < rows; i++) {
    const y = top + ((i + 0.5) / rows) * (bottom - top);
    const [own, other] = [filledAt(linesA, y, ruleA), filledAt(linesB, y, ruleB)];
    const both = own.flatMap(([from, to]) => other.map(([f, t]): [number, number] => [Math.max(from, f), Math.max(from, f, Math.min(to, t))]));
    off += long(own) + long(other) - 2 * long(both);
  }
  return off / rows / (Math.max(...xs) - Math.min(...xs));
}

describe("the outline of a letter", () => {
  it("is one line around what is drawn, where the font lays strokes over each other", () => {
    expect(contours(outlineOf(face("Inter", 700), "A"))).toBe(2); // the letter and its hole
    expect(contours(outlineOf(face("Inter", 700), "t"))).toBe(1);
    expect(contours(outlineOf(face("JetBrains Mono", 400), "A"))).toBe(2);
  });

  it("runs the way that the font runs, merged or not", () => {
    // Letters are filled together. Where two of them meet that run opposite ways, there would be a hole.
    const square = (x: number, y: number): FontCommand[] => [
      { command: "moveTo", args: [x, y] }, { command: "lineTo", args: [x + 400, y] }, { command: "lineTo", args: [x + 400, y + 400] }, { command: "lineTo", args: [x, y + 400] }, { command: "closePath", args: [] },
    ];
    const back = (commands: FontCommand[]): FontCommand[] => {
      const points = commands.filter((c) => c.args.length > 0).map((c) => c.args).reverse();
      return [...points.map((args, i): FontCommand => ({ command: i === 0 ? "moveTo" : "lineTo", args })), { command: "closePath", args: [] }];
    };
    const area = (d: string): number => flattenPath(d, 1).reduce((sum, { points }) => sum + points.reduce((part, [x, y], i) => {
      const [u, v] = points[(i + 1) % points.length]!;
      return part + (x * v - u * y) / 2;
    }, 0), 0);
    const [one, other] = [square(0, 0), square(200, 200)];
    for (const turned of [(c: FontCommand[]) => c, back]) {
      const [own, merged] = [outlineData(turned(one), 1000), outlineData([...turned(one), ...turned(other)], 1000)];
      expect(contours(merged)).toBe(1);
      expect(Math.abs(area(own))).toBeCloseTo(160_000, 0);
      expect(Math.abs(area(merged))).toBeCloseTo(280_000, 0);
      expect(Math.sign(area(merged))).toBe(Math.sign(area(own)));
    }
  });

  it("keeps the font's own curves where nothing overlaps", () => {
    const o = outlineOf(face("Inter", 700), "O");
    expect(contours(o)).toBe(2);
    expect(o).toMatch(/[QC]/);
  });

  it("covers what the font's own outline covers, and nothing twice", () => {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&@$%?!#*()[]{}<>/\\|_-+=~^;:,.'\"Ééñçøßæ";
    const wrong: string[] = [];
    for (const { family } of FILES) {
      for (const weight of family === "Inter" || family === "JetBrains Mono" ? [400, 800] : [400]) {
        for (const char of letters) {
          const d = outlineOf(face(family, weight), char);
          const off = [disagree([ownOutline(family, weight, char), "nonzero"], [d, "nonzero"]), disagree([d, "nonzero"], [d, "evenodd"])];
          if (Math.max(...off) > 0.001) wrong.push(`${family} ${weight} ${char}: ${off.map((v) => v.toFixed(4)).join(" ")}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("is written 1000 units to the font size, downwards, from the baseline", () => {
    const ys = flattenPath(outlineOf(face("Inter", 700), "H")).flatMap((l) => l.points.map((p) => p[1]));
    expect(Math.max(...ys)).toBe(0);
    expect(Math.min(...ys)).toBeCloseTo(-1000 * face("Inter", 700).capHeight, 0);
  });

  it("has a key that says exactly what is drawn", () => {
    const key = (f: FontFace, char: string): string => f.outline(f.shape(char)[0]!.glyph).key;
    expect(key(face("Inter", 700), "H")).toMatch(/^Inter:700:\d+:[0-9a-f]{8}$/);
    expect(key(face("Anton", 700), "H")).toMatch(/^Anton:400:/); // it has one weight, whatever is asked for
    expect(new Set([key(face("Inter", 700), "H"), key(face("Inter", 700), "I"), key(face("Inter", 600), "H"), key(face("Inter", 700, 14), "H")]).size).toBe(4);
    expect(key(openFonts(FILES).face("Inter", 700, 100)!, "H")).toBe(key(face("Inter", 700), "H"));
  });

  it("is empty for a space", () => expect(outlineOf(face("Inter"), " ")).toBe(""));
});

describe("shaping", () => {
  it("knows how wide letters are, and that some pairs stand closer", () => {
    const f = face("Inter", 700);
    expect(widthOf(f, "Halo One")).toBeCloseTo(4.206, 3); // 420.6 px at 100 px in Edge
    expect(widthOf(f, "AV")).toBeLessThan(widthOf(f, "A") + widthOf(f, "V") - 0.05);
  });

  it("finds a weight between the named ones", () => {
    expect(widthOf(face("Inter", 650), "H")).toBeGreaterThan(widthOf(face("Inter", 400), "H"));
    expect(widthOf(face("Inter", 650), "H")).toBeLessThan(widthOf(face("Inter", 900), "H"));
    expect(face("Inter", 5000).weight).toBe(900);
    expect(face("Inter", 5000)).toBe(face("Inter", 900));
  });

  it("draws small text with the wider letters that Inter has for it, as a browser does", () => {
    expect(widthOf(face("Inter", 700, 14), "Halo One")).toBeCloseTo(4.4375, 3);
    expect(widthOf(face("Inter", 700, 20), "Halo One")).toBeCloseTo(4.3604, 3);
    expect(face("Inter", 700, 8)).toBe(face("Inter", 700, 14));
    expect(face("Inter", 700, 300)).toBe(face("Inter", 700, 32));
    expect(face("JetBrains Mono", 700, 300)).toBe(face("JetBrains Mono", 700, 12));
  });

  it("says which characters a glyph stands for", () => {
    const spans = (f: FontFace, text: string, options = {}): [number, number][] => f.shape(text, options).map((g) => [g.at, g.length]);
    expect(spans(face("Anton"), "fig")).toEqual([[0, 2], [2, 1]]);
    expect(spans(face("Anton"), "a ffi b")).toEqual([[0, 1], [1, 1], [2, 3], [5, 1], [6, 1]]);
    expect(spans(face("Inter"), "\u00e9a")).toEqual([[0, 1], [1, 1]]);
    expect(spans(face("Inter"), "x\u0301a")).toEqual([[0, 1], [1, 1], [2, 1]]);
    expect(spans(face("Inter"), "->x")).toEqual([[0, 2], [2, 1]]);
  });

  it("joins no letters in text that is spaced out, as a browser does not either", () => {
    expect(face("Anton").shape("fi", { spaced: true })).toHaveLength(2);
    expect(face("Inter").shape("->", { spaced: true })).toHaveLength(2);
  });

  it.each(FILES.map((f) => f.family))("has figures of one width when asked, in %s", (family) => {
    const f = face(family);
    const widths = f.shape("0123456789", { tabular: true }).map((g) => g.advance);
    expect(new Set(widths).size).toBe(1);
    // As wide as the widest of them, so that none runs into the next.
    if (family !== "Inter") expect(widths[0]).toBeCloseTo(Math.max(...[..."0123456789"].map((char) => widthOf(f, char))), 9);
    if (family !== "JetBrains Mono") expect(new Set(f.shape("0123456789").map((g) => g.advance)).size).toBeGreaterThan(1);
  });

  it("stands a narrow figure in the middle of its place, in a font that has no figures for tables", () => {
    const f = face("Anton");
    const [plain, wide] = [f.shape("1")[0]!, f.shape("8", { tabular: true })[0]!];
    const [one] = f.shape("1", { tabular: true });
    expect(plain.advance).toBeLessThan(0.8 * wide.advance);
    expect(one).toMatchObject({ glyph: plain.glyph, advance: wide.advance, dx: expect.closeTo((wide.advance - plain.advance) / 2, 9) as number });
  });

  it.each(FILES.map((f) => f.family))("moves nothing in %s when one figure takes the place of another", (family) => {
    // Neighbours are kerned to each other, and a figure that changes would pull at what stands around it.
    const places = (text: string): number[] => {
      let x = 0;
      return face(family).shape(text, { tabular: true }).map((g) => (x += g.advance) - g.advance);
    };
    for (const pattern of ["#.# T#", "$#,#", "A#V#", "#%"]) {
      const at = places(pattern.replaceAll("#", "0"));
      for (const figure of "123456789") places(pattern.replaceAll("#", figure)).forEach((x, i) => expect(x).toBeCloseTo(at[i]!, 9));
    }
  });

  it("knows what it cannot draw, and leaves it out", () => {
    const f = face("Inter");
    expect([..."A\u00e9 \u00a0\u200d\ufe0f\u4e2d"].map((c) => f.has(c))).toEqual([true, true, true, true, true, true, false]);
    expect(f.has("\u{1f600}")).toBe(false);
    expect(face("Anton").has("\u03a9")).toBe(face("Anton").shape("\u03a9").length === 1);
    expect(f.shape("a\u4e2d\u{1f600}b").map((g) => [g.at, g.length])).toEqual([[0, 1], [4, 1]]);
    expect(f.shape("")).toEqual([]);
  });

  it("says so at once when it is asked again, as it is for each letter of a piece on every save", () => {
    const letters = [..."the quick brown fox"];
    const began = busy();
    for (let i = 0; i < 2000; i++) for (const char of letters) face("Inter").has(char);
    // Laid out each time, these 38,000 take several seconds.
    expect(busy() - began).toBeLessThan(1000);
  });

  it("reads from left to right whatever the script", () => {
    const at = face("Inter").shape("a\u0627\u0644b").map((g) => g.at);
    expect(at).toEqual([0, 3]);
  });
});

describe("a font", () => {
  it("says where a line of it stands", () => {
    const { ascent, descent, capHeight } = face("Inter", 700);
    expect([ascent, descent, capHeight]).toEqual([0.96875, expect.closeTo(0.2412, 4), expect.closeTo(0.7275, 4)]);
    expect(face("Anton").capHeight).toBeGreaterThan(0.8);
  });

  it("goes by the name it is given, or else by its own", () => {
    expect(openFonts([{ family: "assets/Mine.ttf", bytes: FILES[1]!.bytes }]).families).toEqual(["assets/Mine.ttf"]);
    expect(openFonts([{ bytes: FILES[1]!.bytes }]).families).toEqual(["Anton"]);
    expect(book.families).toEqual(["Inter", "Anton", "Instrument Serif", "JetBrains Mono"]);
    expect(book.face("Comic Sans MS", 400, 100)).toBeNull();
    expect(book.face("constructor", 400, 100)).toBeNull();
  });

  it("is known by what is in its files, and by their names and their order", () => {
    expect(openFonts(FILES.map((f) => ({ ...f, bytes: f.bytes.slice() }))).key).toBe(book.key);
    const [inter, anton] = FILES as [(typeof FILES)[0], (typeof FILES)[0]];
    const one = openFonts([anton]).key;
    expect(openFonts([{ ...anton, family: "Mine" }]).key).not.toBe(one);
    expect(openFonts([{ ...anton, bytes: inter.bytes }]).key).not.toBe(one);
    expect(openFonts([anton, inter]).key).not.toBe(openFonts([inter, anton]).key);
    // One byte of the table that nothing is drawn from.
    const touched = anton.bytes.slice();
    touched[touched.length - 1]! ^= 1;
    expect(openFonts([{ ...anton, bytes: touched }]).key).not.toBe(one);
  });

  it("can be put together with others, the first having a name that two have", () => {
    const [inter, anton, serif] = FILES as [(typeof FILES)[0], (typeof FILES)[0], (typeof FILES)[0]];
    const [a, b] = [openFonts([inter, anton]), openFonts([{ family: "Mine", bytes: serif.bytes }, { family: "Inter", bytes: anton.bytes }])];
    const both = joinBooks([a, b]);
    expect(both.families).toEqual(["Inter", "Anton", "Mine"]);
    expect(both.face("Inter", 400, 100)).toBe(a.face("Inter", 400, 100));
    expect(both.face("Mine", 400, 100)).toBe(b.face("Mine", 400, 100));
    expect(both.face("Other", 400, 100)).toBeNull();
    expect(joinBooks([a, b]).key).toBe(both.key);
    expect(joinBooks([b, a]).key).not.toBe(both.key);
    expect(joinBooks([]).face("Inter", 400, 100)).toBeNull();
  });

  it("tells whoever brought a file that cannot be used why, and never fails on one that is damaged", () => {
    const [inter, anton, serif, mono] = FILES.map((f) => f.bytes) as [Uint8Array, Uint8Array, Uint8Array, Uint8Array];
    const why = (bytes: Uint8Array): string => {
      try {
        openFontFile("mine.ttf", bytes);
        return "fine";
      } catch (err) {
        expect(err).toBeInstanceOf(FontProblem);
        return (err as FontProblem).reason;
      }
    };
    for (const bytes of [inter, anton, serif, mono]) expect(why(bytes)).toBe("fine");
    const none = "it is not a font that can be read here, which are TTF, OTF, WOFF and WOFF2";
    expect(why(new Uint8Array(0))).toBe("the file is empty");
    expect(why(new TextEncoder().encode("not a real font, but a file with a font's name"))).toBe(none);
    expect(why(anton.slice(0, 40_000))).toBe("the file is cut short");
    // Bytes of a table's own version, of a list's length, of an offset: anything can be wrong in any place.
    let seed = 7;
    const random = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
    const said = new Set<string>();
    for (let k = 0; k < 120; k++) {
      const bytes = [anton, serif, mono][k % 3]!.slice();
      for (let hits = 1 + Math.floor(random() * 30); hits > 0; hits--) bytes[Math.floor(random() * (k % 2 === 0 ? bytes.length : 4000))] = Math.floor(random() * 256);
      const reason = why(bytes);
      said.add(reason);
      if (reason !== "fine") continue;
      const mine = openFontFile("mine.ttf", bytes).face("mine.ttf", 700, 100)!;
      for (const char of "Halo fi \u00e93") mine.has(char);
      expect(() => mine.shape("Halo One fi 3.14 \u00e9 \u0416").forEach((g) => mine.outline(g.glyph)), `file ${k}`).not.toThrow();
    }
    expect([...said].sort()).toEqual(["fine", none, "the file is cut short", "the file is damaged"].sort());
  }, 60_000);

  it("can be a WOFF2 file", () => {
    const packed = openFonts([{ family: "Anton", bytes: woff2(FILES[1]!.bytes) }]).face("Anton", 400, 100)!;
    expect(widthOf(packed, "Halo One")).toBe(widthOf(face("Anton"), "Halo One"));
    expect(outlineOf(packed, "g")).toBe(outlineOf(face("Anton"), "g"));
  });

  it.each([
    ["is not a font", new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])],
    ["is empty", new Uint8Array(0)],
    ["is cut short", FILES[1]!.bytes.slice(0, 5000)],
  ])("that %s is an error that says which file", (_, bytes) => {
    expect(() => {
      const f = openFonts([{ family: "assets/broken.ttf", bytes }]).face("assets/broken.ttf", 400, 100)!;
      f.outline(f.shape("a")[0]!.glyph);
    }).toThrow(/assets\/broken\.ttf/);
  });
});

/** Packs a TrueType font as WOFF2 without the format's own rearranging of outlines, which it allows. */
function woff2(ttf: Uint8Array): Uint8Array {
  const view = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  const count = view.getUint16(4);
  const base128 = (n: number): number[] => (n < 128 ? [n] : [...base128(n >>> 7).map((b) => b | 128), n & 127]);
  const directory: number[] = [];
  const tables: Uint8Array[] = [];
  for (let i = 0; i < count; i++) {
    const at = 12 + 16 * i;
    const tag = [0, 1, 2, 3].map((k) => view.getUint8(at + k));
    const name = String.fromCharCode(...tag);
    const [offset, length] = [view.getUint32(at + 8), view.getUint32(at + 12)];
    // Tag 63 is "written out"; version 3 says that glyf and loca are as they were.
    directory.push(63 | (name === "glyf" || name === "loca" ? 3 << 6 : 0), ...tag, ...base128(length));
    tables.push(ttf.slice(offset, offset + length));
  }
  const data = brotliCompressSync(Buffer.concat(tables), { params: { [constants.BROTLI_PARAM_QUALITY]: 1 } });
  const head = new DataView(new ArrayBuffer(48));
  head.setUint32(0, 0x774f4632);
  head.setUint32(4, view.getUint32(0));
  head.setUint32(8, 48 + directory.length + data.length);
  head.setUint16(12, count);
  head.setUint32(16, ttf.length);
  head.setUint32(20, data.length);
  return new Uint8Array(Buffer.concat([new Uint8Array(head.buffer), new Uint8Array(directory), data]));
}
