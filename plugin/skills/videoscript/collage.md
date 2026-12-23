# Collage

For a joke, an event, a headline, a point of view: posters that are cut out, printed, stuck on and torn down. Each is a finished picture that could hang on a wall, and has one big word in which a thing takes the place of a letter. 24 pictures a second.

## The plan of one

| Part | At 24 fps | What happens |
|---|---|---|
| Out of the first poster | 0 to 8 | the camera is close on a word and backs off in 6 frames |
| The poster is dressed | 8 to 20 | stickers turn in, 2 frames apart; a line of small type is typed; hollow words slide by behind |
| It is read | 20 to 46 | the camera goes on by 4%, light crosses it, a clock runs |
| Torn down | 14 | one strip: the old poster in rows, bars of colour, the new one |
| The next | 45 to 60 each | the same thing in another state: other word, other colours, other print |
| The last | 10 to 15 | the first poster again, so that it runs in a loop |

Three or four posters in six to nine seconds. They tell one little story, too early, now, too late, and the thing in the middle is what changes.

## In numbers

- **The word** is in Anton, 560 to 760 px high in a frame of 1350, letters near the edges or cut by them.
- **Colour:** two or three on each poster, among them one that is light. The next has none of them, except in its bars.
- **Three sizes of type:** the word; hollow words at 300 px; small type at 26 px in JetBrains Mono, with 30 px of air round it.
- **Coming in:** stickers in 5 frames, 2 apart, and at an even pace: `in flip 5f ease linear`, for a curve would leave one picture of so short a turn. Small type in 8 to 10 frames. The big word is there from the first frame, or is set letter by letter, 2 frames apart, before anything else begins.
- **What is cut out is crisp,** however fast it flies: `motionblur off` on its group, and an `echo` of small dots for its way.
- **The camera:** `zoom 100% -> 104% ease linear`, in the whole of each poster. Never more, and never nothing.
- **From one to the next:** 14 frames, `rows 8` or `9`, the bars in the colours of the coming poster.

## A whole one

```vs
# Five good minutes in the life of a coffee, on two posters. The cup is the letter O.
project "still hot" 1080x1350 @24
palette ink #141511, paper #f4f1e8, clay #e0502a, navy #15233f, sky #b9d6ea, sun #ffc22e
seed 5

def big(size):
  font "Anton"
  size size

# A cup from above, 470 across, all in greys: whoever uses it gives it its colours, or prints it.
def cup:
  rect 170 92 radius 46:
    fill none
    stroke #b4b4b4 34px
    pos 262px 0px
  ellipse 470 470:
    fill radial(white, #dedede 62%, #7c7c7c, x=34%, y=28%, r=84%)
  ellipse 396 396:
    fill linear(#4c4c4c, #c4c4c4, 60deg)
  ellipse 372 372:
    fill radial(#6a6a6a, #2b2b2b 55%, #101010, x=62%, y=68%, r=80%)
  path "M -128 -70 C -100 -130 -40 -156 16 -152":
    anchor origin
    fill none
    stroke #d8d8d8 13px
    cap round
    taper 60% 60%

def print(tone = paper):
  halftone 9px 32deg
  gradientmap ink, tone

# It turns in from edge on, and turns on like a clock.
def sticker(says, r = 130):
  star 20 r (r * 0.86):
    fill sun
    stroke sun (r * 0.08 * 1px)
    join round
    rotate 0deg -> 54deg ease linear over 72f
  text says:
    font "JetBrains Mono"
    size (r * 0.21 * 1px)
    color ink
    pos 0px (r * -0.42 * 1px)

def label(says, tint):
  text says:
    font "JetBrains Mono"
    size 26px
    color tint
    type over 8f cursor block

scene hot for 46f intent "one word, and one letter of it is the thing":
  bg clay
  zoom 260% -> 100% ease pro over 7f at 1f
  look 540px 560px -> 540px 675px ease pro over 7f at 1f
  zoom 100% -> 104% ease linear at 8f
  text "H":
    use big(760px)
    color paper
    pos 176px 420px
  text "T":
    use big(760px)
    color paper
    pos 900px 420px
  use cup:
    pos 520px 470px
    scale 92%
    rotate -20deg -> -14deg ease linear
    gradientmap #2a0f06, #7a3a1a 30%, #f2d9b8 70%, white
  text "TOO HOT TOO HOT":
    use big(300px)
    color alpha(paper, 0%)
    stroke paper 3px
    pos 700px 1010px -> 380px 1010px ease linear
  use label("DO NOT TOUCH YET", paper) at 9f:
    pin bottom left 60px 60px
  group at 8f:
    pos 850px 800px
    rotate 9deg
    in flip 5f ease linear
    zindex 1
    use sticker("WAIT")
    text "{:}":
      use big(96px)
      color ink
      pos 0px 14px
      count 300 -> 0 ease linear over 32f

scene cold for 60f intent "the same cup, an hour later: a print of itself, and the rings it has left" transition scramble 14f rows 9 bars navy, navy, navy, sky, sun:
  bg sky
  blur 14px -> 0px ease soft over 3f at 13f
  zoom 100% -> 104% ease linear
  each x, y, r, wait in 250px 820px 330 0f, 880px 1120px 380 5f, 330px 1240px 300 10f:
    ellipse r r at (20f + wait):
      fill none
      stroke alpha(clay, 70%) 15px
      taper 0% 45%
      wobble 6px 120px
      rotate rand(0deg, 360deg)
      pos x y
      in draw 5f
  text "C":
    use big(640px)
    color navy
    pos 170px 400px
  text "LD":
    use big(640px)
    color navy
    pos 800px 400px
  group:
    pos 452px 440px
    rotate -14deg -> -9deg ease linear
    use cup:
      scale 74%
      use print
  text "HOT":
    use big(560px)
    color alpha(navy, 0%)
    stroke navy 4px
    pos 540px 1000px
  use label("DRINK IT ANYWAY", navy) at 34f:
    pin bottom left 60px 60px
  group at 17f:
    pos 890px 800px
    rotate -8deg
    in flip 5f ease linear
    zindex 1
    use sticker("LATE BY")
    text "{:}":
      use big(96px)
      color ink
      pos 0px 14px
      count 0 -> 3590 ease linear over 42f
```

What to look at in it:

- **The cup is drawn once, in greys.** On the first poster a `gradientmap` gives it the colours of hot coffee, on the second `use print` makes a newspaper picture of it. So the thing is the same and everything about it has changed.
- **It takes the place of a letter:** as high as the capitals beside it, at the same distance, and a little over their edge.
- **Navy is listed three times** in the bars, so it is one long bar that all but fills the frame in the middle of the cut.
- **The numbers run.** They keep a poster alive that has nothing else to do, and tell the joke.

## More moves

**A wall of them.** One poster three times, each with a lean of its own, seen from close and then from afar. The sun comes in through a window that is not in the picture.

```vs-scene
bg #1d1a14
zoom 330% -> 100% ease pro over 6f
look 540px 560px -> 540px 675px ease pro over 6f
blur 0px -> 14px ease soft over 3f -> 0px ease soft over 3f
each lean, x, y in -1.5deg 540px 215px, 1deg 540px 675px, -0.6deg 540px 1135px:
  group:
    pos x y
    rotate lean
    panel 1040 436:
      fill clay
      text "HOT":
        use big(400px)
        color paper
        pos -190px 10px
      group:
        pos 320px -10px
        scale 62%
        rotate 44deg
        use cup:
          use print
rect 1200 1500:
  fill stripes(alpha(sun, 0%), alpha(sun, 34%), gap=520px, width=38%, angle=20deg) -> stripes(alpha(sun, 0%), alpha(sun, 34%), gap=520px, width=38%, angle=34deg) ease arrive over 30f
  blend multiply
```

**A picture that is eaten by its own print.** The dots of a darker drawing grow until they run together: rust, mould, shadow, night.

```vs-scene
bg paper
ellipse 700 700:  #body
  fill linear(#ff9a5c, clay, 60deg)
ellipse 700 700:
  fill linear(#ff9a5c, clay, 60deg)
group:
  mask body
  blend multiply
  halftone 17px 24deg
  rect 760 760:
    fill white
  ellipse 700 700:
    fill radial(black, #4a4a4a 45%, alpha(white, 0%), x=70%, y=72%, r=0%) -> radial(black, #4a4a4a 45%, alpha(white, 0%), x=70%, y=72%, r=70%) ease soft over 40f
  ellipse 700 700:
    fill radial(black, alpha(white, 0%), x=24%, y=30%, r=0%) -> radial(black, alpha(white, 0%), x=24%, y=30%, r=30%) ease soft over 34f at 8f
```

**Three changes of poster, three ways.** The first tears to the left, the second to the right, the third falls. The one that ends a loop is the other way round again.

```vs-top
scene one for 1s:
  bg clay
scene two for 1.5s transition scramble 14f rows 9 bars navy, navy, sky:
  bg sky
scene three for 1.5s transition scramble 0deg 14f rows 7 bars sun, sun, clay:
  bg sun
scene four for 1.5s transition scramble 90deg 14f rows 8 bars ink, ink, paper:
  bg ink
```

**One thing in two states** is swapped on a hard cut inside the poster: both drawings in one group, the group's `scale` or `rotate` moves through the swap, and the new one is stretched to the outline of the old one on that frame. Swap on the fastest frame.

## Where it goes wrong

- **It is flat.** Nothing has a light side, a printed surface or a shadow. Greys, a gradient from one side and a `halftone` cost four lines.
- **It has stopped.** After the stickers have landed there must be the camera, a clock, light, or type that is still being typed.
- **All cuts are the same cut.** Two alike are a style, the third is a template.
- **Small type touches things.** Look at one frame at full size and count the pixels: 30 to every edge, letter and sticker.
- **A sticker covers a letter that is needed.** It may lie over a corner, never over the bar of the T.
- **A thing in place of a letter is not read as that letter.** Round for O, upright for I, two legs for A, and as tall as the letters beside it. Two of them in one word look the same until the word has stood for half a second, and only then does one of them open, melt or fly off. Cover the other letters and ask whether it could still be one.
