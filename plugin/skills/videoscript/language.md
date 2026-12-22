# The Videoscript language

Every statement, property, default, unit and easing. How to run the commands is in [SKILL.md](SKILL.md).

## The file

- One statement to a line. Blocks are indented by two spaces; a tab is an error. A line ends in a colon exactly when something is indented under it.
- `# text` is a comment, on its own line or after a statement. `#name` at the end of a line, with no space, names that statement.
- `vs fmt --write` puts any accepted spelling into the canonical one, so write freely and format after.

```vs
project "coffee" 1080x1920 @60
palette ink #16181d, paper #eceae4, sun #ffb52e
tempo 120
music "assets/bed.mp3" gain -6db
image cup = "assets/cup.png"
let margin = 90px
mark hit at 2.5s
bg linear(paper, #d9d5ca, 90deg)

scene pour for 3s intent "the cup arrives":
  note "it slides in from the right and settles on the beat"
  image cup:  #cup
    size 700px 700px
    pos 540px 900px
  text "Slow down":
    size 7%
    color ink
    align left
    anchor 0% 50%
    pos margin 1400px
  flash sun 4f at hit
```

## Top level

| Statement | Meaning |
|---|---|
| `project "NAME" WxH @FPS` | Required, once. Common sizes: 1080x1920, 1920x1080, 1080x1080, 1080x1350. Each side is an even number. |
| `palette NAME COLOR, …` | Names for colours. A built-in colour's name (`white`, `red`, …) is taken. In a scene it gives them other colours (see [Colours that change](#colours-that-change)). |
| `tempo BPM [offset T]` | Makes beats and bars usable. A bar is four beats. |
| `music "PATH" [from T] [gain DB]` | One audio file, from the start of the piece. |
| `image NAME = "PATH"` | A picture, by its path from the script: PNG, JPEG, WebP, AVIF, GIF, BMP or ICO. One that moves is drawn as its first frame. One that is missing is drawn as a crossed box, so you can board before assets exist. SVG, video and paths on the network cannot be used. |
| `let NAME = VALUE` | A value to use by name. |
| `mark NAME at TIME` | A moment to use by name. |
| `seed N` | A whole number that every random number of the piece comes from; `1` without it. Another seed, another draw. |
| `def NAME(…):`, `include "PATH"` | A part to draw many times, and a file of them (see [Parts and copies](#parts-and-copies)). |
| `lens N` | The camera's lens in millimetres. 50 by default; 24 to 35 gives more depth, 85 less. |
| `bg PAINT` | The background. In a scene, it is that scene's. It ignores the camera, and can change: `bg paper -> ink over 1s`. |
| `scene NAME for D [origin X Y Z] [intent "…"]:` | A scene. `origin` puts its elements elsewhere in the world, and the camera with them, unless a `look` at the top level moves (see [Camera](#camera)). |
| `note "…"` | In a scene: what moves, in words. It is printed on the storyboard. |
| `expect …` | What the piece, or in a scene that scene, has to keep to (see [Expectations](#expectations)). |

Camera and finish properties, `flash` and elements can stand at the top level too, for the whole piece.

## Values

| Kind | Written |
|---|---|
| Length | `40px`, or a percent of the frame: X of its width, Y of its height. For `pos` and `size` inside a panel, of the panel |
| Percent | `80%`, or the ratio `0.8` |
| Angle | `15deg`, clockwise |
| Time | `12f`, `1.5s`, `250ms`, `2b`, `0.5b`, `1bar`; a place in the music, `@5:3` or `@5:3.2` (bar, beat, sixteenth) |
| Colour | `#rgb`, `#rrggbb`, `#rrggbbaa`, a palette name, or `white black red green blue yellow cyan magenta` |
| Paint | a colour, `none`, `linear(C1 [PLACE], C2 [PLACE], …, ANGLE)` or `radial(C1 [PLACE], C2 [PLACE], …, x=50%, y=50%, r=50%)` |
| Text | `"…"`, with `\n` for a new line, `\"` and `\\` |

### Calculations

Wherever a value goes, a calculation in brackets or a function can go: `rotate (3 * 30deg)`, `pos (50% + 120px) max(lift, 200px)`, `at (hit + 1b - 2f)`. Operators work inside brackets only, so `pos 10px -5px` is two values and `pos (10px -5px) 0px` is one sum and a zero.

- `+ - * /`, and `< > <= >= == !=` for `if`. `*` and `/` take one plain number: `(gap * 2)`, not `(gap * 2px)`. `+` and `-` take any units that could stand in the same place: `50% - 40px`, `1b + 2f`. `+` also joins text: `text ("No. " + pad(3, 2))`.
- A mark or a scene's edge can be in a calculation where a time stands, and time added to it. A `let` cannot hold one; use `mark late at hit+1b`.

| Function | Comes to |
|---|---|
| `min(A, B, …)`, `max(A, B, …)`, `clamp(X, LOW, HIGH)` | one of them; all in one unit |
| `abs(X)`, `round(X)`, `floor(X)`, `ceil(X)`, `mod(X, BY)` | in the unit of X |
| `sin(DEGREES)`, `cos(DEGREES)` | a plain number from -1 to 1 |
| `if(QUESTION, YES, NO)` | `if(size > 40px, 2, 1)`: only what is taken is worked out |
| `pick(N, A, B, …)` | the one with number N, counted from 0; past the last it starts again |
| `mix(A, B, T)` | T of the way from A to B: two numbers, or two colours |
| `alpha(COLOR, PERCENT)` | the colour, that much of it: `alpha(ink, 20%)` |
| `rand(A, B)` | a number between the two, always the same one for the same place in the script. `rand(A, B, SEED)`: the same one wherever that seed is given |
| `pad(N, DIGITS)` | N as text with leading zeros |

```vs-scene
rect (2 * 180) max(40, 24):
  fill mix(ink, sun, 30%)
  pos (50% - 90px) (100% / 3)
  rotate rand(-6deg, 6deg)
  opacity 0% -> 100% over (2 * 5f) at (hit - 0.5b)
```

### Gradients

- `linear` runs left to right at `0deg` and top to bottom at `90deg`. The middle of a `radial` is at `x y` of the box, and it reaches `r` of the box's width to the sides and of its height up and down.
- A colour can say where it is: `linear(white 0%, white 35%, sun 100%, 90deg)` stays white for the first third. Colours without a place are spread evenly between those that have one.
- To fade to nothing, end on the same colour with none of it left: `radial(sun, alpha(sun, 0%))`.

## Times

`at` takes a time, a mark, `SCENE.start`, `SCENE.end`, `scene.start`, `scene.end` or, inside an element, `end`; each with `+DUR` or `-DUR` if you like.

- A bare time counts from the start of the block it is written in. For an element's `at`, that is its scene or its group; for a property, it is the element itself.
- Marks, scene edges and `@bar:beat` count from the start of the piece, wherever they are written.
- `at` is the last thing in a statement and moves all of it: `A -> B over 20f -> C over 10f at 1s` leaves A at one second and reaches C half a second later. A step that has to wait is a statement of its own.
- An element without `for` lasts to the end of its scene, or of the piece when it stands outside the scenes.
- `until T` in place of `for D` says when it is gone, counted like `at`: `rect 9 9 at 1s until hit`. What stands directly in a scene can stay past its end, up to that of the piece: `until pour.end+5f`, `until next.start+5f`, where `next` is the scene after this one.
- `<` is the start of the statement before and `>` its end: `at <+3f`, `at >`, `at >-6f`. An element counts from the element before it in its scene or group, an animation from the one before it in its element, a flash from the flash before. A loop is one statement: its copies count from what is before the loop, and what follows from the last of them to end.
- What starts when its block is over is an error (`E302`): a property after its element, a camera move or a flash after its scene, music from past the end of its file.
- A beat may fall between two frames. What appears, goes or jumps then (an element, a scene, a flash, a still value with `at`) does so on the nearest frame, the same one for all of them; what moves keeps the exact time.
- An animation that starts late holds its first value from the start of its block. A still value written with `at` does not: before it, the property has the value of the statement before, or the value it has without any.

### Moves

`VALUE -> VALUE [ease NAME] [over D] -> … [at T]`: a property goes from value to value. The last step without `over` takes the time that is left.

| Written | What it does |
|---|---|
| `A -> B over 9f -> hold 20f -> C over 9f` | `hold D` is a step in which nothing changes |
| `A -> B -> C smooth ease pro over 2s` | One curved move through all the values, at an even speed, with one easing and one `over` after `smooth` |
| `A -> B over 9f every 1b [times N]` | Starts again every beat, N times or until its element or scene ends. The last step may leave out `over`: it then lasts until the next start |
| `A -> B over 9f -> A over 9f loop [times N]` | The same, starting again as soon as it is over |
| `wiggle PROPERTY AMOUNT every D [seed N]` | Adds a random drift of at most that much to whatever the property does, one turn in about D. Two with the same `seed` drift alike |
| `sway PROPERTY AMOUNT every D` | Adds an even swing, out and back both ways, in D |
| `step 12fps` | Shows an element, or a group with all in it, in that many pictures a second |

- The words come in this order, and `at` last. A run that ends on another value than it starts with jumps back; a whole turn (`0deg -> 360deg`) goes on without a seam.
- `wiggle` and `sway` take an amount for each value of the property (`wiggle pos 16px 8px every 2s`), several of them add up, and they work on the camera too: `sway look 14px 10px every 3s`.

```vs-scene
rect 200 200:  #tile
  scale 0% -> 100% ease spring(0.5) over 30f -> hold 1s -> 0% ease depart over 12f
  rotate 0deg -> 90deg over 10f every 1b times 3 at >-1s
  pos 20% 50% -> 50% 40% -> 80% 50% smooth ease pro over 1.5s
  sway tilt 0deg 6deg every 2s
rect 40 40 at <+6f until end-10f:
  step 12fps
  wiggle pos 12px 12px every 1s
```

### Colours that change

`fill`, `stroke`, `shadow`, a text's `color` and `bg` move like everything else: `fill sun -> ink over 12f`. Two colours are mixed by even steps for the eye, in moves and in `mix`.

- A gradient goes to one of the same kind with as many colours, and its places, its angle and its `x y r` go along. Write a plain colour as `linear(ink, ink)` to turn it into a gradient (`E215`).
- `none` cannot change. For a stroke that is not there yet write a width of `0px`, for a fill `alpha(sun, 0%)`.

A `palette` directly in a scene gives names of the palette other colours, for that scene only. Everything with that name in it changes together: shapes, texts, gradients, `mix(tint, ink, 35%)`, and what the palette itself makes from it.

| Written | What it does |
|---|---|
| `palette sun #ff5b2e [at T]` | Changes at once, from the start of the scene or at T |
| `palette sun #ff5b2e, ink white [ease NAME] over 1b [at T]` | Goes there in one beat |
| `palette [ease NAME] [over D] every 0.5b [times N] [at T]:` | A row of palettes, one to a line under it. Every half beat the next one comes, and after the last the first again, N times or until the scene ends. A name that a line leaves out stays as it is |

The colours on the right are those of the palette at the top, so `palette ink paper, paper ink` swaps the two. `<` and `>` count from the palette before.

```vs-scene
palette every 0.5b times 2:
  sun #ff5b2e, paper white
  sun #4aa3ff
palette sun ink ease soft over 1b at >  #calm
rect 300 300:
  fill radial(white, sun 40%, mix(sun, ink, 40%), x=35%, y=30%, r=80%)
  stroke sun 0px -> sun 12px over 10f
```

## Elements

| Header | Its box |
|---|---|
| `rect W H [radius R]` | W by H |
| `ellipse W H` | W by H |
| `poly SIDES R` | a square of twice R, first corner at the top |
| `star POINTS R INNER` | the same |
| `line X1 Y1 X2 Y2` | from point to point; stroke it, since it has no inside. Without a `pos` it lies where its points say, counted from the frame's top left or, in a group, from the group |
| `path "M …"` | the bounds of the path. Only its shape counts: `pos` says where it is. SVG path data, every command; what cannot be read is an error at its place |
| `text "…"` | the longest line by 1.2 times the size a line (`leading`) |
| `image NAME` | the picture's own size |
| `group` | none: it carries its children |
| `panel W H [radius R]` | W by H: a group with a box, for a card, a window or a screen |

Sizes in a header are plain numbers, in pixels. A group's children move, scale, turn and fade with it, and can be groups themselves.

**In a panel.** What is in a panel is cut to its box, round corners and all, and is placed from the middle of it. A percent in a `pos` or a `size` in there is of the panel, through any groups between: `size 100% 100%` fills it, `size (100% - 80px) 40%` leaves 40 px on each side, `pos -50% -50%` is its top left corner. When its `size` moves, what is in it keeps its own, unless it was given in percent. A panel is one flat picture: it tilts like a sheet and fades as a whole. It has no fill until you give it one.

```vs-scene
panel 640 860 radius 48:  #card
  fill #202326
  size 640px 860px -> 960px 1240px over 40f
  image pic:
    size 100% 60%
    pos 0% -20%
  text "Slow down":
    pos 0% 30%
```

**Masks.** `mask NAME` shows an element only where another one is, and `mask NAME invert` only where it is not. The other one is named by its `#name`, stands in the same panel or in none as well, and is not drawn itself. It can be anything, a group too, and moves like anything else. Where it is half see-through, half shows. In a part or a loop, `NAME` is the element of the same copy, or else one outside of it.

```vs-scene
rect 900 500:
  fill linear(sun, ink, 30deg)
  mask word
text "COFFEE":  #word
  size 200px
```

**Text on a line.** The capitals of a single line stand in the middle of its box, and the letters stand at 80% of the box's height in Inter and JetBrains Mono, 85.3% in Anton and 78.3% in Instrument Serif. So `anchor 0% 80%` puts the start of the line the letters stand on at `pos`, which lines up words of different sizes.

**Some words in another look.** A text with an `em:` block has the words between stars drawn the way the block says. It takes `font`, `size`, `weight`, `color`, `stroke`, `tracking` and `figures`, and `pos`, `scale`, `rotate`, `tilt`, `opacity` and `blur`, which add to where the words stand; the rest is about the whole text. Its `color` and its `stroke` can change, and until they do the words look as the text does at its beginning. The words stand on one line and move as one. Without an `em:` a star is a star. A style can bring an `em:` with it.

```vs-scene
text "Brewed *slowly*,\nby hand.":
  size 7%
  em:
    font "Instrument Serif"
    color sun
```

**Letters, words and lines that move by themselves.** `each letter:`, `each word:` or `each line:` under a text says what each of them does. A text has one such block. For how they come and go there are [ready-made moves](#coming-and-going) too.

```vs-scene
text "FIELD TOYS":
  size 200px
  each letter stagger 2f:
    pos rand(-90px, 90px) 120px -> 0px 0px ease arrive over 10f
    opacity 0% -> 100% over 5f
    color mix(sun, sea, $t)
```

- It takes `pos`, `scale`, `rotate`, `tilt`, `opacity`, `color` and `blur`, with `wiggle` and `sway` of them. A `pos` is from where the letter stands in the text, and it turns and grows about its own middle. All else is about the whole text and stands under the text.
- `$i`, `$n`, `$t` and `$d` count the letters here, whatever loops are around; a space is none. To use the number of a loop as well, name the loop: `repeat 3 as row:`. `rand` draws anew for each letter.
- `stagger` and `spread` are those of a loop. A letter is not there before its turn, and its times count from then. For a wave through a text that stands there, leave `stagger` out and put the delay on the line: `pos 0px 0px -> 0px -30px over 8f at (1s + $i * 2f) -> 0px 0px over 8f`.
- The place the text takes, its lines and its paint stay those of the whole text. With `#title` on the text, `title.2` is its second letter.
- Words marked for `em:` do what `each` says too, and where `em:` says something about the same property, that counts instead.

**A text that is typed, looked for or counted.** The text takes the place of its last words from the start, so nothing around it moves.

| Line | What it does |
|---|---|
| `type [D] [cursor bar\|block\|none] [at T]` | A letter every D (`2f` when left out), and a space takes as long. `type over 1s` takes that for all of them. The cursor stands behind the last letter, and blinks when it is done |
| `decode [D] [stagger D] [at T]` | Each letter shows others of its kind until it is found: the first after D (`24f`), each of the others `2f` later or as `stagger` says |
| `count A -> B [ease NAME] [over D]` | The number that stands in place of `{}` in the text, or of `{,}` with commas between its thousands. It has as many decimals as B is written with |

```vs-scene
text "{,} cups a day":
  size 90px
  count 0 -> 12500 over 48f
text "Slowly":
  pos 50% 60%
  type 3f cursor block at 0.5s
  out fade 6f
```

**What is drawn over what.** Layers in one plane are drawn in the order they are written, however the camera turns. In space, a layer that is behind another's plane is drawn before it, and one that stands on another's plane, with its `pos` in that plane, goes by the order they are written. A layer is never cut: where two go through each other, the one whose `pos` is farther away is drawn first, whole.

## Coming and going

`in NAME [WHAT] [D] [by letter|word|line] [stagger D] [ease NAME] [at T]` under an element says how it comes, and `out …` how it goes. An element has one of each. They work on every element, a group too, and add to what the element does itself: its place, its size and its opacity stay as they are written.

| Name | How it comes | Without `D` |
|---|---|---|
| `fade` | out of nothing | `6f` |
| `rise`, `drop` | from 40% of its height below, or above, with a fade | `10f` |
| `left`, `right` | the same from that side; `out left` leaves to it | `10f` |
| `pop` | from nothing, 10% past its size and back | `10f` |
| `grow` | from nothing to its size | `12f` |
| `focus` | out of a blur, with a fade | `10f` |
| `flip` | turning about its upright middle, like a card | `10f` |
| `scatter` | every letter from a side of its own, a third of the text's width away | `8f` |
| `cover COLOR` | under a block that grows over it from the left and leaves to the right | `10f` |
| `uncover COLOR` | out of a block that lies on it and narrows to a cursor at its right end | `8f` |
| `wipe [ANGLE]` | behind an edge that runs over it, to the right or at the angle | `8f` |
| `draw` | its outline draws itself, then its fill comes. Not for a group, a panel or an image | `12f` |

```vs-scene
text "Loop the *line*":  #title
  size 120px
  in scatter 8f by letter stagger 1f
  out rise by letter stagger 1f from end
  em:
    in cover sun 12f at 20f
rect 600 8:
  pos 50% 60%
  in wipe 10f at 0.5s
  out wipe 180deg
```

- The times without `D` are for 60 frames a second, and take as long at any other rate. An `in` begins with the element and an `out` ends with it, unless there is an `at`. Before its `in` and after its `out` an element is not seen.
- `by` takes a text apart, and `stagger` is that of a loop: `by letter stagger 2f from center`. A text has units of one kind, so `by`, `each`, `type` and `decode` have to agree. A line under `em:`, or under `each`, stands in for that of the text; one under `em:` without a `stagger` comes when it is the turn of its word.
- An `out` is the `in` backwards, but `rise`, `drop`, `flip` and `wipe` go on in their direction, and the easing is mirrored, so that what lands softly leaves softly too.
- When both have no room in the element they are made shorter alike (`W409`).
- For the line after it, `>` is the end of a move, unless it goes letter by letter or word by word (`E308`).

## Parts and copies

```vs
project "chips" 1080x1920 @60
palette ink #16181d, paper #eceae4, sun #ffb52e
bg paper

def chip(label, tint = sun):
  rect 300 110 radius 55:  #plate
    fill tint
  text label:
    size 48px
    use quiet

def quiet:
  color ink
  tracking 1px

scene list for 3s:
  use chip("New", tint=white) at 5f:  #new
    pos 540px 400px
  repeat 3 at ($i * 6f):  #row
    pos 540px (700px + $i * 160px)
    scale 0% -> 100% ease spring.stiff over 30f
    use chip("No. " + pad($i + 1, 2))
  each word, x in "in" 300px, "out" 780px:
    text word:
      pos x 1400px
      use quiet
```

| Statement | Meaning |
|---|---|
| `def NAME(VALUE, VALUE = DEFAULT, …):` | At the top level. With an element under it, it is a **part**; with properties only, a **style**. The brackets can be left out. Its lines see the names of the file and its own values |
| `use NAME(A, NAME=B, …) [at T] [for D][:]` | Of a part: a group with the part in it. Properties under it are the group's, and win over the part's own. Of a style, in an element: writes its lines there. The element's own lines win, then the style used last |
| `repeat N [as NAME] [stagger D] [at T] [for D]:` | N copies of its lines, each a group of its own that starts at `at`. `repeat 4x3:` makes 4 columns and 3 rows |
| `each NAME, … in ITEM, … [stagger D] [at T] [for D]:` | The same, one copy for each item. An item has one value for each name, with a space between: `each word, tint in "a" red, "b" blue:` |
| `include "PATH"` | At the top level: everything in another file, as if it stood here. All paths, those in that file too, go from the folder of the script that is compiled |

In a loop, `$i` counts the copies from 0, `$n` is how many there are and `$t` goes from 0 to 1 over them. `repeat 4x3` also gives `$col` and `$row`. `repeat 3 as big:` gives `$big`, for a loop inside it, where `$i` is the inner one's. They work in what the loop uses, and in its own `at` and `for`.

`stagger 3f` starts each copy three frames after the one before; `spread 1s` starts the last a second after the first, and the others evenly between. `from end`, `from center`, `from edges` or `from random` after it changes the order from `from start`. `$d` is how much later than the loop a copy starts, so `at (1s - $d)` in a copy is the same moment for all of them.

- A property directly under a loop is of the group each copy is, so times in a copy count from that copy.
- IDs inside a copy belong to it: with `#row` on the loop and `#plate` in the part, `row.2` is the second copy, and `new.plate` the plate of `#new`.
- A loop makes no group around its copies. To move them all, write the loop in a `group`.
- A piece has at most 20,000 layers, copies and what is in them included, and 200,000 letters. Parts go 16 deep.

## Element properties

| Property | Value | Without it | Moves |
|---|---|---|---|
| `pos` | `X Y [Z]` | the middle of the frame; in a group, `0px 0px`; a `line`, where its points are | yes |
| `scale` | `S` or `SX SY`; negative mirrors | `100%` | yes |
| `rotate` | degrees, clockwise | `0deg` | yes |
| `tilt` | `X Y` degrees. Positive X sends the top edge away, positive Y the right edge | `0deg 0deg` | yes |
| `opacity` | percent | `100%` | yes |
| `anchor` | `X Y` percent of the box: the point that `pos` places and the rest turns about | `50% 50%` | no |
| `blend` | `normal`, `add`, `screen`, `multiply`; of a group, of all in it as one | `normal` | no |
| `mask` | `NAME [invert]`: another element that this one is cut to | none | no |
| `clip` | `on` or `off`: whether a panel cuts what is in it to its box | `on` | no |
| `flat` | `on` or `off`; group: on, all in it is pressed into one flat picture that tilts like a sheet, as a panel is | `off` | no |
| `blur` | px, up to `200px`: soft focus. An edge fades over that far on both sides, and is gone at twice as far. It comes after the effects below; a mask stays sharp | `0px` | yes |
| `motionblur` | `on` or `off`. Not on a group | `on` | no |
| `fill` | paint; shapes and panels | `white`; on a panel, none | yes |
| `stroke` | `COLOR WIDTH`, centred on the outline; shapes, panels and text | none | yes |
| `dash` | `ON OFF` in px; shapes | none | no |
| `trim` | `START END` percent of the outline; shapes, and a text with a stroke, of which it leaves the outline of every letter and no fill | `0% 100%` | yes |
| `size` | `W H` on a rect, an ellipse, an image or a panel; the font size on a text, in px or percent of the frame's height | from the header; the picture's own; `8%` | not on text |
| `radius` | px; rect and panel | from the header, else `0px` | yes |
| `shadow` | `COLOR BLUR X Y`; of a group, one of all in it. It is as strong as what casts it: under a see-through fill it is faint | none | yes |
| `glow` | `R [STRENGTH] [COLOR]`: light around it, as far as `R` and fainter beyond. Its bright parts shine in their own colours, or all of it in the one given. `STRENGTH` is `100%` when left out | none | yes, with a colour at both ends or at neither |
| `step` | pictures a second: `12fps` | every frame | no |
| `font` | `"Inter"`, `"Anton"`, `"Instrument Serif"` or `"JetBrains Mono"`, none of which has an italic; or a font file of your own by its path from the script, `"assets/MyFace.ttf"`: TTF, OTF, WOFF or WOFF2. A character that the font does not have is left out and named (`W406`) | `"Inter"` | no |
| `weight` | 100 to 900. Anton and Instrument Serif have one weight | `700` | no |
| `color` | colour; text | `white` | yes |
| `align` | `left`, `center`, `right`: the lines within the text's box | `center` | no |
| `tracking` | px between letters | `0px` | no |
| `leading` | percent of the size: how far apart the lines are | `120%` | no |
| `wrap` | the width that lines are broken to, between words and as evenly as they go. `\n` still starts a line | no breaking | no |
| `fit` | the width that the longest line is made to have; it decides the size, in place of `size` | none | no |
| `count` | a number, for a text with `{}` in it (see [above](#elements)) | none | yes |
| `figures` | `normal`, or `tabular`: all figures equally wide, in every font, so that numbers stand in columns and one that changes does not shake | `normal` | no |

A group takes `pos`, `scale`, `rotate`, `tilt`, `opacity`, `blend`, `blur`, `shadow`, `glow`, `mask`, `flat` and `step`.

`shadow` and `glow` are effects. They act in the order they are written, each on what the one before it left: a glow after a shadow lights the shadow's edge too. With one value and an `at`, as in `glow 40px at hit`, an effect begins then. A group with an effect or a blur is one picture as the camera sees it, and keeps its depth inside.

A Z that is left out of `pos` stays as it was, and is 0 until a statement sets it. The same goes for `look`.

An outline is `fill none` with a `stroke`; a ring is an ellipse drawn that way.

## Camera

In a scene or at the top level. What a scene sets holds for that scene, whatever the top level sets or animates. Everywhere else the top level's value holds, and one that moves goes on behind the scene.

| Property | Value | Without it |
|---|---|---|
| `look` | `X Y [Z]`: the point in the middle of the picture | the middle of the frame |
| `zoom` | percent: moves the camera nearer | `100%` |
| `orbit` | `YAW PITCH` degrees about that point. Positive yaw takes the camera to the right of it, positive pitch above it, up to 89 degrees | `0deg 0deg` |
| `roll` | degrees | `0deg` |
| `dof` | `R [focus NAME]`, depth of field: things infinitely far away are blurred by `R` px, up to `200px`, things in focus not at all, things nearer than that again. In focus is the point the camera looks at, or an element: `dof 40px focus a -> 40px focus b` pulls the focus | `0px` |

A `look` in a scene counts from that scene's `origin`, and so does a still one at the top level. A `look` at the top level that changes over time is one move through the world, in the world's own coordinates: the camera no longer follows the origins, and a scene with an `origin` is out of view unless the `look` goes there or the scene has a `look` of its own.

With the default camera, a layer at depth 0 is drawn exactly as written. One at depth Z is drawn at `F / (F + Z)` of its size, where F is the lens times the frame's width over 36: 1500 for a frame 1080 wide. That is also where the camera stands: F divided by the zoom, in front of the point it looks at. What comes nearer than that has gone past it. So to put a layer 900 px back and keep its size, give it `scale 160%`.

## Finish

In a scene or at the top level. All of them move.

| Property | Value | Without it |
|---|---|---|
| `exposure` | stops | `0` |
| `contrast` | percent | `100%` |
| `saturation` | percent | `100%` |
| `temperature` | -1 (cold) to 1 (warm) | `0` |
| `vignette` | percent; 6 to 12 is plenty | `0%` |
| `grain` | percent; 3 to 7 looks like paper or film | `0%` |
| `rgbsplit` | px | `0px` |

`flash COLOR DURATION [at T]` covers the frame at once and clears.

## Easings

| Easing | Shape | For |
|---|---|---|
| `pro` | slow, fast, slow, with long ends | the default: anything that goes from one place on screen to another |
| `smooth` | the same, gentler | the same, over longer times |
| `soft` | the gentlest | fades, camera drifts, colour |
| `snap` | the same, sharper | a hard switch |
| `slam` | nearly `snap`, a touch gentler | a wipe, a hit |
| `velRamp` | nearly a step in the middle | speed ramps |
| `arrive` | starts at full speed, long landing | entrances that should feel quick |
| `arriveSoft` | a little less so | most entrances |
| `m3Emph` | gets there at once, then settles | interface moves |
| `depart` | gathers speed and leaves | exits |
| `departSoft` | a little less so | exits |
| `m3Exit` | gathers speed evenly | folding away, scaling to a dot |
| `pop` | 10% past and back | small things: dots, icons, badges |
| `swing` | back first, then past, then home | playful moves |
| `anticipate` | back first, then off | an exit with a wind-up |
| `spring.default` | firm, no overshoot, long settle | cards, panels, big objects. Give it 45 to 65 frames at 60 fps |
| `spring.stiff` | 5% past | buttons, tiles, landings. 24 to 40 frames |
| `spring.remotion` | 16% past, swings | light things |
| `spring.wobbly` | 21% past, swings more | jokes |
| `bounce` | falls and bounces | something that drops on a floor |
| `shakeDecay` | shakes and calms down | an impact |
| `linear` | even | only what is mechanical: a turning wheel, a ticker |

Three are given numbers, with the bracket right after the name. `spring(DAMPING)`: from 0.05, which swings for long, to 1, which does not go past; 0.36 goes 30% past, 0.5 goes 16%. `bezier(X1, Y1, X2, Y2)`: the curve of CSS. `steps(N)`: N jumps, the last one at the end.

A spring needs time to settle: its `over` is the whole swing, and most of the way is done in the first quarter.

## Expectations

What you want to be true of the finished piece. `vs check` measures it and warns where it is not so, with the line, the time and the number. Nothing is drawn differently.

| Line | Asks | Warns |
|---|---|---|
| `expect text readable` | that a text stays 0.25 s for each word, and at least 0.6 s, from its last letter in to its first one out | `W501` |
| `expect palette <= 5` | for no more colours than that. Shadows do not count, and a `mix` or `alpha` of a colour is that colour | `W502` |
| `expect fonts <= 2` | for no more families than that | `W503` |
| `expect contrast >= 4.5` | that a text at rest stands out from what is behind it, from 1 to 21. Over an image nothing is said | `W504` |
| `expect margin >= 4%` | that a text at rest keeps this share of the frame's shorter side to every edge | `W505` |
| `expect still <= 1s` | that there is no longer time in which nothing moves | `W506` |

At the top level they are about the whole piece, in a scene about that scene. There `text`, `contrast`, `margin` and `still` take the place of the piece's own; colours and fonts are counted for both. Each is written once in a place, and its number can be worked out like any other.

## Limits

Groups nest 32 deep. A piece has at most 500,000 frames, more than two hours at 60 fps. A number goes up to 1000000000, also one that is worked out, a scale to 100000000%. One line runs up to 10,000 keys with `every` or `loop`, and all of them together with the curves of `smooth` make 500,000. Brackets nest 32 deep. A frame is 1 to 16384 pixels a side and at most 240 frames a second. Motion blur takes up to 32 samples, so something thin that crosses more than about 200 px in a frame shows stripes: slow it down or make it longer.
