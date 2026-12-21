import type { AudioClip } from "@videoscript/lang";
import { describe, expect, test } from "vitest";
import { CLOCK_EASE_MS, CLOCK_SLIP, PlayClock, clipStart, gainOf, sameMusic } from "./player.js";

// The player's clock and its sums, which need no browser. The player itself, its Worker and
// its music are tested in a real one: tests/browser/player.spec.ts.

/** An AudioContext's clock as a page reads it: the true time, held back to the last step. */
const stepped = (seconds: number, step: number): number => Math.floor(seconds / step) * step;

describe("PlayClock", () => {
  test("runs on the wall clock from where it was started", () => {
    const clock = new PlayClock(2, 1000);
    expect(clock.at(1000)).toBe(2);
    expect(clock.at(1500)).toBeCloseTo(2.5, 12);
    expect(clock.at(4000)).toBeCloseTo(5, 12);
  });

  test("reset starts it again from another position", () => {
    const clock = new PlayClock(2, 1000);
    clock.reset(10, 5000);
    expect(clock.at(5000)).toBe(10);
    expect(clock.at(5250)).toBeCloseTo(10.25, 12);
  });

  test("music in step leaves it where it is", () => {
    const clock = new PlayClock(0, 0);
    for (let wall = 16; wall <= 2000; wall += 16) {
      expect(clock.follow(wall, wall / 1000)).toBe(true);
      expect(clock.at(wall)).toBeCloseTo(wall / 1000, 9);
    }
  });

  test("it closes on music that is a little off, most of the way in a few eases", () => {
    const clock = new PlayClock(0.05, 0);
    // The music is 50 ms behind the playhead and stays in pace with the wall clock.
    let wall = 0;
    for (; wall < 3 * CLOCK_EASE_MS; wall += 10) expect(clock.follow(wall, wall / 1000)).toBe(true);
    const gap = clock.at(wall) - wall / 1000;
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(0.05 * 0.06);
    // One ease closes about two thirds of a gap.
    const other = new PlayClock(0.05, 0);
    other.follow(CLOCK_EASE_MS, CLOCK_EASE_MS / 1000);
    expect(other.at(CLOCK_EASE_MS) - CLOCK_EASE_MS / 1000).toBeCloseTo(0.05 * Math.exp(-1), 9);
  });

  test("how often it is read does not change how fast it closes", () => {
    const gapAfter = (interval: number): number => {
      const clock = new PlayClock(0.04, 0);
      for (let wall = interval; wall <= 600; wall += interval) clock.follow(wall, wall / 1000);
      return clock.at(600) - 0.6;
    };
    expect(gapAfter(4)).toBeCloseTo(gapAfter(20), 9);
    expect(gapAfter(4)).toBeCloseTo(0.04 * Math.exp(-600 / CLOCK_EASE_MS), 9);
  });

  test("a stepped audio clock gives a smooth playhead that keeps the music's pace", () => {
    // The music runs 0.1% fast against the wall clock and is read in steps of 10 ms; the screen refreshes at 60 Hz.
    const rate = 1.001;
    const clock = new PlayClock(0, 0);
    let last = 0;
    let largest = 0;
    let smallest = Number.POSITIVE_INFINITY;
    const interval = 1000 / 60;
    for (let n = 1; n <= 60 * 60; n++) {
      const wall = n * interval;
      expect(clock.follow(wall, stepped((wall / 1000) * rate, 0.01))).toBe(true);
      const position = clock.at(wall);
      const moved = position - last;
      if (n > 60) {
        largest = Math.max(largest, moved);
        smallest = Math.min(smallest, moved);
      }
      last = position;
    }
    // Every refresh moves the playhead by a refresh's time, give or take a millisecond and a half:
    // never the 0, 10 or 20 ms the stepped clock itself moves by.
    expect(largest).toBeLessThan(interval / 1000 + 0.0015);
    expect(smallest).toBeGreaterThan(interval / 1000 - 0.0015);
    // After a minute the wall clock alone would be 60 ms behind the music. The playhead is within a step of it.
    const music = 60 * rate;
    expect(Math.abs(last - music)).toBeLessThan(0.015);
  });

  test("it never runs backwards while it follows", () => {
    // The music as far behind as it can be and still be followed, read at every rate a screen refreshes at:
    // each reading pulls the playhead back, and never as far as where it was at the reading before.
    for (const interval of [1, 4, 1000 / 240, 1000 / 60, 33, 250]) {
      const clock = new PlayClock(CLOCK_SLIP - 0.001, 0);
      let last = clock.at(0);
      for (let n = 1; n <= 200; n++) {
        const wall = n * interval;
        // The music stands still by as much as the playhead moved, so the gap stays at its widest.
        expect(clock.follow(wall, clock.at(wall) - (CLOCK_SLIP - 0.001))).toBe(true);
        expect(clock.at(wall), `read every ${interval} ms`).toBeGreaterThan(last);
        last = clock.at(wall);
      }
    }
  });

  test("music too far off is not followed: the clock is left as it is", () => {
    const clock = new PlayClock(1, 0);
    expect(clock.follow(100, 1.1 + CLOCK_SLIP + 0.001)).toBe(false);
    expect(clock.at(100)).toBeCloseTo(1.1, 12);
    expect(clock.follow(100, 1.1 - CLOCK_SLIP - 0.001)).toBe(false);
    expect(clock.at(100)).toBeCloseTo(1.1, 12);
    // Just inside, it is.
    expect(clock.follow(100, 1.1 + CLOCK_SLIP - 0.001)).toBe(true);
    expect(clock.at(100)).toBeGreaterThan(1.1);
  });

  test("a position that is no number is not followed", () => {
    const clock = new PlayClock(1, 0);
    expect(clock.follow(100, Number.NaN)).toBe(false);
    expect(clock.at(100)).toBeCloseTo(1.1, 12);
  });

  test("a wall clock that does not move, or goes back, moves nothing", () => {
    const clock = new PlayClock(1, 100);
    expect(clock.follow(100, 1.05)).toBe(true);
    expect(clock.at(100)).toBe(1);
    expect(clock.follow(90, 1.02)).toBe(true);
    expect(clock.at(90)).toBeCloseTo(0.99, 12);
  });
});

describe("clipStart", () => {
  const clip = (over: Partial<AudioClip> = {}): AudioClip => ({ source: "music", start: 0, sourceIn: 0, gainDb: 0, ...over });

  test("a clip from the start of the piece is as far into its file as the playhead is into the piece", () => {
    expect(clipStart(clip(), 30, 0)).toEqual({ delay: 0, offset: 0 });
    expect(clipStart(clip(), 30, 3)).toEqual({ delay: 0, offset: 3 });
  });

  test("a clip that starts inside its file starts that much further in", () => {
    expect(clipStart(clip({ sourceIn: 1.5 }), 30, 0)).toEqual({ delay: 0, offset: 1.5 });
    expect(clipStart(clip({ sourceIn: 1.5 }), 30, 2)).toEqual({ delay: 0, offset: 3.5 });
  });

  test("a clip that begins later waits until the playhead reaches it", () => {
    // Frame 60 at 30 fps is 2 s in.
    expect(clipStart(clip({ start: 60 }), 30, 0.5)).toEqual({ delay: 1.5, offset: 0 });
    expect(clipStart(clip({ start: 60, sourceIn: 4 }), 30, 0.5)).toEqual({ delay: 1.5, offset: 4 });
    expect(clipStart(clip({ start: 60, sourceIn: 4 }), 30, 2)).toEqual({ delay: 0, offset: 4 });
    expect(clipStart(clip({ start: 60, sourceIn: 4 }), 30, 2.25)).toEqual({ delay: 0, offset: 4.25 });
  });

  test("the frame rate decides when a frame is", () => {
    expect(clipStart(clip({ start: 60 }), 60, 0)).toEqual({ delay: 1, offset: 0 });
  });
});

describe("sameMusic", () => {
  const clip = (over: Partial<AudioClip> = {}): AudioClip => ({ source: "music", start: 0, sourceIn: 0, gainDb: -6, ...over });

  test("the same clips are the same music, whatever objects hold them", () => {
    expect(sameMusic([clip()], [clip()])).toBe(true);
    expect(sameMusic([clip(), clip({ source: "other", start: 60 })], [clip(), clip({ source: "other", start: 60 })])).toBe(true);
    expect(sameMusic([], [])).toBe(true);
  });

  test("any difference in a clip is other music", () => {
    expect(sameMusic([clip()], [clip({ source: "other" })])).toBe(false);
    expect(sameMusic([clip()], [clip({ start: 1 })])).toBe(false);
    expect(sameMusic([clip()], [clip({ sourceIn: 0.5 })])).toBe(false);
    expect(sameMusic([clip()], [clip({ gainDb: -3 })])).toBe(false);
    expect(sameMusic([clip()], [])).toBe(false);
    expect(sameMusic([], [clip()])).toBe(false);
    expect(sameMusic([clip(), clip({ source: "other" })], [clip({ source: "other" }), clip()])).toBe(false);
  });

  test("a timeline without a list of clips has no music", () => {
    expect(sameMusic(undefined, [])).toBe(true);
    expect(sameMusic(undefined, undefined)).toBe(true);
    expect(sameMusic(undefined, [clip()])).toBe(false);
  });
});

describe("gainOf", () => {
  test("decibels to a factor", () => {
    expect(gainOf(0)).toBe(1);
    expect(gainOf(-6)).toBeCloseTo(0.5012, 4);
    expect(gainOf(-20)).toBeCloseTo(0.1, 12);
    expect(gainOf(6)).toBeCloseTo(1.9953, 4);
    // No sound at all is a gain; what is no gain at all changes nothing.
    expect(gainOf(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(gainOf(Number.POSITIVE_INFINITY)).toBe(1);
    expect(gainOf(Number.NaN)).toBe(1);
  });
});
