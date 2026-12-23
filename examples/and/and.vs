# And: a video that begins with THE END.
#
# The full stop is the near end of a long line. The camera follows it, through the
# last page, the last train and the last light, and comes up on the other side of the
# same three letters, where they say AND. One scene, one camera, no cut.

project "and" 1440x1080 @24

palette ink #1a1736, cream #fff3df, lamp #ffc93c, hot #ffe9a3, coral #ff5a36, slab #14122b, shade #3a2a55, behind #c98a3a, dusky #6b2c50
palette high #f8cda0, middle #f2a878, low #e8905f

tempo 120

mark dusk at 138f
mark dark at 214f
mark swap at 253f
mark sun_up at 276f
mark dawn at 288f
mark d_lit at 300f
mark n_lit at 312f
mark a_lit at 336f
mark round at 384f
mark home at 456f

expect text readable
expect contrast >= 4.5
expect margin >= 3%
expect fonts <= 1
expect still <= 0.5s

include "wall.vs"
include "line.vs"
include "book.vs"
include "train.vs"

def small:
  font "Instrument Serif"
  size 112px
  color cream
  anchor 0% 78.3%

# The light on the line: at night the train's, before it and behind it, in the morning the sun's.
def of_the_night:
  opacity 0% -> 30% over 1f at dusk
  opacity 30% -> 100% over 10f at dusk+2f
  opacity 100% -> 0% over 8f at dark

def of_the_train:
  opacity 100% -> 0% over 8f at dark

def of_the_sun:
  opacity 0% -> 80% over 6f at dawn

def lands:
  scale 122% -> 100% ease arrive over 7f at home

scene and for 480f:
  note "THE END., flat, like the last page of a story" at 0f
  note "One step aside: the card is three sheets, and the full stop is the near end of a line" at 18f
  note "Along the line, close past the paper" at 42f
  note "The last page falls shut in front of us. Something shines through it" at 72f
  note "It is folded over, and so is each page behind it, faster and faster" at 90f
  note "A flip book: page by page the sun goes down" at 118f
  note "The last of it, and then it is dark" at 135f
  note "A train comes past us from behind" at 158f
  note "Its windows are the words" at 190f
  note "It leaves, and only its lamp is left" at 220f
  note "The lamp is the full stop of the last light. Then it goes out" at 246f
  note "The words change places" at 257f
  note "The light lasts, and its full stop is the sun" at 281f
  note "A dark wall. One pane lights up, then the next" at 306f
  note "AND" at 346f
  note "The sun comes up behind it" at 376f
  note "Around the paper: for a moment it says both" at 413f
  note "THE END., and from the beginning" at 470f
  grain 4%
  vignette 6%
  # The field goes through the hours: evening, night, and the same evening again.
  bg linear(high, middle 60%, low, 90deg)
  palette high #f0b58c, middle #e0906f, low #cc7a60 ease linear over 9f at 100f
  palette high #c9787a, middle #a65a6c, low #8c4a62 ease linear over 17f at 109f
  palette high #5b3767, middle #43295d, low #33204c ease linear over 14f at 126f
  palette high #12102a, middle #1a1736, low #0f0d22 ease linear over 6f at 140f
  palette middle #35306a ease soft over 8f at 150f
  palette middle #1a1736 ease soft over 18f at 204f
  palette high #2a2250, middle #4c2f66, low #3a2350 ease soft over 24f at dawn
  palette high #4c2f66, middle #8a4470, low #6a355c ease soft over 12f at n_lit
  palette high #8a4a72, middle #c9667a, low #a9506a ease soft over 44f at a_lit
  palette high #d98a78, middle #e58368, low #cf6c5a ease linear over 40f at a_lit+44f
  palette high #f8cda0, middle #f2a878, low #e8905f ease soft over 26f at a_lit+84f
  # One camera. `look` is where it looks, its eye is 2000 px in front of that.
  look 231.395px 291.931px -156.111px -> 322.5px 331.3px 56.8px ease soft over 25f -> 420px 290px 3800px ease bezier(0.65, 0, 0.45, 0.882) over 28f -> 420px 290px 4600px ease linear over 28f -> 420px 290px 6960px ease bezier(0.333, 0.226, 0.667, 0.472) over 56f -> 668.3px 300px 7930.5px ease linear over 12f -> 365.8px 464.7px 7866.8px ease bezier(0.3, 0.25, 0.5, 1) over 16f -> 283.9px 464.7px 10089.6px ease linear over 34f -> 559.6px 540px 12793.6px ease bezier(0.3, 0.2, 0.4, 1) over 28f -> 559.6px 540px 12996.6px ease linear over 58f -> 1360px 105px 17500px ease smooth over 36f at 3f
  look 1360px 105px 17500px -> 1360px 105px 17610px ease linear over 48f -> 1608.9px 105px 18183.3px ease bezier(0.4, 0, 0.6, 0.793) over 29f -> 1671.1px 105px 18326.7px ease linear over 14f -> 1920px 105px 18900px ease bezier(0.4, 0.207, 0.6, 1) over 29f at a_lit
  orbit 14.253deg -7.125deg -> 20deg 16deg ease soft over 25f -> 0deg 0deg ease bezier(0.65, 0, 0.45, 0.882) over 28f -> hold 84f -> -8deg 0deg ease linear over 12f -> -56deg 3deg ease bezier(0.3, 0.25, 0.5, 1) over 16f -> -52deg 3deg ease linear over 34f -> 4.6deg 0deg ease soft over 28f -> hold 58f -> 0deg 0deg ease smooth over 36f at 3f
  orbit 0deg 0deg -> 40deg 0deg ease bezier(0.4, 0, 0.6, 0.793) over 29f -> 50deg 0deg ease linear over 14f -> 90deg 0deg ease bezier(0.4, 0.207, 0.6, 1) over 29f at round
  zoom 100% -> 91% ease bezier(0.4, 0, 0.6, 0.793) over 29f -> hold 14f -> 100% ease bezier(0.4, 0.207, 0.6, 1) over 29f at round
  # Everything counts from the middle of the full stop: to the right, down, and away.
  group:  #world
    pos 720px 540px 0px
    group at sun_up until home:  #sun
      pos 0px 0px 24900px -> 1600px -60px 24900px ease smooth over 36f -> hold 12f -> 2360px -1409px 24900px ease soft over 48f at dawn
      scale 100% -> 1350% ease smooth over 36f -> hold 12f -> 2590% ease soft over 48f at dawn
      ellipse 260 260:
        fill radial(alpha(#ff9a62, 60%), alpha(#ff9a62, 22%) 50%, alpha(#ff9a62, 0%))
        opacity 0% -> 100% ease soft over 30f at dawn
      # It comes up out of the haze, so its lower edge is not to be seen.
      ellipse 111 111:
        fill linear(coral, coral 45%, coral 92%, 90deg) -> linear(#ff8a4a, #ff6238 45%, alpha(#ff6238, 0%) 92%, 90deg) ease smooth over 36f -> hold 12f -> linear(#ffbe6a, #ff8048 45%, alpha(#ff8048, 0%) 92%, 90deg) ease soft over 48f at dawn
        scale 0% -> 100% ease pop over 6f
      ellipse 111 111 until dawn+12f:
        fill coral
        glow 50px 80%
        scale 0% -> 100% ease pop over 6f
        opacity 100% -> 0% over 12f at dawn
    group until 100f:  #near
      use tip
      use rod(3000px, 800px)
      group:
        opacity 0% -> 100% over 8f at 8f
        use its_shadow(0px, 3800px)
        repeat 5:
          use post(1200px + $i * 600px)
    use book
    use rod(3800px, 540px)
    repeat 8 as gap until 160f:
      use rod(4340px + $gap * 240px, 240px)
    # At night each piece is there until the train has come to it, and the train pulls its own.
    each far, long, gone in 6260px 1200px 156f, 7460px 1500px 169f, 8960px 1500px 191f, 10460px 1500px 208f, 11960px 1500px 215f, 13460px 1500px 220f, 14960px 1500px 224f, 16460px 1500px 228f:
      group until dawn:
        opacity 100% -> 0% over 1f at gone
        use rod(far, long, ink, of_the_night)
    # In the morning it begins at the full stop of the words, as it did on the two sheets before.
    group at dawn until round+20f:
      opacity 100% -> 0% over 14f at round+6f
      each far, long in 12900px 1100px, 14000px 1200px, 15200px 1200px, 16400px 2100px:
        use rod(far, long, ink, of_the_sun)
      repeat 9:
        use post(13500px + $i * 600px, by_the_sun)
    group at 146f until 254f:  #train
      pos 0px 0px 855px -> 0px 0px 7310px ease bezier(0.2, 0.5, 0.4, 0.865) over 22f -> 0px 0px 9556px ease linear over 34f -> 0px 0px 30356px ease bezier(0.333, 0.053, 0.667, 0.386) over 50f
      group:
        opacity 100% -> 0% over 8f at 66f
        use rod(-4200px, 4200px, ink, of_the_train)
      use train
      ellipse 60 60:  #tail
        size 60px 60px -> 110px 110px ease soft over 10f at 70f
        fill coral
        glow 60px 90%
        opacity 100% -> 0% over 6f at 100f
    repeat 4 at 150f until 218f:
      rect 22 1040:
        pos -1150px -380px (6800px + $i * 1240px)
        fill #0b0a1c
    text "the" at 224f until 306f:
      use small
      pos -482.6px 18px 12900px -> -482.6px 8px 12900px ease arrive over 5f
      pos -482.6px 8px 12900px -> -517.1px 8px 12900px ease pro over 10f at swap
      opacity 0% -> 100% over 2f
    text "last" at 230f until swap+11f:
      use small
      pos -342.1px 18px 12900px -> -342.1px 8px 12900px ease arrive over 5f
      pos -342.1px 8px 12900px -> -326px -68px 12900px -> -198px -68px 12900px -> -181.4px 8px 12900px smooth ease pro over 10f at swap
      opacity 0% -> 100% over 2f
    text "light" at 236f until 306f:
      use small
      pos -190.3px 18px 12900px -> -190.3px 8px 12900px ease arrive over 5f
      pos -190.3px 8px 12900px -> -209px 84px 12900px -> -358px 84px 12900px -> -376.7px 8px 12900px smooth ease pro over 10f at swap
      opacity 0% -> 100% over 2f
    text "lasts" at swap+11f until 306f:
      use small
      pos -181.4px 8px 12900px
    group until 48f:  #first
      pos -488.605px -248.069px -156.111px
      tilt -7.125deg 14.253deg
      use card
      use full_stop
    group at 290f:  #second
      pos 1200px -435px 18900px
      tilt 0deg 90deg
      opacity 0% -> 100% over 6f
      use fold
      # Its line runs straight away from the eye that reads the card. AND hides it from the moment it is lit.
      group at a_lit:
        pos 512px 250px
        tilt 7.125deg 0deg
        group:
          tilt 0deg -14.253deg
          use next_line
      use full_stop(lands)
