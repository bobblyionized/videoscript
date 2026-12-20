---
name: videoscript
description: Use when the user asks to make motion graphics or a video with Videoscript (a .vs script), asks for a storyboard of a piece, or asks what Videoscript can do. Covers the current build status and where the language, engine and research live.
---

# Videoscript

Videoscript is a language for motion graphics that you write and a GPU engine renders. The workflow is storyboard first: you lay out the scenes, render a sketched storyboard, fix it, and only then animate. The user watches in a localhost editor and steers with notes.

## Status

Pre-release. The repository, the design, and the research are in place. The compiler, engine, tools and editor are being built, so **no `.vs` file can be rendered with this version**. Say so plainly if the user asks for a piece, and do not pretend to render.

## What you can do today

- Explain the design: read `docs/superpowers/specs/2026-12-20-videoscript-design.md` in the Videoscript repository. `docs/STATUS.md` says what is built.
- Break a reference video down into scenes, palette, type, layout, motion and transitions, the way `docs/research/references/README.md` does for the five baseline references.
- Answer craft questions from the research indexed in `docs/research/README.md`.
- Draft a `.vs` script as a plan for a piece, using the syntax in the design spec, and label it as not yet runnable.

## When the tools exist

Later versions replace this skill with `videoscript-language` (grammar card and diagnostics), `edit-loop` (brief, storyboard, draft, notes, final), style skills, and `sound-design`.
