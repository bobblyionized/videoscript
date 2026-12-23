# Hush

Twenty seconds of type in space, 1440x1080 at 24 fps: "what if it all went quiet?" The big changes hide in a single loud frame, one word stays where it is while the world around it changes, and a ball of ink silences twelve noisy things.

```
node packages/media/dist/cli.js board examples/type/type.vs
node packages/media/dist/cli.js render examples/type/type.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | Three pictures in three frames. The blot in the first is what the last frame of the piece leaves there | `bg` that changes at once, elements `for 1f` |
| 0.1 s | The camera runs from word to word. A box is drawn round one, the next comes out of a block, and all of it breaks into dashes | `look w1 -> w2 -> w3`, places by name; `rect around w2` with `in draw`; `in uncover`; `pixelate` |
| 0.6 s | The question, small. A pen draws four strokes, and each is eaten from where it began | `each word stagger 5f`; a `trim` whose end runs first and whose start follows |
| 2 s | One red frame, and six noisy things burst out. The light closes to a pool, grain by grain | a loop that hands on the name of a part, `each thing, … in siren …, radio …` and `use thing`; a dark `rect` with a hole in it, a `radial` fill under `grit 100% 3px` |
| 3.5 s | One word is left | `color` under `each word`, by its number; a loop drawn by hand at `line2.3`, anew every other frame with `wobble … every 2f` |
| 4 s | The answer. Heat rises in a head, until it is a shadow on paper | a drawing in greys under a `gradientmap` whose colours come down from the white end; an orbit in two halves, behind the head and before it |
| 6.5 s | Twelve things in a ring. What the ball lands on lights up, jumps, and is black from then on | `ring … face camera` with a `tilt`; the ball's `pos` goes from name to name and rests for a frame on each; its tail is an `echo` that gets fainter and smaller; `tint paper` is the air before what is far back |
| 8.5 s | softer. slower. closer. Between them the ring is back, lower and nearer | one part for the way in; poses that change `at` a frame, without a move; `dof 7px focus thing.4` |
| 11.8 s | The ring turns its face to us and falls apart, and the ball finds the last five | `tilt` back to nothing; each thing's way is worked out from its angle |
| 14 s | The ball jumps into the lens, and that is the night. A hand, and the noise runs into its fingertip | circles and sparks with `pos tip`, a point that is in the hand's group |
| 16 s | Four letters take the places of three things | the light of the next scene grows behind each thing, a `radial` fill under `grit` |
| 17 s | Quiet. A ball falls into the word, and comes to rest. Then it begins again | `ease fall` and `ease toss`, a hit that lasts one frame, and one `scale` for all of it |

`objects.vs` has the twelve things, written as rows of letters under `pixels`. `figures.vs` has the head, the hand and what is in the inserts, as paths.

It was made as a study of the second and the third of the project's [references](../../docs/research/references/README.md): not of what those show, but of how each thing in them turns into the next.
