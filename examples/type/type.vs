# "What if it all went quiet?" Editorial type in space: small type on much empty
# paper, one red, and a ball of ink that silences twelve noisy things.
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
def heat(up, down):
  gradientmap #0b0614, #34106b 60%, #8e1569 80%, #d8232c 90%, #ff6a13 95%, #ffc23a 98%, #fff6d8 -> #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 70%, #ffc23a 86%, #fff6d8 ease soft over 14f at up
  gradientmap #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 70%, #ffc23a 86%, #fff6d8 -> #0b0614, #34106b 60%, #8e1569 80%, #d8232c 90%, #ff6a13 95%, #ffc23a 98%, #fff6d8 ease soft over 6f -> ink, ink 60%, ink 80%, ink 90%, ink 95%, ink 98%, ink ease soft over 6f at down

# What the ball hits lights up, jumps, and is black from then on.
def mute(when):
  tint signal 0% -> signal 95% over 1f -> signal 95% over 2f -> ink 92% ease soft over 4f at when
  scale 100% -> 78% over 1f -> 118% ease arrive over 2f -> 100% ease soft over 5f at when
  glow 0px 100% signal -> 80px 100% signal over 1f -> 0px 100% signal over 5f at when

# 1. Three frames like three slaps.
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
  look w1 -> w2 ease pro over 5f -> hold 1f -> w3 ease pro over 4f at 1f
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
        stroke #a8623f 2px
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
  use sign(7px, 8f, 10f) at 16f for 20f:
    pos 55% 60%
  use sign(9px, 5f, 9f) at 15f for 16f:
    pos -10% 72% -> 118% 60% ease linear over 16f
    scale 420%
    rotate -12deg
    blur 26px
  each when, x, y, a in 21f 22% 34% 0deg, 27f 74% 30% 40deg, 33f 38% 72% 200deg:
    path "M 0 0 C 120 -160 260 -120 300 20 C 330 130 200 190 160 90" at when for 9f:
      fill none
      stroke ink 9px
      cap round
      taper 8% 40%
      pos x y
      rotate a
      trim 0% 0% -> 0% 100% over 4f -> 100% 100% over 5f

# 3. Light to dark without a cut: the paper closes to a pool of light, then to a point.
scene dusk for 48f intent "everything that makes a noise flies out, and the light goes":
  bg radial(paper, paper 40%, #8d8890 66%, night, r=190%) -> radial(paper, paper 40%, #8d8890 66%, night, r=62%) ease soft over 30f -> radial(signal, signal 40%, #7a1410 66%, night, r=40%) ease soft over 8f -> radial(signal, signal 10%, #3a0a0a 40%, night, r=4%) ease depart over 6f at 1f
  note "one frame of red, then a star and six noisy things burst out of the sentence" at 6f
  note "the light shrinks to a pool, and one word is left white: it" at 37f
  star 4 800 130 at 1f:
    fill radial(white, ice 20%, #1767d8 66%, #0b2a7a)
    glow 0px 60% ice -> 80px 60% ice over 14f at 22f
    pos -40% 50% -> -3% 50% ease arrive over 12f -> 0% 50% ease linear over 24f -> -60% 50% ease depart over 9f
    rotate -30deg -> 38deg ease arrive over 14f -> 50deg ease linear over 24f
  group at 1f:
    scale 100% -> 114% ease linear
    each thing, x, y, s, a, soft in siren 15% -21% 44% 8deg 0px, radio -7% -33% 78% -10deg 0px, trumpet 4% 32% 92% -12deg 0px, clock 27% 21% 78% 16deg 0px, megaphone 37% -31% 160% -16deg 7px, bell 43% 45% 190% -20deg 10px:
      pos 0px 0px -> x y ease arrive over 12f
      rotate (a * 5) -> a ease arrive over 14f -> (a * 2) ease linear over 32f
      scale (s * 0.4) -> s ease arrive over 12f
      blur soft
      out grow 6f at 37f
      use thing
  repeat 16 at 1f:
    poly 3 rand(10, 34):
      fill pick($i, ink, signal, sun)
      pos 50% 50% -> rand(4%, 96%) rand(6%, 94%) ease arrive over 10f
      rotate rand(-400deg, 400deg) -> rand(-60deg, 60deg) ease arrive over 14f
      opacity 100% -> 0% over 8f at 8f
  text "what if it all went quiet?":  #line2
    use small
    color ink
    each word:
      color ink -> if($i == 2, white, ink) over 3f at 33f
  ellipse 150 104 at 37f:
    fill none
    stroke white 5px
    taper 0% 20%
    wobble 12px 90px every 2f
    pos line2.3
    in draw 5f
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
# Half an orbit: a line of light from the left to the right. Turned by 180 degrees it is the other half.
def orbit(wide, high, angle, lap):
  group:
    rotate angle
    path "M -500 0 C -500 66 -276 120 0 120 C 276 120 500 66 500 0":
      fill none
      stroke paper 4px
      taper 55% 0%
      scale (wide * 100%) (high * 100%)
      pos 0px (60px * high)
      trim 0% 0% -> 0% 60% ease linear over (lap * 0.6) -> 40% 100% ease linear over (lap * 0.4) -> 100% 100% ease linear over (lap * 0.6)

scene figure for 60f intent "someone who listens: heat in the dark, a shadow in the light":
  bg night
  bg night -> #8a7c8c ease soft over 8f -> paper ease soft over 8f at 40f
  note "'it' has not moved. A block uncovers the answer; the heat rises in a head" at 20f
  note "the paper comes back, and what was hot is a shadow" at 54f
  group:  #behind
    pos 17% 45%
    each wide, high, angle, when in 1 1 -14deg 6f, 0.62 1.2 24deg 14f, 1 1 -14deg 22f:
      use orbit(wide, high, angle + 180deg, 9f) at (when + 9f)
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
    each wide, high, angle, when in 1 1 -14deg 6f, 0.62 1.2 24deg 14f, 1 1 -14deg 22f:
      use orbit(wide, high, angle, 9f) at when
  text "it" until 33f:  #it
    use small
    color white
    anchor 0% 50%
    pos 596px 540px
    out fade 3f
  text "won't." at 1f until 33f:
    use small
    color white
    anchor 0% 50%
    pos 640px 540px
    in uncover white 7f
    out fade 3f
  text "but you can." at 34f:
    use small
    color white
    color ink at 14f
    anchor 0% 50%
    pos 596px 540px
    in rise 5f by word stagger 3f

# 5. Twelve things around a ring, and a ball of ink that silences them one by one.
def spark(goal):
  burst 11 70 250 for 7f:
    stroke signal 8px
    cap round
    pos goal
    trim 0% 0% -> 0% 100% ease arrive over 3f -> 100% 100% ease soft over 4f

# From its place in the ring, which is at that angle by then, to a place in the frame, and on.
def leave(x, y, size, turned, angle, when):
  pos 0px 0px -> (x - 410px * cos(angle)) (y - 410px * sin(angle)) ease arrive over 14f -> (x * 1.05 - 410px * cos(angle)) (y * 1.05 - 410px * sin(angle)) ease linear over 22f at when
  scale 100% -> size ease arrive over 14f at when
  rotate 0deg -> turned ease arrive over 14f -> (turned * 1.5) ease linear over 22f at when

def ball:
  ellipse 74 74:
    fill radial(#5a5a5a, ink 60%, x=36%, y=30%, r=80%)

# A word in the dark beside a thing: one frame of a tear, dashes that shoot out, the word out of a block.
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
      pos -260px 230px
  burst 16 240 1000 for 5f:
    stroke signal 9px
    dash 64px 38px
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

scene wheel for 180f intent "one ring from the first frame to the last; between its turns, three words":
  bg paper(paper, amount=60%)
  invert 100% at 126f
  invert 0% at 128f
  note "a tilted ring of noise; the ball lands on the beat, and what it hits is black" at 22f
  note "softer. The red arcs get fewer" at 59f
  note "the ring edge on, while the red rushes past" at 71f
  note "slower. The pendulum snaps, then waits" at 85f
  note "closer. Three sizes, no move between them" at 121f
  note "the ring turns its face to us" at 140f
  note "it falls apart, and the ball finds the last five" at 172f
  each goal, when, s, a in thing.10 149f 130% 0deg, thing.8 154f 100% 130deg, thing.1 159f 150% 220deg, thing.11 164f 90% 70deg, thing.6 169f 150% 300deg:
    use splat(a) at when:
      pos goal 50px 40px
      scale 0% -> s ease arrive over 3f
  ring 500px face camera:  #ring
    pos 50% 42% -> hold 36f -> 50% 50% ease pro over 12f
    tilt 56deg 0deg -> hold 36f -> 87deg 0deg ease pro over 12f
    tilt 87deg 0deg -> 0deg 0deg ease arrive over 14f at 128f
    turn 0deg -> 104deg ease linear over 128f -> 124deg ease arrive over 16f
    radius 500px -> 410px ease arrive over 14f at 128f
    each thing, hit, x, y, s, a in radio 158f 60px 50px 175% -8deg, rooster 18f -620px 0px 95% -16deg, bell 102f -170px 430px 80% 24deg, phone 72f 210px -220px 85% 12deg, drum 30f 640px -40px 85% 24deg, megaphone 168f 480px 250px 185% -20deg, clock 12f -20px -370px 90% 14deg, kettle 153f -390px -260px 125% -14deg, trumpet 24f 110px 420px 90% 8deg, tv 148f -430px 240px 165% 10deg, siren 163f 420px -300px 120% 16deg, speaker 36f -190px -10px 80% -12deg:  #thing
      use leave(x, y, s, a, 34deg + $i * 30deg, 144f)
      use thing(6):
        use mute(hit)
  each goal, when in thing.7 12f, thing.2 18f, thing.9 24f, thing.5 30f, thing.12 36f, thing.4 72f, thing.3 102f, thing.10 148f, thing.8 153f, thing.1 158f, thing.11 163f, thing.6 168f:
    use spark(goal) at when
  # It is on a thing for one frame, squashed, and five frames in the air.
  group at 4f for 44f:  #first
    echo 9 every 0.5f fade 100%
    pos thing.7 0px -900px -> thing.7 0px -112px ease depart over 7.5f -> hold 1f -> thing.2 0px -112px ease linear over 5f -> hold 1f -> thing.9 0px -92px ease linear over 5f -> hold 1f -> thing.5 0px -112px ease linear over 5f -> hold 1f -> thing.12 0px -128px ease linear over 5f -> hold 1f -> thing.12 -300px -1100px ease arrive over 9f
    group:
      pos 0px 0px -> 0px -190px ease arrive over 2.5f -> 0px 0px ease depart over 2.5f -> hold 1f every 6f times 4 at 8.5f
      scale 100% -> 128% 70% over 0.5f -> hold 0.5f -> 100% over 1f every 6f times 5 at 7.5f
      use ball
  group at 142f for 34f:  #last
    echo 9 every 0.5f fade 100%
    pos thing.10 -500px -700px -> thing.10 ease depart over 5.5f -> hold 1f -> thing.8 ease linear over 4f -> hold 1f -> thing.1 ease linear over 4f -> hold 1f -> thing.11 ease linear over 4f -> hold 1f -> thing.6 ease linear over 4f -> hold 1f -> thing.6 900px 500px ease arrive over 7f
    use ball
  each y, w, when in -210px 700 66f, 230px 420 68f, 330px 900 70f, -300px 500 96f, 190px 800 98f, 290px 380 101f:
    rect w 5 at when for 9f:
      fill signal
      pos 1200px y -> -1200px y ease linear over 9f
  group for 2f:
    zindex 5
    rect 1600 1200:
      fill night
    group:
      gradientmap #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 70%, #ffc23a 86%, #fff6d8
      zoomblur 50% -> 12% over 2f
      use clock(38)

  group at 48f for 18f:  #softer
    zindex 5
    use insert("softer.", 12deg)
    group at 1f:
      pos -230px 10px
      rotate -16deg
      rotate 13deg at 5f
      rotate -5deg at 11f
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
    zindex 5
    use insert("slower.", 104deg)
    group at 1f:
      pos -230px 10px
      blur 30px -> 0px ease arrive over 4f
      group:
        use printed
        use metronome
      group:
        pos 0px 120px
        rotate -30deg
        rotate 30deg at 4f
        rotate -30deg at 11f
        rect 16 380:
          fill signal
          pos 0px -190px
        poly 4 58:
          fill signal
          pos 0px -270px
  group at 108f for 18f:  #closer
    zindex 5
    use insert("closer.", 196deg, shift=60px)
    each when, last, s in 1f 5f 74%, 5f 11f 108%, 11f 17f 150%:
      group at when until last:
        pos -230px 10px
        scale s
        path "M 0 0 C 0 90 -60 120 -160 120 C -280 120 -300 40 -420 60 C -560 84 -620 160 -900 140":
          fill none
          stroke signal 14px
          pos -480px 220px
        group:
          rotate 24deg
          use printed
          use can

# 6. One finger, and the noise runs into it.
scene hand for 48f intent "the one who asks for silence":
  bg night
  bg night -> #8a7c8c ease soft over 5f -> paper ease soft over 5f at 38f
  note "until you, a hand, hear yourself: the noise shrinks into a fingertip" at 28f
  each when, w in 4f 30px, 9f 24px, 14f 18px, 19f 12px, 24f 7px:
    ellipse 1700 1700 at when for 13f:
      fill none
      stroke signal w
      pos tip
      scale 100% -> 0% ease bezier(0.3, 0, 0.9, 0.55)
    burst 9 40 120 at (when + 12f) for 5f:
      stroke sun (w / 3 + 2px)
      cap round
      pos tip
      trim 0% 0% -> 0% 100% ease arrive over 2f -> 100% 100% ease soft over 3f
  group:
    pos 50% 128% -> 50% 66% ease arrive over 14f
    scale 82% -> 90% ease linear
    group:
      use hand
      use heat(2f, 36f)
      blur 60px -> 0px ease arrive over 12f
    ellipse 2 2:  #tip
      fill none
      pos -86px -405px
  text "until you" at 8f:
    use small
    color white
    color ink at 35f
    anchor 100% 50%
    pos 36% 50%
    in rise 6f by word stagger 4f
  text "hear yourself." at 16f:
    use small
    color white
    color ink at 27f
    anchor 0% 50%
    pos 64% 50%
    in rise 6f by word stagger 4f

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
    ellipse 400 400 at 4f:
      fill radial(light, light 45%, alpha(light, 0%))
      grit 60%
      scale 0% -> 900% ease depart over 5f
    group:
      in flip 5f
      use thing(cell)

scene h for 9f intent "noise, noise, noise, silence":
  bg signal
  use turn(radio, 13, -12%, sun)
  use spell(1)
scene u for 9f:
  bg sun
  use turn(bell, 12, 12%, ice)
  use spell(2)
scene s for 9f:
  bg ice
  use turn(clock, 8, 36%, paper)
  use spell(3)
scene hh for 9f:
  bg paper(paper, amount=60%)
  use spell(4)

# 8. The letters are flung apart and drift. The ball comes to rest, and takes it all in.
scene hush for 72f intent "quiet: almost nothing on much paper, until it begins again":
  bg paper(paper, amount=60%)
  note "four strokes fling the letters apart" at 5f
  note "quiet. The ball has come to rest" at 44f
  group:
    scale 100% -> 0% ease depart over 9f at 62f
    each c, x0, x, y, a in "H" -36% -31% -24% -20deg, "U" -12% -19% 29% 14deg, "S" 12% 17% -30% 8deg, "H" 36% 34% 17% -12deg:
      group:
        pos x0 0% -> x y ease arrive over 14f -> (x * 1.12) (y * 1.12) ease linear over 56f
        rotate 0deg -> (a * 9) ease arrive over 16f -> (a * 13) ease linear over 56f
        scale 100% -> 50% ease arrive over 14f
        text c:
          weight 700
          size 130px
          color ink
    each x, y, r in -40% 34% 9, 4% -40% 6, 27% -8% 9, -43% 4% 5, 12% 39% 7, -14% -12% 5, 42% -36% 7, -8% 14% 4:
      ellipse (r * 2) (r * 2):
        fill ink
        pos 0px 0px -> x y ease arrive over 16f -> (x * 1.08) (y * 1.08) ease linear over 56f
    each x, y, w, h, a, when in -33% -26% 250 180 -20deg 28f, -20.5% 31% 190 250 14deg 34f, 18.3% -32% 260 190 8deg 40f, 36.6% 18.4% 210 230 -12deg 46f:
      ellipse w h at when:
        fill none
        stroke signal 5px
        dash 22px 13px
        wobble 14px 130px every 2f
        pos x y
        rotate a
        in draw 5f
  group at 8f:
    ellipse 90 18:
      fill alpha(ink, 25%)
      blur 10px
      pos 0px 40px
      scale 20% -> 100% ease depart over 7f
    group:
      pos 0px -760px -> 0px 0px ease bounce over 26f
      ellipse 74 74:
        fill radial(#5a5a5a, ink 60%, x=36%, y=30%, r=80%)
        scale 100% -> 160% ease arrive over 4f -> 0% ease depart over 4f at 56f
  each d, a, when in "M -900 -200 C -600 -480 -330 60 -20 -120 C 260 -290 420 160 900 60" 0deg 0f, "M -900 160 C -500 -60 -380 380 0 180 C 330 10 520 -260 900 -200" 24deg 1f, "M -900 0 C -560 300 -240 -260 60 40 C 300 280 560 -80 900 120" 78deg 1f, "M -900 -60 C -620 -260 -300 260 20 0 C 300 -230 600 200 900 -80" -52deg 2f:
    path d at when for 9f:
      fill none
      stroke ink 130px
      cap round
      taper 12% 40%
      wobble 10px 200px
      rotate a
      trim 0% 0% -> 0% 100% ease arrive over 4f -> 100% 100% ease soft over 5f
      shadow #14141455 40px 14px 24px
