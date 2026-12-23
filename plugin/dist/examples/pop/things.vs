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

# A mackerel from the side, 1340 long, its head to the left. Its fins begin inside the body, so that none of them floats.
def mackerel:
  path "M 0 0 C 26 -70 70 -112 120 -124 C 116 -84 138 -34 190 6 L 190 50 L 0 50 Z":
    anchor origin
    fill #2a2a2a
    pos -150px -132px
  path "M 0 0 C 14 -40 40 -64 74 -70 C 72 -46 84 -14 118 20 L 110 60 L 0 50 Z":
    anchor origin
    fill #2a2a2a
    pos 190px -104px
  path "M 0 0 C 10 50 40 84 84 96 C 80 60 90 22 118 -8 L 118 -50 L 0 -50 Z":
    anchor origin
    fill #8c8c8c
    pos 176px 96px
  path "M 0 0 C 14 44 44 74 92 84 C 88 54 96 26 112 4 L 112 -40 L 0 -40 Z":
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

# A fish that flies, from the front: a round face, and fins held out like wings. Every ray of a fin ends in a point of its edge.
def facing:
  path "M -4 -150 C -26 -230 -14 -330 8 -404 C 26 -330 34 -230 26 -150 Z":
    anchor origin
    fill linear(#4a4a4a, #0c0c0c, 90deg)
  each side in -1, 1:
    group:
      scale (side * 100%) 100%
      path "M 90 20 C 220 -44 390 -90 564 -84 Q 512 -46 522 -20 Q 468 4 464 34 Q 404 48 388 78 Q 322 86 298 110 Q 236 108 206 126 Q 150 118 90 124 Z":
        anchor origin
        fill linear(#141414 0%, #747474 50%, #f0f0f0 100%, 60deg)
      each x, y in 522 -20, 464 34, 388 78, 298 110, 206 126:
        line 110 62 x y:
          stroke black 7px
          taper 0% 60%
      path "M 46 160 C 70 230 120 290 188 322 C 170 260 140 190 104 134 Z":
        anchor origin
        fill linear(#161616, #8a8a8a, 90deg)
  ellipse 330 400:
    fill linear(#0a0a0a 0%, #303030 24%, #9a9a9a 52%, #f4f4f4 80%, 90deg)
  each side in -1, 1:
    ellipse 118 118:
      fill white
      stroke black 14px
      pos (side * 138px) -42px
    ellipse 56 62:
      fill black
      pos (side * 146px) -38px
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

# The same as a shadow, in which only its face and the rays of its fins are lit.
def looming:
  group:
    tint night 100%
    use facing
  each side in -1, 1:
    ellipse 104 104:
      fill tone
      pos (side * 138px) -42px
    ellipse 56 62:
      fill night
      pos (side * 146px) -38px
    each x, y in 522 -20, 464 34, 388 78, 298 110, 206 126:
      line (side * 190) 56 (side * x) y:
        stroke tone 6px
        taper 10% 60%
  ellipse 116 84:
    fill none
    stroke tone 13px
    pos 0px 66px

# What is left of a fish: a skull, a spine, ten ribs and a tail, 760 long, its head up and to the left.
def bones:
  group:
    rotate 38deg
    path "M -60 -11 C 60 -26 200 -20 300 -8 L 300 8 C 200 10 60 16 -60 11 Z":
      anchor origin
      fill linear(#ffffff, #8a8a8a, 90deg)
      stroke black 9px
    each x, up, down in -40 170 150, 34 190 168, 108 172 150, 178 136 118, 240 92 80:
      path "M -17 0 C -13 -60 6 -118 58 -172 C 62 -110 40 -54 19 0 Z":
        anchor origin
        fill linear(#ffffff, #6e6e6e, 0deg)
        stroke black 9px
        join round
        pos (x * 1px) -12px
        scale 100% (up / 172 * 100%)
      path "M -17 0 C -13 60 6 118 58 172 C 62 110 40 54 19 0 Z":
        anchor origin
        fill linear(#d0d0d0, #4a4a4a, 0deg)
        stroke black 9px
        join round
        pos (x * 1px) 8px
        scale 100% (down / 172 * 100%)
    path "M 288 -14 C 340 -40 386 -92 424 -160 C 432 -100 418 -46 392 0 C 420 44 434 96 428 154 C 388 90 340 40 288 14 Z":
      anchor origin
      fill linear(#5a5a5a, #f4f4f4, 0deg)
      stroke black 9px
      join round
    each y in -78, -34, 34, 78:
      line 322 (y * 0.12) 406 y:
        stroke black 7px
        taper 0% 50%
    path "M -372 26 C -330 -62 -236 -146 -96 -150 C -62 -104 -48 -52 -48 0 C -48 52 -62 104 -96 146 C -190 146 -262 116 -312 74 L -262 44 Z":
      anchor origin
      fill linear(#ffffff 0%, #ffffff 40%, #7c7c7c 100%, 80deg)
      stroke black 10px
      join round
    ellipse 84 84:
      fill black
      pos -190px -44px
    ellipse 22 22:
      fill white
      pos -204px -60px
    path "M -106 -118 C -78 -44 -78 44 -106 114":
      anchor origin
      fill none
      stroke black 10px
      cap round
    path "M -262 44 L -176 52":
      anchor origin
      fill none
      stroke black 10px
      cap round

# A paper for the wall behind what is asked about: one small drawing, again and again, in the outline only.
def wallpaper(what, size = 1):
  repeat 9x7:
    group:
      pos (($col - 4 + mod($row, 2) * 0.5) * 190px) (($row - 3) * 178px)
      rotate if(mod($row, 2) == 0, -14deg, 14deg)
      scale size
      path what:
        anchor origin
        fill none
        stroke ring (10px / size)
        cap round
        join round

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
  path droplet:
    anchor origin
    fill black
    pos -35px 2px
  path "M -44 40 C -44 72 -26 88 -2 90":
    anchor origin
    fill none
    stroke white 13px
    cap round
    pos -35px 2px
  path "M -190 -150 L 120 -150 L 226 -208 M 120 -150 L 120 330 M -190 -150 L -190 330 L 120 330 L 226 270 L 226 -208 L 196 -326 M -190 -150 L -132 -300 M 120 -150 L 130 -300 L 196 -330":
    anchor origin
    fill none
    stroke black 8px
    join round

# A saucer of milk, 620 wide, and the drop that was on the carton, on its way into it.
def saucer:
  ellipse 300 96:
    fill #101010
    pos 0px 262px
  path "M -310 140 C -290 214 -190 268 0 268 C 190 268 290 214 310 140 Z":
    anchor origin
    fill linear(#8a8a8a 0%, #ffffff 26%, #dcdcdc 48%, #262626 100%, 0deg)
    stroke black 9px
  ellipse 620 236:
    fill linear(#ffffff, #8c8c8c, 50deg)
    stroke black 9px
    pos 0px 140px
  ellipse 520 184:
    fill #1c1c1c
    pos 0px 144px
  ellipse 496 164:
    fill white
    pos 0px 156px
  each wide in 330, 190:
    ellipse wide (wide * 0.33):
      fill none
      stroke #5c5c5c 9px
      pos -35px 156px
  path "M -77 0 C -73 -46 -87 -74 -111 -100 C -73 -92 -51 -76 -37 -50 C -33 -82 -25 -104 0 -130 C 25 -104 33 -82 37 -50 C 51 -76 73 -92 111 -100 C 87 -74 73 -46 77 0 C 55 28 -55 28 -77 0 Z":
    anchor origin
    fill linear(#ffffff 0%, #ffffff 55%, #a8a8a8 100%, 0deg)
    stroke black 10px
    join round
    pos -35px 170px
    scale 76%
  each x, y, size in -184 14 34, 116 10 40, 62 -34 22:
    ellipse size size:
      fill white
      stroke black 8px
      pos (x * 1px) (y * 1px)
  path droplet:
    anchor origin
    fill linear(#ffffff 0%, #ffffff 50%, #8a8a8a 100%, 0deg)
    stroke black 10px
    pos -35px -170px
  path "M -44 40 C -44 72 -26 88 -2 90":
    anchor origin
    fill none
    stroke black 11px
    cap round
    pos -35px -172px

# A ball of wool on two needles.
def wool:
  each turn in -25deg, 52deg:
    group:
      rotate turn
      rect 22 880 radius 11:
        fill linear(#0c0c0c, #dadada, #2a2a2a, 0deg)
      ellipse 58 58:
        fill radial(white, #3a3a3a, x=35%, y=30%)
        pos 0px -440px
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

# A mouse that somebody has knitted out of it, 560 long, on its way down to the left. Its tail is the same thread.
def mouse:
  rotate -34deg
  each tint, wide in black 30px, #e8e8e8 15px:
    path "M 250 96 C 330 40 380 150 460 120 C 540 90 540 0 620 20":
      anchor origin
      fill none
      stroke tint wide
      cap round
  ellipse 150 160:
    fill linear(#5a5a5a, #1c1c1c, 90deg)
    stroke black 10px
    pos -34px -146px
  path "M -300 92 C -250 -20 -130 -132 40 -140 C 190 -146 280 -50 282 70 C 284 150 230 176 130 178 L -180 178 C -260 176 -318 140 -300 92 Z":  #knit
    anchor origin
  path "M -300 92 C -250 -20 -130 -132 40 -140 C 190 -146 280 -50 282 70 C 284 150 230 176 130 178 L -180 178 C -260 176 -318 140 -300 92 Z":
    anchor origin
    fill linear(#ffffff 0%, #dcdcdc 45%, #3c3c3c 100%, 75deg)
    stroke black 11px
  group:
    mask knit
    repeat 13x8:
      path "M -15 -13 L 0 12 L 15 -13":
        anchor origin
        fill none
        stroke black 12px
        cap round
        join round
        pos (-206px + $col * 40px) (-130px + $row * 42px)
  ellipse 176 188:
    fill linear(#f4f4f4, #7a7a7a, 60deg)
    stroke black 11px
    pos 44px -118px
  ellipse 96 106:
    fill linear(#2a2a2a, #6a6a6a, 60deg)
    pos 40px -110px
  each tint, wide in white 40px, black 20px:
    path "M -204 -26 L -156 22 M -156 -26 L -204 22":
      anchor origin
      fill none
      stroke tint wide
      cap round
  ellipse 58 50:
    fill black
    pos -298px 94px
  each y in 84, 112, 140:
    line -250 y -396 (y * 1.9 - 100):
      stroke black 7px
      cap round
      taper 0% 60%

# What comes out of the bag, some 70 across: a ring, a cross and a small fish. `light` is how much light falls on it.
let ringlet = "M -34 0 C -34 -20 -20 -34 0 -34 C 20 -34 34 -20 34 0 C 34 20 20 34 0 34 C -20 34 -34 20 -34 0 Z M -10 0 C -10 6 -6 10 0 10 C 6 10 10 6 10 0 C 10 -6 6 -10 0 -10 C -6 -10 -10 -6 -10 0 Z"
let cross = "M -12 -28 C -12 -38 12 -38 12 -28 L 12 -12 L 28 -12 C 38 -12 38 12 28 12 L 12 12 L 12 28 C 12 38 -12 38 -12 28 L -12 12 L -28 12 C -38 12 -38 -12 -28 -12 L -12 -12 Z"
let minnow = "M -40 0 C -26 -24 8 -28 20 -7 L 40 -22 L 40 22 L 20 7 C 8 28 -26 24 -40 0 Z"
let curl = "M 4 2 C 12 -10 -8 -18 -15 -4 C -24 15 1 29 18 17 C 39 1 27 -32 0 -34 C -33 -36 -48 0 -33 25"
let droplet = "M 0 -124 C 44 -52 78 -4 78 42 C 78 90 44 120 0 120 C -44 120 -78 90 -78 42 C -78 -4 -44 -52 0 -124 Z"

def kibble(kind = 0, light = 0.6):
  path pick(kind, ringlet, cross, minnow):
    anchor origin
    fill linear(mix(#4a4a4a, white, light), mix(#161616, #8c8c8c, light), 70deg)
    stroke black 7px
    join round

# A bowl of it, 940 across at its foot, heaped high all around, but in the middle one can see the bottom. Its 0 0 is the
# middle of its rim. `seen` is the angle from which one looks into it: 20deg is from the side and 90deg from above; at `when`
# it turns up until one looks into it from `then`. So everything has a height, and the angle says how much of that is seen
# (its cosine) and how much of the way to the back (its sine).
def bowl(seen = 90deg, then = seen, when = 0f, turned = 6f):
  # The foot, the wall, and the fish on it.
  ellipse 940 940:
    fill linear(#8a8a8a 0%, #ffffff 24%, #e2e2e2 46%, #3a3a3a 100%, 0deg)
    stroke black 9px
    pos 0px (250px * cos(seen)) -> 0px (250px * cos(then)) ease pro over turned at when
    scale 100% (100% * sin(seen)) -> 100% (100% * sin(then)) ease pro over turned at when
  group:
    scale 100% (100% * cos(seen)) -> 100% (100% * cos(then)) ease pro over turned at when
    path "M -390 0 L -470 250 L 470 250 L 390 0 Z":
      anchor origin
      fill linear(#8a8a8a 0%, #ffffff 24%, #e2e2e2 46%, #3a3a3a 100%, 0deg)
    path "M -390 0 L -470 250 M 390 0 L 470 250":
      anchor origin
      fill none
      stroke black 9px
  path minnow:
    anchor origin
    fill #101010
    pos -10px (430px * sin(seen) + 125px * cos(seen)) -> -10px (430px * sin(then) + 125px * cos(then)) ease pro over turned at when
    scale 330% (320% * cos(seen)) -> 330% (320% * cos(then)) ease pro over turned at when
    opacity (110% * cos(seen)) -> (110% * cos(then)) ease pro over turned at when
  # The rim, the inside, and the bottom with its fish, on which the heap throws its shadow from the left.
  group:
    scale 100% (100% * sin(seen)) -> 100% (100% * sin(then)) ease pro over turned at when
    ellipse 780 780:
      fill linear(#ffffff, #8c8c8c, 50deg)
      stroke black 9px
    ellipse 684 684:
      fill #101010
    ellipse 300 300:
      fill linear(#ffffff, #d8d8d8, 50deg)
      pos 28px 34px
    path minnow:
      anchor origin
      fill #242424
      scale 170%
      rotate -10deg
  # What lies under the pieces, so that one cannot look through between them.
  ellipse 530 530:
    fill none
    stroke #101010 130px
    pos 0px (-70px * cos(seen)) -> 0px (-70px * cos(then)) ease pro over turned at when
    scale 100% (100% * sin(seen)) -> 100% (100% * sin(then)) ease pro over turned at when
  # Six rings of them, the third and the fourth on the top of the heap, where the light is. The nearer a piece is, the later it
  # is drawn.
  group:
    zindex 1
    each r, high, many, light in 292 16 34 0.14, 264 76 31 0.36, 236 128 28 0.74, 207 138 25 1, 178 92 21 0.3, 152 36 18 0.06:
      repeat many as bit:
        group:
          pos ((r + rand(-7, 7, r + $bit)) * cos(($bit + r * 0.013) * 360deg / many) * 1px) (((r + rand(-7, 7, r + $bit)) * sin(($bit + r * 0.013) * 360deg / many) * sin(seen) - high * cos(seen)) * 1px) -> ((r + rand(-7, 7, r + $bit)) * cos(($bit + r * 0.013) * 360deg / many) * 1px) (((r + rand(-7, 7, r + $bit)) * sin(($bit + r * 0.013) * 360deg / many) * sin(then) - high * cos(then)) * 1px) ease pro over turned at when
          zindex round(r * sin(($bit + r * 0.013) * 360deg / many))
          rotate rand(0deg, 360deg)
          scale rand(88%, 110%)
          use kibble(mod($bit + floor(rand(0, 2)), 3), light + rand(-0.1, 0.05))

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
