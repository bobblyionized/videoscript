import { identity, type DrawLayer, type FrameRecipe } from "@videoscript/lang";
import { afterEach, describe, expect, test, vi } from "vitest";
import { AssetPool, imagesIn } from "./assets.js";

// The pool's bookkeeping, with stand-ins for the browser's fetch and decoder. Loading real
// files is tested in a real browser: tests/browser/images.spec.ts.

interface FakeBitmap {
  width: number;
  height: number;
  from: unknown;
  closed: boolean;
  close(): void;
}

function bitmap(width: number, height: number, from: unknown): FakeBitmap {
  return {
    width, height, from, closed: false,
    close() {
      this.closed = true;
      this.width = 0;
      this.height = 0;
    },
  };
}

function layerOf(id: string, source: string | null, kind: DrawLayer["kind"] = "image"): DrawLayer {
  const m = identity();
  return {
    id, kind, opacity: 1, blend: "normal", shape: null, fill: null, stroke: null, trim: null, wobble: null, edges: null, paintBox: null, source, picture: null, effects: [], blur: 0, defocus: null, mask: null,
    width: 100, height: 100, ax: 0.5, ay: 0.5, model: m, open: m, close: m, fixed: false, depth: 0, thing: null,
  };
}

function recipeOf(...layers: DrawLayer[]): FrameRecipe {
  const m = identity();
  return {
    frame: 0, width: 200, height: 200, glyphs: {}, next: null, transition: null, over: null, apart: null,
    picture: { width: 200, height: 200, layers, camera: { viewProj: m, open: m, close: m, rest: m }, clip: null, edge: null, effects: [], blur: 0, holdsMotion: false },
    finish: { exposure: 0, contrast: 1, saturation: 1, temperature: 0, vignette: 0, grain: 0, rgbsplit: 0, flash: 0, flashColor: [1, 1, 1], seed: 0 },
  };
}

interface Served {
  status?: number;
  /** The size the decoder reports; absent for a body that is not a picture. */
  size?: [number, number];
  /** Fails the request itself. */
  network?: boolean;
}

/**
 * Puts a fetch and a createImageBitmap in place that serve `files` by address. Returns the
 * addresses asked for, every bitmap made, and a gate: while it is shut, requests wait.
 */
function serve(files: Record<string, Served>) {
  const requests: string[] = [];
  const made: FakeBitmap[] = [];
  let open: () => void = () => undefined;
  let gate: Promise<void> = Promise.resolve();
  const shut = () => {
    gate = new Promise<void>((resolve) => { open = resolve; });
  };
  vi.stubGlobal("fetch", async (url: string, init?: { signal?: AbortSignal }) => {
    requests.push(url);
    await gate;
    if (init?.signal?.aborted) throw new DOMException("aborted", "AbortError");
    const file = files[url];
    if (!file || file.network) throw new TypeError("network error");
    const status = file.status ?? 200;
    return { ok: status >= 200 && status < 300, status, blob: async () => ({ url, size: file.size }) };
  });
  vi.stubGlobal("createImageBitmap", async (from: { size?: [number, number]; width?: number; height?: number }, options?: { resizeWidth: number; resizeHeight: number }) => {
    if (options) {
      const resized = bitmap(options.resizeWidth, options.resizeHeight, from);
      made.push(resized);
      return resized;
    }
    if (!from.size) throw new DOMException("The source image could not be decoded.", "InvalidStateError");
    const decoded = bitmap(from.size[0], from.size[1], from);
    made.push(decoded);
    return decoded;
  });
  return { requests, made, shut, open: () => open() };
}

const pool = (maxBytes?: number) => new AssetPool({ urlFor: (id) => `/media/${id}`, ...(maxBytes === undefined ? {} : { maxBytes }) });

/** Lets everything that was put off until the frame is drawn happen. */
const drawn = () => new Promise((resolve) => setTimeout(resolve, 5));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AssetPool", () => {
  test("loads the images a recipe draws, and only those", async () => {
    const server = serve({ "/media/a": { size: [640, 480] }, "/media/b": { size: [10, 20] }, "/media/c": { size: [1, 1] } });
    const assets = pool();
    await assets.prepare(recipeOf(layerOf("1", "a"), layerOf("2", "b"), layerOf("3", null), layerOf("4", "c", "shape"), layerOf("5", "c", "text")));
    expect(server.requests.sort()).toEqual(["/media/a", "/media/b"]);
    expect(assets.image("a")).toMatchObject({ width: 640, height: 480 });
    expect(assets.image("b")).toMatchObject({ width: 10, height: 20 });
    expect(assets.image("c")).toBeNull();
    expect(assets.image("never heard of it")).toBeNull();
  });

  test("also those that are in a panel, in a panel in one, or in a mask", async () => {
    const server = serve({ "/media/a": { size: [1, 1] }, "/media/b": { size: [1, 1] }, "/media/c": { size: [1, 1] }, "/media/d": { size: [1, 1] } });
    const holding = (...layers: DrawLayer[]): DrawLayer => ({ ...layerOf("p", null, "picture"), picture: recipeOf(...layers).picture });
    const masked: DrawLayer = { ...layerOf("4", "c"), mask: { layer: holding(layerOf("5", "d")), invert: false } };
    const recipe = recipeOf(holding(layerOf("1", "a"), holding(layerOf("2", "b"), layerOf("3", "a"))), masked);
    expect([...imagesIn(recipe)]).toEqual(["a", "b", "c", "d"]);
    await pool().prepare(recipe);
    expect(server.requests.sort()).toEqual(["/media/a", "/media/b", "/media/c", "/media/d"]);
  });

  test("a recipe with no images is ready at once", async () => {
    const server = serve({});
    await pool().prepare(recipeOf());
    await pool().prepare(recipeOf(layerOf("1", null), layerOf("2", "x", "shape")));
    expect(server.requests).toEqual([]);
  });

  test("an image is asked for once, however many layers, frames and waits there are", async () => {
    const server = serve({ "/media/a": { size: [8, 8] } });
    const assets = pool();
    const recipe = recipeOf(layerOf("1", "a"), layerOf("2", "a"), layerOf("3", "a"));
    server.shut();
    const waits = [assets.prepare(recipe), assets.prepare(recipe), assets.prepare(recipeOf(layerOf("9", "a")))];
    // Still on its way: it is not there yet.
    expect(assets.image("a")).toBeNull();
    server.open();
    await Promise.all(waits);
    await assets.prepare(recipe);
    expect(server.requests).toEqual(["/media/a"]);
    expect(server.made).toHaveLength(1);
    expect(assets.image("a")).toBe(server.made[0]);
  });

  test("what cannot be had is missing, and prepare still resolves", async () => {
    const server = serve({
      "/media/gone": { status: 404 }, "/media/broken": { status: 500 }, "/media/words": {}, "/media/down": { network: true }, "/media/fine": { size: [4, 4] },
    });
    const assets = pool();
    const ids = ["gone", "broken", "words", "down", "nowhere", "fine"];
    await expect(assets.prepare(recipeOf(...ids.map((id) => layerOf(id, id))))).resolves.toBeUndefined();
    for (const id of ["gone", "broken", "words", "down", "nowhere"]) expect(assets.image(id), id).toBeNull();
    expect(assets.image("fine")).not.toBeNull();
    // Missing stays missing: it is not asked for again.
    await assets.prepare(recipeOf(...ids.map((id) => layerOf(id, id))));
    expect(server.requests).toHaveLength(ids.length);
  });

  test("a source with no address is missing", async () => {
    const server = serve({ "/media/a": { size: [4, 4] } });
    const assets = new AssetPool({
      urlFor(id) {
        if (id !== "a") throw new Error(`no address for ${id}`);
        return "/media/a";
      },
    });
    await assets.prepare(recipeOf(layerOf("1", "a"), layerOf("2", "b")));
    expect(assets.image("a")).not.toBeNull();
    expect(assets.image("b")).toBeNull();
    expect(server.requests).toEqual(["/media/a"]);
  });

  test("a source the compiler marked missing is never asked for", async () => {
    const server = serve({ "/media/missing:badge": { size: [4, 4] } });
    const assets = pool();
    await assets.prepare(recipeOf(layerOf("1", "missing:badge"), layerOf("2", "missing:")));
    expect(server.requests).toEqual([]);
    expect(assets.image("missing:badge")).toBeNull();
  });

  test("an image larger than a texture can be is fitted to 4096 and the original let go", async () => {
    const server = serve({ "/media/huge": { size: [8000, 6000] }, "/media/tall": { size: [100, 10000] }, "/media/exact": { size: [4096, 4096] }, "/media/sliver": { size: [100000, 3] } });
    const assets = pool();
    await assets.prepare(recipeOf(layerOf("1", "huge"), layerOf("2", "tall"), layerOf("3", "exact"), layerOf("4", "sliver")));
    expect(assets.image("huge")).toMatchObject({ width: 4096, height: 3072 });
    expect(assets.image("tall")).toMatchObject({ width: 41, height: 4096 });
    expect(assets.image("exact")).toMatchObject({ width: 4096, height: 4096 });
    // Never thinner than a pixel.
    expect(assets.image("sliver")).toMatchObject({ width: 4096, height: 1 });
    // The three full-size originals were closed; the one that fitted is the one kept.
    const originals = server.made.filter((b) => (b.from as { size?: unknown }).size !== undefined);
    expect(originals.filter((b) => b.closed)).toHaveLength(3);
    expect(assets.image("exact")).toBe(originals.find((b) => !b.closed));
  });

  describe("a budget", () => {
    /** Ten images of 100x100, 40,000 bytes each. */
    const ten = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`/media/${i}`, { size: [100, 100] as [number, number] }]));
    const showing = (...ids: number[]) => recipeOf(...ids.map((id) => layerOf(`l${id}`, String(id))));

    test("what was used longest ago is closed, and loaded again when a frame needs it", async () => {
      const server = serve(ten);
      const assets = pool(3 * 40_000);
      for (const id of [0, 1, 2, 0, 3]) {
        await assets.prepare(showing(id));
        expect(assets.image(String(id)), `image ${id}`).not.toBeNull();
        await drawn();
      }
      // 1 has not been used for the longest time; 0 was, just before 3.
      expect(server.made.map((b) => b.closed)).toEqual([false, true, false, false]);
      expect(assets.image("1")).toBeNull();
      expect(assets.missing("1")).toBe(false);
      await assets.prepare(showing(1));
      expect(assets.image("1")).not.toBeNull();
      expect(server.requests.filter((url) => url === "/media/1")).toHaveLength(2);
    });

    test("a frame has all its images, however many they are, and so has the next one that shows the same", async () => {
      const server = serve(ten);
      const assets = pool(2 * 40_000);
      for (let frame = 0; frame < 5; frame++) {
        await assets.prepare(showing(0, 1, 2, 3, 4));
        for (let id = 0; id < 5; id++) expect(assets.image(String(id)), `image ${id}`).not.toBeNull();
        await drawn();
      }
      // A collage larger than the budget is decoded once, not for every frame it is in.
      expect(server.requests).toHaveLength(5);
      // Once another frame is drawn, the budget holds again.
      await assets.prepare(showing(5));
      await drawn();
      expect(server.made.filter((b) => !b.closed)).toHaveLength(2);
      expect(assets.image("5")).not.toBeNull();
    });

    test("each of those who draw keeps the images of its own last frame", async () => {
      const server = serve(ten);
      const assets = pool(40_000);
      // A storyboard is drawn beside a preview that stands still on a frame of two images.
      await assets.prepare(showing(0, 1), "preview");
      for (const id of [2, 3, 4, 5]) {
        await assets.prepare(showing(id), "board");
        await drawn();
      }
      expect([0, 1, 5].map((id) => assets.image(String(id)) !== null)).toEqual([true, true, true]);
      expect(server.made.filter((b) => !b.closed)).toHaveLength(3);
    });

    test("what is expected next is loaded, in place of what was used longest ago", async () => {
      const server = serve(ten);
      const assets = pool(3 * 40_000);
      for (const id of [0, 1, 2]) {
        await assets.prepare(showing(id));
        await drawn();
      }
      assets.expect(["2", "3"]);
      await drawn();
      expect(assets.image("3")).not.toBeNull();
      expect(assets.image("0")).toBeNull();
      const asked = server.requests.length;
      await assets.prepare(showing(3));
      assets.expect(["3"]);
      assets.expect(["missing:x"]);
      await drawn();
      expect(server.requests).toHaveLength(asked);
    });

    test("expecting more than fits does not go round in circles", async () => {
      const server = serve(ten);
      const assets = pool(2 * 40_000);
      const all = Array.from({ length: 10 }, (_, i) => String(i));
      for (let frame = 0; frame < 20; frame++) {
        await assets.prepare(showing(0));
        assets.expect(all);
        await drawn();
      }
      // What comes first is there, and the rest was not loaded over and over for nothing.
      expect([assets.image("0"), assets.image("1")]).not.toContain(null);
      expect(server.requests.length).toBeLessThanOrEqual(12);
    });

    test("two who prepare at the same time do not take each other's images", async () => {
      serve(ten);
      const assets = pool(40_000);
      const looks: boolean[] = [];
      const draw = async (...ids: number[]) => {
        await assets.prepare(showing(...ids));
        looks.push(ids.every((id) => assets.image(String(id)) !== null));
      };
      await Promise.all([draw(0, 1), draw(2, 3), draw(4), draw(1, 5)]);
      expect(looks).toEqual([true, true, true, true]);
    });

    test("an image that alone is larger than the budget is still drawn", async () => {
      serve(ten);
      const assets = pool(10);
      await assets.prepare(showing(7));
      expect(assets.image("7")).not.toBeNull();
    });

    test("loading ahead stops at the budget, and keeps what comes first", async () => {
      const server = serve(ten);
      const assets = pool(4 * 40_000);
      await assets.warm(Array.from({ length: 10 }, (_, i) => String(i)));
      await drawn();
      const kept = Array.from({ length: 10 }, (_, i) => assets.image(String(i)) !== null);
      expect(kept).toEqual([true, true, true, true, false, false, false, false, false, false]);
      expect(server.made.filter((b) => !b.closed)).toHaveLength(4);
      // What was not loaded ahead is not given up on.
      expect(assets.missing("9")).toBe(false);
      await assets.prepare(showing(9));
      expect(assets.image("9")).not.toBeNull();
    });

    test("loading ahead never closes what a frame has loaded", async () => {
      serve(ten);
      const assets = pool(2 * 40_000);
      await assets.prepare(showing(8, 9));
      await assets.warm(["0", "1", "2"]);
      await drawn();
      expect([assets.image("8"), assets.image("9")]).not.toContain(null);
      expect(assets.image("0")).toBeNull();
    });
  });

  test("it says which images were tried and cannot be had", async () => {
    serve({ "/media/a": { size: [4, 4] }, "/media/gone": { status: 404 } });
    const assets = pool();
    expect(assets.missing("gone")).toBe(false);
    await assets.prepare(recipeOf(layerOf("1", "a"), layerOf("2", "gone"), layerOf("3", "missing:x")));
    expect([assets.missing("a"), assets.missing("gone"), assets.missing("missing:x"), assets.missing("never asked for")]).toEqual([false, true, true, false]);
  });

  test("dispose closes every bitmap, twice is harmless, and the pool then refuses to be used", async () => {
    const server = serve({ "/media/a": { size: [8, 8] }, "/media/b": { size: [8, 8] } });
    const assets = pool();
    const recipe = recipeOf(layerOf("1", "a"), layerOf("2", "b"));
    await assets.prepare(recipe);
    assets.dispose();
    assets.dispose();
    expect(server.made.map((b) => b.closed)).toEqual([true, true]);
    expect(() => assets.image("a")).toThrow(/disposed/);
    await expect(assets.prepare(recipe)).rejects.toThrow(/disposed/);
  });

  test("disposed of while an image is on its way: the wait ends, and the bitmap that arrives is closed", async () => {
    const server = serve({ "/media/a": { size: [8, 8] } });
    const assets = pool();
    server.shut();
    const waiting = assets.prepare(recipeOf(layerOf("1", "a")));
    assets.dispose();
    server.open();
    await expect(waiting).resolves.toBeUndefined();
    // The stand-in fetch honours the abort, so nothing was decoded at all.
    expect(server.made).toEqual([]);
  });

  test("a bitmap that arrives after dispose, from a fetch that could not be stopped, is closed", async () => {
    const server = serve({ "/media/a": { size: [8, 8] } });
    // A fetch that ignores its signal.
    const plain = globalThis.fetch as (url: string) => Promise<unknown>;
    vi.stubGlobal("fetch", (url: string) => plain(url));
    const assets = pool();
    server.shut();
    const waiting = assets.prepare(recipeOf(layerOf("1", "a")));
    assets.dispose();
    server.open();
    await waiting;
    expect(server.made).toHaveLength(1);
    expect(server.made[0]!.closed).toBe(true);
  });
});
