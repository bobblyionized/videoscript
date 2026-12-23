# The line: from straight in front it is a full stop. It runs straight away from the
# reader of the first card, 140 px above the ground, and everything in the piece
# stands along it.

# A piece of it, `far` px from the full stop: two strips that cross, one upright and
# one level, so that it is as thick from any side, and a hair of light on its top.
def rod(far, long, tone = ink, hair = by_the_sun):
  rect 14 long:
    pos 0px 0px (far + long / 2)
    tilt 90deg 0deg
    fill tone
  rect long 14:
    pos 0px 0px (far + long / 2)
    tilt 0deg 90deg
    fill tone
  rect long 3:
    pos 0px -8px (far + long / 2)
    tilt 0deg 90deg
    fill hot
    use hair

def by_the_sun:
  opacity 35%

# Its near end, as thick as the full stop, and thinner the farther it goes.
def tip:
  path "M -43 0 L -7 -3000 L 7 -3000 L 43 0 Z":
    anchor origin
    tilt 90deg 0deg
    fill ink
  path "M 0 -43 L 3000 -7 L 3000 7 L 0 43 Z":
    anchor origin
    tilt 0deg 90deg
    fill ink
  path "M 0 -43 L 3000 -7 L 3000 -10 L 0 -48 Z":
    anchor origin
    tilt 0deg 90deg
    fill hot
    opacity 0% -> 35% over 6f at 5f

# The next one, behind the full stop of the last card. It is short, and the card hides it from the reader of AND.
def next_line:
  path "M -43 0 L -10 -1500 L 10 -1500 L 43 0 Z":
    anchor origin
    tilt 90deg 0deg
    fill ink
  path "M 0 -43 L 1500 -10 L 1500 10 L 0 43 Z":
    anchor origin
    tilt 0deg 90deg
    fill ink

def post(far, light = never):
  rect 8 140:
    pos 0px 70px far
    fill ink
  rect 2 140:
    pos -5px 70px far
    fill lamp
    use light

def never:
  opacity 0%

# What it throws on the ground, on the side away from the light.
def its_shadow(far, long):
  rect 26 long:
    pos -90px 140px (far + long / 2)
    tilt 90deg 0deg
    fill alpha(#6a3350, 45%)
    blur 8px
