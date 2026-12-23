# From a reference to a piece

The user shows you a video, a picture or a link and wants something like it. Take it apart until you could draw it, and then make another piece with the same moves.

## What to take

| Take | Leave |
|---|---|
| how one picture becomes the next | its footage, photographs, drawings and figures |
| the timing, frame by frame | its words, names, logos and marks |
| how much is seen at once, and how large it is | its subject in its colours: change one of the two at least, better both |
| the jobs that colour, type and texture have in it | its sound |
| the level of finish | whatever would let a viewer take yours for theirs |

Name in the concept what each move comes from. When the user asks for the same thing again, make it with a subject of their own, and say so.

## Seeing it

- **A file.** Give it to `vs_sheet` like a script. With the pictures it says in words where the cuts are, where the picture rests, how much of it changes on every frame, and what its colours are. Look in this order:

  ```text
  file: "ref.mp4", count: 36                           all of it
  file: "ref.mp4", from: "96f", to: "120f", count: 24  every frame around each cut and each fast move
  file: "ref.mp4", at: ["105f"]                        one frame, large: edges, letters, texture
  ```
- **A link.** No tool of this plugin opens one. If you have a browser and the page plays there, step through it. Otherwise ask for the file, or for a screen recording of it.
- **Neither.** Say that you have not seen it, and ask for three pictures and one sentence about each. Never take apart what you only remember.

Its frame rate matters. Much of what feels like handwork is 24 pictures a second, or 12, and nothing you change later brings that back: put it into the `project` line.

## Writing it down

One row for everything that happens, in frames. This is the whole of the work, and the rest is typing:

| Frames | What is seen | How it moves | Lines |
|---|---|---|---|
| 0 to 7 | close on one word, then a wall of three posters | the camera backs off, out of focus from the 2nd to the 6th, sharp on the 7th | `zoom 330% -> 100% ease pro over 6f` and `blur 0px -> 16px over 1f -> hold 4f -> 0px over 1f` |
| 7 to 22 | three stickers | each turns in from its edge, 2 frames after the last; then a box types its digits | `in flip 5f ease linear`, then `in uncover ink 2f by letter stagger 2f` |
| 7 to 32 | light on the wall | broad stripes swing over it, fast, then slowly | `stripes(…)` whose angle and phase move |
| 33 to 46 | the next poster | one strip, old, bars, new; a new picture every 50 ms, torn on the 9th | a `scramble` of 14 frames |

Ask of every stretch:

- What is seen first, and how much of the frame does it take?
- What is still there from the picture before?
- When is the change largest: at the start of the move (it arrives), in the middle (it goes from one place to another) or at the end (it leaves)?
- How long does it rest, and what goes on moving in that time?
- How many sizes of type are there, how many colours, and what is the job of each?
- What is on its surface: grain, print, light, a hard edge or a soft one?
- What would you miss if it were gone? That is the row to spend your time on.

## Reading an easing

Take one thing and measure where it is on each frame of its move. Each step, as a share of the whole way in percent, is one of these. They are for a move of 12 frames; for another length look at how far it is after a quarter, a half and three quarters of the time.

| | The steps | After ¼, ½, ¾ | What it says |
|---|---|---|---|
| `linear` | 8 8 8 8 8 8 8 8 8 8 8 8 | 25 50 75 | a machine, or a drift |
| `soft` | 2 5 8 10 12 13 13 12 10 8 5 2 | 14 50 86 | breathing |
| `pro` | 0 2 3 6 12 27 27 12 6 3 2 0 | 5 50 95 | from place to place, with force |
| `snap` | 0 1 2 5 9 32 32 9 5 2 1 0 | 4 50 96 | a switch |
| `arriveSoft` | 34 25 17 10 6 3 2 1 1 0 0 0 | 76 96 100 | it comes in |
| `arrive` | 43 26 14 8 4 3 1 1 0 0 0 0 | 83 97 100 | it is thrown in |
| `depart` | 0 0 0 0 1 1 3 4 8 14 26 43 | 0 3 17 | it leaves |
| `m3Exit` | 0 1 2 3 4 5 6 8 10 14 18 27 | 4 15 41 | it leaves, and can be seen leaving |
| `pop` | 34 27 20 14 9 4 1 -1 -3 -3 -2 -1 | 82 109 106 | it goes past its end and comes back |
| `spring.stiff` | 23 37 27 13 4 -1 -2 -2 -1 0 0 0 | 88 104 100 | it has weight |
| `spring.default` | 11 21 20 15 11 8 5 3 2 1 1 1 | 52 86 97 | it is large, and settles |
| `toss`, then `fall` | 16 15 13 12 10 9 8 6 5 3 2 1, and back | 44 75 94, then 6 25 56 | thrown up, and down again |

- Pairs or threes of equal frames: it is drawn 12 or 8 times a second, `step 12fps`.
- The smear of something fast is half as long as its way from one frame to the next, and fades out at both ends, as with a camera. If it is longer in the reference, it is a `blur` or an `echo`.
- A move that never quite ends has a second, slow step: `scale 90% -> 100% ease arrive over 14f -> 103% ease linear`.

## What you see, and the lines that make it

**Coming, going, changing**

| You see | Write |
|---|---|
| letters that fly in from sides of their own | `in scatter 8f by letter stagger 1f` |
| a line that comes up word by word | `in rise by word stagger 3f` |
| a block that runs over a word and leaves it there | `in cover sun 12f` |
| a box that types | `in uncover ink 2f by letter stagger 2f` |
| letters that look for themselves | `decode 24f` |
| a sticker, a card, a sign turning in from its edge | `in flip 5f ease linear` |
| one thing turning into another | turn the first edge on, `tilt 0deg 0deg -> 0deg 88deg ease depart over 5f`, and let the second go on from there, `tilt 0deg 96deg -> 0deg 380deg ease arrive over 24f` |
| the same picture in other colours, at once | `palette sun #ff5b2e at hit` in the scene |
| something else for one frame | `rect 1080 1920 at hit for 1f` |
| a number that runs, a clock | `count 600 -> 0 ease linear over 24f` in a text with `{}` or `{:}` |
| a shape that grows until it is the picture | `size 760px 1040px -> 100% 100% ease pro over 18f` on a `panel` |

**Type**

| You see | Write |
|---|---|
| hollow letters | `color alpha(ink, 0%)` and `stroke ink 3px`, in Anton or Instrument Serif |
| one word of the line in another face | stars around it and an `em:` block |
| a mark under a word, or round it | `line under title.2 14px`, `ellipse around title.2 30px 20px`, each with `in draw 8f` |
| words that lie apart in space, and come together from one side | a `pos` with a Z for each in `each word:`, and `orbit 0deg 0deg -> -14deg 6deg ease pro` |
| small type on much paper | `size 46px`, and nothing else in the frame |
| type that fills the frame and is cut off by it | `size 640px`, with the `pos` near an edge |
| a letter that is a thing | a `row` with an empty `rect` in the letter's place, and the thing on top of it |
| dark words where the picture is light, light where it is dark | the word twice, one in each colour, the light one with `mask card` and the dark one with `mask card invert` |

**Camera**

| You see | Write |
|---|---|
| a picture that is never quite still | `zoom 100% -> 104% ease linear` |
| from word to word | `look title.1 -> title.2 ease pro over 20f` |
| near things soft, or far ones | `dof 14px focus card` |
| a flight through a crowd | `look 540px 960px 0px -> 540px 960px 5300px ease linear`, and things at many depths |
| a picture that leans as it goes | `roll -4deg -> 0deg ease arrive over 14f` |
| a hand that holds the camera | `wiggle look 8px 6px every 1s` |
| a hit | `flash sun 4f at hit`, or `zoom 100% -> 106% ease arrive over 3f -> 100% ease soft over 12f at hit` |

**Colour and light**

| You see | Write |
|---|---|
| a heat map | greys, and `gradientmap ink, #ff3d2e 35%, sun 70%, white` over them |
| light around a thing | `glow 60px 80% sun`; on paper it is a tint |
| light with sand in it | a `radial` that ends in none of its colour, and `grit 60%` |
| the light goes, and one word is left | a dark `rect` over all with a `radial` hole in it that closes, `grit 100% 3px` |
| the sun on a wall | `fill stripes(alpha(white, 0%), alpha(white, 24%), gap=430px, angle=64deg)`, turning |
| rays, rings, waves | `fill burst(ink, sun, rays=26)`, `fill rings(ink, sun, gap=220px)`, with a `turn` or a `phase` that moves |
| far things paler than near ones | `tint paper 40%`, more for each step away |

**Surface**

| You see | Write |
|---|---|
| a photograph in a newspaper | greys, `halftone 9px 45deg`, then `gradientmap ink, paper` |
| a second colour that was not quite in register | `shadow sun 0px 16px 10px`, without blur |
| a copy of a copy | `threshold 50% ink paper` |
| paper | `fill paper(paper, amount=60%)` |
| torn paper | a path with a jagged side as a `mask`, `wobble 16px 34px` and `motionblur off` on it, and the same path in white a little ahead |
| a screen from long ago | a picture drawn in `pixels`, or `pixelate 24px` on what is there |
| a picture that breaks up | `scramble 9 60px`, `rgbsplit 8px`, `displace 12px 40px every 2f` |
| film | `grain 5%`, `vignette 8%` |

**From one picture to the next**

| You see | Write |
|---|---|
| a hard cut that does not hurt | the same place, size and colour on both sides of it. No transition |
| rows of the old, bars of colour, rows of the new | `transition scramble 36f rows 9 bars sun, sea`, `transition scramble 90deg 36f` when it falls |
| light that swallows the picture | `transition glow sun 6f` |
| a rush forward | `transition zoom 16f` |
| a sheet that runs over it | `transition wipe 90deg 12f`, or a `mask` with a torn side |

**Things**

| You see | Write |
|---|---|
| a round body that turns | discs one behind the other in a loop, `repeat 18:`, all with one gradient |
| a flat thing with a thick edge | the same shape six times, `pos 0px 0px ($i * -6px)` |
| it floats, it lands | two shadows, a wide soft one and a tight one, and the wide one follows its height |
| a polished floor | `reflect 10px 30%` |
| pictures on a wheel | `ring 420 face camera:` with a `turn 0deg -> 360deg ease linear` and a `tilt` |
| a tail of light | `echo 30 every 0.1f fade 100% taper 80%` on a copy under the thing |
| a swarm, a crowd, confetti | a loop with `rand(-400px, 400px)` for every place, size and turn, and a `seed` |

**Drawn by hand**

| You see | Write |
|---|---|
| a line that boils | `wobble 7px 80px every 2f` |
| a stroke of a pen | `taper 0% 30%`, `cap round`, `in draw 8f` |
| a drawing with few pictures a second | `step 12fps`; a figure at rest `step 8fps` with `wiggle pos 14px 10px every 1s` |
| a dry brush | 20 or 30 thin lines in a loop, each with its own length, `taper 5% 40%` |

## Side by side

1. Render a draft and look at yours on the same frames as the reference. One sheet of each, one after the other.
2. Compare how much changes on every frame. Where theirs has a peak and yours has none, an accent is missing. Where yours rests longer, cut the rest.
3. Go down your table and write `yes` or `partly` next to each row, and for `partly` what is missing. Mend those rows.
4. If you can start another agent, give it both videos and the table, nothing of what you think of it, and ask for the three things that set yours apart from the reference. It sees what you have stopped seeing. Then mend, and ask a new one.

What is missing in a first version is nearly always the same. In this order: speed that has contrast, something that goes on in every rest, one thing that is really large, light and texture on the surfaces, and a next thing that begins before the last one has ended.
