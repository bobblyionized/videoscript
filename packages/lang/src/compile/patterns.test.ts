import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { PATTERNS, type PatternKind } from "./patterns.js";
import { convert } from "./units.js";

const KINDS = Object.keys(PATTERNS) as PatternKind[];

it("has the names and the defaults of the design", () => {
  const design = readFileSync(fileURLToPath(new URL("../../../../docs/superpowers/specs/2026-12-21-motion-toolkit-design.md", import.meta.url)), "utf8");
  const line = design.split("\n").find((l) => l.startsWith("`rings(A, B"))!;
  const written = [...line.matchAll(/`(\w+)\(([^)]*)\)`/g)].map(([, name, inside]) => {
    const parts = inside!.split(", ");
    const values = parts.filter((p) => p.includes("=")).map((p) => p.split("=") as [string, string]);
    return [name!, { colors: parts.length - values.length, values }] as const;
  });
  expect(written.map(([name]) => name).sort()).toEqual([...KINDS].sort());
  for (const [name, { colors, values }] of written) {
    const spec = PATTERNS[name as PatternKind];
    expect(spec.colors, name).toBe(colors);
    // `x` and `y` are named in the sentence below the list.
    expect(Object.keys(spec.values).filter((v) => v !== "x" && v !== "y"), name).toEqual(values.map(([v]) => v));
    for (const [v, text] of values) {
      const [, number, unit] = /^(-?[\d.]+)(.*)$/.exec(text)!;
      expect(convert(Number(number), unit as "px", spec.values[v]!.kind, { width: 1080, height: 1920 }), `${name} ${v}`).toBe(spec.values[v]!.default);
    }
  }
});

it.each(KINDS)("has defaults within its ranges: %s", (kind) => {
  for (const { default: value, range: [low, high] } of Object.values(PATTERNS[kind].values)) {
    expect(value).toBeGreaterThanOrEqual(low);
    expect(value).toBeLessThanOrEqual(high);
  }
});

it("has a centre where there is one", () => expect(KINDS.filter((k) => "x" in PATTERNS[k].values && "y" in PATTERNS[k].values)).toEqual(["rings", "burst"]));
