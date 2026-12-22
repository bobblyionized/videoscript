# A yo-yo called Loop. One scene, no cut: the mark becomes a letter, the letter
# eats the word and turns into the toy, and a card grows out of the toy.
project "cards" 1080x1920 @60
palette ink #15171d, fog #eef0f6, grey #7d8394
palette coral #ff5533, amber #f59b11, moss #1f9d63, sea #1479d9, plum #7646dd
palette tint coral, wash coral
let mid = 900px
mark word at 33f
mark toy at 82f
mark card at 147f
mark tall at 3.5s
mark wide at 6.05s
mark home at 7.75s

# How the dots go round: slowly while it hangs, faster and faster in the fall
# until they are a ring, and slower again on the way up.
def thrown:
  turn 0deg -> 130deg ease linear over 26f -> 255deg ease depart over 13f -> 675deg ease linear over 7f -> 809deg ease arrive over 14f -> 860deg ease linear over 10f
def shown:
  turn 0deg -> 1072deg ease linear over 268f -> 1207deg ease depart over 14f -> 1807deg ease linear over 10f -> 1980deg ease arrive over 18f -> 2200deg ease linear

# One half of the toy, turned like on a lathe: discs behind each other, small on
# the outside and wide at the gap. At first it is flat, and then it swells.
def half(spin):
  ellipse 296 296 at 4f:
    fill mix(tint, ink, 72%)
    pos 0px 0px 1px
  repeat 18:
    ellipse (300 - 58 * $t * $t * $t) (300 - 58 * $t * $t * $t):
      fill linear(mix(tint, white, 44%), tint 40%, mix(tint, ink, 58%), 62deg)
      pos 0px 0px 0px -> 0px 0px ($t * -58px) ease arrive over 14f
  group:
    pos 0px 0px 0px -> 0px 0px -59px ease arrive over 14f
    ellipse 240 240:
      fill radial(mix(tint, white, 24%), tint 62%, mix(tint, ink, 16%), x=36%, y=30%, r=78%)
    ring 90:
      use spin
      repeat 10:
        ellipse 13 13:
          fill alpha(white, 82%)
    ellipse 116 116:
      fill linear(white, #d5daea, 62deg)
      stroke alpha(ink, 14%) 3px
    ellipse 40 40:
      fill tint
    path "M -106 -22 A 108 108 0 0 1 -22 -106":
      fill none
      stroke alpha(white, 75%) 9px
      cap round
      anchor origin

# Two halves on an axle, with room for the string. They spring apart when it lands.
def yoyo(spin):
  use half(spin):
    pos 0px 0px 0px -> 0px 0px 22px ease spring(0.3) over 40f at 6f
    tilt 0deg 180deg
  ellipse 60 60:
    fill mix(ink, white, 20%)
  use half(spin):
    pos 0px 0px 0px -> 0px 0px -22px ease spring(0.3) over 40f at 6f

# The word as a sign: the mark is its first o, and what the rest is held by.
def sign(high):
  text "L":
    size high
    weight 800
    color ink
    anchor 0% 80%
    pos (high * -0.822) (high * 0.257)
  ellipse (high * 0.362) (high * 0.362):
    fill none
    stroke tint (high * 0.178)
  text "op":
    size high
    weight 800
    tracking (high * -0.04)
    color ink
    anchor 0% 80%
    pos (high * 0.257) (high * 0.257)

scene loop for 8.9s intent "one thing turns into the next, and comes back":
  note "the mark grows, and ten dots ring it" at 20f
  note "it is the first o of the word" at word+18f
  note "it eats the word, turns, and is the toy on its string" at toy+22f
  note "thrown: it sleeps at the end of the string, and climbs back" at toy+43f
  note "a card grows out of it, and rocks" at card+14f
  note "the card stands: name and maker" at card+48f
  note "it grows tall: a turn and a small drop for each of five colours" at tall+56f
  note "it widens, and the tint leaves" at wide+48f
  note "the toy falls out of the card, and comes back in coral" at wide+72f
  note "everything folds back to the point it came from" at home+30f
  expect fonts <= 1
  expect margin >= 4%
  expect still <= 0.45s

  bg linear(white, #dfe3ee, 90deg)
  # The toy changes while it is seen edge on, and the card around it a little slower.
  palette every 32f times 1 at tall+36f:
    tint amber
    tint moss
    tint sea
    tint plum
  palette wash amber over 14f at tall+31f
  # Amber and green make a brown. The way over lime stays clean.
  palette wash #d6d640 ease depart over 7f at tall+62f
  palette wash moss ease arrive over 9f at tall+69f
  palette wash sea over 14f at tall+95f
  palette wash plum over 14f at tall+127f
  palette wash white over 16f at wide+36f
  # While the toy is out of the card nobody sees it change.
  palette tint coral over 8f at wide+67f

  # The others fly in from sides of their own, and it swallows them.
  group until toy:  #word
    pos 540px mid
    scale 100% -> 107% ease arrive over 14f -> 100% ease soft over 20f at word+8f
    each char, x, dx, dy in "L" -309px -260px 0px, "o" -7px 0px 280px, "p" 148px 230px -210px stagger 2f at word:
      text char:
        size 280px
        weight 800
        color ink
        anchor 0% 80%
        opacity 0% -> 100% over 4f
        pos (x + dx) (dy + 72px) -> x 72px ease arrive over 13f
        pos x 72px -> mark ease depart over 11f at (word + 28f)
        scale 100% -> 0% ease depart over 11f at (word + 28f)
    group:  #mark
      pos 0px 0px -> -79px 0px ease pro over 13f at word
      pos -79px 0px -> 0px 0px ease pro over 13f at word+28f
      scale 0% -> 112% ease arrive over 18f -> 100% ease soft over 12f -> 93% over 3f -> 76% ease pro over 13f
      scale 76% -> 84% over 3f -> 80% over 2f -> 90% over 3f -> 100% ease soft over 4f at word+37f
      tilt 0deg 0deg -> 0deg 88deg ease depart over 5f at toy-5f
      ellipse 200 200:
        fill tint
      ellipse 68 68:
        fill fog

  # Ten dots leave the mark while it still grows, and come back to it.
  ring 80px at 7f for 27f:  #dots
    pos 540px mid
    radius 80px -> 250px ease arrive over 13f -> 80px ease depart over 14f
    turn 0deg -> 150deg ease soft
    repeat 10:
      ellipse 28 28:
        fill ink

  # A string comes down to it. It turns edge on, and what opens on the other side is the toy.
  line 0 0 0 2000 at toy-14f until card+5f:  #string
    stroke ink 5px
    anchor 50% 100%
    pos 540px -100px -> 540px (mid - 100px) ease arrive over 12f
    pos 540px (mid - 100px) -> first ease soft over 5f at toy
    pos first -> 540px -100px ease depart over 5f at card
  use yoyo(thrown) at toy until card+6f:  #first
    pos 540px mid -> 540px 1290px ease depart over 13f -> hold 7f -> 540px mid ease arrive over 14f at 26f
    scale 67% -> 150% ease spring(0.6) over 26f
    tilt 0deg 96deg -> 10deg 226deg ease arrive over 24f -> 8deg 230deg ease soft
    reflect 800px 0% -> 20px 24% ease depart over 13f -> hold 7f -> 800px 0% ease arrive over 14f at 26f
    opacity 100% -> 0% over 6f at card

  # The card grows out of the toy, turned, and rocks as one object.
  group at card until home+44f:  #card
    pos 540px mid
    scale 20% -> 108% ease arrive over 14f -> 100% ease soft over 34f
    scale 100% -> 108% ease soft over 16f at wide+36f
    scale 108% -> 6% ease depart over 15f -> 0% ease linear over 3f at home+26f
    rotate 20deg -> 0deg ease spring(0.36) over 60f
    # The toy pulls at it when the string has run out, and knocks when it is back.
    rotate 0deg -> 1.4deg over 3f -> 0deg ease spring(0.3) over 28f at wide+66f
    pos 540px mid -> 540px (mid + 12px) over 3f -> 540px mid ease spring(0.3) over 28f at wide+66f
    tilt 8deg -26deg -> 0deg 0deg ease spring(0.45) over 56f
    panel 740 960 radius 68:  #sheet
      fill white
      shadow #2a355033 120px 0px 64px
      size 740px 960px -> 840px 1300px ease pro over 27f at tall
      size 840px 1300px -> 900px 600px ease pro over 22f at wide
      size 900px 600px -> 600px 600px ease pro over 20f at home+7f

      # The window grows until it covers the sheet, and from then on it fills it.
      panel 672 684 radius 44:  #window
        in focus 8f
        pos 0px -104px -> 0px 0px ease pro over 27f at tall
        size 672px 684px -> 100% 100% ease pro over 27f at tall
        radius 44px -> 68px ease pro over 27f at tall
        fill linear(mix(wash, white, 88%) 0%, mix(wash, white, 78%) 28%, wash 90%, 90deg)
        line 0 0 0 2000:
          stroke mix(ink, wash, 20%) 5px
          anchor 50% 100%
          pos hero
        use yoyo(shown):  #hero
          scale 30% -> 100% ease spring(0.6) over 36f
          scale 100% -> 160% ease pro over 27f at tall
          scale 160% -> 108% ease pro over 22f at wide
          tilt 8deg 260deg -> 8deg 50deg ease arrive over 40f
          tilt 8deg 50deg -> 8deg 410deg ease pro over 22f at tall+3f
          tilt 8deg 50deg -> 8deg 410deg ease pro over 14f every 32f times 4 at tall+31f
          tilt 8deg 50deg -> 8deg 410deg ease pro over 24f at wide
          pos 0px 0px -> 0px -70px ease pro over 27f at tall
          pos 0px -70px -> 0px 40px ease departSoft over 6f -> 0px -70px ease arrive over 14f every 32f times 4 at tall+31f
          pos 0px -70px -> 222px -30px ease pro over 22f at wide
          # At the end of its string it is out of sight, and pulls the string to and fro.
          pos 222px -30px -> 222px 560px ease depart over 14f -> 228px 552px over 2f -> 218px 560px over 3f -> 225px 556px over 3f -> 222px 560px over 2f -> 222px -30px ease arrive over 18f at wide+52f
          pos 222px -30px -> 0px 0px ease pro over 18f at home+2f

        # The colour in words and as a row of dots. A ring goes from dot to dot.
        each name in "Coral", "Amber", "Moss", "Sea", "Plum" stagger 32f at tall+2f for 32f:
          text name at if($i == 0, 10f, 0f):
            pin bottom left 62px 50px
            size 88px
            color white
            in rise 8f
            out rise 6f
        row gap 34px at tall+14f until wide+10f:
          pin bottom right 64px 82px
          pos 0px 0px -> 460px 0px ease depart over 10f at wide
          each dot in coral, amber, moss, sea, plum stagger 3f:  #dot
            ellipse 44 44:
              fill mix(dot, white, 14%)
              stroke white 5px
              in pop 12f
        ellipse 68 68 at tall+16f until wide:
          fill none
          stroke white 5px
          pos dot.1 -> dot.2 ease pro over 14f -> hold 18f -> dot.3 ease pro over 14f -> hold 18f -> dot.4 ease pro over 14f -> hold 18f -> dot.5 ease pro over 14f at 15f
          in pop 12f
          out fade 4f

      use sign(88px) at 32f until tall+8f:
        pin bottom left 60px 105px
        in right 10f
        out fade 6f
      text "Field Toys" at 34f until tall+8f:
        pin bottom left 62px 56px
        size 46px
        weight 500
        color grey
        in right 10f
        out fade 6f

      # The shop page. Everything comes from behind the card's edge, and leaves that way.
      group at wide+7f until home+20f:
        use sign(108px):
          pin top left 60px 36px
          pos -560px 0px -> 0px 0px ease arrive over 16f
          pos 0px 0px -> -560px 0px ease depart over 12f at (home - 5f)
        each line, y, high, tone in "It always comes back." 190px 41px ink, "Turned beech, steel axle." 262px 31px grey, "Sleeps for two minutes." 306px 31px grey stagger 2f at 8f:
          text line:
            pin top left 64px y
            size high
            weight 500
            color tone
            pos -560px 0px -> 0px 0px ease arrive over 16f
            pos 0px 0px -> -560px 0px ease depart over 12f at (home - 4f + $i * 1f)
      panel hug 44px 22px radius 48px at wide+20f until home+20f:
        pin bottom left 64px 60px
        fill ink
        pos 0px 180px -> 0px 0px ease arrive over 16f
        pos 0px 0px -> 0px 180px ease depart over 12f at home-2f
        text "Get one":
          size 38px
          color white
