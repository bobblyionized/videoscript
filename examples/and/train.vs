# The last train. It is one group whose point is its tail light, on the line. Its side
# is a flat sheet that runs away from there to the nose, with a letter in each window.

def window(what, cell):
  group:
    pos (-1663px + cell * 118px) -50px
    rect 100 180 radius 14:
      fill radial(hot, lamp, r=90%)
    text what:
      font "Instrument Serif"
      size 140px
      anchor 50% 78.3%
      pos 0px 62px
      color slab

def wheels(x):
  ellipse 88 88:
    pos x 96px
    fill #171331
    stroke #5a5290 5px
  ellipse 18 18:
    pos x 96px
    fill lamp

def side:
  each x in -1660px, -1560px, -900px, -800px, -640px, -540px, -190px, -90px:
    use wheels(x)
  path "M 0 90 L 0 -250 L -699 -250 L -699 90 Z":
    anchor origin
    fill linear(#5a5290, #221d45, 90deg)
  path "M -739 90 L -739 -250 L -1740 -250 C -1850 -250 -1900 -130 -1952 40 L -1952 78 Q -1952 90 -1940 90 Z":
    anchor origin
    fill linear(#5a5290, #221d45, 90deg)
  rect 40 300:
    pos -719px -60px
    fill #0e0d24
  line 0 -250 -1740 -250:
    stroke alpha(cream, 45%) 4px
  path "M -1752 -200 L -1752 -40 L -1884 -40 C -1864 -110 -1830 -200 -1790 -200 Z":
    anchor origin
    fill linear(hot, lamp, 90deg)
  rect 84 240:
    pos -1309px -40px
    fill #17133a
  line -1309 -150 -1309 70:
    stroke alpha(lamp, 80%) 5px
  each what, cell in "t" 0, "h" 1, "e" 2, "l" 4, "a" 5, "s" 6, "t" 7, "t" 9, "r" 10, "a" 11, "i" 12, "n" 13:
    use window(what, cell)

def rear:
  rect 240 340:
    pos 0px -80px
    fill linear(#443c78, #1a1638, 90deg)
  line -120 -250 120 -250:
    stroke alpha(cream, 45%) 4px
  rect 150 70 radius 10:
    pos 0px -165px
    fill lamp

# The light it throws on the ground: a patch for each window, a cone before its nose,
# which is seen before the train is, and something red behind it.
def patches:
  each cell in 0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 12, 13:
    path "M 0 -50 L -620 -120 L -620 60 L 0 50 Z":
      anchor origin
      pos 0px (-1663px + cell * 118px)
      fill linear(alpha(lamp, 0%), alpha(lamp, 40%), 0deg)
      blur 10px
  path "M 40 -1940 L 220 -1940 L 760 -5200 L -500 -5200 Z":
    anchor origin
    fill linear(alpha(lamp, 0%), alpha(lamp, 26%) 55%, alpha(hot, 62%), 90deg)
    blur 26px
  ellipse 700 1300:
    pos 130px 420px
    fill radial(alpha(coral, 42%), alpha(coral, 0%))

def train:
  group:
    pos -130px 140px 0px
    tilt 90deg 0deg
    use patches
  group:
    pos -120px 0px 0px
    tilt 0deg -90deg
    use side
  use rear
