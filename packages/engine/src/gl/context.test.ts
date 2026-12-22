import { describe, expect, test } from "vitest";
import { gpuProblem, isSoftwareRenderer } from "./context.js";

test("software renderers are recognised by name", () => {
  for (const name of [
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
    "Google SwiftShader",
    "llvmpipe (LLVM 15.0.7, 256 bits)",
    "Mesa/X.org, llvmpipe (LLVM 17.0.6, 256 bits)",
    "Software Rasterizer",
    "ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)",
  ]) {
    expect(isSoftwareRenderer(name), name).toBe(true);
  }
});

test("real GPUs are not", () => {
  for (const name of [
    "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002503) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "Apple M2",
    "",
  ]) {
    expect(isSoftwareRenderer(name), name).toBe(false);
  }
});

describe("gpuProblem", () => {
  /** A context that has these errors waiting, one for each time it is asked. */
  const context = (...errors: number[]) => ({ asked: 0, getError() { this.asked++; return errors.shift() ?? 0; } });

  test("nothing went wrong", () => {
    const gl = context();
    expect(gpuProblem(gl)).toBeNull();
    expect(gl.asked).toBe(1);
  });

  test("names what did, and has then forgotten it", () => {
    const gl = context(0x0502);
    expect(gpuProblem(gl)).toBe("refused to draw something (INVALID_OPERATION)");
    expect(gpuProblem(gl)).toBeNull();
    expect(gpuProblem(context(0x0b0b))).toBe("refused to draw something (error 2827)");
  });

  test("a lack of memory is what it says, whatever followed from it", () => {
    expect(gpuProblem(context(0x0505))).toBe("ran out of graphics memory");
    expect(gpuProblem(context(0x0506, 0x0505, 0x0502))).toBe("ran out of graphics memory");
  });

  test("a lost context is asked for elsewhere, and one that never stops is not asked for ever", () => {
    expect(gpuProblem(context(0x9242, 0x9242))).toBeNull();
    const stuck = { asked: 0, getError() { this.asked++; return 0x0502; } };
    expect(gpuProblem(stuck)).toMatch(/INVALID_OPERATION/);
    expect(stuck.asked).toBeLessThan(20);
  });
});
