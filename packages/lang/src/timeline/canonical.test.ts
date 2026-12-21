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

  test("a number that is not finite is an error", () => {
    expect(() => canonicalJson({ a: Number.NaN })).toThrow(/finite/);
    expect(() => canonicalJson({ a: Number.POSITIVE_INFINITY })).toThrow(/finite/);
  });
});
