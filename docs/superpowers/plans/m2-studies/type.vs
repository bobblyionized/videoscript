# Study of R2 and R3, editorial type in space. Paper and ink, one red, small type
# on a lot of empty frame, and a camera that goes from word to word.
project "type" 1440x1080 @60
palette ink #141414, paper #efece4, signal #f0391d, sun #ffc21a, ice #35c4ff
tempo 100
seed 4
vignette 14%
grain 4%

def small:
  weight 500
  size 54px
  color ink
  tracking -1px

def sign:
  path "M 0 120 C 60 -40 130 -30 120 60 C 112 140 60 150 78 70 C 100 -20 210 -10 200 70 C 194 120 250 130 280 60 C 300 10 340 20 330 70 C 322 120 380 110 430 40":
    fill none
    stroke signal 9px
    cap round
    taper 10% 35%
    trim 0% 0% -> 0% 100% ease soft over 10f -> hold 4f -> 100% 100% ease soft over 10f

# Every dark insert is entered the same way. That makes three of them a set.
def insert(word):
  rect 3000 1300 for 2f:
    fill noise(#4a0a05, #1c0302, size=90px)
    rotate -24deg
  burst 16 260 900 at 2f for 6f:
    stroke signal 10px
    dash 60px 40px
    trim 0% 0% -> 0% 100% over 3f -> 100% 100% over 3f
  group at 2f:  #fork
    pos 50% 40%
    blur 40px -> 0px ease arrive over 14f
    gradientmap #1b0a3a, #d3202a, #ff7a1a, #ffe27a
    rotate 8deg
    rotate -14deg at 1b
    rotate 5deg at 2b
    path "M -90 -260 L -90 -20 C -90 100 90 100 90 -20 L 90 -260 M 0 70 L 0 300":  #shape
      fill none
      stroke white 46px
      cap round
    rect 420 760:
      fill radial(white, #6a6a6a, black, x=50%, y=78%, r=80%)
      mask shape
  text word at 4f:
    use small
    color paper
    pos 50% 80%
    in uncover white 10f

scene blink for 2f:
  bg sun

# 1. Huge type between guides. The camera jumps from word to word.
scene hook for 64f:
  bg paper(paper, amount=45%)
  text "nobody needs more *noise*":  #huge
    size 620px
    weight 800
    color ink
    tracking -24px
    pixelate 44px at 58f
    em:
      in cover signal 16f at 44f
  repeat 2:
    line -4000 0 8000 0:
      stroke ink 3px
      dash 26px 18px
      pos 50% (28% + $i * 44%)
  rect around huge.2 30px at 16f:
    fill none
    stroke signal 12px
    wobble 7px
    in draw 10f
  look huge.1 -> huge.2 ease pro over 8f -> hold 8f -> huge.3 ease pro over 8f -> hold 8f -> huge.4 ease pro over 8f at 8f

# 2. The line breaks into blocks, three pictures long, and comes back small.
scene blocks for 15f:
  bg paper(paper, amount=45%)
  repeat 3 stagger 5f for 5f:
    row gap 14px:
      repeat 9:
        rect rand(20, 130) pick(floor(rand(0, 3)), 44, 44, 8):
          fill ink

scene settle for 2.4s:
  bg paper(paper, amount=45%)
  panel hug 34px 24px:  #select
    clip off
    stroke ice 3px
    text "nobody needs more noise":  #line
      use small
    each v, h in top left, top right, bottom left, bottom right:
      rect 14 14:
        pin v h -7px
        fill white
        stroke ice 3px
  use sign at 24f for 24f:
    pos 58% 60%
  use sign at 26f for 24f:
    pos 34% 66% -700px
    scale 300%
    blur 30px
  zoom 100% -> 104% ease soft

# 3. Light to dark without a cut: the paper shrinks to a pool with a grainy edge.
scene dusk for 2.6s:
  bg ink
  group:  #pool
    grit 100%
    ellipse 3600 3600:
      fill radial(paper 0%, paper 55%, alpha(paper, 0%) 100%) -> radial(signal 0%, signal 55%, alpha(signal, 0%) 100%) ease soft over 40f at 60f
      scale 100% -> 0% ease pro over 100f at 20f
  star 4 420 110:
    fill ice
    glow 90px 80% ice
    pos -20% 44% -> 24% 44% ease pro over 40f
    rotate -40deg -> 0deg ease pro over 40f
    out grow 14f at 70f
  text "so we stopped talking" at 50f:
    use small
    color paper
    in fade 5f by word stagger 0.5b

# 4. A ring of cards that stand in space and face the camera. The ball hops along it.
scene wheel for 3.2s:
  bg ink
  dof 22px
  orbit 0deg 28deg -> 0deg 3deg ease soft
  ring 820px face camera:  #wheel
    tilt 90deg 0deg
    turn 0deg -> 80deg ease soft
    repeat 10:  #card
      panel 250 320 radius 18:
        fill mix(#2a2a30, #4a4a55, $t)
        text pad($i + 1, 2):
          font "JetBrains Mono"
          size 64px
          color paper
  ellipse 74 74:  #ball
    fill paper
    echo 6 every 2f fade 80%
    pos card.1 -> card.3 ease pro over 16f -> hold 14f -> card.6 ease pro over 16f -> hold 14f -> card.4 ease pro over 16f at 20f
  each stop, when in card.3 36f, card.6 66f, card.4 96f:
    burst 9 60 150 at when for 14f:
      stroke sun 6px
      cap round
      pos stop
      trim 0% 0% -> 0% 100% over 5f -> 100% 100% over 7f

scene less for 3b:
  bg #120303
  use insert("less.")
scene slower for 3b:
  bg #120303
  use insert("slower.")
scene closer for 3b:
  bg #120303
  use insert("closer.")

# 5. One letter every 17 frames. The next scene's light swallows the frame.
scene h1 for 17f:
  bg signal
  text "h":
    size 760px
    color paper
    in flip 8f
scene u for 17f transition glow sun 6f:
  bg sun
  text "u":
    size 760px
    color ink
    in flip 8f
scene s for 17f transition glow ice 6f:
  bg ice
  text "s":
    size 760px
    color ink
    in flip 8f
scene h2 for 17f transition glow ink 6f:
  bg ink
  text "h":
    size 760px
    color paper
    in flip 8f

# 6. Loops that are drawn again ten times a second. At the end everything goes to the middle.
scene hush for 3s transition glow paper 6f:
  bg paper(paper, amount=45%)
  group:  #all
    scale 100% -> 0% ease depart over 12f at end-12f
    each c, x, y in "h" -29% -18%, "u" -8% 14%, "s" 12% -12%, "h" 31% 16%:
      text c:
        font "Instrument Serif"
        size 260px
        color ink
        pos x y
        wiggle pos 16px 16px every 1.5s
        sway rotate 5deg every 2.6s
      ellipse rand(260, 380) rand(220, 320):
        fill none
        stroke signal 5px
        dash 30px 18px
        wobble 16px 140px every 6f
        pos x y
