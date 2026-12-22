# Three in the morning, as told by the one who is woken and the one who wakes: fifteen seconds that end where they began.
project "three in the morning" 1440x1080 @24
palette night #0c0a16, snow #fbf7ee, lime #a4e019, rose #ff3d9a, sky #1f9dff, tang #ff9a12, sun #ffd21f, plum #5a1a8c, moss #12502c, crim #c4122f, ash #8b8a86, fog #d6d2c6, coal #2b2a2e, mint #2fe0a4, pale #86d3ff
palette back sky, ring snow, cat night, rim snow, eye snow, word snow, ink night, tone sun
tempo 160
expect fonts <= 2
expect still <= 0.5s

include "cats.vs"
include "things.vs"

# A white frame with round corners, which stays while everything else changes.
rect 1440 1080 radius 70:
  fill none
  stroke snow 72px
  fixed on
  zindex 9

# What is said in passing: the outlines of letters and their copy, one word under the other at the left.
def said(what, line = 0, x = -600px):
  text what:
    font "Anton"
    size 190px
    color alpha(word, 0%)
    stroke word 7px
    shadow ink 0px 9px 5px
    anchor 0% 50%
    pos x (-230px + line * 215px)
    fixed on
    zindex 5

# A word as large as the frame.
def loud(what, size, tint = word, tall = 100%):
  text what:
    font "Anton"
    size size
    scale 100% tall
    color alpha(tint, 0%)
    stroke tint 10px

# What is left of the old picture when the next is torn over it: all to the left of this edge.
let rip = "M -1700 -700 L 6 -700 L 40 -610 L 4 -540 L 62 -450 L 20 -390 L 74 -300 L 30 -210 L 88 -130 L 40 -60 L 66 40 L 10 120 L 58 210 L 16 290 L 70 380 L 24 460 L 52 560 L 0 640 L 20 700 L -1700 700 Z"

def snore:
  path "M 0 0 L 100 0 L 100 26 L 38 108 L 104 108 L 104 136 L -4 136 L -4 110 L 58 28 L 0 28 Z":
    fill cat

# The first drawing: two on a roof before a moon of rings, and the street asleep.
def roofs(glide = 70px, wag = 7deg):
  rect 1600 1240:
    fill grid(alpha(ring, 0%), alpha(ring, 40%), gap=54px, width=2px)
  ellipse 1060 1060:
    fill rings(alpha(ring, 0%), ring, gap=150px, width=46%)
    pos 330px -150px
  ellipse 330 330:
    fill rings(alpha(ring, 0%), ring, gap=66px, width=50%)
    pos -590px -360px
  rect 1000 560:
    fill dots(alpha(ring, 0%), ring, gap=34px, size=92%, fade=100%)
    pos 330px 330px
  each x, y, size in 0 -360 70, 190 -250 52, 360 -380 88, 530 -190 64:
    group:
      pos (x * 1px) (y * 1px) -> (x * 1px + glide) (y * 1px - glide * 0.6) ease linear over 21f
      scale (size * 1%)
      rotate -12deg
      line -420 270 -80 60:
        stroke ring 9px
        taper 70% 0%
      group:
        shadow rim 0px 8px 6px
        use snore
  group:
    shadow rim 0px 18px 10px
    path "M -860 430 L -560 392 L -560 300 L -470 300 L -470 384 L 860 520 L 860 700 L -860 700 Z":
      anchor origin
      fill cat
    use sitting(look=10, wag=wag):
      pos -330px -72px
      scale 104%
    use sitting(look=-10, wag=wag):
      pos 230px 196px
      scale 56%

# The second: one of them, from near, and the breath of the sleepers as strokes of a brush.
def bust(look = 0):
  group:
    rotate -38deg
    each y, wide in -520px 60, -170px 150, 60px 44, 330px 210, 560px 80:
      use brush(ring, 1900, wide, 12):
        pos -1000px y
  each x, y, size in -330 -330 90, 590 -380 120, 570 210 70:
    group:
      pos (x * 1px - 50px) (y * 1px + 50px) -> (x * 1px + 40px) (y * 1px - 40px) ease linear over 27f
      scale (size * 1%)
      rotate -12deg
      shadow rim 0px 8px 6px
      use snore
  group:
    pos 290px 340px
    scale 205%
    step 8fps
    wiggle pos 14px 10px every 4f
    wiggle rotate 1.6deg every 5f
    shadow rim 0px 9px 5px
    use sitting(look=look, tail=0%)

# Two that stand before everything, nose to nose, and go apart.
def doors:
  each side in -1, 1:
    group:
      pos (side * 530px) -40px -> (side * 1240px) -40px ease depart over 12f
      scale (side * -250%) 250%
      use crying

scene roof for 5b intent "it is three, and one is awake":
  note "One drawing in four sets of colours, then a second one comes over it with a torn edge"
  palette back night, ring rose, rim rose, eye rose at 6f
  palette back tang, ring sun, cat night, rim snow, eye snow at 9f
  palette cat plum, eye sun at 15f
  palette back lime, ring snow, cat night, rim snow, eye lime at 18f
  palette cat snow, rim night, eye night at 21f
  palette back rose, ring #ff8cc4, cat night, rim snow, eye rose at 27f
  palette back lime, ring snow, eye lime at 30f
  palette back rose, ring #ff8cc4, eye rose at 33f
  palette back sky, ring plum, cat night, rim snow, eye sky at 36f
  palette back crim, ring rose, eye crim at 42f
  bg back
  zoom 100% -> 106% ease linear over 18f -> 100% over 1f -> 105% ease linear over 26f
  use roofs for 21f
  use said("it", 1.75, -385px) at 9f until 18f
  path rip at 18f for 3f:
    anchor origin
    fill snow
    wobble 16px 34px
    motionblur off
    pos 230px 50% -> 1670px 50% ease linear
  group at 18f:
    mask torn
    rect 1700 1300:
      fill back
    use bust
  path rip at 18f:  #torn
    anchor origin
    wobble 16px 34px
    motionblur off
    pos 180px 50% -> 1620px 50% ease linear over 3f
  each what, i in "it" 0, "is" 1, "three" 2:
    use said(what, i) at (18f + i * 4.5f) until 36f
  each what, i in "in" 0, "the" 1:
    use said(what, i) at (36f + i * 4f)

scene morning for 15f intent "a word half as wide as the night, and it can be read through the cat":
  palette back rose, ring snow, cat night, rim snow, eye rose, word snow
  palette cat snow, rim night, eye rose at 5f
  palette cat plum, eye rose at 8f
  bg back
  zoom 100% -> 104% ease linear
  text "morning":
    font "Instrument Serif"
    size 400px
    color word
    pos 47% 50%
    in focus 5f by letter stagger 1f
  group:
    pos 76% 66%
    scale 150%
    opacity 100%
    opacity 75% at 8f
    opacity 50% at 11f
    shadow rim 0px 10px 6px
    use sitting(look=-14, tail=0%)
  group at 11f:
    pos 34% 44%
    scale 190%
    in focus 4f
    use scream(night)

scene again for 3f intent "the last picture once more, for a blink":
  palette back sky, ring plum, eye sky
  bg back
  zoom 105%
  use bust
  use said("in", 0)
  use said("the", 1)

scene why for 2b intent "it cries":
  note "Cat and word change places: black on white, white on black. Then it is much too near, then far away, then before the word"
  palette back moss, ring lime, cat night, rim lime, eye lime, word snow
  palette cat snow, word night, eye moss, rim night at 6f
  palette cat night, word snow, eye lime, rim lime at 9f
  palette back coal, ring ash, cat night, rim ash, eye ash, word fog at 15f
  bg back
  rect 1700 1300 at 2f:
    fill burst(alpha(ring, 0%), alpha(ring, 45%), rays=26, turn=0deg) -> burst(alpha(ring, 0%), alpha(ring, 45%), rays=26, turn=14deg) ease linear
  use loud("WHY", 760px) at 14f
  group:
    pos 50% 44% -> 50% 46% ease linear over 9f
    pos 50% -14% at 9f
    pos 50% 50% at 12f
    pos 50% 47% at 14f
    scale 180% -> 196% ease linear over 9f
    scale 520% at 9f
    scale 60% at 12f
    scale 165% -> 172% ease linear over 4f at 14f
    blur 0px
    blur 26px at 9f
    blur 0px at 12f
    shadow rim 0px 9px 5px
    use scream
  use loud("WHY", 760px) at 2f until 14f

scene are for 2b intent "and looks at you":
  palette back pale, ring snow, cat snow, rim night, eye pale, word night
  bg back
  group:
    rotate -38deg
    each y, wide in -430px 190, 40px 120, 420px 230:
      use brush(alpha(ring, 70%), 1900, wide, 16):
        pos -950px y
  group:
    blur 9px
    use loud("WHY", 760px, snow)
  group:
    pos 50% 60% -> 72% 60% ease arrive over 6f -> 73% 60% ease linear over 12f
    scale 165%
    shadow rim 0px 0px 0px -> rim 0px 70px 6px ease arrive over 6f
    use sitting(look=0, then=-16, when=3f, tail=0%)
  text "are you":
    font "Instrument Serif"
    size 430px
    color word
    pos 43% 74%
    in focus 4f by letter stagger 1f

scene crowd for 2b intent "not one, ten":
  palette back sun, ring tang, cat night, rim snow, eye sun, word night
  bg back
  look 50% 50% 0px -> 50% 50% 5300px ease linear
  rect 1700 1300:
    fill burst(alpha(ring, 0%), ring, rays=30)
    fixed on
    zindex -2
  group:
    fixed on
    zindex -1
    use loud("SCREAMING", 306px, night, 150%)
  each far in 6200, 3800, 2000, 800, -100:
    each side in -1, 1:
      group:
        pos (50% + side * 880px) 46% (far * 1px)
        scale (side * -150%) 150%
        shadow rim 0px (side * -9px) 6px
        use crying

scene curtain for 2b intent "the last two go, and leave the question":
  palette back rose, ring #ff9ac8, cat night, rim #ff9ac8, eye rose, word snow
  bg back
  group:
    blur 0px -> 14px over 6f at 6f
    use loud("SCREAMING", 306px, tall=150%)
  use doors  #cover
  use doors
  group:
    mask cover
    use loud("SCREAMING", 306px, plum, 150%)
  each n in 1, 2, 3:
    text pick(n, "", "?", "??", "???") at (3f + n * 3f) for if(n < 3, 3f, 6f):
      font "Instrument Serif"
      size 820px
      color night
      scale 106% -> 100% ease arrive over 3f

scene poster for 7b intent "what does it want":
  note "Out of focus for five frames, and then a second in which nothing is cut: things drift, the nearer the faster, and the cat looks from one fish to the other"
  palette back lime, ring moss, cat snow, rim night, eye lime, ink night, tone lime
  palette back ash, ring fog, tone fog, eye ash at 27f
  palette back tang, ring sun, tone tang, eye tang at 30f
  palette back fog, ring snow, tone fog, eye fog at 39f
  palette back coal, ring ash, tone ash, eye coal at 45f
  palette back ash, ring fog, tone fog, eye ash at 48f
  palette back tang, ring sun, tone sun, eye tang at 54f
  bg back
  look 48% 50% -> 54% 50% ease linear
  group:
    pos 0px 0px
    blur 34px -> 0px ease arrive over 5f
    ellipse 900 900:
      fill rings(alpha(ring, 0%), ring, gap=120px, width=40%)
      pos 74% 30% 500px
    rect 1100 900:
      fill dots(alpha(ring, 0%), ring, gap=40px, size=90%, fade=100%)
      pos 20% 70% 400px
    group:
      pos 58% 28% 300px
      scale 120%
      rotate -5deg
      use mackerel
      use print
    group:
      pos 45% 62%
      scale 150%
      shadow rim 0px -14px 6px
      use sitting(look=-18, then=20, when=13f, tail=0%)
    group:
      pos 50% 82% -260px
      scale -92% 92%
      rotate -4deg
      use mackerel
      use print
    group at 54f:
      pos 50% 52% 200px
      scale 140%
      opacity 55%
      tint night 100%
      use facing

# One thing in the middle, much nearer than everything else, for as long as it is asked about.
def thing(size):
  pos 53% 50%
  scale size -> (size * 1.05) ease linear
  use print

# Two heads behind it, each the other's opposite.
def twins(look = 0):
  group:
    pos -470px -60px
    scale 190%
    use head(night)
    use eyes(night, look)
  group:
    pos 500px -60px
    scale 190%
    use head(fog)
    use eyes(fog, 0 - look)

scene guess for 3b intent "is it this, is it that":
  palette back ash, ring fog, rim snow, eye ash, word snow, ink night, tone sun
  palette tone lime at 6f
  palette tone sky at 9f
  palette tone sun at 15f
  palette tone rose at 18f
  bg dots(ash, mix(ash, night, 30%), gap=18px, size=70%)
  use twins
  use facing for 6f:
    use thing(125%)
  use facing at 6f for 3f:
    use thing(185%)
  use carton at 9f for 6f:
    use thing(125%)
  use carton at 15f for 3f:
    use thing(175%)
  use wool at 18f for 6f:
    use thing(115%)
  use wool at 24f for 3f:
    use thing(170%)
  use said("fish?", 0)
  use said("milk?", 1) at 9f
  use said("wool?", 2) at 18f

scene bowl for 4b intent "there is enough":
  expect text readable
  palette back sky, ring #6cc4ff, cat snow, rim night, eye sky, word night, ink #0a1f6b, tone #6cc4ff
  bg back
  look 49% 50% -> 52% 50% ease linear
  ellipse 1000 1000:
    fill rings(alpha(ring, 0%), ring, gap=130px, width=40%, phase=0) -> rings(alpha(ring, 0%), ring, gap=130px, width=40%, phase=1) ease linear
    pos 40% 20% 500px
  use bowl:
    pos 72% 52% -120px
    scale 112%
    rotate 0deg -> 10deg ease linear
    use print
  group:
    pos 24% 60%
    scale 165%
    shadow rim 0px 12px 6px
    use sitting(look=0, then=18, when=8f, tail=0%)
  text "the bowl\nis full.":
    font "Instrument Serif"
    size 170px
    leading 90%
    color word
    pos 24% 82%
    in focus 4f by word stagger 2f at 1f

scene middle for 3b intent "but not everywhere":
  palette back ash, ring fog, rim snow, eye ash, word snow, ink night, tone sun
  palette tone rose at 9f
  palette tone lime at 15f
  palette tone sky at 21f
  bg dots(ash, mix(ash, night, 30%), gap=18px, size=70%)
  use twins(look=16)
  use bowl for 9f:
    use thing(80%)
  use bowl at 9f for 6f:
    use thing(130%)
  use bowl at 15f for 6f:
    use thing(210%)
  use bowl at 21f:
    use thing(400%)
  use said("except", 0)
  use said("the", 1) at 9f
  use said("middle.", 2) at 15f

scene starving for 3b intent "its own view of it":
  expect text readable
  palette back crim, ring rose, cat night, rim snow, eye snow, word snow, ink #3a0410, tone crim
  bg back
  look 49% 50% -> 52% 50% ease linear
  ellipse 900 900:
    fill rings(alpha(ring, 0%), ring, gap=120px, width=40%)
    pos 14% 74% 500px
  group:
    pos 44% 28% 300px
    scale 120%
    use mackerel
    use print
  use brush(snow, 1500, 330, 34):
    pos 18% 66%
    rotate -16deg
  group:
    pos 68% 60%
    scale 150%
    use sitting(pupil=14, wide=52, when=9f, tail=0%)
  text "starving.":
    font "Instrument Serif"
    size 260px
    color word
    pos 35% 82%
    in focus 4f by letter stagger 1f

scene paws for 5b intent "and it is not the only one":
  palette tone mint, ink #128c7a, word #b8fff0
  palette tone sky, ink #0a1f6b, word #9fd8ff at 15f
  palette tone ash, ink night, word fog at 24f
  palette back sky, ring snow, cat night, rim snow, eye snow at 39f
  bg tone
  repeat 11 at ($i * 3f):
    pos 50% 62%
    rotate (-105deg + pick($i, 0, 10, 2, 8, 4, 6, 1, 9, 3, 7, 5) * 21deg)
    group:
      pos 0px -120px -> 0px -470px ease arrive over 4f
      opacity 82%
      flat on
      use paw(ink, mix(ink, tone, 45%), 520)
  group:
    pos 50% 62%
    scale 130%
    opacity 88%
    flat on
    use sitting(word)
  group at 39f:
    mask strips
    rect 1700 1300:
      fill back
    use roofs(0px, 0deg)
  rect 2000 2000 at 39f:  #strips
    rotate -20deg
    fill stripes(alpha(white, 0%), white, gap=200px, width=0%, angle=90deg) -> stripes(alpha(white, 0%), white, gap=200px, width=100%, angle=90deg) ease linear over 6f
