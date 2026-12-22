# Ten good minutes

A ten-second poster piece, 1080x1350 at 24 fps, about a pear, which is ripe for ten minutes. The pear is the letter O on four posters: NOT YET, NOW, TOO LATE, SOON. An orange sticker says how long it still has. The last frame is the first one, so it runs in a loop.

```
node packages/media/dist/cli.js board examples/scramble/scramble.vs
node packages/media/dist/cli.js render examples/scramble/scramble.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | Close on one word, and in six frames, out of focus, back to a wall of three | `look` and `zoom` with `pro`; a `blur` that comes, holds and goes |
| 0.2 s | Stickers turn in from edge on. Their figures come as dark boxes that open | `in flip`, then `in uncover ink 3f by letter` |
| 0.2 s | The sun goes over the wall in broad stripes | a `stripes` paint whose `angle` and `phase` move |
| 2 s | The old poster, three bars and the new poster go by as one strip | `transition scramble` with three colours |
| 2.5 s | Only the pear. Then a word behind it, the same word in outlines, a grid | things that are there from one frame to the next; `in draw` |
| 2.7 s | Ten minutes go by in a second and a half | `text "{:}"` with `count 600 -> 0` |
| 3 s | The picture turns into a print: dots grow out of its shade | `dots` whose `size` moves, masked by the pear |
| 4 s | Time is up. A brown spot, and nothing else moves | a `gradientmap` that goes over into a dull one, `in pop` |
| 4.5 s | One colour fills the frame, and only then the next poster comes | a scramble with the same colour six times among its bars |
| 5.3 s | Two pears give in, one after the other | the outline changes while `scale` is squashed: one drawing with `until`, the next with `at` |
| 5.5 s | Two flies | two `sway pos` make a lying eight, and `echo` leaves the dots |
| 8 s | The pip sprouts and pushes its poster aside | `in draw`; the panels lean with `spring.stiff`, the leaves open with `spring.wobbly` |
| 9.4 s | Back to the first picture | a scene that holds it, reached by a scramble |

`pear.vs` has the drawings: the pear in three shapes, a leaf, a pip. They are greys only. A `gradientmap` where they are used gives them their colours, or `halftone` turns them into print.

It was made as a study of the first of the project's [references](../../docs/research/references/README.md): not of what that one shows, but of how one picture turns into the next and what comes after it.
