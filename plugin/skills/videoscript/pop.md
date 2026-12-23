# Pop

For a lyric, a slogan, a joke, a title for somebody's song or show: flat figures in loud colours, a word on every beat, and something new two or three times a second. No picture is on its own long enough to be studied, and every one of them would make a good poster. 24 pictures a second.

## The plan of one

| Part | At 160 beats a minute, 9 frames a beat | What happens |
|---|---|---|
| The figure | 4 to 5 beats | one drawing, large. Its colours change on every beat or twice in one |
| The first words | 2 beats | a torn edge runs through and takes the picture with it; words stand one under the other |
| Close | 1 to 2 beats each | the same figure from near, from the side, from above; one word on each |
| A crowd, a wall, a flight | 2 beats | many of them, and the camera goes through |
| The thing | 3 to 7 beats | an object the words are about, as an old print, other colours on every beat |
| Wide | 3 beats | the figure and the thing in one place: now it has a story |
| The last word | 4 to 5 beats | something closes over the picture, stripes, paws, a curtain, and the first picture is behind it |

Ten to fifteen seconds, twelve to eighteen pictures. The words go with the voice: each arrives a frame or two before it is heard, and stays until the next line.

## In numbers

- **Something changes every 6 to 9 frames,** the colours at least. The longest rest is one beat, and in it the figure breathes, `step 8fps` with a small `wiggle`.
- **Three colours and black or white** in one picture. They are named by what they do, `back ring figure eye word`, so one line of `palette` gives the next set.
- **The figure is flat:** one colour, one more for the eyes, a hard shadow in white or black, 10 to 16 px away.
- **The type** is Anton, 190 to 230 px in a frame of 1080, hollow or full, never small. Three to five words are the most there is at once.
- **Printed things** are drawn in greys: `halftone 9px 45deg`, `gradientmap night, lime`, and a hard copy as a shadow.
- **All cuts are hard** and on the beat. What runs over the picture instead is a torn edge or stripes, 3 to 6 frames.

## A whole one

```vs
# "Who woke the owl?" Flat figures, colours by role, and something new on every third of a beat.
project "owl" 1440x1080 @24
palette night #0c0a16, snow #fbf7ee, sky #1f9dff, rose #ff3d9a, tang #ff9a12, sun #ffd21f, lime #a4e019, ash #8b8a86
palette back sky, ring snow, bird night, rim snow, eye sun, word snow, tone sun
tempo 160
seed 3

# White, with round corners, and there from the first frame to the last.
rect 1440 1080 radius 70:
  fill none
  stroke snow 72px
  fixed on
  zindex 9

# One flat colour, and one for what is seen in it.
def owl(look = 0px, wide = 74px):
  path "M -250 -330 C -190 -300 -120 -292 0 -292 C 120 -292 190 -300 250 -330 C 262 -250 262 -200 250 -150 C 300 0 300 230 170 380 C 110 440 -110 440 -170 380 C -300 230 -300 0 -250 -150 C -262 -200 -262 -250 -250 -330 Z":
    anchor origin
    fill bird
  each side in -1, 1:
    ellipse 214 214:
      fill eye
      pos (side * 116px) -130px
    ellipse wide wide:
      fill bird
      pos (side * 116px + look) -130px
  poly 3 44:
    fill eye
    rotate 180deg
    pos 0px -30px

def said(what, line):
  text what:
    font "Anton"
    size 200px
    color back
    stroke word 7px
    shadow night 0px 9px 5px
    anchor 0% 50%
    pos -590px (-320px + line * 222px)

# Greys in, ink and paper out, with a hard copy beside it.
def print(pitch = 9px):
  halftone pitch 45deg
  gradientmap night, tone
  shadow snow 0px 16px 10px

def clock:
  each side in -1, 1:
    ellipse 190 150:
      fill linear(#e8e8e8, #4a4a4a, 60deg)
      rotate (side * 34deg)
      pos (side * 165px) -300px
    rect 44 150 radius 20:
      fill #2a2a2a
      rotate (side * -30deg)
      pos (side * 170px) 300px
  ellipse 620 620:
    fill linear(#f4f4f4, #2c2c2c, 60deg)
  ellipse 490 490:
    fill radial(white, #c8c8c8, x=36%, y=30%)
  repeat 12:
    group:
      rotate ($i * 30deg)
      rect 14 46:
        fill black
        pos 0px -205px
  line 0 0 0 -160:
    stroke black 22px
    cap round
    anchor 50% 100%
    pos 0px 0px
  line 0 0 110 0:
    stroke black 22px
    cap round
    anchor 0% 50%
    pos 0px 0px

let rip = "M -1700 -700 L 6 -700 L 40 -610 L 4 -540 L 62 -450 L 20 -390 L 74 -300 L 30 -210 L 88 -130 L 40 -60 L 66 40 L 10 120 L 58 210 L 16 290 L 70 380 L 24 460 L 52 560 L 0 640 L 20 700 L -1700 700 Z"

scene branch for 4b intent "one drawing, three sets of colours, and then it is near":
  palette back night, ring rose, bird rose, rim night, eye night at 6f
  palette back tang, ring sun, bird night, rim snow, eye snow at 12f
  palette back lime, ring snow, eye lime at 18f
  palette bird snow, rim night, eye night at 24f
  palette back rose, bird night, rim snow, eye rose at 30f
  bg back
  zoom 100% -> 108% ease linear
  group until 21f:
    ellipse 1500 1500:
      fill rings(alpha(ring, 0%), ring, gap=220px, width=40%)
      pos 220px -120px
    group:
      shadow rim 0px 16px 10px
      rect 1800 60:
        fill bird
        rotate -5deg
        pos 0px 330px
      use owl:
        pos -230px 40px
        scale 88%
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
    group:
      pos 390px 330px
      scale 200%
      step 8fps
      wiggle pos 14px 10px every 4f
      shadow rim 0px 9px 6px
      use owl(look=-22px)
  path rip at 18f:  #torn
    anchor origin
    wobble 16px 34px
    motionblur off
    pos 180px 50% -> 1620px 50% ease linear over 3f
  each what, i in "who" 0, "woke" 1, "the" 2:
    use said(what, i) at (21f + i * 4f)

scene loud for 2b intent "bird and word change places":
  palette back sky, ring snow, bird night, eye snow, word snow
  palette bird snow, eye night, word night at 9f
  bg back
  rect 1700 1300:
    fill burst(alpha(ring, 0%), alpha(ring, 40%), rays=26, turn=0deg) -> burst(alpha(ring, 0%), alpha(ring, 40%), rays=26, turn=14deg) ease linear
  use owl(wide=120px):
    pos 50% 46%
    scale 132% -> 140% ease linear
  text "OWL?":
    font "Anton"
    size 440px
    color word
    shadow back 0px 14px 9px
    pos 50% 74%
    each letter:
      in pop 4f at ($i * 1f)

scene thing for 3b intent "one place, one thing, another print of it on every beat":
  palette back ash, tone sun
  palette tone lime at 9f
  palette tone rose at 18f
  bg back
  each what, i in "it" 0, "was" 1, "time" 2:
    use said(what, i) at (i * 9f)
  use clock:
    pos 68% 52%
    scale 100% -> 104% ease linear over 9f
    scale 150% -> 156% ease linear over 9f at 9f
    scale 100% -> 104% ease linear over 9f at 18f
    wiggle rotate 5deg every 2f
    use print
```

What to look at in it:

- **Colours are roles.** The owl is drawn once, in `bird` and `eye`. Six lines of `palette` make six pictures of it, and in one of them bird and eye have changed places.
- **The torn edge** is one path, used twice: in white, a little ahead, as the core of the paper, and as the `mask` of what comes. `wobble` tears it, `motionblur off` keeps it sharp.
- **The near owl lives** although it does nothing: eight drawings a second, each a few pixels from the last.
- **One clock, three prints.** Its colour, its size and its lean change on the beat; the drawing is the same.

## More moves

**Through a crowd.** Rows of figures one behind the other, every second row a little to the side, and the camera goes through the gap in the middle at an even speed. Each figure has its shadow for itself: that of a group around all of them would grow as the camera comes near.

```vs-scene
palette back lime, bird night, rim snow, eye snow
bg back
look 720px 540px 0px -> 720px 540px 5200px ease linear over 60f
repeat 9 as row_of:
  repeat 4:
    group:
      pos (720px + ($i - 1.5) * 960px + (mod($row_of, 2) - 0.5) * 300px) 640px (5600px - $row_of * 700px)
      scale rand(84%, 108%)
      shadow rim 0px 12px 8px
      use owl(look=rand(-24px, 24px))
```

**It closes.** Stripes grow until they are the picture. What is in the group they are the mask of can be anything: a colour, or the whole of the next picture.

```vs-scene
palette back rose, bird night, eye snow, rim snow
bg back
use owl
group at 10f:
  mask bars
  rect 1500 1140:
    fill night
rect 2100 2100 at 10f:  #bars
  fill stripes(alpha(white, 0%), white, gap=150px, width=0%, angle=24deg) -> stripes(alpha(white, 0%), white, gap=150px, width=100%, angle=24deg) ease pro over 14f
```

**Arms, paws, leaves, rays** that open like a fan. Each starts where its neighbour is and goes on slowly when it has arrived.

```vs-scene
palette back tang, rim snow
bg back
repeat 9:
  group at ($i * 1f):
    zindex (0 - $i)
    rotate ((max($i, 1) - 1) * 40deg) -> ($i * 40deg) ease arrive over 5f -> ($i * 40deg + 9deg) ease linear
    shadow rim 0px 10px 6px
    rect 190 640 radius 95:
      fill night
      pos 0px -560px
    each x, y in -52px -300px, 0px -326px, 52px -300px:
      ellipse 44 56:
        fill rose
        pos x y
```

**The words ride on a moving picture:** `fixed on`, so that they do not see the camera, and in a colour that nothing behind them has. A dark word on dark figures is gone, whatever outline it has: turn it light, or move the figures aside.

## Where it goes wrong

- **It could be anybody's.** The figure is a silhouette out of a drawer. Give it one thing that is wrong: eyes too large, a tail too long, a tooth.
- **The words cannot be read,** because figure and letters are of one colour. Look at each picture small, and say the word.
- **Every picture has the figure in the middle, at the same size.** Near, far, cut off, from behind, many, only the eyes.
- **It rests.** Look at each frame of one beat: two that are the same are one too many.
- **The printed thing is mud.** Dots need greys with a light side and a dark side, and an object that is drawn large. The larger it is, the finer the dots, in proportion.
- **The wild part is all of it.** Two quiet beats, one figure on one colour, make the next six loud.
