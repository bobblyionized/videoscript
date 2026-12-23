# Pears in greys, lit by a window at their left. A gradientmap gives each the colours of its age.

let firm = "M 182 0 C 146 0 130 30 126 76 C 120 138 92 176 58 224 C 18 280 0 330 6 384 C 14 452 74 492 156 494 C 246 496 318 462 332 388 C 342 330 316 272 280 220 C 250 176 240 132 236 78 C 232 30 216 0 182 0 Z"
let ripe = "M 188 0 C 148 -2 128 34 126 84 C 122 146 92 178 54 224 C 10 278 -6 340 4 396 C 18 466 86 504 176 504 C 268 504 340 464 350 390 C 358 324 330 270 290 222 C 256 180 248 140 244 84 C 240 34 228 2 188 0 Z"
let gone = "M 214 6 C 172 -8 146 22 146 72 C 146 124 104 146 58 184 C 10 224 -10 280 6 336 C 24 398 96 420 196 418 C 300 416 384 396 392 326 C 398 264 356 222 318 182 C 286 146 276 110 268 66 C 262 30 246 16 214 6 Z"

# What is on the skin lies in it: every layer of light has the body's mask. The specks have seeds, so it is the same pear everywhere, but for one with an `own` number.
def pear(shape = firm, shine = 100%, specks = 90, bruises = 0, old = 0, stalks = 1, stem = #242424, own = 0, glide = 0px):
  repeat stalks:
    path "M 0 96 C 6 60 2 30 22 0":
      fill none
      stroke stem 17px
      cap round
      pos 12px -286px
    path "M 4 92 C 9 60 6 32 23 6":
      fill none
      stroke alpha(white, 50%) 4px
      cap round
      pos 8px -286px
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
    # The window.
    group:
      opacity shine
      rotate -13deg
      pos (-84px - glide) 60px -> (-84px + glide) 60px ease linear over 40f
      each x, y in -17 -26, 17 -29, -18 20, 16 19:
        rect 28 40 radius 5:
          fill white
          pos (x * 1px) (y * 1px)

# What is printed on a pear, in black dots. They come up on the side in the shade, and where it goes soft they swell until they run together.
def printed(shape, shade, pitch, at_, soft = 0, burst = 0f):
  path shape  #skin
  group:
    mask skin
    blend multiply
    opacity 90%
    halftone pitch 24deg
    rect 640 640:
      fill linear(white 34%, white 100%, 14deg) -> linear(white 34%, mix(white, black, shade) 100%, 14deg) ease arriveSoft over 14f at at_
    repeat soft:
      each x, y, r, wait in 26 128 176 0f, -84 176 92 2f, 88 40 70 4f:
        ellipse r (r * 0.82) at (burst + wait):
          fill radial(black, black 52%, alpha(black, 0%))
          pos (x * 1px) (y * 1px)
          rotate -18deg
          in pop 6f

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

# A fly from above, as crisp as a cut-out in every frame. Its wings beat until it has `landed`, and lie on its back then. The fur on its back catches the light of the same window.
def fly(landed):
  motionblur off
  group:
    gradientmap #14060f, #5a2348 38%, #c9698f 70%, #ffe3ee
    each side in -1, 1:
      each y, turned in -2px -52deg, 8px -4deg, 18px 38deg:
        path "M 0 0 L 15 -9 L 25 6 L 32 5":
          fill none
          stroke #7d7d7d 3.5px
          cap round
          join round
          anchor origin
          pos (side * 8px) y
          scale (side * 100%) 100%
          rotate (side * turned)
    ellipse 34 50:
      fill radial(#e8e8e8, #8f8f8f 34%, #303030 72%, #0c0c0c, x=34%, y=30%)
      pos 0px 24px
    each y, wide in 14px 29, 24px 32, 34px 28:
      ellipse wide 5:
        fill alpha(black, 62%)
        pos 0px y
    ellipse 31 30:
      fill radial(#ffffff, #a4a4a4 30%, #3a3a3a 70%, #121212, x=36%, y=32%)
      pos 0px -5px
    ellipse 25 17:
      fill radial(#9c9c9c, #1c1c1c, x=40%, y=30%)
      pos 0px -23px
  each side in -1, 1:
    ellipse 13 17:
      fill radial(#ffb48f, flame 45%, #7c1405, x=36%, y=30%)
      pos (side * 10px) -24px
      rotate (side * -24deg)
  each side in -1, 1:
    group:
      pos (side * 8px) -4px
      scale (side * 100%) 100%
      rotate (side * 98deg) -> (side * 98deg) over landed -> (side * 156deg) ease arrive over 3f
      sway rotate (side * 26deg) every 4f
      path "M 0 0 C 15 -12 28 -42 20 -68 C 15 -82 -8 -80 -14 -62 C -21 -38 -11 -12 0 0 Z":
        fill linear(alpha(white, 88%), alpha(#e9d7ea, 58%), 0deg)
        anchor origin
      each to in "M 0 0 C 8 -20 14 -44 12 -70", "M 0 0 C 0 -22 0 -44 -3 -72", "M 0 0 C -5 -18 -10 -34 -13 -52":
        path to:
          fill none
          stroke alpha(plum, 45%) 2px
          anchor origin

# A pip, nearly as round as an O.
def pip:
  path "M 125 0 C 176 14 250 132 250 232 C 250 322 195 372 125 372 C 55 372 0 322 0 232 C 0 132 74 14 125 0 Z":
    fill linear(#4a4a4a 0%, #a6a6a6 24%, #5c5c5c 50%, #1c1c1c 82%, #333333 100%, 6deg)
  path "M 125 0 C 176 14 250 132 250 232 C 250 322 195 372 125 372 C 55 372 0 322 0 232 C 0 132 74 14 125 0 Z"  #shell
  group:
    mask shell
    ellipse 92 210:
      fill radial(alpha(white, 95%), alpha(white, 0%))
      pos -52px 40px
      rotate 9deg
    ellipse 186 340:
      fill radial(alpha(black, 80%), alpha(black, 0%))
      pos 104px 60px
    path "M 0 0 C 8 60 -14 130 -26 190":
      fill none
      stroke alpha(white, 70%) 11px
      taper 45% 45%
      blur 3px
      pos -64px 34px

# A pip that comes up: its tip splits, and what grows out of it stands between the back of the shell and the front. `husk` and `growth` are styles that give the two their colours.
def sprout(husk, growth, split, tall = 100%):
  ellipse 40 150 at split:
    fill #120a06
    pos 0px -100px
    in fade 1f
  group at (split + 2f):
    pos 0px -84px -> 0px -98px ease linear over 25f
    scale tall
    group:
      pos 0px -88px
      use growth
      each tint, wide, aside in #5a5a5a 19px 0px, #a6a6a6 11px -2px, #ececec 4px -4px:
        path "M 6 176 C -12 124 16 52 2 6":
          fill none
          stroke tint wide
          taper 0% 14%
          pos aside 0px
          in draw 7f
    each open, big, wait in -9deg 86% 0f, -169deg 76% 2f:
      group at (5f + wait):
        pos 2px -172px
        rotate -90deg -> open ease spring.wobbly over 24f
        scale 0% -> big ease arriveSoft over 9f -> (big * 1.25) ease linear over 28f
        use leaf:
          pos 98px if(open < -90deg, 14px, -14px)
          scale 100% if(open < -90deg, -100%, 100%)
          use growth
  path "M 9 0 L 6 30 L 12 48 L 0 70 L 20 124 L 26 84 L 34 68 L 25 44 L 28 22 L 25 0 Z" at split:  #crack
    anchor 50% 0%
    pos 0px -194px
    scale 20% 0% -> 100% ease arrive over 5f
  group:
    mask crack invert
    use pip
    use husk
