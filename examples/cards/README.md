# Loop

A nine-second product piece, 1080x1920 at 60 fps, for a yo-yo that does not exist. One background, no cut: everything is made of what was there before it, and the last frame leads into the first.

```
node packages/media/dist/cli.js board examples/cards/cards.vs
node packages/media/dist/cli.js render examples/cards/cards.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | A mark pops in, ten dots run out around it and back | `ring` with a `radius` and a `turn` that move |
| 1 s | It becomes the first o of the word, and then eats the word | `in scatter by letter`; every letter's `pos` goes to `mark` by its name |
| 2 s | A string comes down, and the mark is a toy with a body | two halves with a `tilt`, one part for both |
| 2.6 s | It drops to the floor and climbs back | `depart` down, `arrive` up, `reflect` with a gap that moves |
| 2.9 s | A card grows out of it and rocks | a `panel` and a loose `spring` |
| 4 s | The card grows tall. Five colours, each with a turn and a small drop | one `palette` that changes, so everything changes at once |
| 6.5 s | It widens into a shop page. The toy falls out and comes back in the first colour | a `size` that moves, percents of the panel |
| 8.1 s | All of it folds to the point it came from | `size`, and `scale` with `depart` |

It was made as a study of the fifth of the project's [references](../../docs/research/references/README.md): not of what that one shows, but of how each thing in it turns into the next.
