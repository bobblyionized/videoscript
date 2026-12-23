# "What if it all went quiet?" Editorial type in space: small type on much empty
# paper, red for noise, and a ball of ink that silences twelve noisy things.
project "hush" 1440x1080 @24
palette ink #141414, paper #f1efeb, signal #f0391d, sun #ffc21a, ice #35c4ff
palette night #100d14
tempo 120
lens 30
seed 11
grain 4%
expect fonts <= 1
expect contrast >= 3
expect margin >= 2%
expect still <= 0.5s
include "objects.vs"
include "figures.vs"

def small:
  weight 600
  size 44px
  tracking -0.6px

def huge:
  weight 800
  size 380px
  tracking -15px

# A signature: drawn, and eaten from where it began.
def sign(width, there, gone):
  path "M 0 120 C 60 -40 130 -30 120 60 C 112 140 60 150 78 70 C 100 -20 210 -10 200 70 C 194 120 250 130 280 60 C 300 10 340 20 330 70 C 322 120 380 110 430 40":
    fill none
    stroke ink width
    cap round
    taper 10% 35%
    trim 0% 0% -> 0% 100% ease soft over there -> 100% 100% ease soft over gone

# Greys as heat. It rises: the hot colours start at the white end and come down.
def heat(rise, drain):
  gradientmap #0b0614, #34106b 60%, #8e1569 80%, #d8232c 90%, #ff6a13 95%, #ffc23a 98%, #fff6d8 -> #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 70%, #ffc23a 86%, #fff6d8 ease soft over 14f at rise
  gradientmap #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 70%, #ffc23a 86%, #fff6d8 -> #0b0614, #34106b 60%, #8e1569 80%, #d8232c 90%, #ff6a13 95%, #ffc23a 98%, #fff6d8 ease linear over 3f -> ink, ink 60%, ink 80%, ink 90%, ink 95%, ink 98%, ink ease linear over 5f at drain

# 1. Three frames like three slaps. The first has the blot in it that the last frame leaves.
scene slap for 3f intent "a loud start: three pictures in three frames":
  bg paper
  bg signal at 1f
  bg sun at 2f
  group for 1f:
    path "M -350 -130 L -292 140 L -230 -70 L -174 150 L -102 -160 M -70 -120 L -78 160 M 30 -150 L 26 170 M -90 30 L 50 0 M 60 170 L 130 -140 L 190 180 M 76 60 L 186 36 M 190 -120 L 350 -142 M 270 -130 L 262 182":
      fill none
      stroke ink 20px
      cap round
      join round
      taper 6% 18%
      wobble 7px 60px
    ellipse 52 46:
      fill ink
      wobble 6px 40px
  text "what" at 1f for 1f:
    use huge
    size 520px
    color ink
    anchor 50% 0%
    pos 50% -300px
    scale 100% 330%
  group at 2f for 1f:
    text "what":
      use huge
      size 400px
      color ink
    each y in -380px, 380px:
      line -900 0 900 0:
        stroke ink 4px
        dash 26px 18px
        pos 0px y

# 2. The camera runs from word to word; then the whole sentence, small.
scene hook for 45f intent "close and fast, then small and still: the question":
  bg paper(paper, amount=60%)
  note "word to word: a box round 'if', a block that leaves as a cursor" at 7f
  note "the question, a word every five frames, while a signature is drawn and eaten" at 26f
  look w1 -> w2 ease pro over 5f -> hold 1f -> w3 ease pro over 3f at 1f
  look 50% 50% at 11f
  zoom 100%
  zoom 92% -> 100% ease linear over 34f at 11f
  group for 11f:  #big
    pixelate 46px at 10f
    row gap 96px align baseline:
      pos 1050px 540px
      text "what":  #w1
        use huge
        color ink
      text "if":  #w2
        use huge
        color #c9c5be -> ink over 3f at 3f
        opacity 0% -> 100% over 2f at 2f
      text "it all" at 5f:  #w3
        use huge
        color ink
        in uncover ink 5f
    each y in -152px, 152px:
      line -6000 0 6000 0:
        stroke signal 2px
        dash 16px 12px
        pos w2 0px y
    rect around w2 34px 26px at 4f:
      fill none
      stroke ink 7px
      wobble 9px 110px
      in draw 3f
  # Before it is a sentence it is noise.
  repeat 4 stagger 1f at 11f for 1f:
    row gap 12px:
      repeat 9:
        rect rand(12, 74) pick(floor(rand(0, 3)), 30, 30, 5):
          fill ink
    line 0 -34 0 34:
      stroke signal 5px
      dash 8px 6px
      pos (50% + 330px - $i * 60px) 50%
  text "what if it all went quiet?" at 15f:  #line
    use small
    color ink
    pos 50% 50%
    each word stagger 5f:
      opacity 0% -> 100% over 3f
      pos 0px 10px -> 0px 0px ease arrive over 4f
  group at 15f for 8f:
    rect around line 30px 20px:
      fill none
      stroke ice 3px
    each x in -306px, 306px:
      path "M -9 -30 L 9 -30 M 0 -30 L 0 30 M -9 30 L 9 30":
        fill none
        stroke ice 5px
        pos line x 0px
  # Four gestures of the pen, each gone as fast as it came; the first twice, once close to the lens.
  use sign(7px, 4f, 4f) at 16f for 9f:
    pos 55% 60%
  use sign(9px, 5f, 5f) at 15f for 11f:
    pos -4% 74% -> 88% 62% ease linear over 11f
    scale 420%
    rotate -12deg
    blur 13px
  each when, x, y, a, shape in 23f 24% 31% -6deg "M 0 60 C 60 -40 140 -60 150 10 C 158 70 90 80 100 20 C 112 -50 220 -70 260 -10 C 290 40 350 30 400 -30", 29f 75% 30% 6deg "M 0 0 L 84 -120 L 74 46 L 190 -112 L 172 60 L 300 -96 L 290 20", 35f 37% 71% -14deg "M 0 0 C 30 -60 120 -50 120 20 C 120 100 -20 120 -50 30 C -80 -80 60 -160 170 -100 C 260 -50 250 60 200 120":
    path shape at when for 9f:
      fill none
      stroke ink 8px
      cap round
      join round
      taper 8% 40%
      pos x y
      rotate a
      trim 0% 0% -> 0% 100% ease soft over 4f -> 100% 100% ease soft over 4f

# 3. Light to dark without a cut: the dark closes in, grain by grain, on one word.
scene dusk for 48f intent "everything that makes a noise flies out, and the light goes":
  bg paper(paper, amount=60%)
  bg paper(paper, amount=60%) -> paper(signal, amount=60%) ease soft over 7f at 34f
  note "one frame of red, then a star and six noisy things burst out of the sentence" at 6f
  note "the light shrinks to a pool, and one word is left white: it" at 40f
  group at 1f:
    pos -36% 50% -> 9% 50% ease arrive over 12f -> 10.5% 50% ease linear over 35f
    rotate -70deg -> 14deg ease arrive over 14f -> 24deg ease linear over 33f
    star 4 660 104:
      fill ice
    star 4 660 104:
      fill radial(alpha(#1767d8, 0%), alpha(#1767d8, 0%) 16%, #1767d8 70%)
      grit 100% 3px
  group at 1f:
    scale 100% -> 114% ease linear
    each thing, x, y, s, a, soft in siren 19% -25% 50% 8deg 0px, radio -9% -34% 78% -10deg 0px, trumpet 4% 33% 92% -12deg 0px, clock 28% 22% 78% 16deg 0px, megaphone 38% -31% 160% -16deg 7px, bell 43% 45% 190% -20deg 10px:
      pos 0px 0px -> x y ease arrive over 12f
      rotate (a * 5) -> a ease arrive over 14f -> (a * 2) ease linear over 33f
      scale (s * 0.4) -> s ease arrive over 12f
      blur soft
      use thing
  repeat 16 at 1f:
    poly 3 rand(10, 34):
      fill pick($i, ink, signal, sun)
      pos 50% 50% -> rand(4%, 96%) rand(6%, 94%) ease arrive over 10f
      rotate rand(-400deg, 400deg) -> rand(-60deg, 60deg) ease arrive over 14f
      opacity 100% -> 0% over 8f at 8f
  # The light: a hole in the dark, whose edge is grain. In the last four frames it closes behind the word.
  rect 2600 2600 at 1f:
    fill radial(alpha(night, 0%), alpha(night, 0%) 58%, night, r=54%) -> radial(alpha(night, 0%), alpha(night, 0%) 58%, night, r=21%) ease soft over 33f -> radial(alpha(night, 0%), alpha(night, 0%) 58%, night, r=14%) ease linear over 10f -> radial(alpha(night, 0%), alpha(night, 0%) 58%, night, r=0%) ease linear over 4f
    pos 50% 50% -> line2.3 ease soft over 33f
    grit 100% 3px
  text "what if it all went quiet?":  #line2
    use small
    color ink
    each word:
      color if($i == 2, white, ink) at 40f
      pos 0px 0px -> pick($i, -18px, -18px, 0px, 18px, 18px, 18px) 0px ease arrive over 5f at 38f
      opacity 100% -> if($i == 2, 100%, 0%) over 3f at 42f
  ellipse 66 80 at 37f:
    fill none
    stroke white 4px
    taper 0% 20%
    wobble 7px 70px every 2f
    pos line2.3
    in draw 4f
    out draw 4f
  group for 1f:
    rect 1500 1140:
      fill signal
    text "quiet?":
      use huge
      size 520px
      color ink
      scale 100% 240%
    star 4 420 60:
      fill sun
      pos 36% -20%
      rotate 14deg
    path "M 0 0 L 90 -160 L 130 10 L 250 -120 L 260 60 L 400 -40 L 370 120 L 520 90":
      fill none
      stroke white 16px
      pos -20% -30%

# 4. The word stays where it was, and gets an answer.
# A line of light that goes once around: from the left behind the head, and before it back. It is drawn twice, and of each
# copy a half is seen: `side` is where that half lies, above the axis (behind) or below it (before).
def orbit(wide, high, angle, lap, side):
  group:
    rotate angle
    rect 1300 500:  #half
      pos 0px side
    path "M -500 0 C -500 -66 -276 -120 0 -120 C 276 -120 500 -66 500 0 C 500 66 276 120 0 120 C -276 120 -500 66 -500 0":
      mask half
      fill none
      stroke paper 4px
      taper 55% 0%
      scale (wide * 100%) (high * 100%)
      pos 0px 0px
      trim 0% 0% -> 0% 45% ease linear over (lap * 0.45) -> 55% 100% ease linear over (lap * 0.55) -> 100% 100% ease linear over (lap * 0.45)

scene figure for 60f intent "someone who listens: heat in the dark, a shadow in the light":
  bg night
  bg night -> paper ease linear over 8f at 40f
  note "'it' has not moved. A block uncovers the answer; the heat rises in a head" at 20f
  note "the paper comes back, and what was hot is a shadow" at 54f
  group:  #behind
    pos 17% 45%
    each wide, high, angle, when in 1 1 -14deg 5f, 0.62 1.2 24deg 14f, 1 1 -14deg 23f:
      use orbit(wide, high, angle, 16f, -250px) at when
  group:  #her
    pos 16.4% 60%
    scale 100% -> 112% ease linear
    rotate -2deg -> 1.5deg ease soft
    use head
    use heat(2f, 40f)
    blur 60px -> 0px ease arrive over 12f
    opacity 0% -> 100% over 5f
  group:  #before
    pos 17% 45%
    each wide, high, angle, when in 1 1 -14deg 5f, 0.62 1.2 24deg 14f, 1 1 -14deg 23f:
      use orbit(wide, high, angle, 16f, 250px) at when
  text "it" until 33f:  #it
    use small
    color white
    anchor 0% 50%
    pos 632px 540px
    out fade 3f
  text "won't." at 1f until 33f:
    use small
    color white
    anchor 0% 50%
    pos 666px 540px
    in uncover white 7f
    out fade 3f
  text "but you can." at 34f:
    use small
    color white
    color ink at 10f
    anchor 0% 50%
    pos 632px 540px
    each word:
      opacity 0% -> 100% over 2f at pick($i, 0f, 3f, 13f)
      pos 0px 14px -> 0px 0px ease arrive over 5f at pick($i, 0f, 3f, 13f)

# 5. Twelve things around a ring, and a ball of ink that silences them one by one.

# What the ball hits lights up, jumps, and is ink from then on.
def mute(when):
  tint signal 0% -> signal 95% over 1f -> signal 95% over 2f -> ink 100% ease soft over 4f at when
  scale 100% -> 78% over 1f -> 118% ease arrive over 2f -> 100% ease soft over 5f at when
  glow 0px 100% signal -> 80px 100% signal over 1f -> 0px 100% signal over 5f at when

# Air: the farther back in the ring, the nearer to the paper. `i` is the number of a thing.
def haze(i):
  tint paper 0% -> paper ((1 - sin(-51deg + i * 30deg)) * 30%) ease pro over 12f at 36f
  tint paper ((1 - sin(-4deg + i * 30deg)) * 30%) at 66f
  tint paper ((1 - sin(34deg + i * 30deg)) * 30%) at 96f
  tint paper ((1 - sin(53deg + i * 30deg)) * 30%) -> paper 0% over 8f at 128f

# Rays of all lengths, longer on the side that the ball goes to.
def spark(goal, away, rays):
  group for 7f:
    pos goal
    rotate rand(0deg, 90deg)
    repeat rays:
      group:
        rotate ($i * 360deg / rays + rand(-9deg, 9deg))
        line 74 0 (74 + rand(70, 170) * (1 + 0.45 * cos($i * 360deg / rays - away))) 0:
          stroke signal rand(5, 9)
          cap round
          trim 0% 0% -> 0% 100% ease arrive over 3f -> 100% 100% ease soft over 4f

# From its place in the ring, which is at that angle by then, to a place in the frame, and on.
def leave(x, y, size, turned, angle, when):
  pos 0px 0px -> (x - 410px * cos(angle)) (y - 410px * sin(angle)) ease arrive over 14f -> (x * 1.05 - 410px * cos(angle)) (y * 1.05 - 410px * sin(angle)) ease linear over 22f at when
  scale 100% -> size ease arrive over 14f at when
  rotate 0deg -> turned ease arrive over 14f -> (turned * 1.5) ease linear over 22f at when

# Black and sharp on every frame, and flat for the one in which it lands. `lands` is one of the three below: when that is.
def ball(lands):
  use lands
  ellipse 64 64:
    fill radial(#5a5a5a, ink 60%, x=36%, y=30%, r=80%)
    motionblur off

# Where it has just been: one even shape that comes to a point.
def tail(goal, lands):
  opacity 50%
  blur 6px
  zindex 1
  ellipse 60 60:
    use lands
    fill ink
    motionblur off
    pos goal
    echo 30 every 0.1f fade 100% taper 80%

def beats:
  scale 100% -> 134% 68% over 0.5f -> hold 0.5f -> 100% ease arrive over 1f every 6f times 5 at 7.5f

def once:
  scale 100% -> 134% 68% over 0.5f -> hold 0.5f -> 100% ease arrive over 1f at 5.5f

def hunt:
  scale 128% -> 172% 88% over 0.5f -> hold 0.5f -> 128% ease arrive over 1f every 5f times 5 at 4.5f

# A word in the dark beside a thing: one frame of a tear, dashes that shoot out of the thing, the word out of a block.
def insert(word, turned, shift = 0px):
  rect 1600 1240:
    fill noise(#19141b, night, size=620px)
  group for 2f:
    rotate turned
    star 4 1080 220 for 1f:
      fill noise(#b3200f, #2a0706, size=70px)
      pos 200px -60px
    path "M 0 0 L 110 -190 L 150 20 L 300 -150 L 300 90 L 470 -60 L 430 160 L 620 110":
      fill none
      stroke white 13px
      pos -230px 200px
      pos -400px 330px at 1f
  burst 16 240 1000 for 5f:
    stroke signal 9px
    dash 64px 38px
    pos -230px 10px
    rotate turned
    trim 0% 0% -> 0% 100% over 2f -> 100% 100% over 3f
  text word at 1f:
    use small
    color white
    anchor 0% 50%
    pos (150px + shift) 0px
    in uncover white 6f

def printed:
  halftone 6px 30deg
  gradientmap #17151a, #ddd7cc

# The string of the can, from its bottom to beyond the left edge.
def cord:
  path "M 0 0 C 0 90 -60 120 -160 120 C -280 120 -300 40 -420 60 C -560 84 -620 160 -900 140":
    fill none
    stroke signal 14px
    pos -480px 220px

scene wheel for 180f intent "one ring from the first frame to the last; between its turns, three words":
  bg paper(paper, amount=60%)
  note "out of the clock, that is still hot, into the ring" at 3f
  note "a tilted ring of noise; the ball lands on the beat, and what it hits is black" at 22f
  note "softer. The red arcs get fewer" at 59f
  note "the ring edge on, near things large; the ball comes in from the right" at 71f
  note "slower. The pendulum snaps, then waits" at 85f
  note "closer. Three sizes, no move between them" at 121f
  note "the ring turns its face to us" at 140f
  note "it falls apart, and the ball finds the last five" at 166f
  look thing.7 -> hold 2f -> 50% 50% ease arrive over 7f
  zoom 640% -> 480% ease linear over 2f -> 100% ease arrive over 7f
  dof 0px -> 7px over 12f at 36f
  dof 7px focus thing.4 at 66f
  dof 7px focus thing.3 at 96f
  dof 0px at 126f
  each goal, when, blob, s, a in thing.10 149f splash 150% 90deg, thing.8 154f blot 125% 0deg, thing.1 159f splash 165% 180deg, thing.11 164f blot 140% 270deg, thing.6 169f splash 185% 270deg:
    use blob(9) at when:
      pos goal
      rotate a
      scale 0% -> s ease arrive over 3f -> (s * 1.04) ease linear over 24f
  ring 480px face camera:  #ring
    pos 50% 42% -> hold 36f -> 50% 47% ease pro over 12f
    pos 50% 47% -> 50% 50% ease arrive over 14f at 128f
    tilt 46deg 0deg -> hold 36f -> 83deg 0deg ease pro over 12f
    tilt 83deg 0deg -> 0deg 0deg ease arrive over 14f at 128f
    radius 480px -> hold 36f -> 640px ease pro over 12f
    radius 640px -> 410px ease arrive over 14f at 128f
    turn 0deg -> 39deg ease linear over 48f
    turn 81deg -> 91deg ease linear over 12f at 66f
    turn 119deg -> 129deg ease linear over 12f at 96f
    turn 143deg -> 160deg ease bezier(0.1, 0.5, 0.5, 0.79) over 18f at 126f
    each thing, hit, x, y, s, a in radio 158f 110px 270px 165% -8deg, rooster 18f -120px 420px 95% -14deg, bell 102f -370px 380px 85% 20deg, phone 72f -610px 230px 90% -12deg, drum 30f -640px -70px 80% 16deg, megaphone 168f -390px -170px 180% -14deg, clock 12f -260px -440px 85% 12deg, kettle 153f 20px -270px 125% -8deg, trumpet 24f 330px -450px 95% 10deg, tv 148f 440px -190px 150% 8deg, siren 163f 560px 160px 135% 14deg, speaker 36f 420px 430px 85% -10deg:  #thing
      use leave(x, y, s, a, 70deg + $i * 30deg, 144f)
      use haze($i)
      use thing(5.5):
        use mute(hit)
  each goal, when, away, rays in thing.7 12f 60deg 11, thing.2 18f 160deg 9, thing.9 24f 30deg 12, thing.5 30f -120deg 10, thing.12 36f -40deg 8, thing.4 72f 190deg 13, thing.3 102f -10deg 11, thing.10 148f 200deg 10, thing.8 153f 80deg 12, thing.1 158f -20deg 9, thing.11 163f 190deg 13, thing.6 168f 30deg 11:
    use spark(goal, away, rays) at when
  # It is on a thing for one frame and five in the air: from beat to beat, then out to the right.
  use tail(dot1, beats) at 4f for 44f
  group at 4f for 44f:
    zindex 1
    pos thing.7 120px -900px -> thing.7 0px -104px ease depart over 7.5f -> hold 1f -> thing.2 0px -107px ease linear over 5f -> hold 1f -> thing.9 0px -74px ease linear over 5f -> hold 1f -> thing.5 0px -62px ease linear over 5f -> hold 1f -> thing.12 0px -110px ease linear over 5f -> hold 1f -> thing.12 1000px -640px ease linear over 9f
    group:
      pos 0px 0px -> 0px -190px ease toss over 2.5f -> 0px 0px ease fall over 2.5f -> hold 1f every 6f times 4 at 8.5f
      use ball(beats)  #dot1
  # In from the right, and out to the left; and back the same way after the next word.
  each goal, high, side, when in thing.4 -88px 1 66f, thing.3 -104px -1 96f:
    use tail(dot2, once) at when for 12f
    group at when for 12f:
      zindex 1
      pos goal (side * 640px) high -> goal 0px high ease linear over 5.5f -> hold 1f -> goal (side * -640px) high ease linear over 5.5f
      group:
        pos 0px -170px -> 0px 0px ease fall over 5.5f -> hold 1f -> 0px -190px ease toss over 5.5f
        use ball(once)  #dot2
  # The last five. Then it jumps into the lens, and that is the night.
  use tail(dot3, hunt) at 143f for 37f
  group at 143f for 37f:
    zindex 1
    pos thing.10 700px -420px -> thing.10 0px -92px ease linear over 4.5f -> hold 1f -> thing.8 0px -122px ease linear over 4f -> hold 1f -> thing.1 0px -102px ease linear over 4f -> hold 1f -> thing.11 0px -70px ease linear over 4f -> hold 1f -> thing.6 0px -92px ease linear over 4f -> hold 1f -> 50% 50% -1176px ease linear over 10.5f
    group:
      pos 0px 0px -> 0px -90px ease toss over 2f -> 0px 0px ease fall over 2f -> hold 1f every 5f times 4 at 5.5f
      group:  #dot3
        use hunt
        ellipse 64 64:
          fill radial(#5a5a5a, ink 60%, x=36%, y=30%, r=80%) -> radial(night, night 60%, x=36%, y=30%, r=80%) over 7f at 27f
          motionblur off
  # For two frames the clock is as hot as the head was.
  group for 2f:
    zindex 5
    pos thing.7
    rect 900 700:
      fill night
    group:
      gradientmap #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 70%, #ffc23a 86%, #fff6d8
      use clock(5.5)

  group at 48f for 18f:  #softer
    fixed on
    use insert("softer.", 12deg)
    group at 1f:
      pos -230px 10px
      rotate -16deg -> -14.5deg ease linear over 5f
      rotate 13deg -> 11deg ease linear over 6f at 5f
      rotate -5deg -> -3.5deg ease linear over 6f at 11f
      blur 30px -> 0px ease arrive over 4f
      each r, gone in 330 11f, 262 17f, 194 17f:
        each side in 0deg, 180deg:
          ellipse (r * 2) (r * 2) for gone:
            fill none
            stroke signal 30px
            rotate side
            trim 18% 32%
      group:
        use printed
        use brass
  group at 78f for 18f:  #slower
    fixed on
    use insert("slower.", 104deg)
    group at 1f:
      pos -230px 10px
      scale 100% -> 103% ease linear
      blur 30px -> 0px ease arrive over 4f
      group:
        use printed
        use metronome
      group:
        pos 0px 120px
        rotate -30deg -> -28deg ease linear over 4f
        rotate 30deg -> 27deg ease linear over 7f at 4f
        rotate -30deg -> -27deg ease linear over 6f at 11f
        rect 16 380:
          fill signal
          pos 0px -190px
        poly 4 58:
          fill signal
          pos 0px -270px
  group at 108f for 18f:  #closer
    fixed on
    use insert("closer.", 196deg, shift=60px)
    each when, last, s, soft in 1f 5f 74% 30px, 5f 11f 108% 0px, 11f 18f 150% 0px:
      group at when until last:
        pos -230px 10px
        scale s -> (s * 1.03) ease linear
        blur soft -> 0px ease arrive over 4f
        use cord
        group:
          rotate 24deg
          use printed
          use can
  # The string is what is left of it on the paper, and is pulled out after the can.
  group at 126f for 6f:
    fixed on
    pos (50% - 230px) (50% + 10px)
    scale 154%
    path "M 0 0 C 0 90 -60 120 -160 120 C -280 120 -300 40 -420 60 C -560 84 -620 160 -900 140":
      fill none
      stroke signal 14px
      pos -480px 220px
      trim 0% 100% -> 100% 100% ease soft over 6f

# 6. One finger, and the noise runs into it.
scene hand for 48f intent "the one who asks for silence":
  bg night
  bg night -> paper ease linear over 8f at 35f
  note "until you, a hand, hear yourself: the noise shrinks into a fingertip" at 28f
  each when, w in 0f 34px, 5f 28px, 10f 22px, 15f 16px, 20f 11px, 25f 7px:
    ellipse 1700 1700 at when for 13f:
      fill none
      stroke signal w
      pos tip
      scale 100% -> 0% ease bezier(0.3, 0, 0.9, 0.55)
    # None of them behind the finger.
    group at (when + 12f) for 5f:
      pos tip
      each a in -168deg, -141deg, -114deg, -90deg, -62deg, -37deg, -11deg:
        group:
          rotate a
          line 44 0 (44 + rand(60, 92)) 0:
            stroke sun (w / 3 + 2px)
            cap round
            trim 0% 0% -> 0% 100% ease arrive over 2f -> 100% 100% ease soft over 3f
  group:
    pos 50% 98% -> 50% 66% ease arrive over 14f
    scale 82% -> 90% ease linear
    group:
      use hand
      use heat(2f, 35f)
      blur 60px -> 0px ease arrive over 12f
    ellipse 2 2:  #tip
      fill none
      pos -86px -405px
  text "until you" at 8f:
    use small
    color white
    color ink at 31f
    anchor 100% 50%
    pos 36% 50%
    in rise 6f by word stagger 4f
  text "hear yourself." at 16f:
    use small
    color white
    color ink at 23f
    anchor 0% 50%
    pos 64% 50%
    in rise 6f by word stagger 4f
  # And out of it comes the first colour.
  ellipse 400 400 at 45f:
    fill radial(signal, signal 45%, alpha(signal, 0%))
    grit 60%
    pos tip
    scale 10% -> 130% ease linear over 1.5f -> 1200% ease linear over 1.5f

# 7. Letters take the places of the things, which get smaller. The light of the next one grows behind each.
def spell(n):
  each c, x in "H" -36%, "U" -12%, "S" 12%, "H" 36%:
    text c:
      weight 700
      size 130px
      color ink
      pos x 0%
      opacity if($i < n, 100%, 0%)
      scale if($i == n - 1, 0%, 100%) -> 100% ease arrive over 4f

def turn(thing, cell, x, light):
  group:
    pos x 0%
    ellipse 400 400 at 3f:
      fill radial(light, light 45%, alpha(light, 0%))
      grit 60%
      scale 0% -> 900% ease depart over 4f
    group:
      in flip 4f
      scale 100% -> 104% ease linear
      use thing(cell)

scene h for 7f intent "noise, noise, noise, silence":
  bg signal
  use turn(tv, 11, -12%, sun)
  use spell(1)
scene u for 7f:
  bg sun
  use turn(phone, 10, 12%, ice)
  use spell(2)
scene s for 7f:
  bg ice
  use turn(clock, 8, 36%, paper)
  use spell(3)

# It lands at 7, 21, 31, 38 and 43 frames, every time less hard.
def rests:
  scale 100% -> 150% 58% over 0.5f -> hold 0.5f -> 100% ease arrive over 1.5f at 6.5f
  scale 100% -> 126% 80% over 0.5f -> hold 0.5f -> 100% ease arrive over 1.5f at 20.5f
  scale 100% -> 116% 87% over 0.5f -> hold 0.5f -> 100% ease arrive over 1.5f at 30.5f
  scale 100% -> 109% 92% over 0.5f -> hold 0.5f -> 100% ease arrive over 1.5f at 37.5f

# 8. The word stands. The ball falls into the middle of it, and what was a word is far apart and quiet.
scene hush for 75f intent "quiet: almost nothing on much paper, until it begins again":
  bg paper(paper, amount=60%)
  note "the word is there, for as long as the ball falls" at 8f
  note "it is flung apart from where the ball lands" at 19f
  note "quiet. The ball has come to rest" at 58f
  group:
    scale 100% -> 103% ease linear over 15f
    scale 103% -> 0% ease depart over 9f at 65f
    each c, x0, x, y, a in "H" -36% -31% -24% -20deg, "U" -12% -19% 29% 14deg, "S" 12% 17% -30% 8deg, "H" 36% 34% 17% -12deg:
      group:
        pos x0 0% -> x y ease arrive over 14f -> (x * 1.12) (y * 1.12) ease linear over 46f at 15f
        rotate 0deg -> (a * 9) ease arrive over 16f -> (a * 13) ease linear over 44f at 15f
        scale 100% -> 50% ease arrive over 14f at 15f
        text c:
          weight 700
          size 130px
          color ink
          scale if($i == 3, 0%, 100%) -> 100% ease arrive over 4f
    each x, y, r in -40% 34% 9, 4% -40% 6, 27% -8% 9, -43% 4% 5, 12% 39% 7, -14% -12% 5, 42% -36% 7, -8% 14% 4:
      ellipse (r * 2) (r * 2) at 15f:
        fill ink
        pos 0px 0px -> x y ease arrive over 16f -> (x * 1.08) (y * 1.08) ease linear over 44f
    each x, y, w, h, a, when in -33% -26% 250 180 -20deg 30f, -20.5% 31% 190 250 14deg 35f, 18.3% -32% 260 190 8deg 40f, 36.6% 18.4% 210 230 -12deg 45f:
      ellipse w h at when:
        fill none
        stroke signal 5px
        dash 22px 13px
        wobble 14px 130px every 2f
        pos x y
        rotate a
        in draw 5f
  # The shadow is small and dark when the ball is down, wide and pale when it is up.
  ellipse 84 16 at 8f until 73f:
    fill ink
    blur 5px
    pos 50% (50% + 48px)
    opacity 0% -> 42% ease depart over 7f -> 10% ease toss over 7f -> 42% ease fall over 7f -> 18% ease toss over 5f -> 42% ease fall over 5f -> 28% ease toss over 3.5f -> 42% ease fall over 3.5f -> 36% ease toss over 2.5f -> 42% ease fall over 2.5f
    scale 260% -> 80% ease depart over 7f -> 200% ease toss over 7f -> 80% ease fall over 7f -> 150% ease toss over 5f -> 80% ease fall over 5f -> 115% ease toss over 3.5f -> 80% ease fall over 3.5f -> 95% ease toss over 2.5f -> 80% ease fall over 2.5f -> 100% ease soft over 6f
    out fade 7f
  use tail(dot4, rests) at 8f for 44f
  group at 8f:
    pos 50% -260px -> 50% (50% + 10px) ease fall over 7f -> 50% (50% - 290px) ease toss over 7f -> 50% (50% + 10px) ease fall over 7f -> 50% (50% - 143px) ease toss over 5f -> 50% (50% + 10px) ease fall over 5f -> 50% (50% - 65px) ease toss over 3.5f -> 50% (50% + 10px) ease fall over 3.5f -> 50% (50% - 28px) ease toss over 2.5f -> 50% (50% + 10px) ease fall over 2.5f -> hold 12f -> 50% 50% ease soft over 11f
    scale 100% -> 126% ease depart over 8f -> 78% ease linear over 1f at 57f
    use ball(rests)  #dot4
