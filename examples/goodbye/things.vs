# The things that are cut, and what they are cut out of. Each sheet is drawn once and used whole and in halves.

# The label, 1120 by 520, counted from its middle. It is the strip that is left of a page: its lower edge is a dashed line, cut along.
def label(left, right, life = quiet):
  rect 1120 520:
    fill paper(cream, amount=40%)
  line -560 258 560 258:
    pos 0px 258px
    stroke print 4px
    dash 26px 16px
  group:
    pos 37px 120px
    use left
    use goo(life)
  group:
    pos 37px 120px
    use right
    use ye(life)

# The front of the parcel, 1112 by 1040, counted from its middle.
def front:
  rect 1112 1040 radius 4:
    fill paper(kraft, amount=70%)
  rect 1112 1040 radius 4:
    fill stripes(alpha(flute, 0%), alpha(flute, 85%), gap=26px, width=14%, angle=0deg)
  rect 1112 1040 radius 4:
    fill linear(alpha(white, 14%), alpha(white, 0%) 30%, alpha(umber, 0%) 55%, alpha(umber, 26%), 62deg)
  # This side up.
  group:
    pos 440px -372px
    opacity 42%
    each x in -34px, 34px:
      path "M 0 46 L 0 -34 M -24 -12 L 0 -40 L 24 -12":
        pos x 0px
        fill none
        stroke print 13px
    line -66 66 66 66:
      pos 0px 66px
      stroke print 13px
  group:
    pos -62px 160px
    use car
    use oard

# The box behind the front: a rear wall and four sides, 200 px deep.
def inside:
  rect 1112 1040:
    pos 0px 0px 200px
    fill linear(#8a5a33, #5a371d, 90deg)
  rect 200 1040:
    pos -556px 0px 100px
    tilt 0deg 90deg
    fill #4a2c17
  rect 200 1040:
    pos 556px 0px 100px
    tilt 0deg 90deg
    fill #9a6839
  rect 1112 200:
    pos 0px -520px 100px
    tilt 90deg 0deg
    fill #3f2613
  rect 1112 200:
    pos 0px 520px 100px
    tilt 90deg 0deg
    fill #a8743f

# The handbag, counted from the middle of its body, 1040 by 700.
def handbag:
  path "M -210 -335 C -210 -610 210 -610 210 -335":
    anchor origin
    fill none
    stroke shade 42px
  path "M -214 -340 C -214 -604 200 -612 206 -342":
    anchor origin
    fill none
    stroke lit 13px
  path "M -480 -350 L 480 -350 Q 500 -350 503 -328 L 530 290 Q 533 350 474 350 L -474 350 Q -533 350 -530 290 L -503 -328 Q -500 -350 -480 -350 Z":
    anchor origin
    fill linear(lit, sun 38%, shade, 66deg)
  line -488 322 488 322:
    pos 0px 322px
    stroke #b97a08 5px
    dash 16px 10px
  path "M -492 -352 L 492 -352 Q 504 -352 505 -338 L 517 62 Q 260 158 0 158 Q -260 158 -517 62 L -505 -338 Q -504 -352 -492 -352 Z":
    anchor origin
    fill linear(#ffe08a, #ffcb4a 45%, #f6b021, 78deg)
    shadow #6b3c00aa 26px 4px 14px
  path "M -499 44 Q -255 136 0 136 Q 255 136 499 44":
    anchor origin
    fill none
    stroke #b97a08 5px
    dash 16px 10px
  each x in -210px, 210px:
    rect 74 92 radius 18:
      pos x -306px
      fill linear(#ffd463, #e39a16, 90deg)
    ellipse 62 62:
      pos x -340px
      fill none
      stroke steel 13px
    ellipse 62 62:
      pos (x + 1px) -338px
      fill none
      stroke #eef2f5 4px
      trim 60% 95%
  group:
    pos 62px -6px
    use han
    use ag

def coin:
  ellipse 84 84:
    fill linear(lit, sun 40%, shade, 60deg)
    stroke #b97a08 3px
  ellipse 60 60:
    fill none
    stroke #b97a08 5px

def key:
  ellipse 62 62:
    pos 0px -62px
    fill none
    stroke #8b97a3 17px
  path "M 0 -28 L 0 88 M 0 48 L 32 48 M 0 80 L 38 80":
    anchor origin
    fill none
    stroke #8b97a3 17px
  line -5 -26 -5 84:
    pos -5px 29px
    stroke #dfe5ea 5px
