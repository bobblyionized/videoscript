---
name: videoscript
description: Use when the user asks to make, cut, or edit a video with Videoscript (a .vs script), or asks what Videoscript can do. Covers the current build status and where the language, engine and research live.
---

# Videoscript

Videoscript is a language for video editing that you write and a GPU engine renders. The user watches the edit in a localhost editor and steers with notes.

## Status

Pre-release. Milestone 0 is done: the repository, the design spec, and the research are in place. The compiler, engine, tools and editor are not built yet, so **no `.vs` file can be rendered with this version**. Say so plainly if the user asks for an edit, and do not pretend to render.

## What you can do today

- Explain the design: read `docs/superpowers/specs/2026-12-20-videoscript-design.md` in the Videoscript repository.
- Answer editing-craft questions from the research: `docs/research/README.md` indexes 20 reports (cuts, transitions, text, pacing, phonk and AMV patterns, color, sound design, slop tells, easing, genre recipes).
- Draft a `.vs` script as a plan for an edit, using the syntax in the design spec, and label it as not yet runnable.

## When the tools exist

Later versions replace this skill with `videoscript-language` (grammar card and diagnostics), `edit-loop` (the workflow), style skills, and `sound-design`.
