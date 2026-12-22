# Cats in one flat colour. `fur` is the figure and `eye` what is seen in it, so that the palettes of the piece can say which
# colours they are, and two of them can stand in one picture as each other's opposite.

# Sitting, from the front, 890 high. Its 0 0 is the middle of its neck. It looks `look` px to the side, and from `when` on
# `then` px, with its head a little after its eyes. A cat that is cut off by the frame has no use for a `tail`.
def sitting(fur = cat, look = 0, then = look, pupil = 16, wide = pupil, when = 0f, tail = 100%, wag = 7deg):
  group:
    pos 130px 420px
    scale tail
    sway rotate wag every 2b
    path "M 0 0 C 120 40 236 -20 220 -140 C 208 -214 134 -214 124 -158":
      anchor origin
      fill none
      stroke fur 56px
      cap round
  path "M -46 -70 C -120 -10 -178 90 -192 220 C -206 330 -206 400 -176 452 C -166 480 -140 490 -110 490 L -26 490 C -22 466 22 466 26 490 L 110 490 C 140 490 166 480 176 452 C 206 400 206 330 192 220 C 178 90 120 -10 46 -70 Z":
    anchor origin
    fill fur
  group:
    pos 0px -150px
    rotate (look * 0.25deg) -> (then * 0.25deg) ease pro over 6f at (when + 2f)
    use head(fur)
    use eyes(fur, look, then, pupil, wide, when)
    use nose(fur)

# A head from the front, about 380 wide, its 0 0 between the eyes.
def head(fur = cat):
  path "M -132 -96 C -142 -160 -132 -226 -118 -262 C -84 -232 -56 -200 -40 -170 C -14 -178 14 -178 40 -170 C 56 -200 84 -232 118 -262 C 132 -226 142 -160 132 -96 C 176 -50 190 0 178 50 L 214 62 L 174 78 L 200 106 L 152 104 C 120 146 60 164 0 164 C -60 164 -120 146 -152 104 L -200 106 L -174 78 L -214 62 L -178 50 C -190 0 -176 -50 -132 -96 Z":
    anchor origin
    fill fur

def eyes(fur = cat, look = 0, then = look, pupil = 16, wide = pupil, when = 0f):
  each side in -1, 1:
    group:
      pos (side * 78px) 0px
      scale (side * 100%) 100%
      path "M -54 14 C -34 -28 22 -42 54 -14 C 40 32 -18 44 -54 14 Z":
        anchor origin
        fill eye
      ellipse pupil 58:
        fill fur
        size (pupil * 1px) 58px -> (wide * 1px) 58px ease pop over 6f at when
        pos (side * look * 1px) 0px -> (side * then * 1px) 0px ease pro over 4f at when

def nose(fur = cat, down = 52px):
  path "M -20 0 L 20 0 C 17 16 7 24 0 26 C -7 24 -17 16 -20 0 Z":
    anchor origin
    fill eye
    pos 0px down
  each side in -1, 1:
    each y, turn in 0px -8deg, 20px 3deg, 40px 14deg:
      line 0 0 (side * 190) 0:
        anchor if(side > 0, 0%, 100%) 50%
        stroke fur 5px
        cap round
        taper 0% 70%
        pos (side * 150px) (74px + y)
        rotate (side * turn)

# The same head with its mouth wide open and its eyes shut.
def scream(fur = cat):
  path "M -150 -60 C -190 -110 -220 -170 -226 -226 C -170 -222 -110 -200 -74 -166 C -26 -180 26 -180 74 -166 C 110 -200 170 -222 226 -226 C 220 -170 190 -110 150 -60 C 184 -20 196 30 186 84 L 226 92 L 186 114 L 212 146 L 166 146 C 146 224 80 276 0 276 C -80 276 -146 224 -166 146 L -212 146 L -186 114 L -226 92 L -186 84 C -196 30 -184 -20 -150 -60 Z":
    anchor origin
    fill fur
  path "M -104 70 C -84 44 -40 50 0 62 C 40 50 84 44 104 70 C 122 150 82 242 0 242 C -82 242 -122 150 -104 70 Z":
    anchor origin
    fill eye
  path "M -86 48 L -66 126 L -40 52 Z M 86 48 L 66 126 L 40 52 Z M -52 244 L -42 196 L -26 246 Z M 52 244 L 42 196 L 26 246 Z":
    anchor origin
    fill fur
  each side in -1, 1:
    path "M -48 -34 L 30 0 L -44 30":
      anchor origin
      fill none
      stroke eye 15px
      cap round
      join round
      pos (side * -92px) -28px
      scale (side * 100%) 100%
  use nose(fur, 18px)

# Head and neck from the side, crying out. It looks to the right; its 0 0 is the middle of the skull.
def crying(fur = cat):
  path "M -96 -128 L -60 -256 C -16 -226 24 -186 44 -142 Z":
    anchor origin
    fill fur
  path "M -20 -150 C 40 -152 98 -122 130 -80 C 146 -62 170 -54 194 -42 C 208 -35 212 -18 202 -6 C 198 2 192 6 186 8 C 194 20 190 38 174 42 L 166 42 L 156 92 L 140 46 C 108 46 74 56 58 88 C 52 104 56 120 70 134 C 88 152 110 164 126 172 L 138 126 L 152 182 C 166 190 168 208 156 218 C 130 232 86 222 46 204 C 24 260 22 340 60 470 L 260 2200 L -420 2200 L -220 470 C -214 330 -206 200 -150 96 C -178 46 -180 -30 -146 -84 L -206 -214 C -140 -212 -64 -186 -20 -150 Z":
    anchor origin
    fill fur
  path "M 40 -44 C 58 -22 86 -20 106 -38":
    anchor origin
    fill none
    stroke eye 11px
    cap round

# An arm that reaches up, its paw at 0 0, and is lost in the dark `long` below. `mark` is the colour of its stripes.
def paw(fur = cat, mark = eye, long = 420):
  rect 108 long:
    fill linear(fur, fur 62%, alpha(fur, 0%), 90deg)
    pos 0px (long * 0.5px)
  repeat 3:
    path "M -54 0 C -30 -22 30 -22 54 0 L 54 24 C 30 4 -30 4 -54 24 Z":
      anchor origin
      fill mark
      pos 0px (130px + $i * 64px)
  ellipse 176 150:
    fill fur
    pos 0px 14px
  each x, y in -62 -40, -22 -66, 22 -66, 62 -40:
    path "M -9 0 L 0 -40 L 9 0 Z":
      anchor origin
      fill mark
      pos (x * 1.15px) (y * 1px - 24px)
      rotate (x * 0.3deg)
    ellipse 56 72:
      fill fur
      pos (x * 1px) (y * 1px)
      rotate (x * 0.3deg)
