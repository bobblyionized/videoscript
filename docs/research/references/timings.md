# Baseline references: how the moves are timed

A second, closer pass over the five references on 2026-12-21, read frame by frame from the 1080p streams. `README.md` says what each piece is; this file says how its moves are built, with numbers, so a technique can be rebuilt with original content. Times are seconds into the post, read to the nearest frame (1/30 s for R5 and R1, 1/24 s for R2). Distances and angles are estimates from the picture.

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

## R1, the block scramble (0.43 to 0.97, 16 frames)

1. **0.43 to 0.57:** bars in the palette's four colours come in from the right as a stack about a third of the frame wide. The picture is already cut into 3 rows, each shifted sideways by its own amount.
2. **0.60 to 0.73:** the frame is cut into 6 to 9 rows of uneven height, each shifted by up to half the frame's width, with bars, the old picture and the first of the new one mixed. The pattern is **held for two frames, then drawn again**: it moves at 15 pictures a second inside a 30 fps video.
3. **0.77:** one frame in which the edges break into very thin rows, like torn paper.
4. **0.80 to 0.93:** the new picture is in place in 3 rows, then 2; the last row to arrive is the lowest. Bars are left only at the left edge.
5. **0.97 to 1.10:** a small settle, and the details come back one by one: dots over the figure, lines of the grid, letters of the word behind.

Between transitions, the camera pulls back from one panel to a wall of three over 0.3 s, soft at first and sharp when it lands.

**What it needs:** a scramble on the whole picture and on a group, with the number of rows, the shift, a seed and a redraw rate; bars; palettes; clipped panels; a word behind a figure; halftone.

## R4, silhouettes and lyrics (14.7 s)

- **One composition, many palettes.** The same drawing is recoloured every 0.125 to 0.25 s on the beat (cyan, magenta, orange, lime). Few cuts change the drawing itself.
- **Figures are one flat colour** with a second, white or black, copy shifted a few pixels behind them. On accents the two swap.
- **Words come one at a time** in two faces, a high-contrast serif and a thin condensed italic, one dissolving through blur into the other in 3 frames.
- **Backgrounds** are concentric rings, halftone dots that grow across the frame, brush stripes, stars and star bursts, each in two tones of one colour.
- **A white rounded frame** never moves and holds it all together.

**What it needs:** palettes that can change as a whole; offset copies; ring, dot, stripe and burst generators; text dissolves; a frame that clips everything.
