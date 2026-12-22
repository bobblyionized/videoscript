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

# What is only printed has black dots on paper. What is alive is in full colour.
def print:
  halftone 9px 32deg
  gradientmap ink, paper

# It turns in from edge on, and turns on like a clock.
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
    type over 10f cursor block

# One day on the wall. The sun goes over it in broad stripes.
def day(back, fore, lean, noon = 1f, letter = 0f):
  panel 1004 356 radius 34:
    fill back
    rect 1700 1100:
      fill stripes(alpha(white, 0%), alpha(white, 24%), gap=430px, width=44%, angle=64deg, phase=0) -> stripes(alpha(white, 0%), alpha(white, 24%), gap=430px, width=44%, angle=18deg, phase=1.6) ease arriveSoft over 34f at noon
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
  use pear(stem=#8a8a8a):
    use print
    pos -211px -44px
    scale 74%
    rotate lean

scene yet for 61f:
  expect text readable
  note "close on one word of a poster" at 0f
  note "the wall says it three times, and the sun goes over it" at 24f
  bg ink
  use day(lime, ink, -4deg):
    pos 540px 325px
  use day(leaf, lime, 0deg, letter=1f) at 2f:
    pos 540px 711px
  use day(paper, leaf, 4deg, letter=1f) at 3f:
    pos 540px 1097px
  each left, y in "72 H" 132px, "48 H" 518px, "24 H" 904px:
    group at (3f + $i * 2f):
      pos 952px y
      rotate 9deg
      in flip 4f
      zindex 1
      use sticker("RIPE IN")
      text left:
        use big(82px)
        color paper
        pos 0px 12px
        in uncover ink 3f by letter stagger 1f at 2f
  use small("BOWL 1, WINDOW SIDE", paper) at 9f:
    pin bottom left 44px 26px
  use small("DO NOT SQUEEZE", paper) at 13f:
    pin bottom right 44px 26px
  look 330px 330px -> 540px 675px ease pro over 6f at 1f
  zoom 330% -> 100% ease pro over 6f -> 103% ease linear over 54f at 1f
  blur 0px -> 16px over 1f -> hold 4f -> 0px over 1f at 1f

scene now for 78f transition scramble 14f rows 9 bars sun, ink, leaf:
  expect text readable
  note "only the pear, in colour at last" at 14f
  note "the word comes behind it, and the ten minutes run" at 34f
  note "time is up: a brown spot" at 56f
  bg paper
  blur 14px -> 0px ease soft over 3f at 13f
  zoom 100% -> 104% ease linear over 50f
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
      pos (540px + if($i > 2, 1, -1) * 40px) (118px + $i * 223px) -> (540px - if($i > 2, 1, -1) * 40px) (118px + $i * 223px) ease linear over (32f - $i * 1f)
  text "N" at 15f:
    use big(640px)
    color ink
    pos 190px 690px
  text "W" at 17f:
    use big(640px)
    color ink
    pos 806px 690px
  group:  #fruit
    pos 520px 1094px
    scale 100% -> 104% 95% ease arrive over 2f -> 100% ease spring.stiff over 12f at 50f
    use pear(ripe, dots=88%, print=26f):
      pos 0px -394px
      scale 158%
      gradientmap #2a1200, #c06000 24%, #ffb800 52%, #ffe26a 80%, #fffdf0 -> #1f0d02, #8a4a10 24%, #d2902a 52%, #e6bd62 80%, #f3e2b0 ease soft over 8f at 51f
    each x, y, r, wait in 48 -178 236 0f, -118 -96 104 3f, 150 -300 74 5f:
      ellipse r (r * 0.78) at (50f + wait):
        fill radial(#4a1e09, #5c2a0d 58%, #8a4a18 82%, alpha(#8a4a18, 0%))
        wobble (r * 0.09 * 1px) (r * 0.7 * 1px)
        pos (x * 1px) (y * 1px)
        rotate rand(-30deg, 10deg)
        in pop 6f
  group at 18f:
    pos 812px 330px
    rotate 9deg
    in flip 4f
    zindex 1
    use sticker("RIPE FOR", r=150)
    text "{:}":
      use big(108px)
      color paper
      pos 0px 14px
      count 600 -> 0 ease linear over 32f

# One of two that have waited too long: it stands there for a moment, and then it does not.
def slump(when, own):
  group:
    scale 100% -> 108% 74% ease depart over 3f -> 100% ease spring.wobbly over 20f at when
    group until (when + 3f):
      pos 0px -262px
      scale 104%
      use pear(ripe, shine=0%, bruises=3, stem=#8a8a8a, own=own):
        gradientmap #1b0718, #5b2440 30%, #b0622d 62%, #f7c27a
    group at (when + 3f):
      pos 0px -196px
      scale 94%
      use pear(gone, shine=0%, specks=40, bruises=7, lift=38px, stem=#8a8a8a, own=own):
        gradientmap #1b0718, #5b2440 30%, #a0522d 62%, #f0b27a

# A fly goes round in a lying eight, and leaves dots behind it.
def fly(wide, high, round):
  ellipse 8 8:
    fill blush
    sway pos wide 0px every round
    sway pos 0px high every (round / 2)
    echo 14 every 1f fade 70%
  group:
    sway pos wide 0px every round
    sway pos 0px high every (round / 2)
    each side in -1, 1:
      ellipse 32 16:
        fill alpha(white, 75%)
        pos (side * 12px) -12px
        rotate (side * -38deg)
    ellipse 28 22:
      fill paper

scene late for 71f transition scramble 17f rows 8 bars plum, plum, plum, plum, plum, plum, flame:
  expect text readable
  note "two of them, still standing" at 17f
  note "too late, both of them" at 44f
  bg plum
  blur 14px -> 0px ease soft over 3f at 16f
  zoom 100% -> 104% ease linear
  text "T":
    use big(740px)
    color blush
    pos 192px 372px
  text "LATE":
    use big(604px)
    color blush
    pos 540px 1010px
  use slump(20f, 0):
    pos 488px 690px
  use slump(26f, 5000):
    pos 852px 690px
  use fly(170px, 46px, 34f) at 24f:
    pos 500px 236px
  use fly(120px, 60px, 26f) at 31f:
    pos 862px 214px
  use small("YOU JUST MISSED IT", blush) at 22f:
    pin bottom left 56px 22px
  group at 30f:
    pos 690px 165px
    rotate -8deg
    in flip 4f
    zindex 1
    use sticker("OVER BY", r=120)
    text "{} MIN":
      use big(72px)
      color paper
      pos 0px 12px
      count 0 -> 14 ease linear over 40f

def green:
  gradientmap #0e2a17, #3f8f3a 40%, #cfe86a 85%, #f4ffd0

scene soon for 74f transition scramble 14f rows 9 bars flame, leaf, lime:
  expect text readable
  note "what is left of it is the next one" at 22f
  note "it needs a little more room" at 52f
  bg earth
  blur 14px -> 0px ease soft over 3f at 13f
  zoom 100% -> 104% ease linear
  each word, back, fore, x, y, lean, jump in "S" lime ink 283px 350px -4deg -22px, " " paper ink 797px 350px 1deg -6px, " " #3a281b ink 283px 1000px 0deg 0px, "N" leaf lime 797px 1000px 0deg 0px:
    panel 490 626 radius 34:
      fill back
      pos x y -> x (y + jump) ease spring.stiff over 16f at 34f
      rotate 0deg -> lean ease spring.stiff over 16f at 34f
      text word:
        use big(620px)
        color fore
  use pip:
    pos 797px 350px -> 797px 344px ease spring.stiff over 16f at 34f
    scale 138%
    use print
  group:
    pos 283px 1256px
    use pip:
      pos 0px -256px
      scale 138%
      gradientmap #0d0705, #3b2114 26%, #8a5a33 60%, #f3d9b0
    path "M 0 300 C -14 220 30 130 4 0" at 28f:
      fill none
      stroke #4f9f3a 22px
      cap round
      pos 6px -650px
      in draw 10f
    each open, big, wait in -32deg 170% 0f, -150deg 142% 2f:
      group at (36f + wait):
        pos 5px -794px
        rotate -90deg -> open ease spring.wobbly over 24f
        scale 0% -> big ease arriveSoft over 9f
        use leaf:
          pos 98px if(open < -90deg, 14px, -14px)
          scale 100% if(open < -90deg, -100%, 100%)
          use green
  group at 20f:
    pos 540px 675px
    rotate 9deg
    in flip 4f
    zindex 1
    use sticker("BACK IN", r=130)
    text "7 YEARS":
      use big(70px)
      color paper
      pos 0px 12px
      in uncover ink 3f by letter stagger 1f at 2f

# The last frame is the first one.
scene again for 15f transition scramble 14f rows 9 bars lime, paper, leaf:
  bg ink
  use day(lime, ink, -4deg, noon=14f):
    pos 540px 325px
  look 330px 330px
  zoom 330%
