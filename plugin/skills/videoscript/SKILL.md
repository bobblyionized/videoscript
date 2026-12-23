---
name: videoscript
description: Use when the user wants motion graphics or an animated video made or changed (a product, logo or title animation, kinetic type, a lyric video, an explainer, a social clip), shows a video and wants something like it, or mentions Videoscript, a .vs file, or a storyboard for a piece.
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/dist/vs.mjs" *), mcp__plugin_videoscript_videoscript__*
---

# Videoscript

You make motion graphics by writing a `.vs` script. A GPU engine turns the script into a sketched storyboard, a live preview and an MP4. You see your own work in the pictures it makes: a script that compiles is not yet a piece that looks good.

## Running it

The plugin brings tools for the everyday work. Load their descriptions before the first use.

| Tool | What it does |
|---|---|
| `vs_check` | Lists every problem with its line and what to write instead, or says how long the piece is and which scenes it has. |
| `vs_apply` | Puts edits into the script, saves it only if it then compiles, and shows what changed: the times, and up to 12 frames from them. |
| `vs_board` | Draws the storyboard: the panels in words, the first sheet as a picture, the path of every sheet. |
| `vs_sheet` | Shows frames side by side, exactly as the video will have them, without a render. |
| `vs_explain` | The numbers behind a frame or one element, or what a problem code means. |
| `vs_render` | Makes the MP4: all of it, a part, or a draft at half the size. |
| `vs_editor` | Opens the editor and gives its address, for the user's browser. |

Write a new script with the Write tool. After that change it with `vs_apply`, with all edits that belong together in one call: it is quicker than editing and checking, it cannot save a script that is broken, and it shows you the result.

**Setup.** Before the first piece on a machine, a tool may answer that the toolchain is missing, with the command that installs it. Tell the user what that does: it downloads FFmpeg and a browser driver, about 420 MB on disk, into the plugin's own folder, and it uses the Edge or Chrome that is already installed. With their yes, run it with the Bash tool, in the background or with a timeout of ten minutes, because the downloads can take that long. If it was stopped on the way, run it again: it goes on from where it was.

**On the command line** there is a little more, and it is there when the tools are not. There is no `vs` on the PATH. Where this skill says `vs COMMAND FILE`, run this with the Bash tool:

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/vs.mjs" COMMAND FILE --data "${CLAUDE_PLUGIN_DATA}"
```

| Command | What it does |
|---|---|
| `vs check FILE` | Lists the problems, one to a line, in a moment. Prints nothing when there are none. `--fix` applies the fixes it is sure of; a "did you mean" with no fix is for you to decide. |
| `vs fmt FILE --write` | Rewrites the file in its one canonical form. |
| `vs board FILE` | Draws the storyboard and prints the path of each sheet. |
| `vs render FILE` | Makes the MP4 and prints its path last. It is called after the `project` line, and `-o OUT.mp4` puts it elsewhere. It repeats the warnings of `check`. The first render takes one to seven times as long as the piece lasts; after that, only the two-second parts that changed are drawn again. |
| `vs frame FILE 2.5s` | Draws that one frame as it will be in the video, at full size, and prints the path of the picture. Nothing has to be rendered first. |
| `vs sheet FILE` | Lays frames of the finished video out on one picture, each with its number, and prints the path. For the last look, at the file you hand over. `--row 1b` gives each beat a row of its own (or `1bar`, `0.5s`, `12f`), `--draft` takes the draft. |
| `vs serve FILE` | Opens the project for the editor and prints an address for the user's browser. It runs until it is stopped, so start it in the background. |
| `vs explain CODE` | What a problem code means. |
| `vs explain FILE 2.5s` | What is on screen at that time, with every value and the line that wrote it. |
| `vs explain FILE "#title"` | One element over its life: when it is there, where on the frame it ends up, what moves it. With a time after it, only then. `"#title.2"` is the second of the letters, words or lines that move by themselves, or the second part of a drawing. |
| `vs compile FILE` | The timeline as JSON. You will rarely need it. |

Exit codes: 0 done, 1 the file needs work, 2 the command could not run, 3 no usable browser or GPU.

Give each piece a folder of its own. Everything made from it goes into `.videoscript/` beside the file.

## How a piece is made

Work in this order. A mistake costs a minute in the step it belongs to and an hour in the next one.

1. **Concept.** Read the page of the family the piece belongs to, below; it has a plan, the numbers and a whole script. If the user gave a reference, read [reference.md](reference.md) too and take it apart first. Then tell the user in a few sentences: the one idea, what carries the eye from the first scene to the last, the palette (five colours or fewer), the typefaces (two or fewer), the length and the tempo. Ask only what you cannot decide well yourself.
2. **Still frames.** Write every scene with its layout, an `intent`, and a `note` for each thing that will move. Animate nothing: what lives through a cut gets one still value for each scene, as in `pos 540px 960px at offer.start`. Run `vs_check`, then `vs_board`, and judge the sheet by the list below; the other sheets, if there are more, open with the Read tool. Fix it and board it again until the stills work without any motion.
3. **Show the board.** Give the user the sheet and say in a line or two what will move. Wait for their go before you animate, unless they told you not to.
4. **Animate.** First what carries through each cut, then entrances and exits, then secondary motion and accents, the camera last. `vs_apply` shows you the frames of each step. Board it again at the end: the panels now show start, pose and end, with arrows. Give each moment that matters a note with a time (`note "it drops to the floor" at hit`): it gets a panel of its own.
5. **Watch it.** Look at the whole with `vs_sheet`, then at every cut, every transition and every fast move frame by frame. Write down what is wrong with frame numbers, fix it, look again. Stills hide timing, so go round at least twice, and more for a piece that matters.
6. **Hand over.** Run `vs fmt --write`, then `vs_render`. Give the path of the MP4, what you are least sure of, and the editor's address if they want to scrub through it. When they give notes, change the lines the notes are about and leave the rest alone.

**Four families.** Most pieces are one of these. For any other take the page whose pace is nearest.

| The piece | Looks like | Page |
|---|---|---|
| shows a thing, an app, a brand | one clear ground and no cut: everything becomes the next thing | [product.md](product.md) |
| says a sentence, asks a question, has a title | huge words and small ones on much paper, with a camera that travels between them | [type.md](type.md) |
| has a joke, a date, a headline | posters, cut out and printed, that are torn down one after the other | [collage.md](collage.md) |
| goes with a song, a slogan, a character | flat figures in loud colours, a word on every beat | [pop.md](pop.md) |

**How to read a board**

- Read it scene by scene. A scene's name, time and intent stand once, over its panels. The strip of a panel has its number, what it shows (start, pose or end) and its time twice, as `1.75s` and as `105f`: use either one in the script.
- Red is motion, never part of the piece. An arrow goes from where a thing is on this panel to where it is on the next one. A curved one is a turn, with its angle.
- What the camera does stands in words under the panel (`pushes in, pans left`). Arrows never show it.
- A thing that should move and has no arrow does not travel between these two panels: look at its times.
- Only names that you gave appear. Name what matters (`#knob`), and the board can tell you about it.
- `also moving:` lists what there was no room for. A long list means that too much moves at once.
- `on screen:` lists only words that can be seen. A line that is missing there is outside the picture or too faint.
- Colour is a hint: strong colours are a pale wash, weak ones are grey. Judge colour, texture, light and focus on a frame of the piece (`vs_sheet` with one time), not on the board, where nothing is blurred.
- A scene has a pose for about every two and a half seconds, five at most, and panels that look alike are left out. One panel for a whole scene means that nothing in it visibly changes. A long scene without a cut hides its best moments that way: name them with notes that have a time.

**What to look for on a board**

- One thing in each panel is seen first. Squint: is it the right one?
- Sizes differ enough to mean something. A headline is at least twice its second line.
- The margins are the same in every panel, and there is empty space on purpose.
- It reads at phone size. In a frame 1080 wide, no text is under 48px and the line that matters is over 110px. The sizes and margins for other frames are in [craft.md](craft.md).
- Text is clear of the edges where apps draw their buttons: on 1080x1920, keep it between y 270 and y 1500.
- The panels look like one piece, and something at the end of each scene is there again at the start of the next.

**What to look for in motion**

- Dead time: more than a second in which nothing moves and nothing is being read.
- Everything arriving at once, or everything lasting equally long.
- Text that still moves while it has to be read, or leaves too soon. It holds still for at least 0.6 seconds a word, unless it is single big words cut to a beat.
- A jump at a cut: a shape that changes place, size or colour between two frames.
- Something that peeks in too early or is left behind.
- Even spacing between frames, which looks mechanical, and long stretches where only the easing's tail is left.
- Nothing on the surfaces: no light, no grain, no print, no shadow. Flat on purpose is a look, flat by default is a draft.
- The last frame: it stands for a second, or it hands over to the first.

**Contact sheets.** `vs_sheet` takes these:

```text
file: "piece.vs"                                       the 12 frames that say most about the piece
file: "piece.vs", from: "108f", to: "132f", count: 24  every frame around a cut at frame 120
file: "piece.vs", at: ["245f"]                         one frame, large
```

The first one shows the layouts. It leaves out most frames, so a jump that lasts one frame is not on it: make the second one for every cut and every fast move.

**Rhythm.** In a piece with a tempo, `vs render FILE --draft` and then `vs sheet FILE --draft --row 1b` lay it out with a beat to each row. A row in which nothing new happens is a hole, five rows that look alike are a stop, and what lands late does not stand in the first column.

## The language on one page

```vs
project "first-light" 1080x1920 @60
palette ink #16181d, paper #eceae4, sun #ffb52e
tempo 120
bg paper

# The disc outlives the cut, so it is written outside the scenes and timed from them.
rect 560 560 radius 280:  #disc
  fill linear(mix(sun, white, 30%), sun, 70deg)
  scale 40% -> 100% ease spring.stiff over 40f
  pos 540px 800px -> 540px 960px ease pro over 40f at offer.start-20f
  size 560px 560px -> 860px 1180px ease pro over 40f at offer.start-20f
  radius 280px -> 72px ease pro over 40f at offer.start-20f

scene open for 1bar intent "one warm shape, then a name":
  note "the disc springs in; the name rises under it letter by letter"
  text "first light" at 22f until end-14f:  #name
    font "Instrument Serif"
    size 190px
    color ink
    pos 540px 1290px
    in rise 16f by letter stagger 1.5f
    out fade 8f
  zoom 100% -> 104% ease soft

scene offer for 1bar intent "the disc opens into a card that carries the promise":
  note "it stretches right through the cut; the lines follow each other in, then hold"
  ellipse 300 300 at 8f:
    fill paper
    pos disc 0px -200px
    in pop 18f
  stack gap 10px align start stagger 6f at 16f:
    pos disc -20px 330px
    each line in "Wake up", "to the sun.":
      text line:
        size 132px
        color ink
        tracking -3px
        in rise 16f
  zoom 104% -> 100% ease arriveSoft over 40f -> 103% ease soft
```

- **A file** is a `project` line, then settings, then elements and scenes. Blocks are indented by two spaces. Scenes play one after another, and the piece ends with the last.
- **Elements** are `rect W H [radius R]`, `ellipse W H`, `poly SIDES R`, `star POINTS R INNER`, `line X1 Y1 X2 Y2`, `path "M …"`, `text "…"`, `image NAME` and `group`. Each can have `at TIME` and `for DURATION`, and a colon when properties follow.
- **An animation** is one line: `PROP A -> B ease NAME over DURATION at TIME`. More steps go on the same line: `-> C ease NAME over DURATION`. A property can have several such lines at different times; between them its value holds. Leaving out `ease` gives `pro`. Leaving out `over` on the last step stretches it to the end of the element.
- **Times** are `12f`, `1.5s`, `2b` (beats) or `1bar`. A bare time counts from the start of the block it stands in: the element, else the scene, else the piece. `SCENE.start`, `SCENE.end` and marks count from the start of the piece, and take `+DUR` or `-DUR`.
- **Places** are pixels or percent of the frame, from its top left; X runs right, Y down, and Z away from the viewer. Inside a group they are offsets from the group. A name does it too: `pos card` is the middle of `#card` and goes along with it, `pos card 0px -40px` a little above.
- **Layouts** place things, so that you need not work out where they go: `row gap G:`, `stack gap G align start:`, `grid N gap G:`, `ring R:`, `panel hug X Y:` around its content, `pin bottom left 48px` for a corner or a side of the frame, `rect around NAME.2 X Y` for a word. In one of them a `pos` is an offset from the thing's own place. Use them before you count pixels.
- **The camera** is written in a scene or at the top level: `look X Y`, or `look title.1 -> title.2` from word to word, `zoom`, `orbit YAW PITCH`, `roll`. So is the finish: `vignette`, `grain`, `exposure`, `saturation` and others.

## What trips people up

- **A bare time inside an element counts from that element's own start,** not the scene's. In `text "x" at 20f:`, a property `at 10f` happens at frame 30 of the scene. Write `SCENE.start+30f` when you mean the scene's clock.
- **`scale` scales everything,** stroke and shadow too. `size` changes the shape and leaves radius and stroke as they are. To grow a card, use `size`.
- **What lies in one plane is drawn in the order it is written.** Elements above the scenes in the file lie under them; elements below the scenes lie over them. A negative Z brings a layer nearer.
- **A `pos` counts from the top left of the frame, in a group from the group's own middle.** A group, a part or a layout without a `pos` stands in the middle of the frame, and so does what is in it.
- **What is made of several parts belongs in one group.** Then it moves, blurs and fades as one thing, and no seams show between its parts.
- **An element that is a `mask` is not drawn itself.** To see it too, write it twice.
- **`at` is the last thing on a line and moves the whole chain,** not its last step. A step that has to wait is a statement of its own.
- **Two animations of one property must not overlap** (`E305`). Put the steps in one chain, or let the second begin where the first has ended.
- **Only paints of one kind turn into each other** (`E215`): a colour into a colour, a gradient into one of its own kind with as many colours, a pattern into one of its own kind. The font of a text, its size and its breaks are fixed. To change one, lay a second copy over the first and animate its `opacity`.
- **A group's `opacity` goes to each child.** While it fades, children that overlap show through each other. A `panel`, or a group with `flat on`, fades as one picture.
- **An ID is letters, digits and `_`,** after two spaces at the very end of a line, behind the time and the colon if it has them: `rect 90 90 at 5f  #my_card`. With a space after the `#`, it is a comment.
- **Text sits by the middle of its box.** For lines that share a left edge, use a `stack` with `align start`, or `align left` and `anchor 0% 50%`. To stand words of different sizes on one line, use `anchor 0% 80%`.
- **`E302`** means an element or a scene-level move runs past the end of its scene, or a property starts when its element is already gone: see the first point. What has to live through a cut is written outside the scenes.

## What it cannot do yet

This is an early version. Say so plainly when the user asks for one of these, and offer the nearest thing that works.

- **Four typefaces** come with it, named in [language.md](language.md), and none of them has an italic. Any other is a font file of the user's.
- **No designed sound.** `music` plays one audio file of the user's. Do not promise sound effects.
- **No video clips, cutouts or 3D models.** Pictures are PNG, JPEG, WebP, AVIF, GIF or BMP, and drawings are SVG files.
- **No shape turns into another shape.** Turn one edge on and let the other come from there, grow a panel, or hide the change behind something: [craft.md](craft.md) has the ways.
- **The editor is for watching.** Notes come through the conversation.

## More

- [craft.md](craft.md): numbers for timing, type and layout, and techniques as scripts you can start from. Read it before your first piece.
- [language.md](language.md): every statement, property, default, unit and easing. Look things up in it; it is long.
- [reference.md](reference.md): how to take a video apart, how to read an easing off its frames, and a list from what you see to the lines that make it. Of use without a reference too, when you know what you want to see and not how it is written.
- Four finished pieces, one of each family: `${CLAUDE_PLUGIN_ROOT}/dist/examples/cards/cards.vs`, `${CLAUDE_PLUGIN_ROOT}/dist/examples/type/type.vs`, `${CLAUDE_PLUGIN_ROOT}/dist/examples/scramble/scramble.vs` and `${CLAUDE_PLUGIN_ROOT}/dist/examples/pop/pop.vs`. Each is long. Look for one thing in it and read that.
