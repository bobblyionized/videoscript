# The toy, 300 across, in the colour that `tint` has at the time. It is made as on a lathe, out of discs that stand one
# behind the other in depth. Seen from the side a disc is a line, or nothing at all. So every part also has the outline it
# has from there, standing along the axle behind all the discs: it fills what they leave open.

# One half, small on the outside and wide at the gap. `spin` says how its face goes round, and `whirl` when that is so fast that
# the dots are a ring. It comes as flat as the mark that it was, and swells as it begins to turn.
def half(spin, whirl):
  # Its outline from the side, one for the side in the light and one for the other, in the colours of the discs' edges.
  each side, high, middle, low, foot in -1px mix(tint, white, 23%) mix(tint, white, 8%) mix(tint, ink, 11%) mix(tint, ink, 41%), 1px mix(tint, ink, 8%) mix(tint, ink, 26%) mix(tint, ink, 40%) mix(tint, ink, 41%):
    path "M 0 -150 C 19 -150 39 -150 58 -121 L 58 121 C 39 150 19 150 0 150 Z":
      anchor origin
      fill linear(mix(tint, white, 25%), high, middle, low, foot, 90deg)
      zindex -1
      pos side 0px
      tilt 0deg -90deg
      scale 0% 100% -> 100% 100% ease arriveSoft over 10f
  # The wall of the slot: its rim is in the light, and the deeper it goes the darker it is. Two halves that lie flat on each
  # other have none.
  ellipse 298 298 at 4f:
    fill radial(mix(tint, ink, 88%) 0%, mix(tint, ink, 84%) 74%, mix(tint, ink, 60%) 90%, mix(tint, ink, 28%) 100%)
    pos 0px 0px 1px
  repeat 24:
    ellipse (300 - 58 * $t * $t * $t) (300 - 58 * $t * $t * $t):
      fill linear(mix(tint, white, 44%), tint 40%, mix(tint, ink, 58%), 62deg)
      pos 0px 0px 0px -> 0px 0px ($t * -58px) ease arriveSoft over 10f
  group:
    pos 0px 0px 0px -> 0px 0px -59px ease arriveSoft over 10f
    ellipse 240 240:
      fill radial(mix(tint, white, 24%), tint 62%, mix(tint, ink, 16%), x=36%, y=30%, r=78%)
    ellipse 116 116:
      fill linear(white, #d5daea, 62deg)
      stroke alpha(ink, 14%) 3px
    group:
      use spin
      ring 90px:
        repeat 10:
          ellipse 13 13:
            fill alpha(white, 82%)
      text "LOOP":
        size 23px
        weight 800
        tracking 1px
        color ink
        pos 0px -38px
    ellipse 180 180:
      fill none
      stroke mix(tint, white, 24%) 19px
      use whirl
    ellipse 40 40:
      fill tint
    # The light stays where it is while the face goes round.
    path "M -106 -22 A 108 108 0 0 1 -22 -106":
      fill none
      stroke alpha(white, 75%) 10px
      taper 45% 45%
      cap round
      anchor origin
    # The paint of the mark, which has no light on it yet.
    group for 8f:
      flat on
      opacity 100% -> 0% ease soft
      ellipse 300 300:
        fill tint
        size 300px 300px -> 240px 240px ease arriveSoft
      ellipse 102 102:
        fill fog
        size 102px 102px -> 116px 116px ease arriveSoft

# Steel from half to half, and the string that is wound on it. `wound` says how much of it there is: at 100% it is full.
let steel = linear(#f7f9fc 0%, #c3c9d6 30%, #7b8394 62%, #4b5160 100%, 90deg)
let twine = linear(mix(ink, white, 46%), mix(ink, white, 24%) 40%, mix(ink, white, 8%), 90deg)
let furrow = linear(mix(ink, white, 14%), ink 40%, mix(ink, black, 40%), 90deg)
def axle(wound):
  rect 40 36:
    fill steel
    zindex -1
    tilt 0deg -90deg
  repeat 11:
    ellipse 36 36:
      fill steel
      pos 0px 0px (20px - $i * 4px)
  group:
    use wound
    group:
      zindex -1
      tilt 0deg -90deg
      rect 38 256:
        fill furrow
      repeat 6:
        rect 5 264 radius 2:
          fill twine
          pos (($i - 2.5) * 6.4px) 0px
    # Six turns side by side, and a furrow after each.
    repeat 6:
      group:
        pos 0px 0px ((2.5 - $i) * 6.4px)
        ellipse 254 254:
          fill furrow
          pos 0px 0px 3.2px
        repeat 3:
          ellipse 264 264:
            fill twine
            pos 0px 0px (2px - $i * 2px)

# Two halves on an axle, with room for the string. They lie flat on each other at first, and spring apart.
def yoyo(spin, whirl, wound):
  use half(spin, whirl):
    pos 0px 0px 0px -> 0px 0px 22px ease spring(0.5) over 36f
    tilt 0deg 180deg
  use axle(wound) at 4f
  use half(spin, whirl):
    pos 0px 0px 0px -> 0px 0px -22px ease spring(0.5) over 36f
