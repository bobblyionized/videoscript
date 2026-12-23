# Motion toolkit design (Milestone 2)

This file fills in section 1's "Arriving in Milestone 2" of `2026-12-20-videoscript-design.md`: the exact syntax, what each construct means, and the data types the language and the engine share. Where the two differ, this file is newer and wins.

It is argued from five things: the reference breakdown with its timings (`docs/research/references/`), the two research reports on techniques and primitives (`docs/research/round3/02` and `03`), the needs listed by the first real piece and two trials in which a fresh agent made a piece with only the plugin (`docs/decisions/milestone-0-1.md`), and four studies, one for each family of references, written in this language before it existed (they have become `examples/{cards,type,scramble,pop}`). The milestone is done when the studies compile, render and hold up beside what they study.

## What has to become possible

Each line is something a reference does that Milestone 1 cannot, or can only do by typing every copy by hand.

- **R5:** letters that fly in, each from its own direction. A ring of dots that opens while it turns and closes again. A card that clips what is inside it, rocks like one object, and grows. Five colours in a row, with everything that has the colour changing together. A mirror image under a product.
- **R2:** words that arrive on the beat. A block that slides off a word. Typed lines with a cursor. A camera that travels from word to word. Things out of focus in front and behind. Strokes whose tail follows their head, drawn again ten times a second. Paper. A light that closes with a grainy edge. Pixel pictures.
- **R1:** a picture cut into rows that slide. Coloured bars in steps. The next scene coming through while the last one goes.
- **R4:** one drawing in many palettes. Rings, bursts, dots and stripes. A frame that nothing moves.
- **All of them:** nothing stops dead, and entrances overlap.

Three rules hold for every construct. **The shortest line is the idiomatic one**, so every option has a default taken from the timings. **Nothing is a black box**: `vs explain` shows what a preset or a layout made of a line, in the language itself. **Defaults are times**: a default given in frames here is for 60 fps, so `10f` stands for a sixth of a second at any frame rate.

## 1. Values

### Brackets hold arithmetic

A value is a literal, a name, a variable (`$i`), a call (`rand(-40px, 40px)`), or an expression in brackets. Operators are read only inside brackets, a call's own included, so a list of values stays a list of values.

```
rotate ($i * 30deg)
pos (50% + 120px) (200px + $i * 90px)
opacity (if($i == 0, 100%, 40%))
```

- Operators: `+ - * /`, comparisons `< > <= >= == !=`, and brackets inside brackets. `+` also joins strings: `text ("No. " + pad($i + 1, 2))`.
- Units: `*` and `/` take one bare number. `+` and `-` take any units that can stand in the same place, so `50% - 40px` and `1b + 2f` are allowed. Each part is converted where the value is used.
- Functions: `min max clamp abs round floor ceil mod sin cos if`, `mix(A, B, T)` for numbers and colours, `pick(N, A, B, …)` (counts from 0 and wraps), `rand(A, B [, SEED])`, `pad(N, DIGITS)`, `alpha(COLOR, PERCENT)`. `sin` and `cos` take degrees.
- A free operator (`rotate $i * 30deg`) is `E110` with the fix that puts the brackets in.
- `rand` gives the same number for the same script. Its stream depends on `seed N` (top level, default 1), the copy it stands in, the element (its ID, or its place among its siblings), the property and its place in the line. It never depends on a line number.

### Names

`let`, palette colours, marks and the parameters of a part are written bare. `$` marks what a loop gives: `$i` (from 0), `$n` (how many), `$t` (from 0 to 1 across the copies, 0 when there is one), `$d` (this copy's delay), and `$row` and `$col` in a two-way repeat. An inner loop hides the outer one's variables; `repeat 4 as line:` also gives `$line`, which it does not hide.

### Colours

Two colours are mixed in OKLab, in animations and in `mix`. A colour made from a palette colour follows it: with `fill mix(tint, ink, 35%)` the wall of a thing changes together with its face when the palette does (section 6). A gradient stop may carry its place, and a radial gradient its centre and size:

```
fill linear(white 0%, white 35%, #aab8ff 100%, 90deg)
bg radial(#fffaf0, #e9e2d4, x=38%, y=30%, r=90%)
```

## 2. Parts and copies

```
def chip(label, tint = signal):
  rect 260 84 radius 42:
    fill tint
  text label:
    size 28px
    color white

def caption:
  font "JetBrains Mono"
  size 22px
  tracking 1px

scene a for 2s:
  use chip("New", tint=moss) at 10f:  #new
    pos 50% 40%
  text "beta 1":
    use caption
    pos 50% 60%
```

- **`def NAME[(PARAM [= DEFAULT], …)]:`** stands at the top level. A `def` with elements is a **part**: `use` makes a group of it, takes `at`, `for`, `until` and property lines like any group, and an ID inside becomes `new.pick`. A `def` made only of properties, effects and moves (`in`, `out`, `sway` …) is a **style**: `use` writes its lines where it stands, and the element's own lines win over them.
- **`repeat N [as NAME] [stagger …] [at T] [for D]:`** makes N copies of its body. Each copy is a group of its own, and property lines in the body belong to the copy. `repeat 6x4:` counts columns and rows. Copies of `#dot` are `dot.1`, `dot.2` and so on. `at` and `for` are each copy's own, so with `repeat 3 stagger 5f for 5f:` the copies follow each other like the pictures of a film. Inside a layout each copy is a child; the loop itself takes no slot. What is in a copy stands where it would without the loop, unless the copy has a `pos` or a `pin` of its own: then it counts from there.
- **`each NAME[, NAME …] in ITEM, ITEM, …:`** makes one copy per item. With two names an item is two values: `each word, art in "action" bolt, "intention" eye:`. An item can be anything a value can be, and also the place of an element (`card.3`), a point (`top left`, two values) or a time.
- **`include "parts/cards.vs"`** (top level) puts another file's statements in its place. Paths inside it are relative to the main file. A diagnostic names the file it is about.
- Limits: 16 parts inside each other, 20,000 layers in a piece (`E209`). A part that uses itself is `E306`. A mistake inside a part or a loop is reported once, on its own line, however many copies there are.

## 3. Time

- **`stagger D [from start|end|center|edges|random]`** on `repeat`, `each`, a layout, or text units: each copy starts later than the one before by `D`. **`spread D`** says how much later the last one starts instead. Copies are delayed by moving their start, and `$d` holds the delay, so an exit can use it too: `opacity 100% -> 0% over 6f at (end - 20f + $d)`.
- **`<` and `>`** in `at`: the start and the end of the statement before this one in the same block, of the same kind (an animation after an animation, an element after an element). `at <+4f`, `at >-2f`. `>` after an element that lasts to the end of its block is an error that says so.
- **`until TIME`** in place of `for D`. A scene's element may live past its scene with it: `until next.end`.
- **`hold D`** as a step of a chain: `scale 0% -> 100% ease pop over 8f -> hold 20f -> 0% ease depart over 6f`.
- **`every D`** starts a chain again each `D` until the block ends, **`loop`** as soon as it is over; `times N` limits both. `at` stays last.
- **Easings of your own:** `ease spring(0.36)` (its damping, from 0.05 to 1: R5's card is 0.36, and 1 has no overshoot), `ease bezier(0.2, 0.8, 0.2, 1)`, `ease steps(4)`.
- **`smooth`** after the last value makes one curved move through all of them instead of stopping at each: `pos 10% 80% -> 40% 20% -> 90% 60% smooth ease soft over 40f`. The curve is a centripetal Catmull-Rom spline, travelled by arc length, with one easing for the whole. It works for `look` too, which gives a curved camera path.
- **`step 12fps`** on an element or a group: its time moves in steps, and it has no motion blur.
- **`wiggle PROP AMOUNT… every D [seed N]`** adds seeded noise that changes about once per `D`; **`sway PROP AMOUNT… every D`** adds a sine. Both are added to whatever the property does, so a thing at rest can keep drifting: `sway rotate 1.5deg every 4s`.

## 4. Text

### Drawn from outlines

The compiler shapes text with fontkit, so it knows every letter's place and every text's box. Overlapping outlines inside a letter are merged with Clipper, so a hollow letter is clean in every font. The engine gets outlines and no longer needs a font for text. This also gives:

- `font "assets/MyFace.ttf"`: a font of the owner's own, in TTF, OTF or WOFF2.
- `wrap W` (break into lines no wider than `W`, as even as possible), `fit W` (the size at which the longest line is `W` wide), `leading 120%`, `figures tabular`.
- Any paint as a text's `color`, and `trim`, `taper` and `wobble` on its outline.
- `*…*` in the string with an `em:` block, for one word in another face. The block can hold moves as well, so a single word can have an entrance of its own (`em:` with `in cover signal`):

```
text "We *need* attention":
  font "Inter"
  size 84px
  em:
    font "Instrument Serif"
    size 96px
    color signal
```

A character the font does not have is `W406`, naming the character. A text's place does not move by more than half a pixel against Milestone 1.

### Letters, words and lines

`each letter`, `each word` or `each line` inside a text gives every unit its own motion. Values are measured from the unit's place in the text, so the word is always right at rest. `$i`, `$n`, `$t`, `$d` and `rand` work, and `pos scale rotate tilt opacity color blur` can be set.

```
text "Halo One":  #title
  size 160px
  each letter stagger 1f:
    pos rand(-420px, 420px) rand(-160px, 300px) -> 0px 0px ease arrive over 8f
    opacity 0% -> 100% over 5f
```

Spaces are not units. A ligature is one unit. `each letter` followed by `in` is a loop with a name, as in section 2. `title.2` names the second word, or the second unit when the text has units, and can be used in `at` and `look`.

A text has one kind of unit; its own lines (`scale`, `opacity`) move the whole. What `em:` writes takes the place of the text's line of the same name for the marked units: with `in fade by word` on the text and `in cover signal` in `em:`, the marked word is covered when its turn comes. In a text without units each marked run is one, and the rest stands still.

### Ready-made moves

`in NAME [D] [by letter|word|line] [stagger …] [ease NAME] [at T]`, and the same with `out`, which ends at the element's end unless it has an `at`. What the table writes behind a name (a colour, an angle) stands before the duration: `in cover signal 16f by word`. They work on every element, groups included, and `by` on text.

| Name | What it does | Default |
|---|---|---|
| `fade` | opacity | 6f |
| `rise`, `drop` | 40% of the unit's height, with a fade | 10f, `arrive` |
| `left`, `right` | the same from the side | 10f, `arrive` |
| `pop` | from 0% with an overshoot | 10f, `pop` |
| `grow` | from 0% | 12f, `arrive` |
| `focus` | from a blur of 24 px, with a fade | 10f |
| `flip` | from 90 degrees about the vertical axis | 10f, `arrive` |
| `scatter` | each unit from its own direction, a third of the text's width away | 8f, `arrive` |
| `cover COLOR` | a block grows over the unit and slides off it | 10f, `pro` |
| `uncover COLOR` | the block is there from the start and narrows to its far side, down to the width of a cursor | 8f, `pro` |
| `wipe [ANGLE]` | an edge uncovers it | 8f, `pro` |
| `draw` | its outline draws itself (`out draw` eats it from the start) | 12f, `soft` |

A preset adds to the element's own place, turn and size, and never replaces them. The rules that go for all of them:

- Before its `in` an element is not seen, and after its `out` neither, also when they have an `at`.
- `out` is the `in` played backwards, except that `rise`, `drop`, `flip` and `wipe` go on in their direction. `left` and `right` name the side it comes from, and the one it leaves to.
- The fade that comes with a move takes the first 60% of an `in` and the last 60% of an `out`.
- When both together are longer than the element, both are shortened in proportion, and `W409` says so.
- The sliver that `uncover` ends with stands for 0.2 s and is gone.
- `draw` on something with a fill draws an outline in the fill's colour, and the fill comes in over the last 40%. Every letter of a text, and every line of a `burst`, is drawn at the same time as the others.

- **`type D [cursor bar|block|none]`**: one letter every `D`; `type over D` for all of it. The cursor stands after the last letter and blinks once every 0.5 s when it is done.
- **`decode D [stagger …]`**: random letters of the same kind (capitals for capitals, digits for digits) that change every 2 frames until each lands.
- **`count A -> B [ease NAME] [over D]`**: a number where the string has `{}`: `text "{}%"`. It keeps the decimals `B` is written with and uses figures of equal width; `{,}` puts commas between the thousands, and `{:}` shows seconds as a clock does, `10:00` for 600.

## 5. Layout

**A layout gives each child a slot; a child's `pos` is an offset from its slot.** Moves therefore never push neighbours. A layout is a group, and its middle is its `pos`.

- `row [gap G] [align start|center|end|baseline]:` and `stack …:` (downwards). Slots are as large as the child is at its largest, without its own `scale`. With `align baseline` the texts in a row stand on one line.
- `grid COLS [gap GX [GY]] [cell W H]:` fills row by row.
- `ring R [start A] [arc A] [face up|out|camera]:` spaces its children evenly. Two properties of its own can move: `radius` and `turn`. `turn` carries the children around and leaves them upright (`face up`, the default). `face camera` keeps flat pictures facing the camera in a ring that lies in depth. The first child stands at the top, and an arc is centred there, unless `start` says otherwise.
- **`panel W H [radius R]:`** is a group with a box. It clips its children (`clip off` lets them out), takes `fill`, `stroke`, `shadow`, and an animated `size` and `radius`. Inside it a percent is a share of the panel's own box at that time: `size 100% 100%` fills it and goes on filling it while it grows. **`panel hug PX [PY] [radius R]:`** takes the size of what is in it plus a margin, which is how a button, a label or a selection frame is made.
- **`pin POINT [DX [DY]]`** in place of `pos` and `anchor` puts the element's own corner, or the middle of its side, on that of the frame, and inside a `panel` on the panel's. Distances are measured inwards from the edges the point touches: `pin bottom left 48px 128px` is 48 px from the left and 128 px from the bottom, one distance counts for both, and `pin top 32px` is 32 px from the top, in the middle. The distances can move, the point cannot. A `pos` next to a `pin` is an offset from there, so a pinned thing can slide in. Pinned children follow a panel that grows, take no slot in a layout, and are not counted by `hug`. A share of a panel (a percent, a pin) is one of the nearest panel around, through any groups and copies in between. The points are `center`, `top`, `bottom`, `left`, `right` and the four corners.
- **`rect around NAME [PX [PY]]`**, and the same with `ellipse`: a shape as large as the box of an element, or of a word (`title.2`), plus a margin. `line under NAME [GAP]` runs below the letters. It stands in the plane of what it belongs to and goes where that goes. With `wobble` and `in draw` it is a mark made by hand; written before the text and filled, it is a marker behind it. The box that a layout, a `pin` and a `hug` go by is that of the lines, as in CSS; `around` goes round the letters themselves, and `under` runs `GAP` below the baseline.

## 6. Colour that changes

`fill`, `color`, `stroke` (colour and width), `shadow` and every number of a gradient or a pattern can be animated. Both ends of a gradient's move need the same kind and the same number of stops.

**A palette can change as a whole.** Inside a scene, `palette NAME COLOR, … [ease NAME] [over D] [at T]` gives the names another meaning from that moment to the end of the scene. Everything painted with the name follows, gradients, strokes, effects and the background included, and so does every colour made from it.

```
scene colours for 3s:
  palette tint moss over 6f at 0.5s
  palette tint plum over 6f at 1s
```

**A row of palettes** is a block with one palette to a line. It goes from line to line, one every `D`, and starts again after the last until the scene ends, or `times N`. A name that a line leaves out keeps the colour it has. This is R4's look: one drawing, recoloured on the beat.

```
  palette every 0.5b:
    back cyan, figure ink, edge white
    back rose
    back lime, figure white, edge ink
```

With `over D` each change takes that long, and `ease` and `at` work as they do for one: `palette over 14f every 32f times 1 at 2s:`.

## 7. One picture

Some things can only be done to a finished picture: clipping, a mask, an effect, a blend of the whole. A `panel`, and any group with `flat on`, an effect or a `mask`, is drawn as one picture in its own plane and then placed in the scene. Inside it, depth is seen through a camera that stands straight in front of it with the piece's lens, so a product still turns in space inside its card. Other groups work as before and keep their children in the scene's own space.

An effect acts on what is seen. A group that has one, and is neither a `panel` nor `flat on`, keeps its turn in space inside its picture, which faces the camera: so a product may turn and have a mirror image at once. With `flat on` the effect lies on the group's own plane and tilts with it.

- `mask NAME [invert]`: only what the named element covers. The named element is not drawn itself.
- `blend` and `opacity` of such a group act on the whole picture.

### Effects

Written as properties on an element, a group or a scene, applied in the order they are written, every number animatable. Lengths are the layer's own pixels. A line with one value and an `at` begins to act at that time.

| Property | What it does |
|---|---|
| `blur R` | soft focus, up to 200 px. It comes after the other effects of the same thing. Of a scene it goes to the edges of the frame, and can stand at the top level too |
| `glow R [STRENGTH] [COLOR]` | light around bright parts, three radii, added to what is behind them. Where that is more light than a screen can show, it keeps its hue: on light paper a glow is a tint |
| `shadow COLOR BLUR X Y` | now of the whole picture for a panel or a group |
| `reflect GAP [OPACITY] [LENGTH]` | a mirror image below, fading out |
| `gradientmap C1, C2, …` | brightness to colour: the heat-map look |
| `duotone A B` · `threshold AT [A B]` · `posterize N` · `invert P` · `tint COLOR P` | treatments |
| `halftone PITCH [ANGLE]` | black dots on white whose size is the darkness, one tone per dot; a `duotone` after it colours them |
| `pixelate SIZE` | coarse pixels |
| `scramble ROWS SHIFT [every D] [seed N]` | uneven rows, each shifted sideways, drawn again every `D` (2 frames) |
| `rgbsplit X [Y]` · `zoomblur P` · `displace AMOUNT SIZE [every D]` | displacements; `displace` with `every` is a boil |
| `grit P` | the soft parts of the edge turn to grain |
| `echo N every D [fade P]` | earlier copies of itself behind it, evenly fainter; the last one has lost `P` (80%) |

Milestone 1's `blur on` and `blur off`, the switch for motion blur, become `motionblur on` and `off`. The old spelling still compiles, and `vs fmt` rewrites it.

### Patterns are paints

Usable wherever a colour is: a fill, a text, a background. Their numbers have names and can move.

`rings(A, B, gap=60px, width=50%, phase=0)` · `burst(A, B, rays=24, turn=0deg)` · `dots(A, B, gap=40px, size=50%, angle=0deg, fade=0%)` · `stripes(A, B, gap=40px, width=50%, angle=45deg, phase=0)` · `grid(A, B, gap=60px, width=2px)` · `checker(A, B, size=60px)` · `paper(A, amount=40%)` · `noise(A, B, size=80px, phase=0)`

`A` is the ground and `B` the marks. A pattern is laid out from the middle of the box; `rings` and `burst` also take `x` and `y` for a centre elsewhere. `fade` makes the dots shrink from the bottom to the top. A growing `phase` moves rings outward and stripes along; it changes `noise` in place, and at a whole number the noise is back where it was, so it can run in a loop. Patterns are drawn by the GPU at the size of the screen, so they are sharp at every zoom and cost nothing to animate.

## 8. Lines

- `cap round|butt|square`, `join round|miter`.
- `taper START END`: the share of its length over which a line grows from nothing at each end. It counts along the part that is seen, so the ends of a stroke that runs stay thin.
- `wobble AMOUNT [SIZE] [every D]`: the outline bends like a drawn one; with `every 6f` it is drawn again ten times a second at 60 fps. It bends the outline, not the picture, so the line stays sharp.
- `trim` chains already let a tail follow a head: `trim 0% 0% -> 0% 100% over 4f -> 100% 100% over 4f`.
- `burst COUNT INNER OUTER` as an element: that many lines from a centre.
- `svg NAME = "logo.svg"` and the element `svg NAME [WIDTH]`: the drawing as shapes, with `each path [stagger …]:` for its parts.
- `anchor origin` on a `path`: it is held by the `0 0` of its numbers and not by the middle of what they enclose. So the paths of one drawing, written in one set of numbers, fit together in a group without being placed, and a limb turns about its joint.
- `pixels SIZE:` with lines of `row "..##.."`: `.` and a space are empty, `#` is the element's `fill`, and `key a signal, b ink` gives letters a colour.

## 9. Space and scenes

- **`dof R [focus NAME]`** (camera): what is infinitely far is blurred by `R`, what is at the focus is sharp, and what is in front blurs as well. Without `focus` it is the point the camera looks at. A layer that runs into the depth is blurred by the depth of each of its points.
- **A place by name.** Where `pos` and `look` take numbers they also take the name of an element, or of a word: `look title.1 -> title.2`, `pos card.1 -> card.3 ease pro over 16f`. It is where the middle of that element is, and it goes along: on the way between two places it is the mix of where both are at that moment, and while it holds it stays on the thing, also when that moves. `+X Y` offsets it. The middle of a word is the middle of its line, so a camera that follows a line of text does not bob. A place has to be in the same scene, or outside of all (`E309`).
- **`fixed on`**: the layer ignores the camera, for a frame or a watermark.
- **`zindex N`**: drawn after everything with a lower number, whatever its depth. The default is 0.
- **`transition NAME [D] …`** in a scene's header: the scene starts `D` before the last one ends, and both are drawn. As with `in`, what a name needs stands before the duration, and what it can have as well comes after with a word of its own: `transition glow sun 6f`, `transition scramble 32f rows 8 bars sun, ink`.

  | Name | What it does | Default |
  |---|---|---|
  | `fade` | one over the other | 12f |
  | `blur [R]` | the old scene goes out of focus, the new one comes into it | 40px, 16f |
  | `wipe [ANGLE]` | an edge uncovers the new scene | 0deg, 12f, `pro` |
  | `zoom` | through the old scene into the new one | 16f, `pro` |
  | `glow COLOR` | a light in that colour grows from the middle and swallows the frame | 6f |
  | `scramble` | one strip runs to the left, or as an angle in front of `D` says to the right, down or up, the old picture, bars of colour, the new picture, drawn again every 50 ms and cut into uneven rows that are each at another place on the way; `rows N` says how many, `bars C1, C2, …` the colours | 36f, 8 rows |
  | `blocks C1, C2, …` | only the bars, in steps, which hide the change | 14f |
- Each scene has its own camera, finish and palette, so two scenes on screen keep theirs.
- What stands outside the scenes and is drawn over everything in them (`fixed on`, or a higher `zindex`) takes no part in a transition, so a frame around the picture stays still. A transition needs a scene before it, and the time in both (`E310`).

## 10. Checks in the script

`expect text readable` (each text stays 0.25 s a word and at least 0.6 s; a typed or word-by-word line is counted from its last word), `expect palette <= 5`, `expect fonts <= 2`, `expect contrast >= 4.5`, `expect margin >= 4%`, `expect still <= 1s` (no longer stretch in which nothing moves). A broken expectation is a warning (`W501` to `W506`) with the time, the element and the number measured. `vs check` runs them without a browser.

## 11. Tools

- `vs render FILE [--from T] [--to T] [--draft]`: a range, or a half-size draft. `vs frame FILE @T`: one picture.
- An MCP server in the plugin, `videoscript`, over the same `Session`: `vs_check`, `vs_explain`, `vs_board`, `vs_sheet`, `vs_render`, `vs_editor`, and **`vs_apply`**, which takes edits (`replace`, `insert_after` or `delete` for a statement ID or a line, with the text expected there), checks the result, writes the file only when it compiles, and answers with what changed and a sheet of at most 12 small pictures from the seconds that changed. Answers are short by default (`detail: "full"` for more), and no answer carries more than one picture. An edit whose expected text is not there changes nothing, so a file that somebody else has changed meanwhile is never overwritten.

## 12. What the language and the engine share

### The timeline, version 3

```ts
type Color = RGBA | { name: string; alpha: number }           // a palette colour by name, so the palette can change
  | { mix: [Color, Color]; t: number; alpha: number };        // made from others, and changing with them
interface Track { keys: Key[]; curve?: { at: number[]; v: number[] }; moves?: Move[] }
interface Move { kind: "wiggle" | "sway"; amount: number; period: number; from: number; seed: number }
interface ColorTrack { keys: { f: number; c: Color; ease?: EaseSpec }[] }
type Paint =
  | { kind: "solid"; color: Color }
  | { kind: "linear" | "radial"; stops: { at: number; color: Color }[]; values: Record<string, number> }
  | { kind: PatternKind; colors: Color[]; values: Record<string, number> };
type ShapeSpec = /* as before */ | { kind: "glyphs"; size: number; w: number; h: number; glyphs: { g: string; x: number; y: number }[] };
interface Effect { kind: EffectKind; values: number[]; tracks: Record<number, Track>; colors: Color[]; every: number; seed: number; from: number }  // it acts from this frame on
interface Stroke { color: Color; width: number; dash: [number, number] | null; cap: "butt" | "round" | "square"; join: "miter" | "round"; taper: [number, number] | null; wobble: { amount: number; size: number; every: number; seed: number } | null }

interface Timeline { version: 3; /* as before, and */ glyphs: Record<string, string> }
interface SceneInfo { /* as before, and */ camera: Tracks; finish: Tracks; colors: Record<string, ColorTrack>; effects: Effect[]; transition: Transition | null }
interface Layer {
  /* as before, without `text`; and */
  of: string | null;                 // the element this layer is a piece of: a letter of a text, a block of a preset
  words: string | null;              // what it says, for captions and checks
  colors: Record<string, ColorTrack>;    // "fill", "stroke", "shadow", "fill.0", "effect.1.0"
  slot: Slot | null;                 // where a layout put it
  clip: boolean; flat: boolean; mask: { layer: string; invert: boolean } | null;
  effects: Effect[];
  step: number | null; fixed: boolean; z: number;
  paintBox: Box | null;              // what a paint is laid over, when that is not the layer's own box: a letter of a text in a gradient
  wipe: { in: number; out: number } | null;   // the directions of the edges that uncover it and take it away
  film: { f: number; shape: ShapeSpec; words: string; x: number; y: number }[] | null;   // what it shows from which frame on, and where: a number that counts, a letter not found yet
  echo: { count: number; every: number; fade: number } | null;
}
```

- `Timeline.glyphs` maps a key to an outline as path data, 1000 units to the em, y down, origin on the baseline. The key contains a hash of the outline, so a frame that names the key says exactly what is drawn, and the table itself stays out of a segment's key.
- Offsets from presets and units are tracks of their own (`dx dy dz dRotate dTiltX dTiltY dBlur dScale dOpacity`), added to (or multiplied with) the layer's own. `wipeIn` and `wipeOut` are how far the edge of a `wipe` has come. A ring's slot is an angle, resolved from its parent's `radius` and `turn` tracks at each time.
- A track `curve` maps the keys' value, from 0 to 1, onto a spline through `v` at the places `at`.
- A share of the parent panel's box is a track of its own (`posXShare posYShare wShare hShare`), added to the pixels. `pin` compiles to a share of a half, an offset and an anchor.
- A place by name is worked out by the compiler, in the space of the element that uses it, at the time of the key.

### The frame recipe

```ts
interface Picture { width: number; height: number; layers: DrawLayer[]; camera: { viewProj: Mat4; open: Mat4; close: Mat4 }; clip: ShapeSpec | null; effects: EffectDraw[] }
interface FrameRecipe { frame: number; width: number; height: number; glyphs: Record<string, string>; picture: Picture; finish: FinishDraw; next: { picture: Picture; finish: FinishDraw } | null; transition: TransitionDraw | null; over: Picture | null }
interface TransitionDraw { kind: Transition["kind"]; progress: number; values: number[]; colors: RGBA[]; seed: number }
interface DrawLayer { /* as before, and */ picture: Picture | null; mask: { layer: DrawLayer; invert: boolean } | null; effects: EffectDraw[]; blur: number; defocus: Defocus | null }
interface EffectDraw { kind: EffectKind; values: number[]; colors: RGBA[]; seed: number }
```

A picture inside a picture has the same type as the frame, so the engine draws both with the same code: draw the layers, clip, apply the effects. All colours in a recipe are resolved. `over` holds what a transition leaves alone. `progress` is that of the middle of the frame, `(f - start + 0.5) / length`.

### How the engine draws it

- **Pictures** are drawn into targets from a pool, at the scale they appear on screen in the existing steps, with an alpha channel. A picture whose recipe and scale are the same as in the frame before is reused.
- **Blur and defocus of one layer** happen where the layer is drawn: taps on a disc over the mipmaps, 16 up to 12 px, 32 up to 60 px, 48 above. Measured on the Iris Xe for a whole 1080x1920 frame: 2.7, 3.9 and 5.7 ms.
- **Shadow and glow** come from a blur pyramid of the picture's alpha or light, on the GPU, cached with the picture.
- **Effects** are single passes over a premultiplied texture. Patterns are a paint program that fills a layer's box, masked by the layer's shape.
- **Budget:** a frame with three pictures inside pictures, a defocused background and 12-tap motion blur draws in under 16 ms at final quality on the owner's laptop, so the preview holds 60 fps and the export stays above 40.

## What moves to a later milestone

- **Rhythm patterns (`on "x ~ x"`) and selectors:** Milestone 4, with the music analysis that gives them something to select. `every`, `each` and marks cover Milestone 2.
- **Packs:** Milestone 6, with the styles. `include` and `def` are what a pack will be made of.
- **Text on a path, morphing one shape into another, animated font weight, boolean shapes:** not needed by a reference; noted for Milestone 6.
- **Cast shadows onto another plane, extruded text, true depth sorting of crossing planes:** they belong to the 3D milestone after Beta 1. `zindex` and the plane rule cover the references.

## Calls Claude made (for the owner to check)

- **Arithmetic only in brackets.** It keeps `pos 10px -5px` a pair of values and makes a script readable without knowing operator rules.
- **One `def` for parts and styles**, told apart by what is in it.
- **Presets add to an element's own values** instead of replacing them, so any element can be given an entrance without rewriting its place.
- **Fontkit (MIT) and Clipper (Boost licence)** join the project. Both run at compile time only and are not part of what the browser loads.
- **Colours mix in OKLab from now on**, so the middle of a colour change looks a little different from Milestone 1.
- **Effects act on what is seen, not on a flattened sheet**, unless `flat on` says so. Otherwise a product that turns could not have a mirror image: it would be a cut-out that vanishes edge on.
- **A place by name goes along with the thing.** A ball that lands on a card of a turning ring stays on the card.
- **Small additions while planning Part 2:** `align baseline`, `{,}` in a counted number, a centre for `rings` and `burst`, and a `phase` for `noise`. A `wipe` goes on in its direction when it leaves.
