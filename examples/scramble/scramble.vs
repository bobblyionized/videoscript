# Ten good minutes in the life of a pear, on four posters. The pear is the letter O, and an orange sticker says how long it still has.
project "ten good minutes" 1080x1350 @24
palette ink #141511, paper #f6f6ef, lime #cbe84f, leaf #2f7d4a, sun #ffb800, flame #ff4f1f, plum #3a1238, blush #f4b6cf, earth #1d130c
seed 7
expect fonts <= 2
expect still <= 0.5s
include "pear.vs"

def big(size):
  font "Anton"
  size size

# How a sticker comes: it turns in from edge on, by as much on every frame, and is a little too large when it is there.
def turned(x, y):
  tilt x y -> 0deg 0deg ease linear over 4f
  scale 88% -> 107% ease linear over 4f -> 100% ease soft over 3f

# It turns on like a clock.
def sticker(says, r = 100):
  star 20 r (r * 0.86):
    fill flame
    stroke flame (r * 0.08 * 1px)
    join round
    rotate 0deg -> 54deg ease linear over 72f
  text says:
    font "JetBrains Mono"
    size (r * 0.21 * 1px)
    color paper
    pos 0px (r * -0.4 * 1px)

def small(says, tint):
  text says:
    font "JetBrains Mono"
    size 25px
    color tint
    type over 8f cursor block

# One day on the wall. The sun goes over it in broad stripes.
def day(back, fore, lean, tone = paper, noon = 1f, letter = 0f, nod = 0f, bow = 0deg):
  panel 1004 344 radius 34:
    fill back
    rect 1700 1100:
      fill stripes(alpha(white, 0%), alpha(white, 24%), gap=430px, width=44%, angle=64deg, phase=0) -> stripes(alpha(white, 0%), alpha(white, 24%), gap=430px, width=44%, angle=26deg, phase=1.3) ease arriveSoft over 16f -> stripes(alpha(white, 0%), alpha(white, 24%), gap=430px, width=44%, angle=2deg, phase=2) ease linear over 30f at noon
    row gap 8px:
      text "N":
        use big(318px)
        color fore
      rect 190 290:
        fill none
      text "T YET":
        use big(318px)
        color fore
        each letter stagger letter:
          opacity 100%
  # It stands on its foot, and rocks there: over, back past where it stood, and home.
  group:
    pos -211px 142px
    rotate lean -> (lean + bow) ease arriveSoft over 3f -> (lean - bow * 0.35) ease soft over 5f -> (lean + bow * 0.12) ease soft over 4f -> lean ease soft over 4f at nod
    use pear(stem=#8a8a8a):
      halftone 9px 32deg
      gradientmap ink, tone
      pos 0px -186px
      scale 74%

scene yet for 47f:
  expect text readable
  note "close on one word of a poster" at 0f
  note "the wall says it three times, and the sun goes over it" at 19f
  bg ink
  use day(lime, ink, -8deg, nod=17f, bow=13deg):
    pos 540px 325px
  use day(leaf, lime, 3deg, noon=2f, letter=1f, nod=20f, bow=-9deg):
    pos 540px 697px
  use day(paper, leaf, 9deg, #ffe27a, noon=3f, letter=1f, nod=24f, bow=-16deg):
    pos 540px 1069px
  each left, y, lean in "72 H" 443px 9deg, "48 H" 806px -7deg, "24 H" 1164px 14deg:
    group at (3f + $i * 2f):
      pos 952px y
      rotate lean
      use turned(0deg, 84deg)
      zindex 1
      use sticker("RIPE IN")
      text left:
        use big(82px)
        color paper
        pos 0px 12px
        in uncover ink 2f by letter stagger 2f at 2f
  use small("WINDOW SIDE", paper) at 8f:
    pin bottom left 48px 48px
  use small("DO NOT SQUEEZE", paper) at 6f:
    pin bottom right 48px 48px
  look 330px 330px -> 540px 675px ease pro over 6f at 1f
  zoom 330% -> 100% ease pro over 6f -> 103% ease linear over 40f at 1f
  blur 0px -> 16px over 1f -> hold 4f -> 0px over 1f at 1f

scene now for 64f transition scramble 14f rows 9 bars sun, ink, leaf:
  expect text readable
  note "only the pear, in colour at last" at 14f
  note "the word comes behind it, and the ten minutes run" at 30f
  note "time is up: a brown spot" at 43f
  bg paper
  blur 14px -> 0px ease soft over 3f at 13f
  zoom 100% -> 104% ease linear
  repeat 7 at (21f + $i * 1f):
    line ($i * 180) 0 ($i * 180) 1350:
      stroke #d5d5c6 2px
      in draw 8f
  repeat 8 at (22f + $i * 1f):
    line 0 ($i * 180 + 45) 1080 ($i * 180 + 45):
      stroke #d5d5c6 2px
      in draw 8f
  repeat 6 at (18f + $i * 1f):
    text "NOW NOW NOW":
      use big(236px)
      color alpha(ink, 0%)
      stroke ink 3px
      # They stop with the clock, and take a moment for it.
      pos (540px + if($i > 2, 1, -1) * 40px) (118px + $i * 223px) -> (540px - if($i > 2, 1, -1) * 40px) (118px + $i * 223px) ease linear over (18f - $i * 1f) -> (540px - if($i > 2, 1, -1) * 50px) (118px + $i * 223px) ease toss over 6f
  text "N" at 15f:
    use big(640px)
    color ink
    pos 190px 690px
  text "W" at 17f:
    use big(640px)
    color ink
    pos 806px 690px
  # It fills out while its minutes run, and the window goes across its belly.
  group:  #fruit
    pos 520px 1094px
    rotate -2deg -> 2deg ease linear over 36f -> -1deg ease arrive over 2f -> 0deg ease spring.stiff over 14f
    scale 96% -> 101% ease linear over 36f -> 105% 94% ease arrive over 2f -> 100% ease spring.stiff over 14f
    group:
      pos 0px -394px
      scale 158%
      gradientmap #2a1200, #c06000 24%, #ffb800 52%, #ffe26a 80%, #fffdf0 -> #1f0d02, #8a4a10 24%, #d2902a 52%, #e6bd62 80%, #f3e2b0 ease soft over 8f at 37f
      use pear(ripe, glide=18px)
      use printed(ripe, 74%, 15px, 22f, soft=1, burst=36f)
  # The knock at zero goes through the sticker as well.
  group at 18f:
    pos 812px 330px
    rotate 9deg -> 16deg ease arrive over 1f -> 9deg ease spring.stiff over 9f at 18f
    zindex 1
    group:
      use turned(84deg, 0deg)
      scale 100% -> 107% ease arrive over 1f -> 100% ease spring.stiff over 9f at 18f
      use sticker("RIPE FOR", r=150)
      text "{:}":
        use big(108px)
        color paper
        pos 0px 14px
        count 600 -> 0 ease linear over 18f

# A stem that goes limp: four pieces, each hanging on the one before it, so it bends and does not tip over like a stick. It falls a little too far. Each is bent by 12 degrees itself, half way between how it stands and how it hangs, so that no corners show in either.
def bend(when):
  rotate 5deg -> 30deg ease pro over 6f -> 15deg ease soft over 5f -> 19deg ease soft over 5f at when

def piece(tint, wide, aside):
  path "M 0 0 Q 0 -13 2.7 -25.8":
    fill none
    stroke tint wide
    cap round
    anchor origin
    pos aside 0px

def limp(when, tint, wide, aside = 0px):
  group:
    use bend(when)
    use piece(tint, wide, aside)
    group:
      pos 2.7px -25.8px
      use bend(when + 1f)
      use piece(tint, wide * 0.92, aside)
      group:
        pos 2.7px -25.8px
        use bend(when + 2f)
        use piece(tint, wide * 0.84, aside)
        group:
          pos 2.7px -25.8px
          use bend(when + 3f)
          use piece(tint, wide * 0.76, aside)

# One of two that have waited too long: it stands there for a moment, and then it gives way. Both drawings of it stand on the same foot and sink with the same group. They change places on the last frame of the fall, when that goes the fastest.
def slump(when, own):
  group:
    pos 6px -512px -> 14px -352px ease depart over 5f -> 14px -386px ease soft over 5f -> 14px -354px ease linear over 24f at when
    use limp(when + 2f, #96502f, 21px)
    use limp(when + 2f, #c08a5c, 5px, -4px)
  group:
    scale 100% -> 110% 68% ease depart over 5f -> 106% 75% ease soft over 5f -> 111% 69% ease linear over 24f at when
    group until (when + 4f):
      pos 0px -262px
      scale 104%
      use pear(ripe, shine=0%, bruises=3, old=3, stalks=0, own=own):
        gradientmap #1b0718, #5b2440 30%, #b0622d 62%, #f7c27a -> #1b0718, #552040 30%, #a5562d 62%, #f2b67a over 4f at when
    group at (when + 4f):
      pos 0px -262px
      scale 88% 127%
      gradientmap #1b0718, #552040 30%, #a5562d 62%, #f2b67a -> #1b0718, #471a38 30%, #8a4428 62%, #dc9c68 ease linear over 20f
      use pear(gone, shine=0%, specks=40, bruises=8, old=3, stalks=0, own=own)
      use printed(gone, 82%, 21px, 5f)

# A fly comes in a wide bow and goes on in a narrow one, as something at the end of an arm that turns: so it always looks where it goes. What it leaves behind are dots.
def flight(wide, narrow, first, last, lands, home):
  ellipse 7 7:
    fill blush
    pos tail
    motionblur off
    echo 12 every 1f fade 100%
  group:
    rotate first -> last ease linear over 6f
    group:
      pos (wide + narrow) 0px
      rotate 0deg -> lands ease toss over home at 6f
      group:
        pos (narrow * -1) 0px
        rotate 180deg
        scale 76%
        group:  #tail
          pos 0px 36px
        use fly(6f + home)

scene late for 63f transition scramble 17f rows 8 bars plum, plum, plum, plum, plum, plum, plum, blush:
  expect text readable
  note "two of them, still standing" at 18f
  note "too late, both of them" at 42f
  bg plum
  blur 14px -> 0px ease soft over 3f at 16f
  zoom 100% -> 104% ease linear
  text "T":
    use big(724px)
    color blush
    pos 200px 356px
  text "LATE":
    use big(590px)
    color blush
    pos 536px 976px
  use slump(20f, 0):
    pos 488px 667px
  use slump(25f, 3000):
    pos 850px 667px
  use small("YOU JUST MISSED IT", blush) at 15f:
    pin bottom left 64px 50px
  group at 17f:
    pos 694px 138px
    rotate -8deg
    use turned(0deg, -84deg)
    zindex 1
    use sticker("OVER BY", r=116)
    text "{} MIN":
      use big(72px)
      color paper
      pos 0px 12px
      count 0 -> 14 ease linear over 46f
  # One comes down, walks a few steps and stops. The other cannot make up its mind.
  use flight(300px, 80px, -20deg, 40deg, -120deg, 6f) at 27f:
    pos 268px -41px -> 277px -39px ease soft over 2f -> hold 2f -> 289px -37px ease soft over 3f at 15f
    zindex 1
  use flight(260px, 75px, 40deg, 100deg, -560deg, 28f) at 31f:
    pos 1003px -180px
    zindex 1

# What a pip and its leaves are coloured with. In print they stay as they are drawn.
def fresh:
  gradientmap #0b2413, #1d6233 45%, #37913f 82%, #6fbf55

def brown:
  gradientmap #0d0705, #3b2114 26%, #8a5a33 60%, #f3d9b0

# How a letter comes: stamped, too large for a moment.
def stamped(full = 100%):
  scale (full * 1.24) -> full ease arrive over 4f

# It falls like something out of a tree. First come the four colours, and then the word is set, one letter after the other, before anything else happens: a pip is an O only for somebody who reads it as one.
scene soon for 62f transition scramble 90deg 14f rows 8 bars sun, leaf, lime:
  expect text readable
  note "what is left of it is the next one" at 22f
  note "it needs a little more room, and the years run" at 44f
  bg earth
  blur 14px -> 0px ease soft over 3f at 13f
  zoom 100% -> 104% ease linear
  each word, back, fore, x, y, lean, jump in "S" lime ink 283px 350px -7deg -42px, " " paper ink 797px 350px 2deg -8px, " " sun ink 283px 1000px 0deg 0px, "N" leaf lime 797px 1000px 0deg 0px:
    panel 490 626 radius 34:
      fill back
      pos x y -> x (y + jump) ease spring.stiff over 14f -> x (y + jump * 1.5) ease linear over 20f at 30f
      rotate 0deg -> lean ease spring.stiff over 14f -> (lean * 1.3) ease linear over 20f at 30f
      text word at (13f + $i * 2f):
        use big(590px)
        color fore
        use stamped
  # The second O. It is slower to come up.
  group at 15f:
    pos 797px 356px -> 797px 348px ease spring.stiff over 14f -> 797px 344px ease linear over 20f at 15f
    use stamped(134%)
    use sprout(brown, fresh, split=20f, tall=50%)
  # The third letter lifts the first one off its panel, and opens its leaves in the gap.
  group at 17f:
    pos 283px 1006px
    use stamped(134%)
    use sprout(brown, fresh, split=6f)
  group at 22f:
    pos 934px 672px
    rotate 9deg
    use turned(-84deg, 0deg)
    zindex 1
    use sticker("YEARS TO GO", r=122)
    text "{}":
      use big(104px)
      color paper
      figures tabular
      pos 0px 22px
      count 7 -> 0 ease linear over 19f at 4f

# The last frame is the first one.
scene again for 15f transition scramble 0deg 14f rows 9 bars paper, ink, leaf:
  bg ink
  use day(lime, ink, -8deg, noon=14f):
    pos 540px 325px
  use day(leaf, lime, 3deg, noon=14f):
    pos 540px 697px
  look 330px 330px
  zoom 330%
