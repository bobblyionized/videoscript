# Baseline references: how the moves are timed

A second, closer pass over the five references on 2026-12-21, read frame by frame from the 1080p streams. `README.md` says what each piece is; this file says how its moves are built, with numbers, so a technique can be rebuilt with original content. Times are seconds into the post, read to the nearest frame (1/30 s for R5, 1/24 s for R1 and R2). Distances and angles are estimates from the picture.

## What all of them share

- **Something always carries over.** R5 has no cut at all: one thing shrinks to a point and the next grows out of the same point one or two frames later. R2 and R4 cut hard, but a glow, a colour, a shape or a word crosses the cut.
- **Moves are short and holds are shorter than they feel.** A big move takes 6 to 10 frames at 30 fps. A settled picture lasts 0.1 to 0.35 s in the fast parts. The only long holds are where a sentence has to be read.
- **Nothing stops dead.** While something is "still", it drifts, turns by a degree or two, or grows by one or two percent.
- **Entrances overlap the settling of what came before.** R5's caption fades in while its card is still rocking.
- **Small type on a lot of empty frame.** R2's sentences are about 3% of the frame's height. Size comes from the camera moving close, not from large type everywhere.
- **Two or three colours at a time**, with one accent that is used for one thing.

## R5, product cards (8.6 s, one background, no cuts)

| Time | What happens | How it moves |
|---|---|---|
| 0.03 to 0.80 | The mark grows from a point; ten small dots ring it | Mark 0 to 100% over 0.6 s with a small overshoot. The dots leave its edge at 0.2, reach their widest ring at 0.4 while turning about 90 degrees, and shrink back into the mark by 0.6, blurred into short arcs |
| 0.95 to 1.12 | The mark shrinks and fades | 100 to 45% in 5 frames, fading over the last three |
| 1.05 to 1.32 | Five letters fly in and make the word | They start one or two frames apart. Each comes from its **own** direction (far left, below, below, right, upper right), about a third of the word's width away, going from 0 to 100% opacity over 5 frames and landing in 8. The word passes 108% as a whole and comes back |
| 1.42 to 1.67 | The word shrinks to nothing | Accelerating: 7 frames, no fade |
| 1.72 to 2.05 | A 3D object grows from the same point | Tumbles about 60 degrees while growing; its parts spread apart as it lands. A faded mirror image stands under it |
| 2.05 to 2.55 | Hold | The object keeps turning slowly |
| 2.62 to 2.90 | A white card grows out of the object | It starts at 20% size, turned about +20 degrees; the object fades within 3 frames. The panel inside the card arrives with a soft edge, and the product grows inside it from 30% while spinning |
| 2.90 to 3.60 | The card rocks and settles | +20, 0, -6 (at 3.08), 0 (at 3.50), +1.5 (at 3.60) degrees: one spring with little damping. Its size comes down from 108 to 100% more slowly than it turns |
| 3.15 to 3.32 | Name and maker fade in | Over 5 frames, sliding a little from the right, while the card still rocks |
| 3.65 to 4.10 | The card grows into a tall portrait | The panel grows to cover the card, the caption fades, the product spins once, five swatches pop in 2 frames apart |
| 4.17 to 6.20 | Five colours | One every 0.53 s. The product turns a full turn in about 0.2 s and **changes colour while it is edge on**; the lower half of the card's gradient cross-fades to the new colour in the same time; then 0.33 s of hold |
| 6.23 to 6.60 | The card widens into a landscape layout | The product slides right while turning; six grey bars slide in from the left 1 frame apart; the swatches slide out and fade; a button slides in from the right |
| 6.83 to 7.10 | The tint leaves, the card grows by about 8% | One soft move |
| 7.37 to 7.70 | The way back | Bars and button leave the way they came, the card narrows around the product |
| 7.77 to 8.03 | The card shrinks to a point | Accelerating, 8 frames, then half a second of empty background before the loop |

**What it needs:** per-letter moves with a direction each; stagger; a ring; size, radius and gradient changes; a panel that clips; an object that turns in depth with a mirror image; a spring whose damping can be chosen; groups that rock as one.

## R2, editorial type in space (20.4 s, 24 fps)

- **The first second holds eight pictures.** Three frames, three pictures: a word scratched by hand on paper (0.00), solid red with the word in black, stretched up to the edge (0.04), solid yellow with the word between two dashed guides (0.08). Then type about a quarter of the frame high on paper, the thin guides now close to it; the camera slides word by word ("how", "do", "you", about 4 frames each). The second word fades in from grey (0.25), a box is drawn by hand around it (0.29), a solid block lies on the next one (0.33) and slides off it (0.38) until it is a cursor (0.42); for one frame the type turns to coarse pixels (0.54).
- **The type then shrinks to a small line** by turning into a row of blocks and dashes with an upright dashed cursor for 4 frames (0.58 to 0.71, another row in each) and coming back as the sentence, with a selection frame around it that has handles like the I of a text cursor.
- **Strokes live for about 0.3 s.** A signature draws itself on in 4 frames, then is eaten from its start in the next 4: the tail follows the head. A second copy, large and out of focus, passes in the foreground.
- **Words arrive one at a time** on the beat, 0.2 to 0.3 s apart, each fading in over 2 frames.
- **One-frame inserts mark the big changes.** At 2.0: solid red, the last word in black over the whole frame, a yellow four-point star and a white zigzag, all for one frame; shards and small objects fly out of it, blurred, from the next (2.08).
- **Light to dark without a cut** (2.1 to 3.8): a cyan four-point star grows in from the left edge while the paper's light shrinks to a round pool. Its edge is **grainy**, not smooth. One word of the sentence turns white where it is dark (3.5). The pool turns red-orange (3.75) with a loop drawn by hand on it and closes to a small glow within 4 frames, and the next scene is already dark (3.92).
- **Heat-map figures** come into focus over 0.4 s while their gradient shifts from violet through red to orange. Thin white arcs orbit for a few frames.
- **Dark to light** (5.6 to 6.3): the background fades up while the figure's gradient drains to grey, and the last word lands on the first white frame.
- **A ring of twelve pictures in space** (6.5 to 8.3): each stays upright and faces the camera while the ring turns. An ink ball hops from one to the next with a long blurred tail; whatever it hits glows orange and throws sparks for 0.2 s. The camera sinks until the ring is a line.
- **Every dark insert is entered the same way** (8.33, 9.90, 11.08), which is what makes three of them feel like a set:
  1. one frame of a very large shape in dark red noise, with the object squashed and blurred;
  2. two frames of white zigzags and red dashes shooting outward;
  3. a white block over the word, which narrows into a cursor and uncovers the word from left to right in about 5 frames;
  4. object and word come into focus by the eighth frame;
  5. on the next two beats the object snaps to a new pose in one frame, and its red shape snaps with it.
- **The four letters** (15.95 to 17.2): one object and one letter every 0.29 s. The object turns in from edge on in 3 frames and holds for 3. Then **a soft glow in the next scene's colour grows behind it and swallows the frame in 2 frames**, and the next object starts on that colour.
- **Loops that boil** (17.4 to 20.3): thin dashed red loops around scattered letters are redrawn about ten times a second. Letters drift slowly and turn. In the last 5 frames everything rushes to the centre, which is also the first frame.
- **Everywhere:** paper with fine grain and a slow uneven light, very soft vignette, a slight softness on small type, one red, one accent.

**What it needs:** text by word and by letter; block and cursor reveals; strokes whose tail follows their head, with a tapering width and a boil; depth of field and animated blur; grainy gradients; gradient maps; rings in space that face the camera; trails; bursts; single-frame inserts; pictures written as pixels; a paper texture; glows that become backgrounds.

## R1, the collage and its block scramble (24 fps)

The piece in the middle of the reel is two pairs of scenes: a wall of panels, then one large figure on white. The first pair takes 28 frames (0.000 to 1.168) and is shown twice, the second, in other colours, 37 (2.34 to 3.88). One frame is 0.0417 s.

**One panel becomes a wall of three (0.00 to 0.29).** One frame of the panel close and sharp, then the camera pulls back over 6 frames, soft from the second on, and is sharp again on the seventh. Nothing in the new panels is there from the start:

- wide diagonal stripes in two tones turn through them like light, for the whole of the way;
- an object turns in from edge on (0.08) and faces us after 4 frames, large, over the edge of its panel;
- a number comes digit by digit from the left, each as a dark box first; a word comes letter by letter (0.17 to 0.33);
- the figure's head stands out over the top edge of its panel, and so does the object. The frame is what they come out of.

Then the picture is held for 3 frames.

**The scramble (0.417 to 0.959, 14 frames).** What moves is one long strip: the old picture, three bars in the palette's colours, the new picture. It runs to the left through the frame, and each row of it is at another place on its way, the upper ones ahead.

| Frame | What stands there |
|---|---|
| 1 | One bar's edge at the right side, over the whole height, 4% wide |
| 2 | Three rows (about 7, 70 and 23% high). Two bars are in, 5 to 9% |
| 3 | Three rows (20, 47, 33%). The picture has gone 25, 13 and 9% to the left, soft from its own speed |
| 4 | Three rows (28, 34, 38%), gone 45, 28 and 17%. The bars are 20% wide each |
| 5, 6 | Eight to twelve rows, and blocks in them that are shifted again by themselves: the old picture on the left, bars and the new picture's white between. **Held for two frames** |
| 7 | Drawn anew, further on. The top of it is the new picture already |
| 8 | A third of the height is the new picture, the rest bars |
| 9 | **One frame in which every edge is torn**: rows a pixel or two high, each shifted by up to 8%, in a smooth noise |
| 10 | Three rows (25, 38, 37%) of the new picture, 25 to 50% too far right. To the left of it the bars, and between them a last piece of the old one |
| 11, 12 | Three rows (17, 50, 33%), 0 to 13% off. Held for two frames |
| 13 | Two rows. The upper 77% are in place, the lowest 10% off |
| 14 | In place, still soft |

**After it (0.96 to 1.13).** The picture gets sharp over 3 frames, and only then come the details: the word behind the figure letter by letter from the left, a second word in outlines line by line, the lines of the grid, dots of a print on the face (from 1.04). All of it drifts.

**The second scramble (3.05 to 3.71)** is the same at 17 frames. In its middle one colour fills the whole frame for 3 of them, with only a few small blocks at its edges: a rest before the new picture.

The captions of the tutorial say how it was made: three plain layers side by side with their position animated, a block scramble over them that cuts the picture into about four clean parts and whose rows get lower over time, digital damage from one frame on, and "a nice little touch", a wave with smooth noise, for a single frame.

**What it needs:** a scramble on the whole picture and on a group, with the number of rows, the shift, a seed and a redraw rate; bars; palettes; clipped panels; a word behind a figure; halftone.

## R4, silhouettes and lyrics (14.7 s)

The post was taken down before it could be read frame by frame like R1 and R2. What follows comes from two sheets of frames made earlier, one every 0.125 s and one every 0.129 s, so a time here is right to about 0.06 s, and something that lasts a single frame may be missing.

- **One composition, many palettes.** The same drawing is recoloured every 0.125 to 0.25 s on the beat (cyan, magenta, orange, lime). Few cuts change the drawing itself.
- **Figures are one flat colour** with a second, white or black, copy shifted a few pixels behind them. On accents the two swap.
- **Words come one at a time** in two faces, a high-contrast serif and a thin condensed italic, one dissolving through blur into the other in 3 frames.
- **Backgrounds** are concentric rings, halftone dots that grow across the frame, brush stripes, stars and star bursts, each in two tones of one colour.
- **A white rounded frame** never moves and holds it all together.

| Time | What happens | How it is done |
|---|---|---|
| 0.00 to 0.60 | One drawing: a large and a small figure, rings, four small aircraft. The first word pops in over the figure | Blue and white, pink on near black (0.25), orange and yellow (0.38); at last the figures themselves turn blue. All of it grows slowly |
| 0.75 to 1.00 | The next drawing, one figure from the waist up | The new colour comes over the old picture from the left with a torn edge. The figure is black, then white with a black copy behind it (0.88) |
| 1.13 to 1.90 | Pink, lime, pink, blue, crimson, 0.13 to 0.25 s each. The words add up one under the other, three and then two | The figure is black with a white copy again, and moves a little with each colour. Trails run through the picture |
| 2.00 to 2.42 | A word half as wide as the frame, in the other face, behind the figure | Letter by letter from the left out of a blur, in about 0.3 s. The background has no pattern any more. The figure turns white, then **into a shadow that lets the rest of the word be read through it** (75%, then 50%) |
| 2.50 to 2.63 | The next figure stands in front of the last one | Out of a blur, while the old one fades. Then for a moment the picture of 1.50 once more, sharp |
| 2.67 to 2.93 | Dark green. The next word, in the thin face, over the figure | Its pattern comes a moment later than the colour. At 2.88 **figure and word change places**: white on black, black on white |
| 3.00 to 3.25 | The figure is very near and out of focus, then small and far, then sharp | It stands in front of the word now and hides its middle |
| 3.32 | A picture without any colour, in dark greys | For at most three frames |
| 3.38 to 3.75 | Light blue. A word in the serif, black, letter by letter | The word before it stays behind it, white and out of focus. The figure steps to the right, turns white, and its black copy is now 8% of the width away |
| 3.84 to 4.38 | Yellow. The figure ten times, five from each side, mirrored, smallest in the middle | They come nearer all the time, until two are left. The next word is seen between them, as far as there is room |
| 4.48 to 4.75 | Pink. The two are larger than the frame and **go apart like a curtain** | The word is dark where they were in front of it, and turns white as they go |
| 4.87 to 5.13 | One question mark, two, three | One each 0.13 s, black serif on the word, which goes out of focus |
| 5.25 to 6.13 | A poster in lime: a white figure between an aircraft behind it and one in front | Out of focus for the first 0.2 s. Nothing is cut for 0.9 s: the head turns, and everything drifts, the nearer the faster |
| 6.25 to 7.88 | The next poster in grey, orange, light grey, black, grey, orange | 0.13 to 0.5 s each, one drawing. The shadow of what comes next already stands in the last one |
| 8.00 to 9.13 | One place in the middle, and always another aircraft in it: yellow, green, blue, yellow, pink | A new one every 0.13 to 0.38 s, all with their nose on one point, each a print in its own colour on grey, with a white copy. Four words add up at the left |
| 9.25 to 10.63 | A poster in blue | **1.4 s of rest.** Only drift, and rings that breathe |
| 10.75 to 11.75 | The middle once more, with the figure as twins, one black, one white | Yellow, pink, green, blue |
| 11.88 to 12.88 | A poster in crimson, the figure black before a white brush stroke | A second of rest |
| 13.00 to 14.38 | Hands grow from behind the figure, one after the other, until about ten stand there like a fan | One every 0.13 s. Everything can be seen through. Green, blue (13.63), a grey print (13.88) |
| 14.50 | The first picture comes in slanting strips | |

**Its rhythm.** In a fast part one thing changes every 0.13 to 0.25 s, and only one: the colours, or black and white, or a word, or what stands in the middle. After each fast part, of 5, 1.1 and 1.1 s, a poster stands for about a second and only drifts.

**What it needs:** palettes that can change as a whole; offset copies; ring, dot, stripe and burst generators; text dissolves; a frame that clips everything.
