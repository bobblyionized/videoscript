import { describe, expect, test } from "vitest";
import { avcLevel, encoderConfig, sizeProblem } from "./encoder.js";

// What the encoder is asked for: sums over the tables of H.264. That a browser takes the answer
// and makes what it says is tested in a real one: tests/browser/export.spec.ts.

describe("avcLevel", () => {
  test("is the lowest level that holds the size, the rate and the bitrate", () => {
    expect(avcLevel(1080, 1920, 30, 12e6)).toBe(0x28); // 8160 macroblocks, 244800 a second
    expect(avcLevel(1080, 1920, 60, 12e6)).toBe(0x2a);
    expect(avcLevel(1920, 1080, 60, 12e6)).toBe(0x2a);
    expect(avcLevel(1080, 1920, 120, 12e6)).toBe(0x33);
    expect(avcLevel(2160, 3840, 60, 12e6)).toBe(0x34);
    expect(avcLevel(1280, 720, 30, 12e6)).toBe(0x1f);
    expect(avcLevel(640, 360, 30, 8e6)).toBe(0x1e);
  });

  test("a bitrate alone can call for a higher one; High profile has a quarter more room than the table", () => {
    expect(avcLevel(1080, 1920, 30, 25e6)).toBe(0x28);
    expect(avcLevel(1080, 1920, 30, 26e6)).toBe(0x29);
    expect(avcLevel(1080, 1920, 60, 200e6)).toBe(0x33);
  });

  test("a frame that is long and thin needs the level that allows its longer side", () => {
    // 4096x16: 256 macroblocks, but no side may be over the square root of eight times the level's size.
    expect(avcLevel(4096, 16, 1, 1e6)).toBeGreaterThanOrEqual(0x28);
  });

  test("what no level holds is null", () => {
    expect(avcLevel(20_000, 20_000, 30, 12e6)).toBeNull();
    expect(avcLevel(8192, 4320, 1000, 12e6)).toBeNull();
  });
});

describe("encoderConfig", () => {
  test("is H.264 High at the piece's size, rate and bitrate, and loses no frame for speed", () => {
    expect(encoderConfig({ width: 1080, height: 1920, fps: 60 }, 12e6)).toEqual({
      codec: "avc1.64002a", width: 1080, height: 1920, framerate: 60, bitrate: 12e6,
      bitrateMode: "variable", latencyMode: "quality", hardwareAcceleration: "no-preference", avc: { format: "avc" },
    });
  });

  test("is the same for the same piece, so that all segments of an export can be joined", () => {
    const piece = { width: 1080, height: 1080, fps: 29.97 };
    expect(encoderConfig(piece, 5e6)).toEqual(encoderConfig({ ...piece }, 5e6));
  });

  test("a size beyond every level is asked for at the highest, for the browser to refuse", () => {
    expect(encoderConfig({ width: 20_000, height: 20_000, fps: 30 }, 12e6).codec).toBe("avc1.64003e");
  });
});

describe("sizeProblem", () => {
  test("an even width and height are no problem", () => {
    expect(sizeProblem({ width: 1080, height: 1920 })).toBeNull();
    expect(sizeProblem({ width: 2, height: 2 })).toBeNull();
  });

  test("an odd one is said, with the nearest size that would do", () => {
    expect(sizeProblem({ width: 1081, height: 1920 })).toMatch(/1081x1920.*even.*1080x1920/s);
    expect(sizeProblem({ width: 1080, height: 1921 })).toMatch(/1080x1921.*1080x1920/s);
    expect(sizeProblem({ width: 1, height: 3 })).toMatch(/1x3.*2x2/s);
  });

  test("a size that is no size is one too", () => {
    for (const width of [0, -2, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(sizeProblem({ width, height: 100 }), String(width)).not.toBeNull();
  });
});
