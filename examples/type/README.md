# Hush

Twenty-two seconds of type in space, 1440x1080 at 24 fps: "what if it all went quiet?" It does what it says: it is loud up to one red frame at 8 s, and from there every beat is farther from the one before it. Red is sound: the light of a blow, a wave, a string, and at the end a thin line that hums. A scene hands something on to the next: a word that stays where it is, a clock in an ear, the waves of a bell, the arm of a metronome, a string, a woman who turns into a letter.

```
node packages/media/dist/cli.js board examples/type/type.vs
node packages/media/dist/cli.js render examples/type/type.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | Three pictures in three frames. The ball in the first is what the last frame of the piece leaves there, and it holds the H together | `bg` that changes at once, elements `for 1f`; a stroke of a dry brush is a core and seven hairs, each with a `taper`, a `dash` and a `trim` of its own |
| 0.1 s | The camera runs from word to word. A box is drawn round one, the next comes out of a block, and all of it breaks into dashes | `look w1 -> w2 -> w3`, places by name; `rect around w2` with `in draw`; `in uncover`; `pixelate` |
| 0.8 s | The question, small. A pen draws four strokes, and each is eaten from where it began | `each word stagger 5f`; a `trim` whose end runs first and whose start follows |
| 2 s | One red frame, and six noisy things burst out. The light closes to a pool, grain by grain | a loop that hands on the name of a part, `each thing, … in siren …, radio …` and `use thing`; a dark `rect` with a hole in it, a `radial` fill under `grit 100% 4px`, which stands still, so that only its edge moves through the grains |
| 3.5 s | Red eats the light from its rim, and one word is left | the same `radial`, whose `r` goes to nothing; `color` under `each word`, by its number; a loop drawn by hand at `line2.3`, anew every other frame with `wobble … every 2f` |
| 4 s | The answer. Heat rises in a head, until it is a shadow on paper. The camera goes into its ear, where a clock is | a drawing in greys under a `gradientmap` whose colours come down from the white end; an orbit in two halves, behind the head and before it; `look` at an `ellipse` that nobody sees |
| 6.4 s | Twelve things in a ring. What the ball lands on lights up, jumps, and is black from then on. The last of six blows is the loudest | `ring … face camera` with a `tilt`; a second `gradientmap` turns the dark lines of a drawing into paper and all the rest into one colour; the light is a `radial` under `grit` |
| 8.6 s | The ring sinks to a line. Then softer. slower. closer. Between them the ring is back, lower and nearer | a `radius` that grows while the `tilt` closes, so that nothing piles up at the two ends; one part for the way in; poses that change `at` a frame, without a move; `dof 7px focus thing.4`; what goes over a cut is an element of its own, `fixed on` |
| 12.5 s | The ring turns its face to us and falls apart, and the ball finds the last five. Each goes in its own way, and the sound of the last goes into the ball | `tilt` back to nothing; each thing's way is worked out from its angle; the loop hands on a second part, `use fate(thing, hit)`; the light of the last blow is the same `radial`, with a `scale` that goes to nothing |
| 15.2 s | The ball is the night. A finger comes up in it, and where it touches her lips its heat goes out into her face. What is left of the noise comes to it, ring by ring | the same head under a `mask`: a `radial` that grows from her mouth, under `grit`; an `ellipse` whose `size` goes to nothing, and whose line does not get thinner with it |
| 18 s | She shrinks to a letter, and three things after her | `outlines(signal)`, one shape in ink with a few lines in the colour of the ground; each thing turns black before the light of the next scene grows behind it |
| 18.9 s | Quiet. The word stands, a ball falls into it, and comes to rest. All that is left of the noise is a red line round each letter. Then it begins again | `ease fall` and `ease toss`, a hit that lasts one frame; loops with `wobble … every 2f`; one `scale` for all of it |

**The ball.** Across it goes evenly, up and down it is thrown, and when it lands it is flat: three groups, one in the other, in a part that says only how to move. `use flight(first_round)` gives that part the ball, and once more a shape with an `echo`, which is its tail. So the tail bends as the ball flew.

`objects.vs` has the twelve things, written as rows of letters under `pixels`. `figures.vs` has the head, the hand and what is in the inserts, as paths.

It was made as a study of the second and the third of the project's [references](../../docs/research/references/README.md): not of what those show, but of how each thing in them turns into the next.
