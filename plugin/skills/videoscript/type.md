# Type in space

For a sentence, a question, a quote, a title, an idea: the words are the pictures. Now they fill the frame, now one line stands small on much paper, and the camera goes from one to the other as through a place. It is made at 24 pictures a second and looks like something from a drawing table, not from a program.

## The plan of one

| Part | At 24 fps | What happens |
|---|---|---|
| Three slaps | 1 frame each | a scrawl, a word that fills the frame, a colour. Nobody can read them, everybody looks |
| The hook | 40 to 50 | the camera runs over huge words, one after the other; then the whole sentence stands there small, word by word |
| It becomes a place | 45 to 60 | the words leave their line for places near and far, and the camera goes round them |
| Something that has rules | 60 to 180 | a wheel, a row, a machine: one thing moves through it on the beat, and at every stop something changes |
| The dark | 30 to 60 | the light goes, and one word is left; or the same thing is seen once more in other colours |
| One letter, one picture | 4 to 12 each | the answer is spelled out, every letter with a drawing of its own |
| The end | 20 to 30 | small and quiet. The last frame has something of the first |

Ten to twenty seconds. What the piece says must be in how it moves: if a word says softer, that picture is softer than the one before.

## In numbers

- **Two sizes:** about 4% of the frame's height and 35% to 50% of it. Nothing between them. The small one is semibold, the huge one bold with the letters set close.
- **Tempo 120:** a beat is 12 frames. Cuts are on beats, words come every 3 to 5 frames, landings are on a beat to the frame.
- **Colour:** ink, paper, and one that means something. All others belong to one part of the piece and go when it goes.
- **Depth:** `lens 30`, words between 300 px in front of the paper and 700 px behind it, the camera turned by 10 to 20 degrees.
- **The paper is paper:** `paper(paper, amount=60%)`, and `grain 4%` over all.
- **Rests:** at most half a second, and a line that boils, a camera that drifts by 5% or a clock is in it.

## A whole one

```vs
# A sentence about the space between words: first so near that one word fills the frame, then small on much paper, then one word in the dark.
project "room" 1440x1080 @24
palette ink #141414, paper #f1efeb, signal #f0391d, night #100d14
tempo 120
lens 30
seed 4
grain 4%

def small:
  weight 600
  size 46px
  tracking -0.6px

def huge:
  weight 800
  size 380px
  tracking -15px
  color ink

scene near for 18f intent "close and fast: from word to word":
  bg paper(paper, amount=60%)
  look w1 -> w2 ease pro over 5f -> hold 1f -> w3 ease pro over 4f at 4f
  zoom 108% -> 100% ease linear
  row gap 110px align baseline:
    text "there":  #w1
      use huge
    text "is" at 4f:  #w2
      use huge
    text "room" at 9f:  #w3
      use huge
      in uncover ink 5f
  each y in -152px, 152px:
    line -4000 0 4000 0:
      stroke signal 2px
      dash 16px 12px
      pos w2 0px y

scene line for 46f intent "all of it, small on much paper; then it takes the room it speaks of":
  bg paper(paper, amount=60%)
  zoom 92% -> 100% ease linear
  orbit 0deg 0deg -> -14deg 6deg ease pro over 24f at 22f
  text "there is room between words.":  #said
    use small
    color ink
    each word:
      opacity if($i == 0, 100%, 0%) -> 100% over 2f at ($i * 3f)
      pos 0px (min($i, 1) * 10px) -> 0px 0px ease arrive over 4f at ($i * 3f)
      pos 0px 0px 0px -> pick($i, -330px, 90px, 0px, 60px, 330px) pick($i, -210px, -330px, 0px, 300px, 170px) pick($i, 500px, -300px, 0px, 700px, -200px) ease pro over 20f at 24f
  ellipse 150 84 at 18f:
    fill none
    stroke signal 5px
    taper 0% 30%
    wobble 7px 80px every 2f
    pos said.3
    in draw 5f

scene dark for 40f intent "the light goes, and one word is left; now it has all the room there is":
  bg night
  text "there is room between words.":  #left
    use small
    color night
    each word:
      opacity if($i == 2, 100%, 0%)
  # Dark all over, with a hole of light that closes on the word.
  rect 2600 2600 until 17f:
    fill radial(paper, paper 58%, alpha(paper, 0%), r=60%) -> radial(paper, paper 58%, alpha(paper, 0%), r=9%) ease pro over 14f -> radial(paper, paper 58%, alpha(paper, 0%), r=0%) ease linear over 3f
    pos left.3
    zindex -1
    grit 100% 3px
  text "room" at 15f:
    use small
    color white
    pos left.3 -> 50% 50% ease arriveSoft over 22f at 4f
    scale 100% -> 180% ease arriveSoft over 22f at 4f
    each letter:
      pos 0px 0px -> (($i - 1.5) * 170px) 0px ease arriveSoft over 22f at 4f
```

What to look at in it:

- **The camera stops at each word** for one frame at least. A word that is passed at full speed was never there.
- **The sentence stands in the same place** in all of it: when the paper goes dark, the words are where they were, and only one of them has a colour that can be seen.
- **The mark round the word** goes along when the words leave their line, since its place is the word's name.
- **It does what it says.** The letters of the last word move apart: now it has room.

## More moves

**A signature** is drawn, and eaten from where it began.

```vs-scene
path "M 0 120 C 60 -40 130 -30 120 60 C 112 140 60 150 78 70 C 100 -20 210 -10 200 70 C 194 120 250 130 280 60 C 300 10 340 20 330 70 C 322 120 380 110 430 40":
  fill none
  stroke ink 7px
  cap round
  taper 10% 35%
  trim 0% 0% -> 0% 100% ease soft over 7f -> hold 4f -> 100% 100% ease soft over 7f
  scale 220%
```

**Something hops from place to place.** Its way across is that of the group, and even; up it goes with `toss`, down with `fall`. So the way is a real arc, and it lands on the beat. The tail is thirty copies, each a tenth of a frame older, made into one soft picture.

```vs-scene
bg paper(paper, amount=60%)
ring 430 face camera:
  pos 50% 58%
  tilt 72deg 0deg
  turn 0deg -> -30deg ease linear
  repeat 9:  #seat
    rect 96 130 radius 10:
      fill signal
group:
  pos seat.4 0px -96px -> seat.5 0px -96px ease linear over 12f -> seat.6 0px -96px ease linear over 12f -> seat.7 0px -96px ease linear over 12f
  group:
    opacity 50%
    blur 6px
    ellipse 60 60:
      fill ink
      pos ball
      echo 30 every 0.1f fade 100% taper 80%
  ellipse 60 60:  #ball
    fill ink
    pos 0px 0px -> 0px -190px ease toss over 6f -> 0px 0px ease fall over 6f loop times 3
each goal in seat.5, seat.6, seat.7:
  burst 9 50 96 at (12f + $i * 12f) for 4f:
    stroke ink 6px
    cap round
    pos goal 0px -70px
    trim 0% 0% -> 40% 100% ease arrive over 2f -> 100% 100% over 2f
```

**Seen as heat.** Whatever is drawn in greys can be looked at through another pair of eyes for a moment. The heat rises, because the hot colours start at the white end of the map and come down.

```vs-scene
bg night
group:
  gradientmap #0b0614, #34106b 60%, #8e1569 80%, #d8232c 90%, #ff6a13 95%, #fff6d8 -> #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 72%, #fff6d8 ease soft over 14f at 6f
  ellipse 980 760:
    fill radial(#c4c4c4, #6a6a6a 60%, #1c1c1c, x=44%, y=24%, r=70%)
    pos 0px 560px
  rect 170 300 radius 70:
    fill linear(#a8a8a8, #3c3c3c, 0deg)
    pos 0px 170px
  ellipse 380 480:
    fill radial(white, #b0b0b0 48%, #2e2e2e, x=40%, y=34%, r=74%)
    pos 0px -60px
```

**A thing becomes the next picture.** It swells until it is the ground of the next scene, and the cut falls on the frame on which it would have covered everything.

```vs-top
scene before for 1s:
  bg paper(paper, amount=60%)
  ellipse 120 120:
    fill night
    pos 960px 300px -> 50% 50% ease pro over 10f
    scale 100% -> 70% ease soft over 4f -> 1700% ease depart over 10f at 10f
scene after for 1.5s:
  bg night
  text "quiet":
    use small
    color paper
    in focus 8f
```

**Three slaps:** `bg signal at 1f`, `bg ink at 2f`, `bg paper at 3f`, and in each of these frames one thing, `for 1f`, that touches at least two edges of the picture.

## Where it goes wrong

- **It is a list of words on slides.** Something has to go through all of it: a ball, a line, a place that stays when everything round it changes.
- **Middle sizes.** Type of a tenth of the frame's height is neither a picture nor a whisper.
- **The words float in, in turn, all alike.** Give each a reason: this one is typed, that one falls out of the line, that one was there all along and gets its light.
- **The camera moves, and there is nothing near it.** Depth is seen in what passes in front. Put a word, a line or a blurred thing between the lens and the paper.
- **A hit that is smeared.** What lands arrives half a frame early and rests for a frame, `hold 1f`.
- **A cut that carries nothing over.** Give the two pictures one thing in the same place: a line at the same height, the ball, the word.
