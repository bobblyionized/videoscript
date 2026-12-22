# Videoscript build status

This file is the single place that says where the build is. Claude reads it at the start of every work session and updates it at the end.

## Mode

**Running.** The owner's instruction is to follow the plan and the reference videos, milestone after milestone, and not to stop until told to. Decisions that would normally be questions are made, written under "Decisions" below, and can be reversed later. To pause, the owner says "pause".

- A timer in the session (every 30 minutes) picks the work up again after a usage limit has reset: it resumes a stopped agent or starts the next task. It does nothing while this section says paused.
- Every build agent runs on Opus 5.6 at extra effort (`xhigh`), by the owner's instruction of 2026-12-21. A resumed agent keeps the model it was started with, so one that was started on another model is replaced, not resumed.

**In progress, on branches until they are reviewed:** two of the three streams of Milestone 2, Part 1.

- `m2-language`: Tasks 3 to 6, in this order
- `m2-pictures`: Tasks 8 and 9

## Where things are

- **Spec:** `docs/superpowers/specs/2026-12-20-videoscript-design.md` (version 2, motion graphics first). Its part on Milestone 2 is replaced by `docs/superpowers/specs/2026-12-21-motion-toolkit-design.md`.
- **Baseline references:** `docs/research/references/README.md`, with their timings frame by frame in `timings.md` beside it
- **Plans:** Milestone 1, `docs/superpowers/plans/2026-12-20-m1-graphics-engine-core.md`. Milestone 2, Part 1, `docs/superpowers/plans/2026-12-21-m2-part1-groundwork.md`; Part 2, `docs/superpowers/plans/2026-12-22-m2-part2-toolkit.md`, whose interfaces are checked against the code once Part 1 is merged.
- **What Milestone 2 is measured by:** the four studies in `docs/superpowers/plans/m2-studies/`
- **Sound (Milestone 3):** `docs/superpowers/specs/2026-12-22-sound-design.md`. Its plan is written when Milestone 2 is merged.
- **Numbers:** `docs/perf.md`
- **Older decisions:** `docs/decisions/milestone-0-1.md`

## Milestones

| # | Milestone | State |
|---|---|---|
| 0 | Scaffold and research | done 2026-12-20 |
| 1 | Language core, graphics engine core, storyboard, editor v0, export | done 2026-12-21 |
| 2 | Motion toolkit | in progress: Part 1, Tasks 3 to 9 |
| 3 | Sound environment | designed; starts after Milestone 2 |
| 4 | Media and ML | not started |
| 5 | Oversight | not started |
| 6 | Styles and references | not started |
| 7 | Review and release | not started |

## Tasks

**Milestone 1.** All 20 tasks are done.

**Milestone 2, Part 1**

- [x] 1 Split the parser and the compiler
- [x] 2 Timeline 3 and what the recipe reads from it
- [ ] 3 Calculations
- [ ] 4 Parts and copies
- [ ] 5 Time
- [ ] 6 Colour that changes
- [x] 7 Text from outlines
- [ ] 8 One picture: panel, flat, mask
- [ ] 9 Blur, focus, shadow, glow

After Task 2 three streams run side by side: 3 to 6, 7, and 8 to 9. Part 2 has the tasks 10 to 22; the plan's table lists them.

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
- 2026-12-21: Small modules that depend on nothing were built ahead of their tasks, while Task 1 held the compiler: fonts and text layout (Task 7), colour mixing (6), smooth lines, staggers, seeded chance, and tracks that follow a curve, sway or wiggle (2, 3 and 5). The same was done for Part 2 while the three streams ran: layouts, the units of a text, the ready-made moves, patterns, bent and thin-ended lines, drawings, edits, and which frames a change touches. What uses them comes with their tasks.
- 2026-12-21: A scene has a camera and a finish of its own, over those of the piece. So a scene may set what the piece animates, and only two animations in one block can still overlap (`E305`). The plan's Task 2 lists what else was settled.
- 2026-12-22: Sound is made in TypeScript, not in Python, so that the preview and the export run the same code and nothing large has to be installed. A test on the lamp piece came first: 65 sounds whose moment, force, place and pitch come from the piece's own motion, all made in under four seconds. Python stays for the models of Milestone 4.

## For the owner to check when convenient

- After a storyboard, Claude waits for your go before animating, by default. Say so if you would rather it never waits.
- The reference breakdown in `docs/research/references/` names the five creators as credit. Say so if you want the handles removed from the public repository.

## Blocked

Nothing.
