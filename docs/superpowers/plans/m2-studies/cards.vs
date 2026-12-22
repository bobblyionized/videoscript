# Study of R5, product cards. One scene and no cut: each thing shrinks to a
# point, and the next one grows out of the same point.
project "cards" 1080x1920 @60
palette ink #15171d, fog #eef0f6, coral #ff5b37, moss #3f9161, plum #7a4fd0, sea #1f7fc4, sand #e5a83b
palette tint coral, wash coral
seed 3
mark card at 2.62s
mark tall at 3.65s
mark wide at 6.23s
mark home at 7.37s

# Half a yo-yo, 42 px thick, with its face to the viewer. The wall follows the tint.
def half:
  repeat 6:
    ellipse 300 300:
      fill mix(tint, ink, 35%)
      pos 0px 0px ($i * -7px)
  ellipse 300 300:
    fill tint
    pos 0px 0px -42px
  ellipse 300 300:
    fill linear(#ffffff80, #ffffff00, #00000040, 55deg)
    pos 0px 0px -42px
  ellipse 104 104:
    fill fog
    pos 0px 0px -43px

# Two halves that spread apart as it lands.
def yoyo(gap):
  use half:
    pos 0px 0px 0px -> 0px 0px (gap / 2) ease spring(0.5) over 30f at 14f
    tilt 0deg 180deg
  use half:
    pos 0px 0px 0px -> 0px 0px (gap / -2) ease spring(0.5) over 30f at 14f

scene all for 8.6s:
  bg linear(white, #dfe3ee, 90deg)
  palette every 32f times 1 at tall+36f:
    tint moss
    tint plum
    tint sea
    tint sand
  palette over 14f every 32f times 1 at tall+31f:
    wash moss
    wash plum
    wash sea
    wash sand
  palette wash white over 16f at wide+36f

  # Ten dots leave the mark while it grows, and come back to it.
  ring 96px at 12f for 26f:  #dots
    radius 96px -> 260px ease arrive over 12f -> 96px ease depart over 14f
    turn 0deg -> 130deg ease soft
    repeat 10:
      ellipse 28 28:
        fill ink
  group for 67f:  #mark
    scale 0% -> 100% ease spring(0.55) over 36f
    scale 100% -> 45% ease depart over 10f at 57f
    opacity 100% -> 0% over 6f at 61f
    ellipse 200 200:
      fill tint
    ellipse 68 68:
      fill fog

  # Letters, each from its own side. The word passes its size as a whole.
  text "Loop" at 63f for 38f:  #word
    size 340px
    color ink
    tracking -14px
    in scatter 16f by letter stagger 3f
    scale 100% -> 108% ease arrive over 12f -> 100% ease soft over 8f at 4f
    scale 100% -> 0% ease depart over 14f at 24f

  # The toy tumbles out of the point the word went into, over its mirror image.
  use yoyo(30px) at 103f until card+6f:  #first
    pos 50% 47%
    scale 0% -> 160% ease spring(0.6) over 30f
    tilt -40deg 80deg -> 12deg 28deg ease arrive over 24f
    sway tilt 0deg 4deg every 2.4s
    reflect 70px 22%
    opacity 100% -> 0% over 6f at card

  # The card grows out of the toy, turned, and rocks as one object.
  group at card until home+40f:  #card
    pos 50% 47%
    scale 20% -> 108% ease arrive over 14f -> 100% ease soft over 34f
    scale 100% -> 108% ease soft over 16f at wide+36f
    scale 108% -> 0% ease depart over 16f at home+24f
    rotate 20deg -> 0deg ease spring(0.36) over 60f
    panel 700 900 radius 64:  #sheet
      fill white
      shadow #2a355033 120px 0px 64px
      size 700px 900px -> 760px 1180px ease pro over 27f at tall
      size 760px 1180px -> 960px 620px ease pro over 22f at wide
      size 960px 620px -> 620px 620px ease pro over 20f at home

      # The window grows until it covers the sheet, and from then on it fills it.
      panel 636 640 radius 40:  #window
        in focus 8f
        pos 0px -98px -> 0px 0px ease pro over 27f at tall
        size 636px 640px -> 100% 100% ease pro over 27f at tall
        radius 40px -> 64px ease pro over 27f at tall
        fill linear(white 0%, white 30%, wash 100%, 90deg)
        use yoyo(30px):  #hero
          scale 30% -> 100% ease spring(0.6) over 36f
          tilt 8deg 230deg -> 8deg 24deg ease arrive over 40f
          tilt 8deg 24deg -> 8deg 384deg ease pro over 14f every 32f times 4 at tall+31f
          pos 0px 0px -> 230px 0px ease pro over 22f at wide
          pos 230px 0px -> 0px 0px ease pro over 20f at home
          reflect 40px 18%

      text "Loop" at 32f until tall+8f:
        pin bottom left 48px 128px
        size 84px
        color ink
        in right 10f
        out fade 6f
      text "Field Toys" at 34f until tall+8f:
        pin bottom left 50px 70px
        size 44px
        weight 500
        color #8a90a0
        in right 10f
        out fade 6f
      row gap 22px at tall+16f until wide+10f:  #swatches
        pin bottom 76px
        out left 10f
        each dot in coral, moss, plum, sea, sand stagger 4f:
          ellipse 64 64:
            fill dot
            stroke white 6px
            in pop 12f
      stack gap 26px align start at wide+4f until home+14f:  #bars
        pin left 64px
        each w in 300, 380, 340, 220, 360, 260 stagger 2f:
          rect w 30 radius 15:
            fill #e6e9f0
            pos -480px 0px -> 0px 0px ease arrive over 14f
            pos 0px 0px -> -480px 0px ease depart over 10f at end-10f
      panel hug 44px 24px radius 48px at wide+10f until home+10f:  #buy
        pin bottom right 64px
        fill ink
        pos 420px 0px -> 0px 0px ease arrive over 14f
        out right 8f
        text "Get one":
          size 40px
          color white
