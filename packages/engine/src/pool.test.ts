import { beforeEach, describe, expect, test } from "vitest";
import { TargetPool, roomFor } from "./pool.js";

/** As much of a context as making and freeing targets takes. It counts the textures that are alive. */
function context() {
  let made = 0;
  const alive = new Set<number>();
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
  };
  const all = new Proxy(gl, { get: (target, name) => (name in target ? target[name as keyof typeof target] : () => undefined) });
  return { gl: all as unknown as WebGL2RenderingContext, alive, made: () => made };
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
  test("lends one that is large enough, and the same one again when it is back", () => {
    const a = pool.borrow(100, 30);
    expect([a.width, a.height]).toEqual([128, 64]);
    const b = pool.borrow(100, 30);
    expect(b).not.toBe(a);
    pool.giveBack(a);
    expect(pool.borrow(90, 60)).toBe(a);
    expect(fake.made()).toBe(2);
  });

  test("lends the smallest that will do, and none that is much too large", () => {
    const [large, small] = [pool.borrow(1000, 1000), pool.borrow(500, 500)];
    pool.giveBack(large);
    pool.giveBack(small);
    expect(pool.borrow(480, 480)).toBe(small);
    // A thousand by a thousand for something of 480 by 480 is four times what has to be cleared.
    expect(pool.borrow(480, 480)).not.toBe(large);
    expect(pool.borrow(800, 900)).toBe(large);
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
