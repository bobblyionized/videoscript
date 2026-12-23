# Ten good minutes

A poster piece of eight and a half seconds, 1080x1350 at 24 fps, about a pear, which is ripe for ten minutes. The pear is the letter O on four posters: NOT YET, NOW, TOO LATE, SOON. An orange sticker says how long it still has. The last frame is the first one, so it runs in a loop.

```
node packages/media/dist/cli.js board examples/scramble/scramble.vs
node packages/media/dist/cli.js render examples/scramble/scramble.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | Close on one word, and in six frames, out of focus, back to a wall of three | `look` and `zoom` with `pro`; a `blur` that comes, holds and goes |
| 0.1 s | Stickers turn in from edge on. A dark box types their figures, one at a time | `in flip`, then `in uncover ink 2f by letter stagger 2f` |
| 0.2 s | The sun goes over the wall in broad stripes, fast and then slowly | a `stripes` paint whose `angle` and `phase` move |
| 0.8 s | One pear after the other nods | a group that turns about its foot, back with `spring.wobbly` |
| 1.4 s | The old poster, three bars and the new poster go by as one strip | `transition scramble` with three colours |
| 2 s | Only the pear. Then a word behind it, the same word in outlines, a grid | things that are there from one frame to the next; `in draw` |
| 2.1 s | Ten minutes go by in a second and a half | `text "{:}"` with `count 600 -> 0` |
| 2.5 s | The picture turns into a print: dots grow out of its shade | `dots` whose `size` moves, masked by the pear |
| 3.5 s | Time is up. Brown spots, and nothing else moves | a `gradientmap` that goes over into a dull one, `in pop` |
| 3.9 s | One colour fills the frame, and only then the next poster comes | a scramble with the same colour six times among its bars |
| 4.8 s | Two pears stand there for a moment, and give in, one after the other | one group is squashed, fast and then slowly; in it one drawing goes `until` a moment and the next, stretched to the same height, comes with a short `fade` |
| 5.1 s | Two flies | two `sway pos` make a lying eight, and `echo` leaves the dots |
| 6.7 s | The pip sprouts and lifts the S like a lid | `in draw`; the panels lean with `spring.stiff`, the leaves open with `spring.wobbly` |
| 7.3 s | The years run, and it needs more and more room | `count 7 -> 2`; a second, even step in the chains of the panels and the leaves |
| 8 s | Back to the first picture, from the other side | a scene that holds it, reached by a `scramble 0deg` |

`pear.vs` has the drawings: the pear in three shapes, a leaf, a pip. They are greys only. A `gradientmap` where they are used gives them their colours, or `halftone` turns them into print.

It was made as a study of the first of the project's [references](../../docs/research/references/README.md): not of what that one shows, but of how one picture turns into the next and what comes after it.
