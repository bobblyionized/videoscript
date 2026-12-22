# Study of R1, printed collage and the scramble that takes one picture into the next.
project "scramble" 1080x1920 @60
palette ink #14151a, teal #0e8f8a, sun #ffd23e, lilac #8d6bf0, lime #c7f03a, chalk #f4f2ea
seed 11

# The figure is shaded in greys and then printed: dots of one colour, no greys.
def pear(dots):
  group:
    halftone dots 32deg
    path "M 200 60 C 150 60 135 120 128 170 C 118 240 40 270 40 390 C 40 490 110 550 200 550 C 290 550 360 490 360 390 C 360 270 282 240 272 170 C 265 120 250 60 200 60 Z":
      fill radial(white 0%, #d8d8d8 30%, #4a4a4a 78%, black 100%, x=36%, y=62%, r=78%)
  path "M 0 72 C -4 44 2 20 26 0":
    fill none
    stroke ink 16px
    cap round
    pos 12px -262px
  path "M 0 46 C 26 0 92 -8 132 18 C 104 62 44 76 0 46 Z":
    fill ink
    pos 84px -272px

# A framed picture: a word too large for it, the figure over the word, small marks.
def print(word, back, fore, dots = 13px):
  panel 940 1560 radius 44:
    fill back
    stroke ink 7px
    text word:
      font "Anton"
      fit 1060px
      color fore
      pos 0px -120px
      in left 12f by letter stagger 2f
    use pear(dots) at 4f:
      pos 0px 150px
      scale 205%
      in rise 14f
    grid 9 gap 26px at 14f:
      pin top left 60px
      repeat 27 stagger 0.5f:
        ellipse 12 12:
          fill ink
          in pop 8f
    row gap 9px align center at 18f:
      pin bottom left 60px
      repeat 34:
        rect 7 (20 + 70 * abs(sin($i * 41deg)) * rand(0.4, 1)):
          fill ink
          in grow 8f

scene ripe for 1.5s:
  bg ink
  use print("RIPE", teal, sun)
  zoom 103% -> 100% ease arriveSoft over 30f

scene soft for 1.5s transition scramble 32f rows 8 bars sun, ink, lime, chalk:
  bg ink
  use print("SOFT", chalk, lilac)
  each y in 26%, 50%, 74%:
    rect 1300 44 at 22f:
      pos 50% y
      rotate -18deg
      fill sun
      blend multiply
      in wipe 8f
  zoom 103% -> 100% ease arriveSoft over 30f

# The camera pulls back from one picture to a wall of three.
scene wall for 2.4s transition scramble 32f rows 9 bars lilac, lime, ink, sun:
  bg ink
  each word, back, fore, x in "FALL" lilac lime -56%, "PEAR" lime ink 50%, "SEED" teal chalk 156%:
    use print(word, back, fore):
      pos x 50%
  zoom 100% -> 31% ease pro over 22f at 44f
  sway look 14px 10px every 3s
