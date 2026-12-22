import { describe, expect, test } from "vitest";
import { Lru } from "./lru.js";

/** A cache of strings that records what it threw out, in order. */
function make(maxBytes: number): { lru: Lru<string, string>; evicted: string[] } {
  const evicted: string[] = [];
  return { lru: new Lru<string, string>(maxBytes, (v) => evicted.push(v)), evicted };
}

test("Lru evicts least recently used past the byte limit and calls onEvict", () => {
  const { lru, evicted } = make(100);
  lru.set("a", "A", 40);
  lru.set("b", "B", 40);
  expect(lru.bytes).toBe(80);
  expect(evicted).toEqual([]);

  // A third entry passes the limit: the oldest goes.
  lru.set("c", "C", 40);
  expect(evicted).toEqual(["A"]);
  expect(lru.get("a")).toBeUndefined();
  expect(lru.bytes).toBe(80);

  // Reading an entry makes it the most recently used, so the other one goes next.
  expect(lru.get("b")).toBe("B");
  lru.set("d", "D", 40);
  expect(evicted).toEqual(["A", "C"]);
  expect(lru.get("b")).toBe("B");
  expect(lru.get("d")).toBe("D");
  expect(lru.get("c")).toBeUndefined();
});

describe("Lru", () => {
  test("an entry that fits exactly is kept", () => {
    const { lru, evicted } = make(100);
    lru.set("a", "A", 60);
    lru.set("b", "B", 40);
    expect(evicted).toEqual([]);
    expect(lru.bytes).toBe(100);
    expect(lru.size).toBe(2);
  });

  test("one large entry can push out several small ones", () => {
    const { lru, evicted } = make(100);
    lru.set("a", "A", 30);
    lru.set("b", "B", 30);
    lru.set("c", "C", 30);
    lru.set("big", "BIG", 90);
    expect(evicted).toEqual(["A", "B", "C"]);
    expect(lru.bytes).toBe(90);
    expect(lru.size).toBe(1);
  });

  test("the entry just set is never the one evicted, even when it alone passes the limit", () => {
    const { lru, evicted } = make(100);
    lru.set("a", "A", 50);
    lru.set("huge", "HUGE", 500);
    expect(evicted).toEqual(["A"]);
    expect(lru.get("huge")).toBe("HUGE");
    expect(lru.bytes).toBe(500);
    // The next entry pushes it out.
    lru.set("b", "B", 10);
    expect(evicted).toEqual(["A", "HUGE"]);
    expect(lru.bytes).toBe(10);
  });

  test("what a round has used is not evicted in it, however much it is together; what the round before used goes only for want of room", () => {
    const { lru, evicted } = make(100);
    lru.set("old", "OLD", 60);
    lru.begin();
    lru.set("a", "A", 60);
    expect(evicted).toEqual(["OLD"]);
    lru.set("b", "B", 60);
    lru.set("c", "C", 60);
    expect(evicted).toEqual(["OLD"]);
    expect(lru.bytes).toBe(180);

    // The next round finds all of it, and uses two.
    lru.begin();
    expect([lru.get("a"), lru.get("c")]).toEqual(["A", "C"]);
    expect(evicted).toEqual(["OLD"]);

    // When the one after begins, the third has had its time. The two are still too much, but they are likely to be used again.
    lru.begin();
    expect(evicted).toEqual(["OLD", "B"]);
    expect(lru.bytes).toBe(120);
    // Unless something new comes first.
    lru.set("d", "D", 10);
    expect(evicted).toEqual(["OLD", "B", "A"]);
    expect(lru.bytes).toBe(70);
    // Within the budget nothing goes, whoever used it.
    lru.begin();
    lru.begin();
    expect(lru.size).toBe(2);
  });

  test("setting a key again replaces its value and evicts the old one", () => {
    const { lru, evicted } = make(100);
    lru.set("a", "A1", 40);
    lru.set("b", "B", 40);
    lru.set("a", "A2", 50);
    expect(evicted).toEqual(["A1"]);
    expect(lru.get("a")).toBe("A2");
    expect(lru.bytes).toBe(90);
    expect(lru.size).toBe(2);
    // It also counts as a use: "b" is now the oldest.
    lru.set("c", "C", 40);
    expect(evicted).toEqual(["A1", "B"]);
  });

  test("setting a key to the value it already holds does not evict that value", () => {
    const { lru, evicted } = make(100);
    lru.set("a", "A", 40);
    lru.set("a", "A", 60);
    expect(evicted).toEqual([]);
    expect(lru.bytes).toBe(60);
  });

  test("a miss changes nothing", () => {
    const { lru, evicted } = make(100);
    lru.set("a", "A", 40);
    expect(lru.get("nope")).toBeUndefined();
    expect(lru.bytes).toBe(40);
    expect(evicted).toEqual([]);
  });

  test("clear evicts everything, oldest first", () => {
    const { lru, evicted } = make(100);
    lru.set("a", "A", 10);
    lru.set("b", "B", 10);
    lru.get("a");
    lru.clear();
    expect(evicted).toEqual(["B", "A"]);
    expect(lru.bytes).toBe(0);
    expect(lru.size).toBe(0);
    expect(lru.get("a")).toBeUndefined();
  });

  test("a limit or a size that is not a sensible number is treated as zero", () => {
    const { lru, evicted } = make(Number.NaN);
    lru.set("a", "A", 10);
    lru.set("b", "B", 10);
    // Nothing fits a budget of zero, but the newest entry always stays.
    expect(evicted).toEqual(["A"]);
    expect(lru.size).toBe(1);

    const other = make(100);
    other.lru.set("a", "A", Number.NaN);
    other.lru.set("b", "B", -5);
    expect(other.lru.bytes).toBe(0);
    expect(other.evicted).toEqual([]);
  });

  test("values are compared by identity and keys can be anything a Map takes", () => {
    const evicted: object[] = [];
    const lru = new Lru<object, object>(10, (v) => evicted.push(v));
    const k1 = {};
    const k2 = {};
    const v1 = { n: 1 };
    const v2 = { n: 2 };
    lru.set(k1, v1, 8);
    lru.set(k2, v2, 8);
    expect(evicted).toEqual([v1]);
    expect(evicted[0]).toBe(v1);
    expect(lru.get(k2)).toBe(v2);
  });
});
