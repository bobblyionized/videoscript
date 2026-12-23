/**
 * Explanations: what a diagnostic code means, and what is on screen at a frame.
 *
 * Both answers are plain text for a terminal, and both are pure: the same
 * question always gets the same answer.
 */
import { EFFECTS } from "./compile/effects.js";
import { PAINT_NUMBERS, PROPERTIES } from "./compile/properties.js";
import { COLOR_NAMES, hexOf as hex } from "./compile/units.js";
import { plainNumber } from "./fmt.js";
import { quoted, quoteString } from "./syntax/lexer.js";
import { cameraTracks, finishTracks, sceneAt, scenesAt } from "./timeline/camera.js";
import { coloursOf, isMove, meaningAt } from "./timeline/color.js";
import { DEFAULT_EASE, EASE_FUNCTIONS, EASINGS } from "./timeline/easing.js";
import { entryAt } from "./timeline/film.js";
import { BUNDLED_FONTS } from "./timeline/fonts.js";
import type { Color, ColorTrack, Effect, GradientStop, Layer, Paint, RGBA, SceneInfo, ShapeSpec, Stop, Stroke, Timeline, Track, TransitionKind, Trip } from "./timeline/ir.js";
import { finishAt } from "./timeline/finish.js";
import { pathBounds } from "./timeline/path.js";
import { isPanel, type EffectDraw, type Picture } from "./timeline/picture.js";
import { isDecorative, isGiven, isOver, layerIndex, layersAt, restPosition, shapeBox, type Share } from "./timeline/placement.js";
import { frameRecipe, type DrawLayer } from "./timeline/recipe.js";
import { focusOf } from "./timeline/soft.js";
import { evalTrack, nextKey } from "./timeline/tracks.js";
import type { TransitionDraw } from "./timeline/transition.js";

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
        'Every word on the line can be read, but together they do not make a statement. The message says what was expected and what was found instead. The usual cases are a value that is missing (a "scale" with nothing after it), a clause given twice (two "for" in one header), a statement in a place it cannot be (a "project" inside a scene, an element under one that is not a group, a panel or a layout), a part that is given too few values, too many or one it has no name for, a style with an ID or a time, an ID that is not the last thing on its line, a comment with no space after its "#", an operator outside brackets (write "rotate (3 * 30deg)"), a number in the header of a layout without the word that says what it is (write "row gap 20px"), a "pin" that does not begin with a point, and a property given more or fewer values than it takes. When the diagnostic carries a fix, "vs check --fix" applies it.',
      ],
      [
        "E111", "unknown statement",
        'A line at the top level, or a line that ends with a colon, starts with a word that is neither a statement nor a property. The statements are project, palette, tempo, music, image, svg, let, mark, lens, seed, expect, include, def, use, repeat, each, bg, scene, note, flash, wiggle and sway; under an element, in and out; under a text, type, decode, em and each letter, each word or each line; under an svg, each path; and under pixels, row and key. The elements are group, row, stack, grid, ring, panel, rect, ellipse, poly, star, burst, line, path, pixels, svg, text and image. It is nearly always a misspelling: the diagnostic then suggests the nearest word, and "vs check --fix" puts it in when it is one slip away and no other word is.',
      ],
      [
        "E201", "unknown name",
        `A word stands where a value should be, and nothing by that name is defined. An image has to be declared at the top level, as image NAME = "path", before an element can draw it; a colour is a name from the palette line or one of ${list(Object.keys(COLOR_NAMES))}; a part has to be defined with def NAME: at the top level before "use" can draw it, in the file or in one it includes; what "pos", "look", "around", "under", "mask" and "focus" name is an element, by the #name at the end of its line, and after the first four also a word of a text by its number, as in "title.2", which has to have so many; any other name has to be defined with let NAME = VALUE. The code is also given to a function that does not exist, to a variable such as "$i" outside a loop that gives it, and to a let or a palette colour that is defined in terms of itself. Correct the spelling (the diagnostic suggests the nearest name that exists, and never puts in a colour by itself) or add the definition.`,
      ],
      [
        "E202", "unknown property",
        `A line inside a block starts with a word that is not a property. An element takes ${list(propertiesOf("element"))}, each on the kinds of element it applies to; a scene and the top level take the camera properties ${list(propertiesOf("camera"))} and the finish properties ${list(propertiesOf("finish"))}. The diagnostic suggests the nearest property that can be written in that place, and "vs check --fix" puts it in when it is one slip away and no other is.`,
      ],
      [
        "E203", "unknown easing",
        `The name after "ease" is not an easing. The easings are ${list(Object.keys(EASINGS))}, and three that are given numbers: ${list(Object.values(EASE_FUNCTIONS))}. A step with no "ease" uses ${DEFAULT_EASE}. The diagnostic suggests the nearest name, and "vs check --fix" puts it in when it is one slip away and no other is.`,
      ],
      [
        "E204", "wrong unit",
        'A value has a unit, or is a kind of value, that its place cannot take. Times and durations are written in s, ms, f, b or bar; a length in px, or as a percent of the frame for the X and Y of "pos" and "look"; a percent in %, or as a bare ratio, so that "scale 1.05" is 105%; an angle in deg; a gain in db; the rate of "step" in fps. The code is also given to a unit the language does not have ("40pt"), to a string or a colour where a number is needed, and to "none" where a colour is required. Rewrite the value in a unit the message names.',
      ],
      [
        "E205", "unknown mark or scene",
        'A point in time is given by a name that is not defined. A time can be a mark (declared with mark NAME at TIME), an edge of a scene written NAME.start or NAME.end, where "next" is the scene after this one, "scene.start" or "scene.end" for the scene the line is in, or "end" for the end of the block the line is in. The code is also given to a mark defined in terms of itself and to "scene.start" outside every scene. Check the spelling against the marks and the scenes of the file; the diagnostic suggests the nearest one, and leaves it to you to put it in.',
      ],
      [
        "E206", "duplicate name or ID",
        'Something that has to be unique is defined twice. Statement IDs (the "#name" at the end of a line) are unique in a file, and inside a part or a loop unique in it, since every copy has its own; the names of parts are unique, and so are those of the values one part or loop gives; lets, palette colours and marks share one set of names, which cannot include the names of the built-in colours, "none" or "end"; images have a set of their own, and so have scenes, none of which can be called "top"; a palette in a scene names each colour once; and a file has one project, one tempo, one music, one lens and one seed line, and each kind of "expect" once for the piece and once in a scene. Rename or remove the second definition: the message gives the line of the first.',
      ],
      [
        "E208", "unknown font",
        `The family named by "font" is not one that can be used. The fonts that come with Videoscript are ${list(BUNDLED_FONTS)}, and the message lists every family the project can use. The name is written in quotes, and upper and lower case matter. The diagnostic suggests the nearest family, and "vs check --fix" puts it in when it is one slip away and no other is. A font of your own is written as the path of its file from the folder of the .vs file, such as "assets/Mine.ttf": a TTF, an OTF, a WOFF or a WOFF2 with one font in it. For a file the code says that it was not found, or why it cannot be read as a font.`,
      ],
      [
        "E209", "value out of range",
        'The value is the right kind of thing and outside what its place allows. Examples are a frame size or a frame rate beyond the limits, a frame with an odd number of pixels on a side, a piece of more than 500,000 frames, an opacity, trim, vignette or grain outside 0% to 100%, a negative size, radius or stroke width, a polygon with fewer than three sides, a grid without a column, a weight that is not a whole number from 1 to 1000, a musical position that does not exist (bars, beats and sixteenths count from 1), a word that is not one of the choices of "blend", "clip", "align", "pin" and the like, a mask that cannot be one (the element itself, a group around it, something in another panel), a thing that goes round itself, two things that are never there at the same time, groups or brackets nested too deep, a piece of more than 20,000 layers, where every copy that "repeat" and "each" make counts with all that is in it, path data that cannot be read to its end, and a number or a time too large to use. The message gives the range that is allowed, or says what is wrong at the place it points to.',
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
        'The property exists, but not here. Some belong to certain elements: "radius" to a rect, a panel or a ring; "turn" to a ring; "clip" to a panel; "font", "weight", "color", "align", "tracking", "leading", "wrap", "fit", "figures", "em" and "each letter" to a text; "fill" to shapes, panels and "pixels"; "trim", "cap", "join", "dash", "taper" and "wobble" to shapes and texts; "key" to "pixels"; a group or a layout takes none of these. A property of an element cannot stand in a scene, except for an effect: all but "shadow", "grit" and "reflect", since a scene has no edge. One of the camera or the finish cannot stand under an element. It is also given when what is fixed, such as "blend", is animated; when a colour that changes is "none" at one end; when a "smooth", a "wiggle" or a "sway" is asked of what cannot have one; when a line repeats what the element has from elsewhere, as an "anchor" next to a "pin"; for "anchor origin" on anything but a path; under "em" and "each letter" for what is about a whole text; and for "type" and "decode" without a text, or "in draw" without an outline. The colour of a text is "color", and of a shape "fill".',
      ],
      [
        "E213", "path on the network",
        'An image, a music line, an include line or a font names a file on another machine: a path that starts with two slashes or two backslashes, or with "file://" and the name of a host. Only looking for such a file connects to that machine and tells it who you are, so nothing is looked for and the file does not compile. Copy the file into the folder of the .vs file and name it from there. A project that is on a network drive or a share as a whole works: a path relative to the .vs file is never refused.',
      ],
      [
        "E214", "a calculation without a result",
        'What stands in brackets, or a function, can be read and comes to nothing. Units are added when one place could take both ("50% - 40px", "1b + 2f") and not otherwise ("10deg + 5px"); "*" and "/" take one plain number ("3 * 30deg"), so two lengths have no product; nothing is divided by zero; two numbers are compared in one unit; and a function was given too few values, too many or the wrong kind: the message shows how it is written. A point in time (a mark, "end", the edge of a scene) can be moved by a time where a time stands, as in "at (hit + 1b - 2f)", and nothing else is done with it: a let cannot hold one, and mark NAME at TIME can. Change the calculation so that the units fit.',
      ],
      [
        "E215", "two paints that cannot turn into each other",
        'A move goes from one paint to another, and the two are not of one kind. A colour turns into a colour, a gradient into one of its own kind with as many colours, and a pattern into one of its own kind: each colour, its place and the numbers of the gradient or the pattern then change by themselves. So "red" does not turn into "linear(red, blue)", nor "linear(...)" into "radial(...)", nor "rings(...)" into "dots(...)", nor two colours into three, nor a "glow" that shines in the colours of what it is on into one with a colour of its own. The same holds for all the lines about one paint, or one effect, of an element when one of them changes over time. Write a plain colour as a gradient whose colours are all the same, as in "linear(red, red) -> linear(red, blue)"; write a colour twice where one end has fewer; or draw two elements and fade the upper one with "opacity".',
      ],
      [
        "E216", "nothing to count in this text",
        'A text has a "count" line, and nothing in its string says where the number goes. That place is a pair of braces: text "{}%" with count 0 -> 100 runs from 0% to 100%, "{,}" puts commas between the thousands, and "{:}" shows seconds as a clock does, so that count 600 -> 0 runs from 10:00 to 0:00. The number keeps the decimals that the last value of the count is written with. Put the braces into the text, or take the "count" line out.',
      ],
      [
        "E217", "a drawing that cannot be read",
        'The file that an svg line names is there, and it is not a drawing: it is empty, it is not XML, a tag in it is never closed, or the first one is not <svg>. The message says what is wrong, and in most cases on which line of that file. What is left of such a file would be a guess at the drawing, so it is an error and not a picture with holes in it. Open the file in a browser or in the program it came from, and export it again as plain SVG. For a file that is not there at all the code is W405.',
      ],
      [
        "E301", "scene needs a duration",
        'A scene header has no "for". Scenes play one after another and the piece ends when the last one does, so each has to say how long it lasts, as in "scene logo for 2s:". The duration can be in seconds, milliseconds, frames, beats or bars.',
      ],
      [
        "E302", "element extends past its scene",
        'The "at" and "for" of an element put its start or its end after the end of the scene, the group or the piece it is in, where it could never be drawn. The same code is given to a camera or finish animation, or a palette, written in a scene that would still be running when the scene ends, since the value goes back there; to a property or a flash that starts when its block is already over; and to music that starts "from" a point past the end of its file. A bare time on a property of an element counts from the start of that element and not of its scene, which is the usual cause. Another is an "at" after several steps: it moves all of them, and not the last one alone. What ends with "until" can be there past its scene, up to the end of the piece, when it stands directly in the scene. Shorten the "for" or the "over", start earlier, make the scene longer, or write a camera move that should run across scenes at the top level.',
      ],
      [
        "E303", "zero or negative duration",
        'Something that takes time was given none. A scene, an element, a flash and each step of an animation last longer than zero, and a scene or an element lasts at least one frame. The code is also given to a step with no "over" that is not the last of its chain, because it would take all the time that is left, to a last step that finds none left, to what starts again with "every" before it is over, and to an "until" that comes before the start. Give the duration a positive value, or add the "over" that is missing.',
      ],
      [
        "E304", "time before the start",
        'A time works out to be earlier than the start of the block it is written in. A bare time counts from the start of the enclosing element, scene or piece, so the cause is usually a subtraction that reaches back too far ("at hit-2s", "at end-3s"), or a mark or a scene edge that lies before the block. The code is given to the "at" of an element, an animation or a flash, to a mark before the start of the piece, and to music that starts "from" a negative time.',
      ],
      [
        "E305", "overlapping animations of one property",
        'Two statements set the same property over the same time. Several statements may animate one property of an element one after another, each with its own "at", as long as no two cover the same time or start together. A property that is fixed for the whole element can be set once; two flashes cannot overlap; and two palettes in a scene cannot change one colour at the same time. A scene may set what the top level sets or animates: for the length of the scene its own value counts. Join the statements into one chain with several steps, or move one with "at" so that it starts when the other has ended.',
      ],
      [
        "E306", "a part that uses itself",
        'The lines of a part use the part they belong to, directly or by way of other parts, so drawing it once would never come to an end. The message gives the way round, as in "a, b, a", and the line it points to is the one that closes the circle. Take that "use" out. For something inside itself a few times over, define one part for each size, or draw the copies with "repeat" and work out their sizes from "$i".',
      ],
      [
        "E307", "a file that cannot be included",
        'The file an include line names is not there or cannot be read, or it is being read already: a file cannot include itself, nor one that includes it. Paths are relative to the folder of the .vs file that is compiled, and that holds for a line in an included file too, wherever that file is. Check the path, its spelling and its upper and lower case; where two files include each other, move what both need into a third.',
      ],
      [
        "E308", "nothing before this",
        'A time counts from "<" or ">", and there is nothing it could count from. "<" is the start of the statement before and ">" its end: for an element, the element before it in the same scene or group; for an animation, the one before it in the same element, which is any line that changes over time or has an "at"; for a flash or a palette in a scene, the one before it. A loop counts as one statement, from its first copy to its last. The code is given to the first of its kind in a block, to a mark or another line that has no such neighbour, and to a ">" after something that has no end of its own and lasts as long as its block: give that one a "for", an "over" or a "times", or count from its start with "<".',
      ],
      [
        "E309", "a place that cannot be reached by name",
        'Where "pos" and "look" take numbers they also take the name of an element or of a word, and what is named here has no place that could be worked out. Either it belongs to another scene, and each scene has a space of its own: an element is reached from within its scene, or from everywhere when it stands at the top level. Or one of the two has "fixed on" and the other has not: what is fixed ignores the camera, so the two have no space in common, and the camera cannot look at it either. Or the names go round in a ring, one element standing where another does and that one where the first does, so that none of them has a place to begin with; one that stands in a group goes where that goes, and cannot be what the group goes to. Name something in the same scene, or write one of the places in numbers. An element that is not there yet, or not any more, is no mistake: it counts where it begins, or where it ended.',
      ],
      [
        "E310", "no room for a transition",
        'A transition shows the end of one scene and the start of the next at the same time, so both have to be there for as long as it takes. The code is given when the scene is the first and there is none before it, when the transition is longer than one of its two scenes, and when it would begin while the one before it is still going on. Give the transition less time or the scenes more, or take it out. A first scene that comes out of a colour is written as an animation, not as a transition.',
      ],
      [
        "W401", "unused let, image, palette colour or part",
        'A let, an image, a palette colour or a part is defined and never used. It is often the trace of a misspelling at the place where the name was meant to be used, and otherwise it is clutter. The code is also given to an "em" under a text in which no word is marked: a word is marked by a star right before and right after it, as in "one *word*". What an included file defines is not reported, since other pieces may use it. It is a warning: the file still compiles and renders. Use the name or delete its definition.',
      ],
      [
        "W404", "no scenes",
        'The file has no scene, so the piece has no length and there is nothing to render. The length of a piece is the total of its scenes; an element at the top level lasts for the whole piece, which here is no time at all. Add at least one scene, such as "scene one for 2s:", and put the elements under it.',
      ],
      [
        "W405", "file not found",
        "A file named by an image, an svg or a music line is not where the path says, or is there and cannot be used; the message says which. A picture is a PNG, a JPEG, a WebP, an AVIF, a GIF, a BMP or an ICO, and one that moves is drawn as its first frame. Paths are relative to the folder of the .vs file. It is a warning, so that a storyboard can be made before the assets exist: an image or a drawing that is missing is drawn as a crossed box with its name, and music that is missing is silence. Check the path, its spelling and its upper and lower case.",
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
      [
        "W409", "an entrance and an exit that had to be shortened",
        'An element has an "in" and an "out", and with their staggers they take longer than the element is there. Both were made shorter in the same proportion, so that it still comes in whole and leaves whole, only faster than it is written. What is lost is the time in between, in which it stands and can be looked at. Give the element more time with "for", or "in" and "out" less, or a smaller stagger: in a text of many letters that is most of it.',
      ],
      [
        "W410", "parts of a drawing that are left out",
        'A drawing is drawn as shapes, and something in its file is not one: a mask, a filter, a pattern, a text or a picture inside the drawing. Such parts are left out, and all the others are drawn where they belong. The message names what is missing. Look at a frame of it beside the file, and if something is gone that matters, turn it into paths in the program that the drawing was made with, or use a PNG of the drawing as an image. A group that the file fades as one is another matter: here every part of it fades by itself, and where two lie over each other the lower one shows through. Join them, or give them solid colours.',
      ],
      [
        "W501", "a text that is gone before it can be read",
        '"expect text readable" asks that every text stays for as long as it takes to read it: a quarter of a second for each word, and 0.6 s at least. The time counts from when the last of its letters or words has arrived until the first of them leaves, so a long stagger is taken off it. The message names the text, the time it can be read for and the time it needs. Keep it on screen for longer, let it come in faster, or say it in fewer words. A text that nobody has to read, such as the number of a page or the small print on a thing, says "decorative on", and no expectation asks for its time, its contrast or its margin.',
      ],
      [
        "W502", "more colours than expected",
        '"expect palette <= N" counts the colours that are seen: the names of the palette, and every colour that is written in place. Two that can hardly be told apart count as one, and one that is made with "mix" or "alpha" counts as what it is made from. The colour of a shadow does not count, and neither does what never shows. A duotone, a gradientmap, a threshold and a halftone give everything they are on new colours, and those count in place of the old ones. The message lists what was counted. A piece holds together by its few colours, and the one too many is mostly a grey or a tint that was typed by eye: take one from the palette instead, or raise the number when the colour is meant.',
      ],
      [
        "W503", "more fonts than expected",
        '"expect fonts <= N" counts the families of the texts that are seen; the weights and sizes of one family count once. The message lists them. Two are enough for nearly every piece, one for what is large and one for what is read. Set the odd text in one of the others, or raise the number when the font is meant.',
      ],
      [
        "W504", "a text too close in colour to what is behind it",
        '"expect contrast >= N" compares every text, where it has come to rest, with the topmost opaque thing behind its middle. The measure is the one for web pages: 1 is no difference at all, 21 is black on white, 4.5 is the least for what is to be read and 3 for large type. A text over an image or a pattern is not judged, since what lies behind it is another thing for every letter, and neither is one whose colours are changed by an effect or a blend mode. The message has the number, and what the text was compared with. Make one of the two colours darker or lighter, or lay a plain shape between them. A text with "decorative on" is not judged.',
      ],
      [
        "W505", "a text too close to the edge",
        '"expect margin >= P" asks that every text keeps its distance from the edges of the frame, as a share of the frame\'s shorter side. It is measured from the ink of the letters, where the text has come to rest. A text that is larger than the frame is meant to be cut and does not count. Phones and the apps on them lay buttons and captions over the edges of a video, so 4% is little, and an upright one needs more at the bottom. Move the text in, or make it smaller. A text with "decorative on" can stand anywhere.',
      ],
      [
        "W506", "a longer standstill than expected",
        '"expect still <= T" looks for the longest time in which nothing in the picture changes but its grain, and that is longer than T. The message says from when until when. A picture that stands still looks like a video that has stopped, also where there is something to read. Keep something moving slowly: a camera that creeps in, a "sway", a slow turn. Or let the next thing begin earlier.',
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
export function show(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  return plainNumber(Math.round(n * 1000) / 1000);
}
const px = (n: number): string => `${show(n)}px`;
const deg = (n: number): string => `${show(n)}deg`;
const percent = (ratio: number): string => `${show(ratio * 100)}%`;

/** The stops of a gradient, which say where they are unless they are spaced evenly. */
function stopsOf(stops: readonly GradientStop<RGBA>[]): string[] {
  const even = stops.every((s, i) => Math.abs(s.at - i / (stops.length - 1)) < 1e-6);
  return stops.map((s) => `${hex(s.color)}${even ? "" : ` ${percent(s.at)}`}`);
}

/** A paint as the language writes it. Its numbers are left out where they are what they always are. */
function paint(p: Paint<RGBA> | null): string {
  if (p === null) return "none";
  if (p.kind === "solid") return hex(p.color);
  const inside = "colors" in p ? p.colors.map(hex) : stopsOf(p.stops);
  for (const [name, { kind, default: usual }] of Object.entries(PAINT_NUMBERS[p.kind])) {
    const v = p.values[name]!;
    if (p.kind === "linear") inside.push(deg(v));
    else if (v !== usual) inside.push(`${name}=${kind === "percent" ? percent(v) : kind === "angle" ? deg(v) : kind === "length" ? px(v) : plainNumber(v)}`);
  }
  return `${p.kind}(${inside.join(", ")})`;
}

/** The names in a colour that have a track of their own in a scene. */
function namesIn(color: Color, changing: SceneInfo["colors"]): string[] {
  if (Array.isArray(color)) return [];
  if ("name" in color) return Object.hasOwn(changing, color.name) ? [color.name] : [];
  return color.mix.flatMap((c) => namesIn(c, changing));
}

/** What a colour is made of at a frame: itself, or the two that it is on its way between. */
function partsAt(track: ColorTrack | undefined, still: Color, frame: number): Color[] {
  const keys = track?.keys ?? [];
  if (keys.length === 0) return [still];
  if (frame <= keys[0]!.f) return [keys[0]!.c];
  if (frame >= keys[keys.length - 1]!.f) return [keys[keys.length - 1]!.c];
  const next = nextKey(keys, frame);
  return keys[next]!.ease?.kind === "hold" ? [keys[next - 1]!.c] : [keys[next - 1]!.c, keys[next]!.c];
}

/** So many ways that the words of a text look are told of one by one: with a colour of its own every letter is another. */
const MOST_LOOKS = 4;

/** An ID as it would be written in the script: one the author gave has its `#`; a generated one (`logo/2`, `title:1`) could not be written, and is shown bare. */
export const name = (id: string): string => (isGiven(id) ? `#${id}` : id);

/** Inclusive: `[0, 60)` is "frames 0 to 59". */
export const frames = (start: number, end: number): string => `frames ${show(start)} to ${show(end - 1)}`;

/**
 * The frame at which a move that is under way at `frame` arrives, or `null`
 * when the track is at rest there: before its first key, after its last,
 * between two keys of the same value, or waiting for a step.
 */
function movingUntil(track: Track | ColorTrack | undefined, frame: number): number | null {
  const keys = track?.keys;
  if (keys === undefined) return null;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (a.f <= frame && frame < b.f) return isMove(a, b) ? b.f : null;
  }
  return null;
}

/** The ways that the place of an element has by the names of others; none for one that is in numbers. */
export const tripsOf = (tl: Timeline, id: string): readonly Trip[] => (Object.hasOwn(tl.statements, id) ? tl.statements[id]!.goes : undefined) ?? [];
/** The same for the camera, which in a scene without a "look" of its own has that of the piece. */
export const looksOf = (tl: Timeline, scene: SceneInfo | null): readonly Trip[] => tripsOf(tl, scene?.camera.lookX === undefined ? "/look" : `${scene.name}/look`);

/** Where something is that goes by the names of others, or from where to where it is on its way; null when its numbers say it all. */
function headed(trips: readonly Trip[], frame: number): string | null {
  const i = trips.findIndex(({ start, end }) => start <= frame && frame < end);
  const { at, to, end } = trips[i] ?? {};
  if (at === undefined || (to === undefined && at.of === undefined)) return null;
  const said = ({ of, by }: Stop): string => (of === undefined ? by! : by === undefined ? name(of) : `${name(of)} ${by}`);
  const until = i < trips.length - 1 ? ` until frame ${show(end!)}` : "";
  return to === undefined ? `on ${said(at)}${until}` : `on the way from ${said(at)} to ${said(to)}${until}`;
}

/**
 * One value of the answer, with a note when it is in the middle of a move, has one added to it, or has the colour that the
 * palette gives a name now. `heading` is what `headed` says of a place: of such a one every frame has a key of its own.
 */
function entry(text: string, tracks: readonly (Track | ColorTrack | undefined)[], frame: number, follows: readonly string[] = [], heading: string | null = null): string {
  let until: number | null = null;
  for (const track of tracks) {
    const end = movingUntil(track, frame);
    if (end !== null && (until === null || end > until)) until = end;
  }
  const notes = heading !== null ? [heading] : until === null ? [] : [`moving until frame ${show(until)}`];
  for (const [kind, does] of [["wiggle", "wiggles"], ["sway", "sways"]] as const) if (tracks.some((track) => track !== undefined && "moves" in track && track.moves?.some((m) => m.kind === kind))) notes.push(does);
  if (follows.length > 0) notes.push(`follows ${list([...new Set(follows)])}`);
  return notes.length === 0 ? text : `${text} (${notes.join(", ")})`;
}

/** Where the statement behind an ID is: `file:line`, or nothing when the timeline does not say. */
function where(tl: Timeline, id: string): string {
  const s = Object.hasOwn(tl.statements, id) ? tl.statements[id] : undefined;
  return s === undefined ? "" : `${s.file}:${s.line}`;
}

/** Which copy a group is, and what the loop gave it, or the part it was made of. */
function origin(tl: Timeline, id: string): string {
  const copy = Object.hasOwn(tl.statements, id) ? tl.statements[id]!.copy : undefined;
  if (copy === undefined) return "";
  return copy.n === undefined ? `the part ${copy.part}` : `copy ${copy.i! + 1} of ${copy.n} ($i ${copy.i}, $n ${copy.n}, $t ${show(copy.t!)}${copy.d === undefined ? "" : `, $d ${copy.d}`})`;
}

/** Which drawing of a file an element shows; nothing for any other. */
function drawingOf(tl: Timeline, id: string): string {
  const drawing = Object.hasOwn(tl.statements, id) ? tl.statements[id]!.drawing : undefined;
  return drawing === undefined ? "" : `svg ${drawing.name} ${show(drawing.w)}x${show(drawing.h)} in ${drawing.parts === 1 ? "one part" : `${show(drawing.parts)} parts`}`;
}

/** A picture in rows. */
const rowsOf = ({ cols, rows, size }: Extract<ShapeSpec, { kind: "cells" }>): string => `pixels ${show(cols)}x${show(rows)} of ${px(size)}`;

/** What a group is that is not drawn itself: a text or a drawing of which nothing can be seen, a layout, or a copy. */
function undrawn(tl: Timeline, { id, words }: Layer): string {
  const cells = tl.layers.find((l) => l.of === id && l.shape?.kind === "cells")?.shape;
  const thing = words !== null ? `text ${quoted(words)}` : cells?.kind === "cells" ? rowsOf(cells) : drawingOf(tl, id);
  return thing !== "" ? `${thing}, of which nothing is seen` : [layoutOf(tl, id), origin(tl, id)].filter((part) => part !== "").join(", ");
}

/** How large a layout is and with how many children; nothing for any other group. */
function layoutOf(tl: Timeline, id: string): string {
  const layout = Object.hasOwn(tl.statements, id) ? tl.statements[id]!.layout : undefined;
  return layout === undefined ? "" : `${layout.kind} of ${show(layout.of)}, ${show(layout.w)} x ${show(layout.h)} px`;
}

/** Where a layer has its place from: its slot in a layout, what it goes round, or the group it is in. */
function home(tl: Timeline, layer: Layer): string {
  const info = Object.hasOwn(tl.statements, layer.id) ? tl.statements[layer.id] : undefined;
  if (info?.beside !== undefined) return `${info.beside.word} ${name(info.beside.of)}`;
  if (layer.parent === null) return "";
  const { slot } = info ?? {};
  if (slot === undefined) return `in ${name(layer.parent)}`;
  const of = Object.hasOwn(tl.statements, layer.parent) ? tl.statements[layer.parent]!.layout?.of : undefined;
  return `slot ${show(slot.n)}${of === undefined ? "" : ` of ${show(of)}`}, ${"ring" in slot ? `at ${deg(slot.ring)} on` : `${px(slot.x)} ${px(slot.y)} from the middle of`} ${name(layer.parent)}`;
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
    if (layer.shape?.kind !== "rect") return [layoutOf(tl, layer.id) || "group", origin(tl, layer.id), "drawn as one picture"].filter((part) => part !== "").join(", ");
    const radius = radiusOf(draw) ?? layer.shape.radius;
    return `panel ${show(draw.width)}x${show(draw.height)}${radius === 0 ? "" : ` radius ${show(radius)}`}`;
  }
  if (draw.kind === "text") return `text ${quoted(layer.words ?? "")} ${show(draw.width)}x${show(draw.height)}`;
  const drawing = drawingOf(tl, layer.id);
  if (drawing !== "") return drawing;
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
    case "burst":
      return `burst ${show(shape.count)} ${show(shape.inner)} ${show(shape.outer)}`;
    case "cells":
      return rowsOf(shape);
    case "line": {
      const [x, y] = cornerOf(tl, layer);
      return `line ${show(shape.x1 - x)} ${show(shape.y1 - y)} ${show(shape.x2 - x)} ${show(shape.y2 - y)}`;
    }
    case "path":
      return `path ${quoted(shape.d)}`;
    case "glyphs":
      return `letters ${show(shape.w)}x${show(shape.h)}`;
  }
}

/** What the script's places count from, for something that is in a copy of a loop and is placed in the frame all the same. Its layer counts from the copy. */
const cornerOf = (tl: Timeline, { id }: Layer): readonly [x: number, y: number] => (Object.hasOwn(tl.statements, id) ? tl.statements[id]!.corner : undefined) ?? [0, 0];

/** In brackets, what a place or a size is of the panel around it, when it was written as a share of that. */
function shared(shares: readonly (Track | undefined)[], pixels: readonly (Track | undefined)[], now: number): string {
  if (shares.every((track) => track === undefined)) return "";
  const at = (track: Track | undefined): number => evalTrack(track, now, 0);
  return ` (${shares.map((track) => percent(at(track))).join(" ")} of its panel${pixels.some((track) => at(track) !== 0) ? " and some pixels" : ""})`;
}

/** How far something still is from where it rests, or already away from there: what a ready-made move does to it. Nothing at rest. */
function underway(t: Layer["tracks"], now: number, frame: number): string[] {
  const at = (track: Track | undefined, fallback: number): number => evalTrack(track, now, fallback);
  const parts: readonly (readonly [isOn: boolean, text: string, tracks: (Track | undefined)[]])[] = [
    [at(t.dx, 0) !== 0 || at(t.dy, 0) !== 0, `${px(at(t.dx, 0))} ${px(at(t.dy, 0))} away from there`, [t.dx, t.dy]],
    [at(t.dScale, 1) !== 1, `at ${percent(at(t.dScale, 1))} of its size`, [t.dScale]],
    [at(t.dRotate, 0) !== 0, `turned by ${deg(at(t.dRotate, 0))}`, [t.dRotate]],
    [at(t.dTiltX, 0) !== 0 || at(t.dTiltY, 0) !== 0, `tilted by ${deg(at(t.dTiltX, 0))} ${deg(at(t.dTiltY, 0))}`, [t.dTiltX, t.dTiltY]],
    [at(t.wipeIn, 1) < 1, `uncovered as far as ${percent(at(t.wipeIn, 1))}`, [t.wipeIn]],
    [at(t.wipeOut, 0) > 0, `taken away as far as ${percent(at(t.wipeOut, 0))}`, [t.wipeOut]],
  ];
  return parts.flatMap(([isOn, text, tracks]) => (isOn ? [entry(text, tracks, frame)] : []));
}

/**
 * The placement of a layer at a frame: the properties written for it (those
 * that have a track), in the units of the language. What is not listed is at
 * its default. `now` is the time it is read at, which for what moves in steps
 * is a little before the frame.
 */
function placement(tl: Timeline, layer: Layer, frame: number, now: number, drawnOpacity: number | null, panel: Share): string[] {
  const t = layer.tracks;
  const at = (track: Track | undefined, fallback: number): number => evalTrack(track, now, fallback);
  const out: string[] = [];
  if (t.pinX) {
    const point = Object.hasOwn(tl.statements, layer.id) ? (tl.statements[layer.id]!.pin ?? "") : "";
    const [x, y] = [at(t.pinX, 0) + at(t.pinXShare, 0) * panel.width, at(t.pinY, 0) + at(t.pinYShare, 0) * panel.height];
    out.push(entry(`pin ${point}${point === "" ? "" : " "}at ${px(x)} ${px(y)}${shared([t.pinXShare, t.pinYShare], [t.pinX, t.pinY], now)}`, [t.pinX, t.pinY, t.pinXShare, t.pinYShare], frame));
  }
  if (t.posX || t.posY || t.posZ) {
    const rest = restPosition(layer, tl.width, tl.height);
    const z = t.posZ ? ` ${px(at(t.posZ, 0))}` : "";
    const corner = cornerOf(tl, layer);
    const [x, y] = [at(t.posX, rest[0]) + at(t.posXShare, 0) * panel.width - corner[0], at(t.posY, rest[1]) + at(t.posYShare, 0) * panel.height - corner[1]];
    out.push(entry(`pos ${px(x)} ${px(y)}${z}${shared([t.posXShare, t.posYShare], [t.posX, t.posY], now)}`, [t.posX, t.posY, t.posZ, t.posXShare, t.posYShare], frame, [], headed(tripsOf(tl, layer.id), frame)));
  }
  if (t.scaleX || t.scaleY) {
    const x = at(t.scaleX, 1);
    const y = at(t.scaleY, 1);
    out.push(entry(`scale ${percent(x)}${x === y ? "" : ` ${percent(y)}`}`, [t.scaleX, t.scaleY], frame));
  }
  if (t.rotate) out.push(entry(`rotate ${deg(at(t.rotate, 0))}`, [t.rotate], frame));
  if (t.tiltX || t.tiltY) out.push(entry(`tilt ${deg(at(t.tiltX, 0))} ${deg(at(t.tiltY, 0))}`, [t.tiltX, t.tiltY], frame));
  out.push(...underway(t, now, frame));
  const own = Math.min(1, Math.max(0, at(t.opacity, 1) * at(t.dOpacity, 1)));
  // An element inside a faded group is fainter than its own opacity says.
  const faded = drawnOpacity !== null && Math.abs(drawnOpacity - own) > 1e-9;
  // What goes round something fades with that, by way of a group that nobody has written.
  const beside = layer.parent === `${layer.id}:home` && Object.hasOwn(tl.statements, layer.id) ? tl.statements[layer.id]!.beside : undefined;
  if (t.opacity || faded || own !== 1) out.push(entry(`opacity ${percent(own)}${faded ? ` (${percent(drawnOpacity)} with ${beside === undefined ? "its groups" : name(beside.of)})` : ""}`, [t.opacity, t.dOpacity], frame));
  if (layer.kind === "group" && layer.shape === null && t.radius) out.push(entry(`radius ${px(at(t.radius, 0))}`, [t.radius], frame));
  if (t.turn) out.push(entry(`turn ${deg(at(t.turn, 0))}`, [t.turn], frame));
  // Both go for all that is in a group, and are told of where they are written.
  const group = layer.parent === null || (!layer.fixed && layer.z.length === 0) ? undefined : tl.layers.find((l) => l.id === layer.parent);
  if (layer.fixed && group?.fixed !== true) out.push("fixed on");
  if (layer.z.length > (group?.z.length ?? 0)) out.push(`zindex ${show(layer.z.at(-1)!)}`);
  if (layer.step !== null) out.push(`step ${show(tl.fps / layer.step)}fps`);
  if (layer.echo !== null) out.push(`echo ${layer.echo.count} every ${show(layer.echo.every)}f fade ${percent(layer.echo.fade)}${layer.echo.taper === 0 ? "" : ` taper ${percent(layer.echo.taper)}`}`);
  return out;
}

/**
 * Writes something with colours in it, of which each comes with its track, if it has one, and what it is without; and with the
 * tracks of its numbers.
 */
type Painted = (what: string, colors: readonly (readonly [track: ColorTrack | undefined, still: Color])[], numbers?: readonly (Track | undefined)[]) => string;

/** `changing` is what the layer's scene makes of the palette. */
const paintedAt = (frame: number, changing: SceneInfo["colors"]): Painted => (what, colors, numbers = []) => entry(
  what, [...numbers, ...colors.map(([track]) => track)], frame,
  colors.flatMap(([track, still]) => partsAt(track, still, frame)).flatMap((c) => namesIn(c, changing)),
);

/** How many kinds of paint are told of in one drawing. */
const FEW = 6;
/** What the parts of a drawing are painted with, each paint once, and of many the first ones. */
function fewOf(all: readonly string[]): string[] {
  const each = [...new Set(all)];
  return each.length <= FEW ? each : [...each.slice(0, FEW), `and ${each.length - FEW} more`];
}

/** What a layer is filled with, `as` a fill or as the colour of letters; `now` is what that is at the frame. */
function filled(as: "fill" | "color", { fill, tracks, colors }: Layer, now: Paint<RGBA> | null, painted: Painted): string {
  const what = `${as} ${paint(now)}`;
  if (fill === null) return painted(what, []);
  if (fill.kind === "solid") return painted(what, [[colors.fill, fill.color]]);
  const still = coloursOf(fill);
  return painted(
    what, still.map((color, i) => [colors[`fill.${i}`], color] as const),
    [...Object.keys(fill.values).map((n) => tracks[`fill.${n}`]), ...still.map((_, i) => tracks[`fill.at.${i}`])],
  );
}

/** The stroke of a layer that has one, as it is `now`, with what is said of its lines when that is not what they are without it. */
function edged({ kind, stroke, tracks, colors }: Layer, now: Stroke<RGBA>, painted: Painted): string {
  const rest = kind === "text" ? { cap: "round", join: "round" } : { cap: "butt", join: "miter" };
  const parts = [`stroke ${hex(now.color)} ${px(now.width)}`];
  if (now.cap !== rest.cap) parts.push(`cap ${now.cap}`);
  if (now.join !== rest.join) parts.push(`join ${now.join}`);
  if (now.dash !== null) parts.push(`dash ${now.dash.map(px).join(" ")}`);
  if (now.taper !== null) parts.push(`taper ${now.taper.map(percent).join(" ")}`);
  return painted(parts.join(" "), [[colors.stroke, stroke!.color]], [tracks.strokeWidth]);
}

/** How the outline of a layer is bent; nothing for most. */
const bent = ({ wobble }: Layer): string[] =>
  wobble === null ? [] : [`wobble ${px(wobble.amount)} ${px(wobble.size)}${wobble.every > 0 ? ` every ${show(wobble.every)}f` : ""}`];

/** An effect as it would be written with what it has `now`. */
function effect(effects: readonly Effect[], { kind, values, colors }: EffectDraw, painted: Painted): string {
  const [numbers, paints] = [[...values], [...colors]];
  const parts = EFFECTS[kind].slots.map((slot) => {
    if (slot.kind === "map") return colors.map((color, i) => `${hex(color)} ${percent(values[i]!)}`).join(", ");
    if (slot.kind === "color") return paints.length === 0 ? "" : hex(paints.shift()!);
    const v = numbers.shift() ?? 0;
    return slot.kind === "percent" ? percent(v) : slot.kind === "length" ? px(v) : slot.kind === "angle" ? deg(v) : show(v);
  });
  const own = effects.find((other) => other.kind === kind);
  if (own !== undefined && own.every > 0) parts.push(`every ${show(own.every)}f`);
  return painted([kind, ...parts].filter((part) => part !== "").join(" "), (own?.colors ?? []).map((still, i) => [own!.colorTracks[i], still] as const), Object.values(own?.tracks ?? {}));
}

/** How the letters of a text look: its font, its colour, its stroke. */
function lettering(layer: Layer, draw: DrawLayer, painted: Painted): string[] {
  if (draw.shape?.kind !== "glyphs") return [];
  const out: string[] = [];
  // A key begins with the font and the weight that the letter was found in. A text without a letter has no font to speak of.
  const [, font, weight] = /^(.*):(\d+):\d+:[0-9a-f]+$/.exec(draw.shape.glyphs[0]?.g ?? "") ?? [];
  if (font !== undefined) out.push(`font ${quoteString(font)}`);
  out.push(`size ${px(draw.shape.size)}`);
  if (weight !== undefined) out.push(`weight ${weight}`);
  out.push(filled("color", layer, draw.fill, painted));
  if (draw.stroke !== null) out.push(edged(layer, draw.stroke, painted));
  out.push(...bent(layer));
  return out;
}

/** The box around the pieces of a text, as it was laid out. A piece may be in a group of the text that moves by itself. */
function around(pieces: readonly Layer[]): { width: number; height: number } {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const groups = new Map(pieces.filter((p) => p.shape === null).map((p) => [p.id, p.slot] as const));
  for (const { shape, slot, parent } of pieces) {
    if (shape === null || slot === null || "ring" in slot) continue;
    const { w, h } = shapeBox(shape);
    const home = groups.get(parent ?? "");
    const [x, y] = home && !("ring" in home) ? [home.x + slot.x, home.y + slot.y] : [slot.x, slot.y];
    [x0, y0, x1, y1] = [Math.min(x0, x - w / 2), Math.min(y0, y - h / 2), Math.max(x1, x + w / 2), Math.max(y1, y + h / 2)];
  }
  return { width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}

/** What a letter, a word or a line of a text, or a part of a drawing, can have for itself, by the names of the tracks. */
const OF_A_UNIT: readonly (readonly [what: string, tracks: readonly string[]])[] = [
  ["pos", ["posX", "posY", "posZ", "posXShare", "posYShare"]], ["scale", ["scaleX", "scaleY"]], ["rotate", ["rotate"]], ["tilt", ["tiltX", "tiltY"]], ["opacity", ["opacity"]], ["blur", ["blur"]],
  ["trim", ["trimStart", "trimEnd"]],
];

/** For a part of a text that does something by itself, or a part of a drawing, both of which have a number behind a dot: what it is a part of, which one, and of how many. */
export function partOf(tl: Timeline, { id, of }: Layer): { whole: string; number: number; count: number } | null {
  const numberOf = (other: string): number => (of !== null && other.startsWith(`${of}.`) && /^\d+$/.test(other.slice(of.length + 1)) ? Number(other.slice(of.length + 1)) : 0);
  const number = numberOf(id);
  return of === null || number === 0 ? null : { whole: of, number, count: tl.layers.filter((l) => l.of === of && numberOf(l.id) > 0).length };
}

/** What a letter, a word or a line is called, or a part of a drawing, which has no words. */
const unitName = ({ id, words }: Layer): string => (words === null ? name(id) : `${name(id)} ${quoted(words)}`);

/** How the letters, words or lines of a text, or the parts of a drawing, follow each other, what the lines written for them came to for the first, and in what the others are different from it. */
function followed(tl: Timeline, units: readonly Layer[], frame: number): string[] {
  const [first, ...others] = units;
  const became = Object.hasOwn(tl.statements, first!.id) ? tl.statements[first!.id]!.became : undefined;
  // Without lines of their own they come and go by a line of the whole text, and that has been told.
  const alike = new Set(units.map(({ start, tracks }) => (OF_A_UNIT.some(([, names]) => names.some((track) => tracks[track] !== undefined)) ? Number.NaN : start)));
  if (became === undefined && Object.hasOwn(tl.statements, first!.of ?? "") && tl.statements[first!.of!]!.moves !== undefined && [...alike].every((start) => !Number.isNaN(start))) return [];
  const starts = units.map((u) => u.start);
  const steps = new Set(starts.slice(1).map((start, i) => start - starts[i]!));
  const [step] = steps;
  const there = units.filter((u) => frame >= u.start && frame < u.end).length;
  const how = others.length === 0 ? `from frame ${show(starts[0]!)}`
    : steps.size === 1 && step! > 0 ? `each ${step === 1 ? "a frame" : `${show(step!)} frames`} after the one before, from frame ${show(starts[0]!)}`
    : steps.size === 1 && step === 0 ? `all from frame ${show(starts[0]!)}`
    : `the first from frame ${show(Math.min(...starts))} and the last from frame ${show(Math.max(...starts))}`;
  const out = [`${units.length === 1 ? "one part that does" : `${units.length} parts that do`} something by ${units.length === 1 ? "itself" : "themselves"}, ${how}${there < units.length ? `; ${there} of them ${there === 1 ? "is" : "are"} there` : ""}`];
  if (became !== undefined) out.push(`${unitName(first!)} came to: ${became}`);
  if (others.length === 0) return out;
  /** What a unit does, by its own time: the same words for two of them when they do the same. */
  const does = (unit: Layer, tracks: readonly string[]): string => JSON.stringify(tracks.map((track) => {
    const { keys = [], moves = [] } = unit.tracks[track] ?? {};
    return [keys.map((k) => [show(k.f - unit.start), show(k.v), k.ease]), moves.map((m) => [m.kind, m.amount, m.period, m.seed])];
  }));
  const paints = (unit: Layer, paint: "fill" | "stroke"): string => JSON.stringify([unit[paint], (unit.colors[paint]?.keys ?? []).map((k) => [show(k.f - unit.start), k.c, k.ease])]);
  const other = OF_A_UNIT.filter(([, tracks]) => others.some((unit) => does(unit, tracks) !== does(first!, tracks))).map(([what]) => what);
  if (others.some((unit) => unit.kind === "text" && first!.kind === "text" && paints(unit, "fill") !== paints(first!, "fill"))) other.push("color");
  // One part is another colour than the next in most drawings. What is written for them is told of.
  for (const paint of ["fill", "stroke"] as const) if (first!.kind === "shape" && new RegExp(`(^|; )${paint} `).test(became ?? "") && others.some((unit) => paints(unit, paint) !== paints(first!, paint))) other.push(paint);
  out.push(`the others ${other.length === 0 ? "do the same" : `differ in ${list(other)}`}`);
  return out;
}

/** What the words of a text are while it is typed, looked for or counted, and nothing when they are its last ones. `pieces` are the layers it is drawn in, and `seen` those of them that are drawn. */
function reading(text: Layer, pieces: readonly Layer[], seen: ReadonlySet<Layer>, now: number): string[] {
  const words = text.words ?? "";
  let [said, from] = ["", 0];
  for (const piece of pieces) {
    const own = piece.words ?? "";
    const at = Math.max(from, words.indexOf(own, from));
    if (seen.has(piece)) said += words.slice(from, at) + (entryAt(piece.film ?? [], now)?.words ?? own);
    from = at + own.length;
  }
  return said.trim() === words.trim() ? [] : [`it reads ${quoted(said.trim())} now`];
}

/** The ways in which an element comes, goes and changes, each with what it comes to, whether or not it is on at the frame. */
function ways(tl: Timeline, { id }: Layer, frame: number): string[] {
  const moves = Object.hasOwn(tl.statements, id) ? (tl.statements[id]!.moves ?? []) : [];
  return moves.map(({ line, start, end, does, of, others }) => {
    const first = of === undefined ? "" : `${name(of)} ${quoted(tl.layers.find((l) => l.id === of)?.words ?? "")} `;
    return `${line}, from frame ${show(start)} to ${show(end)}${frame >= start && frame < end ? ", on now" : ""}: ${first}${does}${others === undefined ? "" : `; ${others}`}`;
  });
}

/** What lies over an element at the moment, from the layers that are drawn for it. */
function laidOver(over: readonly DrawLayer[]): string[] {
  const things = new Map<string, number>();
  for (const { id, fill } of over) {
    const what = id.endsWith("/cursor") ? "the cursor" : fill === null ? "an outline" : `a block ${paint(fill)}`;
    things.set(what, (things.get(what) ?? 0) + 1);
  }
  return things.size === 0 ? [] : [`over it now: ${list([...things].map(([what, n]) => (n === 1 ? what : `${n} times ${what}`)))}`];
}

/** Whether a path is held by the point that its numbers count from. */
function isByOrigin({ shape, width, height, ax, ay }: DrawLayer): boolean {
  if (shape?.kind !== "path") return false;
  const { x, y } = pathBounds(shape.d);
  return Math.abs(x + ax * width) < 1e-3 && Math.abs(y + ay * height) < 1e-3;
}

/** Everything else written for a drawn layer: its size, its paint, and what is done to its picture. `now` is as in `placement`. */
function appearance(layer: Layer, draw: DrawLayer, frame: number, now: number, painted: Painted): string[] {
  const t = layer.tracks;
  const out: string[] = [];
  if (t.count) out.push(entry(`count ${show(evalTrack(t.count, now, 0))}`, [t.count], frame));
  if (t.w || t.h) out.push(entry(`size ${px(draw.width)} ${px(draw.height)}${shared([t.wShare, t.hShare], [t.w, t.h], now)}`, [t.w, t.h, t.wShare, t.hShare], frame));
  const radius = radiusOf(draw);
  if (t.radius && radius !== undefined) out.push(entry(`radius ${px(radius)}`, [t.radius], frame));
  if (draw.trim !== null) out.push(entry(`trim ${percent(draw.trim[0])} ${percent(draw.trim[1])}`, [t.trimStart, t.trimEnd], frame));
  // What a panel is painted with is the first thing in its picture.
  const own = draw.kind === "picture" ? draw.picture?.layers.find((l) => l.id === draw.id) : draw;
  // What is only lines has no inside that a fill could be seen in.
  if (own !== undefined && (own.kind === "backdrop" || (own.kind === "shape" && own.shape?.kind !== "line" && own.shape?.kind !== "burst"))) out.push(filled("fill", layer, own.fill, painted));
  const stroke = draw.picture?.edge?.stroke ?? draw.stroke;
  if (stroke !== null && draw.kind !== "text") out.push(edged(layer, stroke, painted));
  if (draw.kind !== "text") out.push(...bent(layer));
  for (const e of draw.effects) out.push(effect(layer.effects, e, painted));
  if (draw.blur !== 0) out.push(entry(`blur ${px(draw.blur)}`, [t.blur, t.dBlur], frame));
  if (draw.kind !== "backdrop") {
    if (draw.ax !== 0.5 || draw.ay !== 0.5) out.push(`anchor ${isByOrigin(draw) ? "origin" : `${percent(draw.ax)} ${percent(draw.ay)}`}`);
    if (draw.blend !== "normal") out.push(`blend ${draw.blend}`);
    if (layer.kind === "group" && layer.shape !== null && !layer.clip) out.push("clip off");
    if (layer.kind === "group" && layer.shape === null && layer.words === null && layer.flat) out.push("flat on");
    if (draw.mask !== null) out.push(`mask ${draw.mask.layer.id}${draw.mask.invert ? " invert" : ""}`);
    if (!layer.motionBlur) out.push("motionblur off");
  }
  return out;
}

/** What is told of one element or group: its line, what the line of the script came to, its values one by one, and what is to be said of parts of it. */
export interface Described {
  head: string;
  became: string | undefined;
  values: readonly string[];
  more: readonly string[];
}

/** What a transition is, as a script writes it: its name and what it takes, with the colours as they are on this frame. */
function written({ kind, values, colors }: TransitionDraw): string {
  const painted = colors.map(hex).join(", ");
  const said: Record<TransitionKind, string> = {
    fade: "", zoom: "", blur: ` ${px(values[0]!)}`, wipe: ` ${deg(values[0]!)}`, glow: ` ${painted}`, blocks: ` ${painted}`,
    scramble: ` ${deg(values[1]!)} rows ${values[0]!}${painted === "" ? "" : ` bars ${painted}`}`,
  };
  return `${kind}${said[kind]}`;
}

/** What one scene makes of a frame besides its layers: the palette, the camera, the finish and what is done to the whole of it. */
function sceneLook(tl: Timeline, scene: SceneInfo | null, frame: number, { effects, blur }: Pick<Picture, "effects" | "blur">): string[] {
  const lines: string[] = [];
  if (scene !== null && Object.keys(scene.colors).length > 0) {
    const meaning = meaningAt(tl, scene, frame);
    lines.push(`palette: ${Object.entries(scene.colors).map(([color, track]) =>
      entry(`${color} ${hex(meaning({ name: color, alpha: 1 }))}`, [track], frame, partsAt(track, [0, 0, 0, 0], frame).flatMap((c) => namesIn(c, scene.colors)))).join(", ")}`);
  }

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
    entry(`look ${px(at(cam.lookX, tl.width / 2))} ${px(at(cam.lookY, tl.height / 2))} ${px(at(cam.lookZ, 0))}`, [cam.lookX, cam.lookY, cam.lookZ], frame, [], headed(looksOf(tl, scene), frame)),
    entry(`zoom ${percent(at(cam.zoom, 1))}`, [cam.zoom], frame),
    entry(`orbit ${deg(at(cam.yaw, 0))} ${deg(at(cam.pitch, 0))}`, [cam.yaw, cam.pitch], frame),
    entry(`roll ${deg(at(cam.roll, 0))}`, [cam.roll], frame),
    ...(at(cam.dof, 0) === 0 ? [] : [focus()]),
  ].join(", ")}`);

  const ft = finishTracks(tl, scene);
  const fin = finishAt(ft, frame);
  const finish: string[] = [];
  if (blur !== 0) finish.push(entry(`blur ${px(blur)}`, [ft.blur], frame));
  if (fin.exposure !== 0) finish.push(entry(`exposure ${show(fin.exposure)}`, [ft.exposure], frame));
  if (fin.contrast !== 1) finish.push(entry(`contrast ${percent(fin.contrast)}`, [ft.contrast], frame));
  if (fin.saturation !== 1) finish.push(entry(`saturation ${percent(fin.saturation)}`, [ft.saturation], frame));
  if (fin.temperature !== 0) finish.push(entry(`temperature ${show(fin.temperature)}`, [ft.temperature], frame));
  if (fin.vignette !== 0) finish.push(entry(`vignette ${percent(fin.vignette)}`, [ft.vignette], frame));
  if (fin.grain !== 0) finish.push(entry(`grain ${percent(fin.grain)}`, [ft.grain], frame));
  if (fin.rgbsplit !== 0) finish.push(entry(`rgbsplit ${px(fin.rgbsplit)}`, [ft.rgbsplit], frame));
  if (fin.flash !== 0) finish.push(`flash ${percent(fin.flash)} ${hex([fin.flashColor[0], fin.flashColor[1], fin.flashColor[2], 1])}`);
  lines.push(`finish: ${finish.length === 0 ? "nothing set" : finish.join(", ")}`);
  if (scene !== null && effects.length > 0) {
    lines.push(`effects on the scene: ${effects.map((e) => effect(scene.effects, e, paintedAt(frame, scene.colors))).join(", ")}`);
  }
  return lines;
}

/**
 * What is on screen at a frame, and which line of the script put it there:
 * the scene and what it makes of the palette, the camera, the finish, every layer that is drawn (back to
 * front, with the values written for it as they stand at that frame), the
 * groups those layers are in, and the other statements with an ID that are in
 * effect. Each layer and statement is named by its ID and its `file:line`. What
 * comes from a part or a loop says which copy it is, and a line with something
 * in it to work out is shown as it came out.
 *
 * A frame outside the piece, and a piece with no frames, get one line that
 * says so.
 */
export const explainAt = (tl: Timeline, frame: number): string => describedAt(tl, frame).text;

/** The same, and besides the text what it says of each element and group, by its ID. Of a `part` of one, which the text only counts, there is something to be said too. */
export function describedAt(tl: Timeline, frame: number, part: Layer | null = null): { text: string; of: ReadonlyMap<string, Described> } {
  const lines: string[] = [];
  const of = new Map<string, Described>();
  const done = (): ReturnType<typeof describedAt> => ({ text: lines.map((l) => `${l}\n`).join(""), of });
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

  // While one goes over into the next there are two, and each has a picture of its own.
  const [first = null, next] = scenesAt(tl, frame);
  const recipe = frameRecipe(tl, frame);
  const { transition } = recipe;
  if (next !== undefined && transition !== null) {
    const { length } = next.transition!;
    const step = transition.steps === 0 ? "" : `, step ${Math.min(transition.steps, Math.floor(transition.step) + 1)} of ${transition.steps}`;
    lines.push(`transition ${written(transition)} from scene ${first!.name} to scene ${next.name}: frame ${show(Math.floor(frame - next.start) + 1)} of ${show(length)}${step}, ${show(Math.round(transition.eased * 100))}% of the way`);
  }
  /** The scene that is told of. */
  let scene = first;
  const heading = (): void => {
    if (scene === null) lines.push("no scene covers this frame");
    else {
      lines.push(`scene ${scene.name}, ${frames(scene.start, scene.end)}`);
      if (scene.intent !== null) lines.push(`  intent: ${scene.intent}`);
      for (const note of scene.notes) lines.push(`  note: ${note}`);
      for (const { frame: at, note } of scene.moments ?? []) lines.push(`  note of frame ${show(at)}: ${note}`);
    }
  };
  if (transition === null) heading();

  const marks = Object.keys(tl.marks).filter((m) => Math.floor(tl.marks[m]!) === Math.floor(frame));
  if (marks.length > 0) lines.push(`marks on this frame: ${marks.join(", ")}`);

  const byId = new Map(tl.layers.map((l) => [l.id, l] as const));
  const { clock, panel } = layersAt(tl, frame, layerIndex(tl));
  const paints = (layer: Layer): Painted => paintedAt(frame, (tl.scenes.find((s) => s.name === layer.scene) ?? scene)?.colors ?? {});
  /** What has been told of in the picture that is told of, and for what is in two of them the scene of the first. */
  const shown = new Set<string>();
  const before = new Map<string, string>();
  /** What lies over each element for a while, by the element's ID. */
  const over = new Map<string, DrawLayer[]>();
  const drawnOf = new Map<string, DrawLayer>();
  const gather = (layers: readonly DrawLayer[]): void => {
    for (const draw of layers) {
      drawnOf.set(draw.id, draw);
      const layer = byId.get(draw.id);
      if (layer !== undefined && isOver(layer) && draw.opacity > 0) over.set(layer.of!, [...(over.get(layer.of!) ?? []), draw]);
      if (draw.picture !== null) gather(draw.picture.layers);
      if (draw.mask !== null) gather([draw.mask.layer]);
    }
  };
  /** One layer or group: its ID, what it is, the group it is in, where it was written; then its values, and what is to be said of parts of it. */
  const describe = (layer: Layer, kind: string, values: string[], more: string[] = []): void => {
    shown.add(layer.id);
    const head = [name(layer.id), kind, home(tl, layer), where(tl, layer.id)].filter((p) => p !== "").join("  ");
    const became = Object.hasOwn(tl.statements, layer.id) ? tl.statements[layer.id]!.became : undefined;
    const all = [...more, ...ways(tl, layer, frame), ...laidOver(over.get(layer.id) ?? [])];
    const known = of.get(layer.id);
    const told = { head, became, values, more: all };
    // By itself it is what the scene that is mostly seen makes of it.
    if (known === undefined || scene === sceneAt(tl, frame)) of.set(layer.id, told);
    if (known !== undefined && JSON.stringify(known) === JSON.stringify(told)) {
      lines.push(`  ${name(layer.id)}  as in scene ${before.get(layer.id)!}`);
      return;
    }
    before.set(layer.id, scene?.name ?? "");
    lines.push(`  ${head}`);
    if (became !== undefined) lines.push(`    came to: ${became}`);
    if (values.length > 0) lines.push(`    ${values.join(", ")}`);
    for (const line of all) lines.push(`    ${line}`);
  };
  /** Where a piece is that moves by itself, and what else it does then. */
  const pieceNow = (piece: Layer): string[] => {
    const { blur, dBlur, trimStart, trimEnd } = piece.tracks;
    const at = clock(piece, frame);
    const soft = evalTrack(blur, at, 0) + evalTrack(dBlur, at, 0);
    return [
      ...placement(tl, piece, frame, at, null, panel(piece, frame)),
      ...(trimStart || trimEnd ? [entry(`trim ${percent(evalTrack(trimStart, at, 0))} ${percent(evalTrack(trimEnd, at, 1))}`, [trimStart, trimEnd], frame)] : []),
      ...(blur || soft !== 0 ? [entry(`blur ${px(soft)}`, [blur, dBlur], frame)] : []),
    ];
  };
  /** What there is to say of pieces that move by themselves: how they follow each other, and what one of them does right now. */
  const byThemselves = (units: readonly Layer[]): string[] => {
    const moving = units.find((unit) => frame >= unit.start && frame < unit.end && Object.values(unit.tracks).some((track) => movingUntil(track, frame) !== null));
    return [...(units.length === 0 ? [] : followed(tl, units, frame)), ...(moving === undefined ? [] : [`${unitName(moving)} now: ${pieceNow(moving).join(", ")}`])];
  };
  /** Something of which only what lies over it can be seen yet, or still. */
  const unseen = (layer: Layer): void =>
    describe(layer, `${layer.words !== null ? `text ${quoted(layer.words)}` : isPanel(layer) ? "panel" : layer.shape?.kind ?? layer.kind}, of which nothing is seen`, placement(tl, layer, frame, clock(layer, frame), null, panel(layer, frame)));
  /** How far a piece of something is faded by itself, and by what it is in as a part of that. */
  const faded = (piece: Layer | undefined): number => {
    if (piece === undefined || piece.of === null) return 1;
    const { opacity, dOpacity } = piece.tracks;
    const now = clock(piece, frame);
    return Math.min(1, Math.max(0, evalTrack(opacity, now, 1) * evalTrack(dOpacity, now, 1))) * faded(byId.get(piece.parent ?? ""));
  };
  /** How much is seen of something in pieces but for what they do by themselves; null when none of them can tell. */
  const seenOf = (whole: DrawLayer | null, drawn: readonly { piece: Layer; draw: DrawLayer }[]): number | null => {
    const shares = drawn.flatMap(({ piece, draw }) => (faded(piece) > 0 ? [draw.opacity / faded(piece)] : []));
    return shares.length === 0 ? null : (whole?.opacity ?? 1) * Math.max(...shares);
  };
  const decorative = (text: Layer): string[] => (isDecorative(tl, text) ? ["decorative on"] : []);
  /**
   * A text in pieces is one text to whoever wrote it: it is told of once, where its first piece is, and then how its
   * words look, if they do not all look the same. `whole` is its picture, when it is drawn as one.
   */
  const describeText = (text: Layer, whole: DrawLayer | null, among: readonly DrawLayer[]): void => {
    const pieces = tl.layers.filter((l) => l.of === text.id && !isOver(l));
    const draws = new Map(among.map((l) => [l.id, l] as const));
    const drawn = pieces.flatMap((piece) => {
      const draw = draws.get(piece.id);
      return draw === undefined ? [] : [{ piece, draw }];
    });
    // What moves by itself has a number behind a dot, and any other piece one behind a colon.
    const units = pieces.filter((piece) => piece.id.startsWith(`${text.id}.`) && !piece.id.includes(":", text.id.length));
    const looks = new Map<string, string[]>();
    for (const { piece, draw } of drawn) {
      const look = [...(units.includes(piece) ? [] : pieceNow(piece)), ...lettering(piece, draw, paints(piece))].join(", ");
      looks.set(look, [...(looks.get(look) ?? []), quoted(piece.words ?? "")]);
    }
    const one = drawn[0]!.draw;
    const now = clock(text, frame);
    const seen = new Set(drawn.filter(({ draw }) => draw.opacity > 0).map(({ piece }) => piece));
    const changes = tl.statements[text.id]?.moves?.some(({ line }) => line === "type" || line === "decode") || text.tracks.count !== undefined;
    describe(text, what(tl, text, { ...one, ...around(pieces) }), [
      ...placement(tl, text, frame, now, seenOf(whole, drawn), panel(text, frame)),
      ...(looks.size === 1 ? looks.keys() : []),
      ...appearance(text, { ...(whole ?? one), ax: text.anchorX, ay: text.anchorY }, frame, now, paints(text)),
      ...decorative(text),
    ], [
      ...(looks.size === 1 ? [] : [...looks].slice(0, MOST_LOOKS).map(([look, words]) => `${words.join(", ")}: ${look}`)),
      ...(looks.size > MOST_LOOKS ? [`and ${looks.size - MOST_LOOKS} more that look different`] : []),
      ...(changes ? reading(text, pieces.filter((piece) => piece.shape !== null), seen, now) : []),
      ...byThemselves(units),
    ]);
  };

  /** The same for a picture in rows and for the parts of a drawing: one thing, with all of its colours. */
  const describeDrawing = (whole: Layer, drawing: DrawLayer | null, among: readonly DrawLayer[]): void => {
    const pieces = tl.layers.filter((l) => l.of === whole.id && !isOver(l));
    const drawn = pieces.flatMap((piece) => among.filter((l) => l.id === piece.id).map((draw) => ({ piece, draw })));
    const one = drawn[0]!.draw;
    const now = clock(whole, frame);
    // The parts have the line of the drawing, unless something is said of each of them.
    const [own, first] = [whole, pieces[0]!].map(({ id }) => tl.statements[id]);
    const units = one.shape?.kind === "path" && (own?.line !== first?.line || own?.file !== first?.file) ? pieces : [];
    const colors = one.shape?.kind === "cells"
      // The first is the fill, unless there is no cell that has it: the pieces are numbered then as well.
      ? drawn.map(({ piece, draw }, i) => filled("fill", piece, draw.fill, paints(piece)).replace(/^fill/, i === 0 ? "fill" : "key"))
      : [
          ...(one.trim === null || units.length > 0 ? [] : [entry(`trim ${percent(one.trim[0])} ${percent(one.trim[1])}`, [drawn[0]!.piece.tracks.trimStart, drawn[0]!.piece.tracks.trimEnd], frame)]),
          ...fewOf(drawn.flatMap(({ piece, draw }) => (draw.fill === null ? [] : [filled("fill", piece, draw.fill, paints(piece))]))),
          ...fewOf(drawn.flatMap(({ piece, draw }) => (draw.stroke === null ? [] : [edged(piece, draw.stroke, paints(piece))]))),
          ...bent(drawn[0]!.piece),
        ];
    describe(whole, what(tl, whole, one), [
      ...placement(tl, whole, frame, now, seenOf(drawing, drawn), panel(whole, frame)),
      ...fewOf(drawn.flatMap(({ piece }) => underway(piece.tracks, clock(piece, frame), frame))),
      ...colors,
      ...appearance(whole, { ...one, kind: "picture", picture: null, fill: null, stroke: null, trim: null, ax: whole.anchorX, ay: whole.anchorY, ...(drawing && { effects: drawing.effects, blur: drawing.blur, blend: drawing.blend, mask: drawing.mask }) }, frame, now, paints(whole)),
    ], byThemselves(units));
  };

  /** One word, letter or line, or one part of a drawing: what it does by itself, and how it is painted. The rest is said of the whole. */
  const describePart = (one: Layer): void => {
    const { whole, number, count } = partOf(tl, one)!;
    const pieces = one.shape === null ? tl.layers.filter((l) => l.parent === one.id) : [one];
    if (of.has(one.id) && !pieces.some(({ id }) => drawnOf.has(id))) return;
    const looks = new Set(pieces.flatMap((piece) => {
      const draw = drawnOf.get(piece.id);
      if (draw === undefined) return [];
      if (draw.kind === "text") return [lettering(piece, draw, paints(piece)).join(", ")];
      return [[...(draw.fill === null ? [] : [filled("fill", piece, draw.fill, paints(piece))]), ...(draw.stroke === null ? [] : [edged(piece, draw.stroke, paints(piece))]), ...bent(piece)].join(", ")];
    }));
    of.set(one.id, {
      head: `${unitName(one)}  part ${number} of ${count} in ${name(whole)}  ${where(tl, one.id)}`,
      became: Object.hasOwn(tl.statements, one.id) ? tl.statements[one.id]!.became : undefined,
      values: [...pieceNow(one), ...(looks.size === 1 ? looks : [])],
      more: laidOver((over.get(whole) ?? []).filter(({ id }) => id.startsWith(`${one.id}/`))),
    });
  };

  /** The masks of a picture. */
  const masks = new Map<string, DrawLayer>();
  /** The layers of one picture. What is in a picture among them comes after it. */
  const tell = (layers: readonly DrawLayer[]): void => {
    for (const draw of layers) {
      const layer = byId.get(draw.id);
      if (layer === undefined || shown.has(layer.of ?? "")) continue;
      if (draw.mask !== null) masks.set(draw.mask.layer.id, draw.mask.layer);
      if (isOver(layer)) {
        const under = byId.get(layer.of!);
        // What is told of what lies over something stands with that. A group is told of below, and of a text whether it is seen depends on its pieces.
        if (under !== undefined && !shown.has(under.id) && (under.kind !== "group" || isPanel(under))) unseen(under);
        continue;
      }
      const whole = layer.of === null ? undefined : byId.get(layer.of);
      if (whole !== undefined) {
        (whole.words === null ? describeDrawing : describeText)(whole, null, layers);
        continue;
      }
      if (draw.picture !== null && layer.words !== null) {
        describeText(layer, draw, draw.picture.layers);
        continue;
      }
      if (draw.picture !== null && tl.layers.some((l) => l.of === layer.id && !isOver(l) && draw.picture!.layers.some(({ id }) => id === l.id))) {
        describeDrawing(layer, draw, draw.picture.layers);
        continue;
      }
      const [now, painted] = [clock(layer, frame), paints(layer)];
      const placed = draw.kind === "backdrop" ? [] : placement(tl, layer, frame, now, draw.opacity, panel(layer, frame));
      describe(layer, what(tl, layer, draw), [...placed, ...(draw.kind === "text" ? lettering(layer, draw, painted) : []), ...appearance(layer, draw, frame, now, painted), ...decorative(layer)], layer.film === null ? [] : reading(layer, [layer], new Set([layer]), now));
      // The first may be the fill of the group itself, which has been named.
      if (draw.picture !== null) tell(draw.picture.layers.filter((child) => child.id !== draw.id));
    }
  };
  /** All that is in one picture, under a title. */
  const tellAll = ({ layers }: Picture, title: string): void => {
    for (const held of [shown, over, drawnOf, masks]) held.clear();
    gather(layers);
    lines.push(`${title}${layers.length === 0 ? ": nothing" : ", back to front:"}`);
    tell(layers);
    if (part !== null) describePart(part);
    if (masks.size > 0) lines.push("masks, which are not drawn themselves:");
    // A mask may have a mask, and then the list grows while it is read.
    for (const mask of masks.values()) tell([mask]);
  };
  if (transition === null) {
    lines.push(...sceneLook(tl, scene, frame, recipe.picture));
    tellAll(recipe.picture, "drawn");
  } else {
    // What is done to both scenes alike may be done once, to what lies over both as well.
    const treated = (picture: Picture): Picture => (recipe.over !== null && picture.effects.length === 0 && picture.blur === 0 ? recipe.over : picture);
    for (const [one, picture] of [[first, recipe.picture], [next!, recipe.next!.picture]] as const) {
      scene = one;
      heading();
      lines.push(...sceneLook(tl, one, frame, treated(picture)));
      tellAll(picture, "drawn");
    }
    if (recipe.over !== null && recipe.over.layers.length > 0) tellAll(recipe.over, "over both scenes");
  }

  // Any other group is not drawn, but what is written for it moves everything inside it.
  const alive = (layer: Layer): boolean => {
    let cur: Layer | undefined = layer;
    for (let i = 0; cur !== undefined && i < 64; i++) {
      if (!(frame >= cur.start && frame < cur.end)) return false;
      cur = cur.parent === null ? undefined : byId.get(cur.parent);
    }
    return true;
  };
  // The groups in a text are told of with the text, and one that the compiler made to put something around another thing is no group of the author's.
  const groups = tl.layers.filter((l) => l.kind === "group" && l.of === null && alive(l) && !of.has(l.id));
  if (groups.length > 0) lines.push("groups:");
  for (const group of groups) describe(group, undrawn(tl, group), placement(tl, group, frame, clock(group, frame), null, panel(group, frame)));

  const named = Object.keys(tl.statements).filter((id) => {
    const s = tl.statements[id]!;
    return isGiven(id) && !byId.has(id) && frame >= s.start && frame < s.end;
  });
  if (named.length > 0) lines.push("named statements in effect:");
  for (const id of named) {
    const s = tl.statements[id]!;
    lines.push(`  ${name(id)}  ${s.file}:${s.line}  ${frames(s.start, s.end)}`);
    if (s.became !== undefined) lines.push(`    came to: ${s.became}`);
  }
  return done();
}
