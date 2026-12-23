# Videoscript build status

This file is the single place that says where the build is. Claude reads it at the start of every work session and updates it at the end.

## Mode

**Running.** The owner's instruction is to follow the plan and the reference videos, milestone after milestone, and not to stop until told to. Decisions that would normally be questions are made, written under "Decisions" below, and can be reversed later. To pause, the owner says "pause".

- A timer in the session (every 30 minutes) picks the work up again after a usage limit has reset: it resumes a stopped agent or starts the next task. It does nothing while this section says paused.
- Every build agent runs on Opus 5.6 at extra effort (`xhigh`), by the owner's instruction of 2026-12-21. A resumed agent keeps the model it was started with, so one that was started on another model is replaced, not resumed.

**In progress:** Part 2 of Milestone 2. The whole language of the milestone is there and in `main`: text, layouts, lines, effects, patterns, the checks, Claude's tools, and since Task 17 places by name (`pos card.3`, `look title.1 -> title.2`) and seven transitions between scenes. Task 20 is in work: the four studies are finished as examples, judged against the references with fresh eyes, and the guide is written again around them. The examples are `examples/cards` (R5), `examples/type` (R2 and R3), `examples/scramble` (R1) and `examples/pop` (R4). Agents that had not seen the project judged each beside what is written about its reference, and all four verdicts were "nearly". All four have been mended finding by finding, 59 in all. Now fresh eyes look again, and then the guide is written.

## Where things are

- **Spec:** `docs/superpowers/specs/2026-12-20-videoscript-design.md` (version 2, motion graphics first). Its part on Milestone 2 is replaced by `docs/superpowers/specs/2026-12-21-motion-toolkit-design.md`.
- **Baseline references:** `docs/research/references/README.md`, with their timings frame by frame in `timings.md` beside it
- **Plans:** Milestone 1, `docs/superpowers/plans/2026-12-20-m1-graphics-engine-core.md`. Milestone 2, Part 1, `docs/superpowers/plans/2026-12-21-m2-part1-groundwork.md`; Part 2, `docs/superpowers/plans/2026-12-22-m2-part2-toolkit.md`, whose interfaces were checked against the code when Part 1 was closed.
- **What Milestone 2 is measured by:** the four pieces `examples/{cards,type,scramble,pop}`, each beside the reference that it studies
- **Sound (Milestone 3):** `docs/superpowers/specs/2026-12-22-sound-design.md`. Its plan is written when Milestone 2 is merged.
- **Numbers:** `docs/perf.md`
- **Older decisions:** `docs/decisions/milestone-0-1.md`

## Milestones

| # | Milestone | State |
|---|---|---|
| 0 | Scaffold and research | done 2026-12-20 |
| 1 | Language core, graphics engine core, storyboard, editor v0, export | done 2026-12-21 |
| 2 | Motion toolkit | in progress: Part 1 done 2026-12-22, 10 of 13 tasks of Part 2 done |
| 3 | Sound environment | designed; starts after Milestone 2 |
| 4 | Media and ML | not started |
| 5 | Oversight | not started |
| 6 | Styles and references | not started |
| 7 | Review and release | not started |

## Tasks

**Milestone 1.** All 20 tasks are done.

**Milestone 2, Part 1.** All nine tasks are done, and how each was built is written under it in the plan.

**Milestone 2, Part 2**

- [x] Shared ground: new fields of the timeline, line ends and joins, what an element measures, the codes of all messages
- [x] 10 Letters, words and lines
- [x] 11 Ready-made moves, typing, decoding, counting
- [x] 12 Layouts, `pin`, `around` and `under`
- [x] 13 Treatments and displacements
- [x] 14 Patterns
- [x] 15 Echo and reflection
- [x] 16 Lines
- [x] 17 Space and scenes: `fixed on`, `zindex`, places by name, transitions
- [x] 18 `expect`
- [x] 19 Ranges, drafts, single frames, and the MCP server
- [ ] 20 The four studies, finished, and the skill that teaches from them
- [ ] 21 The two demos
- [ ] 22 Speed, review, close

## How each session works

1. Read this file and the current plan's next unchecked task.
2. Do that task the way the plan says: failing test, implementation, passing test. Independent tasks may go to parallel subagents, each in a worktree of its own; each result is reviewed (tests run again, diff read, pictures looked at) before it is merged and ticked.
3. Commit with a message ending in the `Co-Authored-By` line of the model doing the work, and push. Before a push, look through what is pushed for anything private.
4. Tick the task here, set what is next, and add any decision or finding.
5. When a milestone's tasks are all ticked: run its whole test suite, review the branch, record the demo, run `npm run bundle` and commit `plugin/dist`, move its decisions to a page in `docs/decisions/`, then write the next milestone's plan and continue.
6. Never weaken a test to make it pass, and never claim a result that was not observed. A blocked task is written up under "Blocked" and work moves to the next task that does not depend on it.

## Decisions

Those of Milestones 0 and 1, with what the review and the two trials found, are in `docs/decisions/milestone-0-1.md`. Those behind the syntax of Milestone 2 are at the end of its design.

- 2026-12-21: Milestone 2 is measured by four studies, one for each family of references, written in its language before it exists. They are finished in its Task 20 and become the examples the skill teaches from.
- 2026-12-21: Milestone 2 is planned in two parts, because the second depends on interfaces that only exist when the first is built.
- 2026-12-21: Small modules that depend on nothing were built ahead of their tasks, while Task 1 held the compiler: fonts and text layout (Task 7), colour mixing (6), smooth lines, staggers, seeded chance, and tracks that follow a curve, sway or wiggle (2, 3 and 5). The same was done for Part 2 while the three streams ran: layouts, the units of a text, the ready-made moves, patterns, bent and thin-ended lines, drawings, edits, which frames a change touches, the print and glitch effects, and the transitions between scenes. What uses them comes with their tasks.
- 2026-12-21: A scene has a camera and a finish of its own, over those of the piece. So a scene may set what the piece animates, and only two animations in one block can still overlap (`E305`). The plan's Task 2 lists what else was settled.
- 2026-12-22: Motion blur takes as many samples as the way a layer goes needs, one for every 1.25 px up to 64, in place of 12 for everything. Fast things have no steps in them any more, slow ones cost almost nothing, and the dearest frame of Milestone 1 takes little more than half as long (`docs/perf.md`).
- 2026-12-22: Claude works through seven tools of its own (`vs_check`, `vs_apply`, `vs_board`, `vs_sheet`, `vs_explain`, `vs_render`, `vs_editor`) and has the command line for the rest. The main one is `vs_apply`: edits go in together, are saved only if the script then compiles, and what they changed comes back as pictures, in about half a second for a piece of a minute. What the plan had otherwise is written under Task 19 there.
- 2026-12-22: The server speaks the protocol by hand instead of through the SDK, which would have been a third of the bundle for a few messages. The SDK's own client tests it.
- 2026-12-22: A loop changes nothing about places. What stands in a copy at the top of a scene counts from the frame's corner, as it would without the loop, until the copy itself is given a `pos` or a `pin`.
- 2026-12-22: `blur` in a scene, or at the top level, is done to the finished picture after the scene's effects. It keeps its light at the frame's edges, so nothing gets darker there.
- 2026-12-22: `fixed on` goes for all that is in a group, and for what goes round such a thing. Something inside a picture that the camera sees as a whole cannot be fixed by itself (`E212`), and nothing can be focused on what is fixed (`E209`). `zindex` counts among the things in the same group, as in CSS.
- 2026-12-22: What Claude is likely to bring along from CSS is corrected and not only refused: `z-index` is told that it is `zindex` here.
- 2026-12-22: `vs explain` tells of one word, one letter or one part of a drawing by its number (`#title.2`), and says of letters that come one after the other that they are one move.
- 2026-12-22: Task 17 is done in two halves, since they touch different files: places by name, and transitions.
- 2026-12-22: `pos card.3` goes along with the card, wherever that goes and whatever it is in; `look` does so too, but not while the thing comes and goes, or the picture would jump with everything that pops in.
- 2026-12-22: `title.2` is the second word of a text wherever a place is named, also when its letters move by themselves. Only `vs explain` calls the letters so. A text can then be given a move of its letters without a change to what goes to its words.
- 2026-12-22: In a transition both scenes go on moving, each with its own camera, colours and finish. What stands above both and looks the same in both takes no part in it, like the frame around a picture. Whether something does is settled once for a whole transition, not frame by frame.
- 2026-12-22: The light of a `glow` comes up behind what stands in the old scene before it swallows that, because it does in R2. The plan had one light over everything, and it ate a hole into the letter.
- 2026-12-22: `scramble` between two scenes was built a second time, from the reference read frame by frame. It is one strip, the old picture, bars, the new picture, that runs to the left and is cut into rows, each at another place on the same way; the first one threw its rows about by chance and had no direction. How far it has come on each picture is within a few percent of R1.
- 2026-12-22: A `note "…" at T` names a moment, and the storyboard has a panel of it with the note under it. The board chooses frames by where a scene is at rest, and a piece without a cut, like R5, had its best moments on none of them.
- 2026-12-22: Making the pieces is what finds the gaps in the language, so what a piece needs and any other would need too is built at once, with its tests: a loop hands on parts by their names (`each thing in radio, bell:` and `use thing`), a background changes at once (`bg ink at hit`), as everything else could already, a number that counts can be a clock (`text "{:}"` with `count 600 -> 0`), and the paths of one drawing fit together (`anchor origin`).
- 2026-12-22: `vs sheet FILE --row 1b` lays a video out with a beat to each row, and `--draft` takes the draft. On one page a row in which nothing happens is a hole and five that look alike are a stop: that is what no still and no storyboard shows.
- 2026-12-22: What moves as one is blurred as one. The parts of one drawing were each blurred by themselves, by their motion and by `dof`, and only then laid over each other, so a light line showed wherever two of them met. Now the parts of one group that go the same way, or are out of focus by the same, are put together on a sheet first, and the sheet is blurred (`packages/engine/src/together.ts`). The type piece is drawn in less time for it, too.
- 2026-12-22: The type piece asked for three things that others will need as well: copies of an `echo` that get smaller (`taper`), which make a tail of light behind a ball; a size for the grains of `grit`, for the coarse edge of a closing light; and two easings, `toss` and `fall`, for what is thrown up and comes down.
- 2026-12-22: Two scrambles in one piece looked like the same move played twice. Now chance decides which rows lead, `0deg` lets one run to the right, and of the frames that are left over at 24 a second the wildest picture gets one more, as in R1. A block that uncovers a text letter by letter is as large as each letter, with no cursor behind the last one: it is a box that types.
- 2026-12-22: What the camera sees as one picture (a group with an effect, a blur, a blend, or as a mask) stays when the camera has flown past the group's own place, for some of it may still be ahead. Before, all of it was gone at once.
- 2026-12-22: Sound is made in TypeScript, not in Python, so that the preview and the export run the same code and nothing large has to be installed. A test on the lamp piece came first: 65 sounds whose moment, force, place and pitch come from the piece's own motion, all made in under four seconds. Python stays for the models of Milestone 4.
- 2026-12-22: The shutter opens and closes evenly instead of being open or shut. With the hard one every stem of a letter that went by fast was a flat bar with two edges, and a word looked like several copies of itself; three of the four judges had pointed at it. Four shapes were laid beside each other on the same frames, and the one that never stays fully open read best. A panel's edge and the strip of a `scramble` have the same shutter; the streaks of `zoom` are streaks on purpose and keep their own.
- 2026-12-22: Where the light of a `glow` and what is behind it come to more than a screen can show, the hue is kept and not each channel cut off. Light paper made a red glow yellow at its rim, with a visible ring where the green was cut off. A picture on which something glows is now added up in half floats and brought back in one pass; every other picture is drawn as before.
- 2026-12-22: `transition scramble 90deg` lets the strip fall, in columns. By the fourth scramble of the collage a viewer knows it, and a mirror was not enough of a change. The strip is also read once for every two pixels that it is smeared over, up to 96 times: with 24 reads its fastest frames had fine lines in them.
- 2026-12-22: The middle of a group is that of what is in it, in depth as well. `look word.1 -> word.2` between the copies of a loop went up and down but not into the picture, although that is what anybody means by it: a copy is a group, and only its height and its width had been measured. What has a group in focus goes by the same middle.
- 2026-12-22: `motionblur off` can stand on a group, a layout or a panel, and goes for all in it. A drawing of twenty parts needed the line twenty times, and with an effect on the whole there was no way to say it at all: the fly of the collage had crisp wings and a smeared body.
- 2026-12-22: The guide is several pages, not one. `SKILL.md` is what Claude reads first: the steps, one sample, and which page to open. There is one page for each family of pieces (`product.md`, `type.md`, `collage.md`, `pop.md`), with its plan, its numbers, a whole small piece to start from and what goes wrong; `reference.md` says how to read somebody else's video; `craft.md` has moves that fit any piece; `language.md` is the full reference. The four examples ship with the plugin. Every script and every line in these pages is compiled by a test.
- 2026-12-22: Every script in `examples/` is held to the same as the guide's: it compiles with the real fonts, there is nothing to say about it, and it is in canonical form (`tests/examples.test.ts`).
- 2026-12-23: Nothing is seen that is nearer to the camera than a hundredth of the way to what it looks at. A sheet that passed the camera within a few pixels covered half of the frame, for as long as the camera went along it.
- 2026-12-23: What is farther away is drawn first wherever two things overlap in the picture, also when each of them reaches through the plane of the other. Before, the depth of their middles decided that, and the train of the second demo lost its windows to the line it runs on. The test does not know how the order is found: it sends rays from the eye through four hundred random heaps of sheets and rods, and along each of them the farther one has to come first. Where some go round in a circle, those give way first that only seem to overlap, then those that go through each other, then those that only a shadow or a glow connects. What is at 0% opacity has no say in it.

## Known limits

- A flat group that is shown several times its size and tilted by 50 degrees or more has a softer edge than a layer by itself: 0.4 of 255 levels on average, 33 in the worst pixel found.
- Groups inside groups inside groups, each shown several times its size, take a great deal of graphics memory, and so do long echoes of large groups. They are drawn smaller when it runs short, but nothing keeps a piece from asking for more than there is. For Task 22.
- Two separate things that lie over each other and move fast let a little more of what is behind them through than one picture of both would, because each is blurred by its motion on its own. In one group they are blurred as one.
- A letter seen almost from the side has a slightly softer edge under a mask than without, and a group that is blown up nine times and seen almost from the side is softer at its near end when it is pressed flat. Both were found by drawing 2,400 random pieces in two ways each: of all these, three were off by more than the tests allow, and the third has since been mended.
- `in focus by letter` with hundreds of letters that all come at once takes up to 38 ms a frame: a video is only slower to make, but the preview leaves out frames there.
- An effect on a group is as large as it is at the group's own place, so it swells as the camera comes near that place. For a group that the camera flies through, the place belongs far away, or each thing gets the effect by itself.
- The same frame drawn twice can differ by one step of 255 in single soft pixels: the graphics driver swaps in a faster version of a program after most of a second of use. The tests that lay a frame beside itself allow for that one step.
- What is saved while the editor is open is hashed for the export: 0.2 s for an edit in one scene of a minute with 855 layers, 1.7 s for one that moves all that comes after it, 3.5 s for a colour of the palette. Claude's own tools leave the hashes out until a render.
- The graphics process takes about twice the memory that the engine counts: 1.2 to 1.7 GB with a full cache of textures, on a laptop with 8 GB. An editor, a sheet for Claude and a render at once are too much for that. For Task 22.

## For the owner to check when convenient

- After a storyboard, Claude waits for your go before animating, by default. Say so if you would rather it never waits.
- The reference breakdown in `docs/research/references/` names the five creators as credit. Say so if you want the handles removed from the public repository.

## Blocked

Nothing.
- 2026-12-23: **A save is shown before its frames are hashed.** The compiler gives the timeline first (0.11 to 0.16 s after a save of the largest study) and the hashes of the frames after it, a few frames at a time, so that the server answers in between. What a save changed is a message of its own (`segments`), and the editor lights it up when it comes; until then the old segments stay. An export waits for the hashes, a picture does not. Whole stages are compared part by part instead of being hashed, which is what a save spent most of its time on.
- 2026-12-23: **`expect still` goes by the beat of each thing.** A thing with a `step` stands still between two of its beats, and what is in it goes by the same beat; echoes and a palette that lag behind are counted with their lag. Frames are compared by their whole recipes only where the moves themselves leave it open, which happens in no study but two frames of one.
