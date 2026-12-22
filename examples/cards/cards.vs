# A yo-yo called Loop. One scene, no cut: the mark becomes a letter, the letter
# eats the word and turns into the toy, and a card grows out of the toy.
project "cards" 1080x1920 @60
palette ink #15171d, fog #eef0f6, grey #8a90a0
palette coral #ff5533, amber #f59b11, moss #1f9d63, sea #1479d9, plum #7646dd
palette tint coral, wash coral
let mid = 900px
mark word at 57f
mark toy at 1.95s
mark card at 2.9s
mark tall at 3.95s
mark wide at 6.5s
mark home at 8.1s

# One half of the toy, turned like on a lathe: discs behind each other, wider in
# the middle than at the ends. The light in each disc makes the wall look round.
def half(spin):
  repeat 14:
    ellipse (252 + 48 * sin($t * 180deg)) (252 + 48 * sin($t * 180deg)):
      fill linear(mix(tint, white, 50%), tint 42%, mix(tint, ink, 60%), 62deg)
      pos 0px 0px (cos($t * 180deg) * 25px - 25px)
  group:
    pos 0px 0px -51px
    ellipse 246 246:
      fill radial(mix(tint, white, 24%), tint 62%, mix(tint, ink, 16%), x=36%, y=30%, r=78%)
    ring 92:
      turn 0deg -> spin ease linear
      repeat 10:
        ellipse 13 13:
          fill alpha(white, 82%)
    ellipse 118 118:
      fill linear(white, #d5daea, 62deg)
      stroke alpha(ink, 14%) 3px
    ellipse 40 40:
      fill tint
    path "M -108 -22 A 110 110 0 0 1 -22 -108":
      fill none
      stroke alpha(white, 75%) 9px
      cap round
      pos -65px -65px

# Two halves around an axle. They spread apart when it lands.
def yoyo(gap, spin):
  use half(spin):
    pos 0px 0px 0px -> 0px 0px (gap / 2) ease spring(0.5) over 30f at 14f
    tilt 0deg 180deg
  ellipse 70 70:
    fill ink
  use half(spin):
    pos 0px 0px 0px -> 0px 0px (gap / -2) ease spring(0.5) over 30f at 14f

scene loop for 8.9s intent "one thing turns into the next, and comes back":
  note "the mark pops in, and ten dots ring it" at 24f
  note "it becomes the first o of the word" at word+30f
  note "it eats the word, and hangs on a string as the toy" at toy+22f
  note "it drops to the floor and climbs back" at toy+40f
  note "a card grows out of it, and rocks" at card+14f
  note "the card stands: name and maker" at card+48f
  note "it grows tall: a turn and a small drop for each of five colours" at tall+56f
  note "it widens, and the tint leaves" at wide+48f
  note "the toy falls out of the card, and comes back in coral" at wide+75f
  note "everything folds back to the point it came from" at home+30f
  expect fonts <= 1
  expect margin >= 4%
  expect still <= 0.5s

  bg linear(white, #dfe3ee, 90deg)
  palette every 32f times 1 at tall+36f:
    tint amber
    tint moss
    tint sea
    tint plum
  palette over 14f every 32f times 1 at tall+31f:
    wash amber
    wash moss
    wash sea
    wash plum
  palette wash white over 16f at wide+36f
  # While the toy is out of the card nobody sees it change.
  palette tint coral over 8f at wide+65f

  # Ten dots leave the mark while it grows, and come back to it.
  ring 96px at 12f for 26f:  #dots
    pos 540px mid
    radius 96px -> 250px ease arrive over 12f -> 96px ease depart over 14f
    turn 0deg -> 130deg ease soft
    repeat 10:
      ellipse 28 28:
        fill ink

  # The mark is the first o of the word. It swallows the others and gulps.
  group until toy+6f:
    pos 540px mid
    scale 100% -> 107% ease arrive over 14f -> 100% ease soft over 24f at word+8f
    group:  #mark
      pos 0px 0px -> -114px 0px ease pro over 14f at word
      pos -114px 0px -> 0px 0px ease pro over 14f at toy-6f
      scale 0% -> 100% ease spring(0.55) over 36f
      scale 100% -> 124% ease arrive over 5f -> 100% ease soft over 6f at toy-5f
      opacity 100% -> 0% over 6f at toy
      ellipse 200 200:
        fill tint
      ellipse 68 68:
        fill fog
    text "L" at word+5f until toy:
      size 370px
      weight 800
      color ink
      anchor 0% 80%
      pos -418px 95px -> mark ease depart over 14f at end-16f
      scale 100% -> 0% ease depart over 14f at end-16f
      in left 14f
    text "op" at word+8f until toy:
      size 370px
      weight 800
      tracking -15px
      color ink
      anchor 0% 80%
      pos -20px 95px -> mark ease depart over 14f at end-14f
      scale 100% -> 0% ease depart over 14f at end-14f
      in scatter 14f by letter stagger 3f

  # A string comes down, and the toy hangs on it. It drops to the floor and climbs back.
  line 0 0 0 2000 at toy-6f until card+6f:
    stroke ink 5px
    pos 540px -1100px -> first 0px -1000px ease arrive over 10f
    opacity 100% -> 0% over 6f at card
  use yoyo(26px, 1100deg) at toy until card+6f:  #first
    pos 540px mid -> 540px 1290px ease depart over 13f -> hold 3f -> 540px mid ease arrive over 14f at 25f
    scale 66% -> 150% ease spring(0.6) over 28f
    tilt 0deg 0deg -> 14deg 208deg ease arrive over 27f -> 10deg 222deg ease soft over 28f
    reflect 800px 0% -> 20px 24% ease depart over 13f -> hold 3f -> 800px 0% ease arrive over 14f at 25f
    opacity 0% -> 100% over 5f
    opacity 100% -> 0% over 6f at card

  # The card grows out of the toy, turned, and rocks as one object.
  group at card until home+40f:  #card
    pos 540px mid
    scale 20% -> 108% ease arrive over 14f -> 100% ease soft over 34f
    scale 100% -> 108% ease soft over 16f at wide+36f
    scale 108% -> 0% ease depart over 16f at home+24f
    rotate 20deg -> 0deg ease spring(0.36) over 60f
    tilt 8deg -26deg -> 0deg 0deg ease spring(0.45) over 56f
    panel 740 960 radius 68:  #sheet
      fill white
      shadow #2a355033 120px 0px 64px
      size 740px 960px -> 840px 1300px ease pro over 27f at tall
      size 840px 1300px -> 900px 600px ease pro over 22f at wide
      size 900px 600px -> 600px 600px ease pro over 20f at home

      # The window grows until it covers the sheet, and from then on it fills it.
      panel 672 684 radius 44:  #window
        in focus 8f
        pos 0px -104px -> 0px 0px ease pro over 27f at tall
        size 672px 684px -> 100% 100% ease pro over 27f at tall
        radius 44px -> 68px ease pro over 27f at tall
        fill linear(mix(wash, white, 88%) 0%, mix(wash, white, 78%) 28%, wash 90%, 90deg)
        line 0 0 0 2000:
          stroke mix(ink, wash, 20%) 5px
          pos hero 0px -1000px
        use yoyo(26px, 1800deg):  #hero
          scale 30% -> 100% ease spring(0.6) over 36f
          scale 100% -> 165% ease pro over 27f at tall
          scale 165% -> 108% ease pro over 22f at wide
          tilt 8deg 230deg -> 8deg 24deg ease arrive over 40f
          tilt 8deg 24deg -> 8deg 384deg ease pro over 14f every 32f times 4 at tall+31f
          pos 0px 0px -> 0px -70px ease pro over 27f at tall
          pos 0px -70px -> 0px 40px ease departSoft over 6f -> 0px -70px ease arrive over 14f every 32f times 4 at tall+31f
          pos 0px -70px -> 222px -30px ease pro over 22f at wide
          pos 222px -30px -> 222px 520px ease depart over 14f -> hold 6f -> 222px -30px ease arrive over 18f at wide+52f
          pos 222px -30px -> 0px 0px ease pro over 20f at home+4f

      text "L*o*op" at 32f until tall+8f:
        pin bottom left 60px 105px
        size 88px
        color ink
        em:
          color tint
        in right 10f
        out fade 6f
      text "Field Toys" at 34f until tall+8f:
        pin bottom left 62px 56px
        size 46px
        weight 500
        color grey
        in right 10f
        out fade 6f

      # The colour in words and as a row of dots. A ring goes from dot to dot.
      each name in "Coral", "Amber", "Moss", "Sea", "Plum" stagger 32f at tall+2f for 32f:
        text name:
          pin bottom left 62px 50px
          size 96px
          color white
          in rise 8f
          out rise 6f
      row gap 22px at tall+16f until wide+10f:
        pin bottom right 64px 82px
        out left 10f
        each dot in coral, amber, moss, sea, plum stagger 4f:  #dot
          ellipse 48 48:
            fill dot
            stroke white 5px
            in pop 12f
      ellipse 80 80 at tall+30f until wide+4f:
        fill none
        stroke white 5px
        pos dot.1 -> dot.2 ease pro over 14f -> hold 18f -> dot.3 ease pro over 14f -> hold 18f -> dot.4 ease pro over 14f -> hold 18f -> dot.5 ease pro over 14f at 1f
        in pop 12f
        out fade 4f

      stack gap 20px align start at wide+6f until home+8f:
        pin top left 64px 44px
        text "L*o*op":
          size 104px
          weight 800
          color ink
          em:
            color tint
          in left 12f
          out left 8f
        text "It always comes back." at 3f:
          size 40px
          weight 500
          color ink
          in left 12f
          out left 10f
      stack gap 20px align start at wide+10f until home+8f:
        pin top left 64px 272px
        each w in 330, 380, 250 stagger 2f:
          rect w 20 radius 10:
            fill alpha(ink, 10%)
            in left 12f
            out left 10f
      panel hug 44px 22px radius 48px at wide+18f until home+10f:
        pin bottom left 64px 60px
        fill ink
        in pop 14f
        out left 8f
        text "Get one":
          size 38px
          color white
