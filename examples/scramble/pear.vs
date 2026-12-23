# Pears in greys, lit by a window at their left. A gradientmap gives each the colours of its age.

let firm = "M 182 0 C 146 0 130 30 126 76 C 120 138 92 176 58 224 C 18 280 0 330 6 384 C 14 452 74 492 156 494 C 246 496 318 462 332 388 C 342 330 316 272 280 220 C 250 176 240 132 236 78 C 232 30 216 0 182 0 Z"
let ripe = "M 188 0 C 148 -2 128 34 126 84 C 122 146 92 178 54 224 C 10 278 -6 340 4 396 C 18 466 86 504 176 504 C 268 504 340 464 350 390 C 358 324 330 270 290 222 C 256 180 248 140 244 84 C 240 34 228 2 188 0 Z"
let gone = "M 214 6 C 172 -8 146 22 146 72 C 146 124 104 146 58 184 C 10 224 -10 280 6 336 C 24 398 96 420 196 418 C 300 416 384 396 392 326 C 398 264 356 222 318 182 C 286 146 276 110 268 66 C 262 30 246 16 214 6 Z"

# What is on the skin lies in it: every layer of light has the body's mask. The specks have seeds, so it is the same pear everywhere, but for one with an `own` number.
def pear(shape = firm, shine = 100%, specks = 90, bruises = 0, old = 0, tips = 0deg, lift = 0px, dots = 0%, print = 0f, stem = #242424, own = 0):
  group:
    pos 2px (lift - 238px)
    rotate 0deg -> tips ease spring.wobbly over 20f
    path "M 0 96 C 6 60 2 30 22 0":
      fill none
      stroke stem 17px
      cap round
      pos 10px -48px
    path "M 4 92 C 9 60 6 32 23 6":
      fill none
      stroke alpha(white, 50%) 4px
      cap round
      pos 6px -48px
  path shape:
    fill linear(#5e5e5e 0%, #adadad 12%, #cfcfcf 28%, #b2b2b2 46%, #727272 63%, #2b2b2b 83%, #121212 100%, 8deg)
  path shape  #body
  group:
    mask body
    ellipse 300 300:
      fill radial(alpha(white, 70%), alpha(white, 45%) 30%, alpha(white, 0%))
      pos -40px 110px
    ellipse 110 250:
      fill radial(alpha(white, 95%), alpha(white, 0%))
      pos -10px -150px
      rotate 9deg
    # The side that sees no window, and the foot.
    ellipse 250 560:
      fill radial(alpha(black, 85%), alpha(black, 55%) 45%, alpha(black, 0%))
      pos 176px 60px
      rotate -10deg
    ellipse 420 150:
      fill radial(alpha(black, 65%), alpha(black, 0%))
      pos 10px 262px
    # Light that comes back from the table.
    path "M 150 0 C 160 90 100 170 0 176":
      fill none
      stroke alpha(white, 60%) 24px
      taper 45% 45%
      blur 11px
      pos 78px 128px
    repeat specks:
      ellipse rand(1.5, 5, $i * 8 + own + 1) rand(1.5, 5, $i * 8 + own + 2):
        fill alpha(black, rand(25%, 70%, $i * 8 + own + 3))
        pos (rand(-170, 175, $i * 8 + own + 4) * 1px) (rand(-220, 235, $i * 8 + own + 5) * 1px)
    # Soft places, for a pear that has waited too long: the `old` ones are there, and the others come.
    repeat bruises:
      ellipse rand(40, 130, $i * 8 + own + 1001) rand(30, 90, $i * 8 + own + 1002):
        fill radial(alpha(black, 75%), alpha(black, 50%) 55%, alpha(black, 0%))
        pos (rand(-150, 90, $i * 8 + own + 1003) * 1px) (rand(-60, 200, $i * 8 + own + 1004) * 1px)
        rotate rand(-40deg, 40deg, $i * 8 + own + 1005)
        scale if($i < old, 100%, 0%) -> 100% ease arrive over 7f at (2f + $i * 1f)
    # The dots of a print, that grow out of the shade.
    rect 640 640:
      fill dots(alpha(black, 0%), black, gap=15px, size=0%, fade=100%) -> dots(alpha(black, 0%), black, gap=15px, size=dots, fade=100%) ease arriveSoft over 14f at print
      rotate -66deg
    # The window.
    group:
      opacity shine
      rotate -13deg
      pos -84px 60px
      each x, y in -17 -26, 17 -29, -18 20, 16 19:
        rect 28 40 radius 5:
          fill white
          pos (x * 1px) (y * 1px)

# A leaf: the half in the light, the half in the shade, and the vein between them.
def leaf:
  path "M 0 50 C 30 -4 110 -22 200 6 C 168 74 70 96 0 50 Z":
    fill linear(#8f8f8f, #f0f0f0, 10deg)
  path "M 0 44 C 70 42 140 26 200 0 C 168 68 70 90 0 44 Z":
    fill linear(#2c2c2c, #8c8c8c, 10deg)
    pos 0px 10px
  path "M 0 44 C 70 42 140 26 200 0":
    fill none
    stroke #fafafa 5px
    taper 20% 80%
    pos 0px -7px

# A pip.
def pip:
  path "M 100 0 C 118 20 200 170 200 250 C 200 330 156 372 100 372 C 44 372 0 330 0 250 C 0 170 82 20 100 0 Z":
    fill linear(#4a4a4a 0%, #a6a6a6 24%, #5c5c5c 50%, #1c1c1c 82%, #333333 100%, 6deg)
  path "M 100 0 C 118 20 200 170 200 250 C 200 330 156 372 100 372 C 44 372 0 330 0 250 C 0 170 82 20 100 0 Z"  #shell
  group:
    mask shell
    ellipse 74 210:
      fill radial(alpha(white, 95%), alpha(white, 0%))
      pos -42px 40px
      rotate 9deg
    ellipse 150 340:
      fill radial(alpha(black, 80%), alpha(black, 0%))
      pos 84px 60px
    path "M 0 0 C 8 60 -14 130 -26 190":
      fill none
      stroke alpha(white, 70%) 11px
      taper 45% 45%
      blur 3px
      pos -52px 34px
