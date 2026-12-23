# A product, without a cut

For a thing that is to be shown and wanted: a product, an app, a service, a launch. One clear background, one thing in the middle, no cut from the first frame to the last. What a cut would do, a turn does: everything becomes the next thing in the place where the last one stood.

## The plan of one

| Part | At 60 fps | What happens |
|---|---|---|
| A dot | 0 to 25 | the brand at its smallest. Smaller dots run round it and into it |
| The name | 25 to 75 | the letters come in from sides of their own, and the dot is one of their strokes, or their full stop |
| The thing | 75 to 145 | the dot turns edge on, and what opens on its other side is the product |
| Its card | from 105 | a card comes up behind it, with a name and one line |
| Its colours | 60 for each | thing, card and light change together, on the frame on which the thing is seen edge on |
| More of it | 60 to 90 for each | the card grows into a page, a screen, a price |
| The dot | the last 40 | everything closes into the dot of the first frame, so the piece runs in a loop |

Five to ten seconds. With less time leave parts out; do not make them shorter.

## In numbers

- **Something new** begins every 35 to 60 frames, always while the last thing is still settling. The longest rest is 25 frames, and in it the thing goes on turning.
- **The thing** takes 40% to 60% of the frame's width and stands a little above the middle. The card is 70% of the width.
- **Landing:** 24 to 30 frames, `ease arrive` or a spring. **Turning on:** a second, even step of 3 to 10 degrees in the same chain. **Leaving:** 5 to 18 frames, `ease depart`.
- **Type:** the name at 280 to 330 px, bold and tight. On the card two sizes, 90 px and 44 px. No other words.
- **Colour:** a background that is nearly white, ink, one grey, and the colour of the thing. That one lives in a palette name (`tint`), so that a single line changes the thing, its card and its light.
- **Light** comes from one side, for everything. The shadow under the card is wide and soft, and has a little of the card's colour in it.

## A whole one

```vs
# Hum, a small speaker. One scene and no cut: a dot, a word, the thing, its card, its other colour, and the dot again.
project "hum" 1080x1920 @60
palette ink #16181d, grey #7d8394, coral #ff5b2e, sea #1479d9, tint coral
let mid = 900px
mark word at 24f
mark thing at 76f
mark card at 104f
mark other at 164f
mark home at 226f

# A body is discs, one behind the other. The dots that ran round the mark are the holes in its face.
def speaker:
  repeat 16:
    ellipse 300 300:
      fill linear(mix(tint, white, 40%), tint 40%, mix(tint, ink, 55%), 62deg)
      pos 0px 0px ($i * -6px)
  group:
    pos 0px 0px -92px
    ellipse 300 300:
      fill radial(mix(tint, white, 34%), tint 60%, mix(tint, ink, 20%), x=36%, y=30%, r=78%)
    each r, n in 36px 8, 72px 16, 108px 24:
      ring r:
        repeat n:
          ellipse 13 13:
            fill mix(tint, ink, 78%)

scene hum for 4.4s intent "a dot becomes a speaker, and the speaker a dot":
  bg linear(white, #dfe3ee, 90deg)
  palette tint sea at other+9f

  # The word stands on one line, and the dot is its full stop.
  row gap 12px align baseline until thing:
    pos 540px mid
    each char, dx, dy in "h" -300px 0px, "u" 0px 260px, "m" 0px -260px stagger 2f at word:
      text char:
        size 300px
        weight 800
        color ink
        opacity 0% -> 100% over 4f
        pos dx dy -> 0px 0px ease arrive over 14f
        pos 0px 0px -> dot ease depart over 11f at 32f
        scale 100% -> 0% ease depart over 11f at 32f
    ellipse 72 72:  #stop
      fill none
  ellipse 200 200 until thing:  #dot
    fill tint
    pos 540px mid -> stop ease pro over 14f at word
    pos stop -> 540px mid ease pro over 14f at word+32f
    scale 0% -> 112% ease arrive over 14f -> 100% ease soft over 8f -> 36% ease pro over 14f
    scale 36% -> 100% ease pro over 14f at word+34f
    tilt 0deg 0deg -> 0deg 88deg ease depart over 5f at thing-5f
  ring 80px at 5f for 24f:
    pos 540px mid
    radius 80px -> 230px ease arrive over 12f -> 60px ease depart over 12f
    turn 0deg -> 140deg ease soft
    repeat 8:
      ellipse 26 26:
        fill ink

  # The card comes up behind the thing, and in the end it is as round as the dot.
  group at card until home+17f:
    pos 540px mid
    scale 24% -> 107% ease arrive over 14f -> 100% ease soft over 30f
    rotate 14deg -> 0deg ease spring(0.36) over 54f
    panel 760 1040 radius 72:
      fill white
      shadow #2a355033 120px 0px 64px
      size 760px 1040px -> 200px 200px ease pro over 18f at home
      radius 72px -> 100px ease pro over 18f at home
      rect 680 720 radius 46:
        fill linear(mix(tint, white, 84%), mix(tint, white, 40%), 90deg)
        pos 0px -120px -> 0px 0px ease pro over 18f at home
        size 680px 720px -> 200px 200px ease pro over 18f at home
        radius 46px -> 100px ease pro over 18f at home
      stack gap 10px align start at 20f until home+6f:
        pin bottom left 58px 62px
        text "hum":
          size 92px
          weight 800
          color ink
          in rise 10f
          out fade 6f
        text "fills a room, fits a hand" at 5f:
          size 44px
          weight 500
          color grey
          in rise 10f
          out fade 6f

  # The dot has turned edge on, and what opens on the other side has a body. It never quite stops turning.
  use speaker at thing until home+17f:
    zindex 1
    pos 540px mid
    pos 540px mid -> 540px (mid - 120px) ease pro over 14f at card
    pos 540px (mid - 120px) -> 540px mid ease pro over 18f at home
    scale 67% -> 170% ease spring(0.5) over 26f -> 150% ease soft over 14f
    scale 150% -> 67% ease pro over 18f at home
    tilt 0deg -86deg -> 12deg 26deg ease arrive over 26f -> 12deg 40deg ease linear over 60f
    tilt 12deg 40deg -> 12deg 386deg ease pro over 28f -> 12deg 396deg ease linear over 32f at other
    tilt 12deg 396deg -> 0deg 360deg ease pro over 18f at home
  ellipse 200 200 at home+16f:
    fill tint
    zindex 2
    pos 540px mid
    scale 100% -> 0% ease depart over 12f at 8f
```

What to look at in it:

- **The full stop is the dot.** An ellipse without a fill stands at the end of the `row` and holds the place; the dot goes to it by its name, wherever the word ends.
- **Thing for thing:** the dot turns edge on in 5 frames, and on the next frame the speaker goes on from its other edge. No fade is in it, and nobody sees that there are two.
- **Two steps in every chain:** a fast one that lands, and a slow, even one that goes on until the next thing happens.
- **The change of colour** has no time of its own. `palette tint sea at other+9f` is the frame on which the speaker is edge on.
- **The way home** is one move: the panel's `size` and `radius`, the box in it, the speaker's `scale` and place, all with the same easing over the same 18 frames.

## More moves

**Several colours,** each on a turn of its own, with dots under the card that say which one it is. The ring goes from dot to dot, and there it takes the new colour.

```vs-scene
palette tint sea at 40f
palette tint #ffb52e at 100f
rect 560 760 radius 90:
  fill linear(mix(tint, white, 30%), tint, mix(tint, ink, 40%), 30deg)
  pos 540px 800px
  tilt 0deg 0deg -> 0deg 180deg ease pro over 28f -> 0deg 186deg ease linear over 32f at 26f
  tilt 0deg 186deg -> 0deg 360deg ease pro over 28f -> 0deg 366deg ease linear over 32f at 86f
row gap 60px:  #dots
  pos 540px 1330px
  each hue in coral, sea, #ffb52e:  #dot
    ellipse 44 44:
      fill hue
ellipse 80 80:
  fill none
  stroke tint 7px
  pos dot.1 -> dot.2 ease pro over 20f -> hold 40f -> dot.3 ease pro over 20f at 30f
```

**A window that opens until it is the page.** One panel is both. What is on the page comes up from behind its own edge, line after line, and the button is as large as its word.

```vs-scene
panel 520 520 radius 80:  #page
  fill tint
  size 520px 520px -> 1080px 1920px ease pro over 30f at 20f
  radius 80px -> 0px ease pro over 30f at 20f
  stack gap 24px align start at 40f:
    pin left 90px
    each line in "Twelve hours", "of sound,", "one charge.":
      text line:
        size 130px
        weight 800
        color white
        tracking -4px
        in rise 12f at ($i * 3f)
    panel hug 56px 34px radius 70:
      fill white
      pos 0px 40px
      in pop 14f at 14f
      text "Hear it":
        size 58px
        weight 700
        color ink
```

**It is dropped, and it bounces.** The way down is `fall`, the way up `toss`. Its mirror image comes up out of the floor to meet it: the gap between them is twice the height, with the same easings.

```vs-scene
bg linear(white, #dfe3ee, 90deg)
group:
  pos 540px 200px -> 540px 1100px ease fall over 22f -> 540px 900px ease toss over 12f -> 540px 1100px ease fall over 12f -> 540px 1060px ease toss over 6f -> 540px 1100px ease fall over 6f
  reflect 1804px 30% -> 4px 30% ease fall over 22f -> 404px 30% ease toss over 12f -> 4px 30% ease fall over 12f -> 84px 30% ease toss over 6f -> 4px 30% ease fall over 6f
  use speaker:
    tilt 18deg 52deg -> 12deg 24deg ease linear over 46f -> 12deg 34deg ease arriveSoft over 60f
```

**A body from the lathe:** discs lying one on the other, and the width of each is a sum. A bottle, a vase, a lamp, a wheel and a dial are all made like that. Light that comes from the side is one gradient, the same for every disc. Look down on them by 25 degrees or more, or you see between them.

```vs-scene
group:
  tilt 64deg 0deg -> 52deg 0deg ease linear
  repeat 130:
    ellipse (110 + 90 * (1 + cos(clamp(($t - 0.5) * 3.4, 0, 1) * 180))) (110 + 90 * (1 + cos(clamp(($t - 0.5) * 3.4, 0, 1) * 180))):
      fill linear(mix(tint, ink, 30%), mix(tint, white, 55%) 26%, tint 48%, mix(tint, ink, 55%), 0deg)
      pos 0px 0px (400px - $i * 6px)
```

**A phone** is ten round rects, 4 px apart, with the picture on the last. It turns by 20 to 30 degrees and never to its back.

```vs-scene
group:
  tilt 6deg -34deg -> 6deg -16deg ease arrive over 30f -> 6deg -10deg ease linear over 60f
  repeat 10:
    rect 420 860 radius 70:
      fill linear(#3a3f4a, #12141a, 30deg)
      pos 0px 0px ($i * -4px)
  panel 392 832 radius 58:
    fill ink
    pos 0px 0px -40px
    image pic:
      size 100% 100%
```

## Where it goes wrong

- **It fades.** A thing that dissolves into another is two pictures. Turn it, close it, grow it, put one behind the other.
- **It stops.** After every landing there is a slow step, or the piece is a row of stills.
- **Two of the thing** are in the picture for a moment. Take the first one away a frame earlier.
- **A body made of discs** falls apart into its discs when it is seen from the side. It passes that angle at full speed, between two frames, and never rests near it.
- **Dots that turn fast stand still or run backwards:** a dot must not go half the way to its neighbour in one frame. With 10 dots that is 18 degrees.
- **The words come last,** and are gone before they are read. Put them on the card while it still grows, and leave them 0.6 seconds a word.
- **The first and the last frame** differ by a few pixels, and the loop jumps. Look at both, large.
