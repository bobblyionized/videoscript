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
| `palette NAME COLOR, …` | Names for colours. A built-in colour's name (`white`, `red`, …) is taken. |
| `tempo BPM [offset T]` | Makes beats and bars usable. A bar is four beats. |
| `music "PATH" [from T] [gain DB]` | One audio file, from the start of the piece. |
| `image NAME = "PATH"` | A picture, by its path from the script: PNG, JPEG, WebP, AVIF, GIF, BMP or ICO. One that moves is drawn as its first frame. One that is missing is drawn as a crossed box, so you can board before assets exist. SVG, video and paths on the network cannot be used. |
| `let NAME = VALUE` | A value to use by name. |
| `mark NAME at TIME` | A moment to use by name. |
| `lens N` | The camera's lens in millimetres. 50 by default; 24 to 35 gives more depth, 85 less. |
| `bg PAINT` | The background. In a scene, it is that scene's. It ignores the camera. |
| `scene NAME for D [origin X Y Z] [intent "…"]:` | A scene. `origin` puts its elements elsewhere in the world, and the camera with them, unless a `look` at the top level moves (see [Camera](#camera)). |
| `note "…"` | In a scene: what moves, in words. It is printed on the storyboard. |

Camera and finish properties, `flash` and elements can stand at the top level too, for the whole piece.

## Values

| Kind | Written |
|---|---|
| Length | `40px`, or a percent of the frame: X of its width, Y of its height. For `pos` and `size` inside a panel, of the panel |
| Percent | `80%`, or the ratio `0.8` |
| Angle | `15deg`, clockwise |
| Time | `12f`, `1.5s`, `250ms`, `2b`, `0.5b`, `1bar`; a place in the music, `@5:3` or `@5:3.2` (bar, beat, sixteenth) |
| Colour | `#rgb`, `#rrggbb`, `#rrggbbaa`, a palette name, or `white black red green blue yellow cyan magenta` |
| Paint | a colour, `none`, `linear(C1, C2, …, ANGLE)` or `radial(C1, C2, …)`; the stops are evenly spaced, `0deg` runs left to right and `90deg` top to bottom |
| Text | `"…"`, with `\n` for a new line, `\"` and `\\` |

To hold a gradient's stop longer, repeat it: `linear(ink, ink, paper, 90deg)`. To fade to nothing, end on the same colour with `00` for its alpha: `radial(#ffb52ecc, #ffb52e00)`.

## Times

`at` takes a time, a mark, `SCENE.start`, `SCENE.end`, `scene.start`, `scene.end` or, inside an element, `end`; each with `+DUR` or `-DUR` if you like.

- A bare time counts from the start of the block it is written in. For an element's `at`, that is its scene or its group; for a property, it is the element itself.
- Marks, scene edges and `@bar:beat` count from the start of the piece, wherever they are written.
- `at` is the last thing in a statement and moves all of it: `A -> B over 20f -> C over 10f at 1s` leaves A at one second and reaches C half a second later. A step that has to wait is a statement of its own.
- An element without `for` lasts to the end of its scene, or of the piece when it stands outside the scenes.
- What starts when its block is over is an error (`E302`): a property after its element, a camera move or a flash after its scene, music from past the end of its file.
- A beat may fall between two frames. What appears, goes or jumps then (an element, a scene, a flash, a still value with `at`) does so on the nearest frame, the same one for all of them; what moves keeps the exact time.
- An animation that starts late holds its first value from the start of its block. A still value written with `at` does not: before it, the property has the value of the statement before, or the value it has without any.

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

**In a panel.** What is in a panel is cut to its box, round corners and all, and is placed from the middle of it. A percent in a `pos` or a `size` in there is of the panel, through any groups between: `size 100% 100%` fills it, `pos -50% -50%` is its top left corner. When its `size` moves, what is in it keeps its own, unless it was given in percent. A panel is one flat picture: it tilts like a sheet and fades as a whole. It has no fill until you give it one.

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

**Masks.** `mask NAME` shows an element only where another one is, and `mask NAME invert` only where it is not. The other one is named by its `#name`, stands in the same panel or in none as well, and is not drawn itself. It can be anything, a group too, and moves like anything else. Where it is half see-through, half shows.

```vs-scene
rect 900 500:
  fill linear(sun, ink, 30deg)
  mask word
text "COFFEE":  #word
  size 200px
```

**Text on a line.** The capitals of a single line stand in the middle of its box, and the letters stand at 80% of the box's height in Inter and JetBrains Mono, 85.3% in Anton and 78.3% in Instrument Serif. So `anchor 0% 80%` puts the start of the line the letters stand on at `pos`, which lines up words of different sizes.

**Some words in another look.** A text with an `em:` block has the words between stars drawn the way the block says. It takes `font`, `size`, `weight`, `color`, `stroke`, `tracking` and `figures`; the rest is about the whole text. The words stand on one line and move as one. Without an `em:` a star is a star.

```vs-scene
text "Brewed *slowly*,\nby hand.":
  size 7%
  em:
    font "Instrument Serif"
    color sun
```

**What is drawn over what.** Layers in one plane are drawn in the order they are written, however the camera turns. In space, a layer that is behind another's plane is drawn before it, and one that stands on another's plane, with its `pos` in that plane, goes by the order they are written. A layer is never cut: where two go through each other, the one whose `pos` is farther away is drawn first, whole.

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
| `fill` | paint; shapes and panels | `white`; on a panel, none | plain colours |
| `stroke` | `COLOR WIDTH`, centred on the outline; shapes, panels and text | none | no |
| `dash` | `ON OFF` in px; shapes | none | no |
| `trim` | `START END` percent of the outline; shapes | `0% 100%` | yes |
| `size` | `W H` on a rect, an ellipse, an image or a panel; the font size on a text, in px or percent of the frame's height | from the header; the picture's own; `8%` | not on text |
| `radius` | px; rect and panel | from the header, else `0px` | yes |
| `shadow` | `COLOR BLUR X Y`; of a group, one of all in it. It is as strong as what casts it: under a see-through fill it is faint | none | its numbers |
| `glow` | `R [STRENGTH] [COLOR]`: light around it, as far as `R` and fainter beyond. Its bright parts shine in their own colours, or all of it in the one given. `STRENGTH` is `100%` when left out | none | its numbers |
| `font` | `"Inter"`, `"Anton"`, `"Instrument Serif"` or `"JetBrains Mono"`, none of which has an italic; or a font file of your own by its path from the script, `"assets/MyFace.ttf"`: TTF, OTF, WOFF or WOFF2. A character that the font does not have is left out and named (`W406`) | `"Inter"` | no |
| `weight` | 100 to 900. Anton and Instrument Serif have one weight | `700` | no |
| `color` | colour; text | `white` | no |
| `align` | `left`, `center`, `right`: the lines within the text's box | `center` | no |
| `tracking` | px between letters | `0px` | no |
| `leading` | percent of the size: how far apart the lines are | `120%` | no |
| `wrap` | the width that lines are broken to, between words and as evenly as they go. `\n` still starts a line | no breaking | no |
| `fit` | the width that the longest line is made to have; it decides the size, in place of `size` | none | no |
| `figures` | `normal`, or `tabular`: all figures equally wide, in every font, so that numbers stand in columns and one that changes does not shake | `normal` | no |

A group takes `pos`, `scale`, `rotate`, `tilt`, `opacity`, `blend`, `blur`, `shadow`, `glow`, `mask` and `flat`.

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

A spring needs time to settle: its `over` is the whole swing, and most of the way is done in the first quarter.

## Limits

Groups nest 32 deep. A piece has at most 500,000 frames, more than two hours at 60 fps. A number goes up to 1000000000, a scale to 100000000%. A frame is 1 to 16384 pixels a side and at most 240 frames a second. Motion blur takes up to 32 samples, so something thin that crosses more than about 200 px in a frame shows stripes: slow it down or make it longer.
