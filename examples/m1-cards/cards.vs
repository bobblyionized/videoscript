project "halo-one" 1080x1920 @60
# Halo One: a lamp, told as one evening's worth of light. Ten seconds, five scenes, one bar each at 120 BPM.
# A point of light becomes a sun, the sun turns out to be a lamp, and "Good night" switches it all off again,
# back to the point it began with, so the piece loops.

palette ink #15171c, paper #e6e8eb, dawn #ff8e78, noon #ffc42e, dusk #1f4f73
tempo 120
music "assets/click_120bpm.wav"
let shade = #15171c30
bg ink

# What outlives a cut is written outside the scenes, so that one eased move can run straight through it.
# These lie under what the scenes draw: the daylight, the card, and the three colours the card takes.
# Where a size runs fast, blur is off: motion blur smears a growing box to one side for now.

ellipse 2700 2700 at word.start-10f:  #day
  fill paper
  pos 540px 913px -> 540px 960px ease soft over 30f at colors.start
  scale 0% -> 8.6% ease depart over 10f -> 100% ease arrive over 36f
  scale 100% -> 1.8% ease soft over 30f at layout.start+60f
  fill paper -> noon ease soft over 9f at layout.start+82f
  scale 1.8% -> 0% ease depart over 8f at layout.start+104f

rect 290 290 radius 145 at card.start:  #shade
  blur off
  fill white
  shadow shade 90px 0px 44px
  opacity 0% -> 100% ease soft over 22f at card.start+4f
  tilt 0deg 28deg -> 0deg 0deg ease spring.default over 48f at card.start
  pos 540px 750px -> 540px 960px ease spring.default over 48f at card.start
  size 290px 290px -> 820px 1160px ease spring.default over 48f at card.start
  radius 145px -> 80px ease spring.default over 48f at card.start
  pos 540px 960px -> 540px 940px ease pro over 28f at colors.start-14f
  size 820px 1160px -> 760px 1400px ease pro over 28f at colors.start-14f
  pos 540px 940px -> 540px 960px ease pro over 32f at layout.start-16f
  size 760px 1400px -> 960px 860px ease pro over 32f at layout.start-16f
  scale 100% -> 104% ease soft over 7f -> 0% ease m3Exit over 15f at layout.start+57f

rect 290 290 radius 145 at card.start:  #sheet
  blur off
  fill paper -> white ease soft over 8f at card.start
  tilt 0deg 28deg -> 0deg 0deg ease spring.default over 48f at card.start
  pos 540px 750px -> 540px 960px ease spring.default over 48f at card.start
  size 290px 290px -> 820px 1160px ease spring.default over 48f at card.start
  radius 145px -> 80px ease spring.default over 48f at card.start
  pos 540px 960px -> 540px 940px ease pro over 28f at colors.start-14f
  size 820px 1160px -> 760px 1400px ease pro over 28f at colors.start-14f
  pos 540px 940px -> 540px 960px ease pro over 32f at layout.start-16f
  size 760px 1400px -> 960px 860px ease pro over 32f at layout.start-16f
  scale 100% -> 104% ease soft over 7f -> 0% ease m3Exit over 15f at layout.start+57f

rect 84 84 radius 42 at colors.start+20f for 52f:  #dawncard
  blur off
  fill dawn
  pos 274px 1530px -> 540px 940px ease pro over 20f
  size 84px 84px -> 760px 1400px ease pro over 20f
  radius 42px -> 80px ease pro over 20f

rect 84 84 radius 42 at colors.start+50f for 52f:  #nooncard
  blur off
  fill noon
  pos 386px 1530px -> 540px 940px ease pro over 20f
  size 84px 84px -> 760px 1400px ease pro over 20f
  radius 42px -> 80px ease pro over 20f

rect 84 84 radius 42 at colors.start+80f:  #duskcard
  blur off
  fill dusk
  pos 498px 1530px -> 540px 940px ease pro over 20f
  size 84px 84px -> 760px 1400px ease pro over 20f
  radius 42px -> 80px ease pro over 20f
  pos 540px 940px -> 308px 960px ease pro over 32f at layout.start-16f
  size 760px 1400px -> 400px 764px ease pro over 32f at layout.start-16f
  radius 80px -> 40px ease pro over 32f at layout.start-16f
  pos 308px 960px -> 298.7px 960px ease soft over 7f -> 540px 960px ease m3Exit over 15f at layout.start+57f
  scale 100% -> 104% ease soft over 7f -> 0% ease m3Exit over 15f at layout.start+57f

scene mark for 2s intent "points of light gather into a sun on a horizon":
  note "one point bursts into twelve, they spin out, fall back in and fuse into a ring on beat 3"
  note "the bar comes up from below on beat 4 and knocks the ring to its place"
  group for 62f:  #burst
    pos 540px 960px
    scale 120% -> 109% ease arrive over 5f at 57f
    rotate 0deg -> 150deg ease arriveSoft over 44f
    group:  #spin
      rotate 0deg -> 330deg ease m3Exit
      ellipse 52 52:
        fill noon
        pos 0px 0px -> 0px -290px ease arriveSoft over 22f -> 0px -124px ease m3Exit over 35f at 1f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 35f at 1f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> 145px -251.1px ease arriveSoft over 22f -> 62px -107.4px ease m3Exit over 34f at 2f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 34f at 2f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> 251.1px -145px ease arriveSoft over 22f -> 107.4px -62px ease m3Exit over 33f at 3f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 33f at 3f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> 290px 0px ease arriveSoft over 22f -> 124px 0px ease m3Exit over 32f at 4f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 32f at 4f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> 251.1px 145px ease arriveSoft over 22f -> 107.4px 62px ease m3Exit over 31f at 5f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 31f at 5f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> 145px 251.1px ease arriveSoft over 22f -> 62px 107.4px ease m3Exit over 30f at 6f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 30f at 6f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> 0px 290px ease arriveSoft over 22f -> 0px 124px ease m3Exit over 29f at 7f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 29f at 7f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> -145px 251.1px ease arriveSoft over 22f -> -62px 107.4px ease m3Exit over 28f at 8f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 28f at 8f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> -251.1px 145px ease arriveSoft over 22f -> -107.4px 62px ease m3Exit over 27f at 9f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 27f at 9f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> -290px 0px ease arriveSoft over 22f -> -124px 0px ease m3Exit over 26f at 10f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 26f at 10f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> -251.1px -145px ease arriveSoft over 22f -> -107.4px -62px ease m3Exit over 25f at 11f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 25f at 11f
      ellipse 52 52:
        fill noon
        pos 0px 0px -> -145px -251.1px ease arriveSoft over 22f -> -62px -107.4px ease m3Exit over 24f at 12f
        scale 77% -> 62% ease arriveSoft over 22f -> 100% ease m3Exit over 24f at 12f

scene word for 2s intent "daylight floods the frame and the name rises":
  note "light bursts out of the ring on the cut; the letters rise from behind a plate the colour of the day"
  note "a drop of the sun falls into the gap and opens into the o on beat 3"
  zoom 100% -> 106% ease soft
  group at 10f:  #name
    pos 540px 1270px -> 540px 1282px ease arrive over 4f -> 540px 1270px ease spring.stiff over 20f at word.start+57f
    scale 81%
    path "M 0 0 V -222 M 0 -82 A 50 50 0 0 1 100 -82 V 0":
      fill none
      stroke ink 32px
      anchor 0% 100%
      pos -521px 240px -> -521px 0px ease arriveSoft over 26f at 0f
      pos -521px 0px -> -521px 240px ease depart over 11f at 93f
    ellipse 116 116:
      fill none
      stroke ink 32px
      pos -309px 166px -> -309px -74px ease arriveSoft over 26f at 2f
      pos -309px -74px -> -309px 166px ease depart over 11f at 94f
    rect 32 148:
      fill ink
      pos -251px 166px -> -251px -74px ease arriveSoft over 26f at 2f
      pos -251px -74px -> -251px 166px ease depart over 11f at 94f
    rect 32 222:
      fill ink
      pos -191px 129px -> -191px -111px ease arriveSoft over 26f at 4f
      pos -191px -111px -> -191px 129px ease depart over 11f at 95f
    ellipse 116 116:
      fill none
      stroke ink 32px
      pos 139px 166px -> 139px -74px ease arriveSoft over 26f at 8f
      pos 139px -74px -> 139px 166px ease depart over 11f at 97f
    path "M 0 0 V -148 M 0 -82 A 50 50 0 0 1 100 -82 V 0":
      fill none
      stroke ink 32px
      anchor 0% 100%
      pos 251px 240px -> 251px 0px ease arriveSoft over 26f at 10f
      pos 251px 0px -> 251px 240px ease depart over 11f at 98f
    path "M -58 0 H 58 A 58 58 0 1 0 38 44":
      fill none
      stroke ink 32px
      pos 463px 166px -> 463px -74px ease arriveSoft over 26f at 12f
      pos 463px -74px -> 463px 166px ease depart over 11f at 99f
    ellipse 24 24 at word.start+42f:  #drop
      fill none
      stroke noon 32px
      pos -75px -508px -> -75px -74px ease depart over 15f
      size 24px 24px -> 116px 116px ease pop over 16f at word.start+56f
      pos -75px -74px -> -75px 166px ease depart over 11f at word.start+106f
    rect 1180 250:
      fill paper
      pos 0px 125px

scene card for 2s intent "the sun turns out to be a lamp":
  note "the card is born behind the ring at 28 degrees and swings flat; the bar shrinks into the base"
  note "the light runs once round the lamp and catches on beat 3, as the line says"
  zoom 106% -> 100% ease arriveSoft over 48f -> 103% ease soft
  orbit 0deg 0deg -> 7deg 3deg ease soft over 46f -> 0deg 0deg ease soft over 30f at 44f
  group:  #caption
    pos 540px 960px
    tilt 0deg 28deg -> 0deg 0deg ease spring.default over 48f
    text "Light, all the" at 26f:
      size 84px
      weight 600
      tracking -3px
      color ink
      align left
      anchor 0% 50%
      pos -338px 390px -> -338px 340px ease arriveSoft over 22f
      opacity 0% -> 100% ease soft over 8f
      opacity 100% -> 0% ease soft over 6f at card.start+106f
    text "way round." at 36f:
      size 84px
      weight 600
      tracking -3px
      color ink
      align left
      anchor 0% 50%
      pos -338px 490px -> -338px 440px ease arriveSoft over 22f
      opacity 0% -> 100% ease soft over 8f
      opacity 100% -> 0% ease soft over 6f at card.start+104f

scene colors for 2s intent "one lamp, three times of day":
  note "a swatch grows into the whole card on every beat: dawn, noon, dusk; each tap nudges the card"
  zoom 103% -> 106% ease soft
  orbit 0deg 0deg -> 4deg -2deg ease arrive over 5f -> 0deg 0deg ease spring.stiff over 22f at 24f
  orbit 0deg 0deg -> 3deg -2deg ease arrive over 5f -> 0deg 0deg ease spring.stiff over 22f at 54f
  orbit 0deg 0deg -> 2deg -2deg ease arrive over 5f -> 0deg 0deg ease spring.stiff over 22f at 84f
  ellipse 84 84:
    fill dawn
    stroke white 10px
    pos 274px 1530px
    scale 0% -> 100% ease pop over 10f at 4f
    scale 100% -> 78% ease soft over 6f -> 126% ease pop over 14f at 14f
    scale 126% -> 100% ease smooth over 10f at 46f
    scale 100% -> 0% ease depart over 8f at 106f
  ellipse 84 84:
    fill noon
    stroke white 10px
    pos 386px 1530px
    scale 0% -> 100% ease pop over 14f at 6f
    scale 100% -> 78% ease soft over 6f -> 126% ease pop over 14f at 44f
    scale 126% -> 100% ease smooth over 10f at 76f
    scale 100% -> 0% ease depart over 8f at 107f
  ellipse 84 84:
    fill dusk
    stroke white 10px
    pos 498px 1530px
    scale 0% -> 100% ease pop over 14f at 8f
    scale 100% -> 78% ease soft over 6f -> 126% ease pop over 14f at 74f
    scale 126% -> 0% ease depart over 8f at 108f
  ellipse 84 84:
    fill paper
    stroke white 10px
    pos 610px 1530px
    scale 0% -> 100% ease pop over 14f at 10f
    scale 100% -> 0% ease depart over 8f at 109f
  ellipse 84 84:
    fill ink
    stroke white 10px
    pos 722px 1530px
    scale 0% -> 100% ease pop over 14f at 12f
    scale 100% -> 0% ease depart over 8f at 110f
  text "Dawn" at 28f for 32f:
    size 176px
    weight 600
    tracking -8px
    color ink
    align left
    anchor 0% 50%
    pos 224px 1390px -> 224px 1340px ease arriveSoft over 16f
    opacity 0% -> 100% ease soft over 6f
    opacity 100% -> 0% ease soft over 5f at 24f
  text "Noon" at 58f for 32f:
    size 176px
    weight 600
    tracking -8px
    color ink
    align left
    anchor 0% 50%
    pos 224px 1390px -> 224px 1340px ease arriveSoft over 16f
    opacity 0% -> 100% ease soft over 6f
    opacity 100% -> 0% ease soft over 5f at 24f
  text "Dusk" at 88f:
    size 176px
    weight 600
    tracking -8px
    color white
    align left
    anchor 0% 50%
    pos 224px 1390px -> 224px 1340px ease arriveSoft over 16f
    opacity 0% -> 100% ease soft over 6f
    opacity 100% -> 0% ease soft over 6f at 17f

scene layout for 2s intent "it becomes a page, and one press puts the light out":
  note "the card widens and its colour shrinks into the picture; the button is pressed on beat 3"
  note "the lamp goes out first, then the page, then the daylight closes to a point, then the point"
  zoom 106% -> 100% ease arriveSoft over 30f
  group:  #page
    pos 540px 960px
    scale 100% -> 104% ease soft over 7f -> 0% ease m3Exit over 15f at 57f
    rect 0 60 radius 16 at 8f:
      fill ink
      blur off
      opacity 24%
      anchor 0% 50%
      pos 16px -352px
      size 0px 60px -> 300px 60px ease arriveSoft over 20f
    rect 0 28 radius 14 at 10f:
      fill ink
      blur off
      opacity 12%
      anchor 0% 50%
      pos 16px -262px
      size 0px 28px -> 416px 28px ease arriveSoft over 20f
    rect 0 28 radius 14 at 12f:
      fill ink
      blur off
      opacity 12%
      anchor 0% 50%
      pos 16px -206px
      size 0px 28px -> 416px 28px ease arriveSoft over 20f
    rect 0 28 radius 14 at 14f:
      fill ink
      blur off
      opacity 12%
      anchor 0% 50%
      pos 16px -150px
      size 0px 28px -> 330px 28px ease arriveSoft over 20f
    group at 10f:  #button
      pos 224px 312px
      scale 0% -> 100% ease arriveSoft over 12f -> 100% over 32f -> 90% ease arrive over 6f -> 100% ease spring.stiff over 20f
      rect 140 140 radius 70:
        fill ink
        blur off
        size 140px 140px -> 416px 140px ease pro over 16f at 4f
      text "Good night" at 12f:
        size 66px
        weight 600
        tracking -2px
        color white
        blur off
        pos 0px 18px -> 0px -2px ease arriveSoft over 12f
        opacity 0% -> 100% ease soft over 6f

# Over what the scenes draw: the lamp. It is the mark first and the product after, and is never cut.

group at 57f:  #lamp
  pos 540px 960px -> 540px 893px ease arrive over 5f -> 540px 913px ease spring.stiff over 24f at mark.start+86f
  scale 120% -> 109% ease arrive over 5f -> 120% ease spring.stiff over 24f at mark.start+57f
  scale 120% -> 112% ease soft over 12f -> 122% ease arrive over 6f -> 100% ease pro over 30f at word.start-12f
  pos 540px 913px -> 540px 750px ease pro over 32f at word.start+4f
  tilt 0deg 0deg -> 0deg 28deg ease soft over 14f -> 0deg 0deg ease spring.default over 48f at card.start-14f
  pos 540px 750px -> 540px 770px ease spring.default over 48f at card.start
  scale 100% -> 146% ease spring.default over 48f -> 146% over 8f -> 152% ease arrive over 5f -> 146% ease spring.stiff over 24f at card.start
  pos 540px 770px -> 540px 700px ease pro over 28f at colors.start-14f
  scale 146% -> 170% ease pro over 28f at colors.start-14f
  pos 540px 700px -> 308px 920px ease pro over 32f at layout.start-16f
  scale 170% -> 100% ease pro over 32f at layout.start-16f
  pos 308px 920px -> 298.7px 918.4px ease soft over 7f -> 540px 960px ease m3Exit over 15f at layout.start+57f
  scale 100% -> 104% ease soft over 7f -> 0% ease m3Exit over 15f at layout.start+57f
  group:  #lift
    pos 0px 0px 0px -> 0px 0px -80px ease spring.default over 48f at card.start
    pos 0px 0px -80px -> 0px 0px 0px ease pro over 28f at colors.start-14f
    ellipse 640 640 at card.start:  #warm
      fill radial(#ffc42e40, #ffc42e55, #ffc42e80, #ffc42e2e, #ffc42e0c, #ffc42e00)
      opacity 0% -> 100% ease soft over 22f at card.start+50f
      opacity 100% -> 0% ease soft over 8f at colors.start+26f
    ellipse 640 640 at colors.start:  #glow
      fill radial(#ffffff66, #ffffff80, #ffffffb3, #ffffff40, #ffffff12, #ffffff00)
      opacity 0% -> 100% ease soft over 12f at colors.start+26f
      opacity 100% -> 50% ease soft over 10f at colors.start+86f
      opacity 50% -> 0% ease arrive over 4f at layout.start+59f
    rect 300 52 at mark.start+68f:  #bar
      fill white -> ink ease soft over 3f at word.start-1f
      fill ink -> paper ease soft over 8f at colors.start+86f
      pos 0px 870px -> 0px 202px ease m3Exit over 18f at mark.start+68f
      pos 0px 202px -> 0px 167px ease pro over 22f at card.start+4f
      size 300px 52px -> 164px 40px ease pro over 22f at card.start+4f
      radius 0px -> 20px ease pro over 22f at card.start+4f
    ellipse 248 248:  #ring
      fill none
      stroke noon 52px
      opacity 0% -> 100% ease soft over 3f
      opacity 100% -> 0% ease arrive over 4f at layout.start+59f
    ellipse 248 248 at card.start+24f:  #tube
      fill none
      stroke white 12px
      trim 0% 0% -> 0% 100% ease pro over 34f
      opacity 100% -> 0% ease arrive over 4f at layout.start+59f
    ellipse 248 248 at colors.start:  #lit
      fill none
      stroke white 52px
      opacity 0% -> 100% ease soft over 8f at colors.start+26f
      opacity 100% -> 0% ease soft over 8f at colors.start+86f
      opacity 0% -> 20% ease arrive over 4f at layout.start+59f
