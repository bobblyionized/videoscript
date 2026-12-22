# Three in the morning

A fifteen-second piece in flat colours, 1440x1080 at 24 fps, about a cat that is awake when nobody else is. It screams, its owner guesses why, and the bowl is full, except in the middle. The tempo is 160: a beat has nine frames, and what changes, changes on a third of one. The last frame leads into the first, so it runs in a loop.

```
node packages/media/dist/cli.js board examples/pop/pop.vs
node packages/media/dist/cli.js render examples/pop/pop.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | One drawing in four sets of colours, 0.13 to 0.4 s each | colours with names for what they do (`back ring cat rim eye word`), and `palette back tang, ring sun … at 9f` |
| 0.75 s | The next drawing comes over it with a torn edge | a path as a `mask` that moves across in three frames, its edge made ragged by `wobble`, and the same path in white a little ahead of it |
| 0.9 s | Cat and copy change places: black before white, white before black | a hard `shadow rim` on the group, and a palette that swaps the two |
| 1.9 s | A word half as wide as the frame, which can be read through the cat | `in focus by letter`; the cat steps from 100% to 75% to 50% |
| 2.5 s | The picture before, once more, for three frames | a scene of its own that uses the same part |
| 3 s | Much too near and out of focus, then far away, then before the word | single values with `at`: steps, not moves |
| 3.4 s | Its shadow steps out from behind it | a `shadow` whose offset grows from nothing to 70px |
| 4.1 s | Ten of them, and one flies between them until two are left | five pairs in depth, `look` to a `z` behind the fourth, the word `fixed` |
| 4.9 s | The two go apart like a curtain. The word is dark as long as they stand before it | the same word twice, the second in another colour with the two as its `mask` |
| 5.6 s | A poster: nothing is cut for a second, things drift, the nearer the faster | `look` across a few layers with their own depth |
| 6.8 s | The poster in six palettes. In the last one stands the shadow of what comes next | the next drawing with `tint` at 55% |
| 8.3 s | One place in the middle, and always another thing in it, each a print in one colour | things drawn in greys, then `halftone`, `gradientmap ink, tone` and a hard shadow |
| 9.4 s | A second and a half of rest | one move of the camera, rings whose `phase` moves, a cat that looks at the bowl |
| 13.1 s | Eleven paws, one every three frames, like a fan | a loop whose copies turn by a number from a list, each in `arrive` over four frames |
| 14.8 s | The first picture comes back in slanting strips | the first drawing masked by `stripes` whose width goes from 0% to 100% |

`cats.vs` has the figures: sitting, from near, screaming, from the side, and a paw. Each is one flat colour that whoever uses it can choose. `things.vs` has what a cat might want, in greys, with `print`, the style that makes ink and paper of them, and a dry brush.

It was made as a study of the fourth of the project's [references](../../docs/research/references/README.md): not of what that one shows, but of how one picture turns into the next and what comes after it.
