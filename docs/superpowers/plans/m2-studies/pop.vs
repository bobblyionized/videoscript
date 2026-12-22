# Study of R4, one flat figure and many palettes. The drawing stays, the colours cut on the beat.
project "pop" 1440x1080 @60
palette back #00b6e8, pale #83def5, figure #12131a, edge white
tempo 128

def cat:
  path "M 380 650 C 500 690 590 610 560 520 C 540 462 470 480 484 536":
    fill none
    stroke figure 44px
    cap round
    pos 176px 210px
  path "M 170 20 L 205 78 C 235 66 285 66 315 78 L 350 20 C 368 70 372 110 362 150 C 352 196 330 214 318 230 C 380 290 420 380 420 500 C 420 610 372 690 260 690 C 148 690 100 610 100 500 C 100 380 140 290 202 230 C 190 214 168 196 158 150 C 148 110 152 70 170 20 Z":
    fill figure

# The second copy behind the figure is a shadow without any blur.
def shifted:
  shadow edge 0px 16px 12px

def serif:
  font "Instrument Serif"
  size 250px
  color white
  in focus 6f
  out focus 6f

def tall:
  font "Anton"
  size 300px
  color white
  in focus 6f
  out focus 6f

# Four palettes, one every half beat. On the last the figure and its edge change places.
scene rings for 1bar:
  bg rings(back, pale, gap=150px, phase=0) -> rings(back, pale, gap=150px, phase=3) ease linear
  palette every 0.5b:
    back #00b6e8, pale #83def5, figure #12131a, edge white
    back #ec2a8b, pale #ff8cc4
    back #ff7d1a, pale #ffbf7a
    back #9ad21f, pale #dcf78f, figure white, edge #12131a
  use cat:  #figure
    use shifted
    pos 63% 56%
    scale 112% -> 118% ease soft
  text "one" for 2b:
    use serif
    pos 27% 40%
  text "MORE" at 2b:
    use tall
    pos 27% 60%

scene night for 1bar:
  bg dots(back, pale, gap=54px, size=100%, angle=20deg, fade=100%)
  palette every 0.25b:
    back #16161d, pale #ec2a8b, figure white, edge #ec2a8b
    back #ec2a8b, pale #16161d, figure #16161d, edge white
  row gap -160px:
    repeat 3 stagger 0.5b:
      use cat:
        use shifted
        scale (70% + 25% * $i)
        in left 6f
  text "NIGHT" at 1b:
    use tall
    fit 1240px
    blend multiply
    pos 50% 78%

scene shout for 1bar:
  bg burst(back, pale, rays=26, turn=0deg) -> burst(back, pale, rays=26, turn=28deg) ease linear
  palette every 1b:
    back #ff7d1a, pale #ffd21a, figure #12131a, edge white
    back #7a4fd0, pale #b99bf5, figure white, edge #12131a
  grid 7 gap 60px:
    repeat 28:
      star 5 40 17:
        fill pale
        sway rotate 14deg every 1b
  use cat:
    use shifted
    pos 50% 60%
    scale 120%
    rotate -4deg
    rotate 5deg at 1b
    rotate -6deg at 2b
    rotate 3deg at 3b

# A frame that nothing moves.
rect 1440 1080 radius 70:  #frame
  fill none
  stroke white 72px
  fixed on
  zindex 9
