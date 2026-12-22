import { beforeEach, describe, expect, test } from "vitest";
import { makeLevels } from "./gl/targets.js";
import { TargetPool, roomFor } from "./pool.js";

/** As much of a context as making and freeing targets takes. It counts the textures that are alive. */
function context() {
  let made = 0;
  const alive = new Set<number>();
  /** How each texture is read where it is made smaller. */
  const filters = new Map<unknown, unknown>();
  let bound: unknown = null;
  const gl = {
    createTexture: () => {
      alive.add(++made);
      return made;
    },
    deleteTexture: (texture: number) => alive.delete(texture),
    createFramebuffer: () => ({}),
    checkFramebufferStatus: () => 1,
    FRAMEBUFFER_COMPLETE: 1,
    isContextLost: () => false,
    bindTexture: (_: unknown, texture: unknown) => (bound = texture),
    texParameteri: (_: unknown, name: unknown, value: unknown) => name === "TEXTURE_MIN_FILTER" && filters.set(bound, value),
    TEXTURE_MIN_FILTER: "TEXTURE_MIN_FILTER",
    LINEAR: "LINEAR",
    LINEAR_MIPMAP_LINEAR: "LINEAR_MIPMAP_LINEAR",
  };
  const all = new Proxy(gl, { get: (target, name) => (name in target ? target[name as keyof typeof target] : () => undefined) });
  return { gl: all as unknown as WebGL2RenderingContext, alive, filters, made: () => made };
}

let fake: ReturnType<typeof context>;
let pool: TargetPool;
beforeEach(() => {
  fake = context();
  pool = new TargetPool(fake.gl);
});

test("the room for a side is a multiple of 64, and of more for a long one", () => {
  expect([1, 64, 65, 512, 513, 1024, 1025, 4096].map(roomFor)).toEqual([64, 64, 128, 512, 640, 1024, 1280, 4096]);
});

describe("a pool of targets", () => {
  test("lends one with room for what is wanted, and the same one again when it is back", () => {
    const a = pool.borrow(100, 30);
    expect([a.width, a.height]).toEqual([128, 64]);
    const b = pool.borrow(100, 30);
    expect(b).not.toBe(a);
    pool.giveBack(a);
    expect(pool.borrow(90, 60)).toBe(a);
    expect(fake.made()).toBe(2);
  });

  test("lends one of the same size whatever lies there, so that no frame depends on the ones before it", () => {
    const sizes = [[1000, 1000], [500, 500], [130, 70], [10, 10]] as const;
    const alone = sizes.map(([w, h]) => new TargetPool(fake.gl).borrow(w, h)).map(({ width, height }) => [width, height]);
    const all = sizes.map(([w, h]) => pool.borrow(w, h));
    all.forEach((target) => pool.giveBack(target));
    expect([[960, 900], [450, 510], [190, 100], [64, 1]].map(([w, h]) => all.indexOf(pool.borrow(w!, h!)))).toEqual([0, 1, 2, 3]);
    all.forEach((target) => pool.giveBack(target));
    // The one of 1024 by 1024 has room for it, and is not what a pool with nothing in it would have lent.
    expect(pool.borrow(300, 300)).toMatchObject({ width: 320, height: 320 });
    expect(all.map(({ width, height }) => [width, height])).toEqual(alone);
  });

  test("lends one that is read as a new one is, also when its coarser levels have been read before", () => {
    const { gl, filters } = fake;
    const a = pool.borrow(100, 100);
    makeLevels(gl, a.texture);
    expect(filters.get(a.texture)).toBe("LINEAR_MIPMAP_LINEAR");
    pool.giveBack(a);
    const b = pool.borrow(100, 100);
    expect(b).toBe(a);
    expect(filters.get(b.texture)).toBe("LINEAR");
    expect(filters.get(pool.borrow(100, 100).texture)).toBe("LINEAR");
  });

  test("lends no target of bytes for one of half floats", () => {
    const bytes = pool.borrow(100, 100);
    pool.giveBack(bytes);
    const fine = pool.borrow(100, 100, true);
    expect([fine === bytes, fine.fine, bytes.fine]).toEqual([false, true, false]);
  });

  test("frees what nobody has wanted for 60 frames", () => {
    const a = pool.borrow(100, 100);
    for (let i = 0; i < 200; i++) pool.tick();
    expect(fake.alive.size).toBe(1);
    pool.giveBack(a);
    for (let i = 0; i < 60; i++) pool.tick();
    expect(pool.stats()).toMatchObject({ targets: 1, targetBytes: 128 * 128 * 4 });
    pool.tick();
    expect(pool.stats()).toEqual({ targets: 0, targetBytes: 0, largest: 128 });
    expect(fake.alive.size).toBe(0);
  });

  test("keeps no more than 128 MB lying about, and lets the oldest go first", () => {
    const all = Array.from({ length: 4 }, () => pool.borrow(3584, 3584));
    all.forEach((target) => pool.giveBack(target));
    pool.tick();
    expect(pool.stats().targets).toBe(2);
    expect([pool.borrow(3584, 3584), pool.borrow(3584, 3584)].map((target) => all.indexOf(target)).sort()).toEqual([2, 3]);
  });

  test("takes nothing back twice, and nothing that is not its own", () => {
    const a = pool.borrow(10, 10);
    pool.giveBack(a);
    pool.giveBack(a);
    pool.giveBack({ ...a });
    expect(pool.stats().targets).toBe(1);
  });

  test("frees everything at the end, lent or not", () => {
    pool.giveBack(pool.borrow(10, 10));
    pool.borrow(10, 10);
    pool.borrow(500, 10);
    pool.dispose();
    expect(fake.alive.size).toBe(0);
    expect(pool.stats()).toMatchObject({ targets: 0, targetBytes: 0 });
  });
});
