# Craft

Numbers and techniques for pieces that look designed. Frames are for 60 fps; halve them for 30, and take four tenths of them for 24. Sizes are for 1080x1920 where nothing else is said. Every script here has been rendered and looked at. They use the palette `ink #16181d, paper #eceae4, sun #ffb52e, sea #1f4f73`; take the technique and bring your own colours, shapes and words.

## What makes it look made by a person

- **One idea runs through the whole piece.** A dot becomes a sun, the sun a lamp, the lamp a switch. Find what the subject could turn into before you think about effects.
- **Something survives every cut.** The eye follows one shape from scene to scene while everything around it changes.
- **Things overlap.** The next move begins before the last has ended. A row of moves that wait for each other looks like a slideshow.
- **Speed has contrast.** Quick, then still. A piece in which everything drifts is as tiring as one in which everything jumps.
- **The same kind of thing moves the same way.** All text enters on one curve, all cards on another.
- **Nothing stops dead.** What has landed goes on by a degree, a percent, a few pixels, until the next thing happens.
- **It has a surface.** Light from one side, paper, print, grain, a shadow that is right. Flat shapes in flat colours need very good shapes.
- **It knows what to leave out.** Two or three moving things at a time, one of them the point. No decoration that has no job.

## Timing

| Move | Frames at 60 fps | Easing |
|---|---|---|
| Text or a small thing comes in | 20 to 28 | `arriveSoft` |
| A card or a big object lands | 45 to 65 | `spring.default` |
| A button or a tile lands | 24 to 40 | `spring.stiff` |
| A dot or a badge pops in | 12 to 16 | `pop` |
| From one place on screen to another | 26 to 40 | `pro` |
| Goes out | 8 to 14, shorter than it came in | `depart` |
| Folds away to nothing | 14 to 20 | `m3Exit` |
| The fade that goes with a move | 6 to 10 in, 5 to 8 out | `soft` |
| Between siblings that follow each other | 2 to 5 apart, all on one curve | |
| The camera's drift | the whole scene, 4% to 8% of zoom | `soft`, or `linear` when it goes on through a cut |
| What goes on after a landing | until the next thing happens: 3 to 10 degrees, or 2% to 4% | `linear` |

**On the beat.** At 120 BPM and 60 fps a beat is 30 frames. What must hit the beat is the moment that is seen: a landing, a press, a frame full of colour. Where that moment lies depends on the easing. `depart` and `m3Exit` hit at their end. `pro` is fastest in its middle, which is where a cut belongs. `arrive` and `pop` have done most of the way after a third. A hit up to 3 frames early feels right; one that is late feels wrong.

**A rest that is alive.** Put the slow step into the same chain: `scale 80% -> 100% ease arrive over 24f -> 103% ease linear`. A figure that only stands there is drawn eight times a second, each time a little elsewhere: `step 8fps` with `wiggle pos 8px 6px every 0.5s`. A clock that runs, light that crosses, a line that boils do the same for a whole picture.

**One after the other.** Things that do the same follow each other by 2 to 5 frames, and one of them does it a little differently. Easings are read off a reference, and compared, in [reference.md](reference.md#reading-an-easing).

**Reading.** Text stands completely still for 0.6 seconds a word, and never less than 0.8 seconds in all. Type that is cut to a beat is another thing: one big word at a time, 12 to 20 frames each, because a word that fills the frame is taken in at once. Let such a sentence end on a picture in which all of it can be read.

## Type and layout

- **Sizes:** three at most, and far apart. In pixels of the frame:

  | Frame | Headline | Second line | Smallest | Margins |
  |---|---|---|---|---|
  | 1080x1920 | 160 to 300 | 84 to 130 | 48 | 80 to 100 at the sides. Words between y 270 and y 1500, clear of the buttons apps draw |
  | 1080x1080, 1080x1350 | 140 to 260 | 76 to 120 | 44 | 80 all round |
  | 1440x1080 | 160 to 320 | 76 to 116 | 44 | 90 all round |
  | 1920x1080 | 140 to 260 | 64 to 100 | 40 | 120 at the sides, 80 at the top. Nothing that matters in the lowest 110, where players draw their controls |
- **Tracking:** big bold type wants less room, about -3% of its size: `tracking -4px` at 130 px, `-8px` at 260 px.
- **Pairs:** Inter alone does most jobs. Instrument Serif is for warmth, Anton for a shout, JetBrains Mono for small technical labels.
- **Margins** are the same in every scene. Small type keeps 30 px of air to everything: the edge of the frame, a panel, a letter. A lone letter beside a word is read with it.
- **A word needs a ground of its own.** Over a picture that changes, leave it a gap to stand in, or give it the lightest colour there is and a hard dark shadow. A thin outline round a dark word on dark things cannot be read, however large it is.
- **Hollow letters,** a clear `color` with a `stroke`, are for Anton and Instrument Serif. Inter and JetBrains Mono build their letters from strokes that overlap, and hollow they show it.
- **Colour:** one colour takes most of the frame, a second a good part, and the accent a tenth or less. The accent goes to what matters.
- **Scale:** let one thing be very big. A shape that is cut off by the frame looks bolder than one that fits politely inside.

## Through the cut

**Cut hard, and let something cross it.** A shape, a colour, a word or a movement that is on both sides makes a cut feel like one thing. The ready-made transitions are in [language.md](language.md#from-scene-to-scene). One kind of them, used where the piece turns, says something; a different one at every cut says nothing.

| For | Takes | At 60 fps |
|---|---|---|
| Quick beats, one word or thing each | `glow` in the next scene's background colour | 6 frames; what comes in waits 3 |
| A hard change of subject | `scramble`, or `blocks` in the palette | 36 and 14 |
| Going deeper into the same thing | `zoom` | 16 |
| Time passing, a soft end | `fade` or `blur` | 12 to 24 |

**Carry a shape.** Write it outside the scenes, and centre a `pro` move on the cut so that it is at its fastest there. The example in [SKILL.md](SKILL.md) does this.

**One thing becomes another in its place.** No shape turns into another shape here, and nothing should dissolve into something else. The first turns until it is seen edge on, and on that frame the other goes on from there. What they stand on, their size and their light are the same.

```vs-scene
rect 520 520 radius 90 for 30f:
  fill linear(#f2f2ee, #b9b9b0, 60deg)
  tilt 0deg 0deg -> 0deg 88deg ease depart over 7f at 23f
star 9 290 210 at 30f:
  fill linear(mix(sun, white, 40%), sun, 60deg)
  tilt 0deg -88deg -> 0deg 18deg ease arrive over 26f -> 0deg 30deg ease linear
```

**Flood the frame.** A point of the next scene's colour grows until it is the background: slowly at first, then all at once. The circle has to be wider than the frame's diagonal, 2203 px for 1080x1920.

```vs-top
ellipse 2400 2400 at t.start-12f for 60f:  #flood
  fill sun
  pos 540px 960px
  scale 0% -> 7% ease depart over 12f -> 100% ease arrive over 36f
```

**Fold into a dot and open from it.** The last thing on screen takes a breath and shrinks away faster and faster. The next scene opens from the dot that is left.

```vs-scene
group:  #tile
  pos 50% 50%
  scale 100% -> 104% ease soft over 8f -> 6% ease m3Exit over 18f at 40f
  opacity 100% -> 0% over 2f at 64f
  rect 760 1000 radius 72:
    fill sea
  ellipse 360 360:
    fill sun
    pos 0px -160px
ellipse 60 60 at 62f:
  fill sea
  scale 100% -> 160% ease arrive over 5f -> 100% ease spring.stiff over 24f
```

## Techniques

### A card that lands

Tilt and scale share one spring, and the words follow while it settles. The shadow is two shadows: a wide soft one for height and a tight one for contact.

```vs-scene
group:  #card
  pos 50% 50%
  tilt 12deg 34deg -> 0deg 0deg ease spring.default over 64f
  scale 82% -> 100% ease spring.default over 64f
  opacity 0% -> 100% ease soft over 6f
  rect 760 1000 radius 72:
    fill white
    shadow #1b2a4a2b 110px 0px 60px
  rect 760 1000 radius 72:
    fill white
    shadow #1b2a4a24 16px 0px 6px
  text "Sit down." at 14f:
    size 120px
    color ink
    tracking -3px
    align left
    anchor 0% 50%
    pos -300px 420px -> -300px 380px ease arriveSoft over 24f
    opacity 0% -> 100% ease soft over 10f
```

### An object that looks solid

One light, from the left. The body's gradient runs dark, light, dark across it, so it turns away at both sides; the base has the very same gradient, so no seam shows. A bright rim, a thin highlight, and a contact shadow that tightens as the thing comes down. The same recipe makes a bottle, a candle, a tin or a dial.

```vs-scene
ellipse 720 130:  #contact
  fill radial(#16181da6, #16181d66, #16181d1f, #16181d00)
  pos 540px 1252px
  scale 135% -> 100% ease depart over 20f
  opacity 0% -> 100% ease depart over 20f
group:  #speaker
  pos 540px 640px -> 540px 940px ease depart over 20f -> 540px 922px ease arrive over 6f -> 540px 940px ease soft over 10f
  ellipse 480 120:
    fill linear(#0b2537, #1c5073, #3f86b0, #2a6a92, #123c57, #081c2a, 0deg)
    pos 0px 260px
  rect 480 550:
    fill linear(#0b2537, #1c5073, #3f86b0, #2a6a92, #123c57, #081c2a, 0deg)
    pos 0px -15px
  ellipse 480 120:
    fill linear(#8cc3e0, #2f7099, 90deg)
    pos 0px -290px
  ellipse 404 97:
    fill linear(#0f3047, #1f5679, 90deg)
    pos 0px -288px
  ellipse 320 73:
    fill none
    stroke sun 9px
    pos 0px -288px
  rect 20 420 radius 10:
    fill linear(#ffffff00, #ffffff80, #ffffff4d, #ffffff00, 90deg)
    pos -126px 0px
```

**On a polished floor** it has a `reflect 8px 30%`. If it hangs above the floor, the gap is twice its height, and moves with it: see [product.md](product.md).

### A line that rises from behind an edge

What is in a `panel` is cut to its box. A panel without a `fill` is only that: a window, as high as the line. It works on every background.

```vs-scene
panel 1000 290:
  pos 50% 45%
  text "Louder":
    size 240px
    color ink
    tracking -8px
    pos 0px 290px -> 0px 0px ease arriveSoft over 30f at 4f
    pos 0px 0px -> 0px -290px ease depart over 14f at 96f
```

### A list that arrives as one gesture

One curve, one length, four frames apart. The odd one out carries the accent. The `pos` of what is in a layout is an offset from its place.

```vs-scene
stack gap 30px stagger 4f:
  each what, tone, letters in "Grind" sea white, "Pour" sea white, "Wait" sun ink, "Drink" sea white:
    panel 760 150 radius 40:
      fill tone
      pos 0px 80px -> 0px 0px ease arriveSoft over 26f
      opacity 0% -> 100% ease soft over 10f
      text what:
        size 64px
        color letters
        pin left 48px
```

### A swatch that becomes the card

The dot dips as if pressed, then its colour grows out of its own place into the card. A rect with a radius of half its side is a dot, so one element is both.

```vs-scene
rect 760 1200 radius 80:
  fill white
  shadow #1b2a4a2b 110px 0px 60px
rect 84 84 radius 42 at 30f:
  fill sea
  pos 280px 1400px -> 540px 960px ease pro over 24f
  size 84px 84px -> 760px 1200px ease pro over 24f
  radius 42px -> 80px ease pro over 24f
ellipse 84 84:
  fill sea
  stroke white 10px
  pos 280px 1400px
  scale 0% -> 100% ease pop over 14f at 6f
  scale 100% -> 78% ease soft over 6f -> 100% ease spring.stiff over 24f at 24f
ellipse 84 84:
  fill sun
  stroke white 10px
  pos 390px 1400px
  scale 0% -> 100% ease pop over 14f at 9f
```

### Dots that gather into a ring

The ring closes while it turns, and each dot comes two frames after the last: together that makes a spiral. The ring draws itself over the dots as they land.

```vs-scene
ring 420 stagger 2f for 64f:
  radius 420px -> 170px ease pro over 56f
  turn -200deg -> 0deg ease arriveSoft over 62f
  repeat 8:
    ellipse 44 44:
      fill ink
      in pop 14f
ellipse 340 340 at 58f:
  fill none
  stroke ink 44px
  in draw 18f
  scale 106% -> 100% ease spring.stiff over 30f
```

### A press

Down fast, back on a spring. What the button does begins on the way up, a few frames after the lowest point.

```vs-scene
panel hug 200px 50px radius 95:  #button
  fill ink
  shadow #16181d40 60px 0px 26px
  scale 100% -> 91% ease arrive over 6f -> 100% ease spring.stiff over 30f at 26f
  text "Start":
    size 84px
    color white
ellipse 2400 2400 at 34f:
  fill sun
  scale 0% -> 100% ease depart over 26f
```

### A line that draws itself

`trim` shows part of an outline. To let a line run past instead, move its start after its end: `trim 0% 0% -> 0% 100%` and later `trim 0% 100% -> 100% 100%`.

```vs-scene
path "M 0 260 C 0 90 120 0 260 0 C 400 0 520 90 520 260 C 520 430 400 520 260 520 C 120 520 0 430 0 260 Z M 150 270 L 235 350 L 385 175":
  fill none
  stroke ink 26px
  trim 0% 0% -> 0% 100% ease pro over 60f
```

### A thing that flies

A straight `pos` looks thrown by a machine. Put the thing at the end of an arm and turn the arm: it goes round in a curve and always looks where it goes. An arm at the end of an arm makes a path nobody can guess. One that is thrown has two moves at once, across at an even speed and up and down with `toss` and `fall`: give the one to a group and the other to what is in it.

```vs-scene
group:
  pos 300px 1100px -> 820px 800px ease soft over 70f
  rotate -20deg -> 250deg ease linear over 70f
  group:
    pos 330px 0px
    rotate 0deg -> -320deg ease linear over 70f
    ellipse 70 44:
      fill ink
      pos 150px 0px
      rotate 90deg
      echo 24 every 0.5f fade 100% taper 85%
group:
  pos 160px 0px -> 900px 0px ease linear over 60f
  ellipse 90 90:
    fill sun
    pos 0px 1600px -> 0px 1000px ease toss over 30f -> 0px 1600px ease fall over 30f
```

### Depth from one camera move

Three planes and a slow slide: what is near runs past, what is far hardly moves. Far things are scaled up to keep their size.

```vs-scene
look 38% 50% -> 62% 50% ease soft
orbit -10deg 3deg -> 10deg 3deg ease soft
ellipse 900 900:
  fill #dcd8cf
  pos 50% 46% 900px
  scale 160%
rect 560 760 radius 56:
  fill white
  shadow #1b2a4a2b 110px 0px 60px
text "NEAR":
  font "Anton"
  size 300px
  color ink
  pos 50% 66% -260px
```

### A line that lands word by word

Half a beat apart, on one curve, with a little paper in the finish.

```vs-scene
text "Less\nbut\nbetter.":
  font "Instrument Serif"
  size 300px
  color ink
  leading 90%
  in rise 22f by word stagger 0.5b
vignette 8%
grain 5%
```

### A disc with thickness

Flat discs, 14 px apart, make a wall, and a tilted group shows it. Small things need steps of 8 px. The light is a layer of its own on top: a gradient from see-through white to see-through black. The colour changes under it and the light stays where it is.

```vs-scene
palette sea sun ease soft over 16f at 1s
group:  #puck
  tilt 58deg 0deg -> 34deg 0deg ease soft
  shadow #16181d59 60px 0px 50px
  repeat 6:
    ellipse 620 620:
      fill mix(sea, ink, if($i < 5, 45%, 0%))
      pos 0px 0px ($i * -14px)
  ellipse 620 620:
    fill linear(#ffffff66, #ffffff00, #00000040, 55deg)
    pos 0px 0px -70px
```

### Words that stand on a floor

The floor is a rect laid flat with `tilt 90deg 0deg`. At its far edge it has the colour the sky has there, so the ground has no end. A word stands on it when its anchor is the line its letters stand on, 85.3% of the box in Anton, and its `pos` lies on the floor. Its shadow is the same word laid flat and turned over at the same point, so that the two always meet. The camera goes from word to word while `orbit` swings to the other side.

```vs-scene
bg linear(#c4d0d6, #dcdfdb, #dcdfdb, 90deg)
look 540px 1080px 0px -> 2050px 1080px 1500px ease pro over 80f at 46f
orbit -16deg 22deg -> 14deg 17deg ease pro over 80f at 46f
rect 16000 12000:  #floor
  fill linear(#dcdfdb, paper, paper, paper, 90deg)
  anchor 50% 0%
  pos 540px 1200px 9000px
  tilt 90deg 0deg
each word, x, z in "Walk" 540px 0px, "on." 2050px 1500px:
  text word:
    font "Anton"
    size 460px
    color #16181d1f
    anchor 50% 85.3%
    pos x 1200px z
    tilt 90deg 0deg
    scale 100% -85%
  text word:
    font "Anton"
    size 460px
    color ink
    anchor 50% 85.3%
    pos x 1200px z
```

### Flying through the words

Each word is 1600 px behind the last one, and higher or lower, so that the camera passes it by and does not go through a letter. The next word is in sight while this one is read, half as large. The one after that fades in later, or it would show between the letters.

```vs-scene
look word.1 -> word.2 ease pro over 44f at 24f
look word.2 -> word.3 ease pro over 44f at 92f
each what, y, seen in "Not" 800px 0f, "one" 1500px 0f, "more." 800px 50f:  #word
  text what at seen:
    font "Anton"
    size 400px
    color ink
    pos 540px y ($i * 1600px)
    opacity if($i < 2, 100%, 0%) -> 100% ease soft over 14f
```

### A dark insert

One word, light on dark, for twenty frames in the middle of a move, and back before it is quite understood. What stands outside the scenes would show in it, so the scene has an `origin` far away: its elements and its camera go there, and the world stays behind. Every insert of a piece comes in the same way, with the same small push.

```vs-top
rect 760 1000 radius 72:
  fill sea
  tilt 0deg 24deg
text "Look":
  font "Anton"
  size 330px
  color paper
  tilt 0deg 24deg
scene before for 1s:
  bg paper
  orbit -16deg 4deg -> 0deg 2deg ease soft
scene dark for 20f origin 0px 60000px 0px:
  bg ink
  zoom 107% -> 100% ease arriveSoft
  text "again":
    font "Instrument Serif"
    size 420px
    color paper
scene after for 1s:
  bg paper
  orbit 0deg 2deg -> 16deg 0deg ease soft
```

### Changing what cannot animate

A colour, a stroke or a gradient moves by itself. A font, a picture, or a gradient that becomes one of another kind does not: lay the second state exactly over the first and fade it in. For something with light on it, see [the disc](#a-disc-with-thickness).

```vs-scene
ellipse 420 420:
  fill linear(sun, ink, 90deg)
ellipse 420 420:
  fill radial(sun, ink, x=35%, y=30%, r=80%)
  opacity 0% -> 100% ease soft over 12f at 1s
```
