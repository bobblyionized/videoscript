# The scissors. They are counted from their screw: their two rings stand 262 px under it, their tips are 440 px above it.
let knife = "M -34 64 L -8 64 L -2 40 L 30 8 C 36 -140 24 -320 2 -436 Q 0 -441 -3 -436 L -9 -30 L -34 20 Z"

# How far each half is turned about the screw. Every way they go is in the one list, so that the two never drift apart.
def opening:
  rotate 0deg -> 9deg ease arriveSoft over 9f at lean
  rotate 9deg -> 0deg ease fall over 5f at snap-5f
  rotate 0deg -> 17deg ease spring.stiff over 22f at near+12f
  rotate 17deg -> 0deg ease fall over 5f at snip-5f
  rotate 0deg -> 15deg ease pro over 10f at snip+2f
  rotate 15deg -> 13deg ease linear over 6f -> 0deg ease linear over 9f at cut1-15f
  rotate 0deg -> 15deg ease pro over 16f at off1
  rotate 15deg -> 13deg ease linear over 4f -> 4deg ease linear over 5f at cut2-23f
  rotate 4deg -> 13deg ease pro over 5f at cut2-14f
  rotate 13deg -> 11deg ease linear over 3f -> 0deg ease linear over 6f at cut2-9f
  rotate 0deg -> 15deg ease pro over 12f at off2
  rotate 15deg -> 1deg ease fall over 4f -> 15deg ease arrive over 8f at twitch
  rotate 15deg -> 13deg ease linear over 7f -> 0deg ease linear over 11f at cut3-18f
  rotate 0deg -> 5deg ease arriveSoft over 16f at sink+2f
  rotate 5deg -> 0deg ease pro over 24f at page
  rotate 0deg -> 5deg ease pro over 4f -> 0deg ease fall over 4f -> 5deg ease pro over 4f -> 0deg ease fall over 4f at nod
  rotate 0deg -> 6deg ease soft over 10f -> 7deg ease soft over 12f at duck
  rotate 7deg -> 0deg ease linear over 4f at cut4-4f
  rotate 0deg -> 6deg ease pro over 16f -> 0deg ease fall over 14f at cut4

# Where they are, how large, and which way they point.
def ride:
  pos 577px 858px -> 540px 1060px ease pro over 26f at near
  pos 540px 1060px -> 577px 1730px ease pro over 12f at snip+5f
  pos 577px 1730px -> 577px 1510px ease fall over 6f -> 577px 848px ease linear over 9f -> 577px 858px ease soft over 9f at cut1-15f
  pos 577px 858px -> 478px 1940px ease pro over 16f at off1
  pos 478px 1940px -> 478px 1760px ease fall over 4f -> 478px 1388px ease linear over 5f at cut2-23f
  pos 478px 1388px -> 478px 1418px ease pro over 5f at cut2-14f
  pos 478px 1418px -> 478px 1300px ease fall over 3f -> 478px 850px ease linear over 6f -> 478px 858px ease soft over 8f at cut2-9f
  pos 478px 858px -> 602px 1940px ease pro over 12f at off2
  pos 602px 1940px -> 602px 1612px ease fall over 9f -> 602px 812px ease linear over 11f -> 602px 822px ease soft over 8f at cut3-20f
  pos 602px 822px -> 602px 786px ease arriveSoft over 16f at sink+2f
  pos 602px 786px -> 577px 548px ease pro over 24f at page
  pos 577px 548px -> 577px 524px ease toss over 7f -> 371px 1076px ease fall over 13f at up
  pos 371px 1076px -> 371px 1090px ease soft over 10f at duck
  pos 371px 1090px -> 760px 700px -> 1700px 950px smooth ease pro over 18f at gone
  pos 1610px 950px -> 380px 950px ease soft over 26f at cut4-26f
  pos 380px 950px -> 577px 520px ease pro over 16f -> 577px 858px ease fall over 14f at cut4
  scale 100% -> 104% ease soft over 12f at toss
  scale 96% -> 104% ease arrive over 6f at lands
  scale 104% -> 190% ease pro over 26f at near
  scale 190% -> 100% ease pro over 12f at snip+5f
  scale 100% -> 58% ease pro over 14f at up+6f
  scale 58% -> 100% ease pro over 14f at gone+4f
  rotate 0deg -> -6deg ease soft over 8f -> 0deg ease soft over 8f at nod
  rotate 0deg -> -90deg ease pro over 14f at gone+4f
  rotate -90deg -> 0deg ease pro over 16f at cut4
  tilt 0deg 0deg -> 10deg 336deg ease pro over 26f -> 10deg 348deg ease linear over 18f at near
  tilt 10deg 348deg -> 0deg 360deg ease pro over 12f at snip+5f
  tilt 0deg 360deg -> 0deg 344deg ease pro over 24f -> 0deg 354deg ease linear over 51f -> 0deg 360deg ease soft over 6f at page

# The d: a ring and a stem, as a rod with a round body, made of slices. The widest is in the middle.
def rod:
  each depth, wide, shade in 14px 12px 55%, 12px 19px 45%, 9px 25px 32%, 5px 29px 18%, 0px 30px 34%, -5px 29px 18%, -9px 25px 8%, -12px 19px 0%:
    path d:
      anchor origin
      pos -118px 262px depth
      fill none
      stroke mix(print, deep, shade) wide
  path d:
    anchor origin
    pos -118px 262px -13.5px
    fill none
    stroke mix(print, white, 12%) 12px

# While it is print it has no body: the same d, flat. It rises out of the paper first, and then the light finds it.
def flat_d:
  path d:
    anchor origin
    pos -118px 262px 0px -> -118px 262px -17px ease soft over 6f at toss
    pos -118px 262px -17px -> -118px 262px 0px ease soft over 6f at print_again-6f
    fill none
    stroke print 30px
    opacity 100% -> 0% ease soft over 10f at toss+6f
    opacity 0% -> 100% ease soft over 10f at print_again-16f

def bodily:
  opacity 0%
  opacity 100% at toss+6f
  opacity 0% at print_again-6f

def blade:
  path knife:
    anchor origin
    pos 0px 0px 6px
    fill #5f6975
  path knife:
    anchor origin
    pos 0px 0px 1px
    fill linear(#ffffff, #dfe5ea 16%, #b4bec8 44%, #8f9ba7 74%, #dbe1e7, 0deg)
  path "M -9 -30 L -3 -436 L -1 -430 L 1 -30 Z":
    anchor origin
    pos 0px 0px 0px
    fill alpha(white, 85%)

# The blade comes out of the stem through a window whose lower edge is the stem's upper end.
def sheathed(slide):
  panel 160 470:
    pos 0px -277px
    group:
      pos 0px 277px
      use slide
      use blade

def slides_out:
  pos 0px 747px -> 0px 277px ease arrive over 10f

def slides_in:
  pos 0px 277px -> 0px 747px ease depart over 12f

def drawn_blade:
  use sheathed(slides_out) at lands for 10f
  use blade at lands+10f until home+2f
  use sheathed(slides_in) at home+2f for 12f

# The b's blade is not to be seen from in front while there is a sheet between it and us.
def hidden_in_cuts:
  opacity 100%
  opacity 0% at cut1-15f
  opacity 100% at cut1
  opacity 0% at cut2-23f
  opacity 100% at cut2
  opacity 0% at cut3-18f
  opacity 100% at cut3
  opacity 0% at cut4-26f
  opacity 100% at cut4

def shining(gleam):
  path gleam:
    anchor origin
    pos -118px 262px -16px
    fill none
    stroke alpha(white, 62%) 5px
    cap round
    opacity 0% -> 100% ease soft over 10f at toss+6f
    opacity 100% -> 0% ease soft over 10f at print_again-16f

# A light that runs up the blade.
def glint(from):
  line 2 -70 2 -424 at from for 12f:
    pos 2px -247px -1px
    stroke white 12px
    cap round
    trim 0% 0% -> 35% 80% ease linear over 6f -> 100% 100% ease linear over 5f

# The two lie 5 px farther apart as long as they are only letters.
def lying:
  pos -5px 0px -> 0px 0px ease soft over 12f at toss
  pos 0px 0px -> -5px 0px ease soft over 12f at print_again-12f

def scissors:
  use ride
  # The b, which is the d seen in a mirror.
  group:
    scale -100% 100%
    group:
      use lying
      group:
        use opening
        group:
          use hidden_in_cuts
          use drawn_blade
        group:
          use bodily
          use rod
        use shining("M 92 -52 L 92 -134 A 36 36 0 0 0 66 -168")
        use flat_d
  group:
    use lying
    group:
      use opening
      use drawn_blade
      use glint(snip)
      use glint(page + 42f)
      group:
        use bodily
        use rod
      use shining("M 10 -62 L 10 -134 A 46 46 0 0 1 48 -179")
      use flat_d
  group at lands until home+6f:
    pos 0px 0px -18px
    scale 0% -> 100% ease spring(0.4) over 20f
    ellipse 62 62:
      fill linear(#f6f8fa, #c3cbd4 45%, #7e8996, 60deg)
      stroke #6a7480 2px
    ellipse 38 38:
      pos 0px 0px -2px
      fill radial(lit, sun 55%, shade, x=36%, y=32%, r=80%)
    rect 24 5:
      pos 0px 0px -2px
      rotate 30deg
      fill #a86a00

# The blade of the b behind a sheet, from one moment to another.
def far_blade(from, to):
  use ride
  opacity 0%
  opacity 100% at from
  opacity 0% at to
  group:
    scale -100% 100%
    group:
      use opening
      use blade
