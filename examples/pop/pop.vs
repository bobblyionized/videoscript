# Three in the morning, as told by the one who is woken and the one who wakes: fifteen seconds that end where they began.
project "three in the morning" 1440x1080 @24
palette night #0c0a16, snow #fbf7ee, lime #a4e019, rose #ff3d9a, sky #1f9dff, tang #ff9a12, sun #ffd21f, plum #5a1a8c, moss #12502c, crim #c4122f, ash #8b8a86, fog #d6d2c6, coal #2b2a2e, pale #86d3ff, shade #0c0a16, grain #0c0a16, last #0c0a16
palette back sky, ring snow, cat night, rim snow, eye snow, word snow, ink night, tone sun
tempo 160
expect fonts <= 2
expect still <= 0.5s

let clear = alpha(white, 0%)

include "cats.vs"
include "things.vs"

# A white frame with round corners, which stays while everything else changes.
rect 1440 1080 radius 70:
  fill none
  stroke snow 72px
  fixed on
  zindex 9

# What is said in passing, one word under the other at the left: as light as the frame, on a hard black copy of itself, so
# that it can be read on whatever comes by behind it.
def said(what, line = 0, size = 180px, x = -600px, y = -364px):
  text what:
    font "Anton"
    size size
    color snow
    stroke night 9px
    shadow night 0px 10px 8px
    anchor 0% 50%
    pos x (y + line * size * 1.13)
    fixed on
    zindex 5

# A word as large as the frame. It stands behind the figures, and they leave it the room that it needs.
def loud(what, size, tint = word, tall = 100%):
  text what:
    font "Anton"
    size size
    scale 100% tall
    color tint

# What they scream, one letter after the other from the middle outwards.
def screamed(tint):
  text "SCREAMING":
    font "Anton"
    size 302px
    color tint
    scale 100% 150%
    each letter stagger 2f from center:
      scale 130% -> 100% ease arrive over 3f

# What is left of the old picture when the next is torn over it: all to the left of this edge.
let rip = "M -1700 -700 L 6 -700 L 40 -610 L 4 -540 L 62 -450 L 20 -390 L 74 -300 L 30 -210 L 88 -130 L 40 -60 L 66 40 L 10 120 L 58 210 L 16 290 L 70 380 L 24 460 L 52 560 L 0 640 L 20 700 L -1700 700 Z"

def snore:
  path "M 0 0 L 100 0 L 100 26 L 38 108 L 104 108 L 104 136 L -4 136 L -4 110 L 58 28 L 0 28 Z":
    fill cat

# The first drawing: two on a roof before a moon of rings, and the street asleep.
def roofs(glide = 70px, wag = 7deg, from = 0px, swing = 0deg):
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
      pos (x * 1px + from) (y * 1px - from * 0.6) -> (x * 1px + from + glide) (y * 1px - (from + glide) * 0.6) ease linear over 21f
      scale (size * 1%)
      rotate -12deg
      shadow rim 0px 8px 6px
      use snore
  group:
    shadow rim 0px 18px 10px
    path "M -860 346 L 500 483 L 500 356 L 482 356 L 482 318 L 512 318 L 505 258 L 555 258 L 548 318 L 574 318 L 568 276 L 610 276 L 604 318 L 642 318 L 642 356 L 624 356 L 624 497 L 860 520 L 860 700 L -860 700 Z":
      anchor origin
      fill cat
    use sitting(look=10, wag=wag, swing=swing):
      pos -330px -72px
      scale 104%
    use sitting(look=-10, wag=wag, swing=swing):
      pos 230px 196px
      scale 56%

# The second: one of them, from near, and the breath of the sleepers as strokes of a brush.
def bust(look = 0, from = 0px):
  group:
    rotate -38deg
    each y, wide in -520px 60, -170px 150, 60px 44, 330px 210, 560px 80:
      use brush(ring, 1900, wide, 12):
        pos -1000px y
  each x, y, size in -540 370 100, 590 -380 120, 570 210 70:
    group:
      pos (x * 1px - 50px + from) (y * 1px + 50px - from) -> (x * 1px + 40px + from) (y * 1px - 40px - from) ease linear over 27f
      scale (size * 1%)
      rotate -12deg
      shadow rim 0px 8px 6px
      use snore
  group:
    pos 280px 324px
    scale 193%
    step 8fps
    wiggle pos 14px 10px every 4f
    wiggle rotate 1.6deg every 5f
    shadow rim 0px 9px 5px
    use sitting(look=look, tail=0%)

# Two that scream at each other, larger than the frame. `out` is how far their noses are from the middle, and from `when` on
# they go `apart`. `inside` is what is seen in them; in the mouths of the last two it is a word.
def pair(out = 40px, skin = cat, inside = eye, mouth = inside, edge = clear, apart = out, when = 0f):
  each side in -1, 1:
    group:
      pos (side * out) -362px -> (side * apart) -362px ease bezier(0.45, 0.05, 0.75, 0.6) over 4f at when
      scale (side * -230%) 230%
      shadow edge 0px (side * -14px) 9px
      use crying(skin, inside, mouth)

scene roof for 5b intent "it is three, and one is awake":
  note "One drawing in four sets of colours, then a second one comes over it with a torn edge"
  palette back night, ring rose, rim rose, eye rose at 6f
  palette back tang, ring sun, cat night, rim snow, eye snow at 9f
  palette cat plum, eye sun at 15f
  palette back lime, ring snow, cat night, rim snow, eye lime at 18f
  palette ring #c5ef6a, cat snow, rim night, eye night at 21f
  palette back rose, ring #ff8cc4, cat night, rim snow, eye rose at 27f
  palette back lime, ring snow, eye lime at 30f
  palette back rose, ring #ff8cc4, eye rose at 33f
  palette back sky, ring plum, cat night, rim snow, eye sky at 36f
  palette back crim, ring rose, eye crim at 42f
  bg back
  zoom 100% -> 112% ease linear
  use roofs for 21f
  # It stands on the darkest and the calmest thing there is, under the eyes that one looks at anyway.
  text "it" at 9f until 21f:
    font "Anton"
    size 320px
    color snow
    pos 27% 70%
    scale 115% -> 100% ease arrive over 3f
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
  each what, i, from in "it" 0 19f, "is" 1 22.5f, "three" 2 27f:
    use said(what, i) at from until 36f
  each what, i in "in" 0, "the" 1:
    use said(what, i) at (36f + i * 3f)

scene morning for 15f intent "a word half as wide as the night, and it can be read through the cat":
  palette back rose, ring snow, cat night, rim snow, eye rose, word snow
  palette cat snow, rim night, eye rose at 5f
  palette cat plum, eye rose at 8f
  bg back
  zoom 100% -> 104% ease linear
  text "morning":
    font "Instrument Serif"
    size 280px
    color word
    pos 36.5% 79%
    in focus 4f by letter stagger 1f
  # The word goes behind its chest, never behind a face, and comes out again when the cat is no more than a tinted pane.
  group:
    pos 78% 52%
    scale 150%
    opacity 100%
    opacity 60% -> 34% ease linear over 5f at 8f
    shadow rim 0px 10px 6px
    shadow rim 0px -10px 6px at 5f
    shadow rim 0px 10px 6px at 8f
    use sitting(look=-14, tail=0%)
  group at 11f:
    pos 34% 30%
    scale 150%
    in focus 4f
    use scream(night)
  text "morning" at 9f:
    font "Instrument Serif"
    size 280px
    color alpha(word, 88%)
    pos 36.5% 79%

scene again for 3f intent "the last picture once more, for a blink":
  palette back sky, ring plum, eye sky
  bg back
  zoom 112% -> 118% ease linear
  use bust(from=90px)

scene why for 2b intent "it cries":
  note "The word is in its mouth. Mouth and fur change places: black on lime, white on green. Then it is much too near, then far away, and the word fills the frame"
  palette back moss, ring lime, cat night, rim lime, eye lime, word snow
  palette cat snow, eye moss, rim night at 6f
  palette cat night, eye lime, rim lime at 9f
  palette back coal, ring ash, cat night, rim ash, eye ash, word fog at 15f
  bg back
  rect 1700 1300 at 2f:
    fill burst(alpha(ring, 0%), alpha(ring, 45%), rays=26, turn=0deg) -> burst(alpha(ring, 0%), alpha(ring, 45%), rays=26, turn=14deg) ease linear
  use loud("WHY", 760px) at 12f
  group:
    pos 50% 44% -> 50% 46% ease linear over 9f
    pos 50% -48% -> 50% -44% ease linear over 3f at 9f
    pos 50% 50% at 12f
    pos 50% 47% at 14f
    scale 180% -> 196% ease linear over 9f
    scale 700% -> 660% ease linear over 3f at 9f
    scale 60% at 12f
    scale 165% -> 172% ease linear over 4f at 14f
    blur 0px
    blur 9px at 9f
    blur 0px at 12f
    shadow rim 0px 9px 5px
    use scream
    group at 2f until 9f:
      pos 0px 161px
      scale 60% -> 100% ease pop over 4f
      # An edge in the colour of the mouth keeps the letters clear of the fangs.
      each tint, edge in eye 12px, cat 0px:
        text "WHY":
          font "Anton"
          size 94px
          color tint
          stroke tint edge
  text "WHY" at 9f until 12f:
    font "Anton"
    size 460px
    color cat
    scale 96% -> 100% ease linear

scene are for 2b intent "and looks at you":
  palette back pale, ring snow, cat snow, rim night, eye pale, word night
  bg back
  # Light that comes through a blind and wanders: across the stripes, for along them one would not see that they move.
  group:
    rotate -38deg
    pos 48% 47% -> 52% 54% ease linear
    each y, wide in -430px 190, 40px 120, 420px 230:
      use brush(alpha(ring, 22%), 1900, wide, 16):
        pos -1000px y
  # The word before is still there, out of focus. It makes room for the cat, so that the two can be read as one question.
  group:
    pos 50% 50% -> 31.5% 32% ease arrive over 6f -> 31% 31.5% ease linear over 12f
    scale 100% -> 57% ease arrive over 6f -> 55% ease linear over 12f
    blur 9px
    opacity 80%
    use loud("WHY", 760px, snow)
  group:
    pos 50% 60% -> 72% 60% ease arrive over 6f -> 73.5% 60% ease linear over 12f
    scale 165%
    shadow rim 0px 0px 0px -> rim 0px 70px 6px ease arrive over 6f
    use sitting(look=0, then=-16, when=3f, tail=0%)
  text "are you":
    font "Instrument Serif"
    size 430px
    color word
    pos 43% 74%
    in focus 4f by letter stagger 1f
  # The next picture reaches into this one: the first two of its cats lean in, and in the last frame they are where it has them.
  each out in 960px, 860px stagger 1f at 16f for 1f:
    use pair(out, night, sun, edge=snow):
      pos 50% 50% 1300px
      zindex 1

scene crowd for 2b intent "not one, ten":
  note "A lane of cats, five on each side. The camera rushes down it to the last two, who stand nose to nose, and what they scream comes out of their mouths, letter by letter"
  palette back sun, ring tang, cat night, rim snow, eye sun, word night, last mix(crim, tang, 40%)
  palette last crim ease linear over 5f at 1f
  palette last night ease linear over 7f at >
  bg burst(back, ring, rays=30, turn=0deg) -> burst(back, ring, rays=30, turn=9deg) ease linear
  look 50% 50% -7200px -> hold 1f -> 50% 50% 0px ease bezier(0.3, 0.5, 0.35, 1)
  use screamed(word)
  use pair(skin=last, mouth=clear)  #mouths
  use pair(skin=last, mouth=clear)
  group:
    mask mouths
    use screamed(mix(last, tang, 50%))
  each out, near, skin in 435px 2500px crim, 700px 3900px mix(night, crim, 66%), 840px 5000px mix(night, crim, 33%):
    use pair(out, skin):
      pos 50% 50% (0px - near)
  use pair(860px, night, edge=rim):
    pos 50% 50% -5900px

scene curtain for 2b intent "the last two go, and leave the question":
  palette back rose, ring #ffc4de, cat night, rim #ff9ac8, eye rose, word snow
  bg back
  # The word stands behind them, light, and once more over them, dark and cut to them: one colour on the ground and one on black.
  group:
    blur 0px -> 14px over 5f at 9f
    use loud("SCREAMING", 302px, tall=150%):
      scale 100% -> 103% ease linear
  use pair(mouth=clear, apart=1000px, when=2f)  #cover
  use pair(mouth=clear, apart=1000px, when=2f)
  group:
    mask cover
    use loud("SCREAMING", 302px, mix(night, rose, 42%), 150%):
      scale 100% -> 103% ease linear
  each n in 1, 2, 3:
    text pick(n, "", "?", "??", "???") at (6f + n * 3f) for 3f:
      font "Instrument Serif"
      size 820px
      color night
      scale (112% + n * 3%) -> (103% + n * 3%) ease arrive over 3f

scene poster for 3b intent "what does it want":
  note "Out of focus for five frames, and then a second in which nothing is cut: things drift, the nearer the faster, and the cat looks from one fish to the other"
  palette back lime, ring moss, cat snow, rim night, eye lime, ink night, tone lime
  bg back
  look 46.5% 50% -> 50% 50% ease linear
  # The question goes past the camera, on into this picture. It parts between its first two marks, where the face is. It has a
  # blur of its own, so it is drawn once for each frame, without streaks.
  text "???" for 4f:
    step 24fps
    font "Instrument Serif"
    size 820px
    color night
    anchor 33.3% 50%
    pos (50% - 156px) 50%
    scale 112% -> 900% ease fall
    blur 0px -> 30px ease fall
    fixed on
    zindex 5
  group:
    pos 0px 0px
    blur 34px -> 0px ease arrive over 5f
    ellipse 1580 1580:
      fill rings(alpha(ring, 0%), ring, gap=211px, width=40%)
      pos 91% 15% 2400px
    rect 1740 1420:
      fill dots(alpha(ring, 0%), ring, gap=63px, size=90%, fade=100%)
      pos 1% 82% 1800px
    group:
      pos 60% 19% 1200px
      scale 167%
      rotate -5deg
      use mackerel
      use print
    group:
      pos 45% 62%
      scale 150%
      shadow rim 0px -14px 6px
      use sitting(look=-18, then=20, when=13f, tail=0%)
    group:
      pos 49.5% 76% -640px
      scale -72% 72%
      rotate -4deg
      use mackerel
      use print

scene closer for 4b intent "that":
  note "One eye, a third as wide as the frame, and one fish. Six sets of colours: in the third the eye opens, in the fifth the fish is in it. What comes next stands in the last one as a shadow, where it will be and as large as it will be"
  palette back ash, ring #a09f99, cat night, rim snow, eye snow, ink night, tone fog
  palette back tang, ring #ffb02e, eye sun, tone tang at 3f
  palette back fog, ring #e9e6dc, eye tang, tone fog at 12f
  palette back coal, ring #3a393e, rim ash, eye fog, tone ash at 18f
  palette back ash, ring #a09f99, rim snow, eye snow, tone fog at 21f
  palette back tang, ring #ffb02e, cat plum, eye sun, tone sun at 27f
  bg back
  rect 2200 2200:
    fill checker(alpha(ring, 0%), ring, size=170px)
    rotate -15deg
    pos 52% 50% -> 48% 53% ease linear
  group:
    pos 2% 25% -> 4% 24% ease linear
    scale 480%
    shadow rim 0px 26px 12px
    use head
    use eyes(cat, 14, 6, 15, 46, 12f)
    use nose
    # In the middle of the pupil, which has gone 6 px from that of the eye by then.
    path minnow at 21f:
      anchor origin
      fill eye
      pos 84px 1px
      scale 0% -> 44% ease pop over 4f
  group:
    pos 64% 69% -> 57% 71% ease linear
    rotate -15deg
    use mackerel
    use print
  group at 27f:
    pos 65% 50%
    scale 104% -> 122% ease linear
    shadow snow 0px 16px 10px
    use looming

# One thing in the middle, much nearer than everything else, for as long as it is asked about.
def thing(size, pitch = 9px, x = 65%, y = 50%):
  pos x y
  scale size -> (size * 1.05) ease linear
  use print(pitch=pitch)

scene guess for 3b intent "is it this, is it that":
  note "Six things in one place, one every half beat, each a print in a colour of its own. The paper on the wall goes with the word"
  palette back ash, ring mix(ash, night, 16%), rim snow, word snow, ink night
  palette every 0.5b:
    tone sun
    tone lime
    tone sky
    tone snow
    tone rose
    tone tang
  bg back
  each what, size in minnow 1.3, droplet 0.4, curl 1.3 stagger 1b for 1b:
    use wallpaper(what, size):
      pos 50% 50% -> (50% + 27px) (50% - 18px) ease linear
  each what, size in facing 125%, bones 122%, carton 125%, saucer 130%, wool 115%, mouse 130% stagger 0.5b for 0.5b:
    use what:
      use thing(size, 7px)
  use said("fish?")
  use said("milk?", 1) at 1b
  use said("wool?", 2) at 2b

scene bowl for 4b intent "there is enough":
  note "A second of rest. The cat looks into it, and its nose knocks a piece off the heap. Then the bowl turns up, until one looks into it from above"
  expect text readable
  palette back sky, ring #6cc4ff, cat snow, rim night, eye sky, word night, ink #0a1f6b, tone #6cc4ff
  bg back
  look 50% 50% 0px -> 52% 51% 120px ease linear over 30f -> 50% 50% 0px ease pro over 6f
  # The first of its rings goes round the place where the last thing was.
  ellipse 1700 1700:
    fill rings(alpha(ring, 0%), ring, gap=178px, width=40%, phase=0) -> rings(alpha(ring, 0%), ring, gap=178px, width=40%, phase=1) ease linear
    pos 75.5% 50% 1400px
  group:
    pos 47.5% 40%
    scale 112%
    shadow rim 0px 12px 6px
    use leaning(when=3f)
  use bowl(25deg, 90deg, 30f):
    pos 69.5% 63% -100px -> 62% 54% 0px ease pro over 6f at 30f
    scale 76% -> 82% ease pro over 6f at 30f
    use print(pitch=5px)
  # One piece lies loose on the heap, before its nose. When the head comes up the piece is thrown, hits the rim and is gone. It
  # is drawn once for each frame, so there is no blur in it.
  group until 30f:
    pos 69.5% 63% -110px
    scale 76%
    step 24fps
    group:
      pos -62px 0px -> 380px 0px ease linear over 11f -> 560px 0px ease linear over 4f at 15f
      group:
        pos 0px -240px -> 0px -400px ease toss over 5f -> 0px -34px ease fall over 6f -> 0px -130px ease toss over 4f at 15f
        rotate 10deg -> 420deg ease linear over 15f at 15f
        scale 125%
        use kibble(1, 1)
        use print(8px, 5px)
        gradientmap ink, snow
  group until 33f:
    pos 47.5% 40% -110px
    scale 112%
    shadow rim 0px 5px 3px
    use feeling(when=3f)
  text "the bowl\nis full.":
    font "Instrument Serif"
    size 144px
    leading 90%
    color word
    pos 21.5% 81.5%
    fixed on
    in focus 4f by word stagger 2f at 1f

scene middle for 3b intent "but not everywhere":
  note "The same bowl in the same place, between the two of them, and four times nearer. They stay before it, black and white, and their eyes grow with the hole"
  palette back ash, ring fog, rim snow, eye ash, ink night, tone sun
  palette tone rose at 9f
  palette tone lime at 15f
  palette tone sky at 21f
  bg dots(ash, mix(ash, night, 30%), gap=18px, size=70%)
  each size, pitch, from, long in 82% 5px 0f 9f, 130% 5px 9f 6f, 210% 4px 15f 6f, 340% 2.6px 21f 6f:
    use bowl at from for long:
      use thing(size, pitch, 62%, 54%)
  group:
    pos 105% 48%
    scale -230% 230%
    shadow night 0px 10px 6px
    use sitting(snow, look=14, then=20, when=9f, wide=36, tail=0%, iris=night, reach=80)
  # The words need the chest of the black one.
  group:
    pos 18% 48%
    scale 230%
    shadow snow 0px 10px 6px
    use sitting(night, look=14, then=20, when=9f, wide=36, tail=0%, iris=tone, reach=80)
  use said("except", size=112px, y=176px) for 6f
  use said("except the", size=112px, y=176px) at 6f
  use said("middle.", size=176px, y=340px) at 12f

scene starving for 3b intent "its own view of it":
  expect text readable
  palette back crim, ring rose, cat night, rim snow, eye snow, word snow, ink #3a0410, tone crim
  bg back
  roll -4deg -> 0deg ease linear
  # The fish at the bottom of the bowl is the one it dreams of: it grows out of that one, and the hole becomes its rings.
  ellipse 1100 1100:
    fill rings(alpha(ring, 0%), ring, gap=150px, width=40%, phase=0) -> rings(alpha(ring, 0%), ring, gap=150px, width=40%, phase=0.6) ease linear
    pos 62% 54% -> hold 1f -> 86% 20% ease arrive over 7f
  use brush(snow, 1540, 290, 34):
    pos -60px 652px
  group:
    pos 580px 330px -> 552px 231px ease arrive over 6f -> 572px 270px ease pro over 6f -> 552px 231px ease arrive over 8f at 1f
    rotate -21deg
    shadow snow 0px 9px 5px
    use paw(night, crim)
  group:
    pos 806px 770px
    scale 98%
    shadow rim 0px 9px 5px
    use starved(when=9f)
  group:
    pos 62% 54% -> hold 1f -> 89% 21% ease arrive over 7f -> 91.5% 20% ease linear over 19f
    scale 36% -> hold 1f -> 92% ease arrive over 7f
    rotate -10deg -> hold 1f -> -4deg ease arrive over 7f
    use mackerel
    use print
  text "starving.":
    font "Instrument Serif"
    size 215px
    color word
    pos 61% 83.5%
    in focus 4f by letter stagger 1f

# An arm of the fan, black or shaded in turns: number `k` of 0 to 10, and number 4 is the first. The others open out of the one
# before them to their `side`, too far at first, and none of them ever quite stops.
def arm(k, side):
  rotate ((k - side - 5) * 21deg) -> ((k - 5) * 21deg + side * 5deg) ease arriveSoft over 4f -> ((k - 5) * 21deg) ease soft over 4f -> ((k - 5) * 22deg) ease linear
  sway rotate 2deg every 2b
  group:
    pos 0px -470px
    shadow snow 0px 9px 5px
    use paw(if(mod(k, 2) == 0, night, dots(shade, grain, gap=11px, size=86%)), tone, 470, night, 0 - side)

scene paws for 5b intent "and it is not the only one":
  note "Eleven of them, black and shaded in turns, one every three frames. The last set of colours is a print"
  # What is shaded is `grain` on `shade`. As long as the two are the same it is one even tone, and when they part it is a print.
  palette tone lime, ink mix(lime, moss, 26%), shade mix(night, lime, 45%), grain mix(night, lime, 45%)
  palette tone rose, ink mix(rose, crim, 60%), shade mix(night, rose, 45%), grain mix(night, rose, 45%) at 15f
  palette tone sun, ink tang, shade sun, grain night at 24f
  palette back sky, ring snow, cat night, rim snow, eye snow at 39f
  bg tone
  rect 1440 1080:
    fill dots(alpha(ink, 0%), ink, gap=34px, size=50%, angle=45deg, fade=100%) -> dots(alpha(ink, 0%), ink, gap=34px, size=112%, angle=45deg, fade=100%) ease linear
    zindex -20
  # The arm that reached is the first of them, in the same place. The others come to both sides of it, each from behind the last.
  each k, side in 4 0, 5 1, 3 -1, 6 1, 2 -1, 7 1, 1 -1, 8 1, 0 -1, 9 1, 10 1 at if($i > 0, $i * 3f - 2f, 0f):
    pos 50% 62%
    zindex (0 - $i)
    use arm(k, side)
  # Each pair of them that it puts up makes it duck.
  group:
    pos 50% 76% -> 50% 75% ease linear
    scale 112% -> 116% ease linear
    shadow night 0px 14px 8px
    group:
      pos 0px 0px -> 0px 20px ease arrive over 2f -> 0px 0px ease soft over 4f every 6f times 5 at 1f
      use sitting(snow, pupil=14, wide=44, when=24f, iris=night, tail=0%)
  group at 39f:
    mask strips
    scale 98.4% -> 100% ease linear
    rect 1700 1300:
      fill back
    use roofs(from=-20px, wag=0deg, swing=-6deg)
  rect 2000 2000 at 39f:  #strips
    rotate -20deg
    fill stripes(alpha(white, 0%), white, gap=200px, width=0%, angle=90deg) -> stripes(alpha(white, 0%), white, gap=200px, width=100%, angle=90deg) ease linear over 6f
