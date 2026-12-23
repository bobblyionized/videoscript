# "What if it all went quiet?" Editorial type in space: small type on much empty
# paper, red for sound and for nothing else, and a ball of ink that silences
# twelve noisy things.
#
# The piece does what it says. It is loud up to the last blow of the first round,
# at 8 s, and from there every beat is farther from the one before it: the blows
# of the second round come 5, 7, 9 and 12 frames apart, the rings round her finger
# 4, 6, 9 and 14, and then there is nothing but her breath.
project "hush" 1440x1080 @24
palette ink #141414, paper #f1efeb, signal #f0391d, sun #ffc21a, ice #35c4ff
palette night #100d14
tempo 120
lens 30
seed 11
grain 4%
vignette 5%
expect fonts <= 1
expect contrast >= 3
expect margin >= 2%
expect still <= 0.5s
include "objects.vs"
include "figures.vs"
# There is one sheet of paper, and every scene that is not dark lies on it.
let sheet = paper(paper, amount=60%)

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

# Greys as heat.
def hot:
  gradientmap #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 70%, #ffc23a 86%, #fff6d8

# It rises: the hot colours start at the white end and come down. And it drains until all is ink.
def heat(rise, long, drain):
  gradientmap #0b0614, #34106b 70%, #8e1569 88%, #d8232c 94%, #ff6a13 97%, #ffc23a 99%, #fff6d8 -> #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 70%, #ffc23a 86%, #fff6d8 ease soft over long at rise
  gradientmap #0b0614, #34106b 20%, #8e1569 36%, #d8232c 52%, #ff6a13 70%, #ffc23a 86%, #fff6d8 -> #0b0614, #34106b 60%, #8e1569 80%, #d8232c 90%, #ff6a13 95%, #ffc23a 98%, #fff6d8 ease linear over 3f -> ink, ink 60%, ink 80%, ink 90%, ink 95%, ink 98%, ink ease linear over 3f at drain

# The ball of ink: black, and sharp on every frame.
def ball:
  ellipse 64 64:
    fill radial(#5a5a5a, ink 60%, x=36%, y=30%, r=80%)
    motionblur off

# Where it has just been: one even shape that comes to a point.
def trace:
  ellipse 60 60:
    fill ink
    echo 30 every 0.1f fade 100% taper 80%

# `way` is a part that moves what it is given. It is given the ball, and below that its trace: a quarter of a frame late, as
# the blur of a frame reaches ahead of it, and a trace is never before the ball.
def flight(way):
  group:
    zindex 1
    group at 0.25f:
      opacity 50%
      blur 6px
      use way(trace)
    use way(ball)

# A blow of the ball is flat for the one frame in which it lands.
def flat(when):
  scale 100% -> 134% 68% over 0.5f -> hold 0.5f -> 100% ease arrive over 1f at when

# A stroke of a dry brush: its core, and hairs that run beside it and touch the paper only here and there.
def scratched(line):
  group:
    path line:
      anchor origin
      fill none
      stroke ink rand(10, 15)
      cap round
      taper rand(0%, 12%) rand(35%, 70%)
      wobble 6px 70px
    repeat 7:
      path line:
        anchor origin
        fill none
        stroke ink rand(1.5, 4)
        dash rand(50, 170) rand(6, 34)
        taper 5% 30%
        trim rand(0%, 22%) rand(72%, 100%)
        wobble 5px rand(50, 110)
        pos (($i - 3) * 3.6px + rand(-1.5px, 1.5px)) rand(-10px, 10px)

# 1. Three frames like three slaps. In the first the ball, which the last frame leaves there, is what holds the H together.
scene slap for 3f intent "a loud start: three pictures in three frames":
  bg sheet
  bg signal at 1f
  bg sun at 2f
  group for 1f:
    each line in "M -334 -134 C -312 -40 -290 60 -266 142", "M -270 146 C -246 70 -226 0 -206 -78", "M -208 -70 C -192 10 -172 90 -148 154", "M -152 156 C -126 40 -102 -70 -74 -168", "M -38 -126 C -44 -30 -40 70 -48 166", "M 46 -158 C 38 -40 46 60 42 176", "M 80 176 C 104 70 130 -40 156 -148", "M 150 -146 C 172 -30 196 80 220 186", "M 96 66 C 134 54 172 48 214 32", "M 206 -116 C 262 -132 322 -128 380 -146", "M 296 -134 C 290 -30 294 70 284 188":
      use scratched(line)
    group:
      scale 130%
      use ball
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
  bg sheet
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
        stroke alpha(ink, 55%) 2px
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
      stroke ice 5px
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
  bg sheet
  grain 4% -> 1% over 20f at 14f
  note "one frame of red, then a star and six noisy things burst out of the sentence" at 6f
  note "the light shrinks to a pool, and one word is left white: it" at 40f
  # The star goes with the light.
  group at 1f for 32f:
    pos -36% 50% -> 9% 50% ease arrive over 12f -> 10.5% 50% ease linear over 10f -> -48% 50% ease depart over 10f
    rotate -70deg -> 14deg ease arrive over 14f -> 18deg ease linear over 8f -> -20deg ease depart over 10f
    star 4 660 104:
      fill ice
    star 4 660 104:
      fill radial(alpha(#1767d8, 0%), alpha(#1767d8, 0%) 16%, #1767d8 70%)
      grit 100% 4px
  group at 1f:
    scale 100% -> 114% ease linear
    each thing, x, y, s, a, soft in siren 19% -25% 50% 8deg 0px, radio -9% -34% 78% -10deg 0px, trumpet 4% 33% 92% -12deg 0px, clock 28% 22% 78% 16deg 0px, megaphone 38% -31% 160% -16deg 7px, bell 43% 45% 190% -20deg 10px:
      pos 0px 0px -> x y ease arrive over 12f
      rotate (a * 5) -> a ease arrive over 14f -> (a * 2) ease linear over 33f
      scale (s * 0.4) -> s ease arrive over 12f
      blur soft
      use thing
  # Shards, each in a direction of its own, and all of them out of the frame before anybody looks for them.
  repeat 18 at 1f for 9f:
    group:
      rotate ($i * 20deg + rand(-9deg, 9deg))
      poly 3 rand(10, 34):
        fill pick($i, ink, signal)
        pos 40px 0px -> rand(1000px, 1700px) 0px ease bezier(0.2, 0.3, 0.7, 0.8) over 9f
        rotate rand(-400deg, 400deg) -> rand(-60deg, 60deg) ease linear over 9f
  # Both pools stand on the word from the start, so that their grains lie still and only the edge moves through them.
  # What is left of the light is eaten by red, from its rim to the word.
  rect 2600 2600 at 34f:
    fill radial(alpha(signal, 0%), alpha(signal, 0%) 58%, signal, r=26%) -> radial(alpha(signal, 0%), alpha(signal, 0%) 58%, signal, r=0%) ease linear over 4f
    pos line2.3
    grit 100% 4px
  # The light: a hole in the dark, whose edge is grain. In the last four frames it closes behind the word.
  rect 2600 2600 at 1f:
    fill radial(alpha(night, 0%), alpha(night, 0%) 58%, night, r=54%) -> radial(alpha(night, 0%), alpha(night, 0%) 58%, night, r=21%) ease soft over 33f -> radial(alpha(night, 0%), alpha(night, 0%) 58%, night, r=14%) ease linear over 10f -> radial(alpha(night, 0%), alpha(night, 0%) 58%, night, r=0%) ease linear over 4f
    pos line2.3
    grit 100% 4px
  text "what if it all went quiet?":  #line2
    use small
    color ink
    each word:
      color if($i == 2, white, ink) at 38f
      pos 0px 0px -> pick($i, -18px, -18px, 0px, 18px, 18px, 18px) 0px ease arrive over 5f at 38f
      opacity 100% -> if($i == 2, 100%, 0%) over 3f at 42f
  ellipse 66 80 at 38f:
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
      fill ice
      pos 36% -20%
      rotate 14deg
    path "M 0 0 L 90 -160 L 130 10 L 250 -120 L 260 60 L 400 -40 L 370 120 L 520 90":
      fill none
      stroke white 16px
      pos -20% -30%

# 4. The word stays where it was, and gets an answer.
# A line of light that goes once around: from the left behind the head, and before it back. It is drawn twice, and of each
# copy a half is seen: `side` is where that half lies, above the axis (behind) or below it (before).
def orbit(side):
  group:
    rotate -10deg
    rect 1300 500:  #half
      pos 0px side
    path "M -380 0 C -380 -40 -210 -72 0 -72 C 210 -72 380 -40 380 0 C 380 40 210 72 0 72 C -210 72 -380 40 -380 0":
      mask half
      fill none
      stroke paper 6px
      taper 50% 50%
      trim 0% 0% -> 0% 45% ease linear over 4f -> 55% 100% ease linear over 5f -> 100% 100% ease linear over 3f

scene figure for 58f intent "someone who listens: heat in the dark, a shadow in the light":
  bg paper(night, amount=0%)
  bg paper(night, amount=0%) -> sheet ease linear over 8f at 36f
  note "'it' has not moved. A block uncovers the answer; the heat rises in a head" at 20f
  note "the paper comes back, and what was hot is a shadow with headphones on" at 48f
  note "into the ear, where the clock is" at 56f
  look 50% 50% -> ear ease pro over 7f at 51f
  zoom 100% -> 1000% ease depart over 7f at 51f
  # Above her brow, so that it is never in her face.
  use orbit(-250px) at 5f for 12f:
    pos 14% 29%
  group:  #her
    pos 15% 60%
    scale 100% -> 112% ease linear
    rotate -2deg -> 1.5deg ease soft
    group:
      use head
      use eye(#3a3a3a)
      use heat(2f, 14f, 36f)
      blur 60px -> 0px ease arrive over 12f
      opacity 0% -> 100% over 5f
    use outlines(paper) at 42f
    ellipse 2 2:  #ear
      fill none
      pos -56px -114px
    # The next scene begins in here.
    group at 52f:
      pos -56px -114px
      scale 0% -> 100% ease arrive over 5f
      use hot
      use clock(3.5)
  use orbit(250px) at 5f for 12f:
    pos 14% 29%
  text "it" until 29f:  #it
    use small
    color white
    anchor 0% 50%
    pos 632px 540px
  text "won’t." at 1f until 29f:
    use small
    color white
    anchor 0% 50%
    pos 666px 540px
    in uncover white 7f
  text "but you can." at 29f:
    use small
    color white
    color ink at 11f
    anchor 0% 50%
    pos 632px 540px
    each word:
      opacity if($i == 0, 100%, 0%) -> 100% over 2f at pick($i, 0f, 4f, 14f)
      pos 0px 14px -> 0px 0px ease arrive over 5f at pick($i, 0f, 4f, 14f)

# 5. Twelve things around a ring, and a ball of ink that silences them one by one.

# What the ball has hit is a drawing in one colour, first red and then ink. The dark lines it had inside are now paper.
def silent(rings):
  gradientmap paper, paper 16.5%, signal 18.5%, signal -> hold rings -> paper, paper 16.5%, ink 18.5%, ink ease soft over 3f

def give(when):
  scale 100% -> 78% over 1f -> 118% ease arrive over 2f -> 100% ease soft over 5f at when

# How a thing takes it. Most jump and are black.
def struck(thing, when):
  group:
    use give(when)
    use thing(5.5) until when
    use thing(5.5) at when:
      use silent(2f)

# A drum sounds twice.
def drummed(thing, when):
  group:
    use give(when + 3f)
    group:
      scale 100% -> 84% over 1f -> 100% ease arrive over 1f at when
      use thing(5.5) until when
      use thing(5.5) at when:
        use silent(5f)

# One that stands on a narrow rim tips over it. The cut comes while it falls, and when the ring is back it lies on its side.
def tipped(thing, when):
  group:
    pos -62px 60px
    rotate 0deg -> -36deg ease fall over 5f at (when + 1f)
    rotate -92deg at (when + 6f)
    # Blurred by its turn, the thin line in it would be too light for `silent` to find. So it is drawn sharp.
    group:
      pos 62px -60px
      use give(when)
      use thing(5.5) until when
      use thing(5.5, off) at when:
        use silent(2f)

# One goes up in a splash, and there is no more of it than that.
def burst_open(thing, when):
  use struck(thing, when) until (when + 2f)

# A picture shrinks to a line, and the line to a dot.
def unplugged(thing, when):
  use struck(thing, when)
  rect 100 70 at (when + 1f) for 9f:
    fill white
    pos -17px 11px
    size 100px 70px -> 104px 5px ease depart over 2f -> 6px 5px ease arrive over 4f
    out fade 2f

# Steam swells to a bubble, as blue as the kettle was, rises toward the middle of the frame, and bursts. A group is held by
# the middle of all that is in it, so an empty circle, larger than the rest, keeps that middle in the thing.
def boiled(thing, when):
  ellipse 560 560:
    fill none
  use struck(thing, when)
  group at (when + 2f) for 8f:
    pos 66px -66px -> 36px -156px ease arriveSoft over 4f
    group for 4f:
      scale 0% -> 100% ease pop over 4f
      use puff(5.5)
    burst 10 40 92 at 4f:
      stroke ice 8px
      cap round
      trim 0% 60% -> 40% 100% over 1f -> 100% 100% over 2f

# And the last one does not get to sound. It recoils like the others, but its three strokes come only as far as that, and
# are drawn back into the ball, which sits at 16 -60 of the thing by then.
def swallowed(thing, when):
  use thing(5.5) until when
  group at when:
    rotate 0deg -> 6deg ease arrive over 1f -> -3deg ease soft over 2f -> 0deg ease soft over 3f
    scale 100% -> 90% over 0.5f -> 105% ease arrive over 2f -> 100% ease soft over 3f
    use thing(5.5, alpha(ink, 0%)):
      use silent(2f)
  each x0, y0, x, y, a in 72px -38px 112px -58px -27deg, 76px -5px 142px -5px 0deg, 72px 28px 112px 48px 27deg:
    rect 32 11 at when for 6f:
      fill ink
      rotate a
      pos x0 y0 -> x y ease arrive over 1.5f -> 16px -60px ease fall over 3.5f
      scale 60% 100% -> 130% 100% ease arrive over 1.5f -> 30% ease fall over 3.5f

# Air: the farther back in the ring, the nearer to the paper. `i` is the number of a thing, and the angle before it is the
# turn of the ring at that time, less a quarter.
def haze(i):
  tint paper 0% -> paper ((1 - sin(-45deg + i * 30deg)) * 22%) ease pro over 8f at 40f
  tint paper ((1 - sin(-4deg + i * 30deg)) * 28%) at 73f
  tint paper ((1 - sin(28deg + i * 30deg)) * 28%) at 112f
  tint paper ((1 - sin(53deg + i * 30deg)) * 28%) -> paper 0% over 8f at 148f

# The light of a blow. Paper is as bright as it gets, so what comes up is a colour, in grains that thin out toward the rim
# and are all gone after five frames.
def glare(goal, reach):
  ellipse (reach * 2) (reach * 2) for 5f:
    zindex -1
    pos goal
    fill radial(alpha(signal, 90%), alpha(signal, 45%) 45%, alpha(signal, 0%)) -> radial(alpha(signal, 0%), alpha(signal, 0%) 45%, alpha(signal, 0%)) ease linear over 5f
    grit 100% 3px

# Rays of all lengths, longer on the side that the ball goes to. They run behind the neighbours: what is crossed out has been
# hit.
def spark(goal, away, rays):
  group for 7f:
    zindex -1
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
  pos 0px 0px -> (x - 410px * cos(angle)) (y - 410px * sin(angle)) ease arrive over 14f -> (x * 1.05 - 410px * cos(angle)) (y * 1.05 - 410px * sin(angle)) ease linear over 33f at when
  scale 100% -> size ease arrive over 14f at when
  rotate 0deg -> turned ease arrive over 14f -> (turned * 1.5) ease linear over 33f at when

# The ways of the ball. Across it goes evenly and up and down it is thrown, so each needs a group of its own: one easing for
# both would be two straight lines with a corner between them. It rests for a frame on whatever it lands on.

# Six blows, 8, 5, 6, 3 and 5 frames apart: the long one high over the ring, the short one twice on the drum.
def first_round(what):
  group:
    pos thing.7 120px -900px -> thing.7 0px -104px ease depart over 7.5f -> hold 1f -> thing.2 0px -107px ease linear over 7f -> hold 1f -> thing.9 0px -74px ease linear over 4f -> hold 1f -> thing.5 0px -62px ease linear over 5f -> hold 4f -> thing.12 0px -110px ease linear over 4f -> hold 1f -> thing.12 1000px -640px ease linear over 9f
    group:
      pos 0px 0px -> 0px -270px ease toss over 3.5f -> 0px 0px ease fall over 3.5f at 8.5f
      pos 0px 0px -> 0px -130px ease toss over 2f -> 0px 0px ease fall over 2f at 16.5f
      pos 0px 0px -> 0px -190px ease toss over 2.5f -> 0px 0px ease fall over 2.5f at 21.5f
      pos 0px 0px -> 0px -60px ease toss over 1f -> 0px 0px ease fall over 1f at 27.5f
      pos 0px 0px -> 0px -150px ease toss over 2f -> 0px 0px ease fall over 2f at 30.5f
      group:
        use flat(7.5f)
        group:
          use flat(15.5f)
          group:
            use flat(20.5f)
            group:
              use flat(26.5f)
              group:
                use flat(29.5f)
                group:
                  use flat(34.5f)
                  use what

# In from the right, and out to the left.
def pass(what):
  group:
    pos thing.4 640px -88px -> thing.4 0px -88px ease linear over 5.5f -> hold 1f -> thing.4 -640px -88px ease linear over 5.5f
    group:
      pos 0px -170px -> 0px 0px ease fall over 5.5f -> hold 1f -> 0px -190px ease toss over 5.5f
      use flat(5.5f)
      use what

# On the arm of the metronome, down from its end, and out to the right.
def dropped(what):
  group:
    pos tip -> hold 4.5f -> thing.3 0px -104px ease linear over 3f -> hold 1f -> thing.3 640px -104px ease linear over 5.5f
    group:
      pos 0px 0px -> 0px -40px ease toss over 1f -> 0px 0px ease fall over 2f -> hold 1f -> 0px -150px ease toss over 5.5f at 4.5f
      use flat(7.5f)
      use what

# The last five, each later than the one before. On the last it stays, and gulps when the light has gone into it.
def second_round(what):
  group:
    pos thing.11 700px -420px -> thing.11 0px -70px ease linear over 4.5f -> hold 1f -> thing.1 0px -102px ease linear over 4f -> hold 1f -> thing.10 0px -92px ease linear over 6f -> hold 1f -> thing.8 0px -122px ease linear over 8f -> hold 1f -> thing.6 0px -112px ease linear over 11f
    group:
      pos 0px 0px -> 0px -90px ease toss over 2f -> 0px 0px ease fall over 2f at 5.5f
      pos 0px 0px -> 0px -150px ease toss over 3f -> 0px 0px ease fall over 3f at 10.5f
      pos 0px 0px -> 0px -120px ease toss over 4f -> 0px 0px ease fall over 4f at 17.5f
      pos 0px 0px -> 0px -110px ease toss over 5.5f -> 0px 0px ease fall over 5.5f at 26.5f
      pos 0px 0px -> 0px -16px ease toss over 1.5f -> 0px 0px ease fall over 1.5f at 38.5f
      group:
        use flat(4.5f)
        group:
          use flat(9.5f)
          group:
            use flat(16.5f)
            group:
              use flat(25.5f)
              group:
                use flat(37.5f)
                group:
                  scale 100% -> 122% ease soft over 2f -> 100% ease arrive over 3f at 42f
                  use what

# A word in the dark beside a thing: one frame of a tear, dashes that shoot out of the thing, the word out of a block. `side`
# is where the thing is, -1 to the left of the word and 1 to the right.
def insert(word, turned, side, shift = 0px):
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
    pos (side * 230px) 10px
    rotate turned
    trim 0% 0% -> 0% 100% over 2f -> 100% 100% over 3f
  text word at 1f:
    use small
    color white
    anchor if(side < 0, 0%, 100%) 50%
    pos (side * -150px + shift) 0px
    in uncover white 6f

# What an insert is about is there from its first frame, but squashed, and comes into focus within five.
def focused:
  scale 74% 150%
  scale 100% at 1f
  blur 34px -> 0px ease arrive over 5f

# And from pose to pose it jumps.
def jumped:
  blur 5px -> 0px ease arrive over 3f

def printed:
  halftone 6px 30deg
  gradientmap #17151a, #ddd7cc

# The waves of a sound, one on each side. A sound is sharp: blur would make its red dark here and pink on paper.
def waves(r, wide):
  each side in 0deg, 180deg:
    ellipse (r * 2) (r * 2):
      fill none
      stroke signal wide
      cap round
      rotate side
      trim 18% 32%
      motionblur off

# The arm of the metronome, from its joint up.
def arm:
  rect 16 400:
    fill signal
    pos 0px -200px
  poly 4 58:
    fill signal
    pos 0px -270px

# The string of the can, from its bottom to beyond the left edge. It is there twice: with the can, and when that is gone.
let string = "M 0 0 C 0 90 -60 120 -160 120 C -280 120 -300 40 -420 60 C -560 84 -620 160 -900 140"
def cord:
  path string:
    fill none
    stroke signal 14px
    pos -480px 220px

scene wheel for 210f intent "one ring from the first frame to the last; between its turns, three words":
  bg sheet
  bg signal at 39f
  bg sheet at 40f
  note "out of the clock, that is still hot, into the ring" at 3f
  note "a tilted ring of noise; what the ball hits is black from then on" at 22f
  note "the last blow of the round, and the loudest: the whole ring jumps" at 41f
  note "softer. Three waves, two, a thin one, none" at 60f
  note "the last wave closes round the phone, and the ball comes in from the right" at 77f
  note "slower. The arm waits longer after every beat" at 94f
  note "it swings on over the paper, and brings the ball" at 116f
  note "closer. Four sizes, no move between them" at 136f
  note "the ring turns its face to us" at 154f
  note "it falls apart; the last five, each later and softer than the one before" at 171f
  note "the last sound goes into the ball" at 199f
  note "closer still, until the ball is the night" at 206f
  look thing.7 -> hold 2f -> 50% 50% ease arrive over 7f
  look 50% 50% -> thing.6 0px -112px ease soft over 21f at 177f
  zoom 640% -> 480% ease linear over 2f -> 100% ease arrive over 7f
  zoom 100% -> 170% ease soft over 21f -> 176% ease linear over 2f -> 3600% ease depart over 10f at 177f
  dof 0px -> 3px over 8f at 40f
  dof 7px focus thing.4 at 73f
  dof 7px focus thing.3 at 112f
  dof 0px at 146f
  # The waves of the loudest blow run out of the frame.
  each when, wide in 40f 46px, 42f 30px, 44f 16px:
    ellipse 160 160 at when for 9f:
      zindex -1
      fill none
      stroke signal wide
      pos thing.12
      size 160px 160px -> 2700px 2700px ease linear
      motionblur off
  each goal, when, blob, s, a in thing.11 164f blot 118% 90deg, thing.1 169f splash 122% 180deg:
    use blob(9) at when:
      pos goal
      rotate a
      scale 0% -> s ease arrive over 3f -> (s * 1.04) ease linear over 38f
      tint signal 100% -> hold 2f -> signal 0% ease soft over 3f
  ring 480px face camera:  #ring
    pos 50% 42% -> hold 40f -> 50% 45% ease pro over 7f
    pos 50% 47% at 73f
    pos 50% 47% -> 50% 50% ease arrive over 14f at 148f
    tilt 46deg 0deg -> hold 40f -> 80deg 0deg ease pro over 7f
    tilt 83deg 0deg at 73f
    tilt 83deg 0deg -> 0deg 0deg ease arrive over 14f at 148f
    # It widens as it sinks, so far that whatever would pile up at its two ends is out of the frame.
    radius 480px -> hold 40f -> 760px ease pro over 7f
    radius 640px at 73f
    radius 640px -> 410px ease arrive over 14f at 148f
    turn 0deg -> 45deg ease linear over 52f
    turn 84deg -> 88deg ease linear over 12f at 73f
    turn 116deg -> 120deg ease linear over 14f at 112f
    turn 143deg -> 160deg ease bezier(0.1, 0.5, 0.5, 0.79) over 18f at 146f
    each thing, fate, hit, x, y, s, a in radio burst_open 169f 110px 270px 165% -8deg, rooster struck 20f -120px 420px 95% -14deg, bell tipped 120f -370px 380px 85% 20deg, phone struck 80f -610px 230px 90% -12deg, drum drummed 31f -640px -70px 80% 16deg, megaphone swallowed 197f -390px -170px 180% -14deg, clock struck 12f -260px -440px 85% 12deg, kettle boiled 185f 20px -270px 125% -8deg, trumpet struck 25f 330px -450px 95% 10deg, tv unplugged 176f 440px -190px 150% 8deg, siren burst_open 164f 510px 160px 135% 14deg, speaker struck 39f 420px 430px 85% -10deg:  #thing
      use leave(x, y, s, a, 70deg + $i * 30deg, 160f)
      use haze($i)
      # The shock of the loudest blow goes both ways round the ring.
      group:
        pos 0px 0px -> 0px -44px ease toss over 2f -> 0px 0px ease fall over 2f at (40f + min(12 - abs($i - 11), abs($i - 11)) * 0.8f)
        use fate(thing, hit)
  each goal, when, reach, away, rays in thing.7 12f 250 60deg 11, thing.2 20f 210 160deg 9, thing.9 25f 230 30deg 12, thing.5 31f 220 -120deg 8, thing.5 34f 260 -120deg 12, thing.12 39f 420 -40deg 15, thing.4 80f 260 190deg 11, thing.3 120f 240 -10deg 9, thing.11 164f 330 190deg 9, thing.1 169f 300 200deg 6, thing.10 176f 220 200deg 3:
    use glare(goal, reach) at when
    use spark(goal, away, rays) at when
  use flight(first_round) at 4f for 45f
  use flight(pass) at 74f for 11f
  use flight(second_round) at 159f for 51f
  # The light of the last blow goes the other way: into the ball.
  ellipse 900 900 at 197f for 6f:
    zindex -1
    pos thing.6 0px -112px
    fill radial(alpha(signal, 90%), alpha(signal, 45%) 45%, alpha(signal, 0%))
    grit 100% 3px
    scale 100% -> 0% ease soft over 6f
  # The night that the next scene begins in is the ink of the ball.
  ellipse 66 66 at 203f:
    zindex 2
    pos thing.6 0px -112px
    fill night
    opacity 0% -> 100% ease linear over 5f
  # For two frames the clock is as hot as the head was.
  group for 2f:
    zindex 5
    pos thing.7
    rect 900 700:
      fill night
    group:
      use hot
      use clock(5.5)
  group at 52f for 21f:  #softer
    fixed on
    use insert("softer.", 12deg, -1)
    group:
      pos -230px 10px
      rotate -16deg -> -14.5deg ease linear over 6f
      rotate 11deg -> 9.5deg ease linear over 5f at 6f
      rotate -6deg -> -5deg ease linear over 5f at 11f
      rotate 2deg -> 1deg ease linear over 5f at 16f
      group:
        use focused
        each r, wide, gone in 330 30px 6f, 262 30px 11f, 194 26px 11f:
          use waves(r, wide) for gone
        group:
          use printed
          use brass
      use waves(200, 9px) at 11f for 5f
  # The last wave leaves the bell for the word, and goes on over the cut to what stands where the word was.
  group at 68f for 12f:  #ringing
    fixed on
    zindex 3
    pos (50% - 230px) (50% + 10px) -> 820px 640px ease pro over 8f -> 800px 640px ease linear over 4f
    sway rotate 6deg every 3f
    use waves(200, 9px):
      scale 100% -> 112% ease pro over 8f
  group at 85f for 27f:  #slower
    fixed on
    use insert("slower.", 104deg, 1)
    group:
      pos 230px 10px
      scale 100% -> 103% ease linear
      group:
        use focused
        group:
          use printed
          use metronome
        group:
          pos 0px 120px
          rotate 30deg -> 28deg ease linear over 5f
          rotate -30deg -> -28deg ease linear over 3f at 5f
          rotate 30deg -> 28deg ease linear over 5f at 8f
          rotate -30deg -> -27deg ease linear over 9f at 13f
          rotate 30deg -> 28deg ease linear over 5f at 22f
          use arm
  # The arm swings on over the paper. What it carries is let go over the bell, and the arm folds away.
  group at 112f for 9f:
    pos (50% + 230px) (50% + 130px)
    scale 103%
    rotate 28deg -> -34deg ease pro over 5f -> -38deg ease linear over 4f
    group:
      scale 100% -> 100% 0% ease depart over 4f at 5f
      use arm
    ellipse 2 2:  #tip
      fill none
      pos 0px -400px
  use flight(dropped) at 112f for 14f
  group at 126f for 20f:  #closer
    fixed on
    use insert("closer.", 196deg, -1, shift=60px)
    each when, last, x, y, s, way in 0f 5f -230px 10px 74% focused, 5f 10f -240px 10px 108% jumped, 10f 14f -270px 0px 160% jumped, 14f 20f -310px -390px 230% jumped:
      group at when until last:
        pos x y
        scale s -> (s * 1.03) ease linear
        group:
          use way
          use cord
          group:
            rotate 24deg
            use printed
            use can
  # The string is what is left of it on the paper, and is pulled out after the can.
  group at 146f for 6f:
    fixed on
    pos (50% - 310px) (50% - 390px)
    scale 237%
    path string:
      fill none
      stroke signal 14px
      pos -480px 220px
      trim 0% 100% -> 100% 100% ease soft over 6f

# 6. A finger on her lips. It comes first, alone in the dark and close to the lens. Where it touches her, its heat goes out
# into her face.
scene lips for 69f intent "the one who asks for silence, and gets it":
  bg paper(night, amount=0%)
  note "a finger, close by. What is left of the noise comes to it" at 5f
  note "it touches her lips, and there she is, by the heat of it" at 12f
  note "until you hear yourself. A ring for every word, each later and thinner than the one before" at 40f
  note "nothing but her breath" at 56f
  note "sh. The sound she makes is the next scene's red" at 62f
  note "black on red, she becomes the first letter" at 67f
  look mouth -> 50% 50% ease arriveSoft over 18f
  zoom 230% -> 100% ease arriveSoft over 18f
  # They land at 14, 18, 24, 33 and 47 frames.
  each from, long, wide in 0f 14f 34px, 7f 11f 22px, 11f 13f 14px, 17f 16f 8px, 25f 22f 4px:
    ellipse 1900 1900 at from for long:
      fill none
      stroke signal wide
      pos mouth
      size 1900px 1900px -> 60px 60px ease bezier(0.3, 0, 0.8, 0.7)
      motionblur off
  # The red comes up behind her, grain by grain.
  rect 3400 3400 at 58f:
    fill radial(signal, signal 60%, alpha(signal, 0%), r=0%) -> radial(signal, signal 60%, alpha(signal, 0%), r=70%) ease depart over 5f
    grit 100% 3px
    pos mouth
  # At the end she is as large as the letter that takes over from her, and where that stands.
  group:  #herself
    pos 26% 592px
    pos 26% 592px -> 14% 50% ease soft over 5f at 64f
    scale 103% -> 110% ease linear over 64f -> 20% ease soft over 5f
    # She breathes: that is all there is to see at the end.
    sway pos 0px 4px every 40f
    group:
      use heat(0f, 1f, 58f)
      group:
        mask warmth
        use head
        # Her eye shuts in two steps. She is held by her middle, so half an eye has to be put back up to where the eye was.
        use eye(#3a3a3a) until 16f:
          pos 0px -80px at 14f
          scale 100% 50% at 14f
        use lid(#3a3a3a) at 16f
      ellipse 2300 2300 at 7f:  #warmth
        fill radial(white, white 55%, alpha(white, 0%), r=0%) -> radial(white, white 55%, alpha(white, 0%), r=70%) ease soft over 11f
        grit 100% 4px
        pos 222px -34px
      group:
        pos 330px 560px -> 230px -34px ease arrive over 9f
        rotate 22deg -> -6deg ease arrive over 9f
        use hand
    use outlines(signal) at 64f
    ellipse 2 2:  #mouth
      fill none
      pos 222px -34px
  text "until you hear yourself." at 18f:
    use small
    color white
    anchor 0% 50%
    pos 760px 540px
    each word:
      opacity 0% -> 100% over pick($i, 2f, 3f, 4f, 6f) at pick($i, 0f, 6f, 15f, 29f)
      pos 0px 14px -> 0px 0px ease arrive over pick($i, 5f, 6f, 8f, 10f) at pick($i, 0f, 6f, 15f, 29f)
    out fade 3f

# 7. Each picture turns black and shrinks to a letter: she does, and three things after her. The light of the next one grows
# behind each.
def letter(c, new):
  text c:
    weight 700
    size 130px
    color ink
    scale if(new, 230%, 100%) -> 100% ease arrive over 4f

def spell(n):
  each c, x in "H" -36%, "U" -12%, "S" 12%, "H" 36%:
    group:
      pos x 0%
      opacity if($i < n, 100%, 0%)
      use letter(c, $i == n - 1)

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
      use thing(cell) until 5f
      use thing(cell) at 5f:
        gradientmap light, light 16.5%, ink 18.5%, ink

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

# It lands at 7.5, 19.5, 28.5, 34.5 and 38.5 frames, every time less hard, and is still.
def settle(what):
  group:
    pos 0px -810px -> 0px 0px ease fall over 7.5f -> hold 1f -> 0px -300px ease toss over 5.5f -> 0px 0px ease fall over 5.5f -> hold 1f -> 0px -150px ease toss over 4f -> 0px 0px ease fall over 4f -> hold 1f -> 0px -62px ease toss over 2.5f -> 0px 0px ease fall over 2.5f -> hold 1f -> 0px -22px ease toss over 1.5f -> 0px 0px ease fall over 1.5f
    group:
      scale 100% -> 150% 58% over 0.5f -> hold 0.5f -> 100% ease arrive over 1.5f at 7.5f
      scale 100% -> 126% 80% over 0.5f -> hold 0.5f -> 100% ease arrive over 1.5f at 19.5f
      scale 100% -> 114% 88% over 0.5f -> hold 0.5f -> 100% ease arrive over 1.5f at 28.5f
      scale 100% -> 106% 94% over 0.5f -> hold 0.5f -> 100% ease arrive over 1.5f at 34.5f
      use what

# 8. The word stands. The ball falls into the middle of it, and what was a word is far apart and quiet. All that is left of
# the noise is a thin red line around each letter, which hums.
scene hush for 66f intent "quiet: almost nothing on much paper, until it begins again":
  bg sheet
  note "the word is there, for as long as it takes to say it" at 12f
  note "it is flung apart from where the ball lands" at 27f
  note "quiet: four small sounds, each kept in a loop" at 45f
  group:
    scale 100% -> 103% ease linear over 23f
    scale 103% -> 0% ease depart over 7f at 58f
    each c, x0, x, y, a in "H" -36% -31% -24% -20deg, "U" -12% -19% 29% 14deg, "S" 12% 17% -30% 8deg, "H" 36% 34% 17% -12deg:
      group:
        pos x0 0% -> x y ease arrive over 14f -> (x * 1.12) (y * 1.12) ease linear over 30f at 23f
        rotate 0deg -> (a * 9) ease arrive over 16f -> (a * 13) ease linear over 28f at 23f
        scale 100% -> 50% ease arrive over 14f at 23f
        use letter(c, $i == 3)
    each x, y, r in -40% 34% 9, 4% -40% 6, 27% -8% 9, -43% 4% 5, 12% 39% 7, -14% -12% 5, 42% -36% 7, -8% 14% 4:
      ellipse (r * 2) (r * 2) at 23f:
        fill ink
        pos 0px 0px -> x y ease arrive over 16f -> (x * 1.08) (y * 1.08) ease linear over 28f
    each x, y, w, h, a, when in -33% -26% 250 180 -20deg 28f, -20.5% 31% 190 250 14deg 31f, 18.3% -32% 260 190 8deg 34f, 36.6% 18.4% 210 230 -12deg 37f:
      ellipse w h at when:
        fill none
        stroke signal 7px
        dash 26px 17px
        wobble 14px 130px every 2f
        pos x y
        rotate a
        in draw 4f
  # The shadow is small and dark when the ball is down, wide and pale when it is up.
  ellipse 84 16 at 15f until 64f:
    fill ink
    blur 5px
    pos 50% (50% + 48px)
    opacity 0% -> 42% ease depart over 7.5f -> hold 1f -> 10% ease toss over 5.5f -> 42% ease fall over 5.5f -> hold 1f -> 20% ease toss over 4f -> 42% ease fall over 4f -> hold 1f -> 30% ease toss over 2.5f -> 42% ease fall over 2.5f
    scale 260% -> 80% ease depart over 7.5f -> hold 1f -> 200% ease toss over 5.5f -> 80% ease fall over 5.5f -> hold 1f -> 140% ease toss over 4f -> 80% ease fall over 4f -> hold 1f -> 110% ease toss over 2.5f -> 80% ease fall over 2.5f -> 100% ease soft over 6f
    out fade 5f
  # All of it goes into the ball, which is then as large as the first frame needs it.
  group at 15f:
    pos 50% (50% + 10px) -> 50% 50% ease soft over 9f at 40f
    scale 100% -> 130% ease soft over 9f at 41f
    use flight(settle)
