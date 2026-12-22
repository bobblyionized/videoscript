# What a cat could want at that hour, drawn in greys: `print` makes ink and paper of them.

# Everything that is printed: dots of `ink` on `tone`, and a hard copy in `rim` that stands beside it.
def print(away = 16px, pitch = 9px):
  halftone pitch 45deg
  gradientmap ink, tone
  shadow rim 0px away (away * 0.6)

def trunk:
  path "M -664 14 C -590 -62 -450 -132 -250 -142 C 0 -156 270 -96 480 -24 C 510 -14 530 -12 560 -12 L 560 24 C 530 22 510 24 480 32 C 270 108 0 152 -250 140 C -450 130 -590 78 -664 14 Z":
    anchor origin
    fill linear(#0e0e0e 0%, #2c2c2c 26%, #8a8a8a 50%, #e6e6e6 72%, white 100%, 90deg)

# A mackerel from the side, 1340 long, its head to the left.
def mackerel:
  path "M 0 0 C 26 -70 70 -112 120 -124 C 116 -84 138 -34 190 6 Z":
    anchor origin
    fill #2a2a2a
    pos -150px -132px
  path "M 0 0 C 14 -40 40 -64 74 -70 C 72 -46 84 -20 110 8 Z":
    anchor origin
    fill #2a2a2a
    pos 190px -104px
  path "M 0 0 C 10 50 40 84 84 96 C 80 60 92 30 118 2 Z":
    anchor origin
    fill #8c8c8c
    pos 176px 96px
  path "M 0 0 C 14 44 44 74 92 84 C 88 54 96 26 112 4 Z":
    anchor origin
    fill #a4a4a4
    pos -190px 128px
  path "M 536 -8 C 580 -40 640 -104 690 -168 C 672 -96 662 -40 664 4 C 664 46 676 100 700 176 C 644 112 584 52 536 22 Z":
    anchor origin
    fill linear(#1a1a1a, #6e6e6e, 90deg)
  use trunk  #body
  use trunk
  group:
    mask body
    repeat 17:
      path "M 0 -30 C 26 0 -20 26 8 56 C 30 80 -8 100 10 130":
        fill none
        stroke black 17px
        cap round
        taper 0% 40%
        pos (-330px + $i * 52px) (-86px + $i * 2.6px)
        rotate -14deg
    path "M -350 6 C -100 -10 200 -4 520 4":
      anchor origin
      fill none
      stroke #1e1e1e 6px
    repeat 22:
      ellipse 11 8:
        fill #4c4c4c
        pos (-320px + $i * 34px) rand(26px, 62px)
    path "M -664 14 C -590 -62 -500 -112 -392 -134 C -346 -60 -346 60 -398 136 C -500 118 -590 78 -664 14 Z":
      anchor origin
      fill linear(#242424 0%, #7a7a7a 45%, #f2f2f2 80%, 90deg)
    path "M -396 -134 C -340 -60 -340 62 -400 138":
      anchor origin
      fill none
      stroke black 13px
    path "M -440 -96 C -402 -40 -402 40 -444 98":
      anchor origin
      fill none
      stroke #4a4a4a 7px
  path "M 0 0 C 60 -8 140 22 178 76 C 104 84 34 60 0 0 Z":
    anchor origin
    fill linear(#101010, #7d7d7d, 0deg)
    pos -356px 24px
  each y in 14, 34, 54:
    line -340 28 -200 (28 + y):
      stroke #c8c8c8 4px
  ellipse 74 74:
    fill #f4f4f4
    stroke black 9px
    pos -512px -26px
  ellipse 36 36:
    fill black
    pos -512px -26px
  ellipse 11 11:
    fill white
    pos -521px -36px
  path "M -664 16 C -620 34 -584 36 -548 26":
    anchor origin
    fill none
    stroke black 9px
    cap round

# The same fish from the front, its fins held out like wings.
def facing:
  path "M 0 -150 C -26 -230 -14 -330 8 -404 C 26 -330 34 -230 22 -150 Z":
    anchor origin
    fill linear(#4a4a4a, #0c0c0c, 90deg)
  each side in -1, 1:
    group:
      scale (side * 100%) 100%
      path "M 110 30 C 230 -40 390 -84 560 -78 C 500 -6 330 92 120 112 Z":
        anchor origin
        fill linear(#0c0c0c 0%, #5c5c5c 55%, #d0d0d0 100%, 60deg)
      each x, y in 520 -62, 500 -30, 456 4, 390 40, 310 72:
        line 120 66 x y:
          stroke black 6px
      path "M 46 160 C 70 230 120 290 188 322 C 170 260 140 190 104 134 Z":
        anchor origin
        fill linear(#161616, #8a8a8a, 90deg)
  ellipse 330 400:
    fill linear(#0a0a0a 0%, #303030 24%, #9a9a9a 52%, #f4f4f4 80%, 90deg)
  each side in -1, 1:
    ellipse 118 118:
      fill #f6f6f6
      stroke black 14px
      pos (side * 138px) -42px
    ellipse 54 60:
      fill black
      pos (side * 146px) -38px
    ellipse 16 16:
      fill white
      pos (side * 146px - 12px) -54px
    path "M 60 -20 C 96 40 96 110 58 158":
      anchor origin
      fill none
      stroke #2c2c2c 9px
      scale (side * 100%) 100%
  ellipse 128 96:
    fill #d8d8d8
    stroke black 12px
    pos 0px 66px
  ellipse 78 52:
    fill black
    pos 0px 68px

# A carton of milk, 330 wide.
def carton:
  path "M 120 -150 L 226 -208 L 226 270 L 120 330 Z":
    anchor origin
    fill linear(#4a4a4a, #1c1c1c, 90deg)
  path "M 120 -150 L 226 -208 L 196 -330 L 130 -330 Z":
    anchor origin
    fill #2e2e2e
  path "M -190 -150 L -130 -300 L 130 -300 L 120 -150 Z":
    anchor origin
    fill linear(#d8d8d8, #9a9a9a, 90deg)
  path "M -132 -300 L -132 -376 L 196 -376 L 196 -326 L 130 -300 Z":
    anchor origin
    fill linear(#f4f4f4 0%, #f4f4f4 74%, #6e6e6e 82%, 0deg)
    stroke black 6px
  rect 310 480:
    fill linear(#ffffff 0%, #ffffff 60%, #b8b8b8 100%, 0deg)
    pos -35px 90px
  path "M -190 150 C -150 110 -110 190 -60 150 C -10 110 40 190 120 140 L 120 330 L -190 330 Z":
    anchor origin
    fill linear(#4c4c4c, #0e0e0e, 90deg)
  text "MILK":
    font "Anton"
    size 172px
    color black
    pos -35px 10px
  path "M -190 -150 L 120 -150 L 226 -208 M 120 -150 L 120 330 M -190 -150 L -190 330 L 120 330 L 226 270 L 226 -208 L 196 -326 M -190 -150 L -132 -300 M 120 -150 L 130 -300 L 196 -330":
    anchor origin
    fill none
    stroke black 8px
    join round

# A ball of wool on two needles.
def wool:
  each side in -1, 1:
    group:
      rotate (side * 52deg)
      rect 22 1000 radius 11:
        fill linear(#0c0c0c, #dadada, #2a2a2a, 0deg)
      ellipse 58 58:
        fill radial(white, #3a3a3a, x=35%, y=30%)
        pos 0px -500px
  path "M 60 200 C 180 300 300 180 420 250 C 520 310 560 250 620 270":
    anchor origin
    fill none
    stroke black 24px
    cap round
  path "M 60 200 C 180 300 300 180 420 250 C 520 310 560 250 620 270":
    anchor origin
    fill none
    stroke #e8e8e8 11px
    cap round
  ellipse 480 480  #ball
  ellipse 480 480:
    fill radial(#ffffff, #b0b0b0 45%, #161616, x=36%, y=30%, r=78%)
    stroke black 8px
  group:
    mask ball
    each a, b in -28deg 0, 38deg 1, 100deg 2:
      group:
        rotate a
        pos pick(b, -40px, 60px, 0px) pick(b, -70px, 20px, 110px)
        repeat 6:
          path "M -300 0 C -120 -90 120 -90 300 0":
            fill none
            stroke black 9px
            pos 0px ($i * 27px - 66px)

# A bowl from above, 760 across, and as much food in it as anybody could want. But in the middle one can see the bottom.
def bowl:
  ellipse 760 760:
    fill linear(#ffffff, #6c6c6c, 50deg)
    stroke black 8px
  ellipse 660 660:
    fill linear(#1a1a1a, #8c8c8c, 50deg)
  ellipse 590 590:
    fill linear(#bdbdbd, #ffffff, 50deg)
  path "M -46 0 C -26 -24 14 -26 34 -4 L 54 -20 L 54 20 L 34 4 C 14 26 -26 24 -46 0 Z":
    anchor origin
    fill #3c3c3c
    rotate -18deg
  each r, many in 262px 27, 218px 22, 172px 17, 128px 12:
    repeat many as bit:
      group:
        pos (r * cos($bit * 360deg / many)) (r * sin($bit * 360deg / many))
        rotate rand(0deg, 90deg)
        scale rand(88%, 112%)
        star 4 24 13:
          fill mix(#0c0c0c, #8a8a8a, rand(0, 1))
          stroke black 5px
          join round

# A dry brush, drawn once to the right from 0 0: every bristle leaves a line of its own.
def brush(tint = rim, long = 1500, wide = 230, bristles = 26):
  repeat bristles:
    line 0 0 (long * rand(0.72, 1)) 0:
      anchor 0% 50%
      stroke tint (wide / bristles * rand(0.6, 2.1) * 1px)
      cap round
      taper rand(0%, 6%) rand(8%, 46%)
      wobble 7px 420px
      pos rand(-70px, 90px) ((wide / bristles * ($i - bristles / 2) + rand(-5, 5)) * 1px)
