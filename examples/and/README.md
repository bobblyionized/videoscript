# And

An editorial piece of twenty seconds, 1440x1080 at 24 fps, that begins with THE END. The full stop is the near end of a long line. The camera follows it past the last page, the last train and the last light, and comes up behind the same three letters, where they say AND. One scene, one camera, one typeface, no cut. The last frame is the first one, so it runs in a loop.

```
node packages/media/dist/cli.js board examples/and/and.vs
node packages/media/dist/cli.js render examples/and/and.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | A flat card: THE END. | three sheets, one far behind the other, each larger by as much as it is farther off. From this one point they close to a card |
| 0.1 s | One step aside, and the card is a folded paper and the full stop a line | an `orbit` of a few degrees. Between the sheets stand three more, along the reader's lines of sight, so that they had no width before |
| 1.2 s | The camera rushes along the line, and the last page falls shut in front of it | one long `look` chain for the whole piece, with an ease for each leg |
| 3.5 s | Ten pages are folded over, each faster than the one before, and page by page the sun goes down | a page goes with `out wipe`. What is folded over is a second `panel` with twice the lean and an `in wipe`, and the bend is a gradient that travels half as far. All of them have the same `ease fall` |
| 4.2 s | It gets dark around them too | one `bg` made of three palette names, and a `palette` line in the scene for each hour |
| 6.1 s | A train comes past from behind. Its windows are the words | a flat sheet with a letter in each window, which runs along the line. Its light on the ground is drawn from the same places |
| 9.3 s | The train leaves, and its lamp is the full stop of the last light | the camera turns until the line is a point again |
| 10.5 s | The words change places: the light lasts | `pos` through four points with `smooth`, one word over the line and one under it |
| 11.5 s | The full stop comes on again, and it is the sun | an ellipse for the disc and another for the haze around it, which grow as the camera comes nearer |
| 12 s | A dark wall. One pane lights up, then the next, and it says AND | the three sheets from between, seen from their own side. Light comes over the last one with `in wipe` in four frames |
| 16 s | Around the paper. For a moment it says both | `orbit` through 90 degrees, slowest in the middle |
| 19 s | THE END., and from the beginning | the second paper stands turned by 90 degrees, and the camera stops at the very point where it stood on the first frame |

`wall.vs` is the paper with its two sides, `line.vs` the line with its posts, `book.vs` the ten pages and `train.vs` the train.

The numbers on the pages are there to flick past, not to be read. They say so with `decorative on`, and so the script can still ask that every other word is readable.

It was made as the second of two demos, after the four studies: from a treatment to a storyboard, a draft, changes, and this.
