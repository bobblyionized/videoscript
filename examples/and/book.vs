# The book: ten pages, one behind the other, and the line goes through all of them at
# their horizons: it is the full stop of the first. Leafing through it makes the sun
# go down.

# A page that has been read is folded over, from its lower right corner on. The fold
# leans by `lean` and goes over the whole page in `quick`. What is folded over is the
# page from behind, the other way round: it leans by twice as much and goes twice as far.
def fold_over(wide, tall, lean, quick, back, sun, high, way):
  group:
    pos (way * cos(lean)) (way * sin(lean)) -> (way * -cos(lean)) (way * -sin(lean)) ease fall over quick
    rotate (lean * 2)
    rect 150 tall:
      pos (wide / -2 - 75px) 0px
      fill linear(alpha(dusky, 0%), alpha(dusky, 42%), 0deg)
      opacity 0% -> 100% over (quick * 0.4)
    panel wide tall:
      fill back
      group:
        opacity 22%
        use scenery(wide, sun, high, mix(back, dusky, 80%))
      in wipe (0deg - lean) quick ease fall
  # The bend catches the light, and there is shadow behind it.
  group:
    pos (way / 2 * cos(lean)) (way / 2 * sin(lean)) -> (way / -2 * cos(lean)) (way / -2 * sin(lean)) ease fall over quick
    rotate lean
    rect 190 2000:
      anchor 100% 50%
      pos 0px 0px
      size 1px 2000px -> 190px 2000px ease fall over (quick * 0.36)
      fill linear(alpha(hot, 0%), alpha(hot, 60%) 70%, alpha(dusky, 10%) 88%, alpha(dusky, 55%), 0deg)
    rect 210 2000:
      pos 105px 0px
      fill linear(alpha(dusky, 50%), alpha(dusky, 16%) 45%, alpha(dusky, 0%), 0deg)

# What is on a page: the sun, `high` px above the horizon, and the ground.
def scenery(wide, sun, high, ground):
  ellipse 475 475:
    pos 0px (360px - high)
    fill sun
  rect wide 260:
    pos 0px 490px
    fill ground

# The number of a page is there to flick past, not to be read.
def number:
  font "Instrument Serif"
  anchor 0% 78.3%
  decorative on

# The first one falls shut in front of us as we rush by. Something shines through it.
def last_page:
  panel 880 1240 until 94f:
    anchor 0% 100%
    pos -740px 140px 3800px
    tilt 0deg -96deg -> 0deg -93deg over 2f -> 0deg -97deg over 2f -> 0deg -94deg over 3f -> 0deg 3deg ease pro over 9f -> 0deg 0deg ease soft over 3f at 38f
    fill paper(cream, amount=50%)
    ellipse 317 317:
      pos 0px 40px -> 0px 80px ease soft over 28f at 56f
      fill lamp
      opacity 0% -> 46% ease soft over 24f at 56f
      blur 18px
    line 296 482 -430 620:
      stroke alpha(#6a3350, 22%) 9px
      blur 5px
    text "the last page":
      font "Instrument Serif"
      size 96px
      anchor 100% 78.3%
      pos 286px 487px
      color ink
    text "480":
      use number
      size 44px
      color alpha(ink, 62%)
      pos -390px 487px
    out wipe 190deg 10f ease fall at 83.5f
  group at 84f until 94f:
    pos -300px -480px 3800px
    use fold_over(880px, 1240px, 10deg, 10f, mix(cream, dusky, 10%), lamp, 280px, 880px * cos(10deg) + 1240px * sin(10deg))

# The others are the evening. They are there from frame 84 on, when the first one hides them.
def evening(order, what, turn, quick, sky, sun, high, lean, tone = ink, paper = cream):
  group at 84f until turn+quick:
    pos -300px -360px (4100px + order * 240px)
    panel 1240 1240:
      fill paper(sky, amount=35%)
      use scenery(1240px, sun, high, mix(sky, dusky, 38%))
      # Where the line goes through it.
      ellipse 26 20:
        pos 300px 360px
        fill mix(ink, dusky, 25%)
      text what:
        use number
        size 55px
        color alpha(tone, 62%)
        pos -420px 369px
      # Half a frame ahead of the fold, whose blur would show it otherwise.
      out wipe (180deg + lean) quick ease fall at (turn - 84.5f)
    group at turn-84f:
      use fold_over(1240px, 1240px, lean, quick, mix(paper, sky, 45%), sun, high, 1240px * cos(lean) + 1240px * sin(lean))

def book:
  use evening(9, "489", 137f, 8f, ink, ink, 0px, 10deg, cream, #c3a6d6)
  use evening(8, "488", 134f, 7f, #4c2f66, #f2483f, -125px, 8deg, cream, #ecc9d8)
  use evening(7, "487", 130f, 7f, #7e3f72, #ff5a36, -38px, 12deg, cream)
  use evening(6, "486", 126f, 7f, #b25470, #ff6f3c, 44px, 9deg, cream)
  use evening(5, "485", 121f, 8f, #da7468, #ff8738, 119px, 13deg)
  use evening(4, "484", 115f, 8f, #f0956b, #ffa037, 200px, 8deg)
  use evening(3, "483", 109f, 8f, #fbb27c, #ffb63a, 288px, 11deg)
  use evening(2, "482", 101f, 9f, #ffcb94, lamp, 381px, 7deg)
  use evening(1, "481", 92f, 9f, #ffe0b5, lamp, 475px, 12deg)
  use last_page
