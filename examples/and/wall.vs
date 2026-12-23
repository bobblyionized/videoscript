# The folded paper: one strip with six faces, folded like stairs.
#
# Three of them stand square to whoever reads THE END, one behind the other. The
# farther back, the larger, by just as much as it is farther: `k` is 1 + e / 2000,
# since the reader's eye is 2000 px in front. So from there the three close to one
# flat card, and nobody can tell.
#
# The three between them lie along the lines of that reader's sight. From there they
# have no width at all. One step aside and they are seen, from the other side they
# are the only ones that are, and they say AND.
#
# All places here are those on the card: to the right, down, and away from the eye.

def letter(what, big, tall, foot, tone):
  text what:
    font "Instrument Serif"
    size big
    scale 100% tall
    anchor 50% 78.3%
    pos 0px foot
    color tone

# A sheet of THE END. `left` and `right` are its edges on the card, `skin` its colour.
# `fold` and `edges` are what the crease and the cut edge do: they are hardly seen while
# the card is flat. At its foot it throws a soft shadow.
def sheet(what, left, right, k, skin, fold, edges):
  group:
    pos ((left + right) / 2 * k) 0px ((k - 1) * 2000px)
    rect ((right - left) * k) (30px * k):
      pos 0px (393px * k)
      fill alpha(dusky, 42%)
      blur (9px * k)
    rect ((right - left) * k) (780px * k):
      use skin
    rect (110px * k) (780px * k):
      pos ((right - left) / 2 * k - 55px * k) 0px
      fill linear(alpha(ink, 0%), alpha(ink, 30%), 0deg)
      use fold
    line ((left - right) / 2 * k) (-390px * k) ((left - right) / 2 * k) (390px * k):
      stroke white 4px
      use edges
    use letter(what, 560px * k, 128%, 293px * k, ink)

# A sheet of AND: a pane of thin paper, dark until light comes through it at `lit`.
# The letter on it has the colour of the dark, so it is not there before. `rim` is the
# light on its edge that lets us see the dark sheet.
def pane(what, shape, x, e, angle, big, tall, foot, lit, rim = never):
  group:
    pos x 0px e
    tilt 0deg angle
    path shape:
      fill slab
    line 196px -538px 196px 538px:
      stroke hot 5px
      use rim
    path shape:
      fill radial(hot, hot, x=85%, y=35%, r=110%) -> radial(hot, lamp, x=85%, y=35%, r=110%) ease arriveSoft over 10f at lit
      in wipe 180deg 4f ease linear at lit
    use letter(what, big, tall, foot, slab)

let pane_d = "M 0 -464.1 L 380.3 -390 L 380.3 390 L 0 464.1 Z"
let pane_n = "M 0 -538.2 L 383.2 -464.1 L 383.2 464.1 L 0 538.2 Z"
let pane_a = "M 0 -612.3 L 396.7 -538.2 L 396.7 538.2 L 0 612.3 Z"

# The full stop is a disc beside the card.
def full_stop(lands = stands):
  ellipse 86 86:
    pos 512px 250px
    fill ink
    use lands

def stands:
  scale 100%

# What the sheets throw on the ground lies in a plane that goes through the reader's eye
# as well. So the reader of the flat card sees nothing of it, not even a line.
def on_the_ground(what):
  group:
    pos 0px 390px
    tilt 101.03deg 0deg
    use what

# In the evening the sun stands to the right of the reader.
def shadows:
  each shape in "M 80 0 L 420 0 L -10 -194 L -350 -194 Z", "M -309 -387 L 95 -387 L -417 -617 L -821 -617 Z", "M -828 -774 L -359 -774 L -952 -1041 L -1421 -1041 Z":
    path shape:
      anchor origin
      fill alpha(dusky, 50%)
      blur 9px
      grit 40%

# In the morning it stands behind the panes, and shines through them.
def lights:
  each shape, lit in "M 80 0 L 95 -387 L -250 -387 L -265 0 Z" d_lit, "M -309 -387 L -359 -774 L -760 -774 L -710 -387 Z" n_lit, "M -828 -774 L -942 -1161 L -1420 -1161 L -1306 -774 Z" a_lit:
    path shape:
      anchor origin
      fill linear(alpha(lamp, 0%), alpha(lamp, 70%), 0deg)
      blur 9px
      opacity 0% -> 100% ease arriveSoft over 10f at lit
      opacity 100% -> 0% ease soft over 24f at home-30f

def the_the:
  text "THE":
    font "Instrument Serif"
    size 102px
    tracking 8px
    pos -107px -365px 380px
    color ink

# At the start it is nothing but a card that says THE END, until we step aside.
def card:
  use on_the_ground(shadows)
  use sheet("E", -600px, -260px, 1.38, by_day, opens, opens_wide)
  path pane_n:
    pos -334.1px 0px 570px
    tilt 0deg -82.593deg
    fill behind
  use sheet("N", -260px, 80px, 1.19, by_day, opens, opens_wide)
  use the_the
  path pane_d:
    pos 87.6px 0px 190px
    tilt 0deg -92.291deg
    fill behind
  use sheet("D", 80px, 420px, 1, by_day, never, opens_wide)

def by_day:
  fill paper(cream, amount=50%)

def opens:
  opacity 8% -> 100% over 10f at 4f

def opens_wide:
  opacity 0% -> 60% over 8f at 6f

# The same paper when we come upon it from its other side. At the end the full stop
# lands beside it, and a small jolt goes through the sheets, from the near one back.
def fold:
  use on_the_ground(lights)
  use pane("A", pane_a, -885px, 950px, -73.301deg, 640px, 166%, 432px, a_lit, rim)
  group:
    use jolted(4f)
    use sheet("E", -600px, -260px, 1.38, out_of_the_dark, closes, closes_flat)
  use pane("N", pane_n, -334.1px, 570px, -82.593deg, 640px, 144%, 376px, n_lit)
  group:
    use jolted(2f)
    use sheet("N", -260px, 80px, 1.19, out_of_the_dark, closes, closes_flat)
    use the_the
  use pane("D", pane_d, 87.6px, 190px, -92.291deg, 640px, 123%, 321px, d_lit)
  group:
    use jolted(0f)
    use sheet("D", 80px, 420px, 1, out_of_the_dark, never, closes_flat)

def jolted(late):
  pos 0px 0px -> 0px -14px ease toss over 2f -> 0px 0px ease fall over 3f at (home + 2f + late)

def rim:
  opacity 0% -> 70% over 6f at n_lit
  opacity 70% -> 0% over 6f at a_lit

def out_of_the_dark:
  fill paper(shade, amount=50%) -> paper(cream, amount=50%) ease soft over 26f at round

def closes:
  opacity 100% -> 8% over 12f at home-12f

def closes_flat:
  opacity 0% -> 60% over 20f at round
  opacity 60% -> 0% over 10f at home-12f
