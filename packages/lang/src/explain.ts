/**
 * Explanations: what a diagnostic code means, and what is on screen at a frame.
 *
 * Both answers are plain text for a terminal, and both are pure: the same
 * question always gets the same answer.
 */
import { EFFECTS } from "./compile/effects.js";
import { PROPERTIES } from "./compile/properties.js";
import { COLOR_NAMES } from "./compile/units.js";
import { plainNumber } from "./fmt.js";
import { quoteString } from "./syntax/lexer.js";
import { cameraTracks, finishTracks, sceneAt } from "./timeline/camera.js";
import { DEFAULT_EASE, EASINGS } from "./timeline/easing.js";
import { BUNDLED_FONTS } from "./timeline/fonts.js";
import type { Layer, Paint, RGBA, Timeline, Track } from "./timeline/ir.js";
import type { EffectDraw } from "./timeline/picture.js";
import { isGiven, layerIndex, layersAt, restPosition, shapeBox, type Share } from "./timeline/placement.js";
import { frameRecipe, type DrawLayer } from "./timeline/recipe.js";
import { focusOf } from "./timeline/soft.js";
import { evalTrack } from "./timeline/tracks.js";

// ---------------------------------------------------------------------------
// Codes
// ---------------------------------------------------------------------------

/** `a, b and c`. */
function list(items: readonly string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
/** The names of the properties of one scope, each once, in the order of the table. */
const propertiesOf = (scope: "element" | "camera" | "finish"): string[] => [...new Set(PROPERTIES.filter((p) => p.scope === scope).map((p) => p.name))];

/**
 * One paragraph for each code: what it means, where it comes from, what to do.
 * Each opens with the code and its name in the language reference. The lists
 * of easings, fonts, colours and properties are read from the tables the
 * compiler uses, so an explanation cannot name something the language lacks.
 */
const EXPLANATIONS: ReadonlyMap<string, string> = new Map(
  (
    [
      [
        "E101", "unexpected character",
        'The line holds a character that is not part of the language, and a line with one cannot be read at all. The usual causes are a string in single or curly quotes (strings take straight double quotes), a stray symbol such as "?" or ";", and a backslash inside a string that is not one of the escapes \\" \\\\ and \\n, which is how a Windows path goes wrong: write "assets/badge.png" or "assets\\\\badge.png". Delete or replace the character the diagnostic points at.',
      ],
      [
        "E102", "bad indentation",
        'The indentation of the file does not describe blocks. Blocks are indented with spaces, so a tab at the start of a line is reported; so are a line whose indentation matches no block that is open, a line indented under a statement that does not end with a colon, a first line that is indented, and a colon with nothing indented under it. Give every line of a block the same indentation, deeper than its header, and end the header of a scene or an element that has a body with ":". Any consistent width will do, and "vs fmt" rewrites it to two spaces.',
      ],
      [
        "E103", "unterminated string",
        'A string was opened with a double quote and the line ended before it was closed. A string cannot run over several lines: write \\n inside it for a line break, \\" for a quote that is part of the text and \\\\ for a backslash. Add the closing quote; if the string was meant to end earlier, look for a quote that was typed twice or left out.',
      ],
      [
        "E110", "unexpected token",
        'Every word on the line can be read, but together they do not make a statement. The message says what was expected and what was found instead. The usual cases are a value that is missing (a "scale" with nothing after it), a clause given twice (two "for" in one header), a statement in a place it cannot be (a "project" inside a scene, an element under an element that is not a group or a panel), an ID that is not the last thing on its line, a comment with no space after its "#", and a property given more or fewer values than it takes. When the diagnostic carries a fix, "vs check --fix" applies it.',
      ],
      [
        "E111", "unknown statement",
        'A line at the top level, or a line that ends with a colon, starts with a word that is neither a statement nor a property. The statements are project, palette, tempo, music, image, let, mark, lens, bg, scene, note, flash and, under a text, em; the elements are group, panel, rect, ellipse, poly, star, line, path, text and image. It is nearly always a misspelling: the diagnostic then suggests the nearest word, and "vs check --fix" puts it in when it is one slip away and no other word is.',
      ],
      [
        "E201", "unknown name",
        `A word stands where a value should be, and nothing by that name is defined. An image has to be declared at the top level, as image NAME = "path", before an element can draw it; a colour is a name from the palette line or one of ${list(Object.keys(COLOR_NAMES))}; any other name has to be defined with let NAME = VALUE. The code is also given to a let or a palette colour that is defined in terms of itself. Correct the spelling (the diagnostic suggests the nearest name that exists, and never puts in a colour by itself) or add the definition.`,
      ],
      [
        "E202", "unknown property",
        `A line inside a block starts with a word that is not a property. An element takes ${list(propertiesOf("element"))}, each on the kinds of element it applies to; a scene and the top level take the camera properties ${list(propertiesOf("camera"))} and the finish properties ${list(propertiesOf("finish"))}. The diagnostic suggests the nearest property that can be written in that place, and "vs check --fix" puts it in when it is one slip away and no other is.`,
      ],
      [
        "E203", "unknown easing",
        `The name after "ease" is not an easing. The easings are ${list(Object.keys(EASINGS))}. A step with no "ease" uses ${DEFAULT_EASE}. The diagnostic suggests the nearest name, and "vs check --fix" puts it in when it is one slip away and no other is.`,
      ],
      [
        "E204", "wrong unit",
        'A value has a unit, or is a kind of value, that its place cannot take. Times and durations are written in s, ms, f, b or bar; a length in px, or as a percent of the frame for the X and Y of "pos" and "look"; a percent in %, or as a bare ratio, so that "scale 1.05" is 105%; an angle in deg; a gain in db. The code is also given to a unit the language does not have ("40pt"), to a string or a colour where a number is needed, and to "none" where a colour is required. Rewrite the value in a unit the message names.',
      ],
      [
        "E205", "unknown mark or scene",
        'A point in time is given by a name that is not defined. A time can be a mark (declared with mark NAME at TIME), an edge of a scene written NAME.start or NAME.end, "scene.start" or "scene.end" for the scene the line is in, or "end" for the end of the block the line is in. The code is also given to a mark defined in terms of itself and to "scene.start" outside every scene. Check the spelling against the marks and the scenes of the file; the diagnostic suggests the nearest one, and leaves it to you to put it in.',
      ],
      [
        "E206", "duplicate name or ID",
        'Something that has to be unique is defined twice. Statement IDs (the "#name" at the end of a line) are unique in a file; lets, palette colours and marks share one set of names, which cannot include the names of the built-in colours, "none" or "end"; images have a set of their own, and so have scenes, none of which can be called "top"; and a file has one project, one tempo, one music and one lens line. Rename or remove the second definition: the message gives the line of the first.',
      ],
      [
        "E208", "unknown font",
        `The family named by "font" is not one that can be used. The fonts that come with Videoscript are ${list(BUNDLED_FONTS)}, and the message lists every family the project can use. The name is written in quotes, and upper and lower case matter. The diagnostic suggests the nearest family, and "vs check --fix" puts it in when it is one slip away and no other is. A font of your own is written as the path of its file from the folder of the .vs file, such as "assets/Mine.ttf": a TTF, an OTF, a WOFF or a WOFF2 with one font in it. For a file the code says that it was not found, or why it cannot be read as a font.`,
      ],
      [
        "E209", "value out of range",
        'The value is the right kind of thing and outside what its place allows. Examples are a frame size or a frame rate beyond the limits, a frame with an odd number of pixels on a side, which no H.264 video can have, a piece of more than 500,000 frames, an opacity, trim, vignette or grain outside 0% to 100%, a negative size, radius or stroke width, a polygon or a star with fewer than three sides or points, a weight that is not a whole number from 1 to 1000, a temperature outside -1 to 1, a musical position that does not exist (bars, beats and sixteenths count from 1, with four beats to a bar), a word that is not one of the choices of "blend", "blur", "clip", "flat", "align" or "figures", a mask that cannot be one (the element itself, a group around it, something in another panel, something that is never there at the same time), groups nested too deep, path data that cannot be read to its end, and a number or a time too large to use. The message gives the range that is allowed, or says what is wrong at the place it points to.',
      ],
      [
        "E210", "beats used without tempo",
        'A time is written in beats ("2b"), in bars ("1bar") or as a musical position ("@17:3"), and the file has no tempo line to turn beats into seconds. Add a line such as "tempo 120" at the top level, with "offset TIME" when the first beat of the music is not at the very start, or write the time in seconds or frames. The code is given once in a file, at the first such time.',
      ],
      [
        "E211", "project needs a size and a frame rate",
        'A file starts with a project line that names the piece and gives the size of the frame and the frame rate, as in project "halo" 1080x1920 @60. The code is given when the line is missing, and when it is there without its size, its rate or both. Nothing else in the file can be placed in space or in time without them.',
      ],
      [
        "E212", "property does not apply to this element",
        'The property exists, and the place it is written in cannot take it. Some properties belong to certain elements: "radius" to a rect or a panel; "clip" to a panel; "font", "weight", "color", "align", "tracking", "leading", "wrap", "fit" and "figures" to a text; "fill" to shapes and panels, "dash" and "trim" to shapes; and a group takes only "pos", "scale", "rotate", "tilt", "opacity", "blend", "blur", "shadow", "glow", "flat" and "mask". A property of an element cannot be written directly in a scene, and a camera or finish property cannot be written under an element. The code is also given when a property that is fixed for the whole element, such as "blend" or "font", is animated, when a fill that changes over time is a gradient or "none", and when a shadow or a glow would change its colour: only their numbers can. And it is given under "em" to what is about a whole text, such as "align" or "wrap": there is room there only for how the marked words look. Move the line to where it belongs; the colour of a text is "color", and of a shape "fill".',
      ],
      [
        "E213", "path on the network",
        'An image, a music line or a font names a file on another machine: a path that starts with two slashes or two backslashes, or with "file://" and the name of a host. Only looking for such a file connects to that machine and tells it who you are, so nothing is looked for and the file does not compile. Copy the file into the folder of the .vs file and name it from there. A project that is on a network drive or a share as a whole works: a path relative to the .vs file is never refused.',
      ],
      [
        "E301", "scene needs a duration",
        'A scene header has no "for". Scenes play one after another and the piece ends when the last one does, so each has to say how long it lasts, as in "scene logo for 2s:". The duration can be in seconds, milliseconds, frames, beats or bars.',
      ],
      [
        "E302", "element extends past its scene",
        'The "at" and "for" of an element put its start or its end after the end of the scene, the group or the piece it is in, where it could never be drawn. The same code is given to a camera or finish animation written in a scene that would still be running when the scene ends, since the value goes back there; to a property or a flash that starts when its block is already over; and to music that starts "from" a point past the end of its file. A bare time on a property of an element counts from the start of that element and not of its scene, which is the usual cause. Another is an "at" after several steps: it moves all of them, and not the last one alone. Shorten the "for" or the "over", start earlier, make the scene longer, or write a camera move that should run across scenes at the top level.',
      ],
      [
        "E303", "zero or negative duration",
        'Something that takes time was given none. A scene, an element, a flash and each step of an animation last longer than zero, and a scene or an element lasts at least one frame. The code is also given to a step with no "over" that is not the last of its chain, because it would take all the time that is left, and to a last step that finds none left. Give the duration a positive value, or add the "over" that is missing.',
      ],
      [
        "E304", "time before the start",
        'A time works out to be earlier than the start of the block it is written in. A bare time counts from the start of the enclosing element, scene or piece, so the cause is usually a subtraction that reaches back too far ("at hit-2s", "at end-3s"), or a mark or a scene edge that lies before the block. The code is given to the "at" of an element, an animation or a flash, to a mark before the start of the piece, and to music that starts "from" a negative time.',
      ],
      [
        "E305", "overlapping animations of one property",
        'Two statements set the same property over the same time. Several statements may animate one property of an element one after another, each with its own "at", as long as no two cover the same time or start together. A property that is fixed for the whole element can be set once; and two flashes cannot overlap. A scene may set what the top level sets or animates: for the length of the scene its own value counts. Join the statements into one chain with several steps, or move one with "at" so that it starts when the other has ended.',
      ],
      [
        "W401", "unused let, image or palette colour",
        'A let, an image or a palette colour is defined and never used. It is often the trace of a misspelling at the place where the name was meant to be used, and otherwise it is clutter. The code is also given to an "em" under a text in which no word is marked: a word is marked by a star right before and right after it, as in "one *word*". It is a warning: the file still compiles and renders. Use the name or delete its definition.',
      ],
      [
        "W404", "no scenes",
        'The file has no scene, so the piece has no length and there is nothing to render. The length of a piece is the total of its scenes; an element at the top level lasts for the whole piece, which here is no time at all. Add at least one scene, such as "scene one for 2s:", and put the elements under it.',
      ],
      [
        "W405", "file not found",
        "A file named by an image or a music line is not where the path says, or is there and cannot be used; the message says which. A picture is a PNG, a JPEG, a WebP, an AVIF, a GIF, a BMP or an ICO, and one that moves is drawn as its first frame. Paths are relative to the folder of the .vs file. It is a warning, so that a storyboard can be made before the assets exist: an image that is missing is drawn as a crossed box with its name, and music that is missing is silence. Check the path, its spelling and its upper and lower case.",
      ],
      [
        "W406", "character not in the font",
        'A text has characters that its font has no letters for, such as an emoji, or Chinese in a font for Latin. They are left out, and the rest of the text closes up as if they were not written. The message names up to five of them, and the font; one that cannot be seen is named by its number, as U+0007. The fonts that come with Videoscript have the Latin alphabets, Inter and JetBrains Mono also Greek and Cyrillic, and none has an emoji. Leave the characters out, choose another of the fonts, or name a font file of your own, as font "assets/Mine.ttf"; an emoji or an icon is better drawn from shapes or put in as an image.',
      ],
      [
        "W407", "right-to-left text",
        'A text has letters of a script that is read from right to left, such as Hebrew or Arabic. Videoscript sets every line from left to right, so its words come out in the wrong order and its letters unjoined. Until it can do better, set such a line in another program and use it as an image.',
      ],
      [
        "W408", "motion blur has a switch of its own",
        '"blur on" and "blur off" were the switch for motion blur. "blur" is a soft focus now and takes pixels, as in "blur 12px", and the switch is "motionblur on" or "motionblur off". It is a warning: the old line still means what it did. "vs fmt" and "vs check --fix" write it the new way.',
      ],
    ] as const
  ).map(([code, title, body]): [string, string] => [code, `${code} ${title}. ${body}`]),
);

/**
 * What a diagnostic code means, as one paragraph; `null` for a code that does
 * not exist. The code may be in lower case and have spaces around it.
 */
export function explainCode(code: string): string | null {
  return EXPLANATIONS.get(String(code).trim().toUpperCase()) ?? null;
}

// ---------------------------------------------------------------------------
// Frames
// ---------------------------------------------------------------------------

/** A number as it is shown: three decimals at most, in plain digits. */
function show(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  return plainNumber(Math.round(n * 1000) / 1000);
}
const px = (n: number): string => `${show(n)}px`;
const deg = (n: number): string => `${show(n)}deg`;
const percent = (ratio: number): string => `${show(ratio * 100)}%`;

/** A colour as the language writes it: `#rrggbb`, or `#rrggbbaa` when it is not opaque. */
function hex(color: RGBA): string {
  const byte = (v: number): string => Math.round(Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0)) * 255).toString(16).padStart(2, "0");
  const alpha = byte(color[3]);
  return `#${byte(color[0])}${byte(color[1])}${byte(color[2])}${alpha === "ff" ? "" : alpha}`;
}

function paint(p: Paint | null): string {
  if (p === null) return "none";
  if (p.kind === "solid") return hex(p.color);
  const stops = p.stops.map((s) => hex(s.color));
  return p.kind === "linear" ? `linear(${[...stops, deg(p.angle)].join(", ")})` : `radial(${stops.join(", ")})`;
}

/** A string in quotes, cut short when it is long: a line of the answer is one layer. */
function quoted(text: string): string {
  const MOST = 40;
  return quoteString(text.length > MOST ? `${text.slice(0, MOST - 3)}...` : text);
}

/** An ID as it would be written in the script: one the author gave has its `#`; a generated one (`logo/2`, `title:1`) could not be written, and is shown bare. */
const name = (id: string): string => (isGiven(id) ? `#${id}` : id);

/** Inclusive: `[0, 60)` is "frames 0 to 59". */
const frames = (start: number, end: number): string => `frames ${show(start)} to ${show(end - 1)}`;

/**
 * The frame at which a move that is under way at `frame` arrives, or `null`
 * when the track is at rest there: before its first key, after its last,
 * between two keys of the same value, or waiting for a step.
 */
function movingUntil(track: Track | undefined, frame: number): number | null {
  const keys = track?.keys;
  if (keys === undefined) return null;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (a.f <= frame && frame < b.f) return b.ease?.kind !== "hold" && a.v !== b.v ? b.f : null;
  }
  return null;
}

/** One value of the answer, with a note when it is in the middle of a move. */
function entry(text: string, tracks: readonly (Track | undefined)[], frame: number): string {
  let until: number | null = null;
  for (const track of tracks) {
    const end = movingUntil(track, frame);
    if (end !== null && (until === null || end > until)) until = end;
  }
  return until === null ? text : `${text} (moving until frame ${show(until)})`;
}

/** Where the statement behind an ID is: `file:line`, or nothing when the timeline does not say. */
function where(tl: Timeline, id: string): string {
  const s = Object.hasOwn(tl.statements, id) ? tl.statements[id] : undefined;
  return s === undefined ? "" : `${s.file}:${s.line}`;
}

/** The radius of a rect or a panel, where the drawing has one. */
function radiusOf({ shape, picture }: DrawLayer): number | undefined {
  const drawn = shape ?? picture?.layers[0]?.shape ?? null;
  return (picture?.clip ?? picture?.edge)?.at.radius ?? (drawn?.kind === "rect" ? drawn.radius : undefined);
}

/** What a drawn layer is, in the words of its header. */
function what(tl: Timeline, layer: Layer, draw: DrawLayer): string {
  if (draw.kind === "backdrop") return "bg";
  if (draw.kind === "picture") {
    if (layer.shape?.kind !== "rect") return "group, drawn as one picture";
    const radius = radiusOf(draw) ?? layer.shape.radius;
    return `panel ${show(draw.width)}x${show(draw.height)}${radius === 0 ? "" : ` radius ${show(radius)}`}`;
  }
  if (draw.kind === "text") return `text ${quoted(layer.words ?? "")} ${show(draw.width)}x${show(draw.height)}`;
  if (draw.kind === "image") {
    const source = layer.source !== null && Object.hasOwn(tl.sources, layer.source) ? tl.sources[layer.source] : undefined;
    return source === undefined ? "image" : `image ${source.path} ${show(draw.width)}x${show(draw.height)}`;
  }
  const shape = draw.shape;
  if (shape === null) return "shape";
  switch (shape.kind) {
    case "rect":
      return `rect ${show(shape.w)}x${show(shape.h)}${shape.radius === 0 ? "" : ` radius ${show(shape.radius)}`}`;
    case "ellipse":
      return `ellipse ${show(shape.w)}x${show(shape.h)}`;
    case "poly":
      return `poly ${show(shape.sides)} ${show(shape.r)}`;
    case "star":
      return `star ${show(shape.points)} ${show(shape.r)} ${show(shape.inner)}`;
    case "line":
      return `line ${show(shape.x1)} ${show(shape.y1)} ${show(shape.x2)} ${show(shape.y2)}`;
    case "path":
      return `path ${quoted(shape.d)}`;
    case "glyphs":
      return `letters ${show(shape.w)}x${show(shape.h)}`;
  }
}

/**
 * The placement of a layer at a frame: the properties written for it (those
 * that have a track), in the units of the language. What is not listed is at
 * its default.
 */
function placement(tl: Timeline, layer: Layer, frame: number, drawnOpacity: number | null, panel: Share): string[] {
  const t = layer.tracks;
  const at = (track: Track | undefined, fallback: number): number => evalTrack(track, frame, fallback);
  const out: string[] = [];
  if (t.posX || t.posY || t.posZ) {
    const rest = restPosition(layer, tl.width, tl.height);
    const z = t.posZ ? ` ${px(at(t.posZ, 0))}` : "";
    const [x, y] = [at(t.posXShare, 0), at(t.posYShare, 0)];
    const share = t.posXShare || t.posYShare ? ` (${percent(x)} ${percent(y)} of its panel${at(t.posX, 0) !== 0 || at(t.posY, 0) !== 0 ? " and some pixels" : ""})` : "";
    out.push(entry(`pos ${px(at(t.posX, rest[0]) + x * panel.width)} ${px(at(t.posY, rest[1]) + y * panel.height)}${z}${share}`, [t.posX, t.posY, t.posZ, t.posXShare, t.posYShare], frame));
  }
  if (t.scaleX || t.scaleY) {
    const x = at(t.scaleX, 1);
    const y = at(t.scaleY, 1);
    out.push(entry(`scale ${percent(x)}${x === y ? "" : ` ${percent(y)}`}`, [t.scaleX, t.scaleY], frame));
  }
  if (t.rotate) out.push(entry(`rotate ${deg(at(t.rotate, 0))}`, [t.rotate], frame));
  if (t.tiltX || t.tiltY) out.push(entry(`tilt ${deg(at(t.tiltX, 0))} ${deg(at(t.tiltY, 0))}`, [t.tiltX, t.tiltY], frame));
  const own = Math.min(1, Math.max(0, at(t.opacity, 1)));
  // An element inside a faded group is fainter than its own opacity says.
  const faded = drawnOpacity !== null && Math.abs(drawnOpacity - own) > 1e-9;
  if (t.opacity || faded) out.push(entry(`opacity ${percent(own)}${faded ? ` (${percent(drawnOpacity)} with its groups)` : ""}`, [t.opacity], frame));
  return out;
}

/** An effect as it would be written with the numbers it has. */
function effect({ kind, values, colors }: EffectDraw): string {
  let number = 0;
  const parts = EFFECTS[kind].slots.map((slot) => {
    if (slot.kind === "color") return colors[0] === undefined ? "" : hex(colors[0]);
    const v = values[number++] ?? 0;
    return slot.kind === "percent" ? percent(v) : slot.kind === "length" ? px(v) : show(v);
  });
  return [kind, ...parts].filter((part) => part !== "").join(" ");
}

/** How the letters of a text look: its font, its colour, its stroke. */
function lettering(draw: DrawLayer): string[] {
  if (draw.shape?.kind !== "glyphs") return [];
  const out: string[] = [];
  // A key begins with the font and the weight that the letter was found in. A text without a letter has no font to speak of.
  const [, font, weight] = /^(.*):(\d+):\d+:[0-9a-f]+$/.exec(draw.shape.glyphs[0]?.g ?? "") ?? [];
  if (font !== undefined) out.push(`font ${quoteString(font)}`);
  out.push(`size ${px(draw.shape.size)}`);
  if (weight !== undefined) out.push(`weight ${weight}`);
  out.push(`color ${paint(draw.fill)}`);
  if (draw.stroke !== null) out.push(`stroke ${hex(draw.stroke.color)} ${px(draw.stroke.width)}`);
  return out;
}

/** The box around the pieces of a text, as it was laid out. */
function around(pieces: readonly Layer[]): { width: number; height: number } {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { shape, slot } of pieces) {
    if (shape === null || slot === null || !("x" in slot)) continue;
    const { w, h } = shapeBox(shape);
    [x0, y0, x1, y1] = [Math.min(x0, slot.x - w / 2), Math.min(y0, slot.y - h / 2), Math.max(x1, slot.x + w / 2), Math.max(y1, slot.y + h / 2)];
  }
  return { width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}

/** Everything else written for a drawn layer: its size, its paint, and what is done to its picture. */
function appearance(layer: Layer, draw: DrawLayer, frame: number): string[] {
  const t = layer.tracks;
  const out: string[] = [];
  if (t.w || t.h) {
    const share = t.wShare || t.hShare ? ` (${percent(evalTrack(t.wShare, frame, 0))} ${percent(evalTrack(t.hShare, frame, 0))} of its panel${evalTrack(t.w, frame, 0) !== 0 || evalTrack(t.h, frame, 0) !== 0 ? " and some pixels" : ""})` : "";
    out.push(entry(`size ${px(draw.width)} ${px(draw.height)}${share}`, [t.w, t.h, t.wShare, t.hShare], frame));
  }
  const radius = radiusOf(draw);
  if (t.radius && radius !== undefined) out.push(entry(`radius ${px(radius)}`, [t.radius], frame));
  if (draw.trim !== null) out.push(entry(`trim ${percent(draw.trim[0])} ${percent(draw.trim[1])}`, [t.trimStart, t.trimEnd], frame));
  // What a panel is painted with is the first thing in its picture.
  const own = draw.kind === "picture" ? draw.picture?.layers.find((l) => l.id === draw.id) : draw;
  if (own !== undefined && (own.kind === "shape" || own.kind === "backdrop")) out.push(entry(`fill ${paint(own.fill)}`, [t.fillR, t.fillG, t.fillB, t.fillA], frame));
  const stroke = draw.picture?.edge?.stroke ?? draw.stroke;
  if (stroke !== null && draw.kind !== "text") {
    const dash = stroke.dash === null ? "" : ` dash ${stroke.dash.map(px).join(" ")}`;
    out.push(`stroke ${hex(stroke.color)} ${px(stroke.width)}${dash}`);
  }
  for (const e of draw.effects) out.push(entry(effect(e), Object.values(layer.effects.find((other) => other.kind === e.kind)?.tracks ?? {}), frame));
  if (draw.blur !== 0) out.push(entry(`blur ${px(draw.blur)}`, [t.blur], frame));
  if (draw.kind !== "backdrop") {
    if (draw.ax !== 0.5 || draw.ay !== 0.5) out.push(`anchor ${percent(draw.ax)} ${percent(draw.ay)}`);
    if (draw.blend !== "normal") out.push(`blend ${draw.blend}`);
    if (layer.kind === "group" && layer.shape !== null && !layer.clip) out.push("clip off");
    if (layer.kind === "group" && layer.shape === null && layer.flat) out.push("flat on");
    if (draw.mask !== null) out.push(`mask ${draw.mask.layer.id}${draw.mask.invert ? " invert" : ""}`);
    if (!layer.motionBlur) out.push("motionblur off");
  }
  return out;
}

/**
 * What is on screen at a frame, and which line of the script put it there:
 * the scene, the camera, the finish, every layer that is drawn (back to
 * front, with the values written for it as they stand at that frame), the
 * groups those layers are in, and the other statements with an ID that are in
 * effect. Each layer and statement is named by its ID and its `file:line`.
 *
 * A frame outside the piece, and a piece with no frames, get one line that
 * says so.
 */
export function explainAt(tl: Timeline, frame: number): string {
  const lines: string[] = [];
  const done = (): string => lines.map((l) => `${l}\n`).join("");
  const seconds = (f: number): string => `${show(f / tl.fps)}s`;

  if (!(tl.duration > 0)) {
    lines.push(tl.scenes.length === 0 ? "the piece has no frames: it has no scenes" : "the piece has no frames");
    return done();
  }
  if (!Number.isFinite(frame)) {
    lines.push(`${String(frame)} is not a frame number`);
    return done();
  }
  if (frame < 0 || frame >= tl.duration) {
    const runs = `the piece runs from frame 0 to frame ${show(tl.duration - 1)} (${seconds(tl.duration)} at ${show(tl.fps)} fps)`;
    lines.push(`frame ${show(frame)} is ${frame < 0 ? "before the start" : "past the end"}: ${runs}`);
    return done();
  }

  lines.push(`frame ${show(frame)} of ${show(tl.duration)} (${seconds(frame)} of ${seconds(tl.duration)}), ${show(tl.width)}x${show(tl.height)} at ${show(tl.fps)} fps`);

  const scene = sceneAt(tl, frame);
  if (scene === null) lines.push("no scene covers this frame");
  else {
    lines.push(`scene ${scene.name}, ${frames(scene.start, scene.end)}`);
    if (scene.intent !== null) lines.push(`  intent: ${scene.intent}`);
    for (const note of scene.notes) lines.push(`  note: ${note}`);
  }

  const marks = Object.keys(tl.marks).filter((m) => Math.floor(tl.marks[m]!) === Math.floor(frame));
  if (marks.length > 0) lines.push(`marks on this frame: ${marks.join(", ")}`);

  // The defaults are those of `camera.ts` and `recipe.ts`.
  const cam = cameraTracks(tl, scene);
  const at = (track: Track | undefined, fallback: number): number => evalTrack(track, frame, fallback);
  /** `dof` with the thing in focus, or with the two that the focus is on its way between. */
  const focus = (): string => {
    const things = focusOf(tl, scene).filter(({ weight }) => at(weight, 0) !== 0);
    const names = things.map(({ of }) => (of === null ? "the point it looks at" : name(of)));
    return entry(`dof ${px(at(cam.dof, 0))}${names.length === 0 ? "" : ` focus ${names.length > 1 ? "between " : ""}${list(names)}`}`, [cam.dof, ...things.map(({ weight }) => weight)], frame);
  };
  lines.push(`camera: ${[
    entry(`look ${px(at(cam.lookX, tl.width / 2))} ${px(at(cam.lookY, tl.height / 2))} ${px(at(cam.lookZ, 0))}`, [cam.lookX, cam.lookY, cam.lookZ], frame),
    entry(`zoom ${percent(at(cam.zoom, 1))}`, [cam.zoom], frame),
    entry(`orbit ${deg(at(cam.yaw, 0))} ${deg(at(cam.pitch, 0))}`, [cam.yaw, cam.pitch], frame),
    entry(`roll ${deg(at(cam.roll, 0))}`, [cam.roll], frame),
    ...(at(cam.dof, 0) === 0 ? [] : [focus()]),
  ].join(", ")}`);

  const recipe = frameRecipe(tl, frame);
  const fin = recipe.finish;
  const ft = finishTracks(tl, scene);
  const finish: string[] = [];
  if (fin.exposure !== 0) finish.push(entry(`exposure ${show(fin.exposure)}`, [ft.exposure], frame));
  if (fin.contrast !== 1) finish.push(entry(`contrast ${percent(fin.contrast)}`, [ft.contrast], frame));
  if (fin.saturation !== 1) finish.push(entry(`saturation ${percent(fin.saturation)}`, [ft.saturation], frame));
  if (fin.temperature !== 0) finish.push(entry(`temperature ${show(fin.temperature)}`, [ft.temperature], frame));
  if (fin.vignette !== 0) finish.push(entry(`vignette ${percent(fin.vignette)}`, [ft.vignette], frame));
  if (fin.grain !== 0) finish.push(entry(`grain ${percent(fin.grain)}`, [ft.grain], frame));
  if (fin.rgbsplit !== 0) finish.push(entry(`rgbsplit ${px(fin.rgbsplit)}`, [ft.rgbsplit], frame));
  if (fin.flash !== 0) finish.push(`flash ${percent(fin.flash)} ${hex([fin.flashColor[0], fin.flashColor[1], fin.flashColor[2], 1])}`);
  lines.push(`finish: ${finish.length === 0 ? "nothing set" : finish.join(", ")}`);

  const byId = new Map(tl.layers.map((l) => [l.id, l] as const));
  const shown = new Set<string>();
  /** One layer or group: its ID, what it is, the group it is in, where it was written; then its values, and what is to be said of parts of it. */
  const describe = (layer: Layer, kind: string, values: string[], more: string[] = []): void => {
    shown.add(layer.id);
    const parts = [name(layer.id), kind, layer.parent === null ? "" : `in ${name(layer.parent)}`, where(tl, layer.id)];
    lines.push(`  ${parts.filter((p) => p !== "").join("  ")}`);
    if (values.length > 0) lines.push(`    ${values.join(", ")}`);
    for (const line of more) lines.push(`    ${line}`);
  };
  const { panel } = layersAt(tl, frame, layerIndex(tl), scene);
  /**
   * A text in pieces is one text to whoever wrote it: it is told of once, where its first piece is, and then how its
   * words look, if they do not all look the same. `whole` is its picture, when it is drawn as one.
   */
  const describeText = (text: Layer, whole: DrawLayer | null, among: readonly DrawLayer[]): void => {
    const pieces = tl.layers.filter((l) => l.of === text.id);
    const drawn = pieces.flatMap((piece) => {
      const draw = among.find((l) => l.id === piece.id);
      return draw === undefined ? [] : [{ piece, draw }];
    });
    const looks = new Map<string, string[]>();
    for (const { piece, draw } of drawn) {
      const look = lettering(draw).join(", ");
      looks.set(look, [...(looks.get(look) ?? []), quoted(piece.words ?? "")]);
    }
    const one = drawn[0]!.draw;
    const opacity = (whole?.opacity ?? 1) * Math.max(...drawn.map(({ draw }) => draw.opacity));
    describe(text, what(tl, text, { ...one, ...around(pieces) }), [
      ...placement(tl, text, frame, opacity, panel(text, frame)),
      ...(looks.size === 1 ? looks.keys() : []),
      ...appearance(text, { ...(whole ?? one), ax: text.anchorX, ay: text.anchorY }, frame),
    ], looks.size === 1 ? [] : [...looks].map(([look, words]) => `${words.join(", ")}: ${look}`));
  };

  const masks = new Map<string, DrawLayer>();
  /** The layers of one picture. What is in a picture among them comes after it. */
  const tell = (layers: readonly DrawLayer[]): void => {
    for (const draw of layers) {
      const layer = byId.get(draw.id);
      if (layer === undefined || shown.has(layer.of ?? "")) continue;
      if (draw.mask !== null) masks.set(draw.mask.layer.id, draw.mask.layer);
      const whole = layer.of === null ? undefined : byId.get(layer.of);
      if (whole !== undefined) {
        describeText(whole, null, layers);
        continue;
      }
      if (draw.picture !== null && layer.words !== null) {
        describeText(layer, draw, draw.picture.layers);
        continue;
      }
      const placed = draw.kind === "backdrop" ? [] : placement(tl, layer, frame, draw.opacity, panel(layer, frame));
      describe(layer, what(tl, layer, draw), [...placed, ...(draw.kind === "text" ? lettering(draw) : []), ...appearance(layer, draw, frame)]);
      // The first may be the fill of the group itself, which has been named.
      if (draw.picture !== null) tell(draw.picture.layers.filter((child) => child.id !== draw.id));
    }
  };
  if (recipe.picture.layers.length === 0) lines.push("drawn: nothing");
  else lines.push("drawn, back to front:");
  tell(recipe.picture.layers);
  if (masks.size > 0) lines.push("masks, which are not drawn themselves:");
  // A mask may have a mask, and then the list grows while it is read.
  for (const mask of masks.values()) tell([mask]);

  // Any other group is not drawn, but what is written for it moves everything inside it.
  const alive = (layer: Layer): boolean => {
    let cur: Layer | undefined = layer;
    for (let i = 0; cur !== undefined && i < 64; i++) {
      if (!(frame >= cur.start && frame < cur.end)) return false;
      cur = cur.parent === null ? undefined : byId.get(cur.parent);
    }
    return true;
  };
  const groups = tl.layers.filter((l) => l.kind === "group" && alive(l) && !shown.has(l.id));
  if (groups.length > 0) lines.push("groups:");
  for (const group of groups) describe(group, "", placement(tl, group, frame, null, panel(group, frame)));

  const named = Object.keys(tl.statements).filter((id) => {
    const s = tl.statements[id]!;
    return !byId.has(id) && frame >= s.start && frame < s.end;
  });
  if (named.length > 0) lines.push("named statements in effect:");
  for (const id of named) {
    const s = tl.statements[id]!;
    lines.push(`  ${name(id)}  ${s.file}:${s.line}  ${frames(s.start, s.end)}`);
  }
  return done();
}
