# Cats in one flat colour. `fur` is the figure and `eye` what is seen in it, so that the palettes of the piece can say which
# colours they are, and two of them can stand in one picture as each other's opposite.

# Sitting, from the front, 890 high. Its 0 0 is the middle of its neck. It looks `look` px to the side, and from `when` on
# `then` px, with its head a little after its eyes. A cat that is cut off by the frame has no use for a `tail`.
def sitting(fur = cat, look = 0, then = look, pupil = 16, wide = pupil, when = 0f, tail = 100%, wag = 7deg, swing = 0deg, iris = eye, reach = 190):
  group:
    pos 130px 420px
    scale tail
    rotate swing -> 0deg ease bezier(0.4, 0, 0.8, 0.5) over 6f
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
    use eyes(fur, look, then, pupil, wide, when, iris)
    use nose(fur, iris=iris, reach=reach)

# A head from the front, about 380 wide, its 0 0 between the eyes.
def head(fur = cat):
  path "M -132 -96 C -142 -160 -132 -226 -118 -262 C -84 -232 -56 -200 -40 -170 C -14 -178 14 -178 40 -170 C 56 -200 84 -232 118 -262 C 132 -226 142 -160 132 -96 C 176 -50 190 0 178 50 L 214 62 L 174 78 L 200 106 L 152 104 C 120 146 60 164 0 164 C -60 164 -120 146 -152 104 L -200 106 L -174 78 L -214 62 L -178 50 C -190 0 -176 -50 -132 -96 Z":
    anchor origin
    fill fur

def eyes(fur = cat, look = 0, then = look, pupil = 16, wide = pupil, when = 0f, iris = eye):
  each side in -1, 1:
    group:
      pos (side * 78px) 0px
      scale (side * 100%) 100%
      path "M -54 14 C -34 -28 22 -42 54 -14 C 40 32 -18 44 -54 14 Z":
        anchor origin
        fill iris
      ellipse pupil 58:
        fill fur
        size (pupil * 1px) 58px -> (wide * 1px) 58px ease pop over 6f at when
        pos (side * look * 1px) 0px -> (side * then * 1px) 0px ease pro over 4f at when

# `reach` is how long the whiskers are.
def nose(fur = cat, down = 52px, iris = eye, reach = 190):
  path "M -20 0 L 20 0 C 17 16 7 24 0 26 C -7 24 -17 16 -20 0 Z":
    anchor origin
    fill iris
    pos 0px down
  each side in -1, 1:
    each y, turn in 0px -8deg, 20px 3deg, 40px 14deg:
      line 0 0 (side * reach) 0:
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
  path "M -86 48 L -66 116 L -40 52 Z M 86 48 L 66 116 L 40 52 Z M -52 244 L -42 206 L -26 246 Z M 52 244 L 42 206 L 26 246 Z":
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

# From the side, screaming with all it has: the head of the others, their short neck, and the same shut eye. It looks to the
# right. Its 0 0 is the tip of its nose, so two of them that are mirrored there touch, and grow from where they touch.
# `inside` is what is seen in its ear and in its mouth, and the colour of its eye and its whiskers.
def crying(fur = cat, inside = eye, mouth = inside):
  group:
    pos -193px 36px
    path "M -20 -140 C -2 -192 22 -236 56 -268 C 80 -226 90 -172 84 -112 Z":
      anchor origin
      fill fur
    path "M 150 44 C 112 40 64 46 30 90 C 28 132 56 166 100 188 C 90 142 104 88 150 44 Z":
      anchor origin
      fill mouth
    path "M -158 30 C -180 -26 -170 -86 -128 -122 C -146 -172 -154 -228 -142 -284 C -102 -254 -64 -210 -40 -158 C 20 -172 80 -150 110 -102 C 118 -88 128 -78 142 -72 C 166 -64 190 -56 193 -36 C 195 -22 188 -12 176 -6 C 192 4 195 28 178 40 C 168 48 158 50 148 49 L 137 112 L 110 49 C 80 48 48 64 32 94 C 30 132 54 160 84 177 L 100 130 L 112 187 C 132 192 142 208 136 224 C 126 244 94 248 62 238 C 32 230 8 214 -10 196 C 0 240 110 350 124 560 L 124 2200 L -350 2200 L -350 640 C -346 480 -300 326 -210 204 L -240 192 L -200 162 L -224 134 L -174 112 C -168 84 -166 56 -158 30 Z":
      anchor origin
      fill fur
    path "M -122 -146 C -132 -178 -136 -210 -130 -242 C -106 -220 -84 -192 -68 -162 C -88 -160 -106 -154 -122 -146 Z":
      anchor origin
      fill inside
    path "M -44 -34 L 34 0 L -40 32":
      anchor origin
      fill none
      stroke inside 15px
      cap round
      join round
      pos 54px -44px
    each y, turn in 2px 176deg, 8px 166deg, 14px 154deg:
      line 0 0 170 0:
        anchor 0% 50%
        stroke inside 5px
        cap round
        taper 0% 70%
        pos 110px y
        rotate turn

# An arm that reaches up and shows the inside of its paw. Its 0 0 is the middle of the paw, and `long` is how far down it goes:
# its end is for something else to hide. `mark` is the colour of its pads and its stripes. `covered` is the side on which another
# paw lies on it, -1 or 1: there it has no claw, for only a thorn of it would be seen.
def paw(fur = cat, mark = eye, long = 420, claws = fur, covered = 0):
  rect 104 long:
    fill fur
    pos 0px (long * 0.5px)
  repeat 3:
    path "M -52 0 C -30 -20 30 -20 52 0 L 52 22 C 30 2 -30 2 -52 22 Z":
      anchor origin
      fill mark
      pos 0px (128px + $i * 58px)
  each x, y, turn in -76 -18 -34deg, -29 -62 -11deg, 29 -62 11deg, 76 -18 34deg:
    group:
      pos (x * 1px) (y * 1px)
      rotate turn
      path "M -13 -20 C -12 -46 -6 -64 6 -78 C 10 -58 13 -40 13 -20 Z":
        anchor origin
        fill claws
        scale (if(x < 0, -1, 1) * 100%) 100%
        opacity if(x * covered > 60, 0%, 100%)
      ellipse 58 82:
        fill fur
  path "M -84 6 C -84 -40 -46 -58 0 -58 C 46 -58 84 -40 84 6 C 84 58 56 90 52 120 L -52 120 C -56 90 -84 58 -84 6 Z":
    anchor origin
    fill fur
  each x, y, turn in -76 -24 -34deg, -29 -68 -11deg, 29 -68 11deg, 76 -24 34deg:
    ellipse 28 40:
      fill mark
      pos (x * 1px) (y * 1px)
      rotate turn
  path "M 0 -24 C 24 -24 32 -2 46 12 C 62 30 46 54 24 48 C 10 44 -10 44 -24 48 C -46 54 -62 30 -46 12 C -32 -2 -24 -24 0 -24 Z":
    anchor origin
    fill mark

# How a head that leans over something goes down to it at `when`, stays there for as long as one sniff, and comes up at once.
def nod(when):
  rotate 14deg -> 29deg ease pro over 7f -> hold 3f -> 6deg ease pro over 6f -> 12deg ease soft over 9f at when

# From the side, leaning over something. Its 0 0 is the middle of the skull. Its whiskers are a part of their own, `feeling`,
# because they reach out in front of what it leans over.
def leaning(fur = cat, when = 0f):
  path "M -130 -70 C -240 -60 -360 20 -460 160 C -580 320 -640 520 -650 960 L 70 960 C 60 720 24 560 -6 450 C -34 350 -20 250 70 110 Z":
    anchor origin
    fill fur
  group:
    use nod(when)
    path "M 24 -130 L 66 -276 C 104 -236 122 -180 118 -90 Z":
      anchor origin
      fill fur
    path "M 4 -150 C 56 -150 104 -122 126 -76 C 134 -60 146 -46 166 -34 C 182 -25 190 -12 185 3 C 196 11 199 28 190 42 C 184 51 174 55 163 57 C 167 74 158 92 136 102 C 106 116 70 124 40 132 C -20 148 -84 148 -130 122 C -178 80 -184 -36 -128 -104 L -112 -296 C -56 -260 -12 -208 4 -150 Z":
      anchor origin
      fill fur
    path "M -96 -246 L -106 -134 L -30 -150 C -46 -188 -68 -222 -96 -246 Z":
      anchor origin
      fill eye
    path "M 44 -46 C 74 -54 102 -52 130 -40 C 112 -10 68 -8 44 -46 Z":
      anchor origin
      fill eye
    ellipse 18 32:
      fill fur
      pos 98px -34px -> 109px -36px ease pro over 4f at (when + 13f)
    path "M 160 -37 C 182 -28 192 -14 185 3 C 172 1 160 -12 160 -37 Z":
      anchor origin
      fill eye
    # The mouth begins at the lip and ends in the cheek.
    path "M 165 57 C 146 62 118 56 98 34":
      anchor origin
      fill none
      stroke eye 8px
      cap round
      taper 0% 60%
    each x, y in 150 18, 138 30, 154 36:
      ellipse 7 7:
        fill eye
        pos (x * 1px) (y * 1px)

# The whiskers of the one that is `leaning`: the same place and the same `when`, and in front of what it leans over.
def feeling(fur = cat, when = 0f):
  group:
    use nod(when)
    each y, turn in 14px -20deg, 26px -5deg, 38px 10deg:
      line 0 0 180 0:
        anchor 0% 50%
        stroke fur 5px
        cap round
        taper 0% 70%
        pos 150px y
        rotate turn

# A leg that has given up: it stands, and its paw hangs from it. Its 0 0 is where it begins.
def limp(fur = cat, long = 170):
  path "M -10 30 C -22 -40 -20 -100 0 -160":
    scale 100% (long / 170 * 100%)
    anchor origin
    fill none
    stroke fur 66px
    cap round
  group:
    pos 26px (0px - long)
    rotate 38deg
    ellipse 118 78:
      fill fur
    each y in -16, 2, 20:
      line 34 y 54 (y * 1.1):
        stroke eye 6px
        cap round

# On its back and at the end of its strength. Its 0 0 is on the ground under the middle of it; the head lies at the left and
# looks up.
def starved(fur = cat, when = 0f):
  path "M 372 -34 C 440 -4 520 0 546 -56 C 562 -96 528 -128 494 -108":
    anchor origin
    fill none
    stroke fur 44px
    cap round
  each x, turn, long in 356px 26deg 150, 286px 4deg 180:
    group:
      pos x -92px
      rotate turn
      sway rotate 3deg every 2b
      use limp(fur, long)
  path "M -346 -24 C -350 -116 -262 -180 -158 -182 C -66 -184 4 -138 66 -94 C 116 -62 166 -58 206 -84 C 256 -122 336 -136 388 -92 C 432 -52 430 0 380 8 L -300 8 C -330 6 -346 0 -346 -24 Z":
    anchor origin
    fill fur
  # Its ribs can be counted.
  repeat 5:
    path "M 0 0 C 26 34 24 84 -6 124":
      anchor origin
      fill none
      stroke eye 9px
      cap round
      taper 30% 50%
      pos (-258px + $i * 48px) (-134px - 16px * sin($i * 40deg) + 6px * $i)
  group:
    pos -78px -160px
    rotate 14deg
    sway rotate 4deg every 2b
    use limp(fur, 130)
  group:
    pos -452px -118px
    rotate -84deg
    scale 84%
    use head(fur)
    use eyes(fur, 14, 14, 20, 34, when)
    path "M -26 84 C -10 74 30 74 44 88 C 46 116 26 132 6 130 C -16 128 -28 108 -26 84 Z":
      anchor origin
      fill eye
    path "M 14 100 C -20 92 -76 90 -112 104 C -140 116 -136 150 -106 152 C -66 154 -10 146 16 128 Z":
      anchor origin
      fill rose
    use nose(fur)
