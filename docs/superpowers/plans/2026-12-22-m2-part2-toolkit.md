# Milestone 2, Part 2: The Motion Toolkit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The language can say what the five references do (text by the letter with ready-made entrances, layouts, print treatments, patterns, drawn lines, a camera that goes from word to word, transitions), Claude has tools that answer with pictures, and the four studies are finished pieces that hold up beside what they study.

**Architecture:** What a line of the language means is still decided by the compiler alone: a unit of text, a slot, an entrance, a place by name all end as layers, slots and tracks that the recipe already reads. The engine gains single passes in two tables (effects, patterns) and one more (transitions) that joins two finished pictures. The command line and a new MCP server are two doors to the same `Session`.

**Tech Stack:** as in Part 1, plus `@modelcontextprotocol/sdk` 1.32.3 (MIT), used only by `packages/mcp` and only its server over stdio.

**Spec:** `docs/superpowers/specs/2026-12-21-motion-toolkit-design.md` ("the design"; section numbers below are its). The four studies (now finished, as `examples/{cards,type,scramble,pop}`) are the acceptance test. `docs/research/references/timings.md` holds the numbers behind every default.

## Global Constraints

- Everything under "Global Constraints" in Part 1 (`2026-12-21-m2-part1-groundwork.md`) still holds: one renderer for preview, board and export, deterministic output, no weakened test, every new word known to the parser, `vs fmt`, `vs explain`, the suggestions and `language.md` in the task that adds it.
- Interfaces are named as Part 1 and the design's section 12 have them. Where a stream of Part 1 built something under another name, that name wins; the lead corrects this file when the streams are merged.
- A default time is a time: `10f` in the design's tables is a sixth of a second at any frame rate.
- Codes given out here, so that no two streams take the same: `E216` nothing to count in this text · `E217` a drawing that cannot be read · `E309` a place that cannot be reached by name · `E310` no room for a transition · `W409` an entrance and an exit that had to be shortened · `W410` parts of a drawing that are left out · `W501` to `W506` broken expectations. Everything else has a code already: an unknown word is `E201`, a word in the wrong place `E212`, a number out of range `E209`.
- No picture is judged by its tests alone. Every task that draws ends with a sheet of what it draws, looked at enlarged, beside the lines of `timings.md` that it is for.
- Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. **Empty and one-letter texts** with units, `in … by`, `type`, `decode` and `count`: nothing breaks, nothing is `NaN`, a single letter behaves as a whole text would. Tests in Tasks 10 and 11.
2. **`in` and `out` on an element that is too short for both**, with a stagger that alone is longer than the element: both are shortened, `W409` says so, and the element is still seen. Test in Task 11.
3. **Layouts with nothing in them,** with one child, with a child of no size, and a hugging panel inside a hugging panel: a box of no size and no error. Test in Task 12.
4. **A transition with no scene before it, longer than one of its scenes, or meeting the next transition,** and a name that stands for something in another scene, gone by then, or waiting for the one that asks: one clear error, no endless loop. Tests in Task 17.
5. **`vs_apply` on a file that somebody has changed since, or that has Windows line ends:** the first is refused with what stands there now, the second keeps its line ends. Test in Task 19.

## Order

| Stream | Tasks | Starts |
|---|---|---|
| text | 10 Letters, words and lines · 11 Ready-made moves, typing, decoding, counting · 18 `expect` | first |
| layout and lines | 12 Layouts, `pin`, `around`, `under` · 16 Lines | first |
| effects | 13 Treatments and displacements · 14 Patterns · 15 Echo and reflection | first |
| tools | 19 Ranges, drafts, single frames, the MCP server | when one of the first three is done |
| scenes | 17 Space and scenes | when 12 and 13 are merged |
| all | 20 The studies and the skill · 21 The demos · 22 Speed, review, close | last, in this order |

Three streams at a time: the laptop has memory for no more. Two streams never edit the same function. `timeline/ir.ts` got all its new fields in the first step below, so a stream adds only new kinds to it.

New files, by what they hold:

| File | Holds |
|---|---|
| `lang/src/compile/measure.ts` | the box of an element that has settled (stands already) |
| `lang/src/compile/pieces.ts` | the units of a text (stands already), and a text as one layer for each |
| `lang/src/compile/moves.ts` | the table of `in` and `out`, and what each writes (stands already) |
| `lang/src/compile/typing.ts` | when `type`, `decode` and `count` show what (stands already) |
| `lang/src/compile/layout.ts`, `lang/src/compile/places.ts` | slots from sizes (stands already); boxes and places by name |
| `lang/src/syntax/svg.ts` | a drawing as shapes (stands already) |
| `lang/src/check/` | what `expect` measures |
| `engine/src/shaders/effects/`, `engine/src/patterns.ts` (stands already), `engine/src/transitions.ts` | the passes |
| `media/src/stills.ts` | single frames without a video |
| `mcp/src/{server,tools,apply}.ts` | the tools for Claude |

---

### Before the streams: shared ground

Done by the lead on `main`, once Part 1 is merged. This section says how it was built.

**Files:** `timeline/{ir,tracks,placement,soft,picture,look}.ts`, `compile/{measure,elements,texts,paints,glyphs}.ts`, `diagnostics.ts`, `explain.ts`, `testing.ts`, `packages/engine/src/raster.ts`, `tests/browser/helpers.ts`, each with its tests.

**Interfaces:**
- **New fields.** `Layer` has `wipe: { in; out } | null` (the directions of two edges, in degrees), `film: { f; shape; words; x; y }[] | null`, `echo: { count; every; fade } | null` and `wobble: { amount; size; every; seed } | null`. The wobble is the layer's and not its stroke's, since it bends the outline that the fill and the stroke share. `Stroke` has `cap: "butt" | "round" | "square"`, `join: "miter" | "round"` and `taper: [start, end] | null`. The compiler gives `butt` and `miter` to shapes (`LINE` in `compile/paints.ts`) and `round` for both to texts (`LETTER_LINE`). A `path` may be `evenodd: true`. The tracks `wipeIn` and `wipeOut` run from 0 to 1 across the layer's box, `dBlur` is added to `blur`.
- **What works already:** `cap`, `join`, `evenodd` and `dBlur`, from the timeline to the pixels. The rest is `null` and nobody reads it yet: `wipe` and `film` are Task 11's, `echo` Task 15's, `taper` and `wobble` Task 16's.
- **`compile/measure.ts`: `class LayerTree`**, which `Elements` and `Texts` have as `this.tree`. `byId`; `texts: Map<string, TextLayout>`, how every text is laid out, by the ID of its element; `add(layer)`; `childrenOf(group)`; `sizeOf(layer): { w; h } | null`, the box an element has of its own where it is largest; `measure(layer): Box | null`, the box of an element from the point it is placed by, without its own scale and turn. What is in a group counts where it stands longest, turned and scaled as it is there, in its slot, and on a ring that turns all the way round. It is `null` for a group with nothing in it and for a background. A new layer goes in by `add` of `Elements`, which lists it and puts it into the tree.
- **`timeline/tracks.ts`: `restValue(track, from, to, fallback)`**: the value a track stands at longest between two frames, the later one of two that it stands at as long, or its last when it never stands. What it wiggles by does not count.
- `timeline/placement.ts`: `placement(layer, rest, value, panel?)` takes a function that reads a track, so the same lines place a layer at a time and at rest.
- **`compile/pieces.ts`** stands already, with what Tasks 10 and 12 both ask for: `type UnitKind = "letter" | "word" | "line"` (Task 16 adds `"path"`), `interface Unit { index: number; words: string; from: number; to: number; box: Box; ink: Box; marked: boolean }` and `unitsOf(layout: TextLayout, by: UnitKind, marked?: readonly boolean[]): Unit[]`. `from`, `to` count the layout's letters, the second not included; `box` is the advance width by the line's height, `ink` what is drawn, both from the layout's top left; `marked` when all its letters stand in `*…*` (by the runs, as `SetText.marked` has them; a comma after the second star makes no difference). A space is no unit, and nor is a line without a letter.
- What is done to the picture of a text is done to all of it at once: the group of a text in pieces has its effects, its blur and its blend, and the pieces have none. Motion blur stays with the pieces.
- **`timeline/ir.ts` has every field already.** A stream adds only new kinds to it: effects (13), patterns (14), the shapes `burst` and `cells` (16).
- **`diagnostics.ts` and `explain.ts` have every code already,** each with its paragraph. The task that reports a code reads its paragraph again and corrects what turned out otherwise.
- **`testing.ts`** has what the tests below share. `scene(body: string): string` puts `body`, indented by two, into `scene a for 1s:` of `project "t" 100x100 @10`, so its first line is line 3 of the script; `HEAD` is that project line. `layer(tl, id): Layer`; `treeOf(tl): LayerTree`; `positionOf(tl, id, frame): [x, y, z]`, `boxOf(tl, id, frame): Box`, `middleOf(tl, id, frame): [x, y]` and `opacityOf(tl, id, frame)` read `layersAt` and answer in the piece's coordinates, to a thousandth; `strokeOf(color, width, over?)`. Any other name in a test block (`placesOf`, `cornerOf`, `shownAt` …) is a helper of that test file and answers what its name says; where one of those takes a script, it puts it into `scene` and compiles it.
- `tests/browser/helpers.ts` has the new fields in `rect()`, and hands on `strokeOf`.

- [x] Tests, implementation, build, typecheck, Vitest and all browser specs; no golden changed, and the recipes of `examples/m1-cards` are the same but for the new fields of a stroke.

---

### Task 10: Letters, words and lines, and moves in `em:`

Design, section 4, "Letters, words and lines".

**Files:**
- Create: `tests/browser/pieces.spec.ts`
- Modify: `compile/pieces.ts` with its test (`unitsOf` is there), `syntax/ast.ts`, `syntax/parse/elements.ts`, `expand/expand.ts` (leaves the body alone and hands on its scope), `compile/elements.ts`, `fmt.ts`, `explain.ts`, `board/moves.ts`, `packages/editor/src` (rows)

**Interfaces:**
- Consumes: `setText`, `cutText` and `LetterRun` of Task 7 (`compile/glyphs.ts`), `unitsOf`, `Scope`, `evaluate`, `delays`.
- `UnitsStmt { kind: "units"; by: UnitKind; stagger?; at?; body: Stmt[]; scope?: Scope }`. One in a text; a second is `E110` and names the line of the first. The body takes `pos scale rotate tilt opacity color blur wiggle sway`, and from Task 11 `in` and `out`.
- A text with units is a group with the element's id and own tracks; its units are `ID.1`, `ID.2` … with `of` and `parent` = the id, the middle of `box` as slot, and what the body writes as their tracks. A unit's start is the text's start, plus `at`, plus its delay. The dot says that a script can name it. The pieces that a text is cut into only because they look different, or because it is too large for one picture, are `ID:1`, `ID:2` (Task 7), and nobody can name those.
- A unit whose letters have more than one look (`each line` over a marked word), or that is too large for one picture, is a group `ID.3` with the pieces `ID.3:1` …. For that `cutText` is told where the middle is that it places the pieces from, instead of reading it off the text's anchor. Whatever counts a text as one thing (the editor's rows, the board, `explain`) goes by `of` up to the element, not by the ID.
- A line in `em:` replaces the units' line of the same name for marked units. In a text without units the pieces `ID:1` … are what they are in Task 7, and the marked ones get the lines as their tracks. `em:` takes what the body of a unit takes, next to `EM_PROPERTIES`; an `em:` with nothing but motion cuts the text as well.

- [x] **Step 1: Write the failing tests** (10 fps, `boxFonts()`: 0.6 em a letter)

```ts
const units = (tl: Timeline) => tl.layers.filter((l) => l.of === "t");
const text = (words: string, ...lines: string[]) => compileOk(scene(`text "${words}":  #t\n    size 100px\n${lines.map((l) => `    ${l}\n`).join("")}`));

it("gives every letter a layer and leaves it where it was", () =>
  expect(units(text("ab cd", "each letter stagger 2f:", "  opacity 0% -> 100% over 4f")).map((l) => [l.id, l.words, l.start, l.slot!.x]))
    .toEqual([["t.1", "a", 0, -120], ["t.2", "b", 2, -60], ["t.3", "c", 4, 60], ["t.4", "d", 6, 120]]));
it.each([["word", [["ab", -90], ["cd", 90]]], ["line", [["ab cd", 0]]]])("counts by %s", (by, want) =>
  expect(units(text("ab cd", `each ${by}:`, "  rotate 1deg")).map((l) => [l.words, l.slot!.x])).toEqual(want));
it("works a line out for every unit", () => {
  const at = units(text("abc", "each letter stagger 1f:", "  rotate (($i + $n) * 1deg)", "  pos (100px * $t) rand(-50px, 50px)")).map((l) => rest(l));
  expect(at.map((v) => [v.rotate, v.posX])).toEqual([[3, 0], [4, 50], [5, 100]]);
  expect(new Set(at.map((v) => v.posY)).size).toBe(3);
});
it("lets a marked word have a line of its own, at its turn", () => {
  const [a, b] = units(text("a *b*", "each word stagger 3f:", "  opacity 0% -> 100% over 2f", "em:", "  opacity 40%"));
  expect([a!.tracks.opacity!.keys.length, b!.tracks.opacity!.keys.length, b!.start]).toEqual([2, 1, 3]);
});
it("moves only the marked word when the text has no units", () =>
  expect(units(text("a *b* c", "em:", "  rotate 9deg")).map((l) => [l.words, rest(l).rotate])).toEqual([["a", 0], ["b", 9], ["c", 0]]));
it.each(["", "   ", "a", "\\n"])('copes with "%s"', (words) => {
  const tl = text(words, "each letter stagger 2f:", "  pos ($t * 10px) 0px -> 0px 0px over 3f");
  expect(JSON.stringify(tl)).not.toContain("NaN");
  expect(() => frameRecipe(tl, 3)).not.toThrow();
});
it("counts units toward the limit", () =>
  expect(codesOf(scene(`repeat 200:\n    text "${"a".repeat(200)}":\n      each letter:\n        rotate 1deg`))[0]).toMatch(/^E209 /));
```

  In `pieces.spec.ts`, for each of the four fonts at 24 and at 340 px, with tracking 0 and -14 px, plain and with `color linear(red, blue, 0deg)`: the text with `each letter: rotate 0deg` differs from the text without it by at most 64 levels in any pixel and by less than 0.5% in ink. (64 is what two edges that share a pixel can differ by when they are laid down one after the other; Task 7 measured 60 where Anton's letters touch.)

  For the board: a text whose letters all come from below has one arrow by the text's name; one whose letters come from all sides has no arrow, its name once under `also`.

- [x] **Step 2:** Run. Expected: `E111` for `each letter:`.
- [x] **Step 3:** Implement. The editor shows a text and its pieces as one row.
- [x] **Step 4:** Run the language, engine and editor suites, `pieces.spec.ts`, `text.spec.ts`, `letters.spec.ts`, `board.spec.ts`. Measure a frame with a text of 60 moving letters: at most 2 ms more than the same text in one piece. Expected: PASS.
- [x] **Step 5:** Commit.

**As built.** What later tasks use, and where it is other than planned:

- `compile/pieces.ts` says what the units of a text are, `compile/each.ts` works out the lines under `each letter` and `em:` once for every one of them, `compile/lettering.ts` reads what is written of a text, and `compile/texts.ts` makes the layers. The lines under `each letter` are left alone by the expansion, since what they come to is another thing for each letter; `$i $n $t` count the units there.
- The IDs are those above: `ID.N` for a unit, `ID:N` for a run of a text without units, `ID.N:K` for a run of a unit. A script can name the first and nobody the others. `partOf(tl, layer)` in `explain.ts` says which of how many a layer is.
- Effects, a blur, a blend and a wipe of a text are done to all of it at once, in its plane; only a text of which a letter leaves the plane (a tilt, a depth) is seen in space with them (`pressTexts`).
- A marked word is marked with the comma or the full stop behind it. A unit that would start at or after the end of its text is `E302`, once for the line.
- A letter by itself has the same edge as in the text it was cut from, whatever margin its picture has, because outlines are laid on a grid of 1/1024 of a pixel (`GRID` in `fonts/outline.ts`). The ink of a text in units and of the same text in one piece differ by at most 0.6% at 24 px, not the 0.5% asked for.
- The storyboard names a text that flies in by its letters once, with one arrow when they all go one way.
- Measured, a frame with a text whose letters each move: 60 letters 2.5 to 4.7 ms, 400 letters 2.9 to 10.5 ms, where it was 6 and 20 ms before this task. The dearest is `in focus by letter` with 400 letters that all come at once, 38.5 ms.

### Task 11: Ready-made moves, typing, decoding, counting

Design, section 4, "Ready-made moves".

**Files:**
- Exist already, each with its test (built ahead of the streams): `compile/moves.ts` (the table, and what each move writes for one unit), `compile/typing.ts` (when each letter is typed and where the cursor is then, what a letter shows until it is found, what a text says while its number counts)
- Create: `syntax/parse/moves.ts`, `compile/entrances.test.ts`
- Modify: `syntax/ast.ts`, `compile/elements.ts`, `compile/properties.ts` (`trim` on a text), `timeline/recipe.ts` (`wipeIn`, `wipeOut`, `film`), `packages/engine/src/{raster,letters}.ts` (`trim` on letters), the layer shader and what feeds it (edges), `board.ts` and `packages/engine/src/board-sheet.ts` (one caption line), `fmt.ts`, `explain.ts`

**Interfaces:**
- `MoveStmt { kind: "move"; way: "in" | "out"; name: Ident; args: Value[]; duration?; by?: UnitKind; stagger?; ease?; at? }`; `TypeStmt { kind: "type"; each?: Scalar; over?: Scalar; cursor?: "bar" | "block" | "none"; at? }`; `DecodeStmt { kind: "decode"; duration?; stagger?; at? }`; `count` is a property of texts with one bare number and the track `count`, so it has chains, `ease` and `at` like every other.
- `compile/moves.ts` is about one unit and one move, in frames: `MOVES[name]: { takes: "color" | "angle" | null; seconds; ease; write(m: MoveInput): MoveOutput }`, `easeOf(name, way)` (an `out` leaves on the mirrored curve), `fitEnds(in, out, length)` (by how much both are shortened), `joined(in, out)` (two sets of tracks as one), `outlineWidth(height)`. What is left for `compile/elements.ts`: which units there are, when each has its turn, and the layers.
- `MoveOutput { tracks; wipe?: number; over: Over[] }`. The tracks go on the unit itself. An `Over { kind: "block" | "outline"; box; tracks; start; end }` becomes a layer beside it, `ID/in` or `ID/out`: `of` the element, right after the unit in the order of drawing, with the unit's parent, slot and own tracks (none of its offsets), and an anchor that puts `box` where it says. A block is a rect in the colour of the statement; an outline is the unit's own shape, stroked.
- **An edge is not a pass.** `Layer.wipe` has the directions and the tracks `wipeIn` and `wipeOut` how far across the box each edge has come. The recipe makes up to two half planes of them, in the layer's own pixels (`DrawLayer.edges: { x; y; d }[] | null`: what is seen has `x * px + y * py <= d`), and the layer's shader leaves out what lies beyond, soft over one output pixel, at every tap of the motion blur. So a block is one texture for its whole life, where a rect with a changing `w` is drawn anew on every frame. A group with a wipe is one picture, as with an effect; a layer whose edges leave nothing is not drawn.
- The numbers (all in the table and its test), for a unit `h` high in a text `W` wide; `out` as the design has it:

| Move | At its start | |
|---|---|---|
| `fade` | `dOpacity 0` | 6f `soft` |
| `rise` · `drop` | `dy` = `0.4h` · `-0.4h`, fade | 10f `arrive` |
| `left` · `right` | `dx` = `-0.4h` · `0.4h`, fade | 10f `arrive` |
| `pop` · `grow` | `dScale 0` | 10f `pop` · 12f `arrive` |
| `focus` | `dBlur 24`, fade | 10f `arrive` |
| `flip` | `dTiltY 90` | 10f `arrive` |
| `scatter` | `W / 3` away, fade. The first unit comes from the left, the last from the right, those between from below or above by a seeded coin, each up to 25 degrees off. Without a `by` a text goes by letter; what is no text comes from a third of the frame's shorter side, and what is alone from any of the four sides | 8f `arrive` |
| `cover C` | a block grows from the left until it covers the unit at half time, when the unit appears, and leaves to the right | 10f `pro` |
| `uncover C` | the block covers the unit and narrows to its right side, down to 0.08 of the font's size | 8f `pro` |
| `wipe [ANGLE]` | an edge that moves in the direction of `ANGLE` (0 to the right) uncovers it, and on the way out takes it away; one pixel soft | 8f `pro` |
| `draw` | `trim 0% 0% -> 0% 100%`; without a stroke of its own, an outline of 1% of its height (a text: of its size), at least 2 px, that fades within 0.1 s when the fill has come | 12f `soft` |

- A block is as wide as the unit's box plus 0.06 of the font's size on both sides, and reaches from 0.14 above the capitals to 0.22 below the baseline, or as far as the ink does. For what is no text it is the box.
- `trim` works on a text from here on, on its units and in `em:` as well (Task 7 left it out): every outline of every letter is trimmed by itself and at the same time as the others, a hole with its letter. What is trimmed is stroked, and not filled.
- `draw` on something with a fill puts the outline into a layer of its own over it, so that the fill can come while the outline still runs; the element itself gets `dOpacity`. What has a stroke and no fill is trimmed itself.
- The last unit of an `out` is gone at the element's end. An entrance is as long as from its start to the end of its last unit, and an exit the same: `fitEnds` shortens both, staggers and `at` included, when they do not fit.
- An element has one `in` and one `out`. A second of either is `E305` and names the line of the first.
- A second line that wants other units than the first is `E110` and names the first.
- `type` (`typed`, `cursorBox`, `blink`): a letter takes `D`, and so do a space and a new line, also one that comes of wrapping; default `2f`. The cursor is a rect `ID/cursor` in the text's colour, `bar` by default (0.07 of the size wide, never under 2 px), and stands from the text's start; it is steady while letters come and then on for 0.3 s and off for 0.2 s.
- `decode` (`kindred`, `looking`): default `24f stagger 2f`. Each letter has a `film` that changes every 33 ms, from the text's start until the letter lands: another capital for a capital, a small letter for a small one, a figure for a figure, in Latin, Greek and Cyrillic, and for anything else one of its kind from the same text; never the same twice in a row, never the right one, in the middle of the letter's place. Spaces stay.
- `count` (`hasPlace`, `counted`, `counting`): default `48f arrive`. The text's `film` has an entry for each frame on which the words change. `{}` keeps the decimals that the last value is written with; `{,}` adds commas; `{:}` shows seconds as a clock does (`0:07`, `10:00`, `1:02:05`), rounded first, so that no minute has sixty seconds (added for the collage piece). No `{}` is `E216`. Below zero it has the true minus sign, U+2212, or a hyphen in a font without one.
  - `wrap` and `fit` are worked out for the last words and stay: the type does not change its size while it counts.
  - A counted number has `figures tabular`, whatever the text says. Every font has them: where a font has none of its own, each figure stands in the middle of a place as wide as the widest (`fonts/book.ts`), and nothing is kerned to a figure, so a number that changes moves nothing around it.
  - A text in several pieces (`text "*{}* of 12"` with `em:`), or with units by word or line, has a film for each, and the place of each entry in it: `film: { f; shape; words; x; y }[]`, `x` and `y` from the slot to the middle of its box, 0 for a text in one piece. Units by letter are `E212`: the letters of a number come and go.
- `Panel.changes: string[]`: what enters and leaves between a panel and the next, in the script's words: `Loop: in scatter by letter`. The sheet prints it under the panel, two lines at most.

- [x] **Step 1: Write the failing tests** (10 fps, a `rect 40 20` that lives for ten frames; `offsets(line, f)` are its offset tracks at a frame)

```ts
it.each([
  ["in rise 5f", 0, { dy: 8, dOpacity: 0 }], ["in rise 5f", 3, { dOpacity: 1 }], ["in rise 5f", 5, { dy: 0, dOpacity: 1 }],
  ["in drop 5f", 0, { dy: -8 }], ["in left 5f", 0, { dx: -8 }], ["in right 5f", 0, { dx: 8 }],
  ["in pop 5f", 0, { dScale: 0 }], ["in focus 5f", 0, { dBlur: 24, dOpacity: 0 }], ["in flip 5f", 0, { dTiltY: 90 }],
  ["out rise 5f", 5, { dy: 0, dOpacity: 1 }], ["out rise 5f", 10, { dy: -8, dOpacity: 0 }], ["out left 5f", 10, { dx: -8 }], ["out flip 5f", 10, { dTiltY: -90 }],
  ["in fade 2f at 4f", 1, { dOpacity: 0 }],
])("%s at frame %i", (line, f, want) => expect(offsets(line, f)).toMatchObject(closely(want)));
it("adds to the element's own place", () => expect(positionAt("pos 50px 50px\n    in rise 5f", 0)).toEqual([50, 58, 0]));
it("ends an exit with the element, unit by unit", () =>
  expect(units(text("abc", "out fade 2f by letter stagger 1f")).map((l) => l.tracks.dOpacity!.keys.map((k) => k.f))).toEqual([[6, 8], [7, 9], [8, 10]]));
it("shortens what does not fit, and says so", () => {
  const src = scene("rect 4 4 for 6f:  #r\n    in fade 6f\n    out fade 6f");
  expect(codesOf(src)).toEqual(["W409 5:5"]);
  expect([0, 3, 6].map((f) => evalTrack(layer(compileOk(src), "r").tracks.dOpacity, f, 1))).toEqual([0, 1, 0]);
  expect(seenFrames(scene('text "abcdefgh" for 4f:\n    in rise 8f by letter stagger 3f\n    out rise 8f')).length).toBeGreaterThan(0);
});
it("covers a word at half time", () => {
  const tl = text("ab", "in cover red 10f");
  expect([4, 5].map((f) => opacityOf(tl, "t", f))).toEqual([0, 1]);
  expect(boxOf(tl, "t/in", 5)).toEqual(expect.objectContaining({ w: 132, h: 106 }));       // 120 + 2 * 6 wide; 14 + 70 + 22 high
  expect([0, 5, 9.99].map((f) => seenWidth(tl, "t/in", f))).toEqual([0, 132, expect.closeTo(0, 0)]);   // between its two edges
});
it("lets every letter come from a side of its own", () => {
  const from = units(text("abcde", "in scatter 5f by letter")).map((l) => [evalTrack(l.tracks.dx, 0, 0), evalTrack(l.tracks.dy, 0, 0)] as const);
  from.forEach(([x, y]) => expect(Math.hypot(x, y)).toBeCloseTo(100, 6));                    // a third of 300
  expect(from[0]![0]).toBeLessThan(-85); expect(from[4]![0]).toBeGreaterThan(85);
  expect(new Set(from.map(([x, y]) => Math.round(Math.atan2(y, x) * 10))).size).toBe(5);
});
it("types a letter at a time, and takes a beat for a space", () => {
  const tl = text("ab c", "type 2f");
  expect(units(tl).map((l) => l.start)).toEqual([0, 2, 6]);
  expect([0, 2, 4, 6].map((f) => positionOf(tl, "t/cursor", f)[0])).toEqual([-60, 0, 60, 120]);          // where the next letter would begin; the bar stands 4 px further
  expect(units(text("abcd", "type over 8f")).map((l) => l.start)).toEqual([0, 2, 4, 6]);
});
it("looks for a letter among its own kind and lands on it", () => {
  const film = units(text("Ab3 x", "decode 6f stagger 1f")).map((l) => l.film!);
  film.forEach((entries, i) => {
    const kind = [/^[A-Z]$/, /^[a-z]$/, /^[0-9]$/, /^[a-z]$/][i]!;
    entries.forEach((e) => expect(e.words).toMatch(kind));
    expect(entries.at(-1)).toMatchObject({ f: 6 + i, words: "Ab3x"[i] });
    expect(entries.slice(0, -1).map((e) => e.words)).not.toContain("Ab3x"[i]);
  });
});
it.each([
  ['"{}%"', "count 0 -> 100 over 8f ease linear", ["0%", "50%", "100%"]], ['"{}"', "count 1 -> 2.50 over 8f ease linear", ["1.00", "1.75", "2.50"]],
  ['"{,} users"', "count 0 -> 12500 over 8f ease linear", ["0 users", "6,250 users", "12,500 users"]], ['"{}"', "count 5 -> -5 over 8f ease linear", ["5", "0", "\u22125"]],
])("counts %s with %s", (words, line, want) => expect([0, 4, 8].map((f) => shownAt(`text ${words}:  #t\n    ${line}`, f))).toEqual(want));
it.each([['text "a":\n    count 0 -> 9', "E216 4:5"], ["rect 4 4:\n    type 2f", "E212 4:5"], ["rect 4 4:\n    in rize", "E201 4:8"], ["rect 4 4:\n    in cover", "E110 4:13"]])("says what is wrong with %s", (body, code) => expect(codesOf(scene(body))).toEqual([code]));
it.each(["", " ", "a"])('takes "%s" for every one of them', (words) => {
  for (const line of [...MOVE_NAMES.map((n) => `in ${n}${MOVES[n].args === "color" ? " red" : ""} by letter`), "type 2f", "decode"]) expect(() => frameRecipe(text(words, line), 2)).not.toThrow();
});
```

- [x] **Step 2:** Run. Expected: `E111` for `in`.
- [x] **Step 3:** Implement. `vs explain` prints a move as the lines it stands for, for the first unit (`pos 0px 8px -> 0px 0px ease arrive over 5f`), and what its block does in a sentence.
- [x] **Step 4:** Run the language, engine, board and editor suites. Draw a sheet with every move at five moments, `in` and `out`, on a word, on a card and by letter, and look at it. Expected: PASS; no block shows ink at its edge; no letter flickers at a landing.
- [x] **Step 5:** Commit.

**As built.** What later tasks use, and where it is other than planned:

- `compile/entrances.ts` says when each unit has its turn, `compile/moves.ts` what a move does to one, `compile/overs.ts` has the blocks, the outlines and the cursor, `compile/films.ts` what a text shows while it decodes or counts, and `compile/told.ts` a move in words, for `vs explain` and the storyboard. Those words are worked out from the tracks, so they cannot say anything else than what is drawn.
- What lies over something, `ID/in`, `ID/out` and `ID/cursor`, stands beside it in the same group and slot. It is drawn after all units of a text, not after its own, so that the block of a word is never under the next word. `isOver` in `timeline/placement.ts` tells such a layer.
- `statements[ID].moves` has the lines of what comes and goes with the frames each takes and what it does; the checks of Task 18 and the storyboard read it there.
- Edges are two half planes at most (`timeline/edges.ts`), a film is read by `timeline/film.ts`. Both are drawn without a new texture for a frame.
- A text has one kind of unit: `in … by letter` beside `each word` is `E110`. `trim` on something without a stroke is `E212`, `in draw` beside a `trim` `E305`, `type` with an `each letter` that has a stagger `E110`. A `type` or `decode` that is longer than its text runs faster, and `W409` says so.
- A block goes 1.5 px past a shape, so that no edge of it shows.

### Task 12: Layouts, `pin`, `around` and `under`

Design, section 5.

**Files:**
- Exists already: `compile/layout.ts` with its test (built ahead of the streams, exactly the interface below)
- Create: `compile/places.ts` with a test beside it, `syntax/parse/layouts.ts`
- Modify: `syntax/ast.ts`, `syntax/parser.ts` (`open`), `compile/elements.ts`, `compile/properties.ts` (`pin`, `radius` and `turn` of a ring), `fmt.ts`, `explain.ts`, `board/moves.ts` (a row is one thing), `packages/editor/src`

**Interfaces:**
- Elements `row`, `stack`, `grid`, `ring` (groups, with `at`, `for`, `stagger` and property lines like any group) and `panel hug PX [PY]`; `around NAME [PX [PY]]` in the place of a size on `rect` and `ellipse`; `under NAME [GAP]` in the place of the points of a `line` (`GAP` defaults to 0.12 of the font's size).
- `compile/layout.ts`, pure: `interface Cell { w: number; h: number; base: number | null }` (`base`: from the top to the first baseline), `interface Laid { slots: { x: number; y: number }[]; w: number; h: number }`, `rowSlots(cells, gap, align)`, `stackSlots(cells, gap, align)`, `gridSlots(cells, cols, gapX, gapY, cell | null)`, `ringAngles(n, start | null, arc)`. Slots are the middles of the cells from the middle of the whole.
- A child's slot puts the middle of its measured box there, whatever its anchor. The size of a grid's cell is that of its largest child unless `cell` says otherwise; its last row begins at the left.
- `pin`: `anchor` of the point, a share of a half on the axes it touches, and the distance as an offset with tracks of its own, so that `pos` still adds. A group is pinned by its measured box. Without a panel around, the share is of the frame.
- The `base` of a text's cell is the baseline of its first line, from `this.tree.texts`. The size of a cell is `this.tree.measure(child)`.
- `hug`: the measured box of the children that are not pinned, moved so that its middle is the panel's, plus the margins. `size` next to `hug` is `E212`.
- `compile/places.ts`: `find(name: string, from: Stmt): { layer: Layer; box: Box; ink: Box; line: { baseline: number } | null } | null`: an element, or word N of a text for `NAME.N` when no element has that id. `around` and `under` become a rect, an ellipse or a line inside a group that has the slot, the tracks, the parent and the life of what they belong to; the panel's changing size goes along. They are worked out after all elements, so the target may stand further down.

- [x] **Step 1: Write the failing tests**

```ts
const cells = [[10, 10], [30, 20], [20, 10]].map(([w, h]) => ({ w: w!, h: h!, base: null }));
it("lays out a row", () => {
  expect(rowSlots(cells, 5, "center")).toEqual({ slots: [{ x: -30, y: 0 }, { x: -5, y: 0 }, { x: 25, y: 0 }], w: 70, h: 20 });
  expect(rowSlots(cells, 5, "start").slots.map((s) => s.y)).toEqual([-5, 0, -5]);
  expect(rowSlots([{ w: 10, h: 40, base: 30 }, { w: 10, h: 20, base: 15 }], 0, "baseline")).toEqual({ slots: [{ x: -5, y: 0 }, { x: 5, y: 5 }], w: 20, h: 40 });
});
it("overlaps with a gap below zero", () => expect(rowSlots([cells[1]!, cells[1]!], -10, "center")).toMatchObject({ slots: [{ x: -10 }, { x: 10 }], w: 50 }));
it("fills a grid row by row", () => expect(gridSlots(Array(4).fill(cells[0]), 3, 2, 2, null)).toEqual({ slots: [{ x: -12, y: -6 }, { x: 0, y: -6 }, { x: 12, y: -6 }, { x: -12, y: 6 }], w: 34, h: 22 }));
it.each([[4, null, 360, [-90, 0, 90, 180]], [3, null, 180, [-180, -90, 0]], [2, 0, 360, [0, 180]], [1, null, 90, [-90]]])("spaces %i on a ring", (n, start, arc, want) => expect(ringAngles(n, start, arc)).toEqual(want));
it.each([rowSlots, stackSlots])("lays out nothing", (lay) => expect(lay([], 5, "center")).toEqual({ slots: [], w: 0, h: 0 }));

it("keeps a slot whatever its neighbours do", () => expect(placesOf(`row gap 10px:
    rect 10 10:
      pos 0px -30px -> 0px 0px over 5f
      scale 300%
    rect 10 10`, 0)).toEqual([[40, 20], [60, 50]]));
it.each([
  ["pin bottom left 4px 8px", [4, 82]], ["pin top 3px", [45, 3]], ["pin center", [45, 45]], ["pin right", [90, 45]], ["pin top right 5px", [85, 5]],
  ["pin bottom left 4px 8px\n    pos 5px 0px", [9, 82]],
])("%s", (line, want) => expect(cornerOf(`rect 10 10:\n    ${line}`)).toEqual(want));        // the top left corner, in a 100x100 frame
it("pins to a panel that grows, also from inside a copy", () => {
  const src = "panel 40 40:\n    size 40px 40px -> 80px 40px ease linear over 10f\n    each v, h in top left, bottom right:\n      rect 4 4:\n        pin v h 2px";
  expect([0, 5].map((f) => placesOf(src, f, "rect"))).toEqual([[[34, 34], [66, 66]], [[24, 34], [76, 66]]]);
});
it("hugs what is in it", () => {
  expect(sizeOf('panel hug 10px 5px:  #p\n    text "ab":\n      size 100px\n    rect 500 500:\n      pin center', "p")).toEqual([140, 130]);
  expect(sizeOf("panel hug 10px:  #p\n    panel hug 5px:\n      rect 20 20", "p")).toEqual([50, 50]);
  expect(sizeOf("panel hug 10px:  #p", "p")).toEqual([20, 20]);
});
it("goes round the letters and along with them", () => {
  const src = 'rect around t.2 10px 5px:  #r\n    fill red\n  text "ab cd":  #t\n    size 100px\n    pos 50px 50px -> 90px 50px ease linear over 10f';
  expect(boxOf(compileOk(scene(src)), "r", 0)).toMatchObject({ w: 130, h: 80 });               // two letters of 50 with 10 between them, 70 high
  expect([0, 10].map((f) => middleOf(compileOk(scene(src)), "r", f))).toEqual([[140, 45], [180, 45]]);
  expect(orderOf(src)).toEqual(["r", "t"]);                                                     // written first, drawn first
});
it("runs a line under a word", () => expect(endsOf('text "ab cd":  #t\n    size 100px\n  line under t.1 4px:  #l\n    stroke red 2px', "l")).toEqual([[-95, 84], [15, 84]]));
it("knows no such word", () => expect(codesOf(scene('text "ab":  #title\n  rect around titel 5px'))).toEqual(["E201 4:15"]));
```

- [x] **Step 2:** Run. Expected: `E111` for `row`.
- [x] **Step 3:** Implement. `vs explain` says of a layout `row of 5, 428 x 64 px`, and of a child `slot 3 of 5, 0px 0px from the middle of #swatches`. On the board the children of a layout share an arrow when they go the same way.
- [x] **Step 4:** Run the language, media, editor and `board.spec.ts` suites. Compile the lines of the four studies that use layouts and look at a frame of each. Expected: PASS.
- [x] **Step 5:** Commit.

**As built.** What later tasks use, and where it is other than planned:

- `compile/layouts.ts` gives the slots, `compile/places.ts` answers where a name is (`placeNamed(name, by, use)`, one way for elements, words and masks), and `compile/measure.ts` how large something is. All of them measure what has settled, so an entrance, or a line that is typed, moves nothing beside it.
- What goes round something or runs under it stands in a group of its own, its home (`ID:home`), beside that thing in the same picture, and moves as it does. `statements[ID].beside` says of what.
- A loop changes nothing about places: a copy at the top of a scene that says no place of its own counts from the frame's corner, as the same lines would outside the loop, and its own `scale` and `rotate` go about the frame's middle. Under a `pos` or a `pin` of the copy, its content counts from there.
- `pin top left 20px 30px` takes two distances for a corner and one for a side.
- What it saves: the ring of `cards.vs`, 57 lines placed by hand, is 14 lines and lies within 0.046 px of it.
- Measured, compiling and the median of a frame: 34 bars in a row 4.4 and 0.51 ms, 27 dots in a grid 2.1 and 0.46 ms, ten cards with texts on a ring 2.5 and 0.53 ms.

### Task 13: Treatments and displacements

Design, section 7, "Effects".

**Files:**
- Exist already, each with its test (built ahead of the streams): `packages/engine/src/treatments.ts` (`TREATMENTS`: a function for each effect), `packages/engine/src/shaders/effects/{tones,cells,moves}.frag.ts` (its programs), `shaders/noise.glsl.ts` and `dots.glsl.ts` (what they share with the patterns), `Passes.row` (a row of colours to look something up in), `tests/browser/treatments.spec.ts` with `pass-pictures.ts`, and the page they draw on, `packages/engine/harness/passes.ts`
- Modify: `timeline/ir.ts` (`EffectKind`), `compile/effects.ts` (the table), `syntax/parse/elements.ts` (`LAST_COLORS`), `compile/effect-lines.ts`, `compile/piece.ts` (effects of a scene), `timeline/{soft,recipe}.ts`, `packages/engine/src/{effects,picture}.ts`, `fmt.ts`, `explain.ts`
- Test: `compile/effects.test.ts`, `tests/browser/treatments.spec.ts`

**Interfaces:**
- What is left is the way from the script to `TREATMENTS`: the names, the values and what they may be, tracks, `every` and `at`, how far each reaches, effects of a scene, the storyboard.
- As built, `TREATMENTS[kind](passes, { values, colors, seed }, { source, onto, scale, box })`. `scale` is the number of texels to a pixel, and `box` the layer's box in the texels of its texture: grids are laid from its middle, rows divide its height. For a group without a box it is the picture's own rectangle, whose middle is the group's own point. So `Run` in `effects.ts` is told the box as well.
- The values are: `gradientmap` a place from 0 to 1 for each colour · `duotone` none · `threshold` its level, with the colours below and above · `posterize` the steps · `invert` its share · `tint` its share and one colour · `halftone` pitch and angle · `pixelate` the size · `scramble` rows and shift · `rgbsplit` X and Y · `zoomblur` its share · `displace` the farthest and the size of its cells · `grit` its share.
- `EffectSpec.reach(values, extent: Sides)`: `extent` is how far what the effect is given goes from the middle of the layer to each side, and grows from effect to effect. Only `zoomblur` needs it: what is `d` from the middle is drawn out to `d / (1 - P)`.
- An effect that moves or breaks up what is there in a pattern of its own (`halftone`, `threshold`, `posterize`, `pixelate`, `scramble`, `displace`, `grit`) is drawn once, at the frame, and the layer moves with it as a whole. If the motion inside a group were blurred first (`Picture.holdsMotion`), its dots would jump from moving with the group to standing still as soon as something in it began to move.
- `EffectKind` gains the names below. What a pass gives, with `Y` the luma of the coded colour (0.2126, 0.7152, 0.0722), `p` the place in the layer's own pixels from the middle of its box, and alpha kept unless it says otherwise:

| Effect | Off | The pass | Reach |
|---|---|---|---|
| `gradientmap C1, C2, …` | | the colour at `Y` of a 256-texel table, mixed in OKLab; stops may have places | 0 |
| `duotone A B` | | the same with two | 0 |
| `threshold AT [A B]` | | `A` (black) below `AT`, `B` (white) above, one pixel soft | 0 |
| `posterize N` | 0 | every channel to the nearest of `N` steps, 2 to 64 | 0 |
| `invert P` · `tint COLOR P` | 0 | mixed with its opposite · with `COLOR` by `P` | 0 |
| `halftone PITCH [ANGLE]` | 0 | square cells turned by `ANGLE` (45deg), one on the middle; in each a black dot on white that covers as much of it as its mean is dark | 0 |
| `pixelate SIZE` | 0 | the mean colour and alpha of each cell of `SIZE`, one on the middle | `SIZE` |
| `scramble ROWS SHIFT` | 0 | `ROWS` rows of uneven height (each 0.4 to 1.6 of the mean), each moved sideways by up to `SHIFT`, drawn again `every` 2f | `SHIFT`, left and right |
| `rgbsplit X [Y]` | 0 | red from `p - (X, Y)`, blue from `p + (X, Y)`, so red moves to the right as it does in the finish; the largest of the three alphas. Where a colour is missing beside something light there is darkness, and beside something dark there is light | `X`, `Y` |
| `zoomblur P` | 0 | the mean of what lies from `p` toward the middle over `P` of the way, at most 90%, in two passes of 12 reads | `P / (1 - P)` of the way from the middle to where the picture ends |
| `displace AMOUNT SIZE` | 0 | read from `p` plus noise of `AMOUNT` with cells of `SIZE`; `every` draws the noise again | `AMOUNT` |
| `grit P` | 0 | alpha becomes 1 where it is above a fixed grain of 1.5 px and 0 elsewhere, by `P` | 0 |

- The recipe leaves an effect out when it is off, and before its `from`. A number below its smallest use (`pixelate` and `halftone` under 1 px on the screen) is off as well. `EffectDraw.seed` is the hash of the effect's seed and the number of its step.
- An effect in a scene acts on everything in it, before the finish; `rgbsplit` there stays the finish's.

- [x] **Step 1: Write the failing tests** (browser; `treated(effect, content)` draws a 200x200 element on transparent and reads its pixels). The passes themselves have these tests already; here the effects are written in a script and go the whole way.

```ts
test("maps brightness to colours, mixed as the language mixes them", async () => {
  const px = await treated("gradientmap #102030, #ff8040", greys([0, 128, 255]));
  expect(px).toEqual([[16, 32, 48], closeTo(bytes(mixColor(hex("#102030"), hex("#ff8040"), 128 / 255)), 2), [255, 128, 64]]);
});
test("knows only the colours it is given", async () => {
  expect(await colours(treated("threshold 50% red blue", RAMP), { edge: 2 })).toEqual([RED, BLUE]);
  expect(await colours(treated("posterize 2", RAMP), { edge: 2 })).toEqual([BLACK, WHITE]);
  expect(await colours(treated("halftone 12px", GREY), { edge: 2 })).toEqual([BLACK, WHITE]);
});
test("prints as dark as it was", async () => {
  for (const grey of [0, 64, 128, 192, 255]) expect(await meanLuma(treated("halftone 12px 32deg", flat(grey)))).toBeCloseTo(grey / 255, 1.5);
});
test("keeps the edge of what it prints", async () => { /* a halftoned ellipse has the alpha of the ellipse without it, to within 2 levels */ });
test("makes cells of one colour, one on the middle", async () => { /* pixelate 20px on a ramp: in each of 9 cells all pixels equal, equal to the ramp's mean there within 2 levels */ });
test("moves whole rows, and draws them again every second frame", async () => {
  const [a, b, c] = await rowShifts("scramble 6 40px", [0, 1, 2]);                               // 60 fps
  expect(runs(a!).length).toBe(6); expect(Math.max(...a!.map(Math.abs))).toBeLessThanOrEqual(40);
  expect(b).toEqual(a); expect(c).not.toEqual(a);
});
test("splits the channels without losing light", async () => { /* rgbsplit 10px on a white square: sums of each channel as before; from the left 10 px blue, 10 px cyan, white, 10 px yellow, 10 px red */ });
test("streaks from the middle outward", async () => { /* zoomblur 30% on a ring of radius 60 to 70: nothing inside 60, a tail that falls off to 70 / 0.7 = 100, and it is not cut anywhere: also for something in a group that lies past the frame */ });
test("bends no farther than it says", async () => { /* displace 8px 40px on a square: ink within 8 px of it, and not equal to it; every 6f: frames 0 and 5 equal, 6 not */ });
test("turns a soft edge to grain and keeps its light", async () => { /* grit 100% on a radial fade: at least 95% of the alphas are 0 or 255, and their mean is within 2% of before; the same grain on the next frame */ });
test.each(["pixelate 0px", "halftone 0.2px", "posterize 0", "invert 0%", "rgbsplit 0px", "zoomblur 0%", "displace 0px 10px", "grit 0%", "scramble 4 0px"])("%s changes nothing", async (e) => expect(await bytes(treated(e, PHOTO))).toEqual(await bytes(treated(null, PHOTO))));
test("one after the other, in the order they are written", async () => { /* halftone then duotone red blue: only red and blue; duotone then halftone: only black and white */ });
```

  In `effects.test.ts`: `pixelate 44px at 5f` is absent from the recipes of frames 0 to 4 and there from 5 on; `blur 0px -> 10px over 5f at 5f` counts from its first value; `threshold 200%` is `E209`, `halftone dots` (no number) `E204`, `pixelat 4px` suggests `pixelate`.

- [x] **Step 2:** Run. Expected: `E202` for `gradientmap`.
- [x] **Step 3:** Implement. All noise comes from integer hashes, so that every GPU draws the same.
- [x] **Step 4:** Run the whole Vitest suite and all browser specs. Measure each pass on a full 1080x1920 picture; expected: none above 1.5 ms but `zoomblur` (3 ms). `vsTreat` of the harness page takes `times` for that. Draw a sheet of every effect on the pear of `scramble.vs`, on the word "Halo" and on a card, and look at it.
- [x] **Step 5:** Commit.

**As built.** What later tasks use, and where it is other than planned:

- An effect is an entry in `EFFECTS` (`compile/effects.ts`) and a function in the engine. `compile/effect-lines.ts` reads the lines, `effectsAt(effects, now, meaning, since, height)` in `timeline/soft.ts` has them at a frame, and in the engine `planEffects` says how large a picture each needs before `runEffects` draws them. `treatmentReach` and `treatmentNeeds` say how far a layer's effects reach and what of it they read, so only that is drawn.
- `reflect` and `scramble` stand on the thing's foot: they are told how far below its middle its lower edge is, and how high it is (`onFoot`, `readFeet`). So the rows of a `scramble` on a group are those of the group and not of the frame.
- `grit P [SIZE]` has got a size in Task 20: grains so many pixels wide, that grow with the element. Left out, they are 1.25 to 2.5 px on the screen, whatever the element does, as planned.
- An effect in a scene is done to the whole picture before the finish. `shadow`, `grit` and `reflect` are `E212` there, since a whole picture has no edge for them, and any effect outside a scene is `E212` as well.
- `blur R` in a scene, or at the top level for the whole piece, is a part of the finish, done after the scene's effects and before anything else. At the frame's edges it counts what there is and mixes in no black.
- `halftone` and `pixelate` are off when their cells are under 1 px on the screen. The storyboard shows `halftone` as one grey and leaves out what is only glitter (`zoomblur`, `rgbsplit`, `grit`).
- Measured on a full picture, one pass (a plain copy takes 0.69 ms): between 0.66 and 1.5 ms, but for `halftone` with cells of 3 px (1.8) and `zoomblur` (2.9 to 3.0). `docs/perf.md` has them all.

### Task 14: Patterns

Design, section 7, "Patterns are paints".

**Files:**
- Exist already, each with its test (built ahead of the streams): `packages/engine/src/shaders/patterns.frag.ts` (`PATTERN_FRAG`, with `COVER_VERT` of `nv12.frag.ts`: the program), `packages/engine/src/patterns.ts` (`PatternPaint`, `patternUniforms(paint, box, { x, y, pixel })`: what it is told), `packages/lang/src/compile/patterns.ts` (`PATTERNS`: names, kinds, defaults, ranges), `tests/browser/patterns.spec.ts` with `tests/browser/pattern-pictures.ts` (the program beside the same pattern on a 2D canvas)
- Modify: `syntax/parse/values.ts`, `timeline/ir.ts` (`PatternKind`, now written in both packages, becomes one, as part of `Paint`), `compile/values.ts`, `compile/motion.ts`, `timeline/recipe.ts`, `packages/engine/src/raster.ts` (a mask for what a pattern fills), `raster-cache.ts`, `fmt.ts`, `explain.ts`
- Test: `compile/patterns.test.ts`, `tests/browser/patterns.spec.ts`

**Interfaces:**
- `PatternKind = "rings" | "burst" | "dots" | "stripes" | "grid" | "checker" | "paper" | "noise"`; `PATTERNS: Record<PatternKind, { colors: 1 | 2; values: Record<string, { kind: NumberKind; default: number; range: [number, number] }> }>` with the names and defaults of the design, `x` and `y` (50%) for `rings` and `burst`.
- Tracks `fill.NAME` for every number, colour tracks `fill.0` and `fill.1`. `noise` and `paper` have a `seed` in their values, from the piece's seed and the element.
- Where `B` is, with `p` from the middle of the paint's box in the layer's pixels and `f` the fractional part:

| Pattern | `B` where |
|---|---|
| `rings` | `f(length(p) / gap - phase) >= 1 - width`: a disc of `A` in the middle, and a growing `phase` moves them outward |
| `burst` | `abs(f((angle(p) - turn) * rays / 360 + 0.5) - 0.5) < 0.25`: one ray points along `turn` |
| `dots` | inside a dot of `size * gap` across in the middle of each cell of a grid turned by `angle`, one on the middle; its size is multiplied by `1 - fade * (1 - v)`, `v` from 0 at the box's top to 1 at its bottom |
| `stripes` | `abs(f(dot(p, direction(angle)) / gap - phase + 0.5) - 0.5) < width / 2` |
| `grid` | within `width / 2` of a line; lines are `gap` apart, and the middle is the middle of a cell |
| `checker` | every other square of `size`; the one on the middle is `A` |
| `paper` | one colour: a grain of 1 to 2 px and an uneven light with cells of 300 px, together at most `amount` times 8% lighter or darker, the mean unchanged |
| `noise` | mixed by three octaves of noise, the first with cells of `size`, spread so that both colours are reached |

- Coverage is worked out over one output pixel, so an edge is as soft as a shape's, and a pattern finer than two pixels becomes its mean.
- A `noise` that moves is drawn at half the size, and brought up again, where its cells are 64 output pixels or larger: it has no edges, and measured between black and white it is then off by 3 of 255 levels at the most (7 at 40 px, 18 at 24 px, which are therefore drawn in full). At full size it takes 1.7 ms for a frame of 1080x1920, more than an animated pattern may; the others take 0.3 to 0.8 ms, and `paper` 1.8, which is drawn once.

- [x] **Step 1: Write the failing tests** (browser; 200x200, `A` red, `B` blue)

```ts
test.each([
  ["stripes(red, blue, gap=40px, width=50%, angle=0deg)", [[100, 100, BLUE], [120, 30, RED], [140, 199, BLUE]]],
  ["stripes(red, blue, gap=40px, width=50%, angle=90deg)", [[30, 120, RED], [199, 140, BLUE]]],
  ["rings(red, blue, gap=40px, width=50%)", [[100, 100, RED], [130, 100, BLUE], [100, 150, RED]]],
  ["rings(red, blue, gap=40px, width=50%, phase=0.5)", [[110, 100, BLUE], [130, 100, RED]]],
  ["burst(red, blue, rays=4)", [[180, 100, BLUE], [100, 20, BLUE], [156, 156, RED]]],
  ["dots(red, blue, gap=40px, size=50%)", [[100, 100, BLUE], [115, 100, RED], [140, 60, BLUE]]],
  ["checker(red, blue, size=40px)", [[100, 100, RED], [140, 100, BLUE], [140, 140, RED]]],
  ["grid(red, blue, gap=40px, width=4px)", [[100, 100, RED], [120, 100, BLUE], [100, 80, BLUE]]],
])("%s", async (paint, wants) => { const px = await draw(filled(paint)); for (const [x, y, c] of wants) expect(px(x, y)).toEqual(c); });
test("shrinks the dots from the bottom to the top", async () => { /* fade=100%: blue in the bottom fifth at least five times that of the top fifth */ });
test("fills a text and a turned panel as it fills a rect", async () => { /* color stripes(…) on "HALO": inside the ink the pixels are those of the same stripes on a rect of the text's box */ });
test("has the edges of a shape and no moire", async () => {
  expect(await edgeWidth("stripes(black, white, gap=80px, angle=20deg)")).toBeLessThan(1.6);
  expect(await spread("stripes(black, white, gap=1.5px, angle=20deg)")).toBeLessThan(6);        // levels around the mean
});
test("is sharp at 400%", async () => { /* a camera at zoom 400% on a dotted rect: edge width under 2 px */ });
test("is paper", async () => { /* paper(#efece4, amount=100%): mean within 1 level of the colour; standard deviation 2 to 6 levels; the same on every frame; no peak in the autocorrelation beyond 8 px */ });
test("reaches both ends of a noise", async () => { /* 5% of the pixels within 10 levels of each colour */ });
```

  In `patterns.test.ts`: `bg rings(a, b, gap=150px, phase=0) -> rings(a, b, gap=150px, phase=3) ease linear` writes the track `fill.phase` from 0 to 3 and nothing for `gap`; `rings(…) -> dots(…)` is `E215`; `rings(a, b, gab=3px)` suggests `gap`; a palette that changes changes the pattern.

- [x] **Step 2:** Run. Expected: `E201` for `stripes`.
- [x] **Step 3:** Implement. A pattern is drawn into a target at the size the layer has on the screen, through a mask of the shape; the stroke is drawn over it. A pattern that does not change is drawn once.
- [x] **Step 4:** Run the suites and all browser specs. Expected: PASS; an animated full-frame pattern takes at most 1.5 ms a frame.
- [x] **Step 5:** Commit.

**As built.** What later tasks use, and where it is other than planned:

- What a pattern fills is rasterized as a mask (red the fill, green the stroke) and coloured by `drawPattern` in `packages/engine/src/patterns.ts`, at the size it has on the screen. A pattern that stands still is drawn once.
- The colours come first and then `NAME=VALUE`; every number can move and has a track of its own, `fill.NAME`. The colour of a text takes a pattern as well, laid over the whole text, also when its letters move by themselves. Under `em:` or `each letter` it is laid over each piece.
- The storyboard draws `paper` and `noise` in one shade, and the others in pencil.
- Measured on a full picture: 0.7 to 0.8 ms, `dots` 1.4, `paper` 2.0 (once), `noise` 2.3 with cells of 40 px and 1.5 with cells of 64 px and more, which are drawn at half the size and are at most 5 levels off.

### Task 15: Echo and reflection

**Files:** Modify `compile/effects.ts`, `compile/elements.ts`, `timeline/recipe.ts`, `timeline/picture.ts`, `packages/engine/src/effects.ts`, `shaders/effects/`, `fmt.ts`, `explain.ts`. Test: `timeline/echo.test.ts`, `tests/browser/treatments.spec.ts`.

**Interfaces:**
- `reflect GAP [OPACITY] [LENGTH]` (defaults 25%, 60%): the values are the line of the mirror in the layer's pixels below its origin (the measured bottom plus half of `GAP`), the opacity and the length (a share of the measured height). The mirror image of a pixel at `y` is at `2 * line - y`; its opacity falls evenly from `OPACITY` at the line to 0 at `LENGTH`. It reaches down only. The line stays where it is while the thing turns.
- `echo N every D [fade P]` (N 1 to 30, default `fade 80%`): the recipe adds `N` copies of the layer, or of the whole group, as it was `k * D` earlier, drawn before it, with its opacity times `1 - P * k / N`. None from before the element's start. Copies stand where the thing was, seen by the camera of now.

- [x] **Step 1: Write the failing tests**

```ts
it("draws a thing where it was", () => {
  const at = (f: number) => frameRecipe(compileOk(scene("rect 4 4:  #r\n    pos 0px 50px -> 100px 50px ease linear over 10f\n    echo 3 every 2f fade 60%")), f).picture.layers.map((l) => [xOf(l), round(l.opacity)]);
  expect(at(8)).toEqual([[20, 0.4], [40, 0.6], [60, 0.8], [80, 1]]);
  expect(at(3)).toEqual([[10, 0.8], [30, 1]]);                                                   // nothing from before its start
});
it("echoes a group as a whole", () => { /* a group of two rects that turns: 2 * (1 + N) layers, each pair at one angle */ });
it.each([["echo 0 every 2f", "E209 4:10"], ["echo 31 every 2f", "E209 4:10"], ["echo 5 every 0f", "E209 4:18"]])("%s is out of range", (line, code) => expect(codesOf(scene(`rect 4 4:\n    ${line}`))).toEqual([code]));
```

  In the browser: a white 40x40 square with `reflect 20px 50%` on black has its copy from 20 to 60 px below it, 128 bright at its top (±4), falling evenly to 0 at 24 px; the toy of `cards.vs`, tilted by 90 degrees, shows its wall (42 px and the gap, ±2) and the same below; a group that turns by 360 degrees never moves the top edge of the mirror line.

- [x] **Step 2:** Run. Expected: `E202`.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run the suites and all browser specs; look at the toy at eight angles. Expected: PASS.
- [x] **Step 5:** Commit.

**As built.** What later tasks use, and where it is other than planned:

- A copy of an echo is made by the recipe and is nothing of its own in the timeline: `ID~N`, seen by the camera of now, with the place, size, paint and mask of its time (`timeline/echo.ts`). Copies lie behind the thing, whatever their depth, and are never more opaque than it is now. One that would look the same as the next within 1 px is not drawn, so a thing at rest has none.
- `taper P` has come in Task 20: each older copy is a little smaller about the thing's own point, and at 100% there would be nothing left of the last. `echo 30 every 0.1f fade 100% taper 80%` behind a ball is a tail.
- They end with the thing. A mask's own echo does nothing. With all copies a piece has at most 20,000 layers (`E209`).
- Whoever asks since when something is there asks `LayerIndex.since(layer)`; whoever asks what may be seen of it later counts `Echoes.lag` with it.
- `reflect` starts at the foot of what is measured at rest. Its mirror turns with a group's own `rotate` and stays where it is while the group tilts. It fades from the top of the image on, not from the line.
- Measured, a whole frame of the preview and of a video: `echo 8` of a panel 3.1 and 6.5 ms, `echo 30` 5.5 and 14.7 ms. There is no ceiling yet for the graphics memory that echoes of large groups take (Task 22).

### Task 16: Lines

Design, section 8.

**Files:**
- Exist already, each with its test (built ahead of the streams): `packages/lang/src/timeline/bend.ts` (`wobble` on polylines), `timeline/brush.ts` (a line with `taper` as an area), `syntax/svg.ts` with `syntax/svg/` (drawings), `tests/fixtures/drawings/`, `tests/browser/drawings.spec.ts`
- Create: `compile/drawings.ts`
- Modify: `timeline/outline.ts` (`burst`, `cells`), `compile/properties.ts`, `compile/elements.ts`, `syntax/parse/{statements,elements}.ts`, `node/load.ts` and `packages/media/src/session.ts` (drawings are sources: found, hashed, watched), `packages/engine/src/raster.ts`, `fmt.ts`, `explain.ts`
- Test: `compile/drawings.test.ts`, `tests/browser/lines.spec.ts`

**Interfaces:**
- Properties `cap round|butt|square`, `join round|miter`, `taper START END`, `wobble AMOUNT [SIZE] [every D]` (`SIZE` 120 px). A line's width at the share `s` of what is seen of it is its full width times `sin(90deg * min(1, s / START))` and the same from the end. `wobble` moves every point by a noise field of its place, so a closed outline stays closed, no point goes farther than `AMOUNT`, and `every` takes the next field.
- As built: `bend(lines: Polyline[], amount: number, size: number, seed: number, tolerance = 0.25): Polyline[]`, before `trim`, so that a line that is being drawn does not shift. It cuts long edges itself.
- As built: `brushOutline(lines: readonly Polyline[], brush: { width; taper: [start, end]; cap; join; dash }, tolerance = 0.1): Polyline[]`, after `trim`. The areas are filled together as one path by the nonzero rule: no seam, and one tone where a line crosses itself. Each line has its own taper, so a `burst` tapers ray by ray. A tapered end has no cap, a closed outline with a taper has a start and an end, and dashes are cut out of the taper of the whole. A line without a taper stays an ordinary stroke of the canvas.
- On a text these act on the outlines of its letters, and so does `trim` (Task 11). `wobble` goes by the place in the whole text, so two equal letters bend differently, and a letter bends as before when it is cut out as a unit.
- `ShapeSpec` gains `{ kind: "burst"; count: number; inner: number; outer: number }` (the first line points up, and `trim` runs along each on its own) and `{ kind: "cells"; size: number; cols: number; rows: number; runs: [x: number, y: number, w: number][] }`.
- `svg NAME = "logo.svg"` at the top level, `svg NAME [WIDTH]` as an element: a group with one shape for each drawn part (`NAME.1` …), in place, its middle at `pos`; without a `WIDTH` as large as its `viewBox`. `each path [stagger …]:` works as units do on a text. As built, `readSvg(text: string): Drawing` with `Drawing { width; height; parts: DrawingPart[]; left: string[]; problem: string | null }` and `DrawingPart { d; rule: "nonzero" | "evenodd"; fill: string | null; stroke: string | null; strokeWidth; dash: number[] | null; cap; join; opacity }`; it never throws, `problem` is the sentence of the `E217`, and `strokeWidth` is 0 without a stroke: `path rect circle ellipse line polyline polygon g use`, `transform`, `viewBox`, `style`, and rules for classes in `<style>`. What it leaves out (text, images, masks, filters, patterns …; a gradient is drawn in its mean colour) is one `W410` that lists the kinds in `left`. At most 2,000 parts and 32 levels (`E217`); entities other than the five of XML are not expanded.
- `pixels SIZE:` with `row "…"` and `key LETTER COLOR, …`: one layer for each colour, `of` the element, neighbours in a row joined to one run. Rows may differ in length. A letter without a colour is `E201`.

- [x] **Step 1: Write the failing tests**

```ts
it.each(["", "<svg", "<html></html>", `<svg>${"<g>".repeat(40)}${"</g>".repeat(40)}</svg>`])("does not fall over %#", (text) => expect(codesOfDrawing(text)).toEqual([expect.stringMatching(/^E217 /)]));
it("puts a drawing in place, part by part", () => {
  const tl = withDrawing(`<svg viewBox="0 0 100 50"><rect width="20" height="10" fill="red"/><path fill="none" stroke="#00f" stroke-width="2" d="M 60 40 h 20"/></svg>`, 'svg logo 200px:  #l\n    pos 50% 50%');
  expect(tl.layers.filter((l) => l.parent === "l").map((l) => l.id)).toEqual(["l.1", "l.2"]);
  expect(boxOf(tl, "l.1", 0)).toMatchObject({ x: -50, y: 0, w: 40, h: 20 });                     // twice as large, the middle of the viewBox at the middle of the frame
});
it("writes a picture in rows", () => {
  const tl = compileOk(scene('pixels 10px:  #cat\n    fill white\n    key a red\n    row "#.#"\n    row "aa"'));
  expect(tl.layers.filter((l) => l.of === "cat").map((l) => (l.shape as Cells).runs)).toEqual([[[0, 0, 1], [2, 0, 1]], [[0, 1, 2]]]);
  expect(sizeOf(tl, "cat")).toEqual([30, 20]);
});
```

  In `lines.spec.ts`: a 200 px line 20 px wide with `taper 50% 0%` is 14.1 px wide (±1) at a quarter of its length and 20 at three quarters, and with `trim 50% 100%` the same at a quarter of what is seen; a half-transparent tapered line has one tone; `cap round` adds half the width at both ends; `burst 8 20 60` with `trim 0% 50%` has ink from 20 to 40 px in eight directions, one of them straight up; a cell picture has no seams at zoom 137%.

- [x] **Step 2:** Run. Expected: fail.
- [x] **Step 3:** Implement. A tapered or bent line is filled as one outline in the mask, then coloured, so that nothing overlaps itself.
- [x] **Step 4:** Run the suites and all browser specs. Look at the signature, the loops and the burst of `type.vs` enlarged, on six frames each. Expected: PASS.
- [x] **Step 5:** Commit.

**As built.** What later tasks use, and where it is other than planned:

- `compile/drawings.ts` reads all of it, `compile/svg-parts.ts` turns an SVG file into shapes, `timeline/bend.ts` and `timeline/brush.ts` bend and taper when something is drawn.
- `trim` counts along the line before it is bent, and so do dashes and tapers: a line that is being drawn does not shift while it wobbles.
- `each path` takes `pos scale rotate tilt opacity blur trim fill stroke` and the additions `wiggle` and `sway`. What is written there replaces what the file says; a paint is laid over the whole drawing.
- A drawing has a layer for each part, so copies of a large one count towards the 20,000 layers of a piece. The opacity of a group in an SVG goes to each of its parts, and `W410` says so when they may overlap. What sticks out of the `viewBox` is drawn.
- Corners are pointed up to four times the line's width, as SVG has it, and flat beyond.
- `anchor origin` on a path (added for the pop piece, whose cats have five paths each) becomes the share of the path's bounds at which its `0 0` lies, which may be outside of them. On anything else it is `E212`, and so it is on a path as thin as a line, whose bounds have no such share.
- A straight line has no inside: a `line`, a `burst` and a straight path in a drawing take a `stroke` and are not told of as having a fill.
- Measured: four loops that wobble every six frames 0.20 ms in the median, 10.8 ms on the slowest frame, on which they are drawn anew.

### Task 17: Space and scenes

Design, section 9.

**Files:**
- Exist already, with their test (built ahead of the streams): `packages/engine/src/transitions.ts` (`TRANSITIONS`: a function for each, from two finished pictures to the one between), `packages/engine/src/shaders/transitions.frag.ts`, `tests/browser/transitions.spec.ts`
- Modify: `compile/places.ts`, `compile/piece.ts`, `compile/times.ts`, `compile/properties.ts` (`fixed`, `zindex`, places as values), `syntax/parse/{values,statements}.ts`, `timeline/{camera,recipe,order}.ts`, `packages/engine/src/renderer.ts` (`render`: two pictures one after the other, each with `Painter.place`, `drawSheets` and `draw` and its own finish; then the transition, `over`, and the finish where both have the same), `board.ts`, `board/{moves,frames,stage}.ts`, `packages/editor/src`, `fmt.ts`, `explain.ts`
- Test: `compile/places.test.ts`, `compile/transitions.test.ts`, `tests/browser/transitions.spec.ts`

**Interfaces:**
- Consumes `find` (Task 12).
- As built, `TRANSITIONS[kind](passes, draw, { old, next, onto, scale })`; `scale` is the number of the picture's pixels to one of the piece. `TransitionDraw` has what they need and the recipe works out: `progress`, taken in the middle of the frame, `(frame - start + 0.5) / length`; `eased`, the same after its easing; `pace`, how much of its way it goes in a second; `steps`, for `scramble` one for every 67 ms and for `blocks` one for every two frames, at least 2, and 0 for the others; `values`: `blur` its radius, `wipe` its angle, `scramble` its rows; `colors`, at most eight.
- `PlaceValue { kind: "place"; name: string; dx?: Scalar; dy?: Scalar; span }` where `pos` and `look` take numbers. Places are worked out after all layers are, in the order in which they need each other: `follow(tl: Timeline, layer: Layer | SceneInfo, keys: PlaceKey[]): Tracks`. When a target stands still the keys are plain ones; when it moves, the tracks hold one key a frame: the mix of both places by the step's easing on the way, the place itself while it holds. `look` takes the depth of the place as well.
- `E309`: the name is one of another scene, or a ring of names that wait for each other. A target that is not there yet, or not any more, counts where it begins or ended.
- `transition NAME …` in a scene's header fills `SceneInfo.transition`; the scene's `start` is the end of the one before minus the length, and everything after moves up. `E310`: there is no scene before it; it is longer than either scene; or it begins before the last one has ended.
- `FrameRecipe.next`, `transition`, `over` as in the design. When both finishes are equal, the frame is finished once, after `over`.
- What each does, with `p` the progress and `e` the same after its easing:

| Transition | |
|---|---|
| `fade` | the new picture over the old with the opacity `e` (`soft`) |
| `blur [R]` | the old gets softer until `p` 0.5 and the new sharper from there on, `R` at the most; the new one's opacity goes from 0 to 1 between `p` 0.3 and 0.7, where both are at their softest. Two pictures that can still be read would be a double exposure |
| `wipe [ANGLE]` | the new one behind an edge that travels in the direction of `ANGLE`, one pixel soft |
| `zoom` | the old grows to 300% (`3 ^ e`) and the new from 40% to 100% (`0.4 ^ (1 - e)`), about the middle, one fading into the other between `e` 0.35 and 0.65, each streaked by what a shutter of 1/24 s sees of its speed; the new one goes on past its edges as in a mirror while it is smaller than the frame |
| `glow COLOR` | a disc of the colour with a soft edge, mixed as light is, grows from the middle and covers everything at `p` 0.6; then the new picture comes out of the colour |
| `scramble` | in steps of 67 ms, `q` the share of the steps: 3 rows, then `rows` from `q` 0.25, 3 from 0.7, 2 from 0.85; rows shifted by up to 15%, 50%, 20%, 8% of the width; a row shows the new picture with a chance that goes from 0 at 0.25 to 1 at 0.7. Bars come in from the right over a third of the width, are anywhere in the middle part, and at the end only at the left edge. One frame at `q` 0.65 has 40 thin rows. The lowest row is the last to arrive |
| `blocks C1, …` | bars from the right in steps of 2f until they cover everything at `p` 0.5, where the picture changes; then they leave to the left |

- The board draws no panel inside a transition, and prints the transition's name under the first panel of the scene it leads to. A `fixed` layer is seen with the camera at rest there. While two scenes overlap, the layers of the second are seen by its own camera. The editor's scene bar shows the overlap.

- [x] **Step 1: Write the failing tests**

```ts
it("goes to where a thing is, and along with it", () => {
  const tl = compileOk(scene(`rect 4 4:  #a
    pos 10px 20px
  group:  #g
    pos 50px 50px -> 90px 50px ease linear over 10f
    rect 4 4:  #b
      pos 0px 30px
  rect 2 2:  #dot
    pos a -> b ease linear over 4f`));
  expect([0, 2, 4, 6].map((f) => positionOf(tl, "dot", f))).toEqual([[10, 20, 0], [34, 50, 0], [66, 80, 0], [74, 80, 0]]);
});
it("looks from word to word at one height", () => expect([0, 5].map((f) => lookOf('text "ab cd":  #t\n    size 100px\n    pos 0px 0px\n  look t.1 -> t.2 ease linear over 5f', f))).toEqual([[-90, 0], [90, 0]]));
it("offsets a place", () => expect(positionOf(compileOk(scene("rect 4 4:  #a\n    pos 10px 20px\n  rect 2 2:  #d\n    pos a +5px -5px")), "d", 0)).toEqual([15, 15, 0]));
it.each([
  ["scene a for 1s:\n  rect 4 4:  #x\nscene b for 1s:\n  rect 4 4:\n    pos x", "E309 6:9"],
  ["scene a for 1s:\n  rect 4 4:  #x\n    pos y\n  rect 4 4:  #y\n    pos x", "E309 4:9"], ["scene a for 1s:\n  rect 4 4:  #x\n    pos x", "E309 4:9"],
  ["scene a for 1s:\n  rect 4 4:  #card\n  rect 4 4:\n    pos crad", "E201 5:9"],
])("cannot reach %#", (body, code) => expect(codesOf(HEAD + body)).toEqual([code]));

const two = (header: string) => `${HEAD}scene a for 1s:\n  bg red\nscene b for 1s ${header}:\n  bg blue\n`;
it("overlaps two scenes", () => {
  const tl = compileOk(two("transition fade 4f"));
  expect([tl.duration, tl.scenes[1]!.start, tl.scenes[1]!.end]).toEqual([16, 6, 16]);
  expect([5, 6, 9, 10].map((f) => frameRecipe(tl, f).transition?.progress ?? null)).toEqual([null, 0.125, 0.875, null]);
  expect(frameRecipe(tl, 8).next!.picture.layers.map((l) => l.id)).toEqual(["b/bg1"]);
});
it.each([[`${HEAD}scene a for 1s transition fade:\n  bg red\n`, "E310 2:16"], [two("transition fade 11f"), "E310 4:16"],
  [`${two("transition fade 6f")}scene c for 1s transition fade 6f:\n  bg red\n`, "E310 6:16"], [two("transition fad 4f"), "E201 4:27"], [two("transition glow 4f"), "E110 4:32"]])("has no room or no name: %#", (src, code) => expect(codesOf(src)).toEqual([code]));
it("leaves a frame around the picture alone", () => expect(frameRecipe(compileOk(`${two("transition zoom 4f")}rect 100 100:  #frame\n  fixed on\n  zindex 9\n`), 8).over!.layers.map((l) => l.id)).toEqual(["frame"]));
```

  In `transitions.spec.ts`, for each transition over 16 frames between a red and a blue scene with one word each: its first frame is nearer to the old picture than to the new, its last the other way round, no frame is empty, a second run gives the same bytes; `wipe` at `p` 0.5 is blue left of an edge under 2 px wide and red right of it; `glow lime` at 0.6 is all lime; `scramble` has one pattern for four frames at 60 fps and as many rows as `rows` at `q` 0.5; `blocks` hides both pictures at 0.5; and the `over` layer has the same pixels in all sixteen.

- [x] **Step 2:** Run. Expected: fail.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run everything: build, Vitest, all browser specs. Lay sixteen frames of `scramble` beside the description of R1 in `timings.md`, and `glow` beside that of R2's four letters. Expected: PASS; a frame of a transition takes at most twice the longer of its two scenes.
- [x] **Step 5:** Commit.

**As built: `fixed`, `zindex` and places by name.** What later tasks use, and where it is other than planned:

- `fixed on` goes for all that is in a group and for what goes round such a thing. What is part of a picture that the camera sees as a whole cannot have it by itself (`E212`). `zindex` counts among the things in the same group.
- There is no `PlaceValue` and no `follow`. A step of a `pos` or a `look` is a `Spot { name, at, share }` (`compile/motion.ts`): how far from the thing of that name, or from nothing. `compile/goals.ts` says where such a place is at any time, by placing the thing with the code that places it in a frame, in a piece that has nothing else in it. `compile/followers.ts` makes keys of that, after everything else is settled and in the order in which the followers need each other.
- Where every place of a line stands still while the line has to do with it, its keys are the ones that numbers would have given. Otherwise there is one on every frame, and what jumps does so between two frames as anywhere.
- `pos` goes to where the thing is with everything that is done to it, also while it comes and goes. `look` goes to where it will be, so the picture stands still while something pops in.
- `NAME.N` is always the Nth word of a text, also when its letters move by themselves. Numbers behind a name are in the space of the group that the follower is in, and a percent there is of the panel around or else of the frame.
- What goes elsewhere counts for the size of its group as if it had no `pos`, and only if it has a place of its own in there or there is nothing else: a ball that hops from card to card does not make the group of both grow.
- A thing and what is `fixed` have no space in common, so neither goes to the other (`E309`). A group cannot go to something in itself.
- `StatementInfo.goes` tells of the ways of whatever goes by names, as `Trip { start, end, at, to? }` with stops `{ of?, by? }`, and `vs explain` says them in words: "on the way from #card.3 to #card.6 +0px -20px until frame 66". The camera has them under the IDs `/look` and `SCENE/look`.
- `pos card + 5px - 5px`, `pos #card`, `pos center` and `pin top-left` are told what was meant, each with a fix.
- A group of which the camera needs one picture as it is seen (an effect, a `blur`, a `blend`, a mask) has it on a plane through the group's own place. Once the camera had passed that place, the whole group was gone, with everything in it that was still ahead. The pop piece found it, where ten cats in depth are the mask of a word. From there on the plane now stands straight before the camera, a pixel of the picture to a pixel of the frame, and an effect is as large as it is written (`planeSeen(…, passed)` in `timeline/picture.ts`, `LayersAt.passed` in `timeline/placement.ts`).
- Measured: a minute at 60 fps with a turning ring of ten cards and twenty balls that hop between them has 146,000 keys, 3.9 MB of timeline. It compiles in 0.6 s, and a frame of it is worked out in 0.8 ms. With one ball it is 0.05 s. Checked against what a place by name means, worked out another way, on every frame of 847 pieces put together by chance.

**As built: from scene to scene.** What later tasks use, and where it is other than planned:

- `compile/transitions.ts` has the table of what each takes, how long it is, how it is eased and how long its steps are. `compile/crossings.ts` reads the clause, sees that there is room (`E310`) and fills `SceneInfo.transition { kind, length, ease, values, colors, … }`.
- `scenesAt(tl, frame)` gives the scenes that are on, the older one first. `sceneAt` gives the one that a frame belongs to: the older one until the middle of a transition, then the next. What is outside the scenes and goes to something by its name goes by that one, and what is in a scene by its own.
- A frame of two scenes has `picture` (the old one), `next.picture`, `transition`, `over` and `apart`. What stands outside the scenes is in both pictures, each time with that scene's camera and colours, unless it is above everything in both and looks the same in both. Then it is in `over` and takes no part. That is settled once for a whole transition (`timeline/shared.ts`): by the frame, a thing could be over it now and in it a frame later, and that is seen.
- What the two finishes have in common is done once, at the end, and only what differs to each picture by itself (`apart`, `timeline/finish.ts`). A flash and the grain always come once, for they are on the film.
- The light of a `glow` is drawn into the old scene, between its backdrops and its things, and a second one follows that swallows both (`BEHIND` in the engine's `transitions.ts`). With one light over everything, as planned, the middle of the letter went first; in R2 the letter stays whole until the frame is gone.
- A bar of `blocks` or `scramble` of which less than 3% of the width would be seen is left out, and so is such a gap beside one. The last row of a `scramble` slides home and does not jump there.
- **`scramble` was built a second time.** The first one did what the table above says: rows that jumped to one side or the other by chance. Laid beside the reference, read frame by frame at its real 24 frames a second, it had no direction. In the reference one long strip (old picture, bars, new picture) runs to the left, and every row is at another place on that same way, the upper ones ahead. That is what it does now, in steps of 50 ms: one straight edge, three rows that drift apart, `rows` rows with notches and stray pieces, one torn picture, three rows, two, home. `packages/engine/src/strip.ts` says where everything is, and the shader only draws it. The old picture leaves with the strip; only what is left of it behind the bars stands where it was. How far the rows have come was fitted to the reference: 4%, then 10/5/4, 28/14/10 and 49/30/20 of the width, where it has 4, 9/5/5, 28/17/9 and 45/28/17.
- No two of one piece are cut alike, and one can come from the other side. Chance decides whether the upper or the lower rows lead, `scramble 0deg` is the whole of it in a mirror, and `TransitionDraw.step` says which picture is shown. At 24 frames a second there are more frames than pictures: what is left over goes to the wildest ones first (`weight` in `compile/transitions.ts`), as in the reference, and never to the torn one.
- A scene of which nothing is seen on a frame is not drawn (`shows`), which is one of the two on every frame of a `glow` or of `blocks`.
- The board has no panel from inside a transition. Before the first panel of the next scene stands an arrow, and its name and length are the first thing under that. Sheets print it over each frame, the editor's scene bar shows the overlap, and `vs explain` tells of both pictures.
- **Not reached:** at most twice the time of the longer scene. In an export `blur` takes 2.2 and `zoom` 2.3 times as long as one of two nearly empty scenes, under 14 ms at the slowest. Between full scenes, and everywhere in the preview, it holds (`docs/perf.md`).
- Checked with 948 pairs of random pieces full of names, once with a cut and once with a transition: on all 32,966 frames each picture was the one that its scene has by itself.

### Task 18: `expect`

Design, section 10.

**Files:** Create `packages/lang/src/check/{expect,readable,colour,still}.ts` and `check/expect.test.ts`. Modify `syntax/ast.ts`, `parse/statements.ts`, `pipeline.ts`, `fmt.ts`, `explain.ts`, `packages/media/src/cli.ts` (`check` prints them last).

**Interfaces:**
- `ExpectStmt { kind: "expect"; what: "text" | "palette" | "fonts" | "contrast" | "margin" | "still"; op?: "<=" | ">="; value?: Value }`, at the top level for the piece, in a scene for the scene. `checkExpectations(tl: Timeline, statements: ExpectStmt[], report: Report): void`, run after a compile without errors.
- What is measured:
  - `text readable` (`W501`): for each text and typed line, the time from when its last unit has arrived until the first one leaves (or the element ends): at least 0.25 s a word and 0.6 s.
  - `palette <= N` (`W502`): palette names and written colours that are seen, those that differ by less than 0.04 in OKLab counted once; colours made with `mix` or `alpha` count as what they are made from.
  - `fonts <= N` (`W503`): families.
  - `contrast >= N` (`W504`): WCAG contrast of each text at rest against the topmost opaque fill behind its middle, a gradient taken at that place; no verdict over an image or a pattern.
  - `margin >= P` (`W505`): the distance of each text's ink from the frame's edge at rest, as a share of the shorter side. A text larger than the frame is meant to be cut and does not count.
  - `still <= T` (`W506`): the longest run of frames whose recipes are equal but for grain.
- Each message has the time, the element and the measured number: `W501 cards.vs:12:3 "Field Toys" can be read for 0.42 s (from 3.10s) and needs 0.60 s`.

- [x] **Step 1: Write the failing tests:** for each of the six one script that keeps it and one that breaks it, with the whole message; a text that comes word by word is counted from its last word; a piece without texts, without scenes, and one with an error give no warning; an expectation in a scene says nothing of the next scene.
- [x] **Step 2:** Run. Expected: `E111` for `expect`.
- [x] **Step 3:** Implement. **Step 4:** Run the language suite and `cli.test.ts`; a 60 s piece is checked in under 0.5 s. **Step 5:** Commit.

**As built.** What later tasks use, and where it is other than planned:

- `check/expect.ts` with one file for each kind of question: `readable.ts` (when a text can be read, and where it stands then), `colour.ts`, `behind.ts` (what is behind a text at a point, through every picture on the way) and `still.ts`. They run at the end of a compile, only when it found no error, and their warnings are printed last, in `--json` too.
- `W501`, `W504` and `W505` stand at the line of the text, `W502`, `W503` and `W506` at that of the expectation.
- What a scene expects of its texts, its contrast, its margin and its stillness counts in place of what the piece expects; palette and fonts are counted for both.
- A shadow's colour is no colour of the palette. Over an image, a pattern or a blend there is no verdict on contrast.
- A camera that moves and sees nothing (only a background, or what is `fixed`) is no motion for `still`.
- Measured on a piece of 60 s with 180 texts: all six together under 0.5 s, the slowest 0.22 s.

### Task 19: Ranges, drafts, single frames, and the MCP server

Design, section 11.

**Files:**
- Exist already, each with its test (built ahead of the streams): `packages/mcp/src/apply.ts` (`applyEdits`), `packages/lang/src/timeline/changes.ts` (`changedFrames`)
- Create: `packages/media/src/stills.ts`, `packages/editor/stills.html`, `packages/editor/src/stills-runner.ts`, `packages/mcp/src/{server,tools}.ts`, `plugin/.mcp.json`
- Modify: `packages/lang/src/timeline/segments.ts`, `packages/media/src/{cli,render,export,browser,server,session}.ts`, `packages/engine/src/{protocol,worker,player,exporter}.ts`, `scripts/bundle-plugin.mjs`, `plugin/.claude-plugin/plugin.json`
- Test: `packages/media/src/{render,cli}.test.ts`, `tests/mcp.test.ts`, `tests/browser/stills.spec.ts`

**Interfaces:**
- `segmentRanges(tl, from = 0, to = tl.duration)` cuts from `from` on. `ExportSettings` gains `scale: 1 | 0.5`; a draft is half as wide and high (rounded to even), with 4 taps of motion blur and a quarter of the bitrate, and has segments of its own. `render FILE [--from T] [--to T] [--draft]` writes `NAME-from-to.mp4` with the frames' numbers, and `NAME-draft.mp4`; the music is cut to the range. An empty range or one outside the piece is `X104`.
- `Player.renderStills(frames: number[], width?: number): Promise<ImageBitmap[]>` in the final look. `drawStills(session: Session, frames: number[], options: { width?: number; signal?: AbortSignal }): Promise<Buffer[]>` (PNG). `frame FILE @T [--out FILE.png]`. A `StillsPage` keeps its browser for 60 s after the last use, so the second call takes under a second.
- `packages/mcp/src/apply.ts`: `applyEdits(source: string, edits: Edit[]): { text: string } | { refused: { edit: number; line: number; found: string; why: string } }` with `Edit { op: "replace" | "insert_after" | "delete"; at: string; expect: string; text?: string }`. `at` is `#id` or a line number; a statement goes with its block; `expect` is its first line without the space around it; the new text takes the indentation of the place; all edits mean the file as it was; edits that overlap are refused; line ends and a byte order mark stay. As built, `expect` may hold several lines, each of which is checked, and `why` says what would help (`the one expected is line 5 now`, `did you mean #box?`).
- `changedFrames(before: Timeline, after: Timeline): { from: number; to: number }[]` (`packages/lang/src/timeline/changes.ts`): runs of frames whose recipes differ, runs less than 6 frames apart joined. As built it is exact and works out every frame, which takes 1.0 to 2.4 s for a minute at 60 fps: too long for `vs_apply`. This task makes it fast by comparing what a frame is made of (the content of the living layers, the scene, camera and finish between one start or end and the next) and working out recipes only where that differs, checked against the exact way on every example; a scene that only moved in time counts as moved, not as changed.
- Tools, each with `file` and `detail?: "short" | "full"`: `vs_check` · `vs_explain { at?, id?, code? }` · `vs_board` (the panels in words, the first sheet as a picture, the paths of all) · `vs_sheet { at?: string[], from?, to?, count? }` (one picture, no render needed) · `vs_render { from?, to?, draft?, out? }` (tells its progress) · `vs_editor` (starts it, or gives the address of the one that runs) · `vs_apply { edits, pictures?: boolean }`: checks in memory, writes only a file that compiles, answers with the ranges that changed and one sheet of at most 12 frames from them, each with its time.
- An answer has at most one picture, at most 1,568 px on its longer side, and in `short` at most 40 lines of text. A tool only reads and writes inside the folder of the script; a path that leads out of it is refused.
- `.mcp.json`: `node ${CLAUDE_PLUGIN_ROOT}/dist/mcp.mjs --data ${CLAUDE_PLUGIN_DATA}`. `initialize` is answered within 500 ms, so everything else is loaded on first use. The bundle adds at most 1 MB.

- [x] **Step 1: Write the failing tests**

```ts
it("finds the frames that an edit changes", () => {
  const dim = (o: string) => compileOk(`project "t" 100x100 @10\nscene a for 1s:\n  rect 4 4:\n    opacity 100%\n    opacity ${o} at 5f\n`);
  expect(changedFrames(dim("50%"), dim("60%"))).toEqual([{ from: 5, to: 10 }]);
  expect(changedFrames(dim("50%"), dim("50%"))).toEqual([]);
});
it.each(EXAMPLES)("finds the same frames as the exact way: %s", (file) => { for (const [a, b] of editsOf(file)) expect(changedFrames(a, b)).toEqual(exactly(a, b)); });
```

  In `tests/mcp.test.ts`, with the SDK's own client over stdio against the packed `plugin/dist/mcp.mjs`: the seven tools are listed, their descriptions and schemas under 6,000 characters together; `initialize` takes under 500 ms; `vs_apply` with a mistake leaves the file as it was and returns the diagnostic with its line; a good one writes it and answers with one picture; a file changed in between is refused; `../other.vs` is refused; without the toolchain a tool answers with the command that installs it; nothing but protocol messages goes to stdout.

  In `render.test.ts`: `--from 1s --to 2s` of a 3 s piece at 10 fps has 10 frames, equal to frames 10 to 19 of the whole; a second render of an overlapping range draws only what is new; `--draft` of 1080x1920 is 540x960.

- [x] **Step 2:** Run. Expected: fail.
- [x] **Step 3:** Implement. Check the details of `.mcp.json` in a plugin against the current documentation first.
- [x] **Step 4:** Run everything, `claude plugin validate plugin`, and the plugin in a fresh `claude --plugin-dir` session: the server connects and `vs_check` answers. Expected: PASS.
- [x] **Step 5:** Commit.

**As built.** What later tasks use, and where it is other than planned:

- **Segments** lie on the piece's own two-second grid, not from `from` on: a range, one that overlaps it and the whole film share what they have in common. `segmentRanges(tl, from, to)`, `frameKeys(tl, hash)`, `segmentKey(tl, frames, settings)`: a segment is known by the hashes of its frames. A part's music is cut out of the whole mix. A draft keeps the full motion blur, because four taps saved no time worth having.
- **What an edit changes** is `changedFrames(before, after)`, fast now, over `differ.ts` (`mayDiffer`, which only leaves out frames that cannot have changed) and `movedScenes`. A minute with 855 layers takes 55 to 370 ms. Whoever gives a layer something new that depends on time adds it to `later()` in `changes.ts` and to the piece `EVERYTHING` in `differ.test.ts`.
- **Pictures without a render**: `StillsPage` (`packages/media/src/stills.ts`) with `frames`, `sheet` and `board`, all from one page, `packages/editor/stills.html`. It has its turn-taking, gives up when it is told to, and closes its browser after a minute of rest. `tellingFrames(tl, runs, most)` picks the frames that say most, `tile(...)` lays them out. `vs frame FILE @TIME [-o PNG]`. A sheet larger than 1 MB as a PNG is a JPEG. No sheet is longer than 2000 px on a side, storyboards included (eight portrait panels each), because Claude is shown nothing larger.
- **Trying a text before it is saved**: `Session.attempt(text)` gives an `Attempt { state, keep() }`, and `keep` refuses when the file is not what the text was made from. Sessions that make no video leave the hashes out (`{ hashes: false }`).
- **One element over its life**: `explainElement(tl, id, frame?)`, on the command line `vs explain FILE "#ID" [@TIME]`.
- **The server** (`packages/mcp/src/{server,protocol,work,pieces,tools,words,apply}.ts`) speaks the protocol by hand, about 200 lines; the SDK is only the client of `tests/mcp.test.ts`. Calls about one script take turns in the order they came, two scripts stay open, and a call that is cancelled is over at once. `detail` is an argument only of the tools where it changes something. In `vs_apply`, a `replace` with only the head of a statement keeps the lines under it, and the answer says which line numbers moved. `vs_editor` finds an editor that another program has open.
- **The bundle** is two programs, `vs.mjs` and `mcp.mjs`, that share their code in chunks; the server loads 11 KB at its start and the rest at the first call. It added 40 KB. Nothing but `cli.ts` itself may import `cli.ts`.
- **What a program leaves behind**: each has a temp folder of its own (`prepareProgram`), and the next one clears what one that was killed has left. Its browser goes with it.
- **A sheet of a video, a length of time to each row** (added with Task 20): `vs sheet FILE --row 1b`, or `1bar`, `0.5s`, `12f`, and `--draft` for the video of a draft. A row begins with the frame nearest to its moment, also where a beat is no whole number of frames (11.25 at 160 beats a minute and 24 fps), and the next one starts a line of its own, so what lands on the beat stands in the first column all the way down. That is how the rhythm of the pop piece was found and mended.
- **Measured** on the busy laptop, a piece of a minute with 855 layers: one word changed with `vs_apply`, saved, and 12 frames of it back in 0.4 to 0.7 s from the second time on (3.2 s the first time, when the browser starts); a colour of the palette 1.2 s; a sheet of the whole piece 0.2 s.

### Task 20: The four studies, finished, and the skill that teaches from them

**Files:**
- Create: `examples/{cards,type,scramble,pop}/` (the script, a `README.md` of ten lines, the storyboard's words)
- Modify: `plugin/skills/videoscript/{SKILL.md,language.md,craft.md}`, `scripts/bundle-plugin.mjs` (the examples ship with the plugin), `README.md`
- Delete: `docs/superpowers/plans/m2-studies/` once its scripts are examples (done)

- [ ] **Step 1:** All four compile without a warning. `tests/skill.test.ts` compiles every example, and every code block in the three files of the skill.
- [ ] **Step 2:** Each piece is boarded, drawn and looked at frame by frame beside its reference's table in `timings.md`. For each row of the table: is there something in the piece that does the same job at the same pace? Where not, the piece is changed; where the language makes it hard, the language is, in the task that owns it. What carries over, what never stops, how entrances overlap: the six points under "What all of them share" are checked for each piece as well.
- [ ] **Step 3:** A fresh agent that has not seen the project judges each piece beside a description of its reference, scene by scene: what looks cheap, empty, abrupt or alike. Every finding is acted on or answered. Repeat until a round finds nothing that matters.
- [ ] **Step 4:** The skill is rewritten around what the studies taught: `SKILL.md` keeps the way of working and "What trips people up" and drops what can now be done from "What it cannot do yet"; `language.md` is complete and still short enough to be read whole (under 700 lines); `craft.md` has a recipe for each family with the lines that make it, each compiled by the test, and prefers the MCP tools where they are there.
- [ ] **Step 5:** All suites pass, and two fresh agents with only the plugin make one piece each from a one-line request, with storyboards. What they stumble over goes into the skill, a message or a default. Commit.

**As built so far.**

- **Round one.** Four agents that had not seen the project judged a piece each, frame by frame, beside the written breakdown of its reference. Each verdict was "nearly", with 10 to 18 findings. Two things came up in all four: moments in which everything stands still, and a drawing or a word that is not recognised in the time it has.
- **`cards` (R5), 15 findings, all acted on.** The ring turns edge on into the yo-yo, which has a thickness, a groove and a string, speeds up in the fall and sleeps at the end of it; the page's lines slide in from behind the card's edge; two facts stand where grey bars stood.
- **`type` (R2, R3), 18 findings, all acted on.** The hopping ball has a soft tail and is one with what it lands on, the ring of twelve has air in it, so that black things in front of black things come apart, the light closes to a round pool with a coarse edge, and the last frames rush into the blot that is the first one.
- **`scramble` (R1), 10 findings, all acted on.** The three pears of the wall are three different ones and the wall never stands still; a box that types is as large as its letter; the pears stand for a moment before they give in, and both drawings have the same height when one takes the other's place; the flies have eyes; the sprout lifts the S like a lid while the years on the sticker run down. The four scrambles were one and the same move, and the tool has been changed for that (see Task 17).
- **`pop` (R4), 16 findings, all acted on.** The full bowl, which nobody took for one, is a heaped dish with the cat leaning over it, and then the same bowl from above, nearer four times until one sees the bottom; SCREAMING is whole on each of its 38 frames, black on the ground and light on the cats before it; the poster has real depth; the things that are guessed at keep clear of the words; the paw that reaches for the fish is the first arm of the fan that opens from it. A crowd that is a mask was gone once the camera had flown past its middle, which was a fault of the engine (see Task 17).
- **What a drawing is made of is blurred as one.** The judge saw light lines in fast things that are drawn in several parts. `DrawLayer.thing` says which of the outermost groups a layer belongs to, and `together()` in the engine puts neighbours of one thing that go the same way, or are equally out of focus, on one sheet before the blur. `random.spec.ts` had one piece excused for this very fault, and no longer has.

### Task 21: The two demos

- [ ] **Step 1:** Write two requests an owner could send: a product piece of about 9 s with one background and no cut (R5), and an editorial piece of about 20 s in which a camera travels through type in space (R2). Original names, words and shapes.
- [ ] **Step 2:** Make each through the whole workflow: concept, storyboard, changes to the storyboard, draft, sheets, changes, final render. Keep the boards and drafts.
- [ ] **Step 3:** Compare with the references as in Task 20, Steps 2 and 3.
- [ ] **Step 4:** Put scripts and boards under `examples/`, and send the owner both videos and boards.

### Task 22: Speed, review, close

- [ ] **Step 1:** Measure on the idle laptop, for the four studies and the demos: compile cold and after a one-line edit, save to picture, frame time at play and at final quality (median, 95%), export frames a second, memory of the page after 60 s of playing. Targets: save to picture under 0.3 s; 60 fps in the preview; export above 40 fps; the budget of the design's section 12. An edit hashes again only what it touched. What misses its target is profiled and fixed first.
- [ ] **Step 2:** Two fresh reviewers read the whole diff of the milestone, one for correctness, one for what a user meets (messages, `explain`, the skill). Findings are fixed with a test each.
- [ ] **Step 3:** The complete suite, a render of every example, `npm run bundle`, the packed plugin from an empty folder, the scan for private data.
- [ ] **Step 4:** `docs/perf.md`, `docs/STATUS.md`, `docs/decisions/milestone-2.md`, versions, push. Milestone 3's plan is written.

---

## Closing Part 2

- [ ] Every study's lines mean what their comments say, and the pieces hold up beside the references.
- [ ] Every construct of the design has a line in `language.md`, an entry in `vs explain`, and a test.
- [ ] A fresh agent with only the plugin makes a piece in each of the four families.
