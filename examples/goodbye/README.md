# goodbye

A product piece of nine and a half seconds, 1080x1920 at 60 fps, for a pair of scissors that does not exist. The d and the b of their name are the scissors. One ground, and no cut but those they make themselves: through their label, through the parcel under it, through the handbag inside, and at last through the review they get for that. The last frame is the first one, so it runs in a loop.

```
node packages/media/dist/cli.js board examples/goodbye/goodbye.vs
node packages/media/dist/cli.js render examples/goodbye/goodbye.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | A word printed on a label. Two of its letters lean apart and snap shut | every letter is one line, 30 px thick, held as text in a `let`; the b is the d with `scale -100% 100%` |
| 0.5 s | The full stop jumps, and lands between them as a screw. Two blades shoot out | its way across in a group and its height in what is in it, so that one goes evenly and the other with `toss` and `fall`; blades that slide behind the edge of a `panel` |
| 0.9 s | They come off the paper, turn once around towards us, and snip | a `tilt` through 336 degrees; round handles, made of nine slices that lie one behind the other |
| 1.8 s | They drop, come back up, and cut the label. The word is whole while they are shut | a run-up with `fall` and then `linear` through the paper; one blade over the sheet and a copy of the other one under it; a dark wedge whose `scale` goes where the blades cross, frame by frame |
| 2.2 s | The halves of the label fly off. The next word was under it: car, oard | two `panel`s, each a window on the same drawing |
| 3 s | They cut that too, in two bites, and the box opens like a cupboard | two doors that `tilt` about their outer edges, in front of everything |
| 4.1 s | They cut what is in it. For a quarter of a second nothing at all moves. Then one coin | the longest rest of the piece stands where the joke is |
| 4.9 s | A sheet that stood behind the bag all the time comes forward: it is their page in the shop | a `pos` with a third number, from 170 px deep to the front |
| 6.1 s | Somebody buys. The page rolls on, and the scissors jump into the next word that has a gap for them | one `mark` for each moment, and all times count from those |
| 6.7 s | One star, and a sentence | `type 20f cursor bar`; the scissors read along, twice |
| 7.7 s | They duck, slink off, and come back from the side | a curve through three points, with `smooth` |
| 8.5 s | They cut the review off, along the dashed line. The next parcel falls in behind what is left, which is its label | the sheet hangs by a corner for a moment; three things fall at once and land within a few frames |
| 9.2 s | The screw is a full stop again, and the letters are print | the flat letter comes back over the round one, and only then goes into the paper |

`letters.vs` is the alphabet and the words, `scissors.vs` the scissors with all their ways, and `things.vs` what gets cut.

Every word is written with a hole in it, two letters wide. Nothing else is needed to make somebody wait for the scissors.

It was made as the first of two demos, after the four studies: from a treatment to a storyboard, a draft, changes, and this.
