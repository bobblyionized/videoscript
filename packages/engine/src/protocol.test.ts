import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import * as engine from "./index.js";
import { clampFrame, sourceUrl } from "./protocol.js";
import { ENGINE_VERSION as fromRenderer } from "./renderer.js";
import { ENGINE_VERSION } from "./version.js";

// The parts of the page-to-Worker contract that are plain functions. The Worker and the
// player themselves need a browser: tests/browser/player.spec.ts.

describe("clampFrame", () => {
  test("a frame inside the timeline is itself", () => {
    expect(clampFrame(0, 180)).toBe(0);
    expect(clampFrame(45, 180)).toBe(45);
    expect(clampFrame(179, 180)).toBe(179);
  });

  test("a frame outside is the nearest one inside", () => {
    expect(clampFrame(180, 180)).toBe(179);
    expect(clampFrame(100_000, 180)).toBe(179);
    expect(clampFrame(Number.POSITIVE_INFINITY, 180)).toBe(179);
    expect(clampFrame(-1, 180)).toBe(0);
    expect(clampFrame(Number.NEGATIVE_INFINITY, 180)).toBe(0);
  });

  test("a time inside a frame is that frame", () => {
    expect(clampFrame(59.9, 180)).toBe(59);
    expect(clampFrame(0.5, 180)).toBe(0);
    expect(clampFrame(-0.5, 180)).toBe(0);
    expect(clampFrame(179.99, 180)).toBe(179);
  });

  test("what is no number is the first frame", () => {
    expect(clampFrame(Number.NaN, 180)).toBe(0);
    expect(clampFrame(undefined as unknown as number, 180)).toBe(0);
  });

  test("a timeline with no frames, or no length at all, has frame 0 only", () => {
    expect(clampFrame(0, 0)).toBe(0);
    expect(clampFrame(40, 0)).toBe(0);
    expect(clampFrame(40, -5)).toBe(0);
    expect(clampFrame(40, Number.NaN)).toBe(0);
    expect(clampFrame(40, Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampFrame(40, undefined as unknown as number)).toBe(0);
    expect(clampFrame(40, 1)).toBe(0);
  });

  test("a length that is not whole counts its whole frames", () => {
    expect(clampFrame(100, 60.5)).toBe(59);
  });
});

describe("sourceUrl", () => {
  test("the ID follows the base, which is a folder with or without its slash", () => {
    expect(sourceUrl("/media/source/", "0123456789abcdef")).toBe("/media/source/0123456789abcdef");
    expect(sourceUrl("/media/source", "0123456789abcdef")).toBe("/media/source/0123456789abcdef");
    expect(sourceUrl("http://127.0.0.1:4717/media/source/", "0123456789abcdef")).toBe("http://127.0.0.1:4717/media/source/0123456789abcdef");
  });

  test("an ID cannot reach outside the base", () => {
    expect(sourceUrl("/media/source/", "../../secret")).toBe("/media/source/..%2F..%2Fsecret");
    expect(sourceUrl("/media/source/", "a?b#c")).toBe("/media/source/a%3Fb%23c");
    expect(sourceUrl("/media/source/", "missing:still")).toBe("/media/source/missing%3Astill");
  });
});

describe("the engine's version", () => {
  test("is one value, wherever it is imported from", () => {
    expect(ENGINE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(fromRenderer).toBe(ENGINE_VERSION);
    expect(engine.ENGINE_VERSION).toBe(ENGINE_VERSION);
  });

  test("its module loads nothing else, so Node code can import it alone", () => {
    const source = readFileSync(new URL("./version.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/\bimport\b/);
    expect(source).not.toMatch(/\brequire\(/);
  });

  test("the package names the version and the Worker as entries of their own", () => {
    const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { exports: Record<string, { types: string; default: string }> };
    expect(manifest.exports["."]).toEqual({ types: "./dist/index.d.ts", default: "./dist/index.js" });
    expect(manifest.exports["./version"]).toEqual({ types: "./dist/version.d.ts", default: "./dist/version.js" });
    expect(manifest.exports["./worker"]).toEqual({ types: "./dist/worker.d.ts", default: "./dist/worker.js" });
  });
});

describe("the engine's entry", () => {
  test("exports the player and the protocol's functions", () => {
    expect(typeof engine.Player).toBe("function");
    expect(engine.clampFrame).toBe(clampFrame);
    expect(engine.sourceUrl).toBe(sourceUrl);
    expect(engine.MISSING_PREFIX).toBe("missing:");
  });

  test("the Worker module does nothing outside a Worker", async () => {
    // Loading it here must neither throw nor listen for anything: this is not a Worker's scope.
    await expect(import("./worker.js")).resolves.toBeDefined();
  });
});
