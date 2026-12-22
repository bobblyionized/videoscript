/**
 * What the first bytes of a picture file say, read here and not by ffprobe:
 *
 *   which kind it is. A browser goes by the bytes and never by the name, and so
 *   does this, or a text file called `a.png` would be a picture;
 *   how large it is, for the two kinds the ffprobe we have cannot tell: an AVIF,
 *   and a WebP that moves;
 *   which way up it is drawn.
 *
 * Everything here is a function of the bytes it is given, throws for nothing
 * they say, and takes a file that contradicts itself for a damaged one.
 */

/** The kinds that Edge and Chrome decode with `createImageBitmap`, and two that are only known here to be refused by name. */
export type PictureKind = "png" | "jpeg" | "gif" | "bmp" | "ico" | "webp" | "avif" | "heic" | "svg";

/** How much of a file is enough. The sizes come first in every kind, and the EXIF block of a JPEG before its picture data. */
export const HEAD_BYTES = 256 * 1024;

export interface Size {
  width: number;
  height: number;
}

const HEIC_BRANDS = ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"];

const text = (head: Buffer, from: number, to: number): string => head.toString("latin1", from, to);

/** The kind of picture a file is by its first bytes; `null` when it is none of those. */
export function pictureKind(head: Buffer): PictureKind | null {
  if (text(head, 0, 8) === "\x89PNG\r\n\x1a\n") return "png";
  // A JPEG-LS starts in the same way, and what comes next tells it apart. Browsers do not decode it.
  if (text(head, 0, 3) === "\xff\xd8\xff") return head[3] === 0xf7 ? null : "jpeg";
  if (/^GIF8[79]a/.test(text(head, 0, 6))) return "gif";
  if (text(head, 0, 2) === "BM") return "bmp";
  if (text(head, 0, 4) === "\0\0\x01\0") return "ico";
  if (text(head, 0, 4) === "RIFF" && text(head, 8, 12) === "WEBP") return "webp";
  if (text(head, 4, 8) === "ftyp") {
    // The brand of the file, its version, and then every other brand it can be read as.
    const brands: string[] = text(head, 8, Math.min(head.length, 256, head.readUInt32BE(0))).match(/.{4}/gs) ?? [];
    if (brands.includes("avif") || brands.includes("avis")) return "avif";
    return HEIC_BRANDS.includes(brands[0] ?? "") ? "heic" : null;
  }
  // An SVG may start with a mark, a declaration, comments and a document type. A page that has a drawing in it is not one.
  const markup = head.toString("utf8", 0, 8192).replace(/^\uFEFF?\s*(?:<\?.*?\?>\s*|<!--.*?-->\s*|<!DOCTYPE\s+svg[^>]*>\s*)*/s, "");
  return /^<(?:\w+:)?svg[\s>/]/.test(markup) ? "svg" : null;
}

/** The size of a WebP, still or moving; `null` when it is damaged. `bytes` is the length of the whole file. */
export function webpSize(head: Buffer, bytes: number): Size | null {
  if (head.length < 30 || head.readUInt32LE(4) + 8 > bytes) return null;
  switch (text(head, 12, 16)) {
    case "VP8X":
      return { width: head.readUIntLE(24, 3) + 1, height: head.readUIntLE(27, 3) + 1 };
    case "VP8L": {
      const bits = head.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    case "VP8 ":
      return some({ width: head.readUInt16LE(26) & 0x3fff, height: head.readUInt16LE(28) & 0x3fff });
    default:
      return null;
  }
}

const some = (size: Size): Size | null => (size.width > 0 && size.height > 0 ? size : null);

interface Box {
  type: string;
  /** Where its content starts, and where it ends. */
  from: number;
  to: number;
}

/** The boxes between two places of a file of the MP4 family; `null` when one of them does not fit there. */
function boxes(head: Buffer, from: number, to: number): Box[] | null {
  const found: Box[] = [];
  let at = from;
  // One that begins after the bytes at hand is not needed: what is looked for here comes first.
  while (at < to && at + 16 <= head.length) {
    let size = head.readUInt32BE(at);
    let header = 8;
    if (size === 1) {
      size = Number(head.readBigUInt64BE(at + 8));
      header = 16;
    } else if (size === 0) size = to - at; // to the end
    if (size < header || at + size > to) return null;
    found.push({ type: text(head, at + 4, at + 8), from: at + header, to: at + size });
    at += size;
  }
  return found;
}

/**
 * The size an AVIF is drawn at; `null` when it is damaged. The file is a list
 * of items with a table of properties, and the picture is the item the file
 * calls primary: the size and the turn are properties of that one, while a
 * thumbnail, or a tile of a large picture, has others.
 */
export function avifSize(head: Buffer, bytes: number): Size | null {
  try {
    const inside = (parent: Box | undefined, skip = 0): Box[] => (parent === undefined ? [] : boxes(head, parent.from + skip, parent.to) ?? []);
    const named = (list: Box[], type: string): Box | undefined => list.find((box) => box.type === type);
    // Each is a "full" box where that is said: a version and flags come before what it holds.
    const meta = inside(named(boxes(head, 0, bytes) ?? [], "meta"), 4);
    const primary = named(meta, "pitm");
    const table = inside(named(meta, "iprp"));
    const owners = named(table, "ipma");
    if (primary === undefined || owners === undefined) return null;
    const item = head[primary.from] === 0 ? head.readUInt16BE(primary.from + 4) : head.readUInt32BE(primary.from + 4);
    const properties = inside(named(table, "ipco"));

    const longIds = head[owners.from]! > 0;
    const longIndexes = (head[owners.from + 3]! & 1) === 1;
    let at = owners.from + 8;
    for (let left = head.readUInt32BE(owners.from + 4); left > 0 && at < owners.to; left--) {
      const id = longIds ? head.readUInt32BE(at) : head.readUInt16BE(at);
      at += longIds ? 4 : 2;
      const count = head[at++]!;
      const own: Box[] = [];
      for (let i = 0; i < count; i++, at += longIndexes ? 2 : 1) {
        // The first bit says that the property must be understood; the rest is its place in the table, from 1.
        const place = longIndexes ? head.readUInt16BE(at) & 0x7fff : head[at]! & 0x7f;
        if (place > 0 && properties[place - 1] !== undefined) own.push(properties[place - 1]!);
      }
      if (id !== item) continue;
      const size = named(own, "ispe");
      if (size === undefined) return null;
      const turn = named(own, "irot");
      const [width, height] = [head.readUInt32BE(size.from + 4), head.readUInt32BE(size.from + 8)];
      return some(turn !== undefined && (head[turn.from]! & 1) === 1 ? { width: height, height: width } : { width, height });
    }
    return null;
  } catch (error) {
    // It was read beyond its end.
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/**
 * Whether a JPEG or a PNG is drawn a quarter turn from how it is stored: a
 * phone photo taken on its side has a note that says so. ffprobe ignores the
 * note and the browser honours it.
 */
export function isOnItsSide(kind: PictureKind | null, head: Buffer): boolean {
  const orientation = kind === "jpeg" ? jpegOrientation(head) : kind === "png" ? pngOrientation(head) : 1;
  // 5 to 8 are the quarter turns (with or without a mirror).
  return orientation >= 5;
}

/** The EXIF orientation (1 to 8) in the start of a JPEG file; 1, "as stored", when there is none. */
function jpegOrientation(head: Buffer): number {
  let at = 2;
  while (at + 4 <= head.length && head[at] === 0xff) {
    const marker = head[at + 1];
    if (marker === 0xff) {
      at += 1; // padding before a marker
      continue;
    }
    if (marker === 0xda || marker === 0xd9) break; // picture data, or the end: EXIF comes before both
    const size = head.readUInt16BE(at + 2);
    if (size < 2) break;
    if (marker === 0xe1 && text(head, at + 4, at + 10) === "Exif\0\0") return tiffOrientation(head.subarray(at + 10, at + 2 + size));
    at += 2 + size;
  }
  return 1;
}

/** The same in the chunks a PNG has before its picture data. */
function pngOrientation(head: Buffer): number {
  for (let at = 8; at + 8 <= head.length; ) {
    const size = head.readUInt32BE(at);
    const type = text(head, at + 4, at + 8);
    if (type === "IDAT") break;
    if (type === "eXIf") return tiffOrientation(head.subarray(at + 8, at + 8 + size));
    at += size + 12;
  }
  return 1;
}

/** Reads tag 0x0112 from the first directory of the TIFF block that EXIF data is. */
function tiffOrientation(tiff: Buffer): number {
  if (tiff.length < 8) return 1;
  const order = text(tiff, 0, 2);
  if (order !== "II" && order !== "MM") return 1;
  const u16 = (at: number) => (order === "II" ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const u32 = (at: number) => (order === "II" ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));
  if (u16(2) !== 42) return 1;
  const directory = u32(4);
  if (directory + 2 > tiff.length) return 1;
  const count = u16(directory);
  for (let i = 0; i < count; i++) {
    const entry = directory + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    if (u16(entry) !== 0x0112) continue;
    const value = u16(entry + 8);
    return value >= 1 && value <= 8 ? value : 1;
  }
  return 1;
}
