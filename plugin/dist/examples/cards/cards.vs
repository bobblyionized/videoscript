# A yo-yo called Loop. One scene, no cut: the mark becomes a letter, the letter
# eats the word and turns into the toy, and a card grows out from behind the toy.
project "cards" 1080x1920 @60
palette ink #15171d, fog #eaeef4, grey #656b7b
palette coral #ff5533, amber #f59b11, moss #1f9d63, sea #1479d9, plum #7646dd
palette tint coral
include "toy.vs"
let mid = 900px
mark word at 33f
mark toy at 79f
mark throw at toy+31f
mark card at 150f
mark tall at card+67f
mark wide at tall+153f
mark drop at wide+58f
mark home at drop+77f

# How the face goes round: twice it is thrown, and has gone round three times when it is up again. The faster it goes, the more
# its dots are one even ring. At rest its word stands level.
def spin:
  rotate -6deg -> 205deg ease depart over 13f -> 862deg ease linear over 9f -> 1074deg ease arrive over 14f at throw
  rotate 1074deg -> 1086deg ease pro over 20f at >
  rotate 1086deg -> 1074deg ease pro over 14f at tall+63f
  rotate 1074deg -> 1280deg ease depart over 14f -> 2260deg ease linear over 13f -> 2514deg ease arrive over 18f at drop
def whirl:
  opacity 0% -> 100% ease depart over 13f -> hold 9f -> 0% ease arrive over 14f at throw
  opacity 0% -> 100% ease depart over 14f -> hold 13f -> 0% ease arrive over 18f at drop
# What it falls by is what comes off its axle.
def wound:
  scale 100% -> 22% ease depart over 13f -> hold 9f -> 100% ease arrive over 14f at throw
  scale 100% -> 22% ease depart over 14f -> hold 13f -> 100% ease arrive over 18f at drop

# The word as a sign: the mark is its first o, and what the rest is held by.
def sign(high):
  text "L":
    size high
    weight 800
    color ink
    anchor 0% 80%
    pos (high * -0.834) (high * 0.257)
  ellipse (high * 0.355) (high * 0.355):
    fill none
    stroke tint (high * 0.175)
  text "op":
    size high
    weight 800
    tracking (high * -0.04)
    color ink
    anchor 0% 80%
    pos (high * 0.269) (high * 0.257)

# What a card is tinted with: nearly white at the top, all of the colour at the bottom, and no line where it begins.
def tinted(colour, foot):
  rect 1 1:
    size 100% 100%
    fill linear(mix(colour, white, 90%) 0%, mix(colour, white, 85%) 15%, mix(colour, white, 74%) 30%, mix(colour, white, 57%) 45%, mix(colour, white, 36%) 60%, mix(mix(colour, foot, 45%), white, 13%) 76%, mix(foot, white, 3%) 90%, foot 100%, 90deg)

scene loop for 575f intent "one thing turns into the next, and comes back":
  note "the mark grows, and ten dots ring it" at 20f
  note "it is the first o of the word" at word+18f
  note "it eats the word, takes the string like a hook, and turns into the toy" at toy+22f
  note "thrown: it sleeps at the end of the string, and climbs back" at throw+17f
  note "a card grows out from behind it, and rocks on the same string" at card+14f
  note "the card stands: name and maker" at card+48f
  note "it grows tall, and takes the string over: a turn and a small drop for each of five colours" at tall+56f
  note "it widens, and the tint leaves" at wide+48f
  note "the toy falls out in front of it, changes its colour on the floor, and comes back" at drop+17f
  note "everything folds back to the point it came from" at home+30f
  expect fonts <= 1
  expect margin >= 4%
  expect still <= 0.45s

  # Red, green and blue go down by the same amount. If one went faster, the steps in which a video keeps its colours would show.
  bg linear(#f4f8fe, #dfe3e9, 90deg)
  grain 1%
  # The toy changes while it is seen edge on.
  palette tint amber at tall+38f
  palette tint moss at tall+69f
  palette tint sea at tall+102f
  palette tint plum at tall+134f
  palette tint coral at drop+22f

  # The others fly in from sides of their own, and it swallows them.
  group until toy:  #word
    pos 540px mid
    scale 96% -> 107% ease arriveSoft over 12f -> 100.5% ease soft over 8f -> 98% ease linear over 10f -> 100% over 9f at word
    each char, x, dx, dy in "L" -312px -260px 0px, "o" -4px 0px 280px, "p" 151px 230px -210px stagger 2f at word:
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
      # The string lands on it, and it gives.
      pos 0px 0px -> 0px 8px ease arrive over 3f at toy-3f
      scale 0% -> 108% ease bezier(0.4, 0, 0.3, 1) over 10f -> 98% ease soft over 6f -> 103% ease soft over 14f -> 97% over 3f -> 74% ease pro over 13f
      scale 74% -> 88% over 3f -> 83% over 2f -> 100% ease arriveSoft over 4f at word+34f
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

  # Card and toy come nearer together, and what pulls at one pulls at the other.
  group at toy-12f until home+44f:  #stage
    pos 540px mid
    # It never quite stands still: it comes nearer, by a hair.
    scale 100% -> 101.5% ease linear over 122f at tall+31f
    scale 101.5% -> 108% ease soft over 16f -> 109% ease linear over 102f at wide+30f
    scale 109% -> 6% ease depart over 15f -> 0% ease linear over 3f at home+26f
    # The string has run out.
    rotate 0deg -> 1.2deg over 3f -> 0deg ease spring(0.3) over 28f at drop+13f
    pos 540px mid -> 540px (mid + 12px) over 3f -> 540px mid ease spring(0.3) over 28f at drop+13f

    # The card grows out from behind the toy, turned, and rocks about the point where the string holds it.
    group at card:  #card
      scale 10% -> 107% ease arriveSoft over 16f -> 100% ease soft over 30f
      group:  #rock
        pos 0px -480px
        rotate 20deg -> 0deg ease spring(0.36) over 60f
        tilt 0deg -26deg -> 0deg 0deg ease spring(0.45) over 56f
        panel 740 960 radius 68:  #sheet
          pos 0px 480px
          fill white
          shadow #2a355033 120px 0px 64px
          size 740px 960px -> 840px 1300px ease pro over 27f at tall
          size 840px 1300px -> 900px 600px ease pro over 22f at wide
          size 900px 600px -> 600px 600px ease pro over 20f at home+7f

          # The window grows until it covers the sheet, and from then on it fills it.
          panel 672 684 radius 44:  #window
            pos 0px -104px -> 0px 0px ease pro over 27f at tall
            size 672px 684px -> 100% 100% ease pro over 27f at tall
            radius 44px -> 68px ease pro over 27f at tall
            use tinted(coral, coral)
            # Each colour rises from the lower edge behind the toy. White words stand on its foot, so the lightest has a darker one.
            each colour, foot, when in amber #d6780a 0f, moss moss 32f, sea sea 64f, plum plum 96f at tall:
              group:
                mask rise
                use tinted(colour, foot)
              rect 1 1:  #rise
                size 100% 140%
                fill linear(alpha(white, 0%) 0%, white 28%, 90deg)
                pos 0% 120% -> 0% -20% ease smooth over 8f at (when + 33f)
            rect 1 1 at wide+30f:
              size 100% 100%
              fill white
              opacity 0% -> 100% ease soft over 16f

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

          use sign(88px) at 25f until tall+8f:
            pin bottom left 60px 109px
            in right 10f
            out fade 6f
          text "Field Toys" at 27f until tall+8f:
            pin bottom left 62px 45px
            size 46px
            weight 500
            color grey
            in right 10f
            out fade 6f

          # The shop page. Everything comes from behind the card's edge, and leaves that way.
          group at wide+7f until home+20f:
            use sign(108px):
              pin top left 60px 40px
              pos -560px 0px -> 0px 0px ease arrive over 16f
              pos 0px 0px -> -560px 0px ease depart over 12f at (home - 5f)
            each line, y, high, tone in "It always comes back." 196px 44px ink, "Sleeps for two minutes." 270px 36px alpha(ink, 80%) stagger 2f at 4f:
              text line:
                pin top left 64px y
                size high
                weight 500
                color tone -> mix(tone, grey, if($i == 0, 0%, 100%)) ease soft over 16f at wide+30f
                pos -560px 0px -> 0px 0px ease arrive over 16f
                pos 0px 0px -> -560px 0px ease depart over 12f at (home - 4f + $i * 1f)
          panel hug 44px 22px radius 48px at wide+16f until home+20f:
            pin bottom left 64px 60px
            fill ink
            pos 0px 180px -> 0px 0px ease arrive over 16f
            pos 0px 0px -> 0px 180px ease depart over 12f at home-2f
            text "Get one":
              size 38px
              color white

    # The toy hangs in front of the card for as long as there is one. All of this swings about the point that holds the string:
    # above the frame at first, and on the card's upper edge as soon as that can stand alone.
    group:  #thread
      zindex 1
      pos 0px -920px -> 0px -650px ease pro over 27f at tall
      pos 0px -650px -> 244px -300px ease pro over 22f at wide
      pos 244px -300px -> 0px -300px ease pro over 18f at home+2f
      rotate 0deg -> 0.7deg ease soft over 32f -> 0deg ease soft over 34f at toy
      # The card knocks at it as it comes.
      rotate 0deg -> -1.2deg ease arrive over 5f -> 0deg ease spring(0.2) over 56f at card+1f
      rotate 0deg -> 0.8deg ease soft over 44f -> -0.8deg ease soft over 88f -> 0deg ease soft over 44f loop at tall
      # The string is longer than it looks: it is seen from there down. The toy always hangs well inside of this.
      rect 1600 4000:  #held
        anchor 50% 0%
        pos 0px 0px

      group:  #toy
        mask held
        pos 0px 920px -> 0px 928px ease arrive over 3f -> 0px 920px ease soft over 8f at toy-3f
        # Thrown, it passes the end of its string, trembles there, and climbs back.
        pos 0px 920px -> 0px 1310px ease depart over 13f -> 0px 1323px ease arrive over 2f -> 0px 1306px ease soft over 3f -> 0px 1312px over 2f -> 0px 1309px over 2f -> 0px 920px ease arrive over 14f at throw
        pos 0px 920px -> 0px 816px ease arriveSoft over 20f at card
        pos 0px 816px -> 0px 580px ease pro over 27f at tall
        pos 0px 580px -> 0px 690px ease departSoft over 6f -> 0px 580px ease arrive over 14f every 32f times 3 at tall+31f
        pos 0px 580px -> 0px 750px ease departSoft over 6f -> 0px 580px ease arrive over 14f at tall+127f
        pos 0px 580px -> 0px 270px ease pro over 22f at wide
        # The same once more, out of the card and down to the same floor.
        pos 0px 270px -> 0px 707px ease depart over 14f -> 0px 719px ease arrive over 2f -> 0px 703px ease soft over 3f -> 0px 709px over 2f -> 0px 705px over 2f -> 0px 707px over 4f -> 0px 270px ease arrive over 18f at drop
        pos 0px 270px -> 0px 300px ease pro over 18f at home+2f
        scale 66.7% -> 150% ease spring(0.6) over 26f at toy
        scale 150% -> 118% ease arriveSoft over 20f at card
        scale 118% -> 160% ease pro over 27f at tall
        scale 160% -> 104% ease pro over 22f at wide
        group:
          # It has a shadow where there is a card behind it, and a mirror image where there is a floor.
          shadow alpha(ink, 0%) 36px 6px 26px -> alpha(ink, 26%) 36px 6px 26px ease soft over 20f at card
          shadow alpha(ink, 26%) 36px 6px 26px -> alpha(ink, 0%) 36px 6px 26px ease soft over 12f -> hold 21f -> alpha(ink, 26%) 36px 6px 26px ease soft over 12f at drop
          reflect 540px 0% 7% -> 20px 24% 7% ease depart over 13f -> hold 9f -> 540px 0% 7% ease arrive over 14f at throw
          reflect 830px 0% 7% -> 20px 24% 7% ease depart over 14f -> hold 13f -> 830px 0% 7% ease arrive over 18f at drop
          # The lower end of the string follows what is wound on the axle: the less there is, the deeper it goes between the halves.
          # The stroke gets thinner by as much as the toy grows.
          line 0 0 0 2000:  #string
            stroke ink 7.5px -> ink 4.5px ease spring(0.6) over 26f at toy
            anchor 50% 100%
            pos 0px -1600px -> 0px -150px ease departSoft over 9f
            pos 0px -150px -> 0px -120px ease soft over 6f at toy
            pos 0px -120px -> 0px -26px ease depart over 13f -> hold 9f -> 0px -120px ease arrive over 14f at throw
            pos 0px -120px -> 0px -26px ease depart over 14f -> hold 13f -> 0px -120px ease arrive over 18f at drop
          # It leans toward us, so that this is seen.
          group at toy:
            tilt 0deg 0deg -> -12deg 0deg ease soft over 14f
            # It never stops. Under all the quick turns goes a slow one, and always so that the face comes round to us. In the middle
            # of a quick one, where nobody sees it, the slow one starts again.
            group:
              tilt 0deg 0deg -> 0deg 14deg ease linear over 69f -> 0deg -7deg ease linear over 83f
              tilt 0deg 7deg -> 0deg -4deg ease linear over 24f at tall+14f
              tilt 0deg 7deg -> 0deg -7deg ease linear over 32f at tall+38f
              tilt 0deg -7deg -> 0deg 7deg ease linear over 32f every 32f times 3 at tall+70f
              tilt 0deg -7deg -> 0deg 7deg ease linear over 67f at wide+13f
              tilt 0deg -7deg -> 0deg 7deg ease linear over 62f at drop+22f
              # From rest to rest, 43 degrees to the right of us or to the left.
              use yoyo(spin, whirl, wound):
                tilt 0deg 0deg -> 0deg 131deg ease bezier(0.45, 0, 0.25, 1) over 22f
                tilt 0deg 131deg -> 0deg 40deg ease bezier(0.4, 0, 0.2, 1) over 26f at card-7f
                tilt 0deg 40deg -> 0deg -317deg ease pro over 22f at tall+3f
                tilt 0deg -317deg -> 0deg -677deg ease pro over 14f -> hold 18f -> 0deg -403deg ease pro over 14f -> hold 18f -> 0deg -43deg ease pro over 14f -> hold 18f -> 0deg 317deg ease pro over 14f at tall+31f
                tilt 0deg 317deg -> 0deg 677deg ease pro over 24f at wide+2f
                tilt 0deg 677deg -> 0deg 1037deg ease pro over 18f at drop+13f
