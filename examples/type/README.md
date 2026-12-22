# Hush

Twenty seconds of type in space, 1440x1080 at 24 fps: "what if it all went quiet?" The big changes hide in a single loud frame, one word stays where it is while the world around it changes, and a ball of ink silences twelve noisy things.

```
node packages/media/dist/cli.js board examples/type/type.vs
node packages/media/dist/cli.js render examples/type/type.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | Three pictures in three frames | `bg` that changes at once, elements `for 1f` |
| 0.1 s | The camera runs from word to word. A box is drawn round one, the next comes out of a block | `look w1 -> w2 -> w3`, places by name; `rect around w2` with `in draw`; `in uncover` |
| 0.6 s | The question, small. A signature is drawn and eaten | `each word stagger 5f`; a `trim` whose end runs first and whose start follows |
| 2 s | One red frame, and six noisy things burst out. The light closes to a pool | a loop that hands on the name of a part, `each thing in siren, radio, …` and `use thing`; a `bg radial()` whose colours move inwards |
| 3.5 s | One word is left | `color` under `each word`, by its number; a loop drawn by hand at `line2.3` |
| 4 s | The answer. Heat rises in a head, until it is a shadow on paper | a drawing in greys under a `gradientmap` whose colours come down from the white end; an orbit in two halves, behind the head and before it |
| 6.5 s | Twelve things in a ring. What the ball lands on is black from then on | `ring … face camera` with a `tilt`; the ball's `pos` goes from name to name and holds for a frame on each |
| 8.5 s | softer. slower. closer. | one part for the way in; poses that change `at` a frame, without a move |
| 12 s | The ring turns its face to us and falls apart | `tilt` back to nothing; each thing's way is worked out from its angle |
| 14 s | A hand, and the noise runs into its fingertip | circles and sparks with `pos tip`, a point that is in the hand's group |
| 16 s | Four letters take the places of three things | the light of the next scene grows behind each thing, as `grit` |
| 17.5 s | Quiet. Then it begins again | a `wobble` that is drawn anew every other frame, `ease bounce`, and one `scale` for all of it |

`objects.vs` has the twelve things, written as rows of letters under `pixels`. `figures.vs` has the head, the hand and what is in the inserts, as paths.

It was made as a study of the second and the third of the project's [references](../../docs/research/references/README.md): not of what those show, but of how each thing in them turns into the next.
