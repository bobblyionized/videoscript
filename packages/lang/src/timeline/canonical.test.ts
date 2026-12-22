import { describe, expect, test } from "vitest";
import { canonicalJson } from "./canonical.js";

describe("canonicalJson", () => {
  test("sorts keys and rounds numbers to six decimals", () => {
    expect(canonicalJson({ b: 1.00000004, a: -0 })).toBe('{"a":0,"b":1}');
    expect(canonicalJson({ z: [3, { y: 2, x: 1 }], a: "s" })).toBe('{"a":"s","z":[3,{"x":1,"y":2}]}');
  });

  test("skips undefined and keeps null", () => {
    expect(canonicalJson({ a: undefined, b: null })).toBe('{"b":null}');
  });

  test("the same value always gives the same text", () => {
    const v = { layers: [{ id: "a", m: [1, 0, 0.333333333] }], n: 2 };
    expect(canonicalJson(v)).toBe(canonicalJson(JSON.parse(JSON.stringify(v))));
  });

  test("takes one kind of object for another in no case, however their names are written", () => {
    const pairs: [Record<string, number>, string][] = [
      [{ "b\nc": 1, a: 2 }, '{"a":2,"b\\nc":1}'], [{ b: 1, "c\na": 2 }, '{"b":1,"c\\na":2}'], [{ 'a","b': 1 }, '{"a\\",\\"b":1}'], [{ a: 1, b: 1 }, '{"a":1,"b":1}'], [{ b: 1, a: 2 }, '{"a":2,"b":1}'],
    ];
    for (let i = 0; i < 2; i++) for (const [value, text] of pairs) expect(canonicalJson(value)).toBe(text);
  });

  test("a table with more names than any kind of object has is written the same way", () => {
    const names = Array.from({ length: 3000 }, (_, i) => `n${(i * 7919) % 3000}`);
    const text = canonicalJson(Object.fromEntries(names.map((name, i) => [name, i === 5 ? undefined : i])));
    expect(Object.keys(JSON.parse(text) as object)).toEqual([...names].filter((_, i) => i !== 5).sort());
    // And so are more kinds of objects than are kept.
    for (let i = 0; i < 2500; i++) expect(canonicalJson({ [`x${i}`]: 1, a: 2 })).toBe(`{"a":2,"x${i}":1}`);
  });

  test("a number that is not finite is an error", () => {
    expect(() => canonicalJson({ a: Number.NaN })).toThrow(/finite/);
    expect(() => canonicalJson({ a: Number.POSITIVE_INFINITY })).toThrow(/finite/);
  });
});
