import { describe, expect, it } from "vitest";
import { barAt } from "./transitions.js";

describe("the bars of blocks", () => {
  const BARS = [0, 1, 2, 3, 4, 5, 6, 7];

  it("are never a sliver, and leave none free beside them", () => {
    const thin: string[] = [];
    for (let steps = 1; steps <= 60; steps++) for (const bar of BARS) for (let step = 0; step < steps; step++) {
      const [from, to] = barAt(step, steps, bar);
      const wide = to - from;
      if (wide !== 0 && wide !== 1 && !(wide >= 0.03 && wide <= 0.97)) thin.push(`bar ${bar} at step ${step} of ${steps}: ${from} to ${to}`);
    }
    expect(thin).toEqual([]);
  });

  it("come in from the right, are all closed in the middle, and leave to the left", () => {
    for (const steps of [1, 2, 3, 7, 8, 16, 40]) {
      const all = Array.from({ length: steps }, (_, step) => BARS.map((bar) => barAt(step, steps, bar)));
      const closed = Math.ceil(steps / 2) - 1;
      expect(all[closed], `${steps} steps`).toEqual(BARS.map(() => [0, 1]));
      all.forEach((bars, step) => bars.forEach(([from, to], bar) => {
        const said = `bar ${bar} at step ${step} of ${steps}: ${from} to ${to}`;
        expect(step <= closed ? to : from, said).toBe(step <= closed ? 1 : 0);
        const [wide, before] = [to - from, step === 0 ? 0 : all[step - 1]![bar]![1] - all[step - 1]![bar]![0]];
        expect(step <= closed ? wide >= before : wide <= before, said).toBe(true);
      }));
    }
  });
});
