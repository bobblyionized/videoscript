/** The colours of a drawing, as CSS writes them. */

/** Every colour that CSS has a name for, with its six digits. */
export const CSS_COLORS: ReadonlyMap<string, string> = new Map(
  `aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000000
  blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e
  coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b
  darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00
  darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f
  darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff
  firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520
  gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0
  khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080
  lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a
  lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0
  lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3
  mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc
  mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080
  oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98
  paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6
  purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460
  seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090
  snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee
  wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32`.split(/\s+/).flatMap((word, i, all) => (i % 2 === 0 ? [[word, all[i + 1]!] as const] : [])),
);

/** Red, green and blue from 0 to 255, and how much of it is seen, from 0 to 1. */
export type Color = [number, number, number, number];

const clamp = (v: number, most: number): number => Math.min(most, Math.max(0, v));

/** A colour from its hue in degrees, and its saturation and lightness from 0 to 1. */
function fromHsl(hue: number, saturation: number, lightness: number): [number, number, number] {
  const part = (n: number): number => {
    const k = (((n + hue / 30) % 12) + 12) % 12;
    return 255 * (lightness - saturation * Math.min(lightness, 1 - lightness) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [part(0), part(8), part(4)];
}

/** A colour as CSS writes it, or null when it is none that is known here: `none`, `currentColor` and `url(…)` are questions for the one who asks. */
export function readColor(text: string): Color | null {
  const word = text.trim().toLowerCase().replace(/\s+icc-color\(.*$/, "");
  const digits = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.exec(word)?.[1] ?? CSS_COLORS.get(word);
  if (digits !== undefined) {
    const long = digits.length < 6 ? [...digits].map((d) => d + d).join("") : digits;
    const byte = (i: number): number => parseInt(long.slice(i, i + 2), 16);
    return [byte(0), byte(2), byte(4), long.length === 8 ? byte(6) / 255 : 1];
  }
  if (word === "transparent") return [0, 0, 0, 0];
  const call = /^(rgb|hsl)a?\(([^()]*)\)$/.exec(word);
  if (!call) return null;
  const values = call[2]!.split(/[\s,/]+/).filter((v) => v !== "").map((v) => /^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)(%|deg)?$/.exec(v));
  if (values.length < 3 || values.length > 4 || values.some((v) => v === null)) return null;
  const [a, b, c, d] = values.map((v) => ({ n: Number(v![1]), share: v![2] === "%" }));
  const alpha = d ? clamp(d.share ? d.n / 100 : d.n, 1) : 1;
  if (call[1] === "hsl") return [...fromHsl(a!.n, clamp(b!.n / 100, 1), clamp(c!.n / 100, 1)), alpha];
  const channel = (v: { n: number; share: boolean }): number => clamp(v.share ? v.n * 2.55 : v.n, 255);
  return [channel(a!), channel(b!), channel(c!), alpha];
}

/** A colour with `share` of what is seen of it, the way the language writes colours. One that is written so already stays as it is. */
export function writeColor(text: string, share: number): string | null {
  const color = readColor(text);
  if (!color) return null;
  const alpha = color[3] * clamp(share, 1);
  const word = text.trim().toLowerCase();
  if (alpha === 1 && /^#([\da-f]{3}|[\da-f]{6})$/.test(word)) return word;
  const bytes = alpha === 1 ? color.slice(0, 3) : [...color.slice(0, 3), alpha * 255];
  return `#${bytes.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}
